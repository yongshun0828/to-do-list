new Vue({
  el: '#app',
  data: {
    newTask: '',
    tasks: [],
    searchQuery: '',
    newTaskDate: '',
    filter: 'all',
    showError: false,
    darkMode: false,
    nextId: 1,
    showModal: false,
    modalTitle: '',
    modalMessage: '',
    modalAction: () => {},
    modalConfirmText: 'Confirm',
    currentPage: 1,
    tasksPerPage: 3,
    expiredTasks: [],
    showExpired: false
  },
  created() {
    this.loadTasks();
    this.loadExpiredTasks();
    this.checkDarkModePreference();
  
    this.countdownInterval = setInterval(() => {
      this.checkForExpiredTasks();
      this.$forceUpdate();
    }, 60000); 
    window.addEventListener('keydown', this.handleKeydown);
  },  
  beforeDestroy() {
    window.removeEventListener('keydown', this.handleKeydown);
    clearInterval(this.countdownInterval);
  },
  watch: {
    filter() {
      this.currentPage = 1; 
    }
  },
  computed: {
    filteredTasks() {
      const priorityOrder = { high: 1, medium: 2, low: 4, null: 3 };
    
      let filtered = this.tasks;
    
      if (this.filter === 'active') {
        filtered = filtered.filter(task => !task.completed);
      } else if (this.filter === 'completed') {
        filtered = filtered.filter(task => task.completed);
      }
    
      if (this.searchQuery.trim() !== '') {
        const query = this.searchQuery.trim().toLowerCase();
        filtered = filtered.filter(task => {
          const textMatch = task.text.toLowerCase().includes(query);
          const dateMatch = task.dueDate && new Date(task.dueDate).toLocaleString().toLowerCase().includes(query);
          return textMatch || dateMatch;
        });
      }
    
      return filtered.slice().sort((a, b) => {
        const priorityA = priorityOrder[a.priority] || 3;
        const priorityB = priorityOrder[b.priority] || 3;
        return priorityA !== priorityB ? priorityA - priorityB : a.id - b.id;
      });
    },
    paginatedTasks() {
      const start = (this.currentPage - 1) * this.tasksPerPage;
      const end = start + this.tasksPerPage;
      return this.filteredTasks.slice(start, end);
    },
    totalPages() {
      return Math.ceil(this.filteredTasks.length / this.tasksPerPage);
    },
    activeTasksCount() {
      return this.tasks.filter(task => !task.completed).length;
    },
    completedTasksCount() {
      return this.tasks.filter(task => task.completed).length;
    },
    hasCompletedTasks() {
      return this.tasks.some(task => task.completed);
    },
    completedPercentage() {
      const total = this.tasks.length;
      return total === 0 ? 0 : Math.round((this.completedTasksCount / total) * 100);
    },
    emptyStateMessage() {
      if (this.filteredTasks.length > 0 && this.paginatedTasks.length === 0) {
        return 'No tasks on this page!';
      }
      switch (this.filter) {
        case 'active': return 'No active tasks!';
        case 'completed': return 'No tasks completed yet!';
        default: return 'Your task list is empty!';
      }
    }
  },
  methods: {
    loadTasks() {
      const savedTasks = localStorage.getItem('tasks');
      if (savedTasks) {
        try {
          this.tasks = JSON.parse(savedTasks);
          if (this.tasks.length > 0) {
            this.nextId = Math.max(...this.tasks.map(task => task.id)) + 1;
          }
        } catch (e) {
          console.error('Failed to parse saved tasks', e);
        }
      }
    },

    checkForExpiredTasks() {
      const now = new Date();
    
      const stillValidTasks = [];
      this.tasks.forEach(task => {
        if (task.dueDate && new Date(task.dueDate) < now && !task.completed) {
          this.expiredTasks.push({ ...task });
        } else {
          stillValidTasks.push(task);
        }
      });
    
      if (stillValidTasks.length !== this.tasks.length) {
        this.tasks = stillValidTasks;
        this.saveTasks();
        this.saveExpiredTasks();
      }
    },
    saveExpiredTasks() {
      localStorage.setItem('expiredTasks', JSON.stringify(this.expiredTasks));
    },
    loadExpiredTasks() {
      const saved = localStorage.getItem('expiredTasks');
      if (saved) {
        try {
          this.expiredTasks = JSON.parse(saved);
        } catch (e) {
          console.error('Failed to load expired tasks', e);
        }
      }
    },
        
    checkDarkModePreference() {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        this.darkMode = true;
      }
    },
    handleKeydown(e) {
      if (e.key === 'Escape' && this.tasks.some(task => task.editing)) {
        const editingTask = this.tasks.find(task => task.editing);
        if (editingTask) this.cancelEdit(editingTask.id);
      }
    },
    addTask() {
      if (!this.newTask.trim()) {
        this.showError = true;
        this.$refs.taskInput.focus();
        return;
      }
    
      this.tasks.push({
        id: this.nextId++,
        text: this.newTask.trim(),
        completed: false,
        editing: false,
        priority: null,
        dueDate: this.newTaskDate || null, 
        createdAt: new Date().toISOString()
      });
    
      this.newTask = '';
      this.newTaskDate = ''; 
      this.currentPage = 1; 
      this.saveTasks();
      this.$refs.taskInput.focus();
    },
    toggleTask(id) {
      const task = this.tasks.find(t => t.id === id);
      if (task) {
        task.completed = !task.completed;
        this.saveTasks();
      }
    },
    formatDate(dateString) {
      if (!dateString) return '';
      const options = {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      };
      return new Date(dateString).toLocaleString(undefined, options);
    },
    getCountdown(dueDate) {
      const now = new Date();
      const due = new Date(dueDate);
      const diffMs = due - now;
    
      if (diffMs <= 0) return 'Overdue';
    
      const totalMinutes = Math.floor(diffMs / 60000);
      const days = Math.floor(totalMinutes / 1440);
      const hours = Math.floor((totalMinutes % 1440) / 60);
      const minutes = totalMinutes % 60;
    
      let result = '';
      if (days > 0) result += `${days}d `;
      if (hours > 0 || days > 0) result += `${hours}h `;
      result += `${minutes}m`;
    
      return result.trim();
    },
    restoreTask(taskId) {
      const index = this.expiredTasks.findIndex(task => task.id === taskId);
      if (index !== -1) {
        const [task] = this.expiredTasks.splice(index, 1);
        task.dueDate = null;
        this.tasks.push(task);
        this.saveTasks();
        this.saveExpiredTasks();
      }
    },    
    saveTasks() {
      localStorage.setItem('tasks', JSON.stringify(this.tasks));
    },
    editTask(id) {
      const task = this.tasks.find(t => t.id === id);
      if (task) {
        this.tasks.forEach(t => t.editing = false);
        task.editing = true;
        this.originalText = task.text;
        this.originalDate = task.dueDate;
      }
    },
    saveEdit(id) {
      const task = this.tasks.find(t => t.id === id);
      if (task) {
        if (task.text.trim()) {
          task.text = task.text.trim();
          task.editing = false;
          this.saveTasks();
        } else {
          this.confirmDelete(id);
        }
      }
    },
    cancelEdit(id) {
      const task = this.tasks.find(t => t.id === id);
      if (task) {
        task.text = this.originalText;
        task.dueDate = this.originalDate; 
        task.editing = false;
      }
    },
    confirmDelete(id) {
      this.showModal = true;
      this.modalTitle = 'Delete Task';
      this.modalMessage = 'Are you sure you want to delete this task?';
      this.modalConfirmText = 'Delete';
      this.modalAction = () => {
        this.tasks = this.tasks.filter(t => t.id !== id);
        if (this.paginatedTasks.length === 0 && this.currentPage > 1) {
          this.currentPage--;
        }
        this.saveTasks();
        this.showModal = false;
      };
    },
    confirmClearAll() {
      this.showModal = true;
      this.modalTitle = 'Clear All Tasks';
      this.modalMessage = 'Are you sure you want to delete ALL tasks? This cannot be undone.';
      this.modalConfirmText = 'Clear All';
      this.modalAction = () => {
        this.tasks = [];
        this.currentPage = 1;
        this.saveTasks();
        this.showModal = false;
      };
    },
    clearCompleted() {
      this.tasks = this.tasks.filter(t => !t.completed);
      if (this.paginatedTasks.length === 0 && this.currentPage > 1) {
        this.currentPage--;
      }
      this.saveTasks();
    },
    setPriority(id, level) {
      const task = this.tasks.find(t => t.id === id);
      if (task) {
        task.priority = task.priority === level ? null : level;
        this.saveTasks();
      }
    },
    toggleDarkMode() {
      this.darkMode = !this.darkMode;
    },
    nextPage() {
      if (this.currentPage < this.totalPages) {
        this.currentPage++;
      }
    },
    prevPage() {
      if (this.currentPage > 1) {
        this.currentPage--;
      }
    }
  },
  directives: {
    focus: {
      inserted(el) {
        el.focus();
        el.select();
      }
    }
  }
});