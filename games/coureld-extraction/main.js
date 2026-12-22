import * as THREE from 'three';
import { makeEnvironment } from './world.js';
import { Game } from './game.js';

const container = document.querySelector('#game-container');
const compactDevice = window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const limitedMemory = Number.isFinite(navigator.deviceMemory) && navigator.deviceMemory <= 4;
const limitedCores = Number.isFinite(navigator.hardwareConcurrency) && navigator.hardwareConcurrency <= 4;
const conservativeGraphics = compactDevice || limitedMemory || limitedCores;
const pixelRatioCap = conservativeGraphics ? 1 : 1.5;
let renderer = null;

try {
    renderer = new THREE.WebGLRenderer({
        antialias: !conservativeGraphics,
        powerPreference: conservativeGraphics ? 'low-power' : 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioCap));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = !conservativeGraphics;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    container.appendChild(renderer.domElement);
} catch (error) {
    console.warn('WebGL renderer unavailable; showing recovery screen.', error);
    try { renderer?.dispose(); } catch {}
    renderer = null;
    showStartupError();
}

if (renderer) startGame(renderer);

function showStartupError() {
    const panel = document.createElement('main');
    Object.assign(panel.style, {
        position: 'fixed', inset: '0', display: 'grid', placeContent: 'center', gap: '12px',
        padding: '28px', background: '#07131d', color: '#eaf9f7', textAlign: 'center',
        font: '600 15px/1.6 system-ui, sans-serif', zIndex: '1000'
    });
    panel.setAttribute('role', 'alert');
    const title = document.createElement('h1');
    title.textContent = 'Graphics unavailable';
    title.style.cssText = 'margin:0;color:#ffad52;font:700 24px Orbitron,system-ui,sans-serif';
    const message = document.createElement('p');
    message.textContent = 'Coureld Extraction needs WebGL to render. Enable hardware acceleration or try a browser that supports WebGL, then reload.';
    message.style.maxWidth = '520px';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'RELOAD GAME';
    Object.assign(retry.style, {
        justifySelf: 'center', padding: '12px 20px', border: '1px solid #80ded1', borderRadius: '4px',
        background: '#14383b', color: '#e4fff9', font: '700 12px Orbitron,system-ui,sans-serif', cursor: 'pointer'
    });
    retry.addEventListener('click', () => location.reload());
    panel.append(title, message, retry);
    document.body.append(panel);
}

function startGame(renderer) {
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-25, 25, 25, -25, 0.1, 450);
const environment = makeEnvironment(scene, renderer);
camera.position.set(25, 34, 28);
camera.lookAt(0, 0, 0);
const game = new Game(scene, camera, environment.obstacles);
let instantRestartRequested = false;
try {
    instantRestartRequested = sessionStorage.getItem('coureld-instant-restart') === '1';
    if (instantRestartRequested) sessionStorage.removeItem('coureld-instant-restart');
} catch {}
document.addEventListener('click', event => {
    const target = event.target;
    if (target instanceof Element && target.closest('button, a, select')) game.playSfx('ui');
}, true);
let graphicsAvailable = true;
const graphicsNotice = document.createElement('section');
graphicsNotice.hidden = true;
graphicsNotice.setAttribute('role', 'alert');
graphicsNotice.setAttribute('aria-live', 'assertive');
Object.assign(graphicsNotice.style, {
    position: 'fixed', inset: '0', zIndex: '1000', display: 'none', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center', gap: '12px', padding: '24px',
    background: '#07131df2', color: '#eaf9f7', textAlign: 'center', font: '600 14px/1.6 system-ui, sans-serif'
});
const graphicsNoticeTitle = document.createElement('strong');
graphicsNoticeTitle.textContent = 'GRAPHICS INTERRUPTED';
graphicsNoticeTitle.style.cssText = 'color:#ffad52;font:700 16px Orbitron,system-ui,sans-serif';
const graphicsNoticeText = document.createElement('span');
graphicsNoticeText.textContent = 'The mission is paused while the graphics device recovers. If it does not return, reload the game.';
const graphicsReload = document.createElement('button');
graphicsReload.type = 'button';
graphicsReload.textContent = 'RELOAD GAME';
Object.assign(graphicsReload.style, {
    padding: '11px 18px', border: '1px solid #80ded1', borderRadius: '4px',
    background: '#14383b', color: '#e4fff9', font: '700 11px Orbitron,system-ui,sans-serif', cursor: 'pointer'
});
graphicsReload.addEventListener('click', () => location.reload());
graphicsNotice.append(graphicsNoticeTitle, graphicsNoticeText, graphicsReload);
document.body.append(graphicsNotice);
renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    graphicsAvailable = false;
    game.pause();
    graphicsNotice.hidden = false;
    graphicsNotice.style.display = 'flex';
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
    graphicsAvailable = true;
    graphicsNotice.hidden = true;
    graphicsNotice.style.display = 'none';
    if (!document.hidden) game.resume();
});

function connectGamePix() {
    const initialize = () => {
        const sdk = window.GamePix;
        if (!sdk || typeof sdk.init !== 'function') return;
        try {
            Promise.resolve(sdk.init()).then(() => {
                game.gamePixReady = true;
                if (game.phase === 'ended') sdk.updateScore?.(game.finalScore || 0);
            }).catch(() => {});
        } catch {}
    };
    if (window.GamePix) {
        initialize();
        return;
    }
    if (!/(^|\.)gamepix\.com$/i.test(location.hostname)) return;
    const script = document.createElement('script');
    script.src = 'https://integration.gamepix.com/sdk/v3/gamepix.sdk.js';
    script.async = true;
    script.onload = initialize;
    script.onerror = () => script.remove();
    document.head.appendChild(script);
}
connectGamePix();
game.onScore = score => {
    if (game.gamePixReady) window.GamePix?.updateScore?.(score);
};

document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        game.pause();
        window.GamePix?.pauseGame?.();
    } else {
        if (graphicsAvailable) game.resume();
        window.GamePix?.resumeGame?.();
    }
});

function resize() {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const aspect = width / height;
    camera.left = -24 * aspect;
    camera.right = 24 * aspect;
    camera.top = 24;
    camera.bottom = -24;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioCap));
}
resize();
renderer.render(scene, camera);
window.addEventListener('resize', resize);

const safehouseHome = document.querySelector('#safehouse-home');
const vendorPanel = document.querySelector('#vendor-panel');
const terminalPanel = document.querySelector('#modal');
function showHubPage(page) {
    safehouseHome.classList.toggle('active', page === 'home');
    vendorPanel.classList.toggle('active', page === 'vendor');
    terminalPanel.style.display = page === 'terminal' ? 'block' : 'none';
}
const terminalBack = document.createElement('button');
terminalBack.id = 'hub-return-terminal';
terminalBack.type = 'button';
terminalBack.className = 'secondary';
terminalBack.textContent = '← RETURN TO SAFE HOUSE';
terminalBack.addEventListener('click', () => showHubPage('home'));
terminalPanel.prepend(terminalBack);
document.querySelector('#hub-open-terminal').addEventListener('click', () => showHubPage('terminal'));
document.querySelector('#hub-open-vendor').addEventListener('click', () => {
    game.updateHubUI();
    showHubPage('vendor');
});
document.querySelector('#hub-vendor-back').addEventListener('click', () => showHubPage('home'));
document.querySelector('#buy-weapon-upgrade').addEventListener('click', () => game.buyWeaponUpgrade());
game.updateHubUI();
for (const select of document.querySelectorAll('#deployment-hunt-select, #field-hunt-select')) {
    select.addEventListener('change', () => game.selectHunt(select.value));
}
document.querySelector('#deployment-hunt-button').addEventListener('click', () => game.acceptHunt());
document.querySelector('#field-hunt-button').addEventListener('click', () => game.acceptHunt());
document.querySelector('#start').addEventListener('click', () => game.start());
document.querySelector('#rehab-training').addEventListener('click', () => game.rehabMostWorn());
document.querySelector('#mute').addEventListener('click', () => game.toggleMute());
document.querySelector('#pause-button').addEventListener('click', () => game.togglePause());
document.querySelector('#resume-button').addEventListener('click', () => game.togglePause());
document.querySelector('#abandon-button').addEventListener('click', () => {
    document.querySelector('#abandon-warning').hidden = false;
    document.querySelector('#confirm-abandon').focus();
});
document.querySelector('#confirm-abandon').addEventListener('click', () => game.end(false, 'RUN ABANDONED'));
for (const input of document.querySelectorAll('#roster-fields input[data-member]')) {
    const index = Number(input.dataset.member);
    input.addEventListener('input', () => game.renameMember(index, input.value));
    input.addEventListener('change', () => {
        game.renameMember(index, input.value);
        input.value = game.squad[index].name;
    });
}
const chatPanel = document.querySelector('#chat-tools');
const chatToggle = document.querySelector('#chat-tools-toggle');
chatToggle.addEventListener('click', () => {
    const open = chatPanel.classList.toggle('open');
    chatToggle.setAttribute('aria-expanded', String(open));
});
document.querySelector('#chat-command-form').addEventListener('submit', event => {
    event.preventDefault();
    const input = document.querySelector('#chat-command-input');
    const user = document.querySelector('#chat-user-input');
    game.handleChatCommand(input.value, user.value || 'LOCAL TESTER');
    input.value = '';
    input.focus();
});
window.addEventListener('dead-air-chat-command', event => {
    game.handleChatCommand(event.detail?.text ?? event.detail?.command, event.detail?.user);
});
window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.data?.type !== 'dead-air-chat-command') return;
    game.handleChatCommand(event.data.text ?? event.data.command, event.data.user);
});
window.addEventListener('keydown', event => {
    if (event.target instanceof HTMLElement && (event.target.matches('input, textarea, select') || event.target.isContentEditable)) return;
    const key = event.key.toLowerCase();
    if (key === 'escape' && !event.repeat) {
        event.preventDefault();
        game.playSfx('confirm');
        game.togglePause();
        return;
    }
    if (game.paused) return;
    if (key === 'q' && !event.repeat) {
        event.preventDefault();
        game.playSfx('confirm');
        game.useSpecialist('nova');
        return;
    }
    if (key === 'r' && !event.repeat) {
        event.preventDefault();
        game.playSfx('confirm');
        game.useSpecialist('nix');
        return;
    }
    if (key === 'g' && !event.repeat) {
        event.preventDefault();
        game.playSfx('confirm');
        game.issueFocusOrder();
        return;
    }
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'shift'].includes(key)) {
        event.preventDefault();
    }
    game.keys.add(key);
    if (key === 'e' && !event.repeat) { game.playSfx('confirm'); game.signal(); }
    if (key === 'f' && !event.repeat) { game.playSfx('confirm'); game.activateCache(); }
    if (key === 'c' && !event.repeat) { game.playSfx('confirm'); game.toggleCarry(); }
});
window.addEventListener('keyup', event => game.keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => game.keys.clear());

const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const groundHit = new THREE.Vector3();
let commandPointerId = null;
function commandSquadToPointer(event) {
    if (game.phase !== 'playing' || game.paused) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height * 2 - 1));
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(groundPlane, groundHit)) game.setMoveTarget(groundHit.x, groundHit.z);
}
renderer.domElement.addEventListener('pointerdown', event => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0) || game.phase !== 'playing' || game.paused) return;
    commandPointerId = event.pointerId;
    game.playSfx('command');
    event.preventDefault();
    try { renderer.domElement.setPointerCapture(event.pointerId); } catch {}
    commandSquadToPointer(event);
});
renderer.domElement.addEventListener('pointermove', event => {
    if (event.pointerId !== commandPointerId) return;
    event.preventDefault();
    commandSquadToPointer(event);
});
const releaseCommandPointer = event => {
    if (event.pointerId === commandPointerId) commandPointerId = null;
};
renderer.domElement.addEventListener('pointerup', releaseCommandPointer);
renderer.domElement.addEventListener('pointercancel', releaseCommandPointer);
renderer.domElement.addEventListener('lostpointercapture', releaseCommandPointer);

for (const button of document.querySelectorAll('#touch-controls [data-key]')) {
    const key = button.dataset.key;
    const release = event => {
        if (event) event.preventDefault();
        game.keys.delete(key);
        button.classList.remove('pressed');
    };
    button.addEventListener('pointerdown', event => {
        event.preventDefault();
        game.keys.add(key);
        button.classList.add('pressed');
        try { button.setPointerCapture(event.pointerId); } catch {}
    });
    button.addEventListener('click', event => {
        if (event.detail !== 0) return;
        game.keys.add(key);
        button.classList.add('pressed');
        window.setTimeout(() => {
            game.keys.delete(key);
            button.classList.remove('pressed');
        }, 180);
    });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
}
for (const button of document.querySelectorAll('#extraction-panel [data-extraction]')) {
    button.addEventListener('click', () => game.chooseExtraction(button.dataset.extraction));
}
for (const button of document.querySelectorAll('#touch-controls [data-action]')) {
    button.addEventListener('click', event => {
        event.preventDefault();
        const action = button.dataset.action;
        if (action === 'signal') game.signal();
        if (action === 'cache') game.activateCache();
        if (action === 'carry') game.toggleCarry();
    });
}
for (const button of document.querySelectorAll('[data-specialist]')) {
    button.addEventListener('click', () => game.useSpecialist(button.dataset.specialist));
}
document.querySelector('#focus-order').addEventListener('click', () => game.issueFocusOrder());

if (instantRestartRequested) game.start();

const timer = new THREE.Timer();
let lastFrameTime = -Infinity;
renderer.setAnimationLoop(time => {
    if (document.hidden || !graphicsAvailable || time - lastFrameTime < 1000 / 60) return;
    lastFrameTime = time;
    timer.update(time);
    game.update(timer.getDelta());
    const shakeX = game.phase === 'playing' && !game.paused ? game.screenShakeX : 0;
    const shakeY = game.phase === 'playing' && !game.paused ? game.screenShakeY : 0;
    renderer.domElement.style.transform = shakeX || shakeY ? `translate3d(${shakeX.toFixed(1)}px, ${shakeY.toFixed(1)}px, 0)` : '';
    renderer.render(scene, camera);
});
}
