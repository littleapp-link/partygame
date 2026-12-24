import { h } from "../../dom.js";
import { icon, peg } from "../../kit.js";
import { tr } from "../../prefs.js";
export const symName = (n) => tr(`cb.sym.${n}`);
export const symShort = (n) => tr(`cb.symShort.${n}`);
export function dots(g, len, anim = false) {
    const el = h('span', { class: 'cb-dots', attrs: { role: 'img', 'aria-label': tr('cb.feedback', { exact: g.black, misplaced: g.white }) } });
    for (let i = 0; i < len; i++) {
        const kind = i < g.black ? 'x' : i < g.black + g.white ? 'o' : 'n';
        const d = h('span', { class: `cb-dot ${kind}${anim ? ' anim-tally-in' : ''}` });
        if (anim)
            d.style.setProperty('--delay', `calc(var(--dur-beat) * ${i})`);
        el.append(d);
    }
    return el;
}
export function row(g, num, len, o = {}) {
    return h('li', { class: `cb-row${o.cracked ? ' cracked' : ''}${o.anim ? ' anim-slide-up' : ''}` }, h('span', { class: 'cb-num', text: String(num) }), o.by !== undefined ? h('span', { class: 'cb-by', text: o.by }) : null, h('span', { class: 'cb-pegs' }, ...g.code.map((c) => peg(c, symName(c)))), dots(g, len, o.anim), o.cracked ? icon('crown', { cls: 'cb-crown' }) : null);
}
export function legend() {
    return h('div', { class: 'cb-legend' }, h('span', { attrs: { 'aria-hidden': 'true' } }, h('span', { class: 'cb-dot x' }), tr('cb.legend.exact')), h('span', { attrs: { 'aria-hidden': 'true' } }, h('span', { class: 'cb-dot o' }), tr('cb.legend.misplaced')), h('span', { class: 'sr', text: tr('cb.legendSr') }));
}
export function heatPegs(name, heat, len) {
    const v = heat ?? 0;
    return h('span', { class: 'cb-heat', attrs: { role: 'img', 'aria-label': tr('cb.heat.aria', { name, n: v }) } }, ...Array.from({ length: len }, (_, i) => h('i', { class: i < v ? 'on' : '' })));
}
