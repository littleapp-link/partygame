import { h } from "../dom.js";
import { tr } from "../prefs.js";
import { button } from "./controls.js";
import { icon } from "./icon.js";
import { announce } from "./live.js";
export function secretCard(render, o) {
    const el = h('div', { class: 'secret-card' });
    let hidden = false;
    const reveal = () => {
        hidden = false;
        el.classList.remove('covered');
        el.replaceChildren(h('div', { class: 'secret-inner anim-flip' }, h('div', { class: 'secret-body' }, render()), h('p', { class: 'secret-caption', text: o.caption })));
    };
    const cover = () => {
        if (hidden || !el.isConnected)
            return;
        hidden = true;
        el.classList.add('covered');
        const again = button(tr('secret.showAgain'), () => { reveal(); o.onShow?.(); }, { icon: 'eye' });
        el.replaceChildren(h('div', { class: 'secret-inner' }, h('div', { class: 'secret-cover' }, icon('lock'), h('span', { text: tr('secret.hidden') })), again));
        o.onCover?.();
        announce(tr('secret.coverLive'));
    };
    let born = false;
    const handle = () => {
        if (!el.isConnected) {
            if (born)
                detach();
            return;
        }
        born = true;
        cover();
    };
    const onVis = () => { if (document.visibilityState === 'hidden')
        handle(); };
    const mq = globalThis.matchMedia?.('(orientation: portrait)');
    function detach() {
        document.removeEventListener('visibilitychange', onVis);
        window.removeEventListener('pagehide', handle);
        window.removeEventListener('blur', handle);
        window.removeEventListener('orientationchange', handle);
        mq?.removeEventListener('change', handle);
    }
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', handle);
    window.addEventListener('blur', handle);
    window.addEventListener('orientationchange', handle);
    mq?.addEventListener('change', handle);
    queueMicrotask(() => { if (el.isConnected)
        born = true; });
    requestAnimationFrame(() => { if (el.isConnected)
        born = true; });
    reveal();
    return { el, cover, reveal, isHidden: () => hidden };
}
