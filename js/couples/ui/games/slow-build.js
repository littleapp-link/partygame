import { h, show } from "../../../ui/dom.js";
import { announce, handover } from "../../../ui/kit.js";
import { button } from "../../../ui/kit/controls.js";
import { screen } from "../../../ui/shell/layout.js";
import { confirmLeave } from "../../../ui/shell/leave.js";
import { slowBuild } from "../../games/slow-build/rules.js";
import { L, strings } from "../i18n.js";
import { cpRoom } from "../kit.js";
const s = strings({
    title: ['Slow Build', '慢慢升溫'],
    purpose: ['Private check-in', '私下確認'],
    stepName: ['Step {n} of {total}', '第{n}步，共{total}步'],
    s1: ['Warm up', '暖身'],
    s2: ['Touch', '輕觸'],
    s3: ['Tease', '撩撥'],
    s4: ['Close', '貼近'],
    s5: ['Finale', '終章'],
    checkin: ['Check in', '互相確認'],
    checkinNote: ['Each of you answers in private. The slower pace wins, and nobody sees who chose it.', '兩人各自私下回答，以較慢的步調為準，沒有人會知道是誰選的。'],
    ask: ['{name}, how do you feel right now?', '{name}，你現在感覺如何？'],
    more: ['More', '再進一步'],
    moreNote: ['I am ready for the next step', '我準備好進入下一步'],
    same: ['Same', '維持這樣'],
    sameNote: ['Stay here a little longer', '在這一步再停留一會兒'],
    slower: ['Slower', '慢一點'],
    slowerNote: ['Go back one step', '退回上一步'],
    pause: ['Pause', '暫停'],
    pauseNote: ['Stop here, no questions', '在這裏停下，不用解釋'],
    hideSide: ['Hide, then sit side by side', '隱藏，然後並排坐好'],
    hidePassTo: ['Hide and pass to {name}', '隱藏並交給{name}'],
    lastMore: ['Going up a step.', '進入下一步。'],
    lastSame: ['Staying on this step a little longer.', '在這一步再停留一會兒。'],
    lastSlower: ['Going back a step, nice and easy.', '退回上一步，慢慢來。'],
    pausedTitle: ['Paused', '已暫停'],
    pausedBody: ['That is completely fine. Hold each other, have some water, and carry on only if you both want to.', '完全沒有問題。互相擁抱，喝點水，兩人都想繼續才繼續。'],
    doneTitle: ['That is the whole ladder', '整條階梯走完了'],
    doneBody: ['From here, there is no screen. Take it forward together, at your own pace.', '接下來不再需要屏幕。用你們自己的步調，一起繼續。'],
    again: ['Start again', '重新開始'],
    end: ['Finish', '結束'],
});
const STEP_KEYS = ['s1', 's2', 's3', 's4', 's5'];
const stepLabel = (n) => s(STEP_KEYS[n - 1] ?? 's1');
function wrapped(o) {
    const el = screen(o);
    const acts = el.querySelector('.actbar');
    if (acts)
        acts.style.flexWrap = 'wrap';
    return el;
}
export const ui = {
    id: 'slow-build',
    noResume: true,
    help: [
        ['Five steps from a quiet start to a close finish. Each step shows one card for you both.', '由安靜的開始到親密的結尾，一共五步。每一步都有一張兩人共用的卡。'],
        ['After each card, each of you privately picks More, Same, Slower or Pause.', '每張卡之後，兩人各自私下選「再進一步」、「維持這樣」、「慢一點」或「暫停」。'],
        ['The slower pace always wins, and nobody sees who chose it.', '一律以較慢的步調為準，沒有人會知道是誰選的。'],
        ['Your limits decide which steps appear, so the ladder can be shorter.', '你們設定的界線會決定出現哪些步驟，階梯可能會較短。'],
        ['Nothing is saved: reloading the page ends the game.', '不會儲存任何資料：重新載入頁面會結束遊戲。'],
    ],
    play(io) {
        const g = cpRoom(slowBuild, io, { ...io.limits });
        const endBtn = () => button(s('end'), () => confirmLeave(() => { g.host({ type: 'end' }); render(); }), { variant: 'ghost', cls: 'cp-end' });
        const LAST = { more: 'lastMore', same: 'lastSame', slower: 'lastSlower' };
        function pick(id) {
            const name = g.nameOf(id);
            const choice = (pace, label, note) => {
                const b = button(label, () => { g.act(id, { type: 'pick', pace }); render(); }, { big: true, cls: `cp-pace cp-pace-${pace}` });
                b.append(h('small', { class: 'muted', text: note }));
                b.disabled = true;
                setTimeout(() => { b.disabled = false; }, 350);
                return b;
            };
            show(io.stage, wrapped({
                title: s('title'), layout: 'single', cls: 'cp-slow cp-checking cp-fill',
                main: [h('h2', { class: 'center', text: s('ask', { name }) }),
                    h('div', { class: 'cp-paces stack' }, choice('more', s('more'), s('moreNote')), choice('same', s('same'), s('sameNote')), choice('slower', s('slower'), s('slowerNote')), choice('pause', s('pause'), s('pauseNote')))],
            }));
        }
        function render() {
            const v = g.view();
            if (v.phase === 'ended')
                return io.quit();
            if (v.phase === 'paused' || v.phase === 'done') {
                const paused = v.phase === 'paused';
                announce(s(paused ? 'pausedTitle' : 'doneTitle'));
                show(io.stage, wrapped({
                    title: s('title'), layout: 'single', cls: `cp-slow ${paused ? 'cp-paused' : 'cp-done'} cp-fill`,
                    main: [h('h2', { class: 'center', text: s(paused ? 'pausedTitle' : 'doneTitle') }), h('p', { class: 'card cp-card center', text: s(paused ? 'pausedBody' : 'doneBody') })],
                    actions: [button(s('again'), () => { g.host({ type: 'again' }); render(); }, { variant: 'primary', big: true, cls: 'cp-again' }), endBtn()],
                }));
                return;
            }
            const waiting = g.ids.find((p) => v.picked[p] === false);
            const anyPicked = g.ids.some((p) => v.picked[p]);
            if (anyPicked && waiting)
                return handover(io.stage, g.nameOf(waiting), () => pick(waiting), { purpose: s('purpose') });
            const dots = h('div', { class: 'cp-ladder', attrs: { role: 'img', 'aria-label': s('stepName', { n: v.index, total: v.total }) } }, ...Array.from({ length: v.total }, (_, i) => h('i', { class: i < v.index ? 'on' : '' })));
            const card = v.card;
            show(io.stage, wrapped({
                title: s('title'), layout: 'single', cls: 'cp-slow cp-step cp-fill',
                main: [h('p', { class: 'muted center', text: s('stepName', { n: v.index, total: v.total }) }), dots,
                    h('h2', { class: 'center', text: stepLabel(v.step) }),
                    ...(v.last && v.last !== 'pause' ? [h('p', { class: 'center cp-last', attrs: { role: 'status' }, text: s(LAST[v.last]) })] : []),
                    card ? h('p', { class: 'card cp-card cp-slow-card anim-flip-in', text: L([card.en, card.zhHant]) }) : h('p', { class: 'card cp-card' }),
                    h('p', { class: 'muted center', text: s('checkinNote') })],
                actions: [button(s('checkin'), () => { const first = g.ids[0]; handover(io.stage, g.nameOf(first), () => pick(first), { purpose: s('purpose') }); }, { variant: 'primary', big: true, cls: 'cp-checkin' }), endBtn()],
            }));
        }
        render();
        return { setLimits: (l) => { g.host({ type: 'setLimits', ...l }); render(); } };
    },
};
