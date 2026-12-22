// CRT CARNAGE: haunted tactical puzzle RPG
const W = 1920;
const H = 1080;
const COLS = 12;
const ROWS = 8;
const CELL = 100;
const OX = 360;
const OY = 150;
const SAVE_KEY = 'misfit-league-career-v1';

const container = document.getElementById('game-container');
const crt = document.createElement('div');
crt.id = 'crt';
const canvas = document.createElement('canvas');
canvas.width = W;
canvas.height = H;
canvas.setAttribute('aria-label', 'CRT Carnage haunted puzzle RPG. Use WASD or arrow keys to move, collect relic sigils, and escape the dungeon.');
crt.appendChild(canvas);
container.appendChild(crt);
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

function resize() {
    const scale = Math.max(0.05, Math.min((Math.max(1, window.innerWidth - 32)) / W, (Math.max(1, window.innerHeight - 32)) / H));
    crt.style.width = `${W * scale}px`;
    crt.style.height = `${H * scale}px`;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
}
window.addEventListener('resize', resize);
resize();

function loadImg(src) {
    const image = new Image();
    image.src = src;
    return image;
}
const floorImg = loadImg('assets/floor-tile.webp');
const titleImg = loadImg('assets/crt-carnage-title-art.webp');

const SETTINGS_KEY = 'crt-carnage-settings-v1';
const DEFAULT_SETTINGS = { musicVolume: 0.32, effectsVolume: 0.8, reducedShake: false, highContrast: false };
function loadSettings() {
    try {
        const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
        return {
            musicVolume: Number.isFinite(Number(stored?.musicVolume)) ? Math.max(0, Math.min(1, Number(stored.musicVolume))) : DEFAULT_SETTINGS.musicVolume,
            effectsVolume: Number.isFinite(Number(stored?.effectsVolume)) ? Math.max(0, Math.min(1, Number(stored.effectsVolume))) : DEFAULT_SETTINGS.effectsVolume,
            reducedShake: Boolean(stored?.reducedShake),
            highContrast: Boolean(stored?.highContrast)
        };
    } catch (error) {
        return { ...DEFAULT_SETTINGS };
    }
}
let preferences = loadSettings();
function saveSettings() {
    try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(preferences));
    } catch (error) {
        // Preferences remain active for this session when storage is unavailable.
    }
}

// Sound begins on the first player gesture, as required by browsers.
const music = new Audio('assets/audio/spooky-loop.mp3');
music.loop = true;
music.volume = Math.max(0, Math.min(1, preferences.musicVolume));
const blastSfx = new Audio('assets/audio/beam-blast.mp3');
blastSfx.volume = Math.max(0, Math.min(1, preferences.effectsVolume));
let muted = false;
let audioCtx = null;
function blip(freq, duration = 0.08, wave = 'square') {
    if (muted || !audioCtx || preferences.effectsVolume <= 0) return;
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const now = audioCtx.currentTime;
    const pitch = freq * (0.97 + Math.random() * 0.06);
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(pitch, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.055 * preferences.effectsVolume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain).connect(audioCtx.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
}
function playBlast() {
    if (muted) return;
    blastSfx.currentTime = 0;
    blastSfx.playbackRate = 0.96 + Math.random() * 0.08;
    blastSfx.play().catch(() => {});
}
function unlockAudio() {
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        if (!muted && music.paused) music.play().catch(() => {});
    } catch (error) {
        // Audio is optional; the game remains fully playable without it.
    }
}

const HERO_DEFS = [
    { key: 'air', name: 'AIR MAGE', title: 'Gale troublemaker', img: loadImg('assets/air-mage.webp'), hp: 3, moves: 3, color: '#ff7776', ability: 'Gale Break: shatter a nearby obstacle' },
    { key: 'knight', name: 'DEMON KNIGHT', title: 'Supportive wall of fire', img: loadImg('assets/fire-knight.webp'), hp: 7, moves: 2, color: '#ffad55', ability: 'Rally: heal adjacent allies' },
    { key: 'water', name: 'UNDERWATER MAGE', title: 'Brass-helmet tactician', img: loadImg('assets/water-mage.webp'), hp: 4, moves: 2, color: '#71dfff', ability: 'Coral Wall: raise cover ahead' },
    { key: 'ghoul', name: 'GHOULISH GENERAL', title: 'Wholesome dark magic', img: loadImg('assets/ghoul-general.webp'), hp: 4, moves: 2, color: '#d0a0ff', ability: 'Kindly Hex: cancel a marked lane' }
];
const HERO_PERKS = {
    air: [
        { id: 'air_stride', name: 'JETSTREAM BOOTS', desc: '+1 movement every turn', moves: 1 },
        { id: 'air_vitality', name: 'THUNDERLUNG', desc: '+2 maximum HP', hp: 2 },
        { id: 'air_gale', name: 'WIDE GALE', desc: 'Gale Break clears every adjacent obstacle' }
    ],
    knight: [
        { id: 'knight_iron', name: 'IRON HEART', desc: '+2 maximum HP', hp: 2 },
        { id: 'knight_stride', name: 'WAR MARCH', desc: '+1 movement every turn', moves: 1 },
        { id: 'knight_guard', name: 'UNBREAKABLE', desc: 'Ignore damage from border beams' }
    ],
    water: [
        { id: 'water_depth', name: 'ABYSSAL LUNGS', desc: '+2 maximum HP', hp: 2 },
        { id: 'water_current', name: 'RIPTIDE RUNNER', desc: '+1 movement every turn', moves: 1 },
        { id: 'water_wall', name: 'LIVING REEF', desc: 'Coral Wall lasts 2 extra turns', wall: 2 }
    ],
    ghoul: [
        { id: 'ghoul_bones', name: 'REINFORCED BONES', desc: '+2 maximum HP', hp: 2 },
        { id: 'ghoul_drift', name: 'GHOST STEP', desc: '+1 movement every turn', moves: 1 },
        { id: 'ghoul_hex', name: 'KINDLY DOUBLE HEX', desc: 'Kindly Hex cancels 2 lanes', doubleHex: true }
    ]
};

const LEVELS = [
    { name: 'THE CRYPTSIDE CAFETERIA', subtitle: 'Today’s soup is mostly haunted.', quest: 'Recover the missing recipe-seals.', palette: '#23483a', density: 0.12, hazards: ['plate'] },
    { name: 'THE FLOODED ARCHIVE', subtitle: 'Please return your books before the tide.', quest: 'Find the drowned librarian’s index.', palette: '#174956', density: 0.15, hazards: ['plate', 'slime', 'portal'] },
    { name: 'MAUSOLEUM WELLNESS SPA', subtitle: 'The hot stones are legally alive.', quest: 'Reassemble the spa’s cursed signet.', palette: '#50402a', density: 0.16, hazards: ['plate', 'spikes', 'portal'] },
    { name: 'BONE APARTMENTS: UNIT 13', subtitle: 'No pets. The walls are already chewing.', quest: 'Unlock the residents’ emergency stairwell.', palette: '#594031', density: 0.18, hazards: ['plate', 'spikes', 'slime', 'crystal'] },
    { name: 'AFTERLIFE HUMAN RESOURCES', subtitle: 'Your eternal contract is attached.', quest: 'Steal back the team’s signed release forms.', palette: '#34355b', density: 0.19, hazards: ['plate', 'slime', 'portal', 'conveyor', 'crystal'] },
    { name: 'THE MIDNIGHT LEAGUE FINALS', subtitle: 'The crowd is three raccoons in a coat.', quest: 'Claim the league relic before overtime.', palette: '#533047', density: 0.20, hazards: ['plate', 'spikes', 'slime', 'portal', 'conveyor', 'crystal'] },
    { name: 'SEMIFEAR-NAL: THE LOWER BRACKET', subtitle: 'A bracket made of screaming parchment.', quest: 'Break the seal guarding the championship path.', palette: '#552d3b', density: 0.21, hazards: ['plate', 'spikes', 'slime', 'portal', 'conveyor', 'crystal'] },
    { name: 'THE GRAND GHOUL GALA', subtitle: 'Formal wear encouraged. Exorcism optional.', quest: 'Recover the crown and get the whole party out.', palette: '#503e68', density: 0.22, hazards: ['plate', 'spikes', 'slime', 'portal', 'conveyor', 'crystal'] }
];
const COSMETICS = [
    'Haunted Monocle (worn by three previous owners; all fine)', 'Knight’s Emotional Support Ember',
    'Brass Helmet Bobblehead', 'General’s “World’s Best Lich” Mug', 'Cursed Friendship Bracelet',
    'Air Mage’s Unpaid Wind Tax Receipt', 'Moth-Eaten Cape of Mild Dread', 'Crown of Slightly Wrong Teeth',
    'The Extremely Official Deputy Deputy Badge', 'A tiny portrait of a ghost’s landlord', 'Sensible Shoes of Unquiet Walking'
];
const POWERUPS = [
    { name: 'THICC BONES · +1 max HP for everyone', apply: (profile) => { profile.bonusHp++; } },
    { name: 'CAFFEINATED SOUL · +1 move for everyone', apply: (profile) => { profile.bonusMove++; } },
    { name: 'SELF-HEAL GLITCH · one H heal next encounter', apply: (profile) => { profile.glitchHeals++; } },
    { name: 'MILDLY CURSED PILLOW · +1 max HP for everyone', apply: (profile) => { profile.bonusHp++; } },
    { name: 'UNION-MANDATED BREAK · +1 move for everyone', apply: (profile) => { profile.bonusMove++; } }
];
const TEAM_NAMES = ['Misfits (YOU)', 'Bone Dads', 'Moat Goblins', 'Spooky Accountants', 'The Damp Ones', 'Cursed Canoe Club', 'Lich Please', 'Grave Expectations'];

function freshHeroProgress() {
    return Object.fromEntries(HERO_DEFS.map((hero) => [hero.key, { level: 1, xp: 0, perks: [] }]));
}
function makeLeague() {
    return {
        version: 1,
        week: 1,
        seed: (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0,
        teams: TEAM_NAMES.map((name) => ({ name, pts: 0, w: 0, l: 0 })),
        playoff: 0,
        playoffTeams: [],
        playoffOpponent: '',
        otherFinalist: '',
        preparedEncounter: '',
        pendingChoice: null,
        pendingResult: null,
        activeMatch: null,
        runStats: { matches: 0, wins: 0, losses: 0, turns: 0, escapes: 0, sigils: 0, caches: 0 },
        complete: false,
        seasonFinal: '',
        profile: { bonusHp: 0, bonusMove: 0, glitchHeals: 0, cosmetics: [], heroProgress: freshHeroProgress() }
    };
}
function sanitizeRunStats(value) {
    const count = (key) => Math.max(0, Math.min(100000, Math.floor(Number(value?.[key]) || 0)));
    return { matches: count('matches'), wins: count('wins'), losses: count('losses'), turns: count('turns'), escapes: count('escapes'), sigils: count('sigils'), caches: count('caches') };
}
function loadLeague() {
    const fresh = makeLeague();
    try {
        const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
        if (!saved || saved.version !== 1 || !Array.isArray(saved.teams)) return fresh;
        const teams = TEAM_NAMES.map((name) => {
            const found = saved.teams.find((team) => team.name === name) || {};
            return { name, pts: Math.max(0, Number(found.pts) || 0), w: Math.max(0, Number(found.w) || 0), l: Math.max(0, Number(found.l) || 0) };
        });
        const storedChoice = saved.pendingChoice;
        const validHeroKey = HERO_DEFS.some((hero) => hero.key === storedChoice?.heroKey);
        const pendingChoice = storedChoice?.type === 'scout' || storedChoice?.type === 'sponsor'
            ? { type: storedChoice.type }
            : storedChoice?.type === 'repair' && validHeroKey
                ? { type: 'repair', heroKey: storedChoice.heroKey }
                : null;
        return {
            ...fresh,
            week: Math.max(1, Math.min(7, Number(saved.week) || 1)),
            seed: Number(saved.seed) >>> 0 || fresh.seed,
            teams,
            playoff: Math.max(0, Math.min(2, Number(saved.playoff) || 0)),
            playoffTeams: Array.isArray(saved.playoffTeams) ? saved.playoffTeams.slice(0, 4) : [],
            playoffOpponent: String(saved.playoffOpponent || ''),
            otherFinalist: String(saved.otherFinalist || ''),
            preparedEncounter: typeof saved.preparedEncounter === 'string' ? saved.preparedEncounter.slice(0, 24) : '',
            pendingChoice,
            pendingResult: sanitizePendingResult(saved.pendingResult),
            activeMatch: saved.activeMatch && typeof saved.activeMatch === 'object' ? saved.activeMatch : null,
            runStats: sanitizeRunStats(saved.runStats),
            complete: Boolean(saved.complete),
            seasonFinal: String(saved.seasonFinal || ''),
            profile: {
                bonusHp: Math.max(0, Number(saved.profile?.bonusHp) || 0),
                bonusMove: Math.max(0, Number(saved.profile?.bonusMove) || 0),
                glitchHeals: Math.max(0, Number(saved.profile?.glitchHeals) || 0),
                cosmetics: Array.isArray(saved.profile?.cosmetics) ? saved.profile.cosmetics.slice(-100) : [],
                heroProgress: Object.fromEntries(HERO_DEFS.map((hero) => {
                    const stored = saved.profile?.heroProgress?.[hero.key] || {};
                    const validPerks = new Set(HERO_PERKS[hero.key].map((perk) => perk.id));
                    const perks = Array.isArray(stored.perks) ? stored.perks.filter((perk) => validPerks.has(perk)).slice(-30) : [];
                    return [hero.key, {
                        level: Math.max(1, Math.min(99, Number(stored.level) || 1)),
                        xp: Math.max(0, Number(stored.xp) || 0),
                        perks
                    }];
                }))
            }
        };
    } catch (error) {
        return fresh;
    }
}
let league = loadLeague();
function saveLeague() {
    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(league));
    } catch (error) {
        // Storage can be disabled; a season still works without saving.
    }
}
function collectedCosmetics() {
    return [...new Set(league.profile.cosmetics)];
}
function hasCareer() {
    return league.week > 1 || league.playoff > 0 || league.profile.cosmetics.length > 0 || league.teams[0].w + league.teams[0].l > 0;
}
function sanitizePendingResult(value) {
    if (!value || typeof value !== 'object' || typeof value.win !== 'boolean' || !Array.isArray(value.summary?.heroes)) return null;
    const heroes = HERO_DEFS.map((definition) => {
        const savedHero = value.summary.heroes.find((hero) => hero?.key === definition.key);
        if (!savedHero) return null;
        return {
            key: definition.key,
            hp: Math.max(0, Math.min(200, Number(savedHero.hp) || 0)),
            maxHp: Math.max(1, Math.min(200, Number(savedHero.maxHp) || definition.hp)),
            escaped: Boolean(savedHero.escaped)
        };
    });
    if (heroes.some((hero) => !hero)) return null;
    const validHeroKeys = new Set(HERO_DEFS.map((hero) => hero.key));
    const levelUps = Array.isArray(value.levelUps) ? value.levelUps.filter((entry) => validHeroKeys.has(entry?.heroKey) && Number.isFinite(Number(entry.level))).map((entry) => ({ heroKey: entry.heroKey, level: Math.max(2, Math.min(99, Math.floor(Number(entry.level)))) })) : [];
    const xpGains = Array.isArray(value.xpGains) ? value.xpGains.filter((entry) => validHeroKeys.has(entry?.heroKey) && Number.isFinite(Number(entry.gain))).map((entry) => ({ heroKey: entry.heroKey, gain: Math.max(0, Math.min(10000, Math.floor(Number(entry.gain)))) })) : [];
    return {
        win: value.win,
        levelName: String(value.levelName || '').slice(0, 100),
        opponent: String(value.opponent || '').slice(0, 100),
        upgradeIndex: Math.max(0, Math.min(levelUps.length, Math.floor(Number(value.upgradeIndex) || 0))),
        levelUps,
        xpGains,
        cosmetic: COSMETICS.includes(value.cosmetic) ? value.cosmetic : '',
        powerup: POWERUPS.some((powerup) => powerup.name === value.powerup) ? value.powerup : '',
        summary: {
            heroes,
            turn: Math.max(1, Math.min(12, Math.floor(Number(value.summary.turn) || 1))),
            maxTurns: 12,
            sigilsFound: Math.max(0, Math.min(3, Math.floor(Number(value.summary.sigilsFound) || 0))),
            sigilsRequired: Math.max(1, Math.min(3, Math.floor(Number(value.summary.sigilsRequired) || 1))),
            cacheFound: Boolean(value.summary.cacheFound)
        }
    };
}

let state = 'title';
let settingsReturnState = 'title';
let settingsFocus = 0;
let repairChoiceOpen = false;
let resultInfo = null;
let aiAntagonist = true;
let match = null;
let effects = [];
let particles = [];
let popups = [];
let shake = 0;
let hitStopUntil = 0;
let lastDrawTime = 0;
let lastRenderTime = 0;
let message = '';
let paused = false;
let mouse = { x: -1, y: -1 };

function spawnBurstAtTile(tileX, tileY, color, count = 10) {
    const x = OX + tileX * CELL + CELL / 2;
    const y = OY + tileY * CELL + CELL / 2;
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 36 + Math.random() * 150;
        particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 260 + Math.random() * 260, maxLife: 520, size: 2 + Math.random() * 4, color });
    }
    if (particles.length > 180) particles.splice(0, particles.length - 180);
}
function spawnPopupAtTile(tileX, tileY, label, color = '#ffffff') {
    popups.push({ x: OX + tileX * CELL + CELL / 2, y: OY + tileY * CELL + 25, label, color, life: 850, maxLife: 850 });
    if (popups.length > 28) popups.shift();
}
function updateCombatVisuals(deltaMs, hitStopped) {
    if (state !== 'match' || paused || hitStopped) return;
    const delta = Math.min(0.05, deltaMs / 1000);
    const easing = 1 - Math.exp(-delta * 18);
    match?.heroes.forEach((hero) => {
        hero.drawX ??= hero.x;
        hero.drawY ??= hero.y;
        hero.drawX += (hero.x - hero.drawX) * easing;
        hero.drawY += (hero.y - hero.drawY) * easing;
        hero.hitFlash = Math.max(0, (hero.hitFlash || 0) - deltaMs / 140);
    });
    particles.forEach((particle) => {
        particle.x += particle.vx * delta;
        particle.y += particle.vy * delta;
        particle.vy += 150 * delta;
        particle.life -= deltaMs;
    });
    particles = particles.filter((particle) => particle.life > 0);
    popups.forEach((popup) => {
        popup.y -= 30 * delta;
        popup.life -= deltaMs;
    });
    popups = popups.filter((popup) => popup.life > 0);
} 
function randInt(max) { return Math.floor(Math.random() * max); }
function seededRandom(seed) {
    let value = seed >>> 0;
    function next() {
        value = (value + 0x6D2B79F5) >>> 0;
        let t = value;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    next.getState = () => value;
    next.setState = (nextValue) => { value = nextValue >>> 0; };
    return next;
}
function currentLevel() {
    const index = league.playoff ? 5 + league.playoff : Math.max(0, Math.min(5, league.week - 1));
    return LEVELS[index];
}
function levelNumber() { return league.playoff ? 6 + league.playoff : league.week; }
function encounterKey() { return league.playoff ? `playoff-${league.playoff}` : `week-${league.week}`; }
function makeCell(type = 'floor') {
    return { type, wall: 0, axis: 'row', dir: 1, portal: -1, durability: 1 };
}
function isSolid(cell) {
    return cell && (cell.type === 'rock' || cell.type === 'coral' || cell.type === 'crystal' || cell.type === 'barrier' || cell.wall > 0);
}
function createGrid(rng, level) {
    const grid = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => makeCell()));
    for (let y = 0; y < ROWS; y++) {
        for (let x = 2; x < COLS - 1; x++) {
            const roll = rng();
            if (roll < level.density * 0.47) grid[y][x] = makeCell('rock');
            else if (roll < level.density * 0.65) grid[y][x] = makeCell('coral');
            else if (roll < level.density * 0.76 && level.hazards.includes('plate')) {
                const plate = makeCell('plate');
                plate.axis = rng() < 0.72 ? 'row' : 'column';
                plate.dir = rng() < 0.5 ? -1 : 1;
                grid[y][x] = plate;
            } else if (roll < level.density * 0.88 && level.hazards.includes('spikes')) grid[y][x] = makeCell('spikes');
            else if (roll < level.density * 0.99 && level.hazards.includes('slime')) grid[y][x] = makeCell('slime');
            else if (roll < level.density * 1.10 && level.hazards.includes('conveyor')) {
                const conveyor = makeCell('conveyor');
                conveyor.dir = rng() < 0.5 ? -1 : 1;
                grid[y][x] = conveyor;
            } else if (roll < level.density * 1.20 && level.hazards.includes('crystal')) grid[y][x] = makeCell('crystal');
        }
    }
    if (level.hazards.includes('portal')) {
        const spots = [];
        for (let y = 0; y < ROWS; y++) {
            for (let x = 3; x < COLS - 2; x++) {
                if (grid[y][x].type === 'floor') spots.push({ x, y });
            }
        }
        if (spots.length >= 2) {
            const first = spots.splice(Math.floor(rng() * spots.length), 1)[0];
            const second = spots.splice(Math.floor(rng() * spots.length), 1)[0];
            grid[first.y][first.x] = makeCell('portal');
            grid[second.y][second.x] = makeCell('portal');
            grid[first.y][first.x].portal = 0;
            grid[second.y][second.x].portal = 0;
            if (level.density > 0.19 && spots.length > 1 && rng() > 0.5) {
                const third = spots.splice(Math.floor(rng() * spots.length), 1)[0];
                const fourth = spots.splice(Math.floor(rng() * spots.length), 1)[0];
                grid[third.y][third.x] = makeCell('portal');
                grid[fourth.y][fourth.x] = makeCell('portal');
                grid[third.y][third.x].portal = 1;
                grid[fourth.y][fourth.x].portal = 1;
            }
        }
    }
    // Guarantee a clear route in every starting row; hazards remain optional detours.
    [1, 3, 5, 7].forEach((y) => {
        if (!pathExists(grid, y)) {
            for (let x = 1; x < COLS; x++) {
                if (grid[y][x].type !== 'plate') grid[y][x] = makeCell('floor');
            }
        }
    });
    return grid;
}
function pathExists(grid, startY) {
    const queue = [{ x: 0, y: startY }];
    const seen = new Set([`${0},${startY}`]);
    for (let head = 0; head < queue.length; head++) {
        const { x, y } = queue[head];
        if (x === COLS - 1) return true;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx;
            const ny = y + dy;
            const key = `${nx},${ny}`;
            if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS && !isSolid(grid[ny][nx]) && !seen.has(key)) {
                seen.add(key);
                queue.push({ x: nx, y: ny });
            }
        }
    }
    return false;
}
function placeRelics(grid, rng, count) {
    // Only put quest items on tiles the party can reach from its entry rows.
    const queue = [1, 3, 5, 7].map((y) => ({ x: 0, y }));
    const reachable = new Set(queue.map(({ x, y }) => `${x},${y}`));
    for (let head = 0; head < queue.length; head++) {
        const { x, y } = queue[head];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx;
            const ny = y + dy;
            const key = `${nx},${ny}`;
            if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || reachable.has(key) || isSolid(grid[ny][nx])) continue;
            reachable.add(key);
            queue.push({ x: nx, y: ny });
        }
    }
    const reachableSpots = [];
    const candidates = [];
    for (let y = 0; y < ROWS; y++) {
        for (let x = 2; x < COLS - 1; x++) {
            if (!reachable.has(`${x},${y}`) || isSolid(grid[y][x])) continue;
            const spot = { x, y };
            reachableSpots.push(spot);
            if (grid[y][x].type === 'floor') candidates.push(spot);
        }
    }
    const placed = [];
    while (placed.length < count) {
        if (!candidates.length) {
            const remaining = reachableSpots.filter((spot) => !placed.some((used) => used.x === spot.x && used.y === spot.y));
            if (!remaining.length) break;
            const spot = remaining[Math.floor(rng() * remaining.length)];
            grid[spot.y][spot.x] = makeCell('floor');
            candidates.push(spot);
        }
        const spot = candidates.splice(Math.floor(rng() * candidates.length), 1)[0];
        grid[spot.y][spot.x] = makeCell('sigil');
        placed.push(spot);
    }
    return placed;
}
function placeSupplyCache(grid, rng) {
    const queue = [1, 3, 5, 7].map((y) => ({ x: 0, y }));
    const reachable = new Set(queue.map(({ x, y }) => `${x},${y}`));
    for (let head = 0; head < queue.length; head++) {
        const { x, y } = queue[head];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx;
            const ny = y + dy;
            const key = `${nx},${ny}`;
            if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || reachable.has(key) || isSolid(grid[ny][nx])) continue;
            reachable.add(key);
            queue.push({ x: nx, y: ny });
        }
    }
    const candidates = [];
    for (let y = 0; y < ROWS; y++) {
        for (let x = 2; x < COLS - 1; x++) {
            if (reachable.has(`${x},${y}`) && grid[y][x].type === 'floor') candidates.push({ x, y });
        }
    }
    if (!candidates.length) return false;
    const deepCandidates = candidates.filter((spot) => spot.x >= 5);
    const pool = deepCandidates.length ? deepCandidates : candidates;
    const spot = pool[Math.floor(rng() * pool.length)];
    grid[spot.y][spot.x] = makeCell('cache');
    return true;
}
function newMatch() {
    const leagueChoice = league.pendingChoice;
    const level = currentLevel();
    const stageSeed = (league.seed + levelNumber() * 0x9e3779b9) >>> 0;
    const rng = seededRandom(stageSeed);
    const grid = createGrid(rng, level);
    const sigilsRequired = Math.min(3, 2 + Math.floor((levelNumber() - 1) / 4));
    placeRelics(grid, rng, sigilsRequired);
    const cacheAvailable = placeSupplyCache(grid, rng);
    const profile = league.profile;
    const heroes = HERO_DEFS.map((definition, i) => {
        const growth = profile.heroProgress[definition.key] || { level: 1, xp: 0, perks: [] };
        const perks = growth.perks.flatMap((id) => HERO_PERKS[definition.key].filter((perk) => perk.id === id));
        const bonusHp = perks.reduce((sum, perk) => sum + (perk.hp || 0), 0);
        const bonusMoves = perks.reduce((sum, perk) => sum + (perk.moves || 0), 0);
        const choiceHp = (leagueChoice?.type === 'sponsor' ? 1 : 0)
            + (leagueChoice?.type === 'repair' && leagueChoice.heroKey === definition.key ? 2 : 0);
        const maxHp = definition.hp + profile.bonusHp + bonusHp + choiceHp;
        return {
            ...definition,
            x: 0,
            y: [1, 3, 5, 7][i],
            level: growth.level,
            xp: growth.xp,
            perks: growth.perks.slice(),
            maxHp,
            hp: maxHp,
            choiceHp,
            maxMoves: definition.moves + profile.bonusMove + bonusMoves,
            movesLeft: definition.moves + profile.bonusMove + bonusMoves,
            cd: 0,
            escaped: false,
            drawX: 0,
            drawY: [1, 3, 5, 7][i],
            hitFlash: 0
        };
    });
    const difficulty = levelNumber();
    const baseShots = Math.min(4, 2 + Math.floor((difficulty - 1) / 3));
    const sponsorShot = leagueChoice?.type === 'sponsor';
    match = {
        level,
        grid,
        heroes,
        selected: 0,
        turn: 1,
        maxTurns: 12,
        phase: 'target',
        lanes: [],
        baseShots,
        sponsorShot,
        scoutOpening: leagueChoice?.type === 'scout',
        repairedHeroKey: leagueChoice?.type === 'repair' ? leagueChoice.heroKey : '',
        shots: Math.min(sponsorShot ? 5 : 4, baseShots + (sponsorShot ? 1 : 0)),
        sigilsRequired,
        sigilsFound: 0,
        cacheAvailable,
        cacheFound: false,
        glitch: profile.glitchHeals,
        rng
    };
    effects = [];
    particles = [];
    popups = [];
    shake = 0;
    hitStopUntil = 0;
    paused = false;
    beginTargeting();
}
function activeHeroes() {
    return match.heroes.filter((hero) => hero.hp > 0 && !hero.escaped);
}
function beginTargeting() {
    match.phase = 'target';
    match.shots = Math.max(1, match.baseShots + (match.sponsorShot ? 1 : 0) - (match.scoutOpening && match.turn === 1 ? 1 : 0));
    match.lanes = [];
    match.heroes.forEach((hero) => {
        hero.movesLeft = hero.maxMoves;
        if (hero.cd > 0) hero.cd--;
    });
    match.grid.forEach((row, y) => row.forEach((cell, x) => {
        if (cell.wall > 0) {
            cell.wall--;
            if (cell.wall === 0 && cell.type === 'barrier') match.grid[y][x] = makeCell('floor');
        }
    }));
    const dealNotice = match.scoutOpening && match.turn === 1
        ? 'SCOUTING: the opening volley has one fewer lane.'
        : match.sponsorShot
            ? 'SPONSOR ARMOR: +1 HP each, but one extra lane every turn.'
            : match.repairedHeroKey
                ? `FIELD REPAIR: ${HERO_DEFS.find((hero) => hero.key === match.repairedHeroKey)?.name || 'A hero'} gets +2 max HP this match.`
                : '';
    const phaseNotice = aiAntagonist
        ? 'The Antagonist predicts your route. Marked lanes fire at turn end.'
        : `ANTAGONIST: mark ${match.shots} lanes by clicking the border arrows.`;
    if (aiAntagonist) {
        aiPickLanes();
        match.phase = 'heroes';
    }
    message = [dealNotice, phaseNotice].filter(Boolean).join(' ');
    persistActiveMatch();
}
function aiPickLanes() {
    const options = [];
    for (let y = 0; y < ROWS; y++) {
        let score = match.rng() * 0.7;
        activeHeroes().forEach((hero) => {
            if (hero.y === y) score += hero.key === 'knight' ? 0.7 : 1.45;
        });
        options.push({ dir: 'row', i: y, score });
    }
    for (let x = 1; x < COLS - 1; x++) {
        let score = match.rng() * 0.7;
        activeHeroes().forEach((hero) => {
            const predictedX = Math.min(COLS - 1, hero.x + Math.ceil(hero.movesLeft * 0.55));
            if (predictedX === x) score += 0.8;
            if (Math.abs(predictedX - x) === 1) score += 0.2;
        });
        options.push({ dir: 'col', i: x, score });
    }
    options.sort((a, b) => b.score - a.score);
    match.lanes = options.slice(0, match.shots).map(({ dir, i }) => ({ dir, i }));
}
function heroAt(x, y) {
    return activeHeroes().find((hero) => hero.x === x && hero.y === y);
}
function shiftLine(axis, index, direction) {
    const length = axis === 'row' ? COLS : ROWS;
    const read = (step) => axis === 'row' ? match.grid[index][step] : match.grid[step][index];
    const write = (step, cell) => {
        if (axis === 'row') match.grid[index][step] = cell;
        else match.grid[step][index] = cell;
    };
    const objects = [];
    for (let step = 1; step < length - 1; step++) {
        const cell = read(step);
        if (cell.type === 'rock' || cell.type === 'crystal') objects.push({ step, type: cell.type, durability: cell.durability });
    }
    objects.forEach(({ step }) => {
        if (read(step).type !== 'plate') write(step, makeCell('floor'));
    });
    objects.sort((a, b) => direction > 0 ? b.step - a.step : a.step - b.step).forEach((object) => {
        const next = object.step + direction;
        if (next <= 0 || next >= length - 1) return;
        const target = read(next);
        const x = axis === 'row' ? next : index;
        const y = axis === 'row' ? index : next;
        if (target.type === 'floor' && !heroAt(x, y)) {
            const moved = makeCell(object.type);
            moved.durability = object.durability;
            write(next, moved);
        }
    });
}
function isEscaped(hero) {
    if (hero.x === COLS - 1) {
        if (match.sigilsFound < match.sigilsRequired) {
            message = `THE EXIT SEAL HOLDS · recover ${match.sigilsRequired - match.sigilsFound} more relic sigil(s).`;
            return false;
        }
        hero.escaped = true;
        message = `${hero.name} made it out. They will not discuss the smell.`;
        blip(880, 0.18, 'triangle');
        return true;
    }
    return false;
}
function afterMove(hero) {
    let cell = match.grid[hero.y][hero.x];
    if (cell.type === 'sigil') {
        match.sigilsFound++;
        match.grid[hero.y][hero.x] = makeCell('floor');
        message = match.sigilsFound >= match.sigilsRequired
            ? 'SEAL BROKEN! The exit column is open. Get the party out!'
            : `RELIC SIGIL ${match.sigilsFound}/${match.sigilsRequired} recovered. The exit seal weakens.`;
        effects.push({ type: 'ring', x: hero.x, y: hero.y, timer: 34, color: '#ffea75' });
        spawnBurstAtTile(hero.x, hero.y, '#ffe777', 14);
        spawnPopupAtTile(hero.x, hero.y, 'SIGIL', '#fff2a3');
        blip(920, 0.2, 'sine');
        if (match.sigilsFound >= match.sigilsRequired) {
            match.heroes.forEach((ally) => {
                if (ally.hp > 0 && !ally.escaped && ally.x === COLS - 1) isEscaped(ally);
            });
        }
    } else if (cell.type === 'cache') {
        match.grid[hero.y][hero.x] = makeCell('floor');
        match.cacheAvailable = false;
        match.cacheFound = true;
        match.glitch++;
        message = 'FIELD CACHE RECOVERED · +1 GLITCH HEAL. The detour paid off.';
        effects.push({ type: 'ring', x: hero.x, y: hero.y, timer: 34, color: '#ffd56f' });
        spawnBurstAtTile(hero.x, hero.y, '#ffd56f', 16);
        spawnPopupAtTile(hero.x, hero.y, '+1 H', '#fff0ae');
        blip(980, 0.22, 'sine');
    } else if (cell.type === 'spikes') {
        hero.hp--;
        message = `${hero.name}: ow. The floor had opinions.`;
        effects.push({ type: 'spark', x: hero.x, y: hero.y, timer: 20, color: '#ff6277' });
        hero.hitFlash = 1;
        spawnBurstAtTile(hero.x, hero.y, '#ff6277', 8);
        spawnPopupAtTile(hero.x, hero.y, '-1 HP', '#ff8a91');
        shake = Math.max(shake, 4);
        blip(160, 0.11);
    } else if (cell.type === 'slime') {
        hero.movesLeft = Math.max(0, hero.movesLeft - 1);
        message = 'CURSED SLIME: your next step costs extra movement.';
    } else if (cell.type === 'plate') {
        shiftLine(cell.axis, cell.axis === 'row' ? hero.y : hero.x, cell.dir);
        message = cell.axis === 'row' ? 'TRIGGER PLATE: the whole row of rubble shifts!' : 'COLUMN SHIFTER: the obstacles slide vertically!';
        effects.push({ type: 'ring', x: hero.x, y: hero.y, timer: 28, color: '#ffee64' });
        spawnBurstAtTile(hero.x, hero.y, '#ffee64', 7);
        shake = Math.max(shake, 5);
        blip(210, 0.2, 'triangle');
    } else if (cell.type === 'portal') {
        const pair = [];
        match.grid.forEach((row, y) => row.forEach((tile, x) => {
            if (tile.type === 'portal' && tile.portal === cell.portal) pair.push({ x, y });
        }));
        const exit = pair.find((spot) => spot.x !== hero.x || spot.y !== hero.y);
        if (exit && !heroAt(exit.x, exit.y)) {
            hero.x = exit.x;
            hero.y = exit.y;
            message = 'PORTAL EXPRESS: no stops, one questionable destination.';
            effects.push({ type: 'ring', x: exit.x, y: exit.y, timer: 30, color: '#77eaff' });
            blip(740, 0.16, 'sine');
        }
    } else if (cell.type === 'conveyor') {
        const nx = hero.x + cell.dir;
        if (nx >= 0 && nx < COLS && !isSolid(match.grid[hero.y][nx]) && !heroAt(nx, hero.y)) {
            hero.x = nx;
            message = 'CONVEYOR BELT: the dungeon insists you keep moving.';
            effects.push({ type: 'spark', x: hero.x, y: hero.y, timer: 18, color: '#83f5d3' });
        }
    }
    isEscaped(hero);
    if (hero.hp <= 0) {
        hero.hp = 0;
        message = `${hero.name} has been politely uninvited from the mortal realm.`;
        checkEnd();
        return;
    }
    if (hero.escaped) checkEnd();
}
function moveHero(dx, dy) {
    if (state !== 'match' || paused || match.phase !== 'heroes') return;
    const hero = match.heroes[match.selected];
    if (hero.hp <= 0 || hero.escaped) return;
    const nx = hero.x + dx;
    const ny = hero.y + dy;
    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || isSolid(match.grid[ny][nx]) || heroAt(nx, ny)) {
        blip(105, 0.07);
        return;
    }
    if (nx === COLS - 1 && match.sigilsFound < match.sigilsRequired) {
        message = `THE EXIT IS SEALED · find ${match.sigilsRequired - match.sigilsFound} relic sigil(s) first.`;
        blip(120, 0.08);
        return;
    }
    const cost = match.grid[ny][nx].type === 'slime' ? 2 : 1;
    if (hero.movesLeft < cost) {
        message = `${hero.name} is out of movement. End turn or pick a fresh route.`;
        blip(105, 0.07);
        return;
    }
    hero.x = nx;
    hero.y = ny;
    hero.movesLeft -= cost;
    effects.push({ type: 'step', x: nx, y: ny, timer: 12, color: hero.color });
    blip(440, 0.055, 'triangle');
    afterMove(hero);
    persistActiveMatch();
}
function useAbility() {
    if (state !== 'match' || paused || match.phase !== 'heroes') return;
    const hero = match.heroes[match.selected];
    if (hero.hp <= 0 || hero.escaped || hero.cd > 0) {
        blip(100, 0.08);
        return;
    }
    let used = false;
    if (hero.key === 'air') {
        for (const [dx, dy] of [[1, 0], [0, 1], [0, -1], [-1, 0]]) {
            const cell = match.grid[hero.y + dy]?.[hero.x + dx];
            if (cell && (cell.type === 'rock' || cell.type === 'crystal' || cell.type === 'coral')) {
                match.grid[hero.y + dy][hero.x + dx] = makeCell('floor');
                effects.push({ type: 'ring', x: hero.x + dx, y: hero.y + dy, timer: 24, color: '#a2ff91' });
                used = true;
                if (!hero.perks.includes('air_gale')) break;
            }
        }
    } else if (hero.key === 'knight') {
        activeHeroes().forEach((ally) => {
            if (Math.abs(ally.x - hero.x) + Math.abs(ally.y - hero.y) <= 1 && ally.hp < ally.maxHp) {
                ally.hp++;
                used = true;
                effects.push({ type: 'heart', x: ally.x, y: ally.y, timer: 25, color: '#ffb957' });
                spawnBurstAtTile(ally.x, ally.y, '#ffb957', 7);
                spawnPopupAtTile(ally.x, ally.y, '+1 HP', '#ffe0a1');
            }
        });
    } else if (hero.key === 'water') {
        const cell = match.grid[hero.y][hero.x + 1];
        if (cell && cell.type === 'floor' && !heroAt(hero.x + 1, hero.y) && hero.x + 1 < COLS - 1) {
            cell.wall = 3 + hero.perks.filter((perk) => perk === 'water_wall').length * 2;
            cell.type = 'barrier';
            used = true;
            effects.push({ type: 'ring', x: hero.x + 1, y: hero.y, timer: 24, color: '#7ce7e9' });
        }
    } else if (hero.key === 'ghoul' && match.lanes.length) {
        match.lanes.sort((a, b) => laneDistance(a, hero) - laneDistance(b, hero));
        const count = hero.perks.includes('ghoul_hex') ? 2 : 1;
        const cancelled = match.lanes.splice(0, count);
        message = `KINDLY HEX: ${cancelled.length} marked lane(s) gently un-haunted.`;
        used = true;
    }
    if (used) {
        hero.cd = 2;
        if (!message.startsWith('KINDLY HEX')) message = `${hero.name}: ${hero.ability.split(':')[0]}!`;
        spawnBurstAtTile(hero.x, hero.y, hero.color, 9);
        spawnPopupAtTile(hero.x, hero.y, 'ABILITY', hero.color);
        blip(690, 0.14, 'triangle');
    } else {
        message = hero.key === 'knight' ? 'No nearby ally needs a pep talk.' : 'No suitable target in reach.';
        blip(110, 0.07);
    }
    persistActiveMatch();
}
function laneDistance(lane, hero) {
    return lane.dir === 'row' ? Math.abs(lane.i - hero.y) : Math.abs(lane.i - hero.x);
}
function fireLanes() {
    if (state !== 'match' || paused || match.phase !== 'heroes') return;
    persistActiveMatch();
    match.phase = 'firing';
    playBlast();
    shake = Math.max(shake, 6);
    let heavyImpact = false;
    const lanes = match.lanes.slice();
    lanes.forEach((lane) => {
        const length = lane.dir === 'row' ? COLS : ROWS;
        let end = length - 1;
        for (let step = 0; step < length; step++) {
            const x = lane.dir === 'row' ? step : lane.i;
            const y = lane.dir === 'row' ? lane.i : step;
            const cell = match.grid[y][x];
            if (cell && (cell.wall > 0 || ['rock', 'coral', 'crystal', 'barrier'].includes(cell.type))) {
                end = step;
                if (cell.type === 'crystal') {
                    cell.durability--;
                    if (cell.durability <= 0) match.grid[y][x] = makeCell('floor');
                    effects.push({ type: 'spark', x, y, timer: 24, color: '#91edff' });
                }
                break;
            }
            const target = heroAt(x, y);
            if (target) {
                const guarded = target.key === 'knight' && target.perks.includes('knight_guard');
                const damage = guarded ? 0 : target.key === 'knight' ? 1 : 2;
                target.hp = Math.max(0, target.hp - damage);
                target.hitFlash = 1;
                end = step;
                effects.push({ type: 'hit', x, y, timer: 28, color: guarded ? '#aaff9e' : '#ff564e' });
                spawnBurstAtTile(x, y, guarded ? '#aaff9e' : '#ff6674', guarded ? 7 : 14);
                spawnPopupAtTile(x, y, guarded ? 'BLOCK' : `-${damage} HP`, guarded ? '#b5ffad' : '#ff8993');
                if (damage > 0) heavyImpact = true;
                break;
            }
        }
        effects.push({ type: 'beam', lane, end, timer: 26 });
    });
    message = 'THE BORDER CANNONS FIRE!';
    if (heavyImpact) {
        shake = Math.max(shake, 9);
        hitStopUntil = Math.max(hitStopUntil, performance.now() + 65);
    }
    const firingMatch = match;
    setTimeout(() => {
        if (match !== firingMatch || state !== 'match') return;
        if (!checkEnd()) {
            match.turn++;
            if (match.turn > match.maxTurns) endMatch(false);
            else beginTargeting();
        }
    }, (levelNumber() <= 2 ? 470 : 620) + (heavyImpact ? 65 : 0));
}
function checkEnd() {
    if (!match || state !== 'match') return true;
    const survivors = match.heroes.filter((hero) => hero.hp > 0);
    if (!survivors.length) {
        endMatch(false);
        return true;
    }
    if (survivors.every((hero) => hero.escaped)) {
        endMatch(true);
        return true;
    }
    return false;
}
function awardExperience(won) {
    const gains = [];
    const levelUps = [];
    match.heroes.forEach((hero) => {
        const growth = league.profile.heroProgress[hero.key];
        const gain = 18 + (hero.escaped ? 38 : hero.hp > 0 ? 20 : 0) + (won ? 20 : 0);
        growth.xp += gain;
        gains.push({ heroKey: hero.key, gain });
        while (growth.level < 99 && growth.xp >= growth.level * 100) {
            growth.xp -= growth.level * 100;
            growth.level++;
            levelUps.push({ heroKey: hero.key, level: growth.level });
        }
    });
    return { gains, levelUps };
}
function chooseHeroPerk(choiceIndex) {
    if (state !== 'levelup' || !resultInfo) return;
    const pending = resultInfo.levelUps[resultInfo.upgradeIndex];
    if (!pending) {
        state = 'result';
        return;
    }
    const choices = HERO_PERKS[pending.heroKey];
    const perk = choices[choiceIndex];
    if (!perk) return;
    league.profile.heroProgress[pending.heroKey].perks.push(perk.id);
    resultInfo.upgradeIndex++;
    persistPendingResult();
    saveLeague();
    if (resultInfo.upgradeIndex >= resultInfo.levelUps.length) state = 'result';
    blip(760, 0.18, 'triangle');
}
function endMatch(won) {
    if (state !== 'match') return;
    paused = false;
    resultInfo = { win: won, levelName: match.level.name, opponent: league.playoffOpponent, upgradeIndex: 0 };
    const experience = awardExperience(won);
    resultInfo.xpGains = experience.gains;
    resultInfo.levelUps = experience.levelUps;
    if (won) {
        const claimed = new Set(league.profile.cosmetics);
        const unclaimed = COSMETICS.filter((item) => !claimed.has(item));
        const cosmeticPool = unclaimed.length ? unclaimed : COSMETICS;
        const cosmetic = cosmeticPool[randInt(cosmeticPool.length)];
        const powerup = POWERUPS[randInt(POWERUPS.length)];
        powerup.apply(league.profile);
        league.profile.cosmetics.push(cosmetic);
        resultInfo.cosmetic = cosmetic;
        resultInfo.powerup = powerup.name;
    }
    league.runStats.matches++;
    if (won) league.runStats.wins++;
    else league.runStats.losses++;
    league.runStats.turns += Math.min(match.turn, match.maxTurns);
    league.runStats.escapes += match.heroes.filter((hero) => hero.escaped).length;
    league.runStats.sigils += match.sigilsFound;
    if (match.cacheFound) league.runStats.caches++;
    if (league.playoff === 0) {
        const playerTeam = league.teams[0];
        if (won) {
            playerTeam.w++;
            playerTeam.pts += 3;
        } else playerTeam.l++;
        league.teams.slice(1).forEach((team) => {
            if (Math.random() < 0.51) {
                team.w++;
                team.pts += 3;
            } else team.l++;
        });
    }
    // Store the resolved encounter so a refresh cannot award its results twice.
    league.activeMatch = null;
    league.pendingChoice = null;
    persistPendingResult();
    saveLeague();
    state = resultInfo.levelUps.length ? 'levelup' : 'result';
    blip(won ? 780 : 90, won ? 0.25 : 0.35, won ? 'triangle' : 'sawtooth');
}
function persistPendingResult() {
    if (!resultInfo || !match) return;
    league.pendingResult = sanitizePendingResult({
        ...resultInfo,
        summary: {
            heroes: match.heroes.map((hero) => ({ key: hero.key, hp: hero.hp, maxHp: hero.maxHp, escaped: hero.escaped })),
            turn: match.turn,
            sigilsFound: match.sigilsFound,
            sigilsRequired: match.sigilsRequired,
            cacheFound: match.cacheFound
        }
    });
}
function restorePendingResult() {
    const saved = sanitizePendingResult(league.pendingResult);
    if (!saved) return false;
    resultInfo = {
        win: saved.win,
        levelName: saved.levelName,
        opponent: saved.opponent,
        upgradeIndex: saved.upgradeIndex,
        levelUps: saved.levelUps,
        xpGains: saved.xpGains,
        cosmetic: saved.cosmetic,
        powerup: saved.powerup
    };
    match = {
        heroes: saved.summary.heroes.map((hero) => ({ ...hero })),
        turn: saved.summary.turn,
        maxTurns: saved.summary.maxTurns,
        sigilsFound: saved.summary.sigilsFound,
        sigilsRequired: saved.summary.sigilsRequired,
        cacheFound: saved.summary.cacheFound
    };
    state = resultInfo.upgradeIndex < resultInfo.levelUps.length ? 'levelup' : 'result';
    return true;
}
function persistActiveMatch() {
    if (state !== 'match' || !match) return;
    league.activeMatch = {
        grid: match.grid,
        heroes: match.heroes.map((hero) => ({
            key: hero.key, x: hero.x, y: hero.y, hp: hero.hp, maxHp: hero.maxHp, choiceHp: hero.choiceHp,
            maxMoves: hero.maxMoves, movesLeft: hero.movesLeft, cd: hero.cd, escaped: hero.escaped,
            level: hero.level, xp: hero.xp, perks: hero.perks, drawX: hero.drawX, drawY: hero.drawY, hitFlash: hero.hitFlash
        })),
        selected: match.selected,
        turn: match.turn,
        phase: match.phase === 'firing' ? 'heroes' : match.phase,
        lanes: match.lanes,
        baseShots: match.baseShots,
        sponsorShot: match.sponsorShot,
        scoutOpening: match.scoutOpening,
        repairedHeroKey: match.repairedHeroKey,
        shots: match.shots,
        sigilsRequired: match.sigilsRequired,
        sigilsFound: match.sigilsFound,
        cacheAvailable: match.cacheAvailable,
        cacheFound: match.cacheFound,
        glitch: match.glitch,
        rngState: match.rng.getState(),
        aiAntagonist
    };
    saveLeague();
}
function restoreActiveMatch() {
    const saved = league.activeMatch;
    try {
        if (!saved || !Array.isArray(saved.grid) || saved.grid.length !== ROWS || !Array.isArray(saved.heroes)) throw new Error('Invalid encounter save');
        const cellTypes = new Set(['floor', 'rock', 'coral', 'plate', 'spikes', 'slime', 'portal', 'conveyor', 'crystal', 'barrier', 'sigil', 'cache']);
        const grid = saved.grid.map((row) => {
            if (!Array.isArray(row) || row.length !== COLS) throw new Error('Invalid saved board');
            return row.map((cell) => ({
                type: cellTypes.has(cell?.type) ? cell.type : 'floor',
                wall: Math.max(0, Math.min(10, Math.floor(Number(cell?.wall) || 0))),
                axis: cell?.axis === 'column' ? 'column' : 'row',
                dir: Number(cell?.dir) < 0 ? -1 : 1,
                portal: Math.max(0, Math.min(1, Math.floor(Number(cell?.portal) || 0))),
                durability: Math.max(1, Math.min(2, Math.floor(Number(cell?.durability) || 1)))
            }));
        });
        const heroes = HERO_DEFS.map((definition) => {
            const item = saved.heroes.find((hero) => hero?.key === definition.key);
            if (!item) throw new Error('Invalid saved party');
            const perks = Array.isArray(item.perks) ? item.perks.filter((perk) => HERO_PERKS[definition.key].some((entry) => entry.id === perk)) : [];
            const x = Math.max(0, Math.min(COLS - 1, Math.floor(Number(item.x) || 0)));
            const y = Math.max(0, Math.min(ROWS - 1, Math.floor(Number(item.y) || 0)));
            return {
                ...definition,
                x, y,
                hp: Math.max(0, Math.min(200, Math.floor(Number(item.hp) || 0))),
                maxHp: Math.max(1, Math.min(200, Math.floor(Number(item.maxHp) || definition.hp))),
                choiceHp: Math.max(0, Math.min(20, Math.floor(Number(item.choiceHp) || 0))),
                maxMoves: Math.max(1, Math.min(20, Math.floor(Number(item.maxMoves) || definition.moves))),
                movesLeft: Math.max(0, Math.min(20, Math.floor(Number(item.movesLeft) || 0))),
                cd: Math.max(0, Math.min(20, Math.floor(Number(item.cd) || 0))),
                escaped: Boolean(item.escaped),
                level: Math.max(1, Math.min(99, Math.floor(Number(item.level) || 1))),
                xp: Math.max(0, Math.floor(Number(item.xp) || 0)),
                perks,
                drawX: Number.isFinite(Number(item.drawX)) ? Math.max(0, Math.min(COLS - 1, Number(item.drawX))) : x,
                drawY: Number.isFinite(Number(item.drawY)) ? Math.max(0, Math.min(ROWS - 1, Number(item.drawY))) : y,
                hitFlash: Math.max(0, Math.min(1, Number(item.hitFlash) || 0))
            };
        });
        const rng = seededRandom(0);
        rng.setState(Number(saved.rngState) >>> 0);
        match = {
            level: currentLevel(), grid, heroes,
            selected: Math.max(0, Math.min(heroes.length - 1, Math.floor(Number(saved.selected) || 0))),
            turn: Math.max(1, Math.min(12, Math.floor(Number(saved.turn) || 1))),
            maxTurns: 12,
            phase: saved.phase === 'target' ? 'target' : 'heroes',
            lanes: Array.isArray(saved.lanes) ? saved.lanes.filter((lane) => lane && (lane.dir === 'row' ? Number.isInteger(lane.i) && lane.i >= 0 && lane.i < ROWS : lane.dir === 'col' && Number.isInteger(lane.i) && lane.i > 0 && lane.i < COLS - 1)).map((lane) => ({ dir: lane.dir, i: lane.i })) : [],
            baseShots: Math.max(1, Math.min(4, Math.floor(Number(saved.baseShots) || 2))),
            sponsorShot: Boolean(saved.sponsorShot),
            scoutOpening: Boolean(saved.scoutOpening),
            repairedHeroKey: HERO_DEFS.some((hero) => hero.key === saved.repairedHeroKey) ? saved.repairedHeroKey : '',
            shots: Math.max(1, Math.min(5, Math.floor(Number(saved.shots) || 1))),
            sigilsRequired: Math.max(1, Math.min(3, Math.floor(Number(saved.sigilsRequired) || 2))),
            sigilsFound: Math.max(0, Math.min(3, Math.floor(Number(saved.sigilsFound) || 0))),
            cacheAvailable: Boolean(saved.cacheAvailable),
            cacheFound: Boolean(saved.cacheFound),
            glitch: Math.max(0, Math.min(100, Math.floor(Number(saved.glitch) || 0))),
            rng
        };
        aiAntagonist = Boolean(saved.aiAntagonist);
        effects = [];
        particles = [];
        popups = [];
        shake = 0;
        paused = false;
        state = 'match';
        message = 'ENCOUNTER RESUMED · Your progress is safe.';
        return true;
    } catch (error) {
        league.activeMatch = null;
        saveLeague();
        return false;
    }
}
function standings() {
    return [...league.teams].sort((a, b) => b.pts - a.pts || b.w - a.w || (a.name === 'Misfits (YOU)' ? -1 : b.name === 'Misfits (YOU)' ? 1 : a.name.localeCompare(b.name)));
}
function choosePlayoffOpponent() {
    const ranks = standings().slice(0, 4);
    const me = ranks.findIndex((team) => team.name === 'Misfits (YOU)');
    if (me < 0) return false;
    league.playoffTeams = ranks.map((team) => team.name);
    const opponentIndex = me === 0 ? 3 : me === 3 ? 0 : me === 1 ? 2 : 1;
    league.playoffOpponent = ranks[opponentIndex].name;
    const otherPair = me === 0 || me === 3 ? [ranks[1], ranks[2]] : [ranks[0], ranks[3]];
    const total = Math.max(1, otherPair[0].pts + otherPair[1].pts + 3);
    league.otherFinalist = Math.random() * total < otherPair[0].pts + 1.5 ? otherPair[0].name : otherPair[1].name;
    league.playoff = 1;
    saveLeague();
    return true;
}
function commitLeagueChoice(type, heroKey = '') {
    if (type === 'repair' && !HERO_DEFS.some((hero) => hero.key === heroKey)) return;
    league.pendingChoice = type === 'repair' ? { type, heroKey } : { type };
    league.preparedEncounter = encounterKey();
    repairChoiceOpen = false;
    saveLeague();
    newMatch();
    state = 'match';
    persistActiveMatch();
    blip(type === 'sponsor' ? 180 : type === 'repair' ? 620 : 820, 0.16, 'triangle');
}
function chooseLeagueChoice(type) {
    if (type === 'repair') {
        repairChoiceOpen = true;
        blip(590, 0.06, 'square');
        return;
    }
    if (type === 'scout' || type === 'sponsor') commitLeagueChoice(type);
}
function finishSeason(finalMessage) {
    league.pendingResult = null;
    league.activeMatch = null;
    league.complete = true;
    league.seasonFinal = finalMessage;
    resultInfo = { final: finalMessage };
    state = 'champion';
    saveLeague();
}
function advance() {
    league.pendingResult = null;
    league.activeMatch = null;
    if (league.playoff > 0) {
        if (!resultInfo.win) {
            finishSeason(`Eliminated by ${league.playoffOpponent} in the ${league.playoff === 1 ? 'semifinal' : 'final'}.`);
            return;
        }
        if (league.playoff === 2) {
            finishSeason('MISFITS ARE LEAGUE CHAMPIONS! The trophy has already unionized.');
            return;
        }
        league.playoff = 2;
        league.playoffOpponent = league.otherFinalist || 'The haunted wildcard';
        saveLeague();
        state = 'table';
        return;
    }
    league.week++;
    saveLeague();
    state = 'table';
}
function beginNewSeason() {
    league = makeLeague();
    saveLeague();
    state = 'table';
    resultInfo = null;
}
function handleProceed() {
    if (state !== 'weekchoice') blip(540, 0.06, 'square');
    if (state === 'title') {
        if (league.pendingResult && restorePendingResult()) return;
        if (league.complete) {
            resultInfo = { final: league.seasonFinal };
            state = 'champion';
            return;
        }
        if (league.week > 6 && league.playoff === 0) {
            if (!choosePlayoffOpponent()) {
                finishSeason('The Misfits missed the top four. The ghosts have prepared a participation plaque.');
                return;
            }
        }
        state = 'table';
    } else if (state === 'table') {
        if (league.week > 6 && league.playoff === 0) {
            if (!choosePlayoffOpponent()) {
                finishSeason('The Misfits missed the top four. The ghosts have prepared a participation plaque.');
                return;
            }
        }
        if (league.preparedEncounter !== encounterKey()) {
            repairChoiceOpen = false;
            state = 'weekchoice';
            return;
        }
        newMatch();
        state = 'match';
        persistActiveMatch();
    } else if (state === 'weekchoice') {
        return;
    } else if (state === 'result') {
        advance();
    } else if (state === 'champion') {
        beginNewSeason();
    }
}
function restartEncounter() {
    if (state !== 'match') return;
    particles = [];
    popups = [];
    effects = [];
    shake = 0;
    hitStopUntil = 0;
    newMatch();
    state = 'match';
    message = 'ENCOUNTER RESTARTED · Your league deal is unchanged.';
    persistActiveMatch();
    blip(420, 0.1, 'triangle');
}
function togglePause() {
    if (state === 'match') {
        paused = !paused;
        blip(paused ? 330 : 560, 0.06, 'square');
        if (paused) message = 'PAUSED · ESC to resume';
    }
}
function openSettings(returnTo = state) {
    settingsReturnState = returnTo;
    settingsFocus = 0;
    state = 'settings';
    blip(610, 0.05, 'square');
}
function closeSettings() {
    state = settingsReturnState;
    blip(470, 0.05, 'square');
}
function savePreferenceChange() {
    music.volume = Math.max(0, Math.min(1, preferences.musicVolume));
    blastSfx.volume = Math.max(0, Math.min(1, preferences.effectsVolume));
    saveSettings();
}
function adjustSetting(index, direction) {
    if (index === 0) preferences.musicVolume = Math.max(0, Math.min(1, Math.round((preferences.musicVolume + direction * 0.05) * 100) / 100));
    else if (index === 1) preferences.effectsVolume = Math.max(0, Math.min(1, Math.round((preferences.effectsVolume + direction * 0.05) * 100) / 100));
    else if (index === 2) preferences.reducedShake = !preferences.reducedShake;
    else if (index === 3) preferences.highContrast = !preferences.highContrast;
    savePreferenceChange();
    blip(index < 2 ? 520 : 660, 0.045, 'square');
}
function setSliderFromPoint(point, index) {
    const left = 740;
    const width = 470;
    const value = Math.max(0, Math.min(1, (point.x - left) / width));
    if (index === 0) preferences.musicVolume = Math.round(value * 20) / 20;
    else preferences.effectsVolume = Math.round(value * 20) / 20;
    settingsFocus = index;
    savePreferenceChange();
}
function handleSettingsPointer(point) {
    if (point.x >= 845 && point.x <= 1075 && point.y >= 865 && point.y <= 930) {
        closeSettings();
    } else if (point.x >= 700 && point.x <= 1260 && point.y >= 285 && point.y <= 343) {
        setSliderFromPoint(point, 0);
        blip(500, 0.045, 'square');
    } else if (point.x >= 700 && point.x <= 1260 && point.y >= 370 && point.y <= 428) {
        setSliderFromPoint(point, 1);
        blip(500, 0.045, 'square');
    } else if (point.x >= 650 && point.x <= 1270 && point.y >= 502 && point.y <= 560) {
        settingsFocus = 2;
        adjustSetting(2, 1);
    } else if (point.x >= 650 && point.x <= 1270 && point.y >= 564 && point.y <= 622) {
        settingsFocus = 3;
        adjustSetting(3, 1);
    }
}

window.addEventListener('keydown', (event) => {
    unlockAudio();
    const key = event.key.toLowerCase();
    if (key === 'm') {
        muted = !muted;
        if (muted) music.pause();
        else music.play().catch(() => {});
        message = muted ? 'Audio muted.' : 'Audio back on. The ghosts were lonely.';
        return;
    }
    if (state === 'settings') {
        if (key === 'escape') {
            closeSettings();
            return;
        }
        if (key === 'arrowup' || key === 'arrowdown') {
            settingsFocus = (settingsFocus + (key === 'arrowdown' ? 1 : 3)) % 4;
            event.preventDefault();
        } else if (key === 'arrowleft' || key === 'arrowright') {
            adjustSetting(settingsFocus, key === 'arrowright' ? 1 : -1);
            event.preventDefault();
        } else if ((key === 'enter' || key === ' ') && settingsFocus >= 2) {
            adjustSetting(settingsFocus, 1);
            event.preventDefault();
        }
        return;
    }
    if (key === 'escape') {
        if (state === 'weekchoice') {
            if (repairChoiceOpen) repairChoiceOpen = false;
            else state = 'table';
        } else if (state === 'match') togglePause();
        else if (state === 'cabinet') state = 'title';
        return;
    }
    if (state === 'cabinet') {
        if (key === 'c' || key === ' ' || key === 'enter') state = 'title';
        return;
    }
    if (state === 'champion' && key === 'r') {
        beginNewSeason();
        blip(720, 0.11, 'triangle');
        return;
    }
    if (state === 'title') {
        if (key === 't') {
            aiAntagonist = !aiAntagonist;
            blip(510, 0.06, 'square');
        }
        if (key === 's') openSettings('title');
        if (key === 'c') state = 'cabinet';
        if (key === 'n') beginNewSeason();
        if (key === ' ' || key === 'enter') handleProceed();
        return;
    }
    if (state === 'weekchoice') {
        if (repairChoiceOpen) {
            if (['1', '2', '3', '4'].includes(key)) commitLeagueChoice('repair', HERO_DEFS[Number(key) - 1].key);
        } else if (['1', '2', '3'].includes(key)) {
            chooseLeagueChoice(['scout', 'repair', 'sponsor'][Number(key) - 1]);
        }
        return;
    }
    if (state === 'levelup') {
        if (['1', '2', '3'].includes(key)) chooseHeroPerk(Number(key) - 1);
        else if (key === ' ' || key === 'enter') chooseHeroPerk(0);
        return;
    }
    if (state !== 'match') {
        if (key === ' ' || key === 'enter') handleProceed();
        return;
    }
    if (paused) {
        if (key === 's') openSettings('match');
        else if (key === 'r') restartEncounter();
        else if (key === ' ' || key === 'enter' || key === 'escape') togglePause();
        return;
    }
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(key)) event.preventDefault();
    if (['1', '2', '3', '4'].includes(key)) {
        match.selected = Number(key) - 1;
        blip(380, 0.045, 'square');
        persistActiveMatch();
    }
    if (key === 'w' || key === 'arrowup') moveHero(0, -1);
    if (key === 's' || key === 'arrowdown') moveHero(0, 1);
    if (key === 'a' || key === 'arrowleft') moveHero(-1, 0);
    if (key === 'd' || key === 'arrowright') moveHero(1, 0);
    if (key === 'q') useAbility();
    if (key === 'tab') {
        event.preventDefault();
        for (let count = 0; count < match.heroes.length; count++) {
            match.selected = (match.selected + 1) % match.heroes.length;
            const hero = match.heroes[match.selected];
            if (hero.hp > 0 && !hero.escaped) break;
        }
        blip(380, 0.045, 'square');
        persistActiveMatch();
    }
    if (key === 'h' && match.glitch > 0 && match.phase === 'heroes') {
        match.glitch--;
        match.heroes.forEach((hero) => {
            if (hero.hp > 0 && !hero.escaped) {
                hero.hp = hero.maxHp + 2;
                hero.hitFlash = 1;
                spawnBurstAtTile(hero.x, hero.y, '#e8a6ff', 8);
                spawnPopupAtTile(hero.x, hero.y, '+2 HP', '#edc6ff');
            }
        });
        message = 'S̷E̷L̷F̷-̷H̷E̷A̷L̷ GLITCH! HP HAS LEFT THE CHAT!';
        shake = 8;
        effects.push({ type: 'glitch', timer: 36 });
        blip(1200, 0.42, 'sawtooth');
        persistActiveMatch();
    }
    if (key === ' ' && match.phase === 'target' && match.lanes.length) {
        match.phase = 'heroes';
        message = 'ANTAGONIST READY. Move your heroes before firing.';
        persistActiveMatch();
    } else if (key === ' ' && match.phase === 'heroes') fireLanes();
});

function canvasPoint(event) {
    const bounds = canvas.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * W / bounds.width, y: (event.clientY - bounds.top) * H / bounds.height };
}
function onCanvasPointer(event) {
    unlockAudio();
    const point = canvasPoint(event);
    mouse = point;
    if (state === 'settings') {
        handleSettingsPointer(point);
        return;
    }
    if (state === 'title') {
        if (point.x >= 1360 && point.x <= 1610 && point.y >= 890 && point.y <= 968) {
            openSettings('title');
            return;
        }
        if (point.y >= 566 && point.y <= 650 && point.x >= 650 && point.x <= 1270) {
            aiAntagonist = !aiAntagonist;
            blip(510, 0.06, 'square');
            return;
        }
        if (point.y >= 895 && point.y <= 938 && point.x >= 650 && point.x <= 1270) {
            state = 'cabinet';
            blip(650, 0.07, 'square');
            return;
        }
        handleProceed();
        return;
    }
    if (state === 'cabinet') {
        state = 'title';
        blip(480, 0.05, 'square');
        return;
    }
    if (state === 'weekchoice') {
        if (repairChoiceOpen) {
            if (point.y >= 782 && point.y <= 894) {
                const heroIndex = HERO_DEFS.findIndex((hero, index) => {
                    const left = 340 + index * 310;
                    return point.x >= left && point.x <= left + 280;
                });
                if (heroIndex >= 0) commitLeagueChoice('repair', HERO_DEFS[heroIndex].key);
            }
        } else if (point.y >= 285 && point.y <= 730) {
            const cardStarts = [285, 755, 1225];
            const cardIndex = cardStarts.findIndex((start) => point.x >= start && point.x <= start + 410);
            if (cardIndex >= 0) chooseLeagueChoice(['scout', 'repair', 'sponsor'][cardIndex]);
        }
        return;
    }
    if (state === 'levelup') {
        const pending = resultInfo?.levelUps?.[resultInfo.upgradeIndex];
        if (pending && point.y >= 500 && point.y <= 750) {
            const card = Math.floor((point.x - 390) / 380);
            if (card >= 0 && card < HERO_PERKS[pending.heroKey].length) chooseHeroPerk(card);
        }
        return;
    }
    if (state === 'table' || state === 'result' || state === 'champion') {
        handleProceed();
        return;
    }
    if (state !== 'match') return;
    if (paused) {
        if (point.x >= 760 && point.x <= 1160 && point.y >= 582 && point.y <= 630) openSettings('match');
        else if (point.x >= 760 && point.x <= 1160 && point.y >= 644 && point.y <= 692) restartEncounter();
        else togglePause();
        return;
    }
    const gx = Math.floor((point.x - OX) / CELL);
    const gy = Math.floor((point.y - OY) / CELL);
    if (match.phase === 'target') {
        let lane = null;
        if (gx === -1 && gy >= 0 && gy < ROWS) lane = { dir: 'row', i: gy };
        if (gy === -1 && gx > 0 && gx < COLS - 1) lane = { dir: 'col', i: gx };
        if (lane && !match.lanes.some((marked) => marked.dir === lane.dir && marked.i === lane.i)) {
            match.lanes.push(lane);
            blip(310, 0.1);
            if (match.lanes.length >= match.shots) {
                match.phase = 'heroes';
                message = 'HEROES: the border has picked its targets. Find a safe lane!';
            }
            persistActiveMatch();
        }
        return;
    }
    const heroIndex = match.heroes.findIndex((hero) => hero.x === gx && hero.y === gy && hero.hp > 0 && !hero.escaped);
    if (heroIndex >= 0) {
        match.selected = heroIndex;
        blip(380, 0.045, 'square');
        persistActiveMatch();
        return;
    }
    if (gx >= 0 && gx < COLS && gy >= 0 && gy < ROWS) {
        const hero = match.heroes[match.selected];
        const dx = gx - hero.x;
        const dy = gy - hero.y;
        if (Math.abs(dx) + Math.abs(dy) === 1) moveHero(dx, dy);
    }
}
canvas.addEventListener('pointerdown', onCanvasPointer);
canvas.addEventListener('pointermove', (event) => {
    mouse = canvasPoint(event);
    if (state === 'weekchoice') {
        const onChoiceCard = !repairChoiceOpen && [285, 755, 1225].some((left) => mouse.x >= left && mouse.x <= left + 410 && mouse.y >= 295 && mouse.y <= 725);
        const onRepairCard = repairChoiceOpen && HERO_DEFS.some((hero, index) => {
            const left = 340 + index * 310;
            return mouse.x >= left && mouse.x <= left + 280 && mouse.y >= 782 && mouse.y <= 894;
        });
        canvas.style.cursor = onChoiceCard || onRepairCard ? 'pointer' : 'default';
    } else if (state === 'title') {
        canvas.style.cursor = mouse.x >= 650 && mouse.x <= 1270 && mouse.y >= 740 && mouse.y <= 815 || mouse.x >= 1360 && mouse.x <= 1610 && mouse.y >= 890 && mouse.y <= 968 ? 'pointer' : 'default';
    } else if (state === 'match' && paused) {
        canvas.style.cursor = mouse.x >= 760 && mouse.x <= 1160 && mouse.y >= 520 && mouse.y <= 692 ? 'pointer' : 'default';
    } else if (state === 'settings') {
        const onOption = mouse.x >= 650 && mouse.x <= 1270 && mouse.y >= 285 && mouse.y <= 622;
        const onReturn = mouse.x >= 845 && mouse.x <= 1075 && mouse.y >= 865 && mouse.y <= 930;
        canvas.style.cursor = onOption || onReturn ? 'pointer' : 'default';
    } else if (state === 'champion') {
        canvas.style.cursor = 'pointer';
    } else {
        canvas.style.cursor = 'default';
    }
    if (state === 'settings' && (event.buttons & 1)) {
        if (mouse.y >= 285 && mouse.y <= 343 && mouse.x >= 700 && mouse.x <= 1260) setSliderFromPoint(mouse, 0);
        else if (mouse.y >= 370 && mouse.y <= 428 && mouse.x >= 700 && mouse.x <= 1260) setSliderFromPoint(mouse, 1);
    }
});

// ---------- Drawing helpers ----------
function panel(x, y, width, height, title = '') {
    ctx.fillStyle = 'rgba(3, 12, 10, 0.90)';
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = '#64bc88';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, width - 2, height - 2);
    ctx.strokeStyle = 'rgba(165,255,198,0.18)';
    ctx.strokeRect(x + 7, y + 7, width - 14, height - 14);
    ctx.lineWidth = 1;
    if (title) text(title, x + 18, y + 30, 17, '#a5edba', 'left', 700);
}
function text(value, x, y, size = 28, color = '#8effa3', align = 'left', weight = 700) {
    ctx.save();
    ctx.font = `${weight} ${size}px Orbitron, monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = size >= 30 ? 7 : 3;
    ctx.fillText(String(value), x, y);
    ctx.restore();
}
function drawCentered(lines, startY = 220, gap = 56) {
    lines.forEach((line, index) => {
        if (!line || !line[0]) return;
        text(line[0], 960, startY + index * gap, line[1] || 30, line[2] || '#8effa3', 'center', line[3] || 700);
    });
}
function drawWrappedText(value, x, y, maxWidth, lineHeight, size, color) {
    ctx.save();
    ctx.font = `600 ${size}px Orbitron, monospace`;
    const lines = [];
    let line = '';
    for (const word of String(value).split(/\s+/)) {
        const candidate = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(candidate).width > maxWidth) {
            lines.push(line);
            line = word;
        } else line = candidate;
    }
    if (line) lines.push(line);
    ctx.restore();
    lines.slice(0, 3).forEach((part, index) => text(part, x, y + index * lineHeight, size, color, 'center', 600));
}
function drawTitle() {
    ctx.fillStyle = '#03100b';
    ctx.fillRect(0, 0, W, H);
    if (titleImg.complete && titleImg.naturalWidth) ctx.drawImage(titleImg, 0, 0, W, H);
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, 'rgba(0,8,5,0.35)');
    shade.addColorStop(0.48, 'rgba(0,8,5,0.58)');
    shade.addColorStop(1, 'rgba(0,8,5,0.82)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(2,13,9,0.50)';
    ctx.fillRect(300, 42, 1320, 938);
    ctx.strokeStyle = 'rgba(139,255,158,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(301, 43, 1318, 936);
    ctx.lineWidth = 1;

    text('THE HAUNTED ARCADE PRESENTS', 960, 102, 16, '#c7e7be', 'center', 600);
    text('CRT', 960, 206, 65, '#ff726f', 'center');
    text('CARNAGE', 960, 306, 91, '#adff91', 'center');
    text('TACTICAL PUZZLE RPG  ·  HORROR, HEART & HOTSEAT', 960, 354, 18, '#e2c9ff', 'center', 600);
    text('FOUR MISFITS. ONE VERY UNREASONABLE DUNGEON.', 960, 405, 20, '#d9f2df', 'center');

    const cards = [
        ['01 / OUTMANEUVER', 'Read marked lanes. Move before they fire.'],
        ['02 / BREAK THE SEAL', 'Recover relic sigils to open the exit.'],
        ['03 / GROW TOGETHER', 'Earn XP, level up, choose lasting talents.']
    ];
    cards.forEach((card, index) => {
        const x = 390 + index * 380;
        panel(x, 438, 340, 100);
        text(card[0], x + 170, 477, 16, '#e6ff95', 'center');
        text(card[1], x + 170, 510, 12, '#b7d4bd', 'center', 600);
    });

    panel(650, 566, 620, 84);
    text(`ANTAGONIST  ·  ${aiAntagonist ? 'AI PREDICTOR' : 'PLAYER 2 HOTSEAT'}`, 960, 603, 20, '#ff9889', 'center');
    text('PRESS T OR CLICK TO SWITCH SIDES', 960, 629, 12, '#d2a59f', 'center', 600);
    text(league.pendingResult ? 'MATCH RESULTS SAVED  ·  PRESS SPACE TO CONTINUE' : league.complete ? 'SEASON COMPLETE  ·  SPACE TO VIEW YOUR HALL OF FAME' : hasCareer() ? `CONTINUE CAMPAIGN  ·  WEEK ${Math.min(league.week, 6)} OF 6  ·  ${collectedCosmetics().length}/${COSMETICS.length} KEEPSAKES` : 'SIX LEAGUE WEEKS  ·  THEN THE TOP-FOUR PLAYOFFS', 960, 710, 17, '#e5edbc', 'center', 600);
    panel(650, 748, 620, 50);
    text(league.pendingResult ? 'SPACE / CLICK TO RESUME RESULTS' : 'SPACE / CLICK TO START OR CONTINUE', 960, 781, 22, '#fff19a', 'center');
    text('WASD / ARROWS MOVE  ·  1–4 / TAB SELECT  ·  Q ABILITY  ·  SPACE END TURN', 960, 854, 14, '#c0d4c5', 'center', 600);
    text('H GLITCH HEAL  ·  M MUTE  ·  ESC PAUSE IN A MATCH', 960, 882, 13, '#93ad9b', 'center', 600);
    text(`C · SOUVENIR CABINET · ${collectedCosmetics().length}/${COSMETICS.length} DISCOVERED`, 960, 920, 14, '#d4efbd', 'center', 600);
    if (hasCareer()) text('N · START A NEW SEASON (RESETS THIS CAREER)', 960, 953, 12, '#8da294', 'center', 600);
    else text('M · TOGGLE AUDIO', 960, 953, 12, '#8da294', 'center', 600);
    panel(1375, 888, 205, 62);
    text('SETTINGS  ·  S', 1477, 927, 14, '#fff09b', 'center');
}
function drawSettingsSlider(label, value, focus, y) {
    const x = 740;
    const width = 470;
    text(label, 650, y - 22, 15, focus === settingsFocus ? '#fff09b' : '#c8e5ce');
    ctx.fillStyle = '#14271f';
    ctx.fillRect(x, y, width, 12);
    ctx.fillStyle = focus === settingsFocus ? '#ffe87a' : '#82e69a';
    ctx.fillRect(x, y, width * value, 12);
    ctx.strokeStyle = '#b9edc3';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, width, 12);
    ctx.fillStyle = '#f8ffe5';
    ctx.beginPath();
    ctx.arc(x + width * value, y + 6, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1;
    text(`${Math.round(value * 100)}%`, 1260, y + 13, 15, '#e8f5dd', 'left', 600);
}
function drawSettings() {
    ctx.fillStyle = 'rgba(0, 4, 3, 0.80)';
    ctx.fillRect(0, 0, W, H);
    panel(510, 130, 900, 820);
    text('COMFORT & CONTROLS', 960, 200, 36, '#aaff9e', 'center');
    text('Tune the cabinet to your ears, eyes, and patience.', 960, 234, 14, '#b6cdbb', 'center', 600);
    drawSettingsSlider('MUSIC VOLUME', preferences.musicVolume, 0, 307);
    drawSettingsSlider('EFFECTS VOLUME', preferences.effectsVolume, 1, 392);

    panel(640, 502, 640, 56);
    text('REDUCED SCREEN SHAKE', 675, 527, 14, settingsFocus === 2 ? '#fff09b' : '#d6e7d7');
    text('Gently dampen camera motion during impacts.', 675, 546, 10, '#99b3a1', 'left', 600);
    panel(1095, 510, 155, 40);
    text(preferences.reducedShake ? 'ON' : 'OFF', 1172, 537, 15, preferences.reducedShake ? '#a8ff9f' : '#ff9b8c', 'center');

    panel(640, 564, 640, 56);
    text('HIGH-CONTRAST LANES', 675, 589, 14, settingsFocus === 3 ? '#fff09b' : '#d6e7d7');
    text('Use bright yellow beam telegraphs.', 675, 608, 10, '#99b3a1', 'left', 600);
    panel(1095, 572, 155, 40);
    text(preferences.highContrast ? 'ON' : 'OFF', 1172, 599, 15, preferences.highContrast ? '#a8ff9f' : '#ff9b8c', 'center');

    text('QUICK CONTROLS', 960, 649, 18, '#c6a7ff', 'center');
    panel(630, 663, 660, 150);
    const leftControls = [
        ['MOVE', 'WASD / arrow keys'],
        ['SELECT HERO', '1–4 / Tab / click a hero'],
        ['USE ABILITY', 'Q · selected hero'],
        ['GLITCH HEAL', 'H · when a charge is available']
    ];
    const rightControls = [
        ['END TURN', 'Space'],
        ['CLICK', 'Tiles move · arrows mark hotseat lanes'],
        ['ANTAGONIST MODE', 'T · title screen only'],
        ['MUTE / PAUSE', 'M / Esc']
    ];
    leftControls.forEach(([label, keys], index) => {
        const y = 687 + index * 34;
        text(label, 660, y, 14, '#a8ff9f');
        text(keys, 660, y + 18, 12, '#d1ddd2', 'left', 600);
    });
    rightControls.forEach(([label, keys], index) => {
        const y = 687 + index * 34;
        text(label, 975, y, 14, '#a8ff9f');
        ctx.save();
        ctx.font = '600 12px Orbitron, monospace';
        const lines = [];
        let line = '';
        for (const word of keys.split(/\s+/)) {
            const candidate = line ? `${line} ${word}` : word;
            if (line && ctx.measureText(candidate).width > 290) {
                lines.push(line);
                line = word;
            } else line = candidate;
        }
        if (line) lines.push(line);
        ctx.restore();
        lines.slice(0, 2).forEach((part, lineIndex) => text(part, 975, y + 18 + lineIndex * 13, 12, '#d1ddd2', 'left', 600));
    });
    text('↑ / ↓ select option   ·   ← / → adjust   ·   Enter toggles   ·   Esc returns', 960, 843, 13, '#91ac98', 'center', 600);
    panel(845, 865, 230, 62);
    text('RETURN  ·  ESC', 960, 904, 17, '#fff09b', 'center');
}
function drawCabinet() {
    ctx.fillStyle = '#03100b';
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(960, 440, 80, 960, 440, 900);
    glow.addColorStop(0, 'rgba(61, 115, 76, 0.28)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    panel(230, 65, 1460, 930);
    const collected = new Set(collectedCosmetics());
    text('THE SOUVENIR CABINET', 960, 143, 44, '#a6ff9c', 'center');
    text(`${collected.size} / ${COSMETICS.length} KEEPSAKES DISCOVERED`, 960, 184, 19, '#fff09b', 'center');
    text('Win encounters to find the league’s deeply questionable treasures.', 960, 220, 15, '#a9c3b0', 'center', 600);

    COSMETICS.forEach((item, index) => {
        const x = 270 + (index % 4) * 345;
        const y = 270 + Math.floor(index / 4) * 190;
        const found = collected.has(item);
        panel(x, y, 320, 164);
        ctx.fillStyle = found ? 'rgba(167,255,154,0.07)' : 'rgba(3,10,8,0.42)';
        ctx.fillRect(x + 5, y + 5, 310, 154);
        text(found ? '✦' : '◇', x + 160, y + 45, 25, found ? '#ffe58a' : '#53665a', 'center');
        text(found ? 'RECOVERED' : `SEALED KEEPSAKE ${String(index + 1).padStart(2, '0')}`, x + 160, y + 70, 11, found ? '#a9ff9b' : '#718579', 'center', 600);
        drawWrappedText(found ? item : 'A league souvenir, still somewhere out there.', x + 160, y + 104, 288, 19, 12, found ? '#dcebdc' : '#718579');
    });

    const record = league.teams[0];
    text(`CAREER RECORD  ${record.w} W  /  ${record.l} L     ·     TEAM POWER  +${league.profile.bonusHp} HP  /  +${league.profile.bonusMove} MOVE`, 960, 900, 14, '#b9cdbd', 'center', 600);
    text('C / ESC / CLICK TO RETURN TO THE TITLE SCREEN', 960, 955, 20, '#fff09b', 'center');
}
function drawTable() {
    ctx.fillStyle = '#04120e';
    ctx.fillRect(0, 0, W, H);
    panel(270, 70, 1380, 920);
    const finalTable = league.week > 6 && league.playoff === 0;
    text('CRT CARNAGE  ·  AFTERLIFE LEAGUE', 960, 105, 15, '#c2dcbe', 'center', 600);
    text(finalTable ? 'THE FINAL LEAGUE TABLE' : `THE HAUNTED LEAGUE · WEEK ${league.week} OF 6`, 960, 145, 42, '#a3ff97', 'center');
    text(finalTable ? 'Top four earn a place in the semifinal bracket.' : currentLevel().name, 960, 190, 19, '#c5a9ff', 'center');
    const rows = standings();
    rows.forEach((team, index) => {
        const y = 265 + index * 68;
        const color = team.name === 'Misfits (YOU)' ? '#fff09b' : index < 4 ? '#a4edbe' : '#648374';
        if (team.name === 'Misfits (YOU)') {
            ctx.fillStyle = 'rgba(255,235,125,0.08)';
            ctx.fillRect(390, y - 34, 1140, 51);
        }
        text(String(index + 1).padStart(2, '0'), 420, y, 22, color);
        text(team.name, 490, y, 22, color);
        text(`${team.w} W  /  ${team.l} L`, 1170, y, 18, color, 'right');
        text(`${team.pts} PTS`, 1490, y, 22, color, 'right');
    });
    panel(390, 830, 1140, 86, 'CAREER / PARTY GROWTH');
    const profile = league.profile;
    const averageLevel = (HERO_DEFS.reduce((sum, hero) => sum + profile.heroProgress[hero.key].level, 0) / HERO_DEFS.length).toFixed(1);
    text(`PARTY LEVEL ${averageLevel}     +${profile.bonusHp} TEAM HP     +${profile.bonusMove} TEAM MOVE     ${collectedCosmetics().length}/${COSMETICS.length} KEEPSAKES`, 960, 880, 17, '#d6c1ff', 'center');
    text(`HERO LEVELS  ${HERO_DEFS.map((hero) => `${hero.name.split(' ')[0]} ${profile.heroProgress[hero.key].level}`).join('   ·   ')}`, 960, 903, 12, '#9ac3aa', 'center', 600);
    const playoffLabel = league.playoff === 1 ? `SEMIFINAL · versus ${league.playoffOpponent}` : league.playoff === 2 ? `FINAL · versus ${league.playoffOpponent}` : 'Every win is three points. The top four advance.';
    text(playoffLabel, 960, 950, 18, '#f7d9a0', 'center');
    text(league.preparedEncounter === encounterKey() ? 'SPACE / CLICK TO START THE ENCOUNTER' : 'SPACE / CLICK TO OPEN THIS WEEK’S LEAGUE OFFICE', 960, 1020, 19, '#fff09b', 'center');
}
function drawWeeklyChoices(time = 0) {
    ctx.fillStyle = '#03100b';
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(960, 480, 120, 960, 480, 900);
    glow.addColorStop(0, `${currentLevel().palette}55`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    panel(240, 70, 1440, 940);
    text('AFTERLIFE LEAGUE  ·  WEEKLY OFFICE', 960, 120, 16, '#c5ddc7', 'center', 600);
    text('THREE DEALS. ONE NEXT DUNGEON.', 960, 178, 40, '#a7ff9b', 'center');
    const encounterLabel = league.playoff === 1 ? 'SEMIFINAL' : league.playoff === 2 ? 'CHAMPIONSHIP FINAL' : `WEEK ${league.week} OF 6`;
    text(`${encounterLabel}  ·  ${currentLevel().name}`, 960, 220, 20, '#e6d0ff', 'center');
    text('Choose one offer before the team heads in. Its effect lasts for the next encounter.', 960, 255, 14, '#b5cbb9', 'center', 600);

    const cards = [
        { x: 285, title: 'SCOUT THE NEXT BOARD', tag: 'INTEL PACKAGE', color: '#8feeff' },
        { x: 755, title: 'PATCH UP A HERO', tag: 'FIELD REPAIRS', color: '#aaff9e' },
        { x: 1225, title: 'SUSPICIOUS SPONSOR', tag: 'READ THE FINE PRINT', color: '#ffb47e' }
    ];
    cards.forEach((card, index) => {
        const selected = repairChoiceOpen && index === 1;
        const hovered = !repairChoiceOpen && mouse.x >= card.x && mouse.x <= card.x + 410 && mouse.y >= 295 && mouse.y <= 725;
        panel(card.x, 295, 410, 430);
        ctx.fillStyle = card.color;
        ctx.globalAlpha = hovered ? 0.11 + 0.045 * Math.sin(time / 180 + index) : 0.025;
        ctx.fillRect(card.x + 5, 300, 400, 420);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = selected ? '#fff09b' : hovered ? card.color : `${card.color}66`;
        ctx.lineWidth = selected || hovered ? 3 : 1;
        ctx.strokeRect(card.x + 5, 300, 400, 420);
        ctx.lineWidth = 1;
        if (selected) {
            ctx.fillStyle = 'rgba(156,255,160,0.08)';
            ctx.fillRect(card.x + 5, 300, 400, 420);
            ctx.strokeStyle = '#fff09b';
            ctx.lineWidth = 3;
            ctx.strokeRect(card.x + 5, 300, 400, 420);
            ctx.lineWidth = 1;
        }
        text(`0${index + 1}  ·  ${card.tag}`, card.x + 205, 340, 13, card.color, 'center', 600);
        text(card.title, card.x + 205, 390, 21, '#eff7dd', 'center');
        ctx.strokeStyle = `${card.color}88`;
        ctx.beginPath();
        ctx.moveTo(card.x + 32, 415);
        ctx.lineTo(card.x + 378, 415);
        ctx.stroke();
        if (index === 0) {
            drawWrappedText('Your scouts study the next dungeon’s hazards and quest. The opening volley is one lane lighter.', card.x + 205, 462, 350, 25, 15, '#d1e1d4');
            text('SCOUT BRIEFING', card.x + 205, 555, 13, '#8feeff', 'center');
            drawWrappedText(currentLevel().quest, card.x + 205, 586, 350, 21, 12, '#cad8ce');
            text(`HAZARDS  ·  ${currentLevel().hazards.map((hazard) => hazard.toUpperCase()).join(' / ')}`, card.x + 205, 650, 10, '#9ab3a2', 'center', 600);
            text('TURN 1  ·  ONE FEWER MARKED LANE', card.x + 205, 687, 11, '#e5d88e', 'center', 600);
        } else if (index === 1) {
            drawWrappedText('Choose one hero for +2 temporary maximum HP in the next encounter.', card.x + 205, 475, 350, 27, 16, '#d1e1d4');
            text('A CLEAN PATCH. A QUESTIONABLE STAPLE.', card.x + 205, 590, 11, '#a6c9ad', 'center', 600);
            text(repairChoiceOpen ? 'CHOOSE A HERO BELOW' : 'SELECT THIS DEAL TO PICK YOUR HERO', card.x + 205, 650, 12, '#d7e6d8', 'center', 600);
            text('ONE HERO  ·  +2 MAX HP  ·  ONE MATCH', card.x + 205, 687, 11, '#e5d88e', 'center', 600);
        } else {
            drawWrappedText('The sponsor armors every hero with +1 temporary max HP. Their “brand activation” adds one cannon lane every turn.', card.x + 205, 462, 350, 27, 15, '#d1e1d4');
            text('BENEFIT  ·  +1 MAX HP FOR EVERY HERO', card.x + 205, 590, 12, '#aaff9e', 'center', 600);
            text('COST  ·  +1 ENEMY LANE EACH TURN', card.x + 205, 635, 12, '#ff9b87', 'center', 600);
            text('THE CONTRACT IS MOSTLY LEGIBLE', card.x + 205, 687, 11, '#cbb2a7', 'center', 600);
        }
        text(`CLICK OR PRESS ${index + 1}`, card.x + 205, 710, 10, '#809b89', 'center', 600);
    });

    if (repairChoiceOpen) {
        text('SELECT THE HERO TO REPAIR  ·  CLICK OR PRESS 1–4  ·  ESC BACK', 960, 765, 14, '#fff09b', 'center');
        HERO_DEFS.forEach((hero, index) => {
            const x = 340 + index * 310;
            const hovered = mouse.x >= x && mouse.x <= x + 280 && mouse.y >= 782 && mouse.y <= 894;
            panel(x, 782, 280, 112);
            if (hovered) {
                ctx.fillStyle = `${hero.color}18`;
                ctx.fillRect(x + 5, 787, 270, 102);
                ctx.strokeStyle = hero.color;
                ctx.lineWidth = 3;
                ctx.strokeRect(x + 5, 787, 270, 102);
                ctx.lineWidth = 1;
            }
            const image = hero.img;
            if (image.complete && image.naturalWidth) {
                const height = 66;
                const width = Math.min(76, height * image.naturalWidth / image.naturalHeight);
                ctx.drawImage(image, x + 38 - width / 2, 793, width, height);
            }
            text(`${index + 1}  ·  ${hero.name}`, x + 162, 835, 13, hero.color, 'center');
            text('+2 TEMPORARY MAX HP', x + 162, 862, 11, '#dcead9', 'center', 600);
        });
    } else {
        text('CLICK A DEAL OR PRESS 1 / 2 / 3  ·  ESC TO RETURN TO THE LEAGUE TABLE', 960, 850, 15, '#fff09b', 'center');
        text(`CURRENT RECORD  ·  ${league.teams[0].w} W / ${league.teams[0].l} L`, 960, 895, 13, '#a8c3ad', 'center', 600);
    }
}
function drawTile(cell, px, py, time) {
    const tint = match.level.palette;
    ctx.fillStyle = '#0b1712';
    ctx.fillRect(px, py, CELL, CELL);
    if (floorImg.complete && floorImg.naturalWidth) {
        const sourceSize = floorImg.naturalWidth >= 768 ? floorImg.naturalWidth / 4 : floorImg.naturalWidth;
        ctx.drawImage(floorImg, 0, 0, sourceSize, sourceSize, px, py, CELL, CELL);
        ctx.fillStyle = `${tint}38`;
        ctx.fillRect(px, py, CELL, CELL);
    } else {
        ctx.fillStyle = tint;
        ctx.fillRect(px, py, CELL, CELL);
    }
    ctx.strokeStyle = 'rgba(95,255,161,0.14)';
    ctx.strokeRect(px + 1, py + 1, CELL - 2, CELL - 2);
    switch (cell.type) {
        case 'sigil': {
            const pulse = 0.7 + 0.3 * Math.sin(time / 145 + px * 0.01);
            ctx.fillStyle = `rgba(255,224,94,${0.10 * pulse})`;
            ctx.beginPath(); ctx.arc(px + 50, py + 50, 39, 0, Math.PI * 2); ctx.fill();
            ctx.save();
            ctx.translate(px + 50, py + 50);
            ctx.rotate(Math.PI / 4 + time / 1500);
            ctx.strokeStyle = '#fff19a'; ctx.lineWidth = 4;
            ctx.strokeRect(-19, -19, 38, 38);
            ctx.fillStyle = '#ffda63'; ctx.fillRect(-9, -9, 18, 18);
            ctx.restore();
            text('✦', px + 50, py + 83, 15, '#fff7c4', 'center');
            break;
        }
        case 'cache': {
            const pulse = 0.76 + 0.24 * Math.sin(time / 180 + py * 0.01);
            ctx.fillStyle = `rgba(255,196,81,${0.16 * pulse})`;
            ctx.beginPath(); ctx.arc(px + 50, py + 50, 39, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#573817';
            ctx.fillRect(px + 27, py + 37, 46, 34);
            ctx.fillStyle = '#865521';
            ctx.fillRect(px + 23, py + 31, 54, 13);
            ctx.strokeStyle = '#ffe18a'; ctx.lineWidth = 3;
            ctx.strokeRect(px + 23, py + 31, 54, 40);
            ctx.beginPath(); ctx.moveTo(px + 24, py + 45); ctx.lineTo(px + 76, py + 45); ctx.stroke();
            ctx.fillStyle = '#fff1ad'; ctx.fillRect(px + 46, py + 43, 8, 15);
            ctx.lineWidth = 1;
            text('+H', px + 50, py + 88, 13, '#fff4c4', 'center');
            break;
        }
        case 'rock':
            ctx.fillStyle = '#293b37';
            ctx.beginPath();
            ctx.moveTo(px + 14, py + 74); ctx.lineTo(px + 19, py + 42); ctx.lineTo(px + 34, py + 26);
            ctx.lineTo(px + 59, py + 21); ctx.lineTo(px + 82, py + 44); ctx.lineTo(px + 88, py + 71); ctx.lineTo(px + 72, py + 83); ctx.lineTo(px + 30, py + 85); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#69756a'; ctx.stroke();
            ctx.fillStyle = '#79847a'; ctx.fillRect(px + 36, py + 32, 14, 5); ctx.fillRect(px + 22, py + 54, 10, 4);
            break;
        case 'coral':
        case 'barrier':
            ctx.fillStyle = cell.type === 'barrier' ? '#1c6670' : '#244b47'; ctx.fillRect(px + 14, py + 17, 72, 69);
            ctx.strokeStyle = '#4ce0bd'; ctx.lineWidth = 5;
            ctx.beginPath(); ctx.moveTo(px + 22, py + 83); ctx.lineTo(px + 22, py + 47); ctx.lineTo(px + 37, py + 34); ctx.lineTo(px + 37, py + 17);
            ctx.moveTo(px + 37, py + 47); ctx.lineTo(px + 54, py + 34); ctx.lineTo(px + 54, py + 21);
            ctx.moveTo(px + 54, py + 61); ctx.lineTo(px + 70, py + 48); ctx.lineTo(px + 70, py + 29);
            ctx.stroke(); ctx.lineWidth = 1;
            break;
        case 'plate':
            ctx.fillStyle = 'rgba(255,220,88,0.12)'; ctx.fillRect(px + 11, py + 11, 78, 78);
            ctx.strokeStyle = '#ffdd5b'; ctx.lineWidth = 4; ctx.strokeRect(px + 17, py + 17, 66, 66); ctx.lineWidth = 1;
            ctx.fillStyle = '#ffef83';
            if (cell.axis === 'row') {
                ctx.fillRect(px + 30, py + 36, 40, 7); ctx.fillRect(px + 30, py + 57, 40, 7);
                text(cell.dir > 0 ? '›' : '‹', px + 50, py + 58, 32, '#fff29b', 'center');
            } else {
                ctx.fillRect(px + 36, py + 30, 7, 40); ctx.fillRect(px + 57, py + 30, 7, 40);
                text(cell.dir > 0 ? '⌄' : '⌃', px + 50, py + 60, 29, '#fff29b', 'center');
            }
            break;
        case 'spikes':
            ctx.fillStyle = '#201a24'; ctx.fillRect(px + 10, py + 15, 80, 70);
            ctx.fillStyle = '#f36476';
            for (let i = 0; i < 4; i++) {
                const sx = px + 18 + i * 18;
                ctx.beginPath(); ctx.moveTo(sx, py + 74); ctx.lineTo(sx + 9, py + 27 + (i % 2) * 8); ctx.lineTo(sx + 18, py + 74); ctx.fill();
            }
            ctx.fillStyle = '#ffb3b0'; ctx.fillRect(px + 24, py + 72, 48, 4);
            break;
        case 'slime':
            ctx.fillStyle = `rgba(135,255,100,${0.43 + 0.13 * Math.sin(time / 210 + px)})`;
            ctx.beginPath(); ctx.ellipse(px + 50, py + 61, 37, 23, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#d7ff7c'; ctx.fillRect(px + 37, py + 52, 7, 5); ctx.fillRect(px + 57, py + 56, 6, 5);
            break;
        case 'portal':
            ctx.strokeStyle = '#5ce8ff'; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.ellipse(px + 50, py + 51, 28 + Math.sin(time / 180) * 3, 39, 0, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
            ctx.fillStyle = 'rgba(50,160,255,0.22)'; ctx.beginPath(); ctx.ellipse(px + 50, py + 51, 20, 30, 0, 0, Math.PI * 2); ctx.fill();
            text(String(cell.portal + 1), px + 50, py + 60, 20, '#e5ffff', 'center');
            break;
        case 'conveyor':
            ctx.fillStyle = '#204a48'; ctx.fillRect(px + 12, py + 26, 76, 48);
            ctx.strokeStyle = '#7be8c5'; ctx.lineWidth = 4;
            for (let i = 0; i < 3; i++) {
                const cx = px + 27 + i * 22;
                ctx.beginPath();
                if (cell.dir > 0) { ctx.moveTo(cx, py + 39); ctx.lineTo(cx + 12, py + 50); ctx.lineTo(cx, py + 61); }
                else { ctx.moveTo(cx + 12, py + 39); ctx.lineTo(cx, py + 50); ctx.lineTo(cx + 12, py + 61); }
                ctx.stroke();
            }
            ctx.lineWidth = 1;
            break;
        case 'crystal':
            ctx.fillStyle = '#263850'; ctx.beginPath(); ctx.moveTo(px + 50, py + 13); ctx.lineTo(px + 81, py + 41); ctx.lineTo(px + 68, py + 83); ctx.lineTo(px + 30, py + 83); ctx.lineTo(px + 17, py + 42); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#8deaff'; ctx.lineWidth = 3; ctx.stroke(); ctx.lineWidth = 1;
            ctx.fillStyle = '#9defff'; ctx.beginPath(); ctx.moveTo(px + 50, py + 21); ctx.lineTo(px + 57, py + 51); ctx.lineTo(px + 41, py + 67); ctx.closePath(); ctx.fill();
            if (cell.durability < 1) text('✦', px + 77, py + 29, 15, '#fff', 'center');
            break;
        default:
            break;
    }
    if (cell.wall > 0) {
        ctx.fillStyle = 'rgba(26,105,99,0.95)'; ctx.fillRect(px + 10, py + 8, 80, 84);
        ctx.strokeStyle = '#8dffff'; ctx.lineWidth = 3; ctx.strokeRect(px + 14, py + 12, 72, 76); ctx.lineWidth = 1;
        text(String(cell.wall), px + 50, py + 60, 26, '#efffff', 'center');
    }
}
function drawHero(hero, index, time) {
    if (hero.hp <= 0) return;
    const visualX = Number.isFinite(hero.drawX) ? hero.drawX : hero.x;
    const visualY = Number.isFinite(hero.drawY) ? hero.drawY : hero.y;
    const px = OX + visualX * CELL;
    const py = OY + visualY * CELL;
    const bob = Math.sin(time / 230 + index * 1.3) * 3;
    if (index === match.selected && !hero.escaped) {
        ctx.strokeStyle = '#fff5a1'; ctx.lineWidth = 4;
        ctx.strokeRect(px + 4, py + 4, CELL - 8, CELL - 8); ctx.lineWidth = 1;
        ctx.fillStyle = '#fff3a8'; ctx.beginPath(); ctx.moveTo(px + 50, py - 5); ctx.lineTo(px + 42, py - 17); ctx.lineTo(px + 58, py - 17); ctx.closePath(); ctx.fill();
    }
    const image = hero.img;
    if (image.complete && image.naturalWidth) {
        const height = hero.key === 'knight' ? 110 : 96;
        const width = height * image.naturalWidth / image.naturalHeight;
        ctx.globalAlpha = hero.escaped ? 0.4 : 1;
        ctx.drawImage(image, px + CELL / 2 - width / 2, py + CELL - height + bob, width, height);
        ctx.globalAlpha = 1;
    } else {
        ctx.fillStyle = hero.color; ctx.fillRect(px + 25, py + 22, 50, 70);
    }
    if (hero.hitFlash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${hero.hitFlash * 0.34})`;
        ctx.fillRect(px + 12, py + 12, 76, 76);
    }
    const visibleHp = Math.min(hero.hp, 8);
    for (let heart = 0; heart < visibleHp; heart++) {
        ctx.fillStyle = heart >= hero.maxHp ? '#fff06b' : '#ff586b';
        ctx.fillRect(px + 5 + heart * 11, py + 5, 8, 8);
    }
    if (hero.hp > 8) text('+' + (hero.hp - 8), px + 50, py + 18, 12, '#fff06b', 'center');
}
function drawHeroCards() {
    match.heroes.forEach((hero, index) => {
        const x = 1590;
        const y = 148 + index * 168;
        const height = 150;
        panel(x, y, 300, height);
        if (index === match.selected) {
            ctx.fillStyle = 'rgba(199,255,132,0.07)'; ctx.fillRect(x + 4, y + 4, 292, height - 8);
            ctx.strokeStyle = '#f6e991'; ctx.strokeRect(x + 4, y + 4, 292, height - 8);
        }
        text(`${index + 1}  ${hero.name}`, x + 16, y + 33, 16, hero.hp > 0 ? hero.color : '#66736a');
        text(hero.title, x + 16, y + 57, 11, '#9dbbaa', 'left', 600);
        const hp = Math.max(0, hero.hp);
        text(`HP ${hp}/${hero.maxHp} · MOVE ${hero.movesLeft}${hero.choiceHp ? ` · +${hero.choiceHp} DEAL` : ''}`, x + 16, y + 84, 12, hp ? '#c8f5d5' : '#7d5555');
        ctx.fillStyle = '#14271f'; ctx.fillRect(x + 16, y + 96, 265, 7);
        ctx.fillStyle = hero.color; ctx.fillRect(x + 16, y + 96, 265 * Math.min(1, hp / hero.maxHp), 7);
        const rangeHint = { air: 'ADJACENT OBSTACLE', knight: 'ADJACENT ALLIES', water: '1 TILE RIGHT', ghoul: 'MARKED LANE' }[hero.key];
        text(hero.escaped ? 'SAFE AT THE EXIT' : `${hero.ability.split(':')[0]} · ${hero.cd ? `CD ${hero.cd}` : `Q · ${rangeHint}`}`, x + 16, y + 126, 9, '#c9b8eb', 'left', 600);
        text(`LEVEL ${hero.level} · XP ${hero.xp}/${hero.level * 100}`, x + 16, y + 146, 10, '#9bd2ad', 'left', 600);
    });
}
function drawEffects() {
    effects = effects.filter((effect) => effect.timer > 0);
    effects.forEach((effect) => {
        if (effect.type === 'beam') {
            const alpha = Math.min(1, effect.timer / 14);
            ctx.fillStyle = `rgba(255,93,74,${0.62 * alpha})`;
            if (effect.lane.dir === 'row') ctx.fillRect(OX - CELL, OY + effect.lane.i * CELL + 40, CELL * (effect.end + 1), 22);
            else ctx.fillRect(OX + effect.lane.i * CELL + 40, OY - CELL, 22, CELL * (effect.end + 1));
            ctx.fillStyle = `rgba(255,239,167,${0.85 * alpha})`;
            if (effect.lane.dir === 'row') ctx.fillRect(OX - CELL, OY + effect.lane.i * CELL + 47, CELL * (effect.end + 1), 7);
            else ctx.fillRect(OX + effect.lane.i * CELL + 47, OY - CELL, 7, CELL * (effect.end + 1));
        } else if (effect.type === 'glitch') {
            ctx.fillStyle = `rgba(250,255,120,${0.12 + 0.12 * Math.sin(effect.timer)})`;
            ctx.fillRect(0, 120 + (effect.timer * 29) % 820, W, 8);
            ctx.fillStyle = 'rgba(255,80,180,0.10)';
            ctx.fillRect(0, 300 + (effect.timer * 47) % 600, W, 3);
        } else if (effect.x !== undefined) {
            const x = OX + effect.x * CELL + CELL / 2;
            const y = OY + effect.y * CELL + CELL / 2;
            const progress = 1 - effect.timer / 30;
            ctx.globalAlpha = Math.max(0.1, effect.timer / 30);
            if (effect.type === 'ring' || effect.type === 'hit') {
                ctx.strokeStyle = effect.color; ctx.lineWidth = 4;
                ctx.beginPath(); ctx.arc(x, y, 12 + progress * 36, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
            } else if (effect.type === 'heart') {
                text('♥', x, y - progress * 36, 26, effect.color, 'center');
            } else if (effect.type === 'spark' || effect.type === 'step') {
                ctx.fillStyle = effect.color; ctx.fillRect(x - 4, y - 4, 8, 8);
            }
            ctx.globalAlpha = 1;
        }
        if (!paused && performance.now() >= hitStopUntil) effect.timer--;
    });
}
function drawCombatFeedback() {
    particles.forEach((particle) => {
        ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
        ctx.fillStyle = particle.color;
        ctx.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
    });
    popups.forEach((popup) => {
        ctx.globalAlpha = Math.min(1, popup.life / 180);
        text(popup.label, popup.x, popup.y, 15, popup.color, 'center', 800);
    });
    ctx.globalAlpha = 1;
}
function drawMatch(time) {
    ctx.fillStyle = '#020b08'; ctx.fillRect(0, 0, W, H);
    // Low-contrast atmospheric glow behind the board.
    const gradient = ctx.createRadialGradient(960, 530, 150, 960, 530, 850);
    gradient.addColorStop(0, `${match.level.palette}50`);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, W, H);
    panel(32, 30, 250, 152, 'CRT CARNAGE');
    text(`WEEK ${league.playoff ? 'PLAYOFF' : league.week}/6`, 52, 91, 20, '#f0e9ac');
    text(`TURN ${match.turn} / ${match.maxTurns}`, 52, 127, 20, '#a4f1bb');
    text(`${match.shots} BORDER SHOTS`, 52, 158, 14, '#ff9181');
    panel(32, 198, 250, 145, 'CURRENT DUNGEON');
    text(match.level.name, 50, 253, 15, '#e1c8ff');
    text(match.level.subtitle, 50, 287, 13, '#a6c8b0', 'left', 600);
    text(league.playoff ? `OPPONENT: ${league.playoffOpponent}` : 'LEAGUE ENCOUNTER', 50, 321, 12, '#8fa797');
    // Board frame and exit route.
    panel(OX - 26, OY - 26, CELL * COLS + 52, CELL * ROWS + 52, '');
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            const px = OX + x * CELL;
            const py = OY + y * CELL;
            drawTile(match.grid[y][x], px, py, time);
            if (x === COLS - 1) {
                const unlocked = match.sigilsFound >= match.sigilsRequired;
                ctx.fillStyle = unlocked ? `rgba(74,255,135,${0.23 + 0.09 * Math.sin(time / 190)})` : 'rgba(255,101,89,0.18)';
                ctx.fillRect(px, py, CELL, CELL);
                ctx.strokeStyle = unlocked ? '#69ff9c' : '#ff796f'; ctx.lineWidth = 3; ctx.strokeRect(px + 5, py + 5, CELL - 10, CELL - 10); ctx.lineWidth = 1;
                text(unlocked ? 'EXIT' : 'SEALED', px + 50, py + 58, 15, unlocked ? '#e7ffe5' : '#ffd1c7', 'center');
            }
        }
    }
    // Lane telegraphs remain over the terrain so the intended threat reads clearly.
    const laneColor = preferences.highContrast ? '#fff13d' : '#ff242c';
    match.lanes.forEach((lane) => {
        ctx.fillStyle = preferences.highContrast
            ? `rgba(255,241,61,${0.30 + 0.10 * Math.sin(time / 100)})`
            : `rgba(255,36,44,${0.17 + 0.10 * Math.sin(time / 100)})`;
        if (lane.dir === 'row') {
            ctx.fillRect(OX - CELL, OY + lane.i * CELL, CELL * (COLS + 1), CELL);
            if (preferences.highContrast) {
                ctx.strokeStyle = '#fffbd0'; ctx.lineWidth = 3;
                ctx.strokeRect(OX - CELL, OY + lane.i * CELL + 2, CELL * (COLS + 1), CELL - 4);
            }
        } else {
            ctx.fillRect(OX + lane.i * CELL, OY - CELL, CELL, CELL * (ROWS + 1));
            if (preferences.highContrast) {
                ctx.strokeStyle = '#fffbd0'; ctx.lineWidth = 3;
                ctx.strokeRect(OX + lane.i * CELL + 2, OY - CELL, CELL - 4, CELL * (ROWS + 1));
            }
        }
    });
    ctx.lineWidth = 1;
    // Clickable border turrets and hover response.
    for (let y = 0; y < ROWS; y++) {
        const hovered = mouse.x >= OX - CELL && mouse.x < OX && mouse.y >= OY + y * CELL && mouse.y < OY + (y + 1) * CELL;
        text(hovered && match.phase === 'target' ? '▶' : '◄', OX - 50, OY + y * CELL + 62, 31, laneColor, 'center');
    }
    for (let x = 1; x < COLS - 1; x++) {
        const hovered = mouse.y >= OY - CELL && mouse.y < OY && mouse.x >= OX + x * CELL && mouse.x < OX + (x + 1) * CELL;
        text(hovered && match.phase === 'target' ? '▼' : '⌄', OX + x * CELL + 50, OY - 35, 24, laneColor, 'center');
    }
    drawEffects();
    match.heroes.forEach((hero, index) => drawHero(hero, index, time));
    drawHeroCards();
    drawCombatFeedback();
    panel(32, 372, 250, 304, 'FIELD GUIDE');
    const legend = [
        ['ROCK / CORAL', 'Blocks bodies + beams', '#bec5aa'],
        ['SPIKES', 'Costs 1 HP on entry', '#ff8493'],
        ['CURSED SLIME', 'Movement costs +1', '#c4ff8b'],
        ['PORTAL', 'Pair jumps you across', '#81eaff'],
        ['SHIFT PLATE', 'Shifts a row / column', '#fff07a'],
        ['CRYSTAL', 'Stops beam, then cracks', '#a5eaff'],
        ['CONVEYOR', 'Pushes you one tile', '#84f2c9'],
        ['CACHE', 'Grants one H glitch heal', '#ffe18a']
    ];
    legend.forEach((entry, i) => {
        text(entry[0], 50, 417 + i * 32, 12, entry[2]);
        text(entry[1], 50, 435 + i * 32, 10, '#9eb4a5', 'left', 600);
    });
    panel(32, 680, 250, 140, 'PARTY STATUS');
    const remaining = match.heroes.filter((hero) => hero.hp > 0 && !hero.escaped).length;
    const escaped = match.heroes.filter((hero) => hero.escaped).length;
    text(`${escaped} SAFE  ·  ${remaining} TO GO`, 50, 738, 17, '#d8f5c1');
    text(`GLITCH HEAL  ${match.glitch ? `H × ${match.glitch}` : '—'}`, 50, 778, 15, match.glitch ? '#f3d5ff' : '#718578');
    panel(32, 838, 250, 142, 'RELIC QUEST');
    text(match.level.quest, 50, 880, 10, '#e4d49a', 'left', 600);
    text(`SIGILS  ${match.sigilsFound}/${match.sigilsRequired}`, 50, 912, 15, match.sigilsFound >= match.sigilsRequired ? '#9eff9b' : '#ffe987');
    text(match.sigilsFound >= match.sigilsRequired ? 'SEAL OPEN · reach the exit' : 'Collect the glowing runes', 50, 936, 10, '#a5b8a8', 'left', 600);
    text(match.cacheFound ? 'CACHE RECOVERED · +1 GLITCH HEAL' : match.cacheAvailable ? 'SUPPLY CACHE · +1 GLITCH HEAL' : 'NO CACHE SIGNAL', 50, 962, 9, match.cacheFound ? '#ffe18a' : '#b8a87f', 'left', 600);
    text(match.phase === 'target' ? `ANTAGONIST: MARK ${match.lanes.length}/${match.shots} LANES` : match.phase === 'firing' ? 'BORDER CANNONS FIRING…' : 'HERO PHASE · FIND A SAFE ROUTE', 960, 1010, 21, match.phase === 'firing' ? '#ff887e' : '#fff097', 'center');
    text(message, 960, 1045, 14, '#b2cdb9', 'center', 600);
    text('WASD / ARROWS MOVE  ·  CLICK ADJACENT  ·  1–4 / TAB SELECT  ·  Q ABILITY  ·  SPACE END TURN  ·  ESC PAUSE  ·  M MUTE', 960, 1072, 12, '#81998b', 'center', 600);
    if (paused) {
        ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(0, 0, W, H);
        panel(600, 345, 720, 360, '');
        text('PAUSED', 960, 430, 56, '#afffa8', 'center');
        text('The haunted machinery is taking five.', 960, 482, 19, '#c3d8c9', 'center', 600);
        panel(790, 520, 340, 48);
        text('RESUME  ·  ESC / SPACE', 960, 551, 15, '#fff09b', 'center');
        panel(790, 582, 340, 48);
        text('SETTINGS  ·  S', 960, 613, 15, '#aaff9e', 'center');
        panel(790, 644, 340, 48);
        text('RESTART ENCOUNTER  ·  R', 960, 675, 14, '#ffbd9b', 'center');
    }
}
function drawLevelUp() {
    ctx.fillStyle = '#04120e'; ctx.fillRect(0, 0, W, H);
    const pending = resultInfo?.levelUps?.[resultInfo.upgradeIndex];
    if (!pending) {
        state = 'result';
        return;
    }
    const definition = HERO_DEFS.find((hero) => hero.key === pending.heroKey);
    panel(260, 100, 1400, 860);
    text('HERO GROWTH', 960, 190, 24, '#c3a8ff', 'center');
    text(`LEVEL ${pending.level} · ${definition.name}`, 960, 260, 46, definition.color, 'center');
    const image = definition.img;
    if (image.complete && image.naturalWidth) {
        const height = 170;
        const width = height * image.naturalWidth / image.naturalHeight;
        ctx.drawImage(image, 960 - width / 2, 285, width, height);
    }
    text(`CHOOSE A PERMANENT TALENT  ·  ${resultInfo.upgradeIndex + 1} / ${resultInfo.levelUps.length}`, 960, 480, 18, '#e4eec2', 'center');
    HERO_PERKS[pending.heroKey].forEach((perk, index) => {
        const x = 390 + index * 380;
        panel(x, 520, 350, 200);
        text(`${index + 1}  /  TALENT`, x + 175, 565, 15, '#fff09b', 'center');
        text(perk.name, x + 175, 615, 18, definition.color, 'center');
        text(perk.desc, x + 175, 655, 13, '#c2d6c6', 'center', 600);
        text('CLICK OR PRESS ' + (index + 1), x + 175, 690, 11, '#92b09c', 'center', 600);
    });
    text('Your choice persists for the rest of this career.', 960, 805, 17, '#a8c2b1', 'center', 600);
}
function drawResult() {
    ctx.fillStyle = '#04120e'; ctx.fillRect(0, 0, W, H);
    panel(390, 130, 1140, 810);
    if (resultInfo.win) {
        text('ENCOUNTER SURVIVED!', 960, 270, 53, '#a4ff9a', 'center');
        text('Every surviving misfit made it to the exit.', 960, 320, 18, '#c8e3d0', 'center', 600);
        text('COSMETIC RECOVERED', 960, 415, 18, '#ad8ce5', 'center');
        text(resultInfo.cosmetic, 960, 458, 23, '#d5bbff', 'center');
        text('POWER-UP INSTALLED', 960, 540, 18, '#ffe986', 'center');
        text(resultInfo.powerup, 960, 583, 21, '#fff2b5', 'center');
        const saved = match.heroes.filter((hero) => hero.hp > 0).length;
        const xp = resultInfo.xpGains.reduce((sum, reward) => sum + reward.gain, 0);
        text(`Survivors: ${saved}/4   ·   Turns used: ${Math.min(match.turn, match.maxTurns)}`, 960, 670, 17, '#9cbaaa', 'center', 600);
        text(`PARTY EXPERIENCE +${xp}   ·   RELIC SIGILS ${match.sigilsFound}/${match.sigilsRequired}`, 960, 710, 16, '#e7d995', 'center');
        text(league.playoff ? `PLAYOFF RESULT · ${league.playoffOpponent}` : `LEAGUE RECORD · ${league.teams[0].w} W / ${league.teams[0].l} L`, 960, 755, 17, '#a8d9b5', 'center');
    } else {
        text('THE DUNGEON WINS THIS ROUND', 960, 290, 44, '#ff7778', 'center');
        text('The Antagonist is being incredibly normal about it.', 960, 345, 18, '#c5b3b3', 'center', 600);
        text('No loot this time. The league calendar keeps moving.', 960, 440, 20, '#e0c9a8', 'center');
        const lost = match.heroes.filter((hero) => hero.hp <= 0).length;
        const xp = resultInfo.xpGains.reduce((sum, reward) => sum + reward.gain, 0);
        text(`${lost} fallen · ${match.heroes.filter((hero) => hero.escaped).length} escaped · 12-turn limit`, 960, 520, 17, '#ab8b8b', 'center', 600);
        text(`The party still learned from it: +${xp} XP`, 960, 565, 16, '#d2c49e', 'center');
        text(league.playoff ? `KNOCKOUT MATCH · ${league.playoffOpponent}` : `LEAGUE RECORD · ${league.teams[0].w} W / ${league.teams[0].l} L`, 960, 610, 17, '#d8bca8', 'center');
    }
    if (match.cacheFound) text('FIELD CACHE RECOVERED · +1 GLITCH HEAL', 960, 800, 13, '#ffe18a', 'center', 600);
    text('SPACE / CLICK TO CONTINUE', 960, 850, 26, '#fff09b', 'center');
}
function drawSeasonEnd() {
    ctx.fillStyle = '#04120e'; ctx.fillRect(0, 0, W, H);
    panel(360, 180, 1200, 690);
    text('SEASON COMPLETE', 960, 310, 52, '#b0ff9b', 'center');
    text(resultInfo?.final || league.seasonFinal || 'The ghosts have filed your paperwork.', 960, 405, 26, '#fff09b', 'center');
    text(`CAREER SOUVENIRS: ${league.profile.cosmetics.length}`, 960, 490, 20, '#d8c3ff', 'center');
    const record = league.teams[0];
    text(`FINAL LEAGUE RECORD: ${record.w} W  /  ${record.l} L  ·  ${record.pts} POINTS`, 960, 545, 18, '#b8d7c1', 'center');
    const stats = league.runStats;
    text(`${stats.matches} ENCOUNTERS  ·  ${stats.wins} WINS  ·  ${stats.losses} LOSSES`, 960, 625, 17, '#aaff9e', 'center');
    text(`${stats.turns} TURNS  ·  ${stats.escapes} HERO ESCAPES  ·  ${stats.sigils} SIGILS  ·  ${stats.caches} CACHES`, 960, 660, 14, '#c4d7c8', 'center', 600);
    panel(720, 705, 480, 76);
    text('RESTART RUN  ·  SPACE / CLICK / R', 960, 751, 20, '#fff09b', 'center');
}
function render(time) {
    const deltaMs = lastRenderTime ? Math.max(0, Math.min(50, time - lastRenderTime)) : 16;
    lastRenderTime = time;
    const hitStopped = time < hitStopUntil;
    updateCombatVisuals(deltaMs, hitStopped);
    const visualTime = hitStopped && lastDrawTime ? lastDrawTime : time;
    if (!hitStopped) lastDrawTime = time;
    ctx.save();
    if (shake > 0 && state === 'match' && !paused && !hitStopped) {
        const amount = shake * (preferences.reducedShake ? 0.16 : 1);
        ctx.translate((Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount);
        shake *= Math.exp(-deltaMs * 0.012);
        if (shake < 0.4) shake = 0;
    }
    if (state === 'title') drawTitle();
    else if (state === 'weekchoice') drawWeeklyChoices(visualTime);
    else if (state === 'settings') {
        if (settingsReturnState === 'match') drawMatch(visualTime);
        else drawTitle();
        drawSettings();
    }
    else if (state === 'cabinet') drawCabinet();
    else if (state === 'table') drawTable();
    else if (state === 'match') drawMatch(visualTime);
    else if (state === 'levelup') drawLevelUp();
    else if (state === 'result') drawResult();
    else if (state === 'champion') drawSeasonEnd();
    ctx.restore();
    requestAnimationFrame(render);
}
if (league.activeMatch && !league.pendingResult && !league.complete) restoreActiveMatch();
requestAnimationFrame(render);
