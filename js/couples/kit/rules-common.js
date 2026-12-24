import { filterCards } from "../content/cards.js";
import { parseLimits } from "./consent-logic.js";
import { ownFaces } from "./own.js";
export function twoSeats(players) {
    if (players.length !== 2)
        throw new Error('Exactly 2 players');
    return players.map((p) => ({ id: p.id, name: p.name }));
}
export function initLimits(settings) {
    const limits = parseLimits(settings);
    if (!limits)
        throw new Error('Invalid heatCap or offLimits');
    return limits;
}
export const isSeat = (players, id) => players.some((p) => p.id === id);
export const partnerOf = (players, id) => players.find((p) => p.id !== id).id;
export const poolIds = (cards, l, kind) => filterCards(cards, l.heatCap, l.offLimits, kind).map((c) => c.id);
export function face(cards, id) {
    const c = cards.find((x) => x.id === id);
    return { id: c.id, en: c.en, zhHant: c.zhHant };
}
export function draw(bag, pool, rng, avoid = null) {
    let next = bag.filter((id) => id !== avoid);
    if (next.length === 0) {
        const others = pool.filter((id) => id !== avoid);
        next = rng.shuffle(others.length ? others : pool);
    }
    return { id: next[0] ?? null, bag: next.slice(1) };
}
export function cleanText(x, max) {
    if (typeof x !== 'string')
        return null;
    const t = x.trim();
    return t.length > 0 && [...t].length <= max ? t : null;
}
export const poolFor = (cards, l, kind, list, opt) => {
    const own = ownFaces(l.own, list, opt);
    return own.length ? own.map((c) => c.id) : poolIds(cards, l, kind);
};
export const faceFor = (cards, l, list, id, opt) => ownFaces(l.own, list, opt).find((c) => c.id === id) ?? face(cards, id);
export function coolOf(l) {
    if (l.heatCap <= 1 && !l.own)
        return null;
    return { heatCap: Math.max(1, l.heatCap - 1), offLimits: l.offLimits };
}
