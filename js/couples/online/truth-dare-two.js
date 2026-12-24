import { h } from "../../ui/dom.js";
import { button } from "../../ui/kit/controls.js";
import { L, strings } from "../ui/i18n.js";
import { limitsForm } from "./limits-form.js";
import { shownName, whoIs } from "./animal-ui.js";
import { coupleGame, endedFrame, guarded, k } from "./kit.js";
const s = strings({
    title: ['Truth or Dare for Two', '二人真心話大冒險'],
    pick: ['{name}, pick one', '{name}，請選一個'],
    done: ['Done', '完成'],
    skip: ['Skip', '跳過'],
    another: ['Another one', '換一張'],
    hint: ['Only if you both want to. Skip is always free.', '雙方都願意才做，隨時可以跳過。'],
});
const KIND = { truth: ['Truth', '真心話'], dare: ['Dare', '大冒險'], never: ['Never have I ever', '我從未'] };
const rules = await guarded(async () => (await import("../games/truth-dare-two/rules.js")).truthDareTwo);
const hints = await guarded(() => import("../kit/hints.js"));
export const online = coupleGame({
    id: 'cp-truth-dare-two', plugin: rules, defaults: { heatCap: 1, offLimits: [] }, settings: () => limitsForm(), hints,
    actions: ['pick', 'done', 'skip', 'another', 'cool'],
    render(io, busy) {
        const v = io.view;
        if (v.phase === 'ended')
            return endedFrame(s('title'), io);
        const who = v.players.find((p) => p.id === v.turn);
        const mine = v.turn === io.me;
        const head = h('h2', { class: 'center cp-who-line' }, whoIs(who?.name ?? '', 36, false), h('span', { text: mine ? k('yourTurn') : k('theirTurn', { name: shownName(who?.name ?? '') }) }));
        if (v.phase === 'card') {
            const text = v.card ? L([v.card.en, v.card.zhHant]) : k('none');
            return { title: s('title'), speak: text,
                main: [head, h('p', { class: 'center muted', text: v.kind ? L(KIND[v.kind]) : '' }), h('p', { class: 'card cp-card cp-ff-flip', text }), h('p', { class: 'muted center', text: s('hint') })],
                actions: mine ? [button(s('done'), () => io.send({ type: 'done' }), { variant: 'primary', big: true, cls: 'cp-done', disabled: busy }),
                    button(s('another'), () => io.send({ type: 'another' }), { big: true, cls: 'cp-another', disabled: busy }),
                    button(s('skip'), () => io.send({ type: 'skip' }), { cls: 'cp-skip', disabled: busy })] : [] };
        }
        return { title: s('title'), main: [head, mine ? h('p', { class: 'center', text: s('pick', { name: shownName(who?.name ?? '') }) }) : null,
                mine ? h('div', { class: 'cp-kinds cp-td' }, ...v.kinds.map((kind) => button(L(KIND[kind]), () => io.send({ type: 'pick', kind }), { big: true, cls: `cp-kind cp-kind-${kind} cp-pick cp-pick-${kind}`, disabled: busy }))) : null],
            actions: [] };
    },
});
