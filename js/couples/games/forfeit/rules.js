import { CARDS } from "../../content/forfeit.js";
import { parseLimits } from "../../kit/consent-logic.js";
import { draw, faceFor, initLimits, isSeat, poolFor, twoSeats, coolOf } from "../../kit/rules-common.js";
function init(settings, players, _ctx) {
    return { players: twoSeats(players), limits: initLimits(settings), phase: 'pick', loser: null, cardId: null, deck: [], last: null };
}
function deal(s, ctx) {
    const r = draw(s.deck, poolFor(CARDS, s.limits, 'forfeit', 'do'), ctx.rng, s.last);
    return { ...s, phase: 'card', cardId: r.id, deck: r.bag, last: r.id };
}
function reduce(s, env, ctx) {
    const { from, action } = env;
    if (action.type === 'cool') {
        const l = isSeat(s.players, from) ? coolOf(s.limits) : null;
        return l ? reduce(s, { from, asHost: true, action: { type: 'setLimits', ...l } }, ctx) : s;
    }
    if (s.phase === 'ended' || !isSeat(s.players, from))
        return s;
    switch (action.type) {
        case 'end':
            return { ...s, phase: 'ended', loser: null, cardId: null };
        case 'setLimits': {
            const limits = env.asHost === true ? parseLimits(action) : null;
            if (!limits)
                return s;
            const next = { ...s, limits, deck: [] };
            const ids = poolFor(CARDS, limits, 'forfeit', 'do');
            if (s.phase === 'card' && !(s.cardId && ids.includes(s.cardId)))
                return deal(next, ctx);
            return { ...next, last: s.last && ids.includes(s.last) ? s.last : null };
        }
        case 'lost':
            return s.phase === 'pick' && isSeat(s.players, action.loser) ? deal({ ...s, loser: action.loser }, ctx) : s;
        case 'skip':
            return s.phase === 'card' ? deal(s, ctx) : s;
        case 'done':
            return s.phase === 'card' ? { ...s, phase: 'pick', loser: null, cardId: null } : s;
        default:
            return s;
    }
}
function viewFor(s, playerId) {
    if (!isSeat(s.players, playerId))
        throw new Error('Unknown player');
    return { phase: s.phase, players: s.players, loser: s.loser, card: s.cardId ? faceFor(CARDS, s.limits, 'do', s.cardId) : null };
}
export const forfeit = {
    id: 'forfeit',
    minPlayers: 2,
    maxPlayers: 2,
    meta: { titleKey: 'couples.forfeit.title', descriptionKey: 'couples.forfeit.description', modes: { local: true, online: false } },
    init,
    reduce,
    viewFor,
};
