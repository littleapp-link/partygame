import { h, onLeave, show } from "../dom.js";
import { announce, button, handover, icon, loadStyle, playerPill, peg, screen, shapeSvg, showResults, toast, coach, } from "../kit.js";
import { tr } from "../prefs.js";
import { createLocalRoom, restoreLocalRoom } from "../../engine/local.js";
import { codeBreaker, DEFAULT_SETTINGS } from "../../games/code-breaker/rules.js";
import { cue } from "../sound.js";
import { dots, heatPegs, legend, row, symName, symShort } from "./code-breaker/parts.js";
import { settingsForm } from "./code-breaker/settings.js";
const GAME = 'code-breaker';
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
    const crew = pub().settings.style === 'crew';
    let shownRound = pub().round;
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
        if (crew)
            return board(newTurn(k));
        if (n > 1 && v.round > shownRound) {
            shownRound = v.round;
            return roundCard(v, k);
        }
        handover(host, nameOf(k), () => board(newTurn(k)));
    }
    function roundCard(v, k) {
        const len = v.settings.codeLength;
        const heatOf = (p) => (p.solved ? len : p.heat ?? -1);
        const order = [...v.players].sort((a, b) => heatOf(b) - heatOf(a) || ids.indexOf(a.id) - ids.indexOf(b.id));
        const top = order[0];
        const second = order[1];
        const th = top ? heatOf(top) : -1;
        const tied = !!second && th > 0 && heatOf(second) === th;
        const line = !top || th <= 0 ? null
            : tied ? tr('score.tied')
                : th >= len - 1 ? tr('cb.roundCard.hot', { name: top.name }) : tr('cb.roundCard.leads', { name: top.name });
        const go = button(tr('cb.roundCard.next', { name: nameOf(k) }), () => { announce(''); handover(host, nameOf(k), () => board(newTurn(k))); }, { variant: 'primary', big: true });
        show(host, screen({
            title: tr('cb.roundCard.title', { n: v.round - 1 }), onBack: io.exit, backKey: 'play.exit', help: GAME, layout: 'single', cls: 'cb-round',
            main: [h('section', { class: 'cb-round-card' }, line ? h('p', { class: 'cb-round-line anim-pop', text: line }) : null, h('p', { class: 'cb-heat-l', text: tr('cb.heat.label') }), h('ol', { class: 'cb-heats' }, ...order.map((p, r) => {
                    const pk = ids.indexOf(p.id);
                    const lead = th > 0 && heatOf(p) === th;
                    const li = h('li', { class: `cb-heat-row anim-tile-in${lead ? ' lead' : ''}` }, lead ? icon('crown', { cls: 'cb-crown', label: tr('charades.leader') }) : null, playerPill(p.name, seatOf(pk)), heatPegs(p.name, p.solved ? len : p.heat, len), p.solved ? icon('check', { label: tr('cb.crackedSr') }) : null);
                    li.style.setProperty('--delay', `calc(var(--dur-tap) * ${r})`);
                    return li;
                })))],
            actions: [go],
        }));
        if (line)
            announce(line);
    }
    function board(t) {
        const id = ids[t.k];
        const v = room.view(id);
        const s = v.settings;
        const len = s.codeLength;
        const title = tr('cb.titleTurn', { name: nameOf(t.k), round: t.round });
        const banner = crew ? h('p', { class: 'cb-banner', attrs: { 'aria-live': 'polite' } }) : null;
        const nextK = () => { const tn = pub().turn; return tn === null ? -1 : ids.indexOf(tn); };
        const drawBanner = () => {
            if (!banner)
                return;
            const nk = nextK();
            banner.classList.toggle('pass', t.done && nk >= 0 && n > 1);
            banner.replaceChildren(icon(t.done && nk >= 0 && n > 1 ? 'hand' : 'users'), h('span', {
                text: t.done ? (nk >= 0 && n > 1 ? tr('cb.crew.passPhone', { name: nameOf(nk) }) : '') : n > 1 ? tr('cb.crew.turnOf', { name: nameOf(t.k) }) : tr('cb.crew.yourTurn'),
            }));
            banner.hidden = t.done && (nk < 0 || n === 1);
        };
        const count = h('p', { class: 'cb-count' });
        const last = h('span', { class: 'cb-last' });
        const meter = h('span', { class: crew ? 'cb-meter cb-trybar' : 'cb-meter', attrs: { 'aria-hidden': 'true' } });
        const strip = crew && n > 1 ? h('ol', { class: 'cb-strip', attrs: { 'aria-label': tr('cb.crew.turnOf', { name: nameOf(t.k) }) } }, ...ids.map((_, k) => h('li', { class: k === t.k ? 'cur' : '', attrs: k === t.k ? { 'aria-current': 'true' } : {} }, playerPill(nameOf(k), seatOf(k))))) : null;
        const lastTry = h('span', { class: 'cb-lasttry' }, icon('flag'), h('span', { text: tr('cb.lastTry') }));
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
        const hist = h('ol', { class: 'cb-hist', attrs: { 'aria-label': tr(crew ? 'cb.boards' : 'cb.history') } });
        const empty = h('p', { class: 'muted', text: tr('cb.noGuesses') });
        const hero = button('', () => (t.done ? after() : check()), { variant: 'primary', big: true });
        const heroLabel = hero.querySelector('span');
        const others = n > 1 && !crew ? h('p', { class: 'cb-others' }, h('span', { class: 'cb-oth-h', text: tr('cb.others') }), ...v.players.filter((p) => p.id !== id).map((p) => {
            const k = ids.indexOf(p.id);
            return h('span', { class: 'cb-oth' }, shapeSvg(seatOf(k)), tr('cb.othersItem', { name: p.name, used: p.used }), p.solved ? icon('check', { label: tr('cb.crackedSr') }) : null);
        })) : null;
        const drawHistory = (anim) => {
            const me = room.view(id).me;
            const gs = me.guesses;
            const by = room.view(id).crew?.guessedBy ?? [];
            hist.replaceChildren(...gs.map((g, i) => row(g, i + 1, len, {
                anim: anim && i === gs.length - 1, cracked: g.black === len, by: crew && n > 1 ? (room.players.find((p) => p.id === by[i])?.name ?? '') : undefined,
            })).reverse());
            empty.hidden = gs.length > 0;
            const lg = gs[gs.length - 1];
            last.replaceChildren(...(lg ? [dots(lg, len)] : []));
            count.textContent = crew ? tr('cb.crew.triesLeft', { n: s.maxGuesses - gs.length })
                : tr('cb.turn', { n: Math.min(s.maxGuesses, gs.length + (t.done ? 0 : 1)), max: s.maxGuesses });
            if (crew) {
                const fill = h('i', { class: 'cb-tryfill' });
                fill.style.transform = `scaleX(${(s.maxGuesses - gs.length) / Math.max(1, s.maxGuesses)})`;
                meter.replaceChildren(fill);
            }
            else
                meter.replaceChildren(...Array.from({ length: s.maxGuesses }, (_, k) => h('i', { class: k < s.maxGuesses - gs.length ? 'on' : '' })));
            lastTry.hidden = t.done || me.finished || gs.length !== s.maxGuesses - 1;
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
            drawBanner();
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
            const beat = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-beat')) || 0;
            const timers = Array.from({ length: g.black + g.white }, (_, k) => window.setTimeout(() => cue('tick'), beat * k));
            timers.push(window.setTimeout(() => {
                const rowEl = hist.firstElementChild;
                if (me.solved) {
                    slotBtns.forEach((b, k) => { b.style.animationDelay = `calc(var(--dur-tap) * ${k})`; b.classList.add('anim-flip'); });
                    cue('good');
                }
                else if (g.black === 0) {
                    rowEl?.classList.remove('anim-slide-up');
                    void rowEl?.offsetWidth;
                    rowEl?.classList.add('anim-shake');
                    cue('bad');
                }
                else
                    rowEl?.querySelectorAll('.cb-dot.x').forEach((d) => { d.classList.remove('anim-tally-in'); void d.offsetWidth; d.classList.add('anim-bump'); });
            }, beat * len));
            onLeave(() => timers.forEach(clearTimeout));
            announce(me.solved ? tr('cb.solved', { n: me.guesses.length }) : tr('cb.feedbackLive', { exact: g.black, misplaced: g.white }));
        }
        function after() {
            const p = pub();
            if (p.phase !== 'gameOver' && n === 1) {
                announce('');
                board(newTurn(0));
                return;
            }
            if (crew && p.phase !== 'gameOver') {
                announce('');
                board(newTurn(nextK()));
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
                banner, strip,
                h('div', { class: 'cb-head' }, count, meter, lastTry, last),
                h('div', { class: 'cb-slots', attrs: { role: 'group', 'aria-label': tr('cb.slots') } }, ...slotBtns),
                hint, pal, h('div', { class: 'row' }, clear), result,
            ],
            side: [legend(), h('h2', { class: 'cb-h', text: tr(crew ? 'cb.boards' : 'cb.history') }), empty, hist, others,
                h('p', { class: 'muted desk-only', text: tr('shell.keysGame', { keys: tr('cb.keys') }) })],
            actions: [hero],
        }));
        if (t.done)
            result.focus({ preventScroll: true });
        else if (slotBtns[0])
            coach(GAME, [{ target: slotBtns[0], text: tr('coach.cb.1') }, { target: pal, text: tr('coach.cb.2') }, { target: hero, text: tr('coach.cb.3') }]);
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
        onLeave(() => document.removeEventListener('keydown', onKeydown));
        if (crew)
            return;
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
        const crewWon = crew && v.endReason === 'solved';
        const wk = crew ? -1 : v.winner === null ? -1 : ids.indexOf(v.winner);
        const used = (k) => boards[k]?.guesses.length ?? 0;
        const solved = (k) => (boards[k]?.solvedAt ?? null) !== null;
        const order = ids.map((_, k) => k).sort((a, b) => Number(solved(b)) - Number(solved(a)) || (solved(a) ? used(a) - used(b) : 0) || a - b);
        const wn = wk >= 0 ? used(wk) : 0;
        const reason = wk < 0 ? tr('cb.reason.none') : v.tieBreak ? tr('cb.reason.tie', { n: wn }) : tr('cb.reason.best', { n: wn });
        const drop = !resumedOver && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        const codeRow = h('div', { class: 'cb-code cb-bigcode', attrs: { role: 'group', 'aria-label': tr('cb.codeWas') } }, ...code.map((c, i) => {
            const p = peg(c, symName(c));
            if (drop) {
                p.classList.add('anim-peg-drop');
                p.style.setProperty('--delay', `calc(var(--dur-beat) * ${i})`);
            }
            return p;
        }));
        const later = [];
        if (drop)
            later.push(() => {
                const beat = ms('--dur-beat');
                const ts = code.map((_, i) => window.setTimeout(() => {
                    if (!codeRow.isConnected)
                        return;
                    if (i < code.length - 1)
                        cue('tick');
                    else {
                        cue('reveal');
                        try {
                            navigator.vibrate?.(40);
                        }
                        catch { }
                    }
                }, beat * i + ms('--dur-reveal') * .6));
                onLeave(() => ts.forEach(clearTimeout));
            });
        let best = null;
        for (const b of boards)
            (b?.guesses ?? []).forEach((g, i) => {
                if (!best || g.black + g.white >= best.g.black + best.g.white)
                    best = { g, n: i + 1 };
            });
        const bestRow = () => {
            const b = best;
            if (wk >= 0 || crewWon || !b)
                return null;
            const r = row(b.g, b.n, len);
            r.querySelectorAll('.cb-pegs .peg').forEach((p, i) => { if (b.g.code[i] === code[i])
                p.classList.add('cb-right'); });
            return h('section', { class: 'cb-best' }, h('h2', { class: 'cb-h', text: tr('cb.bestTry') }), h('ol', { class: 'cb-hist' }, r));
        };
        if (crew) {
            crewResults(v, code, codeRow, bestRow());
            later.forEach((f) => f());
            return;
        }
        const rowsBy = [];
        const cols = h('div', { class: 'cb-cols' }, ...ids.map((_, k) => {
            const b = boards[k];
            const rs = (b?.guesses ?? []).map((g, i) => row(g, i + 1, len, { cracked: g.black === len }));
            rowsBy.push(rs);
            return h('section', { class: `cb-col${k === wk ? ' win' : ''}` }, h('div', { class: 'cb-col-h' }, k === wk ? icon('crown', { cls: 'cb-crown' }) : null, playerPill(nameOf(k), seatOf(k))), h('ol', { class: 'cb-hist', attrs: { 'aria-label': nameOf(k) } }, ...rs));
        }));
        const maxRows = Math.max(0, ...rowsBy.map((r) => r.length));
        const stop = wk >= 0 ? wn : maxRows;
        const step = h('p', { class: 'cb-step', attrs: { 'aria-live': 'polite' } });
        const showAll = button(tr('cb.reveal.showAll'), () => reveal(maxRows), { variant: 'ghost', icon: 'eye' });
        showAll.classList.add('cb-showall');
        let shown = 0;
        function reveal(to) {
            shown = Math.min(maxRows, to);
            rowsBy.forEach((rs) => rs.forEach((r, i) => {
                const was = r.classList.contains('cb-wait');
                r.classList.toggle('cb-wait', i >= shown);
                if (i >= shown)
                    r.setAttribute('aria-hidden', 'true');
                else
                    r.removeAttribute('aria-hidden');
                r.classList.toggle('cb-late', i >= stop && shown < maxRows);
                if (was && i < shown && drop)
                    r.classList.add('anim-fade-in');
            }));
            rowsBy.forEach((rs) => {
                rs.forEach((r) => r.removeAttribute('data-more'));
                const left = rs.length - shown;
                if (left > 0 && rs[shown])
                    rs[shown].setAttribute('data-more', tr('cb.reveal.more', { n: left }));
            });
            step.textContent = shown > 0 && shown < maxRows ? tr('cb.reveal.try', { n: shown }) : '';
            showAll.hidden = shown >= maxRows;
        }
        const sync = drop && ids.length > 1 && maxRows > 1;
        reveal(sync ? 0 : maxRows);
        if (sync)
            later.push(() => {
                const gap = ms('--dur-reveal') * 2;
                const start = ms('--dur-beat') * code.length + ms('--dur-reveal');
                const ts = Array.from({ length: stop }, (_, i) => window.setTimeout(() => { if (cols.isConnected && shown <= i)
                    reveal(i + 1); }, start + gap * i));
                onLeave(() => ts.forEach(clearTimeout));
            });
        showResults(host, {
            io, gameId: GAME, score: { outcome: room.outcome(), players: room.players },
            headline: wk < 0 ? tr('cb.codeWas') : ids.length === 1 ? (wn === 1 ? tr('cb.crackedIn1') : tr('cb.crackedIn', { n: wn })) : tr('cb.wins', { name: nameOf(wk) }),
            reason,
            heroExtra: [codeRow],
            winners: wk >= 0 ? [{ name: nameOf(wk), seat: seatOf(wk) }] : [],
            standings: order.map((k) => ({
                name: nameOf(k), seat: seatOf(k),
                value: solved(k) ? tr('cb.statusSolved', { n: used(k) }) : tr('cb.statusFailed', { n: used(k) }),
            })),
            reveal: [bestRow(), h('div', { class: 'cb-rev-h' }, h('h2', { class: 'cb-h', text: tr('cb.boards') }), step, showAll), cols].filter((x) => x !== null),
            celebrate: !resumedOver, celebrateDelay: ms('--dur-beat') * code.length + ms('--dur-reveal'), cls: 'cb-res',
        });
        later.forEach((f) => f());
    }
    function crewResults(v, code, codeRow, best) {
        const len = v.settings.codeLength;
        const won = v.endReason === 'solved';
        const sk = v.solverId === null ? -1 : ids.indexOf(v.solverId);
        const outcome = room.outcome();
        const pts = outcome?.points[ids[0]] ?? 0;
        const by = v.crew?.guessedBy ?? [];
        const guesses = v.crew?.guesses ?? [];
        const hist = h('ol', { class: 'cb-hist', attrs: { 'aria-label': tr('cb.boards') } }, ...guesses.map((g, i) => row(g, i + 1, len, { cracked: g.black === len, by: n > 1 ? nameOf(ids.indexOf(by[i])) : undefined })));
        showResults(host, {
            io, gameId: GAME, score: { outcome, players: room.players },
            headline: won ? (n > 1 && sk >= 0 ? tr('cb.crew.cracked', { name: nameOf(sk) }) : guesses.length === 1 ? tr('cb.crackedIn1') : tr('cb.crackedIn', { n: guesses.length }))
                : tr('cb.crew.lost'),
            reason: won ? tr('cb.crew.points', { n: pts }) : undefined,
            heroExtra: [codeRow],
            winners: won ? [{ name: tr('cb.crew.name'), seat: seatOf(sk >= 0 ? sk : 0) }] : [], board: 'distinct',
            reveal: [best, h('h2', { class: 'cb-h', text: tr('cb.boards') }), hist].filter((x) => x !== null),
            celebrate: !resumedOver && won, celebrateDelay: ms('--dur-beat') * code.length + ms('--dur-reveal'), cls: 'cb-res',
        });
    }
    next();
}
export const codeBreakerUI = {
    id: GAME, titleKey: 'game.codeBreaker.title', descriptionKey: 'game.codeBreaker.description',
    min: codeBreaker.minPlayers, max: codeBreaker.maxPlayers, defaultPlayers: 2, settings: () => settingsForm(false), play,
};
