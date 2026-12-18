import { inCp } from "./cp-route.js";
import { ADSENSE_CLIENT } from "./build-info.js";
export function adHost(place) {
    if (!ADSENSE_CLIENT || inCp(location.hash))
        return null;
    const el = document.createElement('div');
    el.className = 'ad-host';
    let consented = false;
    try {
        consented = localStorage.getItem('pg.ads') === 'yes';
    }
    catch { }
    if (consented)
        el.classList.add('ad-reserve');
    const free = () => el.classList.remove('ad-reserve');
    setTimeout(() => { if (el.isConnected)
        void import("./ads.js").then((m) => m.mountAd(el, place)).then((unit) => { if (!unit)
            free(); }).catch(free); }, 0);
    return el;
}
