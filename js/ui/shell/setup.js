import { h, show } from "../dom.js";
import { tr } from "../prefs.js";
import { fitCrew, forgetCrew, readCrew, saveCrew, uniqueNames } from "../names.js";
import { button, chip, iconBtn, playerPill, stepper } from "../kit/controls.js";
import { nudgeDue, nudgeDone, setSound } from "../sound.js";
import { icon } from "../kit/icon.js";
import { shapeSvg } from "../kit/shapes.js";
import { screen } from "./layout.js";
import { saveLastGame } from "./home.js";
import { runGame } from "./game.js";
function soundNudge() {
    const box = h('div', { class: 'row sound-nudge', attrs: { role: 'group', 'aria-label': tr('sound.nudge') } });
    const done = (v) => { nudgeDone(); setSound(v); box.remove(); };
    box.append(h('span', { class: 'muted', text: tr('sound.nudge') }), chip(tr('sound.nudgeYes'), { icon: 'sound-on', onClick: () => done(true) }), chip(tr('sound.nudgeNo'), { onClick: () => done(false) }));
    return box;
}
const kept = new Map();
export function keepNames(gameId, names) { kept.set(gameId, { ...kept.get(gameId), names: [...names] }); }
export function setup(app, meta, g, onHome, top) {
    const k = kept.get(meta.id);
    const crew = readCrew();
    const fit = crew ? fitCrew(crew.names, meta.min, meta.max) : null;
    const names = k?.names.length ? [...k.names] : fit?.fits && fit.use ? [...fit.use] : Array.from({ length: meta.defaultPlayers }, (_, i) => tr('setup.defaultName', { n: i + 1 }));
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
    const defaults = (n) => Array.from({ length: n }, (_, i) => tr('setup.defaultName', { n: i + 1 }));
    const apply = (next) => { names.length = 0; names.push(...next); draw(); };
    function crewCard() {
        if (!crew || !fit || k?.names.length)
            return null;
        const shown = crew.names.slice(0, 8);
        const more = crew.names.length - shown.length;
        const el = h('section', { class: 'card crew-card anim-fade-in', attrs: { 'aria-labelledby': 'crew-t' } }, h('h2', { class: 'crew-t', attrs: { id: 'crew-t' } }, icon('users'), h('span', { text: tr('crew.title') })), fit.fits ? null : h('p', { class: 'muted', text: tr('crew.range', { n: crew.names.length, min: meta.min, max: meta.max }) }), h('div', { class: 'crew-pills' }, ...shown.map((n, i) => {
            const p = playerPill(n, i);
            p.classList.add('anim-tally-in');
            p.setAttribute('aria-label', n);
            p.style.setProperty('--delay', `calc(var(--dur-tap) * ${i})`);
            return p;
        }), more > 0 ? h('span', { class: 'chip crew-more', text: `+${more}` }) : null), h('div', { class: 'crew-acts' }, fit.use ? button(fit.fits ? tr('crew.use', { n: fit.use.length }) : tr('crew.useFirst', { n: fit.use.length }), () => apply([...fit.use]), { icon: 'users' }) : null, button(tr('crew.new'), () => apply(defaults(Math.max(meta.min, Math.min(meta.defaultPlayers, meta.max)))), { variant: 'ghost' }), button(tr('crew.forget'), () => { forgetCrew(); el.remove(); }, { variant: 'ghost' })));
        return el;
    }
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
        saveLastGame(meta.id);
        saveCrew(unique);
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
            crewCard(),
            h('div', { class: 'setup-intro card' }, icon(meta.icon), h('p', { text: tr(meta.descriptionKey) })),
            h('div', { class: 'field-row' }, h('h2', { text: tr('setup.title'), attrs: { style: 'margin:0' } }), count.el),
            list, msg,
            nudgeDue() ? soundNudge() : null,
        ],
        side: settings ? [h('h2', { text: tr('setup.settings') }), h('div', { class: 'card' }, settings.el)] : undefined,
        actions: [startBtn],
    }));
    draw();
}
