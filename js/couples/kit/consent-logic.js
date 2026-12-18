import { TAGS } from "../content/cards.js";
import { parseOwn } from "./own.js";
export const isHeat = (h) => h === 1 || h === 2 || h === 3 || h === 4;
const isTagList = (t) => Array.isArray(t) && t.every((x) => TAGS.includes(x));
export function parseLimits(x) {
    const { heatCap, offLimits } = x;
    const own = parseOwn(x.own);
    if (!isHeat(heatCap) || !isTagList(offLimits))
        return null;
    return { heatCap, offLimits: TAGS.filter((t) => offLimits.includes(t)), ...(own ? { own } : {}) };
}
export function combineConsent(a, b) {
    if (a.inGame !== true || b.inGame !== true)
        return null;
    if (!isHeat(a.heat) || !isHeat(b.heat) || !isTagList(a.offLimits) || !isTagList(b.offLimits))
        return null;
    return parseLimits({ heatCap: Math.min(a.heat, b.heat), offLimits: [...a.offLimits, ...b.offLimits] });
}
export const MOOD_HEAT = { fun: 1, date: 2, night: 3, hot: 4 };
export function emptyPick(remembered = []) {
    const list = Array.isArray(remembered) ? remembered : [];
    return { mood: null, heat: null, offLimits: TAGS.filter((t) => list.includes(t)) };
}
export function applyMood(mood, current) {
    if (mood === 'custom')
        return { mood, heat: 1, offLimits: current.offLimits };
    return { mood, heat: mood === 'tuned' ? current.heat : MOOD_HEAT[mood], offLimits: current.offLimits };
}
