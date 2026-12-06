import { h, onLeave, show } from "../dom.js";
import { announce, button, chip, handover, icon, loadStyle, playerPill, peg, screen, shapeSvg, showResults, stepper, toast, } from "../kit.js";
import { tr } from "../prefs.js";
import { createLocalRoom, restoreLocalRoom } from "../../engine/local.js";
import { codeBreaker, DEFAULT_SETTINGS } from "../../games/code-breaker/rules.js";
const GAME = 'code-breaker';
const symName = (n) => tr(`cb.sym.${n}`);
const symShort = (n) => tr(`cb.symShort.${n}`);
function dots(g, len, anim = false) {
    const el = h('span', { class: 'cb-dots', attrs: { role: 'img', 'aria-label': tr('cb.feedback', { exact: g.black, misplaced: g.white }) } });
    for (let i = 0; i < len; i++) {
        const kind = i < g.black ? 'x' : i < g.black + g.white ? 'o' : 'n';
        const d = h('span', { class: `cb-dot ${kind}${anim && kind !== 'n' ? ' anim-pop' : ''}` });
        if (anim)
            d.style.setProperty('--delay', `calc(var(--dur-ui) * ${i})`);
        el.append(d);
    }
    return el;
}
function row(g, num, len, o = {}) {
    return h('li', { class: `cb-row${o.cracked ? ' cracked' : ''}${o.anim ? ' anim-slide-up' : ''}` }, h('span', { class: 'cb-num', text: String(num) }), h('span', { class: 'cb-pegs' }, ...g.code.map((c) => peg(c, symName(c)))), dots(g, len, o.anim), o.cracked ? icon('crown', { cls: 'cb-crown' }) : null);
}
function legend() {
    return h('div', { class: 'cb-legend' }, h('span', { attrs: { 'aria-hidden': 'true' } }, h('span', { class: 'cb-dot x' }), tr('cb.legend.exact')), h('span', { attrs: { 'aria-hidden': 'true' } }, h('span', { class: 'cb-dot o' }), tr('cb.legend.misplaced')), h('span', { class: 'sr', text: tr('cb.legendSr') }));
}
function settingsForm() {
    let len = DEFAULT_SETTINGS.codeLength;
    let sym = DEFAULT_SETTINGS.symbols;
    let gs = DEFAULT_SETTINGS.maxGuesses;
    let rep = DEFAULT_SETTINGS.allowRepeats;
    const summary = h('p', { class: 'cb-sum' });
    const preview = h('div', { class: 'cb-preview', attrs: { 'aria-hidden': 'true' } });
    const repNote = h('p', { class: 'muted' });
    const clampNote = h('p', { class: 'muted' });
    const field = (label, el) => h('div', { class: 'field-row' }, h('span', { text: label }), el);
    const draw = () => {
        summary.textContent = tr(rep ? 'cb.set.summary' : 'cb.set.summaryNoRepeats', { length: len, symbols: sym, guesses: gs });
        preview.replaceChildren(...Array.from({ length: sym }, (_, n) => shapeSvg(n)));
        repNote.textContent = tr(rep ? 'cb.set.repeatsNote' : 'cb.set.noRepeatsNote');
        clampNote.textContent = !rep && len > 4 ? tr('cb.set.clamp', { n: len }) : '';
    };
    const sSym = stepper({ label: tr('cb.set.symbols'), value: sym, min: 4, max: 8, onChange: (v) => { sym = v; draw(); } });
    const clamp = () => { sSym.setRange(rep ? 4 : Math.max(4, len), 8); sym = sSym.get(); };
    const sLen = stepper({ label: tr('cb.set.length'), value: len, min: 3, max: 6, onChange: (v) => { len = v; clamp(); draw(); } });
    const sGs = stepper({ label: tr('cb.set.guesses'), value: gs, min: 4, max: 15, onChange: (v) => { gs = v; draw(); } });
    const repChip = chip(tr('cb.set.repeats'), {
        on: rep,
        onClick: () => { rep = !rep; repChip.setAttribute('aria-pressed', String(rep)); clamp(); draw(); },
    });
    draw();
    return {
        el: h('div', { class: 'stack cb-set' }, summary, field(tr('cb.set.length'), sLen.el), field(tr('cb.set.symbols'), sSym.el), h('p', { class: 'muted cb-prev-label', text: tr('cb.set.preview') }), preview, clampNote, field(tr('cb.set.guesses'), sGs.el), h('div', { class: 'row' }, repChip), repNote, h('p', { class: 'muted', text: tr('cb.set.rule') })),
        get: () => ({ winRule: 'fewest', codeLength: len, symbols: sym, maxGuesses: gs, allowRepeats: rep, turnBased: true }),
    };
}
function ms(token) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
    const n = parseFloat(v);
    return Number.isFinite(n) ? (v.endsWith('ms') ? n : n * 1000) : 0;
}
function play(host, io) {
    void loadStyle('css/cb.css');
    const n = io.names.length;
    const seatOf = (k) => (io.startSeat + k) % n;
    const nameOf = (k) => io.names[seatOf(k)];
    const makeRoom = () => {
        const settings = { ...DEFAULT_SETTINGS, ...io.settings, winRule: 'fewest', turnBased: true };
        const r = createLocalRoom(codeBreaker, settings);
        for (let k = 0; k < n; k++)
            r.addPlayer(nameOf(k));
        r.start();
        return r;
    };
    const room = io.resume !== undefined ? restoreLocalRoom(codeBreaker, io.resume) : makeRoom();
    if (io.resume !== undefined && (!room.started || room.players.length !== n || room.players.some((p, k) => p.name !== nameOf(k)))) {
        throw new Error('Resume does not match');
    }
    const ids = room.players.map((p) => p.id);
    const pub = () => room.view(ids[0]);
    const save = () => io.saveResume(room.snapshot());
    if (io.resume === undefined)
        save();
    const resumedOver = io.resume !== undefined && pub().phase === 'gameOver';
    const newTurn = (k) => {
        const v = room.view(ids[k]);
        return { k, round: v.round, draft: Array(v.settings.codeLength).fill(null), sel: 0, done: false, fresh: false };
    };
    function next() {
        announce('');
        const v = pub();
        const k = v.turn === null ? -1 : ids.indexOf(v.turn);
        if (v.phase === 'gameOver' || k < 0)
            return results();
        handover(host, nameOf(k), () => board(newTurn(k)));
    }
    function board(t) {
        const id = ids[t.k];
        const v = room.view(id);
        const s = v.settings;
        const len = s.codeLength;
        const title = tr('cb.titleTurn', { name: nameOf(t.k), round: t.round });
        const count = h('p', { class: 'cb-count' });
        const last = h('span', { class: 'cb-last' });
        const slotBtns = t.draft.map((_, i) => h('button', { class: 'cb-slot', attrs: { type: 'button' }, on: { click: () => tapSlot(i) } }));
        let palFocus = 0;
        const palBtns = Array.from({ length: s.symbols }, (_, c) => h('button', {
            class: 'cb-sym', attrs: { type: 'button', 'aria-label': symName(c) },
            on: { click: () => put(c), focus: () => { palFocus = c; roving(); } },
        }, shapeSvg(c), h('span', { class: 'cb-sym-name', text: symShort(c) }), h('span', { class: 'cb-key desk-only', text: String(c + 1), attrs: { 'aria-hidden': 'true' } })));
        const pal = h('div', { class: 'cb-pal', attrs: { role: 'toolbar', 'aria-label': tr('cb.palette') } }, ...palBtns);
        const clear = button(tr('cb.clear'), () => { if (t.done)
            return; t.draft.fill(null); t.sel = 0; update(); }, { variant: 'ghost', icon: 'eraser' });
        const result = h('p', { class: 'cb-result', attrs: { tabindex: '-1' } });
        const hint = h('p', { class: 'muted cb-hint', text: tr('cb.pick') });
        const hist = h('ol', { class: 'cb-hist', attrs: { 'aria-label': tr('cb.history') } });
        const empty = h('p', { class: 'muted', text: tr('cb.noGuesses') });
        const hero = button('', () => (t.done ? after() : check()), { variant: 'primary', big: true });
        const heroLabel = hero.querySelector('span');
        const others = n > 1 ? h('p', { class: 'cb-others' }, h('span', { class: 'cb-oth-h', text: tr('cb.others') }), ...v.players.filter((p) => p.id !== id).map((p) => {
            const k = ids.indexOf(p.id);
            return h('span', { class: 'cb-oth' }, shapeSvg(seatOf(k)), tr('cb.othersItem', { name: p.name, used: p.used }), p.solved ? icon('check', { label: tr('cb.crackedSr') }) : null);
        })) : null;
        const drawHistory = (anim) => {
            const me = room.view(id).me;
            const gs = me.guesses;
            hist.replaceChildren(...gs.map((g, i) => row(g, i + 1, len, { anim: anim && i === gs.length - 1, cracked: g.black === len })).reverse());
            empty.hidden = gs.length > 0;
            const lg = gs[gs.length - 1];
            last.replaceChildren(...(lg ? [dots(lg, len)] : []));
            count.textContent = tr('cb.turn', { n: Math.min(s.maxGuesses, gs.length + (t.done ? 0 : 1)), max: s.maxGuesses });
        };
        const roving = () => palBtns.forEach((b, c) => { b.tabIndex = c === palFocus ? 0 : -1; });
        const usedElsewhere = (c) => !s.allowRepeats && t.draft.some((d, i) => d === c && i !== t.sel);
        function update() {
            slotBtns.forEach((b, i) => {
                const d = t.draft[i] ?? null;
                b.className = `cb-slot${i === t.sel && !t.done ? ' sel' : ''}`;
                b.setAttribute('aria-pressed', String(i === t.sel && !t.done));
                b.setAttribute('aria-label', tr('cb.slot', { n: i + 1, what: d === null ? tr('cb.empty') : symName(d) }));
                b.disabled = t.done;
                b.replaceChildren(d === null ? h('span', { class: 'cb-slot-n', text: String(i + 1), attrs: { 'aria-hidden': 'true' } }) : shapeSvg(d));
            });
            palBtns.forEach((b, c) => {
                const used = usedElsewhere(c);
                b.disabled = t.done;
                b.classList.toggle('used', used);
                if (used)
                    b.setAttribute('aria-disabled', 'true');
                else
                    b.removeAttribute('aria-disabled');
            });
            roving();
            clear.disabled = t.done;
            hint.hidden = t.done;
            hero.disabled = !t.done && t.draft.some((d) => d === null);
            const p = pub();
            heroLabel.textContent = !t.done ? tr('cb.submit') : p.phase === 'gameOver' ? tr('cb.seeResult') : n === 1 ? tr('cb.nextGuess') : tr('cb.passOn');
        }
        function tapSlot(i) {
            if (t.done)
                return;
            if (i === t.sel && t.draft[i] !== null)
                t.draft[i] = null;
            else
                t.sel = i;
            update();
        }
        function put(c) {
            if (t.done || c >= s.symbols || usedElsewhere(c))
                return;
            t.draft[t.sel] = c;
            for (let j = 1; j <= len; j++) {
                const i = (t.sel + j) % len;
                if (t.draft[i] === null) {
                    t.sel = i;
                    break;
                }
            }
            update();
        }
        function erase() {
            if (t.done)
                return;
            if (t.draft[t.sel] !== null)
                t.draft[t.sel] = null;
            else {
                const j = t.draft.map((d) => d !== null).lastIndexOf(true);
                if (j >= 0) {
                    t.draft[j] = null;
                    t.sel = j;
                }
            }
            update();
        }
        function move(d) {
            if (t.done)
                return;
            t.sel = Math.min(len - 1, Math.max(0, t.sel + d));
            update();
            slotBtns[t.sel]?.focus();
        }
        function showResult() {
            const me = room.view(id).me;
            const g = me.guesses[me.guesses.length - 1];
            if (!g)
                return;
            const live = tr('cb.feedbackLive', { exact: g.black, misplaced: g.white });
            result.className = `cb-result${me.solved ? ' cracked' : ''}${t.fresh ? ' anim-pop' : ''}`;
            result.replaceChildren(...[
                me.solved ? icon('crown', { cls: 'cb-crown' }) : null,
                h('span', { text: me.solved ? tr('cb.solved', { n: me.guesses.length }) : live }),
                !me.solved && me.finished ? h('span', { class: 'muted cb-out', text: tr('cb.outOfGuesses') }) : null,
            ].filter((x) => x !== null));
        }
        function check() {
            if (t.done || t.draft.some((d) => d === null))
                return;
            const before = room.view(id).me.guesses.length;
            try {
                room.dispatch(id, { type: 'guess', code: t.draft });
            }
            catch { }
            const me = room.view(id).me;
            if (me.guesses.length === before) {
                toast(tr('play.error'));
                hero.classList.remove('anim-shake');
                void hero.offsetWidth;
                hero.classList.add('anim-shake');
                return;
            }
            save();
            t.done = true;
            t.fresh = true;
            drawHistory(true);
            showResult();
            update();
            result.focus({ preventScroll: false });
            const g = me.guesses[me.guesses.length - 1];
            announce(me.solved ? tr('cb.solved', { n: me.guesses.length }) : tr('cb.feedbackLive', { exact: g.black, misplaced: g.white }));
        }
        function after() {
            const p = pub();
            if (p.phase !== 'gameOver' && n === 1) {
                announce('');
                board(newTurn(0));
                return;
            }
            next();
        }
        drawHistory(false);
        if (t.done)
            showResult();
        update();
        show(host, screen({
            title, onBack: io.exit, backKey: 'play.exit', help: GAME, layout: 'table', cls: 'cb-board',
            main: [
                h('div', { class: 'cb-head' }, count, last),
                h('div', { class: 'cb-slots', attrs: { role: 'group', 'aria-label': tr('cb.slots') } }, ...slotBtns),
                hint, pal, h('div', { class: 'row' }, clear), result,
            ],
            side: [legend(), h('h2', { class: 'cb-h', text: tr('cb.history') }), empty, hist, others,
                h('p', { class: 'muted desk-only', text: tr('shell.keysGame', { keys: tr('cb.keys') }) })],
            actions: [hero],
        }));
        if (t.done)
            result.focus({ preventScroll: true });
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
            if (e.key === 'Enter' && onPiece && !t.done && !e.repeat && t.draft.every((d) => d !== null)) {
                e.preventDefault();
                check();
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
        const coverNow = () => { if (hero.isConnected)
            cover(t); };
        const onVis = () => { if (document.visibilityState === 'hidden')
            coverNow(); };
        const mq = globalThis.matchMedia?.('(orientation: portrait)');
        document.addEventListener('visibilitychange', onVis);
        window.addEventListener('pagehide', coverNow);
        window.addEventListener('blur', coverNow);
        mq?.addEventListener('change', coverNow);
        onLeave(() => {
            document.removeEventListener('keydown', onKeydown);
            document.removeEventListener('visibilitychange', onVis);
            window.removeEventListener('pagehide', coverNow);
            window.removeEventListener('blur', coverNow);
            mq?.removeEventListener('change', coverNow);
        });
    }
    function cover(t) {
        t.fresh = false;
        const again = button(tr('secret.showAgain'), () => board(t), { variant: 'primary', big: true, icon: 'eye' });
        show(host, screen({
            title: nameOf(t.k), onBack: io.exit, backKey: 'play.exit', help: GAME, layout: 'single', cls: 'cb-cover',
            main: [h('div', { class: 'secret-card covered' }, h('div', { class: 'secret-inner' }, h('div', { class: 'secret-cover' }, icon('lock'), h('span', { text: tr('secret.hidden') }))))],
            actions: [again],
        }));
        announce(tr('secret.coverLive'));
    }
    function results() {
        const v = pub();
        const len = v.settings.codeLength;
        const code = v.code ?? [];
        const boards = v.boards ?? [];
        const wk = v.winner === null ? -1 : ids.indexOf(v.winner);
        const used = (k) => boards[k]?.guesses.length ?? 0;
        const solved = (k) => (boards[k]?.solvedAt ?? null) !== null;
        const order = ids.map((_, k) => k).sort((a, b) => Number(solved(b)) - Number(solved(a)) || (solved(a) ? used(a) - used(b) : 0) || a - b);
        const wn = wk >= 0 ? used(wk) : 0;
        const reason = wk < 0 ? tr('cb.reason.none') : v.tieBreak ? tr('cb.reason.tie', { n: wn }) : tr('cb.reason.best', { n: wn });
        const codeRow = h('div', { class: 'cb-code' }, ...code.map((c, i) => {
            const p = peg(c, symName(c));
            p.classList.add('anim-flip');
            p.style.setProperty('--delay', `calc(var(--dur-ui) * ${i})`);
            return h('span', { class: 'cb-code-slot' }, h('span', { class: 'cb-q', text: '?', attrs: { 'aria-hidden': 'true' } }), p);
        }));
        const cols = h('div', { class: 'cb-cols' }, ...ids.map((_, k) => {
            const b = boards[k];
            return h('section', { class: `cb-col${k === wk ? ' win' : ''}` }, h('div', { class: 'cb-col-h' }, k === wk ? icon('crown', { cls: 'cb-crown' }) : null, playerPill(nameOf(k), seatOf(k))), h('ol', { class: 'cb-hist', attrs: { 'aria-label': nameOf(k) } }, ...(b?.guesses ?? []).map((g, i) => row(g, i + 1, len, { cracked: g.black === len }))));
        }));
        showResults(host, {
            io, gameId: GAME,
            headline: wk >= 0 ? tr('cb.wins', { name: nameOf(wk) }) : tr('cb.noWinner'),
            reason,
            winners: wk >= 0 ? [{ name: nameOf(wk), seat: seatOf(wk) }] : [],
            standings: order.map((k) => ({
                name: nameOf(k), seat: seatOf(k),
                value: solved(k) ? tr('cb.statusSolved', { n: used(k) }) : tr('cb.statusFailed', { n: used(k) }),
            })),
            reveal: [h('section', { class: 'cb-reveal' }, h('h2', { class: 'cb-h', text: tr('cb.revealTitle') }), codeRow),
                h('h2', { class: 'cb-h', text: tr('cb.boards') }), cols],
            celebrate: !resumedOver, celebrateDelay: ms('--dur-ui') * code.length + ms('--dur-reveal'), cls: 'cb-res',
        });
    }
    next();
}
export const codeBreakerUI = {
    id: GAME, titleKey: 'game.codeBreaker.title', descriptionKey: 'game.codeBreaker.description',
    min: codeBreaker.minPlayers, max: codeBreaker.maxPlayers, defaultPlayers: 2, settings: settingsForm, play,
};
