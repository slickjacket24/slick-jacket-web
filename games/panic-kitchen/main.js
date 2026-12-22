// Panic Kitchen: chaotic arcade physics cooking
const W = 1920;
const H = 1080;
const FLOOR = 1010;
const COUNTER_Y = 860;
const STOVE = { x1: 560, x2: 1360 };
const TYPES = ['bun-bottom', 'patty', 'cheese', 'lettuce', 'bun-top'];
const SIZE = { 'bun-top': [150, 80], 'bun-bottom': [150, 55], patty: [140, 50], cheese: [140, 40], lettuce: [150, 45] };
const MODS = ['LOW GRAVITY', 'DOUBLE SPEED', 'SLIPPERY FLOORS', 'FLYING RATS'];
const UNLOCKS = [
  { kind: 'cursor', name: 'Spatula', need: 500, icon: '🍳' },
  { kind: 'cursor', name: 'Fork', need: 1500, icon: '🍴' },
  { kind: 'cursor', name: 'Fire Hand', need: 3000, icon: '🔥' },
  { kind: 'theme', name: 'Neon Diner', need: 1000, icon: '🏪', tint: 'rgba(255,0,200,0.18)' },
  { kind: 'theme', name: 'Night Shift', need: 2000, icon: '👨‍🍳', tint: 'rgba(0,20,90,0.35)' },
  { kind: 'theme', name: 'Gold Grill', need: 4000, icon: '❄️', tint: 'rgba(255,190,0,0.2)' },
];

const container = document.getElementById('game-container');
const canvas = document.createElement('canvas');
container.appendChild(canvas);
const ctx = canvas.getContext('2d');
let view = { s: 1, ox: 0, oy: 0 };

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
  const s = Math.min(canvas.width / W, canvas.height / H);
  view = { s, ox: (canvas.width - W * s) / 2, oy: (canvas.height - H * s) / 2, dpr };
}
addEventListener('resize', resize);
resize();

function loadImage(src) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
  return img;
}
const imgs = {};
for (const t of [...TYPES, 'rat', 'fryer']) {
  imgs[t] = loadImage(`assets/${t}.webp`);
}
imgs['kitchen-bg'] = loadImage('assets/panic-kitchen-action-bg.webp');
imgs['title-bg'] = loadImage('assets/image.png');

// Pre-rendered shadow
const shadowImg = document.createElement('canvas');
shadowImg.width = 128;
shadowImg.height = 32;
{
  const c = shadowImg.getContext('2d');
  const g = c.createRadialGradient(64, 16, 2, 64, 16, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.45)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.scale(1, 0.25);
  c.fillRect(0, 0, 128, 128);
}

// ---------- Audio ----------
const music = new Audio('assets/audio/kitchen-chaos.mp3');
music.loop = true;
music.volume = 0.45;
const sfx = { splat: new Audio('assets/audio/splat.mp3'), boom: new Audio('assets/audio/boom.mp3') };
let actx = null;

function play(name) {
  const a = sfx[name];
  a.currentTime = 0;
  a.play().catch(() => {});
}

function tone(freq, dur, type = 'square', vol = 0.15, slide = 0) {
  if (!actx) return;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, actx.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, actx.currentTime + dur);
  g.gain.setValueAtTime(vol, actx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
  o.connect(g).connect(actx.destination);
  o.start();
  o.stop(actx.currentTime + dur);
}

function noise(dur, vol = 0.2, freq = 3000) {
  if (!actx) return;
  const buf = actx.createBuffer(1, actx.sampleRate * dur, actx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = actx.createBufferSource();
  src.buffer = buf;
  const f = actx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  const g = actx.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(actx.destination);
  src.start();
}

// ---------- Persistent ----------
const save = JSON.parse(localStorage.getItem('panicKitchen') || '{"best":0,"cursor":-1,"theme":-1}');
function persist() {
  localStorage.setItem('panicKitchen', JSON.stringify(save));
}

// ---------- State ----------
let started = false;
let over = false;
let items = [];
let particles = [];
let pops = [];
let fires = [];
let rats = [];
let grease = [];
let fryers = [];
let plate = { x: 960, dir: 1, stack: [] };
let order = [];
let orderTime = 10;
let orderDuration = 10;
let score = 0;
let combo = 0;
let lives = 3;
let ordersServed = 0;
let ordersFailed = 0;
let plateFireTimer = 0;
let customerName = 'HUNGRY HANK';
let bossOrder = false;
let bossSkipped = false;
let bossBanner = 0;
let newRecord = false;
let modTimer = 15;
let mod = null;
let modBanner = 0;
let shake = 0;
let hitStop = 0;
let spawnTimer = 0;
let ratTimer = 4;
let greaseTimer = 3;
let mouse = { x: 0, y: 0, vx: 0, vy: 0, down: false };
let held = null;
let history = [];
let replay = null;
let flash = 0;
let unlockMsg = { text: '', t: 0 };

function newOrder() {
  bossBanner = 0;
  if (ordersServed % 3 !== 0) bossSkipped = false;
  bossOrder = ordersServed > 0 && ordersServed % 3 === 0 && !bossSkipped;
  const names = ['HUNGRY HANK', 'MAYOR MAYO', 'DR. PICKLE', 'TINA TATER'];
  customerName = bossOrder ? 'FOOD CRITIC' : names[ordersServed % names.length];
  const mids = bossOrder ? ['patty', 'cheese', 'lettuce', 'patty'] : ['patty'];
  if (!bossOrder) {
    const extra = Math.min(3, 1 + Math.floor(score / 900));
    for (let i = 0; i < extra; i++) mids.push(['patty', 'cheese', 'lettuce'][Math.floor(Math.random() * 3)]);
  }
  order = ['bun-bottom', ...mids, 'bun-top'];
  orderTime = 10 + Math.max(0, order.length - 4) * 1.5 + (bossOrder ? 3 : 0);
  orderDuration = orderTime;
  plate.stack = [];
  if (bossOrder) {
    bossBanner = 3;
    shake = 18;
    tone(260, 0.45, 'sawtooth', 0.18, 720);
    tone(520, 0.35, 'square', 0.12, 980);
  }
}

function reset() {
  started = true;
  over = false;
  items = [];
  particles = [];
  pops = [];
  fires = [];
  rats = [];
  grease = [];
  fryers = [{ x: 200, heat: 0 }, { x: 1720, heat: 0.3 }];
  score = 0;
  combo = 0;
  lives = 3;
  plate.x = 960;
  plate.dir = 1;
  plate.stack = [];
  held = null;
  mouse.vx = 0;
  mouse.vy = 0;
  shake = 0;
  hitStop = 0;
  flash = 0;
  modBanner = 0;
  unlockMsg = { text: '', t: 0 };
  ordersServed = 0;
  ordersFailed = 0;
  plateFireTimer = 0.8;
  newRecord = false;
  bossSkipped = false;
  bossBanner = 0;
  spawnTimer = 0;
  ratTimer = 4;
  greaseTimer = 3;
  modTimer = 15;
  mod = null;
  history = [];
  replay = null;
  newOrder();
}

function spawnItem(type, x, y) {
  const [w, h] = SIZE[type];
  items.push({
    type, x: x ?? 300 + Math.random() * 1320, y: y ?? -60,
    vx: (Math.random() - 0.5) * 600, vy: 100, rot: 0, vr: (Math.random() - 0.5) * 6, w, h, r: Math.min(w * 0.38, h * 0.48), fireCooldown: 0, ratCooldown: 0,
  });
}

function burst(x, y, color, n = 14, speed = 500) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random());
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6, max: 0.6, color, size: 6 + Math.random() * 10 });
  }
}

function pop(x, y, text, color = '#ffe600') {
  pops.push({ x, y, text, color, t: 0 });
}

// ---------- Input ----------
function toDesign(e) {
  const r = canvas.getBoundingClientRect();
  const px = (e.clientX - r.left) * view.dpr;
  const py = (e.clientY - r.top) * view.dpr;
  return { x: (px - view.ox) / view.s, y: (py - view.oy) / view.s };
}

canvas.addEventListener('mousedown', (e) => {
  if (!actx) {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    music.play().catch(() => {});
  }
  const p = toDesign(e);
  if (handleBadgeClick(p)) return;
  if (replay && p.x > 1430 && p.x < 1890 && p.y > 410 && p.y < 460) {
    saveClip();
    return;
  }
  if (!started || over) {
    reset();
    return;
  }
  mouse.down = true;
  // Extinguish fire or cool fryer
  for (const f of fires) {
    if (Math.hypot(f.x - p.x, f.y - p.y) < 60) {
      f.dead = true;
      noise(0.3, 0.25, 800);
      burst(f.x, f.y, '#ddd', 10, 300);
      score += 10;
      pop(f.x, f.y - 40, '+10 PUT OUT', '#9ff');
      return;
    }
  }
  for (const f of fryers) {
    if (Math.abs(f.x - p.x) < 110 && p.y > 720 && p.y < 900) {
      f.heat = Math.max(0, f.heat - 0.4);
      tone(300, 0.1, 'triangle');
      return;
    }
  }
  let best = null;
  let bestD = 110;
  for (const it of items) {
    const d = Math.hypot(it.x - p.x, it.y - p.y);
    if (d < bestD) {
      best = it;
      bestD = d;
    }
  }
  held = best;
  if (held) tone(600, 0.06);
});
addEventListener('mousemove', (e) => {
  const p = toDesign(e);
  mouse.vx = (p.x - mouse.x) * 60;
  mouse.vy = (p.y - mouse.y) * 60;
  mouse.x = p.x;
  mouse.y = p.y;
});
addEventListener('mouseup', () => {
  mouse.down = false;
  if (held) {
    held.vx = Math.max(-2500, Math.min(2500, mouse.vx));
    held.vy = Math.max(-2500, Math.min(2500, mouse.vy));
    held.vr = held.vx / 200;
    held = null;
    noise(0.1, 0.1, 1500);
  }
});
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && (over || !started)) {
    e.preventDefault();
    reset();
  }
});

// ---------- Badges ----------
function badgeRect(i) {
  const centers = [510, 675, 840, 1080, 1245, 1410];
  const r = 58;
  return { cx: centers[i], cy: 1005, r, x: centers[i] - r, y: 1005 - r, w: r * 2, h: r * 2 };
}

function handleBadgeClick(p) {
  for (let i = 0; i < UNLOCKS.length; i++) {
    const r = badgeRect(i);
    if (Math.hypot(p.x - r.cx, p.y - r.cy) <= r.r) {
      const u = UNLOCKS[i];
      if (save.best < u.need) {
        unlockMsg = { text: `LOCKED: ${u.need} PTS`, t: 1.5 };
        return true;
      }
      const key = u.kind;
      save[key] = save[key] === i ? -1 : i;
      persist();
      unlockMsg = { text: save[key] === i ? `${u.name} ON!` : `${u.name} OFF`, t: 1.5 };
      tone(880, 0.15, 'triangle', 0.2, 1320);
      return true;
    }
  }
  return false;
}

// ---------- Replay ----------
const replayCanvas = document.createElement('canvas');
replayCanvas.width = 480;
replayCanvas.height = 270;
const rctx = replayCanvas.getContext('2d');
let recorder = null;
let recordedChunks = [];

function recordSnapshot() {
  history.push({
    items: items.map((i) => [i.type, i.x, i.y, i.rot]),
    plateX: plate.x,
    stack: plate.stack.slice(),
    fires: fires.map((f) => [f.x, f.y]),
    rats: rats.map((r) => [r.x, r.y]),
  });
  if (history.length > 180) history.shift();
}

function triggerReplay() {
  if (replay || history.length < 60) return;
  replay = { frames: history.slice(), i: 0 };
  recordedChunks = [];
  try {
    recorder = new MediaRecorder(replayCanvas.captureStream(30), { mimeType: 'video/webm' });
    recorder.ondataavailable = (e) => recordedChunks.push(e.data);
    recorder.start();
  } catch (err) {
    recorder = null;
  }
}

function saveClip() {
  const download = () => {
    if (!recordedChunks.length) return;
    const url = URL.createObjectURL(new Blob(recordedChunks, { type: 'video/webm' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'panic-kitchen-clip.webm';
    a.click();
  };
  if (recorder && recorder.state === 'recording') {
    recorder.onstop = download;
    recorder.stop();
  } else {
    download();
  }
  pop(1660, 400, 'CLIP SAVED!', '#0f8');
}

function drawReplayFrame(f) {
  rctx.save();
  rctx.scale(0.25, 0.25);
  drawBackground(rctx);
  drawPlate(rctx, f.plateX, f.stack);
  for (const [x, y] of f.fires) drawFire(rctx, x, y, 1);
  for (const [x, y] of f.rats) drawSprite(rctx, 'rat', x, y, 130, 80, 0);
  for (const [t, x, y, r] of f.items) drawSprite(rctx, t, x, y, SIZE[t][0], SIZE[t][1], r);
  rctx.restore();
  rctx.fillStyle = '#f22';
  rctx.font = '28px "Luckiest Guy"';
  rctx.fillText('● REPLAY', 12, 34);
}

// ---------- Events ----------
function explodeFryer(f) {
  f.heat = 0;
  play('boom');
  shake = 40;
  hitStop = 0.12;
  flash = 0.3;
  burst(f.x, 800, '#ff6a00', 40, 1200);
  burst(f.x, 800, '#ffe600', 20, 900);
  for (const it of items) {
    const dx = it.x - f.x;
    const dy = it.y - 800;
    const d = Math.max(80, Math.hypot(dx, dy));
    const force = 2200000 / d;
    it.vx += (dx / d) * force * 0.002;
    it.vy += (dy / d) * force * 0.002 - 900;
  }
  for (let i = 0; i < 3; i++) fires.push({ x: STOVE.x1 + Math.random() * (STOVE.x2 - STOVE.x1), y: COUNTER_Y - 20, t: 0 });
  pop(f.x, 650, 'KABOOM!', '#f40');
  triggerReplay();
}

function failOrder() {
  lives--;
  ordersFailed++;
  if (bossOrder) bossSkipped = true;
  combo = 0;
  shake = 25;
  tone(200, 0.5, 'sawtooth', 0.2, 60);
  pop(960, 400, bossOrder ? 'VIP WALKED OUT!' : 'ORDER FAILED!', '#f33');
  if (lives <= 0) {
    over = true;
    newRecord = score > save.best;
    if (newRecord) {
      const old = save.best;
      save.best = score;
      persist();
      for (const u of UNLOCKS) {
        if (old < u.need && score >= u.need) unlockMsg = { text: `UNLOCKED ${u.name}!`, t: 3 };
      }
    }
  } else {
    newOrder();
  }
}

function landOnPlate(it) {
  const need = order[plate.stack.length];
  if (it.type === need) {
    plate.stack.push(it.type);
    it.dead = true;
    combo++;
    const pts = 50 * combo;
    score += pts;
    play('splat');
    hitStop = 0.05;
    shake = 8;
    burst(plate.x, plateTopY(), '#ffd34d', 10, 300);
    pop(plate.x, plateTopY() - 60, `+${pts}${combo > 1 ? ' x' + combo : ''}`);
    if (plate.stack.length === order.length) {
      const wasBossOrder = bossOrder;
      const bonus = Math.round(orderTime * (wasBossOrder ? 48 : 30));
      const tip = wasBossOrder ? 500 : 200;
      score += tip + bonus;
      ordersServed++;
      pop(960, 350, wasBossOrder ? `VIP SERVED! +${tip + bonus}` : `ORDER UP! +${tip + bonus}`, '#0f8');
      tone(660, 0.12, 'square', 0.15, 990);
      tone(990, 0.25, 'triangle', 0.15, 1480);
      burst(plate.x, plateTopY(), wasBossOrder ? '#ffe14a' : '#0f8', wasBossOrder ? 44 : 30, 700);
      shake = wasBossOrder ? 26 : 18;
      newOrder();
    }
  } else {
    it.vy = -900;
    it.vx = (Math.random() - 0.5) * 800;
    combo = 0;
    tone(150, 0.15, 'sawtooth', 0.15);
    pop(plate.x, plateTopY() - 60, 'WRONG!', '#f33');
  }
}

function plateTopY() {
  let y = COUNTER_Y - 20;
  for (const t of plate.stack) y -= SIZE[t][1] * 0.6;
  return y;
}

// ---------- Update ----------
function update(dt) {
  if (unlockMsg.t > 0) unlockMsg.t -= dt;
  shake *= 0.88;
  flash = Math.max(0, flash - dt);
  if (replay) {
    replay.i += 1;
    if (replay.i < replay.frames.length) drawReplayFrame(replay.frames[replay.i]);
    if (replay.i > replay.frames.length + 90) {
      if (recorder && recorder.state === 'recording') recorder.stop();
      replay = null;
    }
  }
  for (const p of pops) p.t += dt;
  pops = pops.filter((p) => p.t < 1.2);
  bossBanner = Math.max(0, bossBanner - dt);
  if (!started || over) return;
  if (hitStop > 0) {
    hitStop -= dt;
    return;
  }
  const speed = mod === 'DOUBLE SPEED' ? 1.7 : 1;
  dt *= speed;
  const gravity = mod === 'LOW GRAVITY' ? 700 : 2200;
  const friction = mod === 'SLIPPERY FLOORS' ? 0.998 : 0.9;

  // Modifiers
  modTimer -= dt / speed;
  if (modTimer <= 0) {
    modTimer = 15;
    let next = mod;
    while (next === mod) next = MODS[Math.floor(Math.random() * MODS.length)];
    mod = next;
    modBanner = 2.5;
    shake = 35;
    tone(120, 0.6, 'sawtooth', 0.25, 400);
    tone(240, 0.6, 'square', 0.12, 800);
  }
  modBanner -= dt;

  // Order timer
  orderTime -= dt / speed;
  if (orderTime <= 0) failOrder();

  // Plate slides
  plate.x += plate.dir * (180 + score * 0.04) * dt;
  if (plate.x > 1350 || plate.x < 570) plate.dir *= -1;

  // Keep the next required piece available even if the counter is crowded.
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnTimer = 0.9;
    const need = order[plate.stack.length];
    const hasNeed = items.some((i) => i.type === need);
    if (items.length >= 9 && !hasNeed) {
      const replaceAt = items.findIndex((i) => i !== held && i.type !== need);
      if (replaceAt >= 0) items.splice(replaceAt, 1);
    }
    if (items.length < 9) {
      spawnItem(!hasNeed || Math.random() < 0.5 ? need : TYPES[Math.floor(Math.random() * 5)]);
    }
  }

  // Items
  for (const it of items) {
    it.fireCooldown = Math.max(0, it.fireCooldown - dt);
    it.ratCooldown = Math.max(0, it.ratCooldown - dt);
    if (it === held) {
      it.vx = (mouse.x - it.x) * 20;
      it.vy = (mouse.y - it.y) * 20;
    } else {
      it.vy += gravity * dt;
    }
    const prevY = it.y;
    it.x += it.vx * dt;
    it.y += it.vy * dt;
    it.rot += it.vr * dt;
    if (it === held) continue;
    // Plate landing
    const top = plateTopY();
    if (it.vy > 0 && prevY <= top && it.y >= top - 10 && Math.abs(it.x - plate.x) < 110) {
      landOnPlate(it);
      continue;
    }
    // Counter / floor
    const ground = it.x > 120 && it.x < 1800 ? COUNTER_Y : FLOOR;
    if (it.y + it.h / 2 > ground) {
      it.y = ground - it.h / 2;
      if (it.vy > 300) noise(0.05, 0.06, 900);
      it.vy *= -0.55;
      it.vx *= friction;
      it.vr *= 0.8;
      it.rot *= 0.85;
    }
    if (it.x < 60 || it.x > 1860) {
      it.x = Math.max(60, Math.min(1860, it.x));
      it.vx *= -0.8;
    }
    if (it.y < -400) it.vy = Math.abs(it.vy) * 0.3;
    // Fire contact launches
    for (const f of fires) {
      if (it.fireCooldown <= 0 && Math.hypot(f.x - it.x, f.y - it.y) < 70) {
        it.fireCooldown = 0.65;
        it.vy = -1300;
        it.vx += (Math.random() - 0.5) * 900;
        burst(it.x, it.y, '#f80', 6, 300);
        break;
      }
    }
  }
  // Ingredients bump and rebound instead of ghosting through each other.
  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    if (a.dead || a === held) continue;
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      if (b.dead || b === held) continue;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let dist = Math.hypot(dx, dy);
      const minDist = a.r + b.r;
      if (dist >= minDist) continue;
      if (dist < 0.001) {
        dx = 1;
        dy = 0;
        dist = 1;
      }
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = minDist - dist;
      a.x -= nx * overlap * 0.5;
      a.y -= ny * overlap * 0.5;
      b.x += nx * overlap * 0.5;
      b.y += ny * overlap * 0.5;
      const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relative < 0) {
        const impulse = -(1 + 0.62) * relative * 0.5;
        a.vx -= nx * impulse;
        a.vy -= ny * impulse;
        b.vx += nx * impulse;
        b.vy += ny * impulse;
        a.vr -= nx * impulse * 0.012;
        b.vr += nx * impulse * 0.012;
      }
    }
  }
  items = items.filter((i) => !i.dead && i.y < H + 200);

  // Grease drops
  greaseTimer -= dt;
  if (greaseTimer <= 0) {
    greaseTimer = 2.5 + Math.random() * 2;
    grease.push({ x: STOVE.x1 + Math.random() * (STOVE.x2 - STOVE.x1), y: -20, vy: 0 });
  }
  for (const g of grease) {
    g.vy += gravity * 0.6 * dt;
    g.y += g.vy * dt;
    if (g.y > COUNTER_Y - 20) {
      g.dead = true;
      fires.push({ x: g.x, y: COUNTER_Y - 20, t: 0 });
      noise(0.4, 0.2, 2500);
      burst(g.x, g.y, '#ff0', 8, 300);
    }
  }
  grease = grease.filter((g) => !g.dead);

  // Fires spread
  let plateInFire = false;
  for (const f of fires) {
    f.t += dt;
    if (f.t > 4 && fires.length < 10) {
      f.t = 0;
      fires.push({ x: Math.max(STOVE.x1, Math.min(STOVE.x2, f.x + (Math.random() < 0.5 ? -90 : 90))), y: f.y, t: 0 });
      noise(0.2, 0.1, 2000);
    }
    if (Math.abs(f.x - plate.x) < 80) plateInFire = true;
  }
  if (plateInFire) {
    plateFireTimer -= dt;
    if (plateFireTimer <= 0) {
      score = Math.max(0, score - 8);
      combo = 0;
      plateFireTimer = 1;
      pop(plate.x, plateTopY() - 90, '-8 FIRE DAMAGE', '#ff6734');
    }
  } else {
    plateFireTimer = 0.8;
  }
  fires = fires.filter((f) => !f.dead);

  // Fryers
  for (const f of fryers) {
    f.heat += dt * (0.06 + fires.length * 0.01);
    if (f.heat >= 1) explodeFryer(f);
  }

  // Rats
  ratTimer -= dt;
  if (ratTimer <= 0) {
    ratTimer = mod === 'FLYING RATS' ? 1.2 : 3 + Math.random() * 3;
    const dir = Math.random() < 0.5 ? 1 : -1;
    rats.push({ x: dir > 0 ? -100 : 2020, y: COUNTER_Y - 40, dir, fly: mod === 'FLYING RATS', t: 0 });
    tone(1800, 0.08, 'square', 0.05, 2400);
  }
  for (const r of rats) {
    r.t += dt;
    r.x += r.dir * 520 * dt;
    if (r.fly) r.y = 500 + Math.sin(r.t * 4) * 250;
    for (const it of items) {
      if (it !== held && it.ratCooldown <= 0 && Math.hypot(it.x - r.x, it.y - r.y) < 90) {
        it.ratCooldown = 0.55;
        it.vy = -1200;
        it.vx = r.dir * 700;
        it.vr = r.dir * 10;
        shake = Math.max(shake, 10);
        burst(it.x, it.y, '#aaa', 6, 300);
      }
    }
  }
  rats = rats.filter((r) => r.x > -200 && r.x < 2120);

  for (const p of particles) {
    p.vy += 1200 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  particles = particles.filter((p) => p.life > 0);
  recordSnapshot();
}

// ---------- Drawing ----------
function drawSprite(c, name, x, y, w, h, rot) {
  const img = imgs[name];
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  if (img.complete && img.naturalWidth) {
    const ar = img.naturalWidth / img.naturalHeight;
    const dw = Math.max(w, h * ar);
    c.drawImage(img, -dw / 2, -dw / ar / 2, dw, dw / ar);
  } else {
    c.fillStyle = '#c84';
    c.fillRect(-w / 2, -h / 2, w, h);
  }
  c.restore();
}

function drawBackground(c) {
  const bg = imgs['kitchen-bg'];
  if (bg.complete && bg.naturalWidth) {
    c.drawImage(bg, 0, 0, W, H);
  } else {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1b9aaa');
    g.addColorStop(1, '#0b4f5c');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.72)';
  c.shadowBlur = 20;
  c.shadowOffsetY = 12;
  const metal = c.createLinearGradient(0, COUNTER_Y - 10, 0, COUNTER_Y + 26);
  metal.addColorStop(0, '#f4f3e8');
  metal.addColorStop(0.18, '#8495a0');
  metal.addColorStop(0.55, '#293c4a');
  metal.addColorStop(1, '#101b25');
  c.fillStyle = metal;
  c.strokeStyle = '#090e14';
  c.lineWidth = 11;
  c.beginPath();
  c.roundRect(220, COUNTER_Y - 12, 1480, 38, 12);
  c.fill();
  c.stroke();
  c.shadowColor = 'transparent';
  c.fillStyle = '#ff5a1f';
  c.fillRect(STOVE.x1, COUNTER_Y - 8, STOVE.x2 - STOVE.x1, 5);
  c.restore();
}

function drawPlate(c, x, stack) {
  c.fillStyle = '#fff';
  c.strokeStyle = '#000';
  c.lineWidth = 6;
  c.beginPath();
  c.ellipse(x, COUNTER_Y - 10, 120, 18, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  let y = COUNTER_Y - 20;
  for (const t of stack) {
    const [w, h] = SIZE[t];
    drawSprite(c, t, x, y - h * 0.3, w, h, 0);
    y -= h * 0.6;
  }
}

function drawFire(c, x, y, t) {
  const phase = performance.now() / 95 + x * 0.03;
  const flick = Math.sin(phase) * 12;
  c.save();
  c.lineJoin = 'round';
  c.lineWidth = 8;
  c.strokeStyle = '#180b10';
  c.fillStyle = '#ff3b16';
  c.beginPath();
  c.moveTo(x - 39, y);
  c.quadraticCurveTo(x - 58, y - 48 - flick, x - 28, y - 68);
  c.quadraticCurveTo(x - 31, y - 99 - flick, x - 7, y - 112 - flick * 0.5);
  c.quadraticCurveTo(x - 9, y - 80, x + 4, y - 74);
  c.quadraticCurveTo(x + 26, y - 94 - flick, x + 31, y - 115 - flick);
  c.quadraticCurveTo(x + 52, y - 77, x + 35, y - 51);
  c.quadraticCurveTo(x + 59, y - 27, x + 39, y);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = '#ffd42a';
  c.beginPath();
  c.moveTo(x - 23, y - 2);
  c.quadraticCurveTo(x - 39, y - 37, x - 14, y - 54 - flick * 0.35);
  c.quadraticCurveTo(x - 8, y - 34, x + 2, y - 30);
  c.quadraticCurveTo(x + 17, y - 51 - flick * 0.3, x + 21, y - 70);
  c.quadraticCurveTo(x + 39, y - 35, x + 22, y - 2);
  c.closePath();
  c.fill();
  c.strokeStyle = '#a51d0d';
  c.lineWidth = 4;
  c.stroke();
  c.fillStyle = '#fff39a';
  c.beginPath();
  c.ellipse(x + 1, y - 15, 8, 15, -0.2, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function text(str, x, y, size, color = '#fff', align = 'center', font = 'Luckiest Guy') {
  ctx.font = `${size}px "${font}"`;
  ctx.textAlign = align;
  ctx.lineWidth = size / 6;
  ctx.strokeStyle = '#000';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawCustomerCard() {
  ctx.save();
  ctx.fillStyle = bossOrder ? '#681f24' : 'rgba(9,24,39,0.94)';
  ctx.strokeStyle = bossOrder ? '#ff4b34' : '#ffc94b';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(340, 28, 168, 140, 20);
  ctx.fill();
  ctx.stroke();
  // Tiny expressive drive-thru customer portrait.
  ctx.fillStyle = '#ffc37d';
  ctx.strokeStyle = '#080d14';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(378, 91, 31, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = bossOrder ? '#6f2024' : '#49301e';
  ctx.beginPath();
  ctx.moveTo(347, 81);
  ctx.quadraticCurveTo(344, 46, 380, 48);
  ctx.quadraticCurveTo(410, 51, 408, 78);
  ctx.lineTo(398, 70);
  ctx.lineTo(391, 79);
  ctx.lineTo(381, 69);
  ctx.lineTo(368, 81);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (const eyeX of [368, 389]) {
    ctx.fillStyle = '#fffdf0';
    ctx.beginPath();
    ctx.ellipse(eyeX, 90, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#080d14';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(eyeX + (bossOrder ? 1 : 2), 91, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#21110d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(364, 111);
  ctx.quadraticCurveTo(379, bossOrder ? 101 : 125, 394, 111);
  ctx.stroke();
  ctx.fillStyle = bossOrder ? '#ffe14a' : '#fff';
  ctx.font = '800 15px "Rubik"';
  ctx.textAlign = 'center';
  ctx.fillText(customerName, 450, 92, 91);
  ctx.font = '800 13px "Rubik"';
  ctx.fillStyle = bossOrder ? '#fff2a2' : '#83eaff';
  ctx.fillText(bossOrder ? 'VIP • DOUBLE TIP' : `CUSTOMER #${ordersServed + 1}`, 450, 119, 100);
  ctx.restore();
}

function drawHUD() {
  drawCustomerCard();
  // Cream-and-blue order ticket, framed like a comic arcade cabinet.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#0b1522';
  ctx.strokeStyle = '#04070b';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(520, 20, 1040, 144, 24);
  ctx.fill();
  ctx.stroke();
  ctx.shadowColor = 'transparent';
  const ticket = ctx.createLinearGradient(0, 30, 0, 152);
  ticket.addColorStop(0, '#f8fff9');
  ticket.addColorStop(1, '#b8d8e9');
  ctx.fillStyle = ticket;
  ctx.strokeStyle = '#57c9ff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(536, 32, 1008, 118, 16);
  ctx.fill();
  ctx.stroke();
  text('ORDER!', 574, 67, 26, '#e63620', 'left');
  order.forEach((t, i) => {
    const x = 640 + i * 140;
    ctx.globalAlpha = i < plate.stack.length ? 0.32 : 1;
    drawSprite(ctx, t, x, 96, 88, 48, 0);
    ctx.globalAlpha = 1;
    if (i < plate.stack.length) {
      ctx.fillStyle = '#1bd585';
      ctx.strokeStyle = '#07141b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x + 34, 124, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      text('✓', x + 34, 131, 18, '#06271a');
    }
    if (i === plate.stack.length) {
      ctx.strokeStyle = '#f22';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(x - 52, 45, 104, 88, 12);
      ctx.stroke();
    }
  });
  if (bossOrder) {
    ctx.fillStyle = '#d92621';
    ctx.strokeStyle = '#64100d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(1395, 42, 130, 32, 12);
    ctx.fill();
    ctx.stroke();
    text('VIP ×2 TIP', 1460, 65, 17, '#fff6a5');
  }
  const frac = Math.max(0, orderTime / orderDuration);
  ctx.fillStyle = '#05090f';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(1610, 24, 252, 132, 22);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8c1010';
  ctx.beginPath();
  ctx.roundRect(1624, 40, 224, 98, 14);
  ctx.fill();
  const blink = orderTime < 3 && Math.floor(performance.now() / 180) % 2 === 0;
  const glow = blink ? '#fff39a' : frac < 0.3 ? '#ff3030' : '#ff4d40';
  ctx.shadowColor = glow;
  ctx.shadowBlur = 18;
  text(orderTime.toFixed(1), 1736, 111, 64, glow, 'center', 'Luckiest Guy');
  ctx.shadowColor = 'transparent';
  text('SECONDS', 1736, 148, 18, '#ffd2bc', 'center', 'Rubik');
  const barW = 980;
  ctx.fillStyle = '#111a22';
  ctx.beginPath();
  ctx.roundRect(540, 151, barW, 18, 9);
  ctx.fill();
  ctx.fillStyle = frac < 0.3 ? '#fa3829' : bossOrder ? '#ff69ae' : '#ffd637';
  ctx.beginPath();
  ctx.roundRect(544, 155, (barW - 8) * Math.min(1, frac), 10, 5);
  ctx.fill();
  ctx.restore();

  // Score plate and heart meter.
  ctx.fillStyle = 'rgba(7,14,24,0.86)';
  ctx.strokeStyle = '#f6b92f';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(28, 34, 300, 342, 24);
  ctx.fill();
  ctx.stroke();
  text('SCORE', 56, 76, 28, '#fff', 'left');
  text(`${score}`, 52, 143, 78, '#ffe14a', 'left');
  text(`BEST ${save.best}`, 54, 187, 27, '#c9eaff', 'left', 'Rubik');
  text('❤'.repeat(Math.max(0, lives)), 56, 249, 42, '#ff373b', 'left');
  if (combo > 1) text(`COMBO x${combo}`, 54, 301, 36, '#56f2ff', 'left');
  text(`BURGERS OUT  ${ordersServed}`, 54, 348, 23, '#fff', 'left', 'Rubik');
  ctx.fillStyle = 'rgba(7,14,24,0.82)';
  ctx.strokeStyle = '#ff6b2e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(1536, 192, 330, 84, 22);
  ctx.fill();
  ctx.stroke();
  text(mod ? mod : 'KITCHEN CALM', 1700, 226, 27, '#ffe35a');
  text(`NEXT CHAOS  ${Math.ceil(modTimer)}s`, 1700, 258, 20, '#fff', 'center', 'Rubik');
  // Fryer heat meters stay directly above each hazard.
  for (const f of fryers) {
    ctx.fillStyle = '#080b10';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(f.x - 82, 666, 164, 24, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = f.heat > 0.75 ? '#ff3424' : '#ffb52d';
    ctx.beginPath();
    ctx.roundRect(f.x - 77, 671, 154 * Math.max(0, Math.min(1, f.heat)), 14, 7);
    ctx.fill();
  }
}

function drawBadges() {
  UNLOCKS.forEach((u, i) => {
    const r = badgeRect(i);
    const unlocked = save.best >= u.need;
    const active = save[u.kind] === i;
    const grad = ctx.createRadialGradient(r.cx - 16, r.cy - 22, 5, r.cx, r.cy, r.r + 8);
    grad.addColorStop(0, active ? '#fff49a' : unlocked ? '#b9f8ff' : '#647886');
    grad.addColorStop(0.48, active ? '#ffae22' : unlocked ? '#168fc2' : '#34414b');
    grad.addColorStop(1, active ? '#e34512' : '#09131e');
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 15;
    ctx.shadowOffsetY = 7;
    ctx.beginPath();
    ctx.arc(r.cx, r.cy, r.r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 11;
    ctx.strokeStyle = '#07101a';
    ctx.stroke();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = active ? 8 : 6;
    ctx.strokeStyle = active ? '#fff047' : '#ffc94b';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r.cx, r.cy, r.r - 12, Math.PI * 1.08, Math.PI * 1.88);
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = unlocked ? '42px sans-serif' : '34px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(unlocked ? u.icon : '🔒', r.cx, r.cy + 2);
    if (active) {
      ctx.beginPath();
      ctx.arc(r.cx + 37, r.cy - 38, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#fff52d';
      ctx.fill();
      ctx.strokeStyle = '#10151b';
      ctx.lineWidth = 4;
      ctx.stroke();
      text('✓', r.cx + 37, r.cy - 29, 22, '#10151b');
    }
    ctx.restore();
  });
  if (unlockMsg.t > 0 && !over) {
    ctx.fillStyle = 'rgba(8,17,30,0.9)';
    ctx.strokeStyle = '#ffe14a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(690, 300, 540, 72, 20);
    ctx.fill();
    ctx.stroke();
    text(unlockMsg.text, 960, 348, 34, '#ffe14a');
  }
}

function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const sx = (Math.random() - 0.5) * shake;
  const sy = (Math.random() - 0.5) * shake;
  ctx.setTransform(view.s, 0, 0, view.s, view.ox + sx * view.s, view.oy + sy * view.s);
  if (!started) {
    const title = imgs['title-bg'];
    if (title.complete && title.naturalWidth) ctx.drawImage(title, 0, 0, W, H);
    else drawBackground(ctx);
    ctx.fillStyle = 'rgba(5,12,23,0.9)';
    ctx.strokeStyle = '#ffd846';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect(704, 850, 512, 70, 24);
    ctx.fill();
    ctx.stroke();
    text('CLICK ANYWHERE TO START!', 960, 897, 38, '#ffe34a');
    drawBadges();
    if (save.cursor >= 0) {
      ctx.font = '56px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(UNLOCKS[save.cursor].icon, mouse.x, mouse.y + 20);
    }
    canvas.style.cursor = save.cursor >= 0 ? 'none' : 'pointer';
    return;
  }
  drawBackground(ctx);
  for (const f of fryers) {
    const wob = f.heat > 0.75 ? (Math.random() - 0.5) * 10 : 0;
    drawSprite(ctx, 'fryer', f.x + wob, 780, 200, 180, 0);
  }
  drawPlate(ctx, plate.x, plate.stack);
  for (const f of fires) drawFire(ctx, f.x, f.y, f.t);
  for (const g of grease) {
    ctx.fillStyle = '#ffcc00';
    ctx.beginPath();
    ctx.arc(g.x, g.y, 14, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const it of items) {
    const ground = it.x > 120 && it.x < 1800 ? COUNTER_Y : FLOOR;
    const k = Math.max(0.3, 1 - (ground - it.y) / 800);
    ctx.globalAlpha = k;
    ctx.drawImage(shadowImg, it.x - 70 * k, ground - 10, 140 * k, 20);
    ctx.globalAlpha = 1;
  }
  for (const r of rats) {
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.scale(r.dir > 0 ? -1 : 1, 1);
    drawSprite(ctx, 'rat', 0, Math.sin(r.t * 30) * 4, 130, 80, 0);
    ctx.restore();
  }
  for (const it of items) drawSprite(ctx, it.type, it.x, it.y, it.w, it.h, it.rot);
  for (const p of particles) {
    ctx.globalAlpha = p.life / p.max;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  if (save.theme >= 0) {
    ctx.fillStyle = UNLOCKS[save.theme].tint;
    ctx.fillRect(0, 0, W, H);
  }
  if (flash > 0) {
    ctx.fillStyle = `rgba(255,240,200,${flash * 2})`;
    ctx.fillRect(0, 0, W, H);
  }
  for (const p of pops) {
    const e = 1 - (1 - Math.min(1, p.t / 0.6)) ** 3;
    ctx.globalAlpha = Math.max(0, 1 - p.t / 1.2);
    text(p.text, p.x, p.y - e * 80, 40 + e * 20, p.color);
  }
  ctx.globalAlpha = 1;
  if (started) drawHUD();
  if (modBanner > 0 && mod) {
    const s = 1 + Math.max(0, modBanner - 2) * 2;
    text(`⚠ ${mod} ⚠`, 960, 520, 120 * s, '#ff2a2a');
  }
  if (bossBanner > 0 && bossOrder) {
    ctx.fillStyle = 'rgba(70,8,18,0.9)';
    ctx.strokeStyle = '#ffe14a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(600, 386, 720, 112, 26);
    ctx.fill();
    ctx.stroke();
    text('VIP RUSH ORDER!', 960, 438, 66, '#ffe14a');
    text('FOOD CRITIC ON THE WAY • DOUBLE TIP', 960, 474, 25, '#fff', 'center', 'Rubik');
  }
  if (replay) {
    ctx.drawImage(replayCanvas, 1420, 130, 480, 270);
    ctx.strokeStyle = '#f22';
    ctx.lineWidth = 6;
    ctx.strokeRect(1420, 130, 480, 270);
    ctx.fillStyle = '#ffe600';
    ctx.fillRect(1430, 410, 460, 50);
    text('💾 SAVE CLIP', 1660, 448, 34, '#000');
  }
  if (!started) {
    text('PANIC KITCHEN', 960, 380, 160, '#ffe600');
    text('GREASE FIRE', 960, 480, 80, '#ff5a1f');
    text('CLICK ANYWHERE TO COOK!', 960, 620, 56, '#fff');
    text('Drag & fling ingredients onto the sliding plate in order • click fires & fryers to cool them', 960, 690, 30, '#fff', 'center', 'Rubik');
  }
  if (over) {
    ctx.fillStyle = 'rgba(3,8,17,0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#14283b';
    ctx.strokeStyle = '#070c13';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.roundRect(500, 255, 920, 560, 36);
    ctx.fill();
    ctx.stroke();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#ffcc36';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = '#bd2b23';
    ctx.beginPath();
    ctx.roundRect(526, 278, 868, 114, 25);
    ctx.fill();
    ctx.restore();
    text('SHIFT OVER!', 960, 359, 96, '#ffe14a');
    text(newRecord ? 'NEW KITCHEN RECORD!' : 'KITCHEN CLOSED', 960, 450, 44, newRecord ? '#72ffbd' : '#fff');
    text(`${score}`, 960, 548, 104, '#ffe14a');
    text('FINAL SCORE', 960, 585, 23, '#c9eaff', 'center', 'Rubik');
    text(`BURGERS SERVED  ${ordersServed}`, 760, 652, 34, '#fff', 'center', 'Rubik');
    text(`ORDERS MISSED  ${ordersFailed}     BEST  ${save.best}`, 1160, 652, 28, '#ffb5a5', 'center', 'Rubik');
    ctx.fillStyle = '#ffd334';
    ctx.strokeStyle = '#080d14';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(674, 700, 612, 78, 24);
    ctx.fill();
    ctx.stroke();
    text('SPACE OR CLICK TO CLOCK BACK IN', 980, 750, 34, '#131923');
  }
  drawBadges();
  // Custom cursor
  if (save.cursor >= 0) {
    ctx.font = '56px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(UNLOCKS[save.cursor].icon, mouse.x, mouse.y + 20);
  }
  canvas.style.cursor = save.cursor >= 0 ? 'none' : held ? 'grabbing' : 'grab';
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
