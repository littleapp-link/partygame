import { h, show } from "../../dom.js";
import { announce, button, die, iconBtn, loadStyle, playerPill, screen } from "../../kit.js";
import { tr } from "../../prefs.js";
import { dice, DEFAULT_SETTINGS } from "../../../games/dice/rules.js";
import { settingsForm } from "../dice.js";
const sum = (v) => v.reduce((a, b) => a + b, 0);
function row(values, count) {
    return h('div', { class: `dc-dice n${count}` }, ...(values ?? Array(count).fill(0)).map((v) => (values ? die(v) : h('span', { class: 'dc-cup', text: '?', attrs: { 'aria-hidden': 'true' } }))));
}
export const diceOnline = {
    id: 'dice',
    plugin: dice,
    defaultSettings: () => ({ ...DEFAULT_SETTINGS }),
    lobbySettings: () => settingsForm(),
    isAction: (i) => !!i && typeof i === 'object' && !Array.isArray(i) && ['roll', 'reveal', 'clear'].includes(String(i.type)),
    mount(host, first) {
        void loadStyle('css/dice.css');
        let last = '';
        let seen = first.view.rolls.at(-1)?.id ?? 0;
        const draw = (io) => {
            const v = io.view;
            const key = JSON.stringify([v, io.isHost, io.pending]);
            if (key === last)
                return;
            last = key;
            const busy = io.pending > 0;
            const nameOf = (id) => v.players.find((p) => p.id === id)?.name ?? '';
            const seat = (id) => Math.max(0, v.players.findIndex((p) => p.id === id));
            const newest = v.rolls.at(-1);
            if (newest && newest.id !== seen) {
                seen = newest.id;
                if (newest.values)
                    announce(tr('dice.rollLive', { name: nameOf(newest.by), values: newest.values.join(tr('dice.valueSep')), sum: sum(newest.values) }));
            }
            const mine = v.me.cup;
            const open = [...v.rolls].reverse().find((r) => r.revealed && r.values);
            const tray = open?.values
                ? h('section', { class: 'dc-tray stack' }, h('p', { class: 'center', text: tr('dice.shown', { name: nameOf(open.by) }) }), row(open.values, open.values.length), h('p', { class: 'center', text: tr('dice.sum', { sum: sum(open.values) }) }))
                : mine ? null : h('p', { class: 'muted center', text: tr('dice.empty') });
            const cup = mine ? h('section', { class: 'card stack dc-cup-card' }, h('h2', { text: tr('dice.cupTitle') }), row(mine, mine.length), h('p', { class: 'center', text: tr('dice.sum', { sum: sum(mine) }) })) : null;
            const hidden = v.rolls.filter((r) => !r.revealed && r.by !== v.me.id);
            const history = v.rolls.length ? h('ol', { class: 'dc-hist on-list', attrs: { 'aria-label': tr('dice.history') } }, ...[...v.rolls].reverse().slice(0, 8).map((r) => h('li', { class: 'row' }, playerPill(nameOf(r.by), seat(r.by)), r.values ? h('span', { class: 'row dc-hist-dice' }, ...r.values.map((x) => die(x, { small: true })), h('span', { class: 'muted', text: `= ${sum(r.values)}` }))
                : h('span', { class: 'muted', text: r.count === 1 ? tr('dice.hiddenOne') : tr('dice.hidden', { count: r.count }) })))) : null;
            void hidden;
            show(host, screen({
                title: tr('game.dice.title'), onBack: () => io.leave(), backKey: 'online.leave', right: iconBtn('users', tr('online.roomMenu'), () => io.openRoom(), 'dc-room'),
                layout: 'single', cls: 'dc-online',
                main: [tray, cup, history].filter((x) => !!x),
                actions: [
                    button(mine ? tr('dice.rollAgain') : tr('dice.roll'), () => { const b = host.querySelector('.dc-roll'); if (b) {
                        b.disabled = true;
                        b.setAttribute('aria-busy', 'true');
                    } io.send({ type: 'roll' }); }, { variant: 'primary', big: true, icon: 'dice', primaryKey: true, cls: 'dc-roll', disabled: busy }),
                    mine ? button(tr('dice.reveal'), () => io.send({ type: 'reveal' }), { cls: 'dc-reveal', disabled: busy }) : null,
                    io.isHost && v.rolls.length ? button(tr('dice.clear'), () => io.hostDispatch({ type: 'clear' }), { variant: 'ghost', cls: 'dc-clear', disabled: busy }) : null,
                ].filter((x) => !!x),
            }));
        };
        draw(first);
        return { update: draw };
    },
};
