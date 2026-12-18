import { h } from "../dom.js";
import { tr } from "../prefs.js";
import { icon } from "./icon.js";
import { SEAT_COLOURS, shapeSvg } from "./shapes.js";
export function button(label, onClick, o = {}) {
    const cls = [o.variant && o.variant !== 'secondary' ? o.variant : '', o.big ? 'big' : '', o.iconOnly ? 'icon-btn' : '', o.cls ?? ''].filter(Boolean).join(' ');
    const b = h('button', { class: cls, disabled: o.disabled, attrs: { type: 'button' }, on: { click: onClick } });
    if (o.icon)
        b.append(icon(o.icon));
    if (o.iconOnly) {
        b.setAttribute('aria-label', label);
        b.title = label;
    }
    else
        b.append(h('span', { text: label }));
    if (o.primaryKey)
        b.dataset.primary = '';
    return b;
}
export const iconBtn = (name, label, onClick, cls = '') => button(label, onClick, { icon: name, iconOnly: true, variant: 'ghost', cls });
export const card = (...kids) => h('div', { class: 'card' }, ...kids);
export function tile(o) {
    return h('button', { class: 'card gamecard', attrs: { type: 'button' }, on: { click: o.onClick } }, h('span', { class: 'tile-art' }, icon(o.icon)), h('strong', { text: o.title }), h('span', { text: o.pitch }), h('span', { class: 'tile-meta' }, icon('users'), o.meta));
}
export function chip(label, o = {}) {
    const kids = [o.seat !== undefined ? shapeSvg(o.seat) : null, o.icon ? icon(o.icon) : null, h('span', { text: label })];
    if (!o.onClick)
        return h('span', { class: `chip${o.on ? ' on' : ''}` }, ...kids);
    return h('button', { class: 'chip', attrs: { type: 'button', 'aria-pressed': String(!!o.on) }, on: { click: o.onClick } }, ...kids);
}
export const playerPill = (name, seat) => h('span', { class: 'pill', attrs: { title: name } }, shapeSvg(seat), seat >= SEAT_COLOURS ? h('span', { class: 'pill-seat', text: String(seat + 1), attrs: { 'aria-hidden': 'true' } }) : null, h('span', { class: 'pill-name', text: name }));
export function peg(shape, label, colour = shape) {
    return h('span', { class: 'peg', attrs: { role: 'img', 'aria-label': label } }, shapeSvg(shape, colour));
}
export const clampStep = (v, min, max) => Math.min(max, Math.max(min, Math.round(v)));
export function stepper(o) {
    let { value, min, max } = o;
    const step = o.step ?? 1;
    const val = h('span', { class: 'stepper-val', attrs: { role: 'spinbutton', tabindex: '0', 'aria-label': o.label } });
    const dec = button(tr('shell.decrease', { label: o.label }), () => set(value - step), { icon: 'minus', iconOnly: true });
    const inc = button(tr('shell.increase', { label: o.label }), () => set(value + step), { icon: 'plus', iconOnly: true });
    const el = h('div', { class: 'stepper', attrs: { role: 'group', 'aria-label': o.label } }, dec, val, inc);
    const draw = () => {
        val.textContent = String(value);
        val.setAttribute('aria-valuenow', String(value));
        val.setAttribute('aria-valuemin', String(min));
        val.setAttribute('aria-valuemax', String(max));
        dec.disabled = value <= min;
        inc.disabled = value >= max;
    };
    function set(v) {
        const next = clampStep(v, min, max);
        if (next === value) {
            draw();
            return;
        }
        value = next;
        draw();
        o.onChange?.(value);
    }
    el.addEventListener('keydown', (e) => {
        const map = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: step * 5, PageDown: -step * 5 };
        if (e.key in map)
            set(value + map[e.key]);
        else if (e.key === 'Home')
            set(min);
        else if (e.key === 'End')
            set(max);
        else
            return;
        e.preventDefault();
    });
    value = clampStep(value, min, max);
    draw();
    return { el, get: () => value, set, setRange(a, b) { min = a; max = b; value = clampStep(value, min, max); draw(); } };
}
