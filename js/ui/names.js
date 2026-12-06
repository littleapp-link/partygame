export function uniqueNames(names, fallback) {
    const used = new Set();
    return names.map((raw, i) => {
        const base = raw.trim() || fallback(i);
        let name = base;
        for (let n = 2; used.has(name); n++)
            name = `${base} (${n})`;
        used.add(name);
        return name;
    });
}
