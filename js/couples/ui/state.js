export const ENABLED_KEY = 'pg.couples';
export const SESSION_KEY = 'pg.couples.resume';
export const NAMES_KEY = 'pg.couples.names';
export const REMEMBER_KEY = 'pg.couples.off';
const local = () => { try {
    return globalThis.localStorage ?? null;
}
catch {
    return null;
} };
const session = () => { try {
    return globalThis.sessionStorage ?? null;
}
catch {
    return null;
} };
export const readJson = (key, where = 'session') => {
    try {
        return JSON.parse((where === 'local' ? local() : session())?.getItem(key) ?? 'null');
    }
    catch {
        return null;
    }
};
export const writeJson = (key, value, where = 'session') => {
    try {
        const s = where === 'local' ? local() : session();
        if (value === null)
            s?.removeItem(key);
        else
            s?.setItem(key, JSON.stringify(value));
    }
    catch { }
};
export const enabled = () => { try {
    return local()?.getItem(ENABLED_KEY) === 'on';
}
catch {
    return false;
} };
export function setEnabled(on) {
    try {
        if (on)
            local()?.setItem(ENABLED_KEY, 'on');
        else
            local()?.removeItem(ENABLED_KEY);
    }
    catch { }
    if (!on) {
        clearSession();
        writeJson(REMEMBER_KEY, null, 'local');
    }
}
const HIDDEN_KEY = 'pg.couples.hidden';
export const isHidden = () => readJson(HIDDEN_KEY) === true;
export const setHidden = (on) => writeJson(HIDDEN_KEY, on ? true : null);
export function clearSession() { writeJson(SESSION_KEY, null); writeJson(NAMES_KEY, null); }
