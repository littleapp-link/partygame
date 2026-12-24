import { awardsRecap } from "../../shell/results.js";
import { h, show } from "../../dom.js";
import { announce, button, iconBtn, playerPill, screen, sheet, loadStyle } from "../../kit.js";
import { timerRing } from "../../kit/timer.js";
import { tr } from "../../prefs.js";
import { charades, GRACE_MS } from "../../../games/charades/rules.js";
import { settingsForm, teamTag } from "./settings.js";
const ACTIONS = ['start', 'correct', 'pass', 'timeUp', 'undo', 'assign', 'continue', 'endTurn', 'skipTurn', 'restartTurn', 'end', 'drop', 'rejoin'];
export const charadesOnline = {
    id: 'charades',
    plugin: charades,
    defaultSettings: () => ({ style: 'act', teamCount: 0, teams: null, rounds: 2, turnSeconds: 60, passPenalty: false, passCap: 3, prompts: [] }),
    lobbySettings(count) {
        const f = settingsForm(count);
        f.onCount?.(count);
        return { el: f.el, get: () => { const u = f.get(); return { style: u.style, teamCount: u.teamCount, teams: null, rounds: u.rounds, turnSeconds: u.turnSeconds, passPenalty: u.passPenalty, passCap: u.passCap, prompts: u.prompts }; }, onCount: f.onCount };
    },
    onLeave: (id) => [{ action: { type: 'drop', player: id } }],
    isAction: (i) => !!i && typeof i === 'object' && !Array.isArray(i) && ACTIONS.includes(String(i.type)),
    mount(host, first) {
        void loadStyle('css/charades.css');
        let lastKey = '';
        let timer = null;
        let lastTurn = -1;
        let ring = null;
        const stop = () => { if (timer) {
            clearInterval(timer);
            timer = null;
        } ring?.stop(); ring = null; };
        const draw = (io) => {
            const v = io.view;
            const key = JSON.stringify([v, io.isHost, io.pending]);
            if (key === lastKey)
                return;
            lastKey = key;
            stop();
            const busy = io.pending > 0;
            const nm = (id) => v.players.find((p) => p.id === id)?.name ?? '';
            const seat = (id) => Math.max(0, v.players.findIndex((p) => p.id === id));
            const mine = v.turnPlayer === io.me;
            const teams = v.teamCount > 0;
            const score = h('ul', { class: 'ch-scores' }, ...(teams ? v.teams.map((_, t) => h('li', {}, teamTag(t), h('span', { text: ` ${v.teamScores[t] ?? 0}` }))) : v.players.map((p) => h('li', {}, playerPill(p.name, seat(p.id)), h('span', { text: ` ${v.scores[p.id] ?? 0}` })))));
            const head = h('p', { class: 'center muted', text: tr('charades.turnTitle', { round: v.round, turn: v.turn }) });
            let main = [];
            let actions = [];
            const skipTurn = io.isHost && v.phase === 'ready' ? [button(tr('charades.on.skipTurn'), () => io.hostDispatch({ type: 'skipTurn' }), { variant: 'ghost', cls: 'ch-skipturn', disabled: busy })] : [];
            if (v.phase === 'ready') {
                if (v.turn !== lastTurn) {
                    lastTurn = v.turn;
                    announce(tr('charades.turnLive', { name: nm(v.turnPlayer), team: '' }));
                }
                main = [head, h('h2', { class: 'center' }, playerPill(nm(v.turnPlayer), seat(v.turnPlayer ?? '')), h('span', { text: ` ${mine ? '' : ''}` })), mine ? h('p', { class: 'center', text: tr(`charades.ready.${v.style}`) }) : h('p', { class: 'muted center', text: tr('charades.on.waitStart', { name: nm(v.turnPlayer) }) }), score];
                actions = [...(mine ? [button(tr('charades.start'), () => io.send({ type: 'start' }), { variant: 'primary', big: true, primaryKey: true, cls: 'ch-start', disabled: busy })] : []), ...skipTurn];
            }
            else if (v.phase === 'play') {
                ring = timerRing(v.turnSeconds, { warnAt: 10, ...(v.endsAt !== null ? { endsAt: v.endsAt } : {}) });
                ring.start();
                const endsAt = v.endsAt ?? 0;
                timer = setInterval(() => {
                    if (!document.querySelector('.ch-online')) {
                        stop();
                        return;
                    }
                    const now = Date.now();
                    if (mine && now >= endsAt)
                        io.send({ type: 'timeUp' });
                    else if (io.isHost && now >= endsAt + GRACE_MS)
                        io.hostDispatch({ type: 'endTurn' });
                }, 1000);
                const counts = h('p', { class: 'center', text: tr('charades.counts', { correct: v.correctCount, passed: v.passCount }) });
                if (mine) {
                    const left = v.passesLeft;
                    main = [h('div', { class: 'center' }, ring.el), h('h1', { class: 'ch-word center', text: v.me.prompt ?? '' }), counts, left !== null ? h('p', { class: 'muted center', text: left === 0 ? tr('charades.noPassesLeft') : tr(left === 1 ? 'charades.passesLeft.one' : 'charades.passesLeft.other', { n: left }) }) : h('span')];
                    actions = [button(tr('charades.correct'), () => io.send({ type: 'correct', card: v.card }), { variant: 'primary', big: true, primaryKey: true, cls: 'ch-ok', disabled: busy }),
                        button(tr('charades.pass'), () => io.send({ type: 'pass', card: v.card }), { big: true, cls: 'ch-pass', disabled: busy || v.passesLeft === 0 }),
                        ...(v.correctCount + v.passCount > 0 ? [button(tr('charades.undo'), () => io.send({ type: 'undo', card: v.card - 1 }), { variant: 'ghost', cls: 'ch-undo', disabled: busy })] : [])];
                }
                else {
                    main = [head, h('div', { class: 'card ch-card ch-actor' }, playerPill(nm(v.turnPlayer), seat(v.turnPlayer ?? '')), h('div', { class: 'center' }, ring.el), h('p', { class: 'center', text: tr('charades.on.watch', { name: nm(v.turnPlayer) }) })), counts, score];
                }
            }
            else if (v.phase === 'turnEnd') {
                const cards = v.turnCards ?? [];
                const canAssign = (mine || io.isHost) && v.style === 'act' && !teams;
                const pick = (i) => {
                    const s = sheet({ title: tr('charades.whoGotIt'), body: [h('div', { class: 'ch-grid' }, ...v.players.filter((p) => p.id !== v.turnPlayer).map((p) => h('button', { class: 'ch-pick', attrs: { type: 'button' }, on: { click: () => { s.close(); io.send({ type: 'assign', card: i, to: p.id }); } } }, playerPill(p.name, seat(p.id)))))] });
                };
                main = [h('h2', { class: 'center', text: tr('charades.timeUp') }), h('p', { class: 'center', text: tr('charades.recapTitle', { name: nm(v.turnPlayer) }) }),
                    cards.length ? h('ul', {}, ...cards.map((c, i) => h('li', {}, h('span', { text: `${c.result === 'correct' ? '✓' : c.result === 'pass' ? '→' : '…'} ${c.text}${c.by ? ` · ${nm(c.by)}` : ''}` }), canAssign && c.result === 'correct' ? button(tr('charades.whoGotIt'), () => pick(i), { variant: 'ghost', cls: 'ch-assign' }) : null))) : h('p', { class: 'muted center', text: tr('charades.noCards') }), score];
                actions = mine || io.isHost ? [button(tr('charades.nextTurn'), () => io.send({ type: 'continue' }), { variant: 'primary', big: true, primaryKey: true, cls: 'ch-next', disabled: busy })] : [h('p', { class: 'muted center', text: tr('charades.on.waitNext', { name: nm(v.turnPlayer) }) })];
            }
            else {
                const win = v.winners ?? [];
                main = [h('h2', { class: 'center', text: win.length ? tr('charades.win', { name: win.map((w) => (teams ? tr('charades.team', { n: Number(w) + 1 }) : nm(w))).join(', ') }) : '' }), score];
                {
                    const aw = awardsRecap(v.awards, (id) => ({ name: v.players.find((p) => p.id === id)?.name ?? '', seat: Math.max(0, v.players.findIndex((p) => p.id === id)) }));
                    if (aw)
                        main.push(aw);
                }
                actions = [io.isHost ? button(tr('cb.online.again'), () => io.backToLobby(), { variant: 'primary', big: true, cls: 'ch-again' }) : h('p', { class: 'muted center', text: tr('cb.online.waitHost') })];
            }
            show(host, screen({ title: tr('game.charades.title'), onBack: () => io.leave(), backKey: 'online.leave', right: iconBtn('users', tr('online.roomMenu'), () => io.openRoom(), 'ch-room'), layout: 'single', cls: 'ch-online', main, actions }));
        };
        draw(first);
        return { update: draw, destroy: stop };
    },
};
