import { inCp } from "./cp-route.js";
export const CUES = {
    tap: [{ type: 'sine', f: 660, at: 0, dur: 40, gain: 0.1 }],
    tick: [{ type: 'square', f: 880, at: 0, dur: 30, gain: 0.08 }],
    reveal: [{ type: 'triangle', f: 440, f2: 880, at: 0, dur: 250, gain: 0.12 }],
    good: [523, 659].map((f, i) => ({ type: 'sine', f, at: i * 90, dur: 90, gain: 0.12 })),
    bad: [{ type: 'sawtooth', f: 220, f2: 150, at: 0, dur: 200, gain: 0.1, lp: 1200 }],
    win: [523, 659, 784, 1046].map((f, i) => ({ type: 'sine', f, at: i * 90, dur: 90, gain: 0.12 })),
    roll: Array.from({ length: 6 }, (_, i) => ({ type: 'noise', f: 0, at: i * 50, dur: 25, gain: 0.1, lp: 2400 })),
    pass: [{ type: 'sine', f: 392, at: 0, dur: 60, gain: 0.1 }],
};
const KEY = 'pg.sound';
const NUDGE = 'pg.soundNudge';
const read = (k) => { try {
    return localStorage.getItem(k);
}
catch {
    return null;
} };
const write = (k, v) => { try {
    localStorage.setItem(k, v);
}
catch { } };
export const parseSound = (v) => v === 'on';
let on = parseSound(read(KEY));
export const soundOn = () => on;
export function setSound(v) {
    on = v;
    write(KEY, v ? 'on' : 'off');
    if (v) {
        ctx();
        cue('tap');
    }
}
export const nudgeDue = () => !on && read(NUDGE) === null && read(KEY) === null;
export const nudgeDone = () => write(NUDGE, '1');
let ac = null;
function ctx() {
    if (ac)
        return ac;
    const C = globalThis.AudioContext
        ?? globalThis.webkitAudioContext;
    if (!C)
        return null;
    try {
        ac = new C();
    }
    catch {
        return null;
    }
    return ac;
}
export const quiet = () => inCp(globalThis.location?.hash);
export function buzz(p) { if (quiet())
    return; try {
    navigator.vibrate?.(p);
}
catch { } }
let noiseBuf = null;
export function cue(name) {
    if (!on || globalThis.document?.hidden || quiet())
        return;
    const a = ctx();
    if (!a)
        return;
    if (a.state === 'suspended')
        void a.resume().catch(() => undefined);
    const t0 = a.currentTime + 0.01;
    for (const n of CUES[name]) {
        const start = t0 + n.at / 1000, end = start + n.dur / 1000;
        const g = a.createGain();
        g.gain.setValueAtTime(0.0001, start);
        g.gain.exponentialRampToValueAtTime(n.gain, start + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, end);
        let out = g;
        if (n.lp) {
            const f = a.createBiquadFilter();
            f.type = 'lowpass';
            f.frequency.value = n.lp;
            g.connect(f);
            out = f;
        }
        out.connect(a.destination);
        let src;
        if (n.type === 'noise') {
            if (!noiseBuf) {
                noiseBuf = a.createBuffer(1, Math.floor(a.sampleRate * 0.05), a.sampleRate);
                const d = noiseBuf.getChannelData(0);
                for (let i = 0; i < d.length; i++)
                    d[i] = Math.random() * 2 - 1;
            }
            const b = a.createBufferSource();
            b.buffer = noiseBuf;
            src = b;
        }
        else {
            const o = a.createOscillator();
            o.type = n.type;
            o.frequency.setValueAtTime(n.f, start);
            if (n.f2)
                o.frequency.exponentialRampToValueAtTime(n.f2, end);
            src = o;
        }
        src.connect(g);
        src.start(start);
        src.stop(end + 0.02);
    }
}
export function installTapSound() {
    document.addEventListener('click', (e) => {
        const b = e.target?.closest?.('button.primary, button.accent');
        if (b && !b.closest('.curtain'))
            cue('tap');
    }, true);
}
