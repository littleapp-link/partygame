import { h } from "../../ui/dom.js";
import { button } from "../../ui/kit/controls.js";
import { CUSTOM_MAX } from "../games/wish-cards/rules.js";
import { L, strings } from "../ui/i18n.js";
import { limitsForm } from "./limits-form.js";
import { shownName, whoIs } from "./animal-ui.js";
import { choice, coupleGame, endedFrame, guarded, k } from "./kit.js";
const s = strings({
    moreIdeas: ['More ideas', '更多主意'],
    title: ['Wish Cards', '心願卡'],
    per: ['Wishes each', '每人願望數'],
    perN: ['{n} wishes', '{n} 個願望'],
    write: ['Your wishes ({n} of {max})', '你的願望（{n} / {max}）'],
    menu: ['Pick from the menu', '從清單選擇'],
    custom: ['Or write your own', '或自己寫一個'],
    add: ['Add', '加入'],
    remove: ['Remove', '移除'],
    ready: ['I am ready', '我準備好了'],
    waiting: ['Waiting for {name}', '等待{name}'],
    draw: ['Draw 3 wishes', '抽 3 個願望'],
    choose: ['Pick one to grant', '選一個來實現'],
    none: ['None of these', '都不要'],
    reveal: ['The wish', '願望'],
    done: ['Done', '完成'],
    skip: ['Skip', '跳過'],
    hint: ['Only if you both want to. Skip is always free.', '雙方都願意才做，隨時可以跳過。'],
});
let draft = '';
let menuAt = 0;
const rules = await guarded(async () => (await import("../games/wish-cards/rules.js")).wishCards);
const hints = await guarded(() => import("../kit/hints.js"));
export const online = coupleGame({
    id: 'cp-wish-cards', plugin: rules, defaults: { heatCap: 1, offLimits: [], perPlayer: 3 },
    noCool: true, hints,
    settings: () => {
        const form = limitsForm();
        let perPlayer = 3;
        return { el: h('div', { class: 'stack' }, form.el, choice('cp-per', s('per'), [3, 5, 8], perPlayer, (n) => s('perN', { n }), (n) => { perPlayer = n; })), get: () => ({ ...form.get(), perPlayer }) };
    },
    actions: ['addPreset', 'addCustom', 'remove', 'ready', 'draw', 'choose', 'none', 'done', 'skip'],
    render(io, busy) {
        const v = io.view;
        if (v.phase === 'ended')
            return endedFrame(s('title'), io);
        const drawer = v.players.find((p) => p.id === v.turn);
        const mineTurn = v.turn === io.me;
        const head = h('h2', { class: 'center cp-who-line' }, whoIs(drawer?.name ?? '', 36), h('span', { text: mineTurn ? k('yourTurn') : k('theirTurn', { name: shownName(drawer?.name ?? '') }) }));
        const other = v.players.find((p) => p.id !== io.me);
        if (v.phase === 'writing') {
            if (v.ready[io.me])
                return { title: s('title'), cool: false, main: [h('p', { class: 'center', text: s('waiting', { name: shownName(other?.name ?? '') }) })], actions: [] };
            const box = h('input', { attrs: { type: 'text', maxlength: String(CUSTOM_MAX), 'aria-label': s('custom') } });
            box.value = draft;
            box.addEventListener('input', () => { draft = box.value; });
            const full = v.mine.length >= v.perPlayer;
            return { title: s('title'), cool: false,
                main: [h('h2', { text: s('write', { n: v.mine.length, max: v.perPlayer }) }),
                    ...v.mine.map((w) => h('div', { class: 'card cp-card row' }, h('span', { text: L([w.en, w.zhHant]) }), button(s('remove'), () => io.send({ type: 'remove', wishId: w.wishId }), { variant: 'ghost', disabled: busy }))),
                    h('label', { class: 'field' }, h('span', { text: s('custom') }), box), button(s('add'), () => { const t = box.value.trim(); if (t) {
                        draft = '';
                        io.send({ type: 'addCustom', text: t });
                    } }, { cls: 'cp-add', disabled: busy || full }),
                    h('h2', { text: s('menu') }),
                    ...(() => {
                        const all = (v.menu ?? []).flatMap((g) => g.items);
                        if (menuAt >= all.length)
                            menuAt = 0;
                        const btns = all.map((c, i) => {
                            const b = button(`${c.picked ? '✓ ' : ''}${L([c.en, c.zhHant])}`, () => io.send(c.picked ? { type: 'remove', wishId: v.mine.find((w) => w.en === c.en)?.wishId ?? '' } : { type: 'addPreset', id: c.id }), { cls: 'cp-preset', disabled: busy || (!c.picked && full) });
                            b.classList.toggle('cp-picked', !!c.picked);
                            b.setAttribute('aria-pressed', String(!!c.picked));
                            b.hidden = i < menuAt || i >= menuAt + 6;
                            return b;
                        });
                        const more = all.length > 6 ? button(s('moreIdeas'), () => {
                            menuAt = menuAt + 6 >= all.length ? 0 : menuAt + 6;
                            btns.forEach((b, i) => { b.hidden = i < menuAt || i >= menuAt + 6; });
                        }, { variant: 'ghost', icon: 'restart', cls: 'cp-more' }) : null;
                        return [h('div', { class: 'stack cp-menu' }, ...btns), more];
                    })()],
                actions: [button(s('ready'), () => io.send({ type: 'ready' }), { variant: 'primary', big: true, cls: 'cp-ready', disabled: busy || v.mine.length === 0 })] };
        }
        if (v.phase === 'draw')
            return { title: s('title'), main: [head], actions: mineTurn ? [button(s('draw'), () => io.send({ type: 'draw' }), { variant: 'primary', big: true, cls: 'cp-draw', disabled: busy })] : [] };
        if (v.phase === 'choosing') {
            return { title: s('title'), main: [head, mineTurn ? h('h2', { class: 'center', text: s('choose') }) : null, ...(v.drawn ?? []).map((w) => h('p', { class: 'card cp-card', text: L([w.en, w.zhHant]) }))],
                actions: mineTurn ? [...(v.drawn ?? []).map((w, i) => button(`${i + 1}. ${L([w.en, w.zhHant])}`, () => io.send({ type: 'choose', wishId: w.wishId }), { big: true, cls: 'cp-wish', disabled: busy })), button(s('none'), () => io.send({ type: 'none' }), { variant: 'ghost', cls: 'cp-none', disabled: busy })] : [] };
        }
        const text = v.chosen ? L([v.chosen.en, v.chosen.zhHant]) : '';
        return { title: s('title'), speak: text, main: [head, h('p', { class: 'card cp-card cp-ff-flip', text }), h('p', { class: 'muted center', text: s('hint') })],
            actions: [button(s('done'), () => io.send({ type: 'done' }), { variant: 'primary', big: true, cls: 'cp-done', disabled: busy }), button(s('skip'), () => io.send({ type: 'skip' }), { big: true, cls: 'cp-skip', disabled: busy })] };
    },
});
