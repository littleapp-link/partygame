import { CARDS } from "../../content/story-swap.js";
import { parseLimits } from "../../kit/consent-logic.js";
import { cleanText, draw, faceFor, initLimits, isSeat, partnerOf, poolFor, twoSeats } from "../../kit/rules-common.js";
export const LINE_MAX = 140;
function newOpener(s, ctx) {
    const r = draw(s.bag, poolFor(CARDS, s.limits, 'prompt', 'questions'), ctx.rng, s.opener);
    return { ...s, bag: r.bag, opener: r.id };
}
function init(settings, players, ctx) {
    const seats = twoSeats(players);
    if (![6, 8, 10, 12].includes(settings.lines))
        throw new Error('lines 6|8|10|12');
    const first = seats[ctx.rng.int(2)].id;
    return newOpener({ players: seats, limits: initLimits(settings), target: settings.lines, phase: 'opener', first, writer: first, opener: null, bag: [], lines: [] }, ctx);
}
function reduce(s, env, ctx) {
    const { from, action } = env;
    if (s.phase === 'ended' || !isSeat(s.players, from))
        return s;
    const writing = s.phase === 'write' && from === s.writer;
    const other = () => partnerOf(s.players, s.writer);
    switch (action.type) {
        case 'end':
            return { ...s, phase: 'ended', opener: null, lines: [] };
        case 'setLimits': {
            const limits = env.asHost === true ? parseLimits(action) : null;
            if (!limits)
                return s;
            const next = { ...s, limits, bag: [] };
            if (s.opener && poolFor(CARDS, limits, 'prompt', 'questions').includes(s.opener))
                return next;
            return s.phase === 'opener' ? newOpener(next, ctx) : { ...next, opener: null };
        }
        case 'skip':
            return s.phase === 'opener' && from === s.writer ? newOpener(s, ctx) : s;
        case 'accept':
            return s.phase === 'opener' && from === s.writer ? { ...s, phase: 'write' } : s;
        case 'submit': {
            const text = cleanText(action.text, LINE_MAX);
            if (!writing || !text)
                return s;
            const lines = [...s.lines, { by: from, text }];
            return { ...s, lines, writer: other(), phase: lines.length >= s.target ? 'ready' : 'write' };
        }
        case 'pass':
            return writing ? { ...s, writer: other() } : s;
        case 'finish':
            return writing && s.lines.length >= 2 ? { ...s, phase: 'ready' } : s;
        case 'read':
            return s.phase === 'ready' ? { ...s, phase: 'reveal' } : s;
        case 'again': {
            if (s.phase !== 'reveal')
                return s;
            const first = partnerOf(s.players, s.first);
            return newOpener({ ...s, phase: 'opener', first, writer: first, lines: [] }, ctx);
        }
        default:
            return s;
    }
}
function viewFor(s, playerId) {
    if (!isSeat(s.players, playerId))
        throw new Error('Unknown player');
    const mine = playerId === s.writer;
    const opener = s.opener ? faceFor(CARDS, s.limits, 'questions', s.opener) : null;
    const showOpener = mine && (s.phase === 'opener' || (s.phase === 'write' && s.lines.length === 0));
    return {
        phase: s.phase,
        players: s.players,
        writer: s.writer,
        lineNumber: Math.min(s.lines.length + 1, s.target),
        totalLines: s.target,
        opener: showOpener ? opener : null,
        previous: mine && s.phase === 'write' ? (s.lines[s.lines.length - 1]?.text ?? null) : null,
        canFinish: mine && s.phase === 'write' && s.lines.length >= 2,
        story: s.phase === 'reveal' ? { opener, lines: s.lines } : null,
    };
}
export const storySwap = {
    id: 'questions',
    minPlayers: 2,
    maxPlayers: 2,
    meta: { titleKey: 'couples.storySwap.title', descriptionKey: 'couples.storySwap.description', modes: { local: true, online: false } },
    init,
    reduce,
    viewFor,
};
