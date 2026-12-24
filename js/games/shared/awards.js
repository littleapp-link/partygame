export const MAX_AWARDS = 3;
export function soleTop(values, ids, opts = {}) {
    if (ids.length === 0)
        return null;
    const val = (id) => values[id] ?? 0;
    const best = opts.lowest ? Math.min(...ids.map(val)) : Math.max(...ids.map(val));
    if (best < (opts.min ?? 1) && !opts.lowest)
        return null;
    const top = ids.filter((id) => val(id) === best);
    return top.length === 1 ? { id: top[0], n: best } : null;
}
export function pack(list) {
    const seen = new Set();
    const out = [];
    for (const a of list) {
        if (a === null || seen.has(a.id))
            continue;
        seen.add(a.id);
        out.push(a);
    }
    return out.slice(0, MAX_AWARDS);
}
export const mk = (kind, top) => (top ? { kind, id: top.id, n: top.n } : null);
export const bump = (counts, id) => ({ ...(counts ?? {}), [id]: (counts?.[id] ?? 0) + 1 });
