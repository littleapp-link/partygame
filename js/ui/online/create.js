import { h, show } from "../dom.js";
import { tr } from "../prefs.js";
import { button, chip, iconBtn } from "../kit/controls.js";
import { icon } from "../kit/icon.js";
import { screen } from "../shell/layout.js";
import { createRemoteBackend, errorKey, toApiError } from "../../net/api.js";
import { getBackend, getName, putRecord, setName } from "./store.js";
import { onlineGameById, onlineGames } from "./games.js";
import { couplesLook, recentRoom } from "./entry.js";
import { COUPLES } from "../build-info.js";
const goHome = () => { location.hash = '#/'; };
async function capFor(id) {
    try {
        const g = await onlineGameById(id)?.load();
        const m = g?.plugin.maxPlayers;
        return m ? { maxPlayers: Math.max(2, Math.min(12, m)) } : {};
    }
    catch {
        return {};
    }
}
export function createRoomScreen(app) {
    const couplesMode = COUPLES && /[?&]c=1(&|$)/.test(location.hash);
    if (couplesMode)
        couplesLook();
    const home = () => { location.hash = couplesMode ? '#/p' : '#/'; };
    const backendUrl = getBackend();
    if (!backendUrl) {
        show(app, screen({
            title: tr('online.createTitle'), onBack: home, backKey: 'play.home', layout: 'single', cls: 'online-create',
            main: [h('div', { class: 'card stack' }, icon('wifi'), h('h2', { text: tr('online.needSetupTitle') }), h('p', { text: tr('online.needSetupBody') }))],
            actions: [button(tr('online.setupStart'), () => { location.hash = couplesMode ? '#/help/setup?c=1' : '#/help/setup'; }, { variant: 'primary', big: true, icon: 'settings', primaryKey: true, cls: 'on-to-setup' })],
        }));
        return;
    }
    const games = couplesMode ? [] : onlineGames().map((g) => ({ id: g.id, label: g.preview ? tr('online.previewName', { game: tr(g.titleKey) }) : tr(g.titleKey) }));
    const want = /[?&]g=([a-z0-9-]+)/.exec(location.hash)?.[1] ?? '';
    let picked = games.find((g) => g.id === want)?.id ?? games[0]?.id ?? '';
    let extra = null;
    const err = h('p', { class: 'err', attrs: { role: 'alert' } });
    const name = h('input', { value: getName(), attrs: { type: 'text', maxlength: '24', autocomplete: 'nickname', class: 'on-name' } });
    const nameField = h('label', { class: 'field' }, h('span', { text: tr('online.yourName') }), name);
    const pin = h('input', { attrs: { type: 'text', inputmode: 'numeric', maxlength: '32', autocomplete: 'off', class: 'on-pin', 'aria-describedby': 'on-pin-hint' } });
    const chips = h('div', { class: 'row on-games', attrs: { role: 'group', 'aria-label': tr('online.pickGame') } });
    const drawChips = () => {
        chips.replaceChildren(...games.map((g) => {
            const c = chip(g.label, { on: g.id === picked, onClick: () => { picked = g.id; drawChips(); } });
            c.dataset.game = g.id;
            return c;
        }));
        const cp = picked.startsWith('cp-') && !!extra;
        nameField.hidden = cp;
        if (extra)
            extra.fields.hidden = !cp;
    };
    nameField.hidden = couplesMode;
    drawChips();
    if (couplesMode)
        void import("../../couples/online/extra.js").then((m) => {
            const x = m.couplesExtra();
            if (!x) {
                location.hash = '#/online';
                return;
            }
            extra = x;
            games.push(...x.games);
            picked = games.find((g) => g.id === want)?.id ?? games[0]?.id ?? '';
            x.fields.hidden = true;
            nameField.after(x.fields);
            drawChips();
            go.disabled = false;
        }).catch(() => undefined);
    const recent = recentRoom(couplesMode);
    let busy = false;
    const go = button(tr('online.create'), () => void submit(), { variant: 'primary', big: true, icon: 'play', primaryKey: true, cls: 'on-create' });
    go.disabled = games.length === 0;
    async function submit() {
        if (busy || !picked)
            return;
        const cp = picked.startsWith('cp-') && !!extra;
        const n = cp ? extra?.name() ?? '' : name.value.trim();
        if (cp && !n) {
            err.textContent = extra?.error ?? '';
            return;
        }
        if (!n) {
            err.textContent = tr('error.BAD_NAME');
            name.focus();
            return;
        }
        busy = true;
        go.disabled = true;
        err.textContent = tr('online.creating');
        try {
            const p = pin.value.trim();
            const d = await createRemoteBackend(backendUrl).createRoom({ name: n, game: picked, ...(p ? { pin: p } : {}), ...(await capFor(picked)) });
            if (!cp)
                setName(n);
            putRecord({ roomId: d.roomId, joinToken: d.joinToken, backendUrl: backendUrl, playerId: d.playerId, playerToken: d.playerToken,
                hostToken: d.hostToken, name: n, game: picked, at: Date.now() });
            location.hash = `#/r/${d.roomId}/${d.joinToken}?b=${encodeURIComponent(backendUrl)}${cp ? '&c=1' : ''}`;
        }
        catch (e) {
            busy = false;
            go.disabled = false;
            err.textContent = tr(errorKey(toApiError(e).code));
        }
    }
    const hideBtn = couplesMode ? iconBtn('eye-off', tr('online.hide'), () => void import("../../couples/ui/kit.js").then((m) => m.hideNow()), 'cp-on-hide') : undefined;
    show(app, screen({
        title: tr('online.createTitle'), onBack: home, backKey: 'play.home', layout: 'single', cls: 'online-create', ...(hideBtn ? { right: hideBtn } : {}),
        main: [...(recent ? [button(tr('online.backTo', { code: recent.roomId }), () => { location.hash = `#/r/${recent.roomId}/${recent.joinToken}?b=${encodeURIComponent(recent.backendUrl)}${couplesMode ? '&c=1' : ''}`; }, { icon: 'restart', cls: 'on-rejoin' })] : []),
            h('div', { class: 'card stack' }, nameField, h('p', { class: 'muted on-create-hint', text: tr(couplesMode ? 'online.cpCreateHint' : 'online.createHint') }), couplesMode || games.length ? '' : h('p', { class: 'muted', text: tr('online.noGames') }), h('label', { class: 'field' }, h('span', { text: tr('online.pinOptional') }), pin), h('p', { class: 'muted', text: tr('online.pinHint'), attrs: { id: 'on-pin-hint' } }), err),
            h('p', { class: 'muted on-backend' }, icon('wifi'), h('span', { text: tr('online.usingBackend') }), ' ', h('a', { text: tr('online.changeBackend'), attrs: { href: couplesMode ? '#/help/setup?c=1' : '#/help/setup' } })),
        ],
        actions: [go],
    }));
}
