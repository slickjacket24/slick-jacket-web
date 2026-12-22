import { STAGES } from './events.js';

const ARCHETYPES = [
  {
    id: 'dreamer',
    name: 'The Dreamer',
    desc: 'A bright imagination, a tender heart, and a thousand possible tomorrows.',
    trait: 'Imagination & wonder',
    portraitBg: 'linear-gradient(145deg, #f3dfc9, #d8e2d8)',
    stats: { joy: 55, love: 45, wealth: 25, wisdom: 40, vitality: 56 },
    flags: ['dreamer'],
  },
  {
    id: 'rebel',
    name: 'The Rebel',
    desc: 'Restless and wholehearted. You have never been very good at standing still.',
    trait: 'Courage & freedom',
    portraitBg: 'linear-gradient(145deg, #e9d5c5, #d5dce1)',
    stats: { joy: 50, love: 35, wealth: 35, wisdom: 35, vitality: 54 },
    flags: ['wild'],
  },
  {
    id: 'caretaker',
    name: 'The Caretaker',
    desc: 'You notice who needs a hand, and somehow find one more to give.',
    trait: 'Kindness & connection',
    portraitBg: 'linear-gradient(145deg, #dce8d9, #f1e3d4)',
    stats: { joy: 45, love: 60, wealth: 30, wisdom: 40, vitality: 58 },
    flags: ['bestfriend'],
  },
  {
    id: 'achiever',
    name: 'The Achiever',
    desc: 'Focused, capable, and ready to make something meaningful of your days.',
    trait: 'Drive & security',
    portraitBg: 'linear-gradient(145deg, #e7dfd3, #d8e2e4)',
    stats: { joy: 35, love: 35, wealth: 55, wisdom: 45, vitality: 52 },
    flags: ['saver'],
  },
];

const PROTOTYPES = [
  {
    id: 'coast', name: 'Coastal town', icon: '🌊',
    desc: 'Salt air, familiar faces, and a harbor that wakes before sunrise.',
    advantage: 'A close-knit community', bonus: { love: 8, joy: 4 }, bonusLabel: '+8 Love · +4 Joy',
    thread: 'homeCoast', tint: 'linear-gradient(145deg, #d7e8e2, #f0dfc9)', art: 'assets/origin-coast.webp',
  },
  {
    id: 'city', name: 'Crowded city', icon: '🏙️',
    desc: 'A busy block, a hundred different lives, and possibility around every corner.',
    advantage: 'A world of opportunity', bonus: { wisdom: 6, wealth: 6 }, bonusLabel: '+6 Wisdom · +6 Security',
    thread: 'homeCity', tint: 'linear-gradient(145deg, #d9dfe8, #f0dec9)', art: 'assets/origin-city-2.webp',
  },
  {
    id: 'rural', name: 'Rural home', icon: '🌾',
    desc: 'Open skies, familiar routines, and room to learn by doing.',
    advantage: 'Practical know-how and room to grow', bonus: { wisdom: 8, joy: 4 }, bonusLabel: '+8 Wisdom · +4 Joy',
    thread: 'homeRural', tint: 'linear-gradient(145deg, #e3e8d2, #f1dfc7)', art: 'assets/origin-rural.webp',
  },
  {
    id: 'wealthy', name: 'Wealthy household', icon: '🏡',
    desc: 'A secure start, doors already open, and the freedom to choose what matters.',
    advantage: 'A head start in security', bonus: { wealth: 10, love: 2 }, bonusLabel: '+10 Security · +2 Love',
    thread: 'homeWealthy', tint: 'linear-gradient(145deg, #e8dfd3, #d9e5dc)', art: 'assets/origin-wealthy-2.webp',
  },
];

const STAT_META = {
  joy: { label: 'Joy', color: '#d9a257' },
  love: { label: 'Love', color: '#d17d82' },
  wealth: { label: 'Security', color: '#6f9d7c' },
  wisdom: { label: 'Wisdom', color: '#8879b0' },
  vitality: { label: 'Vitality', color: '#679c95' },
};

const THREAD_META = {
  friendship: { label: 'An early friendship', mark: '♡' },
  regret: { label: 'A moment you carry', mark: '·' },
  creativity: { label: 'Making room for creativity', mark: '✳' },
  rebellion: { label: 'A rebellious streak', mark: '↗' },
  security: { label: 'Building a little security', mark: '⌂' },
  openness: { label: 'A night of saying yes', mark: '✧' },
  ambition: { label: 'A dream taking shape', mark: '✳' },
  steady: { label: 'Choosing a steady path', mark: '⌂' },
  commitment: { label: 'Building a life together', mark: '♡' },
  family: { label: 'Making room for family', mark: '♡' },
  guarded: { label: 'A feeling kept close', mark: '·' },
  investment: { label: 'Backing a shared dream', mark: '↗' },
  grief: { label: 'Making room for grief', mark: '·' },
  honesty: { label: 'Finding your voice', mark: '✧' },
  wanderlust: { label: 'A wider world', mark: '↗' },
  care: { label: 'Showing up for family', mark: '♡' },
  legacy: { label: 'Stories passed along', mark: '✧' },
  generosity: { label: 'Giving something back', mark: '♡' },
  community: { label: 'Finding community', mark: '♡' },
  homeCoast: { label: 'A town by the sea', mark: '≈' },
  homeCity: { label: 'A city full of possibility', mark: '⌂' },
  homeRural: { label: 'Roots close to home', mark: '✳' },
  homeWealthy: { label: 'A head start in security', mark: '⌂' },
};

const THREAD_BY_FLAG = {
  bestfriend: 'friendship',
  guilt: 'regret',
  artist: 'creativity',
  wild: 'rebellion',
  saver: 'security',
  romantic: 'openness',
  dreamer: 'ambition',
  corporate: 'steady',
  married: 'commitment',
  parent: 'family',
  workaholic: 'ambition',
  bottled: 'guarded',
  reconciled: 'honesty',
  openedUp: 'honesty',
  investor: 'investment',
};

const root = document.getElementById('game-container');
const muteButton = document.getElementById('mute');
const pauseButton = document.getElementById('pause');
const music = new Audio('assets/audio/life-reflection.mp3');
const fallbackChime = new Audio('assets/audio/choice-chime.mp3');
const SAVE_KEY = 'life-choices-save-v1';
music.loop = true;
music.preload = 'auto';
music.volume = Math.max(0, Math.min(1, 0.22));
fallbackChime.preload = 'auto';
fallbackChime.volume = Math.max(0, Math.min(1, 0.34));
let audioContext = null;
let muted = false;
let life = null;
let selectedPrototype = null;
let currentScreen = 'title';
let isPaused = false;
let choiceLocked = false;
let feedbackPending = false;

function unlockAudio() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!audioContext && AudioContextClass) {
    try {
      audioContext = new AudioContextClass();
    } catch {
      audioContext = null;
    }
  }
  if (audioContext?.state === 'suspended') audioContext.resume().catch(() => {});
  if (!muted && !isPaused && music.paused) music.play().catch(() => {});
}

document.addEventListener('pointerdown', unlockAudio, { once: true });
document.addEventListener('keydown', unlockAudio, { once: true });

function playSfx(kind = 'ui') {
  if (muted) return;
  unlockAudio();
  if (!audioContext) {
    if (kind === 'choice') {
      fallbackChime.currentTime = 0;
      fallbackChime.play().catch(() => {});
    }
    return;
  }
  const sound = {
    ui: { start: 620, end: 470, duration: 0.045, volume: 0.022, wave: 'sine' },
    start: { start: 520, end: 820, duration: 0.15, volume: 0.032, wave: 'triangle' },
    select: { start: 500, end: 740, duration: 0.12, volume: 0.035, wave: 'triangle' },
    choice: { start: 430, end: 670, duration: 0.16, volume: 0.04, wave: 'sine' },
    continue: { start: 520, end: 780, duration: 0.1, volume: 0.028, wave: 'triangle' },
    pause: { start: 420, end: 330, duration: 0.11, volume: 0.025, wave: 'sine' },
    resume: { start: 380, end: 560, duration: 0.12, volume: 0.028, wave: 'sine' },
  }[kind] || { start: 620, end: 470, duration: 0.045, volume: 0.022, wave: 'sine' };
  const now = audioContext.currentTime;
  const pitch = (Math.random() - 0.5) * 34;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = sound.wave;
  oscillator.frequency.setValueAtTime(Math.max(40, sound.start + pitch), now);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, sound.end + pitch), now + sound.duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(sound.volume, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + sound.duration + 0.01);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + sound.duration + 0.02);
}

muteButton.addEventListener('click', () => {
  muted = !muted;
  music.muted = muted;
  fallbackChime.muted = muted;
  muteButton.setAttribute('aria-pressed', String(muted));
  muteButton.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
  muteButton.querySelector('.sound-label').textContent = muted ? 'Sound off' : 'Sound on';
  muteButton.querySelector('.sound-icon').textContent = muted ? '♪' : '♫';
  if (!muted) playSfx('ui');
});

function clamp(value) {
  return Math.max(0, Math.min(100, value));
}

function logProgress(eventName, data) {
  try {
    window.ProgressLogger?.logProgress(eventName, data);
  } catch {
    // Progress analytics are optional and should never interrupt a life.
  }
}

function clearSavedRun() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Storage may be unavailable in a private or restricted browser context.
  }
}

function packEntry(entry) {
  if (!entry) return null;
  const stageIndex = STAGES.indexOf(entry.stage);
  return { stageIndex, eventIndex: entry.stage.events.indexOf(entry.event), age: entry.age };
}

function saveGame() {
  if (!life) return;
  try {
    const activeStage = STAGES[life.stageIndex];
    const payload = {
      version: 1,
      screen: currentScreen,
      life: {
        archetypeId: life.archetype.id,
        prototypeId: life.prototype.id,
        stats: life.stats,
        flags: [...life.flags],
        threads: [...life.threads],
        latestThreadId: life.latestThreadId,
        memories: life.memories,
        stageIndex: life.stageIndex,
        stageEntries: activeStage && life.stageEntries
          ? life.stageEntries.map((event) => activeStage.events.indexOf(event))
          : null,
        stageEventIndex: life.stageEventIndex,
        totalMoments: life.totalMoments,
        completed: life.completed,
        age: life.age,
        currentEntry: packEntry(life.currentEntry),
        lastEntry: packEntry(life.lastEntry),
        lastChoiceIndex: life.lastEntry && life.lastChoice
          ? life.lastEntry.event.choices.indexOf(life.lastChoice)
          : -1,
        lastDeltas: life.lastDeltas || {},
        reviewLogged: Boolean(life.reviewLogged),
      },
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // Saving is best-effort; a storage failure must never interrupt a story.
  }
}

function readSavedRun() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (saved?.version !== 1 || !['event', 'feedback', 'review'].includes(saved.screen)) return null;
    const source = saved.life;
    const archetype = ARCHETYPES.find((item) => item.id === source?.archetypeId);
    const prototype = PROTOTYPES.find((item) => item.id === source?.prototypeId);
    const expectedMoments = STAGES.reduce((sum, stage) => sum + stage.count, 0);
    if (!archetype || !prototype || !source || source.totalMoments !== expectedMoments) return null;
    if (!Number.isInteger(source.stageIndex) || source.stageIndex < 0 || source.stageIndex > STAGES.length) return null;
    if (!Number.isInteger(source.completed) || source.completed < 0 || source.completed > expectedMoments) return null;
    if (!Number.isInteger(source.stageEventIndex) || source.stageEventIndex < 0) return null;
    if (!source.stats || !Object.keys(STAT_META).every((key) => Number.isFinite(source.stats[key]))) return null;

    const unpackEntry = (packed) => {
      if (!packed) return null;
      const stage = STAGES[packed.stageIndex];
      const event = stage?.events[packed.eventIndex];
      if (!stage || !event || !Number.isFinite(packed.age)) return null;
      return { stage, event, age: packed.age };
    };
    const stage = STAGES[source.stageIndex];
    const stageEntries = source.stageEntries === null
      ? null
      : Array.isArray(source.stageEntries) && stage
        ? source.stageEntries.map((index) => Number.isInteger(index) ? stage.events[index] : null)
        : null;
    if (Array.isArray(source.stageEntries) && (!stageEntries || stageEntries.some((event) => !event))) return null;
    const currentEntry = unpackEntry(source.currentEntry);
    const lastEntry = unpackEntry(source.lastEntry);
    const lastChoice = lastEntry?.event.choices[source.lastChoiceIndex] || null;
    if (saved.screen === 'event' && (!currentEntry || !stageEntries?.length || currentEntry.stage !== stage || stageEntries[source.stageEventIndex] !== currentEntry.event)) return null;
    if (saved.screen === 'feedback' && (!lastEntry || !lastChoice || !stage || lastEntry.stage !== stage || stageEntries?.[source.stageEventIndex - 1] !== lastEntry.event)) return null;
    if (stageEntries && source.stageEventIndex > stageEntries.length) return null;
    if (!Array.isArray(source.memories) || source.memories.length !== source.completed) return null;
    if (saved.screen === 'review' && source.completed !== expectedMoments) return null;

    const memories = source.memories
      .filter((item) => item && Number.isFinite(item.age) && typeof item.event === 'string' && typeof item.choice === 'string')
      .map((item) => ({ age: item.age, stage: String(item.stage || ''), event: item.event, choice: item.choice, note: String(item.note || '') }));
    return {
      screen: saved.screen,
      life: {
        archetype,
        prototype,
        stats: Object.fromEntries(Object.keys(STAT_META).map((key) => [key, clamp(source.stats[key])])),
        flags: new Set(Array.isArray(source.flags) ? source.flags.filter((flag) => typeof flag === 'string') : []),
        threads: new Set(Array.isArray(source.threads) ? source.threads.filter((thread) => typeof thread === 'string') : []),
        latestThreadId: typeof source.latestThreadId === 'string' ? source.latestThreadId : null,
        memories,
        stageIndex: source.stageIndex,
        stageEntries,
        stageEventIndex: source.stageEventIndex,
        totalMoments: expectedMoments,
        completed: source.completed,
        age: Number.isFinite(source.age) ? source.age : 0,
        currentEntry,
        lastEntry,
        lastChoice,
        lastDeltas: source.lastDeltas && typeof source.lastDeltas === 'object' ? source.lastDeltas : {},
        reviewLogged: Boolean(source.reviewLogged),
      },
    };
  } catch {
    clearSavedRun();
    return null;
  }
}

function renderStats(stats, deltas = {}) {
  return Object.entries(STAT_META).map(([key, meta]) => {
    const value = Math.round(stats[key]);
    const delta = deltas[key] || 0;
    const deltaMarkup = delta
      ? `<span class="stat-delta ${delta > 0 ? 'is-up' : 'is-down'}">${delta > 0 ? '+' : ''}${delta}</span>`
      : '';
    return `<div class="stat-card">
      <div class="stat-label-row"><span class="stat-name">${meta.label}</span><span class="stat-value">${value}${deltaMarkup}</span></div>
      <div class="stat-bar" role="progressbar" aria-label="${meta.label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}">
        <div class="stat-bar-fill" style="width:${value}%;--stat-color:${meta.color}"></div>
      </div>
    </div>`;
  }).join('');
}

function renderChapterSteps(activeIndex) {
  return `<ol class="chapter-steps" aria-label="Life stages">${STAGES.map((stage, index) => {
    const state = index < activeIndex ? 'is-complete' : index === activeIndex ? 'is-active' : '';
    const current = index === activeIndex ? ' aria-current="step"' : '';
    return `<li class="chapter-step ${state}"${current}><span class="chapter-dot" aria-hidden="true">${index < activeIndex ? '✓' : index + 1}</span><span>${stage.name}</span></li>`;
  }).join('')}</ol>`;
}

function renderJourneyThreads() {
  const recentThreads = [...life.threads].slice(-4);
  const threadsMarkup = recentThreads.length
    ? recentThreads.map((id) => {
      const thread = THREAD_META[id];
      const isNew = life.latestThreadId === id ? ' is-new' : '';
      return `<span class="journey-thread${isNew}"><span class="journey-thread-mark" aria-hidden="true">${thread.mark}</span>${thread.label}</span>`;
    }).join('')
    : '<span class="journey-thread-empty">Your story is just beginning.</span>';
  return `<div class="journey-thread-row">
    <span class="journey-thread-heading">Story threads</span>
    <div class="journey-thread-list" aria-label="Themes from choices so far">${threadsMarkup}</div>
  </div>`;
}

function renderJourney() {
  const current = Math.min(life.completed + 1, life.totalMoments);
  const width = Math.round((life.completed / life.totalMoments) * 100);
  const stage = STAGES[life.stageIndex];
  return `<section class="journey-panel" aria-label="Life progress">
    <div class="journey-top">
      <div class="journey-caption">
        <span class="eyebrow">Your story</span>
        <span class="journey-count"><b>Moment ${current}</b> of ${life.totalMoments}</span>
        <div class="progress-track" role="progressbar" aria-label="Life story progress" aria-valuemin="0" aria-valuemax="${life.totalMoments}" aria-valuenow="${life.completed}">
          <div class="progress-fill" style="width:${width}%"></div>
        </div>
      </div>
      ${renderChapterSteps(life.stageIndex)}
    </div>
    ${renderJourneyThreads()}
    <span class="visually-hidden">Current life stage: ${stage.name}</span>
  </section>`;
}

function sampleEvents(pool, count) {
  const shuffled = [...pool];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled.slice(0, count);
}

function eventAvailable(event) {
  return (!event.prototype || event.prototype === life.prototype.id)
    && (!event.req || life.flags.has(event.req))
    && (!event.not || !life.flags.has(event.not));
}

function nextEntry() {
  while (life.stageIndex < STAGES.length) {
    const stage = STAGES[life.stageIndex];
    if (!life.stageEntries) {
      const available = stage.events.filter(eventAvailable);
      const priority = [];
      const addPriorityEvents = (pool, randomize = true) => {
        const spaces = Math.max(0, stage.count - priority.length);
        const candidates = pool.filter((event) => !priority.includes(event));
        priority.push(...(randomize ? sampleEvents(candidates, spaces) : candidates.slice(0, spaces)));
      };
      const homeMoment = available.find((event) => event.prototype === life.prototype.id);
      if (homeMoment) priority.push(homeMoment);
      const flagOrder = new Map([...life.flags].map((flag, index) => [flag, index]));
      const followUps = available.filter((event) => event.req).sort((first, second) => (flagOrder.get(second.req) ?? -1) - (flagOrder.get(first.req) ?? -1));
      addPriorityEvents(followUps, false);
      addPriorityEvents(available.filter((event) => event.anchor));
      const remaining = Math.max(0, stage.count - priority.length);
      const regularEvents = available.filter((event) => !priority.includes(event) && !event.prototype && !event.anchor && !event.req);
      const filler = sampleEvents(regularEvents, Math.min(remaining, regularEvents.length));
      const fallback = available.filter((event) => !priority.includes(event) && !filler.includes(event));
      life.stageEntries = [...priority, ...filler, ...sampleEvents(fallback, Math.max(0, stage.count - priority.length - filler.length))];
      life.stageEventIndex = 0;
    }
    if (life.stageEventIndex < life.stageEntries.length) {
      const momentInStage = life.stageEventIndex + 1;
      const ageFraction = momentInStage / (life.stageEntries.length + 1);
      const age = Math.round(stage.ages[0] + (stage.ages[1] - stage.ages[0]) * ageFraction);
      return { stage, event: life.stageEntries[life.stageEventIndex], age };
    }
    life.stageIndex++;
    life.stageEntries = null;
    life.stageEventIndex = 0;
  }
  return null;
}

function showPrototypeSelection() {
  removePauseOverlay();
  isPaused = false;
  feedbackPending = false;
  life = null;
  selectedPrototype = null;
  choiceLocked = false;
  currentScreen = 'home';
  clearSavedRun();
  updatePauseButton();
  if (!muted && music.paused) music.play().catch(() => {});
  root.innerHTML = `<section class="screen-enter" aria-labelledby="welcome-title">
    <div class="intro">
      <span class="eyebrow">First, the place you call home</span>
      <h1 id="welcome-title">Where does your story begin?</h1>
      <p class="intro-copy">Your beginnings shape your starting strengths—and the moments that find you along the way.</p>
      <span class="intro-note"><span aria-hidden="true">✳</span> Your vitality and choices help shape your lifespan</span>
    </div>
    <div class="origin-grid" aria-label="Choose your character's starting home">${PROTOTYPES.map((prototype) => `
      <button class="origin-card" type="button" data-prototype="${prototype.id}" aria-label="Choose ${prototype.name}. Starting advantage: ${prototype.advantage}, ${prototype.bonusLabel}">
        <span class="origin-art" style="--origin-tint:${prototype.tint}">
          <img class="origin-art-image" src="${prototype.art}" alt="" aria-hidden="true" decoding="async" />
          <span class="origin-index">A PLACE TO BEGIN</span>
          <span class="origin-icon" aria-hidden="true">${prototype.icon}</span>
        </span>
        <span class="origin-copy">
          <span class="origin-name">${prototype.name}</span>
          <span class="origin-description">${prototype.desc}</span>
          <span class="origin-advantage"><span>Starting advantage</span><b>${prototype.advantage}</b><em>${prototype.bonusLabel}</em></span>
          <span class="origin-action">Begin here <span aria-hidden="true">→</span></span>
        </span>
      </button>`).join('')}</div>
  </section>`;

  root.querySelectorAll('[data-prototype]').forEach((button) => {
    button.addEventListener('click', () => {
      selectedPrototype = PROTOTYPES.find((item) => item.id === button.dataset.prototype);
      if (!selectedPrototype) return;
      playSfx('select');
      showArchetypeSelection();
    });
  });
}

function showArchetypeSelection() {
  if (!selectedPrototype) {
    showPrototypeSelection();
    return;
  }
  currentScreen = 'archetype';
  updatePauseButton();
  root.innerHTML = `<section class="screen-enter" aria-labelledby="welcome-title">
    <div class="intro">
      <span class="eyebrow">Now, choose who grows up there</span>
      <h1 id="welcome-title">Who will you become?</h1>
      <p class="intro-copy">Pick a starting spirit. The rest of this life will be yours to shape.</p>
      <div class="selected-origin-banner">
        <span class="selected-origin-icon" style="--origin-image:url('${selectedPrototype.art}')" aria-hidden="true">${selectedPrototype.icon}</span>
        <span class="selected-origin-copy"><b>${selectedPrototype.name}</b><span>${selectedPrototype.advantage} · ${selectedPrototype.bonusLabel}</span></span>
        <button class="origin-back" type="button">Change home</button>
      </div>
    </div>
    <div class="prototype-grid" aria-label="Choose your character archetype">${ARCHETYPES.map((archetype) => `
      <button class="prototype-card" type="button" data-archetype="${archetype.id}" aria-label="Begin a life as ${archetype.name.replace('The ', '')} from ${selectedPrototype.name}">
        <span class="portrait-frame" style="--portrait-bg:${archetype.portraitBg}">
          <img src="assets/${archetype.id}.webp" alt="Watercolor portrait of ${archetype.name.replace('The ', 'the ')}" ${archetype.id === 'dreamer' ? 'fetchpriority="high"' : 'loading="lazy"'} />
        </span>
        <span class="prototype-copy">
          <span class="prototype-name">${archetype.name}</span>
          <span class="prototype-description">${archetype.desc}</span>
          <span class="prototype-edge"><span class="prototype-trait">${archetype.trait}</span><span class="prototype-arrow" aria-hidden="true">↗</span></span>
        </span>
      </button>`).join('')}</div>
  </section>`;

  root.querySelector('.origin-back').addEventListener('click', () => {
    playSfx('ui');
    showPrototypeSelection();
  });
  root.querySelectorAll('[data-archetype]').forEach((button) => {
    button.addEventListener('click', () => {
      const archetype = ARCHETYPES.find((item) => item.id === button.dataset.archetype);
      if (archetype) startLife(archetype);
    });
  });
}

function startLife(archetype) {
  isPaused = false;
  feedbackPending = false;
  choiceLocked = false;
  removePauseOverlay();
  if (!selectedPrototype) {
    showPrototypeSelection();
    return;
  }
  playSfx('start');
  const totalMoments = STAGES.reduce((sum, stage) => sum + stage.count, 0);
  const startingStats = { ...archetype.stats };
  Object.entries(selectedPrototype.bonus).forEach(([key, bonus]) => {
    startingStats[key] = clamp(startingStats[key] + bonus);
  });
  const startingFlags = new Set(archetype.flags);
  life = {
    archetype,
    prototype: selectedPrototype,
    stats: startingStats,
    flags: startingFlags,
    threads: new Set([
      ...[...startingFlags].map((flag) => THREAD_BY_FLAG[flag]).filter((thread) => THREAD_META[thread]),
      selectedPrototype.thread,
    ]),
    latestThreadId: null,
    memories: [],
    stageIndex: 0,
    stageEntries: null,
    stageEventIndex: 0,
    totalMoments,
    completed: 0,
    age: 0,
    currentEntry: null,
    lastEntry: null,
    lastChoice: null,
    lastDeltas: {},
    reviewLogged: false,
  };
  choiceLocked = false;
  logProgress('life_start', { archetype: archetype.id, prototype: selectedPrototype.id });
  showEvent();
}

function showEvent() {
  const entry = life.currentEntry || nextEntry();
  if (!entry) {
    showReview();
    return;
  }
  life.age = entry.age;
  life.latestThreadId = null;
  life.currentEntry = entry;
  currentScreen = 'event';
  choiceLocked = false;
  updatePauseButton();
  saveGame();
  const archetype = life.archetype;
  const choiceList = entry.event.choices.map((choice, index) => `
    <button class="choice-button" type="button" data-choice="${index}">
      <span class="choice-number" aria-hidden="true">${String.fromCharCode(65 + index)}</span>
      <span class="choice-text">${choice.t}</span>
      <span class="choice-arrow" aria-hidden="true">›</span>
    </button>`).join('');

  root.innerHTML = `<section class="life-screen screen-enter" aria-label="Life event">
    ${renderJourney()}
    <div class="story-layout">
      <aside class="character-card" aria-label="${archetype.name}, age ${entry.age}">
        <div class="character-portrait" style="--portrait-bg:${archetype.portraitBg}">
          <span class="age-badge">Age ${entry.age}</span>
          <img src="assets/${archetype.id}.webp" alt="${archetype.name}" />
        </div>
        <div class="character-info">
          <p class="character-role">${archetype.trait}</p>
          <h2 class="character-name">${archetype.name}</h2>
          <p class="character-description">${archetype.desc}</p>
          <p class="character-origin"><span aria-hidden="true">${life.prototype.icon}</span> ${life.prototype.name} · ${life.prototype.advantage}</p>
        </div>
        <div class="stat-grid" aria-label="Your life, so far">${renderStats(life.stats)}</div>
      </aside>
      <article class="event-card">
        <div class="event-meta">
          <span class="stage-chip"><span class="stage-chip-mark" aria-hidden="true">✳</span>${entry.stage.name}</span>
          <span class="event-context">A moment that may stay with you</span>
        </div>
        <h1 class="event-title">${entry.event.text}</h1>
        <p class="event-narrative">There is more than one way through a life. Choose the response that feels most like you in this moment.</p>
        <div class="choice-heading"><b>What do you do?</b><span>Click or press 1–3</span></div>
        <div class="choice-list">${choiceList}</div>
        <p class="choice-reminder">There are no perfect answers—only the life you make.</p>
      </article>
    </div>
  </section>`;

  root.querySelectorAll('[data-choice]').forEach((button) => {
    button.addEventListener('click', () => {
      if (choiceLocked || isPaused) return;
      const choice = entry.event.choices[Number(button.dataset.choice)];
      if (choice) {
        choiceLocked = true;
        root.querySelectorAll('.choice-button').forEach((item) => { item.disabled = true; });
        choose(entry, choice);
      }
    });
  });
}

function choiceReflection(choice) {
  const [key, amount] = Object.entries(choice.fx).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
  const reflections = {
    joy: amount > 0 ? 'You made a little more room for joy.' : 'You carried a little more weight for a while.',
    love: amount > 0 ? 'You found another way to be there for someone.' : 'You gave yourself some distance to grow.',
    wealth: amount > 0 ? 'You built a little more security for the road ahead.' : 'You spent some security on what mattered to you.',
    wisdom: amount > 0 ? 'You left this moment with a little more perspective.' : 'Some questions are allowed to stay open.',
    vitality: amount > 0 ? 'You made room for rest and renewed energy.' : 'You spent some of your energy on this moment.',
  };
  return reflections[key] || 'This moment became part of your story.';
}

function choose(entry, choice) {
  playSfx('choice');
  const deltas = {};
  Object.entries(choice.fx).forEach(([key, delta]) => {
    const before = life.stats[key];
    life.stats[key] = clamp(before + delta);
    deltas[key] = life.stats[key] - before;
  });
  if (choice.flag) {
    life.flags.add(choice.flag);
    addLifeThread(THREAD_BY_FLAG[choice.flag]);
  }
  if (choice.thread) addLifeThread(choice.thread);
  life.memories.push({ age: life.age, stage: entry.stage.name, event: entry.event.text, choice: choice.t, note: choice.mem || '' });
  life.stageEventIndex++;
  life.completed++;
  life.currentEntry = null;
  life.lastChoice = choice;
  life.lastEntry = entry;
  life.lastDeltas = deltas;
  currentScreen = 'feedback';
  logProgress('life_choice', { stage: entry.stage.name, age: life.age, choice: choice.t });
  saveGame();
  const heavyImpact = Object.values(deltas).some((delta) => Math.abs(delta) >= 9);
  if (heavyImpact) {
    feedbackPending = true;
    updatePauseButton();
    root.querySelector('.event-card')?.classList.add('choice-hit-stop');
    window.setTimeout(() => {
      feedbackPending = false;
      if (!isPaused && currentScreen === 'feedback') showFeedback();
    }, 85);
  } else {
    showFeedback();
  }
}

function showFeedback() {
  const { lastChoice: choice, lastEntry: entry, lastDeltas: deltas } = life;
  if (!choice || !entry) {
    showEvent();
    return;
  }
  currentScreen = 'feedback';
  updatePauseButton();
  saveGame();
  const nextLabel = life.completed >= life.totalMoments ? 'Read your life review' : 'Continue your story';
  const deltasMarkup = Object.entries(deltas).map(([key, delta]) => {
    if (!delta || !STAT_META[key]) return '';
    return `<span class="delta-chip ${delta < 0 ? 'is-negative' : ''}">${delta > 0 ? '+' : ''}${delta} ${STAT_META[key].label}</span>`;
  }).filter(Boolean).join('');
  const heavyImpact = Object.values(deltas).some((delta) => Math.abs(delta) >= 9);
  const particleOffsets = [[-27, -11], [-20, -27], [0, -33], [21, -25], [29, -7], [19, 15], [-19, 16]];
  const particleMarkup = particleOffsets.map(([x, y]) => `<i style="--particle-x:${x}px;--particle-y:${y}px"></i>`).join('');
  root.innerHTML = `<section class="impact-screen screen-enter${heavyImpact ? ' impact-heavy' : ''}" aria-label="Choice reflection">
    <div class="impact-card">
      ${renderJourney()}
      <span class="eyebrow">A moment becomes a memory</span>
      <div class="impact-mood-wrap">
        <div class="impact-mood" role="img" aria-label="Your mood: ${choice.mood}">${choice.mood}</div>
        <span class="impact-particles" aria-hidden="true">${particleMarkup}</span>
      </div>
      <h1 class="impact-title">You chose to…</h1>
      <p class="impact-quote">“${choice.t}”</p>
      <p class="impact-description">${choiceReflection(choice)}</p>
      <div class="impact-deltas" aria-label="Changes to your life">${deltasMarkup}</div>
      <div class="impact-stats stat-grid" aria-label="Your updated qualities">${renderStats(life.stats, deltas)}</div>
      <button class="continue-button" type="button"><span>${nextLabel}</span><span class="continue-arrow" aria-hidden="true">→</span></button>
    </div>
  </section>`;
  root.querySelector('.continue-button').addEventListener('click', () => {
    if (isPaused) return;
    playSfx('continue');
    showEvent();
  });
}

function lifeTitle(stats) {
  const highest = Object.entries(stats).sort((a, b) => b[1] - a[1])[0][0];
  const titles = {
    joy: 'A life that made room for joy',
    love: 'A life woven with love',
    wealth: 'A life built on steady ground',
    wisdom: 'A life of becoming',
    vitality: 'A life lived with presence',
  };
  return titles[highest];
}

function statReflection(stats) {
  if (stats.love >= 65 && stats.joy >= 50) {
    return 'Small kindnesses and shared laughter helped you find your way back to people.';
  }
  if (stats.vitality >= 70) {
    return 'You learned to make room for rest and be present for what mattered.';
  }
  if (stats.wisdom >= 65) {
    return 'You let experience change you, carrying its lessons into the years ahead.';
  }
  if (stats.joy >= 65) {
    return 'You made room for delight, even when life was complicated.';
  }
  if (stats.wealth >= 65) {
    return 'You worked to make life steady, and learned what that security was for.';
  }
  return 'It was an imperfect, particular life, shaped by tenderness, hard days, and choices that felt true at the time.';
}

function lifeReflection(stats) {
  const arcByFlag = {
    bestfriend: { group: 'connection', text: 'An early act of welcome grew into a friendship you carried with you.' },
    artist: { group: 'connection', text: 'You and an old friend made music simply for the joy of making it.' },
    guilt: { group: 'accountability', text: 'You carried the memory of a moment when you wished you had done better.' },
    reconciled: { group: 'accountability', text: 'Later, you chose to make a sincere apology without asking for anything back.' },
    wild: { group: 'independence', text: 'A restless streak kept pulling you toward a life you chose for yourself.' },
    saver: { group: 'security', text: 'Small, careful choices gave you a little security to build on.' },
    romantic: { group: 'relationship', text: 'One brave yes at a school dance opened you to unexpected connection.' },
    married: { group: 'relationship', text: 'You chose to build a life with someone and let that commitment shape your days.' },
    parent: { group: 'family', text: 'You made room for another generation and passed part of your story forward.' },
    dreamer: { group: 'ambition', text: 'You kept a place for an idea of your own, even when the path was uncertain.' },
    corporate: { group: 'work', text: 'You chose a steady path and worked to build dependable ground.' },
    workaholic: { group: 'work', text: 'Ambition helped build security, but it also asked something of your time.' },
    investor: { group: 'community', text: 'You trusted someone else’s small idea enough to help it take root.' },
    bottled: { group: 'healing', text: 'You tried to keep grief private, and it remained part of your story.' },
    openedUp: { group: 'healing', text: 'When old feelings returned, you let someone you trusted share the weight.' },
  };
  const arcs = new Map();
  for (const flag of life.flags) {
    const arc = arcByFlag[flag];
    if (!arc) continue;
    arcs.delete(arc.group);
    arcs.set(arc.group, arc.text);
  }
  return [...[...arcs.values()].slice(-2), statReflection(stats)].join(' ');
}

function renderThreads() {
  const labels = [...life.threads].map((id) => THREAD_META[id]).filter(Boolean);
  if (!labels.length) return '<span class="path-thread">A path all your own</span>';
  return labels.map((thread) => `<span class="path-thread"><span aria-hidden="true">${thread.mark}</span> ${thread.label}</span>`).join('');
}

function addLifeThread(id) {
  if (!id || !THREAD_META[id] || life.threads.has(id)) return;
  life.threads.add(id);
  life.latestThreadId = id;
}

function renderMemories() {
  return life.memories.map((moment) => `
    <li class="memory-item">
      <span class="memory-age">AGE ${moment.age}</span>
      <span><span class="memory-event">${moment.event}</span><span class="memory-choice">${moment.choice}</span>${moment.note ? `<span class="memory-note">${moment.note}</span>` : ''}</span>
    </li>`).join('');
}

function showReview() {
  const stats = life.stats;
  const vitalityAge = Math.max(76, Math.min(92, Math.round(82 + (stats.vitality - 55) * 0.35)));
  const livedTo = Math.max(life.age + 3, vitalityAge);
  currentScreen = 'review';
  updatePauseButton();
  if (!life.reviewLogged) {
    logProgress('life_end', { archetype: life.archetype.id, choices: life.completed, livedTo, vitality: stats.vitality });
    life.reviewLogged = true;
  }
  saveGame();
  root.innerHTML = `<section class="review-screen screen-enter" aria-label="Life review">
    <article class="review-card">
      <div class="review-banner" style="--origin-image:url('${life.prototype.art}')">
        <div class="review-portrait" style="--portrait-bg:${life.archetype.portraitBg}"><img src="assets/${life.archetype.id}.webp" alt="${life.archetype.name}" /></div>
        <div class="review-banner-copy">
          <span class="eyebrow">Your life, remembered</span>
          <h1 class="review-heading">${lifeTitle(stats)}</h1>
          <p class="review-subtitle">${life.prototype.icon} ${life.prototype.name} · ${life.archetype.name} · lived to ${livedTo} · ${life.completed} moments that made you</p>
        </div>
      </div>
      <div class="review-content">
        <p class="review-reflection"><span class="quote-mark" aria-hidden="true">“</span><span>${lifeReflection(stats)}</span></p>
        <div class="review-stat-grid stat-grid" aria-label="Your qualities at the end of your life">${renderStats(stats)}</div>
        <h2 class="review-section-title">Threads through your life</h2>
        <div class="path-threads">${renderThreads()}</div>
        <h2 class="review-section-title">The moments you chose</h2>
        <ol class="memory-list">${renderMemories()}</ol>
        <div class="review-bottom">
          <span class="review-note">Your vitality helped shape your years. No perfect ending—just yours.</span>
          <div class="review-actions">
            <button class="restart-button" type="button">Replay this life</button>
            <button class="replay-button" type="button"><span>Choose another beginning</span><span aria-hidden="true">↗</span></button>
          </div>
        </div>
      </div>
    </article>
  </section>`;
  root.querySelector('.restart-button').addEventListener('click', restartCurrentLife);
  root.querySelector('.replay-button').addEventListener('click', () => {
    playSfx('start');
    showPrototypeSelection();
  });
}

function restartCurrentLife() {
  if (!life) {
    showTitleScreen();
    return;
  }
  const archetype = life.archetype;
  selectedPrototype = life.prototype;
  startLife(archetype);
}

function updatePauseButton() {
  const canPause = Boolean(life) && ['event', 'feedback'].includes(currentScreen) && !feedbackPending;
  pauseButton.hidden = !canPause;
  pauseButton.textContent = isPaused ? 'Resume' : 'Pause';
  pauseButton.setAttribute('aria-label', isPaused ? 'Resume your life story' : 'Pause your life story');
  pauseButton.setAttribute('aria-pressed', String(isPaused));
}

function removePauseOverlay() {
  root.querySelector('.pause-layer')?.remove();
}

function showTitleScreen() {
  life = null;
  selectedPrototype = null;
  currentScreen = 'title';
  isPaused = false;
  feedbackPending = false;
  updatePauseButton();
  const hasResume = Boolean(readSavedRun());
  if (!hasResume) clearSavedRun();
  root.innerHTML = `<section class="title-screen screen-enter" aria-labelledby="title-heading">
    <div class="title-card">
      <span class="title-spark" aria-hidden="true">✳</span>
      <span class="eyebrow">A life in your hands</span>
      <h1 id="title-heading">Life Choices</h1>
      <p class="title-copy">Where you begin. How you respond. The life you leave behind.</p>
      <div class="title-controls" aria-label="How to play">
        <span><b>Choose</b> with mouse, touch, or keys 1–3</span>
        <span><b>Pause</b> anytime with Esc</span>
      </div>
      <div class="title-actions">
        ${hasResume ? '<button class="title-button title-resume" type="button">Resume your story <span aria-hidden="true">↗</span></button>' : ''}
        <button class="title-button title-start" type="button">${hasResume ? 'Begin a new life' : 'Begin your story'} <span aria-hidden="true">→</span></button>
      </div>
      <p class="title-save-note">Your progress saves on this device after every choice.</p>
    </div>
  </section>`;
  root.querySelector('.title-start').addEventListener('click', () => {
    playSfx('start');
    showPrototypeSelection();
  });
  root.querySelector('.title-resume')?.addEventListener('click', resumeSavedRun);
}

function resumeSavedRun() {
  const saved = readSavedRun();
  if (!saved) {
    clearSavedRun();
    showTitleScreen();
    return;
  }
  removePauseOverlay();
  life = saved.life;
  selectedPrototype = life.prototype;
  currentScreen = saved.screen;
  isPaused = false;
  choiceLocked = false;
  feedbackPending = false;
  playSfx('resume');
  if (currentScreen === 'event') showEvent();
  else if (currentScreen === 'feedback') showFeedback();
  else showReview();
}

function resumeGame() {
  if (!isPaused) return;
  isPaused = false;
  removePauseOverlay();
  updatePauseButton();
  if (!muted) music.play().catch(() => {});
  playSfx('resume');
  saveGame();
  pauseButton.focus();
}

function pauseGame() {
  if (!life || !['event', 'feedback'].includes(currentScreen) || isPaused || feedbackPending) return;
  isPaused = true;
  music.pause();
  playSfx('pause');
  const layer = document.createElement('div');
  layer.className = 'pause-layer';
  layer.innerHTML = `<section class="pause-card" role="dialog" aria-modal="true" aria-labelledby="pause-heading">
    <span class="eyebrow">Take your time</span>
    <h2 id="pause-heading">Your story is paused</h2>
    <p>Progress saves after every choice. You can return to this moment whenever you’re ready.</p>
    <button class="pause-resume" type="button">Resume story <span aria-hidden="true">→</span></button>
    <button class="pause-restart" type="button">Restart this life</button>
    <button class="pause-new-life" type="button">Choose a different beginning</button>
    <span class="pause-hint">Press Esc to resume</span>
  </section>`;
  root.append(layer);
  updatePauseButton();
  saveGame();
  layer.querySelector('.pause-resume').addEventListener('click', resumeGame);
  layer.querySelector('.pause-restart').addEventListener('click', restartCurrentLife);
  layer.querySelector('.pause-new-life').addEventListener('click', () => {
    playSfx('start');
    showPrototypeSelection();
  });
  layer.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const focusable = [...layer.querySelectorAll('button:not([disabled])')];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  layer.addEventListener('click', (event) => {
    if (event.target === layer) resumeGame();
  });
  layer.querySelector('.pause-resume').focus();
}

function togglePause() {
  if (isPaused) resumeGame();
  else pauseGame();
}

pauseButton.addEventListener('click', togglePause);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && life && currentScreen !== 'review') {
    event.preventDefault();
    togglePause();
    return;
  }
  if (isPaused) return;
  if (currentScreen === 'event' && /^[1-3]$/.test(event.key)) {
    const choiceButton = root.querySelectorAll('.choice-button')[Number(event.key) - 1];
    if (choiceButton) {
      event.preventDefault();
      choiceButton.click();
    }
  }
});

showTitleScreen();
