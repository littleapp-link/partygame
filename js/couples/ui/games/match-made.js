import { h, show } from "../../../ui/dom.js";
import { handover } from "../../../ui/kit.js";
import { button } from "../../../ui/kit/controls.js";
import { secretCard } from "../../../ui/kit/secret.js";
import { screen } from "../../../ui/shell/layout.js";
import { confirmLeave } from "../../../ui/shell/leave.js";
import { matchMade } from "../../games/match-made/rules.js";
import { L, strings } from "../i18n.js";
import { cpRoom } from "../kit.js";
const s = strings({
    title: ['Match Made', '心有靈犀'],
    count: ['How many ideas', '主意數目'],
    purpose: ['Private answers', '私下作答'],
    progress: ['{name}: idea {n} of {total}', '{name}：第 {n}／{total} 個主意'],
    caption: ['Only for your eyes.', '只給你看。'],
    yes: ['Yes', '想'],
    maybe: ['Maybe', '也許'],
    no: ['No', '不想'],
    skip: ['Skip', '跳過'],
    back: ['Previous idea', '上一個主意'],
    doneTitle: ['{name}, all answered', '{name}，全部答完了'],
    share: ['Also show "worth a chat" ideas (only if you both tick this)', '同時顯示「值得聊聊」的主意（兩人都勾選才會顯示）'],
    hidePass: ['Hide and pass', '隱藏並交給對方'],
    results: ['Your results', '你們的結果'],
    matches: ['You both said yes', '雙方都說想'],
    chat: ['Worth a chat', '值得聊聊'],
    nothing: ['Nothing this round, try another.', '這一輪沒有，再試一輪吧。'],
    again: ['New round', '再來一輪'],
    end: ['Finish', '結束'],
});
function tallCard(render, caption) {
    const fit = () => {
        const body = card.el.querySelector('.secret-body');
        if (body)
            body.style.cssText = 'display:block;overflow:visible;width:100%;font-size:var(--fs-lg);line-height:1.3';
    };
    const card = secretCard(render, { caption, onShow: () => fit() });
    card.el.style.cssText = 'height:auto;min-height:var(--secret-h)';
    fit();
    return card;
}
function wrapped(el) {
    const acts = el.querySelector('.actbar');
    if (acts)
        acts.style.flexWrap = 'wrap';
    return el;
}
export const ui = {
    id: 'match-made',
    noResume: true,
    help: [
        ['You each answer the same ideas in private: Yes, Maybe or No. Skip counts the same as No.', '兩人各自私下回答相同的主意：想、也許或不想。「跳過」等同「不想」。'],
        ['Only ideas you both said yes to are shown. A no is never shown.', '只會顯示雙方都說想的主意，「不想」永遠不會顯示。'],
        ['"Worth a chat" appears only if you both opt in.', '兩人都選擇開啟，才會顯示「值得聊聊」。'],
        ['If you said yes and an idea is not listed, you can tell your partner did not say yes to it.', '如果你說想的主意沒有列出，你可以推斷對方沒有說想。'],
        ['Nothing is saved: reloading the page ends the game.', '不會儲存任何資料：重新載入頁面會結束遊戲。'],
    ],
    settings() {
        let count = 15;
        const el = h('fieldset', { class: 'cp-count' }, h('legend', { text: s('count') }), ...[10, 15, 20].map((n) => h('label', { class: 'cp-check' }, h('input', { checked: n === count, attrs: { type: 'radio', name: 'cp-ideas', value: String(n) }, on: { change: () => { count = n; } } }), h('span', { text: String(n) }))));
        return { el, get: () => ({ count }) };
    },
    play(io) {
        const count = (io.settings['count'] ?? 15);
        const g = cpRoom(matchMade, io, { ...io.limits, count });
        const endButton = () => button(s('end'), () => confirmLeave(() => { g.host({ type: 'end' }); render(); }), { variant: 'ghost', cls: 'cp-end' });
        const answer = (id) => {
            const mine = g.view(id).mine;
            if (!mine)
                return render();
            const name = g.nameOf(id);
            const act = (a) => { g.act(id, a); answer(id); };
            const back = button(s('back'), () => act({ type: 'back' }), { variant: 'ghost', cls: 'cp-prev', disabled: !mine.canBack });
            const idea = mine.idea;
            if (idea) {
                const card = tallCard(() => h('span', { class: 'cp-idea', text: L([idea.en, idea.zhHant]) }), s('caption'));
                const reply = (value) => { if (!card.isHidden())
                    act({ type: 'answer', ideaId: idea.id, value }); };
                const choices = ['yes', 'maybe', 'no'].map((v) => button(s(v), () => reply(v), { big: true, cls: `cp-ans cp-${v}` }));
                const skip = button(s('skip'), () => reply('no'), { cls: 'cp-skip' });
                for (const b of [...choices, skip]) {
                    b.disabled = true;
                    setTimeout(() => { b.disabled = false; }, 350);
                }
                const row = h('div', {}, ...choices);
                row.style.cssText = 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--sp-2)';
                show(io.stage, wrapped(screen({
                    title: s('title'), layout: 'single', cls: 'cp-match cp-answering',
                    main: [h('p', { class: 'muted center', text: s('progress', { name, n: mine.index + 1, total: mine.total }) }), card.el, row, skip, back, endButton()],
                })));
                return;
            }
            const share = h('input', { class: 'cp-share', attrs: { type: 'checkbox' } });
            const card = tallCard(() => {
                share.checked = g.view(id).mine?.shareMaybe ?? false;
                return h('label', { class: 'cp-check' }, share, h('span', { text: s('share') }));
            }, s('caption'));
            share.addEventListener('change', () => { g.act(id, { type: 'shareMaybe', on: share.checked }); });
            show(io.stage, wrapped(screen({
                title: s('title'), layout: 'single', cls: 'cp-match cp-finish',
                main: [h('h2', { class: 'center', text: s('doneTitle', { name }) }), card.el],
                actions: [button(s('hidePass'), () => { g.act(id, { type: 'submit' }); render(); }, { variant: 'primary', big: true, cls: 'cp-submit' }), back, endButton()],
            })));
        };
        function render() {
            const v = g.view();
            if (v.phase === 'ended')
                return io.quit();
            if (v.phase === 'answering') {
                const id = g.ids.find((p) => !v.submitted[p]);
                return handover(io.stage, g.nameOf(id), () => answer(id), { purpose: s('purpose') });
            }
            const r = v.results ?? { matches: [], chat: [] };
            const list = (title, items, cls) => items.length
                ? [h('h2', { text: title }), h('ul', { class: `list ${cls}` }, ...items.map((i) => h('li', { class: 'card', text: L([i.en, i.zhHant]) })))]
                : [];
            show(io.stage, wrapped(screen({
                title: s('title'), layout: 'single', cls: 'cp-match cp-results',
                main: [h('p', { class: 'muted center', text: s('results') }),
                    ...list(s('matches'), r.matches, 'cp-matches'), ...list(s('chat'), r.chat, 'cp-chat'),
                    ...(r.matches.length || r.chat.length ? [] : [h('p', { class: 'card cp-card cp-nothing', text: s('nothing') })])],
                actions: [button(s('again'), () => { g.host({ type: 'again' }); render(); }, { variant: 'primary', big: true, cls: 'cp-again' }), endButton()],
            })));
        }
        render();
        return { setLimits: (l) => { g.host({ type: 'setLimits', ...l }); render(); } };
    },
};
