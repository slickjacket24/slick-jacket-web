// Mighty Fighty - auto battler manager
const canvas = document.getElementById('cv');
const ctx = canvas.getContext('2d');
const ui = document.getElementById('ui');
const W = 1920;
const H = 1080;
canvas.width = W;
canvas.height = H;
const BRIEFING_SEEN_KEY = 'mighty-fighty-commissioner-briefing-seen';
let briefingSeen = false;
try {
  briefingSeen = localStorage.getItem(BRIEFING_SEEN_KEY) === 'true';
} catch {}

function rememberBriefingSeen() {
  briefingSeen = true;
  try {
    localStorage.setItem(BRIEFING_SEEN_KEY, 'true');
  } catch {}
}
function commissionerBriefingMarkup() {
  return `<details class="commissioner-briefing" ${briefingSeen ? '' : 'open'}>
    <summary><span>COMMISSIONER’S BRIEFING</span><small>Five quick rules · open anytime to review</small></summary>
    <ol>
      <li><b>Draft your contender.</b> Pick one warrior from the 32 when your turn comes up.</li>
      <li><b>Prepare each event.</b> Before each of 15 qualifier events, train once and choose a strategy; training improves stats, while strategy shapes the next fight.</li>
      <li><b>Earn qualifier points.</b> A duel win pays 3 points. Knockout events reward each round reached: up to 16 in an 8-warrior cup, 22 in a 12-warrior open, and 32 in the league championship.</li>
      <li><b>Make the cut.</b> The 12-warrior opens have four first-round byes in their 16-slot bracket. After all 15 events, the top 16 by points advance; ties break by event wins, OVR, then house name A–Z.</li>
      <li><b>Fight for the crown.</b> The Great 16 is a seeded, single-elimination bracket. Win four rounds to become champion.</li>
    </ol>
  </details>`;
}
function wireCommissionerBriefing() {
  const briefing = ui.querySelector('.commissioner-briefing');
  if (!briefing) return;
  briefing.addEventListener('toggle', rememberBriefingSeen);
  if (briefing.open) rememberBriefingSeen();
}
const SEASON_RECORD_KEY = 'mighty-fighty-last-season';
const CAREER_HONORS_KEY = 'mighty-fighty-career-honors';
const CAREER_HONORS = [
  { id: 'first-win', name: 'First Bell', detail: 'Win your first player fight.' },
  { id: 'upset', name: 'Scriptbreaker', detail: 'Defeat a fighter rated at least 8 OVR higher.' },
  { id: 'streak-3', name: 'Hot Streak', detail: 'Win three player fights in a row.' },
  { id: 'great16', name: 'Made the Cut', detail: 'Qualify for the Great 16.' },
  { id: 'season-complete', name: 'Season Veteran', detail: 'See a season through to its final bell.' },
  { id: 'champion', name: 'Crown Bearer', detail: 'Win the Great 16 championship.' },
];
let unlockedCareerHonors = new Set();
try {
  const savedHonors = JSON.parse(localStorage.getItem(CAREER_HONORS_KEY) || '[]');
  if (Array.isArray(savedHonors)) {
    const validIds = new Set(CAREER_HONORS.map((honor) => honor.id));
    unlockedCareerHonors = new Set(savedHonors.filter((id) => validIds.has(id)));
  }
} catch {}
function awardCareerHonor(id) {
  if (unlockedCareerHonors.has(id) || !CAREER_HONORS.some((honor) => honor.id === id)) return false;
  unlockedCareerHonors.add(id);
  try {
    localStorage.setItem(CAREER_HONORS_KEY, JSON.stringify([...unlockedCareerHonors]));
  } catch {}
  if (G) {
    G.newHonors ||= [];
    G.newHonors.push(id);
  }
  return true;
}
function newCareerHonorsMarkup() {
  if (!G?.newHonors?.length) return '';
  const earned = CAREER_HONORS.filter((honor) => G.newHonors.includes(honor.id));
  G.newHonors = [];
  return `<section class="new-honors" aria-live="polite"><b>CAREER HONOR${earned.length === 1 ? '' : 'S'} EARNED</b>${earned.map((honor) => `<span>🏅 ${honor.name} <small>${honor.detail}</small></span>`).join('')}</section>`;
}
function isSeasonRecord(record) {
  return record && typeof record === 'object' && Number.isFinite(record.seasonNumber)
    && typeof record.championName === 'string' && typeof record.championHouse === 'string'
    && typeof record.playerHouse === 'string' && typeof record.finish === 'string';
}
let seasonHistory = [];
try {
  const savedSeasons = JSON.parse(localStorage.getItem(SEASON_RECORD_KEY) || 'null');
  seasonHistory = (Array.isArray(savedSeasons) ? savedSeasons : isSeasonRecord(savedSeasons) ? [savedSeasons] : [])
    .filter(isSeasonRecord)
    .sort((a, b) => a.seasonNumber - b.seasonNumber)
    .slice(-20);
} catch {}
let lastSeasonRecord = seasonHistory[seasonHistory.length - 1] || null;
function saveSeasonRecord(record) {
  seasonHistory = [...seasonHistory.filter((entry) => entry.seasonNumber !== record.seasonNumber), record]
    .sort((a, b) => a.seasonNumber - b.seasonNumber)
    .slice(-20);
  lastSeasonRecord = record;
  try {
    localStorage.setItem(SEASON_RECORD_KEY, JSON.stringify(seasonHistory));
  } catch {}
}
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}
function seasonRecordMarkup(record, heading = 'SEASON RECORD') {
  if (!record) return '';
  const seasonNumber = Number.isFinite(record.seasonNumber) ? record.seasonNumber : '—';
  const qualifierRank = Number.isFinite(record.qualifierRank) ? record.qualifierRank : '—';
  const qualifierPoints = Number.isFinite(record.qualifierPoints) ? record.qualifierPoints : 0;
  return `<section class="season-record" aria-label="${escapeHTML(heading)}">
    <div class="season-record-heading"><span>${escapeHTML(heading)}</span><small>SEASON ${seasonNumber} · KEPT FOR YOUR NEXT RUN</small></div>
    <div class="season-record-grid">
      <div><small>LEAGUE CHAMPION</small><b>${escapeHTML(record.championName || 'Unknown champion')}</b><span>of ${escapeHTML(record.championHouse || 'Unknown house')}</span></div>
      <div><small>YOUR HOUSE · ${escapeHTML(record.playerHouse || 'YOUR HOUSE')}</small><b>${escapeHTML(record.finish || 'Season complete')}</b><span>${escapeHTML(record.playerWarrior || 'Your warrior')} · qualifier #${qualifierRank} · ${qualifierPoints} pts</span></div>
    </div>
  </section>`;
}
function seasonChronicleMarkup() {
  if (!seasonHistory.length) return '';
  const titleCount = seasonHistory.filter((record) => record.finish === 'Great 16 champion').length;
  const great16Trips = seasonHistory.filter((record) => Number.isFinite(record.qualifierRank) && record.qualifierRank <= 16).length;
  const trackedSeasons = seasonHistory.filter((record) => Number.isFinite(record.playerFightWins) && Number.isFinite(record.playerFightLosses));
  const careerWins = trackedSeasons.reduce((sum, record) => sum + record.playerFightWins, 0);
  const careerLosses = trackedSeasons.reduce((sum, record) => sum + record.playerFightLosses, 0);
  const bestStreak = Math.max(0, ...seasonHistory.map((record) => Number.isFinite(record.bestStreak) ? record.bestStreak : 0));
  const earnedHonors = CAREER_HONORS.filter((honor) => unlockedCareerHonors.has(honor.id));
  const seasons = seasonHistory.slice().sort((a, b) => b.seasonNumber - a.seasonNumber);
  return `<details class="season-chronicle">
    <summary><span>CAREER CHRONICLE</span><small>${seasonHistory.length} season${seasonHistory.length === 1 ? '' : 's'} · ${great16Trips} Great 16 appearance${great16Trips === 1 ? '' : 's'} · ${titleCount} title${titleCount === 1 ? '' : 's'} · open to review</small></summary>
    <div class="career-statline">${trackedSeasons.length ? `<span><b>${careerWins}–${careerLosses}</b> player-fight record</span>` : ''}<span><b>${bestStreak}</b> best win streak</span><span><b>${earnedHonors.length}/${CAREER_HONORS.length}</b> career honors</span><span>Archive keeps the latest 20 seasons</span></div>
    <section class="honor-wall" aria-label="Career honors"><h3>HALL OF HONORS</h3><div>${CAREER_HONORS.map((honor) => `<article class="honor-card ${unlockedCareerHonors.has(honor.id) ? 'earned' : 'locked'}"><b>${unlockedCareerHonors.has(honor.id) ? '🏅' : '◇'} ${honor.name}</b><small>${honor.detail}</small></article>`).join('')}</div></section>
    <ol>${seasons.map((record) => `<li><b>SEASON ${Number.isFinite(record.seasonNumber) ? record.seasonNumber : '—'}</b><span>${escapeHTML(record.championName)} of ${escapeHTML(record.championHouse)} won the crown</span><small>Your house: ${escapeHTML(record.finish)} · qualifier #${Number.isFinite(record.qualifierRank) ? record.qualifierRank : '—'} · ${Number.isFinite(record.qualifierPoints) ? record.qualifierPoints : 0} pts${Number.isFinite(record.playerFightWins) && Number.isFinite(record.playerFightLosses) ? ` · fights ${record.playerFightWins}–${record.playerFightLosses} · best streak ${Number.isFinite(record.bestStreak) ? record.bestStreak : 0}` : ''}</small></li>`).join('')}</ol>
  </details>`;
}

function loadImg(src) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
  return img;
}
const arenaImg = loadImg('assets/arena-bg.webp');
const hallImg = loadImg('assets/draft-hall.webp');
const SPRITE_FILES = {
  ragnar: 'assets/sprite-champion.webp',
  miyamoto: 'assets/sprite-samurai.webp',
  spartan: 'assets/sprite-spartan-leonid.webp',
  emberDragon: 'assets/sprite-dragon.webp',
  cyberRonin: 'assets/sprite-cyber-warrior.webp',
  countVladis: 'assets/sprite-undead.webp',
  grizzla: 'assets/sprite-beast.webp',
  shadowNinja: 'assets/sprite-shadow-ninja.webp',
  pharaoh: 'assets/sprite-pharaoh-ankh.webp',
  rex: 'assets/sprite-t-rex-rex.webp',
  merlin: 'assets/sprite-mage.webp',
  spaceMarine: 'assets/sprite-space-marine-kade.webp',
  kraken: 'assets/sprite-oddity.webp',
  werewolf: 'assets/sprite-werewolf-fen.webp',
  golem: 'assets/sprite-golem-of-clay.webp',
  phoenix: 'assets/sprite-phoenix-rae.webp',
  pirate: 'assets/sprite-pirate-blackfin.webp',
  elfArcheress: 'assets/sprite-elf-archeress.webp',
  minotaur: 'assets/sprite-minotaur-brak.webp',
  zombieKing: 'assets/sprite-zombie-king.webp',
  mechaTitan: 'assets/sprite-mecha-titan.webp',
  scorpionQueen: 'assets/sprite-scorpion-queen.webp',
  knight: 'assets/sprite-knight-galahad.webp',
  gunslinger: 'assets/sprite-gunslinger-jo.webp',
  alien: 'assets/sprite-alien-zorg.webp',
  lich: 'assets/sprite-lich-morven.webp',
  shaolin: 'assets/sprite-shaolin-monk.webp',
  gladiator: 'assets/sprite-gladiator-max.webp',
  yeti: 'assets/sprite-ice-yeti.webp',
  demon: 'assets/sprite-demon-azar.webp',
  thunderValk: 'assets/sprite-thunder-valk.webp',
  hydra: 'assets/sprite-swamp-hydra.webp',
};
const spriteImages = Object.fromEntries(Object.entries(SPRITE_FILES).map(([key, src]) => [key, loadImg(src)]));

// ---------- Audio ----------
const MUSIC_TRACKS = [
  'assets/audio/battle-music.mp3',
  'assets/audio/music-iron-and-embers.mp3',
  'assets/audio/music-crownbound.mp3',
  'assets/audio/music-arena-momentum.mp3',
];
const musicDecks = [new Audio(), new Audio()];
for (const deck of musicDecks) {
  deck.preload = 'auto';
  deck.loop = false;
  deck.volume = 0;
}
let activeMusicDeck = 0;
let activeMusicTrack = 0;
let musicUnlocked = false;
let musicTransitioning = false;
let musicFadeToken = 0;
let muted = false;
const MUSIC_VOLUME = 0.38;
const MUSIC_FADE_SECONDS = 3.2;
const hitSfx = new Audio('assets/audio/hit.mp3');
const cheerSfx = new Audio('assets/audio/cheer.mp3');
let sfxContext = null;
function playWebSfx(type = 'ui', intensity = 1) {
  if (muted) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    sfxContext ||= new AudioContextClass();
    if (sfxContext.state === 'suspended') sfxContext.resume().catch(() => {});
    const profiles = {
      ui: { frequency: 620, duration: 0.045, volume: 0.028, wave: 'sine' },
      select: { frequency: 430, duration: 0.085, volume: 0.04, wave: 'triangle' },
      confirm: { frequency: 760, duration: 0.12, volume: 0.045, wave: 'triangle' },
      hit: { frequency: Math.max(85, 185 - intensity * 1.2), duration: intensity >= 28 ? 0.16 : 0.105, volume: 0.065, wave: 'sawtooth' },
    };
    const profile = profiles[type] || profiles.ui;
    const now = sfxContext.currentTime;
    const pitch = profile.frequency * (0.96 + Math.random() * 0.08);
    const oscillator = sfxContext.createOscillator();
    const gain = sfxContext.createGain();
    oscillator.type = profile.wave;
    oscillator.frequency.setValueAtTime(pitch, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(45, pitch * (type === 'hit' ? 0.58 : 0.78)), now + profile.duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(profile.volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + profile.duration);
    oscillator.connect(gain);
    gain.connect(sfxContext.destination);
    oscillator.start(now);
    oscillator.stop(now + profile.duration + 0.01);
  } catch {}
}
function play(a) {
  if (muted) return;
  a.currentTime = 0;
  a.play().catch(() => {});
}
function startMusic() {
  if (muted || musicUnlocked) return;
  const deck = musicDecks[activeMusicDeck];
  deck.src = MUSIC_TRACKS[activeMusicTrack];
  deck.volume = MUSIC_VOLUME;
  deck.currentTime = 0;
  deck.play().then(() => { musicUnlocked = true; }).catch(() => {});
}
function syncSoundToggle() {
  const toggle = document.getElementById('sound-toggle');
  if (!toggle) return;
  toggle.textContent = muted ? '♪ SOUND OFF' : '♫ SOUND ON';
  toggle.dataset.icon = muted ? '♪' : '♫';
  toggle.setAttribute('aria-pressed', String(!muted));
  toggle.setAttribute('aria-label', muted ? 'Turn music and sound effects on' : 'Turn music and sound effects off');
  toggle.title = muted ? 'Turn sound on' : 'Turn sound off';
}
function toggleSound() {
  muted = !muted;
  if (muted) {
    musicFadeToken++;
    musicTransitioning = false;
    musicDecks.forEach((deck) => deck.pause());
    hitSfx.pause();
    cheerSfx.pause();
  } else if (musicUnlocked) {
    musicDecks[activeMusicDeck].play().catch(() => {});
  } else {
    startMusic();
  }
  syncSoundToggle();
}
document.getElementById('sound-toggle')?.addEventListener('click', toggleSound);
document.addEventListener('click', (event) => {
  if (event.target.closest('#ui button, #ui [role="button"], #ui summary, #ui input, #ui label, #game-overlays button, #pause-toggle, #sound-toggle')) playWebSfx('ui');
}, true);
syncSoundToggle();
function nextMusicTrack() {
  if (MUSIC_TRACKS.length < 2) return activeMusicTrack;
  let next = activeMusicTrack;
  while (next === activeMusicTrack) next = Math.floor(Math.random() * MUSIC_TRACKS.length);
  return next;
}
function crossfadeMusic() {
  if (muted || musicTransitioning || !musicUnlocked) return;
  musicTransitioning = true;
  const fadeToken = ++musicFadeToken;
  const previous = musicDecks[activeMusicDeck];
  const nextDeckIndex = 1 - activeMusicDeck;
  const next = musicDecks[nextDeckIndex];
  const nextTrack = nextMusicTrack();
  next.src = MUSIC_TRACKS[nextTrack];
  next.currentTime = 0;
  next.volume = 0;
  next.play().then(() => {
    if (muted || fadeToken !== musicFadeToken) {
      next.pause();
      musicTransitioning = false;
      return;
    }
    const start = performance.now();
    const fade = (now) => {
      if (fadeToken !== musicFadeToken) return;
      if (muted) {
        previous.pause();
        next.pause();
        musicTransitioning = false;
        return;
      }
      const amount = Math.min(1, (now - start) / (MUSIC_FADE_SECONDS * 1000));
      previous.volume = Math.max(0, Math.min(1, MUSIC_VOLUME * (1 - amount)));
      next.volume = Math.max(0, Math.min(1, MUSIC_VOLUME * amount));
      if (amount < 1) requestAnimationFrame(fade);
      else {
        previous.pause();
        previous.currentTime = 0;
        activeMusicDeck = nextDeckIndex;
        activeMusicTrack = nextTrack;
        musicTransitioning = false;
      }
    };
    requestAnimationFrame(fade);
  }).catch(() => { musicTransitioning = false; });
}
for (const deck of musicDecks) {
  deck.addEventListener('timeupdate', () => {
    if (deck !== musicDecks[activeMusicDeck] || !Number.isFinite(deck.duration)) return;
    if (deck.duration - deck.currentTime <= MUSIC_FADE_SECONDS + 0.15) crossfadeMusic();
  });
  deck.addEventListener('ended', () => {
    if (deck === musicDecks[activeMusicDeck]) crossfadeMusic();
  });
}
window.addEventListener('pointerdown', startMusic, { once: true });
window.addEventListener('keydown', (e) => {
  if ((e.key === 'm' || e.key === 'M') && !e.repeat) toggleSound();
});

// ---------- Data ----------
const ABILITIES = {
  berserk: 'Berserk: +60% ATK below 40% HP',
  lifesteal: 'Lifesteal: heals 30% of damage',
  stun: 'Stun: 20% chance to stun foe',
  shield: 'Shield: reduces first 3 hits by 80%',
  crit: 'Crit: 25% chance x2 damage',
  poison: 'Poison: hits stack poison',
  dodge: 'Evasion: 25% dodge',
  regen: 'Regen: heals 3% HP per turn',
};
const ROSTER = [
  ['Ragnar the Viking', '🪓', 'Norse Age', 'berserk'], ['Miyamoto Blade', '⚔️', 'Feudal Japan', 'crit'],
  ['Spartan Leonid', '🛡️', 'Ancient Greece', 'shield'], ['Ember Dragon', '🐉', 'Dragon Realm', 'poison'],
  ['Cyber Ronin X', '🤖', 'Year 3077', 'stun'], ['Count Vladis', '🧛', 'Gothic Night', 'lifesteal'],
  ['Grizzla Bear', '🐻', 'Wild Lands', 'regen'], ['Shadow Ninja', '🥷', 'Hidden Village', 'dodge'],
  ['Pharaoh Ankh', '👑', 'Old Egypt', 'regen'], ['T-Rex Rex', '🦖', 'Cretaceous', 'berserk'],
  ['Merlin Grey', '🧙', 'Camelot', 'stun'], ['Space Marine Kade', '🚀', 'Galactic War', 'shield'],
  ['Kraken Spawn', '🐙', 'Abyss', 'poison'], ['Werewolf Fen', '🐺', 'Moonlit Woods', 'lifesteal'],
  ['Golem of Clay', '🗿', 'Lost Isles', 'shield'], ['Phoenix Rae', '🔥', 'Sun Temple', 'regen'],
  ['Pirate Blackfin', '🏴‍☠️', 'Golden Seas', 'crit'], ['Elf Archeress', '🏹', 'Silver Forest', 'dodge'],
  ['Minotaur Brak', '🐂', 'Labyrinth', 'berserk'], ['Zombie King', '🧟', 'Undead Wastes', 'regen'],
  ['Mecha Titan', '🦾', 'Robot Wars', 'stun'], ['Scorpion Queen', '🦂', 'Dune Sea', 'poison'],
  ['Knight Galahad', '🏰', 'Round Table', 'shield'], ['Gunslinger Jo', '🤠', 'Wild West', 'crit'],
  ['Alien Zorg', '👽', 'Planet Zorg', 'dodge'], ['Lich Morven', '💀', 'Necropolis', 'lifesteal'],
  ['Shaolin Monk', '🥋', 'Temple Mount', 'dodge'], ['Gladiator Max', '🏛️', 'Rome', 'crit'],
  ['Ice Yeti', '❄️', 'Frost Peaks', 'stun'], ['Demon Azar', '😈', 'Inferno', 'berserk'],
  ['Thunder Valk', '⚡', 'Valhalla', 'crit'], ['Swamp Hydra', '🐍', 'Mire', 'poison'],
];
const HOUSES = ['Ironclaw', 'Dawnfire', 'Blackmoor', 'Stormvale', 'Goldcrest', 'Ravenhold', 'Thornwood', 'Skyreach'];
const r = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(r(a, b + 1));
const pick = (arr) => arr[ri(0, arr.length - 1)];
const SPRITE_BY_WARRIOR = {
  'Ragnar the Viking': 'ragnar',
  'Miyamoto Blade': 'miyamoto',
  'Spartan Leonid': 'spartan',
  'Ember Dragon': 'emberDragon',
  'Cyber Ronin X': 'cyberRonin',
  'Count Vladis': 'countVladis',
  'Grizzla Bear': 'grizzla',
  'Shadow Ninja': 'shadowNinja',
  'Pharaoh Ankh': 'pharaoh',
  'T-Rex Rex': 'rex',
  'Merlin Grey': 'merlin',
  'Space Marine Kade': 'spaceMarine',
  'Kraken Spawn': 'kraken',
  'Werewolf Fen': 'werewolf',
  'Golem of Clay': 'golem',
  'Phoenix Rae': 'phoenix',
  'Pirate Blackfin': 'pirate',
  'Elf Archeress': 'elfArcheress',
  'Minotaur Brak': 'minotaur',
  'Zombie King': 'zombieKing',
  'Mecha Titan': 'mechaTitan',
  'Scorpion Queen': 'scorpionQueen',
  'Knight Galahad': 'knight',
  'Gunslinger Jo': 'gunslinger',
  'Alien Zorg': 'alien',
  'Lich Morven': 'lich',
  'Shaolin Monk': 'shaolin',
  'Gladiator Max': 'gladiator',
  'Ice Yeti': 'yeti',
  'Demon Azar': 'demon',
  'Thunder Valk': 'thunderValk',
  'Swamp Hydra': 'hydra',
};

function makeWarrior([name, em, era, ab]) {
  const spriteKey = SPRITE_BY_WARRIOR[name] || 'ragnar';
  return {
    name, em, era, ab, spriteKey, spriteSrc: SPRITE_FILES[spriteKey],
    hp: ri(160, 260), atk: ri(14, 30), def: ri(4, 14), spd: ri(5, 15),
    hue: ri(0, 360),
  };
}
function ovr(w) {
  return Math.round(w.hp / 10 + w.atk * 1.2 + w.def * 1.5 + w.spd * 1.3);
}

// ---------- State ----------
let G = null;
let paused = false;
const overlayRoot = document.getElementById('game-overlays');
const pauseButton = document.getElementById('pause-toggle');
const ACTIVE_SAVE_KEY = 'mighty-fighty-active-league-v1';
function clearActiveSave() {
  try { localStorage.removeItem(ACTIVE_SAVE_KEY); } catch {}
}
function ownerIndex(owner) {
  return G.owners.indexOf(owner);
}
function saveProgress() {
  if (!G?.owners?.length || !G.warriors?.length) return;
  const packOwners = (owners) => Array.isArray(owners) ? owners.map((owner) => owner ? ownerIndex(owner) : null) : null;
  const scouting = G.eventScouting ? {
    eventIndex: G.eventScouting.eventIndex,
    kind: G.eventScouting.kind,
    opponent: ownerIndex(G.eventScouting.opponent),
    cpuOwners: packOwners(G.eventScouting.cpuOwners),
    participants: packOwners(G.eventScouting.participants),
    bracket: packOwners(G.eventScouting.bracket),
    nextRoundOpponents: packOwners(G.eventScouting.nextRoundOpponents),
  } : null;
  const snapshot = {
    version: 1,
    warriors: G.warriors.map((warrior) => ({ ...warrior })),
    owners: G.owners.map((owner) => {
      const { w, ...data } = owner;
      return { ...data, warriorIndex: w ? G.warriors.indexOf(w) : -1 };
    }),
    order: packOwners(G.order),
    bracket: packOwners(G.bracket),
    currentBracket: packOwners(G.currentBracket),
    previousBracket: packOwners(G.previousBracket),
    state: {
      event: G.event, seasonNumber: G.seasonNumber, previousSeason: G.previousSeason,
      strategy: G.strategy, prepEvent: G.prepEvent, prepTraining: G.prepTraining, prepMessage: G.prepMessage,
      prepResolvedEvent: G.prepResolvedEvent,
      log: G.log, pepBoost: G.pepBoost, pipAskedEvent: G.pipAskedEvent, matchups: G.matchups,
      lastCompletedEvent: G.lastCompletedEvent, lastEventSummary: G.lastEventSummary,
      autoFight: G.autoFight, storyline: G.storyline, draftPick: G.draftPick, pickNo: G.pickNo,
      qualifierRank: G.qualifierRank, great16Finish: G.great16Finish, round: G.round,
      phase: G.phase || 'hub', eventScouting: scouting,
    },
  };
  try { localStorage.setItem(ACTIVE_SAVE_KEY, JSON.stringify(snapshot)); } catch {}
}
function readActiveSave() {
  try {
    const saved = JSON.parse(localStorage.getItem(ACTIVE_SAVE_KEY) || 'null');
    return saved?.version === 1 && Array.isArray(saved.warriors) && Array.isArray(saved.owners) ? saved : null;
  } catch { return null; }
}
function unpackOwners(indices, owners) {
  return Array.isArray(indices) ? indices.map((index) => Number.isInteger(index) && index >= 0 ? owners[index] || null : null) : null;
}
function restoreProgress(saved) {
  if (!saved || saved.warriors.length !== 32 || saved.owners.length !== 32) return false;
  try {
    const warriors = saved.warriors.map((warrior) => ({ ...warrior }));
    if (warriors.some((warrior) => !warrior || typeof warrior.name !== 'string' || !Number.isFinite(warrior.hp))) return false;
    const state = saved.state || {};
    const validPhases = new Set(['draft', 'hub', 'qualify', 'bracket']);
    if (!Number.isInteger(state.event) || state.event < 0 || state.event > EVENTS.length || !validPhases.has(state.phase)) return false;
    if (!['aggressive', 'balanced', 'defensive'].includes(state.strategy)) return false;
    if (state.prepTraining != null && !['hp', 'atk', 'def', 'spd', 'coach'].includes(state.prepTraining)) return false;
    if (state.prepResolvedEvent != null && (!Number.isInteger(state.prepResolvedEvent) || state.prepResolvedEvent < -1 || state.prepResolvedEvent > state.event)) return false;
    if (state.phase === 'draft' && (state.event !== 0 || !Number.isInteger(state.pickNo) || state.pickNo < 0 || state.pickNo > 32)) return false;
    if (state.phase === 'hub' && state.event >= EVENTS.length) return false;
    if (['qualify', 'bracket'].includes(state.phase) && state.event !== EVENTS.length) return false;
    if (saved.owners.some((owner) => Number.isInteger(owner.warriorIndex) && owner.warriorIndex >= warriors.length)) return false;
    const owners = saved.owners.map(({ warriorIndex, ...data }) => ({ ...data, w: Number.isInteger(warriorIndex) && warriorIndex >= 0 ? warriors[warriorIndex] || null : null }));
    const order = unpackOwners(saved.order, owners) || [];
    if (!owners[0]?.me || order.length !== 32 || order.some((owner) => !owner) || new Set(order).size !== 32) return false;
    if (state.phase !== 'draft' && owners.some((owner) => !owner.w)) return false;
    if (new Set(owners.filter((owner) => owner.w).map((owner) => owner.w)).size !== owners.filter((owner) => owner.w).length) return false;
    if (state.phase === 'draft' && state.pickNo < 32 && (owners[0].w || order[state.pickNo]?.me !== true)) return false;
    if (state.phase === 'draft' && state.pickNo === 32 && owners.some((owner) => !owner.w)) return false;
    if (state.phase === 'bracket' && (!saved.previousBracket?.length || !saved.currentBracket?.length)) return false;
    G = {
      ...state, prepResolvedEvent: Number.isInteger(state.prepResolvedEvent) ? state.prepResolvedEvent : -1,
      warriors, owners, order,
      bracket: unpackOwners(saved.bracket, owners) || null,
      currentBracket: unpackOwners(saved.currentBracket, owners) || null,
      previousBracket: unpackOwners(saved.previousBracket, owners) || null,
      matchups: Object.assign(Object.create(null), state.matchups || {}), pendingEvent: null, newHonors: [],
    };
    const scout = state.eventScouting;
    if (G.phase === 'hub' && scout?.eventIndex === G.event) {
      const currentEvent = EVENTS[G.event];
      if (currentEvent.kind === 'duel' && (!Number.isInteger(scout.opponent) || scout.opponent < 0 || scout.opponent >= owners.length || !Array.isArray(scout.cpuOwners))) return false;
      if (currentEvent.kind !== 'duel' && (!Array.isArray(scout.participants) || scout.participants.length < 2 || !Array.isArray(scout.bracket))) return false;
    }
    G.eventScouting = scout ? {
      eventIndex: scout.eventIndex, kind: scout.kind, opponent: owners[scout.opponent] || null,
      cpuOwners: unpackOwners(scout.cpuOwners, owners) || [],
      participants: unpackOwners(scout.participants, owners) || [],
      bracket: unpackOwners(scout.bracket, owners) || [],
      nextRoundOpponents: unpackOwners(scout.nextRoundOpponents, owners) || [],
    } : null;
    if (G.phase === 'bracket' && (G.previousBracket.some((owner) => !owner) || G.currentBracket.some((owner) => !owner))) return false;
    paused = false;
    overlayRoot.innerHTML = '';
    pauseButton.hidden = false;
    if (G.phase === 'draft') draftStep();
    else if (G.phase === 'qualify') qualify();
    else if (G.phase === 'bracket' && G.previousBracket && G.currentBracket) showBracket(G.previousBracket, G.currentBracket);
    else hub();
    return true;
  } catch {
    G = null;
    return false;
  }
}
const PIP_ADVICE = {
  draft: [
    'Pick with your heart! It has a surprisingly good track record with soup.',
    'My scouting notes say: this one looks like they know where their elbows are.',
    'Choose the warrior with the most knees. Knees are important.',
    'I studied all 32 warriors. One of them is definitely wearing a hat.',
  ],
  hub: [
    'Strength training: because the punching bag has been talking smack.',
    'Endurance is key. I once ran around the arena twice. Took all afternoon.',
    'Elite Coach? I know a guy. It is me. I am not qualified.',
    'Strategy matters. My strategy is usually stand near the snacks.',
  ],
  battle: [
    'Remember: hit them before they hit you. Unless they are already doing that.',
    'Your warrior has this! I can tell because I have excellent eyesight.',
    'I brought a whistle. It is a pasta tube. The acoustics are incredible.',
    'If things look bad, squint. It makes the enemy blurry.',
  ],
  bracket: [
    'Champions keep their heads up! Also their helmets. Those are expensive.',
    'One fight at a time. I tried two once and got very confused.',
    'The bracket is just a ladder with more shouting. You can do this!',
  ],
  finale: [
    'Whatever happens, you made it this far! I made it this far too. I followed you.',
    'I polished the lucky turnip for this moment. It is mostly still a turnip.',
    'Every champion needs a corner crew. I brought a clipboard and emotional support.',
  ],
};
const PIP_REPEAT_ADVICE = [
  'I already gave you my best advice. Now I am saving the rest for my memoir.',
  'Have you tried a confident nod? It works on doors sometimes.',
  'I could offer more advice, but then we would both be guessing.',
];
function mountSidekick(context, boosted = false) {
  // Phones: start Pip's notes collapsed so the bubble doesn't cover the league panels
  const collapsed = (context === 'draft' || window.innerWidth <= 600) ? ' collapsed' : '';
  const opening = boosted
    ? 'Pip’s pep talk is in effect: +8% ATK this bout! I am as surprised as you are.'
    : context === 'hub' && G.pepBoost
      ? 'My pep talk worked! Your warrior has +8% ATK for the next bout. I am as surprised as you are.'
      : pick(PIP_ADVICE[context] || PIP_ADVICE.hub);
  ui.insertAdjacentHTML('beforeend', `<aside id="pip-sidekick" class="sidekick${collapsed}${context === 'battle' ? ' battle-sidekick' : ''}" aria-label="Pip the sidekick">
    <button class="pip-avatar" type="button" aria-label="Show or hide Pip's advice"><img src="assets/pip-sidekick.webp" alt="Pip, your goblin corner coach"><span>PIP</span></button>
    <div class="pip-bubble"><div class="pip-topline"><b>PIP'S CORNER NOTES</b><button class="pip-hide" type="button" aria-label="Hide Pip's advice">−</button></div>
      <p class="pip-quote">${opening}</p><button class="pip-ask" type="button">ASK PIP</button></div>
  </aside>`);
  const sidekick = ui.querySelector('#pip-sidekick');
  const quote = sidekick.querySelector('.pip-quote');
  const avatar = sidekick.querySelector('.pip-avatar');
  const toggle = () => {
    sidekick.classList.toggle('collapsed');
    avatar.setAttribute('aria-expanded', String(!sidekick.classList.contains('collapsed')));
  };
  avatar.setAttribute('aria-expanded', String(!sidekick.classList.contains('collapsed')));
  avatar.onclick = toggle;
  sidekick.querySelector('.pip-hide').onclick = toggle;
  sidekick.querySelector('.pip-ask').onclick = () => {
    if (context === 'hub' && G.pipAskedEvent !== G.event) {
      G.pipAskedEvent = G.event;
      if (Math.random() < 0.22) {
        G.pepBoost = true;
        quote.textContent = 'Astonishingly, useful advice! Your warrior gets +8% ATK in the next bout. Confidence is a stat if you squint at it.';
        return;
      }
    }
    quote.textContent = pick(context === 'hub' && G.pipAskedEvent === G.event
      ? PIP_REPEAT_ADVICE
      : (PIP_ADVICE[context] || PIP_ADVICE.hub));
  };
}
function startNewLeague() {
  clearActiveSave();
  if (battlePreviewTimer) clearTimeout(battlePreviewTimer);
  battle = null;
  particles.length = 0;
  floaters.length = 0;
  attackEffects.length = 0;
  shake = 0;
  battlePreviewTimer = null;
  battleEndAction = null;
  autoPreviewStart = null;
  autoPreviewDeferred = false;
  paused = false;
  overlayRoot.innerHTML = '';
  pauseButton.hidden = false;
  const previousSeason = lastSeasonRecord || G?.previousSeason || null;
  const seasonNumber = Number.isFinite(previousSeason?.seasonNumber) ? previousSeason.seasonNumber + 1 : 1;
  const warriors = ROSTER.map(makeWarrior);
  const owners = [];
  for (let i = 0; i < 32; i++) {
    owners.push({ name: i === 0 ? 'YOUR HOUSE' : 'House ' + HOUSES[i % 8] + ' ' + (Math.floor(i / 8) + 1), me: i === 0, w: null, pts: 0, eventWins: 0, lastGain: null });
  }
  G = { owners, warriors, event: 0, seasonNumber, previousSeason, strategy: 'balanced', prepEvent: -1, prepTraining: null, prepMessage: '', prepResolvedEvent: -1, log: [], pepBoost: false, pipAskedEvent: -1, matchups: Object.create(null), lastCompletedEvent: null, autoFight: false, pendingEvent: null, storyline: null, draftPick: null, newHonors: [] };
  startDraft();
}

// ---------- Draft ----------
function startDraft() {
  scene = 'hall';
  G.order = G.owners.slice().sort(() => Math.random() - 0.5);
  G.pickNo = 0;
  draftStep();
}
function draftStep() {
  while (G.pickNo < 32) {
    const owner = G.order[G.pickNo];
    if (owner.w && !owner.drafted) {
      owner.drafted = true;
      G.log.unshift(`Pick ${G.pickNo + 1}: ${owner.name} retains ${owner.w.name}`);
      G.pickNo++;
      continue;
    }
    if (owner.me) {
      renderDraft(true);
      return;
    }
    const free = freeWarriors().sort((a, b) => ovr(b) + r(0, 12) - ovr(a) - r(0, 12));
    owner.w = free[0];
    G.log.unshift(`Pick ${G.pickNo + 1}: ${owner.name} selects ${free[0].em} ${free[0].name}!`);
    G.pickNo++;
  }
  startLeagueStory();
  renderDraft(false);
}
function freeWarriors() {
  return G.warriors.filter((w) => !G.owners.some((o) => o.w === w));
}
function cardHTML(w, i, taken, selectable = false) {
  return `<article class="card ${taken ? 'taken' : ''} ${selectable && !taken ? 'draft-choice' : ''}" data-i="${i}" ${selectable && !taken ? `role="button" tabindex="0" aria-label="Draft ${w.name}, ${ABILITIES[w.ab]}, overall rating ${ovr(w)}"` : ''} style="--fighter-hue:${w.hue}">
    <div class="portrait-wrap"><img class="portrait" src="${w.spriteSrc}" alt="" loading="eager"></div><b>${w.name}</b><i class="card-era">${w.era}</i>
    <div class="card-stats"><span><small>HP</small>${w.hp}</span><span><small>ATK</small>${w.atk}</span><span><small>DEF</small>${w.def}</span><span><small>SPD</small>${w.spd}</span></div>
    <span class="card-ability">${ABILITIES[w.ab]}</span><span class="card-ovr">OVR <b>${ovr(w)}</b></span></article>`;
}
function championTributeMarkup(record) {
  if (!record) return '';
  const championName = record.championName || 'Last season’s champion';
  const championHouse = record.championHouse || 'the winning house';
  const spriteKey = SPRITE_BY_WARRIOR[championName] || 'ragnar';
  const portrait = SPRITE_FILES[spriteKey] || SPRITE_FILES.ragnar;
  const seasonNumber = Number.isFinite(record.seasonNumber) ? record.seasonNumber : '—';
  const qualifierRank = Number.isFinite(record.qualifierRank) ? record.qualifierRank : '—';
  const qualifierPoints = Number.isFinite(record.qualifierPoints) ? record.qualifierPoints : 0;
  return `<section class="champion-tribute" aria-label="Last season champion tribute">
    <div class="champion-tribute-main"><img src="${escapeHTML(portrait)}" alt="${escapeHTML(championName)} portrait" loading="eager">
      <div><span>LAST SEASON’S CHAMPION · SEASON ${seasonNumber}</span><h2>${escapeHTML(championName)}</h2><p>${escapeHTML(championHouse)} claimed the Great 16 crown. The title is theirs until the next bell.</p></div>
    </div>
    <div class="champion-tribute-house"><small>YOUR HOUSE FINISH</small><b>${escapeHTML(record.finish || 'Season complete')}</b><span>${escapeHTML(record.playerWarrior || 'Your warrior')} · qualifier #${qualifierRank} · ${qualifierPoints} pts</span></div>
  </section>`;
}
function renderDraft(myTurn) {
  scene = 'hall';
  G.phase = 'draft';
  saveProgress();
  const myPos = G.order.findIndex((o) => o.me) + 1;
  const remaining = freeWarriors().length;
  ui.innerHTML = `<div class="panel draft-panel"><span class="section-kicker">THE LEAGUE BEGINS HERE</span><h1>⚔ DRAFT DAY ⚔</h1>
    <p class="draft-intro">32 warriors. 32 houses. One pick can change everything.</p>
    <p class="control-hint">Draft your fighter, then train and choose a strategy before each event. Fight previews wait for you · use the sound button or press M.</p>
    ${championTributeMarkup(G.previousSeason)}
    ${seasonChronicleMarkup()}
    ${commissionerBriefingMarkup()}
    <div class="draft-status"><span>YOUR PICK <b>#${myPos}</b> OF 32</span><span>${remaining} WARRIORS AVAILABLE</span>${myTurn ? '<b class="your-turn">YOUR TURN · CHOOSE YOUR WARRIOR</b>' : '<span class="cpu-picking">The houses are making their picks…</span>'}</div>
    ${!myTurn && G.storyline ? `<section class="season-story draft-story"><span>YOUR LEAGUE STORY STARTS NOW</span><h2>${G.storyline.latest.headline}</h2><p>${G.storyline.latest.text}</p></section>` : ''}
    ${myTurn ? '' : `<button id="go" class="primary-action">Begin the Fight League ▶</button>`}
    <div class="grid draft-grid">${G.warriors.map((w, i) => cardHTML(w, i, G.owners.some((o) => o.w === w), myTurn)).join('')}</div>
    <details class="draft-log"><summary>Draft log · ${G.log.length} picks</summary><div class="log">${G.log.join('<br>')}</div></details></div>`;
  mountSidekick('draft');
  wireCommissionerBriefing();
  if (myTurn) {
    const chooseWarrior = (card) => {
      if (!card || card.classList.contains('taken')) return;
      G.owners[0].w = G.warriors[+card.dataset.i];
      G.draftPick = G.pickNo + 1;
      G.log.unshift(`Pick ${G.pickNo + 1}: YOU select ${G.owners[0].w.name}!`);
      G.pickNo++;
      playWebSfx('confirm');
      play(cheerSfx);
      draftStep();
    };
    ui.querySelectorAll('.draft-choice').forEach((card) => {
      card.onclick = () => chooseWarrior(card);
      card.onkeydown = (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          chooseWarrior(card);
        }
      };
    });
  } else {
    ui.querySelector('#go').onclick = hub;
  }
}

// ---------- Simulation ----------
const STRATS = {
  aggressive: { atk: 1.25, def: 0.75 },
  balanced: { atk: 1, def: 1 },
  defensive: { atk: 0.8, def: 1.4 },
};
function tacticalRead(player, opponent) {
  const options = Object.entries(STRATS).map(([name, modifiers]) => {
    const outgoing = Math.max(3, player.atk * modifiers.atk - opponent.def * 0.7);
    const incoming = Math.max(3, opponent.atk - player.def * modifiers.def * 0.7);
    return { name, margin: player.hp / incoming - opponent.hp / outgoing };
  }).sort((a, b) => b.margin - a.margin);
  const recommended = options[0].name;
  let reason;
  if (recommended === 'aggressive') {
    reason = player.atk >= opponent.def * 1.7
      ? `Your ATK ${player.atk} can overwhelm their DEF ${opponent.def} before they settle in.`
      : 'The damage race favors pressing your attack before their next opening.';
  } else if (recommended === 'defensive') {
    reason = opponent.atk >= player.def * 1.7
      ? `Their ATK ${opponent.atk} is the danger; your stronger guard buys time to answer.`
      : `A longer fight favors your ${player.hp} HP staying power.`;
  } else {
    reason = 'The matchup is close; balanced tactics avoid giving away either side of the exchange.';
  }
  return { recommended, reason };
}
function fighter(w, strat) {
  const s = STRATS[strat || pick(Object.keys(STRATS))];
  return { w, hp: w.hp, max: w.hp, atk: w.atk * s.atk, def: w.def * s.def, shield: w.ab === 'shield' ? 3 : 0, poison: 0, stun: 0, t: 0 };
}
// One attack; returns event description
function attack(a, b) {
  const ev = { dmg: 0, text: '', heal: 0 };
  if (a.stun > 0) {
    a.stun--;
    ev.text = 'STUNNED';
    return ev;
  }
  if (b.w.ab === 'dodge' && Math.random() < 0.25) {
    ev.text = 'DODGE';
    return ev;
  }
  let atk = a.atk;
  if (a.w.ab === 'berserk' && a.hp < a.max * 0.4) atk *= 1.6;
  let dmg = Math.max(3, atk * r(0.8, 1.2) - b.def * 0.7);
  if (a.w.ab === 'crit' && Math.random() < 0.25) {
    dmg *= 2;
    ev.text = 'CRIT!';
  }
  if (b.shield > 0) {
    b.shield--;
    dmg *= 0.2;
    ev.text = 'BLOCK';
  }
  dmg = Math.round(dmg);
  b.hp -= dmg;
  ev.dmg = dmg;
  if (a.w.ab === 'lifesteal') {
    ev.heal = Math.round(dmg * 0.3);
    a.hp = Math.min(a.max, a.hp + ev.heal);
  }
  if (a.w.ab === 'poison') b.poison += 2;
  if (a.w.ab === 'stun' && Math.random() < 0.2) {
    b.stun = 1;
    ev.text = 'STUN!';
  }
  return ev;
}
function tickStatus(f) {
  let d = 0;
  if (f.poison) {
    d = f.poison;
    f.hp -= d;
  }
  if (f.w.ab === 'regen') f.hp = Math.min(f.max, f.hp + Math.round(f.max * 0.03));
  return d;
}
function nextActor(A, B) {
  // Speed-based timeline
  while (A.t < 100 && B.t < 100) {
    A.t += A.w.spd;
    B.t += B.w.spd;
  }
  if (A.t >= B.t) {
    A.t -= 100;
    return [A, B];
  }
  B.t -= 100;
  return [B, A];
}
function quickSim(w1, w2) {
  const A = fighter(w1);
  const B = fighter(w2);
  for (let i = 0; i < 300 && A.hp > 0 && B.hp > 0; i++) {
    const [x, y] = nextActor(A, B);
    attack(x, y);
    tickStatus(x);
  }
  const winner = A.hp > B.hp ? w1 : w2;
  recordRivalryResult(w1, w2, winner);
  return winner;
}

// ---------- Rivalry Chronicles ----------
const RIVALRY_TITLES = [
  'The Snack Table Cold War', 'The Great Helmet Dispute', 'The Unreturned Lunchbox',
  'The Extremely Personal Scoreboard', 'The Cape-and-Dagger Incident', 'The Grudge With Paperwork',
  'The Awkward Arena Reunion', 'The Case of the Missing Sock', 'The Broom-Cup Feud',
  'The Warm-Up Bench Standoff', 'The Unfinished High-Five', 'The Very Loud Misunderstanding',
];
function hashRivalry(key) {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
  return hash >>> 0;
}
function rivalryKey(w1, w2) {
  return JSON.stringify([w1.name, w2.name].sort());
}
function ensureRivalry(w1, w2) {
  const key = rivalryKey(w1, w2);
  if (!G.matchups) G.matchups = Object.create(null);
  if (!G.matchups[key]) {
    G.matchups[key] = {
      key,
      name: RIVALRY_TITLES[hashRivalry(key) % RIVALRY_TITLES.length],
      meetings: 0,
      wins: { [w1.name]: 0, [w2.name]: 0 },
      lastWinner: null,
      lastLoser: null,
    };
  }
  return G.matchups[key];
}
function rivalrySnapshot(w1, w2) {
  const record = ensureRivalry(w1, w2);
  return { ...record, wins: { ...record.wins } };
}
function recordRivalryResult(w1, w2, winner) {
  const record = ensureRivalry(w1, w2);
  const loser = winner === w1 ? w2 : w1;
  record.meetings++;
  record.wins[winner.name] = (record.wins[winner.name] || 0) + 1;
  record.lastWinner = winner.name;
  record.lastLoser = loser.name;
}
function rivalryScore(rivalry, w1, w2) {
  return [rivalry.wins[w1.name] || 0, rivalry.wins[w2.name] || 0];
}
function rivalryExchange(rivalry, w1, w2) {
  const [wins1, wins2] = rivalryScore(rivalry, w1, w2);
  if (!rivalry.meetings) {
    const openers = [
      `${w1.name}: “We’ve never met.” ${w2.name}: “Then why are you so confident?”`,
      `${w2.name}: “May the best warrior win.” ${w1.name}: “That was the plan.”`,
      `${w1.name}: “No hard feelings?” ${w2.name}: “Let’s see how hard the feelings get.”`,
      `${w2.name}: “Is this your side of the arena?” ${w1.name}: “It is now.”`,
    ];
    return openers[hashRivalry(rivalry.key) % openers.length];
  }
  if (rivalry.meetings >= 3 && Math.abs(wins1 - wins2) <= 1) {
    return `${w1.name}: “I saved you a spot on the warm-up bench.” ${w2.name}: “I still plan to win.”`;
  }
  if (wins1 === wins2) {
    return `${w1.name}: “We’re even.” ${w2.name}: “For now. I brought a tiny notebook.”`;
  }
  const lastWinner = rivalry.lastWinner === w1.name ? w1 : w2;
  const lastLoser = lastWinner === w1 ? w2 : w1;
  return `${lastLoser.name}: “I’ve trained for this rematch.” ${lastWinner.name}: “I’ve been trying not to bring it up.”`;
}
function pipRivalryComment(rivalry, w1, w2, afterResult = false, winner = null) {
  const [wins1, wins2] = rivalryScore(rivalry, w1, w2);
  const meetings = rivalry.meetings + (afterResult ? 1 : 0);
  const resultWins1 = wins1 + (afterResult && winner === w1 ? 1 : 0);
  const resultWins2 = wins2 + (afterResult && winner === w2 ? 1 : 0);
  if (!afterResult && !rivalry.meetings) return 'Pip senses the start of a legendary feud. Or a scheduling mix-up.';
  if (afterResult && rivalry.meetings === 0) return 'A first entry in the grudge ledger! I used a nice pen and everything.';
  if (afterResult && winner && winner.name === rivalry.lastLoser) return `${winner.name} avenged that old defeat! Pip’s grudge chart now has a satisfying arrow.`;
  if (meetings >= 3 && Math.abs(resultWins1 - resultWins2) <= 1) {
    return 'They keep calling this a grudge. I saw them share a thermos. That is friendship-shaped.';
  }
  if (!afterResult && wins1 !== wins2) {
    const leader = wins1 > wins2 ? w1 : w2;
    const trailing = leader === w1 ? w2 : w1;
    return `The old score says ${leader.name} leads ${Math.max(wins1, wins2)}–${Math.min(wins1, wins2)}. ${trailing.name} still has that “I demand a rematch” face.`;
  }
  if (afterResult && resultWins1 === resultWins2) return 'The score is even! Pip is updating the grudge chart with two perfectly symmetrical arrows.';
  if (afterResult) return 'I have updated the grudge chart. It now has arrows, underlining, and one dramatic doodle.';
  return 'These two have history. I can tell because nobody is waving.';
}
function rivalryAftermath(rivalry, w1, w2, winner) {
  const loser = winner === w1 ? w2 : w1;
  const [wins1, wins2] = rivalryScore(rivalry, w1, w2);
  const nextWins1 = wins1 + (winner === w1 ? 1 : 0);
  const nextWins2 = wins2 + (winner === w2 ? 1 : 0);
  const nextMeetings = rivalry.meetings + 1;
  if (!rivalry.meetings) return `${winner.name} wins the opening chapter. ${loser.name} has already requested a ruling from the snack table.`;
  if (nextMeetings >= 3 && Math.abs(nextWins1 - nextWins2) <= 1) return `Rematch verdict: ${winner.name} takes the bout, but the grudge is starting to look suspiciously like friendship.`;
  if (nextWins1 === nextWins2) return `Rematch verdict: ${winner.name} evens the series at ${nextWins1}–${nextWins2}. The crowd demands another chapter.`;
  const leader = nextWins1 > nextWins2 ? w1 : w2;
  return `Rematch verdict: ${winner.name} wins again. ${leader.name} now leads the series ${Math.max(nextWins1, nextWins2)}–${Math.min(nextWins1, nextWins2)}.`;
}
function warriorStoryRole(w) {
  const scores = [
    { key: 'hp', score: w.hp / 260, label: 'the road-tested survivor', tell: 'their deep stamina could turn a long fight into a war of attrition' },
    { key: 'atk', score: w.atk / 30, label: 'the knockout artist', tell: 'their heavy hands can change a fight with one clean opening' },
    { key: 'def', score: w.def / 14, label: 'the ironclad tactician', tell: 'their guard makes every opponent work for every inch' },
    { key: 'spd', score: w.spd / 15, label: 'the lightning technician', tell: 'their speed lets them dictate the rhythm before rivals can settle in' },
  ].sort((a, b) => b.score - a.score);
  return scores[0];
}
function addStoryBeat(headline, text) {
  if (!G.storyline) return null;
  const beat = { headline, text, event: EVENTS[G.event]?.name || 'The Great 16' };
  G.storyline.beats.push(beat);
  G.storyline.latest = beat;
  if (G.storyline.beats.length > 18) G.storyline.beats.shift();
  return beat;
}
function startLeagueStory() {
  const me = G.owners[0];
  const role = warriorStoryRole(me.w);
  const fieldAverage = G.owners.reduce((sum, owner) => sum + ovr(owner.w), 0) / G.owners.length;
  const rating = ovr(me.w);
  const overallRank = G.owners.slice().sort((a, b) => ovr(b.w) - ovr(a.w)).indexOf(me) + 1;
  const draftPick = G.draftPick || G.order.findIndex((owner) => owner.me) + 1;
  const expectation = rating >= fieldAverage + 7
    ? 'a frighteningly complete contender'
    : rating <= fieldAverage - 7 || draftPick >= 25
      ? 'a long-shot with a point to prove'
      : 'a sleeper the bracket may regret overlooking';
  G.storyline = { role, expectation, draftPick, overallRank, beats: [], wins: 0, losses: 0, streak: 0, bestStreak: 0 };
  let headline;
  if (rating >= fieldAverage + 7) headline = `THE TOP PICK HAS A TARGET: CAN ${me.w.name.toUpperCase()} DOMINATE?`;
  else if (draftPick >= 25 || rating <= fieldAverage - 7) headline = `LATE PICK, LOUD DREAMS: CAN ${me.w.name.toUpperCase()} MAKE THIS LEAGUE THEIRS?`;
  else headline = `${role.label.toUpperCase()} ARRIVES: IS THIS A SLEEPER RUN?`;
  const text = `Your #${draftPick} draft pick enters as ${expectation}: ${role.tell}. The scouting sheet reads HP ${me.w.hp}, ATK ${me.w.atk}, DEF ${me.w.def}, SPD ${me.w.spd}, with ${ABILITIES[me.w.ab].toLowerCase()}. They start ranked #${overallRank} by raw OVR; now the league has to decide whether the numbers were a warning or a promise.`;
  addStoryBeat(headline, text);
}
function matchupLore(me, opponent, eventTitle) {
  const player = me.w;
  const rival = opponent.w;
  const rivalry = ensureRivalry(player, rival);
  const ratingGap = ovr(player) - ovr(rival);
  const standings = G.owners.slice().sort(compareStandings);
  const rank = standings.indexOf(me) + 1;
  const stakes = rank <= 16
    ? `Sitting #${rank}, ${me.name} is defending a place inside the Great 16. Every point has teeth.`
    : `At #${rank}, ${me.name} needs a result to make the Great 16 cutline feel reachable.`;
  const normalizedEdges = [
    { name: 'stamina', value: player.hp / 260 - rival.hp / 260 },
    { name: 'power', value: player.atk / 30 - rival.atk / 30 },
    { name: 'defense', value: player.def / 14 - rival.def / 14 },
    { name: 'speed', value: player.spd / 15 - rival.spd / 15 },
  ];
  const edge = normalizedEdges.reduce((best, item) => Math.abs(item.value) > Math.abs(best.value) ? item : best);
  const statBeat = Math.abs(edge.value) < 0.08
    ? `The ${edge.name} matchup is nearly even, so one ability trigger could write the whole scene.`
    : `${edge.value > 0 ? player.name : rival.name} owns the clearest ${edge.name} edge; the other side will need a smart answer.`;
  const expectation = ratingGap >= 9
    ? `${player.name} enters as the favorite, but a favorite is just an upset waiting to happen.`
    : ratingGap <= -9
      ? `${player.name} is the underdog by the scouting numbers, with a chance to steal the whole headline.`
      : `The ratings are close enough that nobody gets to call this one early.`;
  const personal = G.storyline ? `${player.name}, ${G.storyline.role.label}, is building a league run around ${G.storyline.expectation}.` : `${player.name} is fighting to define this league run.`;
  const history = rivalry.meetings
    ? `Their rivalry stands ${rivalry.wins[player.name] || 0}–${rivalry.wins[rival.name] || 0} after ${rivalry.meetings} meeting${rivalry.meetings === 1 ? '' : 's'}; the old result is still in the room.`
    : `${player.era} meets ${rival.era} for the first time, and both corners insist they have the better story.`;
  return `${eventTitle}: ${personal} ${history} ${expectation} ${statBeat} ${stakes}`;
}
function leagueStoryMarkup() {
  const story = G.storyline;
  if (!story?.latest) return '';
  const recent = story.beats.slice(-4, -1).reverse();
  return `<section class="season-story" aria-live="polite"><span>THE LEAGUE CHRONICLE · ${story.wins} W / ${story.losses} L</span>
    <h2>${story.latest.headline}</h2><p>${story.latest.text}</p>
    ${recent.length ? `<details><summary>Earlier headlines from this run</summary><ol>${recent.map((beat) => `<li><b>${beat.headline}</b><span>${beat.event} — ${beat.text}</span></li>`).join('')}</ol></details>` : ''}</section>`;
}
function recordPlayerStory(won, opponent, title, playerRating, opponentRating) {
  const story = G.storyline;
  if (!story) return null;
  if (won) {
    story.wins++;
    story.streak++;
    story.bestStreak = Math.max(story.bestStreak, story.streak);
    awardCareerHonor('first-win');
    if (opponentRating >= playerRating + 8) awardCareerHonor('upset');
    if (story.streak >= 3) awardCareerHonor('streak-3');
  } else {
    story.losses++;
    story.streak = 0;
  }
  let headline;
  let text;
  if (won && opponentRating >= playerRating + 8) {
    headline = `UPSET ALERT: ${G.owners[0].w.name.toUpperCase()} FLIPS THE SCRIPT`;
    text = `The scouting numbers favored ${opponent.name}, but ${G.owners[0].w.name} found the answer in the arena. The ${story.role.label} just made the standings—and the doubters—take notice.`;
  } else if (won && story.streak >= 3) {
    headline = `${G.owners[0].w.name.toUpperCase()} IS ON A ${story.streak}-FIGHT TEAR`;
    text = `${G.owners[0].w.name} has turned ${story.streak} straight wins into a warning to the whole league. This is no longer a cute underdog story; the ${story.role.label} is hunting the bracket.`;
  } else if (won) {
    headline = `${G.owners[0].w.name.toUpperCase()} ANSWERS THE BELL WITH A WIN`;
    text = `${G.owners[0].w.name} gets the result over ${opponent.w.name} in ${title}. ${story.role.tell[0].toUpperCase()}${story.role.tell.slice(1)}—and the league's headline just got a little louder.`;
  } else if (playerRating >= opponentRating + 8) {
    headline = `THE FAVORITE STUMBLES: CAN ${G.owners[0].w.name.toUpperCase()} RESET?`;
    text = `${opponent.w.name} spoiled the script in ${title}. The ${story.role.label} takes a first real bruise, and now everyone wants to see how ${G.owners[0].w.name} responds.`;
  } else {
    headline = `A SETBACK, NOT THE END: ${G.owners[0].w.name.toUpperCase()} MUST ANSWER BACK`;
    text = `${opponent.w.name} takes this chapter in ${title}, but the league run is still alive. ${G.owners[0].w.name} has to turn frustration into fuel before the cutline moves again.`;
  }
  return addStoryBeat(headline, text);
}

// ---------- Season Hub ----------
const EVENTS = [
  { name: 'Village Duel', kind: 'duel', description: 'The league’s opening bell. Thirty-two houses start their stories; a win earns 3 qualifier points.' },
  { name: 'Grassroots Cup I', kind: 'grassroots', size: 8, description: 'Eight hungry newcomers enter a single-elimination cup. Every round you win brings more qualifier points.' },
  { name: 'Border Duel', kind: 'duel', description: 'A border-town grudge night where reputations travel faster than the fighters. A win earns 3 qualifier points.' },
  { name: 'Frontier Open', kind: 'mid', size: 12, description: 'A 12-warrior knockout open. Four fighters earn first-round byes; everyone in the field can score qualifier points.' },
  { name: 'Grassroots Cup II', kind: 'grassroots', size: 8, description: 'The second 8-warrior knockout. The first cup made names; this one tests whether they can last.' },
  { name: 'LEAGUE CHAMPIONSHIP', kind: 'midseason', size: 32, description: 'The whole league is in: all 32 warriors fight through a full single-elimination bracket for the biggest points haul.' },
  { name: 'Riverside Duel', kind: 'duel', description: 'A one-off league bout beside the floodlit river. The water carries every cheer—and every excuse. A win earns 3 points.' },
  { name: 'Grassroots Cup III', kind: 'grassroots', size: 8, description: 'Eight warriors, one bracket, and a crowd that loves an underdog. Every round you win brings more qualifier points.' },
  { name: 'Lantern Row Duel', kind: 'duel', description: 'A late-night street-card classic. One duel, one spotlight, and 3 qualifier points for the winner.' },
  { name: 'Crown Open', kind: 'mid', size: 12, description: 'A 12-warrior knockout open. Four fighters earn first-round byes; everyone in the field can score qualifier points.' },
  { name: 'Champions’ Duel', kind: 'duel', description: 'A high-pressure league duel for warriors with something to prove. A win earns 3 qualifier points.' },
  { name: 'Grassroots Cup IV', kind: 'grassroots', size: 8, description: 'The final grassroots cup. Eight hopefuls fight for a last giant leap up the standings.' },
  { name: 'Last-Chance Duel', kind: 'duel', description: 'A crucial late-league bout. A win earns 3 points and could keep the Great 16 dream alive.' },
  { name: 'Midnight Spotlight Duel', kind: 'duel', description: 'A marquee duel under the arena’s midnight lamps. Every house is watching; a win earns 3 points.' },
  { name: 'Final Bell Duel', kind: 'duel', description: 'The qualifier’s final one-on-one. Three points remain on the table—and no one gets another chance.' },
];
function compareStandings(a, b) {
  return b.pts - a.pts || b.eventWins - a.eventWins || ovr(b.w) - ovr(a.w) || a.name.localeCompare(b.name);
}
function eventMaximumPoints(event) {
  if (event.kind === 'duel') return 3;
  if (event.kind === 'grassroots') return 16;
  if (event.kind === 'mid') return 22;
  return 32;
}
function recordEventGains(pointsBefore, eventName) {
  G.owners.forEach((owner) => {
    owner.lastGain = owner.pts - pointsBefore.get(owner);
  });
  G.lastCompletedEvent = eventName;
}
function qualificationRace(table) {
  const me = G.owners[0];
  const rank = table.indexOf(me) + 1;
  const cutoff = table[15];
  const nextOut = table[16];
  const remainingPoints = EVENTS.slice(G.event).reduce((sum, event) => sum + eventMaximumPoints(event), 0);
  const upcomingPoints = eventMaximumPoints(EVENTS[G.event]);
  const pointsFromLine = me.pts - cutoff.pts;
  const hypotheticalRank = (owner, bonus) => G.owners
    .map((candidate) => candidate === owner ? { ...candidate, pts: candidate.pts + bonus } : candidate)
    .sort(compareStandings)
    .findIndex((candidate) => candidate.me) + 1;

  if (rank <= 16 && me.pts - nextOut.pts > remainingPoints) {
    return { key: 'safe', label: 'SAFELY QUALIFIED', detail: `You are #${rank}, with a ${me.pts - nextOut.pts}-point cushion over #17. Just ${remainingPoints} points remain available in this qualifier run.` };
  }
  if (G.event === EVENTS.length - 1 && rank > 16) {
    if (hypotheticalRank(me, remainingPoints) <= 16) {
      return { key: 'final-chase', label: 'CHASING THE FINAL EVENT’S LAST POINTS', detail: `You are #${rank}; the current cutline is ${Math.max(0, cutoff.pts - me.pts)} point${Math.max(0, cutoff.pts - me.pts) === 1 ? '' : 's'} ahead, with up to ${remainingPoints} still available. Equal totals break on event wins, warrior OVR, then house name.` };
    }
    return { key: 'out', label: 'OUT OF REACH', detail: `You are #${rank}, and even the full ${remainingPoints}-point maximum would not move you into the Great 16.` };
  }
  if (rank > 16 && hypotheticalRank(me, remainingPoints) > 16) {
    return { key: 'out', label: 'OUT OF CONTENTION', detail: `You are #${rank}; even winning every remaining event would not reach the current cutline.` };
  }
  if (rank <= 16 || cutoff.pts - me.pts <= upcomingPoints) {
    const line = rank <= 16 ? `#17 is ${Math.max(0, pointsFromLine)} points behind you` : `#16 is ${Math.max(0, cutoff.pts - me.pts)} points ahead`;
    return { key: 'bubble', label: 'ON THE BUBBLE', detail: `You are #${rank}; ${line}. Results in the remaining events can still shift the cutline.` };
  }
  return { key: 'chasing', label: 'CHASING THE CUTLINE', detail: `You are #${rank}, ${cutoff.pts - me.pts} points behind #16. Up to ${remainingPoints} points remain available.` };
}
function ensureEventScouting() {
  if (G.eventScouting?.eventIndex === G.event) return G.eventScouting;
  const event = EVENTS[G.event];
  const me = G.owners[0];
  let scouting;
  if (event.kind === 'duel') {
    const candidates = G.owners.filter((owner) => !owner.me);
    const opponent = pick(candidates);
    scouting = {
      eventIndex: G.event,
      kind: 'duel',
      opponent,
      cpuOwners: shuffle(candidates.filter((owner) => owner !== opponent)),
    };
  } else {
    const participants = event.kind === 'midseason'
      ? G.owners.slice()
      : [me, ...shuffle(G.owners.filter((owner) => !owner.me)).slice(0, event.size - 1)];
    const bracket = buildTournamentBracket(participants);
    const playerSlot = bracket.indexOf(me);
    const adjacentSlot = playerSlot % 2 === 0 ? playerSlot + 1 : playerSlot - 1;
    const opponent = bracket[adjacentSlot] || null;
    let nextRoundOpponents = [];
    if (!opponent && playerSlot >= 0) {
      const playerNextSlot = Math.floor(playerSlot / 2);
      const rivalNextSlot = playerNextSlot % 2 === 0 ? playerNextSlot + 1 : playerNextSlot - 1;
      nextRoundOpponents = [bracket[rivalNextSlot * 2], bracket[rivalNextSlot * 2 + 1]].filter(Boolean);
    }
    scouting = { eventIndex: G.event, kind: 'tournament', participants, bracket, opponent, nextRoundOpponents };
  }
  G.owners.forEach((owner) => {
    if (!owner.me) owner.w[pick(['atk', 'def', 'spd'])] += ri(1, 2);
  });
  G.eventScouting = scouting;
  return scouting;
}
function scoutingFighterCardHTML(owner, tag) {
  const w = owner.w;
  const spriteKey = SPRITE_BY_WARRIOR[w.name] || w.spriteKey || 'ragnar';
  const sprite = SPRITE_FILES[spriteKey] || SPRITE_FILES.ragnar;
  const edge = warriorStoryRole(w);
  return `<article class="scout-fighter">
    <div class="scout-fighter-heading"><span>${escapeHTML(tag)}</span><b>OVR ${ovr(w)}</b></div>
    <div class="scout-fighter-profile"><img src="${escapeHTML(sprite)}" alt="${escapeHTML(w.name)} portrait" loading="eager"><div><small>${escapeHTML(owner.name)}</small><h3>${escapeHTML(w.em)} ${escapeHTML(w.name)}</h3><span>${escapeHTML(w.era)}</span></div></div>
    <div class="scout-stats"><span><small>HP</small>${w.hp}</span><span><small>ATK</small>${w.atk}</span><span><small>DEF</small>${w.def}</span><span><small>SPD</small>${w.spd}</span></div>
    <p class="scout-edge"><b>TOP EDGE</b>${edge.key.toUpperCase()} · ${w[edge.key]}</p>
    <p class="scout-ability"><b>ABILITY</b>${escapeHTML(ABILITIES[w.ab])}</p>
  </article>`;
}
function scoutingMarkup(event, scouting) {
  const isBye = event.kind !== 'duel' && !scouting.opponent;
  const rivals = scouting.opponent ? [scouting.opponent] : (scouting.nextRoundOpponents || []);
  const rivalTag = !isBye ? 'NEXT OPPONENT' : rivals.length === 1 ? 'PROJECTED NEXT OPPONENT' : 'POSSIBLE NEXT OPPONENT';
  const note = !isBye
    ? 'Stats show the scouting report after CPU camp; your training and strategy apply to your warrior.'
    : rivals.length === 1
      ? 'You have a first-round bye. This is your scheduled opponent when you enter the bracket.'
      : 'You have a first-round bye. The card shows who could emerge from your next bracket matchup.';
  const tactical = scouting.opponent ? tacticalRead(G.owners[0].w, scouting.opponent.w) : null;
  return `<section class="scouting-report" aria-label="Pre-fight scouting">
    <div class="scouting-report-heading"><div><span class="section-kicker">SCOUTING REPORT</span><b>${isBye ? 'Your opening-round bye' : event.kind === 'duel' ? 'Your duel opponent' : 'Your opening opponent'}</b></div><small>BEFORE CAMP & STRATEGY</small></div>
    <div class="scouting-matchup">${scoutingFighterCardHTML(G.owners[0], 'YOUR WARRIOR')}<span class="scouting-vs">VS</span><div class="scouting-rivals">${rivals.map((owner) => scoutingFighterCardHTML(owner, rivalTag)).join('') || '<div class="scouting-no-rival">Your next opponent will be set after the bye.</div>'}</div></div>
    ${tactical ? `<p class="scout-tactical-read"><b>TACTICAL READ · ${tactical.recommended.toUpperCase()}</b>${tactical.reason} Advisory only — pick any strategy that suits your plan.</p>` : ''}
    <p class="scouting-note">${note}</p>
  </section>`;
}
function hub() {
  scene = 'hall';
  G.phase = 'hub';
  const me = G.owners[0];
  if (G.event >= EVENTS.length) return qualify();
  const ev = EVENTS[G.event];
  if (G.prepEvent !== G.event) {
    G.prepEvent = G.event;
    G.prepTraining = null;
    G.prepMessage = '';
    G.prepResolvedEvent = -1;
  }
  const scouting = ensureEventScouting();
  saveProgress();
  const selectedTraining = G.prepTraining;
  const trainingPreview = selectedTraining === 'coach'
    ? 'Elite Coach selected: on success, +15 HP, +2 ATK, +1 DEF, +1 SPD; 25% injury risk. Begin Event to resolve camp.'
    : selectedTraining
      ? `${({ hp: 'Endurance', atk: 'Strength', def: 'Armor Drills', spd: 'Agility' })[selectedTraining]} selected. ${({ hp: '+20 HP', atk: '+3 ATK', def: '+2 DEF', spd: '+2 SPD' })[selectedTraining]} will apply when you begin the event.`
      : '';
  const table = G.owners.slice().sort(compareStandings);
  const race = qualificationRace(table);
  const format = ev.kind === 'duel' ? 'LEAGUE DUEL' : ev.kind === 'grassroots' ? '8-WARRIOR CUP' : ev.kind === 'mid' ? '12-WARRIOR OPEN' : '32-WARRIOR CHAMPIONSHIP';
  const schedule = EVENTS.map((item, i) => `<span class="schedule-chip ${i < G.event ? 'done' : i === G.event ? 'current' : ''}"><small>${String(i + 1).padStart(2, '0')}</small>${item.name}</span>`).join('');
  const standingsRows = table.map((owner, i) => `${i === 16 ? '<tr class="cutline-marker"><td colspan="6">GREAT 16 CUTLINE · TOP 16 ADVANCE</td></tr>' : ''}<tr class="${i < 16 ? 'qualifier' : 'outside'} ${owner.me ? 'me' : ''}"><td class="rank-cell">${String(i + 1).padStart(2, '0')}<small>${i < 16 ? 'IN' : 'OUT'}</small></td><td>${owner.name}</td><td>${owner.w.em} ${owner.w.name}</td><td>${owner.eventWins}</td><td class="gain ${owner.lastGain > 0 ? 'positive' : ''}">${owner.lastGain === null ? '—' : `+${owner.lastGain}`}</td><td><b>${owner.pts}</b></td></tr>`).join('');
  ui.innerHTML = `<div class="panel league-panel"><span class="section-kicker">THE FIGHT LEAGUE</span><h1>${ev.name}</h1>
    <p class="season-progress">EVENT ${String(G.event + 1).padStart(2, '0')} / ${EVENTS.length} · TOP 16 IN QUALIFIER POINTS ADVANCE TO THE GREAT 16</p>
    <div class="season-schedule" aria-label="League event schedule">${schedule}</div>
    ${G.lastEventSummary ? `<p class="last-result">${G.lastEventSummary}</p>` : ''}
    ${newCareerHonorsMarkup()}
    ${leagueStoryMarkup()}
    <div class="event-callout"><b>${format}</b><span>${ev.description}</span><small>Train and set your strategy, then your warrior enters this event. Every event contributes to Great 16 qualification.</small></div>
    ${G.previousSeason ? seasonRecordMarkup(G.previousSeason, 'LAST SEASON · HOUSE RECORD') : ''}
    ${seasonChronicleMarkup()}
    ${commissionerBriefingMarkup()}
    <section class="race-card race-${race.key}" aria-live="polite"><div><small>YOUR QUALIFICATION STATUS</small><b>${race.label}</b></div><p>${race.detail}</p><span>${G.lastCompletedEvent ? `Recent gains: ${G.lastCompletedEvent}` : 'Recent gains will appear after the first event.'}</span></section>
    <section class="management-grid" aria-label="Warrior management">
      <article class="management-panel athlete-panel">
        <div class="management-heading"><div><span class="section-kicker">YOUR CONTENDER</span><h2>Fight Profile</h2></div><span class="ready-badge">READY</span></div>
        ${cardHTML(me.w, -1)}
        <p class="athlete-note">A legend is built one event at a time. Train before the bell to shape your fighter’s strengths.</p>
      </article>
      <section class="management-panel training-panel" aria-labelledby="training-heading">
        <div class="management-heading"><div><span class="section-kicker">CAMP & CORNER</span><h2 id="training-heading">Prepare for the Fight</h2></div><span class="training-event">BEFORE EVENT ${String(G.event + 1).padStart(2, '0')}</span></div>
        ${scoutingMarkup(ev, scouting)}
        <div class="training-actions" aria-label="Training options">
          <button type="button" class="training-option ${selectedTraining === 'hp' ? 'sel' : ''}" data-t="hp" aria-pressed="${selectedTraining === 'hp'}" ${selectedTraining ? 'disabled' : ''}><b>Endurance</b><small>+20 HP · build staying power</small></button>
          <button type="button" class="training-option ${selectedTraining === 'atk' ? 'sel' : ''}" data-t="atk" aria-pressed="${selectedTraining === 'atk'}" ${selectedTraining ? 'disabled' : ''}><b>Strength</b><small>+3 ATK · hit harder</small></button>
          <button type="button" class="training-option ${selectedTraining === 'def' ? 'sel' : ''}" data-t="def" aria-pressed="${selectedTraining === 'def'}" ${selectedTraining ? 'disabled' : ''}><b>Armor Drills</b><small>+2 DEF · hold the line</small></button>
          <button type="button" class="training-option ${selectedTraining === 'spd' ? 'sel' : ''}" data-t="spd" aria-pressed="${selectedTraining === 'spd'}" ${selectedTraining ? 'disabled' : ''}><b>Agility</b><small>+2 SPD · seize the tempo</small></button>
          <button type="button" class="training-option coach-option ${selectedTraining === 'coach' ? 'sel' : ''}" data-t="coach" aria-pressed="${selectedTraining === 'coach'}" ${selectedTraining ? 'disabled' : ''}><b>Elite Coach</b><small>Boost all stats · 25% injury risk</small></button>
        </div>
        <div class="strategy-heading"><div><span class="section-kicker">CHOOSE YOUR APPROACH</span><h2>Fight Strategy</h2></div><span>Set before every bout</span></div>
        <div class="strategy-options" role="group" aria-label="Fight strategy">
          <button type="button" data-s="aggressive" class="strategy-option ${G.strategy === 'aggressive' ? 'sel' : ''}" aria-pressed="${G.strategy === 'aggressive'}"><b>Aggressive</b><small>+25% ATK · −25% DEF</small></button>
          <button type="button" data-s="balanced" class="strategy-option ${G.strategy === 'balanced' ? 'sel' : ''}" aria-pressed="${G.strategy === 'balanced'}"><b>Balanced</b><small>Reliable all-rounder</small></button>
          <button type="button" data-s="defensive" class="strategy-option ${G.strategy === 'defensive' ? 'sel' : ''}" aria-pressed="${G.strategy === 'defensive'}"><b>Defensive</b><small>−20% ATK · +40% DEF</small></button>
        </div>
        <p class="training-note">Choose one training option, set your strategy, then press Begin Event. Your strategy can change again before the next event.</p>
        <div id="msg" class="training-message" aria-live="polite">${trainingPreview}</div>
        <button type="button" id="begin-event" class="primary-action prep-launch" ${selectedTraining ? '' : 'disabled'}>${selectedTraining ? 'BEGIN EVENT ▶' : 'Choose one training option to continue'}</button>
      </section>
    </section>
    <div class="standings-heading"><h2>Qualifier Standings</h2><small>Ranks 1–16 advance · latest event gain shown for every house</small></div>
    <p class="tie-break-note"><b>Tie-break:</b> total qualifier points → event wins → warrior OVR → house name (A–Z).</p>
    <div class="standings-scroll" role="region" aria-label="Live qualifier standings" tabindex="0"><table class="standings-table"><thead><tr><th>RANK</th><th>HOUSE</th><th>WARRIOR</th><th>EVENT WINS</th><th>LAST EVENT +PTS</th><th>TOTAL</th></tr></thead><tbody>${standingsRows}</tbody></table></div></div>`;
  mountSidekick('hub');
  wireCommissionerBriefing();
  ui.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => {
    G.strategy = b.dataset.s;
    saveProgress();
    playWebSfx('select');
    ui.querySelectorAll('[data-s]').forEach((option) => {
      const selected = option === b;
      option.classList.toggle('sel', selected);
      option.setAttribute('aria-pressed', String(selected));
    });
    const strategyName = `${b.dataset.s[0].toUpperCase()}${b.dataset.s.slice(1)}`;
    const message = ui.querySelector('#msg');
    if (message) message.textContent = G.prepTraining
      ? `${strategyName} strategy selected. Press Begin Event when you’re ready to resolve camp.`
      : `${strategyName} strategy selected for your next fight.`;
    const launch = ui.querySelector('#begin-event');
    if (launch && G.prepTraining) launch.setAttribute('aria-label', `Begin ${EVENTS[G.event].name} with ${strategyName} strategy`);
  });
  ui.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => train(b.dataset.t));
  ui.querySelector('#begin-event').onclick = launchPreparedEvent;
}
function resolveTraining(t) {
  const w = G.owners[0].w;
  if (t === 'coach') {
    if (Math.random() < 0.25) {
      w.hp -= 15;
      return 'Injury! -15 HP. ';
    }
    w.hp += 15; w.atk += 2; w.def += 1; w.spd += 1;
    return 'Elite coaching paid off! ';
  }
  const gain = { hp: 20, atk: 3, def: 2, spd: 2 }[t];
  w[t] += gain;
  return `+${gain} ${t.toUpperCase()}. `;
}
function train(t) {
  if (G.prepEvent !== G.event || G.prepTraining) return;
  G.prepTraining = t;
  saveProgress();
  playWebSfx('select');
  ui.querySelectorAll('[data-t]').forEach((button) => {
    const selected = button.dataset.t === t;
    button.classList.toggle('sel', selected);
    button.setAttribute('aria-pressed', String(selected));
    button.disabled = true;
  });
  const preview = t === 'coach'
    ? 'Elite Coach selected: on success, +15 HP, +2 ATK, +1 DEF, +1 SPD; 25% injury risk. Begin Event to resolve camp.'
    : `${({ hp: 'Endurance', atk: 'Strength', def: 'Armor Drills', spd: 'Agility' })[t]} selected. ${({ hp: '+20 HP', atk: '+3 ATK', def: '+2 DEF', spd: '+2 SPD' })[t]} will apply when you begin the event.`;
  const message = ui.querySelector('#msg');
  if (message) message.textContent = preview;
  const launch = ui.querySelector('#begin-event');
  if (launch) {
    launch.disabled = false;
    launch.textContent = 'BEGIN EVENT ▶';
    launch.setAttribute('aria-label', `Begin ${EVENTS[G.event].name} with ${G.strategy} strategy`);
    launch.focus();
  }
}
function launchPreparedEvent() {
  if (G.prepEvent !== G.event || !G.prepTraining) return;
  const launch = ui.querySelector('#begin-event');
  if (launch) launch.disabled = true;
  if (G.prepResolvedEvent !== G.event) {
    G.prepMessage = resolveTraining(G.prepTraining);
    G.prepResolvedEvent = G.event;
    saveProgress();
  }
  playWebSfx('confirm');
  runEvent(G.prepMessage);
}
function runEvent(msg) {
  const event = EVENTS[G.event];
  const scouting = ensureEventScouting();
  const startingPoints = new Map(G.owners.map((owner) => [owner, owner.pts]));
  if (event.kind === 'duel') {
    G.pendingEvent = {
      kind: 'duel', event, msg, startingPoints,
      opponent: scouting.opponent, cpuOwners: scouting.cpuOwners,
    };
  } else {
    G.pendingEvent = {
      kind: 'tournament', event, msg, startingPoints,
      participants: scouting.participants, bracket: scouting.bracket,
    };
  }
  renderEventPreview();
}
function previewFighterHTML(owner, player = false) {
  const w = owner.w;
  const spriteKey = SPRITE_BY_WARRIOR[w.name] || w.spriteKey;
  const spriteSrc = SPRITE_FILES[spriteKey] || SPRITE_FILES.ragnar;
  return `<article class="preview-fighter ${player ? 'player' : ''}">
    <span class="fighter-portrait"><img src="${spriteSrc}" alt="${w.name}" loading="eager" decoding="async"><span class="portrait-fallback" aria-hidden="true">${w.em}</span></span>
    <div><span class="owner-tag">${player ? 'YOUR WARRIOR · ' : ''}${owner.name}</span><h2>${w.em} ${w.name}</h2>
      <p>${w.era} · OVR ${ovr(w)}</p><p>HP ${w.hp} · ATK ${w.atk} · DEF ${w.def} · SPD ${w.spd}</p>
      <p class="ability">${ABILITIES[w.ab]}</p></div></article>`;
}
function wirePreviewSprites() {
  ui.querySelectorAll('.fighter-portrait img').forEach((img) => {
    if (img.dataset.previewWired) return;
    img.dataset.previewWired = 'true';
    const frame = img.closest('.fighter-portrait');
    img.addEventListener('load', () => {
      frame.classList.add('is-loaded');
      frame.classList.remove('is-failed');
    });
    img.addEventListener('error', () => {
      if (!img.dataset.retried) {
        img.dataset.retried = 'true';
        img.src = `${img.src}${img.src.includes('?') ? '&' : '?'}retry=1`;
      } else {
        frame.classList.add('is-failed');
      }
    });
    if (img.complete) {
      if (img.naturalWidth) frame.classList.add('is-loaded');
      else img.dispatchEvent(new Event('error'));
    }
  });
}
function renderEventPreview() {
  const pending = G.pendingEvent;
  const event = pending.event;
  const isDuel = pending.kind === 'duel';
  const format = event.kind === 'grassroots' ? '8-WARRIOR KNOCKOUT' : event.kind === 'mid' ? '12-WARRIOR OPEN' : '32-WARRIOR CHAMPIONSHIP';
  const roster = isDuel ? '' : `<h2>Confirmed Field · ${pending.participants.length} Warriors</h2>
    <div class="preview-roster">${pending.participants.map((owner, i) => `<div class="preview-roster-item"><span>${String(i + 1).padStart(2, '0')} · ${owner.w.em} ${owner.w.name}${owner.me ? ' · YOU' : ''}</span><b>OVR ${ovr(owner.w)}</b></div>`).join('')}</div>`;
  const match = isDuel ? `<div class="preview-fighters">${previewFighterHTML(G.owners[0], true)}<div class="preview-vs">VS</div>${previewFighterHTML(pending.opponent)}</div>` : '';
  let drawPreview = '';
  if (!isDuel) {
    const playerSlot = pending.bracket.indexOf(G.owners[0]);
    const firstOpponent = playerSlot % 2 === 0 ? pending.bracket[playerSlot + 1] : pending.bracket[playerSlot - 1];
    drawPreview = firstOpponent
      ? `<div class="event-callout"><b>YOUR OPENING DRAW</b><span>${G.owners[0].w.em} ${G.owners[0].w.name} vs ${firstOpponent.w.em} ${firstOpponent.w.name} · ${event.kind === 'grassroots' ? 'Quarterfinal' : event.kind === 'mid' ? 'Opening Round' : 'Round of 32'}. The draw is set; every one of your bouts gets its own matchup preview.</span></div>`
      : `<div class="event-callout"><b>YOUR OPENING DRAW</b><span>${G.owners[0].w.em} ${G.owners[0].w.name} receives a first-round bye. Your matchup preview will appear when your next-round opponent is decided.</span></div>`;
  }
  ui.innerHTML = `<div class="panel event-preview">
    <span class="preview-kicker">EVENT ${G.event + 1} / ${EVENTS.length} · ${isDuel ? 'MATCHUP PREVIEW' : 'TOURNAMENT PREVIEW'}</span>
    <h1>${event.name}</h1><p class="preview-intro">${pending.msg ? `${pending.msg}<br>` : ''}${isDuel ? event.description : `${format} · ${event.description}`}</p>
    ${match}${drawPreview}${roster}
    <p class="preview-note">${isDuel ? `Win this bout to earn 3 qualifier points. Current strategy: ${G.strategy}. The fight begins only when you press the button.` : 'Tournament opponents and the opening draw are set. CPU bouts resolve automatically; your fights wait for your decision.'}</p>
    ${isDuel ? '' : `<label class="auto-fight-toggle"><input id="auto-fights" type="checkbox" ${G.autoFight ? 'checked' : ''}> Auto-start my matchup previews for this event</label>`}
    <button id="confirm-event" class="preview-start">${isDuel ? 'START THIS FIGHT ▶' : 'BEGIN TOURNAMENT ▶'}</button>
  </div>`;
  wirePreviewSprites();
  const autoToggle = ui.querySelector('#auto-fights');
  if (autoToggle) autoToggle.onchange = (e) => { G.autoFight = e.target.checked; };
  ui.querySelector('#confirm-event').onclick = () => {
    const button = ui.querySelector('#confirm-event');
    if (button) button.disabled = true;
    const selected = G.pendingEvent;
    G.pendingEvent = null;
    G.autoFight = selected.kind === 'tournament' && ui.querySelector('#auto-fights').checked;
    if (selected.kind === 'duel') {
      for (let i = 0; i < selected.cpuOwners.length; i += 2) {
        const left = selected.cpuOwners[i];
        const right = selected.cpuOwners[i + 1];
        const winner = quickSim(left.w, right.w) === left.w ? left : right;
        winner.pts += 3;
        winner.eventWins++;
      }
      const me = G.owners[0];
      const opp = selected.opponent;
      beginLiveBattle(me, opp, `${selected.event.name} vs ${opp.name}`, (won) => {
        const winner = won ? me : opp;
        winner.pts += 3;
        winner.eventWins++;
        recordEventGains(selected.startingPoints, selected.event.name);
        const earned = me.pts - selected.startingPoints.get(me);
        G.lastEventSummary = `${selected.event.name} complete — ${won ? 'Victory' : 'Defeat'} against ${opp.w.name}; +${earned} qualifier points.`;
        G.event++;
        G.autoFight = false;
        hub();
      });
    } else {
      runTournament(selected.event, selected.participants, selected.startingPoints, selected.bracket);
    }
  };
}
function shuffle(items) {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = ri(0, i);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function tournamentRules(kind) {
  if (kind === 'grassroots') return {
    awards: [2, 6, 10], champion: 16,
    labels: ['Quarterfinalist', 'Semi-finalist', 'Runner-up'],
    rounds: ['Quarterfinal', 'Semifinal', 'Final'],
  };
  if (kind === 'mid') return {
    awards: [2, 6, 10, 15], champion: 22,
    labels: ['Opening-round exit', 'Quarterfinalist', 'Semi-finalist', 'Runner-up'],
    rounds: ['Opening Round', 'Quarterfinal', 'Semifinal', 'Final'],
  };
  return {
    awards: [2, 4, 8, 14, 22], champion: 32,
    labels: ['Round-of-32 exit', 'Round-of-16 exit', 'Quarterfinalist', 'Semi-finalist', 'Runner-up'],
    rounds: ['Round of 32', 'Round of 16', 'Quarterfinal', 'Semifinal', 'Final'],
  };
}
function buildTournamentBracket(participants) {
  const bracketSize = 2 ** Math.ceil(Math.log2(participants.length));
  const byeCount = bracketSize - participants.length;
  const seeded = shuffle(participants);
  const bracket = [];
  let entrant = 0;
  for (let match = 0; match < bracketSize / 2; match++) {
    if (match < byeCount) bracket.push(seeded[entrant++], null);
    else bracket.push(seeded[entrant++], seeded[entrant++]);
  }
  return bracket;
}
function runTournament(event, participants, startingPoints, preparedBracket = null) {
  const me = G.owners[0];
  const rules = tournamentRules(event.kind);
  const bracket = preparedBracket || buildTournamentBracket(participants);
  const state = { placement: null };
  const advanceRound = (round, roundIndex) => {
    const next = new Array(round.length / 2).fill(null);
    let matchIndex = 0;
    const continueRound = () => {
      if (matchIndex >= round.length) {
        const finalists = next.filter(Boolean);
        if (finalists.length === 1) {
          const champion = finalists[0];
          champion.pts += rules.champion;
          champion.eventWins++;
          recordEventGains(startingPoints, event.name);
          if (champion === me) state.placement = 'Champion';
          const earned = me.pts - startingPoints.get(me);
          const placement = state.placement || 'Eliminated';
          G.lastEventSummary = `${event.name} complete — ${champion.w.name} wins. Your warrior: ${placement} (+${earned} qualifier points).`;
          G.event++;
          G.autoFight = false;
          hub();
          return;
        }
        advanceRound(next, roundIndex + 1);
        return;
      }
      const left = round[matchIndex];
      const right = round[matchIndex + 1];
      const nextIndex = matchIndex / 2;
      matchIndex += 2;
      if (!left && !right) {
        continueRound();
        return;
      }
      if (!left || !right) {
        next[nextIndex] = left || right;
        continueRound();
        return;
      }
      const resolveMatch = (winner) => {
        const loser = winner === left ? right : left;
        loser.pts += rules.awards[roundIndex] || 0;
        if (loser === me) state.placement = rules.labels[roundIndex] || 'Tournament finalist';
        next[nextIndex] = winner;
        continueRound();
      };
      if (left === me || right === me) {
        const opponent = left === me ? right : left;
        liveBattle(me, opponent, `${event.name} · ${rules.rounds[roundIndex]} vs ${opponent.name}`, (won) => {
          resolveMatch(won ? me : opponent);
        });
      } else {
        const winner = quickSim(left.w, right.w) === left.w ? left : right;
        resolveMatch(winner);
      }
    };
    continueRound();
  };
  advanceRound(bracket, 0);
}

// ---------- Great 16 ----------
const GREAT16_SEED_ORDER = [0, 15, 7, 8, 3, 12, 4, 11, 1, 14, 6, 9, 2, 13, 5, 10];
function great16OpeningMarkup() {
  const draw = GREAT16_SEED_ORDER.map((seedIndex) => G.bracket[seedIndex]);
  const matches = [];
  for (let i = 0; i < draw.length; i += 2) {
    const left = draw[i];
    const right = draw[i + 1];
    const playerMatch = left.me || right.me;
    matches.push(`<article class="bracket-match ${playerMatch ? 'your-bracket-match' : ''}">
      <div class="bracket-match-heading"><span>${playerMatch ? 'YOUR OPENING DRAW' : `ROUND OF 16 · MATCH ${matches.length + 1}`}</span>${playerMatch ? '<b>YOUR FIGHT</b>' : ''}</div>
      <div class="bracket-entrant ${left.me ? 'is-player' : ''}"><b class="bracket-seed">SEED ${G.bracket.indexOf(left) + 1}</b><span>${escapeHTML(left.w.em)} ${escapeHTML(left.w.name)}</span><small>${escapeHTML(left.name)} · ${left.pts} PTS</small></div>
      <div class="bracket-entrant ${right.me ? 'is-player' : ''}"><b class="bracket-seed">SEED ${G.bracket.indexOf(right) + 1}</b><span>${escapeHTML(right.w.em)} ${escapeHTML(right.w.name)}</span><small>${escapeHTML(right.name)} · ${right.pts} PTS</small></div>
    </article>`);
  }
  return `<section class="great16-draw" aria-label="Great 16 round of 16 draw"><div class="great16-draw-heading"><div><span class="section-kicker">THE BRACKET IS SET</span><h2>Round of 16 Draw</h2></div><small>SEEDS FOLLOW QUALIFIER STANDINGS</small></div><div class="bracket-match-grid">${matches.join('')}</div></section>`;
}
function qualify() {
  G.phase = 'qualify';
  const table = G.owners.slice().sort(compareStandings);
  G.bracket = table.slice(0, 16);
  G.round = 0;
  const inIt = G.bracket.includes(G.owners[0]);
  G.qualifierRank = table.indexOf(G.owners[0]) + 1;
  G.great16Finish = inIt ? null : 'Did not qualify for the Great 16';
  if (inIt) awardCareerHonor('great16');
  saveProgress();
  ui.innerHTML = `<div class="panel event-preview"><span class="preview-kicker">THE FIGHT LEAGUE CHAMPIONSHIP · SINGLE ELIMINATION</span><h1>THE GREAT 16</h1>
    <p>${inIt ? '<b style="color:#6f6">You qualified!</b> Four rounds stand between you and the championship.' : '<b style="color:#f66">You failed to qualify.</b> The Great 16 goes on without you.'}</p>
    <div class="event-callout"><b>TOURNAMENT PREVIEW · 16 QUALIFIERS</b><span>Seeds 1–16 are set by qualifier points, event wins, warrior OVR, then house name. The bracket is fixed: 1 vs 16, 8 vs 9, 4 vs 13, 5 vs 12, 2 vs 15, 7 vs 10, 3 vs 14, 6 vs 11. ${inIt ? 'Your first opponent is highlighted below; later matchups are earned one round at a time.' : 'Review the full opening draw before the championship plays out.'}</span></div>
    ${great16OpeningMarkup()}
    ${newCareerHonorsMarkup()}
    ${inIt ? `<label class="auto-fight-toggle"><input id="auto-fights" type="checkbox" ${G.autoFight ? 'checked' : ''}> Automatically start my fight previews throughout the Great 16</label>` : ''}
    <button id="go">${inIt ? 'ENTER THE GREAT 16 ▶' : 'SIMULATE TOURNAMENT'}</button></div>`;
  mountSidekick('bracket');
  const autoToggle = ui.querySelector('#auto-fights');
  if (autoToggle) autoToggle.onchange = (e) => { G.autoFight = e.target.checked; };
  ui.querySelector('#go').onclick = () => {
    G.autoFight = inIt ? ui.querySelector('#auto-fights').checked : false;
    greatRound(GREAT16_SEED_ORDER.map((seedIndex) => G.bracket[seedIndex]));
  };
}
const ROUND_NAMES = ['Round of 16', 'Quarterfinal', 'Semifinal', 'GRAND FINAL'];
function greatRound(round) {
  const me = G.owners[0];
  if (round.length === 1) return leagueComplete(round[0]);
  const myI = round.indexOf(me);
  const resolve = (myWon) => {
    if (myI >= 0 && !myWon) {
      G.great16Finish = ['Round of 16 exit', 'Quarterfinalist', 'Semifinalist', 'Runner-up'][G.round] || 'Great 16 finalist';
    } else if (myI >= 0 && myWon && round.length === 2) {
      G.great16Finish = 'Great 16 champion';
    }
    const next = [];
    for (let i = 0; i < round.length; i += 2) {
      if (i === myI || i + 1 === myI) next.push(myWon ? me : round[myI % 2 ? myI - 1 : myI + 1]);
      else next.push(quickSim(round[i].w, round[i + 1].w) === round[i].w ? round[i] : round[i + 1]);
    }
    G.round++;
    showBracket(round, next);
  };
  if (myI < 0) return resolve(false);
  const opp = round[myI % 2 ? myI - 1 : myI + 1];
  liveBattle(me, opp, `GREAT 16 ${ROUND_NAMES[G.round]} vs ${opp.name}`, resolve);
}
function showBracket(prev, next) {
  scene = 'hall';
  G.phase = 'bracket';
  G.previousBracket = prev;
  G.currentBracket = next;
  saveProgress();
  ui.innerHTML = `<div class="panel bracket-results-panel"><span class="section-kicker">GREAT 16 · BRACKET UPDATE</span><h1>${ROUND_NAMES[G.round - 1]} Results</h1>
    <p class="bracket-round-note">${next.length} ${next.length === 1 ? 'winner advances' : 'winners advance'} · every matchup is now on the record.</p>
    <div class="bracket-results-grid" aria-label="Round results">
      ${next.map((o, i) => {
        const left = prev[i * 2];
        const right = prev[i * 2 + 1];
        const playerEliminated = (left.me || right.me) && !o.me;
        return `<article class="bracket-result-card ${o.me ? 'player-advances' : ''} ${playerEliminated ? 'player-eliminated' : ''}">
          <div class="bracket-result-pair"><span>${escapeHTML(left.w.em)} ${escapeHTML(left.w.name)}<small>${escapeHTML(left.name)}</small></span><b>VS</b><span>${escapeHTML(right.w.em)} ${escapeHTML(right.w.name)}<small>${escapeHTML(right.name)}</small></span></div>
          <div class="bracket-advances"><small>${playerEliminated ? 'YOUR RUN ENDS HERE' : o.me ? 'YOUR WARRIOR ADVANCES' : 'ADVANCES TO NEXT ROUND'}</small><b>${escapeHTML(o.w.name)}</b><span>${escapeHTML(o.name)}</span></div>
        </article>`;
      }).join('')}
    </div><button id="go" class="primary-action">CONTINUE THE BRACKET ▶</button></div>`;
  mountSidekick('bracket');
  ui.querySelector('#go').onclick = () => greatRound(next);
}
function finaleStatsMarkup(record) {
  const qualified = record.qualifierRank <= 16;
  const stats = [
    { label: 'QUALIFIER FINISH', value: `#${record.qualifierRank}`, note: qualified ? 'Great 16 berth earned' : 'of 32 houses' },
    { label: 'QUALIFIER POINTS', value: String(record.qualifierPoints), note: 'earned across 15 events' },
    { label: 'PLAYER FIGHT RECORD', value: `${record.playerFightWins}–${record.playerFightLosses}`, note: 'campaign bouts' },
    { label: 'BEST WIN STREAK', value: String(record.bestStreak), note: 'consecutive player wins' },
    { label: 'POSTSEASON', value: record.finish, note: qualified ? 'Great 16 result' : 'season result' },
  ];
  return `<section class="finale-stats" aria-label="Season performance">${stats.map((stat) => `<article class="finale-stat"><small>${stat.label}</small><b>${escapeHTML(stat.value)}</b><span>${escapeHTML(stat.note)}</span></article>`).join('')}</section>`;
}
function leagueComplete(champ) {
  const me = G.owners[0];
  const won = champ === me;
  const table = G.owners.slice().sort(compareStandings);
  const qualifierRank = G.qualifierRank || table.indexOf(me) + 1;
  const seasonRecord = {
    seasonNumber: G.seasonNumber || 1,
    championName: champ.w.name,
    championHouse: champ.name,
    playerHouse: me.name,
    playerWarrior: me.w.name,
    qualifierRank,
    qualifierPoints: me.pts,
    playerFightWins: G.storyline?.wins || 0,
    playerFightLosses: G.storyline?.losses || 0,
    bestStreak: G.storyline?.bestStreak || 0,
    finish: won ? 'Great 16 champion' : G.great16Finish || (qualifierRank <= 16 ? 'Great 16 finalist' : 'Did not qualify for the Great 16'),
  };
  saveSeasonRecord(seasonRecord);
  clearActiveSave();
  awardCareerHonor('season-complete');
  if (won) {
    awardCareerHonor('champion');
    play(cheerSfx);
  }
  const runRecord = G.storyline ? `${G.storyline.wins} player-fight wins, ${G.storyline.losses} losses, and a best streak of ${G.storyline.bestStreak}.` : '';
  const closingHeadline = won
    ? `${me.w.name.toUpperCase()} OWNS THE CROWN — A STORY FOR THE AGES`
    : qualifierRank > 16
      ? `${me.w.name.toUpperCase()} MISSES THE CUT — THE NEXT SEASON IS THE ANSWER`
      : `${me.w.name.toUpperCase()} FINISHES ${seasonRecord.finish.toUpperCase()} — THE CROWN CAN WAIT`;
  ui.innerHTML = `<div class="panel finale-panel" style="text-align:center"><span class="section-kicker">THE FIGHT LEAGUE · FINAL BELL</span><h1>${won ? '🏆 CHAMPIONS! 🏆' : 'RUN COMPLETE'}</h1>
    <div class="champion-portrait"><img src="${champ.w.spriteSrc}" alt="${champ.w.name}"></div><h2>${champ.w.name} of ${champ.name} claims the Great 16 crown!</h2>
    ${G.storyline ? `<section class="season-story finale-story"><span>THE LEAGUE’S LAST HEADLINE</span><h2>${closingHeadline}</h2><p>${won ? `Your ${G.storyline.role.label} conquered the Great 16 and made the whole house legendary. ${runRecord}` : `Final qualifier rank #${qualifierRank}: ${seasonRecord.finish}. ${runRecord} ${qualifierRank > 16 ? 'Build a new contender and take another run at the cutline.' : 'Your next season begins on Draft Day.'}`}</p></section>` : ''}
    ${finaleStatsMarkup(seasonRecord)}
    ${seasonRecordMarkup(seasonRecord, 'YOUR HOUSE · FINAL SEASON RECORD')}
    ${newCareerHonorsMarkup()}
    ${seasonChronicleMarkup()}
    <p>The league is complete. Ready to build a new roster?</p><button id="fresh" class="primary-action">RESTART · NEW SEASON DRAFT ▶</button></div>`;
  mountSidekick('finale');
  ui.querySelector('#fresh').onclick = () => startNewLeague();
}

// ---------- Live Battle Rendering ----------
let scene = 'hall';
let battle = null;
let shake = 0;
const particles = [];
const floaters = [];
const attackEffects = [];
let battlePreviewTimer = null;
let autoPreviewStart = null;
let autoPreviewDeferred = false;
let battleEndAction = null;
function runPendingBattleEnd() {
  const pending = battleEndAction;
  if (!pending || paused) return;
  if (pending.ready) {
    battleEndAction = null;
    pending.callback();
    return;
  }
  pending.startedAt = performance.now();
  pending.timer = setTimeout(() => {
    if (battleEndAction !== pending) return;
    pending.timer = null;
    if (paused) pending.ready = true;
    else {
      battleEndAction = null;
      pending.callback();
    }
  }, pending.remaining);
}
function queueBattleEnd(callback, delay) {
  battleEndAction = { callback, remaining: delay, startedAt: 0, timer: null, ready: false };
  runPendingBattleEnd();
}
function renderPauseMenu() {
  overlayRoot.innerHTML = `<section class="game-menu-card" role="dialog" aria-modal="true" aria-labelledby="pause-heading"><span class="menu-kicker">THE FIGHT LEAGUE</span><h1 id="pause-heading">PAUSED</h1><p>Your league is on hold. Resume when you’re ready.</p><div class="game-menu-actions"><button id="resume-game" class="primary-action">RESUME ▶</button><button id="restart-league">RESTART LEAGUE</button></div><p class="menu-footnote">Escape resumes play · Progress saves automatically after every draft and event checkpoint.</p></section>`;
  overlayRoot.querySelector('#resume-game').onclick = resumeGame;
  overlayRoot.querySelector('#restart-league').onclick = () => {
    overlayRoot.querySelector('.game-menu-card').innerHTML = `<span class="menu-kicker">ABANDON CURRENT RUN?</span><h1>START A NEW DRAFT?</h1><p>Your current season checkpoint will be replaced. Completed career records and honors stay saved.</p><div class="game-menu-actions"><button id="confirm-restart" class="primary-action">START NEW SEASON ▶</button><button id="cancel-restart">GO BACK</button></div>`;
    overlayRoot.querySelector('#confirm-restart').onclick = startNewLeague;
    overlayRoot.querySelector('#cancel-restart').onclick = renderPauseMenu;
  };
}
function openPauseMenu() {
  if (!G || paused) return;
  paused = true;
  pauseButton.hidden = true;
  if (battlePreviewTimer) {
    clearTimeout(battlePreviewTimer);
    battlePreviewTimer = null;
    autoPreviewDeferred = Boolean(G.autoFight && autoPreviewStart);
  }
  if (battleEndAction?.timer) {
    clearTimeout(battleEndAction.timer);
    battleEndAction.remaining = Math.max(0, battleEndAction.remaining - (performance.now() - battleEndAction.startedAt));
    battleEndAction.timer = null;
  }
  renderPauseMenu();
  overlayRoot.querySelector('#resume-game')?.focus();
}
function resumeGame() {
  if (!paused) return;
  paused = false;
  overlayRoot.innerHTML = '';
  pauseButton.hidden = !G;
  if (autoPreviewDeferred && autoPreviewStart && G.autoFight) {
    autoPreviewDeferred = false;
    battlePreviewTimer = setTimeout(autoPreviewStart, 850);
  } else {
    autoPreviewDeferred = false;
  }
  runPendingBattleEnd();
}
pauseButton.addEventListener('click', openPauseMenu);
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !G) return;
  event.preventDefault();
  if (paused) resumeGame();
  else openPauseMenu();
});
function showStartScreen() {
  paused = false;
  G = null;
  ui.innerHTML = '';
  pauseButton.hidden = true;
  const saved = readActiveSave();
  overlayRoot.innerHTML = `<section class="game-menu-card start-menu" role="dialog" aria-modal="true" aria-labelledby="start-heading"><span class="menu-kicker">FANTASY FIGHT LEAGUE</span><h1 id="start-heading">MIGHTY FIGHTY</h1><p>Draft a warrior, train for each event, and fight your way into the Great 16.</p><div class="menu-controls"><span><b>DRAFT DAY</b>Pick one of 32 warriors when your house is up.</span><span><b>CAMP</b>Choose one stat training and a fight strategy each event.</span><span><b>FIGHT</b>Match previews pause for your plan; Skip speeds up a live fight.</span><span><b>LEAGUE GOAL</b>Earn points across 15 events. The top 16 fight four rounds for the crown.</span><span><b>PAUSE</b>Escape opens the pause menu at any time.</span><span><b>SOUND</b>Press M or use the sound control.</span></div><div class="game-menu-actions"><button id="start-league" class="primary-action">START LEAGUE ▶</button>${saved ? '<button id="resume-league">RESUME SAVED LEAGUE</button>' : ''}</div><p class="menu-footnote">Your league checkpoints, career honors, and completed season records are saved in this browser.</p></section>`;
  overlayRoot.querySelector('#start-league').textContent = saved ? 'START A NEW LEAGUE' : 'START LEAGUE ▶';
  overlayRoot.querySelector('#start-league').onclick = () => {
    if (!saved) return startNewLeague();
    const actions = overlayRoot.querySelector('.game-menu-actions');
    actions.innerHTML = '<button id="confirm-new-league" class="primary-action">REPLACE SAVE · START NEW LEAGUE</button><button id="keep-save">KEEP MY SAVE</button>';
    overlayRoot.querySelector('#confirm-new-league').onclick = startNewLeague;
    overlayRoot.querySelector('#keep-save').onclick = showStartScreen;
  };
  if (saved) overlayRoot.querySelector('#resume-league').onclick = () => {
    if (!restoreProgress(saved)) {
      clearActiveSave();
      showStartScreen();
    }
  };
}
function liveBattle(me, opp, title, done) {
  scene = 'arena';
  battle = null;
  particles.length = 0;
  floaters.length = 0;
  attackEffects.length = 0;
  shake = 0;
  if (battlePreviewTimer) clearTimeout(battlePreviewTimer);
  let started = false;
  const startFight = () => {
    if (started) return;
    if (paused) {
      autoPreviewDeferred = true;
      return;
    }
    started = true;
    autoPreviewStart = null;
    autoPreviewDeferred = false;
    if (battlePreviewTimer) clearTimeout(battlePreviewTimer);
    battlePreviewTimer = null;
    beginLiveBattle(me, opp, title, done);
  };
  autoPreviewStart = startFight;
  ui.innerHTML = `<div class="match-preview-shell"><section class="match-preview" role="dialog" aria-modal="true" aria-labelledby="match-title">
    <span class="preview-kicker">MATCHUP PREVIEW · ${title}</span><h1 id="match-title">FIGHT CARD</h1>
    <div class="preview-fighters">${previewFighterHTML(me, true)}<div class="preview-vs">VS</div>${previewFighterHTML(opp)}</div>
    <p class="preview-note">${me.w.era} ability: ${ABILITIES[me.w.ab]}. ${opp.w.name} counters with ${ABILITIES[opp.w.ab]}.</p>
    <section class="match-lore"><span>THE STORY OF THIS FIGHT</span><p>${matchupLore(me, opp, title)}</p></section>
    <section class="fight-plan" aria-label="Choose a strategy for this fight">
      ${(() => { const read = tacticalRead(me.w, opp.w); return `<p class="fight-tactical-read"><b>SCOUT’S READ · ${read.recommended.toUpperCase()}</b>${read.reason} This is a suggestion, not a lock.</p>`; })()}
      <div class="fight-plan-heading"><b>SET YOUR TACTICS</b><small>Choose a plan for this bout</small></div>
      <div class="fight-strategy-options" role="group" aria-label="Strategy for this fight">
        <button type="button" data-battle-strategy="aggressive" class="fight-strategy-option ${G.strategy === 'aggressive' ? 'sel' : ''}" aria-pressed="${G.strategy === 'aggressive'}"><b>Aggressive</b><small>+25% ATK · −25% DEF</small></button>
        <button type="button" data-battle-strategy="balanced" class="fight-strategy-option ${G.strategy === 'balanced' ? 'sel' : ''}" aria-pressed="${G.strategy === 'balanced'}"><b>Balanced</b><small>Reliable all-rounder</small></button>
        <button type="button" data-battle-strategy="defensive" class="fight-strategy-option ${G.strategy === 'defensive' ? 'sel' : ''}" aria-pressed="${G.strategy === 'defensive'}"><b>Defensive</b><small>−20% ATK · +40% DEF</small></button>
      </div>
      <p id="battle-plan-note" class="fight-plan-note" aria-live="polite">${G.strategy[0].toUpperCase()}${G.strategy.slice(1)} is selected. You can adjust tactics again at the next fight preview.</p>
    </section>
    <label class="auto-fight-toggle"><input id="auto-fights" type="checkbox" ${G.autoFight ? 'checked' : ''}> Auto-start the remaining fight previews</label>
    <p id="auto-note" class="preview-note">${G.autoFight ? 'Auto-start is on — this preview will begin in a moment. Click now to start immediately.' : 'No countdown: the fight will begin only when you choose to start it.'}</p>
    <button id="start-fight" class="preview-start">FIGHT NOW ▶</button>
  </section></div>`;
  wirePreviewSprites();
  ui.querySelectorAll('[data-battle-strategy]').forEach((button) => {
    button.onclick = () => {
      G.strategy = button.dataset.battleStrategy;
      playWebSfx('select');
      ui.querySelectorAll('[data-battle-strategy]').forEach((option) => {
        const selected = option === button;
        option.classList.toggle('sel', selected);
        option.setAttribute('aria-pressed', String(selected));
      });
      const planNote = ui.querySelector('#battle-plan-note');
      if (planNote) planNote.textContent = `${G.strategy[0].toUpperCase()}${G.strategy.slice(1)} plan selected for this bout.`;
      if (battlePreviewTimer) clearTimeout(battlePreviewTimer);
      battlePreviewTimer = G.autoFight ? setTimeout(startFight, 2200) : null;
    };
  });
  const autoToggle = ui.querySelector('#auto-fights');
  const updateAutoStart = () => {
    G.autoFight = autoToggle.checked;
    const note = ui.querySelector('#auto-note');
    if (note) note.textContent = G.autoFight
      ? 'Auto-start is on — this preview will begin in a moment. Click now to start immediately.'
      : 'No countdown: the fight will begin only when you choose to start it.';
    if (battlePreviewTimer) clearTimeout(battlePreviewTimer);
    battlePreviewTimer = G.autoFight ? setTimeout(startFight, 2200) : null;
  };
  autoToggle.onchange = updateAutoStart;
  ui.querySelector('#start-fight').onclick = startFight;
  if (G.autoFight) battlePreviewTimer = setTimeout(startFight, 2200);
}
function predictNextAttacker(A, B) {
  let aTime = A.t;
  let bTime = B.t;
  let guard = 0;
  while (aTime < 100 && bTime < 100 && guard++ < 40) {
    aTime += A.w.spd;
    bTime += B.w.spd;
  }
  return aTime >= bTime ? A : B;
}
function updateBattleTelegraph() {
  if (!battle) return;
  const attacker = predictNextAttacker(battle.A, battle.B);
  const telegraph = ui.querySelector('#attack-telegraph');
  if (telegraph) telegraph.innerHTML = `NEXT TO STRIKE · <b>${attacker.w.name}</b> <span>${ABILITIES[attacker.w.ab]}</span>`;
}
function beginLiveBattle(me, opp, title, done) {
  scene = 'arena';
  particles.length = 0;
  floaters.length = 0;
  attackEffects.length = 0;
  shake = 0;
  const rivalry = rivalrySnapshot(me.w, opp.w);
  const exchange = rivalryExchange(rivalry, me.w, opp.w);
  const status = rivalry.meetings
    ? `REMATCH #${rivalry.meetings + 1} · SERIES ${rivalry.wins[me.w.name] || 0}–${rivalry.wins[opp.w.name] || 0}`
    : 'FIRST MEETING · A NEW GRUDGE IS BORN';
  const pipComment = pipRivalryComment(rivalry, me.w, opp.w);
  ui.innerHTML = `<div class="battle-header"><h2>${title}</h2>
    <p class="battle-microcopy">Passive abilities resolve automatically · strategy sets your fighter’s stance</p>
    <div id="attack-telegraph" class="attack-telegraph" aria-live="polite"></div>
    <button id="skip">Skip ⏩</button>
    <div id="battle-story" class="battle-story"><span class="rivalry-status">${status}</span><b>${rivalry.name}</b><p class="rivalry-exchange">${exchange}</p><p class="pip-battle-note">Pip: ${pipComment}</p></div></div>`;
  const A = fighter(me.w, G.strategy);
  const B = fighter(opp.w);
  const boosted = me === G.owners[0] && G.pepBoost;
  if (boosted) A.atk *= 1.08;
  battle = { A, B, done, timer: 0.55, over: false, title, aPos: 0, bPos: 0, speed: 1, hitStop: 0, rivalry, playerRating: ovr(me.w), opponentRating: ovr(opp.w) };
  updateBattleTelegraph();
  if (boosted) G.pepBoost = false;
  ui.querySelector('#skip').onclick = () => {
    battle.speed = 8;
  };
}
function spawnBurst(x, y, hue, n) {
  for (let i = 0; i < n; i++) {
    const angle = r(0, Math.PI * 2);
    const speed = r(150, 620);
    particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - r(30, 180),
      life: r(0.45, 0.95), maxLife: 0.95, size: r(3, 10), hue, spark: Math.random() < 0.72,
    });
  }
}
function spawnAttackEffect(a, target, ev) {
  const fromA = a === battle.A;
  const sx = fromA ? 650 : 1270;
  const tx = fromA ? 1270 : 650;
  let type = 'slash';
  if (ev.text === 'STUNNED') type = 'fizzle';
  else if (ev.text === 'DODGE') type = 'dodge';
  else if (ev.text === 'BLOCK') type = 'block';
  else if (a.w.ab === 'stun') type = 'lightning';
  else if (a.w.ab === 'poison') type = 'poison';
  else if (a.w.ab === 'lifesteal') type = 'drain';
  else if (a.w.ab === 'berserk') type = 'flame';
  else if (a.w.ab === 'crit') type = 'critical';
  const colors = { lightning: 195, poison: 112, drain: 325, flame: 22, critical: 48, block: 205, dodge: 180 };
  attackEffects.push({
    sx, tx, y: 615, age: 0, duration: ev.text === 'DODGE' ? 0.48 : 0.58,
    hue: colors[type] ?? a.w.hue, type, damage: ev.dmg, blocked: ev.text === 'BLOCK',
  });
  if (ev.dmg) target.hitFlash = 0.28;
  if (ev.text === 'DODGE') target.dodgeFlash = 0.34;
}
function battleStep() {
  const b = battle;
  const [x, y] = nextActor(b.A, b.B);
  const ev = attack(x, y);
  const pd = tickStatus(x);
  const isA = x === b.A;
  if (isA) b.aPos = 1; else b.bPos = 1;
  const tx = isA ? 1300 : 620;
  spawnAttackEffect(x, y, ev);
  if (ev.dmg) {
    playWebSfx('hit', ev.dmg);
    play(hitSfx);
    b.hitStop = Math.max(b.hitStop || 0, ev.dmg >= 36 ? 0.095 : ev.dmg >= 20 ? 0.045 : 0);
    shake = Math.min(18, 4 + ev.dmg * 0.38);
    spawnBurst(tx, 650, ev.text === 'CRIT!' ? 48 : y.w.hue, 22 + Math.min(30, ev.dmg));
  }
  floaters.push({ x: tx, y: 480, text: (ev.text ? ev.text + ' ' : '') + (ev.dmg ? '-' + ev.dmg : ''), life: 1, color: ev.text === 'CRIT!' ? '#ff4' : '#fff' });
  if (ev.heal) floaters.push({ x: isA ? 620 : 1300, y: 520, text: '+' + ev.heal, life: 1, color: '#6f6' });
  if (pd) floaters.push({ x: isA ? 620 : 1300, y: 560, text: '☠-' + pd, life: 1, color: '#a6f' });
  if (b.A.hp <= 0 || b.B.hp <= 0) {
    b.over = true;
    const won = b.A.hp > b.B.hp;
    const winner = won ? b.A.w : b.B.w;
    recordRivalryResult(b.A.w, b.B.w, winner);
    const opponent = b.A === G.owners[0] ? b.B : b.A;
    const storyBeat = recordPlayerStory(won, opponent, b.title, b.playerRating, b.opponentRating);
    if (won) play(cheerSfx);
    floaters.push({ x: 960, y: 300, text: won ? 'VICTORY!' : 'DEFEAT', life: 2.5, color: won ? '#ffd36b' : '#f55', big: true });
    const story = ui.querySelector('#battle-story');
    if (story) {
      const pipComment = pipRivalryComment(b.rivalry, b.A.w, b.B.w, true, winner);
      story.innerHTML = `<span class="rivalry-status">${b.rivalry.meetings ? 'RIVALRY UPDATE' : 'OPENING CHAPTER'}</span><b>${storyBeat?.headline || b.rivalry.name}</b><p class="story-result-text">${storyBeat?.text || ''}</p><p class="rivalry-exchange">${rivalryAftermath(b.rivalry, b.A.w, b.B.w, winner)}</p><p class="pip-battle-note">Pip: ${pipComment}</p>`;
      story.classList.add('battle-story-result');
    }
    queueBattleEnd(() => {
      battle = null;
      b.done(won);
    }, b.rivalry.meetings ? 3400 : 2500);
  } else {
    updateBattleTelegraph();
  }
}
function drawFighter(f, x, dir, lunge, t) {
  const bob = Math.sin(t * 3 + x) * 10;
  const px = x + dir * lunge * 260;
  const dead = f.hp <= 0;
  const grad = ctx.createRadialGradient(px, 640, 10, px, 640, 220);
  grad.addColorStop(0, `hsla(${f.w.hue},90%,60%,${f.hitFlash ? 0.9 : 0.7})`);
  grad.addColorStop(1, `hsla(${f.w.hue},90%,40%,0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(px, 640, 220, 0, Math.PI * 2);
  ctx.fill();
  if (f.dodgeFlash > 0) {
    ctx.strokeStyle = `hsla(185,100%,75%,${f.dodgeFlash * 2})`;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(px, 635, 155 + (0.34 - f.dodgeFlash) * 260, 220, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,.52)';
  ctx.beginPath();
  ctx.ellipse(px, 820, 145, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(px + dir * lunge * 70 - (f.hitFlash || 0) * 38 * dir, 640 + bob);
  if (dead) ctx.rotate(dir * -1.3);
  ctx.scale(dir, 1);
  const sprite = spriteImages[f.w.spriteKey];
  if (sprite && sprite.complete && sprite.naturalWidth) {
    const fit = Math.min(440 / sprite.naturalWidth, 490 / sprite.naturalHeight);
    const sw = sprite.naturalWidth * fit;
    const sh = sprite.naturalHeight * fit;
    ctx.shadowColor = f.hitFlash ? '#fff4ba' : `hsla(${f.w.hue},90%,60%,.55)`;
    ctx.shadowBlur = f.hitFlash ? 55 : 24;
    ctx.filter = f.hitFlash ? 'brightness(1.8) saturate(1.4)' : 'none';
    ctx.drawImage(sprite, -sw / 2, 180 - sh, sw, sh);
    ctx.filter = 'none';
  } else {
    ctx.font = '220px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = `hsl(${f.w.hue},90%,60%)`;
    ctx.shadowBlur = 40;
    ctx.fillText(f.w.em, 0, 0);
  }
  ctx.restore();
  // HP bar and name
  const bx = x - 200;
  ctx.fillStyle = '#000a';
  ctx.fillRect(bx, 340, 400, 34);
  ctx.fillStyle = `hsl(${120 * Math.max(0, f.hp / f.max)},80%,45%)`;
  ctx.fillRect(bx + 3, 343, 394 * Math.max(0, f.hp / f.max), 28);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px Orbitron';
  ctx.textAlign = 'center';
  ctx.fillText(f.w.name, x, 320);
  ctx.font = '20px Inter';
  ctx.fillText(`${Math.max(0, f.hp)}/${f.max}  ${f.shield ? '🛡' + f.shield : ''} ${f.poison ? '☠' + f.poison : ''} ${f.stun ? '💫' : ''}`, x, 400);
}
function drawAttackEffects(dt) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = attackEffects.length - 1; i >= 0; i--) {
    const fx = attackEffects[i];
    fx.age += dt;
    const p = Math.min(1, fx.age / fx.duration);
    const alpha = Math.sin(Math.PI * p);
    const eased = p * p * (3 - 2 * p);
    const x = fx.sx + (fx.tx - fx.sx) * Math.min(1, eased * 1.35);
    const y = fx.y - Math.sin(eased * Math.PI) * 72;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = `hsl(${fx.hue},100%,65%)`;
    ctx.shadowBlur = 32;

    if (fx.type === 'lightning' && fx.damage) {
      ctx.strokeStyle = `hsla(${fx.hue},100%,75%,.75)`;
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.moveTo(fx.sx, fx.y - 65);
      for (let j = 1; j <= 8; j++) {
        const q = j / 8;
        const jx = Math.sin(fx.age * 110 + j * 8) * 22;
        const jy = Math.cos(fx.age * 87 + j * 4) * 34;
        ctx.lineTo(fx.sx + (fx.tx - fx.sx) * q + jx, fx.y - 65 + jy);
      }
      ctx.stroke();
      ctx.strokeStyle = '#e8ffff';
      ctx.lineWidth = 7;
      ctx.stroke();
      for (let j = 2; j < 8; j += 2) {
        const q = j / 8;
        const bx = fx.sx + (fx.tx - fx.sx) * q;
        ctx.beginPath();
        ctx.moveTo(bx, fx.y - 50);
        ctx.lineTo(bx + (j % 3 ? -36 : 42), fx.y - 100 - j * 3);
        ctx.stroke();
      }
    } else if (fx.type === 'dodge') {
      ctx.strokeStyle = 'rgba(150,255,255,.9)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.ellipse(fx.tx, fx.y, 85 + p * 110, 125 + p * 65, 0, -1.1, 1.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(fx.tx, fx.y, 65 + p * 125, 102 + p * 70, 0, 2.2, 5.1);
      ctx.stroke();
    } else if (fx.type === 'block') {
      const shieldR = 45 + Math.min(1, p * 1.4) * 75;
      ctx.strokeStyle = '#9deaff';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(fx.tx, fx.y, shieldR, -1.2, 1.2);
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 5;
      ctx.stroke();
      for (let j = 0; j < 7; j++) {
        const a = -1.2 + j * 0.4;
        const sx = fx.tx + Math.cos(a) * 95;
        const sy = fx.y + Math.sin(a) * 95;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(a) * 38, sy + Math.sin(a) * 38);
        ctx.stroke();
      }
    } else if (fx.type !== 'fizzle') {
      const gradient = ctx.createLinearGradient(fx.sx, fx.y, x, y);
      gradient.addColorStop(0, `hsla(${fx.hue},100%,60%,0)`);
      gradient.addColorStop(0.72, `hsla(${fx.hue},100%,65%,.8)`);
      gradient.addColorStop(1, '#ffffff');
      ctx.strokeStyle = gradient;
      ctx.lineWidth = fx.type === 'critical' ? 25 : 17;
      ctx.beginPath();
      ctx.moveTo(fx.sx, fx.y);
      ctx.lineTo(x, y);
      ctx.stroke();

      const orb = fx.type === 'poison' || fx.type === 'flame' || fx.type === 'drain';
      if (orb) {
        const radius = fx.type === 'flame' ? 32 : 25;
        const glow = ctx.createRadialGradient(x, y, 2, x, y, radius * 2.8);
        glow.addColorStop(0, '#ffffff');
        glow.addColorStop(0.24, `hsla(${fx.hue},100%,65%,.95)`);
        glow.addColorStop(1, `hsla(${fx.hue},100%,50%,0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, radius * 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x, y, radius * (0.55 + Math.sin(fx.age * 32) * 0.12), 0, Math.PI * 2);
        ctx.fill();
      }
      if (fx.type === 'critical' || fx.type === 'slash') {
        const sweep = Math.min(1, Math.max(0, (p - 0.3) * 2.2));
        ctx.strokeStyle = '#fff7c2';
        ctx.lineWidth = fx.type === 'critical' ? 24 : 17;
        ctx.beginPath();
        ctx.arc(fx.tx, fx.y, 115, Math.PI * (1.18 - sweep * 1.3), Math.PI * (1.86 + sweep * 0.3));
        ctx.stroke();
        ctx.strokeStyle = `hsla(${fx.hue},100%,58%,.9)`;
        ctx.lineWidth = 7;
        ctx.stroke();
      }
    }

    if (fx.damage && p > 0.62) {
      const impact = Math.min(1, (p - 0.62) / 0.38);
      const radius = 24 + impact * 170;
      ctx.globalAlpha = (1 - impact) * 0.9;
      ctx.strokeStyle = `hsla(${fx.hue},100%,72%,.95)`;
      ctx.lineWidth = 20 * (1 - impact) + 3;
      ctx.beginPath();
      ctx.arc(fx.tx, fx.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      for (let j = 0; j < 12; j++) {
        const angle = j * Math.PI / 6 + fx.age * 4;
        const inner = 32 + impact * 30;
        const outer = 105 + impact * 130;
        ctx.strokeStyle = j % 2 ? '#fff' : `hsl(${fx.hue},100%,65%)`;
        ctx.lineWidth = j % 3 ? 6 : 12;
        ctx.beginPath();
        ctx.moveTo(fx.tx + Math.cos(angle) * inner, fx.y + Math.sin(angle) * inner);
        ctx.lineTo(fx.tx + Math.cos(angle) * outer, fx.y + Math.sin(angle) * outer);
        ctx.stroke();
      }
      ctx.globalAlpha = (1 - impact) * 0.12;
      ctx.fillStyle = `hsl(${fx.hue},100%,75%)`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
    if (fx.age >= fx.duration) attackEffects.splice(i, 1);
  }
  ctx.restore();
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (paused) {
    requestAnimationFrame(loop);
    return;
  }
  const hitStopped = Boolean(battle && battle.hitStop > 0);
  if (hitStopped) battle.hitStop = Math.max(0, battle.hitStop - dt);
  const stepDt = hitStopped ? 0 : dt;
  const t = now / 1000;
  ctx.save();
  if (shake > 0) {
    ctx.translate(Math.sin(t * 47) * shake, Math.cos(t * 39) * shake * 0.55);
    shake = Math.max(0, shake - stepDt * 42);
    if (shake < 0.3) shake = 0;
  }
  const bg = scene === 'arena' ? arenaImg : hallImg;
  if (bg.complete && bg.naturalWidth) ctx.drawImage(bg, -40, -40, W + 80, H + 80);
  else {
    ctx.fillStyle = '#1a0e28';
    ctx.fillRect(0, 0, W, H);
  }
  if (scene === 'hall') {
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(0, 0, W, H);
  }
  // Persistent game branding, drawn on the canvas so it is visible in every scene.
  ctx.save();
  ctx.fillStyle = 'rgba(16, 9, 24, .82)';
  ctx.strokeStyle = 'rgba(255, 211, 107, .88)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(34, 28);
  ctx.lineTo(398, 28);
  ctx.quadraticCurveTo(414, 28, 414, 44);
  ctx.lineTo(414, 96);
  ctx.quadraticCurveTo(414, 112, 398, 112);
  ctx.lineTo(34, 112);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#ffd36b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(53, 49);
  ctx.lineTo(78, 91);
  ctx.moveTo(78, 49);
  ctx.lineTo(53, 91);
  ctx.stroke();
  ctx.fillStyle = '#ffd36b';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#f80';
  ctx.shadowBlur = 14;
  ctx.font = 'bold 28px Orbitron, sans-serif';
  ctx.fillText('MIGHTY FIGHTY', 94, 62);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#e7d8b7';
  ctx.font = '13px Inter, sans-serif';
  ctx.fillText('FANTASY FIGHT LEAGUE · SOUND: M', 96, 91);
  ctx.restore();
  if (battle) {
    const b = battle;
    b.aPos = Math.max(0, b.aPos - stepDt * 4);
    b.bPos = Math.max(0, b.bPos - stepDt * 4);
    b.A.hitFlash = Math.max(0, (b.A.hitFlash || 0) - stepDt);
    b.B.hitFlash = Math.max(0, (b.B.hitFlash || 0) - stepDt);
    b.A.dodgeFlash = Math.max(0, (b.A.dodgeFlash || 0) - stepDt);
    b.B.dodgeFlash = Math.max(0, (b.B.dodgeFlash || 0) - stepDt);
    if (!b.over) {
      b.timer -= stepDt * b.speed;
      if (b.timer <= 0) {
        b.timer = 0.75;
        battleStep();
      }
    }
    drawFighter(b.A, 620, 1, Math.sin(b.aPos * Math.PI), t);
    drawFighter(b.B, 1300, -1, Math.sin(b.bPos * Math.PI), t);
  }
  drawAttackEffects(stepDt);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * stepDt;
    p.y += p.vy * stepDt;
    p.vy += 420 * stepDt;
    p.life -= stepDt;
    if (p.life <= 0 || p.x < 0 || p.x > W || p.y < 0 || p.y > H) {
      particles.splice(i, 1);
      continue;
    }
    const fade = p.life / p.maxLife;
    ctx.strokeStyle = `hsla(${p.hue},100%,68%,${fade})`;
    ctx.lineWidth = Math.max(1, p.size * fade * 0.7);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
    ctx.stroke();
    ctx.fillStyle = `hsla(${p.hue},100%,82%,${fade})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * fade, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.y -= stepDt * 80;
    f.life -= stepDt;
    if (f.life <= 0) {
      floaters.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 6;
    ctx.font = `bold ${f.big ? 130 : 52}px Orbitron`;
    ctx.textAlign = 'center';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
showStartScreen();
