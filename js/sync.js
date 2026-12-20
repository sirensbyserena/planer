const Sync = {
  enabled: false, user: null, ref: null, unsub: null, timer: null, status: '',

  init() {
    if (typeof firebase === 'undefined' || typeof FIREBASE_CONFIG === 'undefined' || !FIREBASE_CONFIG.apiKey) {
      this.status = 'Данные хранятся только на этом устройстве';
      return;
    }
    firebase.initializeApp(FIREBASE_CONFIG);
    this.auth = firebase.auth();
    this.db = firebase.firestore();
    this.enabled = true;
    this.status = 'Войди, чтобы данные синхронизировались';
    this.auth.onAuthStateChanged(u => this.onUser(u));
    Store.on(src => { if (src === 'local') this.schedulePush(); });
  },

  login() {
    this.auth.signInWithPopup(new firebase.auth.GoogleAuthProvider())
      .catch(e => alert('Не получилось войти: ' + e.message));
  },
  logout() { this.auth.signOut(); },

  onUser(u) {
    this.user = u;
    if (this.unsub) { this.unsub(); this.unsub = null; }
    if (!u) { this.ref = null; this.status = 'Войди, чтобы данные синхронизировались'; this.paint(); return; }
    this.ref = this.db.collection('users').doc(u.uid);
    this.status = 'Подключаюсь…'; this.paint();
    this.unsub = this.ref.onSnapshot(snap => {
      if (!snap.exists) { this.push(); return; }
      const remote = JSON.parse(snap.data().json);
      if (remote.updated > Store.state.updated) {
        Store.replace(remote);
        this.status = 'Загружены свежие данные'; this.paint();
      } else if (remote.updated < Store.state.updated) {
        this.schedulePush();
      } else {
        this.status = 'Синхронизировано ✓'; this.paint();
      }
    }, err => { this.status = 'Ошибка синхронизации'; this.paint(); console.error(err); });
  },

  schedulePush() {
    if (!this.ref) return;
    this.status = 'Сохраняю…'; this.paint();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.push(), 800);
  },

  push() {
    if (!this.ref) return;
    return this.ref.set({ json: JSON.stringify(Store.state), updated: Store.state.updated })
      .then(() => { this.status = 'Синхронизировано ✓'; this.paint(); })
      .catch(e => { this.status = 'Ошибка сохранения'; this.paint(); console.error(e); });
  },

  paint() {
    const box = document.getElementById('syncBox');
    if (!box) return;
    let html = '';
    if (this.enabled && !this.user) html += '<button data-act="login">Войти через Google</button>';
    if (this.user) html += '<div class="who">' + (this.user.email || '') + '</div>';
    html += '<div class="st">' + this.status + '</div>';
    html += '<div class="row"><button data-act="export">Экспорт</button><button data-act="import">Импорт</button>';
    if (this.user) html += '<button data-act="logout">Выйти</button>';
    html += '</div>';
    box.innerHTML = html;
  }
};