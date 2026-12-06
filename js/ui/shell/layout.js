import { h } from "../dom.js";
import { topbar } from "../kit.js";
export function screen(o) {
    const acts = o.actions ?? [];
    if (acts[0] && !acts.some((a) => a.hasAttribute('data-primary')))
        acts[0].dataset.primary = '';
    return h('div', { class: `scr scr-${o.layout ?? 'stage'} ${o.cls ?? ''}`.trim() }, topbar(o.title, o.onBack, o.backKey, { right: o.right, help: o.help }), h('div', { class: 'scr-body' }, h('main', { class: 'scr-main' }, ...o.main), o.side?.length ? h('aside', { class: 'scr-side' }, ...o.side) : null), acts.length ? h('div', { class: 'actbar' }, ...acts) : null);
}
