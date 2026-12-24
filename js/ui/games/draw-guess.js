import { h, onLeave, show } from "../dom.js";
import { cue } from "../sound.js";
import { announce, button, chip, handover, icon, onKey, playerPill, screen, secretCard, shapeSvg, sheet, showResults, stepper, timerRing, } from "../kit.js";
import { prefs, tr } from "../prefs.js";
import { createLocalRoom, restoreLocalRoom } from "../../engine/local.js";
import { drawGuess, maxRoundsFor } from "../../games/draw-guess/rules.js";
import { DRAW_DIFFICULTIES, drawWordsFor } from "../../games/draw-guess/content/words.js";
import { MAX_POINTS_CLASSIC, MAX_STROKES_CLASSIC } from "../../games/shared/strokes.js";
import { board, boardKeys, durMs, hint, key, picture, reduced } from "./draw-guess/board.js";
const GAME = 'draw-guess';
const PICK_SECONDS = 15;
export function settingsForm(count) {
    let n = count;
    let showLength = true;
    let touched = false;
    const diffs = new Set(['easy', 'medium']);
    const words = () => drawWordsFor(prefs.lang, DRAW_DIFFICULTIES.filter((d) => diffs.has(d)));
    const summary = h('p', { class: 'dg-summary', attrs: { 'aria-live': 'polite' } });
    const rounds = stepper({ label: tr('draw.set.rounds'), value: n <= 6 ? 2 : 1, min: 1, max: 5, onChange: () => { touched = true; refresh(); } });
    const secs = stepper({ label: tr('draw.set.drawTime'), value: 80, min: 30, max: 180, step: 10, onChange: () => refresh() });
    const choices = stepper({ label: tr('draw.set.choices'), value: 3, min: 1, max: 4, onChange: () => refresh() });
    const note = h('p', { class: 'muted dg-note' });
    const lenChip = chip(tr('draw.set.length'), { icon: 'eye', onClick: () => { showLength = !showLength; refresh(); } });
    const diffChips = DRAW_DIFFICULTIES.map((d) => chip(tr(key(`draw.diff.${d}`)), {
        onClick: () => { if (diffs.has(d)) {
            if (diffs.size > 1)
                diffs.delete(d);
        }
        else
            diffs.add(d); refresh(); },
    }));
    function refresh() {
        const pack = words().length;
        choices.setRange(1, Math.max(1, Math.min(4, Math.floor(pack / n))));
        const max = Math.max(1, maxRoundsFor(n, choices.get(), pack));
        rounds.setRange(1, max);
        note.textContent = max < 5 ? tr('draw.set.clamp', { count: n, max }) : '';
        lenChip.setAttribute('aria-pressed', String(showLength));
        diffChips.forEach((c, i) => c.setAttribute('aria-pressed', String(diffs.has(DRAW_DIFFICULTIES[i]))));
        summary.textContent = tr('draw.set.summary', { rounds: rounds.get(), seconds: secs.get(), choices: choices.get() });
    }
    refresh();
    return {
        el: h('div', { class: 'stack dg-set' }, summary, h('div', { class: 'field-row' }, h('span', { text: tr('draw.set.rounds') }), rounds.el), note, h('div', { class: 'field-row' }, h('span', { text: tr('draw.set.drawTime') }), secs.el), h('div', { class: 'field-row' }, h('span', { text: tr('draw.set.choices') }), choices.el), h('div', { class: 'row' }, lenChip), h('div', { class: 'stack dg-group', attrs: { role: 'group', 'aria-labelledby': 'dg-diff-l' } }, h('span', { text: tr('draw.set.difficulty'), attrs: { id: 'dg-diff-l' } }), h('div', { class: 'row' }, ...diffChips))),
        onCount(c) {
            n = c;
            if (!touched) {
                rounds.setRange(1, 5);
                rounds.set(n <= 6 ? 2 : 1);
            }
            refresh();
        },
        get: () => {
            refresh();
            return {
                variant: 'classic', words: words(), guessInput: 'spoken', rounds: rounds.get(), choices: choices.get(), drawSeconds: secs.get(),
                guessSeconds: 30, showLength, startWith: 'pack', stars: true,
            };
        },
    };
}
function wordChip(word) {
    const label = h('span', { class: 'dg-chip-l', text: tr('draw.chip.hold') });
    const sr = h('span', { class: 'sr', text: tr('draw.chip.sr'), attrs: { id: 'dg-chip-sr' } });
    const el = h('button', { class: 'dg-chip', attrs: { type: 'button', 'aria-pressed': 'false', 'aria-describedby': 'dg-chip-sr' } }, icon('eye'), label);
    let shown = null;
    let hold = 0;
    let auto = 0;
    const showWord = () => {
        if (shown)
            return;
        shown = h('span', { class: 'dg-chip-w', text: word() });
        label.replaceWith(shown);
        el.classList.add('on');
        el.setAttribute('aria-pressed', 'true');
    };
    const hide = () => {
        clearTimeout(hold);
        clearTimeout(auto);
        auto = 0;
        if (!shown)
            return;
        shown.replaceWith(label);
        shown = null;
        el.classList.remove('on');
        el.setAttribute('aria-pressed', 'false');
    };
    el.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0)
            return;
        try {
            el.setPointerCapture(e.pointerId);
        }
        catch { }
        clearTimeout(hold);
        hold = window.setTimeout(showWord, 150);
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave'])
        el.addEventListener(t, () => { if (!auto)
            hide(); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('click', (e) => {
        if (e.detail !== 0)
            return;
        showWord();
        clearTimeout(auto);
        auto = window.setTimeout(() => { auto = 0; hide(); }, 2000);
    });
    const keyHold = (e, down) => {
        if (e.key !== 'w' && e.key !== 'W')
            return false;
        if (down && !e.repeat && !e.ctrlKey && !e.metaKey)
            showWord();
        if (!down)
            hide();
        return true;
    };
    return { el: h('span', { class: 'dg-chip-wrap' }, el, sr), hide, keyHold };
}
function play(host, io) {
    const n = io.names.length;
    const start = ((io.startSeat % n) + n) % n;
    const order = io.names.map((_, k) => io.names[(k + start) % n]);
    let room;
    const resumed = io.resume !== undefined;
    if (resumed) {
        room = restoreLocalRoom(drawGuess, io.resume);
        const got = room.players.map((p) => p.name);
        if (got.length !== n || got.some((nm, k) => nm !== order[k]) || !room.started)
            throw new Error('Resume mismatch');
    }
    else {
        room = createLocalRoom(drawGuess, { ...io.settings, variant: 'classic', guessInput: 'spoken' });
        for (const nm of order)
            room.addPlayer(nm);
        room.start();
    }
    const ids = room.players.map((p) => p.id);
    const seatOf = (id) => (Math.max(0, ids.indexOf(id)) + start) % n;
    const nameOf = (id) => io.names[seatOf(id)] ?? '';
    const pill = (id) => playerPill(nameOf(id), seatOf(id));
    const cv = (id) => room.view(id);
    const pub = () => {
        const d = cv(ids[0]).drawerId;
        const { me: _me, ...rest } = cv((d === ids[0] ? ids[1] : ids[0]));
        return rest;
    };
    const save = () => io.saveResume(room.snapshot());
    const act = (from, a) => { room.dispatch(from, a); save(); step(); };
    const seen = new Set();
    const lines = new Map();
    const ends = new Map();
    let atCurtain = resumed;
    const resumeTurn = resumed ? pub().turn : -1;
    const frame = (o) => show(host, screen({ ...o, onBack: io.exit, backKey: 'play.exit', help: GAME }));
    const curtain = (id, purpose, next) => handover(host, nameOf(id), next, { purpose: tr(purpose) });
    const byScore = (v) => [...ids].sort((a, b) => (v.scores[b] ?? 0) - (v.scores[a] ?? 0) || seatOf(a) - seatOf(b));
    const scoreList = (v, bump = new Set()) => h('ol', { class: 'standings' }, ...byScore(v).map((id, i) => h('li', {}, h('span', { class: 'rank', text: String(i + 1) }), pill(id), h('span', { class: `val${bump.has(id) ? ' anim-bump' : ''}`, text: String(v.scores[id] ?? 0) }))));
    function step() {
        const v = pub();
        switch (v.phase) {
            case 'choose':
                atCurtain = false;
                return curtain(v.drawerId, 'draw.purpose.pick', () => pick(v.drawerId));
            case 'draw':
                if (atCurtain) {
                    atCurtain = false;
                    return curtain(v.drawerId, 'draw.purpose.draw', () => draw());
                }
                return draw();
            case 'turnEnd': return turnEnd(v);
            default: return results(v);
        }
    }
    function pick(id) {
        let chosen = false;
        const options = () => cv(id).me.options ?? [];
        const choose = (i) => { if (!chosen) {
            chosen = true;
            act(id, { type: 'choose', index: i });
        } };
        const card = secretCard(() => h('div', { class: 'dg-opts' }, ...options().map((w, i) => h('button', {
            class: 'dg-opt anim-flip', attrs: { type: 'button' }, on: { click: () => choose(i) },
            ...(reduced() ? {} : { attrs: { type: 'button', style: `animation-delay: calc(var(--dur-tap) * ${i})` } }),
        }, h('span', { class: 'dg-optn', text: String(i + 1), attrs: { 'aria-hidden': 'true' } }), h('span', { class: 'dg-optw', text: w })))), { caption: tr('draw.pick.caption'), onShow: () => card.el.querySelector('.dg-opt')?.focus() });
        const ring = timerRing(PICK_SECONDS, { onEnd: autoPick });
        frame({ title: tr('draw.pick.title'), layout: 'single', cls: 'dg-pick', right: ring.el, main: [hint(tr('draw.pick.hint', { name: nameOf(id) })), card.el] });
        ring.start();
        card.el.querySelector('.dg-opt')?.focus();
        for (let k = 1; k <= 4; k++)
            onKey(String(k), () => { if (!card.isHidden() && k <= options().length)
                choose(k - 1); });
        let t = 0;
        onLeave(() => clearTimeout(t));
        function autoPick() {
            if (chosen)
                return;
            const k = Math.floor(Math.random() * Math.max(1, options().length));
            if (reduced() || card.isHidden()) {
                choose(k);
                return;
            }
            card.el.querySelectorAll('.dg-opt').forEach((b, i) => b.classList.add(i === k ? 'anim-pop' : 'dg-fade'));
            t = window.setTimeout(() => choose(k), durMs('--dur-reveal', 420));
        }
    }
    function draw() {
        const v = pub();
        const drawer = v.drawerId;
        const turn = v.turn;
        const fresh = !seen.has(`d${turn}`);
        seen.add(`d${turn}`);
        if (!lines.has(turn))
            lines.set(turn, v.strokes.map(() => 1));
        if (!ends.has(turn))
            ends.set(turn, turn === resumeTurn ? Math.max(v.endsAt ?? 0, Date.now() + 15000) : v.endsAt ?? Date.now());
        let over = false;
        let open = null;
        const b = board({
            strokes: () => pub().strokes,
            seq: () => pub().inkSeq,
            send: (a) => { room.dispatch(drawer, { type: 'ink', step: null, ...a }); save(); },
            maxPoints: MAX_POINTS_CLASSIC, maxStrokes: MAX_STROKES_CLASSIC,
        }, { cls: 'dg-canvas', label: tr('draw.canvasSr'), lines: lines.get(turn) });
        const wc = wordChip(() => cv(drawer).me.word ?? '');
        const total = v.length?.reduce((a, x) => a + x, 0) ?? 0;
        const tiles = v.length ? h('span', { class: 'dg-tiles', attrs: { role: 'img', 'aria-label': tr('draw.lengthSr', { count: total }) } }, ...v.length.map((len) => h('span', { class: 'dg-word' }, ...Array.from({ length: len }, () => h('span', { class: 'dg-tile' }))))) : null;
        const secs = h('span', { class: 'dg-secs', attrs: { 'aria-hidden': 'true' } });
        secs.hidden = true;
        const ring = timerRing(v.drawSeconds, { endsAt: ends.get(turn), onEnd: timeUp, onSecond: (left) => {
                secs.hidden = left > 5 || left === 0;
                if (secs.hidden)
                    return;
                secs.textContent = tr('dg.secsLeft', { n: left });
                const num = ring.el.querySelector('.timer-num');
                if (num) {
                    num.classList.remove('anim-bump');
                    void num.offsetWidth;
                    num.classList.add('anim-bump');
                }
                cue('tick');
            } });
        const award = button(tr('draw.award'), openAward, { variant: 'primary', big: true, icon: 'check', primaryKey: true });
        frame({
            title: tr('draw.title', { name: nameOf(drawer), turn, turns: v.rounds * n }), layout: 'table', cls: 'dg-draw', right: ring.el,
            main: [h('div', { class: 'dg-board' }, h('div', { class: 'dg-top' }, tiles, wc.el, secs), b.canvas.el, h('div', { class: 'dg-rail' }, b.tools, b.meter))],
            side: [hint(tr('draw.hint')), h('h2', { class: 'dg-h', text: tr('draw.scores') }), scoreList(v),
                h('p', { class: 'muted desk-only', text: tr('shell.keysGame', { keys: tr('draw.keys') }) })],
            actions: [award],
        });
        ring.start();
        const boardEl = b.canvas.el.closest('.dg-board');
        b.canvas.el.addEventListener('pointerup', () => { if (!boardEl || reduced())
            return; boardEl.classList.remove('anim-bump'); void boardEl.offsetWidth; boardEl.classList.add('anim-bump'); });
        if (fresh)
            announce(tr('draw.title', { name: nameOf(drawer), turn, turns: v.rounds * n }));
        const offKeys = boardKeys(() => b, wc.keyHold);
        const blur = () => wc.hide();
        const vis = () => { if (document.visibilityState === 'hidden')
            wc.hide(); };
        window.addEventListener('blur', blur);
        window.addEventListener('pagehide', blur);
        document.addEventListener('visibilitychange', vis);
        let t = 0;
        onLeave(() => {
            offKeys();
            clearTimeout(t);
            ring.stop();
            open?.close();
            window.removeEventListener('blur', blur);
            window.removeEventListener('pagehide', blur);
            document.removeEventListener('visibilitychange', vis);
        });
        function timeUp() {
            if (over)
                return;
            over = true;
            open?.close();
            wc.hide();
            b.setEnabled(false);
            award.disabled = true;
            b.canvas.el.append(h('div', { class: `dg-timeup${reduced() ? '' : ' anim-pop'}`, text: tr('draw.timeUp') }));
            announce(tr('draw.timeUp'));
            t = window.setTimeout(() => act(drawer, { type: 'timeUp' }), Math.max(300, durMs('--dur-celebrate', 900)));
        }
        function openAward() {
            if (over)
                return;
            let to = null;
            const go = button(tr('draw.award'), () => {
                if (!to || over)
                    return;
                over = true;
                s.close();
                cue('good');
                seen.add(`g${v.turn}`);
                announce(tr('draw.awardLive', { name: nameOf(to) }));
                act(drawer, { type: 'award', to });
            }, { variant: 'primary', big: true, disabled: true, icon: 'check' });
            const list = v.players.filter((p) => p.id !== drawer && !p.gone).map((p) => p.id);
            const picks = list.map((id, i) => h('button', {
                class: 'dg-pick-p', attrs: { type: 'button', role: 'radio', 'aria-checked': 'false', tabindex: i === 0 ? '0' : '-1' },
                on: { click: () => {
                        to = id;
                        picks.forEach((x, k) => x.setAttribute('aria-checked', String(list[k] === id)));
                        go.disabled = false;
                        go.querySelector('span').textContent = tr('draw.award.confirm', { name: nameOf(id) });
                    } },
            }, pill(id), icon('check', { cls: 'dg-tick' })));
            const grid = h('div', { class: 'dg-grid', attrs: { role: 'radiogroup', 'aria-labelledby': 'dg-award-h' } }, ...picks);
            grid.addEventListener('keydown', (e) => {
                const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
                const i = picks.indexOf(document.activeElement);
                if (!d || i < 0)
                    return;
                e.preventDefault();
                const j = (i + d + picks.length) % picks.length;
                picks.forEach((x, k) => { x.tabIndex = k === j ? 0 : -1; });
                picks[j]?.focus();
            });
            const s = sheet({
                title: tr('draw.award'), body: [hint(tr('draw.award.hint'), 'dg-award-h'), grid],
                actions: [go, button(tr('draw.award.none'), () => s.close(), { variant: 'ghost', big: true })],
                onClose: () => { open = null; },
            });
            open = s;
            picks[0]?.focus();
        }
    }
    function turnEnd(v) {
        const drawer = v.drawerId;
        const first = !seen.has(`e${v.turn}`);
        seen.add(`e${v.turn}`);
        const anim = first && !reduced();
        const art = picture(v.strokes, tr('draw.end.title', { name: nameOf(drawer) }), `dg-canvas${anim ? ' dg-zoom' : ''}`);
        const got = v.players.find((p) => p.points !== null);
        art.el.append(got
            ? h('div', { class: `dg-stamp${anim ? ' anim-pop' : ''}` }, h('span', { class: 'dg-gotit', text: tr('dg.gotIt') }), h('span', { text: v.answer ?? '' }))
            : h('div', { class: `dg-stamp${anim ? ' anim-pop' : ''}`, text: tr('dg.itWas', { word: v.answer ?? '' }) }));
        if (first && !seen.has(`g${v.turn}`))
            cue(got ? 'good' : 'bad');
        const row = (id, text, pts) => h('li', {}, shapeSvg(seatOf(id)), h('span', { text }), h('strong', { class: `dg-pts${anim ? ' anim-pop' : ''}`, text: `+${pts}` }));
        const result = got
            ? h('ul', { class: 'dg-result' }, row(got.id, tr('draw.end.got', { name: nameOf(got.id) }), got.points ?? 0), row(drawer, tr('draw.end.drew', { name: nameOf(drawer) }), 1))
            : h('p', { class: 'dg-nobody', text: tr('draw.nobody') });
        const last = isLast(v);
        frame({
            title: tr('draw.end.title', { name: nameOf(drawer) }), layout: 'table', cls: 'dg-end',
            main: [art.el, result],
            side: [h('h2', { class: 'dg-h', text: tr('draw.scores') }), scoreList(v, anim && got ? new Set([got.id, drawer]) : undefined)],
            actions: [button(last ? tr('draw.seeResults') : tr('draw.next'), () => act(drawer, { type: 'continue' }), { variant: 'primary', big: true, primaryKey: true })],
        });
        if (first)
            announce(`${tr('draw.endLive', { word: v.answer ?? '' })} ${got ? tr('draw.awardLive', { name: nameOf(got.id) }) : tr('draw.nobody')}`);
    }
    const isLast = (v) => v.round >= v.rounds && ids.slice(ids.indexOf(v.drawerId) + 1).every((id) => v.players.find((p) => p.id === id)?.gone);
    function results(v) {
        const winners = (v.winners ?? []).map((id) => ({ name: nameOf(id), seat: seatOf(id) }));
        const standings = byScore(v).map((id) => ({ name: nameOf(id), seat: seatOf(id), value: String(v.scores[id] ?? 0) }));
        const gallery = (v.history ?? []).map((rec) => h('figure', { class: 'card dg-art' }, picture(rec.strokes, tr('draw.end.title', { name: nameOf(rec.drawerId) }), 'dg-thumb').el, h('figcaption', {}, h('strong', { text: rec.word }), h('span', { class: 'muted', text: tr('draw.end.drew', { name: nameOf(rec.drawerId) }) }))));
        const one = winners.length === 1 ? winners[0] : undefined;
        const hist = (v.history ?? []).filter((r) => r.strokes.length);
        const best = [...hist].reverse().find((r) => (v.winners ?? []).includes(r.drawerId)) ?? hist.at(-1);
        const winArt = best ? h('figure', { class: 'dg-winart' }, picture(best.strokes, tr('draw.end.title', { name: nameOf(best.drawerId) }), 'dg-thumb', reduced() ? undefined : 'all').el, h('figcaption', {}, h('strong', { text: best.word }), h('span', { text: tr('draw.end.drew', { name: nameOf(best.drawerId) }) }))) : null;
        showResults(host, {
            io, gameId: GAME, score: { outcome: room.outcome(), players: room.players }, cls: 'dg-results', heroExtra: winArt ? [winArt] : [],
            headline: one ? tr('draw.wins', { name: one.name }) : tr('draw.winsShared'),
            reason: v.endReason === 'ended' ? tr('draw.reason.ended') : v.endReason === 'deckEmpty' ? tr('draw.reason.deck') : (v.rounds === 1 ? tr('draw.reason.round1') : tr('draw.reason.rounds', { rounds: v.rounds })),
            winners, standings,
            awards: { list: v.awards, who: (id) => ({ name: nameOf(id), seat: seatOf(id) }) },
            reveal: gallery.length ? [h('h2', { class: 'dg-h', text: tr('draw.gallery') }), h('div', { class: 'dg-gallery' }, ...gallery)] : [],
        });
    }
    save();
    step();
}
export const drawGuessUI = {
    id: GAME, titleKey: 'game.drawGuess.title', descriptionKey: 'game.drawGuess.description',
    min: drawGuess.minPlayers, max: drawGuess.maxPlayers, defaultPlayers: 4,
    settings: settingsForm, play,
};
