import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createWorld } from './rosie/roseblox.js';

async function bootGame() {

const ARENA = 40;
const BAGS_PER_LEVEL = 5;
const MIXTAPES_PER_LEVEL = 3;
const MAG_SIZE = 12;
const MAX_RESERVE_AMMO = 72;
const MAX_AURA = 150;
const MAX_MOGGERS = 3;
const STAGES = [
  { name: 'POPCORN PIER', title: 'Popcorn Pier: The Vibe Boardwalk', sky: 'pier', floor: '#ffe0ed', fog: '#e69fc7', wall: '#ff70af', lights: ['#ff73b8', '#54eafa'], palette: ['#ff4f9b', '#ffcf5c', '#5bdde1', '#b987ff'], layout: 'scatter', shape: 'pillar', prop: 'donut', line: 'Boardwalk rules: absolutely no seagull tax.' },
  { name: 'RIZZ LAGOON', title: 'Rizz Lagoon: Pool Noodle Parish', sky: 'pier', floor: '#c5fff1', fog: '#66cbd7', wall: '#47d8d1', lights: ['#ff8fc9', '#50ffdc'], palette: ['#43d6d2', '#ff8ebd', '#f9df69', '#8e9cff'], layout: 'ring', shape: 'pillar', prop: 'floatie', line: 'The water is imaginary. The vibes are not.' },
  { name: 'CHEDDAR MOON', title: 'Cheddar Moon: Low Gravity, High Dairy', sky: 'moon', floor: '#e4d5ff', fog: '#9e8bd0', wall: '#b58bff', lights: ['#f7b66e', '#72dfff'], palette: ['#f2d66a', '#b68aff', '#ff90ca', '#76e7ee'], layout: 'grid', shape: 'spires', prop: 'planet', line: 'The moon is on your side. The cheese is neutral.' },
  { name: 'FOOD COURT 404', title: 'Food Court 404: The Final Sip', sky: 'acid', floor: '#f5d3ff', fog: '#ac69c2', wall: '#ff60cc', lights: ['#ff67ce', '#65faff'], palette: ['#ff54b5', '#6de9ff', '#c1ff62', '#ffd366'], layout: 'zigzag', shape: 'blocks', prop: 'cup', line: 'The smoothie machine knows what you did.' },
  { name: 'CLOUD NINE', title: 'Cloud Nine Call Center', sky: 'pier', floor: '#e6edff', fog: '#92bce9', wall: '#79bcff', lights: ['#ffadd9', '#8bfff0'], palette: ['#f6a9e8', '#a5d8ff', '#fff098', '#b2ffcf'], layout: 'corners', shape: 'blocks', prop: 'cloud', line: 'Please hold. Your aura is important to us.' },
  { name: 'MEWSEUM', title: 'The Mewseum of Mildly Bad Choices', sky: 'acid', floor: '#e6d3ff', fog: '#9874c5', wall: '#b58bff', lights: ['#ff76c9', '#9c8cff'], palette: ['#b089ff', '#52e3e2', '#ff9bb8', '#ffe276'], layout: 'ring', shape: 'spires', prop: 'crown', line: 'Please do not lick the historical artifacts.' },
  { name: 'SOFT-SERVE SUPERNOVA', title: 'Soft-Serve Supernova', sky: 'moon', floor: '#ffd8ed', fog: '#ad85c7', wall: '#ff7bbd', lights: ['#ff8fc8', '#7bd9ff'], palette: ['#ff93d2', '#a991ff', '#8ceeff', '#f8e27a'], layout: 'scatter', shape: 'pillar', prop: 'flower', line: 'The galaxy is 80% sprinkles. Probably.' },
  { name: 'THRIFT ATLANTIS', title: 'Thrift Store Atlantis', sky: 'pier', floor: '#bfe9ee', fog: '#589bb5', wall: '#4bd4d1', lights: ['#ff91bd', '#62f4d5'], palette: ['#46d8c7', '#ff96c8', '#f0d96e', '#899cff'], layout: 'zigzag', shape: 'blocks', prop: 'dice', line: 'Every treasure is somebody else’s statement belt.' },
  { name: 'GOBLIN GARDEN', title: 'Goblin Garden of Indoor Voices', sky: 'acid', floor: '#d5f3cc', fog: '#72b982', wall: '#73d995', lights: ['#ff9fbc', '#adff8a'], palette: ['#73d98b', '#f4dc73', '#ff8fb5', '#85d9ff'], layout: 'corners', shape: 'pillar', prop: 'flower', line: 'The goblins are shy. Compliment their tiny hats.' },
  { name: 'INFINITE COUCH', title: 'The Infinite Couch Dimension', sky: 'moon', floor: '#e7dcff', fog: '#8f7fbb', wall: '#ae9cff', lights: ['#ff8bc8', '#8bdcff'], palette: ['#b7a0ff', '#ff9bc8', '#ffe082', '#76e5e7'], layout: 'grid', shape: 'blocks', prop: 'sofa', line: 'You made it. The couch has been expecting you.' },
];
const PORTAL_SPOTS = [
  { x: 0, z: -34, yaw: 0 }, { x: 34, z: 0, yaw: -Math.PI / 2 },
  { x: 0, z: 34, yaw: Math.PI }, { x: -34, z: 0, yaw: Math.PI / 2 },
  { x: 24, z: -24, yaw: -Math.PI / 4 }, { x: 24, z: 24, yaw: -3 * Math.PI / 4 },
  { x: -24, z: 24, yaw: 3 * Math.PI / 4 }, { x: -24, z: -24, yaw: Math.PI / 4 },
  { x: 0, z: -34, yaw: 0 }, { x: -34, z: 0, yaw: Math.PI / 2 },
];
const EMOTES = {
  dance: { label: 'DANCE', clip: 'Dance_Loop', loop: true, color: '#ff62c9' },
  flex: { label: 'FLEX', clip: 'Idle_FoldArms_Loop', loop: true, color: '#ffd166' },
  yes: { label: 'YES', clip: 'Yes', loop: false, color: '#65eaff' },
  pose: { label: 'POSE', clip: 'Interact', loop: false, color: '#baff38' },
};
const EMOTE_COUNT = Object.keys(EMOTES).length;
const BEST_SCORE_STORAGE = {
  tour: 'swaglord300-best-score',
  sandbox: 'swaglord300-sandbox-best-score',
};
const EMOTE_KEYS = {
  Digit1: 'dance', Numpad1: 'dance',
  Digit2: 'flex', Numpad2: 'flex',
  Digit3: 'yes', Numpad3: 'yes',
  Digit4: 'pose', Numpad4: 'pose',
};
const AURA_SIGNATURES = {
  moon: { label: 'MOON', color: '#ffe78b' },
  goblin: { label: 'GOBLIN', color: '#baff38' },
  jester: { label: 'JESTER', color: '#d994ff' },
  dusty: { label: 'DUSTY', color: '#ff62c9' },
};

const container = document.getElementById('game-container');
const auraValueEl = document.getElementById('aura-value');
const auraFillEl = document.getElementById('aura-fill');
const bagValueEl = document.getElementById('bag-value');
const mixtapeValueEl = document.getElementById('mixtape-value');
const ammoValueEl = document.getElementById('ammo-value');
const scoreValueEl = document.getElementById('score-value');
const bestValueEl = document.getElementById('best-value');
const streakValueEl = document.getElementById('streak-value');
const objectiveEl = document.getElementById('objective');
const stageNumberEl = document.getElementById('stage-number');
const stageNameEl = document.getElementById('stage-name');
const stageQuipEl = document.getElementById('stage-quip');
const stageTimeEl = document.getElementById('stage-time');
const goblinStatusEl = document.getElementById('goblin-status');
const jesterStatusEl = document.getElementById('jester-status');
const moonStatusEl = document.getElementById('moon-status');
const goblinChip = document.getElementById('goblin-chip');
const jesterChip = document.getElementById('jester-chip');
const moonChip = document.getElementById('moon-chip');
const alertEl = document.getElementById('alert');
const damageFx = document.getElementById('damage-fx');
const menu = document.getElementById('menu');
const menuTitle = document.getElementById('menu-title');
const msg = document.getElementById('msg');
const playBtn = document.getElementById('play');
const soundBtn = document.getElementById('audio-toggle');
const pauseBtn = document.getElementById('pause-toggle');
const emoteStrip = document.getElementById('emote-strip');
const emoteButtons = [...emoteStrip.querySelectorAll('[data-emote]')];
const moveSetStatusEl = document.getElementById('move-set-status');
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const modeHintEl = document.getElementById('mode-hint');
const worldCycleEl = document.getElementById('world-cycle');
const returnToLobbyBtn = document.getElementById('return-to-lobby');
const auraSignatureButtons = [...document.querySelectorAll('[data-aura-style]')];
const crosshairEl = document.getElementById('cross');
const fireButton = document.getElementById('fire-button');
const waypointMarkerEl = document.getElementById('waypoint-marker');
const waypointArrowEl = document.getElementById('waypoint-arrow');
const waypointTextEl = document.getElementById('waypoint-text');

const coarsePointer = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
const pixelRatioCap = coarsePointer ? 1.5 : 2;
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: !coarsePointer, powerPreference: coarsePointer ? 'low-power' : 'high-performance' });
} catch {
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'low-power' });
}
const initialRect = container.getBoundingClientRect();
let viewportWidth = Math.max(1, Math.round(initialRect.width || window.innerWidth || 1));
let viewportHeight = Math.max(1, Math.round(initialRect.height || window.innerHeight || 1));
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioCap));
renderer.setSize(viewportWidth, viewportHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = !coarsePointer;
renderer.shadowMap.type = THREE.PCFShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#230642');
scene.fog = new THREE.Fog('#a040c0', 36, 100);
const camera = new THREE.PerspectiveCamera(68, viewportWidth / viewportHeight, 0.1, 180);
const aimRaycaster = new THREE.Raycaster();
const aimPointer = new THREE.Vector2();
let hasAimPointer = false;
const waypointViewDirection = new THREE.Vector3();
let hitMarkerTimeout = 0;
const powerStripEl = document.getElementById('power-strip');
const hudCardEl = document.querySelector('.hud-card');
function resizeGame() {
  const rect = container.getBoundingClientRect();
  viewportWidth = Math.max(1, Math.round(rect.width || window.innerWidth || 1));
  viewportHeight = Math.max(1, Math.round(rect.height || window.innerHeight || 1));
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioCap));
  renderer.setSize(viewportWidth, viewportHeight);
  camera.aspect = viewportWidth / viewportHeight;
  camera.updateProjectionMatrix();
  if (viewportWidth <= 680 && viewportHeight > 520) {
    powerStripEl.style.top = `${Math.ceil(hudCardEl.getBoundingClientRect().bottom + 8)}px`;
  } else {
    powerStripEl.style.removeProperty('top');
  }
}
window.addEventListener('resize', resizeGame, { passive: true });
window.visualViewport?.addEventListener('resize', resizeGame, { passive: true });
const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(resizeGame) : null;
if (resizeObserver) {
  resizeObserver.observe(container);
  resizeObserver.observe(hudCardEl);
}
resizeGame();

const hemiLight = new THREE.HemisphereLight('#ffc5ff', '#32105d', 1.25);
const ambientLight = new THREE.AmbientLight('#9a6aff', 0.32);
scene.add(hemiLight, ambientLight);
const sun = new THREE.DirectionalLight('#fff2ff', 2.4);
sun.position.set(15, 34, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 100 });
scene.add(sun);
const pinkLight = new THREE.PointLight('#ff2fa8', 24, 44, 2);
pinkLight.position.set(-16, 8, -10);
scene.add(pinkLight);
const cyanLight = new THREE.PointLight('#35eaff', 23, 42, 2);
cyanLight.position.set(15, 7, 14);
scene.add(cyanLight);

const texLoader = new THREE.TextureLoader();
const gltfLoader = new GLTFLoader();
const loadTex = url => texLoader.loadAsync(url).catch(() => null);
const loadModel = url => gltfLoader.loadAsync(url).catch(() => null);
const [acidSky, pierSky, moonSky, groundTex, bagTex, heroGltf, moggerGltf, ghostGltf, blasterGltf] = await Promise.all([
  loadTex('assets/acid-sky.webp'),
  loadTex('assets/cotton-candy-boardwalk.webp'),
  loadTex('assets/moon-snack-galaxy.webp'),
  loadTex('assets/trip-ground.webp'),
  loadTex('assets/money-bag.webp'),
  loadModel('assets/models/swaglord-kawaii-hero.glb'),
  loadModel('assets/models/swaglord-goofy-mogger.glb'),
  loadModel('assets/models/swaglord-ghost-buddy.glb'),
  loadModel('assets/models/neon-arcade-blaster.glb'),
]);
const heroModel = heroGltf ?? await loadModel('assets/models/swag-hero.glb');
const moggerModel = moggerGltf ?? await loadModel('assets/models/mogger.glb');
for (const texture of [acidSky, pierSky, moonSky]) {
  if (!texture) continue;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
}
if (groundTex) {
  groundTex.colorSpace = THREE.SRGBColorSpace;
  groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.repeat.set(14, 14);
  groundTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
}
if (bagTex) bagTex.colorSpace = THREE.SRGBColorSpace;

const music = new Audio('assets/audio/dusty-boom-bap-loop.mp3');
music.loop = true;
music.volume = Math.max(0, Math.min(1, 0.34));
const bagSfx = new Audio('assets/audio/bag-alert.mp3');
bagSfx.volume = Math.max(0, Math.min(1, 0.48));
const blasterSfx = new Audio('assets/audio/neon-blaster-zap.mp3');
blasterSfx.volume = Math.max(0, Math.min(1, 0.34));
const bonkSfx = new Audio('assets/audio/mogger-boing.mp3');
bonkSfx.volume = Math.max(0, Math.min(1, 0.4));
const levelSfx = new Audio('assets/audio/boom-bap-level-hit.mp3');
levelSfx.volume = Math.max(0, Math.min(1, 0.48));
const scratchSfx = new Audio('assets/audio/vinyl-scratch-alert.mp3');
scratchSfx.volume = Math.max(0, Math.min(1, 0.34));
const soundEffects = [bagSfx, blasterSfx, bonkSfx, levelSfx, scratchSfx];
const audioLabelEl = document.getElementById('audio-label');
const recordDiscEl = document.getElementById('record-disc');
let audioEnabled = true;
let running = false;
function playSfx(audio) {
  if (!audioEnabled) return;
  try {
    audio.currentTime = 0;
    audio.play().catch(() => {});
  } catch {}
}
soundBtn.addEventListener('click', () => {
  audioEnabled = !audioEnabled;
  audioLabelEl.textContent = audioEnabled ? 'BEAT ON' : 'BEAT OFF';
  soundBtn.setAttribute('aria-pressed', String(audioEnabled));
  recordDiscEl.classList.toggle('muted', !audioEnabled);
  if (!audioEnabled) {
    for (const effect of soundEffects) {
      effect.pause();
      effect.currentTime = 0;
    }
  }
  if (audioEnabled && running && menu.style.display === 'none') music.play().catch(() => {});
  else music.pause();
});

const world = await createWorld();
const groundMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: groundTex, roughness: 0.82, metalness: 0.04 });
const ground = new THREE.Mesh(new THREE.BoxGeometry(ARENA * 2, 1, ARENA * 2), groundMat);
ground.position.y = -0.5;
ground.receiveShadow = true;
scene.add(ground);
world.addStaticMesh(ground);

const wallMat = new THREE.MeshStandardMaterial({ color: '#ff2fa8', emissive: '#b30c80', emissiveIntensity: 0.28, transparent: true, opacity: 0.42 });
for (const [x, z, width, depth] of [[0, ARENA, ARENA * 2, 1], [0, -ARENA, ARENA * 2, 1], [ARENA, 0, 1, ARENA * 2], [-ARENA, 0, 1, ARENA * 2]]) {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(width, 4.5, depth), wallMat);
  wall.position.set(x, 2.25, z);
  scene.add(wall);
  world.addStaticMesh(wall);
}
const perimeterMat = new THREE.MeshBasicMaterial({ color: '#42edff', transparent: true, opacity: 0.72 });
for (const [width, depth, x, z] of [
  [ARENA * 2, 0.12, 0, -ARENA + 0.8], [ARENA * 2, 0.12, 0, ARENA - 0.8],
  [0.12, ARENA * 2, -ARENA + 0.8, 0], [0.12, ARENA * 2, ARENA - 0.8, 0],
]) {
  const strip = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, depth), perimeterMat);
  strip.position.set(x, 0.06, z);
  scene.add(strip);
}

const portal = new THREE.Group();
const portalOuterMat = new THREE.MeshStandardMaterial({ color: '#b6ff3b', emissive: '#92ff12', emissiveIntensity: 2.2, metalness: 0.35, roughness: 0.24 });
const portalInnerMat = new THREE.MeshBasicMaterial({ color: '#5cf7ff' });
const portalCoreMat = new THREE.MeshBasicMaterial({ color: '#9c38ff', transparent: true, opacity: 0.34, side: THREE.DoubleSide });
const portalOuter = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.27, 14, 48), portalOuterMat);
const portalInner = new THREE.Mesh(new THREE.TorusGeometry(1.77, 0.09, 8, 48), portalInnerMat);
const portalCore = new THREE.Mesh(new THREE.CircleGeometry(1.78, 48), portalCoreMat);
portalInner.position.z = 0.04;
portalCore.position.z = -0.04;
portal.add(portalCore, portalOuter, portalInner);
portal.visible = false;
scene.add(portal);
const portalGlow = new THREE.PointLight('#b6ff3b', 0, 16, 2);
scene.add(portalGlow);

const player = await world.addPlayer({
  camera, canvas: renderer.domElement, model: heroModel,
  feet: [0, 0.2, 0], height: 1.85, speed: 5.8, runSpeed: 9.7, jumpSpeed: 7.1,
  view: 'third', controlMode: 'pointer', facing: 'movement', distance: 4.8, minDistance: 3.6, maxDistance: 9.5,
  targetOffset: [0, 0.86, 0], pitch: 0.18, sensitivity: 0.0021, onAttack: shoot,
  touchButtons: [
    { label: 'FIRE', onPress: shoot },
    { label: 'MEW', onPress: () => { mewing = true; }, onRelease: () => { mewing = false; } },
  ],
});
scene.add(player.root);

// The arcade blaster is a harmless toy prop, mounted on the hero's right side.
const blasterVisual = blasterGltf?.scene?.clone(true) ?? new THREE.Group();
if (blasterGltf?.scene) {
  blasterVisual.scale.setScalar(0.34);
  blasterVisual.rotation.y = -Math.PI / 2;
} else {
  const blasterBody = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.62), new THREE.MeshStandardMaterial({ color: '#ff55bf', emissive: '#a71976', emissiveIntensity: 0.38, roughness: 0.32 }));
  const blasterGrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.27, 0.2), new THREE.MeshStandardMaterial({ color: '#a66bff', emissive: '#5822ad', emissiveIntensity: 0.25 }));
  const blasterMuzzle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 18), new THREE.MeshStandardMaterial({ color: '#baff38', emissive: '#8fff18', emissiveIntensity: 1.2 }));
  blasterGrip.position.set(0, -0.18, -0.08);
  blasterMuzzle.position.z = 0.34;
  blasterVisual.add(blasterBody, blasterGrip, blasterMuzzle);
}
blasterVisual.position.set(0.38, 0.98, 0.12);
player.visual.add(blasterVisual);

fireButton.addEventListener('click', () => shoot());
renderer.domElement.addEventListener('mousemove', event => {
  if (player.touch) {
    crosshairEl.style.left = '50%';
    crosshairEl.style.top = '50%';
    return;
  }
  const rect = renderer.domElement.getBoundingClientRect();
  if (document.pointerLockElement === renderer.domElement) {
    crosshairEl.style.left = '50%';
    crosshairEl.style.top = '50%';
    return;
  }
  if (!rect.width || !rect.height) return;
  const localX = event.clientX - rect.left;
  const localY = event.clientY - rect.top;
  crosshairEl.style.left = `${localX}px`;
  crosshairEl.style.top = `${localY}px`;
  aimPointer.set(localX / rect.width * 2 - 1, 1 - localY / rect.height * 2);
  hasAimPointer = true;
});
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement !== renderer.domElement) {
    hasAimPointer = false;
    aimPointer.set(0, 0);
    return;
  }
  crosshairEl.style.left = '50%';
  crosshairEl.style.top = '50%';
  aimPointer.set(0, 0);
  hasAimPointer = true;
});
pauseBtn.addEventListener('click', () => {
  if (!running || !player.active) return;
  player.pause();
  showPauseMenu();
});

// Tiny power-up hats are attached to the hero's visual only, never the physics root.
const goblinHorns = new THREE.Group();
const hornMat = new THREE.MeshStandardMaterial({ color: '#8fff46', emissive: '#52ff19', emissiveIntensity: 0.8, roughness: 0.28 });
for (const [x, tilt] of [[-0.32, 0.32], [0.32, -0.32]]) {
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.52, 8), hornMat);
  horn.position.set(x, 1.69, 0.02);
  horn.rotation.z = tilt;
  goblinHorns.add(horn);
}
goblinHorns.visible = false;

const jesterCap = new THREE.Group();
const capMat = new THREE.MeshStandardMaterial({ color: '#a848ff', emissive: '#7a22df', emissiveIntensity: 0.55, roughness: 0.3 });
const bellMat = new THREE.MeshStandardMaterial({ color: '#ffe66e', emissive: '#ffc400', emissiveIntensity: 0.8, metalness: 0.35, roughness: 0.25 });
const capBand = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.07, 8, 20), bellMat);
capBand.position.y = 1.66;
jesterCap.add(capBand);
for (const [x, tilt] of [[-0.25, 0.42], [0.25, -0.42]]) {
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 8), capMat);
  tip.position.set(x, 1.91, 0);
  tip.rotation.z = tilt;
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), bellMat);
  bell.position.set(x + Math.sign(x) * 0.11, 2.18, 0.02);
  jesterCap.add(tip, bell);
}
jesterCap.visible = false;
player.visual.add(goblinHorns, jesterCap);

// The moon is a smiling crescent familiar: a tiny cosmic bestie that follows every stage.
const moonBuddy = new THREE.Group();
const moonGold = new THREE.MeshStandardMaterial({ color: '#ffe78b', emissive: '#ffcf50', emissiveIntensity: 1.05, roughness: 0.32 });
const moonShade = new THREE.MeshStandardMaterial({ color: '#584078', emissive: '#3a2459', emissiveIntensity: 0.38, roughness: 0.4 });
const moonFace = new THREE.MeshBasicMaterial({ color: '#3b194f' });
const moonCheek = new THREE.MeshBasicMaterial({ color: '#ff77b5' });
const moonBody = new THREE.Mesh(new THREE.SphereGeometry(0.66, 22, 18), moonGold);
moonBody.castShadow = true;
const moonShadow = new THREE.Mesh(new THREE.SphereGeometry(0.57, 20, 16), moonShade);
moonShadow.position.set(0.38, 0.04, 0.22);
moonBuddy.add(moonBody, moonShadow);
for (const x of [-0.24, 0.04]) {
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 9, 7), moonFace);
  eye.position.set(x, 0.12, 0.66);
  moonBuddy.add(eye);
}
for (const x of [-0.39, 0.19]) {
  const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.075, 9, 7), moonCheek);
  cheek.position.set(x, -0.11, 0.61);
  moonBuddy.add(cheek);
}
const moonSmileCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.15, -0.12, 0.66), new THREE.Vector3(-0.06, -0.2, 0.69), new THREE.Vector3(0.04, -0.12, 0.67),
]);
moonBuddy.add(new THREE.Mesh(new THREE.TubeGeometry(moonSmileCurve, 8, 0.022, 6, false), new THREE.MeshBasicMaterial({ color: '#7d294f' })));
const moonHalo = new THREE.Mesh(new THREE.TorusGeometry(0.83, 0.035, 8, 32), bellMat);
moonHalo.rotation.x = 0.65;
moonBuddy.add(moonHalo);
const moonCap = new THREE.Group();
const moonCapBase = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.055, 7, 18), capMat);
moonCapBase.position.y = 0.56;
moonCap.add(moonCapBase);
for (const [x, tilt] of [[-0.19, 0.46], [0.19, -0.46]]) {
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.43, 7), capMat);
  tip.position.set(x, 0.75, 0);
  tip.rotation.z = tilt;
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), bellMat);
  bell.position.set(x + Math.sign(x) * 0.08, 0.96, 0.01);
  moonCap.add(tip, bell);
}
moonBuddy.add(moonCap);
moonBuddy.scale.setScalar(0.82);
scene.add(moonBuddy);
const moonGlow = new THREE.PointLight('#ffe78b', 1.8, 8, 2);
scene.add(moonGlow);

// A friendly ghost buddy makes the title's ghost an in-game character too.
const ghostBuddy = new THREE.Group();
if (ghostGltf?.scene) {
  const ghostVisual = ghostGltf.scene.clone(true);
  ghostVisual.scale.setScalar(0.72);
  ghostBuddy.add(ghostVisual);
} else {
  const ghostMat = new THREE.MeshStandardMaterial({ color: '#f8f6ff', emissive: '#78dfff', emissiveIntensity: 0.32, roughness: 0.3 });
  const ghostBody = new THREE.Mesh(new THREE.SphereGeometry(0.48, 18, 14), ghostMat);
  ghostBody.scale.set(0.82, 1.08, 0.72);
  ghostBuddy.add(ghostBody);
  for (const x of [-0.14, 0.14]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#38254e' }));
    eye.position.set(x, 0.08, 0.32);
    ghostBuddy.add(eye);
  }
}
scene.add(ghostBuddy);
const ghostGlow = new THREE.PointLight('#91ecff', 1.35, 7, 2);
scene.add(ghostGlow);

const mewRing = new THREE.Mesh(
  new THREE.TorusGeometry(1, 0.055, 8, 48),
  new THREE.MeshBasicMaterial({ color: '#4ff6ff', transparent: true, opacity: 0.85 })
);
mewRing.rotation.x = Math.PI / 2;
mewRing.position.y = 0.08;
mewRing.visible = false;
scene.add(mewRing);

const particleGeometry = new THREE.IcosahedronGeometry(0.12, 0);
const flashGeometry = new THREE.SphereGeometry(0.22, 10, 8);
const flashMaterial = new THREE.MeshBasicMaterial({ color: '#fff38a' });
const effects = [];
const particles = [];
let levelIndex = 0;
let pendingStageIndex = null;
let sandboxMode = false;
try { sandboxMode = localStorage.getItem('swaglord300-game-mode') === 'sandbox'; } catch {}
let aura = 110;
let bags = 0;
let totalBags = 0;
let ammo = MAG_SIZE;
let reserveAmmo = 24;
let reloadTimer = 0;
let score = 0;
let bestScore = 0;
try { bestScore = Number(localStorage.getItem(BEST_SCORE_STORAGE[sandboxMode ? 'sandbox' : 'tour'])) || 0; } catch {}
let kills = 0;
let killStreak = 0;
let streakTimer = 0;
let mewing = false;
let goblinTimer = 0;
let goblinCooldown = 0;
let jesterTimer = 0;
let jesterCooldown = 0;
let activeEmote = null;
let activeEmoteTimer = 0;
let fallbackEmote = false;
let emoteCooldown = 0;
const emoteSet = new Set();
let emoteSetComplete = false;
let auraSignatureName = 'moon';
try {
  const savedAuraStyle = localStorage.getItem('swaglord300-aura-style');
  if (AURA_SIGNATURES[savedAuraStyle]) auraSignatureName = savedAuraStyle;
} catch {}
let auraSignature = AURA_SIGNATURES[auraSignatureName];
let styleStreak = 0;
let styleStreakTimer = 0;
let moonWardTimer = 0;
let moonFavorSpent = false;
let hitCooldown = 0;
let stageTime = 0;
let alertTimer = 0;
let damagePulse = 0;
let startGraceUntil = 0;
let bagPickups = [];
let mixtapePickups = [];
let stageMixtapes = 0;
let totalMixtapes = 0;
let mixtapeComplete = false;
let enemies = [];
let obstacleBodies = [];
let obstacleMeshes = [];
let obstacleBands = [];
let obstacleSpots = [];
let landmarkGroup = null;
let portalSpot = PORTAL_SPOTS[0];

function showAlert(text, duration = 1.45) {
  alertEl.textContent = text;
  alertEl.classList.remove('pop');
  void alertEl.offsetWidth;
  alertEl.classList.add('pop');
  alertTimer = duration;
}

function flashHitMarker(killed) {
  clearTimeout(hitMarkerTimeout);
  crosshairEl.classList.remove('hit', 'kill');
  crosshairEl.classList.add(killed ? 'kill' : 'hit');
  hitMarkerTimeout = window.setTimeout(() => crosshairEl.classList.remove('hit', 'kill'), 280);
}

function updateWaypoint(position) {
  if (!running || menu.style.display !== 'none') {
    waypointMarkerEl.style.display = 'none';
    return;
  }

  let target = null;
  let targetLabel = 'NEXT BAG';
  let nearestDistance = Infinity;
  if (!sandboxMode && bags >= BAGS_PER_LEVEL) {
    target = portal.position;
    targetLabel = 'PORTAL';
  } else {
    const considerPickup = (pickup, label) => {
      const distance = Math.hypot(pickup.position.x - position.x, pickup.position.z - position.z);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        target = pickup.position;
        targetLabel = label;
      }
    };
    for (const pickup of bagPickups) considerPickup(pickup, 'NEXT BAG');
    for (const pickup of mixtapePickups) considerPickup(pickup, 'MIXTAPE');
  }
  if (!target) {
    waypointMarkerEl.style.display = 'none';
    return;
  }

  const dx = target.x - position.x;
  const dz = target.z - position.z;
  const distance = Math.hypot(dx, dz);
  camera.getWorldDirection(waypointViewDirection);
  waypointViewDirection.y = 0;
  if (waypointViewDirection.lengthSq() > 0.0001) waypointViewDirection.normalize();
  else waypointViewDirection.set(0, 0, 1);
  const targetAngle = Math.atan2(dx, dz);
  const viewAngle = Math.atan2(waypointViewDirection.x, waypointViewDirection.z);
  waypointArrowEl.style.transform = `rotate(${targetAngle - viewAngle}rad)`;
  waypointTextEl.textContent = `${targetLabel} • ${Math.ceil(distance)}m`;
  waypointMarkerEl.style.display = 'flex';
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function applyTheme(theme, index) {
  const sky = theme.sky === 'pier' ? pierSky : theme.sky === 'moon' ? moonSky : acidSky;
  if (sky) {
    scene.background = sky;
    scene.environment = sky;
    scene.backgroundRotation.set(0, index * 0.17, 0);
  } else {
    scene.background = new THREE.Color(theme.fog);
    scene.environment = null;
  }
  scene.fog = new THREE.Fog(theme.fog, 34, 102);
  groundMat.color.set(theme.floor);
  wallMat.color.set(theme.wall);
  wallMat.emissive.set(theme.wall);
  perimeterMat.color.set(theme.palette[1]);
  hemiLight.color.set(theme.lights[0]);
  hemiLight.groundColor.set(theme.lights[1]);
  ambientLight.color.set(theme.lights[0]);
  ambientLight.intensity = 0.34;
  pinkLight.color.set(theme.lights[0]);
  cyanLight.color.set(theme.lights[1]);
  portalOuterMat.color.set(theme.palette[2]);
  portalOuterMat.emissive.set(theme.palette[2]);
  portalInnerMat.color.set(theme.palette[0]);
  portalCoreMat.color.set(theme.palette[3]);
  portalGlow.color.set(theme.palette[2]);
}

function clearStageGeometry() {
  for (const body of obstacleBodies) body.remove();
  obstacleBodies = [];
  for (const mesh of obstacleMeshes) {
    scene.remove(mesh);
    mesh.geometry.dispose();
    if (Array.isArray(mesh.material)) mesh.material.forEach(material => material.dispose());
    else mesh.material.dispose();
  }
  obstacleMeshes = [];
  for (const band of obstacleBands) {
    scene.remove(band);
    band.geometry.dispose();
    band.material.dispose();
  }
  obstacleBands = [];
  obstacleSpots = [];
}

function clearLandmarks() {
  if (!landmarkGroup) return;
  scene.remove(landmarkGroup);
  const geometries = new Set();
  const materials = new Set();
  landmarkGroup.traverse(object => {
    if (!object.isMesh) return;
    geometries.add(object.geometry);
    if (Array.isArray(object.material)) object.material.forEach(material => materials.add(material));
    else if (object.material) materials.add(object.material);
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
  landmarkGroup = null;
}

function obstaclePositions(stage, index, random) {
  const spots = [];
  const add = (x, z) => {
    if (Math.abs(x) > ARENA - 8 || Math.abs(z) > ARENA - 8) return;
    if (Math.hypot(x, z) < 10) return;
    if (Math.hypot(x - portalSpot.x, z - portalSpot.z) < 7) return;
    if (spots.some(point => Math.hypot(point.x - x, point.z - z) < 5.2)) return;
    spots.push({ x, z });
  };

  if (stage.layout === 'ring') {
    const count = 13 + (index % 3);
    for (let i = 0; i < count; i++) {
      const angle = i / count * Math.PI * 2 + (index % 2) * 0.12;
      const radius = 19 + random() * 3.5;
      add(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
  } else if (stage.layout === 'grid') {
    const offset = index % 2 ? 4 : 0;
    for (const x of [-25, -13, 0, 13, 25]) for (const z of [-25, -13, 0, 13, 25]) add(x + (z < 0 ? offset : -offset), z);
  } else if (stage.layout === 'zigzag') {
    for (let row = 0; row < 5; row++) {
      const z = -26 + row * 13;
      const lean = row % 2 ? 19 : -19;
      add(lean, z);
      add(-lean, z + (row % 2 ? 3 : -3));
      if (row > 0 && row < 4) add((row % 2 ? -1 : 1) * 7, z);
    }
  } else if (stage.layout === 'corners') {
    for (const x of [-24, 24]) for (const z of [-24, 24]) {
      add(x, z);
      add(x * 0.72, z * 0.42);
      add(x * 0.42, z * 0.72);
    }
    for (let i = 0; spots.length < 14 && i < 50; i++) add((random() * 2 - 1) * 28, (random() * 2 - 1) * 28);
  } else {
    for (let i = 0; spots.length < 17 && i < 100; i++) {
      const angle = random() * Math.PI * 2;
      const radius = 11 + random() * 19;
      add(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
  }
  return spots;
}

function buildStageGeometry(stage, index) {
  const random = seededRandom((index + 1) * 912367 + 71);
  const spots = obstaclePositions(stage, index, random);
  for (let i = 0; i < spots.length; i++) {
    const spot = spots[i];
    const radius = 1.25 + random() * 0.65;
    const height = 2 + random() * 2.7;
    const shape = stage.shape === 'blocks' ? 'box' : stage.shape === 'spires' ? 'cone' : (i + index) % 3 === 0 ? 'box' : 'pillar';
    const geometry = shape === 'box'
      ? new THREE.BoxGeometry(radius * 2, height, radius * 2)
      : shape === 'cone'
        ? new THREE.ConeGeometry(radius * 1.2, height, 7)
        : new THREE.CylinderGeometry(radius * 0.75, radius, height, 9);
    const color = stage.palette[i % stage.palette.length];
    const material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.24, roughness: 0.42, metalness: 0.12 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(spot.x, height / 2, spot.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    obstacleBodies.push(world.addStaticMesh(mesh));
    obstacleMeshes.push(mesh);
    obstacleSpots.push({ ...spot, radius: radius * 1.35 });

    if (shape === 'pillar' || shape === 'box') {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 1.05, 0.075, 7, 20),
        new THREE.MeshBasicMaterial({ color: stage.palette[(i + 1) % stage.palette.length] })
      );
      band.rotation.x = Math.PI / 2;
      band.position.set(spot.x, height * 0.72, spot.z);
      scene.add(band);
      obstacleBands.push(band);
    }
  }
}

function createLandmark(kind, color, accent) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.38, roughness: 0.3, metalness: 0.18 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.62, roughness: 0.25, metalness: 0.24 });
  const add = (geometry, material = bodyMat, position = [0, 0, 0], rotation = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(position[0], position[1], position[2]);
    mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  if (kind === 'donut' || kind === 'floatie') {
    add(new THREE.TorusGeometry(1.05, kind === 'donut' ? 0.42 : 0.28, 14, 32));
    add(new THREE.TorusGeometry(1.05, 0.08, 8, 32), accentMat, [0, 0, 0.08]);
    for (let i = 0; i < 6; i++) {
      const angle = i / 6 * Math.PI * 2;
      add(new THREE.SphereGeometry(0.1, 8, 6), accentMat, [Math.cos(angle) * 1.14, Math.sin(angle) * 1.14, 0.24]);
    }
  } else if (kind === 'planet') {
    add(new THREE.IcosahedronGeometry(0.95, 1));
    add(new THREE.TorusGeometry(1.35, 0.12, 9, 32), accentMat, [0, 0, 0], [0.45, 0.25, 0.2]);
    add(new THREE.SphereGeometry(0.18, 10, 8), accentMat, [1.55, 0.35, 0]);
  } else if (kind === 'cup') {
    add(new THREE.CylinderGeometry(0.62, 0.48, 1.25, 16));
    add(new THREE.TorusGeometry(0.62, 0.08, 8, 24), accentMat, [0, 0.64, 0]);
    add(new THREE.CylinderGeometry(0.055, 0.055, 0.9, 8), accentMat, [0.18, 1.02, 0], [0, 0, -0.12]);
    add(new THREE.SphereGeometry(0.16, 10, 8), accentMat, [0.18, 1.5, 0]);
  } else if (kind === 'cloud') {
    for (const [x, y, scale] of [[-0.75, 0, 0.75], [-0.25, 0.28, 0.9], [0.35, 0.12, 0.82], [0.85, -0.04, 0.62]]) {
      const cloud = add(new THREE.SphereGeometry(0.65, 14, 10), bodyMat, [x, y, 0]);
      cloud.scale.set(scale, scale * 0.82, scale * 0.8);
    }
    add(new THREE.TorusGeometry(1.05, 0.075, 8, 28), accentMat, [0, -0.42, 0], [0, 0, 0]);
  } else if (kind === 'crown') {
    add(new THREE.CylinderGeometry(0.92, 1.05, 0.38, 10), accentMat);
    add(new THREE.TorusGeometry(0.82, 0.1, 8, 24), bodyMat, [0, -0.06, 0]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 4 - 0.5) * Math.PI;
      add(new THREE.ConeGeometry(0.24, 0.8, 7), bodyMat, [Math.sin(a) * 0.76, 0.52, 0], [0, 0, -a * 0.35]);
    }
  } else if (kind === 'dice') {
    add(new THREE.BoxGeometry(1.55, 1.55, 1.55));
    for (const [x, y, z] of [[0, 0, 0.8], [-0.42, 0.42, -0.8], [0.42, -0.42, -0.8], [0.8, 0.4, 0], [0.8, -0.4, 0]]) {
      add(new THREE.SphereGeometry(0.12, 8, 6), accentMat, [x, y, z]);
    }
  } else if (kind === 'sofa') {
    add(new THREE.BoxGeometry(2.1, 0.55, 1.05), bodyMat, [0, -0.18, 0]);
    add(new THREE.BoxGeometry(2.05, 0.85, 0.32), accentMat, [0, 0.35, -0.38]);
    add(new THREE.BoxGeometry(0.38, 0.75, 1.08), accentMat, [-0.9, 0.1, 0]);
    add(new THREE.BoxGeometry(0.38, 0.75, 1.08), accentMat, [0.9, 0.1, 0]);
    add(new THREE.SphereGeometry(0.28, 10, 8), bodyMat, [0, 0.3, 0.18]);
  } else if (kind === 'flower') {
    add(new THREE.SphereGeometry(0.38, 12, 10), accentMat);
    for (let i = 0; i < 7; i++) {
      const angle = i / 7 * Math.PI * 2;
      const petal = add(new THREE.SphereGeometry(0.4, 12, 8), bodyMat, [Math.cos(angle) * 0.55, Math.sin(angle) * 0.55, 0]);
      petal.scale.set(1, 0.72, 0.75);
    }
    add(new THREE.CylinderGeometry(0.08, 0.11, 0.85, 8), accentMat, [0, -0.82, 0]);
  }
  return group;
}

function buildLandmarks(stage, index) {
  clearLandmarks();
  landmarkGroup = new THREE.Group();
  scene.add(landmarkGroup);
  const color = stage.palette[1];
  const accent = stage.palette[2];
  const anchors = [[-27, -25], [27, -25], [-27, 25], [27, 25]];
  for (let i = 0; i < anchors.length; i++) {
    const kind = i === 0 ? stage.prop : ['donut', 'planet', 'cloud', 'dice', 'flower', 'floatie', 'crown', 'cup', 'sofa'][((index + i) % 9)];
    const landmark = createLandmark(kind, i % 2 ? accent : color, i % 2 ? color : accent);
    landmark.position.set(anchors[i][0], 7 + (i % 2) * 2, anchors[i][1]);
    landmark.scale.setScalar(i === 0 ? 1.15 : 0.78);
    landmark.userData.baseY = landmark.position.y;
    landmark.userData.phase = index * 0.83 + i * 1.7;
    landmarkGroup.add(landmark);
  }
}

function disposePickup(pickup) {
  scene.remove(pickup);
  if (pickup.isSprite) {
    pickup.material.dispose();
    return;
  }
  const geometries = new Set();
  const materials = new Set();
  pickup.traverse(object => {
    if (!object.isMesh) return;
    geometries.add(object.geometry);
    if (Array.isArray(object.material)) object.material.forEach(material => materials.add(material));
    else if (object.material) materials.add(object.material);
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
}

function clearActorsAndEffects() {
  for (const pickup of [...bagPickups, ...mixtapePickups]) disposePickup(pickup);
  bagPickups = [];
  mixtapePickups = [];
  for (const enemy of enemies) enemy.npc.remove();
  enemies = [];
  for (const effect of effects) {
    scene.remove(effect.object);
    if (effect.extra) scene.remove(effect.extra);
    effect.geometry?.dispose();
    effect.material?.dispose();
  }
  effects.length = 0;
  for (const particle of particles) {
    scene.remove(particle.object);
    particle.material.dispose();
  }
  particles.length = 0;
}

function getRandomSpot(minDistance = 0, forPickup = false) {
  const candidate = new THREE.Vector3();
  let last = candidate.clone();
  for (let attempt = 0; attempt < 120; attempt++) {
    candidate.set((Math.random() * 2 - 1) * (ARENA - 6), 0, (Math.random() * 2 - 1) * (ARENA - 6));
    last.copy(candidate);
    if (candidate.distanceTo(player.position) < minDistance) continue;
    if (forPickup && Math.hypot(candidate.x - portalSpot.x, candidate.z - portalSpot.z) < 9) continue;
    if (obstacleSpots.some(point => Math.hypot(candidate.x - point.x, candidate.z - point.z) < point.radius + 2.6)) continue;
    if (forPickup && bagPickups.some(item => item.position.distanceTo(candidate) < 4)) continue;
    if (forPickup && mixtapePickups.some(item => item.position.distanceTo(candidate) < 4)) continue;
    return candidate.clone();
  }
  return last;
}

function createBagPickup() {
  if (bagTex) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: bagTex, color: '#ffffff', transparent: true, depthWrite: false }));
    sprite.scale.set(1.65, 1.8, 1);
    return sprite;
  }
  const fallback = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), new THREE.MeshStandardMaterial({ color: '#ffd95b', emissive: '#56c900', emissiveIntensity: 0.35 }));
  body.scale.set(0.8, 1, 0.55);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.065, 8, 14), new THREE.MeshBasicMaterial({ color: '#b6ff3b' }));
  tie.position.y = 0.48;
  fallback.add(body, tie);
  return fallback;
}

function spawnBag() {
  const pickup = createBagPickup();
  const spot = getRandomSpot(10, true);
  pickup.position.set(spot.x, 1.15, spot.z);
  scene.add(pickup);
  bagPickups.push(pickup);
}

function createMixtapePickup() {
  const tape = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({ color: '#ff62c9', emissive: '#b21c78', emissiveIntensity: 0.65, roughness: 0.28, metalness: 0.18 });
  const faceMat = new THREE.MeshStandardMaterial({ color: '#221331', emissive: '#3b1b50', emissiveIntensity: 0.42, roughness: 0.35 });
  const reelMat = new THREE.MeshStandardMaterial({ color: '#ffe66b', emissive: '#d08c2c', emissiveIntensity: 0.78, metalness: 0.3, roughness: 0.25 });
  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.52, 0.16), shellMat);
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.025), faceMat);
  face.position.z = 0.094;
  tape.add(shell, face);
  for (const x of [-0.15, 0.15]) {
    const reel = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.023, 7, 16), reelMat);
    reel.position.set(x, 0.045, 0.116);
    tape.add(reel);
    const hub = new THREE.Mesh(new THREE.CircleGeometry(0.027, 10), faceMat);
    hub.position.set(x, 0.045, 0.118);
    tape.add(hub);
  }
  const label = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.018), reelMat);
  label.position.set(0, -0.105, 0.116);
  tape.add(label);
  const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.035, 7, 28), new THREE.MeshBasicMaterial({ color: '#baff38', transparent: true, opacity: 0.88 }));
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.y = -0.34;
  tape.add(auraRing);
  return tape;
}

function spawnMixtape() {
  const pickup = createMixtapePickup();
  const spot = getRandomSpot(10, true);
  pickup.position.set(spot.x, 1.15, spot.z);
  scene.add(pickup);
  mixtapePickups.push(pickup);
}

function spawnMogger() {
  if (enemies.length >= MAX_MOGGERS) return;
  const feet = getRandomSpot(18, false);
  const npc = world.addNpc({ model: moggerModel, animations: moggerModel?.animations, feet: [feet.x, 0.2, feet.z], height: 2.3, speed: 2.4, runSpeed: 3.8 });
  scene.add(npc.root);
  enemies.push({ npc, speed: 1.8 + levelIndex * 0.07, hp: 2, dancing: false, styleDanceTimer: 0 });
}

function setupStage(index, announce = true) {
  cancelEmote();
  emoteCooldown = 0;
  emoteSet.clear();
  emoteSetComplete = false;
  styleStreak = 0;
  styleStreakTimer = 0;
  clearActorsAndEffects();
  clearStageGeometry();
  clearLandmarks();
  levelIndex = index;
  bags = 0;
  stageMixtapes = 0;
  mixtapeComplete = false;
  stageTime = 0;
  hitCooldown = 0;
  streakTimer = 0;
  killStreak = 0;
  mewing = false;
  goblinTimer = 0;
  goblinCooldown = 0;
  jesterTimer = 0;
  jesterCooldown = 0;
  moonWardTimer = 0;
  player.setMoveSpeed(5.8, 9.7);
  goblinHorns.visible = false;
  jesterCap.visible = false;
  const stage = STAGES[levelIndex];
  portalSpot = PORTAL_SPOTS[levelIndex];
  applyTheme(stage, levelIndex);
  buildStageGeometry(stage, levelIndex);
  buildLandmarks(stage, levelIndex);
  portal.position.set(portalSpot.x, 2.55, portalSpot.z);
  portal.rotation.set(0, portalSpot.yaw, 0);
  portalGlow.position.set(portalSpot.x, 2.6, portalSpot.z);
  portal.visible = false;
  portalGlow.intensity = 0;
  portalInner.rotation.set(0, 0, 0);
  portalCoreMat.opacity = 0.34;
  player.teleport([0, 0.2, 0]);
  for (let i = 0; i < BAGS_PER_LEVEL; i++) spawnBag();
  for (let i = 0; i < MIXTAPES_PER_LEVEL; i++) spawnMixtape();
  const moggerCount = 1 + Math.floor(levelIndex / 4);
  for (let i = 0; i < moggerCount; i++) spawnMogger();
  if (announce) showAlert(`LEVEL ${String(levelIndex + 1).padStart(2, '0')} — ${stage.name}!`, 1.8);
  updateHud(0, performance.now());
}

function tracer(from, to, color = '#fff478') {
  const geometry = new THREE.BufferGeometry().setFromPoints([from, to]);
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
  const line = new THREE.Line(geometry, material);
  scene.add(line);
  effects.push({ object: line, life: 0.11, maxLife: 0.11, material, geometry });
}

function flash(position) {
  const object = new THREE.Mesh(flashGeometry, flashMaterial);
  object.position.copy(position);
  scene.add(object);
  const light = new THREE.PointLight('#fff0a1', 6, 7, 2);
  light.position.copy(position);
  scene.add(light);
  effects.push({ object, extra: light, life: 0.075, maxLife: 0.075 });
}

function burst(position, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending });
    const object = new THREE.Mesh(particleGeometry, material);
    object.position.copy(position);
    object.scale.setScalar(0.4 + Math.random() * 0.7);
    scene.add(object);
    particles.push({
      object,
      material,
      velocity: new THREE.Vector3((Math.random() - 0.5) * 6, 1.6 + Math.random() * 4.8, (Math.random() - 0.5) * 6),
      life: 0.45 + Math.random() * 0.4,
      maxLife: 0.85,
    });
  }
}

function cancelEmote() {
  player.stopAnimation();
  activeEmote = null;
  activeEmoteTimer = 0;
  fallbackEmote = false;
  player.visual.rotation.set(0, 0, 0);
}

function chooseAuraSignature(name) {
  if (!AURA_SIGNATURES[name]) return;
  auraSignatureName = name;
  auraSignature = AURA_SIGNATURES[name];
  try { localStorage.setItem('swaglord300-aura-style', name); } catch {}
  showAlert(`${auraSignature.label} AURA SIGNATURE • THAT'S YOUR FLAVOR`, 1.7);
  burst(player.position.clone().add(new THREE.Vector3(0, 1.05, 0)), auraSignature.color, 14);
}

function updateModePicker() {
  const locked = running || pendingStageIndex !== null;
  const selectedMode = sandboxMode ? 'sandbox' : 'tour';
  for (const button of modeButtons) {
    const selected = button.dataset.mode === selectedMode;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
    button.disabled = locked;
  }
  modeHintEl.textContent = sandboxMode
    ? 'Roam all ten worlds; follow the arrow to respawning bags or mixtape samples. Every three samples trigger a remix bonus. Ammo and powers are endless; Moggers are harmless.'
    : 'Collect five bags to open each portal. Boo-Bap’s three mixtape samples are optional and grant a bonus; mew to heal, and the Moon saves once.';
}

function chooseGameMode(mode) {
  if (running || pendingStageIndex !== null || !['tour', 'sandbox'].includes(mode)) return;
  sandboxMode = mode === 'sandbox';
  try { localStorage.setItem('swaglord300-game-mode', mode); } catch {}
  try { bestScore = Number(localStorage.getItem(BEST_SCORE_STORAGE[mode])) || 0; } catch { bestScore = 0; }
  bestValueEl.textContent = bestScore.toLocaleString();
  updateModePicker();
  if (['Swaglord300: The Ghost of My Ass', 'SELECT YOUR VIBE', 'THE VIBE TOUR IS COMPLETE', 'SOFT RESET TIME'].includes(menuTitle.textContent)) {
    playBtn.textContent = sandboxMode ? 'ENTER THE SANDBOX' : 'BEGIN THE VIBE TOUR';
  }
}

function performEmote(name) {
  if (!running || !player.active) return;
  if (emoteCooldown > 0) {
    showAlert(`STYLE MOVE READY IN ${Math.ceil(emoteCooldown)}s`);
    return;
  }
  const emote = EMOTES[name];
  if (!emote) return;
  cancelEmote();
  const clipDuration = player.playAnimation(emote.clip, { loop: emote.loop });
  activeEmote = name;
  fallbackEmote = clipDuration === null;
  activeEmoteTimer = emote.loop ? 4.4 : Math.min(3.2, Math.max(0.9, clipDuration ?? 1.4));
  emoteCooldown = sandboxMode ? 0 : 2.6;

  styleStreak = styleStreakTimer > 0 ? styleStreak + 1 : 1;
  styleStreakTimer = 9;
  const playerPos = player.position;
  const impressedMoggers = enemies.filter(enemy => enemy.npc.position.distanceTo(playerPos) < 11);
  const closeMoggers = impressedMoggers.length;
  for (const enemy of impressedMoggers) {
    enemy.styleDanceTimer = 2.4;
    enemy.npc.setVelocity([0, 0, 0]);
    if (!enemy.dancing) {
      enemy.npc.playAnimation('Dance_Loop', { loop: true });
      enemy.dancing = true;
    }
  }
  const multiplier = 1 + Math.min(2, Math.floor((styleStreak - 1) / 3));
  const auraGain = closeMoggers ? 8 + Math.min(4, (closeMoggers - 1) * 2) : 3;
  aura = Math.min(MAX_AURA, aura + auraGain);
  score += (80 + closeMoggers * 110) * multiplier;
  emoteSet.add(name);
  const completedMix = !emoteSetComplete && emoteSet.size === EMOTE_COUNT;
  if (completedMix) {
    emoteSetComplete = true;
    aura = Math.min(MAX_AURA, aura + 18);
    score += 600;
  }
  if (completedMix) {
    showAlert('FULL MOVE SET! • +600 ARCADE PTS • +18 GAME AURA', 2.1);
    const celebrationPoint = player.position.clone().add(new THREE.Vector3(0, 1.05, 0));
    for (const move of Object.values(EMOTES)) burst(celebrationPoint, move.color, 7);
  } else {
    showAlert(closeMoggers
      ? `${emote.label} • YOUR CROWD, YOUR RULES • +${auraGain} AURA`
      : `${emote.label} • YOUR STYLE, YOUR RULES • +${auraGain} AURA`, 1.8);
    burst(player.position.clone().add(new THREE.Vector3(0, 1.05, 0)), emote.color, 12);
  }
}

function collectMixtape(position) {
  stageMixtapes++;
  totalMixtapes++;
  score += 180;
  aura = Math.min(MAX_AURA, aura + 5);
  reserveAmmo = Math.min(MAX_RESERVE_AMMO, reserveAmmo + 1);
  playSfx(scratchSfx);
  burst(position, '#ff62c9', 12);

  const mixProgress = sandboxMode ? totalMixtapes % MIXTAPES_PER_LEVEL : stageMixtapes;
  const mixCompleteNow = sandboxMode
    ? mixProgress === 0
    : stageMixtapes >= MIXTAPES_PER_LEVEL && !mixtapeComplete;
  if (mixCompleteNow) {
    if (!sandboxMode) mixtapeComplete = true;
    score += 750;
    aura = Math.min(MAX_AURA, aura + 18);
    reserveAmmo = Math.min(MAX_RESERVE_AMMO, reserveAmmo + 4);
    playSfx(levelSfx);
    showAlert('BOO-BAP’S MIXTAPE COMPLETE • +750 ARCADE PTS!', 2.1);
    burst(position, '#baff38', 22);
  } else {
    const displayedProgress = sandboxMode && mixProgress === 0 ? MIXTAPES_PER_LEVEL : mixProgress;
    showAlert(`MIXTAPE SAMPLE • ${displayedProgress}/${MIXTAPES_PER_LEVEL} • +180 ARCADE PTS`, 1.5);
  }
  if (sandboxMode) spawnMixtape();
}

function reloadWeapon() {
  if (!running || reloadTimer > 0) return;
  if (sandboxMode) {
    ammo = MAG_SIZE;
    reserveAmmo = MAX_RESERVE_AMMO;
    showAlert('SANDBOX AMMO: INFINITE • PEW RESPONSIBLY', 1.4);
    return;
  }
  if (ammo >= MAG_SIZE) {
    showAlert('MAG IS ALREADY FULL, BESTIE.');
    return;
  }
  if (reserveAmmo <= 0) {
    showAlert('NO SPARE ROUNDS — BAG QUEST TIME.');
    return;
  }
  reloadTimer = 1.05;
  showAlert('RELOADING THE BOOM-BAP…', 1.1);
}

function shoot(event) {
  if (!running || !player.active || reloadTimer > 0) return;
  if (!sandboxMode && ammo <= 0) {
    reloadWeapon();
    return;
  }
  if (!sandboxMode) ammo--;
  playSfx(blasterSfx);
  clearTimeout(hitMarkerTimeout);
  crosshairEl.classList.remove('hit', 'kill');
  camera.updateMatrixWorld(true);
  const origin = camera.position.clone();
  const direction = new THREE.Vector3();
  const isCanvasPointer = event?.currentTarget === renderer.domElement;
  const canUseCursorAim = !player.touch && document.pointerLockElement !== renderer.domElement && (isCanvasPointer || (!event && hasAimPointer));
  if (canUseCursorAim) {
    if (isCanvasPointer) {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width && rect.height) {
        aimPointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
        hasAimPointer = true;
      }
    }
    if (hasAimPointer) {
      aimRaycaster.setFromCamera(aimPointer, camera);
      origin.copy(aimRaycaster.ray.origin);
      direction.copy(aimRaycaster.ray.direction);
    } else camera.getWorldDirection(direction);
  } else camera.getWorldDirection(direction);
  const result = world.castRay(origin, direction, { maxDistance: 58, exclude: player.body });
  const end = result?.point?.clone() ?? origin.clone().addScaledVector(direction, 58);
  tracer(origin, end);
  flash(player.position.clone().add(new THREE.Vector3(0, 1.3, 0)).addScaledVector(direction, 0.55));
  const target = result && enemies.find(enemy => enemy.npc.body === result.body);
  if (!target) return;
  target.hp--;
  playSfx(bonkSfx);
  flashHitMarker(target.hp <= 0);
  burst(result.point, '#ff88c9', 8);
  if (target.hp <= 0) {
    const index = enemies.indexOf(target);
    if (index >= 0) enemies.splice(index, 1);
    target.npc.remove();
    kills++;
    killStreak++;
    streakTimer = 7;
    score += 150 * (1 + Math.min(3, Math.floor((killStreak - 1) / 3)));
    aura = Math.min(MAX_AURA, aura + 10);
    reserveAmmo = Math.min(MAX_RESERVE_AMMO, reserveAmmo + 3);
    showAlert(killStreak > 1 ? `TINY MENACE BONKED • STREAK x${killStreak} • +3 ROUNDS` : 'MOGGER SENT TO NAPTIME • +3 ROUNDS');
  } else {
    showAlert('BONK! THAT TICKLED.');
  }
}

function openPortal() {
  portal.visible = true;
  showAlert('ALL BAGS SECURED — TINY PORTAL OPEN!', 1.8);
  for (const enemy of enemies) {
    enemy.npc.setVelocity([0, 0, 0]);
    if (!enemy.dancing) {
      enemy.dancing = true;
      enemy.npc.playAnimation('Dance_Loop', { loop: true });
    }
  }
}

function endGame(won) {
  if (!running) return;
  cancelEmote();
  const newRecord = score > bestScore;
  if (newRecord) {
    bestScore = score;
    try { localStorage.setItem(BEST_SCORE_STORAGE[sandboxMode ? 'sandbox' : 'tour'], String(bestScore)); } catch {}
  }
  running = false;
  pendingStageIndex = null;
  mewing = false;
  goblinTimer = 0;
  jesterTimer = 0;
  moonWardTimer = 0;
  reloadTimer = 0;
  player.setMoveSpeed(5.8, 9.7);
  goblinHorns.visible = false;
  jesterCap.visible = false;
  player.pause();
  pauseBtn.style.display = 'none';
  emoteStrip.style.display = 'none';
  returnToLobbyBtn.style.display = 'none';
  music.pause();
  menuTitle.textContent = won ? 'THE VIBE TOUR IS COMPLETE' : 'SOFT RESET TIME';
  const recordText = newRecord ? ' • NEW PERSONAL BEST!' : ` • best run ${bestScore.toLocaleString()}`;
  msg.textContent = won
    ? `You made all ${STAGES.length} silly worlds your own. ${totalBags} bags • ${totalMixtapes} mixtape samples • ${kills} gentle bonks • ${score.toLocaleString()} arcade points${recordText}. Your score is just a game number; your style is the story.`
    : `This run ended—not your worth. ${totalBags} bags secured • ${totalMixtapes} mixtape samples • world ${levelIndex + 1} of ${STAGES.length} • ${score.toLocaleString()} arcade points${recordText}. Take a breath, try another route, or call it a day. Showing up counts.`;
  playBtn.textContent = won ? 'TOUR AGAIN' : 'RUN IT BACK';
  menu.style.display = 'flex';
  updateModePicker();
}

function clearStage() {
  if (levelIndex === STAGES.length - 1) {
    const timeBonus = Math.max(0, Math.round(180 - stageTime) * 3);
    score += 1000 + timeBonus;
    playSfx(levelSfx);
    endGame(true);
    return;
  }
  const timeBonus = Math.max(0, Math.round(180 - stageTime) * 3);
  score += 1000 + timeBonus;
  aura = Math.min(MAX_AURA, aura + 24);
  reserveAmmo = Math.min(MAX_RESERVE_AMMO, reserveAmmo + 8);
  playSfx(levelSfx);
  running = false;
  player.pause();
  pauseBtn.style.display = 'none';
  emoteStrip.style.display = 'none';
  returnToLobbyBtn.style.display = 'none';
  music.pause();
  pendingStageIndex = levelIndex + 1;
  menuTitle.textContent = `LEVEL CLEAR: ${STAGES[levelIndex].title}`;
  const mixtapeReport = mixtapeComplete
    ? 'Boo-Bap’s full mixtape recovered • remix bonus secured.'
    : `Optional mixtape hunt: ${stageMixtapes}/${MIXTAPES_PER_LEVEL} samples.`;
  msg.textContent = `World cleared your way. ${mixtapeReport} +1,000 arcade points${timeBonus ? ` • +${timeBonus.toLocaleString()} quick-feet bonus` : ''} • aura topped up • +8 reserve rounds • next up: ${STAGES[pendingStageIndex].title}. The numbers are for fun; your style stays yours.`;
  playBtn.textContent = 'NEXT SILLY LEVEL →';
  menu.style.display = 'flex';
  updateModePicker();
}

function resetRun() {
  pendingStageIndex = null;
  moonFavorSpent = false;
  aura = 112;
  bags = 0;
  totalBags = 0;
  totalMixtapes = 0;
  stageMixtapes = 0;
  mixtapeComplete = false;
  ammo = MAG_SIZE;
  reserveAmmo = 24;
  reloadTimer = 0;
  score = 0;
  kills = 0;
  killStreak = 0;
  streakTimer = 0;
  stageTime = 0;
  damagePulse = 0;
  alertTimer = 0;
  alertEl.classList.remove('pop');
  setupStage(0, true);
  showAlert(sandboxMode ? 'BOO-BAP SAYS: PICK A WORLD AND GET WEIRD!' : 'BOO-BAP SAYS: FIVE BAGS; MIXTAPE SAMPLES ARE BONUS!', 2.2);
}

function showPauseMenu() {
  if (!running || menu.style.display !== 'none') return;
  mewing = false;
  pauseBtn.style.display = 'none';
  emoteStrip.style.display = 'none';
  returnToLobbyBtn.style.display = 'inline-block';
  music.pause();
  menuTitle.textContent = 'TAKE A LITTLE PAUSE';
  msg.textContent = `${STAGES[levelIndex].name} is holding your spot. The timer waits while you pause. Returning to mode select abandons this run; otherwise, come back when you feel like it. Your worth isn't on the scoreboard.`;
  playBtn.textContent = 'BACK TO VIBING';
  menu.style.display = 'flex';
  updateModePicker();
}

renderer.domElement.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  if (!running || menu.style.display !== 'none') return;
  player.pause();
  showPauseMenu();
  menuTitle.textContent = 'GRAPHICS PAUSED';
  msg.textContent = 'Your browser reset the graphics, so the run is safely paused. If the picture comes back, tap BACK TO VIBING to continue; otherwise reload the game.';
});

function returnToLobby() {
  if (!running || menu.style.display === 'none') return;
  running = false;
  pendingStageIndex = null;
  mewing = false;
  cancelEmote();
  player.setMoveSpeed(5.8, 9.7);
  goblinTimer = 0;
  jesterTimer = 0;
  moonWardTimer = 0;
  goblinHorns.visible = false;
  jesterCap.visible = false;
  player.pause();
  pauseBtn.style.display = 'none';
  emoteStrip.style.display = 'none';
  returnToLobbyBtn.style.display = 'none';
  music.pause();
  menuTitle.textContent = 'SELECT YOUR VIBE';
  msg.textContent = 'Pick a tour for the full ten-world challenge, or head into the sandbox to wander, grind bags, hunt mixtape samples, dance, and mess around at your own pace.';
  playBtn.textContent = sandboxMode ? 'ENTER THE SANDBOX' : 'BEGIN THE VIBE TOUR';
  menu.style.display = 'flex';
  updateModePicker();
}

function cycleSandboxWorld(direction) {
  if (!running || !sandboxMode || menu.style.display !== 'none') return;
  const nextIndex = (levelIndex + direction + STAGES.length) % STAGES.length;
  setupStage(nextIndex, false);
  showAlert(`${STAGES[nextIndex].name} • FREE VIBE`, 1.6);
}

function triggerGoblinMode() {
  if (!running || !player.active) return;
  if (!sandboxMode && goblinCooldown > 0) {
    showAlert(`GOBLIN LEGS RECHARGING: ${Math.ceil(goblinCooldown)}s`);
    return;
  }
  goblinTimer = 7;
  goblinCooldown = sandboxMode ? 0 : 17;
  player.setMoveSpeed(8.2, 13.2);
  showAlert('GOBLIN MODE: GREMLIN LEGS GO!', 1.7);
  burst(player.position.clone().add(new THREE.Vector3(0, 1.1, 0)), '#9bff46', 18);
}

function triggerJesterMode() {
  if (!running || !player.active) return;
  if (!sandboxMode && jesterCooldown > 0) {
    showAlert(`JESTER COURT RECONVENES IN ${Math.ceil(jesterCooldown)}s`);
    return;
  }
  jesterTimer = 5.5;
  jesterCooldown = sandboxMode ? 0 : 16;
  showAlert('JESTERMAXXING! EVERYONE GETS A LITTLE DANCE!', 1.8);
  burst(player.position.clone().add(new THREE.Vector3(0, 1.35, 0)), '#cf77ff', 20);
  for (const enemy of enemies) {
    enemy.npc.setVelocity([0, 0, 0]);
    enemy.npc.playAnimation('Dance_Loop', { loop: true });
    enemy.dancing = true;
  }
}

function triggerMoonFavor() {
  if (moonFavorSpent) return;
  moonFavorSpent = true;
  moonWardTimer = 4.5;
  aura = Math.min(MAX_AURA, aura + 38);
  hitCooldown = Math.max(hitCooldown, 4.5);
  playSfx(levelSfx);
  showAlert('THE MOON SAID: NOT TODAY, BESTIE!', 2.1);
  burst(player.position.clone().add(new THREE.Vector3(0, 1.35, 0)), '#ffe78b', 26);
  moonGlow.intensity = 6;
}

goblinChip.addEventListener('click', triggerGoblinMode);
jesterChip.addEventListener('click', triggerJesterMode);
returnToLobbyBtn.addEventListener('click', returnToLobby);
for (const button of modeButtons) {
  button.addEventListener('click', () => chooseGameMode(button.dataset.mode));
}
document.getElementById('world-prev').addEventListener('click', () => cycleSandboxWorld(-1));
document.getElementById('world-next').addEventListener('click', () => cycleSandboxWorld(1));
for (const button of auraSignatureButtons) {
  button.addEventListener('click', () => chooseAuraSignature(button.dataset.auraStyle));
}
for (const button of emoteButtons) {
  button.addEventListener('click', () => performEmote(button.dataset.emote));
}

playBtn.addEventListener('click', () => {
  if (pendingStageIndex !== null) {
    const nextStage = pendingStageIndex;
    pendingStageIndex = null;
    setupStage(nextStage, true);
    menu.style.display = 'none';
    running = true;
  } else if (!running) {
    resetRun();
    menu.style.display = 'none';
    running = true;
  } else {
    menu.style.display = 'none';
  }
  pauseBtn.style.display = 'grid';
  emoteStrip.style.display = 'flex';
  returnToLobbyBtn.style.display = 'none';
  updateModePicker();
  startGraceUntil = performance.now() + 1400;
  player.start();
  if (audioEnabled) music.play().catch(() => {});
});

addEventListener('keydown', event => {
  if (event.code === 'KeyM' && running) mewing = true;
  if (event.repeat) return;
  if (event.code === 'KeyG') triggerGoblinMode();
  if (event.code === 'KeyJ') triggerJesterMode();
  if (EMOTE_KEYS[event.code]) performEmote(EMOTE_KEYS[event.code]);
  if (event.code === 'KeyR') reloadWeapon();
  if (event.code === 'BracketLeft') cycleSandboxWorld(-1);
  if (event.code === 'BracketRight') cycleSandboxWorld(1);
});
addEventListener('keyup', event => {
  if (event.code === 'KeyM') mewing = false;
});
addEventListener('blur', () => { mewing = false; });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) mewing = false;
});

function getRandomPortalDistance(position) {
  return Math.hypot(position.x - portalSpot.x, position.z - portalSpot.z);
}

function updateGameplay(dt) {
  if (!running) return;
  stageTime += dt;
  emoteCooldown = Math.max(0, emoteCooldown - dt);
  styleStreakTimer = Math.max(0, styleStreakTimer - dt);
  if (styleStreakTimer === 0) styleStreak = 0;
  if (activeEmoteTimer > 0) {
    activeEmoteTimer = Math.max(0, activeEmoteTimer - dt);
    if (activeEmoteTimer === 0) {
      player.stopAnimation();
      activeEmote = null;
      fallbackEmote = false;
      player.visual.rotation.set(0, 0, 0);
    } else if (fallbackEmote) {
      player.visual.rotation.set(0, Math.sin(stageTime * 8) * 0.34, Math.sin(stageTime * 14) * 0.16);
    }
  }
  if (reloadTimer > 0) {
    reloadTimer = Math.max(0, reloadTimer - dt);
    if (reloadTimer === 0) {
      const loaded = Math.min(MAG_SIZE - ammo, reserveAmmo);
      ammo += loaded;
      reserveAmmo -= loaded;
      showAlert(`CLICK-CLACK • ${ammo} IN THE MAG`, 1.1);
    }
  }
  hitCooldown = Math.max(0, hitCooldown - dt);
  streakTimer = Math.max(0, streakTimer - dt);
  goblinCooldown = Math.max(0, goblinCooldown - dt);
  jesterCooldown = Math.max(0, jesterCooldown - dt);
  jesterTimer = Math.max(0, jesterTimer - dt);
  moonWardTimer = Math.max(0, moonWardTimer - dt);
  if (goblinTimer > 0) {
    goblinTimer = Math.max(0, goblinTimer - dt);
    if (goblinTimer === 0) player.setMoveSpeed(5.8, 9.7);
  }
  if (!streakTimer) killStreak = 0;
  const playerPosition = player.position;
  if (mewing) aura = Math.min(MAX_AURA, aura + dt * 4.5);
  const slow = mewing ? 0.38 : 1;

  for (const pickup of [...bagPickups]) {
    pickup.position.y = 1.15 + Math.sin(stageTime * 4 + pickup.position.x) * 0.24;
    if (pickup.isSprite) pickup.material.rotation = Math.sin(stageTime * 1.8) * 0.07;
    const pickupRange = goblinTimer > 0 ? 3.4 : 1.7;
    if (pickup.position.distanceTo(playerPosition.clone().setY(1.15)) < pickupRange) {
      const index = bagPickups.indexOf(pickup);
      if (index >= 0) bagPickups.splice(index, 1);
      disposePickup(pickup);
      bags++;
      totalBags++;
      const auraGodMultiplier = (goblinTimer > 0 ? 2 : 1) * (jesterTimer > 0 ? 2 : 1);
      score += 300 * auraGodMultiplier * (1 + Math.min(3, Math.floor(killStreak / 3)));
      aura = Math.min(MAX_AURA, aura + 14);
      reserveAmmo = Math.min(MAX_RESERVE_AMMO, reserveAmmo + 4);
      playSfx(bagSfx);
      playSfx(scratchSfx);
      burst(pickup.position, '#baff38', 14);
      if (!sandboxMode && bags >= BAGS_PER_LEVEL) {
        openPortal();
      } else {
        showAlert(sandboxMode
          ? 'SANDBOX BAG • THE GRIND GOES ON!'
          : ['MAJOR BAG ALERT!', 'CASH MONEY CONFETTI!', 'THE BAG ACQUIRED A BAG!'][Math.floor(Math.random() * 3)]);
        if (sandboxMode) spawnBag();
        if (enemies.length < MAX_MOGGERS) spawnMogger();
      }
    }
  }

  for (const tape of [...mixtapePickups]) {
    tape.position.y = 1.15 + Math.sin(stageTime * 3.2 + tape.position.x) * 0.2;
    tape.rotation.y += dt * 0.85;
    tape.rotation.z = Math.sin(stageTime * 1.5 + tape.position.z) * 0.08;
    if (tape.position.distanceTo(playerPosition.clone().setY(1.15)) < 1.8) {
      const index = mixtapePickups.indexOf(tape);
      if (index >= 0) mixtapePickups.splice(index, 1);
      const pickupPosition = tape.position.clone();
      disposePickup(tape);
      collectMixtape(pickupPosition);
    }
  }

  if (!sandboxMode && bags >= BAGS_PER_LEVEL) {
    portalGlow.intensity = 4.5 + Math.sin(stageTime * 5) * 1.1;
    portalInner.rotation.z += dt * 2.2;
    portal.rotation.y = portalSpot.yaw + Math.sin(stageTime * 1.4) * 0.045;
    portalCoreMat.opacity = 0.25 + Math.sin(stageTime * 4) * 0.08;
    if (getRandomPortalDistance(playerPosition) < 2.85) {
      clearStage();
      return;
    }
  }

  const stageParty = jesterTimer > 0 || moonWardTimer > 0 || (!sandboxMode && bags >= BAGS_PER_LEVEL);
  for (const enemy of enemies) {
    enemy.styleDanceTimer = Math.max(0, enemy.styleDanceTimer - dt);
    if (stageParty || enemy.styleDanceTimer > 0) {
      enemy.npc.setVelocity([0, 0, 0]);
      if (!enemy.dancing) {
        enemy.npc.playAnimation('Dance_Loop', { loop: true });
        enemy.dancing = true;
      }
      continue;
    }
    if (enemy.dancing) {
      enemy.npc.stopAnimation();
      enemy.dancing = false;
    }
    const direction = playerPosition.clone().sub(enemy.npc.position).setY(0);
    const distance = direction.length();
    if (distance > 0.001) {
      direction.normalize();
      enemy.npc.setVelocity([direction.x * enemy.speed * slow, 0, direction.z * enemy.speed * slow]);
      enemy.npc.faceDirection([direction.x, 0, direction.z]);
    }
    if (distance < 1.5 && hitCooldown <= 0 && !sandboxMode) {
      aura -= 6;
      hitCooldown = 1.15;
      damagePulse = 0.78;
      playSfx(bonkSfx);
      player.setVelocity([-direction.x * 7, 3.2, -direction.z * 7]);
      showAlert('BONKED • GAME METER −6 • YOU\'RE STILL YOU', 1.35);
      burst(playerPosition.clone().add(new THREE.Vector3(0, 0.9, 0)), '#ffc0dc', 7);
    }
  }
  if (!sandboxMode && aura <= 30 && !moonFavorSpent) triggerMoonFavor();
  if (!sandboxMode && aura <= 0) endGame(false);
}

function updateEffects(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const effect = effects[i];
    effect.life -= dt;
    if (effect.material) effect.material.opacity = Math.max(0, effect.life / effect.maxLife);
    if (effect.life <= 0) {
      scene.remove(effect.object);
      if (effect.extra) scene.remove(effect.extra);
      effect.geometry?.dispose();
      effect.material?.dispose();
      effects.splice(i, 1);
    }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.life -= dt;
    particle.velocity.y -= 6.5 * dt;
    particle.object.position.addScaledVector(particle.velocity, dt);
    particle.object.rotation.x += dt * 4;
    particle.object.rotation.y += dt * 5;
    particle.material.opacity = Math.max(0, particle.life / particle.maxLife);
    particle.object.scale.multiplyScalar(Math.max(0.9, 1 - dt * 0.48));
    if (particle.life <= 0) {
      scene.remove(particle.object);
      particle.material.dispose();
      particles.splice(i, 1);
    }
  }
}

function setTextIfChanged(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

function updateHud(dt, time) {
  const stage = STAGES[levelIndex];
  setTextIfChanged(stageNumberEl, sandboxMode ? 'SANDBOX • FREE VIBE' : `STAGE ${String(levelIndex + 1).padStart(2, '0')} / ${STAGES.length}`);
  setTextIfChanged(stageNameEl, stage.name);
  setTextIfChanged(stageQuipEl, stage.line);
  const displayedAura = Math.max(0, Math.round(aura));
  setTextIfChanged(auraValueEl, String(displayedAura));
  auraFillEl.parentElement.setAttribute('aria-valuenow', String(THREE.MathUtils.clamp(displayedAura, 0, MAX_AURA)));
  auraFillEl.style.width = `${THREE.MathUtils.clamp(aura / MAX_AURA, 0, 1) * 100}%`;
  auraFillEl.classList.toggle('critical', aura < 34);
  setTextIfChanged(bagValueEl, sandboxMode ? `${totalBags.toLocaleString()} TOTAL` : `${bags} / ${BAGS_PER_LEVEL}`);
  const mixProgress = sandboxMode
    ? (totalMixtapes ? ((totalMixtapes - 1) % MIXTAPES_PER_LEVEL) + 1 : 0)
    : stageMixtapes;
  setTextIfChanged(mixtapeValueEl, sandboxMode
    ? `${mixProgress}/${MIXTAPES_PER_LEVEL} • ${totalMixtapes} TOTAL`
    : `${stageMixtapes}/${MIXTAPES_PER_LEVEL}`);
  setTextIfChanged(ammoValueEl, sandboxMode ? '∞ / ∞' : reloadTimer > 0 ? 'LOADING…' : `${String(ammo).padStart(2, '0')} / ${String(reserveAmmo).padStart(2, '0')}`);
  setTextIfChanged(stageTimeEl, sandboxMode ? '∞' : `${String(Math.floor(stageTime / 60)).padStart(2, '0')}:${String(Math.floor(stageTime % 60)).padStart(2, '0')}`);
  worldCycleEl.style.display = sandboxMode && running && menu.style.display === 'none' ? 'flex' : 'none';
  setTextIfChanged(scoreValueEl, score.toLocaleString());
  if (sandboxMode && score > bestScore) {
    bestScore = score;
    try { localStorage.setItem(BEST_SCORE_STORAGE.sandbox, String(bestScore)); } catch {}
  }
  setTextIfChanged(bestValueEl, bestScore.toLocaleString());
  setTextIfChanged(streakValueEl, styleStreakTimer > 0 ? `STYLE FLOW x${styleStreak}` : killStreak > 1 ? `STREAK x${killStreak}` : `${kills} BONKS`);
  const objectiveText = sandboxMode ? 'SANDBOX • DO YOUR THING' : bags >= BAGS_PER_LEVEL ? 'PORTAL OPEN • GO WANDER OVER' : `BAG QUEST ${bags}/${BAGS_PER_LEVEL}`;
  setTextIfChanged(objectiveEl, objectiveText);
  updateWaypoint(player.position);
  setTextIfChanged(goblinStatusEl, goblinTimer > 0 ? `${Math.ceil(goblinTimer)}s GREMLIN` : goblinCooldown > 0 ? `${Math.ceil(goblinCooldown)}s` : 'READY');
  setTextIfChanged(jesterStatusEl, jesterTimer > 0 ? `${Math.ceil(jesterTimer)}s PARTY` : jesterCooldown > 0 ? `${Math.ceil(jesterCooldown)}s` : 'READY');
  setTextIfChanged(moonStatusEl, moonWardTimer > 0 ? `WARD ${Math.ceil(moonWardTimer)}s` : moonFavorSpent ? 'SAVED YOU' : 'SAVE READY');
  const moveSetLabel = emoteSetComplete ? 'MIX DONE!' : `MIX ${emoteSet.size}/${EMOTE_COUNT}`;
  if (moveSetStatusEl.textContent !== moveSetLabel) moveSetStatusEl.textContent = moveSetLabel;
  moveSetStatusEl.classList.toggle('complete', emoteSetComplete);
  goblinChip.classList.toggle('active', goblinTimer > 0);
  jesterChip.classList.toggle('active', jesterTimer > 0);
  moonChip.classList.toggle('active', moonWardTimer > 0);
  for (const button of emoteButtons) {
    const selected = button.dataset.emote === activeEmote;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
  for (const button of auraSignatureButtons) {
    const selected = button.dataset.auraStyle === auraSignatureName;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
  document.documentElement.style.setProperty('--danger', `${THREE.MathUtils.clamp((34 - aura) / 34, 0, 1) * 0.64}`);
  damagePulse = Math.max(0, damagePulse - dt * 1.8);
  damageFx.style.opacity = `${damagePulse}`;
  alertTimer = Math.max(0, alertTimer - dt);
  if (!alertTimer) alertEl.classList.remove('pop');

  goblinHorns.visible = goblinTimer > 0;
  jesterCap.visible = jesterTimer > 0;
  const playerPos = player.position;
  const orbit = time * 0.00072;
  moonBuddy.position.set(
    playerPos.x + Math.cos(orbit) * 1.55,
    playerPos.y + 2.35 + Math.sin(orbit * 2) * 0.22,
    playerPos.z + Math.sin(orbit) * 1.25 + 0.35
  );
  moonBuddy.rotation.y = Math.sin(orbit) * 0.2;
  moonHalo.rotation.z += dt * 0.7;
  moonGlow.position.copy(moonBuddy.position);
  moonGlow.intensity = moonWardTimer > 0 ? 6 : 1.6 + Math.sin(orbit * 2) * 0.25;
  ghostBuddy.position.set(
    playerPos.x - Math.cos(orbit + 0.7) * 1.45,
    playerPos.y + 2.08 + Math.sin(orbit * 2.2 + 0.7) * 0.18,
    playerPos.z - Math.sin(orbit + 0.7) * 1.15
  );
  ghostBuddy.rotation.y = Math.sin(orbit + 0.7) * 0.16;
  ghostGlow.position.copy(ghostBuddy.position);
  ghostGlow.intensity = 1.15 + Math.sin(orbit * 2) * 0.18;

  mewRing.visible = running && (mewing || goblinTimer > 0 || jesterTimer > 0 || moonWardTimer > 0 || activeEmoteTimer > 0);
  if (mewRing.visible) {
    mewRing.position.set(playerPos.x, 0.09, playerPos.z);
    const pulse = 1.08 + Math.sin(time * 0.008) * 0.12;
    mewRing.scale.setScalar(pulse);
    if (moonWardTimer > 0) mewRing.material.color.set('#ffe78b');
    else if (goblinTimer > 0) mewRing.material.color.set('#9bff46');
    else if (jesterTimer > 0) mewRing.material.color.set('#cf77ff');
    else if (activeEmote) mewRing.material.color.set(EMOTES[activeEmote].color);
    else mewRing.material.color.set(auraSignature.color);
  }
  if (landmarkGroup) {
    for (const landmark of landmarkGroup.children) {
      landmark.position.y = landmark.userData.baseY + Math.sin(time * 0.0012 + landmark.userData.phase) * 0.42;
      landmark.rotation.y += dt * (0.18 + landmark.userData.phase * 0.012);
      landmark.rotation.z = Math.sin(time * 0.0007 + landmark.userData.phase) * 0.06;
    }
  }
  pinkLight.intensity = 22 + Math.sin(time * 0.0013) * 4;
  cyanLight.intensity = 21 + Math.cos(time * 0.0011) * 4;
}

setupStage(0, false);
updateModePicker();
const timer = new THREE.Timer();
renderer.setAnimationLoop(time => {
  timer.update(time);
  const dt = Math.min(0.05, Math.max(0, timer.getDelta()));
  world.advance(dt, {
    paused: !running || !player.active,
    afterStep: step => updateGameplay(step),
  });
  if (running && !player.active && menu.style.display === 'none' && performance.now() > startGraceUntil) showPauseMenu();
  updateEffects(dt);
  updateHud(dt, time);
  renderer.render(scene, camera);
});
playBtn.disabled = false;
playBtn.textContent = sandboxMode ? 'ENTER THE SANDBOX' : 'BEGIN THE VIBE TOUR';
}

bootGame().catch(error => {
  console.error('Swaglord300 could not initialize.', error);
  const menu = document.getElementById('menu');
  const title = document.getElementById('menu-title');
  const message = document.getElementById('msg');
  const play = document.getElementById('play');
  const lobby = document.getElementById('return-to-lobby');
  if (title) title.textContent = 'THE VIBE COULD NOT LOAD';
  if (message) message.textContent = 'Your browser could not initialize the 3D game. Check that WebGL2 is enabled, close other graphics-heavy tabs, and reload. If it keeps happening, share the preview console error.';
  if (play) {
    play.disabled = true;
    play.textContent = 'GAME UNAVAILABLE';
  }
  if (lobby) lobby.style.display = 'none';
  document.querySelectorAll('[data-mode]').forEach(button => { button.disabled = true; });
  if (menu) menu.style.display = 'flex';
});
