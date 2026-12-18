import { bump, mk, pack, soleTop } from "../shared/awards.js";
export const DEFAULT_SETTINGS = { dice: 5, wild: true };
const alive = (s) => s.players.filter((p) => p.count > 0);
const total = (s) => alive(s).reduce((n, p) => n + p.count, 0);
function nextAlive(s, fromId) {
    const i = s.players.findIndex((p) => p.id === fromId);
    for (let k = 1; k <= s.players.length; k++) {
        const p = s.players[(i + k) % s.players.length];
        if (p.count > 0)
            return p.id;
    }
    return fromId;
}
function roll(s, ctx) {
    return s.players.map((p) => ({ ...p, dice: Array.from({ length: p.count }, () => ctx.rng.int(6) + 1) }));
}
function init(settings, players, ctx) {
    if (!Number.isInteger(settings.dice) || settings.dice < 3 || settings.dice > 6)
        throw new Error('dice 3..6');
    if (typeof settings.wild !== 'boolean')
        throw new Error('wild boolean');
    if (players.length < 2 || players.length > 8)
        throw new Error('2 to 8 players');
    const base = {
        settings,
        players: players.map((p) => ({ id: p.id, name: p.name, count: settings.dice, dice: [] })),
        phase: 'bidding',
        turn: players[0].id,
        bids: [],
        round: 1,
        result: null,
        winner: null,
        outOrder: [],
    };
    return { ...base, players: roll(base, ctx) };
}
export function isHigherBid(prev, next) {
    return !prev || next.qty > prev.qty || (next.qty === prev.qty && next.face > prev.face);
}
export function minLegalBid(prev, totalDice) {
    const next = !prev ? { qty: 1, face: 1 } : prev.face < 6 ? { qty: prev.qty, face: prev.face + 1 } : { qty: prev.qty + 1, face: 1 };
    return next.qty <= totalDice ? next : null;
}
const higher = (prev, qty, face) => isHigherBid(prev, { qty, face });
const starterAfter = (s, loser) => {
    const lost = s.players.find((p) => p.id === loser);
    return lost.count > 0 ? lost.id : nextAlive(s, lost.id);
};
const withOut = (s, id) => (s.outOrder.includes(id) ? s.outOrder : [...s.outOrder, id]);
function finishIfOver(s) {
    const a = alive(s);
    return a.length === 1 ? { ...s, phase: 'over', winner: a[0].id } : s;
}
function reduce(s, env, ctx) {
    const { from, action } = env;
    if (!action || typeof action !== 'object')
        return s;
    const me = s.players.find((p) => p.id === from);
    if (!me || s.phase === 'over')
        return s;
    switch (action.type) {
        case 'bid': {
            if (s.phase !== 'bidding' || from !== s.turn)
                return s;
            const { qty, face } = action;
            if (!Number.isInteger(qty) || !Number.isInteger(face) || face < 1 || face > 6 || qty < 1 || qty > total(s))
                return s;
            if (!higher(s.bids[s.bids.length - 1], qty, face))
                return s;
            return { ...s, bids: [...s.bids, { by: from, qty, face }], turn: nextAlive(s, from) };
        }
        case 'challenge': {
            const bid = s.bids[s.bids.length - 1];
            if (s.phase !== 'bidding' || from !== s.turn || !bid)
                return s;
            const counted = s.players.reduce((n, p) => n + p.dice.filter((d) => d === bid.face || (s.settings.wild && bid.face !== 1 && d === 1)).length, 0);
            const loser = counted >= bid.qty ? from : bid.by;
            const players = s.players.map((p) => (p.id === loser ? { ...p, count: Math.max(0, p.count - 1) } : p));
            const out = players.find((p) => p.id === loser).count === 0;
            const result = {
                bid, challenger: from, counted, loser,
                allDice: s.players.map((p) => ({ id: p.id, dice: p.dice.slice() })),
            };
            const wild = (d) => d === bid.face || (s.settings.wild && bid.face !== 1 && d === 1);
            const own = s.players.find((p) => p.id === bid.by).dice.filter(wild).length;
            const stats = {
                calls: loser === bid.by ? bump(s.stats?.calls, from) : (s.stats?.calls ?? {}),
                nerve: loser === from && own < bid.qty ? bump(s.stats?.nerve, bid.by) : (s.stats?.nerve ?? {}),
            };
            return finishIfOver({ ...s, stats, players, phase: 'reveal', result, outOrder: out ? withOut(s, loser) : s.outOrder, reveals: (s.reveals ?? 0) + 1 });
        }
        case 'next': {
            if (s.phase !== 'reveal' || me.count < 1 || !s.result)
                return s;
            const starter = starterAfter(s, s.result.loser);
            const t = { ...s, phase: 'bidding', bids: [], round: s.round + 1, turn: starter, result: null };
            return { ...t, players: roll(t, ctx) };
        }
        case 'drop': {
            if (env.asHost !== true || typeof action.player !== 'string')
                return s;
            const target = s.players.find((p) => p.id === action.player);
            if (!target || target.count < 1)
                return s;
            const players = s.players.map((p) => (p.id === target.id ? { ...p, count: 0, dice: [] } : p));
            let t = { ...s, players, outOrder: withOut(s, target.id) };
            if (alive(t).length === 1)
                return finishIfOver(t);
            if (s.phase === 'bidding' && s.turn === target.id)
                t = { ...t, turn: nextAlive(t, target.id) };
            return t;
        }
        default:
            return s;
    }
}
function viewFor(s, playerId) {
    const me = s.players.find((p) => p.id === playerId);
    if (!me)
        throw new Error('Unknown player');
    const open = s.phase !== 'bidding' && s.result !== null;
    const shown = new Map((s.result?.allDice ?? []).map((d) => [d.id, d.dice]));
    return {
        settings: s.settings,
        phase: s.phase,
        turn: s.turn,
        round: s.round,
        players: s.players.map((p) => ({
            id: p.id,
            name: p.name,
            count: p.count,
            dice: open ? (shown.get(p.id) ?? null) : null,
        })),
        totalDice: total(s),
        bids: s.bids,
        result: s.result ? { bid: s.result.bid, challenger: s.result.challenger, counted: s.result.counted, loser: s.result.loser } : null,
        winner: s.winner,
        outOrder: s.outOrder,
        starter: s.phase === 'reveal' && s.result ? starterAfter(s, s.result.loser) : null,
        me: { id: playerId, dice: me.dice },
        revealSeq: s.reveals ?? 0,
        awards: s.phase === 'over' ? awards(s) : null,
    };
}
export function awards(s) {
    if (s.phase !== 'over' || !s.stats)
        return [];
    const ids = s.players.map((p) => p.id);
    return pack([mk('liars.caller', soleTop(s.stats.calls, ids, { min: 2 })), mk('liars.bluffer', soleTop(s.stats.nerve, ids, { min: 2 }))]);
}
function outcome(s) {
    if (s.phase !== 'over' || s.winner === null)
        return null;
    return { winners: [s.winner], points: { [s.winner]: 1 } };
}
export const liarsDice = {
    id: 'liars-dice',
    minPlayers: 2,
    maxPlayers: 8,
    meta: { titleKey: 'game.liarsDice.title', descriptionKey: 'game.liarsDice.description', modes: { local: true, online: true } },
    init,
    reduce,
    viewFor,
    outcome,
};
