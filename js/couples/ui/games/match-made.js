import { h, show } from "../../../ui/dom.js";
import { announce, handover } from "../../../ui/kit.js";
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
    progress: ['{name}: idea {n} of {total}', '{name}：第{n}／{total}個主意'],
    caption: ['Only for your eyes.', '只給你看。'],
    yes: ['Yes', '想'],
    maybe: ['Maybe', '也許'],
    no: ['No', '不想'],
    skip: ['Not tonight', '今晚先不要'],
    skipNote: ['"Not tonight" is the same as No, and nobody ever sees a No. No pressure.', '「今晚先不要」等同選「不想」，對方永遠不會看到「不想」。不用有壓力。'],
    back: ['Previous idea', '上一個主意'],
    doneTitle: ['{name}, all answered', '{name}，全部答完了'],
    share: ['Also show "worth a chat" ideas (tick if you both agree)', '同時顯示「值得聊聊」的主意（雙方同意才勾選）'],
    allIn: ['All {n} ideas answered', '全部{n}個主意都答完了'],
    waiting1: ['1 match is waiting for you', '有1個配對等你們揭曉'],
    waitingN: ['{n} matches are waiting for you', '有{n}個配對等你們揭曉'],
    waitingNone: ['Let us see what you share.', '看看你們有哪些共同想法。'],
    hidePassTo: ['Hide and pass to {name}', '收起並交給{name}'],
    hideSide: ['Hide, then sit side by side', '隱藏，然後並排坐好'],
    save: ["Add to tonight's list", '加入今晚清單'],
    saved: ['On tonight\'s list', '已加入今晚清單'],
    listTitle: ["Tonight's list", '今晚清單'],
    results: ['Your results', '你們的結果'],
    matches: ['You both said yes', '雙方都說想'],
    chat: ['Worth a chat', '值得聊聊'],
    nothing: ['Nothing this round, try another.', '這一輪沒有，再試一輪吧。'],
    together: ['Both done', '兩人都答完了'],
    togetherLead: ['Sit side by side. Only matches show, and a no never does.', '並排坐好。只會顯示配對，「不想」永遠不會顯示。'],
    reveal: ['Reveal matches', '揭曉配對'],
    tonightBtn: ['Pick for tonight', '今晚選一個'],
    resultsLive: ['{n} of {total} ideas were a yes for both of you.', '{total}個主意中，有{n}個雙方都想要。'],
    sharedYes: ['both said yes, out of {total} ideas', '個主意雙方都想要（共{total}個）'],
    tonight: ['Tonight', '今晚'],
    tonightLead: ['Only if you both still feel like it. Swap or skip freely.', '雙方仍然想做才做，可以隨時換一個或不做。'],
    another: ['Pick another', '換一個'],
    backResults: ['Back to results', '返回結果'],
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
function matchHeart(kind) {
    const el = h('span', { class: `cp-mheart cp-mheart-${kind}`, attrs: { 'aria-hidden': 'true' } });
    el.innerHTML = `<svg viewBox="0 0 24 24" width="28" height="28" fill="${kind === 'full' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" focusable="false"><path d="M12 20s-8-4.500-8-10.500A4.500 4.500 0 0112 7a4.500 4.500 0 018 2.500C20 15.500 12 20 12 20z"/></svg>`;
    return el;
}
function heartRing() {
    const el = h('div', { class: 'cp-heartring', attrs: { 'aria-hidden': 'true' } });
    el.innerHTML = '<svg viewBox="0 0 96 96" width="96" height="96" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" focusable="false"><circle cx="48" cy="48" r="44"/><circle cx="48" cy="48" r="35" opacity=".6"/><path d="M48 66C32 55 28 47 28 41c0-6 4-10 10-10 4 0 8 3 10 7 2-4 6-7 10-7 6 0 10 4 10 10 0 6-4 14-20 25z" fill="currentColor" stroke="none"/></svg>';
    return el;
}
export function makeMatchUi(cfg) {
    const ttl = () => L(cfg.title);
    return {
        id: cfg.id,
        noResume: true,
        help: cfg.help,
        settings() {
            let count = 15;
            let chat = false;
            const group = h('fieldset', { class: 'cp-count' }, h('legend', { text: s('count') }), ...[10, 15, 20].map((n) => h('label', { class: 'cp-check' }, h('input', { checked: n === count, attrs: { type: 'radio', name: 'cp-ideas', value: String(n) }, on: { change: () => { count = n; } } }), h('span', { text: String(n) }))));
            const share = h('label', { class: 'cp-check cp-chat-opt' }, h('input', { attrs: { type: 'checkbox', name: 'cp-chat' }, on: { change: (e) => { chat = e.target.checked; } } }), h('span', { text: s('share') }));
            const el = h('div', { class: 'stack' }, group, share);
            return { el, get: () => ({ count, chat }) };
        },
        play(io) {
            const count = (io.settings['count'] ?? 15);
            const g = cpRoom(cfg.plugin, io, { ...io.limits, count });
            const applyChat = () => { if (io.settings['chat'] === true && g.view().phase === 'answering')
                for (const id of g.ids)
                    g.act(id, { type: 'shareMaybe', on: true }); };
            applyChat();
            const endButton = () => button(s('end'), () => confirmLeave(() => { g.host({ type: 'end' }); render(); }), { variant: 'ghost', cls: 'cp-end' });
            const answer = (id) => {
                const mine = g.view(id).mine;
                if (!mine)
                    return render();
                roundTotal = mine.total;
                const name = g.nameOf(id);
                const act = (a) => { g.act(id, a); answer(id); };
                const back = button(s('back'), () => act({ type: 'back' }), { variant: 'ghost', cls: 'cp-prev', disabled: !mine.canBack });
                const idea = mine.idea;
                if (idea) {
                    const card = tallCard(() => h('span', { class: 'cp-idea', text: L([idea.en, idea.zhHant]) }), s('caption'));
                    const reply = (value) => { if (!card.isHidden())
                        act({ type: 'answer', ideaId: idea.id, value }); };
                    const MARK = { yes: '♥', maybe: '~', no: '✕' };
                    const choices = ['yes', 'maybe', 'no'].map((v) => {
                        const b = button(s(v), () => reply(v), { big: true, cls: `cp-ans cp-${v}` });
                        b.prepend(h('span', { class: 'cp-mark', text: MARK[v], attrs: { 'aria-hidden': 'true' } }));
                        return b;
                    });
                    const skip = button(s('skip'), () => reply('no'), { cls: 'cp-skip' });
                    for (const b of [...choices, skip]) {
                        b.disabled = true;
                        setTimeout(() => { b.disabled = false; }, 350);
                    }
                    const row = h('div', { class: 'cp-answers' }, ...choices);
                    const bar = h('div', { class: 'cp-progress', attrs: { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(mine.total), 'aria-valuenow': String(mine.index), 'aria-label': s('progress', { name, n: mine.index + 1, total: mine.total }) } }, h('i', { attrs: { style: `width:${Math.round(100 * mine.index / Math.max(1, mine.total))}%` } }));
                    show(io.stage, wrapped(screen({
                        title: ttl(), layout: 'single', cls: 'cp-match cp-answering cp-fill',
                        main: [h('p', { class: 'muted center', text: s('progress', { name, n: mine.index + 1, total: mine.total }) }), bar, card.el, row, skip, h('p', { class: 'muted center cp-skipnote', text: s('skipNote') }), back, endButton()],
                    })));
                    return;
                }
                show(io.stage, wrapped(screen({
                    title: ttl(), layout: 'single', cls: 'cp-match cp-finish cp-fill',
                    main: [heartRing(), h('h2', { class: 'center', text: s('doneTitle', { name }) }), h('p', { class: 'center muted', text: s('allIn', { n: mine.total }) }),
                        h('div', { class: 'cp-seats' }, ...g.ids.map((p) => seat(p, p === id || !!g.view().submitted[p])))],
                    actions: [button(g.ids.every((p) => p === id || g.view().submitted[p]) ? s('hideSide') : s('hidePassTo', { name: g.nameOf(g.ids.find((p) => p !== id) ?? id) }), () => { g.act(id, { type: 'submit' }); render(); }, { variant: 'primary', big: true, cls: 'cp-submit' }), back, endButton()],
                })));
            };
            const seat = (id, done) => h('span', { class: `cp-seat${done ? ' cp-seat-done' : ''}` }, h('b', { class: 'cp-seat-ring', attrs: { 'aria-hidden': 'true' } }, [...g.nameOf(id)][0]?.toUpperCase() ?? '', h('i', { class: 'cp-seat-check', text: done ? '\u2713' : '' })), h('span', { class: 'cp-seat-name', text: g.nameOf(id) }));
            let revealed = false;
            let roundTotal = Number(io.settings['count'] ?? 15);
            let tonight = null;
            let plan = [];
            const newRound = () => { revealed = false; tonight = null; plan = []; g.host({ type: 'again' }); applyChat(); render(); };
            function render() {
                const v = g.view();
                if (v.phase === 'ended')
                    return io.quit();
                if (v.phase === 'answering') {
                    const id = g.ids.find((p) => !v.submitted[p]);
                    return handover(io.stage, g.nameOf(id), () => answer(id), { purpose: s('purpose') });
                }
                const r = v.results ?? { matches: [], chat: [] };
                const pool = (r.matches.length ? r.matches : r.chat).map((i) => L([i.en, i.zhHant]));
                if (!revealed) {
                    show(io.stage, wrapped(screen({
                        title: ttl(), layout: 'single', cls: 'cp-match cp-together cp-fill',
                        main: [heartRing(), h('h2', { class: 'center', text: s('together') }), h('div', { class: 'cp-seats' }, ...g.ids.map((p) => seat(p, true))),
                            h('p', { class: 'center cp-teaser', text: r.matches.length ? s(r.matches.length === 1 ? 'waiting1' : 'waitingN', { n: r.matches.length }) : s('waitingNone') }), h('p', { class: 'center muted', text: s('togetherLead') })],
                        actions: [button(s('reveal'), () => { revealed = true; render(); }, { variant: 'primary', big: true, cls: 'cp-reveal' }), endButton()],
                    })));
                    return;
                }
                if (tonight !== null) {
                    const pickAnother = () => {
                        const others = pool.filter((x) => x !== tonight);
                        tonight = others[Math.floor(Math.random() * others.length)] ?? tonight;
                        render();
                    };
                    show(io.stage, wrapped(screen({
                        title: ttl(), layout: 'single', cls: 'cp-match cp-tonight-screen',
                        main: [heartRing(), h('h2', { class: 'center', text: s('tonight') }), h('p', { class: 'card cp-card cp-tonight anim-flip-in', text: tonight }),
                            h('p', { class: 'muted center', text: s('tonightLead') }),
                            button(plan.includes(tonight) ? s('saved') : s('save'), () => { if (tonight !== null && !plan.includes(tonight))
                                plan.push(tonight); render(); }, { cls: 'cp-save', disabled: plan.includes(tonight) }),
                            ...(plan.length ? [h('section', { class: 'stack cp-plan' }, h('h3', { text: s('listTitle') }), h('ul', { class: 'list' }, ...plan.map((x) => h('li', { text: x }))))] : [])],
                        actions: [...(pool.length > 1 ? [button(s('another'), pickAnother, { variant: 'primary', big: true, cls: 'cp-another' })] : []),
                            button(s('backResults'), () => { tonight = null; render(); }, { cls: 'cp-back' }), endButton()],
                    })));
                    return;
                }
                let n = 0;
                const list = (title, items, cls, glyph) => items.length
                    ? [h('h2', { text: title }), h('ul', { class: `list ${cls}` }, ...items.map((i) => {
                            const li = h('li', { class: 'card cp-mcard' }, matchHeart(glyph), h('span', { class: 'cp-mtext', text: L([i.en, i.zhHant]) }));
                            li.style.setProperty('--i', String(Math.min(n++, 6) * 0.5));
                            return li;
                        }))]
                    : [];
                const total = roundTotal;
                const hero = r.matches.length
                    ? h('div', { class: 'cp-yeshero', attrs: { role: 'status' } }, matchHeart('full'), h('strong', { class: 'cp-yes-n', text: String(r.matches.length) }), h('span', { class: 'muted', text: s('sharedYes', { total: String(total) }) }))
                    : h('p', { class: 'center cp-count-head', text: s('results') });
                announce(r.matches.length ? s('resultsLive', { n: r.matches.length, total: String(total) }) : s('results'));
                show(io.stage, wrapped(screen({
                    title: ttl(), layout: 'single', cls: 'cp-match cp-results',
                    main: [hero,
                        ...list(s('matches'), r.matches, 'cp-matches', 'full'), ...list(s('chat'), r.chat, 'cp-chat', 'line'),
                        ...(r.matches.length || r.chat.length ? [] : [h('p', { class: 'card cp-card cp-nothing', text: s('nothing') })])],
                    actions: [...(pool.length ? [button(s('tonightBtn'), () => { tonight = pool[Math.floor(Math.random() * pool.length)] ?? null; render(); }, { variant: 'primary', big: true, cls: 'cp-pick-tonight' })] : []),
                        button(s('again'), newRound, { ...(pool.length ? {} : { variant: 'primary' }), big: true, cls: 'cp-again' }), endButton()],
                })));
            }
            render();
            return { setLimits: (l) => { g.host({ type: 'setLimits', ...l }); render(); } };
        },
    };
}
export const ui = makeMatchUi({
    id: 'match-made', plugin: matchMade, title: ['Match Made', '心有靈犀'],
    help: [
        ['You each answer the same ideas in private: Yes, Maybe or No. "Not tonight" counts the same as No.', '兩人各自私下回答相同的主意：想、也許或不想。「今晚先不要」等同「不想」。'],
        ['Only ideas you both said yes to are shown. A no is never shown.', '只會顯示雙方都說想的主意，「不想」永遠不會顯示。'],
        ['"Worth a chat" appears only if you both opt in.', '兩人都選擇開啟，才會顯示「值得聊聊」。'],
        ['If you said yes and an idea is not listed, you can tell your partner did not say yes to it.', '如果你說想的主意沒有列出，你可以推斷對方沒有說想。'],
        ['Nothing is saved: reloading the page ends the game.', '不會儲存任何資料：重新載入頁面會結束遊戲。'],
    ],
});
