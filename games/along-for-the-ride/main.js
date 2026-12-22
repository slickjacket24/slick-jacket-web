const container = document.getElementById('game-container');
const canvas = document.createElement('canvas');
canvas.tabIndex = 0;
canvas.setAttribute('role', 'application');
canvas.setAttribute('aria-label', 'Along for the Ride. Hold GO to move, BRAKE to stop in a glowing station zone, and tap through passenger stories.');
container.appendChild(canvas);
const ctx = canvas.getContext('2d');
canvas.style.touchAction = 'none';

function loadImage(src) {
  const image = new Image();
  image.src = src;
  return image;
}

const images = {
  bg: loadImage('assets/bg-dream.webp'),
  train: loadImage('assets/train.webp'),
};

const music = new Audio('assets/audio/dream-music.mp3');
music.loop = true;
music.volume = Math.max(0, Math.min(1, 0.3));
const whistle = new Audio('assets/audio/whistle.mp3');
const chime = new Audio('assets/audio/gentle-star-chime.mp3');
chime.volume = Math.max(0, Math.min(1, 0.22));
let muted = false;
let webAudioContext = null;
const soundPatterns = {
  ui: { start: 650, end: 520, duration: 0.055, volume: 0.025, type: 'sine' },
  start: { start: 430, end: 680, duration: 0.14, volume: 0.035, type: 'triangle' },
  go: { start: 320, end: 440, duration: 0.075, volume: 0.023, type: 'triangle' },
  brake: { start: 390, end: 240, duration: 0.085, volume: 0.025, type: 'sine' },
  pause: { start: 520, end: 350, duration: 0.11, volume: 0.03, type: 'sine' },
  resume: { start: 360, end: 560, duration: 0.11, volume: 0.03, type: 'sine' },
  choose: { start: 580, end: 790, duration: 0.12, volume: 0.03, type: 'triangle' },
  page: { start: 480, end: 560, duration: 0.07, volume: 0.02, type: 'sine' },
  pickup: { start: 760, end: 1040, duration: 0.14, volume: 0.038, type: 'sine' },
  arrival: { start: 350, end: 620, duration: 0.22, volume: 0.04, type: 'triangle' },
  board: { start: 440, end: 720, duration: 0.2, volume: 0.04, type: 'triangle' },
  sparkle: { start: 640, end: 900, duration: 0.13, volume: 0.026, type: 'sine' },
  story: { start: 500, end: 740, duration: 0.24, volume: 0.04, type: 'triangle' },
  complete: { start: 520, end: 1040, duration: 0.42, volume: 0.045, type: 'sine' },
};

function playWebSfx(kind) {
  if (muted) return;
  const AudioContextClass = window.AudioContext;
  if (!AudioContextClass) return;
  try {
    if (!webAudioContext) webAudioContext = new AudioContextClass();
    if (webAudioContext.state === 'suspended') webAudioContext.resume().catch(() => {});
    const pattern = soundPatterns[kind] || soundPatterns.ui;
    const now = webAudioContext.currentTime;
    const pitch = 0.97 + Math.random() * 0.06;
    const oscillator = webAudioContext.createOscillator();
    const envelope = webAudioContext.createGain();
    oscillator.type = pattern.type;
    oscillator.frequency.setValueAtTime(pattern.start * pitch, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, pattern.end * pitch), now + pattern.duration);
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.linearRampToValueAtTime(pattern.volume, now + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + pattern.duration);
    oscillator.connect(envelope);
    envelope.connect(webAudioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + pattern.duration + 0.015);
  } catch (error) {
    // Audio is optional; gameplay remains available if Web Audio is unavailable.
  }
}

const PROGRESS_KEY = 'along-for-the-ride-progress-v1';
function readCareer() {
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
    const safeCount = (value) => Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
    return {
      completedJourneys: safeCount(saved.completedJourneys),
      lifetimeStars: safeCount(saved.lifetimeStars),
      bestScore: safeCount(saved.bestScore),
    };
  } catch (error) {
    return { completedJourneys: 0, lifetimeStars: 0, bestScore: 0 };
  }
}
const career = readCareer();
function saveCareer() {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(career));
  } catch (error) {
    // Storage may be unavailable in private or embedded browsing contexts.
  }
}

function playSfx(audio) {
  if (muted) return;
  audio.currentTime = 0;
  audio.play().catch(() => {});
}

const passengers = [
  {
    name: 'Otis the Snail', stop: 'Mushroom Hollow', img: 'p-snail',
    arrival: { line: 'The lantern-mushrooms blink awake to welcome the train.', flourish: 'mushrooms', hue: 286 },
    sendoff: 'Otis unfolds his map by the window, already tracing the blue hills.',
    starReaction: 'A tiny moon for Basil!',
    lines: [
      '“What a lovely train,” said Otis. “I have been looking forward to this ride for a very long time.”',
      'He was on his way to visit his cousin, Basil, who lived beyond the blue hills.',
      '“We write letters,” Otis explained. “One page takes me about a month. Basil is a very patient reader.”',
      'In his little bag he had packed a map, a napkin, and one perfect button to give as a present.',
      '“Basil collects buttons,” he said. “He says every one looks like a tiny moon.”',
      'The train rocked gently. Otis watched the hills roll by and told you about their last picnic.',
      'They had eaten lettuce sandwiches in the rain and laughed until the raindrops looked like stars.',
      '“I think he will like the button,” Otis sighed happily. “And the story of how we got here.”',
    ],
    choice: {
      afterLine: 2, prompt: 'What would you like to say to Otis?', options: [
        { label: 'Ask what Basil writes about', response: 'Otis’s feelers perk up. “Basil writes about buttons, gardens, and clouds shaped like soup.”', reaction: '✉' },
        { label: 'Tell him Basil will love it', response: 'Otis blushes rosy pink and curls both feelers into a happy little heart.', reaction: '♡' },
      ],
    },
  },
  {
    name: 'Luna the Moon', stop: 'The Upside-Down Pond', img: 'p-moon',
    arrival: { line: 'A bright ripple of starlight rises from the upside-down water.', flourish: 'pond', hue: 198 },
    sendoff: 'Luna tucks a dream-note away and watches the stars drift past.',
    starReaction: 'A pocketful of starlight!',
    lines: [
      'A small crescent moon climbed aboard, carrying a knitted scarf and a sleepy smile.',
      '“I am visiting the pond,” Luna said. “It keeps all the dreams people forget when they wake up.”',
      'She loved collecting the funny ones: flying toast, singing socks, and a very polite dancing potato.',
      'Her sister, the Sun, left her little notes along the horizon so they would always feel close.',
      'Last night’s note said: “The clouds looked like you today. I told them you looked lovely.”',
      'Luna blushed gold. “I save all her notes in a jar. It glows when I miss her.”',
      'She told you about a dream she once found: a whole ocean made of warm, fizzy lemonade.',
      '“One day, I will invite my sister. We will drink it together and watch the stars come out.”',
    ],
    choice: {
      afterLine: 4, prompt: 'What would you like to say to Luna?', options: [
        { label: 'Ask about her sister', response: 'Luna’s crescent brightens. “She sends me the gentlest little notes.”', reaction: '☼' },
        { label: 'Say she is dearly loved', response: 'Luna glows a soft gold. “I think so too, especially when I read her notes.”', reaction: '✦' },
      ],
    },
  },
  {
    name: 'Mr. Crumbsworth', stop: 'Breakfast Canyon', img: 'p-toaster',
    arrival: { line: 'Golden canyon rays stretch out like a fresh morning welcome.', flourish: 'canyon', hue: 34 },
    sendoff: 'Mr. Crumbsworth opens his songbook; the carriage fills with a soft hum.',
    starReaction: 'A bright note for my songbook!',
    lines: [
      'Mr. Crumbsworth the toaster boarded with a little suitcase and a very splendid moustache.',
      '“I am looking for the perfect slice of bread,” he said. “Not to toast. Just to say hello.”',
      'He had once made breakfast for a king, who said the toast was a bit too crunchy.',
      '“I felt bad for a whole week,” Mr. Crumbsworth admitted. “Then a sparrow ate the crumbs.”',
      'The sparrow sang him a song, right there on the palace windowsill.',
      'He had been travelling ever since, hoping to meet that sparrow again and say thank you.',
      'He kept a tiny notebook of every bird he had met. It was almost full of lovely songs.',
      '“Maybe,” he smiled, “the perfect slice is simply the one you get to share.”',
    ],
    choice: {
      afterLine: 3, prompt: 'What would you like to say to Mr. Crumbsworth?', options: [
        { label: 'Ask about the sparrow', response: 'Mr. Crumbsworth gives a fond little hum. “It had the brightest voice.”', reaction: '♪' },
        { label: 'Tell him that was kind', response: 'His moustache curls with pride. “Thank you. I do hope the sparrow remembers me.”', reaction: '♡' },
      ],
    },
  },
  {
    name: 'Puff the Cloud', stop: 'Teacup Cliffs', img: 'p-cloud',
    arrival: { line: 'A curl of rosy tea-steam dances down from the cliffs.', flourish: 'teacup', hue: 176 },
    sendoff: 'Puff’s little rainbow follows the train, brightening every window.',
    starReaction: 'A star for my little rainbow!',
    lines: [
      'Puff drifted aboard, holding a teacup carefully in both fluffy hands.',
      '“I am going to my first Weather Party,” Puff whispered. “Everyone there can make thunderstorms.”',
      'Puff could only make a little mist, and sometimes a very small rainbow.',
      '“I was worried that would not be enough,” Puff said. “So I practised my hello all morning.”',
      'The train gave a soft toot. Puff practised again. “Hello! It is nice to be here!”',
      'Then Puff made the tiniest rainbow over the teacup. It shimmered like a smile.',
      '“Maybe I can bring the party a little rainbow,” Puff said. “Everyone can bring something.”',
      'Puff looked much less nervous. The rainbow stayed with us all the way to the cliffs.',
    ],
    choice: {
      afterLine: 2, prompt: 'What would you like to say to Puff?', options: [
        { label: 'Ask about the little rainbow', response: 'Puff makes a shy rainbow, then smiles as it sparkles over the teacup.', reaction: '⌒' },
        { label: 'Say their hello is lovely', response: 'Puff puffs up with a happy blush. “Thank you. I feel a little braver now.”', reaction: '☁' },
      ],
    },
  },
  {
    name: 'Granny Fern', stop: 'Last Stop: Home', img: 'p-grandma',
    arrival: { line: 'The garden opens its leaves and welcomes everyone home.', flourish: 'garden', hue: 112 },
    starReaction: 'A little light to plant!',
    lines: [
      'Granny Fern boarded with leaves in her hair and a basket that smelled like cinnamon.',
      '“I have ridden this train every year,” she said. “The journey is my favourite part.”',
      'She was going home to a garden where her family had planted a little tree for her.',
      '“It was a twig when I left,” Granny Fern smiled. “I wonder if it is tall enough to hug yet.”',
      'Along the way, she asked Otis about his cousin and shared a biscuit with Mr. Crumbsworth.',
      'Puff showed her the tiny rainbow. Luna tucked a dream-note safely into her basket.',
      '“A home is wonderful,” Granny Fern said. “And it is even more wonderful when you bring friends.”',
      'As the train rolled into the garden, everyone waved. The little tree was just the right height.',
    ],
    choice: {
      afterLine: 3, prompt: 'What would you like to say to Granny Fern?', options: [
        { label: 'Ask about the little tree', response: 'Granny Fern’s eyes twinkle. “I hope it has grown a branch just for hugging.”', reaction: '✿' },
        { label: 'Tell her it will remember her', response: 'Granny Fern smiles warmly. “I think roots remember every kind word.”', reaction: '♥' },
      ],
    },
  },
];

passengers.forEach((passenger) => {
  passenger.image = loadImage(`assets/${passenger.img}.webp`);
});

const locationBackgrounds = [
  loadImage('assets/bg-mushroom-hollow.webp'),
  loadImage('assets/bg-upside-down-pond-clean.webp'),
  loadImage('assets/bg-breakfast-canyon-clean.webp'),
  loadImage('assets/bg-teacup-cliffs-clean.webp'),
  loadImage('assets/bg-last-stop-home.webp'),
];

const STOP_SPACING = 5200;
const frontOffset = () => 145 * scale;

const encounterCaptions = {
  whale: ['The whale hill waved us by.', 'Some hills dream of the sea.', 'The hill gave its tail a wag.'],
  cloud: ['A cloud brought an umbrella.', 'It rained only on the cloud.', 'The cloud packed for any weather.'],
  flowers: ['The flowers turned to watch us.', 'Every daisy said hello.', 'Flowers nodded as we rolled by.'],
};
const encounterPlan = [
  ['whale', 'cloud'],
  ['flowers', 'whale'],
  ['cloud', 'flowers'],
  ['whale', 'cloud'],
  ['flowers', 'umbrella'],
];
const encounters = [];
for (let segment = 0; segment < passengers.length; segment++) {
  const kinds = encounterPlan[segment];
  for (let moment = 0; moment < kinds.length; moment++) {
    const kind = kinds[moment] === 'umbrella' ? 'cloud' : kinds[moment];
    encounters.push({
      x: segment * STOP_SPACING + (moment === 0 ? 1450 : 3400),
      kind,
      caption: encounterCaptions[kind][segment % encounterCaptions[kind].length],
      triggered: false,
      triggeredAt: 0,
    });
  }
}

const roadsideFriendRoster = [
  { kind: 'frog', name: 'Moss', greeting: 'Hello, train!' },
  { kind: 'mushroom', name: 'Buttoncap', greeting: 'What a cool train!' },
  { kind: 'fox', name: 'Pip', greeting: 'Toot-toot, hello!' },
  { kind: 'bird', name: 'Peep', greeting: 'Hi, new friend!' },
  { kind: 'acorn', name: 'Little Oak', greeting: 'All aboard the fun!' },
  { kind: 'star', name: 'Twinkle', greeting: 'You look lovely!' },
];

function spawnPassingFriends() {
  const friends = [];
  for (let segment = 0; segment < passengers.length; segment++) {
    const spots = [800 + Math.random() * 350, 4050 + Math.random() * 350];
    for (const offset of spots) {
      const visitor = roadsideFriendRoster[Math.floor(Math.random() * roadsideFriendRoster.length)];
      friends.push({
        ...visitor,
        x: segment * STOP_SPACING + offset,
        phase: Math.random() * Math.PI * 2,
        triggered: false,
        triggeredAt: 0,
      });
    }
  }
  return friends;
}

let passingFriends = spawnPassingFriends();

const state = {
  x: 0,
  speed: 0,
  nextStop: 0,
  stars: [],
  sparkles: [],
  score: 0,
  starsCollected: 0,
  hitStopRemaining: 0,
  shakeUntil: 0,
  shakeStrength: 0,
  hitFlashes: [],
  floatingPopups: [],
  runSaved: false,
  dialog: null,
  boarded: [],
  ended: false,
  started: false,
  paused: false,
  time: 0,
  goHeld: false,
  brakeHeld: false,
  keyboardGo: false,
  keyboardBrake: false,
  currentEncounter: null,
  companionMomentCursor: 0,
  arrival: null,
  departureCueAt: null,
};
const activeControlPointers = new Map();
const heldControlPointers = { go: new Set(), brake: new Set() };
let W = 0;
let H = 0;
let scale = 1;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scale = Math.min(W, H * 1.6) / 900;
}
window.addEventListener('resize', resize);
resize();

function stopX(index) {
  return (index + 1) * STOP_SPACING;
}

function spawnStars() {
  state.stars = [];
  const journeyLength = passengers.length * STOP_SPACING;
  for (let x = 850; x < journeyLength; x += 370) {
    state.stars.push({
      x: x + Math.random() * 100,
      y: 0.38 + Math.random() * 0.2,
      got: false,
    });
  }
}
spawnStars();

function muteButton() {
  const size = Math.max(42, Math.min(48, H * 0.075));
  return { x: W - size - Math.max(12, W * 0.035), y: Math.max(12, H * 0.035), w: size, h: size };
}

function pauseButton() {
  const mute = muteButton();
  return { x: mute.x - 56, y: mute.y, w: 48, h: 44 };
}

function controlButtons() {
  const margin = Math.max(14, Math.min(28, W * 0.045));
  const height = Math.max(48, Math.min(64, H * 0.1));
  const width = Math.min(172, (W - margin * 2 - 18) / 2);
  const y = H - height - Math.max(12, H * 0.035);
  return {
    brake: { x: margin, y, w: width, h: height },
    go: { x: W - margin - width, y, w: width, h: height },
  };
}

function pauseOverlayLayout() {
  const width = Math.min(440, W * 0.9);
  const height = Math.min(136, H * 0.72);
  return {
    x: (W - width) / 2,
    y: Math.max(8, Math.min(H * 0.08, H - height - 8)),
    width,
    height,
  };
}

function pauseResumeButton() {
  const panel = pauseOverlayLayout();
  const gap = 8;
  const width = Math.min(180, (panel.width - 40) / 2);
  return {
    x: W / 2 - width - gap / 2,
    y: panel.y + panel.height - 48,
    w: width,
    h: 38,
  };
}

function pauseRestartButton() {
  const panel = pauseOverlayLayout();
  const gap = 8;
  const width = Math.min(180, (panel.width - 40) / 2);
  return {
    x: W / 2 + gap / 2,
    y: panel.y + panel.height - 48,
    w: width,
    h: 38,
  };
}

function inRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function syncHeldControls() {
  state.goHeld = state.keyboardGo || heldControlPointers.go.size > 0;
  state.brakeHeld = state.keyboardBrake || heldControlPointers.brake.size > 0;
}

function clearHeldControls() {
  state.keyboardGo = false;
  state.keyboardBrake = false;
  activeControlPointers.clear();
  heldControlPointers.go.clear();
  heldControlPointers.brake.clear();
  syncHeldControls();
}

function saveCompletedRun() {
  if (state.runSaved) return;
  state.runSaved = true;
  career.completedJourneys++;
  career.bestScore = Math.max(career.bestScore, state.score);
  saveCareer();
}

function setPaused(paused) {
  if (!state.started || state.ended || state.paused === paused) return;
  state.paused = paused;
  playWebSfx(paused ? 'pause' : 'resume');
  if (paused) {
    clearHeldControls();
    music.pause();
  } else if (!muted) {
    music.play().catch(() => {});
  }
}

function beginGame() {
  state.started = true;
  state.departureCueAt = state.time;
  playWebSfx('start');
  playSfx(whistle);
  if (!muted) music.play().catch(() => {});
}

function chooseDialogOption(index) {
  const dialog = state.dialog;
  if (!dialog?.choicePending) return;
  const option = dialog.passenger.choice.options[index];
  if (!option) return;
  playWebSfx('choose');
  dialog.choicePending = false;
  dialog.choiceMade = true;
  dialog.responseLine = option.response;
  dialog.reaction = { icon: option.reaction, at: state.time };
  burst(W / 2, H * 0.29, 10);
}

function handlePress(x, y, pointerId = null) {
  if (state.paused) {
    if (inRect(x, y, pauseResumeButton()) || inRect(x, y, pauseButton())) setPaused(false);
    else if (inRect(x, y, pauseRestartButton())) restart(true);
    return;
  }
  if (inRect(x, y, muteButton())) {
    playWebSfx('ui');
    muted = !muted;
    if (muted) music.pause();
    else if (state.started) music.play().catch(() => {});
    return;
  }
  if (state.started && !state.ended && inRect(x, y, pauseButton())) {
    setPaused(true);
    return;
  }
  if (!state.started) {
    beginGame();
    return;
  }
  if (state.ended) {
    restart();
    return;
  }
  if (state.dialog) {
    if (state.dialog.choicePending) {
      const buttons = dialogChoiceButtons();
      const selected = buttons.findIndex((button) => inRect(x, y, button));
      if (selected >= 0) chooseDialogOption(selected);
      return;
    }
    advanceDialog();
    return;
  }
  if (state.arrival) return;

  if (pointerId !== null) {
    const controls = controlButtons();
    const control = inRect(x, y, controls.go) ? 'go'
      : inRect(x, y, controls.brake) ? 'brake'
        : null;
    if (control) {
      playWebSfx(control);
      activeControlPointers.set(pointerId, control);
      heldControlPointers[control].add(pointerId);
      syncHeldControls();
    }
  }
}

function releasePointer(pointerId) {
  const control = activeControlPointers.get(pointerId);
  if (!control) return;
  activeControlPointers.delete(pointerId);
  heldControlPointers[control].delete(pointerId);
  syncHeldControls();
}

canvas.addEventListener('pointerdown', (event) => {
  canvas.setPointerCapture?.(event.pointerId);
  handlePress(event.clientX, event.clientY, event.pointerId);
});
canvas.addEventListener('pointerup', (event) => releasePointer(event.pointerId));
canvas.addEventListener('pointercancel', (event) => releasePointer(event.pointerId));

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  if (key === 'escape' || key === 'p') {
    event.preventDefault();
    if (state.started && !state.ended) setPaused(!state.paused);
    return;
  }
  if (state.paused) {
    if (key === ' ' || key === 'enter') {
      event.preventDefault();
      setPaused(false);
    } else if (key === 'r') {
      event.preventDefault();
      restart(true);
    }
    return;
  }
  if (state.dialog?.choicePending) {
    if (key === 'arrowdown') {
      event.preventDefault();
      chooseDialogOption(1);
      return;
    }
    if (key === ' ' || key === 'enter' || key === 'arrowright' || key === 'arrowup') {
      event.preventDefault();
      chooseDialogOption(0);
      return;
    }
  }
  if (state.arrival) return;
  if (key === ' ' || key === 'enter' || key === 'arrowright' || key === 'arrowup') {
    event.preventDefault();
    if (key === 'enter' || !state.started || state.dialog || state.ended) {
      handlePress(W / 2, H / 2);
    } else {
      if (!state.keyboardGo) playWebSfx('go');
      state.keyboardGo = true;
      syncHeldControls();
    }
    return;
  }
  if (key === 'arrowleft' || key === 'arrowdown') {
    event.preventDefault();
    if (state.started && !state.dialog && !state.ended) {
      if (!state.keyboardBrake) playWebSfx('brake');
      state.keyboardBrake = true;
      syncHeldControls();
    }
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  if (key === ' ' || key === 'arrowright' || key === 'arrowup') state.keyboardGo = false;
  if (key === 'arrowleft' || key === 'arrowdown') state.keyboardBrake = false;
  syncHeldControls();
});
window.addEventListener('blur', clearHeldControls);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.started && !state.ended) {
    clearHeldControls();
    setPaused(true);
  }
});

function advanceDialog() {
  const dialog = state.dialog;
  if (!dialog || dialog.choicePending) return;
  playWebSfx('page');
  if (dialog.responseLine) {
    dialog.responseLine = null;
    dialog.reaction = null;
    dialog.line++;
  } else if (!dialog.choiceMade && dialog.line === dialog.passenger.choice.afterLine) {
    dialog.choicePending = true;
    return;
  } else {
    dialog.line++;
  }
  if (dialog.line >= dialog.passenger.lines.length) {
    state.dialog = null;
    state.score += 100;
    addFloatingPopup('+100 STORY POINTS', trainScreenX(), H * 0.48, 42);
    playWebSfx(state.nextStop >= passengers.length ? 'complete' : 'story');
    if (state.nextStop >= passengers.length) {
      state.ended = true;
      saveCompletedRun();
      clearHeldControls();
      music.pause();
      playSfx(chime);
      burst(W / 2, H * 0.34, 48);
    } else if (dialog.passenger.sendoff) {
      state.currentEncounter = {
        caption: dialog.passenger.sendoff,
        companion: dialog.passenger,
        triggeredAt: state.time,
      };
    }
  }
}

function restart(startImmediately = true) {
  playWebSfx('start');
  state.x = 0;
  state.speed = 0;
  state.nextStop = 0;
  state.score = 0;
  state.starsCollected = 0;
  state.hitStopRemaining = 0;
  state.shakeUntil = 0;
  state.shakeStrength = 0;
  state.hitFlashes = [];
  state.floatingPopups = [];
  state.runSaved = false;
  state.boarded = [];
  state.dialog = null;
  state.arrival = null;
  state.ended = false;
  state.started = startImmediately;
  state.paused = false;
  state.time = 0;
  state.departureCueAt = startImmediately ? 0 : null;
  state.sparkles = [];
  state.currentEncounter = null;
  state.companionMomentCursor = 0;
  clearHeldControls();
  music.pause();
  music.currentTime = 0;
  if (startImmediately) playSfx(whistle);
  if (startImmediately && !muted) music.play().catch(() => {});
  for (const encounter of encounters) {
    encounter.triggered = false;
    encounter.triggeredAt = 0;
  }
  passingFriends = spawnPassingFriends();
  spawnStars();
}

function burst(x, y, count, hueStart = 30, hueRange = 50, spread = 1, particleSize = 3, glow = false) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = (0.6 + Math.random() * 2.5) * spread;
    state.sparkles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life: 1,
      hue: hueStart + Math.random() * hueRange,
      size: particleSize,
      glow,
    });
  }
}

function triggerFeedback(x, y, hue, shake = 1.5, duration = 0.16, hitStop = 0.025) {
  if (state.shakeUntil <= state.time) state.shakeStrength = 0;
  state.shakeUntil = Math.max(state.shakeUntil, state.time + duration);
  state.shakeStrength = Math.max(state.shakeStrength, shake);
  state.hitStopRemaining = Math.max(state.hitStopRemaining, hitStop);
  state.hitFlashes.push({ x, y, hue, startedAt: state.time, duration: 0.24 });
  if (state.hitFlashes.length > 12) state.hitFlashes.shift();
}

function addFloatingPopup(text, x, y, hue = 42) {
  const margin = Math.min(80, Math.max(12, W / 2 - 8));
  state.floatingPopups.push({
    text,
    x: Math.max(margin, Math.min(W - margin, x)),
    y: Math.max(28, Math.min(H - 24, y)),
    hue,
    startedAt: state.time,
  });
}

const MAX_SPEED = 3.6;
const trainScreenX = () => W * 0.28;

function boardPassenger() {
  const passenger = passengers[state.nextStop];
  if (!passenger) return;
  state.arrival = null;
  state.boarded.push(passenger);
  state.nextStop++;
  state.dialog = { passenger, line: 0 };
  state.speed = 0;
  clearHeldControls();
  playWebSfx('board');
  playSfx(whistle);
  burst(trainScreenX() + 45, H * 0.62, 28);
  triggerFeedback(trainScreenX() + 45, H * 0.62, 45, 2.6, 0.2, 0.035);
}

function startStationArrival(index) {
  const passenger = passengers[index];
  if (!passenger || state.arrival) return;
  state.speed = 0;
  clearHeldControls();
  state.arrival = { passenger, index, startedAt: state.time, secondBurst: false };
  const screenX = stopX(index) - state.x + trainScreenX();
  burst(screenX, H * 0.8 - 84 * scale, 58, passenger.arrival.hue, 34, 1.8, 5.5, true);
  triggerFeedback(screenX, H * 0.8 - 84 * scale, passenger.arrival.hue, 3.2, 0.22, 0.05);
  playWebSfx('arrival');
  playSfx(chime);
}

function update(dt) {
  if (state.paused) return;
  if (state.hitStopRemaining > 0) {
    state.hitStopRemaining = Math.max(0, state.hitStopRemaining - dt);
    return;
  }
  state.time += dt;

  if (state.arrival) {
    const elapsed = state.time - state.arrival.startedAt;
    if (elapsed >= 0.9 && !state.arrival.secondBurst) {
      state.arrival.secondBurst = true;
      const screenX = stopX(state.arrival.index) - state.x + trainScreenX();
      burst(screenX, H * 0.8 - 84 * scale, 34, state.arrival.passenger.arrival.hue, 28, 1.6, 4.8, true);
    }
    if (elapsed >= 2.35) boardPassenger();
  }

  const driving = state.started && !state.dialog && !state.arrival && !state.ended;
  if (driving) {
    if (state.brakeHeld) state.speed = Math.max(0, state.speed - 2.8 * dt);
    else if (state.goHeld) state.speed = Math.min(MAX_SPEED, state.speed + 0.9 * dt);
    else state.speed = Math.max(0, state.speed - 0.18 * dt);

    if (state.nextStop < passengers.length) {
      const stationX = stopX(state.nextStop);
      const zoneStart = stationX - 240;
      const zoneEnd = stationX + 240;
      const nextX = state.x + state.speed * 60 * dt;
      const nextFront = nextX + frontOffset();
      if (nextFront >= zoneEnd) {
        state.x = zoneEnd - frontOffset();
        state.speed = 0;
        startStationArrival(state.nextStop);
      } else {
        state.x = nextX;
        if (nextFront >= zoneStart && state.speed <= 0.18) startStationArrival(state.nextStop);
      }
    } else {
      state.x += state.speed * 60 * dt;
    }
  } else {
    state.speed = 0;
  }

  if (driving && state.speed > 0.15) {
    const trainFront = state.x + frontOffset();
    for (const encounter of encounters) {
      const distance = encounter.x - trainFront;
      if (encounter.triggered || distance > 280 || distance < -180) continue;
      encounter.triggered = true;
      encounter.triggeredAt = state.time;
      state.currentEncounter = encounter;
      const screenX = encounter.x - state.x + trainScreenX();
      playWebSfx('sparkle');
      playSfx(chime);
      burst(screenX, H * 0.66, 13);
    }
    for (const friend of passingFriends) {
      const distance = friend.x - trainFront;
      if (friend.triggered || distance > 230 || distance < -230) continue;
      friend.triggered = true;
      friend.triggeredAt = state.time;
    }

    const trainWidth = 300 * scale;
    if (Math.random() < dt * 8) {
      state.sparkles.push({
        x: trainScreenX() + trainWidth * 0.28,
        y: H * 0.8 - trainWidth * 0.36,
        vx: -0.4 - state.speed * 0.25,
        vy: -0.7,
        life: 1,
        hue: 35 + Math.random() * 30,
      });
    }
  }
  if (state.currentEncounter && state.time - state.currentEncounter.triggeredAt > 4.8) {
    state.currentEncounter = null;
  }

  const trainY = H * 0.62;
  if (driving && state.speed > 0.15) {
    for (const star of state.stars) {
      if (star.got) continue;
      const screenX = star.x - state.x + trainScreenX();
      const screenY = H * star.y + Math.sin(state.time * 1.3 + star.x) * 9;
      if (Math.abs(screenX - trainScreenX()) < 95 * scale && screenY < trainY + 60) {
        star.got = true;
        state.starsCollected++;
        state.score += 10;
        career.lifetimeStars++;
        saveCareer();
        playWebSfx('pickup');
        playSfx(chime);
        burst(screenX, screenY, 14, 42, 32, 1.25, 4, true);
        triggerFeedback(screenX, screenY, 48, 1.6, 0.15, 0.025);
        addFloatingPopup('+10 PTS', screenX, screenY - 18, 46);
        if (state.boarded.length && state.starsCollected % 7 === 0) {
          const companion = state.boarded[state.companionMomentCursor % state.boarded.length];
          state.companionMomentCursor++;
          state.currentEncounter = {
            caption: `${companion.name}: ${companion.starReaction}`,
            companion,
            triggeredAt: state.time,
          };
        }
      }
    }
  }

  for (const particle of state.sparkles) {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.life -= dt * 1.1;
  }
  state.sparkles = state.sparkles.filter((particle) => particle.life > 0);
  state.hitFlashes = state.hitFlashes.filter((flash) => state.time - flash.startedAt < flash.duration);
  state.floatingPopups = state.floatingPopups.filter((popup) => state.time - popup.startedAt < 1.05);
}

function drawBackgroundLayer(image, alpha, panProgress, hue) {
  if (!image?.complete || !image.naturalWidth || alpha <= 0) return false;
  const aspect = image.naturalWidth / image.naturalHeight;
  const backgroundWidth = Math.max(W + Math.max(64, W * 0.08), H * aspect);
  const backgroundHeight = backgroundWidth / aspect;
  const offset = -(backgroundWidth - W) * Math.max(0, Math.min(1, panProgress));
  const top = (H - backgroundHeight) / 2;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.filter = `hue-rotate(${hue}deg) saturate(1.05)`;
  ctx.drawImage(image, offset, top, backgroundWidth, backgroundHeight);
  ctx.restore();
  return true;
}

function smoothStep01(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function drawBackground() {
  const hue = Math.sin(state.time * 0.12) * 9;
  const sceneIndex = Math.min(passengers.length - 1, Math.floor(state.x / STOP_SPACING));
  const sceneStart = sceneIndex * STOP_SPACING;
  const sceneProgress = smoothStep01((state.x - sceneStart) / STOP_SPACING);
  const transition = sceneIndex > 0
    ? smoothStep01((state.x - sceneStart) / 1150)
    : 1;
  const current = locationBackgrounds[sceneIndex];
  const previous = sceneIndex > 0 ? locationBackgrounds[sceneIndex - 1] : null;
  const currentReady = current?.complete && current.naturalWidth;
  const previousReady = previous?.complete && previous.naturalWidth;

  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, '#f2d9ef');
  gradient.addColorStop(1, '#f7dfbb');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  if (sceneIndex > 0 && transition < 1 && currentReady && previousReady) {
    drawBackgroundLayer(previous, 1 - transition, 1, hue);
    drawBackgroundLayer(current, transition, sceneProgress, hue);
  } else if (currentReady) {
    drawBackgroundLayer(current, 1, sceneProgress, hue);
  } else if (previousReady) {
    drawBackgroundLayer(previous, 1, 1, hue);
  } else {
    drawBackgroundLayer(images.bg, 1, 0, hue);
  }

  const colors = ['rgba(218,163,198,0.22)', 'rgba(132,196,176,0.24)'];
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = colors[i];
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 24) {
      const y = H * (0.73 + i * 0.07) + Math.sin((x + state.x * (0.16 + i * 0.08)) * 0.008 + state.time * 0.28 + i) * 13;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.fill();
  }
}

function drawWhaleHill(encounter, screenX) {
  const w = 235 * scale;
  const h = 112 * scale;
  const baseY = H * 0.785;
  const age = encounter.triggered ? state.time - encounter.triggeredAt : -1;
  const wave = age >= 0 ? Math.max(0, 1 - age / 3.2) : 0.16;
  ctx.save();
  ctx.translate(screenX, baseY);

  ctx.save();
  ctx.translate(-w * 0.39, -h * 0.28);
  ctx.rotate(Math.sin(state.time * 8) * 0.34 * wave);
  ctx.fillStyle = '#718ba8';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-w * 0.08, -h * 0.28, -w * 0.24, -h * 0.22);
  ctx.quadraticCurveTo(-w * 0.16, -h * 0.05, -w * 0.02, 0);
  ctx.quadraticCurveTo(-w * 0.17, h * 0.12, -w * 0.21, h * 0.24);
  ctx.quadraticCurveTo(-w * 0.04, h * 0.17, 0, 0);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#879fba';
  ctx.beginPath();
  ctx.moveTo(-w * 0.52, 0);
  ctx.quadraticCurveTo(-w * 0.56, -h * 0.34, -w * 0.27, -h * 0.47);
  ctx.quadraticCurveTo(-w * 0.03, -h * 0.72, w * 0.20, -h * 0.54);
  ctx.quadraticCurveTo(w * 0.43, -h * 0.44, w * 0.47, -h * 0.27);
  ctx.quadraticCurveTo(w * 0.60, -h * 0.18, w * 0.51, -h * 0.11);
  ctx.quadraticCurveTo(w * 0.26, -h * 0.02, -w * 0.18, -h * 0.03);
  ctx.quadraticCurveTo(-w * 0.43, -h * 0.02, -w * 0.52, 0);
  ctx.fill();

  ctx.fillStyle = 'rgba(244,224,211,0.52)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.34, -h * 0.09);
  ctx.quadraticCurveTo(-w * 0.06, -h * 0.23, w * 0.40, -h * 0.14);
  ctx.quadraticCurveTo(w * 0.12, -h * 0.01, -w * 0.30, -h * 0.04);
  ctx.fill();
  ctx.fillStyle = '#4f5f79';
  ctx.beginPath();
  ctx.arc(w * 0.34, -h * 0.34, Math.max(2, 3.5 * scale), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#53647b';
  ctx.lineWidth = Math.max(1.2, 2 * scale);
  ctx.beginPath();
  ctx.moveTo(w * 0.40, -h * 0.23);
  ctx.quadraticCurveTo(w * 0.48, -h * 0.18, w * 0.51, -h * 0.22);
  ctx.stroke();

  if (wave > 0.25) {
    ctx.strokeStyle = `rgba(232,250,255,${wave * 0.8})`;
    ctx.lineWidth = Math.max(1.5, 2.5 * scale);
    ctx.beginPath();
    const splash = Math.sin(state.time * 9) * 4 * scale;
    ctx.moveTo(w * 0.16, -h * 0.54);
    ctx.quadraticCurveTo(w * 0.19, -h * 0.66 + splash, w * 0.22, -h * 0.70);
    ctx.moveTo(w * 0.22, -h * 0.54);
    ctx.quadraticCurveTo(w * 0.27, -h * 0.64 - splash, w * 0.30, -h * 0.66);
    ctx.stroke();
  }
  ctx.restore();
}

function drawUmbrellaCloud(encounter, screenX) {
  const bob = Math.sin(state.time * 1.7 + encounter.x) * 4 * scale;
  const age = encounter.triggered ? state.time - encounter.triggeredAt : -1;
  const flourish = age >= 0 ? Math.max(0, 1 - age / 3) : 0;
  const cloudY = H * 0.685 + bob;
  const w = 145 * scale;
  const h = 70 * scale;
  ctx.save();
  ctx.translate(screenX, cloudY);

  ctx.save();
  ctx.translate(0, -h * 0.69);
  ctx.rotate(Math.sin(state.time * 2.4) * 0.06 + Math.sin(state.time * 9) * 0.28 * flourish);
  const canopyW = w * 0.78;
  const canopyH = h * 0.48;
  ctx.fillStyle = '#e7a9c5';
  ctx.beginPath();
  ctx.moveTo(-canopyW / 2, 0);
  ctx.quadraticCurveTo(-canopyW * 0.38, -canopyH, 0, -canopyH);
  ctx.quadraticCurveTo(canopyW * 0.38, -canopyH, canopyW / 2, 0);
  ctx.quadraticCurveTo(canopyW * 0.35, canopyH * 0.22, canopyW * 0.21, 0);
  ctx.quadraticCurveTo(canopyW * 0.08, canopyH * 0.22, 0, 0);
  ctx.quadraticCurveTo(-canopyW * 0.12, canopyH * 0.22, -canopyW * 0.22, 0);
  ctx.quadraticCurveTo(-canopyW * 0.37, canopyH * 0.20, -canopyW / 2, 0);
  ctx.fill();
  ctx.strokeStyle = '#966985';
  ctx.lineWidth = Math.max(1.2, 2 * scale);
  ctx.beginPath();
  ctx.moveTo(0, -canopyH * 0.92);
  ctx.lineTo(0, h * 0.40);
  ctx.quadraticCurveTo(0, h * 0.55, w * 0.13, h * 0.49);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#d9eff0';
  ctx.beginPath();
  ctx.arc(-w * 0.25, -h * 0.02, h * 0.31, 0, Math.PI * 2);
  ctx.arc(-w * 0.02, -h * 0.18, h * 0.40, 0, Math.PI * 2);
  ctx.arc(w * 0.24, -h * 0.04, h * 0.32, 0, Math.PI * 2);
  ctx.arc(0, -h * 0.01, h * 0.31, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#637b8b';
  ctx.beginPath();
  ctx.arc(-w * 0.09, -h * 0.10, Math.max(1.5, 2.6 * scale), 0, Math.PI * 2);
  ctx.arc(w * 0.08, -h * 0.10, Math.max(1.5, 2.6 * scale), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#637b8b';
  ctx.lineWidth = Math.max(1, 1.5 * scale);
  ctx.beginPath();
  ctx.arc(0, -h * 0.02, w * 0.07, 0.15, Math.PI - 0.15);
  ctx.stroke();

  if (flourish > 0.1) {
    ctx.fillStyle = `rgba(255,255,255,${flourish * 0.9})`;
    for (let i = 0; i < 3; i++) {
      const dropX = (i - 1) * 13 * scale + Math.sin(state.time * 7 + i) * 3 * scale;
      const dropY = -h * 0.42 + ((state.time * 24 + i * 17) % 34) * scale;
      ctx.beginPath();
      ctx.ellipse(dropX, dropY, 2.2 * scale, 4 * scale, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFlowerHead(x, y, radius, facing, petalColor, phase, sparkle) {
  ctx.save();
  const lean = (facing < 0 ? -1 : 1) * (0.2 + Math.sin(state.time * 2.2 + phase) * 0.05);
  ctx.translate(x, y);
  ctx.rotate(lean);
  if (sparkle) {
    ctx.fillStyle = `rgba(255,243,176,${sparkle * 0.42})`;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 2.15, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    ctx.fillStyle = petalColor;
    ctx.beginPath();
    ctx.ellipse(Math.cos(angle) * radius * 0.69, Math.sin(angle) * radius * 0.69, radius * 0.42, radius * 0.66, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f5c86a';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#594d59';
  const gaze = facing < 0 ? -1 : 1;
  ctx.beginPath();
  ctx.arc(-radius * 0.18 + gaze * radius * 0.08, -radius * 0.07, Math.max(1, radius * 0.07), 0, Math.PI * 2);
  ctx.arc(radius * 0.18 + gaze * radius * 0.08, -radius * 0.07, Math.max(1, radius * 0.07), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8b624f';
  ctx.lineWidth = Math.max(0.8, radius * 0.055);
  ctx.beginPath();
  ctx.arc(0, radius * 0.05, radius * 0.19, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.restore();
}

function drawTurnedFlowers(encounter, screenX) {
  const baseY = H * 0.79;
  const age = encounter.triggered ? state.time - encounter.triggeredAt : -1;
  const sparkle = age >= 0 ? Math.max(0, 1 - age / 3.2) : 0;
  const offsets = [-56, 0, 57];
  const colors = ['#f5b7a5', '#f4d883', '#d6b6dc'];
  ctx.save();
  for (let i = 0; i < offsets.length; i++) {
    const flowerX = screenX + offsets[i] * scale;
    const stemHeight = (49 + (i === 1 ? 11 : 0)) * scale;
    const sway = Math.sin(state.time * 1.8 + i * 1.7) * 5 * scale;
    const headX = flowerX + sway;
    const headY = baseY - stemHeight;
    const facing = trainScreenX() < flowerX ? -1 : 1;
    ctx.strokeStyle = '#789b78';
    ctx.lineWidth = Math.max(1.5, 3 * scale);
    ctx.beginPath();
    ctx.moveTo(flowerX, baseY);
    ctx.quadraticCurveTo(flowerX + sway * 0.5, baseY - stemHeight * 0.65, headX, headY);
    ctx.stroke();
    ctx.fillStyle = '#89ac82';
    ctx.beginPath();
    ctx.ellipse(flowerX + (facing < 0 ? 9 : -9) * scale, baseY - stemHeight * 0.42, 11 * scale, 5 * scale, facing < 0 ? -0.35 : 0.35, 0, Math.PI * 2);
    ctx.fill();
    drawFlowerHead(headX, headY, 12 * scale, facing, colors[i], i, sparkle);
  }
  ctx.restore();
}

function drawDreamEncounters() {
  for (const encounter of encounters) {
    const screenX = encounter.x - state.x + trainScreenX();
    if (screenX < -220 * scale || screenX > W + 220 * scale) continue;
    if (encounter.kind === 'whale') drawWhaleHill(encounter, screenX);
    else if (encounter.kind === 'flowers') drawTurnedFlowers(encounter, screenX);
    else drawUmbrellaCloud(encounter, screenX);
  }
}

function drawFriendFace(y, eyes = true) {
  if (eyes) {
    ctx.fillStyle = '#554d64';
    ctx.beginPath();
    ctx.arc(-6, y, 1.8, 0, Math.PI * 2);
    ctx.arc(7, y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#805c68';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, y + 6, 4, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.fillStyle = 'rgba(235,139,147,0.58)';
  ctx.beginPath();
  ctx.arc(-13, y + 5, 3.2, 0, Math.PI * 2);
  ctx.arc(14, y + 5, 3.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawPassingFriend(friend, screenX) {
  const unit = Math.max(0.62, Math.min(1.05, scale));
  const age = friend.triggered ? state.time - friend.triggeredAt : -1;
  const wave = Math.sin(state.time * 8 + friend.phase);
  const bob = Math.sin(state.time * 2.4 + friend.phase) * 2.3;
  ctx.save();
  ctx.translate(screenX, H * 0.8 + bob * unit);
  ctx.scale(unit, unit);

  ctx.fillStyle = 'rgba(73,66,85,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, -1, 24, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const coat = {
    frog: '#8fba91', mushroom: '#f1dec0', fox: '#dc956d',
    bird: '#f0cf79', acorn: '#b98465', star: '#f4d879',
  }[friend.kind] || '#d7a6c8';
  ctx.strokeStyle = coat;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -26);
  ctx.quadraticCurveTo(-22, -35, -27, -44 + wave * 4);
  ctx.stroke();
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.arc(-27, -44 + wave * 4, 4, 0, Math.PI * 2);
  ctx.fill();

  if (friend.kind === 'frog') {
    ctx.fillStyle = '#86b988';
    ctx.beginPath();
    ctx.ellipse(0, -21, 19, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -41, 22, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8f0db';
    ctx.beginPath();
    ctx.arc(-10, -53, 7, 0, Math.PI * 2);
    ctx.arc(10, -53, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4f5262';
    ctx.beginPath();
    ctx.arc(-12, -53, 2, 0, Math.PI * 2);
    ctx.arc(8, -53, 2, 0, Math.PI * 2);
    ctx.fill();
    drawFriendFace(-41, false);
  } else if (friend.kind === 'mushroom') {
    ctx.fillStyle = '#f1dec0';
    ctx.beginPath();
    ctx.roundRect(-14, -39, 28, 39, 12);
    ctx.fill();
    ctx.fillStyle = '#d98da3';
    ctx.beginPath();
    ctx.moveTo(-26, -35);
    ctx.quadraticCurveTo(-23, -63, 0, -62);
    ctx.quadraticCurveTo(23, -63, 26, -35);
    ctx.quadraticCurveTo(0, -28, -26, -35);
    ctx.fill();
    ctx.fillStyle = '#f8e5d1';
    ctx.beginPath();
    ctx.arc(-12, -47, 3.2, 0, Math.PI * 2);
    ctx.arc(7, -54, 3.7, 0, Math.PI * 2);
    ctx.arc(14, -39, 2.7, 0, Math.PI * 2);
    ctx.fill();
    drawFriendFace(-28);
  } else if (friend.kind === 'fox') {
    ctx.fillStyle = '#c87b5e';
    ctx.beginPath();
    ctx.moveTo(-19, -44);
    ctx.lineTo(-16, -63);
    ctx.lineTo(-3, -53);
    ctx.lineTo(5, -62);
    ctx.lineTo(19, -44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#dd956e';
    ctx.beginPath();
    ctx.ellipse(0, -25, 18, 22, 0, 0, Math.PI * 2);
    ctx.arc(0, -43, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5e4d1';
    ctx.beginPath();
    ctx.ellipse(0, -36, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    drawFriendFace(-45);
  } else if (friend.kind === 'bird') {
    ctx.fillStyle = '#edcf78';
    ctx.beginPath();
    ctx.ellipse(0, -25, 21, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e6a36e';
    ctx.beginPath();
    ctx.moveTo(-20, -20);
    ctx.quadraticCurveTo(-34, -31, -23, -39);
    ctx.quadraticCurveTo(-21, -29, -14, -25);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(17, -39);
    ctx.lineTo(29, -35);
    ctx.lineTo(17, -31);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#554d64';
    ctx.beginPath();
    ctx.arc(8, -37, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,250,235,0.72)';
    ctx.beginPath();
    ctx.ellipse(-2, -16, 10, 7, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (friend.kind === 'acorn') {
    ctx.fillStyle = '#d6a779';
    ctx.beginPath();
    ctx.moveTo(-19, -20);
    ctx.quadraticCurveTo(-19, -43, 0, -53);
    ctx.quadraticCurveTo(19, -43, 19, -20);
    ctx.quadraticCurveTo(16, -1, 0, 0);
    ctx.quadraticCurveTo(-16, -1, -19, -20);
    ctx.fill();
    ctx.fillStyle = '#946a65';
    ctx.beginPath();
    ctx.ellipse(0, -45, 23, 11, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(23, -41);
    ctx.quadraticCurveTo(0, -32, -23, -41);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#77565b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -55);
    ctx.quadraticCurveTo(7, -64, 13, -58);
    ctx.stroke();
    drawFriendFace(-28);
  } else {
    ctx.fillStyle = '#f3d778';
    ctx.beginPath();
    for (let point = 0; point < 10; point++) {
      const angle = -Math.PI / 2 + point * Math.PI / 5;
      const radius = point % 2 === 0 ? 26 : 20;
      const px = Math.cos(angle) * radius;
      const py = -35 + Math.sin(angle) * radius;
      if (point === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    drawFriendFace(-38);
  }

  if (age >= 0 && age < 3.1) {
    const alpha = Math.min(1, age / 0.18, (3.1 - age) / 0.42);
    const greetingFont = Math.max(11, 12 * unit);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = `600 ${greetingFont}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    const bubbleWidth = Math.min(W * 0.48, Math.max(118 * unit, ctx.measureText(friend.greeting).width + 24 * unit));
    const bubbleHeight = 43 * unit;
    const bubbleY = -128 * unit;
    const bubbleCenterX = Math.max(
      bubbleWidth / 2 + 8,
      Math.min(W - bubbleWidth / 2 - 8, screenX),
    );
    const bubbleOffsetX = bubbleCenterX - screenX;
    const tailX = Math.max(
      -bubbleWidth / 2 + 14 * unit,
      Math.min(bubbleWidth / 2 - 14 * unit, -bubbleOffsetX),
    );
    ctx.fillStyle = 'rgba(73,59,83,0.2)';
    ctx.beginPath();
    ctx.roundRect(bubbleOffsetX - bubbleWidth / 2, bubbleY + 2, bubbleWidth, bubbleHeight, 13 * unit);
    ctx.fill();
    ctx.fillStyle = '#fffaf2';
    ctx.strokeStyle = '#f0d7a8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bubbleOffsetX - bubbleWidth / 2, bubbleY, bubbleWidth, bubbleHeight, 13 * unit);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bubbleOffsetX + tailX - 5 * unit, bubbleY + bubbleHeight - 1);
    ctx.lineTo(bubbleOffsetX + tailX, bubbleY + bubbleHeight + 7 * unit);
    ctx.lineTo(bubbleOffsetX + tailX + 6 * unit, bubbleY + bubbleHeight - 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9a7b9c';
    ctx.font = `600 ${Math.max(9, 10 * unit)}px Inter, sans-serif`;
    ctx.fillText(friend.name, bubbleCenterX - screenX, bubbleY + 14 * unit);
    ctx.fillStyle = '#594b64';
    ctx.font = `700 ${greetingFont}px Inter, sans-serif`;
    ctx.fillText(friend.greeting, bubbleCenterX - screenX, bubbleY + 31 * unit, bubbleWidth - 12 * unit);
    ctx.restore();
  }
  ctx.restore();
}

function drawPassingFriends() {
  for (const friend of passingFriends) {
    const screenX = friend.x - state.x + trainScreenX();
    if (screenX < -70 || screenX > W + 70) continue;
    drawPassingFriend(friend, screenX);
  }
}

function drawEncounterCaption() {
  const encounter = state.currentEncounter;
  if (!encounter) return;
  const age = state.time - encounter.triggeredAt;
  if (age < 0 || age > 4.8) return;
  const alpha = Math.min(1, age / 0.28, (4.8 - age) / 0.5);
  const fontSize = Math.max(11, Math.min(16, 16 * scale));
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.font = `600 ${fontSize}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  const textWidth = ctx.measureText(encounter.caption).width;
  const boxWidth = Math.min(W * 0.92, Math.max(190, textWidth + 48));
  const boxHeight = 42;
  const x = (W - boxWidth) / 2;
  const y = Math.max(52, H * 0.145);
  ctx.fillStyle = 'rgba(83,65,94,0.87)';
  ctx.shadowColor = 'rgba(54,42,64,0.24)';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.roundRect(x, y, boxWidth, boxHeight, 21);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f7d988';
  ctx.font = `${fontSize + 1}px serif`;
  ctx.fillText('✦', x + 19, y + 27);
  ctx.fillStyle = '#fffaf2';
  ctx.font = `600 ${fontSize}px Inter, sans-serif`;
  ctx.fillText(encounter.caption, W / 2 + 8, y + 27, boxWidth - 42);
  ctx.restore();
}

function drawDepartureGreeting() {
  if (!state.started || state.ended || state.departureCueAt === null) return;
  const age = state.time - state.departureCueAt;
  if (age < 0 || age > 4.2) return;
  const alpha = Math.min(1, age / 0.25, (4.2 - age) / 0.65);
  const width = Math.min(W - 32, 360);
  const height = 48;
  const x = (W - width) / 2;
  const y = Math.max(96, H * 0.145);
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.fillStyle = 'rgba(83,65,94,0.88)';
  ctx.shadowColor = 'rgba(54,42,64,0.22)';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 18);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8d98a';
  ctx.font = '700 9px Inter, sans-serif';
  ctx.fillText('ALL ABOARD', W / 2, y + 17);
  ctx.fillStyle = '#fffaf2';
  ctx.font = `600 ${Math.max(12, Math.min(15, 15 * scale))}px Inter, sans-serif`;
  ctx.fillText('The long way home begins.', W / 2, y + 37, width - 24);
  ctx.restore();
}

function drawTrack() {
  const trackY = H * 0.8;
  ctx.fillStyle = '#79566e';
  ctx.fillRect(0, trackY, W, 7);
  ctx.fillStyle = '#bd8d79';
  const offset = -(state.x % 42);
  for (let x = offset; x < W; x += 42) ctx.fillRect(x, trackY + 7, 25, 9);
}

function drawStops() {
  const trackY = H * 0.8;
  for (let i = state.nextStop; i < passengers.length; i++) {
    const screenX = stopX(i) - state.x + trainScreenX();
    if (screenX < -360 || screenX > W + 360) continue;
    const glow = 0.36 + Math.sin(state.time * 1.7) * 0.08;
    ctx.fillStyle = `rgba(255,231,157,${glow})`;
    ctx.fillRect(screenX - 240, trackY - 7, 480, 15);
    ctx.fillStyle = '#fff5d9';
    ctx.fillRect(screenX - 3, trackY - 125, 6, 125);
    ctx.fillStyle = '#866486';
    ctx.font = `600 ${Math.max(15, 19 * scale)}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    const label = passengers[i].stop;
    const labelWidth = ctx.measureText(label).width + 24;
    ctx.beginPath();
    ctx.roundRect(screenX - labelWidth / 2, trackY - 158, labelWidth, 36, 12);
    ctx.fill();
    ctx.fillStyle = '#fffaf3';
    ctx.fillText(label, screenX, trackY - 135);

    const passenger = passengers[i];
    if (passenger.image.complete && passenger.image.naturalWidth) {
      const size = Math.max(70, 104 * scale);
      const bob = Math.sin(state.time * 1.5 + i) * 3;
      ctx.drawImage(passenger.image, screenX + 82 - size / 2, trackY - 48 - size + bob, size, size);
    }
  }
}

function drawStars() {
  for (const star of state.stars) {
    if (star.got) continue;
    const screenX = star.x - state.x + trainScreenX();
    if (screenX < -30 || screenX > W + 30) continue;
    const screenY = H * star.y + Math.sin(state.time * 1.3 + star.x) * 9;
    ctx.fillStyle = '#ffeaa7';
    ctx.shadowColor = '#fff1b9';
    ctx.shadowBlur = 11;
    ctx.font = `${Math.max(24, 30 * scale)}px serif`;
    ctx.textAlign = 'center';
    ctx.fillText('✦', screenX, screenY);
    ctx.shadowBlur = 0;
  }
}

function drawTrain() {
  const image = images.train;
  if (!image.complete || !image.naturalWidth) return;
  const width = 300 * scale;
  const height = width * image.naturalHeight / image.naturalWidth;
  const bounce = Math.sin(state.time * 7) * Math.min(state.speed, 2) * 0.65;
  const y = H * 0.8 - height + 6 + bounce;
  // The source art faces left; flip only the train sprite so it travels right.
  ctx.save();
  ctx.translate(trainScreenX(), 0);
  ctx.scale(-1, 1);
  ctx.drawImage(image, -width / 2, y, width, height);
  ctx.restore();

  const windows = [547, 602, 657, 712, 767];
  state.boarded.slice(0, windows.length).forEach((passenger, index) => {
    const windowWidth = (34 / image.naturalWidth) * width;
    const windowHeight = (66 / image.naturalHeight) * height;
    const windowCenterX = trainScreenX() + width / 2 - (windows[index] / image.naturalWidth) * width;
    const windowY = y + (119 / image.naturalHeight) * height;
    const inset = Math.max(0.6, scale * 1.5);
    const innerX = windowCenterX - windowWidth / 2 + inset;
    const innerY = windowY + inset;
    const innerWidth = windowWidth - inset * 2;
    const innerHeight = windowHeight - inset * 2;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(innerX, innerY, innerWidth, innerHeight, Math.min(4, innerWidth * 0.2));
    ctx.clip();
    if (passenger.image.complete && passenger.image.naturalWidth) {
      const imageScale = Math.max(innerWidth / passenger.image.naturalWidth, innerHeight / passenger.image.naturalHeight);
      const drawWidth = passenger.image.naturalWidth * imageScale;
      const drawHeight = passenger.image.naturalHeight * imageScale;
      ctx.drawImage(passenger.image, innerX + (innerWidth - drawWidth) / 2, innerY + (innerHeight - drawHeight) / 2, drawWidth, drawHeight);
    } else {
      ctx.fillStyle = '#f8d98a';
      ctx.fillRect(innerX, innerY, innerWidth, innerHeight);
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(255,250,235,0.34)';
    ctx.fillRect(innerX + Math.max(1, innerWidth * 0.12), innerY + Math.max(1, innerHeight * 0.12), Math.max(1, innerWidth * 0.12), innerHeight * 0.68);
    if (state.currentEncounter?.companion === passenger) {
      const age = state.time - state.currentEncounter.triggeredAt;
      ctx.strokeStyle = `rgba(255,239,171,${0.66 + Math.sin(age * 10) * 0.22})`;
      ctx.lineWidth = Math.max(0.8, scale * 1.5);
      ctx.shadowColor = '#ffe8a2';
      ctx.shadowBlur = 7 * Math.max(0.6, scale);
      ctx.beginPath();
      ctx.roundRect(innerX - 1, innerY - 1, innerWidth + 2, innerHeight + 2, Math.min(5, innerWidth * 0.24));
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  });
}

function drawSparkles() {
  for (const particle of state.sparkles) {
    const bright = particle.glow;
    const size = particle.size || 3;
    ctx.fillStyle = `hsla(${particle.hue},${bright ? 96 : 75}%,${bright ? 93 : 82}%,${particle.life})`;
    ctx.shadowColor = bright ? `hsla(${particle.hue},100%,88%,${particle.life})` : 'transparent';
    ctx.shadowBlur = bright ? size * 3.2 : 0;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, size + (1 - particle.life) * size * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function drawFeedbackEffects() {
  for (const flash of state.hitFlashes) {
    const age = state.time - flash.startedAt;
    const progress = Math.max(0, Math.min(1, age / flash.duration));
    const radius = (12 + progress * 56) * Math.max(0.72, scale);
    ctx.save();
    ctx.globalAlpha = (1 - progress) * 0.8;
    ctx.strokeStyle = `hsla(${flash.hue}, 100%, 91%, 0.95)`;
    ctx.lineWidth = Math.max(1.2, 3 * (1 - progress));
    ctx.shadowColor = `hsla(${flash.hue}, 100%, 86%, 0.9)`;
    ctx.shadowBlur = 14 * (1 - progress);
    ctx.beginPath();
    ctx.arc(flash.x, flash.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const popup of state.floatingPopups) {
    const age = state.time - popup.startedAt;
    const progress = Math.max(0, Math.min(1, age / 1.05));
    const easedRise = smoothStep01(progress);
    ctx.save();
    ctx.globalAlpha = Math.min(1, age / 0.08, (1 - progress) * 1.5);
    ctx.fillStyle = `hsl(${popup.hue}, 90%, 90%)`;
    ctx.shadowColor = `hsla(${popup.hue}, 95%, 78%, 0.8)`;
    ctx.shadowBlur = 10;
    ctx.font = `700 ${Math.max(12, Math.min(16, 15 * scale))}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(popup.text, popup.x, popup.y - easedRise * 30);
    ctx.restore();
  }
}

function drawButton(rect, label, active, color) {
  ctx.save();
  ctx.fillStyle = active ? '#fff9eb' : color;
  ctx.globalAlpha = 0.96;
  ctx.shadowColor = 'rgba(42,30,55,0.22)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 18);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = active ? '#f6dcaa' : 'rgba(255,250,245,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = active ? color : '#fffaf5';
  ctx.font = `700 ${Math.max(16, 19 * scale)}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 7);
  ctx.restore();
}

function drawPauseControl() {
  const pause = pauseButton();
  ctx.fillStyle = 'rgba(93,67,91,0.78)';
  ctx.beginPath();
  ctx.roundRect(pause.x, pause.y, pause.w, pause.h, 13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,250,245,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#fffaf5';
  ctx.font = '21px serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.paused ? '▶' : 'Ⅱ', pause.x + pause.w / 2, pause.y + pause.h / 2 + 7);
}

function drawDriveControls() {
  const controls = controlButtons();
  const height = controls.go.h;
  const drawDriveButton = (rect, label, hint, active, base, pressed) => {
    ctx.save();
    ctx.fillStyle = active ? pressed : base;
    ctx.shadowColor = 'rgba(55,39,68,0.28)';
    ctx.shadowBlur = active ? 5 : 12;
    ctx.shadowOffsetY = active ? 1 : 4;
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 17);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = active ? '#fff7e5' : 'rgba(255,250,245,0.62)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fffaf5';
    ctx.font = `800 ${Math.max(15, Math.min(19, 18 * scale))}px Inter, sans-serif`;
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + height * 0.48);
    ctx.fillStyle = 'rgba(255,250,245,0.82)';
    ctx.font = `600 ${Math.max(9, Math.min(11, 11 * scale))}px Inter, sans-serif`;
    ctx.fillText(hint, rect.x + rect.w / 2, rect.y + height * 0.77);
    ctx.restore();
  };
  drawDriveButton(controls.brake, 'BRAKE', 'HOLD TO SLOW', state.brakeHeld, '#856a91', '#6d567d');
  drawDriveButton(controls.go, 'GO  ›', 'HOLD TO ROLL', state.goHeld, '#b7837d', '#986972');
}

function drawHud() {
  if (!state.ended) {
    const mute = muteButton();
    ctx.fillStyle = 'rgba(93,67,91,0.72)';
    ctx.beginPath();
    ctx.roundRect(mute.x, mute.y, mute.w, mute.h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,250,245,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#fffaf5';
    ctx.font = '22px serif';
    ctx.textAlign = 'center';
    ctx.fillText(muted ? '🔇' : '🔊', mute.x + mute.w / 2, mute.y + mute.h * 0.65);
  }
  if (state.started && !state.ended) drawPauseControl();
  if (!state.started || state.ended) return;

  const boxWidth = Math.min(350, W * 0.62, pauseButton().x - 22);
  const box = { x: 12, y: 12, w: boxWidth, h: 76 };
  ctx.fillStyle = 'rgba(73,56,82,0.78)';
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 16);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fffaf2';
  ctx.font = `700 ${Math.max(11, Math.min(13, 13 * scale))}px Inter, sans-serif`;
  ctx.fillText(`✦ ${state.starsCollected}/${state.stars.length} STARS  ·  ${state.score} PTS`, box.x + 12, box.y + 21, box.w - 24);
  ctx.fillStyle = '#f4d9a8';
  ctx.font = `600 ${Math.max(10, Math.min(12, 12 * scale))}px Inter, sans-serif`;
  ctx.fillText(`${state.boarded.length}/${passengers.length} PASSENGERS ABOARD`, box.x + 12, box.y + 43, box.w - 24);
  ctx.fillStyle = '#f7dca6';
  ctx.font = `600 ${Math.max(10, Math.min(12, 12 * scale))}px Inter, sans-serif`;
  let destination;
  let stationApproach = state.arrival ? 1 : 0;
  if (state.dialog) {
    destination = `Story time: ${state.dialog.passenger.name}`;
  } else if (state.arrival) {
    destination = `Welcome: ${state.arrival.passenger.stop}`;
  } else if (state.nextStop < passengers.length) {
    const nextPassenger = passengers[state.nextStop];
    const distanceToGlow = stopX(state.nextStop) - frontOffset() - state.x - 240;
    stationApproach = Math.max(0, Math.min(1, 1 - distanceToGlow / 1100));
    destination = distanceToGlow < 1100
      ? `Brake for ${nextPassenger.stop}`
      : `Next: ${nextPassenger.stop}`;
  } else {
    destination = 'All passengers aboard';
  }
  ctx.fillText(destination, box.x + 12, box.y + 65, box.w - 24);
  if (!state.dialog && state.nextStop < passengers.length) {
    const barX = box.x + 12;
    const barY = box.y + 71;
    const barWidth = box.w - 24;
    ctx.fillStyle = 'rgba(255,250,245,0.2)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barWidth, 3, 2);
    ctx.fill();
    if (stationApproach > 0) {
      ctx.fillStyle = '#f8d98a';
      ctx.beginPath();
      ctx.roundRect(barX, barY, Math.max(3, barWidth * stationApproach), 3, 2);
      ctx.fill();
    }
  }

  if (!state.dialog && !state.arrival && !state.paused) drawDriveControls();
}

function drawStationFlourish(kind, x, y, radius, phase) {
  const pulse = 1 + Math.sin(phase * 4) * 0.06;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = 'rgba(255,247,216,0.78)';
  ctx.fillStyle = 'rgba(255,246,215,0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius + 7 + Math.sin(phase * 3) * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (kind === 'mushrooms') {
    for (const mushroom of [
      { x: -13, height: 15, cap: '#c78eb4' },
      { x: 0, height: 23, cap: '#efc774' },
      { x: 14, height: 13, cap: '#a9d4b0' },
    ]) {
      ctx.fillStyle = '#fff0d7';
      ctx.beginPath();
      ctx.roundRect(mushroom.x - 2.5, -mushroom.height + 1, 5, mushroom.height, 2.5);
      ctx.fill();
      ctx.fillStyle = mushroom.cap;
      ctx.beginPath();
      ctx.ellipse(mushroom.x, -mushroom.height, 8, 5.5, 0, Math.PI, Math.PI * 2);
      ctx.quadraticCurveTo(mushroom.x + 8, -mushroom.height + 2, mushroom.x, -mushroom.height + 2);
      ctx.quadraticCurveTo(mushroom.x - 8, -mushroom.height + 2, mushroom.x - 8, -mushroom.height);
      ctx.fill();
      ctx.fillStyle = '#fff8e9';
      ctx.beginPath();
      ctx.arc(mushroom.x - 2, -mushroom.height - 1, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'pond') {
    ctx.strokeStyle = '#b9f1ed';
    for (let ring = 0; ring < 3; ring++) {
      const rx = 8 + ring * 5 + Math.sin(phase * 3 + ring) * 2;
      ctx.beginPath();
      ctx.ellipse(0, 3, rx, 4 + ring * 1.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff3b0';
    ctx.font = '17px serif';
    ctx.textAlign = 'center';
    ctx.fillText('✦', 0, -8 - Math.sin(phase * 3) * 3);
    ctx.fillText('✧', -17, -4);
    ctx.fillText('✧', 17, -4);
  } else if (kind === 'canyon') {
    ctx.fillStyle = '#f5cc76';
    ctx.beginPath();
    ctx.arc(0, -3, 11, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffe5a0';
    for (let ray = 0; ray < 8; ray++) {
      const angle = Math.PI + (ray / 7) * Math.PI;
      const inner = 14;
      const outer = 20 + Math.sin(phase * 4 + ray) * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * inner, -3 + Math.sin(angle) * inner);
      ctx.lineTo(Math.cos(angle) * outer, -3 + Math.sin(angle) * outer);
      ctx.stroke();
    }
    ctx.fillStyle = '#c99582';
    ctx.beginPath();
    ctx.moveTo(-22, 13); ctx.lineTo(-17, 0); ctx.lineTo(-10, 8); ctx.lineTo(-5, 2);
    ctx.lineTo(4, 12); ctx.lineTo(14, 1); ctx.lineTo(22, 13); ctx.closePath();
    ctx.fill();
  } else if (kind === 'teacup') {
    ctx.strokeStyle = '#fff0da';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-12, -5); ctx.lineTo(-9, 12); ctx.quadraticCurveTo(0, 17, 9, 12); ctx.lineTo(12, -5);
    ctx.moveTo(12, -1); ctx.bezierCurveTo(25, -5, 23, 11, 10, 8);
    ctx.stroke();
    ctx.strokeStyle = '#f2bfd3';
    ctx.lineWidth = 1.8;
    for (let curl = -1; curl <= 1; curl++) {
      const sway = Math.sin(phase * 3 + curl) * 3;
      ctx.beginPath();
      ctx.moveTo(curl * 7, -9);
      ctx.bezierCurveTo(curl * 7 - 5, -15, curl * 7 + sway, -19, curl * 7, -24);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = '#9abc91';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-20, 8); ctx.quadraticCurveTo(0, 3, 18, -8);
    ctx.stroke();
    for (const leaf of [
      { x: -10, y: 4, angle: -0.6, color: '#9fca92' },
      { x: 2, y: 0, angle: 0.7, color: '#b5d794' },
      { x: 13, y: -6, angle: -0.55, color: '#e5b9cf' },
    ]) {
      ctx.save();
      ctx.translate(leaf.x, leaf.y);
      ctx.rotate(leaf.angle + Math.sin(phase * 2) * 0.08);
      ctx.fillStyle = leaf.color;
      ctx.beginPath();
      ctx.ellipse(0, -5, 4, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawArrivalRitual() {
  const arrival = state.arrival;
  if (!arrival) return;
  const elapsed = state.time - arrival.startedAt;
  const fade = Math.max(0, Math.min(1, elapsed / 0.2, (2.35 - elapsed) / 0.35));
  const stationX = stopX(arrival.index) - state.x + trainScreenX();
  const beaconY = H * 0.8 - 84 * scale;
  const hue = arrival.passenger.arrival.hue;

  ctx.save();
  ctx.globalAlpha = fade;
  const flash = Math.max(0, 1 - elapsed / 0.55);
  if (flash > 0) {
    const glowRadius = 190 * Math.max(0.72, scale);
    const glow = ctx.createRadialGradient(stationX, beaconY, 0, stationX, beaconY, glowRadius);
    glow.addColorStop(0, `hsla(${hue}, 100%, 94%, ${0.72 * flash})`);
    glow.addColorStop(0.34, `hsla(${hue}, 100%, 86%, ${0.32 * flash})`);
    glow.addColorStop(1, `hsla(${hue}, 100%, 82%, 0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(stationX, beaconY, glowRadius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowColor = `hsla(${hue}, 100%, 88%, 0.85)`;
  ctx.shadowBlur = 16;
  for (let ring = 0; ring < 4; ring++) {
    const radius = (28 + ring * 20 + ((elapsed * 38 + ring * 17) % 54)) * Math.max(0.72, scale);
    ctx.strokeStyle = `hsla(${hue}, 100%, 91%, ${0.82 - ring * 0.13})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(stationX, beaconY, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.shadowBlur = 10;
  for (let spark = 0; spark < 8; spark++) {
    const angle = elapsed * 1.8 + spark * Math.PI / 4;
    const distance = 52 * Math.max(0.72, scale);
    ctx.fillStyle = `hsla(${hue}, 100%, 95%, ${0.95 - spark * 0.035})`;
    ctx.beginPath();
    ctx.arc(stationX + Math.cos(angle) * distance, beaconY + Math.sin(angle) * distance, 4 + Math.sin(elapsed * 5 + spark) * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;

  const width = Math.min(500, W - 24);
  const height = Math.min(144, H * 0.64);
  const x = (W - width) / 2;
  const y = Math.max(8, Math.min(H * 0.16, H - height - 12));
  const textWidth = Math.max(100, width - 76);
  const textX = x + width / 2 + 22;
  const iconX = x + 35;
  const iconY = y + height * 0.53;

  ctx.fillStyle = 'rgba(77,56,88,0.91)';
  ctx.strokeStyle = `hsla(${hue}, 72%, 82%, 0.9)`;
  ctx.lineWidth = 2;
  ctx.shadowColor = `hsla(${hue}, 78%, 80%, 0.32)`;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 22);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();

  drawStationFlourish(arrival.passenger.arrival.flourish, iconX, iconY, 17, elapsed);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8d98a';
  ctx.font = '700 10px Inter, sans-serif';
  ctx.fillText('A WARM WELCOME', textX, y + 20, textWidth);
  ctx.fillStyle = '#fffaf5';
  ctx.font = `700 ${Math.max(14, Math.min(18, 18 * scale))}px Inter, sans-serif`;
  ctx.fillText(arrival.passenger.stop, textX, y + 44, textWidth);
  ctx.fillStyle = '#f4ddeb';
  ctx.font = `500 ${Math.max(12, Math.min(14, 14 * scale))}px Inter, sans-serif`;
  wrapText(arrival.passenger.arrival.line, textX, y + 68, textWidth, 16);
  ctx.restore();
}

function drawPauseOverlay() {
  if (!state.paused) return;
  const panel = pauseOverlayLayout();

  // Keep the panorama bright and visible; only this compact ribbon is modal.
  ctx.fillStyle = 'rgba(43,34,56,0.08)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(91,62,96,0.92)';
  ctx.strokeStyle = '#f4dfc6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(panel.x, panel.y, panel.width, panel.height, 20);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8d98a';
  ctx.font = `${Math.max(19, Math.min(24, 23 * scale))}px Inter, sans-serif`;
  ctx.fillText('A Little Breather', W / 2, panel.y + panel.height * 0.29);
  ctx.fillStyle = '#fffaf5';
  ctx.font = `${Math.max(12, Math.min(15, 15 * scale))}px Inter, sans-serif`;
  ctx.fillText('P / Esc resumes · R starts a fresh journey', W / 2, panel.y + panel.height * 0.52, panel.width - 30);
  drawButton(pauseResumeButton(), 'RESUME', false, '#a77cae');
  drawButton(pauseRestartButton(), 'RESTART', false, '#b7837d');
}

function wrapText(text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lineHeight;
    } else {
      line = candidate;
    }
  }
  if (line) ctx.fillText(line, x, y);
}

function storyCardLayout(maxHeight = 430) {
  const width = Math.min(570, W * 0.92);
  const height = Math.min(maxHeight, H * 0.9);
  return { x: (W - width) / 2, y: (H - height) / 2, width, height };
}

function drawTitleScreen() {
  const card = storyCardLayout(430);
  const compact = card.height < 330;
  ctx.fillStyle = 'rgba(44,34,55,0.14)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(82,61,91,0.96)';
  ctx.strokeStyle = 'rgba(250,225,192,0.96)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(card.x, card.y, card.width, card.height, 26);
  ctx.fill();
  ctx.stroke();

  const badgeY = compact ? card.y + card.height * 0.11 : card.y + 38;
  const titleY = compact ? card.y + card.height * 0.27 : card.y + 84;
  const subtitleY = compact ? card.y + card.height * 0.37 : card.y + 111;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8d98a';
  ctx.font = '700 12px Inter, sans-serif';
  ctx.fillText('A LITTLE DREAM-TRAIN STORY', W / 2, badgeY);
  ctx.fillStyle = '#fffaf5';
  ctx.font = `700 ${Math.max(27, Math.min(38, 38 * scale))}px Inter, sans-serif`;
  ctx.fillText('Along for the Ride', W / 2, titleY, card.width - 36);
  ctx.fillStyle = '#f4cbdc';
  ctx.font = `500 ${Math.max(13, Math.min(16, 16 * scale))}px Inter, sans-serif`;
  ctx.fillText('Five friends. One lovely long way home.', W / 2, subtitleY, card.width - 38);

  ctx.fillStyle = 'rgba(255,250,245,0.9)';
  ctx.font = `${Math.max(13, Math.min(16, 16 * scale))}px Inter, sans-serif`;
  const intro = compact && card.height < 260
    ? 'Meet five friends; collect stars.'
    : 'Collect stars, meet five peculiar passengers, and share their stories.';
  wrapText(intro, W / 2, compact ? card.y + card.height * 0.47 : card.y + 153, card.width - 54, compact ? 18 : 21);
  ctx.fillStyle = '#f8d98a';
  ctx.font = `600 ${Math.max(12, Math.min(15, 15 * scale))}px Inter, sans-serif`;
  const controls = compact && card.height < 260
    ? 'Hold GO. BRAKE in the glow.'
    : compact ? 'Hold GO to roll; BRAKE in the station glow.'
      : 'Hold GO to roll; hold BRAKE to stop in each glowing station zone.';
  wrapText(controls, W / 2, compact ? card.y + card.height * 0.64 : card.y + 218, card.width - 54, compact ? 18 : 20);

  const buttonHeight = compact ? 42 : 46;
  const button = { x: W / 2 - Math.min(250, card.width - 56) / 2, y: card.y + card.height - (compact ? 62 : 72), w: Math.min(250, card.width - 56), h: buttonHeight };
  drawButton(button, 'START THE JOURNEY', false, '#b7837d');
  ctx.fillStyle = 'rgba(255,250,245,0.72)';
  ctx.font = '500 11px Inter, sans-serif';
  ctx.fillText('↑ / → GO · ↓ / ← BRAKE · P / Esc pause', W / 2, card.y + card.height - 8, card.width - 30);
  if (!compact && career.completedJourneys > 0) {
    ctx.fillStyle = 'rgba(255,250,245,0.7)';
    ctx.font = '500 10px Inter, sans-serif';
    ctx.fillText(`${career.completedJourneys} COMPLETED RIDES · ${career.lifetimeStars} LIFETIME STARS`, W / 2, card.y + 278, card.width - 36);
  }
}

function drawEndingCompanions(card) {
  const crew = state.boarded;
  if (!crew.length) return;
  const step = Math.min(58, (card.width - 80) / 4);
  const radius = Math.min(19, step * 0.38);
  const centerY = card.y + 210;

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8d98a';
  ctx.font = '700 10px Inter, sans-serif';
  ctx.fillText('YOUR TRAVELING COMPANIONS', W / 2, card.y + 184);

  crew.forEach((passenger, index) => {
    const x = W / 2 + (index - (crew.length - 1) / 2) * step;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, centerY, radius, 0, Math.PI * 2);
    ctx.clip();
    if (passenger.image.complete && passenger.image.naturalWidth) {
      ctx.drawImage(passenger.image, x - radius, centerY - radius, radius * 2, radius * 2);
    } else {
      ctx.fillStyle = 'rgba(255,250,245,0.16)';
      ctx.fill();
      ctx.fillStyle = '#fffaf5';
      ctx.font = '700 14px Inter, sans-serif';
      ctx.fillText(passenger.name[0], x, centerY + 5);
    }
    ctx.restore();

    ctx.strokeStyle = '#f4d9a4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, centerY, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,250,245,0.88)';
    ctx.font = '600 9px Inter, sans-serif';
    ctx.fillText(passenger.name.split(' ')[0], x, card.y + 240, step - 2);
  });
}

function drawEndingScreen() {
  const card = storyCardLayout(400);
  const compact = card.height < 330;
  const tiny = card.height < 250;
  ctx.fillStyle = 'rgba(44,34,55,0.16)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(82,61,91,0.96)';
  ctx.strokeStyle = 'rgba(250,225,192,0.96)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(card.x, card.y, card.width, card.height, 26);
  ctx.fill();
  ctx.stroke();

  const glowAlpha = 0.13 + Math.sin(state.time * 1.35) * 0.025;
  const glow = ctx.createRadialGradient(W / 2, card.y + 86, 0, W / 2, card.y + 86, Math.min(card.width * 0.62, 250));
  glow.addColorStop(0, `rgba(255,220,153,${glowAlpha})`);
  glow.addColorStop(1, 'rgba(255,220,153,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(card.x, card.y, card.width, card.height);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8d98a';
  ctx.font = '700 12px Inter, sans-serif';
  ctx.fillText('THE LAST STOP', W / 2, compact ? card.y + card.height * 0.12 : card.y + 40);
  ctx.fillStyle = '#fffaf5';
  ctx.font = `700 ${Math.max(28, Math.min(38, 38 * scale))}px Inter, sans-serif`;
  ctx.fillText('Home, Together', W / 2, compact ? card.y + card.height * 0.28 : card.y + 89);
  if (!tiny) {
    ctx.fillStyle = '#f4cbdc';
    ctx.font = `500 ${Math.max(13, Math.min(17, 17 * scale))}px Inter, sans-serif`;
    ctx.fillText('The little tree was just the right height for a hug.', W / 2, compact ? card.y + card.height * 0.39 : card.y + 119, card.width - 42);
  }

  ctx.fillStyle = 'rgba(255,250,245,0.9)';
  ctx.font = `${Math.max(13, Math.min(16, 16 * scale))}px Inter, sans-serif`;
  const endingLine = tiny
    ? card.width < 260 ? 'Everyone is home.' : 'The whole crew is home together.'
    : compact ? card.width < 300 ? 'Home, all together.' : 'All five friends are home together.'
      : 'Five friends climbed aboard, traded stories, and found their way home together.';
  wrapText(endingLine, W / 2, tiny ? card.y + card.height * 0.42 : compact ? card.y + card.height * 0.49 : card.y + 147, card.width - 56, 22);

  if (card.height >= 400) drawEndingCompanions(card);

  const statBoxHeight = tiny ? 36 : compact ? 48 : 64;
  const statBoxY = tiny ? card.y + card.height - 86
    : compact ? card.y + card.height - 112 : card.y + card.height - 154;
  ctx.fillStyle = 'rgba(255,250,245,0.11)';
  ctx.beginPath();
  ctx.roundRect(card.x + 26, statBoxY, card.width - 52, statBoxHeight, 15);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8d98a';
  ctx.font = `700 ${tiny ? 11 : 13}px Inter, sans-serif`;
  ctx.fillText(`✦ ${state.starsCollected} STARS  ·  ${state.score} POINTS`, W / 2, statBoxY + (tiny ? 23 : 19), card.width - 76);
  if (!compact) {
    ctx.fillStyle = 'rgba(255,250,245,0.9)';
    ctx.font = '600 10px Inter, sans-serif';
    ctx.fillText(`${state.boarded.length} FRIENDS HOME TOGETHER`, W / 2, statBoxY + 37, card.width - 76);
    ctx.fillStyle = 'rgba(255,250,245,0.72)';
    ctx.font = '500 9px Inter, sans-serif';
    ctx.fillText(`JOURNEY ${career.completedJourneys}  ·  BEST ${career.bestScore} PTS`, W / 2, statBoxY + 55, card.width - 76);
  }

  const buttonHeight = compact ? 42 : 46;
  const buttonY = tiny ? card.y + card.height - 48
    : card.y + card.height - (compact ? 62 : 72);
  const button = { x: W / 2 - Math.min(250, card.width - 56) / 2, y: buttonY, w: Math.min(250, card.width - 56), h: buttonHeight };
  drawButton(button, 'RIDE AGAIN', false, '#b7837d');
}

function panelLayout(hasChoices = false) {
  const width = Math.min(W * 0.92, 790);
  const compact = W < 520;
  const height = hasChoices
    ? Math.min(H * 0.9, 460)
    : Math.min(H * (compact ? 0.78 : 0.53), compact ? 400 : 340);
  return {
    x: (W - width) / 2,
    y: Math.max(10, (H - height) / 2 - (hasChoices ? 0 : 18)),
    width,
    height,
  };
}

function dialogChoiceButtons() {
  const { x, y, width, height } = panelLayout(true);
  const buttonHeight = Math.max(36, Math.min(44, H * 0.09));
  const gap = 8;
  const firstY = y + height - 16 - buttonHeight * 2 - gap;
  return [0, 1].map((index) => ({
    x: x + 18,
    y: firstY + index * (buttonHeight + gap),
    w: width - 36,
    h: buttonHeight,
  }));
}

function drawPanel(title, body, portrait, footer, progress = null, reaction = null, choices = null) {
  const { x, y, width: panelWidth, height: panelHeight } = panelLayout(Boolean(choices));
  ctx.fillStyle = 'rgba(91,62,96,0.94)';
  ctx.strokeStyle = '#f6dfc8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, panelWidth, panelHeight, 23);
  ctx.fill();
  ctx.stroke();

  let textX = x + 28;
  const hasPortrait = portrait && portrait.complete && portrait.naturalWidth && panelWidth > 430;
  if (hasPortrait) {
    const size = Math.min(panelHeight - 54, 190);
    ctx.drawImage(portrait, x + 22, y + (panelHeight - size) / 2, size, size);
    textX = x + size + 40;
  }

  const fontSize = Math.max(15, Math.min(21, 19 * scale));
  const maxTextWidth = x + panelWidth - textX - 26;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4cbdc';
  ctx.font = '700 10px Inter, sans-serif';
  ctx.fillText('A LITTLE STORY FOR THE ROAD', textX, y + 23);
  ctx.fillStyle = '#f8d98a';
  ctx.font = `700 ${Math.max(19, 24 * scale)}px Inter, sans-serif`;
  ctx.fillText(title, textX, y + 51);
  ctx.fillStyle = '#fffaf5';
  ctx.font = `${fontSize}px Inter, sans-serif`;
  wrapText(body, textX, y + 91, maxTextWidth, fontSize * 1.42);

  if (choices) {
    const buttons = dialogChoiceButtons();
    ctx.fillStyle = '#f8d98a';
    ctx.font = `600 ${Math.max(13, Math.min(16, 15 * scale))}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(choices.prompt, W / 2, buttons[0].y - 12, panelWidth - 40);
    choices.options.forEach((option, index) => {
      const button = buttons[index];
      ctx.fillStyle = '#f5dfc5';
      ctx.beginPath();
      ctx.roundRect(button.x, button.y, button.w, button.h, 15);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,250,245,0.72)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#684f70';
      ctx.font = `600 ${Math.max(13, Math.min(16, 15 * scale))}px Inter, sans-serif`;
      ctx.fillText(option.label, button.x + button.w / 2, button.y + button.h / 2 + 5, button.w - 24);
    });
  } else {
    ctx.fillStyle = '#f3c7dd';
    ctx.font = `${Math.max(13, 15 * scale)}px Inter, sans-serif`;
    ctx.fillText('The train can wait · Tap / Enter when ready', textX, y + panelHeight - 21, maxTextWidth);
  }

  if (progress && !choices) {
    const dotsY = y + panelHeight - 43;
    const dotSpacing = 13;
    const start = x + panelWidth - 30 - progress.total * dotSpacing;
    for (let i = 0; i < progress.total; i++) {
      ctx.fillStyle = i === progress.current ? '#f8d98a' : 'rgba(255,250,245,0.38)';
      ctx.beginPath();
      ctx.arc(start + i * dotSpacing, dotsY, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (reaction) {
    const age = state.time - reaction.at;
    const pop = Math.min(1, age / 0.16);
    const fade = Math.max(0, 1 - age / 1.8);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(x + panelWidth - 35, y + 36);
    ctx.scale(0.82 + pop * 0.18, 0.82 + pop * 0.18);
    ctx.fillStyle = '#fff3d6';
    ctx.shadowColor = 'rgba(255,230,161,0.8)';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#84617c';
    ctx.font = '23px serif';
    ctx.textAlign = 'center';
    ctx.fillText(reaction.icon, 0, 8);
    ctx.restore();
  }
}

function draw() {
  ctx.save();
  const shakeRemaining = state.shakeUntil - state.time;
  if (!state.paused && shakeRemaining > 0) {
    const easedShake = Math.min(1, shakeRemaining / 0.2);
    const strength = state.shakeStrength * easedShake * easedShake;
    ctx.translate(Math.sin(state.time * 86) * strength, Math.cos(state.time * 97) * strength * 0.72);
  }
  drawBackground();
  drawDreamEncounters();
  drawStars();
  drawStops();
  drawTrack();
  drawPassingFriends();
  drawTrain();
  drawSparkles();
  drawFeedbackEffects();
  ctx.restore();
  drawHud();
  drawEncounterCaption();
  drawDepartureGreeting();

  if (!state.started) {
    drawTitleScreen();
  } else if (state.dialog) {
    const dialog = state.dialog;
    const choice = dialog.passenger.choice;
    let progressCurrent = dialog.line;
    if (dialog.choicePending) progressCurrent = choice.afterLine + 1;
    else if (dialog.responseLine) progressCurrent = choice.afterLine + 2;
    else if (dialog.choiceMade && dialog.line > choice.afterLine) progressCurrent += 2;
    drawPanel(
      dialog.passenger.name,
      dialog.responseLine || dialog.passenger.lines[dialog.line],
      dialog.passenger.image,
      dialog.choicePending ? '' : 'The train can wait · Tap / Enter when ready',
      { current: progressCurrent, total: dialog.passenger.lines.length + 2 },
      dialog.reaction,
      dialog.choicePending ? choice : null,
    );
  } else if (state.ended) {
    drawEndingScreen();
  }
  if (state.dialog) drawPauseControl();
  if (state.arrival) drawArrivalRitual();
  drawPauseOverlay();
  if (state.paused) drawPauseControl();
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
