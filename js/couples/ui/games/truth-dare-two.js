import { h, show } from "../../../ui/dom.js";
import { button } from "../../../ui/kit/controls.js";
import { screen } from "../../../ui/shell/layout.js";
import { CARDS } from "../../content/truth-dare-two.js";
import { truthDareTwo } from "../../games/truth-dare-two/rules.js";
import { prefs } from "../../../ui/prefs.js";
import { L, strings } from "../i18n.js";
import { faceGlyph } from "../glyphs.js";
import { announce } from "../../../ui/kit.js";
import { cpRoom, winFlash } from "../kit.js";
const s = strings({
    title: ['Truth or Dare for Two', '二人真心話大冒險'],
    choose: ['{name}, choose', '{name}，請選擇'],
    chooseHint: ['Pick the kind of card for this turn. Skip is always free.', '選這一回合的卡類。隨時可以跳過。'],
    askTruth: ['{asker} asks, {name} answers', '由{asker}發問，{name}回答'],
    askDare: ['A dare for {name}. {asker} watches.', '這是給{name}的大冒險，由{asker}觀看。'],
    askNever: ['Both of you answer', '兩人都回答'],
    round: ['Card {n}', '第{n}張'],
    never: ['Read it aloud. Each of you answers out loud or raises a finger, if you wish.', '把卡朗讀出來。如願意，兩人可開口回答或舉起一隻手指。'],
    done: ['Done', '完成'],
    doneMoment: ['That one is done. Lovely.', '完成了，真好。'],
    skip: ['Skip', '跳過'],
    another: ['Another card', '換一張'],
    end: ['Finish', '結束'],
    keep: ['Keep this card', '收藏這張卡'],
    kept: ['Kept. Tap to undo', '已收藏，按一下取消'],
    subTruth: ['A question to answer', '一個要回答的問題'],
    subDare: ['Something to do together', '一件一起做的事'],
    subNever: ['Both of you answer', '兩人都回答'],
    recap: ['Tonight so far', '今晚至今'],
    didN: ['Cards done', '已完成的卡'],
    skippedN: ['Cards skipped', '已跳過的卡'],
    favs: ['Kept cards', '收藏的卡'],
    keptN: ['Kept so far: {n}', '已收藏：{n}'],
    moreKept: ['and {n} more', '還有{n}張'],
    again: ['One more round', '再玩一次'],
    back: ['Back to couples games', '返回情侶遊戲'],
});
const SUB = { truth: 'subTruth', dare: 'subDare', never: 'subNever' };
const KIND = { truth: ['Truth', '真心話'], dare: ['Dare', '大冒險'], never: ['Never have I ever', '我從未'] };
function wrapped(el) {
    const acts = el.querySelector('.actbar');
    if (acts)
        acts.style.flexWrap = 'wrap';
    return el;
}
export const ui = {
    id: 'truth-dare-two',
    help: [
        ['Take turns choosing Truth, Dare or Never have I ever.', '兩人輪流選擇真心話、大冒險或「我從未」。'],
        ['Done or Skip passes the turn. Another card swaps it for free.', '按「完成」或「跳過」後輪到對方。「換一張」沒有任何代價。'],
    ],
    play(io) {
        const g = cpRoom(truthDareTwo, io, io.limits);
        let drawn = 1;
        let cap = io.limits.heatCap;
        const heatOf = (id) => CARDS.find((c) => c.id === id)?.heat ?? 1;
        const lean = (turn) => {
            for (let i = 0; i < 5 && cap >= 2; i++) {
                const v = g.view();
                if (v.phase !== 'card' || !v.card || heatOf(v.card.id) >= cap || Math.random() > 0.7)
                    return;
                g.act(turn, { type: 'another' });
            }
        };
        const log = [];
        const kept = [];
        const heart = (on, toggle) => {
            const b = h('button', { class: 'cp-keep', attrs: { type: 'button', 'aria-pressed': String(on), 'aria-label': on ? s('kept') : s('keep'), title: on ? s('kept') : s('keep') }, on: { click: toggle } });
            b.innerHTML = `<svg viewBox="0 0 24 24" width="28" height="28" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 20s-8-4.500-8-10.500A4.500 4.500 0 0112 7a4.500 4.500 0 018 2.500C20 15.500 12 20 12 20z"/></svg>`;
            return b;
        };
        const marker = (turn) => h('div', { class: 'cp-turnmark', attrs: { role: 'group' } }, ...g.ids.map((id) => h('span', { class: `cp-who${id === turn ? ' cp-lit' : ''}`, attrs: id === turn ? { 'aria-current': 'true' } : {} }, h('b', { class: 'cp-ini', text: [...g.nameOf(id)][0]?.toUpperCase() ?? '', attrs: { 'aria-hidden': 'true' } }), h('span', { class: 'cp-nm', text: g.nameOf(id) }))));
        const render = () => {
            const v = g.view();
            if (v.phase === 'ended') {
                io.save(null);
                if (!log.length)
                    return io.quit();
                const doneN = log.filter((e) => e.done).length;
                show(io.stage, wrapped(screen({
                    title: s('title'), layout: 'single', cls: 'cp-td-over cp-over',
                    main: [h('div', { class: 'cp-heartring' }, faceGlyph('action', 'heart')), h('h2', { class: 'center', text: s('recap') }),
                        h('div', { class: 'cp-score-row' }, h('div', { class: 'cp-score-box cp-best' }, h('strong', { text: String(doneN) }), h('span', { class: 'muted', text: s('didN') })), h('div', { class: 'cp-score-box' }, h('strong', { text: String(log.length - doneN) }), h('span', { class: 'muted', text: s('skippedN') }))),
                        kept.length ? h('section', { class: 'stack cp-recap cp-kept-chips' }, h('h3', { text: s('favs') }), h('ul', { class: 'cp-chiplist' }, ...kept.slice(0, 3).map((k) => h('li', { class: `cp-keptchip cp-kc-${k.kind}` }, h('span', { class: 'cp-mark', text: '\u2665', attrs: { 'aria-hidden': 'true' } }), h('span', { class: 'cp-kc-body' }, h('small', { class: 'cp-kc-kind', text: L(KIND[k.kind]) }), h('span', { text: k.text }))))), kept.length > 3 ? h('p', { class: 'muted center cp-kc-more', text: s('moreKept', { n: kept.length - 3 }) }) : null) : null],
                    actions: [button(s('again'), io.again, { variant: 'primary', big: true, cls: 'cp-again' }), button(s('back'), io.quit, { big: true, cls: 'cp-quit' })],
                })));
                return;
            }
            const name = g.nameOf(v.turn);
            const asker = g.nameOf(g.ids.find((id) => id !== v.turn) ?? v.turn);
            const act = (a) => {
                if (a.type === 'done' || a.type === 'skip') {
                    drawn += 1;
                    if (v.kind)
                        log.push({ kind: v.kind, done: a.type === 'done' });
                }
                g.act(v.turn, a);
                if (a.type === 'pick' || a.type === 'another')
                    lean(v.turn);
                render();
                if (a.type === 'done') {
                    winFlash(io.stage);
                    announce(s('doneMoment'));
                }
            };
            const kind = v.phase === 'card' ? v.kind : null;
            const cardText = v.card ? L([v.card.en, v.card.zhHant]) : '';
            const isKept = kept.some((k) => k.text === cardText);
            const finish = button(s('end'), () => { g.host({ type: 'end' }); render(); }, { variant: 'ghost', cls: 'cp-end' });
            const screenEl = wrapped(screen({
                title: s('title'), layout: 'single', cls: `cp-td ${kind ? `cp-showing cp-k-${kind}` : 'cp-choose'}`,
                main: kind && v.card
                    ? [marker(v.turn), h('div', { class: 'cp-td-head' }, h('span', { class: `cp-chip cp-chip-${kind} cp-kind-name`, text: L(KIND[kind]) }), h('span', { class: 'muted cp-round', text: s('round', { n: drawn }) })),
                        h('p', { class: 'center cp-roles', text: s(kind === 'truth' ? 'askTruth' : kind === 'dare' ? 'askDare' : 'askNever', { asker, name }) }),
                        h('p', { class: `card cp-card cp-td-card${[...cardText].length <= (prefs.lang === 'en' ? 70 : 32) ? ' cp-short' : ''}`, text: cardText }),
                        ...(kind === 'never' ? [h('p', { class: 'muted center', text: s('never') })] : []),
                        h('div', { class: 'cp-heartrow' }, heart(isKept, () => {
                            const i = kept.findIndex((k) => k.text === cardText);
                            if (i >= 0)
                                kept.splice(i, 1);
                            else
                                kept.push({ kind, text: cardText });
                            render();
                        })),
                        h('div', { class: 'cp-mini' }, button(s('another'), () => act({ type: 'another' }), { cls: 'cp-another' }))]
                    : [marker(v.turn), h('p', { class: 'muted center cp-round', text: s('round', { n: drawn }) }), h('h2', { class: 'center', text: s('choose', { name }) }), h('p', { class: 'muted center', text: s('chooseHint') }),
                        h('div', { class: 'cp-kinds' }, ...v.kinds.map((k) => {
                            const b = button(L(KIND[k]), () => act({ type: 'pick', kind: k }), { big: true, cls: `cp-pick cp-pick-${k}` });
                            b.append(h('small', { text: s(SUB[k]) }));
                            return b;
                        })),
                        kept.length ? h('section', { class: 'stack cp-ghost-log', attrs: { 'aria-label': s('favs') } }, h('h3', { class: 'muted', text: s('keptN', { n: kept.length }) }), h('ul', { class: 'list' }, ...kept.slice(-2).reverse().map((k) => h('li', { class: 'cp-ghost-row' }, h('span', { class: 'cp-mark', text: '\u2665', attrs: { 'aria-hidden': 'true' } }), h('span', { text: k.text }))))) : null,
                        h('div', { class: 'cp-mini' }, finish)],
                actions: kind
                    ? [button(s('done'), () => act({ type: 'done' }), { variant: 'primary', big: true, cls: 'cp-done' }),
                        button(s('skip'), () => act({ type: 'skip' }), { big: true, cls: 'cp-skip' })]
                    : [],
            }));
            show(io.stage, screenEl);
        };
        render();
        return { setLimits: (l) => { cap = l.heatCap; g.host({ type: 'setLimits', ...l }); render(); } };
    },
};
