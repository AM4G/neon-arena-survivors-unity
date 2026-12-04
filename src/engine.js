/* ============================================================
   ENGINE — simulation + rendering. No DOM UI logic here.
   ============================================================ */
const cv = document.getElementById('game');
const cx = cv.getContext('2d', { alpha: false });
let VW = 0, VH = 0, DPR = 1;

function resizeCanvas() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  VW = window.innerWidth; VH = window.innerHeight;
  cv.width = Math.floor(VW * DPR); cv.height = Math.floor(VH * DPR);
  cv.style.width = VW + 'px'; cv.style.height = VH + 'px';
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resizeCanvas);

const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[(Math.random() * arr.length) | 0];
const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
const ARENA = 1250;
/* World→screen zoom. Without this the arena looks empty on a 412px-wide phone. */
function zoom() { return VW < 520 ? 1.62 : (VW < 900 ? 1.25 : 1.0); }
const spawnDist = () => (Math.max(VW, VH) / 2) / zoom() * 0.82 + 30;

const G = {
  state: 'menu',           // menu | run | levelup | paused | revive | result
  stageIdx: 0, stage: STAGES[0], diffKey: 'normal', diff: DIFFICULTIES.normal,
  t: 0, dmgTakenMul: 1,
  p: null,
  enemies: [], shots: [], eShots: [], gems: [], parts: [], nums: [], rings: [], zones: [],
  cam: { x: 0, y: 0 }, shake: 0, flash: 0,
  kills: 0, bosses: 0, coins: 0, spawnT: 0, bossIdx: 0, bossRef: null,
  objective: { type: 'survive', n: 0, done: false },
  revivesUsed: 0, levelUps: 0, slotRolls: [], toastT: 0,
  time: 0, lastTs: 0, quality: 1
};

/* ---------------- run lifecycle ---------------- */
function startRun(stageIdx, diffKey) {
  const prof = Save.data;
  G.stageIdx = stageIdx;
  G.stage = STAGES[stageIdx];
  G.diffKey = diffKey || prof.settings.difficulty || 'normal';
  G.diff = DIFFICULTIES[G.diffKey] || DIFFICULTIES.normal;

  const hero = HEROES.find(h => h.id === prof.selectedHero) || HEROES[0];
  const heroLv = prof.heroLevels[hero.id] || 1;
  const m = id => prof.metaUpgrades[id] || 0;

  const p = {
    heroId: hero.id, theme: (SKINS.find(s => s.id === prof.selectedSkin) || SKINS[0]).theme,
    x: 0, y: 0, r: 15,
    hp: 100, maxHp: 100,
    speed: hero.speed,
    dmgMul: hero.dmg,
    armor: hero.armor,
    crit: hero.crit,
    magnet: 110,
    regen: 0.6,
    xpMul: 1, haster: 1, areaMul: 1, luckMul: 1,
    extraProjectiles: 0,
    lvl: 1, xp: 0, xpNext: 10,
    dashCd: 0, dashT: 0, dashDx: 0, dashDy: 0,
    invuln: 1.8, face: -Math.PI / 2, trail: [],
    weapons: { bolt: { lvl: 1, cd: 0 }, orbit: { lvl: 0, cd: 0 }, nova: { lvl: 0, cd: 0 }, lightning: { lvl: 0, cd: 0 }, frost: { lvl: 0, cd: 0 } },
    evolved: {}, passives: {}, shape: hero.shape, hurtT: 0
  };

  // hero level bonus (long-term progression)
  p.maxHp = hero.hp + (heroLv - 1) * 6 + m('vit') * 8;
  p.hp = p.maxHp;
  p.dmgMul *= (1 + (heroLv - 1) * 0.03) * (1 + m('power') * 0.04);
  p.speed *= 1 + m('swift') * 0.025;
  p.magnet *= 1 + m('magnet') * 0.08;
  p.luckMul = 1 + m('luck') * 0.06;
  p.armor += hero.id === 'titan' ? 0 : 0;
  if (hero.perkApply) hero.perkApply(p);
  // head start upgrade
  for (let i = 0; i < m('start'); i++) { p.lvl++; }

  G.p = p;
  G.enemies = []; G.shots = []; G.eShots = []; G.gems = []; G.parts = []; G.nums = []; G.rings = []; G.zones = [];
  G.kills = 0; G.bosses = 0; G.coins = 0; G.spawnT = 0.8; G.bossIdx = 0; G.bossRef = null;
  G.t = 0; G.shake = 0; G.flash = 0; G.revivesUsed = 0; G.levelUps = 0;
  G.objective = { type: G.stage.goal.type, n: G.stage.goal.n, done: false };
  G.stageCleared = false;
  G.dmgTakenMul = G.diff.dmg;
  G.state = 'run';

  if (typeof FB !== 'undefined') FB.log('run_start', { stage: G.stage.id, difficulty: G.diffKey, hero: p.heroId });

  // opening wave: a few enemies already closing in (empty screens feel dead)
  const openN = 6;
  for (let i = 0; i < openN; i++) {
    spawnEnemy('grunt', (i / openN) * TAU + rnd(-0.2, 0.2), spawnDist() * rnd(0.42, 0.72));
  }

  // head-start levels give upgrades immediately
  if (m('start') > 0) for (let i = 0; i < m('start'); i++) queueLevelUp();
}

function runStat(key) { return key; }

function endRun(cleared) {
  const prof = Save.data;
  const dur = G.stage.endless ? G.t : Math.min(G.t, G.stage.dur);
  const hpPct = G.p ? G.p.hp / G.p.maxHp : 0;
  let stars = 0;
  if (cleared) {
    stars = 1;
    if (hpPct >= 0.4) stars++;
    if (hpPct >= 0.7) stars++;
  }
  if (cleared) prof.unlockedStage = Math.max(prof.unlockedStage || 1, Math.min(STAGES.length, G.stage.id + 1));
  const prevStars = prof.stars[G.stage.id] || 0;
  const firstClear = cleared && prevStars === 0;
  prof.stars[G.stage.id] = Math.max(prevStars, stars);

  let coins = Math.floor((G.coins + G.kills * 2 + (cleared ? G.stage.rewardCoins : 0)) * G.diff.reward * (1 + (prof.metaUpgrades.luck || 0) * 0.06));
  let gems = cleared ? Math.round(G.stage.rewardGems * (firstClear ? 1 : 0.25)) : 0;
  if (G.doubleRewards) { coins *= 2; }

  prof.coins += coins;
  prof.gems += gems;
  prof.totalCoins += coins;

  // hero xp
  const heroXp = Math.floor((G.kills * 0.5 + dur * 1.5 + (cleared ? 60 : 0)) * G.diff.reward);
  addHeroXp(G.p.heroId, heroXp);

  // quests + achievements
  Quest.progress('kills', G.kills);
  Quest.progress('runs', 1);
  Quest.progress('coins', coins);
  Quest.progress('bosses', G.bosses);
  Quest.progress('bestLvl', G.p.lvl);
  if (cleared) Quest.progress('clears', 1);
  Achievements.check();

  const score = Math.floor((G.kills * 12 + dur * 22 + G.bosses * 900) * (G.diffKey === 'hard' ? 1.3 : 1) + stars * 500);
  prof.runs++;
  prof.totalKills += G.kills;
  prof.totalBosses += G.bosses;
  prof.bestLevel = Math.max(prof.bestLevel, G.p.lvl);
  if (score > (prof.bestScore[G.stage.id] || 0)) prof.bestScore[G.stage.id] = score;
  Leaderboard.submit(score, G.stage.id);
  Save.write();
  if (typeof FB !== 'undefined') {
    FB.log(cleared ? 'stage_clear' : 'run_end', {
      stage: G.stage.id, difficulty: G.diffKey, cleared: cleared ? 1 : 0,
      stars: stars, kills: G.kills, level: G.p.lvl, seconds: Math.round(dur),
      score: score, revives: G.revivesUsed
    });
    FB.pushSave();
  }

  G.state = 'result';
  const result = {
    cleared, stars, firstClear, coins, gems, heroXp, score,
    kills: G.kills, bosses: G.bosses, level: G.p.lvl, time: dur,
    stageId: G.stage.id, stageName: G.stage.name, ended: G.endedReason || (cleared ? 'cleared' : 'down'),
    unlockStage: cleared ? Math.min(STAGES.length - 1, G.stageIdx + 1) : null
  };
  UI.showResult(result);
}

function queueLevelUp() {
  G.p.lvl++;
  if (typeof FB !== 'undefined') FB.log('level_up', { level: G.p.lvl, stage: G.stage ? G.stage.id : 0 });
  G.p.xpNext = Math.round(6 + G.p.lvl * 4 + Math.pow(G.p.lvl, 1.55));
  G.pendingLevels = Math.min(3, (G.pendingLevels || 0) + 1);
  G.levelUps++;
}

function addHeroXp(heroId, amount) {
  const prof = Save.data;
  prof.heroXp[heroId] = (prof.heroXp[heroId] || 0) + amount;
  let lv = prof.heroLevels[heroId] || 1;
  let need = heroXpNeeded(lv);
  while (prof.heroXp[heroId] >= need && lv < 30) {
    prof.heroXp[heroId] -= need; lv++;
    need = heroXpNeeded(lv);
  }
  prof.heroLevels[heroId] = lv;
}
const heroXpNeeded = lv => Math.round(120 + lv * 90 + Math.pow(lv, 1.8) * 14);

/* ---------------- upgrades ---------------- */
function rollUpgrades(count) {
  const p = G.p;
  const pool = [];
  // weapon level-ups + unlocks
  for (const key in WEAPONS) {
    const w = WEAPONS[key], cur = p.weapons[key].lvl;
    if (cur === 0) {
      pool.push({ kind: 'weapon', key, weight: 1.25, name: w.name, desc: w.desc, icon: w.icon, color: w.color, lvl: 1, max: w.maxLvl });
    } else if (cur < w.maxLvl) {
      pool.push({ kind: 'weapon', key, weight: 1.0, name: w.name + ' Lv ' + (cur + 1), desc: w.desc, icon: w.icon, color: w.color, lvl: cur + 1, max: w.maxLvl });
    } else if (!p.evolved[key] && w.evo && (p.passives[w.evo.passive] || 0) >= w.evo.passiveLvl) {
      pool.push({ kind: 'evolve', key, weight: 3.2, rare: true, name: w.evo.name, desc: w.evo.desc, icon: w.icon, color: '#ffc93c', lvl: 1, max: 1 });
    }
  }
  // passives
  for (const key in PASSIVES) {
    const ps = PASSIVES[key], cur = p.passives[key] || 0;
    if (key === 'heal') { if (p.hp < p.maxHp * 0.85) pool.push({ kind: 'passive', key, weight: 0.7, name: ps.name, desc: ps.desc, icon: ps.icon, color: '#2ee6a8', lvl: cur + 1, max: ps.max }); continue; }
    if (cur < ps.max) pool.push({ kind: 'passive', key, weight: 1.0, name: ps.name, desc: ps.desc, icon: ps.icon, color: '#8fb8ff', lvl: cur + 1, max: ps.max });
  }
  // weighted shuffle
  const out = [];
  const tmp = pool.slice();
  while (out.length < count && tmp.length) {
    let total = 0; for (const o of tmp) total += o.weight;
    let r = Math.random() * total, idx = 0;
    for (let i = 0; i < tmp.length; i++) { r -= tmp[i].weight; if (r <= 0) { idx = i; break; } }
    out.push(tmp.splice(idx, 1)[0]);
  }
  return out;
}

function applyUpgrade(u) {
  const p = G.p;
  if (u.kind === 'weapon') {
    p.weapons[u.key].lvl = u.lvl;
  } else if (u.kind === 'evolve') {
    p.evolved[u.key] = true;
    p.weapons[u.key].lvl = WEAPONS[u.key].maxLvl;
  } else {
    p.passives[u.key] = (p.passives[u.key] || 0) + 1;
    switch (u.key) {
      case 'dmgUp': p.dmgMul *= 1.12; break;
      case 'hpUp': p.maxHp += 22; p.hp = Math.min(p.maxHp, p.hp + 22); break;
      case 'speedUp': p.speed *= 1.09; break;
      case 'magnet': p.magnet *= 1.45; break;
      case 'armor': p.armor += 3; break;
      case 'regen': p.regen += 0.7; break;
      case 'crit': p.crit += 0.08; break;
      case 'area': p.areaMul *= 1.14; break;
      case 'haste': p.haster *= 0.91; break;
      case 'xpUp': p.xpMul *= 1.18; break;
      case 'luck': p.luckMul *= 1.2; break;
      case 'heal': p.hp = Math.min(p.maxHp, p.hp + 45); break;
    }
  }
  Audio.sfx('upgrade');
  UI.refreshHud();
}

/* ---------------- spawning ---------------- */
function spawnEnemy(type, atAngle, atDist) {
  const base = ENEMY_TYPES[type];
  const stage = G.stage;
  const grow = 1 + (G.t / 100) * 0.45 + (G.stage.endless ? G.t / 260 : 0);
  const hpMul = stage.hp * grow * G.diff.hp * (typeof Balance !== 'undefined' ? Balance.cfg.hpMul : 1);
  const ang = atAngle !== undefined ? atAngle : rnd(0, TAU);
  const d = atDist !== undefined ? atDist : spawnDist() + rnd(0, 90);
  const x = clamp(G.p.x + Math.cos(ang) * d, -ARENA, ARENA);
  const y = clamp(G.p.y + Math.sin(ang) * d, -ARENA, ARENA);
  G.enemies.push({
    type, x, y, r: base.r, hp: base.hp * hpMul, maxHp: base.hp * hpMul,
    speed: base.speed * rnd(0.9, 1.1) * (1 + G.t / 900),
    dmg: base.dmg * (0.9 + stage.dmg * 0.1) * G.diff.dmg * (typeof Balance !== 'undefined' ? Balance.cfg.dmgMul : 1),
    xp: base.xp, score: base.score, boss: !!base.boss, color: base.color,
    flash: 0, slow: 0, vx: 0, vy: 0, hitCd: 0, atkCd: rnd(2, 3.4), chargeT: 0, ang, born: G.t
  });
  if (base.boss) { G.bossRef = G.enemies[G.enemies.length - 1]; UI.bossBar(true); }
}

function pickEnemyType() {
  const t = G.t, r = Math.random();
  if (t > 100 && r < 0.12) return 'brute';
  if (t > 70 && r < 0.26) return 'bomber';
  if (t > 40 && r < 0.42) return 'spitter';
  if (t > 18 && r < 0.66) return 'dart';
  return 'grunt';
}

/* ---------------- combat helpers ---------------- */
function damageEnemy(e, dmg, kx, ky, canCrit) {
  const p = G.p;
  let d = dmg * p.dmgMul;
  let crit = false;
  if (canCrit && Math.random() < p.crit) { d *= 2; crit = true; }
  e.hp -= d;
  e.flash = 0.1;
  if (kx || ky) { e.vx += kx; e.vy += ky; }
  if (crit || d >= 18) addNum(e.x, e.y - e.r - 6, Math.round(d), crit ? '#ffd15c' : 'rgba(255,255,255,.92)', crit ? 18 : 14, crit);
  if (e.hp <= 0) killEnemy(e);
  return crit;
}

function killEnemy(e) {
  if (e.dead) return;
  e.dead = true;
  G.kills++;
  G.coins += e.boss ? 40 : 1;
  burst(e.x, e.y, e.boss ? 46 : 9, e.color, e.boss ? 320 : 160, 0.5);
  G.shake = Math.min(G.shake + (e.boss ? 16 : 1.4), 18);
  Audio.sfx(e.boss ? 'boss_die' : 'kill');
  // xp gems
  let rem = e.xp;
  while (rem > 0) { const v = rem >= 5 ? 5 : 1; dropGem(e.x + rnd(-12, 12), e.y + rnd(-12, 12), v); rem -= v; }
  if (e.boss) {
    dropGem(e.x, e.y, 0, 'chest');
    G.bosses++;
    if (typeof FB !== 'undefined') FB.log('boss_kill', { stage: G.stage.id, time: Math.round(G.t) });
    G.bossRef = null;
    UI.bossBar(false);
    toast('WARDEN DOWN — CHEST DROPPED');
    if (G.objective.type === 'boss') {
      G.objective.n--;
      if (G.objective.n <= 0) completeStage();
    }
  } else {
    const healChance = 0.05 + (G.p.luckMul - 1) * 0.02;
    if (Math.random() < healChance) dropGem(e.x, e.y, 0, 'heal');
  }
  if (G.objective.type === 'kills') {
    G.objective.n--;
    if (G.objective.n <= 0) completeStage();
  }
}

function dropGem(x, y, v, kind) {
  G.gems.push({ x, y, r: kind === 'chest' ? 13 : kind === 'heal' ? 9 : v >= 5 ? 7 : 5, v, kind: kind || 'xp',
    vx: rnd(-50, 50), vy: rnd(-50, 50), spin: rnd(0, TAU) });
}

function damagePlayer(dmg) {
  const p = G.p;
  if (p.invuln > 0 || G.state !== 'run') return;
  const real = Math.max(1, dmg - p.armor);
  p.hp -= real;
  p.invuln = 0.75;
  p.hurtT = 0.28;
  G.shake = Math.min(G.shake + 5, 14);
  G.flash = 0.35;
  Audio.sfx('hurt');
  addNum(p.x, p.y - 26, Math.round(real), '#ff6b8a', 15);
  if (p.hp <= 0) { p.hp = 0; onPlayerDown(); }
}

function onPlayerDown() {
  G.endedReason = 'down';
  if (G.revivesUsed === 0) { G.state = 'revive'; UI.showRevive(); }
  else endRun(false);
}

function doRevive() {
  const p = G.p;
  p.hp = p.maxHp * 0.6;
  p.invuln = 2.2;
  G.revivesUsed++;
  for (const e of G.enemies) if (!e.boss && dist2(e.x, e.y, p.x, p.y) < 320 * 320) damageEnemy(e, 9999, 0, 0);
  burst(p.x, p.y, 40, '#2ee6a8', 300, 0.7);
  G.state = 'run';
}

function completeStage() {
  if (G.objective.done) return;
  G.objective.done = true;
  G.stageCleared = true;
  toast('STAGE CLEARED');
  setTimeout(() => { if (G.state === 'run') endRun(true); }, 1100);
}

/* ---------------- fx ---------------- */
function burst(x, y, n, color, speed, life) {
  if (G.parts.length > 460) n = Math.min(n, 6);
  for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU), s = rnd(speed * 0.25, speed);
    G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(life * 0.5, life), maxLife: life, color, r: rnd(1.6, 4.2) });
  }
}
function addNum(x, y, v, color, size, crit) { G.nums.push({ x, y, v: '' + v, color, size: size || 13, life: 0.85, crit }); }
function addRing(x, y, r0, r1, color, life) { G.rings.push({ x, y, r: r0, r1, color, life, maxLife: life }); }

/* ---------------- update ---------------- */
function updateRun(dt) {
  const p = G.p, stage = G.stage;
  G.t += dt;

  // stage timer / goal
  if (!stage.endless && stage.goal.type === 'survive' && G.t >= stage.goal.n) completeStage();
  if (!stage.endless && G.t >= stage.dur && !G.objective.done) {
    if (stage.goal.type === 'survive') completeStage();
    else { G.endedReason = 'timeout'; endRun(false); return; }
  }
  // bosses
  if (G.bossIdx < stage.bosses.length && G.t >= stage.bosses[G.bossIdx]) {
    spawnEnemy('warden', rnd(0, TAU), Math.max(VW, VH) * 0.55);
    G.bossIdx++;
    toast('WARDEN INCOMING');
    Audio.sfx('boss');
    G.shake = 10;
  }

  // ---------- player input ----------
  let mx = 0, my = 0;
  if (Input.active) { mx = Input.dx; my = Input.dy; }
  else {
    if (Input.keys['w'] || Input.keys['arrowup']) my -= 1;
    if (Input.keys['s'] || Input.keys['arrowdown']) my += 1;
    if (Input.keys['a'] || Input.keys['arrowleft']) mx -= 1;
    if (Input.keys['d'] || Input.keys['arrowright']) mx += 1;
  }
  const mag = Math.hypot(mx, my);
  if (mag > 1) { mx /= mag; my /= mag; }
  if (mag > 0.08) p.face = Math.atan2(my, mx);

  p.dashCd = Math.max(0, p.dashCd - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
  if (p.dashT > 0) {
    p.dashT -= dt;
    p.x += p.dashDx * p.speed * 3.4 * dt;
    p.y += p.dashDy * p.speed * 3.4 * dt;
    p.trail.push({ x: p.x, y: p.y, life: 0.3 });
  } else {
    p.x += mx * p.speed * dt;
    p.y += my * p.speed * dt;
  }
  p.x = clamp(p.x, -ARENA, ARENA); p.y = clamp(p.y, -ARENA, ARENA);
  if (p.regen > 0) p.hp = Math.min(p.maxHp, p.hp + p.regen * dt);
  for (const t of p.trail) t.life -= dt;
  p.trail = p.trail.filter(t => t.life > 0);

  // ---------- weapons ----------
  updateWeapons(dt);

  // ---------- enemies ----------
  G.spawnT -= dt;
  const rate = Math.max(0.26, (stage.spawn - G.t * 0.0035) / (typeof Balance !== 'undefined' ? Balance.cfg.spawnMul : 1));
  const maxEnemies = 150;
  if (G.spawnT <= 0 && G.enemies.length < maxEnemies) {
    G.spawnT = rate;
    spawnEnemy(pickEnemyType());
    if (G.t > 15 && Math.random() < 0.42 && G.enemies.length < maxEnemies) spawnEnemy(pickEnemyType());
  }

  for (const e of G.enemies) {
    if (e.dead) continue;
    e.flash = Math.max(0, e.flash - dt);
    e.hitCd = Math.max(0, e.hitCd - dt);
    e.slow = Math.max(0, e.slow - dt);
    if (e.slow > 0) e.speedEff = e.speed * 0.45; else e.speedEff = e.speed;

    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d;

    if (e.boss) {
      e.atkCd -= dt;
      if (e.chargeT > 0) { e.chargeT -= dt; e.x += ux * 340 * dt; e.y += uy * 340 * dt; }
      else { e.x += ux * e.speedEff * dt; e.y += uy * e.speedEff * dt; }
      if (e.atkCd <= 0) {
        e.atkCd = 3.2;
        e.chargeT = 0.75;
        for (let i = 0; i < 14; i++) {
          const a = i / 14 * TAU + rnd(0, 0.2);
          fireEnemyShot(e.x, e.y, Math.cos(a) * 210, Math.sin(a) * 210, e.dmg * 0.55);
        }
        Audio.sfx('boss_shot');
      }
    } else if (e.type === 'spitter') {
      e.atkCd -= dt;
      if (e.atkCd <= 0 && d < 460) {
        e.atkCd = 2.1;
        fireEnemyShot(e.x, e.y, ux * 260, uy * 260, e.dmg);
      }
      e.x += ux * e.speedEff * dt; e.y += uy * e.speedEff * dt;
    } else if (e.type === 'bomber') {
      e.x += ux * e.speedEff * dt; e.y += uy * e.speedEff * dt;
      if (d < e.r + 34) { // self destruct
        addRing(e.x, e.y, 4, 78, '#ff9a3c', 0.3);
        burst(e.x, e.y, 18, '#ff9a3c', 240, 0.45);
        if (dist2(e.x, e.y, p.x, p.y) < 78 * 78) damagePlayer(e.dmg);
        Audio.sfx('explode');
        e.hp = 0; killEnemy(e);
      }
    } else {
      e.x += ux * e.speedEff * dt;
      e.y += uy * e.speedEff * dt;
    }
    // knockback
    e.x += e.vx * dt; e.y += e.vy * dt;
    e.vx *= 0.86; e.vy *= 0.86;

    // separation (cheap, sampled)
    if (!e.boss && e.hitCd === 0) {
      for (let i = 0; i < 3; i++) {
        const o = G.enemies[(Math.random() * G.enemies.length) | 0];
        if (!o || o === e || o.dead) continue;
        const ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy) || 1;
        const minD = e.r + o.r;
        if (od < minD) { e.x += (ox / od) * (minD - od) * 0.5; e.y += (oy / od) * (minD - od) * 0.5; }
      }
    }
    // contact damage
    if (d < e.r + p.r * 0.85) damagePlayer(e.dmg);
  }
  G.enemies = G.enemies.filter(e => !e.dead);

  // ---------- player shots ----------
  for (const s of G.shots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    if (s.chainTargets > 0) {
      // light homing
      const tgt = nearestEnemy(s.x, s.y, 260);
      if (tgt) {
        const a = Math.atan2(tgt.y - s.y, tgt.x - s.x);
        const sp = Math.hypot(s.vx, s.vy);
        s.vx = lerp(s.vx, Math.cos(a) * sp, 3 * dt);
        s.vy = lerp(s.vy, Math.sin(a) * sp, 3 * dt);
      }
    }
    for (const e of G.enemies) {
      if (e.dead) continue;
      if (dist2(s.x, s.y, e.x, e.y) < (e.r + s.r) * (e.r + s.r)) {
        const crit = damageEnemy(e, s.dmg, s.vx * 0.06, s.vy * 0.06, true);
        burst(s.x, s.y, 4, s.color, 110, 0.22);
        if (s.pierce > 0) { s.pierce--; s.hitSet.add(e); }
        else { s.life = 0; }
        if (crit) Audio.sfx('crit');
        break;
      }
    }
  }
  G.shots = G.shots.filter(s => s.life > 0 && Math.abs(s.x) < ARENA + 200 && Math.abs(s.y) < ARENA + 200);

  // ---------- enemy shots ----------
  for (const s of G.eShots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    if (dist2(s.x, s.y, p.x, p.y) < (p.r + s.r) * (p.r + s.r)) { damagePlayer(s.dmg); s.life = 0; }
  }
  G.eShots = G.eShots.filter(s => s.life > 0 && Math.abs(s.x) < ARENA + 200);

  // ---------- gems ----------
  for (const g of G.gems) {
    g.x += g.vx * dt; g.y += g.vy * dt; g.vx *= 0.9; g.vy *= 0.9; g.spin += dt * 3;
    const d = Math.hypot(p.x - g.x, p.y - g.y);
    if (d < p.magnet) {
      const pull = 900 * (1 - d / p.magnet) + 260;
      g.x += (p.x - g.x) / (d || 1) * pull * dt;
      g.y += (p.y - g.y) / (d || 1) * pull * dt;
    }
    if (d < p.r + g.r + 6) {
      g.dead = true;
      if (g.kind === 'xp') {
        const gain = g.v * p.xpMul * (typeof Balance !== 'undefined' ? Balance.cfg.xpMul : 1);
        p.xp += gain;
        Audio.sfx('gem');
        while (p.xp >= p.xpNext) { p.xp -= p.xpNext; queueLevelUp(); }
        if (G.pendingLevels > 0 && G.state === 'run') openLevelUp();
      } else if (g.kind === 'heal') {
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.22);
        addNum(p.x, p.y - 30, '+' + Math.round(p.maxHp * 0.22), '#2ee6a8', 15);
        Audio.sfx('heal');
      } else if (g.kind === 'chest') {
        openChest();
      }
    }
  }
  G.gems = G.gems.filter(g => !g.dead);

  // ---------- fx ----------
  for (const q of G.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.92; q.vy *= 0.92; q.life -= dt; }
  G.parts = G.parts.filter(q => q.life > 0);
  for (const n of G.nums) { n.y -= 46 * dt; n.life -= dt; }
  G.nums = G.nums.filter(n => n.life > 0);
  for (const r of G.rings) { r.life -= dt; r.r = lerp(r.r, r.r1, 10 * dt); }
  G.rings = G.rings.filter(r => r.life > 0);
  for (const z of G.zones) { z.life -= dt; }
  G.zones = G.zones.filter(z => z.life > 0);

  G.shake = Math.max(0, G.shake - dt * 34);
  G.flash = Math.max(0, G.flash - dt * 2.2);

  // camera
  G.cam.x = lerp(G.cam.x, p.x, Math.min(1, 7 * dt));
  G.cam.y = lerp(G.cam.y, p.y, Math.min(1, 7 * dt));
}

function nearestEnemy(x, y, maxD) {
  let best = null, bd = (maxD || 1e9) ** 2;
  for (const e of G.enemies) {
    if (e.dead) continue;
    const d = dist2(x, y, e.x, e.y);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function nearestEnemies(x, y, n, maxD) {
  const arr = [];
  for (const e of G.enemies) {
    if (e.dead) continue;
    const d = dist2(x, y, e.x, e.y);
    if (maxD && d > maxD * maxD) continue;
    arr.push([d, e]);
  }
  arr.sort((a, b) => a[0] - b[0]);
  return arr.slice(0, n).map(a => a[1]);
}

function fireEnemyShot(x, y, vx, vy, dmg) {
  G.eShots.push({ x, y, vx, vy, dmg, r: 6, life: 3.2 });
}

/* ---------------- weapons ---------------- */
function updateWeapons(dt) {
  const p = G.p, W = p.weapons, hs = p.haster, ar = p.areaMul;

  // BOLT
  if (W.bolt.lvl > 0) {
    W.bolt.cd -= dt;
    const evo = p.evolved.bolt, lvl = W.bolt.lvl;
    const count = 1 + Math.floor((lvl - 1) / 2) + p.extraProjectiles + (evo ? 1 : 0);
    const cd = Math.max(0.3, (0.82 - lvl * 0.07) * hs * (evo ? 0.85 : 1));
    if (W.bolt.cd <= 0) {
      W.bolt.cd = cd;
      const aimAssist = Save.data.settings.aim !== false;
      const targets = aimAssist ? nearestEnemies(p.x, p.y, count, 430) : null;
      if (!aimAssist || targets.length) {
        const aimList = aimAssist ? targets : [{ x: p.x + Math.cos(p.face) * 100, y: p.y + Math.sin(p.face) * 100 }];
        for (const t of aimList) {
          const a = Math.atan2(t.y - p.y, t.x - p.x) + rnd(-0.04, 0.04);
          const sp = 720;
          G.shots.push({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            r: evo ? 8 : 6, dmg: (11 + lvl * 6) * (evo ? 1.6 : 1),
            pierce: evo ? 3 : (lvl >= 4 ? 1 : 0), life: 1.5,
            color: evo ? '#b18cff' : '#28e0ff', chainTargets: evo ? 1 : 0, hitSet: new Set() });
        }
        Audio.sfx('shoot');
      } else W.bolt.cd = 0.25;
    }
  }
  // ORBIT
  if (W.orbit.lvl > 0) {
    const evo = p.evolved.orbit, lvl = W.orbit.lvl;
    const count = (evo ? 4 + lvl * 2 : 1 + lvl);
    const radius = (58 + lvl * 8 + (evo ? 34 : 0)) * ar;
    const dmg = (8 + lvl * 6) * (evo ? 1.5 : 1);
    W.orbit.ang = (W.orbit.ang || 0) + dt * 3.4;
    W.orbit.hitCd = (W.orbit.hitCd || 0) - dt;
    const canHit = W.orbit.hitCd <= 0;
    if (canHit) W.orbit.hitCd = 0.14;
    for (let i = 0; i < count; i++) {
      const a = W.orbit.ang + i * TAU / count;
      const bx = p.x + Math.cos(a) * radius, by = p.y + Math.sin(a) * radius;
      if (!canHit) break;
      for (const e of G.enemies) {
        if (e.dead || e.hitO) continue;
        if (dist2(bx, by, e.x, e.y) < (e.r + 13) * (e.r + 13)) {
          damageEnemy(e, dmg, Math.cos(a) * 220, Math.sin(a) * 220, true);
          e.hitO = true;
          setTimeout(() => { e.hitO = false; }, 220);
        }
      }
    }
  }
  // NOVA
  if (W.nova.lvl > 0) {
    W.nova.cd -= dt;
    const evo = p.evolved.nova, lvl = W.nova.lvl;
    const cd = Math.max(0.9, (3.0 - lvl * 0.28) * hs * (evo ? 0.8 : 1));
    if (W.nova.cd <= 0) {
      W.nova.cd = cd;
      const radius = (105 + lvl * 26) * ar * (evo ? 1.35 : 1);
      const dmg = (13 + lvl * 10) * (evo ? 1.6 : 1);
      addRing(p.x, p.y, 8, radius, evo ? '#ffc93c' : '#8b5cf6', 0.42);
      for (const e of G.enemies) {
        if (e.dead) continue;
        if (dist2(p.x, p.y, e.x, e.y) < (radius + e.r) * (radius + e.r)) {
          const a = Math.atan2(e.y - p.y, e.x - p.x);
          damageEnemy(e, dmg, Math.cos(a) * 300, Math.sin(a) * 300, true);
        }
      }
      if (evo) G.zones.push({ x: p.x, y: p.y, r: radius * 0.7, life: 2.2, maxLife: 2.2, dps: dmg * 0.35, color: '#ffc93c' });
      G.shake = Math.min(G.shake + 2.4, 12);
      Audio.sfx('nova');
    }
  }
  // LIGHTNING
  if (W.lightning.lvl > 0) {
    W.lightning.cd -= dt;
    const evo = p.evolved.lightning, lvl = W.lightning.lvl;
    const cd = Math.max(0.55, (2.4 - lvl * 0.24) * hs * (evo ? 0.55 : 1));
    if (W.lightning.cd <= 0) {
      W.lightning.cd = cd;
      const chains = 2 + lvl + (evo ? 3 : 0);
      const targets = nearestEnemies(p.x, p.y, chains, 360);
      if (targets.length) {
        let px = p.x, py = p.y;
        for (const t of targets) {
          G.zones.push({ x: 0, y: 0, r: 0, life: 0, bolt: { x1: px, y1: py, x2: t.x, y2: t.y, life: 0.2 }, color: '#ffe600' });
          damageEnemy(t, (14 + lvl * 9) * (evo ? 1.4 : 1), 0, 0, true);
          px = t.x; py = t.y;
        }
        Audio.sfx('zap');
      }
    }
  }
  // FROST
  if (W.frost.lvl > 0) {
    const evo = p.evolved.frost, lvl = W.frost.lvl;
    const radius = (95 + lvl * 22) * ar;
    const dps = (5 + lvl * 4) * (evo ? 1.8 : 1);
    W.frost.tick = (W.frost.tick || 0) - dt;
    const doTick = W.frost.tick <= 0;
    if (doTick) W.frost.tick = 0.35;
    for (const e of G.enemies) {
      if (e.dead) continue;
      if (dist2(p.x, p.y, e.x, e.y) < (radius + e.r) * (radius + e.r)) {
        e.slow = 0.35;
        if (doTick) damageEnemy(e, dps * 0.35, 0, 0, false);
        if (evo && Math.random() < 0.02) e.slow = 1.2;
      }
    }
  }

  // zones (burning / lingering)
  for (const z of G.zones) {
    if (!z.dps) continue;
    for (const e of G.enemies) {
      if (e.dead) continue;
      if (dist2(z.x, z.y, e.x, e.y) < (z.r + e.r) * (z.r + e.r)) {
        z.tickAcc = (z.tickAcc || 0) + dt;
        if (z.tickAcc > 0.3) { z.tickAcc = 0; damageEnemy(e, z.dps, 0, 0, false); }
      }
    }
  }
}

/* ---------------- drawing ---------------- */
const BG = { grad: null, w: 0, h: 0 };

function draw() {
  const p = G.p;
  const sh = (Save.data.settings.shake === false) ? 0 : G.shake;
  const ox = -G.cam.x + (Math.random() - 0.5) * sh;
  const oy = -G.cam.y + (Math.random() - 0.5) * sh;

  // background
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const pal = G.stage ? G.stage.palette : ['#0a1030', '#131a44', '#28e0ff'];
  const g = cx.createRadialGradient(VW / 2, VH / 2, 40, VW / 2, VH / 2, Math.max(VW, VH) * 0.85);
  g.addColorStop(0, pal[1]);
  g.addColorStop(1, pal[0]);
  cx.fillStyle = g;
  cx.fillRect(0, 0, VW, VH);

  const Z = zoom();
  cx.save();
  cx.translate(VW / 2 + ox * Z, VH / 2 + oy * Z);
  cx.scale(Z, Z);

  // arena grid
  const grid = 80;
  const vw = VW / Z, vh = VH / Z;
  const gx0 = Math.floor((G.cam.x - vw / 2) / grid) * grid;
  const gy0 = Math.floor((G.cam.y - vh / 2) / grid) * grid;
  cx.lineWidth = 1 / Z;
  cx.strokeStyle = 'rgba(130,200,255,.10)';
  cx.beginPath();
  for (let x = gx0; x < gx0 + vw + grid * 2; x += grid) { cx.moveTo(x, gy0); cx.lineTo(x, gy0 + vh + grid * 2); }
  for (let y = gy0; y < gy0 + vh + grid * 2; y += grid) { cx.moveTo(gx0, y); cx.lineTo(gx0 + vw + grid * 2, y); }
  cx.stroke();
  // brighter intersection dots give the floor depth
  cx.fillStyle = 'rgba(150,220,255,.16)';
  for (let x = gx0; x < gx0 + vw + grid * 2; x += grid)
    for (let y = gy0; y < gy0 + vh + grid * 2; y += grid) {
      cx.beginPath(); cx.arc(x, y, 1.4, 0, TAU); cx.fill();
    }
  // parallax dust for depth
  cx.fillStyle = 'rgba(140,200,255,.22)';
  for (let i = 0; i < 46; i++) {
    const px = ((i * 137.5 + G.t * (6 + (i % 5))) % (vw + 200)) + gx0 - 100;
    const py = ((i * 241.3 + G.t * (4 + (i % 3))) % (vh + 200)) + gy0 - 100;
    cx.globalAlpha = 0.10 + 0.10 * Math.sin(G.t + i);
    cx.beginPath(); cx.arc(px, py, 1.6 + (i % 3) * 0.6, 0, TAU); cx.fill();
  }
  cx.globalAlpha = 1;

  // soft light pool under the player
  const lp = cx.createRadialGradient(G.p.x, G.p.y, 10, G.p.x, G.p.y, 210);
  lp.addColorStop(0, 'rgba(70,200,255,.10)');
  lp.addColorStop(1, 'rgba(70,200,255,0)');
  cx.fillStyle = lp;
  cx.beginPath(); cx.arc(G.p.x, G.p.y, 210, 0, TAU); cx.fill();

  // arena border
  cx.strokeStyle = pal[2];
  cx.globalAlpha = 0.5;
  cx.lineWidth = 4 / Z;
  cx.shadowColor = pal[2];
  cx.shadowBlur = 24;
  cx.strokeRect(-ARENA - 10, -ARENA - 10, (ARENA + 10) * 2, (ARENA + 10) * 2);
  cx.shadowBlur = 0;
  cx.globalAlpha = 1;

  if (G.stage) {
    drawZones();
    drawGems();
    drawRings();
    drawEnemies();
    drawPlayer();
    drawShots();
    drawParts();
    drawNums();
  }
  cx.restore();

  // vignette + hit flash
  const vg = cx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.32, VW / 2, VH / 2, Math.max(VW, VH) * 0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.62)');
  cx.fillStyle = vg;
  cx.fillRect(0, 0, VW, VH);
  if (G.flash > 0) {
    cx.fillStyle = 'rgba(255,40,80,' + (G.flash * 0.5) + ')';
    cx.fillRect(0, 0, VW, VH);
  }
}

function drawZones() {
  for (const z of G.zones) {
    if (z.bolt) {
      const b = z.bolt;
      cx.strokeStyle = '#ffe600';
      cx.globalAlpha = clamp(b.life / 0.2, 0, 1);
      cx.lineWidth = 3;
      cx.shadowColor = '#ffe600';
      cx.shadowBlur = 16;
      cx.beginPath();
      cx.moveTo(b.x1, b.y1);
      const segs = 4;
      for (let i = 1; i <= segs; i++) {
        const t = i / segs;
        cx.lineTo(lerp(b.x1, b.x2, t) + rnd(-9, 9), lerp(b.y1, b.y2, t) + rnd(-9, 9));
      }
      cx.stroke();
      cx.shadowBlur = 0;
      cx.globalAlpha = 1;
      continue;
    }
    if (z.dps) {
      const a = clamp(z.life / z.maxLife, 0, 1);
      const grd = cx.createRadialGradient(z.x, z.y, 0, z.x, z.y, z.r);
      grd.addColorStop(0, 'rgba(255,201,60,' + (0.3 * a) + ')');
      grd.addColorStop(1, 'rgba(255,120,40,0)');
      cx.fillStyle = grd;
      cx.beginPath(); cx.arc(z.x, z.y, z.r, 0, TAU); cx.fill();
    }
  }
}

function drawGems() {
  for (const g of G.gems) {
    if (g.kind === 'chest') {
      cx.save();
      cx.translate(g.x, g.y);
      cx.rotate(Math.sin(g.spin * 0.6) * 0.15);
      cx.shadowColor = '#ffc93c';
      cx.shadowBlur = 26;
      cx.fillStyle = '#ffc93c';
      roundRect(-15, -12, 30, 24, 6);
      cx.fill();
      cx.fillStyle = '#7a4a00';
      roundRect(-15, -2, 30, 5, 2); cx.fill();
      cx.restore();
      cx.shadowBlur = 0;
      continue;
    }
    if (g.kind === 'heal') {
      cx.save();
      cx.translate(g.x, g.y);
      cx.shadowColor = '#2ee6a8'; cx.shadowBlur = 18;
      cx.fillStyle = '#2ee6a8';
      roundRect(-4, -10, 8, 20, 2); cx.fill();
      roundRect(-10, -4, 20, 8, 2); cx.fill();
      cx.restore();
      cx.shadowBlur = 0;
      continue;
    }
    cx.save();
    cx.translate(g.x, g.y);
    cx.rotate(g.spin);
    const col = g.v >= 5 ? '#b18cff' : '#28e0ff';
    cx.shadowColor = col; cx.shadowBlur = 10;
    cx.fillStyle = col;
    cx.beginPath();
    cx.moveTo(0, -g.r); cx.lineTo(g.r * 0.75, 0); cx.lineTo(0, g.r); cx.lineTo(-g.r * 0.75, 0);
    cx.closePath(); cx.fill();
    cx.restore();
    cx.shadowBlur = 0;
  }
}

function drawRings() {
  for (const r of G.rings) {
    const a = clamp(r.life / r.maxLife, 0, 1);
    cx.globalAlpha = a * 0.9;
    cx.strokeStyle = r.color;
    cx.lineWidth = 4 + 4 * a;
    cx.shadowColor = r.color;
    cx.shadowBlur = 20;
    cx.beginPath(); cx.arc(r.x, r.y, r.r, 0, TAU); cx.stroke();
    cx.globalAlpha = 1;
    cx.shadowBlur = 0;
  }
}

function poly(x, y, r, sides, rot) {
  cx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + i * TAU / sides;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    i ? cx.lineTo(px, py) : cx.moveTo(px, py);
  }
  cx.closePath();
}

function drawEnemies() {
  for (const e of G.enemies) {
    cx.fillStyle = 'rgba(0,0,0,.26)';
    cx.beginPath(); cx.ellipse(e.x, e.y + e.r * 0.72, e.r * 0.92, e.r * 0.4, 0, 0, TAU); cx.fill();
    // spawn-in telegraph
    const age = G.t - (e.born || 0);
    if (age < 0.45) {
      cx.strokeStyle = e.color;
      cx.globalAlpha = 1 - age / 0.45;
      cx.lineWidth = 2;
      cx.beginPath(); cx.arc(e.x, e.y, e.r * (2.4 - age * 2), 0, TAU); cx.stroke();
      cx.globalAlpha = 1;
    }
    const flash = e.flash > 0;
    let color = e.color;
    if (flash) color = lighten(e.color, 0.62);
    if (e.slow > 0 && !flash) color = lighten(e.color, 0.18);
    cx.save();
    cx.shadowColor = color;
    cx.shadowBlur = e.boss ? 26 : 6;
    cx.fillStyle = color;

    if (e.type === 'dart') {
      cx.translate(e.x, e.y);
      cx.rotate(Math.atan2(G.p.y - e.y, G.p.x - e.x));
      cx.beginPath(); cx.moveTo(e.r, 0); cx.lineTo(-e.r * 0.8, e.r * 0.75); cx.lineTo(-e.r * 0.35, 0); cx.lineTo(-e.r * 0.8, -e.r * 0.75); cx.closePath(); cx.fill();
    } else if (e.type === 'brute') {
      poly(e.x, e.y, e.r, 6, e.ang); cx.fill();
      cx.fillStyle = 'rgba(0,0,0,.35)';
      poly(e.x, e.y, e.r * 0.55, 6, e.ang + 0.5); cx.fill();
    } else if (e.type === 'spitter') {
      poly(e.x, e.y, e.r, 4, Math.PI / 4); cx.fill();
    } else if (e.type === 'bomber') {
      cx.beginPath(); cx.arc(e.x, e.y, e.r, 0, TAU); cx.fill();
      cx.strokeStyle = 'rgba(0,0,0,.45)'; cx.lineWidth = 3;
      cx.beginPath(); cx.arc(e.x, e.y, e.r * 0.6, 0, TAU); cx.stroke();
    } else if (e.boss) {
      poly(e.x, e.y, e.r, 8, G.t * 0.6); cx.fill();
      cx.strokeStyle = '#ffd1e4'; cx.lineWidth = 4;
      cx.beginPath(); cx.arc(e.x, e.y, e.r + 12, G.t, G.t + 4.2); cx.stroke();
      cx.beginPath(); cx.arc(e.x, e.y, e.r + 22, -G.t, -G.t + 3.2); cx.stroke();
      cx.fillStyle = '#2a0014';
      poly(e.x, e.y, e.r * 0.42, 8, -G.t * 0.8); cx.fill();
    } else {
      cx.beginPath(); cx.arc(e.x, e.y, e.r, 0, TAU); cx.fill();
      cx.fillStyle = 'rgba(0,0,0,.32)';
      cx.beginPath(); cx.arc(e.x, e.y, e.r * 0.55, 0, TAU); cx.fill();
    }
    cx.restore();
    cx.shadowBlur = 0;

    // dark rim keeps the silhouette readable against the bloom
    cx.strokeStyle = 'rgba(6,8,20,.55)';
    cx.lineWidth = 2;
    if (e.type === 'dart') {
      cx.save(); cx.translate(e.x, e.y); cx.rotate(Math.atan2(G.p.y - e.y, G.p.x - e.x));
      cx.beginPath(); cx.moveTo(e.r, 0); cx.lineTo(-e.r * 0.8, e.r * 0.75); cx.lineTo(-e.r * 0.35, 0); cx.lineTo(-e.r * 0.8, -e.r * 0.75); cx.closePath(); cx.stroke();
      cx.restore();
    } else if (e.type === 'brute') { poly(e.x, e.y, e.r, 6, e.ang); cx.stroke(); }
    else if (e.type === 'spitter') { poly(e.x, e.y, e.r, 4, Math.PI / 4); cx.stroke(); }
    else if (e.boss) { poly(e.x, e.y, e.r, 8, G.t * 0.6); cx.stroke(); }
    else { cx.beginPath(); cx.arc(e.x, e.y, e.r, 0, TAU); cx.stroke(); }

    if (e.slow > 0) {
      cx.strokeStyle = 'rgba(150,240,255,.85)';
      cx.lineWidth = 2;
      cx.beginPath(); cx.arc(e.x, e.y, e.r + 3, 0, TAU); cx.stroke();
    }

    // eyes
    if (!e.boss) {
      const a = Math.atan2(G.p.y - e.y, G.p.x - e.x);
      const ex = Math.cos(a) * e.r * 0.32, ey = Math.sin(a) * e.r * 0.32;
      cx.fillStyle = '#0b0d1c';
      cx.beginPath(); cx.arc(e.x + ex - 4, e.y + ey, e.r * 0.15, 0, TAU); cx.fill();
      cx.beginPath(); cx.arc(e.x + ex + 4, e.y + ey, e.r * 0.15, 0, TAU); cx.fill();
    }
    // health bar for tough enemies
    if (e.boss || (e.type === 'brute' && e.hp < e.maxHp)) {
      const w = e.r * 2.1, h = e.boss ? 6 : 3;
      const by = e.y - e.r - (e.boss ? 16 : 11);
      cx.fillStyle = 'rgba(4,8,20,.6)';
      roundRect(e.x - w / 2, by, w, h, h / 2); cx.fill();
      cx.fillStyle = e.boss ? '#ff3d9a' : 'rgba(255,120,150,.85)';
      roundRect(e.x - w / 2, by, w * clamp(e.hp / e.maxHp, 0, 1), h, h / 2); cx.fill();
    }
  }
}

function drawPlayer() {
  const p = G.p;
  const col = p.theme ? p.theme.player : '#8ef2ff';
  const glow = p.theme ? p.theme.glow : '#28e0ff';

  // trail
  for (const t of p.trail) {
    cx.globalAlpha = t.life * 1.5;
    cx.fillStyle = glow;
    cx.beginPath(); cx.arc(t.x, t.y, p.r * 0.8, 0, TAU); cx.fill();
  }
  cx.globalAlpha = 1;

  // ground shadow
  cx.fillStyle = 'rgba(0,0,0,.32)';
  cx.beginPath(); cx.ellipse(p.x, p.y + p.r * 0.75, p.r * 0.95, p.r * 0.42, 0, 0, TAU); cx.fill();

  const blink = p.invuln > 0 && Math.floor(G.t * 16) % 2 === 0;
  cx.save();
  cx.globalAlpha = blink ? 0.45 : 1;
  cx.translate(p.x, p.y);

  // outer glow ring
  cx.strokeStyle = glow;
  cx.globalAlpha = (blink ? 0.25 : 0.5);
  cx.lineWidth = 2;
  cx.beginPath(); cx.arc(0, 0, p.r + 7, 0, TAU); cx.stroke();
  // rotating arc
  cx.globalAlpha = blink ? 0.3 : 0.9;
  cx.lineWidth = 2.5;
  cx.beginPath(); cx.arc(0, 0, p.r + 7, G.t * 3, G.t * 3 + 1.9); cx.stroke();
  cx.globalAlpha = blink ? 0.45 : 1;

  cx.rotate(p.face);
  cx.shadowColor = glow;
  cx.shadowBlur = 22;
  cx.fillStyle = col;
  const r = p.r;
  if (p.shape === 'arrow') {
    cx.beginPath(); cx.moveTo(r * 1.35, 0); cx.lineTo(-r * 0.95, r * 0.95); cx.lineTo(-r * 0.4, 0); cx.lineTo(-r * 0.95, -r * 0.95); cx.closePath(); cx.fill();
  } else if (p.shape === 'hex') {
    poly(0, 0, r * 1.08, 6, Math.PI / 6); cx.fill();
  } else if (p.shape === 'tri') {
    poly(0, 0, r * 1.2, 3, Math.PI / 2); cx.fill();
  } else {
    poly(0, 0, r * 1.12, 4, 0); cx.fill();
  }
  cx.shadowBlur = 0;
  // inner core
  cx.fillStyle = 'rgba(4,10,26,.9)';
  cx.beginPath(); cx.arc(0, 0, r * 0.5, 0, TAU); cx.fill();
  cx.fillStyle = '#ffffff';
  cx.beginPath(); cx.arc(r * 0.28, 0, r * 0.2, 0, TAU); cx.fill();
  cx.restore();

  // orbit blades (world space)
  const W = p.weapons.orbit;
  if (W.lvl > 0) {
    const evo = p.evolved.orbit, lvl = W.lvl;
    const count = evo ? 4 + lvl * 2 : 1 + lvl;
    const radius = (58 + lvl * 8 + (evo ? 34 : 0)) * p.areaMul;
    for (let i = 0; i < count; i++) {
      const a = (W.ang || 0) + i * TAU / count;
      const bx = p.x + Math.cos(a) * radius, by = p.y + Math.sin(a) * radius;
      cx.save();
      cx.translate(bx, by);
      cx.rotate(a + G.t * 6);
      cx.shadowColor = evo ? '#ffc93c' : '#ffe600';
      cx.shadowBlur = 14;
      cx.fillStyle = evo ? '#ffc93c' : '#ffe600';
      cx.beginPath(); cx.moveTo(0, -13); cx.lineTo(3.2, 3); cx.lineTo(0, 8); cx.lineTo(-3.2, 3); cx.closePath(); cx.fill();
      cx.restore();
    }
    cx.shadowBlur = 0;
  }
  // frost aura
  if (p.weapons.frost.lvl > 0) {
    const radius = (80 + p.weapons.frost.lvl * 16) * p.areaMul;
    const grd = cx.createRadialGradient(p.x, p.y, radius * 0.35, p.x, p.y, radius);
    grd.addColorStop(0, 'rgba(126,244,255,0)');
    grd.addColorStop(0.7, 'rgba(126,244,255,.055)');
    grd.addColorStop(1, 'rgba(126,244,255,.14)');
    cx.fillStyle = grd;
    cx.beginPath(); cx.arc(p.x, p.y, radius, 0, TAU); cx.fill();
  }
  if (p.hurtT > 0) {
    cx.strokeStyle = 'rgba(255,60,90,' + (p.hurtT / 0.28) + ')';
    cx.lineWidth = 3;
    cx.beginPath(); cx.arc(p.x, p.y, p.r + 12, 0, TAU); cx.stroke();
  }
}

function drawShots() {
  for (const s of G.shots) {
    cx.save();
    cx.shadowColor = s.color; cx.shadowBlur = 16;
    cx.fillStyle = s.color;
    const a = Math.atan2(s.vy, s.vx);
    cx.translate(s.x, s.y);
    cx.rotate(a);
    cx.beginPath();
    cx.ellipse(0, 0, s.r * 2.1, s.r * 0.85, 0, 0, TAU);
    cx.fill();
    cx.restore();
  }
  for (const s of G.eShots) {
    cx.save();
    cx.shadowColor = '#ff5470'; cx.shadowBlur = 14;
    cx.fillStyle = '#ff5470';
    cx.beginPath(); cx.arc(s.x, s.y, s.r, 0, TAU); cx.fill();
    cx.restore();
  }
  cx.shadowBlur = 0;
}

function drawParts() {
  for (const q of G.parts) {
    cx.globalAlpha = clamp(q.life / q.maxLife, 0, 1);
    cx.fillStyle = q.color;
    cx.beginPath(); cx.arc(q.x, q.y, q.r, 0, TAU); cx.fill();
  }
  cx.globalAlpha = 1;
}

function drawNums() {
  if (Save.data.settings.nums === false) { G.nums.length = 0; return; }
  cx.textAlign = 'center';
  for (const n of G.nums) {
    cx.globalAlpha = clamp(n.life / 0.85, 0, 1);
    cx.font = (n.crit ? '900 ' : '700 ') + n.size + 'px Inter,system-ui,sans-serif';
    cx.lineWidth = 3;
    cx.strokeStyle = 'rgba(0,0,0,.55)';
    cx.strokeText(n.v, n.x, n.y);
    cx.fillStyle = n.color;
    cx.fillText(n.v, n.x, n.y);
  }
  cx.globalAlpha = 1;
}

function lighten(hex, amt) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = v => Math.round(v + (255 - v) * amt);
  return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
}

function roundRect(x, y, w, h, r) {
  cx.beginPath();
  cx.moveTo(x + r, y);
  cx.arcTo(x + w, y, x + w, y + h, r);
  cx.arcTo(x + w, y + h, x, y + h, r);
  cx.arcTo(x, y + h, x, y, r);
  cx.arcTo(x, y, x + w, y, r);
  cx.closePath();
}

/* ---------------- level-up / chest flow ---------------- */
function openLevelUp() {
  if (G.pendingLevels <= 0) return;
  G.state = 'levelup';
  const cards = rollUpgrades(3);
  UI.showLevelUp(cards, (chosen) => {
    G.pendingLevels--;
    if (G.pendingLevels > 0) openLevelUp();
    else { G.state = 'run'; UI.hideLevelUp(); }
  });
}

function openChest() {
  G.state = 'levelup';
  const cards = rollUpgrades(3).map(c => ({ ...c, rare: c.rare || true }));
  Audio.sfx('chest');
  UI.showLevelUp(cards, () => { G.state = 'run'; UI.hideLevelUp(); }, 'CHEST REWARD');
}

function toast(msg) { UI.toast(msg); }

/* ---------------- input ---------------- */
const Input = {
  keys: {}, active: false, dx: 0, dy: 0, id: null, bx: 0, by: 0,
  init() {
    window.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      this.keys[k] = true;
      if (k === ' ' || k === 'shift') { e.preventDefault(); tryDash(); }
      if (k === 'escape' || k === 'p') UI.togglePause();
    });
    window.addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });

    const joy = document.getElementById('joystick');
    const stick = document.getElementById('stick');

    const onStart = (e) => {
      if (G.state !== 'run') return;
      const t = e.changedTouches ? e.changedTouches[0] : e;
      if (this.active) return;
      if (t.clientX > VW * 0.62) return; // right side reserved for dash
      this.active = true; this.id = t.identifier !== undefined ? t.identifier : 'mouse';
      this.bx = t.clientX; this.by = t.clientY;
      joy.style.display = 'block';
      joy.style.left = (t.clientX - 64) + 'px';
      joy.style.top = (t.clientY - 64) + 'px';
      stick.style.left = '36px'; stick.style.top = '36px';
    };
    const onMove = (e) => {
      if (!this.active) return;
      const list = e.changedTouches ? e.changedTouches : [e];
      for (const t of list) {
        const id = t.identifier !== undefined ? t.identifier : 'mouse';
        if (id !== this.id) continue;
        let dx = t.clientX - this.bx, dy = t.clientY - this.by;
        const m = Math.hypot(dx, dy), max = 50;
        if (m > max) { dx = dx / m * max; dy = dy / m * max; }
        this.dx = dx / max; this.dy = dy / max;
        stick.style.left = (36 + dx) + 'px';
        stick.style.top = (36 + dy) + 'px';
      }
    };
    const onEnd = (e) => {
      if (!this.active) return;
      const list = e.changedTouches ? e.changedTouches : [e];
      for (const t of list) {
        const id = t.identifier !== undefined ? t.identifier : 'mouse';
        if (id !== this.id) continue;
        this.active = false; this.dx = 0; this.dy = 0; this.id = null;
        joy.style.display = 'none';
      }
    };
    window.addEventListener('touchstart', (e) => { onStart(e); }, { passive: true });
    window.addEventListener('touchmove', (e) => { onMove(e); if (G.state === 'run') e.preventDefault(); }, { passive: false });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
    // mouse fallback for desktop testing
    cv.addEventListener('mousedown', onStart);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onEnd);

    const dashBtn = document.getElementById('dashBtn');
    dashBtn.addEventListener('touchstart', (e) => { e.preventDefault(); tryDash(); }, { passive: false });
    dashBtn.addEventListener('click', tryDash);
    window.addEventListener('contextmenu', e => e.preventDefault());
  }
};

function tryDash() {
  const p = G.p;
  if (!p || G.state !== 'run' || p.dashCd > 0) return;
  let dx = Input.active ? Input.dx : 0, dy = Input.active ? Input.dy : 0;
  if (!Input.active) {
    if (Input.keys['w'] || Input.keys['arrowup']) dy -= 1;
    if (Input.keys['s'] || Input.keys['arrowdown']) dy += 1;
    if (Input.keys['a'] || Input.keys['arrowleft']) dx -= 1;
    if (Input.keys['d'] || Input.keys['arrowright']) dx += 1;
  }
  const m = Math.hypot(dx, dy);
  if (m < 0.1) { dx = Math.cos(p.face); dy = Math.sin(p.face); }
  else { dx /= m; dy /= m; }
  p.dashDx = dx; p.dashDy = dy; p.dashT = 0.17; p.dashCd = 1.9; p.invuln = Math.max(p.invuln, 0.3);
  burst(p.x, p.y, 10, '#2ee6a8', 200, 0.35);
  Audio.sfx('dash');
}

/* ---------------- main loop ---------------- */
function loop(ts) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (ts - (G.lastTs || ts)) / 1000);
  G.lastTs = ts;

  if (G.state === 'run') { updateRun(dt); draw(); }
  else if (G.state === 'levelup' || G.state === 'paused' || G.state === 'revive' || G.state === 'result') { draw(); }
  else { drawMenu(dt); }
}

function drawMenu(dt) {
  G.t += dt;
  const stage = STAGES[Math.min(G.stageIdx, STAGES.length - 1)] || STAGES[0];
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = cx.createRadialGradient(VW / 2, VH * 0.35, 30, VW / 2, VH * 0.5, Math.max(VW, VH) * 0.9);
  g.addColorStop(0, stage.palette[1]);
  g.addColorStop(1, '#05060f');
  cx.fillStyle = g;
  cx.fillRect(0, 0, VW, VH);
  // floating dust
  for (let i = 0; i < 42; i++) {
    const t = G.t * 0.18 + i * 1.7;
    const x = (Math.sin(t * 1.3 + i) * 0.5 + 0.5) * VW;
    const y = ((G.t * 22 + i * 71) % (VH + 120)) - 60;
    cx.globalAlpha = 0.12 + 0.18 * Math.sin(t + i);
    cx.fillStyle = i % 3 === 0 ? '#8b5cf6' : '#28e0ff';
    cx.beginPath(); cx.arc(x, y, 1.2 + (i % 3), 0, TAU); cx.fill();
  }
  cx.globalAlpha = 1;
}
