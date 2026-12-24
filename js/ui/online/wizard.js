import { COUPLES } from "../build-info.js";
import { couplesLook } from "./entry.js";
import { h, show } from "../dom.js";
import { tr } from "../prefs.js";
import { button } from "../kit/controls.js";
import { icon, svgEl } from "../kit/icon.js";
import { toast } from "../kit/toast.js";
import { screen } from "../shell/layout.js";
import { errorKey, testBackend, toApiError } from "../../net/api.js";
import { normalizeBackendUrl } from "../../net/room-link.js";
import { allowLocal, clearBackend, getBackend, setBackend } from "./store.js";
import { copyText } from "./clip.js";
function art(kind) {
    const p = (d, cls = '') => svgEl('path', { d, ...(cls ? { class: cls } : {}) });
    const shapes = {
        1: [svgEl('rect', { x: 8, y: 6, width: 32, height: 36, rx: 3 }), p('M8 16h32M8 26h32M8 34h32M20 6v36M30 6v36'), p('M34 2v8M30 6h8', 'acc')],
        2: [svgEl('rect', { x: 4, y: 8, width: 40, height: 32, rx: 4 }), p('M16 18l-6 6 6 6M32 18l6 6-6 6'), p('M27 15l-6 18', 'acc')],
        3: [svgEl('circle', { cx: 24, cy: 24, r: 18 }), p('M19 15l13 9-13 9z', 'acc')],
        4: [p('M24 6c8 6 10 16 6 26h-12C14 22 16 12 24 6z'), p('M18 32l-6 8 8-2M30 32l6 8-8-2'), svgEl('circle', { cx: 24, cy: 20, r: 3, class: 'acc' })],
        5: [p('M20 28a6 6 0 0 1 0-8l6-6a6 6 0 0 1 8 8l-3 3'), p('M28 20a6 6 0 0 1 0 8l-6 6a6 6 0 0 1-8-8l3-3'), p('M30 38l4 4 8-9', 'acc')],
    };
    return svgEl('svg', { class: 'on-art', viewBox: '0 0 48 48', 'aria-hidden': 'true', focusable: 'false' }, ...shapes[kind]);
}
let codeText = null;
const loadCode = () => (codeText ??= fetch('Code.gs', { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : null)).catch(() => null));
export function setupWizard(app) {
    const cp = COUPLES && /[?&]c=1(&|$)/.test(location.hash);
    if (cp)
        couplesLook();
    void loadCode();
    let code = null;
    void loadCode().then((c) => { code = c; });
    const codeBox = h('textarea', { attrs: { readonly: '', rows: '6', class: 'on-codebox', 'aria-label': tr('wizard.codeLabel'), hidden: '' } });
    const copy = async () => {
        const c = code ?? await loadCode();
        if (!c) {
            toast(tr('wizard.codeMissing'));
            return;
        }
        if (await copyText(c))
            toast(tr('wizard.copied'), { icon: 'check' });
        else {
            codeBox.value = c;
            codeBox.hidden = false;
            codeBox.focus();
            codeBox.select();
            toast(tr('wizard.copyManual'));
        }
    };
    const showCode = async () => {
        const c = code ?? await loadCode();
        if (!c) {
            toast(tr('wizard.codeMissing'));
            return;
        }
        codeBox.value = c;
        codeBox.hidden = false;
        codeBox.focus();
        codeBox.select();
    };
    const saved = getBackend();
    const url = h('input', { value: saved ?? '', attrs: { type: 'url', inputmode: 'url', autocomplete: 'off', spellcheck: 'false', class: 'on-url',
            placeholder: 'https://script.google.com/macros/s/…/exec', 'aria-describedby': 'on-url-msg' } });
    const msg = h('p', { class: 'err', attrs: { role: 'alert', id: 'on-url-msg' } });
    const okBox = h('div', { class: 'on-ok', attrs: { role: 'status' } });
    let busy = false;
    const test = button(tr('wizard.test'), () => void run(), { variant: 'primary', icon: 'wifi', cls: 'on-test' });
    async function run() {
        if (busy)
            return;
        msg.textContent = '';
        okBox.replaceChildren();
        const u = normalizeBackendUrl(url.value, { allowLocal: allowLocal() });
        if (!u) {
            msg.textContent = tr('error.BAD_BACKEND_URL') + ' ' + tr('wizard.urlShape');
            url.focus();
            return;
        }
        busy = true;
        test.disabled = true;
        msg.textContent = tr('wizard.testing');
        try {
            const d = await testBackend(u);
            setBackend(u);
            url.value = u;
            msg.textContent = '';
            okBox.replaceChildren(icon('check'), h('span', { text: tr('wizard.connected', { version: d.version }) }), button(tr('online.createTitle'), () => { location.hash = cp ? '#/online?c=1' : '#/online'; }, { variant: 'primary', icon: 'play', cls: 'on-go-create' }));
        }
        catch (e) {
            const code = toApiError(e).code;
            msg.textContent = tr(errorKey(code)) + (code === 'BAD_RESPONSE' || code === 'NETWORK' ? ' ' + tr('wizard.checkAccess') : '');
        }
        finally {
            busy = false;
            test.disabled = false;
        }
    }
    url.addEventListener('keydown', (e) => { if (e.key === 'Enter') {
        e.preventDefault();
        void run();
    } });
    const step = (n, ...extra) => h('li', { class: 'card on-step' }, art(n), h('div', { class: 'stack' }, h('h3', { text: tr(`wizard.s${n}.title`) }), h('p', { text: tr(`wizard.s${n}.body`) }), ...extra));
    const forget = saved ? button(tr('wizard.forget'), () => { clearBackend(); setupWizard(app); toast(tr('wizard.forgotten')); }, { variant: 'ghost', icon: 'trash' }) : null;
    show(app, screen({
        title: tr('wizard.title'), onBack: () => { location.hash = cp ? '#/online?c=1' : '#/help'; }, layout: 'single', cls: 'online-setup',
        main: [
            h('p', { text: tr('wizard.intro') }),
            h('ol', { class: 'on-steps' }, step(1, h('a', { class: 'btn', text: tr('wizard.openSheets'), attrs: { href: 'https://sheets.new', target: '_blank', rel: 'noopener noreferrer' } })), step(2, h('div', { class: 'row' }, button(tr('wizard.copy'), () => void copy(), { variant: 'primary', icon: 'copy', cls: 'on-copy-code' }), button(tr('wizard.showCode'), () => void showCode(), { variant: 'ghost', icon: 'eye' })), codeBox), step(3), step(4), step(5, h('label', { class: 'field' }, h('span', { text: tr('wizard.urlLabel') }), url), h('div', { class: 'row' }, test, forget), msg, okBox)),
            h('section', { class: 'card stack on-redeploy' }, h('h3', {}, icon('restart'), tr('wizard.updateTitle')), h('p', { text: tr('wizard.updateBody') })),
        ],
    }));
}
