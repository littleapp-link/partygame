import { CARDS } from "../../content/truth-dare-two.js";
import { parseLimits } from "../../kit/consent-logic.js";
import { draw, face, initLimits, isSeat, partnerOf, poolIds, twoSeats } from "../../kit/rules-common.js";
export const KINDS = ['truth', 'dare', 'never'];
const noLast = () => ({ truth: null, dare: null, never: null });
const emptyBags = () => ({ truth: [], dare: [], never: [] });
function init(settings, players, ctx) {
    const seats = twoSeats(players);
    return {
        players: seats,
        limits: initLimits(settings),
        phase: 'choose',
        turn: seats[ctx.rng.int(2)].id,
        bags: emptyBags(),
        last: noLast(),
        current: null,
    };
}
function show(s, kind, ctx) {
    const r = draw(s.bags[kind], poolIds(CARDS, s.limits, kind), ctx.rng, s.last[kind]);
    if (r.id === null)
        return s;
    return {
        ...s,
        phase: 'card',
        bags: { ...s.bags, [kind]: r.bag },
        last: { ...s.last, [kind]: r.id },
        current: { kind, id: r.id },
    };
}
function reduce(s, env, ctx) {
    const { from, action } = env;
    if (s.phase === 'ended' || !isSeat(s.players, from))
        return s;
    if (action.type === 'end')
        return env.asHost === true ? { ...s, phase: 'ended', current: null } : s;
    if (action.type === 'setLimits') {
        const limits = env.asHost === true ? parseLimits(action) : null;
        return limits ? { ...s, limits, phase: 'choose', current: null, bags: emptyBags(), last: noLast() } : s;
    }
    if (from !== s.turn)
        return s;
    switch (action.type) {
        case 'pick':
            return s.phase === 'choose' && KINDS.includes(action.kind) ? show(s, action.kind, ctx) : s;
        case 'another':
            return s.current ? show(s, s.current.kind, ctx) : s;
        case 'done':
        case 'skip':
            return s.phase === 'card' ? { ...s, phase: 'choose', current: null, turn: partnerOf(s.players, s.turn) } : s;
        default:
            return s;
    }
}
function viewFor(s, playerId) {
    if (!isSeat(s.players, playerId))
        throw new Error('Unknown player');
    return {
        phase: s.phase,
        players: s.players,
        turn: s.turn,
        kinds: KINDS.filter((k) => poolIds(CARDS, s.limits, k).length > 0),
        kind: s.current?.kind ?? null,
        card: s.current ? face(CARDS, s.current.id) : null,
    };
}
export const truthDareTwo = {
    id: 'truth-dare-two',
    minPlayers: 2,
    maxPlayers: 2,
    meta: { titleKey: 'couples.truthDareTwo.title', descriptionKey: 'couples.truthDareTwo.description', modes: { local: true, online: false } },
    init,
    reduce,
    viewFor,
};
