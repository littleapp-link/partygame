import { tr } from "./prefs.js";
import { icon } from "./kit/icon.js";
import { loadStyle } from "./kit/style.js";
export const updateSafe = (s) => (s.home || s.setup) && !s.game && !s.sheet;
function screenState() {
    const app = document.getElementById('app');
    return {
        home: !!app?.querySelector(':scope > .home'),
        setup: !!app?.querySelector(':scope > .scr .setup-intro'),
        game: history.state?.pg === 'game' || !!app?.querySelector('.curtain'),
        sheet: !!document.querySelector('.sheet-scrim'),
    };
}
let waiting = null;
let toastEl = null;
let requested = false;
function sync() {
    const want = !!waiting && updateSafe(screenState());
    if (want && !toastEl) {
        void loadStyle('css/extras.css');
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'toast update-toast';
        b.append(icon('restart'), Object.assign(document.createElement('span'), { textContent: tr('pwa.update') }));
        b.addEventListener('click', () => { requested = true; waiting?.postMessage({ type: 'skip' }); b.disabled = true; });
        const region = document.createElement('div');
        region.className = 'toasts pwa-toasts';
        region.setAttribute('role', 'status');
        region.append(b);
        document.body.append(region);
        toastEl = region;
    }
    else if (!want && toastEl) {
        toastEl.remove();
        toastEl = null;
    }
}
function offer(w) {
    if (waiting === w)
        return;
    waiting = w;
    const app = document.getElementById('app');
    const mo = new MutationObserver(() => sync());
    if (app)
        mo.observe(app, { childList: true });
    mo.observe(document.body, { childList: true });
    window.addEventListener('popstate', () => setTimeout(sync, 0));
    sync();
}
export function registerSW() {
    const sw = navigator.serviceWorker;
    if (!sw || !window.isSecureContext)
        return;
    sw.addEventListener('controllerchange', () => { if (requested) {
        requested = false;
        location.reload();
    } });
    sw.register('sw.js').then((reg) => {
        const check = () => { if (reg.waiting && sw.controller)
            offer(reg.waiting); };
        check();
        reg.addEventListener('updatefound', () => {
            const w = reg.installing;
            w?.addEventListener('statechange', () => { if (w.state === 'installed')
                check(); });
        });
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible')
            reg.update().catch(() => undefined); });
    }).catch(() => undefined);
}
