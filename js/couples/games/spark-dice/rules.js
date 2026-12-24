import { CARDS } from "../../content/spark-dice.js";
import { DICE_ACTION, DICE_SPOT } from "../../kit/own.js";
import { parseLimits } from "../../kit/consent-logic.js";
import { cleanText, draw, faceFor, initLimits, isSeat, partnerOf, poolFor, twoSeats, coolOf } from "../../kit/rules-common.js";
export const CUSTOM_MAX = 40;
export const MIN_FACES = 6;
const listOf = (_die) => 'do';
const optOf = (die) => (die === 'action' ? DICE_ACTION : DICE_SPOT);
const baseIds = (l, die) => poolFor(CARDS, l, die === 'action' ? 'dice-action' : 'dice-area', listOf(die), optOf(die));
const allIds = (s, die) => [
    ...baseIds(s.limits, die),
    ...s.custom.filter((c) => c.die === die).map((c) => c.id),
];
const activeIds = (s, die) => allIds(s, die).filter((id) => !s.removed.includes(id));
const dieOf = (s, id) => ['action', 'area'].find((d) => allIds(s, d).includes(id));
const textOf = (s, id) => {
    const c = s.custom.find((x) => x.id === id);
    return c ? { id, en: c.text, zhHant: c.text } : faceFor(CARDS, s.limits, listOf(dieOf(s, id) ?? 'action'), id, optOf(dieOf(s, id) ?? 'action'));
};
const freshBags = () => ({ action: [], area: [] });
function init(settings, players, ctx) {
    const seats = twoSeats(players);
    return {
        players: seats,
        limits: initLimits(settings),
        phase: 'ready',
        turn: seats[ctx.rng.int(2)].id,
        bags: freshBags(),
        current: null,
        last: { action: null, area: null },
        removed: [],
        custom: [],
        nextCustom: 1,
    };
}
function rollDie(s, die, ctx) {
    const r = draw(s.bags[die], activeIds(s, die), ctx.rng, s.last[die]);
    if (r.id === null)
        return null;
    return { ...s, bags: { ...s.bags, [die]: r.bag }, last: { ...s.last, [die]: r.id } };
}
function reduce(s, env, ctx) {
    const { from, action } = env;
    if (action.type === 'cool') {
        const l = isSeat(s.players, from) ? coolOf(s.limits) : null;
        return l ? reduce(s, { from, asHost: true, action: { type: 'setLimits', ...l } }, ctx) : s;
    }
    if (s.phase === 'ended' || !isSeat(s.players, from))
        return s;
    const mine = from === s.turn;
    switch (action.type) {
        case 'end':
            return env.asHost === true ? { ...s, phase: 'ended', current: null, custom: [] } : s;
        case 'setLimits': {
            const limits = env.asHost === true ? parseLimits(action) : null;
            if (!limits)
                return s;
            let next = { ...s, limits, phase: 'ready', current: null, bags: freshBags(), last: { action: null, area: null }, custom: [], removed: s.removed.filter((id) => !id.startsWith('own-')) };
            for (const die of ['action', 'area']) {
                if (activeIds(next, die).length < MIN_FACES) {
                    const ids = allIds(next, die);
                    next = { ...next, removed: next.removed.filter((id) => !ids.includes(id)) };
                }
            }
            return next;
        }
        case 'roll': {
            if (!mine || s.phase !== 'ready')
                return s;
            const a = rollDie(s, 'action', ctx);
            const b = a && rollDie(a, 'area', ctx);
            const text = (st, die) => textOf(st, st.last[die]).en;
            const c = b && text(b, 'action') === text(b, 'area') ? rollDie(b, 'area', ctx) ?? b : b;
            return c ? { ...c, phase: 'shown', current: { action: c.last.action, area: c.last.area } } : s;
        }
        case 'reroll': {
            if (!mine || !s.current || (action.die !== 'action' && action.die !== 'area'))
                return s;
            const next = rollDie(s, action.die, ctx);
            return next ? { ...next, current: { ...s.current, [action.die]: next.last[action.die] } } : s;
        }
        case 'done':
        case 'skip':
            return mine && s.phase === 'shown' ? { ...s, phase: 'ready', current: null, turn: partnerOf(s.players, s.turn) } : s;
        case 'removeFace': {
            if (s.phase !== 'ready')
                return s;
            const die = dieOf(s, action.id);
            if (!die || s.removed.includes(action.id) || activeIds(s, die).length <= MIN_FACES)
                return s;
            return { ...s, removed: [...s.removed, action.id], bags: freshBags() };
        }
        case 'restoreFaces':
            return s.phase === 'ready' ? { ...s, removed: [], bags: freshBags() } : s;
        case 'addFace': {
            const text = cleanText(action.text, CUSTOM_MAX);
            if (s.phase !== 'ready' || !text || (action.die !== 'action' && action.die !== 'area'))
                return s;
            const custom = { id: `custom-${s.nextCustom}`, die: action.die, text };
            return { ...s, custom: [...s.custom, custom], nextCustom: s.nextCustom + 1, bags: freshBags() };
        }
        case 'deleteFace': {
            const c = s.custom.find((x) => x.id === action.id);
            if (s.phase !== 'ready' || !c)
                return s;
            if (!s.removed.includes(c.id) && activeIds(s, c.die).length <= MIN_FACES)
                return s;
            return { ...s, custom: s.custom.filter((x) => x !== c), removed: s.removed.filter((id) => id !== c.id), bags: freshBags() };
        }
        default:
            return s;
    }
}
function viewFor(s, playerId) {
    if (!isSeat(s.players, playerId))
        throw new Error('Unknown player');
    const rows = (die) => s.phase === 'ended'
        ? []
        : allIds(s, die).map((id) => ({ ...textOf(s, id), custom: s.custom.some((c) => c.id === id), removed: s.removed.includes(id) }));
    return {
        phase: s.phase,
        players: s.players,
        turn: s.turn,
        roll: s.current ? { action: textOf(s, s.current.action), area: textOf(s, s.current.area) } : null,
        faces: { action: rows('action'), area: rows('area') },
    };
}
export const sparkDice = {
    id: 'spark-dice',
    minPlayers: 2,
    maxPlayers: 2,
    meta: { titleKey: 'couples.sparkDice.title', descriptionKey: 'couples.sparkDice.description', modes: { local: true, online: false } },
    init,
    reduce,
    viewFor,
};
