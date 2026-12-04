/* ============================================================
   FIREBASE INTEGRATION
   ------------------------------------------------------------
   Auth (anonymous)  ·  Firestore cloud save  ·  global leaderboard
   Analytics          ·  live balance config
   Everything degrades gracefully: with no config (or no network)
   the game keeps working on localStorage only.
   ============================================================ */
const FB_SDK = 'https://www.gstatic.com/firebasejs/10.12.5';

const FB = {
  status: 'off',            // off | connecting | online | error
  uid: null,
  name: null,
  error: '',
  lastSync: 0,
  saveTimer: null,
  listeners: [],
  cfgDoc: null,
  _mod: null,

  onStatus(fn) { this.listeners.push(fn); },
  _emit() { this.listeners.forEach(f => { try { f(this.status); } catch (e) { } }); },
  set(status, err) {
    this.status = status;
    this.error = err || '';
    this._emit();
  },

  get available() { return this.status === 'online'; },
  get configured() { return !!(window.FIREBASE_CONFIG && window.FIREBASE_CONFIG.projectId); },

  /* ---------------------------------------------------------
     init: called once at boot
     --------------------------------------------------------- */
  async init() {
    // test hook: a mock adapter can be injected before boot
    if (window.__NAS_FB_MOCK__) {
      this._mod = window.__NAS_FB_MOCK__;
      return this._bootWith(this._mod);
    }
    if (!this.configured) {
      this.set('off');
      return;
    }
    this.set('connecting');
    try {
      const [appMod, authMod, fsMod, anMod] = await Promise.all([
        import(`${FB_SDK}/firebase-app.js`),
        import(`${FB_SDK}/firebase-auth.js`),
        import(`${FB_SDK}/firebase-firestore.js`),
        import(`${FB_SDK}/firebase-analytics.js`)
      ]);
      const app = appMod.initializeApp(window.FIREBASE_CONFIG);
      const auth = authMod.getAuth(app);
      const db = fsMod.getFirestore(app);
      let analytics = null;
      try { analytics = anMod.getAnalytics(app); } catch (e) { analytics = null; }
      this._mod = {
        kind: 'real', app, auth, db, analytics, authMod, fsMod, anMod
      };
      await this._bootWith(this._mod);
    } catch (e) {
      console.warn('[FB] init failed', e);
      this.set('error', String(e && e.message || e));
    }
  },

  async _bootWith(mod) {
    this._mod = mod;
    try {
      // --- auth (anonymous) ---
      let user = null;
      if (mod.kind === 'real') {
        const { signInAnonymously, onAuthStateChanged } = mod.authMod;
        user = await new Promise((resolve) => {
          const unsub = onAuthStateChanged(mod.auth, (u) => { unsub(); resolve(u); });
          setTimeout(() => resolve(mod.auth.currentUser), 4000);
        });
        if (!user) user = (await signInAnonymously(mod.auth)).user;
        this.uid = user.uid;
        this.name = 'SURVIVOR-' + user.uid.slice(0, 4).toUpperCase();
      } else {
        const r = await mod.signInAnon();
        this.uid = r.uid;
        this.name = r.name || ('SURVIVOR-' + r.uid.slice(0, 4).toUpperCase());
      }
      Save.data.profileName = Save.data.profileName || this.name;
      this.set('online');
      await this.loadConfig();
      this.log('session_start', { platform: navigator.userAgent.includes('Android') ? 'android' : 'web' });
      // push whatever we have locally so a fresh cloud doc gets created
      this.pushSave(true);
      return true;
    } catch (e) {
      console.warn('[FB] boot failed', e);
      this.set('error', String(e && e.message || e));
      return false;
    }
  },

  /* ---------------------------------------------------------
     cloud save
     --------------------------------------------------------- */
  _payload() {
    const d = Save.data;
    return {
      displayName: this.name || d.profileName || 'SURVIVOR',
      coins: d.coins, gems: d.gems,
      stars: d.stars, bestScore: d.bestScore, unlockedStage: d.unlockedStage || 1,
      metaUpgrades: d.metaUpgrades, heroLevels: d.heroLevels, heroXp: d.heroXp,
      ownedHeroes: d.ownedHeroes, ownedSkins: d.ownedSkins, ownedProducts: d.ownedProducts,
      selectedHero: d.selectedHero, selectedSkin: d.selectedSkin,
      achievements: d.achievements,
      totalKills: d.totalKills, totalBosses: d.totalBosses, totalCoins: d.totalCoins,
      runs: d.runs, bestLevel: d.bestLevel,
      daily: d.daily,
      updatedAt: Date.now(),
      appVersion: GAME_VERSION
    };
  },

  /* debounced push — safe to call on every purchase / run end */
  pushSave(immediate) {
    if (!this.available) return;
    clearTimeout(this.saveTimer);
    const fire = async () => {
      try {
        const { doc, setDoc } = this._mod.fsMod || {};
        const payload = this._payload();
        if (this._mod.kind === 'real') {
          await setDoc(doc(this._mod.db, 'players', this.uid), payload, { merge: true });
        } else {
          await this._mod.setDoc('players/' + this.uid, payload);
        }
        this.lastSync = Date.now();
        UI.onCloudSync(true);
      } catch (e) {
        console.warn('[FB] push failed', e);
        UI.onCloudSync(false, e);
      }
    };
    if (immediate) return fire();
    this.saveTimer = setTimeout(fire, 2500);
  },

  async pullSave() {
    if (!this.available) return null;
    try {
      let data = null;
      if (this._mod.kind === 'real') {
        const { doc, getDoc } = this._mod.fsMod;
        const snap = await getDoc(doc(this._mod.db, 'players', this.uid));
        data = snap.exists() ? snap.data() : null;
      } else {
        data = await this._mod.getDoc('players/' + this.uid);
      }
      return data;
    } catch (e) {
      console.warn('[FB] pull failed', e);
      return null;
    }
  },

  /* Apply a cloud document onto the local profile (cloud wins). */
  applyCloudSave(cloud) {
    if (!cloud) return false;
    const d = Save.data;
    ['coins', 'gems', 'stars', 'bestScore', 'metaUpgrades', 'heroLevels', 'heroXp',
      'ownedHeroes', 'ownedSkins', 'ownedProducts', 'selectedHero', 'selectedSkin',
      'achievements', 'daily'].forEach(k => {
        if (cloud[k] !== undefined && cloud[k] !== null) d[k] = cloud[k];
      });
    ['unlockedStage', 'totalKills', 'totalBosses', 'totalCoins', 'runs', 'bestLevel'].forEach(k => {
      if (typeof cloud[k] === 'number') d[k] = cloud[k];
    });
    Save.write();
    return true;
  },

  /* ---------------------------------------------------------
     leaderboard
     --------------------------------------------------------- */
  async submitScore(stageId, score, meta) {
    if (!this.available) return false;
    try {
      const body = {
        name: this.name, score, stage: stageId,
        level: (meta && meta.level) || 1,
        kills: (meta && meta.kills) || 0,
        updatedAt: Date.now()
      };
      if (this._mod.kind === 'real') {
        const { doc, setDoc } = this._mod.fsMod;
        const ref = doc(this._mod.db, 'leaderboard', 'stage' + stageId, 'scores', this.uid);
        await setDoc(ref, body, { merge: true });
      } else {
        await this._mod.setDoc(`leaderboard/stage${stageId}/scores/${this.uid}`, body);
      }
      this.log('score_submitted', { stage: stageId, score });
      return true;
    } catch (e) {
      console.warn('[FB] score failed', e);
      return false;
    }
  },

  async topScores(stageId, limit) {
    if (!this.available) return null;
    limit = limit || 20;
    try {
      let rows = [];
      if (this._mod.kind === 'real') {
        const { collection, query, orderBy, limit: lim, getDocs } = this._mod.fsMod;
        const q = query(
          collection(this._mod.db, 'leaderboard', 'stage' + stageId, 'scores'),
          orderBy('score', 'desc'), lim(limit)
        );
        const snap = await getDocs(q);
        snap.forEach(d => rows.push(Object.assign({ id: d.id }, d.data())));
      } else {
        rows = await this._mod.query(`leaderboard/stage${stageId}/scores`, 'score', limit);
      }
      return rows.map(r => ({ name: r.name || 'SURVIVOR', score: r.score | 0, me: r.id === this.uid }));
    } catch (e) {
      console.warn('[FB] top failed', e);
      return null;
    }
  },

  /* ---------------------------------------------------------
     live balance config  (Firestore: config/balance)
     Example doc: { spawnMul: 0.9, dmgMul: 0.85, xpMul: 1.1, note: "easier week" }
     --------------------------------------------------------- */
  async loadConfig() {
    if (!this.available) return null;
    try {
      let cfg = null;
      if (this._mod.kind === 'real') {
        const { doc, getDoc } = this._mod.fsMod;
        const snap = await getDoc(doc(this._mod.db, 'config', 'balance'));
        cfg = snap.exists() ? snap.data() : null;
      } else {
        cfg = await this._mod.getDoc('config/balance');
      }
      if (cfg) {
        this.cfgDoc = cfg;
        Balance.apply(cfg);
      }
      return cfg;
    } catch (e) { return null; }
  },

  /* ---------------------------------------------------------
     analytics
     --------------------------------------------------------- */
  log(event, params) {
    if (!this.available) return;
    try {
      if (this._mod.kind === 'real' && this._mod.analytics && this._mod.anMod) {
        this._mod.anMod.logEvent(this._mod.analytics, event, params || {});
      } else if (this._mod.logEvent) {
        this._mod.logEvent(event, params || {});
      }
    } catch (e) { }
  }
};

/* Live tuning: multipliers pushed from Firestore config/balance.
   Everything is clamped so a bad config can never break the game. */
const Balance = {
  cfg: { spawnMul: 1, dmgMul: 1, hpMul: 1, xpMul: 1, rewardMul: 1 },
  apply(c) {
    const num = (v, def, min, max) => {
      const n = Number(v);
      return isFinite(n) ? clamp(n, min, max) : def;
    };
    this.cfg = {
      spawnMul: num(c.spawnMul, 1, 0.5, 2),
      dmgMul: num(c.dmgMul, 1, 0.4, 2),
      hpMul: num(c.hpMul, 1, 0.4, 3),
      xpMul: num(c.xpMul, 1, 0.5, 3),
      rewardMul: num(c.rewardMul, 1, 0.5, 3)
    };
    console.log('[Balance] live config applied', this.cfg);
  },
  reset() { this.cfg = { spawnMul: 1, dmgMul: 1, hpMul: 1, xpMul: 1, rewardMul: 1 }; }
};
