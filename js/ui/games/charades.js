import { h, show, onLeave } from "../dom.js";
import { cue } from "../sound.js";
import { announce, button, handover, helpButton, icon, iconBtn, loadStyle, onPrimary, playerPill, screen, secretCard, sheet, showResults, timerRing, toast, } from "../kit.js";
import { tr } from "../prefs.js";
import { createLocalRoom, restoreLocalRoom } from "../../engine/local.js";
import { createRng } from "../../engine/types.js";
import { charades } from "../../games/charades/rules.js";
import { PROMPTS } from "../../games/charades/content/prompts.js";
import { settingsForm, teamTag } from "./charades/settings.js";
import { askMotion, buzz, hasSensor, motion, needsPermission, setMotion, startTilt, wakeLock } from "./charades/tilt.js";
void loadStyle('css/charades.css');
const GAME = 'charades';
const HIT_MS = 360;
const UNDO_MS = 3000;
const dur = (name) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
const replay = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
function guarded(b) {
    b.disabled = true;
    setTimeout(() => { b.disabled = false; }, 450);
    return b;
}
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const catOf = (text) => {
    const p = PROMPTS.find((x) => x.en === text || x.zhHant === text);
    return p ? tr(`charades.cat.${p.category}`) : null;
};
function offToast() {
    try {
        if (sessionStorage.getItem('pg.ch.toast'))
            return;
        sessionStorage.setItem('pg.ch.toast', '1');
    }
    catch { }
    toast(tr('charades.motion.off'), { icon: 'hand' });
}
function play(host, io) {
    const n = io.names.length;
    const order = io.names.map((_, k) => (k + io.startSeat) % n);
    const u = io.settings;
    let room;
    if (io.resume !== undefined) {
        room = restoreLocalRoom(charades, io.resume);
        const got = room.players.map((p) => p.name);
        if (got.length !== n || got.some((nm, k) => nm !== io.names[order[k]]) || !room.started)
            throw new Error('Resume mismatch');
    }
    else {
        const idOf = (seat) => `p${order.indexOf(seat) + 1}`;
        const teams = u.teamSeats ? u.teamSeats.map((t) => [...t].sort((a, b) => order.indexOf(a) - order.indexOf(b)).map(idOf)) : null;
        room = createLocalRoom(charades, {
            style: u.style, teamCount: u.teamCount, teams, rounds: u.rounds, turnSeconds: u.turnSeconds, passPenalty: u.passPenalty, passCap: u.passCap ?? 3, prompts: u.prompts,
        });
        for (const k of order)
            room.addPlayer(io.names[k]);
        room.start();
    }
    const ids = room.players.map((p) => p.id);
    const seatOf = (id) => order[ids.indexOf(id)] ?? 0;
    const nameOf = (id) => io.names[seatOf(id)] ?? '';
    const pill = (id) => playerPill(nameOf(id), seatOf(id));
    const pub = () => { const { me: _me, ...rest } = room.view(ids[0]); return rest; };
    const save = () => io.saveResume(room.snapshot());
    const curtained = new Set();
    let board = {};
    let tilt = null;
    const stopTilt = () => { tilt?.stop(); tilt = null; };
    if (pub().phase === 'play')
        room.dispatchAsHost({ type: 'restartTurn' });
    const teamName = (t) => tr('charades.team', { n: t + 1 });
    const whoOf = (v) => (v.turnTeam !== null ? teamName(v.turnTeam) : nameOf(v.turnPlayer ?? ''));
    const entries = (v) => v.teamCount
        ? v.teams.map((_, t) => ({ key: `t${t}`, tag: teamTag(t), score: v.teamScores[t] ?? 0 }))
        : v.players.map((p) => ({ key: p.id, tag: pill(p.id), score: v.scores[p.id] ?? 0 }));
    const scoresPanel = (v) => [
        h('h2', { class: 'ch-h', text: tr('charades.scores') }),
        h('ul', { class: 'ch-scores' }, ...entries(v).map((e) => h('li', {}, e.tag, h('span', { class: 'ch-num', text: String(e.score) })))),
    ];
    const exitBtn = () => { const b = iconBtn('close', tr('play.exit'), io.leave, 'ch-x'); b.dataset.esc = ''; return b; };
    function step() {
        const v = pub();
        if (v.phase === 'ready') {
            const id = v.turnPlayer;
            if (v.style === 'act' && !curtained.has(v.turn)) {
                handover(host, nameOf(id), () => { curtained.add(v.turn); ready(); }, { purpose: tr('charades.ready.act') });
                return;
            }
            return ready();
        }
        if (v.phase === 'play') {
            room.dispatchAsHost({ type: 'restartTurn' });
            save();
            return step();
        }
        if (v.phase === 'turnEnd')
            return recap();
        return results();
    }
    function ready() {
        const v = pub();
        const id = v.turnPlayer;
        const fore = v.style === 'forehead';
        let starting = false;
        const go = (useTilt) => countdown(useTilt);
        const begin = () => {
            if (starting)
                return;
            starting = true;
            if (!fore)
                return go(motion() === 'on' && hasSensor());
            if (!globalThis.matchMedia?.('(pointer: coarse)').matches)
                return go(false);
            if (motion() === 'off' || !hasSensor()) {
                offToast();
                return go(false);
            }
            if (needsPermission() && motion() === 'on') {
                void askMotion().then((g) => { if (!g) {
                    setMotion('off');
                    offToast();
                } go(g); });
                return;
            }
            if (needsPermission() && motion() === 'unknown') {
                let ok = false;
                const s = sheet({
                    title: tr('charades.motion.title'), body: [h('p', { text: tr('charades.motion.body') })],
                    actions: [button(tr('common.continue'), () => {
                            ok = true;
                            void askMotion().then((g) => { setMotion(g ? 'on' : 'off'); s.close(); if (!g)
                                offToast(); go(g); });
                        }, { variant: 'primary', big: true })],
                    onClose: () => { if (!ok) {
                        setMotion('off');
                        go(false);
                    } },
                });
                return;
            }
            go(true);
        };
        const startBtn = guarded(button(tr('charades.start'), begin, { variant: 'primary', big: true, icon: 'play', primaryKey: true }));
        show(host, screen({
            title: tr('charades.turnTitle', { round: v.round, turn: v.turn }), onBack: io.exit, backKey: 'play.exit', help: GAME,
            layout: 'table', cls: 'ch-ready',
            main: [
                v.turnTeam !== null ? h('div', { class: 'ch-band', attrs: { style: `--team: var(--pc-${v.turnTeam + 1})` } }, teamTag(v.turnTeam)) : null,
                h('div', { class: 'ch-who' }, pill(id)),
                h('div', { class: 'ch-art hero-art' }, icon(fore ? 'tilt' : 'hand')),
                h('p', { class: 'ch-inst', text: tr(fore ? 'charades.ready.forehead' : 'charades.ready.act') }),
                fore ? h('ul', { class: 'ch-tilts' }, h('li', {}, icon('arrow-down'), tr('charades.tiltDown')), h('li', {}, icon('arrow-up'), tr('charades.tiltUp'))) : null,
            ],
            side: scoresPanel(v),
            actions: [startBtn],
        }));
        announce(tr('charades.turnLive', { name: nameOf(id), team: v.turnTeam !== null ? teamName(v.turnTeam) : '' }).trim());
    }
    function countdown(useTilt) {
        stopTilt();
        if (useTilt) {
            if (motion() === 'unknown')
                setMotion('on');
            tilt = startTilt(() => hitRef('correct'), () => hitRef('pass'), () => { setMotion('off'); offToast(); tilt = null; });
        }
        const num = h('div', { class: 'ch-cnum', attrs: { 'aria-live': 'polite' } });
        show(host, h('div', { class: 'ch-count' }, exitBtn(), num));
        let k = 3, t = 0, handed = false;
        const tick = () => {
            if (document.querySelector('.sheet-scrim')) {
                t = window.setTimeout(tick, 250);
                return;
            }
            if (k === 0) {
                num.textContent = tr('charades.go');
                replay(num, 'anim-pop');
                t = window.setTimeout(() => { handed = true; startTurn(); }, Math.max(dur('--dur-reveal'), 300));
                return;
            }
            num.textContent = String(k--);
            replay(num, 'anim-pop');
            t = window.setTimeout(tick, 1000);
        };
        tick();
        onLeave(() => { clearTimeout(t); if (!handed)
            stopTilt(); });
    }
    let hitRef = () => { };
    function startTurn() {
        const id = pub().turnPlayer;
        room.dispatch(id, { type: 'start' });
        save();
        playScreen(id);
    }
    function playScreen(id) {
        const v0 = room.view(id);
        const fore = v0.style === 'forehead';
        let busy = false, over = false;
        const ring = timerRing(v0.turnSeconds, { warnAt: 10, onEnd: () => end(false) });
        const okN = h('span', { class: 'ch-num' }), passN = h('span', { class: 'ch-num' });
        const counts = h('span', { class: 'ch-counts' }, icon('check'), okN, icon('skip'), passN);
        const drawCounts = (bump) => {
            const v = room.view(id);
            okN.textContent = String(v.correctCount);
            passN.textContent = String(v.passCount);
            counts.setAttribute('aria-label', tr('charades.counts', { correct: v.correctCount, passed: v.passCount }));
            if (bump)
                replay(bump === 'ok' ? okN : passN, 'anim-bump');
        };
        const word = () => {
            const p = room.view(id).me.prompt ?? '';
            const cat = catOf(p);
            return h('div', { class: 'ch-card' }, h('h1', { class: `ch-word${p.length > 24 ? ' long' : ''}`, text: p, attrs: fore ? { 'aria-hidden': 'true' } : { tabindex: '-1', 'data-focus': '' } }), cat ? h('span', { class: 'chip ch-cat', text: cat }) : null);
        };
        let stage;
        let rerender;
        let isCovered;
        let uncover;
        if (fore) {
            stage = h('div', { class: 'ch-stage' });
            let covered = false;
            const reveal = () => { covered = false; stage.replaceChildren(word()); };
            const cover = () => {
                if (covered || !stage.isConnected)
                    return;
                covered = true;
                stage.replaceChildren(h('div', { class: 'ch-cover' }, h('span', { class: 'secret-cover' }, icon('lock'), tr('secret.hidden')), button(tr('secret.showAgain'), reveal, { icon: 'eye' })));
                announce(tr('secret.coverLive'));
            };
            const vis = () => { if (document.visibilityState === 'hidden')
                cover(); };
            document.addEventListener('visibilitychange', vis);
            window.addEventListener('pagehide', cover);
            window.addEventListener('blur', cover);
            onLeaveLater(() => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('pagehide', cover); window.removeEventListener('blur', cover); });
            reveal();
            isCovered = () => covered;
            uncover = reveal;
            rerender = () => { if (covered)
                return; reveal(); replay(stage.firstElementChild, 'anim-slide-up'); };
        }
        else {
            const card = secretCard(word, { caption: tr('charades.ready.act') });
            stage = card.el;
            isCovered = card.isHidden;
            uncover = () => { card.reveal(); focusWord(); };
            rerender = () => {
                if (card.isHidden())
                    return;
                card.reveal();
                const inner = stage.querySelector('.secret-inner');
                if (inner) {
                    inner.classList.remove('anim-flip');
                    replay(inner, 'anim-slide-up');
                }
            };
        }
        function focusWord() {
            if (fore)
                host.focus({ preventScroll: true });
            else
                stage.querySelector('h1')?.focus({ preventScroll: true });
        }
        const undoBtn = fore ? null : button(tr('charades.undo'), () => undo(), { variant: 'ghost', icon: 'undo', cls: 'ch-undo' });
        if (undoBtn)
            undoBtn.hidden = true;
        let undoT = 0;
        const showUndo = () => {
            if (!undoBtn)
                return;
            undoBtn.hidden = false;
            clearTimeout(undoT);
            undoT = window.setTimeout(() => { undoBtn.hidden = true; }, UNDO_MS);
        };
        const tap = (kind) => (e) => { hit(kind); if (e && e.detail > 0)
            focusWord(); };
        const passBtn = button(tr('charades.pass'), tap('pass'), { icon: 'skip', big: true, cls: fore ? 'ch-zone ch-zpass' : 'ch-pass' });
        const passSub = h('span', { class: 'ch-psub', attrs: { 'aria-live': 'polite' } });
        passBtn.append(passSub);
        const drawPasses = () => {
            const left = room.view(id).passesLeft;
            passSub.hidden = left === null;
            if (left === null)
                return;
            passSub.textContent = left === 0 ? tr('charades.noPassesLeft') : tr(left === 1 ? 'charades.passesLeft.one' : 'charades.passesLeft.other', { n: left });
            passBtn.disabled = left === 0;
            passBtn.classList.toggle('ch-nopass', left === 0);
        };
        const okBtn = button(tr('charades.correct'), tap('correct'), { variant: 'primary', icon: 'check', big: true, cls: fore ? 'ch-zone ch-zok' : 'ch-ok', primaryKey: true });
        const head = h('div', { class: 'ch-head' }, ring.el, h('span', { class: 'ch-me' }, h('span', { class: 'ch-name', text: nameOf(id) }), counts), fore ? null : helpButton(GAME), exitBtn());
        const root = h('div', { class: `ch-play ch-${fore ? 'fore' : 'act'}` }, head, fore ? h('div', { class: 'ch-field' }, passBtn, stage, okBtn)
            : h('div', { class: 'ch-main' }, stage, undoBtn, h('p', { class: 'muted desk-only ch-keys', text: tr('shell.keysGame', { keys: tr('charades.keys') }) })), fore ? null : h('div', { class: 'actbar ch-bar' }, passBtn, okBtn));
        drawCounts(null);
        drawPasses();
        show(host, root);
        if (fore)
            host.focus({ preventScroll: true });
        ring.start();
        tilt?.arm();
        const release = wakeLock();
        const pulse = window.setInterval(() => { const l = ring.left(); if (l > 0 && l <= 5 && !over)
            replay(ring.el, 'anim-bump'); }, 1000);
        const keys = (e) => {
            if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.sheet-scrim'))
                return;
            const k = e.key;
            if (k === 'ArrowRight' || k === 'c' || k === 'C')
                hit('correct');
            else if (k === 'ArrowLeft' || k === 'p' || k === 'P')
                hit('pass');
            else if (k === 'Backspace' && !fore)
                undo();
            else
                return;
            e.preventDefault();
        };
        document.addEventListener('keydown', keys);
        onPrimary(() => { if (isCovered())
            uncover();
        else
            hit('correct'); });
        hitRef = hit;
        onLeave(() => {
            over = true;
            ring.stop();
            clearInterval(pulse);
            clearTimeout(undoT);
            stopTilt();
            release();
            document.removeEventListener('keydown', keys);
            hitRef = () => { };
            for (const f of pending.splice(0))
                f();
        });
        function flash(kind) {
            const el = h('div', { class: `ch-hit ch-hit-${kind} anim-flash`, attrs: { 'aria-hidden': 'true' } }, icon(kind === 'correct' ? 'check' : 'skip'), h('span', { text: tr(kind === 'correct' ? 'charades.correct' : 'charades.pass') }));
            document.body.append(el);
            onLeaveLater(() => el.remove());
            cue(kind === 'correct' ? 'good' : 'pass');
            el.addEventListener('animationend', () => el.remove());
            setTimeout(() => el.remove(), 2000);
        }
        function hit(kind) {
            if (busy || over || isCovered() || document.querySelector('.sheet-scrim'))
                return;
            const v = room.view(id);
            if (v.phase !== 'play')
                return;
            if (kind === 'pass' && v.passesLeft === 0) {
                replay(passSub, 'anim-shake');
                announce(tr('charades.noPassesLeft'));
                return;
            }
            room.dispatch(id, { type: kind, card: v.card });
            save();
            if (room.view(id).card === v.card && room.view(id).phase === 'play')
                return;
            busy = true;
            setTimeout(() => { busy = false; }, HIT_MS);
            buzz(kind === 'correct' ? 40 : [30, 60, 30]);
            flash(kind);
            announce(tr(kind === 'correct' ? 'charades.correct' : 'charades.pass'));
            if (room.view(id).phase !== 'play') {
                end(true);
                return;
            }
            rerender();
            drawCounts(kind === 'correct' ? 'ok' : 'pass');
            drawPasses();
            if (room.view(id).passesLeft === 0)
                replay(passSub, 'anim-shake');
            showUndo();
        }
        function undo() {
            if (fore || over || busy || isCovered() || document.querySelector('.sheet-scrim'))
                return;
            const v = room.view(id);
            if (v.phase !== 'play' || v.card === 0)
                return;
            room.dispatch(id, { type: 'undo', card: v.card - 1 });
            if (room.view(id).card === v.card)
                return;
            save();
            if (undoBtn)
                undoBtn.hidden = true;
            rerender();
            drawCounts(null);
            drawPasses();
            focusWord();
            announce(tr('charades.undone'));
        }
        function end(deckOut) {
            if (over)
                return;
            over = true;
            if (room.view(id).phase === 'play') {
                room.dispatch(id, { type: 'timeUp' });
                save();
            }
            buzz(400);
            const text = tr(deckOut ? 'charades.deckOut' : 'charades.timeUp');
            const msg = h('h1', { class: 'ch-upmsg anim-pop', text, attrs: { tabindex: '-1', 'data-focus': '' } });
            show(host, h('div', { class: 'ch-up' }, msg));
            announce(deckOut ? text : tr('shell.timer.up'));
            const t = window.setTimeout(step, Math.max(dur('--dur-celebrate'), 900));
            onLeave(() => clearTimeout(t));
        }
    }
    const pending = [];
    function onLeaveLater(f) { pending.push(f); }
    const recapShown = new Set();
    function recap() {
        const v = pub();
        const id = v.turnPlayer;
        const cards = v.turnCards ?? [];
        const pts = cards.reduce((s, c) => s + (c.result === 'correct' ? 1 : c.result === 'pass' && v.passPenalty ? -1 : 0), 0);
        const canAssign = v.style === 'act' && v.teamCount === 0;
        const pick = (i, cur) => {
            const s = sheet({
                title: tr('charades.whoGotIt'),
                body: [h('div', { class: 'ch-grid' }, ...v.players.filter((p) => p.id !== id).map((p) => h('button', { class: 'ch-pick', attrs: { type: 'button', 'aria-pressed': String(p.id === cur) }, on: { click: () => choose(p.id) } }, pill(p.id))))],
                actions: cur ? [button(tr('charades.nobody'), () => choose(null), { variant: 'ghost' })] : [],
            });
            function choose(to) { s.close(); room.dispatch(id, { type: 'assign', card: i, to }); save(); recap(); }
        };
        const rows = cards.map((c, i) => {
            if (c.result === 'unfinished')
                return null;
            const ok = c.result === 'correct';
            let extra = null;
            if (ok && canAssign) {
                extra = c.by
                    ? h('button', { class: 'ch-assigned', attrs: { type: 'button', 'aria-label': tr('charades.whoGotIt') + ' ' + nameOf(c.by) }, on: { click: () => pick(i, c.by) } }, pill(c.by))
                    : button(tr('charades.whoGotIt'), () => pick(i, null), { variant: 'ghost', icon: 'users' });
            }
            else if (!ok && v.passPenalty)
                extra = h('span', { class: 'ch-num muted', text: signed(-1) });
            return h('li', { class: ok ? 'ok' : 'passed' }, icon(ok ? 'check' : 'skip', { label: tr(ok ? 'charades.correct' : 'charades.pass') }), h('span', { class: 'ch-text', text: c.text }), extra);
        }).filter((x) => x !== null);
        if (!recapShown.has(v.turn))
            rows.forEach((r, k) => { r.classList.add('anim-tile-in'); r.style.setProperty('--delay', `calc(var(--dur-ui) + var(--dur-tap) * ${k})`); });
        recapShown.add(v.turn);
        const preview = charades.reduce(room.getState(), { from: id, action: { type: 'continue' } }, { rng: createRng(1), now: () => Date.now() });
        const label = preview.phase === 'gameOver' ? 'charades.seeResults' : preview.round > v.round ? 'charades.seeScores' : 'charades.nextTurn';
        const gainText = tr('charades.gain', { points: signed(pts), who: whoOf(v) });
        const got = cards.filter((c) => c.result === 'correct').length;
        const count = h('strong', { class: 'ch-tally', text: signed(pts) });
        const gain = h('section', { class: 'ch-gain', attrs: { tabindex: '-1', 'data-focus': 'hero', 'aria-label': gainText } }, v.turnTeam !== null ? h('span', { class: 'ch-gain-who' }, pill(id)) : null, h('p', { class: 'ch-gain-line' }, ...(got ? [h('span', { text: tr('act.teamGot', { team: whoOf(v) }) }), count] : [h('span', { text: tr('act.noWords') })])));
        if (got && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
            const dur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-celebrate')) || 900;
            const t0 = performance.now();
            const stepN = (now) => {
                if (!count.isConnected)
                    return;
                const k = Math.min(1, (now - t0) / dur);
                count.textContent = signed(Math.round(pts * k));
                if (k < 1)
                    requestAnimationFrame(stepN);
                else {
                    count.classList.add('anim-bump');
                    cue('good');
                }
            };
            count.textContent = signed(0);
            requestAnimationFrame(stepN);
        }
        show(host, screen({
            title: tr('charades.recapTitle', { name: nameOf(id) }), onBack: io.exit, backKey: 'play.exit', help: GAME, layout: 'table', cls: 'ch-recap',
            main: [gain, rows.length ? h('ul', { class: 'ch-rows' }, ...rows) : h('p', { class: 'muted', text: tr('charades.noCards') })],
            side: scoresPanel(v),
            actions: [guarded(button(tr(label), () => next(v), { variant: 'primary', big: true, primaryKey: true }))],
        }));
        announce(gainText);
    }
    function next(before) {
        room.dispatch(before.turnPlayer, { type: 'continue' });
        save();
        const after = pub();
        if (after.phase !== 'gameOver' && after.round > before.round)
            return scoreboard(before.round);
        step();
    }
    function scoreboard(round) {
        const v = pub();
        const list = entries(v);
        const max = Math.max(1, ...list.map((e) => e.score));
        const top = Math.max(...list.map((e) => e.score));
        const fills = [];
        const rows = list.map((e) => {
            const fill = h('span', { class: 'ch-fill', attrs: { style: `--team: ${e.key.startsWith('t') ? `var(--pc-${Number(e.key.slice(1)) + 1})` : 'var(--c-primary)'}` } });
            fills.push([fill, Math.max(0, board[e.key] ?? 0) / max, Math.max(0, e.score) / max]);
            return h('li', {}, h('span', { class: 'ch-lead' }, e.score === top && top > 0 ? icon('crown', { label: tr('charades.leader') }) : null, e.tag), h('span', { class: 'ch-track' }, fill), h('span', { class: 'ch-num', text: String(e.score) }));
        });
        board = Object.fromEntries(list.map((e) => [e.key, e.score]));
        const title = tr('charades.scoresTitle', { round });
        show(host, screen({
            title, onBack: io.exit, backKey: 'play.exit', help: GAME, layout: 'stage', cls: 'ch-board',
            main: [h('ul', { class: 'ch-bars' }, ...rows)],
            actions: [button(tr('charades.nextTurn'), step, { variant: 'primary', big: true, primaryKey: true })],
        }));
        for (const [f, a] of fills)
            f.style.transform = `scaleX(${a})`;
        requestAnimationFrame(() => requestAnimationFrame(() => { for (const [f, , b] of fills)
            f.style.transform = `scaleX(${b})`; }));
        announce(title);
    }
    function results() {
        const v = pub();
        const teams = v.teamCount > 0;
        const win = v.winners ?? [];
        const winners = teams
            ? win.map((t) => ({ name: teamName(Number(t)), seat: Number(t) }))
            : win.map((pid) => ({ name: nameOf(pid), seat: seatOf(pid) }));
        const tie = win.length > 1;
        const headline = tie ? tr('charades.reason.tie')
            : tr('charades.win', { name: teams ? teamName(Number(win[0] ?? 0)) : nameOf(win[0] ?? '') });
        const standings = (teams
            ? v.teams.map((_, t) => ({ name: teamName(t), seat: t, s: v.teamScores[t] ?? 0 }))
            : v.players.map((p) => ({ name: nameOf(p.id), seat: seatOf(p.id), s: v.scores[p.id] ?? 0 })))
            .sort((a, b) => b.s - a.s).map((x) => ({ name: x.name, seat: x.seat, value: String(x.s) }));
        const hist = h('details', { class: 'card ch-hist' }, h('summary', { text: tr('charades.allCards') }), ...(v.history ?? []).filter((t) => t.cards.some((c) => c.result !== 'unfinished')).map((t) => h('div', { class: 'stack' }, h('h3', { class: 'ch-h', text: tr('charades.histTurn', { round: t.round, name: nameOf(t.player) }) }), h('ul', { class: 'ch-rows' }, ...t.cards.filter((c) => c.result !== 'unfinished').map((c) => h('li', { class: c.result === 'correct' ? 'ok' : 'passed' }, icon(c.result === 'correct' ? 'check' : 'skip', { label: tr(c.result === 'correct' ? 'charades.correct' : 'charades.pass') }), h('span', { class: 'ch-text', text: c.text }), c.by ? pill(c.by) : null))))));
        showResults(host, { io, gameId: GAME, score: { outcome: room.outcome(), players: room.players }, headline, reason: win.length ? tr('charades.reason.top') : undefined, winners, standings, reveal: [hist], board: !teams,
            awards: { list: v.awards, who: (id) => ({ name: nameOf(id), seat: seatOf(id) }) } });
    }
    save();
    step();
}
export const charadesUI = {
    id: GAME, titleKey: 'game.charades.title', descriptionKey: 'game.charades.description',
    min: charades.minPlayers, max: charades.maxPlayers, defaultPlayers: 4,
    settings: settingsForm, play,
};
