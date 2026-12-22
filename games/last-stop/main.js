import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { PLACES, RECRUITS } from './places.js';

const SAVE_KEY = 'the-last-road-save-v2';
const SIGNATURE_SKILLS = {
  volley: { name: 'Pinning Volley', icon: '➶', detail: 'Bonus damage · weaken next hit · +1 Focus · once per battle' },
  bulwark: { name: 'Bulwark', icon: '🛡', detail: 'Reduce the next hit by 80% · once per battle' },
  starfall: { name: 'Starfall', icon: '☄', detail: '1.65× party damage · costs 2 Focus · once per battle', focusCost: 2 },
};
const SPACING = 6;
const GROUND_Y = 0.29;
const container = document.getElementById('game-container');
const lowPowerDevice = window.matchMedia('(max-width: 760px)').matches || (navigator.hardwareConcurrency || 8) <= 4;
const pixelRatioForWidth = width => Math.min(window.devicePixelRatio || 1, width < 760 || lowPowerDevice ? 1.15 : 1.5);
const renderer = new THREE.WebGLRenderer({ antialias: !lowPowerDevice, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(pixelRatioForWidth(window.innerWidth));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = !lowPowerDevice;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x35334d);
scene.fog = new THREE.Fog(0x36334c, 46, 112);
const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
const camOffset = new THREE.Vector3(13, 14, 13);
const VIEW = 15.5;
function resize() {
  const w = Math.max(1, Math.floor(window.visualViewport?.width || window.innerWidth));
  const h = Math.max(1, Math.floor(window.visualViewport?.height || window.innerHeight));
  const aspect = w / h;
  const height = aspect < 0.8 ? 16.5 : (h < 560 ? 12.8 : 14.8);
  camera.left = -height * aspect / 2;
  camera.right = height * aspect / 2;
  camera.top = height / 2;
  camera.bottom = -height / 2;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(pixelRatioForWidth(w));
  renderer.setSize(w, h);
}
resize();
window.addEventListener('resize', resize);
window.visualViewport?.addEventListener('resize', resize);

scene.add(new THREE.HemisphereLight(0xffedcf, 0x343a52, 1.2));
const sun = new THREE.DirectionalLight(0xffd6a0, 2.45);
sun.position.set(12, 22, 8);
sun.castShadow = renderer.shadowMap.enabled;
sun.shadow.mapSize.set(lowPowerDevice ? 256 : 1024, lowPowerDevice ? 256 : 1024);
sun.shadow.autoUpdate = false;
sun.shadow.needsUpdate = true;
sun.shadow.camera.left = -20;
sun.shadow.camera.right = 20;
sun.shadow.camera.top = 20;
sun.shadow.camera.bottom = -20;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 70;
sun.shadow.bias = -0.00045;
sun.shadow.normalBias = 0.025;
sun.shadow.radius = 3;
sun.shadow.camera.updateProjectionMatrix();
scene.add(sun, sun.target);
const rimLight = new THREE.DirectionalLight(0x9fb8ff, 0.72);
rimLight.position.set(-10, 12, -8);
scene.add(rimLight);
const fill = new THREE.PointLight(0x899cff, 0.7, 32);
fill.position.set(-9, 8, -10);
scene.add(fill);

// Region terrain is segmented, but every biome uses one fixed square tile size in world units.
const GROUND_WORLD_WIDTH = 24;
const GROUND_TILE_WORLD_SIZE = 4;
const textureLoader = new THREE.TextureLoader();
const REGION_VISUALS = {
  'THE GREENMARCH': { key: 'greenmarch', sky: 'assets/twilight-road-sky.webp', ground: 'assets/grass-path.webp', road: 0xc7a97f, edge: 0x9c835f, fog: 0x36334c, sun: 0xffd6a0 },
  'THE OLD KINGDOM': { key: 'oldKingdom', sky: 'assets/old-kingdom-sky.webp', ground: 'assets/old-kingdom-ground.webp', road: 0x8b897d, edge: 0x5d6370, fog: 0x343448, sun: 0xc0c6df },
  'THE ASHEN MARCH': { key: 'ashenMarch', sky: 'assets/ashen-march-sky.webp', ground: 'assets/ashen-march-ground.webp', road: 0x513c3d, edge: 0x362a32, fog: 0x382630, sun: 0xffa06f },
  'THE DRAGON’S CROWN': { key: 'dragonsCrown', sky: 'assets/dragons-crown-sky.webp', ground: 'assets/dragons-crown-ground.webp', road: 0x392330, edge: 0x211721, fog: 0x321b2b, sun: 0xff826b },
};
function loadTile(path, repeatX, repeatY) {
  const placeholder = document.createElement('canvas');
  placeholder.width = placeholder.height = 2;
  const context = placeholder.getContext('2d');
  context.fillStyle = '#30392f';
  context.fillRect(0, 0, 2, 2);
  const texture = new THREE.Texture();
  texture.image = placeholder;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.min(lowPowerDevice ? 2 : 4, renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  textureLoader.load(path, loaded => {
    texture.image = loaded.image;
    texture.needsUpdate = true;
    loaded.dispose();
  });
  return texture;
}
const totalLength = (PLACES.length - 1) * SPACING + 13;
const terrainTextures = Object.fromEntries(Object.entries(REGION_VISUALS).map(([region, visual]) => [
  region, loadTile(visual.ground, GROUND_WORLD_WIDTH / GROUND_TILE_WORLD_SIZE, totalLength / GROUND_TILE_WORLD_SIZE),
]));
let activeSky = null;
let requestedSkyRegion = null;
function applyRegionEnvironment(region) {
  const visual = REGION_VISUALS[region];
  if (!visual) return;
  scene.fog.color.setHex(visual.fog);
  scene.fog.near = 46;
  scene.fog.far = 112;
  sun.color.setHex(visual.sun);
  const dustColor = visual.key === 'oldKingdom' ? 0xaabaff : visual.key === 'ashenMarch' ? 0xff8b55 : visual.key === 'dragonsCrown' ? 0xff6a55 : 0xffe0a2;
  if (typeof sparkles !== 'undefined') sparkles.material.color.setHex(dustColor);
  if (requestedSkyRegion === region) return;
  requestedSkyRegion = region;
  scene.background = new THREE.Color(visual.fog);
  textureLoader.load(visual.sky, texture => {
    if (requestedSkyRegion !== region) {
      texture.dispose();
      return;
    }
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.mapping = THREE.EquirectangularReflectionMapping;
    if (activeSky && activeSky !== texture) activeSky.dispose();
    activeSky = texture;
    scene.background = texture;
  });
}
function addRegionalGround() {
  let first = 0;
  while (first < PLACES.length) {
    const region = PLACES[first].region;
    let last = first;
    while (last + 1 < PLACES.length && PLACES[last + 1].region === region) last++;
    const startZ = first === 0 ? SPACING + 1 : -(first - 0.5) * SPACING;
    const endZ = last === PLACES.length - 1 ? -(last * SPACING + SPACING + 1) : -(last + 0.5) * SPACING;
    const length = startZ - endZ;
    const centerZ = (startZ + endZ) / 2;
    const visual = REGION_VISUALS[region];
    const tile = terrainTextures[region];
    tile.repeat.set(GROUND_WORLD_WIDTH / GROUND_TILE_WORLD_SIZE, length / GROUND_TILE_WORLD_SIZE);
    const field = new THREE.Mesh(new THREE.BoxGeometry(GROUND_WORLD_WIDTH, 0.8, length), new THREE.MeshStandardMaterial({ map: tile, roughness: 1 }));
    field.position.set(0, -0.44, centerZ);
    field.receiveShadow = true;
    scene.add(field);
    const road = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.14, length), new THREE.MeshStandardMaterial({ color: visual.road, roughness: 0.94 }));
    road.position.set(0, 0.02, centerZ);
    road.receiveShadow = true;
    scene.add(road);
    const edgeMaterial = new THREE.MeshStandardMaterial({ color: visual.edge, roughness: 1 });
    for (const side of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, length), edgeMaterial);
      edge.position.set(side * 1.82, 0.035, centerZ);
      scene.add(edge);
    }
    first = last + 1;
  }
}
function addBiomeTransitionRoads() {
  let first = 0;
  while (first < PLACES.length) {
    const region = PLACES[first].region;
    let last = first;
    while (last + 1 < PLACES.length && PLACES[last + 1].region === region) last++;
    if (last + 1 < PLACES.length) {
      const nextRegion = PLACES[last + 1].region;
      const boundaryZ = -(last + 0.5) * SPACING;
      const geometry = new THREE.PlaneGeometry(3.5, 8, 1, 48);
      geometry.rotateX(-Math.PI / 2);
      const positions = geometry.attributes.position;
      const colors = [];
      const from = new THREE.Color(REGION_VISUALS[region].road);
      const to = new THREE.Color(REGION_VISUALS[nextRegion].road);
      for (let i = 0; i < positions.count; i++) {
        const blend = THREE.MathUtils.clamp((4 - positions.getZ(i)) / 8, 0, 1);
        const color = from.clone().lerp(to, blend);
        colors.push(color.r, color.g, color.b);
      }
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      const transitionRoad = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 }));
      transitionRoad.position.set(0, 0.092, boundaryZ);
      transitionRoad.receiveShadow = true;
      scene.add(transitionRoad);
    }
    first = last + 1;
  }
}
async function addBiomeTransitionGround() {
  let first = 0;
  while (first < PLACES.length) {
    const region = PLACES[first].region;
    let last = first;
    while (last + 1 < PLACES.length && PLACES[last + 1].region === region) last++;
    if (last + 1 < PLACES.length) {
      const nextRegion = PLACES[last + 1].region;
      const boundaryZ = -(last + 0.5) * SPACING;
      try {
        const [fromTexture, toTexture] = await Promise.all([
          textureLoader.loadAsync(REGION_VISUALS[region].ground),
          textureLoader.loadAsync(REGION_VISUALS[nextRegion].ground),
        ]);
        const tileSize = lowPowerDevice ? 256 : 384;
        const width = tileSize * 6;
        const height = tileSize * 2;
        const makeTiledLayer = image => {
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext('2d');
          for (let y = 0; y < 2; y++) for (let x = 0; x < 6; x++) {
            context.drawImage(image, x * tileSize, y * tileSize, tileSize, tileSize);
          }
          return canvas;
        };
        const baseCanvas = makeTiledLayer(fromTexture.image);
        const blendCanvas = makeTiledLayer(toTexture.image);
        fromTexture.dispose();
        toTexture.dispose();
        const blendContext = blendCanvas.getContext('2d');
        blendContext.globalCompositeOperation = 'destination-in';
        const fade = blendContext.createLinearGradient(0, 0, 0, height);
        fade.addColorStop(0, 'rgba(255,255,255,1)');
        fade.addColorStop(1, 'rgba(255,255,255,0)');
        blendContext.fillStyle = fade;
        blendContext.fillRect(0, 0, width, height);
        const context = baseCanvas.getContext('2d');
        context.drawImage(blendCanvas, 0, 0);
        const texture = new THREE.CanvasTexture(baseCanvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.anisotropy = Math.min(lowPowerDevice ? 2 : 4, renderer.capabilities.getMaxAnisotropy());
        const transition = new THREE.Mesh(
          new THREE.PlaneGeometry(GROUND_WORLD_WIDTH, 8),
          new THREE.MeshStandardMaterial({ map: texture, roughness: 1 }),
        );
        transition.rotation.x = -Math.PI / 2;
        transition.position.set(0, -0.034, boundaryZ);
        transition.receiveShadow = true;
        scene.add(transition);
      } catch (error) {
        console.warn('Biome transition texture could not be created.', error);
      }
    }
    first = last + 1;
  }
}
addRegionalGround();
addBiomeTransitionRoads();
addBiomeTransitionGround();

const mats = {
  bark: new THREE.MeshStandardMaterial({ color: 0x65462f, roughness: 1 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x356746, roughness: 1 }),
  leafLight: new THREE.MeshStandardMaterial({ color: 0x78915b, roughness: 1 }),
  oldLeaf: new THREE.MeshStandardMaterial({ color: 0x778c91, roughness: 1 }),
  deadWood: new THREE.MeshStandardMaterial({ color: 0x493a3c, roughness: 1 }),
  stone: new THREE.MeshStandardMaterial({ color: 0xb5a17e, roughness: 0.95 }),
  darkStone: new THREE.MeshStandardMaterial({ color: 0x595365, roughness: 1 }),
  basalt: new THREE.MeshStandardMaterial({ color: 0x34272d, roughness: 0.92 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xe2bb6b, metalness: 0.35, roughness: 0.55 }),
  plank: new THREE.MeshStandardMaterial({ color: 0x87603f, roughness: 0.95 }),
  cloth: new THREE.MeshStandardMaterial({ color: 0x9c5360, roughness: 0.95 }),
  water: new THREE.MeshStandardMaterial({ color: 0x358b9d, emissive: 0x123e5b, emissiveIntensity: 0.65, roughness: 0.24, metalness: 0.12 }),
  moonWater: new THREE.MeshStandardMaterial({ color: 0x87c9df, emissive: 0x3a92d8, emissiveIntensity: 1.2, roughness: 0.18, metalness: 0.18 }),
  flower: new THREE.MeshStandardMaterial({ color: 0xf5ce74, emissive: 0x754211, emissiveIntensity: 0.25 }),
  berry: new THREE.MeshStandardMaterial({ color: 0xc95347, roughness: 0.55 }),
  ember: new THREE.MeshStandardMaterial({ color: 0xff9b4c, emissive: 0xe84819, emissiveIntensity: 1.5 }),
  flame: new THREE.MeshStandardMaterial({ color: 0xffc76b, emissive: 0xf28b26, emissiveIntensity: 1.2, roughness: 0.45 }),
  crystal: new THREE.MeshStandardMaterial({ color: 0xd94e45, emissive: 0x9a2019, emissiveIntensity: 1.1, metalness: 0.12, roughness: 0.35 }),
  hut: new THREE.MeshStandardMaterial({ color: 0xc89d69, roughness: 1 }),
  roof: new THREE.MeshStandardMaterial({ color: 0x70485a, roughness: 0.92 }),
};
const platformMats = {
  'THE GREENMARCH': new THREE.MeshStandardMaterial({ color: 0xd4bd91, roughness: 0.86 }),
  'THE OLD KINGDOM': new THREE.MeshStandardMaterial({ color: 0xa8a8a4, roughness: 0.92 }),
  'THE ASHEN MARCH': new THREE.MeshStandardMaterial({ color: 0x514044, roughness: 0.95 }),
  'THE DRAGON’S CROWN': new THREE.MeshStandardMaterial({ color: 0x392b38, roughness: 0.86 }),
};
const platformGeo = new THREE.CylinderGeometry(2.3, 2.55, 0.26, 10);
const ringGeo = new THREE.TorusGeometry(2.05, 0.055, 8, 48);
const markerMat = new THREE.MeshStandardMaterial({ color: 0x796e69, emissive: 0x201b18, roughness: 0.48 });
const activeMat = new THREE.MeshStandardMaterial({ color: 0xffd381, emissive: 0xc87820, emissiveIntensity: 0.85, roughness: 0.3 });
const doneMat = new THREE.MeshStandardMaterial({ color: 0x85d89e, emissive: 0x367844, emissiveIntensity: 0.4, roughness: 0.4 });
const nodes = [];
const sceneryGeometries = {
  trunk: new THREE.CylinderGeometry(0.13, 0.19, 1.05, 6),
  branch: new THREE.CylinderGeometry(0.045, 0.1, 0.72, 5),
  dragonShard: new THREE.ConeGeometry(0.22, 0.95, 5),
  greenCrown: [0, 1, 2].map(i => new THREE.ConeGeometry(0.72 - i * 0.1, 1.15 - i * 0.12, 7)),
  oldCrown: [0, 1, 2].map(i => new THREE.IcosahedronGeometry(0.58 - i * 0.06, 0)),
  rock: new THREE.DodecahedronGeometry(1, 0),
  spire: new THREE.ConeGeometry(0.48, 2.1, 5),
};
const sceneryBatches = new Map();
const instanceTransform = new THREE.Object3D();
function addSceneryInstance(geometry, material, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const key = `${geometry.uuid}:${material.uuid}`;
  let batch = sceneryBatches.get(key);
  if (!batch) {
    batch = { geometry, material, transforms: [] };
    sceneryBatches.set(key, batch);
  }
  batch.transforms.push({ x, y, z, sx, sy, sz, rx, ry, rz });
}
function flushSceneryBatches() {
  for (const { geometry, material, transforms } of sceneryBatches.values()) {
    if (!transforms.length) continue;
    const instances = new THREE.InstancedMesh(geometry, material, transforms.length);
    instances.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    instances.castShadow = renderer.shadowMap.enabled;
    instances.receiveShadow = false;
    transforms.forEach((transform, index) => {
      instanceTransform.position.set(transform.x, transform.y, transform.z);
      instanceTransform.rotation.set(transform.rx, transform.ry, transform.rz);
      instanceTransform.scale.set(transform.sx, transform.sy, transform.sz);
      instanceTransform.updateMatrix();
      instances.setMatrixAt(index, instanceTransform.matrix);
    });
    instances.instanceMatrix.needsUpdate = true;
    instances.computeBoundingSphere();
    scene.add(instances);
  }
  sceneryBatches.clear();
}
function addTree(x, z, scale = 1, light = false, region = 'THE GREENMARCH') {
  const leafless = region.includes('ASHEN') || region.includes('DRAGON');
  const trunkMaterial = leafless ? mats.deadWood : mats.bark;
  addSceneryInstance(sceneryGeometries.trunk, trunkMaterial, x, 0.52 * scale, z, scale, scale, scale);
  if (leafless) {
    for (let i = 0; i < 3; i++) {
      addSceneryInstance(sceneryGeometries.branch, trunkMaterial, x + (i % 2 ? 1 : -1) * 0.28 * scale, (0.8 + i * 0.34) * scale, z, scale, scale, scale, 0, 0, (i % 2 ? -1 : 1) * 0.62);
    }
    if (region.includes('DRAGON')) addSceneryInstance(sceneryGeometries.dragonShard, mats.crystal, x + 0.16 * scale, 1.3 * scale, z, scale, scale, scale);
    return;
  }
  const foliage = region.includes('OLD') ? mats.oldLeaf : (light ? mats.leafLight : mats.leaf);
  const crowns = region.includes('OLD') ? sceneryGeometries.oldCrown : sceneryGeometries.greenCrown;
  for (let i = 0; i < 3; i++) {
    addSceneryInstance(crowns[i], foliage, x, (1.05 + i * 0.52) * scale, z, scale, scale, scale);
  }
}
function addRock(x, z, scale, material = mats.stone, spire = false) {
  addSceneryInstance(
    spire ? sceneryGeometries.spire : sceneryGeometries.rock,
    material,
    x,
    spire ? scale * 0.92 : scale * 0.62,
    z,
    scale,
    spire ? scale : scale * 0.72,
    scale,
    scale * 0.21,
    scale * 0.7,
    scale * 0.17,
  );
}
const lanternLights = [];
function addLantern(x, z, hot = false) {
  const flameMat = hot ? mats.ember : mats.flame;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.85, 6), mats.bark);
  base.position.set(x, 0.42, z);
  base.castShadow = true;
  const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), flameMat);
  flame.position.set(x, 0.98, z);
  const light = new THREE.PointLight(hot ? 0xff653d : 0xffaa57, hot ? 1.6 : 1.3, 5);
  light.position.set(x, 1.1, z);
  lanternLights.push({ light, phase: x * 1.7 + z * 0.23, base: hot ? 1.6 : 1.3, z });
  scene.add(base, flame, light);
}
function addProps(group, items) {
  for (const [geometry, material, position, rotation] of items) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    if (rotation) mesh.rotation.set(...rotation);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
function addLandmark(kind, z, seed) {
  const side = seed % 2 ? -1 : 1;
  const centerPiece = ['millFord', 'stonebridge'].includes(kind);
  const group = new THREE.Group();
  const add = (geo, mat, pos, rot) => addProps(group, [[geo, mat, pos, rot]]);
  if (kind === 'village') {
    add(new THREE.BoxGeometry(1.8, 1.35, 1.55), mats.hut, [0, 0.72, 0]);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.43, 1.08, 4), mats.roof);
    roof.position.set(0, 1.92, 0); roof.rotation.y = Math.PI / 4; roof.castShadow = true; group.add(roof);
    add(new THREE.BoxGeometry(0.55, 0.92, 0.12), mats.darkStone, [0, 0.48, 0.79]);
    add(new THREE.BoxGeometry(0.24, 0.3, 0.08), mats.gold, [-0.55, 0.85, 0.8]);
    add(new THREE.CylinderGeometry(0.14, 0.17, 0.42, 8), mats.plank, [1.25, 0.21, 0.52]);
    for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.12, 0.48, 0.12), mats.plank, [-1.28 + i * 0.28, 0.25, -1.15]);
  } else if (kind === 'millFord' || kind === 'stonebridge') {
    const stoneBridge = kind === 'stonebridge';
    add(new THREE.BoxGeometry(7, 0.035, 1.8), mats.water, [-5.3, -0.005, 0]);
    add(new THREE.BoxGeometry(7, 0.035, 1.8), mats.water, [5.3, -0.005, 0]);
    add(new THREE.BoxGeometry(3.8, 0.17, 2.3), stoneBridge ? mats.stone : mats.plank, [0, 0.18, 0]);
    for (let i = 0; i < 7; i++) {
      add(new THREE.BoxGeometry(3.7, 0.055, 0.2), stoneBridge ? mats.darkStone : mats.bark, [0, 0.29, -0.86 + i * 0.28]);
    }
    for (const x of [-1.68, 1.68]) {
      add(new THREE.BoxGeometry(0.16, 0.82, 0.16), stoneBridge ? mats.stone : mats.bark, [x, 0.56, -0.92]);
      add(new THREE.BoxGeometry(0.16, 0.82, 0.16), stoneBridge ? mats.stone : mats.bark, [x, 0.56, 0.92]);
      add(new THREE.BoxGeometry(0.14, 0.14, 2.05), stoneBridge ? mats.stone : mats.plank, [x, 0.9, 0]);
    }
    if (stoneBridge) {
      add(new THREE.BoxGeometry(0.55, 1.25, 0.68), mats.darkStone, [-2.3, 0.62, 0]);
      add(new THREE.BoxGeometry(0.55, 1.25, 0.68), mats.stone, [2.3, 0.62, 0]);
    }
  } else if (kind === 'orchard') {
    for (let i = 0; i < 3; i++) {
      const x = i * 0.7 - 0.7;
      add(new THREE.CylinderGeometry(0.12, 0.18, 1.35, 6), mats.bark, [x, 0.68, 0]);
      add(new THREE.IcosahedronGeometry(0.68, 1), i === 1 ? mats.leafLight : mats.leaf, [x, 1.48, 0]);
      for (let f = 0; f < 3; f++) add(new THREE.SphereGeometry(0.11, 8, 6), mats.berry, [x + (f - 1) * 0.25, 1.32 + (f % 2) * 0.31, 0.42]);
    }
  } else if (kind === 'rootsTemple') {
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.92;
      add(new THREE.CylinderGeometry(0.16, 0.23, 2.25 - Math.abs(i - 1) * 0.48, 7), mats.stone, [x, 1.05, 0]);
      add(new THREE.IcosahedronGeometry(0.34, 0), mats.leaf, [x, 2.08, 0]);
    }
    add(new THREE.TorusGeometry(0.72, 0.1, 7, 22), mats.gold, [0, 1.85, 0], [Math.PI / 2, 0, 0]);
    add(new THREE.CylinderGeometry(0.75, 0.9, 0.22, 9), mats.darkStone, [0, 0.12, 0]);
    const glow = new THREE.PointLight(0xb6e6a5, 1.2, 6); glow.position.set(0, 1.3, 0); group.add(glow);
  } else if (kind === 'thorns') {
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.57;
      add(new THREE.IcosahedronGeometry(0.58, 0), mats.deadWood, [x, 0.36, 0]);
      for (let j = 0; j < 3; j++) add(new THREE.ConeGeometry(0.12, 0.62, 5), mats.crystal, [x + (j - 1) * 0.2, 0.72 + (j % 2) * 0.12, 0.12], [0, 0, (j - 1) * 0.36]);
    }
  } else if (kind === 'wagon') {
    add(new THREE.BoxGeometry(2.1, 0.7, 1.35), mats.plank, [0, 0.82, 0]);
    add(new THREE.BoxGeometry(2.35, 0.12, 1.58), mats.gold, [0, 1.22, 0]);
    for (const x of [-0.82, 0.82]) add(new THREE.TorusGeometry(0.42, 0.09, 8, 18), mats.bark, [x, 0.46, 0.52], [0, Math.PI / 2, 0]);
    add(new THREE.BoxGeometry(2.1, 0.12, 1.5), mats.cloth, [0, 1.84, 0]);
    add(new THREE.ConeGeometry(1.45, 0.72, 4), mats.cloth, [0, 2.2, 0]);
    add(new THREE.BoxGeometry(0.16, 0.88, 0.16), mats.bark, [0, 1.72, -0.64]);
  } else if (kind === 'foxfireCamp' || kind === 'lastHearth') {
    const logMat = kind === 'lastHearth' ? mats.darkStone : mats.bark;
    for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.09, 0.12, 1.05, 6), logMat, [0, 0.13 + i * 0.02, 0], [0, 0, i * Math.PI / 3]);
    add(new THREE.OctahedronGeometry(0.34, 0), mats.ember, [0, 0.56, 0]);
    const fireLight = new THREE.PointLight(kind === 'lastHearth' ? 0xff663f : 0xffa24c, 2.2, 7); fireLight.position.set(0, 1, 0); group.add(fireLight);
    const tent = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.55, 3), kind === 'lastHearth' ? mats.roof : mats.cloth);
    tent.position.set(1.55, 0.78, 0.72); tent.rotation.z = -0.12; tent.castShadow = true; group.add(tent);
    add(new THREE.BoxGeometry(0.45, 0.12, 0.65), mats.gold, [-1.18, 0.12, 0.6]);
  } else if (kind === 'hollowRuins') {
    add(new THREE.BoxGeometry(0.38, 2.25, 0.48), mats.darkStone, [-0.92, 1.08, 0]);
    add(new THREE.BoxGeometry(0.4, 1.35, 0.48), mats.stone, [0.93, 0.64, 0]);
    add(new THREE.BoxGeometry(2.5, 0.38, 0.5), mats.darkStone, [0, 2.08, 0]);
    add(new THREE.BoxGeometry(1.1, 0.3, 0.4), mats.stone, [1.28, 1.84, 0.05], [0, 0, 0.26]);
    for (let i = 0; i < 5; i++) add(new THREE.DodecahedronGeometry(0.26 + (i % 2) * 0.12, 0), mats.darkStone, [-1.1 + i * 0.55, 0.24, 0.72]);
    const wisp = new THREE.PointLight(0x8c9cff, 1.1, 5); wisp.position.set(0, 1, 0.5); group.add(wisp);
  } else if (kind === 'moonwell') {
    add(new THREE.CylinderGeometry(1.05, 1.18, 0.26, 10), mats.stone, [0, 0.18, 0]);
    add(new THREE.CylinderGeometry(0.76, 0.82, 0.08, 10), mats.moonWater, [0, 0.34, 0]);
    add(new THREE.TorusGeometry(0.9, 0.075, 8, 28), mats.gold, [0, 0.42, 0], [Math.PI / 2, 0, 0]);
    add(new THREE.TorusGeometry(0.68, 0.06, 8, 24), mats.moonWater, [0, 1.08, 0], [0.3, 0, 0.2]);
    const moonLight = new THREE.PointLight(0x72caff, 1.6, 7); moonLight.position.set(0, 1.1, 0); group.add(moonLight);
  } else if (kind === 'ashRidge') {
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.65;
      add(new THREE.DodecahedronGeometry(0.58 + (i % 2) * 0.2, 0), mats.basalt, [x, 0.34, 0]);
      if (i % 2 === 0) add(new THREE.ConeGeometry(0.2, 1.25, 5), mats.crystal, [x + 0.18, 0.8, 0.18]);
    }
    add(new THREE.BoxGeometry(0.22, 0.06, 2.5), mats.ember, [0, 0.14, 0.4], [0, 0, 0.08]);
  } else if (kind === 'ashMarket') {
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 1.12;
      add(new THREE.BoxGeometry(0.12, 1.25, 0.12), mats.bark, [x - 0.45, 0.62, 0]);
      add(new THREE.BoxGeometry(0.12, 1.25, 0.12), mats.bark, [x + 0.45, 0.62, 0]);
      add(new THREE.BoxGeometry(1.15, 0.14, 1.08), i === 1 ? mats.cloth : mats.roof, [x, 1.32, 0]);
      add(new THREE.ConeGeometry(0.83, 0.62, 4), i === 1 ? mats.ember : mats.cloth, [x, 1.7, 0]);
      add(new THREE.BoxGeometry(0.82, 0.45, 0.12), mats.gold, [x, 0.42, 0.54]);
    }
  } else if (kind === 'watcherGate') {
    for (const x of [-1.35, 1.35]) {
      add(new THREE.BoxGeometry(0.56, 3.15, 0.72), mats.darkStone, [x, 1.55, 0]);
      add(new THREE.ConeGeometry(0.5, 0.82, 5), mats.crystal, [x, 3.48, 0]);
    }
    add(new THREE.BoxGeometry(3.15, 0.55, 0.8), mats.darkStone, [0, 3.12, 0]);
    add(new THREE.BoxGeometry(0.22, 2.15, 0.2), mats.ember, [0, 1.05, 0.28]);
    const gateLight = new THREE.PointLight(0xff542f, 1.7, 8); gateLight.position.set(0, 2, 0.5); group.add(gateLight);
  } else if (kind === 'dragonLair') {
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.48;
      add(new THREE.ConeGeometry(0.34 + (i % 2) * 0.12, 2.2 + (i % 3) * 0.5, 5), mats.basalt, [x, 1.15, i % 2 ? 0.5 : -0.25], [0, 0, (i - 3) * 0.075]);
    }
    add(new THREE.CylinderGeometry(0.95, 1.15, 0.32, 8), mats.darkStone, [0, 0.17, 0]);
    add(new THREE.TorusGeometry(1.25, 0.06, 8, 32), mats.ember, [0, 0.36, 0], [Math.PI / 2, 0, 0]);
    const lairLight = new THREE.PointLight(0xff513f, 2.1, 9); lairLight.position.set(0, 1, 0); group.add(lairLight);
  } else if (kind === 'cinderfall') {
    add(new THREE.BoxGeometry(1.6, 0.9, 1.25), mats.hut, [0, 0.48, 0]);
    add(new THREE.ConeGeometry(1.15, 0.72, 4), mats.deadWood, [0, 1.25, 0], [0, Math.PI / 4, 0]);
    add(new THREE.BoxGeometry(0.52, 0.46, 0.42), mats.plank, [1.05, 0.25, 0.55]);
    add(new THREE.CylinderGeometry(0.1, 0.14, 0.34, 6), mats.ember, [-1.05, 0.18, 0.5]);
  } else if (kind === 'glassfall') {
    add(new THREE.BoxGeometry(2.9, 0.16, 1.6), mats.darkStone, [0, 0.1, 0]);
    for (let i = 0; i < 4; i++) add(new THREE.ConeGeometry(0.22 + (i % 2) * 0.08, 1.2 + (i % 3) * 0.24, 5), mats.crystal, [-1.15 + i * 0.75, 0.68, (i % 2) * 0.38], [0, 0, (i - 1.5) * 0.08]);
    const glassLight = new THREE.PointLight(0x9fd4ff, 1.3, 6); glassLight.position.set(0, 1.2, 0); group.add(glassLight);
  } else if (kind === 'dawnroot') {
    add(new THREE.CylinderGeometry(0.9, 1.05, 0.22, 9), mats.stone, [0, 0.12, 0]);
    add(new THREE.TorusGeometry(0.72, 0.08, 7, 24), mats.gold, [0, 0.28, 0], [Math.PI / 2, 0, 0]);
    for (const x of [-0.62, 0, 0.62]) {
      add(new THREE.CylinderGeometry(0.09, 0.16, 1.3, 6), mats.bark, [x, 0.66, 0.25]);
      add(new THREE.IcosahedronGeometry(0.42, 0), mats.leafLight, [x, 1.42, 0.25]);
    }
    const rootLight = new THREE.PointLight(0xffdc9a, 1.4, 7); rootLight.position.set(0, 1.1, 0); group.add(rootLight);
  } else if (kind === 'wyrmVault') {
    add(new THREE.BoxGeometry(1.9, 0.78, 1.15), mats.plank, [0, 0.48, 0]);
    add(new THREE.BoxGeometry(2.05, 0.18, 1.28), mats.gold, [0, 0.94, 0]);
    add(new THREE.BoxGeometry(0.16, 0.92, 1.32), mats.gold, [0, 0.53, 0]);
    for (let i = 0; i < 5; i++) add(new THREE.DodecahedronGeometry(0.16, 0), mats.gold, [-1.2 + i * 0.6, 0.16, 0.86]);
    add(new THREE.TorusGeometry(0.44, 0.055, 6, 20), mats.gold, [0, 0.98, -0.08], [Math.PI / 2, 0, 0]);
  } else if (kind === 'heartfireBeacon') {
    add(new THREE.CylinderGeometry(1.15, 1.35, 0.28, 9), mats.darkStone, [0, 0.15, 0]);
    for (const x of [-1.05, 1.05]) {
      add(new THREE.BoxGeometry(0.34, 2.5, 0.42), mats.basalt, [x, 1.38, 0]);
      add(new THREE.ConeGeometry(0.32, 0.56, 5), mats.crystal, [x, 2.9, 0]);
    }
    add(new THREE.BoxGeometry(2.45, 0.34, 0.48), mats.darkStone, [0, 2.55, 0]);
    add(new THREE.OctahedronGeometry(0.4, 0), mats.ember, [0, 1.2, 0.28]);
    const heartfireLight = new THREE.PointLight(0xff684b, 2.4, 10); heartfireLight.position.set(0, 1.5, 0.55); group.add(heartfireLight);
  }
  group.position.set(centerPiece ? 0 : side * 4.2, 0, z);
  scene.add(group);
}
function addChapterGates() {
  for (let i = 0; i < PLACES.length - 1; i++) {
    const region = PLACES[i + 1].region;
    if (PLACES[i].region === region) continue;
    const tint = new THREE.Color(REGION_VISUALS[region].sun);
    const stone = region.includes('DRAGON') ? mats.basalt : region.includes('ASHEN') ? mats.darkStone : mats.stone;
    const rune = new THREE.MeshStandardMaterial({ color: tint, emissive: tint, emissiveIntensity: 1.1, roughness: 0.32 });
    const gate = new THREE.Group();
    const add = (geometry, material, x, y, depth) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, depth);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      gate.add(mesh);
    };
    for (const x of [-2.35, 2.35]) {
      add(new THREE.CylinderGeometry(0.46, 0.58, 0.3, 8), mats.darkStone, x, 0.15, 0);
      add(new THREE.BoxGeometry(0.42, 3.2, 0.52), stone, x, 1.82, 0);
      add(new THREE.ConeGeometry(0.46, 0.62, 5), rune, x, 3.72, 0);
      add(new THREE.BoxGeometry(0.1, 1.1, 0.08), rune, x, 2.05, 0.3);
    }
    add(new THREE.BoxGeometry(5.25, 0.42, 0.58), stone, 0, 3.52, 0);
    add(new THREE.BoxGeometry(4.45, 0.055, 0.08), rune, 0, 3.29, 0.31);
    add(new THREE.OctahedronGeometry(0.34, 0), rune, 0, 2.97, 0.42);
    const label = makeLabel(region);
    label.position.set(0, 4.5, 0.14);
    label.scale.set(4.65, 0.82, 1);
    gate.add(label);
    const light = new THREE.PointLight(tint, 1.35, 9);
    light.position.set(0, 2.8, 0.75);
    gate.add(light);
    gate.position.z = -(i + 0.5) * SPACING;
    scene.add(gate);
  }
}
function addStopDetails(place, index, z, rand) {
  const landmarkSide = index % 2 ? -1 : 1;
  const openSide = -landmarkSide;
  const detailGroup = clusterIndex => {
    const cluster = new THREE.Group();
    const offsetZ = clusterIndex === 0 ? -2.05 : 2.2;
    cluster.position.set(openSide * (clusterIndex === 0 ? 3.35 : 4.25), 0, z + offsetZ);
    cluster.scale.setScalar(0.8);
    const add = (geometry, material, x, y, depth, rotation = null) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, depth);
      if (rotation) mesh.rotation.set(...rotation);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      cluster.add(mesh);
    };
    if (place.region === 'THE GREENMARCH') {
      for (let blade = 0; blade < 2; blade++) {
        const height = 0.22 + rand() * 0.12;
        add(new THREE.ConeGeometry(0.07, height, 5), blade ? mats.leaf : mats.leafLight, (rand() - 0.5) * 0.3, height / 2, (rand() - 0.5) * 0.3, [0, 0, (rand() - 0.5) * 0.4]);
      }
      if (index % 3 === 0) {
        for (let berry = 0; berry < 2; berry++) add(new THREE.SphereGeometry(0.055, 7, 5), mats.berry, (berry - 0.5) * 0.12, 0.19, 0.06);
      } else {
        add(new THREE.SphereGeometry(0.06, 8, 6), mats.flower, (rand() - 0.5) * 0.18, 0.19, (rand() - 0.5) * 0.16);
      }
    } else if (place.region === 'THE OLD KINGDOM') {
      const stoneMat = index % 2 ? mats.darkStone : mats.stone;
      add(new THREE.BoxGeometry(0.14, 0.3, 0.16), stoneMat, -0.18, 0.15, 0, [0, 0, -0.15]);
      add(new THREE.CylinderGeometry(0.05, 0.065, 0.14, 7), mats.darkStone, 0.04, 0.07, -0.15);
      add(new THREE.SphereGeometry(0.075, 8, 6), mats.moonWater, 0.04, 0.18, -0.15);
    } else if (place.region === 'THE ASHEN MARCH') {
      for (let shard = 0; shard < 2; shard++) {
        const height = 0.24 + rand() * 0.12;
        add(new THREE.ConeGeometry(0.075, height, 5), shard ? mats.crystal : mats.basalt, (shard - 0.5) * 0.2, height / 2, (rand() - 0.5) * 0.2, [0, 0, (rand() - 0.5) * 0.2]);
      }
      add(new THREE.DodecahedronGeometry(0.15, 0), mats.basalt, 0.22, 0.09, -0.08);
      if (index % 3 === 0) add(new THREE.SphereGeometry(0.05, 7, 5), mats.ember, -0.2, 0.08, 0.12);
    } else {
      add(new THREE.DodecahedronGeometry(0.16, 0), mats.basalt, -0.18, 0.1, 0.06);
      add(new THREE.ConeGeometry(0.085, 0.36, 5), mats.deadWood, 0.08, 0.18, -0.06, [0, 0, -0.2]);
      add(new THREE.ConeGeometry(0.08, 0.27, 5), mats.crystal, 0.25, 0.135, 0.16, [0, 0, 0.18]);
    }
    scene.add(cluster);
  };
  detailGroup(0);
  detailGroup(1);
}
function makeLabel(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(28,25,38,.78)';
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 112, 32);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,208,140,.78)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#ffe9bb';
  ctx.font = '700 34px Georgia,serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = text.length > 21 ? `${text.slice(0, 19)}…` : text;
  ctx.fillText(label, 256, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(3.6, 0.9, 1);
  return sprite;
}

addChapterGates();
for (let i = 0; i < PLACES.length; i++) {
  const place = PLACES[i];
  const z = -i * SPACING;
  const pad = new THREE.Mesh(platformGeo, platformMats[place.region] || platformMats['THE GREENMARCH']);
  pad.position.set(0, 0.16, z);
  pad.receiveShadow = true;
  scene.add(pad);
  const ring = new THREE.Mesh(ringGeo, markerMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.32, z);
  scene.add(ring);
  const label = makeLabel(place.name);
  label.position.set(0, 3.3, z - 0.2);
  scene.add(label);
  let seed = i * 31 + 7;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let t = 0; t < 6; t++) {
    const side = t % 2 ? 1 : -1;
    const tx = side * (5 + rand() * 3.4);
    const tz = z + (rand() - 0.5) * 5;
    const scale = 0.78 + rand() * 0.55;
    if (place.region.includes('GREEN') || place.region.includes('OLD')) {
      addTree(tx, tz, scale, rand() > 0.72, place.region);
    } else {
      addRock(tx, tz, scale * 0.9, mats.basalt, rand() > 0.48);
      if (rand() > 0.6) addRock(tx + side * 0.7, tz + 0.4, scale * 0.38, mats.crystal, true);
    }
  }
  if (i % 2 === 0 || place.boss) {
    const hot = place.region.includes('ASHEN') || place.region.includes('DRAGON');
    addLantern(-2.5, z - 1.4, hot);
    addLantern(2.5, z - 1.4, hot);
  }
  if (place.landmark) addLandmark(place.landmark, z, i);
  addStopDetails(place, i, z, rand);
  nodes.push({ ring, label, z });
}
flushSceneryBatches();
scene.updateMatrixWorld(true);
const sceneryLights = [];
scene.traverse(object => {
  if (!object.isPointLight || object === fill) return;
  sceneryLights.push({ light: object, position: object.getWorldPosition(new THREE.Vector3()) });
});

const sparkleCount = 48;
const sparklePositions = new Float32Array(sparkleCount * 3);
const sparkleBase = [];
let randomState = 9127;
const random = () => { randomState = (randomState * 1664525 + 1013904223) >>> 0; return randomState / 4294967296; };
for (let i = 0; i < sparkleCount; i++) {
  const x = (random() - 0.5) * 20;
  const y = 0.3 + random() * 3.2;
  const z = random() * -totalLength;
  sparkleBase.push([x, y, z, random() * 6.28]);
  sparklePositions.set([x, y, z], i * 3);
}
const sparkleGeometry = new THREE.BufferGeometry();
sparkleGeometry.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3));
const sparkles = new THREE.Points(sparkleGeometry, new THREE.PointsMaterial({ color: 0xffe0a2, size: 0.105, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: true }));
scene.add(sparkles);

const impactParticleCount = 120;
const impactPositions = new Float32Array(impactParticleCount * 3);
const impactColors = new Float32Array(impactParticleCount * 3);
const impactParticles = Array.from({ length: impactParticleCount }, () => ({ life: 0, maxLife: 1, x: 0, y: -100, z: 0, vx: 0, vy: 0, vz: 0, r: 0, g: 0, b: 0 }));
for (let i = 0; i < impactParticleCount; i++) impactPositions.set([0, -100, 0], i * 3);
const impactGeometry = new THREE.BufferGeometry();
impactGeometry.setAttribute('position', new THREE.BufferAttribute(impactPositions, 3));
impactGeometry.setAttribute('color', new THREE.BufferAttribute(impactColors, 3));
const impactMaterial = new THREE.PointsMaterial({ size: 0.18, transparent: true, opacity: 0.9, vertexColors: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
const impactPoints = new THREE.Points(impactGeometry, impactMaterial);
impactPoints.frustumCulled = false;
scene.add(impactPoints);
let impactCursor = 0;
function spawnImpact(position, color, count = 18, power = 1) {
  const tint = new THREE.Color(color);
  for (let i = 0; i < count; i++) {
    const index = impactCursor;
    impactCursor = (impactCursor + 1) % impactParticleCount;
    const particle = impactParticles[index];
    const angle = Math.random() * Math.PI * 2;
    const speed = (0.5 + Math.random() * 1.6) * power;
    particle.x = position.x;
    particle.y = position.y + Math.random() * 0.25;
    particle.z = position.z;
    particle.vx = Math.cos(angle) * speed;
    particle.vy = (0.8 + Math.random() * 2.2) * power;
    particle.vz = Math.sin(angle) * speed;
    particle.life = particle.maxLife = 0.32 + Math.random() * 0.34;
    particle.r = tint.r; particle.g = tint.g; particle.b = tint.b;
    const offset = index * 3;
    impactPositions[offset] = particle.x; impactPositions[offset + 1] = particle.y; impactPositions[offset + 2] = particle.z;
    impactColors[offset] = particle.r; impactColors[offset + 1] = particle.g; impactColors[offset + 2] = particle.b;
  }
  impactGeometry.attributes.position.needsUpdate = true;
  impactGeometry.attributes.color.needsUpdate = true;
}

const loader = new GLTFLoader();
const models = {};
const modelClips = {};
const actorMixers = new Map();
const allActors = new Set();
const modelUrls = {
  hero: 'assets/models/hero-knight.glb', goblin: 'assets/models/goblin.glb', dragon: 'assets/models/dragon-boss.glb',
  archer: 'assets/models/traveler-archer.glb', cleric: 'assets/models/traveler-cleric.glb', brute: 'assets/models/traveler-brute.glb',
  warden: 'assets/models/heartfire-warden.glb',
};
// Start with quick procedural stand-ins, load core models first, and lazy-load recruits when they appear.
const loadingModels = new Set();
function loadModel(key) {
  if (models[key] !== undefined || loadingModels.has(key) || !modelUrls[key]) return;
  loadingModels.add(key);
  loader.loadAsync(modelUrls[key]).then(gltf => {
    models[key] = gltf.scene;
    modelClips[key] = gltf.animations || [];
    replaceLoadedActors(key);
  }).catch(() => {
    models[key] = null;
    modelClips[key] = [];
  }).finally(() => loadingModels.delete(key));
}
['hero', 'goblin', 'dragon'].forEach(loadModel);

function makeActor(modelKey, height = 1.5, tint = 0xffffff) {
  loadModel(modelKey);
  const group = new THREE.Group();
  group.userData.actorSpec = { modelKey, height, tint };
  let obj;
  if (models[modelKey]) {
    obj = SkeletonUtils.clone(models[modelKey]);
    const bounds = new THREE.Box3().setFromObject(obj);
    const scale = height / Math.max(0.1, bounds.getSize(new THREE.Vector3()).y);
    obj.scale.setScalar(scale);
    obj.position.y = -bounds.min.y * scale;
  } else {
    const radius = Math.min(0.34, height * 0.2);
    obj = new THREE.Mesh(new THREE.CapsuleGeometry(radius, Math.max(0.1, height - radius * 2)), new THREE.MeshStandardMaterial({ color: tint }));
    obj.position.y = height / 2;
  }
  obj.traverse(part => {
    if (!part.isMesh) return;
    const tintColor = new THREE.Color(tint);
    const ownMaterial = material => {
      const copy = material.clone();
      if (tint !== 0xffffff && copy.color) copy.color.multiply(tintColor);
      return copy;
    };
    part.material = Array.isArray(part.material) ? part.material.map(ownMaterial) : ownMaterial(part.material);
    part.userData.actorOwnMaterial = true;
    part.castShadow = true;
    part.receiveShadow = true;
  });
  group.add(obj);
  scene.add(group);
  allActors.add(group);
  const idle = modelClips[modelKey]?.find(clip => clip.name === 'Idle') || modelClips[modelKey]?.find(clip => /idle/i.test(clip.name));
  if (idle) {
    const mixer = new THREE.AnimationMixer(obj);
    const idleAction = mixer.clipAction(idle);
    idleAction.play();
    actorMixers.set(group, { mixer, root: obj, idleAction, currentAction: idleAction, finishedHandler: null });
  }
  return group;
}
function playActorAction(actor, pattern) {
  const motion = actorMixers.get(actor);
  const clips = modelClips[actor?.userData.actorSpec?.modelKey] || [];
  const clip = clips.find(candidate => pattern.test(candidate.name));
  if (!motion || !clip || !motion.idleAction) return;
  const { mixer, idleAction } = motion;
  if (motion.finishedHandler) mixer.removeEventListener('finished', motion.finishedHandler);
  if (motion.currentAction && motion.currentAction !== idleAction) motion.currentAction.stop();
  idleAction.reset().play();
  idleAction.fadeOut(0.08);
  const action = mixer.clipAction(clip);
  action.reset();
  action.setLoop(THREE.LoopOnce, 1);
  action.clampWhenFinished = true;
  action.fadeIn(0.08).play();
  motion.currentAction = action;
  const onFinished = event => {
    if (event.action !== action) return;
    mixer.removeEventListener('finished', onFinished);
    motion.finishedHandler = null;
    if (motion.currentAction !== action) return;
    action.fadeOut(0.08);
    idleAction.reset().fadeIn(0.12).play();
    motion.currentAction = idleAction;
  };
  motion.finishedHandler = onFinished;
  mixer.addEventListener('finished', onFinished);
}

function makeFreshState() {
  return {
    index: 0,
    gold: 20,
    focus: 0,
    done: false,
    lastMessage: '',
    won: false,
    wasDefeated: false,
    party: [{ id: 'hero', name: 'Rowan', role: 'VANGUARD', modelKey: 'hero', maxHp: 36, hp: 36, atk: 8, level: 1, xp: 0 }],
    stats: { battlesWon: 0, foesDefeated: 0, alliesRecruited: 0, upgrades: 0, treasuresFound: 0, goldCollected: 0, levelUps: 0, heavyParries: 0 },
    lastBattleXp: [],
    runSeconds: 0,
    battle: null,
  };
}
function readSavedState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return makeFreshState();
    const saved = JSON.parse(raw);
    if (!saved || saved.version !== 2 || !Array.isArray(saved.state?.party) || saved.state.party.length === 0) return makeFreshState();
    const defaults = makeFreshState();
    const state = { ...defaults, ...saved.state };
    state.stats = { ...defaults.stats, ...saved.state.stats };
    for (const key of Object.keys(defaults.stats)) state.stats[key] = Math.max(0, Number(state.stats[key]) || 0);
    state.lastBattleXp = Array.isArray(state.lastBattleXp) ? state.lastBattleXp : [];
    state.runSeconds = Math.max(0, Number(state.runSeconds) || 0);
    state.index = Math.max(0, Math.min(PLACES.length - 1, Number(state.index) || 0));
    state.gold = Math.max(0, Number(state.gold) || 0);
    state.focus = Math.max(0, Math.min(5, Number(state.focus) || 0));
    state.party = state.party.slice(0, 4).map(member => {
      const safeMember = member || {};
      const recruitKey = String(safeMember.id || '').split('-')[0];
      const recruit = RECRUITS[recruitKey];
      const maxHp = Math.max(1, Number(safeMember.maxHp) || recruit?.maxHp || 36);
      return { ...(recruit || {}), ...safeMember, maxHp, level: Math.max(1, Number(safeMember.level) || 1), atk: Math.max(1, Number(safeMember.atk) || recruit?.atk || 8), xp: Math.max(0, Number(safeMember.xp) || 0), skill: safeMember.skill || recruit?.skill, hp: Math.max(0, Math.min(maxHp, Number(safeMember.hp) || 0)) };
    });
    state.wasDefeated = !!state.wasDefeated;
    state.done = !!state.done;
    state.won = !!state.won;
    state.lastMessage = typeof state.lastMessage === 'string' ? state.lastMessage : '';
    if (state.battle) {
      state.battle.usedSkills = Array.isArray(state.battle.usedSkills) ? state.battle.usedSkills : [];
      const savedEnemies = Array.isArray(state.battle.enemies) ? state.battle.enemies : [];
      state.battle.enemies = savedEnemies.filter(enemy => enemy && Number(enemy.maxHp) > 0).map((enemy, index) => {
        const maxHp = Math.max(1, Number(enemy.maxHp) || 1);
        return { ...enemy, maxHp, hp: Math.max(0, Math.min(maxHp, Number(enemy.hp) || 0)), atk: Math.max(1, Number(enemy.atk) || 1), isBoss: typeof enemy.isBoss === 'boolean' ? enemy.isBoss : !!PLACES[state.index]?.boss && index === 0, enraged: !!enemy.enraged };
      });
      if (!state.battle.enemies.length || !state.party.some(member => member.hp > 0)) {
        state.battle = null;
        state.wasDefeated = !state.party.some(member => member.hp > 0);
        state.done = false;
      } else {
        state.battle.index = Math.max(0, Math.min(state.battle.enemies.length - 1, Number(state.battle.index) || 0));
        while (state.battle.index < state.battle.enemies.length && state.battle.enemies[state.battle.index].hp <= 0) state.battle.index++;
        if (state.battle.index >= state.battle.enemies.length) {
          state.battle = null;
          state.done = false;
          state.lastMessage = 'The encounter was interrupted. You can choose to face it again.';
        } else if (!state.party.some(member => member.hp > 0 && member.id === state.battle.intent?.targetId)) state.battle.intent = null;
      }
    }
    if (!state.won && !state.party.some(member => member.hp > 0)) {
      state.battle = null;
      state.wasDefeated = true;
    }
    const dragonReachIndex = PLACES.findIndex(place => place.landmark === 'dragonLair');
    if (state.won && state.index === dragonReachIndex) {
      state.won = false;
      state.done = true;
      state.battle = null;
      state.wasDefeated = false;
      state.lastMessage = 'The Red Dragon has fallen, but a wound of living fire remains beneath the mountain. The road continues.';
    }
    return state;
  } catch { return makeFreshState(); }
}
const state = readSavedState();
state.party.forEach(member => { member.mesh = makeActor(member.modelKey, member.modelKey === 'hero' ? 1.8 : 1.68); });
const heroPos = new THREE.Vector3(-0.65, GROUND_Y, -state.index * SPACING + 1.25);
let enemyMesh = null;
let npcMesh = null;
let shake = 0;
let hitFlash = 0;
let hitStopRemaining = 0;
let enemyTurnTimer = null;
let pendingEnemyTurnCallback = null;
let enemyTurnDeadline = 0;
let enemyTurnRemaining = 0;
let turnResolving = false;
let toastTimer = 0;
let musicUnlocked = false;
let audioReady = false;
let audioContext = null;
let muted = false;
let journalOpen = false;
let gameStarted = false;
let gamePaused = false;

function scheduleEnemyTurn(callback, delay = 320) {
  if (enemyTurnTimer !== null) window.clearTimeout(enemyTurnTimer);
  pendingEnemyTurnCallback = callback;
  enemyTurnRemaining = Math.max(0, delay);
  if (gamePaused) return;
  enemyTurnDeadline = performance.now() + enemyTurnRemaining;
  enemyTurnTimer = window.setTimeout(() => {
    enemyTurnTimer = null;
    const resolve = pendingEnemyTurnCallback;
    pendingEnemyTurnCallback = null;
    enemyTurnRemaining = 0;
    if (gamePaused) {
      pendingEnemyTurnCallback = resolve;
      return;
    }
    resolve?.();
  }, enemyTurnRemaining);
}
function suspendEnemyTurn() {
  if (enemyTurnTimer === null) return;
  enemyTurnRemaining = Math.max(0, enemyTurnDeadline - performance.now());
  window.clearTimeout(enemyTurnTimer);
  enemyTurnTimer = null;
}
function resumeEnemyTurn() {
  if (pendingEnemyTurnCallback && enemyTurnTimer === null) scheduleEnemyTurn(pendingEnemyTurnCallback, enemyTurnRemaining);
}

const music = new Audio('assets/audio/adventure-music.mp3');
music.loop = true;
music.volume = Math.max(0, Math.min(1, 0.22));
const victorySfx = new Audio('assets/audio/heartfire-victory.mp3');
const SFX_PRESETS = {
  click: { start: 740, end: 510, duration: 0.052, volume: 0.026, wave: 'sine' },
  start: { start: 440, end: 660, duration: 0.13, volume: 0.04, wave: 'triangle' },
  engage: { start: 190, end: 115, duration: 0.11, volume: 0.055, wave: 'triangle' },
  strike: { start: 210, end: 82, duration: 0.12, volume: 0.065, wave: 'sawtooth' },
  ranged: { start: 520, end: 250, duration: 0.11, volume: 0.045, wave: 'triangle' },
  magic: { start: 390, end: 850, duration: 0.2, volume: 0.05, wave: 'sine' },
  guard: { start: 270, end: 200, duration: 0.09, volume: 0.038, wave: 'triangle' },
  windup: { start: 155, end: 95, duration: 0.2, volume: 0.052, wave: 'sawtooth' },
  enemyHit: { start: 155, end: 65, duration: 0.15, volume: 0.06, wave: 'sawtooth' },
  heavy: { start: 112, end: 42, duration: 0.23, volume: 0.095, wave: 'sawtooth' },
  parry: { start: 560, end: 1030, duration: 0.17, volume: 0.06, wave: 'triangle' },
  heal: { start: 440, end: 760, duration: 0.2, volume: 0.046, wave: 'sine' },
  pickup: { start: 650, end: 1020, duration: 0.13, volume: 0.046, wave: 'triangle' },
  reward: { start: 520, end: 880, duration: 0.19, volume: 0.05, wave: 'triangle' },
  transition: { start: 330, end: 540, duration: 0.22, volume: 0.04, wave: 'sine' },
  victory: { start: 392, end: 784, duration: 0.34, volume: 0.06, wave: 'triangle' },
};
function ensureAudioContext() {
  if (!audioReady) return null;
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      try { audioContext = new AudioContextClass(); } catch { audioContext = null; }
    }
  }
  if (audioContext?.state === 'suspended') audioContext.resume().catch(() => {});
  return audioContext;
}
function playSfx(type = 'click') {
  if (muted) return;
  const context = ensureAudioContext();
  if (!context) return;
  const preset = SFX_PRESETS[type] || SFX_PRESETS.click;
  const now = context.currentTime;
  const pitch = 0.97 + Math.random() * 0.06;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = preset.wave;
  oscillator.frequency.setValueAtTime(Math.max(1, preset.start * pitch), now);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, preset.end * pitch), now + preset.duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(preset.volume, now + Math.min(0.012, preset.duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + preset.duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  oscillator.start(now);
  oscillator.stop(now + preset.duration + 0.015);
}
function play(audio) {
  if (muted) return;
  audio.currentTime = 0;
  audio.play().catch(() => {});
}
function unlockAudio() {
  audioReady = true;
  ensureAudioContext();
  if (musicUnlocked) return;
  musicUnlocked = true;
  if (!muted) music.play().catch(() => {});
}
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });
document.getElementById('mute').addEventListener('click', () => {
  muted = !muted;
  document.getElementById('mute').textContent = muted ? '♪' : '♫';
  document.getElementById('mute').setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
  if (muted) music.pause();
  else { unlockAudio(); music.play().catch(() => {}); }
});

const ui = {
  title: document.getElementById('title'), text: document.getElementById('text'), summary: document.getElementById('victory-summary'), choices: document.getElementById('choices'), panel: document.getElementById('panel'),
  route: document.getElementById('route'), step: document.getElementById('step-label'), region: document.getElementById('region-label'),
  party: document.getElementById('party-strip'), gold: document.getElementById('gold'), kickerLeft: document.getElementById('kicker-left'), kickerRight: document.getElementById('kicker-right'),
  combat: document.getElementById('combat-hud'), enemyName: document.getElementById('enemy-name'), enemyValue: document.getElementById('enemy-hp-value'), enemyFill: document.getElementById('enemy-hp-fill'), combatSub: document.getElementById('combat-subtitle'),
  float: document.getElementById('float'), toast: document.getElementById('toast'), floaters: document.getElementById('floaters'), impactFlash: document.getElementById('impact-flash'),
  journalButton: document.getElementById('journal-button'), journal: document.getElementById('journal-overlay'), journalClose: document.getElementById('journal-close'),
  journalChapter: document.getElementById('journal-chapter'), journalObjective: document.getElementById('journal-objective'), journalProgress: document.getElementById('journal-progress-fill'),
  journalProgressLabel: document.getElementById('journal-progress-label'), journalFocus: document.getElementById('journal-focus'), journalParty: document.getElementById('journal-party'), journalRoute: document.getElementById('journal-route'), journalRecord: document.getElementById('journal-record'),
  pauseButton: document.getElementById('pause-button'), startOverlay: document.getElementById('start-overlay'), startContinue: document.getElementById('start-continue'), startNew: document.getElementById('start-new'),
  pauseOverlay: document.getElementById('pause-overlay'), resumeButton: document.getElementById('resume-button'), pauseRestart: document.getElementById('pause-restart'),
  endOverlay: document.getElementById('end-overlay'), endStats: document.getElementById('run-stats'), endParty: document.getElementById('run-party'), endFinal: document.getElementById('end-final'), endExplore: document.getElementById('end-explore'), endRestart: document.getElementById('end-restart'),
};
ui.route.innerHTML = '';
PLACES.forEach((_, i) => {
  const segment = document.createElement('span');
  segment.className = 'route-segment';
  ui.route.appendChild(segment);
});
function setJournalOpen(open) {
  journalOpen = !!open;
  ui.journal.hidden = !journalOpen;
  ui.journalButton.setAttribute('aria-expanded', String(journalOpen));
  if (journalOpen) {
    renderJournal();
    ui.journalClose.focus();
  } else ui.journalButton.focus();
}
ui.journalButton.addEventListener('click', () => setJournalOpen(!journalOpen));
ui.journalClose.addEventListener('click', () => setJournalOpen(false));
ui.journal.addEventListener('click', event => {
  if (event.target === ui.journal) setJournalOpen(false);
});
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && journalOpen) {
    setJournalOpen(false);
    return;
  }
  if (event.code === 'Escape' || event.code === 'KeyP') {
    if (!ui.startOverlay.hidden) return;
    if (gamePaused) resumeGame();
    else pauseGame();
  }
});
document.addEventListener('click', event => {
  const button = event.target?.closest?.('button');
  if (button && !button.disabled) playSfx('click');
}, true);
ui.pauseButton.addEventListener('click', () => gamePaused ? resumeGame() : pauseGame());
ui.resumeButton.addEventListener('click', resumeGame);
ui.pauseRestart.addEventListener('click', () => {
  if (window.confirm('Restart the journey? Your current party and progress will be replaced.')) resetGame();
});
ui.startContinue.addEventListener('click', startGame);
ui.startNew.addEventListener('click', () => {
  if (window.confirm('Start a new journey? Your party and saved progress will be replaced.')) resetGame();
});
ui.endExplore.addEventListener('click', continueExploring);
ui.endRestart.addEventListener('click', confirmStartOver);

function saveGame() {
  if (turnResolving) return;
  try {
    const cleanParty = state.party.map(({ mesh, ...member }) => member);
    localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 2, state: { ...state, party: cleanParty } }));
  } catch { /* play continues if browser storage is unavailable */ }
}
window.addEventListener('pagehide', saveGame);
window.setInterval(() => { if (gameStarted) saveGame(); }, 5000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    saveGame();
    if (gameStarted && !gamePaused && !state.won) pauseGame();
  }
});
function hasRunProgress() {
  return state.index > 0 || state.done || state.won || state.wasDefeated || !!state.battle || state.party.length > 1 || state.stats.battlesWon > 0 || state.stats.alliesRecruited > 0 || state.gold !== 20;
}
function startGame() {
  ui.startOverlay.hidden = true;
  ui.endOverlay.hidden = !state.won;
  gameStarted = true;
  gamePaused = false;
  unlockAudio();
  playSfx('start');
  saveGame();
}
function pauseGame() {
  if (!gameStarted || gamePaused || state.won || !ui.startOverlay.hidden) return;
  gamePaused = true;
  suspendEnemyTurn();
  ui.pauseOverlay.hidden = false;
  saveGame();
  ui.resumeButton.focus();
}
function resumeGame() {
  if (!gamePaused) return;
  gamePaused = false;
  ui.pauseOverlay.hidden = true;
  resumeEnemyTurn();
  ui.pauseButton.focus();
}
function alive() { return state.party.filter(member => member.hp > 0); }
function currentPlace() { return PLACES[state.index]; }
function currentEnemy() { return state.battle?.enemies[state.battle.index] ?? null; }
function planEnemyIntent(enemy = currentEnemy()) {
  if (!state.battle || !enemy) return null;
  const targets = alive();
  if (!targets.length) {
    state.battle.intent = null;
    return null;
  }
  const target = targets[Math.floor(Math.random() * targets.length)];
  const heavyEvery = enemy.heavyEvery ?? (enemy.isBoss ? 2 : enemy.maxHp >= 90 ? 3 : 0);
  const turn = state.battle.turn || 1;
  const attack = heavyEvery > 0 && turn > 1 && turn % heavyEvery === 0 ? 'heavy' : 'strike';
  state.battle.intent = { targetId: target.id, attack, weakened: false, braceScale: 1 };
  if (attack === 'heavy') playSfx('windup');
  return state.battle.intent;
}
function enemyIntentTarget() {
  const targetId = state.battle?.intent?.targetId;
  return state.party.find(member => member.id === targetId && member.hp > 0) || null;
}
function renderJournal() {
  const place = currentPlace();
  const completed = state.won ? PLACES.length : Math.min(PLACES.length, state.index + (state.done ? 1 : 0));
  ui.journalChapter.textContent = place.region;
  ui.journalProgressLabel.textContent = `${completed} / ${PLACES.length} stops resolved`;
  ui.journalProgress.style.width = `${completed / PLACES.length * 100}%`;
  ui.journalFocus.textContent = `${state.focus} / 5 Focus`;
  ui.journalRecord.replaceChildren();
  const recordEntries = [
    ['Battles won', state.stats.battlesWon], ['Foes defeated', state.stats.foesDefeated], ['Allies recruited', state.stats.alliesRecruited],
    ['Gear upgrades', state.stats.upgrades], ['Caches found', state.stats.treasuresFound], ['Gold earned', state.stats.goldCollected], ['Level-ups', state.stats.levelUps], ['Heavy strikes parried', state.stats.heavyParries || 0],
  ];
  for (const [labelText, value] of recordEntries) {
    const item = document.createElement('div');
    item.className = 'journal-stat';
    const valueNode = document.createElement('span');
    valueNode.className = 'journal-stat-value';
    valueNode.textContent = String(value);
    const labelNode = document.createElement('span');
    labelNode.className = 'journal-stat-label';
    labelNode.textContent = labelText;
    item.append(valueNode, labelNode);
    ui.journalRecord.appendChild(item);
  }
  if (state.won) ui.journalObjective.textContent = 'The Red Dragon and Heartfire Warden are defeated. Dawn has returned to the realm; your party has completed the road.';
  else if (state.wasDefeated) ui.journalObjective.textContent = 'Your companions have fallen. Rise restored and retry the encounter to continue the journey.';
  else if (state.battle) ui.journalObjective.textContent = `Defeat ${currentEnemy()?.name || 'the enemy'} at ${place.name}, then claim the road ahead.`;
  else if (state.done) ui.journalObjective.textContent = state.index < PLACES.length - 1 ? `This stop is complete. Continue to ${PLACES[state.index + 1].name}.` : 'Your journey is complete.';
  else ui.journalObjective.textContent = place.actions.some(action => action.type === 'fight') ? `Choose your approach at ${place.name}. Prepare your party before the next battle.` : `Choose how to help at ${place.name}; each stop offers a chance to grow stronger.`;

  ui.journalParty.replaceChildren();
  state.party.forEach(member => {
    const card = document.createElement('article');
    card.className = 'journal-member';
    const top = document.createElement('div');
    top.className = 'journal-member-top';
    const name = document.createElement('span');
    name.className = 'journal-member-name';
    name.textContent = member.name;
    const role = document.createElement('span');
    role.className = 'journal-member-role';
    role.textContent = `Lv ${member.level || 1} · ${member.role || 'VANGUARD'}`;
    top.append(name, role);
    const hpTrack = document.createElement('div');
    hpTrack.className = 'journal-mini-track';
    const hpFill = document.createElement('span');
    hpFill.className = 'journal-mini-fill';
    hpFill.style.width = `${Math.max(0, Math.min(100, member.hp / member.maxHp * 100))}%`;
    hpTrack.appendChild(hpFill);
    const xpTrack = document.createElement('div');
    xpTrack.className = 'journal-mini-track';
    const xpFill = document.createElement('span');
    xpFill.className = 'journal-mini-fill journal-xp-fill';
    const xpNeeded = (member.level || 1) * 22;
    xpFill.style.width = `${Math.max(0, Math.min(100, (member.xp || 0) / xpNeeded * 100))}%`;
    xpTrack.appendChild(xpFill);
    const stats = document.createElement('div');
    stats.className = 'journal-member-stats';
    const signature = SIGNATURE_SKILLS[member.skill];
    stats.textContent = `${Math.max(0, member.hp)} / ${member.maxHp} HP · ${member.atk} ATK${member.maxCharges ? ` · ${member.charges || 0} heals` : ''}${member.critChance ? ' · critical strikes' : ''}${member.guard ? ' · sturdy guard' : ''}${signature ? ` · ${signature.name} once per battle` : ''}`;
    card.append(top, hpTrack, xpTrack, stats);
    ui.journalParty.appendChild(card);
  });

  ui.journalRoute.replaceChildren();
  PLACES.forEach((routePlace, index) => {
    const row = document.createElement('div');
    const isComplete = state.won || index < state.index || (index === state.index && state.done);
    const isCurrent = index === state.index && !isComplete;
    row.className = `journal-stop${isComplete ? ' complete' : ''}${isCurrent ? ' current' : ''}`;
    const number = document.createElement('span');
    number.className = 'journal-stop-number';
    number.textContent = isComplete ? '✓' : String(index + 1);
    const copy = document.createElement('div');
    copy.className = 'journal-stop-copy';
    const name = document.createElement('div');
    name.className = 'journal-stop-name';
    name.textContent = routePlace.name;
    const meta = document.createElement('div');
    meta.className = 'journal-stop-meta';
    meta.textContent = routePlace.kind;
    copy.append(name, meta);
    const status = document.createElement('span');
    status.className = 'journal-stop-status';
    status.textContent = isComplete ? 'DONE' : isCurrent ? 'HERE' : 'AHEAD';
    row.append(number, copy, status);
    ui.journalRoute.appendChild(row);
  });
}

function updateHUD() {
  const place = currentPlace();
  ui.step.textContent = `STOP ${state.index + 1} / ${PLACES.length}`;
  ui.region.textContent = place.region;
  ui.gold.textContent = String(state.gold);
  Array.from(ui.route.children).forEach((node, index) => {
    node.classList.toggle('past', index < state.index);
    node.classList.toggle('current', index === state.index);
  });
  ui.party.replaceChildren();
  state.party.forEach(member => {
    const card = document.createElement('div');
    card.className = `party-card${member.hp <= 0 ? ' dead' : member.hp / member.maxHp <= 0.25 ? ' critical' : ''}`;
    const top = document.createElement('div');
    top.className = 'party-name';
    top.innerHTML = `<span>${member.name}</span><span>Lv ${member.level || 1}</span>`;
    const bar = document.createElement('div');
    bar.className = 'party-hp';
    const fillBar = document.createElement('span');
    fillBar.style.width = `${Math.max(0, Math.min(100, member.hp / member.maxHp * 100))}%`;
    if (member.hp / member.maxHp < 0.33) fillBar.style.background = 'linear-gradient(90deg,#b84553,#ee927e)';
    bar.appendChild(fillBar);
    const xpTrack = document.createElement('div');
    xpTrack.className = 'party-xp';
    const xpFill = document.createElement('span');
    const xpNeeded = (member.level || 1) * 22;
    xpFill.style.width = `${Math.max(0, Math.min(100, (member.xp || 0) / xpNeeded * 100))}%`;
    xpTrack.appendChild(xpFill);
    const meta = document.createElement('div');
    meta.className = 'party-meta';
    meta.textContent = `${Math.max(0, member.hp)} / ${member.maxHp} HP  ·  ⚔ ${member.atk}`;
    card.append(top, bar, xpTrack, meta);
    ui.party.appendChild(card);
  });
  const enemy = currentEnemy();
  ui.combat.style.display = enemy ? 'block' : 'none';
  ui.combat.classList.toggle('boss-enraged', !!enemy?.enraged);
  if (enemy) {
    ui.enemyName.textContent = enemy.name;
    ui.enemyValue.textContent = `${Math.max(0, enemy.hp)} / ${enemy.maxHp}`;
    ui.enemyFill.style.width = `${Math.max(0, enemy.hp / enemy.maxHp * 100)}%`;
    const total = state.battle.enemies.length;
    const encounter = enemy.isBoss
      ? (state.index === PLACES.length - 1 ? 'FINAL BOSS' : 'BOSS')
      : total > 1 ? `FOE ${state.battle.index + 1} / ${total}` : 'ENCOUNTER';
    const target = enemyIntentTarget();
    const intent = state.battle.intent;
    ui.combat.classList.toggle('heavy-windup', !!target && intent?.attack === 'heavy');
    ui.combat.classList.toggle('staggered', !!enemy.staggered);
    let threat = '';
    if (target) {
      const estimate = raw => {
        let damage = Math.round(enemy.atk * raw);
        if (intent?.attack === 'heavy') damage = Math.ceil(damage * 1.55);
        if (intent?.weakened) damage = Math.ceil(damage * 0.75);
        if (target.guard) damage = Math.ceil(damage * 0.72);
        if (intent?.braceScale < 1) damage = Math.max(1, Math.ceil(damage * intent.braceScale));
        return Math.max(1, damage);
      };
      const minDamage = estimate(0.78);
      const maxDamage = estimate(1);
      threat = ` · ${enemy.staggered ? 'STAGGERED · ' : ''}${intent?.attack === 'heavy' ? 'HEAVY WIND-UP' : 'TARGET'}: ${target.name.toUpperCase()} · EST. ${minDamage}–${maxDamage} DMG`;
    }
    ui.combatSub.textContent = `${turnResolving ? 'ENEMY TURN' : 'YOUR TURN'} · TURN ${state.battle.turn || 1} · ${encounter}${enemy.enraged ? ' · ENRAGED' : ''}${threat}`;
  }
  if (journalOpen) renderJournal();
}
function showPanel(title, text, choices, kicker = '') {
  ui.panel.style.display = '';
  ui.endOverlay.hidden = true;
  ui.panel.classList.remove('panel-enter');
  void ui.panel.offsetWidth;
  ui.panel.classList.add('panel-enter');
  ui.title.textContent = title;
  ui.text.hidden = false;
  ui.text.textContent = text;
  ui.summary.hidden = true;
  ui.summary.replaceChildren();
  ui.kickerLeft.textContent = kicker || currentPlace().kind;
  ui.kickerRight.textContent = state.focus ? `✦ ${state.focus} FOCUS` : '';
  ui.choices.replaceChildren();
  for (const choice of choices) {
    const button = document.createElement('button');
    if (choice.primary) button.classList.add('primary');
    if (choice.special) button.classList.add('choice-special');
    button.disabled = !!choice.disabled;
    const icon = document.createElement('span');
    icon.className = 'choice-icon';
    icon.textContent = choice.icon || '✦';
    const copy = document.createElement('span');
    copy.className = 'choice-copy';
    const label = document.createElement('span');
    label.className = 'choice-label';
    label.textContent = choice.label;
    const detail = document.createElement('span');
    detail.className = 'choice-detail';
    detail.textContent = choice.detail || '';
    copy.append(label, detail);
    button.append(icon, copy);
    button.addEventListener('click', choice.onPick);
    ui.choices.appendChild(button);
  }
  updateHUD();
}
function spawnFloatingNumber(position, message, tone = 'damage') {
  if (!position || !ui.floaters) return;
  camera.updateMatrixWorld(true);
  const projected = position.clone().project(camera);
  const width = window.visualViewport?.width || window.innerWidth;
  const height = window.visualViewport?.height || window.innerHeight;
  const x = Number.isFinite(projected.x) ? (projected.x * 0.5 + 0.5) * width : width * 0.5;
  const y = Number.isFinite(projected.y) ? (-projected.y * 0.5 + 0.5) * height : height * 0.45;
  const popup = document.createElement('div');
  popup.className = `damage-popup ${tone}`;
  popup.textContent = message;
  popup.style.left = `${Math.max(24, Math.min(width - 24, x))}px`;
  popup.style.top = `${Math.max(38, Math.min(height - 44, y))}px`;
  ui.floaters.appendChild(popup);
  window.setTimeout(() => popup.remove(), 900);
}
function flashActor(actor, color = 0xfff0d1, duration = 0.14) {
  if (!actor) return;
  actor.userData.flashRemaining = duration;
  actor.traverse(part => {
    if (!part.isMesh) return;
    const materials = Array.isArray(part.material) ? part.material : [part.material];
    for (const material of materials) {
      if (!material?.emissive) continue;
      if (!material.userData.roadFlashBase) material.userData.roadFlashBase = { color: material.emissive.clone(), intensity: material.emissiveIntensity || 0 };
      material.emissive.setHex(color);
      material.emissiveIntensity = Math.max(1.25, material.userData.roadFlashBase.intensity);
    }
  });
}
function updateActorFlash(actor, dt) {
  if (!actor?.userData.flashRemaining) return;
  actor.userData.flashRemaining = Math.max(0, actor.userData.flashRemaining - dt);
  if (actor.userData.flashRemaining > 0) return;
  actor.traverse(part => {
    if (!part.isMesh) return;
    const materials = Array.isArray(part.material) ? part.material : [part.material];
    for (const material of materials) {
      const base = material?.userData?.roadFlashBase;
      if (!base || !material.emissive) continue;
      material.emissive.copy(base.color);
      material.emissiveIntensity = base.intensity;
    }
  });
}
function triggerImpactFeedback(heavy = false) {
  hitStopRemaining = Math.max(hitStopRemaining, heavy ? 0.085 : 0.045);
  shake = Math.max(shake, heavy ? 0.62 : 0.28);
  ui.impactFlash.classList.remove('hit', 'heavy');
  void ui.impactFlash.offsetWidth;
  ui.impactFlash.classList.add(heavy ? 'heavy' : 'hit');
}
function floatText(message, color = '#ffe3a2') {
  ui.float.textContent = message;
  ui.float.style.color = color;
  ui.float.style.transition = 'none';
  ui.float.style.opacity = '1';
  ui.float.style.transform = 'translateY(0) scale(1)';
  requestAnimationFrame(() => {
    ui.float.style.transition = 'opacity .9s, transform 1s';
    ui.float.style.opacity = '0';
    ui.float.style.transform = 'translateY(-45px) scale(1.08)';
  });
}
function toast(message) {
  ui.toast.textContent = message;
  ui.toast.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => ui.toast.classList.remove('visible'), 1700);
}
function updateWorldMarkers() {
  nodes.forEach((node, i) => {
    node.ring.material = i < state.index || (i === state.index && state.done) ? doneMat : (i === state.index ? activeMat : markerMat);
    node.label.visible = Math.abs(i - state.index) <= 2;
  });
}
function clearActor(actor) {
  if (!actor) return;
  const animation = actorMixers.get(actor);
  if (animation) {
    animation.mixer.stopAllAction();
    animation.mixer.uncacheRoot(animation.root);
    actorMixers.delete(actor);
  }
  scene.remove(actor);
  allActors.delete(actor);
  actor.traverse(part => {
    if (!part.isMesh) return;
    if (part.geometry && part.userData.ownedGeometry) part.geometry.dispose();
    if (part.userData.actorOwnMaterial) {
      const materials = Array.isArray(part.material) ? part.material : [part.material];
      materials.forEach(material => material?.dispose());
    }
  });
}
function replaceLoadedActors(modelKey) {
  for (const actor of Array.from(allActors)) {
    const spec = actor.userData.actorSpec;
    if (!spec || spec.modelKey !== modelKey) continue;
    const replacement = makeActor(spec.modelKey, spec.height, spec.tint);
    replacement.position.copy(actor.position);
    replacement.rotation.copy(actor.rotation);
    replacement.scale.copy(actor.scale);
    replacement.visible = actor.visible;
    state.party.forEach(member => { if (member.mesh === actor) member.mesh = replacement; });
    if (enemyMesh === actor) enemyMesh = replacement;
    if (npcMesh === actor) npcMesh = replacement;
    clearActor(actor);
  }
}
function setEnemyActor() {
  clearActor(enemyMesh);
  enemyMesh = null;
  const enemy = currentEnemy();
  if (!enemy) return;
  const height = enemy.height || (enemy.modelKey === 'dragon' ? 3.35 : state.battle?.boss ? 2.65 : 1.78);
  enemyMesh = makeActor(enemy.modelKey || 'goblin', height, enemy.tint ?? 0xffffff);
  enemyMesh.position.set(1.05, GROUND_Y, -state.index * SPACING - 0.45);
}
function clearNpc() {
  if (npcMesh) clearActor(npcMesh);
  npcMesh = null;
}
function refreshPlace() {
  const place = currentPlace();
  clearNpc();
  if (!state.battle && place.npc) {
    const recruit = RECRUITS[place.npc];
    npcMesh = makeActor(recruit.modelKey, 1.7, recruit.color);
    npcMesh.position.set(1.35, GROUND_Y, -state.index * SPACING - 0.35);
  }
  if (state.battle) setEnemyActor();
  else {
    clearActor(enemyMesh);
    enemyMesh = null;
    const preview = state.done ? null : place.actions.find(action => action.type === 'fight')?.enemies[0];
    if (preview) {
      enemyMesh = makeActor(preview.modelKey || 'goblin', preview.height || (preview.modelKey === 'dragon' ? 3.35 : place.boss ? 2.65 : 1.78), preview.tint ?? 0xffffff);
      enemyMesh.position.set(1.05, GROUND_Y, -state.index * SPACING - 0.45);
    }
  }
  heroPos.set(-0.65, GROUND_Y, -state.index * SPACING + 1.2);
  applyRegionEnvironment(place.region);
  updateWorldMarkers();
  updateHUD();
}

function resolveAction(action) {
  const recruit = action.who ? RECRUITS[action.who] : null;
  if (action.type === 'fight') return startBattle();
  if (action.type === 'recruit') {
    if (!recruit || state.gold < action.cost || state.party.length >= 4) return;
    state.gold -= action.cost;
    state.stats.alliesRecruited++;
    state.party.push({ ...recruit, id: `${action.who}-${Date.now()}`, hp: recruit.maxHp, level: 1, xp: 0, mesh: makeActor(recruit.modelKey, 1.68, recruit.color) });
    clearNpc();
    playSfx('pickup');
    spawnFloatingNumber(heroPos.clone().add(new THREE.Vector3(0, 1.7, 0)), `${recruit.name} joined`, 'reward');
    floatText(`${recruit.name} joins!`);
    toast(`${recruit.name} joined the party`);
    return completePlace(`${recruit.name} joins the road. You are stronger together.`);
  }
  if (action.type === 'upgrade') {
    if (state.gold < action.cost) return;
    state.gold -= action.cost;
    state.stats.upgrades++;
    state.party.forEach(member => {
      member.atk += 2;
      member.maxHp += 7;
      member.hp = Math.min(member.maxHp, member.hp + 7);
    });
    playSfx('reward');
    floatText('GEAR UPGRADED');
    return completePlace('Fresh steel, reinforced armor and road-ready supplies raise every companion’s attack and maximum health.');
  }
  if (action.type === 'rest') {
    state.party.forEach(member => {
      member.hp = member.hp > 0 ? member.maxHp : Math.max(1, Math.ceil(member.maxHp * 0.45));
      if (member.maxCharges) member.charges = member.maxCharges;
      if (member.mesh) flashActor(member.mesh, 0x82e69a, 0.24);
    });
    playSfx('heal');
    floatText('PARTY RESTORED', '#b9f1b4');
    return completePlace('A little rest goes a long way. Your party is restored, fallen companions return, and healing charges are replenished.');
  }
  if (action.type === 'treasure') {
    const found = Math.floor(action.min + Math.random() * (action.max - action.min + 1));
    state.gold += found;
    state.stats.treasuresFound++;
    state.stats.goldCollected += found;
    playSfx('pickup');
    spawnFloatingNumber(heroPos.clone().add(new THREE.Vector3(0, 1.7, 0)), `+${found} gold`, 'reward');
    floatText(`+${found} GOLD`);
    return completePlace(`You turn up ${found} gold hidden along the old road. Every coin will help at the next stop.`);
  }
  if (action.type === 'scout') {
    state.gold += action.gold || 0;
    state.stats.treasuresFound++;
    state.stats.goldCollected += action.gold || 0;
    state.focus = Math.min(5, state.focus + (action.focus || 0));
    playSfx('pickup');
    spawnFloatingNumber(heroPos.clone().add(new THREE.Vector3(0, 1.7, 0)), `+${action.gold || 0} gold · +${action.focus || 0} Focus`, 'reward');
    floatText('A LUCKY FIND');
    return completePlace(`The lantern trail leads to a traveler’s cache: ${action.gold} gold and a spark of battle focus.`);
  }
  if (action.type === 'blessing') {
    state.focus = Math.min(5, state.focus + 2);
    state.party.forEach(member => {
      member.hp = Math.min(member.maxHp, member.hp + 12);
      if (member.mesh && member.hp > 0) flashActor(member.mesh, 0x97c9ff, 0.2);
    });
    playSfx('heal');
    floatText('MOON BLESSING', '#c8c9ff');
    return completePlace('Moonlight settles over the party. Everyone recovers health, and the next great strike begins half-charged.');
  }
}
function makeActionChoice(action) {
  const person = action.who ? RECRUITS[action.who] : null;
  if (action.type === 'fight') {
    const reward = action.enemies.reduce((total, enemy) => total + (Number(enemy.gold) || 0), 0);
    const xp = action.enemies.reduce((total, enemy) => total + (Number(enemy.xp) || 0), 0);
    const targets = action.enemies.length > 1 ? `${action.enemies.length} foes` : action.enemies[0].name;
    const rewards = `${xp} XP per survivor${reward > 0 ? ` · ${reward} gold` : ''}`;
    return { icon: '⚔', label: 'Stand and fight', detail: `${targets} · ${rewards}`, primary: true, onPick: () => resolveAction(action) };
  }
  if (action.type === 'recruit') {
    const full = state.party.length >= 4;
    const traits = [
      person.critChance ? 'critical hits' : '',
      person.guard ? 'sturdy guard' : '',
      person.maxCharges ? `${person.maxCharges} heals` : '',
      SIGNATURE_SKILLS[person.skill]?.name || '',
    ].filter(Boolean).join(' · ');
    const detail = full ? 'Your party has room for four' : `${action.cost} gold · ${person.role}${traits ? ` · ${traits}` : ''}`;
    return { icon: person.icon, label: full ? 'Party is full' : `Recruit ${person.name}`, detail, disabled: full || state.gold < action.cost, onPick: () => resolveAction(action) };
  }
  if (action.type === 'upgrade') return { icon: '⚒', label: 'Upgrade the party', detail: `${action.cost} gold · +2 ATK and +7 max HP`, disabled: state.gold < action.cost, onPick: () => resolveAction(action) };
  if (action.type === 'rest') return { icon: '♨', label: 'Rest by the fire', detail: 'Restore health and healer charges', onPick: () => resolveAction(action) };
  if (action.type === 'treasure') return { icon: '◈', label: 'Search for treasure', detail: `Find ${action.min}–${action.max} gold`, onPick: () => resolveAction(action) };
  if (action.type === 'scout') return { icon: '⌕', label: 'Follow the lanterns', detail: `Find ${action.gold} gold and +${action.focus} focus`, onPick: () => resolveAction(action) };
  if (action.type === 'blessing') return { icon: '☾', label: 'Accept the moon blessing', detail: 'Heal party · begin next fight with focus', onPick: () => resolveAction(action) };
  return null;
}
function arrive() {
  ui.endOverlay.hidden = true;
  ui.panel.style.display = '';
  refreshPlace();
  const place = currentPlace();
  if (state.won) return victoryPanel();
  if (state.wasDefeated) return defeatPanel();
  if (state.battle) return battleMenu(`${currentEnemy().name} stands in your way. Choose your next move.`);
  if (state.done) {
    const choice = state.index < PLACES.length - 1
      ? { icon: '➜', label: 'Continue the journey', detail: `${PLACES[state.index + 1].name} lies ahead`, primary: true, onPick: nextPlace }
      : { icon: '✦', label: 'Begin again', detail: 'Start a new journey', primary: true, onPick: confirmStartOver };
    return showPanel(place.name, state.lastMessage || 'This stop is complete. The road continues ahead.', [choice], 'MOMENT COMPLETE');
  }
  const choices = place.actions.map(makeActionChoice).filter(Boolean);
  showPanel(place.name, place.text, choices, place.kind);
  saveGame();
}
function completePlace(message) {
  state.done = true;
  state.lastMessage = message;
  updateWorldMarkers();
  saveGame();
  const next = state.index < PLACES.length - 1
    ? [{ icon: '➜', label: 'Continue the journey', detail: `${PLACES[state.index + 1].name} lies ahead`, primary: true, onPick: nextPlace }]
    : [{ icon: '✦', label: 'Begin again', detail: 'Start a new journey', primary: true, onPick: confirmStartOver }];
  showPanel(currentPlace().name, message, next, 'MOMENT COMPLETE');
}
function nextPlace() {
  if (!state.done || state.battle) return;
  if (state.index >= PLACES.length - 1) return;
  const previousRegion = currentPlace().region;
  state.index++;
  state.done = false;
  state.lastMessage = '';
  state.focus = Math.min(5, state.focus + 1);
  saveGame();
  refreshPlace();
  arrive();
  if (currentPlace().region !== previousRegion) {
    const chapter = currentPlace().region.toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase());
    const gateZ = -(state.index - 0.5) * SPACING;
    const gateColor = REGION_VISUALS[currentPlace().region].sun;
    spawnImpact(new THREE.Vector3(0, 3.3, gateZ), gateColor, 38, 1.4);
    playSfx('transition');
    toast(`Entering ${chapter}`);
  }
}

function startBattle() {
  if (enemyTurnTimer !== null) window.clearTimeout(enemyTurnTimer);
  enemyTurnTimer = null;
  pendingEnemyTurnCallback = null;
  enemyTurnRemaining = 0;
  turnResolving = false;
  const place = currentPlace();
  state.battle = { enemies: place.actions.find(action => action.type === 'fight').enemies.map((enemy, index) => ({ ...enemy, isBoss: !!place.boss && index === 0, enraged: false })), index: 0, turn: 1, boss: !!place.boss, usedSkills: [] };
  state.done = false;
  setEnemyActor();
  planEnemyIntent(currentEnemy());
  playSfx('engage');
  saveGame();
  battleMenu(`${currentEnemy().name} steps forward. How will your party respond?`);
}
function battleMenu(message) {
  const enemy = currentEnemy();
  if (!enemy) return;
  if (!enemyIntentTarget() || !state.battle.intent?.attack) planEnemyIntent(enemy);
  state.battle.usedSkills = Array.isArray(state.battle.usedSkills) ? state.battle.usedSkills : [];
  const activeParty = alive();
  const healer = state.party.find(member => member.heal && member.hp > 0 && member.charges > 0);
  const wounded = activeParty.some(member => member.hp < member.maxHp);
  const heavyIncoming = state.battle.intent?.attack === 'heavy';
  const exposed = !!enemy.staggered;
  const choices = [
    { icon: '⚔', label: 'Party strike', detail: exposed ? 'STAGGERED FOE · +25% damage · gain Focus' : `Deal up to ${activeParty.reduce((n, member) => n + member.atk, 0)} damage · gain focus`, primary: true, disabled: turnResolving, onPick: () => battleTurn('strike') },
    { icon: '✦', label: 'Unleash', detail: `${exposed ? 'STAGGERED · +25% damage · ' : 'Deal 2.15× damage · '}spend 3 Focus`, disabled: turnResolving || state.focus < 3, onPick: () => battleTurn('unleash') },
    { icon: '✧', label: healer ? (wounded ? 'Healing light' : 'Party at full health') : 'No healing ready', detail: healer ? (wounded ? `${healer.charges} charge${healer.charges === 1 ? '' : 's'} · restore living allies` : 'No living ally needs healing') : 'Find a cleric or sage to heal', disabled: turnResolving || !healer || !wounded, onPick: () => battleTurn('heal') },
    { icon: '🛡', label: 'Brace for impact', detail: heavyIncoming ? 'Blunt heavy strike · stagger foe · gain up to 1 Focus' : 'Reduce the next enemy hit by half', disabled: turnResolving, onPick: () => battleTurn('brace') },
  ];
  for (const member of activeParty) {
    const skill = SIGNATURE_SKILLS[member.skill];
    if (!skill) continue;
    const used = state.battle.usedSkills.includes(member.skill);
    const needsFocus = (skill.focusCost || 0) > state.focus;
    const detail = used
      ? 'Used this battle · refreshes next fight'
      : needsFocus
        ? `${member.name} · requires ${skill.focusCost} Focus`
        : `${member.name} · ${skill.detail}${exposed && ['volley', 'starfall'].includes(member.skill) ? ' · +25% vs staggered foe' : ''}${heavyIncoming && member.skill === 'bulwark' ? ' · stagger foe and gain Focus' : ''}`;
    choices.push({
      icon: skill.icon,
      label: skill.name,
      detail,
      special: true,
      disabled: turnResolving || used || needsFocus,
      onPick: () => battleTurn(`skill:${member.skill}`),
    });
  }
  const turn = state.battle.turn || 1;
  const phase = turnResolving ? 'ENEMY TURN' : 'YOUR TURN';
  showPanel(enemy.name, message, choices, `${phase} · TURN ${turn}`);
}
function battleTurn(action) {
  const enemy = currentEnemy();
  const living = alive();
  if (!enemy || !living.length || turnResolving) return;
  const skillKey = action.startsWith('skill:') ? action.slice(6) : '';
  const skillUser = skillKey ? living.find(member => member.skill === skillKey) : null;
  if (!skillKey && !['strike', 'unleash', 'heal', 'brace'].includes(action)) return;
  if (skillKey) {
    const skill = SIGNATURE_SKILLS[skillKey];
    if (!skill || !skillUser) return;
    const usedSkills = Array.isArray(state.battle.usedSkills) ? state.battle.usedSkills : [];
    if (usedSkills.includes(skillKey) || state.focus < (skill.focusCost || 0)) return;
    usedSkills.push(skillKey);
    state.battle.usedSkills = usedSkills;
  }
  let message = '';
  let brace = false;
  let braceScale = 0.48;
  let weakenedEnemy = null;
  let enemyChanged = false;
  let critical = false;
  let criticalName = '';
  const isAttack = action === 'strike' || action === 'unleash' || skillKey === 'volley' || skillKey === 'starfall';
  playSfx(action === 'heal' ? 'heal' : action === 'brace' || skillKey === 'bulwark' ? 'guard' : skillKey === 'volley' ? 'ranged' : action === 'unleash' || skillKey === 'starfall' ? 'magic' : 'strike');
  if (isAttack) {
    const exploitStagger = !!enemy.staggered;
    const partyDamage = living.reduce((sum, member) => sum + member.atk, 0);
    let damage = partyDamage;
    if (action === 'unleash') {
      if (state.focus < 3) return;
      state.focus -= 3;
      damage = Math.floor(damage * 2.15);
      floatText('UNLEASH!', '#d9c4ff');
    } else if (skillKey === 'volley') {
      damage = Math.floor(damage * 1.4);
      state.focus = Math.min(5, state.focus + 1);
      floatText('PINNING VOLLEY', '#c9e5ff');
    } else if (skillKey === 'starfall') {
      state.focus -= SIGNATURE_SKILLS.starfall.focusCost;
      damage = Math.floor(damage * 1.65);
      floatText('STARFALL!', '#d9c4ff');
    } else {
      const ranger = living.find(member => member.critChance > 0);
      const critChance = Math.min(0.5, living.reduce((sum, member) => sum + (member.critChance || 0), 0));
      critical = Math.random() < critChance;
      criticalName = critical && ranger ? ranger.name : '';
      damage = Math.max(1, Math.round(damage * (0.87 + Math.random() * 0.26)));
      if (critical) damage = Math.floor(damage * 1.65);
      state.focus = Math.min(5, state.focus + 1);
      floatText(critical ? `CRITICAL! -${damage}` : `-${damage}`, critical ? '#ffc58b' : '#ffe28c');
    }
    if (exploitStagger) {
      damage = Math.floor(damage * 1.25);
      enemy.staggered = false;
      floatText(`STAGGER! -${damage}`, '#dfc5ff');
    }
    enemy.hp = Math.max(0, enemy.hp - damage);
    if (enemyMesh) {
      const hitPosition = enemyMesh.position.clone().add(new THREE.Vector3(0, 1.25, 0));
      spawnFloatingNumber(hitPosition, `${critical ? 'CRIT ' : ''}−${damage}`, critical ? 'critical' : 'damage');
      flashActor(enemyMesh, skillKey === 'starfall' ? 0xcab3ff : 0xffe3a3, 0.18);
    }
    if (skillKey === 'volley' && enemy.hp > 0) {
      weakenedEnemy = enemy;
      if (state.battle.intent) state.battle.intent.weakened = true;
    }
    const attackPattern = skillKey === 'volley'
      ? /Pistol_Shoot|OverhandThrow|Sword_Attack|Sword_Regular_A/i
      : skillKey === 'starfall'
        ? /Spell_Simple_Shoot|Spell_Simple_Enter|Sword_Attack|Sword_Regular_A/i
        : /Sword_Attack|Sword_Regular_A|Melee_Hook|Punch_Jab/i;
    living.forEach(member => playActorAction(member.mesh, attackPattern));
    if (enemyMesh) spawnImpact(new THREE.Vector3(enemyMesh.position.x, enemyMesh.position.y + 1, enemyMesh.position.z), skillKey === 'starfall' ? 0xc8a5ff : skillKey === 'volley' ? 0x9edfff : 0xffd27d, skillKey ? 26 : 16, skillKey ? 1.25 : 1);
    if (enemy.hp > 0) playActorAction(enemyMesh, /Hit_Chest|Hit_Head|Hit_Knockback/i);
    hitFlash = 0.26;
    triggerImpactFeedback(action === 'unleash' || skillKey === 'starfall');
    message = skillKey === 'volley'
      ? `${skillUser.name} pins ${enemy.name} with Pinning Volley for ${damage} damage${enemy.hp > 0 ? '; its next hit is weakened' : ''}. `
      : skillKey
        ? `${skillUser.name} uses ${SIGNATURE_SKILLS[skillKey].name} for ${damage} damage. `
        : `Your party deals ${damage} damage.${critical ? ` ${criticalName || 'A ranger'} lands a critical hit!` : ''} `;
    if (enemy.isBoss && !enemy.enraged && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.5) {
      enemy.enraged = true;
      enemy.atk = Math.ceil(enemy.atk * 1.25);
      message += `${enemy.name} enters a furious final phase; its attacks grow stronger. `;
      toast(`${enemy.name} enraged!`);
    }
    if (enemy.hp <= 0) {
      if (enemyMesh) { clearActor(enemyMesh); enemyMesh = null; }
      state.battle.index++;
      if (state.battle.index >= state.battle.enemies.length) return winBattle();
      setEnemyActor();
      enemyChanged = true;
      message += `${currentEnemy().name} steps into the fight. `;
    }
  } else if (skillKey === 'bulwark') {
    brace = true;
    braceScale = 0.2;
    living.forEach(member => { playActorAction(member.mesh, /Sword_Block|Shield_OneShot|Idle_Shield_Loop/i); flashActor(member.mesh, 0x9fc8ff, 0.18); });
    floatText('BULWARK', '#b8d5ff');
    message = `${skillUser.name} raises the Bulwark. The next hit is greatly reduced. `;
  } else if (action === 'heal') {
    const healer = state.party.find(member => member.heal && member.hp > 0 && member.charges > 0);
    if (!healer || !living.some(member => member.hp < member.maxHp)) return;
    healer.charges--;
    playActorAction(healer.mesh, /Spell_Simple_Shoot|Spell_Simple_Enter|OverhandThrow/i);
    const amount = healer.heal;
    living.forEach(member => {
      const restored = Math.min(amount, member.maxHp - member.hp);
      if (restored <= 0) return;
      member.hp += restored;
      flashActor(member.mesh, 0x91f5a6, 0.22);
      spawnFloatingNumber(member.mesh.position.clone().add(new THREE.Vector3(0, 1.55, 0)), `+${restored}`, 'heal');
    });
    floatText(`+${amount} HP`, '#a7f0ae');
    message = `${healer.name} restores ${amount} HP to the living party. `;
  } else {
    brace = true;
    living.forEach(member => { playActorAction(member.mesh, /Sword_Block|Shield_OneShot|Idle_Shield_Loop/i); flashActor(member.mesh, 0x9fc8ff, 0.16); });
    floatText('GUARD', '#b8d5ff');
    message = 'The party braces to reduce the incoming hit. ';
  }

  if (!alive().length) return loseBattle();
  if (enemyChanged) {
    turnResolving = false;
    state.battle.turn = (state.battle.turn || 1) + 1;
    planEnemyIntent(currentEnemy());
    saveGame();
    return battleMenu(`${message}${currentEnemy().name} has a moment to telegraph its move. Choose your response.`);
  }
  if (state.battle.intent) state.battle.intent.braceScale = brace ? braceScale : 1;
  turnResolving = true;
  updateHUD();
  battleMenu(`${message}${currentEnemy().name} prepares to strike…`);
  scheduleEnemyTurn(() => {
    const activeEnemy = currentEnemy();
    const targets = alive();
    if (!state.battle || !activeEnemy) { turnResolving = false; return; }
    if (!targets.length) { turnResolving = false; return loseBattle(); }
    const target = enemyIntentTarget() || targets[Math.floor(Math.random() * targets.length)];
    playActorAction(enemyMesh, /Sword_Attack|Sword_Regular_A|Melee_Hook|Punch_Jab/i);
    playActorAction(target.mesh, /Hit_Chest|Hit_Head|Hit_Knockback/i);
    const heavyAttack = state.battle.intent?.attack === 'heavy';
    const targetPosition = new THREE.Vector3(target.mesh.position.x, target.mesh.position.y + 1, target.mesh.position.z);
    spawnImpact(targetPosition, heavyAttack ? 0xff795f : 0xffb38a, heavyAttack ? 24 : 12, heavyAttack ? 1.45 : 0.9);
    flashActor(target.mesh, heavyAttack ? 0xff715b : 0xffaa91, 0.18);
    let incoming = Math.round(activeEnemy.atk * (0.78 + Math.random() * 0.22));
    if (heavyAttack) incoming = Math.ceil(incoming * 1.55);
    if (weakenedEnemy === activeEnemy || state.battle.intent?.weakened) incoming = Math.ceil(incoming * 0.75);
    if (target.guard) incoming = Math.ceil(incoming * 0.72);
    if (brace) incoming = Math.max(1, Math.ceil(incoming * braceScale));
    target.hp = Math.max(0, target.hp - incoming);
    const perfectBrace = heavyAttack && brace;
    if (perfectBrace) {
      activeEnemy.staggered = true;
      state.stats.heavyParries = (state.stats.heavyParries || 0) + 1;
      const focusBefore = state.focus;
      state.focus = Math.min(5, state.focus + 1);
      toast(state.focus > focusBefore ? 'Heavy strike parried · foe staggered · +1 Focus' : 'Heavy strike parried · foe staggered');
      playSfx('parry');
      if (state.focus > focusBefore) spawnFloatingNumber(targetPosition.clone().add(new THREE.Vector3(0, 0.5, 0)), '+1 Focus · PARRY', 'reward');
      spawnImpact(targetPosition, 0xc8a5ff, 28, 1.4);
    }
    spawnFloatingNumber(targetPosition, `−${incoming}`, heavyAttack ? 'critical' : 'damage');
    floatText(`${heavyAttack ? 'HEAVY ' : ''}-${incoming} HP`, heavyAttack ? '#ff8c73' : '#ffaaa0');
    triggerImpactFeedback(heavyAttack);
    playSfx(heavyAttack ? 'heavy' : 'enemyHit');
    message += `${activeEnemy.name} ${heavyAttack ? 'lands a heavy strike on' : 'hits'} ${target.name} for ${incoming} damage.${perfectBrace ? ' Your guard staggers the foe!' : ''}${target.hp === 0 ? ` ${target.name} is down!` : ''}`;
    updateHUD();
    if (!alive().length) { turnResolving = false; return loseBattle(); }
    turnResolving = false;
    state.battle.turn = (state.battle.turn || 1) + 1;
    planEnemyIntent(currentEnemy());
    saveGame();
    battleMenu(`${message} Your turn.`);
  }, state.runSeconds < 30 ? 240 : 320);
}
function awardExperience(amount) {
  const leveled = [];
  state.party.forEach(member => {
    if (member.hp <= 0) return;
    member.xp = (member.xp || 0) + amount;
    while (member.xp >= (member.level || 1) * 22) {
      member.xp -= (member.level || 1) * 22;
      member.level = (member.level || 1) + 1;
      member.atk += 1;
      member.maxHp += 4;
      member.hp = Math.min(member.maxHp, member.hp + 4);
      leveled.push(`${member.name} reached Lv ${member.level}`);
    }
  });
  return leveled;
}
function winBattle() {
  const battle = state.battle;
  const defeated = battle.enemies;
  const reward = defeated.reduce((total, enemy) => total + (Number(enemy.gold) || 0), 0);
  const xp = defeated.reduce((total, enemy) => total + (Number(enemy.xp) || 0), 0);
  const xpAwards = alive().map(member => ({ name: member.name, amount: xp }));
  state.lastBattleXp = xpAwards;
  state.gold += reward;
  state.stats.battlesWon++;
  state.stats.foesDefeated += defeated.length;
  state.stats.goldCollected += reward;
  const levels = awardExperience(xp);
  state.lastBattleLevels = levels;
  state.stats.levelUps += levels.length;
  state.battle = null;
  state.done = true;
  if (enemyMesh) { clearActor(enemyMesh); enemyMesh = null; }
  if (currentPlace().boss && state.index === PLACES.length - 1) {
    spawnImpact(new THREE.Vector3(0, 1.8, -state.index * SPACING), 0xffdf9a, 72, 1.8);
    state.won = true;
    saveGame();
    play(victorySfx);
    playSfx('victory');
    floatText('THE DAWN RETURNS', '#ffe6a1');
    return victoryPanel();
  }
  playSfx('reward');
  const xpSummary = xpAwards.map(({ name, amount }) => `${name} +${amount} XP`).join(' · ');
  const rewardText = `${reward ? `The party collects ${reward} gold. ` : ''}XP gained: ${xpSummary || 'none'}.${levels.length ? ` Level-ups: ${levels.join(' · ')}.` : ''}`;
  floatText(reward ? `+${reward} GOLD` : 'ENCOUNTER CLEARED');
  saveGame();
  completePlace(`${currentPlace().name} is safe. ${rewardText}`);
}
function formatRunTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = total % 60;
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}` : `${minutes}:${String(remainder).padStart(2, '0')}`;
}
function continueExploring() {
  const firstPostDragonStop = PLACES.findIndex(place => place.landmark === 'cinderfall');
  state.won = false;
  state.wasDefeated = false;
  state.battle = null;
  state.index = Math.max(0, firstPostDragonStop);
  state.done = false;
  state.lastMessage = '';
  ui.endOverlay.hidden = true;
  ui.panel.style.display = '';
  gameStarted = true;
  gamePaused = false;
  saveGame();
  refreshPlace();
  arrive();
  toast('The road beyond the dragon remains open');
}
function victoryPanel() {
  ui.combat.style.display = 'none';
  ui.panel.style.display = 'none';
  ui.pauseOverlay.hidden = true;
  ui.endOverlay.hidden = false;
  gameStarted = ui.startOverlay.hidden;
  gamePaused = false;
  ui.endStats.replaceChildren();
  ui.endParty.replaceChildren();
  for (const [label, value] of [
    ['Stops resolved', `${PLACES.length} / ${PLACES.length}`], ['Journey time', formatRunTime(state.runSeconds)],
    ['Battles won', state.stats.battlesWon], ['Foes defeated', state.stats.foesDefeated], ['Allies recruited', state.stats.alliesRecruited],
    ['Gold earned', state.stats.goldCollected], ['Upgrades forged', state.stats.upgrades], ['Heavy parries', state.stats.heavyParries || 0],
  ]) {
    const card = document.createElement('div');
    card.className = 'run-stat';
    const valueNode = document.createElement('strong');
    valueNode.textContent = String(value);
    const labelNode = document.createElement('span');
    labelNode.textContent = label;
    card.append(valueNode, labelNode);
    ui.endStats.appendChild(card);
  }
  const finalXp = (state.lastBattleXp || []).map(({ name, amount }) => `${name} +${amount} XP`).join(' · ');
  const levels = (state.lastBattleLevels || []).join(' · ');
  ui.endFinal.textContent = [finalXp ? `Final battle XP: ${finalXp}` : '', levels ? `Level-ups: ${levels}` : ''].filter(Boolean).join('  ·  ');
  state.party.forEach(member => {
    const card = document.createElement('article');
    card.className = 'run-companion';
    const name = document.createElement('strong');
    name.textContent = `${member.name} · Lv ${member.level || 1}`;
    const xpNeeded = (member.level || 1) * 22;
    const meta = document.createElement('span');
    meta.textContent = `${member.role || 'VANGUARD'} · ${Math.max(0, member.hp)} / ${member.maxHp} HP · ${member.atk} ATK · ${member.xp || 0} / ${xpNeeded} XP`;
    card.append(name, meta);
    ui.endParty.appendChild(card);
  });
}
function loseBattle() {
  state.battle = null;
  state.wasDefeated = true;
  if (enemyMesh) { clearActor(enemyMesh); enemyMesh = null; }
  updateHUD();
  saveGame();
  defeatPanel();
}
function defeatPanel() {
  showPanel('The road is not over', 'The party has fallen, but the old road gives you one more chance. Rise restored and face the encounter again.', [
    { icon: '↻', label: 'Rise and try again', detail: 'Restore the party and retry this encounter', primary: true, onPick: () => {
      state.party.forEach(member => { member.hp = member.maxHp; if (member.maxCharges) member.charges = member.maxCharges; });
      state.done = false;
      state.wasDefeated = false;
      saveGame();
      arrive();
    } },
  ], 'A SETBACK, NOT THE END');
}
function resetGame() {
  if (enemyTurnTimer !== null) window.clearTimeout(enemyTurnTimer);
  enemyTurnTimer = null;
  pendingEnemyTurnCallback = null;
  enemyTurnRemaining = 0;
  turnResolving = false;
  hitStopRemaining = 0;
  shake = 0;
  if (enemyMesh) { clearActor(enemyMesh); enemyMesh = null; }
  if (npcMesh) { clearActor(npcMesh); npcMesh = null; }
  state.party.forEach(member => clearActor(member.mesh));
  const fresh = makeFreshState();
  Object.assign(state, fresh);
  state.party[0].mesh = makeActor('hero', 1.8);
  heroPos.set(-0.65, GROUND_Y, 1.25);
  gameStarted = true;
  gamePaused = false;
  ui.startOverlay.hidden = true;
  ui.pauseOverlay.hidden = true;
  ui.endOverlay.hidden = true;
  ui.panel.style.display = '';
  saveGame();
  arrive();
  toast('A new journey begins');
}
function confirmStartOver() {
  if (window.confirm('Start a new journey? Your saved party and progress will be replaced.')) resetGame();
}
document.getElementById('restart').addEventListener('click', confirmStartOver);

if (state.won) victoryPanel();
else if (state.battle) {
  refreshPlace();
  battleMenu('Your encounter is ready to continue.');
} else arrive();
ui.startContinue.textContent = hasRunProgress() ? 'Continue journey' : 'Begin journey';
ui.startNew.hidden = !hasRunProgress();
ui.startOverlay.hidden = false;
ui.pauseOverlay.hidden = true;

const timer = new THREE.Timer();
const lookTarget = new THREE.Vector3(0, GROUND_Y, -state.index * SPACING);
const cameraGoal = new THREE.Vector3();
camera.position.copy(lookTarget).add(camOffset);
camera.lookAt(lookTarget);
let elapsed = 0;
let idleRenderAccumulator = 0;
renderer.setAnimationLoop(time => {
  timer.update(time);
  const frameDelta = Math.min(timer.getDelta(), 0.05);
  const staticView = !gameStarted || gamePaused || state.won;
  if (staticView) {
    idleRenderAccumulator += frameDelta;
    if (idleRenderAccumulator < 0.05) return;
    idleRenderAccumulator = 0;
  } else idleRenderAccumulator = 0;
  let dt = 0;
  if (gameStarted && !gamePaused && !state.won) {
    if (hitStopRemaining > 0) hitStopRemaining = Math.max(0, hitStopRemaining - frameDelta);
    else {
      dt = frameDelta;
      state.runSeconds += dt;
    }
  }
  elapsed += dt;
  actorMixers.forEach(({ mixer }) => mixer.update(dt));
  allActors.forEach(actor => updateActorFlash(actor, dt));
  for (const lantern of lanternLights) {
    if (Math.abs(lantern.z - heroPos.z) < 24) {
      lantern.light.intensity = lantern.base * (0.88 + Math.sin(elapsed * 5.4 + lantern.phase) * 0.08 + Math.sin(elapsed * 8.1 + lantern.phase * 0.7) * 0.04);
    }
  }
  for (const { light, position } of sceneryLights) {
    light.visible = Math.abs(position.z - heroPos.z) < 27 && Math.abs(position.x - heroPos.x) < 18;
  }
  for (let i = 0; i < state.party.length; i++) {
    const member = state.party[i];
    const row = Math.floor((i + 1) / 2);
    const side = i === 0 ? -0.65 : (i % 2 ? 0.75 : -1.75);
    const targetZ = heroPos.z + (i === 0 ? 0 : row * 0.8);
    member.mesh.position.x += (heroPos.x + side - member.mesh.position.x) * (1 - Math.exp(-4.2 * dt));
    member.mesh.position.z += (targetZ - member.mesh.position.z) * (1 - Math.exp(-4.2 * dt));
    member.mesh.position.y = GROUND_Y + Math.abs(Math.sin(elapsed * 4.1 + i * 1.6)) * 0.045;
    const focusTarget = enemyMesh || npcMesh;
    const facingX = focusTarget ? focusTarget.position.x - member.mesh.position.x : 0;
    const facingZ = focusTarget ? focusTarget.position.z - member.mesh.position.z : -3;
    member.mesh.rotation.y = Math.atan2(facingX, facingZ);
    member.mesh.visible = member.hp > 0;
  }
  if (npcMesh) {
    npcMesh.rotation.y = Math.atan2(heroPos.x - npcMesh.position.x, heroPos.z - npcMesh.position.z);
  }
  if (enemyMesh) {
    enemyMesh.position.y = GROUND_Y + Math.abs(Math.sin(elapsed * 2.8)) * 0.07;
    enemyMesh.rotation.y = Math.atan2(heroPos.x - enemyMesh.position.x, heroPos.z - enemyMesh.position.z);
    if (hitFlash > 0) {
      enemyMesh.position.x = 1.05 + Math.sin(elapsed * 75) * hitFlash * 0.42;
      hitFlash = Math.max(0, hitFlash - dt);
    } else enemyMesh.position.x += (1.05 - enemyMesh.position.x) * (1 - Math.exp(-15 * dt));
  }
  nodes.forEach((node, i) => {
    if (i === state.index) node.ring.scale.setScalar(1 + Math.sin(elapsed * 2.7) * 0.045);
  });
  if (dt > 0 && Math.floor(elapsed * 30) !== Math.floor((elapsed - dt) * 30)) {
    const positions = sparkleGeometry.attributes.position;
    for (let i = 0; i < sparkleCount; i++) {
      const [x, y, z, phase] = sparkleBase[i];
      if (Math.abs(z - heroPos.z) > 27) continue;
      positions.setXYZ(i, x + Math.sin(elapsed * 0.48 + phase) * 0.14, y + Math.sin(elapsed * 1.2 + phase) * 0.16, z + Math.sin(elapsed * 0.31 + phase) * 0.12);
    }
    positions.needsUpdate = true;
  }
  let impactUpdated = false;
  for (let i = 0; i < impactParticleCount; i++) {
    const particle = impactParticles[i];
    if (particle.life <= 0) continue;
    particle.life = Math.max(0, particle.life - dt);
    const offset = i * 3;
    if (particle.life <= 0) {
      impactPositions[offset] = 0; impactPositions[offset + 1] = -100; impactPositions[offset + 2] = 0;
      impactColors[offset] = 0; impactColors[offset + 1] = 0; impactColors[offset + 2] = 0;
    } else {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.z += particle.vz * dt;
      particle.vy -= 4.2 * dt;
      particle.vx *= 1 - dt * 0.75;
      particle.vz *= 1 - dt * 0.75;
      const fade = particle.life / particle.maxLife;
      impactPositions[offset] = particle.x; impactPositions[offset + 1] = particle.y; impactPositions[offset + 2] = particle.z;
      impactColors[offset] = particle.r * fade; impactColors[offset + 1] = particle.g * fade; impactColors[offset + 2] = particle.b * fade;
    }
    impactUpdated = true;
  }
  if (impactUpdated) {
    impactGeometry.attributes.position.needsUpdate = true;
    impactGeometry.attributes.color.needsUpdate = true;
  }
  lookTarget.lerp(cameraGoal.set(0, GROUND_Y, heroPos.z - 1.2), 1 - Math.exp(-2.2 * dt));
  cameraGoal.copy(lookTarget).add(camOffset);
  camera.position.lerp(cameraGoal, 1 - Math.exp(-2.4 * dt));
  if (shake > 0) {
    shake = Math.max(0, shake - dt * 3.6);
    camera.position.x += Math.sin(elapsed * 68) * shake * 0.16;
    camera.position.y += Math.sin(elapsed * 47 + 0.8) * shake * 0.07;
  }
  camera.lookAt(lookTarget);
  const lightCycle = elapsed * 0.16;
  sun.position.set(lookTarget.x + 15 * Math.cos(lightCycle), 21 + Math.sin(lightCycle * 0.7) * 1.8, lookTarget.z + 8 + 6 * Math.sin(lightCycle));
  sun.intensity = 2.35 + Math.sin(lightCycle * 0.8) * 0.18;
  sun.target.position.copy(lookTarget);
  if (renderer.shadowMap.enabled && Math.floor(elapsed * 15) !== Math.floor((elapsed - dt) * 15)) sun.shadow.needsUpdate = true;
  rimLight.position.set(lookTarget.x - 11, 12, lookTarget.z - 9);
  fill.position.set(lookTarget.x - 9, 8, lookTarget.z - 10);
  renderer.render(scene, camera);
});
