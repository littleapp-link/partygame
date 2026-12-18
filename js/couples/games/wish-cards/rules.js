import { filterCards } from "../../content/cards.js";
import { CARDS } from "../../content/wish-cards.js";
import { parseLimits } from "../../kit/consent-logic.js";
import { cleanText, face, initLimits, isSeat, partnerOf, poolIds, twoSeats } from "../../kit/rules-common.js";
export const CUSTOM_MAX = 80;
function init(settings, players, ctx) {
    const seats = twoSeats(players);
    if (![3, 5, 8].includes(settings.perPlayer))
        throw new Error('perPlayer 3|5|8');
    return {
        players: seats,
        limits: initLimits(settings),
        perPlayer: settings.perPlayer,
        phase: 'writing',
        sets: Object.fromEntries(seats.map((p) => [p.id, []])),
        ready: Object.fromEntries(seats.map((p) => [p.id, false])),
        turn: seats[ctx.rng.int(2)].id,
        drawn: [],
        chosen: null,
    };
}
function newId(s, rng) {
    const taken = new Set(Object.values(s.sets).flat().map((w) => w.wishId));
    let id;
    do
        id = `w${rng.int(1_000_000_000)}`;
    while (taken.has(id));
    return id;
}
const withSet = (s, id, set) => ({ ...s, sets: { ...s.sets, [id]: set } });
function passTurn(s) {
    return { ...s, phase: 'draw', drawn: [], chosen: null, turn: partnerOf(s.players, s.turn) };
}
function reduce(s, env, ctx) {
    const { from, action } = env;
    if (s.phase === 'ended' || !isSeat(s.players, from))
        return s;
    if (action.type === 'end') {
        return env.asHost === true
            ? { ...s, phase: 'ended', sets: Object.fromEntries(s.players.map((p) => [p.id, []])), drawn: [], chosen: null }
            : s;
    }
    if (action.type === 'setLimits') {
        const limits = env.asHost === true ? parseLimits(action) : null;
        if (!limits)
            return s;
        const pool = poolIds(CARDS, limits, 'wish');
        const sets = Object.fromEntries(s.players.map((p) => [
            p.id,
            s.sets[p.id].filter((w) => w.presetId !== null && pool.includes(w.presetId)).map((w) => ({ ...w, played: false })),
        ]));
        const ready = Object.fromEntries(s.players.map((p) => [p.id, false]));
        return { ...s, limits, sets, ready, phase: 'writing', drawn: [], chosen: null };
    }
    const set = s.sets[from];
    const canWrite = s.phase === 'writing' && !s.ready[from];
    const room = canWrite && set.length < s.perPlayer;
    const drawer = from === s.turn;
    const author = partnerOf(s.players, s.turn);
    switch (action.type) {
        case 'addPreset': {
            if (!room || !poolIds(CARDS, s.limits, 'wish').includes(action.id) || set.some((w) => w.presetId === action.id))
                return s;
            return withSet(s, from, [...set, { wishId: newId(s, ctx.rng), presetId: action.id, text: null, played: false }]);
        }
        case 'addCustom': {
            const text = cleanText(action.text, CUSTOM_MAX);
            if (!room || !text)
                return s;
            return withSet(s, from, [...set, { wishId: newId(s, ctx.rng), presetId: null, text, played: false }]);
        }
        case 'remove':
            return canWrite && set.some((w) => w.wishId === action.wishId)
                ? withSet(s, from, set.filter((w) => w.wishId !== action.wishId))
                : s;
        case 'ready': {
            if (!canWrite || set.length === 0)
                return s;
            const ready = { ...s.ready, [from]: true };
            return { ...s, ready, phase: s.players.every((p) => ready[p.id]) ? 'draw' : 'writing' };
        }
        case 'draw': {
            if (s.phase !== 'draw' || !drawer)
                return s;
            let wishes = s.sets[author];
            if (wishes.every((w) => w.played))
                wishes = wishes.map((w) => ({ ...w, played: false }));
            const drawn = ctx.rng.shuffle(wishes.filter((w) => !w.played).map((w) => w.wishId)).slice(0, 3);
            return { ...withSet(s, author, wishes), phase: 'choosing', drawn };
        }
        case 'choose':
            return s.phase === 'choosing' && drawer && s.drawn.includes(action.wishId)
                ? { ...s, phase: 'reveal', chosen: action.wishId, drawn: [] }
                : s;
        case 'none': {
            if (s.phase !== 'choosing' || !drawer)
                return s;
            const others = s.sets[author].filter((w) => !w.played && !s.drawn.includes(w.wishId)).map((w) => w.wishId);
            return others.length ? { ...s, drawn: ctx.rng.shuffle(others).slice(0, 3) } : passTurn(s);
        }
        case 'done':
        case 'skip': {
            if (s.phase !== 'reveal')
                return s;
            const wishes = s.sets[author].map((w) => (w.wishId === s.chosen ? { ...w, played: true } : w));
            return passTurn(withSet(s, author, wishes));
        }
        default:
            return s;
    }
}
function wishFace(w) {
    if (w.presetId === null)
        return { wishId: w.wishId, en: w.text, zhHant: w.text };
    const { en, zhHant } = face(CARDS, w.presetId);
    return { wishId: w.wishId, en, zhHant };
}
function viewFor(s, playerId) {
    if (!isSeat(s.players, playerId))
        throw new Error('Unknown player');
    const mine = s.sets[playerId];
    const theirs = s.sets[partnerOf(s.players, s.turn)];
    const find = (id) => wishFace(theirs.find((w) => w.wishId === id));
    const presets = filterCards(CARDS, s.limits.heatCap, s.limits.offLimits, 'wish');
    const menu = s.phase === 'writing' && !s.ready[playerId]
        ? [1, 2, 3, 4]
            .map((course) => ({
            course,
            items: presets
                .filter((c) => c.heat === course)
                .map((c) => ({ id: c.id, en: c.en, zhHant: c.zhHant, picked: mine.some((w) => w.presetId === c.id) })),
        }))
            .filter((g) => g.items.length > 0)
        : null;
    return {
        phase: s.phase,
        players: s.players,
        perPlayer: s.perPlayer,
        ready: s.ready,
        turn: s.turn,
        mine: mine.map(wishFace),
        menu,
        drawn: s.phase === 'choosing' && playerId === s.turn ? s.drawn.map(find) : null,
        chosen: s.phase === 'reveal' && s.chosen ? find(s.chosen) : null,
    };
}
export const wishCards = {
    id: 'wish-cards',
    minPlayers: 2,
    maxPlayers: 2,
    meta: { titleKey: 'couples.wishCards.title', descriptionKey: 'couples.wishCards.description', modes: { local: true, online: false } },
    init,
    reduce,
    viewFor,
};
