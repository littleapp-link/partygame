import { awardsRecap } from "../../shell/results.js";
import { h, show } from "../../dom.js";
import { announce, button, chip, die, iconBtn, loadStyle, playerPill, screen, stepper } from "../../kit.js";
import { tr } from "../../prefs.js";
import { DEFAULT_SETTINGS, isHigherBid, liarsDice, minLegalBid } from "../../../games/liars-dice/rules.js";
function settings() {
    const s = { ...DEFAULT_SETTINGS };
    const n = stepper({ label: tr('liars.settings.dice'), value: s.dice, min: 3, max: 6, onChange: (v) => { s.dice = v; } });
    const wild = chip(tr('liars.settings.wild'), { onClick: () => { s.wild = !s.wild; wild.setAttribute('aria-pressed', String(s.wild)); } });
    wild.setAttribute('aria-pressed', String(s.wild));
    return { el: h('div', { class: 'stack' }, h('div', { class: 'field-row' }, h('span', { text: tr('liars.settings.dice'), attrs: { 'aria-hidden': 'true' } }), n.el), h('div', { class: 'row' }, wild), h('p', { class: 'muted', text: tr('liars.set.wildHint') })), get: () => ({ ...s }) };
}
export const liarsDiceOnline = {
    id: 'liars-dice',
    plugin: liarsDice,
    defaultSettings: () => ({ ...DEFAULT_SETTINGS }),
    lobbySettings: () => settings(),
    onLeave: (id) => [{ action: { type: 'drop', player: id } }],
    isAction: (i) => !!i && typeof i === 'object' && !Array.isArray(i) && ['bid', 'challenge', 'next', 'drop'].includes(String(i.type)),
    mount(host, first) {
        void loadStyle('css/liars.css');
        let qty = 1;
        let face = 1;
        let lastKey = '';
        let lastTurnKey = '';
        const draw = (io) => {
            const v = io.view;
            const key = JSON.stringify([v, io.isHost, io.pending, qty, face]);
            if (key === lastKey)
                return;
            lastKey = key;
            const busy = io.pending > 0;
            const nm = (id) => v.players.find((p) => p.id === id)?.name ?? '';
            const seat = (id) => Math.max(0, v.players.findIndex((p) => p.id === id));
            const prev = v.bids.at(-1);
            const mine = v.turn === io.me;
            const me = v.players.find((p) => p.id === io.me);
            const out = (me?.count ?? 0) < 1;
            const turnKey = `${v.round}:${v.bids.length}:${v.phase}`;
            if (turnKey !== lastTurnKey) {
                lastTurnKey = turnKey;
                const min = minLegalBid(prev, v.totalDice);
                if (min) {
                    qty = min.qty;
                    face = min.face;
                }
                if (v.phase === 'bidding')
                    announce(prev ? tr('liars.turnLive', { name: nm(v.turn), qty: prev.qty, face: prev.face }) : tr('liars.turnLiveOpen', { name: nm(v.turn) }));
            }
            const table = h('ul', { class: 'ld-table', attrs: { 'aria-label': tr('liars.table') } }, ...v.players.map((p, i) => h('li', {}, playerPill(p.name, i), h('span', { text: ` ${p.count > 0 ? p.count : tr('liars.out')}` }))));
            const own = !out ? h('section', { class: 'card stack' }, h('h2', { text: tr('liars.yourDice') }), h('div', { class: 'dc-dice' }, ...v.me.dice.map((d) => die(d)))) : null;
            let main;
            let actions;
            if (v.phase === 'over') {
                main = [h('h2', { class: 'center', text: tr('liars.winner', { name: nm(v.winner) }) }), h('p', { class: 'muted center', text: tr('liars.winnerNote') }), table];
                {
                    const aw = awardsRecap(v.awards, (id) => ({ name: v.players.find((p) => p.id === id)?.name ?? '', seat: Math.max(0, v.players.findIndex((p) => p.id === id)) }));
                    if (aw)
                        main.push(aw);
                }
                actions = [io.isHost ? button(tr('cb.online.again'), () => io.backToLobby(), { variant: 'primary', big: true, cls: 'ld-again' }) : h('p', { class: 'muted center', text: tr('cb.online.waitHost') })];
            }
            else if (v.phase === 'reveal' && v.result) {
                const r = v.result;
                main = [h('h2', { class: 'center', text: tr('liars.revealTitle') }), h('p', { class: 'center', text: tr('liars.challengeLine', { name: nm(r.challenger), bidder: nm(r.bid.by), qty: r.bid.qty, face: r.bid.face }) }),
                    ...v.players.filter((p) => p.dice).map((p) => h('div', { class: 'card' }, playerPill(p.name, seat(p.id)), h('div', { class: 'dc-dice' }, ...p.dice.map((d) => die(d))))),
                    h('p', { class: 'center', text: `${tr('liars.count')}: ${r.counted}` }), h('p', { class: 'center', text: tr(r.counted >= r.bid.qty ? 'liars.bidTrue' : 'liars.bidFalse', { loser: nm(r.loser) }) }),
                    v.starter ? h('p', { class: 'muted center', text: tr('liars.starts', { name: nm(v.starter) }) }) : h('span')];
                actions = out ? [] : [button(tr('liars.next'), () => io.send({ type: 'next' }), { variant: 'primary', big: true, cls: 'ld-next', disabled: busy })];
            }
            else {
                const legal = isHigherBid(prev, { qty, face }) && qty <= v.totalDice;
                const only = !minLegalBid(prev, v.totalDice);
                main = [h('p', { class: 'center muted', text: tr('liars.turnTitle', { name: nm(v.turn), round: v.round }) }),
                    prev ? h('p', { class: 'card center ld-bid', text: `${tr('liars.toBeat')}: ${prev.qty} × ${prev.face} (${tr('liars.by', { name: nm(prev.by) })})` }) : h('p', { class: 'muted center', text: tr('liars.noBidYet') }),
                    ...(own ? [own] : []),
                    ...(mine && !out ? [h('div', { class: 'card stack ld-picker' }, h('div', { class: 'field-row' }, h('span', { text: tr('liars.pickQty') }), stepper({ label: tr('liars.pickQty'), value: qty, min: 1, max: v.totalDice, onChange: (x) => { qty = x; draw(io); } }).el), h('div', { class: 'row', attrs: { role: 'group', 'aria-label': tr('liars.pickFace') } }, ...[1, 2, 3, 4, 5, 6].map((f) => { const c = chip(String(f), { on: f === face, onClick: () => { face = f; draw(io); } }); c.classList.add('ld-face'); c.setAttribute('aria-label', tr('liars.faceLabel', { face: f })); return c; })), only ? h('p', { class: 'muted', text: tr('liars.onlyChallenge') }) : h('span'))] : []),
                    table];
                actions = mine && !out ? [button(tr('liars.bidBtn', { qty }) + ` ${face}`, () => io.send({ type: 'bid', qty, face }), { variant: 'primary', big: true, cls: 'ld-bid-go', disabled: busy || !legal || only }),
                    ...(prev ? [button(tr('liars.challenge'), () => io.send({ type: 'challenge' }), { cls: 'ld-challenge', disabled: busy })] : [])] : [];
            }
            show(host, screen({ title: tr('game.liarsDice.title'), onBack: () => io.leave(), backKey: 'online.leave', right: iconBtn('users', tr('online.roomMenu'), () => io.openRoom(), 'ld-room'), layout: 'single', cls: 'ld-online', main, actions }));
        };
        draw(first);
        return { update: draw };
    },
};
