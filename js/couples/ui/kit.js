import { h } from "../../ui/dom.js";
import { button, iconBtn } from "../../ui/kit/controls.js";
import { sheet } from "../../ui/kit/sheet.js";
import { createLocalRoom, restoreLocalRoom } from "../../engine/local.js";
import { L, strings } from "./i18n.js";
import { clearSession, setHidden } from "./state.js";
export const s = strings({
    pause: ['Pause', '暫停'],
    paused: ['Paused', '已暫停'],
    ready: ["{name}: I'm ready", '{name}：我準備好了'],
    limits: ['Change limits', '更改界線'],
    help: ['How to play', '玩法'],
    hide: ['Hide', '隱藏'],
    skipNote: ['Skip is always free.', '隨時可以跳過，沒有任何代價。'],
    limitsAsk: ['Change limits? You each choose again, in private.', '要更改界線嗎？兩人會再次各自私下選擇。'],
    go: ['Choose again', '重新選擇'],
    cancel: ['Cancel', '取消'],
});
export function hideNow() {
    clearSession();
    setHidden(true);
    document.querySelectorAll('.cp-pause, .sheet-scrim').forEach((e) => e.remove());
    const app = document.getElementById('app');
    if (app) {
        app.inert = false;
        app.replaceChildren();
    }
    location.replace(`${location.pathname}${location.search}#/`);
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
        if (ready.size === 2) {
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
export function bar(o = {}) {
    const askLimits = () => {
        const sh = sheet({ title: s('limits'), body: [h('p', { text: s('limitsAsk') })], actions: [
                button(s('go'), () => { sh.close(); o.onLimits?.(); }, { variant: 'primary', big: true }),
                button(s('cancel'), () => sh.close(), { big: true }),
            ] });
    };
    return h('nav', { class: 'cp-bar' }, o.names ? button(s('pause'), () => pauseOverlay(o.names), { cls: 'cp-b-pause' }) : null, o.onLimits ? button(s('limits'), askLimits, { cls: 'cp-b-limits' }) : null, o.help ? iconBtn('help', s('help'), o.help, 'cp-b-help') : null, button(s('hide'), hideNow, { variant: 'ghost', cls: 'cp-b-hide' }));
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
