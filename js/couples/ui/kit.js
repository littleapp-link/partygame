import { h } from "../../ui/dom.js";
import { icon, svgEl } from "../../ui/kit/icon.js";
import { button } from "../../ui/kit/controls.js";
import { sheet } from "../../ui/kit/sheet.js";
import { createLocalRoom, restoreLocalRoom } from "../../engine/local.js";
import { tr } from "../../ui/prefs.js";
import { L, strings } from "./i18n.js";
import { lock } from "./state.js";
export const s = strings({
    pause: ['Pause', '暫停'],
    paused: ['Paused', '已暫停'],
    ready: ["{name}: I'm ready", '{name}：我準備好了'],
    limits: ['Change limits', '更改界線'],
    help: ['How to play', '玩法'],
    hide: ['Hide', '隱藏'],
    skipNote: ['Skip is always free.', '隨時可以跳過，沒有任何代價。'],
    limitsAsk: ['Change limits? You choose again for both of you.', '要更改界線嗎？你會再次為兩人一起選擇。'],
    cool: ['Cool down', '降溫'],
    hint: ['Hint', '提示'],
    go: ['Choose again', '重新選擇'],
    cancel: ['Cancel', '取消'],
});
export function hideNow() {
    lock();
    document.querySelectorAll('.cp-pause, .sheet-scrim').forEach((e) => e.remove());
    const app = document.getElementById('app');
    if (app) {
        app.inert = false;
        app.replaceChildren();
    }
    location.replace(`${location.pathname}${location.search}#/`);
}
export function winMoment(text) {
    const heart = svgEl('svg', { class: 'cp-wm-heart', viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', focusable: 'false' }, svgEl('path', { d: 'M12 20s-8-4.5-8-10.5A4.5 4.5 0 0112 7a4.5 4.5 0 018 2.5C20 15.5 12 20 12 20z' }));
    if (!text)
        return h('div', { class: 'cp-wm', attrs: { 'aria-hidden': 'true' } }, heart);
    return h('p', { class: 'cp-wm cp-wm-chip center' }, heart, h('span', { text }));
}
export function winFlash(stage) {
    stage.querySelector('.cp-wm-flash')?.remove();
    const heart = svgEl('svg', { class: 'cp-wm-heart', viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', focusable: 'false' }, svgEl('path', { d: 'M12 20s-8-4.5-8-10.5A4.5 4.5 0 0112 7a4.5 4.5 0 018 2.5C20 15.5 12 20 12 20z' }));
    const el = h('div', { class: 'cp-wm-flash', attrs: { 'aria-hidden': 'true' } }, h('div', { class: 'cp-wm cp-wm-big' }, heart));
    stage.append(el);
    window.setTimeout(() => el.remove(), 700);
}
export function pauseOverlay(names) {
    if (document.querySelector('.cp-pause'))
        return;
    window.dispatchEvent(new Event('blur'));
    const app = document.getElementById('app');
    const ready = new Set();
    const buttons = names.map((name, i) => button(s('ready', { name }), () => {
        ready.add(i);
        buttons[i].disabled = true;
        if (ready.size === names.length) {
            window.removeEventListener('keydown', block, true);
            box.remove();
            if (app)
                app.inert = false;
        }
    }, { big: true }));
    const box = h('div', { class: 'cp-pause', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': s('paused') } }, h('h2', { text: s('paused') }), ...buttons, button(s('hide'), hideNow, { variant: 'ghost', cls: 'cp-pause-hide' }));
    if (app)
        app.inert = true;
    function block(e) {
        if (!box.isConnected) {
            window.removeEventListener('keydown', block, true);
            return;
        }
        if (box.contains(e.target) || e.key === 'Tab')
            return;
        e.preventDefault();
        e.stopImmediatePropagation();
    }
    window.addEventListener('keydown', block, true);
    document.body.append(box);
    buttons[0]?.focus();
}
export function helpSheet(title, lines) {
    sheet({ title, body: [h('ul', {}, ...lines.map((l) => h('li', { text: L(l) }))), h('p', { class: 'muted', text: s('skipNote') })] });
}
export const pauseIcon = () => svgEl('svg', { class: 'ic', viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', focusable: 'false' }, svgEl('rect', { x: 6, y: 5, width: 4, height: 14, rx: 1 }), svgEl('rect', { x: 14, y: 5, width: 4, height: 14, rx: 1 }));
export function bar(o = {}) {
    const askLimits = () => {
        const sh = sheet({ title: s('limits'), body: [h('p', { text: s('limitsAsk') })], actions: [
                button(s('go'), () => { sh.close(); o.onLimits?.(); }, { variant: 'primary', big: true }),
                button(s('cancel'), () => sh.close(), { big: true }),
            ] });
    };
    const pauseIc = pauseIcon;
    const ib = (label, cls, onClick, ic) => {
        const b = h('button', { class: `icon-btn ghost ${cls}`, attrs: { type: 'button', 'aria-label': label, title: label }, on: { click: onClick } });
        b.append(ic);
        return b;
    };
    const named = (n) => icon(n);
    return h('nav', { class: 'cp-bar' }, o.title ? h('span', { class: 'cp-bar-title', text: o.title }) : null, o.names ? ib(s('pause'), 'cp-b-pause', () => pauseOverlay(o.names), pauseIc()) : null, o.onLimits ? ib(s('limits'), 'cp-b-limits', askLimits, named('settings')) : null, o.onHint ? ib(s('hint'), 'cp-b-hint', o.onHint, named('star')) : null, o.onCool ? ib(s('cool'), 'cp-b-cool', o.onCool, named('moon')) : null, o.online ? ib(tr('mode.online.title'), 'cp-b-online', () => { location.hash = '#/online?c=1'; }, named('users')) : null, o.help ? ib(s('help'), 'cp-b-help', o.help, named('help')) : null, button(s('hide'), hideNow, { variant: 'ghost', cls: 'cp-b-hide', icon: 'eye-off' }));
}
export function rail(title, names, firstHelp) {
    const pill = (n, i) => h('span', { class: `cp-rail-pill cp-rail-pill-${i}` }, h('span', { class: 'cp-rail-av', text: [...n][0]?.toUpperCase() ?? '' }), h('span', { class: 'cp-rail-nm', text: n }));
    return h('aside', { class: 'cp-rail', attrs: { 'aria-hidden': 'true' } }, h('strong', { class: 'cp-rail-title', text: title }), h('div', { class: 'cp-rail-pills' }, pill(names[0], 0), pill(names[1], 1)), h('p', { class: 'muted', text: firstHelp }), h('p', { class: 'muted cp-rail-note', text: s('skipNote') }));
}
export function cpRoom(plugin, io, settings) {
    let room;
    if (io.resume)
        room = restoreLocalRoom(plugin, io.resume);
    else {
        room = createLocalRoom(plugin, settings);
        for (const name of io.names)
            room.addPlayer(name);
        room.start();
    }
    const ids = room.players.map((p) => p.id);
    const save = () => io.save(room.snapshot());
    save();
    return {
        room, ids,
        nameOf: (id) => io.names[ids.indexOf(id)] ?? '',
        seatOf: (id) => ids.indexOf(id),
        view: (id = ids[0]) => room.view(id),
        act: (id, action) => { room.dispatch(id, action); save(); },
        host: (action) => { room.dispatchAsHost(action); save(); },
    };
}
