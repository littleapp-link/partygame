import { h, show, onLeave } from "../dom.js";
import { icon, GAME_ICONS } from "./icon.js";
import { screen } from "../shell/layout.js";
import { cue, buzz } from "../sound.js";
export function buildUpMs() {
    const raw = globalThis.getComputedStyle?.(document.documentElement).getPropertyValue('--dur-buildup').trim() ?? '';
    const n = parseFloat(raw);
    if (!Number.isFinite(n) || n < 0)
        return 1400;
    return raw.endsWith('ms') ? n : raw.endsWith('s') ? n * 1000 : n;
}
export function buildUp(host, o) {
    const ms = buildUpMs();
    const dots = [0, 1, 2].map((i) => h('span', { class: 'bu-tick bu-dot' }, h('span', { class: 'bu-fill anim-dot-fill', attrs: { style: `--delay: calc(var(--dur-beat) * ${i})` } })));
    const gIcon = o.game ? GAME_ICONS[o.game] : undefined;
    const stage = h('section', { class: `buildup${gIcon ? ' bu-band' : ''}`, attrs: { 'data-buildup': '' } }, h('div', { class: 'bu-drum anim-drum' }, icon(gIcon ?? 'drum', { cls: 'bu-ic' })), h('p', { class: 'bu-line', text: o.line, attrs: { role: 'status', 'aria-live': 'polite' } }), h('p', { class: 'bu-ticks', attrs: { 'aria-hidden': 'true' } }, ...dots));
    show(host, screen({ title: o.title, onBack: o.onBack, backKey: 'play.exit', help: o.help, layout: 'single', cls: 'scr-buildup', main: [stage] }));
    return new Promise((resolve) => {
        const beat = ms / 4;
        const timers = [0, 1, 2].map((i) => window.setTimeout(() => { cue('tick'); buzz(15); }, beat * i));
        timers.push(window.setTimeout(() => { if (stage.isConnected) {
            cue('reveal');
            buzz([30, 40, 60]);
            resolve();
        } }, ms));
        onLeave(() => timers.forEach(clearTimeout));
    });
}
