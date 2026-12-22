const CREATURES = [
  { id: 'fox', name: 'Blaze Fox', img: 'assets/c-fox.webp', cost: 0, tier: 1, stats: { speed: 72, stamina: 67, burst: 76, grit: 64 }, ability: 'Ember Dash', skill: 'A fiery burst every few seconds.' },
  { id: 'turtle', name: 'Rocket Turtle', img: 'assets/c-turtle.webp', cost: 0, tier: 1, stats: { speed: 60, stamina: 88, burst: 57, grit: 85 }, ability: 'Shell Guard', skill: 'Loses energy much more slowly.' },
  { id: 'bunny', name: 'Zap Bunny', img: 'assets/c-bunny.webp', cost: 155, tier: 3, stats: { speed: 78, stamina: 61, burst: 84, grit: 59 }, ability: 'Lightning Hop', skill: 'Leaps into a speedy burst.' },
  { id: 'lizard', name: 'Dash Lizard', img: 'assets/c-lizard.webp', cost: 90, tier: 2, stats: { speed: 72, stamina: 72, burst: 67, grit: 71 }, ability: 'Slipstream', skill: 'Gets a speed boost while chasing.' },
  { id: 'dragon', name: 'Gold Drake', img: 'assets/c-dragon.webp', cost: 190, tier: 3, stats: { speed: 78, stamina: 70, burst: 79, grit: 72 }, ability: 'Dragonfire Finish', skill: 'Flames on the final stretch.' },
  { id: 'wolf', name: 'Scarlet Wolf', img: 'assets/c-wolf.webp', cost: 100, tier: 2, stats: { speed: 72, stamina: 75, burst: 70, grit: 73 }, ability: 'Pack Comeback', skill: 'Runs faster when chasing the lead.' },
  { id: 'frog', name: 'Spring Frog', img: 'assets/c-frog.webp', cost: 45, tier: 1, stats: { speed: 68, stamina: 69, burst: 76, grit: 67 }, ability: 'Mega Leap', skill: 'Makes huge, regular jumps.' },
  { id: 'unicorn', name: 'Prism Unicorn', img: 'assets/c-unicorn.webp', cost: 215, tier: 3, stats: { speed: 77, stamina: 72, burst: 73, grit: 77 }, ability: 'Prism Pace', skill: 'Keeps a smooth, steady stride.' },
  { id: 'panda', name: 'Bamboo Panda', img: 'assets/c-panda.webp', cost: 105, tier: 2, stats: { speed: 64, stamina: 84, burst: 62, grit: 82 }, ability: 'Zen Stamina', skill: 'Keeps its energy high all race.' },
  { id: 'phoenix', name: 'Sunrise Phoenix', img: 'assets/c-phoenix.webp', cost: 195, tier: 3, stats: { speed: 75, stamina: 72, burst: 79, grit: 75 }, ability: 'Second Wind', skill: 'Reignites with a late energy burst.' },
  { id: 'ram', name: 'Thunder Ram', img: 'assets/c-ram.webp', cost: 115, tier: 2, stats: { speed: 73, stamina: 74, burst: 77, grit: 76 }, ability: 'Starting Charge', skill: 'Explosive first few seconds.' },
  { id: 'otter', name: 'River Otter', img: 'assets/c-otter.webp', cost: 60, tier: 1, stats: { speed: 70, stamina: 77, burst: 63, grit: 72 }, ability: 'River Draft', skill: 'Borrows speed from nearby racers.' },
];

const AI_TIERS = {
  1: { label: 'LVL 1 · GREY', short: 'GRAY', minTaps: 5, maxTaps: 9 },
  2: { label: 'LVL 2 · BLUE', short: 'BLUE', minTaps: 9, maxTaps: 15 },
  3: { label: 'LVL 3 · RED', short: 'RED', minTaps: 14, maxTaps: 21 },
};
const RIVAL_WINS_PER_FORM_LEVEL = 2;
const MAX_RIVAL_FORM_LEVEL = 5;
const QUALIFIER_RACES = 4;
const SEASON_POINTS = [15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 0];
const PLAYOFF_ROUNDS = [
  { name: 'QUARTERFINALS', advance: 2, prize: 28 },
  { name: 'SEMIFINALS', advance: 2, prize: 65 },
  { name: 'CHAMPIONSHIP', advance: 1, prize: 180 },
];
const TRACK_LENGTH = 3800;
const VENUES = [
  {
    id: 'meadow', name: 'MEADOW', atmosphere: 'SUNNY BREEZE', icon: '🌿', background: 'assets/track-bg.webp', trackLength: TRACK_LENGTH,
    sky: ['#56c8ff', '#9bd851'], track: ['rgba(180,111,54,.98)', 'rgba(151,82,39,.98)', 'rgba(119,62,35,.98)'],
    laneShade: 'rgba(255,214,150,.055)', divider: 'rgba(255,235,190,.62)', rail: 'rgba(255,210,130,.34)',
  },
  {
    id: 'garden', name: 'MOONLIT GARDEN', atmosphere: 'FIREFLY GLOW', icon: '🌙', background: 'assets/venue-moonlit-garden.webp', trackLength: TRACK_LENGTH,
    sky: ['#192e78', '#426c91'], track: ['rgba(94,75,139,.98)', 'rgba(66,70,125,.98)', 'rgba(43,66,99,.98)'],
    laneShade: 'rgba(147,220,226,.09)', divider: 'rgba(207,224,255,.72)', rail: 'rgba(135,239,220,.6)',
  },
  {
    id: 'canyon', name: 'CANYON', atmosphere: 'GOLDEN WIND', icon: '🌵', background: 'assets/venue-sunrise-canyon.webp', trackLength: Math.round(TRACK_LENGTH * 1.16),
    sky: ['#70d2ee', '#f2ad62'], track: ['rgba(165,75,48,.98)', 'rgba(132,59,51,.98)', 'rgba(91,52,58,.98)'],
    laneShade: 'rgba(255,200,118,.09)', divider: 'rgba(255,224,174,.7)', rail: 'rgba(255,187,104,.56)',
  },
];
const STRATEGIES = [
  { id: 'balanced', name: 'Balanced', icon: '⚖️', detail: 'Reliable speed and energy.' },
  { id: 'faststart', name: 'Fast Start', icon: '🚀', detail: 'Big opening kick; burns energy.' },
  { id: 'endurance', name: 'Endurance', icon: '🛡️', detail: 'Save energy for the whole race.' },
  { id: 'draft', name: 'Draft & Dash', icon: '💨', detail: 'Chase close rivals for a tow.' },
  { id: 'finalsurge', name: 'Final Surge', icon: '🔥', detail: 'Save a burst for the home stretch.' },
];
const PERFECT_BOOST_WINDOW = { start: 0.72, end: 0.84, power: 1.45, extraDuration: 0.32 };
const CAMPAIGN_CUPS = [
  {
    id: 'meadow-cup', name: 'MEADOW CUP', short: 'MEADOW CUP', icon: '🌿',
    story: 'The tour opens beneath the sunlit hedgerows. Make the early heats count and earn your place among the playoff field.',
    objective: 'Finish in the top three in two qualifier races.', target: 2, reward: 35,
  },
  {
    id: 'moonlit-cup', name: 'MOONLIT GARDEN INVITATIONAL', short: 'MOONLIT CUP', icon: '🌙',
    story: 'Fireflies mark the night circuit. Patience and perfect timing can turn a close race into a signature win.',
    objective: 'Land three perfect boosts during this cup.', target: 3, reward: 35,
  },
  {
    id: 'canyon-crown', name: 'CANYON CROWN', short: 'CANYON CROWN', icon: '🌵',
    story: 'The final climb is longer, faster, and exposed to the golden wind. Take a heat at the canyon to claim the crown.',
    objective: 'Win at least one heat at the Canyon venue.', target: 1, reward: 50,
  },
];

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const ui = document.getElementById('ui');
const hud = document.getElementById('hud');
const musicToggle = document.getElementById('music-toggle');
const soundToggle = document.getElementById('sound-toggle');
const images = {};

function focusCurrentScreen() {
  const target = ui.querySelector('.panel') || ui.querySelector('#boost-button');
  if (!target) return;
  if (target.classList.contains('panel')) target.tabIndex = -1;
  target.focus({ preventScroll: true });
}

ui.addEventListener('click', (event) => {
  const source = event.target instanceof Element ? event.target.closest('button') : null;
  if (!source) return;
  if (!source.matches('.creature-card, #train-button, #boost-button')) beep(520, 0.045);
  requestAnimationFrame(() => {
    if (!source.isConnected && !ui.contains(document.activeElement)) focusCurrentScreen();
  });
});
function loadImage(src) {
  const image = new Image();
  image.src = src;
  return image;
}
VENUES.forEach((venue) => { images[venue.id] = loadImage(venue.background); });
CREATURES.forEach((creature) => { images[creature.id] = loadImage(creature.img); });

let musicMuted = false;
let soundMuted = false;
try {
  const audioSettings = JSON.parse(localStorage.getItem('creatureRunAudio') || 'null');
  if (audioSettings && typeof audioSettings === 'object') {
    musicMuted = audioSettings.musicMuted === true;
    soundMuted = audioSettings.soundMuted === true;
  }
} catch {
  // Audio preferences are optional; continue with sound enabled if storage is unavailable.
}
const music = new Audio('assets/audio/race-music.mp3');
music.loop = true;
music.volume = Math.max(0, Math.min(1, 0.45));
music.muted = musicMuted;
const fanfare = new Audio('assets/audio/win-fanfare.mp3');
fanfare.volume = Math.max(0, Math.min(1, 0.72));
fanfare.muted = soundMuted;
let audioCtx = null;
let musicUnlocked = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    music.pause();
    fanfare.pause();
  } else if (musicUnlocked && !musicMuted && state !== 'paused') {
    music.play().catch(() => {});
  }
});
function updateAudioToggles() {
  musicToggle.textContent = musicMuted ? '♫ MUSIC OFF' : '♫ MUSIC ON';
  musicToggle.setAttribute('aria-pressed', String(musicMuted));
  musicToggle.setAttribute('aria-label', musicMuted ? 'Unmute music' : 'Mute music');
  soundToggle.textContent = soundMuted ? '🔇 SFX OFF' : '🔊 SFX ON';
  soundToggle.setAttribute('aria-pressed', String(soundMuted));
  soundToggle.setAttribute('aria-label', soundMuted ? 'Unmute game sounds' : 'Mute game sounds');
}
function persistAudioSettings() {
  try {
    localStorage.setItem('creatureRunAudio', JSON.stringify({ musicMuted, soundMuted }));
  } catch {
    // Keep the toggles working for this session if storage is unavailable.
  }
}
musicToggle.onclick = () => {
  musicMuted = !musicMuted;
  music.muted = musicMuted;
  if (!musicMuted) {
    musicUnlocked = true;
    if (!document.hidden) music.play().catch(() => {});
  }
  persistAudioSettings();
  updateAudioToggles();
};
soundToggle.onclick = () => {
  soundMuted = !soundMuted;
  fanfare.muted = soundMuted;
  persistAudioSettings();
  updateAudioToggles();
};
updateAudioToggles();
function beep(frequency, duration = 0.08) {
  if (soundMuted) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  audioCtx = audioCtx || new AudioContextClass();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  const oscillator = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(frequency * (0.96 + Math.random() * 0.08), audioCtx.currentTime);
  gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.12, audioCtx.currentTime + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  oscillator.connect(gain).connect(audioCtx.destination);
  oscillator.start();
  oscillator.stop(audioCtx.currentTime + duration);
}

const defaultSave = { points: 100, owned: ['fox', 'turtle'], wins: 0, titles: 0, campaignCup: 0, campaignTours: 0, totalRaces: 0, podiums: 0, contractsWon: 0, personalBests: {}, activeCampaign: null };
let save;
try {
  const stored = JSON.parse(localStorage.getItem('creatureRun') || 'null');
  save = stored && typeof stored === 'object' && !Array.isArray(stored)
    ? { ...defaultSave, ...stored }
    : { ...defaultSave };
} catch {
  save = { ...defaultSave };
}
function safeCount(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : fallback;
}
save.points = safeCount(save.points, defaultSave.points);
save.wins = safeCount(save.wins);
save.titles = safeCount(save.titles);
save.campaignCup = Math.min(CAMPAIGN_CUPS.length - 1, safeCount(save.campaignCup));
save.campaignTours = safeCount(save.campaignTours);
save.totalRaces = safeCount(save.totalRaces);
save.podiums = safeCount(save.podiums);
save.contractsWon = safeCount(save.contractsWon);
const savedBests = save.personalBests && typeof save.personalBests === 'object' ? save.personalBests : {};
save.personalBests = Object.fromEntries(CREATURES.map((entry) => [entry.id, Object.fromEntries(VENUES.map((venue) => {
  const best = Number(savedBests[entry.id]?.[venue.id]);
  return [venue.id, Number.isFinite(best) && best > 0 ? best : 0];
}))]));
save.owned = Array.isArray(save.owned)
  ? [...new Set([...save.owned.filter((id) => CREATURES.some((entry) => entry.id === id)), 'fox', 'turtle'])]
  : [...defaultSave.owned];
function persist() {
  try {
    if (playoff?.active) {
      save.activeCampaign = {
        pickedId,
        venueHeat,
        pendingBet: campaignBetInProgress ? bet : 0,
        raceInProgress: campaignBetInProgress,
        playoff: JSON.parse(JSON.stringify(playoff)),
      };
    } else if (playoff && !playoff.active) {
      save.activeCampaign = null;
    }
    localStorage.setItem('creatureRun', JSON.stringify(save));
  } catch {
    // Keep the current session playable if storage is full or unavailable.
  }
}

let state = 'menu';
let pickedId = save.owned.includes('fox') ? 'fox' : save.owned[0];
let trainingBonus = { speed: 0, stamina: 0, burst: 0 };
let bet = 10;
let strategy = 'balanced';
let playoff = null;
let venueHeat = 0;
let campaignBetInProgress = false;
let resumeCampaign = null;
let currentContract = null;
let playerRacePerfectBoosts = 0;
let currentVenue = VENUES[0];
let raceTrackLength = TRACK_LENGTH;
let racers = [];
let finishOrder = [];
let particles = [];
let floatingPopups = [];
let camX = 0;
let raceTime = 0;
let countdown = 3;
let raceStarted = false;
let goFlash = 0;
let boostEnergy = 42;
let lastHudUpdate = 0;
let trainingInterval = null;
let trainingTapHandler = null;
let screenShake = 0;
let hitStop = 0;
function triggerRaceImpact(shake = 1.5, freeze = 0) {
  screenShake = Math.max(screenShake, shake);
  hitStop = Math.max(hitStop, freeze);
}

function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  const width = Math.max(1, window.innerWidth);
  const height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}
window.addEventListener('resize', resize, { passive: true });
window.addEventListener('orientationchange', resize, { passive: true });
window.visualViewport?.addEventListener('resize', resize, { passive: true });
resize();

function updateHud() {
  hud.hidden = state !== 'race' && state !== 'paused';
  hud.innerHTML = `<span>⭐ ${save.points} pts</span><span>🏆 ${save.titles} titles</span><span>🥇 ${save.wins} wins</span>`;
}
function campaignCup(index = save.campaignCup) {
  return CAMPAIGN_CUPS[Math.max(0, Math.min(CAMPAIGN_CUPS.length - 1, index))];
}
function campaignObjectiveValue(run = playoff, cupIndex = run?.campaignCup ?? save.campaignCup) {
  if (!run) return 0;
  if (cupIndex === 0) return run.qualifierPodiums || 0;
  if (cupIndex === 1) return run.perfectBoosts || 0;
  return run.canyonWins || 0;
}
function campaignObjectiveComplete(run = playoff, cupIndex = run?.campaignCup ?? save.campaignCup) {
  return campaignObjectiveValue(run, cupIndex) >= campaignCup(cupIndex).target;
}
function campaignProgressMarkup(index = save.campaignCup) {
  return `<div class="campaign-steps" aria-label="Three-cup Grand Circuit campaign">${CAMPAIGN_CUPS.map((cup, i) => `<div class="campaign-step ${i < index ? 'complete' : i === index ? 'current' : ''}"><span>${i < index ? '✓' : cup.icon}</span><small>${cup.short}</small></div>`).join('')}</div>`;
}
function campaignBriefMarkup(run = playoff, cupIndex = run?.campaignCup ?? save.campaignCup) {
  const cup = campaignCup(cupIndex);
  const progress = Math.min(cup.target, campaignObjectiveValue(run, cupIndex));
  return `<div class="campaign-brief"><div class="campaign-brief-heading"><span>${cup.icon} CAMPAIGN CHALLENGE</span><b>${progress}/${cup.target}</b></div><strong>${cup.objective}</strong><small>Earn ${cup.reward} bonus points when you capture this cup. Venue rotation still visits Meadow, Moonlit Garden, and Canyon.</small></div>`;
}
function raceContracts() {
  const activeEntrants = (playoff?.entrants || CREATURES.map((entry) => entry.id)).filter((id) => id !== pickedId);
  const standingsOrder = sortedStandings().map((row) => row.creature.id);
  activeEntrants.sort((a, b) => {
    const rankA = standingsOrder.indexOf(a);
    const rankB = standingsOrder.indexOf(b);
    return (rankA < 0 ? Infinity : rankA) - (rankB < 0 ? Infinity : rankB) || creature(a).name.localeCompare(creature(b).name);
  });
  const rival = creature(activeEntrants[0] || CREATURES.find((entry) => entry.id !== pickedId)?.id || CREATURES[0].id);
  return [
    { id: 'podium', name: 'PODIUM PUSH', detail: 'Finish in the top 3.', reward: 8 },
    { id: 'perfect', name: 'PERFECT TIMING', detail: 'Land a perfect boost at 72–84%.', reward: 10 },
    { id: 'rival', name: `RIVAL DUEL · ${rival.name.toUpperCase()}`, detail: `Finish ahead of ${rival.name}.`, reward: 12, rivalId: rival.id },
  ];
}
function raceContractComplete(contract, place, order = finishOrder) {
  if (!contract) return false;
  if (contract.id === 'podium') return place > 0 && place <= 3;
  if (contract.id === 'perfect') return playerRacePerfectBoosts > 0;
  const playerIndex = order.findIndex((racer) => racer.isPlayer);
  const rivalIndex = order.findIndex((racer) => racer.c.id === contract.rivalId);
  return playerIndex >= 0 && rivalIndex >= 0 && playerIndex < rivalIndex;
}
function normalizeCampaignResume(candidate) {
  if (!candidate || typeof candidate !== 'object' || !candidate.playoff || typeof candidate.playoff !== 'object') return null;
  const raw = candidate.playoff;
  const validIds = new Set(CREATURES.map((entry) => entry.id));
  if (!['season', 'playoffs'].includes(raw.phase) || !Array.isArray(raw.entrants)) return null;
  const entrants = [...new Set(raw.entrants.filter((id) => validIds.has(id)))];
  if (!entrants.length) return null;
  const picked = validIds.has(candidate.pickedId) && save.owned.includes(candidate.pickedId) ? candidate.pickedId : save.owned[0];
  if (raw.phase === 'season' && !entrants.includes(picked)) return null;
  if (raw.phase === 'playoffs' && !entrants.includes(picked) && !(Array.isArray(raw.byeEntrants) && raw.byeEntrants.includes(picked))) return null;
  const interruptedRace = candidate.raceInProgress === true || safeCount(candidate.pendingBet) > 0;
  const standings = Object.fromEntries(CREATURES.map((entry) => {
    const row = raw.standings?.[entry.id] || {};
    return [entry.id, { points: safeCount(row.points), wins: safeCount(row.wins), firsts: safeCount(row.firsts) }];
  }));
  const cupIndex = Math.min(CAMPAIGN_CUPS.length - 1, safeCount(raw.campaignCup));
  return {
    pickedId: picked,
    venueHeat: Math.max(0, safeCount(candidate.venueHeat) - (interruptedRace ? 1 : 0)),
    pendingBet: Math.min(10, safeCount(candidate.pendingBet)),
    playoff: {
      ...raw,
      phase: raw.phase,
      campaignCup: cupIndex,
      seasonRound: Math.min(QUALIFIER_RACES - 1, safeCount(raw.seasonRound)),
      round: Math.min(PLAYOFF_ROUNDS.length - 1, safeCount(raw.round)),
      entrants,
      standings,
      results: Array.isArray(raw.results) ? raw.results : [],
      perfectBoosts: safeCount(raw.perfectBoosts),
      qualifierPodiums: safeCount(raw.qualifierPodiums),
      canyonWins: safeCount(raw.canyonWins),
      contractsCompleted: safeCount(raw.contractsCompleted),
      racesCompleted: safeCount(raw.racesCompleted),
      active: true,
      trained: false,
      aiTraining: raw.aiTraining && typeof raw.aiTraining === 'object' ? raw.aiTraining : {},
      byeEntrants: Array.isArray(raw.byeEntrants) ? raw.byeEntrants.filter((id) => validIds.has(id)) : [],
      seeds: Array.isArray(raw.seeds) ? raw.seeds.filter((id) => validIds.has(id)) : [],
    },
  };
}
function creature(id) {
  return CREATURES.find((entry) => entry.id === id) || CREATURES[0];
}
function tierClass(entry) {
  return `tier-${AI_TIERS[entry.tier].short.toLowerCase()}`;
}

function rivalFormLevel() {
  return Math.min(MAX_RIVAL_FORM_LEVEL, Math.floor(save.wins / RIVAL_WINS_PER_FORM_LEVEL));
}

function aiTrainingFor(entry) {
  const tier = AI_TIERS[entry.tier];
  const baseTaps = tier.minTaps + Math.floor(Math.random() * (tier.maxTaps - tier.minTaps + 1));
  const taps = baseTaps + rivalFormLevel();
  return {
    taps,
    speed: Math.min(0.55, taps * 0.018),
    stamina: Math.min(14, taps * 0.4),
    burst: Math.min(20, taps * 0.55),
  };
}

function sortedStandings() {
  if (!playoff?.standings) return [];
  return CREATURES.map((entry) => ({ creature: entry, ...playoff.standings[entry.id] }))
    .sort((a, b) => b.points - a.points || b.firsts - a.firsts || b.wins - a.wins || a.creature.name.localeCompare(b.creature.name));
}

function cardMarkup(entry) {
  const owned = save.owned.includes(entry.id);
  const selected = entry.id === pickedId;
  return `<button type="button" class="creature-card ${selected ? 'selected' : ''} ${owned ? '' : 'locked'}" data-id="${entry.id}" aria-pressed="${selected}" aria-label="${entry.name}, ${AI_TIERS[entry.tier].label}, ${owned ? 'owned' : `${entry.cost} points to unlock`}">
    <span class="creature-art"><img src="${entry.img}" alt="" decoding="async"></span>
    <span class="creature-name">${entry.name}</span>
    <span class="tier-badge ${tierClass(entry)}">${AI_TIERS[entry.tier].label}</span>
    <span class="stats-line">SPD ${entry.stats.speed} · END ${entry.stats.stamina} · BURST ${entry.stats.burst}</span>
    <span class="ability-line">✨ ${entry.ability}</span>
    <span class="creature-cost">${owned ? (selected ? '⭐ SELECTED' : '✓ READY') : `🔒 ${entry.cost} pts`}</span>
  </button>`;
}

function showMenu() {
  state = 'menu';
  ui.className = '';
  updateHud();
  const currentCup = campaignCup();
  const campaignAction = resumeCampaign
    ? `<button class="primary-button" id="resume-campaign">RESUME ${campaignCup(resumeCampaign.playoff.campaignCup).short} <span>→</span></button><button class="secondary-button" id="start-playoffs">START A FRESH CUP</button>`
    : `<button class="primary-button" id="start-playoffs">ENTER ${currentCup.short} <span>→</span></button>`;
  ui.innerHTML = `<section class="panel roster-panel">
    <div class="eyebrow">THE GRAND CREATURE LEAGUE</div><h1>CREATURE <span>RUN</span></h1>
    <p class="intro">Choose a racer, train for five seconds, then plan your strategy and bet. Time BOOST at 72–84% for a perfect surge; pause with ESC or P.</p>
    <div class="league-strip"><span>⭐ ${save.points} league points</span><span>🥇 ${save.wins} race wins</span><span>📊 ${save.totalRaces} heats · ${save.podiums} podiums</span><span>🎯 ${save.contractsWon} contracts</span><span>🔥 Rival form ${rivalFormLevel() + 1}/${MAX_RIVAL_FORM_LEVEL + 1}</span><span>🏆 ${save.titles} titles</span><span>🗺️ ${save.campaignTours} Grand Circuit${save.campaignTours === 1 ? '' : 's'} completed</span></div>
    <section class="campaign-board"><div class="campaign-kicker">THE GRAND CIRCUIT · ${save.campaignTours ? `TOUR ${save.campaignTours + 1}` : 'YOUR FIRST TOUR'}</div><h2>${currentCup.icon} ${currentCup.name}</h2><p>${currentCup.story}</p>${campaignProgressMarkup()}<div class="campaign-format">4 qualifiers → playoffs → cup championship. Win the title to unlock the next chapter. Meadow, Moonlit Garden, and Canyon rotate throughout the tour; progress autosaves between heats.</div>${campaignBriefMarkup(resumeCampaign?.playoff || null, resumeCampaign?.playoff.campaignCup ?? save.campaignCup)}</section>
    <h2 class="section-title">PICK YOUR RACER <small>12 creatures · gray, blue and red skill tiers</small></h2>
    <div class="creature-grid">${CREATURES.map(cardMarkup).join('')}</div>
    <div class="menu-actions"><div class="picked-summary" id="picked-summary"></div><div class="campaign-actions">${campaignAction}</div></div>
  </section>`;
  ui.querySelectorAll('.creature-card').forEach((card) => {
    card.onclick = () => {
      const selected = creature(card.dataset.id);
      if (!save.owned.includes(selected.id)) {
        if (save.points < selected.cost) {
          beep(180, 0.12);
          const summary = ui.querySelector('#picked-summary');
          if (summary) summary.textContent = `Need ${selected.cost - save.points} more points to unlock ${selected.name}.`;
          return;
        }
        save.points -= selected.cost;
        save.owned.push(selected.id);
        persist();
        beep(880, 0.1);
      }
      pickedId = selected.id;
      beep(620, 0.06);
      showMenu();
      ui.querySelector(`[data-id="${selected.id}"]`)?.focus({ preventScroll: true });
    };
  });
  const pickedBests = VENUES.map((venue) => {
    const record = save.personalBests[pickedId]?.[venue.id] || 0;
    return `${venue.icon} ${record ? `${record.toFixed(2)}s` : '—'}`;
  }).join(' · ');
  ui.querySelector('#picked-summary').innerHTML = `Selected: <b>${creature(pickedId).name}</b> · ${AI_TIERS[creature(pickedId).tier].label} · ✨ ${creature(pickedId).ability}<small class="picked-records">COURSE PBs · ${pickedBests}</small>`;
  const startButton = ui.querySelector('#start-playoffs');
  if (startButton) startButton.onclick = startPlayoffs;
  const resumeButton = ui.querySelector('#resume-campaign');
  if (resumeButton) resumeButton.onclick = resumeCampaignRun;
}

function startPlayoffs() {
  if (resumeCampaign) {
    save.points += resumeCampaign.pendingBet;
    venueHeat = resumeCampaign.venueHeat;
  }
  resumeCampaign = null;
  campaignBetInProgress = false;
  save.activeCampaign = null;
  playoff = {
    phase: 'season',
    campaignCup: save.campaignCup,
    seasonRound: 0,
    round: 0,
    entrants: CREATURES.map((entry) => entry.id),
    standings: Object.fromEntries(CREATURES.map((entry) => [entry.id, { points: 0, wins: 0, firsts: 0 }])),
    results: [],
    perfectBoosts: 0,
    qualifierPodiums: 0,
    canyonWins: 0,
    contractsCompleted: 0,
    racesCompleted: 0,
    active: true,
    trained: false,
    aiTraining: {},
    byeEntrants: [],
    seeds: [],
  };
  persist();
  showStageIntro();
}

function resumeCampaignRun() {
  if (!resumeCampaign) return startPlayoffs();
  const run = resumeCampaign;
  resumeCampaign = null;
  pickedId = run.pickedId;
  venueHeat = run.venueHeat;
  playoff = run.playoff;
  campaignBetInProgress = false;
  if (run.pendingBet > 0) save.points += run.pendingBet;
  persist();
  updateHud();
  showStageIntro();
}

function contestantMarkup(entry, index, seed) {
  const player = entry.id === pickedId;
  const label = seed ? `SEED ${seed}` : AI_TIERS[entry.tier].label;
  return `<div class="stage-racer ${player ? 'you' : ''}"><img src="${entry.img}" alt=""><b>${entry.name}</b><small class="tier-label ${tierClass(entry)}">${player ? 'YOUR CHAMPION · ' : ''}${label}</small></div>`;
}

function showByeIntro() {
  const byes = playoff.byeEntrants.map((id) => creature(id));
  const quarterfinalists = playoff.entrants.map((id) => creature(id));
  ui.innerHTML = `<section class="panel stage-panel">
    <div class="eyebrow">PLAYOFF BRACKET · FIRST ROUND</div><h1>YOUR SEED GETS A BYE</h1>
    <p class="intro">You earned a top-two seed in the season, so your champion advances straight to the semifinals.</p>
    <h2 class="section-title">SEMIFINAL BYES <small>Top 2 season seeds</small></h2>
    <div class="stage-contestants">${byes.map((entry, i) => contestantMarkup(entry, i, playoff.seeds.indexOf(entry.id) + 1)).join('')}</div>
    <h2 class="section-title">QUARTERFINAL FIELD <small>Two will join you in the semifinals</small></h2>
    <div class="stage-contestants">${quarterfinalists.map((entry, i) => contestantMarkup(entry, i, playoff.seeds.indexOf(entry.id) + 1)).join('')}</div>
    <p class="bracket-note">The quarterfinal is simulated while you rest. Your next playable race is the semifinals.</p>
    <button class="primary-button" id="reveal-quarterfinals">REVEAL QUARTERFINAL RESULTS <span>→</span></button>
  </section>`;
  ui.querySelector('#reveal-quarterfinals').onclick = () => {
    const candidates = playoff.entrants.map((id) => {
      const entry = creature(id);
      const training = aiTrainingFor(entry);
      const rating = entry.stats.speed * 0.42 + entry.stats.stamina * 0.14 + entry.stats.burst * 0.14 + entry.stats.grit * 0.12
        + training.speed * 28 + training.stamina * 0.07 + training.burst * 0.04 + (Math.random() - 0.5) * 2;
      return { id, rating };
    });
    const winners = [[candidates[0], candidates[3]], [candidates[1], candidates[2]]]
      .map((match) => match.sort((a, b) => b.rating - a.rating)[0].id);
    playoff.quarterfinalWinners = winners;
    playoff.entrants = [...playoff.byeEntrants, ...winners];
    playoff.round = 1;
    ui.innerHTML = `<section class="panel stage-panel"><div class="eyebrow">QUARTERFINAL RESULTS</div><h1>SEMIFINALISTS SET!</h1>
      <p class="intro">Your top-two seed joins the two quarterfinal winners. Time to race for a place in the championship.</p>
      <div class="stage-contestants">${winners.map((id) => contestantMarkup(creature(id), 0, playoff.seeds.indexOf(id) + 1)).join('')}</div>
      <button class="primary-button" id="continue-semifinals">CONTINUE TO SEMIFINALS <span>→</span></button></section>`;
    ui.querySelector('#continue-semifinals').onclick = showStageIntro;
  };
}

function showStageIntro() {
  state = 'stage';
  ui.className = '';
  updateHud();
  persist();
  const cup = campaignCup(playoff.campaignCup);
  if (playoff.phase === 'season') {
    const standings = sortedStandings();
    const playerRank = standings.findIndex((row) => row.creature.id === pickedId) + 1;
    const leaders = standings.slice(0, 6).map((row, index) => `<span class="standing-chip"><b>${index + 1}</b> ${row.creature.name} · ${row.points} pts</span>`).join('');
    const rivals = playoff.entrants.map((id) => creature(id));
    ui.innerHTML = `<section class="panel stage-panel season-stage">
      <div class="eyebrow">${cup.icon} ${cup.name} · TOUR ${save.campaignTours + 1} · QUALIFIER ${playoff.seasonRound + 1} OF ${QUALIFIER_RACES}</div><h1>QUALIFY FOR PLAYOFFS</h1>
      <p class="intro">${cup.story}</p>${campaignBriefMarkup(playoff, playoff.campaignCup)}
      <div class="season-cutline"><b>PLAYOFF CUT LINE · TOP 6</b><div>${leaders}</div><strong>YOUR SEED: #${playerRank} · ${standings.find((row) => row.creature.id === pickedId)?.points || 0} pts</strong></div>
      <h2 class="section-title">TODAY'S FIELD <small>Everyone is in the season</small></h2>
      <div class="stage-contestants season-field">${rivals.map((entry, i) => contestantMarkup(entry, i)).join('')}</div>
      <div class="ability-callout"><b>${creature(pickedId).ability}</b><span>${creature(pickedId).skill}</span></div>
      <p class="bracket-note">Train before every race. Rival tiers set their training; gray is casual, blue is solid, and red brings the most juice. The whole field sharpens every two career wins (form ${rivalFormLevel() + 1}/${MAX_RIVAL_FORM_LEVEL + 1}).</p>
      <button class="primary-button" id="train-start">TRAIN FOR QUALIFIER ${playoff.seasonRound + 1} <span>→</span></button>
    </section>`;
    ui.querySelector('#train-start').onclick = startTraining;
    return;
  }

  if (playoff.round === 0 && !playoff.entrants.includes(pickedId)) {
    showByeIntro();
    return;
  }

  const round = PLAYOFF_ROUNDS[playoff.round];
  const rivals = playoff.entrants.map((id) => creature(id));
  ui.innerHTML = `<section class="panel stage-panel">
    <div class="eyebrow">${cup.icon} ${cup.name} · TOUR ${save.campaignTours + 1} · PLAYOFF ${playoff.round + 1} OF 3${playoff.round === 0 ? ' · SEEDS 1–2 HAVE A BYE' : ''}</div><h1>${round.name}</h1>
    <p class="intro">${playoff.round === 2 ? 'Win the championship and claim this campaign cup!' : `Top ${round.advance} advance${playoff.round === 0 ? ' to the semifinals' : ' to the next round'}.`}</p>
    ${campaignBriefMarkup(playoff, playoff.campaignCup)}
    <div class="stage-contestants">${rivals.map((entry) => contestantMarkup(entry, 0, playoff.seeds.indexOf(entry.id) + 1)).join('')}</div>
    <div class="ability-callout"><b>${creature(pickedId).ability}</b><span>${creature(pickedId).skill}</span></div>
    <p class="bracket-note">Train before the heat, choose a strategy, then time your BOOST. Creature base stats stay fixed; only this race's training gives a temporary boost.</p>
    <button class="primary-button" id="train-start">TRAIN FOR ${round.name} <span>→</span></button>
  </section>`;
  ui.querySelector('#train-start').onclick = startTraining;
}

function startTraining() {
  musicUnlocked = true;
  music.play().catch(() => {});
  state = 'train';
  ui.className = '';
  trainingBonus = { speed: 0, stamina: 0, burst: 0 };
  let taps = 0;
  let time = 5;
  ui.innerHTML = `<section class="panel training-panel"><div class="eyebrow">5 SECOND POWER-UP</div><h1>TRAIN YOUR RACER</h1>
    <p class="intro">Tap fast! Training gives this creature a speed and stamina boost for the heat.</p>
    <div class="training-readout" id="training-readout"><b>5.0</b><span>SECONDS</span><i>0 taps</i></div>
    <button type="button" class="train-button" id="train-button" aria-label="Tap repeatedly to train your creature">💪 &nbsp; TRAIN!</button>
    <div class="tap-hint">TAP OR CLICK AS FAST AS YOU CAN</div></section>`;
  const label = ui.querySelector('#training-readout');
  const trainButton = ui.querySelector('#train-button');
  function registerTrainingTap() {
    if (time <= 0 || state !== 'train') return;
    taps++;
    beep(350 + Math.min(600, taps * 13), 0.045);
    label.querySelector('b').textContent = `${time.toFixed(1)}`;
    label.querySelector('i').textContent = `${taps} taps`;
  }
  trainButton.onpointerdown = (event) => {
    event.preventDefault();
    registerTrainingTap();
  };
  trainButton.onclick = (event) => {
    if (event.detail === 0) registerTrainingTap();
  };
  trainingTapHandler = registerTrainingTap;
  trainButton.focus({ preventScroll: true });
  if (trainingInterval) clearInterval(trainingInterval);
  trainingInterval = window.setInterval(() => {
    time = Math.max(0, time - 0.1);
    label.querySelector('b').textContent = time.toFixed(1);
    label.querySelector('i').textContent = `${taps} taps`;
    if (time <= 0) {
      clearInterval(trainingInterval);
      trainingInterval = null;
      trainingTapHandler = null;
      trainingBonus.speed = Math.min(0.55, taps * 0.018);
      trainingBonus.stamina = Math.min(14, taps * 0.4);
      trainingBonus.burst = Math.min(20, taps * 0.55);
      playoff.aiTraining = Object.fromEntries(playoff.entrants
        .filter((id) => id !== pickedId)
        .map((id) => [id, aiTrainingFor(creature(id))]));
      playoff.trained = true;
      showBet(taps);
    }
  }, 100);
}

function showBet(taps) {
  state = 'bet';
  ui.className = '';
  strategy = 'balanced';
  bet = Math.min(10, save.points);
  const roundLabel = playoff.phase === 'season'
    ? `QUALIFIER ${playoff.seasonRound + 1} OF ${QUALIFIER_RACES}`
    : PLAYOFF_ROUNDS[playoff.round].name;
  const rewardLabel = playoff.phase === 'season'
    ? 'Finish high to earn season points; top six qualify for playoffs.'
    : `Advancing earns ${PLAYOFF_ROUNDS[playoff.round].prize} points.`;
  const upcomingVenue = VENUES[venueHeat % VENUES.length];
  const venueCourseNote = upcomingVenue.trackLength > TRACK_LENGTH
    ? `LONG COURSE · ${upcomingVenue.trackLength.toLocaleString()} track units · Endurance conserves stamina.`
    : `STANDARD COURSE · ${upcomingVenue.trackLength.toLocaleString()} track units · Bonus boost window at 72–84%.`;
  const cup = campaignCup(playoff.campaignCup);
  const contracts = raceContracts();
  let chosenContractId = 'podium';
  const currentRivalLevel = rivalFormLevel() + 1;
  const winsToRivalRise = rivalFormLevel() >= MAX_RIVAL_FORM_LEVEL
    ? 'Rivals are at max form.'
    : `${RIVAL_WINS_PER_FORM_LEVEL - (save.wins % RIVAL_WINS_PER_FORM_LEVEL)} win(s) until the field sharpens.`;
  function render(focusSelector = null) {
    const selectedContract = contracts.find((entry) => entry.id === chosenContractId) || contracts[0];
    currentContract = selectedContract;
    ui.innerHTML = `<section class="panel bet-panel"><div class="eyebrow">${roundLabel} · ${playoff.entrants.length} RACERS</div><h1>SET YOUR GAME PLAN</h1>
      <p class="intro">Your training: ${taps} taps · +${trainingBonus.speed.toFixed(2)} speed · +${Math.round(trainingBonus.stamina)} stamina. Rival form ${currentRivalLevel}/${MAX_RIVAL_FORM_LEVEL + 1} · ${winsToRivalRise}</p>
      <div class="ability-callout compact"><b>✨ ${creature(pickedId).ability}</b><span>${creature(pickedId).skill}</span></div>
      <div class="venue-brief ${upcomingVenue.id}"><span class="venue-brief-icon">${upcomingVenue.icon}</span><div><b>UP NEXT · ${upcomingVenue.name}</b><small>${upcomingVenue.atmosphere} · ${venueCourseNote}</small></div></div>
      <div class="campaign-race-note"><b>${cup.icon} ${cup.short} CHALLENGE</b><span>${campaignObjectiveValue(playoff, playoff.campaignCup)}/${cup.target} · ${cup.objective}</span></div>
      <h2 class="section-title">CHOOSE A RACE CONTRACT <small>One goal · bonus league points</small></h2>
      <div class="contract-grid">${contracts.map((contract) => `<button type="button" class="contract-card ${chosenContractId === contract.id ? 'active' : ''}" data-contract="${contract.id}" aria-pressed="${chosenContractId === contract.id}" aria-label="${contract.name}, ${contract.detail}, reward ${contract.reward} points"><b>${contract.name}</b><small>${contract.detail}</small><span>+${contract.reward} PTS</span></button>`).join('')}</div>
      <h2 class="section-title">CHOOSE YOUR RACE STRATEGY</h2>
      <div class="strategy-grid">${STRATEGIES.map((entry) => `<button type="button" class="strategy-card ${strategy === entry.id ? 'active' : ''}" data-strategy="${entry.id}" aria-pressed="${strategy === entry.id}"><b>${entry.icon} ${entry.name}</b><small>${entry.detail}</small></button>`).join('')}</div>
      <div class="bet-row"><div><h2>BET ON YOUR CHAMPION</h2><p>Pick 1st to win a 4× total return.</p></div><div class="bet-control"><button type="button" id="bet-down" aria-label="Lower bet">−</button><b>${bet} <small>PTS</small></b><button type="button" id="bet-up" aria-label="Raise bet">+</button></div></div>
      <p class="point-note">You have ${save.points} points · ${rewardLabel}</p>
      <button class="primary-button" id="race-button">🏁 &nbsp; RACE THIS HEAT <span>→</span></button></section>`;
    ui.querySelectorAll('.contract-card').forEach((card) => {
      card.onclick = () => { chosenContractId = card.dataset.contract; render(`[data-contract="${chosenContractId}"]`); };
    });
    ui.querySelectorAll('.strategy-card').forEach((card) => {
      card.onclick = () => { strategy = card.dataset.strategy; render(`[data-strategy="${strategy}"]`); };
    });
    ui.querySelector('#bet-down').onclick = () => { bet = Math.max(0, bet - 10); render('#bet-down'); };
    ui.querySelector('#bet-up').onclick = () => { bet = Math.min(save.points, bet + 10); render('#bet-up'); };
    ui.querySelector('#race-button').onclick = startRace;
    if (focusSelector) ui.querySelector(focusSelector)?.focus({ preventScroll: true });
  }
  render();
  focusCurrentScreen();
}

function createRacer(id, isPlayer) {
  const entry = creature(id);
  const aiBonus = isPlayer ? null : (playoff.aiTraining[id] || aiTrainingFor(entry));
  const modifier = isPlayer ? 1 : 1 + (Math.random() - 0.5) * 0.035;
  const speedTraining = isPlayer ? trainingBonus.speed : aiBonus.speed;
  const stamina = entry.stats.stamina + (isPlayer ? trainingBonus.stamina : aiBonus.stamina);
  const burst = entry.stats.burst + (isPlayer ? trainingBonus.burst : aiBonus.burst);
  return {
    c: entry,
    isPlayer,
    x: 85,
    baseSpeed: (4.15 + entry.stats.speed * 0.019 + speedTraining) * modifier,
    stamina: Math.max(18, stamina),
    burst,
    energy: 1,
    abilityTimer: 0,
    abilityCooldown: 1.3 + Math.random() * 1.8,
    abilityUsed: false,
    boostTimer: 0,
    boostPower: 1.05,
    hitFlash: 0,
    boostColor: '#ffd84a',
    boostName: '',
    finished: false,
    finishTime: 0,
    noiseSeed: Math.random() * 10,
    strategyUsed: false,
    lane: 0,
  };
}

function startRace() {
  if (!playoff || !playoff.active) return;
  currentVenue = VENUES[venueHeat % VENUES.length];
  raceTrackLength = currentVenue.trackLength;
  venueHeat++;
  campaignBetInProgress = true;
  save.points = Math.max(0, save.points - bet);
  persist();
  updateHud();
  racers = playoff.entrants.map((id) => createRacer(id, id === pickedId));
  for (let i = racers.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [racers[i], racers[j]] = [racers[j], racers[i]];
  }
  racers.forEach((racer, i) => { racer.lane = i; });
  const ram = racers.find((racer) => racer.c.id === 'ram');
  if (ram) { ram.boostTimer = 2.1; ram.boostColor = '#ffa83b'; ram.boostName = 'CHARGE'; }
  finishOrder = [];
  particles = [];
  floatingPopups = [];
  raceTime = 0;
  screenShake = 0;
  hitStop = 0;
  countdown = 3;
  raceStarted = false;
  goFlash = 0;
  camX = 0;
  boostEnergy = 42;
  playerRacePerfectBoosts = 0;
  if (!currentContract) currentContract = raceContracts()[0];
  lastHudUpdate = 0;
  renderRaceInterface();
}

function renderRaceInterface(focusBoost = false) {
  state = 'race';
  ui.className = 'race-ui';
  ui.dataset.venue = currentVenue.id;
  updateHud();
  const raceTitle = playoff.phase === 'season'
    ? `Q${playoff.seasonRound + 1}/${QUALIFIER_RACES}`
    : PLAYOFF_ROUNDS[playoff.round].name;
  const cup = campaignCup(playoff.campaignCup);
  const strategyLabel = STRATEGIES.find((entry) => entry.id === strategy) || STRATEGIES[0];
  ui.innerHTML = `<div class="race-topline"><b>🏆 ${cup.short} · ${raceTitle}</b><span class="venue-label" id="venue-label" role="status" aria-live="polite">${currentVenue.icon} ${currentVenue.name} · ${currentVenue.atmosphere}${currentVenue.trackLength > TRACK_LENGTH ? ' · LONG COURSE' : ''}</span><span id="race-place">GET READY</span><span id="race-rivals">${racers.length} IN THE HEAT</span><button type="button" class="pause-button" id="pause-button" aria-label="Pause race" title="Pause race (Escape or P)">Ⅱ</button></div>
    <div class="race-controls"><div class="energy-meter" role="meter" aria-label="Racer stamina" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><span>💚 STAMINA <b id="stamina-value">100%</b></span><i><em id="stamina-bar" style="width:100%"></em></i></div><div class="boost-meter"><span>⚡ BOOST <b id="boost-value">42%</b></span><i><em id="boost-bar" style="width:42%"></em></i></div><button class="boost-button" id="boost-button">⚡ BOOST!</button><small id="boost-tip">${strategyLabel.icon} ${strategyLabel.name} · Perfect boost between 72–84%</small><small id="contract-status">🎯 ${currentContract?.name || 'RACE CONTRACT'} · ${currentContract?.detail || 'Complete your chosen goal'} (+${currentContract?.reward || 0} pts)</small></div>`;
  const boostButton = ui.querySelector('#boost-button');
  boostButton.onpointerdown = (event) => { event.preventDefault(); firePlayerBoost(); };
  boostButton.onclick = (event) => { if (event.detail === 0) firePlayerBoost(); };
  ui.querySelector('#pause-button').onclick = pauseRace;
  if (focusBoost) boostButton.focus({ preventScroll: true });
}

function pauseRace() {
  if (state !== 'race') return;
  state = 'paused';
  music.pause();
  updateHud();
  ui.className = 'race-ui paused-ui';
  ui.innerHTML = `<div class="pause-overlay"><section class="panel pause-panel" role="dialog" aria-modal="true" aria-labelledby="pause-title"><div class="eyebrow">${currentVenue.icon} ${currentVenue.name} · ${raceTime.toFixed(1)}s</div><h1 id="pause-title">RACE PAUSED</h1><p class="intro">Your heat is frozen. Catch your breath, then jump back in.</p><button class="primary-button" id="resume-race">RESUME RACE <span>→</span></button><p class="pause-hint">Press ESC or P to resume</p></section></div>`;
  ui.querySelector('#resume-race').onclick = resumeRace;
  ui.querySelector('#resume-race').focus({ preventScroll: true });
}

function resumeRace() {
  if (state !== 'paused') return;
  renderRaceInterface(true);
  if (musicUnlocked && !musicMuted && !document.hidden) music.play().catch(() => {});
}

function firePlayerBoost() {
  const player = racers.find((racer) => racer.isPlayer);
  if (!player || state !== 'race' || !raceStarted || player.finished || boostEnergy < 34 || player.boostTimer > 0.15) {
    beep(180, 0.04);
    return;
  }
  const progress = player.x / raceTrackLength;
  const perfectBoost = progress >= PERFECT_BOOST_WINDOW.start && progress <= PERFECT_BOOST_WINDOW.end;
  if (perfectBoost) {
    playerRacePerfectBoosts++;
    if (playoff) playoff.perfectBoosts++;
  }
  player.hitFlash = perfectBoost ? 0.24 : 0.14;
  triggerRaceImpact(perfectBoost ? 4 : 1.8, perfectBoost ? 0.055 : 0.022);
  boostEnergy -= 34;
  player.boostTimer = 1.12 + player.burst / 260 + (perfectBoost ? PERFECT_BOOST_WINDOW.extraDuration : 0);
  player.boostPower = perfectBoost ? PERFECT_BOOST_WINDOW.power : 1.05;
  player.boostColor = perfectBoost ? '#8dffe8' : '#ffe14e';
  player.boostName = perfectBoost ? 'PERFECT BOOST' : 'PLAYER BOOST';
  beep(perfectBoost ? 1180 : 920, perfectBoost ? 0.2 : 0.16);
  addFloatingPopup(player, perfectBoost ? 'PERFECT BOOST!' : 'BOOST!', perfectBoost ? '#8dffe8' : '#fff17a');
  addBurstParticles(player, perfectBoost ? 16 : 9, perfectBoost ? '#8dffe8' : '#fff17a');
}
window.addEventListener('keydown', (event) => {
  if (event.code === 'Escape' || event.code === 'KeyP') {
    if (state === 'race') {
      event.preventDefault();
      pauseRace();
      return;
    }
    if (state === 'paused') {
      event.preventDefault();
      resumeRace();
      return;
    }
  }
  if (event.code === 'Space' && state === 'race') {
    if (event.repeat) return;
    const target = event.target;
    if (target instanceof Element && target.closest('button, a, input, textarea, select, [contenteditable="true"]')) return;
    event.preventDefault();
    firePlayerBoost();
  }
});

function addBurstParticles(racer, count, color) {
  for (let i = 0; i < count; i++) {
    const life = 0.32 + Math.random() * 0.36;
    particles.push({
      x: racer.x - 15 - Math.random() * 30,
      lane: racer.lane,
      y: 0,
      life,
      maxLife: life,
      size: 3 + Math.random() * 5,
      vx: -45 - Math.random() * 100,
      vy: (Math.random() - 0.5) * 56,
      color,
    });
  }
}

function updateParticles(dt) {
  particles.forEach((particle) => {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
  });
  particles = particles.filter((particle) => particle.life > 0);
}

function addFloatingPopup(racer, text, color = '#fff') {
  floatingPopups.push({ x: racer.x, lane: racer.lane, offset: 0, text, color, life: 0.9, maxLife: 0.9 });
  if (floatingPopups.length > 24) floatingPopups.shift();
}

function updateFloatingPopups(dt) {
  floatingPopups.forEach((popup) => {
    popup.life -= dt;
    popup.offset -= 40 * dt;
  });
  floatingPopups = floatingPopups.filter((popup) => popup.life > 0);
}

function useAbility(racer, duration, power, label, color) {
  racer.abilityTimer = duration;
  racer.hitFlash = 0.14;
  if (racer.isPlayer) {
    beep(680, 0.09);
    triggerRaceImpact(2, 0.025);
    addFloatingPopup(racer, label, color);
  }
  racer.abilityPower = power * (0.72 + racer.burst / 360);
  racer.boostColor = color;
  racer.boostName = label;
  addBurstParticles(racer, 5, color);
}

function updateCreatureAbility(racer, dt, leaderX, closestGap, progress) {
  const id = racer.c.id;
  if (id === 'turtle' || id === 'panda' || id === 'unicorn') return;
  racer.abilityCooldown -= dt;
  if (id === 'dragon' && progress >= 0.56 && !racer.abilityUsed) {
    racer.abilityUsed = true;
    useAbility(racer, 2.25, 1.42, 'DRAGONFIRE', '#ff7139');
  } else if (id === 'phoenix' && racer.energy < 0.68 && !racer.abilityUsed) {
    racer.abilityUsed = true;
    racer.energy = Math.min(1, racer.energy + 0.22);
    useAbility(racer, 1.5, 1.24, 'SECOND WIND', '#ffac42');
  } else if (id === 'ram' && racer.abilityCooldown <= 0) {
    racer.abilityCooldown = 999;
  } else if ((id === 'lizard' || id === 'otter') && leaderX - racer.x > (id === 'otter' ? 75 : 155) && closestGap < 510 && racer.abilityCooldown <= 0) {
    racer.abilityCooldown = id === 'otter' ? 1.8 : 2.25;
    useAbility(racer, 0.95, id === 'otter' ? 0.88 : 1.02, id === 'otter' ? 'RIVER DRAFT' : 'SLIPSTREAM', '#6ce9db');
  } else if (id === 'wolf' && leaderX - racer.x > 290 && racer.abilityCooldown <= 0) {
    racer.abilityCooldown = 3.3;
    useAbility(racer, 1.12, 1.16, 'PACK COMEBACK', '#ff677f');
  } else if (id === 'fox' && racer.abilityCooldown <= 0) {
    racer.abilityCooldown = 3.25 + Math.random() * 1.1;
    useAbility(racer, 0.92, 1.1, 'EMBER DASH', '#ff7739');
  } else if (id === 'bunny' && racer.abilityCooldown <= 0) {
    racer.abilityCooldown = 2.9;
    useAbility(racer, 0.74, 1.34, 'LIGHTNING HOP', '#d794ff');
  } else if (id === 'frog' && racer.abilityCooldown <= 0) {
    racer.abilityCooldown = 3.25;
    useAbility(racer, 0.78, 1.38, 'MEGA LEAP', '#7bea78');
  }
}

function updateRace(dt) {
  if (!raceStarted) {
    const before = Math.ceil(countdown);
    countdown -= dt;
    if (Math.ceil(countdown) < before && countdown > 0) beep(520, 0.12);
    if (countdown <= 0) {
      countdown = 0;
      raceStarted = true;
      goFlash = 0.72;
      beep(1020, 0.28);
    }
    return;
  }
  goFlash = Math.max(0, goFlash - dt);
  raceTime += dt;
  racers.forEach((racer) => { racer.hitFlash = Math.max(0, racer.hitFlash - dt); });
  const active = racers.filter((racer) => !racer.finished);
  const leaderX = Math.max(...racers.map((racer) => racer.x));
  for (const racer of active) {
    const progress = racer.x / raceTrackLength;
    const closestGap = Math.min(...racers.filter((other) => other !== racer).map((other) => Math.abs(other.x - racer.x)));
    const staminaScale = racer.c.id === 'turtle' ? 0.5 : racer.c.id === 'panda' ? 0.68 : 1;
    const energyFloor = racer.c.id === 'turtle' ? 0.63 : racer.c.id === 'panda' ? 0.69 : 0.47;
    let drainScale = staminaScale;
    if (racer.isPlayer && strategy === 'endurance') drainScale *= 0.68;
    if (racer.isPlayer && strategy === 'faststart' && raceTime < 2.1) drainScale *= 1.55;
    racer.energy = Math.max(energyFloor, racer.energy - dt * (0.032 * (72 / racer.stamina)) * drainScale);
    racer.abilityTimer = Math.max(0, racer.abilityTimer - dt);
    racer.boostTimer = Math.max(0, racer.boostTimer - dt);
    updateCreatureAbility(racer, dt, leaderX, closestGap, progress);

    let strategySpeed = 0;
    if (racer.isPlayer) {
      if (strategy === 'faststart' && raceTime < 2.1) strategySpeed = 1.05;
      if (strategy === 'draft' && leaderX - racer.x > 50 && closestGap < 440) strategySpeed = 0.76;
      if (strategy === 'finalsurge' && progress >= 0.69 && !racer.strategyUsed) {
        racer.strategyUsed = true;
        useAbility(racer, 1.8, 1.1, 'FINAL SURGE', '#ffe15c');
      }
    } else if (racer.c.id === 'lizard' || racer.c.id === 'otter') {
      if (leaderX - racer.x > 80 && closestGap < 500) strategySpeed = 0.34;
    }

    let abilityPower = racer.abilityTimer > 0 ? racer.abilityPower : 0;
    if (racer.isPlayer && strategy === 'draft' && leaderX - racer.x > 50 && closestGap < 440) abilityPower += 0.12;
    if (racer.c.id === 'unicorn') abilityPower += 0.18;
    const wobble = racer.c.id === 'unicorn' ? 0 : Math.sin(raceTime * 3.3 + racer.noiseSeed) * (1 - racer.c.stats.grit / 130) * 0.16;
    const velocity = Math.max(125, (racer.baseSpeed * racer.energy + abilityPower + strategySpeed + wobble + (racer.boostTimer > 0 ? racer.boostPower : 0)) * 53);
    racer.x = Math.min(raceTrackLength, racer.x + velocity * dt);
    if (racer.isPlayer) boostEnergy = Math.min(100, boostEnergy + dt * 5.8);
    if ((racer.boostTimer > 0.02 || racer.abilityTimer > 0.02) && Math.random() < dt * 18) {
      addBurstParticles(racer, 1, racer.boostColor || '#ffd84a');
    }
    if (racer.x >= raceTrackLength && !racer.finished) {
      racer.finished = true;
      racer.finishTime = raceTime;
      finishOrder.push(racer);
      if (racer.isPlayer) {
        beep(760, 0.12);
        racer.hitFlash = 0.24;
        triggerRaceImpact(3.2, 0.045);
        addFloatingPopup(racer, 'FINISH!', '#fff17a');
        addBurstParticles(racer, 14, '#fff17a');
      }
    }
  }
  updateParticles(dt);
  updateFloatingPopups(dt);
  const player = racers.find((racer) => racer.isPlayer);
  const currentLeader = Math.max(...racers.map((racer) => racer.x));
  const viewWidth = canvas.clientWidth || window.innerWidth;
  const target = (player.x * 0.55 + currentLeader * 0.45) - viewWidth * 0.40;
  camX += (Math.max(0, Math.min(raceTrackLength - viewWidth * 0.76, target)) - camX) * Math.min(1, dt * 3.8);
  if (raceTime - lastHudUpdate > 0.12) {
    updateRaceHud();
    lastHudUpdate = raceTime;
  }
  const raceTimeLimit = raceTrackLength > TRACK_LENGTH ? 28 : 23;
  if (finishOrder.length === racers.length || raceTime > raceTimeLimit) {
    if (finishOrder.length < racers.length) {
      racers.filter((racer) => !racer.finished).sort((a, b) => b.x - a.x).forEach((racer) => finishOrder.push(racer));
    }
    finishOrder = [...finishOrder].sort((a, b) => a.finishTime && b.finishTime ? a.finishTime - b.finishTime : b.x - a.x);
    endRace();
  }
}

function updateRaceHud() {
  const player = racers.find((racer) => racer.isPlayer);
  const playerRank = finishOrder.includes(player)
    ? finishOrder.indexOf(player) + 1
    : racers.filter((racer) => racer.x > player.x).length + 1;
  const place = ui.querySelector('#race-place');
  const rivals = ui.querySelector('#race-rivals');
  const meter = ui.querySelector('#boost-value');
  const bar = ui.querySelector('#boost-bar');
  const staminaMeter = ui.querySelector('.energy-meter');
  const staminaValue = ui.querySelector('#stamina-value');
  const staminaBar = ui.querySelector('#stamina-bar');
  const button = ui.querySelector('#boost-button');
  const boostTip = ui.querySelector('#boost-tip');
  const contractTip = ui.querySelector('#contract-status');
  const stamina = Math.round(player.energy * 100);
  const progress = player.x / raceTrackLength;
  const inPerfectWindow = progress >= PERFECT_BOOST_WINDOW.start && progress <= PERFECT_BOOST_WINDOW.end;
  const canBoostNow = raceStarted && !player.finished && boostEnergy >= 34 && player.boostTimer <= 0.15;
  const plan = STRATEGIES.find((entry) => entry.id === strategy) || STRATEGIES[0];
  const leaderGap = Math.max(...racers.map((racer) => racer.x)) - player.x;
  const nearestRivalGap = Math.min(...racers.filter((racer) => racer !== player).map((racer) => Math.abs(racer.x - player.x)));
  let strategyMessage = '';
  if (!player.finished && strategy === 'faststart' && raceTime < 2.1) strategyMessage = '🚀 FAST START · OPENING KICK ACTIVE';
  else if (!player.finished && strategy === 'draft' && leaderGap > 50 && nearestRivalGap < 440) strategyMessage = '💨 DRAFTING · EXTRA SPEED ACTIVE';
  else if (!player.finished && strategy === 'endurance') strategyMessage = '🛡️ ENDURANCE · STAMINA DRAIN REDUCED';
  else if (!player.finished && strategy === 'finalsurge' && player.boostName === 'FINAL SURGE' && player.abilityTimer > 0) strategyMessage = '🔥 FINAL SURGE · EXTRA SPEED ACTIVE';
  if (place) place.textContent = raceStarted ? `PLACE ${playerRank} / ${racers.length}` : 'GET READY';
  if (rivals) rivals.textContent = raceStarted ? `${finishOrder.length} FINISHED` : `${racers.length} IN THE HEAT`;
  if (meter) meter.textContent = `${Math.floor(boostEnergy)}%`;
  if (bar) bar.style.width = `${boostEnergy}%`;
  if (staminaMeter) staminaMeter.setAttribute('aria-valuenow', String(stamina));
  if (staminaValue) staminaValue.textContent = `${stamina}%`;
  if (staminaBar) staminaBar.style.width = `${stamina}%`;
  if (button) {
    button.disabled = !canBoostNow;
    button.classList.toggle('surge-ready', inPerfectWindow && canBoostNow);
  }
  if (boostTip) {
    let message = `${plan.icon} ${plan.name} · Perfect boost between 72–84%`;
    if (player.finished) message = '🏁 FINISH LINE CROSSED · NICE RUN!';
    else if (player.boostName === 'PERFECT BOOST' && player.boostTimer > 0.15) message = '✨ PERFECT BOOST! EXTRA KICK!';
    else if (inPerfectWindow && canBoostNow) message = '🌟 SURGE WINDOW · BOOST NOW!';
    else if (inPerfectWindow && boostEnergy < 34) message = '🌟 SURGE WINDOW · BOOST RECHARGING';
    else if (inPerfectWindow) message = '🌟 SURGE WINDOW · BOOST COOLING DOWN';
    else if (strategyMessage) message = strategyMessage;
    else if (progress > PERFECT_BOOST_WINDOW.end) message = '🏁 HOME STRETCH · USE BOOST IF READY';
    boostTip.textContent = message;
    boostTip.classList.toggle('surge-ready', inPerfectWindow && canBoostNow);
    boostTip.classList.toggle('strategy-active', Boolean(strategyMessage) && !inPerfectWindow);
  }
  if (contractTip && currentContract) {
    let contractMessage = '';
    let contractOnTrack = false;
    if (currentContract.id === 'podium') {
      contractOnTrack = playerRank <= 3;
      contractMessage = contractOnTrack ? `ON TRACK · PLACE ${playerRank} IS A PODIUM` : `PLACE ${playerRank} · MOVE INTO THE TOP 3`;
    } else if (currentContract.id === 'perfect') {
      contractOnTrack = playerRacePerfectBoosts > 0;
      contractMessage = contractOnTrack ? 'GOAL MET · PERFECT BOOST LANDED' : 'WAIT FOR 72–84% · LAND ONE PERFECT BOOST';
    } else {
      const rival = racers.find((racer) => racer.c.id === currentContract.rivalId);
      const rivalRank = rival
        ? finishOrder.includes(rival) ? finishOrder.indexOf(rival) + 1 : racers.filter((racer) => racer.x > rival.x).length + 1
        : 0;
      contractOnTrack = rivalRank > 0 && playerRank < rivalRank;
      contractMessage = contractOnTrack ? `AHEAD OF ${rival.c.name.toUpperCase()}` : `CHASE ${rival?.c.name.toUpperCase() || 'YOUR RIVAL'}`;
    }
    contractTip.textContent = `🎯 ${currentContract.name} · ${contractMessage} · +${currentContract.reward} PTS`;
    contractTip.classList.toggle('contract-complete', contractOnTrack);
  }
}

function runSummaryMarkup() {
  return `<div class="run-summary" aria-label="Season run statistics"><b>RUN STATS</b><div><span>RACES</span><strong>${playoff?.racesCompleted || 0}</strong></div><div><span>PERFECT BOOSTS</span><strong>${playoff?.perfectBoosts || 0}</strong></div><div><span>CONTRACTS</span><strong>${playoff?.contractsCompleted || 0}</strong></div><div><span>CAREER WINS</span><strong>${save.wins}</strong></div><div><span>LEAGUE TITLES</span><strong>${save.titles}</strong></div></div>`;
}

function endRace() {
  campaignBetInProgress = false;
  if (playoff) playoff.racesCompleted = (playoff.racesCompleted || 0) + 1;
  state = 'results';
  ui.className = '';
  const playerPlace = finishOrder.findIndex((racer) => racer.isPlayer) + 1;
  const playerFinishTime = finishOrder.find((racer) => racer.isPlayer)?.finishTime || 0;
  save.totalRaces++;
  if (playerPlace > 0 && playerPlace <= 3) save.podiums++;
  const previousBest = save.personalBests[pickedId]?.[currentVenue.id] || 0;
  const setPersonalBest = playerFinishTime > 0 && (!previousBest || playerFinishTime < previousBest);
  if (setPersonalBest) save.personalBests[pickedId][currentVenue.id] = Number(playerFinishTime.toFixed(2));
  const contractCompleted = raceContractComplete(currentContract, playerPlace);
  const contractReward = contractCompleted ? currentContract.reward : 0;
  if (contractCompleted) {
    save.contractsWon++;
    playoff.contractsCompleted = (playoff.contractsCompleted || 0) + 1;
  }
  const contractOutcome = currentContract
    ? `<div class="contract-outcome ${contractCompleted ? 'complete' : ''}"><b>${contractCompleted ? `🎯 CONTRACT COMPLETE · +${contractReward} PTS` : '🎯 CONTRACT MISSED'}</b><span>${currentContract.name} · ${currentContract.detail}</span></div>`
    : '';
  const personalBestNote = setPersonalBest
    ? `<div class="race-record">✨ NEW PERSONAL BEST · ${creature(pickedId).name} at ${currentVenue.name}: ${playerFinishTime.toFixed(2)}s</div>`
    : '';
  const finishTimeLabel = playerFinishTime > 0
    ? `YOUR TIME · ${playerFinishTime.toFixed(2)}s`
    : `HEAT TIME · ${raceTime.toFixed(1)}s`;
  const heatWinner = playerPlace === 1;
  const playedSeason = playoff.phase === 'season';
  const playedSeasonRound = playoff.seasonRound;
  const cup = campaignCup(playoff.campaignCup);
  if (playedSeason && playerPlace <= 3) playoff.qualifierPodiums = (playoff.qualifierPodiums || 0) + 1;
  if (currentVenue.id === 'canyon' && heatWinner) playoff.canyonWins = (playoff.canyonWins || 0) + 1;
  const round = playedSeason
    ? { name: `QUALIFIER ${playedSeasonRound + 1}`, advance: 6, prize: 0 }
    : PLAYOFF_ROUNDS[playoff.round];
  let qualified = false;
  let champion = false;
  let payout = playedSeason
    ? Math.max(1, 7 - Math.floor((playerPlace - 1) / 2))
    : Math.max(4, 13 - playerPlace * 2);
  payout += contractReward;

  if (heatWinner) {
    payout += bet * 4;
    save.wins++;
    if (!soundMuted) {
      fanfare.currentTime = 0;
      fanfare.play().catch(() => {});
    }
  }

  if (playedSeason) {
    finishOrder.forEach((racer, index) => {
      const record = playoff.standings[racer.c.id];
      record.points += SEASON_POINTS[index] || 0;
      if (index === 0) { record.wins++; record.firsts++; }
    });
    playoff.results.push({ round: round.name, order: finishOrder.map((racer) => racer.c.id), playerPlace });
    const standings = sortedStandings();
    const playerRank = standings.findIndex((row) => row.creature.id === pickedId) + 1;
    const seasonFinished = playedSeasonRound === QUALIFIER_RACES - 1;
    if (!seasonFinished) {
      playoff.seasonRound++;
      playoff.trained = false;
    } else {
      qualified = playerRank <= 6;
      payout += qualified ? 20 : 3;
      playoff.seeds = standings.slice(0, 6).map((row) => row.creature.id);
      if (qualified) {
        playoff.phase = 'playoffs';
        playoff.round = 0;
        playoff.byeEntrants = playoff.seeds.slice(0, 2);
        playoff.entrants = playoff.seeds.slice(2, 6);
        playoff.aiTraining = {};
      } else {
        playoff.active = false;
      }
    }
    save.points += payout;
    if (save.points === 0) save.points += 20;
    persist();
    updateHud();

    const currentStandings = sortedStandings();
    const rankById = new Map(currentStandings.map((row, index) => [row.creature.id, index + 1]));
    const leaderboard = finishOrder.map((racer, index) => {
      const rank = rankById.get(racer.c.id);
      const status = seasonFinished
        ? (rank <= 6 ? `SEED ${rank} · QUALIFIES` : `SEED ${rank}`)
        : `${SEASON_POINTS[index] || 0} SP · ${rank <= 6 ? 'IN TOP 6' : 'OUTSIDE CUT'}`;
      return `<div class="result-row ${racer.isPlayer ? 'you' : ''} ${rank <= 6 ? 'qualifier' : ''}"><b>${String(index + 1).padStart(2, '0')}</b><img src="${racer.c.img}" alt=""><span>${racer.c.name}${racer.isPlayer ? ' <small>YOU</small>' : ''}</span><i>${status}</i></div>`;
    }).join('');
    const seasonSummary = seasonFinished
      ? `<div class="season-summary"><b>FINAL PLAYOFF SEEDS</b>${currentStandings.slice(0, 6).map((row, index) => `<span class="tier-label ${tierClass(row.creature)}">${index + 1}. ${row.creature.name} · ${row.points} SP${index < 2 ? ' · BYE' : ''}</span>`).join('')}</div>`
      : '';
    const heading = !seasonFinished
      ? `QUALIFIER ${playedSeasonRound + 1} COMPLETE`
      : qualified ? 'SEASON COMPLETE · YOU QUALIFY!' : 'SEASON COMPLETE · PLAYOFFS MISSED';
    const subline = !seasonFinished
      ? `You earned ${SEASON_POINTS[playerPlace - 1] || 0} season points and are currently seed #${playerRank}. Race ${playedSeasonRound + 2} is next.`
      : qualified ? `You finished seed #${playerRank} and made the six-creature playoff field${playerRank <= 2 ? ' — your top-two seed earns a quarterfinal bye!' : '.'}`
        : `You finished seed #${playerRank}. The top six qualify; race another season and make the cut.`;
    const finalRun = seasonFinished && !qualified;
    const missionProgress = Math.min(cup.target, campaignObjectiveValue(playoff, playoff.campaignCup));
    const missionDone = campaignObjectiveComplete(playoff, playoff.campaignCup);
    const campaignNote = `<div class="campaign-outcome"><b>${cup.icon} ${cup.short} CHALLENGE · ${missionDone ? 'COMPLETE' : `${missionProgress}/${cup.target}`}</b><span>${missionDone ? `Cup bonus unlocked: +${cup.reward} points when you win the championship.` : cup.objective}</span></div>`;
    const runSummary = finalRun ? runSummaryMarkup() : '';
    const nextAction = seasonFinished
      ? qualified
        ? `<button class="primary-button" id="next-round">VIEW PLAYOFF BRACKET <span>→</span></button>`
        : `<div class="result-actions"><button class="primary-button" id="restart-run">REPLAY ${cup.short} <span>↻</span></button><button class="secondary-button" id="new-playoffs">CREATURE SELECT</button></div>`
      : `<button class="primary-button" id="next-season-race">NEXT QUALIFIER <span>→</span></button>`;
    ui.innerHTML = `<section class="panel results-panel"><div class="eyebrow">${cup.name} · ${round.name} · ${currentVenue.name}${currentVenue.trackLength > TRACK_LENGTH ? ' · LONG COURSE' : ''} · OFFICIAL RESULTS</div><h1>${heatWinner ? '🏆 ' : seasonFinished && qualified ? '🎟️ ' : '🏁 '}${heading}</h1>
      <p class="intro">${subline}</p>${contractOutcome}${personalBestNote}${campaignNote}<div class="race-time-pill">⏱ ${finishTimeLabel}</div><div class="results-list">${leaderboard}</div>${seasonSummary}${runSummary}
      <div class="payout-line"><span>RACE REWARD${heatWinner ? ' · BET PAID 4×' : seasonFinished && qualified ? ' · PLAYOFF QUALIFIER' : ''}${contractReward ? ' · CONTRACT' : ''}</span><b>+${payout} pts</b></div>${nextAction}</section>`;
    focusCurrentScreen();
    const nextRace = ui.querySelector('#next-season-race');
    if (nextRace) nextRace.onclick = showStageIntro;
    const next = ui.querySelector('#next-round');
    if (next) next.onclick = showStageIntro;
    const again = ui.querySelector('#new-playoffs');
    if (again) again.onclick = showMenu;
    const restart = ui.querySelector('#restart-run');
    if (restart) restart.onclick = startPlayoffs;
    return;
  }

  const qualifiedPlace = playerPlace <= round.advance;
  qualified = playoff.round === 2 ? heatWinner : qualifiedPlace;
  if (qualified) payout += round.prize;
  let campaignCupCaptured = false;
  let grandTourComplete = false;
  let campaignBonus = 0;
  if (playoff.round === 2 && heatWinner) {
    champion = true;
    payout += 250;
    save.titles++;
    if (campaignObjectiveComplete(playoff, playoff.campaignCup)) {
      campaignBonus = cup.reward;
      payout += campaignBonus;
    }
    if (playoff.campaignCup === save.campaignCup) {
      campaignCupCaptured = true;
      save.campaignCup++;
      if (save.campaignCup >= CAMPAIGN_CUPS.length) {
        save.campaignCup = 0;
        save.campaignTours++;
        grandTourComplete = true;
      }
    }
  }
  save.points += payout;
  if (save.points === 0) save.points += 20;
  persist();

  playoff.results.push({ round: round.name, order: finishOrder.map((racer) => racer.c.id), playerPlace });
  if (qualified && playoff.round === 0) {
    playoff.round = 1;
    playoff.entrants = [...playoff.byeEntrants, ...finishOrder.slice(0, round.advance).map((racer) => racer.c.id)];
  } else if (qualified && playoff.round === 1) {
    playoff.round = 2;
    playoff.entrants = finishOrder.slice(0, round.advance).map((racer) => racer.c.id);
  } else {
    playoff.active = false;
  }
  persist();
  updateHud();
  const leaderboard = finishOrder.map((racer, index) => {
    const advances = index < round.advance;
    return `<div class="result-row ${racer.isPlayer ? 'you' : ''} ${advances ? 'qualifier' : ''}"><b>${String(index + 1).padStart(2, '0')}</b><img src="${racer.c.img}" alt=""><span>${racer.c.name}${racer.isPlayer ? ' <small>YOU</small>' : ''}</span><i>${advances ? 'ADVANCES ✓' : ''}</i></div>`;
  }).join('');
  const heading = champion ? 'PLAYOFF CHAMPION!' : qualified ? (heatWinner ? 'HEAT WINNER!' : 'YOU ADVANCE!') : 'PLAYOFF RUN ENDED';
  const subline = champion ? 'You are the Creature League champion!'
    : qualified ? `Place ${playerPlace} — your champion races again in the ${PLAYOFF_ROUNDS[playoff.round].name.toLowerCase()}.`
      : `Place ${playerPlace} — return to the ${cup.short} and try again.`;
  const missionProgress = Math.min(cup.target, campaignObjectiveValue(playoff, playoff.campaignCup));
  const missionDone = campaignObjectiveComplete(playoff, playoff.campaignCup);
  const campaignResult = champion
    ? `<div class="campaign-outcome complete"><b>${grandTourComplete ? '🏆 GRAND CIRCUIT TOUR COMPLETE!' : `${cup.icon} ${cup.short} CAPTURED!`}</b><span>${grandTourComplete ? `Tour ${save.campaignTours} complete. Next up: ${campaignCup().name}.` : `Next chapter: ${campaignCup().name}.`}${campaignBonus ? ` Challenge reward +${campaignBonus} points earned!` : ` Challenge: ${missionDone ? 'complete' : `${missionProgress}/${cup.target} — ${cup.objective}`}.`}</span></div>`
    : `<div class="campaign-outcome"><b>${cup.icon} ${cup.short} CHALLENGE · ${missionDone ? 'COMPLETE' : `${missionProgress}/${cup.target}`}</b><span>${missionDone ? `Cup bonus unlocked: +${cup.reward} points when you capture the title.` : cup.objective}</span></div>`;
  const finalRun = champion || !qualified;
  const runSummary = finalRun ? runSummaryMarkup() : '';
  const nextAction = qualified && !champion
    ? `<button class="primary-button" id="next-round">CONTINUE TO ${PLAYOFF_ROUNDS[playoff.round].name} <span>→</span></button>`
    : `<div class="result-actions"><button class="primary-button" id="restart-run">${champion ? (grandTourComplete ? 'START NEXT GRAND TOUR' : `ENTER ${campaignCup().short}`) : `REPLAY ${cup.short}`} <span>${champion ? '→' : '↻'}</span></button><button class="secondary-button" id="new-playoffs">CREATURE SELECT</button></div>`;
  ui.innerHTML = `<section class="panel results-panel"><div class="eyebrow">${cup.name} · ${round.name} · ${currentVenue.name}${currentVenue.trackLength > TRACK_LENGTH ? ' · LONG COURSE' : ''} · OFFICIAL RESULTS</div><h1>${champion ? '👑 ' : heatWinner ? '🏆 ' : qualified ? '⚡ ' : '🏁 '}${heading}</h1>
    <p class="intro">${subline}</p>${contractOutcome}${personalBestNote}${campaignResult}<div class="race-time-pill">⏱ ${finishTimeLabel}</div><div class="results-list">${leaderboard}</div>${runSummary}
    <div class="payout-line"><span>PLAYOFF REWARD${heatWinner ? ' · BET PAID 4×' : qualified ? ' · ADVANCEMENT' : ''}${campaignBonus ? ' · CAMPAIGN MISSION' : ''}${contractReward ? ' · CONTRACT' : ''}</span><b>+${payout} pts</b></div>
    ${champion ? `<div class="trophy-note">👑 PLAYOFF TITLE #${save.titles} · +250 champion bonus${campaignBonus ? ` · +${campaignBonus} mission` : ''}</div>` : ''}${nextAction}</section>`;
  focusCurrentScreen();
  const next = ui.querySelector('#next-round');
  if (next) next.onclick = showStageIntro;
  const again = ui.querySelector('#new-playoffs');
  if (again) again.onclick = showMenu;
  const restart = ui.querySelector('#restart-run');
  if (restart) restart.onclick = startPlayoffs;
}

function drawTrackBackground(width, height) {
  const bg = images[currentVenue.id];
  if (bg?.complete && bg.naturalWidth) {
    const scale = Math.max(width / bg.naturalWidth, height / bg.naturalHeight);
    const drawWidth = bg.naturalWidth * scale;
    const drawHeight = bg.naturalHeight * scale;
    ctx.drawImage(bg, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, currentVenue.sky[0]);
    sky.addColorStop(1, currentVenue.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
  }
}

function drawRace() {
  const width = canvas.clientWidth || window.innerWidth;
  const height = canvas.clientHeight || window.innerHeight;
  ctx.save();
  if (screenShake > 0.05) ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
  drawTrackBackground(width, height);
  if (!racers.length || !['race', 'paused', 'results'].includes(state)) {
    ctx.restore();
    return;
  }
  const top = Math.max(54, height * 0.18);
  // Reserve a control-safe footer while fitting all twelve lanes on short screens.
  const bottomReserve = Math.max(150, Math.min(198, height * 0.27));
  const laneH = Math.max(10, (height - top - bottomReserve) / racers.length);
  const trackHeight = laneH * racers.length;
  const dirt = ctx.createLinearGradient(0, top, 0, top + trackHeight);
  dirt.addColorStop(0, currentVenue.track[0]);
  dirt.addColorStop(0.48, currentVenue.track[1]);
  dirt.addColorStop(1, currentVenue.track[2]);
  ctx.fillStyle = dirt;
  ctx.fillRect(0, top, width, trackHeight);
  for (let lane = 0; lane < racers.length; lane++) {
    if (lane % 2 === 1) {
      ctx.fillStyle = currentVenue.laneShade;
      ctx.fillRect(0, top + lane * laneH, width, laneH);
    }
  }
  ctx.fillStyle = currentVenue.rail;
  ctx.fillRect(0, top + 2, width, Math.min(4, laneH * 0.14));
  ctx.fillRect(0, top + trackHeight - Math.min(4, laneH * 0.14) - 2, width, Math.min(4, laneH * 0.14));
  for (let lane = 1; lane < racers.length; lane++) {
    ctx.setLineDash([16, 14]);
    ctx.lineDashOffset = -(camX % 30);
    ctx.strokeStyle = currentVenue.divider;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, top + lane * laneH);
    ctx.lineTo(width, top + lane * laneH);
    ctx.stroke();
  }
  ctx.setLineDash([36, 30]);
  ctx.lineDashOffset = -(camX % 66);
  ctx.strokeStyle = currentVenue.divider;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, top + trackHeight - 14);
  ctx.lineTo(width, top + trackHeight - 14);
  ctx.stroke();
  ctx.setLineDash([]);
  const finishX = raceTrackLength - camX;
  if (finishX > -26 && finishX < width + 26) {
    const size = 13;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 2; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#fff' : '#202536';
        ctx.fillRect(finishX + col * size, top + row * (trackHeight / 8), size, trackHeight / 8 + 1);
      }
    }
  }
  for (const particle of particles) {
    ctx.globalAlpha = Math.min(1, particle.life * 2.4);
    ctx.fillStyle = particle.color || '#ffe177';
    ctx.beginPath();
    ctx.arc(particle.x - camX, top + laneH * (particle.lane + 0.6) + (particle.y || 0), particle.size || 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  racers.forEach((racer) => {
    const lane = racer.lane;
    const size = Math.max(12, Math.min(laneH * 0.88, 72));
    const y = top + lane * laneH + (laneH - size) / 2;
    const x = racer.x - camX;
    const bounce = racer.finished ? 0 : Math.abs(Math.sin(raceTime * 11 + lane)) * Math.min(5, laneH * 0.09);
    const img = images[racer.c.id];
    if (racer.hitFlash > 0 || racer.boostTimer > 0) {
      ctx.save();
      ctx.globalAlpha = racer.hitFlash > 0 ? Math.min(0.9, racer.hitFlash * 5) : 0.42;
      ctx.strokeStyle = racer.hitFlash > 0 ? '#ffffff' : (racer.boostColor || '#ffe14e');
      ctx.lineWidth = Math.max(2, size * 0.055);
      ctx.shadowColor = racer.boostColor || '#ffe14e';
      ctx.shadowBlur = size * 0.3;
      ctx.beginPath();
      ctx.ellipse(x, y + size * 0.52 - bounce, size * 0.42, size * 0.31, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (img && img.complete && img.naturalWidth) {
      ctx.drawImage(img, x - size * 0.47, y - bounce, size, size);
    } else {
      ctx.fillStyle = racer.isPlayer ? '#ffd84a' : '#fff';
      ctx.beginPath(); ctx.arc(x, y + size / 2, size * 0.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.font = `800 ${Math.max(7, Math.min(14, laneH * 0.25))}px Inter, sans-serif`;
    ctx.fillStyle = racer.isPlayer ? '#ffe65a' : '#fff';
    ctx.shadowColor = '#311e0e'; ctx.shadowBlur = 4;
    ctx.fillText(racer.isPlayer ? 'YOU · ' + racer.c.name : racer.c.name, x + size * 0.4, y + size * 0.27);
    if ((racer.boostTimer > 0 || racer.abilityTimer > 0) && racer.boostName) {
      ctx.font = `800 ${Math.max(9, Math.min(12, laneH * 0.22))}px Inter, sans-serif`;
      ctx.fillStyle = racer.boostColor || '#fff';
      ctx.fillText(racer.boostName, x + size * 0.4, y + size * 0.54);
    }
    ctx.shadowBlur = 0;
  });
  floatingPopups.forEach((popup) => {
    ctx.save();
    ctx.globalAlpha = Math.min(1, popup.life * 2.2);
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.max(10, Math.min(16, laneH * 0.34))}px Inter, sans-serif`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(13,22,36,.92)';
    ctx.strokeText(popup.text, popup.x - camX, top + popup.lane * laneH + laneH * 0.32 + popup.offset);
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, popup.x - camX, top + popup.lane * laneH + laneH * 0.32 + popup.offset);
    ctx.restore();
  });
  ctx.fillStyle = 'rgba(12,22,37,.77)';
  ctx.fillRect(width * 0.19, height * 0.115, width * 0.62, 11);
  racers.forEach((racer) => {
    ctx.fillStyle = racer.isPlayer ? '#ffe452' : racer.finished ? '#68ee9a' : '#fff';
    const markerX = width * 0.19 + Math.min(1, racer.x / raceTrackLength) * width * 0.62;
    ctx.fillRect(markerX - (racer.isPlayer ? 4 : 2), height * 0.105, racer.isPlayer ? 8 : 4, 22);
  });
  if (!raceStarted || goFlash > 0) {
    ctx.fillStyle = 'rgba(18,29,48,.7)';
    ctx.beginPath(); ctx.roundRect(width / 2 - 80, height * 0.42 - 56, 160, 112, 20); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '800 72px Orbitron, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(raceStarted ? 'GO!' : Math.max(1, Math.ceil(countdown)), width / 2, height * 0.42 + 24);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

resumeCampaign = normalizeCampaignResume(save.activeCampaign);
if (resumeCampaign) pickedId = resumeCampaign.pickedId;
else save.activeCampaign = null;

let lastFrame = performance.now();
function loop(now) {
  const dt = Math.min(0.045, (now - lastFrame) / 1000);
  lastFrame = now;
  if (state === 'race') {
    if (hitStop > 0) hitStop = Math.max(0, hitStop - dt);
    else updateRace(dt);
  } else if (state === 'results') {
    updateParticles(dt);
    updateFloatingPopups(dt);
  }
  screenShake *= Math.exp(-dt * 14);
  if (screenShake < 0.05) screenShake = 0;
  drawRace();
  requestAnimationFrame(loop);
}
updateHud();
showMenu();
requestAnimationFrame(loop);
