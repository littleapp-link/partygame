import { t } from "../i18n/index.js";
export const PALETTES = ['jade', 'night', 'candy', 'arcade'];
export const THEMES = ['auto', 'light', 'dark'];
const KEY_LANG = 'pg.lang';
const KEY_THEME = 'pg.theme';
const KEY_PALETTE = 'pg.palette';
const read = (k) => {
    try {
        return localStorage.getItem(k);
    }
    catch {
        return null;
    }
};
const write = (k, v) => {
    try {
        localStorage.setItem(k, v);
    }
    catch { }
};
export function detectLang(nav) {
    return /^zh\b/i.test(nav ?? '') ? 'zh-Hant' : 'en';
}
export const parseTheme = (v) => (v === 'light' || v === 'dark' ? v : 'auto');
export const parsePalette = (v) => PALETTES.includes(v ?? '') ? v : 'jade';
const savedLang = read(KEY_LANG);
export const prefs = {
    lang: savedLang === 'en' || savedLang === 'zh-Hant' ? savedLang : detectLang(globalThis.navigator?.language),
    theme: parseTheme(read(KEY_THEME)),
    palette: parsePalette(read(KEY_PALETTE)),
};
export function applyPrefs() {
    const root = document.documentElement;
    root.lang = prefs.lang === 'zh-Hant' ? 'zh-Hant-HK' : 'en';
    if (prefs.theme === 'auto')
        root.removeAttribute('data-theme');
    else
        root.setAttribute('data-theme', prefs.theme);
    if (prefs.palette === 'jade')
        root.removeAttribute('data-palette');
    else
        root.setAttribute('data-palette', prefs.palette);
    document.querySelectorAll?.('meta[data-party]').forEach((m) => { m.content = m.dataset.party; delete m.dataset.party; });
    document.title = tr('app.title');
}
export function setLang(l) { prefs.lang = l; write(KEY_LANG, l); applyPrefs(); }
export function setTheme(th) { prefs.theme = th; write(KEY_THEME, th); applyPrefs(); }
export function setPalette(p) { prefs.palette = p; write(KEY_PALETTE, p); applyPrefs(); }
export const tr = (key, params = {}) => t(prefs.lang, key, params);
