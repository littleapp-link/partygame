import { awardsRecap } from "../../shell/results.js";
import { h, show } from "../../dom.js";
import { button, iconBtn, loadStyle, playerColour, playerPill, screen } from "../../kit.js";
import { drawCanvas } from "../../kit/canvas.js";
import { secretCard } from "../../kit/secret.js";
import { tr } from "../../prefs.js";
import { fakeArtist } from "../../../games/fake-artist/rules.js";
import { makeStrokes } from "../../../games/shared/strokes.js";
import { seatInk, settingsForm } from "../fake-artist.js";
const ACTIONS = ['ack', 'stroke', 'vote', 'steal', 'accuse', 'closeVote', 'continue', 'judge', 'skip', 'end', 'drop', 'rejoin'];
export const fakeArtistOnline = {
    id: 'fake-artist',
    plugin: fakeArtist,
    defaultSettings: () => ({ rounds: 3, strokesEach: 2, voteStyle: 'secret', showCategory: true, words: [] }),
    lobbySettings() {
        const f = settingsForm();
        return { el: f.el, get: () => ({ ...f.get(), voteStyle: 'secret' }) };
    },
    onLeave: (id) => [{ action: { type: 'drop', player: id } }],
    isAction: (i) => !!i && typeof i === 'object' && !Array.isArray(i) && ACTIONS.includes(String(i.type)),
    mount(host, first) {
        void loadStyle('css/fake-artist.css');
        let lastKey = '';
        let guessDraft = '';
        const draw = (io) => {
            const v = io.view;
            const key = JSON.stringify([v, io.isHost, io.pending]);
            if (key === lastKey)
                return;
            lastKey = key;
            const busy = io.pending > 0;
            const nm = (id) => v.players.find((p) => p.id === id)?.name ?? '';
            const seat = (id) => Math.max(0, v.players.findIndex((p) => p.id === id));
            const isFake = v.me.role === 'fake';
            const cat = v.me.category ? tr('fa.card.category', { category: v.me.category }) : tr('fa.card.categoryHidden');
            const face = () => h('div', { class: 'fa-card' }, h('span', { class: 'chip fa-cat', text: cat }), h('p', { class: 'fa-big', text: v.me.word ?? tr('fa.card.fake') }));
            const card = v.phase === 'reveal'
                ? secretCard(face, { caption: isFake ? tr('fa.card.fakeCaption') : tr('fa.card.artistCaption') }).el
                : h('div', { class: 'fa-card fa-card-sm' }, h('span', { class: 'chip fa-cat', text: cat }), h('strong', { text: v.me.word ?? tr('fa.card.fake') }));
            const pic = (_editable) => {
                const cv = drawCanvas({ label: tr('fa.canvasSr', { count: v.strokes.length }), editable: false, ink: seat(io.me) + 1, width: 1, colour: seatInk, cls: 'fa-board' });
                cv.setStrokes(v.strokes);
                return cv.el;
            };
            const scores = h('ol', { class: 'standings' }, ...[...v.players].sort((a, b) => (v.scores[b.id] ?? 0) - (v.scores[a.id] ?? 0)).map((p, i) => h('li', {}, h('span', { class: 'rank', text: String(i + 1) }), playerPill(p.name, seat(p.id)), h('span', { class: 'val', text: String(v.scores[p.id] ?? 0) }))));
            let main = [];
            let actions = [];
            if (v.phase === 'reveal') {
                const me = v.players.find((p) => p.id === io.me);
                main = [h('h2', { class: 'center', text: tr('fa.card.title') }), card];
                actions = me?.acked ? [h('p', { class: 'muted center', text: tr('fa.on.waitAck') })] : [button(tr('fa.on.gotIt'), () => io.send({ type: 'ack' }), { variant: 'primary', big: true, cls: 'fa-ack', disabled: busy })];
            }
            else if (v.phase === 'draw') {
                const mine = v.drawerId === io.me;
                const per = Math.max(1, v.order.length);
                const title = h('p', { class: 'center muted', text: tr('fa.draw.title', { lap: Math.floor(v.turn / per) + 1, laps: v.strokesEach, turn: v.turn + 1, turns: v.totalTurns }) });
                if (mine) {
                    let pending = null;
                    const done = button(tr('fa.draw.done'), () => {
                        const s = pending ? makeStrokes(pending, seat(io.me) + 1, 1, 'resample')[0] : undefined;
                        if (s)
                            io.send({ type: 'stroke', turn: v.turn, s });
                    }, { variant: 'primary', big: true, cls: 'fa-done', disabled: true });
                    const cv = drawCanvas({ label: tr('fa.canvasSr', { count: v.strokes.length }), editable: true, ink: seat(io.me) + 1, width: 1, colour: seatInk, cls: 'fa-board',
                        onLine: () => { pending = cv.pending()[0] ?? null; cv.setEditable(false); done.disabled = busy || !pending; } });
                    cv.setStrokes(v.strokes);
                    const redo = button(tr('fa.draw.redo'), () => { cv.clearPending(); cv.setEditable(true); done.disabled = true; pending = null; }, { variant: 'ghost', icon: 'undo' });
                    main = [title, h('p', { class: 'center', text: tr('fa.draw.hint') }), cv.el, card];
                    actions = [redo, done];
                }
                else {
                    main = [title, h('p', { class: 'center', text: tr('fa.on.watch', { name: nm(v.drawerId) }) }), pic(false), card];
                    if (io.isHost)
                        actions = [button(tr('fa.on.skipTurn'), () => io.hostDispatch({ type: 'skip' }), { variant: 'ghost', cls: 'fa-skip', disabled: busy })];
                }
            }
            else if (v.phase === 'vote') {
                const voted = v.me.vote !== null;
                const n = v.players.filter((p) => p.voted).length;
                main = [h('h2', { class: 'center', text: tr('fa.vote.title') }), pic(false), voted ? h('p', { class: 'center', text: tr('fa.on.voted') }) : h('p', { class: 'center muted', text: tr('fa.vote.pick') }), h('p', { class: 'muted center', text: tr('fa.on.waitVotes', { n, total: v.players.filter((p) => !p.gone).length }) })];
                actions = [...(voted ? [] : v.players.filter((p) => p.id !== io.me && !p.gone).map((p) => button(p.name, () => io.send({ type: 'vote', target: p.id }), { big: true, cls: 'fa-vote', disabled: busy }))),
                    ...(io.isHost ? [button(tr('fa.on.closeVote'), () => io.hostDispatch({ type: 'closeVote' }), { variant: 'primary', cls: 'fa-close', disabled: busy })] : [])];
            }
            else if (v.phase === 'steal') {
                const fakeId = v.accused;
                main = [h('h2', { class: 'center', text: tr('fa.acc.caught') }), pic(false)];
                if (fakeId === io.me && isFake) {
                    const box = h('input', { attrs: { type: 'text', maxlength: '40', 'aria-label': tr('fa.steal.label'), autocomplete: 'off' } });
                    box.value = guessDraft;
                    box.addEventListener('input', () => { guessDraft = box.value; });
                    const go = () => { const t = box.value.trim(); if (t)
                        io.send({ type: 'steal', guess: t }); };
                    box.addEventListener('keydown', (e) => { if (e.key === 'Enter')
                        go(); });
                    main = [...main, h('p', { class: 'center', text: tr('fa.steal.prompt', { name: nm(io.me) }) }), h('label', { class: 'field' }, h('span', { text: tr('fa.steal.label') }), box)];
                    actions = [button(tr('fa.steal.go'), go, { variant: 'primary', big: true, cls: 'fa-steal', disabled: busy })];
                }
                else {
                    main = [...main, h('p', { class: 'center', text: tr('fa.on.waitSteal', { name: nm(v.accused) }) })];
                    if (io.isHost)
                        actions = [button(tr('fa.on.skipTurn'), () => io.hostDispatch({ type: 'skip' }), { variant: 'ghost', cls: 'fa-skip', disabled: busy })];
                }
            }
            else if (v.phase === 'roundEnd' || v.phase === 'gameOver') {
                const r = v.result;
                const rows = [];
                if (r) {
                    rows.push(h('p', { class: 'center', text: `${tr('fa.end.word')}: ${r.word}` }), h('p', { class: 'center', text: tr('fa.end.fakeWas', { name: nm(r.fakeId) }) }));
                    if (r.guess)
                        rows.push(h('p', { class: 'center', text: tr('fa.end.guess', { name: nm(r.fakeId), guess: r.guess }) }));
                }
                if (v.phase === 'gameOver') {
                    const top = Math.max(...v.players.map((p) => v.scores[p.id] ?? 0));
                    const w = v.players.filter((p) => (v.scores[p.id] ?? 0) === top);
                    main = [h('h2', { class: 'center', text: w.length === 1 ? tr('fa.wins', { name: w[0]?.name ?? '' }) : tr('fa.winsShared') }), ...rows, scores];
                    {
                        const aw = awardsRecap(v.awards, (id) => ({ name: v.players.find((p) => p.id === id)?.name ?? '', seat: Math.max(0, v.players.findIndex((p) => p.id === id)) }));
                        if (aw)
                            main.push(aw);
                    }
                    actions = [io.isHost ? button(tr('cb.online.again'), () => io.backToLobby(), { variant: 'primary', big: true, cls: 'fa-again' }) : h('p', { class: 'muted center', text: tr('cb.online.waitHost') })];
                }
                else {
                    const judge = io.isHost && r && r.guess !== null && !r.exact && r.accepted === null;
                    main = [h('h2', { class: 'center', text: tr('fa.end.title', { round: v.round, rounds: v.rounds }) }), pic(false), ...rows, ...(judge ? [h('p', { class: 'center', text: tr('fa.judge.ask') })] : []), scores];
                    actions = io.isHost
                        ? [...(judge ? [button(tr('fa.judge.yes'), () => io.hostDispatch({ type: 'judge', accept: true }), { cls: 'fa-yes', disabled: busy }), button(tr('fa.judge.no'), () => io.hostDispatch({ type: 'judge', accept: false }), { cls: 'fa-no', disabled: busy })] : []),
                            button(v.round >= v.rounds ? tr('fa.seeResults') : tr('fa.next'), () => io.hostDispatch({ type: 'continue' }), { variant: 'primary', big: true, cls: 'fa-next', disabled: busy })]
                        : [h('p', { class: 'muted center', text: tr('fa.on.waitHost') })];
                }
            }
            void playerColour;
            show(host, screen({ title: tr('game.fakeArtist.title'), onBack: () => io.leave(), backKey: 'online.leave', right: iconBtn('users', tr('online.roomMenu'), () => io.openRoom(), 'fa-room'), layout: 'single', cls: 'fa-online', main, actions }));
        };
        draw(first);
        return { update: draw };
    },
};
