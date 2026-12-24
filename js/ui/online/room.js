import { h, show } from "../dom.js";
import { tr } from "../prefs.js";
import { button, chip, iconBtn, playerPill } from "../kit/controls.js";
import { icon } from "../kit/icon.js";
import { sheet } from "../kit/sheet.js";
import { toast, clearToasts } from "../kit/toast.js";
import { announce } from "../kit/live.js";
import { screen } from "../shell/layout.js";
import { createRemoteBackend, errorKey, toApiError } from "../../net/api.js";
import { buildRoomLink, parseRoomLink } from "../../net/room-link.js";
import { getName, getRecord, putRecord, setName, allowLocal } from "./store.js";
import { onlineGameById, onlineGames } from "./games.js";
import { createSession } from "./session.js";
import { copyText } from "./clip.js";
import { COUPLES } from "../build-info.js";
import { setBackGuard } from "./back-guard.js";
import { couplesLook } from "./entry.js";
let current = null;
let banner = null;
let epoch = 0;
export function stopRoom() {
    setBackGuard(null);
    epoch += 1;
    current?.stop();
    current = null;
    setBanner(null);
}
let homeHash = '#/';
let cpGuest = false;
let cpRoomNow = false;
let appRef = null;
const goHome = () => {
    setBackGuard(null);
    if (cpGuest && appRef) {
        const app = appRef;
        stopRoom();
        history.replaceState(null, '', location.hash);
        couplesLook();
        show(app, screen({ title: tr('online.title'), onBack: () => { cpGuest = false; location.hash = '#/'; }, backKey: 'play.home', layout: 'single', cls: 'online-left cp-online',
            main: [h('div', { class: 'card stack center' }, icon('users'), h('p', { text: tr('online.leftRoom') }))],
            actions: [button(tr('play.home'), () => { cpGuest = false; location.hash = '#/'; }, { variant: 'primary', big: true, icon: 'home', cls: 'on-left-home' })] }));
        return;
    }
    location.hash = homeHash;
};
function setHome(couplesRoom) {
    let on = false;
    try {
        on = COUPLES && couplesRoom && localStorage.getItem('pg.couples') === 'on';
    }
    catch { }
    homeHash = on ? '#/p' : '#/';
    cpGuest = COUPLES && couplesRoom && !on;
    cpRoomNow = COUPLES && couplesRoom;
}
const siteUrl = () => location.origin + location.pathname;
export function roomLinkFor(r) {
    return buildRoomLink(siteUrl(), r, { allowLocal: allowLocal() });
}
function errorScreen(app, live, key, extra, calm = false) {
    if (!live())
        return;
    show(app, screen({
        title: tr('online.title'), onBack: goHome, backKey: 'play.home', layout: 'single', cls: 'online-gone',
        main: [h('div', { class: 'card stack center' }, icon(calm ? 'users' : 'wifi-off'), h('p', { class: 'err-msg', text: tr(key), attrs: { role: 'alert' } }))],
        actions: calm ? [button(tr('play.home'), goHome, { variant: 'primary', big: true, icon: 'home' }), ...(extra ? [extra] : [])]
            : [...(extra ? [extra] : []), button(tr('play.home'), goHome, { variant: extra ? 'ghost' : 'primary', big: true, icon: 'home' })],
    }));
}
export async function openRoom(app, quiet = false) {
    stopRoom();
    appRef = app;
    const my = epoch;
    const live = () => my === epoch;
    setHome(/[?&]c=1(&|$)/.test(location.hash));
    const link = parseRoomLink(location.href, { allowLocal: allowLocal() });
    if (!link.ok) {
        errorScreen(app, live, errorKey(link.error));
        return;
    }
    const rec = getRecord(link.roomId, link.backendUrl);
    setHome((rec?.game ?? '').startsWith('cp-') || /[?&]c=1(&|$)/.test(location.hash));
    if (rec) {
        await enter(app, rec, live, quiet);
        return;
    }
    let fields = null;
    if (COUPLES && /[?&]c=1(&|$)/.test(location.hash)) {
        couplesLook();
        try {
            fields = (await import("../../couples/online/join-fields.js")).couplesJoinFields();
        }
        catch {
            fields = null;
        }
        if (!live())
            return;
    }
    joinForm(app, link, live, fields);
}
function joinForm(app, link, live, fields = null) {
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
        const n = fields ? fields.name() ?? '' : name.value.trim();
        if (!n) {
            err.textContent = fields ? fields.error : tr('error.BAD_NAME');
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
            if (!fields)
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
        main: [h('div', { class: 'card stack' }, h('p', { text: tr(fields ? 'online.cpJoinIntro' : 'online.joinIntro') }), ...(fields ? [fields.el] : [h('label', { class: 'field' }, h('span', { text: tr('online.yourName') }), name),
                h('p', { class: 'muted', text: tr('online.nameHint'), attrs: { id: 'on-name-hint' } })]), pinField, err)],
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
async function enter(app, rec0, live, quiet = false) {
    if (!live())
        return;
    const rec = { ...rec0 };
    const backend = createRemoteBackend(rec.backendUrl);
    if (!quiet)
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
    const cpRoom = COUPLES && rec.game.startsWith('cp-');
    if (cpRoom)
        couplesLook();
    const cpUi = cpRoom ? await import("../../couples/online/room-ui.js").then((m) => m.couplesRoomUi(rec.game)).catch(() => null) : null;
    if (!live())
        return;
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
    const link = roomLinkFor(rec) + (rec.game.startsWith('cp-') ? `&c=1${rec.hostToken ? `&a=${encodeURIComponent(rec.name)}` : ''}` : '');
    let gameScreen = null;
    let lastPhase = quiet ? 'connecting' : '';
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
            else if (kind === 'playerLeft' && !cpRoomNow)
                toast(tr('online.playerLeft', { name: code ?? '' }), { icon: 'users' });
            else if (kind === 'game' && code) {
                if (s.state.role !== 'host')
                    toast(tr('online.gameChanged'), { icon: 'play' });
                const saved = getRecord(rec.roomId, rec.backendUrl) ?? rec;
                putRecord({ ...saved, game: code, at: Date.now() });
                void openRoom(app, true);
            }
        },
    });
    current = s;
    const playersOf = (st) => {
        const list = [...st.players].sort((a, b) => (a.id === st.hostId ? -1 : b.id === st.hostId ? 1 : 0));
        return list.map((p, i) => ({ id: p.id, name: cpUi ? cpUi.name(p.name) : p.name, raw: p.name, seat: i, isHost: p.id === st.hostId }));
    };
    const roomHash = location.hash;
    setBackGuard((hash) => {
        if (!live() || hash === roomHash)
            return false;
        if (hash.split('?')[0] === roomHash.split('?')[0])
            return false;
        history.pushState(null, '', roomHash);
        askLeave();
        return true;
    });
    const st0 = history.state;
    if (!st0?.pgRoom) {
        history.replaceState({ pgBase: 1 }, '', roomHash);
        history.pushState({ pgRoom: 1 }, '', roomHash);
    }
    const onPop = (e) => {
        if (!live()) {
            window.removeEventListener('popstate', onPop);
            return;
        }
        if (e.state?.pgBase && location.hash === roomHash) {
            history.pushState({ pgRoom: 1 }, '', roomHash);
            askLeave();
        }
    };
    window.addEventListener('popstate', onPop);
    const askLeave = () => {
        const sh = sheet({
            title: tr('online.leaveTitle'),
            body: [h('p', { text: tr(s.state.role === 'host' ? 'online.leaveBodyHost' : 'online.leaveBody') })],
            actions: [
                button(tr('online.stay'), () => sh.close(), { variant: 'primary', cls: 'on-leave-no' }),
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
    const askRemove = (p) => {
        const sh = sheet({ title: tr('online.remove', { name: p.name }), body: [h('p', { text: tr('online.removeAsk', { name: p.name }) })], actions: [
                button(tr('online.keep'), () => sh.close(), { variant: 'ghost' }),
                button(tr('online.removeYes'), () => { sh.close(); void s.hostKick(p.id); }, { variant: 'danger', cls: 'on-remove-yes' }),
            ] });
    };
    const openRoomSheet = () => {
        const st = s.state;
        const body = [
            shareBlock(rec.roomId, link, !!cpUi),
            h('h3', { text: tr('online.playersCount', { count: st.players.length }) }),
            playerList(playersOf(st), st.me, st.role === 'host' ? (p) => { roomSheet?.sheet.close(); askRemove(p); } : undefined),
        ];
        const acts = [];
        let claim = null;
        if (st.role === 'player') {
            body.push(h('p', { class: 'muted', text: tr('online.takeOverHint') }));
            claim = claimButton(st);
            acts.push(claim);
        }
        if (st.role === 'host' && st.phase === 'playing')
            acts.push(button(tr('online.backToLobby'), () => { roomSheet?.sheet.close(); void s.backToLobby(); }, { variant: 'primary', icon: 'users', cls: 'on-end-round' }));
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
            const removed = st.goneCode === 'REMOVED';
            const again = st.goneCode === 'BAD_TOKEN' || removed
                ? button(tr('online.joinAgain'), () => { void openRoom(app); }, { variant: removed ? 'ghost' : 'primary', big: true }) : undefined;
            errorScreen(app, live, st.goneCode === 'BAD_TOKEN' ? 'online.notInRoom' : st.goneCode === 'ROOM_NOT_FOUND' ? 'online.roomEnded' : errorKey(st.goneCode ?? 'SERVER_ERROR'), again, removed);
            lastPhase = 'gone';
            return;
        }
        const phaseKey = st.phase === 'playing' ? (st.view !== null ? 'game' : 'watch') : st.phase;
        if (phaseKey === 'game') {
            lobbyUi = null;
            if (gameScreen && lastPhase === 'game')
                gameScreen.update(io(st));
            else {
                clearToasts();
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
    function changeGame() {
        const row = h('div', { class: 'row on-games', attrs: { role: 'group', 'aria-label': tr('online.pickGame') } });
        const fill = (list) => {
            row.replaceChildren(...list.map((g) => {
                const c = chip(g.label, { on: g.id === rec.game, onClick: () => {
                        sh.close();
                        if (g.id === rec.game)
                            return;
                        const e = onlineGameById(g.id);
                        if (!e) {
                            void s.hostSwitchGame(g.id);
                            return;
                        }
                        void e.load().then((x) => s.hostSwitchGame(g.id, Math.max(2, x.plugin.maxPlayers)), () => s.hostSwitchGame(g.id));
                    } });
                c.dataset.game = g.id;
                return c;
            }));
        };
        if (rec.game.startsWith('cp-')) {
            if (COUPLES)
                void import("../../couples/online/extra.js").then((m) => { const x = m.couplesExtra(); if (x)
                    fill(x.games); }).catch(() => undefined);
        }
        else {
            fill(onlineGames().map((g) => ({ id: g.id, label: g.preview ? tr('online.previewName', { game: tr(g.titleKey) }) : tr(g.titleKey) })));
        }
        const sh = sheet({ title: tr('online.changeGame'), body: [row], actions: [button(tr('shell.close'), () => sh.close(), { variant: 'ghost' })] });
    }
    function buildLobby(key, st, watching) {
        const host = st.role === 'host';
        const min = game.plugin.minPlayers;
        const max = game.plugin.maxPlayers;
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
                h('div', { class: 'card setup-intro' }, icon(entry.icon), h('div', {}, h('strong', { text: cpUi?.title || (entry.titleText ?? tr(entry.titleKey)) }), h('p', { class: 'muted', text: host ? tr('online.youHost') : tr('online.youPlayer') })), host && !watching ? button(tr('online.changeGame'), changeGame, { icon: 'restart', cls: 'on-change-game' }) : null),
                shareBlock(rec.roomId, link, !!cpUi),
                h('section', { class: 'card stack on-roster' }, heading, list),
                ...(form ? [h('section', { class: 'card stack on-settings', attrs: { 'aria-label': tr('online.settings') } }, h('h2', { text: tr('online.settings') }), form.el)] : []),
                status,
            ],
            actions: host && !watching ? [startBtn] : [],
        });
        let listJson = '';
        return {
            key, root,
            update(now) {
                const players = playersOf(now);
                const text = watching ? tr('online.watching')
                    : host ? (players.length < min ? tr('online.needPlayers', { min }) : players.length > max ? tr('online.tooMany', { max }) : tr(cpUi ? 'online.cpReady' : 'online.readyToStart'))
                        : tr('online.waitHost');
                if (status.textContent !== text)
                    status.textContent = text;
                const count = tr(cpUi ? 'online.cpPlayers' : 'online.playersCount', { count: players.length });
                if (heading.textContent !== count)
                    heading.textContent = count;
                const json = JSON.stringify([players, now.me]);
                if (form && formCount !== players.length) {
                    formCount = players.length;
                    form.onCount?.(players.length);
                }
                if (json !== listJson) {
                    listJson = json;
                    list.replaceChildren(playerList(players, now.me, host && !watching ? askRemove : undefined, cpUi?.pill));
                }
                const dis = !s.canStart();
                if (startBtn.disabled !== dis)
                    startBtn.disabled = dis;
            },
        };
    }
    s.start();
}
function shareBlock(code, link, cp = false) {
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
    return h('section', { class: 'card stack on-share', attrs: { 'aria-label': tr('online.invite') } }, h('div', { class: 'row between' }, h('span', { class: 'muted', text: tr('online.codeLabel') }), h('span', {}, h('span', { class: 'on-code', text: code, attrs: { 'aria-hidden': 'true' } }), h('span', { class: 'sr', text: code.split('').join(' ') }))), input, h('div', { class: 'row' }, button(tr('online.share'), () => void share(), { icon: 'share', cls: 'on-share-btn' }), button(tr('online.copy'), () => void copy(), { variant: 'ghost', icon: 'copy', cls: 'on-copy' })), h('p', { class: 'muted', text: tr(cp ? 'online.cpInviteHint' : 'online.inviteHint') }));
}
function playerList(players, me, onRemove, pill) {
    return h('ul', { class: 'list on-players' }, ...players.map((p) => h('li', { class: 'row between' }, pill && p.raw ? pill(p.raw) : playerPill(p.name, p.seat), h('span', { class: 'row' }, p.isHost ? chip(tr('online.hostTag'), { icon: 'crown' }) : null, p.id === me ? chip(tr('online.youTag')) : null, onRemove && p.id !== me && !p.isHost ? iconBtn('close', tr('online.remove', { name: p.name }), () => onRemove(p), 'on-remove') : null))));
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
function askEnd(s) {
    const sh = sheet({ title: tr('online.endYes'), body: [h('p', { text: tr('online.endAsk') })], actions: [
            button(tr('online.stay'), () => sh.close(), { variant: 'ghost' }),
            button(tr('online.endYes'), () => { sh.close(); void s.backToLobby(); }, { variant: 'primary', cls: 'on-end-yes' }),
        ] });
}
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
    else if (cpRoomNow && st.role === 'player' && st.hostId === null) {
        key = 'partnerLeft';
        node = h('div', { class: 'on-banner', attrs: { role: 'status' } }, icon('users'), h('span', { text: tr('online.partnerLeft') }), button(tr('online.leave'), () => void s.leave(), { variant: 'primary', icon: 'close', cls: 'on-partner-left' }));
    }
    else if (cpRoomNow && st.role === 'host' && st.phase === 'playing' && st.players.length < 2) {
        key = 'partnerLeftHost';
        node = h('div', { class: 'on-banner', attrs: { role: 'status' } }, icon('users'), h('span', { text: tr('online.partnerLeft') }), button(tr('online.backToLobby'), () => askEnd(s), { variant: 'ghost', icon: 'users', cls: 'on-end-bar' }), button(tr('online.leave'), () => void s.leave(), { variant: 'primary', icon: 'close', cls: 'on-partner-left' }));
    }
    else if (st.role === 'player' && st.hostId === null && st.players.length > 0) {
        key = `hostLeft:${c.label}:${c.disabled}`;
        node = h('div', { class: 'on-banner', attrs: { role: 'status' } }, icon('crown'), h('span', { text: tr('online.hostLeft') }), claim());
    }
    else if (st.role === 'host' && st.phase === 'playing' && !['gameOver', 'over', 'ended'].includes(String(st.view?.phase ?? ''))) {
        key = 'hostBar';
        node = h('div', { class: 'on-banner on-hostbar' }, icon('crown'), h('span', { text: tr('online.hostBar') }), button(tr('online.endYes'), () => askEnd(s), { variant: 'ghost', icon: 'users', cls: 'on-end-bar' }));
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
