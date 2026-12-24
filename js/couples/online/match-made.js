import { h } from "../../ui/dom.js";
import { button } from "../../ui/kit/controls.js";
import { L, strings } from "../ui/i18n.js";
import { limitsForm } from "./limits-form.js";
import { shownName, whoIs } from "./animal-ui.js";
import { choice, coupleGame, endedFrame, guarded } from "./kit.js";
const s = strings({
    count: ['Ideas this round', '這一輪的主意數量'],
    countN: ['{n} ideas', '{n} 個主意'],
    progress: ['{n} of {total}', '第 {n} / {total} 個'],
    yes: ['Yes', '想'], maybe: ['Maybe', '也許'], no: ['Not tonight', '今晚先不要'],
    back: ['Back', '上一個'],
    chat: ['Let a "maybe" count as worth a chat', '「也許」也算值得聊聊'],
    submit: ['Send my answers', '送出我的答案'],
    waiting: ['Waiting for {name} to finish.', '等待{name}答完。'],
    sent: ['Your answers are sent. Nothing is shown until you are both done.', '答案已送出。兩人都答完才會顯示。'],
    matches: ['You both said yes', '雙方都說想'],
    chatTitle: ['Worth a chat', '值得聊聊'],
    nothing: ['Nothing this round, try another.', '這一輪沒有，再試一輪吧。'],
    again: ['New round', '再來一輪'],
    only: ['Only for your eyes.', '只給你看。'],
});
const rules = await guarded(async () => (await import("../games/match-made/rules.js")).matchMade);
const hints = await guarded(() => import("../kit/hints.js"));
export const matchOnline = (id, titlePair, plugin, hintKit) => coupleGame({
    id, plugin, defaults: { heatCap: 1, offLimits: [], count: 10 },
    noCool: true, ...(hintKit !== undefined ? { hints: hintKit } : {}),
    settings: () => {
        const form = limitsForm();
        let count = 10;
        return { el: h('div', { class: 'stack' }, form.el, choice('cp-count', s('count'), [10, 15, 20], count, (n) => s('countN', { n }), (n) => { count = n; })), get: () => ({ ...form.get(), count }) };
    },
    actions: ['answer', 'back', 'shareMaybe', 'submit', 'again'],
    render(io, busy) {
        const v = io.view;
        if (v.phase === 'ended')
            return endedFrame(L(titlePair), io);
        const other = v.players.find((p) => p.id !== io.me);
        if (v.phase === 'answering') {
            const m = v.mine;
            if (!m)
                return { title: L(titlePair), cool: false, main: [h('p', { class: 'center', text: s('sent') }), h('p', { class: 'center muted', text: s('waiting', { name: shownName(other?.name ?? '') }) })], actions: [] };
            if (!m.idea) {
                const chat = h('input', { checked: m.shareMaybe, attrs: { type: 'checkbox' }, on: { change: (e) => io.send({ type: 'shareMaybe', on: e.target.checked }) } });
                return { title: L(titlePair), cool: false, main: [h('label', { class: 'cp-check' }, chat, h('span', { text: s('chat') }))],
                    actions: [button(s('submit'), () => io.send({ type: 'submit' }), { variant: 'primary', big: true, cls: 'cp-submit', disabled: busy || !m.canSubmit }), m.canBack ? button(s('back'), () => io.send({ type: 'back' }), { cls: 'cp-back', disabled: busy }) : null] };
            }
            const id = m.idea.id;
            const text = L([m.idea.en, m.idea.zhHant]);
            return { title: L(titlePair), cool: false, speak: text, main: [h('p', { class: 'center muted', text: s('progress', { n: m.index + 1, total: m.total }) }), h('p', { class: 'card cp-card cp-idea', text }), h('p', { class: 'center muted', text: s('only') }), h('div', { class: 'cp-answers' }, ...['yes', 'maybe', 'no'].map((v) => {
                        const b = button(s(v), () => io.send({ type: 'answer', ideaId: id, value: v }), { big: true, cls: `cp-ans cp-${v}`, disabled: busy });
                        b.prepend(h('span', { class: 'cp-mark', text: { yes: '♥', maybe: '~', no: '✕' }[v], attrs: { 'aria-hidden': 'true' } }));
                        return b;
                    }))],
                actions: [m.canBack ? button(s('back'), () => io.send({ type: 'back' }), { variant: 'ghost', cls: 'cp-back', disabled: busy }) : null] };
        }
        const r = v.results;
        const list = (title, items) => items.length ? [h('h2', { text: title }), ...items.map((f) => h('p', { class: 'card cp-card', text: L([f.en, f.zhHant]) }))] : [];
        return { title: L(titlePair), cool: false,
            main: [...(r ? [...list(s('matches'), r.matches), ...list(s('chatTitle'), r.chat)] : []), r && !r.matches.length && !r.chat.length ? h('p', { class: 'center', text: s('nothing') }) : null, h('div', { class: 'cp-who-line' }, ...v.players.map((p) => whoIs(p.name, 28)))],
            actions: [button(s('again'), () => io.send({ type: 'again' }), { variant: 'primary', big: true, cls: 'cp-again', disabled: busy })] };
    },
});
export const online = matchOnline('cp-match-made', ['Match Made', '心有靈犀'], rules, hints);
