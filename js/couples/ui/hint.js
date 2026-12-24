import { h } from "../../ui/dom.js";
import { button } from "../../ui/kit/controls.js";
import { sheet } from "../../ui/kit/sheet.js";
import { L, strings } from "./i18n.js";
export const hs = strings({
    hint: ['Hint', '提示'],
    pick: ['Send a hint', '傳送提示'],
    pickNote: ['Pick one line. It only invites; a smile and a skip are fine.', '選一句。這只是邀請，對方笑一笑或跳過都可以。'],
    more: ['Other hints', '換一組'],
    forYou: ['A hint for you', '給你的提示'],
    fromPartner: ['From your partner', '來自你的伴侶'],
    close: ['Close', '關閉'],
    none: ['No hints fit tonight\'s limits.', '沒有符合今晚界線的提示。'],
    sent: ['Hint sent.', '已傳送提示。'],
});
const shuffled = (xs) => {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
};
export function hintPicker(pool, onPick) {
    if (!pool.length) {
        sheet({ title: hs('pick'), body: [h('p', { text: hs('none') })] });
        return;
    }
    let order = shuffled(pool);
    let at = 0;
    const list = h('div', { class: 'stack cp-hint-list' });
    const fill = () => {
        if (at >= order.length) {
            order = shuffled(pool);
            at = 0;
        }
        const three = order.slice(at, at + 3);
        at += 3;
        list.replaceChildren(...three.map((c) => button(L([c.en, c.zhHant]), () => { sh.close(); onPick(c); }, { big: true, cls: 'cp-hint-pick' })));
    };
    fill();
    const sh = sheet({ title: hs('pick'), body: [h('p', { class: 'muted', text: hs('pickNote') }), list],
        actions: pool.length > 3 ? [button(hs('more'), fill, { variant: 'ghost', icon: 'restart', cls: 'cp-hint-more' })] : [] });
}
export function hintCard(text, from = false) {
    document.querySelector('.cp-hint-card')?.remove();
    const close = button(hs('close'), () => box.remove(), { big: true, cls: 'cp-hint-close' });
    const box = h('div', { class: 'cp-pause cp-hint-card', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': hs('forYou') } }, h('p', { class: 'muted', text: from ? hs('fromPartner') : hs('forYou') }), h('div', { class: 'card cp-card cp-hint-text', text }), close);
    document.body.append(box);
    close.focus();
}
