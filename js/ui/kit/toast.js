import { h } from "../dom.js";
import { icon } from "./icon.js";
export const TOAST_MS = 3000;
let region = null;
export function toast(message, o = {}) {
    if (!region || !region.isConnected) {
        region = h('div', { class: 'toasts', attrs: { role: 'status', 'aria-live': 'polite' } });
        document.body.append(region);
    }
    const t = h('div', { class: 'toast' }, o.icon ? icon(o.icon) : null, h('span', { text: message }));
    region.append(t);
    setTimeout(() => t.remove(), TOAST_MS);
    return t;
}
export function clearToasts() { region?.replaceChildren(); }
