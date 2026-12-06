import { prefs } from "../../ui/prefs.js";
export function strings(dict) {
    return (key, params = {}) => dict[key][prefs.lang === 'en' ? 0 : 1].replace(/\{(\w+)\}/g, (m, n) => (n in params ? String(params[n]) : m));
}
export const L = (pair) => pair[prefs.lang === 'en' ? 0 : 1];
