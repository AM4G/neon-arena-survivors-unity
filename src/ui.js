/* ============================================================
   SAVE / AUDIO / IAP / CLOUD / QUESTS / UI
   ============================================================ */
const SAVE_KEY = 'nas_v2_profile';

const Save = {
  data: null,
  defaults() {
    return {
      v: 2, coins: 250, gems: 60,
      selectedHero: 'nova', selectedSkin: 'default',
      ownedHeroes: ['nova'], ownedSkins: ['default'],
      heroLevels: { nova: 1 }, heroXp: { nova: 0 },
      metaUpgrades: {
        vit: 0, power: 0, swift: 0, magnet: 0, luck: 0, start: 0
      },
      stars: {}, bestScore: {},
      settings: { sound: true, shake: true, nums: true, aim: true, difficulty: 'normal' },
      quests: { day: '', daily: {}, week: '', weekly: {} },
      daily: { streak: 0, last: '' },
      achievements: [], ownedProducts: [],
      totalKills: 0, totalBosses: 0, totalCoins: 0, runs: 0, bestLevel: 1,
      unlockedStage: 1, updatedAt: 0, profileName: ''
    };
  },
  load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { raw = null; }
    const d = this.defaults();
    if (raw && typeof raw === 'object') {
      this.data = Object.assign(d, raw);
      this.data.settings = Object.assign(d.settings, raw.settings || {});
      this.data.metaUpgrades = Object.assign(d.metaUpgrades, raw.metaUpgrades || {});
      this.data.daily = Object.assign(d.daily, raw.daily || {});
      this.data.quests = Object.assign(d.quests, raw.quests || {});
    } else this.data = d;
    return this.data;
  },
  write() {
    this.data.updatedAt = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { }
  },
  reset() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } this.data = this.defaults(); this.write(); }
};

/* ---------------- audio (procedural, no assets) ---------------- */
const Audio = {
  ctx: null, on: true,
  init() {
    this.on = Save.data.settings.sound !== false;
    const unlock = () => {
      if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    };
    ['pointerdown', 'touchstart', 'keydown'].forEach(ev => window.addEventListener(ev, unlock, { once: false, passive: true }));
  },
  blip(freq, dur, type, vol, slide) {
    if (!this.on || !this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.05, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol) {
    if (!this.on || !this.ctx) return;
    const n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = buf; g.gain.value = vol || 0.05;
    s.connect(g); g.connect(this.ctx.destination); s.start();
  },
  sfx(name) {
    if (!this.on) return;
    switch (name) {
      case 'shoot': this.blip(880, 0.06, 'square', 0.022, 620); break;
      case 'kill': this.noise(0.09, 0.05); break;
      case 'crit': this.blip(1500, 0.09, 'sine', 0.05, 2100); break;
      case 'gem': this.blip(1320, 0.06, 'sine', 0.045, 1760); break;
      case 'hurt': this.blip(150, 0.18, 'sawtooth', 0.07, 70); break;
      case 'dash': this.blip(520, 0.12, 'sine', 0.05, 900); break;
      case 'nova': this.blip(180, 0.26, 'sine', 0.07, 60); break;
      case 'zap': this.blip(1400, 0.07, 'sawtooth', 0.045, 700); break;
      case 'explode': this.noise(0.22, 0.09); break;
      case 'boss': this.blip(90, 0.5, 'sawtooth', 0.08, 60); break;
      case 'boss_shot': this.blip(320, 0.14, 'square', 0.05, 180); break;
      case 'boss_die': this.blip(120, 0.7, 'sawtooth', 0.09, 40); this.noise(0.5, 0.07); break;
      case 'upgrade': this.blip(660, 0.1, 'sine', 0.06, 990); setTimeout(() => this.blip(990, 0.14, 'sine', 0.05, 1320), 80); break;
      case 'levelup': this.blip(523, 0.1, 'sine', 0.06, 784); setTimeout(() => this.blip(784, 0.16, 'sine', 0.06, 1046), 90); break;
      case 'chest': this.blip(440, 0.12, 'triangle', 0.07, 880); setTimeout(() => this.blip(880, 0.22, 'triangle', 0.06, 1320), 110); break;
      case 'heal': this.blip(720, 0.16, 'sine', 0.05, 1080); break;
      case 'click': this.blip(620, 0.035, 'square', 0.03); break;
      case 'buy': this.blip(880, 0.08, 'sine', 0.06, 1320); setTimeout(() => this.blip(1320, 0.12, 'sine', 0.05), 70); break;
      case 'deny': this.blip(200, 0.14, 'square', 0.05, 120); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.18, 'sine', 0.06), i * 110)); break;
      case 'lose': [400, 320, 240].forEach((f, i) => setTimeout(() => this.blip(f, 0.2, 'sine', 0.06), i * 130)); break;
    }
  }
};

/* ---------------- IAP bridge ---------------- */
const IAP = {
  mode: 'demo',
  init() {
    // cordova-plugin-purchase exposes window.CdvPurchase
    if (window.CdvPurchase && window.CdvPurchase.store) {
      this.mode = 'store';
    } else if (window.AndroidBilling && typeof window.AndroidBilling.purchase === 'function') {
      this.mode = 'native';
    } else {
      this.mode = 'demo';
    }
    return this.mode;
  },
  async buy(product) {
    if (this.mode === 'native') {
      try {
        const r = await window.AndroidBilling.purchase(product.sku);
        return { ok: !!r };
      } catch (e) { return { ok: false, error: String(e) }; }
    }
    if (this.mode === 'store') {
      try {
        const p = window.CdvPurchase.store.get(product.sku);
        if (!p) return { ok: false, error: 'unknown sku' };
        window.CdvPurchase.store.order(product.sku);
        return { ok: true, pending: true };
      } catch (e) { return { ok: false, error: String(e) }; }
    }
    // DEMO: simulate a successful sandbox purchase (never charges anything)
    await new Promise(r => setTimeout(r, 380));
    return { ok: true, demo: true };
  }
};

/* ---------------- cloud / leaderboard ---------------- */
/* Point CLOUD_URL at any REST endpoint that implements:
     POST {url}/scores   body {name, score, stage}   -> 200
     GET  {url}/scores?stage=1&limit=20              -> [{name, score}]
   A ready-to-deploy Supabase/Cloudflare snippet is in docs/LEADERBOARD.md */
const CLOUD_URL = '';
const Cloud = {
  get enabled() { return !!CLOUD_URL; },
  async submit(entry) {
    if (!this.enabled) return false;
    try {
      await fetch(CLOUD_URL + '/scores', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry)
      });
      return true;
    } catch (e) { return false; }
  },
  async top(stage) {
    if (!this.enabled) return null;
    try {
      const r = await fetch(CLOUD_URL + '/scores?stage=' + stage + '&limit=20');
      if (!r.ok) return null;
      return await r.json();
    } catch (e) { return null; }
  }
};

const BOT_NAMES = ['Nyx', 'K4RMA', 'Volt', 'Sable', 'Orion-7', 'Mirage', 'Hex', 'Riven', 'ZeroCool', 'Ghostline',
  'Petra', 'Ion', 'Cinder', 'Vex', 'Lumen', 'Nova_09', 'Wraith', 'Sable', 'Echo', 'Talon'];

const Leaderboard = {
  key(stage) { return 'nas_lb_' + stage; },
  local(stage) {
    let list = null;
    try { list = JSON.parse(localStorage.getItem(this.key(stage)) || 'null'); } catch (e) { }
    if (!list) {
      list = [];
      const base = 4000 + stage * 5200;
      BOT_NAMES.forEach((n, i) => {
        list.push({ name: n, score: Math.round(base * (1.35 - i * 0.045) + Math.random() * base * 0.18), bot: true });
      });
      this.save(stage, list);
    }
    return list;
  },
  save(stage, list) { try { localStorage.setItem(this.key(stage), JSON.stringify(list.slice(0, 40))); } catch (e) { } },
  submit(score, stage) {
    const list = this.local(stage);
    list.push({ name: (Save.data.profileName || 'YOU'), score, me: true });
    list.sort((a, b) => b.score - a.score);
    const trimmed = list.slice(0, 30);
    // keep only the best row for the player
    let seen = false;
    const cleaned = trimmed.filter(r => { if (r.me) { if (seen) return false; seen = true; } return true; });
    this.save(stage, cleaned);
    if (typeof FB !== 'undefined' && FB.available) FB.submitScore(stage, score, {});
    if (Cloud.enabled) Cloud.submit({ name: Save.data.profileName || 'YOU', score, stage });
  },
  async top(stage) {
    if (typeof FB !== 'undefined' && FB.available) {
      const rows = await FB.topScores(stage, 20);
      if (rows && rows.length) return rows;
    }
    const cloud = await Cloud.top(stage);
    if (cloud && cloud.length) return cloud;
    return this.local(stage);
  }
};

/* ---------------- quests & achievements ---------------- */
const todayKey = () => new Date().toISOString().slice(0, 10);
const weekKey = () => { const d = new Date(); const y = d.getFullYear(); const s = Math.floor((d - new Date(y, 0, 1)) / 86400000 / 7); return y + '-w' + s; };

const Quest = {
  ensure() {
    const q = Save.data.quests;
    if (q.day !== todayKey()) { q.day = todayKey(); q.daily = {}; DAILY_QUESTS.forEach(d => q.daily[d.id] = 0); }
    if (q.week !== weekKey()) { q.week = weekKey(); q.weekly = {}; WEEKLY_QUESTS.forEach(w => q.weekly[w.id] = 0); }
    Save.write();
  },
  progress(stat, amount) {
    this.ensure();
    const q = Save.data.quests;
    let changed = false;
    DAILY_QUESTS.forEach(d => {
      if (d.stat !== stat) return;
      const cur = q.daily[d.id] || 0;
      const val = stat === 'bestLvl' ? Math.max(cur, amount) : cur + amount;
      if (val !== cur) { q.daily[d.id] = val; changed = true; }
    });
    WEEKLY_QUESTS.forEach(w => {
      if (w.stat !== stat) return;
      const cur = q.weekly[w.id] || 0;
      const val = stat === 'bestLvl' ? Math.max(cur, amount) : cur + amount;
      if (val !== cur) { q.weekly[w.id] = val; changed = true; }
    });
    if (changed) Save.write();
  },
  state(def, bucket) {
    const cur = (Save.data.quests[bucket] || {})[def.id] || 0;
    return { cur: Math.min(cur, def.goal), done: cur >= def.goal, claimed: !!(Save.data.quests[bucket + 'Claimed'] || {})[def.id] };
  },
  claim(def, bucket) {
    const st = this.state(def, bucket);
    if (!st.done || st.claimed) return false;
    Save.data.quests[bucket + 'Claimed'] = Save.data.quests[bucket + 'Claimed'] || {};
    Save.data.quests[bucket + 'Claimed'][def.id] = true;
    Save.data.gems += def.reward;
    Save.write();
    Audio.sfx('buy');
    return true;
  }
};

const Achievements = {
  check() {
    ACHIEVEMENTS.forEach(a => {
      Save.data.totalKills = Save.data.totalKills || 0;
      if (Save.data.achievements.includes(a.id)) return;
      if (a.check(Save.data)) {
        Save.data.achievements.push(a.id);
        Save.data.gems += a.gems;
        UI.toast('AWARD: ' + a.name + ' +' + a.gems + ' GEMS');
        Audio.sfx('win');
      }
    });
    Save.write();
  }
};

/* ============================================================
   UI
   ============================================================ */
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const icon = (name, cls) => '<svg class="ic ' + (cls || '') + '"><use href="#i-' + name + '"/></svg>';

const UI = {
  current: 'title', history: [], levelUpCb: null, reviveTimer: null, resultData: null,
  storeTab: 'gems', questTab: 'daily', boardStage: 1,

  init() {
    Save.load();
    IAP.init();
    Audio.init();
    Quest.ensure();
    this.buildDifficultySeg();
    this.bindGlobal();
    this.refreshCurrency();
    this.renderTitle();
    this.checkDailyAvailable();
    $('#verLine').textContent = 'v' + GAME_VERSION + ' · ' + (IAP.mode === 'demo' ? 'DEMO BILLING' : 'BILLING READY');
    $('#buildLine').textContent = 'v' + GAME_VERSION + ' — Neon Arena Survivors';
    $('#stBilling').textContent = IAP.mode.toUpperCase();
    this.show('title');
    requestAnimationFrame(this.tickHud);
    this.initCloud();
  },

  clearScreens() { $$('.screen').forEach(s => s.classList.remove('on')); },

  /* ---------- cloud (Firebase) ---------- */
  async initCloud() {
    FB.onStatus(() => { this.renderCloudChip(); });
    this.renderCloudChip();
    const ok = await FB.init();
    this.renderCloudChip();
    if (!ok) return;
    const cloud = await FB.pullSave();
    if (cloud) {
      const localFresh = (Save.data.runs || 0) === 0 && (Save.data.totalCoins || 0) === 0;
      const newer = (cloud.updatedAt || 0) > (Save.data.updatedAt || 0);
      if (localFresh && newer) {
        FB.applyCloudSave(cloud);
        this.refreshCurrency(); this.renderTitle();
        this.toast('CLOUD SAVE RESTORED');
      } else if (newer) {
        this._pendingCloud = cloud;
        this.toast('CLOUD SAVE AVAILABLE — OPTIONS → DOWNLOAD');
      } else {
        FB.pushSave(true);
      }
    }
    this.renderSettings();
  },

  renderCloudChip() {
    const chip = $('#cloudChip');
    const title = $('#titleCloud');
    const map = {
      off: ['#4a5a7d', 'OFFLINE', 'cloud'],
      connecting: ['#ffc93c', 'CONNECTING', 'cloud'],
      online: ['#2ee6a8', 'CLOUD ON', 'cloud'],
      error: ['#ff4d6d', 'CLOUD ERROR', 'warn']
    };
    const [color, label, ic] = map[FB.status] || map.off;
    if (chip) {
      chip.style.color = color;
      chip.innerHTML = icon(ic) + ' ' + label;
    }
    if (title) {
      title.style.color = color;
      title.innerHTML = icon(ic) + ' ' + label;
      title.style.display = 'inline-flex';
    }
  },

  onCloudSync(ok, err) {
    this.renderCloudChip();
    if (!ok && err) console.warn('[FB] sync issue', err);
    this.renderSettings();
  },

  async cloudUpload() {
    if (!FB.available) { this.toast('CLOUD NOT AVAILABLE'); return; }
    await FB.pushSave(true);
    this.toast('SAVE UPLOADED');
    this.renderSettings();
  },
  async cloudDownload() {
    if (!FB.available) { this.toast('CLOUD NOT AVAILABLE'); return; }
    const cloud = this._pendingCloud || await FB.pullSave();
    if (!cloud) { this.toast('NO CLOUD SAVE FOUND'); return; }
    FB.applyCloudSave(cloud);
    this._pendingCloud = null;
    this.refreshCurrency(); this.renderTitle(); this.renderSettings();
    this.toast('CLOUD SAVE DOWNLOADED');
  },

  /* ---------- navigation ---------- */
  show(name, opts) {
    if (name === this.current) { this.renderScreen(name); return; }
    this.history.push(this.current);
    if (this.history.length > 12) this.history.shift();
    this.current = name;
    this.clearScreens();
    const el = $('#s-' + name);
    if (el) { el.classList.add('on'); el.classList.add('fade-in'); setTimeout(() => el.classList.remove('fade-in'), 320); }
    this.renderScreen(name);
    Audio.sfx('click');
  },
  back() {
    const prev = this.history.pop() || 'title';
    this.current = prev;
    this.clearScreens();
    const el = $('#s-' + prev);
    if (el) el.classList.add('on');
    this.renderScreen(prev);
    Audio.sfx('click');
  },
  renderScreen(name) {
    switch (name) {
      case 'title': this.renderTitle(); break;
      case 'stages': this.renderStages(); break;
      case 'heroes': this.renderHeroes(); break;
      case 'store': this.renderStore(); break;
      case 'quests': this.renderQuests(); break;
      case 'daily': this.renderDaily(); break;
      case 'board': this.renderBoard(); break;
      case 'settings': this.renderSettings(); break;
    }
    this.refreshCurrency();
  },

  bindGlobal() {
    document.addEventListener('click', (e) => {
      const g = e.target.closest('[data-goto]');
      if (g) { this.show(g.dataset.goto); return; }
      if (e.target.closest('[data-back]')) { this.back(); return; }
    });
    $('#btnPlay').onclick = () => { Audio.sfx('click'); this.show('stages'); };
    $('#pauseBtn').onclick = () => this.togglePause();
    $('#btnResume').onclick = () => this.togglePause();
    $('#btnRestart').onclick = () => { $('#s-pause').classList.remove('on'); $('#hud').classList.remove('on'); startRun(G.stageIdx, G.diffKey); };
    $('#btnAbandon').onclick = () => { $('#s-pause').classList.remove('on'); $('#hud').classList.remove('on'); G.state = 'menu'; this.show('title'); };
    $('#btnRevive').onclick = () => { clearInterval(this.reviveTimer); $('#s-revive').classList.remove('on'); $('#hud').classList.add('on'); doRevive(); };
    $('#btnGiveUp').onclick = () => { clearInterval(this.reviveTimer); $('#s-revive').classList.remove('on'); endRun(false); };
    $('#btnReplay').onclick = () => { $('#s-result').classList.remove('on'); startRun(G.stageIdx, G.diffKey); };
    $('#btnResultHome').onclick = () => { $('#s-result').classList.remove('on'); G.state = 'menu'; this.show('title'); };
    $('#btnNext').onclick = () => {
      const next = Math.min(STAGES.length - 1, G.stageIdx + 1);
      $('#s-result').classList.remove('on');
      startRun(next, G.diffKey);
    };
    $('#btnRewardAd').onclick = () => this.rewardDouble();
    $('#btnClaimDaily').onclick = () => this.claimDaily();
    $('#btnCloudUp').onclick = () => this.cloudUpload();
    $('#btnCloudDown').onclick = () => this.cloudDownload();
    $('#btnReset').onclick = () => {
      if (confirm('Reset all progress? This cannot be undone.')) {
        Save.reset(); Quest.ensure(); this.refreshCurrency(); this.renderTitle(); this.show('title');
      }
    };

    // tabs
    $('#storeTabs').addEventListener('click', e => {
      const t = e.target.closest('.tab'); if (!t) return;
      this.storeTab = t.dataset.tab;
      $$('#storeTabs .tab').forEach(x => x.classList.toggle('on', x === t));
      this.renderStore();
    });
    $('#questTabs').addEventListener('click', e => {
      const t = e.target.closest('.tab'); if (!t) return;
      this.questTab = t.dataset.tab;
      $$('#questTabs .tab').forEach(x => x.classList.toggle('on', x === t));
      this.renderQuests();
    });
    // settings switches
    const bindSwitch = (sel, key) => {
      const el = $(sel);
      el.classList.toggle('on', Save.data.settings[key] !== false);
      el.onclick = () => {
        Save.data.settings[key] = !(Save.data.settings[key] !== false);
        el.classList.toggle('on', Save.data.settings[key]);
        if (key === 'sound') Audio.on = Save.data.settings.sound;
        if (key === 'shake') G.shakeEnabled = Save.data.settings.shake;
        Save.write(); Audio.sfx('click');
      };
    };
    bindSwitch('#swSound', 'sound');
    bindSwitch('#swShake', 'shake');
    bindSwitch('#swNums', 'nums');
    bindSwitch('#swAim', 'aim');
    G.shakeEnabled = Save.data.settings.shake !== false;
  },

  /* ---------- currency / header ---------- */
  refreshCurrency() {
    const d = Save.data;
    $$('.coinChip, #chipCoins').forEach(e => e.textContent = d.coins.toLocaleString());
    $$('.gemChip, #chipGems').forEach(e => e.textContent = d.gems.toLocaleString());
    this.checkDailyAvailable();
  },
  checkDailyAvailable() {
    const canClaim = this.dailyAvailable();
    const dot = $('#dailyDot'); if (dot) dot.style.display = canClaim ? 'block' : 'none';
    const qdot = $('#questDot');
    if (qdot) {
      const anyClaim = [...DAILY_QUESTS].some(d => { const st = Quest.state(d, 'daily'); return st.done && !st.claimed; });
      qdot.style.display = anyClaim ? 'block' : 'none';
    }
  },
  dailyAvailable() {
    const last = Save.data.daily.last;
    return last !== todayKey();
  },

  /* ---------- title ---------- */
  renderTitle() {
    const d = Save.data;
    const hero = HEROES.find(h => h.id === d.selectedHero) || HEROES[0];
    $('#titleHeroName').textContent = hero.name + ' · ' + hero.role.toUpperCase();
    const lv = d.heroLevels[hero.id] || 1;
    const xp = d.heroXp[hero.id] || 0;
    const need = heroXpNeeded(lv);
    $('#titleHeroLevel').textContent = 'LEVEL ' + lv + ' · ' + Math.floor(xp) + ' / ' + need + ' XP';
    const nextStage = Math.min(STAGES.length, (d.unlockedStage || 1));
    $('#titleEyebrow').textContent = nextStage >= STAGES.length ? 'ALL STAGES UNLOCKED' : 'NEXT UP · STAGE ' + nextStage + ' · ' + STAGES[nextStage - 1].name.toUpperCase();
    this.refreshCurrency();
  },

  /* ---------- stages ---------- */
  buildDifficultySeg() {
    const seg = $('#diffSeg');
    const cur = Save.data.settings.difficulty || 'normal';
    Object.keys(DIFFICULTIES).forEach(k => {
      const d = DIFFICULTIES[k];
      const btn = document.createElement('button');
      btn.textContent = d.name;
      btn.className = (k === cur ? 'on' : '');
      btn.onclick = () => {
        Save.data.settings.difficulty = k; Save.write();
        $$('#diffSeg button').forEach(b => b.classList.remove('on'));
        btn.classList.add('on');
        $('#diffDesc').textContent = d.desc;
        Audio.sfx('click');
      };
      seg.appendChild(btn);
    });
    $('#diffDesc').textContent = DIFFICULTIES[cur].desc;
  },
  renderStages() {
    const list = $('#stageList');
    list.innerHTML = '';
    const unlocked = Save.data.unlockedStage || 1;
    STAGES.forEach((st, i) => {
      const locked = st.id > unlocked;
      const stars = Save.data.stars[st.id] || 0;
      const best = Save.data.bestScore[st.id] || 0;
      const el = document.createElement('div');
      el.className = 'stage-card' + (locked ? ' locked' : '');
      const goalText = st.endless ? 'ENDLESS' :
        st.goal.type === 'survive' ? 'SURVIVE ' + st.goal.n + 's' :
        st.goal.type === 'kills' ? 'KILL ' + st.goal.n : 'BEAT ' + st.goal.n + ' WARDEN' + (st.goal.n > 1 ? 'S' : '');
      el.innerHTML =
        '<div class="thumb" style="background:linear-gradient(150deg,' + st.palette[2] + ',' + st.palette[1] + ')">' +
        (locked ? '<svg class="ic" style="font-size:20px;color:#fff;filter:drop-shadow(0 1px 3px rgba(0,0,0,.55))"><use href="#i-lock"/></svg>' : '<span style="font-size:20px;color:#06121f">' + st.id + '</span>') +
        '<div class="glowring"></div></div>' +
        '<div class="info"><div class="nm">' + st.name + '</div>' +
        '<div class="meta">' + goalText + (st.endless ? ' · ∞' : (st.goal.type === 'survive' && st.goal.n === st.dur ? '' : ' · ' + st.dur + 's')) + (best ? ' · best ' + best.toLocaleString() : '') + '</div>' +
        '<div class="stars">' + [0, 1, 2].map(k => '<svg class="ic ' + (k < stars ? 'on' : '') + '"><use href="#i-star"/></svg>').join('') + '</div></div>' +
        '<svg class="ic" style="font-size:18px;color:#4a5a7d"><use href="#i-arrow-right"/></svg>';
      if (!locked) el.onclick = () => {
        Audio.sfx('click');
        $$('.screen').forEach(s => s.classList.remove('on'));
        startRun(i, Save.data.settings.difficulty || 'normal');
        $('#hud').classList.add('on');
        $('#dashBtn').classList.add('on');
      };
      list.appendChild(el);
    });
  },

  /* ---------- heroes ---------- */
  renderHeroes() {
    const list = $('#heroList');
    list.innerHTML = '';
    HEROES.forEach(h => {
      const owned = Save.data.ownedHeroes.includes(h.id);
      const sel = Save.data.selectedHero === h.id;
      const lv = Save.data.heroLevels[h.id] || 1;
      const xp = Save.data.heroXp[h.id] || 0;
      const need = heroXpNeeded(lv);
      const el = document.createElement('div');
      el.className = 'card selectable' + (sel ? ' sel' : '') + (owned ? '' : ' locked');
      el.innerHTML =
        '<div class="row" style="gap:12px">' +
        '<div style="width:52px;height:52px;border-radius:15px;display:grid;place-items:center;flex:0 0 auto;' +
        'background:radial-gradient(circle at 30% 25%,' + h.theme + '55,' + h.theme + '14);border:1px solid ' + h.theme + '66">' +
        '<svg class="ic" style="font-size:24px;color:' + h.theme + '"><use href="#i-' + (h.id === 'blaze' ? 'fire' : h.id === 'titan' ? 'shield' : h.id === 'echo' ? 'sparkle' : 'orbit') + '"/></svg></div>' +
        '<div class="grow"><div class="row between"><b style="font-size:15px">' + h.name + '</b>' +
        (sel ? '<span class="tag best">SELECTED</span>' : '') + '</div>' +
        '<div class="tiny dim" style="margin-top:2px">' + h.role.toUpperCase() + ' · ' + h.perk + '</div>' +
        '<div class="tiny muted" style="margin-top:4px">' + h.desc + '</div></div></div>' +
        '<div class="row between" style="margin-top:10px">' +
        '<div class="tiny" style="color:#9fb6dd">LV ' + lv + ' · ' + Math.floor(xp) + '/' + need + ' XP</div>' +
        (owned
          ? '<button class="btn sm ' + (sel ? 'ghost' : 'primary') + '" data-hero="' + h.id + '">' + (sel ? 'ACTIVE' : 'SELECT') + '</button>'
          : '<button class="btn sm gold" data-buyhero="' + h.id + '">' + icon('gem') + ' ' + h.unlock.cost + '</button>') +
        '</div>';
      list.appendChild(el);
    });
    list.querySelectorAll('[data-hero]').forEach(b => b.onclick = () => {
      Save.data.selectedHero = b.dataset.hero; Save.write(); Audio.sfx('click'); this.renderHeroes(); this.renderTitle();
    });
    list.querySelectorAll('[data-buyhero]').forEach(b => b.onclick = () => {
      const h = HEROES.find(x => x.id === b.dataset.buyhero);
      if (Save.data.gems < h.unlock.cost) { this.toast('NOT ENOUGH GEMS'); Audio.sfx('deny'); return; }
      Save.data.gems -= h.unlock.cost;
      Save.data.ownedHeroes.push(h.id);
      Save.data.selectedHero = h.id;
      Save.write(); Audio.sfx('buy'); this.renderHeroes(); this.refreshCurrency(); this.renderTitle();
      if (typeof FB !== 'undefined') { FB.log('hero_unlock', { hero: h.id }); FB.pushSave(); }
      this.toast(h.name + ' UNLOCKED');
    });
  },

  /* ---------- store ---------- */
  renderStore() {
    const list = $('#storeList');
    list.innerHTML = '';
    const mode = IAP.mode;
    $('#storeNoticeText').textContent = mode === 'demo'
      ? 'Billing bridge not detected — purchases run in DEMO mode (no charge). Wire Play Billing to go live.'
      : 'Billing connected. Prices come from Google Play.';

    if (this.storeTab === 'gems') {
      PRODUCTS.forEach(p => {
        const owned = Save.data.ownedProducts.includes(p.sku);
        const el = document.createElement('div');
        el.className = 'shop-item';
        el.innerHTML =
          '<div class="art"><svg class="ic" style="color:#9fe8ff"><use href="#i-' + p.art + '"/></svg></div>' +
          '<div class="body"><div class="nm">' + p.name +
          (p.tag ? ' <span class="tag ' + p.tag + '">' + p.tag + '</span>' : '') + '</div>' +
          '<div class="ds">' + p.desc + '</div></div>' +
          '<button class="price-btn ' + (owned && p.oneTime ? 'owned' : '') + '" data-sku="' + p.sku + '" ' + (owned && p.oneTime ? 'disabled' : '') + '>' +
          (owned && p.oneTime ? 'OWNED' : p.price) +
          '<span class="sub">' + (owned && p.oneTime ? '' : (p.oneTime ? 'ONE-TIME' : p.sku === 'neon_pass' ? 'SEASON 1' : 'PACK')) + '</span></button>';
        list.appendChild(el);
      });
      list.querySelectorAll('[data-sku]').forEach(b => b.onclick = () => this.buyProduct(b.dataset.sku));
    } else if (this.storeTab === 'skins') {
      SKINS.forEach(s => {
        const owned = Save.data.ownedSkins.includes(s.id);
        const sel = Save.data.selectedSkin === s.id;
        const col = s.theme ? s.theme.player : '#7ef4ff';
        const el = document.createElement('div');
        el.className = 'shop-item';
        el.innerHTML =
          '<div class="art" style="background:linear-gradient(150deg,' + col + '66,' + col + '12)">' +
          '<svg class="ic" style="color:' + col + '"><use href="#i-sparkle"/></svg></div>' +
          '<div class="body"><div class="nm">' + s.name + (sel ? ' <span class="tag best">EQUIPPED</span>' : '') + '</div>' +
          '<div class="ds">Player colour: ' + (s.theme ? s.theme.player : 'default') + '</div></div>' +
          (s.price === 0 ? '<button class="price-btn owned" disabled>FREE</button>' :
            owned
              ? '<button class="price-btn" data-skin="' + s.id + '">' + (sel ? 'EQUIPPED' : 'EQUIP') + '</button>'
              : '<button class="price-btn" data-buyskin="' + s.id + '">' + icon('gem') + ' ' + s.price + '</button>');
        list.appendChild(el);
      });
      list.querySelectorAll('[data-skin]').forEach(b => b.onclick = () => {
        Save.data.selectedSkin = b.dataset.skin; Save.write(); Audio.sfx('click'); this.renderStore();
      });
      list.querySelectorAll('[data-buyskin]').forEach(b => b.onclick = () => {
        const s = SKINS.find(x => x.id === b.dataset.buyskin);
        if (Save.data.gems < s.price) { this.toast('NOT ENOUGH GEMS'); Audio.sfx('deny'); return; }
        Save.data.gems -= s.price;
        Save.data.ownedSkins.push(s.id);
        Save.data.selectedSkin = s.id;
        Save.write(); Audio.sfx('buy'); this.renderStore(); this.refreshCurrency();
      });
    } else {
      META_UPGRADES.forEach(m => {
        const lv = Save.data.metaUpgrades[m.id] || 0;
        const maxed = lv >= m.max;
        const cost = maxed ? 0 : m.cost(lv);
        const el = document.createElement('div');
        el.className = 'shop-item';
        el.innerHTML =
          '<div class="art"><svg class="ic" style="color:#ffd15c"><use href="#i-' + m.icon + '"/></svg></div>' +
          '<div class="body"><div class="nm">' + m.name + ' <span class="tag new">LV ' + lv + '/' + m.max + '</span></div>' +
          '<div class="ds">' + m.desc + ' per level</div></div>' +
          '<button class="price-btn ' + (maxed ? 'owned' : '') + '" data-meta="' + m.id + '" ' + (maxed ? 'disabled' : '') + '>' +
          (maxed ? 'MAX' : icon('coin') + ' ' + cost) + '</button>';
        list.appendChild(el);
      });
      list.querySelectorAll('[data-meta]').forEach(b => b.onclick = () => {
        const m = META_UPGRADES.find(x => x.id === b.dataset.meta);
        const lv = Save.data.metaUpgrades[m.id] || 0;
        const cost = m.cost(lv);
        if (Save.data.coins < cost) { this.toast('NOT ENOUGH COINS'); Audio.sfx('deny'); return; }
        Save.data.coins -= cost;
        Save.data.metaUpgrades[m.id] = lv + 1;
        Save.write(); Audio.sfx('buy'); this.renderStore(); this.refreshCurrency();
        if (typeof FB !== 'undefined') FB.pushSave();
      });
    }
  },

  async buyProduct(sku) {
    const p = PRODUCTS.find(x => x.sku === sku);
    if (!p) return;
    const res = await IAP.buy(p);
    if (!res.ok) { this.toast(res.error || 'PURCHASE FAILED'); Audio.sfx('deny'); return; }
    if (res.pending) { this.toast('CHECKING PURCHASE…'); return; }
    // grant
    Save.data.gems += p.gems || 0;
    Save.data.coins += p.coins || 0;
    if (p.hero && !Save.data.ownedHeroes.includes(p.hero)) Save.data.ownedHeroes.push(p.hero);
    if (p.oneTime && !Save.data.ownedProducts.includes(sku)) Save.data.ownedProducts.push(sku);
    Save.write();
    Audio.sfx('buy');
    if (typeof FB !== 'undefined') {
      FB.log('iap_purchase', { sku: p.sku, value: p.price, currency: 'USD', demo: !!res.demo });
      FB.pushSave();
    }
    this.refreshCurrency(); this.renderStore();
    this.toast(res.demo ? 'DEMO PURCHASE — ' + p.name + ' GRANTED' : 'PURCHASED: ' + p.name);
  },

  /* ---------- quests ---------- */
  renderQuests() {
    const list = $('#questList');
    list.innerHTML = '';
    const render = (defs, bucket, isAchv) => {
      defs.forEach(def => {
        let el = document.createElement('div');
        if (isAchv) {
          const got = Save.data.achievements.includes(def.id);
          el.className = 'quest' + (got ? ' done' : '');
          el.innerHTML = '<svg class="ic" style="font-size:19px;color:' + (got ? '#2ee6a8' : '#4a5a7d') + '"><use href="#i-' + (got ? 'check' : 'lock') + '"/></svg>' +
            '<div class="grow"><div style="font-weight:800;font-size:13px">' + def.name + '</div>' +
            '<div class="tiny dim">' + def.desc + '</div></div>' +
            '<span class="cur gem" style="font-size:11px">' + icon('gem') + def.gems + '</span>';
        } else {
          const st = Quest.state(def, bucket);
          el.className = 'quest' + (st.done ? ' done' : '');
          el.innerHTML = '<div class="grow"><div class="row between"><div style="font-weight:800;font-size:13px">' + def.text + '</div>' +
            '<span class="tiny dim">' + st.cur + '/' + def.goal + '</span></div>' +
            '<div class="progress"><i style="width:' + Math.min(100, st.cur / def.goal * 100) + '%"></i></div></div>' +
            (st.claimed ? '<span class="cur" style="font-size:11px;color:#2ee6a8">' + icon('check') + '</span>'
              : st.done ? '<button class="btn sm gold" data-claim="' + def.id + '" data-bucket="' + bucket + '">CLAIM</button>'
                : '<span class="cur gem" style="font-size:11px">' + icon('gem') + def.reward + '</span>');
        }
        list.appendChild(el);
      });
    };
    if (this.questTab === 'daily') render(DAILY_QUESTS, 'daily');
    else if (this.questTab === 'weekly') render(WEEKLY_QUESTS, 'weekly');
    else render(ACHIEVEMENTS, null, true);

    list.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => {
      const bucket = b.dataset.bucket;
      const defs = bucket === 'daily' ? DAILY_QUESTS : WEEKLY_QUESTS;
      const def = defs.find(d => d.id === b.dataset.claim);
      if (Quest.claim(def, bucket)) {
        if (typeof FB !== 'undefined') { FB.log('quest_claim', { quest: def.id, gems: def.reward }); FB.pushSave(); }
        this.toast('+' + def.reward + ' GEMS');
        this.renderQuests(); this.refreshCurrency();
      }
    });
  },

  /* ---------- daily ---------- */
  renderDaily() {
    const grid = $('#dailyGrid');
    grid.innerHTML = '';
    const streak = Save.data.daily.streak || 0;
    $('#streakText').textContent = streak + ' DAY' + (streak === 1 ? '' : 'S');
    DAILY_LADDER.forEach((d, i) => {
      const claimed = i < streak;
      const isToday = i === streak && this.dailyAvailable();
      const el = document.createElement('div');
      el.className = 'day' + (claimed ? ' claimed' : '') + (isToday ? ' today' : '');
      el.innerHTML = '<div class="tiny" style="opacity:.75">DAY ' + d.day + '</div>' +
        icon(claimed ? 'check' : (d.gems ? 'gem' : 'coin')) +
        '<div style="font-size:10px">' + (d.gems ? d.gems + 'g' : d.coins + 'c') + '</div>';
      grid.appendChild(el);
    });
    $('#btnClaimDaily').disabled = !this.dailyAvailable();
    $('#btnClaimDaily').textContent = this.dailyAvailable() ? 'CLAIM DAY ' + (streak + 1) : 'COME BACK TOMORROW';
  },
  claimDaily() {
    if (!this.dailyAvailable()) return;
    const streak = Math.min(6, Save.data.daily.streak || 0);
    const reward = DAILY_LADDER[streak] || DAILY_LADDER[0];
    Save.data.coins += reward.coins;
    Save.data.gems += reward.gems;
    Save.data.daily.streak = streak + 1;
    Save.data.daily.last = todayKey();
    Save.write();
    Audio.sfx('win');
    this.toast('+' + reward.coins + ' COINS, +' + reward.gems + ' GEMS');
    this.renderDaily(); this.refreshCurrency(); this.checkDailyAvailable();
    if (typeof FB !== 'undefined') { FB.log('daily_claim', { day: Save.data.daily.streak }); FB.pushSave(); }
  },

  /* ---------- leaderboard ---------- */
  async renderBoard() {
    const seg = $('#boardSeg');
    if (!seg.dataset.built) {
      seg.innerHTML = '';
      [1, 3, 5, 7].forEach(id => {
        const st = STAGES.find(s => s.id === id);
        const b = document.createElement('button');
        b.textContent = 'S' + id;
        b.className = id === this.boardStage ? 'on' : '';
        b.onclick = () => { this.boardStage = id; $$('#boardSeg button').forEach(x => x.classList.remove('on')); b.classList.add('on'); this.renderBoard(); };
        seg.appendChild(b);
      });
      seg.dataset.built = '1';
    }
    const list = $('#boardList');
    list.innerHTML = '<div class="center tiny dim" style="padding:16px">Loading ranks…</div>';
    const rows = (await Leaderboard.top(this.boardStage) || []).slice()
      .sort((a, b) => (b.score | 0) - (a.score | 0));
    list.innerHTML = '';
    rows.slice(0, 20).forEach((r, i) => {
      const el = document.createElement('div');
      el.className = 'lb-row' + (r.me ? ' me' : '');
      el.innerHTML = '<div class="rank ' + (i < 3 ? 'top' : '') + '">' + (i + 1) + '</div>' +
        '<div class="nm">' + (r.me ? 'YOU' : r.name) + '</div>' +
        '<div class="sc">' + Number(r.score).toLocaleString() + '</div>';
      list.appendChild(el);
    });
    const global = (typeof FB !== 'undefined' && FB.available);
    $('#boardNoticeText').textContent = global
      ? 'Global leaderboard — live via Firebase Firestore.'
      : 'Offline leaderboard with rival ghosts. Add your Firebase config (docs/FIREBASE_SETUP.md) for global ranks.';
  },

  /* ---------- settings ---------- */
  renderSettings() {
    const cs = $('#cloudStatus'), uidEl = $('#cloudUid'), syncEl = $('#cloudLastSync');
    if (cs) {
      cs.textContent = FB.status.toUpperCase();
      cs.style.color = FB.status === 'online' ? '#2ee6a8' : FB.status === 'error' ? '#ff4d6d' : '#8b9cc4';
    }
    if (uidEl) uidEl.textContent = FB.uid ? FB.uid.slice(0, 10) + '…' : '—';
    if (syncEl) syncEl.textContent = FB.lastSync ? new Date(FB.lastSync).toLocaleTimeString() : 'never';
    const btnUp = $('#btnCloudUp'), btnDown = $('#btnCloudDown');
    if (btnUp) btnUp.disabled = !FB.available;
    if (btnDown) btnDown.disabled = !FB.available;
    if ($('#btnCloudIn')) $('#btnCloudIn').disabled = !FB.available && !this._pendingCloud;
    $('#stRuns').textContent = Save.data.runs || 0;
    $('#stKills').textContent = (Save.data.totalKills || 0).toLocaleString();
    $('#stBosses').textContent = (Save.data.totalBosses || 0).toLocaleString();
    $('#stLevel').textContent = Save.data.bestLevel || 1;
    $('#stBilling').textContent = IAP.mode.toUpperCase();
  },

  /* ---------- HUD ---------- */
  tickHud() {
    requestAnimationFrame(UI.tickHud);
    if (G.state !== 'run' || !G.p) return;
    const p = G.p;
    $('#hudTimer').textContent = fmtTime(G.stage.endless ? G.t : Math.max(0, Math.min(G.t, G.stage.dur)));
    $('#hudStage').textContent = 'STAGE ' + G.stage.id + ' · ' + G.diff.name.toUpperCase();
    $('#hudKills').textContent = G.kills;
    $('#hudCoins').textContent = G.coins;
    $('#hudLevel').textContent = 'LV ' + p.lvl;
    $('#hpFill').style.transform = 'scaleX(' + clamp(p.hp / p.maxHp, 0, 1) + ')';
    $('#xpFill').style.transform = 'scaleX(' + clamp(p.xp / p.xpNext, 0, 1) + ')';
    const obj = G.stage.endless ? 'ENDLESS · ' + fmtTime(G.t)
      : G.objective.type === 'survive' ? 'SURVIVE ' + Math.max(0, Math.ceil(G.stage.goal.n - G.t)) + 's'
        : G.objective.type === 'kills' ? G.objective.n + ' KILLS LEFT'
          : G.objective.n + ' WARDEN LEFT';
    $('#hudObjective').textContent = obj;
    const boss = G.bossRef;
    if (boss && !boss.dead) {
      $('#bossFill').style.transform = 'scaleX(' + clamp(boss.hp / boss.maxHp, 0, 1) + ')';
    }
  },
  refreshHud() { },
  bossBar(on) { $('#bossWrap').classList.toggle('on', !!on); },
  toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => t.classList.remove('on'), 1900);
  },
  banner(text) {
    const b = $('#waveBanner');
    $('#waveText').textContent = text;
    b.classList.add('on');
    clearTimeout(this._bannerT);
    this._bannerT = setTimeout(() => b.classList.remove('on'), 1500);
  },

  /* ---------- level up ---------- */
  showLevelUp(cards, cb, title) {
    this.levelUpCb = cb;
    $('#luEyebrow').textContent = title === 'CHEST REWARD' ? 'CHEST' : 'LEVEL ' + G.p.lvl;
    $('#luTitle').textContent = title === 'CHEST REWARD' ? 'CHEST REWARD' : 'CHOOSE ONE';
    const wrap = $('#upCards');
    wrap.innerHTML = '';
    if (!cards.length) {
      wrap.innerHTML = '<div class="card center" style="padding:26px"><b>MAXED OUT</b><div class="small muted" style="margin-top:6px">Every upgrade is yours.</div>' +
        '<button class="btn primary block" id="luSkip" style="margin-top:14px">CONTINUE</button></div>';
      $('#luSkip').onclick = () => { $('#s-levelup').classList.remove('on'); cb(); };
      this.clearScreens(); $('#s-levelup').classList.add('on');
      return;
    }
    cards.forEach(c => {
      const el = document.createElement('div');
      el.className = 'up-card' + (c.rare ? ' rare' : '');
      const lvlText = c.kind === 'evolve' ? 'EVOLUTION' : 'Lv ' + (c.lvl || 1) + (c.max ? ' / ' + c.max : '');
      el.innerHTML = '<div class="glyph"><svg class="ic"><use href="#i-' + c.icon + '"/></svg></div>' +
        '<div class="txt"><div class="nm">' + c.name + '</div><div class="ds">' + c.desc + '</div>' +
        '<div class="lvl">' + lvlText + '</div></div>';
      el.onclick = () => {
        Audio.sfx(c.kind === 'evolve' ? 'win' : 'upgrade');
        applyUpgrade(c);
        $('#s-levelup').classList.remove('on');
        cb(c);
      };
      wrap.appendChild(el);
    });
    this.clearScreens();
    $('#s-levelup').classList.add('on');
    Audio.sfx('levelup');
  },
  hideLevelUp() { $('#s-levelup').classList.remove('on'); },

  /* ---------- pause ---------- */
  togglePause() {
    if (G.state === 'run') {
      G.state = 'paused';
      const p = G.p;
      $('#pauseStats').innerHTML =
        '<div class="row between small" style="padding:4px 0"><span class="muted">Stage</span><b>' + G.stage.name + '</b></div>' +
        '<div class="row between small" style="padding:4px 0"><span class="muted">Time</span><b>' + fmtTime(G.t) + '</b></div>' +
        '<div class="row between small" style="padding:4px 0"><span class="muted">Kills</span><b>' + G.kills + '</b></div>' +
        '<div class="row between small" style="padding:4px 0"><span class="muted">Level</span><b>' + p.lvl + '</b></div>' +
        '<div class="row between small" style="padding:4px 0"><span class="muted">Weapons</span><b>' + this.weaponSummary() + '</b></div>';
      this.clearScreens();
      $('#s-pause').classList.add('on');
      Audio.sfx('click');
    } else if (G.state === 'paused') {
      G.state = 'run';
      $('#s-pause').classList.remove('on');
      Audio.sfx('click');
    }
  },
  weaponSummary() {
    const p = G.p; if (!p) return '—';
    const out = [];
    for (const k in p.weapons) if (p.weapons[k].lvl > 0) out.push(WEAPONS[k].name.split(' ')[0] + ' ' + p.weapons[k].lvl + (p.evolved[k] ? '★' : ''));
    return out.join(' · ') || '—';
  },

  /* ---------- revive ---------- */
  showRevive() {
    $('#hud').classList.remove('on');
    this.clearScreens();
    $('#s-revive').classList.add('on');
    let n = 6;
    $('#reviveCount').textContent = n;
    clearInterval(this.reviveTimer);
    this.reviveTimer = setInterval(() => {
      n--;
      $('#reviveCount').textContent = Math.max(0, n);
      if (n <= 0) {
        clearInterval(this.reviveTimer);
        $('#s-revive').classList.remove('on');
        endRun(false);
      }
    }, 1000);
  },

  /* ---------- result ---------- */
  showResult(res) {
    this.resultData = res;
    $('#hud').classList.remove('on');
    $('#dashBtn').classList.remove('on');
    $('#resEyebrow').textContent = 'STAGE ' + res.stageId + ' · ' + res.stageName.toUpperCase();
    $('#resTitle').textContent = res.cleared ? 'STAGE CLEARED' : (res.ended === 'timeout' ? 'TIME UP' : 'DEFEATED');
    $('#resStars').innerHTML = [0, 1, 2].map(i => '<svg class="ic ' + (i < res.stars ? 'on' : '') + '" style="font-size:22px"><use href="#i-star"/></svg>').join('');
    $('#resStats').innerHTML =
      '<div class="stat"><div class="v">' + fmtTime(res.time) + '</div><div class="k">Time</div></div>' +
      '<div class="stat"><div class="v">' + res.kills + '</div><div class="k">Kills</div></div>' +
      '<div class="stat"><div class="v">' + res.level + '</div><div class="k">Level</div></div>' +
      '<div class="stat"><div class="v">' + res.bosses + '</div><div class="k">Wardens</div></div>' +
      '<div class="stat" style="grid-column:span 2"><div class="v">' + res.score.toLocaleString() + '</div><div class="k">Score</div></div>';
    $('#resCoins').textContent = '+' + res.coins.toLocaleString();
    $('#resGems').textContent = '+' + res.gems;
    $('#resHeroXp').textContent = '+' + res.heroXp + ' XP';
    $('#btnNext').style.display = (res.cleared && res.stageId < STAGES.length) ? 'flex' : 'none';
    $('#btnRewardAd').style.display = res.cleared || res.kills > 30 ? 'flex' : 'none';
    $('#btnRewardAd').disabled = !!G.doubleRewards;
    if (G.doubleRewards) $('#btnRewardAd').innerHTML = icon('check') + ' COINS DOUBLED';
    this.clearScreens();
    $('#s-result').classList.add('on');
    Audio.sfx(res.cleared ? 'win' : 'lose');
  },
  async rewardDouble() {
    if (G.doubleRewards || !this.resultData) return;
    G.doubleRewards = true;
    const add = this.resultData.coins;
    Save.data.coins += add;
    Save.data.totalCoins += add;
    Save.write();
    this.refreshCurrency();
    $('#btnRewardAd').innerHTML = icon('check') + ' COINS DOUBLED';
    $('#btnRewardAd').disabled = true;
    $('#resCoins').textContent = '+' + (add * 2).toLocaleString();
    Audio.sfx('buy');
    this.toast('+' + add.toLocaleString() + ' BONUS COINS');
  }
};

function fmtTime(s) {
  s = Math.max(0, Math.floor(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

/* ---------------- boot ---------------- */
window.addEventListener('load', () => {
  resizeCanvas();
  UI.init();
  Input.init();
  drawMenu(0);
  requestAnimationFrame(loop);
});
window.addEventListener('error', e => {
  console.error('[NAS] error', e.message);
});
