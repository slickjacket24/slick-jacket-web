const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const $ = (s) => document.querySelector(s);

const ui = {
  bankroll: $('#bankroll'), wager: $('#wager'), status: $('#status'), fight: $('#fight'), generate: $('#generate'),
  minus: $('#minus'), plus: $('#plus'), halfBet: $('#half-bet'), maxBet: $('#max-bet'), leftPick: $('#pick-left'), rightPick: $('#pick-right'), mute: $('#mute'),
  leftName: $('#left-name'), rightName: $('#right-name'), leftCard: $('#left-card-name'), rightCard: $('#right-card-name'),
  leftRecord: $('#left-record'), rightRecord: $('#right-record'), leftStats: $('#left-stats'), rightStats: $('#right-stats'),
  leftHp: $('#left-hp'), rightHp: $('#right-hp'), leftHealth: $('#left-health'), rightHealth: $('#right-health'),
  title: $('#match-title'), round: $('#round'), flash: $('#flash'),
  howTo: $('#how-to-modal'), howToClose: $('#how-to-close'), pause: $('#pause'), pauseModal: $('#pause-modal'), pauseDetail: $('#pause-detail'), pauseResume: $('#pause-resume'),
  guessRecord: $('#guess-record'), guessStreak: $('#guess-streak'), recentWinners: $('#recent-winners'), payoutPreview: $('#payout-preview'),
  cardProgress: $('#card-progress-label'), cardTrack: $('#card-progress-track'),
  liveReadProgress: $('#live-read-progress'), liveReadLabel: $('#live-read-label'), liveReadTrack: $('#live-read-track'), liveReadRank: $('#live-read-rank'),
  nightSummary: $('#fight-night-modal'), nightTitle: $('#night-title'), nightCopy: $('#night-copy'),
  nightScore: $('#night-score'), nightCareer: $('#night-career'), nightBankroll: $('#night-bankroll'), nightReads: $('#night-reads'),
  nightRestart: $('#night-restart'), nightReview: $('#night-review')
};

const image = (src) => { const img = new Image(); img.crossOrigin = 'anonymous'; img.src = src; return img; };
const art = {
  arena: image('assets/fight-night-arena.webp'),
  belt: image('assets/championship-belt.webp')
};
const roster = [
  { src:'assets/cyan-contender.webp', facing:1, archetype:'Classic contender', accent:'#27e4f2' },
  { src:'assets/coral-contender.webp', facing:-1, archetype:'Old-school scrapper', accent:'#ff675d' },
  { src:'assets/violet-cyber-samurai.webp', facing:-1, archetype:'Cyber samurai', accent:'#b96aff' },
  { src:'assets/golden-space-pirate.webp', facing:1, archetype:'Space pirate', accent:'#ffc85c' },
  { src:'assets/orange-desert-rider.webp', facing:1, archetype:'Desert rider', accent:'#ee9b55' },
  { src:'assets/silver-arcade-android.webp', facing:-1, archetype:'Arcade android', accent:'#f0edbd' },
  { src:'assets/teal-mountain-yeti.webp', facing:1, archetype:'Mountain yeti', accent:'#54f1dd' },
  { src:'assets/crimson-warlord.webp', facing:1, archetype:'Crimson warlord', accent:'#e84c58' },
  { src:'assets/blue-steel-boxer.webp', facing:-1, archetype:'Blue-steel boxer', accent:'#4aa9ff' },
  { src:'assets/toxic-brawler.webp', facing:1, archetype:'Toxic brawler', accent:'#8dff3e' },
  { src:'assets/white-tiger-champion.webp', facing:1, archetype:'White tiger champion', accent:'#f4f0dd' }
];
roster.forEach(skin => { skin.image = image(skin.src); });
const sounds = {
  music: new Audio('assets/audio/underground-fight-loop.mp3'),
  boo: new Audio('assets/audio/crowd-boo.mp3'),
  crowd: new Audio('assets/audio/crowd-roar.mp3')
};
sounds.music.loop = true; sounds.music.volume = 0.18;
sounds.boo.volume = 0.8; sounds.crowd.volume = 0.8;
let audioContext = null;
let sfxBus = null;
let noiseBuffer = null;

function readStored(key, fallback = '') {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}
function writeStored(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}
function removeStored(key) {
  try { localStorage.removeItem(key); } catch {}
}
function safeCount(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : 0;
}
const FIGHT_CARD_LENGTH = 5;
const FIGHT_CARD_TARGET = 3;
function loadMatchHistory() {
  try {
    const saved = JSON.parse(readStored('blindside-match-history', '[]'));
    if (!Array.isArray(saved)) return [];
    return saved.filter(entry => entry && typeof entry.name === 'string' && entry.name.length <= 32 && [0,1].includes(entry.corner))
      .slice(0,5).map(entry => ({name:entry.name, corner:entry.corner, bout:safeCount(entry.bout)}));
  } catch { return []; }
}
function loadFightCard() {
  try {
    const saved = JSON.parse(readStored('blindside-fight-card', '{}'));
    const results = Array.isArray(saved.results) ? saved.results.filter(result => typeof result === 'boolean').slice(0,FIGHT_CARD_LENGTH) : [];
    return {number:Math.max(1,safeCount(saved.number)), results};
  } catch { return {number:1, results:[]}; }
}
const LIVE_READ_RANKS = [
  {title:'Rookie', calls:0, accuracy:0},
  {title:'Scout', calls:5, accuracy:.4},
  {title:'Analyst', calls:15, accuracy:.5},
  {title:'Corner Reader', calls:30, accuracy:.56},
  {title:'Ring General', calls:60, accuracy:.62}
];
function loadLiveReadRecord() {
  try {
    const saved = JSON.parse(readStored('blindside-live-read-career', '{}'));
    const calls = safeCount(saved.calls);
    const streak = Math.min(calls,safeCount(saved.streak));
    return {
      calls, hits:Math.min(calls,safeCount(saved.hits)), streak,
      bestStreak:Math.max(streak,safeCount(saved.bestStreak)),
      rank:Math.min(LIVE_READ_RANKS.length-1,safeCount(saved.rank))
    };
  } catch { return {calls:0,hits:0,streak:0,bestStreak:0,rank:0}; }
}

const namesA = ['Mack','Rico','Axel','Toby','Jax','Nico','Duke','Omar','Ike','Bo','Kira','Zed'];
const namesB = ['Mercer','Vale','Stone','Knox','Cross','Rook','Vega','Rivers','Quinn','Cruz','Wilder','North'];
const nicknames = ['The Meter','Lucky','Cold Hands','Brick','The Echo','Quickstep','Noon','Switch','The Fuse','Sunday','Wildcard','Static'];
const savedBankroll = Number(readStored('blindside-bankroll', '10'));
let bankroll = Number.isFinite(savedBankroll) ? Math.max(0, Math.floor(savedBankroll)) : 10;
let wager = Math.min(Math.max(1, bankroll), 5);
let comebackStreak = safeCount(readStored('blindside-comeback-streak', '0'));
let guessRecord = loadRecord();
let matchHistory = loadMatchHistory();
let fightCard = loadFightCard();
let liveReadRecord = loadLiveReadRecord();
let matchNo = safeCount(readStored('blindside-match-no', '0'));
let state = 'empty';
let chosen = null;
let fighters = [];
let fight = null;
let particles = [];
let floatingTexts = [];
let celebration = null;
let muted = readStored('blindside-muted', 'false') === 'true';
let audioUnlocked = false;
let audioUnlockPending = false;
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function loadRecord() {
  try {
    const saved = JSON.parse(readStored('blindside-guess-record', '{}'));
    return { wins:safeCount(saved.wins), losses:safeCount(saved.losses), streak:safeCount(saved.streak), best:safeCount(saved.best) };
  } catch { return { wins:0, losses:0, streak:0, best:0 }; }
}
function renderMatchHistory() {
  ui.recentWinners.replaceChildren();
  if (!matchHistory.length) {
    const empty = document.createElement('span');
    empty.className = 'history-empty';
    empty.textContent = 'NO BOUTS YET';
    ui.recentWinners.append(empty);
    return;
  }
  matchHistory.forEach(entry => {
    const chip = document.createElement('span');
    const corner = entry.corner === 0 ? 'cyan' : 'coral';
    chip.className = 'history-chip';
    chip.dataset.corner = String(entry.corner);
    chip.textContent = entry.name;
    chip.title = `Bout ${String(entry.bout).padStart(2,'0')} winner: ${entry.name}, ${corner} corner`;
    chip.setAttribute('aria-label', chip.title);
    ui.recentWinners.append(chip);
  });
}
function recordRecentWinner(winner) {
  const name = fighters[winner].name.split(' ')[0];
  matchHistory.unshift({name, corner:winner, bout:matchNo});
  matchHistory = matchHistory.slice(0,5);
  writeStored('blindside-match-history', JSON.stringify(matchHistory));
  renderMatchHistory();
}
function isFightCardComplete() { return fightCard.results.length >= FIGHT_CARD_LENGTH; }
function fightCardScore() { return fightCard.results.filter(Boolean).length; }
function saveFightCard() { writeStored('blindside-fight-card', JSON.stringify(fightCard)); }
function fightCardLabel(bout = null) {
  const night = `FIGHT NIGHT ${String(fightCard.number).padStart(2,'0')}`;
  if (isFightCardComplete()) return `${night} · ${fightCardScore() >= FIGHT_CARD_TARGET ? 'CARD WON' : 'CARD MISSED'} · ${fightCardScore()}/5`;
  return `${night} · BOUT ${bout ?? fightCard.results.length + 1}/5`;
}
function updateFightCardUI() {
  const complete = isFightCardComplete();
  const score = fightCardScore();
  ui.cardProgress.textContent = complete
    ? fightCardLabel()
    : `FIGHT NIGHT ${String(fightCard.number).padStart(2,'0')} · ${fightCard.results.length}/5 BOUTS · ${score >= FIGHT_CARD_TARGET ? 'CARD CLINCHED' : `${score}/3 TO WIN`}`;
  Array.from(ui.cardTrack.children).forEach((segment, index) => {
    const result = fightCard.results[index];
    segment.classList.toggle('correct', result === true);
    segment.classList.toggle('missed', result === false);
    segment.classList.toggle('next', !complete && index === fightCard.results.length);
  });
}
function startNextFightNight() {
  fightCard = {number:fightCard.number + 1, results:[]};
  saveFightCard();
  updateFightCardUI();
  ui.round.textContent = fightCardLabel();
}
function recordFightCardResult(correct) {
  const bout = fightCard.results.length + 1;
  fight.cardNumber = fightCard.number;
  fight.cardBout = bout;
  fightCard.results.push(correct);
  fight.cardScore = fightCardScore();
  fight.cardComplete = isFightCardComplete();
  saveFightCard();
  updateFightCardUI();
  ui.round.textContent = fight.cardComplete ? fightCardLabel() : fightCardLabel(bout);
}
const log = (name, data = {}) => window.ProgressLogger?.logProgress(name, data);
function ensureAudioContext() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    try {
      audioContext = new AudioContextClass();
      sfxBus = audioContext.createGain();
      sfxBus.gain.value = .42;
      sfxBus.connect(audioContext.destination);
      noiseBuffer = audioContext.createBuffer(1, Math.floor(audioContext.sampleRate*.18), audioContext.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let i=0; i<samples.length; i++) samples[i] = (Math.random()*2-1)*Math.pow(1-i/samples.length,2);
    } catch { audioContext = null; sfxBus = null; noiseBuffer = null; return null; }
  }
  if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
  return audioContext;
}
function unlockAudio() {
  ensureAudioContext();
  if (audioUnlocked || audioUnlockPending) return;
  if (muted) { audioUnlocked = true; return; }
  audioUnlockPending = true;
  sounds.music.play().then(() => {
    audioUnlocked = true;
    audioUnlockPending = false;
    if (state === 'paused' || muted) sounds.music.pause();
  }).catch(() => { audioUnlockPending = false; });
}
function play(sound) {
  if (muted) return;
  sound.currentTime = 0;
  sound.play().catch(() => {});
}
function playSfx(kind, intensity = 1) {
  if (muted) return;
  const audio = ensureAudioContext();
  if (!audio || !sfxBus) return;
  const start = audio.currentTime;
  const vary = frequency => frequency * (1 + (Math.random()-.5)*.055);
  const tone = (from, to, duration, wave='sine', volume=.06, delay=0) => {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const begins = start + delay;
    const pitch = 1 + (Math.random()-.5)*.07;
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(Math.max(1,vary(from)), begins);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1,vary(to)), begins+duration);
    gain.gain.setValueAtTime(.0001, begins);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume), begins+.008);
    gain.gain.exponentialRampToValueAtTime(.0001, begins+duration);
    oscillator.connect(gain); gain.connect(sfxBus);
    oscillator.detune.setValueAtTime((pitch-1)*700, begins);
    oscillator.start(begins); oscillator.stop(begins+duration+.015);
  };
  const noise = (duration, volume, cutoff=1100) => {
    if (!noiseBuffer) return;
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = noiseBuffer;
    filter.type = 'lowpass'; filter.frequency.setValueAtTime(cutoff*(.9+Math.random()*.2),start);
    gain.gain.setValueAtTime(volume,start); gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    source.connect(filter); filter.connect(gain); gain.connect(sfxBus);
    source.start(start); source.stop(start+duration);
  };
  if (kind === 'hit') {
    noise(intensity > .7 ? .11 : .065, intensity > .7 ? .14 : .085, intensity > .7 ? 900 : 1500);
    tone(intensity > .7 ? 112 : 168, intensity > .7 ? 48 : 92, intensity > .7 ? .19 : .105, 'triangle', intensity > .7 ? .11 : .07);
  } else if (kind === 'ko') {
    noise(.16,.17,650); tone(125,52,.34,'sine',.13); tone(780,430,.42,'triangle',.045,.025);
  } else if (kind === 'win') {
    tone(520,760,.16,'triangle',.075); tone(660,990,.2,'sine',.065,.09); tone(880,1120,.24,'triangle',.045,.2);
  } else if (kind === 'loss') {
    tone(270,190,.22,'triangle',.065); tone(190,115,.27,'sine',.06,.1);
  } else if (kind === 'select') {
    tone(520,700,.085,'triangle',.06); tone(760,930,.09,'sine',.035,.055);
  } else if (kind === 'read') {
    tone(430,640,.11,'triangle',.07); tone(640,860,.13,'triangle',.055,.085);
  } else if (kind === 'confirm') {
    tone(420,710,.14,'triangle',.075); tone(620,960,.18,'sine',.045,.065);
  } else if (kind === 'pause') {
    tone(460,350,.09,'sine',.05); tone(350,460,.11,'sine',.05,.08);
  } else if (kind === 'rank') {
    tone(460,680,.13,'triangle',.07); tone(680,920,.16,'triangle',.065,.09); tone(920,1180,.2,'sine',.045,.19);
  } else {
    tone(960,760,.065,'sine',.045);
  }
}
function saveProgress() {
  writeStored('blindside-bankroll', String(bankroll));
  writeStored('blindside-guess-record', JSON.stringify(guessRecord));
  writeStored('blindside-comeback-streak', String(comebackStreak));
  writeStored('blindside-match-no', String(matchNo));
}
function money(n) { return `$${Math.floor(n).toLocaleString()}`; }
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[character]);
}
function statValue() { return Math.floor(45 + Math.random() * 51); }
function randomSkin(previousSkin) {
  const choices = roster.filter(skin => skin !== previousSkin);
  return choices[Math.floor(Math.random() * choices.length)];
}
function randomFighter(side, previousSkin) {
  const skin = randomSkin(previousSkin);
  const stats = { power:statValue(), speed:statValue(), grit:statValue() };
  return {
    side, skin, name: `${namesA[Math.floor(Math.random()*namesA.length)]} “${nicknames[Math.floor(Math.random()*nicknames.length)]}” ${namesB[Math.floor(Math.random()*namesB.length)]}`,
    record: `${Math.floor(Math.random()*14)+2}–${Math.floor(Math.random()*7)} · ${['ORTHODOX','SOUTHPAW','SWITCH'][Math.floor(Math.random()*3)]}`,
    stats, rating: stats.power*.46 + stats.speed*.29 + stats.grit*.25,
    hp:100, x:side === 0 ? 710 : 1210, y:635, attack:0, hurt:0, attackStyle:'jab', knocked:false
  };
}
function restorePendingMatch() {
  let saved;
  try { saved = JSON.parse(readStored('blindside-active-match', 'null')); }
  catch { removeStored('blindside-active-match'); return false; }
  if (!saved || !Array.isArray(saved.fighters) || saved.fighters.length !== 2 || ![0,1].includes(saved.winner) || ![0,1].includes(saved.chosen)) {
    if (readStored('blindside-active-match', 'null') !== 'null') removeStored('blindside-active-match');
    return false;
  }
  const skins = new Map(roster.map(skin => [skin.src, skin]));
  const restored = saved.fighters.map((entry, side) => {
    const skin = skins.get(entry?.skinSrc);
    const stats = entry?.stats;
    if (!skin || !stats || ![stats.power,stats.speed,stats.grit].every(value => Number.isFinite(value) && value >= 0 && value <= 100)) return null;
    const name = typeof entry.name === 'string' && entry.name.length <= 120 ? entry.name : `Contender ${side + 1}`;
    return {
      side, skin, name, record:typeof entry.record === 'string' && entry.record.length <= 60 ? entry.record : 'Title contender',
      stats:{power:stats.power,speed:stats.speed,grit:stats.grit},
      rating:stats.power*.46 + stats.speed*.29 + stats.grit*.25,
      hp:100, x:side === 0 ? 710 : 1210, y:635, attack:0, hurt:0, attackStyle:'jab', knocked:false
    };
  });
  const storedWager = Number(saved.wager);
  const computedWinner = restored[0] && restored[1] ? (restored[0].rating > restored[1].rating ? 0 : 1) : null;
  if (restored.some(fighter => !fighter) || !Number.isFinite(storedWager) || storedWager < 0 || !Number.isFinite(Number(saved.matchNo)) || computedWinner !== saved.winner) {
    removeStored('blindside-active-match');
    return false;
  }
  fighters = restored;
  chosen = saved.chosen;
  matchNo = Math.max(matchNo, safeCount(saved.matchNo));
  wager = safeCount(storedWager);
  ui.title.textContent = `${fighters[0].name.split(' ')[0]} vs ${fighters[1].name.split(' ')[0]}`;
  ui.round.textContent = fightCardLabel();
  state = 'betting';
  startFight({winner:saved.winner, wager:safeCount(storedWager)});
  return true;
}
function generateFighters({startup=false} = {}) {
  if (state === 'fighting' || state === 'paused') return;
  if (isFightCardComplete() && !startup) startNextFightNight();
  matchNo++;
  const first = randomFighter(0, null);
  const second = randomFighter(1, first.skin);
  fighters = [first, second];
  if (Math.abs(fighters[0].rating - fighters[1].rating) < 1.2) fighters[1].stats.power = Math.min(99, fighters[1].stats.power + 4);
  fighters.forEach(f => { f.rating = f.stats.power*.46 + f.stats.speed*.29 + f.stats.grit*.25; f.hp = 100; });
  if (fighters[0].rating === fighters[1].rating) {
    fighters[1].stats.grit++;
    fighters[1].rating = fighters[1].stats.power*.46 + fighters[1].stats.speed*.29 + fighters[1].stats.grit*.25;
  }
  chosen = null; fight = null; particles = []; floatingTexts = []; celebration = null;
  state = 'betting';
  if (bankroll > 0) wager = Math.min(Math.max(1, wager), bankroll);
  writeStored('blindside-match-no', String(matchNo));
  ui.title.textContent = `${fighters[0].name.split(' ')[0]} vs ${fighters[1].name.split(' ')[0]}`;
  ui.round.textContent = fightCardLabel();
  ui.status.innerHTML = bankroll === 0 ? comebackMessage() : 'Choose a corner, set your wager, then press <strong>Bet &amp; Watch</strong>. Ratings stay hidden until the fight.';
  log('fighters_generated', { match:matchNo, skins:fighters.map(f => f.skin.archetype), comeback:bankroll === 0 });
  syncUI();
}
function comebackMessage() { return `<span class="comeback">COMEBACK MODE · two correct free picks restore $10 (${comebackStreak}/2)</span>`; }
function placeLiveCall(side) {
  if (state !== 'fighting' || !fight || fight.finishPhase || fight.liveCall !== null || fight.round > 3) return;
  playSfx('read');
  fight.liveCall = side;
  const fighterName = escapeHTML(fighters[side].name.split(' ')[0]);
  ui.status.innerHTML = `<strong>Round ${fight.round} read locked.</strong> ${fighterName} to carry the momentum.`;
  syncUI();
}
function saveLiveReadRecord() {
  writeStored('blindside-live-read-career', JSON.stringify(liveReadRecord));
}
function recordLiveRead(correct) {
  const previousRank = liveReadRecord.rank;
  liveReadRecord.calls++;
  if (correct) { liveReadRecord.hits++; liveReadRecord.streak++; }
  else liveReadRecord.streak = 0;
  liveReadRecord.bestStreak = Math.max(liveReadRecord.bestStreak,liveReadRecord.streak);
  const accuracy = liveReadRecord.hits/liveReadRecord.calls;
  while (liveReadRecord.rank < LIVE_READ_RANKS.length-1) {
    const nextRank = LIVE_READ_RANKS[liveReadRecord.rank+1];
    if (liveReadRecord.calls < nextRank.calls || accuracy < nextRank.accuracy) break;
    liveReadRecord.rank++;
  }
  saveLiveReadRecord();
  return liveReadRecord.rank > previousRank ? LIVE_READ_RANKS[liveReadRecord.rank].title : null;
}
function liveReadCareerDescription() {
  const rank = LIVE_READ_RANKS[liveReadRecord.rank];
  const accuracy = liveReadRecord.calls ? Math.round(liveReadRecord.hits/liveReadRecord.calls*100) : 0;
  const next = LIVE_READ_RANKS[liveReadRecord.rank+1];
  const milestone = next
    ? `Next rank: ${next.title}, after ${Math.max(0,next.calls-liveReadRecord.calls)} more calls and ${Math.round(next.accuracy*100)}% career accuracy.`
    : 'Top ringside rank reached.';
  return `${rank.title}. Career live reads ${liveReadRecord.hits}/${liveReadRecord.calls} (${accuracy}%). Current streak ${liveReadRecord.streak}; best streak ${liveReadRecord.bestStreak}. ${milestone} Ranks are cosmetic and never affect winners or wagers.`;
}
function settleLiveCall() {
  if (!fight) return null;
  if (fight.liveCall === null) {
    fight.liveReadResults.push('skipped');
    return {skipped:true};
  }
  const pickedSide = fight.liveCall;
  const actualSide = Math.abs(fight.momentum) < .12 ? null : fight.momentum > 0 ? 0 : 1;
  const correct = actualSide === pickedSide;
  fight.liveCallsMade++;
  if (correct) fight.liveCallHits++;
  const promotion = recordLiveRead(correct);
  if (promotion) playSfx('rank');
  fight.liveReadResults.push(actualSide === null ? 'even' : correct ? 'correct' : 'missed');
  fight.liveCall = null;
  return {correct, actualSide, promotion};
}
function liveCallFeedback(result) {
  if (!result || result.skipped) return 'No ringside call this round.';
  const promotion = result.promotion ? ` · RINGSIDE RANK UP: ${escapeHTML(result.promotion)}!` : '';
  if (result.actualSide === null) return `Even exchange · no corner took control.${promotion}`;
  const name = escapeHTML(fighters[result.actualSide].name.split(' ')[0]);
  return `${result.correct ? `Sharp read · ${name} controlled the exchanges.` : `Read missed · ${name} carried the momentum.`}${promotion}`;
}
function choose(side) {
  if (state === 'fighting') { placeLiveCall(side); return; }
  if (state !== 'betting') return;
  unlockAudio(); playSfx('select'); chosen = side;
  const fighterName = fighters[side].name.split(' ')[0];
  const safeName = escapeHTML(fighterName);
  ui.status.innerHTML = bankroll === 0
    ? `<strong>${safeName}</strong> picked. Press Make Free Pick to watch.`
    : `<strong>${safeName}</strong> backed. Set your wager, then press Bet &amp; Watch.`;
  syncUI();
}
function changeWager(delta) { if (state !== 'betting' || bankroll === 0) return; wager = Math.max(1, Math.min(bankroll, wager + delta)); syncUI(); }
function setWagerFraction(fraction) {
  if (state !== 'betting' || bankroll === 0) return;
  wager = fraction >= 1 ? bankroll : Math.max(1,Math.floor(bankroll*fraction));
  syncUI();
}
function startFight(resume = null) {
  if (state !== 'betting' || chosen === null) return;
  if (isFightCardComplete()) startNextFightNight();
  unlockAudio();
  playSfx('confirm');
  const winner = resume ? resume.winner : fighters[0].rating > fighters[1].rating ? 0 : 1;
  const lockedWager = resume ? resume.wager : bankroll === 0 ? 0 : wager;
  if (!resume && lockedWager) bankroll -= lockedWager;
  fight = {
    winner, wager:lockedWager, elapsed:0, nextHit:.65, ended:false, lateUnderdogHits:0, finishPhase:false,
    combo:0, lastAttacker:null, lastAttackAt:-10, shake:0, hitStop:0, callout:'FIGHT NIGHT!', calloutTime:1.25, round:1,
    momentum:0, momentumTarget:0, momentumCallout:'EVEN EXCHANGE', momentumCalloutTime:0, momentumReportCooldown:0, momentumReportedSide:null,
    liveCall:null, liveCallHits:0, liveCallsMade:0, liveReadResults:[]
  };
  state = 'fighting';
  if (!resume) writeStored('blindside-active-match', JSON.stringify({
    winner, chosen, wager:lockedWager, matchNo,
    fighters:fighters.map(f => ({skinSrc:f.skin.src, name:f.name, record:f.record, stats:f.stats}))
  }));
  saveProgress();
  const safeName = escapeHTML(fighters[chosen].name.split(' ')[0]);
  ui.status.innerHTML = lockedWager
    ? `Bet locked on <strong>${safeName}</strong> · The title fight is on!<br>Tap a corner card each round to call the momentum.`
    : `Free pick locked on <strong>${safeName}</strong> · The title fight is on!<br>Tap a corner card each round to call the momentum.`;
  log('fight_started', { pick:chosen, wager:lockedWager }); syncUI();
}
function attack(attackerIndex) {
  const attacker = fighters[attackerIndex];
  const defender = fighters[1-attackerIndex];
  const styles = ['JAB','CROSS','HOOK','UPPERCUT','BODY SHOT'];
  const style = fight.finishPhase ? 'HAYMAKER' : styles[Math.floor(Math.random()*styles.length)];
  const heavy = style === 'HOOK' || style === 'UPPERCUT' || style === 'HAYMAKER';
  attacker.attack = heavy ? 1.25 : 1;
  attacker.attackStyle = style.toLowerCase().replace(' ','-');
  defender.hurt = heavy ? 1.2 : 1;
  const counter = fight.lastAttacker !== null && fight.lastAttacker !== attackerIndex;
  fight.combo = fight.lastAttacker === attackerIndex && fight.elapsed-fight.lastAttackAt < 2.4 ? fight.combo+1 : 1;
  fight.lastAttacker = attackerIndex;
  fight.lastAttackAt = fight.elapsed;
  const comebackSurge = attackerIndex !== fight.winner && fight.elapsed > 8 && attacker.hp < defender.hp;
  const momentumGain = (heavy ? .15 : .095) + (counter ? .07 : 0) + Math.min(.12, Math.max(0, fight.combo - 1) * .04) + (comebackSurge ? .11 : 0);
  fight.momentumTarget = Math.max(-1, Math.min(1, fight.momentumTarget + (attackerIndex === 0 ? 1 : -1) * momentumGain));
  const reportSide = Math.abs(fight.momentumTarget) >= .24 ? (fight.momentumTarget > 0 ? 0 : 1) : null;
  if (comebackSurge && fight.momentumReportCooldown <= 0) {
    fight.momentumCallout = `${attackerIndex === 0 ? 'CYAN' : 'CORAL'} MOUNTING A SURGE!`;
    fight.momentumCalloutTime = 1.5;
    fight.momentumReportCooldown = 1.5;
  } else if (reportSide !== null && reportSide !== fight.momentumReportedSide && fight.momentumReportCooldown <= 0) {
    fight.momentumCallout = `${reportSide === 0 ? 'CYAN' : 'CORAL'} PRESSING THE ACTION!`;
    fight.momentumCalloutTime = 1.5;
    fight.momentumReportCooldown = 1.35;
  }
  if (reportSide !== null) fight.momentumReportedSide = reportSide;
  let damage = (heavy ? 7 : style === 'CROSS' ? 6 : 4.8) + Math.random()*(heavy ? 4.8 : 3.2);
  if (attackerIndex === fight.winner) damage *= 1.12;
  // Neither corner can be knocked out before the favorite's dedicated final-punch phase.
  const opponentIsWinner = (1-attackerIndex) === fight.winner;
  const minHp = opponentIsWinner || !fight.finishPhase ? 18 : 0;
  const hpBefore = defender.hp;
  defender.hp = Math.max(minHp, defender.hp - damage);
  const actualDamage = hpBefore - defender.hp;
  const impactX = (attacker.x+defender.x)/2;
  const impactY = 475 + Math.random()*55;
  floatingTexts.push({x:impactX,y:impactY-22,vx:(Math.random()-.5)*12,vy:-48-Math.random()*16,life:.82,maxLife:.82,text:actualDamage > 0 ? `-${Math.round(actualDamage)}` : 'GUARDED',color:actualDamage > 0 ? heavy ? '#ffe17b' : '#f5f8fc' : '#a9e9ef',size:actualDamage > 0 ? heavy ? 30 : 24 : 18});
  const particleCount = heavy ? 22 : 14;
  for (let i=0; i<particleCount; i++) particles.push({
    x:impactX+(Math.random()-.5)*24, y:impactY+(Math.random()-.5)*20,
    vx:(attackerIndex===0?1:-1)*(2+Math.random()*(heavy?10:7)), vy:-2-Math.random()*(heavy?8:5),
    life:.8+Math.random()*.5, color:heavy && i%3===0 ? '#ffe17b' : attacker.skin.accent,
    size:heavy ? 7+Math.random()*8 : 5+Math.random()*6
  });
  fight.shake = prefersReducedMotion ? 0 : Math.max(fight.shake, heavy ? 14 : 6);
  fight.hitStop = Math.max(fight.hitStop, heavy ? .075 : .025);
  if (fight.combo >= 3) setFightCallout(`COMBO x${fight.combo}!`, '#ffe17b');
  else if (counter && heavy) setFightCallout('COUNTER SHOT!', '#ffffff');
  else setFightCallout(style, attacker.skin.accent);
  playSfx('hit', heavy ? 1 : .55);
  if (!prefersReducedMotion && ui.flash.animate) ui.flash.animate([{opacity:heavy?.32:.14},{opacity:0}], {duration:heavy?170:110});
  updateHealth();
}
function updateGuessRecord(correct) {
  if (correct) { guessRecord.wins++; guessRecord.streak++; guessRecord.best = Math.max(guessRecord.best, guessRecord.streak); }
  else { guessRecord.losses++; guessRecord.streak = 0; }
  saveProgress();
}
function statReveal(fighter) { return `POWER ${fighter.stats.power} · SPEED ${fighter.stats.speed} · GRIT ${fighter.stats.grit}`; }
function streakMultiplier(streak) { return 1 + Math.min(4, Math.max(0, streak - 1)) * .5; }
function formatMultiplier(multiplier) { return `${multiplier.toFixed(1).replace('.0','')}x`; }
function endFight(fromPunch = false) {
  if (fight.ended || !fromPunch) return;
  fight.ended = true;
  const winner = fight.winner;
  recordRecentWinner(winner);
  const correct = chosen === winner;
  recordFightCardResult(correct);
  fighters[1-winner].hp = 0; fighters[1-winner].knocked = true;
  playSfx('ko');
  playSfx(correct ? 'win' : 'loss');
  play(correct ? sounds.crowd : sounds.boo);
  updateGuessRecord(correct);
  const winMultiplier = correct && fight.wager > 0 ? streakMultiplier(guessRecord.streak) : 1;
  const profit = correct && fight.wager > 0 ? Math.round(fight.wager * winMultiplier) : 0;
  fight.correctPick = correct;
  fight.profit = profit;
  fight.resultSummary = fight.wager > 0
    ? correct ? `PICK HIT · +${money(profit)} PROFIT` : `PICK MISSED · -${money(fight.wager)}`
    : correct ? 'CORRECT FREE PICK' : 'COMEBACK STREAK RESET';
  if (fight.wager > 0) {
    if (correct) {
      bankroll += fight.wager + profit;
      log('streak_multiplier_applied', { streak:guessRecord.streak, multiplier:winMultiplier, profit });
    }
  } else {
    if (correct) comebackStreak++; else comebackStreak = 0;
    if (comebackStreak >= 2) { bankroll = 10; comebackStreak = 0; log('comeback_awarded', {amount:10}); }
  }
  removeStored('blindside-active-match');
  saveProgress(); state = 'result'; startCelebration(winner);
  const winnerFirst = fighters[winner].name.split(' ')[0];
  ui.title.textContent = `${winnerFirst} wins the title by K.O.`;
  if (fight.wager === 0) {
    ui.status.innerHTML = bankroll > 0 ? '<strong>Two straight!</strong> $10 comeback bankroll awarded.' : correct ? `<strong>Correct!</strong> One more in a row for $10. (${comebackStreak}/2)` : '<strong>Wrong call.</strong> The crowd boos — comeback streak reset.';
  } else {
    ui.status.innerHTML = correct ? `<strong>You called it!</strong> +${money(profit)} profit · ${formatMultiplier(winMultiplier)} streak multiplier` : `<strong>Wrong corner.</strong> The crowd boos · lost ${money(fight.wager)}${bankroll===0 ? ' · Comeback mode unlocked' : ''}`;
  }
  if (fight.cardComplete) {
    const cardResult = fight.cardScore >= FIGHT_CARD_TARGET ? 'FIGHT NIGHT CARD WON' : 'FIGHT NIGHT CARD MISSED';
    ui.status.innerHTML += `<br><strong>${cardResult} · ${fight.cardScore}/5 calls correct</strong>`;
  }
  log('match_resolved', {winner, correct, bankroll, winMultiplier, profit, winnerStats:fighters[winner].stats, loserStats:fighters[1-winner].stats});
  syncUI(); updateHealth();
  if (fight.cardComplete) showFightNightSummary();
}
function showFightNightSummary() {
  const score = fight.cardScore;
  const night = String(fight.cardNumber).padStart(2,'0');
  ui.nightTitle.textContent = score >= FIGHT_CARD_TARGET ? 'Fight Night won' : 'Fight Night complete';
  const rank = LIVE_READ_RANKS[liveReadRecord.rank].title;
  ui.nightCopy.textContent = `Fight Night ${night} · ${score}/5 winner picks correct. Ringside rank: ${rank} · ${liveReadRecord.hits}/${liveReadRecord.calls} career reads · best streak ${liveReadRecord.bestStreak}. This is a skill goal only; no card cash bonus.`;
  ui.nightScore.textContent = `${score} / 5`;
  ui.nightCareer.textContent = `${guessRecord.wins}–${guessRecord.losses}`;
  ui.nightBankroll.textContent = money(bankroll);
  ui.nightReads.textContent = fight.liveCallsMade ? `${fight.liveCallHits} / ${fight.liveCallsMade}` : 'No calls';
  ui.nightSummary.showModal();
  ui.nightRestart.focus();
}
function restartFightNight() {
  if (ui.nightSummary.open) ui.nightSummary.close();
  if (isFightCardComplete()) startNextFightNight();
  generateFighters();
  ui.leftPick.focus();
}
function setFightCallout(text, color='#ffffff') {
  if (!fight) return;
  fight.callout = text;
  fight.calloutColor = color;
  fight.calloutTime = 1.05;
}
function updateFight(dt) {
  if (!fight) return;
  if (state === 'result') {
    if (fight.hitStop > 0) { fight.hitStop=Math.max(0,fight.hitStop-dt); return; }
    fighters.forEach(f => { f.attack=Math.max(0,f.attack-dt*4.7); f.hurt=Math.max(0,f.hurt-dt*5.2); });
    fight.shake=Math.max(0,fight.shake-dt*34);
    return;
  }
  if (state !== 'fighting') return;
  fighters.forEach(f => { f.attack=Math.max(0,f.attack-dt*4.7); f.hurt=Math.max(0,f.hurt-dt*5.2); });
  fight.shake=Math.max(0,fight.shake-dt*34);
  fight.calloutTime=Math.max(0,fight.calloutTime-dt);
  fight.momentumCalloutTime=Math.max(0,fight.momentumCalloutTime-dt);
  fight.momentumReportCooldown=Math.max(0,fight.momentumReportCooldown-dt);
  fight.momentumTarget *= Math.exp(-dt*.12);
  fight.momentum += (fight.momentumTarget-fight.momentum) * (1-Math.exp(-dt*2.5));
  if (fight.hitStop > 0) { fight.hitStop=Math.max(0,fight.hitStop-dt); return; }
  fight.elapsed += dt;
  const round = Math.min(3,Math.floor(fight.elapsed/5)+1);
  if (round !== fight.round && round <= 3) {
    const read = settleLiveCall();
    fight.round=round;
    setFightCallout(`ROUND ${round}!`, '#ffc85c');
    ui.status.innerHTML = `<strong>Round ${round}!</strong> ${liveCallFeedback(read)} Tap a corner card to call this round.`;
    syncUI();
  }
  if (fight.elapsed > 15 && !fight.finishPhase) {
    const finalRead = settleLiveCall();
    // Never resolve on a timer alone: the favorite keeps throwing until a final punch lands.
    fight.finishPhase = true;
    fight.nextHit = fight.elapsed;
    setFightCallout('FINAL ROUND · HAYMAKERS!', '#ffc85c');
    ui.status.innerHTML = `<strong>Final punch!</strong> ${liveCallFeedback(finalRead)} Live reads closed at ${fight.liveCallHits}/${fight.liveCallsMade}.`;
    syncUI();
  }
  if (fight.elapsed >= fight.nextHit) {
    const underdog = 1 - fight.winner;
    const lateFight = fight.elapsed > 8;
    // Both corners get exciting exchanges; the favorite still owns the decisive finish.
    let attacker;
    if (fight.finishPhase) attacker = fight.winner;
    else if (!lateFight) attacker = Math.random() < .56 ? fight.winner : underdog;
    else if (fight.lateUnderdogHits === 0 && fight.elapsed > 10.5) attacker = underdog;
    else attacker = Math.random() < .70 ? fight.winner : underdog;
    if (lateFight && attacker === underdog) fight.lateUnderdogHits++;
    attack(attacker);
    fight.nextHit = fight.elapsed + (fight.combo >= 2 ? .32+Math.random()*.22 : .46+Math.random()*.4);
    if (fighters[1-fight.winner].hp <= 0) endFight(true);
  }
}
function updateHealth() {
  const left = Math.max(0, Math.min(100, fighters[0]?.hp ?? 100));
  const right = Math.max(0, Math.min(100, fighters[1]?.hp ?? 100));
  ui.leftHp.style.width = `${left}%`; ui.rightHp.style.width = `${right}%`;
  ui.leftHealth.setAttribute('aria-valuenow', String(Math.round(left)));
  ui.rightHealth.setAttribute('aria-valuenow', String(Math.round(right)));
  ui.leftHealth.setAttribute('aria-valuetext', `${Math.round(left)} percent health`);
  ui.rightHealth.setAttribute('aria-valuetext', `${Math.round(right)} percent health`);
}
function updateLiveReadUI() {
  if (!fight) {
    ui.liveReadLabel.textContent = 'RINGSIDE READS · 3 ROUNDS';
  } else if (state === 'result') {
    ui.liveReadLabel.textContent = fight.liveCallsMade
      ? `LIVE READS · ${fight.liveCallHits}/${fight.liveCallsMade} CORRECT`
      : 'LIVE READS · NO CALLS MADE';
  } else {
    ui.liveReadLabel.textContent = fight.finishPhase
      ? `LIVE READS · ${fight.liveCallHits}/${fight.liveCallsMade} · CLOSED`
      : `ROUND ${fight.round} READ · ${fight.liveCallHits}/${fight.liveCallsMade} SCORED`;
  }
  const career = liveReadCareerDescription();
  const rank = LIVE_READ_RANKS[liveReadRecord.rank].title.toUpperCase();
  const accuracy = liveReadRecord.calls ? `${Math.round(liveReadRecord.hits/liveReadRecord.calls*100)}%` : '—';
  ui.liveReadRank.textContent = `${rank} · ${accuracy} · BEST ${liveReadRecord.bestStreak}`;
  ui.liveReadRank.title = career;
  const descriptions = [];
  Array.from(ui.liveReadTrack.children).forEach((segment, index) => {
    const result = fight?.liveReadResults[index] ?? null;
    segment.className = `read-segment${result ? ` ${result}` : ''}`;
    if (!result && fight && !fight.finishPhase && index === fight.round - 1 && (state === 'fighting' || state === 'paused')) {
      segment.classList.add(fight.liveCall === null ? 'next' : 'called');
    }
    const status = result === 'correct' ? 'correct read' : result === 'missed' ? 'missed read' : result === 'even' ? 'even exchange' : result === 'skipped' ? 'no call' : fight && index === fight.round - 1 && fight.liveCall !== null ? 'call locked' : fight && index === fight.round - 1 && !fight.finishPhase ? 'call open' : 'not reached';
    descriptions.push(`Round ${index + 1}: ${status}`);
  });
  ui.liveReadProgress.setAttribute('aria-label', `Ringside reads. ${descriptions.join('. ')}. Career: ${career}`);
}
function syncUI() {
  ui.bankroll.textContent = money(bankroll); ui.bankroll.style.color = bankroll === 0 ? '#ff746c' : 'var(--gold)';
  ui.guessRecord.textContent = `${guessRecord.wins}–${guessRecord.losses}`;
  const nextMultiplier = streakMultiplier(guessRecord.streak + 1);
  const streakText = guessRecord.streak ? `${guessRecord.streak} straight` : 'No streak';
  ui.guessStreak.textContent = `${streakText} · ${formatMultiplier(nextMultiplier)} next profit${guessRecord.streak ? ` · best ${guessRecord.best}` : ''}`;
  ui.wager.textContent = bankroll === 0 ? 'FREE' : money(wager);
  if ((state === 'fighting' || state === 'paused') && fight) {
    ui.payoutPreview.textContent = `WAGER LOCKED · ${money(fight.wager)} ON ${fight.wager ? (chosen === 0 ? 'CYAN' : 'CORAL') : 'FREE PICK'} · LIVE READS ${fight.liveCallHits}/${fight.liveCallsMade}`;
  } else if (state === 'result' && fight) {
    ui.payoutPreview.textContent = `${fight.resultSummary}${fight.liveCallsMade ? ` · LIVE READS ${fight.liveCallHits}/${fight.liveCallsMade}` : ''}`;
  } else if (bankroll === 0) {
    ui.payoutPreview.textContent = `COMEBACK MODE · ${comebackStreak}/2 CORRECT FREE PICKS TO RESTORE $10`;
  } else {
    const multiplier = streakMultiplier(guessRecord.streak + 1);
    const profit = Math.round(wager * multiplier);
    ui.payoutPreview.textContent = `WIN PROFIT +${money(profit)} · ${money(wager + profit)} TOTAL RETURN · ${formatMultiplier(multiplier)}`;
  }
  const have = fighters.length === 2;
  ui.leftName.textContent = have ? fighters[0].name : '—'; ui.rightName.textContent = have ? fighters[1].name : '—';
  ui.leftCard.textContent = have ? fighters[0].name : 'Waiting...'; ui.rightCard.textContent = have ? fighters[1].name : 'Waiting...';
  ui.leftRecord.textContent = have ? `${fighters[0].skin.archetype} · ${fighters[0].record}` : 'Generate to reveal contender';
  ui.rightRecord.textContent = have ? `${fighters[1].skin.archetype} · ${fighters[1].record}` : 'Generate to reveal contender';
  const revealed = state === 'result';
  ui.leftStats.textContent = have ? revealed ? statReveal(fighters[0]) : 'Stats concealed until the bell' : 'Stats concealed until the bell';
  ui.rightStats.textContent = have ? revealed ? statReveal(fighters[1]) : 'Stats concealed until the bell' : 'Stats concealed until the bell';
  ui.leftStats.classList.toggle('revealed', revealed); ui.rightStats.classList.toggle('revealed', revealed);
  const canMakeLiveCall = state === 'fighting' && fight && !fight.finishPhase && fight.liveCall === null && fight.round <= 3;
  const callLocked = state === 'fighting' && fight && fight.liveCall !== null;
  ui.leftPick.classList.toggle('selected', chosen === 0); ui.rightPick.classList.toggle('selected', chosen === 1);
  ui.leftPick.classList.toggle('live-call-ready', canMakeLiveCall); ui.rightPick.classList.toggle('live-call-ready', canMakeLiveCall);
  ui.leftPick.classList.toggle('live-called', callLocked && fight.liveCall === 0); ui.rightPick.classList.toggle('live-called', callLocked && fight.liveCall === 1);
  const leftLiveLabel = callLocked ? fight.liveCall === 0 ? 'CALL LOCKED' : 'WAIT FOR NEXT' : canMakeLiveCall ? `ROUND ${fight.round} CALL` : state === 'fighting' && fight.finishPhase ? 'FINAL PUNCH' : 'Cyan corner';
  const rightLiveLabel = callLocked ? fight.liveCall === 1 ? 'CALL LOCKED' : 'WAIT FOR NEXT' : canMakeLiveCall ? `ROUND ${fight.round} CALL` : state === 'fighting' && fight.finishPhase ? 'FINAL PUNCH' : 'Coral corner';
  ui.leftPick.querySelector('.corner').textContent = leftLiveLabel;
  ui.rightPick.querySelector('.corner').textContent = rightLiveLabel;
  const lockedName = callLocked ? fighters[fight.liveCall].name.split(' ')[0] : '';
  ui.leftPick.setAttribute('aria-label', canMakeLiveCall ? `Call momentum for ${fighters[0].name}, cyan corner, round ${fight.round}` : callLocked ? fight.liveCall === 0 ? `Cyan corner call locked for round ${fight.round}` : `Round ${fight.round} call locked on ${lockedName}; cyan corner is waiting` : `${chosen === 0 ? 'Your pick' : 'Pick'} ${have ? fighters[0].name : 'the contender'}, cyan corner`);
  ui.rightPick.setAttribute('aria-label', canMakeLiveCall ? `Call momentum for ${fighters[1].name}, coral corner, round ${fight.round}` : callLocked ? fight.liveCall === 1 ? `Coral corner call locked for round ${fight.round}` : `Round ${fight.round} call locked on ${lockedName}; coral corner is waiting` : `${chosen === 1 ? 'Your pick' : 'Pick'} ${have ? fighters[1].name : 'the contender'}, coral corner`);
  ui.leftPick.setAttribute('aria-pressed', String(state === 'fighting' ? callLocked && fight.liveCall === 0 : chosen === 0));
  ui.rightPick.setAttribute('aria-pressed', String(state === 'fighting' ? callLocked && fight.liveCall === 1 : chosen === 1));
  const canBet = state === 'betting';
  ui.leftPick.disabled = !canBet && !canMakeLiveCall; ui.rightPick.disabled = !canBet && !canMakeLiveCall;
  ui.minus.disabled = !canBet || bankroll === 0 || wager <= 1; ui.plus.disabled = !canBet || bankroll === 0 || wager >= bankroll;
  ui.halfBet.disabled = !canBet || bankroll === 0; ui.maxBet.disabled = !canBet || bankroll === 0 || wager >= bankroll;
  const boutActive = state === 'fighting' || state === 'paused';
  ui.pause.disabled = !boutActive; ui.pause.textContent = state === 'paused' ? '▶' : 'Ⅱ';
  ui.pause.setAttribute('aria-label', state === 'paused' ? 'Resume bout' : 'Pause bout');
  ui.pause.setAttribute('aria-pressed', String(state === 'paused'));
  ui.generate.disabled = boutActive;
  ui.generate.textContent = isFightCardComplete() ? 'Start next Fight Night' : state === 'result' ? 'Next title fight' : have ? 'Reroll title fight' : 'Generate title fight';
  ui.fight.disabled = !canBet || chosen === null; ui.fight.textContent = chosen === null ? 'Pick a corner first' : bankroll === 0 ? 'Make free pick' : `Bet ${money(wager)} & watch`;
  updateFightCardUI();
  updateLiveReadUI();
  updateHealth();
}
function drawCover(img) {
  if (!img.complete || !img.naturalWidth) return;
  const scale = Math.max(1920/img.naturalWidth,1080/img.naturalHeight); const w=img.naturalWidth*scale, h=img.naturalHeight*scale;
  ctx.drawImage(img,(1920-w)/2,(1080-h)/2,w,h);
}
function drawFighter(f, t) {
  const img = f.skin.image;
  if (!img.complete || !img.naturalWidth) return;
  const celebrating = state === 'result' && celebration?.winner === f.side && !f.knocked;
  const bob = prefersReducedMotion ? 0 : state === 'fighting' && !f.knocked ? Math.sin(t*7+f.side)*5 : celebrating ? Math.sin(t*8+f.side)*7 : 0;
  const victoryLift = prefersReducedMotion || !celebrating ? 0 : Math.abs(Math.sin(t*4+f.side))*8;
  const dir = f.side === 0 ? 1 : -1;
  const attackPulse = Math.min(1,Math.max(0,f.attack));
  const reach = f.attackStyle === 'haymaker' || f.attackStyle === 'uppercut' ? 112 : f.attackStyle === 'hook' ? 94 : 76;
  const x = f.x + dir*attackPulse*reach - dir*f.hurt*32;
  const uppercutLift = attackPulse && f.attackStyle === 'uppercut' ? 18*attackPulse : 0;
  const y = f.y + bob - victoryLift - uppercutLift;
  const w = 235, h = w*(img.naturalHeight/img.naturalWidth); const shouldFlip = f.skin.facing !== dir;
  const lean = f.knocked ? dir*1.35 : f.hurt ? -dir*f.hurt*.22 : attackPulse ? dir*attackPulse*.13 : 0;
  ctx.save(); ctx.translate(x,y); ctx.rotate(lean); if (shouldFlip) ctx.scale(-1,1);
  if (f.knocked) ctx.translate(dir*55,110);
  if (f.hurt) ctx.filter='brightness(1.6) saturate(.6)';
  ctx.globalAlpha=.25; ctx.fillStyle='#000'; ctx.beginPath(); ctx.ellipse(0,h*.48,110,22,0,0,Math.PI*2); ctx.fill(); ctx.globalAlpha=1;
  ctx.drawImage(img,-w/2,-h/2,w,h); ctx.restore();
}
function drawParticles(dt) {
  particles.forEach(p=>{ const size=p.size??10; p.x=Math.max(size,Math.min(1920-size,p.x+p.vx*60*dt)); p.y=Math.max(size,Math.min(1080-size,p.y+p.vy*60*dt)); p.vy+=.28*60*dt; p.life-=dt*2.5; });
  particles=particles.filter(p=>p.life>0);
  for(const p of particles){ctx.globalAlpha=Math.min(1,p.life);ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=8;ctx.fillRect(p.x,p.y,p.size??(5+6*p.life),p.size??(5+6*p.life));} ctx.globalAlpha=1; ctx.shadowBlur=0;
}
function drawFloatingTexts(dt) {
  floatingTexts.forEach(p => { p.life-=dt; p.x=Math.max(60,Math.min(1860,p.x+p.vx*dt)); p.y=Math.max(48,Math.min(1032,p.y+p.vy*dt)); p.vy+=24*dt; });
  floatingTexts=floatingTexts.filter(p => p.life>0);
  ctx.save(); ctx.textAlign='center'; ctx.textBaseline='middle';
  for (const p of floatingTexts) {
    ctx.globalAlpha=Math.min(1,p.life/.2);
    ctx.font=`900 ${p.size}px Inter, sans-serif`;
    ctx.lineWidth=5; ctx.strokeStyle='#06101ddd'; ctx.strokeText(p.text,p.x,p.y);
    ctx.fillStyle=p.color; ctx.shadowColor=p.color; ctx.shadowBlur=12; ctx.fillText(p.text,p.x,p.y);
  }
  ctx.restore();
}
function drawFightBroadcast(t) {
  if (state !== 'fighting' || !fight) return;
  const secondsLeft = Math.max(0,5-(fight.elapsed%5));
  ctx.save();
  ctx.fillStyle='#06101ddd'; ctx.strokeStyle='#ffc85c88'; ctx.lineWidth=3;
  ctx.beginPath(); ctx.roundRect(835,285,250,78,14); ctx.fill(); ctx.stroke();
  ctx.fillStyle='#ffc85c'; ctx.font='900 25px Inter, sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(fight.finishPhase ? 'FINAL PUNCH!' : `ROUND ${fight.round}`,960,309);
  ctx.fillStyle='#ffffff'; ctx.font='800 13px Inter, sans-serif';
  const nextExchange = Math.max(0,fight.nextHit-fight.elapsed).toFixed(1);
  ctx.fillText(fight.finishPhase ? 'NO BELL UNTIL THE KO' : `${secondsLeft.toFixed(1)}s ROUND  ·  NEXT EXCHANGE ${nextExchange}s`,960,340);
  ctx.fillStyle='#06101ddd'; ctx.strokeStyle='#ffffff44'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.roundRect(700,375,520,72,13); ctx.fill(); ctx.stroke();
  const momentumSide = Math.abs(fight.momentum) < .14 ? null : fight.momentum > 0 ? 0 : 1;
  const momentumLabel = fight.momentumCalloutTime > 0 ? fight.momentumCallout : momentumSide === null ? 'EVEN EXCHANGE' : `${momentumSide === 0 ? 'CYAN' : 'CORAL'} PRESSING`;
  ctx.fillStyle = momentumSide === null ? '#dbe7ef' : momentumSide === 0 ? '#27e4f2' : '#ff8178';
  ctx.font='900 17px Inter, sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(momentumLabel,960,391);
  const meterX=765, meterY=407, meterHalf=195, meterHeight=11;
  ctx.fillStyle='#ffffff20'; ctx.fillRect(meterX,meterY,meterHalf*2,meterHeight);
  if (Math.abs(fight.momentum) > .015) {
    ctx.fillStyle=fight.momentum > 0 ? '#27e4f2' : '#ff675d';
    const extent=Math.abs(fight.momentum)*meterHalf;
    ctx.fillRect(fight.momentum > 0 ? 960-extent : 960,meterY,extent,meterHeight);
  }
  ctx.fillStyle='#27e4f2'; ctx.font='800 11px Inter, sans-serif'; ctx.textAlign='left'; ctx.fillText('CYAN',720,434);
  ctx.fillStyle='#ff8178'; ctx.textAlign='right'; ctx.fillText('CORAL',1200,434);
  ctx.fillStyle='#ffffffaa'; ctx.fillRect(959,404,2,17);
  ctx.textAlign='center';
  const calloutAlpha=Math.min(1,fight.calloutTime*2.4);
  if (fight.callout && calloutAlpha>0) {
    ctx.globalAlpha=calloutAlpha;
    ctx.font='900 58px "Barlow Condensed", Impact, sans-serif';
    ctx.lineWidth=9; ctx.strokeStyle='#06101ddd'; ctx.strokeText(fight.callout,960,460);
    ctx.fillStyle=fight.calloutColor??'#fff'; ctx.shadowColor=fight.calloutColor??'#fff'; ctx.shadowBlur=24;
    ctx.fillText(fight.callout,960,460);
  }
  ctx.restore();
}
function startCelebration(winner) {
  const colors = ['#ffc85c','#fff1ad','#27e4f2','#ff675d','#b96aff','#65ed9c'];
  celebration = {
    winner,
    elapsed:0,
    confetti:prefersReducedMotion ? [] : Array.from({length:76}, () => ({
      x:12+Math.random()*1896, y:Math.random()*120, vx:(Math.random()-.5)*1.4,
      vy:1.8+Math.random()*2.8, size:6+Math.random()*9, rotation:Math.random()*Math.PI,
      spin:(Math.random()-.5)*.18, color:colors[Math.floor(Math.random()*colors.length)]
    }))
  };
}
function updateCelebration(dt) {
  if (!celebration || state !== 'result') return;
  celebration.elapsed += dt;
  celebration.confetti.forEach(p => {
    p.x = Math.max(p.size,Math.min(1920-p.size,p.x+p.vx*60*dt));
    p.y += p.vy*60*dt; p.vy += .055*60*dt; p.rotation += p.spin*60*dt;
    if (p.y > 1070) { p.x=p.size+Math.random()*(1920-p.size*2); p.y=0; p.vy=1.8+Math.random()*2.8; }
  });
}
function drawCelebrationGlow(t) {
  if (!celebration || state !== 'result') return;
  const winner = fighters[celebration.winner];
  const pulse = prefersReducedMotion ? .9 : .86 + Math.sin(t*5)*.1;
  ctx.save();
  ctx.globalCompositeOperation='screen';
  const glow = ctx.createRadialGradient(winner.x,520,20,winner.x,520,360);
  glow.addColorStop(0,`rgba(255,220,112,${.22*pulse})`); glow.addColorStop(.5,'rgba(255,190,54,.08)'); glow.addColorStop(1,'rgba(255,190,54,0)');
  ctx.fillStyle=glow; ctx.fillRect(winner.x-370,160,740,720);
  ctx.translate(winner.x,525);
  ctx.strokeStyle='#ffe08a30'; ctx.lineWidth=18;
  for (let i=0; i<12; i++) { ctx.rotate(Math.PI/6); ctx.beginPath(); ctx.moveTo(0,-175); ctx.lineTo(0,-355); ctx.stroke(); }
  ctx.restore();
}
function drawCelebrationFront(t) {
  if (!celebration || state !== 'result') return;
  const winner = fighters[celebration.winner];
  ctx.save();
  ctx.globalAlpha=Math.min(1,celebration.elapsed*4);
  for (const p of celebration.confetti) {
    ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rotation); ctx.fillStyle=p.color; ctx.fillRect(-p.size/2,-p.size/3,p.size,p.size*.62); ctx.restore();
  }
  ctx.restore();
  const badgeY = 365 + (prefersReducedMotion ? 0 : Math.sin(t*4)*4);
  const badgeScale = 1 + (prefersReducedMotion ? 0 : Math.sin(t*4)*.025);
  ctx.save(); ctx.translate(winner.x,badgeY); ctx.scale(badgeScale,badgeScale);
  ctx.shadowColor='#ffc85c'; ctx.shadowBlur=24; ctx.fillStyle='#ffc85c'; ctx.beginPath(); ctx.roundRect(-230,-52,460,104,15); ctx.fill();
  ctx.shadowBlur=0; ctx.strokeStyle='#fff2b1'; ctx.lineWidth=4; ctx.stroke();
  ctx.fillStyle='#62420c'; ctx.font='900 18px Inter, sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('OFFICIAL CHAMPION',0,-29);
  ctx.fillStyle='#211606'; ctx.font='900 58px "Barlow Condensed", sans-serif'; ctx.fillText(winner.name.split(' ')[0].toUpperCase(),0,12);
  ctx.fillStyle='#07101def'; ctx.beginPath(); ctx.roundRect(-215,57,430,38,10); ctx.fill();
  ctx.strokeStyle='#ffffff77'; ctx.lineWidth=2; ctx.stroke();
  ctx.fillStyle=fight.correctPick ? '#a7ffd5' : '#ffb8ae'; ctx.font='900 15px Inter, sans-serif';
  ctx.fillText(fight.resultSummary,0,76);
  ctx.restore();
  const belt = art.belt;
  if (belt.complete && belt.naturalWidth) {
    const reveal = prefersReducedMotion ? 1 : Math.min(1, celebration.elapsed / .42);
    const beltWidth = 260;
    const beltHeight = beltWidth * belt.naturalHeight / belt.naturalWidth;
    ctx.save();
    ctx.globalAlpha = reveal;
    ctx.translate(winner.x, winner.y + 30 - (1-reveal)*65);
    ctx.rotate(prefersReducedMotion ? 0 : Math.sin(t*2)*.018);
    ctx.scale(.76 + reveal*.24, .76 + reveal*.24);
    ctx.shadowColor = '#ffc85c'; ctx.shadowBlur = 22;
    ctx.drawImage(belt, -beltWidth/2, -beltHeight/2, beltWidth, beltHeight);
    ctx.restore();
  }
  const image = winner.skin.image;
  const fighterHeight = image.naturalWidth ? 235*(image.naturalHeight/image.naturalWidth) : 235;
  ctx.save(); ctx.translate(winner.x,winner.y-fighterHeight/2-22+(prefersReducedMotion ? 0 : Math.sin(t*4)*2)); ctx.rotate(prefersReducedMotion ? 0 : Math.sin(t*3)*.025);
  ctx.fillStyle='#ffd15d'; ctx.strokeStyle='#fff1ad'; ctx.lineWidth=4; ctx.shadowColor='#ffc85c'; ctx.shadowBlur=16;
  ctx.beginPath(); ctx.moveTo(-55,4); ctx.lineTo(-48,-30); ctx.lineTo(-17,-8); ctx.lineTo(0,-38); ctx.lineTo(20,-8); ctx.lineTo(51,-30); ctx.lineTo(57,4); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle='#8c5b11'; ctx.fillRect(-57,4,114,13); ctx.restore();
}
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(.04,(now-lastFrame)/1000); lastFrame=now; updateFight(dt); updateCelebration(dt);
  ctx.clearRect(0,0,1920,1080);
  const shake = (state === 'fighting' || state === 'result') && fight ? fight.shake : 0;
  ctx.save();
  if (shake > .1) ctx.translate(Math.sin(now*.083)*shake,Math.cos(now*.071)*shake*.58);
  drawCover(art.arena);
  const vignette=ctx.createLinearGradient(0,0,0,1080); vignette.addColorStop(0,'#04101c88'); vignette.addColorStop(.26,'#0000'); vignette.addColorStop(.70,'#0000'); vignette.addColorStop(1,'#020508dd'); ctx.fillStyle=vignette; ctx.fillRect(0,0,1920,1080);
  drawCelebrationGlow(now/1000);
  if (fighters.length) { drawFighter(fighters[0],now/1000); drawFighter(fighters[1],now/1000); }
  drawParticles(state === 'paused' ? 0 : dt); drawFloatingTexts(state === 'paused' ? 0 : dt); drawFightBroadcast(now/1000); drawCelebrationFront(now/1000);
  ctx.restore();
  requestAnimationFrame(frame);
}

ui.generate.addEventListener('click',()=>{ unlockAudio(); generateFighters(); }); ui.fight.addEventListener('click',()=>startFight());
ui.leftPick.addEventListener('click',()=>choose(0)); ui.rightPick.addEventListener('click',()=>choose(1));
ui.minus.addEventListener('click',()=>changeWager(-1)); ui.plus.addEventListener('click',()=>changeWager(1));
ui.halfBet.addEventListener('click',()=>setWagerFraction(.5)); ui.maxBet.addEventListener('click',()=>setWagerFraction(1));
ui.nightRestart.addEventListener('click',restartFightNight);
ui.nightReview.addEventListener('click',()=>ui.nightSummary.close());
document.querySelector('.game-shell').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button.disabled || button === ui.leftPick || button === ui.rightPick || button === ui.fight) return;
  playSfx(button === ui.nightRestart ? 'confirm' : 'ui');
});
function setMuted(nextMuted) {
  muted = nextMuted;
  writeStored('blindside-muted', String(muted));
  Object.values(sounds).forEach(sound => { sound.muted = muted; });
  ui.mute.textContent = muted ? '×' : '♪';
  ui.mute.setAttribute('aria-label', muted ? 'Unmute audio' : 'Mute audio');
  ui.mute.setAttribute('aria-pressed', String(muted));
  if (muted) sounds.music.pause();
  else if (audioUnlocked) sounds.music.play().catch(() => {});
}
ui.mute.addEventListener('click',()=>setMuted(!muted));
function resumePausedFight() {
  if (state !== 'paused') return;
  if (ui.pauseModal.open) ui.pauseModal.close();
  state = 'fighting';
  if (!muted && audioUnlocked) sounds.music.play().catch(() => {});
  syncUI();
  ui.pause.focus();
}
function togglePause() {
  if (state === 'paused') { resumePausedFight(); return; }
  if (state !== 'fighting' || ui.howTo.open) return;
  const fighterName = fighters[chosen]?.name.split(' ')[0] ?? 'your corner';
  const roundLabel = fight.finishPhase ? 'FINAL PUNCH' : `ROUND ${fight.round}`;
  const stakeLabel = fight.wager > 0 ? `${money(fight.wager)} LOCKED ON ${fighterName}` : `FREE PICK · ${comebackStreak}/2 COMEBACK`;
  ui.pauseDetail.textContent = `${roundLabel} · ${stakeLabel}`;
  state = 'paused';
  sounds.music.pause();
  ui.pauseModal.showModal();
  syncUI();
  ui.pauseResume.focus();
}
ui.pause.addEventListener('click', togglePause);
ui.pauseResume.addEventListener('click', resumePausedFight);
ui.pauseModal.addEventListener('cancel', event => { event.preventDefault(); playSfx('pause'); resumePausedFight(); });
ui.howTo.addEventListener('cancel', () => playSfx('ui'));
ui.nightSummary.addEventListener('cancel', () => playSfx('ui'));
setMuted(muted);
renderMatchHistory();
window.addEventListener('pointerdown',unlockAudio,{once:true});
ui.howToClose.addEventListener('click', () => ui.howTo.close());
ui.howTo.addEventListener('close', () => ui.leftPick.focus());
window.addEventListener('keydown', (e) => {
  if (ui.howTo.open || ui.nightSummary.open) return;
  if (ui.pauseModal.open) {
    if (e.code === 'KeyP') { e.preventDefault(); playSfx('pause'); resumePausedFight(); }
    return;
  }
  if (['ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
  if (!e.repeat && ['ArrowLeft','ArrowRight','KeyH','KeyA'].includes(e.code)) playSfx('ui');
  if (e.code === 'Digit1') choose(0);
  if (e.code === 'Digit2') choose(1);
  if (e.code === 'ArrowLeft') changeWager(-1);
  if (e.code === 'ArrowRight') changeWager(1);
  if (e.code === 'KeyH') setWagerFraction(.5);
  if (e.code === 'KeyA') setWagerFraction(1);
  if (e.code === 'Space') startFight();
  if (e.code === 'KeyP') { playSfx('pause'); togglePause(); }
  if (e.code === 'KeyM') ui.mute.click();
});
if (!restorePendingMatch()) generateFighters({startup:true});
requestAnimationFrame(frame);
ui.howTo.showModal();
