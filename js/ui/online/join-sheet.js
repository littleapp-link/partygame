import { h } from "../dom.js";
import { tr } from "../prefs.js";
import { button } from "../kit/controls.js";
import { sheet } from "../kit/sheet.js";
import { loadStyle } from "../kit/style.js";
import { parseRoomLink } from "../../net/room-link.js";
import { errorKey } from "../../net/api.js";
import { allowLocal } from "./store.js";
export function joinHashFor(pasted) {
    if (/^[A-Za-z0-9]{4,6}$/.test(pasted.trim()))
        return { ok: false, key: 'online.needLink' };
    const r = parseRoomLink(pasted.trim(), { allowLocal: allowLocal() });
    if (!r.ok)
        return { ok: false, key: errorKey(r.error) };
    const cp = /[?&]c=1(&|$|#)/.test(pasted);
    return { ok: true, hash: `#/r/${r.roomId}/${r.joinToken}?b=${encodeURIComponent(r.backendUrl)}${cp ? '&c=1' : ''}` };
}
export function openJoinSheet() {
    void loadStyle('css/online.css');
    const input = h('input', { attrs: { type: 'url', inputmode: 'url', autocomplete: 'off', spellcheck: 'false', class: 'on-paste', 'aria-describedby': 'on-paste-err' } });
    const err = h('p', { class: 'err', attrs: { role: 'alert', id: 'on-paste-err' } });
    const go = () => {
        const r = joinHashFor(input.value);
        if (!r.ok) {
            err.textContent = tr(r.key);
            input.focus();
            return;
        }
        s.close();
        location.hash = r.hash;
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') {
        e.preventDefault();
        go();
    } });
    const s = sheet({
        title: tr('online.joinRoom'),
        body: [h('p', { text: tr('online.pasteIntro') }), h('label', { class: 'field' }, h('span', { text: tr('online.pasteLabel') }), input), err],
        actions: [button(tr('online.join'), go, { variant: 'primary', icon: 'play', cls: 'on-paste-go' })],
    });
    input.focus();
}
