import { h } from "../../ui/dom.js";
import { button } from "../../ui/kit/controls.js";
import { L, strings } from "../ui/i18n.js";
import { seal } from "../ui/glyphs.js";
import { limitsForm } from "./limits-form.js";
import { shownName, whoIs } from "./animal-ui.js";
import { coupleGame, endedFrame, guarded, k } from "./kit.js";
const s = strings({
    title: ['Draw a Forfeit', '懲罰抽卡'],
    lead: ['Whoever lost, draw a forfeit card. Either of you can tap.', '誰輸了，誰就抽一張懲罰卡。兩人都可以按。'],
    drawFor: ['{name} lost', '{name}輸了'],
    forName: ['A forfeit for {name}', '{name}的懲罰'],
    done: ['Done', '完成'],
    skip: ['Skip', '跳過'],
    cardHint: ['Only if you both want to. Skip is always free.', '雙方都願意才做，隨時可以跳過。'],
});
const rules = await guarded(async () => (await import("../games/forfeit-draw/rules.js")).forfeitDraw);
export const online = coupleGame({
    id: 'cp-forfeit-draw', plugin: rules, defaults: { heatCap: 1, offLimits: [] }, settings: () => limitsForm(),
    actions: ['draw', 'skip', 'done', 'cool'],
    render(io, busy) {
        const v = io.view;
        if (v.phase === 'ended')
            return endedFrame(s('title'), io);
        const drawer = v.players.find((p) => p.id === v.drawer);
        if (v.phase === 'card') {
            const text = v.card ? L([v.card.en, v.card.zhHant]) : k('none');
            return { title: s('title'), cool: v.canCool, speak: `${s('forName', { name: shownName(drawer?.name ?? '') })}${L(['. ', '。'])}${text}`,
                main: [h('h2', { class: 'center cp-who-line' }, whoIs(drawer?.name ?? '', 36, false), h('span', { text: s('forName', { name: shownName(drawer?.name ?? '') }) })),
                    h('div', { class: 'cp-flipcard' }, h('div', { class: 'cp-flip-in' }, h('div', { class: 'cp-flip-back', attrs: { 'aria-hidden': 'true' } }, seal(72)), h('p', { class: 'card cp-card cp-ff-flip cp-flip-front', text }))),
                    h('p', { class: 'muted center', text: s('cardHint') })],
                actions: [button(s('done'), () => io.send({ type: 'done' }), { variant: 'primary', big: true, cls: 'cp-done', disabled: busy }),
                    button(s('skip'), () => io.send({ type: 'skip' }), { big: true, cls: 'cp-skip', disabled: busy })] };
        }
        return { title: s('title'), cool: v.canCool, main: [h('div', { class: 'cp-deck', attrs: { 'aria-hidden': 'true' } }, h('i', {}), h('i', {}), h('i', {})), h('p', { class: 'center', text: s('lead') })],
            actions: v.players.map((p) => button(s('drawFor', { name: shownName(p.name) }), () => io.send({ type: 'draw', who: p.id }), { big: true, cls: 'cp-lost', disabled: busy })) };
    },
});
