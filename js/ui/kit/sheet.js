import { h } from "../dom.js";
import { tr } from "../prefs.js";
import { iconBtn } from "./controls.js";
const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
let seq = 0;
export function sheet(o) {
    const id = `sheet-t${++seq}`;
    const back = document.activeElement;
    const app = document.getElementById('app');
    const title = h('h2', { text: o.title, attrs: { id } });
    const body = h('div', { class: 'sheet-body' }, ...o.body);
    const box = h('section', { class: 'sheet', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id, tabindex: '-1' } }, h('div', { class: 'sheet-head' }, title, iconBtn('close', tr('shell.close'), () => close())), body, o.actions?.length ? h('div', { class: 'sheet-actions' }, ...o.actions) : null);
    const scrim = h('div', { class: 'sheet-scrim' }, box);
    scrim.addEventListener('click', (e) => { if (e.target === scrim)
        close(); });
    box.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            close();
            return;
        }
        if (e.key !== 'Tab')
            return;
        const f = [...box.querySelectorAll(FOCUSABLE)].filter((x) => x.getClientRects().length > 0);
        const first = f[0], last = f[f.length - 1];
        if (!first || !last)
            return;
        if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) {
            e.preventDefault();
            last.focus();
        }
        else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    });
    let open = true;
    function close() {
        if (!open)
            return;
        open = false;
        scrim.remove();
        if (app)
            app.inert = false;
        if (back?.isConnected)
            back.focus();
        else
            app?.focus();
        o.onClose?.();
    }
    document.body.append(scrim);
    if (app)
        app.inert = true;
    box.focus();
    return { el: box, body, setTitle: (t) => { title.textContent = t; }, close };
}
