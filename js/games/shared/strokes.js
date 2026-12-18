export const CANVAS_SIZE = 1024;
export const MAX_COORD = CANVAS_SIZE - 1;
export const CHARS_PER_POINT = 4;
export const MAX_POINTS_PER_STROKE = 200;
export const MAX_INTENT_CHARS = 1800;
export const MAX_COLOR = 11;
export const MAX_WIDTH = 3;
export const FAKE_ARTIST_POINTS_PER_STROKE = 120;
export const MAX_POINTS_FAKE_ARTIST = 3600;
export const MAX_POINTS_CLASSIC = 2000;
export const MAX_POINTS_WHISPER = 1000;
export const MAX_STROKES_CLASSIC = 250;
export const MAX_STROKES_WHISPER = 150;
export const VIEW_MAX_CHARS = 29000;
export const MIN_POINT_DISTANCE = 4;
export const RDP_EPSILON = 3;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const INDEX = {};
for (let i = 0; i < ALPHABET.length; i++)
    INDEX[ALPHABET[i]] = i;
const POINTS_RE = /^[A-Za-z0-9_-]*$/;
const clampCoord = (v) => (Number.isFinite(v) ? Math.min(MAX_COORD, Math.max(0, Math.round(v))) : 0);
function enc12(v) {
    return ALPHABET[(v >> 6) & 63] + ALPHABET[v & 63];
}
export function encodePoints(points) {
    let out = '';
    for (const pt of points)
        out += enc12(clampCoord(pt.x)) + enc12(clampCoord(pt.y));
    return out;
}
export function isValidPoints(p, maxPoints = MAX_POINTS_PER_STROKE) {
    if (typeof p !== 'string')
        return false;
    if (p.length < CHARS_PER_POINT || p.length % CHARS_PER_POINT !== 0)
        return false;
    if (p.length > maxPoints * CHARS_PER_POINT)
        return false;
    if (!POINTS_RE.test(p))
        return false;
    for (let i = 0; i < p.length; i += 2) {
        if (INDEX[p[i]] > MAX_COORD >> 6)
            return false;
    }
    return true;
}
export function decodePoints(p) {
    if (!isValidPoints(p, Number.MAX_SAFE_INTEGER))
        throw new Error('decodePoints: malformed point string');
    const out = [];
    const v = (i) => (INDEX[p[i]] << 6) | INDEX[p[i + 1]];
    for (let i = 0; i < p.length; i += CHARS_PER_POINT)
        out.push({ x: v(i), y: v(i + 2) });
    return out;
}
export const pointCount = (s) => s.p.length / CHARS_PER_POINT;
export const totalPoints = (strokes) => strokes.reduce((n, s) => n + pointCount(s), 0);
const isInt = (v, lo, hi) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
export function isValidStroke(s) {
    if (typeof s !== 'object' || s === null || Array.isArray(s))
        return false;
    const keys = Object.keys(s);
    if (keys.length !== 3)
        return false;
    const o = s;
    return isInt(o.c, 0, MAX_COLOR) && isInt(o.w, 0, MAX_WIDTH) && isValidPoints(o.p);
}
export function cleanStrokes(list, maxStrokes) {
    if (!Array.isArray(list) || list.length > maxStrokes)
        return null;
    const out = [];
    for (const s of list) {
        if (!isValidStroke(s))
            return null;
        out.push({ c: s.c, w: s.w, p: s.p });
    }
    return out;
}
export function dropClosePoints(points, minDist = MIN_POINT_DISTANCE) {
    if (points.length <= 2)
        return points.slice();
    const out = [points[0]];
    const d2 = minDist * minDist;
    for (let i = 1; i < points.length - 1; i++) {
        const a = out[out.length - 1];
        const b = points[i];
        if ((b.x - a.x) ** 2 + (b.y - a.y) ** 2 >= d2)
            out.push(b);
    }
    out.push(points[points.length - 1]);
    return out;
}
function segDist(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0)
        return Math.hypot(p.x - a.x, p.y - a.y);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
export function rdp(points, epsilon = RDP_EPSILON) {
    if (points.length <= 2)
        return points.slice();
    const keep = new Uint8Array(points.length);
    keep[0] = 1;
    keep[points.length - 1] = 1;
    const stack = [[0, points.length - 1]];
    while (stack.length) {
        const [lo, hi] = stack.pop();
        let best = -1;
        let bestD = 0;
        for (let i = lo + 1; i < hi; i++) {
            const d = segDist(points[i], points[lo], points[hi]);
            if (d > bestD) {
                bestD = d;
                best = i;
            }
        }
        if (best >= 0 && bestD > epsilon) {
            keep[best] = 1;
            stack.push([lo, best], [best, hi]);
        }
    }
    return points.filter((_, i) => keep[i] === 1);
}
export function simplifyPoints(points, minDist = MIN_POINT_DISTANCE, epsilon = RDP_EPSILON) {
    return rdp(dropClosePoints(points, minDist), epsilon);
}
export function resamplePoints(points, max) {
    const n = points.length;
    if (n <= max)
        return points.slice();
    if (max <= 1)
        return n ? [points[0]] : [];
    const out = [];
    for (let i = 0; i < max; i++)
        out.push(points[Math.round((i * (n - 1)) / (max - 1))]);
    return out;
}
export function splitPoints(points, max = MAX_POINTS_PER_STROKE) {
    if (points.length <= max)
        return [points.slice()];
    const out = [];
    const step = Math.max(1, max - 1);
    for (let i = 0; i < points.length - 1; i += step)
        out.push(points.slice(i, i + max));
    return out;
}
export function makeStrokes(points, c, w, mode) {
    if (points.length === 0)
        return [];
    const simple = simplifyPoints(points);
    const parts = mode === 'split' ? splitPoints(simple) : [resamplePoints(simple, MAX_POINTS_PER_STROKE)];
    return parts.map((pts) => ({ c, w, p: encodePoints(pts) }));
}
export const drawingChars = (strokes) => JSON.stringify(strokes).length;
function pointChunks(p) {
    const out = [];
    for (let i = 0; i < p.length; i += CHARS_PER_POINT)
        out.push(p.slice(i, i + CHARS_PER_POINT));
    return out;
}
function thinCore(strokes, budget, base, overhead, perPoint) {
    const n = strokes.map(pointCount);
    const mins = n.map((v) => Math.min(v, 2));
    const kept = strokes.map((_, i) => i);
    const fixed = () => kept.reduce((sum, i) => sum + overhead(strokes[i]) + mins[i] * perPoint, base);
    while (kept.length && fixed() > budget) {
        let drop = 0;
        for (let j = 1; j < kept.length; j++)
            if (n[kept[j]] <= n[kept[drop]])
                drop = j;
        kept.splice(drop, 1);
    }
    if (!kept.length)
        return [];
    const extraBudget = Math.max(0, Math.floor((budget - fixed()) / perPoint));
    const totalExtra = kept.reduce((sum, i) => sum + n[i] - mins[i], 0);
    const r = totalExtra === 0 ? 0 : Math.min(1, extraBudget / totalExtra);
    return kept.map((i) => {
        const s = strokes[i];
        const k = mins[i] + Math.floor((n[i] - mins[i]) * r);
        return k === n[i] ? s : { ...s, p: resamplePoints(pointChunks(s.p), k).join('') };
    });
}
export function thinStrokes(strokes, maxChars) {
    if (drawingChars(strokes) <= maxChars)
        return strokes.slice();
    return thinCore(strokes, maxChars, 2, (s) => JSON.stringify({ ...s, p: '' }).length + 1, CHARS_PER_POINT);
}
export function thinStrokesToPoints(strokes, maxPoints) {
    if (totalPoints(strokes) <= maxPoints)
        return strokes.slice();
    return thinCore(strokes, maxPoints, 0, () => 0, 1);
}
export function resampleStroke(s, max) {
    return pointCount(s) <= max ? s : { ...s, p: resamplePoints(pointChunks(s.p), max).join('') };
}
export const strokeChars = (s) => JSON.stringify(s).length;
export function batchStrokes(strokes, maxChars = MAX_INTENT_CHARS - 100) {
    const out = [];
    let cur = [];
    let size = 2;
    for (const s of strokes) {
        const n = strokeChars(s) + 1;
        if (cur.length && size + n > maxChars) {
            out.push(cur);
            cur = [];
            size = 2;
        }
        cur.push(s);
        size += n;
    }
    if (cur.length)
        out.push(cur);
    return out;
}
