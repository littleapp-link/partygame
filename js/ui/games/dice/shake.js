const api = () => globalThis.DeviceMotionEvent;
const KEY = 'pg.dc.shake';
const THRESHOLD = 22, GAP_MS = 1200;
export const canShake = () => api() !== undefined && globalThis.matchMedia?.('(pointer: coarse)').matches === true;
export const needsAsk = () => typeof api()?.requestPermission === 'function' && shakeState() !== 'on';
export function shakeState() {
    try {
        return sessionStorage.getItem(KEY) ?? 'unknown';
    }
    catch {
        return 'unknown';
    }
}
function setState(s) { try {
    sessionStorage.setItem(KEY, s);
}
catch { } }
export async function askShake() {
    const a = api();
    if (!a)
        return false;
    let ok = true;
    if (typeof a.requestPermission === 'function') {
        try {
            ok = (await a.requestPermission()) === 'granted';
        }
        catch {
            ok = false;
        }
    }
    setState(ok ? 'on' : 'off');
    return ok;
}
export function isShake(a, b) {
    return Math.abs((a[0] ?? 0) - (b[0] ?? 0)) + Math.abs((a[1] ?? 0) - (b[1] ?? 0)) + Math.abs((a[2] ?? 0) - (b[2] ?? 0)) > THRESHOLD;
}
export function listenShake(onShake, alive) {
    let last = null, at = 0;
    const handler = (e) => {
        if (!alive()) {
            stop();
            return;
        }
        const g = e.accelerationIncludingGravity;
        if (!g || g.x === null)
            return;
        const now = [g.x ?? 0, g.y ?? 0, g.z ?? 0];
        const t = performance.now();
        if (last && t - at > GAP_MS && document.visibilityState === 'visible' && !document.querySelector('.sheet, .curtain') && isShake(last, now)) {
            at = t;
            onShake();
        }
        last = now;
    };
    function stop() { window.removeEventListener('devicemotion', handler); }
    window.addEventListener('devicemotion', handler);
    return stop;
}
