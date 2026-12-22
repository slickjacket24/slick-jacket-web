// Spooky Path — Slay the Spire x Darkest Dungeon horror-comedy roguelite deckbuilder
const root = document.getElementById('game-container');
const rand = (n) => Math.floor(Math.random() * n);
const pick = (arr) => arr[rand(arr.length)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- Audio ----------
const music = new Audio('assets/audio/crypt-music.mp3');
music.loop = true;
music.volume = 0.35;
const sfx = { hit: new Audio('assets/audio/hit.mp3'), stress: new Audio('assets/audio/stress.mp3') };
Object.values(sfx).forEach((audio) => { audio.volume = 0.28; });
const AUDIO_PREF_KEY = 'spooky-path-muted';
let muted = (() => { try { return localStorage.getItem(AUDIO_PREF_KEY) === '1'; } catch { return false; } })();
let audioContext = null, sfxBus = null;
let clickSfxId = 0, handledSfxClick = 0;
function unlockAudio() {
  const AudioContextType = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextType) return null;
  try {
    if (!audioContext) {
      audioContext = new AudioContextType();
      sfxBus = audioContext.createGain();
      sfxBus.gain.value = muted ? 0 : 0.3;
      sfxBus.connect(audioContext.destination);
    }
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    return audioContext;
  } catch { return null; }
}
function playSynth(type = 'ui', intensity = 1) {
  if (type !== 'ui') handledSfxClick = clickSfxId;
  if (muted) return;
  const ctx = unlockAudio();
  if (!ctx || !sfxBus) return;
  const sounds = {
    ui: [720, 560, 'sine', 0.045, 0.09], card: [430, 650, 'triangle', 0.075, 0.1],
    hit: [150, 68, 'triangle', 0.14, 0.17], stress: [220, 110, 'sawtooth', 0.18, 0.09],
    heal: [480, 880, 'sine', 0.16, 0.1], block: [360, 520, 'triangle', 0.1, 0.1],
    pickup: [620, 1040, 'triangle', 0.2, 0.12],
  };
  const [from, to, wave, duration, volume] = sounds[type] || sounds.ui;
  const now = ctx.currentTime, pitch = 0.94 + Math.random() * 0.12;
  const osc = ctx.createOscillator(), env = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(from * pitch, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to * pitch), now + duration);
  env.gain.setValueAtTime(0.0001, now);
  env.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume * intensity), now + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(env); env.connect(sfxBus);
  osc.start(now); osc.stop(now + duration + 0.01);
  if (type === 'hit') {
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.055));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate), samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const noise = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), noiseGain = ctx.createGain();
    noise.buffer = buffer; filter.type = 'highpass'; filter.frequency.value = 900;
    noiseGain.gain.setValueAtTime(0.035 * intensity, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    noise.connect(filter); filter.connect(noiseGain); noiseGain.connect(sfxBus);
    noise.start(now); noise.stop(now + 0.06);
  }
}
function updateAudioControls() {
  document.querySelectorAll('[data-audio-toggle]').forEach((button) => {
    button.textContent = muted ? '🔇 Sound off' : '🔊 Sound on';
    button.setAttribute('aria-pressed', String(muted));
    button.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
  });
}
function setMuted(value) {
  muted = Boolean(value);
  try { localStorage.setItem(AUDIO_PREF_KEY, muted ? '1' : '0'); } catch {}
  if (sfxBus && audioContext) sfxBus.gain.setTargetAtTime(muted ? 0 : 0.3, audioContext.currentTime, 0.02);
  if (muted) music.pause();
  else music.play().catch(() => {});
  updateAudioControls();
}
function addAudioControl(host = root) {
  const button = el('<button type="button" class="audio-toggle" data-audio-toggle></button>');
  button.onclick = () => setMuted(!muted);
  host.appendChild(button);
  updateAudioControls();
}
function play(name) {
  if (muted) return;
  const a = sfx[name];
  if (!a) return;
  a.currentTime = 0;
  a.play().catch(() => {});
}
window.addEventListener('pointerdown', () => { unlockAudio(); if (!muted) music.play().catch(() => {}); }, { once: true });
document.addEventListener('click', (event) => {
  if (!event.target.closest('button:not(:disabled), summary, .node.open, .ccard:not(.off), .unit.target')) return;
  const clickId = ++clickSfxId;
  setTimeout(() => { if (handledSfxClick !== clickId) playSynth('ui', 0.45); }, 0);
}, true);

// ---------- Cards ----------
// c cost, r usable owner ranks, t target: enemy|all|front|self|ally|none, tr target ranks
const ANY = [1, 2, 3, 4];
const CARDS = {
  strike: { n: 'Strike', c: 1, r: [1, 2, 3], t: 'enemy', tr: [1, 2], dmg: 6 },
  smash: { n: 'Smash', c: 1, r: [1, 2], t: 'enemy', tr: [1, 2], dmg: 7 },
  guard: { n: 'Guard', c: 1, r: ANY, t: 'self', block: 7 },
  bash: { n: 'Shield Bash', c: 1, r: [1], t: 'enemy', tr: [1, 2], dmg: 4, stun: 1 },
  bulwark: { n: 'Bulwark', c: 2, r: [1, 2], t: 'none', blockAll: 6 },
  rally: { n: 'Battle Cry', c: 1, r: [1, 2], t: 'self', buff: 2, calmAll: 5 },
  ironhide: { n: 'Iron Hide', c: 2, r: ANY, t: 'self', block: 16 },
  shove: { n: 'Shove', c: 0, r: [1, 2], t: 'enemy', tr: [1], dmg: 3, mark: 1 },
  cleave: { n: 'Cleave', c: 1, r: [1, 2], t: 'front', dmg: 6 },
  rend: { n: 'Rend', c: 1, r: [1, 2, 3], t: 'enemy', tr: [1, 2, 3], dmg: 3, bleed: 4 },
  frenzy: { n: 'Frenzy', c: 2, r: [1, 2], t: 'enemy', tr: [1, 2], dmg: 4, hits: 3, selfStress: 6 },
  lunge: { n: 'Lunge', c: 1, r: [2, 3], t: 'enemy', tr: [1, 2], dmg: 10, move: -1 },
  warcry: { n: 'Unhinged Roar', c: 1, r: ANY, t: 'self', buff: 3, selfStress: 4 },
  bandage: { n: 'Bandage', c: 1, r: [2, 3, 4], t: 'ally', heal: 7 },
  stab: { n: 'Stab', c: 1, r: [1, 2, 3], t: 'enemy', tr: [1, 2, 3], dmg: 5 },
  salts: { n: 'Smelling Salts', c: 1, r: ANY, t: 'ally', calm: 15 },
  triage: { n: 'Triage', c: 2, r: [2, 3, 4], t: 'none', healAll: 5 },
  surgery: { n: 'Back-Alley Surgery', c: 2, r: [3, 4], t: 'ally', heal: 16 },
  blessing: { n: 'Dubious Blessing', c: 1, r: [2, 3, 4], t: 'none', blockAll: 4, calmAll: 4 },
  shoot: { n: 'Shoot', c: 1, r: [3, 4], t: 'enemy', tr: [2, 3, 4], dmg: 6 },
  aimed: { n: 'Aimed Shot', c: 2, r: [3, 4], t: 'enemy', tr: ANY, dmg: 13 },
  dodge: { n: 'Duck!', c: 1, r: ANY, t: 'self', block: 6, draw: 1 },
  volley: { n: 'Volley', c: 2, r: [3, 4], t: 'all', dmg: 5 },
  markshot: { n: 'Mark Target', c: 1, r: [2, 3, 4], t: 'enemy', tr: ANY, dmg: 3, mark: 2 },
  pointblank: { n: 'Point Blank', c: 1, r: [1, 2], t: 'enemy', tr: [1], dmg: 12, move: 1 },
  hex: { n: 'Hex', c: 1, r: [2, 3, 4], t: 'enemy', tr: ANY, dmg: 3, mark: 2 },
  zap: { n: 'Zap', c: 1, r: [2, 3, 4], t: 'enemy', tr: ANY, dmg: 5 },
  bomb: { n: 'Bomb', c: 2, r: [2, 3, 4], t: 'all', dmg: 6 },
  curse: { n: 'Curse', c: 1, r: [3, 4], t: 'enemy', tr: ANY, bleed: 7 },
  drain: { n: 'Life Drain', c: 1, r: [2, 3, 4], t: 'enemy', tr: ANY, dmg: 6, leech: 4 },
  foresight: { n: 'Foresight', c: 0, r: ANY, t: 'none', draw: 2, selfStress: 5 },
  meteor: { n: 'Meteor', c: 3, r: [3, 4], t: 'all', dmg: 12, exhaust: 1 },
  joke: { n: 'Bad Joke', c: 1, r: ANY, t: 'ally', calm: 14 },
  flourish: { n: 'Flourish', c: 1, r: [1, 2, 3], t: 'enemy', tr: [1, 2], dmg: 4, draw: 1 },
  ditty: { n: 'Nervous Ditty', c: 0, r: ANY, t: 'none', energy: 1, selfStress: 4 },
  harmony: { n: 'Off-Key Harmony', c: 1, r: [2, 3, 4], t: 'none', calmAll: 10 },
  hype: { n: 'Hype Up', c: 1, r: ANY, t: 'none', blockAll: 3, calmAll: 4 },
  encore: { n: 'Encore', c: 1, r: [3, 4], t: 'none', draw: 3, exhaust: 1 },
};
const POOLS = {
  tank: { label: '🛡 Tank', start: ['smash', 'smash', 'guard', 'bash'], pool: ['smash', 'guard', 'bash', 'bulwark', 'rally', 'ironhide', 'shove'] },
  bruiser: { label: '🪓 Bruiser', start: ['cleave', 'strike', 'strike', 'guard'], pool: ['cleave', 'rend', 'frenzy', 'lunge', 'strike', 'warcry'] },
  healer: { label: '💉 Healer', start: ['bandage', 'bandage', 'stab', 'salts'], pool: ['triage', 'surgery', 'salts', 'stab', 'bandage', 'blessing'] },
  ranged: { label: '🏹 Ranged', start: ['shoot', 'shoot', 'aimed', 'dodge'], pool: ['aimed', 'volley', 'markshot', 'pointblank', 'shoot', 'dodge'] },
  mage: { label: '🔮 Occultist', start: ['hex', 'zap', 'zap', 'bomb'], pool: ['bomb', 'curse', 'drain', 'foresight', 'hex', 'meteor'] },
  jester: { label: '🤡 Jester', start: ['joke', 'flourish', 'flourish', 'ditty'], pool: ['harmony', 'flourish', 'ditty', 'hype', 'joke', 'encore'] },
};

const H = (name, face, hp, arch, id, passiveName, text) => ({ name, face, hp, arch, passive: { id, name: passiveName, text } });
const GROUPS = [
  { name: 'The Bargain Bin Brigade', heroes: [
    H('Sir Dent', '🛡️', 38, 'tank', 'sir-dent', 'First Impressions', 'First rank-1 attack each battle: +2 damage.'),
    H('Grub the Thug', '🪓', 32, 'bruiser', 'grub-thug', 'Front-Row Heckler', 'First rank-1 attack each turn: +1 damage.'),
    H('Nurse Ratchet', '💉', 26, 'healer', 'nurse-ratchet', "Nurse's Orders", 'First ally she heals each turn loses 5 stress.'),
    H('Lil Boomer', '💣', 22, 'mage', 'lil-boomer', 'Fire Hazard', 'First attack on 2+ foes each battle: +2 damage each.'),
  ] },
  { name: 'The Clergy of Mild Concern', heroes: [
    H('Brother Bonk', '🔨', 36, 'tank', 'brother-bonk', 'Bonk Insurance', 'First rank-1 Block card each battle: +3 self Block.'),
    H('Sister Snark', '📿', 26, 'jester', 'sister-snark', 'Snark Shield', 'First calm each turn gives her +2 Block.'),
    H('Deacon Dread', '🕯️', 26, 'healer', 'deacon-dread', 'Doorstop', 'Adjacent ally hits Death’s Door: +6 Block once.'),
    H('Altar Boy Kevin', '🏹', 24, 'ranged', 'altar-boy-kevin', 'Range Fees', 'Rank-4 attack once per turn: +2 damage.'),
  ] },
  { name: 'Ghoul Busters Inc.', heroes: [
    H('Big Doug', '🥊', 34, 'bruiser', 'big-doug', "Big Doug's Bubble", 'First adjacent ally hurt each turn: +3 Block.'),
    H('Professor Spook', '🔮', 22, 'mage', 'professor-spook', 'Discount Séance', 'First non-attack skill each turn costs 1 less.'),
    H('Intern Steve', '🔦', 26, 'jester', 'intern-steve', 'Unpaid Benefits', 'First 0-cost card each turn: +2 self Block.'),
    H('Granny Gunz', '🔫', 24, 'ranged', 'granny-gunz', "Granny's Ace", 'First rank-4 attack each battle: +3 damage.'),
  ] },
  { name: 'The Cursed Circus', heroes: [
    H('Strongman Lou', '🏋️', 34, 'bruiser', 'strongman-lou', 'Strong Entry', 'First move into rank 1 each battle: +4 Block.'),
    H('Knife Juggler', '🔪', 24, 'ranged', 'knife-juggler', "Knife's Edge", 'Rank-3 attack once per turn: +2 damage.'),
    H('Honk the Clown', '🤡', 26, 'jester', 'honk-the-clown', 'Honk Shield', 'First party calm each battle: +2 Block for all.'),
    H('Madame Zara', '🃏', 22, 'mage', 'madame-zara', 'Mark-Up', 'First attack vs. a marked foe each turn: +1 energy.'),
  ] },
];
const ROSTER = GROUPS.flatMap((g) => g.heroes);
const RECOMMENDED_PARTY = ['Sir Dent', 'Grub the Thug', 'Nurse Ratchet', 'Lil Boomer'];
const PASSIVE_BATTLE_LIMIT = new Set(['sir-dent', 'lil-boomer', 'brother-bonk', 'deacon-dread', 'granny-gunz', 'strongman-lou', 'honk-the-clown']);

// ---------- Enemies: [name, face|'img', hp, moves[[type, value, ranks]]] ----------
const FOES = [
  ['Moaning Zombie', 'img', 18, [['atk', 6, [1, 2]], ['atk', 6, [1, 2]], ['stress', 8]]],
  ['Spider in a Hat', '🕷️', 11, [['atk', 4, ANY], ['bleed', 3]]],
  ['Cultist Gary', '🧙', 14, [['stress', 10], ['atk', 4, ANY], ['buffAll', 2]]],
  ['Skeleton Mime', '💀', 15, [['atk', 7, [1, 2]], ['block', 8]]],
  ['Haunted Doll', '🪆', 10, [['stress', 12], ['stressAll', 5]]],
  ['Rat King Jr.', '🐀', 13, [['atk', 5, [1, 2]], ['bleed', 3]]],
];
const ELITES = [
  ['Tentacle Knight', 'img', 48, [['atk', 11, [1, 2]], ['aoe', 5], ['block', 12]]],
  ['The Tax Collector', '🧛', 40, [['atk', 8, ANY], ['stress', 16], ['drain', 7]]],
  ['Wailing Bride', '👰', 36, [['stressAll', 9], ['atk', 8, [3, 4]]]],
  ['Meat Golem Larry', '🧟', 60, [['atk', 14, [1]], ['block', 10], ['buff', 3]]],
  ['Clown of Infinite Teeth', '👹', 42, [['atk', 7, ANY], ['stress', 14], ['bleed', 5]]],
];
const BOSSES = [
  ['Grand Necro-Mancer Phil', 'img', 110, [['aoe', 7], ['stressAll', 10], ['atk', 14, [1, 2]], ['buffAll', 3]]],
  ['The Eye That Judges Your Haircut', 'img', 150, [['stress', 22], ['atk', 16, ANY], ['stressAll', 12], ['block', 20]]],
  ['MOTHER BLOB (Party Mode)', 'img', 200, [['aoe', 10], ['atk', 20, [1, 2]], ['stressAll', 14], ['buff', 4], ['block', 25]]],
];
const BOSS_PHASES = {
  'Grand Necro-Mancer Phil': { title: 'Second Funeral', hint: 'At half HP, Phil summons an unpaid intern.', effect: 'summon' },
  'The Eye That Judges Your Haircut': { title: 'Final Judgment', hint: 'At half HP, it fixates on your most stressed hero (+16 stress).', effect: 'judgment' },
  'MOTHER BLOB (Party Mode)': { title: 'Dance Break', hint: 'At half HP, the Blob gains 18 Block and 3 Strength.', effect: 'dance' },
};
const RELICS = {
  lantern: ['🏮', 'Lantern of Nope', 'Battle start: all heroes gain 3 block.'],
  candle: ['🕯️', 'Cursed Candle', '+1 energy on the first turn of each battle.'],
  teddy: ['🧸', 'Moldy Teddy', 'Battle start: all heroes −8 stress.'],
  whet: ['🪨', 'Whetstone', 'Attacks deal +2 damage.'],
  tome: ['📕', 'Forbidden Tome', 'Draw 1 extra card each turn.'],
  flask: ['⚗️', 'Suspicious Flask', 'After each battle, heroes heal 5.'],
  helm: ['⛑️', 'Dented Helm', 'Battle start: rank 1 hero gains 8 block.'],
  purse: ['👛', 'Greedy Purse', '+50% gold from battles.'],
  bell: ['🔔', 'Funeral Bell', 'When a foe dies, all heroes −3 stress.'],
  pillow: ['🛏️', 'Grave Pillow', 'Campsites give +1 activity.'],
};
const BOUNTIES = {
  fight: { label: 'Quick Cleanup', goal: 'Win by turn 4', turnLimit: 4, reward: 12 },
  elite: { label: 'Hazard Pay', goal: 'Win by turn 6', turnLimit: 6, reward: 25 },
  boss: { label: 'Clock Out the Creep', goal: 'Win by turn 8', turnLimit: 8, reward: 45 },
};
const QUIPS = ['"I have made a terrible career choice."', '"Is that... my mom?"', '"I can taste colors now."', '"We\'re all gonna die and I left the oven on."', '"Fear is just spicy excitement!"'];
const AFFLICT = ['Paranoid', 'Hysterical', 'Abusive', 'Hopeless'];
const VIRTUES = ['Stalwart', 'Courageous', 'Focused'];
const CREEPY = ['whispers your browser history', 'stares without blinking', 'hums a lullaby backwards', 'describes your death in detail'];

// ---------- State ----------
const RUN_STAT_FIELDS = ['rooms', 'battles', 'battlesWon', 'enemiesDefeated', 'cardsPlayed', 'damageDealt', 'damageTaken', 'turns', 'heroesLost'];
function freshRunStats() { return Object.fromEntries(RUN_STAT_FIELDS.map((field) => [field, 0])); }
function normalizeRunStats(saved) {
  const stats = freshRunStats();
  RUN_STAT_FIELDS.forEach((field) => { if (Number.isFinite(saved?.[field]) && saved[field] >= 0) stats[field] = Math.floor(saved[field]); });
  return stats;
}
function validRunStats(stats) {
  return stats && typeof stats === 'object' && RUN_STAT_FIELDS.every((field) => Number.isFinite(stats[field]) && stats[field] >= 0);
}
let party = [], deck = [], relics = [], gold = 0, act = 1, ngPlus = 0;
let selectedHeroes = [], map = null, pos = null, campUses = 2;
let currentStage = 'title', pendingEvent = null, pendingReward = null, shopStock = null;
let B = null, guideReturnFocus = null, pauseReturnFocus = null;
let runStats = freshRunStats(), runConfig = { names: [...RECOMMENDED_PARTY], difficulty: 0 };
let isPaused = false, pauseWaiters = [], runSession = 0;
const SAVE_KEY = 'spooky-path-run-v3';
function setPaused(value) {
  isPaused = Boolean(value);
  if (!isPaused) pauseWaiters.splice(0).forEach((resolve) => resolve());
}
function waitWhilePaused() {
  return isPaused ? new Promise((resolve) => pauseWaiters.push(resolve)) : Promise.resolve();
}
const has = (id) => relics.includes(id);
const heroBy = (name) => party.find((h) => h.name === name);
const liveHeroes = () => party.filter((h) => !h.dead);
const aliveFoes = () => (B ? B.foes.filter((f) => f.hp > 0) : []);
const heroRank = (h) => liveHeroes().indexOf(h) + 1;
const foeRank = (f) => aliveFoes().indexOf(f) + 1;
const passiveUsed = (h) => PASSIVE_BATTLE_LIMIT.has(h.passive.id) ? h.passiveBattle : h.passiveTurn === B?.turn;
function ranksTxt(r) {
  if (!Array.isArray(r) || r.length === 4) return 'any';
  const sorted = [...r].sort((a, b) => a - b);
  const contiguous = sorted.length > 1 && sorted.every((rank, i) => i === 0 || rank === sorted[i - 1] + 1);
  return contiguous ? `${sorted[0]}–${sorted[sorted.length - 1]}` : sorted.join(', ');
}

function makeHero(t) {
  return { ...t, passive: { ...t.passive }, passiveBattle: false, passiveTurn: 0, maxHp: t.hp, stress: ngPlus * 5, aff: null, virt: null, door: false, dead: false, block: 0, str: 0, bleed: 0, stun: false, sulk: false };
}
function makeFoe(t, s, kind) {
  const k = s * (1 + ngPlus * 0.15);
  const hp = Math.round(t[2] * k);
  const moves = t[3].map(([type, v, r]) => ({ type, r, v: type.startsWith('stress') ? Math.round(v * (1 + (k - 1) * 0.5)) : type.startsWith('buff') ? v : Math.round(v * k) }));
  const file = kind === 'boss' ? 'boss' : t[0] === 'Tentacle Knight' ? 'elite' : 'monster';
  const filt = t[0].includes('Eye') ? 'hue-rotate(120deg)' : t[0].includes('Necro') ? 'hue-rotate(240deg)' : '';
  return { name: t[0], face: t[1], img: t[1] === 'img', file, filt, hp, maxHp: hp, moves, block: 0, str: 0, bleed: 0, mark: 0, stun: false, foe: true, boss: kind === 'boss', intent: null, mi: 0 };
}
function def(card) {
  const base = CARDS[card.k];
  if (!card.u) return base;
  const d = { ...base, n: base.n + '+' };
  let boosted = false;
  ['dmg', 'block', 'heal', 'blockAll', 'healAll'].forEach((key) => { if (d[key]) { d[key] += 3; boosted = true; } });
  ['calm', 'calmAll'].forEach((key) => { if (d[key]) { d[key] += 5; boosted = true; } });
  if (d.bleed) { d.bleed += 2; boosted = true; }
  if (d.mark) d.mark += 1;
  if (!boosted) d.c = Math.max(0, d.c - 1);
  return d;
}
function cardCost(card) {
  const d = def(card), owner = heroBy(card.o);
  if (B && owner?.passive.id === 'professor-spook' && !d.dmg && !d.bleed && owner.passiveTurn !== B.turn) return Math.max(0, d.c - 1);
  return d.c;
}
function desc(d) {
  const p = [];
  if (d.dmg) p.push(`Deal ${d.dmg}${d.hits > 1 ? '×' + d.hits : ''}${d.t === 'all' ? ' to ALL' : d.t === 'front' ? ' to front 2' : ''}`);
  if (d.bleed) p.push(`Bleed ${d.bleed}`);
  if (d.mark) p.push(`Mark ${d.mark}`);
  if (d.stun) p.push('Stun');
  if (d.leech) p.push(`Heal self ${d.leech}`);
  if (d.block) p.push(`Block ${d.block}`);
  if (d.blockAll) p.push(`Party block ${d.blockAll}`);
  if (d.heal) p.push(`Heal ${d.heal}`);
  if (d.healAll) p.push(`Heal party ${d.healAll}`);
  if (d.calm) p.push(`−${d.calm} stress`);
  if (d.calmAll) p.push(`Party −${d.calmAll} stress`);
  if (d.buff) p.push(`+${d.buff} Str`);
  if (d.draw) p.push(`Draw ${d.draw}`);
  if (d.energy) p.push(`+${d.energy}⚡`);
  if (d.move) p.push(d.move < 0 ? 'Move forward' : 'Move back');
  if (d.selfStress) p.push(`+${d.selfStress} stress to self`);
  if (d.exhaust) p.push('Exhaust');
  return p.join('. ') + '.';
}
function cardHTML(card, off = false, sel = false, price = null) {
  const d = def(card), cost = cardCost(card);
  const o = heroBy(card.o);
  const targetText = ({ enemy: `target R${ranksTxt(d.tr)}`, front: 'front 2 foes', all: 'all foes', ally: 'any ally', self: 'self', none: 'no target' })[d.t] || 'no target';
  const rangeText = `usable R${ranksTxt(d.r)} · ${targetText}`;
  return `<div class="ccard ${d.dmg || d.bleed ? 'atk' : 'skl'}${off ? ' off' : ''}${sel ? ' sel' : ''}${card.u ? ' up' : ''}" role="button" tabindex="${off ? '-1' : '0'}" aria-disabled="${off}" aria-label="${d.n}, cost ${cost}. ${desc(d)} ${rangeText}. Owner: ${o ? o.name : 'unknown'}.">
    <div class="cost">${cost}</div><div class="cn">${d.n}</div>
    <div class="co">${o ? o.face + ' ' + o.name + (o.dead ? ' ✝' : '') : ''}</div>
    <div class="ct">${desc(d)}</div><div class="cr">${rangeText}</div>${price != null ? `<div class="price">💰${price}</div>` : ''}</div>`;
}
function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
function relicBar() { return relics.map((r) => `<span class="relic" title="${RELICS[r][1]}: ${RELICS[r][2]}">${RELICS[r][0]}</span>`).join(''); }
function availableRelic() { const opts = Object.keys(RELICS).filter((k) => !has(k)); return opts.length ? pick(opts) : null; }
function grantRelic() { const r = availableRelic(); if (r) relics.push(r); else gold += 60; playSynth('pickup'); return r; }
function relicText(r) { return r ? `${RELICS[r][0]} <b>${RELICS[r][1]}</b> — ${RELICS[r][2]}` : 'No relics left, so you pocket 60 gold instead.'; }
function rewardCard() {
  const h = pick(liveHeroes());
  return { k: pick(POOLS[h.arch].pool), o: h.name, u: act > 1 && Math.random() < 0.2 * act };
}

// ---------- Save ----------
function saveRun(stage = currentStage) {
  if (!party.length || ['title', 'gameover', 'win'].includes(stage)) return;
  const data = { version: 3, stage, party, deck, relics, gold, act, ngPlus, runStats, map, pos: pos ? { r: pos.r, i: pos.i } : null, campUses, pendingEvent, pendingReward, shopStock, battle: stage === 'battle' ? B : null };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { console.warn('Could not save run:', e); }
}
function validSavedCard(card, owners) {
  return Boolean(card && typeof card === 'object' && CARDS[card.k] && owners.has(card.o) && typeof card.u === 'boolean');
}
const ELITE_NAMES = new Set(ELITES.map(([name]) => name));
const COMMON_FOE_NAMES = new Set(FOES.map(([name]) => name));
function validSavedEliteFoe(foe) {
  return Boolean(foe && typeof foe === 'object' && (ELITE_NAMES.has(foe.name) || COMMON_FOE_NAMES.has(foe.name))
    && Number.isFinite(foe.hp) && Number.isFinite(foe.maxHp) && Array.isArray(foe.moves)
    && foe.moves.every((move) => move && typeof move.type === 'string' && Number.isFinite(move.v) && (move.r == null || Array.isArray(move.r))));
}
function validSavedRun(s) {
  const stages = ['map', 'battle', 'reward', 'camp', 'shop', 'event'];
  if (!s || s.version !== 3 || !stages.includes(s.stage)) return false;
  if (!Array.isArray(s.party) || s.party.length !== 4 || !Array.isArray(s.deck) || !Array.isArray(s.relics)) return false;
  const names = s.party.map((h) => h?.name);
  const owners = new Set(names);
  if (owners.size !== 4 || names.some((name) => !ROSTER.some((h) => h.name === name))) return false;
  if (s.party.some((h) => {
    const base = ROSTER.find((hero) => hero.name === h.name);
    return !Number.isFinite(h.hp) || !Number.isFinite(h.stress) || typeof h.dead !== 'boolean'
      || h.passive != null && h.passive.id !== base.passive.id
      || h.passiveBattle != null && typeof h.passiveBattle !== 'boolean'
      || h.passiveTurn != null && !Number.isFinite(h.passiveTurn);
  })) return false;
  if (!s.deck.every((card) => validSavedCard(card, owners))) return false;
  if (!s.relics.every((id) => Object.hasOwn(RELICS, id))) return false;
  if (![s.gold, s.act, s.ngPlus, s.campUses].every(Number.isFinite) || s.act < 1 || s.act > 3 || s.ngPlus < 0 || s.ngPlus > 3) return false;
  if (s.runStats != null && !validRunStats(s.runStats)) return false;
  if (!Array.isArray(s.map) || s.map.length !== ROWS || s.map.some((row, r) => !Array.isArray(row) || !row.length || row.some((n, i) => n.r !== r || n.i !== i || !Object.hasOwn(ICON, n.type) || !Array.isArray(n.next) || n.next.some((j) => !Number.isInteger(j) || j < 0 || j >= (s.map[r + 1]?.length ?? 1))))) return false;
  if (s.pos && (!Number.isInteger(s.pos.r) || !Number.isInteger(s.pos.i) || !s.map[s.pos.r]?.[s.pos.i])) return false;
  if (s.stage === 'battle' && (!s.battle || !Array.isArray(s.battle.foes) || !Array.isArray(s.battle.hand) || !Array.isArray(s.battle.draw) || !Array.isArray(s.battle.disc))) return false;
  if (s.stage === 'reward' && (!s.pendingReward || !Array.isArray(s.pendingReward.cards)
    || s.pendingReward.bountyGold != null && (!Number.isFinite(s.pendingReward.bountyGold) || s.pendingReward.bountyGold < 0))) return false;
  if (s.stage === 'shop' && (!s.shopStock || !Array.isArray(s.shopStock.cards))) return false;
  if (s.stage === 'event' && (!s.pendingEvent || typeof s.pendingEvent.head !== 'string' || typeof s.pendingEvent.text !== 'string')) return false;
  if (s.stage === 'event' && s.pendingEvent.kind === 'eliteBargain') {
    const foes = s.pendingEvent.foes;
    if (!Array.isArray(foes) || foes.length < 2 || foes.length > 3 || !ELITE_NAMES.has(foes[0]?.name)
      || !foes.every(validSavedEliteFoe) || foes.slice(1).some((foe) => !COMMON_FOE_NAMES.has(foe.name))) return false;
  }
  return true;
}
function readSavedRun() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!s) return null;
    if (validSavedRun(s)) return s;
    clearSave();
    return null;
  } catch { clearSave(); return null; }
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch {} }
function resumeRun(s) {
  runSession++;
  setPaused(false);
  const clamp = (value, low, high) => Math.max(low, Math.min(high, Number.isFinite(value) ? value : low));
  party = s.party.map((saved) => {
    const base = ROSTER.find((h) => h.name === saved.name);
    return { ...base, maxHp: base.hp, hp: clamp(saved.hp, 0, base.hp), stress: clamp(saved.stress, 0, 200),
      passive: { ...base.passive }, passiveBattle: Boolean(saved.passiveBattle), passiveTurn: clamp(saved.passiveTurn, 0, 999999),
      aff: AFFLICT.includes(saved.aff) ? saved.aff : null, virt: VIRTUES.includes(saved.virt) ? saved.virt : null,
      door: Boolean(saved.door), dead: Boolean(saved.dead), block: clamp(saved.block, 0, 999), str: clamp(saved.str, 0, 99),
      bleed: clamp(saved.bleed, 0, 99), stun: Boolean(saved.stun), sulk: Boolean(saved.sulk) };
  });
  deck = s.deck.map((card) => ({ k: card.k, o: card.o, u: card.u }));
  relics = [...new Set(s.relics)];
  gold = Math.max(0, Math.floor(s.gold)); act = s.act; ngPlus = s.ngPlus;
  runStats = normalizeRunStats(s.runStats);
  runConfig = { names: party.map((hero) => hero.name), difficulty: ngPlus };
  campUses = Math.max(0, Math.floor(s.campUses));
  pendingEvent = s.pendingEvent; pendingReward = s.pendingReward; shopStock = s.shopStock;
  map = s.map.map((row, r) => row.map((node, i) => ({ r, i, type: node.type, x: node.x, next: [...node.next], done: Boolean(node.done) })));
  pos = s.pos ? map[s.pos.r][s.pos.i] : null;
  if (s.stage === 'battle' && s.battle) {
    B = s.battle; B.phase = B.phase || 'player'; B.sel = null; currentStage = 'battle';
    setBg('crypt-bg');
    if (B.phase === 'victory' || !aliveFoes().length) victory();
    else if (!liveHeroes().length) gameOver();
    else if (B.phase === 'enemy') enemyTurn();
    else { B.busy = false; renderBattle(); }
  } else if (s.stage === 'reward' && pendingReward) showReward();
  else if (s.stage === 'camp') camp(false);
  else if (s.stage === 'shop' && shopStock) shop(shopStock);
  else if (s.stage === 'event' && pendingEvent) {
    if (pendingEvent.kind === 'actclear') actClear();
    else if (pendingEvent.kind === 'mystery') mystery(pendingEvent.index);
    else if (pendingEvent.kind === 'eliteBargain') eliteBargain(pendingEvent.foes);
    else event(pendingEvent.head, pendingEvent.text);
  } else showMap();
}
function beginRun(names, difficulty = ngPlus) {
  const chosen = Array.isArray(names) ? [...names] : [];
  if (chosen.length !== 4 || new Set(chosen).size !== 4 || chosen.some((name) => !ROSTER.some((hero) => hero.name === name))) return;
  ngPlus = Math.max(0, Math.min(3, Number.isFinite(difficulty) ? Math.floor(difficulty) : 0));
  runSession++;
  setPaused(false);
  root.querySelector('.pause-menu')?.remove();
  pauseReturnFocus = null;
  clearSave();
  B = null;
  party = chosen.map((name) => makeHero(ROSTER.find((hero) => hero.name === name)));
  deck = party.flatMap((hero) => POOLS[hero.arch].start.map((k) => ({ k, o: hero.name, u: false })));
  relics = ['lantern'];
  gold = 0; act = 1; pendingReward = null; shopStock = null; pendingEvent = null; campUses = 2;
  runStats = freshRunStats();
  runConfig = { names: chosen, difficulty: ngPlus };
  try { Promise.resolve(window.screen?.orientation?.lock?.('landscape')).catch(() => {}); } catch {}
  window.ProgressLogger?.logProgress('run_start', { ngPlus, party: chosen });
  map = genMap(); pos = null; showMap();
}
function restartRun() {
  beginRun(runConfig.names, runConfig.difficulty);
}

// ---------- Screens ----------
function setBg(name) { root.style.backgroundImage = `url(assets/${name}.webp)`; }
function screen(html) {
  root.innerHTML = `<div class="screen dim">${html}</div>`;
  const view = root.firstChild;
  addAudioControl(view);
  addGuideControl(view);
  if (currentStage !== 'title' && !['win', 'gameover'].includes(currentStage)) addPauseControl(view);
  return view;
}
function openFieldGuide(trigger) {
  if (root.querySelector('.field-guide')) return;
  guideReturnFocus = trigger;
  const dialog = el(`<div class="overlay field-guide" role="dialog" aria-modal="true" aria-labelledby="field-guide-title">
    <h2 id="field-guide-title">📖 Field Guide</h2>
    <section><h3>Choose your route</h3><p>Follow the glowing map lines through three haunted acts. Fights earn gold and card rewards, with optional speed bounties for extra gold; elites offer risky bargains; camps heal, calm, upgrade, or revive; shops and mysteries trade safety for opportunity. Defeat each act’s boss to descend.</p></section>
    <section><h3>Ranks, cards &amp; turns</h3><p>Formation matters: every card lists the ranks its owner can use it from, and attack cards show which enemy ranks they can reach. Select a card, then a highlighted target. Each turn gives 3 energy and 5 cards; unused cards are discarded at turn end. Battle swaps cost 1 energy; formation is free between rooms. Bosses change tactics once at half health—the opening log warns you what is coming.</p></section>
    <section><h3>Keep the party together</h3><p>At 0 HP, a hero is at Death’s Door; another hit can kill them. Stress can cause afflictions at 100, and at 200 causes a heart attack—or death if they were already at Death’s Door. Camps can revive fallen heroes.</p></section>
    <section><h3>Controls &amp; saving</h3><p>Mouse or touch: choose nodes, cards, targets, and actions. Keyboard: 1–9 play cards, E ends your turn, P or the Pause button opens the pause menu, Escape closes overlays or cancels targeting, and M toggles sound. Your run and expedition stats save automatically.</p></section>
    <button type="button" class="big guide-close">Close guide</button>
  </div>`);
  const dismiss = () => {
    dialog.remove();
    const target = guideReturnFocus;
    guideReturnFocus = null;
    target?.focus();
  };
  dialog.querySelector('.guide-close').onclick = dismiss;
  root.appendChild(dialog);
  dialog.querySelector('.guide-close').focus();
}
function addGuideControl(host = root, inline = false) {
  const button = el(`<button type="button" class="guide-toggle${inline ? ' guide-inline' : ''}" aria-label="Open field guide" title="Gameplay rules and controls">📖 Guide</button>`);
  button.onclick = () => openFieldGuide(button);
  host.appendChild(button);
}
function addPauseControl(host = root) {
  const button = el('<button type="button" class="pause-toggle" aria-label="Pause game" title="Pause game (P)">Ⅱ Pause</button>');
  button.onclick = () => openPauseMenu(button);
  host.appendChild(button);
}
function closePauseMenu() {
  const menu = root.querySelector('.pause-menu');
  if (!menu) return;
  menu.remove();
  setPaused(false);
  const target = pauseReturnFocus;
  pauseReturnFocus = null;
  target?.focus();
}
function openPauseMenu(trigger) {
  if (isPaused) return;
  if (currentStage === 'title' || ['win', 'gameover'].includes(currentStage) || root.querySelector('.overlay')) return;
  pauseReturnFocus = trigger;
  setPaused(true);
  saveRun(currentStage);
  const menu = el(`<div class="overlay pause-menu" role="dialog" aria-modal="true" aria-labelledby="pause-title">
    <h2 id="pause-title">⏸ Expedition paused</h2><p class="story">Your progress is saved automatically.</p>
    <div class="pause-actions"><button type="button" class="big" data-resume>▶ Resume</button><button type="button" class="big" data-restart>↻ Restart this expedition</button><button type="button" class="big" data-title>⌂ Return to title</button></div>
  </div>`);
  menu.querySelector('[data-resume]').onclick = closePauseMenu;
  menu.querySelector('[data-restart]').onclick = () => { closePauseMenu(); restartRun(); };
  menu.querySelector('[data-title]').onclick = () => { closePauseMenu(); title(); };
  root.appendChild(menu);
  menu.querySelector('[data-resume]').focus();
}
function partyBar(clickable = false) {
  return `<div class="row partybar">${party.map((h, i) => `<span class="party-status ${h.dead ? 'fallen' : ''} ${clickable && !h.dead ? 'movable' : ''}" data-i="${i}">${h.dead ? '' : `<b>R${heroRank(h)}</b> `}${h.face} ${h.name} ${h.dead ? '✝' : `❤️${Math.ceil(h.hp)}/${h.maxHp}`} 😱${h.stress}${h.aff ? ' [' + h.aff + ']' : ''}${h.virt ? ' [' + h.virt + ']' : ''}${h.door ? ' ☠' : ''}</span>`).join('')}</div>
  <div class="row small">💰 ${gold} · 🃏 ${deck.length} cards · NG+${ngPlus} · ${relicBar()}</div>`;
}
function cardPicker(title, cards, onPick, closeLabel = 'Close') {
  const ov = el(`<div class="overlay"><h2>${title}</h2><div class="grid"></div><button>${closeLabel}</button></div>`);
  cards.forEach((c) => {
    const e = el(cardHTML(c));
    if (onPick) {
      const choose = () => { ov.remove(); onPick(c); };
      e.onclick = choose;
      e.onkeydown = (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(); } };
    } else {
      e.removeAttribute('role'); e.removeAttribute('tabindex'); e.removeAttribute('aria-disabled');
    }
    ov.querySelector('.grid').appendChild(e);
  });
  ov.querySelector('button').onclick = () => ov.remove();
  root.appendChild(ov);
}

function title() {
  if (currentStage !== 'title') { runSession++; setPaused(false); pauseReturnFocus = null; }
  currentStage = 'title';
  setBg('crypt-bg');
  selectedHeroes = [...RECOMMENDED_PARTY];
  const saved = readSavedRun();
  const difficultyLabel = () => ngPlus === 0 ? 'Optional difficulty · Standard (recommended)' : `Optional difficulty · NG+${ngPlus} (+${ngPlus * 15}% foes)`;
  const e = screen(`<h1>Spooky Path</h1>
    <p class="tag-line">A balanced party is ready. Start now, or customize your four heroes before descending through three haunted acts.</p>
    ${saved ? `<button id="resume-run" class="big resume-run">▶ Continue saved run · Act ${saved.act} · NG+${saved.ngPlus}</button>` : ''}
    <button id="quick-start" class="big quick-start">▶ Start with recommended party · ${ngPlus === 0 ? 'Standard' : `NG+${ngPlus}`}</button>
    <p class="small recommended-note">Sir Dent · Grub the Thug · Nurse Ratchet · Lil Boomer — roles, healing, and magic covered.</p>
    <details class="custom-party">
      <summary>Customize party (optional) · choose any 4 heroes</summary>
      <section class="setup-panel" aria-labelledby="setup-title">
        <h2 id="setup-title">Choose 4 heroes</h2>
        <p id="selection-help" class="small">Pick order sets formation: your first hero stands in rank 1 (front). The recommended party is preselected; swap anyone you like.</p>
        <div id="roster"></div>
        <div class="selection-footer"><span id="pick-count" role="status" aria-live="polite">4 of 4 selected</span><button id="start-run" class="big">Begin expedition with this party</button></div>
      </section>
    </details>
    <details class="difficulty-settings">
      <summary id="difficulty-summary">${difficultyLabel()}</summary>
      <p class="small">Standard is recommended for a first run. Higher NG+ levels strengthen enemies.</p>
      <div class="row" id="difficulty" role="group" aria-label="Choose difficulty"></div>
    </details>
    <p class="small controls-brief">Choose a glowing map node · In battle: play a card, then a highlighted target · 1–9 cards · E end turn · P pause · M sound</p>`);
  const diff = e.querySelector('#difficulty');
  const difficultySummary = e.querySelector('#difficulty-summary');
  const quickStart = e.querySelector('#quick-start');
  for (let lv = 0; lv <= 3; lv++) {
    const b = el(`<button type="button" aria-pressed="${lv === ngPlus}">NG+${lv}${lv ? ` · +${lv * 15}% foes` : ' · Standard'}</button>`);
    b.classList.toggle('selected', lv === ngPlus);
    b.onclick = () => {
      ngPlus = lv;
      diff.querySelectorAll('button').forEach((x, i) => { x.classList.toggle('selected', i === lv); x.setAttribute('aria-pressed', String(i === lv)); });
      difficultySummary.textContent = difficultyLabel();
      quickStart.textContent = `▶ Start with recommended party · ${ngPlus === 0 ? 'Standard' : `NG+${ngPlus}`}`;
    };
    diff.appendChild(b);
  }
  const roster = e.querySelector('#roster');
  const refresh = () => {
    roster.querySelectorAll('.hero-card').forEach((c) => {
      const idx = selectedHeroes.indexOf(c.dataset.name);
      c.classList.toggle('selected', idx >= 0);
      c.querySelector('.slot').textContent = idx >= 0 ? `Rank ${idx + 1}` : '';
    });
    const remaining = 4 - selectedHeroes.length;
    e.querySelector('#pick-count').textContent = `${selectedHeroes.length} of 4 selected`;
    const startButton = e.querySelector('#start-run');
    startButton.disabled = remaining !== 0;
    startButton.textContent = remaining ? `Choose ${remaining} more hero${remaining === 1 ? '' : 'es'}` : 'Begin expedition';
  };
  GROUPS.forEach((g) => {
    const sec = el(`<section class="roster-group"><h3>${g.name}</h3><div class="row"></div></section>`);
    g.heroes.forEach((h) => {
      const c = el(`<button class="hero-card" data-name="${h.name}"><b>${h.face} ${h.name}</b><small>${POOLS[h.arch].label} · ${h.hp} HP</small><small class="passive-copy"><b>✦ ${h.passive.name}</b> · ${h.passive.text}</small><small class="slot"></small></button>`);
      c.onclick = () => {
        if (selectedHeroes.includes(h.name)) selectedHeroes = selectedHeroes.filter((n) => n !== h.name);
        else if (selectedHeroes.length < 4) selectedHeroes.push(h.name);
        refresh();
      };
      sec.querySelector('.row').appendChild(c);
    });
    roster.appendChild(sec);
  });
  refresh();
  quickStart.onclick = () => beginRun(RECOMMENDED_PARTY, ngPlus);
  e.querySelector('#start-run').onclick = () => beginRun(selectedHeroes, ngPlus);
  e.querySelector('#resume-run')?.addEventListener('click', () => resumeRun(saved));
}

// ---------- Map ----------
const ROWS = 9;
function genMap() {
  const rows = [];
  for (let r = 0; r < ROWS; r++) {
    const n = r === ROWS - 1 ? 1 : 3 + rand(2);
    const row = [];
    for (let i = 0; i < n; i++) {
      let type;
      if (r === ROWS - 1) type = 'boss';
      else if (r === 0) type = 'fight';
      else if (r === ROWS - 2) type = 'camp';
      else if (r === 4 && i === 0) type = 'treasure';
      else type = pick(['fight', 'fight', 'fight', 'elite', 'mystery', 'mystery', 'shop', 'camp']);
      if (r < 2 && type === 'elite') type = 'fight';
      row.push({ r, i, type, x: (i + 1) / (n + 1), next: [], done: false });
    }
    rows.push(row);
  }
  for (let r = 0; r < ROWS - 1; r++) {
    const cur = rows[r], nxt = rows[r + 1];
    cur.forEach((node) => {
      const c = Math.max(0, Math.min(nxt.length - 1, Math.round(node.x * (nxt.length + 1)) - 1));
      node.next.push(c);
      if (rand(2) && c + 1 < nxt.length) node.next.push(c + 1);
      else if (c > 0 && rand(2)) node.next.push(c - 1);
    });
    nxt.forEach((_, j) => { if (!cur.some((c) => c.next.includes(j))) pick(cur).next.push(j); });
  }
  return rows;
}
const ICON = { fight: '⚔️', elite: '😈', mystery: '❓', treasure: '💎', camp: '🔥', boss: '☠️', shop: '🛒' };

function showMap() {
  currentStage = 'map';
  B = null;
  setBg('map-bg');
  root.innerHTML = '';
  const W = root.clientWidth || window.innerWidth, Hh = root.clientHeight || window.innerHeight;
  const portraitPhone = Hh > W && W <= 760;
  const headEl = root.querySelector('.maphead');
  const top = portraitPhone && headEl ? headEl.getBoundingClientRect().height + 36 : Math.max(165, Hh * 0.29);
  const span = Math.max(200, Hh - top - (portraitPhone ? 48 : 24));
  const posOf = (n) => [n.x * W, top + span - (n.r / (ROWS - 1)) * span];
  let lines = '';
  map.forEach((row) => row.forEach((n) => n.next.forEach((j) => {
    const [x1, y1] = posOf(n), [x2, y2] = posOf(map[n.r + 1][j]);
    lines += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  })));
  const level = pos ? Math.min(ROWS, pos.r + 2) : 1;
  const actSteps = Array.from({ length: 3 }, (_, i) => {
    const number = i + 1, state = number < act ? 'cleared' : number === act ? 'current' : 'locked';
    return `<span class="act-step ${state}" aria-label="Act ${number}: ${state}">${number < act ? '✓' : number} <small>Act ${number}</small></span>`;
  }).join('');
  root.innerHTML = `<svg aria-hidden="true" width="${W}" height="${Hh}" style="position:absolute">${lines}</svg>
    <div class="maphead"><div class="campaign-progress" aria-label="Campaign progress">${actSteps}</div><h2>Act ${act} · Level ${level}/9 — pick your doom</h2><p class="map-prompt">Choose a glowing route. Every act ends with a boss.</p>${partyBar()}
    <div class="row small"><button id="deck-btn">🃏 View deck</button><button id="formation-btn">↔ Arrange party</button><span>⚔️ fight · 😈 elite · ❓ mystery · 💎 relic · 🛒 shop · 🔥 camp · ☠️ boss</span></div></div>`;
  addAudioControl();
  addGuideControl();
  addPauseControl();
  const open = pos ? pos.next.map((j) => map[pos.r + 1][j]) : map[0];
  map.forEach((row) => row.forEach((n) => {
    const isOpen = open.includes(n);
    const d = el(`<div class="node${n.done ? ' done' : ''}${isOpen ? ' open' : ''} ${n.type}" role="button" tabindex="${isOpen ? '0' : '-1'}" aria-label="${isOpen ? 'Choose ' : ''}${n.type} route${isOpen ? '' : ', locked'}">${ICON[n.type]}</div>`);
    const [x, y] = posOf(n);
    d.style.left = x + 'px'; d.style.top = y + 'px'; d.title = n.type;
    if (isOpen) {
      d.onclick = () => enterNode(n);
      d.onkeydown = (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); enterNode(n); } };
    }
    root.appendChild(d);
  }));
  root.querySelector('#deck-btn').onclick = () => cardPicker(`Your deck (${deck.length})`, deck, null);
  root.querySelector('#formation-btn').onclick = () => formationPicker(false);
  saveRun('map');
}

function enterNode(n) {
  if (isPaused) return;
  n.done = true;
  runStats.rooms++;
  pos = n;
  const s = 1 + (act - 1) * 0.5 + n.r * 0.04;
  if (n.type === 'fight') {
    const count = act === 1 && n.r === 0 ? 2 : Math.min(4, 2 + rand(2) + (act > 1 ? 1 : 0));
    startBattle(Array.from({ length: count }, () => makeFoe(pick(FOES), s, 'fight')), 'fight');
  } else if (n.type === 'elite') {
    const foes = [makeFoe(pick(ELITES), s, 'elite'), makeFoe(pick(FOES), s, 'fight')];
    if (act === 3) foes.push(makeFoe(pick(FOES), s, 'fight'));
    eliteBargain(foes);
  } else if (n.type === 'boss') {
    startBattle([makeFoe(BOSSES[act - 1], 1, 'boss'), makeFoe(pick(FOES), s, 'fight'), makeFoe(pick(FOES), s, 'fight')], 'boss');
  } else if (n.type === 'treasure') {
    const g = 25 + rand(30);
    gold += g;
    event('💎 Treasure!', `A coffin full of loot. +${g} gold.<br>${relicText(grantRelic())}`);
  } else if (n.type === 'camp') camp();
  else if (n.type === 'shop') shop();
  else mystery();
}

function eliteBargain(foes) {
  const encounter = foes;
  currentStage = 'event';
  pendingEvent = { kind: 'eliteBargain', head: `😈 ${encounter[0].name} demands a toll`, text: 'The sign offers three ways to make the coming fight worse for everyone. Pick a bargain—or tell it to mind its business.', foes: encounter };
  saveRun('event');
  setBg('crypt-bg');
  const lineup = encounter.map((foe) => `<div class="bargain-foe">${foe.img ? `<img src="assets/${foe.file}.webp" alt="" draggable="false" style="filter:${foe.filt || 'none'}">` : `<span class="bargain-face" aria-hidden="true">${foe.face}</span>`}<b>${foe.name}</b></div>`).join('');
  const e = screen(`<h2>${pendingEvent.head}</h2><p class="story">${pendingEvent.text}</p><div class="bargain-preview" role="group" aria-label="Upcoming elite encounter">${lineup}</div>${partyBar()}<div class="bargain-list"></div>`);
  const offer = (name, detail, bargain) => {
    const button = el('<button type="button" class="big bargain-choice"><b></b><small></small></button>');
    button.querySelector('b').textContent = name;
    button.querySelector('small').textContent = detail;
    button.onclick = () => {
      pendingEvent = null;
      if (bargain.stress) liveHeroes().forEach((h) => addStress(h, bargain.stress));
      if (!liveHeroes().length) return gameOver();
      startBattle(encounter, 'elite', bargain);
    };
    e.querySelector('.bargain-list').appendChild(button);
  };
  offer('Panic Pact', '+6 stress to every hero · +1 energy on turn one', { name: 'Panic Pact', stress: 6, openingEnergy: 1 });
  offer('Grave Insurance', '+4 stress to every hero · +6 starting Block each', { name: 'Grave Insurance', stress: 4, openingBlock: 6 });
  offer('Blood Oath', '+10 stress to every hero · +2 Strength each for this battle', { name: 'Blood Oath', stress: 10, strength: 2 });
  offer('Fight fair (for once)', 'No extra stress, no extra help.', { name: 'No bargain' });
}

function event(head, text, choices = [['Onward', () => {}]], kind = null, index = null) {
  currentStage = 'event';
  pendingEvent = { head, text, kind, index };
  saveRun('event');
  setBg('crypt-bg');
  const e = screen(`<h2>${head}</h2><p class="story">${text}</p>${partyBar()}<div class="row choices"></div>`);
  choices.forEach(([label, fn]) => {
    const b = el(`<button class="big"></button>`);
    b.textContent = label;
    b.onclick = () => {
      const res = fn();
      if (!liveHeroes().length) return gameOver();
      pendingEvent = null;
      if (res) event(head, res); else showMap();
    };
    e.querySelector('.choices').appendChild(b);
  });
}

function mystery(index = null) {
  const anyone = () => pick(liveHeroes());
  const events = [
    ['A Talking Skull', 'A skull offers "life advice" for 25 gold.', [
      ['Pay (−25💰)', () => { if (gold < 25) return 'You can\'t afford wisdom. The skull laughs at you. +5 stress to all.' + liveHeroes().map((h) => addStress(h, 5)).join(''); gold -= 25; liveHeroes().forEach((h) => addStress(h, -25)); return 'The advice: "Hydrate." Surprisingly effective. Party stress −25.'; }],
      ['Punch it', () => { const h = anyone(); h.hp = Math.max(1, h.hp - 6); addStress(h, 15); if (rand(2)) return `${h.name} punches it. Something falls out!<br>${relicText(grantRelic())}`; return `The skull bites ${h.name}. −6 HP, +15 stress.`; }]]],
    ['Mysterious Soup', 'A cauldron of soup. Something winks at you from inside.', [
      ['Eat it', () => { if (rand(2)) { liveHeroes().forEach((h) => healHero(h, 12)); return 'Delicious! Everyone heals 12.'; } liveHeroes().forEach((h) => addStress(h, 18)); return 'The soup winks back from your stomach. +18 stress to all.'; }],
      ['Leave it', () => 'The soup looks disappointed.']]],
    ['Cursed Mirror', 'Your reflection is better looking than you.', [
      ['Smash it', () => { gold += 60; liveHeroes().forEach((h) => addStress(h, 15)); return 'Gold behind it! (+60) But 7 years bad luck. +15 stress to all.'; }],
      ['Compliment it', () => { const h = anyone(); addStress(h, -40); return `${h.name} feels seen. −40 stress.`; }]]],
    ['Bone Altar', 'An altar demands a blood offering. It has a tip jar.', [
      ['Offer blood (front hero −10 HP)', () => { const h = liveHeroes()[0]; h.hp = Math.max(1, h.hp - 10); return `${h.name} bleeds on the altar. Ew.<br>${relicText(grantRelic())}`; }],
      ['Walk away', () => 'The altar sighs passive-aggressively.']]],
    ['Dead Adventurer', 'A skeleton clutches a backpack and a note: "DON\'T."', [
      ['Loot it', () => { const c = { ...rewardCard(), u: true }; deck.push(c); const h = anyone(); addStress(h, 12); return `You found ${def(c).n} for ${c.o}! ${h.name} can't stop thinking about the note. +12 stress.`; }],
      ['Respect the note', () => { liveHeroes().forEach((h) => addStress(h, -8)); return 'A rare act of wisdom. Party stress −8.'; }]]],
    ['Haunted Library', 'Books whisper forbidden techniques. Some whisper recipes.', [
      ['Study (upgrade 2 random cards)', () => { shuffle(deck.filter((c) => !c.u)).slice(0, 2).forEach((c) => { c.u = true; }); const h = anyone(); addStress(h, 20); return `Two cards upgraded! ${h.name} read something they shouldn't have. +20 stress.`; }],
      ['Read the recipes', () => { liveHeroes().forEach((h) => healHero(h, 6)); return 'Grandma\'s Ghoul Goulash. Everyone heals 6.'; }]]],
  ];
  const chosen = index == null ? rand(events.length) : index;
  const [head, text, ch] = events[chosen];
  event('❓ ' + head, text, ch, 'mystery', chosen);
}

function camp(fresh = true) {
  if (fresh) campUses = 2 + (has('pillow') ? 1 : 0) - (ngPlus >= 2 ? 1 : 0);
  currentStage = 'camp';
  setBg('crypt-bg');
  const render = () => {
    const living = liveHeroes(), fallen = party.filter((h) => h.dead);
    const e = screen(`<h2>🔥 Campsite</h2><p>Activities left: <b>${campUses}</b></p>${partyBar()}<div class="row choices"></div><br><button id="go" class="big">Break camp</button>`);
    const row = e.querySelector('.choices');
    const opt = (label, fn, ok = true) => {
      const b = el(`<button class="big"></button>`);
      b.textContent = label; b.disabled = campUses <= 0 || !ok;
      b.onclick = fn; row.appendChild(b);
    };
    opt('😴 Rest · party heals 30%', () => { living.forEach((h) => healHero(h, Math.round(h.maxHp * 0.3))); campUses--; render(); });
    opt('🙏 Pray · party −35 stress', () => { living.forEach((h) => addStress(h, -35)); campUses--; render(); });
    opt('⚒️ Smith · upgrade a card', () => cardPicker('Upgrade which card?', deck.filter((c) => !c.u), (c) => { c.u = true; campUses--; render(); }), deck.some((c) => !c.u));
    fallen.forEach((h) => opt(`🕯 Revive ${h.name} · 35% HP`, () => { h.dead = false; h.door = false; h.hp = Math.ceil(h.maxHp * 0.35); h.stress = Math.min(h.stress, 60); h.aff = null; campUses--; render(); }, living.length > 0));
    e.querySelector('#go').onclick = () => showMap();
    saveRun('camp');
  };
  render();
}

function shop(stock = null) {
  currentStage = 'shop';
  setBg('crypt-bg');
  shopStock = stock || {
    cards: [0, 1, 2].map(() => { const c = rewardCard(); return { card: c, price: 45 + rand(25) + (c.u ? 25 : 0), sold: false }; }),
    relic: availableRelic(), relicSold: false, removed: false, therapy: false, medic: false,
  };
  const s = shopStock;
  const render = () => {
    const e = screen(`<h2>🛒 The Bone Merchant</h2><p class="story">"Everything must go. Including you, eventually."</p>${partyBar()}<div class="row shopcards"></div><div class="row choices"></div><button id="leave" class="big">Leave</button>`);
    s.cards.forEach((it) => {
      const c = el(cardHTML(it.card, it.sold || gold < it.price, false, it.sold ? 'SOLD' : it.price));
      if (!it.sold && gold >= it.price) c.onclick = () => { playSynth('pickup'); gold -= it.price; it.sold = true; deck.push(it.card); render(); };
      e.querySelector('.shopcards').appendChild(c);
    });
    const opt = (label, cost, done, fn) => {
      const b = el(`<button class="big"></button>`);
      b.textContent = `${label} · 💰${cost}`; b.disabled = done || gold < cost;
      b.onclick = () => fn(cost); e.querySelector('.choices').appendChild(b);
    };
    if (s.relic) opt(`${RELICS[s.relic][0]} ${RELICS[s.relic][1]} (${RELICS[s.relic][2]})`, 130, s.relicSold || has(s.relic), (c) => { gold -= c; relics.push(s.relic); s.relicSold = true; render(); });
    opt('✂️ Remove a card', 70, s.removed || deck.length <= 5, (c) => cardPicker('Remove which card?', deck, (card) => { gold -= c; deck.splice(deck.indexOf(card), 1); s.removed = true; render(); }));
    opt('🛋 Therapy · party −30 stress', 45, s.therapy, (c) => { gold -= c; liveHeroes().forEach((h) => addStress(h, -30)); s.therapy = true; render(); });
    opt('🩹 Medic · party heals 40%', 40, s.medic, (c) => { gold -= c; liveHeroes().forEach((h) => healHero(h, Math.round(h.maxHp * 0.4))); s.medic = true; render(); });
    e.querySelector('#leave').onclick = () => { shopStock = null; showMap(); };
    saveRun('shop');
  };
  render();
}

// ---------- Hero helpers ----------
function fx(u, txt, col, impact = false) {
  if (!B) return;
  const id = u.foe ? 'f' + B.foes.indexOf(u) : 'h' + party.indexOf(u);
  (B.fx = B.fx || []).push({ id, txt, col, impact });
}
function healHero(h, n) {
  if (h.dead) return;
  if (h.door) { h.door = false; h.hp = 0; }
  const before = h.hp;
  h.hp = Math.min(h.maxHp, Math.max(0, h.hp) + n);
  if (h.hp > before) playSynth('heal', 0.55);
  fx(h, '+' + Math.max(0, h.hp - before), '#5f5');
}
function killHero(h) {
  if (h.dead) return '';
  runStats.heroesLost++;
  playSynth('stress', 0.8);
  h.dead = true; h.door = false; h.hp = 0; h.block = 0; h.aff = null; h.virt = null;
  let m = ` 💀 ${h.name} has DIED. The party is devastated.`;
  liveHeroes().forEach((x) => { m += addStress(x, 15); });
  return m;
}
function onDeathDoor(h) {
  if (!B) return '';
  const living = liveHeroes(), rank = living.indexOf(h);
  const deacon = living.find((ally, i) => ally !== h && ally.passive?.id === 'deacon-dread' && Math.abs(i - rank) === 1 && !ally.passiveBattle);
  if (!deacon) return '';
  deacon.passiveBattle = true;
  deacon.block += 6;
  fx(deacon, '🛡+6', '#9cf');
  return ` ${deacon.name}'s Doorstop grants +6 Block!`;
}
function onHeroDamaged(h) {
  if (!B) return '';
  const living = liveHeroes(), rank = living.indexOf(h);
  if (rank < 0) return '';
  const doug = living.find((ally, i) => ally !== h && ally.passive?.id === 'big-doug' && Math.abs(i - rank) === 1 && ally.passiveTurn !== B.turn);
  if (!doug) return '';
  doug.passiveTurn = B.turn;
  doug.block += 3;
  fx(doug, '🛡+3', '#9cf');
  return ` ${doug.name} body-blocks for +3 Block!`;
}
function dealHero(h, amt) {
  if (h.dead) return '';
  const ab = Math.min(h.block, amt);
  h.block -= ab; amt -= ab;
  if (amt <= 0) { fx(h, '🛡', '#9cf'); return ` ${h.name} blocks it.`; }
  runStats.damageTaken += amt;
  if (amt >= 8 && B) B.heavyHit = true;
  playSynth('hit', amt >= 8 ? 0.75 : 0.5);
  fx(h, '-' + amt, '#f44', true);
  if (h.door) {
    if (Math.random() < 0.35 + ngPlus * 0.05) return killHero(h);
    return ` ${h.name} resists death!`;
  }
  h.hp -= amt;
  let msg = '';
  if (h.hp <= 0) { h.hp = 0; h.door = true; msg = ` ${h.name} is at DEATH'S DOOR!` + onDeathDoor(h) + addStress(h, 10); }
  return msg + onHeroDamaged(h);
}
function addStress(h, amt) {
  if (h.dead || !amt) return '';
  if (amt > 0) amt = Math.round(amt * (1 + ngPlus * 0.1));
  const before = h.stress;
  h.stress = Math.max(0, Math.min(200, h.stress + amt));
  if (h.stress !== before) {
    fx(h, (amt > 0 ? '+' : '') + (h.stress - before) + '😱', amt > 0 ? '#ddd' : '#8cf');
    if (B) playSynth(amt > 0 ? 'stress' : 'heal', 0.2);
  }
  let m = '';
  if (amt > 0 && h.stress >= 100 && !h.aff && !h.virt) {
    if (Math.random() < 0.25) {
      h.virt = pick(VIRTUES); h.stress = Math.max(0, h.stress - 40);
      m = ` ✨ ${h.name} is ${h.virt.toUpperCase()}! "Not today, nightmares!"`;
    } else {
      h.aff = pick(AFFLICT); play('stress');
      m = ` ${h.name} becomes ${h.aff.toUpperCase()}! ${pick(QUIPS)}`;
    }
  }
  if (h.stress >= 200) {
    h.stress = 170;
    if (h.door) m += killHero(h);
    else { h.hp = 0; h.door = true; m += ` ${h.name} has a HEART ATTACK!` + onDeathDoor(h); }
  }
  if (h.stress < 100) h.aff = null;
  if (h.stress < 50) h.virt = null;
  return m;
}
function moveHero(h, dir) {
  const L = liveHeroes(), i = L.indexOf(h), j = i + dir;
  if (i < 0 || j < 0 || j >= L.length) return;
  const a = party.indexOf(L[i]), b = party.indexOf(L[j]);
  [party[a], party[b]] = [party[b], party[a]];
}
function formationPicker(inBattle) {
  const living = liveHeroes();
  const overlay = el(`<div class="overlay formation-overlay"><h2>↔ Party Formation</h2>
    <p class="story">Front ranks draw most attacks. A hero's cards only work from their listed ranks.${inBattle ? ' Each swap costs 1 ⚡ energy.' : ' Rearrange freely between rooms.'}</p>
    <div class="formation-list"></div><button class="big close-formation">Done</button></div>`);
  living.forEach((h, i) => {
    const row = el(`<div class="formation-row"><span><b>R${i + 1}</b> ${h.face} ${h.name} <small>${POOLS[h.arch].label} · ❤️${Math.ceil(h.hp)}/${h.maxHp} · 😱${h.stress}</small></span>
      <div><button class="forward" aria-label="Move ${h.name} forward" ${i === 0 || inBattle && (B.busy || B.energy < 1) ? 'disabled' : ''}>↑ Front</button>
      <button class="back" aria-label="Move ${h.name} back" ${i === living.length - 1 || inBattle && (B.busy || B.energy < 1) ? 'disabled' : ''}>↓ Back</button></div></div>`);
    const swap = (dir) => {
      const lou = liveHeroes().find((ally) => ally.passive?.id === 'strongman-lou');
      const louRank = lou ? heroRank(lou) : 0;
      moveHero(h, dir);
      if (inBattle) {
        B.energy--;
        B.sel = null;
        B.log = `${h.name} swaps to rank ${heroRank(h)} (−1 ⚡).`;
        if (lou && louRank > 1 && heroRank(lou) === 1 && !lou.passiveBattle) {
          lou.passiveBattle = true;
          lou.block += 4;
          fx(lou, '🛡+4', '#9cf');
          B.log += ` ${lou.name}'s Strong Entry grants +4 Block!`;
        }
        saveRun('battle');
        renderBattle();
      } else showMap();
      formationPicker(inBattle);
    };
    row.querySelector('.forward').onclick = () => swap(-1);
    row.querySelector('.back').onclick = () => swap(1);
    overlay.querySelector('.formation-list').appendChild(row);
  });
  overlay.querySelector('.close-formation').onclick = () => overlay.remove();
  root.appendChild(overlay);
}
function pickHero(ranks) {
  const L = liveHeroes();
  const c = L.filter((_, i) => ranks.includes(i + 1));
  return pick(c.length ? c : L);
}

// ---------- Battle ----------
function startBattle(foes, kind, bargain = null) {
  runStats.battles++;
  setBg('crypt-bg');
  const bossPhase = kind === 'boss' ? BOSS_PHASES[foes.find((foe) => foe.boss)?.name] : null;
  B = { kind, bargain, bounty: { ...BOUNTIES[kind] }, foes, draw: shuffle(deck.map((c) => ({ ...c }))), hand: [], disc: [], exh: [], energy: 0, turn: 0, sel: null, busy: true, fx: [],
    log: kind === 'boss' ? `☠️ The boss emerges. Someone screams. It was you. ${bossPhase?.hint || ''}` : kind === 'elite' ? '😈 Something big and rude blocks the path.' : 'Monsters! Party stress rising...' };
  const msgs = [];
  liveHeroes().forEach((h) => {
    Object.assign(h, { block: 0, str: 0, bleed: 0, stun: false, sulk: false, passiveBattle: false, passiveTurn: 0 });
    if (bargain?.openingBlock) h.block += bargain.openingBlock;
    if (bargain?.strength) h.str += bargain.strength;
    msgs.push(addStress(h, ({ fight: 4, elite: 8, boss: 12 })[kind] + ngPlus * 2));
    if (has('teddy')) addStress(h, -8);
    if (has('lantern')) h.block += 3;
  });
  if (has('helm')) liveHeroes()[0].block += 8;
  B.log += msgs.join('');
  if (bargain?.name && bargain.name !== 'No bargain') B.log += ` ${bargain.name} exacts its toll.`;
  aliveFoes().forEach(rollIntent);
  currentStage = 'battle';
  startPlayerTurn();
}
function rollIntent(f) {
  if (f.boss) { f.intent = f.moves[f.mi % f.moves.length]; f.mi++; }
  else {
    let m = pick(f.moves);
    if (f.intent && m === f.intent && f.moves.length > 1 && m.type === 'block') m = f.moves.find((x) => x !== m);
    f.intent = m;
  }
}
function intentText(f) {
  const m = f.intent, s = f.str || 0;
  if (!m) return '';
  const eligibleRankExists = Array.isArray(m.r) && liveHeroes().some((_, i) => m.r.includes(i + 1));
  const rankTarget = m.r?.length === 4 ? 'any rank' : eligibleRankExists ? `R${ranksTxt(m.r)}` : 'random hero';
  return ({
    atk: `⚔️${m.v + s} <small>→ ${rankTarget}</small>`, aoe: `💥${m.v + s} <small>all heroes</small>`, drain: `🧛${m.v + s} <small>random hero</small>`,
    bleed: `🩸${m.v} <small>random hero</small>`, stress: `😱${m.v} <small>random hero</small>`, stressAll: `😱${m.v} <small>all heroes</small>`, block: `🛡️${m.v}`, buff: `💪+${m.v}`, buffAll: `📣+${m.v} <small>all foes</small>`,
  })[m.type] || '…';
}
function intentTitle(f) {
  const m = f.intent;
  if (!m) return 'No attack telegraphed';
  const amount = m.v + (f.str || 0);
  const eligibleRankExists = Array.isArray(m.r) && liveHeroes().some((_, i) => m.r.includes(i + 1));
  const target = m.r?.length === 4 ? 'any hero rank' : eligibleRankExists ? `rank ${ranksTxt(m.r)}` : 'a random living hero because no listed rank is occupied';
  return ({
    atk: `Attack for ${amount} damage against a hero in ${target}.`,
    aoe: `Attack all living heroes for ${amount} damage.`,
    drain: `Drain a random hero for ${amount} damage and heal.`,
    bleed: `Inflict ${m.v} Bleed on a random hero.`,
    stress: `Inflict ${m.v} stress on a random hero.`,
    stressAll: `Inflict ${m.v} stress on every living hero.`,
    block: `Gain ${m.v} Block.`,
    buff: `Gain ${m.v} Strength.`,
    buffAll: `All living foes gain ${m.v} Strength.`,
  })[m.type] || 'The foe is preparing an unknown action.';
}
function drawCards(n) {
  let drawn = 0, guard = 0;
  while (drawn < n && guard++ < 60) {
    if (!B.draw.length) { if (!B.disc.length) break; B.draw = shuffle(B.disc); B.disc = []; }
    const c = B.draw.pop();
    const o = heroBy(c.o);
    if (!o || o.dead) { B.disc.push(c); continue; }
    if (B.hand.length >= 10) { B.disc.push(c); continue; }
    B.hand.push(c); drawn++;
  }
}
function startPlayerTurn() {
  B.turn++;
  runStats.turns++;
  B.phase = 'player';
  B.enemyIndex = 0;
  const msgs = [];
  liveHeroes().forEach((h) => { if (B.turn > 1) h.block = 0; h.sulk = false; });
  for (const h of liveHeroes()) {
    if (h.dead) continue;
    if (h.bleed > 0) { msgs.push(`${h.name} bleeds.` + dealHero(h, h.bleed)); h.bleed--; }
    if (h.dead) continue;
    if (h.aff && Math.random() < 0.5) {
      const r = rand(3);
      if (r === 0) { h.sulk = true; msgs.push(`${h.name} (${h.aff}) refuses to do anything this turn.`); }
      else if (r === 1) { const v = pick(liveHeroes().filter((x) => x !== h)) || h; msgs.push(`${h.name} (${h.aff}) screams at ${v.name}.` + addStress(v, 8)); }
      else msgs.push(`${h.name} (${h.aff}) trips over their own fear.` + dealHero(h, 3));
    }
    if (h.virt) { h.block += 4; const v = pick(liveHeroes()); msgs.push(`${h.name} (${h.virt}) inspires ${v.name}.` + addStress(v, -5)); }
  }
  if (!liveHeroes().length) return gameOver();
  B.energy = 3 + (B.turn === 1 && has('candle') ? 1 : 0) + (B.turn === 1 ? (B.bargain?.openingEnergy || 0) : 0);
  drawCards(5 + (has('tome') ? 1 : 0));
  B.busy = false;
  B.sel = null;
  if (B.turn > 1) B.log = msgs.length ? msgs.join(' ') : 'Your turn. Choose wisely, or at least loudly.';
  else if (msgs.length) B.log += ' ' + msgs.join(' ');
  saveRun('battle');
  renderBattle();
}
function needsTarget(d) { return d.t === 'enemy' || d.t === 'ally'; }
function canPlay(card) {
  const d = def(card), o = heroBy(card.o);
  if (!o || o.dead || o.sulk || B.energy < cardCost(card)) return false;
  if (!d.r.includes(heroRank(o))) return false;
  if (d.t === 'enemy') return aliveFoes().some((f) => d.tr.includes(foeRank(f)));
  return true;
}
function whyNot(card) {
  const d = def(card), o = heroBy(card.o);
  if (!o || o.dead) return 'Its owner is dead.';
  if (o.sulk) return `${o.name} is sulking this turn.`;
  if (B.energy < cardCost(card)) return 'Not enough energy.';
  if (!d.r.includes(heroRank(o))) return `${o.name} must be in rank ${ranksTxt(d.r)} (now rank ${heroRank(o)}).`;
  return 'No enemy in reach.';
}
function isValidTarget(u) {
  if (B.sel == null || !B.hand[B.sel]) return false;
  const d = def(B.hand[B.sel]);
  if (d.t === 'enemy') return u.foe && u.hp > 0 && d.tr.includes(foeRank(u));
  if (d.t === 'ally') return !u.foe && !u.dead;
  return false;
}
function onCardClick(i) {
  if (!B || B.busy || isPaused) return;
  const card = B.hand[i];
  if (!card) return;
  if (!canPlay(card)) { B.log = `❌ ${def(card).n}: ${whyNot(card)}`; B.sel = null; renderBattle(); return; }
  if (needsTarget(def(card))) {
    B.sel = B.sel === i ? null : i;
    B.log = B.sel == null ? 'Target selection cancelled.' : `Choose a highlighted target for ${def(card).n}.`;
    renderBattle();
  } else playCard(i, null);
}
function onUnitClick(u) {
  if (!B || B.busy || isPaused || B.sel == null || !isValidTarget(u)) return;
  playCard(B.sel, u);
}
function foeDied(f, killer) {
  runStats.enemiesDefeated++;
  playSynth('pickup', 0.45);
  let m = ` ${f.name} dies! 🎉`;
  if (killer) m += addStress(killer, -4);
  if (has('bell')) liveHeroes().forEach((h) => addStress(h, -3));
  return m;
}
function checkBossPhase(f) {
  if (!B || !f.boss || f.phaseTwo || f.hp > f.maxHp / 2) return '';
  const phase = BOSS_PHASES[f.name];
  if (!phase) return '';
  f.phaseTwo = true;
  if (phase.effect === 'summon') {
    const intern = makeFoe(FOES[0], 1 + (act - 1) * 0.5 + 8 * 0.04, 'fight');
    intern.name = "Phil's Unpaid Intern";
    B.foes.push(intern);
    rollIntent(intern);
    return ` ⚠️ ${phase.title}! Phil summons an unpaid intern!`;
  }
  if (phase.effect === 'judgment') {
    const target = liveHeroes().reduce((most, hero) => !most || hero.stress > most.stress ? hero : most, null);
    return ` ⚠️ ${phase.title}! ${target ? `${target.name} is singled out.` + addStress(target, 16) : 'The gaze finds no one.'}`;
  }
  if (phase.effect === 'dance') {
    f.block += 18;
    f.phaseBlock = (f.phaseBlock || 0) + 18;
    f.phaseBlockTurn = B.turn;
    f.str += 3;
    fx(f, '🛡+18', '#9cf');
    fx(f, '💪+3', '#fc6');
    return ` ⚠️ ${phase.title}! The Blob gains 18 Block and 3 Strength.`;
  }
  return '';
}
function hitFoe(f, amt, o) {
  if (f.mark > 0) amt = Math.round(amt * 1.5);
  const ab = Math.min(f.block, amt);
  f.block -= ab; amt -= ab;
  if (f.phaseBlock) f.phaseBlock = Math.min(f.phaseBlock, f.block);
  fx(f, amt > 0 ? '-' + amt : '🛡', amt > 0 ? '#f44' : '#9cf', amt > 0);
  if (amt <= 0) return '';
  runStats.damageDealt += Math.min(Math.max(0, f.hp), amt);
  if (amt >= 8) B.heavyHit = true;
  playSynth('hit', amt >= 8 ? 0.75 : 0.5);
  f.hp -= amt;
  return f.hp <= 0 ? foeDied(f, o) : checkBossPhase(f);
}
async function playCard(i, target) {
  if (!B || B.busy || isPaused) return;
  B.heavyHit = false;
  const card = B.hand[i], d = def(card), o = heroBy(card.o), cost = cardCost(card);
  runStats.cardsPlayed++;
  playSynth(d.dmg ? 'card' : d.heal || d.healAll ? 'heal' : d.block || d.blockAll ? 'block' : 'card', 0.55);
  const rank = heroRank(o);
  B.energy -= cost;
  B.hand.splice(i, 1);
  B.sel = null;
  let msg = `${o.face} ${o.name} plays <b>${d.n}</b>.`;
  if (o.passive.id === 'professor-spook' && !d.dmg && !d.bleed && cost < d.c) {
    o.passiveTurn = B.turn;
    msg += ` ✨ Discount Séance saves 1 energy.`;
  }
  const foes = d.t === 'enemy' ? [target] : d.t === 'all' ? aliveFoes() : d.t === 'front' ? aliveFoes().slice(0, 2) : [];
  const activeFoes = foes.filter((f) => f.hp > 0);
  let bonus = 0;
  if (d.dmg && activeFoes.length) {
    const onceTurn = o.passiveTurn !== B.turn;
    if (o.passive.id === 'sir-dent' && rank === 1 && !o.passiveBattle) { bonus = 2; o.passiveBattle = true; }
    else if (o.passive.id === 'grub-thug' && rank === 1 && onceTurn) { bonus = 1; o.passiveTurn = B.turn; }
    else if (o.passive.id === 'lil-boomer' && activeFoes.length >= 2 && !o.passiveBattle) { bonus = 2; o.passiveBattle = true; }
    else if (o.passive.id === 'altar-boy-kevin' && rank === 4 && onceTurn) { bonus = 2; o.passiveTurn = B.turn; }
    else if (o.passive.id === 'granny-gunz' && rank === 4 && !o.passiveBattle) { bonus = 3; o.passiveBattle = true; }
    else if (o.passive.id === 'knife-juggler' && rank === 3 && onceTurn) { bonus = 2; o.passiveTurn = B.turn; }
    if (bonus) msg += ` ✨ ${o.passive.name}: +${bonus} damage!`;
    if (o.passive.id === 'madame-zara' && onceTurn && activeFoes.some((f) => f.mark > 0)) {
      B.energy++;
      o.passiveTurn = B.turn;
      msg += ` ✨ Mark-Up refunds 1 energy.`;
    }
  }
  const power = o.str + (has('whet') ? 2 : 0);
  foes.forEach((f) => {
    if (d.dmg) for (let h = 0; h < (d.hits || 1); h++) if (f.hp > 0) msg += hitFoe(f, d.dmg + power + bonus, o);
    if (f.hp > 0) {
      if (d.stun) { f.stun = true; msg += ` ${f.name} is stunned!`; }
      if (d.bleed) { f.bleed += d.bleed; fx(f, '🩸' + d.bleed, '#f66'); }
      if (d.mark) { f.mark += d.mark; fx(f, '🎯', '#fc6'); }
    }
  });
  if (d.dmg) play('hit');
  const ally = d.t === 'ally' ? target : o;
  if (d.leech) healHero(o, d.leech);
  if (d.block) { o.block += d.block; fx(o, '🛡+' + d.block, '#9cf'); }
  if (d.blockAll) liveHeroes().forEach((h) => { h.block += d.blockAll; });
  if (o.passive.id === 'brother-bonk' && rank === 1 && !o.passiveBattle && (d.block || d.blockAll)) {
    o.passiveBattle = true;
    o.block += 3;
    fx(o, '🛡+3', '#9cf');
    msg += ` ✨ Bonk Insurance adds 3 Block.`;
  }
  const healedTargets = [];
  if (d.heal) { healHero(ally, d.heal); healedTargets.push(ally); msg += ` ${ally.name} heals ${d.heal}.`; }
  if (d.healAll) liveHeroes().forEach((h) => { healHero(h, d.healAll); healedTargets.push(h); });
  if (o.passive.id === 'nurse-ratchet' && o.passiveTurn !== B.turn) {
    const patient = healedTargets.find((h) => h !== o);
    if (patient) { o.passiveTurn = B.turn; msg += ` ✨ Nurse's Orders calms ${patient.name} by 5.` + addStress(patient, -5); }
  }
  if (d.calm) msg += addStress(ally, -d.calm);
  if (d.calmAll) liveHeroes().forEach((h) => { msg += addStress(h, -d.calmAll); });
  if ((d.calm || d.calmAll) && o.passive.id === 'sister-snark' && o.passiveTurn !== B.turn) {
    o.passiveTurn = B.turn; o.block += 2; fx(o, '🛡+2', '#9cf'); msg += ` ✨ Snark Shield adds 2 Block.`;
  }
  if (d.calmAll && o.passive.id === 'honk-the-clown' && !o.passiveBattle) {
    o.passiveBattle = true;
    liveHeroes().forEach((h) => { h.block += 2; fx(h, '🛡+2', '#9cf'); });
    msg += ` ✨ Honk Shield gives the party 2 Block.`;
  }
  if (cost === 0 && o.passive.id === 'intern-steve' && o.passiveTurn !== B.turn) {
    o.passiveTurn = B.turn; o.block += 2; fx(o, '🛡+2', '#9cf'); msg += ` ✨ Unpaid Benefits: +2 Block.`;
  }
  if (d.buff) o.str += d.buff;
  if (d.selfStress) msg += addStress(o, d.selfStress);
  if (d.move) {
    const lou = liveHeroes().find((h) => h.passive?.id === 'strongman-lou');
    const louRank = lou ? heroRank(lou) : 0;
    moveHero(o, d.move);
    if (lou && louRank > 1 && heroRank(lou) === 1 && !lou.passiveBattle) {
      lou.passiveBattle = true;
      lou.block += 4;
      fx(lou, '🛡+4', '#9cf');
      msg += ` ✨ ${lou.name}'s Strong Entry grants +4 Block!`;
    }
  }
  if (d.energy) B.energy += d.energy;
  (d.exhaust ? B.exh : B.disc).push(card);
  if (d.draw) drawCards(d.draw);
  B.log = msg;
  if (!liveHeroes().length) return gameOver();
  if (!aliveFoes().length) {
    B.busy = true; B.phase = 'victory'; saveRun('battle'); renderBattle();
    const session = runSession;
    setTimeout(async () => { await waitWhilePaused(); if (session === runSession && B) victory(); }, 700);
    return;
  }
  const hitStop = Boolean(B.heavyHit) && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, session = runSession;
  B.busy = hitStop;
  saveRun('battle');
  renderBattle();
  if (hitStop) {
    await sleep(85);
    await waitWhilePaused();
    if (!B || session !== runSession || currentStage !== 'battle') return;
    B.busy = false;
    saveRun('battle');
    renderBattle();
  }
}
function endTurn() {
  if (!B || B.busy || isPaused) return;
  B.disc.push(...B.hand);
  B.hand = [];
  B.busy = true;
  B.phase = 'enemy';
  B.enemyIndex = 0;
  B.sel = null;
  saveRun('battle');
  enemyTurn();
}
function doIntent(f) {
  const m = f.intent, s = f.str;
  let msg = `${f.name} `;
  switch (m.type) {
    case 'atk': { const t = pickHero(m.r); msg += `hits ${t.name} for ${m.v + s}.` + dealHero(t, m.v + s); play('hit'); break; }
    case 'drain': { const t = pickHero(ANY); msg += `drains ${t.name}.` + dealHero(t, m.v + s); f.hp = Math.min(f.maxHp, f.hp + m.v); play('hit'); break; }
    case 'aoe': msg += 'attacks everyone!'; liveHeroes().forEach((h) => { msg += dealHero(h, m.v + s); }); play('hit'); break;
    case 'bleed': { const t = pickHero(ANY); t.bleed = (t.bleed || 0) + m.v; fx(t, '🩸' + m.v, '#f66'); msg += `makes ${t.name} bleed (${m.v}).`; break; }
    case 'stress': { const t = pickHero(ANY); msg += `${pick(CREEPY)} at ${t.name}.` + addStress(t, m.v); play('stress'); break; }
    case 'stressAll': msg += 'shrieks horribly!'; liveHeroes().forEach((h) => { msg += addStress(h, m.v); }); play('stress'); break;
    case 'block': f.block += m.v; playSynth('block', 0.45); msg += `hunkers down (🛡${m.v}).`; break;
    case 'buff': f.str += m.v; playSynth('block', 0.35); msg += `flexes ominously (+${m.v} Str).`; break;
    case 'buffAll': aliveFoes().forEach((x) => { x.str += m.v; }); playSynth('block', 0.35); msg += `rallies the horde (+${m.v} Str).`; break;
  }
  return msg;
}
async function enemyTurn() {
  if (!B) return;
  const session = runSession;
  B.busy = true; B.phase = 'enemy'; B.sel = null;
  if (!Number.isInteger(B.enemyLimit)) B.enemyLimit = B.foes.length;
  renderBattle();
  await waitWhilePaused();
  if (session !== runSession || !B) return;
  for (let i = Math.max(0, B.enemyIndex || 0); i < B.enemyLimit; i++) {
    await waitWhilePaused();
    if (session !== runSession || !B) return;
    const f = B.foes[i];
    if (f.hp <= 0 || !liveHeroes().length) { B.enemyIndex = i + 1; continue; }
    B.actId = 'f' + i;
    const preservePhaseBlock = Number.isFinite(f.phaseBlockTurn) && B.turn <= f.phaseBlockTurn;
    f.block = preservePhaseBlock ? Math.min(f.phaseBlock || 0, f.block) : 0;
    if (!preservePhaseBlock) { f.phaseBlock = 0; f.phaseBlockTurn = null; }
    let phaseMessage = '';
    if (f.bleed > 0) {
      runStats.damageDealt += Math.min(Math.max(0, f.hp), f.bleed);
      if (f.bleed >= 8) B.heavyHit = true;
      playSynth('hit', 0.4);
      f.hp -= f.bleed; fx(f, '-' + f.bleed + '🩸', '#f44', true);
      B.log = `${f.name} bleeds for ${f.bleed}.`;
      f.bleed--;
      if (f.hp <= 0) {
        B.log += foeDied(f, null);
        B.enemyIndex = i + 1; B.actId = null;
        renderBattle(); saveRun('battle');
        await sleep(500);
        continue;
      }
      phaseMessage = checkBossPhase(f);
    }
    if (!liveHeroes().length) { B.log += phaseMessage; break; }
    if (f.stun) { f.stun = false; B.log = `${f.name} is stunned and drools.`; }
    else B.log = doIntent(f);
    B.log += phaseMessage;
    if (f.mark > 0) f.mark--;
    B.enemyIndex = i + 1; B.actId = null;
    renderBattle(); saveRun('battle');
    await sleep(act === 1 && B.kind === 'fight' && B.turn <= 2 ? 460 : 650);
    if (session !== runSession || !B) return;
  }
  await waitWhilePaused();
  if (session !== runSession || !B) return;
  B.actId = null;
  B.enemyLimit = null;
  if (!liveHeroes().length) return gameOver();
  if (!aliveFoes().length) return victory();
  aliveFoes().forEach(rollIntent);
  startPlayerTurn();
}

function statusEntries(u) {
  const entries = [];
  if (u.block) entries.push({ short: `🛡${u.block}`, long: `Block ${u.block}: absorbs incoming damage.` });
  if (u.bleed) entries.push({ short: `🩸${u.bleed}`, long: `Bleeding: ${u.bleed} damage at the next damage-over-time tick.` });
  if (u.mark) entries.push({ short: `🎯${u.mark}`, long: 'Marked: attacks deal 50% more damage while the mark remains.' });
  if (u.str) entries.push({ short: `💪+${u.str}`, long: `Strength: attacks deal ${u.str} extra damage.` });
  if (u.stun) entries.push({ short: '💫 Stun', long: 'Stunned: the next action is skipped.' });
  if (u.sulk) entries.push({ short: '😤 Sulk', long: 'Sulking: this hero cannot play cards this turn.' });
  return entries;
}
function unitHTML(u, id, rank) {
  const face = u.img ? `<img src="assets/${u.file}.webp" alt="${u.name}" draggable="false" style="filter:${u.filt || 'none'}">` : u.face;
  const hp = Math.max(0, u.hp) / u.maxHp * 100;
  const statuses = statusEntries(u);
  const st = statuses.length ? statuses.map((status) => `<span class="status-chip" title="${status.long}">${status.short}</span>`).join('') : '&nbsp;';
  const statusLabel = statuses.map((status) => status.long).join(' ');
  const targetable = isValidTarget(u);
  const bossPhase = u.boss ? BOSS_PHASES[u.name] : null;
  const phaseTwo = Boolean(u.boss && u.phaseTwo);
  const defeated = u.foe && u.hp <= 0;
  const cls = ['unit', u.foe ? 'foe' : 'hero', targetable ? 'target' : '', u.door ? 'door' : '', phaseTwo ? 'phase-two' : '', defeated ? 'defeated' : '', B.actId === id ? 'active' : ''].join(' ');
  const label = `${u.foe ? 'Enemy' : 'Hero'} rank ${rank}, ${u.name}, ${Math.ceil(Math.max(0, u.hp))} of ${u.maxHp} HP${u.stress != null ? `, ${u.stress} stress` : ''}${statusLabel ? `, ${statusLabel}` : ''}${u.aff ? `, ${u.aff}` : ''}${u.virt ? `, ${u.virt}` : ''}${u.passive ? `, passive ${u.passive.name}: ${u.passive.text}` : ''}${phaseTwo ? `, phase two: ${bossPhase?.title || 'changed tactics'}` : ''}${targetable ? ', available target' : ''}`;
  return `<div class="${cls}" data-id="${id}" role="button" tabindex="${targetable ? '0' : '-1'}" aria-label="${label}">
    ${u.foe ? `<div class="intent" title="${intentTitle(u)}">${u.stun ? '💫 stunned' : intentText(u)}</div>` : `<div class="intent hero-tag">${u.door ? '☠ DEATH\'S DOOR' : u.aff ? '😵 ' + u.aff : u.virt ? '✨ ' + u.virt : ''}</div>`}
    <div class="face ${u.foe ? '' : 'flip'}">${face}</div>
    <div class="name"><span class="rk">R${rank}</span> ${u.name}</div>
    ${phaseTwo ? `<div class="boss-phase-tag">⚠️ PHASE II · ${bossPhase?.title || 'Changed tactics'}</div>` : ''}
    ${u.foe ? '' : `<div class="hero-passive" title="${u.passive.name}: ${u.passive.text}"><b>✦ ${u.passive.name}</b><span>${u.passive.text}</span><small class="passive-status ${passiveUsed(u) ? 'spent' : 'ready'}">${passiveUsed(u) ? 'SPENT' : 'READY'}</small></div>`}
    <div class="bar"><div style="width:${hp}%;background:#c22"></div><span>${Math.ceil(Math.max(0, u.hp))}/${u.maxHp}</span></div>
    ${u.foe ? '' : `<div class="bar stress"><div style="width:${Math.min(100, u.stress / 2)}%;background:${u.stress >= 100 ? '#b5f' : '#ddd'}"></div><span>😱${u.stress}</span></div>`}
    <div class="st">${st || '&nbsp;'}</div></div>`;
}
function renderBattle() {
  if (!B) return;
  root.innerHTML = `<div id="battle">
    <div id="topbar"><span>Act ${act} · ${B.kind.toUpperCase()} · Turn ${B.turn}</span><span>💰${gold} ${relicBar()}</span></div>
    <div id="log" role="status" aria-live="polite" aria-atomic="true">${B.log}</div>
    ${B.bounty ? `<div class="bounty-banner${B.turn > B.bounty.turnLimit ? ' missed' : ''}" aria-label="Optional battle bounty"><b>🎯 ${B.bounty.label}</b><span>${B.turn > B.bounty.turnLimit ? 'Deadline passed' : `Turn ${B.turn} · win by turn ${B.bounty.turnLimit}`} · +${B.bounty.reward} gold</span></div>` : ''}
    <div id="field"><div id="heroes"></div><div id="foes"></div></div>
    <div id="hud"><div id="energy"><b>${B.energy}</b><small>⚡</small></div><div id="hand"></div>
      <div id="piles"><span title="Draw pile">📚 ${B.draw.length}</span><span title="Discard">🗑 ${B.disc.length}</span><button id="battle-formation" title="Swap adjacent heroes to play their rank-based cards or dodge enemy attacks" ${B.busy || B.energy < 1 ? 'disabled' : ''}>↔ Swap · 1⚡</button><button id="end" ${B.busy ? 'disabled' : ''}>End Turn</button></div></div></div>`;
  addAudioControl();
  addGuideControl(root.querySelector('#piles'), true);
  addPauseControl();
  const L = liveHeroes();
  const heroes = root.querySelector('#heroes'), foesEl = root.querySelector('#foes');
  L.forEach((h, i) => heroes.appendChild(el(unitHTML(h, 'h' + party.indexOf(h), i + 1))));
  const visibleFoes = B.phase === 'victory' ? B.foes : aliveFoes();
  visibleFoes.forEach((f, i) => foesEl.appendChild(el(unitHTML(f, 'f' + B.foes.indexOf(f), i + 1))));
  root.querySelectorAll('.unit').forEach((node) => {
    const id = node.dataset.id;
    const u = id[0] === 'f' ? B.foes[+id.slice(1)] : party[+id.slice(1)];
    node.onclick = () => onUnitClick(u);
    node.onkeydown = (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onUnitClick(u); } };
  });
  const hand = root.querySelector('#hand');
  B.hand.forEach((c, i) => {
    const node = el(cardHTML(c, B.busy || !canPlay(c), B.sel === i));
    node.onclick = () => onCardClick(i);
    node.onkeydown = (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onCardClick(i); } };
    hand.appendChild(node);
  });
  root.querySelector('#end').onclick = endTurn;
  root.querySelector('#battle-formation').onclick = () => formationPicker(true);
  (B.fx || []).forEach(({ id, txt, col, impact }, k) => {
    const host = root.querySelector(`[data-id="${id}"]`);
    if (!host) return;
    const f = el(`<div class="float" aria-hidden="true" style="color:${col};animation-delay:${k * 0.08}s"></div>`);
    f.textContent = txt;
    host.appendChild(f);
    if (impact) {
      host.classList.add('hit-flash');
      const burst = el('<span class="particle-burst" aria-hidden="true"></span>');
      for (let i = 0; i < 6; i++) {
        const particle = el('<i class="impact-particle"></i>');
        particle.style.setProperty('--angle', `${i * 60 + rand(24)}deg`);
        particle.style.setProperty('--distance', `${18 + rand(18)}px`);
        particle.style.setProperty('--particle-color', col);
        burst.appendChild(particle);
      }
      host.appendChild(burst);
    }
  });
  if (B.heavyHit) {
    const battleView = root.querySelector('#battle');
    battleView?.classList.add('screen-shake', 'hit-stop');
    setTimeout(() => battleView?.classList.remove('hit-stop'), 90);
  }
  B.heavyHit = false;
  B.fx = [];
}

function victory() {
  if (!B) return;
  runStats.battlesWon++;
  playSynth('pickup');
  const kind = B.kind;
  party.forEach((h) => { Object.assign(h, { block: 0, str: 0, stun: false, bleed: 0, sulk: false }); if (has('flask')) healHero(h, 5); });
  let g = ({ fight: 15, elite: 40, boss: 90 })[kind] + rand(20);
  if (has('purse')) g = Math.round(g * 1.5);
  gold += g;
  const bountyGoal = B.bounty?.goal || null;
  const bountyReward = B.bounty?.reward || 0;
  const bountyGold = B.bounty && B.turn <= B.bounty.turnLimit ? bountyReward : 0;
  gold += bountyGold;
  const relic = kind !== 'fight' ? grantRelic() : undefined;
  window.ProgressLogger?.logProgress('battle_won', { kind, act, bounty: bountyGold > 0 });
  B = null;
  pendingReward = { kind, gold: g, bountyGold, bountyGoal, bountyReward, relic, cards: [rewardCard(), rewardCard(), rewardCard()] };
  showReward();
}
function showReward() {
  currentStage = 'reward';
  setBg('crypt-bg');
  const r = pendingReward;
  const bountyMessage = r.bountyGoal ? (r.bountyGold
    ? `<br>🎯 Bounty claimed: +${r.bountyGold} bonus gold!`
    : `<br>🎯 Bounty missed: ${r.bountyGoal} for +${r.bountyReward} gold.`) : '';
  const e = screen(`<h2>${r.kind === 'boss' ? '☠️ Boss defeated!' : r.kind === 'elite' ? '😈 Elite slain!' : 'Victory!'}</h2>
    <p class="story">+${r.gold} gold.${bountyMessage} ${r.relic !== undefined ? '<br>' + relicText(r.relic) : pick(QUIPS)}</p>${partyBar()}
    <h3>Add a card to your deck</h3><div class="row rewardcards"></div><button id="skip" class="big">Skip</button>`);
  r.cards.forEach((c) => { const n = el(cardHTML(c)); n.onclick = () => { playSynth('pickup'); deck.push(c); finishReward(); }; e.querySelector('.rewardcards').appendChild(n); });
  e.querySelector('#skip').onclick = finishReward;
  saveRun('reward');
}
function finishReward() {
  const kind = pendingReward?.kind;
  pendingReward = null;
  if (kind === 'boss') { if (act === 3) win(); else actClear(); }
  else showMap();
}
function actClear() {
  event(`Act ${act} cleared!`, `The boss is dead (probably). Your survivors heal fully and lose 30 stress before heading down. Act ${act + 1} awaits, and it smells worse.`, [['Descend', () => {
    act++; map = genMap(); pos = null;
    liveHeroes().forEach((h) => { h.hp = h.maxHp; h.door = false; addStress(h, -30); });
  }]], 'actclear');
}
function runSummaryHTML() {
  const items = [
    [runStats.rooms, 'Rooms explored'], [runStats.battlesWon, `Battles won / ${runStats.battles}`],
    [runStats.enemiesDefeated, 'Foes defeated'], [runStats.cardsPlayed, 'Cards played'],
    [runStats.damageDealt, 'Damage dealt'], [runStats.damageTaken, 'Damage taken'],
    [runStats.turns, 'Turns taken'], [runStats.heroesLost, 'Heroes lost'], [gold, 'Gold kept'],
  ];
  return `<div class="run-stats" aria-label="Expedition statistics">${items.map(([value, label]) => `<div class="run-stat"><b>${value}</b><small>${label}</small></div>`).join('')}</div>`;
}
function gameOver() {
  currentStage = 'gameover';
  B = null;
  clearSave();
  window.ProgressLogger?.logProgress('run_lost', { act, ngPlus });
  setBg('crypt-bg');
  const e = screen(`<h1>Party Wiped</h1><p class="story">Act ${act}, NG+${ngPlus}. The monsters will tell stories about you. Funny ones.</p>${runSummaryHTML()}<div class="end-actions"><button id="restart-run" type="button" class="big quick-start">↻ Restart this expedition</button><button id="title-run" type="button" class="big">⌂ Title screen</button></div>`);
  e.querySelector('#restart-run').onclick = restartRun;
  e.querySelector('#title-run').onclick = title;
}
function win() {
  currentStage = 'win';
  clearSave();
  window.ProgressLogger?.logProgress('run_won', { ngPlus });
  const e = screen(`<h1>You Survived!</h1><p class="story">All 3 acts cleared on NG+${ngPlus} with ${gold} gold and ${deck.length} cards. Therapy costs more than that.</p>${partyBar()}${runSummaryHTML()}<div class="end-actions"><button id="restart-run" type="button" class="big quick-start">↻ Restart same expedition · NG+${ngPlus}</button>${ngPlus < 3 ? `<button id="next-run" type="button" class="big">⚔ Try NG+${ngPlus + 1}</button>` : ''}<button id="title-run" type="button" class="big">⌂ Title screen</button></div>`);
  e.querySelector('#restart-run').onclick = restartRun;
  e.querySelector('#next-run')?.addEventListener('click', () => { ngPlus = Math.min(3, ngPlus + 1); title(); });
  e.querySelector('#title-run').onclick = title;
}

// ---------- Keys ----------
window.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') { unlockAudio(); setMuted(!muted); return; }
  if (e.key === 'p' || e.key === 'P') {
    e.preventDefault();
    if (isPaused) closePauseMenu(); else openPauseMenu(document.activeElement);
    return;
  }
  if (e.key === 'Escape') {
    if (root.querySelector('.pause-menu')) { closePauseMenu(); return; }
    const overlay = root.querySelector('.overlay');
    if (overlay) {
      overlay.remove();
      if (guideReturnFocus) { const target = guideReturnFocus; guideReturnFocus = null; target.focus(); }
      return;
    }
    if (currentStage === 'battle' && B) { B.sel = null; renderBattle(); }
    return;
  }
  if (isPaused || currentStage !== 'battle' || !B) return;
  if (e.key === 'e' || e.key === 'E') endTurn();
  else if (/^[1-9]$/.test(e.key)) onCardClick(+e.key - 1);
});
let mapResizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(mapResizeTimer);
  mapResizeTimer = setTimeout(() => {
    if (currentStage === 'map' && !root.querySelector('.overlay')) showMap();
  }, 120);
});

title();
