import { h } from "../dom.js";
import { tr } from "../prefs.js";
import { svgEl } from "./icon.js";
const L = 6.5, M = 12, R = 17.5;
const FACES = [
    [],
    [[M, M]],
    [[L, L], [R, R]],
    [[L, L], [M, M], [R, R]],
    [[L, L], [R, L], [L, R], [R, R]],
    [[L, L], [R, L], [M, M], [L, R], [R, R]],
    [[L, L], [R, L], [L, M], [R, M], [L, R], [R, R]],
];
export const pips = (n) => (Number.isInteger(n) && n >= 1 && n <= 6 ? FACES[n] : []);
export function die(value, opts = {}) {
    const cls = ['die', opts.small ? 'sm' : '', opts.cls ?? ''].filter(Boolean).join(' ');
    const el = h('span', { class: cls, attrs: { role: 'img', 'aria-label': opts.label ?? tr('shell.die', { value }), 'data-value': String(value) } });
    const p = pips(value);
    if (p.length)
        el.append(svgEl('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, ...p.map(([cx, cy]) => svgEl('circle', { cx, cy, r: 2.3, fill: 'currentColor' }))));
    else
        el.textContent = String(value);
    return el;
}
