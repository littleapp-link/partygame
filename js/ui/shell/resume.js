export const RESUME_KEY = 'pg.resume';
export function parseResume(raw) {
    if (!raw)
        return null;
    try {
        const r = JSON.parse(raw);
        if (r.v !== 1 || typeof r.gameId !== 'string' || !Array.isArray(r.names) || !r.names.every((n) => typeof n === 'string')
            || typeof r.startSeat !== 'number' || r.data === undefined || r.data === null || r.settings === undefined)
            return null;
        return r;
    }
    catch {
        return null;
    }
}
const store = () => { try {
    return globalThis.sessionStorage ?? null;
}
catch {
    return null;
} };
export function readResume() { return parseResume(store()?.getItem(RESUME_KEY) ?? null); }
export function writeResume(r) { try {
    store()?.setItem(RESUME_KEY, JSON.stringify(r));
}
catch { } }
export function clearResume() { try {
    store()?.removeItem(RESUME_KEY);
}
catch { } }
export function routeAction(routeId, rec, pending) {
    if (routeId === null)
        return 'home';
    if (rec?.gameId === routeId)
        return pending === routeId ? 'resume' : 'offer';
    return 'setup';
}
