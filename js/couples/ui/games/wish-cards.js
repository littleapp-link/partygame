import { h, show } from "../../../ui/dom.js";
import { handover } from "../../../ui/kit.js";
import { button } from "../../../ui/kit/controls.js";
import { secretCard } from "../../../ui/kit/secret.js";
import { screen } from "../../../ui/shell/layout.js";
import { confirmLeave } from "../../../ui/shell/leave.js";
import { wishCards, CUSTOM_MAX } from "../../games/wish-cards/rules.js";
import { L, strings } from "../i18n.js";
import { cpRoom } from "../kit.js";
const s = strings({
    title: ['Wish Cards', '心願卡'],
    perPlayer: ['Wishes each', '每人心願數目'],
    writePurpose: ['Private wishes', '私人心願'],
    drawPurpose: ['Private pick', '私下挑選'],
    writing: ['{name}, write your wishes', '{name}，寫下你的心願'],
    writeCaption: ['Only for your eyes.', '只給你看。'],
    count: ['Your wishes: {n} of {max}', '你的心願：{n}／{max}'],
    own: ['Write your own', '自己寫一個'],
    add: ['Add', '新增'],
    agreed: ['Keep your own wishes within what you both agreed. Skip is free.', '自訂心願請保持在雙方同意的範圍內。隨時可以跳過。'],
    remove: ['Remove', '移除'],
    menu: ['Or pick from the menu', '或從餐牌挑選'],
    ready: ['Done writing ({n} of {max})', '寫好了（{n}／{max}）'],
    pickOne: ["{name}, pick one of your partner's wishes", '{name}，從對方的心願中挑一個'],
    drawCaption: ['Tap a wish to choose it.', '按一下心願即可選擇。'],
    none: ['None of these', '全部都不選'],
    chosen: ['The chosen wish', '選中的心願'],
    chosenLead: ['Picked by {name}. Make it happen only if you both want to.', '由{name}挑選。雙方願意才實行。'],
    done: ['Done', '完成'],
    skip: ['Skip', '跳過'],
    end: ['Finish', '結束'],
});
const COURSES = { 1: ['Starter', '前菜'], 2: ['Main', '主菜'], 3: ['Dessert', '甜品'] };
function tallCard(render, caption, covered) {
    const fit = () => {
        const body = card.el.querySelector('.secret-body');
        if (body)
            body.style.cssText = 'display:block;overflow:visible;width:100%;font-size:var(--fs-md);font-weight:var(--fw-regular);line-height:1.4';
    };
    const card = secretCard(render, { caption, onShow: () => { fit(); covered(false); }, onCover: () => covered(true) });
    card.el.style.cssText = 'height:auto;min-height:var(--secret-h)';
    fit();
    return card.el;
}
function wrapped(el) {
    const acts = el.querySelector('.actbar');
    if (acts)
        acts.style.flexWrap = 'wrap';
    return el;
}
export const ui = {
    id: 'wish-cards',
    help: [
        ['Each of you secretly writes or picks wishes.', '兩人各自秘密寫下或挑選心願。'],
        ["Take turns: see up to three of your partner's wishes and pick one.", '輪流查看對方最多三個心願，並挑選一個。'],
        ['None of these and Skip are always free and never announced as a no.', '「全部都不選」和「跳過」都沒有任何代價，也不會被當作拒絕公布。'],
    ],
    settings() {
        let perPlayer = 5;
        const el = h('fieldset', { class: 'cp-count' }, h('legend', { text: s('perPlayer') }), ...[3, 5, 8].map((n) => h('label', { class: 'cp-check' }, h('input', { checked: n === perPlayer, attrs: { type: 'radio', name: 'cp-per', value: String(n) }, on: { change: () => { perPlayer = n; } } }), h('span', { text: String(n) }))));
        return { el, get: () => ({ perPlayer }) };
    },
    play(io) {
        const perPlayer = (io.settings['perPlayer'] ?? 5);
        const g = cpRoom(wishCards, io, { ...io.limits, perPlayer });
        const endButton = () => button(s('end'), () => confirmLeave(() => { g.host({ type: 'end' }); render(); }), { variant: 'ghost', cls: 'cp-end' });
        const write = (id) => {
            let draft = '';
            const max = g.view(id).perPlayer;
            const ready = button('', () => { g.act(id, { type: 'ready' }); render(); }, { variant: 'primary', big: true, cls: 'cp-ready' });
            const label = () => {
                const n = g.view(id).mine.length;
                ready.firstElementChild.textContent = s('ready', { n, max });
                ready.disabled = n === 0;
            };
            const form = () => {
                const root = h('div', { class: 'stack cp-write' });
                const input = h('input', { class: 'cp-own', value: draft, attrs: { type: 'text', maxlength: String(CUSTOM_MAX), autocomplete: 'off', placeholder: s('own'), 'aria-label': s('own') },
                    on: { input: () => { draft = input.value; }, keydown: (e) => { if (e.key === 'Enter' && !e.repeat && !e.isComposing) {
                            e.preventDefault();
                            addOwn();
                        } } } });
                const addBtn = button(s('add'), () => addOwn(), { cls: 'cp-add' });
                const count = h('strong', { class: 'cp-n' });
                const mine = h('ul', { class: 'list cp-mine' });
                const picks = [];
                const act = (a) => { g.act(id, a); update(); };
                function addOwn() {
                    const text = draft.trim();
                    if (!text || g.view(id).mine.length >= max)
                        return;
                    draft = '';
                    input.value = '';
                    act({ type: 'addCustom', text });
                }
                const menu = (g.view(id).menu ?? []).map((group) => h('details', { class: 'cp-course', attrs: { name: 'cp-course' } }, h('summary', { text: L(COURSES[group.course]) }), h('div', { class: 'cp-items' }, ...group.items.map((item) => {
                    const b = button(L([item.en, item.zhHant]), () => {
                        if (b.getAttribute('aria-disabled') === 'true')
                            return;
                        const had = b.getAttribute('aria-pressed') === 'true' ? g.view(id).mine.find((w) => w.en === item.en) : undefined;
                        act(had ? { type: 'remove', wishId: had.wishId } : { type: 'addPreset', id: item.id });
                    }, { cls: 'cp-preset' });
                    b.style.cssText = 'height:auto;padding-block:var(--sp-2)';
                    picks.push([item.id, b]);
                    return b;
                }))));
                function update() {
                    const v = g.view(id);
                    const full = v.mine.length >= max;
                    const picked = new Set((v.menu ?? []).flatMap((c) => c.items.filter((i) => i.picked).map((i) => i.id)));
                    count.textContent = s('count', { n: v.mine.length, max });
                    count.setAttribute('role', 'status');
                    mine.replaceChildren(...v.mine.map((w) => {
                        const text = L([w.en, w.zhHant]);
                        const del = button(s('remove'), () => act({ type: 'remove', wishId: w.wishId }), { cls: 'cp-remove' });
                        del.setAttribute('aria-label', `${s('remove')}: ${text}`);
                        return h('li', { class: 'row between' }, h('span', { text }), del);
                    }));
                    addBtn.disabled = full;
                    for (const [pid, b] of picks) {
                        b.setAttribute('aria-disabled', String(full && !picked.has(pid)));
                        b.setAttribute('aria-pressed', String(picked.has(pid)));
                    }
                    label();
                }
                root.append(count, h('div', { class: 'cp-field' }, input, addBtn), h('p', { class: 'muted', text: s('agreed') }), h('h2', { text: s('menu') }), ...menu, mine);
                input.style.cssText = 'font:inherit;min-height:var(--tap);width:100%;box-sizing:border-box';
                update();
                return root;
            };
            const card = tallCard(form, s('writeCaption'), (on) => { ready.hidden = on; ready.disabled = on || g.view(id).mine.length === 0; });
            label();
            show(io.stage, wrapped(screen({
                title: s('title'), layout: 'single', cls: 'cp-wish cp-writing',
                main: [h('h2', { text: s('writing', { name: g.nameOf(id) }) }), card],
                actions: [ready, endButton()],
            })));
        };
        const choose = () => {
            const turn = g.view().turn;
            const step = (a) => {
                g.act(turn, a);
                const v = g.view();
                if (v.phase === 'choosing' && v.turn === turn)
                    choose();
                else
                    render();
            };
            const card = tallCard(() => h('div', { class: 'stack' }, ...(g.view(turn).drawn ?? []).map((w) => {
                const b = button(L([w.en, w.zhHant]), () => step({ type: 'choose', wishId: w.wishId }), { big: true, cls: 'cp-wish-pick' });
                b.style.cssText = 'height:auto;padding-block:var(--sp-3);overflow-wrap:anywhere';
                return b;
            })), s('drawCaption'), (on) => { none.disabled = on; });
            const none = button(s('none'), () => step({ type: 'none' }), { big: true, cls: 'cp-none' });
            const end = endButton();
            show(io.stage, wrapped(screen({
                title: s('title'), layout: 'single', cls: 'cp-wish cp-choosing',
                main: [h('h2', { text: s('pickOne', { name: g.nameOf(turn) }) }), card],
                actions: [none, end],
            })));
            delete none.dataset.primary;
        };
        function render() {
            const v = g.view();
            if (v.phase === 'ended')
                return io.quit();
            if (v.phase === 'writing') {
                const id = g.ids.find((p) => !v.ready[p]);
                return handover(io.stage, g.nameOf(id), () => write(id), { purpose: s('writePurpose') });
            }
            if (v.phase === 'draw' || v.phase === 'choosing') {
                return handover(io.stage, g.nameOf(v.turn), () => {
                    if (g.view().phase === 'draw')
                        g.act(v.turn, { type: 'draw' });
                    choose();
                }, { purpose: s('drawPurpose') });
            }
            const w = v.chosen;
            const act = (a) => { g.act(v.turn, a); render(); };
            show(io.stage, wrapped(screen({
                title: s('title'), layout: 'single', cls: 'cp-wish cp-reveal',
                main: [h('h2', { class: 'center', text: s('chosen') }),
                    h('p', { class: 'card cp-card', text: w ? L([w.en, w.zhHant]) : '' }),
                    h('p', { class: 'muted center', text: s('chosenLead', { name: g.nameOf(v.turn) }) })],
                actions: [button(s('done'), () => act({ type: 'done' }), { variant: 'primary', big: true, cls: 'cp-done' }),
                    button(s('skip'), () => act({ type: 'skip' }), { big: true, cls: 'cp-skip' }),
                    endButton()],
            })));
        }
        render();
        return { setLimits: (l) => { g.host({ type: 'setLimits', ...l }); render(); } };
    },
};
