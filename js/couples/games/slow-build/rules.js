import { CARDS } from "../../content/slow-build.js";
import { parseLimits } from "../../kit/consent-logic.js";
import { face, initLimits, isSeat, poolIds, twoSeats } from "../../kit/rules-common.js";
const RANK = { pause: 0, slower: 1, same: 2, more: 3 };
const isPace = (x) => typeof x === 'string' && Object.hasOwn(RANK, x);
const stepOf = (id) => Number(id.split('-')[1]);
const noPicks = (players) => Object.fromEntries(players.map((p) => [p.id, null]));
function ladder(limits) {
    const ok = new Set(poolIds(CARDS, limits, 'prompt').map(stepOf));
    return [1, 2, 3, 4, 5].filter((n) => ok.has(n));
}
function draw(s, ctx) {
    const n = s.steps[s.at];
    if (n === undefined)
        return { ...s, card: null };
    const pool = poolIds(CARDS, s.limits, 'prompt').filter((id) => stepOf(id) === n);
    let fresh = pool.filter((id) => !s.seen.includes(id));
    let seen = s.seen;
    if (fresh.length === 0) {
        seen = seen.filter((id) => stepOf(id) !== n);
        fresh = pool;
    }
    const card = ctx.rng.shuffle(fresh)[0] ?? null;
    return { ...s, card, seen: card ? [...seen, card] : seen };
}
function start(s, ctx) {
    const steps = ladder(s.limits);
    const base = { ...s, steps, at: 0, seen: [], picks: noPicks(s.players), last: null, phase: steps.length ? 'play' : 'done' };
    return draw(base, ctx);
}
function init(settings, players, ctx) {
    const seats = twoSeats(players);
    return start({ players: seats, limits: initLimits(settings), phase: 'play', steps: [], at: 0, card: null, seen: [], picks: {}, last: null }, ctx);
}
function reduce(s, env, ctx) {
    const { from, action } = env;
    if (s.phase === 'ended' || !isSeat(s.players, from))
        return s;
    if (action.type === 'end')
        return env.asHost === true ? { ...s, phase: 'ended', card: null, picks: noPicks(s.players) } : s;
    if (action.type === 'setLimits') {
        const limits = env.asHost === true ? parseLimits(action) : null;
        return limits ? start({ ...s, limits }, ctx) : s;
    }
    if (action.type === 'again')
        return env.asHost === true && s.phase !== 'play' ? start(s, ctx) : s;
    if (action.type !== 'pick' || s.phase !== 'play' || !isPace(action.pace) || s.picks[from] !== null)
        return s;
    const picks = { ...s.picks, [from]: action.pace };
    if (s.players.some((p) => picks[p.id] === null))
        return { ...s, picks };
    const pace = s.players.map((p) => picks[p.id]).sort((a, b) => RANK[a] - RANK[b])[0];
    const cleared = { ...s, picks: noPicks(s.players), last: pace };
    if (pace === 'pause')
        return { ...cleared, phase: 'paused', card: null };
    if (pace === 'more') {
        if (s.at + 1 >= s.steps.length)
            return { ...cleared, phase: 'done', card: null };
        return draw({ ...cleared, at: s.at + 1 }, ctx);
    }
    return draw({ ...cleared, at: pace === 'slower' ? Math.max(0, s.at - 1) : s.at }, ctx);
}
function viewFor(s, playerId) {
    if (!isSeat(s.players, playerId))
        throw new Error('Unknown player');
    return {
        phase: s.phase,
        players: s.players,
        index: s.at + 1,
        total: s.steps.length,
        step: s.steps[s.at] ?? 0,
        card: s.card ? face(CARDS, s.card) : null,
        picked: Object.fromEntries(s.players.map((p) => [p.id, s.picks[p.id] !== null && s.picks[p.id] !== undefined])),
        last: s.last,
    };
}
export const slowBuild = {
    id: 'slow-build',
    minPlayers: 2,
    maxPlayers: 2,
    meta: { titleKey: 'couples.slowBuild.title', descriptionKey: 'couples.slowBuild.description', modes: { local: true, online: false } },
    init,
    reduce,
    viewFor,
};
