/* ============================================================
   DATA — everything tunable lives here (balance, content, economy)
   ============================================================ */
const GAME_VERSION = '2.0.0';

/* ---------- difficulty modes ---------- */
const DIFFICULTIES = {
  casual: { name: 'Casual', desc: 'Relaxed. You take 45% less damage and heal more.', dmg: 0.55, hp: 0.85, reward: 0.9, unlock: 0 },
  normal: { name: 'Normal', desc: 'The intended experience. Balanced risk.', dmg: 1.0, hp: 1.0, reward: 1.0, unlock: 0 },
  hard:   { name: 'Hard',   desc: 'For veterans. +55% enemy damage, +60% rewards.', dmg: 1.55, hp: 1.25, reward: 1.6, unlock: 2 }
};

/* ---------- heroes ---------- */
const HEROES = [
  { id: 'nova',  name: 'NOVA',  role: 'Balanced', theme: '#28e0ff', shape: 'diamond',
    desc: 'The all-rounder. Reliable damage, good survivability.',
    hp: 100, speed: 232, dmg: 1.00, armor: 0, crit: 0.05,
    unlock: { type: 'free' },
    perk: '+10% XP gain' , perkApply: p => { p.xpMul *= 1.10; } },
  { id: 'blaze', name: 'BLAZE', role: 'Glass cannon', theme: '#ff9a3c', shape: 'arrow',
    desc: 'Fast and vicious. Highest damage, thinnest health.',
    hp: 78, speed: 276, dmg: 1.28, armor: 0, crit: 0.12,
    unlock: { type: 'gems', cost: 250 },
    perk: 'Starts with Orbit Blades' , perkApply: p => { p.weapons.orbit.lvl = 1; } },
  { id: 'titan', name: 'TITAN', role: 'Tank', theme: '#2ee6a8', shape: 'hex',
    desc: 'Slow, immovable, forgiving. Excellent for hard difficulties.',
    hp: 165, speed: 196, dmg: 0.92, armor: 5, crit: 0.02,
    unlock: { type: 'gems', cost: 400 },
    perk: '-15% damage taken' , perkApply: p => { p.armor += 5; } },
  { id: 'echo',  name: 'ECHO', role: 'Summoner', theme: '#c084fc', shape: 'tri',
    desc: 'Fires an extra projection of every weapon. Fragile but explosive.',
    hp: 88, speed: 244, dmg: 0.95, armor: 1, crit: 0.08,
    unlock: { type: 'gems', cost: 700 },
    perk: '+1 bolt projectile' , perkApply: p => { p.extraProjectiles += 1; } }
];

/* ---------- stages (the level structure) ---------- */
const STAGES = [
  { id: 1, name: 'Neon Outskirts', sub: 'Where every survivor wakes up', dur: 90,
    goal: { type: 'survive', n: 90 }, palette: ['#0a1030', '#131a44', '#28e0ff'],
    spawn: 0.46, hp: 0.75, dmg: 0.7, bosses: [],
    rewardCoins: 180, rewardGems: 5, stars: [1, 1.35, 1.7] },
  { id: 2, name: 'Chrome Alley', sub: 'Kill or be killed in the tight corridors', dur: 120,
    goal: { type: 'kills', n: 110 }, palette: ['#0d1226', '#1a2340', '#7ef4ff'],
    spawn: 0.62, hp: 1.0, dmg: 0.9, bosses: [],
    rewardCoins: 260, rewardGems: 8, stars: [1, 1.4, 1.8] },
  { id: 3, name: 'Violet Reactor', sub: 'Something enormous is waking up', dur: 150,
    goal: { type: 'boss', n: 1 }, palette: ['#150a2e', '#2a1152', '#c084fc'],
    spawn: 0.58, hp: 1.15, dmg: 1.0, bosses: [80],
    rewardCoins: 380, rewardGems: 12, stars: [1, 1.45, 1.9] },
  { id: 4, name: 'Ion Wastes', sub: 'The storm never stops here', dur: 180,
    goal: { type: 'kills', n: 240 }, palette: ['#061a1e', '#0b2f38', '#2ee6a8'],
    spawn: 0.54, hp: 1.35, dmg: 1.1, bosses: [110],
    rewardCoins: 520, rewardGems: 16, stars: [1, 1.5, 2.0] },
  { id: 5, name: 'Solar Foundry', sub: 'Molten metal and hotter tempers', dur: 210,
    goal: { type: 'boss', n: 2 }, palette: ['#1e0d08', '#3d1a0c', '#ff9a3c'],
    spawn: 0.5, hp: 1.6, dmg: 1.2, bosses: [100, 175],
    rewardCoins: 700, rewardGems: 22, stars: [1, 1.55, 2.1] },
  { id: 6, name: 'Void Citadel', sub: 'The last door before the singularity', dur: 240,
    goal: { type: 'boss', n: 3 }, palette: ['#0b0618', '#1d1133', '#ff3d9a'],
    spawn: 0.46, hp: 1.9, dmg: 1.35, bosses: [90, 160, 225],
    rewardCoins: 950, rewardGems: 30, stars: [1, 1.6, 2.2] },
  { id: 7, name: 'Singularity Core', sub: 'Endless. How long can you last?', dur: 0, endless: true,
    goal: { type: 'endless', n: 0 }, palette: ['#04070f', '#0a1a2e', '#7ef4ff'],
    spawn: 0.42, hp: 2.2, dmg: 1.5, bosses: [60, 150, 240, 330, 420],
    rewardCoins: 0, rewardGems: 0, stars: [1, 1.6, 2.2] }
];

/* ---------- weapons ---------- */
const WEAPONS = {
  bolt: { name: 'Magic Bolt', icon: 'bolt', color: '#28e0ff', maxLvl: 5,
    desc: 'Fires homing bolts at the nearest enemies.',
    evo: { name: 'Storm Lance', passive: 'crit', passiveLvl: 3, desc: 'Piercing lances that chain to a second target.' } },
  orbit: { name: 'Orbit Blades', icon: 'orbit', color: '#ffc93c', maxLvl: 5,
    desc: 'Blades orbit you, shredding anything that comes close.',
    evo: { name: 'Vortex Ring', passive: 'area', passiveLvl: 3, desc: 'Double ring, wider orbit, heavy knockback.' } },
  nova: { name: 'Nova Pulse', icon: 'nova', color: '#8b5cf6', maxLvl: 5,
    desc: 'A shockwave bursts outward on a timer.',
    evo: { name: 'Supernova', passive: 'dmgUp', passiveLvl: 3, desc: 'Massive pulse that also leaves a burning core.' } },
  lightning: { name: 'Chain Lightning', icon: 'zap', color: '#ffe600', maxLvl: 5,
    desc: 'Lightning arcs between nearby enemies.',
    evo: { name: 'Thunderstorm', passive: 'haste', passiveLvl: 3, desc: 'Strikes twice as often and hits more targets.' } },
  frost: { name: 'Frost Aura', icon: 'snow', color: '#7ef4ff', maxLvl: 5,
    desc: 'A chilling field slows and chips nearby enemies.',
    evo: { name: 'Absolute Zero', passive: 'regen', passiveLvl: 3, desc: 'Freezes enemies solid, healing you as they shatter.' } }
};

/* ---------- passives / in-run upgrades ---------- */
const PASSIVES = {
  dmgUp:   { name: 'Overcharge',   icon: 'sword',  max: 6, desc: '+12% all damage' },
  hpUp:    { name: 'Vitality',     icon: 'heart',  max: 8, desc: '+22 max HP (heals)' },
  speedUp: { name: 'Swift Step',   icon: 'boot',   max: 5, desc: '+9% move speed' },
  magnet:  { name: 'Mag Field',    icon: 'magnet', max: 5, desc: '+45% pickup range' },
  armor:   { name: 'Nano Plating', icon: 'shield', max: 5, desc: '+3 armor' },
  regen:   { name: 'Repair Core',  icon: 'plus',   max: 5, desc: '+0.7 HP / sec' },
  crit:    { name: 'Targeting',    icon: 'target', max: 5, desc: '+8% crit chance' },
  area:    { name: 'Amplifier',    icon: 'nova',   max: 5, desc: '+14% area & duration' },
  haste:   { name: 'Coolant',      icon: 'clock',  max: 5, desc: '-9% weapon cooldowns' },
  xpUp:    { name: 'Neural Link',  icon: 'sparkle',max: 5, desc: '+18% XP gain' },
  luck:    { name: 'Fortuna',      icon: 'gem',    max: 4, desc: '+20% chest & gem luck' },
  heal:    { name: 'Ration',       icon: 'gift',   max: 99, desc: 'Heal 45 HP right now' }
};

/* ---------- enemies ---------- */
const ENEMY_TYPES = {
  grunt:  { hp: 20,  speed: 106,  r: 15, color: '#ff6ec7', xp: 1, dmg: 8,  score: 10, label: 'Grunt' },
  dart:   { hp: 12,  speed: 184, r: 11, color: '#ffe600', xp: 1, dmg: 6,  score: 14, label: 'Dart' },
  brute:  { hp: 130, speed: 62,  r: 26, color: '#ff4d6d', xp: 4, dmg: 16, score: 45, label: 'Brute' },
  spitter:{ hp: 34,  speed: 86,  r: 15, color: '#2ee6a8', xp: 2, dmg: 10, score: 28, label: 'Spitter' },
  bomber: { hp: 26,  speed: 132, r: 14, color: '#ff9a3c', xp: 2, dmg: 24, score: 34, label: 'Bomber' },
  warden: { hp: 1500, speed: 66, r: 42, color: '#ff2d78', xp: 40, dmg: 26, score: 800, label: 'Warden', boss: true }
};

/* ---------- permanent coin upgrades ---------- */
const META_UPGRADES = [
  { id: 'vit',    name: 'Constitution', icon: 'heart',  desc: '+8 max HP', max: 12, cost: l => 90 + l * 70 },
  { id: 'power',  name: 'Firepower',    icon: 'sword',  desc: '+4% damage', max: 12, cost: l => 110 + l * 85 },
  { id: 'swift',  name: 'Agility',      icon: 'boot',   desc: '+2.5% speed', max: 10, cost: l => 90 + l * 70 },
  { id: 'magnet', name: 'Magnetism',    icon: 'magnet', desc: '+8% pickup', max: 10, cost: l => 70 + l * 55 },
  { id: 'luck',   name: 'Prosperity',   icon: 'gem',    desc: '+6% coins', max: 10, cost: l => 120 + l * 95 },
  { id: 'start',  name: 'Head Start',   icon: 'sparkle',desc: 'Start runs at +1 level', max: 3, cost: l => 400 + l * 600 }
];

/* ---------- cosmetics ---------- */
const SKINS = [
  { id: 'default', name: 'Standard Issue', price: 0, theme: null },
  { id: 'sakura',  name: 'Sakura',  price: 180, theme: { player: '#ff8ad4', glow: '#ff3d9a' } },
  { id: 'venom',   name: 'Venom',   price: 180, theme: { player: '#8dff6b', glow: '#2ee6a8' } },
  { id: 'solar',   name: 'Solar Flare', price: 320, theme: { player: '#ffd15c', glow: '#ff9a3c' } },
  { id: 'void',    name: 'Void',    price: 480, theme: { player: '#b18cff', glow: '#8b5cf6' } },
  { id: 'chrome',  name: 'Chrome',  price: 640, theme: { player: '#e8f4ff', glow: '#9fd8ff' } }
];

/* ---------- store: real-money products (Play Billing SKUs) ---------- */
/* In the Android build these SKUs are resolved by the native billing bridge.
   In the browser they run in DEMO mode (clearly labelled, no charge). */
const PRODUCTS = [
  { sku: 'gems_small',  name: '80 Gems',      price: '$0.99', gems: 80,   coins: 0,
    desc: 'A quick top-up.', art: 'gem' },
  { sku: 'gems_medium', name: '500 Gems',     price: '$4.99', gems: 500,  coins: 1500,
    desc: '+300 bonus gems vs small pack.', art: 'gem', tag: 'new' },
  { sku: 'gems_large',  name: '1,200 Gems',   price: '$9.99', gems: 1200, coins: 4000,
    desc: 'Best gem-per-dollar.', art: 'gem', tag: 'best' },
  { sku: 'gems_mega',   name: '3,000 Gems',   price: '$19.99', gems: 3000, coins: 12000,
    desc: 'For the collectors.', art: 'gem' },
  { sku: 'starter',     name: 'Starter Pack', price: '$2.99', gems: 500,  coins: 6000,
    desc: '500 gems, 6,000 coins and ECHO unlocked. One-time offer.',
    art: 'chest', tag: 'best', oneTime: true, hero: 'echo' },
  { sku: 'no_ads',      name: 'Remove Interstitials', price: '$2.99', gems: 100, coins: 0,
    desc: 'No interstitial ads ever. Reward ads stay optional.', art: 'shield', oneTime: true },
  { sku: 'neon_pass',   name: 'Neon Pass — Season 1', price: '$4.99', gems: 300, coins: 3000,
    desc: '30 tiers of cosmetics, gems and coins. Plus 2x daily rewards.', art: 'crown', tag: 'sale' }
];

/* ---------- ad-rewarded offers ---------- */
const REWARD_ADS = [
  { id: 'revive',   name: 'Revive now',        desc: 'Get back up with 60% HP and a shockwave.', icon: 'heart', cooldown: 0 },
  { id: 'doubler',  name: 'Double run rewards',desc: 'Double the coins from this run.', icon: 'x2', cooldown: 0 },
  { id: 'gems',     name: 'Free 15 gems',      desc: 'Once every 6 hours.', icon: 'gem', cooldown: 6 * 3600 },
  { id: 'chest',    name: 'Free chest',        desc: 'One upgrade of your choice.', icon: 'chest', cooldown: 3 * 3600 }
];

/* ---------- quests ---------- */
const DAILY_QUESTS = [
  { id: 'd_kills',  text: 'Defeat 200 enemies',        goal: 200,  stat: 'kills',    reward: 12 },
  { id: 'd_runs',   text: 'Finish 2 runs',             goal: 2,    stat: 'runs',     reward: 10 },
  { id: 'd_coins',  text: 'Collect 500 coins',         goal: 500,  stat: 'coins',    reward: 14 }
];
const WEEKLY_QUESTS = [
  { id: 'w_stage',  text: 'Clear 3 different stages',  goal: 3,    stat: 'clears',   reward: 60 },
  { id: 'w_boss',   text: 'Defeat 5 wardens',          goal: 5,    stat: 'bosses',   reward: 45 },
  { id: 'w_level',  text: 'Reach level 15 in one run', goal: 15,   stat: 'bestLvl',  reward: 50 }
];

/* ---------- daily login ladder ---------- */
const DAILY_LADDER = [
  { day: 1, coins: 300, gems: 0 },
  { day: 2, coins: 500, gems: 0 },
  { day: 3, coins: 0,   gems: 15 },
  { day: 4, coins: 800, gems: 0 },
  { day: 5, coins: 0,   gems: 25 },
  { day: 6, coins: 1200, gems: 10 },
  { day: 7, coins: 2000, gems: 60 }
];

/* ---------- achievements (long-term goals / reason to keep playing) ---------- */
const ACHIEVEMENTS = [
  { id: 'first_blood', name: 'First Blood',    desc: 'Defeat your first enemy',        gems: 5,  check: s => s.totalKills >= 1 },
  { id: 'slayer_500',  name: 'Slayer',         desc: 'Defeat 500 enemies',             gems: 15, check: s => s.totalKills >= 500 },
  { id: 'slayer_5k',   name: 'Exterminator',   desc: 'Defeat 5,000 enemies',           gems: 60, check: s => s.totalKills >= 5000 },
  { id: 'stage_3',     name: 'Reactor Runner', desc: 'Clear stage 3',                  gems: 20, check: s => (s.stars[3] || 0) > 0 },
  { id: 'stage_6',     name: 'Void Walker',    desc: 'Clear stage 6',                  gems: 50, check: s => (s.stars[6] || 0) > 0 },
  { id: 'boss_10',     name: 'Warden Hunter',  desc: 'Defeat 10 wardens',              gems: 40, check: s => s.totalBosses >= 10 },
  { id: 'level_20',    name: 'Ascended',       desc: 'Reach level 20 in a run',        gems: 30, check: s => s.bestLevel >= 20 },
  { id: 'rich',        name: 'High Roller',    desc: 'Bank 10,000 coins total',        gems: 25, check: s => s.totalCoins >= 10000 }
];
