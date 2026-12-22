const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const startupScreen = document.querySelector('#startup-screen');
const startupTitle = document.querySelector('#startup-title');
const startupCopy = document.querySelector('#startup-copy');
const startupStatus = document.querySelector('#startup-status');
const startupProgressFill = document.querySelector('#startup-progress-fill');
const startupProgress = document.querySelector('.startup-progress');
const startupEnterButton = document.querySelector('#startup-enter');
const startupRetryButton = document.querySelector('#startup-retry');
const homeHero = document.querySelector('.home-hero');
const distanceEl = document.querySelector('#distance');
const bestEl = document.querySelector('#best');
const coinsEl = document.querySelector('#coins');
const coach = document.querySelector('#coach');
const chainMeter = document.querySelector('#chain-meter');
const chainCount = document.querySelector('#chain-count');
const chainBonus = document.querySelector('#chain-bonus');
const chainFill = document.querySelector('#chain-fill');
const waypointHud = document.querySelector('#waypoint-hud');
const waypointName = document.querySelector('#waypoint-name');
const waypointEyebrow = document.querySelector('#waypoint-eyebrow');
const waypointDistance = document.querySelector('#waypoint-distance');
const waypointFill = document.querySelector('#waypoint-fill');
const waypointTrack = document.querySelector('.waypoint-track');
const coachTitle = document.querySelector('#coach-title');
const coachHelp = document.querySelector('#coach-help');
const powerFill = document.querySelector('#power-fill');
const powerLabel = document.querySelector('#power-label');
const gameContainer = document.querySelector('#game-container');
const flapButton = document.querySelector('#flap');
const result = document.querySelector('#result');
const resultTitle = document.querySelector('#resultTitle');
const resultText = document.querySelector('#resultText');
const summaryDistance = document.querySelector('#summaryDistance');
const summaryCoins = document.querySelector('#summaryCoins');
const summaryChain = document.querySelector('#summaryChain');
const summaryHops = document.querySelector('#summaryHops');
const recordEl = document.querySelector('#record');
const bankSummary = document.querySelector('#bank-summary');
const shareButton = document.querySelector('#share');
const shareFeedback = document.querySelector('#share-feedback');
const againButton = document.querySelector('#again');
const muteButton = document.querySelector('#mute');
const pauseButton = document.querySelector('#pause');
const pauseOverlay = document.querySelector('#pause-overlay');
const resumeButton = document.querySelector('#resume');
const pauseRestartButton = document.querySelector('#pause-restart');
const pauseHomeButton = document.querySelector('#pause-home');
const homeScreen = document.querySelector('#home');
const missionsScreen = document.querySelector('#missions-screen');
const workshopScreen = document.querySelector('#workshop-screen');
const settingsScreen = document.querySelector('#settings-screen');
const missionList = document.querySelector('#mission-list');
const missionFeedback = document.querySelector('#mission-feedback');
const workshopFeedback = document.querySelector('#workshop-feedback');
const settingsSoundButton = document.querySelector('#settings-sound');
const liveAnnouncer = document.querySelector('#live-announcer');
const rankFill = document.querySelector('#rank-fill');
const rankTrack = document.querySelector('.rank-track');
const homeScreens = [homeScreen, missionsScreen, workshopScreen, settingsScreen, result];
const homeEls = {
  rank: document.querySelector('#rank-label'), best: document.querySelector('#home-best'),
  next: document.querySelector('#rank-next'), coins: document.querySelector('#home-coins'),
  runs: document.querySelector('#home-runs'), career: document.querySelector('#home-career'),
  questTitle: document.querySelector('#quest-title'), questFill: document.querySelector('#quest-fill'),
  questProgress: document.querySelector('#quest-progress-copy'), questReward: document.querySelector('#quest-reward'),
  dailyPreview: document.querySelector('#daily-preview'),
  missionWallet: document.querySelector('#missions-wallet'), workshopWallet: document.querySelector('#workshop-wallet'),
  resultRank: document.querySelector('#result-rank')
};

const SOURCES = {
  frog: 'assets/frog-king.webp', launcher: 'assets/quantum-launcher.webp',
  bg: 'assets/sky-kingdom-clean.webp', mushroom: 'assets/bounce-mushroom.webp',
  boost: 'assets/boost-pad.webp', slime: 'assets/sticky-slime.webp',
  hopToken: 'assets/royal-hop-token.webp'
};
const images = {};
const mediaStatus = Object.fromEntries(Object.keys(SOURCES).map(key => [key, 'loading']));
const mediaAttempts = Object.fromEntries(Object.keys(SOURCES).map(key => [key, 0]));
const MEDIA_TIMEOUT_MS = 7000;
let startupStage = 'loading', startupTimer = 0, startupClosed = false;
for (const key of Object.keys(SOURCES)) {
  const image = new Image(); image.decoding = 'async'; image.crossOrigin = 'anonymous'; images[key] = image;
}
function updateStartupProgress() {
  const keys = Object.keys(mediaStatus);
  const settled = keys.filter(key => mediaStatus[key] !== 'loading').length;
  const percent = Math.round(settled / keys.length * 100);
  const isLoading = startupStage === 'loading';
  startupProgress.classList.toggle('is-loading', isLoading);
  startupProgressFill.style.width = `${percent}%`;
  if (isLoading) {
    startupProgress.removeAttribute('aria-valuenow');
    startupProgress.setAttribute('aria-valuetext', `${settled} of ${keys.length} art files checked; still loading`);
    startupStatus.textContent = `${settled} OF ${keys.length} ART FILES CHECKED`;
  } else {
    startupProgress.setAttribute('aria-valuenow', String(percent));
    startupProgress.removeAttribute('aria-valuetext');
  }
}
function requestImage(key, retry = false) {
  const image = images[key];
  const attempt = ++mediaAttempts[key];
  mediaStatus[key] = 'loading';
  image.onload = () => {
    if (attempt !== mediaAttempts[key]) return;
    mediaStatus[key] = 'ready';
    if (key === 'bg') rebuildBackground();
    if (key === 'frog') {
      if (homeFrogImage.src !== image.src) homeFrogImage.src = image.src;
      homeHero.classList.remove('fallback-art');
    }
    updateStartupProgress();
    const allChecked = Object.values(mediaStatus).every(status => status !== 'loading');
    const allReady = Object.values(mediaStatus).every(status => status === 'ready');
    if (!startupClosed && ((startupStage === 'loading' && allChecked) || (startupStage === 'fallback' && allReady))) finishStartup();
  };
  image.onerror = () => {
    if (attempt !== mediaAttempts[key]) return;
    mediaStatus[key] = 'failed';
    if (key === 'bg') rebuildBackground();
    if (key === 'frog') homeHero.classList.add('fallback-art');
    updateStartupProgress();
    if (!startupClosed && startupStage === 'loading' && Object.values(mediaStatus).every(status => status !== 'loading')) finishStartup();
  };
  image.src = retry ? `${SOURCES[key]}?retry=${Date.now()}-${attempt}` : SOURCES[key];
}
for (const key of Object.keys(SOURCES)) requestImage(key);
const homeFrogImage = document.querySelector('.home-frog');
homeFrogImage.addEventListener('error', () => {
  if (!(images.frog.complete && images.frog.naturalWidth)) homeHero.classList.add('fallback-art');
});
homeFrogImage.addEventListener('load', () => {
  if (images.frog.complete && images.frog.naturalWidth) homeHero.classList.remove('fallback-art');
});

function readStoredNumber(key) {
  try {
    const value = Number(localStorage.getItem(key) || 0);
    return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  } catch { return 0; }
}
function writeStoredValue(key, value) {
  try { localStorage.setItem(key, String(value)); } catch { /* Storage can be unavailable in private or embedded browsers. */ }
}
const UPGRADE_COSTS = { engine: [45, 90, 150, 230], spring: [40, 80, 140, 210], purse: [55, 110, 180, 270] };
const DAILY_TASKS = [
  { id: 'distance', title: 'LONG HAUL', description: 'Reach 250m in a single flight.', target: 250, reward: 35, unit: 'm' },
  { id: 'coins', title: 'TREASURE HUNTER', description: 'Collect 6 treasure coins across today’s flights.', target: 6, reward: 30, unit: 'coins' },
  { id: 'chain', title: 'ROYAL RHYTHM', description: 'Build a 4-bounce chain in one flight.', target: 4, reward: 45, unit: 'bounces' }
];
const RANKS = [
  { title: 'FROGLET', at: 0 }, { title: 'SQUIRE', at: 250 },
  { title: 'KNIGHT', at: 750 }, { title: 'ROYAL', at: 1600 }, { title: 'LEGEND', at: 3200 }
];
const LANDMARKS = [
  { name: 'NEON CASTLE BRIDGE', meters: 125, reward: 8, type: 'bridge' },
  { name: 'GIANT FROG STATUE', meters: 265, reward: 14, type: 'statue' },
  { name: 'ROYAL SKY OBSERVATORY', meters: 440, reward: 22, type: 'observatory' }
].map(item => ({ ...item, x: 120 + item.meters * 8 }));
const TOUR_COMPLETION_BONUS = 30;
const DEFAULT_AIM_ANGLE = 33 * Math.PI / 180;
const MIN_AIM_ANGLE = 20 * Math.PI / 180;
const MAX_AIM_ANGLE = 65 * Math.PI / 180;
function localDayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function freshDaily() { return { date: localDayKey(), distance: 0, coins: 0, chain: 0, claimed: {} }; }
function readProfile() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('kingFrogProfileV1') || '{}') || {}; } catch { saved = {}; }
  const rawUpgrades = saved.upgrades && typeof saved.upgrades === 'object' ? saved.upgrades : {};
  const daily = saved.daily && typeof saved.daily === 'object' && saved.daily.date === localDayKey() ? saved.daily : freshDaily();
  return {
    upgrades: Object.fromEntries(Object.keys(UPGRADE_COSTS).map(key => [key, Math.max(0, Math.min(4, Math.floor(Number(rawUpgrades[key]) || 0)))])),
    runs: Math.max(0, Math.floor(Number(saved.runs) || 0)),
    careerMeters: Math.max(0, Math.floor(Number(saved.careerMeters) || 0)),
    daily: {
      date: localDayKey(),
      distance: Math.max(0, Math.floor(Number(daily.distance) || 0)),
      coins: Math.max(0, Math.floor(Number(daily.coins) || 0)),
      chain: Math.max(0, Math.floor(Number(daily.chain) || 0)),
      claimed: Object.fromEntries(DAILY_TASKS.map(task => [task.id, Boolean(daily.claimed?.[task.id])]))
    }
  };
}
let profile = readProfile();
function saveProfile() { writeStoredValue('kingFrogProfileV1', JSON.stringify(profile)); }
function ensureDaily() {
  if (profile.daily.date !== localDayKey()) { profile.daily = freshDaily(); saveProfile(); }
}
function currentRank(meters = best) {
  let index = 0;
  for (let i = 1; i < RANKS.length; i++) if (meters >= RANKS[i].at) index = i;
  return { ...RANKS[index], index, next: RANKS[index + 1] || null };
}
function updateWalletUI() {
  coinsEl.textContent = String(totalCoins);
  homeEls.coins.textContent = String(totalCoins);
  homeEls.missionWallet.textContent = String(totalCoins);
  homeEls.workshopWallet.textContent = String(totalCoins);
}

const music = new Audio('assets/audio/royal-rocket-loop.mp3'); music.loop = true; music.volume = .23;
const launchSound = new Audio('assets/audio/quantum-launch.mp3'); launchSound.volume = .75;
const boingSound = new Audio('assets/audio/super-boing.mp3'); boingSound.volume = .55;
let audioContext = null, muted = readStoredNumber('kingFrogMuted') === 1, audioStarted = false, audioUnlockPending = false;
let hitStopRemaining = 0, hopsUsed = 0;
music.muted = muted;
function unlockAudio() {
  const AudioContextType = window.AudioContext || window.webkitAudioContext;
  if (AudioContextType) {
    try {
      if (!audioContext) audioContext = new AudioContextType();
      if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    } catch { audioContext = null; }
  }
  if (!muted && music.paused && !audioUnlockPending) {
    audioUnlockPending = true;
    music.play().then(() => { audioStarted = true; }).catch(() => {}).finally(() => { audioUnlockPending = false; });
  }
}
function play(file) { if (!muted) { file.currentTime = 0; file.play().catch(() => {}); } }
function ping(freq = 760, duration = .09) {
  if (muted || !audioContext) return;
  try {
    const osc = audioContext.createOscillator(), gain = audioContext.createGain();
    osc.type = 'triangle'; osc.frequency.setValueAtTime(freq, audioContext.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.6, audioContext.currentTime + duration);
    gain.gain.setValueAtTime(.13, audioContext.currentTime); gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
    osc.connect(gain).connect(audioContext.destination); osc.start(); osc.stop(audioContext.currentTime + duration);
  } catch { /* Audio is an enhancement; keep gameplay working if the device blocks Web Audio. */ }
}
function playSynth(kind = 'ui') {
  if (muted) return;
  const presets = {
    ui: [680, 820, .045, .035, 'sine'], launch: [185, 76, .19, .12, 'triangle'],
    hop: [430, 860, .12, .085, 'square'], coin: [920, 1380, .095, .075, 'sine'],
    pickup: [620, 1120, .16, .09, 'triangle'], bounce: [260, 610, .13, .09, 'triangle'],
    impact: [190, 58, .16, .11, 'triangle'], reward: [740, 1260, .24, .1, 'triangle']
  };
  const [from, to, duration, volume, wave] = presets[kind] || presets.ui;
  try {
    const AudioContextType = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextType) return;
    if (!audioContext) audioContext = new AudioContextType();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    const now = audioContext.currentTime, variation = .97 + Math.random() * .06;
    const oscillator = audioContext.createOscillator(), envelope = audioContext.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(Math.max(35, from * variation), now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(35, to * variation), now + duration);
    envelope.gain.setValueAtTime(.0001, now);
    envelope.gain.exponentialRampToValueAtTime(volume, now + Math.min(.009, duration * .22));
    envelope.gain.exponentialRampToValueAtTime(.0001, now + duration);
    oscillator.connect(envelope).connect(audioContext.destination);
    oscillator.start(now); oscillator.stop(now + duration + .01);
  } catch { /* Web Audio is optional; never block a game action on sound. */ }
}
function haptic(duration = 14) {
  if (reducedMotion) return;
  try { navigator.vibrate?.(duration); } catch { /* Haptics are optional and unavailable on some browsers. */ }
}

let W = 390, H = 844, dpr = 1, scale = 1;
const reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
const backgroundCache = document.createElement('canvas');
const backgroundCacheCtx = backgroundCache.getContext('2d', { alpha: false });
function rebuildBackground() {
  if (!backgroundCacheCtx) return;
  const width = Math.max(1, Math.ceil(W)), height = Math.max(1, Math.ceil(H));
  backgroundCache.width = width; backgroundCache.height = height;
  if (images.bg.complete && images.bg.naturalWidth) {
    const ar = images.bg.naturalWidth / images.bg.naturalHeight, targetAr = width / height;
    let sw = images.bg.naturalWidth, sh = images.bg.naturalHeight, sx = 0, sy = 0;
    if (ar > targetAr) { sw = sh * targetAr; sx = (images.bg.naturalWidth - sw) / 2; }
    else { sh = sw / targetAr; sy = (images.bg.naturalHeight - sh) / 2; }
    backgroundCacheCtx.drawImage(images.bg, sx, sy, sw, sh, 0, 0, width, height);
  } else {
    const gradient = backgroundCacheCtx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#20dce5'); gradient.addColorStop(.62, '#ffd1a8'); gradient.addColorStop(1, '#6bd849');
    backgroundCacheCtx.fillStyle = gradient; backgroundCacheCtx.fillRect(0, 0, width, height);
    backgroundCacheCtx.fillStyle = '#b8fff577';
    for (let i = 0; i < 4; i++) {
      const x = width * (.13 + i * .24), y = height * (.2 + (i % 2) * .12);
      backgroundCacheCtx.beginPath(); backgroundCacheCtx.ellipse(x, y, 45, 9, 0, 0, Math.PI * 2); backgroundCacheCtx.ellipse(x - 17, y - 6, 19, 13, 0, 0, Math.PI * 2); backgroundCacheCtx.ellipse(x + 15, y - 5, 23, 15, 0, 0, Math.PI * 2); backgroundCacheCtx.fill();
    }
    backgroundCacheCtx.fillStyle = '#62c995';
    backgroundCacheCtx.beginPath(); backgroundCacheCtx.moveTo(0, height * .79); backgroundCacheCtx.quadraticCurveTo(width * .48, height * .61, width, height * .78); backgroundCacheCtx.lineTo(width, height); backgroundCacheCtx.lineTo(0, height); backgroundCacheCtx.fill();
    const cx = width * .51, base = height * .8;
    backgroundCacheCtx.fillStyle = '#6842a5'; backgroundCacheCtx.strokeStyle = '#39266e'; backgroundCacheCtx.lineWidth = Math.max(2, width * .006);
    backgroundCacheCtx.fillRect(cx - width * .16, base - height * .12, width * .32, height * .12); backgroundCacheCtx.strokeRect(cx - width * .16, base - height * .12, width * .32, height * .12);
    for (const [dx, towerW, towerH, color] of [[-.13,.065,.2,'#9c4dc2'],[-.055,.075,.29,'#44b8c4'],[.045,.08,.24,'#e8a540'],[.125,.06,.18,'#8c51b8']]) {
      const tx = cx + width * dx, tw = width * towerW, th = height * towerH;
      backgroundCacheCtx.fillStyle = color; backgroundCacheCtx.fillRect(tx - tw / 2, base - th, tw, th);
      backgroundCacheCtx.beginPath(); backgroundCacheCtx.moveTo(tx - tw * .65, base - th); backgroundCacheCtx.lineTo(tx, base - th - height * .045); backgroundCacheCtx.lineTo(tx + tw * .65, base - th); backgroundCacheCtx.closePath(); backgroundCacheCtx.fill();
      backgroundCacheCtx.fillStyle = '#fff0a0'; backgroundCacheCtx.fillRect(tx - tw * .13, base - th + height * .035, tw * .26, height * .045);
    }
    backgroundCacheCtx.fillStyle = '#3b286f'; backgroundCacheCtx.beginPath(); backgroundCacheCtx.arc(cx, base, width * .035, Math.PI, 0); backgroundCacheCtx.lineTo(cx + width * .035, base); backgroundCacheCtx.closePath(); backgroundCacheCtx.fill();
  }
}
function resize() {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  W = rect.width; H = rect.height;
  const pixelBudgetDpr = Math.sqrt(1_800_000 / (W * H));
  dpr = Math.max(.75, Math.min(window.devicePixelRatio || 1, 2, pixelBudgetDpr));
  canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scale = Math.max(.7, Math.min(1.2, H / 844, W / 390 * 1.05));
  rebuildBackground();
  if (state === 'ready') placeFrog();
}
window.addEventListener('resize', resize, { passive: true });
const resizeObserver = 'ResizeObserver' in window ? new ResizeObserver(resize) : null;
resizeObserver?.observe(gameContainer);
document.addEventListener('visibilitychange', () => {
  lastTime = performance.now();
  if (document.hidden) {
    music.pause();
    const wasCharging = keyCharging || dragging;
    keyCharging = false; dragging = false;
    if (state === 'ready' && wasCharging) restoreReadyCoach();
    if (state === 'flying' && !paused) setPaused(true);
  } else if (audioStarted && !muted && !paused) music.play().catch(() => {});
});

let state = 'menu', paused = false, cameraX = 0, lastTime = performance.now(), flightTime = 0, slowTime = 0;
let aimX = Math.cos(DEFAULT_AIM_ANGLE), aimY = Math.sin(DEFAULT_AIM_ANGLE);
let best = readStoredNumber('kingFrogBest'), totalCoins = readStoredNumber('kingFrogCoins');
const MAX_HOPS = 5, MAX_PARTICLES = 260;
let hopsRemaining = MAX_HOPS, activePage = null, pageReturn = null;
let frog = { x: 150, y: 600, vx: 0, vy: 0, r: 28, rotation: 0, hopPulse: 0, hitFlash: 0, maxX: 150 };
let obstacles = [], particles = [], floaters = [], dragging = false, pointer = { x: 0, y: 0 }, dragStart = { x: 0, y: 0 }, chargeAmount = 0, chargeSparkTimer = 0, launchShake = 0, launchFlash = 0, nextObjectX = 440, nextHopTokenX = 700, collected = 0, coinPickups = 0, lastBounce = 0, nextMilestone = 100, nextLandmarkIndex = 0, tourBonusClaimed = false, recordCelebrated = false, bounceChain = 0, bounceChainTimer = 0, bestChain = 0;
function setOverlay(overlay, visible) {
  overlay.style.display = visible ? 'flex' : 'none';
  overlay.setAttribute('aria-hidden', String(!visible));
  overlay.inert = !visible;
}
function showStartup() {
  startupClosed = false; startupStage = 'loading';
  startupScreen.classList.remove('is-leaving');
  startupScreen.style.display = 'flex'; startupScreen.setAttribute('aria-hidden', 'false'); startupScreen.inert = false;
  startupTitle.textContent = 'KING FROG';
  startupCopy.textContent = 'Waking the kingdom and polishing the royal launchpad…';
  startupStatus.textContent = 'PREPARING THE KINGDOM';
  startupEnterButton.style.display = 'none'; startupRetryButton.style.display = 'none';
  startupScreen.focus({ preventScroll: true });
  updateStartupProgress();
  startupTimer = window.setTimeout(() => {
    for (const key of Object.keys(mediaStatus)) if (mediaStatus[key] === 'loading') mediaStatus[key] = 'failed';
    finishStartup();
  }, MEDIA_TIMEOUT_MS);
}
function finishStartup() {
  if (startupClosed) return;
  clearTimeout(startupTimer);
  const failures = Object.values(mediaStatus).filter(status => status !== 'ready').length;
  if (failures) {
    startupStage = 'fallback';
    updateStartupProgress();
    startupTitle.textContent = 'THE KINGDOM AWAITS';
    startupCopy.textContent = 'Some royal art could not load. Built-in art keeps every flight playable; retry whenever you like.';
    startupStatus.textContent = `${failures} ART ${failures === 1 ? 'FILE' : 'FILES'} MISSING · PLAYABLE FALLBACK READY`;
    startupEnterButton.style.display = 'block'; startupRetryButton.style.display = 'block';
    startupEnterButton.focus({ preventScroll: true });
    liveAnnouncer.textContent = 'Some game art could not load. Built-in art is ready, and you can retry the art or enter the playable kingdom.';
    return;
  }
  startupStage = 'ready';
  updateStartupProgress();
  startupTitle.textContent = 'THE KINGDOM IS READY';
  startupCopy.textContent = 'The royal launchpad is yours. Get ready to soar!';
  startupStatus.textContent = 'ALL ROYAL ART READY';
  startupTimer = window.setTimeout(enterKingdom, 520);
}
function enterKingdom() {
  if (startupClosed) return;
  startupClosed = true; startupStage = 'closed'; clearTimeout(startupTimer);
  startupScreen.classList.add('is-leaving');
  startupScreen.setAttribute('aria-hidden', 'true'); startupScreen.inert = true;
  showHome();
  window.setTimeout(() => { if (startupClosed) startupScreen.style.display = 'none'; }, 400);
}
function retryRoyalArt() {
  if (startupClosed) return;
  clearTimeout(startupTimer); startupStage = 'loading';
  startupTitle.textContent = 'RECONNECTING';
  startupCopy.textContent = 'Taking another quick look for the royal artwork…';
  startupStatus.textContent = 'RETRYING MISSING ART';
  startupEnterButton.style.display = 'none'; startupRetryButton.style.display = 'none';
  const missing = Object.keys(mediaStatus).filter(key => mediaStatus[key] !== 'ready');
  for (const key of missing) requestImage(key, true);
  updateStartupProgress();
  if (!Object.values(mediaStatus).includes('loading')) finishStartup();
  else startupTimer = window.setTimeout(() => {
    for (const key of Object.keys(mediaStatus)) if (mediaStatus[key] === 'loading') mediaStatus[key] = 'failed';
    finishStartup();
  }, MEDIA_TIMEOUT_MS);
}
startupEnterButton.addEventListener('click', enterKingdom);
startupRetryButton.addEventListener('click', retryRoyalArt);
function updateHome() {
  ensureDaily();
  const rank = currentRank(best);
  homeEls.rank.textContent = rank.title;
  homeEls.best.textContent = `${best}m`;
  homeEls.runs.textContent = profile.runs.toLocaleString();
  homeEls.career.textContent = `${profile.careerMeters.toLocaleString()}m`;
  if (rank.next) {
    const percent = Math.max(0, Math.min(100, (best - rank.at) / (rank.next.at - rank.at) * 100));
    rankFill.style.width = `${percent}%`;
    rankTrack.setAttribute('aria-valuenow', String(Math.round(percent)));
    homeEls.next.textContent = `NEXT: ${rank.next.title} · ${rank.next.at}m`;
  } else {
    rankFill.style.width = '100%'; rankTrack.setAttribute('aria-valuenow', '100');
    homeEls.next.textContent = 'MAX RANK · A NEW LEGEND';
  }
  const task = DAILY_TASKS.find(item => !profile.daily.claimed[item.id]);
  if (task) {
    const amount = Math.min(task.target, profile.daily[task.id]);
    const complete = amount >= task.target;
    homeEls.questTitle.textContent = task.title;
    homeEls.questFill.style.width = `${Math.round(amount / task.target * 100)}%`;
    homeEls.questFill.parentElement.setAttribute('aria-valuemax', String(task.target));
    homeEls.questFill.parentElement.setAttribute('aria-valuenow', String(amount));
    homeEls.questProgress.textContent = complete ? 'READY TO CLAIM' : `${amount} / ${task.target} ${task.unit}`;
    homeEls.questReward.textContent = `+${task.reward} ♛`;
    homeEls.dailyPreview.setAttribute('aria-label', `Open daily bounties. ${task.title}, ${amount} of ${task.target} ${task.unit}${complete ? ', ready to claim' : ''}.`);
  } else {
    homeEls.questTitle.textContent = 'ALL BOUNTIES CLAIMED';
    homeEls.questFill.style.width = '100%';
    homeEls.questFill.parentElement.setAttribute('aria-valuemax', '100');
    homeEls.questFill.parentElement.setAttribute('aria-valuenow', '100');
    homeEls.questProgress.textContent = 'Your treasury is thriving';
    homeEls.questReward.textContent = 'DONE';
    homeEls.dailyPreview.setAttribute('aria-label', 'Open daily bounties. All of today’s bounties have been claimed.');
  }
  updateWalletUI();
}
function renderMissions() {
  ensureDaily();
  homeEls.missionWallet.textContent = String(totalCoins);
  missionList.innerHTML = DAILY_TASKS.map(task => {
    const value = profile.daily[task.id];
    const amount = Math.min(task.target, value);
    const complete = value >= task.target;
    const claimed = profile.daily.claimed[task.id];
    const label = claimed ? 'CLAIMED' : complete ? 'CLAIM' : 'LOCKED';
    const progress = Math.round(amount / task.target * 100);
    return `<article class="mission-card"><div class="mission-top"><h3>${task.title}</h3><span class="reward-tag">+${task.reward} ♛</span></div><p>${task.description}</p><div class="mission-track" role="progressbar" aria-label="${task.title} progress" aria-valuemin="0" aria-valuemax="${task.target}" aria-valuenow="${amount}"><span style="width:${progress}%"></span></div><div class="mission-foot"><span>${amount} / ${task.target} ${task.unit}</span><button class="claim-button" type="button" data-claim="${task.id}" ${!complete || claimed ? 'disabled' : ''}>${label}</button></div></article>`;
  }).join('');
}
function renderWorkshop() {
  homeEls.workshopWallet.textContent = String(totalCoins);
  for (const key of Object.keys(UPGRADE_COSTS)) {
    const level = profile.upgrades[key];
    const levelEl = document.querySelector(`#level-${key}`);
    const costEl = document.querySelector(`#cost-${key}`);
    const button = document.querySelector(`#buy-${key}`);
    const cost = UPGRADE_COSTS[key][level];
    levelEl.textContent = level >= 4 ? 'MAX LEVEL' : `LEVEL ${level} / 4`;
    costEl.textContent = cost === undefined ? 'MAX' : String(cost);
    button.disabled = level >= 4 || totalCoins < cost;
    button.setAttribute('aria-label', level >= 4 ? `${key} upgrade max level` : `Upgrade ${key} for ${cost} royal coins`);
  }
}
function showPage(page, returnPage = null) {
  if (returnPage !== null) pageReturn = returnPage;
  for (const item of homeScreens) setOverlay(item, item === page);
  activePage = page;
  setOverlay(pauseOverlay, false);
  if (page === homeScreen) updateHome();
  if (page === missionsScreen) { renderMissions(); missionFeedback.textContent = ''; }
  if (page === workshopScreen) { renderWorkshop(); workshopFeedback.textContent = ''; }
  if (page === settingsScreen) syncSettingsSound();
  const focusTarget = page.querySelector('button:not([disabled])');
  focusTarget?.focus({ preventScroll: true });
}
function showHome() {
  state = 'menu'; paused = false; dragging = false; keyCharging = false; activePage = null; pageReturn = null;
  cameraX = 0; flightTime = 0; slowTime = 0; obstacles = []; particles = []; floaters = [];
  frog.vx = 0; frog.vy = 0; frog.rotation = 0; frog.hopPulse = 0; frog.maxX = 0; placeFrog();
  launchShake = 0; launchFlash = 0; bounceChain = 0; bounceChainTimer = 0; updateChainUI();
  waypointHud.style.display = 'none';
  coach.style.display = 'none'; flapButton.style.display = 'none'; pauseButton.style.display = 'none';
  distanceEl.textContent = '0m';
  showPage(homeScreen);
  if (audioStarted && !muted && !document.hidden) music.play().catch(() => {});
  liveAnnouncer.textContent = 'King Frog Launcher home. Choose start flight, daily bounties, workshop, or settings.';
}
function closePage() {
  if (!activePage || activePage === homeScreen) return;
  const destination = pageReturn || homeScreen;
  pageReturn = destination === homeScreen ? null : homeScreen;
  showPage(destination);
}
function openPage(page) { showPage(page, activePage || homeScreen); }
function updateHopButton() {
  flapButton.innerHTML = `ROYAL<br>HOP ${hopsRemaining}`;
  flapButton.className = hopsRemaining > 0 ? 'ready' : 'empty';
  flapButton.setAttribute('aria-label', `Royal Hop, ${hopsRemaining} charges remaining. Tap anywhere in flight to use a hop; collect tokens to recharge.`);
}
function coinChainMultiplier() {
  return bounceChainTimer > 0 ? Math.min(3, 1 + Math.floor(bounceChain / 2)) : 1;
}
function updateChainUI() {
  const active = state === 'flying' && !paused && bounceChain >= 2 && bounceChainTimer > 0;
  chainMeter.style.display = active ? 'block' : 'none';
  if (!active) {
    chainFill.style.transform = 'scaleX(0)';
    chainBonus.textContent = 'COINS ×1';
    return;
  }
  chainCount.textContent = `${bounceChain}×`;
  chainBonus.textContent = `COINS ×${coinChainMultiplier()}`;
  chainFill.style.transform = `scaleX(${Math.max(0, Math.min(1, bounceChainTimer / 2.25))})`;
}
function updateWaypointHUD(meters) {
  if (state !== 'flying') {
    waypointHud.style.display = 'none';
    return;
  }
  if (nextLandmarkIndex >= LANDMARKS.length) {
    waypointName.textContent = 'ROYAL TOUR COMPLETE';
    waypointEyebrow.textContent = `+${TOUR_COMPLETION_BONUS} TOUR BONUS CLAIMED`;
    waypointDistance.textContent = '✓';
    waypointHud.setAttribute('aria-label', `Royal tour complete. ${TOUR_COMPLETION_BONUS} bonus coins claimed.`);
    waypointFill.style.width = '100%';
    waypointTrack.setAttribute('aria-valuenow', '100');
    waypointHud.style.display = 'block';
    return;
  }
  const target = LANDMARKS[nextLandmarkIndex];
  const previousMeters = nextLandmarkIndex > 0 ? LANDMARKS[nextLandmarkIndex - 1].meters : 0;
  const span = Math.max(1, target.meters - previousMeters);
  const progress = Math.max(0, Math.min(100, Math.round((meters - previousMeters) / span * 100)));
  const remaining = Math.max(0, target.meters - meters);
  waypointName.textContent = target.name;
  waypointEyebrow.textContent = `NEXT +${target.reward} · TOUR +${TOUR_COMPLETION_BONUS}`;
  waypointDistance.textContent = `${remaining}m`;
  waypointHud.setAttribute('aria-label', `${target.name}, ${remaining} meters away, worth ${target.reward} coins. Complete the royal tour for ${TOUR_COMPLETION_BONUS} bonus coins.`);
  waypointFill.style.width = `${progress}%`;
  waypointTrack.setAttribute('aria-valuenow', String(progress));
  waypointHud.style.display = 'block';
}
updateWalletUI();
bestEl.textContent = `${best}m`;

function groundY(x) { return H * .79 + Math.sin(x * .006) * 8 + Math.sin(x * .017) * 3; }
function placeFrog() { frog.x = 148 * Math.min(1, W / 390); frog.r = 29 * scale; frog.y = groundY(frog.x) - 77 * scale; }
function reset() {
  state = 'ready'; paused = false; activePage = null; pageReturn = null; cameraX = 0; flightTime = 0; slowTime = 0; obstacles = []; particles = []; floaters = []; nextObjectX = Math.max(420, W + 60); nextHopTokenX = Math.max(600, W + 220); collected = 0; coinPickups = 0; chargeAmount = 0; dragging = false; keyCharging = false; launchShake = 0; launchFlash = 0; hopsRemaining = MAX_HOPS; hopsUsed = 0; hitStopRemaining = 0; nextMilestone = 100; nextLandmarkIndex = 0; tourBonusClaimed = false; recordCelebrated = false; bounceChain = 0; bounceChainTimer = 0; bestChain = 0; lastBounce = 0;
  setLaunchAngle(DEFAULT_AIM_ANGLE);
  frog.vx = frog.vy = frog.rotation = frog.hopPulse = frog.hitFlash = 0; frog.maxX = 0; placeFrog(); updateChainUI(); waypointHud.style.display = 'none';
  coach.style.display = 'block'; coach.classList.remove('charging'); coachTitle.textContent = 'DRAG TO CHARGE'; coachHelp.textContent = best > 0 ? `Beat ${best}m. Pull left flatter or down for height; farther adds power.` : 'Pull left for a flatter arc or down for height; farther gives more power.'; powerFill.style.transform = 'scaleX(.58)'; powerLabel.textContent = `POWER 58% · ARC ${Math.round(DEFAULT_AIM_ANGLE * 180 / Math.PI)}°`; flapButton.style.display = 'none'; pauseButton.style.display = 'none'; updateHopButton();
  for (const screen of homeScreens) setOverlay(screen, false);
  setOverlay(pauseOverlay, false); distanceEl.textContent = '0m'; bestEl.textContent = `${best}m`; shareFeedback.textContent = ''; bankSummary.textContent = ''; liveAnnouncer.textContent = 'New flight ready. Drag to charge and release to launch.';
  generateAhead();
  window.ProgressLogger?.logProgress('launch_ready', { bestMeters: best });
}

function setPaused(value) {
  if (state !== 'flying' || paused === value) return;
  paused = value;
  updateChainUI();
  setOverlay(pauseOverlay, paused);
  pauseButton.style.display = paused ? 'none' : 'inline-grid';
  if (paused) {
    hitStopRemaining = 0;
    music.pause();
    resumeButton.focus({ preventScroll: true });
    liveAnnouncer.textContent = 'Flight paused.';
  } else {
    lastTime = performance.now();
    if (audioStarted && !muted && !document.hidden) music.play().catch(() => {});
    pauseButton.focus({ preventScroll: true });
    liveAnnouncer.textContent = 'Flight resumed.';
  }
}

function generateAhead() {
  while (nextObjectX < Math.max(frog.x + W * 2.5, W * 3)) {
    const roll = Math.random();
    const type = roll < .30 ? 'mushroom' : roll < .56 ? 'boost' : roll < .76 ? 'rock' : 'slime';
    const w = type === 'mushroom' ? 96 : type === 'rock' ? 72 : type === 'slime' ? 105 : 112;
    obstacles.push({ type, x: nextObjectX, w: w * scale, hit: false, seed: Math.random() * 10 });
    if (Math.random() < .78) obstacles.push({ type:'coin', x: nextObjectX + 60 + Math.random() * 95, y: groundY(nextObjectX) - (115 + Math.random() * 150) * scale, r: 15 * scale, hit:false });
    if (nextObjectX >= nextHopTokenX) {
      obstacles.push({ type:'hopToken', x: nextObjectX + 110 + Math.random() * 65, y: groundY(nextObjectX) - (175 + Math.random() * 75) * scale, r: 27 * scale, hit:false, spin: Math.random() * Math.PI * 2 });
      nextHopTokenX = nextObjectX + (900 + Math.random() * 280) * scale;
    }
    nextObjectX += (280 + Math.random() * 230) * scale;
  }
}

function launch() {
  const power = (500 + chargeAmount * 360) * (1 + profile.upgrades.engine * .08);
  frog.vx = power * aimX; frog.vy = -power * aimY; frog.maxX = frog.x; state = 'flying'; flightTime = 0; slowTime = 0;
  coach.style.display = 'none'; coach.classList.remove('charging'); flapButton.style.display = 'block'; pauseButton.style.display = 'inline-grid'; updateHopButton();
  launchShake = .28; launchFlash = .8; haptic(28); play(launchSound); playSynth('launch'); burst(frog.x, frog.y, '#54fff2', 32, 300); burst(frog.x - 22, frog.y + 8, '#ffe04a', 15, 210);
  const launchArc = Math.round(Math.atan2(aimY, aimX) * 180 / Math.PI);
  liveAnnouncer.textContent = `King Frog launched with ${Math.round(power)} power at a ${launchArc} degree arc. Tap for a Royal Hop.`;
  window.ProgressLogger?.logProgress('frog_launched', { power: Math.round(power), arc: launchArc });
}

function burst(x, y, color, count = 12, speed = 180) {
  if (reducedMotion) return;
  for (let i = 0; i < count; i++) { const a = Math.random() * Math.PI * 2, s = speed * (.25 + Math.random() * .75); particles.push({ x, y, vx:Math.cos(a)*s, vy:Math.sin(a)*s, life:.35+Math.random()*.45, max:.8, color, size:2+Math.random()*5 }); }
  if (particles.length > MAX_PARTICLES) particles.splice(0, particles.length - MAX_PARTICLES);
}
function impactFeedback(shake = .1, freeze = .045) {
  launchShake = Math.max(launchShake, shake);
  launchFlash = Math.max(launchFlash, .22);
  frog.hitFlash = .15;
  if (!reducedMotion) hitStopRemaining = Math.max(hitStopRemaining, freeze);
}
function floater(text, x, y, color) {
  floaters.push({ text, x, y, life:1, color });
  if (floaters.length > 24) floaters.shift();
}
function registerBounce(x, y) {
  bounceChain = bounceChainTimer > 0 ? bounceChain + 1 : 1;
  bounceChainTimer = 2.25; bestChain = Math.max(bestChain, bounceChain); updateChainUI();
  if (bounceChain >= 2) {
    const chainCallout = bounceChain === 2 ? 'ROYAL CHAIN · COINS ×2!' : bounceChain === 4 ? 'ROYAL CHAIN · COINS ×3!' : `${bounceChain}X ROYAL CHAIN!`;
    floater(chainCallout, x, y - 68 * scale, '#ffe54e');
    if (bounceChain === 2 || bounceChain === 4) liveAnnouncer.textContent = `${bounceChain} bounce chain! Treasure coin payouts are now multiplied by ${coinChainMultiplier()}.`;
    if (bounceChain >= 3) { burst(x, y, '#ffe54e', 8, 130); ping(660 + Math.min(5, bounceChain) * 90, .12); }
  }
}
function useHop() {
  if (state !== 'flying' || hopsRemaining <= 0) return;
  hopsRemaining--; hopsUsed++; updateHopButton();
  unlockAudio(); frog.vy -= 430 * scale * (1 + profile.upgrades.spring * .07); frog.vx += 145 * scale; frog.hopPulse = .62;
  launchShake = Math.max(launchShake, .12); launchFlash = Math.max(launchFlash, .32);
  registerBounce(frog.x, frog.y); haptic(20);
  burst(frog.x, frog.y + 12, '#baff35', 30, 255); burst(frog.x, frog.y + 12, '#52fff3', 14, 185);
  floater('SUPER ROYAL HOP!', frog.x, frog.y - 42, '#dfff44'); play(boingSound); playSynth('hop'); ping(520, .2);
}
flapButton.addEventListener('pointerdown', e => e.stopPropagation());
flapButton.addEventListener('click', useHop);

function pointerPos(e) { const r = gameContainer.getBoundingClientRect(); return { x:e.clientX-r.left, y:e.clientY-r.top }; }
function setLaunchAngle(angle) {
  const bounded = Math.max(MIN_AIM_ANGLE, Math.min(MAX_AIM_ANGLE, angle));
  aimX = Math.cos(bounded); aimY = Math.sin(bounded);
}
function updateAimFromPull(dx, dy) {
  if (Math.hypot(dx, dy) < 10 || (dx >= 0 && dy <= 0)) {
    setLaunchAngle(DEFAULT_AIM_ANGLE);
    return;
  }
  const pullLeft = Math.max(0, -dx);
  const pullDown = Math.max(0, dy);
  setLaunchAngle(Math.atan2(pullDown, Math.max(1, pullLeft)));
}
function updateChargeUI() {
  const power = 500 + chargeAmount * 360;
  const percent = Math.round(power / 860 * 100);
  const arc = Math.round(Math.atan2(aimY, aimX) * 180 / Math.PI);
  powerFill.style.transform = `scaleX(${Math.max(.01, power / 860)})`;
  powerLabel.textContent = `POWER ${percent}% · ARC ${arc}°`;
}
function restoreReadyCoach() {
  coach.classList.remove('charging');
  coachTitle.textContent = 'DRAG TO CHARGE';
  coachHelp.textContent = best > 0 ? `Beat ${best}m. Pull left for a flatter arc or down for height.` : 'Pull left for a flatter arc or down for height; farther gives more power.';
  powerFill.style.transform = 'scaleX(.58)';
  const arc = Math.round(Math.atan2(aimY, aimX) * 180 / Math.PI);
  powerLabel.textContent = `POWER 58% · ARC ${arc}°`;
  chargeAmount = 0;
}
gameContainer.addEventListener('pointerdown', e => {
  if (e.target.closest('#result, #pause-overlay, #mute, #pause')) return;
  if (state === 'flying') {
    e.preventDefault(); useHop(); return;
  }
  if (state !== 'ready' || dragging || keyCharging || e.target.closest('button')) return;
  e.preventDefault(); unlockAudio(); dragging = true; pointer = pointerPos(e); dragStart = { ...pointer }; chargeAmount = 0;
  gameContainer.setPointerCapture(e.pointerId); coach.classList.add('charging'); coachTitle.textContent = 'RELEASE TO LAUNCH!'; coachHelp.textContent = 'Pull left for a flatter arc · down for height · farther for power.'; updateChargeUI();
});
gameContainer.addEventListener('pointermove', e => {
  if (!dragging) return;
  pointer = pointerPos(e); const dx = pointer.x - dragStart.x, dy = pointer.y - dragStart.y;
  const distance = Math.hypot(dx, dy);
  chargeAmount = Math.max(0, Math.min(1, distance / (210 * scale))); updateAimFromPull(dx, dy); updateChargeUI();
});
gameContainer.addEventListener('pointerup', e => {
  if (!dragging) return;
  pointer = pointerPos(e); const dx = pointer.x - dragStart.x, dy = pointer.y - dragStart.y;
  const distance = Math.hypot(dx, dy);
  chargeAmount = Math.max(0, Math.min(1, distance / (210 * scale))); updateAimFromPull(dx, dy); dragging = false; launch();
});
gameContainer.addEventListener('pointercancel', () => {
  if (!dragging) return;
  dragging = false; restoreReadyCoach();
});

function collideObstacle(o) {
  if (o.hit) return;
  const springBoost = 1 + profile.upgrades.spring * .07;
  if (o.type === 'coin') {
    const dx = frog.x - o.x, dy = frog.y - o.y;
    if (dx*dx + dy*dy < (frog.r + o.r + 8) ** 2) {
      o.hit = true; coinPickups++;
      const basePayout = 1 + profile.upgrades.purse;
      const chainMultiplier = coinChainMultiplier();
      const payout = basePayout * chainMultiplier;
      collected += payout; totalCoins += payout; updateWalletUI(); writeStoredValue('kingFrogCoins', totalCoins); haptic(10);
      burst(o.x,o.y,'#ffe54e',24,220); burst(o.x,o.y,'#52fff3',12,145); burst(o.x,o.y,'#ff72de',10,120);
      floater(chainMultiplier > 1 ? `+${payout} COINS · CHAIN ×${chainMultiplier}` : payout > 1 ? `+${payout} ROYAL COINS!` : 'COIN GET!',o.x,o.y-25,'#ffe54e'); launchFlash=Math.max(launchFlash,.17); launchShake=Math.max(launchShake,.045); playSynth('coin'); ping(chainMultiplier > 1 ? 1040 : 880,.14);
    }
    return;
  }
  if (o.type === 'hopToken') {
    const dx = frog.x - o.x, dy = frog.y - o.y;
    if (dx*dx + dy*dy < (frog.r + o.r) ** 2) {
      o.hit = true;
      const recharged = hopsRemaining < MAX_HOPS;
      if (recharged) { hopsRemaining++; updateHopButton(); }
      registerBounce(o.x, o.y); haptic(24);
      frog.vy = Math.min(frog.vy, -420 * scale * springBoost); frog.vx += 120 * scale; frog.hopPulse = .62;
      launchFlash=Math.max(launchFlash,.35); launchShake=Math.max(launchShake,.12);
      burst(o.x,o.y,'#baff35',30,260); burst(o.x,o.y,'#52fff3',20,210); burst(o.x,o.y,'#ffe54e',14,175);
      floater(recharged ? '+1 ROYAL HOP!' : 'ROYAL BURST!',o.x,o.y-40,'#dfff44'); play(boingSound); playSynth('pickup'); ping(1040,.16);
    }
    return;
  }
  const gy = groundY(o.x), left = o.x - o.w/2, right = o.x + o.w/2;
  if (frog.x + frog.r < left || frog.x - frog.r > right || frog.y + frog.r < gy - 125 * scale) return;
  if (o.type === 'mushroom' && frog.y < gy - 20) {
    o.hit = true; registerBounce(o.x, gy - 85 * scale); haptic(16); frog.y = gy - 92 * scale - frog.r; frog.vy = -Math.max(430 * scale, Math.abs(frog.vy) * .82) * springBoost; frog.vx = Math.max(frog.vx * 1.08, 330); impactFeedback(.12,.045); floater('SUPER BOING!',o.x,gy-125,'#ff55d7'); burst(o.x,gy-85,'#ff55d7',22,220); play(boingSound); playSynth('bounce');
  } else if (o.type === 'boost' && frog.y + frog.r > gy - 60 * scale) {
    o.hit = true; registerBounce(o.x, gy - 35 * scale); haptic(16); frog.vx = Math.max(600 * scale, frog.vx * 1.38); frog.vy = Math.min(frog.vy, -250 * scale * springBoost); impactFeedback(.1,.035); floater('QUANTUM BOOST!',o.x,gy-85,'#48f4f1'); burst(o.x,gy-30,'#48f4f1',26,280); play(boingSound); playSynth('bounce');
  } else if (o.type === 'slime' && frog.y + frog.r > gy - 45 * scale) {
    o.hit = true; frog.vx *= .25; frog.vy = -85; impactFeedback(.07,.025); floater('STICKY!',o.x,gy-65,'#c25aff'); burst(o.x,gy-20,'#9c46e9',14,100); playSynth('impact'); slowTime += .65;
  } else if (o.type === 'rock') {
    const cy = gy - 34*scale, dx=frog.x-o.x, dy=frog.y-cy, rr=frog.r+34*scale;
    if (dx*dx+dy*dy < rr*rr) { o.hit=true; const len=Math.hypot(dx,dy)||1, nx=dx/len, ny=dy/len, dot=frog.vx*nx+frog.vy*ny; frog.vx=(frog.vx-2*dot*nx)*.58; frog.vy=(frog.vy-2*dot*ny)*.58-80; impactFeedback(.16,.055); floater('BONK!',o.x,cy-50,'#fff'); burst(frog.x,frog.y,'#eee8d1',16,170); playSynth('impact'); ping(150,.13); }
  }
}

function finish() {
  if (state !== 'flying') return;
  hitStopRemaining = 0;
  playSynth('reward');
  const previousRank = currentRank(best).title;
  state = 'ended'; paused = false; updateChainUI(); waypointHud.style.display = 'none'; flapButton.style.display = 'none'; pauseButton.style.display = 'none'; setOverlay(pauseOverlay, false); music.pause();
  const meters = Math.max(0, Math.floor((frog.maxX - 120) / 8));
  const isRecord = meters > best;
  if (isRecord) { best = meters; writeStoredValue('kingFrogBest', best); }
  ensureDaily();
  profile.runs++;
  profile.careerMeters += meters;
  profile.daily.distance = Math.max(profile.daily.distance, meters);
  profile.daily.coins += coinPickups;
  profile.daily.chain = Math.max(profile.daily.chain, bestChain);
  saveProfile();
  bestEl.textContent = `${best}m`;
  resultTitle.textContent = isRecord ? 'NEW ROYAL RECORD!' : meters > 100 ? 'MAJESTIC FLIGHT!' : 'ROYAL RUN!';
  const routeNote = nextLandmarkIndex >= LANDMARKS.length ? 'Royal Tour complete!' : `${nextLandmarkIndex} of ${LANDMARKS.length} landmarks spotted.`;
  resultText.textContent = `The King flew ${meters}m, found ${coinPickups} treasure coins, banked ${collected} royal coins. ${routeNote}`;
  summaryDistance.textContent = `${meters}m`;
  summaryCoins.textContent = String(collected);
  summaryChain.textContent = bestChain > 1 ? `${bestChain}×` : '—';
  summaryHops.textContent = String(hopsUsed);
  recordEl.textContent = isRecord ? '♛ A NEW DISTANCE RECORD! ♛' : `PERSONAL BEST: ${best}m`;
  const rank = currentRank(best);
  homeEls.resultRank.textContent = rank.title !== previousRank ? `ROYAL RANK UP · ${rank.title}!` : `ROYAL RANK · ${rank.title}`;
  bankSummary.textContent = `${totalCoins.toLocaleString()} coins in the royal treasury · ${profile.runs} flights completed`;
  shareFeedback.textContent = '';
  updateWalletUI();
  showPage(result, homeScreen);
  if (audioStarted && !muted && !document.hidden) music.play().catch(() => {});
  liveAnnouncer.textContent = `Flight complete. ${meters} meters, ${collected} coins earned, best chain ${bestChain}.`;
  window.ProgressLogger?.logProgress('flight_complete', { meters, coins: collected, best });
}

function update(dt) {
  launchShake = Math.max(0, launchShake - dt * 2.8); launchFlash = Math.max(0, launchFlash - dt * 2.5); frog.hopPulse = Math.max(0, frog.hopPulse - dt * 3.2); frog.hitFlash = Math.max(0, frog.hitFlash - dt * 7);
  bounceChainTimer = Math.max(0, bounceChainTimer - dt); if (!bounceChainTimer) bounceChain = 0;
  updateChainUI();
  for (const p of particles) { p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=280*dt; p.life-=dt; }
  let aliveParticles = 0;
  for (const p of particles) if (p.life > 0) particles[aliveParticles++] = p;
  particles.length = aliveParticles;
  if (particles.length > MAX_PARTICLES) particles.splice(0, particles.length - MAX_PARTICLES);
  for (const f of floaters) { f.y-=35*dt; f.life-=dt; }
  let aliveFloaters = 0;
  for (const f of floaters) if (f.life > 0) floaters[aliveFloaters++] = f;
  floaters.length = aliveFloaters;
  if (keyCharging && state === 'ready') { chargeAmount = Math.min(1, chargeAmount + dt * .9); updateChargeUI(); }
  if ((dragging || keyCharging) && state === 'ready' && !reducedMotion) {
    chargeSparkTimer -= dt;
    if (chargeSparkTimer <= 0) {
      chargeSparkTimer = .045;
      const a = Math.random() * Math.PI * 2, radius = frog.r * (1.35 + Math.random() * .7);
      particles.push({ x:frog.x + Math.cos(a)*radius, y:frog.y + Math.sin(a)*radius, vx:-Math.cos(a)*30, vy:-45-Math.random()*55, life:.32, max:.32, color:Math.random() < .5 ? '#baff35' : '#52fff3', size:3+Math.random()*4 });
    }
  }
  if (state !== 'flying') return;
  flightTime += dt; frog.vy += 760 * scale * dt; frog.vx *= Math.pow(.996, dt*60); frog.x = Math.max(frog.r, frog.x + frog.vx*dt); frog.y += frog.vy*dt; frog.rotation += (frog.vx/900 + frog.vy/1800)*dt;
  frog.maxX = Math.max(frog.maxX, frog.x); generateAhead(); for (const o of obstacles) collideObstacle(o);
  if (obstacles.length > 40) obstacles = obstacles.filter(o => o.x > frog.x - W * 1.5);
  const gy = groundY(frog.x);
  if (frog.y + frog.r > gy) {
    frog.y = gy - frog.r;
    if (Math.abs(frog.vy) > 90) { const landingSpeed = Math.abs(frog.vy); frog.vy = -landingSpeed * .55 * (1 + profile.upgrades.spring * .07); frog.vx *= .91; if (landingSpeed > 300) impactFeedback(.08,.03); if (performance.now()-lastBounce>240) { registerBounce(frog.x, gy); burst(frog.x,gy,'#dfff63',10,130); play(boingSound); playSynth('bounce'); lastBounce=performance.now(); } }
    else { frog.vy = 0; frog.vx *= Math.pow(.78,dt*60); }
  }
  if (frog.y < 70) { frog.y = 70; frog.vy = Math.abs(frog.vy)*.4; }
  cameraX += ((frog.x - W*.32) - cameraX) * Math.min(1, dt*4.5); cameraX = Math.max(0,cameraX);
  const meters=Math.max(0,Math.floor((frog.maxX-120)/8)); distanceEl.textContent=`${meters}m`;
  while (nextLandmarkIndex < LANDMARKS.length && meters >= LANDMARKS[nextLandmarkIndex].meters) {
    const landmark = LANDMARKS[nextLandmarkIndex++];
    const noticeX = cameraX + W * .5;
    const completedTour = nextLandmarkIndex === LANDMARKS.length && !tourBonusClaimed;
    const tourBonus = completedTour ? TOUR_COMPLETION_BONUS : 0;
    const payout = landmark.reward + tourBonus;
    if (completedTour) tourBonusClaimed = true;
    totalCoins += payout; collected += payout;
    writeStoredValue('kingFrogCoins', totalCoins); updateWalletUI();
    floater(landmark.name, noticeX, H * .34, '#ffe54e');
    floater(completedTour ? 'ROYAL TOUR COMPLETE!' : 'LANDMARK DISCOVERED', noticeX, H * .34 + 25 * scale, '#54fff2');
    floater(`+${payout} ROYAL COINS!`, noticeX, H * .34 + 50 * scale, '#baff35');
    burst(noticeX, H * .45, '#54fff2', completedTour ? 30 : 22, 190); burst(noticeX, H * .45, '#ffe54e', completedTour ? 24 : 14, 145);
    ping(completedTour ? 1240 : 980, completedTour ? .28 : .2); playSynth('reward'); haptic(completedTour ? 34 : 24);
    liveAnnouncer.textContent = completedTour
      ? `${landmark.name} discovered. Royal tour complete! ${landmark.reward} landmark coins and a ${TOUR_COMPLETION_BONUS} coin route bonus awarded.`
      : `${landmark.name} discovered at ${landmark.meters} meters. ${landmark.reward} royal coins awarded.`;
  }
  updateWaypointHUD(meters);
  while (meters >= nextMilestone) {
    floater(`${nextMilestone}M!`, frog.x, frog.y - 70 * scale, '#ffe54e');
    burst(frog.x, frog.y, '#ffe54e', 18, 190); haptic(18); playSynth('reward'); ping(760 + (nextMilestone / 100 % 4) * 90, .16);
    nextMilestone += 100;
  }
  if (!recordCelebrated && meters >= Math.max(50, best + 1)) {
    recordCelebrated = true; floater('NEW ROYAL BEST!', frog.x, frog.y - 108 * scale, '#baff35');
    burst(frog.x, frog.y, '#baff35', 22, 230); haptic(30); playSynth('reward'); ping(1180, .22);
  }
  if (Math.abs(frog.vx)<45 && frog.y+frog.r>=gy-2) slowTime+=dt; else slowTime=Math.max(0,slowTime-dt*.5);
  if ((slowTime>1.15 && flightTime>1.2) || flightTime>150) finish();
}

function roundedRect(x,y,w,h,r,fill,stroke) {
  const radius = Math.min(Math.max(0, r), w / 2, h / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, radius);
  else {
    ctx.moveTo(x + radius, y); ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius); ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius); ctx.closePath();
  }
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}
function drawImageFit(image,x,y,w,h,rotation=0) { if(!image.complete||!image.naturalWidth)return; ctx.save();ctx.translate(x,y);ctx.rotate(rotation);const ar=image.naturalWidth/image.naturalHeight;let dw=w,dh=w/ar;if(dh>h){dh=h;dw=h*ar;}ctx.drawImage(image,-dw/2,-dh/2,dw,dh);ctx.restore(); }
function drawBackground() {
  if (backgroundCache.width && backgroundCache.height) ctx.drawImage(backgroundCache, 0, 0, W, H);
  ctx.fillStyle='rgba(39,244,238,.07)'; for(let i=0;i<5;i++){const x=((i*137-cameraX*.06)%(W+100))-50;ctx.beginPath();ctx.moveTo(x,120+i*90);ctx.lineTo(x+70,100+i*90);ctx.lineTo(x+110,104+i*90);ctx.lineTo(x+40,130+i*90);ctx.fill();}
}
function drawParallax() {
  const cycle = W + 150;
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const width = 44 + (i % 3) * 22;
    const raw = (i * 157 - cameraX * .12) % cycle;
    const x = ((raw + cycle) % cycle) - 72;
    const y = H * (.12 + (i % 4) * .088);
    ctx.globalAlpha = .12 + (i % 2) * .035;
    ctx.fillStyle = i % 2 ? '#efffff' : '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x, y, width * .55, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(x - width * .22, y - 3, width * .24, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(x + width * .18, y - 4, width * .3, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
function drawLandmarkLabel(title, meters, reward, x, y, width = 210) {
  ctx.save();
  roundedRect(x - width / 2, y - 12, width, 26, 8, '#141747eF', '#77fff0');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff2a1'; ctx.font = '900 9px Orbitron, sans-serif'; ctx.fillText(title, x, y - 3, width - 16);
  ctx.fillStyle = '#a8fff7'; ctx.font = '800 7px Inter, sans-serif'; ctx.fillText(`${meters}M · +${reward} ROYAL COINS`, x, y + 7);
  ctx.restore();
}
function drawNeonCastleBridge(x, base, landmark) {
  const s = scale;
  ctx.save(); ctx.translate(x, base); ctx.scale(s, s);
  ctx.shadowColor = '#42fff4'; ctx.shadowBlur = 16;
  ctx.strokeStyle = '#34236c'; ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-142, -61); ctx.quadraticCurveTo(0, -201, 142, -61); ctx.stroke();
  ctx.strokeStyle = '#62fff0'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-142, -61); ctx.quadraticCurveTo(0, -201, 142, -61); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ca63ff'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-142, -62); ctx.lineTo(142, -62); ctx.stroke();
  ctx.strokeStyle = '#ffe574'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-142, -70); ctx.lineTo(142, -70); ctx.stroke();
  for (const side of [-1, 1]) {
    const tx = side * 126;
    roundedRect(tx - 17, -166, 34, 110, 5, '#613ba0', '#17234d');
    ctx.fillStyle = '#9e5ce1'; ctx.strokeStyle = '#17234d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(tx - 24, -165); ctx.lineTo(tx, -200); ctx.lineTo(tx + 24, -165); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#79fff2'; ctx.shadowColor = '#64fff2'; ctx.shadowBlur = 10;
    for (const wy of [-146, -118, -90]) { ctx.fillRect(tx - 3, wy, 6, 12); }
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe477'; ctx.beginPath(); ctx.arc(tx, -203, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  drawLandmarkLabel(landmark.name, landmark.meters, landmark.reward, x, base - 226 * s, 218);
}
function drawGiantFrogStatue(x, base, landmark) {
  const s = scale;
  ctx.save(); ctx.translate(x, base); ctx.scale(s, s);
  ctx.fillStyle = '#483078'; ctx.strokeStyle = '#1b244a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, -12, 70, 19, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  roundedRect(-56, -52, 112, 40, 8, '#8a55ba', '#1b244a');
  ctx.fillStyle = '#ffe36a'; ctx.fillRect(-46, -45, 92, 4);
  const green = ctx.createLinearGradient(-50, -215, 45, -35); green.addColorStop(0, '#baff53'); green.addColorStop(.55, '#41ca53'); green.addColorStop(1, '#18845a');
  ctx.fillStyle = green; ctx.strokeStyle = '#193450'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, -105, 42, 58, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d7ff92'; ctx.beginPath(); ctx.ellipse(4, -96, 25, 39, 0, 0, Math.PI * 2); ctx.fill();
  ctx.lineCap = 'round'; ctx.lineWidth = 17; ctx.strokeStyle = '#31b94a';
  ctx.beginPath(); ctx.moveTo(-31, -129); ctx.quadraticCurveTo(-64, -132, -77, -164); ctx.moveTo(31, -129); ctx.quadraticCurveTo(64, -132, 77, -164); ctx.stroke();
  ctx.lineWidth = 5; ctx.strokeStyle = '#193450'; ctx.beginPath(); ctx.moveTo(-31, -129); ctx.quadraticCurveTo(-64, -132, -77, -164); ctx.moveTo(31, -129); ctx.quadraticCurveTo(64, -132, 77, -164); ctx.stroke();
  ctx.fillStyle = green; ctx.beginPath(); ctx.ellipse(-78, -166, 13, 9, -.4, 0, Math.PI * 2); ctx.ellipse(78, -166, 13, 9, .4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-15, -174, 13, 17, 0, 0, Math.PI * 2); ctx.ellipse(15, -174, 13, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fffde7'; ctx.beginPath(); ctx.arc(-15, -174, 6, 0, Math.PI * 2); ctx.arc(15, -174, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#172248'; ctx.beginPath(); ctx.arc(-13, -174, 3, 0, Math.PI * 2); ctx.arc(17, -174, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe45e'; ctx.beginPath(); ctx.moveTo(-31, -187); ctx.lineTo(-27, -211); ctx.lineTo(-10, -198); ctx.lineTo(0, -224); ctx.lineTo(12, -198); ctx.lineTo(28, -211); ctx.lineTo(32, -187); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffe477'; ctx.font = '900 11px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('KING FROG', 0, -32);
  ctx.restore();
  drawLandmarkLabel(landmark.name, landmark.meters, landmark.reward, x, base - 252 * s, 208);
}
function drawRoyalObservatory(x, base, landmark) {
  const s = scale;
  ctx.save(); ctx.translate(x, base); ctx.scale(s, s);
  ctx.fillStyle = '#463477'; ctx.strokeStyle = '#1b244a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, -11, 62, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  roundedRect(-42, -136, 84, 126, 8, '#493b91', '#1b244a');
  ctx.fillStyle = '#79fff2'; ctx.shadowColor = '#79fff2'; ctx.shadowBlur = 12;
  for (const wx of [-20, 20]) for (const wy of [-104, -70, -36]) ctx.fillRect(wx - 4, wy, 8, 15);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#b860da'; ctx.strokeStyle = '#1b244a'; ctx.beginPath(); ctx.arc(0, -137, 48, Math.PI, 0); ctx.lineTo(48, -136); ctx.lineTo(-48, -136); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.translate(0, -156); ctx.rotate(-.48);
  roundedRect(-11, -49, 22, 67, 8, '#37d7dc', '#18304d');
  ctx.fillStyle = '#ffe270'; ctx.beginPath(); ctx.arc(0, -48, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#ffda5d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -157, 66, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  ctx.fillStyle = '#fff7a1'; ctx.shadowColor = '#fff26a'; ctx.shadowBlur = 15; ctx.beginPath(); ctx.arc(0, -236, 7, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  ctx.restore();
  drawLandmarkLabel(landmark.name, landmark.meters, landmark.reward, x, base - 276 * s, 228);
}
function drawCourseLandmarks() {
  for (const landmark of LANDMARKS) {
    const screenX = landmark.x - cameraX;
    if (screenX < -340 || screenX > W + 340) continue;
    const base = groundY(landmark.x) - 5 * scale;
    if (landmark.type === 'bridge') drawNeonCastleBridge(screenX, base, landmark);
    else if (landmark.type === 'statue') drawGiantFrogStatue(screenX, base, landmark);
    else drawRoyalObservatory(screenX, base, landmark);
  }
}
function drawGround() {
  ctx.beginPath(); ctx.moveTo(0,H); for(let sx=0;sx<=W+10;sx+=10) ctx.lineTo(sx,groundY(sx+cameraX)); ctx.lineTo(W,H);ctx.closePath(); const g=ctx.createLinearGradient(0,H*.75,0,H);g.addColorStop(0,'#63e13d');g.addColorStop(.18,'#2cae42');g.addColorStop(1,'#134044');ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='#103c46';ctx.lineWidth=5;ctx.stroke();
}
function drawFallbackLauncher(x, y) {
  const s = scale;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  roundedRect(-52, 15, 104, 18, 8, '#69402d', '#142d48');
  const body = ctx.createLinearGradient(-30, -32, 26, 16);
  body.addColorStop(0, '#a954d0'); body.addColorStop(.55, '#5638a6'); body.addColorStop(1, '#28245f');
  ctx.fillStyle = body; ctx.strokeStyle = '#182348'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-35, 16); ctx.lineTo(-25, -13); ctx.lineTo(22, -36); ctx.lineTo(45, -27); ctx.lineTo(13, 5); ctx.lineTo(7, 17); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#73fff0'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-22, -10); ctx.lineTo(21, -31); ctx.stroke();
  ctx.fillStyle = '#ffe45b'; ctx.beginPath(); ctx.arc(29, -28, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1a3c4b'; ctx.beginPath(); ctx.ellipse(1, 1, 16, 12, -.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawLauncher() {
  const x = 104 - cameraX, y = groundY(105) - 80 * scale;
  if (images.launcher.complete && images.launcher.naturalWidth) drawImageFit(images.launcher, x, y, 190 * scale, 150 * scale);
  else drawFallbackLauncher(x, y);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#61fff1'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + 35 * scale, y - 23 * scale, 26 + Math.sin(performance.now() / 180) * 5, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
}
function drawObstacle(o) {
  if (o.hit) return;
  const x = o.x - cameraX;
  if (x < -150 || x > W + 150) return;
  if ((o.type === 'rock' || o.type === 'slime') && o.x > frog.x && o.x - frog.x < W * .85 && x > 62 * scale && x < W - 62 * scale) {
    const metersAhead = Math.max(0, Math.round((o.x - frog.x) / 8));
    const tag = o.type === 'rock' ? `ROCK · ${metersAhead}m` : `SLIME · ${metersAhead}m`;
    const warningY = groundY(o.x) - 112 * scale;
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    roundedRect(x - 57 * scale, warningY - 9 * scale, 114 * scale, 19 * scale, 7 * scale, '#33163be8', o.type === 'rock' ? '#ffd16d' : '#e898ff');
    ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.max(6, 7 * scale)}px Orbitron, sans-serif`; ctx.fillText(tag, x, warningY, 108 * scale);
    ctx.fillStyle = o.type === 'rock' ? '#ffd16d' : '#e898ff'; ctx.beginPath(); ctx.moveTo(x - 5 * scale, warningY + 10 * scale); ctx.lineTo(x + 5 * scale, warningY + 10 * scale); ctx.lineTo(x, warningY + 17 * scale); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  if (o.type === 'coin') {
    ctx.save(); ctx.translate(x, o.y); ctx.rotate(performance.now() / 700); ctx.fillStyle = '#ffe34b'; ctx.strokeStyle = '#7a4615'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, o.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff4a3'; ctx.font = `900 ${15 * scale}px Orbitron`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♛', 0, 1); ctx.restore(); return;
  }
  if (o.type === 'hopToken') {
    ctx.save(); ctx.translate(x, o.y); ctx.rotate(Math.sin(performance.now() / 320 + o.spin) * .08);
    ctx.fillStyle = '#baff35'; ctx.shadowColor = '#44fff0'; ctx.shadowBlur = 22; ctx.beginPath(); ctx.arc(0, 0, o.r * 1.05, 0, Math.PI * 2); ctx.fill();
    if (images.hopToken.complete && images.hopToken.naturalWidth) drawImageFit(images.hopToken, 0, 0, o.r * 2.5, o.r * 2.75);
    else { ctx.shadowBlur = 0; ctx.fillStyle = '#ffd84c'; ctx.strokeStyle = '#563884'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, o.r * .72, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff7b7'; ctx.font = `900 ${o.r * .82}px Georgia`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♛', 0, 1); }
    ctx.restore(); return;
  }
  const gy = groundY(o.x);
  if (o.type === 'mushroom') {
    if (images.mushroom.complete && images.mushroom.naturalWidth) drawImageFit(images.mushroom, x, gy - 57 * scale, o.w, 118 * scale);
    else {
      const s = scale; ctx.save(); ctx.translate(x, gy);
      roundedRect(-16 * s, -62 * s, 32 * s, 64 * s, 12 * s, '#fff0b6', '#573469');
      const cap = ctx.createRadialGradient(-18 * s, -78 * s, 4 * s, 0, -70 * s, 59 * s); cap.addColorStop(0, '#ff9fe6'); cap.addColorStop(1, '#df3fc3');
      ctx.fillStyle = cap; ctx.strokeStyle = '#543070'; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.ellipse(0, -69 * s, 52 * s, 27 * s, 0, Math.PI, Math.PI * 2); ctx.quadraticCurveTo(43 * s, -43 * s, 0, -43 * s); ctx.quadraticCurveTo(-43 * s, -43 * s, -52 * s, -69 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff7de'; for (const [dx, dy, r] of [[-24,-67,6],[4,-82,8],[29,-64,5]]) { ctx.beginPath(); ctx.arc(dx * s, dy * s, r * s, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
  } else if (o.type === 'boost') {
    if (images.boost.complete && images.boost.naturalWidth) drawImageFit(images.boost, x, gy - 34 * scale, o.w, 75 * scale);
    else { const s = scale; ctx.save(); ctx.translate(x, gy - 16 * s); roundedRect(-o.w * .48, -17 * s, o.w * .96, 28 * s, 10 * s, '#16c9d2', '#153c68'); ctx.fillStyle = '#f7ff79'; ctx.font = `900 ${27 * s}px Orbitron`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('»', 0, -3 * s); ctx.restore(); }
  } else if (o.type === 'slime') {
    if (images.slime.complete && images.slime.naturalWidth) drawImageFit(images.slime, x, gy - 28 * scale, o.w, 65 * scale);
    else { const s = scale; ctx.save(); ctx.translate(x, gy); const g = ctx.createLinearGradient(0, -47 * s, 0, 0); g.addColorStop(0, '#d26aff'); g.addColorStop(1, '#7724c5'); ctx.fillStyle = g; ctx.strokeStyle = '#43176d'; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.moveTo(-48 * s, 0); ctx.bezierCurveTo(-51 * s, -25 * s, -30 * s, -38 * s, -11 * s, -27 * s); ctx.bezierCurveTo(2 * s, -58 * s, 18 * s, -44 * s, 20 * s, -28 * s); ctx.bezierCurveTo(43 * s, -37 * s, 54 * s, -20 * s, 48 * s, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ffe9ff'; ctx.beginPath(); ctx.arc(-13 * s, -18 * s, 4 * s, 0, Math.PI * 2); ctx.arc(14 * s, -19 * s, 4 * s, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  } else {
    ctx.fillStyle = '#596476'; ctx.strokeStyle = '#172d45'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - o.w * .48, gy); ctx.lineTo(x - o.w * .32, gy - 49 * scale); ctx.lineTo(x, gy - 70 * scale); ctx.lineTo(x + o.w * .43, gy - 30 * scale); ctx.lineTo(x + o.w * .5, gy); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#8694a0'; ctx.beginPath(); ctx.arc(x - 10, gy - 42 * scale, 8, 0, 7); ctx.fill();
  }
}
function drawAim() {
  if (state !== 'ready') return;
  const power = 500 + chargeAmount * 360;
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = dragging ? '#baff35' : '#ffffffb0'; ctx.lineWidth = dragging ? 3 : 2; ctx.setLineDash(dragging ? [] : [4, 9]);
  ctx.beginPath();
  for (let t = .12; t <= .72; t += .06) {
    const x = frog.x + power * aimX * t, y = frog.y - power * aimY * t + .5 * 760 * scale * t * t;
    if (t === .12) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke(); ctx.setLineDash([]);
  for (let t = .16; t <= .68; t += .13) {
    const x = frog.x + power * aimX * t, y = frog.y - power * aimY * t + .5 * 760 * scale * t * t;
    ctx.fillStyle = t < .4 ? '#fff36b' : '#50fff1'; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = dragging ? 17 : 8;
    ctx.beginPath(); ctx.arc(x, y, dragging ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
  }
  if (dragging || keyCharging) {
    const pulse = reducedMotion ? 1 : 1 + Math.sin(performance.now() / 70) * .09;
    ctx.shadowColor = '#55fff4'; ctx.shadowBlur = reducedMotion ? 8 : 28; ctx.strokeStyle = '#afff45'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(frog.x, frog.y, frog.r * 1.55 * pulse, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}
function drawSpeedTrail() {
  if (state !== 'flying' || frog.vx < 340) return;
  const x = frog.x - cameraX, y = frog.y;
  const alpha = Math.min(.38, (frog.vx - 300) / 1500);
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    ctx.globalAlpha = alpha * (1 - i * .16);
    ctx.strokeStyle = i % 2 ? '#fff19a' : '#63fff4';
    ctx.lineWidth = 2 + (3 - i) * .5;
    ctx.beginPath(); ctx.moveTo(x - frog.r * 1.2 - i * 15, y + 3 + i * 5); ctx.lineTo(x - frog.r * (2.3 + i * .28), y + 3 + i * 5); ctx.stroke();
  }
  ctx.restore();
}
function drawFallbackFrog(x, y, r, rotation, pop) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rotation); ctx.scale(r / 29, r / 29 * (1 + pop * .08));
  const green = ctx.createLinearGradient(-24, -24, 27, 32); green.addColorStop(0, '#9aff46'); green.addColorStop(.55, '#38d642'); green.addColorStop(1, '#168b54');
  ctx.fillStyle = green; ctx.strokeStyle = '#142348'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(0, 8, 24, 27, -.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#dcff92'; ctx.beginPath(); ctx.ellipse(5, 14, 14, 18, -.05, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = green; ctx.beginPath(); ctx.ellipse(0, -11, 29, 23, -.04, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f7fff0'; ctx.beginPath(); ctx.ellipse(-13, -21, 9, 11, -.12, 0, Math.PI * 2); ctx.ellipse(9, -23, 10, 12, .12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#152044'; ctx.beginPath(); ctx.arc(-10, -19, 4.5, 0, Math.PI * 2); ctx.arc(12, -21, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffeaa1'; ctx.beginPath(); ctx.moveTo(-18, -34); ctx.lineTo(-15, -49); ctx.lineTo(-4, -41); ctx.lineTo(2, -57); ctx.lineTo(10, -40); ctx.lineTo(19, -49); ctx.lineTo(21, -32); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d743db'; ctx.beginPath(); ctx.moveTo(-22, 1); ctx.quadraticCurveTo(-39, 20, -31, 34); ctx.quadraticCurveTo(-20, 27, -15, 17); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = green; ctx.beginPath(); ctx.ellipse(-24, 25, 12, 6, -.45, 0, Math.PI * 2); ctx.ellipse(21, 25, 13, 6, .4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#173048'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(8, -3); ctx.quadraticCurveTo(18, 2, 25, -4); ctx.stroke();
  ctx.restore();
}
function drawFrog() {
  const x = frog.x - cameraX, y = frog.y;
  ctx.save(); ctx.globalAlpha = .25; ctx.fillStyle = '#133d46'; ctx.beginPath(); ctx.ellipse(x, groundY(frog.x) - 4, frog.r * 1.05, frog.r * .28, 0, 0, 7); ctx.fill(); ctx.restore();
  const pop = reducedMotion ? 0 : Math.max(0, frog.hopPulse);
  ctx.save();
  if (frog.hitFlash > 0) ctx.filter = 'brightness(1.8) saturate(.5)';
  if (images.frog.complete && images.frog.naturalWidth) drawImageFit(images.frog, x, y, frog.r * 2.65 * (1 - pop * .16), frog.r * 2.95 * (1 + pop * .3), frog.rotation);
  else drawFallbackFrog(x, y, frog.r, frog.rotation, pop);
  ctx.restore();
}
function render() {
  ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,W,H); ctx.save();
  if (!reducedMotion && launchShake > 0) ctx.translate(Math.sin(performance.now() * .09) * launchShake * 12, Math.cos(performance.now() * .12) * launchShake * 8);
  drawBackground(); drawParallax(); drawCourseLandmarks(); drawGround(); drawLauncher();
  for (const o of obstacles) drawObstacle(o);
  for (const p of particles) { ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x-cameraX,p.y,p.size,0,7);ctx.fill(); }
  ctx.globalAlpha=1; drawSpeedTrail(); drawFrog(); drawAim();
  for (const f of floaters) { ctx.globalAlpha=f.life;ctx.fillStyle=f.color;ctx.strokeStyle='#14133f';ctx.lineWidth=5;ctx.font=`900 ${18*scale}px Orbitron`;ctx.textAlign='center';ctx.strokeText(f.text,f.x-cameraX,f.y);ctx.fillText(f.text,f.x-cameraX,f.y); }
  ctx.globalAlpha=1;
  ctx.restore();
  if (!reducedMotion && launchFlash > 0) { const flash = ctx.createRadialGradient(W*.30,H*.66,0,W*.30,H*.66,Math.max(W,H)*.8); flash.addColorStop(0,`rgba(238,255,175,${Math.min(.48,launchFlash*.48)})`); flash.addColorStop(.25,`rgba(71,255,240,${Math.min(.19,launchFlash*.19)})`); flash.addColorStop(1,'rgba(71,255,240,0)'); ctx.fillStyle=flash;ctx.fillRect(0,0,W,H); }
}
function loop(now){const dt=Math.min(.032,Math.max(0,(now-lastTime)/1000));lastTime=now;if(!document.hidden){if(!paused){if(hitStopRemaining>0)hitStopRemaining=Math.max(0,hitStopRemaining-dt);else update(dt);}render();}requestAnimationFrame(loop);}

let keyCharging = false;
function setMuted(value) {
  muted = Boolean(value);
  writeStoredValue('kingFrogMuted', muted ? 1 : 0);
  updateMuteButton(); syncSettingsSound(); music.muted = muted;
  if (muted) music.pause(); else unlockAudio();
}
function syncSettingsSound() {
  settingsSoundButton.textContent = muted ? 'OFF' : 'ON';
  settingsSoundButton.setAttribute('aria-pressed', String(!muted));
  settingsSoundButton.setAttribute('aria-label', muted ? 'Turn sound and music on' : 'Turn sound and music off');
}
function purchaseUpgrade(key) {
  if (!Object.hasOwn(UPGRADE_COSTS, key)) return;
  const level = profile.upgrades[key];
  const cost = UPGRADE_COSTS[key][level];
  if (cost === undefined || totalCoins < cost) { workshopFeedback.textContent = cost === undefined ? 'That upgrade is already at maximum level.' : 'Collect more royal coins to upgrade.'; return; }
  totalCoins -= cost; profile.upgrades[key]++;
  writeStoredValue('kingFrogCoins', totalCoins); saveProfile(); updateWalletUI(); renderWorkshop();
  workshopFeedback.textContent = `${key === 'engine' ? 'Quantum Engine' : key === 'spring' ? 'Bounce Core' : 'Golden Purse'} upgraded to level ${profile.upgrades[key]}!`;
  liveAnnouncer.textContent = workshopFeedback.textContent; ping(920, .14); haptic(18);
}
function claimMission(id) {
  ensureDaily();
  const task = DAILY_TASKS.find(item => item.id === id);
  if (!task || profile.daily.claimed[id] || profile.daily[id] < task.target) return;
  profile.daily.claimed[id] = true; totalCoins += task.reward;
  writeStoredValue('kingFrogCoins', totalCoins); saveProfile(); updateWalletUI(); renderMissions(); renderWorkshop();
  missionFeedback.textContent = `Bounty claimed! ${task.reward} royal coins added to the treasury.`;
  liveAnnouncer.textContent = missionFeedback.textContent; ping(1120, .18); haptic(22);
}
function startFlight() { unlockAudio(); reset(); }
window.addEventListener('keydown', e => {
  if (e.code === 'Tab') {
    if (!startupClosed) {
      e.preventDefault();
      const items = [...startupScreen.querySelectorAll('button:not([disabled])')].filter(button => getComputedStyle(button).display !== 'none');
      if (!items.length) { startupScreen.focus({ preventScroll: true }); return; }
      const current = items.indexOf(document.activeElement);
      const next = e.shiftKey ? (current <= 0 ? items.length - 1 : current - 1) : (current < 0 || current === items.length - 1 ? 0 : current + 1);
      items[next].focus({ preventScroll: true });
      return;
    }
    const dialog = pauseOverlay.style.display === 'flex' ? pauseOverlay : activePage;
    if (dialog) {
      const items = [...dialog.querySelectorAll('button:not([disabled])')];
      const first = items[0], last = items[items.length - 1];
      if (items.length && e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (items.length && !e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    return;
  }
  if (e.code === 'Escape') {
    if (pauseOverlay.style.display === 'flex') { e.preventDefault(); setPaused(false); }
    else if (activePage && activePage !== homeScreen) { e.preventDefault(); closePage(); }
    else if (state === 'flying') { e.preventDefault(); setPaused(true); }
    return;
  }
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    if (e.target.closest?.('button, a, input, textarea, select') || state !== 'ready' || e.repeat) return;
    e.preventDefault();
    const currentAngle = Math.atan2(aimY, aimX);
    setLaunchAngle(currentAngle + (e.code === 'ArrowLeft' ? -1 : 1) * 3 * Math.PI / 180);
    coachTitle.textContent = 'AIM YOUR FLIGHT';
    coachHelp.textContent = 'Hold Space to charge, then release to launch.';
    updateChargeUI();
    liveAnnouncer.textContent = `Launch arc set to ${Math.round(Math.atan2(aimY, aimX) * 180 / Math.PI)} degrees.`;
    return;
  }
  if (e.code !== 'Space' && e.code !== 'Enter' && e.code !== 'ArrowUp') return;
  if (e.target.closest?.('button, a, input, textarea, select')) return;
  e.preventDefault(); if (e.repeat) return;
  if (state === 'flying') { if (!paused) useHop(); return; }
  if (state === 'ended') { startFlight(); return; }
  if (state === 'ready' && !dragging) {
    unlockAudio(); keyCharging = true; chargeAmount = 0;
    coach.classList.add('charging'); coachTitle.textContent = 'RELEASE TO LAUNCH!'; coachHelp.textContent = 'Hold to charge · use ← / → to tune your arc.'; updateChargeUI();
  }
});
window.addEventListener('keyup', e => {
  if (!keyCharging || (e.code !== 'Space' && e.code !== 'Enter' && e.code !== 'ArrowUp')) return;
  e.preventDefault(); keyCharging = false; if (state === 'ready') launch();
});
window.addEventListener('blur', () => {
  const wasCharging = keyCharging || dragging;
  keyCharging = false; dragging = false;
  if (state === 'ready' && wasCharging) restoreReadyCoach();
});

document.querySelector('#start-run').addEventListener('click', startFlight);
document.querySelector('#daily-preview').addEventListener('click', () => openPage(missionsScreen));
document.querySelector('#open-missions').addEventListener('click', () => openPage(missionsScreen));
document.querySelector('#open-workshop').addEventListener('click', () => openPage(workshopScreen));
document.querySelector('#open-settings').addEventListener('click', () => openPage(settingsScreen));
document.querySelectorAll('[data-back="true"]').forEach(button => button.addEventListener('click', closePage));
missionList.addEventListener('click', e => { const button = e.target.closest('[data-claim]'); if (button) claimMission(button.dataset.claim); });
workshopScreen.addEventListener('click', e => { const button = e.target.closest('[data-upgrade]'); if (button) purchaseUpgrade(button.dataset.upgrade); });
settingsSoundButton.addEventListener('click', () => setMuted(!muted));
againButton.addEventListener('click', startFlight);
pauseButton.addEventListener('click', () => setPaused(true));
resumeButton.addEventListener('click', () => setPaused(false));
pauseRestartButton.addEventListener('click', startFlight);
pauseHomeButton.addEventListener('click', finish);
document.querySelector('#result-home').addEventListener('click', showHome);
document.querySelector('#result-missions').addEventListener('click', () => openPage(missionsScreen));
shareButton.addEventListener('click', async () => {
  const meters = Number.parseInt(summaryDistance.textContent, 10) || 0;
  const shareData = { title: 'King Frog Launcher', text: `I launched the King Frog ${meters}m and earned ${collected} royal coins! Can you beat my run?`, url: location.href };
  try {
    if (navigator.share) {
      await navigator.share(shareData);
      shareFeedback.textContent = 'Your royal run is ready to share!';
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`);
      shareFeedback.textContent = 'Score copied — share it with your kingdom!';
    } else {
      shareFeedback.textContent = 'Sharing is not available in this browser.';
    }
  } catch (error) {
    if (error?.name !== 'AbortError') shareFeedback.textContent = 'Could not share just now. Give it another try.';
  }
});
function updateMuteButton() {
  muteButton.textContent = muted ? '×' : '♫';
  muteButton.setAttribute('aria-pressed', String(muted));
  muteButton.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
}
updateMuteButton(); syncSettingsSound();
document.addEventListener('click', e => {
  const button = e.target.closest?.('button');
  if (button && !button.disabled) playSynth('ui');
});
muteButton.addEventListener('click', () => setMuted(!muted));
resize(); showStartup(); requestAnimationFrame(loop);
