import { CARDS } from "../../content/two-truths-turn-on.js";
import { parseLimits } from "../../kit/consent-logic.js";
import { cleanText, draw, faceFor, initLimits, isSeat, partnerOf, poolFor, twoSeats } from "../../kit/rules-common.js";
export const TEXT_MAX = 120;
function nextPrompt(s, ctx) {
    const r = draw(s.bag, poolFor(CARDS, s.limits, 'prompt', 'questions'), ctx.rng, s.prompt);
    return { ...s, bag: r.bag, prompt: r.id };
}
function init(settings, players, ctx) {
    const seats = twoSeats(players);
    if (![2, 4, 6].includes(settings.rounds))
        throw new Error('rounds 2|4|6');
    return nextPrompt({
        players: seats,
        limits: initLimits(settings),
        rounds: settings.rounds,
        round: 1,
        phase: 'write',
        author: seats[ctx.rng.int(2)].id,
        bag: [],
        prompt: null,
        statements: null,
        turnOn: null,
        guess: null,
        scores: Object.fromEntries(seats.map((p) => [p.id, 0])),
    }, ctx);
}
const cleared = { prompt: null, statements: null, turnOn: null, guess: null };
function nextRound(s, ctx) {
    if (s.round >= s.rounds)
        return { ...s, ...cleared, phase: 'ended' };
    return nextPrompt({ ...s, ...cleared, phase: 'write', round: s.round + 1, author: partnerOf(s.players, s.author) }, ctx);
}
function reduce(s, env, ctx) {
    const { from, action } = env;
    if (s.phase === 'ended' || !isSeat(s.players, from))
        return s;
    const isAuthor = from === s.author;
    switch (action.type) {
        case 'end':
            return { ...s, ...cleared, phase: 'ended' };
        case 'setLimits': {
            const limits = env.asHost === true ? parseLimits(action) : null;
            if (!limits)
                return s;
            const next = { ...s, limits, bag: [] };
            if (s.phase !== 'write' || (s.prompt && poolFor(CARDS, limits, 'prompt', 'questions').includes(s.prompt)))
                return next;
            return nextPrompt(next, ctx);
        }
        case 'inspire':
            return s.phase === 'write' && isAuthor ? nextPrompt(s, ctx) : s;
        case 'submit': {
            if (s.phase !== 'write' || !isAuthor || !Array.isArray(action.truths) || action.truths.length !== 2)
                return s;
            const texts = [...action.truths, action.turnOn].map((t) => cleanText(t, TEXT_MAX));
            if (texts.some((t) => t === null))
                return s;
            const order = ctx.rng.shuffle([0, 1, 2]);
            return {
                ...s,
                phase: 'guess',
                prompt: null,
                statements: order.map((i) => texts[i]),
                turnOn: order.indexOf(2),
            };
        }
        case 'guess': {
            const i = action.index;
            if (s.phase !== 'guess' || isAuthor || (i !== 0 && i !== 1 && i !== 2))
                return s;
            const point = i === s.turnOn ? from : s.author;
            return { ...s, phase: 'reveal', guess: i, scores: { ...s.scores, [point]: s.scores[point] + 1 } };
        }
        case 'skip':
            return (s.phase === 'write' && isAuthor) || (s.phase === 'guess' && !isAuthor) ? nextRound(s, ctx) : s;
        case 'next':
            return s.phase === 'reveal' ? nextRound(s, ctx) : s;
        default:
            return s;
    }
}
function viewFor(s, playerId) {
    if (!isSeat(s.players, playerId))
        throw new Error('Unknown player');
    const isAuthor = playerId === s.author;
    const reveal = s.phase === 'reveal';
    const best = Math.max(...Object.values(s.scores));
    return {
        phase: s.phase,
        players: s.players,
        round: s.round,
        rounds: s.rounds,
        author: s.author,
        guesser: partnerOf(s.players, s.author),
        scores: s.scores,
        prompt: s.phase === 'write' && isAuthor && s.prompt ? faceFor(CARDS, s.limits, 'questions', s.prompt) : null,
        statements: s.statements,
        turnOnIndex: reveal || (s.phase === 'guess' && isAuthor) ? s.turnOn : null,
        guessIndex: reveal ? s.guess : null,
        winners: s.phase === 'ended' ? s.players.filter((p) => s.scores[p.id] === best).map((p) => p.id) : null,
    };
}
export const twoTruthsTurnOn = {
    id: 'two-truths-turn-on',
    minPlayers: 2,
    maxPlayers: 2,
    meta: { titleKey: 'couples.twoTruthsTurnOn.title', descriptionKey: 'couples.twoTruthsTurnOn.description', modes: { local: true, online: false } },
    init,
    reduce,
    viewFor,
};
