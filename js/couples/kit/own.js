const LIST_NAME = /^[a-z][a-z-]{0,29}$/;
export const OWN_MAX_LINES = 100;
export const OWN_MAX_LISTS = 16;
export const ownMax = (_list) => 80;
export const DICE_ACTION = { max: 40, min: 6 };
export const DICE_SPOT = { max: 40, min: 6, tag: '-spot' };
export const CHALLENGES = { min: 3 };
const LEGACY = {
    forfeit: 'do', 'forfeit-draw': 'do', dare: 'do', challenge: 'do', 'dice-action': 'do',
    truth: 'questions', 'two-truths': 'questions', 'story-swap': 'questions', 'match-made': 'ideas', 'dice-area': 'do',
};
const len = (t) => [...t].length;
export function parseLines(text, list) {
    const lines = text.split(/\r\n|\r|\n/).map((l) => [...l.trim()].slice(0, ownMax(list)).join('').trim()).filter(Boolean);
    return [...new Set(lines)].slice(0, OWN_MAX_LINES);
}
export function parseOwn(x) {
    if (!x || typeof x !== 'object')
        return undefined;
    const joined = {};
    for (const key of Object.keys(x).slice(0, 40)) {
        const list = LEGACY[key] ?? key;
        const v = x[key];
        if (!LIST_NAME.test(list) || !Array.isArray(v))
            continue;
        (joined[list] ??= []).push(...v.filter((l) => typeof l === 'string'));
    }
    const out = {};
    for (const list of Object.keys(joined).slice(0, OWN_MAX_LISTS)) {
        const lines = parseLines((joined[list] ?? []).join('\n'), list);
        if (lines.length)
            out[list] = lines;
    }
    return Object.keys(out).length ? out : undefined;
}
export function ownFaces(own, list, opt = {}) {
    const lines = (own?.[list] ?? []).filter((t) => !opt.max || len(t) <= opt.max);
    return lines.length < (opt.min ?? 1) ? [] : lines.map((t, i) => ({ id: `own-${list}${opt.tag ?? ''}-${i}-${t}`, en: t, zhHant: t }));
}
