import { h } from "../../ui/dom.js";
import { button } from "../../ui/kit/controls.js";
import { L, strings } from "../ui/i18n.js";
import { limitsForm } from "./limits-form.js";
import { shownName, whoIs } from "./animal-ui.js";
import { coupleGame, endedFrame, guarded, k } from "./kit.js";
const s = strings({
    title: ['Spark Dice', '火花骰'],
    roll: ['Roll', '擲骰'],
    done: ['Done', '完成'],
    skip: ['Skip', '跳過'],
    rerollA: ['Reroll action', '重擲動作'],
    rerollB: ['Reroll spot', '重擲部位'],
    action: ['Action', '動作'],
    spot: ['Spot', '部位'],
});
const rules = await guarded(async () => (await import("../games/spark-dice/rules.js")).sparkDice);
export const online = coupleGame({
    id: 'cp-spark-dice', plugin: rules, defaults: { heatCap: 1, offLimits: [] }, settings: () => limitsForm(),
    actions: ['roll', 'done', 'skip', 'reroll', 'cool'],
    render(io, busy) {
        const v = io.view;
        if (v.phase === 'ended')
            return endedFrame(s('title'), io);
        const who = v.players.find((p) => p.id === v.turn);
        const mine = v.turn === io.me;
        const head = h('h2', { class: 'center cp-who-line' }, whoIs(who?.name ?? '', 36, false), h('span', { text: mine ? k('yourTurn') : k('theirTurn', { name: shownName(who?.name ?? '') }) }));
        if (v.phase === 'shown' && v.roll) {
            const a = L([v.roll.action.en, v.roll.action.zhHant]);
            const b = L([v.roll.area.en, v.roll.area.zhHant]);
            return { title: s('title'), speak: `${a}. ${b}`,
                main: [head, h('div', { class: 'cp-dice stack' }, h('p', { class: 'card cp-card cp-die', text: a, attrs: { 'aria-label': `${s('action')}: ${a}` } }), h('p', { class: 'card cp-card cp-die', text: b, attrs: { 'aria-label': `${s('spot')}: ${b}` } }))],
                actions: mine ? [button(s('done'), () => io.send({ type: 'done' }), { variant: 'primary', big: true, cls: 'cp-done', disabled: busy }),
                    button(s('rerollA'), () => io.send({ type: 'reroll', die: 'action' }), { cls: 'cp-reroll-a', disabled: busy }),
                    button(s('rerollB'), () => io.send({ type: 'reroll', die: 'area' }), { cls: 'cp-reroll-b', disabled: busy }),
                    button(s('skip'), () => io.send({ type: 'skip' }), { variant: 'ghost', cls: 'cp-skip', disabled: busy })] : [] };
        }
        return { title: s('title'), main: [head], actions: mine ? [button(s('roll'), () => io.send({ type: 'roll' }), { variant: 'primary', big: true, cls: 'cp-roll', disabled: busy })] : [] };
    },
});
