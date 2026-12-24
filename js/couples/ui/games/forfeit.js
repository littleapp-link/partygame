import { h, show } from "../../../ui/dom.js";
import { glyph, NEW_TILES, RUN } from "./forfeit-duels.js";
import { announce, handover } from "../../../ui/kit.js";
import { button } from "../../../ui/kit/controls.js";
import { screen } from "../../../ui/shell/layout.js";
import { forfeit } from "../../games/forfeit/rules.js";
import { L, strings } from "../i18n.js";
import { cpRoom, winFlash } from "../kit.js";
import { seal } from "../glyphs.js";
const RACE_S = 8;
const s = strings({
    whoLost: ['{name} lost', '{name}輸了'],
    title: ['Forfeit Mode', '輸了要罰'],
    who: ['Played something else? Tap who lost.', '玩了別的？按輸家的名字。'],
    lead: ['Settle it with a quick duel. The loser draws a forfeit.', '用一場快速對決分勝負，輸的人抽一張懲罰卡。'],
    duelRps: ['Rock paper scissors', '剪刀石頭布'],
    duelRpsNote: ['Secret picks, one phone', '一部手機，私下出拳'],
    duelTap: ['Tap race', '狂點比賽'],
    duelTapNote: ['{s} seconds, both thumbs', '{s}秒，雙手拇指大戰'],
    rpsPurpose: ['Secret pick', '私下出拳'],
    rpsPick: ['{name}, make your pick', '{name}，請出拳'],
    rpsHint: ['Your pick stays secret until both are in.', '兩人都出拳後才會公開。'],
    rock: ['Rock', '石頭'],
    paper: ['Paper', '布'],
    scissors: ['Scissors', '剪刀'],
    rpsLine: ['{a} chose {x}, {b} chose {y}.', '{a}出{x}，{b}出{y}。'],
    tie: ['A tie. Go again.', '打和，再來一次。'],
    again: ['Go again', '再來一次'],
    wins: ['{name} wins', '{name}勝出'],
    loserLine: ['{name} draws a forfeit.', '{name}要抽一張懲罰卡。'],
    draw: ['Draw the forfeit', '抽懲罰卡'],
    back: ['Back', '返回'],
    raceLead: ['Each thumb on your own side. Tap as fast as you can for {s} seconds.', '各自把拇指放在自己的一邊，在{s}秒內盡快連續點按。'],
    raceStart: ['Start', '開始'],
    ready: ['Get ready', '準備'],
    go: ['Tap!', '快按！'],
    left: ['{n} s left', '尚餘{n}秒'],
    taps: ['Taps: {n}', '{n}下'],
    tapsLine: ['{a}: {x} taps. {b}: {y} taps.', '{a}：{x}下。{b}：{y}下。'],
    forName: ['A forfeit for {name}', '{name}的懲罰'],
    none: ['No card fits your limits.', '沒有符合你們界線的卡。'],
    done: ['Done', '完成'],
    skip: ['Skip', '跳過'],
    end: ['Finish', '結束'],
    tally: ['{a} {x} - {y} {b}', '{a} {x} - {y} {b}'],
    tallyLabel1: ['One round: the winner wins the duel', '一局定勝負：贏的人勝出'],
    tallyLabel: ['Best of 3: first to 2 wins the duel', '三戰兩勝：先贏兩局的人勝出'],
    tallyLabel3: ['Best of 5: first to 3 wins the duel', '五局三勝：先贏三局的人勝出'],
    fmtTitle: ['How long is a duel?', '一場對決打幾局？'],
    fmt1: ['1 win: one round decides', '1勝：一局定勝負'],
    fmt2: ['2 wins out of 3 rounds', '三局兩勝'],
    fmt3: ['3 wins out of 5 rounds', '五局三勝'],
    modeTitle: ['Which mini game?', '玩哪個小遊戲？'],
    modePick: ['I choose one, every round the same', '自選一個，每局玩同一個'],
    modeRandom: ['Random: a different mini game each round', '隨機：每局玩不同的小遊戲'],
    duelRandom: ['Random mini game', '隨機小遊戲'],
    duelRandomNote: ['A different one each round', '每一局都不同'],
    roundWins: ['{name} takes the round', '{name}贏了這一局'],
    next: ['Next round', '下一局'],
    seriesWins: ['{name} wins the duel', '{name}贏了這場對決'],
    recent: ['Last forfeits done', '最近完成的懲罰'],
    cardHint: ['Only if you both want to. Skip is always free.', '雙方都願意才做，隨時可以跳過。'],
    doneChip: ['Forfeits done tonight: {n}', '今晚已完成的懲罰：{n}'],
    lastForfeit: ['Last forfeit', '上一張懲罰卡'],
    verdictHint: ['Whatever the card says, it is only if you both want to. Skip is always free.', '不論卡上寫什麼，雙方都願意才做，隨時可以跳過。'],
});
const gap = (x) => x.replace(/([A-Za-z0-9])([\u3400-\u9fff])/g, '$1\u2009$2').replace(/([\u3400-\u9fff])([A-Za-z0-9])/g, '$1\u2009$2');
const DUELS = ['rps', 'race', 'near', 'react', 'coin', 'memory'];
const MOVES = ['rock', 'paper', 'scissors'];
const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
const HANDS = {
    rock: '<path d="M13 24c0-3 2-5 5-5h13c4 0 6 2 6 6v6c0 7-5 12-12 12h-1c-7 0-11-5-11-11z"/><path d="M19 19v7M25 19v7M31 19v7"/>',
    paper: '<path d="M14 26V13M20 24V8M26 24V8M32 24V13" stroke-width="5"/><path d="M12 24h22v8c0 7-5 11-11 11s-11-4-11-11z"/><path d="M12 28l-5-7"/>',
    scissors: '<path d="M17 6l15 24M31 6L16 30"/><circle cx="14" cy="38" r="5.5"/><circle cx="34" cy="38" r="5.5"/>',
};
function hand(m) {
    const span = h('span', { class: 'cp-hand-glyph', attrs: { 'aria-hidden': 'true' } });
    span.innerHTML = `<svg viewBox="0 0 48 48" width="56" height="56" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" focusable="false">${HANDS[m]}</svg>`;
    return span;
}
export const ui = {
    id: 'forfeit',
    help: [
        ['Pick a quick mini game: rock paper scissors, a tap race, closest number, a reaction test, a coin call or memory flash. The loser draws a forfeit card.', '選一個快速小遊戲：剪刀石頭布、狂點比賽、猜近數字、反應測試、擲硬幣或記憶閃閃。輸的人抽一張懲罰卡。'],
        ['Before you start, choose how many wins decide a duel (1, 2 of 3 or 3 of 5) and whether the mini game is random each round. A tie scores nothing.', '開始前可選擇幾勝定勝負（1勝、三局兩勝或五局三勝），以及每局是否隨機轉換小遊戲。打和不計分。'],
        ['Played something else? Tap the name of whoever lost.', '玩了別的遊戲？按輸家的名字就可以。'],
        ['Do the card together only if you both want to. Skip is always free.', '雙方都願意才一起完成卡上內容，隨時可以跳過，毫無代價。'],
    ],
    settings() {
        let wins = 2;
        let mode = 'pick';
        const group = (title, name, items, now, set) => h('fieldset', {}, h('legend', { text: title }), ...items.map(([v, label]) => h('label', { class: 'cp-check' }, h('input', { checked: v === now, attrs: { type: 'radio', name, value: v }, on: { change: () => set(v) } }), h('span', { text: label }))));
        const el = h('div', { class: 'stack' }, group(s('fmtTitle'), 'cp-fmt', [['1', s('fmt1')], ['2', s('fmt2')], ['3', s('fmt3')]], String(wins), (v) => { wins = Number(v); }), group(s('modeTitle'), 'cp-mode', [['pick', s('modePick')], ['random', s('modeRandom')]], mode, (v) => { mode = v === 'random' ? 'random' : 'pick'; }));
        return { el, get: () => ({ wins, mode }) };
    },
    play(io) {
        const g = cpRoom(forfeit, io, io.limits);
        const winAt = [1, 2, 3].includes(Number(io.settings['wins'])) ? Number(io.settings['wins']) : 2;
        const random = io.settings['mode'] === 'random';
        let played = 0;
        let lastDuel = null;
        const [a, b] = g.ids;
        const end = () => button(s('end'), () => act({ type: 'end' }), { variant: 'ghost', cls: 'cp-end' });
        const act = (x) => {
            if (x.type === 'done') {
                doneN += 1;
                const c = g.view().card;
                if (c)
                    recent.unshift(L([c.en, c.zhHant]));
                recent.length = Math.min(recent.length, 3);
            }
            g.act(a, x);
            render();
            if (x.type === 'done')
                winFlash(io.stage);
        };
        const lose = (id) => { score[a] = 0; score[b] = 0; act({ type: 'lost', loser: id }); };
        const score = { [a]: 0, [b]: 0 };
        const fmtLabel = () => s(winAt === 1 ? 'tallyLabel1' : winAt === 3 ? 'tallyLabel3' : 'tallyLabel');
        const tallyEl = () => {
            const pip = (id) => h('span', { class: 'cp-pips', attrs: { 'aria-hidden': 'true' } }, ...Array.from({ length: winAt }, (_, k) => h('i', { class: (score[id] ?? 0) > k ? 'on' : '' })));
            return h('div', { class: 'cp-tally', attrs: { role: 'status', 'aria-label': `${fmtLabel()}. ${s('tally', { a: g.nameOf(a), x: score[a] ?? 0, y: score[b] ?? 0, b: g.nameOf(b) })}` } }, h('span', { class: 'cp-tally-side' }, h('span', { class: 'cp-tally-name', text: g.nameOf(a) }), pip(a)), h('strong', { class: 'cp-tally-score', text: `${score[a] ?? 0} - ${score[b] ?? 0}` }), h('span', { class: 'cp-tally-side' }, h('span', { class: 'cp-tally-name', text: g.nameOf(b) }), pip(b)));
        };
        let doneN = 0;
        const recent = [];
        const recentEl = () => recent.length ? h('section', { class: 'stack cp-ff-recent' }, h('h3', { text: s('recent') }), h('ul', { class: 'list' }, ...recent.map((x) => h('li', { class: 'cp-ff-recent-row' }, h('span', { class: 'cp-mark', text: '\u2713', attrs: { 'aria-hidden': 'true' } }), h('span', { text: x }))))) : null;
        const chipEl = () => doneN ? h('p', { class: 'center cp-chip cp-done-chip', attrs: { role: 'status' }, text: s('doneChip', { n: doneN }) }) : null;
        const lastEl = () => recent.length
            ? h('section', { class: 'stack cp-ff-last' }, h('h3', { class: 'muted', text: s('lastForfeit') }), h('p', { class: 'card cp-card cp-ff-last-card', text: recent[0] }))
            : h('p', { class: 'center muted cp-ff-verdict-hint', text: s('verdictHint') });
        const burst = () => {
            const d = h('div', { class: 'cp-ff-burst', attrs: { 'aria-hidden': 'true' } });
            const rays = Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return `<path d="M${(60 + Math.cos(a) * 34).toFixed(1)} ${(60 + Math.sin(a) * 34).toFixed(1)}L${(60 + Math.cos(a) * 54).toFixed(1)} ${(60 + Math.sin(a) * 54).toFixed(1)}"/>`; }).join('');
            d.innerHTML = `<svg viewBox="0 0 120 120" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle class="r1" cx="60" cy="60" r="28"/><circle class="r2" cx="60" cy="60" r="40"/>${rays}</svg>`;
            return d;
        };
        const face = (hs) => h('div', { class: 'cp-face-off', attrs: { 'aria-hidden': 'true' } }, h('span', { class: 'cp-fo-a' }, hand(hs[0])), h('span', { class: 'cp-fo-b' }, hand(hs[1])));
        const stage = (hs, big = false) => hs || big ? h('div', { class: `cp-ff-stage${big ? ' cp-ff-stage-won' : ''}` }, big ? burst() : null, hs ? face(hs) : seal(96)) : null;
        const verdict = (winner, line, again, hands) => {
            if (winner)
                score[winner] = (score[winner] ?? 0) + 1;
            played += 1;
            const won = winner !== null && (score[winner] ?? 0) >= winAt;
            const loser = winner === a ? b : a;
            announce(winner ? gap(won ? s('seriesWins', { name: g.nameOf(winner) }) : s('roundWins', { name: g.nameOf(winner) })) : s('tie'));
            const draw = button(s('draw'), () => lose(loser), { variant: 'primary', big: true, cls: 'cp-draw' });
            const nextRound = button(s('next'), again, { variant: 'primary', big: true, cls: 'cp-next' });
            show(io.stage, screen({
                title: s('title'), layout: 'single', cls: `cp-forfeit cp-verdict${won ? ' cp-series-won' : ''}`,
                main: winner
                    ? [tallyEl(), stage(hands, won), h('h2', { class: 'center cp-winner', text: gap(won ? s('seriesWins', { name: g.nameOf(winner) }) : s('roundWins', { name: g.nameOf(winner) })) }),
                        h('p', { class: 'center muted', text: line }),
                        ...(won ? [h('div', { class: 'cp-ff-back-tile' }, ...(hands ? [seal(72)] : []), h('p', { class: 'cp-ff-back-line', text: gap(s('loserLine', { name: g.nameOf(loser) })) }))] : []), chipEl(), lastEl()]
                    : [tallyEl(), stage(hands), h('h2', { class: 'center cp-tie', text: s('tie') }), h('p', { class: 'center muted', text: line }), chipEl(), lastEl()],
                actions: winner
                    ? [won ? draw : nextRound, button(s('back'), () => { score[a] = 0; score[b] = 0; render(); }, { variant: 'ghost', cls: 'cp-back' })]
                    : [button(s('again'), again, { variant: 'primary', big: true, cls: 'cp-again' }), button(s('back'), () => { score[a] = 0; score[b] = 0; render(); }, { variant: 'ghost', cls: 'cp-back' })],
            }));
        };
        const env = (k) => ({ stage: io.stage, a, b, nameOf: g.nameOf, verdict, again: () => replay(k), tally: tallyEl, end, round: played,
            back: () => { score[a] = 0; score[b] = 0; render(); } });
        const start = (k) => {
            lastDuel = k;
            if (k === 'rps')
                rps();
            else if (k === 'race')
                race();
            else
                RUN[k](env(k));
        };
        const randomDuel = () => start((DUELS.filter((d) => d !== lastDuel)[Math.floor(Math.random() * (DUELS.length - 1))]));
        function replay(k) { if (random)
            randomDuel();
        else
            start(k); }
        const begin = (k) => { score[a] = 0; score[b] = 0; if (k === 'random')
            randomDuel();
        else
            start(k); };
        const rps = () => {
            const picks = {};
            const turn = (id) => handover(io.stage, g.nameOf(id), () => {
                show(io.stage, screen({
                    title: s('title'), layout: 'single', cls: 'cp-forfeit cp-fill cp-rps',
                    main: [h('h2', { class: 'center', text: gap(s('rpsPick', { name: g.nameOf(id) })) }), h('p', { class: 'muted cp-rps-hint', text: s('rpsHint') }),
                        h('div', { class: 'cp-moves' }, ...MOVES.map((m) => {
                            const b = button(s(m), () => pick(id, m), { big: true, cls: `cp-move cp-${m}` });
                            b.prepend(hand(m));
                            return b;
                        }))],
                    actions: [end()],
                }));
            }, { purpose: s('rpsPurpose') });
            const pick = (id, m) => {
                picks[id] = m;
                const pa = picks[a], pb = picks[b];
                if (!pa || !pb)
                    return turn(b);
                const line = gap(s('rpsLine', { a: g.nameOf(a), x: s(pa), b: g.nameOf(b), y: s(pb) }));
                verdict(pa === pb ? null : BEATS[pa] === pb ? a : b, line, () => replay('rps'), [pa, pb]);
            };
            turn(a);
        };
        const race = () => {
            const n = { [a]: 0, [b]: 0 };
            const status = h('p', { class: 'center cp-race-status', attrs: { role: 'status' }, text: s('raceLead', { s: RACE_S }) });
            const pad = (id) => {
                const p = button('', () => undefined, { big: true, cls: 'cp-tap' });
                p.disabled = true;
                p.classList.add(id === a ? 'cp-tap-a' : 'cp-tap-b');
                const fill = h('i', { class: 'cp-fill' });
                p.replaceChildren(h('span', { class: 'cp-tap-name', text: g.nameOf(id) }), h('strong', { class: 'cp-count', text: s('taps', { n: 0 }) }), h('span', { class: 'cp-bar-track', attrs: { 'aria-hidden': 'true' } }, fill));
                const hit = () => {
                    if (!running)
                        return;
                    n[id] = (n[id] ?? 0) + 1;
                    p.querySelector('.cp-count').textContent = s('taps', { n: n[id] ?? 0 });
                    p.classList.remove('hit');
                    void p.offsetWidth;
                    p.classList.add('hit');
                    const top = Math.max(24, n[a] ?? 0, n[b] ?? 0);
                    for (const q of pads)
                        q.querySelector('.cp-fill').style.width = `${Math.round(100 * (n[q.dataset['id']] ?? 0) / top)}%`;
                };
                p.dataset['id'] = id;
                p.addEventListener('pointerdown', (e) => { e.preventDefault(); hit(); });
                p.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                    e.preventDefault();
                    hit();
                } });
                return p;
            };
            let running = false;
            const pads = [pad(a), pad(b)];
            const clockFill = h('i', { class: 'cp-clock-fill' });
            const clockBar = h('div', { class: 'cp-clock', attrs: { 'aria-hidden': 'true' } }, clockFill);
            const start = button(s('raceStart'), () => go(), { variant: 'primary', big: true, cls: 'cp-race-go' });
            const root = screen({
                title: s('title'), layout: 'single', cls: 'cp-forfeit cp-race',
                main: [tallyEl(), status, clockBar, h('div', { class: 'cp-pads' }, ...pads)],
                actions: [start, button(s('back'), render, { variant: 'ghost', cls: 'cp-back' })],
            });
            const live = () => root.isConnected;
            function go() {
                start.style.display = 'none';
                let c = 3;
                status.textContent = s('ready');
                const tick = setInterval(() => {
                    if (!live())
                        return clearInterval(tick);
                    c -= 1;
                    if (c > 0)
                        return;
                    clearInterval(tick);
                    running = true;
                    for (const p of pads)
                        p.disabled = false;
                    let left = RACE_S;
                    status.textContent = s('go');
                    clockFill.style.transitionDuration = `${RACE_S}s`;
                    clockFill.style.width = '0%';
                    const clock = setInterval(() => {
                        if (!live())
                            return clearInterval(clock);
                        left -= 1;
                        if (left > 0) {
                            status.textContent = s('left', { n: left });
                            return;
                        }
                        clearInterval(clock);
                        running = false;
                        const x = n[a] ?? 0, y = n[b] ?? 0;
                        verdict(x === y ? null : x > y ? a : b, gap(s('tapsLine', { a: g.nameOf(a), x, b: g.nameOf(b), y })), () => replay('race'));
                    }, 1000);
                }, 700);
            }
            show(io.stage, root);
        };
        function render() {
            const v = g.view();
            if (v.phase === 'ended')
                return io.quit();
            const card = v.phase === 'card';
            if (card)
                announce(`${gap(s('forName', { name: g.nameOf(v.loser ?? '') }))}. ${v.card ? L([v.card.en, v.card.zhHant]) : s('none')}`);
            show(io.stage, screen({
                title: s('title'), layout: 'single', cls: card ? 'cp-forfeit cp-ff-cardscreen' : 'cp-forfeit',
                main: card
                    ? [h('h2', { text: gap(s('forName', { name: g.nameOf(v.loser ?? '') })) }),
                        h('div', { class: 'cp-flipcard' }, h('div', { class: 'cp-flip-in' }, h('div', { class: 'cp-flip-back', attrs: { 'aria-hidden': 'true' } }, seal(72)), h('p', { class: 'card cp-card cp-ff-flip cp-flip-front', text: v.card ? L([v.card.en, v.card.zhHant]) : s('none') }))),
                        chipEl(), h('p', { class: 'muted center cp-ff-cardhint', text: s('cardHint') })]
                    : [chipEl(), h('p', { class: 'center muted', text: fmtLabel() }),
                        h('div', { class: 'cp-duels' }, ...(random
                            ? [h('button', { class: 'card cp-duel cp-duel-random', on: { click: () => begin('random') }, attrs: { type: 'button' } }, glyph('<path d="M8 14h8c10 0 10 20 20 20h4M8 34h8c4 0 6-3 8-6M30 18c2-2 4-4 6-4h4M36 8l5 6-5 6M36 28l5 6-5 6"/>'), h('strong', { text: s('duelRandom') }), h('span', { class: 'muted', text: s('duelRandomNote') }))]
                            : [h('button', { class: 'card cp-duel cp-duel-rps', on: { click: () => begin('rps') }, attrs: { type: 'button' } }, hand('paper'), h('strong', { text: s('duelRps') }), h('span', { class: 'muted', text: s('duelRpsNote') })),
                                h('button', { class: 'card cp-duel cp-duel-tap', on: { click: () => begin('race') }, attrs: { type: 'button' } }, glyph('<circle cx="24" cy="24" r="6"/><circle cx="24" cy="24" r="13"/><circle cx="24" cy="24" r="20"/>'), h('strong', { text: s('duelTap') }), h('span', { class: 'muted', text: s('duelTapNote', { s: RACE_S }) })),
                                ...NEW_TILES.map((t) => h('button', { class: `card cp-duel cp-duel-${t.id}`, on: { click: () => begin(t.id) }, attrs: { type: 'button' } }, glyph(t.icon), h('strong', { text: t.title() }), h('span', { class: 'muted', text: t.note() })))])),
                        h('p', { class: 'muted center', text: s('who') }),
                        recentEl()],
                actions: card
                    ? [button(s('done'), () => act({ type: 'done' }), { variant: 'primary', big: true, cls: 'cp-done' }),
                        button(s('skip'), () => act({ type: 'skip' }), { big: true, cls: 'cp-skip' }), end()]
                    : [h('p', { class: 'muted cp-lost-hint', text: s('lead') }), h('div', { class: 'cp-lost-row' }, ...g.ids.map((id) => button(s('whoLost', { name: g.nameOf(id) }), () => lose(id), { big: true, cls: 'cp-lost' }))), end()],
            }));
        }
        render();
        return { setLimits: (l) => { g.host({ type: 'setLimits', ...l }); render(); } };
    },
};
