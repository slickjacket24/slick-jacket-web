// Performances are deliberately chosen by the subject, not controlled by the viewer.
const acts = [
    {
        caption: '"Watch this, baby."',
        duration: 3.8,
        frameWindow: [0.38, 0.7],
        frameCue: 'THE FINAL SPIN',
        frameBeat: 0.58,
        start(c) {
            c.playAnimation('Dance_Loop');
        },
        update(c, t) {
            c.pizza.lookAt(c.camera.position.x, 0, c.camera.position.z);
            c.pizza.position.x = Math.sin(t * 1.55) * 1.25;
            c.body.rotation.y = Math.sin(t * 3.6) * 0.32;
            c.body.rotation.z = Math.sin(t * 12) * 0.13;
            c.body.position.y = Math.abs(Math.sin(t * 5)) * 0.12;
        }
    },
    {
        caption: '*slips on its own grease*',
        duration: 3.6,
        frameWindow: [0.12, 0.43],
        frameCue: 'THE FALL',
        frameBeat: 0.31,
        start(c) {
            c.playAnimation('Roll');
        },
        update(c, t) {
            if (t < 0.75) {
                c.pizza.position.z = t * 1.8;
                c.body.rotation.y = Math.sin(t * 8) * 0.16;
            } else if (t < 1.35) {
                const fall = Math.min(1, (t - 0.75) * 2.5);
                c.body.rotation.z = -fall * 1.2;
                c.body.position.y = Math.sin(fall * Math.PI) * 0.28;
            } else {
                if (!this.recovered) {
                    this.recovered = true;
                    c.playAnimation('Crouch_Idle_Loop');
                }
                if (t > 1.18 && !this.landingImpact) {
                    this.landingImpact = true;
                    c.impact(0.78, true);
                }
                c.body.rotation.z = -0.9 + Math.min(1, (t - 1.35) * 1.5) * 0.9;
                c.body.position.y = Math.abs(Math.sin(t * 13)) * 0.06;
            }
        }
    },
    {
        caption: '*it spins. faster. it will not stop.*',
        duration: 3.9,
        frameWindow: [0.56, 0.86],
        frameCue: 'THE PEAK SPIN',
        frameBeat: 0.73,
        update(c, t) {
            c.body.rotation.y = t * t * 0.55;
            c.body.position.y = Math.min(t * 0.22, 0.8);
            c.pizza.position.x = Math.sin(t * 3) * 0.16;
        }
    },
    {
        caption: 'it knows which camera you are using.',
        duration: 4.5,
        frameWindow: [0.48, 0.78],
        frameCue: 'DIRECT EYE CONTACT',
        frameBeat: 0.63,
        start(c) {
            c.playAnimation('Idle_FoldArms_Loop');
            c.staticBurst(0.22, 0.12);
        },
        update(c, t) {
            c.pizza.lookAt(c.camera.position.x, 0, c.camera.position.z);
            c.body.rotation.z = Math.sin(t * 35) * 0.018 + t * 0.1;
            c.lights.lamp.intensity = 72 - Math.min(t * 9, 34);
            c.pizza.position.z = Math.sin(t * 0.8) * 0.22;
        }
    },
    {
        caption: 'the feed is empty. keep watching.',
        duration: 3.9,
        frameWindow: [0.48, 0.81],
        frameCue: 'WHEN THE FEED GOES EMPTY',
        frameBeat: 0.63,
        start(c) {
            c.pizza.visible = false;
            c.flashStatic(180, false);
        },
        update(c, t) {
            if (t > 2.7 && !this.fired) {
                this.fired = true;
                c.scare();
            }
        }
    },
    {
        caption: 'there is more than one of it.',
        duration: 5,
        frameWindow: [0.62, 0.91],
        frameCue: 'THE LAST DUPLICATE',
        frameBeat: 0.89,
        update(c, t) {
            const shown = Math.min(c.clones.length, Math.floor(t * 1.35));
            c.clones.forEach((copy, i) => {
                copy.visible = i < shown;
                const angle = (i / c.clones.length) * Math.PI * 2 + t * 0.09;
                copy.position.set(Math.cos(angle) * 2.15, copy.userData.baseY ?? 0, Math.sin(angle) * 2.15);
                copy.lookAt(c.camera.position.x, 0, c.camera.position.z);
            });
            c.lights.red.intensity = Math.min(t * 2, 7);
        }
    },
    {
        caption: '*it is coming to the camera*',
        duration: 4.2,
        frameWindow: [0.61, 0.9],
        frameCue: 'AT THE LENS',
        frameBeat: 0.78,
        start(c) {
            c.playAnimation('Crouch_Fwd_Loop');
            c.setCam(3);
        },
        update(c, t) {
            const view = c.camViews[3].pos;
            const progress = Math.min(1, t / 3.9);
            c.pizza.position.set(view[0] * progress * 0.9, 0, view[2] * progress * 0.9);
            c.pizza.lookAt(view[0], 0, view[2]);
            c.body.rotation.x = 0.78 * progress;
            c.body.rotation.z = Math.sin(t * 8) * 0.06;
            c.body.position.y = progress * 0.48;
            c.pizza.scale.setScalar(1 + progress * 0.52);
            if (t > 4 && !this.fired) {
                this.fired = true;
                c.scare();
            }
        }
    },
    {
        caption: 'LIGHTS OUT. you hear something behind the lens.',
        duration: 5.2,
        frameWindow: [0.55, 0.77],
        frameCue: 'LIGHTS RETURN',
        frameBeat: 0.68,
        start(c) {
            c.playAnimation('Crouch_Idle_Loop');
        },
        update(c, t) {
            const blackout = t > 0.62 && t < 3.3 && !(t < 0.78 || (t > 1.47 && t < 1.6) || (t > 2.32 && t < 2.45));
            c.lights.lamp.intensity = blackout ? 0 : 72;
            c.lights.lampGlow.intensity = blackout ? 0 : 4.5;
            c.lights.subjectFill.intensity = blackout ? 0 : c.lights.baseSubjectFillIntensity;
            c.lights.red.intensity = t > 3.3 ? 4 : 0;
            if (t > 1 && t < 3.3 && Math.random() < 0.025) c.staticBurst(0.08, 0.17);
            c.pizza.position.set(-2.3, 0, -1.65);
            c.body.rotation.y = t > 3.3 ? 0 : Math.PI;
            if (t > 3.3) c.pizza.lookAt(c.camera.position.x, 0, c.camera.position.z);
        }
    },
    {
        caption: '*a deep, gentlemanly bow*',
        duration: 3.4,
        frameWindow: [0.22, 0.45],
        frameCue: 'THE BOW',
        frameBeat: 0.32,
        update(c, t) {
            c.pizza.lookAt(c.camera.position.x, 0, c.camera.position.z);
            c.body.rotation.x = Math.sin(Math.min(t, 2.2) / 2.2 * Math.PI) * 0.9;
        }
    },
    {
        caption: 'THIS IS NOT THE CAMERA YOU CHOSE.',
        duration: 4.2,
        frameWindow: [0.33, 0.64],
        frameCue: 'FEED JUMP',
        frameBeat: 0.49,
        start(c) {
            c.playAnimation('Idle_Talking_Loop');
        },
        update(c, t) {
            const frame = Math.floor(t * 2.4);
            if (frame !== this.lastFrame) {
                this.lastFrame = frame;
                c.setCam(Math.floor(Math.random() * 4));
            }
            c.pizza.lookAt(c.camera.position.x, 0, c.camera.position.z);
        }
    },
    {
        caption: '*it grows. the alley gets smaller.*',
        duration: 4.2,
        frameWindow: [0.59, 0.88],
        frameCue: 'THE LAST EXPANSION',
        frameBeat: 0.76,
        start(c) {
            c.playAnimation('Dance_Loop');
        },
        update(c, t) {
            c.pizza.scale.setScalar(1 + t * 0.72);
            c.body.rotation.z = Math.sin(t * 24) * 0.025;
            if (t > 3.65 && !this.fired) {
                this.fired = true;
                c.scare();
            }
        }
    },
    {
        caption: 'it is eating something the camera cannot see.',
        duration: 4.8,
        frameWindow: [0.37, 0.68],
        frameCue: 'THE FIRST BITE',
        frameBeat: 0.52,
        start(c) {
            c.playAnimation('PickUp_Table');
            c.pizza.position.set(-1.5, 0, -2.3);
        },
        update(c, t) {
            c.pizza.lookAt(c.camera.position.x, 0, c.camera.position.z);
            c.pizza.position.x = -1.5 + Math.min(t / 2.8, 1) * 1.2;
            c.body.rotation.x = t > 2.1 ? Math.sin(t * 4) * 0.13 : 0.08;
            if (t > 2.1 && !this.consuming) {
                this.consuming = true;
                c.playAnimation('Consume');
            }
            c.body.position.y = t > 2.1 ? Math.abs(Math.sin(t * 8)) * 0.045 : 0;
        }
    },
    {
        caption: 'it jumps. nothing in the alley makes a sound when it lands.',
        duration: 4.6,
        frameWindow: [0.6, 0.88],
        frameCue: 'SILENT LANDING',
        frameBeat: 0.76,
        start(c) {
            c.playAnimation('Jump_Start');
        },
        update(c, t) {
            const phase = Math.min(t / 3.5, 1);
            c.pizza.position.set(Math.sin(t * 1.7) * 0.7, 0, -0.3 - phase * 1.3);
            c.pizza.lookAt(c.camera.position.x, 0, c.camera.position.z);
            c.body.position.y = Math.abs(Math.sin(t * 2.2)) * 1.15;
            c.body.rotation.z = Math.sin(t * 4.4) * 0.18;
            if (t > 0.35 && !this.looping) {
                this.looping = true;
                c.playAnimation('Jump_Loop');
            }
            if (t > 3.55 && !this.landed) {
                this.landed = true;
                c.playAnimation('Jump_Land');
                c.flashStatic(150, false);
                c.impact(1.05, true);
            }
        }
    },
    {
        caption: 'three knocks come from inside the camera housing.',
        duration: 4.8,
        frameWindow: [0.66, 0.82],
        frameCue: 'THE THIRD KNOCK',
        frameBeat: 0.72,
        start(c) {
            this.lastKnock = 0;
            c.playAnimation('Idle_Talking_Loop');
            c.setCam(2);
        },
        update(c, t) {
            c.pizza.lookAt(c.camera.position.x, 0, c.camera.position.z);
            c.body.rotation.z = Math.sin(t * 1.5) * 0.025;
            const knock = Math.floor(t / 1.15);
            if (knock > this.lastKnock && knock < 4) {
                this.lastKnock = knock;
                c.staticBurst(0.09, 0.2);
                c.flashStatic(100, false);
                c.impact(0.35, false);
                c.pizza.position.z = knock % 2 ? 0.18 : -0.18;
            }
        }
    },
    {
        caption: 'it sets a place for someone who is not there.',
        duration: 4.7,
        frameWindow: [0.43, 0.77],
        frameCue: 'THE EMPTY PLACE',
        frameBeat: 0.63,
        start(c) {
            c.playAnimation('Idle_FoldArms_Loop');
            c.setCam(1);
        },
        update(c, t) {
            const bow = Math.min(Math.max((t - 1.1) / 1.2, 0), 1);
            c.pizza.position.x = 1.15 - Math.min(t / 3.6, 1) * 0.8;
            c.pizza.lookAt(c.camera.position.x, 0, c.camera.position.z);
            c.body.rotation.x = bow * 0.72;
            c.body.rotation.z = Math.sin(t * 2.8) * 0.035;
            c.lights.subjectFill.intensity = t > 2.4 ? 2.4 : c.lights.baseSubjectFillIntensity;
            if (t > 3.2 && !this.fired) {
                this.fired = true;
                c.staticBurst(0.28, 0.18);
            }
        }
    }
];

export const ANOMALY_CATALOG = [
    { id: 'dance', title: 'THE SHOWMAN', report: 'The subject performed for the lens as if it had been waiting for an audience.', bestCamera: 0 },
    { id: 'slip', title: 'GREASE EVENT', report: 'A fall occurred on dry asphalt. No spill was visible before or after the incident.', bestCamera: 0 },
    { id: 'spin', title: 'ROTATIONAL EVENT', report: 'The subject accelerated beyond any plausible balance or motor control.', bestCamera: 2 },
    { id: 'watcher', title: 'DIRECT ACKNOWLEDGMENT', report: 'The subject tracked the active camera without a visible line of sight.', bestCamera: 3 },
    { id: 'empty-feed', title: 'MISSING SUBJECT', report: 'The subject disappeared from the frame. Audio continued during the empty interval.', bestCamera: 0 },
    { id: 'multiplication', title: 'DUPLICATE PRESENCE', report: 'Multiple identical subjects appeared in one recording. No arrival was observed.', bestCamera: 2 },
    { id: 'approach', title: 'LENS APPROACH', report: 'The subject crossed the service lane and advanced directly toward the camera.', bestCamera: 3 },
    { id: 'blackout', title: 'POWER INTERRUPTION', report: 'The floodlight failed. The subject changed position between frames.', bestCamera: 1 },
    { id: 'bow', title: 'UNPROMPTED GESTURE', report: 'The subject performed a formal bow toward the lens.', bestCamera: 0 },
    { id: 'camera-takeover', title: 'FEED TAKEOVER', report: 'The selected camera changed without operator input.', bestCamera: 2 },
    { id: 'growth', title: 'SCALE DISCREPANCY', report: 'The subject increased in apparent size while the surrounding alley remained unchanged.', bestCamera: 1 },
    { id: 'unseen-meal', title: 'UNSEEN MEAL', report: 'The subject consumed an object not visible in any frame.', bestCamera: 1 },
    { id: 'silent-jump', title: 'UNRECORDED IMPACT', report: 'The subject crossed several feet of space without producing an audible landing.', bestCamera: 0 },
    { id: 'camera-knocks', title: 'HOUSING IMPACTS', report: 'Three impacts were recorded from inside the camera housing.', bestCamera: 2 },
    { id: 'empty-place', title: 'UNLISTED GUEST', report: 'The subject prepared a place for an absent second figure.', bestCamera: 3 }
];

export const EVIDENCE_THREADS = [
    {
        id: 'audience',
        title: 'THE AUDIENCE',
        chapter: 1,
        clues: ['dance', 'watcher'],
        note: 'The subject acknowledged the lens before performing. The show began as a response to the operator.'
    },
    {
        id: 'return-signal',
        title: 'THE RETURN SIGNAL',
        chapter: 2,
        clues: ['empty-feed', 'camera-takeover'],
        note: 'The missing subject returned through a camera feed the operator never selected.'
    },
    {
        id: 'unlisted-guest',
        title: 'THE UNLISTED GUEST',
        chapter: 3,
        clues: ['unseen-meal', 'empty-place'],
        note: 'The unseen meal and the extra place point to the same absent guest.'
    }
];

let deck = [];

export function resetActDeck() {
    deck = [];
}

export function pickAct(recoveredIds = []) {
    if (deck.length === 0) {
        const recovered = recoveredIds instanceof Set ? recoveredIds : new Set(recoveredIds);
        const authoredOrder = acts.map((_, index) => index);
        const fresh = authoredOrder.filter(index => !recovered.has(ANOMALY_CATALOG[index].id));
        const logged = authoredOrder.filter(index => recovered.has(ANOMALY_CATALOG[index].id));
        // Play unlogged incidents first, keeping both groups in authored order.
        // Each deck contains every incident once before starting the order again.
        deck = [...fresh, ...logged];
    }

    const index = deck.shift();
    // Per-performance state (e.g. scare flags) must not leak into later acts.
    return { ...acts[index], ...ANOMALY_CATALOG[index] };
}
