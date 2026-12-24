import { h, onLeave, show } from "../dom.js";
import { announce, button, chip, handover, icon, playerPill, screen, secretCard, sheet, shapeSvg, showResults, stepper, timerRing } from "../kit.js";
import { prefs, tr } from "../prefs.js";
import { createLocalRoom, restoreLocalRoom } from "../../engine/local.js";
import { defaultSteps, doodleChain, MAX_WORD_CHARS, } from "../../games/draw-guess/rules.js";
import { drawWordsFor } from "../../games/draw-guess/content/words.js";
import { MAX_POINTS_WHISPER, MAX_STROKES_WHISPER } from "../../games/shared/strokes.js";
import { board, boardKeys, hint, picture, radioChips, reduced } from "./draw-guess/board.js";
import { cue } from "../sound.js";
const GAME = 'doodle-chain';
export function settingsForm(count) {
    let n = count;
    let startWith = 'pack';
    let stars = false;
    let picked = null;
    const short = () => picked ?? n >= 5;
    const summary = h('p', { class: 'dg-summary', attrs: { 'aria-live': 'polite' } });
    const estimate = h('p', { class: 'muted dg-note', attrs: { 'aria-live': 'polite' } });
    const draw = stepper({ label: tr('draw.set.drawTime'), value: 60, min: 30, max: 180, step: 10, onChange: () => refresh() });
    const write = stepper({ label: tr('chain.set.writeTime'), value: 30, min: 15, max: 90, step: 5, onChange: () => refresh() });
    const startGroup = radioChips('dg-start-l', [tr('chain.set.pack'), tr('chain.set.write')], 0, (i) => { startWith = i === 1 ? 'write' : 'pack'; refresh(); });
    const lengthGroup = radioChips('dg-len-l', [tr('chain.set.full'), tr('chain.set.short')], 0, (i) => { picked = i === 1; refresh(); });
    const starChip = chip(tr('chain.set.stars'), { icon: 'star', onClick: () => { stars = !stars; refresh(); } });
    function refresh() {
        const steps = short() ? Math.min(3, defaultSteps(n)) : defaultSteps(n);
        [...lengthGroup.children].forEach((c, k) => { c.setAttribute('aria-checked', String(k === Number(short()))); c.tabIndex = k === Number(short()) ? 0 : -1; });
        estimate.textContent = tr('chain.set.estimate', { count: n, steps, handovers: n * steps });
        starChip.setAttribute('aria-pressed', String(stars));
        summary.textContent = tr('chain.set.summary', { start: startWith === 'pack' ? tr('chain.set.pack') : tr('chain.set.write'), draw: draw.get(), write: write.get() });
    }
    refresh();
    return {
        el: h('div', { class: 'stack dg-set' }, summary, h('div', { class: 'stack dg-group' }, h('span', { text: tr('chain.set.start'), attrs: { id: 'dg-start-l' } }), startGroup), h('div', { class: 'field-row' }, h('span', { text: tr('draw.set.drawTime') }), draw.el), h('div', { class: 'field-row' }, h('span', { text: tr('chain.set.writeTime') }), write.el), h('div', { class: 'stack dg-group' }, h('span', { text: tr('chain.set.length'), attrs: { id: 'dg-len-l' } }), lengthGroup), h('div', { class: 'row' }, starChip), estimate),
        onCount(c) { n = c; refresh(); },
        get: () => ({
            variant: 'whisper', words: drawWordsFor(prefs.lang, ['easy', 'medium']), guessInput: 'spoken', rounds: 1, choices: 1,
            drawSeconds: draw.get(), guessSeconds: write.get(), showLength: true, startWith, stars, steps: short() ? Math.min(3, defaultSteps(n)) : null,
        }),
    };
}
function play(host, io) {
    const n = io.names.length;
    let room;
    if (io.resume !== undefined) {
        room = restoreLocalRoom(doodleChain, io.resume);
        const got = room.players.map((p) => p.name);
        if (got.length !== n || got.some((nm, k) => nm !== io.names[k]) || !room.started)
            throw new Error('Resume mismatch');
    }
    else {
        room = createLocalRoom(doodleChain, { ...io.settings, variant: 'whisper' });
        for (const nm of io.names)
            room.addPlayer(nm);
        room.start();
    }
    const ids = room.players.map((p) => p.id);
    const starsOn = room.snapshot().settings.stars !== false;
    const seatOf = (id) => Math.max(0, ids.indexOf(id));
    const nameOf = (id) => io.names[seatOf(id)] ?? '';
    const pill = (id) => playerPill(nameOf(id), seatOf(id));
    const wv = (id) => room.view(id);
    const pub = () => { const { me: _me, ...rest } = wv(ids[0]); return rest; };
    const save = () => io.saveResume(room.snapshot());
    const act = (from, a) => { room.dispatch(from, a); save(); step(); };
    const frame = (o) => show(host, screen({ ...o, onBack: io.exit, backKey: 'play.exit', help: GAME }));
    const cache = new Map();
    const drawingOf = (chain, e) => {
        if (e.kind !== 'draw')
            return [];
        if (e.strokes)
            return e.strokes;
        const hit = cache.get(`${chain}:${e.step}`);
        if (hit)
            return hit;
        const it = room.getState().whisper?.chains[chain]?.[e.step];
        return it && it.kind === 'draw' ? it.strokes : [];
    };
    const ends = new Map();
    const drafts = new Map();
    const lines = new Map();
    let finallyFor = -1;
    let flipNext = false;
    function step() {
        const v = pub();
        switch (v.phase) {
            case 'step': {
                const p = v.players.find((x) => !x.done && !x.gone);
                if (p)
                    handover(host, nameOf(p.id), () => item(p.id), { purpose: tr('chain.purpose') });
                return;
            }
            case 'reveal': return reveal(v);
            case 'starVote': return starVote(v);
            default: return results(v);
        }
    }
    const dots = (v) => h('ol', { class: 'dg-dots', attrs: { 'aria-hidden': 'true' } }, ...Array.from({ length: v.steps }, (_, k) => h('li', { class: k < v.step ? 'done' : k === v.step ? 'now' : '' })));
    function item(id) {
        const v0 = wv(id);
        const k = v0.step;
        const kind = v0.stepKind ?? 'draw';
        const key = `${k}:${id}`;
        const secs = kind === 'draw' ? v0.drawSeconds : v0.guessSeconds;
        if (!ends.has(key))
            ends.set(key, Date.now() + secs * 1000);
        if (!lines.has(key))
            lines.set(key, (v0.me.ink ?? []).map(() => 1));
        let sent = false;
        let cur = null;
        const draft = () => drafts.get(key) ?? '';
        const send = () => {
            if (sent || card.isHidden() || (kind === 'write' && !draft().trim()))
                return;
            sent = true;
            act(id, { type: 'submit', step: k, text: kind === 'write' ? draft() : null });
        };
        const timeUp = () => {
            if (sent)
                return;
            sent = true;
            act(id, { type: 'timeUp', step: k, text: kind === 'write' && draft().trim() ? draft() : null });
        };
        const go = button(tr('chain.send'), send, { variant: 'primary', big: true, icon: 'next', primaryKey: true, disabled: kind === 'write' && !draft().trim() });
        const card = secretCard(() => {
            const me = wv(id).me;
            const input = me.input;
            if (kind === 'draw') {
                const b = board({
                    strokes: () => wv(id).me.ink ?? [],
                    seq: () => wv(id).me.inkSeq,
                    send: (a) => { room.dispatch(id, { type: 'ink', step: k, ...a }); save(); },
                    maxPoints: MAX_POINTS_WHISPER, maxStrokes: MAX_STROKES_WHISPER,
                }, { cls: 'dg-canvas dg-chain-cv', label: tr('draw.canvasSr'), lines: lines.get(key) });
                cur = b;
                const text = input && input.kind === 'text' ? input : null;
                return h('div', { class: 'dg-item' }, h('p', { class: 'dg-label', text: tr('chain.drawThis') }), h('p', { class: 'dg-input', text: text?.text ?? '' }), text?.fallback ? h('p', { class: 'muted dg-note', text: tr('chain.skippedNote') }) : null, b.canvas.el, b.tools, b.meter);
            }
            cur = null;
            const field = h('input', {
                value: draft(),
                attrs: { id: 'dg-guess', type: 'text', maxlength: String(MAX_WORD_CHARS), autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'send' },
                on: {
                    input: (e) => { drafts.set(key, e.target.value); go.disabled = !draft().trim(); },
                    keydown: (e) => { if (e.key === 'Enter' && !e.repeat && !e.isComposing && e.keyCode !== 229) {
                        e.preventDefault();
                        send();
                    } },
                },
            });
            const strokes = input && input.kind === 'draw' ? input.strokes : null;
            return h('div', { class: 'dg-item' }, h('p', { class: 'dg-label', text: k === 0 ? tr('chain.startPrompt') : tr('chain.whatIsThis') }), strokes ? picture(strokes, tr('chain.whatIsThis'), 'dg-canvas dg-chain-cv').el : null, strokes && strokes.length === 0 ? h('p', { class: 'muted dg-note', text: tr('chain.nothingDrawn') }) : null, h('label', { class: 'field', attrs: { for: 'dg-guess' } }, tr('chain.guessLabel'), field));
        }, {
            caption: tr('chain.caption'),
            onCover: () => { go.disabled = true; },
            onShow: () => { go.disabled = kind === 'write' && !draft().trim(); host.querySelector('#dg-guess')?.focus(); },
        });
        const ring = timerRing(secs, { endsAt: ends.get(key), onEnd: timeUp });
        const v = pub();
        frame({
            title: tr('chain.step', { step: k + 1, steps: v.steps }), layout: 'single', cls: 'dg-chain-item', right: ring.el,
            main: [dots(v), card.el], actions: [go],
        });
        ring.start();
        host.querySelector('#dg-guess')?.focus();
        announce(tr('chain.stepLive', { step: k + 1, steps: v.steps }));
        const off = boardKeys(() => (card.isHidden() ? null : cur));
        onLeave(() => { off(); ring.stop(); });
    }
    function entryNode(chain, e, cls, big) {
        const who = e.by;
        const label = who === null ? tr('chain.startWord')
            : e.kind === 'draw' ? tr('chain.drew', { name: nameOf(who) })
                : e.step === 0 ? tr('chain.started', { name: nameOf(who) }) : tr('chain.guessed', { name: nameOf(who) });
        let body;
        if (e.kind === 'draw') {
            const s = drawingOf(chain, e);
            body = s.length ? picture(s, label, big ? 'dg-canvas dg-rev-cv' : 'dg-canvas dg-thumb').el : h('p', { class: 'muted', text: tr('chain.nothingDrawn') });
        }
        else
            body = e.text ? h('p', { class: 'dg-said', text: e.text }) : h('p', { class: 'muted', text: tr('chain.skipped') });
        return h('li', { class: `dg-entry ${cls}`.trim() }, h('p', { class: 'dg-by' }, who === null ? icon('flag') : shapeSvg(seatOf(who)), h('span', { text: label })), body);
    }
    const liveOf = (e) => e.kind === 'draw'
        ? tr('chain.drewLive', { name: e.by ? nameOf(e.by) : '' })
        : e.by === null ? tr('chain.startLive', { text: e.text }) : tr('chain.textLive', { name: nameOf(e.by), text: e.text || tr('chain.skipped') });
    const seenEnd = new Set();
    function reveal(v) {
        const r = v.reveal;
        if (!r)
            return;
        for (const e of r.entries)
            if (e.kind === 'draw')
                cache.set(`${r.chain}:${e.step}`, e.strokes);
        const drum = finallyFor === r.chain && r.item === r.total - 2;
        const newest = r.entries.length - 1;
        const anim = !reduced();
        const cur = r.entries[newest];
        const items = !drum && cur ? [entryNode(r.chain, cur, anim ? (flipNext ? 'anim-flip-in' : 'anim-slide-up') : '', true)] : [];
        const steps = h('ol', { class: 'dg-dots dg-revdots', attrs: { 'aria-hidden': 'true' } }, ...Array.from({ length: r.total }, (_, i) => h('li', { class: i === r.item ? 'now' : i < r.item ? 'done' : '' })));
        if (!drum && r.entries.length)
            cue('tick');
        flipNext = false;
        const cover = drum ? h('li', { class: `dg-entry dg-finally${anim ? ' anim-bob' : ''}`, text: tr('chain.finally') }) : null;
        const lastItem = r.item + 1 >= r.total;
        const lastChain = r.chain + 1 >= n;
        const first = r.entries[0], end = r.entries[r.entries.length - 1];
        let fromTo = null;
        if (lastItem && !drum && first?.kind === 'text' && end?.kind === 'text' && end !== first && first.text && end.text) {
            const perfect = first.text.trim().toLowerCase() === end.text.trim().toLowerCase();
            fromTo = h('div', { class: `dg-fromto${anim ? ' anim-stamp' : ''}` }, h('p', { text: tr('chain.fromTo', { start: first.text, end: end.text }) }), perfect ? h('p', { class: 'dg-perfect', text: tr('chain.perfect') }) : null);
            if (!seenEnd.has(r.chain)) {
                seenEnd.add(r.chain);
                cue(perfect ? 'win' : 'good');
            }
        }
        const label = !lastItem ? tr('chain.next') : !lastChain ? tr('chain.nextChain') : starsOn ? tr('chain.giveStars') : tr('chain.seeResults');
        const next = () => {
            if (r.item === r.total - 2 && r.total >= 3 && finallyFor !== r.chain) {
                finallyFor = r.chain;
                reveal(pub());
                announce(tr('chain.finally'));
                return;
            }
            flipNext = drum;
            act(r.owner, { type: 'next' });
        };
        const hero = !drum && r.item === 0 && cur?.kind === 'text';
        const book = h('ol', { class: `dg-book dg-onestep${hero ? ' dg-starthero' : ''}` }, ...items, cover);
        if (hero) {
            const card = book.querySelector('.dg-entry');
            card?.prepend(h('span', { class: 'dg-role' }, icon('pencil'), h('span', { text: tr('chain.starter') })));
            card?.append(h('p', { class: 'dg-teaser' }, icon('next'), h('span', { text: tr('chain.teaserDraw') })));
        }
        const side = Array.from({ length: n }, (_, c) => h('li', { class: c === r.chain ? 'now' : '' }, pill(ids[c]), c < r.chain ? icon('check', { label: '✓' }) : null));
        frame({
            title: tr('chain.revealTitle', { n: r.chain + 1, count: n, name: nameOf(r.owner) }), layout: 'stage', cls: 'dg-reveal',
            main: [steps, fromTo, book],
            side: [h('h2', { class: 'dg-h', text: tr('chain.chains') }), h('ul', { class: 'dg-chainlist' }, ...side)],
            actions: [button(label, next, { variant: 'primary', big: true, primaryKey: true, icon: 'next' })],
        });
        const stage = host.querySelector('.scr-main');
        if (stage) {
            stage.classList.add('dg-tapflip');
            stage.addEventListener('click', (e) => { if (!e.target.closest('button, a, input'))
                next(); });
        }
        host.querySelector('.scr-body, .scr-main')?.scrollTo?.({ top: 0 });
        if (!drum) {
            const e = r.entries[newest];
            if (e)
                announce(liveOf(e));
        }
    }
    function starVote(v) {
        const p = v.players.find((x) => !x.done && !x.gone);
        if (!p)
            return;
        let pick = null;
        const go = button(tr('chain.starIt'), () => { if (pick)
            act(p.id, { type: 'star', ...pick }); }, { variant: 'primary', big: true, icon: 'star', primaryKey: true, disabled: true });
        const all = [];
        const groups = (v.chains ?? []).map((ch, c) => {
            const btns = ch.entries.flatMap((e) => {
                if (e.by === null || e.by === p.id || e.step === null)
                    return [];
                const s = e.kind === 'draw' ? drawingOf(c, e) : null;
                if (e.kind === 'text' ? !e.text : !s?.length)
                    return [];
                const at = { chain: c, step: e.step };
                const b = h('button', {
                    class: 'dg-star', attrs: { type: 'button', role: 'radio', 'aria-checked': 'false', tabindex: '-1',
                        'aria-label': e.kind === 'draw' ? tr('chain.itemDraw', { name: nameOf(e.by) }) : tr('chain.itemText', { name: nameOf(e.by), text: e.text }) },
                    on: { click: () => { pick = at; all.forEach((x) => { x.setAttribute('aria-checked', String(x === b)); x.tabIndex = x === b ? 0 : -1; }); go.disabled = false; } },
                }, s ? picture(s, tr('chain.itemDraw', { name: nameOf(e.by) }), 'dg-canvas dg-mini').el : h('span', { class: 'dg-said', text: e.kind === 'text' ? e.text : '' }), icon('star', { cls: 'dg-tick' }));
                all.push(b);
                return [b];
            });
            return btns.length ? h('section', { class: 'dg-stargroup' }, h('h3', { class: 'dg-h', text: tr('chain.chainOf', { name: nameOf(ids[c]) }) }), h('div', { class: 'dg-stars' }, ...btns)) : null;
        });
        if (all[0])
            all[0].tabIndex = 0;
        const box = h('div', { class: 'stack', attrs: { role: 'radiogroup', 'aria-labelledby': 'dg-star-h' } }, ...groups);
        box.addEventListener('keydown', (e) => {
            const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
            const i = all.indexOf(document.activeElement);
            if (!d || i < 0)
                return;
            e.preventDefault();
            const j = (i + d + all.length) % all.length;
            all.forEach((x, k) => { x.tabIndex = k === j ? 0 : -1; });
            all[j]?.focus();
        });
        frame({
            title: tr('chain.starTitle', { name: nameOf(p.id) }), layout: 'single', cls: 'dg-starvote',
            main: [h('h2', { class: 'dg-funniest' }, icon('laugh'), h('span', { text: tr('chain.funniest') })),
                h('p', { class: 'dg-label', text: tr('chain.picks', { name: nameOf(p.id) }), attrs: { id: 'dg-star-h' } }), box],
            actions: [all.length ? go : button(tr('chain.seeResults'), () => { room.dispatchAsHost({ type: 'closeVote' }); save(); step(); }, { variant: 'primary', big: true, primaryKey: true })],
        });
        announce(tr('chain.picks', { name: nameOf(p.id) }));
    }
    function results(v) {
        const chains = v.chains ?? [];
        const counts = v.stars ?? {};
        const favs = (v.favourites ?? []).filter((f) => (counts[`${f.chain}:${f.step}`] ?? 0) > 0);
        const favEntries = favs.flatMap((f) => {
            const e = chains[f.chain]?.entries.find((x) => x.step === f.step);
            return e ? [{ f, e }] : [];
        });
        const authors = [...new Set(favEntries.map((x) => x.e.by).filter((x) => x !== null))];
        const hero = favEntries.map(({ f, e }) => h('div', { class: 'dg-fav' }, h('ul', { class: 'dg-book' }, entryNode(f.chain, e, '', true)), h('p', { class: 'dg-favcount dg-hue' }, icon('star'), h('span', { text: tr('chain.starCount', { count: counts[`${f.chain}:${f.step}`] ?? 0 }) }))));
        const thumbs = (c) => {
            const ds = chains[c]?.entries.filter((e) => e.kind === 'draw' && drawingOf(c, e).length) ?? [];
            const pick = ds.length > 1 ? [ds[0], ds[ds.length - 1]] : ds;
            return pick.length ? h('span', { class: 'dg-sumthumbs' }, ...pick.map((e) => {
                const who = nameOf(e.by ?? ids[c]);
                const b = h('button', { class: 'dg-zoomb', attrs: { type: 'button', 'aria-label': tr('chain.zoom', { name: who }) } }, picture(drawingOf(c, e), '', 'dg-canvas dg-sumthumb').el);
                b.addEventListener('click', (ev) => {
                    ev.preventDefault();
                    ev.stopPropagation();
                    const s = sheet({ title: tr('chain.drew', { name: who }), body: [picture(drawingOf(c, e), tr('chain.itemDraw', { name: who }), 'dg-canvas dg-zoom').el],
                        actions: [button(tr('shell.close'), () => s.close(), { variant: 'primary' })] });
                });
                return b;
            })) : null;
        };
        const all = chains.map((ch, c) => h('details', { class: 'card dg-chain' }, h('summary', {}, h('span', { class: 'dg-sumname', text: tr('chain.chainOf', { name: nameOf(ch.owner) }) }), thumbs(c)), h('ol', { class: 'dg-book' }, ...ch.entries.map((e) => entryNode(c, e, '', false)))));
        const first = all[0];
        if (first && !favEntries.length)
            first.open = true;
        showResults(host, {
            io, gameId: GAME, score: { outcome: room.outcome(), players: room.players }, cls: 'dg-results dgc-results',
            headline: favEntries.length ? tr('chain.favourite') : tr('chain.noStars'),
            reason: favEntries.length ? undefined : tr('chain.allChains'),
            winners: authors.map((id) => ({ name: nameOf(id), seat: seatOf(id) })),
            awards: { list: v.awards, who: (id) => ({ name: nameOf(id), seat: seatOf(id) }) },
            celebrate: favEntries.length > 0, confettiBand: true, zeroIsNoPoints: false,
            reveal: [...hero, h('h2', { class: 'dg-h', text: tr('chain.chains') }), ...all],
        });
    }
    save();
    step();
}
export const doodleChainUI = {
    id: GAME, titleKey: 'game.doodleChain.title', descriptionKey: 'game.doodleChain.description',
    min: doodleChain.minPlayers, max: doodleChain.maxPlayers, defaultPlayers: 5,
    settings: settingsForm, play,
};
