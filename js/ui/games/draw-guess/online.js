import { awardsRecap } from "../../shell/results.js";
import { h, show } from "../../dom.js";
import { announce, button, iconBtn, loadStyle, playerPill, screen } from "../../kit.js";
import { timerRing } from "../../kit/timer.js";
import { tr } from "../../prefs.js";
import { drawGuess, GRACE_MS } from "../../../games/draw-guess/rules.js";
import { MAX_POINTS_CLASSIC, MAX_STROKES_CLASSIC } from "../../../games/shared/strokes.js";
import { settingsForm } from "../draw-guess.js";
import { board, picture } from "./board.js";
const ACTIONS = ['choose', 'ink', 'guess', 'timeUp', 'continue', 'award', 'endTurn', 'skip', 'end', 'drop', 'rejoin', 'submit', 'next', 'star', 'closeVote'];
export const drawGuessOnline = {
    id: 'draw-guess',
    plugin: drawGuess,
    defaultSettings: () => ({ variant: 'classic', words: [], guessInput: 'typed', rounds: 2, choices: 3, drawSeconds: 80, guessSeconds: 30, showLength: true, startWith: 'pack', stars: true }),
    lobbySettings(count) {
        const f = settingsForm(count);
        f.onCount?.(count);
        return { el: f.el, get: () => ({ ...f.get(), guessInput: 'typed' }), onCount: f.onCount };
    },
    onLeave: (id) => [{ action: { type: 'drop', player: id } }],
    isAction: (i) => !!i && typeof i === 'object' && !Array.isArray(i) && ACTIONS.includes(String(i.type)),
    mount(host, first) {
        void loadStyle('css/draw-guess.css');
        let lastKey = '';
        let turn = -1;
        let bd = null;
        let ring = null;
        let tick = null;
        let mine = [];
        let seq = 0;
        const lines = [];
        let guessDraft = '';
        let canvasHost = null;
        const stop = () => { if (tick) {
            clearInterval(tick);
            tick = null;
        } ring?.stop(); ring = null; };
        const draw = (io) => {
            const v0 = io.view;
            if (v0.variant !== 'classic')
                return;
            const v = v0;
            const drawing = v.phase === 'draw' && v.drawerId === io.me;
            const key = JSON.stringify([{ ...v, strokes: drawing ? 0 : v.strokes.length, inkSeq: drawing ? 0 : v.inkSeq }, io.isHost, io.pending, drawing ? 0 : v.strokes.length]);
            if (key === lastKey) {
                if (!drawing && v.phase === 'draw')
                    canvasHost?.replaceChildren(picture(v.strokes, tr('draw.canvasSr'), 'dg-cv').el);
                return;
            }
            lastKey = key;
            const busy = io.pending > 0;
            const nm = (id) => v.players.find((p) => p.id === id)?.name ?? '';
            const seat = (id) => Math.max(0, v.players.findIndex((p) => p.id === id));
            const scores = h('ol', { class: 'standings' }, ...[...v.players].sort((a, b) => (v.scores[b.id] ?? 0) - (v.scores[a.id] ?? 0)).map((p, i) => h('li', {}, h('span', { class: 'rank', text: String(i + 1) }), playerPill(p.name, seat(p.id)), h('span', { class: 'val', text: String(v.scores[p.id] ?? 0) }))));
            let main = [];
            let actions = [];
            if (v.turn !== turn) {
                turn = v.turn;
                mine = [];
                seq = 0;
                lines.length = 0;
                bd = null;
            }
            stop();
            const host2 = v.phase === 'choose' && io.isHost ? [button(tr('dg.on.skipPick'), () => io.hostDispatch({ type: 'skip' }), { variant: 'ghost', cls: 'dg-skip', disabled: busy })] : [];
            if (v.phase === 'choose') {
                const opts = v.me.options;
                main = [h('p', { class: 'center muted', text: tr('draw.title', { name: nm(v.drawerId), turn: v.turn, turns: v.rounds * v.players.length }) }), opts ? h('h2', { class: 'center', text: tr('draw.pick.title') }) : h('p', { class: 'center', text: tr('dg.on.waitPick', { name: nm(v.drawerId) }) }), scores];
                actions = [...(opts ? opts.map((w, i) => button(w, () => io.send({ type: 'choose', index: i }), { big: true, cls: 'dg-opt', disabled: busy })) : []), ...host2];
            }
            else if (v.phase === 'draw') {
                ring = timerRing(v.drawSeconds, { warnAt: 10, ...(v.endsAt !== null ? { endsAt: v.endsAt } : {}) });
                ring.start();
                const endsAt = v.endsAt ?? 0;
                tick = setInterval(() => {
                    if (!document.querySelector('.dg-online')) {
                        stop();
                        return;
                    }
                    const now = Date.now();
                    if (drawing && now >= endsAt)
                        io.send({ type: 'timeUp' });
                    else if (io.isHost && now >= endsAt + GRACE_MS)
                        io.hostDispatch({ type: 'endTurn' });
                }, 1000);
                if (drawing) {
                    if (v.inkSeq > seq) {
                        mine = [...v.strokes];
                        seq = v.inkSeq;
                    }
                    const port = { strokes: () => mine, seq: () => seq, maxPoints: MAX_POINTS_CLASSIC, maxStrokes: MAX_STROKES_CLASSIC,
                        send: (a) => { mine = [...mine.slice(0, mine.length - a.undo), ...a.add]; seq = a.seq + 1; io.send({ type: 'ink', step: null, seq: a.seq, undo: a.undo, add: a.add }); } };
                    bd = board(port, { cls: 'dg-cv', label: tr('draw.canvasSr'), lines });
                    main = [h('div', { class: 'center' }, ring.el), h('p', { class: 'center', text: tr('dg.on.wordIs', { word: v.me.word ?? '' }) }), bd.canvas.el, bd.meter, bd.tools];
                    actions = [button(tr('dg.on.finish'), () => io.send({ type: 'timeUp' }), { variant: 'primary', big: true, cls: 'dg-finish', disabled: busy })];
                }
                else {
                    const got = v.me.correct;
                    const box = h('input', { attrs: { type: 'text', maxlength: '40', 'aria-label': tr('dg.on.guessLabel'), autocomplete: 'off' } });
                    box.value = guessDraft;
                    box.addEventListener('input', () => { guessDraft = box.value; });
                    const send = () => { const t = box.value.trim(); if (t) {
                        guessDraft = '';
                        box.value = '';
                        io.send({ type: 'guess', text: t });
                    } };
                    box.addEventListener('keydown', (e) => { if (e.key === 'Enter')
                        send(); });
                    canvasHost = h('div', { class: 'dg-view' }, picture(v.strokes, tr('draw.canvasSr'), 'dg-cv').el);
                    const total = v.length?.reduce((a, x) => a + x, 0) ?? 0;
                    const tiles = !got && v.length ? h('span', { class: 'dg-tiles', attrs: { role: 'img', 'aria-label': tr('draw.lengthSr', { count: total }) } }, ...v.length.map((len) => h('span', { class: 'dg-word' }, ...Array.from({ length: len }, () => h('span', { class: 'dg-tile' }))))) : null;
                    main = [h('div', { class: 'center' }, ring.el), h('p', { class: 'center', text: got ? tr('dg.on.guessed', { word: v.me.word ?? '' }) : tr('dg.on.drawing', { name: nm(v.drawerId) }) }), canvasHost,
                        ...(tiles ? [h('div', { class: 'center' }, tiles)] : []),
                        ...(got ? [] : [h('label', { class: 'field' }, h('span', { text: tr('dg.on.guessLabel') }), box)]),
                        h('ul', { class: 'dg-log on-list', attrs: { 'aria-label': tr('dg.on.log') } }, ...v.guesses.slice(-8).map((g) => h('li', { class: g.kind === 'correct' ? 'dg-hit' : '', text: g.kind === 'correct' ? `${nm(g.by)} ${tr('dg.on.correct')}` : `${nm(g.by)}: ${g.text ?? '…'}` })))];
                    actions = got ? [] : [button(tr('dg.on.send'), send, { variant: 'primary', big: true, cls: 'dg-guess', disabled: busy })];
                }
            }
            else if (v.phase === 'turnEnd') {
                const can = v.drawerId === io.me || io.isHost;
                main = [h('h2', { class: 'center', text: tr('draw.end.title', { name: nm(v.drawerId) }) }), h('p', { class: 'center', text: tr('dg.itWas', { word: v.answer ?? '' }) }), picture(v.strokes, tr('draw.canvasSr'), 'dg-cv').el, scores];
                actions = can ? [button(tr('draw.next'), () => io.send({ type: 'continue' }), { variant: 'primary', big: true, cls: 'dg-next', disabled: busy })] : [h('p', { class: 'muted center', text: tr('dg.on.waitNext', { name: nm(v.drawerId) }) })];
            }
            else {
                const top = Math.max(...v.players.map((p) => v.scores[p.id] ?? 0));
                const winners = v.players.filter((p) => (v.scores[p.id] ?? 0) === top);
                announce(tr('draw.wins', { name: winners.map((w) => w.name).join(', ') }));
                main = [h('h2', { class: 'center', text: winners.length === 1 ? tr('draw.wins', { name: winners[0]?.name ?? '' }) : tr('draw.winsShared') }), scores];
                {
                    const aw = awardsRecap(v.awards, (id) => ({ name: v.players.find((p) => p.id === id)?.name ?? '', seat: Math.max(0, v.players.findIndex((p) => p.id === id)) }));
                    if (aw)
                        main.push(aw);
                }
                actions = [io.isHost ? button(tr('cb.online.again'), () => io.backToLobby(), { variant: 'primary', big: true, cls: 'dg-again' }) : h('p', { class: 'muted center', text: tr('cb.online.waitHost') })];
            }
            show(host, screen({ title: tr('game.drawGuess.title'), onBack: () => io.leave(), backKey: 'online.leave', right: iconBtn('users', tr('online.roomMenu'), () => io.openRoom(), 'dg-room'), layout: 'single', cls: 'dg-online', main, actions }));
        };
        draw(first);
        return { update: draw, destroy: stop };
    },
};
