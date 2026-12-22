import * as THREE from 'three';
import { createVisual, createRing, createPickup, makeBeacon, makeLandmark, loadModels } from './world.js';
import { ZONES, STATES, chooseFollowerState } from './squad-ai.js';

const tiers = [
    { name: 'COMMON', color: 0xaab6bd, value: 50 },
    { name: 'RARE', color: 0x429dfb, value: 140 },
    { name: 'EPIC', color: 0xb474fc, value: 380 },
    { name: 'LEGENDARY', color: 0xffc44e, value: 950 },
    { name: 'UNMATCHED', color: 0xff47ad, value: 2500 }
];
const types = {
    scout: { hp: 48, damage: 6, ring: 4.1, rate: 1.25, speed: 3.4, tier: 1, label: 'SCOUT' },
    militia: { hp: 62, damage: 5, ring: 4.6, rate: 1.6, speed: 2.7, tier: 0, label: 'MILITIA' },
    sniper: { hp: 70, damage: 15, ring: 8.1, rate: 2.9, speed: 1.7, tier: 2, label: 'SNIPER' },
    general: { hp: 235, damage: 13, ring: 6.4, rate: 1.5, speed: 2.3, tier: 3, label: 'GENERAL' },
    boss: { hp: 470, damage: 18, ring: 7.5, rate: 1.4, speed: 1.8, tier: 4, label: 'COURELD WARDEN' }
};
const roster = [
    { name: 'CAPT. VEX', short: 'V', archetype: 'FIELD CAPTAIN', type: 'leader', weapon: 'SERVICE PISTOL', skillLabel: 'STEADY FIRE', hp: 145, damage: 15, rate: 0.54, range: 10.5, offset: [0, 0], composure: 7, panicGain: 0.7, breakdownAt: 72 },
    { name: 'NOVA', short: 'N', archetype: 'PRISM RUNNER', type: 'nova', weaponId: 'nova-prism', weapon: 'PRISM SMG', skillLabel: '4TH SHOT · SPLASH', weaponColor: 0xff62ca, hp: 100, damage: 9, rate: 0.4, range: 9.5, offset: [-1.5, 1.9], composure: 4.2, panicGain: 1.06, breakdownAt: 58 },
    { name: 'NIX', short: 'X', archetype: 'RAIL SNIPER', type: 'nix', weaponId: 'nix-rail', weapon: 'LONGLINE RAIL', skillLabel: '3RD SHOT · PIERCE', weaponColor: 0x78f4e6, hp: 100, damage: 16, rate: 0.78, range: 15, offset: [1.5, 1.9], composure: 7, panicGain: 0.76, breakdownAt: 67 },
    { name: 'GRANDPA G', short: 'G', archetype: 'RETIRED DEMOLITIONS', type: 'bomber', weapon: 'SATCHEL LAUNCHER', skillLabel: 'BLAST RADIUS', hp: 85, damage: 27, rate: 2.2, range: 8, offset: [0, 3.4], composure: 5, panicGain: 1.12, breakdownAt: 60 }
];
const cacheSpecs = [
    { kind: 'lab', name: 'BLACKBOX NINE', site: 'COLLAPSED LAB', x: -48, z: 48, seconds: 5, threat: 'Containment breach · twin scouts', rewards: [2, 2, 1, 1, 0] },
    { kind: 'chapel', name: "SAINT'S STATIC", site: 'CHAPEL RELAY', x: 39, z: 58, seconds: 6, threat: 'Sniper overwatch · relay guard', rewards: [3, 2, 1, 1] },
    { kind: 'convoy', name: 'MOTHERLODE 04', site: 'BURIED CONVOY', x: -22, z: -61, seconds: 5, threat: 'Alarm calls a militia trio', rewards: [3, 2, 1, 1, 0] }
];
const eliteContracts = [
    { id: 'iron-saint', callsign: 'THE IRON SAINT', name: 'MAJOR ODO MARR', x: -70, z: 14, gimmick: 'shield', gimmickLabel: 'ROTATING ENERGY SHIELD', description: 'His cyan shell cycles: absorb fire while it is up, then punish the brief exposed window.', payout: 3200, stats: { hp: 560, damage: 15, ring: 7.2, rate: 1.55, speed: 1.8, tier: 4, label: 'THE IRON SAINT' }, intro: 'eliteIron', clearRadio: 'ironSaintDown', debrief: 'The Iron Saint learned the squad has a very strict return policy.' },
    { id: 'lantern', callsign: 'THE LANTERN', name: 'RELAY KEEPER NARA', x: 72, z: 64, gimmick: 'jammer', gimmickLabel: '15M BEACON JAM FIELD', description: 'A roaming signal field jams any extraction pad it reaches. Lure the keeper away or take them down.', payout: 3500, stats: { hp: 455, damage: 13, ring: 7.5, rate: 1.35, speed: 2.1, tier: 4, label: 'THE LANTERN' }, intro: 'eliteLantern', clearRadio: 'lanternDown', debrief: 'The Lantern went out. For once, the silence was good news.' },
    { id: 'cinder', callsign: 'CINDER SIX', name: 'BOMBARDIER KEST', x: -68, z: -67, gimmick: 'mortar', gimmickLabel: 'TELEGRAPHED MORTAR STRIKES', description: 'Cinder paints the ground before each mortar strike. Keep the squad moving when the red ring appears.', payout: 3300, stats: { hp: 430, damage: 17, ring: 8.2, rate: 2.1, speed: 1.55, tier: 4, label: 'CINDER SIX' }, intro: 'eliteCinder', clearRadio: 'cinderDown', debrief: 'Cinder Six is now a cautionary tale about standing still.' }
];
const lines = {
    start: [['VEX', 'Weapons hot. Wallets hotter. Stay close.'], ['GRANDPA G', 'I packed my good grenades. And biscuits.']],
    loot: [['NOVA', 'This is either valuable or intensely cursed.'], ['NIX', 'Both. The answer is both.'], ['GRANDPA G', 'Back in my day, haunted junk was cheaper.']],
    fight: [['VEX', 'Purple circle! Professional disagreement incoming.'], ['NOVA', 'Prism sights on. Let’s make this problem sparkle.'], ['NIX', 'Target acquired. I have one concise solution.'], ['GRANDPA G', 'I call this one the retirement plan!']],
    extract: [['VEX', 'Pickup called. Everybody act employable.'], ['NOVA', 'A rescue helicopter? In this economy?']],
    danger: [['VEX', 'Keep moving. We are not paid to be brave.'], ['GRANDPA G', 'Speak for yourself, captain. I am not paid at all.']],
    lab: [['NOVA', 'Lab seal cracked. Why is the specimen wearing boots?']],
    chapel: [['VEX', 'Relay is live. Sniper has us in the sermon.']],
    convoy: [['GRANDPA G', 'Convoy alarm! That is not the ice cream van.']],
    cacheOpen: [['NIX', 'Cache is open. The paperwork can wait.'], ['VEX', 'Seal broken. Grab the goods and move.']],
    snack: [['NOVA', 'Cursed snacks! I am faster than my regrets.'], ['GRANDPA G', 'This biscuit is screaming. Delicious.']],
    slip: [['NIX', 'The banana peel has a higher kill count than command.'], ['GRANDPA G', 'Classic maneuver. The floor was working with them.']],
    breakdown: [['NOVA', 'I am emotionally stable in a way that alarms me.'], ['VEX', 'Temporary morale event. Nobody write that down.']],
    mutation: [['NIX', 'The staff is humming in a key that legal cannot hear.'], ['NOVA', 'I have a magical weapon and absolutely no certification.']],
    drop: [['VEX', 'Elevator broke. We landed in trash. Tactical arrival.'], ['NIX', 'I screamed my catchphrase face-first into a bin.']],
    heavy: [['VEX', 'Heavy on the line. Radio discipline, and please stop breathing into the mic.'], ['NIX', 'The music stopped. I assume that is bad.'], ['GRANDPA G', 'That thing has a bigger health bar than my pension.']],
    eliteIron: [['DISPATCH', 'Optional salvage contract: Major Odo Marr, the Iron Saint. His cyan energy shell cycles. Wait for it to drop.']],
    eliteLantern: [['DISPATCH', 'Optional salvage contract: Relay Keeper Nara, the Lantern. Her signal field will jam an extraction pad if she gets close.']],
    eliteCinder: [['DISPATCH', 'Optional salvage contract: Bombardier Kest, Cinder Six. Red ground paint means move now; the mortar does not negotiate.']],
    ironSaintDown: [['VEX', 'Iron Saint is down. Somebody repossess that shield.'], ['GRANDPA G', 'The Saint has been demoted to a very expensive floor ornament.']],
    lanternDown: [['NIX', 'Lantern out. Our radio is almost disappointingly normal.'], ['VEX', 'Keeper neutralized. Beacon signal is ours again.']],
    cinderDown: [['GRANDPA G', 'Cinder Six is out. I have a strongly worded note for their aiming department.'], ['NOVA', 'Mortar quiet. My ears would like to file a thank-you.']],
    eliteStrike: [['VEX', 'Red paint! Cinder is ranging the squad — move!']]
};
const voiceBarks = {
    breakdown: { speaker: 'NOVA', pitch: 1.42, rate: 1.32, lines: ['My brain just rage-quit!', 'I am making this everyone’s problem!', 'Emotionally, I have left the building!'] },
    panic: { speaker: 'VEX', pitch: 1.18, rate: 1.28, lines: ['That hit was extremely personal!', 'I am calm! This is my sprinting voice!', 'Incoming feelings! Take cover!'] },
    critical: { speaker: 'NIX', pitch: 0.9, rate: 1.2, lines: ['Health is now a rumor!', 'One more hit and I become scenery!', 'I can see the credits from here!'] },
    slip: { speaker: 'GRANDPA G', pitch: 0.72, rate: 1.08, lines: ['The floor has betrayed me!', 'I meant to do that. Mostly.', 'Banana! My oldest enemy!'] },
    down: { speaker: 'VEX', pitch: 1.08, rate: 1.22, lines: ['Medic! Or a very convincing intern!', 'That is one way to take a break!', 'They are fine. Probably. Drag them!'] },
    novaSkill: { speaker: 'NOVA', pitch: 1.38, rate: 1.16, lines: ['Prism pop! Group discount on bad decisions!', 'That one came with a sparkle radius!', 'Four beats, one very pretty problem!'] },
    nixSkill: { speaker: 'NIX', pitch: 0.76, rate: 0.92, lines: ['Two targets. One line. Efficient.', 'Rail shot through. Please remain impressed quietly.', 'That was the warning shot. The first two were paperwork.'] },
    nixSync: { speaker: 'NIX', pitch: 0.76, rate: 0.92, lines: ['Nova painted it. I signed it permanently.', 'Prism sync confirmed. No one make this a ritual.', 'Teamwork. Efficient, and regrettably satisfying.'] }
};
const dailyMutators = [
    { id: 'zero-g', name: 'ZERO-G KNOCKBACK', description: 'Squad hits punt enemies across the zone.', headline: 'LOW GRAVITY. HIGHLY UNPROFESSIONAL.' },
    { id: 'cursed-lasers', name: 'CURSED LASER ARSENAL', description: 'Squad weapons become hot-pink lasers and hit 15% harder.', headline: 'ALL GUNS ARE NOW VERY CURSED.' },
    { id: 'exploding-snacks', name: 'EXPLODING SNACKS', description: 'Every enemy drops a snack that blasts whoever crowds it.', headline: 'THE RATIONS HAVE BEEF WITH YOU.' }
];
const extractionPlans = {
    fast: { id: 'fast', label: 'FAST PARTIAL', seconds: 3, multiplier: 0.65, summary: '3s channel · 65% scrap · light response', response: '2 militia' },
    full: { id: 'full', label: 'FULL HAUL', seconds: 6, multiplier: 1, summary: '6s channel · 100% scrap · standard response', response: '3 militia' },
    overcharge: { id: 'overcharge', label: 'OVERCHARGE', seconds: 9, multiplier: 1.5, summary: '9s channel · 150% scrap · heavy response', response: '5 hostiles incl. scout + sniper' }
};
const getDailyMutator = () => {
    const now = new Date();
    const utcDay = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 86400000);
    return dailyMutators[((utcDay % dailyMutators.length) + dailyMutators.length) % dailyMutators.length];
};
const random = (min, max) => min + Math.random() * (max - min);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const beaconPadRadius = 3.5; // Matches the beacon's visible floor ring.
const rescueRadius = beaconPadRadius;
const cleanSquadName = (value, fallback) => String(value ?? '').replace(/[^\p{L}\p{N} _'-]/gu, '').trim().slice(0, 16) || fallback;
const seededRandom = seed => {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6D2B79F5) | 0;
        let value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
};
const createRunSeed = () => {
    const requested = Number(new URLSearchParams(location.search).get('seed'));
    if (Number.isSafeInteger(requested) && requested > 0 && requested <= 0xffffffff) return requested;
    const values = new Uint32Array(1);
    if (window.crypto?.getRandomValues) window.crypto.getRandomValues(values);
    else values[0] = Math.floor(Math.random() * 0xffffffff);
    return Math.max(1, values[0]);
};

export class Game {
    constructor(scene, camera, obstacles) {
        this.scene = scene;
        this.camera = camera;
        this.obstacles = obstacles;
        this.keys = new Set();
        this.elapsed = 0;
        this.specialistCooldowns = { nova: 0, nix: 0 };
        this.focusTarget = null;
        this.focusOrderTime = 0;
        this.focusOrderCooldown = 0;
        this.phase = 'intro';
        this.paused = false;
        this.manualPaused = false;
        this.visibilityPaused = false;
        this.mutator = getDailyMutator();
        this.runSeed = createRunSeed();
        this.mapRandom = seededRandom(this.runSeed);
        this.hypePoints = 0;
        this.chatLastAt = -Infinity;
        this.chatGravityTime = 0;
        this.selectedHuntId = eliteContracts[0].id;
        this.huntAccepted = false;
        this.huntStatus = 'idle';
        this.huntTarget = null;
        this.contractReward = 0;
        this.contractDefeatLine = '';
        this.leader = new THREE.Vector3(0, 0, 0);
        this.heading = 0;
        this.enemies = [];
        this.pickups = [];
        this.shots = [];
        this.particles = [];
        this.floatTexts = [];
        this.hitStopTime = 0;
        this.screenShakeTime = 0;
        this.screenShakeStrength = 0;
        this.screenShakeX = 0;
        this.screenShakeY = 0;
        this.sfxLastAt = new Map();
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.shotPool = [];
        this.shotMaterials = new Map();
        this.prismTagGeometry = new THREE.OctahedronGeometry(0.2, 0);
        this.prismTagMaterial = new THREE.MeshBasicMaterial({ color: 0xff78dc, transparent: true, opacity: 0.94, depthWrite: false });
        this.enemyHealthBackMaterial = new THREE.SpriteMaterial({ color: 0x07151c, transparent: true, opacity: 0.92, depthWrite: false });
        this.enemyHealthFillMaterial = new THREE.SpriteMaterial({ color: 0xff9a62, transparent: true, opacity: 0.98, depthWrite: false });
        this.enemyHealthCriticalMaterial = new THREE.SpriteMaterial({ color: 0xff405d, transparent: true, opacity: 0.98, depthWrite: false });
        this.focusRingGeometry = new THREE.TorusGeometry(1.12, 0.045, 6, 24);
        this.focusRingMaterial = new THREE.MeshBasicMaterial({ color: 0xffe27b, transparent: true, opacity: 0.96, depthWrite: false });
        this.hitFlashGeometry = new THREE.SphereGeometry(1, 10, 8);
        this.particleGeometry = new THREE.IcosahedronGeometry(0.11, 0);
        this.particleMaterials = new Map();
        this.projectileGeometry = new THREE.SphereGeometry(0.105, 8, 6);
        this.grenadeGeometry = new THREE.SphereGeometry(0.22, 8, 6);
        this.loot = [0, 0, 0, 0, 0];
        this.kills = 0;
        this.deathMoments = [];
        this.barkQueue = [];
        this.barkCooldown = 0;
        this.barkTriggers = new Map();
        this.radioTime = 0;
        this.toastTime = 0;
        this.fogPressure = 0;
        this.visionScale = 1;
        this.blackoutActive = false;
        this.combatClock = 0;
        this.hazards = [];
        this.carriedMember = null;
        this.clickTarget = null;
        this.distortionGain = null;
        this.minimap = document.querySelector('#map').getContext('2d');
        this.floatLayer = document.querySelector('#combat-floats');
        this.music = new Audio('assets/audio/night-shift-loop.mp3');
        this.music.loop = true;
        this.music.volume = 0.28;
        this.fireSound = new Audio('assets/audio/squad-fire.mp3');
        this.fireSound.volume = 0.22;
        this.novaSkillSound = new Audio('assets/audio/nova-prism-splash.mp3');
        this.novaSkillSound.volume = 0.28;
        this.nixSkillSound = new Audio('assets/audio/nix-rail-pierce.mp3');
        this.nixSkillSound.volume = 0.3;
        this.alertSound = new Audio('assets/audio/hostile-alert.mp3');
        this.alertSound.volume = 0.36;
        this.blackoutAudio = new Audio('assets/audio/dead-air-blackout-bed.mp3');
        this.blackoutAudio.loop = true;
        this.blackoutAudio.volume = 0.42;
        this.muted = false;
        this.campaign = this.loadCampaign();
        this.squad = roster.map((data, index) => this.makeMember(data, index));
        this.controlled = this.squad[0];
        this.updateCampaignUI();
        this.ring = createRing(5.2, 0xffa23c, 0.95);
        this.gravityRing = createRing(19, 0xd94dff, 0.46);
        this.gravityRing.visible = false;
        scene.add(this.ring, this.gravityRing);
        this.comboCooldown = 0.6;
        this.comboCinematic = null;
        this.comboEffect = this.createComboEffect();
        this.comboOverlay = document.querySelector('#combo-cutin');
        document.querySelector('#run-seed').textContent = `RUN SEED · ${this.runSeed}`;
        this.squad.forEach((member, index) => {
            const input = document.querySelector(`#squad-name-${index}`);
            if (input) input.value = member.name;
        });
        this.beacons = [makeBeacon(scene, -62, -54, 0), makeBeacon(scene, 60, -48, 1), makeBeacon(scene, 3, 64, 2)];
        this.extractionPlan = null;
        this.caches = cacheSpecs.map(spec => ({ ...spec, ...makeLandmark(scene, obstacles, spec), state: 'sealed', progress: 0 }));
        this.seedMap();
        this.updateHud();
        loadModels(() => this.refreshModels());
    }

    loadCampaign() {
        const empty = { salvage: 0, fatigue: roster.map(() => 0), runs: 0, weaponLevel: 0 };
        try {
            const stored = JSON.parse(localStorage.getItem('dead-air-campaign-v1') || 'null');
            if (!stored || typeof stored !== 'object') return empty;
            return {
                salvage: Math.max(0, Math.floor(Number(stored.salvage) || 0)),
                fatigue: roster.map((_, index) => THREE.MathUtils.clamp(Math.floor(Number(stored.fatigue?.[index]) || 0), 0, 4)),
                runs: Math.max(0, Math.floor(Number(stored.runs) || 0)),
                weaponLevel: THREE.MathUtils.clamp(Math.floor(Number(stored.weaponLevel) || 0), 0, 3)
            };
        } catch {
            return empty;
        }
    }

    saveCampaign() {
        try {
            localStorage.setItem('dead-air-campaign-v1', JSON.stringify(this.campaign));
        } catch {
            this.toast('CAMPAIGN SAVE UNAVAILABLE · RUN STILL PLAYABLE');
        }
    }

    updateCampaignUI() {
        const status = document.querySelector('#campaign-status');
        const button = document.querySelector('#rehab-training');
        if (!status || !button || !this.campaign) return;
        const worn = this.campaign.fatigue.map((tier, index) => tier > 0 ? `${roster[index].name} W${tier}` : '').filter(Boolean);
        status.textContent = `SALVAGE ${this.campaign.salvage} · ${worn.length ? `WEAR ${worn.join(' / ')}` : 'SQUAD FIT'}`;
        const mostWorn = Math.max(...this.campaign.fatigue);
        button.disabled = this.phase !== 'intro' || mostWorn <= 0 || this.campaign.salvage < 18;
        button.textContent = mostWorn > 0 ? `FIELD REHAB · 18 SALVAGE / CLEAR 1 WEAR (${mostWorn} MAX)` : 'FIELD REHAB · SQUAD ALREADY FIT';
        this.updateHubUI();
    }

    weaponDamageMultiplier() {
        return 1 + (this.campaign?.weaponLevel || 0) * 0.08;
    }

    updateHubUI() {
        if (!this.campaign) return;
        document.querySelectorAll('#hub-salvage, #vendor-salvage').forEach(element => {
            element.textContent = this.campaign.salvage.toLocaleString();
        });
        const runs = document.querySelector('#hub-runs');
        if (runs) runs.textContent = String(this.campaign.runs);
        const level = this.campaign.weaponLevel || 0;
        const status = document.querySelector('#weapon-upgrade-status');
        const buy = document.querySelector('#buy-weapon-upgrade');
        const cost = [35, 75, 140][level];
        if (status) status.textContent = level >= 3 ? 'MAX CALIBRATION · SQUAD DAMAGE +24%' : `LEVEL ${level} / 3 · SQUAD DAMAGE +${level * 8}%`;
        document.querySelectorAll('#weapon-meter i').forEach((segment, index) => segment.classList.toggle('active', index < level));
        if (buy) {
            buy.disabled = this.phase !== 'intro' || level >= 3 || this.campaign.salvage < cost;
            buy.textContent = level >= 3 ? 'CALIBRATION MAXED' : `BUY NEXT CALIBRATION · ${cost} CR`;
        }
    }

    buyWeaponUpgrade() {
        if (this.phase !== 'intro') return false;
        const level = this.campaign.weaponLevel || 0;
        const cost = [35, 75, 140][level];
        if (level >= 3 || this.campaign.salvage < cost) return false;
        this.campaign.salvage -= cost;
        this.campaign.weaponLevel = level + 1;
        for (const member of this.squad) member.damage = roster[member.index].damage * (1 - member.wearTier * 0.03) * this.weaponDamageMultiplier();
        this.saveCampaign();
        this.updateCampaignUI();
        this.updateHud();
        this.toast(`WEAPON BENCH · SQUAD DAMAGE +${this.campaign.weaponLevel * 8}%`);
        return true;
    }

    rehabMostWorn() {
        if (this.phase !== 'intro') return;
        const tier = Math.max(...this.campaign.fatigue);
        if (tier <= 0 || this.campaign.salvage < 18) return;
        const index = this.campaign.fatigue.findIndex(value => value === tier);
        this.campaign.salvage -= 18;
        const nextTier = Math.max(0, tier - 1);
        this.campaign.fatigue[index] = nextTier;
        const member = this.squad[index];
        member.wearTier = nextTier;
        member.maxHp = roster[index].hp * (1 - nextTier * 0.04);
        member.hp = member.maxHp;
        member.damage = roster[index].damage * (1 - nextTier * 0.03) * this.weaponDamageMultiplier();
        member.rate = roster[index].rate * (1 + nextTier * 0.025);
        member.wearSpeed = 1 - nextTier * 0.02;
        this.saveCampaign();
        this.updateCampaignUI();
        this.updateHud();
    }

    settleCampaign(success, securedValue, extracted) {
        const previous = [...this.campaign.fatigue];
        this.campaign.fatigue = this.squad.map((member, index) => {
            const tier = previous[index];
            if (member.hp <= 0) return Math.min(4, tier + 1);
            return success ? Math.max(0, tier - 1) : tier;
        });
        const salvageEarned = success ? Math.max(12, Math.floor(securedValue / 125) + extracted * 2) : 0;
        this.campaign.salvage += salvageEarned;
        this.campaign.runs += 1;
        this.saveCampaign();
        this.updateCampaignUI();
        return { salvageEarned, salvageBank: this.campaign.salvage, previousFatigue: previous, fatigue: [...this.campaign.fatigue] };
    }

    createComboEffect() {
        const root = new THREE.Group();
        const ringGeometry = new THREE.TorusGeometry(1, 0.055, 6, 28);
        const slashGeometry = new THREE.BoxGeometry(3.6, 0.055, 0.12);
        const cyan = new THREE.MeshBasicMaterial({ color: 0x72f7ff, transparent: true, opacity: 0.95, depthWrite: false });
        const pink = new THREE.MeshBasicMaterial({ color: 0xff45ca, transparent: true, opacity: 0.9, depthWrite: false });
        const ringA = new THREE.Mesh(ringGeometry, cyan);
        ringA.rotation.x = Math.PI / 2;
        const ringB = new THREE.Mesh(ringGeometry, pink);
        ringB.rotation.set(Math.PI / 2, 0, Math.PI / 3);
        ringB.scale.setScalar(1.45);
        const slashA = new THREE.Mesh(slashGeometry, cyan);
        slashA.position.y = 1.15;
        slashA.rotation.y = Math.PI / 4;
        const slashB = new THREE.Mesh(slashGeometry, pink);
        slashB.position.y = 1.45;
        slashB.rotation.y = -Math.PI / 4;
        root.add(ringA, ringB, slashA, slashB);
        root.visible = false;
        this.scene.add(root);
        return { root, cyan, pink };
    }

    triggerCombo(member, enemy) {
        if (this.comboCinematic || this.comboCooldown > 0 || this.phase !== 'playing') return;
        const x = (member.root.position.x + enemy.x) * 0.5;
        const z = (member.root.position.z + enemy.z) * 0.5;
        this.comboCinematic = { time: 0, duration: 0.78, x, z };
        this.comboCooldown = 3.1;
        this.comboEffect.root.position.set(x, 0.15, z);
        this.comboEffect.root.scale.setScalar(0.35);
        this.comboEffect.root.visible = true;
        this.comboOverlay.querySelector('strong').textContent = `${member.name}  ×  ${enemy.spec.label}`;
        this.comboOverlay.querySelector('span').textContent = 'DUAL-TEAM BREAK // INNER RING COLLISION';
        this.comboOverlay.classList.remove('show');
        void this.comboOverlay.offsetWidth;
        this.comboOverlay.classList.add('show');
        this.awardHype(4);
    }

    updateCombo(dt) {
        this.comboCooldown = Math.max(0, this.comboCooldown - dt);
        const combo = this.comboCinematic;
        if (!combo) return;
        combo.time += dt;
        const progress = THREE.MathUtils.clamp(combo.time / combo.duration, 0, 1);
        const pulse = Math.sin(progress * Math.PI);
        this.comboEffect.root.scale.setScalar(0.45 + pulse * 1.25);
        this.comboEffect.root.rotation.y += dt * 8;
        this.comboEffect.root.rotation.z = Math.sin(combo.time * 18) * 0.24;
        this.comboEffect.cyan.opacity = 0.9 * (1 - progress);
        this.comboEffect.pink.opacity = 0.85 * (1 - progress);
        if (progress >= 1) {
            this.comboEffect.root.visible = false;
            this.comboOverlay.classList.remove('show');
            this.comboCinematic = null;
        }
    }

    makeMember(data, index) {
        const wearTier = this.campaign.fatigue[index] || 0;
        const maxHp = data.hp * (1 - wearTier * 0.04);
        const root = createVisual(data.type, data.type === 'bomber' ? 2.25 : 2.1);
        root.position.set(data.offset[0], 0, data.offset[1]);
        this.scene.add(root);
        const inner = createRing(ZONES.INNER, 0x61e5df, 0.4);
        const active = createRing(ZONES.ACTIVE, 0xffd25e, 0.17);
        const danger = createRing(ZONES.DANGER, 0xff655c, 0.045);
        inner.position.y = 0.14;
        active.position.y = 0.12;
        danger.position.y = 0.08;
        this.scene.add(inner, active, danger);
        const cargoVisual = this.createCargoVisual(root);
        return { ...data, index, hp: maxHp, maxHp, damage: data.damage * (1 - wearTier * 0.03) * this.weaponDamageMultiplier(), rate: data.rate * (1 + wearTier * 0.025), wearTier, wearSpeed: 1 - wearTier * 0.02, root, inner, active, danger, cargoVisual, cargoWeight: 0, cargoItems: 0, shotsFired: 0, state: STATES.IDLE, target: null, cooldown: 0, panic: 0, sugarRush: 0, cringe: 0, trait: null, traitTime: 0, slipTime: 0, mutation: false, staffVisual: null, carriedToPad: false };
    }

    createCargoVisual(parent) {
        const rig = new THREE.Group();
        rig.position.set(0.68, 0.34, -0.55);
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, 0.4), new THREE.MeshStandardMaterial({ color: 0x61423b, roughness: 0.92 }));
        crate.position.y = 0.1;
        rig.add(crate);
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.67, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: 0xc4864d, roughness: 0.78 }));
        strap.position.set(0, 0.12, 0.205);
        rig.add(strap);
        const crystals = [];
        for (let i = 0; i < 12; i++) {
            const tierColor = tiers[2 + (i % 3)].color;
            const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.15), new THREE.MeshStandardMaterial({ color: tierColor, emissive: tierColor, emissiveIntensity: 0.85, roughness: 0.24 }));
            crystal.position.set(((i % 4) - 1.5) * 0.13, 0.42 + Math.floor(i / 4) * 0.14, ((i % 2) - 0.5) * 0.18);
            crystal.visible = false;
            rig.add(crystal);
            crystals.push(crystal);
        }
        rig.visible = false;
        parent.add(rig);
        return { rig, crystals };
    }

    addCursedCargo(member, tier) {
        if (tier < 2) return;
        const weights = [0, 0, 0.8, 1.55, 2.7];
        member.cargoWeight += weights[tier] || 0;
        member.cargoItems += 1;
        member.cargoVisual.rig.visible = true;
        member.cargoVisual.crystals.forEach((crystal, index) => {
            crystal.visible = index < Math.min(12, member.cargoItems);
            if (crystal.visible) crystal.rotation.y = (member.cargoItems + index) * 0.22;
        });
    }

    cargoSpeedFactor(member) {
        return Math.max(0.68, 1 - (member.cargoWeight || 0) * 0.045);
    }

    updateAtmosphere() {
        this.fogPressure = Math.pow(THREE.MathUtils.clamp(this.elapsed / 240, 0, 1), 1.45);
        this.visionScale = 1 - this.fogPressure * 0.28;
        if (this.scene.fog?.isFogExp2) this.scene.fog.density = 0.008 + this.fogPressure * 0.014;
        const fogOverlay = document.querySelector('#panic-fog-overlay');
        if (fogOverlay) fogOverlay.style.opacity = String(this.fogPressure * 0.38);
        const indicator = document.querySelector('#atmosphere');
        const fogPercent = Math.round(this.fogPressure * 100);
        if (indicator) {
            indicator.textContent = this.blackoutActive ? `STATIC BLACKOUT · HEAVY ENTITY NEARBY  |  FOG ${fogPercent}%` : `PANIC FOG ${fogPercent}% · FLOOR RINGS ${Math.round(this.visionScale * 100)}%`;
            indicator.classList.toggle('visible', this.fogPressure > 0.05 || this.blackoutActive);
            indicator.classList.toggle('blackout', this.blackoutActive);
        }

        let nearestHeavy = Infinity;
        const living = this.squad.filter(member => member.hp > 0);
        for (const enemy of this.enemies) {
            if (enemy.hp <= 0 || !['general', 'boss'].includes(enemy.type)) continue;
            for (const member of living) nearestHeavy = Math.min(nearestHeavy, distance(member.root.position, enemy));
        }
        const inBlackoutRange = nearestHeavy < (this.blackoutActive ? 34 : 27);
        if (inBlackoutRange !== this.blackoutActive) {
            this.blackoutActive = inBlackoutRange;
            const overlay = document.querySelector('#dead-air-static');
            if (this.blackoutActive) {
                this.music.pause();
                if (!this.muted) this.blackoutAudio.play().catch(() => {});
                overlay?.classList.add('active');
                if (overlay) {
                    overlay.classList.remove('spike');
                    void overlay.offsetWidth;
                    overlay.classList.add('spike');
                }
                this.sound(this.alertSound);
                if (this.radioTime < 0.5) this.say('heavy');
                this.toast('STATIC BLACKOUT · HEAVY ENTITY IN RADIO RANGE');
            } else {
                this.blackoutAudio.pause();
                this.blackoutAudio.currentTime = 0;
                overlay?.classList.remove('active', 'spike');
                if (!this.muted && this.phase === 'playing' && !this.paused) this.music.play().catch(() => {});
            }
        }
    }

    refreshModels() {
        for (const member of this.squad) {
            const replacement = createVisual(member.type, member.type === 'bomber' ? 2.25 : 2.1);
            replacement.position.copy(member.root.position);
            replacement.rotation.copy(member.root.rotation);
            replacement.add(member.cargoVisual.rig);
            this.scene.remove(member.root);
            member.root = replacement;
            member.staffVisual = null;
            this.scene.add(replacement);
            if (member.mutation) this.equipMutation(member);
        }
        for (const enemy of this.enemies) {
            const height = enemy.contractId ? 3.05 : enemy.type === 'boss' ? 3.5 : enemy.type === 'general' ? 2.9 : 2.1;
            const replacement = createVisual(enemy.type, height);
            replacement.position.copy(enemy.root.position);
            if (enemy.shieldBubble) replacement.add(enemy.shieldBubble);
            if (enemy.prismTag) replacement.add(enemy.prismTag);
            if (enemy.healthBar) replacement.add(enemy.healthBar);
            if (enemy.focusMarker) replacement.add(enemy.focusMarker);
            if (enemy.hitFlashMesh) replacement.add(enemy.hitFlashMesh);
            this.scene.remove(enemy.root);
            enemy.root = replacement;
            this.scene.add(replacement);
        }
    }

    seedMap() {
        const spots = [
            [12, -5, 'scout'], [18, 16, 'scout'], [28, -8, 'sniper'], [-31, 12, 'sniper'],
            [-51, -27, 'general'], [50, 35, 'general'], [4, 51, 'boss'],
            [-25, 44, 'scout'], [39, -41, 'scout'], [-65, 36, 'sniper'], [65, 14, 'scout']
        ];
        for (const [x, z, type] of spots) {
            this.spawnEnemy(type, x, z);
        }
        for (const [x, z] of [[-32, -25], [24, 32], [-53, 38], [51, -23], [-6, -52]]) {
            for (let i = 0; i < 3; i++) {
                this.spawnEnemy('militia', x + (i - 1) * 2.7, z + (i % 2) * 2.3);
            }
        }
        for (let i = 0; i < 41; i++) {
            const x = -78 + this.mapRandom() * 156;
            const z = -78 + this.mapRandom() * 156;
            if (Math.hypot(x, z) < 9 || this.blocked(x, z) || this.caches.some(cache => Math.hypot(x - cache.x, z - cache.z) < 11)) {
                continue;
            }
            const roll = this.mapRandom();
            const tier = roll < 0.49 ? 0 : roll < 0.78 ? 1 : roll < 0.92 ? 2 : roll < 0.985 ? 3 : 4;
            const snack = tier === 0 && this.mapRandom() < 0.22;
            this.spawnPickup(x, z, tier, { snack, age: this.mapRandom() * 6 });
        }
        this.spawnPickup(4, -8, 0, { snack: false, age: this.mapRandom() * 6 });
        this.spawnPickup(-6, 5, 1, { snack: false, age: this.mapRandom() * 6 });
        this.spawnPickup(8, 4, 0, { snack: false, age: this.mapRandom() * 6 });
        this.seedBananaPeels();
    }

    seedBananaPeels() {
        const yellow = new THREE.MeshStandardMaterial({ color: 0xffdc56, roughness: 0.52, emissive: 0x8d5f12, emissiveIntensity: 0.24 });
        for (const [x, z] of [[12, -12], [-18, 21], [34, 5], [-43, -5], [23, 49], [-64, 12]]) {
            const points = [
                new THREE.Vector3(-0.42, 0.08, -0.18), new THREE.Vector3(-0.22, 0.08, 0.17),
                new THREE.Vector3(0, 0.08, 0.3), new THREE.Vector3(0.22, 0.08, 0.16),
                new THREE.Vector3(0.4, 0.08, -0.19)
            ];
            const peel = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 14, 0.075, 6, false), yellow);
            peel.position.set(x, 0, z);
            peel.rotation.y = (x + z) * 0.13;
            this.scene.add(peel);
            const warningRing = createRing(1.35, 0xffdb59, 0.34);
            warningRing.position.set(x, 0.12, z);
            this.scene.add(warningRing);
            this.hazards.push({ x, z, root: peel, warningRing, armed: true });
        }
    }

    spawnMutation(x, z) {
        x = THREE.MathUtils.clamp(x, -82, 82);
        z = THREE.MathUtils.clamp(z, -82, 82);
        const root = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 1.65, 8), new THREE.MeshStandardMaterial({ color: 0xf08fc9, metalness: 0.65, roughness: 0.24, emissive: 0x8b2f9c, emissiveIntensity: 0.35 }));
        shaft.position.y = 0.9;
        shaft.rotation.z = -0.12;
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36), new THREE.MeshStandardMaterial({ color: 0xc271ff, emissive: 0xe835ff, emissiveIntensity: 2.1, metalness: 0.28, roughness: 0.16 }));
        gem.position.set(0, 1.83, 0);
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: 0xffe784 }));
        star.position.set(0.34, 1.55, 0);
        root.add(shaft, gem, star);
        root.position.set(x, 0.08, z);
        root.userData.crystal = gem;
        this.scene.add(root);
        this.pickups.push({ x, z, root, tier: 4, age: 0, snack: false, mutation: true });
    }

    equipMutation(member) {
        if (!member || member.staffVisual) return;
        member.mutation = true;
        const staff = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 1.25, 7), new THREE.MeshStandardMaterial({ color: 0xff81ca, metalness: 0.7, roughness: 0.2, emissive: 0x9b28be, emissiveIntensity: 0.7 }));
        shaft.position.y = 0.9;
        shaft.rotation.z = -0.16;
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), new THREE.MeshStandardMaterial({ color: 0xebc1ff, emissive: 0xd323ff, emissiveIntensity: 2.4 }));
        gem.position.set(0, 1.58, 0);
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.035, 6, 20), new THREE.MeshBasicMaterial({ color: 0x80f7ff }));
        loop.position.copy(gem.position);
        loop.rotation.x = Math.PI / 2;
        staff.add(shaft, gem, loop);
        staff.position.set(0.68, 0.12, 0.42);
        staff.rotation.z = -0.18;
        member.root.add(staff);
        member.staffVisual = staff;
        member.root.scale.set(1.12, 1.08, 1.12);
        this.refreshMutationMix();
    }

    refreshMutationMix() {
        const active = this.squad?.some(member => member.mutation) || false;
        if (this.music) {
            this.music.playbackRate = active ? 0.84 : 1;
            this.music.volume = active ? 0.2 : 0.28;
        }
        if (this.distortionGain && this.audioContext) {
            this.distortionGain.gain.setTargetAtTime(active && !this.muted ? 0.035 : 0.0001, this.audioContext.currentTime, 0.3);
        }
    }

    ensureAudioContext() {
        if (this.audioContext && this.audioContext.state !== 'closed') return true;
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return false;
        try {
            this.audioContext = new AudioContextClass();
            return true;
        } catch {
            return false;
        }
    }

    setupMutationAudio() {
        if (this.mutationOscillator || !this.ensureAudioContext()) return;
        try {
            const oscillator = this.audioContext.createOscillator();
            oscillator.type = 'sawtooth';
            oscillator.frequency.value = 55;
            const shaper = this.audioContext.createWaveShaper();
            const curve = new Float32Array(256);
            for (let i = 0; i < curve.length; i++) {
                const x = i * 2 / (curve.length - 1) - 1;
                curve[i] = Math.tanh(x * 5);
            }
            shaper.curve = curve;
            const filter = this.audioContext.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 210;
            this.distortionGain = this.audioContext.createGain();
            this.distortionGain.gain.value = 0.0001;
            oscillator.connect(shaper).connect(filter).connect(this.distortionGain).connect(this.audioContext.destination);
            oscillator.start();
            this.mutationOscillator = oscillator;
            this.audioContext.resume().catch(() => {});
            this.refreshMutationMix();
        } catch (error) {
            console.warn('Mutation audio layer unavailable', error);
        }
    }

    blocked(x, z) {
        if (Math.abs(x) > 84 || Math.abs(z) > 84) {
            return true;
        }
        return this.obstacles.some(o => Math.abs(x - o.x) < o.width / 2 + 0.8 && Math.abs(z - o.z) < o.depth / 2 + 0.8);
    }

    selectHunt(id) {
        if (!['intro', 'playing'].includes(this.phase) || this.huntAccepted) return false;
        if (!eliteContracts.some(contract => contract.id === id)) return false;
        this.selectedHuntId = id;
        for (const select of document.querySelectorAll('#deployment-hunt-select, #field-hunt-select')) select.value = id;
        this.updateHuntUI();
        return true;
    }

    acceptHunt() {
        if (!['intro', 'playing'].includes(this.phase) || this.paused) return false;
        if (this.phase === 'intro' && this.huntAccepted) {
            this.huntAccepted = false;
            this.huntStatus = 'idle';
            this.updateHuntUI();
            return true;
        }
        if (this.huntAccepted) return false;
        this.huntAccepted = true;
        this.huntStatus = 'accepted';
        if (this.phase === 'playing') this.activateHunt();
        this.updateHuntUI();
        return true;
    }

    activateHunt() {
        if (!this.huntAccepted || this.huntTarget || this.phase !== 'playing') return;
        const contract = eliteContracts.find(item => item.id === this.selectedHuntId);
        if (!contract) return;
        this.huntStatus = 'hunting';
        this.spawnEnemy('elite', contract.x, contract.z, contract.id);
        this.say(contract.intro);
        this.sound(this.alertSound);
        this.toast(`SALVAGE HUNT LIVE · ${contract.callsign} · ${contract.payout.toLocaleString()} CR ON EXTRACTION`);
        this.updateHuntUI();
    }

    completeHunt(enemy) {
        if (!enemy.contractId || this.huntStatus === 'cleared') return;
        const contract = eliteContracts.find(item => item.id === enemy.contractId);
        if (!contract) return;
        this.huntStatus = 'cleared';
        this.contractReward = contract.payout;
        this.contractDefeatLine = contract.debrief;
        this.awardHype(18);
        this.say(contract.clearRadio);
        this.toast(`HUNT CLEARED · ${contract.callsign} DOWN · +${contract.payout.toLocaleString()} CR TO HAUL`);
        this.updateHuntUI();
    }

    haulValue() {
        return this.loot.reduce((sum, count, index) => sum + count * tiers[index].value, 0) + this.contractReward;
    }

    updateHuntUI() {
        const contract = eliteContracts.find(item => item.id === this.selectedHuntId);
        if (!contract) return;
        const deploymentSummary = document.querySelector('#deployment-hunt-summary');
        const deploymentStatus = document.querySelector('#deployment-hunt-status');
        const deploymentButton = document.querySelector('#deployment-hunt-button');
        if (deploymentSummary) deploymentSummary.textContent = `${contract.gimmickLabel} · ${contract.payout.toLocaleString()} CR ON SUCCESSFUL EXTRACTION. ${contract.description}`;
        if (deploymentStatus) deploymentStatus.textContent = this.huntAccepted ? `${contract.callsign} CONTRACT ACCEPTED · HUNT BEGINS ON DEPLOYMENT` : 'OPTIONAL · NO PENALTY FOR SKIPPING';
        if (deploymentButton) {
            deploymentButton.textContent = this.huntAccepted ? 'DECLINE OPTIONAL HUNT' : 'ACCEPT HUNT CONTRACT';
            deploymentButton.setAttribute('aria-pressed', String(this.huntAccepted));
        }
        const panel = document.querySelector('#hunt-panel');
        const picker = document.querySelector('#field-hunt-picker');
        const live = document.querySelector('#hunt-live');
        if (!panel || !picker || !live) return;
        const inMission = this.phase === 'playing';
        panel.classList.toggle('visible', inMission);
        panel.setAttribute('aria-hidden', String(!inMission));
        picker.hidden = this.huntAccepted;
        live.hidden = !this.huntAccepted;
        const fieldButton = document.querySelector('#field-hunt-button');
        if (fieldButton) {
            fieldButton.disabled = this.huntAccepted || this.paused;
            fieldButton.textContent = `ACCEPT HUNT · ${contract.payout.toLocaleString()} CR`;
        }
        for (const select of document.querySelectorAll('#deployment-hunt-select, #field-hunt-select')) {
            select.value = this.selectedHuntId;
            select.disabled = this.huntAccepted;
        }
        if (!this.huntAccepted) return;
        const name = document.querySelector('#hunt-name');
        const state = document.querySelector('#hunt-state');
        const distanceLabel = document.querySelector('#hunt-distance');
        const health = document.querySelector('#hunt-health-fill');
        const healthMeter = document.querySelector('.hunt-health');
        if (name) name.textContent = contract.callsign;
        if (this.huntStatus === 'cleared') {
            if (state) state.textContent = `CONTRACT CLEARED · +${contract.payout.toLocaleString()} CR IN HAUL`;
            if (distanceLabel) distanceLabel.textContent = 'TARGET ELIMINATED';
            if (health) health.style.width = '0%';
            healthMeter?.setAttribute('aria-valuenow', '0');
            return;
        }
        const target = this.huntTarget;
        if (state) {
            if (!target) state.textContent = 'CONTRACT ACCEPTED · TARGET INBOUND';
            else if (contract.gimmick === 'shield') state.textContent = target.shielded ? 'SHIELD UP · WAIT FOR THE CYAN SHELL TO DROP' : 'SHIELD DOWN · PUSH DAMAGE NOW';
            else if (contract.gimmick === 'jammer') state.textContent = 'SIGNAL JAM FIELD · KEEP THE LANTERN CLEAR OF BEACONS';
            else state.textContent = target.strikeTime > 0 ? `MORTAR LOCK · ${target.strikeTime.toFixed(1)}s TO IMPACT · MOVE!` : 'MORTAR CYCLE · WATCH FOR THE RED GROUND RING';
        }
        if (distanceLabel) distanceLabel.textContent = target ? `${Math.round(distance(this.leader, target))}M TO TARGET` : 'TARGET INBOUND';
        const healthPercent = target ? Math.round(Math.max(0, target.hp / target.maxHp * 100)) : 100;
        if (health) health.style.width = `${healthPercent}%`;
        healthMeter?.setAttribute('aria-valuenow', String(healthPercent));
    }

    spawnEnemy(type, x, z, contractId = null) {
        x = THREE.MathUtils.clamp(x, -82, 82);
        z = THREE.MathUtils.clamp(z, -82, 82);
        const contract = contractId ? eliteContracts.find(item => item.id === contractId) : null;
        const spec = contract ? contract.stats : types[type];
        const visualType = contract ? 'elite' : type;
        const enemyHeight = contract ? 3.05 : type === 'boss' ? 3.5 : type === 'general' ? 2.9 : 2.1;
        const root = createVisual(visualType, enemyHeight);
        root.position.set(x, 0, z);
        const healthBar = new THREE.Group();
        healthBar.position.set(0, enemyHeight + 0.28, 0);
        const healthBack = new THREE.Sprite(this.enemyHealthBackMaterial);
        healthBack.scale.set(1.24, 0.14, 1);
        healthBack.renderOrder = 2;
        const healthFill = new THREE.Sprite(this.enemyHealthFillMaterial);
        healthFill.scale.set(1.12, 0.075, 1);
        healthFill.position.y = 0.004;
        healthFill.renderOrder = 3;
        healthBar.add(healthBack, healthFill);
        healthBar.visible = false;
        root.add(healthBar);
        const focusMarker = new THREE.Mesh(this.focusRingGeometry, this.focusRingMaterial);
        focusMarker.position.y = 0.12;
        focusMarker.rotation.x = Math.PI / 2;
        focusMarker.visible = false;
        focusMarker.renderOrder = 2;
        root.add(focusMarker);
        const hitFlashMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0, depthWrite: false });
        const hitFlashMesh = new THREE.Mesh(this.hitFlashGeometry, hitFlashMaterial);
        hitFlashMesh.position.y = enemyHeight * 0.52;
        hitFlashMesh.scale.set(0.82, enemyHeight * 0.52, 0.72);
        hitFlashMesh.visible = false;
        hitFlashMesh.renderOrder = 3;
        root.add(hitFlashMesh);
        this.scene.add(root);
        const ring = createRing(spec.ring, contract ? 0xff4bbd : 0xb33cff, type === 'militia' ? 0.55 : 0.75);
        ring.position.set(x, 0.09, z);
        this.scene.add(ring);
        const telegraphGeometry = new THREE.BufferGeometry();
        telegraphGeometry.setAttribute('position', new THREE.Float32BufferAttribute([x, 0.18, z, x, 0.18, z], 3));
        const attackLine = new THREE.Line(telegraphGeometry, new THREE.LineBasicMaterial({ color: 0xff465e, transparent: true, opacity: 0.9, depthWrite: false }));
        attackLine.visible = false;
        attackLine.frustumCulled = false;
        this.scene.add(attackLine);
        const enemy = { type: visualType, x, z, root, ring, healthBar, healthBarFill: healthFill, healthBarRatio: 1, focusMarker, hitFlashMesh, hitFlashMaterial, attackLine, hp: spec.hp, maxHp: spec.hp, cooldown: random(0, 1.5), engaged: 0, flash: 0, spec, contractId, shielded: contract?.gimmick === 'shield', shieldCycle: 0, strikeClock: 3.4, strikeTime: 0, strikeTarget: null, prismTaggedUntil: 0, prismTag: null };
        if (contract?.gimmick === 'shield') {
            enemy.shieldBubble = new THREE.Mesh(new THREE.SphereGeometry(1.62, 16, 12), new THREE.MeshBasicMaterial({ color: 0x69edff, transparent: true, opacity: 0.2, wireframe: true, depthWrite: false }));
            enemy.shieldBubble.position.y = 1.55;
            root.add(enemy.shieldBubble);
        } else if (contract?.gimmick === 'jammer') {
            enemy.gimmickRing = createRing(15, 0xd84cff, 0.22);
            enemy.gimmickRing.position.set(x, 0.13, z);
            this.scene.add(enemy.gimmickRing);
        } else if (contract?.gimmick === 'mortar') {
            enemy.gimmickRing = createRing(3.4, 0xff4d61, 0.82);
            enemy.gimmickRing.visible = false;
            this.scene.add(enemy.gimmickRing);
        }
        this.enemies.push(enemy);
        if (contract) this.huntTarget = enemy;
    }

    spawnPickup(x, z, tier, options = {}) {
        x = THREE.MathUtils.clamp(x, -82, 82);
        z = THREE.MathUtils.clamp(z, -82, 82);
        const root = createPickup(options.explosiveSnack ? 0xff536e : tiers[tier].color);
        root.position.set(x, 0.08, z);
        if (options.explosiveSnack) {
            root.userData.crystal.material.emissive.setHex(0xff193f);
            root.userData.crystal.material.emissiveIntensity = 1.1;
        }
        this.scene.add(root);
        this.pickups.push({ x, z, root, tier, age: options.age ?? random(0, 6), snack: options.snack ?? (tier === 0 && Math.random() < 0.22), explosiveSnack: Boolean(options.explosiveSnack) });
    }

    renameMember(index, value) {
        if (this.phase !== 'intro' || !this.squad[index]) return;
        const member = this.squad[index];
        member.name = cleanSquadName(value, roster[index].name);
        member.short = Array.from(member.name)[0].toUpperCase();
        this.updateHud();
    }

    awardHype(points) {
        this.hypePoints += Math.max(0, Math.floor(points));
        const meter = document.querySelector('#hype-meter');
        if (meter) {
            meter.textContent = `CLIP HYPE · ${this.hypePoints}`;
            meter.classList.toggle('charged', this.hypePoints >= 40);
        }
    }

    handleChatCommand(rawCommand, rawUser = 'LOCAL TESTER') {
        const command = String(rawCommand ?? '').trim().toLowerCase().split(/\s+/)[0];
        const aliases = { '!crate': '!snack', '!rings': '!gravity', '!flashbang': '!flash' };
        const normalized = aliases[command] || command;
        const labels = { '!snack': 'CURSED SNACK CRATES', '!gravity': 'RING GRAVITY FLIP', '!flash': 'SQUAD FLASHBANG' };
        const feed = document.querySelector('#chat-feed');
        const status = document.querySelector('#chat-status');
        if (!labels[normalized]) {
            status.textContent = 'COMMANDS: !snack · !gravity · !flash';
            return false;
        }
        if (this.phase !== 'playing' || this.paused) {
            status.textContent = this.paused ? 'MISSION PAUSED · RESUME BEFORE TRIGGERING CHAT' : 'DEPLOY FIRST · CHAT CHAOS IS LIVE IN THE ZONE';
            return false;
        }
        if (this.elapsed - this.chatLastAt < 1.5) {
            status.textContent = 'CHAT MUTATOR COOLDOWN · TRY AGAIN IN A MOMENT';
            return false;
        }
        this.chatLastAt = this.elapsed;
        const user = String(rawUser || 'VIEWER').replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 18) || 'VIEWER';
        if (normalized === '!snack') {
            for (let i = 0; i < 2; i++) {
                const angle = this.elapsed * 2 + i * Math.PI;
                const x = THREE.MathUtils.clamp(this.leader.x + Math.cos(angle) * 3.4, -80, 80);
                const z = THREE.MathUtils.clamp(this.leader.z + Math.sin(angle) * 3.4, -80, 80);
                this.spawnPickup(x, z, 0, { explosiveSnack: true, snack: false });
            }
            this.toast('CHAT DROP · TWO CURSED SNACK CRATES DEPLOYED!');
        } else if (normalized === '!gravity') {
            this.chatGravityTime = 16;
            this.gravityRing.visible = true;
            this.toast('CHAT MUTATOR · FLOOR-RING GRAVITY INVERTED FOR 16s!');
        } else {
            for (const member of this.squad) {
                if (member.hp <= 0) continue;
                member.panic = Math.max(member.panic, 3.2);
                member.cringe = Math.min(100, member.cringe + 9);
            }
            const flash = document.querySelector('#stream-flash');
            flash.classList.remove('pop');
            void flash.offsetWidth;
            flash.classList.add('pop');
            this.toast('CHAT DROP · FLASHBANG! SQUAD PANIC SPIKE!');
        }
        status.textContent = `@${user} TRIGGERED ${labels[normalized]}`;
        const line = `@${user} ${normalized}`;
        feed.textContent = [line, ...feed.textContent.split('\n').filter(Boolean)].slice(0, 4).join('\n');
        return true;
    }

    start() {
        if (this.phase === 'intro') {
            this.phase = 'playing';
            document.querySelector('#pause-button').disabled = false;
            document.querySelectorAll('#roster-fields input').forEach(input => { input.disabled = true; });
            this.updateCampaignUI();
            document.querySelector('#safehouse-home')?.classList.remove('active');
            document.querySelector('#vendor-panel')?.classList.remove('active');
            document.querySelector('#modal').style.display = 'none';
            this.setupMutationAudio();
            this.say('drop');
            if (this.huntAccepted) this.activateHunt();
            this.updateHuntUI();
            if (!this.muted) {
                this.music.play().catch(() => {});
            }
            document.querySelector('#center-ui').style.display = 'none';
        }
    }

    syncPause() {
        this.paused = this.manualPaused || this.visibilityPaused;
        if (this.paused) {
            this.keys.clear();
            this.clickTarget = null;
            this.screenShakeTime = 0;
            this.screenShakeStrength = 0;
            this.screenShakeX = this.screenShakeY = 0;
            this.music.pause();
            this.blackoutAudio.pause();
            this.fireSound.pause();
            this.novaSkillSound.pause();
            this.nixSkillSound.pause();
            this.alertSound.pause();
            if ('speechSynthesis' in window) speechSynthesis.pause();
            this.audioContext?.suspend().catch(() => {});
        } else if (this.phase === 'playing') {
            if ('speechSynthesis' in window) speechSynthesis.resume();
            if (!this.muted) (this.blackoutActive ? this.blackoutAudio : this.music).play().catch(() => {});
            this.audioContext?.resume().catch(() => {});
        }
        this.updateSpecialistOrders();
    }

    togglePause() {
        if (this.phase !== 'playing') return;
        this.manualPaused = !this.manualPaused;
        document.querySelector('#pause-button').setAttribute('aria-pressed', String(this.manualPaused));
        document.querySelector('#pause-screen').classList.toggle('open', this.manualPaused);
        document.querySelector('#abandon-warning').hidden = true;
        this.syncPause();
        if (this.manualPaused) document.querySelector('#resume-button').focus();
        else document.querySelector('#pause-button').focus();
    }

    pause() {
        this.visibilityPaused = true;
        this.syncPause();
    }

    resume() {
        this.visibilityPaused = false;
        this.syncPause();
    }

    toggleMute() {
        this.muted = !this.muted;
        document.querySelector('#mute').textContent = this.muted ? '◖ AUDIO OFF' : '◖ AUDIO ON';
        this.music.muted = this.muted;
        this.fireSound.muted = this.muted;
        this.novaSkillSound.muted = this.muted;
        this.nixSkillSound.muted = this.muted;
        this.alertSound.muted = this.muted;
        this.blackoutAudio.muted = this.muted;
        const muteButton = document.querySelector('#mute');
        muteButton.setAttribute('aria-pressed', String(this.muted));
        muteButton.setAttribute('aria-label', this.muted ? 'Unmute music, effects and spoken radio' : 'Mute music, effects and spoken radio');
        this.updateSpecialistOrders();
        if (this.muted) {
            this.blackoutAudio.pause();
            if ('speechSynthesis' in window) speechSynthesis.cancel();
        } else if (this.phase === 'playing' && !this.paused) {
            if (this.blackoutActive) this.blackoutAudio.play().catch(() => {});
            else this.music.play().catch(() => {});
        }
        this.refreshMutationMix();
    }

    sound(audio) {
        if (this.muted) return;
        audio.currentTime = 0;
        audio.play().catch(() => {});
    }

    playSfx(kind) {
        if (this.muted || !this.ensureAudioContext()) return;
        const profiles = {
            ui: { type: 'triangle', start: 720, end: 460, duration: 0.055, volume: 0.024, gap: 0.035 },
            command: { type: 'triangle', start: 540, end: 820, duration: 0.09, volume: 0.025, gap: 0.06 },
            confirm: { type: 'sine', start: 480, end: 860, duration: 0.14, volume: 0.035, gap: 0.05 },
            shot: { type: 'sawtooth', start: 205, end: 92, duration: 0.075, volume: 0.018, gap: 0.065 },
            hit: { type: 'square', start: 265, end: 118, duration: 0.07, volume: 0.028, gap: 0.045 },
            heavy: { type: 'sawtooth', start: 145, end: 46, duration: 0.18, volume: 0.05, gap: 0.08 },
            pickup: { type: 'sine', start: 650, end: 1060, duration: 0.16, volume: 0.04, gap: 0.06 },
            damage: { type: 'square', start: 185, end: 65, duration: 0.13, volume: 0.045, gap: 0.075 }
        };
        const profile = profiles[kind];
        if (!profile) return;
        const now = this.audioContext.currentTime;
        if (now - (this.sfxLastAt.get(kind) ?? -Infinity) < profile.gap) return;
        this.sfxLastAt.set(kind, now);
        if (this.audioContext.state === 'suspended') this.audioContext.resume().catch(() => {});
        const pitch = 0.96 + Math.random() * 0.08;
        const oscillator = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();
        oscillator.type = profile.type;
        oscillator.frequency.setValueAtTime(profile.start * pitch, now);
        oscillator.frequency.exponentialRampToValueAtTime(profile.end * pitch, now + profile.duration);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(profile.volume, now + 0.007);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + profile.duration);
        oscillator.connect(gain).connect(this.audioContext.destination);
        oscillator.start(now);
        oscillator.stop(now + profile.duration + 0.01);
    }

    tagEnemyForNix(enemy) {
        if (!enemy || enemy.hp <= 0) return false;
        enemy.prismTaggedUntil = this.elapsed + 6;
        if (!enemy.prismTag) {
            const marker = new THREE.Mesh(this.prismTagGeometry, this.prismTagMaterial);
            marker.position.y = enemy.contractId ? 3.35 : enemy.type === 'boss' ? 3.8 : enemy.type === 'general' ? 3.15 : 2.45;
            marker.rotation.set(0.55, 0, 0.78);
            marker.renderOrder = 3;
            marker.castShadow = false;
            enemy.root.add(marker);
            enemy.prismTag = marker;
        }
        enemy.prismTag.visible = true;
        return true;
    }

    consumePrismTag(enemy) {
        if (!enemy || enemy.prismTaggedUntil <= this.elapsed) return false;
        enemy.prismTaggedUntil = 0;
        if (enemy.prismTag) enemy.prismTag.visible = false;
        return true;
    }

    issueFocusOrder() {
        if (this.phase !== 'playing' || this.paused) return;
        if (this.focusOrderCooldown > 0) {
            this.toast(`FOCUS FIRE · ${Math.ceil(this.focusOrderCooldown)}s COOLDOWN`);
            return;
        }
        const target = this.enemies.filter(enemy => enemy.hp > 0 && enemy.engaged > 0 && distance(this.leader, enemy) <= 28)
            .sort((a, b) => distance(this.leader, a) - distance(this.leader, b))[0];
        if (!target) {
            this.toast('FOCUS FIRE · NO ACTIVE HOSTILE IN COMMAND RANGE');
            return;
        }
        if (this.focusTarget?.focusMarker) this.focusTarget.focusMarker.visible = false;
        this.focusTarget = target;
        this.focusOrderTime = 8;
        this.focusOrderCooldown = 14;
        target.focusMarker.visible = true;
        this.toast(`SQUAD FOCUS · ${target.spec.label} · 8s COORDINATED FIRE`);
        this.updateSpecialistOrders();
    }

    useSpecialist(which) {
        if (!['nova', 'nix'].includes(which) || this.phase !== 'playing' || this.paused) return;
        const member = this.squad.find(item => item.weaponId === (which === 'nova' ? 'nova-prism' : 'nix-rail'));
        if (!member || member.hp <= 0) {
            this.toast(`${which === 'nova' ? 'NOVA' : 'NIX'} · OPERATOR DOWN`);
            return;
        }
        if (this.specialistCooldowns[which] > 0) {
            this.toast(`${which === 'nova' ? 'PRISM BURST' : 'RAIL LANCE'} · ${Math.ceil(this.specialistCooldowns[which])}s COOLDOWN`);
            return;
        }
        const range = member.range + (which === 'nova' ? 4.5 : 5);
        const candidates = this.enemies.filter(enemy => enemy.hp > 0 && enemy.engaged > 0 && distance(member.root.position, enemy) <= range);
        const target = candidates.includes(this.focusTarget) && this.focusOrderTime > 0
            ? this.focusTarget
            : candidates.sort((a, b) => distance(member.root.position, a) - distance(member.root.position, b))[0];
        if (!target) {
            this.toast(`${which === 'nova' ? 'PRISM BURST' : 'RAIL LANCE'} · NO ENGAGED TARGET IN RANGE`);
            return;
        }

        const origin = member.root.position;
        const damage = member.damage * (member.mutation ? 1.4 : 1);
        let affected = 1;
        if (which === 'nova') {
            this.fire(origin, target, 0xff62ca, damage * 1.65, false, member);
            let tagged = 0;
            for (const enemy of this.enemies) {
                if (enemy.hp <= 0 || distance(enemy, target) > 4.4) continue;
                if (enemy !== target) {
                    this.fire(origin, enemy, 0xff62ca, damage * 0.78, false, member);
                    affected++;
                }
                if (this.tagEnemyForNix(enemy)) tagged++;
            }
            this.specialistCooldowns.nova = 18;
            this.sound(this.novaSkillSound);
            this.queueBark('novaSkill', member.name);
            this.toast(`NOVA · PRISM BURST · ${affected} HIT · ${tagged ? `NIX SYNC ${tagged} TAGGED / 6s` : 'NO TAGS APPLIED'}`);
        } else {
            const targetDistance = distance(origin, target);
            const dx = (target.x - origin.x) / Math.max(0.01, targetDistance);
            const dz = (target.z - origin.z) / Math.max(0.01, targetDistance);
            const primedTargets = [];
            const targetPrimed = this.consumePrismTag(target);
            this.fire(origin, target, member.weaponColor, damage * (targetPrimed ? 3.3 : 2.2), false, member);
            if (targetPrimed) primedTargets.push(target);
            const pierced = this.enemies.filter(enemy => enemy !== target && enemy.hp > 0).map(enemy => {
                const ex = enemy.x - origin.x;
                const ez = enemy.z - origin.z;
                return { enemy, along: ex * dx + ez * dz, cross: Math.abs(ex * dz - ez * dx) };
            }).filter(item => item.along > targetDistance + 0.8 && item.along <= range && item.cross < 1.45)
                .sort((a, b) => a.along - b.along).slice(0, 2);
            for (const item of pierced) {
                const primed = this.consumePrismTag(item.enemy);
                this.fire(origin, item.enemy, member.weaponColor, damage * (primed ? 1.65 : 1.1), false, member);
                if (primed) primedTargets.push(item.enemy);
            }
            affected += pierced.length;
            const syncHype = primedTargets.length * 6;
            if (syncHype) this.awardHype(syncHype);
            this.specialistCooldowns.nix = 22;
            this.sound(this.nixSkillSound);
            this.queueBark(syncHype ? 'nixSync' : 'nixSkill', member.name);
            this.toast(`NIX · RAIL LANCE · ${affected} PIERCED${syncHype ? ` · PRISM SYNC +${syncHype} HYPE` : ''}`);
        }
        this.updateSpecialistOrders();
    }

    say(category) {
        const options = lines[category];
        const [speaker, text] = options[Math.floor(Math.random() * options.length)];
        const radio = document.querySelector('#radio');
        radio.innerHTML = `<strong style="color:#ffab54">${speaker} / RADIO</strong> &nbsp; ${text}`;
        radio.classList.add('show');
        this.radioTime = 4.1;
        if (!this.muted && 'speechSynthesis' in window) {
            speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = speaker === 'GRANDPA G' ? 0.87 : 1.12;
            utterance.pitch = speaker === 'GRANDPA G' ? 0.69 : speaker === 'VEX' ? 0.87 : 1.18;
            utterance.volume = 0.62;
            speechSynthesis.speak(utterance);
        }
    }

    queueBark(condition, memberName = '') {
        const profile = voiceBarks[condition];
        if (!profile || this.muted || this.phase !== 'playing' || this.radioTime > 1.8) return;
        const previous = this.barkTriggers.get(condition) ?? -Infinity;
        if (this.elapsed - previous < 2.7) return;
        this.barkTriggers.set(condition, this.elapsed);
        if (this.barkQueue.length >= 3) this.barkQueue.shift();
        const line = profile.lines[Math.floor(Math.random() * profile.lines.length)];
        this.barkQueue.push({ ...profile, text: memberName ? `${memberName}: ${line}` : line, condition });
    }

    playBarkTone(condition) {
        if (!this.audioContext || this.audioContext.state !== 'running' || this.muted) return;
        const frequencies = { breakdown: 570, panic: 460, critical: 360, slip: 700, down: 280, novaSkill: 780, nixSkill: 610, nixSync: 680 };
        const now = this.audioContext.currentTime;
        const oscillator = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();
        oscillator.type = condition === 'slip' ? 'triangle' : 'sine';
        oscillator.frequency.setValueAtTime(frequencies[condition] || 440, now);
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(120, (frequencies[condition] || 440) * 0.72), now + 0.19);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.035, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        oscillator.connect(gain).connect(this.audioContext.destination);
        oscillator.start(now);
        oscillator.stop(now + 0.23);
    }

    updateBarks(dt) {
        this.barkCooldown = Math.max(0, this.barkCooldown - dt);
        if (this.muted) {
            this.barkQueue.length = 0;
            return;
        }
        if (this.barkCooldown > 0 || this.radioTime > 0 || !this.barkQueue.length) return;
        if ('speechSynthesis' in window && speechSynthesis.speaking) return;
        const bark = this.barkQueue.shift();
        this.barkCooldown = 2.7;
        this.playBarkTone(bark.condition);
        if ('speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance(bark.text);
            utterance.rate = bark.rate;
            utterance.pitch = bark.pitch;
            utterance.volume = 0.78;
            speechSynthesis.speak(utterance);
        }
    }

    toast(text) {
        const el = document.querySelector('#toast');
        el.textContent = text;
        el.classList.add('show');
        this.toastTime = 2.4;
    }

    triggerScreenShake(duration = 0.12, strength = 2) {
        if (this.reducedMotion) return;
        this.screenShakeTime = Math.max(this.screenShakeTime, duration);
        this.screenShakeStrength = Math.max(this.screenShakeStrength, strength);
    }

    spawnParticles(x, z, color = 0xffffff, count = 4, power = 2) {
        if (this.particles.length > 120) count = Math.min(count, 2);
        let material = this.particleMaterials.get(color);
        if (!material) {
            material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false });
            this.particleMaterials.set(color, material);
        }
        for (let i = 0; i < count; i++) {
            const mesh = new THREE.Mesh(this.particleGeometry, material);
            mesh.position.set(x, 0.6 + Math.random() * 1.1, z);
            const angle = Math.random() * Math.PI * 2;
            const speed = power * (0.45 + Math.random() * 0.65);
            const velocity = new THREE.Vector3(Math.cos(angle) * speed, 1.2 + Math.random() * power, Math.sin(angle) * speed);
            mesh.scale.setScalar(0.55 + Math.random() * 0.7);
            this.scene.add(mesh);
            this.particles.push({ mesh, velocity, age: 0, life: 0.28 + Math.random() * 0.2 });
        }
    }

    spawnDamagePopup(x, y, z, text, color = '#ffffff') {
        if (!this.floatLayer) return;
        const element = document.createElement('span');
        element.className = 'combat-float';
        element.textContent = text;
        element.style.color = color;
        this.floatLayer.appendChild(element);
        this.floatTexts.push({ element, position: new THREE.Vector3(x, y, z), age: 0, life: 0.72 });
    }

    updateTransientEffects(dt) {
        this.screenShakeTime = Math.max(0, this.screenShakeTime - dt);
        if (this.screenShakeTime > 0) {
            const envelope = Math.min(1, this.screenShakeTime / 0.2);
            this.screenShakeX = (Math.random() * 2 - 1) * this.screenShakeStrength * envelope;
            this.screenShakeY = (Math.random() * 2 - 1) * this.screenShakeStrength * envelope;
        } else {
            this.screenShakeX = this.screenShakeY = this.screenShakeStrength = 0;
        }
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const particle = this.particles[i];
            particle.age += dt;
            particle.velocity.y -= 5.2 * dt;
            particle.mesh.position.addScaledVector(particle.velocity, dt);
            particle.mesh.position.x = THREE.MathUtils.clamp(particle.mesh.position.x, -84, 84);
            particle.mesh.position.z = THREE.MathUtils.clamp(particle.mesh.position.z, -84, 84);
            particle.mesh.scale.multiplyScalar(Math.max(0.8, 1 - dt * 1.4));
            if (particle.age >= particle.life) {
                this.scene.remove(particle.mesh);
                this.particles.splice(i, 1);
            }
        }
        this.camera.updateMatrixWorld();
        for (let i = this.floatTexts.length - 1; i >= 0; i--) {
            const popup = this.floatTexts[i];
            popup.age += dt;
            if (popup.age >= popup.life) {
                popup.element.remove();
                this.floatTexts.splice(i, 1);
                continue;
            }
            const screen = popup.position.clone();
            screen.y += Math.min(1.6, popup.age * 1.9);
            screen.project(this.camera);
            const visible = screen.z > -1 && screen.z < 1 && Math.abs(screen.x) <= 1.1 && Math.abs(screen.y) <= 1.1;
            popup.element.style.display = visible ? 'block' : 'none';
            if (visible) {
                popup.element.style.left = `${(screen.x * 0.5 + 0.5) * window.innerWidth}px`;
                popup.element.style.top = `${(-screen.y * 0.5 + 0.5) * window.innerHeight}px`;
                popup.element.style.opacity = String(1 - popup.age / popup.life);
            }
        }
    }

    setMoveTarget(x, z) {
        this.clickTarget = { x: THREE.MathUtils.clamp(x, -82, 82), z: THREE.MathUtils.clamp(z, -82, 82) };
    }

    toggleCarry() {
        if (this.phase !== 'playing' || this.paused) return;
        if (this.carriedMember) {
            const member = this.carriedMember;
            member.root.position.set(this.leader.x - Math.sin(this.heading) * 1.15, 0.22, this.leader.z - Math.cos(this.heading) * 1.15);
            member.root.rotation.set(0, this.heading, Math.PI / 2);
            this.carriedMember = null;
            this.toast(`${member.name} SET DOWN · MOVE TO THE PAD TO RESCUE`);
            return;
        }
        const downed = this.squad.filter(member => member.hp <= 0 && member !== this.controlled)
            .sort((a, b) => distance(a.root.position, this.leader) - distance(b.root.position, this.leader))[0];
        if (!downed || distance(downed.root.position, this.leader) > 3.2) {
            this.toast('NO DOWNED TEAMMATE IN DRAG RANGE');
            return;
        }
        this.carriedMember = downed;
        downed.root.visible = true;
        this.toast(`${downed.name} HOISTED · DRAG THEM ACROSS THE BEACON RING`);
    }

    updateCarriedMember() {
        if (!this.carriedMember) return;
        const member = this.carriedMember;
        member.root.position.set(
            THREE.MathUtils.clamp(this.leader.x - Math.sin(this.heading) * 1.25, -84, 84),
            0.24,
            THREE.MathUtils.clamp(this.leader.z - Math.cos(this.heading) * 1.25, -84, 84)
        );
        member.root.rotation.set(0, this.heading, Math.PI / 2);
        const pad = this.beacons.find(beacon => this.elapsed < beacon.closeAt && distance(this.leader, beacon) < 3.1);
        member.carriedToPad = Boolean(pad && distance(member.root.position, pad) < rescueRadius);
    }

    signal() {
        if (this.phase !== 'playing' || this.paused || this.calling) return;
        const beacon = this.beacons.find(item => this.elapsed < item.closeAt && distance(this.leader, item) < 10);
        if (!beacon) {
            this.toast('NO OPEN BEACON IN SIGNAL RANGE');
            return;
        }
        document.querySelector('#extraction-panel [data-extraction="fast"]')?.focus();
        this.toast(`${beacon.name} TERMS OPEN · CHOOSE YOUR CASH-OUT PLAN`);
    }

    chooseExtraction(planId) {
        if (this.phase !== 'playing' || this.paused || this.calling) return;
        const beacon = this.beacons.find(item => this.elapsed < item.closeAt && distance(this.leader, item) < 10);
        const plan = extractionPlans[planId];
        if (!beacon || !plan) {
            this.toast('MOVE CLOSER TO AN OPEN BEACON TO SETTLE');
            return;
        }
        this.extractionPlan = plan;
        this.calling = { beacon, progress: 0, wave: false, plan };
        this.say('extract');
        this.sound(this.alertSound);
        this.toast(`${plan.label} LOCKED · ${plan.seconds}s CHANNEL · ${plan.response.toUpperCase()} RESPONSE`);
    }

    activateCache() {
        if (this.phase !== 'playing' || this.paused || this.calling) {
            return;
        }
        const cache = this.caches.find(item => item.state === 'sealed' && distance(this.leader, item) < 6);
        if (!cache) {
            return;
        }
        cache.state = 'breaching';
        cache.ring.material.color.setHex(0xc572ff);
        cache.light.color.setHex(0xc572ff);
        this.say(cache.kind);
        this.sound(this.alertSound);
        this.toast(`${cache.name} · SEAL BREACH IN ${cache.seconds}s — STAY NEARBY!`);
        if (cache.kind === 'lab') {
            this.spawnEnemy('scout', cache.x - 8, cache.z - 3);
            this.spawnEnemy('scout', cache.x + 8, cache.z - 3);
        } else if (cache.kind === 'chapel') {
            this.spawnEnemy('sniper', cache.x + 10, cache.z + 8);
            this.spawnEnemy('scout', cache.x - 9, cache.z + 5);
        } else {
            for (let i = -1; i <= 1; i++) {
                this.spawnEnemy('militia', cache.x + i * 2.8, cache.z - 9);
            }
        }
    }

    updateCaches(dt) {
        const prompt = document.querySelector('#prompt');
        for (const cache of this.caches) {
            const near = distance(this.leader, cache);
            if (cache.state === 'breaching') {
                if (near < 6.5) {
                    cache.progress += dt;
                }
                if (cache.progress >= cache.seconds) {
                    cache.state = 'open';
                    cache.progress = cache.seconds;
                    cache.ring.material.color.setHex(0x74efca);
                    cache.light.color.setHex(0x74efca);
                    cache.lid.rotation.z = -0.6;
                    cache.lid.position.x += 0.65;
                    cache.lid.position.y += 0.35;
                    cache.rewards.forEach((tier, index) => {
                        const angle = index * Math.PI * 2 / cache.rewards.length;
                        this.spawnPickup(cache.x + Math.cos(angle) * 3.2, cache.z + Math.sin(angle) * 3.2, tier);
                    });
                    if (cache.kind === 'chapel') {
                        this.spawnMutation(cache.x + 4, cache.z - 3);
                        this.toast('SAINT’S STATIC OPEN · CURSED MAGICAL-GIRL STAFF RELEASED');
                    } else {
                        this.toast(`${cache.name} UNLOCKED · ${cache.rewards.length} VALUABLES RELEASED!`);
                    }
                    this.say('cacheOpen');
                }
            }
            if (cache.state === 'breaching') {
                cache.ring.material.opacity = 0.55 + Math.sin(this.elapsed * 9) * 0.25;
            }
            cache.light.intensity = cache.state === 'open' ? 6 : 2.5 + Math.sin(this.elapsed * 4) * 1.5;
            if (near < 10 && !this.calling) {
                if (cache.state === 'sealed') {
                    prompt.textContent = near < 6 ? `F · BREACH ${cache.name}  |  ${cache.threat.toUpperCase()}` : `APPROACH ${cache.name} TO BREACH · ${cache.threat.toUpperCase()}`;
                } else if (cache.state === 'breaching') {
                    prompt.textContent = `${cache.name} · ${Math.ceil(cache.seconds - cache.progress)}s TO UNLOCK ${near >= 6.5 ? '— MOVE CLOSER!' : '— HOLD POSITION!'}`;
                }
            }
        }
    }

    moveFollower(member, targetX, targetZ, dt) {
        const position = member.root.position;
        const dx = targetX - position.x;
        const dz = targetZ - position.z;
        const length = Math.hypot(dx, dz);
        if (length < 0.3) {
            return;
        }
        const speed = (this.keys.has('shift') ? 13.5 : 10.5) * member.wearSpeed * this.cargoSpeedFactor(member) * (member.panic > 0 ? 0.55 : 1) * (member.cringe >= member.breakdownAt ? 0.72 : 1) * (member.slipTime > 0 ? 0.38 : 1) * (member.mutation ? 0.9 + Math.sin(this.elapsed * 7 + member.index) * 0.12 : 1) * (member.sugarRush > 0 ? 1.25 : 1);
        const step = Math.min(length, speed * dt);
        let nx = position.x + dx / length * step;
        let nz = position.z + dz / length * step;
        // Keep autonomous detours inside a short leash; slide along props instead of freezing.
        const leash = 8.5 - this.fogPressure * 2.5;
        const leashDx = nx - this.leader.x;
        const leashDz = nz - this.leader.z;
        const separation = Math.hypot(leashDx, leashDz);
        if (separation > leash) {
            const scale = leash / separation;
            nx = this.leader.x + leashDx * scale;
            nz = this.leader.z + leashDz * scale;
        }
        nx = THREE.MathUtils.clamp(nx, -86, 86);
        nz = THREE.MathUtils.clamp(nz, -86, 86);
        const oldX = position.x;
        const oldZ = position.z;
        if (!this.blocked(nx, position.z)) position.x = nx;
        if (!this.blocked(position.x, nz)) position.z = nz;
        if (Math.hypot(position.x - oldX, position.z - oldZ) < 0.002 && member.state === STATES.LOOT_MAGNET) {
            member.stuck = (member.stuck || 0) + dt;
            if (member.stuck > 0.9) {
                member.stuckUntil = this.elapsed + 2;
                member.state = STATES.IDLE;
                member.target = null;
                member.stuck = 0;
            }
        } else {
            member.stuck = 0;
        }
    }

    move(dt) {
        let dx = Number(this.keys.has('d') || this.keys.has('arrowright')) - Number(this.keys.has('a') || this.keys.has('arrowleft'));
        let dz = Number(this.keys.has('s') || this.keys.has('arrowdown')) - Number(this.keys.has('w') || this.keys.has('arrowup'));
        const controller = this.controlled || this.squad.find(member => member.hp > 0);
        if (dx || dz) {
            this.clickTarget = null;
        } else if (this.clickTarget) {
            dx = this.clickTarget.x - this.leader.x;
            dz = this.clickTarget.z - this.leader.z;
            if (Math.hypot(dx, dz) < 1.15) {
                this.clickTarget = null;
                dx = dz = 0;
            }
        }
        if ((dx || dz) && controller) {
            const length = Math.hypot(dx, dz);
            dx /= length;
            dz /= length;
            if (controller.mutation) {
                const wobble = Math.sin(this.elapsed * 8 + controller.index) * 0.11;
                const ox = dx * Math.cos(wobble) - dz * Math.sin(wobble);
                dz = dx * Math.sin(wobble) + dz * Math.cos(wobble);
                dx = ox;
            }
            const speed = (this.keys.has('shift') ? 12 : 8.5) * controller.wearSpeed * this.cargoSpeedFactor(controller) * (controller.panic > 0 ? 0.55 : 1) * (controller.cringe >= controller.breakdownAt ? 0.72 : 1) * (controller.sugarRush > 0 ? 1.25 : 1) * (controller.mutation ? 0.9 + Math.sin(this.elapsed * 7) * 0.12 : 1) * (this.carriedMember ? 0.58 : 1);
            const nx = THREE.MathUtils.clamp(this.leader.x + dx * speed * dt, -82, 82);
            const nz = THREE.MathUtils.clamp(this.leader.z + dz * speed * dt, -82, 82);
            if (!this.blocked(nx, this.leader.z)) this.leader.x = nx;
            if (!this.blocked(this.leader.x, nz)) this.leader.z = nz;
            this.heading = Math.atan2(dx, dz);
        }
        const sine = Math.sin(this.heading);
        const cosine = Math.cos(this.heading);
        for (const member of this.squad) {
            member.panic = Math.max(0, member.panic - dt);
            member.slipTime = Math.max(0, member.slipTime - dt);
            member.traitTime = Math.max(0, member.traitTime - dt);
            member.sugarRush = Math.max(0, member.sugarRush - dt);
            if (member.traitTime <= 0) member.trait = null;
            const [baseOx, baseOz] = member.offset;
            const tightness = 1 - this.fogPressure * 0.34;
            const ox = baseOx * tightness;
            const oz = baseOz * tightness;
            const formX = this.leader.x + ox * cosine + oz * sine;
            const formZ = this.leader.z - ox * sine + oz * cosine;
            if (member === controller) {
                member.root.position.copy(this.leader);
            } else if (member.hp > 0) {
                let tx = formX;
                let tz = formZ;
                const target = member.target;
                if (member.state === STATES.LOOT_MAGNET && target && this.pickups.includes(target)) {
                    tx = target.x;
                    tz = target.z;
                } else if (member.state === STATES.COMBAT_RING_ENGAGE && target && target.hp > 0) {
                    const separation = distance(member.root.position, target);
                    if (separation > member.range - 1.2) {
                        tx = target.x;
                        tz = target.z;
                    } else {
                        tx = member.root.position.x;
                        tz = member.root.position.z;
                    }
                } else if (member.state === STATES.RETREAT && target && target.hp > 0) {
                    const awayX = this.leader.x - target.x;
                    const awayZ = this.leader.z - target.z;
                    const norm = Math.max(0.01, Math.hypot(awayX, awayZ));
                    tx = this.leader.x + awayX / norm * 5;
                    tz = this.leader.z + awayZ / norm * 5;
                } else if (member.state === STATES.EXTRACTING && this.calling) {
                    tx = this.calling.beacon.x + ox * 0.6;
                    tz = this.calling.beacon.z + oz * 0.6;
                }
                this.moveFollower(member, tx, tz, dt);
            } else if (member !== this.carriedMember) {
                member.root.position.y = 0.22;
                member.root.rotation.z = Math.PI / 2;
            }
            if (member !== this.carriedMember) {
                member.root.rotation.y = member.state === STATES.COMBAT_RING_ENGAGE && member.target && member.target.hp > 0
                    ? Math.atan2(member.target.x - member.root.position.x, member.target.z - member.root.position.z) : this.heading;
                member.root.rotation.z = member.hp <= 0 ? Math.PI / 2 : member.slipTime > 0 ? Math.sin(this.elapsed * 22) * 0.32 : 0;
            }
            member.root.visible = true;
            for (const ring of [member.inner, member.active, member.danger]) {
                ring.position.x = member.root.position.x;
                ring.position.z = member.root.position.z;
                ring.scale.set(this.visionScale, this.visionScale, 1);
                ring.visible = member.hp > 0;
            }
            const threatened = member.hp > 0 && this.enemies.some(enemy => enemy.hp > 0 && distance(member.root.position, enemy) < ZONES.DANGER);
            member.danger.material.opacity = member.hp > 0 && this.calling?.disrupted ? 0.27 + Math.sin(this.elapsed * 18) * 0.2 : threatened ? 0.19 : 0.045;
            member.active.material.opacity = member.state === STATES.COMBAT_RING_ENGAGE ? 0.42 : 0.13;
            if (member.staffVisual) member.staffVisual.rotation.y = Math.sin(this.elapsed * 2.4) * 0.24;
            if (member.root.userData.mixer) member.root.userData.mixer.update(dt);
        }
        this.updateCarriedMember();
        for (const hazard of this.hazards) {
            if (!hazard.armed) continue;
            hazard.warningRing.material.opacity = 0.24 + Math.sin(this.elapsed * 4) * 0.08;
            const victim = this.squad.find(member => member.hp > 0 && distance(member.root.position, hazard) < 1.05);
            if (!victim) continue;
            hazard.armed = false;
            this.scene.remove(hazard.root, hazard.warningRing);
            hazard.root.geometry.dispose();
            hazard.warningRing.geometry.dispose();
            hazard.warningRing.material.dispose();
            this.playSfx('damage');
            this.spawnParticles(hazard.x, hazard.z, 0xffdc56, 6, 2.4);
            this.spawnDamagePopup(victim.root.position.x, 2.2, victim.root.position.z, 'CRINGE', '#ffe46e');
            this.triggerScreenShake(0.1, 2.1);
            victim.slipTime = 1.1;
            victim.cringe = Math.min(100, victim.cringe + 34);
            for (const witness of this.squad) {
                if (witness !== victim && witness.hp > 0 && distance(witness.root.position, hazard) < 7) {
                    witness.cringe = Math.min(100, witness.cringe + 16);
                }
            }
            this.toast(`${victim.name} HIT A BANANA PEEL · CRINGE SPIKE`);
            this.queueBark('slip', victim.name);
            this.say('slip');
        }
        this.ring.position.x = this.leader.x;
        this.ring.position.z = this.leader.z;
        this.ring.scale.set(this.visionScale, this.visionScale, 1);
        this.gravityRing.visible = this.chatGravityTime > 0;
        this.gravityRing.scale.set(this.visionScale, this.visionScale, 1);
        this.gravityRing.position.set(this.leader.x, 0.16, this.leader.z);
        this.gravityRing.material.opacity = this.chatGravityTime > 0 ? 0.26 + Math.sin(this.elapsed * 11) * 0.16 : 0;
        const combo = this.comboCinematic;
        if (combo) {
            const wanted = new THREE.Vector3(combo.x + 14, 23, combo.z + 18);
            const cutIn = combo.time < 0.2;
            this.camera.position.lerp(wanted, Math.min(1, dt * (cutIn ? 13 : 6)));
            this.camera.lookAt(combo.x, 0.8, combo.z);
            this.camera.zoom = THREE.MathUtils.lerp(this.camera.zoom, cutIn ? 1.2 : 1.08, Math.min(1, dt * 9));
            this.camera.updateProjectionMatrix();
        } else {
            const wanted = new THREE.Vector3(this.leader.x + 25, 34, this.leader.z + 28);
            this.camera.position.lerp(wanted, Math.min(1, dt * 3.5));
            this.camera.lookAt(this.leader.x, 0, this.leader.z);
            if (Math.abs(this.camera.zoom - 1) > 0.001) {
                this.camera.zoom = THREE.MathUtils.lerp(this.camera.zoom, 1, Math.min(1, dt * 3));
                this.camera.updateProjectionMatrix();
            }
        }
    }

    applyEnemyDamage(enemy, damage, color, heavy = false) {
        const applied = damage * (enemy.contractId && enemy.shielded ? 0.22 : 1);
        enemy.hp -= applied;
        enemy.flash = Math.max(enemy.flash, heavy ? 0.24 : 0.18);
        this.spawnParticles(enemy.x, enemy.z, enemy.contractId && enemy.shielded ? 0x73efff : color, heavy ? 7 : 3, heavy ? 3.2 : 1.8);
        this.spawnDamagePopup(enemy.x, enemy.contractId ? 3.5 : 2.5, enemy.z, `-${Math.max(1, Math.round(applied))}`, enemy.contractId && enemy.shielded ? '#8cf5ff' : '#fff0cf');
        this.playSfx(heavy || applied >= 22 ? 'heavy' : 'hit');
        if (heavy || applied >= 22) {
            this.hitStopTime = Math.max(this.hitStopTime, 0.065);
            this.triggerScreenShake(0.18, 4);
        } else if (applied >= 12) {
            this.triggerScreenShake(0.1, 2.4);
        }
    }

    fire(from, to, color, damage, grenade = false, source = null) {
        const start = new THREE.Vector3(from.x, grenade ? 1.5 : 1.35, from.z);
        const end = new THREE.Vector3(to.x, grenade ? 1.1 : 1.4, to.z);
        const laser = Boolean(source && !grenade && (this.mutator.id === 'cursed-lasers' || source.weaponId === 'nix-rail'));
        let material = this.shotMaterials.get(color);
        if (!material) {
            material = new THREE.MeshBasicMaterial({ color });
            this.shotMaterials.set(color, material);
        }
        let shot = this.shotPool.pop();
        if (!shot) {
            shot = { mesh: new THREE.Mesh(grenade ? this.grenadeGeometry : this.projectileGeometry, material) };
            this.scene.add(shot.mesh);
        }
        shot.mesh.geometry = grenade ? this.grenadeGeometry : this.projectileGeometry;
        shot.mesh.material = material;
        shot.mesh.visible = true;
        shot.mesh.position.copy(start);
        shot.mesh.scale.set(1, 1, 1);
        if (laser) {
            const direction = end.clone().sub(start);
            shot.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
            shot.mesh.scale.set(0.72, Math.max(8, direction.length() * 13), 0.72);
        }
        Object.assign(shot, { start, end, age: 0, duration: grenade ? 0.48 : 0.18 });
        this.shots.push(shot);
        const outgoingDamage = damage * (source && this.mutator.id === 'cursed-lasers' ? 1.15 : 1);
        if (source) this.playSfx(grenade ? 'heavy' : 'shot');
        if (grenade) {
            if (source) {
                this.spawnParticles(to.x, to.z, color, 8, 3.6);
                this.triggerScreenShake(0.16, 3.5);
                this.hitStopTime = Math.max(this.hitStopTime, 0.055);
            }
            for (const enemy of this.enemies) {
                if (enemy.hp > 0 && Math.hypot(enemy.x - to.x, enemy.z - to.z) < 3.8) {
                    this.applyEnemyDamage(enemy, outgoingDamage * 0.7, color, true);
                }
            }
            if (source) {
                let friendlyHit = false;
                for (const member of this.squad) {
                    if (member.hp <= 0 || distance(member.root.position, to) >= 3.8) continue;
                    const friendlyDamage = Math.max(1, damage * 0.18);
                    member.hp = Math.max(0, member.hp - friendlyDamage);
                    member.cringe = Math.min(100, member.cringe + 24);
                    this.spawnDamagePopup(member.root.position.x, 2.2, member.root.position.z, `-${Math.round(friendlyDamage)}`, '#ff7888');
                    this.playSfx('damage');
                    friendlyHit = true;
                    if (member.hp <= 0) this.handleDowned(member, 'friendly fire');
                }
                if (friendlyHit) {
                    this.toast('GRANDPA G’S GRENADE · FRIENDLY FIRE / CRINGE SPIKE');
                    this.queueBark('down');
                }
            }
        } else if (to.hp !== undefined && outgoingDamage > 0) {
            this.applyEnemyDamage(to, outgoingDamage, color, false);
            if (source && this.mutator.id === 'zero-g') {
                const dx = to.x - from.x;
                const dz = to.z - from.z;
                const length = Math.max(0.01, Math.hypot(dx, dz));
                const shove = Math.min(2.4, Math.max(0.75, outgoingDamage * 0.075));
                const nx = THREE.MathUtils.clamp(to.x + dx / length * shove, -82, 82);
                const nz = THREE.MathUtils.clamp(to.z + dz / length * shove, -82, 82);
                if (!this.blocked(nx, to.z)) to.x = nx;
                if (!this.blocked(to.x, nz)) to.z = nz;
            }
        }
    }

    handleDowned(member, cause = 'Coureld fire') {
        if (member.isDowned) return;
        member.isDowned = true;
        const quip = cause === 'friendly fire' ? 'Grandpa G’s employee-of-the-month grenade' : cause === 'exploding snack' ? 'a suspiciously delicious ration' : 'an extremely hostile performance review';
        this.deathMoments.push(`${member.name} — ${quip}`);
        if (this.deathMoments.length > 6) this.deathMoments.shift();
        this.awardHype(22);
        this.queueBark('down', member.name);
        member.state = STATES.IDLE;
        member.root.visible = true;
        member.root.position.y = 0.22;
        member.root.rotation.z = Math.PI / 2;
        member.trait = null;
        member.traitTime = 0;
        if (member === this.carriedMember) this.carriedMember = null;
        this.toast(`${member.name} DOWN · C TO DRAG · CHOOSE BEACON TERMS TO EXTRACT`);
        if (this.radioTime < 1) this.say('danger');
        if (member === this.controlled) {
            this.controlled = this.squad.find(candidate => candidate.hp > 0) || null;
            if (this.controlled) {
                this.leader.copy(this.controlled.root.position);
                this.toast(`${member.name} DOWN · CONTROL TRANSFERRED TO ${this.controlled.name}`);
            }
        }
    }

    applyBreakdown(member) {
        const traits = ['UNCONTROLLABLE TAUNTING', 'BLIND BULLET SPRAY', 'CORPSE FEIGNING'];
        member.trait = traits[Math.floor(Math.random() * traits.length)];
        member.traitTime = 7;
        member.cringe = Math.max(0, member.cringe - 38);
        this.toast(`${member.name} BREAKDOWN · ${member.trait} (7s)`);
        this.queueBark('breakdown', member.name);
        if (this.radioTime < 1) this.say('breakdown');
    }

    updatePanic(step) {
        for (const member of this.squad) {
            if (member.hp <= 0) continue;
            let pressure = 0;
            for (const enemy of this.enemies) {
                if (enemy.hp <= 0) continue;
                const gap = distance(member.root.position, enemy);
                if (gap >= ZONES.DANGER) continue;
                const fear = enemy.contractId ? 14 : enemy.type === 'boss' ? 18 : enemy.type === 'general' ? 12 : enemy.type === 'sniper' ? 9 : enemy.type === 'scout' ? 7 : 4;
                pressure += fear * (1 - gap / ZONES.DANGER);
            }
            member.cringe = THREE.MathUtils.clamp(member.cringe + (pressure > 0 ? pressure * member.panicGain * step * 0.46 : -member.composure * step), 0, 100);
            if (member.cringe >= member.breakdownAt && !member.trait) this.applyBreakdown(member);
        }
    }

    // Smooth pursuit/rendering runs per frame; target choice and all damage run at 5 Hz.
    updateEnemies(dt) {
        for (const enemy of this.enemies) {
            if (enemy.hp <= 0) continue;
            enemy.flash = Math.max(0, enemy.flash - dt);
            enemy.hitFlashMesh.visible = enemy.flash > 0;
            enemy.hitFlashMaterial.opacity = enemy.flash > 0 ? Math.min(0.72, enemy.flash * 4.2) : 0;
            enemy.root.scale.setScalar(enemy.flash > 0 ? 1 + (enemy.flash / 0.24) * 0.025 : 1);
            if (enemy.prismTag) {
                if (enemy.prismTaggedUntil <= this.elapsed) {
                    enemy.prismTaggedUntil = 0;
                    enemy.prismTag.visible = false;
                } else {
                    enemy.prismTag.rotation.y += dt * 2.8;
                    enemy.prismTag.rotation.z = 0.78 + Math.sin(this.elapsed * 5) * 0.12;
                }
            }
            enemy.healthBar.visible = enemy.engaged > 0;
            enemy.focusMarker.visible = this.focusTarget === enemy && this.focusOrderTime > 0;
            if (enemy.focusMarker.visible) {
                const pulse = 1 + Math.sin(this.elapsed * 9) * 0.055;
                enemy.focusMarker.scale.set(pulse, pulse, pulse);
            }
            const healthRatio = THREE.MathUtils.clamp(enemy.hp / enemy.maxHp, 0, 1);
            if (healthRatio !== enemy.healthBarRatio) {
                enemy.healthBarRatio = healthRatio;
                enemy.healthBarFill.scale.x = 1.12 * Math.max(0.02, healthRatio);
                enemy.healthBarFill.position.x = -0.56 * (1 - healthRatio);
                enemy.healthBarFill.material = healthRatio <= 0.3 ? this.enemyHealthCriticalMaterial : this.enemyHealthFillMaterial;
            }
            const contract = enemy.contractId ? eliteContracts.find(item => item.id === enemy.contractId) : null;
            if (contract?.gimmick === 'shield') {
                enemy.shieldCycle += dt;
                enemy.shielded = enemy.shieldCycle % 7.5 < 4.5;
                enemy.shieldBubble.visible = enemy.shielded;
                enemy.shieldBubble.material.opacity = enemy.shielded ? 0.16 + Math.sin(this.elapsed * 8) * 0.04 : 0;
            } else if (contract?.gimmick === 'jammer') {
                enemy.gimmickRing.position.set(enemy.x, 0.13, enemy.z);
                enemy.gimmickRing.material.opacity = 0.16 + Math.sin(this.elapsed * 3.5) * 0.045;
            } else if (contract?.gimmick === 'mortar') {
                if (enemy.strikeTime > 0) {
                    enemy.strikeTime = Math.max(0, enemy.strikeTime - dt);
                    const pulse = 1 + Math.sin(this.elapsed * 18) * 0.1;
                    enemy.gimmickRing.position.set(enemy.strikeTarget.x, 0.14, enemy.strikeTarget.z);
                    enemy.gimmickRing.scale.set(pulse, pulse, 1);
                    enemy.gimmickRing.material.opacity = 0.62 + Math.sin(this.elapsed * 20) * 0.2;
                    if (enemy.strikeTime <= 0) {
                        enemy.gimmickRing.visible = false;
                        let hitCount = 0;
                        for (const member of this.squad) {
                            if (member.hp <= 0 || distance(member.root.position, enemy.strikeTarget) > 3.5) continue;
                            member.hp = Math.max(0, member.hp - 27);
                            member.cringe = Math.min(100, member.cringe + 12);
                            this.spawnDamagePopup(member.root.position.x, 2.2, member.root.position.z, '-27', '#ff586b');
                            hitCount++;
                            if (member.hp <= 0) this.handleDowned(member, 'mortar strike');
                        }
                        this.spawnParticles(enemy.strikeTarget.x, enemy.strikeTarget.z, 0xff4d61, 12, 4.2);
                        this.playSfx(hitCount ? 'heavy' : 'damage');
                        if (hitCount) {
                            this.triggerScreenShake(0.2, 5);
                            this.hitStopTime = Math.max(this.hitStopTime, 0.06);
                        }
                        this.toast(hitCount ? `CINDER IMPACT · ${hitCount} OPERATOR${hitCount > 1 ? 'S' : ''} CAUGHT` : 'CINDER IMPACT · CLEAN DODGE');
                        enemy.strikeClock = 5.7;
                    }
                } else {
                    enemy.strikeClock -= dt;
                    if (enemy.strikeClock <= 0) {
                        enemy.strikeTarget = { x: this.leader.x, z: this.leader.z };
                        enemy.strikeTime = 1.45;
                        enemy.gimmickRing.visible = true;
                        enemy.gimmickRing.position.set(enemy.strikeTarget.x, 0.14, enemy.strikeTarget.z);
                        this.toast('RED GROUND RING · CINDER MORTAR INBOUND · MOVE!');
                        if (this.radioTime < 1) this.say('eliteStrike');
                    }
                }
            }
            const living = this.squad.filter(member => member.hp > 0);
            living.sort((a, b) => {
                const score = member => distance(member.root.position, enemy) + (member.trait === 'CORPSE FEIGNING' ? 40 : 0) - (member.trait === 'UNCONTROLLABLE TAUNTING' ? 35 : 0);
                return score(a) - score(b);
            });
            const target = living[0];
            if (target && enemy.engaged > 0) {
                const gap = distance(enemy, target.root.position);
                if (gap > enemy.spec.ring - 0.5 && gap < 24) {
                    const step = Math.min(enemy.spec.speed * dt, gap - enemy.spec.ring + 0.5);
                    const nx = enemy.x + (target.root.position.x - enemy.x) / gap * step;
                    const nz = enemy.z + (target.root.position.z - enemy.z) / gap * step;
                    if (!this.blocked(nx, enemy.z)) enemy.x = nx;
                    if (!this.blocked(enemy.x, nz)) enemy.z = nz;
                }
                enemy.root.rotation.y = Math.atan2(target.root.position.x - enemy.x, target.root.position.z - enemy.z);
            }
            if (this.chatGravityTime > 0 && enemy.engaged > 0) {
                const dx = this.leader.x - enemy.x;
                const dz = this.leader.z - enemy.z;
                const gap = Math.max(0.01, Math.hypot(dx, dz));
                if (gap > 4.5 && gap < 21) {
                    const pull = Math.min(2.5 * dt, gap - 4.5);
                    const nx = enemy.x + dx / gap * pull;
                    const nz = enemy.z + dz / gap * pull;
                    if (!this.blocked(nx, enemy.z)) enemy.x = nx;
                    if (!this.blocked(enemy.x, nz)) enemy.z = nz;
                }
            }
            enemy.root.position.set(enemy.x, 0, enemy.z);
            const ringScale = this.visionScale * (this.chatGravityTime > 0 ? 1.28 : 1);
            enemy.ring.scale.set(ringScale, ringScale, 1);
            enemy.ring.position.x = enemy.x;
            enemy.ring.position.z = enemy.z;
            enemy.ring.material.opacity = enemy.engaged > 0 ? 0.95 : enemy.type === 'militia' ? 0.45 : 0.68;
            const warningRange = enemy.spec.ring + ZONES.INNER + (this.chatGravityTime > 0 ? 2.2 : 0);
            const warningTarget = this.squad.filter(member => member.hp > 0 && distance(member.root.position, enemy) <= warningRange)
                .sort((a, b) => distance(a.root.position, enemy) - distance(b.root.position, enemy))[0];
            const telegraphActive = enemy.engaged > 0 && enemy.cooldown <= 0.56 && warningTarget;
            enemy.attackLine.visible = Boolean(telegraphActive);
            if (telegraphActive) {
                const positions = enemy.attackLine.geometry.attributes.position;
                positions.setXYZ(0, enemy.x, 0.18, enemy.z);
                positions.setXYZ(1, warningTarget.root.position.x, 0.18, warningTarget.root.position.z);
                positions.needsUpdate = true;
                enemy.attackLine.material.opacity = 0.35 + Math.sin(this.elapsed * 28) * 0.28;
            }
            if (enemy.root.userData.mixer) enemy.root.userData.mixer.update(dt);
        }
    }

    combatTick(step) {
        for (const enemy of this.enemies) {
            if (enemy.hp <= 0) continue;
            const gravityBoost = this.chatGravityTime > 0 ? 2.2 : 0;
            const overlap = this.squad.some(member => member.hp > 0 && distance(member.root.position, enemy) <= ZONES.ACTIVE + enemy.spec.ring + gravityBoost);
            if (overlap) {
                if (enemy.engaged <= 0 && this.radioTime < 1) {
                    this.say('fight');
                    this.sound(this.alertSound);
                }
                enemy.engaged = 1.4;
            } else {
                enemy.engaged = Math.max(0, enemy.engaged - step);
            }
            enemy.cooldown -= step;
        }
        if (this.comboCooldown <= 0 && !this.comboCinematic) {
            for (const enemy of this.enemies) {
                if (enemy.hp <= 0 || enemy.engaged <= 0) continue;
                const closeMember = this.squad.find(member => member.hp > 0 && distance(member.root.position, enemy) <= ZONES.INNER + 1.8);
                if (!closeMember) continue;
                this.triggerCombo(closeMember, enemy);
                break;
            }
        }
        this.updatePanic(step);
        const leader = this.controlled || this.squad.find(member => member.hp > 0);
        if (!leader) {
            this.end(false, 'FIRETEAM LOST');
            return;
        }
        const leaderTarget = this.enemies.find(enemy => enemy.hp > 0 && enemy.engaged > 0 && distance(leader.root.position, enemy) <= leader.range);
        leader.state = this.calling ? STATES.EXTRACTING : leaderTarget ? STATES.COMBAT_RING_ENGAGE : this.pickups.some(p => distance(leader.root.position, p) < 5) ? STATES.LOOT_MAGNET : STATES.IDLE;
        leader.target = leaderTarget || null;
        for (const member of this.squad.filter(item => item !== leader)) {
            if (member.hp <= 0) continue;
            const decision = chooseFollowerState(member, this.leader, this.enemies, this.pickups, this.calling);
            member.state = decision.state === STATES.LOOT_MAGNET && member.stuckUntil > this.elapsed ? STATES.IDLE : decision.state;
            member.target = member.state === STATES.IDLE ? null : decision.target;
        }
        for (const member of this.squad) {
            if (member.hp <= 0) continue;
            member.cooldown -= step;
            if (member.cooldown > 0) continue;
            let target = null;
            let nearest = Infinity;
            const maxRange = member.range + (member.trait === 'BLIND BULLET SPRAY' ? 4 : 0);
            const focusActive = this.focusTarget && this.focusOrderTime > 0 && this.focusTarget.hp > 0 && this.focusTarget.engaged > 0;
            const candidates = this.enemies.filter(enemy => enemy.hp > 0 && enemy.engaged > 0 && distance(member.root.position, enemy) <= maxRange && (!focusActive || enemy === this.focusTarget));
            for (const enemy of candidates) {
                const gap = distance(member.root.position, enemy);
                if (gap < nearest) {
                    target = enemy;
                    nearest = gap;
                }
            }
            if (!target) continue;
            const mutated = member.mutation;
            const color = this.mutator.id === 'cursed-lasers' ? 0xff45c8 : mutated ? 0xf04cff : member.weaponColor || (member.type === 'bomber' ? 0xffd56b : 0xff9a4c);
            const shotCount = member.shotsFired = (member.shotsFired || 0) + 1;
            const novaPulse = member.weaponId === 'nova-prism' && shotCount % 4 === 0;
            const nixPierce = member.weaponId === 'nix-rail' && shotCount % 3 === 0 && member.trait !== 'BLIND BULLET SPRAY';
            const burst = member.trait === 'BLIND BULLET SPRAY' ? 2 + (Math.random() < 0.5 ? 1 : 0) : 1;
            let attackDamage = member.damage;
            for (let shot = 0; shot < burst; shot++) {
                const shotTarget = member.trait === 'BLIND BULLET SPRAY' ? candidates[Math.floor(Math.random() * candidates.length)] : target;
                const spreadDamage = member.trait === 'BLIND BULLET SPRAY' ? member.damage * random(0.22, 0.64) : member.damage;
                const damage = spreadDamage * (mutated ? 1.4 : 1) * (novaPulse && shot === 0 ? 1.2 : 1);
                attackDamage = damage;
                const grenade = member.type === 'bomber' && !mutated && member.trait !== 'BLIND BULLET SPRAY';
                this.fire(member.root.position, shotTarget, color, damage, grenade, member);
            }
            if (novaPulse && member.trait !== 'BLIND BULLET SPRAY') {
                const pulseColor = this.mutator.id === 'cursed-lasers' ? 0xff45c8 : mutated ? 0xf04cff : 0xff62ca;
                for (const splashTarget of this.enemies) {
                    if (splashTarget === target || splashTarget.hp <= 0 || distance(splashTarget, target) > 4.1) continue;
                    this.fire(member.root.position, splashTarget, pulseColor, attackDamage * 0.48, false, member);
                }
                this.sound(this.novaSkillSound);
                this.queueBark('novaSkill', member.name);
            }
            if (nixPierce) {
                const dx = (target.x - member.root.position.x) / Math.max(0.01, nearest);
                const dz = (target.z - member.root.position.z) / Math.max(0.01, nearest);
                const throughTarget = candidates.map(enemy => {
                    const ex = enemy.x - member.root.position.x;
                    const ez = enemy.z - member.root.position.z;
                    return { enemy, along: ex * dx + ez * dz, cross: Math.abs(ex * dz - ez * dx) };
                }).filter(item => item.enemy !== target && item.along > nearest + 0.8 && item.cross < 1.35)
                    .sort((a, b) => a.along - b.along)[0];
                if (throughTarget) {
                    this.fire(member.root.position, throughTarget.enemy, color, attackDamage * 0.72, false, member);
                    this.sound(this.nixSkillSound);
                    this.queueBark('nixSkill', member.name);
                }
            }
            member.cooldown = member.rate * (member.sugarRush > 0 ? 0.68 : 1) * (member.panic > 0 ? 1.45 : 1) * (1 + Math.min(0.32, member.cargoWeight * 0.055)) * (member.trait === 'BLIND BULLET SPRAY' ? 0.8 : 1);
            if (member === this.controlled) this.sound(this.fireSound);
        }
        for (const enemy of this.enemies) {
            if (enemy.hp <= 0 || enemy.engaged <= 0 || enemy.cooldown > 0) continue;
            const targets = this.squad.filter(member => member.hp > 0 && distance(member.root.position, enemy) <= enemy.spec.ring + ZONES.INNER + (this.chatGravityTime > 0 ? 2.2 : 0));
            if (!targets.length) continue;
            const nonFeigning = targets.filter(member => member.trait !== 'CORPSE FEIGNING');
            const targetPool = nonFeigning.length ? nonFeigning : targets;
            const target = targetPool[Math.floor(Math.random() * targetPool.length)];
            this.fire(enemy, { x: target.root.position.x, z: target.root.position.z, hp: 0 }, 0xd16aff, 0);
            const hit = enemy.spec.damage * (target.trait === 'CORPSE FEIGNING' ? 0.35 : 1);
            const wasAboveCritical = target.hp > target.maxHp * 0.25;
            target.hp = Math.max(0, target.hp - hit);
            this.spawnDamagePopup(target.root.position.x, 2.2, target.root.position.z, `-${Math.round(hit)}`, '#ff7b8a');
            this.playSfx('damage');
            if (hit >= 13) this.triggerScreenShake(0.11, 2.8);
            if (hit >= 22) this.hitStopTime = Math.max(this.hitStopTime, 0.045);
            target.cringe = Math.min(100, target.cringe + hit * 0.24);
            enemy.cooldown = enemy.spec.rate;
            if (target.hp > 0 && wasAboveCritical && target.hp <= target.maxHp * 0.25) this.queueBark('critical', target.name);
            if (target.hp > 0 && ['sniper', 'general', 'boss'].includes(enemy.type) && Math.random() < 0.16) {
                target.panic = 1.8;
                target.cringe = Math.min(100, target.cringe + 9);
                this.toast(`${target.name} · PANIC STUMBLE!`);
                this.queueBark('panic', target.name);
            }
            if (target.hp <= 0) this.handleDowned(target, 'Coureld fire');
        }
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const enemy = this.enemies[i];
            if (enemy.hp > 0) continue;
            if (enemy.contractId) this.completeHunt(enemy);
            if (this.focusTarget === enemy) {
                this.focusTarget = null;
                this.focusOrderTime = 0;
                this.toast(`FOCUS ORDER COMPLETE · ${enemy.spec.label} NEUTRALIZED`);
            }
            this.spawnParticles(enemy.x, enemy.z, enemy.contractId ? 0xff77d3 : enemy.type === 'boss' || enemy.type === 'general' ? 0xffb264 : 0xc58aff, enemy.contractId || enemy.type === 'boss' ? 12 : 6, enemy.contractId || enemy.type === 'boss' ? 4 : 2.5);
            this.spawnDamagePopup(enemy.x, 2.7, enemy.z, 'NEUTRALIZED', '#ffe1a1');
            this.scene.remove(enemy.root, enemy.ring, enemy.gimmickRing, enemy.attackLine);
            enemy.attackLine.geometry.dispose();
            enemy.attackLine.material.dispose();
            enemy.hitFlashMaterial.dispose();
            enemy.ring.geometry.dispose();
            enemy.ring.material.dispose();
            if (enemy.gimmickRing) {
                enemy.gimmickRing.geometry.dispose();
                enemy.gimmickRing.material.dispose();
            }
            if (enemy.shieldBubble) {
                enemy.shieldBubble.geometry.dispose();
                enemy.shieldBubble.material.dispose();
            }
            this.enemies.splice(i, 1);
            this.kills++;
            this.awardHype(6);
            const tier = Math.min(4, enemy.spec.tier + (Math.random() < 0.11 ? 1 : 0));
            this.spawnPickup(enemy.x, enemy.z, tier);
            if (this.mutator.id === 'exploding-snacks') this.spawnPickup(enemy.x + random(-1.1, 1.1), enemy.z + random(-1.1, 1.1), 0, { explosiveSnack: true, snack: false });
            if (enemy.type === 'boss' || enemy.type === 'general') this.toast(`${enemy.spec.label} ELIMINATED · HIGH-VALUE DROP`);
        }
        if (this.squad.every(member => member.hp <= 0)) this.end(false, 'FIRETEAM LOST');
    }

    explodeSnack(collector, x, z) {
        for (const enemy of this.enemies) {
            if (enemy.hp <= 0 || Math.hypot(enemy.x - x, enemy.z - z) > 5) continue;
            this.applyEnemyDamage(enemy, 44, 0xffb454, true);
            enemy.engaged = Math.max(enemy.engaged, 1.2);
        }
        let teammateHit = false;
        for (const member of this.squad) {
            if (member.hp <= 0 || distance(member.root.position, { x, z }) > 4.1) continue;
            member.hp = Math.max(0, member.hp - 13);
            member.cringe = Math.min(100, member.cringe + 17);
            this.spawnDamagePopup(member.root.position.x, 2.2, member.root.position.z, '-13', '#ff7888');
            this.playSfx('damage');
            teammateHit = true;
            if (member.hp <= 0) this.handleDowned(member, 'exploding snack');
        }
        this.spawnParticles(x, z, 0xffa04b, 12, 4.3);
        this.playSfx('heavy');
        this.triggerScreenShake(0.18, 4.2);
        this.hitStopTime = Math.max(this.hitStopTime, 0.06);
        this.toast(`${collector.name} OPENED AN EXPLODING SNACK · ${teammateHit ? 'FRIENDLY FIRE!' : 'EVERYONE DUCK!'}`);
    }

    updatePickups(dt) {
        for (let i = this.pickups.length - 1; i >= 0; i--) {
            const pickup = this.pickups[i];
            pickup.age += dt;
            pickup.root.userData.crystal.rotation.y += dt * 1.8;
            if (pickup.mutation) {
                pickup.root.position.y = 0.08 + Math.sin(pickup.age * 3) * 0.18;
            } else {
                pickup.root.userData.crystal.position.y = 0.95 + Math.sin(pickup.age * 3) * 0.18;
            }
            const collector = this.squad.find(member => member.hp > 0 && distance(member.root.position, pickup) < ZONES.INNER);
            if (collector) {
                this.loot[pickup.tier]++;
                this.addCursedCargo(collector, pickup.tier);
                this.spawnParticles(pickup.x, pickup.z, tiers[pickup.tier].color, pickup.tier >= 3 ? 10 : 6, 2.6);
                this.spawnDamagePopup(collector.root.position.x, 2.8, collector.root.position.z, pickup.mutation ? 'RELIC' : `+${tiers[pickup.tier].value} CR`, `#${tiers[pickup.tier].color.toString(16).padStart(6, '0')}`);
                this.playSfx('pickup');
                this.scene.remove(pickup.root);
                this.pickups.splice(i, 1);
                if (pickup.mutation) {
                    this.equipMutation(collector);
                    this.toast(`${collector.name} EQUIPPED MOTHER'S STATIC · STAFF + CURSED HAUL ${collector.cargoWeight.toFixed(1)}`);
                    if (this.radioTime < 1) this.say('mutation');
                } else if (pickup.explosiveSnack) {
                    this.explodeSnack(collector, pickup.x, pickup.z);
                } else if (pickup.snack) {
                    collector.sugarRush = 7;
                    this.toast(`${collector.name} STOLE CURSED SNACKS · SUGAR RUSH!`);
                    if (this.radioTime < 1) this.say('snack');
                } else {
                    const load = pickup.tier >= 2 ? ` · CURSED HAUL ${collector.cargoWeight.toFixed(1)} / SLOWER` : '';
                    this.toast(`${collector.name} GOT ${tiers[pickup.tier].name} · +${tiers[pickup.tier].value} CR${load}`);
                    if (pickup.tier >= 2 && this.radioTime < 1) this.say('loot');
                }
            }
        }
    }

    updateExtraction(dt) {
        const nearby = this.beacons.find(beacon => this.elapsed < beacon.closeAt && distance(this.leader, beacon) < 10);
        const prompt = document.querySelector('#prompt');
        const channel = document.querySelector('#channel');
        const channelFill = channel.querySelector('i');
        const panel = document.querySelector('#extraction-panel');
        const availableBeacon = this.calling ? null : nearby;
        panel.classList.toggle('show', Boolean(availableBeacon));
        panel.setAttribute('aria-hidden', String(!availableBeacon));
        for (const button of panel.querySelectorAll('[data-extraction]')) button.disabled = !availableBeacon;
        if (availableBeacon) {
            const rawValue = this.haulValue();
            const quoteKey = `${availableBeacon.index}:${rawValue}`;
            if (this.extractionQuoteKey !== quoteKey) {
                this.extractionQuoteKey = quoteKey;
                panel.querySelector('.extract-heading').textContent = `${availableBeacon.name} · SETTLEMENT TERMS`;
                for (const button of panel.querySelectorAll('[data-extraction]')) {
                    const plan = extractionPlans[button.dataset.extraction];
                    button.querySelector('.extract-payout').textContent = `${Math.floor(rawValue * plan.multiplier).toLocaleString()} CR`;
                }
                panel.querySelector('.extract-take').textContent = `CURRENT HAUL · ${rawValue.toLocaleString()} CR BEFORE CASUALTY LOSSES`;
            }
        }
        if (this.calling) {
            const call = this.calling;
            const beacon = call.beacon;
            const plan = call.plan;
            if (this.elapsed >= beacon.closeAt) {
                this.calling = null;
                this.extractionPlan = null;
                this.toast('EXTRACTION ROUTE CLOSED!');
            } else {
                const onPad = distance(this.leader, beacon) < beaconPadRadius;
                const jammer = this.enemies.find(enemy => enemy.hp > 0 && enemy.contractId && eliteContracts.find(item => item.id === enemy.contractId)?.gimmick === 'jammer' && distance(enemy, beacon) < 15);
                call.disrupted = onPad && (Boolean(jammer) || this.enemies.some(enemy => enemy.hp > 0 && enemy.engaged > 0 && distance(enemy, beacon) < 7.5));
                if (onPad && !call.disrupted) call.progress += dt;
                if (!onPad) call.progress = Math.max(0, call.progress - dt * 0.8);
                if (!call.wave && call.progress >= 0.8) {
                    call.wave = true;
                    const angle = Math.atan2(this.leader.z - beacon.z, this.leader.x - beacon.x) + Math.PI;
                    const response = plan.id === 'fast' ? ['militia', 'militia'] : plan.id === 'overcharge'
                        ? ['militia', 'militia', 'militia', 'scout', 'sniper'] : ['militia', 'militia', 'militia'];
                    response.forEach((type, index) => {
                        const offset = index - (response.length - 1) / 2;
                        const a = angle + offset * 0.3;
                        const radius = plan.id === 'overcharge' ? 10.2 : 9.5;
                        this.spawnEnemy(type, beacon.x + Math.cos(a) * radius, beacon.z + Math.sin(a) * radius);
                    });
                    this.toast(plan.id === 'overcharge' ? 'OVERCHARGE PINGED THE ZONE · HEAVY RESPONSE INBOUND!' : 'COURELD RESPONSE TEAM · CLEAR THE PAD!');
                }
                const progress = Math.min(100, Math.round(call.progress / plan.seconds * 100));
                const disruptingElite = this.enemies.find(enemy => enemy.hp > 0 && enemy.contractId && eliteContracts.find(item => item.id === enemy.contractId)?.gimmick === 'jammer' && distance(enemy, beacon) < 15);
                prompt.textContent = disruptingElite ? `SIGNAL JAMMED BY ${eliteContracts.find(item => item.id === disruptingElite.contractId).callsign} · ELIMINATE TARGET` : call.disrupted ? `CHANNEL JAMMED · CLEAR THE PURPLE RINGS FROM ${beacon.name}` :
                    onPad ? `${plan.label} · ${progress}% · HOLD INSIDE THE PAD${this.carriedMember ? ' · DRAGGING ' + this.carriedMember.name : ''}` : `RETURN TO ${beacon.name} · CHANNEL DECAYING`;
                channel.classList.add('show');
                channel.classList.toggle('disrupted', call.disrupted);
                channelFill.style.width = `${progress}%`;
                channel.setAttribute('aria-valuenow', String(progress));
                channel.setAttribute('aria-valuetext', `${progress}%${call.disrupted ? ', disrupted' : ''}`);
                if (call.progress >= plan.seconds) this.end(true, 'EXTRACTION COMPLETE');
            }
        } else {
            channel.classList.remove('show', 'disrupted');
            channelFill.style.width = '0%';
            channel.setAttribute('aria-valuenow', '0');
            channel.setAttribute('aria-valuetext', '0%');
            const downed = this.squad.find(member => member.hp <= 0 && member !== this.controlled && distance(member.root.position, this.leader) < 3.2);
            prompt.textContent = this.carriedMember ? `C · SET DOWN ${this.carriedMember.name}  |  DRAG INTO A BEACON’S FLOOR RING` :
                downed ? `C · DRAG ${downed.name} TO THE EXTRACTION FLOOR RING` : nearby ? `CHOOSE TERMS AT ${nearby.name} · E TO FOCUS OPTIONS` : '';
        }
        for (const beacon of this.beacons) {
            const open = this.elapsed < beacon.closeAt;
            const active = this.calling?.beacon === beacon;
            beacon.ring.material.color.setHex(!open ? 0x794456 : active && this.calling.disrupted ? 0xff3e58 : 0x65e4d3);
            beacon.ring.material.opacity = active && this.calling.disrupted ? 0.56 + Math.sin(this.elapsed * 20) * 0.38 : 0.85;
            beacon.bulb.material = open ? beacon.openMaterial : beacon.closedMaterial;
            beacon.light.intensity = open ? active && this.calling.disrupted ? 7 : 14 : 0;
            beacon.scooter.visible = open && active;
            beacon.scooter.position.y = 0.45 + Math.sin(this.elapsed * 4) * 0.12;
        }
    }

    createDebriefCard(stats) {
        const canvas = document.createElement('canvas');
        canvas.width = 1200;
        canvas.height = 630;
        const ctx = canvas.getContext('2d');
        const background = ctx.createLinearGradient(0, 0, 1200, 630);
        background.addColorStop(0, '#091622');
        background.addColorStop(0.58, '#12323b');
        background.addColorStop(1, '#30182f');
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#5bdee050';
        ctx.lineWidth = 2;
        for (let i = 0; i < 12; i++) {
            ctx.beginPath();
            ctx.arc(1065, 75, 52 + i * 23, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.fillStyle = '#65d8d1';
        ctx.font = '700 24px Orbitron, sans-serif';
        ctx.fillText('COURELD EXCLUSION ZONE · DAILY CONTRACT', 58, 62);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 62px Orbitron, sans-serif';
        ctx.fillText('COURELD', 56, 153);
        ctx.fillStyle = '#ff9d43';
        ctx.fillText('EXTRACTION', 422, 153, 740);
        ctx.fillStyle = stats.success ? '#82f2d0' : '#ff6479';
        ctx.font = '700 30px Orbitron, sans-serif';
        ctx.fillText(stats.success ? 'EXTRACTION COMPLETE' : 'SIGNAL LOST', 62, 205);
        ctx.fillStyle = '#ffb1ef';
        ctx.font = '700 20px Orbitron, sans-serif';
        ctx.fillText(stats.mutator, 63, 250, 1030);
        ctx.fillStyle = '#d9eded';
        ctx.font = '700 17px Inter, sans-serif';
        ctx.fillText(stats.headline, 63, 280, 1020);
        ctx.fillStyle = '#79e8d5';
        ctx.font = '700 15px Orbitron, sans-serif';
        const planLabel = stats.extractionPlan ? `${stats.extractionPlan.label} · ${stats.extractionPlan.seconds}s · ${Math.round(stats.extractionPlan.multiplier * 100)}% PAYOUT` : 'NO BEACON CASH-OUT';
        ctx.fillText(`BEACON TERMS · ${planLabel}`, 63, 319, 1020);
        const statsY = 362;
        const statBlocks = [
            ['SCRAP HAULED', `${stats.rawValue.toLocaleString()} CR`],
            ['SECURED', `${stats.value.toLocaleString()} CR`],
            ['COURELD DOWN', String(stats.kills)],
            ['SQUAD OUT', `${stats.extracted}/4`]
        ];
        statBlocks.forEach(([label, value], index) => {
            const x = 62 + index * 274;
            ctx.fillStyle = '#153540';
            ctx.fillRect(x, statsY - 43, 246, 108);
            ctx.strokeStyle = '#70e3d755';
            ctx.strokeRect(x, statsY - 43, 246, 108);
            ctx.fillStyle = '#9cc6ca';
            ctx.font = '700 14px Inter, sans-serif';
            ctx.fillText(label, x + 15, statsY - 13);
            ctx.fillStyle = '#ffffff';
            ctx.font = '700 28px Orbitron, sans-serif';
            ctx.fillText(value, x + 15, statsY + 31);
        });
        ctx.fillStyle = '#ffbd68';
        ctx.font = '700 16px Inter, sans-serif';
        ctx.fillText('MOST RIDICULOUS CASUALTY:', 62, 470);
        ctx.fillStyle = '#f0e9dc';
        ctx.font = '600 22px Inter, sans-serif';
        ctx.fillText(stats.funniestDeath, 62, 500, 1070);
        ctx.fillStyle = '#ffbd68';
        ctx.font = '700 16px Inter, sans-serif';
        ctx.fillText(`ELITE CONTRACT · ${stats.contractLine}`, 62, 540, 1070);
        ctx.fillStyle = '#8daeb5';
        ctx.font = '600 14px Inter, sans-serif';
        ctx.fillText(`${stats.time} FIELD TIME · ${stats.rescued} RESCUED · SALVAGE +${stats.salvageEarned} (BANK ${stats.salvageBank}) · SEED ${stats.seed} · HYPE +${stats.hypeBonus}`, 62, 575, 1070);
        ctx.fillStyle = '#ff9d43';
        ctx.fillRect(62, 594, 78, 5);
        return canvas;
    }

    downloadDebriefCard(canvas) {
        const link = document.createElement('a');
        link.download = 'coureld-extraction-debrief.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
    }

    async shareDebriefCard(canvas, text) {
        if (navigator.share && navigator.canShare && typeof File !== 'undefined') {
            try {
                const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
                if (blob) {
                    const file = new File([blob], 'coureld-extraction-debrief.png', { type: 'image/png' });
                    if (navigator.canShare({ files: [file] })) {
                        await navigator.share({ files: [file], title: 'COURELD EXTRACTION mission debrief', text });
                        return;
                    }
                }
            } catch (error) {
                if (error?.name === 'AbortError') return;
            }
        }
        this.downloadDebriefCard(canvas);
        this.toast('DEBRIEF PNG SAVED · ATTACH IT TO YOUR POST');
    }

    async copyGameLink() {
        const url = new URL(window.location.href);
        url.searchParams.set('seed', String(this.runSeed));
        const text = `VIEWER CHALLENGE: Can your squad beat my COURELD EXTRACTION run? Deploy against map seed ${this.runSeed}: ${url.toString()}`;
        let copied = false;
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(text);
                copied = true;
            }
        } catch {}
        if (!copied) {
            const field = document.createElement('textarea');
            field.value = text;
            field.setAttribute('readonly', '');
            field.style.position = 'fixed';
            field.style.opacity = '0';
            document.body.appendChild(field);
            field.select();
            try { copied = document.execCommand('copy'); } catch {}
            field.remove();
        }
        const status = document.querySelector('#link-status');
        status.textContent = copied ? 'GAME LINK + MAP SEED COPIED · DROP IT IN CHAT!' : `COPY THIS LINK: ${url.toString()}`;
        if (copied) this.toast('RUN LINK COPIED · CHAT CAN REPLAY YOUR MAP SEED');
    }

    end(success, title) {
        if (this.phase !== 'playing') return;
        this.phase = 'ended';
        this.manualPaused = false;
        document.querySelector('#pause-screen').classList.remove('open');
        document.querySelector('#pause-button').disabled = true;
        document.querySelector('#pause-button').setAttribute('aria-pressed', 'false');
        this.comboCinematic = null;
        this.comboEffect.root.visible = false;
        this.comboOverlay.classList.remove('show');
        for (const popup of this.floatTexts) popup.element.remove();
        this.floatTexts.length = 0;
        for (const particle of this.particles) this.scene.remove(particle.mesh);
        this.particles.length = 0;
        this.music.pause();
        this.blackoutAudio.pause();
        this.fireSound.pause();
        this.novaSkillSound.pause();
        this.nixSkillSound.pause();
        this.alertSound.pause();
        document.querySelector('#dead-air-static')?.classList.remove('active', 'spike');
        if (this.audioContext && this.distortionGain) {
            this.distortionGain.gain.setTargetAtTime(0.0001, this.audioContext.currentTime, 0.08);
        }
        if (this.audioContext && this.audioContext.state !== 'closed') this.audioContext.close().catch(() => {});
        document.querySelector('#channel').classList.remove('show', 'disrupted');
        if ('speechSynthesis' in window) speechSynthesis.cancel();
        this.barkQueue.length = 0;
        const rawValue = this.haulValue();
        const saved = this.squad.filter(member => member.hp > 0).length;
        const downed = this.squad.filter(member => member.hp <= 0);
        const rescued = success && this.calling ? downed.filter(member => distance(member.root.position, this.calling.beacon) < rescueRadius).length : 0;
        const missing = downed.length - rescued;
        const retention = success ? Math.max(0.55, 1 - missing * 0.15) : 0;
        const payoutMultiplier = success ? (this.extractionPlan?.multiplier ?? 1) : 0;
        const value = Math.floor(rawValue * retention * payoutMultiplier);
        const extracted = saved + rescued;
        const campaignResult = this.settleCampaign(success, value, extracted);
        const time = `${Math.floor(this.elapsed / 60)}m ${Math.floor(this.elapsed % 60)}s`;
        const fastBonus = success && this.elapsed <= 120 ? 100 : 0;
        const fullSquadBonus = success && extracted === 4 ? 50 : 0;
        const wipeBonus = !success && extracted === 0 && downed.length === 4 ? Math.min(180, 90 + this.kills * 5) : 0;
        const hypeBonus = this.hypePoints + fastBonus + fullSquadBonus + wipeBonus;
        const hypeTitle = wipeBonus ? 'SQUAD WIPE · CLIP WORTHY CHAOS' : fastBonus ? 'HYPE TRAIN · SPEED EXTRACTION' : fullSquadBonus ? 'CLEAN GETAWAY · FOUR OUT' : hypeBonus > 0 ? 'SQUAD MOMENT · CLIP IT' : 'NO HYPE BONUS · NEXT SHIFT AWAITS';
        this.finalScore = value + this.kills * 100 + extracted * 250 + hypeBonus;
        this.onScore?.(this.finalScore);
        const funniestDeath = this.deathMoments.length ? this.deathMoments[this.deathMoments.length - 1] : 'No MIA. The public-relations team is nervous.';
        const hunt = eliteContracts.find(item => item.id === this.selectedHuntId);
        const contractLine = !this.huntAccepted ? 'NO ELITE CONTRACT FILED.' : this.huntStatus === 'cleared' ? this.contractDefeatLine : `HUNT LOST · ${hunt.callsign} WALKED OFF WITH THE BAD ATTITUDE.`;
        const card = this.createDebriefCard({ success, rawValue, value, kills: this.kills, extracted, rescued, time, seed: this.runSeed, hypeBonus, salvageEarned: campaignResult.salvageEarned, salvageBank: campaignResult.salvageBank, mutator: this.mutator.name, headline: this.mutator.headline, funniestDeath, contractLine, extractionPlan: this.extractionPlan });
        const cardUrl = card.toDataURL('image/png');
        const dealText = this.extractionPlan ? `Beacon deal: ${this.extractionPlan.label} (${Math.round(this.extractionPlan.multiplier * 100)}% payout, ${this.extractionPlan.seconds}s channel). ` : '';
        const shareText = `COURELD EXTRACTION: ${success ? 'we extracted' : 'the signal was lost'} with ${value.toLocaleString()} CR secured, ${this.kills} Coureld down, and ${extracted}/4 squad out. ${dealText}Elite hunt: ${contractLine}. Salvage +${campaignResult.salvageEarned}; ${hypeTitle} (+${hypeBonus} hype). Daily curse: ${this.mutator.name}. Replay map seed ${this.runSeed}.`;
        const postUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&hashtags=CoureldExtraction`;
        const modal = document.querySelector('#modal');
        modal.innerHTML = `<div class="eyebrow">MISSION DEBRIEF / ${success ? 'CONTRACT HONORED' : 'SIGNAL LOST'}</div><h1>${title.replace(' ', '<br><em>')} </em></h1><p>${success ? 'Against all reasonable predictions, you made it out.' : 'The Coureld thank you for your generous donation of equipment.'}</p><div class="hype-card"><strong>${hypeTitle}</strong><span>HYPE TRAIN BONUS · +${hypeBonus} SCORE</span><small>${fastBonus ? 'FAST EXTRACTION' : wipeBonus ? `${this.kills} ELIMINATIONS BEFORE THE WIPE` : fullSquadBonus ? 'ALL FOUR SQUAD MEMBERS EXTRACTED' : hypeBonus > 0 ? `${this.hypePoints} COMBAT / CASUALTY HYPE` : 'NO BONUS THIS SHIFT · CHAT CAN CHALLENGE THE NEXT RUN'}</small></div><div class="brief">SCRAP HAULED: <b>${rawValue.toLocaleString()} CR</b> · VALUABLES SECURED: <b>${value.toLocaleString()} CR</b>${success && missing ? ` <span class="loss-note">(${Math.round(retention * 100)}% retained · ${missing} MIA)</span>` : ''}<br>BEACON DEAL: <b>${this.extractionPlan ? `${this.extractionPlan.label} · ${Math.round(this.extractionPlan.multiplier * 100)}% PAYOUT · ${this.extractionPlan.seconds}s CHANNEL` : 'NONE'}</b><br>COURELD NEUTRALIZED: <b>${this.kills}</b><br>SQUAD EXTRACTED: <b>${extracted} / 4</b> · ${rescued} DRAGGED TO PAD<br>TIME IN THE ZONE: <b>${time}</b><br>CAMPAIGN SALVAGE: <b>+${campaignResult.salvageEarned} · BANK ${campaignResult.salvageBank}</b><br>DAILY CURSE: <b>${this.mutator.name}</b> · MAP SEED: <b>${this.runSeed}</b></div><button class="primary copy-link" id="copy-game-link">CHALLENGE YOUR CHAT · COPY REPLAY LINK ↗</button><div id="link-status" class="link-status" aria-live="polite">Can your squad beat this run? Copy the seeded challenge for viewers.</div><img id="share-card-preview" alt="Shareable COURELD EXTRACTION mission debrief card"><div class="share-actions"><button class="secondary" id="share-debrief">SHARE CARD ↗</button><button class="secondary" id="save-debrief">DOWNLOAD PNG</button><a class="secondary" id="post-debrief" href="${postUrl}" target="_blank" rel="noopener noreferrer">POST TO X ↗</a></div><button class="primary" id="restart" style="margin-top:14px">DEPLOY AGAIN ↗</button>`;
        const huntNote = document.createElement('p');
        huntNote.className = 'hunt-debrief-line';
        huntNote.textContent = `ELITE CONTRACT · ${contractLine}`;
        modal.querySelector('.brief').after(huntNote);
        document.querySelector('#share-card-preview').src = cardUrl;
        document.querySelector('#center-ui').style.display = 'grid';
        modal.style.display = 'block';
        document.querySelector('#restart').textContent = 'RESTART RUN ↻';
        document.querySelector('#restart').onclick = () => {
            try { sessionStorage.setItem('coureld-instant-restart', '1'); } catch {}
            location.reload();
        };
        document.querySelector('#restart').focus();
        document.querySelector('#copy-game-link').onclick = () => this.copyGameLink();
        document.querySelector('#share-debrief').onclick = () => this.shareDebriefCard(card, shareText);
        document.querySelector('#save-debrief').onclick = () => this.downloadDebriefCard(card);
        document.querySelector('#prompt').textContent = '';
    }

    updateSpecialistOrders() {
        const orders = [
            { id: 'nova', memberId: 'nova-prism', button: '#nova-order', status: '#nova-order-status', label: 'PRISM BURST' },
            { id: 'nix', memberId: 'nix-rail', button: '#nix-order', status: '#nix-order-status', label: 'RAIL LANCE' }
        ];
        for (const order of orders) {
            const member = this.squad.find(item => item.weaponId === order.memberId);
            const button = document.querySelector(order.button);
            const status = document.querySelector(order.status);
            if (!member || !button || !status) continue;
            const cooldown = this.specialistCooldowns[order.id];
            status.textContent = member.hp <= 0 ? 'OPERATOR DOWN' : this.phase !== 'playing' ? 'DEPLOY TO ARM' : this.paused ? 'MISSION PAUSED' : cooldown > 0 ? `${Math.ceil(cooldown)}s COOLDOWN` : 'READY';
            button.disabled = this.phase !== 'playing' || this.paused || member.hp <= 0 || cooldown > 0;
            button.setAttribute('aria-label', `${member.name} ${order.label} (${order.id === 'nova' ? 'Q' : 'R'}) · ${status.textContent}`);
        }
        const focusButton = document.querySelector('#focus-order');
        const focusStatus = document.querySelector('#focus-order-status');
        if (focusButton && focusStatus) {
            const active = this.focusOrderTime > 0 && this.focusTarget?.hp > 0;
            focusStatus.textContent = this.phase !== 'playing' ? 'DEPLOY TO ARM' : this.paused ? 'MISSION PAUSED' : active ? `${this.focusTarget.spec.label} · ${Math.ceil(this.focusOrderTime)}s` : this.focusOrderCooldown > 0 ? `${Math.ceil(this.focusOrderCooldown)}s COOLDOWN` : 'READY · MARK NEAREST ENGAGED FOE';
            focusButton.disabled = this.phase !== 'playing' || this.paused || this.focusOrderCooldown > 0;
            focusButton.setAttribute('aria-label', `Focus squad fire on nearest engaged hostile (G) · ${focusStatus.textContent}`);
        }
    }

    updateHud() {
        const modifierText = `DAILY CURSE · ${this.mutator.name} — ${this.mutator.description}`;
        document.querySelector('#mutator').textContent = modifierText;
        document.querySelector('#daily-modifier').textContent = modifierText;
        const remaining = Math.max(0, 240 - this.elapsed);
        const timerElement = document.querySelector('#timer');
        timerElement.textContent = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(Math.floor(remaining % 60)).padStart(2, '0')}`;
        timerElement.classList.toggle('critical', this.phase === 'playing' && remaining <= 30);
        const value = this.haulValue();
        const totalCargo = this.squad.reduce((sum, member) => sum + member.cargoWeight, 0);
        document.querySelector('#status').textContent = `${value.toLocaleString()} CR STOWED · ${this.kills} COURELD DOWN · CURSED HAUL ${totalCargo.toFixed(1)}`;
        this.updateHuntUI();
        this.updateSpecialistOrders();
        const openBeacons = this.beacons.filter(beacon => this.elapsed < beacon.closeAt);
        const destination = this.calling?.beacon || openBeacons.sort((a, b) => distance(this.leader, a) - distance(this.leader, b))[0];
        const objective = document.querySelector('#objective');
        if (destination) {
            const dx = destination.x - this.leader.x;
            const dz = destination.z - this.leader.z;
            const screenDelta = new THREE.Vector3(dx, 0, dz).applyQuaternion(this.camera.quaternion.clone().invert());
            const bearing = Math.atan2(-screenDelta.y, screenDelta.x);
            const arrows = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
            const arrow = arrows[(Math.round(bearing / (Math.PI / 4)) + 8) % 8];
            objective.textContent = `${this.calling ? 'CHANNEL' : 'NEAREST OPEN BEACON'} · ${arrow} ${destination.name} ${Math.round(Math.hypot(dx, dz))}m · ${Math.ceil(Math.max(0, destination.closeAt - this.elapsed))}s LEFT`;
        } else objective.textContent = 'ALL ROUTES CLOSED · SIGNAL LOST';
        document.querySelector('#squad').innerHTML = this.squad.map(member => {
            const mood = member.trait || (member.cringe >= member.breakdownAt ? 'BREAKDOWN RISK' : member.archetype);
            const loadLabel = member.cargoWeight > 0 ? ` · HAUL ${member.cargoWeight.toFixed(1)}` : '';
            const color = member.cringe >= member.breakdownAt ? '#ff586d' : member.cringe >= member.breakdownAt * 0.65 ? '#ffbd62' : '#74d8d1';
            const specialistClass = member.weaponId === 'nova-prism' ? 'nova-specialist' : member.weaponId === 'nix-rail' ? 'nix-specialist' : '';
            const roleLabel = member.weaponId ? `<small class="member-role">${member.archetype}</small>` : '';
            return `<div class="member ${member.hp <= 0 ? 'down' : ''} ${specialistClass}"><div class="portrait">${member.short}</div><span class="member-name" title="${member.archetype} · ${member.weapon} · ${member.skillLabel}">${member.name}${member === this.controlled ? ' ★' : ''}${roleLabel}<small class="member-weapon">${member.weapon}</small><small class="member-skill">${member.skillLabel} · ${mood}${loadLabel}</small><i class="panic-meter"><b style="width:${Math.min(100, member.cringe)}%;background:${color}"></b></i></span><div class="health"><i style="width:${Math.max(0, member.hp / member.maxHp * 100)}%"></i></div><span>${Math.ceil(member.hp)}</span></div>`;
        }).join('');
        document.querySelector('#loot-ui').innerHTML = tiers.map((tier, i) => `<div class="loot-line"><span><i class="swatch" style="background:#${tier.color.toString(16).padStart(6, '0')};color:#${tier.color.toString(16)}"></i>${tier.name}</span><b>${this.loot[i]}</b></div>`).join('');
        document.querySelector('#cache-list').innerHTML = `<div class="eyebrow">OPTIONAL CACHE INTEL · F TO BREACH</div>` + this.caches.map(cache => `<div class="cache-entry">◆ ${cache.name} <span style="float:right;color:${cache.state === 'open' ? '#80eed1' : '#e2c694'}">${cache.state === 'open' ? 'OPEN' : cache.state === 'breaching' ? `${Math.round(cache.progress / cache.seconds * 100)}%` : 'SEALED'}</span><small>${cache.site} · ${cache.threat}</small></div>`).join('');
        document.querySelector('#extract-list').innerHTML = this.beacons.map(beacon => `<div style="color:${this.elapsed >= beacon.closeAt ? '#7d8991' : '#86e7d6'}">${['A', 'B', 'C'][beacon.index]} · ${beacon.name} <span style="float:right">${this.elapsed >= beacon.closeAt ? 'CLOSED' : `${Math.ceil(beacon.closeAt - this.elapsed)}s`}</span></div>`).join('');
        this.drawMap();
    }

    drawMap() {
        const ctx = this.minimap;
        const w = ctx.canvas.width;
        const h = ctx.canvas.height;
        const scale = Math.min(w, h) / 180;
        const mapSize = 180 * scale;
        const offsetX = (w - mapSize) * 0.5;
        const offsetY = (h - mapSize) * 0.5;
        const px = x => offsetX + (x + 90) * scale;
        const py = z => offsetY + (z + 90) * scale;

        ctx.clearRect(0, 0, w, h);
        const backdrop = ctx.createLinearGradient(0, 0, w, h);
        backdrop.addColorStop(0, '#102c35');
        backdrop.addColorStop(1, '#07151d');
        ctx.fillStyle = backdrop;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.beginPath();
        ctx.rect(offsetX, offsetY, mapSize, mapSize);
        ctx.clip();
        ctx.fillStyle = '#0b2029';
        ctx.fillRect(offsetX, offsetY, mapSize, mapSize);
        ctx.strokeStyle = '#8fd5d00e';
        ctx.lineWidth = 1;
        for (let coordinate = -90; coordinate <= 90; coordinate += 30) {
            ctx.beginPath();
            ctx.moveTo(px(coordinate), offsetY);
            ctx.lineTo(px(coordinate), offsetY + mapSize);
            ctx.moveTo(offsetX, py(coordinate));
            ctx.lineTo(offsetX + mapSize, py(coordinate));
            ctx.stroke();
        }
        ctx.fillStyle = '#29434a';
        for (const [x, z, width, depth] of [[0, 0, 8, 178], [0, 0, 178, 7], [-43, -41, 6, 83], [42, 35, 6, 93]]) {
            ctx.fillRect(px(x - width / 2), py(z - depth / 2), width * scale, depth * scale);
        }
        ctx.strokeStyle = '#5f969570';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(px(-84), py(-84), 168 * scale, 168 * scale);

        const openBeacons = this.beacons.filter(beacon => this.elapsed < beacon.closeAt);
        const destination = this.calling?.beacon || openBeacons.sort((a, b) => distance(this.leader, a) - distance(this.leader, b))[0];
        if (destination) {
            ctx.save();
            ctx.setLineDash([3, 3]);
            ctx.strokeStyle = '#ffbf6970';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(px(this.leader.x), py(this.leader.z));
            ctx.lineTo(px(destination.x), py(destination.z));
            ctx.stroke();
            ctx.restore();
        }

        for (const beacon of this.beacons) {
            const open = this.elapsed < beacon.closeAt;
            const active = destination === beacon;
            ctx.beginPath();
            ctx.arc(px(beacon.x), py(beacon.z), active ? 5 : 3.5, 0, Math.PI * 2);
            ctx.fillStyle = open ? (active ? '#c5fff0' : '#65d8cb') : '#725564';
            ctx.shadowColor = open && active ? '#70f4df' : 'transparent';
            ctx.shadowBlur = active ? 8 : 0;
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = open ? '#70d9cc' : '#8e6477';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        for (const cache of this.caches) {
            ctx.fillStyle = cache.state === 'open' ? '#78efc7' : cache.state === 'breaching' ? '#c572ff' : '#f0bd69';
            ctx.beginPath();
            ctx.moveTo(px(cache.x), py(cache.z) - 3.5);
            ctx.lineTo(px(cache.x) + 3.5, py(cache.z));
            ctx.lineTo(px(cache.x), py(cache.z) + 3.5);
            ctx.lineTo(px(cache.x) - 3.5, py(cache.z));
            ctx.closePath();
            ctx.fill();
        }
        for (const item of this.pickups) {
            if (distance(this.leader, item) > 20) continue;
            ctx.fillStyle = `#${tiers[item.tier].color.toString(16).padStart(6, '0')}`;
            ctx.fillRect(px(item.x) - 1.3, py(item.z) - 1.3, 2.6, 2.6);
        }
        for (const enemy of this.enemies) {
            if (distance(this.leader, enemy) > 26 && enemy !== this.huntTarget && enemy !== this.focusTarget) continue;
            const boss = enemy.type === 'boss' || enemy.type === 'general';
            if (enemy === this.focusTarget) {
                const x = px(enemy.x);
                const y = py(enemy.z);
                ctx.fillStyle = '#ffe27b';
                ctx.beginPath();
                ctx.moveTo(x, y - 5);
                ctx.lineTo(x + 5, y);
                ctx.lineTo(x, y + 5);
                ctx.lineTo(x - 5, y);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.3;
                ctx.stroke();
                continue;
            }
            if (enemy.contractId) {
                ctx.fillStyle = '#ff76d7';
                ctx.beginPath();
                ctx.moveTo(px(enemy.x), py(enemy.z) - 5);
                ctx.lineTo(px(enemy.x) + 5, py(enemy.z));
                ctx.lineTo(px(enemy.x), py(enemy.z) + 5);
                ctx.lineTo(px(enemy.x) - 5, py(enemy.z));
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#ffe2fb';
                ctx.lineWidth = 1;
                ctx.stroke();
                continue;
            }
            ctx.fillStyle = boss ? '#ff6c93' : '#c55eff';
            ctx.beginPath();
            ctx.arc(px(enemy.x), py(enemy.z), enemy.type === 'boss' ? 3.5 : boss ? 3 : 2, 0, Math.PI * 2);
            ctx.fill();
            if (boss) {
                ctx.strokeStyle = '#ff6c9355';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(px(enemy.x), py(enemy.z), 5, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
        const playerX = px(this.leader.x);
        const playerY = py(this.leader.z);
        ctx.beginPath();
        ctx.arc(playerX, playerY, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#ffad4b33';
        ctx.fill();
        ctx.save();
        ctx.translate(playerX, playerY);
        ctx.rotate(Math.PI - this.heading);
        ctx.beginPath();
        ctx.moveTo(0, -5.5);
        ctx.lineTo(-3.7, 4);
        ctx.lineTo(3.7, 4);
        ctx.closePath();
        ctx.fillStyle = '#ffb24d';
        ctx.shadowColor = '#ff9b38';
        ctx.shadowBlur = 7;
        ctx.fill();
        ctx.restore();
        ctx.restore();

        ctx.fillStyle = '#8fb7bb';
        ctx.font = '700 7px Orbitron, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('TACTICAL GRID', 7, 6);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#6f989f';
        ctx.fillText('N', w - 7, 6);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#6f989f';
        ctx.fillText('▲', w - 7, 15);
    }

    update(dt) {
        dt = Math.min(dt, 0.05);
        if (this.phase !== 'playing' || this.paused) {
            return;
        }
        this.updateTransientEffects(dt);
        if (this.hitStopTime > 0) {
            this.hitStopTime = Math.max(0, this.hitStopTime - dt);
            return;
        }
        this.elapsed += dt;
        this.specialistCooldowns.nova = Math.max(0, this.specialistCooldowns.nova - dt);
        this.specialistCooldowns.nix = Math.max(0, this.specialistCooldowns.nix - dt);
        this.focusOrderCooldown = Math.max(0, this.focusOrderCooldown - dt);
        this.focusOrderTime = Math.max(0, this.focusOrderTime - dt);
        if (this.focusOrderTime <= 0 && this.focusTarget) {
            this.focusTarget.focusMarker.visible = false;
            this.focusTarget = null;
        }
        this.chatGravityTime = Math.max(0, this.chatGravityTime - dt);
        this.updateCombo(dt);
        if (this.elapsed >= 240) {
            this.end(false, 'WINDOW CLOSED');
            return;
        }
        this.move(dt);
        this.updateEnemies(dt);
        this.updateAtmosphere();
        this.combatClock += dt;
        while (this.combatClock >= 0.2 && this.phase === 'playing') {
            this.combatClock -= 0.2;
            this.combatTick(0.2);
        }
        if (this.phase !== 'playing' || this.paused) return;
        this.updatePickups(dt);
        this.updateExtraction(dt);
        this.updateCaches(dt);
        for (let i = this.shots.length - 1; i >= 0; i--) {
            const shot = this.shots[i];
            shot.age += dt;
            shot.mesh.position.lerpVectors(shot.start, shot.end, Math.min(1, shot.age / shot.duration));
            if (shot.age >= shot.duration) {
                shot.mesh.visible = false;
                this.shotPool.push(shot);
                this.shots.splice(i, 1);
            }
        }
        this.radioTime -= dt;
        this.updateBarks(dt);
        this.toastTime -= dt;
        if (this.radioTime <= 0) {
            document.querySelector('#radio').classList.remove('show');
        }
        if (this.toastTime <= 0) {
            document.querySelector('#toast').classList.remove('show');
        }
        this.hudClock = (this.hudClock || 0) + dt;
        if (this.hudClock > 0.13) {
            this.hudClock = 0;
            this.updateHud();
        }
    }
}
