import { h, show } from "../dom.js";
import { announce, button, chip, die, handover, icon, loadStyle, onKey, onPrimary, playerPill, screen, secretCard, sheet, stepper } from "../kit.js";
import { tr } from "../prefs.js";
import { createLocalRoom, restoreLocalRoom } from "../../engine/local.js";
import { dice, DEFAULT_SETTINGS } from "../../games/dice/rules.js";
const CSS = 'css/dice.css';
const QUICK_SIDES = [6, 8, 10, 12, 20];
function settingsForm() {
    void loadStyle(CSS);
    const s = { ...DEFAULT_SETTINGS };
    const summary = h('p', { class: 'muted dc-summary' });
    const nDice = stepper({ label: tr('dice.settings.dice'), value: s.dice, min: 1, max: 6, onChange: (v) => { s.dice = v; draw(); } });
    const nSides = stepper({ label: tr('dice.settings.sides'), value: s.sides, min: 4, max: 20, onChange: (v) => { s.sides = v; draw(); } });
    const quick = QUICK_SIDES.map((n) => chip(String(n), { onClick: () => nSides.set(n) }));
    const cup = chip(tr('dice.settings.cup'), { icon: 'cup', onClick: () => { s.cup = !s.cup; draw(); } });
    function draw() {
        summary.textContent = tr(s.cup ? 'dice.set.summary' : 'dice.set.summaryOpen', { dice: s.dice, sides: s.sides });
        quick.forEach((c, i) => c.setAttribute('aria-pressed', String(QUICK_SIDES[i] === s.sides)));
        cup.setAttribute('aria-pressed', String(s.cup));
    }
    const row = (label, el) => h('div', { class: 'field-row' }, h('span', { text: label, attrs: { 'aria-hidden': 'true' } }), el);
    draw();
    return {
        el: h('div', { class: 'stack' }, summary, row(tr('dice.settings.dice'), nDice.el), row(tr('dice.settings.sides'), nSides.el), h('div', { class: 'row', attrs: { role: 'group', 'aria-label': tr('dice.settings.sides') } }, ...quick), h('div', { class: 'row' }, cup), h('p', { class: 'muted dc-hint', text: tr('dice.set.cupHint') })),
        get: () => ({ ...s }),
    };
}
function diceRow(values, tumble) {
    return h('div', { class: `dc-dice n${values.length}` }, ...values.map((v, i) => {
        const d = die(v, { cls: tumble ? 'anim-tumble' : '' });
        if (tumble)
            d.style.setProperty('--delay', `calc(var(--dur-tap) * ${i})`);
        return d;
    }));
}
const sum = (v) => v.reduce((a, b) => a + b, 0);
function play(host, io) {
    void loadStyle(CSS);
    const resumed = io.resume !== undefined;
    const room = resumed
        ? restoreLocalRoom(dice, io.resume)
        : createLocalRoom(dice, io.settings);
    if (!resumed) {
        for (const n of io.names)
            room.addPlayer(n);
        room.start();
    }
    const ids = room.players.map((p) => p.id);
    if (!room.started || ids.length !== io.names.length)
        throw new Error('Snapshot does not match the players');
    const n = ids.length;
    const settings = room.view(ids[0]).settings;
    const name = (i) => io.names[i] ?? '';
    const save = () => io.saveResume(room.snapshot());
    const pub = () => room.view(ids[0]).rolls.map((r) => (r.revealed ? r : { ...r, values: null }));
    const after = (i) => (i + 1) % n;
    const lastRoll = pub().at(-1);
    let sel = lastRoll ? after(ids.indexOf(lastRoll.by)) : io.startSeat % n;
    let trayId = null;
    if (!resumed)
        save();
    const sayRoll = (r) => {
        if (r.values)
            announce(tr('dice.rollLive', { name: name(ids.indexOf(r.by)), values: r.values.join(tr('dice.valueSep')), sum: sum(r.values) }));
    };
    const buzz = () => { try {
        navigator.vibrate?.(30);
    }
    catch { } };
    function table(anim = null) {
        const chips = ids.map((_, i) => {
            const c = chip(name(i), { seat: i, onClick: () => pick(i) });
            c.removeAttribute('aria-pressed');
            c.setAttribute('role', 'radio');
            c.title = name(i);
            return c;
        });
        const group = h('div', { class: `dc-chips${n > 6 ? ' many' : ''}`, attrs: { role: 'radiogroup', 'aria-labelledby': 'dc-who' } }, ...chips);
        group.addEventListener('keydown', (e) => {
            const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
            if (!d)
                return;
            e.preventDefault();
            pick((sel + d + n) % n);
            chips[sel]?.focus();
        });
        const tray = h('div', { class: 'dc-tray', attrs: { tabindex: '-1' } });
        const list = h('ul', { class: 'dc-list' });
        const clear = button(tr('dice.clear'), askClear, { variant: 'ghost', icon: 'trash' });
        const hero = button('', heroAct, { variant: 'primary', big: true, icon: 'dice', primaryKey: true });
        function syncChips() {
            chips.forEach((c, i) => {
                c.setAttribute('aria-checked', String(i === sel));
                c.classList.toggle('on', i === sel);
                c.tabIndex = i === sel ? 0 : -1;
            });
            const label = hero.querySelector('span');
            if (label)
                label.textContent = settings.cup ? tr('dice.rollFor', { name: name(sel) }) : tr('dice.roll');
        }
        function pick(i) { sel = i; syncChips(); }
        function trayRoll(rs) {
            return rs.find((r) => r.id === trayId && r.values) ?? rs.filter((r) => r.values).at(-1);
        }
        function drawTray(a) {
            const r = trayRoll(pub());
            if (!r || !r.values) {
                const ghost = h('div', { class: `dc-dice dc-ghost n${settings.dice}`, attrs: { 'aria-hidden': 'true' } }, ...Array.from({ length: settings.dice }, () => h('span', { class: 'die' })));
                const spare = h('p', { class: 'dc-total dc-spare', attrs: { 'aria-hidden': 'true' } }, h('span', { text: tr('dice.total') }), h('strong', { text: '0' }));
                const empty = h('p', { class: 'muted dc-by', text: tr('dice.empty') });
                if (settings.dice > 1)
                    tray.replaceChildren(ghost, spare, empty);
                else
                    tray.replaceChildren(ghost, empty);
                return;
            }
            const row = diceRow(r.values, a === 'tumble');
            let top = row;
            if (a === 'lift') {
                const cup = h('span', { class: 'dc-cup anim-cup-lift', attrs: { 'aria-hidden': 'true' } }, icon('cup'));
                cup.addEventListener('animationend', () => cup.remove());
                top = h('div', { class: 'dc-cupwrap' }, row, cup);
            }
            const total = h('strong', { text: String(sum(r.values)) });
            if (a) {
                total.classList.add('anim-pop');
                total.style.animationDelay = a === 'tumble'
                    ? `calc(var(--dur-tap) * ${r.values.length - 1} + var(--dur-reveal))`
                    : 'var(--dur-reveal)';
            }
            const by = h('p', { class: 'dc-by', text: tr('dice.shown', { name: name(ids.indexOf(r.by)) }) });
            if (r.values.length > 1)
                tray.replaceChildren(top, h('p', { class: 'dc-total' }, h('span', { text: tr('dice.total') }), total), by);
            else
                tray.replaceChildren(top, by);
        }
        function drawList(newId) {
            const rs = pub().reverse();
            list.replaceChildren(...rs.map((r) => {
                const i = ids.indexOf(r.by);
                const body = r.values
                    ? [h('span', { class: 'dc-mini' }, ...r.values.map((v) => die(v, { small: true }))),
                        r.values.length > 1 ? h('strong', { class: 'dc-sum', text: tr('dice.sum', { sum: sum(r.values) }) }) : null]
                    : [h('span', { class: 'dc-hid' }, icon('cup'), h('span', { text: r.count === 1 ? tr('dice.hiddenOne') : tr('dice.hidden', { count: r.count }) })),
                        button(tr('dice.lift'), () => askLift(i), { variant: 'ghost', cls: 'dc-lift' })];
                return h('li', { class: `dc-row${r.id === newId ? ' anim-slide-up' : ''}` }, playerPill(name(i), i), ...body);
            }));
            clear.hidden = rs.length === 0;
        }
        function heroAct() {
            if (settings.cup) {
                handover(host, name(sel), () => cupScreen(sel));
                return;
            }
            room.dispatch(ids[sel], { type: 'roll' });
            save();
            const r = pub().at(-1);
            if (!r)
                return;
            trayId = r.id;
            sel = after(sel);
            syncChips();
            drawTray('tumble');
            drawList(r.id);
            sayRoll(r);
            buzz();
        }
        function askLift(i) {
            const s = sheet({
                title: tr('dice.liftAsk', { name: name(i) }), body: [],
                actions: [
                    button(tr('dice.show'), () => { s.close(); lift(i); }, { variant: 'accent', icon: 'eye' }),
                    button(tr('common.cancel'), () => s.close(), { variant: 'ghost' }),
                ],
            });
        }
        function lift(i) {
            const hid = pub().filter((r) => r.by === ids[i] && !r.revealed).at(-1);
            if (!hid)
                return;
            room.dispatch(ids[i], { type: 'reveal' });
            save();
            trayId = hid.id;
            drawTray('lift');
            drawList(null);
            tray.focus({ preventScroll: true });
            const r = pub().find((x) => x.id === hid.id);
            if (r)
                sayRoll(r);
        }
        function askClear() {
            const s = sheet({
                title: tr('dice.clearAsk'), body: [h('p', { text: tr('dice.clearBody') })],
                actions: [
                    button(tr('dice.clearYes'), () => {
                        s.close();
                        room.dispatchAsHost({ type: 'clear' });
                        save();
                        trayId = null;
                        drawTray(null);
                        drawList(null);
                        tray.focus({ preventScroll: true });
                    }, { variant: 'danger', icon: 'trash' }),
                    button(tr('common.cancel'), () => s.close(), { variant: 'ghost' }),
                ],
            });
            s.el.querySelector('.sheet-actions button.ghost')?.focus();
        }
        const wide = globalThis.matchMedia?.('(min-width: 1024px)').matches;
        show(host, screen({
            title: tr('game.dice.title'), onBack: io.exit, backKey: 'play.exit', help: 'dice',
            layout: wide ? 'stage' : 'table', cls: 'dc',
            main: [h('h2', { class: 'dc-label', text: tr('dice.whoRolls'), attrs: { id: 'dc-who' } }), group, tray],
            side: [h('h2', { class: 'dc-label', text: tr('dice.history') }), list, clear,
                h('p', { class: 'muted desk-only dc-keys', text: tr('shell.keysGame', { keys: tr('dice.keys') }) })],
            actions: [hero],
        }));
        syncChips();
        drawTray(anim);
        drawList(null);
        for (const k of ['r', 'R'])
            onKey(k, () => hero.click());
        for (const k of ['l', 'L'])
            onKey(k, () => { if (pub().some((r) => r.by === ids[sel] && !r.revealed))
                askLift(sel); });
        for (let k = 1; k <= Math.min(9, n); k++)
            onKey(String(k), () => pick(k - 1));
    }
    function cupScreen(i) {
        const id = ids[i];
        let tumble = false;
        const roll = () => { room.dispatch(id, { type: 'roll' }); save(); tumble = true; buzz(); };
        if (!room.view(id).me.cup)
            roll();
        const render = () => {
            const v = room.view(id).me.cup ?? [];
            const row = diceRow(v, tumble);
            tumble = false;
            return h('div', { class: 'dc-secret' }, row, v.length > 1 ? h('p', { class: 'dc-ctotal', text: tr('dice.sum', { sum: sum(v) }) }) : null);
        };
        const card = secretCard(render, { caption: tr('dice.onlyYou', { name: name(i) }) });
        const again = () => { roll(); card.reveal(); };
        const reveal = () => {
            const hid = room.view(id).rolls.filter((r) => r.by === id && !r.revealed).at(-1);
            room.dispatch(id, { type: 'reveal' });
            save();
            trayId = hid?.id ?? null;
            sel = after(i);
            table('lift');
            const r = pub().find((x) => x.id === trayId);
            if (r)
                sayRoll(r);
        };
        const hide = () => { sel = after(i); table(null); };
        show(host, screen({
            title: tr('dice.cupTitle'), onBack: io.exit, backKey: 'play.exit', help: 'dice', layout: 'single', cls: 'dc',
            main: [card.el, button(tr('dice.rollAgain'), again, { variant: 'ghost', icon: 'restart', cls: 'dc-again' })],
            actions: [
                button(tr('dice.reveal'), reveal, { variant: 'accent', big: true, icon: 'eye' }),
                button(tr('dice.hide'), hide, { variant: 'primary', big: true, icon: 'eye-off', primaryKey: true }),
            ],
        }));
        const live = (fn) => () => { if (!card.isHidden())
            fn(); };
        onPrimary(live(hide));
        for (const k of ['s', 'S'])
            onKey(k, live(reveal));
        for (const k of ['r', 'R'])
            onKey(k, live(again));
    }
    table();
}
export const diceUI = {
    id: 'dice', titleKey: 'game.dice.title', descriptionKey: 'game.dice.description',
    min: dice.minPlayers, max: dice.maxPlayers, defaultPlayers: 2, settings: settingsForm, play,
};
