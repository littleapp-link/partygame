import { inCp } from "./cp-route.js";
import { ADSENSE_CLIENT, ADSENSE_SLOT, ADS_PERSONALISED, PRODUCTION } from "./build-info.js";
import { tr } from "./prefs.js";
import { button } from "./kit/controls.js";
import { sheet } from "./kit/sheet.js";
import { loadStyle } from "./kit/style.js";
export const AD_PLACES = ['results'];
export const BUILD_ADS = { client: ADSENSE_CLIENT, slot: ADSENSE_SLOT, production: PRODUCTION };
export const CONSENT_KEY = 'pg.ads';
export const adsOn = (c) => /^ca-pub-\d{10,20}$/.test(c.client.trim()) && /^\d{5,20}$/.test(c.slot.trim());
export const adAllowed = (place) => AD_PLACES.includes(place);
export const scriptSrc = (client) => `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
export function adPlan(place, c, consent) {
    if (!adsOn(c) || !adAllowed(place) || consent === 'no')
        return 'none';
    if (consent === 'yes')
        return 'show';
    return 'ask';
}
const storage = () => { try {
    return globalThis.localStorage ?? null;
}
catch {
    return null;
} };
export function readConsent() {
    try {
        const v = storage()?.getItem(CONSENT_KEY);
        return v === 'yes' || v === 'no' ? v : null;
    }
    catch {
        return null;
    }
}
export function writeConsent(v) {
    try {
        if (v)
            storage()?.setItem(CONSENT_KEY, v);
        else
            storage()?.removeItem(CONSENT_KEY);
    }
    catch { }
}
let asked = false;
function askConsent() {
    if (asked)
        return Promise.resolve(null);
    asked = true;
    return new Promise((resolve) => {
        let choice = null;
        const pick = (v) => { choice = v; writeConsent(v); s.close(); };
        const s = sheet({
            title: tr('ads.consentTitle'),
            body: [Object.assign(document.createElement('p'), { textContent: tr('ads.consentBody') })],
            actions: [button(tr('ads.accept'), () => pick('yes'), { variant: 'primary', cls: 'ads-accept' }), button(tr('ads.decline'), () => pick('no'), { cls: 'ads-decline' })],
            onClose: () => resolve(choice),
        });
    });
}
let script = null;
function loadScript(src) {
    script ??= new Promise((resolve, reject) => {
        const el = document.createElement('script');
        el.async = true;
        el.src = src;
        el.crossOrigin = 'anonymous';
        el.addEventListener('load', () => resolve());
        el.addEventListener('error', () => { script = null; reject(new Error('ads blocked')); });
        document.head.append(el);
    });
    return script;
}
export const browserDeps = () => ({
    config: BUILD_ADS,
    consent: readConsent,
    ask: askConsent,
    load: loadScript,
    fill: (np) => { const w = window; const a = (w.adsbygoogle ??= []); if (np)
        a.requestNonPersonalizedAds = 1; a.push({}); },
    doc: document,
});
export async function mountAd(host, place, deps) {
    if (!adsOn(deps?.config ?? BUILD_ADS) || !adAllowed(place) || inCp(globalThis.location?.hash))
        return null;
    const d = deps ?? browserDeps();
    let plan = adPlan(place, d.config, d.consent());
    if (plan === 'ask')
        plan = (await d.ask()) === 'yes' ? 'show' : 'none';
    if (plan !== 'show' || !host.isConnected)
        return null;
    if (!deps)
        void loadStyle('css/extras.css');
    const box = d.doc.createElement('aside');
    box.className = 'ad-slot';
    box.setAttribute('aria-label', tr('ads.label'));
    const label = d.doc.createElement('p');
    label.className = 'ad-label';
    label.textContent = tr('ads.label');
    const ins = d.doc.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.setAttribute('data-ad-client', d.config.client.trim());
    ins.setAttribute('data-ad-slot', d.config.slot.trim());
    ins.setAttribute('data-ad-format', 'auto');
    ins.setAttribute('data-full-width-responsive', 'true');
    if (!d.config.production)
        ins.setAttribute('data-adtest', 'on');
    box.append(label, ins);
    host.append(box);
    try {
        await d.load(scriptSrc(d.config.client.trim()));
        d.fill(!ADS_PERSONALISED);
    }
    catch {
        box.remove();
        return null;
    }
    return box;
}
export function resetConsent() { writeConsent(null); }
