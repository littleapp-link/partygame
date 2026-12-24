import { h, onLeave } from "../dom.js";
import { icon } from "./icon.js";
let uid = 0;
export function peekHold(render, o) {
    const body = h('div', { class: 'secret-body peek-body' });
    const btn = h('button', { class: 'peek-btn', attrs: { type: 'button', 'aria-pressed': 'false' } }, icon('eye'), h('span', { text: o.label }));
    const el = h('div', { class: 'secret-card peek-card' }, h('div', { class: 'secret-inner' }, body, btn, h('p', { class: 'secret-caption', text: o.caption })));
    const cap = el.querySelector('.secret-caption');
    cap.id = `peek-cap-${++uid}`;
    btn.setAttribute('aria-describedby', cap.id);
    let open = false;
    const onVis = () => { if (document.visibilityState === 'hidden')
        hide(); };
    const onAny = () => hide();
    const attach = () => {
        document.addEventListener('visibilitychange', onVis);
        window.addEventListener('blur', onAny);
        window.addEventListener('pagehide', onAny);
        window.addEventListener('orientationchange', onAny);
    };
    const detach = () => {
        document.removeEventListener('visibilitychange', onVis);
        window.removeEventListener('blur', onAny);
        window.removeEventListener('pagehide', onAny);
        window.removeEventListener('orientationchange', onAny);
    };
    const show = () => {
        if (open || !el.isConnected)
            return;
        open = true;
        attach();
        onLeave(hide);
        body.replaceChildren(render());
        btn.setAttribute('aria-pressed', 'true');
        el.classList.add('peeking');
        o.onPeek?.();
    };
    function hide() {
        if (!open)
            return;
        open = false;
        detach();
        body.replaceChildren();
        btn.setAttribute('aria-pressed', 'false');
        el.classList.remove('peeking');
    }
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); btn.setPointerCapture?.(e.pointerId); show(); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave'])
        btn.addEventListener(t, hide);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    btn.addEventListener('keydown', (e) => {
        if (e.key !== ' ' && e.key !== 'Enter')
            return;
        e.preventDefault();
        e.stopPropagation();
        show();
    });
    btn.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        hide();
    } });
    btn.addEventListener('blur', hide);
    return { el, isOpen: () => open, hide };
}
