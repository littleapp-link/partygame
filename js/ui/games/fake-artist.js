import { h, show, onLeave } from "../dom.js";
import { announce, button, chip, handover, icon, loadStyle, onKey, playerColour, playerPill, screen, secretCard, shapeSvg, sheet, showResults, stepper, buildUp, } from "../kit.js";
import { drawCanvas, inkVar } from "../kit/canvas.js";
import { prefs, tr } from "../prefs.js";
import { createLocalRoom, restoreLocalRoom } from "../../engine/local.js";
import { fakeArtist } from "../../games/fake-artist/rules.js";
import { FAKE_ARTIST_CATEGORIES as CATS, FAKE_ARTIST_CATEGORY_LABELS, fakeArtistWordsFor } from "../../games/fake-artist/content/words.js";
import { makeStrokes } from "../../games/shared/strokes.js";
void loadStyle('css/fake-artist.css');
const GAME = 'fake-artist';
const SEAT_INK = [4, 8, 6, 5, 7, 3, 10, 2, 11, 9];
export const seatInk = (c) => inkVar(SEAT_INK[c - 1] ?? 1);
const reduced = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const durUi = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-ui')) || 180;
const replay = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
const sep = () => (prefs.lang === 'zh-Hant' ? '、' : ', ');
function radioChips(labelId, labels, value, onPick) {
    const items = labels.map((l, i) => {
        const c = chip(l, { onClick: () => pick(i) });
        c.setAttribute('role', 'radio');
        c.removeAttribute('aria-pressed');
        return c;
    });
    const el = h('div', { class: 'row', attrs: { role: 'radiogroup', 'aria-labelledby': labelId } }, ...items);
    const set = (j) => items.forEach((c, k) => { c.setAttribute('aria-checked', String(k === j)); c.tabIndex = k === j ? 0 : -1; });
    function pick(i) { set(i); onPick(i); }
    el.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        const i = items.indexOf(document.activeElement);
        if (!d || i < 0)
            return;
        e.preventDefault();
        const j = (i + d + items.length) % items.length;
        pick(j);
        items[j]?.focus();
    });
    set(value);
    return { el, set };
}
export function settingsForm() {
    const styles = ['point', 'secret'];
    let vote = 'point';
    let showCat = true;
    const cats = new Set();
    const catLabel = (c) => FAKE_ARTIST_CATEGORY_LABELS[c][prefs.lang === 'zh-Hant' ? 'zhHant' : 'en'];
    const summary = h('p', { class: 'fa-summary', attrs: { 'aria-live': 'polite' } });
    const rounds = stepper({ label: tr('fa.set.rounds'), value: 3, min: 1, max: 10, onChange: () => refresh() });
    const laps = stepper({ label: tr('fa.set.laps'), value: 2, min: 1, max: 3, onChange: () => refresh() });
    const voteHint = h('p', { class: 'muted fa-note' });
    const voteGroup = radioChips('fa-vote-l', [tr('fa.set.votePoint'), tr('fa.set.voteSecret')], 0, (i) => { vote = styles[i] ?? 'point'; refresh(); });
    const catChip = chip(tr('fa.set.showCategory'), { icon: 'eye', onClick: () => { showCat = !showCat; refresh(); } });
    const allChip = chip(tr('setup.all'), { onClick: () => { cats.clear(); refresh(); } });
    const catChips = CATS.map((c) => chip(catLabel(c), {
        onClick: () => { if (cats.has(c))
            cats.delete(c);
        else
            cats.add(c); if (cats.size === CATS.length)
            cats.clear(); refresh(); },
    }));
    function refresh() {
        voteHint.textContent = vote === 'point' ? tr('fa.set.votePointHint') : tr('fa.set.voteSecretHint');
        catChip.setAttribute('aria-pressed', String(showCat));
        allChip.setAttribute('aria-pressed', String(cats.size === 0));
        catChips.forEach((c, i) => c.setAttribute('aria-pressed', String(cats.has(CATS[i]))));
        summary.textContent = tr('fa.set.summary', { rounds: rounds.get(), laps: laps.get(), vote: vote === 'point' ? tr('fa.set.votePoint') : tr('fa.set.voteSecret') });
    }
    refresh();
    return {
        el: h('div', { class: 'stack fa-set' }, summary, h('div', { class: 'field-row' }, h('span', { text: tr('fa.set.rounds') }), rounds.el), h('div', { class: 'field-row' }, h('span', { text: tr('fa.set.laps') }), laps.el), h('div', { class: 'stack fa-group' }, h('span', { text: tr('fa.set.vote'), attrs: { id: 'fa-vote-l' } }), voteGroup.el, voteHint), h('div', { class: 'stack fa-group' }, h('div', { class: 'row' }, catChip), h('p', { class: 'muted fa-note', text: tr('fa.set.showCategoryNote') })), h('div', { class: 'stack fa-group', attrs: { role: 'group', 'aria-labelledby': 'fa-words-l' } }, h('span', { text: tr('fa.set.words'), attrs: { id: 'fa-words-l' } }), h('div', { class: 'row' }, allChip, ...catChips))),
        get: () => {
            const words = fakeArtistWordsFor(prefs.lang, cats.size ? CATS.filter((c) => cats.has(c)) : undefined);
            return { rounds: Math.min(rounds.get(), words.length), strokesEach: laps.get(), voteStyle: vote, showCategory: showCat, words };
        },
    };
}
function play(host, io) {
    const n = io.names.length;
    let room;
    if (io.resume !== undefined) {
        room = restoreLocalRoom(fakeArtist, io.resume);
        const got = room.players.map((p) => p.name);
        if (got.length !== n || got.some((nm, k) => nm !== io.names[k]) || !room.started)
            throw new Error('Resume mismatch');
    }
    else {
        room = createLocalRoom(fakeArtist, io.settings);
        for (const nm of io.names)
            room.addPlayer(nm);
        room.start();
    }
    const ids = room.players.map((p) => p.id);
    const seatOf = (id) => Math.max(0, ids.indexOf(id));
    const nameOf = (id) => io.names[seatOf(id)] ?? '';
    const pill = (id) => playerPill(nameOf(id), seatOf(id));
    const pub = () => { const { me: _me, ...rest } = room.view(ids[0]); return rest; };
    const save = () => io.saveResume(room.snapshot());
    const act = (from, a) => { room.dispatch(from, a); save(); step(); };
    const host1 = (a) => { room.dispatchAsHost(a); save(); step(); };
    const seen = new Set();
    let buSeq = io.resume !== undefined ? pub().revealSeq : 0;
    let held = null;
    let landed = false;
    let drew = null;
    const frame = (o) => show(host, screen({ ...o, onBack: io.exit, backKey: 'play.exit', help: GAME }));
    const curtain = (id, purpose, next) => handover(host, nameOf(id), next, { purpose: tr(purpose) });
    const picture = (strokes, cls, animate) => {
        const cv = drawCanvas({ label: tr('fa.canvasSr', { count: strokes.length }), colour: seatInk, cls });
        cv.setStrokes(strokes, { animate: reduced() ? undefined : animate });
        return cv;
    };
    const hint = (text) => h('p', { class: 'muted hintline', text });
    function step() {
        const v = pub();
        switch (v.phase) {
            case 'reveal': {
                const p = v.players.find((x) => !x.acked && !x.gone);
                if (p)
                    curtain(p.id, 'fa.purpose.card', () => roleCard(p.id, false));
                return;
            }
            case 'draw': return draw(v);
            case 'vote': {
                if (v.voteStyle === 'point')
                    return point(v);
                const open = v.players.filter((x) => !x.gone && !x.voted);
                if (open.length === v.players.filter((x) => !x.gone).length && !seen.has(`i${v.round}`))
                    return voteIntro(v);
                const p = open[0];
                if (p)
                    curtain(p.id, 'fa.purpose.vote', () => ballot(p.id));
                return;
            }
            case 'steal': return seen.has(`a${v.round}`) ? steal(v) : afterVotes(v);
            case 'roundEnd': {
                const caught = v.result !== null && v.accused === v.result.fakeId;
                return caught || seen.has(`a${v.round}`) ? roundEnd(v) : afterVotes(v);
            }
            case 'gameOver': return results(v);
        }
    }
    function roleCard(id, peek) {
        const me = () => room.view(id).me;
        const showCat = pub().showCategory;
        const card = secretCard(() => {
            const m = me();
            const cat = showCat && m.category ? tr('fa.card.category', { category: m.category }) : tr('fa.card.categoryHidden');
            return h('div', { class: 'fa-card' }, h('span', { class: 'chip fa-cat', text: cat }), h('p', { class: 'fa-big', text: m.word ?? tr('fa.card.fake') }));
        }, { caption: me().word !== null ? tr('fa.card.artistCaption') : tr('fa.card.fakeCaption') });
        const done = peek
            ? button(tr('fa.peek.hide'), () => step(), { variant: 'primary', big: true, icon: 'eye-off' })
            : button(tr('fa.card.hide'), () => act(id, { type: 'ack' }), { variant: 'primary', big: true, icon: 'eye-off' });
        frame({ title: tr('fa.card.title'), layout: 'single', cls: 'fa-secret', main: [hint(tr('fa.card.hint', { name: nameOf(id) })), card.el], actions: [done] });
    }
    function draw(v) {
        const drawer = v.drawerId;
        const seat = seatOf(drawer);
        const per = v.order.length;
        const lap = Math.floor(v.turn / per) + 1;
        const at = v.turn % per;
        const key = `${v.round}:${v.turn}`;
        const fresh = !seen.has(`d${key}`);
        seen.add(`d${key}`);
        const done = button(tr('fa.draw.done'), commit, { variant: 'primary', big: true, primaryKey: true, disabled: true });
        const redo = button(tr('fa.draw.redo'), clearLine, { variant: 'ghost', icon: 'undo', disabled: true });
        const cv = drawCanvas({
            label: tr('fa.canvasSr', { count: v.strokes.length }), editable: true, ink: seat + 1, width: 1, colour: seatInk, cls: 'fa-board',
            onStart: () => { redo.disabled = false; },
            onLine: () => { cv.setEditable(false); done.disabled = false; redo.disabled = false; },
        });
        cv.setStrokes(v.strokes, { animate: landed && !reduced() ? 'last' : undefined });
        landed = false;
        cv.el.style.setProperty('--fa-seat', playerColour(seat));
        cv.el.append(h('span', { class: 'fa-badge' }, shapeSvg(seat)));
        if (held?.key === key && held.lines.length) {
            cv.setPending(held.lines);
            cv.setEditable(false);
            done.disabled = false;
            redo.disabled = false;
        }
        held = null;
        const band = lap > 1 && at === 0 && fresh && !reduced() ? h('p', { class: 'fa-lap anim-slide-up', text: tr('fa.draw.lap', { lap, laps: v.strokesEach }) }) : null;
        if (band)
            cv.el.append(band);
        function clearLine() { cv.clearPending(); cv.setEditable(true); done.disabled = true; redo.disabled = true; }
        function commit() {
            const line = cv.pending()[0];
            if (!line)
                return;
            const s = makeStrokes(line, seat + 1, 1, 'resample')[0];
            if (!s)
                return;
            landed = true;
            drew = nameOf(drawer);
            act(drawer, { type: 'stroke', turn: v.turn, s });
        }
        const order = v.order.map((id, i) => {
            const c = chip(nameOf(id), { seat: seatOf(id), icon: i < at ? 'check' : undefined, on: i === at });
            if (i < at) {
                c.classList.add('done');
                c.append(h('span', { class: 'sr', text: tr('fa.draw.doneSr') }));
            }
            if (i === at)
                c.append(h('span', { class: 'sr', text: tr('fa.draw.nowSr') }));
            return h('li', {}, c);
        });
        const peekBtn = button(tr('fa.peek'), openPeek, { variant: 'ghost', icon: 'eye' });
        const hostSkip = button(tr('fa.host.skip'), () => {
            const s = sheet({
                title: tr('fa.host.skip'),
                body: [h('p', { text: tr('fa.host.skipBody', { name: nameOf(drawer) }) })],
                actions: [
                    button(tr('fa.host.keep'), () => s.close(), { variant: 'primary', big: true }),
                    button(tr('fa.host.skipGo', { name: nameOf(drawer) }), () => { s.close(); host1({ type: 'skip' }); }, { variant: 'danger', big: true, icon: 'skip' }),
                ],
            });
        }, { icon: 'skip', iconOnly: true, variant: 'ghost' });
        frame({
            title: tr('fa.draw.title', { lap, laps: v.strokesEach, turn: v.turn + 1, turns: v.totalTurns }), layout: 'table', cls: 'fa-draw', right: hostSkip,
            main: [
                h('div', { class: `fa-banner${fresh && !reduced() ? ' anim-slide-up' : ''}` }, pill(drawer), h('strong', { class: 'fa-yours', text: tr('turn.yourStroke', { name: nameOf(drawer) }) }), h('span', { class: 'muted', text: tr('fa.draw.hint') })),
                cv.el,
                h('div', { class: 'fa-tools' }, redo, v.category ? chip(tr('fa.card.category', { category: v.category })) : null),
            ],
            side: [h('h2', { class: 'fa-h', text: tr('fa.draw.order') }), h('ul', { class: 'fa-order' }, ...order),
                h('div', { class: 'row' }, peekBtn), h('p', { class: 'muted desk-only', text: tr('shell.keysGame', { keys: tr('fa.keys') }) })],
            actions: [done],
        });
        if (fresh)
            announce([drew ? tr('fa.draw.live', { name: drew }) : '', tr('fa.draw.turnLive', { name: nameOf(drawer) })].join(' ').trim());
        drew = null;
        if (band) {
            const t = window.setTimeout(() => band.remove(), parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-celebrate')) || 900);
            onLeave(() => clearTimeout(t));
        }
        onKey('Backspace', () => { if (!redo.disabled)
            clearLine(); });
        onKey('p', openPeek);
        onKey('P', openPeek);
        function openPeek() {
            const s = sheet({
                title: tr('fa.peek.who'),
                body: [h('div', { class: 'fa-grid' }, ...v.players.filter((p) => !p.gone).map((p) => h('button', { class: 'fa-pick', attrs: { type: 'button' }, on: { click: () => {
                                s.close();
                                held = { key, lines: cv.pending() };
                                curtain(p.id, 'fa.purpose.card', () => roleCard(p.id, true));
                            } } }, pill(p.id))))],
            });
        }
    }
    function voteIntro(v) {
        frame({
            title: tr('fa.vote.screen'), layout: 'table', cls: 'fa-intro',
            main: [h('p', { class: 'fa-big-q', text: tr('fa.vote.title') }), h('p', { text: tr('fa.vote.intro') }), picture(v.strokes, 'fa-small').el],
            actions: [button(tr('fa.vote.begin'), () => { seen.add(`i${v.round}`); step(); }, { variant: 'primary', big: true, icon: 'ballot' })],
        });
        announce(tr('fa.vote.title'));
    }
    function pickGrid(list, labelId, onPick) {
        const pills = list.map((id, i) => h('button', {
            class: 'fa-pick', attrs: { type: 'button', role: 'radio', 'aria-checked': 'false', tabindex: i === 0 ? '0' : '-1' },
            on: { click: () => { pills.forEach((b, k) => b.setAttribute('aria-checked', String(list[k] === id))); onPick(id); } },
        }, pill(id), icon('check', { cls: 'fa-tick' })));
        const el = h('div', { class: 'fa-grid', attrs: { role: 'radiogroup', 'aria-labelledby': labelId } }, ...pills);
        el.addEventListener('keydown', (e) => {
            const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
            const i = pills.indexOf(document.activeElement);
            if (!d || i < 0)
                return;
            e.preventDefault();
            const j = (i + d + pills.length) % pills.length;
            pills.forEach((b, k) => { b.tabIndex = k === j ? 0 : -1; });
            pills[j]?.focus();
        });
        return { el, first: pills[0] };
    }
    function ballot(id) {
        const v = pub();
        let pick = null;
        const confirm = button(tr('fa.vote.pick'), () => { if (pick)
            act(id, { type: 'vote', target: pick }); }, { variant: 'accent', big: true, primaryKey: true, disabled: true });
        const grid = pickGrid(v.players.filter((p) => !p.gone && p.id !== id).map((p) => p.id), 'fa-vote-hint', (t) => {
            pick = t;
            confirm.disabled = false;
            confirm.querySelector('span').textContent = tr('fa.vote.confirm', { name: nameOf(t) });
        });
        frame({ title: tr('fa.vote.yours'), layout: 'single', cls: 'fa-ballot',
            main: [h('p', { class: 'hintline', text: tr('fa.vote.hint'), attrs: { id: 'fa-vote-hint' } }), grid.el], actions: [confirm] });
        grid.first?.focus();
    }
    function point(v) {
        let pick = null;
        const accuse = button(tr('fa.point.pick'), () => { if (pick)
            host1({ type: 'accuse', target: pick }); }, { variant: 'accent', big: true, primaryKey: true, disabled: true });
        const grid = pickGrid(v.players.filter((p) => !p.gone).map((p) => p.id), 'fa-point-who', (t) => {
            pick = t;
            accuse.disabled = false;
            accuse.querySelector('span').textContent = tr('fa.point.accuse', { name: nameOf(t) });
        });
        const count = h('p', { class: 'fa-count', attrs: { 'aria-hidden': 'true' } });
        frame({
            title: tr('fa.point.title'), layout: 'table', cls: 'fa-point',
            main: [h('p', { text: tr('fa.point.hint') }), count, picture(v.strokes, 'fa-small').el],
            side: [h('h2', { class: 'fa-h', text: tr('fa.point.who'), attrs: { id: 'fa-point-who' } }), grid.el],
            actions: [accuse],
        });
        const timers = [];
        ['3', '2', '1', tr('fa.point.title')].forEach((s, i) => timers.push(window.setTimeout(() => {
            count.textContent = s;
            if (!reduced())
                replay(count, 'anim-pop');
        }, i * 1000)));
        onLeave(() => timers.forEach(clearTimeout));
        announce(tr('fa.point.hint'));
    }
    function afterVotes(v) {
        if (v.revealSeq <= buSeq) {
            accusation(v);
            return;
        }
        buSeq = v.revealSeq;
        void buildUp(host, { line: tr('buildup.brush'), title: tr('fa.acc.title'), onBack: io.exit, help: GAME, game: GAME }).then(() => accusation(v));
    }
    function accusation(v) {
        seen.add(`a${v.round}`);
        const accused = v.accused;
        const caught = v.phase === 'steal';
        const verdictText = accused === null ? tr('fa.acc.tie') : caught ? tr('fa.acc.caught') : tr('fa.acc.wrong');
        const votes = Object.entries(v.votes ?? {}).sort((a, b) => seatOf(a[0]) - seatOf(b[0]));
        const counted = Object.keys(v.tally ?? {}).sort((a, b) => (v.tally?.[b] ?? 0) - (v.tally?.[a] ?? 0) || seatOf(a) - seatOf(b));
        const rows = new Map();
        const bars = v.voteStyle === 'secret' && counted.length ? h('ul', { class: 'fa-bars' }, ...counted.map((id) => {
            const ticks = h('span', { class: 'fa-ticks', attrs: { 'aria-hidden': 'true' } });
            const num = h('span', { class: 'fa-num' });
            rows.set(id, { ticks, num, c: 0 });
            return h('li', {}, pill(id), ticks, num);
        })) : null;
        const addTick = (to, anim) => {
            const r = rows.get(to);
            if (!r)
                return;
            r.c++;
            r.ticks.append(h('span', { class: `fa-tickmark${anim ? ' anim-pop' : ''}` }));
            r.num.textContent = String(r.c);
            if (anim)
                replay(r.num, 'anim-bump');
        };
        const face = h('div', { class: 'fa-face' }, h('span', { class: 'fa-glyph', text: '?', attrs: { 'aria-hidden': 'true' } }));
        const box = h('section', { class: 'fa-acc' }, accused ? pill(accused) : h('span', { class: 'pill', attrs: { 'aria-hidden': 'true' } }, h('span', { class: 'pill-name', text: '?' })), face);
        const hero = button(tr('common.continue'), () => proceed(), { variant: 'primary', big: true, primaryKey: true });
        const flip = (anim) => {
            face.replaceChildren(h('strong', { class: anim ? 'fa-verdict anim-pop' : 'fa-verdict', text: verdictText }));
            hero.querySelector('span').textContent = caught && accused ? tr('fa.acc.steal', { name: nameOf(accused) }) : tr('fa.acc.seeWord');
            if (caught) {
                hero.classList.remove('primary');
                hero.classList.add('accent');
            }
            if (anim)
                replay(face, 'anim-flip');
            announce(accused ? tr('fa.acc.live', { name: nameOf(accused), verdict: verdictText }) : verdictText);
        };
        let timers = [];
        let running = false;
        const finish = () => {
            timers.forEach(clearTimeout);
            timers = [];
            running = false;
            for (const r of rows.values()) {
                r.ticks.replaceChildren();
                r.c = 0;
            }
            for (const [, to] of votes)
                addTick(to, false);
            flip(false);
        };
        const proceed = () => { if (running)
            finish();
        else
            step(); };
        frame({
            title: tr('fa.acc.title'), layout: 'table', cls: 'fa-accuse',
            main: [picture(v.strokes, 'fa-small').el, bars, box],
            actions: [hero],
        });
        if (reduced()) {
            finish();
            return;
        }
        running = true;
        const gap = Math.min(durUi(), 1400 / Math.max(1, votes.length));
        votes.forEach(([, to], i) => timers.push(window.setTimeout(() => addTick(to, true), gap * (i + 1))));
        timers.push(window.setTimeout(() => { running = false; timers = []; flip(true); }, gap * (votes.length + 1)));
        onLeave(() => timers.forEach(clearTimeout));
    }
    function steal(v) {
        const fake = v.accused;
        const input = h('input', { attrs: { type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', maxlength: '40', enterkeyhint: 'go', id: 'fa-guess' } });
        const go = button(tr('fa.steal.go'), () => { if (input.value.trim())
            act(fake, { type: 'steal', guess: input.value }); }, { variant: 'accent', big: true, primaryKey: true, disabled: true, cls: reduced() ? '' : 'anim-bob' });
        input.addEventListener('input', () => { go.disabled = !input.value.trim(); });
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) {
            e.preventDefault();
            go.click();
        } });
        frame({
            title: tr('fa.steal.title'), layout: 'single', cls: 'fa-steal',
            main: [h('p', { text: tr('fa.steal.prompt', { name: nameOf(fake) }) }),
                v.category ? chip(tr('fa.card.category', { category: v.category })) : null,
                h('label', { class: 'field', attrs: { for: 'fa-guess' } }, tr('fa.steal.label'), input)],
            actions: [go],
        });
        input.focus();
    }
    function roundEnd(v) {
        const r = v.result;
        if (!r)
            return;
        const first = !seen.has(`e${v.round}`);
        seen.add(`e${v.round}`);
        const anim = first && !reduced();
        const cv = picture(v.strokes, 'fa-board', anim ? 'all' : undefined);
        let focus = null;
        const legend = v.order.map((id) => {
            const b = h('button', { class: 'fa-leg', attrs: { type: 'button', 'aria-pressed': 'false' }, on: { click: () => {
                        focus = focus === seatOf(id) ? null : seatOf(id);
                        legend.forEach((x, k) => x.setAttribute('aria-pressed', String(focus === seatOf(v.order[k]))));
                        cv.highlight(focus === null ? null : (s) => s.c - 1 === focus);
                    } } }, pill(id), id === r.fakeId ? h('span', { class: 'fa-tag' }, icon('flag'), `(${tr('fa.fakeTag')})`) : null);
            return b;
        });
        const right = r.exact || r.accepted === true;
        const guessLine = r.guess === null ? null : h('p', { class: 'fa-guess' }, h('span', { text: tr('fa.end.guess', { name: nameOf(r.fakeId), guess: r.guess }) }), ' ', r.exact || r.accepted !== null ? h('strong', { class: right ? 'fa-ok' : 'fa-no' }, icon(right ? 'check' : 'close'), tr(right ? 'fa.end.right' : 'fa.end.wrongGuess')) : null);
        const judge = r.guess !== null && !r.exact && r.accepted === null
            ? h('div', { class: 'stack fa-judge' }, h('p', { class: 'muted', text: tr('fa.judge.ask') }), h('div', { class: 'row' }, button(tr('fa.judge.yes'), () => host1({ type: 'judge', accept: true }), { variant: 'ghost', icon: 'check' }), button(tr('fa.judge.no'), () => host1({ type: 'judge', accept: false }), { variant: 'ghost', icon: 'close' })))
            : null;
        const pts = v.order.filter((id) => r.roundScores[id]).map((id) => tr('fa.end.pointItem', { name: nameOf(id), points: r.roundScores[id] ?? 0 }));
        const standings = [...ids].sort((a, b) => (v.scores[b] ?? 0) - (v.scores[a] ?? 0) || seatOf(a) - seatOf(b));
        const last = v.round >= v.rounds;
        frame({
            title: tr('fa.end.title', { round: v.round, rounds: v.rounds }), layout: 'table', cls: 'fa-end',
            main: [
                h('div', { class: 'fa-word' }, h('span', { class: 'muted', text: tr('fa.end.word') }), h('strong', { class: anim ? 'anim-flip' : '', text: r.word })),
                guessLine,
                h('p', { class: 'fa-fake', text: tr('fa.end.fakeWas', { name: nameOf(r.fakeId) }) }),
                cv.el,
                hint(tr('fa.end.legend')),
                h('div', { class: 'fa-legend' }, ...legend),
            ],
            side: [
                h('p', { class: 'fa-points', text: tr('fa.end.points', { list: pts.join(sep()) }) }),
                judge,
                h('ol', { class: 'standings' }, ...standings.map((id, i) => h('li', {}, h('span', { class: 'rank', text: String(i + 1) }), pill(id), h('span', { class: `val${anim && r.roundScores[id] ? ' anim-bump' : ''}`, text: String(v.scores[id] ?? 0) })))),
            ],
            actions: [button(last ? tr('fa.seeResults') : tr('fa.next'), () => host1({ type: 'continue' }), { variant: 'primary', big: true, primaryKey: true })],
        });
        if (first)
            announce(`${tr('fa.end.word')}: ${r.word}. ${tr('fa.end.fakeWas', { name: nameOf(r.fakeId) })}`);
    }
    function results(v) {
        const winners = (v.winners ?? []).map((id) => ({ name: nameOf(id), seat: seatOf(id) }));
        const standings = [...ids].sort((a, b) => (v.scores[b] ?? 0) - (v.scores[a] ?? 0) || seatOf(a) - seatOf(b))
            .map((id) => ({ name: nameOf(id), seat: seatOf(id), value: String(v.scores[id] ?? 0) }));
        const gallery = (v.history ?? []).map((rec) => h('figure', { class: 'card fa-art' }, picture(rec.strokes, 'fa-thumb').el, h('figcaption', {}, h('strong', { text: rec.word }), h('span', { class: 'muted', text: tr('fa.end.fakeWas', { name: nameOf(rec.fakeId) }) }))));
        const one = winners.length === 1 ? winners[0] : undefined;
        const rec = (v.history ?? []).at(-1);
        const face = h('div', { class: 'fa-winreveal back' }, h('span', { class: 'fa-glyph', text: '?', attrs: { 'aria-hidden': 'true' } }));
        const front = () => {
            if (!rec)
                return;
            face.className = 'fa-winreveal front';
            face.replaceChildren(h('p', { class: 'fa-ww', text: tr('fa.win.word', { word: rec.word }) }), h('p', { class: 'fa-wf', text: tr('fa.win.fake', { name: nameOf(rec.fakeId) }) }));
        };
        const flipFirst = !seen.has('win') && !reduced();
        seen.add('win');
        if (!(rec && flipFirst))
            front();
        showResults(host, {
            io, gameId: GAME, score: { outcome: room.outcome(), players: room.players },
            headline: one ? tr('fa.wins', { name: one.name }) : tr('fa.winsShared'),
            reason: v.endReason === 'ended' ? tr('fa.reason.ended') : (v.rounds === 1 ? tr('fa.reason.top1') : tr('fa.reason.top', { rounds: v.rounds })),
            winners, standings, heroExtra: rec ? [face] : [],
            awards: { list: v.awards, who: (id) => ({ name: nameOf(id), seat: seatOf(id) }) },
            reveal: gallery.length ? [h('h2', { class: 'fa-h', text: tr('fa.gallery') }), h('div', { class: 'fa-gallery' }, ...gallery)] : [],
        });
        if (rec && flipFirst) {
            const half = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-flip')) || 560) / 2;
            let t2 = 0;
            const t1 = window.setTimeout(() => {
                face.classList.add('anim-flip-out');
                t2 = window.setTimeout(() => { front(); face.classList.add('anim-flip-in'); }, half);
            }, half * 2);
            onLeave(() => { clearTimeout(t1); clearTimeout(t2); });
        }
    }
    save();
    step();
}
export const fakeArtistUI = {
    id: GAME, titleKey: 'game.fakeArtist.title', descriptionKey: 'game.fakeArtist.description',
    min: fakeArtist.minPlayers, max: fakeArtist.maxPlayers, defaultPlayers: 5,
    settings: settingsForm, play,
};
