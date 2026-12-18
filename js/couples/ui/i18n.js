import { prefs } from "../../ui/prefs.js";
const tight = (z) => z.replace(/(\})[ \u00a0]+(?=[\u3000-\u9fff\uff00-\uffef])/g, '$1').replace(/([\u3000-\u9fff\uff00-\uffef])[ \u00a0]+(?=\{)/g, '$1');
const CJK = /[\u3400-\u9fff]/;
const LATIN = /[A-Za-z]/;
const gap = (v, before, after) => (before && CJK.test(before) && LATIN.test(v.charAt(0)) ? '\u2009' : '') + v + (after && CJK.test(after) && LATIN.test(v.charAt(v.length - 1)) ? '\u2009' : '');
export function strings(dict) {
    return (key, params = {}) => {
        const zh = prefs.lang !== 'en';
        return (zh ? tight(dict[key][1]) : dict[key][0]).replace(/\{(\w+)\}/g, (m, n, at, whole) => (n in params ? (zh ? gap(String(params[n]), whole[at - 1], whole[at + m.length]) : String(params[n])) : m));
    };
}
export const L = (pair) => pair[prefs.lang === 'en' ? 0 : 1];
