import { ADSENSE_CLIENT } from "./build-info.js";
export function adHost(place) {
    if (!ADSENSE_CLIENT || location.hash.startsWith('#/couples'))
        return null;
    const el = document.createElement('div');
    el.className = 'ad-host';
    setTimeout(() => { if (el.isConnected)
        void import("./ads.js").then((m) => m.mountAd(el, place)).catch(() => undefined); }, 0);
    return el;
}
