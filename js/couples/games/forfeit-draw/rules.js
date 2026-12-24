import { CARDS } from "../../content/forfeit.js";
import { parseLimits } from "../../kit/consent-logic.js";
import { draw, faceFor, initLimits, isSeat, poolFor, twoSeats } from "../../kit/rules-common.js";
const pool = (l) => poolFor(CARDS, l, 'forfeit', 'do');
function init(settings, players, _ctx) {
    return { players: twoSeats(players), limits: initLimits(settings), phase: 'ready', drawer: null, cardId: null, deck: [], last: null };
}
function deal(s, ctx) {
    const r = draw(s.deck, pool(s.limits), ctx.rng, s.last);
    return { ...s, phase: 'card', cardId: r.id, deck: r.bag, last: r.id };
}
function withLimits(s, limits, ctx) {
    const next = { ...s, limits, deck: [] };
    const ids = pool(limits);
    if (s.phase === 'card' && !(s.cardId && ids.includes(s.cardId)))
        return deal(next, ctx);
    return { ...next, last: s.last && ids.includes(s.last) ? s.last : null };
}
function reduce(s, env, ctx) {
    const { from, action } = env;
    if (s.phase === 'ended' || !isSeat(s.players, from))
        return s;
    switch (action.type) {
        case 'end':
            return { ...s, phase: 'ended', drawer: null, cardId: null };
        case 'setLimits': {
            const limits = env.asHost === true ? parseLimits(action) : null;
            return limits ? withLimits(s, limits, ctx) : s;
        }
        case 'cool': {
            if (s.limits.heatCap <= 1 && !s.limits.own)
                return s;
            return withLimits(s, { heatCap: Math.max(1, s.limits.heatCap - 1), offLimits: s.limits.offLimits }, ctx);
        }
        case 'draw':
            return s.phase === 'ready' && isSeat(s.players, action.who) ? deal({ ...s, drawer: action.who }, ctx) : s;
        case 'skip':
            return s.phase === 'card' ? deal(s, ctx) : s;
        case 'done':
            return s.phase === 'card' ? { ...s, phase: 'ready', drawer: null, cardId: null } : s;
        default:
            return s;
    }
}
function viewFor(s, playerId) {
    if (!isSeat(s.players, playerId))
        throw new Error('Unknown player');
    return { phase: s.phase, players: s.players, drawer: s.drawer, card: s.cardId ? faceFor(CARDS, s.limits, 'do', s.cardId) : null,
        canCool: s.limits.heatCap > 1 || !!s.limits.own };
}
export const forfeitDraw = {
    id: 'forfeit-draw',
    minPlayers: 2,
    maxPlayers: 2,
    meta: { titleKey: 'couples.forfeitDraw.title', descriptionKey: 'couples.forfeitDraw.description', modes: { local: true, online: false } },
    init,
    reduce,
    viewFor,
};
