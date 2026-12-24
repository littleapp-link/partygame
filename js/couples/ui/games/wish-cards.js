import { h, show } from "../../../ui/dom.js";
import { announce, handover } from "../../../ui/kit.js";
import { button } from "../../../ui/kit/controls.js";
import { secretCard } from "../../../ui/kit/secret.js";
import { screen } from "../../../ui/shell/layout.js";
import { confirmLeave } from "../../../ui/shell/leave.js";
import { wishCards, CUSTOM_MAX } from "../../games/wish-cards/rules.js";
import { L, strings } from "../i18n.js";
import { cpRoom, winMoment } from "../kit.js";
import { seal } from "../glyphs.js";
const s = strings({
    title: ['Wish Cards', '心願卡'],
    perPlayer: ['Wishes each', '每人心願數目'],
    writePurpose: ['Private wishes', '私人心願'],
    drawPurpose: ['Private pick', '私下挑選'],
    writing: ['{name}, write your wishes', '{name}，寫下你的心願'],
    writeCaption: ['Only for your eyes.', '只給你看。'],
    count: ['Your wishes: {n} of {max}', '你的心願：{n}／{max}'],
    ownHint: ['Keep it kind, private and skippable.', '保持友善、私密，而且可以跳過。'],
    own: ['Write your own', '自己寫一個'],
    add: ['Add', '新增'],
    agreed: ['Keep your own wishes within what you both agreed. Skip is free.', '自訂心願請保持在雙方同意的範圍內。隨時可以跳過。'],
    remove: ['Remove', '移除'],
    inspire: ['Need an idea? Tap a card to add it.', '想不到點子？按一張靈感卡就可以加入。'],
    more: ['More ideas', '更多靈感'],
    cardN: ['Card {n}', '第{n}張卡'],
    flipHint: ['Tap a card to flip it. Tap a face-up card to choose it.', '按卡片翻開，再按已翻開的卡即可選擇。'],
    ownerWish: ["{owner}'s wish", '{owner}的心願'],
    grants: ['{name} grants it, only if you both want to.', '由{name}實現，雙方願意才實行。'],
    menuBtn: ["See tonight's menu", '查看今晚的餐牌'],
    menuTitle: ["Tonight's menu", '今晚的餐牌'],
    menuEmpty: ['Nothing on the menu yet.', '餐牌暫時是空的。'],
    menuLead: ['The wishes you chose to make happen.', '你們選擇實現的心願。'],
    close: ['Close', '關閉'],
    back: ['Back', '返回'],
    ready: ['Done writing ({n} written, up to {max})', '寫好了（已寫 {n} 個，最多 {max} 個）'],
    newWishes: ['New wishes', '再寫新心願'],
    pickOne: ["{name}, pick one of your partner's wishes", '{name}，從對方的心願中挑一個'],
    drawCaption: ['Only for your eyes.', '只給你看。'],
    none: ['None of these', '全部都不選'],
    done: ['Done', '完成'],
    skip: ['Skip', '跳過'],
    end: ['Finish', '結束'],
    sealedTitle: ['Both wishes are sealed', '兩人的心願都封好了'],
    sealedLead: ["The deck is shuffled. Take turns drawing from each other's wishes.", '卡組已經洗好。輪流從對方的心願中抽卡。'],
    sealedGo: ['Start drawing', '開始抽卡'],
    allTitle: ['All wishes played', '所有心願都玩過了'],
    allLead: ['Every wish has had its turn.', '每個心願都輪過一次。'],
    openMenu: ["Open tonight's menu", '打開今晚的餐牌'],
    shuffleAgain: ['Shuffle and play again', '重新洗牌再玩'],
    aboutNote: ['About these wishes', '關於這些心願'],
    chooseChip: ['Choose', '選這個'],
    bothWish: ['You both wished for this', '兩人都許了這個心願'],
    sealedN: ['{n} wishes, face down', '{n}個心願，已蓋上'],
    grantedN: ['{n} granted tonight', '今晚已實現{n}個'],
    playedList: ['Wishes you chose tonight', '今晚你們選了的心願'],
    unsaved: ['Wishes are never saved. If you reload this page, they are gone.', '心願不會被儲存，重新載入頁面便會消失。'],
});
const COURSES = { 1: ['Starter', '前菜'], 2: ['Main', '主菜'], 3: ['Dessert', '甜品'], 4: ['Late night', '宵夜'] };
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
function shuffled(a) {
    const o = [...a];
    for (let i = o.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [o[i], o[j]] = [o[j], o[i]];
    }
    return o;
}
const reduced = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
export const ui = {
    id: 'wish-cards',
    noResume: true,
    help: [
        ['Each of you secretly writes a few wishes, or taps inspire cards to add one.', '兩人各自秘密寫下幾個心願，或按靈感卡加入一個。'],
        ["Take turns: flip up to three face-down cards of your partner's wishes and choose one.", '輪流翻開對方最多三張蓋住的心願卡，並選一個。'],
        ["Wishes you choose to make happen are collected in Tonight's menu.", '你們選擇實現的心願會收集在「今晚的餐牌」內。'],
        ['Nothing is saved: reloading the page ends the game.', '不會儲存任何資料：重新載入頁面會結束遊戲。'],
        ['None of these and Skip are always free and never announced as a no.', '「全部都不選」和「跳過」都沒有任何代價，也不會被當作拒絕公布。'],
    ],
    settings() {
        let perPlayer = 3;
        const el = h('fieldset', { class: 'cp-count' }, h('legend', { text: s('perPlayer') }), ...[3, 5, 8].map((n) => h('label', { class: 'cp-check' }, h('input', { checked: n === perPlayer, attrs: { type: 'radio', name: 'cp-per', value: String(n) }, on: { change: () => { perPlayer = n; } } }), h('span', { text: String(n) }))));
        return { el, get: () => ({ perPlayer }) };
    },
    play(io) {
        const perPlayer = (io.settings['perPlayer'] ?? 3);
        const g = cpRoom(wishCards, io, { ...io.limits, perPlayer });
        const granted = [];
        let flipped = new Set();
        const played = {};
        let sealedSeen = false;
        let allDismissed = false;
        const pill = () => h('p', { class: 'center cp-granted-pill', attrs: { role: 'status' }, text: s('grantedN', { n: granted.length }) });
        const allPlayed = () => g.ids.every((id) => { const n = g.view(id).mine.length; return n > 0 && (played[id]?.size ?? 0) >= n; });
        const menuItems = () => {
            const out = [];
            for (const w of granted) {
                const hit = out.find((o) => o.text.trim().toLowerCase() === w.text.trim().toLowerCase());
                if (!hit)
                    out.push({ text: w.text, owners: [w.owner] });
                else if (!hit.owners.includes(w.owner))
                    hit.owners.push(w.owner);
            }
            return out.map((o) => ({ text: o.text, tag: o.owners.length > 1 ? s('bothWish') : s('ownerWish', { owner: o.owners[0] }) }));
        };
        const menuScreen = (closing) => {
            show(io.stage, wrapped(screen({
                title: s('title'), layout: 'single', cls: 'cp-wish cp-menu-screen',
                main: [h('h2', { class: 'center', text: s('menuTitle') }), h('p', { class: 'muted center', text: s('menuLead') }),
                    granted.length
                        ? h('ul', { class: 'list cp-menu' }, ...menuItems().map((w) => h('li', { class: 'card cp-menu-item' }, h('span', { text: w.text }), h('small', { class: 'muted', text: w.tag }))))
                        : h('p', { class: 'card cp-card', text: s('menuEmpty') })],
                actions: closing
                    ? [button(s('newWishes'), () => { granted.length = 0; io.again(); }, { variant: 'primary', big: true, cls: 'cp-again' }),
                        button(s('close'), () => { granted.length = 0; io.quit(); }, { big: true, cls: 'cp-close' })]
                    : [button(s('back'), () => render(), { variant: 'primary', big: true, cls: 'cp-back' }), endButton()],
            })));
        };
        const endButton = () => button(s('end'), () => confirmLeave(() => {
            g.host({ type: 'end' });
            if (granted.length)
                menuScreen(true);
            else
                render();
        }), { variant: 'ghost', cls: 'cp-end' });
        const write = (id) => {
            let draft = '';
            const max = g.view(id).perPlayer;
            const ready = button('', () => {
                const text = draft.trim();
                if (text && g.view(id).mine.length < max)
                    g.act(id, { type: 'addCustom', text });
                g.act(id, { type: 'ready' });
                render();
            }, { variant: 'primary', big: true, cls: 'cp-ready' });
            const label = () => {
                const n = Math.min(max, g.view(id).mine.length + (draft.trim() ? 1 : 0));
                ready.firstElementChild.textContent = s('ready', { n, max });
                ready.disabled = n === 0 && !draft.trim();
            };
            const form = () => {
                const root = h('div', { class: 'stack cp-write' });
                const input = h('input', { class: 'cp-own', value: draft, attrs: { type: 'text', maxlength: String(CUSTOM_MAX), autocomplete: 'off', placeholder: s('own'), 'aria-label': s('own') },
                    on: { input: () => { draft = input.value; label(); }, keydown: (e) => { if (e.key === 'Enter' && !e.repeat && !e.isComposing) {
                            e.preventDefault();
                            addOwn();
                        } } } });
                const addBtn = button(s('add'), () => addOwn(), { cls: 'cp-add' });
                const count = h('strong', { class: 'cp-n' });
                const mine = h('ul', { class: 'list cp-mine' });
                const act = (a) => { g.act(id, a); update(); };
                function addOwn() {
                    const text = draft.trim();
                    if (!text || g.view(id).mine.length >= max)
                        return;
                    draft = '';
                    input.value = '';
                    act({ type: 'addCustom', text });
                }
                const deck = shuffled((g.view(id).menu ?? []).flatMap((c) => c.items.map((i) => ({ id: i.id, en: i.en, zhHant: i.zhHant }))));
                let offset = 0;
                const inspire = h('div', { class: 'cp-inspire' });
                const more = button(s('more'), () => { offset += 3; update(); }, { cls: 'cp-more' });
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
                    const open = deck.filter((d) => !picked.has(d.id));
                    const shown = open.length && !full ? Array.from({ length: Math.min(3, open.length) }, (_, k) => open[(offset + k) % open.length]) : [];
                    inspire.hidden = more.hidden = full;
                    inspire.replaceChildren(...shown.map((item) => {
                        const b = button(L([item.en, item.zhHant]), () => { if (!full)
                            act({ type: 'addPreset', id: item.id }); }, { cls: 'cp-preset cp-inspire-card' });
                        b.style.cssText = 'height:auto;padding-block:var(--sp-3)';
                        return b;
                    }));
                    label();
                }
                root.append(count, h('div', { class: 'cp-field' }, input, addBtn), mine, h('p', { class: 'muted', text: s('inspire') }), inspire, more, h('details', { class: 'cp-fine' }, h('summary', { text: s('aboutNote') }), h('p', { class: 'muted', text: s('ownHint') }), h('p', { class: 'muted', text: s('agreed') }), h('p', { class: 'muted', text: s('unsaved') })));
                input.style.cssText = 'font:inherit;min-height:var(--tap);width:100%;box-sizing:border-box';
                update();
                return root;
            };
            const card = tallCard(form, s('writeCaption'), (on) => { ready.hidden = on; ready.disabled = on || (g.view(id).mine.length === 0 && !draft.trim()); });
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
                if (a.type === 'none')
                    flipped = new Set();
                g.act(turn, a);
                const v = g.view();
                if (v.phase === 'choosing' && v.turn === turn)
                    choose();
                else
                    render();
            };
            const card = tallCard(() => h('div', { class: 'stack cp-hand' }, h('p', { class: 'muted center', text: s('flipHint') }), ...(g.view(turn).drawn ?? []).map((w, i) => {
                if (!flipped.has(w.wishId)) {
                    const back = button(s('cardN', { n: i + 1 }), () => {
                        if (back.classList.contains('cp-flipping'))
                            return;
                        back.classList.add('cp-flipping');
                        setTimeout(() => { flipped.add(w.wishId); choose(); }, reduced() ? 0 : 200);
                    }, { big: true, cls: 'cp-facedown' });
                    back.prepend(seal(40));
                    return back;
                }
                const b = button(L([w.en, w.zhHant]), () => { flipped = new Set(); step({ type: 'choose', wishId: w.wishId }); }, { big: true, cls: 'cp-wish-pick anim-flip-in' });
                b.dataset['chip'] = s('chooseChip');
                b.style.cssText = 'height:auto;padding-block:var(--sp-3);overflow-wrap:anywhere';
                return b;
            })), s('drawCaption'), (on) => { none.disabled = on; });
            const none = button(s('none'), () => step({ type: 'none' }), { big: true, cls: 'cp-none' });
            const end = endButton();
            show(io.stage, wrapped(screen({
                title: s('title'), layout: 'single', cls: 'cp-wish cp-choosing',
                main: [h('h2', { text: s('pickOne', { name: g.nameOf(turn) }) }), ...(granted.length ? [pill()] : []), card],
                actions: [none, ...(granted.length ? [button(s('menuBtn'), () => menuScreen(false), { cls: 'cp-menu-btn' })] : []), end],
            })));
            delete none.dataset.primary;
        };
        function render() {
            const v = g.view();
            if (v.phase === 'ended')
                return io.quit();
            if (v.phase === 'writing') {
                sealedSeen = false;
                allDismissed = false;
                for (const k of Object.keys(played))
                    delete played[k];
                const id = g.ids.find((p) => !v.ready[p]);
                return handover(io.stage, g.nameOf(id), () => write(id), { purpose: s('writePurpose') });
            }
            if (v.phase === 'draw' && !sealedSeen) {
                const fan = Array.from({ length: Math.min(8, g.ids.reduce((n, id) => n + g.view(id).mine.length, 0)) });
                return show(io.stage, wrapped(screen({
                    title: s('title'), layout: 'single', cls: 'cp-wish cp-fill cp-sealed',
                    main: [h('div', { class: 'center' }, seal(96)), h('h2', { class: 'center', text: s('sealedTitle') }), h('p', { class: 'center muted', text: s('sealedLead') }),
                        h('div', { class: 'cp-ghost-fan', attrs: { 'aria-hidden': 'true' } }, ...fan.map((_, i) => h('span', { class: 'cp-ghost-back', attrs: { style: `--i:${i};--n:${fan.length}` } }, seal(32)))),
                        h('p', { class: 'center muted', text: s('sealedN', { n: g.ids.reduce((n, id) => n + g.view(id).mine.length, 0) }) })],
                    actions: [button(s('sealedGo'), () => { sealedSeen = true; render(); }, { variant: 'primary', big: true, cls: 'cp-sealed-go' }), endButton()],
                })));
            }
            if (v.phase === 'draw' && !allDismissed && allPlayed()) {
                return show(io.stage, wrapped(screen({
                    title: s('title'), layout: 'single', cls: 'cp-wish cp-allplayed',
                    main: [h('div', { class: 'center' }, seal(96)), h('h2', { class: 'center', text: s('allTitle') }), h('p', { class: 'center muted', text: s('allLead') }),
                        ...(granted.length ? [h('section', { class: 'stack cp-playedlist' }, h('h3', { class: 'center', text: s('playedList') }), h('ul', { class: 'list cp-menu' }, ...menuItems().map((w, i) => h('li', { class: 'card cp-menu-item cp-played', attrs: { style: `--i:${i}` } }, h('span', { text: w.text }), h('small', { class: 'muted', text: w.tag })))))] : [])],
                    actions: [...(granted.length ? [button(s('openMenu'), () => menuScreen(false), { variant: 'primary', big: true, cls: 'cp-menu-btn' })] : []),
                        button(s('shuffleAgain'), () => { for (const k of Object.keys(played))
                            delete played[k]; allDismissed = true; render(); }, { ...(granted.length ? {} : { variant: 'primary' }), big: true, cls: 'cp-shuffle' }), button(s('end'), () => { g.host({ type: 'end' }); if (granted.length)
                            menuScreen(true);
                        else
                            io.quit(); }, { variant: 'ghost', cls: 'cp-end' })],
                })));
            }
            if (v.phase === 'draw' || v.phase === 'choosing') {
                return handover(io.stage, g.nameOf(v.turn), () => {
                    flipped = new Set();
                    if (g.view().phase === 'draw')
                        g.act(v.turn, { type: 'draw' });
                    choose();
                }, { purpose: s('drawPurpose') });
            }
            const w = v.chosen;
            const owner = g.nameOf(g.ids.find((p) => p !== v.turn));
            const wishText = w ? L([w.en, w.zhHant]) : '';
            const act = (a) => {
                if (a.type === 'done' && w)
                    granted.push({ owner, text: wishText });
                if (w) {
                    const author = g.ids.find((p) => p !== v.turn);
                    (played[author] ??= new Set()).add(w.wishId);
                }
                g.act(v.turn, a);
                render();
            };
            announce(s('grants', { name: g.nameOf(v.turn) }));
            show(io.stage, wrapped(screen({
                title: s('title'), layout: 'single', cls: 'cp-wish cp-fill cp-reveal',
                main: [winMoment(), h('div', { class: 'center cp-unseal' }, seal(64)), h('h2', { class: 'center cp-owner', text: s('ownerWish', { owner }) }),
                    h('p', { class: 'card cp-card cp-wishcard', text: wishText }),
                    h('p', { class: 'muted center', text: s('grants', { name: g.nameOf(v.turn) }) }), ...(granted.length ? [pill()] : [])],
                actions: [button(s('done'), () => act({ type: 'done' }), { variant: 'primary', big: true, cls: 'cp-done' }),
                    button(s('skip'), () => act({ type: 'skip' }), { big: true, cls: 'cp-skip' }),
                    ...(granted.length ? [button(s('menuBtn'), () => menuScreen(false), { cls: 'cp-menu-btn' })] : []), endButton()],
            })));
        }
        render();
        return { setLimits: (l) => { g.host({ type: 'setLimits', ...l }); render(); } };
    },
};
