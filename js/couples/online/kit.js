import { h, show } from "../../ui/dom.js";
import { announce } from "../../ui/kit/live.js";
import { button, iconBtn } from "../../ui/kit/controls.js";
import { screen } from "../../ui/shell/layout.js";
import { L, strings } from "../ui/i18n.js";
import { COUPLES_MODE } from "../../ui/build-info.js";
import { shownName } from "./animal-ui.js";
const pauseBtn = (label, onClick) => {
    const b = h('button', { class: 'icon-btn ghost cp-on-pause', attrs: { type: 'button', 'aria-label': label, title: label }, on: { click: onClick } });
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    for (const [k, v] of Object.entries({ class: 'ic', viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', focusable: 'false' }))
        svg.setAttribute(k, v);
    for (const x of [6, 14]) {
        const r = document.createElementNS(ns, 'rect');
        for (const [k, v] of Object.entries({ x, y: 5, width: 4, height: 14, rx: 1 }))
            r.setAttribute(k, String(v));
        svg.append(r);
    }
    b.append(svg);
    return b;
};
const kb = strings({ hide: ['Hide', '隱藏'], pause: ['Pause', '暫停'] });
import { toast } from "../../ui/kit/toast.js";
export const k = strings({
    cool: ['Cool down', '降溫'],
    hint: ['Hint', '提示'],
    end: ['Finish', '結束'],
    ended: ['That was fun. See you next time.', '玩得開心，下次再玩。'],
    again: ['Back to the lobby', '回到大廳'],
    waitHost: ['The host can start a new round.', '由房主開始新一輪。'],
    yourTurn: ['Your turn', '輪到你'],
    theirTurn: ['Waiting for {name}', '等待{name}'],
    none: ['No card fits your limits.', '沒有符合你們界線的卡牌。'],
});
export async function guarded(load) {
    try {
        return await load();
    }
    catch {
        return null;
    }
}
export function coupleGame(o) {
    const stub = { id: o.id, minPlayers: 2, maxPlayers: 2 };
    const hintsOn = o.hints !== undefined;
    const plugin = (hintsOn && o.hints && o.plugin ? o.hints.withHints(o.plugin) : o.plugin);
    const actions = hintsOn ? [...o.actions, 'hint'] : o.actions;
    return {
        id: o.id,
        plugin: plugin ?? stub,
        defaultSettings: () => o.defaults,
        ...(o.settings ? { lobbySettings: o.settings } : {}),
        isAction: (i) => !!i && typeof i === 'object' && !Array.isArray(i) && actions.includes(String(i.type)),
        mount(host, first) {
            let io = first;
            let lastKey = '';
            let seenHint = -1;
            const draw = () => {
                if (!io.view)
                    return;
                const hv = io.view;
                if (hintsOn) {
                    const n = hv.hint?.n ?? 0;
                    if (seenHint >= 0 && hv.hint && n > seenHint)
                        void import("../ui/hint.js").then((m) => m.hintCard(L([hv.hint.en, hv.hint.zh]), true));
                    seenHint = n;
                }
                const key = JSON.stringify([io.view, io.isHost, io.pending]);
                if (key === lastKey)
                    return;
                lastKey = key;
                const busy = io.pending > 0;
                const f = o.render(io, busy);
                if (!f)
                    return;
                if (f.speak)
                    announce(f.speak);
                const foot = f.footer === false ? [] : [
                    hintsOn && o.hints && (hv.hintIds?.length ?? 0) > 0 ? button(k('hint'), () => {
                        const kit = o.hints;
                        void import("../ui/hint.js").then((m) => m.hintPicker(kit.hintCards(hv.hintIds ?? []), (c) => { io.send({ type: 'hint', id: c.id }); toast(m.hs('sent')); }));
                    }, { variant: 'ghost', cls: 'cp-hint', icon: 'star', disabled: busy }) : null,
                    f.cool === false || o.noCool || COUPLES_MODE === 'clean' ? null : button(k('cool'), () => io.send({ type: 'cool' }), { variant: 'ghost', cls: 'cp-cool', disabled: busy }),
                ];
                show(host, screen({
                    title: f.title, onBack: io.leave, backKey: 'online.leave', layout: 'single', cls: 'cp-forfeit cp-online cp-fill',
                    right: h('span', { class: 'row cp-on-tools' }, iconBtn('eye-off', kb('hide'), () => void import("../ui/kit.js").then((m) => m.hideNow()), 'cp-on-hide'), pauseBtn(kb('pause'), () => void import("../ui/kit.js").then((m) => m.pauseOverlay([shownName(io.players.find((p) => p.id === io.me)?.name ?? '')]))), iconBtn('users', f.title, io.openRoom, 'on-room')),
                    main: [...f.main.filter((x) => !!x), ...(f.footer !== false && !f.actions.some(Boolean) ? [h('p', { class: 'cp-waiting center', attrs: { 'aria-hidden': 'true' } }, h('i', {}), h('i', {}), h('i', {}))] : [])],
                    actions: [...f.actions, ...foot].filter((x) => !!x),
                }));
            };
            draw();
            return { update(next) { io = next; draw(); } };
        },
    };
}
export function endedFrame(title, io) {
    return { title, footer: false, main: [h('p', { class: 'center', text: k('ended') }), io.isHost ? null : h('p', { class: 'muted center', text: k('waitHost') })],
        actions: io.isHost ? [button(k('again'), () => io.backToLobby(), { variant: 'primary', big: true })] : [] };
}
export function choice(name, legend, values, cur, label, set) {
    return h('fieldset', {}, h('legend', { text: legend }), ...values.map((n) => h('label', { class: 'cp-check' }, h('input', { checked: n === cur, attrs: { type: 'radio', name, value: String(n) }, on: { change: () => set(n) } }), h('span', { text: label(n) }))));
}
