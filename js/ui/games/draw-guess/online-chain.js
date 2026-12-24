import { awardsRecap } from "../../shell/results.js";
import { h, show } from "../../dom.js";
import { button, iconBtn, loadStyle, playerPill, screen } from "../../kit.js";
import { timerRing } from "../../kit/timer.js";
import { tr } from "../../prefs.js";
import { doodleChain, GRACE_MS, MAX_WORD_CHARS } from "../../../games/draw-guess/rules.js";
import { MAX_POINTS_WHISPER, MAX_STROKES_WHISPER } from "../../../games/shared/strokes.js";
import { settingsForm } from "../doodle-chain.js";
import { board, picture } from "./board.js";
const ACTIONS = ['ink', 'timeUp', 'submit', 'next', 'star', 'closeVote', 'skip', 'end', 'drop', 'rejoin'];
export const doodleChainOnline = {
    id: 'doodle-chain',
    plugin: doodleChain,
    defaultSettings: () => ({ variant: 'whisper', words: [], guessInput: 'typed', rounds: 1, choices: 1, drawSeconds: 60, guessSeconds: 30, showLength: true, startWith: 'pack', stars: false }),
    lobbySettings(count) {
        const f = settingsForm(count);
        f.onCount?.(count);
        return { el: f.el, get: () => f.get(), onCount: f.onCount };
    },
    onLeave: (id) => [{ action: { type: 'drop', player: id } }],
    isAction: (i) => !!i && typeof i === 'object' && !Array.isArray(i) && ACTIONS.includes(String(i.type)),
    mount(host, first) {
        void loadStyle('css/draw-guess.css');
        let lastKey = '';
        let stepSeen = -1;
        let mine = [];
        let seq = 0;
        const lines = [];
        let ring = null;
        let tick = null;
        let draft = '';
        const cache = new Map();
        const stop = () => { if (tick) {
            clearInterval(tick);
            tick = null;
        } ring?.stop(); ring = null; };
        const draw = (io) => {
            const v0 = io.view;
            if (v0.variant !== 'whisper')
                return;
            const v = v0;
            const mineNow = v.phase === 'step' && v.stepKind === 'draw' && !v.me.submitted;
            const key = JSON.stringify([v.phase, v.step, v.me.submitted, v.players.map((p) => p.done), v.reveal?.chain, v.reveal?.item, v.me.star, io.isHost, io.pending, v.me.input && v.me.input.kind === 'text' ? v.me.input.text : v.me.input ? v.me.input.strokes.length : 0, v.stars, v.favourites]);
            if (key === lastKey)
                return;
            lastKey = key;
            const busy = io.pending > 0;
            const nm = (id) => v.players.find((p) => p.id === id)?.name ?? '';
            const seat = (id) => Math.max(0, v.players.findIndex((p) => p.id === id));
            stop();
            if (v.step !== stepSeen) {
                stepSeen = v.step;
                mine = [];
                seq = 0;
                lines.length = 0;
                draft = '';
            }
            let main = [];
            let actions = [];
            const item = (e, chain) => {
                if (e.kind === 'draw') {
                    const k = `${chain}:${e.step}`;
                    if (e.strokes)
                        cache.set(k, e.strokes);
                    return picture(e.strokes ?? cache.get(k) ?? [], tr('draw.canvasSr'), 'dg-canvas dg-mini').el;
                }
                return h('p', { class: 'dg-said', text: e.text || tr('chain.skipped') });
            };
            if (v.phase === 'step') {
                const endsAt = v.endsAt ?? 0;
                const total = v.steps;
                const secs = v.stepKind === 'draw' ? v.drawSeconds : v.guessSeconds;
                const done = v.me.submitted;
                const head = h('p', { class: 'center muted', text: tr('dg.on.stepOf', { n: v.step + 1, total }) });
                if (!done) {
                    ring = timerRing(secs, { warnAt: 10, ...(v.endsAt !== null ? { endsAt: v.endsAt } : {}) });
                    ring.start();
                    tick = setInterval(() => {
                        if (!document.querySelector('.dg-online')) {
                            stop();
                            return;
                        }
                        const now = Date.now();
                        if (now >= endsAt && !done)
                            io.send({ type: 'timeUp', step: v.step, text: v.stepKind === 'write' ? draft || null : null });
                        else if (io.isHost && now >= endsAt + GRACE_MS)
                            io.hostDispatch({ type: 'skip' });
                    }, 1000);
                }
                const prompt = v.me.input;
                const shown = prompt ? [prompt.kind === 'text' ? h('p', { class: 'dg-said center', text: prompt.text }) : picture(prompt.strokes, tr('draw.canvasSr'), 'dg-canvas').el] : [];
                if (done) {
                    main = [head, h('p', { class: 'center', text: tr('dg.on.waitOthers') }), h('p', { class: 'muted center', text: `${v.players.filter((p) => p.done).length}/${v.players.length}` })];
                }
                else if (mineNow) {
                    if (v.me.inkSeq > seq) {
                        mine = v.me.ink ?? [];
                        seq = v.me.inkSeq;
                    }
                    const port = { strokes: () => mine, seq: () => seq, maxPoints: MAX_POINTS_WHISPER, maxStrokes: MAX_STROKES_WHISPER,
                        send: (a) => { mine = [...mine.slice(0, mine.length - a.undo), ...a.add]; seq = a.seq + 1; io.send({ type: 'ink', step: v.step, seq: a.seq, undo: a.undo, add: a.add }); } };
                    const bd = board(port, { cls: 'dg-canvas', label: tr('draw.canvasSr'), lines });
                    main = [head, h('div', { class: 'center' }, ring?.el ?? ''), ...shown, bd.canvas.el, bd.meter, bd.tools];
                    actions = [button(tr('dg.on.submit'), () => io.send({ type: 'submit', step: v.step, text: null }), { variant: 'primary', big: true, cls: 'dg-submit', disabled: busy })];
                }
                else {
                    const box = h('input', { attrs: { type: 'text', maxlength: String(MAX_WORD_CHARS), 'aria-label': tr('dg.on.write'), autocomplete: 'off' } });
                    box.value = draft;
                    box.addEventListener('input', () => { draft = box.value; });
                    const go = () => io.send({ type: 'submit', step: v.step, text: box.value.trim() || null });
                    box.addEventListener('keydown', (e) => { if (e.key === 'Enter')
                        go(); });
                    main = [head, h('div', { class: 'center' }, ring?.el ?? ''), ...shown, h('label', { class: 'field' }, h('span', { text: tr('dg.on.write') }), box)];
                    actions = [button(tr('dg.on.submit'), go, { variant: 'primary', big: true, cls: 'dg-submit', disabled: busy })];
                }
            }
            else if (v.phase === 'reveal' && v.reveal) {
                const r = v.reveal;
                main = [h('h2', { class: 'center', text: tr('chain.chainOf', { name: nm(r.owner) }) }), h('ol', { class: 'dg-book' }, ...r.entries.map((e) => h('li', {}, e.by ? playerPill(nm(e.by), seat(e.by)) : h('span', { class: 'muted', text: tr('chain.startWord') }), item(e, r.chain))))];
                actions = io.isHost || r.owner === io.me ? [button(tr('dg.on.nextItem'), () => io.send({ type: 'next' }), { variant: 'primary', big: true, cls: 'dg-next', disabled: busy })] : [h('p', { class: 'muted center', text: tr('dg.on.waitNext', { name: nm(r.owner) }) })];
            }
            else if (v.phase === 'starVote') {
                const picked = v.me.star;
                const groups = (v.chains ?? []).map((c, ci) => h('section', { class: 'dg-stargroup' }, h('h3', { class: 'dg-h', text: tr('chain.chainOf', { name: nm(c.owner) }) }), h('div', { class: 'dg-stars' }, ...c.entries.filter((e) => e.by !== null && e.by !== io.me).map((e) => {
                    const b = button('', () => io.send({ type: 'star', chain: ci, step: e.step }), { cls: 'dg-star', disabled: busy || !!picked });
                    b.replaceChildren(item(e, ci));
                    if (picked && picked.chain === ci && picked.step === e.step)
                        b.setAttribute('aria-pressed', 'true');
                    return b;
                }))));
                main = [h('p', { class: 'center', text: tr('dg.on.starHint') }), ...groups];
                actions = io.isHost ? [button(tr('dg.on.closeVote'), () => io.send({ type: 'closeVote' }), { variant: 'primary', big: true, cls: 'dg-close', disabled: busy })] : [];
            }
            else {
                const top = Math.max(0, ...Object.values(v.stars ?? {}));
                main = [h('h2', { class: 'center', text: tr('draw.gallery') }), ...(v.chains ?? []).map((c, ci) => h('section', { class: 'dg-stargroup' }, h('h3', { class: 'dg-h', text: tr('chain.chainOf', { name: nm(c.owner) }) }), h('ol', { class: 'dg-book' }, ...c.entries.map((e) => h('li', {}, e.by ? playerPill(nm(e.by), seat(e.by)) : h('span', { class: 'muted', text: tr('chain.startWord') }), item(e, ci), top > 0 && e.step !== null && (v.stars?.[`${ci}:${e.step}`] ?? 0) === top ? h('span', { class: 'dg-top', text: '★' }) : '')))))];
                {
                    const aw = awardsRecap(v.awards, (id) => ({ name: v.players.find((p) => p.id === id)?.name ?? '', seat: Math.max(0, v.players.findIndex((p) => p.id === id)) }));
                    if (aw)
                        main.push(aw);
                }
                actions = [io.isHost ? button(tr('cb.online.again'), () => io.backToLobby(), { variant: 'primary', big: true, cls: 'dg-again' }) : h('p', { class: 'muted center', text: tr('cb.online.waitHost') })];
            }
            show(host, screen({ title: tr('game.doodleChain.title'), onBack: () => io.leave(), backKey: 'online.leave', right: iconBtn('users', tr('online.roomMenu'), () => io.openRoom(), 'dg-room'), layout: 'single', cls: 'dg-online', main, actions }));
        };
        draw(first);
        return { update: draw, destroy: stop };
    },
};
