import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createWorld } from './rosie/roseblox.js';
import { HOUSES, CLIENTS } from './story.js';
import { createRun, commitSale, completeDay, recordHouseSwitch, finishRun, runTransitionSmokeTests } from './gameRules.js';

// Run the sale, failed-deal, switch, and no-sale scenarios against the same state rules
// the live game uses. These are pure checks and do not touch the renderer or world.
runTransitionSmokeTests();

// ---------- Renderer and scene ----------
const container = document.getElementById('game-container');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.background = makeGradient();
scene.fog = new THREE.Fog(0xc7cfcf, 34, 92);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 200);
const particleCount = 42;
const particlePositions = new Float32Array(particleCount * 3);
const particleColors = new Float32Array(particleCount * 3);
const particleVelocities = Array.from({ length: particleCount }, () => new THREE.Vector3());
const particleLives = new Float32Array(particleCount);
for (let i = 0; i < particleCount; i++) particlePositions[i * 3 + 1] = -1000;
const particleGeometry = new THREE.BufferGeometry();
particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3).setUsage(THREE.DynamicDrawUsage));
particleGeometry.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));
const particleMaterial = new THREE.PointsMaterial({ size: 0.13, vertexColors: true, transparent: true, opacity: 0.92, depthWrite: false, sizeAttenuation: true });
const particleSystem = new THREE.Points(particleGeometry, particleMaterial);
particleSystem.frustumCulled = false;
scene.add(particleSystem);
scene.add(new THREE.HemisphereLight(0xdfe8f0, 0x5a6a4a, 0.7));
const sun = new THREE.DirectionalLight(0xfff1dd, 2.2);
sun.position.set(20, 30, 15);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 30, bottom: -30 });
scene.add(sun);

function makeGradient() {
  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, '#7f9cb5');
  gradient.addColorStop(1, '#c7cfcf');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 2, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function loadTile(url, repeatX, repeatY) {
  const texture = new THREE.TextureLoader().load(url);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const world = await createWorld();
const sidingTexture = loadTile('assets/siding-tile.webp', 1, 1);
const signs = {};
const sideDoors = {};
const screenDoors = {};
const roofMeshes = {};
const leakStains = {};
const fixtures = {};

function block(width, height, depth, x, y, z, material, solid = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  if (solid) world.addStaticMesh(mesh);
  return mesh;
}

function prop(width, height, depth, x, y, z, color, materialOptions = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), new THREE.MeshStandardMaterial({ color, ...materialOptions }));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

const facadeTrimMaterial = new THREE.MeshStandardMaterial({ color: 0xe2d5b9, roughness: 0.82 });
const windowGlassMaterial = new THREE.MeshStandardMaterial({ color: 0x91adb4, emissive: 0x263b3f, emissiveIntensity: 0.16, roughness: 0.3, metalness: 0.08 });
function addFrontWindow(x, y, z, shutterColor) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const shutters = new THREE.MeshStandardMaterial({ color: shutterColor, roughness: 0.9 });
  const add = (width, height, depth, px, py, pz, material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(px, py, pz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  add(1.56, 1.08, 0.05, 0, 0, 0, windowGlassMaterial);
  add(0.11, 1.32, 0.08, -0.84, 0, 0.04, facadeTrimMaterial);
  add(0.11, 1.32, 0.08, 0.84, 0, 0.04, facadeTrimMaterial);
  add(1.78, 0.11, 0.08, 0, -0.65, 0.04, facadeTrimMaterial);
  add(1.78, 0.11, 0.08, 0, 0.65, 0.04, facadeTrimMaterial);
  add(0.055, 1.08, 0.09, 0, 0, 0.07, facadeTrimMaterial);
  add(1.56, 0.055, 0.09, 0, 0, 0.07, facadeTrimMaterial);
  add(0.22, 1.4, 0.09, -1.02, 0, 0.015, shutters);
  add(0.22, 1.4, 0.09, 1.02, 0, 0.015, shutters);
  scene.add(group);
}

// One small street, front doors toward +Z.
block(120, 1, 80, 0, -0.5, 0, new THREE.MeshStandardMaterial({ map: loadTile('assets/lawn-tile.webp', 24, 16) }));
block(120, 0.05, 6, 0, 0.02, 14, new THREE.MeshStandardMaterial({ color: 0x55585a }), false);
block(120, 0.12, 2, 0, 0.06, 10, new THREE.MeshStandardMaterial({ color: 0xb0aca2 }), false);
const invisibleBoundaryMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, colorWrite: false });
function boundaryWall(width, height, depth, x, z) {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), invisibleBoundaryMaterial);
  wall.position.set(x, height / 2, z);
  wall.castShadow = wall.receiveShadow = false;
  scene.add(wall);
  world.addStaticMesh(wall);
}
boundaryWall(120, 8, 0.5, 0, -39.75);
boundaryWall(120, 8, 0.5, 0, 39.75);
boundaryWall(0.5, 8, 80, -59.75, 0);
boundaryWall(0.5, 8, 80, 59.75, 0);

function addHouse(house) {
  const x = house.x;
  const height = 3;
  const siding = new THREE.MeshStandardMaterial({ map: sidingTexture, color: house.color });
  const wood = new THREE.MeshStandardMaterial({ color: 0x75543d });
  block(10.4, 0.2, 10.4, x, 0.1, 0, new THREE.MeshStandardMaterial({ color: 0x8a6a4a }));
  block(10, 0.2, 0.3, x, 3.1, 0, siding, false);

  if (house.id === 'ranch') {
    // The side entrance is wider than the front opening and has a visible swinging panel.
    block(0.3, height, 4.9, x - 5, height / 2, -2.55, siding);
    block(0.3, height, 2.9, x - 5, height / 2, 3.55, siding);
    block(0.3, 0.6, 2.2, x - 5, 2.7, 1, siding);
    const hinge = new THREE.Group();
    hinge.position.set(x - 5.16, 0, -0.1);
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.4, 2.1), wood);
    doorPanel.position.set(0, 1.2, 1.05);
    doorPanel.castShadow = true;
    hinge.add(doorPanel);
    hinge.userData.panel = doorPanel;
    scene.add(hinge);
    sideDoors[house.id] = hinge;
  } else {
    block(0.3, height, 10, x - 5, height / 2, 0, siding);
  }
  block(0.3, height, 10, x + 5, height / 2, 0, siding);
  block(10, height, 0.3, x, height / 2, -5, siding);
  const frontEntryWidth = house.id === 'ranch' ? 1.2 : 2;
  const frontWallWidth = (10 - frontEntryWidth) / 2;
  const frontWallOffset = (10 + frontEntryWidth) / 4;
  block(frontWallWidth, height, 0.3, x - frontWallOffset, height / 2, 5, siding);
  block(frontWallWidth, height, 0.3, x + frontWallOffset, height / 2, 5, siding);
  block(4, height, 0.3, x - 3, height / 2, 0, siding);
  block(4, height, 0.3, x + 3, height / 2, 0, siding);

  const shutterColor = house.id === 'colonial' ? 0x705349 : house.id === 'bungalow' ? 0x536b62 : 0x5d6a55;
  addFrontWindow(x - 3.25, 1.88, 5.18, shutterColor);
  addFrontWindow(x + 3.25, 1.88, 5.18, shutterColor);
  prop(0.12, 2.5, 0.1, x - frontEntryWidth / 2 - 0.06, 1.25, 5.2, 0xe2d5b9);
  prop(0.12, 2.5, 0.1, x + frontEntryWidth / 2 + 0.06, 1.25, 5.2, 0xe2d5b9);
  prop(frontEntryWidth + 0.28, 0.12, 0.1, x, 2.5, 5.2, 0xe2d5b9);
  for (const side of [-1, 1]) {
    prop(0.18, 0.38, 0.15, x + side * (frontEntryWidth / 2 + 0.48), 2.05, 5.24, 0xe6bd70, { emissive: 0x80501f, emissiveIntensity: 0.32, roughness: 0.42 });
  }

  if (house.id === 'ranch') {
    const screenDoor = new THREE.Group();
    screenDoor.position.set(x - frontEntryWidth / 2, 0, 5.17);
    const screenPanel = new THREE.Mesh(new THREE.BoxGeometry(frontEntryWidth, 2.3, 0.045), new THREE.MeshStandardMaterial({ color: 0x343c37, transparent: true, opacity: 0.48, side: THREE.DoubleSide }));
    screenPanel.position.set(frontEntryWidth / 2, 1.15, 0);
    screenPanel.castShadow = true;
    screenDoor.add(screenPanel);
    screenDoor.rotation.y = -0.82;
    screenDoors.ranch = screenDoor;
    scene.add(screenDoor);
  }

  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 3, 4), new THREE.MeshStandardMaterial({ color: 0x5a4038 }));
  roof.position.set(x, 4.6, 0);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  scene.add(roof);
  roofMeshes[house.id] = roof;
  block(10, 0.3, 3, x, 0.15, 6.6, new THREE.MeshStandardMaterial({ color: 0x9a8d7a }));
  block(2.1, 0.07, 3.8, x, 0.06, 8.8, new THREE.MeshStandardMaterial({ color: 0xb6aa91, roughness: 0.94 }), false);
  block(9.5, 0.16, 2.55, x, 2.82, 6.72, new THREE.MeshStandardMaterial({ color: 0x75543d, roughness: 0.88 }), false);
  prop(9.65, 0.2, 0.13, x, 2.72, 8.0, 0x644735);
  for (const side of [-1, 1]) {
    prop(0.16, 2.62, 0.16, x + side * 4.35, 1.38, 7.72, 0xe2d5b9);
  }

  const houseFixtures = {};
  if (house.id === 'ranch') {
    prop(2.8, 0.75, 1.15, x, 0.55, 3, 0x68715f);
    prop(2.1, 0.6, 1.1, x - 1.3, 0.45, -3.2, 0x715a48);
    houseFixtures.closetDoor = prop(0.1, 2.2, 1.3, x + 3.75, 1.2, -3.2, 0x8a7055);
  } else if (house.id === 'bungalow') {
    prop(2.7, 0.7, 1.1, x, 0.5, 3.1, 0x738071);
    prop(2.3, 1.1, 0.7, x - 2.7, 0.65, -3.1, 0x8b795f);
    houseFixtures.waterHeater = prop(0.75, 1.65, 0.7, x + 3.6, 0.95, -3.5, 0x777e7b, { metalness: 0.3, roughness: 0.65 });
    houseFixtures.pantry = prop(1.2, 1.9, 0.12, x + 2.7, 1.0, -4.65, 0x725a43);
    const stain = new THREE.Mesh(new THREE.CircleGeometry(0.75, 18), new THREE.MeshBasicMaterial({ color: 0x765344, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }));
    stain.rotation.x = -Math.PI / 2;
    stain.position.set(x, 2.97, -2.6);
    scene.add(stain);
    leakStains[house.id] = stain;
  } else {
    prop(2.4, 0.85, 1.1, x - 2.1, 0.55, -2.8, 0x624d3e);
    houseFixtures.hollowPanel = prop(0.08, 2.15, 1.2, x + 3.95, 1.15, -3.1, 0x8d7357);
    houseFixtures.rail = prop(0.12, 0.12, 5.2, x + 4.2, 1.5, 1.7, 0x5f4938);
    houseFixtures.rail.visible = false;
    for (let step = 0; step < 14; step++) {
      prop(2.2, 0.16, 0.64, x + 3.25, 0.14 + step * 0.16, 4.55 - step * 0.45, 0x745439);
    }
  }
  fixtures[house.id] = houseFixtures;

  const signGroup = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, 0.1), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  post.position.y = 0.8;
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.05), new THREE.MeshStandardMaterial({ color: 0xb23a2a }));
  board.position.y = 1.4;
  signGroup.add(post, board);
  signGroup.position.set(x + 4, 0, 9);
  scene.add(signGroup);
  signs[house.id] = { group: signGroup, board };
}
HOUSES.forEach(addHouse);

const player = await world.addPlayer({ camera, canvas: renderer.domElement, feet: [0, 0.2, 18], height: 1.75, radius: 0.27, speed: 3.6, runSpeed: 5.2, view: 'first', jumpSpeed: 0 });
scene.add(player.root);

// ---------- Run state and local checkpoint ----------
const SAVE_KEY = 'closing-costs-progress-v1';

function readProgress() {
  try {
    const payload = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null');
    const data = payload?.run;
    if (payload?.version !== 1 || !data || !Number.isInteger(data.day) || data.day < 0 || data.day > CLIENTS.length) {
      try { localStorage.removeItem(SAVE_KEY); } catch {}
      return null;
    }
    const houseIds = new Set(HOUSES.map(item => item.id));
    const clientIds = new Set(CLIENTS.map(item => item.id));
    const sales = (Array.isArray(data.sales) ? data.sales : []).filter(sale => sale && houseIds.has(sale.houseId) && clientIds.has(sale.clientId) && Number.isFinite(sale.price));
    const soldByHouse = Object.fromEntries(sales.map(sale => [sale.houseId, sale]));
    return {
      run: {
        day: data.day,
        commission: Number.isFinite(data.commission) ? data.commission : sales.reduce((sum, sale) => sum + Math.round(sale.price * 0.03), 0),
        sales,
        outcomes: Array.isArray(data.outcomes) ? data.outcomes.slice(0, CLIENTS.length) : [],
        soldByHouse,
        processedSales: new Set(Array.isArray(data.processedSales) ? data.processedSales : sales.map(sale => `${sale.day}:${sale.clientId}`)),
        completedDays: new Set(Array.isArray(data.completedDays) ? data.completedDays : []),
        memories: Array.isArray(data.memories) ? data.memories : [],
        collectedSigns: new Set((Array.isArray(data.collectedSigns) ? data.collectedSigns : []).filter(id => houseIds.has(id))),
        finished: Boolean(data.finished),
      },
      session: payload.session && typeof payload.session === 'object' ? payload.session : null,
    };
  } catch {
    try { localStorage.removeItem(SAVE_KEY); } catch {}
    return null;
  }
}

const savedProgress = readProgress();
let savedSession = savedProgress?.session ?? null;
let run = savedProgress?.run ?? createRun();
let phase = 'title';
let pauseReturnPhase = null;
let progressSaveAccumulator = 0;
let client = null;
let house = null;
let buyer = null;
let currentRoom = -1;
let tourStates = new Map();
let leadTransit = null;
let entrySoundPlayed = false;
const porchResidents = [];
const residentTraces = [];
const notebook = [];

const hud = document.getElementById('hud');
const panel = document.getElementById('panel');
const notePanel = document.getElementById('notebook');
const actionPrompt = document.getElementById('action-prompt');
const impactFlash = document.getElementById('impact-flash');
const music = new Audio('assets/audio/lounge-loop.mp3');
music.loop = true;
music.volume = 0.4;
const bell = new Audio('assets/audio/doorbell.mp3');
const cues = {
  ranch: new Audio('assets/audio/ranch-screen-door.mp3'),
  bungalow: new Audio('assets/audio/bungalow-wind-chime.mp3'),
  colonial: new Audio('assets/audio/colonial-stair-creak.mp3'),
  brochure: new Audio('assets/audio/driver-brochure-fold.mp3'),
};
for (const cue of Object.values(cues)) cue.volume = 0.48;
let audioContext = null;
const feel = { shakeLeft: 0, shakeDuration: 0, shakeStrength: 0, hitStopLeft: 0, flashTimer: 0 };
let flashTimeout = 0;

function playSfx(kind = 'ui') {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  if (!audioContext) audioContext = new AudioContextClass();
  if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
  const profiles = {
    ui: [740, 0.045, 'sine'], inspect: [445, 0.075, 'triangle'], lead: [570, 0.09, 'triangle'],
    disclose: [350, 0.1, 'sine'], switch: [520, 0.08, 'triangle'], door: [220, 0.16, 'sawtooth'],
    impact: [165, 0.17, 'triangle'], sale: [660, 0.16, 'triangle'], fail: [185, 0.19, 'sawtooth'],
    pickup: [880, 0.12, 'sine'], pause: [430, 0.09, 'sine'],
  };
  const [baseFrequency, duration, type] = profiles[kind] ?? profiles.ui;
  const variation = 0.96 + Math.random() * 0.08;
  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(baseFrequency * variation, now);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(45, baseFrequency * variation * (kind === 'fail' ? 0.62 : 0.82)), now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.055, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.015);
}

function spawnParticles(position, tint = 0xf2c879, count = 14) {
  const color = new THREE.Color(tint);
  let spawned = 0;
  for (let i = 0; i < particleCount && spawned < count; i++) {
    if (particleLives[i] > 0) continue;
    const index = spawned++;
    const offset = i * 3;
    particlePositions[offset] = position.x + (Math.random() - 0.5) * 0.22;
    particlePositions[offset + 1] = position.y + (Math.random() - 0.5) * 0.18;
    particlePositions[offset + 2] = position.z + (Math.random() - 0.5) * 0.22;
    particleColors[offset] = color.r;
    particleColors[offset + 1] = color.g;
    particleColors[offset + 2] = color.b;
    particleVelocities[i].set((Math.random() - 0.5) * 2.4, 1 + Math.random() * 2.2, (Math.random() - 0.5) * 2.4);
    particleLives[i] = 0.42 + Math.random() * 0.24;
  }
  particleGeometry.attributes.position.needsUpdate = true;
  particleGeometry.attributes.color.needsUpdate = true;
}

function updateParticles(dt) {
  let changed = false;
  for (let i = 0; i < particleCount; i++) {
    if (particleLives[i] <= 0) continue;
    const offset = i * 3;
    particleLives[i] -= dt;
    if (particleLives[i] <= 0) {
      particlePositions[offset + 1] = -1000;
      particleVelocities[i].set(0, 0, 0);
      changed = true;
      continue;
    }
    particleVelocities[i].y -= 4.5 * dt;
    particlePositions[offset] += particleVelocities[i].x * dt;
    particlePositions[offset + 1] += particleVelocities[i].y * dt;
    particlePositions[offset + 2] += particleVelocities[i].z * dt;
    changed = true;
  }
  if (changed) particleGeometry.attributes.position.needsUpdate = true;
}

function triggerGameFeel({ shake = 0, duration = 0.16, hitStop = 0, flash = 'rgba(255, 244, 211, .2)' } = {}) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) shake = 0;
  feel.shakeLeft = Math.max(feel.shakeLeft, duration);
  feel.shakeDuration = Math.max(feel.shakeDuration, duration);
  feel.shakeStrength = Math.max(feel.shakeStrength, shake);
  feel.hitStopLeft = Math.max(feel.hitStopLeft, hitStop);
  if (impactFlash) {
    impactFlash.style.background = flash;
    impactFlash.classList.add('visible');
    clearTimeout(flashTimeout);
    flashTimeout = setTimeout(() => impactFlash.classList.remove('visible'), 100);
  }
}

function updateGameFeel(dt) {
  if (feel.hitStopLeft > 0) feel.hitStopLeft = Math.max(0, feel.hitStopLeft - dt);
  if (feel.shakeLeft > 0) {
    feel.shakeLeft = Math.max(0, feel.shakeLeft - dt);
    const strength = feel.shakeStrength * (feel.shakeLeft / Math.max(0.001, feel.shakeDuration));
    renderer.domElement.style.transform = `translate(${(Math.random() - 0.5) * strength}px, ${(Math.random() - 0.5) * strength}px)`;
  } else {
    renderer.domElement.style.transform = '';
    feel.shakeStrength = 0;
    feel.shakeDuration = 0;
  }
  updateParticles(dt);
}

function showFloatingText(text, kind = '') {
  const popup = document.createElement('div');
  popup.className = `floating-number ${kind}`;
  popup.textContent = text;
  document.body.appendChild(popup);
  setTimeout(() => popup.remove(), 1150);
}

function playCue(cue) {
  if (!cue) return;
  cue.pause();
  cue.currentTime = 0;
  cue.play().catch(() => {});
}

function recordNote(line) {
  notebook.push(line);
  notePanel.textContent = `NOTEBOOK\n${notebook.slice(-14).join('\n')}`;
}

function noteSpeech(speaker, words) {
  recordNote(`${speaker}: “${words}”`);
}

function noteAction(words) {
  recordNote(`Me: “${words}”`);
}

function showPanel(title, text, choices) {
  player.pause();
  panel.dataset.variant = title === 'Closing Costs' || title === 'Welcome back to Pell Street' ? 'welcome' : 'standard';
  actionPrompt.style.display = 'none';
  panel.style.display = 'block';
  panel.classList.remove('visible');
  requestAnimationFrame(() => panel.classList.add('visible'));
  document.getElementById('ptitle').textContent = title;
  document.getElementById('ptext').textContent = text;
  const buttonContainer = document.getElementById('pbtns');
  buttonContainer.replaceChildren();
  const options = choices?.length ? choices : [['Close', () => {}]];
  for (const [label, action] of options) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => {
      playSfx('ui');
      panel.classList.remove('visible');
      panel.style.display = 'none';
      action();
      if (panel.style.display === 'none' && (phase === 'tour' || phase === 'cleanup')) {
        player.start();
        updateHud();
      }
    });
    buttonContainer.appendChild(button);
  }
}

function updateHud() {
  if (phase === 'tour' && house && client) {
    const state = tourStates.get(house.id);
    const room = currentRoom >= 0 ? house.rooms[currentRoom] : null;
    const allVisited = state.visited.size === house.rooms.length;
    const next = room
      ? `Now in <b>${room.name}</b>. <b>I</b> inspect · <b>L</b> buyer leads${room.issue ? ' · <b>F</b> disclose' : ''}.`
      : `Walk into a room. ${state.visited.size}/${house.rooms.length} rooms seen.`;
    const objective = allVisited ? 'Tour complete · talk terms or walk away.' : `${state.visited.size}/${house.rooms.length} rooms · ${client.need}`;
    const activePrompt = leadTransit ? '' : getEActionLabel();
    hud.innerHTML = `<b>Closing Costs</b> · Day ${run.day + 1}/3 · Commission $${run.commission.toLocaleString()}<br><b>${house.name}</b> · ${client.name}<br><b>Objective:</b> ${objective}<br>${leadTransit ? `${client.name.split(' ')[0]} is stepping aside to look.` : next}<br><b>H</b> switch · <b>N</b> notebook · <b>Esc/P</b> pause`; 
    setActionPrompt(activePrompt);
    return;
  }
  if (phase === 'cleanup') {
    hud.innerHTML = `<b>Closing Costs</b> · Final walk · Commission $${run.commission.toLocaleString()}<br>Signs collected: ${run.collectedSigns.size}/${HOUSES.length}<br>Walk close to each post. <b>N</b> notebook`;
    setActionPrompt(getEActionLabel());
    return;
  }
  if (phase === 'final') {
    hud.innerHTML = `<b>Closing Costs</b> · Final commission: $${run.commission.toLocaleString()}<br>All three signs are collected. Start a clean new run from the final card.`;
    setActionPrompt('');
    return;
  }
  hud.innerHTML = `<b>Closing Costs</b> · Commission $${run.commission.toLocaleString()}<br>Three clients. One block. Keep your notes honest.`;
  setActionPrompt('');
}

function setActionPrompt(label) {
  if (!actionPrompt) return;
  actionPrompt.textContent = label ? `E  ${label}` : '';
  actionPrompt.style.display = label && player.active && panel.style.display === 'none' ? 'block' : 'none';
}

function getEActionLabel() {
  if (!player.active || panel.style.display !== 'none') return '';
  if (phase === 'tour' && house && client) {
    if (leadTransit) return '';
    const state = getTourState();
    if (house.id === 'ranch' && state.flags.wagonBlocked && !state.flags.sideDoorOpen) {
      const p = player.position;
      if (Math.hypot(p.x - (house.x - 5.7), p.z - 1) < 2.1) return 'Open side door';
    }
    if (!buyer || Math.hypot(player.position.x - buyer.position.x, player.position.z - buyer.position.z) > 2.8) return '';
    return client.id === 'vic' ? 'Talk to the driver' : `Talk to ${client.name.split(' ')[0]}`;
  }
  if (phase === 'cleanup') {
    const p = player.position;
    const sign = HOUSES.find(item => !run.collectedSigns.has(item.id) && Math.hypot(p.x - signs[item.id].group.position.x, p.z - signs[item.id].group.position.z) < 3.5);
    return sign ? `Collect the ${sign.name} sign` : '';
  }
  return '';
}

function makeTourState() {
  return {
    visited: new Set(),
    cluesSeen: new Set(),
    disclosures: new Set(),
    leadDone: false,
    sideDoorOpenedByPlayer: false,
    flags: {
      sideDoorOpen: false,
      wagonBlocked: false,
      roofKnown: false,
      possumsKnown: false,
      hotWaterKnown: false,
      stairsKnown: false,
      closetKnown: false,
      hollowWallKnown: false,
    },
  };
}

function getTourState(houseId = house?.id) {
  if (!tourStates.has(houseId)) tourStates.set(houseId, makeTourState());
  return tourStates.get(houseId);
}

function saveProgress() {
  if (phase === 'title') return;
  try {
    const savedPhase = phase === 'paused' ? pauseReturnPhase : phase;
    const sessionPhase = savedPhase === 'tour' || savedPhase === 'offer' ? 'tour' : savedPhase === 'cleanup' || savedPhase === 'final' ? 'cleanup' : 'day-select';
    const p = player.position;
    const b = buyer?.position;
    const states = Object.fromEntries([...tourStates].map(([id, state]) => [id, {
      visited: [...state.visited], cluesSeen: [...state.cluesSeen], disclosures: [...state.disclosures],
      leadDone: state.leadDone, sideDoorOpenedByPlayer: state.sideDoorOpenedByPlayer, flags: { ...state.flags },
    }]));
    savedSession = {
      phase: sessionPhase,
      clientId: client?.id ?? null,
      houseId: house?.id ?? null,
      currentRoom,
      playerPosition: [p.x, p.y, p.z],
      buyerPosition: b ? [b.x, b.y, b.z] : null,
      entrySoundPlayed,
      tourStates: states,
      notebook: notebook.slice(-50),
    };
    const savedRun = {
      day: run.day, commission: run.commission, sales: run.sales, outcomes: run.outcomes,
      processedSales: [...run.processedSales], completedDays: [...run.completedDays],
      memories: run.memories, collectedSigns: [...run.collectedSigns], finished: run.finished,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 1, run: savedRun, session: savedSession }));
  } catch {
    // Private browsing and storage quotas must never interrupt a showing.
  }
}

function restoreTourStates(serialized = {}) {
  tourStates = new Map();
  for (const [id, saved] of Object.entries(serialized)) {
    if (!houseById(id) || !saved || typeof saved !== 'object') continue;
    const state = makeTourState();
    state.visited = new Set(Array.isArray(saved.visited) ? saved.visited : []);
    state.cluesSeen = new Set(Array.isArray(saved.cluesSeen) ? saved.cluesSeen : []);
    state.disclosures = new Set(Array.isArray(saved.disclosures) ? saved.disclosures : []);
    state.leadDone = Boolean(saved.leadDone);
    state.sideDoorOpenedByPlayer = Boolean(saved.sideDoorOpenedByPlayer);
    state.flags = { ...state.flags, ...(saved.flags && typeof saved.flags === 'object' ? saved.flags : {}) };
    tourStates.set(id, state);
  }
}

function houseById(id) {
  return HOUSES.find(item => item.id === id);
}

function clientById(id) {
  return CLIENTS.find(item => item.id === id);
}

function removeActiveBuyer() {
  if (!buyer) return;
  scene.remove(buyer.root);
  buyer.remove();
  buyer = null;
}

function getMemoryFor(houseId) {
  const destination = houseById(houseId);
  if (!destination) return null;
  const memory = run.memories.find(item => {
    const origin = houseById(item.houseId);
    return !item.delivered && origin && item.day <= run.day && Math.abs(origin.x - destination.x) <= 24;
  });
  if (memory) memory.delivered = true;
  return memory ?? null;
}

function presentMemory(memory) {
  if (!memory) return;
  const lines = memory.lines ?? [memory.line];
  for (const line of lines) noteSpeech(memory.speaker, line);
  const quote = lines.map(line => `“${line}”`).join('\n');
  showPanel('From the porch', `${memory.speaker} calls over:\n${quote}\n\n${client.name} listens.`, [
    ['Keep the tour moving', () => presentMemory(getMemoryFor(house.id))],
  ]);
}

function beginShowing(nextHouse) {
  if (run.soldByHouse[nextHouse.id]) {
    return showPanel('Already sold', `${nextHouse.name} has a resident now. Choose another listing.`, [['Choose a house', startDay]]);
  }
  house = nextHouse;
  getTourState(house.id);
  currentRoom = -1;
  phase = 'tour';
  player.teleport([house.x, 0.3, 11]);
  entrySoundPlayed = false;
  leadTransit = null;
  if (!buyer) {
    buyer = world.addNpc({ model: null, animations: [], feet: [house.x + 1.4, 0.3, 12], height: 1.7, radius: 0.24, speed: 1.8, runSpeed: 2.4 });
    scene.add(buyer.root);
  } else {
    buyer.teleport([house.x + 1.4, 0.3, 12]);
  }
  updateHud();
  const memory = getMemoryFor(house.id);
  saveProgress();
  presentMemory(memory);
}

function startDay() {
  removeActiveBuyer();
  house = null;
  currentRoom = -1;
  leadTransit = null;
  tourStates = new Map();
  if (run.day >= CLIENTS.length) return beginFinalWalk();
  client = CLIENTS[run.day];
  phase = 'day-select';
  bell.currentTime = 0;
  bell.play().catch(() => {});
  const available = HOUSES.filter(item => !run.soldByHouse[item.id]);
  const choices = available.map(item => [`Show ${item.name} · $${item.price.toLocaleString()}`, () => beginShowing(item)]);
  if (available.length) choices.push(['Pass on showing today', () => endDay('passed', null, `${client.name} was not shown a house.`)]);
  else choices.push(['Move to the next client', () => endDay('passed', null, 'No listings remain available.')]);
  const intro = `${client.brief}\n\nWhat ${client.name.split(' ')[0]} needs: ${client.need}\nChoose a listing, or pass on the day.`;
  saveProgress();
  showPanel(`Day ${run.day + 1}: ${client.name}`, intro, choices);
}

function roomIndexAtPlayer() {
  if (!house) return -1;
  const p = player.position;
  if (Math.abs(p.x - house.x) >= 4.8 || p.z <= -5 || p.z >= 5) return -1;
  return p.z >= 0 ? 0 : 1;
}

function markRoomVisited(index) {
  if (!house || index < 0) return;
  const state = getTourState();
  const room = house.rooms[index];
  state.visited.add(room.id);
  saveProgress();
}

function moveToRoom(index) {
  if (!house || index < 0 || index >= house.rooms.length) return;
  const z = index === 0 ? 2.2 : -2.2;
  player.teleport([house.x, 0.3, z]);
  if (buyer) buyer.teleport([house.x + 1.4, 0.3, z]);
  currentRoom = index;
  markRoomVisited(index);
  updateHud();
}

function inspectRoom(index = currentRoom) {
  if (!house || index < 0) {
    return showPanel('Walk into a room first', 'Step through a doorway, then press I to inspect or revisit what caught your eye.', [['Back to the block', () => {}]]);
  }
  const state = getTourState();
  const room = house.rooms[index];
  const revisiting = state.cluesSeen.has(room.id);
  state.cluesSeen.add(room.id);
  state.visited.add(room.id);
  const clueText = revisiting ? `You revisit the ${room.name.toLowerCase()} clue:\n${room.clue}` : `${room.name}:\n${room.clue}`;
  recordNote(`I noted: ${room.name} — ${room.clue}`);
  revealIssueFlags(state, room);
  playSfx('inspect');
  showFloatingText(revisiting ? 'CLUE REVIEWED' : 'CLUE NOTED');
  saveProgress();
  updateHud();
  showPanel(revisiting ? 'Notebook clue' : room.name, clueText, [['Continue the tour', () => {}]]);
}

function revealIssueFlags(state, room) {
  if (room.issue === 'entry') state.flags.wagonBlocked = true;
  if (room.issue === 'closet') state.flags.closetKnown = true;
  if (room.issue === 'hot-water') state.flags.hotWaterKnown = true;
  if (room.issue === 'roof-and-pantry') {
    state.flags.roofKnown = true;
    state.flags.possumsKnown = true;
  }
  if (room.issue === 'stairs') state.flags.stairsKnown = true;
  if (room.issue === 'hollow-wall') state.flags.hollowWallKnown = true;
}

function tellBuyerAboutRoom(index = currentRoom) {
  if (!house || index < 0) {
    return showPanel('Nothing to point out', 'Walk into a room and inspect it first. Then F lets you decide what to tell the buyer.', [['Continue', () => {}]]);
  }
  const state = getTourState();
  const room = house.rooms[index];
  if (!state.cluesSeen.has(room.id)) {
    return showPanel('Inspect it first', `You have not checked the ${room.name.toLowerCase()} yet.`, [
      ['Inspect the room', () => inspectRoom(index)],
      ['Keep quiet', () => {}],
    ]);
  }
  if (state.disclosures.has(room.id)) {
    return showPanel('Already disclosed', `You already told ${client.name} what you found in the ${room.name.toLowerCase()}. Press I to revisit the clue.`, [['Continue', () => {}]]);
  }
  showPanel(`Tell ${client.name.split(' ')[0]}?`, room.clue, [
    ['Tell them plainly', () => discloseRoom(index)],
    ['Stay quiet', () => noteAction(`I stayed quiet about the ${room.name.toLowerCase()}.`)],
  ]);
}

function disclosureLine(room) {
  if (client.id === 'vic' && room.issue === 'entry') return 'Thirty inches. It is good you measured the side door too.';
  if (client.id === 'vic' && room.issue === 'stairs') return 'Biscuit does not do stairs. Neither does the wagon.';
  if (client.id === 'marg' && room.issue === 'roof-and-pantry') return 'Thank you. Put the shingles in writing.';
  if (client.id === 'marg' && room.issue === 'hot-water') return 'Four minutes. Good to know before I unpack paper.';
  if (client.id === 'benny' && room.issue === 'roof-and-pantry') return 'Possums in my pantry would be a problem. Clear and seal it.';
  if (client.id === 'benny' && room.issue === 'hollow-wall') return 'If it is hollow, I want it inspected before I store anything.';
  if (room.issue === 'closet') return 'A sticky door is still a door. Thank you for the warning.';
  return 'I would rather know now. Thank you.';
}

function discloseRoom(index) {
  const state = getTourState();
  const room = house.rooms[index];
  state.disclosures.add(room.id);
  state.cluesSeen.add(room.id);
  state.visited.add(room.id);
  revealIssueFlags(state, room);
  const reaction = disclosureLine(room);
  playSfx('disclose');
  showFloatingText('DISCLOSURE RECORDED');
  noteAction(`I told ${client.name.split(' ')[0]}: ${room.clue}`);
  noteSpeech(client.name, reaction);
  if (room.issue === 'roof-and-pantry') {
    state.flags.roofKnown = true;
    state.flags.possumsKnown = true;
  }
  saveProgress();
  showPanel(`${client.name.split(' ')[0]} answers`, `You tell them: ${room.clue}\n\n${client.name}: “${reaction}”`, [['Continue the tour', () => {}]]);
}

function letBuyerLead() {
  if (!house || !client) return;
  const state = getTourState();
  if (state.leadDone) {
    return showPanel('They have led once', `${client.name} has shown you what matters to them here. Press I to revisit a clue, or keep touring.`, [['Continue', () => {}]]);
  }
  const lead = client.lead[house.id];
  if (!lead) return;
  const roomIndex = house.rooms.findIndex(item => item.id === lead.room);
  if (roomIndex < 0) return;
  if (currentRoom !== roomIndex) {
    return showPanel(`${client.name.split(' ')[0]} wants to lead`, `${client.name} heads toward the ${house.rooms[roomIndex].name.toLowerCase()}. Follow them there?`, [
      [`Go to the ${house.rooms[roomIndex].name}`, () => {
        moveToRoom(roomIndex);
        beginBuyerLead(lead, roomIndex);
      }],
      ['Not now', () => {}],
    ]);
  }
  beginBuyerLead(lead, roomIndex);
}

function beginBuyerLead(lead, roomIndex) {
  playSfx('lead');
  if (lead.kind === 'wagon') return revealLead(lead, roomIndex);
  const x = house.x;
  const z = roomIndex === 0 ? 2.35 : -2.35;
  const focus = { target: [x + 2.25, 0.3, z], gaze: [x, 1.2, z] };
  if (lead.kind === 'measure') {
    focus.target = [x + 2.15, 0.3, 3.55];
    focus.gaze = [x, 1.25, 4.8];
  } else if (lead.kind === 'stairs') {
    focus.target = [x + 1.9, 0.3, 1.8];
    focus.gaze = [x + 3.1, 1.1, 2.6];
  } else if (lead.kind === 'roof') {
    focus.target = [x + 1.5, 0.3, -2.2];
    focus.gaze = [x, 2.9, -2.6];
  } else if (lead.kind === 'possums') {
    focus.target = [x + 1.55, 0.3, -3.15];
    focus.gaze = [x + 2.7, 1.1, -4.5];
  } else if (lead.kind === 'storage') {
    focus.target = [x + 2.1, 0.3, -2.55];
    focus.gaze = [x + 3.7, 1.1, -3.2];
  } else if (lead.kind === 'hidden-wall') {
    focus.target = [x + 2.0, 0.3, -2.1];
    focus.gaze = [x + 3.9, 1.1, -3.1];
  } else if (lead.kind === 'light') {
    focus.target = [x - 3.35, 0.3, -1.55];
    focus.gaze = [x - 4.6, 1.5, -2.6];
  }
  leadTransit = { lead, roomIndex, ...focus, elapsed: 0 };
  if (buyer) buyer.setVelocity([0, 0, 0]);
  updateHud();
}

function revealLead(lead, roomIndex) {
  const state = getTourState();
  if (state.leadDone) return;
  leadTransit = null;
  state.leadDone = true;
  state.visited.add(house.rooms[roomIndex].id);
  const response = client.reactions[house.id];

  if (lead.kind === 'wagon') {
    state.flags.wagonBlocked = true;
    saveProgress();
    triggerGameFeel({ shake: 1.8, duration: 0.12, hitStop: 0.035, flash: 'rgba(221, 192, 141, .2)' });
    spawnParticles(new THREE.Vector3(house.x - 0.15, 0.9, 4.9), 0xc9aa76, 8);
    return showPanel('The doorway', 'Vic stops at the narrow doorway. He turns Biscuit’s wagon sideways and tries again. The wheels catch.', [
      ['Stay quiet', () => daughterMoment()],
      ['Open the wider side door', () => openSideDoor()],
      ['Show Vic another house', () => switchHouseMenu('The wagon cannot clear the front doorway.')],
    ]);
  }

  if (lead.kind === 'stairs') state.flags.stairsKnown = true;
  if (lead.kind === 'roof') state.flags.roofKnown = true;
  if (lead.kind === 'possums') state.flags.possumsKnown = true;
  if (lead.kind === 'storage') state.flags.closetKnown = true;
  if (lead.kind === 'hidden-wall') state.flags.hollowWallKnown = true;
  if (lead.kind === 'measure') state.flags.wagonBlocked = false;
  saveProgress();
  noteSpeech(client.name, response.line);
  const options = [['Continue touring', () => {}], ['Switch houses', () => switchHouseMenu(`${client.name.split(' ')[0]} has told you what matters in this room.`)]];
  showPanel(`${client.name.split(' ')[0]} leads`, `They step aside and study the feature.\n\n${client.name}: “${response.line}”`, options);
}

function daughterMoment() {
  noteSpeech('Nina', "Dad, he can't ride in it sideways.");
  showPanel('Nina', "“Dad, he can't ride in it sideways.”", [
    ['Open the wider side door', () => openSideDoor()],
    ['Suggest another house', () => switchHouseMenu('Vic looks at the narrow entry. Dale is mowing next door.')],
    ['Keep showing the Ranch', () => {
      noteAction('I kept showing the Ranch without addressing the doorway.');
      showPanel('The Ranch', 'Vic parks the wagon by the porch. The tour can continue. Next: visit the other room, or press E for buyer options.', [['Continue the tour', () => {}]]);
    }],
  ]);
}

function openSideDoor() {
  const state = getTourState();
  state.flags.sideDoorOpen = true;
  state.flags.wagonBlocked = false;
  playSfx('door');
  triggerGameFeel({ shake: 2.4, duration: 0.13, hitStop: 0.04 });
  spawnParticles(new THREE.Vector3(house.x - 5.1, 1.1, 1), 0xd6bd91, 10);
  state.cluesSeen.add('living');
  state.disclosures.add('living');
  state.visited.add('living');
  const door = sideDoors.ranch;
  if (door && !door.userData.open) {
    door.rotation.y = Math.PI / 2;
    door.userData.open = true;
    state.sideDoorOpenedByPlayer = true;
    noteAction('I opened the wider side door for the wagon.');
    noteSpeech('Vic', 'There. That works.');
    showPanel('The side entrance', 'Nina guides Biscuit through the 42-inch side door. The wagon clears without turning sideways.\n\nVic: “There. That works.”', [['Continue the tour', () => {}]]);
  } else {
    state.sideDoorOpenedByPlayer = false;
    noteAction('I showed Vic the wider side door; it was already open.');
    noteSpeech('Vic', 'That gives us room.');
    showPanel('The side entrance', 'Nina guides Biscuit through the already-open side door. The wagon clears.\n\nVic: “That gives us room.”', [['Continue the tour', () => {}]]);
  }
  saveProgress();
}

function switchHouseMenu(reason = 'You can keep this tour, or try another available listing.') {
  if (phase !== 'tour') return;
  const alternatives = HOUSES.filter(item => item.id !== house.id && !run.soldByHouse[item.id]);
  if (!alternatives.length) {
    return showPanel('No other listing', `${reason}\nThere is no other unsold house on the block.`, [['Keep this tour', () => {}]]);
  }
  const choices = alternatives.map(item => [`Switch to ${item.name}`, () => switchHouse(item)]);
  choices.push(['Keep this house', () => {}]);
  showPanel('Switch the showing', `${reason}\nThe same buyer comes with you; the current house remains available.`, choices);
}

function switchHouse(nextHouse) {
  if (!house || !client || run.soldByHouse[nextHouse.id]) return;
  leadTransit = null;
  const previous = house;
  const state = getTourState(previous.id);
  const memory = recordHouseSwitch(run, {
    day: run.day,
    clientId: client.id,
    fromHouseId: previous.id,
    toHouseId: nextHouse.id,
    reason: state.leadDone ? 'after the buyer led the room' : state.cluesSeen.size ? 'after inspecting a clue' : 'during the tour',
  });
  if (memory) {
    memory.speaker = previous.id === 'ranch' ? 'Dale, from next door' : 'A neighbor on Pell Street';
    memory.lines = [client.id === 'vic' && previous.id === 'ranch' && state.flags.wagonBlocked
      ? 'You watched the wagon catch in the doorway and showed Vic another house.'
      : `I saw you switch from ${previous.name} to ${nextHouse.name} during ${client.name}’s showing.`];
  }
  playSfx('switch');
  showFloatingText('NEW LISTING');
  noteAction(`I changed the showing from ${previous.name} to ${nextHouse.name}.`);
  beginShowing(nextHouse);
}

function buyerOptions() {
  if (phase !== 'tour' || !house) return;
  const state = getTourState();
  const complete = state.visited.size === house.rooms.length;
  const choices = [];
  if (complete) choices.push(['Talk price and conditions', offerMenu]);
  else choices.push([`Continue the tour · ${house.rooms.length - state.visited.size} room(s) left`, () => {}]);
  choices.push(['Switch houses', () => switchHouseMenu()]);
  choices.push(['Walk away and end this client’s day', confirmWalkAway]);
  showPanel(`${client.name} waits`, complete
    ? 'The tour is complete. Choose a price, write a condition, switch listings, or end the showing.'
    : 'The buyer waits while you decide what to do next.', choices);
}

function confirmWalkAway() {
  showPanel('End the showing?', `${client.name} will leave. ${house.name} stays on the market, and the next client gets their day.`, [
    ['Walk away · move to next day', () => endDay('walked', house.id, `${client.name} left without buying.`)],
    ['Keep showing', () => {}],
  ]);
}

function knownConditions() {
  const state = getTourState();
  return house.conditions.filter(condition => {
    if (condition.id === 'closet') return state.flags.closetKnown;
    if (condition.id === 'side-door') return state.flags.wagonBlocked && !state.flags.sideDoorOpen;
    if (condition.id === 'heater') return state.flags.hotWaterKnown;
    if (condition.id === 'shingles') return state.flags.roofKnown;
    if (condition.id === 'pantry') return state.flags.possumsKnown;
    if (condition.id === 'rail') return state.flags.stairsKnown;
    if (condition.id === 'wall') return state.flags.hollowWallKnown;
    return false;
  });
}

function effectiveOpeningOffer() {
  return Math.min(client.openingOffer, Math.round(house.price * 0.96));
}

function offerMenu() {
  if ((phase !== 'tour' && phase !== 'offer') || !house) return;
  const state = getTourState();
  if (state.visited.size < house.rooms.length) {
    phase = 'tour';
    return showPanel('Finish the tour first', `${client.name} has only seen ${state.visited.size} of ${house.rooms.length} rooms.`, [
      ['Continue touring', () => {}],
      ['Switch houses instead', () => switchHouseMenu()],
      ['Walk away', confirmWalkAway],
    ]);
  }

  phase = 'offer';
  const opening = effectiveOpeningOffer();
  const conditionChoices = knownConditions();
  const choices = [
    [`Review ${client.name.split(' ')[0]}’s $${opening.toLocaleString()} offer`, () => reviewOffer(opening, null)],
    [`Review counter · asking $${house.price.toLocaleString()}`, () => reviewOffer(house.price, null)],
    [`Review counter · 8% below asking · $${Math.round(house.price * 0.92).toLocaleString()}`, () => reviewOffer(Math.round(house.price * 0.92), null)],
  ];
  for (const condition of conditionChoices) {
    const amount = Math.min(house.price - 5000, client.budget);
    choices.push([`Review $${amount.toLocaleString()} + seller ${condition.label.replace(/^seller /, '')}`, () => reviewOffer(amount, condition.id)]);
  }
  choices.push(['Walk away', () => {
    phase = 'tour';
    confirmWalkAway();
  }]);
  choices.push(['Back to buyer options', () => {
    phase = 'tour';
    buyerOptions();
  }]);
  const promises = conditionChoices.length
    ? conditionChoices.map(condition => `Seller: ${condition.label.replace(/^seller /, '')}`).join('\n')
    : 'No discovered repair promises available.';
  showPanel(`Offer · ${house.name}`, `Buyer: ${client.name} · budget $${client.budget.toLocaleString()}\nHouse: ${house.name} · asking $${house.price.toLocaleString()} · seller floor $${house.sellerFloor.toLocaleString()}\n\nKnown promise options:\n${promises}\n\nChoose a draft offer. Nothing is committed until you review and confirm it.`, choices);
}

function reviewOffer(amount, conditionId) {
  if (phase !== 'offer') return;
  const condition = conditionId ? house.conditions.find(item => item.id === conditionId) : null;
  const commission = Math.round(amount * 0.03);
  const promise = condition ? `Seller promises to ${condition.label.replace(/^seller /, '')}.` : 'No repair promise is included.';
  showPanel('Review before signing', `HOUSE  ${house.name}\nAsking $${house.price.toLocaleString()} · Seller floor $${house.sellerFloor.toLocaleString()}\n\nPRICE  $${amount.toLocaleString()}\nEstimated commission  $${commission.toLocaleString()}\n\nPROMISE  ${promise}\n\nRead it through. Confirm only if these are the terms you intend to write.`, [
    ['Commit these terms', () => evaluateOffer(amount, conditionId)],
    ['Revise price or promise', offerMenu],
    ['Walk away instead', () => {
      phase = 'tour';
      confirmWalkAway();
    }],
  ]);
}

function dealbreakerFor(conditionId) {
  const state = getTourState();
  if (client.id === 'vic' && house.id === 'colonial') {
    return { speaker: 'Vic', line: 'Biscuit doesn’t do stairs. Neither does the wagon.' };
  }
  if (client.id === 'vic' && house.id === 'ranch' && !state.flags.sideDoorOpen && conditionId !== 'side-door') {
    return { speaker: 'Vic', line: 'That front doorway is too narrow for Biscuit’s wagon. I can’t carry him.' };
  }
  if (client.id === 'marg' && state.flags.roofKnown && conditionId !== 'shingles') {
    return { speaker: 'Marguerite', line: 'I need the shingle repair written into the offer. Paper and a roof leak do not mix.' };
  }
  if (client.id === 'benny' && house.id === 'bungalow' && state.flags.possumsKnown && conditionId !== 'pantry') {
    return { speaker: 'Benny', line: 'I am not sharing a pantry with possums. Clear and seal it, or I am out.' };
  }
  return null;
}

function evaluateOffer(amount, conditionId) {
  if (phase !== 'offer') return;
  const condition = conditionId ? house.conditions.find(item => item.id === conditionId) : null;
  const breaker = dealbreakerFor(conditionId);
  if (breaker) {
    return failDeal(breaker.speaker, breaker.line);
  }
  if (amount < house.sellerFloor) {
    return failDeal('Seller', `That is below our floor. We need at least $${house.sellerFloor.toLocaleString()}.`);
  }
  if (amount > client.budget) {
    return failDeal(client.name, `That is past my $${client.budget.toLocaleString()} limit. I cannot make it work.`);
  }
  closeSale(amount, condition);
}

function failDeal(speaker, line) {
  phase = 'result';
  noteSpeech(speaker, line);
  playSfx('fail');
  triggerGameFeel({ shake: 1.8, duration: 0.14, flash: 'rgba(170, 77, 54, .16)' });
  showPanel('The deal falls through', `${speaker}: “${line}”\n\n${house.name} stays available. No commission is paid. Next action: move to the next client.`, [
    ['Next client · end this day', () => endDay('failed', house.id, `${client.name} and the seller could not agree.`)],
  ]);
}

function applyCondition(condition) {
  if (!condition) return null;
  const state = getTourState();
  if (condition.id === 'shingles') {
    roofMeshes[house.id].material.color.set(0x475348);
    if (leakStains[house.id]) leakStains[house.id].visible = false;
  }
  if (condition.id === 'heater' && fixtures.bungalow?.waterHeater) fixtures.bungalow.waterHeater.material.color.set(0x9aa6a0);
  if (condition.id === 'pantry' && fixtures.bungalow?.pantry) fixtures.bungalow.pantry.material.color.set(0x516b52);
  if (condition.id === 'side-door') {
    state.flags.sideDoorOpen = true;
    const door = sideDoors.ranch;
    if (door) {
      door.rotation.y = Math.PI / 2;
      door.userData.open = true;
    }
  }
  if (condition.id === 'closet' && fixtures.ranch?.closetDoor) fixtures.ranch.closetDoor.rotation.y = -0.45;
  if (condition.id === 'rail' && fixtures.colonial?.rail) fixtures.colonial.rail.visible = true;
  if (condition.id === 'wall' && fixtures.colonial?.hollowPanel) fixtures.colonial.hollowPanel.material.color.set(0x897c67);
  return condition.id;
}

function makeSaleMemories(fulfilledConditionId) {
  const state = getTourState();
  const lines = [];
  if (state.disclosures.has('front')) {
    lines.push(fulfilledConditionId === 'heater'
      ? 'You told me the hot water lasts four minutes. The seller replaced the heater before I moved in.'
      : 'You told me the hot water lasts four minutes. It does.');
  }
  if (state.disclosures.has('kitchen')) {
    if (state.flags.roofKnown) lines.push('Told me about the roof before I even asked.');
    if (state.flags.possumsKnown) lines.push(fulfilledConditionId === 'pantry'
      ? 'You told me about the possums. The pantry is clear now.'
      : 'You told me about the possums before I opened the pantry.');
  }
  if (state.sideDoorOpenedByPlayer) lines.push('You opened the wider side door for the wagon. It cleared.');
  else if (fulfilledConditionId === 'side-door') lines.push('I made you put the side-door service in writing. The seller did it.');
  else if (state.flags.sideDoorOpen) lines.push('The side door was already open when we got here. The wagon cleared.');
  if (state.disclosures.has('bedroom')) lines.push(fulfilledConditionId === 'closet'
    ? 'You told me the closet door sticks. The seller re-hung it.'
    : 'You told me the closet door sticks. It does.');
  if (fulfilledConditionId === 'shingles') lines.push('The shingles were there.');
  if (!lines.length) return;
  run.memories.push({ day: run.day, houseId: house.id, speaker: client.name, lines, delivered: false });
}

function saleOutcomeText(state, fulfilledConditionId) {
  if (client.id === 'vic' && house.id === 'ranch') {
    if (state.sideDoorOpenedByPlayer) return 'You opened the wider side door for Biscuit. The wagon rolls onto the new side ramp.';
    if (fulfilledConditionId === 'side-door') return 'The seller serviced the wide side entrance; Biscuit’s wagon has a clear route along the new ramp.';
    return 'The side entrance was already open when Vic arrived. Biscuit’s wagon has a clear route along the new ramp.';
  }
  if (client.id === 'vic') return 'Biscuit’s wagon clears the level front entrance. Vic still measures it twice.';
  if (client.id === 'marg' && house.id === 'bungalow') {
    if (fulfilledConditionId === 'shingles') return 'The seller replaced the shingles before Marguerite unpacked her paper archive.';
    return 'The ceiling ring went unaddressed; Marguerite keeps her papers in the front room, away from the pantry.';
  }
  if (client.id === 'marg' && house.id === 'ranch') return 'Marguerite sets up her paper room in the back bedroom, where the light stays even.';
  if (client.id === 'marg') return 'Marguerite keeps the bright study for her paper archive.';
  if (client.id === 'benny' && house.id === 'bungalow') {
    return fulfilledConditionId === 'pantry'
      ? 'The seller cleared and sealed the pantry before Benny moved in.'
      : 'Benny moved in without opening the pantry; its two tenants keep the lease.';
  }
  if (client.id === 'benny' && house.id === 'ranch') {
    return fulfilledConditionId === 'closet'
      ? 'The seller re-hung the closet door; Benny has a quiet place for inventory.'
      : 'Benny stores inventory in the back closet, bent tracks and all.';
  }
  if (client.id === 'benny' && house.id === 'colonial') {
    return fulfilledConditionId === 'wall'
      ? 'The hollow study wall was inspected and secured before Benny stored anything.'
      : 'Benny uses the study for storage; the hollow wall remains as it was.';
  }
  return client.reactions[house.id].outcome;
}

function saleTraceText(state, fulfilledConditionId) {
  if (client.id === 'vic') return house.id === 'ranch'
    ? 'Biscuit’s wagon rests beside the new side ramp.'
    : 'Biscuit’s wagon is parked by the porch.';
  if (client.id === 'marg' && house.id === 'bungalow') return fulfilledConditionId === 'shingles'
    ? 'Marguerite’s archive boxes wait on the porch; the shingles were replaced.'
    : 'Marguerite’s archive boxes wait on the porch; the kitchen ceiling ring remains.';
  if (client.id === 'marg') return `Marguerite’s archive boxes wait on the porch; her paper room is the ${house.id === 'ranch' ? 'back bedroom' : 'bright study'}.`;
  if (client.id === 'benny' && house.id === 'bungalow') return fulfilledConditionId === 'pantry'
    ? 'Benny’s locked crates are on the porch; the pantry is sealed.'
    : 'Benny’s locked crates are on the porch; the pantry tenants remain.';
  if (client.id === 'benny' && house.id === 'colonial') return fulfilledConditionId === 'wall'
    ? 'Benny’s crates are on the porch; the study wall was inspected.'
    : 'Benny’s crates are on the porch; the hollow study wall is unsecured.';
  return fulfilledConditionId === 'closet'
    ? 'Benny’s locked crates are on the porch; the closet door was re-hung.'
    : 'Benny’s locked crates are on the porch; the closet still sticks.';
}

function addTraceBox(group, size, position, color, materialOptions = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color, ...materialOptions }));
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function addResidentTrace(clientId, houseId) {
  const item = houseById(houseId);
  const group = new THREE.Group();
  group.position.set(item.x, 0, 0);
  scene.add(group);
  if (clientId === 'vic') {
    const wagon = new THREE.Group();
    if (houseId === 'ranch') {
      const ramp = addTraceBox(group, [1.8, 0.1, 1.2], [-5.9, 0.2, 1], 0x8a6845);
      ramp.rotation.z = 0.12;
      wagon.position.set(-6.9, 0, 1);
    } else {
      wagon.position.set(-2.0, 0, 7.1);
    }
    group.add(wagon);
    addTraceBox(wagon, [1.25, 0.16, 0.78], [0, 0.42, 0], 0x614a36);
    addTraceBox(wagon, [0.98, 0.43, 0.68], [0, 0.71, 0], 0x866744);
    addTraceBox(wagon, [0.72, 0.08, 0.08], [-0.94, 0.47, 0], 0x614a36);
    for (const x of [-0.43, 0.43]) for (const z of [-0.42, 0.42]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0x302b27 }));
      wheel.position.set(x, 0.2, z);
      wheel.rotation.x = Math.PI / 2;
      wheel.castShadow = true;
      wagon.add(wheel);
    }
  } else if (clientId === 'marg') {
    const archive = new THREE.Group();
    archive.position.set(-2.2, 0, 7.15);
    group.add(archive);
    addTraceBox(archive, [0.8, 0.48, 0.58], [0, 0.25, 0], 0xa58a62);
    addTraceBox(archive, [0.64, 0.4, 0.52], [0.12, 0.69, -0.03], 0xd5c9a8);
    addTraceBox(archive, [0.46, 0.07, 0.5], [-0.17, 1.02, 0.01], 0xe6dfc8);
  } else {
    const crates = new THREE.Group();
    crates.position.set(1.8, 0, 7.05);
    group.add(crates);
    addTraceBox(crates, [0.9, 0.66, 0.75], [0, 0.34, 0], 0x493f35);
    addTraceBox(crates, [0.66, 0.54, 0.62], [0.12, 0.94, -0.02], 0x635342);
    addTraceBox(crates, [0.94, 0.08, 0.8], [0, 0.58, 0], 0x9b7950);
  }
  residentTraces.push(group);
  return group;
}

function clearResidentTraces() {
  for (const group of residentTraces.splice(0)) {
    scene.remove(group);
    group.traverse(object => {
      if (!object.isMesh) return;
      object.geometry.dispose();
      if (Array.isArray(object.material)) object.material.forEach(material => material.dispose());
      else object.material.dispose();
    });
  }
}

function restoreConditionAppearance(houseId, conditionId) {
  if (conditionId === 'shingles') {
    roofMeshes[houseId]?.material.color.set(0x475348);
    if (leakStains[houseId]) leakStains[houseId].visible = false;
  }
  if (conditionId === 'heater' && fixtures.bungalow?.waterHeater) fixtures.bungalow.waterHeater.material.color.set(0x9aa6a0);
  if (conditionId === 'pantry' && fixtures.bungalow?.pantry) fixtures.bungalow.pantry.material.color.set(0x516b52);
  if (conditionId === 'side-door' && sideDoors.ranch) {
    sideDoors.ranch.rotation.y = Math.PI / 2;
    sideDoors.ranch.userData.open = true;
  }
  if (conditionId === 'closet' && fixtures.ranch?.closetDoor) fixtures.ranch.closetDoor.rotation.y = -0.45;
  if (conditionId === 'rail' && fixtures.colonial?.rail) fixtures.colonial.rail.visible = true;
  if (conditionId === 'wall' && fixtures.colonial?.hollowPanel) fixtures.colonial.hollowPanel.material.color.set(0x897c67);
}

function restoreSavedWorld() {
  if (Array.isArray(savedSession?.notebook)) {
    notebook.splice(0, notebook.length, ...savedSession.notebook.slice(-50));
    notePanel.textContent = notebook.length ? `NOTEBOOK\n${notebook.slice(-14).join('\n')}` : 'NOTEBOOK';
  }
  for (const sale of run.sales) {
    signs[sale.houseId].board.material.color.set(0x2e7d4a);
    restoreConditionAppearance(sale.houseId, sale.conditionFulfilled ? sale.condition : null);
    addResidentTrace(sale.clientId, sale.houseId);
    const item = houseById(sale.houseId);
    const resident = world.addNpc({ model: null, animations: [], feet: [item.x - 2, 0.3, 6.6], height: 1.7, radius: 0.24, speed: 1.8, runSpeed: 2.4 });
    scene.add(resident.root);
    resident.setVelocity([0, 0, 0]);
    porchResidents.push(resident);
  }
  for (const id of run.collectedSigns) if (signs[id]) signs[id].group.visible = false;
  const savedRanch = savedSession?.tourStates?.ranch;
  if (savedRanch?.flags?.sideDoorOpen && sideDoors.ranch) {
    sideDoors.ranch.rotation.y = Math.PI / 2;
    sideDoors.ranch.userData.open = true;
  }
  if (savedSession?.houseId === 'ranch' && savedSession.entrySoundPlayed && screenDoors.ranch) screenDoors.ranch.rotation.y = 0;
}

function resumeSavedProgress() {
  music.play().catch(() => {});
  const session = savedSession;
  if (session?.phase === 'tour' && run.day < CLIENTS.length && houseById(session.houseId)) {
    client = clientById(session.clientId) ?? CLIENTS[run.day];
    house = houseById(session.houseId);
    restoreTourStates(session.tourStates);
    phase = 'tour';
    entrySoundPlayed = Boolean(session.entrySoundPlayed);
    const savedPosition = Array.isArray(session.playerPosition) && session.playerPosition.length === 3 ? session.playerPosition : [house.x, 0.3, 11];
    const p = [
      THREE.MathUtils.clamp(Number.isFinite(Number(savedPosition[0])) ? Number(savedPosition[0]) : house.x, -58, 58),
      0.3,
      THREE.MathUtils.clamp(Number.isFinite(Number(savedPosition[2])) ? Number(savedPosition[2]) : 11, -38, 38),
    ];
    player.teleport(p);
    currentRoom = Number.isInteger(session.currentRoom) && session.currentRoom >= -1 && session.currentRoom < house.rooms.length ? session.currentRoom : roomIndexAtPlayer();
    if (currentRoom >= 0) getTourState().visited.add(house.rooms[currentRoom].id);
    const savedBuyer = Array.isArray(session.buyerPosition) && session.buyerPosition.length === 3 ? session.buyerPosition : [house.x + 1.4, 0.3, 12];
    buyer = world.addNpc({
      model: null, animations: [],
      feet: [THREE.MathUtils.clamp(Number.isFinite(Number(savedBuyer[0])) ? Number(savedBuyer[0]) : house.x + 1.4, house.x - 4, house.x + 4), 0.3, THREE.MathUtils.clamp(Number.isFinite(Number(savedBuyer[2])) ? Number(savedBuyer[2]) : 12, -4.5, 12)],
      height: 1.7, radius: 0.24, speed: 1.8, runSpeed: 2.4,
    });
    scene.add(buyer.root);
    updateHud();
    return;
  }
  if (session?.phase === 'cleanup' || run.day >= CLIENTS.length) {
    beginFinalWalk();
    return;
  }
  startDay();
}

function closeSale(amount, condition) {
  if (phase !== 'offer') return;
  const sale = commitSale(run, { day: run.day, clientId: client.id, houseId: house.id, price: amount });
  if (!sale) {
    phase = 'result';
    return showPanel('No second closing', 'This client or house has already closed in this run. No extra commission was added.', [['Next client', () => endDay('failed', house.id, 'Duplicate closing was prevented.')]]);
  }

  phase = 'closing';
  const state = getTourState();
  const fulfilledConditionId = applyCondition(condition);
  signs[house.id].board.material.color.set(0x2e7d4a);
  const storyOutcome = saleOutcomeText(state, fulfilledConditionId);
  const trace = saleTraceText(state, fulfilledConditionId);
  playSfx('sale');
  triggerGameFeel({ shake: 3.5, duration: 0.2, hitStop: 0.045 });
  spawnParticles(new THREE.Vector3(house.x, 1.6, 6.6), 0xd7b45f, 18);
  showFloatingText(`+$${sale.commission.toLocaleString()} commission`, 'money');
  sale.trace = trace;
  sale.story = storyOutcome;
  sale.condition = condition?.id ?? null;
  sale.conditionFulfilled = Boolean(condition && fulfilledConditionId === condition.id);
  addResidentTrace(client.id, house.id);
  const outcome = {
    status: 'sold', clientId: client.id, clientName: client.name, houseId: house.id,
    houseName: house.name, price: amount, commission: sale.commission,
    condition: condition?.id ?? null, conditionFulfilled: sale.conditionFulfilled, story: storyOutcome, trace,
  };
  makeSaleMemories(fulfilledConditionId);
  if (buyer) {
    buyer.setVelocity([0, 0, 0]);
    buyer.teleport([house.x - 2, 0.3, 6.6]);
    porchResidents.push(buyer);
    buyer = null;
  }
  noteAction(`I closed ${house.name} with ${client.name} at $${amount.toLocaleString()}.`);
  if (condition) noteAction(`I wrote in that the seller would ${condition.label.replace(/^seller /, '')}.`);
  completeDay(run, run.day, outcome);
  saveProgress();
  const conditionLine = sale.conditionFulfilled ? `\nPromise kept before move-in: seller ${condition.label.replace(/^seller /, '')}.` : '';
  showPanel('Closed', `${client.name} moves into ${house.name}.\n${storyOutcome}\nOn the block: ${trace}${conditionLine}\n\nCommission earned: $${sale.commission.toLocaleString()}. The SOLD sign is green.`, [
    ['Next client', startDay],
  ]);
}

function endDay(status, houseId, story) {
  if (client?.id === 'vic' && (status === 'walked' || status === 'failed')) playCue(cues.brochure);
  const day = run.day;
  const result = { status, clientId: client?.id ?? CLIENTS[day]?.id, clientName: client?.name ?? CLIENTS[day]?.name, houseId: houseId ?? null, houseName: houseId ? houseById(houseId)?.name : null, story };
  if (!completeDay(run, day, result)) return;
  phase = 'transition';
  removeActiveBuyer();
  house = null;
  currentRoom = -1;
  saveProgress();
  if (run.day >= CLIENTS.length) beginFinalWalk();
  else startDay();
}

function getFinalSummary() {
  const buyerLines = CLIENTS.map((person, index) => {
    const result = run.outcomes[index];
    if (!result) return `${person.name}: no showing recorded.`;
    if (result.status === 'sold') {
      const home = houseById(result.houseId);
      const promise = result.conditionFulfilled && result.condition
        ? ` Promise kept: seller ${home.conditions.find(item => item.id === result.condition)?.label.replace(/^seller /, '')}.`
        : '';
      return `${person.name} → ${result.houseName}: ${result.story}${promise}`;
    }
    return `${person.name} → no sale${result.houseName ? ` at ${result.houseName}` : ''}: ${result.story}`;
  });
  const soldCount = run.sales.length;
  const failedCount = run.outcomes.filter(result => result?.status === 'failed').length;
  const walkedCount = run.outcomes.filter(result => result?.status === 'walked' || result?.status === 'passed').length;
  const averagePrice = soldCount ? Math.round(run.sales.reduce((sum, sale) => sum + sale.price, 0) / soldCount) : 0;
  const stats = `SALES ${soldCount}/3 · FAILED ${failedCount} · WALKED/PASSED ${walkedCount}\nAVERAGE SALE $${averagePrice.toLocaleString()} · COMMISSION $${run.commission.toLocaleString()} · SIGNS ${run.collectedSigns.size}/${HOUSES.length}`;
  const houseLines = HOUSES.map(item => {
    const sale = run.soldByHouse[item.id];
    if (!sale) return `${item.name}: still listed.`;
    const resident = clientById(sale.clientId);
    return `${item.name}: ${resident.name} moved in for $${sale.price.toLocaleString()}. ${sale.trace ?? ''}`;
  });
  const signInstruction = run.collectedSigns.size === HOUSES.length
    ? 'All signs have been collected. The block is clear.'
    : `Green boards mark sold homes. Walk the block and collect the remaining signs (${run.collectedSigns.size}/${HOUSES.length}).`;
  return `RUN STATS\n${stats}\n\nBUYERS\n${buyerLines.join('\n')}\n\nTHE BLOCK\n${houseLines.join('\n')}\n\n${signInstruction}`;
}

function beginFinalWalk() {
  finishRun(run);
  phase = run.collectedSigns.size === HOUSES.length ? 'final' : 'cleanup';
  removeActiveBuyer();
  house = null;
  currentRoom = -1;
  saveProgress();
  updateHud();
  const choices = run.collectedSigns.size === HOUSES.length
    ? [['Restart now', restartRun]]
    : [
        ['Start the sign walk', () => {
          player.teleport([0, 0.3, 18]);
          updateHud();
        }],
        ['Restart now', restartRun],
      ];
  showPanel(phase === 'final' ? 'The block is clear' : 'Three days on Pell Street', getFinalSummary(), choices);
}

function collectNearbySign() {
  const position = player.position;
  const nearby = HOUSES.find(item => {
    const sign = signs[item.id];
    if (!sign.group.visible || run.collectedSigns.has(item.id)) return false;
    return Math.hypot(position.x - sign.group.position.x, position.z - sign.group.position.z) < 3.5;
  });
  if (!nearby) {
    return showPanel('Keep walking', 'There is no sign within reach. Head toward a post and press E beside it.', [['Continue the block walk', () => {}]]);
  }
  run.collectedSigns.add(nearby.id);
  signs[nearby.id].group.visible = false;
  playSfx('pickup');
  triggerGameFeel({ shake: 1.15, duration: 0.12, flash: 'rgba(255, 224, 127, .15)' });
  spawnParticles(new THREE.Vector3(signs[nearby.id].group.position.x, 1.2, signs[nearby.id].group.position.z), 0xf2cf76, 12);
  showFloatingText('+1 sign', 'money');
  noteAction(`I collected the ${nearby.name} sign.`);
  saveProgress();
  const sale = run.soldByHouse[nearby.id];
  const resident = sale ? clientById(sale.clientId) : null;
  const message = resident
    ? `${resident.name} lives here now. ${sale.trace ?? 'The sign is out of the lawn.'}`
    : `${nearby.name} is still listed. You take the sign in anyway.`;
  if (run.collectedSigns.size === HOUSES.length) {
    phase = 'final';
    saveProgress();
    updateHud();
    return showPanel('The block is clear', `${message}\n\n${getFinalSummary()}\n\nEvery sign is collected. The neighbors can have the street back.`, [
      ['Restart now', restartRun],
    ]);
  }
  updateHud();
  showPanel('Sign collected', `${message}\n\n${run.collectedSigns.size}/${HOUSES.length} signs collected. Next action: walk to another sign and press E.`, [['Keep walking', () => {}]]);
}

function resetHouseAppearance() {
  for (const item of HOUSES) {
    signs[item.id].group.visible = true;
    signs[item.id].board.material.color.set(0xb23a2a);
    roofMeshes[item.id].material.color.set(0x5a4038);
    if (leakStains[item.id]) leakStains[item.id].visible = true;
  }
  if (sideDoors.ranch) {
    sideDoors.ranch.rotation.y = 0;
    sideDoors.ranch.userData.open = false;
  }
  if (screenDoors.ranch) screenDoors.ranch.rotation.y = -0.82;
  if (fixtures.ranch?.closetDoor) fixtures.ranch.closetDoor.rotation.y = 0;
  if (fixtures.bungalow?.waterHeater) fixtures.bungalow.waterHeater.material.color.set(0x777e7b);
  if (fixtures.bungalow?.pantry) fixtures.bungalow.pantry.material.color.set(0x725a43);
  if (fixtures.colonial?.rail) fixtures.colonial.rail.visible = false;
  if (fixtures.colonial?.hollowPanel) fixtures.colonial.hollowPanel.material.color.set(0x8d7357);
}

function restartRun() {
  removeActiveBuyer();
  clearResidentTraces();
  for (const resident of porchResidents.splice(0)) {
    scene.remove(resident.root);
    resident.remove();
  }
  music.play().catch(() => {});
  run = createRun();
  client = null;
  house = null;
  tourStates = new Map();
  currentRoom = -1;
  leadTransit = null;
  entrySoundPlayed = false;
  pauseReturnPhase = null;
  phase = 'day-select';
  notebook.length = 0;
  notePanel.textContent = 'NOTEBOOK';
  notePanel.style.display = 'none';
  resetHouseAppearance();
  player.teleport([0, 0.3, 18]);
  updateHud();
  startDay();
}

function openPauseMenu() {
  if (!['tour', 'cleanup'].includes(phase) || panel.style.display !== 'none') return;
  pauseReturnPhase = phase;
  phase = 'paused';
  playSfx('pause');
  saveProgress();
  showPanel('Paused', 'The showing is on hold. Your progress is saved on this device.', [
    ['Resume', () => {
      phase = pauseReturnPhase ?? 'tour';
      pauseReturnPhase = null;
    }],
    ['Restart this run', restartRun],
  ]);
}

function closePauseMenuFromKey() {
  if (phase !== 'paused') return false;
  panel.classList.remove('visible');
  panel.style.display = 'none';
  phase = pauseReturnPhase ?? 'tour';
  pauseReturnPhase = null;
  player.start();
  updateHud();
  playSfx('pause');
  return true;
}

function updateGame(dt = 1 / 60) {
  if (player.active && (phase === 'tour' || phase === 'cleanup')) {
    progressSaveAccumulator += dt;
    if (progressSaveAccumulator >= 2.5) {
      progressSaveAccumulator = 0;
      saveProgress();
    }
  }
  if (phase === 'cleanup' && player.active) {
    setActionPrompt(getEActionLabel());
    return;
  }
  if (phase !== 'tour' || !house || !player.active) return;
  const room = roomIndexAtPlayer();
  if (room !== currentRoom) {
    const wasOutside = currentRoom < 0;
    currentRoom = room;
    if (room >= 0) {
      markRoomVisited(room);
      if (wasOutside && !entrySoundPlayed && (house.id !== 'ranch' || player.position.z >= 3.8)) {
        if (house.id === 'ranch' && screenDoors.ranch) screenDoors.ranch.rotation.y = 0;
        playCue(cues[house.id]);
        playSfx('door');
        triggerGameFeel({ shake: house.id === 'ranch' ? 3 : 0.7, duration: 0.14, hitStop: house.id === 'ranch' ? 0.055 : 0, flash: 'rgba(255, 244, 211, .14)' });
        spawnParticles(new THREE.Vector3(house.x, 1.3, 4.85), house.id === 'ranch' ? 0xd6bd91 : 0xe5d7a6, 10);
        entrySoundPlayed = true;
      }
    }
    updateHud();
  }
  if (!buyer) return;
  if (leadTransit) {
    const b = buyer.position;
    const [tx, , tz] = leadTransit.target;
    const dx = tx - b.x;
    const dz = tz - b.z;
    const distance = Math.hypot(dx, dz);
    leadTransit.elapsed += dt;
    if (distance < 0.22 || leadTransit.elapsed > 6) {
      const completed = leadTransit;
      buyer.setVelocity([0, 0, 0]);
      if (distance >= 0.22) buyer.teleport(completed.target);
      buyer.faceDirection([completed.gaze[0] - tx, 0, completed.gaze[2] - tz]);
      leadTransit = null;
      revealLead(completed.lead, completed.roomIndex);
      return;
    }
    buyer.setVelocity([dx / distance * 1.45, 0, dz / distance * 1.45]);
    buyer.faceDirection([dx, 0, dz]);
    setActionPrompt('');
    return;
  }
  const p = player.position;
  const b = buyer.position;
  const dx = p.x - b.x;
  const dz = p.z - b.z;
  const distance = Math.hypot(dx, dz);
  if (distance > 8) {
    camera.getWorldDirection(followDirection);
    followDirection.y = 0;
    if (followDirection.lengthSq() > 0.01) followDirection.normalize();
    buyer.teleport([p.x - followDirection.x * 1.25, 0.3, p.z - followDirection.z * 1.25]);
  } else if (distance < 1.35) {
    const side = dx >= 0 ? -1 : 1;
    const targetX = THREE.MathUtils.clamp(b.x + side * 0.9, house.x - 3.65, house.x + 3.65);
    const step = targetX - b.x;
    if (Math.abs(step) > 0.16) {
      buyer.setVelocity([Math.sign(step) * 1.55, 0, 0]);
      buyer.faceDirection([Math.sign(step), 0, 0]);
    } else {
      buyer.setVelocity([0, 0, 0]);
    }
  } else if (distance > 1.8) {
    buyer.setVelocity([dx / distance * 1.8, 0, dz / distance * 1.8]);
    buyer.faceDirection([dx, 0, dz]);
  } else {
    buyer.setVelocity([0, 0, 0]);
  }
  setActionPrompt(getEActionLabel());
}
const followDirection = new THREE.Vector3();

addEventListener('keydown', event => {
  if (event.repeat) return;
  if (event.code === 'Escape' || event.code === 'KeyP') {
    if (closePauseMenuFromKey()) return;
    if (panel.style.display === 'none') openPauseMenu();
    return;
  }
  if (event.code === 'KeyN') {
    playSfx('ui');
    notePanel.style.display = notePanel.style.display === 'block' ? 'none' : 'block';
    return;
  }
  if (!player.active) return;
  if (phase === 'tour' && !leadTransit) {
    if (event.code === 'KeyE') {
      const action = getEActionLabel();
      if (!action) return;
      if (action === 'Open side door') openSideDoor();
      else {
        playSfx('ui');
        buyerOptions();
      }
    }
    if (event.code === 'KeyH') {
      playSfx('switch');
      switchHouseMenu();
    }
    if (event.code === 'KeyI') inspectRoom();
    if (event.code === 'KeyL') letBuyerLead();
    if (event.code === 'KeyF') {
      playSfx('ui');
      tellBuyerAboutRoom();
    }
  } else if (phase === 'cleanup' && event.code === 'KeyE') {
    collectNearbySign();
  }
});

// ---------- Start / Resume ----------
function showStartScreen() {
  if (savedProgress) {
    restoreSavedWorld();
    const resumeLabel = run.day >= CLIENTS.length ? 'Resume the final walk' : `Resume Day ${run.day + 1}`;
    showPanel('Welcome back to Pell Street', `Saved run: ${run.sales.length} sale(s), $${run.commission.toLocaleString()} commission. Your current showing and sign walk are checkpointed on this device.`, [
      [resumeLabel, resumeSavedProgress],
      ['Start a clean run', restartRun],
    ]);
  } else {
    showPanel('Closing Costs', 'Three buyers. Three days. One block that remembers what happened.\n\nWALK  WASD to move · mouse to look\nTOUR  I inspect · L let the buyer lead · F choose whether to disclose\nTALK  Stay near the buyer and follow the single E prompt\nOPTIONS  H switch listings · N notebook · Esc/P pause\n\nSee both rooms before you discuss terms. Every offer is reviewed before it is signed.', [
      ['Start the first showing', () => {
        music.play().catch(() => {});
        startDay();
      }],
    ]);
  }
}
showStartScreen();
updateHud();

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});
addEventListener('pagehide', saveProgress);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveProgress();
});

const timer = new THREE.Timer();
renderer.setAnimationLoop(time => {
  timer.update(time);
  const dt = Math.min(0.05, Math.max(0, timer.getDelta()));
  world.advance(dt, {
    paused: !player.active || feel.hitStopLeft > 0,
    afterStep: step => updateGame(step),
  });
  updateGameFeel(dt);
  renderer.render(scene, camera);
});