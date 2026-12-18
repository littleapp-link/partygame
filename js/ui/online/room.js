import { h, show } from "../dom.js";
import { tr } from "../prefs.js";
import { button, chip, iconBtn, playerPill } from "../kit/controls.js";
import { icon } from "../kit/icon.js";
import { sheet } from "../kit/sheet.js";
import { toast } from "../kit/toast.js";
import { announce } from "../kit/live.js";
import { screen } from "../shell/layout.js";
import { createRemoteBackend, errorKey, toApiError } from "../../net/api.js";
import { buildRoomLink, parseRoomLink } from "../../net/room-link.js";
import { getName, getRecord, putRecord, setName, allowLocal } from "./store.js";
import { onlineGameById } from "./games.js";
import { createSession } from "./session.js";
import { copyText } from "./clip.js";
let current = null;
let banner = null;
let epoch = 0;
export function stopRoom() {
    epoch += 1;
    current?.stop();
    current = null;
    setBanner(null);
}
const goHome = () => { location.hash = '#/'; };
const siteUrl = () => location.origin + location.pathname;
export function roomLinkFor(r) {
    return buildRoomLink(siteUrl(), r, { allowLocal: allowLocal() });
}
function errorScreen(app, live, key, extra) {
    if (!live())
        return;
    show(app, screen({
        title: tr('online.title'), onBack: goHome, backKey: 'play.home', layout: 'single', cls: 'online-gone',
        main: [h('div', { class: 'card stack center' }, icon('wifi-off'), h('p', { class: 'err-msg', text: tr(key), attrs: { role: 'alert' } }))],
        actions: [...(extra ? [extra] : []), button(tr('play.home'), goHome, { variant: extra ? 'ghost' : 'primary', big: true, icon: 'home' })],
    }));
}
export async function openRoom(app) {
    stopRoom();
    const my = epoch;
    const live = () => my === epoch;
    const link = parseRoomLink(location.href, { allowLocal: allowLocal() });
    if (!link.ok) {
        errorScreen(app, live, errorKey(link.error));
        return;
    }
    const rec = getRecord(link.roomId, link.backendUrl);
    if (rec) {
        await enter(app, rec, live);
        return;
    }
    joinForm(app, link, live);
}
function joinForm(app, link, live) {
    const backend = createRemoteBackend(link.backendUrl);
    const err = h('p', { class: 'err', attrs: { role: 'alert' } });
    const name = h('input', { value: getName(), attrs: { type: 'text', maxlength: '24', autocomplete: 'nickname', enterkeyhint: 'next', class: 'on-name', 'aria-describedby': 'on-name-hint' } });
    const pin = h('input', { attrs: { type: 'text', inputmode: 'numeric', maxlength: '32', autocomplete: 'off', class: 'on-pin' } });
    const pinField = h('label', { class: 'field', attrs: { hidden: '' } }, h('span', { text: tr('online.pin') }), pin);
    let busy = false;
    const go = button(tr('online.join'), () => void submit(), { variant: 'primary', big: true, icon: 'play', primaryKey: true, cls: 'on-join' });
    async function submit() {
        if (busy)
            return;
        const n = name.value.trim();
        if (!n) {
            err.textContent = tr('error.BAD_NAME');
            name.focus();
            return;
        }
        busy = true;
        go.disabled = true;
        err.textContent = tr('online.joining');
        let rec;
        try {
            const p = pin.value.trim();
            const d = await backend.join({ roomId: link.roomId, joinToken: link.joinToken, name: n, ...(p ? { pin: p } : {}) });
            rec = { ...link, playerId: d.playerId, playerToken: d.playerToken, hostToken: null, name: n, game: '', at: Date.now() };
            putRecord(rec);
            setName(n);
        }
        catch (e) {
            if (!live())
                return;
            const code = toApiError(e).code;
            busy = false;
            go.disabled = false;
            if (code === 'PIN_REQUIRED' || code === 'PIN_WRONG') {
                pinField.hidden = false;
                pin.focus();
            }
            err.textContent = tr(errorKey(code));
            return;
        }
        if (live())
            await enter(app, rec, live);
    }
    for (const i of [name, pin])
        i.addEventListener('keydown', (e) => { if (e.key === 'Enter') {
            e.preventDefault();
            void submit();
        } });
    show(app, screen({
        title: tr('online.joinTitle', { code: link.roomId }), onBack: goHome, backKey: 'play.home', layout: 'single', cls: 'online-join',
        main: [h('div', { class: 'card stack' }, h('p', { text: tr('online.joinIntro') }), h('label', { class: 'field' }, h('span', { text: tr('online.yourName') }), name), h('p', { class: 'muted', text: tr('online.nameHint'), attrs: { id: 'on-name-hint' } }), pinField, err)],
        actions: [go],
    }));
    if (!name.value)
        name.focus();
}
const connecting = (code, onBack) => screen({
    title: tr('online.roomCode', { code }), onBack, backKey: onBack === goHome ? 'play.home' : 'online.leave', layout: 'single',
    main: [h('p', { class: 'muted center on-connecting', text: tr('online.connecting'), attrs: { role: 'status' } })],
});
function claimInfo(st) {
    if (st.claiming)
        return { label: tr('online.claiming'), disabled: true };
    const left = st.claimAt - Date.now();
    if (left > 0)
        return { label: tr('online.claimIn', { min: Math.max(1, Math.ceil(left / 60000)) }), disabled: true };
    return { label: tr('online.takeOver'), disabled: false };
}
async function enter(app, rec0, live) {
    if (!live())
        return;
    const rec = { ...rec0 };
    const backend = createRemoteBackend(rec.backendUrl);
    show(app, connecting(rec.roomId, goHome));
    if (!rec.game) {
        try {
            const d = await backend.poll({ roomId: rec.roomId, token: rec.playerToken, sinceVersion: -1 });
            rec.game = d.game ?? '';
        }
        catch (e) {
            errorScreen(app, live, toApiError(e).i18nKey);
            return;
        }
        if (rec.game)
            putRecord(rec);
        if (!live())
            return;
    }
    const entry = onlineGameById(rec.game);
    if (!entry) {
        errorScreen(app, live, 'online.unknownGame');
        return;
    }
    let game;
    try {
        game = await entry.load();
    }
    catch {
        errorScreen(app, live, 'play.error');
        return;
    }
    if (!live())
        return;
    const link = roomLinkFor(rec);
    let gameScreen = null;
    let lastPhase = '';
    let roomSheet = null;
    let lobbyUi = null;
    let settingsForm = null;
    const s = createSession(backend, rec, game, {
        onState: (st) => { if (live())
            draw(st); },
        onNotice: (kind, code) => {
            if (!live())
                return;
            if (kind === 'error')
                toast(tr(errorKey(code ?? 'SERVER_ERROR')), { icon: code === 'NETWORK' || code === 'TIMEOUT' ? 'wifi-off' : 'help' });
            else if (kind === 'demoted')
                toast(tr('online.demoted'), { icon: 'crown' });
            else if (kind === 'promoted')
                toast(tr('online.promoted'), { icon: 'crown' });
            else if (kind === 'cantResume')
                toast(tr('online.cantResume'), { icon: 'restart' });
            else if (kind === 'left') {
                stopRoom();
                goHome();
            }
        },
    });
    current = s;
    const playersOf = (st) => {
        const list = [...st.players].sort((a, b) => (a.id === st.hostId ? -1 : b.id === st.hostId ? 1 : 0));
        return list.map((p, i) => ({ id: p.id, name: p.name, seat: i, isHost: p.id === st.hostId }));
    };
    const askLeave = () => {
        const sh = sheet({
            title: tr('online.leaveTitle'),
            body: [h('p', { text: tr(s.state.role === 'host' ? 'online.leaveBodyHost' : 'online.leaveBody') })],
            actions: [
                button(tr('online.stay'), () => sh.close(), { variant: 'primary' }),
                button(tr('online.leave'), () => { sh.close(); void s.leave(); }, { variant: 'danger', cls: 'on-leave-yes' }),
            ],
        });
        sh.el.querySelector('.sheet-actions button')?.focus();
    };
    const claimButton = (st) => {
        const c = claimInfo(st);
        const b = button(c.label, () => { roomSheet?.sheet.close(); void s.claimHost(); }, { icon: 'crown', cls: 'on-claim', disabled: c.disabled });
        return b;
    };
    const openRoomSheet = () => {
        const st = s.state;
        const body = [
            shareBlock(rec.roomId, link),
            h('h3', { text: tr('online.playersCount', { count: st.players.length }) }),
            playerList(playersOf(st), st.me),
        ];
        const acts = [];
        let claim = null;
        if (st.role === 'player') {
            body.push(h('p', { class: 'muted', text: tr('online.takeOverHint') }));
            claim = claimButton(st);
            acts.push(claim);
        }
        acts.push(button(tr('online.leave'), () => { roomSheet?.sheet.close(); askLeave(); }, { variant: 'danger', icon: 'close' }));
        const sh = sheet({ title: tr('online.roomCode', { code: rec.roomId }), body, actions: acts, onClose: () => { roomSheet = null; } });
        roomSheet = { sheet: sh, claim };
    };
    const refreshSheet = (st) => {
        const c = roomSheet?.claim;
        if (!c)
            return;
        if (st.role !== 'player') {
            roomSheet?.sheet.close();
            return;
        }
        const info = claimInfo(st);
        const label = c.querySelector('span');
        if (label && label.textContent !== info.label)
            label.textContent = info.label;
        if (c.disabled !== info.disabled)
            c.disabled = info.disabled;
    };
    const io = (st) => ({
        me: st.me, isHost: st.role === 'host', players: playersOf(st), view: st.view, pending: st.pending,
        send: (a) => s.send(a), hostDispatch: (a) => s.hostDispatch(a), backToLobby: () => void s.backToLobby(),
        openRoom: openRoomSheet, leave: askLeave,
    });
    function draw(st) {
        drawBanner(st, s);
        refreshSheet(st);
        if (st.phase === 'gone') {
            gameScreen?.destroy?.();
            gameScreen = null;
            setBanner(null);
            const again = st.goneCode === 'BAD_TOKEN'
                ? button(tr('online.joinAgain'), () => { void openRoom(app); }, { variant: 'primary', big: true }) : undefined;
            errorScreen(app, live, st.goneCode === 'BAD_TOKEN' ? 'online.notInRoom' : st.goneCode === 'ROOM_NOT_FOUND' ? 'online.roomEnded' : errorKey(st.goneCode ?? 'SERVER_ERROR'), again);
            lastPhase = 'gone';
            return;
        }
        const phaseKey = st.phase === 'playing' ? (st.view !== null ? 'game' : 'watch') : st.phase;
        if (phaseKey === 'game') {
            lobbyUi = null;
            if (gameScreen && lastPhase === 'game')
                gameScreen.update(io(st));
            else {
                gameScreen = game.mount(app, io(st));
                announce(tr('online.started'));
            }
            lastPhase = phaseKey;
            return;
        }
        if (gameScreen) {
            gameScreen.destroy?.();
            gameScreen = null;
        }
        if (st.phase === 'connecting') {
            lobbyUi = null;
            if (lastPhase !== 'connecting')
                show(app, connecting(rec.roomId, askLeave));
        }
        else {
            const key = `${st.role}:${phaseKey}`;
            if (!lobbyUi || lobbyUi.key !== key || !lobbyUi.root.isConnected) {
                lobbyUi = buildLobby(key, st, phaseKey === 'watch');
                show(app, lobbyUi.root);
            }
            lobbyUi.update(st);
        }
        lastPhase = phaseKey;
    }
    function buildLobby(key, st, watching) {
        const host = st.role === 'host';
        const min = game.plugin.minPlayers;
        const form = host && !watching && game.lobbySettings ? (settingsForm ??= game.lobbySettings(Math.max(1, st.players.length))) : null;
        let formCount = -1;
        const startBtn = button(tr('online.start'), () => void s.hostStart(form ? form.get() : undefined), { variant: 'primary', big: true, icon: 'play', primaryKey: true, cls: 'on-start' });
        const status = h('p', { class: 'on-status', attrs: { role: 'status' } });
        const heading = h('h2');
        const list = h('div');
        const root = screen({
            title: tr('online.roomCode', { code: rec.roomId }), onBack: askLeave, backKey: 'online.leave', layout: 'table', cls: 'online-lobby',
            right: iconBtn('users', tr('online.roomMenu'), openRoomSheet, 'on-room'),
            main: [
                h('div', { class: 'card setup-intro' }, icon(entry.icon), h('div', {}, h('strong', { text: tr(entry.titleKey) }), h('p', { class: 'muted', text: host ? tr('online.youHost') : tr('online.youPlayer') }))),
                shareBlock(rec.roomId, link),
                ...(form ? [h('section', { class: 'card stack on-settings', attrs: { 'aria-label': tr('online.settings') } }, h('h2', { text: tr('online.settings') }), form.el)] : []),
                status,
            ],
            side: [heading, list],
            actions: host && !watching ? [startBtn] : [],
        });
        let listJson = '';
        return {
            key, root,
            update(now) {
                const players = playersOf(now);
                const text = watching ? tr('online.watching')
                    : host ? (players.length < min ? tr('online.needPlayers', { min }) : tr('online.readyToStart'))
                        : tr('online.waitHost');
                if (status.textContent !== text)
                    status.textContent = text;
                const count = tr('online.playersCount', { count: players.length });
                if (heading.textContent !== count)
                    heading.textContent = count;
                const json = JSON.stringify([players, now.me]);
                if (form && formCount !== players.length) {
                    formCount = players.length;
                    form.onCount?.(players.length);
                }
                if (json !== listJson) {
                    listJson = json;
                    list.replaceChildren(playerList(players, now.me));
                }
                const dis = !s.canStart();
                if (startBtn.disabled !== dis)
                    startBtn.disabled = dis;
            },
        };
    }
    s.start();
}
function shareBlock(code, link) {
    const input = h('input', { value: link, attrs: { type: 'text', readonly: '', class: 'share-link', 'aria-label': tr('online.linkLabel') } });
    input.addEventListener('focus', () => input.select());
    const copy = async () => {
        if (await copyText(link, input))
            toast(tr('online.copied'), { icon: 'check' });
        else
            toast(tr('online.copyFailed'));
    };
    const share = async () => {
        const nav = navigator;
        if (typeof nav.share === 'function') {
            try {
                await nav.share({ title: tr('app.title'), text: tr('online.shareText', { code }), url: link });
                return;
            }
            catch (e) {
                if (e?.name === 'AbortError')
                    return;
            }
        }
        await copy();
    };
    return h('section', { class: 'card stack on-share', attrs: { 'aria-label': tr('online.invite') } }, h('div', { class: 'row between' }, h('span', { class: 'muted', text: tr('online.codeLabel') }), h('span', {}, h('span', { class: 'on-code', text: code, attrs: { 'aria-hidden': 'true' } }), h('span', { class: 'sr', text: code.split('').join(' ') }))), input, h('div', { class: 'row' }, button(tr('online.share'), () => void share(), { icon: 'share', cls: 'on-share-btn' }), button(tr('online.copy'), () => void copy(), { variant: 'ghost', icon: 'copy', cls: 'on-copy' })), h('p', { class: 'muted', text: tr('online.inviteHint') }));
}
function playerList(players, me) {
    return h('ul', { class: 'list on-players' }, ...players.map((p) => h('li', { class: 'row between' }, playerPill(p.name, p.seat), h('span', { class: 'row' }, p.isHost ? chip(tr('online.hostTag'), { icon: 'crown' }) : null, p.id === me ? chip(tr('online.youTag')) : null))));
}
function setBanner(node) {
    if (!node) {
        banner?.remove();
        banner = null;
        bannerKey = '';
        document.body.classList.remove('has-banner');
        document.body.style.removeProperty('--on-banner-h');
        return;
    }
    if (!banner || !banner.isConnected) {
        banner = h('div', { class: 'on-banner-wrap' });
        document.body.append(banner);
    }
    banner.replaceChildren(node);
    document.body.classList.add('has-banner');
    const b = banner;
    requestAnimationFrame(() => { if (b.isConnected)
        document.body.style.setProperty('--on-banner-h', `${b.offsetHeight}px`); });
}
let bannerKey = '';
function drawBanner(st, s) {
    const c = claimInfo(st);
    const claim = () => button(c.label, () => void s.claimHost(), { variant: 'primary', icon: 'crown', cls: 'on-claim', disabled: c.disabled });
    let key = '';
    let node = null;
    if (st.phase === 'gone' || st.phase === 'connecting' && st.net === 'ok') {
        key = '';
    }
    else if (st.net !== 'ok') {
        const msg = st.net === 'offline'
            ? (st.pending > 0 ? tr('online.offlineQueued', { count: st.pending }) : tr('online.offline'))
            : (st.pending > 0 ? tr('online.reconnectingQueued', { count: st.pending }) : tr('online.reconnecting'));
        key = `net:${msg}`;
        node = h('div', { class: 'on-banner warn', attrs: { role: 'status' } }, icon('wifi-off'), h('span', { text: msg }));
    }
    else if (st.role === 'player' && st.hostId === null && st.players.length > 0) {
        key = `hostLeft:${c.label}:${c.disabled}`;
        node = h('div', { class: 'on-banner', attrs: { role: 'status' } }, icon('crown'), h('span', { text: tr('online.hostLeft') }), claim());
    }
    else if (st.role === 'player' && st.hostSlow) {
        key = `hostSlow:${c.label}:${c.disabled}`;
        node = h('div', { class: 'on-banner', attrs: { role: 'status' } }, icon('timer'), h('span', { text: tr('online.hostSlow') }), claim());
    }
    if (key === bannerKey)
        return;
    bannerKey = key;
    setBanner(node);
}
