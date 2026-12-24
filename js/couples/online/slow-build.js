import { h } from "../../ui/dom.js";
import { button } from "../../ui/kit/controls.js";
import { L, strings } from "../ui/i18n.js";
import { limitsForm } from "./limits-form.js";
import { shownName } from "./animal-ui.js";
import { coupleGame, endedFrame, guarded } from "./kit.js";
const s = strings({
    title: ['Slow Build', '慢慢升溫'],
    step: ['Step {n} of {total}', '第 {n} / {total} 步'],
    how: ['How does this feel for you? Only the slower pace shows.', '你覺得怎樣？只會顯示較慢的步調。'],
    more: ['Ready for more', '想再進一步'], same: ['Stay here', '留在這一步'], slower: ['Slower', '慢一點'], pause: ['Pause', '暫停'],
    waiting: ['Waiting for {name}', '等待{name}'],
    sent: ['Your pick is in.', '你已選好。'],
    last: ['Result: {r}', '結果：{r}'],
    paused: ['Paused. Take a breath. Nothing is wrong.', '已暫停。深呼吸，一切都好。'],
    done: ['That was the last step. Well done.', '最後一步完成了，做得好。'],
    again: ['Start again', '重新開始'],
});
const rules = await guarded(async () => (await import("../games/slow-build/rules.js")).slowBuild);
const PACES = ['more', 'same', 'slower', 'pause'];
export const online = coupleGame({
    id: 'cp-slow-build', plugin: rules, defaults: { heatCap: 1, offLimits: [] }, settings: () => limitsForm(), noCool: true,
    actions: ['pick', 'again'],
    render(io, busy) {
        const v = io.view;
        if (v.phase === 'ended')
            return endedFrame(s('title'), io);
        const other = v.players.find((p) => p.id !== io.me);
        const label = (p) => s(p);
        const last = v.last ? h('p', { class: 'center muted', text: s('last', { r: label(v.last) }) }) : null;
        if (v.phase === 'paused' || v.phase === 'done') {
            return { title: s('title'), main: [h('p', { class: 'center', text: v.phase === 'paused' ? s('paused') : s('done') }), last],
                actions: io.isHost ? [button(s('again'), () => io.hostDispatch({ type: 'again' }), { variant: 'primary', big: true, cls: 'cp-again', disabled: busy })] : [] };
        }
        const text = v.card ? L([v.card.en, v.card.zhHant]) : '';
        const picked = v.picked[io.me] === true;
        return { title: s('title'), speak: text,
            main: [h('p', { class: 'center muted', text: s('step', { n: v.index, total: v.total }) }), h('p', { class: 'card cp-card', text }), last,
                picked ? h('p', { class: 'center muted', text: `${s('sent')} ${s('waiting', { name: shownName(other?.name ?? '') })}` }) : h('p', { class: 'center', text: s('how') })],
            actions: picked ? [] : PACES.map((p) => button(label(p), () => io.send({ type: 'pick', pace: p }), { big: p === 'more', cls: `cp-pace cp-pace-${p}`, disabled: busy })) };
    },
});
