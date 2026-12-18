import { h, show } from "../../dom.js";
import { announce, button, icon, iconBtn, loadStyle, peg, playerPill, screen, shapeSvg, sheet, toast } from "../../kit.js";
import { tr } from "../../prefs.js";
import { codeBreaker, DEFAULT_SETTINGS } from "../../../games/code-breaker/rules.js";
import { dots, heatPegs, legend, row, symName, symShort } from "./parts.js";
import { settingsForm } from "./settings.js";
import { isAction, showBoard, viewOutcome } from "./logic.js";
import { scoreboard } from "../../shell/results.js";
import { addOutcome, sessionFor } from "../../../engine/session.js";
export const DROP_MS = 30000;
const nameOf = (v, id) => v.players.find((p) => p.id === id)?.name ?? '';
const seatOf = (v, id) => Math.max(0, v.players.findIndex((p) => p.id === id));
function playing(host, first) {
    void loadStyle('css/cb.css');
    let io = first;
    const s = first.view.settings;
    const len = s.codeLength;
    const crew = s.style === 'crew';
    const draft = Array(len).fill(null);
    let sel = 0;
    let sent = null;
    let dropTimer;
    let lastUsed = first.view.me.guesses.length;
    let lastTurn = first.view.turn;
    let progKey = '';
    const usedElsewhere = (c) => !s.allowRepeats && draft.some((d, i) => d === c && i !== sel);
    const banner = crew ? h('p', { class: 'cb-banner', attrs: { 'aria-live': 'polite' } }) : null;
    const strip = crew ? h('ol', { class: 'cb-strip' }) : null;
    const count = h('p', { class: 'cb-count' });
    const meter = h('span', { class: crew ? 'cb-meter cb-trybar' : 'cb-meter', attrs: { 'aria-hidden': 'true' } });
    const lastTry = h('span', { class: 'cb-lasttry' }, icon('flag'), h('span', { text: tr('cb.lastTry') }));
    const last = h('span', { class: 'cb-last' });
    const slotBtns = draft.map((_, i) => h('button', { class: 'cb-slot', attrs: { type: 'button' }, on: { click: () => tapSlot(i) } }));
    let palFocus = 0;
    const palBtns = Array.from({ length: s.symbols }, (_, c) => h('button', {
        class: 'cb-sym', attrs: { type: 'button', 'aria-label': symName(c) },
        on: { click: () => put(c), focus: () => { palFocus = c; roving(); } },
    }, shapeSvg(c), h('span', { class: 'cb-sym-name', text: symShort(c) }), h('span', { class: 'cb-key desk-only', text: String(c + 1), attrs: { 'aria-hidden': 'true' } })));
    const pal = h('div', { class: 'cb-pal', attrs: { role: 'toolbar', 'aria-label': tr('cb.palette') } }, ...palBtns);
    const clear = button(tr('cb.clear'), () => { draft.fill(null); sel = 0; paint(); }, { variant: 'ghost', icon: 'eraser' });
    const hint = h('p', { class: 'muted cb-hint' });
    const result = h('p', { class: 'cb-result' });
    const note = h('p', { class: 'muted cb-note', attrs: { role: 'status' } });
    const hist = h('ol', { class: 'cb-hist', attrs: { 'aria-label': tr(crew ? 'cb.boards' : 'cb.history') } });
    const empty = h('p', { class: 'muted', text: tr('cb.noGuesses') });
    const prog = h('ol', { class: 'cb-heats cb-prog', attrs: { 'aria-label': tr('cb.heat.label') } });
    const hero = button('', () => submit(), { variant: 'primary', big: true, primaryKey: true, cls: 'cb-go' });
    const heroLabel = hero.querySelector('span');
    const endBtn = button(tr('cb.online.end'), () => askEnd(), { variant: 'ghost', icon: 'close', cls: 'cb-end' });
    const roomBtn = iconBtn('users', tr('online.roomMenu'), () => io.openRoom(), 'cb-room');
    const roving = () => palBtns.forEach((b, c) => { b.tabIndex = c === palFocus ? 0 : -1; });
    const view = () => io.view;
    const myTurn = () => (crew ? view().turn === io.me : !view().me.finished);
    const live = () => view().phase === 'playing';
    const editable = () => live() && !sent && (crew || myTurn());
    const complete = () => draft.every((d) => d !== null);
    function tapSlot(i) {
        if (!editable())
            return;
        if (i === sel && draft[i] !== null)
            draft[i] = null;
        else
            sel = i;
        paint();
    }
    function put(c) {
        if (!editable() || c >= s.symbols || usedElsewhere(c))
            return;
        draft[sel] = c;
        for (let j = 1; j <= len; j++) {
            const i = (sel + j) % len;
            if (draft[i] === null) {
                sel = i;
                break;
            }
        }
        paint();
    }
    function erase() {
        if (!editable())
            return;
        if (draft[sel] !== null)
            draft[sel] = null;
        else {
            const j = draft.map((d) => d !== null).lastIndexOf(true);
            if (j >= 0) {
                draft[j] = null;
                sel = j;
            }
        }
        paint();
    }
    function move(d) {
        if (!editable())
            return;
        sel = Math.min(len - 1, Math.max(0, sel + d));
        paint();
        slotBtns[sel]?.focus();
    }
    function submit() {
        if (!live() || sent || !myTurn() || !complete())
            return;
        sent = { used: view().me.guesses.length };
        io.send({ type: 'guess', code: draft.map((d) => d) });
        clearTimeout(dropTimer);
        dropTimer = setTimeout(function expire() {
            if (!sent)
                return;
            if (io.pending > 0) {
                dropTimer = setTimeout(expire, DROP_MS);
                return;
            }
            sent = null;
            toast(tr('cb.online.dropped'));
            paint();
        }, DROP_MS);
        paint();
    }
    function askEnd() {
        const sh = sheet({
            title: tr('cb.online.endTitle'), body: [h('p', { text: tr('cb.online.endBody') })],
            actions: [
                button(tr('online.stay'), () => sh.close(), { variant: 'primary' }),
                button(tr('cb.online.endYes'), () => { sh.close(); io.hostDispatch({ type: 'end' }); }, { variant: 'danger', cls: 'cb-end-yes' }),
            ],
        });
        sh.el.querySelector('.sheet-actions button')?.focus();
    }
    function paint() {
        const v = view();
        const can = editable();
        const turnMine = myTurn();
        slotBtns.forEach((b, i) => {
            const d = draft[i] ?? null;
            b.className = `cb-slot${i === sel && can ? ' sel' : ''}`;
            b.setAttribute('aria-pressed', String(i === sel && can));
            b.setAttribute('aria-label', tr('cb.slot', { n: i + 1, what: d === null ? tr('cb.empty') : symName(d) }));
            b.disabled = !can;
            b.replaceChildren(d === null ? h('span', { class: 'cb-slot-n', text: String(i + 1), attrs: { 'aria-hidden': 'true' } }) : shapeSvg(d));
        });
        palBtns.forEach((b, c) => {
            const used = usedElsewhere(c);
            b.disabled = !can;
            b.classList.toggle('used', used);
            if (used)
                b.setAttribute('aria-disabled', 'true');
            else
                b.removeAttribute('aria-disabled');
        });
        roving();
        clear.disabled = !can;
        hint.hidden = !live() || (!crew && v.me.finished);
        hint.textContent = crew && !turnMine ? tr('cb.crew.suggest') : tr('cb.pick');
        const sending = !!sent || (io.pending > 0 && live());
        hero.disabled = !live() || !turnMine || sending || !complete();
        const wait = crew ? tr('cb.crew.waiting', { name: nameOf(v, v.turn) }) : tr('cb.online.waitOthers');
        heroLabel.textContent = !live() ? '' : !turnMine ? wait : sending ? tr('online.sending') : tr('cb.submit');
        hero.hidden = !live();
        endBtn.hidden = !io.isHost || !live();
        endBtn.disabled = !live();
    }
    function refresh(next) {
        io = next;
        const v = view();
        const gs = v.me.guesses;
        const grew = gs.length > lastUsed;
        if (gs.length < lastUsed) {
            sent = null;
            clearTimeout(dropTimer);
            draft.fill(null);
            sel = 0;
        }
        if (sent && gs.length > sent.used) {
            sent = null;
            clearTimeout(dropTimer);
            draft.fill(null);
            sel = 0;
        }
        else if (crew && gs.length !== lastUsed) {
            draft.fill(null);
            sel = 0;
        }
        lastUsed = gs.length;
        const by = v.crew?.guessedBy ?? [];
        hist.replaceChildren(...gs.map((g, i) => row(g, i + 1, len, {
            anim: grew && i === gs.length - 1, cracked: g.black === len, by: crew ? nameOf(v, by[i] ?? null) : undefined,
        })).reverse());
        empty.hidden = gs.length > 0;
        const lg = gs[gs.length - 1];
        last.replaceChildren(...(lg ? [dots(lg, len)] : []));
        count.textContent = crew ? tr('cb.crew.triesLeft', { n: s.maxGuesses - gs.length })
            : tr('cb.turn', { n: Math.min(s.maxGuesses, gs.length + (v.me.finished ? 0 : 1)), max: s.maxGuesses });
        if (crew) {
            const fill = h('i', { class: 'cb-tryfill' });
            fill.style.transform = `scaleX(${(s.maxGuesses - gs.length) / Math.max(1, s.maxGuesses)})`;
            meter.replaceChildren(fill);
        }
        else
            meter.replaceChildren(...Array.from({ length: s.maxGuesses }, (_, k) => h('i', { class: k < s.maxGuesses - gs.length ? 'on' : '' })));
        lastTry.hidden = !live() || v.me.finished || gs.length !== s.maxGuesses - 1;
        result.replaceChildren(...(lg ? [h('span', { text: lg.black === len ? tr('cb.solved', { n: gs.length }) : tr('cb.feedbackLive', { exact: lg.black, misplaced: lg.white }) })] : []));
        if (!crew && v.me.finished) {
            note.textContent = v.me.solved ? tr('cb.online.waitOthers') : `${tr('cb.outOfGuesses')} ${tr('cb.online.waitOthers')}`;
        }
        else
            note.textContent = '';
        if (grew && lg && !crew)
            announce(lg.black === len ? tr('cb.solved', { n: gs.length }) : tr('cb.feedbackLive', { exact: lg.black, misplaced: lg.white }));
        if (banner) {
            const mine = v.turn === io.me;
            banner.classList.toggle('pass', false);
            banner.replaceChildren(icon('users'), h('span', { text: mine ? tr('cb.crew.yourTurn') : tr('cb.crew.waiting', { name: nameOf(v, v.turn) }) }));
            banner.hidden = !live();
            if (v.turn !== lastTurn && v.turn !== null && live())
                announce(mine ? tr('cb.crew.yourTurn') : tr('cb.crew.turnOf', { name: nameOf(v, v.turn) }));
        }
        lastTurn = v.turn;
        if (strip) {
            strip.replaceChildren(...v.players.map((p, k) => h('li', { class: p.id === v.turn ? 'cur' : '', attrs: p.id === v.turn ? { 'aria-current': 'true' } : {} }, playerPill(p.name, k))));
            strip.setAttribute('aria-label', tr('cb.crew.turnOf', { name: nameOf(v, v.turn) }));
        }
        if (!crew) {
            const key = JSON.stringify(v.players);
            if (key !== progKey) {
                progKey = key;
                prog.replaceChildren(...v.players.map((p, k) => h('li', { class: 'cb-heat-row' }, playerPill(p.name, k), heatPegs(p.name, p.solved ? len : p.heat, len), h('span', { class: 'cb-used', text: `${p.used}/${s.maxGuesses}` }), p.solved ? icon('check', { label: tr('cb.crackedSr') }) : null)));
            }
        }
        paint();
    }
    const onKeydown = (e) => {
        if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.sheet-scrim'))
            return;
        const tg = e.target;
        if (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA')
            return;
        const f = Number(e.key);
        if (Number.isInteger(f) && f >= 1 && f <= 8 && e.key.length === 1) {
            put(f - 1);
            e.preventDefault();
            return;
        }
        const onPiece = slotBtns.includes(tg) || palBtns.includes(tg);
        if (e.key === 'Enter' && onPiece && !e.repeat && complete()) {
            e.preventDefault();
            submit();
            return;
        }
        if (e.key === 'Backspace' || e.key === 'Delete') {
            erase();
            e.preventDefault();
            return;
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            const d = e.key === 'ArrowLeft' ? -1 : 1;
            const pi = palBtns.indexOf(tg);
            if (pi >= 0)
                palBtns[(pi + d + palBtns.length) % palBtns.length]?.focus();
            else
                move(d);
            e.preventDefault();
        }
    };
    document.addEventListener('keydown', onKeydown);
    const root = screen({
        title: tr('game.codeBreaker.title'), onBack: () => io.leave(), backKey: 'online.leave', right: roomBtn, help: 'code-breaker', layout: 'table', cls: 'cb-board cb-online',
        main: [
            banner, strip,
            h('div', { class: 'cb-head' }, count, meter, lastTry, last),
            h('div', { class: 'cb-slots', attrs: { role: 'group', 'aria-label': tr('cb.slots') } }, ...slotBtns),
            hint, pal, h('div', { class: 'row' }, clear), result, note,
        ],
        side: [
            ...(crew ? [] : [h('h2', { class: 'cb-h', text: tr('cb.heat.label') }), prog]),
            legend(), h('h2', { class: 'cb-h', text: tr(crew ? 'cb.boards' : 'cb.history') }), empty, hist, endBtn,
        ],
        actions: [hero],
    });
    show(host, root);
    refresh(first);
    return {
        root,
        refresh,
        destroy() { document.removeEventListener('keydown', onKeydown); clearTimeout(dropTimer); },
    };
}
let sessionScore = null;
function results(host, io, session) {
    void loadStyle('css/cb.css');
    const v = io.view;
    const len = v.settings.codeLength;
    const crew = v.settings.style === 'crew';
    const code = v.code ?? [];
    const boards = v.boards ?? [];
    const won = crew ? v.endReason === 'solved' : v.winner !== null;
    const winnerName = crew ? nameOf(v, v.solverId) : nameOf(v, v.winner);
    const wn = !crew && v.winner ? boards.find((b) => b.id === v.winner)?.guesses.length ?? 0 : 0;
    const headline = crew ? (won ? tr('cb.crew.cracked', { name: winnerName }) : tr('cb.crew.lost'))
        : won ? tr('cb.wins', { name: winnerName }) : tr('cb.codeWas');
    const reason = crew ? undefined
        : !won ? tr(v.endReason === 'host' ? 'cb.reason.host' : 'cb.reason.none')
            : v.settings.winRule === 'fastest' ? tr('cb.reason.fastest', { n: wn })
                : v.tieBreak ? tr('cb.reason.tie', { n: wn }) : tr('cb.reason.best', { n: wn });
    const codeRow = h('div', { class: 'cb-code cb-bigcode', attrs: { role: 'group', 'aria-label': tr('cb.codeWas') } }, ...code.map((c) => peg(c, symName(c))));
    const hero = h('section', { class: `res-hero res-band${won ? ' won' : ''}` }, icon(won ? 'crown' : 'lock', { cls: won ? 'res-crown' : 'res-gicon' }), h('p', { class: 'res-headline', text: headline, attrs: { tabindex: '-1', 'data-focus': 'hero' } }), codeRow, won && !crew ? h('div', { class: 'res-winners' }, h('span', { class: 'res-win' }, playerPill(winnerName, seatOf(v, v.winner)))) : null, reason ? h('p', { class: 'muted', text: reason }) : null);
    let reveal;
    if (crew) {
        const board = boards[0];
        const by = v.crew?.guessedBy ?? [];
        reveal = h('section', { class: 'stack' }, h('h2', { class: 'cb-h', text: tr('cb.boards') }), h('ol', { class: 'cb-hist', attrs: { 'aria-label': tr('cb.boards') } }, ...(board?.guesses ?? []).map((g, i) => row(g, i + 1, len, { cracked: g.black === len, by: nameOf(v, by[i] ?? null) }))));
    }
    else {
        reveal = h('section', { class: 'stack' }, h('h2', { class: 'cb-h', text: tr('cb.boards') }), h('div', { class: 'cb-cols' }, ...v.players.map((p, k) => {
            const b = boards.find((x) => x.id === p.id);
            return h('section', { class: `cb-col${p.id === v.winner ? ' win' : ''}` }, h('div', { class: 'cb-col-h' }, p.id === v.winner ? icon('crown', { cls: 'cb-crown' }) : null, playerPill(p.name, k)), h('ol', { class: 'cb-hist', attrs: { 'aria-label': p.name } }, ...(b?.guesses ?? []).map((g, i) => row(g, i + 1, len, { cracked: g.black === len }))));
        })));
    }
    const standings = crew ? null : h('ol', { class: 'standings' }, ...[...v.players].map((p, k) => ({ p, k }))
        .sort((a, b) => Number(b.p.solved) - Number(a.p.solved) || (a.p.solved ? a.p.used - b.p.used : 0) || a.k - b.k)
        .map(({ p, k }, i) => h('li', {}, h('span', { class: 'rank', text: String(i + 1) }), playerPill(p.name, k), h('span', { class: 'val', text: p.solved ? tr('cb.statusSolved', { n: p.used }) : tr('cb.statusFailed', { n: p.used }) }))));
    const board = session && showBoard(session, crew) ? scoreboard(session, (name) => Math.max(0, v.players.findIndex((p) => p.name === name))) : null;
    const act = io.isHost
        ? button(tr('cb.online.again'), () => io.backToLobby(), { variant: 'primary', big: true, icon: 'restart', primaryKey: true, cls: 'cb-again' })
        : h('p', { class: 'muted center cb-wait-host', text: tr('cb.online.waitHost'), attrs: { role: 'status' } });
    const root = screen({
        title: tr('results.title'), onBack: () => io.leave(), backKey: 'online.leave', right: iconBtn('users', tr('online.roomMenu'), () => io.openRoom(), 'cb-room'),
        layout: 'table', cls: 'cb-res cb-online-res',
        main: [hero, ...(board ? [board] : []), reveal], side: standings ? [standings] : undefined, actions: [act],
    });
    show(host, root);
    hero.querySelector('.res-headline')?.focus({ preventScroll: true });
    announce(headline);
}
export const codeBreakerOnline = {
    id: 'code-breaker',
    plugin: codeBreaker,
    defaultSettings: () => ({ ...DEFAULT_SETTINGS }),
    lobbySettings(playerCount) {
        const f = settingsForm(true);
        f.onCount?.(playerCount);
        return f;
    },
    isAction,
    mount(host, first) {
        let ui = null;
        let over = false;
        let sig = '';
        let resultsRole = null;
        let scored = null;
        const signature = (io) => JSON.stringify([io.view.settings, io.view.players.map((p) => p.id)]);
        const draw = (io) => {
            const v = io.view;
            if (v.phase === 'gameOver') {
                if (!over || resultsRole !== io.isHost) {
                    ui?.destroy();
                    ui = null;
                    if (!over) {
                        const oc = viewOutcome(v);
                        if (oc) {
                            sessionScore = scored = addOutcome(sessionFor(sessionScore, v.players.map((p) => p.name)), oc, v.players);
                        }
                    }
                    over = true;
                    resultsRole = io.isHost;
                    results(host, io, scored);
                }
                return;
            }
            if (ui && (over || signature(io) !== sig)) {
                ui.destroy();
                ui = null;
            }
            over = false;
            if (!ui) {
                sig = signature(io);
                ui = playing(host, io);
                return;
            }
            ui.refresh(io);
        };
        draw(first);
        return {
            update: draw,
            destroy() { ui?.destroy(); ui = null; },
        };
    },
};
