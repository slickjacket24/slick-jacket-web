const container = document.getElementById('game-container');
const canvas = document.createElement('canvas');
container.appendChild(canvas);
const ctx = canvas.getContext('2d');

const W = 720;
let H = 1280;
let scale = 1;
let dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  scale = window.innerWidth / W;
  H = window.innerHeight / scale;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';
}
window.addEventListener('resize', resize);
resize();

function loadImage(src) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
  return img;
}
const IMG = {
  bg: loadImage('assets/basement-bg.webp'),
  cage: loadImage('assets/bingo-cage.webp'),
  granny: loadImage('assets/demon-granny.webp'),
  boss: loadImage('assets/mega-nana-handbag.webp'),
  table: loadImage('assets/folding-table.webp'),
  pot: loadImage('assets/jackpot-pot.webp'),
};
const music = new Audio('assets/audio/haunted-bingo-loop.mp3');
music.loop = true;
music.volume = 0.5;
const hitSfx = new Audio('assets/audio/bumper-hit.mp3');
const blastSfx = new Audio('assets/audio/bingo-blast.mp3');
let audioCtx = null;

function playSfx(sound) {
  sound.currentTime = 0;
  const playback = sound.play();
  playback?.catch(() => {});
}
function beep(freq, dur, type = 'square', vol = 0.08) {
  if (!audioCtx) {
    return;
  }
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.5, audioCtx.currentTime + dur);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + dur);
}

const COLORS = ['#ff2bd6', '#2be8ff', '#ffd23b', '#5bff6a'];
const POWER_NAMES = { bomb: 'CANDY BOMB', twin: 'TWIN INK', barrier: 'CROCHET WALL' };

// shadow sprite
const shadowImg = document.createElement('canvas');
shadowImg.width = 64;
shadowImg.height = 32;
{
  const s = shadowImg.getContext('2d');
  const g = s.createRadialGradient(32, 16, 2, 32, 16, 32);
  g.addColorStop(0, 'rgba(0,0,0,0.5)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  s.fillStyle = g;
  s.scale(1, 0.5);
  s.fillRect(0, 0, 64, 64);
}

function loadBestScore() {
  try {
    return Math.max(0, Number(localStorage.getItem('gcb-best')) || 0);
  } catch {
    return 0;
  }
}
function saveBestScore(value) {
  try {
    localStorage.setItem('gcb-best', String(value));
  } catch {
    // The current run remains playable when storage is unavailable.
  }
}

let state = 'title';
let score = 0;
let best = loadBestScore();
let newRecord = false;
let jackpot = 100;
let wave = 0;
let waveTimer = 0;
let spawnQueue = 0;
let balls = [];
let enemies = [];
let shots = [];
let particles = [];
let pops = [];
let pickups = [];
let tables = [];
let card = new Array(9).fill(null);
let cardNumbers = new Array(9).fill(null);
let shockwaves = [];
let shake = 0;
let flash = 0;
let combo = 0;
let comboTimer = 0;
let power = null;
let powerTimer = 0;
let drag = null;
let time = 0;
let nextColor = 0;

function cageY() {
  return H - 170;
}

function approachScale() {
  return Math.max(0.8, Math.min(2.1, (H - 210) / 720));
}

function layoutTables() {
  if (H < W * 0.9) {
    tables = [
      { x: 72, y: H * 0.58, w: 160, h: 38 },
      { x: 488, y: H * 0.4, w: 160, h: 38 },
    ];
    return;
  }
  const mid = H * 0.5;
  tables = [
    { x: 90, y: mid - 120, w: 170, h: 40 },
    { x: 460, y: mid - 120, w: 170, h: 40 },
    { x: 275, y: mid + 40, w: 170, h: 40 },
  ];
}

function resetGame() {
  score = 0;
  jackpot = 100;
  wave = 1;
  waveTimer = 1;
  spawnQueue = 4 + wave * 2;
  balls = [];
  enemies = [];
  shots = [];
  pickups = [];
  particles = [];
  pops = [];
  shockwaves = [];
  card = new Array(9).fill(null);
  cardNumbers = new Array(9).fill(null);
  combo = 0;
  comboTimer = 0;
  power = null;
  powerTimer = 0;
  shake = 0;
  flash = 0;
  drag = null;
  newRecord = false;
  layoutTables();
}
layoutTables();
window.addEventListener('resize', layoutTables);

function changeJackpot(amount) {
  if (state !== 'play') {
    return;
  }
  jackpot = Math.max(0, jackpot + amount);
}

function burst(x, y, color, count = 14, speed = 300) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random());
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6, max: 0.6, color });
  }
}
function pop(x, y, text, color = '#fff') {
  pops.push({ x, y, text, color, t: 0 });
}
function shockwave(x, y, color, maxRadius = 110, duration = 0.45) {
  shockwaves.push({ x, y, color, radius: 8, maxRadius, life: duration, duration });
}

function startWave() {
  wave++;
  spawnQueue = 4 + wave * 2;
  if (wave % 4 === 0) {
    enemies.push({
      boss: true, x: W / 2, y: -80, r: 80, hp: 12 + wave * 2, shield: 6 + wave,
      vx: 90, speed: 52 * approachScale(), fire: 2, flash: 0,
    });
    pop(W / 2, H * 0.3, 'MEGA-NANA!', '#ff2bd6');
    shockwave(W / 2, H * 0.25, '#ff2bd6', Math.min(460, H * 0.7), 0.75);
    beep(145, 0.8, 'sawtooth', 0.14);
    shake = 20;
  } else {
    pop(W / 2, H * 0.3, 'WAVE ' + wave, '#ffd23b');
  }
}

function spawnGranny() {
  enemies.push({
    boss: false, x: 60 + Math.random() * (W - 120), y: -50, r: 38, hp: 1 + Math.floor(wave / 3),
    vx: (Math.random() - 0.5) * 80, speed: (40 + wave * 6 + Math.random() * 30) * approachScale(), fire: 1 + Math.random() * 3, flash: 0,
  });
}

function launch(dx, dy) {
  const len = Math.hypot(dx, dy);
  if (len < 15) {
    return;
  }
  const spd = Math.min(1500, 600 + len * 5);
  const angles = power === 'twin' ? [-0.15, 0.15] : [0];
  for (const off of angles) {
    const a = Math.atan2(dy, dx) + off;
    const color = nextColor;
    nextColor = Math.floor(Math.random() * COLORS.length);
    balls.push({
      x: W / 2, y: cageY() - 40, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
      r: 18, color, num: 1 + Math.floor(Math.random() * 75), life: 4, hits: 0, trail: [],
    });
  }
  beep(220, 0.15, 'sawtooth');
  shake = Math.max(shake, 4);
}

function toDesign(e) {
  return { x: e.clientX / scale, y: e.clientY / scale };
}
canvas.addEventListener('pointerdown', (e) => {
  if (!audioCtx) {
    try {
      if (window.AudioContext) {
        audioCtx = new window.AudioContext();
      }
    } catch {
      audioCtx = null;
    }
    const musicStart = music.play();
    musicStart?.catch(() => {});
  }
  if (state === 'over') {
    resetGame();
    state = 'play';
    return;
  }
  drag = { id: e.pointerId, start: toDesign(e), cur: toDesign(e) };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (drag && drag.id === e.pointerId) {
    drag.cur = toDesign(e);
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (!drag || drag.id !== e.pointerId) {
    return;
  }
  const dx = drag.cur.x - drag.start.x;
  const dy = drag.cur.y - drag.start.y;
  drag = null;
  if (dy > -15) {
    return;
  }
  if (state === 'title') {
    resetGame();
    state = 'play';
  }
  launch(dx, dy);
});
canvas.addEventListener('pointercancel', (e) => {
  if (drag && drag.id === e.pointerId) {
    drag = null;
  }
});
window.addEventListener('keydown', (e) => {
  if (e.code !== 'Space') {
    return;
  }
  e.preventDefault();
  if (state === 'over') {
    resetGame();
    state = 'play';
  }
});

function markCard(color, number) {
  const empty = card.map((c, i) => (c === null ? i : -1)).filter((i) => i >= 0);
  const idx = empty.length ? empty[Math.floor(Math.random() * empty.length)] : Math.floor(Math.random() * 9);
  card[idx] = color;
  cardNumbers[idx] = number;
  const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  for (const l of lines) {
    if (card[l[0]] !== null && card[l[0]] === card[l[1]] && card[l[1]] === card[l[2]]) {
      bingoBlast(COLORS[card[l[0]]]);
      card = new Array(9).fill(null);
      cardNumbers = new Array(9).fill(null);
      return;
    }
  }
}

function bingoBlast(color) {
  playSfx(blastSfx);
  shake = 35;
  flash = 1;
  shockwave(W / 2, H * 0.43, color, Math.hypot(W, H) * 0.7, 0.9);
  pop(W / 2, H * 0.4, 'BINGO BLAST!', color);
  for (const en of enemies) {
    en.hp -= en.boss ? 8 : 99;
    if (en.boss) {
      en.shield = 0;
    }
    burst(en.x, en.y, color, 20, 500);
  }
  shots = [];
  score += 500;
}

function damageEnemy(en, ball, dmg) {
  en.flash = 0.16;
  shockwave(en.x, en.y, en.boss ? '#2be8ff' : (ball ? COLORS[ball.color] : '#ff2bd6'), en.boss ? 90 : 52, 0.28);
  if (en.boss && en.shield > 0) {
    en.shield--;
    pop(en.x, en.y - 90, 'SHIELD ' + en.shield, '#2be8ff');
    return;
  }
  en.hp -= dmg;
  if (en.hp <= 0 && !en.dead) {
    en.dead = true;
    combo++;
    comboTimer = 1.5;
    const pts = (en.boss ? 1000 : 50) * combo + (ball ? ball.hits * 25 : 0);
    score += pts;
    pop(en.x, en.y, (ball && ball.hits ? 'TRICK SHOT ' : '') + '+' + pts, ball ? COLORS[ball.color] : '#fff');
    burst(en.x, en.y, ball ? COLORS[ball.color] : '#ff2bd6', en.boss ? 60 : 18, en.boss ? 600 : 350);
    shockwave(en.x, en.y, ball ? COLORS[ball.color] : '#ff2bd6', en.boss ? 180 : 100, en.boss ? 0.65 : 0.4);
    if (Math.random() < 0.15 || en.boss) {
      const kinds = Object.keys(POWER_NAMES);
      pickups.push({ x: en.x, y: en.y, kind: kinds[Math.floor(Math.random() * kinds.length)], t: 6 });
    }
  }
}

function updateVisualEffects(dt) {
  for (const w of shockwaves) {
    w.life -= dt;
    const progress = 1 - Math.max(0, w.life) / w.duration;
    w.radius = 8 + (w.maxRadius - 8) * progress;
  }
  shockwaves = shockwaves.filter((w) => w.life > 0);
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.life -= dt;
  }
  particles = particles.filter((p) => p.life > 0);
  for (const p of pops) {
    p.t += dt;
  }
  pops = pops.filter((p) => p.t < 1.2);
}

function update(dt) {
  time += dt;
  shake = Math.max(0, shake - dt * 60);
  flash = Math.max(0, flash - dt * 2);
  comboTimer -= dt;
  if (comboTimer <= 0) {
    combo = 0;
  }
  if (power) {
    powerTimer -= dt;
    if (powerTimer <= 0) {
      power = null;
    }
  }
  if (state === 'over') {
    updateVisualEffects(dt);
    return;
  }

  if (state === 'play') {
    waveTimer -= dt;
    if (spawnQueue > 0 && waveTimer <= 0) {
      spawnGranny();
      spawnQueue--;
      waveTimer = Math.max(0.4, 1.4 - wave * 0.08);
    }
    if (spawnQueue === 0 && enemies.length === 0 && waveTimer <= 0) {
      startWave();
      waveTimer = 1.5;
    }
  }

  for (const b of balls) {
    b.life -= dt;
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 8) {
      b.trail.shift();
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < b.r || b.x > W - b.r) {
      b.vx *= -1;
      b.x = Math.max(b.r, Math.min(W - b.r, b.x));
      b.hits++;
    }
    if (b.y < 70 + b.r) {
      b.vy = Math.abs(b.vy);
      b.hits++;
    }
    for (const t of tables) {
      const cx = Math.max(t.x, Math.min(t.x + t.w, b.x));
      const cy = Math.max(t.y, Math.min(t.y + t.h, b.y));
      const dx = b.x - cx;
      const dy = b.y - cy;
      if (dx * dx + dy * dy < b.r * b.r) {
        if (Math.abs(dx) > Math.abs(dy)) {
          const side = dx === 0 ? (b.vx >= 0 ? -1 : 1) : Math.sign(dx);
          b.vx = side * Math.abs(b.vx);
          b.x = cx + side * b.r;
        } else {
          const side = dy === 0 ? (b.vy >= 0 ? -1 : 1) : Math.sign(dy);
          b.vy = side * Math.abs(b.vy);
          b.y = cy + side * b.r;
        }
        b.hits++;
        shockwave(b.x, b.y, '#ffd23b', 42, 0.24);
        burst(b.x, b.y, '#ffd23b', 6, 200);
        beep(600, 0.06);
        shake = Math.max(shake, 3);
      }
    }
    for (const en of enemies) {
      if (en.dead) {
        continue;
      }
      const dx = b.x - en.x;
      const dy = b.y - en.y;
      const d = Math.hypot(dx, dy);
      if (d < b.r + en.r) {
        const nx = d > 0.001 ? dx / d : 0;
        const ny = d > 0.001 ? dy / d : -1;
        const dot = b.vx * nx + b.vy * ny;
        b.vx -= 2 * dot * nx;
        b.vy -= 2 * dot * ny;
        b.x = en.x + nx * (b.r + en.r + 1);
        b.y = en.y + ny * (b.r + en.r + 1);
        playSfx(hitSfx);
        shake = Math.max(shake, en.boss ? 12 : 8);
        damageEnemy(en, b, 1);
        markCard(b.color, b.num);
        if (power === 'bomb') {
          burst(b.x, b.y, '#ff8a2b', 30, 450);
          for (const o of enemies) {
            if (o !== en && Math.hypot(o.x - b.x, o.y - b.y) < 150) {
              damageEnemy(o, b, 2);
            }
          }
        }
      }
    }
    for (const p of pickups) {
      if (p.t <= 0) {
        continue;
      }
      if (Math.hypot(p.x - b.x, p.y - b.y) < 50) {
        power = p.kind;
        powerTimer = 10;
        p.t = 0;
        pop(p.x, p.y, POWER_NAMES[p.kind], '#5bff6a');
        beep(880, 0.3, 'triangle', 0.12);
      }
    }
  }
  balls = balls.filter((b) => b.life > 0 && b.y < H + 50);

  for (const en of enemies) {
    en.flash = Math.max(0, en.flash - dt);
    en.y += en.speed * dt;
    en.x += en.vx * dt;
    if (en.x < en.r || en.x > W - en.r) {
      en.vx *= -1;
    }
    en.fire -= dt;
    if (en.fire <= 0 && en.y > 40 && state === 'play') {
      en.fire = en.boss ? 1.2 : 3 + Math.random() * 3;
      const a = Math.atan2(cageY() - en.y, W / 2 - en.x);
      shots.push({ x: en.x, y: en.y + 10, vx: Math.cos(a) * 280, vy: Math.sin(a) * 280, laser: Math.random() < 0.5 });
    }
    if (en.y > cageY() - 40 && !en.dead) {
      en.dead = true;
      const stolen = en.boss ? 40 : 10;
      changeJackpot(-stolen);
      pop(en.x, en.y, '-$' + stolen, '#ff3b3b');
      burst(en.x, en.y, '#ffd23b', 25, 400);
      shake = 25;
      beep(120, 0.4, 'sawtooth', 0.15);
    }
  }
  enemies = enemies.filter((e) => !e.dead && e.hp > 0);

  for (const s of shots) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (power === 'barrier' && s.vy > 0 && s.y > cageY() - 120) {
      s.vy *= -1;
      s.vx *= -1;
      s.reflected = true;
      beep(1000, 0.05);
    }
    if (s.reflected) {
      for (const en of enemies) {
        if (Math.hypot(en.x - s.x, en.y - s.y) < en.r) {
          damageEnemy(en, null, 1);
          s.dead = true;
        }
      }
    } else if (Math.hypot(s.x - W / 2, s.y - cageY()) < 70) {
      s.dead = true;
      changeJackpot(-3);
      shake = 10;
      burst(s.x, s.y, '#ff3b3b', 10);
    }
  }
  shots = shots.filter((s) => !s.dead && s.y > -20 && s.y < H + 20);
  for (const p of pickups) {
    p.t -= dt;
  }
  pickups = pickups.filter((p) => p.t > 0);

  updateVisualEffects(dt);

  if (state === 'play' && jackpot <= 0) {
    jackpot = 0;
    state = 'over';
    time = 0;
    shake = 40;
    if (score > best) {
      best = score;
      newRecord = true;
      saveBestScore(best);
    }
  }
}

function drawFoldingTable(t) {
  ctx.save();
  ctx.strokeStyle = '#a8b5c8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(t.x + 24, t.y + t.h - 4);
  ctx.lineTo(t.x + 15, t.y + t.h + 12);
  ctx.moveTo(t.x + t.w - 24, t.y + t.h - 4);
  ctx.lineTo(t.x + t.w - 15, t.y + t.h + 12);
  ctx.stroke();
  ctx.fillStyle = '#362047';
  ctx.fillRect(t.x + 5, t.y + t.h - 5, t.w - 10, 9);
  ctx.fillStyle = '#b6a984';
  ctx.fillRect(t.x, t.y, t.w, t.h - 7);
  ctx.fillStyle = '#e5d7b2';
  ctx.fillRect(t.x + 5, t.y + 4, t.w - 10, t.h - 15);
  ctx.strokeStyle = '#ff2bd6';
  ctx.lineWidth = 3;
  ctx.strokeRect(t.x + 1.5, t.y + 1.5, t.w - 3, t.h - 10);
  ctx.strokeStyle = 'rgba(77, 46, 94, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(t.x + t.w / 2, t.y + 5);
  ctx.lineTo(t.x + t.w / 2, t.y + t.h - 12);
  ctx.stroke();
  ctx.restore();
}

function drawImg(img, x, y, w) {
  if (!img.complete || !img.naturalWidth) {
    return;
  }
  const h = w * (img.naturalHeight / img.naturalWidth);
  ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
}

function neonText(text, x, y, size, color, font = 'Bungee') {
  ctx.save();
  ctx.font = `${size}px ${font}`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size / 6;
  ctx.strokeStyle = '#1a0326';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = Math.max(4, size * 0.22);
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawCard() {
  const landscape = H < W * 0.9;
  const size = landscape ? 42 : 90;
  const ox = landscape ? 22 : W / 2 - size * 1.5;
  const oy = landscape ? H * 0.19 : H * 0.22;
  const boardW = size * 3;
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = 'rgba(22, 5, 43, 0.88)';
  ctx.fillRect(ox - 10, oy - 17, boardW + 20, boardW + 27);
  ctx.strokeStyle = 'rgba(255, 210, 59, 0.9)';
  ctx.lineWidth = landscape ? 2 : 3;
  ctx.strokeRect(ox - 10, oy - 17, boardW + 20, boardW + 27);
  neonText('BINGO CARD', ox + boardW / 2, oy - 4, landscape ? 10 : 17, '#ffd23b', 'Chakra Petch');
  for (let i = 0; i < 9; i++) {
    const x = ox + (i % 3) * size;
    const y = oy + Math.floor(i / 3) * size;
    ctx.fillStyle = 'rgba(6, 1, 18, 0.72)';
    ctx.fillRect(x + 3, y + 3, size - 6, size - 6);
    ctx.strokeStyle = card[i] === null ? 'rgba(255, 43, 214, 0.75)' : COLORS[card[i]];
    ctx.lineWidth = landscape ? 2 : 3;
    ctx.strokeRect(x + 3, y + 3, size - 6, size - 6);
    if (card[i] !== null) {
      const cx = x + size / 2;
      const cy = y + size / 2;
      ctx.fillStyle = COLORS[card[i]];
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#25123a';
      ctx.font = `bold ${landscape ? 9 : 18}px Chakra Petch`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cardNumbers[i] ?? '', cx, cy + 1);
      ctx.textBaseline = 'alphabetic';
    }
  }
  ctx.restore();
}

function drawBall(x, y, r, color, num) {
  ctx.drawImage(shadowImg, x - r, y + r * 0.6, r * 2, r);
  ctx.save();
  ctx.shadowColor = COLORS[color];
  ctx.shadowBlur = 10;
  ctx.fillStyle = COLORS[color];
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.61, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a0326';
  ctx.font = `bold ${r * 0.68}px Bungee`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(num, x, y + 1);
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.35, y - r * 0.44, r * 0.2, r * 0.1, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

function render() {
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  ctx.save();
  ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  if (IMG.bg.complete && IMG.bg.naturalWidth) {
    const s = Math.max(W / IMG.bg.naturalWidth, H / IMG.bg.naturalHeight);
    ctx.drawImage(IMG.bg, (W - IMG.bg.naturalWidth * s) / 2, (H - IMG.bg.naturalHeight * s) / 2, IMG.bg.naturalWidth * s, IMG.bg.naturalHeight * s);
  } else {
    ctx.fillStyle = '#2a0640';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.fillStyle = 'rgba(20,0,40,0.35)';
  ctx.fillRect(0, 0, W, H);
  drawCard();

  for (const t of tables) {
    drawFoldingTable(t);
  }
  for (const w of shockwaves) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, w.life / w.duration) * 0.8;
    ctx.strokeStyle = w.color;
    ctx.lineWidth = Math.max(2, 12 * (w.life / w.duration));
    ctx.shadowColor = w.color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (const p of pickups) {
    const bob = Math.sin(time * 6 + p.x) * 5;
    const color = p.kind === 'bomb' ? '#ff8a2b' : p.kind === 'twin' ? '#2be8ff' : '#5bff6a';
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.t * 2);
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.fillStyle = 'rgba(20, 5, 38, 0.9)';
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    neonText(p.kind === 'bomb' ? 'B' : p.kind === 'twin' ? '2X' : 'W', p.x, p.y + bob + 9, 20, color);
  }
  for (const en of enemies) {
    ctx.drawImage(shadowImg, en.x - en.r, en.y + en.r * 0.8, en.r * 2, en.r * 0.8);
    ctx.save();
    ctx.shadowColor = en.boss ? '#ff2bd6' : '#ff3b3b';
    ctx.shadowBlur = 12;
    drawImg(en.boss ? IMG.boss : IMG.granny, en.x, en.y + Math.sin(time * 8 + en.x) * 3, en.r * 2.4);
    if (en.flash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = en.flash / 0.16 * 0.35;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(en.x, en.y, en.r * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (en.boss) {
      if (en.shield > 0) {
        ctx.save();
        ctx.globalAlpha = 0.75 + Math.sin(time * 10) * 0.2;
        ctx.strokeStyle = '#2be8ff';
        ctx.lineWidth = 5;
        ctx.shadowColor = '#2be8ff';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(en.x, en.y, en.r + 15, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      const barX = en.x - 62;
      const barY = en.y - en.r - 32;
      ctx.fillStyle = 'rgba(15, 2, 28, 0.9)';
      ctx.fillRect(barX - 2, barY - 2, 124, 12);
      ctx.fillStyle = '#ff2bd6';
      ctx.fillRect(barX, barY, 120 * Math.max(0, en.hp) / (12 + wave * 2), 8);
      if (en.shield > 0) {
        ctx.fillStyle = '#2be8ff';
        ctx.fillRect(barX, barY + 9, 120 * en.shield / (6 + wave), 4);
      }
      if (en.y > 70) {
        neonText('MEGA-NANA', en.x, barY - 8, 15, '#ff2bd6');
      }
    } else if (en.hp > 1) {
      ctx.fillStyle = 'rgba(15, 2, 28, 0.8)';
      ctx.fillRect(en.x - 22, en.y - en.r - 12, 44, 6);
      ctx.fillStyle = '#5bff6a';
      ctx.fillRect(en.x - 22, en.y - en.r - 12, 44 * en.hp / (1 + Math.floor(wave / 3)), 6);
    }
  }
  for (const s of shots) {
    const color = s.reflected ? '#5bff6a' : s.laser ? '#ff3b3b' : '#fff';
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = s.laser ? 5 : 3;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.055, s.y - s.vy * 0.055);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.laser ? 6 : 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (power === 'barrier') {
    ctx.strokeStyle = 'rgba(91,255,106,0.7)';
    ctx.lineWidth = 6;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(0, cageY() - 120);
    ctx.lineTo(W, cageY() - 120);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const b of balls) {
    for (let i = 0; i < b.trail.length; i++) {
      const trail = b.trail[i];
      const alpha = (i + 1) / b.trail.length * 0.25;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = COLORS[b.color];
      ctx.beginPath();
      ctx.arc(trail.x, trail.y, b.r * (0.18 + i / b.trail.length * 0.28), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawBall(b.x, b.y, b.r, b.color, b.num);
  }
  drawImg(IMG.pot, W / 2 + 180, cageY() + 40, 150);
  ctx.save();
  ctx.translate(W / 2, cageY());
  ctx.rotate(Math.sin(time * 3) * 0.05 + (drag ? Math.sin(time * 30) * 0.1 : 0));
  drawImg(IMG.cage, 0, 0, 220);
  ctx.restore();
  drawBall(W / 2, cageY() - 40, 16, nextColor, '?');
  if (drag) {
    const dx = drag.cur.x - drag.start.x;
    const dy = drag.cur.y - drag.start.y;
    const magnitude = Math.hypot(dx, dy);
    if (magnitude > 5 && dy < 0) {
      const length = Math.min(220, 65 + magnitude * 1.2);
      const ux = dx / magnitude;
      const uy = dy / magnitude;
      const sx = W / 2;
      const sy = cageY() - 40;
      const ex = sx + ux * length;
      const ey = sy + uy * length;
      ctx.save();
      ctx.strokeStyle = '#ffd23b';
      ctx.lineWidth = 4;
      ctx.setLineDash([9, 8]);
      ctx.shadowColor = '#ffd23b';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - ux * 15 - uy * 8, ey - uy * 15 + ux * 8);
      ctx.lineTo(ex - ux * 15 + uy * 8, ey - uy * 15 - ux * 8);
      ctx.closePath();
      ctx.fillStyle = '#ffd23b';
      ctx.fill();
      ctx.restore();
      neonText(Math.min(100, Math.round(magnitude / 2)) + '% POWER', sx, sy + 30, 13, '#ffd23b', 'Chakra Petch');
    }
  }
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = p.life / p.max;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 5);
    ctx.lineTo(p.x + 3, p.y);
    ctx.lineTo(p.x, p.y + 5);
    ctx.lineTo(p.x - 3, p.y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  for (const p of pops) {
    const k = 1 - (1 - Math.min(1, p.t)) ** 3;
    ctx.globalAlpha = 1 - p.t / 1.2;
    neonText(p.text, p.x, p.y - k * 60, 34, p.color);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  if (flash > 0) {
    ctx.fillStyle = `rgba(255,43,214,${flash * 0.5})`;
    ctx.fillRect(0, 0, W, H);
  }
  // Arcade HUD
  ctx.fillStyle = 'rgba(16, 2, 31, 0.92)';
  ctx.fillRect(0, 0, W, 72);
  ctx.fillStyle = 'rgba(255, 210, 59, 0.8)';
  ctx.fillRect(0, 70, W, 2);
  neonText('SCORE ' + score, 140, 42, 24, '#ffd23b');
  const jackpotColor = jackpot > 30 ? '#5bff6a' : '#ff3b3b';
  neonText('$' + jackpot, W / 2, 42, 29, jackpotColor);
  neonText('BEST ' + best, W - 130, 42, 21, '#2be8ff');
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(W / 2 - 90, 55, 180, 7);
  ctx.fillStyle = jackpotColor;
  ctx.shadowColor = jackpotColor;
  ctx.shadowBlur = 8;
  ctx.fillRect(W / 2 - 90, 55, 180 * Math.max(0, jackpot) / 100, 7);
  ctx.shadowBlur = 0;
  if (combo > 1) {
    neonText('COMBO x' + combo, W / 2, 110, 30, '#ff2bd6');
  }
  if (power) {
    neonText(POWER_NAMES[power] + ' ' + Math.ceil(powerTimer), W / 2, H - 30, 26, '#5bff6a', 'Chakra Petch');
  }
  if (state === 'title') {
    const bob = Math.sin(time * 2) * 8;
    if (H < W * 0.9) {
      neonText("GRANDMA'S", W * 0.85, H * 0.27 + bob, 23, '#ffd23b');
      neonText('CURSED BINGO', W * 0.85, H * 0.37 + bob, 23, '#ff2bd6');
      neonText('MATCH 3 COLORS FOR BINGO BLAST', W / 2, H - 42, 14, '#2be8ff', 'Chakra Petch');
      neonText('DRAG FROM CAGE • FLICK UP TO LAUNCH', W / 2, H - 16, 16, '#fff', 'Chakra Petch');
    } else {
      neonText("GRANDMA'S", W / 2, H * 0.12 + bob, 56, '#ffd23b');
      neonText('CURSED BINGO', W / 2, H * 0.12 + 70 + bob, 64, '#ff2bd6');
      neonText('DRAG FROM CAGE • FLICK UP TO LAUNCH', W / 2, H * 0.62, 24, '#fff', 'Chakra Petch');
      neonText('MATCH 3 COLORS FOR A BINGO BLAST', W / 2, H * 0.66, 20, '#2be8ff', 'Chakra Petch');
    }
  }
  if (state === 'over') {
    neonText('JACKPOT STOLEN!', W / 2, H * 0.38, 52, '#ff2bd6');
    if (newRecord) {
      neonText('NEW HIGH SCORE!', W / 2, H * 0.38 + 48, 26, '#2be8ff');
      neonText('SCORE ' + score + '  •  WAVE ' + wave, W / 2, H * 0.38 + 92, 26, '#ffd23b');
      neonText('BEST ' + best, W / 2, H * 0.38 + 128, 21, '#fff');
      neonText('TAP OR SPACE TO PLAY AGAIN', W / 2, H * 0.38 + 170, 24, '#fff', 'Chakra Petch');
    } else {
      neonText('SCORE ' + score + '  •  WAVE ' + wave, W / 2, H * 0.38 + 58, 28, '#ffd23b');
      neonText('BEST ' + best, W / 2, H * 0.38 + 96, 22, '#2be8ff');
      neonText('TAP OR SPACE TO PLAY AGAIN', W / 2, H * 0.38 + 142, 24, '#fff', 'Chakra Petch');
    }
  } else if (state === 'play') {
    if (H < W * 0.9) {
      neonText('JACKPOT SURVIVED: WAVE ' + wave, W * 0.85, H * 0.31, 15, '#ff2bd6');
    } else {
      neonText('JACKPOT SURVIVED: WAVE ' + wave, W / 2, 105 + (combo > 1 ? 40 : 0), 28, '#ff2bd6');
    }
  }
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
