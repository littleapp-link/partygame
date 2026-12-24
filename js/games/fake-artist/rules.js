import { FAKE_ARTIST_POINTS_PER_STROKE, isValidStroke, MAX_POINTS_FAKE_ARTIST, pointCount, resampleStroke, thinStrokes, thinStrokesToPoints, totalPoints, } from "../shared/strokes.js";
import { cleanText, isInt, normGuess, topIds } from "../shared/text.js";
import { mk, pack, soleTop } from "../shared/awards.js";
export const MAX_WORD_CHARS = 40;
export const HISTORY_POINTS = 3000;
export const HISTORY_CHARS = 6000;
export const MIN_PRESENT = 3;
function validate(s, n) {
    if (n < 4 || n > 10)
        throw new Error('4 to 10 players');
    if (!isInt(s.rounds, 1, 10))
        throw new Error('rounds 1..10');
    if (!isInt(s.strokesEach, 1, 3))
        throw new Error('strokesEach 1..3');
    if (s.voteStyle !== 'secret' && s.voteStyle !== 'point')
        throw new Error('voteStyle secret|point');
    if (typeof s.showCategory !== 'boolean')
        throw new Error('showCategory boolean');
    if (!Array.isArray(s.words))
        throw new Error('words must be a list');
    const out = [];
    const seen = new Set();
    for (const w of s.words) {
        const word = cleanText(w?.word, MAX_WORD_CHARS);
        const category = cleanText(w?.category, 60);
        if (word === null || category === null || normGuess(word) === '')
            throw new Error('Each word needs 1..40 chars and a category');
        if (seen.has(normGuess(word)))
            continue;
        seen.add(normGuess(word));
        out.push({ word, category });
    }
    if (out.length < s.rounds)
        throw new Error('Not enough words for the rounds');
    return out;
}
const present = (s) => s.seats.map((x) => x.id).filter((id) => !s.gone.includes(id));
const totalTurns = (s) => s.order.length * s.strokesEach;
const drawerOf = (s) => (s.phase === 'draw' ? (s.order[s.turn % s.order.length] ?? null) : null);
function init(settings, players, ctx) {
    const words = validate(settings, players.length);
    const s = {
        rounds: settings.rounds,
        strokesEach: settings.strokesEach,
        voteStyle: settings.voteStyle,
        showCategory: settings.showCategory,
        phase: 'reveal',
        seats: players.map((p) => ({ id: p.id, name: p.name })),
        gone: [],
        round: 0,
        deck: ctx.rng.shuffle(words).slice(0, settings.rounds),
        bag: [],
        startSeat: ctx.rng.int(players.length),
        word: '',
        category: '',
        fakeId: '',
        acked: [],
        order: [],
        turn: 0,
        strokes: [],
        votes: {},
        accused: null,
        guess: null,
        exact: false,
        accepted: null,
        history: [],
        endReason: null,
    };
    return deal(s, ctx);
}
function deal(s, ctx) {
    const live = present(s);
    if (live.length < MIN_PRESENT)
        return { ...s, phase: 'gameOver', endReason: 'noPlayers' };
    let bag = s.bag.filter((id) => live.includes(id));
    if (bag.length === 0)
        bag = ctx.rng.shuffle(live);
    const fakeId = bag[0];
    const card = s.deck[0];
    const round = s.round + 1;
    const n = s.seats.length;
    const start = (s.startSeat + round - 1) % n;
    const order = Array.from({ length: n }, (_, i) => s.seats[(start + i) % n].id);
    return {
        ...s,
        phase: 'reveal',
        round,
        deck: s.deck.slice(1),
        bag: bag.slice(1),
        word: card.word,
        category: card.category,
        fakeId,
        acked: [],
        order,
        turn: 0,
        strokes: [],
        votes: {},
        accused: null,
        guess: null,
        exact: false,
        accepted: null,
    };
}
function settle(s) {
    let st = s;
    if (st.phase === 'reveal') {
        if (present(st).every((id) => st.acked.includes(id)))
            st = { ...st, phase: 'draw', turn: 0 };
    }
    if (st.phase === 'draw') {
        let turn = st.turn;
        while (turn < totalTurns(st) && st.gone.includes(st.order[turn % st.order.length]))
            turn++;
        st = turn >= totalTurns(st) ? { ...st, turn, phase: 'vote' } : { ...st, turn };
    }
    if (st.phase === 'vote' && st.voteStyle === 'secret') {
        const live = present(st);
        if (live.length > 0 && live.every((id) => id in st.votes))
            st = resolveVotes(st, null);
    }
    if (st.phase === 'steal' && st.gone.includes(st.fakeId))
        st = toRoundEnd({ ...st, guess: null, exact: false });
    return st;
}
function tallyOf(votes) {
    const tally = {};
    for (const t of Object.values(votes))
        tally[t] = (tally[t] ?? 0) + 1;
    return tally;
}
function resolveVotes(s, accusedByHost) {
    let accused = accusedByHost;
    if (accused === null) {
        const tally = tallyOf(s.votes);
        const top = topIds(tally, Object.keys(tally));
        accused = top.length === 1 ? top[0] : null;
    }
    const next = { ...s, accused, reveals: (s.reveals ?? 0) + 1 };
    if (accused === s.fakeId)
        return settle({ ...next, phase: 'steal' });
    return toRoundEnd(next);
}
function roundScores(s) {
    const out = {};
    const caught = s.accused === s.fakeId;
    if (!caught)
        out[s.fakeId] = 2;
    else if (s.exact || s.accepted === true)
        out[s.fakeId] = 1;
    else
        for (const x of s.seats)
            if (x.id !== s.fakeId)
                out[x.id] = 1;
    return out;
}
function record(s) {
    return {
        round: s.round,
        word: s.word,
        category: s.category,
        fakeId: s.fakeId,
        votes: s.votes,
        accused: s.accused,
        caught: s.accused === s.fakeId,
        guess: s.guess,
        exact: s.exact,
        accepted: s.accepted,
        roundScores: roundScores(s),
        strokes: thinStrokes(thinStrokesToPoints(s.strokes, Math.floor(HISTORY_POINTS / s.rounds)), Math.floor(HISTORY_CHARS / s.rounds)),
    };
}
function toRoundEnd(s) {
    const next = { ...s, phase: 'roundEnd' };
    return { ...next, history: [...s.history, record(next)] };
}
function reduce(s, env, ctx) {
    const { from } = env;
    const action = env.action;
    if (!action || typeof action !== 'object' || !s.seats.some((x) => x.id === from))
        return s;
    const isHost = env.asHost === true;
    const isSeat = (id) => typeof id === 'string' && s.seats.some((x) => x.id === id);
    switch (action.type) {
        case 'ack':
            if (s.phase !== 'reveal' || s.acked.includes(from))
                return s;
            return settle({ ...s, acked: [...s.acked, from] });
        case 'stroke': {
            if (s.phase !== 'draw' || drawerOf(s) !== from || action.turn !== s.turn)
                return s;
            const st = action.s;
            if (!isValidStroke(st))
                return s;
            const color = s.seats.findIndex((x) => x.id === from) + 1;
            const stroke = resampleStroke({ c: color, w: st.w, p: st.p }, FAKE_ARTIST_POINTS_PER_STROKE);
            if (totalPoints(s.strokes) + pointCount(stroke) > MAX_POINTS_FAKE_ARTIST)
                return s;
            const strokes = [...s.strokes, stroke];
            const turn = s.turn + 1;
            return settle(turn >= totalTurns(s) ? { ...s, strokes, turn, phase: 'vote' } : { ...s, strokes, turn });
        }
        case 'skip': {
            if (!isHost)
                return s;
            if (s.phase === 'draw') {
                const turn = s.turn + 1;
                return settle(turn >= totalTurns(s) ? { ...s, turn, phase: 'vote' } : { ...s, turn });
            }
            if (s.phase === 'steal')
                return toRoundEnd({ ...s, guess: null, exact: false });
            return s;
        }
        case 'vote': {
            if (s.phase !== 'vote' || s.voteStyle !== 'secret' || s.gone.includes(from))
                return s;
            if (!isSeat(action.target) || action.target === from)
                return s;
            return settle({ ...s, votes: { ...s.votes, [from]: action.target } });
        }
        case 'closeVote':
            if (s.phase !== 'vote' || !isHost || s.voteStyle !== 'secret')
                return s;
            return resolveVotes(s, null);
        case 'accuse':
            if (s.phase !== 'vote' || !isHost || s.voteStyle !== 'point' || !isSeat(action.target))
                return s;
            return resolveVotes(s, action.target);
        case 'steal': {
            if (s.phase !== 'steal' || from !== s.fakeId)
                return s;
            const guess = cleanText(action.guess, MAX_WORD_CHARS);
            if (guess === null)
                return s;
            return toRoundEnd({ ...s, guess, exact: normGuess(guess) === normGuess(s.word) });
        }
        case 'judge': {
            if (s.phase !== 'roundEnd' || !isHost || typeof action.accept !== 'boolean')
                return s;
            if (s.guess === null || s.exact || s.accepted !== null)
                return s;
            const next = { ...s, accepted: action.accept };
            return { ...next, history: [...s.history.slice(0, -1), record(next)] };
        }
        case 'continue':
            if (s.phase !== 'roundEnd' || !isHost)
                return s;
            if (s.round >= s.rounds)
                return { ...s, phase: 'gameOver', endReason: 'rounds' };
            return settle(deal(s, ctx));
        case 'end':
            if (s.phase === 'gameOver' || !isHost)
                return s;
            return { ...s, phase: 'gameOver', endReason: 'ended' };
        case 'drop': {
            if (!isHost || s.phase === 'gameOver' || !isSeat(action.player) || s.gone.includes(action.player))
                return s;
            const { [action.player]: _dropped, ...votes } = s.votes;
            return settle({ ...s, gone: [...s.gone, action.player], votes: s.phase === 'vote' ? votes : s.votes });
        }
        case 'rejoin':
            if (!isHost || typeof action.player !== 'string' || !s.gone.includes(action.player))
                return s;
            return { ...s, gone: s.gone.filter((id) => id !== action.player) };
        default:
            return s;
    }
}
export function totals(s) {
    const out = {};
    for (const x of s.seats)
        out[x.id] = 0;
    for (const r of s.history)
        for (const [id, v] of Object.entries(r.roundScores))
            out[id] = (out[id] ?? 0) + v;
    return out;
}
function viewFor(s, playerId) {
    if (!s.seats.some((x) => x.id === playerId))
        throw new Error('Unknown player');
    const over = s.phase === 'gameOver';
    const open = s.phase === 'roundEnd';
    const isFake = playerId === s.fakeId;
    const resolved = s.phase === 'steal' || open;
    const scores = totals(s);
    const last = s.history[s.history.length - 1];
    return {
        phase: s.phase,
        round: s.round,
        rounds: s.rounds,
        strokesEach: s.strokesEach,
        voteStyle: s.voteStyle,
        showCategory: s.showCategory,
        players: s.seats.map((x, i) => ({
            id: x.id,
            name: x.name,
            color: i + 1,
            gone: s.gone.includes(x.id),
            acked: s.acked.includes(x.id),
            voted: s.phase === 'vote' && x.id in s.votes,
        })),
        order: s.order,
        drawerId: drawerOf(s),
        turn: s.turn,
        totalTurns: totalTurns(s),
        strokes: over ? [] : s.strokes,
        category: s.showCategory || open || over ? s.category : null,
        me: {
            id: playerId,
            role: isFake ? 'fake' : 'artist',
            word: open || over || !isFake ? s.word : null,
            category: open || over || !isFake || s.showCategory ? s.category : null,
            vote: s.phase === 'vote' ? (s.votes[playerId] ?? null) : null,
        },
        votes: resolved ? s.votes : null,
        tally: resolved ? tallyOf(s.votes) : null,
        accused: resolved ? s.accused : null,
        result: open && last
            ? { word: last.word, category: last.category, fakeId: last.fakeId, guess: last.guess, exact: last.exact, accepted: last.accepted, roundScores: last.roundScores }
            : null,
        scores,
        history: over ? s.history : null,
        awards: over ? awards(s) : null,
        winners: over ? topIds(scores, s.seats.map((x) => x.id)) : null,
        endReason: s.endReason,
        revealSeq: s.reveals ?? 0,
    };
}
export function awards(s) {
    if (s.phase !== 'gameOver')
        return [];
    const ids = s.seats.map((x) => x.id);
    const away = {};
    const eye = {};
    const thief = {};
    for (const r of s.history) {
        const stole = r.caught && (r.exact || r.accepted === true);
        if (!r.caught)
            away[r.fakeId] = (away[r.fakeId] ?? 0) + 1;
        if (stole)
            thief[r.fakeId] = (thief[r.fakeId] ?? 0) + 1;
        for (const [from, to] of Object.entries(r.votes))
            if (to === r.fakeId && from !== r.fakeId)
                eye[from] = (eye[from] ?? 0) + 1;
    }
    return pack([mk('fake.slippery', soleTop(away, ids)), mk('fake.eye', soleTop(eye, ids, { min: 2 })), mk('fake.thief', soleTop(thief, ids))]);
}
function outcome(s) {
    if (s.phase !== 'gameOver')
        return null;
    const points = {};
    const add = (id, n) => { points[id] = (points[id] ?? 0) + n; };
    for (const r of s.history) {
        const caught = r.caught && !(r.exact || r.accepted === true);
        if (caught) {
            for (const x of s.seats)
                if (x.id !== r.fakeId)
                    add(x.id, 1);
        }
        else
            add(r.fakeId, 3);
    }
    return { winners: topIds(totals(s), s.seats.map((x) => x.id)), points };
}
export const fakeArtist = {
    id: 'fake-artist',
    minPlayers: 4,
    maxPlayers: 10,
    meta: { titleKey: 'game.fakeArtist.title', descriptionKey: 'game.fakeArtist.description', modes: { local: true, online: true } },
    init,
    reduce,
    viewFor,
    outcome,
};
