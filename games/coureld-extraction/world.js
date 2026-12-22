import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const mat = (color, emissive = 0x000000, intensity = 0) => new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.14, emissive, emissiveIntensity: intensity });
const stone = mat(0x273941);
const dark = mat(0x10252d);
const teal = mat(0x356169);
const orange = mat(0xff9b38, 0xff6a11, 0.38);
const purple = mat(0x71349d, 0x6f17c9, 0.42);
const glow = mat(0x6dc9ba, 0x3caea8, 0.35);
const geo = {
    box: new THREE.BoxGeometry(1, 1, 1),
    sphere: new THREE.SphereGeometry(1, 12, 8),
    cone: new THREE.ConeGeometry(1, 1, 6)
};
const loader = new GLTFLoader();
const models = new Map();
const modelPaths = {
    scout: 'assets/models/coureld-scout.glb',
    sniper: 'assets/models/coureld-scout.glb',
    general: 'assets/models/coureld-general.glb',
    boss: 'assets/models/coureld-general.glb'
};

export function loadModels(onReady) {
    const paths = [...new Set(Object.values(modelPaths))];
    const schedule = callback => {
        if ('requestIdleCallback' in window) window.requestIdleCallback(callback, { timeout: 1400 });
        else window.setTimeout(callback, 180);
    };
    const loadNext = () => {
        const path = paths.shift();
        if (!path) return;
        loader.load(path, gltf => {
            models.set(path, gltf);
            onReady();
            schedule(loadNext);
        }, undefined, () => {
            console.warn('Using fallback for', path);
            schedule(loadNext);
        });
    };
    schedule(loadNext);
}

function box(parent, material, x, y, z, sx, sy, sz) {
    const mesh = new THREE.Mesh(geo.box, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
}

export function createVisual(type, height = 2.2) {
    const root = new THREE.Group();
    const human = ['leader', 'twin', 'bomber', 'nova', 'nix'].includes(type);
    const tint = human ? orange : purple;
    const coat = type === 'leader' ? mat(0x235a68) : type === 'bomber' ? mat(0x334657) : type === 'nova' ? mat(0x642d61) : type === 'nix' ? mat(0x263c55) : type === 'twin' ? mat(0x30505b) : dark;
    const skin = mat(type === 'bomber' ? 0xe9cba9 : 0xe7b7a1);
    const hair = mat(type === 'nova' ? 0xf05ab5 : type === 'nix' ? 0xdce9e8 : type === 'leader' ? 0xc8dbe0 : type === 'bomber' ? 0xebeff0 : 0x182e3d);
    const accent = type === 'nova' ? mat(0xff67cb, 0xd52f9d, 0.75) : type === 'nix' ? mat(0x70f5e5, 0x19cabc, 0.7) : orange;
    const torso = box(root, coat, 0, height * 0.56, 0, type === 'bomber' ? 0.91 : 0.72, height * 0.42, 0.48);
    box(root, dark, -0.21, height * 0.17, 0, 0.22, height * 0.31, 0.27);
    box(root, dark, 0.21, height * 0.17, 0, 0.22, height * 0.31, 0.27);
    box(root, coat, -0.46, height * 0.55, 0, 0.2, height * 0.37, 0.22);
    box(root, coat, 0.46, height * 0.55, 0, 0.2, height * 0.37, 0.22);
    const face = new THREE.Mesh(geo.sphere, human ? skin : tint);
    face.scale.set(0.28, 0.32, 0.25);
    face.position.set(0, height * 0.87, 0.035);
    root.add(face);
    const hairstyle = new THREE.Mesh(geo.sphere, hair);
    hairstyle.scale.set(type === 'bomber' ? 0.32 : 0.29, 0.2, 0.27);
    hairstyle.position.set(0, height * 0.98, -0.035);
    root.add(hairstyle);
    if (human) {
        box(root, accent, 0, height * 0.55, 0.255, 0.34, 0.1, 0.055);
        box(root, dark, 0.3, height * 0.59, 0.39, type === 'bomber' ? 0.23 : 0.13, 0.13, type === 'bomber' ? 0.92 : 0.77);
        box(root, dark, 0.3, height * 0.55, 0.86, 0.1, 0.16, 0.24);
        if (type === 'bomber') {
            box(root, hair, 0, height * 0.79, 0.27, 0.31, 0.08, 0.09);
            box(root, orange, -0.39, height * 0.58, -0.31, 0.34, 0.42, 0.25);
        } else if (type === 'leader') {
            box(root, hair, -0.23, height * 0.74, -0.04, 0.17, 0.5, 0.2);
        } else if (type === 'nova') {
            box(root, accent, -0.34, height * 0.68, 0.12, 0.23, 0.2, 0.29);
            box(root, accent, 0.34, height * 0.68, 0.12, 0.23, 0.2, 0.29);
            box(root, accent, -0.34, height * 0.5, 0.68, 0.13, 0.1, 0.42);
            box(root, dark, -0.34, height * 0.5, 0.94, 0.1, 0.08, 0.22);
            box(root, dark, 0.34, height * 0.5, 0.64, 0.13, 0.1, 0.36);
            box(root, accent, 0.34, height * 0.5, 0.87, 0.1, 0.08, 0.2);
            box(root, accent, 0.17, height * 0.87, 0.24, 0.36, 0.08, 0.065);
        } else if (type === 'nix') {
            box(root, accent, 0, height * 0.88, 0.265, 0.42, 0.085, 0.055);
            box(root, dark, 0.4, height * 0.58, 0.64, 0.19, 0.15, 0.86);
            box(root, accent, 0.4, height * 0.58, 1.12, 0.09, 0.09, 0.42);
            box(root, dark, 0.4, height * 0.71, 0.52, 0.25, 0.11, 0.24);
            box(root, accent, 0.4, height * 0.72, 0.52, 0.13, 0.08, 0.12);
            box(root, accent, -0.36, height * 0.69, 0.12, 0.2, 0.18, 0.25);
        }
    } else {
        box(root, purple, 0, height * 0.89, 0.29, 0.4, 0.1, 0.06);
        box(root, purple, 0, height * 0.53, 0.28, 0.32, 0.13, 0.05);
    }
    const path = modelPaths[type];
    const gltf = models.get(path);
    if (gltf) {
        root.clear();
        const visual = clone(gltf.scene);
        const bounds = new THREE.Box3().setFromObject(visual);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const scale = height / Math.max(size.y, 0.1);
        visual.scale.setScalar(scale);
        visual.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
        visual.traverse(child => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });
        root.add(visual);
        if (gltf.animations.length) {
            const mixer = new THREE.AnimationMixer(visual);
            const idle = gltf.animations.find(clip => /idle/i.test(clip.name)) || gltf.animations[0];
            mixer.clipAction(idle).play();
            root.userData.mixer = mixer;
        }
    }
    return root;
}

export function createRing(radius, color, opacity = 0.88) {
    const ring = new THREE.Mesh(
        new THREE.RingGeometry(radius - 0.12, radius, 96),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.11;
    return ring;
}

export function createPickup(color) {
    const group = new THREE.Group();
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.48), mat(color, color, 0.75));
    crystal.position.y = 0.95;
    crystal.castShadow = true;
    group.add(crystal);
    const halo = createRing(0.85, color, 0.45);
    halo.position.y = 0.08;
    group.add(halo);
    group.userData.crystal = crystal;
    return group;
}

function seeded(seed) {
    let value = seed;
    return () => {
        value = (value * 1664525 + 1013904223) >>> 0;
        return value / 4294967296;
    };
}

export function makeEnvironment(scene, renderer) {
    const obstacles = [];
    const rand = seeded(6219);
    scene.fog = new THREE.FogExp2(0x0a1d28, 0.008);
    scene.add(new THREE.HemisphereLight(0x91c6d0, 0x1d2234, 2.05));
    const moon = new THREE.DirectionalLight(0xb0d8e2, 2.1);
    moon.position.set(-35, 75, 30);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.camera.left = -95;
    moon.shadow.camera.right = 95;
    moon.shadow.camera.top = 95;
    moon.shadow.camera.bottom = -95;
    moon.shadow.bias = -0.00025;
    scene.add(moon);
    const groundMaterial = mat(0x426269);
    const tile = document.createElement('canvas');
    tile.width = tile.height = 256;
    const context = tile.getContext('2d');
    context.fillStyle = '#345259';
    context.fillRect(0, 0, 256, 256);
    const grain = seeded(3197);
    for (let i = 0; i < 1250; i++) {
        const x = grain() * 256;
        const y = grain() * 256;
        context.fillStyle = grain() > 0.5 ? '#45636a' : '#253f47';
        context.globalAlpha = 0.12 + grain() * 0.23;
        context.fillRect(x, y, 1 + grain() * 3, 1 + grain() * 2);
    }
    context.globalAlpha = 1;
    const texture = new THREE.CanvasTexture(tile);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(20, 20);
    groundMaterial.map = texture;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const roadMaterial = new THREE.MeshStandardMaterial({ color: 0x2b464b, roughness: 1 });
    for (const [x, z, sx, sz] of [[0, 0, 8, 178], [0, 0, 178, 7], [-43, -41, 6, 83], [42, 35, 6, 93]]) {
        box(scene, roadMaterial, x, 0.018, z, sx, 0.025, sz);
    }
    for (let i = 0; i < 18; i++) {
        const x = (rand() - 0.5) * 157;
        const z = (rand() - 0.5) * 157;
        if ((Math.abs(x) < 13 && Math.abs(z) < 13) ||
            [[-62, -54], [60, -48], [3, 64], [-48, 48], [39, 58], [-22, -61]].some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 13)) {
            continue;
        }
        const width = 3 + rand() * 5;
        const depth = 2.5 + rand() * 5;
        const height = 1.5 + rand() * 3.2;
        const group = new THREE.Group();
        group.position.set(x, 0, z);
        box(group, stone, 0, height / 2, 0, width, height, depth);
        box(group, dark, 0, height + 0.1, 0, width + 0.28, 0.2, depth + 0.28);
        box(group, rand() > 0.5 ? orange : glow, 0, height * 0.7, depth / 2 + 0.035, 0.65, 0.14, 0.04);
        scene.add(group);
        obstacles.push({ x, z, width: width + 1.3, depth: depth + 1.3 });
    }
    const scrapBatches = new Map();
    const transform = new THREE.Object3D();
    for (let i = 0; i < 105; i++) {
        const x = (rand() - 0.5) * 169;
        const z = (rand() - 0.5) * 169;
        if (Math.abs(x) < 12 && Math.abs(z) < 12) continue;
        const height = 0.25 + rand() * 0.85;
        const shape = rand() > 0.75 ? 'cone' : 'box';
        const materialKey = rand() > 0.6 ? 'teal' : 'stone';
        const cell = `${x >= 0 ? 1 : 0}:${z >= 0 ? 1 : 0}`;
        const key = `${cell}:${shape}:${materialKey}`;
        if (!scrapBatches.has(key)) scrapBatches.set(key, { cell, shape, materialKey, transforms: [] });
        transform.position.set(x, height * 0.4, z);
        transform.scale.set(0.4 + rand(), height, 0.35 + rand());
        transform.rotation.set(0, rand() * 6.28, 0);
        transform.updateMatrix();
        scrapBatches.get(key).transforms.push(transform.matrix.clone());
    }
    for (const batch of scrapBatches.values()) {
        const mesh = new THREE.InstancedMesh(geo[batch.shape], batch.materialKey === 'teal' ? teal : stone, batch.transforms.length);
        batch.transforms.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
        mesh.instanceMatrix.needsUpdate = true;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.computeBoundingBox();
        mesh.computeBoundingSphere();
        scene.add(mesh);
    }
    for (let i = 0; i < 12; i++) {
        const x = (rand() - 0.5) * 155;
        const z = (rand() - 0.5) * 155;
        box(scene, dark, x, 2.4, z, 0.27, 4.8, 0.27);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), i % 3 ? glow : purple);
        lamp.position.set(x, 4.8, z);
        scene.add(lamp);
    }
    const border = createRing(87, 0x3ca69c, 0.25);
    border.scale.z = 1;
    scene.add(border);
    const sky = new THREE.TextureLoader().load('assets/dead-air-sky.webp', texture => {
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
        scene.background = texture;
        scene.environment = texture;
    });
    return { obstacles, sky };
}

export function makeLandmark(scene, obstacles, spec) {
    const { x, z, kind, name, site } = spec;
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    scene.add(root);
    const rust = mat(0x66504b);
    const wreck = mat(0x38505a);
    const pale = mat(0x9db5b3);
    const amber = mat(0xe5ad58, 0xe99928, 0.65);
    const addSolid = (material, px, py, pz, sx, sy, sz, tilt = 0) => {
        const mesh = box(root, material, px, py, pz, sx, sy, sz);
        mesh.rotation.z = tilt;
        obstacles.push({ x: x + px, z: z + pz, width: sx + 0.25, depth: sz + 0.25 });
        return mesh;
    };
    if (kind === 'lab') {
        addSolid(stone, -6.6, 1.7, -2, 1, 3.4, 6, -0.34);
        addSolid(stone, 6.7, 1.05, -2, 1.1, 2.1, 5.5, 0.45);
        addSolid(wreck, -3.8, 0.85, 6.2, 5, 1.7, 1.1, 0.25);
        addSolid(stone, 3.8, 1.9, 6.4, 4.1, 3.8, 1.1, -0.32);
        box(root, pale, -3.6, 1.05, 5.5, 2.7, 0.12, 0.1);
        for (let i = 0; i < 5; i++) {
            const rubble = box(root, i % 2 ? rust : teal, -7 + i * 3.3, 0.25, 8.5, 1.15, 0.5, 1.2);
            rubble.rotation.y = i * 0.62;
        }
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.3, 10, 1, true), mat(0x3e8792, 0x247b83, 0.28));
        tube.position.set(-7.3, 1.2, 6.4);
        tube.rotation.z = 0.35;
        root.add(tube);
    } else if (kind === 'chapel') {
        addSolid(stone, -6.4, 2.8, 5.5, 2.4, 5.6, 2.6);
        addSolid(stone, 5.4, 1.2, 5.7, 1.1, 2.4, 6);
        box(root, dark, -6.4, 5.9, 5.5, 3.4, 0.32, 3.4).rotation.z = 0.2;
        box(root, pale, -6.4, 7.9, 5.5, 0.22, 3.7, 0.22);
        box(root, pale, -6.4, 8.7, 5.5, 1.6, 0.2, 0.22);
        box(root, purple, -6.4, 7.1, 5.7, 0.48, 0.48, 0.48);
        box(root, dark, 0, 0.08, 6, 9, 0.15, 5.8);
        for (const px of [-3.5, 3.5]) {
            box(root, stone, px, 1.3, 8.5, 0.8, 2.6, 0.8);
            box(root, glow, px, 2.7, 8.5, 0.3, 0.4, 0.3);
        }
    } else {
        for (const [px, pz, angle] of [[-7, 5.5, -0.2], [5.7, 7, 0.28], [-1.2, 10.8, 0.08]]) {
            const vehicle = new THREE.Group();
            vehicle.position.set(px, 0.35, pz);
            vehicle.rotation.y = angle;
            box(vehicle, wreck, 0, 0.55, 0, 2.5, 1.4, 5.2);
            box(vehicle, rust, 0, 1.5, -1.2, 2.3, 0.6, 2.4);
            box(vehicle, dark, 0, 1.08, 2.67, 1.5, 0.68, 0.12);
            for (const wx of [-1.32, 1.32]) {
                for (const wz of [-1.65, 1.65]) {
                    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.25, 10), dark);
                    wheel.rotation.z = Math.PI / 2;
                    wheel.position.set(wx, 0.18, wz);
                    vehicle.add(wheel);
                }
            }
            root.add(vehicle);
            obstacles.push({ x: x + px, z: z + pz, width: 3.3, depth: 6.1 });
        }
        for (let i = 0; i < 4; i++) {
            box(root, rust, -6 + i * 3.6, 0.3, -6.5, 1.3, 0.6, 1.3).rotation.y = i * 0.3;
        }
    }
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 2, 0.5, 8), dark);
    base.position.y = 0.27;
    base.receiveShadow = true;
    root.add(base);
    box(root, rust, 0, 0.9, 0, 1.9, 0.9, 1.45);
    const lid = box(root, amber, 0, 1.49, 0, 2.13, 0.28, 1.65);
    const lock = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), amber);
    lock.position.set(0, 1.9, 0);
    root.add(lock);
    const ring = createRing(2.6, 0xffc06c, 0.82);
    ring.position.y = 0.14;
    root.add(ring);
    const light = new THREE.PointLight(0xffb85f, 3, 8);
    light.position.y = 2.2;
    root.add(light);

    const sign = document.createElement('canvas');
    sign.width = 512;
    sign.height = 128;
    const ctx = sign.getContext('2d');
    ctx.fillStyle = '#071b27e8';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#efbc6c';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 506, 122);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#83e2d7';
    ctx.font = 'bold 25px sans-serif';
    ctx.fillText(site, 256, 49);
    ctx.fillStyle = '#ffd18b';
    ctx.font = 'bold 33px sans-serif';
    ctx.fillText(name, 256, 95);
    const signTexture = new THREE.CanvasTexture(sign);
    signTexture.colorSpace = THREE.SRGBColorSpace;
    const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTexture, transparent: true, depthTest: false }));
    marker.position.set(0, kind === 'chapel' ? 10.5 : 5.1, 0);
    marker.scale.set(7.7, 1.93, 1);
    root.add(marker);
    return { ring, light, lid, marker };
}

export function makeBeacon(scene, x, z, index) {
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.3, 0.22, 12), dark);
    pad.position.y = 0.12;
    root.add(pad);
    const ring = createRing(3.5, 0x65e4d3, 0.85);
    ring.position.y = 0.28;
    root.add(ring);
    box(root, stone, 0, 1.1, 0, 0.4, 2.2, 0.4);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 8), glow);
    bulb.position.y = 2.35;
    root.add(bulb);
    const light = new THREE.PointLight(0x6debd7, 14, 12);
    light.position.y = 2.5;
    root.add(light);
    const scooter = new THREE.Group();
    scooter.position.set(1.5, 0.45, 0.15);
    scooter.rotation.y = -0.3;
    scooter.visible = false;
    const pink = mat(0xf66db0, 0xec419e, 0.65);
    const paleScooterMetal = mat(0xb0c3c8);
    box(scooter, pink, 0, 0.65, 0, 0.43, 0.28, 1.75).rotation.z = 0.1;
    box(scooter, dark, 0, 1.0, 0.1, 0.53, 0.1, 0.62);
    box(scooter, paleScooterMetal, 0, 1.25, -0.72, 0.12, 1.15, 0.12).rotation.x = 0.2;
    box(scooter, paleScooterMetal, 0, 1.78, -0.83, 0.87, 0.11, 0.12);
    for (const wheelZ of [-0.73, 0.73]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.18, 12), dark);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(0, 0.33, wheelZ);
        scooter.add(wheel);
    }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.27), mat(0xffe4a0, 0xffa8d2, 0.8));
    star.position.set(0, 1.2, 0.85);
    scooter.add(star);
    root.add(scooter);
    scene.add(root);
    return { x, z, index, root, ring, bulb, light, scooter, openMaterial: glow, closedMaterial: dark, closeAt: [110, 175, 240][index], name: ['NORTH DOCK', 'EAST RELAY', 'OLD CHAPEL'][index] };
}
