export function normGuess(s) {
    return s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]+/gu, '');
}
const UNSAFE = /[\p{Cc}\p{Cf}]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/gu;
export function cleanText(v, max) {
    if (typeof v !== 'string' || v.length > max * 8)
        return null;
    const t = v.replace(UNSAFE, '').trim().replace(/\s+/g, ' ');
    return t.length >= 1 && JSON.stringify(t).length - 2 <= max ? t : null;
}
export const isInt = (v, lo, hi) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
export function topIds(scores, ids) {
    if (ids.length === 0)
        return [];
    const max = Math.max(...ids.map((id) => scores[id] ?? 0));
    return ids.filter((id) => (scores[id] ?? 0) === max);
}
