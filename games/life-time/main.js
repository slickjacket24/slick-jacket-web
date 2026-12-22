const W = 1920;
const H = 1080;
const container = document.getElementById('game-container');
const canvas = document.createElement('canvas');
container.appendChild(canvas);
let ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
let scale = 1;
let offX = 0;
let offY = 0;

function resize() {
  const viewportPixels = Math.max(1, innerWidth * innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(12_000_000 / viewportPixels));
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
  scale = Math.min(canvas.width / W, canvas.height / H);
  offX = (canvas.width - W * scale) / 2;
  offY = (canvas.height - H * scale) / 2;
}
addEventListener('resize', resize);
resize();

function loadImage(src) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
  return img;
}
const images = {
  player: loadImage('assets/player.webp'),
  old: loadImage('assets/npc-old.webp'),
  woman: loadImage('assets/npc-woman.webp'),
  teen: loadImage('assets/npc-teen.webp'),
  grass: loadImage('assets/grass.webp'),
};
let grassPattern = null;
const WORLD_CACHE_SCALE = 1.5;
const worldLayer = document.createElement('canvas');
worldLayer.width = W * WORLD_CACHE_SCALE;
worldLayer.height = H * WORLD_CACHE_SCALE;
const worldCtx = worldLayer.getContext('2d', { alpha: false });
let worldLayerReady = false;
images.grass.addEventListener('load', () => {
  grassPattern = null;
  worldLayerReady = false;
});
const music = new Audio('assets/audio/neighborhood-hum.mp3');
music.loop = true;
music.volume = Math.max(0, Math.min(1, 0.24));
let audioMuted = false;
let sfxContext = null;
function playSfx(kind = 'ui') {
  if (audioMuted) return;
  const AudioContextClass = window.AudioContext;
  if (!AudioContextClass) return;
  try {
    if (!sfxContext) sfxContext = new AudioContextClass();
    if (sfxContext.state === 'suspended') sfxContext.resume().catch(() => {});
    const presets = {
      ui: { frequency: 620, duration: 0.045, wave: 'sine', volume: 0.035 },
      action: { frequency: 310, duration: 0.085, wave: 'triangle', volume: 0.055 },
      positive: { frequency: 520, duration: 0.16, wave: 'sine', volume: 0.05 },
      impact: { frequency: 135, duration: 0.14, wave: 'triangle', volume: 0.075 },
      pickup: { frequency: 850, duration: 0.12, wave: 'sine', volume: 0.04 },
    };
    const preset = presets[kind] || presets.ui;
    const now = sfxContext.currentTime;
    const oscillator = sfxContext.createOscillator();
    const gain = sfxContext.createGain();
    const pitch = 0.96 + Math.random() * 0.08;
    oscillator.type = preset.wave;
    oscillator.frequency.setValueAtTime(preset.frequency * pitch, now);
    if (kind === 'impact') oscillator.frequency.exponentialRampToValueAtTime(62, now + preset.duration);
    else oscillator.frequency.exponentialRampToValueAtTime(preset.frequency * pitch * 0.72, now + preset.duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(preset.volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + preset.duration);
    oscillator.connect(gain);
    gain.connect(sfxContext.destination);
    oscillator.start(now);
    oscillator.stop(now + preset.duration + 0.01);
  } catch {}
}
function playBlip() {
  playSfx('ui');
}
function toggleAudio() {
  audioMuted = !audioMuted;
  music.muted = audioMuted;
  addToast(audioMuted ? 'Audio muted.' : 'Audio on.', '#aaa693');
  saveGame();
}

const shadow = document.createElement('canvas');
shadow.width = 80;
shadow.height = 30;
{
  const s = shadow.getContext('2d');
  const g = s.createRadialGradient(40, 15, 2, 40, 15, 40);
  g.addColorStop(0, 'rgba(0,0,0,0.35)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  s.fillStyle = g;
  s.fillRect(0, 0, 80, 30);
}

// ---------- World ----------
const ROADS = [
  { x: 0, y: 500, w: W, h: 110 },
  { x: 900, y: 0, w: 120, h: H },
];
const BUILDINGS = [
  { id: 'home', name: 'Home', x: 120, y: 120, w: 320, h: 240, color: '#82766d', roof: '#4b403b' },
  { id: 'office', name: 'Office', x: 1280, y: 90, w: 420, h: 290, color: '#73797b', roof: '#3f4446' },
  { id: 'store', name: 'Grocery', x: 120, y: 720, w: 340, h: 220, color: '#918a70', roof: '#51483e' },
  { id: 'cafe', name: 'Café', x: 560, y: 120, w: 240, h: 200, color: '#927f7b', roof: '#514547' },
  { id: 'gym', name: 'Gym', x: 1450, y: 740, w: 320, h: 220, color: '#788174', roof: '#454a43' },
];
const PARK = { id: 'park', name: 'Park', x: 1100, y: 690, w: 260, h: 300 };
for (const b of BUILDINGS) {
  b.door = { x: b.x + b.w / 2, y: b.y + b.h + 20 };
}
PARK.door = { x: PARK.x + PARK.w / 2, y: PARK.y + PARK.h / 2 };
const PLACES = [...BUILDINGS, PARK];

function blocked(x, y) {
  if (x < 20 || y < 40 || x > W - 20 || y > H - 10) {
    return true;
  }
  return BUILDINGS.some(b => x > b.x - 10 && x < b.x + b.w + 10 && y > b.y && y < b.y + b.h + 8);
}

// ---------- State ----------
const SAVE_KEY = 'life-time-save-v1';
const LEGACY_SAVE_KEY = 'another-day-another-migraine-save-v1';
const initialStats = { energy: 80, hunger: 70, hygiene: 50, mood: 60, outlook: 45, money: 120, career: 0 };
let state = 'title';
let day = 1;
let minutes = 7 * 60;
const stats = { ...initialStats };
let flags = { brushed: false, worked: false, ate: false };
let streak = 0;
let lastScore = 0;
let menu = null;
let toast = [];
let particles = [];
let summary = null;
let runSummary = null;
let shakeTime = 0;
let shakeAmount = 0;
let hitStop = 0;
let flashTime = 0;
let pointer = { x: -1, y: -1 };
let eventTimer = 24 + Math.random() * 8;
let lastEventIndex = -1;
let autosaveTimer = 0;
let hasSave = false;
const keys = {};
const player = { x: 280, y: 420, vx: 0, vy: 0, speed: 260, bob: 0 };

const NPCS = [
  { name: 'Mr. Harold', img: 'old', x: 600, y: 420, friend: 0, lines: ['Gray again. Morning, {p}.', 'The boiler is making that noise again, {p}.', 'You still live here, {p}. That counts for something.'] },
  { name: 'Rosa', img: 'woman', x: 1100, y: 450, friend: 0, lines: ['Hi. Long queue at the store today.', 'Hey {p}. The café raised its prices again.', '{p}. I saved you a seat. It is the least uncomfortable one.'] },
  { name: 'Jay', img: 'teen', x: 1300, y: 640, friend: 0, lines: ['...sup.', 'Yo {p}. Bus was late again.', '{p}. You are alright. For around here.'] },
];
for (const n of NPCS) {
  n.startX = n.x;
  n.startY = n.y;
  n.tx = n.x;
  n.ty = n.y;
  n.talkedToday = false;
}

function saveGame() {
  const data = {
    version: 1,
    day,
    minutes,
    stats: { ...stats },
    flags: { ...flags },
    streak,
    lastScore,
    player: { x: player.x, y: player.y, perf: player.perf || 0 },
    npcs: NPCS.map(n => ({ x: n.x, y: n.y, tx: n.tx, ty: n.ty, friend: n.friend, talkedToday: n.talkedToday })),
    eventTimer,
    lastEventIndex,
    audioMuted,
    summary: summary ? { score: summary.score, notes: [...summary.notes], trend: summary.trend } : null,
    runSummary: runSummary ? { ...runSummary } : null,
  };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    hasSave = true;
    return true;
  } catch {
    return false;
  }
}
function restoreGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(LEGACY_SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || data.version !== 1 || !data.stats) return false;
    const safe = (value, fallback) => Number.isFinite(value) ? value : fallback;
    for (const key of Object.keys(initialStats)) {
      const value = data.stats[key];
      if (Number.isFinite(value)) {
        stats[key] = key === 'money' || key === 'career' ? value : clamp(value);
      }
    }
    day = Math.max(1, Math.floor(safe(data.day, 1)));
    minutes = Math.max(7 * 60, safe(data.minutes, 7 * 60));
    streak = Math.max(0, Math.floor(safe(data.streak, 0)));
    lastScore = safe(data.lastScore, 0);
    summary = data.summary && Array.isArray(data.summary.notes)
      ? { score: safe(data.summary.score, 0), notes: data.summary.notes.slice(0, 8).map(String), trend: safe(data.summary.trend, 0) }
      : null;
    runSummary = data.runSummary && typeof data.runSummary === 'object'
      ? {
          days: Math.max(0, Math.floor(safe(data.runSummary.days, 0))),
          score: safe(data.runSummary.score, 0),
          streak: Math.max(0, Math.floor(safe(data.runSummary.streak, 0))),
          career: Math.max(0, Math.floor(safe(data.runSummary.career, 0))),
          money: safe(data.runSummary.money, 0),
          outlook: clamp(safe(data.runSummary.outlook, 0)),
          neighbors: Math.max(0, Math.floor(safe(data.runSummary.neighbors, 0))),
        }
      : null;
    flags = {
      brushed: Boolean(data.flags?.brushed),
      worked: Boolean(data.flags?.worked),
      ate: Boolean(data.flags?.ate),
    };
    player.x = Math.max(25, Math.min(W - 25, safe(data.player?.x, 280)));
    player.y = Math.max(50, Math.min(H - 20, safe(data.player?.y, 420)));
    player.perf = safe(data.player?.perf, 0);
    if (blocked(player.x, player.y)) {
      player.x = 280;
      player.y = 420;
    }
    if (Array.isArray(data.npcs)) {
      NPCS.forEach((n, i) => {
        const saved = data.npcs[i];
        if (!saved) return;
        n.x = Math.max(30, Math.min(W - 30, safe(saved.x, n.startX)));
        n.y = Math.max(50, Math.min(H - 20, safe(saved.y, n.startY)));
        if (blocked(n.x, n.y)) {
          n.x = n.startX;
          n.y = n.startY;
        }
        n.tx = Math.max(30, Math.min(W - 30, safe(saved.tx, n.x)));
        n.ty = Math.max(50, Math.min(H - 20, safe(saved.ty, n.y)));
        if (blocked(n.tx, n.ty)) {
          n.tx = n.x;
          n.ty = n.y;
        }
        n.friend = Math.max(0, Math.floor(safe(saved.friend, 0)));
        n.talkedToday = Boolean(saved.talkedToday);
      });
    }
    eventTimer = Math.max(10, Math.min(120, safe(data.eventTimer, 50)));
    lastEventIndex = Math.floor(safe(data.lastEventIndex, -1));
    audioMuted = Boolean(data.audioMuted);
    music.muted = audioMuted;
    try {
      if (!localStorage.getItem(SAVE_KEY)) localStorage.setItem(SAVE_KEY, raw);
    } catch {}
    return true;
  } catch {
    return false;
  }
}
function startNewLife() {
  day = 1;
  minutes = 7 * 60;
  Object.assign(stats, initialStats);
  flags = { brushed: false, worked: false, ate: false };
  streak = 0;
  lastScore = 0;
  menu = null;
  toast = [];
  particles = [];
  summary = null;
  runSummary = null;
  player.x = 280;
  player.y = 420;
  player.vx = 0;
  player.vy = 0;
  player.bob = 0;
  shakeTime = 0;
  shakeAmount = 0;
  hitStop = 0;
  flashTime = 0;
  player.perf = 0;
  NPCS.forEach(n => {
    n.x = n.startX;
    n.y = n.startY;
    n.tx = n.startX;
    n.ty = n.startY;
    n.friend = 0;
    n.talkedToday = false;
  });
  eventTimer = 24 + Math.random() * 8;
  lastEventIndex = -1;
  autosaveTimer = 0;
  hasSave = false;
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(LEGACY_SAVE_KEY);
  } catch {}
}
hasSave = restoreGame();

function clamp(v) {
  return Math.max(0, Math.min(100, v));
}
function change(delta) {
  for (const k in delta) {
    stats[k] = k === 'money' || k === 'career' ? stats[k] + delta[k] : clamp(stats[k] + delta[k]);
    if (delta[k] !== 0) {
      const sign = delta[k] > 0 ? '+' : '';
      const label = k === 'money' ? '$' : k + ' ';
      const amount = Math.round(delta[k] * 10) / 10;
      addToast(`${label}${sign}${amount}`, delta[k] > 0 ? '#a6b39a' : '#c18b7f');
    }
  }
}
function addToast(text, color) {
  toast.push({ text, color, x: player.x, y: player.y - 90 - toast.length * 30, t: 0 });
  if (toast.length > 8) toast.shift();
}
function triggerImpact(amount = 4) {
  shakeTime = Math.max(shakeTime, 0.18);
  shakeAmount = Math.max(shakeAmount, amount);
  hitStop = Math.max(hitStop, 0.045);
  flashTime = Math.max(flashTime, 0.11);
}
function burst(x, y, color, count = 18) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 80 + Math.random() * 160;
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.7, color });
  }
}
function advance(mins) {
  minutes += mins;
  stats.hunger = clamp(stats.hunger - mins / 12);
  stats.energy = clamp(stats.energy - mins / 20);
  stats.hygiene = clamp(stats.hygiene - mins / 30);
  stats.outlook = clamp(stats.outlook - mins / 300);
}
function timeText() {
  const h = Math.floor(minutes / 60) % 24;
  const m = Math.floor(minutes % 60);
  const ap = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${ap}`;
}
const isWorkHours = () => minutes >= 8 * 60 && minutes <= 11 * 60;

// Unscheduled moments interrupt an ordinary day. Each offers a way to help,
// walk past, or simply wait it out; all three choices leave a mark.
const RANDOM_EVENTS = [
  {
    title: 'A BAG SPLITS OPEN',
    text: "An older neighbor's groceries scatter across the pavement.",
    options: [
      { t: 'Join in — help gather the groceries', outlookDelta: 5, fn: () => { advance(15); change({ energy: -5, mood: 5 }); NPCS[0].friend += 1; burst(NPCS[0].x, NPCS[0].y - 40, '#938b78'); } },
      { t: 'Ignore it — keep walking', outlookDelta: -2, fn: () => { advance(5); change({ mood: -2 }); } },
      { t: 'Endure it — stay while they finish', outlookDelta: 1, fn: () => { advance(25); change({ energy: -4, hygiene: -2, mood: 1 }); } },
    ],
  },
  {
    title: 'THE BUS ISN\'T MOVING',
    text: 'The route bus wheezes at the stop. People are late.',
    options: [
      { t: 'Join in — help push it clear', outlookDelta: 4, fn: () => { advance(20); change({ energy: -8, mood: 3 }); } },
      { t: 'Ignore it — take the long way', outlookDelta: 0, fn: () => { advance(30); change({ energy: -4, mood: -2 }); } },
      { t: 'Endure it — wait with everyone', outlookDelta: -1, fn: () => { advance(35); change({ hunger: -3, mood: -3 }); } },
    ],
  },
  {
    title: 'A STRAY IN THE FENCE',
    text: 'A wet little dog is caught behind a bent fence panel.',
    options: [
      { t: 'Join in — ease the fence open', outlookDelta: 6, fn: () => { advance(20); change({ energy: -6, mood: 6, hygiene: -3 }); NPCS[2].friend += 1; } },
      { t: 'Ignore it — someone else will notice', outlookDelta: -3, fn: () => { advance(5); change({ mood: -3 }); } },
      { t: 'Endure it — wait for animal control', outlookDelta: 1, fn: () => { advance(40); change({ mood: -2, energy: -2 }); } },
    ],
  },
  {
    title: 'WATER IN THE STAIRWELL',
    text: 'A pipe has started leaking. The landing is ankle-deep.',
    options: [
      { t: 'Join in — help move things upstairs', outlookDelta: 5, fn: () => { advance(30); change({ energy: -9, mood: 4, hygiene: -2 }); NPCS[1].friend += 1; } },
      { t: 'Ignore it — avoid the wet landing', outlookDelta: -2, fn: () => { advance(5); change({ mood: -1 }); } },
      { t: 'Endure it — wait for the landlord', outlookDelta: -1, fn: () => { advance(50); change({ mood: -4, hygiene: -4 }); } },
    ],
  },
  {
    title: 'A SMALL, ANNOYING KINDNESS',
    text: 'Someone has dropped a bag of oranges by the store.',
    options: [
      { t: 'Join in — help return them', outlookDelta: 4, fn: () => { advance(12); change({ mood: 4, energy: -2 }); NPCS[1].friend += 1; } },
      { t: 'Ignore it — step around the mess', outlookDelta: -1, fn: () => { advance(3); change({ mood: -1 }); } },
      { t: 'Endure it — wait for the queue to clear', outlookDelta: 0, fn: () => { advance(20); change({ hunger: -2, mood: -1 }); } },
    ],
  },
];
function openRandomEvent() {
  let index = Math.floor(Math.random() * RANDOM_EVENTS.length);
  if (index === lastEventIndex) index = (index + 1) % RANDOM_EVENTS.length;
  lastEventIndex = index;
  const event = RANDOM_EVENTS[index];
  menu = { title: event.title, text: event.text, options: event.options, sel: 0, isEvent: true };
  eventTimer = 58 + Math.random() * 72;
}

// ---------- Activities ----------
function optionsFor(id) {
  const o = [];
  if (id === 'home') {
    o.push({ t: 'Brush teeth & shower (20m)', outlookDelta: 2, fn: () => { flags.brushed = true; advance(20); change({ hygiene: 40, mood: 3 }); } });
    o.push({ t: 'Cook a healthy meal (40m, $8)', outlookDelta: 4, fn: () => { flags.ate = true; advance(40); change({ hunger: 45, mood: 4, money: -8 }); } });
    o.push({ t: 'Watch TV (2h)', outlookDelta: -2, fn: () => { advance(120); change({ mood: 8, energy: -5 }); } });
    o.push({ t: 'Go to sleep (end day)', outlookDelta: 2, fn: endDay });
  } else if (id === 'office') {
    o.push({ t: 'Work a full shift (8h)', outlookDelta: 2, fn: () => work(480, true) });
    o.push({ t: 'Take a short shift (4h)', outlookDelta: 1, fn: () => work(240, true) });
    o.push({ t: 'Slack off at the desk (8h)', outlookDelta: -3, fn: () => work(480, false) });
  } else if (id === 'store') {
    o.push({ t: 'Buy fruit & vegetables ($15)', outlookDelta: 2, fn: () => { advance(30); flags.ate = true; change({ hunger: 30, mood: 2, money: -15 }); } });
    o.push({ t: 'Buy chips & soda ($6)', outlookDelta: -1, fn: () => { advance(10); flags.ate = true; change({ hunger: 20, mood: 6, energy: -6, money: -6 }); } });
    o.push({ t: 'Buy a lottery ticket ($5)', outlookDelta: -4, fn: lottery });
  } else if (id === 'cafe') {
    o.push({ t: 'Buy coffee ($4)', outlookDelta: 0, fn: () => { advance(15); change({ energy: 20, mood: 3, money: -4 }); } });
    o.push({ t: 'Lunch with a friend ($12)', outlookDelta: 3, fn: () => { advance(60); flags.ate = true; NPCS[1].friend += 1; change({ hunger: 40, mood: 12, money: -12 }); } });
  } else if (id === 'gym') {
    o.push({ t: 'Work out (1h, $5)', outlookDelta: 3, fn: () => { advance(60); change({ energy: -20, mood: 10, hygiene: -20, money: -5 }); } });
    o.push({ t: 'Shower at gym (15m)', outlookDelta: 2, fn: () => { advance(15); change({ hygiene: 35 }); } });
  } else if (id === 'park') {
    o.push({ t: 'Go for a walk (45m)', outlookDelta: 4, fn: () => { advance(45); change({ mood: 10, energy: -5 }); } });
    o.push({ t: 'Nap on a bench (1h)', outlookDelta: 1, fn: () => { advance(60); change({ energy: 15, hygiene: -5 }); } });
    o.push({ t: 'Feed the ducks', outlookDelta: 3, fn: () => { advance(20); change({ mood: 6 }); } });
  }
  o.push({ t: 'Leave', fn: () => {} });
  return o;
}
function work(mins, hard) {
  flags.worked = true;
  const onSchedule = isWorkHours();
  advance(mins);
  let pay = Math.round((hard ? 100 : 70) * (1 + stats.career * 0.25) * (mins / 480));
  let perf = hard ? 2 : -1;
  if (!onSchedule) {
    pay = Math.round(pay * 0.72);
    perf -= 1;
    addToast('Unscheduled hours. Reduced pay.', '#9b8174');
  }
  if (stats.hygiene < 30) {
    perf -= 1;
    addToast('Coworkers noticed you smell...', '#9b8174');
  }
  if (stats.energy < 15) {
    perf -= 1;
  }
  change({ money: pay, energy: hard ? -25 : -10, mood: hard ? -8 : 2 });
  player.perf = (player.perf || 0) + perf;
  player.perf = Math.max(0, player.perf || 0);
  if (player.perf >= 6) {
    player.perf -= 6;
    stats.career += 1;
    addToast('PROMOTED. Pay increased.', '#b3a274');
    burst(player.x, player.y - 40, '#b3a274');
  }
}
function lottery() {
  advance(5);
  if (Math.random() < 0.05) {
    change({ money: 200, mood: 20 });
    burst(player.x, player.y, '#b3a274');
  } else {
    change({ money: -5, mood: -2 });
  }
}
function endDay(passedOut = false) {
  if (!flags.brushed) {
    change({ mood: -5 });
  }
  if (passedOut) {
    change({ mood: -8, outlook: -5 });
  }
  const hour = minutes % (24 * 60);
  const sleptEarly = hour >= 20 * 60 && hour < 23 * 60;
  if (stats.outlook >= 65) {
    change({ mood: 4 });
  }
  change({ money: -20 });
  let rentNote = '✓ Rent paid: $20.';
  if (stats.money < 0) {
    const interest = Math.max(1, Math.ceil(Math.abs(stats.money) * 0.06));
    change({ money: -interest, mood: -4, outlook: -2 });
    rentNote = `✗ Rent went on your balance; $${interest} interest accrued.`;
  }
  const outlookNote = stats.outlook >= 65
    ? '✓ You found a little room to breathe.'
    : stats.outlook < 20
      ? '✗ Everything felt like pushing through wet cement.'
      : '· You got through the day, more or less.';
  const score = Math.round((stats.mood + stats.energy + stats.hunger + stats.hygiene + stats.outlook) / 5 + stats.career * 10 + Math.min(stats.money, 1000) / 20);
  const notes = [];
  notes.push(flags.brushed ? '✓ You brushed your teeth.' : '✗ You forgot to brush. Gross.');
  notes.push(flags.worked ? '✓ You went to work.' : '✗ You skipped work.');
  notes.push(flags.ate ? '✓ You ate today.' : '✗ You barely ate.');
  notes.push(passedOut ? '✗ You stayed up until you passed out.' : sleptEarly ? '✓ Slept before it got too late.' : '✗ Your sleep schedule is a mess.');
  const goodDay = notes.filter(n => n[0] === '✓').length >= 3;
  streak = goodDay ? streak + 1 : 0;
  if (!flags.worked) {
    player.perf = Math.max(0, (player.perf || 0) - 2);
  }
  summary = { score, notes: [...notes, outlookNote, rentNote], trend: score - lastScore };
  lastScore = score;
  state = 'summary';
  menu = null;
  stats.energy = clamp(sleptEarly ? 95 : 60);
  day += 1;
  minutes = 7 * 60;
  flags = { brushed: false, worked: false, ate: false };
  player.x = 280;
  player.y = 420;
  player.vx = 0;
  player.vy = 0;
  for (const n of NPCS) {
    n.talkedToday = false;
  }
  saveGame();
}

function endLife() {
  runSummary = {
    days: Math.max(0, day - 1),
    score: lastScore,
    streak,
    career: Math.max(0, Math.floor(stats.career)),
    money: stats.money,
    outlook: stats.outlook,
    neighbors: NPCS.filter(n => n.friend > 0).length,
  };
  state = 'runSummary';
  menu = null;
  saveGame();
}

function talk(n) {
  if (!n.talkedToday) {
    n.friend += 1;
    n.talkedToday = true;
    change({ mood: 4, outlook: 2 });
    burst(n.x, n.y - 60, '#938b78');
  }
  const idx = Math.min(n.lines.length - 1, Math.floor(n.friend / 2));
  let line = n.lines[idx].replace('{p}', 'Sam');
  if (stats.hygiene < 25) {
    line = 'Uh... ' + line + ' (They step back. You smell.)';
  }
  menu = { title: `${n.name} · KNOWN ${Math.min(5, n.friend)}/5`, text: line, options: [{ t: 'End conversation', fn: () => {} }], sel: 0 };
  advance(10);
}

function nearest() {
  for (const n of NPCS) {
    if (Math.hypot(n.x - player.x, n.y - player.y) < 90) {
      return { npc: n };
    }
  }
  for (const p of PLACES) {
    if (Math.hypot(p.door.x - player.x, p.door.y - player.y) < 90) {
      return { place: p };
    }
  }
  return null;
}
function interactNear() {
  const near = nearest();
  if (near?.npc) {
    talk(near.npc);
    playBlip();
  } else if (near?.place) {
    menu = { title: near.place.name, text: timeText(), options: optionsFor(near.place.id), sel: 0 };
    playBlip();
  }
}
function openPause() {
  menu = {
    title: 'Paused',
    text: 'Time stops. Life does not.',
    options: [
      { t: 'Resume', fn: () => {} },
      { t: 'Save and resume', fn: () => { const saved = saveGame(); addToast(saved ? 'Life saved.' : 'Saving is unavailable.', saved ? '#aaa693' : '#b08078'); } },
      { t: `Sound: ${audioMuted ? 'off' : 'on'}`, fn: () => { toggleAudio(); openPause(); } },
      { t: 'Save and return to title', fn: () => { const saved = saveGame(); if (saved) state = 'title'; else { addToast('Saving is unavailable; your life stays here.', '#b08078'); openPause(); } } },
      { t: 'Close out this life', fn: endLife },
    ],
    sel: 0,
    isPause: true,
  };
}

// ---------- Input ----------
const TITLE_CONTINUE = { x: 700, y: 680, w: 520, h: 66 };
const TITLE_NEW = { x: 700, y: 770, w: 520, h: 62 };
const SUMMARY_NEXT = { x: 700, y: 780, w: 520, h: 64 };
const RUN_RESUME = { x: 700, y: 700, w: 520, h: 58 };
const RUN_RESTART = { x: 700, y: 780, w: 520, h: 64 };
const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
function beginNewLife() {
  startNewLife();
  state = 'play';
  saveGame();
  music.play().catch(() => {});
  playSfx('positive');
}
function continueLife() {
  state = runSummary ? 'runSummary' : summary ? 'summary' : 'play';
  saveGame();
  music.play().catch(() => {});
  playSfx('ui');
}
function beginNextDay() {
  state = 'play';
  summary = null;
  saveGame();
  playSfx('ui');
}
function returnToLife() {
  runSummary = null;
  state = 'play';
  saveGame();
  playSfx('ui');
}
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (music.paused) music.play().catch(() => {});
  if (state === 'title') {
    if (e.code === 'KeyN') beginNewLife();
    else if (e.code === 'Space' || e.code === 'Enter') continueLife();
    return;
  }
  if (state === 'runSummary') {
    if (e.code === 'Escape') returnToLife();
    else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyN') beginNewLife();
    return;
  }
  if (state === 'summary') {
    if (e.code === 'Space' || e.code === 'Enter') beginNextDay();
    return;
  }
  if (menu) {
    const n = menu.options.length;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      menu.sel = (menu.sel + n - 1) % n;
      playSfx('ui');
    }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      menu.sel = (menu.sel + 1) % n;
      playSfx('ui');
    }
    const num = parseInt(e.key, 10);
    if (num >= 1 && num <= n) {
      menu.sel = num - 1;
      choose();
    } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') {
      choose();
    } else if (e.code === 'Escape') {
      if (menu.isEvent) {
        menu.sel = 1;
        choose();
      } else {
        menu = null;
        playSfx('ui');
      }
    }
    return;
  }
  if (e.code === 'KeyM') {
    toggleAudio();
    return;
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    openPause();
    playSfx('ui');
    return;
  }
  if (e.code === 'KeyE' || e.code === 'Space') interactNear();
});
addEventListener('keyup', e => {
  keys[e.code] = false;
});
addEventListener('beforeunload', () => {
  if (state !== 'title') saveGame();
});
addEventListener('pagehide', () => {
  if (state !== 'title') saveGame();
});
addEventListener('blur', () => {
  for (const key in keys) keys[key] = false;
  if (state === 'play' && !menu) openPause();
});
canvas.tabIndex = 0;
canvas.setAttribute('aria-label', 'Life Time, an open-ended neighborhood life sim. Use WASD or the arrow keys to move, E to interact, P to pause, and M to toggle audio.');
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * canvas.width / rect.width;
  const py = (event.clientY - rect.top) * canvas.height / rect.height;
  return { x: (px - offX) / scale, y: (py - offY) / scale };
}
canvas.addEventListener('pointermove', event => {
  const p = canvasPoint(event);
  pointer = p;
  if (!menu) {
    const near = nearest();
    const clickable = (state === 'title' && ((hasSave && inside(p, TITLE_CONTINUE)) || inside(p, TITLE_NEW)))
      || (state === 'summary' && inside(p, SUMMARY_NEXT))
      || (state === 'runSummary' && (inside(p, RUN_RESUME) || inside(p, RUN_RESTART)))
      || (near && p.x >= 760 && p.x <= 1160 && p.y >= 980 && p.y <= 1050);
    canvas.style.cursor = clickable ? 'pointer' : 'default';
    return;
  }
  const h = 170 + menu.options.length * 56;
  const top = (H - h) / 2;
  let hovering = false;
  const oldSelection = menu.sel;
  menu.options.forEach((_, i) => {
    const row = top + 170 + i * 56;
    if (p.x >= 600 && p.x <= 1320 && p.y >= row - 38 && p.y <= row + 12) {
      menu.sel = i;
      hovering = true;
    }
  });
  if (menu.sel !== oldSelection) playSfx('ui');
  canvas.style.cursor = hovering ? 'pointer' : 'default';
});
canvas.addEventListener('click', event => {
  canvas.focus({ preventScroll: true });
  const p = canvasPoint(event);
  pointer = p;
  if (state === 'title') {
    if (hasSave && inside(p, TITLE_CONTINUE)) continueLife();
    else if (inside(p, TITLE_NEW)) beginNewLife();
    return;
  }
  if (state === 'runSummary') {
    if (inside(p, RUN_RESUME)) returnToLife();
    else if (inside(p, RUN_RESTART)) beginNewLife();
    return;
  }
  if (state === 'summary') {
    if (inside(p, SUMMARY_NEXT)) beginNextDay();
    return;
  }
  if (!menu) {
    if (p.x >= 760 && p.x <= 1160 && p.y >= 980 && p.y <= 1050) interactNear();
    return;
  }
  const h = 170 + menu.options.length * 56;
  const top = (H - h) / 2;
  for (let i = 0; i < menu.options.length; i++) {
    const row = top + 170 + i * 56;
    if (p.x >= 600 && p.x <= 1320 && p.y >= row - 38 && p.y <= row + 12) {
      menu.sel = i;
      choose();
      return;
    }
  }
  if (menu.isPause && (p.x < 560 || p.x > 1360 || p.y < top || p.y > top + h)) {
    menu = null;
    playSfx('ui');
  }
});
function choose() {
  const opt = menu.options[menu.sel];
  let outlookChange = opt.outlookDelta || 0;
  if (outlookChange > 0 && stats.outlook >= 65) outlookChange += 1;
  if (outlookChange !== 0) change({ outlook: outlookChange });
  const before = { ...stats };
  menu = null;
  opt.fn();
  const feelingStats = ['energy', 'hunger', 'hygiene', 'mood'];
  const loss = feelingStats.reduce((sum, key) => sum + Math.max(0, before[key] - stats[key]), 0);
  const gain = feelingStats.reduce((sum, key) => sum + Math.max(0, stats[key] - before[key]), 0);
  const moneyGain = stats.money - before.money;
  if (state === 'play') {
    if (moneyGain >= 100) {
      burst(player.x, player.y - 28, '#b3a274', 16);
      playSfx('pickup');
    } else if (loss >= 32) {
      triggerImpact(3.5);
      burst(player.x, player.y - 24, '#a17269', 10);
      playSfx('impact');
    } else if (gain >= 8 || outlookChange > 0) {
      burst(player.x, player.y - 28, '#a6b39a', 10);
      playSfx('positive');
    } else {
      playSfx('action');
    }
    saveGame();
  } else {
    playSfx('ui');
  }
  if (state === 'play' && minutes >= 26 * 60) {
    addToast('You passed out from exhaustion.', '#a17269');
    triggerImpact(5);
    endDay(true);
  }
}

// ---------- Update ----------
function update(dt) {
  const stopped = hitStop > 0;
  if (stopped) hitStop = Math.max(0, hitStop - dt);
  shakeTime = Math.max(0, shakeTime - dt);
  flashTime = Math.max(0, flashTime - dt);
  if (shakeTime === 0) shakeAmount = 0;
  for (const p of particles) {
    p.x = Math.max(0, Math.min(W, p.x + p.vx * dt));
    p.y = Math.max(0, Math.min(H, p.y + p.vy * dt));
    p.vy += 300 * dt;
    p.life -= dt;
  }
  particles = particles.filter(p => p.life > 0);
  for (const t of toast) t.t += dt;
  toast = toast.filter(t => t.t < 1.8);
  if (stopped) return;
  if (state === 'play' && !menu) {
    autosaveTimer += dt;
    if (autosaveTimer >= 6) {
      saveGame();
      autosaveTimer = 0;
    }
    eventTimer -= dt;
    if (eventTimer <= 0) {
      openRandomEvent();
      playSfx('action');
      return;
    }
  }
  if (state !== 'play' || menu) return;

  const dx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const dy = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  const length = Math.hypot(dx, dy) || 1;
  const maxSpeed = player.speed * (stats.energy < 15 ? 0.6 : 1);
  const targetVx = (dx / length) * maxSpeed;
  const targetVy = (dy / length) * maxSpeed;
  const easing = 1 - Math.exp(-18 * dt);
  player.vx += (targetVx - player.vx) * easing;
  player.vy += (targetVy - player.vy) * easing;
  const stepX = player.vx * dt;
  const stepY = player.vy * dt;
  if (!blocked(player.x + stepX, player.y)) player.x += stepX;
  else player.vx = 0;
  if (!blocked(player.x, player.y + stepY)) player.y += stepY;
  else player.vy = 0;
  player.x = Math.max(20, Math.min(W - 20, player.x));
  player.y = Math.max(40, Math.min(H - 10, player.y));
  if (dx || dy) player.bob += dt * 12;
  else player.bob *= Math.max(0, 1 - dt * 8);

  // The clock keeps moving even when Sam stands still. Doing nothing is a choice too.
  advance(dt * 2);
  for (const n of NPCS) {
    n.x = Math.max(30, Math.min(W - 30, n.x));
    n.y = Math.max(50, Math.min(H - 20, n.y));
    if (Math.hypot(n.tx - n.x, n.ty - n.y) < 5) {
      if (Math.random() < 0.01) {
        n.tx = 100 + Math.random() * (W - 200);
        n.ty = 100 + Math.random() * (H - 200);
        if (blocked(n.tx, n.ty)) {
          n.tx = n.x;
          n.ty = n.y;
        }
      }
    } else {
      const a = Math.atan2(n.ty - n.y, n.tx - n.x);
      const nx = Math.max(30, Math.min(W - 30, n.x + Math.cos(a) * 70 * dt));
      const ny = Math.max(50, Math.min(H - 20, n.y + Math.sin(a) * 70 * dt));
      if (blocked(nx, ny)) {
        n.tx = n.x;
        n.ty = n.y;
      } else {
        n.x = nx;
        n.y = ny;
      }
    }
  }
  if (minutes >= 26 * 60) {
    addToast('You passed out from exhaustion.', '#a17269');
    triggerImpact(5);
    endDay(true);
  }
}

// ---------- Draw ----------
function panel(x, y, w, h) {
  ctx.fillStyle = 'rgba(50,49,47,0.96)';
  ctx.strokeStyle = '#242322';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(210,205,194,0.08)';
  ctx.fillRect(x + 5, y + 5, w - 10, 2);
}
/** @param {CanvasTextAlign} align */
function text(s, x, y, size, color = '#d0cbc0', font = 'Nunito', align = 'left') {
  ctx.font = `800 ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(s, x, y);
}
const spriteVariantCache = new WeakMap();
function makeSpriteVariant(img, filter) {
  const layer = document.createElement('canvas');
  layer.width = img.naturalWidth;
  layer.height = img.naturalHeight;
  const layerCtx = layer.getContext('2d');
  layerCtx.filter = filter;
  layerCtx.drawImage(img, 0, 0);
  return layer;
}
function drawSprite(img, x, y, h, flash = false) {
  ctx.drawImage(shadow, x - 35, y - 12, 70, 24);
  if (img.complete && img.naturalWidth) {
    let variants = spriteVariantCache.get(img);
    if (!variants) {
      variants = { base: null, flash: null };
      spriteVariantCache.set(img, variants);
    }
    const variantKey = flash ? 'flash' : 'base';
    if (!variants[variantKey]) {
      variants[variantKey] = makeSpriteVariant(img, flash ? 'brightness(1.55) sepia(0.3)' : 'grayscale(0.42) saturate(0.58) brightness(0.82)');
    }
    const sprite = variants[variantKey];
    const w = h * sprite.width / sprite.height;
    ctx.drawImage(sprite, x - w / 2, y - h, w, h);
  }
}
function drawWorldArtwork() {
  if (images.grass.complete && images.grass.naturalWidth) {
    if (!grassPattern) grassPattern = ctx.createPattern(images.grass, 'repeat');
    ctx.fillStyle = grassPattern || '#73776c';
  } else {
    ctx.fillStyle = '#73776c';
  }
  ctx.fillRect(0, 0, W, H);

  // Concrete footpaths and old asphalt, with faded lane paint.
  ctx.fillStyle = '#898780';
  for (const r of ROADS) {
    ctx.fillRect(r.x - 28, r.y - 28, r.w + 56, r.h + 56);
  }
  ctx.fillStyle = '#474849';
  for (const r of ROADS) {
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  ctx.fillStyle = '#9a9271';
  for (let x = 0; x < W; x += 80) ctx.fillRect(x, 552, 36, 4);
  for (let y = 0; y < H; y += 80) ctx.fillRect(958, y, 4, 36);

  // Fixed pavement scars, oil spots and a worn manhole cover.
  ctx.fillStyle = 'rgba(28,28,28,0.35)';
  [[120,530,42,13],[350,580,28,9],[690,526,50,15],[1190,590,34,11],[1530,526,58,16],[870,230,14,34],[1040,810,18,45]].forEach(([x,y,w,h]) => {
    ctx.beginPath(); ctx.ellipse(x,y,w,h,0,0,Math.PI*2); ctx.fill();
  });
  ctx.strokeStyle = '#292a2b';
  ctx.lineWidth = 4;
  [[180,504,205,520,214,510],[480,610,503,591,516,600],[740,505,752,520,773,514],[1050,685,1062,708,1076,704],[1460,610,1478,596,1492,608],[1025,240,1034,266,1022,281]].forEach(p => {
    ctx.beginPath(); ctx.moveTo(p[0],p[1]); ctx.lineTo(p[2],p[3]); ctx.lineTo(p[4],p[5]); ctx.stroke();
  });
  ctx.strokeStyle = '#777571';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(960, 555, 24, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(960, 555, 17, 0, Math.PI * 2); ctx.stroke();

  // The park is mostly tired grass, compacted dirt and a stagnant puddle.
  ctx.fillStyle = '#64695e';
  ctx.fillRect(PARK.x, PARK.y, PARK.w, PARK.h);
  ctx.fillStyle = '#777365';
  [[1125,735,44,18],[1270,790,58,22],[1155,910,62,25],[1310,940,35,16],[1190,825,30,14]].forEach(([x,y,w,h]) => {
    ctx.beginPath(); ctx.ellipse(x,y,w,h,-0.2,0,Math.PI*2); ctx.fill();
  });
  ctx.fillStyle = '#505957';
  ctx.beginPath(); ctx.ellipse(PARK.x + 130, PARK.y + 90, 78, 39, -0.12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#85857c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(PARK.x + 130, PARK.y + 90, 52, 19, -0.12, 0, Math.PI * 2); ctx.stroke();
  // A few bare, scraggly shrubs around the park edge.
  for (const [x,y] of [[1120,720],[1330,720],[1120,965],[1335,965]]) {
    ctx.strokeStyle = '#494b43'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x,y+15); ctx.lineTo(x-8,y-8); ctx.moveTo(x,y+2); ctx.lineTo(x+12,y-13); ctx.stroke();
  }

  for (const b of BUILDINGS) {
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(b.x + 14, b.y + 14, b.w, b.h);
    ctx.fillStyle = '#77756e';
    ctx.fillRect(b.x - 12, b.y - 12, b.w + 24, b.h + 24);
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = b.roof;
    ctx.fillRect(b.x - 10, b.y - 10, b.w + 20, 58);
    ctx.fillStyle = 'rgba(35,34,32,0.25)';
    ctx.fillRect(b.x, b.y + 52, b.w, 10);

    // Dirty windows, some poorly patched with boards.
    const wy = b.y + b.h * 0.55;
    ctx.fillStyle = '#565d5c';
    ctx.fillRect(b.x + 30, wy, 60, 45);
    ctx.fillRect(b.x + b.w - 90, wy, 60, 45);
    ctx.fillStyle = '#787a72';
    ctx.fillRect(b.x + 58, wy, 4, 45);
    ctx.fillRect(b.x + 30, wy + 23, 60, 3);
    ctx.fillRect(b.x + b.w - 62, wy, 4, 45);
    ctx.fillRect(b.x + b.w - 90, wy + 23, 60, 3);
    ctx.fillStyle = '#665b4e';
    ctx.fillRect(b.x + 32, wy + 4, 56, 6);
    ctx.fillRect(b.x + b.w - 88, wy + 33, 56, 6);

    ctx.fillStyle = '#403b37';
    ctx.fillRect(b.door.x - 25, b.y + b.h - 70, 50, 70);
    ctx.fillStyle = '#777168';
    ctx.fillRect(b.door.x + 11, b.y + b.h - 39, 4, 4);
    ctx.fillStyle = 'rgba(210,205,194,0.65)';
    text(b.name.toUpperCase(), b.x + b.w / 2, b.y + 40, 25, '#c0bbb0', 'Nunito', 'center');
    // Water stains streak down walls.
    ctx.fillStyle = 'rgba(40,39,37,0.18)';
    for (let i = 0; i < 4; i++) {
      const sx = b.x + 18 + i * ((b.w - 36) / 3);
      ctx.fillRect(sx, b.y + 65, 5 + (i % 2) * 3, 38 + (i * 17 % 45));
    }
  }

  // A couple of refuse bags that never quite make it to collection day.
  for (const [x,y] of [[490,454],[1740,445],[470,955]]) {
    ctx.fillStyle = '#343638';
    ctx.beginPath(); ctx.moveTo(x-15,y); ctx.lineTo(x-11,y-25); ctx.lineTo(x-2,y-34); ctx.lineTo(x+11,y-28); ctx.lineTo(x+18,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#555653'; ctx.fillRect(x-5,y-23,8,4);
  }

  // Overcast color grade: even the grass looks a little tired.
  ctx.fillStyle = 'rgba(73,72,70,0.34)';
  ctx.fillRect(0, 0, W, H);
  const haze = ctx.createLinearGradient(0, 0, 0, H);
  haze.addColorStop(0, 'rgba(190,188,180,0.10)');
  haze.addColorStop(0.58, 'rgba(90,90,88,0.02)');
  haze.addColorStop(1, 'rgba(34,35,37,0.16)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, W, H);
}
function drawWorld() {
  if (!worldLayerReady) {
    const previousCtx = ctx;
    ctx = worldCtx;
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, worldLayer.width, worldLayer.height);
      ctx.setTransform(WORLD_CACHE_SCALE, 0, 0, WORLD_CACHE_SCALE, 0, 0);
      drawWorldArtwork();
      worldLayerReady = true;
    } finally {
      ctx = previousCtx;
    }
  }
  ctx.drawImage(worldLayer, 0, 0, W, H);
}
function drawHUD() {
  panel(20, 20, 1880, 90);
  text(`DAY ${day}  /  ${timeText()}`, 50, 78, 34, '#d0cbc0', 'Nunito');
  const bars = ['energy', 'hunger', 'hygiene', 'mood', 'outlook'];
  bars.forEach((k, i) => {
    const x = 420 + i * 180;
    text(k.toUpperCase(), x, 60, 18);
    text(`${Math.round(stats[k])}`, x + 145, 60, 18, '#b0aaa0', 'Nunito', 'right');
    ctx.fillStyle = '#393a39';
    ctx.fillRect(x, 70, 145, 18);
    ctx.fillStyle = stats[k] > 50 ? '#777f70' : stats[k] > 25 ? '#9a8967' : '#9b6660';
    ctx.fillRect(x, 70, 1.45 * stats[k], 18);
  });
  text(`$${stats.money}`, 1500, 80, 32, stats.money < 0 ? '#b08078' : '#aaa693', 'Nunito');
  text(`CAREER ${stats.career} · ${Math.max(0, player.perf || 0)}/6 · STREAK ${streak}`, 1620, 80, 16, '#b0aaa0', 'Nunito');
  const near = nearest();
  if (near && !menu) {
    const label = near.npc ? `[E] TALK TO ${near.npc.name}` : `[E] ENTER ${near.place.name}`;
    panel(760, 974, 400, 82);
    text(label, 960, 1010, 23, '#d0cbc0', 'Nunito', 'center');
    text('IN RANGE · 90 PX', 960, 1038, 15, '#aaa69b', 'Nunito', 'center');
  }
  text(`WASD MOVE  /  E CHOOSE  /  P PAUSE  /  M SOUND ${audioMuted ? 'OFF' : 'ON'}  /  NO FIXED SCHEDULE  /  NEXT INTERRUPTION ~${Math.ceil(eventTimer)}s`, 30, H - 20, 18, '#bbb7ad', 'Nunito');
}
function drawMenu() {
  const h = 170 + menu.options.length * 56;
  const y = (H - h) / 2;
  panel(560, y, 800, h);
  text(menu.isEvent ? 'UNSCHEDULED INTERRUPTION' : menu.isPause ? 'LIFE CONTROLS' : 'AVAILABLE HERE', 960, y + 32, 16, menu.isEvent ? '#c48c78' : '#aaa69b', 'Nunito', 'center');
  text(menu.title.toUpperCase(), 960, y + 73, 38, '#d0cbc0', 'Nunito', 'center');
  text(menu.text, 960, y + 120, 23, '#a9a49b', 'Nunito', 'center');
  menu.options.forEach((o, i) => {
    const oy = y + 170 + i * 56;
    if (i === menu.sel) {
      ctx.fillStyle = '#555451';
      ctx.fillRect(600, oy - 38, 720, 50);
    }
    text(`${i + 1}. ${o.t}`, 630, oy, 28, o.ok === false ? '#77746e' : '#d0cbc0');
  });
  const controls = menu.isEvent ? 'CLICK / W/S / 1–3 CHOOSE  ·  ENTER CONFIRM  ·  ESC IGNORE' : 'CLICK / W/S / 1–9 SELECT  ·  ENTER CONFIRM  ·  ESC CLOSE';
  text(controls, 960, y + h - 17, 17, '#918d84', 'Nunito', 'center');
}
function drawButton(rect, label) {
  const hover = inside(pointer, rect);
  ctx.fillStyle = hover ? '#77756d' : '#5d5a54';
  ctx.strokeStyle = hover ? '#c0b8a8' : '#918b7e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 7);
  ctx.fill();
  ctx.stroke();
  text(label.toUpperCase(), rect.x + rect.w / 2, rect.y + rect.h / 2 + 9, 24, '#f0ede5', 'Nunito', 'center');
}
function drawRangeIndicator() {
  const near = nearest();
  if (!near || menu) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(214,205,184,0.58)';
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 10]);
  ctx.beginPath();
  ctx.arc(player.x, player.y - 18, 88, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}
function drawTitle() {
  panel(460, 150, 1000, 780);
  text('LIFE TIME', 960, 285, 70, '#d0cbc0', 'Nunito', 'center');
  text('A small neighborhood. An ordinary life.', 960, 365, 30, '#b9b4aa', 'Nunito', 'center');
  text('Work, care for yourself, talk to people — or do none of it.', 960, 425, 24, '#aaa69b', 'Nunito', 'center');
  text('Choices have consequences. There is no quest or finish line.', 960, 475, 24, '#aaa69b', 'Nunito', 'center');
  text('WASD / ARROWS MOVE   ·   E / SPACE INTERACT   ·   P / ESC PAUSE', 960, 555, 18, '#c0bbb0', 'Nunito', 'center');
  text('Daily interruptions arrive on their own. Helpful choices can lift your outlook.', 960, 590, 18, '#aaa69b', 'Nunito', 'center');
  if (hasSave) {
    drawButton(TITLE_CONTINUE, runSummary ? 'View Life Summary' : summary ? 'Continue to Day Report' : 'Continue Life');
    drawButton(TITLE_NEW, 'Start a New Life  ·  Erase Save');
  } else {
    drawButton(TITLE_NEW, 'Start a New Life');
  }
  text('SOUND CAN BE TOGGLED WITH M DURING PLAY  ·  YOUR LIFE AUTOSAVES LOCALLY', 960, 875, 17, '#918d84', 'Nunito', 'center');
}
function drawDailySummary() {
  const s = summary;
  const lines = [...s.notes, `Life score: ${s.score}  (${s.trend >= 0 ? '+' : ''}${s.trend})`, `Good-day streak: ${streak}  ·  Outlook ${Math.round(stats.outlook)}/100  ·  $${Math.round(stats.money)}`];
  panel(460, 150, 1000, 780);
  text(`DAY ${day - 1} IS OVER`, 960, 282, 54, '#d0cbc0', 'Nunito', 'center');
  lines.forEach((line, i) => text(line, 960, 365 + i * 46, 23, '#b9b4aa', 'Nunito', 'center'));
  drawButton(SUMMARY_NEXT, 'Begin the Next Day');
  text('ENTER / SPACE TO CONTINUE', 960, 875, 17, '#918d84', 'Nunito', 'center');
}
function drawRunSummary() {
  const run = runSummary;
  panel(460, 150, 1000, 780);
  text('LIFE, SO FAR', 960, 285, 58, '#d0cbc0', 'Nunito', 'center');
  text('No victory screen. Just a look at the days you lived.', 960, 340, 23, '#aaa69b', 'Nunito', 'center');
  const lines = [
    `Days completed: ${run.days}`,
    `Last daily score: ${run.score}`,
    `Current good-day streak: ${run.streak} day${run.streak === 1 ? '' : 's'}`,
    `Career level: ${run.career}`,
    `Money left: $${Math.round(run.money)}`,
    `Outlook: ${Math.round(run.outlook)} / 100`,
    `Neighbors who know you: ${run.neighbors} / ${NPCS.length}`,
  ];
  lines.forEach((line, i) => text(line, 960, 405 + i * 39, 23, '#b9b4aa', 'Nunito', 'center'));
  drawButton(RUN_RESUME, 'Return to This Life');
  drawButton(RUN_RESTART, 'Start a New Life');
  text('ESC TO RETURN  ·  ENTER / SPACE / N TO RESTART', 960, 875, 17, '#918d84', 'Nunito', 'center');
}
function drawRain() {
  const t = performance.now() / 1000;
  ctx.save();
  ctx.strokeStyle = 'rgba(188,195,196,0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 48; i++) {
    const x = (i * 173 + t * 115) % (W + 40) - 20;
    const y = (i * 293 + t * 315) % (H + 40) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 20);
  }
  ctx.stroke();
  ctx.restore();
}
function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offX, offY);
  if (shakeTime > 0) {
    const fade = shakeTime / 0.18;
    ctx.translate((Math.random() * 2 - 1) * shakeAmount * fade, (Math.random() * 2 - 1) * shakeAmount * fade);
  }
  drawWorld();
  drawRangeIndicator();
  const actors = [...NPCS.map(n => ({ y: n.y, d: () => drawSprite(images[n.img], n.x, n.y, 120) })), { y: player.y, d: () => drawSprite(images.player, player.x, player.y - Math.abs(Math.sin(player.bob)) * 4, 125, flashTime > 0) }];
  actors.sort((a, b) => a.y - b.y).forEach(a => a.d());
  drawRain();
  const night = minutes > 18 * 60 ? Math.min(0.5, (minutes - 18 * 60) / 480) : 0;
  if (night > 0) {
    ctx.fillStyle = `rgba(22,24,25,${night})`;
    ctx.fillRect(0, 0, W, H);
  }
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / 0.7);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 5, p.y - 5, 10, 10);
  }
  ctx.globalAlpha = 1;
  for (const t of toast) {
    const k = Math.min(1, t.t / 0.8);
    const eased = 1 - (1 - k) ** 3;
    ctx.globalAlpha = Math.max(0, 1 - t.t / 1.8);
    text(t.text, t.x, t.y - eased * 50, 28, t.color, 'Nunito', 'center');
  }
  ctx.globalAlpha = 1;
  if (state === 'title') {
    drawTitle();
  } else if (state === 'summary') {
    drawDailySummary();
  } else if (state === 'runSummary') {
    drawRunSummary();
  } else {
    drawHUD();
    if (menu) drawMenu();
  }
  if (flashTime > 0) {
    ctx.fillStyle = `rgba(220,165,145,${Math.min(0.1, flashTime * 0.85)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

const FRAME_INTERVAL = 1000 / 60;
let last = performance.now();
let nextFrameAt = last + FRAME_INTERVAL;
function loop(now) {
  requestAnimationFrame(loop);
  if (now < nextFrameAt) return;
  const elapsed = now - last;
  last = now;
  const skippedFrames = Math.max(1, Math.floor((now - nextFrameAt) / FRAME_INTERVAL) + 1);
  nextFrameAt += skippedFrames * FRAME_INTERVAL;
  update(Math.min(0.05, elapsed / 1000));
  draw();
}
requestAnimationFrame(loop);
