const KEY = 'planner_state_v1';

const Store = {
  state: null,
  listeners: [],

  load() {
    try { this.state = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!this.state) this.state = { tasks: [], inbox: [], updated: 0 };
    this.state.tasks = this.state.tasks || [];
    this.state.inbox = this.state.inbox || [];
  },

  // локальное изменение: ставим метку времени и уведомляем синхронизацию
  save() {
    this.state.updated = Date.now();
    localStorage.setItem(KEY, JSON.stringify(this.state));
    this.emit('local');
  },

  // данные пришли из облака
  replace(s) {
    this.state = s;
    localStorage.setItem(KEY, JSON.stringify(s));
    this.emit('remote');
  },

  on(fn) { this.listeners.push(fn); },
  emit(src) { this.listeners.forEach(f => f(src)); },

  uid() { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36); },

  exportFile() {
    const blob = new Blob([JSON.stringify(this.state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'planner-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
  },

  importFile(file) {
    return file.text().then(txt => {
      const s = JSON.parse(txt);
      if (!Array.isArray(s.tasks)) throw new Error('bad file');
      s.inbox = s.inbox || [];
      this.state = s;
      this.save();
    });
  }
};