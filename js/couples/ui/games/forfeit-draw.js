import { h, show } from "../../../ui/dom.js";
import { announce } from "../../../ui/kit.js";
import { button } from "../../../ui/kit/controls.js";
import { screen } from "../../../ui/shell/layout.js";
import { forfeitDraw } from "../../games/forfeit-draw/rules.js";
import { L, strings } from "../i18n.js";
import { cpRoom, winFlash } from "../kit.js";
import { seal } from "../glyphs.js";
const s = strings({
    title: ['Draw a Forfeit', '懲罰抽卡'],
    lead: ['Played something else? Tap who lost and draw a forfeit card.', '玩了別的遊戲？按輸家的名字，抽一張懲罰卡。'],
    whoLost: ['{name} lost', '{name}輸了'],
    forName: ['A forfeit for {name}', '{name}的懲罰'],
    none: ['No card fits your limits.', '沒有符合你們界線的卡。'],
    done: ['Done', '完成'],
    skip: ['Skip', '跳過'],
    end: ['Finish', '結束'],
    cardHint: ['Only if you both want to. Skip is always free.', '雙方都願意才做，隨時可以跳過。'],
    doneChip: ['Forfeits done tonight: {n}', '今晚已完成的懲罰：{n}'],
});
const gap = (x) => x.replace(/([A-Za-z0-9])([\u3400-\u9fff])/g, '$1\u2009$2').replace(/([\u3400-\u9fff])([A-Za-z0-9])/g, '$1\u2009$2');
export const ui = {
    id: 'forfeit-draw',
    help: [
        ['Tap the name of whoever lost, and draw a forfeit card.', '按輸家的名字，抽一張懲罰卡。'],
        ['Do the card together only if you both want to. Skip is always free.', '雙方都願意才一起完成卡上內容，隨時可以跳過，毫無代價。'],
    ],
    play(io) {
        const g = cpRoom(forfeitDraw, io, io.limits);
        const [a] = g.ids;
        let doneN = 0;
        const act = (x) => {
            if (x.type === 'done')
                doneN += 1;
            g.act(a, x);
            render();
            if (x.type === 'done')
                winFlash(io.stage);
        };
        const chip = () => (doneN ? h('p', { class: 'center cp-chip cp-done-chip', attrs: { role: 'status' }, text: s('doneChip', { n: doneN }) }) : null);
        const end = () => button(s('end'), () => act({ type: 'end' }), { variant: 'ghost', cls: 'cp-end' });
        function render() {
            const v = g.view();
            if (v.phase === 'ended')
                return io.quit();
            const card = v.phase === 'card';
            const text = v.card ? L([v.card.en, v.card.zhHant]) : s('none');
            if (card)
                announce(`${gap(s('forName', { name: g.nameOf(v.drawer ?? '') }))}. ${text}`);
            show(io.stage, screen({
                title: s('title'), layout: 'single', cls: card ? 'cp-forfeit cp-ff-cardscreen' : 'cp-forfeit',
                main: card
                    ? [h('h2', { text: gap(s('forName', { name: g.nameOf(v.drawer ?? '') })) }),
                        h('div', { class: 'cp-flipcard' }, h('div', { class: 'cp-flip-in' }, h('div', { class: 'cp-flip-back', attrs: { 'aria-hidden': 'true' } }, seal(72)), h('p', { class: 'card cp-card cp-ff-flip cp-flip-front', text }))),
                        chip(), h('p', { class: 'muted center cp-ff-cardhint', text: s('cardHint') })]
                    : [chip(), h('div', { class: 'cp-deck', attrs: { 'aria-hidden': 'true' } }, h('i', {}), h('i', {}), h('i', {})), h('p', { class: 'center', text: s('lead') })],
                actions: card
                    ? [button(s('done'), () => act({ type: 'done' }), { variant: 'primary', big: true, cls: 'cp-done' }),
                        button(s('skip'), () => act({ type: 'skip' }), { big: true, cls: 'cp-skip' }), end()]
                    : [...g.ids.map((id) => button(s('whoLost', { name: g.nameOf(id) }), () => act({ type: 'draw', who: id }), { big: true, cls: 'cp-lost' })), end()],
            }));
        }
        render();
        return { setLimits: (l) => { g.host({ type: 'setLimits', ...l }); render(); } };
    },
};
