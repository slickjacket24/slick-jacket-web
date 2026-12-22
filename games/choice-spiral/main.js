import { QUESTIONS, QUESTION_CATEGORIES, TRAITS, TRAIT_READS, ARCHETYPES } from './questions.js';
import { SpiralAudio } from './audio.js';

const TOTAL = 20;
const SAVE_VERSION = 2;
const SAVE_KEY = 'choice-spiral-progress-v2';
const MUTE_KEY = 'choice-spiral-muted-v1';
const TRAIT_KEYS = Object.keys(TRAITS);
// A fixed rhythm gives every run ten quick and ten deep choices, while answers adapt the topic.
const DEPTH_SEQUENCE = [false, true, false, true, true, false, false, true, false, true, true, false, true, false, true, false, false, true, true, false];
const root = document.getElementById('game-container');
const muteButton = document.getElementById('mute');
const pauseButton = document.getElementById('pause');
const music = new Audio('assets/audio/ambient-loop.mp3');
music.loop = true;
music.volume = 0.4;
const sfx = new SpiralAudio();

function playSfx(kind, variant = 0) {
  try {
    sfx.play(kind, variant);
  } catch {
    // Audio is optional and must never interrupt the choice loop.
  }
}

let muted = readMuteSetting();
let scores = Object.fromEntries(TRAIT_KEYS.map((key) => [key, 0]));
let possibleScores = Object.fromEntries(TRAIT_KEYS.map((key) => [key, 0]));
let used = new Set();
let history = [];
let current = null;
let startTime = 0;
let answered = false;
let paused = false;
let pausedAt = 0;
let musicWasPlaying = false;
let runActive = false;
let savedRun = null;

function readMuteSetting() {
  try {
    return window.localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

function storeMuteSetting() {
  try {
    window.localStorage.setItem(MUTE_KEY, String(muted));
  } catch {
    // Sound preferences are optional when browser storage is unavailable.
  }
}

function syncMuteButton() {
  music.muted = muted;
  sfx.setMuted(muted);
  muteButton.setAttribute('aria-pressed', String(muted));
  muteButton.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
  muteButton.title = muted ? 'Unmute sound' : 'Mute sound';
  muteButton.querySelector('.control-icon').textContent = muted ? '×' : '♫';
  muteButton.querySelector('.control-label').textContent = muted ? 'Sound off' : 'Sound on';
}

muteButton.addEventListener('click', () => {
  muted = !muted;
  syncMuteButton();
  storeMuteSetting();
  if (!muted) {
    sfx.unlock();
    playSfx('click');
  }
});

pauseButton.addEventListener('click', pauseGame);

function focusPanel(selector = '.panel') {
  root.querySelector(selector)?.focus({ preventScroll: true });
}

function resetScores() {
  scores = Object.fromEntries(TRAIT_KEYS.map((key) => [key, 0]));
  possibleScores = Object.fromEntries(TRAIT_KEYS.map((key) => [key, 0]));
}

function isPlayableQuestion(question) {
  return Boolean(
    question &&
    typeof question.text === 'string' &&
    typeof question.category === 'string' &&
    Array.isArray(question.options) &&
    question.options.length > 0 &&
    question.options.every((option) => option && typeof option.text === 'string' && option.fx && typeof option.fx === 'object')
  );
}

function normalizedSignal(question, answer, key) {
  const values = question.options.map((option) => option.fx[key] || 0);
  const lowest = Math.min(...values);
  const range = Math.max(...values) - lowest;
  return range > 0 ? ((answer.fx[key] || 0) - lowest) / range : null;
}

function applyAnswerScore(question, answer) {
  for (const key of TRAIT_KEYS) {
    const signal = normalizedSignal(question, answer, key);
    if (signal !== null) {
      scores[key] += signal;
      possibleScores[key] += 1;
    }
  }
}

function rankSignals(entries) {
  return TRAIT_KEYS.map((key) => {
    let total = 0;
    let opportunities = 0;
    let signals = 0;
    for (const entry of entries) {
      const value = normalizedSignal(entry.question, entry.answer, key);
      if (value === null) continue;
      total += value;
      opportunities += 1;
      if (value > 0) signals += 1;
    }
    return { key, percent: opportunities ? (total / opportunities) * 100 : 0, opportunities, signals };
  }).sort((a, b) => b.percent - a.percent || b.signals - a.signals || TRAIT_KEYS.indexOf(a.key) - TRAIT_KEYS.indexOf(b.key));
}

function strongestTrait(fx) {
  return TRAIT_KEYS.reduce((best, key) => fx[key] > (fx[best] || 0) ? key : best, TRAIT_KEYS[0]);
}

// Save stable question/option indexes rather than copying game content into storage.
function saveProgress() {
  if (!runActive) return;
  try {
    const state = {
      version: SAVE_VERSION,
      currentIndex: current ? QUESTIONS.indexOf(current) : -1,
      history: history.map((entry) => ({
        questionIndex: QUESTIONS.indexOf(entry.question),
        answerIndex: entry.question.options.indexOf(entry.answer),
        seconds: entry.seconds,
      })),
    };
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // The run remains playable if localStorage is full, blocked, or unavailable.
  }
}

function clearProgress() {
  try {
    window.localStorage.removeItem(SAVE_KEY);
  } catch {
    // Clearing a save is best-effort; it must never block a new run.
  }
}

function readSavedProgress() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const state = JSON.parse(raw);
    if (state.version !== SAVE_VERSION || !Array.isArray(state.history) || state.history.length > TOTAL) return null;

    const seen = new Set();
    const restoredHistory = [];
    for (const item of state.history) {
      if (!Number.isInteger(item.questionIndex) || !Number.isInteger(item.answerIndex)) return null;
      const question = QUESTIONS[item.questionIndex];
      if (!isPlayableQuestion(question) || seen.has(item.questionIndex) || !question.options[item.answerIndex]) return null;
      seen.add(item.questionIndex);
      restoredHistory.push({
        question,
        answer: question.options[item.answerIndex],
        seconds: Number.isFinite(item.seconds) ? Math.max(0, item.seconds) : 0,
        deep: question.deep,
      });
    }

    let currentIndex = Number.isInteger(state.currentIndex) ? state.currentIndex : -1;
    if (restoredHistory.length >= TOTAL || currentIndex < 0 || currentIndex >= QUESTIONS.length || seen.has(currentIndex) || !isPlayableQuestion(QUESTIONS[currentIndex])) {
      currentIndex = -1;
    }
    if (!restoredHistory.length && currentIndex < 0) return null;
    return { history: restoredHistory, currentIndex };
  } catch {
    clearProgress();
    return null;
  }
}

function showTitle() {
  current = null;
  answered = false;
  paused = false;
  pauseButton.hidden = true;
  const hasSave = Boolean(savedRun);
  const savedCount = savedRun?.history.length ?? 0;
  root.innerHTML = `<section class="panel panel--title" tabindex="-1" aria-labelledby="game-title">
    <div class="brand-mark" aria-hidden="true">C</div>
    <p class="eyebrow">A branching personality experiment</p>
    <h1 id="game-title">Choice <span class="accent">Spiral</span></h1>
    <p class="lede"><strong>Twenty choices.</strong> Ten quick instincts, ten deeper calls. Each answer nudges what comes next; your route ends with a playful read on the patterns you showed.</p>
    <div class="intro-meta" aria-label="Game details">
      <span class="meta-chip"><i class="chip-dot" aria-hidden="true"></i>20 choices</span>
      <span class="meta-chip"><i class="chip-dot" aria-hidden="true"></i>5 kinds of moments</span>
      <span class="meta-chip"><i class="chip-dot" aria-hidden="true"></i>Just for fun</span>
    </div>
    ${hasSave ? `<button class="opt opt--primary" id="resume" type="button"><span class="keycap" aria-hidden="true">↵</span><span class="option-copy">${savedCount >= TOTAL ? 'View your last result' : `Resume your spiral · ${savedCount}/${TOTAL}`}</span><span class="option-arrow" aria-hidden="true">↗</span></button><button class="text-button" id="start-fresh" type="button">Start a new spiral</button>` : `<button class="opt opt--primary" id="start" type="button"><span class="keycap" aria-hidden="true">↵</span><span class="option-copy">Begin your spiral</span><span class="option-arrow" aria-hidden="true">↗</span></button>`}
    <p class="keyboard-note">Choose with <kbd>1</kbd>–<kbd>3</kbd> · Pause with <kbd>P</kbd> or <kbd>Esc</kbd> · Sound is optional</p>
  </section>`;

  if (hasSave) {
    document.getElementById('resume').addEventListener('click', resumeSavedGame);
    document.getElementById('start-fresh').addEventListener('click', startGame);
  } else {
    document.getElementById('start').addEventListener('click', startGame);
  }
  focusPanel('.panel--title');
}

function startAudioFromGesture() {
  sfx.unlock();
  if (!muted) music.play().catch(() => {});
}

function startGame() {
  startAudioFromGesture();
  playSfx('click');
  savedRun = null;
  runActive = true;
  paused = false;
  answered = false;
  resetScores();
  used = new Set();
  history = [];
  current = pickNext(null);
  showQuestion();
}

function resumeSavedGame() {
  if (!savedRun) {
    startGame();
    return;
  }
  startAudioFromGesture();
  playSfx('resume');
  const restored = savedRun;
  savedRun = null;
  runActive = true;
  paused = false;
  answered = false;
  history = restored.history;
  used = new Set(history.map((entry) => QUESTIONS.indexOf(entry.question)));
  resetScores();
  for (const entry of history) applyAnswerScore(entry.question, entry.answer);
  current = restored.currentIndex >= 0 ? QUESTIONS[restored.currentIndex] : null;
  if (current) used.add(restored.currentIndex);

  if (history.length >= TOTAL) {
    showResults();
    return;
  }
  if (!current) current = pickNext(history.length ? history[history.length - 1].answer.fx : null);
  showQuestion();
}

function pickNext(lastFx) {
  const wantDeep = DEPTH_SEQUENCE[history.length];
  const unused = QUESTIONS
    .map((question, index) => ({ question, index }))
    .filter((entry) => !used.has(entry.index) && isPlayableQuestion(entry.question));
  const available = unused.filter((entry) => entry.question.deep === wantDeep);

  // If a future bank edit leaves a depth short, keep the run moving with a unique unused prompt.
  if (!available.length && unused.length) {
    const fallback = unused[Math.floor(Math.random() * unused.length)];
    used.add(fallback.index);
    return fallback.question;
  }

  const categoryCounts = Object.fromEntries(Object.keys(QUESTION_CATEGORIES).map((category) => [
    category,
    history.filter((entry) => entry.deep === wantDeep && entry.question.category === category).length,
  ]));
  const leastSeen = Math.min(...available.map(({ question }) => categoryCounts[question.category] ?? 0));
  let candidates = available.filter(({ question }) => (categoryCounts[question.category] ?? 0) === leastSeen);

  // Keep categories balanced, then use the last answer as a soft topical/trait cue.
  if (lastFx) {
    const lean = strongestTrait(lastFx);
    const related = candidates.filter(({ question }) => question.options.some((option) => (option.fx?.[lean] ?? 0) > 0));
    if (related.length) candidates = related;
  }

  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  if (!pick) throw new Error(`No unused choice remains for step ${history.length + 1}.`);
  used.add(pick.index);
  return pick.question;
}

function showQuestion() {
  const n = history.length + 1;
  const progress = Math.round((history.length / TOTAL) * 100);
  answered = false;
  paused = false;
  pauseButton.hidden = false;
  root.querySelector('#pause-layer')?.remove();
  root.innerHTML = `<section class="panel panel--question" tabindex="-1" aria-labelledby="question-text">
    <div class="hud"><span class="progress-label"><i class="live-dot" aria-hidden="true"></i>PATH IN PROGRESS</span><span class="counter">${String(n).padStart(2, '0')} <span>/ ${TOTAL}</span></span></div>
    <div class="progress-track" role="progressbar" aria-label="Choices completed" aria-valuemin="0" aria-valuemax="${TOTAL}" aria-valuenow="${history.length}"><div style="width:${progress}%"></div></div>
    <p class="question-tag ${current.deep ? 'deep' : 'quick'}"><span class="category-chip">${QUESTION_CATEGORIES[current.category]}</span><span class="tag-divider" aria-hidden="true">·</span><span>${current.deep ? 'DEEP DIVE · TAKE YOUR TIME' : 'GUT CHECK · QUICK PICK'}</span></p>
    <h1 class="q" id="question-text">${current.text}</h1>
    <div class="answers" role="group" aria-label="Choose an answer">
      ${current.options.map((option, index) => `<button class="opt" type="button" data-i="${index}" aria-label="Option ${index + 1}: ${option.text}"><span class="keycap" aria-hidden="true">${index + 1}</span><span class="option-copy">${option.text}</span><span class="option-arrow" aria-hidden="true">↗</span></button>`).join('')}
    </div>
    <div class="question-footer"><span><kbd>1–${current.options.length}</kbd> &nbsp;to choose</span><span class="depth-note">${history.length ? 'Your last answer nudged this one.' : 'First step in your spiral.'}</span></div>
  </section>`;
  root.querySelectorAll('.opt[data-i]').forEach((button) => {
    button.addEventListener('click', () => choose(Number(button.dataset.i)));
  });
  startTime = performance.now();
  saveProgress();
  focusPanel('.panel--question');
}

function choose(index) {
  if (answered || paused || !current) return;
  const option = current.options[index];
  if (!option) return;
  answered = true;
  const buttons = Array.from(root.querySelectorAll('.opt[data-i]'));
  buttons.forEach((button, buttonIndex) => {
    button.disabled = true;
    button.classList.add(buttonIndex === index ? 'is-selected' : 'is-unselected');
  });
  playSfx('answer', index);

  const seconds = Math.max(0, (performance.now() - startTime) / 1000);
  const answeredQuestion = current;
  applyAnswerScore(answeredQuestion, option);
  history.push({ question: answeredQuestion, answer: option, seconds, deep: answeredQuestion.deep });
  current = null;
  pauseButton.hidden = true;
  saveProgress();
  try {
    window.ProgressLogger?.logProgress?.('choice', { n: history.length });
  } catch {
    // Optional platform analytics must not prevent the next prompt from appearing.
  }
  if (history.length % 5 === 0 && history.length < TOTAL) playSfx('milestone');

  window.setTimeout(() => {
    if (history.length >= TOTAL) {
      showResults();
      return;
    }
    current = pickNext(option.fx);
    showQuestion();
    if (history.length % 5 === 0) showMilestoneToast();
  }, 190);
}

function showMilestoneToast() {
  const toast = document.createElement('div');
  toast.className = 'milestone-toast';
  toast.setAttribute('aria-hidden', 'true');
  toast.textContent = `${history.length} / ${TOTAL} · PATH MILESTONE`;
  root.append(toast);
  window.setTimeout(() => toast.remove(), 1150);
}

function pauseGame() {
  if (!current || answered || paused || history.length >= TOTAL) return;
  paused = true;
  pauseButton.hidden = true;
  pausedAt = performance.now();
  musicWasPlaying = !music.paused;
  music.pause();
  playSfx('pause');
  root.insertAdjacentHTML('beforeend', `<div class="pause-layer" id="pause-layer">
    <section class="panel pause-dialog" role="dialog" aria-modal="true" aria-labelledby="pause-title" tabindex="-1">
      <p class="eyebrow">PATH ON HOLD · ${history.length}/${TOTAL} COMPLETE</p>
      <h2 id="pause-title">Take a breath.</h2>
      <p class="pause-copy">Your choices are saved. Pausing will not count against your decision time.</p>
      <div class="pause-actions">
        <button class="opt opt--primary" id="resume-run" type="button"><span class="keycap" aria-hidden="true">▶</span><span class="option-copy">Resume your spiral</span></button>
        <button class="opt" id="restart-run" type="button"><span class="keycap" aria-hidden="true">↻</span><span class="option-copy">Restart this run</span></button>
      </div>
      <p class="pause-hint">Press <kbd>P</kbd> or <kbd>Esc</kbd> to resume</p>
    </section>
  </div>`);
  document.getElementById('resume-run').addEventListener('click', resumeGame);
  document.getElementById('restart-run').addEventListener('click', startGame);
  focusPanel('.pause-dialog');
}

function resumeGame() {
  if (!paused) return;
  startTime += Math.max(0, performance.now() - pausedAt);
  paused = false;
  root.querySelector('#pause-layer')?.remove();
  pauseButton.hidden = false;
  if (musicWasPlaying && !muted) music.play().catch(() => {});
  playSfx('resume');
  focusPanel('.panel--question');
}

function showResults() {
  current = null;
  answered = false;
  paused = false;
  runActive = false;
  pauseButton.hidden = true;
  clearProgress();
  savedRun = null;

  const ranked = TRAIT_KEYS.map((key) => ({
    key,
    percent: possibleScores[key] ? (scores[key] / possibleScores[key]) * 100 : 0,
    signals: history.filter((entry) => (normalizedSignal(entry.question, entry.answer, key) ?? 0) > 0).length,
  })).sort((a, b) => b.percent - a.percent || b.signals - a.signals || TRAIT_KEYS.indexOf(a.key) - TRAIT_KEYS.indexOf(b.key));

  const primary = ranked[0];
  const secondary = ranked[1];
  const archetype = ARCHETYPES[primary.key];
  const gap = Math.max(0, Math.round(primary.percent - secondary.percent));
  const patternNote = gap < 7
    ? `Your lead over ${TRAITS[secondary.key]} is only ${gap} points, so read this as a blend rather than a hard label.`
    : `Your clearest through-line was ${TRAITS[primary.key]}, with ${TRAITS[secondary.key]} as your next-strongest signal.`;
  const example = history.find((entry) => (normalizedSignal(entry.question, entry.answer, primary.key) ?? 0) > 0);
  const exampleText = example
    ? `When you faced “${example.question.text},” you chose “${example.answer.text}.”`
    : 'No single answer stood out for this trait; this result reflects a broader, more mixed pattern.';
  const quickEntries = history.filter((entry) => !entry.deep);
  const deepEntries = history.filter((entry) => entry.deep);
  const quickLead = rankSignals(quickEntries).find((entry) => entry.opportunities > 0);
  const deepLead = rankSignals(deepEntries).find((entry) => entry.opportunities > 0);
  const depthInsight = quickLead && deepLead
    ? quickLead.key === deepLead.key
      ? `Across these prompts, your quick instincts and considered choices both leaned toward ${TRAITS[quickLead.key]}.`
      : `Your quick instincts leaned toward ${TRAITS[quickLead.key]}, while your considered choices leaned toward ${TRAITS[deepLead.key]}. That shift is a pattern in this run, not a contradiction.`
    : 'Your quick and deep prompts brought out a broad mix of signals rather than one clear split.';
  const average = (entries) => entries.reduce((sum, entry) => sum + entry.seconds, 0) / Math.max(1, entries.length);
  const quickAverage = average(quickEntries);
  const deepAverage = average(deepEntries);
  const paceDifference = deepAverage - quickAverage;
  const paceText = Math.abs(paceDifference) < 0.75
    ? 'Your pace stayed about the same across quick and deep prompts.'
    : paceDifference > 0
      ? `You spent about ${paceDifference.toFixed(1)} seconds longer on deep prompts.`
      : `You spent about ${Math.abs(paceDifference).toFixed(1)} seconds longer on quick prompts.`;

  root.innerHTML = `<section class="panel panel--results" tabindex="-1" aria-labelledby="result-title">
    <div class="result-top">
      <div class="brand-mark" aria-hidden="true">C</div>
      <div><p class="eyebrow">Your spiral, decoded · 20/20</p><h1 id="result-title">${archetype.name}</h1></div>
    </div>
    <p class="result-lede">${archetype.text}</p>
    <div class="result-columns">
      <div class="result-readings">
        <div class="read-card"><p class="overline">A pattern, not a verdict</p><p>${patternNote} Across your choices, your strongest signal was <b>${TRAITS[primary.key]}</b> — ${TRAIT_READS[primary.key]}. Your next signal was <b>${TRAITS[secondary.key]}</b> — ${TRAIT_READS[secondary.key]}.</p></div>
        <div class="read-card"><p class="overline">${example ? 'A choice that fits your pattern' : 'How to read this result'}</p><p>${exampleText}</p></div>
        <div class="read-card"><p class="overline">Gut vs. reflection</p><p>${depthInsight}</p></div>
      </div>
      <div class="result-data">
        <div class="section-heading"><span>YOUR TRAIT SIGNALS</span><span>ALIGNED / AVAILABLE PROMPTS</span></div>
        <div class="traits">
          ${ranked.map(({ key, percent }) => `<div class="trait trait--${key}"><span class="trait-name">${TRAITS[key]}</span><div class="bar" role="progressbar" aria-label="${TRAITS[key]} signal" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(percent)}"><div style="width:${percent.toFixed(1)}%"></div></div><small>${percent.toFixed(0)}%</small></div>`).join('')}
        </div>
        <div class="section-heading"><span>YOUR DECISION PACE</span><span>AVERAGE TIME</span></div>
        <div class="pace-grid"><div class="pace-card"><span>Gut checks</span><strong>${quickAverage.toFixed(1)}<small> s</small></strong></div><div class="pace-card"><span>Deep dives</span><strong>${deepAverage.toFixed(1)}<small> s</small></strong></div></div>
        <p class="pace-copy">${paceText} Decision time is part of your story, not a score.</p>
        <div class="result-actions"><button class="opt run-again" id="again" type="button"><span class="keycap" aria-hidden="true">↻</span><span class="option-copy">Restart instantly</span><span class="option-arrow" aria-hidden="true">↗</span></button><p class="result-signoff">20 choices · 5 themes · a new path next time</p></div>
      </div>
    </div>
  </section>`;
  document.getElementById('again').addEventListener('click', startGame);
  playSfx('result');
  focusPanel('.panel--results');
}

window.addEventListener('keydown', (event) => {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  if (paused && key === 'tab') {
    const controls = Array.from(root.querySelectorAll('#pause-layer button:not(:disabled)'));
    const first = controls[0];
    const last = controls[controls.length - 1];
    const dialog = root.querySelector('.pause-dialog');
    const focusIsInside = controls.includes(document.activeElement);
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog || !focusIsInside)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog || !focusIsInside)) {
      event.preventDefault();
      first?.focus();
    }
    return;
  }
  if (key === 'escape' || key === 'p') {
    if (paused) {
      event.preventDefault();
      resumeGame();
      return;
    }
    if (current && !answered && history.length < TOTAL) {
      event.preventDefault();
      pauseGame();
      return;
    }
  }
  if (paused) return;
  const index = Number(event.key) - 1;
  if (index >= 0 && index < 3 && current && history.length < TOTAL && root.querySelector('.opt[data-i]')) {
    event.preventDefault();
    choose(index);
  }
});

window.addEventListener('pagehide', saveProgress);

syncMuteButton();
savedRun = readSavedProgress();
showTitle();
