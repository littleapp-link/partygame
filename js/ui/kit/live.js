import { h } from "../dom.js";
let region = null;
let pending = 0;
export function clearLive() {
    clearTimeout(pending);
    if (region)
        region.textContent = '';
}
export function announce(text) {
    if (!region || !region.isConnected) {
        region = h('div', { class: 'sr', attrs: { id: 'live', role: 'status', 'aria-live': 'polite' } });
        document.body.append(region);
    }
    region.textContent = '';
    const r = region;
    clearTimeout(pending);
    pending = window.setTimeout(() => { r.textContent = text; }, 50);
}
