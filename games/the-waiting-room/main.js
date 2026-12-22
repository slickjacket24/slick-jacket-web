import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createWorld } from './lib/character-controls.js';

const $ = id => document.getElementById(id);
const container = $('game-container');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#dff3ee');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();
scene.fog = new THREE.Fog('#dff3ee', 13, 38);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 100);
scene.add(camera);
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

const hemi = new THREE.HemisphereLight('#ffffff', '#88aa99', 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 1.45);
sun.position.set(4, 10, 3);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 });
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);
const redLight = new THREE.PointLight('#ff1400', 0, 32);
redLight.position.set(0, 2.8, 0);
scene.add(redLight);
const warmLight = new THREE.PointLight('#fff2c4', 1.7, 12);
warmLight.position.set(0, 3, -4.2);
scene.add(warmLight);

const loader = new THREE.TextureLoader();
function tiled(url, rx, ry) {
  const texture = loader.load(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(rx, ry);
  return texture;
}

const world = await createWorld();
const W = 24, D = 18, H = 3.5;
function box(w, h, d, x, y, z, material, solid = true, parent = scene) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  if (solid) world.addStaticMesh(mesh);
  return mesh;
}

const floorMat = new THREE.MeshStandardMaterial({ map: tiled('assets/office-floor.webp', 8, 6), roughness: 0.43 });
const wallMat = new THREE.MeshStandardMaterial({ map: tiled('assets/office-wall.webp', 6, 1), roughness: 0.76 });
const ceilingMat = new THREE.MeshStandardMaterial({ color: '#f6f5ed', roughness: 0.9 });
const white = new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.65 });
const wood = new THREE.MeshStandardMaterial({ color: '#a8754e', roughness: 0.63 });
const teal = new THREE.MeshStandardMaterial({ color: '#398f85', roughness: 0.7 });
const dark = new THREE.MeshStandardMaterial({ color: '#27333a', roughness: 0.48 });
const gold = new THREE.MeshStandardMaterial({ color: '#e1b84d', metalness: 0.55, roughness: 0.3 });
const trim = new THREE.MeshStandardMaterial({ color: '#d7ebe2', metalness: 0.12, roughness: 0.38 });
box(W, 0.2, D, 0, -0.1, 0, floorMat);
box(W, 0.2, D, 0, H + 0.1, 0, ceilingMat);
box(W, H, 0.3, 0, H / 2, -D / 2, wallMat);
box(5.1, H, 0.3, -9.45, H / 2, D / 2, wallMat);
box(5.1, H, 0.3, 9.45, H / 2, D / 2, wallMat);
box(3.8, 1.5, 0.3, 0, 2.75, D / 2, wallMat);
box(0.3, H, D, -W / 2, H / 2, 0, wallMat);
box(0.3, H, D, W / 2, H / 2, 0, wallMat);
box(W, 0.16, 0.09, 0, 0.11, -8.79, trim, false);
box(5.1, 0.16, 0.09, -9.45, 0.11, 8.79, trim, false);
box(5.1, 0.16, 0.09, 9.45, 0.11, 8.79, trim, false);
box(0.09, 0.16, D, -11.79, 0.11, 0, trim, false);
box(0.09, 0.16, D, 11.79, 0.11, 0, trim, false);
const glassDoor = new THREE.Mesh(new THREE.BoxGeometry(3.62, 2.82, 0.045), new THREE.MeshPhysicalMaterial({ color: '#b9e7df', transparent: true, opacity: 0.22, metalness: 0.16, roughness: 0.16, transmission: 0.32, thickness: 0.06 }));
glassDoor.position.set(0, 1.57, 8.78);
scene.add(glassDoor);
const doorHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.38, 10), gold);
doorHandle.position.set(1.42, 1.3, 8.7);
scene.add(doorHandle);

// Reception desk and the little details that make it look like a clinic.
box(4.8, 1.1, 1.15, 0, 0.55, -5.2, wood);
box(4.95, 0.12, 1.22, 0, 1.12, -5.2, new THREE.MeshStandardMaterial({ color: '#e7d7bd', roughness: 0.4 }), false);
box(1.1, 0.72, 0.1, -0.78, 1.55, -5.27, dark, false);
box(0.94, 0.56, 0.035, -0.78, 1.56, -5.19, new THREE.MeshStandardMaterial({ color: '#91c4b8', emissive: '#28534a', emissiveIntensity: 0.24 }), false);
box(0.34, 0.12, 0.3, 0.55, 1.2, -5.25, new THREE.MeshStandardMaterial({ color: '#252628' }), false);
const phoneButtons = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.16), new THREE.MeshStandardMaterial({ color: '#e94c55' }));
phoneButtons.position.set(0.55, 1.27, -5.25);
scene.add(phoneButtons);
box(1.3, 0.5, 0.55, -9.5, 0.25, -7.1, teal);
box(1.3, 1.5, 0.15, -9.5, 1.02, -7.38, teal);
box(0.7, 0.1, 0.55, -9.5, 1.06, -7.12, new THREE.MeshStandardMaterial({ color: '#f7f1da' }), false);

// Waiting room chairs in a row.
for (let i = 0; i < 5; i++) {
  const x = -8.2 + i * 1.35;
  box(0.86, 0.48, 0.83, x, 0.4, 7.2, teal);
  box(0.86, 0.82, 0.16, x, 0.98, 7.63, teal);
  box(0.08, 0.3, 0.08, x - 0.3, 0.14, 7.2, dark);
  box(0.08, 0.3, 0.08, x + 0.3, 0.14, 7.2, dark);
}
// Dental chair and instrument tray.
box(1.1, 0.62, 2.15, 8, 0.55, 3.6, teal);
box(1.05, 1.15, 0.34, 8, 1.32, 2.45, teal);
box(0.26, 0.3, 0.24, 8, 1.45, 2.18, white);
box(1.2, 0.08, 0.55, 9.3, 1.18, 3.3, new THREE.MeshStandardMaterial({ color: '#c8d4d0', metalness: 0.5, roughness: 0.35 }));
box(0.65, 0.85, 0.6, -10, 0.43, -3.8, white);
box(2.4, 0.24, 1.8, 10, 0.12, -7.1, new THREE.MeshStandardMaterial({ color: '#7a5134' }));
const plant = new THREE.Group();
plant.position.set(10, 0.24, -7.1);
scene.add(plant);
const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.21, 0.46, 14), new THREE.MeshStandardMaterial({ color: '#bf7857' }));
pot.position.y = 0.23;
plant.add(pot);
for (let i = 0; i < 7; i++) {
  const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.8, 7), new THREE.MeshStandardMaterial({ color: i % 2 ? '#3d9c54' : '#69b85d' }));
  const angle = i * Math.PI * 2 / 7;
  leaf.position.set(Math.cos(angle) * 0.18, 0.82, Math.sin(angle) * 0.18);
  leaf.rotation.z = Math.cos(angle) * -0.42;
  leaf.rotation.x = Math.sin(angle) * 0.42;
  plant.add(leaf);
}
// Framed clinic wall signs, door trim, and ceiling lights.
const posterMat = new THREE.MeshStandardMaterial({ color: '#f8fff9', roughness: 0.9 });
box(1.65, 1.1, 0.08, -5.5, 2.12, -8.78, posterMat, false);
box(0.14, 0.62, 0.03, -5.5, 2.12, -8.71, new THREE.MeshStandardMaterial({ color: '#75beb1' }), false);
box(0.56, 0.14, 0.03, -5.5, 2.12, -8.69, new THREE.MeshStandardMaterial({ color: '#75beb1' }), false);
box(0.1, 3.15, 0.16, -1.9, 1.58, 8.83, white, false);
box(0.1, 3.15, 0.16, 1.9, 1.58, 8.83, white, false);
box(3.9, 0.1, 0.16, 0, 3.13, 8.83, white, false);
for (const z of [-5, 1, 6]) {
  const panel = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 1.0), new THREE.MeshStandardMaterial({ color: '#fffdf4', emissive: '#fff0bd', emissiveIntensity: 0.2 }));
  panel.position.set(0, 3.37, z);
  scene.add(panel);
  const light = new THREE.PointLight('#fff7da', 1.25, 9);
  light.position.set(0, 3.12, z);
  scene.add(light);
}

// Keep the ordinary office warm and bright until the day abruptly stops being ordinary.
const player = await world.addPlayer({
  camera,
  canvas: renderer.domElement,
  feet: [0, 0.1, 0],
  height: 1.7,
  view: 'first',
  facing: 'camera',
  speed: 5,
  runSpeed: 8,
  onAttack: attack
});

const music = new Audio('assets/audio/demon-choir-theme.mp3');
music.loop = true;
music.volume = 0.9;
const hitSfx = new Audio('assets/audio/weapon-hit.mp3');
const arrivalSfx = new Audio('assets/audio/demon-arrival-roar.mp3');
const suckSfx = new Audio('assets/audio/ghost-vacuum-suck.mp3');
function playSound(media, volume = 1) {
  media.pause();
  media.currentTime = 0;
  media.volume = Math.max(0, Math.min(1, volume));
  media.play().catch(() => {});
}

const tasks = [
  { text: 'Answer the phone', position: [0.55, 1.3, -5.25], tool: 'Ceremonial Drill' },
  { text: 'File the patient charts', position: [-9.5, 1.35, -7.1], tool: 'Molar Shotgun' },
  { text: 'Water the plant', position: [10, 1.0, -7.1], tool: 'Floss Whip' },
  { text: 'Wipe down the dentist chair', position: [9.3, 1.25, 3.3], tool: 'Holy Scaler' },
  { text: 'Straighten the magazines', position: [-5.5, 1.0, 6.2], tool: 'Lollipop Cannon' },
];
const afterTasks = [
  { text: 'Mop the waiting room', position: [-3.1, 1.0, 2.6] },
  { text: 'Lock the front door', position: [0, 1.0, 8.0] },
];
function shuffled(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const inventory = [{ name: 'Office Stapler', kind: 'stapler' }];
let weaponIndex = 0;
let phase = 'tasks';
let taskIndex = 0;
let taskList = shuffled(tasks);
let cycleCount = 1;
let strength = 1;
let bossHp = 820;
let bossMaxHp = 820;
let bossStage = 1;
let bossStageTimer = 0;
let bossAttackTimer = 1.4;
let bossShockwaveTimer = 6;
let bossScreamTimer = 0;
let hp = 100;
let shake = 0;
let attackCooldown = 0;
let timeAcc = 0;
let transitionTimer = 0;
let suckHeld = false;
let weaponKick = 0;
let weaponSwing = 0;
let boss = null;
let ghost = null;
let bossHome = new THREE.Vector3();
let ghostHome = new THREE.Vector3();
let ghostRobTimer = 0;
let ghostRobbed = false;
let ghostSuckLine = null;
let markerBaseY = 1.3;
let markerPulse = 0;
const fireballs = [];
const shockwaves = [];
const tracers = [];

const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshStandardMaterial({ color: '#ffe777', emissive: '#f1a900', emissiveIntensity: 1.4, metalness: 0.2, roughness: 0.25 }));
scene.add(marker);
const markerRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.025, 8, 36), new THREE.MeshBasicMaterial({ color: '#ffe176', transparent: true, opacity: 0.82 }));
markerRing.rotation.x = Math.PI / 2;
markerRing.visible = false;
scene.add(markerRing);
const bossAura = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.045, 8, 48), new THREE.MeshBasicMaterial({ color: '#ff3a16', transparent: true, opacity: 0.8 }));
bossAura.rotation.x = Math.PI / 2;
bossAura.visible = false;
scene.add(bossAura);
const shieldShell = new THREE.Mesh(new THREE.SphereGeometry(2.3, 18, 14), new THREE.MeshBasicMaterial({ color: '#ff9c58', transparent: true, opacity: 0, wireframe: true, depthWrite: false }));
shieldShell.visible = false;
scene.add(shieldShell);
const shockwaveGeometry = new THREE.RingGeometry(0.82, 1, 48);
const shockwaveMaterial = new THREE.MeshBasicMaterial({ color: '#ff4c19', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });

const weaponRoot = new THREE.Group();
weaponRoot.position.set(0.34, -0.3, -0.67);
camera.add(weaponRoot);
const weaponGroups = new Map();
const mat = (color, metalness = 0, roughness = 0.5) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
function part(group, geometry, material, position, rotation = [0, 0, 0], scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}
function cylinderOnZ(radiusTop, radiusBottom, length, material, position) {
  return part(weaponBuild, new THREE.CylinderGeometry(radiusTop, radiusBottom, length, 12), material, position, [Math.PI / 2, 0, 0]);
}
let weaponBuild;
function makeWeapon(kind) {
  const group = new THREE.Group();
  weaponBuild = group;
  const steel = mat('#b7c6c7', 0.7, 0.28);
  const grip = mat('#392c24', 0.05, 0.7);
  if (kind === 'stapler') {
    part(group, new THREE.BoxGeometry(0.34, 0.13, 0.43), mat('#526d75', 0.45, 0.32), [0, -0.04, 0.02]);
    part(group, new THREE.BoxGeometry(0.32, 0.11, 0.36), mat('#d8e0d8', 0.55, 0.25), [0, 0.055, -0.04]);
    part(group, new THREE.BoxGeometry(0.3, 0.025, 0.15), steel, [0, -0.11, -0.18]);
  } else if (kind === 'drill') {
    part(group, new THREE.BoxGeometry(0.28, 0.28, 0.38), mat('#e3dfce', 0.2, 0.35), [0, 0.02, 0.05]);
    part(group, new THREE.BoxGeometry(0.17, 0.2, 0.22), mat('#4aa89c', 0.2, 0.35), [0, -0.2, 0.11]);
    cylinderOnZ(0.1, 0.15, 0.42, steel, [0, 0.015, -0.35]);
    cylinderOnZ(0.025, 0.03, 0.42, gold, [0, 0.015, -0.76]);
    part(group, new THREE.SphereGeometry(0.09, 12, 8), mat('#ff6c39', 0.15, 0.3), [0, 0.17, 0.1]);
  } else if (kind === 'shotgun') {
    part(group, new THREE.BoxGeometry(0.3, 0.2, 0.5), mat('#574539', 0.25, 0.45), [0, -0.05, 0.1]);
    part(group, new THREE.BoxGeometry(0.22, 0.22, 0.22), mat('#c84d37', 0.4, 0.32), [0, 0.04, -0.15]);
    cylinderOnZ(0.055, 0.07, 0.75, steel, [-0.07, 0.03, -0.58]);
    cylinderOnZ(0.055, 0.07, 0.75, steel, [0.07, 0.03, -0.58]);
    part(group, new THREE.BoxGeometry(0.15, 0.08, 0.3), grip, [0, -0.22, 0.12]);
  } else if (kind === 'whip') {
    cylinderOnZ(0.045, 0.07, 0.54, gold, [0, -0.04, -0.05]);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.02, -0.28), new THREE.Vector3(0.2, 0.28, -0.55), new THREE.Vector3(-0.12, 0.37, -0.85), new THREE.Vector3(0.12, 0.18, -1.05)]);
    part(group, new THREE.TubeGeometry(curve, 24, 0.027, 7, false), mat('#64e3df', 0.3, 0.22), [0, 0, 0]);
    part(group, new THREE.SphereGeometry(0.08, 10, 8), mat('#f1ffff', 0.2, 0.2), [0.12, 0.18, -1.05]);
  } else if (kind === 'scaler') {
    cylinderOnZ(0.06, 0.09, 0.65, gold, [0, -0.04, 0.03]);
    cylinderOnZ(0.025, 0.035, 0.32, steel, [0, -0.02, -0.43]);
    part(group, new THREE.OctahedronGeometry(0.17), mat('#fff2ad', 0.35, 0.2), [0, 0.02, -0.67]);
    part(group, new THREE.TorusGeometry(0.18, 0.022, 6, 18), mat('#ff723d', 0.25, 0.28), [0, 0.02, -0.67], [0, 0, 0]);
  } else if (kind === 'cannon') {
    part(group, new THREE.SphereGeometry(0.22, 16, 12), mat('#e74b73', 0.15, 0.3), [0, 0.02, 0.0], [0, 0, 0], [1, 0.75, 1.15]);
    cylinderOnZ(0.13, 0.18, 0.42, gold, [0, 0.01, -0.35]);
    part(group, new THREE.SphereGeometry(0.28, 16, 12), mat('#ffdb63', 0.12, 0.24), [0, 0.01, -0.75]);
    part(group, new THREE.BoxGeometry(0.17, 0.2, 0.28), grip, [0, -0.23, 0.12]);
  } else if (kind === 'vacuum') {
    part(group, new THREE.BoxGeometry(0.27, 0.28, 0.38), mat('#deeee7', 0.28, 0.3), [0, 0.0, 0.04]);
    part(group, new THREE.BoxGeometry(0.16, 0.17, 0.2), mat('#55b3a6', 0.3, 0.26), [0, -0.2, 0.12]);
    cylinderOnZ(0.13, 0.12, 0.58, steel, [0, 0.03, -0.43]);
    part(group, new THREE.TorusGeometry(0.14, 0.035, 8, 20), mat('#81f5e8', 0.25, 0.18), [0, 0.03, -0.74], [Math.PI / 2, 0, 0]);
    part(group, new THREE.SphereGeometry(0.1, 12, 10), mat('#41e8e3', 0.25, 0.2), [0, 0.03, -0.78]);
  }
  group.visible = false;
  weaponRoot.add(group);
  return group;
}
function addWeapon(name, kind) {
  const owned = inventory.findIndex(item => item.kind === kind);
  if (owned >= 0) {
    equip(owned);
    return;
  }
  inventory.push({ name, kind });
  if (!weaponGroups.has(kind)) weaponGroups.set(kind, makeWeapon(kind));
  equip(inventory.length - 1);
}
for (const item of inventory) weaponGroups.set(item.kind, makeWeapon(item.kind));
function equip(index) {
  if (index < 0 || index >= inventory.length) return;
  weaponIndex = index;
  const chosen = inventory[index];
  for (const [kind, group] of weaponGroups) group.visible = kind === chosen.kind;
  if (!weaponGroups.has(chosen.kind)) weaponGroups.set(chosen.kind, makeWeapon(chosen.kind));
  $('weapon').textContent = `${String(weaponIndex + 1).padStart(2, '0')}  ${chosen.name.toUpperCase()}`;
}

function currentTask() {
  if (phase === 'tasks') return taskList[taskIndex];
  if (phase === 'calm') return afterTasks[taskIndex];
  return null;
}
function refreshTaskUI() {
  const task = currentTask();
  if (task) {
    const total = phase === 'tasks' ? taskList.length : afterTasks.length;
    $('task').textContent = `☐ ${task.text}   ·   ${Math.min(taskIndex + 1, total)}/${total}`;
    $('task').style.display = 'block';
    marker.visible = true;
    marker.position.set(...task.position);
    markerBaseY = task.position[1];
  } else {
    $('task').style.display = phase === 'boss' ? 'none' : 'block';
    marker.visible = false;
    if (phase === 'ghost') $('task').textContent = '☐ Something is in the lobby';
    else if (phase === 'after') $('task').textContent = '☑ Nobody noticed.';
  }
  $('actionprompt').style.display = 'none';
  if (phase === 'boss') $('actionprompt').textContent = 'LEFT CLICK  ·  ATTACK';
  else if (phase === 'ghost') $('actionprompt').textContent = 'HOLD E  ·  SUCK IT IN';
  $('weapon').style.display = 'block';
  equip(weaponIndex);
}

function makeSprite(url, width, height = width) {
  const texture = loader.load(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(width, height, 1);
  scene.add(sprite);
  return sprite;
}
function flash(amount, color = '#ff0018') {
  $('flash').style.background = color;
  $('flash').style.transition = 'none';
  $('flash').style.opacity = amount;
  requestAnimationFrame(() => {
    $('flash').style.transition = 'opacity 0.65s';
    $('flash').style.opacity = 0;
  });
}
function updateRoomLighting(normal) {
  if (normal) {
    scene.background = new THREE.Color('#dff3ee');
    scene.fog = new THREE.Fog('#dff3ee', 13, 38);
    $('vignette').style.background = 'radial-gradient(ellipse at center, transparent 42%, rgba(8, 24, 20, .36) 100%)';
    $('vignette').style.opacity = '0.45';
    hemi.intensity = 0.9;
    sun.intensity = 1.45;
    warmLight.intensity = 1.7;
    redLight.intensity = 0;
    music.pause();
  } else {
    scene.background = new THREE.Color('#160305');
    scene.fog = new THREE.Fog('#160305', 5, 25);
    $('vignette').style.background = 'radial-gradient(ellipse at center, rgba(45, 0, 0, .08) 0%, rgba(4, 0, 0, .82) 100%)';
    $('vignette').style.opacity = '0.86';
    hemi.intensity = 0.17;
    sun.intensity = 0.18;
    warmLight.intensity = 0;
    redLight.intensity = 66;
  }
}

function aimedAt(object, maxAngle = 0.5) {
  camera.updateMatrixWorld();
  const origin = camera.getWorldPosition(new THREE.Vector3());
  const forward = camera.getWorldDirection(new THREE.Vector3());
  const toTarget = object.position.clone().sub(origin);
  const distance = toTarget.length();
  return { hit: distance > 0 && forward.angleTo(toTarget.normalize()) < maxAngle, distance, origin, forward };
}
function interact() {
  if (!player.active) return;
  if (phase === 'tasks' || phase === 'calm') {
    const task = currentTask();
    if (task && player.position.distanceTo(new THREE.Vector3(...task.position)) < 2.9) completeTask();
  }
}
function completeTask() {
  const task = currentTask();
  if (!task) return;
  playSound(hitSfx, 0.55);
  markerPulse = 0.35;
  if (phase === 'tasks') {
    strength += 1.25;
    addWeapon(task.tool, task.tool === 'Ceremonial Drill' ? 'drill' : task.tool === 'Molar Shotgun' ? 'shotgun' : task.tool === 'Floss Whip' ? 'whip' : task.tool === 'Holy Scaler' ? 'scaler' : 'cannon');
    taskIndex++;
    if (taskIndex >= taskList.length) {
      refreshTaskUI();
      startBoss();
      return;
    }
  } else if (phase === 'calm') {
    taskIndex++;
    if (taskIndex >= afterTasks.length) {
      refreshTaskUI();
      startGhost();
      return;
    }
  }
  refreshTaskUI();
}

function startBoss() {
  phase = 'boss';
  bossMaxHp = 820 + Math.min(cycleCount - 1, 12) * 40;
  bossHp = bossMaxHp;
  bossStage = 1;
  bossStageTimer = 0;
  bossAttackTimer = 1.6;
  bossShockwaveTimer = 5.5;
  bossScreamTimer = 0;
  for (const wave of shockwaves) {
    scene.remove(wave.mesh);
    wave.material.dispose();
  }
  shockwaves.length = 0;
  shieldShell.visible = false;
  hp = 100;
  player.setMoveSpeed(6.0, 9.2);
  music.currentTime = 0;
  updateRoomLighting(false);
  music.play().catch(() => {});
  playSound(arrivalSfx, 0.95);
  const direction = camera.getWorldDirection(new THREE.Vector3());
  direction.y = 0;
  direction.normalize();
  bossHome.copy(player.position).addScaledVector(direction, 8);
  bossHome.x = THREE.MathUtils.clamp(bossHome.x, -8.8, 8.8);
  bossHome.z = THREE.MathUtils.clamp(bossHome.z, -6.2, 6.2);
  boss = makeSprite('assets/demon-lord.webp', 5.4, 5.4);
  boss.position.set(bossHome.x, 2.35, bossHome.z);
  bossAura.visible = true;
  bossAura.position.set(bossHome.x, 0.08, bossHome.z);
  $('bossCaption').textContent = 'THE WAITING ROOM HOLDS ITS BREATH';
  $('task').style.display = 'none';
  marker.visible = false;
  markerRing.visible = false;
  $('boss').style.display = 'block';
  $('bossfill').style.width = '100%';
  $('hp').style.display = 'block';
  $('actionprompt').style.display = 'block';
  $('actionprompt').textContent = 'LEFT CLICK  ·  ATTACK';
  shake = 1.8;
  flash(0.82);
}

function addTracer(start, end, color = '#ffedb0') {
  const geometry = new THREE.BufferGeometry().setFromPoints([start, end]);
  const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 }));
  scene.add(line);
  tracers.push({ line, life: 0.12 });
}
function attack() {
  if (!player.active || phase !== 'boss' || !boss || attackCooldown > 0) return;
  attackCooldown = 0.4;
  weaponKick = 0.19;
  weaponSwing = 0.42;
  const aim = aimedAt(boss, 0.53);
  if (!aim.hit || aim.distance > 22) {
    shake = Math.max(shake, 0.04);
    return;
  }
  if (bossStageTimer > 0) {
    addTracer(aim.origin.clone().addScaledVector(aim.forward, 0.7), boss.position.clone(), '#66f4ff');
    shake = Math.max(shake, 0.22);
    return;
  }
  const damage = Math.min(22, 12 + strength * 0.75);
  bossHp = Math.max(0, bossHp - damage);
  playSound(hitSfx, 0.85);
  addTracer(aim.origin.clone().addScaledVector(aim.forward, 0.7), boss.position.clone(), weaponIndex === 0 ? '#fff0b3' : '#ffd96e');
  boss.material.color.set('#ffaaaa');
  setTimeout(() => { if (boss) boss.material.color.set('#ffffff'); }, 100);
  shake = Math.max(shake, 0.32);
  $('bossfill').style.width = `${Math.max(0, bossHp / bossMaxHp * 100)}%`;
  if (bossHp <= 0) endBoss();
}

function endBoss() {
  phase = 'calm';
  taskIndex = 0;
  if (boss) scene.remove(boss);
  boss = null;
  bossAura.visible = false;
  shieldShell.visible = false;
  for (const fire of fireballs) scene.remove(fire.mesh);
  fireballs.length = 0;
  for (const wave of shockwaves) {
    scene.remove(wave.mesh);
    wave.material.dispose();
  }
  shockwaves.length = 0;
  $('boss').style.display = 'none';
  $('hp').style.display = 'none';
  $('actionprompt').style.display = 'none';
  flash(0.72, '#fff6d9');
  shake = 1.3;
  updateRoomLighting(true);
  player.setMoveSpeed(5, 8);
  refreshTaskUI();
}

function startGhost() {
  phase = 'ghost';
  ghostHome.set(0, 1.65, 7.25);
  ghostRobTimer = 0;
  ghostRobbed = false;
  ghost = makeSprite('assets/ghost-robber.webp', 1.65, 2.2);
  ghost.material.opacity = 0.94;
  ghost.position.copy(ghostHome);
  if (!inventory.some(item => item.kind === 'vacuum')) addWeapon('Oral Evacuator', 'vacuum');
  const lineGeometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  ghostSuckLine = new THREE.Line(lineGeometry, new THREE.LineBasicMaterial({ color: '#81fff2', transparent: true, opacity: 0.92, depthTest: false }));
  ghostSuckLine.visible = false;
  scene.add(ghostSuckLine);
  $('actionprompt').style.display = 'block';
  $('actionprompt').textContent = 'HOLD E  ·  SUCK IT IN';
  refreshTaskUI();
  flash(0.25, '#b9ffff');
}
function finishGhost() {
  if (ghost) scene.remove(ghost);
  ghost = null;
  if (ghostSuckLine) {
    scene.remove(ghostSuckLine);
    ghostSuckLine.geometry.dispose();
    ghostSuckLine.material.dispose();
    ghostSuckLine = null;
  }
  playSound(suckSfx, 0.9);
  flash(0.45, '#c9fff6');
  phase = 'after';
  transitionTimer = 2.6;
  $('actionprompt').style.display = 'none';
  $('task').textContent = '☑ Nobody noticed.';
  $('task').style.display = 'block';
  bossAura.visible = false;
}
function startNextCycle() {
  cycleCount++;
  phase = 'tasks';
  taskIndex = 0;
  taskList = shuffled(tasks);
  transitionTimer = 0;
  equip(0);
  $('cycle').textContent = `SHIFT ${String(cycleCount).padStart(2, '0')}`;
  $('vignette').style.background = 'radial-gradient(ellipse at center, transparent 38%, rgba(8, 24, 20, .50) 100%)';
  $('vignette').style.opacity = '0.62';
  flash(0.18, '#d8fff2');
  refreshTaskUI();
}

addEventListener('keydown', event => {
  if (event.code === 'KeyE') {
    suckHeld = true;
    if (!event.repeat) interact();
  }
  if (/^Digit[1-7]$/.test(event.code) && player.active) equip(Number(event.code.slice(5)) - 1);
});
addEventListener('keyup', event => {
  if (event.code === 'KeyE') suckHeld = false;
});
addEventListener('blur', () => { suckHeld = false; });

const fireGeometry = new THREE.SphereGeometry(0.27, 14, 10);
const fireMaterial = new THREE.MeshBasicMaterial({ color: '#ff5a12' });
function launchBossFireball(angleOffset = 0) {
  const mesh = new THREE.Mesh(fireGeometry, fireMaterial);
  mesh.position.copy(boss.position);
  mesh.scale.setScalar(1 + bossStage * 0.12);
  scene.add(mesh);
  const destination = player.position.clone().add(new THREE.Vector3(0, 1.45, 0));
  const velocity = destination.sub(mesh.position).normalize()
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), angleOffset)
    .multiplyScalar(8.5 + bossStage * 0.45);
  fireballs.push({ mesh, velocity, life: 4, damage: 16 + bossStage * 2 });
}
function launchShockwave() {
  const material = shockwaveMaterial.clone();
  const mesh = new THREE.Mesh(shockwaveGeometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(boss.position.x, 0.07, boss.position.z);
  mesh.scale.setScalar(0.65);
  scene.add(mesh);
  shockwaves.push({ mesh, material, radius: 0.65, speed: 5.2 + bossStage * 0.7, life: 2.8, hit: false });
}
function updateBoss(dt) {
  if (!boss) return;
  const stageSpeed = 0.78 + bossStage * 0.14;
  const orbit = 1.8 + bossStage * 0.28;
  boss.position.x = THREE.MathUtils.clamp(bossHome.x + Math.sin(timeAcc * stageSpeed) * orbit, -9, 9);
  boss.position.z = THREE.MathUtils.clamp(bossHome.z + Math.cos(timeAcc * stageSpeed * 0.73) * (1.2 + bossStage * 0.2), -6.6, 6.6);
  boss.position.y = 2.35 + Math.sin(timeAcc * (2.4 + bossStage * 0.55)) * 0.34;
  bossAura.position.set(boss.position.x, 0.08, boss.position.z);
  bossAura.rotation.z += dt * (0.8 + bossStage * 0.42);
  bossAura.scale.setScalar(1 + Math.sin(timeAcc * 5) * 0.08 + bossStage * 0.07);
  const stageTint = bossStage === 1 ? '#ffffff' : bossStage === 2 ? '#ffc1a1' : '#ff864e';
  boss.material.color.set(bossStageTimer > 0 ? '#ffd47c' : stageTint);
  bossAura.material.color.set(bossStage === 3 ? '#ffb11b' : '#ff3a16');
  redLight.intensity = THREE.MathUtils.clamp(52 + Math.sin(timeAcc * (14 + bossStage * 7)) * (14 + bossStage * 3) + Math.random() * 10, 22, 92);

  const healthRatio = bossHp / bossMaxHp;
  const nextStage = healthRatio > 0.67 ? 1 : healthRatio > 0.34 ? 2 : 3;
  if (nextStage > bossStage) {
    bossStage = nextStage;
    bossStageTimer = 1.8;
    bossAttackTimer = 1.25;
    bossShockwaveTimer = 2.4;
    bossScreamTimer = 5.5;
    const captions = ['', 'THE WAITING ROOM HOLDS ITS BREATH', 'THE CROWN OPENS', 'THE LAST APPOINTMENT'];
    $('bossCaption').textContent = captions[bossStage];
    shake = Math.max(shake, 1.6);
    flash(0.48, bossStage === 3 ? '#ffb42a' : '#ff3928');
    playSound(arrivalSfx, 0.6);
  }
  bossStageTimer = Math.max(0, bossStageTimer - dt);
  shieldShell.visible = bossStageTimer > 0;
  if (shieldShell.visible) {
    shieldShell.position.copy(boss.position);
    shieldShell.scale.setScalar(1 + Math.sin(timeAcc * 18) * 0.06);
    shieldShell.material.opacity = 0.18 + Math.sin(timeAcc * 22) * 0.07;
  }

  bossAttackTimer -= dt;
  if (bossAttackTimer <= 0) {
    const count = bossStage === 1 ? 1 : bossStage === 2 ? 3 : 5;
    const fan = bossStage === 1 ? 0 : bossStage === 2 ? 0.44 : 0.72;
    for (let i = 0; i < count; i++) {
      const offset = count === 1 ? 0 : (i / (count - 1) - 0.5) * fan;
      launchBossFireball(offset);
    }
    bossAttackTimer = Math.max(0.96, 2.05 - bossStage * 0.32 - Math.min(0.22, (cycleCount - 1) * 0.018));
  }
  if (bossStage >= 2) {
    bossShockwaveTimer -= dt;
    if (bossShockwaveTimer <= 0) {
      launchShockwave();
      bossShockwaveTimer = bossStage === 2 ? 6.5 : 4.1;
    }
  }
  if (bossStage === 3) {
    bossScreamTimer -= dt;
    if (bossScreamTimer <= 0) {
      bossScreamTimer = 7.5;
      shake = Math.max(shake, 1.1);
      flash(0.28, '#9b000e');
      playSound(arrivalSfx, 0.32);
    }
  }

  const eyePosition = player.position.clone().add(new THREE.Vector3(0, 1.4, 0));
  for (let i = fireballs.length - 1; i >= 0; i--) {
    const fire = fireballs[i];
    fire.mesh.position.addScaledVector(fire.velocity, dt);
    fire.life -= dt;
    if (fire.mesh.position.distanceTo(eyePosition) < 0.78) {
      hp = Math.max(1, hp - fire.damage);
      shake = Math.max(shake, 0.82);
      flash(0.42 + bossStage * 0.05);
      fire.life = 0;
    }
    if (fire.life <= 0) {
      scene.remove(fire.mesh);
      fireballs.splice(i, 1);
    }
  }
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const wave = shockwaves[i];
    wave.radius += wave.speed * dt;
    wave.life -= dt;
    wave.mesh.scale.setScalar(wave.radius);
    wave.material.opacity = Math.max(0, 0.82 - wave.radius * 0.045);
    const distance = Math.hypot(player.position.x - wave.mesh.position.x, player.position.z - wave.mesh.position.z);
    if (!wave.hit && Math.abs(distance - wave.radius) < 0.34) {
      wave.hit = true;
      hp = Math.max(1, hp - 22);
      shake = Math.max(shake, 1.05);
      flash(0.5);
    }
    if (wave.life <= 0 || wave.radius > 15) {
      scene.remove(wave.mesh);
      wave.material.dispose();
      shockwaves.splice(i, 1);
    }
  }
  hp = Math.min(100, hp + dt * 3.1);
  $('hp').textContent = `♥ ${Math.ceil(hp)}`;
}
function updateGhost(dt) {
  if (!ghost) return;
  const till = new THREE.Vector3(0, 1.65, -4.55);
  const exit = new THREE.Vector3(0, 1.65, 7.2);
  const destination = ghostRobbed ? exit : till;
  const path = destination.clone().sub(ghost.position);
  if (path.length() > 1.05) {
    ghost.position.addScaledVector(path.normalize(), dt * 2.15);
  } else if (!ghostRobbed) {
    ghostRobTimer += dt;
    ghost.position.x = Math.sin(timeAcc * 2.4) * 0.32;
    ghost.position.z = -4.55 + Math.cos(timeAcc * 2.1) * 0.24;
    if (ghostRobTimer > 2.8) {
      ghostRobbed = true;
      $('task').textContent = '☐ Stop the ghost from escaping';
      flash(0.24, '#d8faff');
    }
  } else {
    ghost.position.x = Math.sin(timeAcc * 1.6) * 0.65;
  }
  ghost.position.y = 1.65 + Math.sin(timeAcc * 3.2) * 0.22;
  const aim = aimedAt(ghost, 0.62);
  const sucking = suckHeld && aim.hit && aim.distance < 13;
  $('cross').style.background = sucking ? '#72fff0' : '#ffffff';
  if (ghostSuckLine) {
    ghostSuckLine.visible = sucking;
    if (sucking) {
      const origin = camera.getWorldPosition(new THREE.Vector3());
      ghostSuckLine.geometry.setFromPoints([origin, ghost.position]);
      ghost.position.addScaledVector(aim.origin.sub(ghost.position).normalize(), dt * 5.2);
      const shrink = Math.max(0.94, 1 - dt * 0.72);
      ghost.scale.multiplyScalar(shrink);
      ghost.material.rotation += dt * 7;
      shake = Math.max(shake, 0.09);
      if (ghost.scale.x < 0.4 || aim.distance < 1.15) finishGhost();
    }
  }
}

function updateGame(dt) {
  timeAcc += dt;
  attackCooldown = Math.max(0, attackCooldown - dt);
  markerPulse = Math.max(0, markerPulse - dt);
  if (marker.visible) {
    marker.rotation.y += dt * 1.8;
    marker.position.y = markerBaseY + Math.sin(timeAcc * 3.1) * 0.16 + markerPulse * 0.35;
    const scale = 1 + Math.sin(timeAcc * 5) * 0.08;
    marker.scale.setScalar(scale);
    markerRing.visible = true;
    markerRing.position.set(marker.position.x, 0.035, marker.position.z);
    markerRing.rotation.z += dt * 0.3;
    markerRing.scale.setScalar(1 + Math.sin(timeAcc * 3.1) * 0.12);
  } else {
    markerRing.visible = false;
  }
  plant.rotation.y = Math.sin(timeAcc * 0.25) * 0.04;
  weaponKick = THREE.MathUtils.damp(weaponKick, 0, 12, dt);
  weaponSwing = THREE.MathUtils.damp(weaponSwing, 0, 10, dt);
  weaponRoot.position.y = -0.3 - weaponKick + Math.sin(timeAcc * 5) * 0.008;
  weaponRoot.rotation.x = weaponKick * 1.6;
  weaponRoot.rotation.z = -weaponSwing * 0.55;
  if (phase === 'boss') updateBoss(dt);
  if (phase === 'ghost') updateGhost(dt);
  if (phase === 'after') {
    transitionTimer -= dt;
    if (transitionTimer <= 0) startNextCycle();
  }
  const task = currentTask();
  if (task && player.active) {
    const close = player.position.distanceTo(new THREE.Vector3(...task.position)) < 2.9;
    $('cross').style.background = close ? '#ffe777' : '#ffffff';
    $('actionprompt').style.display = close ? 'block' : 'none';
    if (close) $('actionprompt').textContent = 'E  ·  DO TASK';
  } else if (phase === 'boss' && player.active) {
    $('actionprompt').style.display = 'block';
    $('actionprompt').textContent = 'LEFT CLICK  ·  ATTACK';
  } else if (phase === 'ghost' && player.active) {
    $('actionprompt').style.display = 'block';
    $('actionprompt').textContent = 'HOLD E  ·  SUCK IT IN';
  } else if (phase !== 'after') {
    $('actionprompt').style.display = 'none';
  }
  for (let i = tracers.length - 1; i >= 0; i--) {
    const tracer = tracers[i];
    tracer.life -= dt;
    tracer.line.material.opacity = Math.max(0, tracer.life / 0.12);
    if (tracer.life <= 0) {
      scene.remove(tracer.line);
      tracer.line.geometry.dispose();
      tracer.line.material.dispose();
      tracers.splice(i, 1);
    }
  }
}

$('menu').addEventListener('click', () => {
  $('menu').style.display = 'none';
  player.start();
  hitSfx.load();
  arrivalSfx.load();
  suckSfx.load();
});
refreshTaskUI();

document.addEventListener('pointerlockchange', () => {
  if (player.active) $('menu').style.display = 'none';
});
const timer = new THREE.Timer();
renderer.setAnimationLoop(time => {
  timer.update(time);
  const dt = Math.min(0.05, Math.max(0, timer.getDelta()));
  world.advance(dt, { paused: !player.active, afterStep: updateGame });
  if (!player.active && $('menu').style.display === 'none') {
    $('menu').style.display = 'flex';
    $('menu').querySelector('p').textContent = 'Click to return';
  }
  if (shake > 0) {
    shake = Math.max(0, shake - dt * 2.2);
    camera.position.x += (Math.random() - 0.5) * shake * 0.11;
    camera.position.y += (Math.random() - 0.5) * shake * 0.11;
  }
  renderer.render(scene, camera);
});
