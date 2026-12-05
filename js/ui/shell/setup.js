import { h, show } from "../dom.js";
import { tr } from "../prefs.js";
import { uniqueNames } from "../names.js";
import { button, iconBtn, stepper } from "../kit/controls.js";
import { icon } from "../kit/icon.js";
import { shapeSvg } from "../kit/shapes.js";
import { screen } from "./layout.js";
import { runGame } from "./game.js";
const kept = new Map();
export function keepNames(gameId, names) { kept.set(gameId, { ...kept.get(gameId), names: [...names] }); }
export function setup(app, meta, g, onHome, top) {
    const k = kept.get(meta.id);
    const names = k?.names.length ? [...k.names] : Array.from({ length: meta.defaultPlayers }, (_, i) => tr('setup.defaultName', { n: i + 1 }));
    names.length = Math.min(Math.max(names.length, meta.min), meta.max);
    for (let i = 0; i < names.length; i++)
        names[i] ??= tr('setup.defaultName', { n: i + 1 });
    const settings = k?.form ?? g.settings?.(names.length);
    kept.set(meta.id, { names, form: settings });
    const list = h('ul', { class: 'list' });
    const msg = h('p', { class: 'err', attrs: { role: 'alert' } });
    const startBtn = button(tr('setup.start'), start, { variant: 'primary', big: true, icon: 'play', primaryKey: true });
    const count = stepper({
        label: tr('shell.playerCount'), value: names.length, min: meta.min, max: meta.max,
        onChange: (n) => {
            while (names.length < n)
                names.push(tr('setup.defaultName', { n: names.length + 1 }));
            names.length = n;
            draw();
        },
    });
    function draw() {
        list.replaceChildren(...names.map((name, i) => h('li', { class: 'name-row' }, shapeSvg(i), h('input', { value: name, attrs: { type: 'text', maxlength: '24', 'aria-label': tr('setup.nameLabel', { n: i + 1 }), autocomplete: 'off', enterkeyhint: 'done' },
            on: { input: (e) => { names[i] = e.target.value; } } }), names.length > meta.min ? iconBtn('close', tr('setup.remove', { name: name || tr('setup.defaultName', { n: i + 1 }) }), () => { names.splice(i, 1); count.set(names.length); draw(); }) : null)));
        count.set(names.length);
        msg.textContent = names.length < meta.min ? tr('setup.need', { min: meta.min }) : '';
        startBtn.disabled = names.length < meta.min;
        settings?.onCount?.(names.length);
    }
    function start() {
        const unique = uniqueNames(names, (i) => tr('setup.defaultName', { n: i + 1 }));
        try {
            runGame(app, { meta, ui: g, names: unique, settings: settings?.get() ?? {}, onExit: () => setup(app, meta, g, onHome), onHome });
        }
        catch (e) {
            setup(app, meta, g, onHome);
            msg.textContent = tr('setup.error', { message: e instanceof Error ? e.message : String(e) });
        }
    }
    show(app, screen({
        title: tr(meta.titleKey), onBack: onHome, layout: 'table', help: meta.id,
        main: [
            top ?? null,
            h('div', { class: 'setup-intro card' }, icon(meta.icon), h('p', { text: tr(meta.descriptionKey) })),
            h('div', { class: 'field-row' }, h('h2', { text: tr('setup.title'), attrs: { style: 'margin:0' } }), count.el),
            list, msg,
        ],
        side: settings ? [h('h2', { text: tr('setup.settings') }), h('div', { class: 'card' }, settings.el)] : undefined,
        actions: [startBtn],
    }));
    draw();
}
