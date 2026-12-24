import { h, onLeave, show } from "../dom.js";
import { announce, button, chip, die, handover, icon, loadStyle, onKey, playerPill, screen, sheet, shapeSvg, showResults, stepper, buildUp, coach, } from "../kit.js";
import { tr } from "../prefs.js";
import { peekHold } from "../kit/peek.js";
import { createLocalRoom, restoreLocalRoom } from "../../engine/local.js";
import { DEFAULT_SETTINGS, isHigherBid, liarsDice, minLegalBid } from "../../games/liars-dice/rules.js";
import { counts, defaultBid } from "./liars-dice/logic.js";
const GAME = 'liars-dice';
function settingsForm() {
    let wild = DEFAULT_SETTINGS.wild;
    const summary = h('p', { class: 'muted ld-sum' });
    const draw = () => {
        summary.textContent = tr(wild ? 'liars.set.summaryWild' : 'liars.set.summaryPlain', { dice: dice.get() });
        wildChip.setAttribute('aria-pressed', String(wild));
    };
    const dice = stepper({ label: tr('liars.settings.dice'), value: DEFAULT_SETTINGS.dice, min: 3, max: 6, onChange: () => draw() });
    dice.el.classList.add('ld-set-dice');
    const wildChip = chip(tr('liars.settings.wild'), { on: wild, onClick: () => { wild = !wild; draw(); } });
    wildChip.classList.add('ld-set-wild');
    draw();
    return {
        el: h('div', { class: 'stack' }, summary, h('div', { class: 'field-row' }, h('span', { text: tr('liars.settings.dice') }), dice.el), wildChip, h('p', { class: 'muted', text: tr('liars.set.wildHint') })),
        get: () => ({ dice: dice.get(), wild }),
    };
}
function ms(name, fallback) {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const n = parseFloat(raw);
    return Number.isFinite(n) ? (raw.endsWith('ms') ? n : n * 1000) : fallback;
}
const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const wide = () => globalThis.matchMedia?.('(min-width: 600px)').matches ?? false;
function play(host, io) {
    void loadStyle('css/liars.css');
    const n = io.names.length;
    const order = io.names.map((_, k) => (io.startSeat + k) % n);
    let room;
    if (io.resume !== undefined) {
        room = restoreLocalRoom(liarsDice, io.resume);
        const ps = room.players;
        if (!room.started || ps.length !== n || ps.some((p, k) => p.name !== io.names[order[k]]))
            throw new Error('resume mismatch');
    }
    else {
        room = createLocalRoom(liarsDice, io.settings);
        for (const s of order)
            room.addPlayer(io.names[s]);
        room.start();
    }
    const fresh = io.resume === undefined;
    const r = room;
    const ids = r.players.map((p) => p.id);
    const seatOf = (id) => order[ids.indexOf(id)] ?? 0;
    const nameOf = (id) => io.names[seatOf(id)] ?? '';
    const pub = () => { const { me: _me, ...rest } = r.view(ids[0]); return rest; };
    const bySeat = (xs) => [...xs].sort((a, b) => seatOf(a.id) - seatOf(b.id));
    const save = () => io.saveResume(r.snapshot());
    let buSeq = fresh ? 0 : pub().revealSeq;
    if (fresh)
        save();
    const flow = (animate = true) => {
        const v = pub();
        if (v.phase === 'bidding') {
            handover(host, nameOf(v.turn), () => turn(v.turn), { purpose: tr('liars.purpose') });
            return;
        }
        if (!animate || v.revealSeq <= buSeq) {
            reveal(v, animate);
            return;
        }
        buSeq = v.revealSeq;
        void buildUp(host, { line: tr('buildup.cups'), title: tr('liars.revealTitle'), onBack: io.exit, help: GAME, game: GAME }).then(() => reveal(v, true));
    };
    const bidLine = (b, small = false) => h('span', { class: 'ld-bidline' + (small ? ' sm' : '') }, h('span', { class: 'ld-qty', text: tr('liars.bidBig', { qty: b.qty }), attrs: { 'aria-hidden': 'true' } }), die(b.face, { small, label: tr('liars.bidSr', { qty: b.qty, face: b.face }) }));
    const tableList = (v) => h('ul', { class: 'ld-table' }, ...bySeat(v.players).map((p) => h('li', { class: p.count > 0 ? '' : 'out' }, playerPill(p.name, seatOf(p.id)), p.count > 0
        ? h('span', { class: 'ld-count' }, h('span', { class: 'ld-outlines', attrs: { 'aria-hidden': 'true' } }, ...Array.from({ length: p.count }, () => h('i'))), h('span', { class: 'ld-n', text: String(p.count) }))
        : h('span', { class: 'muted', text: tr('liars.out') }))));
    const fold = (summary, body, cls) => {
        const d = h('details', { class: `ld-fold ${cls}` }, h('summary', { text: summary }), body);
        if (wide())
            d.open = true;
        return d;
    };
    const turn = (id) => {
        const v = r.view(id);
        const prev = v.bids[v.bids.length - 1];
        const wild = v.settings.wild;
        const total = v.totalDice;
        const min = minLegalBid(prev, total);
        let bid = defaultBid(prev, total, wild);
        const head = prev
            ? h('section', { class: 'card ld-bidcard', attrs: { 'data-public': '' } }, h('h2', { class: 'ld-tobeat', text: tr('liars.toBeat'),
                attrs: { 'aria-label': tr('liars.bidCardSr', { qty: prev.qty, face: prev.face, name: nameOf(prev.by) }) } }), h('div', { class: 'ld-bigbid' }, bidLine(prev), h('span', { class: 'ld-by' }, shapeSvg(seatOf(prev.by)), h('span', { text: tr('liars.by', { name: nameOf(prev.by) }) }))))
            : h('section', { class: 'card ld-bidcard first' }, h('h2', { class: 'ld-tobeat', text: tr('liars.noBidYet') }), h('p', { class: 'muted', text: tr('liars.youOpen') }));
        const mine = peekHold(() => {
            const lift = !reducedMotion();
            return h('div', { class: 'ld-mine' + (v.me.dice.length > 5 ? ' many' : '') }, h('div', { class: 'ld-dice' }, ...v.me.dice.map((d, i) => {
                const isWild = wild && d === 1;
                const el = die(d, { cls: `${isWild ? 'wild ' : ''}${lift ? 'anim-tumble' : ''}` });
                if (lift)
                    el.style.setProperty('--delay', `calc(var(--dur-ui) + var(--dur-tap) * ${i})`);
                return h('span', { class: 'ld-dw' }, el, isWild ? h('span', { class: 'ld-tag', text: tr('liars.wildTag') }) : null);
            })), lift ? h('span', { class: 'ld-cup anim-cup-lift', attrs: { 'aria-hidden': 'true' } }, icon('cup')) : null);
        }, { label: tr('liars.peekHold'), caption: tr('liars.yourDice') });
        mine.el.classList.add('ld-minecard');
        const bidBtn = h('button', { class: 'primary big ld-bidbtn', attrs: { type: 'button', 'data-primary': '' } });
        const faces = h('div', { class: 'ld-faces', attrs: { role: 'radiogroup', 'aria-label': tr('liars.pickFace') } });
        const legal = (q, f) => isHigherBid(prev, { qty: q, face: f });
        const qty = stepper({ label: tr('liars.pickQty'), value: bid?.qty ?? 1, min: min?.qty ?? 1, max: Math.max(1, total), onChange: (q) => setQty(q) });
        const setQty = (q) => {
            if (!bid)
                return;
            bid = { qty: q, face: bid.face };
            if (!legal(q, bid.face))
                for (let f = 1; f <= 6; f++)
                    if (legal(q, f)) {
                        bid.face = f;
                        break;
                    }
            draw();
        };
        const pick = (f) => {
            if (!bid || !legal(bid.qty, f))
                return;
            bid = { qty: bid.qty, face: f };
            draw();
        };
        const draw = () => {
            if (!bid)
                return;
            const b = bid;
            faces.replaceChildren(...[1, 2, 3, 4, 5, 6].map((f) => {
                const ok = legal(b.qty, f);
                return h('button', { class: 'ld-face', attrs: { type: 'button', role: 'radio', 'aria-checked': String(f === b.face),
                        'aria-disabled': String(!ok), 'aria-label': tr('liars.faceLabel', { face: f }), tabindex: f === b.face ? '0' : '-1' },
                    on: { click: () => pick(f), keydown: (e) => {
                            const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
                            if (!step)
                                return;
                            e.preventDefault();
                            e.stopPropagation();
                            for (let g = f + step; g >= 1 && g <= 6; g += step)
                                if (legal(b.qty, g)) {
                                    pick(g);
                                    faces.querySelector(`[aria-checked="true"]`)?.focus();
                                    return;
                                }
                        } } }, die(f, { label: '' }));
            }));
            faces.querySelectorAll('.die').forEach((d) => { d.removeAttribute('role'); d.removeAttribute('aria-label'); d.setAttribute('aria-hidden', 'true'); });
            bidBtn.setAttribute('aria-label', tr('liars.bidBtnSr', { qty: b.qty, face: b.face }));
            bidBtn.replaceChildren(h('span', { text: tr('liars.bidBtn', { qty: b.qty }) }), die(b.face, { small: true, label: '' }));
            bidBtn.querySelector('.die')?.setAttribute('aria-hidden', 'true');
            bidBtn.querySelector('.die')?.removeAttribute('role');
            bidBtn.querySelector('.die')?.removeAttribute('aria-label');
        };
        draw();
        const doBid = () => {
            if (!bid || !legal(bid.qty, bid.face))
                return;
            r.dispatch(id, { type: 'bid', qty: bid.qty, face: bid.face });
            save();
            flow();
        };
        bidBtn.addEventListener('click', doBid);
        const askChallenge = () => {
            if (!prev)
                return;
            const cancel = button(tr('common.cancel'), () => s.close(), { big: true });
            const yes = button(tr('liars.challenge'), () => {
                s.close();
                r.dispatch(id, { type: 'challenge' });
                save();
                flow();
            }, { variant: 'accent', big: true, cls: 'ld-confirm' });
            const s = sheet({ title: tr('liars.challengeAsk', { name: nameOf(prev.by) }), body: [h('div', { class: 'ld-askbid' }, bidLine(prev))], actions: [yes, cancel] });
            cancel.focus();
        };
        const challengeBtn = prev ? button(tr('liars.challenge'), askChallenge, { variant: 'accent', big: true, cls: 'ld-challenge' }) : null;
        const picker = bid
            ? h('section', { class: 'card ld-picker', attrs: { 'data-public': '' } }, h('div', { class: 'field-row' }, h('span', { text: tr('liars.pickQty'), attrs: { 'aria-hidden': 'true' } }), qty.el), faces)
            : h('p', { class: 'muted ld-only', text: tr('liars.onlyChallenge') });
        const history = h('ol', { class: 'ld-hist', attrs: { 'data-public': '' } }, ...[...v.bids].reverse().map((b) => h('li', {}, h('span', { class: 'sr', text: tr('liars.bidLine', { name: nameOf(b.by), qty: b.qty, face: b.face }) }), h('span', { attrs: { 'aria-hidden': 'true' }, class: 'ld-histrow' }, playerPill(nameOf(b.by), seatOf(b.by)), bidLine(b, true)))));
        history.querySelectorAll('.ld-histrow .die').forEach((d) => d.removeAttribute('aria-label'));
        const actions = [];
        if (challengeBtn)
            actions.push(challengeBtn);
        if (bid)
            actions.push(bidBtn);
        show(host, screen({
            title: tr('liars.turnTitle', { name: nameOf(id), round: v.round }), onBack: io.exit, backKey: 'play.exit', help: GAME,
            layout: 'table', cls: 'ld-turn' + (prev ? '' : ' ld-first'),
            main: [
                h('p', { class: 'muted ld-hint', text: tr(prev ? 'liars.hint.raise' : 'liars.hint.open') }),
                head, mine.el, picker,
            ],
            side: [
                fold(tr('liars.tableSummary', { count: total, players: v.players.filter((p) => p.count > 0).length }), tableList(v), 'ld-fold-table'),
                fold(tr('liars.historySummary', { count: v.bids.length }), history, 'ld-fold-hist'),
                h('p', { class: 'muted desk-only', text: tr('liars.keys') }),
            ],
            actions,
        }));
        if (!bid && challengeBtn)
            challengeBtn.dataset.primary = '';
        if (bid && challengeBtn)
            coach(GAME, [{ target: picker, text: tr(v.settings.wild ? 'coach.ld.1wild' : 'coach.ld.1') }, { target: bidBtn, text: tr('coach.ld.2') },
                { target: challengeBtn, text: tr('coach.ld.3', { challenge: tr('liars.challenge') }) }]);
        announce(prev ? tr('liars.turnLive', { name: nameOf(id), qty: prev.qty, face: prev.face }) : tr('liars.turnLiveOpen', { name: nameOf(id) }));
        if (bid)
            for (let f = 1; f <= 6; f++)
                onKey(String(f), () => pick(f));
        const up = () => qty.set(qty.get() + 1);
        const down = () => qty.set(qty.get() - 1);
        if (bid) {
            onKey('+', up);
            onKey('=', up);
            onKey('-', down);
        }
        if (prev) {
            onKey('c', askChallenge);
            onKey('C', askChallenge);
        }
        const arrows = (e) => {
            if (!bid || e.defaultPrevented || e.repeat || document.querySelector('.sheet-scrim'))
                return;
            const t = e.target;
            if (t.closest('.stepper, .ld-faces, input, textarea, select'))
                return;
            if (e.key === 'ArrowUp')
                up();
            else if (e.key === 'ArrowDown')
                down();
            else
                return;
            e.preventDefault();
        };
        document.addEventListener('keydown', arrows);
        onLeave(() => document.removeEventListener('keydown', arrows));
    };
    const revealBody = (v, live) => {
        const res = v.result;
        if (!res)
            throw new Error('no result');
        const face = res.bid.face;
        const wildOn = v.settings.wild && face !== 1;
        const seats = bySeat(v.players).filter((p) => (p.dice?.length ?? 0) > 0);
        const countEl = h('span', { class: 'ld-num', text: live ? '0' : String(res.counted) });
        const bidTrue = res.counted >= res.bid.qty;
        const verdict = h('p', { class: 'ld-verdict' + (bidTrue ? ' true' : ' false'), text: tr(bidTrue ? 'liars.verdictTrue' : 'liars.verdictFalse') });
        if (live)
            verdict.hidden = true;
        let wildUsed = false;
        const rows = seats.map((p, i) => {
            const dice = (p.dice ?? []).map((d) => {
                const hit = counts(d, face, v.settings.wild);
                if (hit && d === 1 && wildOn)
                    wildUsed = true;
                const tag = h('span', { class: 'ld-tag' });
                const el = die(d, { small: true, cls: live && !reducedMotion() ? 'anim-tumble' : '' });
                if (live)
                    el.style.setProperty('--delay', `calc(var(--dur-ui) * ${i + 1} + var(--dur-reveal))`);
                return { d, hit, el, tag, wrap: h('span', { class: 'ld-dw' }, el, tag) };
            });
            const lost = p.id === res.loser;
            const loseTag = h('span', { class: 'ld-lose', text: tr('liars.loseDie') });
            if (live)
                loseTag.hidden = true;
            const cup = live && !reducedMotion() ? h('span', { class: 'ld-cup anim-cup-reveal', attrs: { 'aria-hidden': 'true' } }, icon('cup')) : null;
            if (cup)
                cup.style.setProperty('--delay', `calc(var(--dur-ui) * ${i})`);
            const li = h('li', { class: 'ld-seat' + (lost ? ' lost' : '') + (p.count === 0 ? ' gone' : '') }, h('div', { class: 'ld-seathead' }, playerPill(p.name, seatOf(p.id)), lost ? loseTag : null), h('div', { class: 'ld-dice ld-revdice' }, ...dice.map((x) => x.wrap), cup));
            return { li, dice, lost, loseTag };
        });
        const mark = (k) => {
            const row = rows[k];
            if (!row)
                return 0;
            let c = 0;
            for (const x of row.dice)
                if (x.hit) {
                    c++;
                    x.el.classList.add('hit');
                    if (x.d === 1 && wildOn)
                        x.el.classList.add('wild');
                    x.tag.textContent = x.d === 1 && wildOn ? tr('liars.wildMark') : tr('liars.counted');
                }
            return c;
        };
        const loseDie = (animate) => {
            for (const row of rows)
                if (row.lost) {
                    const last = row.dice[row.dice.length - 1];
                    last?.wrap.classList.add('ld-going');
                    row.loseTag.hidden = false;
                    if (animate) {
                        row.loseTag.classList.add('anim-pop');
                        row.li.classList.add('anim-shake');
                    }
                }
        };
        const out = v.players.find((p) => p.id === res.loser && p.count === 0);
        const tail = h('div', { class: 'stack ld-tail' }, out ? h('p', { class: 'ld-out-line', text: tr('liars.eliminated', { name: out.name }) }) : null, wildUsed ? h('p', { class: 'muted', text: tr('liars.wildNote') }) : null);
        if (live)
            tail.hidden = true;
        const el = h('div', { class: 'stack ld-revealbody' }, h('p', { class: 'ld-chline', text: tr('liars.challengeLine', { name: nameOf(res.challenger), bidder: nameOf(res.bid.by), qty: res.bid.qty, face }) }), h('div', { class: 'card ld-countbox' }, h('div', { class: 'ld-countrow' }, h('span', { class: 'ld-countlbl', text: tr('liars.count') }), countEl, h('span', { class: 'ld-of' }, bidLine(res.bid, true))), verdict), h('ol', { class: 'ld-seats' }, ...rows.map((x) => x.li)), tail);
        const liveText = tr(bidTrue ? 'liars.bidTrue' : 'liars.bidFalse', { loser: nameOf(res.loser) });
        let timers = [];
        let busy = false;
        const end = (animate) => {
            timers.forEach(clearTimeout);
            timers = [];
            busy = false;
            el.querySelectorAll('.ld-cup').forEach((c) => c.remove());
            rows.forEach((_, k) => mark(k));
            countEl.textContent = String(res.counted);
            verdict.hidden = false;
            if (animate)
                verdict.classList.add('anim-stamp');
            loseDie(animate);
            tail.hidden = false;
            announce(liveText);
        };
        if (!live) {
            rows.forEach((_, k) => mark(k));
            loseDie(false);
        }
        return {
            el,
            running: () => busy,
            finish: () => { if (busy)
                end(false); },
            stop: () => { timers.forEach(clearTimeout); timers = []; busy = false; },
            play: () => {
                if (!live)
                    return;
                if (reducedMotion()) {
                    end(false);
                    return;
                }
                busy = true;
                const tap = ms('--dur-tap', 90), reveal = ms('--dur-reveal', 420);
                const ui = ms('--dur-ui', 180);
                const start = (rows.length + 1) * ui + 2 * reveal;
                let c = 0;
                rows.forEach((_, k) => timers.push(setTimeout(() => {
                    c += mark(k);
                    countEl.textContent = String(c);
                    countEl.classList.remove('anim-bump');
                    void countEl.offsetWidth;
                    countEl.classList.add('anim-bump');
                }, start + k * tap)));
                timers.push(setTimeout(() => end(true), start + rows.length * tap + tap));
            },
        };
    };
    const reveal = (v, animate) => {
        const res = v.result;
        if (!res) {
            results(v);
            return;
        }
        const body = revealBody(v, animate);
        const over = v.phase === 'over';
        const next = () => {
            if (body.running()) {
                body.finish();
                return;
            }
            if (over) {
                results(v);
                return;
            }
            const alive = v.players.find((p) => p.count > 0);
            if (!alive)
                return;
            r.dispatch(alive.id, { type: 'next' });
            save();
            flow();
        };
        const hero = button(tr(over ? 'liars.toResults' : 'liars.next'), next, { variant: 'primary', big: true, cls: 'ld-next', primaryKey: true });
        show(host, screen({
            title: tr('liars.revealTitle'), onBack: io.exit, backKey: 'play.exit', help: GAME, layout: 'table', cls: 'ld-reveal',
            main: [body.el],
            side: [
                v.starter ? h('p', { class: 'ld-starts', text: tr('liars.starts', { name: nameOf(v.starter) }) }) : null,
                h('h2', { class: 'ld-sidehead', text: tr('liars.table') }),
                tableList(v),
            ],
            actions: [hero],
        }));
        body.play();
        onLeave(() => body.stop());
    };
    const results = (v) => {
        const win = v.winner ?? '';
        const standings = [win, ...[...v.outOrder].reverse()].filter(Boolean).map((id) => ({ name: nameOf(id), seat: seatOf(id) }));
        const reveal = [];
        if (v.result) {
            const body = revealBody(v, false);
            reveal.push(h('section', { class: 'ld-final' }, h('h2', { text: tr('liars.finalChallenge') }), body.el));
        }
        showResults(host, {
            io, gameId: GAME, score: { outcome: r.outcome(), players: r.players },
            headline: tr('liars.winner', { name: nameOf(win) }),
            reason: tr('liars.winnerNote'),
            winners: win ? [{ name: nameOf(win), seat: seatOf(win) }] : [],
            standings,
            reveal,
            awards: { list: v.awards, who: (id) => ({ name: nameOf(id), seat: seatOf(id) }) },
        });
    };
    flow(fresh);
}
export const liarsDiceUI = {
    id: GAME, titleKey: 'game.liarsDice.title', descriptionKey: 'game.liarsDice.description',
    min: liarsDice.minPlayers, max: liarsDice.maxPlayers, defaultPlayers: 3, settings: settingsForm, play,
};
