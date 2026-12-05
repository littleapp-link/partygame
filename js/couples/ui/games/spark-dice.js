import { h, show, onLeave } from "../../../ui/dom.js";
import { button } from "../../../ui/kit/controls.js";
import { sheet } from "../../../ui/kit/sheet.js";
import { screen } from "../../../ui/shell/layout.js";
import { confirmLeave } from "../../../ui/shell/leave.js";
import { sparkDice, CUSTOM_MAX, MIN_FACES } from "../../games/spark-dice/rules.js";
import { L, strings } from "../i18n.js";
import { cpRoom } from "../kit.js";
const s = strings({
    title: ['Spark Dice', '火花骰'],
    turn: ['{name} rolls', '由{name}擲骰'],
    lead: ['Roll, then do it for your partner, only if you both want to.', '擲骰後，如雙方願意，就為對方做出來。'],
    forTurn: ["{name}'s roll", '{name}擲出的結果'],
    roll: ['Roll', '擲骰'],
    action: ['Action', '動作'],
    area: ['Spot', '部位'],
    reroll: ['Reroll', '重擲'],
    rerollAction: ['Reroll action', '重擲動作'],
    rerollArea: ['Reroll spot', '重擲部位'],
    done: ['Done', '完成'],
    skip: ['Skip', '跳過'],
    edit: ['Edit faces', '編輯骰面'],
    end: ['Finish', '結束'],
    remove: ['Remove', '移除'],
    removed: ['Removed', '已移除'],
    del: ['Delete', '刪除'],
    restore: ['Restore removed faces', '還原已移除的骰面'],
    add: ['Add', '新增'],
    addAction: ['Your own action', '自訂動作'],
    addArea: ['Your own spot', '自訂部位'],
    minimum: ['Each die always keeps at least {n} faces.', '每粒骰最少保留 {n} 個骰面。'],
    agreed: ['Keep your own faces within what you both agreed. Skip is free.', '自訂內容請保持在雙方同意的範圍內。隨時可以跳過。'],
    closed: ['Back to the dice', '返回擲骰'],
});
function wrapped(el) {
    const acts = el.querySelector('.actbar');
    if (acts)
        acts.style.flexWrap = 'wrap';
    return el;
}
export const ui = {
    id: 'spark-dice',
    help: [
        ['Take turns. Roll the action die and the spot die.', '兩人輪流擲動作骰和部位骰。'],
        ['The roller does it for the partner. Reroll either die or skip at any time, for free.', '擲骰者為對方做出來。任何時候都可以重擲或跳過，沒有任何代價。'],
        ['Use Edit faces to remove, restore or add your own.', '可在「編輯骰面」移除、還原或新增骰面。'],
    ],
    play(io) {
        const g = cpRoom(sparkDice, io, io.limits);
        const editSheet = () => {
            const lists = h('div', { class: 'stack' });
            const inputs = {};
            const send = (a) => { g.act(g.view().turn, a); draw(); };
            const draw = () => {
                const { faces } = g.view();
                lists.replaceChildren(...['action', 'area'].map((die) => {
                    const rows = faces[die];
                    const spare = rows.filter((r) => !r.removed).length > MIN_FACES;
                    return h('section', { class: 'stack', attrs: { 'data-die': die } }, h('h3', { text: s(die) }), h('ul', { class: 'list' }, ...rows.map((r) => {
                        const text = L([r.en, r.zhHant]);
                        const act = r.custom
                            ? button(s('del'), () => send({ type: 'deleteFace', id: r.id }), { cls: 'cp-del', disabled: !r.removed && !spare })
                            : r.removed ? h('span', { class: 'muted', text: s('removed') })
                                : button(s('remove'), () => send({ type: 'removeFace', id: r.id }), { cls: 'cp-remove', disabled: !spare });
                        if (act instanceof HTMLButtonElement)
                            act.setAttribute('aria-label', `${act.textContent}: ${text}`);
                        return h('li', { class: 'row between' }, h('span', { class: r.removed ? 'muted' : '', text }), act);
                    })), h('div', { class: 'cp-field' }, inputs[die], button(s('add'), () => {
                        const text = inputs[die].value.trim();
                        if (!text)
                            return;
                        inputs[die].value = '';
                        send({ type: 'addFace', die, text });
                    }, { cls: `cp-add-${die}` })));
                }));
            };
            for (const die of ['action', 'area']) {
                const label = s(die === 'action' ? 'addAction' : 'addArea');
                inputs[die] = h('input', { class: `cp-new-${die}`, attrs: { type: 'text', maxlength: String(CUSTOM_MAX), autocomplete: 'off', placeholder: label, 'aria-label': label } });
            }
            draw();
            const sh = sheet({
                title: s('edit'),
                body: [h('p', { class: 'muted', text: s('minimum', { n: MIN_FACES }) }), h('p', { class: 'muted', text: s('agreed') }),
                    button(s('restore'), () => send({ type: 'restoreFaces' }), { cls: 'cp-restore' }), lists],
                actions: [button(s('closed'), () => sh.close(), { variant: 'primary', big: true, cls: 'cp-edit-close' })],
            });
            for (const input of Object.values(inputs))
                input.style.cssText = 'font:inherit;min-height:var(--tap);width:100%;box-sizing:border-box';
            sh.el.classList.add('cp-faces');
            onLeave(() => sh.close());
        };
        const render = () => {
            const v = g.view();
            if (v.phase === 'ended')
                return io.quit();
            const name = g.nameOf(v.turn);
            const act = (a) => { g.act(v.turn, a); render(); };
            const dieCard = (die, face) => {
                const again = button(s('reroll'), () => act({ type: 'reroll', die }), { cls: `cp-reroll-${die}` });
                again.setAttribute('aria-label', s(die === 'action' ? 'rerollAction' : 'rerollArea'));
                const box = h('div', { class: 'stack' }, h('h2', { class: 'center', text: s(die) }), h('p', { class: `card cp-card cp-die-${die}`, text: L([face.en, face.zhHant]) }), again);
                const text = box.children[1];
                text.style.cssText = 'flex:1;margin:0;padding-inline:var(--sp-3)';
                return box;
            };
            let main;
            if (v.roll) {
                const pair = h('div', {}, dieCard('action', v.roll.action), dieCard('area', v.roll.area));
                pair.style.cssText = 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--sp-3)';
                main = [h('p', { class: 'muted center', text: s('forTurn', { name }) }), pair];
            }
            else {
                main = [h('h2', { class: 'center', text: s('turn', { name }) }), h('p', { class: 'muted center', text: s('lead') })];
            }
            show(io.stage, wrapped(screen({
                title: s('title'), layout: 'single', cls: `cp-spark ${v.roll ? 'cp-shown' : 'cp-ready'}`,
                main,
                actions: v.roll
                    ? [button(s('done'), () => act({ type: 'done' }), { variant: 'primary', big: true, cls: 'cp-done' }),
                        button(s('skip'), () => act({ type: 'skip' }), { big: true, cls: 'cp-skip' })]
                    : [button(s('roll'), () => act({ type: 'roll' }), { variant: 'primary', big: true, cls: 'cp-roll' }),
                        button(s('edit'), editSheet, { cls: 'cp-edit' }),
                        button(s('end'), () => confirmLeave(() => { g.host({ type: 'end' }); render(); }), { variant: 'ghost', cls: 'cp-end' })],
            })));
        };
        render();
        return { setLimits: (l) => { g.host({ type: 'setLimits', ...l }); render(); } };
    },
};
