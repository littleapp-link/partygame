export function uniqueNames(names, fallback) {
    const used = new Set();
    return names.map((raw, i) => {
        const base = raw.trim() || fallback(i);
        let name = base;
        for (let n = 2; used.has(name); n++)
            name = `${base} (${n})`;
        used.add(name);
        return name;
    });
}
const KEY_CREW = 'pg.crew';
export const CREW_MAX = 12;
export const CREW_NAME_MAX = 24;
export function cleanCrew(names) {
    return names.filter((n) => typeof n === 'string').map((n) => n.trim().slice(0, CREW_NAME_MAX)).filter(Boolean).slice(0, CREW_MAX);
}
export function parseCrew(raw) {
    try {
        const v = JSON.parse(raw ?? 'null');
        if (!v || !Array.isArray(v.names))
            return null;
        const names = cleanCrew(v.names);
        return names.length ? { names, at: typeof v.at === 'number' ? v.at : 0 } : null;
    }
    catch {
        return null;
    }
}
export function readCrew() {
    try {
        return parseCrew(localStorage.getItem(KEY_CREW));
    }
    catch {
        return null;
    }
}
export function saveCrew(names, now = Date.now()) {
    const clean = cleanCrew(names);
    try {
        if (clean.length)
            localStorage.setItem(KEY_CREW, JSON.stringify({ names: clean, at: now }));
    }
    catch { }
}
export function forgetCrew() {
    try {
        localStorage.removeItem(KEY_CREW);
    }
    catch { }
}
export function fitCrew(names, min, max) {
    if (names.length >= min && names.length <= max)
        return { fits: true, use: [...names] };
    return { fits: false, use: names.length > max ? names.slice(0, max) : null };
}
