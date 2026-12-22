import { drawCharacter } from './characters.js';
import { VERSION, ITEMS, SYNERGIES, UPGRADES, upgradeCost, MODIFIERS, STREETS, RANKS, CONTRACTS, STAMPS, TIPS, hashString, seededRandom, dayKey, previousDayKey } from './data.js';

// BLOCK SCRAP: PREMIUM EDITION - push-your-luck extraction auto-battler
const W = 1920;
const H = 1080;
const STREET = { left: 56, right: W - 56, top: 74, bottom: H - 74 };
function clampWorldPoint(point, margin = 0) {
  return {
    x: Math.max(STREET.left + margin, Math.min(STREET.right - margin, point.x)),
    y: Math.max(STREET.top + margin, Math.min(STREET.bottom - margin, point.y)),
  };
}
function clampActor(actor, size = actor.size || 0) {
  const margin = Math.max(10, size * 0.72);
  const point = clampWorldPoint(actor, margin);
  actor.x = point.x;
  actor.y = point.y;
  return actor;
}
const container = document.getElementById('game-container');
const canvas = document.createElement('canvas');
container.appendChild(canvas);
const ctx = canvas.getContext('2d');
let scale = 1;
let offX = 0;
let offY = 0;
let touchControls = false;
let containerResizeObserver = null;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = Math.max(1, container.clientWidth || window.innerWidth || 1);
  const ch = Math.max(1, container.clientHeight || window.innerHeight || 1);
  canvas.width = Math.max(1, Math.round(cw * dpr));
  canvas.height = Math.max(1, Math.round(ch * dpr));
  canvas.style.width = `${cw}px`;
  canvas.style.height = `${ch}px`;
  scale = Math.min(canvas.width / W, canvas.height / H);
  offX = (canvas.width - W * scale) / 2;
  offY = (canvas.height - H * scale) / 2;
  touchControls = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0 || Math.min(window.innerWidth, window.innerHeight) <= 760;
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
if (typeof ResizeObserver !== 'undefined') {
  containerResizeObserver = new ResizeObserver(resize);
  containerResizeObserver.observe(container);
}
resize();

function loadImg(name) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  // A single-file build can hand images over as data URLs through window.BLOCK_SCRAP_ASSETS.
  img.src = (window.BLOCK_SCRAP_ASSETS && window.BLOCK_SCRAP_ASSETS[name]) || `assets/${name}.webp`;
  return img;
}
const IMG = {};
for (const n of ['van', 'asphalt']) {
  IMG[n] = loadImg(n);
}

let muted = false;
let audioCtx = null;
let masterGain = null;
let compressor = null;
let musicBus = null;
let sfxBus = null;
let musicProfile = null;
let musicStep = 0;
let nextMusicTime = 0;
let musicPaused = false;
const AudioContextClass = window.AudioContext || window.webkitAudioContext;
function setupAudioGraph() {
  if (!audioCtx || masterGain) return;
  masterGain = audioCtx.createGain();
  compressor = audioCtx.createDynamicsCompressor();
  compressor.threshold.value = -18;
  compressor.knee.value = 12;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.006;
  compressor.release.value = 0.18;
  musicBus = audioCtx.createGain();
  sfxBus = audioCtx.createGain();
  masterGain.gain.value = muted ? 0 : 0.82;
  musicBus.gain.value = 0.34 * settingVolume('music');
  sfxBus.gain.value = 0.9 * settingVolume('sfx');
  musicBus.connect(masterGain);
  sfxBus.connect(masterGain);
  masterGain.connect(compressor);
  compressor.connect(audioCtx.destination);
}
function updateMuteGain() {
  if (!audioCtx || !masterGain) return;
  masterGain.gain.setTargetAtTime(muted ? 0 : 0.82, audioCtx.currentTime, 0.025);
}
function toggleMute() {
  muted = !muted;
  updateMuteGain();
}
function unlockAudio() {
  if (!AudioContextClass) return;
  if (!audioCtx) audioCtx = new AudioContextClass();
  setupAudioGraph();
  if (audioCtx.state === 'suspended') audioCtx.resume().then(updateProceduralMusic).catch(() => {});
  else updateProceduralMusic();
}
window.addEventListener('pointerdown', unlockAudio, { once: true });
function synthTone(startHz, endHz, duration, wave, volume, delay = 0, bus = null, cutoff = 0) {
  if (!audioCtx) return;
  const now = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  let output = osc;
  if (cutoff > 0) {
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);
    filter.Q.setValueAtTime(0.85, now);
    osc.connect(filter);
    output = filter;
  }
  osc.type = wave;
  osc.frequency.setValueAtTime(Math.max(20, startHz), now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, endHz), now + duration);
  gain.gain.setValueAtTime(Math.max(0.0001, volume), now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  output.connect(gain); gain.connect(bus || sfxBus || audioCtx.destination);
  osc.start(now); osc.stop(now + duration + 0.015);
}
function synthNoise(duration, volume, filterType, cutoff, delay = 0, bus = null) {
  if (!audioCtx) return;
  const now = audioCtx.currentTime + delay;
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * duration));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = audioCtx.createBufferSource();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();
  source.buffer = buffer; filter.type = filterType; filter.frequency.setValueAtTime(cutoff, now);
  gain.gain.setValueAtTime(volume, now); gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  source.connect(filter); filter.connect(gain); gain.connect(bus || sfxBus || audioCtx.destination);
  source.start(now); source.stop(now + duration + 0.01);
}
function jitterPitch(hz) {
  return hz * (0.9 + Math.random() * 0.2);
}
function play(name, arg = 1) {
  if (muted || !audioCtx) return;
  if (name === 'surge') {
    synthTone(440, 880, 0.16, 'triangle', 0.16);
    synthTone(660, 1320, 0.18, 'triangle', 0.14, 0.09);
    synthTone(880, 1760, 0.26, 'sine', 0.12, 0.18);
    synthNoise(0.2, 0.05, 'highpass', 5200, 0.05);
  } else if (name === 'pick') {
    synthTone(520, 780, 0.08, 'triangle', 0.15);
    synthTone(780, 1040, 0.14, 'sine', 0.12, 0.06);
  } else if (name === 'crate') {
    synthTone(210, 90, 0.16, 'triangle', 0.26);
    synthTone(990, 1480, 0.2, 'sine', 0.1, 0.08);
    synthNoise(0.08, 0.14, 'bandpass', 1500);
  } else if (name === 'boom') {
    synthTone(96, 30, 0.42, 'sine', 0.42);
    synthNoise(0.3, 0.26, 'lowpass', 420);
  } else if (name === 'tick') {
    synthTone(1250 * arg, 900 * arg, 0.03, 'square', 0.035);
  } else if (name === 'cash') {
    synthTone(1318, 1318, 0.22, 'sine', 0.14);
    synthTone(1760, 1760, 0.34, 'sine', 0.13, 0.09);
    synthNoise(0.07, 0.06, 'highpass', 6000);
  } else if (name === 'levelup') {
    [523, 659, 784, 1046].forEach((hz, i) => synthTone(hz, hz * 1.01, 0.16, 'triangle', 0.12, i * 0.08));
  } else if (name === 'bark') {
    synthTone(330, 210, 0.06, 'square', 0.07);
    synthTone(350, 200, 0.07, 'square', 0.07, 0.1);
  } else if (name === 'spit') {
    synthTone(620, 180, 0.2, 'sine', 0.1);
  } else if (name === 'warn') {
    synthTone(880, 860, 0.07, 'square', 0.06);
    synthTone(880, 860, 0.07, 'square', 0.06, 0.12);
  } else if (name === 'hit') {
    const pitch = 0.9 + Math.random() * 0.2;
    synthTone(118 * pitch, 42 * pitch, 0.15, 'sine', 0.38);
    synthNoise(0.075, 0.2, 'lowpass', jitterPitch(900));
  } else if (name === 'clink') {
    // The pickup note climbs with the greed chain, so a good chain sounds like one.
    const climb = 1 + Math.max(0, arg - 1) * 0.11;
    const pitchA = (0.96 + Math.random() * 0.08) * climb;
    const pitchB = (0.96 + Math.random() * 0.08) * climb;
    synthTone(1080 * pitchA, 620 * pitchA, 0.2, 'triangle', 0.16);
    synthTone(760 * pitchB, 1180 * pitchB, 0.13, 'sine', 0.1, 0.015);
  } else if (name === 'step') {
    const pitch = 0.9 + Math.random() * 0.2;
    synthTone(78 * pitch, 48 * pitch, 0.052, 'sine', 0.035);
    synthNoise(0.028, 0.012, 'lowpass', jitterPitch(620));
  } else if (name === 'clang') {
    const pitch = 0.9 + Math.random() * 0.2;
    synthTone(175 * pitch, 68 * pitch, 0.22, 'triangle', 0.32);
    synthTone(520 * pitch, 380 * pitch, 0.38, 'square', 0.12);
    synthTone(870 * pitch, 610 * pitch, 0.26, 'triangle', 0.09, 0.025);
    synthNoise(0.09, 0.15, 'bandpass', jitterPitch(1800));
  } else if (name === 'zap') {
    const pitch = 0.9 + Math.random() * 0.2;
    synthTone(780 * pitch, 105 * pitch, 0.24, 'sawtooth', 0.2);
    synthTone(1120 * pitch, 180 * pitch, 0.16, 'square', 0.1, 0.015);
    synthNoise(0.12, 0.1, 'highpass', jitterPitch(1500));
  } else if (name === 'horn') {
    const pitch = 0.94 + Math.random() * 0.12;
    synthTone(122 * pitch, 104 * pitch, 0.52, 'sawtooth', 0.17);
    synthTone(184 * pitch, 154 * pitch, 0.48, 'triangle', 0.12, 0.015);
    synthTone(61 * pitch, 52 * pitch, 0.45, 'sine', 0.12);
  } else if (name === 'stash') {
    const pitch = 0.9 + Math.random() * 0.2;
    synthTone(240 * pitch, 96 * pitch, 0.18, 'triangle', 0.24);
    synthTone(820 * pitch, 540 * pitch, 0.24, 'square', 0.08, 0.08);
    synthNoise(0.06, 0.12, 'bandpass', jitterPitch(1100));
  } else if (name === 'ui') {
    const pitch = 0.92 + Math.random() * 0.16;
    synthTone(650 * pitch, 440 * pitch, 0.055, 'triangle', 0.1);
  } else if (name === 'dash') {
    const pitch = 0.9 + Math.random() * 0.2;
    synthTone(310 * pitch, 95 * pitch, 0.16, 'sawtooth', 0.17, 0, sfxBus, 900);
    synthNoise(0.09, 0.08, 'highpass', jitterPitch(1750));
  } else if (name === 'hurt') {
    const pitch = 0.9 + Math.random() * 0.2;
    synthTone(155 * pitch, 52 * pitch, 0.19, 'triangle', 0.3);
    synthNoise(0.12, 0.14, 'lowpass', jitterPitch(720));
  } else if (name === 'success') {
    const pitch = 0.94 + Math.random() * 0.12;
    synthTone(392 * pitch, 523 * pitch, 0.22, 'triangle', 0.16);
    synthTone(523 * pitch, 784 * pitch, 0.24, 'sine', 0.13, 0.12);
  } else if (name === 'failure') {
    const pitch = 0.9 + Math.random() * 0.2;
    synthTone(180 * pitch, 55 * pitch, 0.32, 'sawtooth', 0.18, 0, sfxBus, 700);
  } else if (name === 'start') {
    const pitch = 0.94 + Math.random() * 0.12;
    synthTone(330 * pitch, 660 * pitch, 0.12, 'triangle', 0.11);
  }
}
function currentMusicProfile() {
  if (paused || startOverlay || draft || mode === 'hub' || mode === 'freeze' || mode === 'receipt') return 'hub';
  if (mode === 'raid' && (vanTime > 0 || lockdown)) return 'intense';
  return 'raid';
}
function scheduleMusicStep(profile, step, when) {
  const delay = Math.max(0, when - audioCtx.currentTime);
  if (profile === 'hub') {
    if (step === 0 || step === 8) {
      const note = step === 0 ? 55 : 65.41;
      synthTone(note, note * 0.998, 0.92, 'sine', 0.07, delay, musicBus, 150);
      synthTone(note * 2, note * 1.995, 0.72, 'triangle', 0.014, delay, musicBus, 240);
    }
    return;
  }
  if (step === 0 || step === 8 || (profile === 'intense' && step === 10)) {
    synthTone(profile === 'intense' ? 104 : 92, 38, 0.19, 'sine', profile === 'intense' ? 0.2 : 0.17, delay, musicBus);
    synthNoise(0.028, 0.045, 'lowpass', 180, delay, musicBus);
  }
  if (step === 4 || step === 12) {
    synthTone(184, 86, 0.12, 'triangle', 0.075, delay, musicBus, 520);
    synthNoise(0.105, 0.09, 'bandpass', 1450, delay, musicBus);
  }
  if (step % 2 === 0) synthNoise(0.024, profile === 'intense' ? 0.022 : 0.016, 'highpass', 7600, delay, musicBus);
  const bassSteps = [0, 3, 6, 8, 11, 14];
  const bassNotes = [55, 55, 65.41, 73.42, 55, 49, 55, 82.41, 55, 65.41, 73.42, 55, 49, 55, 65.41, 73.42];
  if (bassSteps.includes(step)) {
    const note = bassNotes[step];
    synthTone(note, note * 0.985, 0.2, 'sawtooth', profile === 'intense' ? 0.075 : 0.06, delay, musicBus, 240);
    synthTone(note / 2, note / 2 * 0.99, 0.18, 'sine', 0.025, delay, musicBus, 120);
  }
  if (profile === 'intense' && step % 4 === 0) {
    const alarm = step === 8 || step === 12 ? 466.16 : 440;
    synthTone(alarm, alarm * 1.08, 0.17, 'sawtooth', 0.045, delay, musicBus, 1150);
    synthTone(alarm / 2, alarm * 0.52, 0.15, 'triangle', 0.018, delay, musicBus, 560);
  }
}
function updateProceduralMusic() {
  if (!audioCtx || !musicBus || audioCtx.state !== 'running') return;
  if (muted) { musicPaused = true; return; }
  const now = audioCtx.currentTime;
  const profile = currentMusicProfile();
  if (musicPaused || profile !== musicProfile) {
    musicPaused = false;
    musicProfile = profile;
    musicStep = 0;
    nextMusicTime = now + 0.035;
    const volume = profile === 'hub' ? 0.48 : profile === 'intense' ? 0.58 : 0.52;
    musicBus.gain.setTargetAtTime(volume * settingVolume('music'), now, 0.28);
  }
  const bpm = profile === 'hub' ? 72 : profile === 'intense' ? 130 : 105;
  const stepDuration = 60 / bpm / 4;
  if (nextMusicTime < now - 0.045) nextMusicTime = now + 0.025;
  while (nextMusicTime < now + 0.14) {
    scheduleMusicStep(profile, musicStep, nextMusicTime);
    nextMusicTime += stepDuration;
    musicStep = (musicStep + 1) % 16;
  }
}

// shadow sprite
const shadow = document.createElement('canvas');
shadow.width = 64;
shadow.height = 24;
const crtScanlines = document.createElement('canvas');
crtScanlines.width = 1;
crtScanlines.height = 4;
const crtLineCtx = crtScanlines.getContext('2d');
crtLineCtx.fillStyle = 'rgba(0,0,0,0.12)';
crtLineCtx.fillRect(0, 0, 1, 2);
const crtPattern = ctx.createPattern(crtScanlines, 'repeat');
let groundCanvas = null;
IMG.asphalt.addEventListener('load', () => { groundCanvas = null; }, { once: true });
{
  const s = shadow.getContext('2d');
  const g = s.createRadialGradient(32, 12, 2, 32, 12, 32);
  g.addColorStop(0, 'rgba(0,0,0,0.6)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  s.fillStyle = g;
  s.fillRect(0, 0, 64, 24);
}

// ---------- Persistent save ----------

// Difficulty and economy dials, in one place for balance passes.
const TUNE = { hpGrowth: 1.38, dmgGrowth: 1.16, dropChance: 0.5, elitesAt: [0.35, 0.7] };

// ---------- Build flags ----------
// build-config.js sets window.BLOCK_SCRAP_BUILD. The free demo flips `demo` on.
const BUILD = Object.assign({ demo: false, storeUrl: '' }, window.BLOCK_SCRAP_BUILD || {});
const DEMO_MAX_BLOCKS = 2;
const DEBUG = new URLSearchParams(window.location.search).has('bsdebug');

// ---------- Persistent save ----------
const ROLES = [
  { key: 'tank', role: 'TANK', name: 'Dale', quirk: 'Collects mailbox flags', hp: 140, dmg: 8, range: 70, rate: 0.8 },
  { key: 'scrapper', role: 'SCRAPPER', name: 'Wanda', quirk: 'Fears decorative gourds', hp: 90, dmg: 14, range: 80, rate: 0.5 },
  { key: 'tinker', role: 'TINKER', name: 'Gus', quirk: 'Rewires garage doors', hp: 70, dmg: 10, range: 220, rate: 0.9 },
  { key: 'sling', role: 'SLING', name: 'Pip', quirk: 'Ranks neighbors by lawn', hp: 60, dmg: 9, range: 340, rate: 0.6 },
];
const ROLE_TEMPLATES = ROLES.map((role) => ({ ...role }));
const RECRUIT_COST = 120;
const SAVE_KEY = 'blockscrap';
const DEFAULT_SAVE = { version: 2, scrap: 35, extractions: 0, heat: 0, upgrades: {}, injuries: [0, 0, 0, 0], order: [0, 1, 2, 3], captives: [], extraRecruits: [], lineup: [], desperateRookie: null, firstRunPromptsSeen: false, balancePassV1: true };
let save;
try {
  save = JSON.parse(window.localStorage.getItem(SAVE_KEY) || 'null');
} catch {
  save = null;
}
const freshSave = !save || typeof save !== 'object';
if (freshSave) save = structuredClone(DEFAULT_SAVE);
function persist() {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Keep the raid playable even when browser storage is unavailable.
  }
}
const NAME_FIRST = ['Moxie', 'Gravel', 'Noodle', 'Soot', 'Biscuit', 'Cricket', 'Dingus', 'Marlowe', 'Clank', 'Pickle'];
const NAME_NICK = ['Wet Match', 'Coupon', 'Uncle Knife', 'Soup', 'Router', 'Pigeon Tax', 'Wrench', 'Gutter'];
const NAME_LAST = ['Sprocket', 'Mildew', 'Grubbs', 'Tallow', 'Puddles', 'Crank', 'Varnish', 'Muffet', 'Shovel'];
const WEIRD_TRAITS = ['Hoards copper wire', 'Hates pigeons', 'Names every fuse', 'Ranks lawns by dampness', 'Keeps emergency spoons', 'Collects expired coupons', 'Trusts no porch goose', 'Apologizes to parking meters', 'Only drinks beige soda', 'Counts every mailbox flag', 'Fears decorative gourds', 'Labels all the rocks'];
if (!Array.isArray(save.injuries)) save.injuries = [0, 0, 0, 0];
while (save.injuries.length < 4) save.injuries.push(0);
if (!Array.isArray(save.order) || save.order.length !== 4) save.order = [0, 1, 2, 3];
if (!save.upgrades || typeof save.upgrades !== 'object') save.upgrades = {};
if (!Array.isArray(save.captives)) save.captives = [];
if (!Array.isArray(save.extraRecruits)) save.extraRecruits = [];
save.extraRecruits = save.extraRecruits.filter((recruit) => recruit && typeof recruit === 'object');
if (!Array.isArray(save.lineup)) save.lineup = [];
if (!Number.isFinite(save.scrap)) save.scrap = 0;
if (!Number.isFinite(save.extractions)) save.extractions = 0;
if (!Number.isFinite(save.heat)) save.heat = 0;
if (!Array.isArray(save.names) || save.names.length !== ROLES.length) {
  save.names = ROLES.map(() => `${pick(NAME_FIRST)} "${pick(NAME_NICK)}" ${pick(NAME_LAST)}`);
}
if (!Array.isArray(save.traits) || save.traits.length !== ROLES.length) {
  save.traits = [...WEIRD_TRAITS].sort(() => Math.random() - 0.5).slice(0, ROLES.length);
}
if (!Number.isFinite(save.bestRunScrap)) save.bestRunScrap = 0;
if (!Number.isFinite(save.bestHeat)) save.bestHeat = save.heat || 0;
if (!save.balancePassV1) {
  if (save.extractions === 0) save.scrap = Math.max(save.scrap, 35);
  save.balancePassV1 = true;
}
// --- Premium Edition save upgrade: older saves keep their scrap, crew and records. ---
const LEGACY_UPGRADE_LEVEL = { door: 2, bench: 1, antenna: 1, coffee: 3 };
for (const up of UPGRADES) {
  const value = save.upgrades[up.key];
  if (value === true) save.upgrades[up.key] = Math.min(up.max, LEGACY_UPGRADE_LEVEL[up.key] || 1);
  else save.upgrades[up.key] = Number.isFinite(value) ? Math.max(0, Math.min(up.max, Math.floor(value))) : 0;
}
if (!Number.isFinite(save.heatMax)) save.heatMax = Math.max(save.heat, save.bestHeat || 0);
save.heatMax = Math.max(0, Math.min(10, Math.floor(save.heatMax)));
save.heat = Math.max(0, Math.min(save.heatMax, Math.floor(save.heat)));
if (!save.crewXp || typeof save.crewXp !== 'object') save.crewXp = {};
if (!Number.isFinite(save.rep)) save.rep = Math.min(400, (save.extractions || 0) * 12);
if (!Array.isArray(save.contracts)) save.contracts = [];
save.contracts = save.contracts.filter((c) => c && CONTRACTS.some((tpl) => tpl.id === c.id) && Number.isFinite(c.target) && Number.isFinite(c.progress));
if (!save.contractTiers || typeof save.contractTiers !== 'object') save.contractTiers = {};
if (!save.stamps || typeof save.stamps !== 'object') save.stamps = {};
if (!save.seenItems || typeof save.seenItems !== 'object') save.seenItems = {};
if (!save.stats || typeof save.stats !== 'object') save.stats = {};
for (const key of ['kills', 'banked', 'nights', 'blocks', 'bestNight', 'bestDepth', 'bossKills', 'wipes', 'contractsDone']) {
  if (!Number.isFinite(save.stats[key])) save.stats[key] = 0;
}
save.stats.bestNight = Math.max(save.stats.bestNight, save.bestRunScrap || 0);
if (!save.daily || typeof save.daily !== 'object') save.daily = {};
if (typeof save.daily.date !== 'string') save.daily.date = '';
for (const key of ['best', 'bestDepth', 'streak', 'attempts']) if (!Number.isFinite(save.daily[key])) save.daily[key] = 0;
if (typeof save.daily.lastClaim !== 'string') save.daily.lastClaim = '';
if (!save.settings || typeof save.settings !== 'object') save.settings = {};
if (!Number.isFinite(save.settings.music)) save.settings.music = 1;
if (!Number.isFinite(save.settings.sfx)) save.settings.sfx = 1;
if (typeof save.settings.shake !== 'boolean') save.settings.shake = true;
if (typeof save.settings.crt !== 'boolean') save.settings.crt = true;
if (typeof save.tutorialDone !== 'boolean') save.tutorialDone = (save.extractions || 0) > 0;
save.version = 2;
ROLES.forEach((r, i) => { r.name = save.names[i]; r.quirk = save.traits[i]; });
for (const recruit of save.extraRecruits) {
  const template = ROLE_TEMPLATES.find((role) => role.key === recruit.key) || ROLE_TEMPLATES[0];
  const recruitId = ROLES.length;
  ROLES.push({ ...template, name: typeof recruit.name === 'string' ? recruit.name : 'Alley Hire', quirk: typeof recruit.trait === 'string' ? recruit.trait : 'Has no references', recruited: true });
  if (!Number.isFinite(save.injuries[recruitId])) save.injuries[recruitId] = recruit.injury || 0;
}
save.injuries = save.injuries.map((injury) => Number.isFinite(injury) ? Math.max(0, Math.min(5, injury)) : 0);
save.captives = save.captives.filter((captive) => captive && Number.isInteger(captive.ri) && ROLES[captive.ri]).map((captive) => ({
  ri: captive.ri,
  name: typeof captive.name === 'string' && captive.name ? captive.name : ROLES[captive.ri].name,
  trait: typeof captive.trait === 'string' ? captive.trait : ROLES[captive.ri].quirk,
  role: typeof captive.role === 'string' ? captive.role : ROLES[captive.ri].role,
  injury: Number.isFinite(captive.injury) ? Math.max(1, Math.min(5, captive.injury)) : 1,
}));
if (save.order.some((ri) => !Number.isInteger(ri) || !ROLES[ri])) save.order = [0, 1, 2, 3];

const LINES = {
  wipe: ['Well. That happened.', 'Nobody saw nothing.', 'Insurance will not cover.', 'Bad night. Same block.', 'The van left. The van always leaves.'],
  extract: ['Van smells like victory.', 'We got the stuff.', 'Home before sunrise. Barely.', 'Count it twice. Then again.'],
  down: ['I regret this hobby.', 'Tell mom nothing.', 'Lawn was well kept.', 'This is fine. Mostly.'],
  van: ['One more block. What could go wrong.', 'The night is young. The crew is not.', 'Greed is just ambition with a van.', 'Somebody left a porch light on up ahead.'],
};
const SPEECH_LINES = [
  ['Shield says we are fine.', 'That was mostly on purpose.', 'My boots are still paid.'],
  ['Pigeons have bad timing.', 'I meant to hit that.', 'Crowbar says try again.'],
  ['Fuse was probably grounded.', 'That panel looked suspicious.', 'I brought spare confidence.'],
  ['My helmet remains employed.', 'I saw no pigeons.', 'That was almost athletic.'],
];
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function clamp01(value) { return Math.max(0, Math.min(1, value)); }
function settingVolume(kind) {
  return save && save.settings ? clamp01(save.settings[kind]) : 1;
}
function applyVolumes() {
  if (!audioCtx || !sfxBus) return;
  sfxBus.gain.setTargetAtTime(0.9 * settingVolume('sfx'), audioCtx.currentTime, 0.03);
  musicProfile = null; // forces the music bus to pick the new level up on its next step
}

// ---------- Progression helpers ----------
function upLvl(key) {
  const level = save.upgrades[key] || 0;
  return BUILD.demo ? Math.min(1, level) : level;
}
function upgradeMax(up) { return BUILD.demo ? 1 : up.max; }
function xpForLevel(level) { return 25 * (level - 1) * level; }
function levelFromXp(xp) {
  let level = 1;
  while (level < 10 && xp >= xpForLevel(level + 1)) level++;
  return level;
}
function crewLevel(ri) { return levelFromXp(save.crewXp[ri] || 0); }
function rankNumber() {
  let index = 0;
  while (index < RANKS.length - 1 && save.rep >= RANKS[index + 1].rep) index++;
  return index + 1;
}
function contentRank() { return BUILD.demo ? Math.min(2, rankNumber()) : rankNumber(); }
function unlockedItems() { return ITEMS.filter((item) => item.rank <= contentRank()); }
function unlockedModifiers() { return MODIFIERS.filter((mod) => mod.rank <= contentRank()); }
function unlocksAtRank(rank) {
  return [...ITEMS.filter((item) => item.rank === rank).map((item) => item.name), ...MODIFIERS.filter((mod) => mod.rank === rank).map((mod) => `${mod.name} blocks`)];
}
function greedCap() { return 4 + upLvl('ledger'); }
function greedWindow() { return 2.4 + count('bell') * 0.8; }
function greedLabel(value = greedMultiplier) { return `x${value.toFixed(2).replace(/0$/, '')}`; }
function surgeNeedAt(surges) { return Math.round(34 * 1.3 ** surges); }
function armorMult() { return (1 - 0.08 * upLvl('door')) * 0.88 ** count('cone'); }
function dashCooldown() { return [3.5, 2.9, 2.4, 2][upLvl('coffee')] * 0.85 ** count('thermos'); }
function vanWindow() { return 10 + 2 * upLvl('engine'); }
function crewSpeed() { return 260 * (1 + count('skates') * 0.12) * (speedBoost > 0 ? 1.25 : 1); }
function bailCost(captive) { return 150 + (captive.injury || 1) * 100 + (crewLevel(captive.ri) - 1) * 120; }

function newContract(excludeIds) {
  const pool = CONTRACTS.filter((tpl) => !excludeIds.includes(tpl.id));
  const tpl = pick(pool.length ? pool : CONTRACTS);
  const tier = save.contractTiers[tpl.id] || 0;
  let target = tpl.base + tpl.step * tier;
  if (tpl.max) target = Math.min(tpl.max, target);
  if (tpl.id === 'greed') target = Math.min(greedCap(), target);
  if (BUILD.demo && tpl.id === 'depth') target = DEMO_MAX_BLOCKS;
  return { id: tpl.id, target, progress: 0, tier };
}
function ensureContracts() {
  while (save.contracts.length < 3) save.contracts.push(newContract(save.contracts.map((c) => c.id)));
}
function contractText(contract) {
  const tpl = CONTRACTS.find((item) => item.id === contract.id);
  return tpl ? tpl.text(contract.target) : 'Do crimes';
}
function contractReward(contract) { return { scrap: 150 + contract.tier * 100, rep: 20 + contract.tier * 6 }; }
function track(stat, value = 1) {
  for (const contract of save.contracts) {
    const tpl = CONTRACTS.find((item) => item.id === contract.id);
    if (!tpl || tpl.stat !== stat) continue;
    contract.progress = tpl.mode === 'best' ? Math.max(contract.progress, value) : contract.progress + value;
  }
}
ensureContracts();
persist();

// ---------- Hiring and recovery ----------
function makeLineup() {
  return Array.from({ length: 3 }, () => {
    const role = pick(ROLE_TEMPLATES);
    return {
      key: role.key,
      role: role.role,
      name: `${pick(NAME_FIRST)} "${pick(NAME_NICK)}" ${pick(NAME_LAST)}`,
      trait: pick(WEIRD_TRAITS),
    };
  });
}
function makeDesperateRookie() {
  const role = pick(ROLE_TEMPLATES);
  return { key: role.key, role: role.role, name: 'Desperate Rookie', trait: pick(WEIRD_TRAITS), free: true };
}
function ensureLineup() {
  const validLineup = Array.isArray(save.lineup) && save.lineup.length === 3 && save.lineup.every((candidate) => candidate && ROLE_TEMPLATES.some((role) => role.key === candidate.key) && typeof candidate.name === 'string' && typeof candidate.trait === 'string');
  if (!validLineup) save.lineup = makeLineup();
  const validRookie = save.desperateRookie && save.desperateRookie.name === 'Desperate Rookie' && ROLE_TEMPLATES.some((role) => role.key === save.desperateRookie.key);
  if (!validRookie) save.desperateRookie = makeDesperateRookie();
}
function recoveryCandidates() {
  ensureLineup();
  const candidates = save.lineup.map((candidate) => ({ ...candidate, free: false }));
  if (save.scrap < RECRUIT_COST) candidates[2] = { ...save.desperateRookie, free: true };
  return candidates;
}
function pointSegmentDistance(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lengthSq)) : 0;
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
function bailOut(index) {
  const captive = save.captives[index];
  if (!captive) return;
  const cost = bailCost(captive);
  if (save.scrap < cost) return;
  save.scrap -= cost;
  const ri = captive.ri;
  if (ROLES[ri]) {
    ROLES[ri].name = captive.name;
    ROLES[ri].quirk = captive.trait;
    save.injuries[ri] = Math.max(1, captive.injury || 1);
    if (ri < 4) {
      save.names[ri] = captive.name;
      save.traits[ri] = captive.trait;
    } else if (save.extraRecruits[ri - 4]) {
      save.extraRecruits[ri - 4].name = captive.name;
      save.extraRecruits[ri - 4].trait = captive.trait;
      save.extraRecruits[ri - 4].injury = save.injuries[ri];
    }
  }
  save.captives.splice(index, 1);
  recoverySelection = Math.min(recoverySelection, Math.max(0, save.captives.length - 1));
  if (!save.captives.length) {
    save.lineup = [];
    save.desperateRookie = null;
    hubTab = 'upgrades';
  }
  persist();
  pop(W / 2, 820, `${captive.name} is back. The bandage has tenure.`, '#d8d3ae');
}
function hireReplacement(candidateIndex) {
  const captive = save.captives[recoverySelection];
  const candidate = recoveryCandidates()[candidateIndex];
  if (!captive || !candidate) return;
  const cost = candidate.free ? 0 : RECRUIT_COST;
  if (save.scrap < cost) return;
  const slot = save.order.indexOf(captive.ri);
  if (slot < 0) {
    save.captives.splice(recoverySelection, 1);
    recoverySelection = Math.min(recoverySelection, Math.max(0, save.captives.length - 1));
    save.lineup = save.captives.length ? save.lineup : [];
    save.desperateRookie = save.captives.length ? save.desperateRookie : null;
    hubTab = save.captives.length ? 'crew' : 'upgrades';
    persist();
    return;
  }
  save.scrap -= cost;
  const template = ROLE_TEMPLATES.find((role) => role.key === candidate.key) || ROLE_TEMPLATES[0];
  const recruitId = ROLES.length;
  ROLES.push({ ...template, name: candidate.name, quirk: candidate.trait, recruited: true });
  save.extraRecruits.push({ key: template.key, name: candidate.name, trait: candidate.trait, injury: 0 });
  save.injuries[recruitId] = 0;
  save.order[slot] = recruitId;
  save.captives.splice(recoverySelection, 1);
  recoverySelection = Math.min(recoverySelection, Math.max(0, save.captives.length - 1));
  save.lineup = save.captives.length ? makeLineup() : [];
  save.desperateRookie = save.captives.length ? makeDesperateRookie() : null;
  hubTab = save.captives.length ? 'crew' : 'upgrades';
  persist();
  pop(W / 2, 820, candidate.free ? 'Desperate Rookie hired. No questions were asked.' : `${candidate.name} hired for ${cost} scrap.`, '#9f9');
}
// One click to get back on the street: fills every empty slot with whoever is affordable.
function quickRecover() {
  let guard = 12;
  while (save.captives.length && guard-- > 0) {
    recoverySelection = 0;
    const candidates = recoveryCandidates();
    let index = candidates.findIndex((candidate) => candidate.free);
    if (index < 0 && save.scrap >= RECRUIT_COST) index = 0;
    if (index < 0) break;
    hireReplacement(index);
  }
}

// ---------- State ----------
let mode = 'hub';
let mouse = { x: W / 2, y: H / 2 };
let lastAimWorld = { x: W / 2 + 240, y: H / 2 };
let buttons = [];
let items = [];
let itemChoices = [];
let crew = [];
let enemies = [];
let pickups = [];
let particles = [];
let pops = [];
let hazards = [];
let dogs = [];
let hudCoins = [];
let toasts = [];
let raidTime = 0;
let raidLen = 60;
let vanTime = 0;
let van = null;
let target = { x: W / 2, y: H / 2 };
let dashCd = 0;
let runScrap = 0;
let spawnT = 0;
let power = 1;
let freeze = 0;
let receipt = null;
let swapSel = -1;
let bossPath = [];
let lockdown = false;
let shake = 0;
let hitStop = 0;
let slowMo = 0;
let damageNumbers = [];
let landmarks = [];
let speechBubbles = [];
let vanHornT = 0;
let greedMultiplier = 1;
let greedTimer = 0;
let vanEnforcerSpawned = false;
let hubTab = 'upgrades';
let recoverySelection = 0;
let startOverlay = true;
let paused = false;
let settingsOpen = false;
let resetArmed = 0;
let runStats = { kills: 0, damageDealt: 0, damageTaken: 0, scrapPickups: 0, time: 0 };
const camera = { x: W / 2, y: H / 2, zoom: 1 };
const movementKeys = new Set();
let raidElapsed = 0;
// Premium run state: one "night" is a chain of blocks with the haul riding in the van.
let night = null;
let blockMod = MODIFIERS[0];
let blockMult = 1;
let draft = null;
let pendingDrafts = [];
let prepDaily = false;
let introT = 0;
let speedBoost = 0;
let mowerAngle = 0;
let lastTickSecond = -1;
let elitesSpawned = 0;
let surgeFlash = 0;
let hubTip = pick(TIPS);
if (save.captives.length) {
  ensureLineup();
  hubTab = 'crew';
  persist();
}

function count(id) {
  let total = 0;
  for (let i = 0; i < items.length; i++) if (items[i] === id) total++;
  return total;
}
function hasSynergy(id) { return !!(night && night.synergies.has(id)); }

function burst(x, y, color, n = 10) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28;
    const s = 100 + Math.random() * 300;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 70, life: 0.62, maxLife: 0.62, color, kind: 'spark', size: 3 + Math.random() * 4, gravity: 560, groundY: Math.min(H - 14, y + 24 + Math.random() * 12), bounce: 0.32 + Math.random() * 0.12, bounces: 0, spin: (Math.random() - 0.5) * 12, rotation: Math.random() * 6.28 });
  }
}
function ring(x, y, radius, color, life = 0.35) {
  particles.push({ x, y, life, maxLife: life, kind: 'ring', radius, color });
}
function shell(x, y, color = '#f7c85c') {
  particles.push({ x, y, vx: (Math.random() - 0.5) * 140, vy: -80 - Math.random() * 150, life: 0.9, maxLife: 0.9, color, kind: 'shell', size: 8, gravity: 620, groundY: Math.min(H - 12, y + 24), bounce: 0.34, bounces: 0, spin: (Math.random() - 0.5) * 15, rotation: Math.random() * 6.28 });
}
function pop(x, y, text, color = '#9f9') {
  pops.push({ x, y, text, color, t: 0, comic: false });
}
function comicPop(x, y, label, color = '#ffca5c') {
  pops.push({ x, y, text: label, color, t: 0, comic: true, spin: (Math.random() - 0.5) * 0.24 });
}
function dust(x, y) {
  for (let i = 0; i < 3; i++) {
    particles.push({ x: x + (Math.random() - 0.5) * 18, y: y + 12, vx: (Math.random() - 0.5) * 55, vy: -18 - Math.random() * 35, life: 0.35 + Math.random() * 0.12, maxLife: 0.47, color: '#aaa08b', kind: 'dust', size: 5 + Math.random() * 6 });
  }
}
function toast(title, sub = '', color = '#ffd36b') {
  toasts.push({ title, sub, color, t: 0 });
  if (toasts.length > 5) toasts.shift();
}
function giveStamp(id) {
  if (save.stamps[id]) return;
  const stampInfo = STAMPS.find((item) => item.id === id);
  if (!stampInfo) return;
  save.stamps[id] = true;
  save.rep += 10;
  toast(`STAMP // ${stampInfo.name}`, `${stampInfo.desc}  +10 rep`, '#ffd36b');
  play('levelup');
  persist();
}

// ---------- Junk ----------
function addItem(id, quiet = false) {
  items.push(id);
  save.seenItems[id] = true;
  if (id === 'tape') for (const c of crew) { c.maxHp += 25; if (!c.down) c.hp += 25; }
  if (id === 'whistle' && mode === 'raid') spawnDog();
  if (night) {
    for (const synergy of SYNERGIES) {
      if (night.synergies.has(synergy.id) || !count(synergy.a) || !count(synergy.b)) continue;
      night.synergies.add(synergy.id);
      if (!quiet) toast(`SYNERGY // ${synergy.name}`, synergy.desc, '#ff9df0');
      giveStamp('synergy');
    }
  }
  if (items.length >= 12) giveStamp('hoard');
  if (ITEMS.every((item) => save.seenItems[item.id])) giveStamp('catalog');
}
function draftPool() {
  return unlockedItems().filter((item) => !item.max || count(item.id) < item.max);
}
function rollJunk(n, rng = Math.random) {
  const pool = draftPool().map((item) => ({ item, key: rng() * (item.rarity === 'rare' ? 0.5 : 1) }));
  pool.sort((a, b) => b.key - a.key);
  return pool.slice(0, n).map((entry) => entry.item);
}
function draftChoiceCount() { return 3 + (upLvl('bench') >= 1 ? 1 : 0); }
function startPickCount() { return 2 + (upLvl('bench') >= 3 ? 1 : 0); }
function openDraft() {
  const reason = pendingDrafts.shift();
  draft = { reason, choices: rollJunk(draftChoiceCount()), t: 0 };
  movementKeys.clear();
  play(reason === 'crate' ? 'crate' : 'surge');
}
function pickDraft(index) {
  if (!draft || draft.t < 0.25) return;
  const choice = draft.choices[index];
  if (!choice) return;
  addItem(choice.id);
  play('pick');
  const lead = crew.find((c) => !c.down);
  if (lead) {
    pop(lead.x, lead.y - 96, `+ ${choice.name}`, '#ffe08a');
    burst(lead.x, lead.y - 20, '#ffe08a', 16);
  }
  draft = null;
  slowMo = Math.max(slowMo, 0.45); // a breath to find the crew again
  surgeFlash = 0.35;
}
function rerollDraft() {
  if (!draft || !night || night.rerolls <= 0) return;
  night.rerolls--;
  draft.choices = rollJunk(draftChoiceCount());
  draft.t = 0.1;
}
function spawnDog() {
  const lead = crew.find((c) => !c.down) || { x: W / 2, y: H / 2 };
  dogs.push({ x: lead.x - 60, y: lead.y + 50, flip: 1, barkT: 0, moving: false });
  play('bark');
}

// ---------- Night flow ----------
function goPrep(daily = false) {
  if (save.captives.length) {
    mode = 'hub';
    hubTab = 'crew';
    pop(W / 2, 820, 'The crew paperwork is still breathing.', '#f99');
    return;
  }
  if (BUILD.demo) daily = false;
  mode = 'prep';
  night = null;
  draft = null;
  receipt = null;
  prepDaily = !!daily;
  crew = [];
  items = [];
  swapSel = -1;
  if (prepDaily) {
    const rng = seededRandom(hashString(`junk-${dayKey()}`));
    const pool = ITEMS.filter((item) => item.rank <= 4 && !item.max);
    for (let i = 0; i < 3; i++) items.push(pool[Math.floor(rng() * pool.length)].id);
  }
  rollChoices();
}
function rollChoices() {
  itemChoices = rollJunk(draftChoiceCount());
}
function resetLandmarks() {
  const layouts = [
    [{ id: 'vending', x: 520, y: 300 }, { id: 'fuse', x: 1450, y: 350 }, { id: 'stash', x: 970, y: 820 }],
    [{ id: 'vending', x: 1450, y: 760 }, { id: 'fuse', x: 430, y: 740 }, { id: 'stash', x: 960, y: 270 }],
    [{ id: 'vending', x: 950, y: 300 }, { id: 'fuse', x: 1510, y: 650 }, { id: 'stash', x: 420, y: 800 }],
    [{ id: 'vending', x: 430, y: 310 }, { id: 'fuse', x: 930, y: 790 }, { id: 'stash', x: 1490, y: 320 }],
  ];
  const rng = night && night.daily ? night.rng : Math.random;
  const layout = layouts[Math.floor(rng() * layouts.length)];
  landmarks = layout.map((point) => ({ ...point, used: false, pending: false, opening: false, progress: 0 }));
  if (blockMod.id === 'yardsale') {
    const first = landmarks.find((lm) => lm.id === 'stash');
    landmarks.push({ id: 'stash', x: W - first.x, y: H - first.y, used: false, pending: false, opening: false, progress: 0 });
  }
}
function makeRoute(depth, rng = Math.random, avoidMod = null, avoidStreet = null) {
  // The opening block never rolls the two nastiest modifiers.
  const pool = unlockedModifiers().filter((mod) => mod.id !== avoidMod && (depth > 1 || mod.mult < 0.75));
  const mod = pool[Math.floor(rng() * pool.length)] || MODIFIERS[0];
  const streets = STREETS.filter((street) => street !== avoidStreet);
  return { depth, mod, street: streets[Math.floor(rng() * streets.length)], lockdown: depth % 3 === 0 };
}
function routeMult(route) {
  const heat = night ? night.heat : save.heat;
  return 1 + 0.5 * (route.depth - 1) + route.mod.mult + (route.lockdown ? 0.5 : 0) + heat * 0.2;
}
function rollRoutes() {
  const depth = night.depth + 1;
  const first = makeRoute(depth, night.rng, null, night.route.street);
  const second = makeRoute(depth, night.rng, first.mod.id, first.street);
  return [first, second];
}
function threatLevel() {
  return TUNE.hpGrowth ** (night.depth - 1) * (1 + night.heat * 0.14);
}
function enemyDamageScale() {
  // The first block is the hook: gentle on a first-ever night, a touch forgiving afterwards.
  const mercy = night.depth === 1 && night.heat === 0 ? (night.tutorial ? 0.55 : 0.85) : 1;
  return TUNE.dmgGrowth ** (night.depth - 1) * (1 + night.heat * 0.08) * mercy;
}
function enemySpeedScale() {
  return 1 + Math.min(0.5, (night.depth - 1) * 0.06 + night.heat * 0.03);
}
function makeCrewMember(ri, slot) {
  const r = ROLES[ri];
  const inj = save.injuries[ri] || 0;
  const lvl = crewLevel(ri);
  const maxHp = Math.round((r.hp * (1 + 0.05 * (lvl - 1)) + count('tape') * 25) * (1 - inj * 0.08));
  return { ri, r, slot, lvl, x: 0, y: 0, hp: maxHp, maxHp, cd: 0, dmgMult: 1 + 0.04 * (lvl - 1) + 0.07 * upLvl('gym'), down: false, wasDowned: false, stepT: 0, moving: false, fire: 0, lastX: 0, lastY: 0, speechCd: 0, scrapCollected: 0, kills: 0, bossFinalBlow: false };
}
function startNight(daily = false) {
  if (save.captives.length) {
    mode = 'hub';
    hubTab = 'crew';
    return;
  }
  const today = dayKey();
  night = {
    depth: 0, haul: 0, daily: !!daily, heat: daily ? 0 : save.heat, rng: daily ? seededRandom(hashString(`night-${today}`)) : Math.random,
    cleans: 0, kills: 0, bossKills: 0, surges: 0, surgeMeter: 0, surgeNeed: save.tutorialDone ? surgeNeedAt(0) : 12, baseScrap: 0, bestGreed: 1,
    blocks: [], synergies: new Set(), rerolls: 0, route: null, tutorial: !save.tutorialDone, over: false, heatUnlocked: false,
  };
  if (daily) {
    if (save.daily.date !== today) { save.daily.date = today; save.daily.best = 0; save.daily.bestDepth = 0; save.daily.attempts = 0; }
    save.daily.attempts++;
  }
  const startItems = [...items];
  items = [];
  crew = [];
  for (const id of startItems) addItem(id, true);
  crew = save.order.map((ri, slot) => makeCrewMember(ri, slot));
  save.stats.nights++;
  power = 1;
  const firstRoute = save.stats.nights <= 2 && !daily
    ? { depth: 1, mod: MODIFIERS[0], street: pick(STREETS), lockdown: false }
    : makeRoute(1, night.rng);
  persist();
  startBlock(firstRoute);
}
function startBlock(route) {
  night.depth = route.depth;
  night.route = route;
  blockMod = route.mod;
  blockMult = routeMult(route);
  lockdown = route.lockdown;
  mode = 'raid';
  receipt = null;
  draft = null;
  pendingDrafts = [];
  night.rerolls = upLvl('bench') >= 2 ? 1 : 0;
  const healShare = 0.2 + 0.15 * upLvl('medkit');
  for (const c of crew) {
    if (night.depth > 1) {
      if (c.down) { c.down = false; c.hp = c.maxHp * 0.4; } else c.hp = Math.min(c.maxHp, c.hp + c.maxHp * healShare);
    }
    c.x = W / 2 + (c.slot % 2) * 60 - 30;
    c.y = H / 2 + Math.floor(c.slot / 2) * 60 - 30;
    c.cd = 0; c.moving = false; c.fire = 0; c.speechCd = 0; c.hitFlash = 0; c.stepT = 0;
  }
  enemies = [];
  pickups = [];
  particles = [];
  pops = [];
  hazards = [];
  dogs = [];
  hudCoins = [];
  damageNumbers = [];
  hitStop = 0;
  slowMo = 0;
  gameClock = 0;
  speechBubbles = [];
  resetLandmarks();
  vanHornT = 0;
  raidLen = blockMod.id === 'rush' ? 40 : 60;
  raidTime = raidLen;
  lastTickSecond = -1;
  elitesSpawned = 0;
  vanTime = 0;
  van = null;
  runScrap = 0;
  raidElapsed = 0;
  introT = 2.6;
  speedBoost = 0;
  camera.x = W / 2; camera.y = H / 2; camera.zoom = 1;
  movementKeys.clear();
  spawnT = night.depth === 1 ? 0.4 : 0;
  greedMultiplier = 1;
  greedTimer = 0;
  vanEnforcerSpawned = false;
  runStats = { kills: 0, damageDealt: 0, damageTaken: 0, scrapPickups: 0, time: 0 };
  paused = false;
  dashCd = 0;
  target = { x: W / 2, y: H / 2 };
  for (let i = 0; i < count('whistle'); i++) dogs.push({ x: W / 2 - 70 - i * 30, y: H / 2 + 60, flip: 1, barkT: 0, moving: false });
  // loot corners: risky high value
  const cornerValue = blockMod.id === 'rich' ? 10 : 5;
  for (const [cx, cy] of [[160, 160], [W - 160, 160], [160, H - 160], [W - 160, H - 160]]) {
    for (let i = 0; i < 5; i++) {
      const loot = clampWorldPoint({ x: cx + Math.random() * 120 - 60, y: cy + Math.random() * 120 - 60 }, 14);
      pickups.push({ ...loot, v: cornerValue, glow: true });
    }
  }
  if (upLvl('antenna') >= 2) {
    const cache = clampWorldPoint({ x: 420 + Math.random() * (W - 840), y: 300 + Math.random() * (H - 600) }, 120);
    for (let i = 0; i < 4; i++) pickups.push({ x: cache.x + Math.cos(i * 1.57) * 26, y: cache.y + Math.sin(i * 1.57) * 26, v: 6, glow: true, cache: true });
  }
  bossPath = [];
  for (let i = 0; i < 6; i++) {
    bossPath.push(clampWorldPoint({ x: 300 + Math.random() * (W - 600), y: 250 + Math.random() * (H - 500) }, 90));
  }
  const bossCount = blockMod.id === 'gnomes' ? 2 : 1;
  for (let i = 0; i < bossCount; i++) {
    const start = bossPath[(i * 3) % bossPath.length];
    const b = spawnEnemy('boss', start.x, start.y);
    b.pathI = i * 3;
    if (lockdown && i === 0) {
      b.hp *= 2.2 + Math.min(1.4, night.heat * 0.22);
      b.maxHp = b.hp;
      b.size *= 1.4;
      b.mutation = true;
      clampActor(b);
    }
  }
  if (lockdown) play('horn');
}

function spawnEnemy(type, x, y, elite = false) {
  const elapsed = raidLen - Math.max(0, raidTime);
  const heat = threatLevel() + (elapsed / raidLen) * 0.45;
  const base = {
    shambler: { hp: 30, spd: 55, dmg: 8, size: 70 },
    flanker: { hp: 18, spd: 170, dmg: 6, size: 60 },
    bloater: { hp: 64, spd: 44, dmg: 5, size: 92 },
    spitter: { hp: 22, spd: 100, dmg: 4, size: 62 },
    boss: { hp: 600, spd: 70, dmg: 25, size: 170 },
    enforcer: { hp: 155, spd: 245, dmg: 16, size: 92 },
  }[type];
  const e = { type, x, y, hp: base.hp * heat, maxHp: base.hp * heat, spd: base.spd * (type === 'boss' || type === 'enforcer' ? 1 : enemySpeedScale()), dmg: base.dmg * enemyDamageScale(), size: base.size, hitCd: 0, flash: 0, stepT: 0, idleSeed: Math.random() * 6.28, hitNudge: 0, telegraph: 0, chargeTime: 0, chargeDirX: 0, chargeDirY: 0, chargeLen: 0, attackCooldown: type === 'boss' ? 2.1 : 0, recovery: 0, evadeAwarded: false, stomp: 0, nextStomp: false, fuse: 0, spitCd: 1.2 + Math.random() * 1.6, burn: 0, burnDps: 0, burnTick: 0, mowCd: 0, elite: false };
  if (elite) {
    e.elite = true;
    e.hp *= 3.4; e.maxHp = e.hp;
    e.size *= 1.25;
    e.dmg *= 1.4;
  }
  clampActor(e);
  enemies.push(e);
  return e;
}
function rollEnemyType(elapsedFrac) {
  const depth = night.depth, heat = night.heat;
  let flank = Math.min(0.68, 0.26 + elapsedFrac * 0.24 + Math.min(0.12, heat * 0.025));
  if (blockMod.id === 'swarm') flank = 0.86;
  const bloat = blockMod.id === 'trash' ? 0.34 : (depth >= 2 || heat >= 1 ? Math.min(0.15, 0.04 + depth * 0.02) : 0);
  const spit = depth >= 3 || heat >= 2 ? Math.min(0.15, 0.03 + depth * 0.02) : 0;
  const roll = Math.random();
  if (roll < bloat) return 'bloater';
  if (roll < bloat + spit) return 'spitter';
  return Math.random() < flank ? 'flanker' : 'shambler';
}

function endBlock(success) {
  mode = 'freeze';
  freeze = 0.8;
  draft = null;
  pendingDrafts = [];
  runStats.time = raidElapsed;
  if (!success) {
    finishNight(false);
    return;
  }
  const downs = crew.filter((c) => c.down).length;
  const clean = downs === 0 && vanTime >= 3;
  const piggyBonus = Math.round(runScrap * 0.08 * count('piggy'));
  const cleanBonus = clean ? Math.round(runScrap * 0.1) : 0;
  const blockTotal = runScrap + piggyBonus + cleanBonus;
  night.haul += blockTotal;
  if (clean) { night.cleans++; track('cleans'); }
  night.blocks.push({ street: night.route.street, mod: blockMod.id, haul: blockTotal, clean, lockdown });
  save.extractions++;
  save.stats.blocks++;
  save.stats.bestDepth = Math.max(save.stats.bestDepth, night.blocks.length);
  track('depth', night.blocks.length);
  if (lockdown) giveStamp('lockdown');
  if (night.blocks.length >= 5) giveStamp('allnighter');
  if (night.blocks.length >= 8) giveStamp('sunrise');
  if (night.cleans >= 3) giveStamp('clean3');
  if (!save.tutorialDone) { save.tutorialDone = true; save.firstRunPromptsSeen = true; }
  const canContinue = !(BUILD.demo && night.blocks.length >= DEMO_MAX_BLOCKS);
  const stamp = downs === 0 && vanTime >= 3 ? 'CLEAN GETAWAY' : 'BARELY MADE IT';
  receipt = {
    kind: 'van', t: 0, stamp, clean, downs, blockHaul: runScrap, piggyBonus, cleanBonus, blockTotal,
    line: pick(LINES.van), routes: canContinue ? rollRoutes() : [], stats: { ...runStats }, demoEnd: !canContinue,
  };
  persist();
  play('success');
}

function finishNight(cashed) {
  const blocksCleared = night.blocks.length;
  const riding = cashed ? night.haul : night.haul + runScrap;
  const keepShare = cashed ? 1 : 0.08 * upLvl('lockbox');
  let banked = Math.round(riding * keepShare);
  const lost = riding - banked;
  night.over = true;
  // Crew fallout: a wipe gets the fallen captured; a clean cash-out only leaves scars.
  const capturedThisNight = [];
  const scarred = [];
  const healed = [];
  for (const c of crew) {
    const ri = c.ri;
    if (night.tutorial && !cashed) continue; // the very first night is on the house: no captures, no scars
    if (!cashed && c.down) {
      save.injuries[ri] = Math.min(5, (save.injuries[ri] || 0) + 1);
      if (!save.captives.some((captive) => captive.ri === ri)) {
        const captive = { ri, name: c.r.name, trait: c.r.quirk, role: c.r.role, injury: save.injuries[ri] };
        save.captives.push(captive);
        capturedThisNight.push(captive);
      }
    } else if (c.wasDowned) {
      save.injuries[ri] = Math.min(5, (save.injuries[ri] || 0) + 1);
      scarred.push(c.r.name);
    } else if (cashed && blocksCleared > 0 && (save.injuries[ri] || 0) > 0) {
      save.injuries[ri]--;
      healed.push(c.r.name);
    }
    if (ri >= 4 && save.extraRecruits[ri - 4]) save.extraRecruits[ri - 4].injury = save.injuries[ri];
  }
  if (save.captives.length) {
    ensureLineup();
    hubTab = 'crew';
    recoverySelection = 0;
  }
  // Crew experience.
  const xpGain = Math.max(blocksCleared > 0 ? 5 : 2, 10 * blocksCleared + Math.floor(banked / 60));
  const xpReport = crew.map((c) => {
    const before = save.crewXp[c.ri] || 0;
    const after = before + xpGain;
    save.crewXp[c.ri] = after;
    return { name: c.r.name, ri: c.ri, before, after, lvlBefore: levelFromXp(before), lvlAfter: levelFromXp(after), captured: capturedThisNight.some((captive) => captive.ri === c.ri) };
  });
  // Daily Night bookkeeping.
  let dailyInfo = null;
  if (night.daily) {
    const today = dayKey();
    const previousBest = save.daily.best;
    save.daily.best = Math.max(save.daily.best, banked);
    save.daily.bestDepth = Math.max(save.daily.bestDepth, blocksCleared);
    let bonus = 0;
    if (cashed && blocksCleared > 0 && save.daily.lastClaim !== today) {
      save.daily.streak = save.daily.lastClaim === previousDayKey() ? save.daily.streak + 1 : 1;
      save.daily.lastClaim = today;
      bonus = 200 + 60 * Math.min(7, save.daily.streak);
      banked += bonus;
      if (save.daily.streak >= 3) giveStamp('daily3');
    }
    dailyInfo = { bonus, streak: save.daily.streak, best: save.daily.best, newBest: banked - bonus > previousBest };
  }
  // Records and lifetime stats.
  const repBefore = save.rep;
  const rankBefore = rankNumber();
  const record = cashed && banked > save.stats.bestNight && save.stats.nights > 1;
  save.scrap += banked;
  save.stats.banked += banked;
  save.stats.kills += night.kills;
  if (cashed) {
    save.stats.bestNight = Math.max(save.stats.bestNight, banked);
    save.bestRunScrap = save.stats.bestNight;
    save.bestHeat = Math.max(save.bestHeat || 0, night.heat);
    track('cashout', banked);
    giveStamp('first');
    if (banked >= 5000) giveStamp('k1');
    if (banked >= 25000) giveStamp('k5');
    if (night.heat >= 3) giveStamp('heat3');
    if (night.heat >= 6) giveStamp('heat6');
  } else save.stats.wipes++;
  if (banked > 0) track('banked', banked);
  save.rep += Math.round(4 * Math.sqrt(banked)) + blocksCleared * 5; // big nights help, steady nights count
  // Contracts pay out the moment the night ends.
  const contractReport = [];
  for (let i = 0; i < save.contracts.length; i++) {
    const contract = save.contracts[i];
    if (contract.progress < contract.target) {
      const tpl = CONTRACTS.find((item) => item.id === contract.id);
      if (tpl && tpl.mode === 'best') contract.progress = 0; // single-night goals start over
      continue;
    }
    const reward = contractReward(contract);
    save.scrap += reward.scrap;
    save.rep += reward.rep;
    save.stats.contractsDone++;
    save.contractTiers[contract.id] = (save.contractTiers[contract.id] || 0) + 1;
    contractReport.push({ text: contractText(contract), ...reward });
    save.contracts[i] = newContract(save.contracts.map((c) => c.id));
  }
  const rankAfter = rankNumber();
  const rankUp = rankAfter > rankBefore ? { rank: rankAfter, title: RANKS[rankAfter - 1].title, unlocks: BUILD.demo && rankAfter > 2 ? [] : unlocksAtRank(rankAfter) } : null;
  persist();
  const topEarner = crew.reduce((best, c) => !best || c.scrapCollected > best.scrapCollected ? c : best, null);
  receipt = {
    kind: 'night', t: 0, cashed, banked, lost, riding, blocksCleared, heat: night.heat, daily: night.daily, dailyInfo,
    line: pick(cashed ? LINES.extract : LINES.wipe), captured: capturedThisNight.length, scarred, healed, xpGain, xp: xpReport,
    contracts: contractReport, repBefore, repAfter: save.rep, rankUp, record, kills: night.kills, bossKills: night.bossKills,
    surges: night.surges, bestGreed: night.bestGreed, junk: items.length, heatUnlocked: night.heatUnlocked,
    topEarner: topEarner && topEarner.scrapCollected ? { name: topEarner.r.name, amount: topEarner.scrapCollected } : null,
    lockboxShare: keepShare, tickAt: 0,
  };
  hubTip = pick(TIPS);
  play(cashed ? 'cash' : 'failure');
  if (rankUp) play('levelup');
}
function cashOut() {
  if (!night || night.over || !receipt || receipt.kind !== 'van') return;
  finishNight(true);
}
function takeRoute(index) {
  if (!night || night.over || !receipt || receipt.kind !== 'van' || receipt.t < 0.5) return;
  const route = receipt.routes[index];
  if (!route) return;
  play('start');
  startBlock(route);
}
function leaveNight() {
  night = null;
  receipt = null;
  draft = null;
  crew = [];
  items = [];
  mode = 'hub';
  if (save.captives.length) hubTab = 'crew';
}
function runItBack() {
  const daily = !!(receipt && receipt.daily);
  if (save.captives.length) { leaveNight(); return; }
  goPrep(daily);
}
function buyUpgrade(up) {
  const level = save.upgrades[up.key] || 0;
  if (level >= upgradeMax(up)) return;
  const cost = upgradeCost(up, level);
  if (save.scrap < cost) return;
  save.scrap -= cost;
  save.upgrades[up.key] = level + 1;
  if (level + 1 >= up.max) giveStamp('maxed');
  play('cash');
  persist();
}
function changeHeat(delta) {
  if (BUILD.demo) return;
  save.heat = Math.max(0, Math.min(save.heatMax, save.heat + delta));
  persist();
}
function dismissStart() {
  startOverlay = false;
  play('start');
  if (!save.tutorialDone && !save.captives.length) {
    // The hook: a brand-new player is looting within five seconds of pressing start.
    items = ['nails', 'magnet'];
    startNight(false);
  }
}

// ---------- Input ----------
function toDesign(e) {
  const r = canvas.getBoundingClientRect();
  const dpr = canvas.width / r.width;
  return { x: ((e.clientX - r.left) * dpr - offX) / scale, y: ((e.clientY - r.top) * dpr - offY) / scale };
}
function toWorld(point) {
  return { x: camera.x + (point.x - W / 2) / camera.zoom, y: camera.y + (point.y - H / 2) / camera.zoom };
}
canvas.addEventListener('pointermove', (e) => {
  mouse = toDesign(e);
});
canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  mouse = toDesign(e);
  if (mode === 'raid' && e.button === 2) {
    dash();
    return;
  }
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (mouse.x > b.x && mouse.x < b.x + b.w && mouse.y > b.y && mouse.y < b.y + b.h) {
      play('ui');
      b.fn();
      return;
    }
  }
  if (startOverlay || paused || draft) return;
  if (mode === 'raid') {
    const worldMouse = clampWorldPoint(toWorld(mouse), 80);
    lastAimWorld = worldMouse;
    const landmark = landmarks.find((item) => Math.hypot(worldMouse.x - item.x, worldMouse.y - item.y) < 82);
    if (landmark) {
      play('ui');
      requestLandmark(landmark);
      return;
    }
    play('ui');
    target = worldMouse;
  }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => {
  unlockAudio();
  if (startOverlay && (e.code === 'Enter' || e.code === 'Space')) {
    e.preventDefault();
    dismissStart();
    return;
  }
  if ((e.code === 'Escape' || e.code === 'KeyP') && startOverlay) return;
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (paused) { paused = false; settingsOpen = false; resetArmed = 0; }
    else if (mode === 'raid' || mode === 'prep' || mode === 'hub') paused = true;
    movementKeys.clear();
    play('ui');
    e.preventDefault();
    return;
  }
  if (e.code === 'KeyM') { play('ui'); toggleMute(); return; }
  if (e.code === 'KeyF') { toggleFullscreen(); return; }
  if (paused) return;
  const digit = /^(Digit|Numpad)([1-4])$/.exec(e.code);
  if (draft) {
    if (digit) pickDraft(Number(digit[2]) - 1);
    else if (e.code === 'KeyR') rerollDraft();
    e.preventDefault();
    return;
  }
  if (mode === 'receipt' && receipt) {
    if (receipt.kind === 'van') {
      if (digit && Number(digit[2]) <= 2) takeRoute(Number(digit[2]) - 1);
      else if (e.code === 'KeyC' && receipt.t > 0.5) cashOut();
    } else if (e.code === 'Enter' && receipt.t > 1.2) runItBack();
    return;
  }
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].includes(e.code) && mode === 'raid') {
    movementKeys.add(e.code);
    e.preventDefault();
  }
  if (e.code === 'Space' && mode === 'raid') { e.preventDefault(); dash(); }
});
window.addEventListener('keyup', (e) => movementKeys.delete(e.code));
window.addEventListener('blur', () => {
  movementKeys.clear();
  if (mode === 'raid' && !draft) paused = true;
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'raid' && !draft) {
    paused = true;
    movementKeys.clear();
  }
});
function toggleFullscreen() {
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  } catch {
    // Embedded frames may refuse fullscreen; the game plays the same without it.
  }
}

function speech(c, line = null) {
  const roleIndex = Math.max(0, ROLE_TEMPLATES.findIndex((role) => role.key === c.r.key));
  speechBubbles.push({ target: c, line: line || pick(SPEECH_LINES[roleIndex]), t: 0, life: 1.9 });
  if (speechBubbles.length > 12) speechBubbles.shift();
}
function requestLandmark(lm) {
  if (lm.used) {
    pop(lm.x, lm.y - 72, 'Already ruined. Move on.', '#aaa');
    return;
  }
  if (lm.id === 'fuse') {
    lm.used = true;
    const shooter = crew.find((c) => !c.down);
    if (shooter) {
      particles.push({ x: shooter.x + 8, y: shooter.y - 14, tx: lm.x, ty: lm.y, life: 0.2, maxLife: 0.2, line: true, color: '#70fcff' });
      speech(shooter, 'That wiring looked optional.');
    }
    let shocked = 0;
    for (const enemy of enemies) {
      if (Math.hypot(enemy.x - lm.x, enemy.y - lm.y) < 310) {
        hurt(enemy, 48 * power);
        enemy.stun = 0.75;
        burst(enemy.x, enemy.y, '#6cf7ff', 12);
        shocked++;
      }
    }
    burst(lm.x, lm.y, '#77faff', 24);
    ring(lm.x, lm.y, 310, '#77faff');
    play('zap');
    pop(lm.x, lm.y - 70, shocked ? `Fuse arc. ${shocked} complaints.` : 'Nothing grounded. Shocking.', '#83f7ff');
    return;
  }
  if (lm.id === 'vending') {
    lm.pending = true;
    target = { x: lm.x, y: lm.y };
    pop(lm.x, lm.y - 72, 'Crew sent to smash it.', '#ffcf64');
    return;
  }
  target = { x: lm.x, y: lm.y };
  if (!lm.opening) {
    lm.opening = true;
    const pryCrew = crew.find((c) => !c.down);
    if (pryCrew) speech(pryCrew, 'This lock looks negotiable.');
    play('clang');
    pop(lm.x, lm.y - 72, 'Prying. Three seconds.', '#ffc476');
  }
}

function dash(aimPoint = null) {
  if (mode !== 'raid' || paused || draft || dashCd > 0) return;
  const lead = crew.find((c) => !c.down);
  if (!lead) return;
  dashCd = dashCooldown();
  play('dash');
  const aim = clampWorldPoint(aimPoint || toWorld(mouse), 80);
  const dx = aim.x - lead.x;
  const dy = aim.y - lead.y;
  const d = Math.hypot(dx, dy) || 1;
  const dist = Math.min(320, d);
  const dashTarget = clampWorldPoint({ x: lead.x + (dx / d) * dist, y: lead.y + (dy / d) * dist }, 80);
  const starts = new Map();
  for (const c of crew) {
    if (c.down) continue;
    starts.set(c, { x: c.x, y: c.y });
    burst(c.x, c.y, '#8ff', 4);
    c.x += (dx / d) * dist;
    c.y += (dy / d) * dist;
    clampActor(c, 80);
  }
  target = dashTarget;
  let cleanDodge = false;
  for (const e of enemies) {
    if (e.type !== 'boss' || e.evadeAwarded) continue;
    if (e.telegraph > 0) {
      const endX = e.x + e.chargeDirX * e.chargeLen;
      const endY = e.y + e.chargeDirY * e.chargeLen;
      for (const c of crew) {
        const start = starts.get(c);
        if (!start || c.down) continue;
        const wasInLane = pointSegmentDistance(start.x, start.y, e.x, e.y, endX, endY) < 76;
        const nowClear = pointSegmentDistance(c.x, c.y, e.x, e.y, endX, endY) > 105;
        if (wasInLane && nowClear) { cleanDodge = true; break; }
      }
    } else if (e.stomp > 0) {
      for (const c of crew) {
        const start = starts.get(c);
        if (!start || c.down) continue;
        if (Math.hypot(start.x - e.x, start.y - e.y) < 250 && Math.hypot(c.x - e.x, c.y - e.y) > 265) { cleanDodge = true; break; }
      }
    }
    if (cleanDodge) {
      e.evadeAwarded = true;
      break;
    }
  }
  if (cleanDodge) {
    dashCd = Math.max(0, dashCd - 0.8);
    pop(target.x, target.y - 62, 'TACTICAL DODGE // DASH REFUNDED', '#8ff');
    play('clink');
    track('dodges');
  }
  for (const c of crew) if (!c.down) {
    c.moving = true;
    c.fire = 0.16;
    dust(c.x, c.y);
    for (let i = 0; i < 5; i++) particles.push({ x: c.x, y: c.y, vx: -dx / d * (100 + Math.random() * 170), vy: -dy / d * (100 + Math.random() * 170), life: 0.16, maxLife: 0.16, color: '#7beaff', kind: 'spark', size: 3 + Math.random() * 3 });
  }
  shake = Math.max(shake, 3);
  const fc = count('firecracker');
  if (fc) {
    const nailBomb = hasSynergy('nailbomb');
    const radius = nailBomb ? 290 : 200;
    for (const e of enemies) {
      if (Math.hypot(e.x - target.x, e.y - target.y) < radius) hurt(e, 25 * fc * power * (nailBomb ? 2 : 1));
    }
    burst(target.x, target.y, '#fa3', nailBomb ? 40 : 25);
    ring(target.x, target.y, radius, '#ffb04a');
    if (nailBomb) play('boom');
  }
  const horns = count('airhorn');
  if (horns) {
    const stun = 0.8 + 0.3 * (horns - 1);
    for (const e of enemies) {
      if (e.type !== 'boss' && Math.hypot(e.x - target.x, e.y - target.y) < 250) e.stun = Math.max(e.stun || 0, stun);
    }
    ring(target.x, target.y, 250, '#ffe9a6');
  }
}

// ---------- Raid update ----------
function ignite(e, stacks = 1) {
  e.burn = 3;
  e.burnDps = Math.max(e.burnDps, 5 * stacks * power);
}
function hurt(e, dmg, attacker = null, opt = {}) {
  if (e.dead) return;
  e.hp -= dmg;
  if (runStats) runStats.damageDealt += Math.max(0, dmg);
  e.flash = 0.16;
  if (!opt.quiet) {
    e.hitNudge = 0.12;
    if (dmg >= 18) hitStop = Math.max(hitStop, 0.04);
  }
  const color = opt.crit ? '#ff9d3c' : opt.quiet ? '#ffb36b' : dmg >= 18 ? '#ffe36c' : '#fff1cf';
  damageNumbers.push({ x: e.x + (Math.random() - 0.5) * 24, y: e.y - e.size * 0.25, value: Math.max(1, Math.round(dmg)), t: 0, life: opt.quiet ? 0.5 : 0.72, color, big: !!opt.crit });
  if (damageNumbers.length > 90) damageNumbers.splice(0, damageNumbers.length - 90);
  if (!opt.quiet && (opt.crit || (dmg >= 12 && Math.random() < 0.24))) {
    const words = opt.crit ? [['CRIT!', '#ff9d3c']] : [['CLANG!', '#ffd35b'], ['ZAP!', '#7df7ff'], ['THWACK!', '#ff684f']];
    const [label, wordColor] = words[Math.floor(Math.random() * words.length)];
    comicPop(e.x, e.y - e.size * 0.45, label, wordColor);
    shake = Math.max(shake, 3.5);
  }
  if (e.hp <= 0) {
    e.dead = true;
    if (runStats) runStats.kills++;
    if (attacker) attacker.kills++;
    night.kills++;
    track('kills');
    const boss = e.type === 'boss';
    burst(e.x, e.y, boss ? '#ff5978' : e.type === 'bloater' ? '#9be35a' : '#c33', boss ? 30 : 14);
    play('hit');
    const v = boss ? 40 : e.type === 'enforcer' ? 12 : e.type === 'bloater' ? 4 : e.type === 'shambler' ? 2 : 3;
    if (boss || e.elite || e.type === 'enforcer' || Math.random() < TUNE.dropChance) {
      const drop = clampWorldPoint(e, 14);
      pickups.push({ ...drop, v: e.elite ? v * 3 : v, glow: boss });
    }
    if (e.elite || boss) {
      const cratePoint = clampWorldPoint({ x: e.x + 26, y: e.y + 10 }, 20);
      pickups.push({ ...cratePoint, v: 8, crate: true, glow: true });
      if (e.elite) track('elites');
    }
    if (e.type === 'bloater') hazards.push({ x: e.x, y: e.y, r: 135, t: 0.28, max: 0.28, kind: 'pop', crewDmg: 0, enemyDmg: 45 });
    if (boss) {
      if (attacker) attacker.bossFinalBlow = true;
      night.bossKills++;
      save.stats.bossKills++;
      track('bossKills');
      giveStamp('gnome');
      slowMo = 1.1;
      shake = 14;
      comicPop(e.x, e.y - 90, 'GNOME DOWN!', '#ff7fb0');
      if (e.mutation && !night.daily && !BUILD.demo && night.heat === save.heatMax && save.heatMax < 10) {
        save.heatMax++;
        night.heatUnlocked = true;
        toast(`HEAT ${save.heatMax} UNLOCKED`, 'Harder nights, +20% scrap per Heat', '#ff8fd0');
      }
    }
    const heal = count('jerky') * 2;
    if (heal) for (const c of crew) if (!c.down) c.hp = Math.min(c.maxHp, c.hp + heal);
    if (hasSynergy('lunchrush')) speedBoost = 1.6;
  }
}

function collectScrap(amount, x, y, source = 'SCRAP', collector = null) {
  greedMultiplier = greedTimer > 0 ? Math.min(greedCap(), greedMultiplier + 0.25) : 1;
  greedTimer = greedWindow();
  if (greedMultiplier > night.bestGreed) {
    night.bestGreed = greedMultiplier;
    track('greed', greedMultiplier);
    if (greedMultiplier >= 5) giveStamp('greed5');
  }
  const base = amount * greedMultiplier * (1 + count('coupon') * 0.15);
  const payout = Math.max(1, Math.round(base * blockMult * (1 + 0.02 * upLvl('goldgnome'))));
  runScrap += payout;
  night.baseScrap += base;
  night.surgeMeter += base;
  if (runStats) runStats.scrapPickups++;
  if (collector) collector.scrapCollected += payout;
  pop(x, y - 12, greedMultiplier > 1 ? `+${payout}  ${greedLabel()}` : `+${payout}`, greedMultiplier >= 3 ? '#ffe36c' : '#b8ff7d');
  if (hudCoins.length < 40) {
    hudCoins.push({ x: (x - camera.x) * camera.zoom + W / 2, y: (y - camera.y) * camera.zoom + H / 2, t: 0, big: amount >= 20 });
  }
  while (night.surgeMeter >= night.surgeNeed) {
    night.surgeMeter -= night.surgeNeed;
    night.surges++;
    night.surgeNeed = surgeNeedAt(night.surges);
    power = 1 + 0.04 * night.surges;
    pendingDrafts.push('surge');
    track('surges');
  }
  return payout;
}

function damageCrew(c, raw, word = 'WHAM!') {
  const damage = raw * armorMult() * (c.r.role === 'TANK' ? 0.6 : 1);
  c.hp -= damage;
  c.hitFlash = 0.2;
  runStats.damageTaken += damage;
  damageNumbers.push({ x: c.x, y: c.y - 56, value: Math.max(1, Math.round(damage)), t: 0, life: 0.78, color: '#ff8a91', prefix: '-' });
  if (damageNumbers.length > 90) damageNumbers.splice(0, damageNumbers.length - 90);
  if (damage >= 16) hitStop = Math.max(hitStop, 0.035);
  play('hurt');
  if (greedMultiplier > 1) pop(c.x, c.y - 70, 'GREED BROKEN', '#f65');
  greedMultiplier = 1;
  greedTimer = 0;
  shake = 8;
  comicPop(c.x, c.y - 42, word, '#ff6a55');
  burst(c.x, c.y, '#f33', 6);
  if (c.hp <= 0) {
    c.hp = 0;
    c.down = true;
    c.wasDowned = true;
    pop(c.x, c.y - 60, `${c.r.name}: ${pick(LINES.down)}`, '#f66');
  }
}

function updateLandmarks(dt, alive) {
  for (const lm of landmarks) {
    if (lm.id === 'vending' && lm.pending) {
      const user = alive.find((c) => Math.hypot(c.x - lm.x, c.y - lm.y) < 112);
      if (user) {
        lm.pending = false; lm.used = true;
        play('clang');
        burst(lm.x, lm.y, '#ffc85c', 22);
        if (Math.random() < 0.52) {
          let healed = 0;
          for (const c of alive) {
            const amount = Math.max(10, c.maxHp * 0.28);
            const before = c.hp;
            c.hp = Math.min(c.maxHp, c.hp + amount);
            healed += Math.round(c.hp - before);
          }
          speech(user, 'Warm soda, actual medicine.');
          pop(lm.x, lm.y - 82, `Cold soda. ${healed} HP back.`, '#b8ff79');
        } else {
          const buff = pick(draftPool());
          addItem(buff.id);
          speech(user, 'The machine has standards.');
          pop(lm.x, lm.y - 82, `Machine gift: ${buff.name}.`, '#ffcf64');
        }
      }
    }
    if (lm.id === 'stash' && lm.opening && !lm.used) {
      const pryCrew = alive.find((c) => Math.hypot(c.x - lm.x, c.y - lm.y) < 112);
      if (pryCrew) {
        lm.progress = Math.min(3, lm.progress + dt);
        if (lm.progress >= 3) {
          lm.opening = false; lm.used = true; lm.opened = true;
          const haul = 42 + Math.floor(Math.random() * 16);
          collectScrap(haul, lm.x, lm.y, 'ALLEY STASH', pryCrew);
          track('stashes');
          play('stash');
          burst(lm.x, lm.y, '#ffbc55', 28);
          speech(pryCrew, 'This is why I brought pliers.');
        }
      }
    }
  }
}

function nearestCrew(e, alive) {
  let best = alive[0];
  let bd = Infinity;
  for (const c of alive) {
    const d = Math.hypot(c.x - e.x, c.y - e.y);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}

function updateRaid(dt) {
  dashCd = Math.max(0, dashCd - dt);
  introT = Math.max(0, introT - dt);
  speedBoost = Math.max(0, speedBoost - dt);
  if (greedTimer > 0) {
    greedTimer = Math.max(0, greedTimer - dt);
    if (greedTimer === 0) greedMultiplier = 1;
  }
  raidElapsed += dt;
  if (!save.firstRunPromptsSeen && raidElapsed >= 5) {
    save.firstRunPromptsSeen = true;
    persist();
  }
  const moveX = (movementKeys.has('KeyD') || movementKeys.has('ArrowRight') ? 1 : 0) - (movementKeys.has('KeyA') || movementKeys.has('ArrowLeft') ? 1 : 0);
  const moveY = (movementKeys.has('KeyS') || movementKeys.has('ArrowDown') ? 1 : 0) - (movementKeys.has('KeyW') || movementKeys.has('ArrowUp') ? 1 : 0);
  const moveLength = Math.hypot(moveX, moveY) || 1;
  const speed = crewSpeed();
  if (moveX || moveY) {
    // Keyboard steering leads the squad from where it stands, so it never lags behind an old click.
    const living = crew.filter((c) => !c.down);
    let cx = 0, cy = 0;
    for (const c of living) { cx += c.x; cy += c.y; }
    if (living.length) { cx /= living.length; cy /= living.length; } else { cx = target.x; cy = target.y; }
    target = clampWorldPoint({ x: cx + moveX / moveLength * 120, y: cy + moveY / moveLength * 120 }, 80);
  }
  if (raidTime > 0) {
    raidTime -= dt;
    const second = Math.ceil(raidTime);
    if (second <= 10 && second > 0 && second !== lastTickSecond) {
      lastTickSecond = second;
      play('tick', second <= 3 ? 1.3 : 1);
    }
    if (raidTime <= 0) {
      const corners = [[200, 200], [W - 200, 200], [200, H - 200], [W - 200, H - 200]];
      const c = pick(corners);
      van = { x: c[0], y: c[1] };
      vanTime = vanWindow();
      if (!vanEnforcerSpawned) {
        vanEnforcerSpawned = true;
        const angle = Math.random() * Math.PI * 2;
        const enforcerPoint = clampWorldPoint({ x: van.x + Math.cos(angle) * 360, y: van.y + Math.sin(angle) * 360 }, 60);
        const enforcer = spawnEnemy('enforcer', enforcerPoint.x, enforcerPoint.y);
        enforcer.isEnforcer = true;
        pop(W / 2, 200, `Van is here. ${Math.round(vanTime)} seconds. Block Enforcer deployed.`, '#ff4');
      }
    }
  } else {
    vanTime -= dt;
    vanHornT -= dt;
    if (vanHornT <= 0 && vanTime > 0) {
      play('horn');
      vanHornT = vanTime <= 3 ? 0.82 : 2.2;
    }
    if (vanTime <= 0) {
      endBlock(false);
      return;
    }
  }
  // A measured spawn ramp keeps the opening readable; depth and heat tighten it block by block.
  spawnT -= dt;
  if (spawnT <= 0) {
    const elapsed = raidLen - Math.max(0, raidTime);
    const elapsedFrac = elapsed / raidLen;
    spawnT = Math.max(0.4, 1.5 - elapsedFrac * 0.96 - Math.min(0.3, night.heat * 0.035) - (night.depth - 1) * 0.09) * (blockMod.id === 'rich' ? 0.78 : 1);
    if (enemies.length < Math.min(44, 28 + (night.depth - 1) * 3)) {
      const side = Math.floor(Math.random() * 4);
      const x = side === 0 ? -40 : side === 1 ? W + 40 : Math.random() * W;
      const y = side === 2 ? -40 : side === 3 ? H + 40 : Math.random() * H;
      const type = rollEnemyType(elapsedFrac);
      // Gold-ring elites arrive on a schedule so junk crates stay a treat, not a flood.
      const eliteDue = (night.depth >= 2 || night.heat >= 1) && elitesSpawned < Math.min(TUNE.elitesAt.length, night.depth >= 5 ? 2 : 1) && elapsedFrac >= TUNE.elitesAt[elitesSpawned];
      if (eliteDue) { elitesSpawned++; spawnEnemy(Math.random() < 0.5 ? 'flanker' : 'shambler', x, y, true); }
      else spawnEnemy(type, x, y, false);
    }
  }
  const alive = crew.filter((c) => !c.down);
  if (!alive.length) {
    endBlock(false);
    return;
  }
  // Crew formations and all their later motion stay inside the asphalt.
  const regen = count('pizza') * 1.2;
  const critChance = Math.min(0.6, count('dice') * 0.12);
  const lighters = count('lighter');
  for (const c of alive) {
    clampActor(c, 80);
    if (regen) c.hp = Math.min(c.maxHp, c.hp + regen * dt);
    const tx = target.x + (c.slot % 2) * 70 - 35;
    const ty = target.y + Math.floor(c.slot / 2) * 70 - 35;
    const dx = tx - c.x;
    const dy = ty - c.y;
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      const s = Math.min(d, speed * dt);
      c.lastX = c.x;
      c.lastY = c.y;
      c.x += (dx / d) * s;
      c.y += (dy / d) * s;
      c.moving = true;
      c.stepT -= dt;
      if (c.stepT <= 0) {
        dust(c.x, c.y);
        play('step');
        c.stepT = 0.24;
      }
    } else c.moving = false;
    clampActor(c, 80);
    c.fire = Math.max(0, c.fire - dt);
    c.hitFlash = Math.max(0, (c.hitFlash || 0) - dt);
    c.speechCd = Math.max(0, c.speechCd - dt);
    c.cd -= dt;
    const range = c.r.range * (1 + count('scope') * 0.4);
    let best = null;
    let bd = range;
    for (const e of enemies) {
      if (e.dead) continue;
      const ed = Math.hypot(e.x - c.x, e.y - c.y);
      if (ed < bd) {
        bd = ed;
        best = e;
      }
    }
    if (best && c.cd <= 0) {
      c.cd = c.r.rate / (1 + count('gnomehat') * 0.2);
      const crit = critChance > 0 && Math.random() < critChance;
      const dmg = c.r.dmg * power * c.dmgMult * (1 + count('nails') * 0.3) * (crit ? 2.5 : 1);
      hurt(best, dmg, c, { crit });
      if (crit && hasSynergy('luckyhat')) for (const mate of alive) mate.hp = Math.min(mate.maxHp, mate.hp + 2);
      if (lighters && !best.dead) ignite(best, lighters);
      c.fire = 0.13;
      play('hit');
      particles.push({ x: c.x, y: c.y - 9, tx: best.x, ty: best.y, life: 0.1, maxLife: 0.1, line: true, color: c.r.range > 150 ? '#8ff' : '#fff' });
      particles.push({ x: c.x + (best.x - c.x) * 0.12, y: c.y + (best.y - c.y) * 0.12, life: 0.11, maxLife: 0.11, kind: 'flash', color: c.r.range > 150 ? '#7df7ff' : '#ffcf64', size: 12 });
      shell(c.x + 8, c.y + 8, c.r.range > 150 ? '#76f3ff' : '#e7a84f');
      let chainFrom = best;
      for (let k = 0; k < count('battery'); k++) {
        const next = enemies.find((e) => e !== chainFrom && !e.dead && Math.hypot(e.x - chainFrom.x, e.y - chainFrom.y) < 200);
        if (!next) break;
        hurt(next, dmg * 0.6, c);
        particles.push({ x: chainFrom.x, y: chainFrom.y, tx: next.x, ty: next.y, life: 0.1, maxLife: 0.1, line: true, color: '#ff4' });
        chainFrom = next;
      }
      const sp = count('sprinkler');
      if (sp) {
        const wet = hasSynergy('wetwire');
        for (const e of enemies) {
          if (e !== best && !e.dead && Math.hypot(e.x - best.x, e.y - best.y) < 90) {
            hurt(e, dmg * 0.3 * sp, c);
            if (wet && e.type !== 'boss') e.stun = Math.max(e.stun || 0, 0.3);
          }
        }
      }
    }
  }
  // Mower blades orbit the middle of the squad.
  const blades = count('mower');
  if (blades) {
    mowerAngle += dt * 3.4;
    let cx = 0, cy = 0;
    for (const c of alive) { cx += c.x; cy += c.y; }
    cx /= alive.length; cy /= alive.length;
    const fire = hasSynergy('firemower');
    for (let k = 0; k < blades; k++) {
      const a = mowerAngle + (k * Math.PI * 2) / blades;
      const bx = cx + Math.cos(a) * 124, by = cy + Math.sin(a) * 124;
      for (const e of enemies) {
        if (e.dead || e.mowCd > 0 || Math.hypot(e.x - bx, e.y - by) > e.size * 0.4 + 34) continue;
        e.mowCd = 0.4;
        hurt(e, 12 * power * (1 + count('nails') * 0.3));
        if (fire && !e.dead) ignite(e, Math.max(1, lighters));
      }
    }
  }
  // Strays fetch loose scrap and bring the chain with them.
  const dogSpeed = 340 * (hasSynergy('goodboy') ? 2 : 1);
  for (let i = 0; i < dogs.length; i++) {
    const dog = dogs[i];
    let goal = null;
    let gd = Infinity;
    for (const p of pickups) {
      if (p.taken || p.crate || (p.dog != null && p.dog !== i)) continue;
      const d = Math.hypot(p.x - dog.x, p.y - dog.y);
      if (d < gd) { gd = d; goal = p; }
    }
    let gx, gy;
    if (goal) { goal.dog = i; gx = goal.x; gy = goal.y; } else { gx = alive[0].x - 70 - i * 34; gy = alive[0].y + 64; gd = Math.hypot(gx - dog.x, gy - dog.y); }
    dog.moving = gd > 6;
    if (gd > 6) {
      const s = Math.min(gd, dogSpeed * dt);
      dog.flip = gx < dog.x ? -1 : 1;
      dog.x += ((gx - dog.x) / gd) * s;
      dog.y += ((gy - dog.y) / gd) * s;
    }
    if (goal && gd < 24) {
      goal.taken = true;
      collectScrap(goal.v, goal.x, goal.y, 'FETCH', alive[0]);
      play('clink', greedMultiplier);
      if (Math.random() < 0.18) play('bark');
    }
  }
  updateLandmarks(dt, alive);
  // Enemies cannot escape into the sidewalks, including during charges or stun.
  const mutationSpeed = 1.18 + Math.min(0.22, night.heat * 0.035);
  for (const e of enemies) {
    if (e.dead) continue;
    clampActor(e);
    e.flash -= dt;
    e.hitCd -= dt;
    e.mowCd -= dt;
    if (e.burn > 0) {
      e.burn -= dt;
      e.burnTick -= dt;
      if (e.burnTick <= 0) {
        e.burnTick = 0.5;
        hurt(e, e.burnDps * 0.5, null, { quiet: true });
        particles.push({ x: e.x + (Math.random() - 0.5) * 20, y: e.y - 20, vx: (Math.random() - 0.5) * 30, vy: -70, life: 0.4, maxLife: 0.4, color: '#ff9238', kind: 'spark', size: 5 });
        if (e.dead) continue;
      }
    }
    if (e.stun > 0) { e.stun = Math.max(0, e.stun - dt); continue; }
    let tgt = null;
    let holding = false;
    if (e.type === 'boss') {
      if (e.chargeTime > 0) {
        e.x += e.chargeDirX * 690 * dt;
        e.y += e.chargeDirY * 690 * dt;
        e.chargeTime = Math.max(0, e.chargeTime - dt);
        holding = true;
        if (e.chargeTime === 0) e.recovery = 0.36;
      } else if (e.telegraph > 0) {
        e.telegraph = Math.max(0, e.telegraph - dt);
        holding = true;
        if (e.telegraph === 0) {
          e.chargeTime = Math.max(0.38, e.chargeLen / 690);
          play('clang');
        }
      } else if (e.stomp > 0) {
        e.stomp = Math.max(0, e.stomp - dt);
        holding = true;
        if (e.stomp === 0) {
          hazards.push({ x: e.x, y: e.y, r: 250, t: 0, max: 0.01, kind: 'stomp', crewDmg: 22 * enemyDamageScale(), enemyDmg: 0 });
          e.recovery = 0.55;
        }
      } else {
        e.recovery = Math.max(0, e.recovery - dt);
        if (e.recovery <= 0) {
          e.attackCooldown -= dt;
          if (e.attackCooldown <= 0) {
            const mark = nearestCrew(e, alive);
            const ax = mark.x - e.x, ay = mark.y - e.y;
            const ad = Math.hypot(ax, ay) || 1;
            e.evadeAwarded = false;
            e.attackCooldown = 3.5;
            if ((e.mutation || night.heat >= 2) && e.nextStomp && ad < 420) {
              e.stomp = 0.95;
              play('warn');
            } else {
              e.chargeDirX = ax / ad;
              e.chargeDirY = ay / ad;
              e.chargeLen = Math.min(500, ad + 110);
              e.telegraph = 0.78;
            }
            e.nextStomp = !e.nextStomp;
            holding = true;
          }
        }
      }
      if (!holding) {
        const wp = bossPath[e.pathI % bossPath.length];
        const near = nearestCrew(e, alive);
        tgt = Math.hypot(near.x - e.x, near.y - e.y) < 300 ? near : wp;
        if (tgt === wp && Math.hypot(wp.x - e.x, wp.y - e.y) < 20) e.pathI++;
      }
    } else {
      tgt = nearestCrew(e, alive);
      const td = Math.hypot(tgt.x - e.x, tgt.y - e.y);
      if (e.type === 'bloater') {
        if (e.fuse > 0) {
          e.fuse -= dt;
          holding = true;
          if (e.fuse <= 0) {
            e.dead = true;
            hazards.push({ x: e.x, y: e.y, r: 135, t: 0, max: 0.01, kind: 'pop', crewDmg: 20 * enemyDamageScale(), enemyDmg: 45 });
            continue;
          }
        } else if (td < 100) {
          e.fuse = 0.8;
          holding = true;
          play('warn');
        }
      } else if (e.type === 'spitter') {
        e.spitCd -= dt;
        if (td < 420 && e.spitCd <= 0) {
          e.spitCd = 2.9;
          hazards.push({ x: tgt.x, y: tgt.y, r: 68, t: 0.95, max: 0.95, kind: 'spit', crewDmg: 11 * enemyDamageScale(), enemyDmg: 0 });
          particles.push({ x: e.x, y: e.y - 20, tx: tgt.x, ty: tgt.y, life: 0.22, maxLife: 0.22, line: true, color: '#c58bff' });
          play('spit');
        }
        if (td < 330) holding = true;
      }
    }
    if (!holding && tgt) {
      const dx = tgt.x - e.x;
      const dy = tgt.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const wob = e.type === 'flanker' ? Math.sin(gameClock * 6.6 + e.idleSeed * 7) * 0.8 : 0;
      const pace = e.spd * dt * (e.mutation ? mutationSpeed : 1);
      e.x += ((dx / d) - (dy / d) * wob) * pace;
      e.y += ((dy / d) + (dx / d) * wob) * pace;
    }
    clampActor(e);
    e.stepT -= dt;
    if (e.stepT <= 0) {
      dust(e.x, e.y);
      e.stepT = e.type === 'flanker' ? 0.13 : 0.32;
    }
    e.hitNudge = Math.max(0, e.hitNudge - dt);
    if (e.type === 'bloater') continue; // bloaters only hurt by popping
    for (const c of alive) {
      if (c.down) continue;
      const cd = Math.hypot(c.x - e.x, c.y - e.y);
      const reach = e.size * 0.45;
      if (cd < reach && e.hitCd <= 0) {
        e.hitCd = 0.8;
        damageCrew(c, e.dmg, e.type === 'boss' ? 'KRAK!' : 'WHAM!');
      } else if (cd < reach + 25 && e.hitCd <= 0 && c.speechCd <= 0 && Math.random() < 0.035) {
        pop(c.x, c.y - 54, 'NEAR MISS', '#ff4');
        speech(c);
        c.speechCd = 2.4;
      }
    }
  }
  // Telegraphed blasts: gnome stomps, spitter globs and bloater pops.
  for (let i = 0; i < hazards.length; i++) {
    const hz = hazards[i];
    hz.t -= dt;
    if (hz.t > 0 || hz.done) continue;
    hz.done = true;
    if (hz.crewDmg) {
      for (const c of alive) {
        if (!c.down && Math.hypot(c.x - hz.x, c.y - hz.y) < hz.r) damageCrew(c, hz.crewDmg, hz.kind === 'stomp' ? 'STOMP!' : hz.kind === 'spit' ? 'SPLAT!' : 'POP!');
      }
    }
    if (hz.enemyDmg) {
      for (const o of enemies) {
        if (!o.dead && Math.hypot(o.x - hz.x, o.y - hz.y) < hz.r) hurt(o, hz.enemyDmg * power);
      }
    }
    const color = hz.kind === 'stomp' ? '#ff5978' : hz.kind === 'spit' ? '#c58bff' : '#a6f35c';
    ring(hz.x, hz.y, hz.r, color, 0.4);
    burst(hz.x, hz.y, color, hz.kind === 'spit' ? 10 : 22);
    if (hz.kind !== 'spit') { play('boom'); shake = Math.max(shake, hz.kind === 'stomp' ? 12 : 7); }
  }
  hazards = hazards.filter((hz) => !hz.done);
  enemies = enemies.filter((e) => !e.dead);
  // pickups
  const magnet = 50 * (1 + count('magnet') * 0.6);
  for (const p of pickups) {
    if (p.taken) continue;
    for (const c of alive) {
      if (c.down) continue;
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < magnet * 2) {
        p.x += (c.x - p.x) * 6 * dt;
        p.y += (c.y - p.y) * 6 * dt;
        const safePickup = clampWorldPoint(p, 14);
        p.x = safePickup.x;
        p.y = safePickup.y;
      }
      if (d < magnet * 0.6 && !p.taken) {
        p.taken = true;
        collectScrap(p.v, p.x, p.y, p.crate ? 'CRATE' : 'SCRAP', c);
        if (p.crate) {
          pendingDrafts.push('crate');
          burst(p.x, p.y, '#ffd36b', 18);
        }
        play('clink', greedMultiplier);
      }
    }
  }
  pickups = pickups.filter((p) => !p.taken);
  updateCamera(dt);
  if (van && crew.some((c) => !c.down && Math.hypot(c.x - van.x, c.y - van.y) < 120)) {
    endBlock(true);
    return;
  }
  if (!crew.some((c) => !c.down)) {
    endBlock(false);
    return;
  }
  if (pendingDrafts.length && !draft) openDraft();
}

// ---------- Drawing ----------
function drawTouchDash() {
  const x = W - 360, y = H - 138, w = 150, h = 76;
  const ready = dashCd <= 0;
  ctx.fillStyle = 'rgba(3,7,9,0.94)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = ready ? '#73ecff' : '#686b70';
  ctx.lineWidth = 4;
  ctx.strokeRect(x, y, w, h);
  text(ready ? 'DASH' : `DASH ${dashCd.toFixed(1)}`, x + w / 2, y + 33, 28, ready ? '#8ff' : '#999', 'Silkscreen');
  text('TAP AFTER MOVE', x + w / 2, y + 57, 16, '#bbb', 'Silkscreen');
  ctx.fillStyle = '#202629'; ctx.fillRect(x + 15, y + 66, 120, 4);
  ctx.fillStyle = ready ? '#73ecff' : '#e7bc68';
  ctx.fillRect(x + 15, y + 66, 120 * (ready ? 1 : Math.max(0, 1 - dashCd / dashCooldown())), 4);
  buttons.push({ x, y, w, h, fn: () => dash(lastAimWorld) });
  const px = W - 190, pw = 132;
  ctx.fillStyle = 'rgba(3,7,9,0.94)'; ctx.fillRect(px, y, pw, h);
  ctx.strokeStyle = '#d4bd83'; ctx.lineWidth = 4; ctx.strokeRect(px, y, pw, h);
  text('PAUSE', px + pw / 2, y + 45, 24, '#ead7a4', 'Silkscreen');
  buttons.push({ x: px, y, w: pw, h, fn: () => { paused = true; movementKeys.clear(); } });
}

function drawMuteToggle() {
  const x = W - 184, y = H - 62, w = 154, h = 42;
  ctx.fillStyle = 'rgba(3,7,9,0.9)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = muted ? '#f27472' : '#73ec9b';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  text(muted ? 'AUDIO OFF' : 'AUDIO ON', x + w / 2, y + 28, 22, muted ? '#ff9a8e' : '#9f9', 'Silkscreen');
  buttons.push({ x, y, w, h, fn: toggleMute });
}

function btn(x, y, w, h, label, fn, on = true) {
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(x + 7, y + 8, w, h);
  const panel = ctx.createLinearGradient(x, y, x, y + h);
  panel.addColorStop(0, on ? '#26322f' : '#272729');
  panel.addColorStop(1, on ? '#101719' : '#18191a');
  ctx.fillStyle = panel;
  ctx.strokeStyle = on ? '#05090b' : '#111';
  ctx.lineWidth = 8;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = on ? '#67f39a' : '#555';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
  ctx.fillStyle = on ? 'rgba(150,255,180,0.12)' : 'rgba(255,255,255,0.04)';
  ctx.fillRect(x + 10, y + 8, w - 20, 3);
  ctx.fillStyle = on ? '#9f9' : '#777';
  ctx.font = '32px VT323';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 10);
  if (on) buttons.push({ x, y, w, h, fn });
}
function text(t, x, y, size, color = '#9f9', font = 'VT323', align = 'center') {
  ctx.font = `${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, size * 0.1);
  ctx.strokeStyle = 'rgba(3,5,8,0.86)';
  ctx.strokeText(t, x, y);
  ctx.fillStyle = color;
  ctx.fillText(t, x, y);
}
function fitText(t, x, y, size, maxWidth, color, font = 'VT323') {
  let fitted = size;
  ctx.font = `${fitted}px ${font}`;
  while (fitted > 16 && ctx.measureText(t).width > maxWidth) {
    fitted -= 1;
    ctx.font = `${fitted}px ${font}`;
  }
  text(t, x, y, fitted, color, font);
}
function sprite(name, x, y, size, alpha = 1, motion = 0, angle = 0) {
  const img = IMG[name];
  ctx.drawImage(shadow, x - size * 0.4, y + size * 0.35, size * 0.8, size * 0.25);
  if (!img.complete || !img.naturalWidth) return;
  const ar = img.naturalWidth / img.naturalHeight;
  ctx.save();
  ctx.translate(x, y + motion);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, -(size * ar) / 2, -size / 2, size * ar, size);
  ctx.restore();
}
function portrait(ri, x, y, size) {
  ctx.fillStyle = '#111';
  ctx.fillRect(x, y, size, size);
  drawCharacter(ctx, ROLES[ri].key, x + size / 2, y + size * 0.61, size * 0.78, { time: performance.now() / 1000, seed: ri });
  const inj = save.injuries[ri];
  ctx.strokeStyle = '#c22';
  ctx.lineWidth = 4;
  for (let i = 0; i < inj; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 10 + i * 14, y + 15);
    ctx.lineTo(x + 30 + i * 14, y + size - 20);
    ctx.stroke();
  }
  if (inj > 0) {
    ctx.save();
    ctx.translate(x + size * 0.68, y + size * 0.75);
    ctx.rotate(-0.38);
    ctx.fillStyle = '#d7c79b'; ctx.strokeStyle = '#24201b'; ctx.lineWidth = 3;
    ctx.fillRect(-size * 0.15, -size * 0.045, size * 0.3, size * 0.09);
    ctx.strokeRect(-size * 0.15, -size * 0.045, size * 0.3, size * 0.09);
    ctx.strokeStyle = '#8c8064'; ctx.lineWidth = 2;
    for (const sx of [-0.08, 0, 0.08]) { ctx.beginPath(); ctx.moveTo(size * sx, -size * 0.025); ctx.lineTo(size * sx, size * 0.025); ctx.stroke(); }
    ctx.restore();
  }
  ctx.strokeStyle = '#6f6';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, size, size);
}

function drawGround(t = 0) {
  if (!groundCanvas) {
    groundCanvas = document.createElement('canvas');
    groundCanvas.width = W;
    groundCanvas.height = H;
    const groundCtx = groundCanvas.getContext('2d');
    renderGround(groundCtx, 0);
  }
  ctx.drawImage(groundCanvas, 0, 0);
  drawGroundLampPulse(t);
}

function renderGround(ctx, t = 0) {
  const img = IMG.asphalt;
  const roadPattern = img.complete && img.naturalWidth ? ctx.createPattern(img, 'repeat') : null;
  ctx.fillStyle = roadPattern || '#121620';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(5,11,22,0.22)';
  ctx.fillRect(0, 0, W, H);

  // Broken concrete curb and sidewalk bands frame the block.
  const sidewalks = [[0, 0, W, 74], [0, H - 74, W, 74], [0, 74, 56, H - 148], [W - 56, 74, 56, H - 148]];
  for (const [x, y, w, h] of sidewalks) {
    ctx.fillStyle = '#35363a';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(180,163,126,0.17)';
    ctx.fillRect(x, y + (h === 74 ? 5 : 0), w, h === 74 ? 3 : h);
    ctx.strokeStyle = '#17191d';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
  }
  // Sidewalk slab seams and chipped curb marks.
  ctx.strokeStyle = 'rgba(10,12,15,0.75)';
  ctx.lineWidth = 3;
  for (let x = 90; x < W; x += 150) {
    ctx.beginPath(); ctx.moveTo(x, 8); ctx.lineTo(x - 7, 66); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 60, H - 70); ctx.lineTo(x + 53, H - 8); ctx.stroke();
  }
  // Faded broken lane markings.
  ctx.save();
  ctx.setLineDash([62, 34]);
  ctx.strokeStyle = 'rgba(211,154,50,0.36)';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(90, 540); ctx.lineTo(W - 90, 540); ctx.stroke();
  ctx.restore();
  // Deterministic fissures: sharp ink-dark splits with a faint concrete edge.
  for (let i = 0; i < 18; i++) {
    const x = 110 + ((i * 317) % 1700);
    const y = 140 + ((i * 193) % 790);
    ctx.strokeStyle = 'rgba(6,8,12,0.84)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 14 + (i % 3) * 8, y + 14);
    ctx.lineTo(x + 6, y + 29 + (i % 4) * 5);
    ctx.lineTo(x + 24, y + 43);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(134,133,124,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x - 2, y + 1); ctx.lineTo(x + 12, y + 15); ctx.stroke();
  }
  // Oil, rainwater and reflected neon.
  const puddles = [[430, 370, 94, 24, '#e74291'], [1430, 310, 118, 28, '#28cde2'], [920, 780, 130, 31, '#dd3e90'], [310, 800, 75, 20, '#22d1ca'], [1620, 650, 86, 24, '#d44c8b']];
  for (let i = 0; i < puddles.length; i++) {
    const [x, y, rx, ry, color] = puddles[i];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((i % 2 ? -1 : 1) * 0.12);
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.beginPath(); ctx.ellipse(0, 2, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(-rx * 0.2, -ry * 0.25, 2, 0, 0, rx);
    glow.addColorStop(0, `${color}77`); glow.addColorStop(0.45, `${color}28`); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `${color}88`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.72, ry * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  // Chain-link fence silhouettes, steel posts and sagging top rail.
  for (const [x1, x2, y] of [[300, 650, 126], [1270, 1610, H - 132]]) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x1, y + 22, x2 - x1, 16);
    ctx.strokeStyle = 'rgba(12,17,23,0.96)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y - 4); ctx.stroke();
    ctx.strokeStyle = 'rgba(112,127,133,0.52)'; ctx.lineWidth = 2;
    for (let x = x1; x <= x2; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x + 14, y + 48); ctx.moveTo(x + 14, y + 4); ctx.lineTo(x, y + 48); ctx.stroke();
    }
    for (let x = x1; x <= x2; x += 110) {
      ctx.strokeStyle = '#171b20'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x, y + 62); ctx.stroke();
    }
  }
  // Dumpsters with hard ink edges, lid ribs and a few leaking trash bags.
  for (const [x, y, flip] of [[248, 460, 1], [1654, 740, -1]]) {
    ctx.save(); ctx.translate(x, y); ctx.scale(flip, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(-4, 48, 166, 22);
    ctx.fillStyle = '#101c20'; ctx.strokeStyle = '#030608'; ctx.lineWidth = 8;
    ctx.fillRect(0, 0, 150, 58); ctx.strokeRect(0, 0, 150, 58);
    ctx.fillStyle = '#34464a'; ctx.fillRect(8, 7, 134, 12);
    ctx.strokeStyle = '#0b1115'; ctx.lineWidth = 3;
    for (let j = 0; j < 5; j++) { ctx.beginPath(); ctx.moveTo(18 + j * 25, 20); ctx.lineTo(18 + j * 25, 51); ctx.stroke(); }
    ctx.fillStyle = '#263336'; ctx.fillRect(-5, -12, 160, 15);
    ctx.strokeStyle = '#05080a'; ctx.lineWidth = 5; ctx.strokeRect(-5, -12, 160, 15);
    ctx.fillStyle = '#17131b'; ctx.strokeStyle = '#08090d'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(136, 43); ctx.quadraticCurveTo(139, 26, 155, 31); ctx.lineTo(166, 42); ctx.lineTo(157, 58); ctx.lineTo(140, 56); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(158, 51); ctx.quadraticCurveTo(166, 34, 180, 41); ctx.lineTo(190, 51); ctx.lineTo(181, 63); ctx.lineTo(165, 61); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#68605a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(147, 37); ctx.lineTo(153, 40); ctx.moveTo(169, 48); ctx.lineTo(178, 50); ctx.stroke();
    ctx.restore();
  }
  // Fixed lamp posts are cached with the rest of the street; their light pulses are composited separately.
  // Small road grime marks and scattered bottle glass.
  for (let i = 0; i < 32; i++) {
    const x = 90 + (i * 173) % 1740, y = 100 + (i * 239) % 880;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(100,170,174,0.38)' : 'rgba(4,7,11,0.5)';
    if (i % 3 === 0) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 10, y - 4); ctx.lineTo(x + 14, y + 5); ctx.lineTo(x + 3, y + 8); ctx.closePath(); ctx.fill(); }
    else ctx.fillRect(x, y, 12 + i % 11, 3 + i % 4);
  }
  // Fixed lamp fixtures stay crisp in the cached street layer.
  for (const [x, y] of [[385, 275], [1515, 805], [1000, 165]]) {
    ctx.fillStyle = '#11151b'; ctx.fillRect(x - 5, y - 14, 10, 82);
    ctx.fillStyle = '#262a30'; ctx.fillRect(x - 14, y - 20, 28, 10);
    ctx.fillStyle = '#ffbd69'; ctx.fillRect(x - 8, y - 18, 16, 5);
    ctx.strokeStyle = '#07090d'; ctx.lineWidth = 3; ctx.strokeRect(x - 14, y - 20, 28, 10);
  }
  // Tied trash sacks, their gathered necks and torn glossy folds.
  for (const [x, y, s] of [[720, 286, 1], [1160, 824, 0.8], [1740, 410, 1.1], [185, 700, 0.85]]) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.ellipse(0, 20, 28, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#151922'; ctx.strokeStyle = '#07090f'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-20, -4); ctx.lineTo(-13, -14); ctx.lineTo(-5, -12); ctx.lineTo(0, -23); ctx.lineTo(6, -12); ctx.lineTo(17, -16); ctx.lineTo(23, -3); ctx.lineTo(20, 12); ctx.quadraticCurveTo(0, 24, -20, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(142,154,170,0.38)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-12, -5); ctx.quadraticCurveTo(-5, 2, -10, 9); ctx.moveTo(8, -6); ctx.quadraticCurveTo(3, 2, 12, 10); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(23,9,40,0.13)'; ctx.fillRect(0, 0, W, H);
}

let groundLampCanvas = null;
let lootGlowCanvas = null;
let muzzleGlowCanvas = null;
function getRadialGlowCanvas(kind) {
  if (kind === 'loot' && lootGlowCanvas) return lootGlowCanvas;
  if (kind === 'muzzle' && muzzleGlowCanvas) return muzzleGlowCanvas;
  const width = kind === 'loot' ? 96 : 72;
  const height = kind === 'loot' ? 96 : 68;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const glowCtx = canvas.getContext('2d');
  const cx = kind === 'loot' ? 48 : 34;
  const cy = kind === 'loot' ? 48 : 34;
  const radius = kind === 'loot' ? 48 : 34;
  const gradient = glowCtx.createRadialGradient(cx, cy, 1, cx, cy, radius);
  if (kind === 'loot') {
    gradient.addColorStop(0, 'rgba(116,255,109,0.64)');
    gradient.addColorStop(0.35, 'rgba(75,255,105,0.2)');
  } else {
    gradient.addColorStop(0, 'rgba(255,245,172,0.95)');
    gradient.addColorStop(0.35, 'rgba(255,125,44,0.68)');
  }
  gradient.addColorStop(1, kind === 'loot' ? 'rgba(75,255,105,0)' : 'rgba(255,70,32,0)');
  glowCtx.fillStyle = gradient;
  glowCtx.fillRect(0, 0, width, height);
  if (kind === 'loot') lootGlowCanvas = canvas;
  else muzzleGlowCanvas = canvas;
  return canvas;
}
function getGroundLampCanvas() {
  if (groundLampCanvas) return groundLampCanvas;
  groundLampCanvas = document.createElement('canvas');
  groundLampCanvas.width = 560;
  groundLampCanvas.height = 560;
  const lightCtx = groundLampCanvas.getContext('2d');
  const glow = lightCtx.createRadialGradient(280, 280, 8, 280, 280, 280);
  glow.addColorStop(0, 'rgba(255,155,61,0.24)');
  glow.addColorStop(0.35, 'rgba(255,79,62,0.08)');
  glow.addColorStop(1, 'rgba(255,90,40,0)');
  lightCtx.fillStyle = glow;
  lightCtx.fillRect(0, 0, 560, 560);
  const cone = lightCtx.createLinearGradient(280, 298, 280, 560);
  cone.addColorStop(0, 'rgba(255,190,101,0.12)');
  cone.addColorStop(1, 'rgba(233,122,85,0)');
  lightCtx.fillStyle = cone;
  lightCtx.beginPath();
  lightCtx.moveTo(270, 296); lightCtx.lineTo(110, 545); lightCtx.lineTo(454, 545); lightCtx.lineTo(290, 296);
  lightCtx.closePath(); lightCtx.fill();
  return groundLampCanvas;
}
function drawGroundLampPulse(t) {
  const light = getGroundLampCanvas();
  const lamps = [[385, 275], [1515, 805], [1000, 165]];
  for (let i = 0; i < lamps.length; i++) {
    const [x, y] = lamps[i];
    const pulse = 0.82 + Math.sin(t * (5 + i) + i) * 0.12 + (Math.sin(t * 27 + i * 3) > 0.985 ? 0.22 : 0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = pulse;
    ctx.drawImage(light, x - 280, y - 280);
    ctx.restore();
  }
}

function worldVisible(x, y, padding = 0) {
  const halfWidth = W / (2 * camera.zoom) + padding;
  const halfHeight = H / (2 * camera.zoom) + padding;
  return Math.abs(x - camera.x) <= halfWidth && Math.abs(y - camera.y) <= halfHeight;
}

function drawVanLights(v, t) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.9;
  const pulse = 0.82 + Math.sin(t * 18) * 0.08;
  for (const [sx, sy] of [[v.x - 48, v.y + 60], [v.x - 10, v.y + 70]]) {
    ctx.fillStyle = 'rgba(255,225,157,0.08)';
    ctx.beginPath();
    ctx.moveTo(sx - 9, sy);
    ctx.lineTo(sx - 240, sy + 220);
    ctx.lineTo(sx + 90, sy + 270);
    ctx.lineTo(sx + 10, sy + 4);
    ctx.closePath(); ctx.fill();
    const beam = ctx.createRadialGradient(sx, sy + 18, 2, sx - 70, sy + 140, 250);
    beam.addColorStop(0, `rgba(255,244,198,${0.42 * pulse})`);
    beam.addColorStop(0.28, `rgba(255,197,111,${0.14 * pulse})`);
    beam.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = beam; ctx.fillRect(sx - 280, sy - 70, 430, 390);
  }
  ctx.restore();
}

const landmarkGlowCache = new Map();
function getLandmarkGlow(id, used) {
  const key = used ? 'used' : id;
  if (landmarkGlowCache.has(key)) return landmarkGlowCache.get(key);
  const colors = { vending: '#ffcc5838', fuse: '#55eeff38', stash: '#f3a35338' };
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 310; glowCanvas.height = 310;
  const glowCtx = glowCanvas.getContext('2d');
  const glow = glowCtx.createRadialGradient(155, 155, 2, 155, 155, 150);
  glow.addColorStop(0, used ? 'rgba(70,80,85,0.12)' : colors[id] || colors.stash);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  glowCtx.fillStyle = glow; glowCtx.fillRect(0, 0, 310, 310);
  landmarkGlowCache.set(key, glowCanvas);
  return glowCanvas;
}

function drawLandmarks(t) {
  for (const lm of landmarks) {
    if (!worldVisible(lm.x, lm.y, 210)) continue;
    const color = lm.id === 'vending' ? '#ffcc58' : lm.id === 'fuse' ? '#55eeff' : '#f3a353';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(getLandmarkGlow(lm.id, lm.used), lm.x - 155, lm.y - 155);
    ctx.restore();
    if (lm.id === 'vending') {
      ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.beginPath(); ctx.ellipse(lm.x, lm.y + 60, 55, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22232b'; ctx.strokeStyle = '#07090e'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(lm.x - 38, lm.y - 54); ctx.lineTo(lm.x + 31, lm.y - 57); ctx.lineTo(lm.x + 42, lm.y - 43); ctx.lineTo(lm.x + 38, lm.y + 47); ctx.lineTo(lm.x + 28, lm.y + 58); ctx.lineTo(lm.x - 39, lm.y + 54); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b3386d'; ctx.beginPath(); ctx.moveTo(lm.x - 29, lm.y - 43); ctx.lineTo(lm.x + 26, lm.y - 45); ctx.lineTo(lm.x + 28, lm.y + 9); ctx.lineTo(lm.x - 30, lm.y + 12); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ff97c2'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const bx = lm.x - 19 + i * 18;
        ctx.beginPath(); ctx.moveTo(bx, lm.y - 34); ctx.lineTo(bx + 4, lm.y - 29); ctx.lineTo(bx + 2, lm.y - 13); ctx.lineTo(bx - 2, lm.y - 11); ctx.stroke();
        ctx.fillStyle = i === 1 ? '#98f275' : '#62d9ff'; ctx.beginPath(); ctx.moveTo(bx - 4, lm.y - 8); ctx.lineTo(bx + 5, lm.y - 8); ctx.lineTo(bx + 3, lm.y + 3); ctx.lineTo(bx - 5, lm.y + 2); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#101217'; ctx.strokeStyle = '#72777e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(lm.x - 31, lm.y + 20); ctx.lineTo(lm.x + 28, lm.y + 18); ctx.lineTo(lm.x + 30, lm.y + 42); ctx.lineTo(lm.x - 31, lm.y + 44); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d7c27c'; ctx.beginPath(); ctx.moveTo(lm.x + 17, lm.y - 33); ctx.lineTo(lm.x + 24, lm.y - 31); ctx.lineTo(lm.x + 22, lm.y - 24); ctx.lineTo(lm.x + 15, lm.y - 26); ctx.closePath(); ctx.fill();
      if (lm.used) { ctx.strokeStyle = '#07090e'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(lm.x - 35, lm.y - 48); ctx.lineTo(lm.x + 37, lm.y + 45); ctx.moveTo(lm.x + 35, lm.y - 49); ctx.lineTo(lm.x - 35, lm.y + 45); ctx.stroke(); }
    } else if (lm.id === 'fuse') {
      ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.beginPath(); ctx.ellipse(lm.x, lm.y + 32, 55, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#313640'; ctx.strokeStyle = '#07090e'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(lm.x - 36, lm.y - 35); ctx.lineTo(lm.x + 22, lm.y - 39); ctx.lineTo(lm.x + 39, lm.y - 26); ctx.lineTo(lm.x + 34, lm.y + 30); ctx.lineTo(lm.x - 30, lm.y + 32); ctx.lineTo(lm.x - 40, lm.y + 19); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#8a929d'; ctx.lineWidth = 3; ctx.strokeRect(lm.x - 25, lm.y - 24, 48, 42);
      ctx.fillStyle = '#131920'; ctx.fillRect(lm.x - 19, lm.y - 18, 36, 28);
      ctx.strokeStyle = lm.used ? '#42565c' : '#67f5ff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(lm.x + 2, lm.y - 17); ctx.lineTo(lm.x - 8, lm.y - 2); ctx.lineTo(lm.x + 1, lm.y - 1); ctx.lineTo(lm.x - 7, lm.y + 11); ctx.stroke();
      for (const [bx, by] of [[-30, -28], [29, -28], [-25, 22], [25, 21]]) { ctx.fillStyle = '#b3bcc0'; ctx.beginPath(); ctx.moveTo(lm.x + bx - 3, lm.y + by); ctx.lineTo(lm.x + bx, lm.y + by - 3); ctx.lineTo(lm.x + bx + 3, lm.y + by); ctx.lineTo(lm.x + bx, lm.y + by + 3); ctx.closePath(); ctx.fill(); }
      if (!lm.used && Math.sin(t * 24) > -0.65) {
        ctx.strokeStyle = '#7fffff'; ctx.lineWidth = 3; ctx.shadowColor = '#74ffff'; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.moveTo(lm.x - 30, lm.y - 45); ctx.lineTo(lm.x - 21, lm.y - 55); ctx.lineTo(lm.x - 25, lm.y - 64); ctx.moveTo(lm.x + 29, lm.y + 41); ctx.lineTo(lm.x + 38, lm.y + 33); ctx.stroke(); ctx.shadowBlur = 0;
      }
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.beginPath(); ctx.ellipse(lm.x, lm.y + 30, 65, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#443c37'; ctx.strokeStyle = '#08090d'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(lm.x - 52, lm.y - 11); ctx.lineTo(lm.x - 39, lm.y - 29); ctx.lineTo(lm.x + 43, lm.y - 26); ctx.lineTo(lm.x + 55, lm.y - 7); ctx.lineTo(lm.x + 48, lm.y + 22); ctx.lineTo(lm.x - 45, lm.y + 24); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#71604c'; ctx.strokeStyle = '#0b0c0f'; ctx.lineWidth = 5;
      const lidLift = lm.opened ? -27 : -6 - lm.progress * 5;
      ctx.beginPath(); ctx.moveTo(lm.x - 54, lm.y - 17 + lidLift); ctx.lineTo(lm.x - 39, lm.y - 39 + lidLift); ctx.lineTo(lm.x + 43, lm.y - 36 + lidLift); ctx.lineTo(lm.x + 56, lm.y - 14 + lidLift); ctx.lineTo(lm.x + 47, lm.y - 7 + lidLift); ctx.lineTo(lm.x - 47, lm.y - 4 + lidLift); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#c09a58'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lm.x - 43, lm.y + 9); ctx.lineTo(lm.x + 45, lm.y + 7); ctx.stroke();
      ctx.fillStyle = lm.used ? '#759d63' : '#b98d45'; ctx.strokeStyle = '#0b0b0d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(lm.x - 8, lm.y - 8); ctx.lineTo(lm.x - 8, lm.y - 17); ctx.quadraticCurveTo(lm.x, lm.y - 27, lm.x + 8, lm.y - 17); ctx.lineTo(lm.x + 8, lm.y - 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    const label = lm.id === 'vending' ? 'FLICKERING VENDING' : lm.id === 'fuse' ? 'BUZZING FUSE BOX' : 'LOCKED ALLEY STASH';
    const action = lm.used ? 'STRIPPED CLEAN' : lm.id === 'stash' ? lm.opening ? `PRYING ${Math.min(3, lm.progress).toFixed(1)} / 3.0 SEC` : 'CLICK // HOLD THE BLOCK' : lm.id === 'fuse' ? 'CLICK // SHOCK NEARBY' : lm.pending ? 'CREW EN ROUTE' : 'CLICK // SMASH';
    text(label, lm.x, lm.y - (lm.id === 'vending' ? 76 : 66), 23, color, 'Silkscreen');
    text(action, lm.x, lm.y - (lm.id === 'vending' ? 55 : 45), 22, lm.used ? '#858b8d' : '#f4e4b4');
    if (lm.id === 'stash' && lm.opening) {
      ctx.fillStyle = '#171316'; ctx.fillRect(lm.x - 48, lm.y + 38, 96, 9);
      ctx.fillStyle = '#ffc657'; ctx.fillRect(lm.x - 45, lm.y + 40, 90 * Math.min(1, lm.progress / 3), 5);
    }
  }
}


// ---------- Kept from the original build ----------
function drawAttackRanges() {
  ctx.save();
  ctx.lineWidth = 2;
  ctx.setLineDash([11, 13]);
  for (const c of crew) {
    if (c.down) continue;
    const radius = c.r.range * (1 + count('scope') * 0.4);
    ctx.globalAlpha = c.r.range > 150 ? 0.12 : 0.09;
    ctx.strokeStyle = c.r.range > 150 ? '#73eaff' : '#b7ff92';
    ctx.beginPath();
    ctx.arc(c.x, c.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
function drawSpeechBubbles() {
  for (const b of speechBubbles) {
    const c = b.target;
    const fade = Math.min(1, (b.life - b.t) * 3);
    ctx.globalAlpha = Math.max(0, fade);
    ctx.font = '25px VT323';
    const width = Math.min(290, Math.max(142, ctx.measureText(b.line).width + 26));
    const height = 42;
    const cx = Math.max(width / 2 + 8, Math.min(W - width / 2 - 8, c.x));
    const cy = c.y - 94 - Math.min(10, b.t * 8);
    ctx.fillStyle = '#e4e0c9'; ctx.strokeStyle = '#09090d'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - width / 2 + 12, cy - height / 2);
    ctx.lineTo(cx + width / 2 - 12, cy - height / 2);
    ctx.quadraticCurveTo(cx + width / 2, cy - height / 2, cx + width / 2, cy - height / 2 + 12);
    ctx.lineTo(cx + width / 2, cy + height / 2 - 12);
    ctx.quadraticCurveTo(cx + width / 2, cy + height / 2, cx + width / 2 - 12, cy + height / 2);
    ctx.lineTo(cx + 9, cy + height / 2);
    ctx.lineTo(cx + 1, cy + height / 2 + 11);
    ctx.lineTo(cx - 5, cy + height / 2);
    ctx.lineTo(cx - width / 2 + 12, cy + height / 2);
    ctx.quadraticCurveTo(cx - width / 2, cy + height / 2, cx - width / 2, cy + height / 2 - 12);
    ctx.lineTo(cx - width / 2, cy - height / 2 + 12);
    ctx.quadraticCurveTo(cx - width / 2, cy - height / 2, cx - width / 2 + 12, cy - height / 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '25px VT323';
    ctx.lineWidth = 2; ctx.strokeStyle = '#111'; ctx.fillStyle = '#1a2020';
    ctx.strokeText(b.line, cx, cy + 1); ctx.fillText(b.line, cx, cy + 1);
  }
  ctx.globalAlpha = 1;
}
function drawPops(dt) {
  const useWorldCamera = mode === 'raid' || mode === 'freeze' || mode === 'receipt';
  if (useWorldCamera) {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);
  }
  for (const p of pops) {
    p.t += dt;
    const k = 1 - (1 - Math.min(1, p.t)) ** 3;
    ctx.globalAlpha = Math.max(0, 1 - p.t / (p.comic ? 0.8 : 1.5));
    if (p.comic) {
      const scale = 0.65 + Math.min(1, p.t * 9) * 0.45;
      ctx.save(); ctx.translate(p.x, p.y - k * 42); ctx.rotate(p.spin || 0); ctx.scale(scale, scale);
      ctx.font = 'bold 34px Silkscreen'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const width = ctx.measureText(p.text).width + 32;
      ctx.fillStyle = '#09090d'; ctx.strokeStyle = '#09090d'; ctx.lineWidth = 10;
      ctx.beginPath();
      const outer = Math.max(68, width * 0.58);
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8; const r = i % 2 ? outer * 0.78 : outer;
        const px = Math.cos(a) * r, py = Math.sin(a) * r * 0.78;
        if (!i) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = '#07070a'; ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color; ctx.fillText(p.text, 0, 0);
      ctx.restore();
    } else text(p.text, p.x, p.y - k * 50, 34, p.color);
  }
  ctx.globalAlpha = 1;
  if (useWorldCamera) ctx.restore();
  pops = pops.filter((p) => p.t < (p.comic ? 0.8 : 1.5));
}
let crtVignetteCanvas = null;
function getCRTVignetteCanvas() {
  if (crtVignetteCanvas) return crtVignetteCanvas;
  crtVignetteCanvas = document.createElement('canvas');
  crtVignetteCanvas.width = W; crtVignetteCanvas.height = H;
  const vignetteCtx = crtVignetteCanvas.getContext('2d');
  const gradient = vignetteCtx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H);
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, 'rgba(0,0,0,0.7)');
  vignetteCtx.fillStyle = gradient;
  vignetteCtx.fillRect(0, 0, W, H);
  return crtVignetteCanvas;
}

// ---------- Premium UI helpers ----------
function hovering(x, y, w, h) {
  return !touchControls && mouse.x > x && mouse.x < x + w && mouse.y > y && mouse.y < y + h;
}
function fmt(value) { return Math.round(value).toLocaleString('en-US'); }
function panel(x, y, w, h, stroke = '#70ec9b', fill = 'rgba(9,14,17,0.96)', lineWidth = 3) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x + 6, y + 7, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.strokeRect(x, y, w, h);
}
function meter(x, y, w, h, frac, color, back = '#1b1f21') {
  ctx.fillStyle = back;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamp01(frac), h);
}
// A colored button with an optional second line. opt: on, color, size, font, sub, subColor
function bigBtn(x, y, w, h, label, fn, opt = {}) {
  const on = opt.on !== false;
  const color = on ? opt.color || '#67f39a' : '#555';
  const hot = on && hovering(x, y, w, h);
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(x + 7, y + 8, w, h);
  const fill = ctx.createLinearGradient(x, y, x, y + h);
  fill.addColorStop(0, on ? (hot ? '#35463f' : '#26322f') : '#272729');
  fill.addColorStop(1, on ? (hot ? '#17231f' : '#101719') : '#18191a');
  ctx.fillStyle = fill;
  ctx.strokeStyle = '#05090b';
  ctx.lineWidth = 8;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = hot ? 4 : 2;
  ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
  if (hot) {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(x + 5, y + 5, w - 10, h - 10);
  }
  const size = opt.size || 32;
  const font = opt.font || 'VT323';
  const labelY = opt.sub ? y + h / 2 - 2 : y + h / 2 + size * 0.32;
  fitText(label, x + w / 2, labelY, size, w - 28, on ? opt.textColor || color : '#777', font);
  if (opt.sub) fitText(opt.sub, x + w / 2, y + h / 2 + 26, 22, w - 28, on ? opt.subColor || '#c9c3ad' : '#666', 'VT323');
  if (on) buttons.push({ x, y, w, h, fn });
}
function leftText(content, x, y, size, maxWidth, color, font = 'VT323') {
  let fitted = size;
  ctx.font = `${fitted}px ${font}`;
  while (fitted > 15 && ctx.measureText(content).width > maxWidth) {
    fitted -= 1;
    ctx.font = `${fitted}px ${font}`;
  }
  text(content, x, y, fitted, color, font, 'left');
}
function wrapText(content, x, y, size, maxWidth, color, font = 'VT323', lineHeight = size * 1.05) {
  ctx.font = `${size}px ${font}`;
  const words = String(content).split(' ');
  let line = '';
  let row = 0;
  for (const word of words) {
    const attempt = line ? `${line} ${word}` : word;
    if (ctx.measureText(attempt).width > maxWidth && line) {
      text(line, x, y + row * lineHeight, size, color, font);
      line = word;
      row++;
    } else line = attempt;
  }
  if (line) text(line, x, y + row * lineHeight, size, color, font);
  return row + 1;
}

// Small hand-inked pictograms so every piece of junk reads at a glance.
function junkIcon(id, cx, cy, s) {
  const u = s / 100;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(u, u);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#08090e';
  ctx.lineWidth = 6;
  const box = (x, y, w, h, fill) => { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h); };
  const poly = (points, fill) => { ctx.beginPath(); points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); };
  const disc = (x, y, r, fill) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); };
  const stroke = (points, color, width = 5) => { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke(); ctx.restore(); };
  if (id === 'nails') {
    box(-24, -22, 48, 56, '#7fb9c4'); box(-28, -36, 56, 14, '#b7772f');
    stroke([[-10, -10], [-6, 24]], '#dfe6e8', 4); stroke([[4, -12], [10, 22]], '#dfe6e8', 4); stroke([[14, -6], [0, 26]], '#dfe6e8', 4);
  } else if (id === 'battery') {
    box(-34, -18, 68, 46, '#2b3a44'); box(-24, -30, 14, 12, '#c33'); box(10, -30, 14, 12, '#888');
    poly([[4, -10], [-10, 8], [0, 8], [-6, 22], [12, 0], [2, 0]], '#ffe14a');
  } else if (id === 'tape') {
    disc(-4, 4, 32, '#aeb4ba'); disc(-4, 4, 14, '#1a1d22'); box(24, -30, 22, 16, '#c9ced3');
  } else if (id === 'gnomehat') {
    poly([[0, -42], [30, 28], [-30, 28]], '#e04a2b'); box(-34, 24, 68, 12, '#f1e6cf');
  } else if (id === 'magnet') {
    ctx.save(); ctx.lineWidth = 26; ctx.strokeStyle = '#08090e'; ctx.beginPath(); ctx.arc(0, -4, 24, Math.PI, 0); ctx.lineTo(24, 26); ctx.moveTo(-24, -4); ctx.lineTo(-24, 26); ctx.stroke();
    ctx.lineWidth = 16; ctx.strokeStyle = '#d8323c'; ctx.beginPath(); ctx.arc(0, -4, 24, Math.PI, 0); ctx.lineTo(24, 14); ctx.moveTo(-24, -4); ctx.lineTo(-24, 14); ctx.stroke(); ctx.restore();
    box(-32, 14, 16, 16, '#e6e6e6'); box(16, 14, 16, 16, '#e6e6e6');
  } else if (id === 'sprinkler') {
    box(-8, -4, 16, 36, '#5c6b70'); box(-22, 26, 44, 10, '#3c474b');
    stroke([[0, -8], [-30, -34]], '#7fdcff', 5); stroke([[0, -8], [0, -40]], '#7fdcff', 5); stroke([[0, -8], [30, -34]], '#7fdcff', 5);
  } else if (id === 'jerky') {
    poly([[-36, -10], [-12, -22], [10, -12], [36, -20], [32, 14], [8, 22], [-14, 12], [-34, 20]], '#7b3f26');
    stroke([[-20, -4], [-8, 4]], '#b3683f', 4); stroke([[8, -2], [22, 6]], '#b3683f', 4);
  } else if (id === 'scope') {
    box(-36, -12, 52, 24, '#3d4a57'); box(16, -18, 20, 36, '#566676'); disc(26, 0, 9, '#8fe8ff');
  } else if (id === 'firecracker') {
    ctx.save(); ctx.rotate(-0.5); box(-12, -22, 24, 54, '#d8323c'); box(-12, -6, 24, 8, '#ffe14a'); ctx.restore();
    stroke([[14, -26], [24, -40]], '#d8c79b', 4); poly([[24, -52], [30, -42], [40, -44], [32, -36], [34, -26], [24, -34], [14, -32], [20, -40]], '#ffb43a');
  } else if (id === 'skates') {
    poly([[-26, -34], [-2, -34], [0, -6], [30, 0], [30, 16], [-26, 16]], '#e9e2cf'); disc(-16, 28, 10, '#ff5d8f'); disc(18, 28, 10, '#ff5d8f');
  } else if (id === 'coupon') {
    box(-38, -22, 76, 44, '#f1e6cf'); ctx.save(); ctx.setLineDash([6, 6]); ctx.strokeStyle = '#9b2f2f'; ctx.lineWidth = 3; ctx.strokeRect(-31, -15, 62, 30); ctx.restore();
    ctx.fillStyle = '#9b2f2f'; ctx.font = 'bold 30px Silkscreen'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('%', 0, 2);
  } else if (id === 'pizza') {
    poly([[-34, -26], [34, -26], [0, 40]], '#f2c14e'); box(-36, -34, 72, 12, '#c98a3a'); disc(-8, -6, 6, '#c33'); disc(10, -10, 6, '#c33'); disc(2, 12, 5, '#c33');
  } else if (id === 'bell') {
    ctx.beginPath(); ctx.arc(0, 4, 32, Math.PI, 0); ctx.closePath(); ctx.fillStyle = '#d9dee2'; ctx.fill(); ctx.stroke(); box(-36, 4, 72, 10, '#8d969c'); disc(0, -30, 6, '#8d969c'); disc(0, 22, 7, '#444');
  } else if (id === 'cone') {
    poly([[-10, -40], [10, -40], [26, 24], [-26, 24]], '#ff7a1a'); box(-36, 24, 72, 12, '#ff7a1a'); stroke([[-18, -6], [18, -6]], '#fff', 8);
  } else if (id === 'dice') {
    ctx.save(); ctx.rotate(0.2); box(-28, -28, 56, 56, '#f5f0e6'); ctx.fillStyle = '#c33'; for (const [px, py] of [[-14, -14], [14, 14], [0, 0], [14, -14], [-14, 14]]) { ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill(); } ctx.restore();
  } else if (id === 'mower') {
    const points = []; for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; const r = i % 2 ? 22 : 40; points.push([Math.cos(a) * r, Math.sin(a) * r]); }
    poly(points, '#c9d2d6'); disc(0, 0, 9, '#444');
  } else if (id === 'airhorn') {
    box(-30, -4, 26, 40, '#d8323c'); poly([[-10, -14], [36, -34], [36, 14], [-10, -2]], '#f1e6cf'); box(-24, -16, 14, 12, '#666');
  } else if (id === 'lighter') {
    box(-16, -4, 32, 42, '#8b95a1'); box(-16, -14, 32, 10, '#586470'); poly([[0, -46], [12, -26], [0, -16], [-12, -26]], '#ffb43a');
  } else if (id === 'thermos') {
    box(-16, -22, 32, 60, '#2f7d5c'); box(-18, -36, 36, 14, '#c9d2d6'); stroke([[-16, 0], [16, 0]], '#d9c56b', 5);
  } else if (id === 'whistle') {
    stroke([[-22, -22], [22, 22]], '#08090e', 20); stroke([[-22, -22], [22, 22]], '#f1e6cf', 10);
    disc(-28, -18, 9, '#f1e6cf'); disc(-18, -28, 9, '#f1e6cf'); disc(28, 18, 9, '#f1e6cf'); disc(18, 28, 9, '#f1e6cf');
  } else if (id === 'piggy') {
    ctx.beginPath(); ctx.ellipse(0, 4, 38, 28, 0, 0, Math.PI * 2); ctx.fillStyle = '#ff9db5'; ctx.fill(); ctx.stroke();
    poly([[-24, -18], [-16, -36], [-6, -20]], '#ff9db5'); box(-8, -22, 20, 5, '#5a2a35'); disc(30, 4, 9, '#ff7f9f'); box(-20, 28, 10, 12, '#ff9db5'); box(10, 28, 10, 12, '#ff9db5');
  } else {
    box(-28, -28, 56, 56, '#666');
  }
  ctx.restore();
}
function junkSummary() {
  const seen = new Map();
  for (const id of items) seen.set(id, (seen.get(id) || 0) + 1);
  return [...seen.entries()].map(([id, n]) => ({ item: ITEMS.find((entry) => entry.id === id), n })).filter((entry) => entry.item);
}
function synergyHint(item) {
  for (const synergy of SYNERGIES) {
    if (synergy.a !== item.id && synergy.b !== item.id) continue;
    const partnerId = synergy.a === item.id ? synergy.b : synergy.a;
    const partner = ITEMS.find((entry) => entry.id === partnerId);
    if (hasSynergy(synergy.id) || !partner) continue;
    if (count(partnerId)) return { ready: true, label: `COMPLETES ${synergy.name}` };
    if (partner.rank <= contentRank()) return { ready: false, label: `Pairs with ${partner.name}` };
  }
  return null;
}

// ---------- Safe house ----------
function drawRecoveryPanel() {
  const x = 1450;
  const w = 420;
  ctx.fillStyle = 'rgba(7,10,12,0.91)'; ctx.fillRect(x - 18, 330, w + 36, 565);
  ctx.strokeStyle = '#78504b'; ctx.lineWidth = 4; ctx.strokeRect(x - 18, 330, w + 36, 565);
  text('BLOCK RECOVERY', x + w / 2, 354, 28, '#ff9b82', 'Silkscreen');
  fitText(`Bail out scarred // hire for ${RECRUIT_COST} // broke? Rookie is free.`, x + w / 2, 378, 18, w - 12, '#d2c5af', 'VT323');
  save.captives.forEach((captive, i) => {
    const y = 386 + i * 60;
    ctx.fillStyle = i === recoverySelection ? 'rgba(93,38,45,0.78)' : 'rgba(28,29,31,0.9)';
    ctx.fillRect(x, y, w, 56);
    ctx.strokeStyle = i === recoverySelection ? '#ff856e' : '#494548'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, 56);
    portrait(captive.ri, x + 5, y + 3, 50);
    fitText(captive.name, x + 162, y + 23, 22, 190, '#eee1c5', 'VT323');
    text(`${captive.role} LV${crewLevel(captive.ri)} // ${captive.injury || 1} scar`, x + 62, y + 43, 18, '#a9a093', 'VT323', 'left');
    buttons.push({ x, y, w: 265, h: 56, fn: () => { recoverySelection = i; } });
    const cost = bailCost(captive);
    btn(x + 278, y + 3, 135, 50, `BAIL ${cost}`, () => bailOut(i), save.scrap >= cost);
  });
  const selected = save.captives[recoverySelection];
  if (!selected) return;
  const lineupY = 392 + save.captives.length * 60 + 20;
  text(`ALLEY LINEUP // FOR ${selected.name.split(' ')[0]}`, x + w / 2, lineupY, 20, '#ffc86a', 'Silkscreen');
  const candidates = recoveryCandidates();
  const rowHeight = save.captives.length >= 4 ? 52 : 64;
  candidates.forEach((candidate, i) => {
    const y = lineupY + 12 + i * (rowHeight + 6);
    const available = candidate.free || save.scrap >= RECRUIT_COST;
    ctx.fillStyle = candidate.free ? 'rgba(52,43,25,0.98)' : 'rgba(20,30,29,0.96)'; ctx.fillRect(x, y, w, rowHeight);
    ctx.strokeStyle = candidate.free ? '#ffc86a' : available ? '#54725f' : '#403e3b'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, rowHeight);
    const hireColor = candidate.free ? '#ffd47b' : available ? '#9f9' : '#777';
    fitText(`${candidate.free ? 'FREE' : `HIRE ${RECRUIT_COST}`} // ${candidate.name}  •  ${candidate.role}`, x + w / 2, y + rowHeight * 0.42, 20, w - 12, hireColor, 'VT323');
    fitText(candidate.trait, x + w / 2, y + rowHeight * 0.82, 18, w - 12, '#c2bca6', 'VT323');
    if (available) buttons.push({ x, y, w, h: rowHeight, fn: () => hireReplacement(i) });
  });
  bigBtn(x, 840, w, 48, 'QUICK FILL // NEW HIRES, LEVELS LOST', quickRecover, { color: '#ffc86a', size: 22 });
}

function drawUpgradeList() {
  const x = 1450, w = 420, rowH = 52;
  UPGRADES.forEach((up, i) => {
    const y = 334 + i * (rowH + 4);
    const level = save.upgrades[up.key] || 0;
    const max = upgradeMax(up);
    const maxed = level >= max;
    const cost = upgradeCost(up, level);
    const afford = !maxed && save.scrap >= cost;
    const hot = afford && hovering(x, y, w, rowH);
    ctx.fillStyle = hot ? 'rgba(34,52,44,0.98)' : 'rgba(12,18,20,0.95)';
    ctx.fillRect(x, y, w, rowH);
    ctx.strokeStyle = maxed ? '#6b6243' : afford ? '#67f39a' : '#3a4447';
    ctx.lineWidth = afford ? 3 : 2;
    ctx.strokeRect(x, y, w, rowH);
    text(up.name, x + 12, y + 22, 25, maxed ? '#e6c572' : afford ? '#b9ffcc' : '#9aa59f', 'VT323', 'left');
    const pipSlots = up.endless ? 0 : up.max;
    for (let pip = 0; pip < pipSlots; pip++) {
      ctx.fillStyle = pip < level ? '#ffd36b' : pip < max ? '#2a3033' : '#191b1c';
      ctx.fillRect(x + 12 + pip * 15, y + 31, 11, 6);
    }
    if (up.endless) text(`x${level}`, x + 12, y + 41, 16, '#ffd36b', 'Silkscreen', 'left');
    const desc = up.levels ? up.levels[Math.min(level, up.levels.length - 1)] : up.desc;
    ctx.font = '19px VT323'; ctx.textAlign = 'left';
    ctx.fillStyle = '#8fa096';
    ctx.fillText(BUILD.demo && maxed && level < up.max ? 'More levels in the full game' : maxed ? 'Fully kitted out' : desc, x + 12 + (up.endless ? 52 : up.max * 15 + 8), y + 40);
    const label = maxed ? 'MAX' : fmt(cost);
    ctx.fillStyle = maxed ? '#3b3524' : afford ? '#1d4a31' : '#22272a';
    ctx.fillRect(x + w - 96, y + 7, 86, rowH - 14);
    ctx.strokeStyle = maxed ? '#8a7b4a' : afford ? '#8dffb0' : '#4a5357'; ctx.lineWidth = 2;
    ctx.strokeRect(x + w - 96, y + 7, 86, rowH - 14);
    fitText(label, x + w - 53, y + 34, 26, 78, maxed ? '#e6c572' : afford ? '#d8ffe2' : '#7d8a86', 'VT323');
    if (afford) buttons.push({ x, y, w, h: rowH, fn: () => buyUpgrade(up) });
  });
}

function drawContractList() {
  const x = 1450, w = 420;
  save.contracts.forEach((contract, i) => {
    const y = 336 + i * 168;
    const done = contract.progress >= contract.target;
    panel(x, y, w, 152, done ? '#ffd36b' : '#4e6a5a', 'rgba(12,18,20,0.95)', 2);
    text(`JOB ${i + 1}${contract.tier ? `  //  TIER ${contract.tier + 1}` : ''}`, x + 14, y + 26, 16, '#8fa096', 'Silkscreen', 'left');
    fitText(contractText(contract), x + w / 2, y + 62, 30, w - 28, done ? '#ffe9a6' : '#e8e2cc', 'VT323');
    meter(x + 14, y + 78, w - 28, 14, contract.progress / contract.target, done ? '#ffd36b' : '#67f39a');
    const tpl = CONTRACTS.find((item) => item.id === contract.id);
    const shown = Number.isInteger(contract.progress) ? contract.progress : contract.progress.toFixed(1);
    text(`${shown} / ${fmt(contract.target)}${tpl && tpl.mode === 'best' ? '  (one night)' : ''}`, x + 14, y + 116, 21, '#a9b5ac', 'VT323', 'left');
    const reward = contractReward(contract);
    text(`+${reward.scrap} scrap  +${reward.rep} rep`, x + w - 14, y + 116, 21, '#ffd36b', 'VT323', 'right');
    text(done ? 'DONE // PAYS WHEN THE NIGHT ENDS' : '', x + w / 2, y + 140, 15, '#ffd36b', 'Silkscreen');
  });
  text('Finished jobs pay out with the night report.', x + w / 2, 866, 20, '#7f8d86', 'VT323');
}

function drawRecordList() {
  const x = 1450, w = 420;
  panel(x, 336, w, 552, '#4e6a5a', 'rgba(12,18,20,0.95)', 2);
  const seen = ITEMS.filter((item) => save.seenItems[item.id]).length;
  const rows = [
    ['BEST NIGHT', fmt(save.stats.bestNight)],
    ['DEEPEST NIGHT', `${save.stats.bestDepth} blocks`],
    ['HEAT UNLOCKED', BUILD.demo ? 'full game' : `${save.heatMax}`],
    ['NEIGHBORS EVICTED', fmt(save.stats.kills)],
    ['GNOMES DROPPED', fmt(save.stats.bossKills)],
    ['NIGHTS OUT', fmt(save.stats.nights)],
    ['JOBS DONE', fmt(save.stats.contractsDone)],
    ['JUNK FOUND', `${seen} / ${ITEMS.length}`],
  ];
  rows.forEach(([label, value], i) => {
    text(label, x + 16, 366 + i * 26, 16, '#8fa096', 'Silkscreen', 'left');
    text(value, x + w - 16, 368 + i * 26, 25, '#e8e2cc', 'VT323', 'right');
  });
  const earned = STAMPS.filter((stampInfo) => save.stamps[stampInfo.id]).length;
  text(`STAMP CARD  ${earned} / ${STAMPS.length}`, x + w / 2, 596, 20, '#ffd36b', 'Silkscreen');
  let hint = null;
  STAMPS.forEach((stampInfo, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const sx = x + 14 + col * 200, sy = 612 + row * 30;
    const has = !!save.stamps[stampInfo.id];
    ctx.fillStyle = has ? 'rgba(86,67,22,0.9)' : 'rgba(24,28,30,0.9)';
    ctx.fillRect(sx, sy, 192, 26);
    ctx.strokeStyle = has ? '#ffd36b' : '#394145'; ctx.lineWidth = 1.5; ctx.strokeRect(sx, sy, 192, 26);
    fitText(stampInfo.name, sx + 96, sy + 19, 14, 180, has ? '#ffe9a6' : '#6f7b78', 'Silkscreen');
    if (mouse.x > sx && mouse.x < sx + 192 && mouse.y > sy && mouse.y < sy + 26) hint = stampInfo;
    buttons.push({ x: sx, y: sy, w: 192, h: 26, fn: () => { pop(x + w / 2, 900, stampInfo.desc, '#ffe9a6'); } });
  });
  text(hint ? hint.desc : 'Point at a stamp to see how to earn it.', x + w / 2, 874, 20, hint ? '#ffe9a6' : '#7f8d86', 'VT323');
}

function drawHub(t) {
  drawGround(t);
  ctx.fillStyle = 'rgba(5,7,12,0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.shadowColor = '#66ff85'; ctx.shadowBlur = 26;
  text('BLOCK SCRAP', W / 2, 128, 108, '#6f6', 'Silkscreen');
  ctx.restore();
  text(BUILD.demo ? 'FREE DEMO' : 'PREMIUM EDITION', W / 2, 166, 22, BUILD.demo ? '#8feaff' : '#ffd36b', 'Silkscreen');
  text(`SCRAP ${fmt(save.scrap)}`, 80, 120, 64, '#b8ff7d', 'VT323', 'left');
  text(`BEST NIGHT ${fmt(save.stats.bestNight)}   NIGHTS ${fmt(save.stats.nights)}`, 82, 158, 26, '#8fa096', 'VT323', 'left');
  // Block Rep: the long road. Always shows what the next rank hands over.
  const rank = rankNumber();
  const here = RANKS[rank - 1];
  const next = RANKS[rank];
  panel(390, 196, 1030, 64, 'rgba(127,244,158,0.5)', 'rgba(4,9,13,0.9)', 2);
  text(`RANK ${rank}`, 410, 226, 20, '#ffd36b', 'Silkscreen', 'left');
  ctx.font = '26px VT323'; ctx.textAlign = 'left'; ctx.fillStyle = '#e8e2cc';
  ctx.fillText(here.title, 410, 250);
  if (next) {
    meter(700, 216, 360, 16, (save.rep - here.rep) / (next.rep - here.rep), '#ffd36b');
    text(`${fmt(save.rep)} / ${fmt(next.rep)} REP`, 880, 252, 20, '#a9b5ac', 'VT323');
    const unlocks = BUILD.demo && rank + 1 > 2 ? [] : unlocksAtRank(rank + 1);
    const nextLine = BUILD.demo && rank + 1 > 2 ? 'Higher ranks unlock junk in the full game' : unlocks.length ? `NEXT: ${unlocks.join(', ')}` : `NEXT: ${next.title}`;
    ctx.font = '22px VT323';
    let shown = nextLine;
    while (ctx.measureText(shown).width > 320 && shown.length > 8) shown = `${shown.slice(0, -2).trimEnd()}…`;
    text(shown, 1405, 236, 22, '#b9ffcc', 'VT323', 'right');
  } else {
    meter(700, 216, 360, 16, 1, '#ffd36b');
    text(`${fmt(save.rep)} REP // TOP OF THE BLOCK`, 880, 252, 20, '#ffe9a6', 'VT323');
  }
  // safe house
  const hx = 560;
  const hy = 280;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(hx - 14, hy + 130, 830, 370);
  ctx.fillStyle = '#201e20';
  ctx.fillRect(hx, hy + 120, 800, 360);
  ctx.strokeStyle = '#08090c'; ctx.lineWidth = 8; ctx.strokeRect(hx, hy + 120, 800, 360);
  ctx.strokeStyle = 'rgba(145,126,98,0.22)'; ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(hx + 18 + i * 68, hy + 130); ctx.lineTo(hx + 18 + i * 68, hy + 468); ctx.stroke(); }
  ctx.fillStyle = '#411e25';
  ctx.fillRect(hx + 28, hy + 160, 744, 25);
  ctx.fillStyle = 'rgba(244,61,116,0.09)'; ctx.fillRect(hx + 30, hy + 185, 740, 2);
  ctx.fillStyle = '#3a1f1a';
  ctx.beginPath();
  ctx.moveTo(hx - 40, hy + 130);
  ctx.lineTo(hx + 400, hy);
  ctx.lineTo(hx + 840, hy + 130);
  ctx.fill();
  const u = save.upgrades;
  ctx.fillStyle = u.door ? '#667' : '#4a3020';
  ctx.fillRect(hx + 350, hy + 300, 100, 180);
  if (u.door) {
    ctx.fillStyle = '#aab';
    for (let i = 0; i < Math.min(4, u.door); i++) ctx.fillRect(hx + 350, hy + 315 + i * 42, 100, 8);
  }
  if (u.bench) {
    ctx.fillStyle = '#7a5530';
    ctx.fillRect(hx + 60, hy + 400, 200, 30);
    ctx.fillRect(hx + 70, hy + 430, 15, 50);
    ctx.fillRect(hx + 235, hy + 430, 15, 50);
  }
  if (u.gym) {
    ctx.fillStyle = '#2b2d33'; ctx.fillRect(hx + 290, hy + 440, 44, 10);
    ctx.fillStyle = '#555b66'; ctx.fillRect(hx + 282, hy + 430, 12, 30); ctx.fillRect(hx + 330, hy + 430, 12, 30);
  }
  if (u.lockbox) {
    ctx.fillStyle = '#39424a'; ctx.fillRect(hx + 690, hy + 410, 70, 60);
    ctx.strokeStyle = '#0b0d10'; ctx.lineWidth = 4; ctx.strokeRect(hx + 690, hy + 410, 70, 60);
    ctx.fillStyle = '#ffd36b'; ctx.beginPath(); ctx.arc(hx + 725, hy + 440, 9, 0, 6.28); ctx.fill();
  }
  if (u.goldgnome) {
    // Golden gnomes on the roof: the endless flex.
    const gx = hx + 214, gy = hy + 44;
    ctx.fillStyle = '#e9c456'; ctx.strokeStyle = '#08090e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(gx - 14, gy + 26); ctx.lineTo(gx + 14, gy + 26); ctx.lineTo(gx + 10, gy); ctx.lineTo(gx - 10, gy); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.moveTo(gx - 13, gy); ctx.lineTo(gx, gy - 34); ctx.lineTo(gx + 13, gy); ctx.closePath(); ctx.fill(); ctx.stroke();
    text(`x${u.goldgnome}`, gx + 44, gy + 18, 18, '#ffe08a', 'Silkscreen');
  }
  if (u.antenna) {
    ctx.strokeStyle = '#aaa';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(hx + 600, hy + 70);
    ctx.lineTo(hx + 600, hy - 14);
    ctx.stroke();
    ctx.fillStyle = Math.sin(t * 4) > 0 ? '#f33' : '#400';
    ctx.beginPath();
    ctx.arc(hx + 600, hy - 18, 10, 0, 6.28);
    ctx.fill();
  }
  if (u.coffee) {
    ctx.fillStyle = '#333';
    ctx.fillRect(hx + 560, hy + 380, 60, 70);
    ctx.fillStyle = 'rgba(220,220,220,0.4)';
    ctx.fillRect(hx + 580 + Math.sin(t * 3) * 6, hy + 340, 8, 30);
  }
  const windowLit = Math.sin(t * 7) > -0.8 ? '#fc6' : '#542';
  for (const wx of [hx + 100, hx + 580]) {
    const glow = ctx.createRadialGradient(wx + 60, hy + 245, 5, wx + 60, hy + 245, 150);
    glow.addColorStop(0, 'rgba(255,160,67,0.18)'); glow.addColorStop(1, 'rgba(255,130,45,0)');
    ctx.fillStyle = glow; ctx.fillRect(wx - 90, hy + 95, 300, 300);
    ctx.fillStyle = '#080a0d'; ctx.fillRect(wx - 8, hy + 192, 136, 106);
    ctx.fillStyle = windowLit; ctx.fillRect(wx, hy + 200, 120, 90);
    ctx.fillStyle = '#21191b'; ctx.fillRect(wx + 56, hy + 200, 8, 90); ctx.fillRect(wx, hy + 242, 120, 7);
  }
  // Scratched record plaque bolted to the safe-house wall.
  const plaqueX = hx + 282, plaqueY = hy + 198;
  ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.strokeStyle = '#090b0f'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(plaqueX + 8, plaqueY); ctx.lineTo(plaqueX + 228, plaqueY + 4); ctx.lineTo(plaqueX + 236, plaqueY + 74); ctx.lineTo(plaqueX + 4, plaqueY + 70); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#bd9954'; ctx.lineWidth = 2; ctx.strokeRect(plaqueX + 10, plaqueY + 7, 216, 58);
  text('BLOCK RECORD', plaqueX + 118, plaqueY + 23, 16, '#e6c572', 'Silkscreen');
  fitText(`BEST NIGHT ${fmt(save.stats.bestNight)}`, plaqueX + 118, plaqueY + 42, 15, 204, '#b8f0a3', 'Silkscreen');
  fitText(`DEEPEST ${save.stats.bestDepth} BLOCKS`, plaqueX + 118, plaqueY + 60, 15, 204, '#b8f0a3', 'Silkscreen');
  // Crew portraits, levels and generated neighborhood credentials.
  for (let i = 0; i < 4; i++) {
    const ri = save.order[i] ?? i;
    const r = ROLES[ri];
    const py = 280 + i * 165;
    portrait(ri, 80, py, 140);
    const xp = save.crewXp[ri] || 0;
    const level = levelFromXp(xp);
    leftText(r.name, 240, py + 36, 26, 310, '#9f9', 'VT323');
    text(`${r.role}  LV ${level}`, 240, py + 68, 20, '#ffd36b', 'Silkscreen', 'left');
    if (level < 10) meter(240, py + 80, 300, 10, (xp - xpForLevel(level)) / (xpForLevel(level + 1) - xpForLevel(level)), '#ffd36b');
    else meter(240, py + 80, 300, 10, 1, '#ff9df0');
    ctx.font = '20px VT323'; ctx.textAlign = 'left'; ctx.fillStyle = '#7a7';
    let quirk = r.quirk;
    while (ctx.measureText(quirk).width > 300 && quirk.length > 6) quirk = `${quirk.slice(0, -2)}…`;
    ctx.fillText(quirk, 240, py + 114);
    const scars = save.injuries[ri] || 0;
    if (scars) text(`${scars} SCAR${scars > 1 ? 'S' : ''}  -${scars * 8}% HP`, 240, py + 138, 14, '#ff8a80', 'Silkscreen', 'left');
    if (save.captives.some((captive) => captive.ri === ri)) text('CAPTURED', 150, py + 133, 24, '#ff7066', 'Silkscreen');
  }
  // Right-hand panel tabs.
  const tabs = [];
  if (save.captives.length) tabs.push(['crew', `RESCUE ${save.captives.length}`]);
  tabs.push(['upgrades', 'SHOP'], ['contracts', 'JOBS'], ['records', 'RECORDS']);
  if (!tabs.some(([id]) => id === hubTab)) hubTab = tabs[0][0];
  const readyJobs = save.contracts.filter((contract) => contract.progress >= contract.target).length;
  const tabW = (420 - (tabs.length - 1) * 8) / tabs.length;
  tabs.forEach(([id, label], i) => {
    const tx = 1450 + i * (tabW + 8);
    const active = hubTab === id;
    ctx.fillStyle = active ? '#1d4a31' : hovering(tx, 280, tabW, 44) ? '#1c2a26' : '#11181a';
    ctx.fillRect(tx, 280, tabW, 44);
    ctx.strokeStyle = active ? '#8dffb0' : id === 'crew' ? '#ff856e' : '#3f4d4a'; ctx.lineWidth = 2;
    ctx.strokeRect(tx, 280, tabW, 44);
    fitText(id === 'contracts' && readyJobs ? `JOBS ✓${readyJobs}` : label, tx + tabW / 2, 309, 17, tabW - 10, active ? '#d8ffe2' : id === 'crew' ? '#ff9b82' : '#8fa096', 'Silkscreen');
    buttons.push({ x: tx, y: 280, w: tabW, h: 44, fn: () => { hubTab = id; } });
  });
  if (hubTab === 'crew') drawRecoveryPanel();
  else if (hubTab === 'contracts') drawContractList();
  else if (hubTab === 'records') drawRecordList();
  else drawUpgradeList();
  // Heat dial: opt-in difficulty with a bigger payout.
  if (BUILD.demo) {
    text('HEAT LEVELS, DAILY NIGHT AND ENDLESS NIGHTS ARE IN THE FULL GAME', 960, 806, 15, '#8feaff', 'Silkscreen');
  } else if (save.heatMax > 0) {
    bigBtn(668, 782, 52, 44, '-', () => changeHeat(-1), { on: save.heat > 0, color: '#ff8fd0', size: 38 });
    bigBtn(1200, 782, 52, 44, '+', () => changeHeat(1), { on: save.heat < save.heatMax, color: '#ff8fd0', size: 38 });
    text(`HEAT ${save.heat}`, 960, 804, 24, '#ff8fd0', 'Silkscreen');
    text(save.heat ? `+${save.heat * 20}% scrap  //  meaner neighbors` : 'No heat. Turn it up for more scrap.', 960, 828, 22, '#d9b6cd', 'VT323');
  } else {
    text('Every 3rd block of a night is a LOCKDOWN. Drop its gnome to unlock HEAT.', 960, 812, 23, '#a58f9f', 'VT323');
  }
  if (save.captives.length) text('Resolve every capture before the next night.', 960, 846, 22, '#ff947d', 'VT323');
  const blocked = save.captives.length > 0;
  bigBtn(590, 858, 500, 104, blocked ? 'RESCUE REQUIRED' : 'START THE NIGHT', () => goPrep(false), { on: !blocked, size: 50, sub: blocked ? '' : 'one more block. what could go wrong.' });
  if (BUILD.demo) {
    bigBtn(1110, 858, 230, 104, 'FULL GAME', openStore, { on: !!BUILD.storeUrl, color: '#8feaff', size: 32, sub: BUILD.storeUrl ? 'endless nights' : 'coming soon' });
  } else {
    const today = dayKey();
    const playedToday = save.daily.date === today && save.daily.attempts > 0;
    const claimed = save.daily.lastClaim === today;
    const liveStreak = claimed || save.daily.lastClaim === previousDayKey() ? save.daily.streak : 0;
    bigBtn(1110, 858, 230, 104, 'DAILY NIGHT', () => goPrep(true), { on: !blocked, color: claimed ? '#8fa096' : '#ffd36b', size: 32, sub: playedToday ? `best ${fmt(save.daily.best)} // streak ${liveStreak}` : liveStreak ? `streak ${liveStreak} // bonus waiting` : 'bonus scrap today' });
  }
  fitText(`TIP // ${hubTip}`, 960, 1002, 24, 900, '#8fa096', 'VT323');
}
function openStore() {
  if (BUILD.storeUrl) window.open(BUILD.storeUrl, '_blank', 'noopener');
}

function drawStartOverlay() {
  buttons.length = 0;
  ctx.fillStyle = 'rgba(2,4,8,0.8)';
  ctx.fillRect(0, 0, W, H);
  const x = 410, y = 180, w = 1100, h = 720;
  panel(x, y, w, h, '#70ec9b', 'rgba(9,14,17,0.97)', 4);
  ctx.strokeStyle = 'rgba(112,236,155,0.25)'; ctx.lineWidth = 1; ctx.strokeRect(x + 12, y + 12, w - 24, h - 24);
  ctx.save(); ctx.shadowColor = '#66ff85'; ctx.shadowBlur = 26;
  text('BLOCK SCRAP', W / 2, y + 150, 112, '#82ff91', 'Silkscreen');
  ctx.restore();
  ctx.save(); ctx.translate(W / 2, y + 206); ctx.rotate(-0.018);
  ctx.fillStyle = BUILD.demo ? '#123c49' : '#5a4513'; ctx.strokeStyle = BUILD.demo ? '#8feaff' : '#ffd36b'; ctx.lineWidth = 3;
  ctx.fillRect(-190, -24, 380, 48); ctx.strokeRect(-190, -24, 380, 48);
  ctx.restore();
  text(BUILD.demo ? 'FREE DEMO' : 'PREMIUM EDITION', W / 2, y + 216, 28, BUILD.demo ? '#c9f5ff' : '#ffe9a6', 'Silkscreen');
  text('ONE MORE BLOCK. WHAT COULD GO WRONG.', W / 2, y + 290, 26, '#c9b990', 'Silkscreen');
  const lines = [
    'Loot the block before the van leaves. Your crew fights on its own.',
    'Every block you stay out pays more. Wipe out and the haul is gone.',
    'Stack junk into a ridiculous build. Cash out. Do it again tomorrow night.',
  ];
  lines.forEach((line, i) => text(line, W / 2, y + 350 + i * 40, 31, i === 1 ? '#ffe9a6' : '#f1e6cf', 'VT323'));
  const controls = touchControls
    ? 'TAP: MOVE / INTERACT     DASH BUTTON: REPOSITION'
    : 'WASD / CLICK: MOVE     SPACE / RIGHT CLICK: DASH     F: FULLSCREEN     P / ESC: PAUSE';
  fitText(controls, W / 2, y + 490, 25, w - 80, '#a9e6b5', 'VT323');
  const pulse = 0.5 + Math.sin(performance.now() / 260) * 0.5;
  bigBtn(W / 2 - 280, y + 520, 560, 100, save.tutorialDone ? 'ENTER SAFE HOUSE' : 'START THE FIRST NIGHT', dismissStart, { size: 48, color: `rgb(${Math.round(103 + pulse * 80)},243,${Math.round(154 + pulse * 60)})` });
  bigBtn(W / 2 - 120, y + 634, 240, 40, muted ? 'AUDIO OFF' : 'AUDIO ON', toggleMute, { size: 24 });
  text('A Slick Jacket game — Weird by Design. Made by Slick Jacket with AI.', W / 2, y + h - 16, 22, '#7f8d86', 'VT323');
  text(`v${VERSION}`, x + w - 20, y + 34, 20, '#55615c', 'VT323', 'right');
}

function drawPauseOverlay() {
  buttons.length = 0;
  ctx.fillStyle = 'rgba(2,4,8,0.8)';
  ctx.fillRect(0, 0, W, H);
  const x = 560, y = 170, w = 800, h = 730;
  panel(x, y, w, h, '#75eaff', 'rgba(9,14,17,0.98)', 4);
  text('PAUSED', W / 2, y + 86, 60, '#8feaff', 'Silkscreen');
  text('The block can wait. It will not.', W / 2, y + 128, 28, '#ddd1b8', 'VT323');
  bigBtn(W / 2 - 200, y + 150, 400, 76, 'RESUME', () => { paused = false; settingsOpen = false; resetArmed = 0; }, { size: 44 });
  const rowX = x + 70, rowW = w - 140;
  const volumeRow = (label, key, ry) => {
    text(label, rowX, ry + 30, 20, '#d7e0c4', 'Silkscreen', 'left');
    bigBtn(rowX + 250, ry, 52, 44, '-', () => { save.settings[key] = Math.max(0, Math.round((save.settings[key] - 0.2) * 10) / 10); applyVolumes(); persist(); }, { size: 36, color: '#8feaff' });
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = save.settings[key] > i * 0.2 + 0.01 ? '#8feaff' : '#22292c';
      ctx.fillRect(rowX + 318 + i * 46, ry + 8, 38, 28);
    }
    bigBtn(rowX + 560, ry, 52, 44, '+', () => { save.settings[key] = Math.min(1, Math.round((save.settings[key] + 0.2) * 10) / 10); applyVolumes(); persist(); play('ui'); }, { size: 36, color: '#8feaff' });
  };
  const toggleRow = (label, key, ry) => {
    text(label, rowX, ry + 30, 20, '#d7e0c4', 'Silkscreen', 'left');
    bigBtn(rowX + 440, ry, 172, 44, save.settings[key] ? 'ON' : 'OFF', () => { save.settings[key] = !save.settings[key]; persist(); }, { size: 30, color: save.settings[key] ? '#67f39a' : '#f27472' });
  };
  volumeRow('MUSIC', 'music', y + 256);
  volumeRow('SOUND FX', 'sfx', y + 312);
  toggleRow('SCREEN SHAKE', 'shake', y + 368);
  toggleRow('CRT FILTER', 'crt', y + 424);
  text('AUDIO', rowX, y + 510, 20, '#d7e0c4', 'Silkscreen', 'left');
  bigBtn(rowX + 440, y + 480, 172, 44, muted ? 'MUTED' : 'ON', toggleMute, { size: 30, color: muted ? '#f27472' : '#67f39a' });
  bigBtn(rowX, y + 550, rowW / 2 - 10, 54, 'FULLSCREEN [F]', toggleFullscreen, { size: 28, color: '#d4bd83' });
  if (mode === 'raid') {
    bigBtn(rowX + rowW / 2 + 10, y + 550, rowW / 2 - 10, 54, resetArmed === 2 ? 'SURE? LOSE THE HAUL' : 'ABANDON NIGHT', () => {
      if (resetArmed !== 2) { resetArmed = 2; return; }
      resetArmed = 0; paused = false; endBlock(false);
    }, { size: 26, color: '#f27472' });
  } else {
    bigBtn(rowX + rowW / 2 + 10, y + 550, rowW / 2 - 10, 54, resetArmed === 1 ? 'SURE? ERASE EVERYTHING' : 'RESET SAVE', () => {
      if (resetArmed !== 1) { resetArmed = 1; return; }
      resetSave();
    }, { size: 26, color: '#f27472' });
  }
  const pauseHelp = touchControls ? 'TAP TO MOVE   •   DASH / PAUSE BUTTONS' : 'WASD / CLICK MOVE   •   SPACE / RMB DASH   •   1-4 PICK JUNK   •   M MUTE';
  fitText(pauseHelp, W / 2, y + 650, 19, w - 60, '#aaa99a', 'Silkscreen');
  if (BUILD.demo && BUILD.storeUrl) bigBtn(W / 2 - 200, y + 676, 400, 56, 'GET THE FULL GAME', openStore, { size: 30, color: '#8feaff' });
  text(`BLOCK SCRAP ${BUILD.demo ? 'DEMO' : 'PREMIUM'} v${VERSION}  //  Slick Jacket`, W / 2, y + h - 18, 20, '#55615c', 'VT323');
}

function drawPrep() {
  drawGround(performance.now() / 1000);
  ctx.fillStyle = 'rgba(5,7,12,0.74)';
  ctx.fillRect(0, 0, W, H);
  bigBtn(40, 36, 190, 56, '< SAFE HOUSE', () => { mode = 'hub'; items = []; }, { size: 26, color: '#d4bd83' });
  text(prepDaily ? 'DAILY NIGHT' : 'PREP', W / 2, 108, 76, prepDaily ? '#ffd36b' : '#6f6', 'Silkscreen');
  text(prepDaily ? `${dayKey()}  //  same junk for everyone  //  Heat off` : 'Front row eats hits. Click two slots to swap.', W / 2, 162, 32, '#cfe8d2');
  for (let s = 0; s < 4; s++) {
    const x = 300 + (s % 2) * 240;
    const y = 250 + Math.floor(s / 2) * 280;
    const ri = save.order[s];
    portrait(ri, x, y, 200);
    if (swapSel === s) {
      ctx.strokeStyle = '#ff4';
      ctx.lineWidth = 6;
      ctx.strokeRect(x - 4, y - 4, 208, 208);
    }
    text(`${ROLES[ri].role}  LV ${crewLevel(ri)}`, x + 100, y + 230, 20, '#ffd36b', 'Silkscreen');
    fitText(ROLES[ri].name, x + 100, y + 256, 22, 230, '#9f9', 'VT323');
    buttons.push({ x, y, w: 200, h: 200, fn: () => {
      if (swapSel < 0) swapSel = s;
      else {
        [save.order[swapSel], save.order[s]] = [save.order[s], save.order[swapSel]];
        swapSel = -1;
        persist();
      }
    } });
  }
  text('FRONT', 210, 360, 26, '#f84', 'Silkscreen');
  text('BACK', 210, 640, 26, '#8cf', 'Silkscreen');
  const picks = startPickCount();
  const cardX = 1000, cardW = 640;
  if (prepDaily) {
    text("TODAY'S JUNK", cardX + cardW / 2, 262, 26, '#ffd36b', 'Silkscreen');
    junkSummary().forEach((entry, i) => {
      const y = 290 + i * 118;
      panel(cardX, y, cardW, 100, '#ffd36b', 'rgba(20,18,10,0.95)', 2);
      junkIcon(entry.item.id, cardX + 56, y + 50, 74);
      text(`${entry.item.name}${entry.n > 1 ? `  x${entry.n}` : ''}`, cardX + 112, y + 44, 34, '#ffe9a6', 'VT323', 'left');
      text(entry.item.desc, cardX + 112, y + 76, 25, '#c9c3ad', 'VT323', 'left');
    });
    const claimed = save.daily.lastClaim === dayKey();
    text(claimed ? `Today's best: ${fmt(save.daily.best)} scrap. Beat it.` : 'First cash-out today pays a streak bonus.', cardX + cardW / 2, 700, 26, '#cfe8d2', 'VT323');
  } else if (items.length < picks) {
    text(`PICK STARTING JUNK  ${items.length} / ${picks}`, cardX + cardW / 2, 262, 24, '#cfe8d2', 'Silkscreen');
    itemChoices.forEach((it, i) => {
      const y = 290 + i * 118;
      const hot = hovering(cardX, y, cardW, 100);
      panel(cardX, y, cardW, 100, hot ? '#b9ffcc' : '#67f39a', hot ? 'rgba(28,44,36,0.97)' : 'rgba(12,18,20,0.95)', hot ? 4 : 2);
      junkIcon(it.id, cardX + 56, y + 50, 74);
      text(it.name, cardX + 112, y + 44, 34, '#d8ffe2', 'VT323', 'left');
      text(it.desc, cardX + 112, y + 76, 25, '#a9b5ac', 'VT323', 'left');
      const hint = synergyHint(it);
      if (hint) text(hint.label, cardX + cardW - 16, y + 30, 14, hint.ready ? '#ff9df0' : '#8d7f95', 'Silkscreen', 'right');
      buttons.push({ x: cardX, y, w: cardW, h: 100, fn: () => { items.push(it.id); rollChoices(); } });
    });
    text('You will draft more junk mid-raid. Junk stacks.', cardX + cardW / 2, 790, 24, '#8fa096', 'VT323');
  } else {
    text('LOADOUT LOCKED', cardX + cardW / 2, 262, 24, '#cfe8d2', 'Silkscreen');
    junkSummary().forEach((entry, i) => {
      const y = 290 + i * 118;
      panel(cardX, y, cardW, 100, '#4e6a5a', 'rgba(12,18,20,0.95)', 2);
      junkIcon(entry.item.id, cardX + 56, y + 50, 74);
      text(`${entry.item.name}${entry.n > 1 ? `  x${entry.n}` : ''}`, cardX + 112, y + 44, 34, '#d8ffe2', 'VT323', 'left');
      text(entry.item.desc, cardX + 112, y + 76, 25, '#a9b5ac', 'VT323', 'left');
    });
    text('Probably fine.', cardX + cardW / 2, 700, 26, '#8fa096', 'VT323');
  }
  const heat = prepDaily ? 0 : save.heat;
  text(`TONIGHT // HEAT ${heat}${heat ? `  (+${heat * 20}% scrap)` : ''}  //  every block out: +50% scrap`, W / 2, 872, 18, '#ff8fd0', 'Silkscreen');
  const ready = prepDaily || items.length >= picks;
  bigBtn(W / 2 - 240, 904, 480, 104, ready ? 'HIT THE BLOCK' : 'GO ANYWAY', () => startNight(prepDaily), { size: 50, color: ready ? '#67f39a' : '#d4bd83' });
}

// ---------- Mid-raid junk draft ----------
function drawDraft(frameDt) {
  buttons.length = 0;
  draft.t += frameDt;
  const enter = clamp01(draft.t / 0.28);
  ctx.fillStyle = `rgba(2,4,8,${0.72 * enter})`;
  ctx.fillRect(0, 0, W, H);
  const crate = draft.reason === 'crate';
  ctx.save(); ctx.shadowColor = crate ? '#ffd36b' : '#66ff85'; ctx.shadowBlur = 24;
  text(crate ? 'JUNK CRATE' : 'SCRAP SURGE', W / 2, 170, 84, crate ? '#ffe08a' : '#82ff91', 'Silkscreen');
  ctx.restore();
  text('Pick one. It stacks. The block is frozen.', W / 2, 222, 32, '#f1e6cf', 'VT323');
  const n = draft.choices.length;
  const cardW = 370, cardH = 460, gap = 30;
  const left = W / 2 - (n * cardW + (n - 1) * gap) / 2;
  draft.choices.forEach((item, i) => {
    const slide = (1 - clamp01((draft.t - i * 0.05) / 0.3)) ** 2 * 120;
    const x = left + i * (cardW + gap);
    const y = 270 + slide;
    const hot = hovering(x, y, cardW, cardH);
    const rare = item.rarity === 'rare';
    const owned = count(item.id);
    const hint = synergyHint(item);
    const edge = hint && hint.ready ? '#ff9df0' : rare ? '#ffd36b' : '#67f39a';
    panel(x, y - (hot ? 8 : 0), cardW, cardH, edge, hot ? 'rgba(30,44,38,0.98)' : 'rgba(12,18,20,0.97)', hot ? 5 : 3);
    const cy = y - (hot ? 8 : 0);
    text(rare ? 'RARE FIND' : owned ? 'STACK IT' : 'NEW JUNK', x + cardW / 2, cy + 40, 18, rare ? '#ffd36b' : owned ? '#b9ffcc' : '#8fa096', 'Silkscreen');
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.beginPath(); ctx.arc(x + cardW / 2, cy + 150, 86, 0, Math.PI * 2); ctx.fill();
    junkIcon(item.id, x + cardW / 2, cy + 150 + Math.sin(draft.t * 3 + i) * 5, 150);
    fitText(item.name, x + cardW / 2, cy + 286, 46, cardW - 30, '#f6f1dc', 'VT323');
    fitText(item.desc, x + cardW / 2, cy + 330, 32, cardW - 30, '#b9ffcc', 'VT323');
    text(owned ? `YOU CARRY ${owned}` : 'FIRST ONE', x + cardW / 2, cy + 372, 16, '#8fa096', 'Silkscreen');
    if (hint) fitText(hint.label, x + cardW / 2, cy + 406, 17, cardW - 24, hint.ready ? '#ff9df0' : '#9d8aa6', 'Silkscreen');
    if (!touchControls) text(`[${i + 1}]`, x + cardW / 2, cy + cardH - 18, 26, '#ffd36b', 'Silkscreen');
    if (draft.t > 0.25) buttons.push({ x, y: cy, w: cardW, h: cardH, fn: () => pickDraft(i) });
  });
  if (night && night.rerolls > 0) bigBtn(W / 2 - 170, 780, 340, 62, `REROLL (${night.rerolls})${touchControls ? '' : ' [R]'}`, rerollDraft, { size: 30, color: '#8feaff' });
}

// ---------- Between blocks: the van ----------
function drawCrewStrip(y) {
  const w = 300, gap = 16;
  const left = W / 2 - (crew.length * w + (crew.length - 1) * gap) / 2;
  crew.forEach((c, i) => {
    const x = left + i * (w + gap);
    ctx.fillStyle = 'rgba(11,17,18,0.96)'; ctx.fillRect(x, y, w, 54);
    ctx.strokeStyle = c.down ? '#ff7373' : '#596352'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, 54);
    fitText(c.r.name.split(' ')[0] + `  LV${c.lvl}`, x + w / 2, y + 22, 22, w - 16, c.down ? '#ff9a8e' : '#d6d0bb', 'VT323');
    meter(x + 12, y + 32, w - 24, 10, c.down ? 0 : c.hp / c.maxHp, c.hp / c.maxHp < 0.35 ? '#ff8a5c' : '#6f6', '#300');
    if (c.down) text('DOWN // PATCHED UP IF YOU GO ON', x + w / 2, y + 43, 11, '#ff9a8e', 'Silkscreen');
  });
}
function drawVanScreen(frameDt) {
  const r = receipt;
  r.t += frameDt;
  ctx.fillStyle = 'rgba(0,0,0,0.86)';
  ctx.fillRect(0, 0, W, H);
  text(`BLOCK ${night.depth} CLEARED`, W / 2, 108, 70, '#6f6', 'Silkscreen');
  ctx.save(); ctx.translate(W / 2, 162); ctx.rotate(-0.025);
  ctx.fillStyle = r.stamp === 'CLEAN GETAWAY' ? '#174d32' : '#6b4a1d';
  ctx.strokeStyle = r.stamp === 'CLEAN GETAWAY' ? '#80ef9c' : '#ffd36b';
  ctx.lineWidth = 4; ctx.fillRect(-210, -24, 420, 48); ctx.strokeRect(-210, -24, 420, 48);
  ctx.font = 'bold 26px Silkscreen'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff1ce'; ctx.fillText(r.stamp, 0, 1); ctx.restore();
  text(`"${r.line}"`, W / 2, 226, 30, '#cfc');
  // Tally: this block, then what is riding.
  panel(328, 250, 1264, 150, '#596352', 'rgba(11,17,18,0.96)', 3);
  const count1 = clamp01(r.t / 0.7);
  text('THIS BLOCK', 560, 286, 20, '#8ff0a4', 'Silkscreen');
  text(`+${fmt(r.blockHaul * count1)}`, 560, 350, 64, '#d3f1c3', 'VT323');
  const bonusBits = [];
  if (r.cleanBonus) bonusBits.push(`clean +${fmt(r.cleanBonus)}`);
  if (r.piggyBonus) bonusBits.push(`piggy +${fmt(r.piggyBonus)}`);
  text(bonusBits.join('   ') || (r.downs ? `${r.downs} crew down` : 'no bonus'), 560, 384, 22, bonusBits.length ? '#ffe9a6' : '#8fa096', 'VT323');
  ctx.strokeStyle = 'rgba(157,184,132,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(800, 264); ctx.lineTo(800, 386); ctx.stroke();
  const riding = night.haul - r.blockTotal + r.blockTotal * clamp01((r.t - 0.4) / 0.8);
  text('RIDING IN THE VAN', 1190, 286, 20, '#ffc86a', 'Silkscreen');
  ctx.save(); ctx.shadowColor = '#ffb84c'; ctx.shadowBlur = 18;
  text(fmt(riding), 1190, 364, 92, '#ffe08a', 'VT323');
  ctx.restore();
  text(`${items.length} junk  //  ${night.kills} evicted  //  best greed ${greedLabel(night.bestGreed)}`, 1190, 390, 21, '#a9b5ac', 'VT323');
  if (r.t < 1.2 && r.t - (r.tickAt || 0) > 0.07) { r.tickAt = r.t; play('tick', 1 + r.t * 0.3); }
  drawCrewStrip(416);
  if (r.demoEnd) {
    panel(360, 500, 1200, 290, '#8feaff', 'rgba(8,20,26,0.97)', 3);
    text('THE DEMO NIGHT ENDS HERE', W / 2, 560, 40, '#c9f5ff', 'Silkscreen');
    wrapText('In the full game the night never has to end: every block out pays more, Lockdown gnomes unlock Heat levels, and there are 21 junk items, synergies, a Daily Night and nine safe-house upgrades to max.', W / 2, 620, 30, 1080, '#e8f6fa', 'VT323', 36);
    if (BUILD.storeUrl) bigBtn(W / 2 - 200, 716, 400, 58, 'GET THE FULL GAME', openStore, { size: 32, color: '#8feaff' });
  } else {
    r.routes.forEach((route, i) => {
      const x = 300 + i * 680, y = 494, w = 640, h = 300;
      const hot = hovering(x, y, w, h) && r.t > 0.5;
      const edge = route.lockdown ? '#ff5978' : '#67f39a';
      panel(x, y, w, h, edge, hot ? 'rgba(30,44,38,0.98)' : 'rgba(12,18,20,0.97)', hot ? 5 : 3);
      text(`NEXT BLOCK${touchControls ? '' : `  [${i + 1}]`}`, x + 24, y + 38, 18, '#8fa096', 'Silkscreen', 'left');
      text(`BLOCK ${route.depth}`, x + w - 24, y + 38, 18, '#8fa096', 'Silkscreen', 'right');
      fitText(route.street.toUpperCase(), x + w / 2, y + 96, 44, w - 40, '#f6f1dc', 'Silkscreen');
      fitText(route.lockdown ? `LOCKDOWN  +  ${route.mod.name}` : route.mod.name, x + w / 2, y + 144, 24, w - 40, route.lockdown ? '#ff8fa3' : '#ffd36b', 'Silkscreen');
      fitText(route.lockdown ? 'The big gnome is out, and angry. Drop it for a crate.' : route.mod.desc, x + w / 2, y + 182, 27, w - 40, '#c9c3ad', 'VT323');
      ctx.save(); ctx.shadowColor = '#66ff85'; ctx.shadowBlur = hot ? 22 : 8;
      text(`SCRAP x${routeMult(route).toFixed(2).replace(/0$/, '')}`, x + w / 2, y + 252, 58, '#82ff91', 'VT323');
      ctx.restore();
      text(hot ? 'HIT IT' : `was x${blockMult.toFixed(2).replace(/0$/, '')}`, x + w / 2, y + 284, 16, hot ? '#d8ffe2' : '#6f7b78', 'Silkscreen');
      if (r.t > 0.5) buttons.push({ x, y, w, h, fn: () => takeRoute(i) });
    });
  }
  const keep = upLvl('lockbox') * 8;
  bigBtn(W / 2 - 340, 818, 680, 108, `CASH OUT  ${fmt(night.haul)} SCRAP`, cashOut, { on: r.t > 0.5, size: 54, color: '#ffd36b', sub: r.demoEnd ? 'bank it and head home' : `bank it and go home${touchControls ? '' : '  [C]'}` });
  if (!r.demoEnd) text(keep ? `Wipe out there and the van keeps only ${keep}% of the haul.` : 'Wipe out there and the van leaves with nothing.', W / 2, 968, 26, '#ff9a8e', 'VT323');
  if (night.tutorial && !r.demoEnd) text('CASH OUT banks the haul for upgrades. NEXT BLOCK pays more, but the whole haul rides on it.', W / 2, 1004, 24, '#8feaff', 'VT323');
}

// ---------- End of the night ----------
function nextGoalLine() {
  let cheapest = null;
  for (const up of UPGRADES) {
    const level = save.upgrades[up.key] || 0;
    if (level >= upgradeMax(up)) continue;
    const cost = upgradeCost(up, level);
    if (!cheapest || cost < cheapest.cost) cheapest = { up, cost, level };
  }
  if (!cheapest) return 'Safe house is maxed. Only Heat is left to beat.';
  if (save.scrap >= cheapest.cost) {
    const affordable = UPGRADES.filter((up) => (save.upgrades[up.key] || 0) < upgradeMax(up) && upgradeCost(up, save.upgrades[up.key] || 0) <= save.scrap).length;
    return `You can afford ${affordable} safe-house upgrade${affordable > 1 ? 's' : ''} right now.`;
  }
  return `${fmt(cheapest.cost - save.scrap)} more scrap buys ${cheapest.up.name} LV ${cheapest.level + 1}.`;
}
function drawNightReport(frameDt) {
  const r = receipt;
  r.t += frameDt;
  ctx.fillStyle = 'rgba(0,0,0,0.88)';
  ctx.fillRect(0, 0, W, H);
  const title = r.cashed ? (r.daily ? 'DAILY CASHED OUT' : 'CASHED OUT') : r.captured ? 'WIPED' : 'MISSED THE VAN';
  text(title, W / 2, 112, 78, r.cashed ? '#6f6' : '#f44', 'Silkscreen');
  text(`"${r.line}"`, W / 2, 162, 30, '#cfc');
  const ease = 1 - (1 - clamp01(r.t / 1.3)) ** 3;
  ctx.save(); ctx.shadowColor = r.cashed ? '#ffb84c' : '#ff5978'; ctx.shadowBlur = 22;
  text(`${r.cashed ? 'BANKED' : 'SALVAGED'} ${fmt(r.banked * ease)}`, W / 2, 268, 104, r.cashed ? '#ffe08a' : '#ffb0a8', 'VT323');
  ctx.restore();
  if (r.t < 1.3 && r.banked > 0 && r.t - r.tickAt > 0.06) { r.tickAt = r.t; play('tick', 1 + r.t * 0.4); }
  if (r.record && Math.sin(r.t * 9) > -0.4) text('NEW BEST NIGHT', W / 2, 306, 26, '#ff9df0', 'Silkscreen');
  else if (!r.cashed) text(r.lost ? `${fmt(r.lost)} scrap left on the block${r.lockboxShare ? `  //  glovebox safe kept ${Math.round(r.lockboxShare * 100)}%` : ''}` : 'Nothing was riding. Small mercies.', W / 2, 306, 26, '#ff9a8e', 'VT323');
  const statLine = [`BLOCKS ${r.blocksCleared}`, `EVICTED ${r.kills}`, `GNOMES ${r.bossKills}`, `JUNK ${r.junk}`, `BEST GREED ${greedLabel(r.bestGreed)}`];
  if (r.heat) statLine.push(`HEAT ${r.heat}`);
  fitText(statLine.join('   •   '), W / 2, 350, 22, 1500, '#b6cbb2', 'Silkscreen');
  // Crew column.
  panel(200, 380, 720, 420, '#596352', 'rgba(11,17,18,0.96)', 3);
  text(`CREW  //  +${r.xpGain} XP EACH`, 560, 412, 20, '#8ff0a4', 'Silkscreen');
  const xpEase = clamp01((r.t - 0.6) / 1.1);
  r.xp.forEach((entry, i) => {
    const y = 432 + i * 90;
    const shownXp = entry.before + (entry.after - entry.before) * xpEase;
    const level = levelFromXp(shownXp);
    fitText(entry.name, 380, y + 30, 26, 300, entry.captured ? '#ff9a8e' : '#e8e2cc', 'VT323');
    const leveled = entry.lvlAfter > entry.lvlBefore && level > entry.lvlBefore;
    if (leveled && !entry.sounded) { entry.sounded = true; play('levelup'); }
    text(leveled ? `LV ${level}  LEVEL UP!` : `LV ${level}`, 700, y + 28, 18, leveled ? '#ff9df0' : '#ffd36b', 'Silkscreen');
    const frac = level >= 10 ? 1 : (shownXp - xpForLevel(level)) / (xpForLevel(level + 1) - xpForLevel(level));
    meter(230, y + 42, 660, 12, frac, leveled ? '#ff9df0' : '#ffd36b');
    const note = entry.captured ? 'CAPTURED // bail or replace at the safe house' : r.scarred.includes(entry.name) ? 'went down: +1 scar' : r.healed.includes(entry.name) ? 'clean night: healed a scar' : '';
    if (note) text(note, 560, y + 76, 20, entry.captured || r.scarred.includes(entry.name) ? '#ff9a8e' : '#b9ffcc', 'VT323');
  });
  // Rep and jobs column.
  panel(1000, 380, 720, 420, '#596352', 'rgba(11,17,18,0.96)', 3);
  const repShown = r.repBefore + (r.repAfter - r.repBefore) * clamp01((r.t - 0.9) / 1.1);
  let rank = 1;
  while (rank < RANKS.length && repShown >= RANKS[rank].rep) rank++;
  const here = RANKS[rank - 1], next = RANKS[rank];
  text(`BLOCK REP  //  +${fmt(r.repAfter - r.repBefore)}`, 1360, 412, 20, '#ffc86a', 'Silkscreen');
  fitText(`RANK ${rank}  ${here.title}`, 1360, 448, 30, 680, '#e8e2cc', 'VT323');
  meter(1030, 460, 660, 14, next ? (repShown - here.rep) / (next.rep - here.rep) : 1, '#ffd36b');
  let rowY = 500;
  if (r.rankUp && r.t > 1.6) {
    ctx.fillStyle = 'rgba(86,67,22,0.9)'; ctx.fillRect(1030, rowY - 6, 660, 66);
    ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2; ctx.strokeRect(1030, rowY - 6, 660, 66);
    text(`RANK UP // ${r.rankUp.title.toUpperCase()}`, 1360, rowY + 20, 18, '#ffe9a6', 'Silkscreen');
    fitText(r.rankUp.unlocks.length ? `Unlocked: ${r.rankUp.unlocks.join(', ')}` : 'The block knows your van.', 1360, rowY + 48, 24, 640, '#fff1ce', 'VT323');
    rowY += 80;
  }
  if (r.heatUnlocked) { text(`HEAT ${save.heatMax} UNLOCKED // dial it up at the safe house`, 1360, rowY + 16, 16, '#ff8fd0', 'Silkscreen'); rowY += 36; }
  if (r.dailyInfo) {
    const info = r.dailyInfo;
    fitText(info.bonus ? `DAILY BONUS +${info.bonus}  //  STREAK ${info.streak}` : `DAILY BEST ${fmt(info.best)}${info.newBest ? '  //  NEW BEST' : ''}`, 1360, rowY + 16, 17, 660, '#ffd36b', 'Silkscreen');
    rowY += 36;
  }
  for (const done of r.contracts) {
    if (rowY > 760) break;
    fitText(`JOB DONE: ${done.text}   +${done.scrap} scrap  +${done.rep} rep`, 1360, rowY + 18, 25, 660, '#ffe9a6', 'VT323');
    rowY += 34;
  }
  for (const contract of save.contracts) {
    if (rowY > 750) break;
    leftText(contractText(contract), 1030, rowY + 18, 23, 290, '#a9b5ac', 'VT323');
    meter(1330, rowY + 4, 250, 12, contract.progress / contract.target, '#67f39a');
    text(`${fmt(Math.min(contract.progress, contract.target))}/${fmt(contract.target)}`, 1690, rowY + 18, 21, '#a9b5ac', 'VT323', 'right');
    rowY += 32;
  }
  const ready = r.t > 1.2;
  if (r.captured) {
    bigBtn(W / 2 - 280, 826, 560, 96, 'RESCUE THE CREW', leaveNight, { on: ready, size: 44, color: '#ff9b82' });
  } else {
    bigBtn(430, 826, 560, 96, r.daily ? 'RUN THE DAILY AGAIN' : 'ONE MORE NIGHT', runItBack, { on: ready, size: 44, sub: touchControls ? '' : '[ENTER]' });
    bigBtn(1030, 826, 460, 96, 'SAFE HOUSE', leaveNight, { on: ready, size: 40, color: '#d4bd83', sub: 'spend the scrap' });
  }
  if (r.daily && r.cashed) bigBtn(1530, 842, 190, 64, r.copied ? 'COPIED' : 'COPY RESULT', () => {
    const line = `BLOCK SCRAP Daily Night ${dayKey()}: ${fmt(r.banked)} scrap, ${r.blocksCleared} blocks. One more block. What could go wrong.`;
    try { navigator.clipboard.writeText(line).then(() => { r.copied = true; }).catch(() => {}); } catch { /* clipboard is optional */ }
  }, { size: 24, color: '#8feaff' });
  text(r.captured ? 'Bail the crew out to keep their levels, or hire fresh faces.' : nextGoalLine(), W / 2, 968, 28, r.captured ? '#ff9a8e' : '#b9ffcc', 'VT323');
  if (BUILD.demo) text('Full game: endless nights, Heat levels, Daily Night, 21 junk items.', W / 2, 1004, 24, '#8feaff', 'VT323');
}

function resetSave() {
  try {
    window.localStorage.removeItem(SAVE_KEY);
  } catch {
    // Reload still returns the game to its default in-memory save.
  }
  window.location.reload();
}

// ---------- Camera ----------
// The block is exactly one screen, so the camera holds the whole street in view and only
// leans toward the van (with a slight push-in) during the getaway.
function updateCamera(dt) {
  const living = crew.filter((c) => !c.down);
  if (!living.length) return;
  let cx = 0, cy = 0;
  for (const c of living) { cx += c.x; cy += c.y; }
  cx /= living.length; cy /= living.length;
  const urgency = van && vanTime > 0 ? clamp01((vanWindow() - vanTime) / vanWindow()) : 0;
  if (van && urgency > 0) {
    cx += (van.x - cx) * urgency * 0.32;
    cy += (van.y - cy) * urgency * 0.32;
  }
  const ease = 1 - Math.exp(-2.8 * dt);
  camera.zoom += (1 + urgency * 0.08 - camera.zoom) * ease;
  const halfW = W / (2 * camera.zoom), halfH = H / (2 * camera.zoom);
  const tx = Math.max(halfW, Math.min(W - halfW, cx));
  const ty = Math.max(halfH, Math.min(H - halfH, cy));
  camera.x += (tx - camera.x) * ease;
  camera.y += (ty - camera.y) * ease;
  camera.x = Math.max(halfW, Math.min(W - halfW, camera.x));
  camera.y = Math.max(halfH, Math.min(H - halfH, camera.y));
}

// ---------- Raid drawing ----------
function drawTelegraphs(t) {
  for (const e of enemies) {
    if (e.type === 'bloater' && e.fuse > 0) {
      const k = 1 - e.fuse / 0.8;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(166,243,92,${0.1 + k * 0.2})`;
      ctx.beginPath(); ctx.arc(e.x, e.y, 135, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c8ff7a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(e.x, e.y, 135 * k, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      continue;
    }
    if (e.type !== 'boss') continue;
    if (e.stomp > 0) {
      const k = 1 - e.stomp / 0.95;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,40,70,${0.08 + k * 0.2})`;
      ctx.beginPath(); ctx.arc(e.x, e.y, 250, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff6a8a'; ctx.lineWidth = 6; ctx.shadowColor = '#ff182f'; ctx.shadowBlur = 20;
      ctx.beginPath(); ctx.arc(e.x, e.y, 250, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(e.x, e.y, 250 * k, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      text('STOMP // GET OUT', e.x, e.y + e.size * 0.5 + 46, 25, '#ff8585', 'Silkscreen');
      continue;
    }
    if (!worldVisible(e.x, e.y, e.size + e.chargeLen)) continue;
    if (e.telegraph <= 0 && e.chargeTime <= 0) continue;
    const endX = e.x + e.chargeDirX * e.chargeLen;
    const endY = e.y + e.chargeDirY * e.chargeLen;
    const charging = e.chargeTime > 0;
    const pulse = 0.72 + Math.sin(t * 38) * 0.22;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.strokeStyle = charging ? `rgba(255,122,45,${0.48 * pulse})` : `rgba(255,34,48,${0.55 * pulse})`;
    ctx.shadowColor = charging ? '#ff7138' : '#ff182f';
    ctx.shadowBlur = charging ? 28 : 24;
    ctx.lineWidth = 22;
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(endX, endY); ctx.stroke();
    ctx.strokeStyle = charging ? '#ffd28a' : '#ff6a6a';
    ctx.shadowBlur = 10; ctx.lineWidth = 4;
    ctx.setLineDash(charging ? [] : [20, 12]);
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(endX, endY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ff424e'; ctx.lineWidth = 5; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(endX, endY, 24 + Math.sin(t * 30) * 4, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    if (e.telegraph > 0) text('CHARGE // MOVE', (e.x + endX) / 2, (e.y + endY) / 2 - 26, 25, '#ff8585', 'Silkscreen');
  }
  for (const hz of hazards) {
    if (hz.t <= 0) continue;
    const k = 1 - hz.t / hz.max;
    const spit = hz.kind === 'spit';
    ctx.save();
    ctx.fillStyle = spit ? `rgba(180,110,255,${0.12 + k * 0.22})` : `rgba(166,243,92,${0.1 + k * 0.2})`;
    ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = spit ? '#d2a5ff' : '#c8ff7a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r * k, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

function drawDog(dog, t) {
  ctx.save();
  ctx.translate(dog.x, dog.y);
  ctx.scale(dog.flip, 1);
  const trot = dog.moving ? Math.sin(t * 22) * 5 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(0, 14, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#08090e'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.fillStyle = '#b98249';
  for (const [lx, phase] of [[-11, 1], [-5, -1], [8, -1], [13, 1]]) {
    ctx.beginPath(); ctx.moveTo(lx, 2); ctx.lineTo(lx + trot * phase * 0.6, 14); ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(0, -2, 18, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(18, -12, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7a4f27'; ctx.beginPath(); ctx.moveTo(13, -19); ctx.lineTo(10, -29); ctx.lineTo(19, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-17, -5); ctx.lineTo(-27, -15 + Math.sin(t * 18) * 5); ctx.stroke();
  ctx.fillStyle = '#08090e'; ctx.fillRect(21, -15, 3, 3); ctx.fillRect(26, -10, 4, 3);
  ctx.restore();
}

let blackoutCanvas = null;
function drawBlackout() {
  if (!blackoutCanvas) {
    blackoutCanvas = document.createElement('canvas');
    blackoutCanvas.width = W / 4;
    blackoutCanvas.height = H / 4;
  }
  const b = blackoutCanvas.getContext('2d');
  b.globalCompositeOperation = 'source-over';
  b.clearRect(0, 0, W / 4, H / 4);
  b.fillStyle = 'rgba(1,3,9,0.93)';
  b.fillRect(0, 0, W / 4, H / 4);
  b.globalCompositeOperation = 'destination-out';
  const hole = (wx, wy, radius) => {
    const sx = ((wx - camera.x) * camera.zoom + W / 2) / 4;
    const sy = ((wy - camera.y) * camera.zoom + H / 2) / 4;
    const r = (radius * camera.zoom) / 4;
    const g = b.createRadialGradient(sx, sy, r * 0.35, sx, sy, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    b.fillStyle = g;
    b.fillRect(sx - r, sy - r, r * 2, r * 2);
  };
  for (const c of crew) if (!c.down) hole(c.x, c.y, 330);
  if (van) hole(van.x, van.y, 300);
  for (const p of pickups) if (p.glow) hole(p.x, p.y, 70);
  for (const lm of landmarks) if (!lm.used) hole(lm.x, lm.y, 120);
  for (const e of enemies) if (e.type === 'boss' && (e.telegraph > 0 || e.chargeTime > 0 || e.stomp > 0)) hole(e.x, e.y, 300);
  ctx.drawImage(blackoutCanvas, 0, 0, W, H);
}

function coachLine() {
  if (!night || !night.tutorial || night.depth !== 1 || mode !== 'raid') return null;
  if (van) return 'THE VAN IS HERE. Get the crew to it before its timer runs out.';
  if (night.baseScrap === 0) return touchControls ? 'TAP to move the crew. Grab the GREEN GLOW in any corner.' : 'CLICK or WASD to move the crew. Grab the GREEN GLOW in any corner.';
  if (night.surges === 0) return 'Chain pickups fast to build GREED. Fill the gold bar up top for free junk.';
  if (raidTime > 14) return touchControls ? 'The crew fights on its own. DASH gets you out of trouble.' : 'The crew fights on its own. SPACE or right click dashes out of trouble.';
  return 'The van shows up when the clock hits zero. Stay alive. Stay greedy.';
}

function drawHud(t) {
  const urgent = raidTime > 0 && raidTime <= 10;
  if (raidTime > 0) {
    const size = urgent ? 64 + Math.abs(Math.sin(t * 6)) * 10 : 56;
    text(`${Math.ceil(raidTime)}`, W / 2, 72, size, urgent ? '#ff6a55' : '#fc6', 'Silkscreen');
  } else {
    text('GET TO THE VAN', W / 2, 70, 56, Math.sin(t * 10) > 0 ? '#ff4' : '#ffb84c', 'Silkscreen');
  }
  const route = night ? night.route : null;
  if (route) {
    const tag = raidTime > 0 ? `BLOCK ${night.depth} // ${route.street.toUpperCase()}${blockMod.id !== 'plain' ? ` // ${blockMod.name}` : ''}${lockdown ? ' // LOCKDOWN' : ''}` : `VAN LEAVES IN ${Math.max(0, vanTime).toFixed(1)}s`;
    fitText(tag, W / 2, 108, 20, 760, raidTime > 0 ? (lockdown ? '#ff8fa3' : '#d4d3bb') : '#ffbf76', 'Silkscreen');
  }
  // Scrap Surge bar: the one-more-pickup carrot.
  if (night) {
    const bx = W / 2 - 250, by = 122, bw = 500;
    const frac = night.surgeMeter / night.surgeNeed;
    ctx.fillStyle = 'rgba(3,7,9,0.85)'; ctx.fillRect(bx - 4, by - 4, bw + 8, 22);
    meter(bx, by, bw, 14, frac, frac > 0.85 ? '#fff0a8' : '#ffd36b', '#2a2516');
    ctx.strokeStyle = '#8a7b4a'; ctx.lineWidth = 2; ctx.strokeRect(bx, by, bw, 14);
    text(frac > 0.85 ? 'NEXT JUNK // ALMOST' : 'NEXT JUNK', W / 2, by + 34, 15, '#e6c572', 'Silkscreen');
  }
  text(`SCRAP ${fmt(runScrap)}`, 40, 60, 44, '#9f9', 'VT323', 'left');
  text(`x${blockMult.toFixed(2).replace(/0$/, '')} BLOCK${night && night.haul ? `   VAN ${fmt(night.haul)}` : ''}`, 40, 90, 26, '#ffd36b', 'VT323', 'left');
  const greedSize = 24 + Math.min(18, (greedMultiplier - 1) * 6);
  const jitter = greedMultiplier >= 3 ? Math.sin(t * 40) * (greedMultiplier - 2) * 0.6 : 0;
  text(`GREED ${greedLabel()}`, 40 + jitter, 128 + greedSize * 0.2, greedSize, greedMultiplier >= 4 ? '#ffe36c' : greedMultiplier > 1 ? '#ffc568' : '#777', 'Silkscreen', 'left');
  ctx.fillStyle = '#201d1b'; ctx.fillRect(40, 146, 240, 8);
  ctx.fillStyle = greedMultiplier > 1 ? '#ffb84c' : '#54514a'; ctx.fillRect(40, 146, 240 * Math.min(1, greedTimer / greedWindow()), 8);
  if (power > 1) text(`POWER x${power.toFixed(2)}`, 40, 182, 24, '#f8f', 'VT323', 'left');
  // Junk on the truck.
  const owned = junkSummary();
  const perCol = 9;
  owned.forEach((entry, i) => {
    const col = Math.floor(i / perCol), row = i % perCol;
    const x = 40 + col * 250, y = H - 52 - row * 34;
    ctx.fillStyle = 'rgba(3,7,9,0.72)'; ctx.fillRect(x - 6, y - 24, 240, 31);
    junkIcon(entry.item.id, x + 12, y - 9, 28);
    text(`${entry.item.name}${entry.n > 1 ? ` x${entry.n}` : ''}`, x + 32, y, 23, '#d6d0bb', 'VT323', 'left');
  });
  if (night && night.synergies.size) {
    const names = SYNERGIES.filter((synergy) => night.synergies.has(synergy.id)).map((synergy) => synergy.name);
    text(names.join('  +  '), 40, H - 60 - Math.min(perCol, owned.length) * 34, 15, '#ff9df0', 'Silkscreen', 'left');
  }
  if (mode === 'raid') {
    if (touchControls) drawTouchDash();
    else {
      text(dashCd > 0 ? `DASH ${dashCd.toFixed(1)}` : 'DASH READY [SPACE/RMB]', W - 40, 60, 36, dashCd > 0 ? '#777' : '#8ff', 'VT323', 'right');
      ctx.fillStyle = '#202629'; ctx.fillRect(W - 260, 78, 220, 5);
      ctx.fillStyle = dashCd <= 0 ? '#73ecff' : '#e7bc68';
      ctx.fillRect(W - 260, 78, 220 * (dashCd <= 0 ? 1 : Math.max(0, 1 - dashCd / dashCooldown())), 5);
    }
    if (night && night.heat) text(`HEAT ${night.heat}`, W - 40, 112, 18, '#ff8fd0', 'Silkscreen', 'right');
  }
  // Coins fly from the pickup to the counter.
  for (const coin of hudCoins) {
    const k = clamp01(coin.t / 0.42);
    const e = k * k;
    const x = coin.x + (150 - coin.x) * e;
    const y = coin.y + (48 - coin.y) * e - Math.sin(k * Math.PI) * 60;
    ctx.fillStyle = '#10251b'; ctx.fillRect(x - 6, y - 6, coin.big ? 16 : 12, coin.big ? 16 : 12);
    ctx.fillStyle = '#a4ff72'; ctx.fillRect(x - 4, y - 4, coin.big ? 12 : 8, coin.big ? 12 : 8);
  }
  // Block title card.
  if (introT > 0 && route) {
    const a = clamp01(introT / 0.5) * clamp01((2.6 - introT) / 0.25);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(2,4,8,0.8)'; ctx.fillRect(0, 186, W, 236);
    ctx.fillStyle = lockdown ? '#ff5978' : '#67f39a'; ctx.fillRect(0, 186, W, 4); ctx.fillRect(0, 418, W, 4);
    text(night.daily ? `DAILY NIGHT // BLOCK ${night.depth}` : `BLOCK ${night.depth}`, W / 2, 232, 24, '#8fa096', 'Silkscreen');
    text(route.street.toUpperCase(), W / 2, 306, 78, '#f6f1dc', 'Silkscreen');
    text(lockdown ? `LOCKDOWN  +  ${blockMod.name}` : blockMod.name, W / 2, 352, 28, lockdown ? '#ff8fa3' : '#ffd36b', 'Silkscreen');
    text(`${lockdown ? 'The big gnome is out. ' : ''}${blockMod.desc}   SCRAP x${blockMult.toFixed(2).replace(/0$/, '')}`, W / 2, 396, 30, '#cfe8d2', 'VT323');
    ctx.restore();
  }
  const coach = draft ? null : coachLine();
  if (coach) {
    ctx.font = '30px VT323';
    const w = Math.min(1500, ctx.measureText(coach).width + 60);
    ctx.fillStyle = 'rgba(4,10,14,0.9)'; ctx.fillRect(W / 2 - w / 2, H - 196, w, 52);
    ctx.strokeStyle = '#75dfff'; ctx.lineWidth = 3; ctx.strokeRect(W / 2 - w / 2, H - 196, w, 52);
    fitText(coach, W / 2, H - 161, 30, w - 30, '#c9f5ff', 'VT323');
  }
  if (surgeFlash > 0) {
    ctx.fillStyle = `rgba(255,224,138,${surgeFlash * 0.5})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawRaid(t) {
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  drawGround(t);
  drawAttackRanges();
  drawTelegraphs(t);
  if (upLvl('antenna')) {
    ctx.strokeStyle = 'rgba(255,60,60,0.35)';
    ctx.setLineDash([12, 12]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    bossPath.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Light shafts and wet-road spill under the arrival van.
  if (van && worldVisible(van.x, van.y, 300)) drawVanLights(van, t);
  for (const p of pickups) {
    if (!worldVisible(p.x, p.y, 60)) continue;
    if (p.glow) {
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = (0.5 + Math.sin(t * 5) * 0.14) / 0.64;
      ctx.drawImage(getRadialGlowCanvas('loot'), p.x - 48, p.y - 48);
      ctx.restore();
      ctx.strokeStyle = p.crate ? 'rgba(255,211,107,0.85)' : 'rgba(173,255,135,0.75)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, (p.crate ? 24 : 15) + Math.sin(t * 6) * 2, 0, 6.28); ctx.stroke();
    }
    if (p.crate) {
      const bob = Math.sin(t * 5) * 3;
      ctx.save(); ctx.translate(p.x, p.y + bob);
      ctx.fillStyle = '#7a5530'; ctx.strokeStyle = '#08090e'; ctx.lineWidth = 4;
      ctx.fillRect(-16, -14, 32, 28); ctx.strokeRect(-16, -14, 32, 28);
      ctx.strokeStyle = '#c99a55'; ctx.lineWidth = 2; ctx.strokeRect(-11, -9, 22, 18);
      ctx.fillStyle = '#ffe08a'; ctx.font = 'bold 18px Silkscreen'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 1);
      ctx.restore();
      continue;
    }
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(t * 0.7 + p.v);
    const big = p.v >= 10 ? 1.35 : 1;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, r = (i % 2 ? 7 : 12) * big;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (!i) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fillStyle = '#10251b'; ctx.fill(); ctx.strokeStyle = p.v >= 10 ? '#ffe36c' : '#a4ff72'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#d4ff9d'; ctx.beginPath(); ctx.moveTo(-3, -2); ctx.lineTo(2, -5); ctx.lineTo(4, 2); ctx.lineTo(-1, 4); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  drawLandmarks(t);
  if (van) {
    sprite('van', van.x, van.y, 200);
    text(vanTime.toFixed(1), van.x, van.y - 120, 60, vanTime <= 3 ? '#ff6a55' : '#ff4', 'Silkscreen');
  }
  const ents = [];
  for (const e of enemies) if (worldVisible(e.x, e.y, e.size + 60)) ents.push({ y: e.y, e });
  for (const c of crew) if (worldVisible(c.x, c.y, 120)) ents.push({ y: c.y, c });
  for (const dog of dogs) ents.push({ y: dog.y, dog });
  ents.sort((a, b) => a.y - b.y);
  for (const o of ents) {
    if (o.dog) {
      drawDog(o.dog, t);
    } else if (o.e) {
      const e = o.e;
      const nudge = e.hitNudge > 0 ? Math.sin(t * 150) * e.hitNudge * 28 : 0;
      if (e.elite) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(255,211,107,${0.55 + Math.sin(t * 8) * 0.2})`; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.ellipse(e.x, e.y + e.size * 0.3, e.size * 0.5, e.size * 0.2, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      const swell = e.type === 'bloater' && e.fuse > 0 ? 1 + (1 - e.fuse / 0.8) * 0.3 : 1;
      drawCharacter(ctx, e.type, e.x + nudge, e.y, e.size * swell, { time: t, seed: e.idleSeed, moving: !(e.stun > 0), attacking: e.hitCd > 0.65, flash: e.flash > 0 || (e.fuse > 0 && Math.sin(t * 40) > 0), angle: nudge * 0.003 });
      if (e.burn > 0) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,140,50,${0.35 + Math.sin(t * 20 + e.idleSeed) * 0.15})`;
        ctx.beginPath(); ctx.ellipse(e.x, e.y - e.size * 0.1, e.size * 0.28, e.size * 0.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      if (e.stun > 0) text('* * *', e.x, e.y - e.size * 0.55, 20, '#8ff', 'Silkscreen');
      if (e.type === 'boss') {
        ctx.fillStyle = '#400';
        ctx.fillRect(e.x - 80, e.y - e.size / 2 - 20, 160, 10);
        ctx.fillStyle = e.mutation ? '#f0f' : '#f33';
        ctx.fillRect(e.x - 80, e.y - e.size / 2 - 20, (160 * Math.max(0, e.hp)) / e.maxHp, 10);
        if (e.mutation) text('LOCKDOWN GNOME', e.x, e.y - e.size / 2 - 28, 18, '#ff8fd0', 'Silkscreen');
      } else if (e.type === 'enforcer') {
        text('BLOCK ENFORCER', e.x, e.y - e.size / 2 - 20, 25, '#6cecff', 'Silkscreen');
      } else if (e.elite) {
        ctx.fillStyle = '#3a2f10'; ctx.fillRect(e.x - 30, e.y - e.size / 2 - 14, 60, 6);
        ctx.fillStyle = '#ffd36b'; ctx.fillRect(e.x - 30, e.y - e.size / 2 - 14, (60 * Math.max(0, e.hp)) / e.maxHp, 6);
      }
    } else {
      const c = o.c;
      const angle = c.moving ? Math.atan2(target.y - c.y, target.x - c.x) * 0.08 : Math.sin(t * 2 + c.slot) * 0.015;
      drawCharacter(ctx, c.r.key, c.x, c.y, 80, { time: t, seed: c.slot * 1.4, moving: c.moving, attacking: c.fire > 0, down: c.down, alpha: c.down ? 0.42 : 1, flash: c.hitFlash > 0, angle });
      if (!c.down && (save.injuries[c.ri] || 0) > 0) {
        ctx.save(); ctx.translate(c.x + 22, c.y - 24); ctx.rotate(-0.38);
        ctx.fillStyle = '#d7c79b'; ctx.strokeStyle = '#26221b'; ctx.lineWidth = 2;
        ctx.fillRect(-11, -4, 22, 8); ctx.strokeRect(-11, -4, 22, 8);
        ctx.strokeStyle = '#8c8064'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(-4, 2); ctx.moveTo(2, -2); ctx.lineTo(2, 2); ctx.stroke();
        ctx.restore();
      }
      if (c.fire > 0 && !c.down) {
        ctx.save(); ctx.globalCompositeOperation = 'screen';
        ctx.drawImage(getRadialGlowCanvas('muzzle'), c.x - 18, c.y - 42);
        ctx.restore();
        ctx.fillStyle = '#fff2b0'; ctx.fillRect(c.x + 12, c.y - 12, 9, 7);
      }
      if (!c.down) {
        ctx.fillStyle = '#300';
        ctx.fillRect(c.x - 30, c.y - 52, 60, 6);
        ctx.fillStyle = c.hp / c.maxHp < 0.3 ? '#ff8a5c' : '#6f6';
        ctx.fillRect(c.x - 30, c.y - 52, (60 * Math.max(0, c.hp)) / c.maxHp, 6);
        const attackCycle = c.r.rate / (1 + count('gnomehat') * 0.2);
        const attackReady = c.cd <= 0 ? 1 : Math.max(0, Math.min(1, 1 - c.cd / attackCycle));
        ctx.fillStyle = '#17191b'; ctx.fillRect(c.x - 30, c.y - 43, 60, 4);
        ctx.fillStyle = attackReady >= 1 ? '#8ffff0' : '#ffc568';
        ctx.fillRect(c.x - 30, c.y - 43, 60 * attackReady, 4);
      }
    }
  }
  // Mower blades.
  const blades = count('mower');
  if (blades) {
    const living = crew.filter((c) => !c.down);
    if (living.length) {
      let cx = 0, cy = 0;
      for (const c of living) { cx += c.x; cy += c.y; }
      cx /= living.length; cy /= living.length;
      const fire = hasSynergy('firemower');
      for (let k = 0; k < blades; k++) {
        const a = mowerAngle + (k * Math.PI * 2) / blades;
        ctx.save(); ctx.translate(cx + Math.cos(a) * 124, cy + Math.sin(a) * 124); ctx.rotate(t * 22);
        ctx.beginPath();
        for (let i = 0; i < 12; i++) { const b = (i * Math.PI) / 6; const r = i % 2 ? 12 : 26; if (!i) ctx.moveTo(Math.cos(b) * r, Math.sin(b) * r); else ctx.lineTo(Math.cos(b) * r, Math.sin(b) * r); }
        ctx.closePath(); ctx.fillStyle = fire ? '#ffb04a' : '#c9d2d6'; ctx.fill(); ctx.strokeStyle = '#08090e'; ctx.lineWidth = 3; ctx.stroke();
        ctx.restore();
      }
    }
  }
  drawSpeechBubbles();
  for (const p of particles) {
    if (!worldVisible(p.x, p.y, 320)) continue;
    ctx.globalAlpha = Math.min(1, p.life / (p.maxLife || 0.4));
    if (p.line) {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.tx, p.ty); ctx.stroke();
    } else if (p.kind === 'ring') {
      const k = 1 - p.life / p.maxLife;
      ctx.strokeStyle = p.color; ctx.lineWidth = 8 * (1 - k) + 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius * (0.35 + k * 0.65), 0, Math.PI * 2); ctx.stroke();
    } else if (p.kind === 'dust') {
      ctx.fillStyle = p.color; ctx.globalAlpha *= 0.5;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size, p.size * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'flash') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#fff8cf';
      ctx.fillRect(-p.size * 0.25, -p.size, p.size * 0.5, p.size * 2);
      ctx.fillRect(-p.size, -p.size * 0.25, p.size * 2, p.size * 0.5);
      ctx.restore();
    } else if (p.kind === 'shell') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rotation || 0);
      ctx.fillStyle = p.color; ctx.strokeStyle = '#120e10'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-p.size, -p.size * 0.35); ctx.lineTo(p.size * 0.55, -p.size * 0.35); ctx.lineTo(p.size, 0); ctx.lineTo(p.size * 0.55, p.size * 0.35); ctx.lineTo(-p.size, p.size * 0.35); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff0ae'; ctx.fillRect(-p.size * 0.65, -1, p.size * 0.65, 2); ctx.restore();
    } else if (p.kind === 'spark') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rotation || 0);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.moveTo(-p.size * 0.4, -p.size); ctx.lineTo(p.size * 0.25, -p.size * 0.42); ctx.lineTo(p.size, 0); ctx.lineTo(p.size * 0.2, p.size * 0.36); ctx.lineTo(-p.size * 0.6, p.size * 0.8); ctx.closePath(); ctx.fill(); ctx.restore();
    } else {
      ctx.fillStyle = p.color; ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    }
  }
  ctx.globalAlpha = 1;
  for (const d of damageNumbers) {
    if (!worldVisible(d.x, d.y, 90)) continue;
    const k = d.t / d.life;
    ctx.globalAlpha = Math.max(0, 1 - k);
    text(`${d.prefix || '-'}${d.value}`, d.x, d.y - k * 54, (d.big ? 40 : 28) + (1 - k) * 8, d.color, 'Silkscreen');
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (blockMod.id === 'blackout' && night) drawBlackout();
  // Screen-space HUD stays crisp and fixed while the block reframes behind it.
  drawHud(t);
}

function drawToasts(frameDt) {
  // Raid keeps the dash readout clear; menus use the empty top-right corner.
  let y = (mode === 'raid' || mode === 'freeze') && !draft ? 130 : 24;
  for (const item of toasts.slice(0, 3)) {
    item.t += frameDt;
    const slide = (1 - clamp01(item.t / 0.25)) ** 2 * 460 + clamp01((item.t - 3.3) / 0.3) ** 2 * 460;
    const w = 440, x = W - 40 - w + slide;
    ctx.fillStyle = 'rgba(6,10,13,0.95)'; ctx.fillRect(x, y, w, 66);
    ctx.fillStyle = item.color; ctx.fillRect(x, y, 6, 66);
    ctx.strokeStyle = item.color; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, 66);
    fitText(item.title, x + w / 2 + 3, y + 27, 18, w - 28, item.color, 'Silkscreen');
    fitText(item.sub, x + w / 2 + 3, y + 53, 22, w - 28, '#d6d0bb', 'VT323');
    y += 74;
  }
  toasts = toasts.filter((item) => item.t < 3.6);
}

function drawCornerButtons() {
  if (mode === 'raid' && touchControls) return;
  const x = W - 150, y = H - 58, w = 120, h = 40;
  const hot = hovering(x, y, w, h);
  ctx.fillStyle = hot ? 'rgba(20,32,36,0.95)' : 'rgba(3,7,9,0.9)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = muted ? '#f27472' : '#73ec9b';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  text(muted ? 'MENU (MUTED)' : 'MENU', x + w / 2, y + 27, muted ? 12 : 20, muted ? '#ff9a8e' : '#9f9', 'Silkscreen');
  buttons.push({ x, y, w, h, fn: () => { paused = true; resetArmed = 0; movementKeys.clear(); } });
}

function drawCRT(t) {
  if (save.settings.crt) {
    ctx.fillStyle = crtPattern || 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.drawImage(getCRTVignetteCanvas(), 0, 0);
  if (save.settings.crt) {
    ctx.fillStyle = `rgba(120,255,120,${0.02 + Math.random() * 0.02})`;
    ctx.fillRect(0, (t * 200) % H, W, 30);
  }
  if ((mode === 'raid' || mode === 'freeze') && crew.some((c) => !c.down && c.hp / c.maxHp < 0.24)) {
    const flicker = Math.sin(t * 47) > 0.72 ? 0.075 : 0.018;
    ctx.fillStyle = `rgba(255,25,37,${flicker})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------- Loop ----------
let last = performance.now();
let gameClock = 0;
let shakeOffsetX = 0;
let shakeOffsetY = 0;
function frame(now) {
  const frameDt = Math.min(0.05, (now - last) / 1000);
  last = now;
  let dt = frameDt;
  if (startOverlay || paused || draft) dt = 0;
  else if (hitStop > 0) {
    hitStop = Math.max(0, hitStop - frameDt);
    dt = 0;
  } else {
    if (slowMo > 0) {
      slowMo = Math.max(0, slowMo - frameDt);
      dt *= 0.35;
    }
    gameClock += dt;
  }
  surgeFlash = Math.max(0, surgeFlash - frameDt);
  const t = now / 1000;
  updateProceduralMusic();
  buttons = [];
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!save.settings.shake) shake = 0;
  const shakeEase = 1 - Math.exp(-22 * frameDt);
  const desiredShakeX = shake ? (Math.random() - 0.5) * shake : 0;
  const desiredShakeY = shake ? (Math.random() - 0.5) * shake : 0;
  shakeOffsetX += (desiredShakeX - shakeOffsetX) * shakeEase;
  shakeOffsetY += (desiredShakeY - shakeOffsetY) * shakeEase;
  shake = Math.max(0, shake - dt * 40);
  ctx.setTransform(scale, 0, 0, scale, offX + shakeOffsetX * scale, offY + shakeOffsetY * scale);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  let particleWrite = 0;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.life -= dt;
    if (!p.line && Number.isFinite(p.vx) && Number.isFinite(p.vy)) {
      if (p.gravity) p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.groundY != null && p.y >= p.groundY && p.vy > 0) {
        p.y = p.groundY;
        p.bounces = (p.bounces || 0) + 1;
        if (p.bounces < 3 && Math.abs(p.vy) > 36) p.vy = -Math.abs(p.vy) * (p.bounce || 0.3);
        else p.vy = 0;
        p.vx *= 0.68;
      }
      if (p.spin) p.rotation = (p.rotation || 0) + p.spin * dt;
    }
    if (p.life > 0) particles[particleWrite++] = p;
  }
  particles.length = particleWrite;
  if (particles.length > 700) particles.splice(0, particles.length - 700);
  for (const d of damageNumbers) d.t += dt;
  damageNumbers = damageNumbers.filter((d) => d.t < d.life);
  for (const b of speechBubbles) b.t += dt;
  speechBubbles = speechBubbles.filter((b) => b.t < b.life && !b.target.down);
  for (const coin of hudCoins) coin.t += frameDt;
  hudCoins = hudCoins.filter((coin) => coin.t < 0.42);
  if (mode === 'hub') drawHub(t);
  else if (mode === 'prep') drawPrep();
  else if (mode === 'raid') {
    if (dt > 0) updateRaid(dt);
    drawRaid(gameClock);
  } else if (mode === 'freeze') {
    drawRaid(gameClock);
    freeze -= dt;
    if (freeze <= 0) mode = 'receipt';
  } else if (mode === 'receipt') {
    drawRaid(gameClock);
    if (receipt && receipt.kind === 'van') drawVanScreen(frameDt);
    else if (receipt) drawNightReport(frameDt);
  }
  drawPops(dt || (mode === 'receipt' || mode === 'hub' || mode === 'prep' ? frameDt : 0));
  if (draft && !paused) drawDraft(frameDt);
  if (startOverlay) drawStartOverlay();
  else if (paused) drawPauseOverlay();
  else if (!draft) drawCornerButtons();
  drawToasts(frameDt);
  drawCRT(t);
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (document.fonts && document.fonts.load) {
  for (const face of ['32px VT323', '32px Silkscreen', 'bold 32px Silkscreen']) document.fonts.load(face).catch(() => {});
}

// ---------- Test hooks (only with ?bsdebug in the address) ----------
if (DEBUG) {
  window.__bs = {
    state: () => ({
      mode, startOverlay, paused, runScrap, stats: { ...runStats }, tune: TUNE, raidTime, vanTime, van, power, greedMultiplier, blockMult, dashCd, target,
      draft: draft ? draft.choices.map((choice) => choice.id) : null,
      night: night ? { depth: night.depth, haul: night.haul, surges: night.surges, kills: night.kills, heat: night.heat, over: night.over, baseScrap: night.baseScrap, mod: blockMod.id, lockdown } : null,
      crew: crew.map((c) => ({ x: c.x, y: c.y, hp: c.hp, maxHp: c.maxHp, down: c.down, name: c.r.name })),
      enemies: enemies.map((e) => ({ type: e.type, x: e.x, y: e.y, hp: e.hp, telegraph: e.telegraph, chargeTime: e.chargeTime, stomp: e.stomp, fuse: e.fuse, elite: e.elite, size: e.size })),
      pickups: pickups.map((p) => ({ x: p.x, y: p.y, v: p.v, crate: !!p.crate })),
      hazards: hazards.map((hz) => ({ x: hz.x, y: hz.y, r: hz.r, t: hz.t, kind: hz.kind })),
      landmarks: landmarks.map((lm) => ({ id: lm.id, x: lm.x, y: lm.y, used: lm.used, opening: lm.opening })),
      items: [...items], itemChoices: itemChoices.map((item) => item.id),
      receipt: receipt ? { kind: receipt.kind, banked: receipt.banked, cashed: receipt.cashed, routes: (receipt.routes || []).map((route) => ({ mod: route.mod.id, lockdown: route.lockdown, mult: routeMult(route) })), demoEnd: receipt.demoEnd, captured: receipt.captured, rankUp: receipt.rankUp } : null,
      save: JSON.parse(JSON.stringify(save)), buttons: buttons.length, toasts: toasts.map((item) => item.title),
    }),
    step: (dt, n = 1) => {
      for (let i = 0; i < n; i++) {
        if (mode === 'raid' && !draft) { gameClock += dt; updateRaid(dt); } else if (mode === 'freeze') { freeze -= dt; if (freeze <= 0) mode = 'receipt'; }
        particles.length = 0; pops.length = 0; damageNumbers.length = 0; speechBubbles.length = 0; hudCoins.length = 0;
      }
    },
    setTarget: (x, y) => { target = clampWorldPoint({ x, y }, 80); },
    dash: (x, y) => dash({ x, y }),
    pickDraft: (i) => { if (draft) { draft.t = 1; pickDraft(i); } },
    takeRoute: (i) => { if (receipt) { receipt.t = 2; takeRoute(i); } },
    cashOut, dismissStart, goPrep, startNight, leaveNight, runItBack, quickRecover, changeHeat,
    pickPrep: (i) => { items.push(itemChoices[i].id); rollChoices(); },
    buy: (key) => buyUpgrade(UPGRADES.find((up) => up.key === key)),
    landmark: (i) => requestLandmark(landmarks[i]),
    mutate: (fn) => { fn(save); persist(); },
    give: (id) => addItem(id),
    setMode: (value) => { mode = value; },
    pause: (value) => { paused = value; },
    skipReceipt: () => { if (receipt) receipt.t = 5; },
    tab: (value) => { hubTab = value; },
    openDraft: (reason = 'surge') => { pendingDrafts.push(reason); openDraft(); },
    toast,
    killCrew: () => { for (const c of crew) { c.hp = 0; c.down = true; c.wasDowned = true; } },
    forceBlock: (modId, lock, depth = 2) => { startBlock({ depth, mod: MODIFIERS.find((mod) => mod.id === modId), street: 'Test St', lockdown: !!lock }); },
    bossAttack: (kind) => { const boss = enemies.find((e) => e.type === 'boss'); if (!boss) return; if (kind === 'stomp') boss.stomp = 0.6; boss.x = crew[0].x + 120; boss.y = crew[0].y; },
    spawn: (type, elite) => spawnEnemy(type, crew[0].x + 160, crew[0].y - 40, !!elite),
  };
}
