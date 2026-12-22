import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { ANOMALY_CATALOG, EVIDENCE_THREADS, pickAct, resetActDeck } from './acts.js';

const container = document.getElementById('game-container');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio * 0.62, 0.85));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.24;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030403);
scene.fog = new THREE.FogExp2(0x070907, 0.025);
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 100);
const camViews = [
    { pos: [2.05, 2.55, 3.45], look: [0, 0.95, 0], name: 'ALLEY ENTRANCE / NORTH GATE' },
    { pos: [-3.1, 3.1, -4.8], look: [0, 1, 0], name: 'DUMPSTER / EAST WALL' },
    { pos: [0, 6, 0.5], look: [0, 0, 0], name: 'OVERHEAD / SERVICE LANE' },
    { pos: [0.4, 1.6, 3], look: [0, 1.05, 0], name: 'DELIVERY DOOR / CAMERA 04' }
];
const camShortNames = ['ENTRY', 'DUMPSTER', 'OVERHEAD', 'DOOR'];
const cameraTargetPosition = new THREE.Vector3(...camViews[0].pos);
const cameraTargetLook = new THREE.Vector3(...camViews[0].look);
const SHIFT_ACTS = 7;
const TOTAL_NIGHTS = 3;
const GRADE_ORDER = { A: 0, B: 1, C: 2, D: 3 };
const SAVE_KEY = 'watch-the-pizza-save-v2';
const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));
const CHAPTERS = [
    {
        title: 'THE ARRIVAL',
        shortTitle: 'FIRST CONTACT',
        time: '03:17 AM / BACK STREET',
        feed: 'FEED STATUS: UNSTABLE',
        briefing: 'An unregistered subject appeared in the alley at 03:17. No arrival is visible on the gate camera. Recover the seven incident recordings.',
        objective: 'Capture at least 4 clear frames',
        objectiveShort: 'CLEAR FRAMES',
        objectiveTarget: 4,
        objectiveMetric: 'clearFrames',
        evidenceThread: 'audience',
        startMinutes: 197,
        fogColor: 0x070907,
        fogDensity: 0.025,
        ambientColor: 0x56684d,
        ambientIntensity: 1.2,
        lampColor: 0xffaa55,
        finalCaption: 'the last recording is looking back.',
        finalTitle: 'FINAL TRANSMISSION'
    },
    {
        title: 'THE RETURN FEED',
        shortTitle: 'SECOND SIGNAL',
        time: '03:48 AM / SERVICE LANE',
        feed: 'FEED STATUS: DUPLICATING',
        briefing: 'The subject is back, but the timecode says this footage was recorded tomorrow. Dispatch wants every camera checked before the feed changes again.',
        objective: 'Manually inspect all 4 camera feeds',
        objectiveShort: 'OPERATOR FEEDS',
        objectiveTarget: 4,
        objectiveMetric: 'operatorCameras',
        evidenceThread: 'return-signal',
        startMinutes: 228,
        fogColor: 0x09120d,
        fogDensity: 0.032,
        ambientColor: 0x52634a,
        ambientIntensity: 1.05,
        lampColor: 0xffbd72,
        finalCaption: 'every camera has been recording the same room.',
        finalTitle: 'CAMERA ZERO'
    },
    {
        title: 'THE LAST OPERATOR',
        shortTitle: 'CASE CLOSURE',
        time: '04:12 AM / CONTROL CHANNEL',
        feed: 'FEED STATUS: OPERATOR UNKNOWN',
        briefing: 'The fourth camera is transmitting from inside the control room. Finish the case with a strong evidence chain. The subject is waiting for the operator.',
        objective: 'Finish with an A-grade evidence report',
        objectiveShort: 'CLEAR FRAMES',
        objectiveTarget: 6,
        objectiveMetric: 'clearFrames',
        evidenceThread: 'unlisted-guest',
        startMinutes: 252,
        fogColor: 0x100909,
        fogDensity: 0.04,
        ambientColor: 0x493a42,
        ambientIntensity: 0.95,
        lampColor: 0xd7a276,
        finalCaption: 'the operator is the final missing person.',
        finalTitle: 'THE LAST OPERATOR'
    }
];

function readSave() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); }
    catch { return {}; }
}

const previousSave = readSave() ?? {};
const preferences = {
    musicVolume: clamp01(previousSave.musicVolume ?? 0.34),
    effectsVolume: clamp01(previousSave.effectsVolume ?? 0.72),
    crtEnabled: previousSave.crtEnabled !== false,
    reducedFlashes: previousSave.reducedFlashes === true,
    muted: previousSave.muted === true,
    archive: Array.isArray(previousSave.archive) ? previousSave.archive.filter(id => ANOMALY_CATALOG.some(item => item.id === id)) : [],
    bestTime: Number.isFinite(previousSave.bestTime) ? previousSave.bestTime : null,
    bestGrade: ['A', 'B', 'C', 'D'].includes(previousSave.bestGrade) ? previousSave.bestGrade : null,
    bestEvidenceScore: Number.isFinite(previousSave.bestEvidenceScore) ? Math.max(0, previousSave.bestEvidenceScore) : 0,
    threadEvidence: Array.isArray(previousSave.threadEvidence) ? [...new Set(previousSave.threadEvidence.filter(id => EVIDENCE_THREADS.some(thread => thread.clues.includes(id))))] : [],
    currentNight: Number.isInteger(previousSave.currentNight) ? Math.max(1, Math.min(TOTAL_NIGHTS, previousSave.currentNight)) : 1
};
const getChapter = () => CHAPTERS[preferences.currentNight - 1];
const foundArchive = new Set(preferences.archive);
const threadEvidence = new Set(preferences.threadEvidence);
const resolvedThreads = new Set(EVIDENCE_THREADS.filter(thread => thread.clues.every(id => threadEvidence.has(id))).map(thread => thread.id));
const sessionThreadLinks = new Set();
let currentCam = 0;
let mixer = null;
let currentAnimationAction = null;
let requestedAnimation = 'Idle';
const animationActions = new Map();
let started = false;
let muted = preferences.muted;
let paused = false;
let activeAct = null;
let savedCam = 0;
let completedActs = 0;
let clearFrames = 0;
let precisionFrames = 0;
let freeWatch = false;
let shiftComplete = false;
let elapsed = 0;
let actTime = 0;
let noiseTick = 0;
let flickerTimer = 0;
let flickerEnd = 0;
const transientTimers = new Map();
let transientTimersPaused = false;
let sessionFinds = 0;
const operatorCamerasVisited = new Set([0]);
const sessionEntries = [];
let archiveReturn = 'game';
let settingsReturn = 'title';
let audioContext = null;
let hitStopRemaining = 0;
let shakeRemaining = 0;
let shakeDuration = 0;
let shakeStrength = 0;
let evidenceScore = 0;

function startTransientTimeout(name, timer) {
    timer.startedAt = performance.now();
    timer.id = window.setTimeout(() => {
        if (transientTimers.get(name) !== timer) return;
        transientTimers.delete(name);
        timer.callback();
    }, timer.remaining);
}

function clearTransientTimeout(name) {
    const timer = transientTimers.get(name);
    if (!timer) return;
    clearTimeout(timer.id);
    transientTimers.delete(name);
}

function setTransientTimeout(name, callback, delay) {
    clearTransientTimeout(name);
    const timer = { callback, remaining: Math.max(0, delay), startedAt: 0, id: null };
    transientTimers.set(name, timer);
    if (!transientTimersPaused) startTransientTimeout(name, timer);
}

function pauseTransientTimeouts() {
    if (transientTimersPaused) return;
    transientTimersPaused = true;
    const now = performance.now();
    for (const [name, timer] of transientTimers) {
        clearTimeout(timer.id);
        timer.remaining = Math.max(0, timer.remaining - (now - timer.startedAt));
        timer.id = null;
    }
}

function resumeTransientTimeouts() {
    if (!transientTimersPaused) return;
    transientTimersPaused = false;
    for (const [name, timer] of transientTimers) startTransientTimeout(name, timer);
}

const ui = {
    cam: document.getElementById('camlbl'),
    camname: document.getElementById('camname'),
    signal: document.getElementById('signal'),
    clock: document.getElementById('clock'),
    shift: document.getElementById('shift'),
    captionWrap: document.getElementById('caption-wrap'),
    captionLabel: document.getElementById('caption-label'),
    caption: document.getElementById('caption'),
    static: document.getElementById('static-flash'),
    impactFlash: document.getElementById('impact-flash'),
    floatPop: document.getElementById('float-pop'),
    scare: document.getElementById('scare'),
    title: document.getElementById('title-screen'),
    start: document.getElementById('start-button'),
    titleArchive: document.getElementById('title-archive-button'),
    titleSettings: document.getElementById('title-settings-button'),
    titleArchiveProgress: document.getElementById('title-archive-progress'),
    titleKicker: document.getElementById('title-kicker'),
    titleTime: document.getElementById('title-time'),
    titleFeedStatus: document.getElementById('title-feed-status'),
    chapterIndex: document.getElementById('chapter-index'),
    chapterTitle: document.getElementById('chapter-title'),
    chapterCopy: document.getElementById('chapter-copy'),
    chapterObjective: document.getElementById('chapter-objective'),
    objectiveHud: document.getElementById('objective-hud'),
    objectiveText: document.getElementById('objective-text'),
    threadText: document.getElementById('thread-text'),
    threadHud: document.getElementById('thread-hud'),
    threadBrief: document.getElementById('thread-brief'),
    threadBriefTitle: document.getElementById('thread-brief-title'),
    threadBriefCopy: document.getElementById('thread-brief-copy'),
    threadBoard: document.getElementById('thread-board'),
    threadResult: document.getElementById('thread-result'),
    doBtn: document.getElementById('do-button'),
    muteBtn: document.getElementById('mute-button'),
    pauseBtn: document.getElementById('pause-button'),
    caseBtn: document.getElementById('case-button'),
    archiveProgress: document.getElementById('archive-progress'),
    toast: document.getElementById('toast'),
    pause: document.getElementById('pause-screen'),
    resume: document.getElementById('resume-button'),
    pauseArchive: document.getElementById('pause-archive-button'),
    pauseSettings: document.getElementById('pause-settings-button'),
    restart: document.getElementById('restart-button'),
    archive: document.getElementById('archive-screen'),
    archiveGrid: document.getElementById('archive-grid'),
    archiveCount: document.getElementById('archive-count'),
    archiveExport: document.getElementById('archive-export-button'),
    archiveClose: document.getElementById('archive-close-button'),
    archiveBack: document.getElementById('archive-back-button'),
    settings: document.getElementById('settings-screen'),
    settingsClose: document.getElementById('settings-close-button'),
    settingsDone: document.getElementById('settings-done-button'),
    musicVolume: document.getElementById('music-volume'),
    musicValue: document.getElementById('music-value'),
    effectsVolume: document.getElementById('effects-volume'),
    effectsValue: document.getElementById('effects-value'),
    crtToggle: document.getElementById('crt-toggle'),
    flashToggle: document.getElementById('flash-toggle'),
    endScreen: document.getElementById('end-screen'),
    endCopy: document.getElementById('end-copy'),
    transmissionGrade: document.getElementById('transmission-grade'),
    sealScreen: document.getElementById('seal-screen'),
    sealGrid: document.getElementById('seal-grid'),
    sealStamp: document.getElementById('seal-stamp'),
    sealGrade: document.getElementById('seal-grade'),
    sealCopy: document.getElementById('seal-copy'),
    sealContinue: document.getElementById('seal-continue'),
    endKicker: document.getElementById('end-kicker'),
    endTitle: document.getElementById('end-title'),
    objectiveResult: document.getElementById('objective-result'),
    threadResult: document.getElementById('thread-result'),
    endStats: document.getElementById('end-stats'),
    precisionResult: document.getElementById('precision-result'),
    endStamp: document.getElementById('end-stamp'),
    nextShift: document.getElementById('next-shift-button'),
    replay: document.getElementById('replay-button'),
    continueBtn: document.getElementById('continue-button'),
    camButtons: [...document.querySelectorAll('[data-c]')]
};

function persist() {
    preferences.archive = [...foundArchive];
    preferences.threadEvidence = [...threadEvidence];
    preferences.muted = muted;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(preferences)); }
    catch { /* The game remains playable if storage is disabled or full. */ }
}

function formatTime(seconds) {
    if (!Number.isFinite(seconds)) return '--:--';
    const total = Math.max(0, Math.floor(seconds));
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function getThreadProgress(thread) {
    return thread.clues.filter(id => threadEvidence.has(id)).length;
}

function updateThreadHUD() {
    const linkedCount = resolvedThreads.size;
    ui.threadText.textContent = `${linkedCount} / ${EVIDENCE_THREADS.length}`;
    ui.threadHud.classList.toggle('complete', linkedCount === EVIDENCE_THREADS.length);
    ui.threadHud.setAttribute('aria-label', `${linkedCount} of ${EVIDENCE_THREADS.length} optional evidence threads linked`);
}

function updateThreadBrief() {
    const thread = EVIDENCE_THREADS.find(item => item.id === getChapter().evidenceThread);
    if (!thread) {
        ui.threadBrief.hidden = true;
        return;
    }
    ui.threadBrief.hidden = false;
    ui.threadBriefTitle.textContent = thread.title;
    const linked = resolvedThreads.has(thread.id);
    const clues = thread.clues.map(id => {
        const clue = ANOMALY_CATALOG.find(entry => entry.id === id);
        return `${clue.title} / CAM 0${clue.bestCamera + 1}`;
    }).join(' + ');
    ui.threadBriefCopy.textContent = linked
        ? `THREAD LINKED // ${thread.note}`
        : `TRACE ${getThreadProgress(thread)} / 2 // Log clear-angle frames from ${clues}. Timing is optional; incident recovery is never gated.`;
    ui.threadBrief.classList.toggle('linked', linked);
}

function recordThreadEvidence(act) {
    if (!act?.id || !act.cleanAngle || threadEvidence.has(act.id)) return '';
    threadEvidence.add(act.id);
    const newlyLinked = [];
    EVIDENCE_THREADS.forEach(thread => {
        if (!resolvedThreads.has(thread.id) && thread.clues.every(id => threadEvidence.has(id))) {
            resolvedThreads.add(thread.id);
            sessionThreadLinks.add(thread.id);
            newlyLinked.push(thread);
        }
    });
    persist();
    updateThreadHUD();
    if (newlyLinked.length) {
        updateArchiveDisplay();
        playSfx('pickup');
        updateThreadBrief();
        return `THREAD LINKED // ${newlyLinked.map(thread => thread.title).join(' + ')}`;
    }
    const thread = EVIDENCE_THREADS.find(item => item.clues.includes(act.id) && !resolvedThreads.has(item.id));
    if (thread) {
        const clue = ANOMALY_CATALOG.find(entry => entry.id === act.id);
        return `TRACE LOGGED // ${thread.title} // ${getThreadProgress(thread)} / 2 · ${clue.title}`;
    }
    return '';
}

function setScreen(screen, isOpen) {
    screen.classList.toggle('show', isOpen);
    screen.inert = !isOpen;
    screen.setAttribute('aria-hidden', String(!isOpen));
    screen.setAttribute('aria-modal', String(isOpen));
}

function updateArchiveDisplay() {
    const count = foundArchive.size;
    const archiveSealed = count === ANOMALY_CATALOG.length;
    const progress = `${String(count).padStart(2, '0')} / ${String(ANOMALY_CATALOG.length).padStart(2, '0')}`;
    ui.archiveGrid.classList.toggle('sealed', archiveSealed);
    ui.archiveGrid.setAttribute('aria-label', archiveSealed ? 'All fifteen recordings sealed in the completed archive' : 'Recovered anomalies');
    ui.archiveProgress.textContent = progress;
    ui.titleArchiveProgress.textContent = progress;
    ui.archiveCount.textContent = progress;
    ui.archiveGrid.replaceChildren();
    ui.threadBoard.replaceChildren();
    EVIDENCE_THREADS.forEach((thread, index) => {
        const progressValue = getThreadProgress(thread);
        const linked = resolvedThreads.has(thread.id);
        const card = document.createElement('article');
        card.className = `thread-entry${linked ? ' linked' : ''}`;
        card.setAttribute('role', 'listitem');
        const status = document.createElement('span');
        status.className = 'thread-status';
        status.textContent = `THREAD 0${index + 1} // ${linked ? 'LINKED' : `${progressValue} / 2 TRACES`}`;
        const title = document.createElement('strong');
        title.textContent = thread.title;
        const meter = document.createElement('div');
        meter.className = 'thread-meter';
        meter.setAttribute('role', 'progressbar');
        meter.setAttribute('aria-label', `${thread.title}: ${progressValue} of 2 clues captured at a clear angle`);
        meter.setAttribute('aria-valuemin', '0');
        meter.setAttribute('aria-valuemax', '2');
        meter.setAttribute('aria-valuenow', String(progressValue));
        const fill = document.createElement('span');
        fill.style.width = `${progressValue * 50}%`;
        meter.append(fill);
        const details = document.createElement('p');
        details.className = 'thread-details';
        details.textContent = thread.clues.map(id => {
            const clue = ANOMALY_CATALOG.find(entry => entry.id === id);
            return `${threadEvidence.has(id) ? 'LOGGED' : 'NEED'} // ${clue.title} / CAM 0${clue.bestCamera + 1}`;
        }).join(' · ');
        const note = document.createElement('p');
        note.className = 'thread-note';
        note.textContent = linked ? thread.note : 'ANNOTATION LOCKED // clear-angle evidence only; optional.';
        card.append(status, title, meter, details, note);
        ui.threadBoard.append(card);
    });
    ANOMALY_CATALOG.forEach((entry, index) => {
        const recovered = foundArchive.has(entry.id);
        const card = document.createElement('article');
        card.className = `archive-entry${recovered ? ' found' : ''}`;
        card.setAttribute('role', 'listitem');
        const number = document.createElement('span');
        number.className = 'archive-entry-num';
        number.textContent = `RECORDING ${String(index + 1).padStart(2, '0')} // ${archiveSealed ? 'SEALED' : recovered ? 'RECOVERED' : 'UNRESOLVED'}`;
        const title = document.createElement('strong');
        title.textContent = recovered ? entry.title : 'SIGNAL LOST';
        const report = document.createElement('p');
        report.textContent = recovered ? entry.report : 'No verified footage in the local archive.';
        card.append(number, title, report);
        if (recovered) {
            const angle = document.createElement('small');
            angle.className = 'archive-angle';
            angle.textContent = `BEST VIEW // CAM 0${entry.bestCamera + 1} ${camShortNames[entry.bestCamera]}`;
            card.append(angle);
            EVIDENCE_THREADS.filter(thread => resolvedThreads.has(thread.id) && thread.clues.includes(entry.id)).forEach(thread => {
                const annotation = document.createElement('p');
                annotation.className = 'archive-thread-note';
                annotation.textContent = `THREAD NOTE // ${thread.title}: ${thread.note}`;
                card.append(annotation);
            });
        }
        ui.archiveGrid.append(card);
    });
}

function exportCaseFile() {
    const lines = [
        'WATCH THE PIZZA // MISSING PERSONS UNIT',
        `FIELD REPORT // ${new Date().toLocaleString()}`,
        `ARCHIVE STATUS // ${foundArchive.size}/${ANOMALY_CATALOG.length} RECORDINGS RECOVERED`,
        `BEST SHIFT GRADE // ${preferences.bestGrade ?? 'UNRANKED'}`,
        `BEST EVIDENCE SCORE // ${String(preferences.bestEvidenceScore).padStart(2, '0')}`,
        `BEST RESPONSE TIME // ${formatTime(preferences.bestTime)}`,
        '',
        'CROSS-RECORD THREADS'
    ];
    for (const thread of EVIDENCE_THREADS) {
        const linked = resolvedThreads.has(thread.id);
        lines.push(`- ${thread.title} // ${linked ? 'LINKED' : `${getThreadProgress(thread)}/2 TRACES`}`);
        if (linked) lines.push(`  ${thread.note}`);
    }
    lines.push('', 'RECOVERED RECORDINGS');
    for (const entry of ANOMALY_CATALOG.filter(item => foundArchive.has(item.id))) {
        lines.push(`- ${entry.title}`, `  ${entry.report}`, `  BEST VIEW: CAM 0${entry.bestCamera + 1} / ${camShortNames[entry.bestCamera]}`);
        EVIDENCE_THREADS.filter(thread => resolvedThreads.has(thread.id) && thread.clues.includes(entry.id)).forEach(thread => lines.push(`  THREAD NOTE // ${thread.title}: ${thread.note}`));
        lines.push('');
    }
    const unresolved = ANOMALY_CATALOG.filter(item => !foundArchive.has(item.id));
    lines.push('UNRESOLVED SIGNALS');
    if (unresolved.length) unresolved.forEach((_, index) => lines.push(`- RECORDING ${String(ANOMALY_CATALOG.indexOf(unresolved[index]) + 1).padStart(2, '0')} // SIGNAL LOST`));
    else lines.push('- NONE // COMPLETE ARCHIVE');

    const file = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'watch-the-pizza-field-report.txt';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function updateSettingsDisplay() {
    ui.musicVolume.value = String(preferences.musicVolume);
    ui.effectsVolume.value = String(preferences.effectsVolume);
    ui.musicValue.value = `${Math.round(preferences.musicVolume * 100)}%`;
    ui.effectsValue.value = `${Math.round(preferences.effectsVolume * 100)}%`;
    ui.crtToggle.setAttribute('aria-pressed', String(preferences.crtEnabled));
    ui.crtToggle.textContent = preferences.crtEnabled ? 'ON' : 'OFF';
    ui.flashToggle.setAttribute('aria-pressed', String(preferences.reducedFlashes));
    ui.flashToggle.textContent = preferences.reducedFlashes ? 'ON' : 'OFF';
    document.body.classList.toggle('crt-off', !preferences.crtEnabled);
    document.body.classList.toggle('reduced-flashes', preferences.reducedFlashes);
}

function getObjectiveState() {
    const chapter = getChapter();
    const value = chapter.objectiveMetric === 'operatorCameras' ? operatorCamerasVisited.size : clearFrames;
    return { chapter, value, target: chapter.objectiveTarget, complete: value >= chapter.objectiveTarget };
}

function updateObjectiveHUD() {
    const { chapter, value, target, complete } = getObjectiveState();
    ui.objectiveText.textContent = `${chapter.objectiveShort} ${String(Math.min(value, target)).padStart(2, '0')} / ${String(target).padStart(2, '0')}`;
    ui.objectiveHud.classList.toggle('complete', complete);
    ui.objectiveHud.setAttribute('aria-label', `${chapter.objective}: ${complete ? 'complete' : `${value} of ${target}`}`);
    updateThreadHUD();
}

function updateChapterDisplay() {
    const chapter = getChapter();
    const nightLabel = String(preferences.currentNight).padStart(2, '0');
    ui.titleKicker.textContent = `MISSING PERSONS UNIT // CASE 07 // SHIFT ${nightLabel}`;
    ui.titleTime.textContent = chapter.time;
    ui.titleFeedStatus.textContent = chapter.feed;
    ui.chapterIndex.textContent = `SHIFT ${nightLabel} / ${String(TOTAL_NIGHTS).padStart(2, '0')}`;
    ui.chapterTitle.textContent = chapter.title;
    ui.chapterCopy.textContent = chapter.briefing;
    ui.chapterObjective.textContent = chapter.objective;
    updateThreadBrief();
    ui.start.textContent = `BEGIN NIGHT ${nightLabel}`;
    updateShiftHUD();
}

function updateShiftHUD() {
    const nightLabel = String(preferences.currentNight).padStart(2, '0');
    const incidentLabel = String(completedActs).padStart(2, '0');
    ui.shift.textContent = freeWatch
        ? `NIGHT ${nightLabel} · INC ${incidentLabel} · CLEAN ${String(clearFrames).padStart(2, '0')} · LIVE`
        : `NIGHT ${nightLabel} · INC ${incidentLabel}/${String(SHIFT_ACTS).padStart(2, '0')} · CLEAN ${String(clearFrames).padStart(2, '0')}`;
    updateObjectiveHUD();
}

ui.camButtons.forEach(button => { button.disabled = true; });
ui.doBtn.disabled = true;
ui.muteBtn.disabled = true;
ui.pauseBtn.disabled = true;
ui.caseBtn.disabled = true;
ui.title.inert = false;
ui.start.focus({ preventScroll: true });
updateArchiveDisplay();
updateSettingsDisplay();
updateChapterDisplay();

const music = new Audio('assets/audio/sinister-drone.mp3');
music.loop = true;
music.preload = 'auto';
music.volume = clamp01(preferences.musicVolume);
music.muted = muted;
const sting = new Audio('assets/audio/scare-sting.mp3');
sting.preload = 'auto';
sting.volume = clamp01(preferences.effectsVolume);
sting.muted = muted;

function applyAudioSettings() {
    music.volume = clamp01(preferences.musicVolume);
    sting.volume = clamp01(preferences.effectsVolume);
    music.muted = muted;
    sting.muted = muted;
}

function makeTexture(url, rx, ry) {
    const texture = new THREE.TextureLoader().load(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(rx, ry);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.LinearMipmapNearestFilter;
    return texture;
}

function addBox(width, height, depth, material, x, y, z, castShadow = false) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
}

function addBag(x, z, scale = 1) {
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.48, 7, 6), new THREE.MeshLambertMaterial({ color: 0x151b16 }));
    bag.scale.set(1.25 * scale, 0.72 * scale, 0.9 * scale);
    bag.position.set(x, 0.34 * scale, z);
    bag.rotation.y = (x + z) * 0.2;
    bag.castShadow = true;
    scene.add(bag);
    const tie = new THREE.Mesh(new THREE.ConeGeometry(0.12 * scale, 0.22 * scale, 5), new THREE.MeshLambertMaterial({ color: 0x222921 }));
    tie.position.set(x, 0.68 * scale, z);
    scene.add(tie);
}

function buildAlley() {
    const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(8, 24), new THREE.MeshLambertMaterial({ map: makeTexture('assets/alley-asphalt.webp', 5, 15) }));
    asphalt.rotation.x = -Math.PI / 2;
    asphalt.position.z = -1;
    asphalt.receiveShadow = true;
    scene.add(asphalt);

    const brickMat = new THREE.MeshLambertMaterial({ map: makeTexture('assets/alley-brick.webp', 6, 3) });
    for (const x of [-4, 4]) addBox(0.4, 8, 24, brickMat, x, 4, -1);

    const metal = new THREE.MeshStandardMaterial({ color: 0x293129, roughness: 0.92, metalness: 0.28 });
    const dumpsterMat = new THREE.MeshStandardMaterial({ color: 0x24372a, roughness: 0.9, metalness: 0.18 });
    addBox(2, 1.35, 1.25, dumpsterMat, -2.7, 0.68, -3.2, true);
    addBox(2.1, 0.12, 1.32, metal, -2.7, 1.39, -3.2, true);
    for (let i = 0; i < 3; i++) addBox(0.06, 0.18, 0.08, metal, -3.35 + i * 0.62, 0.13, -2.55);

    const doorMat = new THREE.MeshLambertMaterial({ color: 0x251b15 });
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 2.5), doorMat);
    door.position.set(3.77, 1.25, 1);
    door.rotation.y = -Math.PI / 2;
    scene.add(door);
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.75, 1.58), new THREE.MeshLambertMaterial({ color: 0x413329 }));
    doorFrame.position.set(3.83, 1.37, 1);
    doorFrame.rotation.y = Math.PI / 2;
    scene.add(doorFrame);
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), new THREE.MeshStandardMaterial({ color: 0x917247, metalness: 0.7, roughness: 0.4 }));
    handle.position.set(3.7, 1.2, 1.43);
    scene.add(handle);

    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x33392f, roughness: 0.85, metalness: 0.35 });
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 19, 6), pipeMat);
    pipe.position.set(-3.72, 5.6, -1);
    pipe.castShadow = true;
    scene.add(pipe);
    const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-3.7, 5.8, -7), new THREE.Vector3(-2.5, 5.25, -4),
        new THREE.Vector3(0, 5.05, -1), new THREE.Vector3(2.8, 5.4, 2), new THREE.Vector3(3.7, 5.85, 5)
    ]);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 28, 0.025, 4, false), new THREE.MeshBasicMaterial({ color: 0x090c09 })));

    // Weathered service details add recognizable landmarks to the otherwise empty feeds.
    addBox(0.18, 0.72, 1.15, metal, -3.72, 4.05, -5.6, true);
    addBox(0.08, 0.38, 1.25, new THREE.MeshStandardMaterial({ color: 0x4b4031, roughness: 0.94 }), 3.72, 3.2, -5.2);
    addBox(0.13, 0.1, 1.7, metal, 3.67, 4.1, 0.1);
    addBag(-3.05, 2.2, 0.95);
    addBag(-2.75, 3, 0.72);
    addBag(2.9, -5.1, 1.05);

    // A fire escape and wall vent break up the long brick walls in the wide feeds.
    addBox(1.22, 0.08, 1.55, metal, -3.12, 4.08, -7.25, true);
    for (const z of [-8, -6.5]) {
        addBox(0.055, 0.58, 0.055, metal, -2.52, 4.39, z, true);
        addBox(0.055, 0.58, 0.055, metal, -3.69, 4.39, z, true);
        addBox(1.2, 0.055, 0.055, metal, -3.1, 4.68, z, true);
    }
    for (const x of [-3.66, -3.35]) addBox(0.045, 3.1, 0.045, metal, x, 1.72, -7.8);
    for (let rung = 0; rung < 10; rung++) addBox(0.34, 0.045, 0.05, metal, -3.5, 0.42 + rung * 0.3, -7.8);

    const ventMat = new THREE.MeshStandardMaterial({ color: 0x3a4037, roughness: 0.86, metalness: 0.42 });
    addBox(0.18, 0.92, 1.18, ventMat, 3.68, 3.25, -7.25, true);
    for (let slat = 0; slat < 6; slat++) addBox(0.035, 0.055, 0.92, metal, 3.56, 2.93 + slat * 0.12, -7.25);

    // Faded lane paint, a rain-dark window and a tiny all-night pizza sign give
    // each wide shot a few memorable landmarks without losing the PS2 silhouette.
    const lanePaint = new THREE.MeshStandardMaterial({ color: 0x82704a, roughness: 0.94, metalness: 0.04, transparent: true, opacity: 0.42 });
    addBox(0.035, 0.009, 6.8, lanePaint, -3.22, 0.012, -0.6);
    addBox(0.035, 0.009, 6.8, lanePaint, 3.22, 0.012, -0.6);
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x292b23, roughness: 0.97 });
    addBox(0.16, 0.13, 24, curbMat, -3.73, 0.065, -1);
    addBox(0.16, 0.13, 24, curbMat, 3.73, 0.065, -1);

    const windowFrame = new THREE.MeshStandardMaterial({ color: 0x34392e, roughness: 0.9, metalness: 0.24 });
    const windowGlass = new THREE.MeshStandardMaterial({ color: 0x344735, emissive: 0x172414, emissiveIntensity: 0.34, roughness: 0.24, metalness: 0.2 });
    addBox(0.09, 1.12, 1.48, windowFrame, -3.72, 3.5, -7.1);
    addBox(0.035, 0.86, 1.18, windowGlass, -3.66, 3.5, -7.1);
    addBox(0.06, 0.055, 1.28, windowFrame, -3.62, 3.5, -7.1);
    addBox(0.06, 0.86, 0.055, windowFrame, -3.62, 3.5, -7.1);

    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 176;
    const signContext = signCanvas.getContext('2d');
    signContext.fillStyle = '#11110c';
    signContext.fillRect(0, 0, signCanvas.width, signCanvas.height);
    signContext.strokeStyle = '#85513a';
    signContext.lineWidth = 8;
    signContext.strokeRect(10, 10, signCanvas.width - 20, signCanvas.height - 20);
    signContext.strokeStyle = 'rgba(223, 128, 67, .55)';
    signContext.lineWidth = 2;
    signContext.strokeRect(22, 22, signCanvas.width - 44, signCanvas.height - 44);
    signContext.textAlign = 'center';
    signContext.textBaseline = 'middle';
    signContext.shadowColor = '#ef713c';
    signContext.shadowBlur = 22;
    signContext.fillStyle = '#f0ae65';
    signContext.font = 'bold 78px Georgia, serif';
    signContext.fillText('PIZZA', 256, 77);
    signContext.shadowBlur = 7;
    signContext.fillStyle = '#d06d45';
    signContext.font = '22px monospace';
    signContext.fillText('OPEN LATE', 256, 132);
    const signTexture = new THREE.CanvasTexture(signCanvas);
    signTexture.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.54), new THREE.MeshBasicMaterial({ map: signTexture, toneMapped: false }));
    sign.position.set(3.735, 2.85, -1.15);
    sign.rotation.y = -Math.PI / 2;
    scene.add(sign);

    const drainMat = new THREE.MeshStandardMaterial({ color: 0x242b25, roughness: 0.58, metalness: 0.66 });
    addBox(0.72, 0.024, 0.88, drainMat, 1.45, 0.018, -4.75);
    for (let bar = 0; bar < 7; bar++) addBox(0.035, 0.028, 0.77, metal, 1.17 + bar * 0.095, 0.035, -4.75);

    const puddleMat = new THREE.MeshStandardMaterial({ color: 0x334033, roughness: 0.18, metalness: 0.48, transparent: true, opacity: 0.58, depthWrite: false });
    for (const [x, z, sx, sz] of [[0.6, 0.2, 1.3, 0.38], [-1.7, -5.8, 0.8, 0.3], [2.5, 3.8, 0.65, 0.24], [1.65, -3.35, 0.52, 0.2], [-0.5, 5.5, 0.72, 0.22]]) {
        const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 16), puddleMat);
        puddle.rotation.x = -Math.PI / 2;
        puddle.scale.set(sx, sz, 1);
        puddle.position.set(x, 0.014, z);
        scene.add(puddle);
    }

    const ambient = new THREE.AmbientLight(0x56684d, 1.2);
    scene.add(ambient);
    const subjectFill = new THREE.PointLight(0xffbb70, 7.5, 8, 2);
    subjectFill.position.set(0, 2.2, 1.8);
    scene.add(subjectFill);
    const lamp = new THREE.SpotLight(0xffaa55, 72, 20, 0.8, 0.5);
    lamp.position.set(0, 6, 1);
    lamp.target.position.set(0, 0, 0);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(512, 512);
    lamp.shadow.bias = -0.0005;
    scene.add(lamp, lamp.target);
    const lampGlow = new THREE.PointLight(0xffa34e, 4.5, 10, 2);
    lampGlow.position.set(0, 5.2, 1);
    scene.add(lampGlow);
    const red = new THREE.PointLight(0xff2020, 0, 10);
    red.position.set(0, 2, -2);
    scene.add(red);
    const backGlow = new THREE.PointLight(0x70836b, 1.1, 9, 2);
    backGlow.position.set(-2.5, 3.2, -8.5);
    scene.add(backGlow);
    const signGlow = new THREE.PointLight(0xff713e, 2.3, 5.5, 2);
    signGlow.position.set(3.2, 2.8, -1.15);
    scene.add(signGlow);
    return { ambient, lamp, lampGlow, red, subjectFill, backGlow, signGlow, baseLampIntensity: 72, baseSubjectFillIntensity: 7.5 };
}

const lights = buildAlley();

function applyChapterAtmosphere() {
    const chapter = getChapter();
    scene.fog.color.setHex(chapter.fogColor);
    scene.fog.density = chapter.fogDensity;
    scene.background.setHex(chapter.fogColor);
    lights.ambient.color.setHex(chapter.ambientColor);
    lights.ambient.intensity = chapter.ambientIntensity;
    lights.lamp.color.setHex(chapter.lampColor);
    lights.lamp.intensity = lights.baseLampIntensity;
    lights.lampGlow.color.setHex(chapter.lampColor);
    lights.backGlow.intensity = preferences.currentNight === 3 ? 1.65 : 1.1;
}

applyChapterAtmosphere();
const rainCount = 130;
const rainGeometry = new THREE.BufferGeometry();
const rainPositions = new Float32Array(rainCount * 3);
for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 7.4;
    rainPositions[i * 3 + 1] = Math.random() * 7;
    rainPositions[i * 3 + 2] = Math.random() * 20 - 11;
}
rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
const rain = new THREE.Points(rainGeometry, new THREE.PointsMaterial({ color: 0x879782, size: 0.022, transparent: true, opacity: 0.24, depthWrite: false, sizeAttenuation: true }));
scene.add(rain);
function updateRain(dt) {
    const positions = rainGeometry.attributes.position;
    for (let i = 0; i < rainCount; i++) {
        const y = positions.getY(i) - dt * (5 + (i % 7) * 0.75);
        if (y < 0.05) {
            positions.setXYZ(i, (Math.random() - 0.5) * 7.4, 6 + Math.random(), Math.random() * 20 - 11);
        } else positions.setY(i, y);
    }
    positions.needsUpdate = true;
}

const pizza = new THREE.Group();
const body = new THREE.Group();
pizza.add(body);
scene.add(pizza);
const clones = [];
const cloneMixers = [];
const particleGeometry = new THREE.OctahedronGeometry(0.045, 0);
const impactParticles = Array.from({ length: 28 }, () => {
    const material = new THREE.MeshBasicMaterial({ color: 0xf0c77a, transparent: true, opacity: 0, depthWrite: false });
    const mesh = new THREE.Mesh(particleGeometry, material);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, material, velocity: new THREE.Vector3(), age: 0, life: 0.5 };
});
let particleCursor = 0;
const particleOrigin = new THREE.Vector3();

function addModelClones(model, clips = []) {
    const idleClip = clips.find(clip => clip.name === 'Idle_FoldArms_Loop') ?? clips.find(clip => clip.name === 'Idle');
    for (let i = 0; i < 6; i++) {
        const copy = cloneSkinned(model);
        copy.visible = false;
        copy.userData.baseY = model.position.y;
        scene.add(copy);
        clones.push(copy);
        if (idleClip) {
            const copyMixer = new THREE.AnimationMixer(copy);
            const idleAction = copyMixer.clipAction(idleClip);
            idleAction.setLoop(THREE.LoopRepeat, Infinity).play();
            cloneMixers.push(copyMixer);
        }
    }
}

new GLTFLoader().load('assets/models/pizza-dude.glb', gltf => {
    const model = gltf.scene;
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const scale = 1.82 / Math.max(size.y, 0.001);
    model.scale.setScalar(scale);
    model.position.y = -bounds.min.y * scale;
    model.traverse(object => {
        if (object.isMesh) {
            object.castShadow = true;
            object.receiveShadow = true;
        }
    });
    body.add(model);
    mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) animationActions.set(clip.name, mixer.clipAction(clip));
    playAnimation(requestedAnimation, 0);
    addModelClones(model, gltf.animations);
}, undefined, error => {
    console.warn('Pizza model could not be loaded; using the fallback wedge.', error);
    const wedge = new THREE.Group();
    const slice = new THREE.Shape();
    slice.moveTo(-0.62, 0.7);
    slice.lineTo(0.62, 0.7);
    slice.lineTo(0.06, -0.72);
    slice.quadraticCurveTo(0, -0.81, -0.06, -0.72);
    slice.closePath();
    const crust = new THREE.Mesh(new THREE.ExtrudeGeometry(slice, { depth: 0.18, bevelEnabled: true, bevelSegments: 1, steps: 1, bevelSize: 0.035, bevelThickness: 0.04 }), new THREE.MeshStandardMaterial({ color: 0xc98836, roughness: 0.82 }));
    crust.position.z = -0.09;
    crust.castShadow = true;
    wedge.add(crust);
    const cheeseShape = new THREE.Shape();
    cheeseShape.moveTo(-0.53, 0.62);
    cheeseShape.lineTo(0.53, 0.62);
    cheeseShape.lineTo(0.05, -0.58);
    cheeseShape.quadraticCurveTo(0, -0.64, -0.05, -0.58);
    cheeseShape.closePath();
    const cheese = new THREE.Mesh(new THREE.ShapeGeometry(cheeseShape), new THREE.MeshStandardMaterial({ color: 0xe5b63c, roughness: 0.76 }));
    cheese.position.z = 0.105;
    cheese.castShadow = true;
    wedge.add(cheese);
    const pepperoniMat = new THREE.MeshStandardMaterial({ color: 0x8e2d20, roughness: 0.78 });
    for (const [x, y] of [[-0.22, 0.43], [0.23, 0.4], [0.02, 0.02], [-0.13, -0.29]]) {
        const pepperoni = new THREE.Mesh(new THREE.CircleGeometry(0.085, 9), pepperoniMat);
        pepperoni.position.set(x, y, 0.118);
        wedge.add(pepperoni);
    }
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.035), new THREE.MeshStandardMaterial({ color: 0x111511, roughness: 0.35, metalness: 0.18 }));
    shades.position.set(0, 0.22, 0.135);
    wedge.add(shades);
    const chainMat = new THREE.MeshStandardMaterial({ color: 0xd1a64d, roughness: 0.4, metalness: 0.72 });
    for (let i = 0; i < 7; i++) {
        const x = -0.3 + i * 0.1;
        const link = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), chainMat);
        link.position.set(x, -0.27 + Math.abs(x) * 0.3, 0.14);
        wedge.add(link);
    }
    wedge.position.y = 0.81;
    body.add(wedge);
    addModelClones(wedge);
});

function staticBurst(duration = 0.18, volume = 0.16) {
    if (!audioContext || muted || preferences.effectsVolume <= 0 || audioContext.state !== 'running') return;
    const buffer = audioContext.createBuffer(1, Math.floor(audioContext.sampleRate * duration), audioContext.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = audioContext.createBufferSource();
    const gain = audioContext.createGain();
    gain.gain.value = volume * preferences.effectsVolume;
    source.buffer = buffer;
    source.connect(gain).connect(audioContext.destination);
    source.start();
}

function ensureAudioContext() {
    if (!audioContext) {
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (AudioContextClass) audioContext = new AudioContextClass();
        } catch (error) {
            console.info('Web Audio effects are unavailable in this browser.', error);
        }
    }
    if (audioContext?.state === 'suspended') audioContext.resume().catch(() => {});
    return audioContext;
}

const sfxProfiles = {
    ui: { start: 680, end: 920, duration: 0.045, volume: 0.025, wave: 'sine' },
    camera: { start: 430, end: 760, duration: 0.075, volume: 0.032, wave: 'triangle' },
    prompt: { start: 220, end: 420, duration: 0.13, volume: 0.04, wave: 'triangle' },
    shutter: { start: 1120, end: 520, duration: 0.075, volume: 0.045, wave: 'square' },
    clear: { start: 690, end: 1060, duration: 0.11, volume: 0.04, wave: 'triangle' },
    perfect: { start: 760, end: 1480, duration: 0.17, volume: 0.042, wave: 'sine' },
    partial: { start: 390, end: 280, duration: 0.1, volume: 0.032, wave: 'triangle' },
    pickup: { start: 540, end: 1320, duration: 0.2, volume: 0.04, wave: 'sine' },
    impact: { start: 145, end: 54, duration: 0.19, volume: 0.075, wave: 'sawtooth' },
    boot: { start: 290, end: 610, duration: 0.22, volume: 0.035, wave: 'triangle' },
    toggle: { start: 500, end: 720, duration: 0.07, volume: 0.028, wave: 'sine' }
};

function playSfx(kind = 'ui') {
    if (muted || preferences.effectsVolume <= 0) return;
    const context = ensureAudioContext();
    if (!context) return;
    const profile = sfxProfiles[kind] ?? sfxProfiles.ui;
    const pitch = 0.96 + Math.random() * 0.08;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = profile.wave;
    oscillator.frequency.setValueAtTime(profile.start * pitch, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(24, profile.end * pitch), now + profile.duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(profile.volume * preferences.effectsVolume, now + Math.min(0.012, profile.duration * 0.22));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + profile.duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + profile.duration + 0.01);
}

function playSignalTone(frequency = 640) {
    if (!audioContext || muted || preferences.effectsVolume <= 0 || audioContext.state !== 'running') return;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.025 * preferences.effectsVolume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.08);
}

function flashStatic(duration = 150, sound = true) {
    ui.static.classList.remove('active');
    void ui.static.offsetWidth;
    ui.static.classList.add('active');
    setTransientTimeout('static', () => ui.static.classList.remove('active'), duration + 30);
    if (sound) staticBurst(0.12, 0.13);
}

function spawnImpactParticles(strength = 0.7) {
    pizza.getWorldPosition(particleOrigin);
    particleOrigin.y += 0.9;
    const count = Math.min(22, 8 + Math.round(strength * 9));
    for (let i = 0; i < count; i++) {
        const particle = impactParticles[particleCursor];
        particleCursor = (particleCursor + 1) % impactParticles.length;
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.8 + Math.random() * strength * 2.1;
        particle.age = 0;
        particle.life = 0.32 + Math.random() * 0.3;
        particle.mesh.position.copy(particleOrigin);
        particle.mesh.visible = true;
        particle.mesh.scale.setScalar(0.65 + Math.random() * 0.65);
        particle.material.color.setHex(Math.random() < 0.72 ? 0xf0c77a : 0xd67b58);
        particle.material.opacity = 0.92;
        particle.velocity.set(Math.cos(angle) * speed, 0.55 + Math.random() * speed, Math.sin(angle) * speed);
    }
}

function updateImpactParticles(dt) {
    if (dt <= 0) return;
    for (const particle of impactParticles) {
        if (!particle.mesh.visible) continue;
        particle.age += dt;
        if (particle.age >= particle.life) {
            particle.mesh.visible = false;
            particle.material.opacity = 0;
            continue;
        }
        particle.mesh.position.addScaledVector(particle.velocity, dt);
        particle.velocity.y -= 1.8 * dt;
        const position = particle.mesh.position;
        if (position.x < -3.78 || position.x > 3.78) particle.velocity.x *= -0.38;
        if (position.z < -12.7 || position.z > 10.7) particle.velocity.z *= -0.38;
        position.x = THREE.MathUtils.clamp(position.x, -3.78, 3.78);
        position.y = THREE.MathUtils.clamp(position.y, 0.08, 7.2);
        position.z = THREE.MathUtils.clamp(position.z, -12.7, 10.7);
        const life = 1 - particle.age / particle.life;
        particle.material.opacity = life * 0.92;
        particle.mesh.scale.setScalar(0.45 + life * 0.65);
    }
}

function triggerImpact(strength = 0.65, heavy = false) {
    const impact = THREE.MathUtils.clamp(strength, 0.15, 1.5);
    shakeStrength = Math.max(shakeStrength, impact * 0.055);
    shakeDuration = Math.max(shakeDuration, heavy ? 0.3 : 0.22);
    shakeRemaining = Math.max(shakeRemaining, shakeDuration);
    hitStopRemaining = Math.max(hitStopRemaining, heavy ? 0.075 : 0.035);
    spawnImpactParticles(impact);
    ui.impactFlash.classList.remove('active');
    void ui.impactFlash.offsetWidth;
    ui.impactFlash.classList.add('active');
    setTransientTimeout('impact-flash', () => ui.impactFlash.classList.remove('active'), 210);
    playSfx('impact');
}

function updateCamera(dt) {
    const ease = 1 - Math.exp(-Math.max(0, dt) * 15);
    camera.position.lerp(cameraTargetPosition, ease);
    camera.lookAt(cameraTargetLook);
}

function updateSignalDisplay() {
    const channel = `CH 0${currentCam + 1}`;
    if (activeAct?.id) {
        const angleLocked = currentCam === activeAct.bestCamera;
        ui.signal.textContent = `${channel} // ${angleLocked ? 'ANGLE LOCK' : 'ANGLE SEARCH'}`;
        ui.signal.classList.toggle('angle-locked', angleLocked);
        ui.signal.classList.toggle('angle-search', !angleLocked);
    } else {
        ui.signal.textContent = `${channel} // SIGNAL ${[84, 71, 93, 66][currentCam]}%`;
        ui.signal.classList.remove('angle-locked', 'angle-search');
    }
}

function setCam(index, silent = false) {
    const nextIndex = THREE.MathUtils.clamp(index, 0, camViews.length - 1);
    const changed = nextIndex !== currentCam;
    currentCam = nextIndex;
    const view = camViews[currentCam];
    cameraTargetPosition.set(
        THREE.MathUtils.clamp(view.pos[0], -3.6, 3.6),
        THREE.MathUtils.clamp(view.pos[1], 0.65, 7.5),
        THREE.MathUtils.clamp(view.pos[2], -11.5, 9.5)
    );
    cameraTargetLook.set(...view.look);
    if (silent || !started) {
        camera.position.copy(cameraTargetPosition);
        camera.lookAt(cameraTargetLook);
    }
    ui.cam.textContent = `CAM 0${currentCam + 1}`;
    ui.camname.textContent = view.name;
    updateSignalDisplay();
    ui.camButtons.forEach((button, i) => {
        button.classList.toggle('on', i === currentCam);
        button.setAttribute('aria-pressed', String(i === currentCam));
    });
    if (changed) {
        if (!silent) {
            flashStatic(preferences.reducedFlashes ? 90 : 135, false);
            playSfx('camera');
        }
    }
}

function selectOperatorCamera(index) {
    setCam(index);
    operatorCamerasVisited.add(currentCam);
    updateObjectiveHUD();
}

function showCaption(text, label = 'MOTION DETECTED') {
    ui.caption.textContent = text;
    ui.captionLabel.textContent = label;
    ui.captionWrap.classList.toggle('visible', Boolean(text));
}

function showToast(text) {
    ui.toast.textContent = text;
    ui.toast.classList.add('visible');
    setTransientTimeout('toast', () => ui.toast.classList.remove('visible'), 2800);
}

function showFloatPopup(text, quality = '') {
    ui.floatPop.textContent = text;
    ui.floatPop.className = quality;
    void ui.floatPop.offsetWidth;
    ui.floatPop.classList.add('show');
    setTransientTimeout('float-pop', () => ui.floatPop.classList.remove('show'), 900);
}

function setMuted(value = !muted) {
    const wasMuted = muted;
    if (!wasMuted) playSfx('toggle');
    muted = value;
    if (wasMuted && !muted) playSfx('toggle');
    applyAudioSettings();
    ui.muteBtn.textContent = muted ? 'AUDIO OFF' : 'AUDIO ON';
    ui.muteBtn.setAttribute('aria-pressed', String(muted));
    ui.muteBtn.setAttribute('aria-label', muted ? 'Unmute audio' : 'Mute audio');
    persist();
    if (started) {
        if (muted || paused || shiftComplete || document.hidden) {
            music.pause();
            audioContext?.suspend().catch(() => {});
        } else {
            music.play().catch(() => {});
            audioContext?.resume().catch(() => {});
        }
    }
}

function playAnimation(name = 'Idle', fade = 0.22) {
    requestedAnimation = name;
    const actionName = animationActions.has(name) ? name : 'Idle';
    const next = animationActions.get(actionName);
    if (!next || next === currentAnimationAction) return;
    const loops = actionName === 'Idle' || actionName.endsWith('_Loop');
    next.setLoop(loops ? THREE.LoopRepeat : THREE.LoopOnce, loops ? Infinity : 1);
    next.clampWhenFinished = !loops;
    next.reset();
    if (currentAnimationAction) currentAnimationAction.crossFadeTo(next, Math.max(0, fade), false);
    else next.fadeIn(Math.max(0, fade));
    next.play();
    currentAnimationAction = next;
}

function scare() {
    triggerImpact(1.35, true);
    if (!muted) {
        sting.currentTime = 0;
        sting.play().catch(() => {});
    }
    staticBurst(0.32, 0.34);
    ui.scare.classList.remove('show');
    void ui.scare.offsetWidth;
    ui.scare.classList.add('show');
    setTransientTimeout('scare', () => ui.scare.classList.remove('show'), preferences.reducedFlashes ? 1050 : 900);
}

const ctx = {
    pizza, body, clones, lights, camera, camViews, ui,
    get cam() { return currentCam; },
    setCam, flashStatic, staticBurst, scare, playAnimation,
    impact(strength = 0.65, heavy = false) { triggerImpact(strength, heavy); },
    caption(text) { showCaption(text); }
};

function makeFinalAct() {
    const chapter = getChapter();
    const night = preferences.currentNight;
    const trueEnding = night === TOTAL_NIGHTS && clearFrames >= 6 && foundArchive.size === ANOMALY_CATALOG.length;
    return {
        caption: chapter.finalCaption,
        title: trueEnding ? 'CASE CLOSED // FINAL TRANSMISSION' : chapter.finalTitle,
        duration: night === 2 ? 7.2 : 6.2,
        ending: true,
        keepCamera: true,
        start(c) {
            c.setCam(night === 2 ? 2 : 3);
            c.playAnimation('Idle_FoldArms_Loop');
            c.pizza.visible = true;
            c.pizza.scale.setScalar(1);
            this.lastChannel = -1;
        },
        update(c, t) {
            if (night === 1) {
                const approach = THREE.MathUtils.clamp((t - 0.7) / 3.1, 0, 1);
                c.pizza.lookAt(c.camera.position.x, 0, c.camera.position.z);
                c.pizza.scale.setScalar(1 + approach * 0.72);
                c.body.rotation.z = Math.sin(t * 27) * 0.018 + approach * 0.035;
                c.lights.lamp.intensity = t < 1.25 ? lights.baseLampIntensity : Math.max(0, 72 - (t - 1.25) * 95);
                c.lights.lampGlow.intensity = t < 1.25 ? 4.5 : Math.max(0, 4.5 - (t - 1.25) * 7);
                c.lights.subjectFill.intensity = t < 1.25 ? c.lights.baseSubjectFillIntensity : Math.max(0, c.lights.baseSubjectFillIntensity - (t - 1.25) * 11);
                c.lights.red.intensity = t > 2.5 ? Math.min(5, (t - 2.5) * 3.5) : 0;
                if (t > 3.65 && !this.fired) {
                    this.fired = true;
                    c.scare();
                }
                if (t > 4.75) c.pizza.visible = false;
                return;
            }

            if (night === 2) {
                const channel = [2, 0, 3, 1][Math.floor(t / 0.95) % 4];
                if (channel !== this.lastChannel) {
                    this.lastChannel = channel;
                    c.setCam(channel);
                }
                const shown = Math.min(c.clones.length, Math.floor(t * 1.1));
                c.clones.forEach((copy, index) => {
                    copy.visible = index < shown;
                    const angle = (index / c.clones.length) * Math.PI * 2 + t * 0.18;
                    copy.position.set(Math.cos(angle) * 2.5, copy.userData.baseY ?? 0, Math.sin(angle) * 2.5 - 0.8);
                    copy.lookAt(c.camera.position.x, 0, c.camera.position.z);
                });
                c.pizza.lookAt(c.camera.position.x, 0, c.camera.position.z);
                c.pizza.position.z = -0.45 + Math.sin(t * 3) * 0.13;
                c.body.rotation.y = Math.sin(t * 8) * 0.18;
                c.lights.lamp.intensity = Math.sin(t * 13) > 0.25 ? lights.baseLampIntensity : 4;
                c.lights.red.intensity = Math.min(4, t * 0.8);
                if (t > 5.45 && !this.fired) {
                    this.fired = true;
                    c.scare();
                }
                return;
            }

            const approach = THREE.MathUtils.clamp((t - 0.6) / 3.6, 0, 1);
            c.pizza.lookAt(c.camera.position.x, 0, c.camera.position.z);
            c.pizza.scale.setScalar(1 + approach * (trueEnding ? 0.55 : 0.9));
            c.pizza.position.z = -approach * 0.75;
            c.body.rotation.z = Math.sin(t * 21) * 0.024 + approach * 0.07;
            c.body.position.y = Math.sin(t * 2.4) * 0.035;
            c.lights.lamp.intensity = Math.max(0, 72 - Math.max(0, t - 1.4) * (trueEnding ? 54 : 88));
            c.lights.lampGlow.intensity = Math.max(0, 4.5 - Math.max(0, t - 1.2) * 5.5);
            c.lights.subjectFill.intensity = Math.max(0, c.lights.baseSubjectFillIntensity - Math.max(0, t - 1.6) * 8);
            c.lights.red.intensity = t > 2.2 ? Math.min(trueEnding ? 3 : 6, (t - 2.2) * 2.2) : 0;
            if (t > 4.35 && !this.fired) {
                this.fired = true;
                c.scare();
            }
            if (t > 5.3) c.pizza.visible = false;
        }
    };
}

function getCaptureWindowBounds() {
    const [start, end] = activeAct.frameWindow ?? [0.28, 0.78];
    return { start: activeAct.duration * start, end: activeAct.duration * end };
}

function isCaptureWindowOpen() {
    if (!activeAct?.id) return false;
    const { start, end } = getCaptureWindowBounds();
    return actTime >= start && actTime <= end;
}

function isCaptureWindowMissed() {
    return Boolean(activeAct?.id && !activeAct.frameCaptured && actTime > getCaptureWindowBounds().end);
}

function getCapturePeakBounds() {
    const [windowStart, windowEnd] = activeAct.frameWindow ?? [0.28, 0.78];
    const beat = activeAct.frameBeat ?? ((windowStart + windowEnd) / 2);
    const tolerance = Math.min(0.07, (windowEnd - windowStart) * 0.28);
    return { start: activeAct.duration * (beat - tolerance), end: activeAct.duration * (beat + tolerance) };
}

function isCapturePeakOpen() {
    if (!activeAct?.id) return false;
    const peak = getCapturePeakBounds();
    return actTime >= peak.start && actTime <= peak.end;
}

function updateCaptureControl() {
    if (!activeAct) return;
    const windowOpen = isCaptureWindowOpen();
    const windowClosed = isCaptureWindowMissed();
    const peakOpen = windowOpen && isCapturePeakOpen();
    const state = !activeAct.id
        ? 'performing'
        : activeAct.frameCaptured
            ? activeAct.cleanAngle ? activeAct.onBeat ? 'perfect' : 'clear' : 'partial'
            : peakOpen ? 'peak' : windowOpen ? 'open' : windowClosed ? 'missed' : 'pending';
    if (activeAct.captureButtonState === state) return;
    activeAct.captureButtonState = state;

    ui.doBtn.classList.remove('capture-window-pending', 'capture-window-open', 'capture-window-peak', 'capture-window-missed', 'frame-tagged-perfect', 'frame-tagged-clear', 'frame-tagged-partial');
    const stateClass = {
        pending: 'capture-window-pending',
        open: 'capture-window-open',
        peak: 'capture-window-peak',
        missed: 'capture-window-missed',
        perfect: 'frame-tagged-perfect',
        clear: 'frame-tagged-clear',
        partial: 'frame-tagged-partial'
    }[state];
    if (stateClass) ui.doBtn.classList.add(stateClass);

    ui.doBtn.disabled = state !== 'open' && state !== 'peak';
    ui.doBtn.textContent = {
        performing: 'SUBJECT RESPONDING…',
        pending: 'WAIT FOR CUE',
        open: 'CAPTURE FRAME',
        peak: 'CAPTURE ON BEAT',
        missed: 'FRAME WINDOW MISSED',
        perfect: 'PERFECT FRAME LOGGED',
        clear: 'CLEAR FRAME LOGGED',
        partial: 'PARTIAL FRAME LOGGED'
    }[state];
    ui.doBtn.setAttribute('aria-label', {
        performing: 'The subject is performing',
        pending: 'Wait for the frame capture cue',
        open: 'Capture an evidence frame on the current camera; watch for the on-beat timing cue',
        peak: 'Capture now for a precision-timed frame on the current camera',
        missed: 'The capture window closed; the recording will still be recovered',
        perfect: 'A clear frame was captured at the authored peak timing',
        clear: 'Clear evidence frame logged',
        partial: 'Partial evidence frame logged'
    }[state]);
    if (state === 'open' && !activeAct.captureWindowAnnounced) {
        activeAct.captureWindowAnnounced = true;
        showToast(`FRAME CUE // ${activeAct.frameCue ?? 'CAPTURE NOW'} // WATCH FOR ON-BEAT`);
        playSignalTone(780);
    } else if (state === 'peak' && !activeAct.capturePeakAnnounced) {
        activeAct.capturePeakAnnounced = true;
        playSignalTone(980);
    } else if (state === 'missed' && !activeAct.captureWindowMissedAnnounced) {
        activeAct.captureWindowMissedAnnounced = true;
        showToast('FRAME WINDOW CLOSED // INCIDENT STILL RECOVERABLE');
    }
}

function captureEvidenceFrame() {
    if (!activeAct?.id || activeAct.frameCaptured) return;
    if (!isCaptureWindowOpen()) {
        showToast(isCaptureWindowMissed() ? 'FRAME WINDOW CLOSED // INCIDENT STILL RECOVERABLE' : 'WAIT FOR CUE // HOLD FOR THE FRAME WINDOW');
        return;
    }
    activeAct.frameCaptured = true;
    activeAct.observedCam = currentCam;
    activeAct.cleanAngle = currentCam === activeAct.bestCamera;
    activeAct.onBeat = isCapturePeakOpen();
    const threadNotice = recordThreadEvidence(activeAct);
    const framePoints = activeAct.cleanAngle ? (activeAct.onBeat ? 2 : 1) : activeAct.onBeat ? 1 : 0;
    evidenceScore += framePoints;
    if (activeAct.cleanAngle) clearFrames += 1;
    if (activeAct.cleanAngle && activeAct.onBeat) precisionFrames += 1;
    updateCaptureControl();
    updateShiftHUD();
    flashStatic(preferences.reducedFlashes ? 65 : 105, false);
    playSfx(activeAct.cleanAngle && activeAct.onBeat ? 'perfect' : activeAct.onBeat ? 'partial' : activeAct.cleanAngle ? 'clear' : 'shutter');
    showFloatPopup(`+${framePoints} EVIDENCE`, activeAct.cleanAngle && activeAct.onBeat ? 'perfect' : activeAct.cleanAngle ? '' : 'partial');
    const cameraLabel = `CAM 0${currentCam + 1} ${camShortNames[currentCam]}`;
    const feedback = activeAct.cleanAngle && activeAct.onBeat
        ? `PERFECT FRAME // ON BEAT // ${cameraLabel}`
        : activeAct.cleanAngle
            ? `CLEAR FRAME // ${cameraLabel} // OFF BEAT`
            : activeAct.onBeat
                ? `ON-BEAT TIMING // PARTIAL ANGLE // BEST VIEW CAM 0${activeAct.bestCamera + 1}`
                : `PARTIAL FRAME // BEST VIEW CAM 0${activeAct.bestCamera + 1} ${camShortNames[activeAct.bestCamera]}`;
    showToast(threadNotice || feedback);
}

function doSomething() {
    if (!started || paused || shiftComplete) return;
    if (activeAct) {
        captureEvidenceFrame();
        return;
    }
    clearTransientTimeout('caption');
    activeAct = completedActs >= SHIFT_ACTS && !freeWatch ? makeFinalAct() : pickAct(foundArchive);
    playSfx('prompt');
    actTime = 0;
    savedCam = currentCam;
    showCaption(activeAct.caption, activeAct.ending ? 'FINAL TRANSMISSION' : 'THE SUBJECT RESPONDS');
    activeAct.start?.(ctx);
    updateSignalDisplay();
    updateCaptureControl();
}

function finishAct() {
    const finishedAct = activeAct;
    finishedAct.end?.(ctx);
    activeAct = null;
    updateSignalDisplay();
    ui.doBtn.classList.remove('capture-window-pending', 'capture-window-open', 'capture-window-peak', 'capture-window-missed', 'frame-tagged-perfect', 'frame-tagged-clear', 'frame-tagged-partial');
    pizza.position.set(0, 0, 0);
    pizza.rotation.set(0, 0, 0);
    pizza.scale.setScalar(1);
    pizza.visible = true;
    body.rotation.set(0, 0, 0);
    body.position.set(0, 0, 0);
    playAnimation('Idle');
    clones.forEach(copy => { copy.visible = false; });
    lights.lamp.intensity = lights.baseLampIntensity;
    lights.lampGlow.intensity = 4.5;
    lights.subjectFill.intensity = lights.baseSubjectFillIntensity;
    lights.red.intensity = 0;
    if (currentCam !== savedCam && !finishedAct.keepCamera) setCam(savedCam, true);
    clearTransientTimeout('caption');

    if (finishedAct.ending) {
        shiftComplete = true;
        ui.doBtn.disabled = true;
        ui.doBtn.textContent = 'SHIFT COMPLETE';
        ui.doBtn.setAttribute('aria-label', 'Shift complete');
        ui.camButtons.forEach(button => { button.disabled = true; });
        ui.pauseBtn.disabled = true;
        ui.caseBtn.disabled = true;
        music.pause();
        audioContext?.suspend().catch(() => {});
        if (preferences.bestTime === null || elapsed < preferences.bestTime) preferences.bestTime = elapsed;
        const grade = getShiftGrade();
        if (preferences.bestGrade === null || GRADE_ORDER[grade] < GRADE_ORDER[preferences.bestGrade]) preferences.bestGrade = grade;
        preferences.bestEvidenceScore = Math.max(preferences.bestEvidenceScore, evidenceScore);
        persist();
        populateEndScreen();
        if (preferences.currentNight === TOTAL_NIGHTS && foundArchive.size === ANOMALY_CATALOG.length) {
            presentArchiveSeal();
        } else {
            revealEndReport();
        }
        return;
    }

    completedActs += 1;
    if (finishedAct.id) {
        sessionEntries.push(finishedAct.id);
        const bestCameraLabel = `CAM 0${finishedAct.bestCamera + 1} ${camShortNames[finishedAct.bestCamera]}`;
        const capturedCameraLabel = finishedAct.observedCam === undefined
            ? ''
            : `CAM 0${finishedAct.observedCam + 1} ${camShortNames[finishedAct.observedCam]}`;
        const frameResult = !finishedAct.frameCaptured
            ? 'NO FRAME // RECORDING LOGGED'
            : finishedAct.cleanAngle && finishedAct.onBeat
                ? `PERFECT FRAME // ON BEAT // ${capturedCameraLabel}`
                : finishedAct.cleanAngle
                    ? `CLEAR FRAME // OFF BEAT // ${capturedCameraLabel}`
                    : finishedAct.onBeat
                        ? `ON-BEAT TIMING // PARTIAL FRAME // BEST VIEW ${bestCameraLabel}`
                        : `PARTIAL FRAME // BEST VIEW ${bestCameraLabel}`;
        let recordLabel;
        if (!foundArchive.has(finishedAct.id)) {
            foundArchive.add(finishedAct.id);
            sessionFinds += 1;
            recordLabel = `NEW RECORD // ${finishedAct.title}`;
            playSfx('pickup');
        } else recordLabel = `RECORD LOGGED // ${finishedAct.title}`;
        showToast(`${frameResult} // ${recordLabel}`);
        updateArchiveDisplay();
        persist();
    }
    updateShiftHUD();
    ui.doBtn.disabled = false;
    ui.doBtn.textContent = completedActs >= SHIFT_ACTS && !freeWatch ? 'VIEW FINAL TRANSMISSION' : 'DO SOMETHING';
    ui.doBtn.setAttribute('aria-label', completedActs >= SHIFT_ACTS && !freeWatch ? 'Invite the subject to begin the final transmission' : 'Invite the subject to perform');
    setTransientTimeout('caption', () => { if (!activeAct) showCaption(''); }, 2200);
}

function getShiftGrade() {
    if (clearFrames >= 6) return 'A';
    if (clearFrames >= 4) return 'B';
    if (clearFrames >= 2) return 'C';
    return 'D';
}

function populateEndScreen() {
    const recovered = foundArchive.size;
    const grade = getShiftGrade();
    const { chapter, complete } = getObjectiveState();
    const night = preferences.currentNight;
    const trueEnding = night === TOTAL_NIGHTS && grade === 'A' && recovered === ANOMALY_CATALOG.length;
    ui.endKicker.textContent = `MISSING PERSONS UNIT // CASE 07 // SHIFT ${String(night).padStart(2, '0')} / 0${TOTAL_NIGHTS}`;
    ui.endScreen.classList.toggle('transmission-grade', trueEnding);
    ui.transmissionGrade.classList.toggle('verified', trueEnding);
    ui.transmissionGrade.textContent = trueEnding
        ? 'TRANSMISSION GRADE // FULL EVIDENCE CHAIN VERIFIED'
        : recovered === ANOMALY_CATALOG.length
            ? `ARCHIVE SEALED // TRANSMISSION UNVERIFIED // SHIFT GRADE ${grade}`
            : '';
    ui.transmissionGrade.hidden = recovered !== ANOMALY_CATALOG.length;
    if (night === 1) {
        ui.endTitle.textContent = 'THE SUBJECT RETURNS';
        ui.endCopy.textContent = 'The subject entered the frame only after the operator invited it. Dispatch has authorized a second shift. At 03:48, the timecode begins running backward.';
    } else if (night === 2) {
        ui.endTitle.textContent = 'AN UNLISTED CAMERA';
        ui.endCopy.textContent = 'A fifth signal appeared in the logs, although the building has only four cameras. The new feed is transmitting from the control room.';
    } else if (trueEnding) {
        ui.endTitle.textContent = 'CASE CLOSED';
        ui.endCopy.textContent = 'All fifteen recordings agree: the subject never entered the alley. It has been watching from the operator side of the glass. Evidence chain verified. Case status: contained.';
    } else if (recovered === ANOMALY_CATALOG.length) {
        ui.endTitle.textContent = 'CHAIN UNVERIFIED';
        ui.endCopy.textContent = `All fifteen recordings are sealed, but the Night 3 report earned grade ${grade}. The operator-side transmission remains unverified until the evidence chain is strong enough.`;
    } else {
        ui.endTitle.textContent = 'OPERATOR NOT FOUND';
        ui.endCopy.textContent = `${ANOMALY_CATALOG.length - recovered} recordings remain unresolved. The control-room feed is still live, but the operator is absent from every frame.`;
    }
    ui.objectiveResult.textContent = `${complete ? 'DIRECTIVE COMPLETE' : 'DIRECTIVE MISSED'} // ${chapter.objective.toUpperCase()}`;
    ui.objectiveResult.classList.toggle('complete', complete);
    const linkedThisShift = EVIDENCE_THREADS.filter(thread => sessionThreadLinks.has(thread.id));
    ui.threadResult.textContent = linkedThisShift.length
        ? `THREAD LINKED THIS SHIFT // ${linkedThisShift.map(thread => thread.title).join(' · ')} // ${resolvedThreads.size} / ${EVIDENCE_THREADS.length} CASE TOTAL`
        : `CUMULATIVE THREADS LINKED // ${resolvedThreads.size} / ${EVIDENCE_THREADS.length} · OPTIONAL, NEVER REQUIRED`;
    ui.threadResult.classList.toggle('complete', linkedThisShift.length > 0);
    ui.nextShift.textContent = night < TOTAL_NIGHTS ? `AUTHORIZE NIGHT 0${night + 1}` : 'START A NEW CASE';
    ui.replay.textContent = `RESTART NIGHT 0${night}`;
    ui.endStats.replaceChildren();
    const stats = [
        ['INCIDENTS', `${String(sessionEntries.length).padStart(2, '0')} / 07`],
        ['CLEAR FRAMES', `${String(clearFrames).padStart(2, '0')} / 07`],
        ['NEW RECORDS', String(sessionFinds).padStart(2, '0')],
        ['OPERATOR FEEDS', `${String(operatorCamerasVisited.size).padStart(2, '0')} / 04`]
    ];
    ui.precisionResult.textContent = `EVIDENCE ${String(evidenceScore).padStart(2, '0')} // PERSONAL BEST ${String(preferences.bestEvidenceScore).padStart(2, '0')} · PERFECT FRAMES ${String(precisionFrames).padStart(2, '0')} // BONUS, NOT REQUIRED FOR CLEARANCE`;
    stats.forEach(([label, value]) => {
        const item = document.createElement('div');
        item.className = 'end-stat';
        const caption = document.createElement('span');
        caption.textContent = label;
        const number = document.createElement('strong');
        number.textContent = value;
        item.append(caption, number);
        ui.endStats.append(item);
    });
    ui.endStamp.textContent = `${trueEnding ? 'PERFECT EVIDENCE CHAIN' : `SHIFT GRADE ${grade}`} // PERSONAL BEST ${preferences.bestGrade ?? grade} // BEST ${formatTime(preferences.bestTime)}`;
}

function presentArchiveSeal() {
    const transmissionVerified = getShiftGrade() === 'A';
    ui.sealGrid.replaceChildren();
    ui.sealGrid.classList.add('sealed');
    ANOMALY_CATALOG.forEach((entry, index) => {
        const tile = document.createElement('article');
        tile.className = 'seal-entry';
        tile.setAttribute('role', 'listitem');
        tile.style.setProperty('--seal-delay', `${index * 38}ms`);
        const number = document.createElement('span');
        number.textContent = `REC ${String(index + 1).padStart(2, '0')} // SEALED`;
        const title = document.createElement('strong');
        title.textContent = entry.title;
        tile.append(number, title);
        ui.sealGrid.append(tile);
    });
    ui.sealGrade.textContent = transmissionVerified
        ? 'TRANSMISSION GRADE // FULL EVIDENCE CHAIN VERIFIED'
        : `ARCHIVE SEALED // SHIFT GRADE ${getShiftGrade()} // TRANSMISSION UNVERIFIED`;
    ui.sealGrade.classList.toggle('verified', transmissionVerified);
    ui.sealStamp.textContent = 'CASE COMPLETE';
    ui.sealCopy.textContent = transmissionVerified
        ? 'The corrupted record resolves into one impossible conclusion: all fifteen recordings show the operator on the other side of the glass.'
        : 'All fifteen recordings are recovered and locked. The full record is still corrupted; the final report will preserve the shift grade.';
    ui.sealScreen.classList.toggle('transmission-grade', transmissionVerified);
    setScreen(ui.sealScreen, true);
    ui.sealContinue.focus({ preventScroll: true });
    setTransientTimeout('archive-seal', revealEndReport, 4200);
}

function revealEndReport() {
    clearTransientTimeout('archive-seal');
    setScreen(ui.sealScreen, false);
    setScreen(ui.endScreen, true);
    ui.replay.focus({ preventScroll: true });
    showCaption('THE ARCHIVE HAS BEEN SEALED.', 'INCIDENT CLOSED');
}

function pauseAudio() {
    music.pause();
}

function resumeAudio() {
    if (!muted && !document.hidden && !shiftComplete) {
        music.play().catch(() => {});
        audioContext?.resume().catch(() => {});
    }
}

function openPause() {
    if (!started || shiftComplete || paused) return;
    playSfx('ui');
    paused = true;
    pauseTransientTimeouts();
    document.body.classList.add('game-paused');
    pauseAudio();
    setScreen(ui.pause, true);
    ui.resume.focus({ preventScroll: true });
}

function resumeGame() {
    if (!paused) return;
    paused = false;
    document.body.classList.remove('game-paused');
    setScreen(ui.pause, false);
    resumeTransientTimeouts();
    resumeAudio();
    ui.pauseBtn.focus({ preventScroll: true });
}

function openArchive(from = 'game') {
    archiveReturn = from;
    if (from === 'game') {
        paused = true;
        pauseTransientTimeouts();
        document.body.classList.add('game-paused');
        pauseAudio();
    } else if (from === 'pause') {
        setScreen(ui.pause, false);
    } else {
        ui.title.inert = true;
        ui.title.setAttribute('aria-modal', 'false');
    }
    updateArchiveDisplay();
    setScreen(ui.archive, true);
    ui.archiveClose.focus({ preventScroll: true });
}

function closeArchive() {
    setScreen(ui.archive, false);
    if (archiveReturn === 'pause') {
        setScreen(ui.pause, true);
        ui.pauseArchive.focus({ preventScroll: true });
    } else if (archiveReturn === 'game') {
        paused = false;
        document.body.classList.remove('game-paused');
        resumeTransientTimeouts();
        resumeAudio();
        ui.caseBtn.focus({ preventScroll: true });
    } else {
        ui.title.inert = false;
        ui.title.setAttribute('aria-modal', 'true');
        ui.titleArchive.focus({ preventScroll: true });
    }
}

function openSettings(from = 'title') {
    settingsReturn = from;
    if (from === 'pause') setScreen(ui.pause, false);
    else {
        ui.title.inert = true;
        ui.title.setAttribute('aria-modal', 'false');
    }
    updateSettingsDisplay();
    setScreen(ui.settings, true);
    ui.settingsClose.focus({ preventScroll: true });
}

function closeSettings() {
    setScreen(ui.settings, false);
    if (settingsReturn === 'pause') {
        setScreen(ui.pause, true);
        ui.pauseSettings.focus({ preventScroll: true });
    } else {
        ui.title.inert = false;
        ui.title.setAttribute('aria-modal', 'true');
        ui.titleSettings.focus({ preventScroll: true });
    }
}

function beginShift() {
    if (started) return;
    ensureAudioContext();
    started = true;
    paused = false;
    elapsed = 0;
    completedActs = 0;
    clearFrames = 0;
    precisionFrames = 0;
    evidenceScore = 0;
    freeWatch = false;
    shiftComplete = false;
    sessionFinds = 0;
    sessionThreadLinks.clear();
    sessionEntries.length = 0;
    operatorCamerasVisited.clear();
    operatorCamerasVisited.add(currentCam);
    resetActDeck();
    applyChapterAtmosphere();
    ui.title.classList.add('dismissed');
    ui.title.inert = true;
    ui.title.setAttribute('aria-hidden', 'true');
    ui.title.setAttribute('aria-modal', 'false');
    ui.camButtons.forEach(button => { button.disabled = false; });
    ui.doBtn.disabled = false;
    ui.muteBtn.disabled = false;
    ui.pauseBtn.disabled = false;
    ui.caseBtn.disabled = false;
    updateShiftHUD();
    ui.doBtn.textContent = 'DO SOMETHING';
    ui.doBtn.setAttribute('aria-label', 'Invite the subject to perform');
    ui.doBtn.focus({ preventScroll: true });
    showCaption('FEED RESTORED. SOMETHING IS IN THE ALLEY.', 'NIGHT SHIFT STARTED');
    clearTransientTimeout('caption');
    setTransientTimeout('caption', () => { if (!activeAct) showCaption(''); }, 3600);
    playSfx('boot');
    staticBurst(0.2, 0.1);
    applyAudioSettings();
    if (!muted) music.play().catch(() => {});
}

function restartShift() {
    persist();
    window.location.reload();
}

function advanceCampaign() {
    preferences.currentNight = preferences.currentNight >= TOTAL_NIGHTS ? 1 : preferences.currentNight + 1;
    persist();
    window.location.reload();
}

function setVolume(type, value) {
    const volume = clamp01(value);
    if (type === 'music') preferences.musicVolume = volume;
    else preferences.effectsVolume = volume;
    updateSettingsDisplay();
    applyAudioSettings();
    persist();
}

function togglePreference(key) {
    preferences[key] = !preferences[key];
    updateSettingsDisplay();
    persist();
}

function activeDialog() {
    if (ui.settings.classList.contains('show')) return ui.settings;
    if (ui.sealScreen.classList.contains('show')) return ui.sealScreen;
    if (ui.endScreen.classList.contains('show')) return ui.endScreen;
    if (ui.archive.classList.contains('show')) return ui.archive;
    if (ui.pause.classList.contains('show')) return ui.pause;
    if (!ui.title.classList.contains('dismissed')) return ui.title;
    return null;
}

function trapFocus(event, dialog) {
    if (event.key !== 'Tab') return;
    const focusable = [...dialog.querySelectorAll('button:not(:disabled), input:not(:disabled)')];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
}

document.addEventListener('pointerdown', event => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest('button');
    if (!button || button.disabled || button.matches('#start-button, #do-button, #mute-button, #pause-button, [data-c]')) return;
    playSfx('ui');
}, true);

ui.start.addEventListener('click', beginShift);
ui.camButtons.forEach(button => button.addEventListener('click', () => selectOperatorCamera(Number(button.dataset.c))));
ui.doBtn.addEventListener('click', doSomething);
ui.muteBtn.addEventListener('click', () => setMuted());
ui.pauseBtn.addEventListener('click', openPause);
ui.caseBtn.addEventListener('click', () => openArchive('game'));
ui.titleArchive.addEventListener('click', () => openArchive('title'));
ui.titleSettings.addEventListener('click', () => openSettings('title'));
ui.resume.addEventListener('click', resumeGame);
ui.pauseArchive.addEventListener('click', () => openArchive('pause'));
ui.pauseSettings.addEventListener('click', () => openSettings('pause'));
ui.restart.addEventListener('click', restartShift);
ui.archiveClose.addEventListener('click', closeArchive);
ui.archiveBack.addEventListener('click', closeArchive);
ui.archiveExport.addEventListener('click', exportCaseFile);
ui.settingsClose.addEventListener('click', closeSettings);
ui.settingsDone.addEventListener('click', closeSettings);
ui.musicVolume.addEventListener('input', event => setVolume('music', event.target.value));
ui.effectsVolume.addEventListener('input', event => setVolume('effects', event.target.value));
ui.crtToggle.addEventListener('click', () => togglePreference('crtEnabled'));
ui.flashToggle.addEventListener('click', () => togglePreference('reducedFlashes'));
ui.replay.addEventListener('click', restartShift);
ui.sealContinue.addEventListener('click', revealEndReport);
ui.nextShift.addEventListener('click', advanceCampaign);
ui.continueBtn.addEventListener('click', () => {
    freeWatch = true;
    shiftComplete = false;
    setScreen(ui.endScreen, false);
    ui.camButtons.forEach(button => { button.disabled = false; });
    ui.pauseBtn.disabled = false;
    ui.caseBtn.disabled = false;
    ui.doBtn.disabled = false;
    ui.doBtn.textContent = 'DO SOMETHING';
    ui.doBtn.setAttribute('aria-label', 'Invite the subject to continue monitoring');
    updateShiftHUD();
    ui.doBtn.focus({ preventScroll: true });
    resumeAudio();
    showCaption('THE ARCHIVE IS CLOSED. THE FEED IS STILL LIVE.', 'MONITORING RESUMED');
    clearTransientTimeout('caption');
    setTransientTimeout('caption', () => { if (!activeAct) showCaption(''); }, 3600);
});

window.addEventListener('keydown', event => {
    if (event.key.toLowerCase() === 'p' && ui.pause.classList.contains('show')) {
        resumeGame();
        return;
    }
    if (event.key === 'Escape') {
        if (ui.settings.classList.contains('show')) closeSettings();
        else if (ui.archive.classList.contains('show')) closeArchive();
        else if (ui.pause.classList.contains('show')) resumeGame();
        else if (started && !shiftComplete) openPause();
        return;
    }
    if (event.key === 'Tab') {
        const dialog = activeDialog();
        if (dialog) trapFocus(event, dialog);
    }
    if (event.repeat) return;
    if (event.key.toLowerCase() === 'm' && !shiftComplete) {
        setMuted();
        return;
    }
    const dialog = activeDialog();
    if (dialog) {
        if ((event.key === 'Enter' || event.code === 'Space') && event.target === dialog) {
            event.preventDefault();
            dialog.querySelector('button:not(:disabled)')?.click();
        } else if (event.key === 'Enter' && dialog === ui.title && event.target === ui.title) {
            event.preventDefault();
            beginShift();
        }
        return;
    }
    if (event.code === 'Space' && event.target instanceof Element && event.target.closest('button, input, [role="button"]')) {
        if (event.target.closest('#do-button')) {
            event.preventDefault();
            if (!ui.doBtn.disabled) doSomething();
        }
        return;
    }
    if (event.key >= '1' && event.key <= '4' && started && !paused && !shiftComplete) {
        selectOperatorCamera(Number(event.key) - 1);
    } else if (event.code === 'Space') {
        event.preventDefault();
        doSomething();
    } else if (event.key.toLowerCase() === 'j' && started && !shiftComplete) {
        openArchive('game');
    } else if (event.key.toLowerCase() === 'p' && started && !shiftComplete) {
        openPause();
    } else if (event.key === 'Enter' && !started) {
        beginShift();
    }
});

const noiseCanvas = document.getElementById('noise');
const noiseContext = noiseCanvas.getContext('2d', { alpha: true });
const noiseImage = noiseContext.createImageData(192, 108);
function updateNoise() {
    const pixels = noiseImage.data;
    for (let i = 0; i < pixels.length; i += 4) {
        const value = Math.random() * 255;
        pixels[i] = value * 0.82;
        pixels[i + 1] = value;
        pixels[i + 2] = value * 0.78;
        pixels[i + 3] = 170;
    }
    noiseContext.putImageData(noiseImage, 0, 0);
}

function updateClock() {
    const totalMinutes = getChapter().startMinutes + Math.floor(elapsed / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    const seconds = Math.floor(elapsed) % 60;
    ui.clock.textContent = `${String(hours % 12 || 12).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')} AM`;
}

function updateIdleFlicker(dt) {
    flickerTimer += dt;
    if (flickerTimer > 9 + Math.random() * 7) {
        flickerTimer = 0;
        flickerEnd = elapsed + 0.12 + Math.random() * 0.14;
    }
    const inFlicker = elapsed < flickerEnd;
    const tremor = Math.sin(elapsed * 13) * 1.4 + Math.sin(elapsed * 31) * 0.45;
    lights.lamp.intensity = inFlicker ? 8 : lights.baseLampIntensity + tremor;
    lights.lampGlow.intensity = inFlicker ? 0.5 : 4.5;
}

setCam(0, true);
applyAudioSettings();
ui.muteBtn.textContent = muted ? 'AUDIO OFF' : 'AUDIO ON';
ui.muteBtn.setAttribute('aria-pressed', String(muted));
ui.muteBtn.setAttribute('aria-label', muted ? 'Unmute audio' : 'Mute audio');
const timer = new THREE.Timer();
renderer.setAnimationLoop(time => {
    timer.update(time);
    const realDt = Math.min(timer.getDelta(), 0.1);
    if (document.hidden) return;
    let dt = realDt;
    if (!paused && hitStopRemaining > 0) {
        hitStopRemaining = Math.max(0, hitStopRemaining - realDt);
        dt = 0;
    }
    if (!paused) {
        elapsed += dt;
        mixer?.update(dt);
        cloneMixers.forEach(copyMixer => copyMixer.update(dt));
        updateCamera(dt);
        if (started && activeAct) {
            if (dt > 0) {
                actTime += dt;
                activeAct.update(ctx, actTime, dt);
            }
            updateCaptureControl();
            if (dt > 0 && actTime >= activeAct.duration) finishAct();
        } else if (!activeAct) {
            body.rotation.y = Math.sin(elapsed * 0.7) * 0.2;
            body.position.y = Math.abs(Math.sin(elapsed * 2)) * 0.025;
            pizza.lookAt(camera.position.x, 0, camera.position.z);
            updateIdleFlicker(dt);
        }
        updateRain(dt);
        updateImpactParticles(dt);
        noiseTick += dt;
        if (noiseTick > 0.09) {
            noiseTick = 0;
            updateNoise();
        }
        updateClock();
        shakeRemaining = Math.max(0, shakeRemaining - realDt);
        if (shakeRemaining === 0) {
            shakeStrength = 0;
            shakeDuration = 0;
        }
    }
    const baseX = camera.position.x;
    const baseY = camera.position.y;
    const baseZ = camera.position.z;
    if (!paused && shakeRemaining > 0) {
        const fade = Math.pow(shakeRemaining / Math.max(shakeDuration, 0.001), 1.45);
        const phase = (shakeDuration - shakeRemaining) * 44;
        camera.position.x += Math.sin(phase) * shakeStrength * fade;
        camera.position.y += Math.sin(phase * 1.31 + 1.2) * shakeStrength * fade * 0.55;
        camera.position.z += Math.cos(phase * 0.83) * shakeStrength * fade * 0.35;
    }
    renderer.render(scene, camera);
    camera.position.set(baseX, baseY, baseZ);
});

document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        pauseTransientTimeouts();
        music.pause();
        audioContext?.suspend().catch(() => {});
    } else {
        if (!paused) resumeTransientTimeouts();
        if (started && !muted && !shiftComplete && !paused) {
            music.play().catch(() => {});
            audioContext?.resume().catch(() => {});
        }
    }
});

window.addEventListener('resize', () => {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
});
