import { awardsRecap } from "../../shell/results.js";
import { h, show } from "../../dom.js";
import { announce, button, iconBtn, playerPill, screen, loadStyle } from "../../kit.js";
import { tr } from "../../prefs.js";
import { whosTheSpy } from "../../../games/whos-the-spy/rules.js";
import { settingsForm } from "../spy.js";
const ACTIONS = ['ack', 'next', 'vote', 'guess', 'continue', 'skip', 'closeVote', 'drop'];
export const spyOnline = {
    id: 'whos-the-spy',
    plugin: whosTheSpy,
    defaultSettings: () => ({ spies: 1, blank: false, pairs: [], describeSeconds: null }),
    lobbySettings(count) {
        const f = settingsForm(count);
        f.onCount?.(count);
        return f;
    },
    onLeave: (id) => [{ action: { type: 'drop', player: id } }],
    isAction: (i) => !!i && typeof i === 'object' && !Array.isArray(i) && ACTIONS.includes(String(i.type)),
    mount(host, first) {
        void loadStyle('css/spy.css');
        let lastKey = '';
        let showWord = false;
        let guessDraft = '';
        let lastSpeaker = null;
        const draw = (io) => {
            const v = io.view;
            const key = JSON.stringify([v, io.isHost, io.pending, showWord]);
            if (key === lastKey)
                return;
            lastKey = key;
            const busy = io.pending > 0;
            const nm = (id) => v.players.find((p) => p.id === id)?.name ?? '';
            const seat = (id) => Math.max(0, v.players.findIndex((p) => p.id === id));
            const word = h('section', { class: 'card stack spy-wordcard' }, h('p', { class: 'muted', text: tr('spy.card.hint', { name: nm(io.me) }) }), showWord ? h('p', { class: 'spy-w center', text: v.me.word ?? tr('spy.card.noWord') }) : h('p', { class: 'spy-w spy-hidden center', text: '• • •', attrs: { 'aria-hidden': 'true' } }), button(showWord ? tr('spy.peek.hide') : tr('spy.on.show'), () => { showWord = !showWord; draw(io); }, { variant: 'ghost', cls: 'spy-peek' }));
            const pills = h('ul', { class: 'spy-players' }, ...v.players.map((p) => h('li', { class: p.alive ? '' : 'out' }, playerPill(p.name, seat(p.id)), h('span', { class: 'muted', text: p.alive ? (p.done ? ' ✓' : '') : ` ${tr(p.gone ? 'spy.on.left' : 'spy.on.out')}` }))));
            const wait = (key2) => h('p', { class: 'muted center', text: tr(key2), attrs: { role: 'status' } });
            let main = [];
            let actions = [];
            const hostSkip = () => io.isHost ? [button(tr('spy.on.skip'), () => io.hostDispatch({ type: 'skip' }), { variant: 'ghost', cls: 'spy-skip', disabled: busy })] : [];
            switch (v.phase) {
                case 'reveal': {
                    const done = v.players.find((p) => p.id === io.me)?.done === true;
                    main = [word, h('p', { class: 'muted center', text: done ? tr('spy.on.waitAll') : tr('spy.card.caption') }), pills];
                    actions = done ? [] : [button(tr('spy.on.seen'), () => { showWord = false; io.send({ type: 'ack' }); }, { variant: 'primary', big: true, primaryKey: true, cls: 'spy-ack', disabled: busy })];
                    break;
                }
                case 'describe': {
                    const mine = v.speakerId === io.me;
                    if (v.speakerId !== lastSpeaker) {
                        lastSpeaker = v.speakerId;
                        announce(tr('spy.describe.live', { name: nm(v.speakerId) }));
                    }
                    main = [h('p', { class: 'center muted', text: tr('spy.round', { round: v.round }) }), h('h2', { class: 'center', text: `${tr('spy.describe.now')}: ${nm(v.speakerId)}` }), h('p', { class: 'center', text: tr('spy.describe.hintShort') }), word, pills];
                    actions = [...(mine ? [button(tr('spy.describe.done'), () => io.send({ type: 'next' }), { variant: 'primary', big: true, primaryKey: true, cls: 'spy-next', disabled: busy })] : []), ...hostSkip()];
                    break;
                }
                case 'vote': {
                    const alive = v.players.find((p) => p.id === io.me)?.alive === true;
                    const pool = v.players.filter((p) => p.alive && p.id !== io.me && (!v.candidates || v.candidates.includes(p.id)));
                    main = [h('h2', { class: 'center', text: tr('spy.vote.title') }), v.candidates ? h('p', { class: 'center', text: tr('spy.vote.tie', { names: v.candidates.map(nm).join(', ') }) }) : h('p', { class: 'center', text: tr('spy.vote.hint') }), word];
                    if (alive)
                        main.push(h('div', { class: 'spy-ballot' }, ...pool.map((p) => {
                            const b = button('', () => io.send({ type: 'vote', target: p.id }), { variant: v.me.myVote === p.id ? 'primary' : undefined, big: true, cls: 'spy-vote', disabled: busy });
                            b.append(playerPill(p.name, seat(p.id)), v.me.myVote === p.id ? h('span', { class: 'spy-tick', text: '✓', attrs: { 'aria-hidden': 'true' } }) : '');
                            b.setAttribute('aria-pressed', String(v.me.myVote === p.id));
                            return b;
                        })));
                    actions = [
                        ...(io.isHost ? [button(tr('spy.on.closeVote'), () => io.hostDispatch({ type: 'closeVote' }), { variant: 'ghost', cls: 'spy-close', disabled: busy })] : [])
                    ];
                    if (v.me.myVote)
                        main.push(h('p', { class: 'muted center', text: tr('spy.on.voted') }));
                    main.push(pills);
                    break;
                }
                case 'blankGuess': {
                    const me = v.lastOut?.id === io.me;
                    const box = h('input', { attrs: { type: 'text', maxlength: '100', 'aria-label': tr('spy.guess.label') } });
                    box.value = guessDraft;
                    box.addEventListener('input', () => { guessDraft = box.value; });
                    main = [h('h2', { class: 'center', text: tr('spy.guess.title') }), me ? h('p', { class: 'center', text: tr('spy.guess.prompt', { name: nm(io.me) }) }) : h('p', { class: 'center muted', text: tr('spy.on.waitGuess', { name: nm(v.lastOut?.id ?? null) }) }), me ? h('label', { class: 'field' }, h('span', { text: tr('spy.guess.label') }), box) : h('span')];
                    actions = [...(me ? [button(tr('spy.guess.submit'), () => { const t = box.value.trim(); if (t) {
                                guessDraft = '';
                                io.send({ type: 'guess', word: t });
                            } }, { variant: 'primary', big: true, cls: 'spy-guess', disabled: busy })] : []), ...hostSkip()];
                    break;
                }
                case 'elimination': {
                    main = [h('h2', { class: 'center', text: v.lastOut ? tr('spy.out.live', { name: nm(v.lastOut.id), role: tr(`spy.role.${v.lastOut.role}`) }) : tr('spy.out.none') }),
                        ...(v.lastVotes?.length ? [h('ul', { class: 'on-list' }, ...v.lastVotes.map((x) => h('li', { text: tr('spy.tally.line', { from: nm(x.from), to: nm(x.to) }) })))] : []),
                        h('p', { class: 'muted center', text: tr('spy.out.left', { count: v.players.filter((p) => p.alive).length }) }), pills];
                    actions = io.isHost ? [button(tr('spy.on.continue'), () => io.hostDispatch({ type: 'continue' }), { variant: 'primary', big: true, primaryKey: true, cls: 'spy-continue', disabled: busy })] : [wait('spy.on.waitHost')];
                    break;
                }
                default: {
                    main = [h('h2', { class: 'center', text: tr(`spy.on.winner.${v.winner ?? 'civilians'}`) }), h('p', { class: 'center muted', text: v.endReason ? tr(`spy.over.reason.${v.endReason}`, { name: nm(v.reveal?.find((r) => r.role === 'blank')?.id ?? null) }) : '' }),
                        h('p', { class: 'center', text: `${tr('spy.over.civWord')}${tr('online.colon')}${v.civilianWord ?? ''}` }), h('p', { class: 'center', text: `${tr('spy.over.spyWord')}${tr('online.colon')}${v.spyWord ?? ''}` }),
                        h('h2', { text: tr('spy.over.reveal') }), h('ul', { class: 'on-list' }, ...(v.reveal ?? []).map((r) => h('li', {}, playerPill(nm(r.id), seat(r.id)), h('span', { text: ` ${tr(`spy.role.${r.role}`)} · ${r.word ?? tr('spy.over.noWord')}` }))))];
                    {
                        const aw = awardsRecap(v.awards, (id) => ({ name: v.players.find((p) => p.id === id)?.name ?? '', seat: Math.max(0, v.players.findIndex((p) => p.id === id)) }));
                        if (aw)
                            main.push(aw);
                    }
                    actions = [io.isHost ? button(tr('cb.online.again'), () => io.backToLobby(), { variant: 'primary', big: true, cls: 'spy-again' }) : h('p', { class: 'muted center', text: tr('cb.online.waitHost') })];
                }
            }
            show(host, screen({ title: tr('game.spy.title'), onBack: () => io.leave(), backKey: 'online.leave', right: iconBtn('users', tr('online.roomMenu'), () => io.openRoom(), 'spy-room'), layout: 'single', cls: 'spy-online', main, actions }));
        };
        draw(first);
        return { update: draw };
    },
};
