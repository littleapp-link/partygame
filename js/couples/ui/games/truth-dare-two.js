import { h, show } from "../../../ui/dom.js";
import { button } from "../../../ui/kit/controls.js";
import { screen } from "../../../ui/shell/layout.js";
import { confirmLeave } from "../../../ui/shell/leave.js";
import { truthDareTwo } from "../../games/truth-dare-two/rules.js";
import { L, strings } from "../i18n.js";
import { cpRoom } from "../kit.js";
const s = strings({
    title: ['Truth or Dare for Two', '二人真心話大冒險'],
    choose: ['{name}, choose', '{name}，請選擇'],
    forName: ["{name}'s card", '{name}的卡'],
    never: ['Read it aloud. Each of you answers out loud or raises a finger, if you wish.', '把卡朗讀出來。如願意，兩人可開口回答或舉起一隻手指。'],
    done: ['Done', '完成'],
    skip: ['Skip', '跳過'],
    another: ['Another card', '換一張'],
    end: ['Finish', '結束'],
});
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
        const render = () => {
            const v = g.view();
            if (v.phase === 'ended')
                return io.quit();
            const name = g.nameOf(v.turn);
            const act = (a) => { g.act(v.turn, a); render(); };
            const kind = v.phase === 'card' ? v.kind : null;
            show(io.stage, wrapped(screen({
                title: s('title'), layout: 'single', cls: `cp-td ${kind ? 'cp-showing' : 'cp-choose'}`,
                main: kind && v.card
                    ? [h('p', { class: 'muted center', text: s('forName', { name }) }),
                        h('h2', { class: 'center cp-kind-name', text: L(KIND[kind]) }),
                        h('p', { class: 'card cp-card', text: L([v.card.en, v.card.zhHant]) }),
                        ...(kind === 'never' ? [h('p', { class: 'muted center', text: s('never') })] : [])]
                    : [h('h2', { class: 'center', text: s('choose', { name }) })],
                actions: kind
                    ? [button(s('done'), () => act({ type: 'done' }), { variant: 'primary', big: true, cls: 'cp-done' }),
                        button(s('skip'), () => act({ type: 'skip' }), { big: true, cls: 'cp-skip' }),
                        button(s('another'), () => act({ type: 'another' }), { variant: 'ghost', cls: 'cp-another' })]
                    : [...v.kinds.map((k) => button(L(KIND[k]), () => act({ type: 'pick', kind: k }), { variant: 'primary', big: true, cls: `cp-pick cp-pick-${k}` })),
                        button(s('end'), () => confirmLeave(() => { g.host({ type: 'end' }); render(); }), { variant: 'ghost', cls: 'cp-end' })],
            })));
        };
        render();
        return { setLimits: (l) => { g.host({ type: 'setLimits', ...l }); render(); } };
    },
};
