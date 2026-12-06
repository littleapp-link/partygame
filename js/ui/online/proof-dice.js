import { h, show } from "../dom.js";
import { tr } from "../prefs.js";
import { button, iconBtn } from "../kit/controls.js";
import { die } from "../kit/die.js";
import { announce } from "../kit/live.js";
import { screen } from "../shell/layout.js";
import { playerPill } from "../kit/controls.js";
import { dice } from "../../games/dice/rules.js";
const SETTINGS = { dice: 2, sides: 6, cup: false };
const ACTIONS = new Set(['roll', 'reveal', 'clear']);
function render(host, io, lastAnnounced) {
    const v = io.view;
    const seatOf = (id) => Math.max(0, v.players.findIndex((p) => p.id === id));
    const nameOf = (id) => v.players.find((p) => p.id === id)?.name ?? '?';
    const rolls = [...v.rolls].reverse();
    const last = rolls[0];
    if (last && last.id !== lastAnnounced.id && last.values) {
        lastAnnounced.id = last.id;
        announce(tr('online.dice.rolled', { name: nameOf(last.by), total: last.values.reduce((a, b) => a + b, 0) }));
    }
    const hero = last && last.values
        ? h('div', { class: 'card stack center od-last' }, playerPill(nameOf(last.by), seatOf(last.by)), h('div', { class: 'dice' }, ...last.values.map((n) => die(n))), h('p', { class: 'od-total', text: tr('online.dice.total', { total: last.values.reduce((a, b) => a + b, 0) }) }))
        : h('p', { class: 'muted center', text: tr('online.dice.empty') });
    const hist = h('ol', { class: 'list od-hist', attrs: { 'aria-label': tr('online.dice.history') } }, ...rolls.map((r) => h('li', { class: 'row between' }, playerPill(nameOf(r.by), seatOf(r.by)), h('span', { class: 'od-vals', text: r.values ? r.values.join(' + ') : '' }))));
    const roll = button(io.pending > 0 ? tr('online.sending') : tr('online.dice.roll'), () => io.send({ type: 'roll' }), { variant: 'primary', big: true, icon: 'dice', primaryKey: true, cls: 'od-roll' });
    roll.dataset.fid = 'roll';
    const acts = [roll];
    if (io.isHost) {
        const clear = button(tr('online.dice.clear'), () => io.hostDispatch({ type: 'clear' }), { variant: 'ghost', icon: 'trash', cls: 'od-clear' });
        const lobby = button(tr('online.backToLobby'), () => io.backToLobby(), { variant: 'ghost', icon: 'users', cls: 'od-lobby' });
        clear.dataset.fid = 'clear';
        lobby.dataset.fid = 'lobby';
        acts.push(clear, lobby);
    }
    const roomBtn = iconBtn('users', tr('online.roomMenu'), io.openRoom, 'od-room');
    roomBtn.dataset.fid = 'room';
    const keep = host.querySelector('.scr') !== null && host.querySelector('.od-screen') !== null;
    const scr = screen({
        title: tr('game.dice.title'), onBack: io.leave, backKey: 'online.leave', cls: 'od-screen', layout: 'table',
        right: roomBtn,
        main: [hero], side: [h('h2', { text: tr('online.dice.history') }), hist], actions: acts,
    });
    if (keep) {
        const fid = document.activeElement?.dataset?.fid;
        host.replaceChildren(scr);
        if (fid)
            host.querySelector(`[data-fid="${fid}"]`)?.focus({ preventScroll: true });
    }
    else
        show(host, scr);
}
export const proofDiceOnline = {
    id: 'dice',
    plugin: dice,
    defaultSettings: () => SETTINGS,
    isAction: (x) => typeof x === 'object' && x !== null && !Array.isArray(x) && ACTIONS.has(String(x.type)),
    mount(host, io) {
        const last = { id: [...io.view.rolls].reverse()[0]?.id ?? 0 };
        render(host, io, last);
        return { update: (next) => render(host, next, last) };
    },
};
