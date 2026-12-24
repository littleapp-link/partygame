const KEY = 'pg.ch.motion';
const TRIGGER = 50, REARM = 20, REARM_MS = 600, CAL_SPREAD = 5, NO_EVENTS_MS = 1000;
const api = () => globalThis.DeviceOrientationEvent;
export function motion() {
    try {
        return sessionStorage.getItem(KEY) ?? 'unknown';
    }
    catch {
        return 'unknown';
    }
}
export function setMotion(m) {
    try {
        sessionStorage.setItem(KEY, m);
    }
    catch { }
}
export const needsPermission = () => typeof api()?.requestPermission === 'function';
export const hasSensor = () => api() !== undefined;
export async function askMotion() {
    const a = api();
    if (!a)
        return false;
    if (typeof a.requestPermission !== 'function')
        return true;
    try {
        return (await a.requestPermission()) === 'granted';
    }
    catch {
        return false;
    }
}
export function pitchOf(beta, gamma, angle) {
    const r = Math.PI / 180;
    const b = beta * r, g = gamma * r, a = angle * r;
    const dx = Math.sin(g) * Math.cos(b), dy = -Math.sin(b), dz = -Math.cos(g) * Math.cos(b);
    const up = dx * Math.sin(a) + dy * Math.cos(a);
    return Math.atan2(dz, -up) / r;
}
const screenAngle = () => screen.orientation?.angle ?? (Number(window.orientation) || 0);
export function startTilt(onCorrect, onPass, onNone) {
    let neutral = null, armed = false, live = false, ready = true, last = 0, got = false;
    const samples = [];
    const handler = (e) => {
        const o = e;
        if (o.beta === null || o.gamma === null || o.beta === undefined)
            return;
        got = true;
        if (!armed)
            return;
        const p = pitchOf(o.beta, o.gamma ?? 0, screenAngle());
        if (neutral === null) {
            samples.push(p);
            if (samples.length > 3)
                samples.shift();
            if (samples.length === 3 && Math.max(...samples) - Math.min(...samples) <= CAL_SPREAD)
                neutral = (samples[0] + samples[1] + samples[2]) / 3;
            return;
        }
        const d = p - neutral;
        if (!ready) {
            if (Math.abs(d) <= REARM && Date.now() - last >= REARM_MS)
                ready = true;
            return;
        }
        if (Math.abs(d) < TRIGGER)
            return;
        ready = false;
        last = Date.now();
        (d > 0 ? onCorrect : onPass)();
    };
    window.addEventListener('deviceorientation', handler);
    live = true;
    const timer = setTimeout(() => { if (live && !got) {
        stop();
        onNone();
    } }, NO_EVENTS_MS);
    function stop() { live = false; clearTimeout(timer); window.removeEventListener('deviceorientation', handler); }
    return { arm: () => { armed = true; neutral = null; samples.length = 0; }, stop };
}
export function wakeLock() {
    const nav = navigator;
    let s = null, on = true;
    const get = () => {
        if (!on || !nav.wakeLock || document.visibilityState !== 'visible')
            return;
        nav.wakeLock.request('screen').then((x) => { if (on)
            s = x;
        else
            void x.release().catch(() => { }); }).catch(() => { });
    };
    const vis = () => { if (document.visibilityState === 'visible')
        get(); };
    document.addEventListener('visibilitychange', vis);
    get();
    return () => { on = false; document.removeEventListener('visibilitychange', vis); void s?.release().catch(() => { }); s = null; };
}
export const buzz = (p) => { try {
    navigator.vibrate?.(p);
}
catch { } };
