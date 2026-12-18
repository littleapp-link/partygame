import { en } from "./en.js";
export const LANGS = ['en', 'zh-Hant'];
export const dictionaries = { en, 'zh-Hant': en };
const loading = new Map();
export function loadLang(lang) {
    if (lang === 'en')
        return Promise.resolve();
    let p = loading.get(lang);
    if (!p) {
        p = import("./zh-Hant.js").then((m) => { dictionaries['zh-Hant'] = m.zhHant; });
        p.catch(() => loading.delete(lang));
        loading.set(lang, p);
    }
    return p;
}
export const langLoaded = (lang) => lang === 'en' || dictionaries[lang] !== en;
export function t(lang, key, params = {}) {
    const text = dictionaries[lang][key] ?? en[key];
    return text.replace(/\{(\w+)\}/g, (m, name) => (name in params ? String(params[name]) : m));
}
export const hasKey = (key) => Object.prototype.hasOwnProperty.call(dictionaries.en, key);
