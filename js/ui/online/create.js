import { h, show } from "../dom.js";
import { tr } from "../prefs.js";
import { button, chip } from "../kit/controls.js";
import { icon } from "../kit/icon.js";
import { screen } from "../shell/layout.js";
import { createRemoteBackend, errorKey, toApiError } from "../../net/api.js";
import { getBackend, getName, putRecord, setName } from "./store.js";
import { onlineGames } from "./games.js";
const goHome = () => { location.hash = '#/'; };
export function createRoomScreen(app) {
    const backendUrl = getBackend();
    if (!backendUrl) {
        show(app, screen({
            title: tr('online.createTitle'), onBack: goHome, backKey: 'play.home', layout: 'single', cls: 'online-create',
            main: [h('div', { class: 'card stack' }, icon('wifi'), h('h2', { text: tr('online.needSetupTitle') }), h('p', { text: tr('online.needSetupBody') }))],
            actions: [button(tr('online.setupStart'), () => { location.hash = '#/help/setup'; }, { variant: 'primary', big: true, icon: 'settings', primaryKey: true, cls: 'on-to-setup' })],
        }));
        return;
    }
    const games = onlineGames();
    let picked = games[0]?.id ?? '';
    const err = h('p', { class: 'err', attrs: { role: 'alert' } });
    const name = h('input', { value: getName(), attrs: { type: 'text', maxlength: '24', autocomplete: 'nickname', class: 'on-name' } });
    const pin = h('input', { attrs: { type: 'text', inputmode: 'numeric', maxlength: '32', autocomplete: 'off', class: 'on-pin', 'aria-describedby': 'on-pin-hint' } });
    const chips = h('div', { class: 'row on-games', attrs: { role: 'group', 'aria-label': tr('online.pickGame') } });
    const drawChips = () => {
        chips.replaceChildren(...games.map((g) => {
            const c = chip(g.preview ? tr('online.previewName', { game: tr(g.titleKey) }) : tr(g.titleKey), { on: g.id === picked, onClick: () => { picked = g.id; drawChips(); } });
            c.dataset.game = g.id;
            return c;
        }));
    };
    drawChips();
    let busy = false;
    const go = button(tr('online.create'), () => void submit(), { variant: 'primary', big: true, icon: 'play', primaryKey: true, cls: 'on-create' });
    go.disabled = games.length === 0;
    async function submit() {
        if (busy || !picked)
            return;
        const n = name.value.trim();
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
            const d = await createRemoteBackend(backendUrl).createRoom({ name: n, game: picked, ...(p ? { pin: p } : {}) });
            setName(n);
            putRecord({ roomId: d.roomId, joinToken: d.joinToken, backendUrl: backendUrl, playerId: d.playerId, playerToken: d.playerToken,
                hostToken: d.hostToken, name: n, game: picked, at: Date.now() });
            location.hash = `#/r/${d.roomId}/${d.joinToken}?b=${encodeURIComponent(backendUrl)}`;
        }
        catch (e) {
            busy = false;
            go.disabled = false;
            err.textContent = tr(errorKey(toApiError(e).code));
        }
    }
    show(app, screen({
        title: tr('online.createTitle'), onBack: goHome, backKey: 'play.home', layout: 'single', cls: 'online-create',
        main: [h('div', { class: 'card stack' }, h('label', { class: 'field' }, h('span', { text: tr('online.yourName') }), name), h('h2', { text: tr('online.pickGame') }), games.length ? chips : h('p', { class: 'muted', text: tr('online.noGames') }), h('label', { class: 'field' }, h('span', { text: tr('online.pinOptional') }), pin), h('p', { class: 'muted', text: tr('online.pinHint'), attrs: { id: 'on-pin-hint' } }), err),
            h('p', { class: 'muted on-backend' }, icon('wifi'), h('span', { text: tr('online.usingBackend') }), ' ', h('a', { text: tr('online.changeBackend'), attrs: { href: '#/help/setup' } })),
        ],
        actions: [go],
    }));
}
