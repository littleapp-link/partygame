import { h } from "../dom.js";
import { PALETTES, THEMES, prefs, setLang, setPalette, setTheme, tr } from "../prefs.js";
import { button, chip } from "../kit/controls.js";
import { icon } from "../kit/icon.js";
import { sheet } from "../kit/sheet.js";
import { loadLang } from "../../i18n/index.js";
import { toast } from "../kit/toast.js";
import { COUPLES } from "../build-info.js";
import { setSound, soundOn } from "../sound.js";
const THEME_ICON = { auto: 'auto', light: 'sun', dark: 'moon' };
export function openSettings(onChange) {
    const group = (ic, title, ...kids) => h('div', { class: 'opt-group', attrs: { role: 'group', 'aria-label': title } }, h('h3', {}, icon(ic), title), ...kids);
    const swatch = (p) => {
        const on = prefs.palette === p;
        return h('button', { class: 'swatch', attrs: { type: 'button', 'aria-pressed': String(on) }, on: { click: () => apply(() => setPalette(p)) } }, h('span', { class: `sw sw-${p}`, attrs: { 'aria-hidden': 'true' } }, h('i'), h('i'), h('i'), on ? icon('check') : null), h('span', { text: tr(`palette.${p}`) }));
    };
    const build = () => [
        group('globe', tr('home.language'), h('div', { class: 'row' }, chip('English', { on: prefs.lang === 'en', onClick: () => pickLang('en') }), chip('繁體中文', { on: prefs.lang === 'zh-Hant', onClick: () => pickLang('zh-Hant') }))),
        group('palette', tr('shell.palette'), h('div', { class: 'swatches' }, ...PALETTES.map(swatch))),
        group('sun', tr('home.theme'), h('div', { class: 'row' }, ...THEMES.map((th) => chip(tr(`theme.${th}`), { on: prefs.theme === th, icon: THEME_ICON[th], onClick: () => apply(() => setTheme(th)) })))),
        group(soundOn() ? 'sound-on' : 'sound-off', tr('settings.sound'), h('div', { class: 'row' }, chip(tr('settings.soundOff'), { on: !soundOn(), icon: 'sound-off', onClick: () => apply(() => setSound(false)) }), chip(tr('settings.soundOn'), { on: soundOn(), icon: 'sound-on', onClick: () => apply(() => setSound(true)) }))),
        codeSlot(),
        backendSlot(),
        h('p', { class: 'muted desk-only', text: tr('shell.keys') }),
        button(tr('helpPage.open'), () => { s.close(); location.hash = '#/help'; }, { variant: 'ghost', icon: 'help', cls: 'settings-help' }),
        h('div', { class: 'row' }, button(tr('about.open'), () => { s.close(); location.hash = '#/about'; }, { variant: 'ghost', icon: 'star', cls: 'settings-about' }), button(tr('privacy.open'), () => { s.close(); location.hash = '#/privacy'; }, { variant: 'ghost', icon: 'lock', cls: 'settings-privacy' })),
    ];
    const s = sheet({ title: tr('shell.settings'), body: build() });
    function codeSlot() {
        const slot = h('div', { class: 'code-slot' });
        if (COUPLES)
            void import("../../couples/ui/redeem.js").then((m) => slot.append(m.redeemRow(() => s.close()))).catch(() => undefined);
        return slot;
    }
    function backendSlot() {
        const note = h('p', { class: 'muted', text: '' });
        void import("../online/store.js").then((m) => {
            const url = m.getBackend();
            note.textContent = tr(url ? 'settings.backendOn' : 'settings.backendOff');
            if (url)
                void import("../../net/api.js").then((a) => a.createRemoteBackend(url).ping()).then((d) => { if (note.isConnected)
                    note.textContent = `${tr('settings.backendOn')} ${tr('wizard.connected', { version: d.version })}`; }).catch(() => undefined);
        }).catch(() => undefined);
        return h('div', { class: 'opt-group backend-slot' }, button(tr('settings.backend'), () => { s.close(); location.hash = '#/help/setup'; }, { variant: 'ghost', icon: 'wifi', cls: 'settings-backend' }), note);
    }
    function pickLang(l) {
        loadLang(l).then(() => apply(() => setLang(l)), () => toast(tr('play.error')));
    }
    function apply(change) {
        const focusedIdx = [...s.el.querySelectorAll('button')].indexOf(document.activeElement);
        change();
        onChange();
        s.setTitle(tr('shell.settings'));
        s.body.replaceChildren(...build());
        s.el.querySelectorAll('button')[focusedIdx]?.focus();
    }
}
