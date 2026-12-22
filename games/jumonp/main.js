const container = document.getElementById('game-container');
const canvas = document.createElement('canvas');
canvas.tabIndex = 0;
canvas.setAttribute('role', 'application');
canvas.setAttribute('aria-label', 'JUMONP timing game. Main goal: beat your best landing streak. Tap or click as the ring meets the monster shadow; one miss ends the run. Press Space or Enter to start, retry, or time a bounce. Press P or Escape to pause or resume. Press M or tap the speaker in the top-right corner to mute or unmute.');
canvas.setAttribute('aria-keyshortcuts', 'Space Enter M P Escape');
container.appendChild(canvas);
const liveStatus = document.createElement('div');
liveStatus.className = 'sr-only';
liveStatus.setAttribute('aria-live', 'polite');
liveStatus.setAttribute('aria-atomic', 'true');
liveStatus.textContent = 'JUMONP. Main goal: beat your best landing streak. Tap or click as the ring meets the shadow; one miss ends the run. Optional side quests and streak bonuses earn extra points.';
container.appendChild(liveStatus);
const ctx = canvas.getContext('2d');

function announce(message) {
  liveStatus.textContent = message;
}

function loadImage(src) {
  const image = new Image();
  image.src = src;
  return image;
}

const monsterImg = loadImage('assets/monster.webp');
const bgImg = loadImage('assets/sky-bg.webp');
const music = new Audio('assets/audio/bounce-music.mp3');
music.loop = true;
music.volume = 0.4;
const boing = new Audio('assets/audio/boing.mp3');
let muted = readMuted();
let audioCtx = null;

function updateSoundLabel() {
  canvas.setAttribute('aria-label', `JUMONP timing game. Main goal: beat your best landing streak. Tap or click as the ring meets the monster shadow; one miss ends the run. Press Space or Enter to start, retry, or time a bounce. Press P or Escape to pause or resume. Press M or tap the speaker in the top-right corner to mute or unmute. Sound is ${muted ? 'muted' : 'on'}.`);
}

updateSoundLabel();

let W = 0;
let H = 0;
let dpr = 1;
let safeTop = 0;
let safeRight = 0;
let safeBottom = 0;
let safeLeft = 0;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  const insets = getComputedStyle(container);
  safeTop = parseFloat(insets.getPropertyValue('--safe-top')) || 0;
  safeRight = parseFloat(insets.getPropertyValue('--safe-right')) || 0;
  safeBottom = parseFloat(insets.getPropertyValue('--safe-bottom')) || 0;
  safeLeft = parseFloat(insets.getPropertyValue('--safe-left')) || 0;
}
window.addEventListener('resize', resize);
resize();

const WINDOW_TIME = 0.16;
const PERFECT_TIME = 0.055;
const MEH_TIME = 0.3;
const BASE_HOP_TIME = 1.04;
const MILESTONE_STEP = 5;
const RHYTHM_PATTERNS = [
  [1.04, 0.88, 1.17, 0.82, 1.09],
  [0.86, 1.16, 0.94, 1.21, 0.83],
  [1.18, 0.84, 1.11, 0.89, 0.81, 1.14],
  [0.91, 1.19, 0.85, 1.08, 0.82],
];
const RUN_CONTRACTS = [
  { id: 'perfects', title: 'LAND 3 PERFECTS', target: 3, baseReward: 250 },
  { id: 'streak', title: 'REACH A 10 STREAK', target: 10, baseReward: 300 },
  { id: 'multiplier', title: 'REACH ×2.00 MULTIPLIER', target: 2, baseReward: 350 },
];
let lastContractIndex = -1;

function readRecord(key) {
  try {
    const value = Number(localStorage.getItem(key) || 0);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

function readMuted() {
  try {
    return localStorage.getItem('bounceMuted') === 'true';
  } catch {
    return false;
  }
}

function formatNumber(value) {
  return new Intl.NumberFormat().format(value);
}

function formatDuration(seconds) {
  const totalSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(totalSeconds / 60);
  const remainder = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${remainder}`;
}

const state = {
  mode: 'menu',
  y: 0,
  vy: 0,
  gravity: 2600,
  profile: { duration: BASE_HOP_TIME, height: 0 },
  menuTime: 0,
  runTime: 0,
  hitStop: 0,
  flashTimer: 0,
  flashColor: '#ffe14d',
  streak: 0,
  score: 0,
  multiplier: 1,
  peakMultiplier: 1,
  multiplierPulse: 0,
  milestoneTimer: 0,
  milestoneBonus: 0,
  bonusCount: 0,
  contract: null,
  contractReward: 0,
  best: readRecord('bounceBest'),
  bestScore: readRecord('bounceBestScore'),
  gradeCounts: { PERFECT: 0, NICE: 0, MEH: 0 },
  newRecord: false,
  newBestStreak: false,
  newBestScore: false,
  gameOverReason: '',
  squash: 0,
  shake: 0,
  shakePhase: 0,
  graceTimer: 0,
  patternStep: 0,
  activePattern: RHYTHM_PATTERNS[0],
  particles: [],
  popups: [],
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function floorY() {
  return H * 0.8;
}

function monsterSize() {
  return Math.min(W, H) * 0.28;
}

function menuCardHeight() {
  return Math.min(220, Math.max(112, H * 0.32));
}

function timeToLand() {
  const g = state.gravity;
  const discriminant = state.vy * state.vy + 2 * g * state.y;
  return (state.vy + Math.sqrt(Math.max(0, discriminant))) / g;
}

function gradeTiming(offset) {
  const error = Math.abs(offset);
  if (error <= PERFECT_TIME) return 'PERFECT';
  if (error <= WINDOW_TIME) return 'NICE';
  if (error <= MEH_TIME) return 'MEH';
  return null;
}

function flowRank(streak) {
  if (streak >= 25) return 'LEGEND';
  if (streak >= 20) return 'FEVER';
  if (streak >= 15) return 'FLOW';
  if (streak >= 10) return 'GROOVE';
  if (streak >= 5) return 'ON BEAT';
  if (streak >= 3) return 'RHYTHM';
  return 'WARM-UP';
}

function feedbackColorForGrade(grade) {
  return { PERFECT: '#ffe14d', NICE: '#7dffcf', MEH: '#ffb347' }[grade] || '#fff';
}

function contractProgressLabel(contract) {
  const progress = Math.min(contract.progress, contract.target);
  return contract.id === 'multiplier'
    ? `×${progress.toFixed(2)}/×${contract.target.toFixed(2)}`
    : `${progress}/${contract.target}`;
}

function nextHopProfile(landings) {
  const baseTime = Math.max(0.78, BASE_HOP_TIME - landings * 0.007);
  let pace = 1;

  if (landings >= 3) {
    if (state.patternStep === 0) {
      const patternIndex = Math.floor(Math.random() * RHYTHM_PATTERNS.length);
      state.activePattern = RHYTHM_PATTERNS[patternIndex];
    }
    pace = state.activePattern[state.patternStep];
    state.patternStep = (state.patternStep + 1) % state.activePattern.length;
    const jitter = Math.min(0.075, 0.025 + landings * 0.002);
    pace *= 1 + (Math.random() * 2 - 1) * jitter;
  } else if (landings > 0) {
    pace = 1 + (Math.random() * 2 - 1) * 0.035;
  }

  const duration = clamp(baseTime * pace, 0.63, 1.38);
  const heightFactor = clamp(0.35 + (pace - 1) * 0.12, 0.29, 0.39);
  const maxJumpHeight = Math.max(24, floorY() - monsterSize() - safeTop - 16);
  const height = Math.min(maxJumpHeight, Math.max(120, H * heightFactor));
  const gravity = (8 * height) / (duration * duration);
  const launchVelocity = (4 * height) / duration;

  state.profile = { duration, height, pace };
  state.gravity = gravity;
  state.vy = launchVelocity;
}

function startGame() {
  state.mode = 'play';
  state.streak = 0;
  state.score = 0;
  state.runTime = 0;
  state.hitStop = 0;
  state.flashTimer = 0;
  state.shake = 0;
  state.multiplier = 1;
  state.peakMultiplier = 1;
  state.multiplierPulse = 0;
  state.milestoneTimer = 0;
  state.milestoneBonus = 0;
  state.bonusCount = 0;
  const availableContracts = RUN_CONTRACTS.map((_, index) => index).filter((index) => index !== lastContractIndex);
  const contractIndex = availableContracts[Math.floor(Math.random() * availableContracts.length)] ?? 0;
  lastContractIndex = contractIndex;
  state.contract = { ...RUN_CONTRACTS[contractIndex], progress: 0, complete: false };
  state.contractReward = 0;
  state.gradeCounts = { PERFECT: 0, NICE: 0, MEH: 0 };
  state.newRecord = false;
  state.newBestStreak = false;
  state.newBestScore = false;
  state.squash = 0;
  state.y = 0;
  state.vy = 0;
  state.graceTimer = 0;
  state.patternStep = 0;
  state.activePattern = RHYTHM_PATTERNS[0];
  state.particles.length = 0;
  state.popups.length = 0;
  nextHopProfile(0);
  unlockAudio();
  announce(`Run started. Main goal: beat your best streak of ${state.best}; next target ${state.best + 1}. Optional side quest: ${state.contract.title}, worth ${state.contract.baseReward} points times your multiplier. Tap as the ring closes around the shadow.`);
}

function unlockAudio() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      try {
        audioCtx = new AudioContextClass();
      } catch {
        audioCtx = null;
      }
    }
  }
  if (audioCtx?.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  if (!muted && music.paused && state.mode !== 'paused') {
    music.play().catch(() => {});
  }
}

function playBoing() {
  if (muted) return;
  boing.currentTime = 0;
  boing.playbackRate = 0.96 + Math.random() * 0.08;
  boing.play().catch(() => {});
}

function playTone(frequency, duration, type = 'triangle', volume = 0.07, pitchShift = 0, delay = 0) {
  if (muted || !audioCtx) return;
  const start = audioCtx.currentTime + delay;
  const startFrequency = frequency * (0.97 + Math.random() * 0.06);
  const oscillator = audioCtx.createOscillator();
  const envelope = audioCtx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(startFrequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, startFrequency + pitchShift), start + duration);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(volume, start + 0.006);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(envelope).connect(audioCtx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.01);
}

function playHitSfx(grade) {
  const notes = { PERFECT: [880, 140], NICE: [660, 90], MEH: [440, -35] };
  const [frequency, pitchShift] = notes[grade];
  playTone(frequency, 0.085, grade === 'MEH' ? 'sine' : 'triangle', 0.065, pitchShift);
}

function playRewardSfx() {
  playTone(880, 0.11, 'triangle', 0.075, 120);
  playTone(1175, 0.14, 'triangle', 0.07, 150, 0.075);
  playTone(1568, 0.16, 'sine', 0.06, 100, 0.15);
}

function playUiSfx() {
  playTone(620, 0.045, 'square', 0.03, 45);
}

function pulseHaptics(grade, milestone) {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  const pulse = milestone ? [18, 35, 28] : grade === 'PERFECT' ? 18 : grade === 'NICE' ? 11 : 6;
  try {
    navigator.vibrate(pulse);
  } catch {
    // Haptics are optional and may be unavailable or disabled by the browser.
  }
}

function playFail() {
  if (muted || !audioCtx) return;
  const oscillator = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  oscillator.type = 'sawtooth';
  oscillator.frequency.setValueAtTime(210 + Math.random() * 20, audioCtx.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(60 + Math.random() * 6, audioCtx.currentTime + 0.4);
  gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.4);
  oscillator.connect(gain).connect(audioCtx.destination);
  oscillator.start();
  oscillator.stop(audioCtx.currentTime + 0.4);
}

function addPopup(message, color, size = 30, y = null) {
  const startY = y ?? floorY() - monsterSize() * 1.4;
  state.popups.push({
    text: message,
    color,
    size,
    x: W / 2,
    y: startY,
    startY,
    elapsed: 0,
    duration: 0.9,
    rise: 48,
    life: 1,
  });
}

function burst(color, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.PI + Math.random() * Math.PI;
    const speed = 150 + Math.random() * 350;
    const life = 0.6 + Math.random() * 0.4;
    state.particles.push({
      x: W / 2,
      y: floorY(),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life,
      maxLife: life,
      size: 2.5 + Math.random() * 4,
      color,
    });
  }
}

function successfulJump(grade) {
  const pointsByGrade = { PERFECT: 100, NICE: 50, MEH: 10 };
  const multiplierGainByGrade = { PERFECT: 0.25, NICE: 0.15, MEH: 0.05 };
  const previousMultiplier = state.multiplier;
  state.multiplier = Math.min(5, Math.round((state.multiplier + multiplierGainByGrade[grade]) * 100) / 100);
  state.peakMultiplier = Math.max(state.peakMultiplier, state.multiplier);
  const multiplierGain = Math.round((state.multiplier - previousMultiplier) * 100) / 100;
  const points = Math.round(pointsByGrade[grade] * state.multiplier);
  state.gradeCounts[grade] += 1;
  state.score += points;
  state.streak += 1;
  const milestoneTier = Math.floor(state.streak / MILESTONE_STEP);
  const milestoneBonus = state.streak % MILESTONE_STEP === 0
    ? Math.round(100 * milestoneTier * state.multiplier)
    : 0;
  if (milestoneBonus > 0) {
    state.score += milestoneBonus;
    state.milestoneTimer = 1.5;
    state.milestoneBonus = milestoneBonus;
    state.bonusCount += 1;
  }
  let contractReward = 0;
  if (state.contract && !state.contract.complete) {
    if (state.contract.id === 'perfects' && grade === 'PERFECT') {
      state.contract.progress += 1;
    } else if (state.contract.id === 'streak') {
      state.contract.progress = state.streak;
    } else if (state.contract.id === 'multiplier') {
      state.contract.progress = Math.max(state.contract.progress, state.multiplier);
    }
    if (state.contract.progress >= state.contract.target) {
      state.contract.complete = true;
      state.contractReward = Math.round(state.contract.baseReward * state.multiplier);
      contractReward = state.contractReward;
      state.score += contractReward;
    }
  }
  const heavyImpact = grade === 'PERFECT' || milestoneBonus > 0 || contractReward > 0;
  state.hitStop = Math.max(state.hitStop, heavyImpact ? 0.055 : grade === 'NICE' ? 0.025 : 0);
  state.shake = Math.max(state.shake, milestoneBonus > 0 || contractReward > 0 ? 0.15 : grade === 'PERFECT' ? 0.11 : grade === 'NICE' ? 0.06 : 0.025);
  state.flashColor = feedbackColorForGrade(grade);
  state.flashTimer = heavyImpact ? 0.17 : 0.1;
  state.multiplierPulse = 1;
  state.y = 0;
  state.graceTimer = 0;
  state.squash = 1;
  nextHopProfile(state.streak);

  const feedback = {
    PERFECT: { color: '#ffe14d', particles: 24 },
    NICE: { color: '#7dffcf', particles: 12 },
    MEH: { color: '#ffb347', particles: 7 },
  }[grade];
  let scorePopupY = null;
  let multiplierPopupY = null;
  if (multiplierGain > 0) {
    const popupScale = clamp(Math.min(W, H) / 400, 0.72, 1.2);
    const scorePopupSize = 30 * popupScale;
    const multiplierPopupSize = 19 * popupScale;
    const hudBottom = Math.max(safeTop + 8, H * 0.02) + Math.min(132, H * 0.28);
    const baseScorePopupY = floorY() - monsterSize() * 1.4;
    const minMultiplierPopupY = hudBottom + multiplierPopupSize * 0.65 + 2;
    const minimumSeparation = (scorePopupSize + multiplierPopupSize) * 0.5 + 4;
    const desiredSeparation = monsterSize() * 1.1;
    const availableSeparation = baseScorePopupY - minMultiplierPopupY;
    const popupSeparation = Math.max(
      minimumSeparation,
      Math.min(desiredSeparation, availableSeparation),
    );
    scorePopupY = Math.max(baseScorePopupY, minMultiplierPopupY + popupSeparation);
    multiplierPopupY = scorePopupY - popupSeparation;
  }
  addPopup(`${grade === 'MEH' ? 'MEH' : `${grade}!`} +${formatNumber(points)}`, feedback.color, 30, scorePopupY);
  if (multiplierGain > 0) {
    const reachedMax = state.multiplier === 5 && previousMultiplier < 5;
    const boostLabel = reachedMax
      ? `MAX ×${state.multiplier.toFixed(2)}!  +${multiplierGain.toFixed(2)}`
      : `×${state.multiplier.toFixed(2)}  +${multiplierGain.toFixed(2)}`;
    addPopup(boostLabel, '#ffe14d', 19, multiplierPopupY);
  }
  const milestoneMessage = milestoneBonus > 0 ? ` Streak milestone! ${formatNumber(milestoneBonus)} bonus points.` : '';
  const contractMessage = contractReward > 0 ? ` Contract complete! ${formatNumber(contractReward)} bonus points.` : '';
  const contractProgressMessage = state.contract
    ? ` Contract ${state.contract.title}: ${contractProgressLabel(state.contract)}${state.contract.complete ? ', complete.' : '.'}`
    : '';
  announce(`${grade === 'MEH' ? 'Meh' : grade.charAt(0) + grade.slice(1).toLowerCase()}, ${points} points at ${state.multiplier.toFixed(2)} times multiplier. Multiplier ${multiplierGain > 0 ? `increased by ${multiplierGain.toFixed(2)}` : 'at maximum'}.${milestoneMessage}${contractMessage}${contractProgressMessage} Score ${state.score}. Streak ${state.streak}.`);
  burst(feedback.color, feedback.particles);
  if (milestoneBonus > 0 || contractReward > 0) {
    burst('#ffe14d', contractReward > 0 ? 30 : 22);
    playRewardSfx();
  }
  pulseHaptics(grade, milestoneBonus > 0 || contractReward > 0);
  playHitSfx(grade);
  playBoing();
}

function gameOver(reason) {
  if (state.mode !== 'play') return;
  state.mode = 'over';
  state.gameOverReason = reason;
  state.hitStop = 0.06;
  state.flashTimer = 0.18;
  state.flashColor = '#ff5a5a';
  state.multiplier = 1;
  state.multiplierPulse = 0;
  state.shake = 0.4;
  state.y = 0;
  state.vy = 0;
  state.squash = 1.4;
  burst('#ff5a5a', 20);
  addPopup(reason, '#ff6b6b');
  playFail();
  const newBestStreak = state.streak > state.best;
  const newBestScore = state.score > state.bestScore;
  let newRecord = false;
  if (newBestStreak) {
    state.best = state.streak;
    newRecord = true;
  }
  if (newBestScore) {
    state.bestScore = state.score;
    newRecord = true;
  }
  state.newRecord = newRecord;
  state.newBestStreak = newBestStreak;
  state.newBestScore = newBestScore;
  if (newRecord) {
    try {
      localStorage.setItem('bounceBest', String(state.best));
      localStorage.setItem('bounceBestScore', String(state.bestScore));
    } catch {
      // Bests still apply for this run if storage is unavailable.
    }
  }
  window.ProgressLogger?.logProgress?.('game_over', { streak: state.streak, score: state.score, peakMultiplier: state.peakMultiplier, bonusCount: state.bonusCount, contract: state.contract ? { id: state.contract.id, complete: state.contract.complete, reward: state.contractReward } : null, grades: { ...state.gradeCounts } });
  const contractSummary = state.contract?.complete
    ? `Side quest complete: ${state.contract.title}, ${formatNumber(state.contractReward)} bonus points.`
    : `Optional side quest progress: ${state.contract?.title ?? 'none'} ${state.contract ? contractProgressLabel(state.contract) : ''}.`;
  announce(`Game over, ${reason.toLowerCase()}. Rank ${flowRank(state.streak)}; run time ${formatDuration(state.runTime)}; peak multiplier ${state.peakMultiplier.toFixed(2)}; ${state.bonusCount} streak bonuses earned. ${contractSummary} Grades: ${state.gradeCounts.PERFECT} Perfect, ${state.gradeCounts.NICE} Nice, ${state.gradeCounts.MEH} Meh. ${state.newBestStreak ? 'New best streak! ' : state.newBestScore ? 'New best score! ' : ''}Final score ${state.score}; streak ${state.streak}. Best score ${state.bestScore}; best streak ${state.best}. Next streak target ${state.best + 1}. Press Space, Enter, or tap anywhere to retry.`);
}

function toggleMute() {
  muted = !muted;
  try {
    localStorage.setItem('bounceMuted', String(muted));
  } catch {
    // Audio preference remains active for this session if storage is unavailable.
  }
  if (muted) {
    music.pause();
  } else if (state.mode !== 'paused') {
    music.play().catch(() => {});
  }
  updateSoundLabel();
  announce(muted ? 'Sound muted.' : 'Sound on.');
}

function isSpeakerHit(x, y) {
  return x > W - safeRight - 76 && x < W - safeRight && y >= safeTop && y < safeTop + 76;
}

function pauseButtonRect() {
  return { x: safeLeft + 16, y: safeTop + 16, width: 42, height: 46 };
}

function isPauseHit(x, y) {
  const rect = pauseButtonRect();
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

function pauseMenuLayout() {
  const width = Math.max(1, Math.min(380, W - 24));
  const height = Math.max(1, Math.min(250, H - 24));
  const x = (W - width) / 2;
  const y = (H - height) / 2;
  const buttonWidth = Math.max(1, Math.min(300, width - 32));
  const buttonHeight = Math.min(44, height * 0.2);
  const gap = Math.min(10, height * 0.05);
  const buttonX = (W - buttonWidth) / 2;
  const buttonTop = y + height - buttonHeight * 2 - gap - 16;
  return {
    x, y, width, height,
    resume: { x: buttonX, y: buttonTop, width: buttonWidth, height: buttonHeight },
    restart: { x: buttonX, y: buttonTop + buttonHeight + gap, width: buttonWidth, height: buttonHeight },
  };
}

function pauseMenuButtonAt(x, y) {
  const layout = pauseMenuLayout();
  if (pointInRect(x, y, layout.resume)) return 'resume';
  if (pointInRect(x, y, layout.restart)) return 'restart';
  return null;
}

function pauseGame(fromVisibility = false) {
  if (state.mode !== 'play') return;
  state.mode = 'paused';
  state.hitStop = 0;
  state.shake = 0;
  state.flashTimer = 0;
  music.pause();
  if (!fromVisibility) playUiSfx();
  announce(fromVisibility
    ? 'Run paused because the page was hidden. Press P, Escape, Space, or Enter to resume.'
    : 'Game paused. Press P, Escape, Space, or Enter to resume.');
}

function resumeGame() {
  if (state.mode !== 'paused') return;
  state.mode = 'play';
  last = performance.now();
  unlockAudio();
  playUiSfx();
  announce('Run resumed. Tap when the ring meets the shadow.');
}

function handleTap(x, y) {
  unlockAudio();
  if (isSpeakerHit(x, y)) {
    playUiSfx();
    toggleMute();
    return;
  }
  if (state.mode === 'paused') {
    const action = pauseMenuButtonAt(x, y);
    if (action === 'resume') resumeGame();
    else if (action === 'restart') {
      playUiSfx();
      startGame();
    }
    return;
  }
  if (state.mode === 'play' && isPauseHit(x, y)) {
    pauseGame();
    return;
  }
  if (state.mode !== 'play') {
    playUiSfx();
    startGame();
    return;
  }

  if (state.graceTimer > 0) {
    const timeAfterLanding = MEH_TIME - state.graceTimer;
    const grade = gradeTiming(timeAfterLanding);
    if (grade) successfulJump(grade);
    return;
  }

  const grade = gradeTiming(timeToLand());
  if (grade) {
    successfulJump(grade);
  } else {
    gameOver('Too early!');
  }
}

let speakerHover = false;
let pauseHover = false;
let pauseMenuHover = '';
canvas.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  canvas.focus({ preventScroll: true });
  handleTap(event.clientX, event.clientY);
});
canvas.addEventListener('pointermove', (event) => {
  const overSpeaker = isSpeakerHit(event.clientX, event.clientY);
  const overPause = state.mode === 'play' && isPauseHit(event.clientX, event.clientY);
  pauseMenuHover = state.mode === 'paused' && event.pointerType === 'mouse'
    ? pauseMenuButtonAt(event.clientX, event.clientY) || ''
    : '';
  speakerHover = event.pointerType === 'mouse' && overSpeaker;
  pauseHover = event.pointerType === 'mouse' && overPause;
  canvas.style.cursor = overSpeaker || overPause || pauseMenuHover ? 'pointer' : 'default';
});
canvas.addEventListener('pointerleave', () => {
  speakerHover = false;
  pauseHover = false;
  pauseMenuHover = '';
  canvas.style.cursor = 'default';
});

window.addEventListener('keydown', (event) => {
  if (event.repeat || ['INPUT', 'TEXTAREA'].includes(event.target?.tagName)) return;
  if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') {
    event.preventDefault();
    if (state.mode === 'play') pauseGame();
    else if (state.mode === 'paused') resumeGame();
    return;
  }
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    if (state.mode === 'paused') resumeGame();
    else handleTap(W / 2, H / 2);
  } else if (event.key.toLowerCase() === 'm') {
    event.preventDefault();
    unlockAudio();
    playUiSfx();
    toggleMute();
  }
});

function update(dt) {
  if (state.mode === 'paused') return;
  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dt);
    return;
  }
  if (state.mode === 'play') state.runTime += dt;

  if (state.mode === 'play') {
    if (state.graceTimer > 0) {
      state.graceTimer -= dt;
      if (state.graceTimer <= 0) {
        state.graceTimer = 0;
        gameOver('Too late!');
      }
    } else {
      state.vy -= state.gravity * dt;
      state.y += state.vy * dt;
      const maxJumpHeight = Math.max(0, floorY() - monsterSize() - safeTop - 16);
      if (state.y > maxJumpHeight) {
        state.y = maxJumpHeight;
        state.vy = Math.min(0, state.vy);
      }
      if (state.y <= 0) {
        state.y = 0;
        state.vy = 0;
        state.squash = 0.8;
        state.graceTimer = MEH_TIME;
      }
    }
  } else if (state.mode === 'menu') {
    state.menuTime += dt;
    const phase = (state.menuTime % 1.55) / 1.55;
    const menuTop = Math.max(safeTop + 8, H * 0.03);
    const freeBounce = Math.max(0, floorY() - monsterSize() - menuTop - menuCardHeight() - 18);
    state.y = Math.sin(phase * Math.PI) * Math.min(H * 0.22, freeBounce);
    state.squash = phase < 0.04 ? (0.04 - phase) * 12 : 0;
  }

  state.squash = Math.max(0, state.squash - dt * 5);
  state.multiplierPulse = Math.max(0, state.multiplierPulse - dt * 2.4);
  state.milestoneTimer = Math.max(0, state.milestoneTimer - dt);
  state.flashTimer = Math.max(0, state.flashTimer - dt);
  state.shake = Math.max(0, state.shake - dt);
  state.shakePhase += dt * 52;
  for (const particle of state.particles) {
    particle.vy += 900 * dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
    if (particle.x < 0 || particle.x > W || particle.y < 0 || particle.y > H) particle.life = 0;
  }
  state.particles = state.particles.filter((particle) => particle.life > 0);
  for (const popup of state.popups) {
    popup.elapsed = Math.min(popup.duration, popup.elapsed + dt);
    const progress = popup.elapsed / popup.duration;
    const easedRise = 1 - Math.pow(1 - progress, 3);
    popup.y = clamp(popup.startY - popup.rise * easedRise, safeTop + 12, H - safeBottom - 12);
    popup.life = 1 - progress;
  }
  state.popups = state.popups.filter((popup) => popup.life > 0);
}

function drawBackground() {
  if (bgImg.complete && bgImg.naturalWidth) {
    const scale = Math.max(W / bgImg.naturalWidth, H / bgImg.naturalHeight);
    const width = bgImg.naturalWidth * scale;
    const height = bgImg.naturalHeight * scale;
    ctx.drawImage(bgImg, (W - width) / 2, (H - height) / 2, width, height);
  } else {
    const fallback = ctx.createLinearGradient(0, 0, 0, H);
    fallback.addColorStop(0, '#9c72dc');
    fallback.addColorStop(0.58, '#ffad82');
    fallback.addColorStop(1, '#ffd37c');
    ctx.fillStyle = fallback;
    ctx.fillRect(0, 0, W, H);
  }

  const skyShade = ctx.createLinearGradient(0, 0, 0, H * 0.58);
  skyShade.addColorStop(0, 'rgba(49, 31, 84, 0.22)');
  skyShade.addColorStop(0.72, 'rgba(49, 31, 84, 0.02)');
  skyShade.addColorStop(1, 'rgba(49, 31, 84, 0)');
  ctx.fillStyle = skyShade;
  ctx.fillRect(0, 0, W, H * 0.58);

  const groundY = floorY();
  const grass = ctx.createLinearGradient(0, groundY, 0, H);
  grass.addColorStop(0, '#71df70');
  grass.addColorStop(0.1, '#4cc65c');
  grass.addColorStop(1, '#247943');
  ctx.fillStyle = grass;
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.fillStyle = 'rgba(194, 255, 151, 0.84)';
  ctx.fillRect(0, groundY, W, 6);
  ctx.fillStyle = 'rgba(22, 101, 58, 0.12)';
  ctx.fillRect(0, groundY + 10, W, 3);

  ctx.lineWidth = 2;
  for (let x = 12; x < W; x += 34) {
    const sway = Math.sin(x * 0.17) * 4;
    ctx.strokeStyle = `rgba(224, 255, 179, ${0.2 + (Math.sin(x * 0.09) + 1) * 0.08})`;
    ctx.beginPath();
    ctx.moveTo(x, groundY + 10);
    ctx.lineTo(x + sway, groundY - 2);
    ctx.moveTo(x + 7, groundY + 10);
    ctx.lineTo(x + 5 - sway * 0.5, groundY + 1);
    ctx.stroke();

    if (Math.sin(x * 0.31) > 0.78) {
      ctx.fillStyle = Math.sin(x) > 0 ? '#fff2a6' : '#ffd3ed';
      ctx.beginPath();
      ctx.arc(x + sway, groundY - 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const foregroundShade = ctx.createLinearGradient(0, groundY + 18, 0, H);
  foregroundShade.addColorStop(0, 'rgba(30, 119, 57, 0)');
  foregroundShade.addColorStop(1, 'rgba(22, 79, 49, 0.18)');
  ctx.fillStyle = foregroundShade;
  ctx.fillRect(0, groundY + 18, W, H - groundY - 18);
}

function drawLandingCue() {
  if (state.mode !== 'play' && state.mode !== 'paused') return;
  const size = monsterSize();
  const t = state.graceTimer > 0 ? 0 : Math.max(0, timeToLand());
  const progress = clamp(t / state.profile.duration, 0, 1);
  const targetRadius = size * 0.31;
  const outerRadius = size * 1.55;
  const radius = targetRadius + (outerRadius - targetRadius) * progress;
  const timingOffset = state.graceTimer > 0 ? MEH_TIME - state.graceTimer : t;
  const grade = gradeTiming(timingOffset);
  const landingSoon = grade !== null;
  const cueColor = grade === 'PERFECT' ? '#7dffcf'
    : grade === 'NICE' ? '#ffe14d'
      : grade === 'MEH' ? '#ffb347' : '#fff5d8';
  const cueY = floorY() - 5;
  const shadowScale = 1 - clamp(state.y / (H * 0.55), 0, 0.7) * 0.48;

  ctx.save();
  ctx.translate(W / 2, cueY);
  ctx.scale(1, 0.48);

  // A soft shadow makes the landing point readable while the monster is airborne.
  ctx.fillStyle = `rgba(45, 32, 54, ${0.25 + shadowScale * 0.28})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.34 * shadowScale, size * 0.12 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // The small ring marks the exact landing spot; the larger ring contracts onto it.
  ctx.fillStyle = grade === 'PERFECT' ? 'rgba(125, 255, 207, 0.3)'
    : grade === 'NICE' ? 'rgba(255, 225, 77, 0.3)'
      : grade === 'MEH' ? 'rgba(255, 179, 71, 0.3)'
        : 'rgba(255, 255, 255, 0.10)';
  ctx.beginPath();
  ctx.arc(0, 0, targetRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = Math.max(2, size * 0.035);
  ctx.setLineDash([size * 0.12, size * 0.09]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.beginPath();
  ctx.arc(0, 0, targetRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.lineWidth = Math.max(3, size * 0.045);
  ctx.strokeStyle = cueColor;
  ctx.shadowColor = landingSoon ? cueColor : 'rgba(255,255,255,0.8)';
  ctx.shadowBlur = landingSoon ? 20 : 8;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(targetRadius, radius), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (landingSoon) {
    const labelY = floorY() - size * 0.18;
    ctx.save();
    ctx.font = `800 ${Math.max(13, size * 0.18)}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(57, 38, 43, 0.75)';
    ctx.strokeText('TAP!', W / 2, labelY);
    ctx.fillStyle = cueColor;
    ctx.fillText('TAP!', W / 2, labelY);
    ctx.restore();
  }
}

function drawMonster() {
  const size = monsterSize();
  const squash = state.squash;
  const stretch = state.y > 0 ? Math.min(0.15, Math.abs(state.vy) / 20000) : 0;
  const scaleX = 1 + squash * 0.3 - stretch;
  const scaleY = 1 - squash * 0.3 + stretch;
  const y = floorY() - state.y;
  ctx.save();
  ctx.translate(W / 2, y);
  ctx.scale(scaleX, scaleY);
  if (monsterImg.complete && monsterImg.naturalWidth) {
    const aspect = monsterImg.naturalWidth / monsterImg.naturalHeight;
    ctx.drawImage(monsterImg, (-size * aspect) / 2, -size, size * aspect, size);
  } else {
    ctx.fillStyle = '#8a4dff';
    ctx.beginPath();
    ctx.arc(0, -size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function text(message, x, y, size, color) {
  let textSize = size;
  ctx.font = `800 ${textSize}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  const maxWidth = Math.max(1, W - 32);
  const measuredWidth = ctx.measureText(message).width;
  if (measuredWidth > maxWidth) {
    textSize *= maxWidth / measuredWidth;
    ctx.font = `800 ${textSize}px Inter, sans-serif`;
  }
  ctx.lineWidth = Math.max(2, textSize / 6);
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText(message, x, y);
  ctx.fillStyle = color;
  ctx.fillText(message, x, y);
}

function drawPanel(x, y, width, height, fill = 'rgba(54, 35, 73, 0.48)', border = 'rgba(255,255,255,0.48)') {
  const radius = Math.min(18, height / 2, width / 2);
  ctx.save();
  ctx.shadowColor = 'rgba(38, 25, 51, 0.22)';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = border;
  ctx.stroke();
  ctx.restore();
}

function drawSpeakerButton() {
  const x = W - safeRight - 62;
  const y = safeTop + 16;
  drawPanel(
    x,
    y,
    46,
    46,
    speakerHover ? 'rgba(255, 225, 77, 0.30)' : 'rgba(55, 37, 73, 0.32)',
    speakerHover ? 'rgba(255, 245, 176, 0.9)' : 'rgba(255,255,255,0.48)',
  );
  const cx = x + 23;
  const cy = y + 23;
  ctx.save();
  ctx.fillStyle = '#fff8e8';
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy - 5);
  ctx.lineTo(cx - 6, cy - 5);
  ctx.lineTo(cx + 2, cy - 12);
  ctx.lineTo(cx + 2, cy + 12);
  ctx.lineTo(cx - 6, cy + 5);
  ctx.lineTo(cx - 12, cy + 5);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  if (muted) {
    ctx.strokeStyle = '#ff8d83';
    ctx.beginPath();
    ctx.moveTo(cx + 7, cy - 7);
    ctx.lineTo(cx + 14, cy + 7);
    ctx.moveTo(cx + 14, cy - 7);
    ctx.lineTo(cx + 7, cy + 7);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#fff8e8';
    ctx.beginPath();
    ctx.arc(cx + 1, cy, 7, -Math.PI / 3, Math.PI / 3);
    ctx.moveTo(cx + 4, cy - 10);
    ctx.arc(cx + 1, cy, 12, -Math.PI / 3, Math.PI / 3);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPauseButton() {
  const rect = pauseButtonRect();
  drawPanel(
    rect.x,
    rect.y,
    rect.width,
    rect.height,
    pauseHover ? 'rgba(255, 225, 77, 0.30)' : 'rgba(55, 37, 73, 0.32)',
    pauseHover ? 'rgba(255, 245, 176, 0.9)' : 'rgba(255,255,255,0.48)',
  );
  ctx.fillStyle = '#fff8e8';
  ctx.fillRect(rect.x + 13, rect.y + 12, 5, 22);
  ctx.fillRect(rect.x + 24, rect.y + 12, 5, 22);
}

function drawPauseOverlay(unit) {
  ctx.save();
  ctx.fillStyle = 'rgba(35, 22, 48, 0.58)';
  ctx.fillRect(0, 0, W, H);
  const layout = pauseMenuLayout();
  drawPanel(layout.x, layout.y, layout.width, layout.height, 'rgba(54, 35, 73, 0.94)', 'rgba(255,255,255,0.7)');
  text('PAUSED', W / 2, layout.y + layout.height * 0.24, 30 * unit, '#ffe14d');
  text('The run timer and streak are frozen.', W / 2, layout.y + layout.height * 0.41, 13 * unit, '#fff');
  drawPanel(
    layout.resume.x,
    layout.resume.y,
    layout.resume.width,
    layout.resume.height,
    pauseMenuHover === 'resume' ? 'rgba(125, 255, 207, 0.42)' : 'rgba(125, 255, 207, 0.22)',
    'rgba(215, 255, 237, 0.85)',
  );
  text('RESUME · P / ESC', W / 2, layout.resume.y + layout.resume.height * 0.67, 14 * unit, '#fff');
  drawPanel(
    layout.restart.x,
    layout.restart.y,
    layout.restart.width,
    layout.restart.height,
    pauseMenuHover === 'restart' ? 'rgba(255, 225, 77, 0.36)' : 'rgba(255, 225, 77, 0.18)',
    'rgba(255, 245, 176, 0.78)',
  );
  text('RESTART RUN', W / 2, layout.restart.y + layout.restart.height * 0.67, 14 * unit, '#fff8e8');
  ctx.restore();
}

function drawBottomPrompt(message, unit) {
  const height = 44 * unit;
  const width = Math.min(W - 32, 360 * unit);
  const x = (W - width) / 2;
  const y = H - height - 30 - safeBottom; // leave room for the credit line
  drawPanel(x, y, width, height, 'rgba(54, 35, 73, 0.34)', 'rgba(255,255,255,0.42)');
  text(message, W / 2, y + height * 0.68, 15 * unit, '#fff');
}

function drawContractPanel(unit) {
  const contract = state.contract;
  if (!contract) return;
  const compact = W < 430;
  const width = Math.max(1, Math.min(W - 24, 440 * unit));
  const height = (compact ? 56 : 42) * unit;
  const x = (W - width) / 2;
  const y = H - height - 26 - safeBottom; // leave room for the credit line
  drawPanel(
    x,
    y,
    width,
    height,
    contract.complete ? 'rgba(255, 225, 77, 0.28)' : 'rgba(54, 35, 73, 0.42)',
    contract.complete ? 'rgba(255, 245, 176, 0.9)' : 'rgba(215, 248, 233, 0.58)',
  );
  if (compact && !contract.complete) {
    text(`SIDE QUEST · ${contract.title} · ${contractProgressLabel(contract)}`, W / 2, y + height * 0.40, 10 * unit, '#fff');
    text(`REWARD ${formatNumber(contract.baseReward)} × MULTI`, W / 2, y + height * 0.80, 9 * unit, '#d7f8e9');
  } else {
    const label = contract.complete
      ? `SIDE QUEST CLEAR! +${formatNumber(state.contractReward)} PTS`
      : `SIDE QUEST · ${contract.title} · ${contractProgressLabel(contract)} · REWARD ${formatNumber(contract.baseReward)} × MULTI`;
    text(label, W / 2, y + height * 0.68, 12 * unit, contract.complete ? '#ffe14d' : '#fff');
  }
}

function drawUI() {
  const unit = clamp(Math.min(W, H) / 400, 0.72, 1.2);

  if (state.mode === 'play' || state.mode === 'paused') {
    const width = Math.min(W - 24, 430 * unit);
    const height = Math.min(132, H * 0.28);
    const x = (W - width) / 2;
    const y = Math.max(safeTop + 8, H * 0.02);
    drawPanel(x, y, width, height);
    const centerX = x + width / 2;
    const bonusIn = MILESTONE_STEP - (state.streak % MILESTONE_STEP);
    const rank = flowRank(state.streak);
    const objective = state.streak > state.best
      ? `NEW BEST ${state.streak}`
      : `TARGET ${state.best + 1}`;
    const status = state.milestoneTimer > 0
      ? `${objective} · ${rank} · +${formatNumber(state.milestoneBonus)} BONUS`
      : `${objective} · ${rank} · BONUS IN ${bonusIn}`;
    text(status, centerX, y + height * 0.15, 10 * unit, state.milestoneTimer > 0 ? '#ffe14d' : '#d7f8e9');
    text(`STREAK ${state.streak}`, centerX, y + height * 0.47, 43 * unit, '#fff');
    const badgeWidth = Math.max(1, Math.min(width - 104, 230 * unit));
    const badgeHeight = Math.min(28, height * 0.23);
    const badgeX = centerX - badgeWidth / 2;
    const badgeY = y + height * 0.58;
    const pulse = state.multiplierPulse;
    drawPanel(
      badgeX,
      badgeY,
      badgeWidth,
      badgeHeight,
      `rgba(255, 225, 77, ${0.12 + pulse * 0.22})`,
      `rgba(255, 225, 77, ${0.42 + pulse * 0.5})`,
    );
    const multiplierLabel = `×${state.multiplier.toFixed(2)} MULTIPLIER`;
    const multiplierFont = Math.min(13 * unit, badgeWidth / 9);
    text(multiplierLabel, centerX, badgeY + badgeHeight * 0.72, multiplierFont, pulse > 0.1 ? '#fff5b0' : '#ffe14d');
    text(`SCORE ${formatNumber(state.score)}  ·  BEST ${state.best}`, centerX, y + height * 0.96, 12 * unit, '#fff8dc');
  } else if (state.mode === 'menu') {
    const width = Math.min(W - 24, 480 * unit);
    const height = menuCardHeight();
    const x = (W - width) / 2;
    const y = Math.max(safeTop + 8, H * 0.03);
    drawPanel(x, y, width, height);
    text('JUMONP', W / 2, y + height * 0.27, 38 * unit, '#ffe14d');
    text('BEAT YOUR BEST STREAK', W / 2, y + height * 0.45, 14 * unit, '#fff');
    text(`NEXT TARGET: ${state.best + 1}`, W / 2, y + height * 0.59, 12 * unit, '#ffe14d');
    text('Tap as the ring meets the shadow', W / 2, y + height * 0.73, 12 * unit, '#d7f8e9');
    if (height >= 170) {
      text('One miss ends the run · closer timing earns more points', W / 2, y + height * 0.83, 9 * unit, '#fff8e8');
      text(`BEST STREAK ${state.best}  ·  BEST SCORE ${formatNumber(state.bestScore)}`, W / 2, y + height * 0.93, 10 * unit, '#ffe14d');
    } else {
      text('One miss ends the run', W / 2, y + height * 0.83, 9 * unit, '#fff8e8');
      text(`BEST ${state.best}  ·  SCORE ${formatNumber(state.bestScore)}`, W / 2, y + height * 0.93, 9 * unit, '#ffe14d');
    }
    drawBottomPrompt(W < 600 ? 'TAP ANYWHERE TO START' : 'CLICK / SPACE / ENTER TO START', unit);
  } else {
    const width = Math.min(W - 24, 440 * unit);
    const height = Math.min(220, H * 0.42);
    const x = (W - width) / 2;
    const y = Math.max(safeTop + 12, H * 0.04);
    drawPanel(x, y, width, height, 'rgba(62, 35, 62, 0.54)', 'rgba(255,170,157,0.72)');
    const resultTitle = state.newBestStreak ? 'NEW STREAK RECORD!' : state.newBestScore ? 'NEW SCORE RECORD!' : 'RUN OVER';
    text(resultTitle, W / 2, y + height * 0.14, 17 * unit, state.newRecord ? '#ffe14d' : '#ffb6a8');
    text(state.gameOverReason.toUpperCase(), W / 2, y + height * 0.30, 13 * unit, '#fff');
    text(`STREAK ${state.streak}  ·  TIME ${formatDuration(state.runTime)}`, W / 2, y + height * 0.47, 17 * unit, '#fff');
    text(`SCORE ${formatNumber(state.score)}  ·  PEAK ×${state.peakMultiplier.toFixed(2)}`, W / 2, y + height * 0.64, 21 * unit, '#fff8dc');
    text(`BEST STREAK ${state.best}  ·  BEST SCORE ${formatNumber(state.bestScore)}`, W / 2, y + height * 0.74, 11 * unit, '#ffe14d');
    const contractResult = state.contract?.complete
      ? `SIDE QUEST CLEAR · ${state.contract.title} · +${formatNumber(state.contractReward)} PTS`
      : `SIDE QUEST · ${state.contract?.title ?? ''} · ${state.contract ? contractProgressLabel(state.contract) : ''}`;
    text(contractResult, W / 2, y + height * 0.85, 10 * unit, state.contract?.complete ? '#ffe14d' : '#fff');
    text(`PERFECT ${state.gradeCounts.PERFECT}  ·  NICE ${state.gradeCounts.NICE}  ·  MEH ${state.gradeCounts.MEH}  ·  BONUSES ${state.bonusCount}`, W / 2, y + height * 0.95, 10 * unit, '#fff8e8');
    drawBottomPrompt(W < 600 ? `TRY AGAIN · TARGET STREAK ${state.best + 1}` : `TRY AGAIN · TARGET ${state.best + 1} · CLICK / SPACE`, unit);
  }

  if (state.mode === 'play') drawPauseButton();
  if (state.mode === 'play' || state.mode === 'paused') drawContractPanel(unit);
  drawSpeakerButton();

  for (const popup of state.popups) {
    ctx.globalAlpha = Math.max(0, popup.life);
    text(popup.text, popup.x, popup.y, (popup.size || 30) * unit, popup.color);
    ctx.globalAlpha = 1;
  }
  if (state.mode === 'paused') drawPauseOverlay(unit);
}

function render() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (state.shake > 0) {
    const amount = state.shake * 25;
    ctx.translate(Math.sin(state.shakePhase * 1.7) * amount, Math.sin(state.shakePhase * 2.4) * amount * 0.6);
  }
  drawBackground();
  drawLandingCue();
  drawMonster();
  for (const particle of state.particles) {
    ctx.globalAlpha = clamp(particle.life / particle.maxLife, 0, 1);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (state.flashTimer > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.16, state.flashTimer * 0.95);
    ctx.fillStyle = state.flashColor;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  drawUI();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    music.pause();
    if (state.mode === 'play') pauseGame(true);
  }
});

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!document.hidden) {
    update(dt);
    render();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
