import { h } from "../../ui/dom.js";
import { button } from "../../ui/kit/controls.js";
import { L, strings } from "../ui/i18n.js";
import { seal } from "../ui/glyphs.js";
import { limitsForm } from "./limits-form.js";
import { shownName, whoIs } from "./animal-ui.js";
import { coupleGame, endedFrame, guarded, k } from "./kit.js";
const s = strings({
    title: ['Forfeit Mode', '輸了要罰'],
    lead: ['Played a game together? Tap who lost.', '玩完一局？按輸了的一方。'],
    lost: ['{name} lost', '{name}輸了'],
    forName: ['A forfeit for {name}', '{name}的懲罰'],
    done: ['Done', '完成'],
    another: ['Another card', '換一張'],
    hint: ['Only if you both want to. Another card is always free.', '雙方都願意才做，隨時可以換一張。'],
});
const rules = await guarded(async () => (await import("../games/forfeit/rules.js")).forfeit);
export const online = coupleGame({
    id: 'cp-forfeit', plugin: rules, defaults: { heatCap: 1, offLimits: [] }, settings: () => limitsForm(),
    actions: ['lost', 'skip', 'done', 'cool'],
    render(io, busy) {
        const v = io.view;
        if (v.phase === 'ended')
            return endedFrame(s('title'), io);
        const loser = v.players.find((p) => p.id === v.loser);
        if (v.phase === 'card') {
            const text = v.card ? L([v.card.en, v.card.zhHant]) : k('none');
            return { title: s('title'), speak: `${s('forName', { name: shownName(loser?.name ?? '') })}. ${text}`,
                main: [h('h2', { class: 'center cp-who-line' }, whoIs(loser?.name ?? '', 36, false), h('span', { text: s('forName', { name: shownName(loser?.name ?? '') }) })),
                    h('div', { class: 'cp-flipcard' }, h('div', { class: 'cp-flip-in' }, h('div', { class: 'cp-flip-back', attrs: { 'aria-hidden': 'true' } }, seal(72)), h('p', { class: 'card cp-card cp-ff-flip cp-flip-front', text }))),
                    h('p', { class: 'muted center', text: s('hint') })],
                actions: [button(s('done'), () => io.send({ type: 'done' }), { variant: 'primary', big: true, cls: 'cp-done', disabled: busy }),
                    button(s('another'), () => io.send({ type: 'skip' }), { big: true, cls: 'cp-skip', disabled: busy })] };
        }
        return { title: s('title'), main: [h('p', { class: 'center', text: s('lead') })],
            actions: v.players.map((p) => button(s('lost', { name: shownName(p.name) }), () => io.send({ type: 'lost', loser: p.id }), { big: true, cls: 'cp-lost', disabled: busy })) };
    },
});
