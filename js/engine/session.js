export function newSession(players) {
    return { players: [...players], points: Object.fromEntries(players.map((n) => [n, 0])), rounds: 0, last: {} };
}
const sameCrew = (a, b) => {
    if (a.length !== b.length)
        return false;
    const x = [...a].sort();
    const y = [...b].sort();
    return x.every((n, i) => n === y[i]);
};
export function sessionFor(prev, players) {
    return prev && sameCrew(prev.players, players) ? prev : newSession(players);
}
export function addOutcome(s, outcome, seats) {
    const nameOf = new Map(seats.map((p) => [p.id, p.name]));
    const points = { ...s.points };
    const last = {};
    for (const [id, v] of Object.entries(outcome.points)) {
        const name = nameOf.get(id);
        if (name === undefined || !s.players.includes(name) || !Number.isInteger(v) || v <= 0)
            continue;
        points[name] = (points[name] ?? 0) + v;
        last[name] = (last[name] ?? 0) + v;
    }
    return { players: [...s.players], points, rounds: s.rounds + 1, last };
}
export function standings(s) {
    const rows = s.players
        .map((name, i) => ({ name, i, points: s.points[name] ?? 0, gained: s.last[name] ?? 0 }))
        .sort((a, b) => b.points - a.points || a.i - b.i);
    let rank = 0;
    return rows.map((r, k) => {
        if (k === 0 || r.points !== rows[k - 1].points)
            rank = k + 1;
        return { name: r.name, points: r.points, gained: r.gained, rank, leader: rank === 1 && r.points > 0 };
    });
}
export function leaders(s) {
    return standings(s).filter((r) => r.leader).map((r) => r.name);
}
