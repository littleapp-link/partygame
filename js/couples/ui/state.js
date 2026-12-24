import { forget, remember } from "../kit/vault.js";
export const ENABLED_KEY = 'pg.couples';
export const SESSION_KEY = 'pg.couples.resume';
export const NAMES_KEY = 'pg.couples.names';
export const REMEMBER_KEY = 'pg.couples.off';
export const OWN_KEY = 'pg.couples.own';
export const OWN_CODE_KEY = 'pg.couples.owncode';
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
let open = false;
export const enabled = () => { try {
    return open || local()?.getItem(ENABLED_KEY) === 'on';
}
catch {
    return open;
} };
let redeemed = false;
export const unlock = () => { redeemed = true; };
export const isRedeemed = () => redeemed;
export const forgetCode = () => { redeemed = false; };
export function confirm() {
    redeemed = false;
    open = true;
    remember();
    try {
        local()?.setItem(ENABLED_KEY, 'on');
    }
    catch { }
}
export function lock() {
    redeemed = false;
    open = false;
    forget();
    writeJson(OWN_CODE_KEY, null, 'local');
    try {
        local()?.removeItem(ENABLED_KEY);
    }
    catch { }
    clearSession();
}
export function clearSession() { writeJson(SESSION_KEY, null); writeJson(NAMES_KEY, null); writeSetup(null); }
const SETUP_KEY = 'pg.couples.setup';
let setupHere = null;
export const readSetup = () => readJson(SETUP_KEY) ?? setupHere;
export function writeSetup(v) {
    setupHere = v;
    if (!v)
        picks.clear();
    writeJson(SETUP_KEY, v);
}
export const picks = new Map();
