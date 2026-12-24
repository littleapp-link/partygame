import { h, show, onLeave } from "../dom.js";
import { cue } from "../sound.js";
import { announce, button, chip, handover, icon, loadStyle, onKey, playerPill, screen, secretCard, sheet, showResults, stepper, timerRing, buildUp, } from "../kit.js";
import { prefs, tr } from "../prefs.js";
import { createLocalRoom, restoreLocalRoom } from "../../engine/local.js";
import { whosTheSpy } from "../../games/whos-the-spy/rules.js";
import { pairsFor } from "../../games/whos-the-spy/content/pairs.js";
void loadStyle('css/spy.css');
const GAME = 'whos-the-spy';
const CATS = ['food', 'home', 'places', 'things', 'activities', 'animals'];
const TIMERS = [0, 30, 60, 90];
const BLANK_MIN = 6;
const maxBad = (n) => Math.max(1, Math.floor((n - 1) / 2));
const reduced = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const durUi = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-ui')) || 180;
const replay = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
const flipMs = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-flip')) || 560;
const roleName = (r) => tr(`spy.role.${r}`);
function roving(group, items, pick) {
    group.addEventListener('keydown', (e) => {
        const i = items.indexOf(document.activeElement);
        if (i < 0)
            return;
        const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (!d)
            return;
        e.preventDefault();
        let j = i;
        do
            j = (j + d + items.length) % items.length;
        while (items[j]?.disabled && j !== i);
        for (const [k, b] of items.entries())
            b.tabIndex = k === j ? 0 : -1;
        items[j]?.focus();
        pick?.(j);
    });
}
export function settingsForm(count) {
    let n = count;
    let blank = false;
    let touched = false;
    let syncing = false;
    let timer = 0;
    const cats = new Set();
    const defSpies = () => (n >= 9 ? 2 : 1);
    const maxSpies = () => Math.max(1, maxBad(n) - (blank ? 1 : 0));
    const summary = h('p', { class: 'muted spy-summary', attrs: { 'aria-live': 'polite' } });
    const clamp = h('p', { class: 'muted spy-note' });
    const spies = stepper({
        label: tr('spy.set.spies'), value: defSpies(), min: 1, max: maxSpies(),
        onChange: () => { if (!syncing)
            touched = true; refresh(); },
    });
    const blankChip = chip(tr('spy.set.blank'), { icon: 'users', onClick: () => { blank = !blank; refresh(); } });
    const blankNote = h('p', { class: 'muted spy-note' });
    const timerChips = TIMERS.map((s) => {
        const c = chip(s ? tr('setup.seconds', { n: s }) : tr('setup.off'), { onClick: () => { timer = s; refresh(); } });
        c.setAttribute('role', 'radio');
        c.removeAttribute('aria-pressed');
        return c;
    });
    const timerGroup = h('div', { class: 'row', attrs: { role: 'radiogroup', 'aria-labelledby': 'spy-timer-l' } }, ...timerChips);
    roving(timerGroup, timerChips, (i) => { timer = TIMERS[i] ?? 0; refresh(); });
    const allChip = chip(tr('setup.all'), { onClick: () => { cats.clear(); refresh(); } });
    const catChips = CATS.map((c) => chip(tr(`spy.cat.${c}`), {
        onClick: () => { if (cats.has(c))
            cats.delete(c);
        else
            cats.add(c); if (cats.size === CATS.length)
            cats.clear(); refresh(); },
    }));
    function refresh() {
        const canBlank = n >= BLANK_MIN;
        if (!canBlank)
            blank = false;
        syncing = true;
        spies.setRange(1, maxSpies());
        if (!touched)
            spies.set(Math.min(defSpies(), maxSpies()));
        syncing = false;
        const s = spies.get();
        clamp.textContent = s >= maxSpies() && maxSpies() < 4 ? tr('setup.clampNote', { count: n, max: maxSpies() }) : '';
        blankChip.disabled = !canBlank;
        blankChip.setAttribute('aria-pressed', String(blank));
        blankNote.textContent = canBlank ? tr('spy.set.blankNote') : tr('spy.set.blankNeed');
        for (const [i, c] of timerChips.entries()) {
            const on = TIMERS[i] === timer;
            c.setAttribute('aria-checked', String(on));
            c.tabIndex = on ? 0 : -1;
        }
        allChip.setAttribute('aria-pressed', String(cats.size === 0));
        for (const [i, c] of catChips.entries())
            c.setAttribute('aria-pressed', String(cats.has(CATS[i])));
        summary.textContent = tr('spy.set.summary', {
            spies: s, blank: blank ? tr('spy.set.blank') : tr('spy.set.blankOff'),
            timer: timer ? tr('setup.seconds', { n: timer }) : tr('setup.off'),
        });
    }
    refresh();
    return {
        el: h('div', { class: 'stack spy-set' }, summary, h('div', { class: 'field-row' }, h('span', { text: tr('spy.set.spies') }), spies.el), clamp, h('div', { class: 'stack spy-group' }, h('div', { class: 'row' }, blankChip), blankNote), h('div', { class: 'stack spy-group' }, h('span', { text: tr('spy.set.timer'), attrs: { id: 'spy-timer-l' } }), timerGroup), h('div', { class: 'stack spy-group', attrs: { role: 'group', 'aria-labelledby': 'spy-words-l' } }, h('span', { text: tr('spy.set.words'), attrs: { id: 'spy-words-l' } }), h('div', { class: 'row' }, allChip, ...catChips))),
        onCount(c) { n = c; refresh(); },
        get: () => ({
            spies: Math.min(spies.get(), maxSpies()),
            blank,
            pairs: pairsFor(prefs.lang, cats.size ? CATS.filter((c) => cats.has(c)) : undefined),
            describeSeconds: timer || null,
        }),
    };
}
function play(host, io) {
    const n = io.names.length;
    const order = io.names.map((_, k) => (k + io.startSeat) % n);
    let room;
    if (io.resume !== undefined) {
        const snap = io.resume;
        room = restoreLocalRoom(whosTheSpy, snap);
        const got = room.players.map((p) => p.name);
        if (got.length !== n || got.some((nm, k) => nm !== io.names[order[k]]) || !room.started)
            throw new Error('Resume mismatch');
    }
    else {
        room = createLocalRoom(whosTheSpy, io.settings);
        for (const k of order)
            room.addPlayer(io.names[k]);
        room.start();
    }
    const ids = room.players.map((p) => p.id);
    const settings = (io.resume !== undefined ? io.resume.settings : io.settings);
    const seatOf = (id) => order[ids.indexOf(id)] ?? 0;
    const nameOf = (id) => io.names[seatOf(id)] ?? '';
    const pill = (id) => playerPill(nameOf(id), seatOf(id));
    const pub = () => { const { me: _me, ...rest } = room.view(ids[0]); return rest; };
    const save = () => io.saveResume(room.snapshot());
    const act = (from, a) => { room.dispatch(from, a); save(); step(); };
    const seen = new Set();
    let buSeq = io.resume !== undefined ? pub().revealSeq : 0;
    let ring = null;
    let clock = null;
    const frame = (o) => show(host, screen({ ...o, onBack: io.exit, backKey: 'play.exit', help: GAME }));
    const curtain = (id, purpose, next) => handover(host, nameOf(id), next, { purpose: tr(purpose) });
    function step() {
        const v = pub();
        const alive = v.players.filter((p) => p.alive);
        switch (v.phase) {
            case 'reveal': {
                const p = v.players.find((x) => !x.done);
                if (p)
                    curtain(p.id, 'spy.phase.reveal', () => wordCard(p.id, false));
                return;
            }
            case 'describe': return describe(v);
            case 'vote': {
                const key = `${v.round}:${v.candidates ? 'r' : 'v'}`;
                if (v.candidates && v.lastVotes && !seen.has(`t${key}`))
                    return afterVotes(v, `t${key}`);
                if (alive.every((x) => !x.done) && !seen.has(`i${key}`))
                    return voteIntro(v, `i${key}`);
                const p = alive.find((x) => !x.done);
                if (p)
                    curtain(p.id, 'spy.purpose.vote', () => ballot(p.id));
                return;
            }
            case 'blankGuess':
            case 'elimination': return afterVotes(v, `x${v.round}:${v.phase}`);
            case 'gameOver': return results(v);
        }
    }
    function wordCard(id, peek) {
        const card = secretCard(() => {
            const w = room.view(id).me.word;
            return w !== null
                ? h('p', { class: 'spy-word', text: w })
                : h('p', { class: 'spy-word' }, h('span', { text: '?', attrs: { 'aria-hidden': 'true' } }), h('span', { class: 'sr', text: tr('spy.card.noWordSr') }));
        }, { caption: room.view(id).me.word !== null ? tr('spy.card.caption') : tr('spy.card.noWord') });
        const done = peek
            ? button(tr('spy.peek.hide'), () => describe(pub()), { variant: 'primary', big: true, icon: 'eye-off' })
            : button(tr('spy.reveal.hide'), () => act(id, { type: 'ack' }), { variant: 'primary', big: true, icon: 'eye-off' });
        frame({
            title: tr('spy.yourWord'), layout: 'single', cls: 'spy-secret',
            main: [h('p', { class: 'muted hintline', text: tr('spy.card.hint', { name: nameOf(id) }) }), card.el],
            actions: [done],
        });
    }
    function describe(v) {
        const sp = v.speakerId;
        const alive = v.players.filter((p) => p.alive);
        const at = alive.findIndex((p) => p.id === sp);
        const nextP = alive[at + 1];
        const key = `${v.round}:${sp}`;
        const fresh = ring?.key !== key;
        const secs = settings.describeSeconds;
        ring?.t.stop();
        ring = secs ? { key, t: timerRing(secs, clock?.key === key ? { endsAt: clock.endsAt } : {}) } : null;
        const hero = h('section', { class: 'card spy-hero' }, h('div', { class: 'spy-hero-top' }, h('span', { class: 'muted', text: tr('spy.describe.now') }), ring ? ring.t.el : null), h('div', { class: `spy-hero-body${fresh ? ' anim-slide-up' : ''}` }, pill(sp), h('p', { class: 'spy-speaker', text: nameOf(sp) }), h('p', { class: 'muted', text: nextP ? tr('spy.describe.next', { name: nameOf(nextP.id) }) : tr('spy.describe.last') })));
        const chips = alive.map((p, i) => {
            const c = chip(p.name, { seat: seatOf(p.id), icon: i < at ? 'check' : undefined, on: i === at });
            c.querySelector('span:last-child').textContent = nameOf(p.id);
            if (i < at) {
                c.classList.add('done');
                c.append(h('span', { class: 'sr', text: tr('spy.describe.doneSr') }));
            }
            if (i === at) {
                c.append(h('span', { class: 'sr', text: tr('spy.describe.nowSr') }));
                if (fresh)
                    c.classList.add('anim-pop');
            }
            return h('li', {}, c);
        });
        const peekBtn = button(tr('spy.peek'), () => openPeek(), { variant: 'ghost', icon: 'eye', cls: 'spy-peek' });
        const nextBtn = button(nextP ? tr('spy.describe.done') : tr('spy.vote.begin'), () => act(sp, { type: 'next' }), { variant: 'primary', big: true, primaryKey: true });
        frame({
            title: tr('spy.round', { round: v.round }), layout: 'table', cls: 'spy-describe',
            main: [h('p', { class: 'muted hintline', text: tr('spy.describe.hintShort') }), hero],
            side: [h('h2', { class: 'spy-h', text: tr('spy.describe.order') }), h('ul', { class: 'spy-order' }, ...chips), peekBtn,
                h('p', { class: 'muted desk-only', text: tr('shell.keysGame', { keys: tr('spy.keys') }) })],
            actions: [nextBtn],
        });
        if (ring && ring.t.left() > 0) {
            ring.t.start();
            const end = ring.t.endsAt();
            if (end !== null)
                clock = { key, endsAt: end };
        }
        if (fresh)
            announce(tr('spy.describe.live', { name: nameOf(sp) }));
        onKey('p', openPeek);
        onKey('P', openPeek);
        function openPeek() {
            const s = sheet({
                title: tr('spy.peek.who'),
                body: [h('div', { class: 'spy-grid' }, ...alive.map((p) => h('button', { class: 'spy-pick', attrs: { type: 'button' }, on: { click: () => { s.close(); curtain(p.id, 'spy.phase.reveal', () => wordCard(p.id, true)); } } }, pill(p.id))))],
            });
        }
    }
    function voteIntro(v, key) {
        const tie = v.candidates;
        const who = tie ?? v.players.filter((p) => p.alive).map((p) => p.id);
        const sep = prefs.lang === 'zh-Hant' ? '、' : ', ';
        const title = tie ? tr('spy.vote.tieTitle') : tr('spy.vote.title');
        frame({
            title: tr('spy.vote.screen'), layout: 'table', cls: 'spy-intro',
            main: [
                tie ? null : h('p', { class: 'muted', text: tr('spy.vote.spoken') }),
                h('p', { class: 'spy-big', text: title }),
                h('p', { text: tie ? tr('spy.vote.tie', { names: tie.map(nameOf).join(sep) }) : tr('spy.vote.intro') }),
                h('div', { class: 'stack' }, h('h2', { class: 'spy-h', text: tr('spy.vote.stillIn') }), h('div', { class: 'spy-pills' }, ...who.map(pill))),
            ],
            actions: [button(tr('spy.vote.begin'), () => { seen.add(key); step(); }, { variant: 'primary', big: true, icon: 'ballot' })],
        });
        announce(title);
    }
    function ballot(id) {
        const v = room.view(id);
        const targets = v.players.filter((p) => p.alive && p.id !== id && (!v.candidates || v.candidates.includes(p.id)));
        let pick = null;
        const shownAt = Date.now();
        const armed = () => Date.now() - shownAt >= 450;
        const confirm = button(tr('spy.vote.pick'), () => { if (pick && armed())
            act(id, { type: 'vote', target: pick }); }, { variant: 'accent', big: true, primaryKey: true, disabled: true });
        const pills = targets.map((p, i) => h('button', {
            class: 'spy-pick', attrs: { type: 'button', role: 'radio', 'aria-checked': 'false', tabindex: i === 0 ? '0' : '-1' },
            on: { click: () => choose(p.id) },
        }, pill(p.id), icon('check', { cls: 'spy-tick' })));
        function choose(t) {
            if (!armed())
                return;
            pick = t;
            for (const [i, b] of pills.entries()) {
                const on = targets[i]?.id === t;
                b.setAttribute('aria-checked', String(on));
                b.tabIndex = on ? 0 : -1;
            }
            confirm.disabled = false;
            confirm.querySelector('span').textContent = tr('spy.vote.confirm', { name: nameOf(t) });
        }
        const grid = h('div', { class: 'spy-grid', attrs: { role: 'radiogroup', 'aria-labelledby': 'spy-vote-hint' } }, ...pills);
        roving(grid, pills);
        grid.addEventListener('keydown', (e) => {
            if (e.repeat) {
                e.preventDefault();
                return;
            }
            if (e.key === 'Enter' && pick) {
                e.preventDefault();
                confirm.click();
            }
        });
        frame({
            title: tr('spy.vote.yours'), layout: 'single', cls: 'spy-ballot',
            main: [h('p', { class: 'hintline', text: tr('spy.vote.hint'), attrs: { id: 'spy-vote-hint' } }), grid],
            actions: [confirm],
        });
        host.querySelector('.scr')?.addEventListener('keydown', (e) => { if (e.repeat) {
            e.preventDefault();
            e.stopPropagation();
        } }, true);
        pills[0]?.focus();
    }
    function afterVotes(v, key) {
        const wrongGuess = v.phase === 'elimination' && v.lastOut?.role === 'blank';
        if (seen.has(key) || wrongGuess || v.revealSeq <= buSeq) {
            tally(v, key);
            return;
        }
        buSeq = v.revealSeq;
        void buildUp(host, { line: tr('buildup.votes'), title: tr('spy.tally.title'), onBack: io.exit, help: GAME, game: GAME }).then(() => tally(v, key));
    }
    function tally(v, key) {
        const animate = !seen.has(key) && !reduced();
        seen.add(key);
        const out = v.phase === 'vote' ? null : v.lastOut;
        const tie = v.phase === 'vote';
        const wrong = v.phase === 'elimination' && out?.role === 'blank';
        const votes = [...(v.lastVotes ?? [])].sort((a, b) => ids.indexOf(a.from) - ids.indexOf(b.from));
        const counted = v.players.filter((p) => (v.tally[p.id] ?? 0) > 0)
            .sort((a, b) => (v.tally[b.id] ?? 0) - (v.tally[a.id] ?? 0) || ids.indexOf(a.id) - ids.indexOf(b.id));
        const rows = new Map();
        const bars = h('ul', { class: 'spy-bars' }, ...counted.map((p) => {
            const ticks = h('span', { class: 'spy-ticks', attrs: { 'aria-hidden': 'true' } });
            const num = h('span', { class: 'spy-num' });
            rows.set(p.id, { ticks, num, c: 0 });
            return h('li', {}, pill(p.id), ticks, num);
        }));
        const addTick = (to, anim) => {
            const r = rows.get(to);
            if (!r)
                return;
            r.c++;
            const t = h('span', { class: `spy-tickmark${anim ? ' anim-pop' : ''}` });
            r.ticks.append(t);
            r.num.textContent = String(r.c);
            if (anim)
                replay(r.num, 'anim-bump');
        };
        const roleFace = h('div', { class: 'spy-role back' }, h('span', { class: 'spy-glyph', text: '?', attrs: { 'aria-hidden': 'true' } }));
        const verdict = h('p', { class: 'spy-verdict' });
        let accused = null;
        if (out) {
            accused = h('section', { class: 'spy-accused' }, h('p', { class: 'spy-out', text: wrong ? tr('spy.guess.wrong', { name: nameOf(out.id) }) : tr('spy.phase.elimination', { name: nameOf(out.id) }) }), roleFace);
        }
        else {
            verdict.textContent = tie ? tr('spy.vote.tieTitle') : tr('spy.out.none');
        }
        let flipT = 0;
        const front = () => {
            if (!out)
                return;
            roleFace.className = `spy-role front role-${out.role}`;
            roleFace.replaceChildren(out.role === 'blank' ? h('span', { class: 'spy-glyph', text: '?', attrs: { 'aria-hidden': 'true' } }) : icon(out.role === 'spy' ? 'mask' : 'users', { cls: 'spy-role-ic' }), h('strong', { text: roleName(out.role) }));
            if (out.role !== 'civilian' && !wrong && accused && !accused.querySelector('.spy-caught')) {
                accused.append(h('p', { class: `spy-caught${reduced() ? '' : ' anim-stamp'}`, text: tr('spy.caught'), attrs: { 'aria-hidden': 'true' } }));
            }
        };
        const flip = (anim) => {
            if (!out)
                return;
            clearTimeout(flipT);
            if (wrong && accused)
                replay(accused.querySelector('.spy-out'), 'anim-shake');
            if (!anim) {
                front();
                return;
            }
            cue('reveal');
            roleFace.classList.add('anim-flip-out');
            flipT = window.setTimeout(() => {
                front();
                replay(roleFace, 'anim-flip-in');
                cue(out.role === 'civilian' ? 'bad' : 'win');
                try {
                    navigator.vibrate?.(30);
                }
                catch { }
            }, flipMs() / 2);
            onLeave(() => clearTimeout(flipT));
        };
        const live = () => announce(out ? (wrong ? tr('spy.guess.wrong', { name: nameOf(out.id) }) : tr('spy.out.live', { name: nameOf(out.id), role: roleName(out.role) }))
            : verdict.textContent ?? '');
        let timers = [];
        let running = false;
        const finish = () => {
            for (const t of timers)
                clearTimeout(t);
            timers = [];
            running = false;
            for (const r of rows.values()) {
                r.ticks.replaceChildren();
                r.c = 0;
            }
            for (const b of votes)
                addTick(b.to, false);
            flip(false);
            live();
        };
        const proceed = () => {
            if (running) {
                finish();
                return;
            }
            if (tie) {
                step();
                return;
            }
            if (v.phase === 'blankGuess' && out) {
                curtain(out.id, 'spy.guess.title', () => guess(out.id));
                return;
            }
            room.dispatchAsHost({ type: 'continue' });
            save();
            step();
        };
        const aliveN = v.players.filter((p) => p.alive).length;
        frame({
            title: tr('spy.tally.title'), layout: 'table', cls: 'spy-tally',
            main: [bars, accused ?? verdict, out && !wrong ? h('p', { class: 'muted', text: tr('spy.out.left', { count: aliveN }) }) : null],
            side: votes.length ? [h('h2', { class: 'spy-h', text: tr('spy.out.votes') }),
                h('ul', { class: 'spy-votes' }, ...votes.map((b) => h('li', { text: tr('spy.tally.line', { from: nameOf(b.from), to: nameOf(b.to) }) })))] : undefined,
            actions: [button(v.phase === 'blankGuess' ? tr('spy.guess.begin') : tr('common.continue'), proceed, { variant: 'primary', big: true, primaryKey: true })],
        });
        if (!animate || wrong) {
            for (const b of votes)
                addTick(b.to, false);
            flip(false);
            if (wrong)
                replay(accused?.querySelector('.spy-out'), 'anim-shake');
            live();
            return;
        }
        running = true;
        const gap = Math.min(durUi(), 1400 / Math.max(1, votes.length));
        votes.forEach((b, i) => timers.push(window.setTimeout(() => addTick(b.to, true), gap * (i + 1))));
        timers.push(window.setTimeout(() => { running = false; timers = []; flip(true); live(); }, gap * (votes.length + 1)));
        onLeave(() => { for (const t of timers)
            clearTimeout(t); });
    }
    function guess(id) {
        const input = h('input', { attrs: { type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', maxlength: '40', enterkeyhint: 'go', id: 'spy-guess' } });
        const go = button(tr('spy.guess.submit'), () => { if (input.value.trim())
            act(id, { type: 'guess', word: input.value }); }, { variant: 'accent', big: true, primaryKey: true, disabled: true });
        input.addEventListener('input', () => { go.disabled = !input.value.trim(); });
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) {
            e.preventDefault();
            go.click();
        } });
        frame({
            title: tr('spy.guess.title'), layout: 'single', cls: 'spy-guess',
            main: [h('p', { text: tr('spy.guess.prompt', { name: nameOf(id) }) }),
                h('label', { class: 'field', attrs: { for: 'spy-guess' } }, tr('spy.guess.label'), input)],
            actions: [go],
        });
        input.focus();
    }
    function results(v) {
        ring?.t.stop();
        const reveal = v.reveal ?? [];
        const winRoles = v.winner === 'civilians' ? ['civilian'] : v.winner === 'blank' ? ['blank'] : ['spy', 'blank'];
        const winners = reveal.filter((r) => winRoles.includes(r.role)).map((r) => ({ name: nameOf(r.id), seat: seatOf(r.id) }));
        const blankId = reveal.find((r) => r.role === 'blank')?.id;
        const reason = v.endReason === 'blank' ? tr('spy.over.reason.blank', { name: blankId ? nameOf(blankId) : '' })
            : v.endReason ? tr(`spy.over.reason.${v.endReason}`) : undefined;
        const wordCard = (label, word, ic, i) => h('div', { class: 'card spy-reveal anim-flip', attrs: { style: `animation-delay: calc(var(--dur-ui) * ${i})` } }, h('span', { class: 'spy-reveal-l' }, icon(ic), label), h('strong', { class: 'spy-reveal-w', text: word }));
        const list = h('details', { class: 'card spy-all' }, h('summary', { text: tr('spy.over.reveal') }), h('ul', { class: 'spy-all-list' }, ...reveal.map((r) => h('li', {}, pill(r.id), h('span', { class: 'spy-all-role', text: roleName(r.role) }), h('span', { class: 'muted', text: r.word ?? tr('spy.over.noWord') })))));
        if (window.innerWidth >= 600)
            list.open = true;
        const reveals = [
            h('div', { class: 'spy-words' }, wordCard(tr('spy.over.civWord'), v.civilianWord ?? '', 'users', 0), wordCard(tr('spy.over.spyWord'), v.spyWord ?? '', 'eye-off', 1)),
            list,
        ];
        showResults(host, { io, gameId: GAME, score: { outcome: room.outcome(), players: room.players }, headline: tr(`spy.winner.${v.winner ?? 'spies'}`), reason, winners, reveal: reveals,
            awards: { list: v.awards, who: (id) => ({ name: nameOf(id), seat: seatOf(id) }) } });
    }
    save();
    step();
}
export const spyUI = {
    id: GAME, titleKey: 'game.spy.title', descriptionKey: 'game.spy.description',
    min: whosTheSpy.minPlayers, max: whosTheSpy.maxPlayers, defaultPlayers: 4,
    settings: settingsForm, play,
};
