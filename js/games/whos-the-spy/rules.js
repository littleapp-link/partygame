import { pointsFor } from "../../engine/types.js";
import { bump, mk, pack, soleTop } from "../shared/awards.js";
export const MAX_ROUNDS = 10;
const norm = (s) => s.trim().toLowerCase().replace(/\s+/g, ' ');
function assertSettings(s, n) {
    if (!Number.isInteger(s.spies) || s.spies < 1)
        throw new Error('At least one spy');
    const civilians = n - s.spies - (s.blank ? 1 : 0);
    if (civilians <= s.spies + (s.blank ? 1 : 0))
        throw new Error('Civilians must be a strict majority');
    if (s.pairs.length === 0)
        throw new Error('No word pairs');
    for (const p of s.pairs) {
        if (!norm(p.a) || !norm(p.b) || norm(p.a) === norm(p.b))
            throw new Error('Word pair needs two different non-empty words');
    }
}
function init(settings, players, ctx) {
    if (players.length < 3 || players.length > 12)
        throw new Error('3 to 12 players');
    assertSettings(settings, players.length);
    const pair = settings.pairs[ctx.rng.int(settings.pairs.length)];
    const swap = ctx.rng.next() < 0.5;
    const civilianWord = swap ? pair.b : pair.a;
    const spyWord = swap ? pair.a : pair.b;
    const roles = [
        ...Array(settings.spies).fill('spy'),
        ...(settings.blank ? ['blank'] : []),
    ];
    while (roles.length < players.length)
        roles.push('civilian');
    const shuffled = ctx.rng.shuffle(roles);
    const seats = players.map((p, i) => {
        const role = shuffled[i];
        return {
            id: p.id,
            name: p.name,
            role,
            word: role === 'civilian' ? civilianWord : role === 'spy' ? spyWord : null,
            alive: true,
        };
    });
    return {
        settings,
        phase: 'reveal',
        round: 0,
        seats,
        civilianWord,
        spyWord,
        acked: [],
        order: [],
        speakerIdx: 0,
        votes: {},
        candidates: null,
        tally: {},
        lastOut: null,
        lastVotes: null,
        winner: null,
        endReason: null,
    };
}
const alive = (s) => s.seats.filter((x) => x.alive);
function startRound(s) {
    const order = alive(s).map((x) => x.id);
    return {
        ...s,
        phase: 'describe',
        round: s.round + 1,
        order,
        speakerIdx: 0,
        votes: {},
        candidates: null,
        tally: {},
        lastOut: null,
        lastVotes: null,
    };
}
function checkWinner(s) {
    const live = alive(s);
    const bad = live.filter((x) => x.role !== 'civilian').length;
    const good = live.length - bad;
    if (bad === 0)
        return 'civilians';
    if (good <= bad)
        return 'spies';
    return null;
}
function resolveVote(state) {
    let s = { ...state, reveals: (state.reveals ?? 0) + 1 };
    const tally = {};
    for (const target of Object.values(s.votes))
        tally[target] = (tally[target] ?? 0) + 1;
    const max = Math.max(...Object.values(tally));
    const top = Object.keys(tally).filter((id) => tally[id] === max);
    const lastVotes = Object.entries(s.votes).map(([from, to]) => ({ from, to }));
    let against = s.stats?.against ?? {};
    let right = s.stats?.right ?? {};
    for (const { from, to } of lastVotes) {
        against = bump(against, to);
        const voter = s.seats.find((x) => x.id === from);
        const target = s.seats.find((x) => x.id === to);
        if (voter?.role === 'civilian' && target && target.role !== 'civilian')
            right = bump(right, from);
    }
    s = { ...s, lastVotes, stats: { against, right } };
    if (top.length > 1) {
        if (s.candidates === null) {
            return { ...s, votes: {}, candidates: top, tally };
        }
        return { ...s, phase: 'elimination', votes: {}, candidates: null, tally, lastOut: null };
    }
    const outId = top[0];
    const out = s.seats.find((x) => x.id === outId);
    const seats = s.seats.map((x) => (x.id === outId ? { ...x, alive: false } : x));
    const next = {
        ...s,
        seats,
        votes: {},
        candidates: null,
        tally,
        lastOut: { id: outId, role: out.role },
    };
    return { ...next, phase: out.role === 'blank' ? 'blankGuess' : 'elimination' };
}
function reduce(s, env) {
    const { from, action } = env;
    const seat = s.seats.find((x) => x.id === from);
    if (!seat)
        return s;
    const isHost = env.asHost === true;
    switch (action.type) {
        case 'ack': {
            if (s.phase !== 'reveal' || !seat.alive || s.acked.includes(from))
                return s;
            const acked = [...s.acked, from];
            const all = acked.length === s.seats.filter((x) => !x.gone).length;
            return all ? startRound({ ...s, acked }) : { ...s, acked };
        }
        case 'next': {
            if (s.phase !== 'describe' || s.order[s.speakerIdx] !== from)
                return s;
            const speakerIdx = s.speakerIdx + 1;
            return speakerIdx >= s.order.length ? { ...s, speakerIdx, phase: 'vote' } : { ...s, speakerIdx };
        }
        case 'vote': {
            if (s.phase !== 'vote' || !seat.alive)
                return s;
            const target = s.seats.find((x) => x.id === action.target);
            if (!target || !target.alive || target.id === from)
                return s;
            if (s.candidates !== null && !s.candidates.includes(target.id))
                return s;
            const votes = { ...s.votes, [from]: target.id };
            return Object.keys(votes).length === alive(s).length ? resolveVote({ ...s, votes }) : { ...s, votes };
        }
        case 'guess': {
            if (s.phase !== 'blankGuess' || s.lastOut?.id !== from || typeof action.word !== 'string' || action.word.length > 100)
                return s;
            if (norm(action.word) === norm(s.civilianWord))
                return { ...s, phase: 'gameOver', winner: 'blank', endReason: 'blank' };
            return { ...s, phase: 'elimination' };
        }
        case 'continue': {
            if (s.phase !== 'elimination' || !isHost)
                return s;
            const byRoles = checkWinner(s);
            if (byRoles)
                return { ...s, phase: 'gameOver', winner: byRoles, endReason: byRoles };
            if (s.round >= MAX_ROUNDS)
                return { ...s, phase: 'gameOver', winner: 'spies', endReason: 'limit' };
            return startRound(s);
        }
        case 'skip': {
            if (!isHost)
                return s;
            if (s.phase === 'describe') {
                const speakerIdx = s.speakerIdx + 1;
                return speakerIdx >= s.order.length ? { ...s, speakerIdx, phase: 'vote' } : { ...s, speakerIdx };
            }
            if (s.phase === 'blankGuess')
                return { ...s, phase: 'elimination' };
            return s;
        }
        case 'drop': {
            if (!isHost || s.phase === 'gameOver')
                return s;
            const out = s.seats.find((x) => x.id === action.player);
            if (!out || out.gone)
                return s;
            const seats = s.seats.map((x) => (x.id === out.id ? { ...x, alive: false, gone: true } : x));
            let n = { ...s, seats, acked: s.acked.filter((id) => id !== out.id) };
            if (n.phase === 'reveal') {
                if (n.acked.length === seats.filter((x) => !x.gone).length)
                    n = startRound(n);
            }
            else if (n.phase === 'describe') {
                const at = n.order.indexOf(out.id);
                const order = n.order.filter((id) => id !== out.id);
                const speakerIdx = at >= 0 && at < n.speakerIdx ? n.speakerIdx - 1 : n.speakerIdx;
                n = { ...n, order, speakerIdx };
                if (speakerIdx >= order.length)
                    n = { ...n, phase: 'vote' };
            }
            else if (n.phase === 'vote') {
                const votes = Object.fromEntries(Object.entries(n.votes).filter(([f, t]) => f !== out.id && t !== out.id));
                const cand = n.candidates ? n.candidates.filter((id) => id !== out.id) : null;
                n = { ...n, votes, candidates: cand };
                if (cand && cand.length === 1) {
                    const lone = n.seats.find((x) => x.id === cand[0]);
                    const seats2 = n.seats.map((x) => (x.id === lone.id ? { ...x, alive: false } : x));
                    n = { ...n, seats: seats2, votes: {}, candidates: null, lastOut: { id: lone.id, role: lone.role }, lastVotes: [], reveals: (n.reveals ?? 0) + 1,
                        phase: lone.role === 'blank' ? 'blankGuess' : 'elimination' };
                }
            }
            else if (n.phase === 'blankGuess' && n.lastOut?.id === out.id) {
                n = { ...n, phase: 'elimination' };
            }
            const w = checkWinner(n);
            if (w)
                return { ...n, phase: 'gameOver', winner: w, endReason: 'left' };
            if (n.phase === 'vote' && Object.keys(n.votes).length > 0 && Object.keys(n.votes).length === alive(n).length)
                return resolveVote(n);
            return n;
        }
        case 'closeVote': {
            if (s.phase !== 'vote' || !isHost)
                return s;
            if (Object.keys(s.votes).length === 0) {
                return { ...s, phase: 'elimination', votes: {}, candidates: null, tally: {}, lastOut: null, lastVotes: [], reveals: (s.reveals ?? 0) + 1 };
            }
            return resolveVote(s);
        }
        default:
            return s;
    }
}
function viewFor(s, playerId) {
    const me = s.seats.find((x) => x.id === playerId);
    if (!me)
        throw new Error('Unknown player');
    const over = s.phase === 'gameOver';
    const done = (id) => s.phase === 'reveal' ? s.acked.includes(id) : s.phase === 'vote' ? id in s.votes : false;
    return {
        phase: s.phase,
        round: s.round,
        me: { id: me.id, word: me.word, alive: me.alive, myVote: s.votes[playerId] ?? null },
        players: s.seats.map((x) => ({ id: x.id, name: x.name, alive: x.alive, done: done(x.id), ...(x.gone ? { gone: true } : {}) })),
        speakerId: s.phase === 'describe' ? (s.order[s.speakerIdx] ?? null) : null,
        candidates: s.candidates,
        tally: s.tally,
        lastOut: s.lastOut,
        winner: over ? s.winner : null,
        reveal: over ? s.seats.map((x) => ({ id: x.id, role: x.role, word: x.word })) : null,
        civilianWord: over ? s.civilianWord : null,
        spyWord: over ? s.spyWord : null,
        lastVotes: s.phase === 'vote' && s.candidates === null ? null : s.lastVotes,
        endReason: over ? s.endReason : null,
        revealSeq: s.reveals ?? 0,
        awards: over ? awards(s) : null,
    };
}
export function awards(s) {
    if (s.phase !== 'gameOver' || !s.stats)
        return [];
    const ids = (pred) => s.seats.filter((x) => pred(x.role)).map((x) => x.id);
    const odd = ids((r) => r !== 'civilian');
    const civ = ids((r) => r === 'civilian');
    return pack([
        s.winner === 'civilians' || s.winner === null ? null : mk('spy.bluffer', soleTop(s.stats.against, odd, { lowest: true })),
        mk('spy.detective', soleTop(s.stats.right, civ)),
        mk('spy.suspect', soleTop(s.stats.against, civ, { min: 2 })),
    ]);
}
function outcome(s) {
    if (s.phase !== 'gameOver' || s.winner === null)
        return null;
    const won = s.seats.filter((x) => s.winner === 'civilians' ? x.role === 'civilian' : s.winner === 'blank' ? x.role === 'blank' : x.role !== 'civilian');
    const ids = won.map((x) => x.id);
    return { winners: ids, points: pointsFor(ids, s.winner === 'civilians' ? 1 : 3) };
}
export const whosTheSpy = {
    id: 'whos-the-spy',
    minPlayers: 3,
    maxPlayers: 12,
    meta: {
        titleKey: 'game.spy.title',
        descriptionKey: 'game.spy.description',
        modes: { local: true, online: true },
    },
    init,
    reduce,
    viewFor,
    outcome,
};
