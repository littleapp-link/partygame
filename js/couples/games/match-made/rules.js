import { CARDS as MATCH_CARDS } from "../../content/match-made.js";
import { parseLimits } from "../../kit/consent-logic.js";
import { faceFor, initLimits, isSeat, poolFor, twoSeats } from "../../kit/rules-common.js";
const blankSheets = (players) => Object.fromEntries(players.map((p) => [p.id, { pos: 0, answers: {}, shareMaybe: false, submitted: false }]));
export function makeMatchGame(id, CARDS, meta) {
    function newRound(s, ctx) {
        const pool = poolFor(CARDS, s.limits, 'idea', 'ideas');
        const size = Math.min(s.count, pool.length);
        let used = s.used;
        let fresh = pool.filter((id) => !used.includes(id));
        if (fresh.length < size) {
            used = [];
            fresh = pool;
        }
        const ideas = ctx.rng.shuffle(fresh).slice(0, size);
        return { ...s, phase: 'answering', ideas, used: [...used, ...ideas], sheets: blankSheets(s.players), results: null };
    }
    function init(settings, players, ctx) {
        const seats = twoSeats(players);
        if (![10, 15, 20].includes(settings.count))
            throw new Error('count 10|15|20');
        const base = {
            players: seats,
            limits: initLimits(settings),
            count: settings.count,
            phase: 'answering',
            ideas: [],
            used: [],
            sheets: {},
            results: null,
        };
        return newRound(base, ctx);
    }
    function settle(s, ctx) {
        const [a, b] = s.players.map((p) => s.sheets[p.id]);
        if (!a.submitted || !b.submitted)
            return s;
        const pick = (test) => ctx.rng.shuffle(s.ideas.filter((id) => test(a.answers[id], b.answers[id])));
        const matches = pick((x, y) => x === 'yes' && y === 'yes');
        const chat = a.shareMaybe && b.shareMaybe ? pick((x, y) => (x === 'yes' && y === 'maybe') || (x === 'maybe' && y === 'yes')) : [];
        const sheets = Object.fromEntries(s.players.map((p) => [p.id, { pos: 0, answers: {}, shareMaybe: false, submitted: true }]));
        return { ...s, phase: 'results', ideas: [], sheets, results: { matches, chat } };
    }
    function reduce(s, env, ctx) {
        const { from, action } = env;
        if (s.phase === 'ended' || !isSeat(s.players, from))
            return s;
        if (action.type === 'end') {
            return env.asHost === true ? { ...s, phase: 'ended', ideas: [], sheets: blankSheets(s.players), results: null } : s;
        }
        if (action.type === 'setLimits') {
            const limits = env.asHost === true ? parseLimits(action) : null;
            return limits ? newRound({ ...s, limits, used: [] }, ctx) : s;
        }
        if (action.type === 'again')
            return env.asHost === true && s.phase === 'results' ? newRound(s, ctx) : s;
        const sheet = s.sheets[from];
        if (s.phase !== 'answering' || sheet.submitted)
            return s;
        const put = (next) => ({ ...s, sheets: { ...s.sheets, [from]: next } });
        switch (action.type) {
            case 'answer': {
                const { ideaId, value } = action;
                if (ideaId !== s.ideas[sheet.pos] || (value !== 'yes' && value !== 'maybe' && value !== 'no'))
                    return s;
                return put({ ...sheet, pos: sheet.pos + 1, answers: { ...sheet.answers, [ideaId]: value } });
            }
            case 'back': {
                if (sheet.pos === 0)
                    return s;
                const answers = { ...sheet.answers };
                delete answers[s.ideas[sheet.pos - 1]];
                return put({ ...sheet, pos: sheet.pos - 1, answers });
            }
            case 'shareMaybe':
                return typeof action.on === 'boolean' ? put({ ...sheet, shareMaybe: action.on }) : s;
            case 'submit':
                return sheet.pos === s.ideas.length ? settle(put({ ...sheet, submitted: true }), ctx) : s;
            default:
                return s;
        }
    }
    function viewFor(s, playerId) {
        if (!isSeat(s.players, playerId))
            throw new Error('Unknown player');
        const sheet = s.sheets[playerId];
        const ideaId = s.ideas[sheet.pos];
        const faces = (ids) => ids.map((x) => faceFor(CARDS, s.limits, 'ideas', x));
        return {
            phase: s.phase,
            players: s.players,
            submitted: Object.fromEntries(s.players.map((p) => [p.id, s.sheets[p.id].submitted])),
            mine: s.phase === 'answering' && !sheet.submitted
                ? {
                    index: sheet.pos,
                    total: s.ideas.length,
                    idea: ideaId === undefined ? null : faceFor(CARDS, s.limits, 'ideas', ideaId),
                    shareMaybe: sheet.shareMaybe,
                    canBack: sheet.pos > 0,
                    canSubmit: sheet.pos === s.ideas.length,
                }
                : null,
            results: s.results ? { matches: faces(s.results.matches), chat: faces(s.results.chat) } : null,
        };
    }
    return { id, minPlayers: 2, maxPlayers: 2, meta, init, reduce, viewFor };
}
export const matchMade = makeMatchGame('match-made', MATCH_CARDS, { titleKey: 'couples.matchMade.title', descriptionKey: 'couples.matchMade.description', modes: { local: true, online: false } });
