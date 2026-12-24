import { filterCards } from "../content/cards.js";
import { CARDS } from "../content/hints.js";
import { parseLimits } from "./consent-logic.js";
export function hintPool(limits) {
    const l = limits ?? { heatCap: 1, offLimits: [] };
    return filterCards(CARDS, l.heatCap, l.offLimits, 'hint');
}
export const hintCards = (ids) => CARDS.filter((c) => ids.includes(c.id));
const limitsOf = (g) => {
    const raw = g && typeof g === 'object' ? g.limits : null;
    return raw ? parseLimits(raw) : null;
};
export function withHints(p) {
    return {
        ...p,
        init: (settings, players, ctx) => ({ g: p.init(settings, players, ctx), hint: null }),
        reduce(state, env, ctx) {
            const s = state;
            const a = env.action;
            if (a && typeof a === 'object' && a.type === 'hint') {
                if (typeof a.id !== 'string' || env.asHost === true)
                    return state;
                const c = hintPool(limitsOf(s.g)).find((x) => x.id === a.id);
                if (!c)
                    return state;
                return { ...s, hint: { id: c.id, en: c.en, zh: c.zhHant, by: env.from, n: (s.hint?.n ?? 0) + 1 } };
            }
            const g = p.reduce(s.g, env, ctx);
            return (g === s.g ? state : { ...s, g });
        },
        viewFor(state, playerId) {
            const s = state;
            const v = p.viewFor(s.g, playerId);
            const bits = { hint: s.hint && s.hint.by !== playerId ? s.hint : null, hintIds: hintPool(limitsOf(s.g)).map((c) => c.id) };
            return { ...v, ...bits };
        },
        ...(p.outcome ? { outcome: (state) => p.outcome(state.g) } : {}),
    };
}
