import { CARDS } from "../../content/minute-challenges.js";
import { CHALLENGES } from "../../kit/own.js";
import { parseLimits } from "../../kit/consent-logic.js";
import { faceFor, initLimits, isSeat, partnerOf, poolFor, twoSeats, coolOf } from "../../kit/rules-common.js";
const noCard = { cardId: null, endsAt: null, remainingMs: null };
const unchosen = (s) => s.offer.filter((id) => id !== s.cardId);
function deal(s, ctx, back = [], used = null) {
    const pool = poolFor(CARDS, s.limits, 'challenge', 'do', CHALLENGES);
    let deck = s.deck.filter((id) => pool.includes(id));
    if (deck.length < 3) {
        const rest = pool.filter((id) => !deck.includes(id));
        const fresh = rest.filter((id) => id !== used && !back.includes(id));
        deck = [...deck, ...ctx.rng.shuffle(fresh)];
        if (deck.length < 3)
            deck = [...deck, ...ctx.rng.shuffle(rest.filter((id) => !deck.includes(id)))];
    }
    const offer = deck.slice(0, 3);
    const bottom = back.filter((id) => pool.includes(id) && !deck.includes(id));
    return { ...s, ...noCard, phase: 'choose', offer, deck: [...deck.slice(3), ...bottom] };
}
function init(settings, players, ctx) {
    const seats = twoSeats(players);
    if (![3, 5, 7].includes(settings.turnsEach))
        throw new Error('turnsEach 3|5|7');
    if (![60, 90, 0].includes(settings.seconds))
        throw new Error('seconds 60|90|0');
    const performer = seats[ctx.rng.int(2)].id;
    return deal({
        players: seats,
        limits: initLimits(settings),
        turnsEach: settings.turnsEach,
        seconds: settings.seconds,
        phase: 'choose',
        performer,
        picker: partnerOf(seats, performer),
        judged: 0,
        scores: Object.fromEntries(seats.map((p) => [p.id, 0])),
        deck: [],
        offer: [],
        ...noCard,
    }, ctx);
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
            return { ...s, ...noCard, phase: 'ended', offer: [] };
        case 'setLimits': {
            const limits = env.asHost === true ? parseLimits(action) : null;
            if (!limits)
                return s;
            const pool = poolFor(CARDS, limits, 'challenge', 'do', CHALLENGES);
            const next = { ...s, limits, deck: s.deck.filter((id) => pool.includes(id)) };
            const shown = s.cardId ? [s.cardId] : s.offer;
            if (shown.length > 0 && shown.every((id) => pool.includes(id)))
                return { ...next, offer: s.offer.filter((id) => pool.includes(id)) };
            return deal(next, ctx, unchosen(s));
        }
        case 'choose': {
            if (s.phase !== 'choose' || from !== s.picker || !s.offer.includes(action.cardId))
                return s;
            return { ...s, phase: 'ready', cardId: action.cardId };
        }
        case 'start':
            return s.phase === 'ready'
                ? { ...s, phase: 'running', endsAt: s.seconds ? ctx.now() + s.seconds * 1000 : null, remainingMs: null }
                : s;
        case 'stop':
            return s.phase === 'running' ? { ...s, phase: 'judge', endsAt: null, remainingMs: null } : s;
        case 'timeUp':
            return s.phase === 'running' && s.endsAt !== null && ctx.now() >= s.endsAt ? { ...s, phase: 'judge', endsAt: null } : s;
        case 'pause':
            return s.phase === 'running' && s.endsAt !== null
                ? { ...s, endsAt: null, remainingMs: Math.max(0, s.endsAt - ctx.now()) }
                : s;
        case 'resume':
            return s.phase === 'running' && s.remainingMs !== null
                ? { ...s, endsAt: ctx.now() + s.remainingMs, remainingMs: null }
                : s;
        case 'skip':
            return deal(s, ctx, unchosen(s), s.cardId);
        case 'judge': {
            if (s.phase !== 'judge' || typeof action.success !== 'boolean')
                return s;
            const winner = action.success ? s.performer : partnerOf(s.players, s.performer);
            const scores = action.success ? { ...s.scores, [s.performer]: s.scores[s.performer] + 1 } : s.scores;
            const judged = s.judged + 1;
            if (judged >= 2 * s.turnsEach)
                return { ...s, ...noCard, phase: 'ended', judged, scores, offer: [] };
            return deal({ ...s, judged, scores, performer: partnerOf(s.players, s.performer), picker: winner }, ctx, unchosen(s), s.cardId);
        }
        default:
            return s;
    }
}
function viewFor(s, playerId) {
    if (!isSeat(s.players, playerId))
        throw new Error('Unknown player');
    const total = 2 * s.turnsEach;
    const best = Math.max(...Object.values(s.scores));
    return {
        phase: s.phase,
        players: s.players,
        performer: s.performer,
        picker: s.picker,
        turn: Math.min(s.judged + 1, total),
        totalTurns: total,
        seconds: s.seconds,
        scores: s.scores,
        offer: s.cardId ? [] : s.offer.map((id) => faceFor(CARDS, s.limits, 'do', id, CHALLENGES)),
        card: s.cardId ? faceFor(CARDS, s.limits, 'do', s.cardId, CHALLENGES) : null,
        endsAt: s.endsAt,
        remainingMs: s.remainingMs,
        winners: s.phase === 'ended' ? s.players.filter((p) => s.scores[p.id] === best).map((p) => p.id) : null,
    };
}
export const minuteChallenges = {
    id: 'minute-challenges',
    minPlayers: 2,
    maxPlayers: 2,
    meta: { titleKey: 'couples.minuteChallenges.title', descriptionKey: 'couples.minuteChallenges.description', modes: { local: true, online: false } },
    init,
    reduce,
    viewFor,
};
