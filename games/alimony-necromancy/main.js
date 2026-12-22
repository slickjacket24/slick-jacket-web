// ALIMONY NECROMANCY - slingshot possessed appliances to win the divorce.
const container = document.getElementById('game-container');
const canvas = document.createElement('canvas');
container.appendChild(canvas);
const ctx = canvas.getContext('2d');

const W = 720;
let H = 1280;
let scale = 1;
let dpr = 1;

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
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
const IMG = {};
['blender', 'recliner', 'toaster', 'yacht', 'timeshare', 'k401', 'judge', 'courtroom'].forEach((n) => {
  IMG[n] = loadImage('assets/' + n + '.webp');
});

// Audio
const music = new Audio('assets/audio/courtroom-organ-loop.mp3');
music.loop = true;
music.volume = 0.5;
const sfxImpact = new Audio('assets/audio/impact.mp3');
const sfxGavel = new Audio('assets/audio/gavel.mp3');
let isMuted = false;
let audioCtx = null;
function playSfx(a) {
  if (isMuted) return;
  try {
    a.currentTime = 0;
    a.play().catch(() => {});
  } catch (e) { /* ignore */ }
}
function beep(freq, dur, type = 'square', vol = 0.08) {
  if (!audioCtx || isMuted) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, audioCtx.currentTime);
  o.frequency.exponentialRampToValueAtTime(freq * 2, audioCtx.currentTime + dur);
  g.gain.setValueAtTime(vol, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  o.connect(g).connect(audioCtx.destination);
  o.start();
  o.stop(audioCtx.currentTime + dur);
}
function unlockAudio() {
  if (!audioCtx) {
    const AudioContextType = window.AudioContext || window.webkitAudioContext;
    if (AudioContextType) audioCtx = new AudioContextType();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  if (!isMuted) music.play().catch(() => {});
}
function muteRect() {
  return { x: W - 96, y: 10, w: 80, h: 30 };
}
function toggleMute() {
  isMuted = !isMuted;
  music.muted = isMuted;
  sfxImpact.muted = isMuted;
  sfxGavel.muted = isMuted;
  if (!isMuted) {
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    music.play().catch(() => {});
  }
}

// Shadow sprite
const shadowImg = document.createElement('canvas');
shadowImg.width = 64;
shadowImg.height = 20;
{
  const s = shadowImg.getContext('2d');
  const gr = s.createRadialGradient(32, 10, 2, 32, 10, 32);
  gr.addColorStop(0, 'rgba(0,0,0,0.5)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  s.fillStyle = gr;
  s.scale(1, 0.31);
  s.fillRect(0, 0, 64, 64);
}

// Definitions
const PROJECTILES = [
  { img: 'blender', r: 34, mass: 1, name: 'BLENDER' },
  { img: 'recliner', r: 46, mass: 1.8, name: 'RECLINER' },
  { img: 'toaster', r: 32, mass: 1.2, name: 'TOASTER' },
];
const ASSETS = [
  { img: 'yacht', value: 250000, r: 48, name: 'YACHT' },
  { img: 'timeshare', value: 120000, r: 44, name: 'TIMESHARE' },
  { img: 'k401', value: 80000, r: 38, name: '401K' },
];
const GRAVITY = 1400;

// State
let state = 'title';
let round = 1;
let quota = 300000;
let won = 0;
let exWon = 0;
let timeLeft = 45;
let combo = 0;
let bestCombo = Number(localStorage.getItem('an_bestCombo') || 0);
let bestPayout = Number(localStorage.getItem('an_bestPayout') || 0);
let totalPayout = 0;
let chaos = 0;
let shake = 0;
let hitStop = 0;
let flash = 0;
let projectiles = [];
let assets = [];
let particles = [];
let pops = [];
let papers = [];
let lawyers = [];
let nextProj = 0;
let drag = null;
let messageText = '';
let messageTimer = 0;
let lastChaosAt = -Infinity;
let roundWonTimer = 0;
let roundPayout = 0;
let time = 0;

function launcher() {
  return { x: W / 2, y: H < 700 ? H - 65 : H - 230 };
}
function pans() {
  const compact = H < 700;
  const baseY = compact ? H - 180 : H - 330;
  const tilt = beamTilt() * (compact ? 20 : 60);
  return {
    left: { x: 130, y: baseY + tilt, w: 190 },
    right: { x: W - 130, y: baseY - tilt, w: 190 },
  };
}
function beamTilt() {
  const total = won + exWon;
  if (total === 0) return 0;
  return Math.max(-1, Math.min(1, (won - exWon) / Math.max(quota, total)));
}

function spawnAsset() {
  if (assets.length >= 25) return;
  const def = ASSETS[Math.floor(Math.random() * ASSETS.length)];
  const compact = H < 700;
  assets.push({
    def,
    x: 120 + Math.random() * (W - 240),
    y: compact ? 195 + Math.random() * Math.max(30, H * 0.5 - 195) : 300 + Math.random() * Math.max(120, H * 0.5 - 300),
    vx: 0,
    vy: 0,
    rot: 0,
    vr: 0,
    loose: false,
    phase: Math.random() * 6,
    hitProjectiles: new Set(),
  });
}

function startRound() {
  state = 'play';
  won = 0;
  exWon = 0;
  timeLeft = 45;
  combo = 0;
  roundPayout = 0;
  roundWonTimer = 0;
  assets = [];
  projectiles = [];
  papers = [];
  lawyers = [];
  for (let i = 0; i < 4; i++) {
    spawnAsset();
  }
  for (let i = 0; i < Math.min(3, round); i++) {
    lawyers.push({ x: Math.random() * W, y: 200 + i * 60, dir: i % 2 ? 1 : -1, cd: 2 + Math.random() * 2 });
  }
  showMessage(round % 3 === 0 ? 'BITTER EX APPEARS!' : 'ROUND ' + round + ' - ORDER!');
}

function startNextRound() {
  round++;
  quota = Math.round(quota * 1.35 / 10000) * 10000;
  startRound();
}

function resetGame() {
  round = 1;
  quota = 300000;
  totalPayout = 0;
  chaos = 0;
  lastChaosAt = -Infinity;
  startRound();
}

function showMessage(t) {
  messageText = t;
  messageTimer = 1.8;
}

function burst(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 100 + Math.random() * 400;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.6, max: 0.6, color });
  }
}
function pop(x, y, text, color = '#39ff14') {
  pops.push({ x, y, text, color, t: 0 });
  if (pops.length > 6) pops.splice(0, pops.length - 6);
}

// Input
function toDesign(e) {
  return { x: e.clientX / scale, y: e.clientY / scale };
}
function objectionRect() {
  return { x: W - 200, y: H - (H < 700 ? 90 : 120), w: 180, h: 80 };
}
function releasePointer(e) {
  if (canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) {
    try { canvas.releasePointerCapture(e.pointerId); } catch (error) { /* already released */ }
  }
}
function cancelDrag(e) {
  if (!drag || drag.id !== e.pointerId) return;
  drag = null;
  releasePointer(e);
}
canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  const p = toDesign(e);
  const m = muteRect();
  if (p.x >= m.x && p.x <= m.x + m.w && p.y >= m.y && p.y <= m.y + m.h) {
    toggleMute();
    return;
  }
  if (state === 'verdict') {
    resetGame();
    return;
  }
  if (state === 'roundWon') {
    startNextRound();
    return;
  }
  if (state === 'title') {
    startRound();
  }
  const o = objectionRect();
  if (chaos >= 1 && p.x > o.x && p.x < o.x + o.w && p.y > o.y && p.y < o.y + o.h) {
    objection();
    return;
  }
  drag = { id: e.pointerId, sx: p.x, sy: p.y, x: p.x, y: p.y };
  if (canvas.setPointerCapture) {
    try { canvas.setPointerCapture(e.pointerId); } catch (error) { /* pointer is no longer active */ }
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (drag && drag.id === e.pointerId) {
    const p = toDesign(e);
    drag.x = p.x;
    drag.y = p.y;
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = drag.sx - drag.x;
  const dy = drag.sy - drag.y;
  const len = Math.hypot(dx, dy);
  if (len > 20 && state === 'play') {
    fire(dx, dy, len);
  }
  drag = null;
  releasePointer(e);
});
canvas.addEventListener('pointercancel', cancelDrag);
canvas.addEventListener('pointerleave', (e) => {
  if (drag && drag.id === e.pointerId && !(canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId))) {
    cancelDrag(e);
  }
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') {
    toggleMute();
    return;
  }
  if (e.code === 'Space' && state !== 'play') {
    unlockAudio();
    if (state === 'roundWon') startNextRound();
    else resetGame();
  }
});

function fire(dx, dy, len) {
  const power = Math.min(len, 260) * 6.5;
  const def = PROJECTILES[nextProj];
  nextProj = (nextProj + 1) % PROJECTILES.length;
  const l = launcher();
  projectiles.push({
    def,
    x: l.x,
    y: l.y,
    vx: (dx / len) * power,
    vy: (dy / len) * power,
    rot: 0,
    vr: (Math.random() - 0.5) * 20,
    life: 4,
    bounces: 0,
    fanBonusAwarded: false,
    hits: 0,
  });
  beep(180, 0.25, 'sawtooth', 0.06);
}

function objection() {
  chaos = 0;
  showMessage('OBJECTION!');
  shake = 30;
  flash = 0.5;
  playSfx(sfxGavel);
  const target = pans().left;
  assets.forEach((a) => {
    a.loose = true;
    const dx = target.x - a.x;
    a.vx = dx * 1.3;
    a.vy = -600;
  });
}

function triggerChaos() {
  if (time - lastChaosAt < 3) return false;
  lastChaosAt = time;
  const kind = Math.floor(Math.random() * 3);
  if (kind === 0) {
    showMessage('POLTERGEIST QUAKE!');
    shake = 40;
    assets.forEach((a) => {
      a.loose = true;
      a.vy = -400;
      a.vx = (Math.random() - 0.5) * 600;
    });
  } else if (kind === 1) {
    showMessage('ASSET STAMPEDE!');
    for (let i = 0; i < 3; i++) {
      spawnAsset();
    }
  } else {
    showMessage('JUDGE NAPS: +8 SEC');
    timeLeft = Math.min(60, timeLeft + 8);
  }
  flash = 0.4;
  return true;
}

// Update
function update(dt) {
  time += dt;
  messageTimer -= dt;
  shake *= 0.88;
  flash = Math.max(0, flash - dt);
  updateParticles(dt);
  if (state === 'roundWon') {
    roundWonTimer -= dt;
    if (roundWonTimer <= 0) startNextRound();
    return;
  }
  if (state !== 'play') return;

  timeLeft -= dt;
  music.playbackRate = timeLeft < 10 ? 1.25 : 1;
  if (timeLeft <= 0) {
    endRound();
    return;
  }

  updateProjectiles(dt);
  if (state !== 'play') return;
  updateAssets(dt);
  if (state !== 'play') return;
  updateLawyers(dt);
  if (assets.filter((a) => !a.loose).length < 3) {
    spawnAsset();
  }
}

function updateParticles(dt) {
  particles.forEach((p) => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 900 * dt;
    p.life -= dt;
  });
  particles = particles.filter((p) => p.life > 0);
  pops.forEach((p) => {
    p.t += dt;
  });
  pops = pops.filter((p) => p.t < 1.2);
}

function updateProjectiles(dt) {
  projectiles.forEach((p) => {
    p.prevX = p.x;
    p.prevY = p.y;
    p.vy += GRAVITY * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    p.life -= dt;
    // walls + ceiling fan ricochet
    if (p.x < p.def.r || p.x > W - p.def.r) {
      p.vx *= -0.8;
      p.x = Math.max(p.def.r, Math.min(W - p.def.r, p.x));
      p.bounces++;
    }
    if (p.y < 150) {
      p.vy = Math.abs(p.vy) * 0.9;
      p.y = 150;
      p.bounces++;
      if (!p.fanBonusAwarded) {
        p.fanBonusAwarded = true;
        combo++;
        bestCombo = Math.max(bestCombo, combo);
        pop(p.x, 180, 'FAN RICOCHET +1 COMBO!', '#ff4fd8');
      }
      beep(600, 0.1);
    }
    assets.forEach((a) => {
      const pathX = p.x - p.prevX;
      const pathY = p.y - p.prevY;
      const pathLengthSq = pathX * pathX + pathY * pathY;
      const along = pathLengthSq > 0 ? Math.max(0, Math.min(1, ((a.x - p.prevX) * pathX + (a.y - p.prevY) * pathY) / pathLengthSq)) : 0;
      const impactX = p.prevX + pathX * along;
      const impactY = p.prevY + pathY * along;
      const d = Math.hypot(a.x - impactX, a.y - impactY);
      const rr = (a.def.r + p.def.r) * 1.15;
      if (state === 'play' && d < rr && !a.hitProjectiles.has(p)) {
        a.hitProjectiles.add(p);
        a.loose = true;
        const nx = (a.x - impactX) / (d || 1);
        const ny = (a.y - impactY) / (d || 1);
        const sp = Math.hypot(p.vx, p.vy) * p.def.mass * 0.8;
        a.vx = nx * sp + p.vx * 0.3;
        a.vy = ny * sp + p.vy * 0.3 - 300;
        a.vr = (Math.random() - 0.5) * 30;
        p.vx *= -0.4;
        p.vy *= -0.4;
        p.vr *= -2;
        p.hits++;
        combo++;
        bestCombo = Math.max(bestCombo, combo);
        if (!a.credited) {
          a.credited = true;
          won += a.def.value;
          totalPayout += a.def.value;
          pop(a.x, a.y - 72, '+$' + a.def.value.toLocaleString(), '#39ff14');
        }
        chaos = Math.min(1, chaos + 0.12);
        if (chaos >= 1 && Math.random() < 0.3 && triggerChaos()) {
          chaos = 0.5;
        }
        shake = 18;
        hitStop = 0.06;
        burst(a.x, a.y, '#39ff14');
        playSfx(sfxImpact);
        if (navigator.vibrate) navigator.vibrate(30);
        pop(a.x, a.y - 40, 'x' + combo + ' ' + p.def.name + '!', '#fff');
        if (won >= quota) endRound();
      }
    });
  });
  projectiles = projectiles.filter((p) => p.life > 0 && p.y < H + 100);
}

function updateAssets(dt) {
  const pn = pans();
  assets.forEach((a) => {
    if (!a.loose) {
      a.phase += dt;
      a.y += Math.sin(a.phase * 2) * 20 * dt;
      a.x += Math.cos(a.phase) * 15 * dt;
      return;
    }
    a.prevX = a.x;
    a.prevY = a.y;
    a.vy += GRAVITY * 0.7 * dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.vr * dt;
    if (a.x < a.def.r || a.x > W - a.def.r) {
      a.vx *= -0.7;
      a.x = Math.max(a.def.r, Math.min(W - a.def.r, a.x));
    }
    checkLanding(a, pn.left, true, a.prevX, a.prevY);
    checkLanding(a, pn.right, false, a.prevX, a.prevY);
    if (a.y > H + 100) {
      a.dead = true;
      combo = 0;
    }
  });
  assets = assets.filter((a) => !a.dead);
}

function checkLanding(a, pan, mine, prevX, prevY) {
  if (a.dead || state !== 'play') return;
  const landingY = pan.y - a.def.r * 0.45;
  const crossedPan = a.vy > 0 && prevY <= landingY && a.y >= landingY;
  const fraction = crossedPan && a.y !== prevY ? (landingY - prevY) / (a.y - prevY) : 0;
  const landingX = prevX + (a.x - prevX) * fraction;
  if (crossedPan && Math.abs(landingX - pan.x) < pan.w / 2 + a.def.r * 0.25) {
    a.dead = true;
    const bonus = mine ? Math.round(a.def.value * (1 + combo * 0.25)) : a.def.value;
    if (mine) {
      if (!a.credited) {
        a.credited = true;
        won += bonus;
        totalPayout += bonus;
        pop(pan.x, pan.y - 80, '+$' + bonus.toLocaleString());
      } else {
        pop(pan.x, pan.y - 80, 'SETTLED!', '#ffd34d');
      }
      burst(pan.x, pan.y, '#ffd34d', 24);
      beep(880, 0.2, 'triangle', 0.1);
      bestCombo = Math.max(bestCombo, combo);
    } else {
      exWon += bonus;
      pop(pan.x, pan.y - 80, 'EX +$' + bonus.toLocaleString(), '#ff3355');
      burst(pan.x, pan.y, '#ff3355', 16);
      combo = 0;
    }
    shake = 12;
    if (won >= quota) {
      endRound();
    }
  }
}

function updateLawyers(dt) {
  lawyers.forEach((l) => {
    l.x += l.dir * 90 * dt;
    if (l.x < 60 || l.x > W - 60) l.dir *= -1;
    l.cd -= dt;
    if (l.cd <= 0) {
      l.cd = 2.5 + Math.random() * 2;
      const boss = round % 3 === 0;
      papers.push({ x: l.x, y: l.y, vx: (Math.random() - 0.5) * 200, vy: boss ? 500 : 250, laser: boss });
    }
  });
  papers.forEach((pp) => {
    pp.x += pp.vx * dt;
    pp.y += pp.vy * dt;
    projectiles.forEach((p) => {
      if (Math.hypot(pp.x - p.x, pp.y - p.y) < p.def.r + 16) {
        pp.dead = true;
        burst(pp.x, pp.y, pp.laser ? '#ff3355' : '#fff', 10);
        if (pp.laser) {
          // laser splits the possessed object into smaller ones
          p.life = 0;
          for (let i = -1; i <= 1; i += 2) {
            projectiles.push({ ...p, def: { ...p.def, r: p.def.r * 0.6, mass: p.def.mass * 0.6 }, vx: p.vx + i * 250, life: 2 });
          }
        } else {
          p.vx *= 0.5;
          p.vy *= 0.5;
        }
      }
    });
  });
  papers = papers.filter((pp) => !pp.dead && pp.y < H);
}

function endRound() {
  if (state !== 'play') return;
  playSfx(sfxGavel);
  shake = 25;
  if (won >= quota) {
    state = 'roundWon';
    roundPayout = won;
    roundWonTimer = 2.5;
    showMessage('SETTLEMENT WON!');
  } else {
    state = 'verdict';
    bestPayout = Math.max(bestPayout, totalPayout);
    localStorage.setItem('an_bestPayout', String(bestPayout));
    localStorage.setItem('an_bestCombo', String(bestCombo));
  }
}

// Render
function drawSprite(name, x, y, r, rot = 0, alpha = 1) {
  const img = IMG[name];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  if (img.complete && img.naturalWidth) {
    const s = (r * 2.2) / Math.max(img.naturalWidth, img.naturalHeight);
    ctx.drawImage(img, (-img.naturalWidth * s) / 2, (-img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
  } else {
    ctx.fillStyle = '#39ff14';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function text(t, x, y, size, color, font = 'Press Start 2P', align = 'center') {
  ctx.font = size + 'px "' + font + '"';
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.fillText(t, x, y);
  ctx.shadowBlur = 0;
}

function drawBackground() {
  const bg = IMG.courtroom;
  if (bg.complete && bg.naturalWidth) {
    const s = Math.max(W / bg.naturalWidth, H / bg.naturalHeight);
    ctx.drawImage(bg, (W - bg.naturalWidth * s) / 2, (H - bg.naturalHeight * s) / 2, bg.naturalWidth * s, bg.naturalHeight * s);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2a0b3d');
    g.addColorStop(1, '#0b0212');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.fillStyle = 'rgba(20,0,40,0.45)';
  ctx.fillRect(0, 0, W, H);
  // ceiling fan
  ctx.save();
  ctx.translate(W / 2, 150);
  ctx.rotate(time * 6);
  ctx.fillStyle = '#5a4630';
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillRect(0, -8, 90, 16);
  }
  ctx.restore();
}

function drawScales() {
  const pn = pans();
  const cx = W / 2;
  const compact = H < 700;
  const baseY = compact ? H - 180 : H - 330;
  const top = compact ? H - 225 : H - 470;
  ctx.strokeStyle = '#c9a23a';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(cx, H - 170);
  ctx.lineTo(cx, top);
  ctx.moveTo(pn.left.x, top + (pn.left.y - baseY));
  ctx.lineTo(pn.right.x, top + (pn.right.y - baseY));
  ctx.stroke();
  [pn.left, pn.right].forEach((p, i) => {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, top + (p.y - baseY));
    ctx.lineTo(p.x - p.w / 2, p.y);
    ctx.moveTo(p.x, top + (p.y - baseY));
    ctx.lineTo(p.x + p.w / 2, p.y);
    ctx.stroke();
    ctx.fillStyle = '#c9a23a';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.w / 2, 18, 0, 0, Math.PI);
    ctx.fill();
    text(i === 0 ? 'CLIENT' : 'THE EX', p.x, p.y + 50, 16, i === 0 ? '#39ff14' : '#ff3355');
  });
}

function render() {
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  const sx = (Math.random() - 0.5) * shake;
  const sy = (Math.random() - 0.5) * shake;
  ctx.translate(sx, sy);
  drawBackground();

  // Judge
  const boss = round % 3 === 0 && state === 'play';
  const judgeY = H < 700 ? 145 : 260;
  drawSprite('judge', W / 2, judgeY + Math.sin(time * 2) * 6, H < 700 ? 55 : 80);
  if (boss) {
    ctx.strokeStyle = '#ffd34d';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(W / 2, H < 700 ? 250 : 400, 50 + Math.sin(time * 4) * 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawScales();

  // Lawyers and paperwork
  lawyers.forEach((l) => {
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = '#bcd';
    ctx.beginPath();
    ctx.arc(l.x, l.y, 22, Math.PI, 0);
    ctx.lineTo(l.x + 22, l.y + 30);
    ctx.lineTo(l.x - 22, l.y + 30);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#111';
    ctx.fillRect(l.x - 10, l.y + 18, 20, 14);
  });
  papers.forEach((pp) => {
    ctx.fillStyle = pp.laser ? '#ff3355' : '#f4f0e0';
    ctx.fillRect(pp.x - 12, pp.y - (pp.laser ? 24 : 9), 24, pp.laser ? 48 : 18);
  });

  assets.forEach((a) => {
    ctx.drawImage(shadowImg, a.x - 40, a.y + a.def.r, 80, 20);
    drawSprite(a.def.img, a.x, a.y, a.def.r, a.rot, 0.85);
    text('$' + a.def.value / 1000 + 'K', a.x, a.y - a.def.r - 6, 12, '#7ff');
  });

  // Launcher + aim
  const l = launcher();
  const nextDef = PROJECTILES[nextProj];
  drawSprite(nextDef.img, l.x, l.y, nextDef.r, Math.sin(time * 8) * 0.1);
  if (drag && state === 'play') {
    const dx = drag.sx - drag.x;
    const dy = drag.sy - drag.y;
    const len = Math.hypot(dx, dy) || 1;
    const power = Math.min(len, 260) * 6.5;
    let px = l.x;
    let py = l.y;
    let vx = (dx / len) * power;
    let vy = (dy / len) * power;
    ctx.fillStyle = '#39ff14';
    for (let i = 0; i < 18; i++) {
      for (let k = 0; k < 3; k++) {
        vy += GRAVITY * 0.016;
        px += vx * 0.016;
        py += vy * 0.016;
      }
      ctx.globalAlpha = 1 - i / 18;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  projectiles.forEach((p) => {
    drawSprite(p.def.img, p.x, p.y, p.def.r, p.rot);
  });

  particles.forEach((p) => {
    ctx.globalAlpha = p.life / p.max;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
  });
  ctx.globalAlpha = 1;
  pops.forEach((p) => {
    const e = 1 - (1 - Math.min(1, p.t)) ** 3;
    ctx.globalAlpha = 1 - p.t / 1.2;
    text(p.text, p.x, p.y - e * 70, 18, p.color);
  });
  ctx.globalAlpha = 1;

  drawHud();
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  drawOverlays();
  drawCRT();
}

function drawHud() {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, W, 120);
  text('$' + won.toLocaleString(), W / 2, 56, 36, '#39ff14');
  text('QUOTA $' + quota.toLocaleString() + '  RND ' + round, W / 2, 92, 12, '#e8e2cf');
  text(Math.ceil(Math.max(0, timeLeft)) + 's', 70, 60, 20, timeLeft < 10 ? '#ff3355' : '#e8e2cf');
  text('x' + combo, W - 70, 60, 20, '#ff4fd8');
  const m = muteRect();
  ctx.fillStyle = isMuted ? 'rgba(255,79,216,0.18)' : 'rgba(57,255,20,0.12)';
  ctx.fillRect(m.x, m.y, m.w, m.h);
  ctx.strokeStyle = isMuted ? '#ff4fd8' : '#39ff14';
  ctx.lineWidth = 2;
  ctx.strokeRect(m.x, m.y, m.w, m.h);
  text(isMuted ? 'UNMUTE' : 'MUTE', m.x + m.w / 2, m.y + 20, 8, isMuted ? '#ff4fd8' : '#39ff14');
  // chaos meter
  ctx.fillStyle = '#222';
  ctx.fillRect(20, H - 100, 300, 24);
  ctx.fillStyle = chaos >= 1 ? '#ff4fd8' : '#9b30ff';
  ctx.fillRect(20, H - 100, 300 * chaos, 24);
  text('MISTRIAL CHAOS', 170, H - 110, 12, '#e8e2cf');
  if (chaos >= 1) {
    const o = objectionRect();
    ctx.fillStyle = Math.sin(time * 10) > 0 ? '#ff3355' : '#aa1133';
    ctx.fillRect(o.x, o.y, o.w, o.h);
    text('OBJECTION!', o.x + o.w / 2, o.y + 50, 14, '#fff');
  }
}

function drawOverlays() {
  if (flash > 0) {
    ctx.fillStyle = 'rgba(57,255,20,' + flash * 0.4 + ')';
    ctx.fillRect(0, 0, W, H);
  }
  if (messageTimer > 0 && state !== 'roundWon') {
    text(messageText, W / 2, H * 0.42, 28, '#ffd34d');
  }
  if (state === 'roundWon') {
    const compact = H < 700;
    const panelY = compact ? 78 : H * 0.28;
    const panelH = compact ? H - 156 : 380;
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.fillRect(30, panelY, W - 60, panelH);
    text('SETTLEMENT WON', W / 2, panelY + (compact ? 65 : 90), compact ? 24 : 30, '#39ff14');
    text('ROUND ' + round + ' PAYOUT', W / 2, panelY + (compact ? 125 : 160), compact ? 14 : 16, '#e8e2cf');
    text('$' + roundPayout.toLocaleString(), W / 2, panelY + (compact ? 165 : 205), compact ? 22 : 28, '#39ff14');
    text('TOTAL PAYOUT', W / 2, panelY + (compact ? 210 : 260), compact ? 14 : 16, '#e8e2cf');
    text('$' + totalPayout.toLocaleString(), W / 2, panelY + (compact ? 245 : 305), compact ? 20 : 24, '#ffd34d');
    text('TAP TO CONTINUE', W / 2, panelY + (compact ? 280 : 350), compact ? 12 : 16, '#ff4fd8');
  }
  if (state === 'title') {
    const compact = H < 700;
    const panelY = compact ? 125 : H * 0.25;
    const panelH = compact ? 300 : 430;
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(24, panelY, W - 48, panelH);
    text('ALIMONY', W / 2, panelY + (compact ? 42 : 72), compact ? 30 : 48, '#39ff14');
    text('NECROMANCY', W / 2, panelY + (compact ? 80 : 132), compact ? 24 : 38, '#39ff14');
    text('HOW TO PLAY', W / 2, panelY + (compact ? 112 : 188), compact ? 11 : 14, '#ffd34d');
    text('Pull opposite your aim, then release to fling.', W / 2, panelY + (compact ? 151 : 235), compact ? 20 : 26, '#e8e2cf', 'VT323');
    text('Your appliance launches from bottom-center.', W / 2, panelY + (compact ? 177 : 270), compact ? 19 : 24, '#e8e2cf', 'VT323');
    text('Hit floating assets to bank their shown $ value.', W / 2, panelY + (compact ? 208 : 315), compact ? 18 : 24, '#e8e2cf', 'VT323');
    text('Build combo. Meet the quota before time runs out.', W / 2, panelY + (compact ? 235 : 350), compact ? 17 : 23, '#e8e2cf', 'VT323');
    text('TAP / CLICK ANYWHERE TO START', W / 2, panelY + (compact ? 270 : 400), compact ? 10 : 13, '#39ff14');
    text('Mouse or touch: drag back, release to fire.', W / 2, panelY + (compact ? 289 : 428), compact ? 17 : 22, '#e8e2cf', 'VT323');
  }
  if (state === 'verdict') {
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(0, H * 0.28, W, 380);
    text('VERDICT: BROKE', W / 2, H * 0.28 + 80, 36, '#ff3355');
    text('PAYOUT $' + totalPayout.toLocaleString(), W / 2, H * 0.28 + 150, 22, '#39ff14');
    text('BEST $' + bestPayout.toLocaleString(), W / 2, H * 0.28 + 200, 16, '#e8e2cf');
    text('BEST COMBO x' + bestCombo + '  ROUND ' + round, W / 2, H * 0.28 + 240, 16, '#e8e2cf');
    text('TAP TO APPEAL', W / 2, H * 0.28 + 320, 20, '#ffd34d');
  }
}

function drawCRT() {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = 0; y < H; y += 4) {
    ctx.fillRect(0, y, W, 2);
  }
  const v = ctx.createRadialGradient(W / 2, H / 2, W * 0.4, W / 2, H / 2, H * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.7)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (hitStop > 0) {
    hitStop -= dt;
  } else {
    update(dt);
  }
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
