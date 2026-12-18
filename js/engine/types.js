export function pointsFor(ids, n) {
    return Object.fromEntries(ids.map((id) => [id, n]));
}
export function createRng(seed) {
    if (!Number.isFinite(seed))
        throw new RangeError('createRng: seed must be finite');
    let a = seed >>> 0;
    const next = () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const int = (maxExclusive) => {
        if (!Number.isInteger(maxExclusive) || maxExclusive <= 0)
            throw new RangeError('int: maxExclusive must be a positive integer');
        return Math.floor(next() * maxExclusive);
    };
    const shuffle = (items) => {
        const out = items.slice();
        for (let i = out.length - 1; i > 0; i--) {
            const j = int(i + 1);
            const tmp = out[i];
            out[i] = out[j];
            out[j] = tmp;
        }
        return out;
    };
    return { next, int, shuffle };
}
