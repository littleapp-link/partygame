import { h } from "../../ui/dom.js";
import { button } from "../../ui/kit/controls.js";
import { CP_HASH } from "../../ui/cp-route.js";
import { strings } from "./i18n.js";
import { unlockWith } from "../kit/vault.js";
import { unlock } from "./state.js";
const s = strings({
    title: ['Redeem code', '兌換代碼'],
    field: ['Code', '代碼'],
    go: ['Redeem', '兌換'],
    bad: ['Code not valid', '代碼無效'],
    insecure: ['Open this page over https to redeem a code', '請以 https 連線開啟此頁面才能兌換代碼'],
});
const HASH = '05509ca594367fbe0478c5b1226ea80f726fff5a9746ba31b781711b73da9ca8';
async function check(text) {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle)
        return 'insecure';
    try {
        const bytes = await subtle.digest('SHA-256', new TextEncoder().encode(text.trim().toUpperCase()));
        return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('') === HASH ? 'ok' : 'bad';
    }
    catch {
        return 'insecure';
    }
}
export function redeemRow(close) {
    const input = h('input', { attrs: { type: 'text', maxlength: '32', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-label': s('field'), placeholder: s('field') } });
    const msg = h('p', { class: 'err', attrs: { role: 'alert' } });
    const go = async () => {
        msg.textContent = '';
        const res = await check(input.value);
        if (!input.isConnected)
            return;
        if (res !== 'ok') {
            msg.textContent = s(res === 'insecure' ? 'insecure' : 'bad');
            return;
        }
        await unlockWith(input.value).catch(() => undefined);
        unlock();
        close();
        location.hash = CP_HASH;
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) {
        e.preventDefault();
        e.stopPropagation();
        void go();
    } });
    return h('div', { class: 'opt-group', attrs: { role: 'group', 'aria-label': s('title') } }, h('h3', { text: s('title') }), h('div', { class: 'row' }, input, button(s('go'), () => void go(), { cls: 'redeem-go' })), msg);
}
