import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// ---------- Renderer / scene ----------
const container = document.getElementById('game-container');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.28;
scene.fog = new THREE.Fog(0x35123f, 25, 56);
scene.background = makeGradient();

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
const ARENA = 18;
const VIEW = 13;
const camOffset = new THREE.Vector3(18, 20, 18);

scene.add(new THREE.HemisphereLight(0x7860c8, 0x180c25, 0.85));
const moon = new THREE.DirectionalLight(0xff9e72, 2.1);
moon.position.set(10, 20, 5);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
Object.assign(moon.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22 });
scene.add(moon, moon.target);
const heroLight = new THREE.PointLight(0xff7c18, 8, 11);
scene.add(heroLight);
const truckGlow = new THREE.PointLight(0xff7a16, 24, 15);
truckGlow.position.set(-ARENA + 3, 4, ARENA - 3);
scene.add(truckGlow);

function makeGradient() {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0a0410');
  grad.addColorStop(1, '#2a1240');
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function resize() {
  const w = innerWidth;
  const h = innerHeight;
  renderer.setSize(w, h);
  const a = w / h;
  Object.assign(camera, { left: -VIEW * a, right: VIEW * a, top: VIEW, bottom: -VIEW });
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------- Ground ----------
const groundTex = new THREE.TextureLoader().load('assets/graveyard-night-tile-art.webp');
groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
groundTex.repeat.set(7, 7);
groundTex.colorSpace = THREE.SRGBColorSpace;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.94, color: 0xddd0ef }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// A blood-orange moon, crooked chapel and bare trees make the playable space
// read like the illustrated midnight graveyard on the title screen.
const moonDisk = new THREE.Mesh(
  new THREE.SphereGeometry(5.2, 32, 20),
  new THREE.MeshBasicMaterial({ color: 0xff4b27 })
);
moonDisk.position.set(0, 13, -27);
scene.add(moonDisk);
const moonHaloCanvas = document.createElement('canvas');
moonHaloCanvas.width = moonHaloCanvas.height = 128;
const haloCtx = moonHaloCanvas.getContext('2d');
const haloGradient = haloCtx.createRadialGradient(64, 64, 10, 64, 64, 64);
haloGradient.addColorStop(0, 'rgba(255,55,35,.52)');
haloGradient.addColorStop(1, 'rgba(255,55,35,0)');
haloCtx.fillStyle = haloGradient;
haloCtx.fillRect(0, 0, 128, 128);
const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(moonHaloCanvas), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
halo.position.copy(moonDisk.position);
halo.scale.set(19, 19, 1);
scene.add(halo);
const moonGlow = new THREE.PointLight(0xf13a58, 34, 46);
moonGlow.position.copy(moonDisk.position);
scene.add(moonGlow);

function segment(a, b, radius, material) {
  const delta = new THREE.Vector3().subVectors(b, a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.68, radius, delta.length(), 6), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  mesh.castShadow = true;
  return mesh;
}
const treeMat = new THREE.MeshStandardMaterial({ color: 0x100916, emissive: 0x17051d, roughness: 1 });
function addDeadTree(x, z, scale = 1) {
  const tree = new THREE.Group();
  const p = (x, y, zz) => new THREE.Vector3(x, y, zz);
  const trunkTop = p(0, 6, 0);
  tree.add(segment(p(0, 0, 0), trunkTop, .42, treeMat));
  tree.add(segment(trunkTop, p(-1.9, 8, .1), .25, treeMat));
  tree.add(segment(trunkTop, p(1.8, 8.4, -.1), .25, treeMat));
  tree.add(segment(p(-.45, 4.3, 0), p(-2.7, 5.5, 0), .2, treeMat));
  tree.add(segment(p(-2.7, 5.5, 0), p(-3.4, 6.8, 0), .13, treeMat));
  tree.add(segment(p(1, 4.8, 0), p(2.9, 6, 0), .19, treeMat));
  tree.add(segment(p(2.9, 6, 0), p(3.5, 7.4, 0), .12, treeMat));
  tree.add(segment(p(.55, 6.8, 0), p(.1, 8.8, .1), .15, treeMat));
  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);
  scene.add(tree);
}
addDeadTree(-17, -8, 1.2);
addDeadTree(17, -10, .95);
addDeadTree(-18, 13, .85);
addDeadTree(16, 15, 1.05);

const chapel = new THREE.Group();
const chapelWall = new THREE.Mesh(new THREE.BoxGeometry(6, 4.5, 4.5), new THREE.MeshStandardMaterial({ color: 0x181021, emissive: 0x09020f }));
chapelWall.position.y = 2.25;
chapel.add(chapelWall);
const chapelRoof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 3.8, 4), new THREE.MeshStandardMaterial({ color: 0x090611, roughness: 1 }));
chapelRoof.rotation.y = Math.PI / 4;
chapelRoof.position.y = 6.2;
chapel.add(chapelRoof);
const steeple = new THREE.Mesh(new THREE.ConeGeometry(.65, 3.2, 4), new THREE.MeshStandardMaterial({ color: 0x08050e }));
steeple.position.set(0, 9.5, 0);
chapel.add(steeple);
const windowMat = new THREE.MeshBasicMaterial({ color: 0xff8b22 });
for (const x of [-1.7, 1.7]) {
  const window = new THREE.Mesh(new THREE.PlaneGeometry(.75, 1.2), windowMat);
  window.position.set(x, 3, 2.27);
  chapel.add(window);
}
chapel.position.set(-17, 0, -20);
chapel.traverse(o => { if (o.isMesh) o.castShadow = true; });
scene.add(chapel);

// Magenta puddles catch the moonlight between rows of graves.
const puddleMat = new THREE.MeshStandardMaterial({ color: 0x452065, emissive: 0x260b38, roughness: .24, metalness: .2 });
for (let i = 0; i < 13; i++) {
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 16), puddleMat);
  puddle.rotation.x = -Math.PI / 2;
  puddle.rotation.z = Math.random() * Math.PI;
  puddle.scale.set(.8 + Math.random() * 1.6, .5 + Math.random() * .65, 1);
  puddle.position.set((Math.random() * 2 - 1) * 17, .035, (Math.random() * 2 - 1) * 17);
  scene.add(puddle);
}

// Juice truck (refill station)
const truck = new THREE.Group();
const truckBody = new THREE.Mesh(new THREE.BoxGeometry(3, 1.8, 1.8), new THREE.MeshStandardMaterial({ color: 0xff8a00 }));
truckBody.position.y = 1.2;
const truckCab = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.3, 1.7), new THREE.MeshStandardMaterial({ color: 0xffffff }));
truckCab.position.set(2, 0.95, 0);
const orange = new THREE.Mesh(new THREE.SphereGeometry(0.8), new THREE.MeshStandardMaterial({ color: 0xff7a00, emissive: 0x552200 }));
orange.position.y = 2.8;
truck.add(truckBody, truckCab, orange);
truck.traverse(o => { o.castShadow = true; });
truck.position.set(-ARENA + 3, 0, ARENA - 3);
scene.add(truck);
const refillRing = new THREE.Mesh(new THREE.RingGeometry(2.6, 3, 40), new THREE.MeshBasicMaterial({ color: 0xff8a00, transparent: true, opacity: .65, side: THREE.DoubleSide }));
refillRing.rotation.x = -Math.PI / 2;
refillRing.position.set(truck.position.x, 0.03, truck.position.z);
scene.add(refillRing);

// ---------- Models ----------
const loader = new GLTFLoader();
const models = {};
async function loadModel(name) {
  try {
    models[name] = await loader.loadAsync(`assets/models/${name}.glb`);
  } catch (e) {
    models[name] = null;
  }
}
function fit(obj, height) {
  const box = new THREE.Box3().setFromObject(obj);
  const s = height / Math.max(0.01, box.max.y - box.min.y);
  obj.scale.setScalar(s);
  obj.position.y = -box.min.y * s;
  obj.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true;
    }
  });
  const g = new THREE.Group();
  g.add(obj);
  return g;
}
function instance(name, height, color) {
  const m = models[name];
  if (m) {
    return fit(SkeletonUtils.clone(m.scene), height);
  }
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(height * 0.25, height * 0.5), new THREE.MeshStandardMaterial({ color }));
  return fit(mesh, height);
}

// ---------- Audio ----------
const music = new Audio('assets/audio/spooky-surf.mp3');
music.loop = true;
music.volume = 0.4;
const spraySfx = new Audio('assets/audio/spray.mp3');
spraySfx.volume = 0.35;
spraySfx.loop = true;
const snoreSfx = new Audio('assets/audio/snore.mp3');
let actx = null;
function playSfx(a) {
  a.currentTime = 0;
  a.play().catch(() => {});
}
function beep(freq, dur) {
  if (!actx) {
    return;
  }
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(freq, actx.currentTime);
  o.frequency.exponentialRampToValueAtTime(freq * 0.4, actx.currentTime + dur);
  g.gain.setValueAtTime(0.15, actx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
  o.connect(g).connect(actx.destination);
  o.start();
  o.stop(actx.currentTime + dur);
}

// ---------- Input ----------
const keys = {};
addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  keys[e.code] = true;
  if (e.code === 'Escape' && !e.repeat) {
    if (state === 'play') {
      showPause();
    } else if (state === 'paused') {
      resumeGame();
    }
  }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => {
  for (const key in keys) keys[key] = false;
  mouseDown = false;
  spraySfx.pause();
  if (state === 'play') showPause();
});
let mouseDown = false;
const mouseNdc = new THREE.Vector2();
const aimPoint = new THREE.Vector3();
const crosshair = document.getElementById('crosshair');
renderer.domElement.addEventListener('pointerdown', e => {
  if (e.button === 0 && state === 'play') {
    mouseDown = true;
    try { renderer.domElement.setPointerCapture?.(e.pointerId); } catch (err) {}
  }
});
addEventListener('pointerup', () => {
  mouseDown = false;
  spraySfx.pause();
  spraySfx.currentTime = 0;
});
addEventListener('pointermove', e => {
  mouseNdc.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1);
  crosshair.style.left = `${e.clientX}px`;
  crosshair.style.top = `${e.clientY}px`;
  if (state === 'play') crosshair.style.display = 'block';
});
const raycaster = new THREE.Raycaster();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

// ---------- Game state ----------
const RENT = [40, 50, 60, 75, 90, 110, 130];
let state = 'title';
let night = 1;
let cash = 0;
let nightPay = 0;
let streak = 0;
let timeLeft = 0;
let tank = 100;
let hp = 100;
const upgrades = { tank: 0, pressure: 0, boots: 0 };
let headstones = [];
let zombies = [];
let drops = [];
let claws = [];
let waveNumber = 0;
let wasRefilling = false;
let player = null;
let mixer = null;
let walkAction = null;
let idleAction = null;
let wasMoving = false;
let spawnTimer = 0;
let clawTimer = 4;
let sprayCooldown = 0;
let biteCooldown = 0;
let demon = null;
let demonStun = 0;
let msgTimer = 0;

const hud = document.getElementById('hud');
const objective = document.getElementById('objective');
const msgEl = document.getElementById('msg');
const panel = document.getElementById('panel');

function say(text, t = 2) {
  msgEl.textContent = text;
  msgTimer = t;
}

function maxTank() {
  return 100 + upgrades.tank * 50;
}

// Demon: glowing eyes in the dark beyond the arena
function buildDemon() {
  const g = new THREE.Group();
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2040 });
  for (const x of [-0.8, 0.8]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), eyeMat);
    eye.scale.y = 0.5;
    eye.position.set(x, 4, 0);
    g.add(eye);
  }
  const body = new THREE.Mesh(new THREE.ConeGeometry(3, 7, 8), new THREE.MeshStandardMaterial({ color: 0x050008 }));
  body.position.y = 2.5;
  g.add(body);
  g.position.set(0, 0, -ARENA - 2);
  scene.add(g);
  return g;
}

function clearLevel() {
  for (const h of headstones) {
    h.grime.traverse(part => {
      if (part.geometry) part.geometry.dispose();
      if (part.material) part.material.dispose();
    });
    scene.remove(h.obj);
  }
  for (const z of zombies) {
    z.mixer?.stopAllAction();
    scene.remove(z.obj);
  }
  for (const c of claws) {
    scene.remove(c.mesh);
    c.mesh.geometry.dispose();
    c.mesh.material.dispose();
  }
  for (const d of drops) scene.remove(d.mesh);
  headstones = [];
  zombies = [];
  claws = [];
  drops = [];
}

function startNight() {
  panel.classList.remove('title-screen');
  hud.style.display = 'block';
  objective.style.display = 'block';
  renderer.domElement.style.cursor = 'none';
  crosshair.style.left = `${(mouseNdc.x + 1) * innerWidth / 2}px`;
  crosshair.style.top = `${(1 - mouseNdc.y) * innerHeight / 2}px`;
  crosshair.style.display = 'block';
  mouseDown = false;
  spraySfx.pause();
  spraySfx.currentTime = 0;
  clearLevel();
  const endless = night > 7;
  const count = Math.min(5 + night, 16);
  for (let i = 0; i < count; i++) {
    const obj = instance('skull-popart-headstone', 1.6, 0x888888);
    let x = 0;
    let z = 0;
    let attempts = 0;
    let overlaps;
    do {
      x = (Math.random() * 2 - 1) * (ARENA - 3);
      z = (Math.random() * 2 - 1) * (ARENA - 3);
      overlaps = Math.hypot(x - truck.position.x, z - truck.position.z) < 5 || Math.hypot(x, z) < 3 || headstones.some(h => Math.hypot(x - h.obj.position.x, z - h.obj.position.z) < 2.5);
      attempts++;
    } while (overlaps && attempts < 90);
    obj.position.set(x, 0, z);
    obj.rotation.y = Math.PI / 4 + (Math.random() - 0.5) * 0.4;
    const grime = new THREE.Group();
    const slimeMat = new THREE.MeshStandardMaterial({ color: 0x7de132, emissive: 0x243d09, roughness: .72 });
    const slimePatches = [
      { x: -.15, y: .83, z: .34, s: [.14, .23, .06] },
      { x: .13, y: 1.03, z: .34, s: [.12, .19, .06] },
      { x: .16, y: .61, z: .34, s: [.11, .16, .05] },
      { x: -.2, y: 1.17, z: .27, s: [.1, .13, .06] }
    ];
    for (const patch of slimePatches) {
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), slimeMat);
      blob.position.set(patch.x, patch.y, patch.z);
      blob.scale.set(...patch.s);
      grime.add(blob);
    }
    obj.add(grime);
    scene.add(obj);
    headstones.push({ obj, grime, dirt: 1 });
  }
  player.position.set(truck.position.x + 3, 0, truck.position.z - 3);
  tank = maxTank();
  hp = 100;
  nightPay = 0;
  streak = 0;
  timeLeft = endless ? 120 : 90 + night * 5;
  spawnTimer = 3;
  clawTimer = 6;
  waveNumber = 0;
  wasRefilling = false;
  wasMoving = false;
  biteCooldown = 0;
  state = 'play';
  panel.style.display = 'none';
  say(endless ? `OVERTIME SHIFT ${night - 7}!` : `NIGHT ${night}: SCRUB THOSE STONES!`, 2.5);
}

function spawnZombie() {
  const obj = instance('graveyard-comedy-zombie', 1.7, 0x60c040);
  let a = Math.random() * Math.PI * 2;
  let x = Math.cos(a) * (ARENA + 5);
  let z = Math.sin(a) * (ARENA + 5);
  if (Math.hypot(x - player.position.x, z - player.position.z) < 9) {
    a = Math.atan2(player.position.z, player.position.x) + Math.PI + (Math.random() - 0.5) * .8;
    x = Math.cos(a) * (ARENA + 5);
    z = Math.sin(a) * (ARENA + 5);
  }
  obj.position.set(x, 0, z);
  const zzz = new THREE.Sprite(sleepMaterial);
  zzz.scale.set(1.8, .9, 1);
  zzz.position.set(.3, 2.15, 0);
  zzz.visible = false;
  obj.add(zzz);
  const zombieModel = models['graveyard-comedy-zombie'];
  const mixer = zombieModel?.animations?.length ? new THREE.AnimationMixer(obj.children[0]) : null;
  const walkClip = zombieModel?.animations?.find(clip => /zombie.?walk|walk.?fwd/i.test(clip.name));
  const walkAction = mixer && walkClip ? mixer.clipAction(walkClip) : null;
  walkAction?.play();
  scene.add(obj);
  zombies.push({ obj, zzz, mixer, walkAction, sleep: 0, hp: 1, speed: 1.4 + night * 0.15 + Math.random() * 0.5 });
}

function spawnClaw(x, z) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), new THREE.MeshBasicMaterial({ color: 0xe0203a, transparent: true, opacity: 0.3 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.04, z);
  scene.add(mesh);
  claws.push({ mesh, t: 1.4 });
}

// ---------- Spray ----------
const dropGeo = new THREE.SphereGeometry(0.12, 6, 4);
const dropMat = new THREE.MeshBasicMaterial({ color: 0xffc22b });
function spray(dt, dir) {
  const cost = 18 * dt;
  if (tank < cost) {
    spraySfx.pause();
    if (sprayCooldown <= 0) {
      say('TANK EMPTY! HIT THE JUICE TRUCK', 1.5);
      sprayCooldown = 1.5;
    }
    return;
  }
  tank -= cost;
  if (spraySfx.paused) {
    playSfx(spraySfx);
  }
  const range = 5 + upgrades.pressure;
  const power = (1 + upgrades.pressure * 0.4) * dt;
  for (let i = 0; i < 4; i++) {
    const d = new THREE.Mesh(dropGeo, dropMat);
    d.scale.setScalar(.75 + Math.random() * 1.5);
    d.position.copy(player.position).add(new THREE.Vector3(0, 1.05, 0));
    const spread = (Math.random() - 0.5) * 0.24;
    const v = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread).multiplyScalar(range * (1.4 + Math.random() * .8));
    v.y = 1 + Math.random() * 2;
    scene.add(d);
    drops.push({ mesh: d, v, life: 0.38 + Math.random() * .2 });
  }
  const inCone = pos => {
    const to = pos.clone().sub(player.position).setY(0);
    const dist = to.length();
    return dist < range && to.normalize().dot(dir) > 0.8;
  };
  for (const h of headstones) {
    if (h.dirt > 0 && inCone(h.obj.position)) {
      h.dirt -= power * 0.7;
      if (h.dirt <= 0) {
        h.dirt = 0;
        h.obj.remove(h.grime);
        streak++;
        const pay = 6 + streak;
        nightPay += pay;
        say(`SPARKLING! +$${pay}`, 1);
      }
    }
  }
  for (const z of zombies) {
    if (z.sleep <= 0 && inCone(z.obj.position)) {
      z.hp -= power * 1.6;
      if (z.hp <= 0) {
        z.sleep = 8;
        z.zzz.visible = true;
        z.walkAction?.stop();
        z.obj.rotation.z = Math.PI / 2;
        z.obj.position.y = 0.4;
        nightPay += 2;
        playSfx(snoreSfx);
      }
    }
  }
  // Spraying the demon's eyes interrupts its attacks
  if (demonStun <= 0 && demon.position.distanceTo(player.position) < range + 4 && dir.z < -0.6) {
    demonStun = 6;
    nightPay += 5;
    beep(900, 0.4);
    say('RIGHT IN THE EYES! +$5 TIP', 1.5);
  }
}

// ---------- Panels ----------
function showTitle() {
  renderer.domElement.style.cursor = 'auto';
  hud.style.display = 'none';
  objective.style.display = 'none';
  crosshair.style.display = 'none';
  panel.style.display = 'flex';
  panel.classList.add('title-screen');
  panel.innerHTML = `<div class="title-copy">
    <p>Rent's due. The fridge is empty. The graveyard is hiring. Scrub the stones, put the zombies to bed, and dodge the demon's claws!</p>
    <p><b>WASD</b> move · <b>Mouse</b> aim · <b>Hold click</b> spray · Stand by the <b>juice truck</b> to refill</p>
    <button id="go">CLOCK IN!</button>
  </div>`;
  document.getElementById('go').onclick = () => {
    if (!actx) actx = new AudioContext();
    actx.resume().catch(() => {});
    music.play().catch(() => {});
    startNight();
  };
}

function showPause() {
  if (state !== 'play') return;
  state = 'paused';
  mouseDown = false;
  spraySfx.pause();
  spraySfx.currentTime = 0;
  music.pause();
  renderer.domElement.style.cursor = 'auto';
  hud.style.display = 'none';
  objective.style.display = 'none';
  crosshair.style.display = 'none';
  panel.classList.remove('title-screen');
  panel.style.display = 'flex';
  panel.innerHTML = `<h1>PAUSED</h1><p>Your juice stays juicy. Press <b>Esc</b> or hit resume when you're ready.</p><button id="resume">BACK TO THE SHIFT</button>`;
  document.getElementById('resume').onclick = resumeGame;
}

function resumeGame() {
  if (state !== 'paused') return;
  state = 'play';
  renderer.domElement.style.cursor = 'none';
  music.play().catch(() => {});
  panel.style.display = 'none';
  hud.style.display = 'block';
  objective.style.display = 'block';
  crosshair.style.left = `${(mouseNdc.x + 1) * innerWidth / 2}px`;
  crosshair.style.top = `${(1 - mouseNdc.y) * innerHeight / 2}px`;
  crosshair.style.display = 'block';
}

function endNight(success, reason = 'dawn') {
  if (state !== 'play') return;
  state = 'shop';
  mouseDown = false;
  spraySfx.pause();
  spraySfx.currentTime = 0;
  hud.style.display = 'none';
  objective.style.display = 'none';
  crosshair.style.display = 'none';
  renderer.domElement.style.cursor = 'auto';
  panel.classList.remove('title-screen');
  const endless = night > 7;
  const rent = endless ? 0 : RENT[night - 1];
  cash += nightPay;

  if (!success) {
    const dirtyLeft = headstones.filter(h => h.dirt > 0).length;
    const copy = reason === 'knockout'
      ? `<h1>KO'D BY THE UNDEAD!</h1><p>You banked $${nightPay} in tips, but ${dirtyLeft} ${dirtyLeft === 1 ? 'headstone is' : 'headstones are'} still grimy. Catch your breath and clock back in.</p>`
      : `<h1>DAWN CAME EARLY!</h1><p>You banked $${nightPay} in tips, but ${dirtyLeft} ${dirtyLeft === 1 ? 'headstone is' : 'headstones are'} still dirty. The family can wait one more shift—go get them clean.</p>`;
    renderShop(copy, `RETRY NIGHT ${night}`, false);
    return;
  }

  if (!endless && cash < rent) {
    const needed = rent - cash;
    renderShop(`<h1>RENT IS DUE!</h1><p>Every stone is sparkling, but rent is $${rent}. Your $${nightPay} tips are safe in the bank; you still need $${needed}. One more shift should cover it!</p>`, `RETRY NIGHT ${night}`, false);
    return;
  }

  const completedNight = night;
  if (!endless) cash -= rent;
  night++;
  let copy;
  let nextLabel;
  if (completedNight === 7) {
    copy = `<h1>FAMILY FED!</h1><p>Seven nights. Seven rents. You finally get home with groceries, and the kids cheer before the orange juice even hits the fridge.</p>
      <div class="receipt"><strong>AFTER-SHIFT GROCERY RECEIPT</strong><span>Rice · eggs · milk · 40 oranges</span><span>One birthday cake (manager's discount)</span><strong>RENT: PAID &nbsp; / &nbsp; FAMILY: FED ✓</strong></div><p>Endless Overtime is unlocked. The graveyard, unfortunately, is still hiring.</p>`;
    nextLabel = 'START ENDLESS OVERTIME';
  } else if (endless) {
    copy = `<h1>SHIFT COMPLETE!</h1><p>Overtime shift ${completedNight - 7} cleared. You earned $${nightPay} in tips. The demon has filed a complaint.</p>`;
    nextLabel = `OVERTIME SHIFT ${night - 7}`;
  } else {
    copy = `<h1>DAWN—YOU DID IT!</h1><p>All headstones clean. $${nightPay} earned, $${rent} rent paid. Your family eats tonight. Keep the streak alive for Night ${night}.</p>`;
    nextLabel = `START NIGHT ${night}`;
  }
  renderShop(copy, nextLabel, true);
}

function renderShop(copy, nextLabel, allowUpgrades) {
  const cost = key => 20 + upgrades[key] * 25;
  const options = [
    { key: 'tank', name: 'BIG TANK', detail: '+50 juice capacity each shift' },
    { key: 'pressure', name: 'JUICER PRESSURE', detail: 'Longer reach and faster cleaning' },
    { key: 'boots', name: 'SQUEAKY BOOTS', detail: 'Move faster between graves' }
  ];
  const cards = allowUpgrades ? `<h2>SHIFT-TURN UPGRADE COUNTER</h2><div class="shop-upgrades">${options.map(item => `
    <div class="upgrade-card"><strong>${item.name} ${upgrades[item.key]}/3</strong><small>${item.detail}</small>
      <button data-upgrade="${item.key}" ${upgrades[item.key] >= 3 || cash < cost(item.key) ? 'disabled' : ''}>BUY $${cost(item.key)}</button></div>`).join('')}</div>` : '';
  panel.style.display = 'flex';
  panel.innerHTML = `<div class="shop-copy">${copy}</div><p><b>BANK CASH: $${cash}</b></p>${cards}<button id="next">${nextLabel}</button>`;
  panel.querySelectorAll('[data-upgrade]').forEach(button => {
    button.onclick = () => {
      const key = button.dataset.upgrade;
      const price = cost(key);
      if (upgrades[key] >= 3 || cash < price) return;
      cash -= price;
      upgrades[key]++;
      renderShop(copy, nextLabel, allowUpgrades);
    };
  });
  document.getElementById('next').onclick = startNight;
}

// ---------- Update ----------
const tmp = new THREE.Vector3();
const sleepCanvas = document.createElement('canvas');
sleepCanvas.width = 256;
sleepCanvas.height = 128;
const sleepCtx = sleepCanvas.getContext('2d');
sleepCtx.font = 'bold 82px Bangers, cursive';
sleepCtx.textAlign = 'center';
sleepCtx.textBaseline = 'middle';
sleepCtx.lineJoin = 'round';
sleepCtx.lineWidth = 12;
sleepCtx.strokeStyle = '#180923';
sleepCtx.strokeText('Zzz', 128, 66);
sleepCtx.fillStyle = '#ef5bff';
sleepCtx.shadowColor = '#b31df2';
sleepCtx.shadowBlur = 18;
sleepCtx.fillText('Zzz', 128, 66);
const sleepTexture = new THREE.CanvasTexture(sleepCanvas);
sleepTexture.colorSpace = THREE.SRGBColorSpace;
const sleepMaterial = new THREE.SpriteMaterial({ map: sleepTexture, transparent: true, depthWrite: false });
function update(dt, t) {
  msgTimer -= dt;
  msgEl.style.opacity = msgTimer > 0 ? 1 : 0;
  orange.rotation.y += dt;
  demon.children[0].scale.y = demonStun > 0 ? 0.05 : 0.5 + Math.sin(t * 3) * 0.05;
  demon.children[1].scale.y = demon.children[0].scale.y;
  truckGlow.intensity = 22 + Math.sin(t * 4) * 3;
  refillRing.material.opacity = .48 + (Math.sin(t * 3) + 1) * .13;
  halo.material.opacity = .8 + Math.sin(t * 1.7) * .15;
  moonDisk.position.set(player.position.x, 6.5, player.position.z - 16);
  halo.position.copy(moonDisk.position);
  moonGlow.position.copy(moonDisk.position);
  if (state !== 'play') {
    return;
  }
  timeLeft -= dt;
  sprayCooldown -= dt;
  biteCooldown -= dt;
  demonStun -= dt;

  // Movement in isometric screen space
  const speed = 6 + upgrades.boots;
  const mv = new THREE.Vector3((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), 0, (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0));
  if (mv.lengthSq() > 0) {
    mv.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4).multiplyScalar(speed * dt);
    player.position.add(mv);
    player.position.x = THREE.MathUtils.clamp(player.position.x, -ARENA, ARENA);
    player.position.z = THREE.MathUtils.clamp(player.position.z, -ARENA, ARENA);
  }
  const moving = mv.lengthSq() > 0;
  if (moving !== wasMoving) {
    if (moving) {
      walkAction?.reset().fadeIn(.16).play();
      if (walkAction) idleAction?.fadeOut(.16);
    } else {
      idleAction?.reset().fadeIn(.16).play();
      walkAction?.fadeOut(.16);
    }
    wasMoving = moving;
  }

  raycaster.setFromCamera(mouseNdc, camera);
  raycaster.ray.intersectPlane(aimPlane, aimPoint);
  const dir = aimPoint.clone().sub(player.position).setY(0);
  if (dir.lengthSq() > 0.01) {
    dir.normalize();
    player.rotation.y = Math.atan2(dir.x, dir.z);
  }
  if (mouseDown) {
    spray(dt, dir);
  }
  const refillDistance = Math.hypot(player.position.x - truck.position.x, player.position.z - truck.position.z);
  const inRefillZone = refillDistance < 3.8;
  if (inRefillZone) {
    tank = Math.min(maxTank(), tank + 60 * dt);
  }
  const refilling = inRefillZone && tank < maxTank();
  if (refilling && !wasRefilling) say('JUICE TRUCK PIT STOP!', 1.4);
  wasRefilling = refilling;

  // Drops
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.life -= dt;
    d.v.y -= 15 * dt;
    d.mesh.position.addScaledVector(d.v, dt);
    if (d.life <= 0) {
      scene.remove(d.mesh);
      drops.splice(i, 1);
    }
  }

  // Zombie waves
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    const wave = 1 + Math.floor(night / 2);
    const activeZombies = zombies.filter(z => z.sleep <= 0).length;
    const maxActiveZombies = 5 + Math.min(7, Math.floor(night / 2));
    const waveSize = Math.max(0, Math.min(wave, maxActiveZombies - activeZombies));
    for (let i = 0; i < waveSize; i++) {
      spawnZombie();
    }
    spawnTimer = Math.max(3, 9 - night * 0.6);
    if (waveSize > 0) {
      waveNumber++;
      say(`WAVE ${waveNumber}! ${waveSize} GROANERS INBOUND`, 1.8);
      beep(120, 0.5);
    }
  }
  for (const z of zombies) {
    if (z.sleep > 0) {
      z.sleep -= dt;
      if (z.sleep <= 0) {
        z.hp = 1;
        z.zzz.visible = false;
        z.obj.rotation.z = 0;
        z.obj.position.y = 0;
        z.walkAction?.play();
      }
      continue;
    }
    tmp.copy(player.position).sub(z.obj.position).setY(0);
    const dist = tmp.length();
    z.obj.rotation.y = Math.atan2(tmp.x, tmp.z);
    z.obj.position.addScaledVector(tmp.normalize(), z.speed * dt);
    z.obj.position.y = Math.abs(Math.sin(t * 8 + z.speed)) * 0.15;
    z.mixer?.update(dt);
    if (dist < 1) {
      hp -= 25 * dt;
      streak = 0;
      if (biteCooldown <= 0) {
        say('ZOMBIE HUG! THAT IS NOT OSHA APPROVED!', 1.1);
        beep(150, .16);
        biteCooldown = 1.25;
      }
    }
  }

  // Demon claw strikes
  clawTimer -= dt;
  if (clawTimer <= 0 && demonStun <= 0) {
    spawnClaw(player.position.x, player.position.z);
    if (night > 7 || night >= 5) {
      spawnClaw(player.position.x + (Math.random() - 0.5) * 8, player.position.z + (Math.random() - 0.5) * 8);
    }
    clawTimer = Math.max(2.5, 7 - night * 0.5);
    beep(300, 0.3);
  }
  for (let i = claws.length - 1; i >= 0; i--) {
    const c = claws[i];
    c.t -= dt;
    c.mesh.material.opacity = 0.3 + (1.4 - c.t) * 0.4;
    if (c.t <= 0) {
      if (player.position.distanceTo(c.mesh.position) < 2.2) {
        hp -= 30;
        streak = 0;
        say('CLAWED! OUCH!', 1);
        beep(80, 0.5);
      }
      scene.remove(c.mesh);
      claws.splice(i, 1);
    }
  }

  const dirtyLeft = headstones.filter(h => h.dirt > 0).length;
  for (const h of headstones) {
    if (h.dirt > 0) h.grime.scale.setScalar(0.4 + h.dirt * 0.6);
  }
  if (dirtyLeft === 0) {
    const speedBonus = Math.floor(Math.max(0, timeLeft) / 2);
    nightPay += speedBonus;
    say(`ALL CLEAN! +$${speedBonus} SPEED TIP!`, 2);
    endNight(true);
    return;
  }
  if (hp <= 0) {
    endNight(false, 'knockout');
    return;
  }
  if (timeLeft <= 0) {
    endNight(false, 'dawn');
    return;
  }

  const rent = night > 7 ? 0 : RENT[night - 1];
  const cleanCount = headstones.length - dirtyLeft;
  const nearestDirty = headstones.reduce((nearest, h) => h.dirt > 0 ? Math.min(nearest, player.position.distanceTo(h.obj.position)) : nearest, Infinity);
  const juicePercent = Math.round((tank / maxTank()) * 100);
  const healthPercent = Math.round(THREE.MathUtils.clamp(hp, 0, 100));
  hud.classList.toggle('critical', hp < 30);
  const objectiveLabel = night > 7 ? `OVERTIME ${night - 7}` : `NIGHT ${night} OF 7`;
  hud.innerHTML = `<div class="hud-title">${objectiveLabel} <span style="float:right">${Math.max(0, Math.ceil(timeLeft))}s</span></div>
    <div class="hud-row"><span>SHIFT TIPS</span><b>$${nightPay}</b></div>
    <div class="hud-row"><span>BANK / RENT</span><b>$${cash} / $${rent}</b></div>
    <div class="hud-row"><span>WAVE / STREAK</span><b>${waveNumber} / x${streak}</b></div>
    <div class="meter-label"><span>ORANGE JUICE</span><span>${juicePercent}%</span></div>
    <div class="meter"><i id="juice-fill" style="width:${juicePercent}%"></i></div>
    <div class="meter-label"><span>HEALTH</span><span>${healthPercent}%</span></div>
    <div class="meter"><i id="health-fill" style="width:${healthPercent}%"></i></div>
    <div class="hud-tip">${refilling ? 'REFILLING — KEEP CLOSE TO THE TRUCK' : 'WASD MOVE · HOLD CLICK SPRAY · ESC PAUSE'}</div>`;
  const progress = headstones.length ? Math.round((cleanCount / headstones.length) * 100) : 100;
  objective.innerHTML = `<strong>TONIGHT'S JOB</strong><div>Clean headstones: <b>${cleanCount}/${headstones.length}</b></div>
    <div class="objective-progress"><i style="width:${progress}%"></i></div>
    <div>${dirtyLeft ? `${dirtyLeft} ${dirtyLeft === 1 ? 'stone' : 'stones'} still need a scrub` : 'All stones sparkle!'}</div>
    <div class="objective-tip">${dirtyLeft ? `Closest dirty stone: ${nearestDirty.toFixed(1)}m` : 'Objective complete — speed tip earned!'}</div>`;
}

// ---------- Boot ----------
await Promise.all(['sprayer-heroine-toon', 'graveyard-comedy-zombie', 'skull-popart-headstone'].map(loadModel));
player = instance('sprayer-heroine-toon', 1.6, 0xff8a00);
scene.add(player);
if (models['sprayer-heroine-toon'] && models['sprayer-heroine-toon'].animations.length) {
  mixer = new THREE.AnimationMixer(player.children[0]);
  const clips = models['sprayer-heroine-toon'].animations;
  const walkClip = clips.find(a => /walk|run/i.test(a.name));
  const idleClip = clips.find(a => /idle/i.test(a.name));
  if (idleClip) {
    idleAction = mixer.clipAction(idleClip);
    idleAction.play();
  }
  if (walkClip) walkAction = mixer.clipAction(walkClip);
}
demon = buildDemon();
showTitle();

const timer = new THREE.Timer();
renderer.setAnimationLoop(time => {
  timer.update(time);
  const dt = Math.min(0.05, timer.getDelta());
  const t = time / 1000;
  update(dt, t);
  if (mixer && (state === 'title' || state === 'play')) {
    mixer.update(dt);
  }
  camera.position.copy(player.position).add(camOffset);
  camera.lookAt(player.position);
  heroLight.position.copy(player.position).add(new THREE.Vector3(0, 3, 0));
  moon.target.position.copy(player.position);
  moon.position.copy(player.position).add(new THREE.Vector3(10, 20, 5));
  renderer.render(scene, camera);
});
