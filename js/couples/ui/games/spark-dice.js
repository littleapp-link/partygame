import { h, show, onLeave } from "../../../ui/dom.js";
import { announce } from "../../../ui/kit.js";
import { button } from "../../../ui/kit/controls.js";
import { sheet } from "../../../ui/kit/sheet.js";
import { screen } from "../../../ui/shell/layout.js";
import { sparkDice, CUSTOM_MAX, MIN_FACES } from "../../games/spark-dice/rules.js";
import { prefs } from "../../../ui/prefs.js";
import { L, strings } from "../i18n.js";
import { faceGlyph } from "../glyphs.js";
import { cpRoom, winFlash } from "../kit.js";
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
    minimum: ['Each die always keeps at least {n} faces.', '每粒骰最少保留{n}個骰面。'],
    agreed: ['Keep your own faces within what you both agreed. Skip is free.', '自訂內容請保持在雙方同意的範圍內。隨時可以跳過。'],
    closed: ['Back to the dice', '返回擲骰'],
    rollN: ['Roll {n}', '第{n}次擲骰'],
    wrapTitle: ['That was a lovely few rolls', '擲得很盡興'],
    rollsDone: ['{n} rolls tonight', '今晚共擲了{n}次'],
    again: ['Roll some more', '再擲幾次'],
    back: ['Back to couples games', '返回情侶遊戲'],
    recap: ['Tonight\'s rolls', '今晚的擲骰'],
    didIt: ['Done', '完成了'],
    skipped: ['Skipped', '已跳過'],
    recapLine: ['{name}: {what}', '{name}：{what}'],
    earlier: ['Earlier tonight', '今晚較早前'],
    trailEmpty: ['Your rolls tonight will gather here.', '今晚擲過的結果會留在這裡。'],
    rolledHint: ['Reroll either die with its arrow, or skip. It is always free.', '可用箭頭重擲任何一粒骰，或直接跳過，完全沒關係。'],
    rolledLive: ['{name} rolled: {what}', '{name}擲出：{what}'],
    doer: ['{name} does this for {other}', '由{name}為{other}完成'],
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
        let tumbling = null;
        let timer = 0;
        let rolls = 0;
        let wrapping = false;
        const log = [];
        const whatOf = (r) => `${L([r.action.en, r.action.zhHant])}${prefs.lang === 'en' ? ' ' : ''}${L([r.area.en, r.area.zhHant])}`;
        onLeave(() => window.clearInterval(timer));
        const render = () => {
            const v = g.view();
            if (v.phase === 'ended' || wrapping) {
                if (!rolls && !log.length)
                    return io.quit();
                io.save(null);
                show(io.stage, wrapped(screen({
                    title: s('title'), layout: 'single', cls: 'cp-spark cp-over cp-spark-over',
                    main: [h('div', { class: 'cp-heartring' }, faceGlyph('action', 'heart')), h('h2', { class: 'center', text: s('wrapTitle') }), h('p', { class: 'card cp-card center cp-win', text: s('rollsDone', { n: log.length || rolls }) }),
                        log.length ? h('section', { class: 'stack cp-recap' }, h('h3', { text: s('recap') }), h('ul', { class: 'list' }, ...log.map((e) => h('li', { class: `cp-recap-row ${e.ok ? 'cp-ok' : 'cp-miss'}` }, h('span', { class: 'cp-mark', text: e.ok ? '\u2713' : '\u25CB', attrs: { 'aria-hidden': 'true' } }), h('span', {}, s('recapLine', { name: e.name, what: e.what }), ' ', h('span', { class: 'muted', text: e.ok ? s('didIt') : s('skipped') })))))) : null],
                    actions: [button(s('again'), io.again, { variant: 'primary', big: true, cls: 'cp-again' }), button(s('back'), io.quit, { big: true, cls: 'cp-quit' })],
                })));
                return;
            }
            window.clearInterval(timer);
            const name = g.nameOf(v.turn);
            const act = (a) => {
                if (a.type === 'roll')
                    rolls += 1;
                if ((a.type === 'done' || a.type === 'skip') && v.roll)
                    log.push({ name, what: whatOf(v.roll), ok: a.type === 'done' });
                tumbling = a.type === 'roll' ? 'both' : a.type === 'reroll' ? a.die : null;
                g.act(v.turn, a);
                render();
                if (a.type === 'done')
                    winFlash(io.stage);
            };
            const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            const spin = tumbling;
            tumbling = null;
            if (spin && v.roll)
                announce(s('rolledLive', { name, what: whatOf(v.roll) }));
            const faceOf = (die) => {
                const f = v.roll?.[die];
                const rolling = !!f && !!spin && !calm && (spin === 'both' || spin === die);
                return h('div', { class: `cp-dief cp-dief-${die}${rolling ? ' cp-tumble' : ''}${f && !rolling ? ' cp-settled' : ''}`, attrs: { 'aria-hidden': 'true', 'data-n': f ? '9' : '0', 'data-en': f?.en ?? '' } }, ...Array.from({ length: 9 }, () => h('i', {})), f ? faceGlyph(die, f.en) : null);
            };
            const dieCol = (die) => {
                const again = button('', () => act({ type: 'reroll', die }), { cls: `cp-reroll-${die} cp-reroll` });
                again.setAttribute('aria-label', s(die === 'action' ? 'rerollAction' : 'rerollArea'));
                again.append(h('span', { class: 'cp-reroll-ic', text: '\u21BB', attrs: { 'aria-hidden': 'true' } }));
                return h('div', { class: 'cp-diecol' }, h('span', { class: 'cp-dielabel muted', text: s(die) }), faceOf(die), v.roll ? again : null);
            };
            const dice = h('div', { class: 'cp-dice' }, dieCol('action'), dieCol('area'));
            if (spin && v.roll && !calm) {
                const t0 = Date.now();
                const live = [...dice.querySelectorAll('.cp-tumble')];
                timer = window.setInterval(() => {
                    const done = Date.now() - t0 > 640;
                    live.forEach((el) => { if (done) {
                        el.dataset.n = '9';
                        el.classList.add('cp-settled');
                    }
                    else
                        el.dataset.n = String(1 + Math.floor(Math.random() * 6)); });
                    if (done)
                        window.clearInterval(timer);
                }, 80);
            }
            const trail = log.length ? h('section', { class: 'stack cp-ghost-log', attrs: { 'aria-label': s('earlier') } }, h('h3', { class: 'muted', text: s('earlier') }), h('ul', { class: 'list' }, ...log.slice(-2).reverse().map((e) => h('li', { class: 'cp-ghost-row' }, h('span', { class: 'cp-mark', text: e.ok ? '\u2713' : '\u25CB', attrs: { 'aria-hidden': 'true' } }), h('span', { text: s('recapLine', { name: e.name, what: e.what }) }))))) : null;
            const quiet = () => h('section', { class: 'stack cp-ghost-log cp-ghost-empty', attrs: { 'aria-label': s('earlier') } }, h('h3', { class: 'muted', text: s('earlier') }), ...[0, 1, 2].map((i) => h('div', { class: 'cp-ghost-slot', attrs: { 'aria-hidden': 'true' } }, h('i', {}))), h('p', { class: 'muted center', text: s('trailEmpty') }));
            let main;
            if (v.roll) {
                const a = v.roll.action, b = v.roll.area;
                const sentence = h('p', { class: 'card cp-card cp-sentence' }, h('span', { class: 'cp-die-action', text: L([a.en, a.zhHant]) }), prefs.lang === 'en' ? ' ' : '', h('span', { class: 'cp-die-area', text: L([b.en, b.zhHant]) }));
                const other = g.nameOf(g.ids.find((id) => id !== v.turn) ?? v.turn);
                main = [h('p', { class: 'muted center', text: `${s('forTurn', { name })}${' \u00b7 '}${s('rollN', { n: rolls })}` }), dice, sentence, h('p', { class: 'center cp-doer', text: s('doer', { name, other }) }), h('p', { class: 'center muted cp-rolled-hint', text: s('rolledHint') }), trail ?? quiet()];
            }
            else {
                main = [h('h2', { class: 'center', text: s('turn', { name }) }), dice, h('p', { class: 'muted center', text: s('lead') }), trail];
            }
            show(io.stage, wrapped(screen({
                title: s('title'), layout: 'single', cls: `cp-spark ${v.roll ? 'cp-shown' : 'cp-ready'}`,
                main,
                actions: v.roll
                    ? [button(s('done'), () => act({ type: 'done' }), { variant: 'primary', big: true, cls: 'cp-done' }),
                        button(s('skip'), () => act({ type: 'skip' }), { big: true, cls: 'cp-skip' }),
                        button(s('end'), () => { if (v.roll)
                            log.push({ name, what: whatOf(v.roll), ok: false }); g.host({ type: 'end' }); wrapping = true; render(); }, { variant: 'ghost', cls: 'cp-end' })]
                    : [button(s('roll'), () => act({ type: 'roll' }), { variant: 'primary', big: true, cls: 'cp-roll' }),
                        button(s('edit'), editSheet, { cls: 'cp-edit' }),
                        button(s('end'), () => { g.host({ type: 'end' }); wrapping = true; render(); }, { variant: 'ghost', cls: 'cp-end' })],
            })));
        };
        render();
        return { setLimits: (l) => { g.host({ type: 'setLimits', ...l }); render(); } };
    },
};
