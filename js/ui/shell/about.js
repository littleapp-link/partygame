import { h, show } from "../dom.js";
import { tr } from "../prefs.js";
import { button } from "../kit/controls.js";
import { icon } from "../kit/icon.js";
import { helpLines } from "../kit/help.js";
import { loadStyle } from "../kit/style.js";
import { screen } from "./layout.js";
import { mascot } from "./mascot.js";
import { ADSENSE_CLIENT, BUILD, CONTACT_URL, VERSION } from "../build-info.js";
const toHome = () => { location.hash = '#/'; };
function sec(ic, title, ...body) {
    return h('section', { class: 'card stack about-sec' }, h('h2', {}, icon(ic), tr(title)), ...body);
}
const lines = (key) => h('ul', { class: 'help-tips' }, ...helpLines(tr(key)).map((l) => h('li', { text: l })));
const para = (key) => h('p', { text: tr(key) });
export function aboutPage(app) {
    void loadStyle('css/extras.css');
    show(app, screen({
        title: tr('about.title'), onBack: toHome, backKey: 'play.home', layout: 'single', cls: 'about-page',
        main: [
            h('section', { class: 'about-hero' }, mascot('wave'), h('div', {}, h('p', { class: 'about-name', text: tr('app.title') }), h('p', { class: 'muted about-version', text: tr('about.version', { version: VERSION, build: BUILD }) }))),
            para('about.body'),
            sec('star', 'about.originalTitle', para('about.original')),
            sec('lock', 'about.dataTitle', para('about.data'), h('p', {}, h('a', { text: tr('privacy.open'), attrs: { href: '#/privacy' } }))),
            CONTACT_URL ? h('p', {}, h('a', { text: tr('about.contact'), attrs: { href: CONTACT_URL, rel: 'noopener', target: '_blank' } })) : null,
        ],
        actions: [button(tr('play.home'), toHome, { icon: 'home', big: true })],
    }));
}
export function privacyPage(app) {
    void loadStyle('css/extras.css');
    const ads = !!ADSENSE_CLIENT;
    show(app, screen({
        title: tr('privacy.title'), onBack: toHome, backKey: 'play.home', layout: 'single', cls: 'about-page',
        main: [
            para('about.data'),
            sec('home', 'privacy.deviceTitle', lines('privacy.deviceBody')),
            sec('wifi', 'privacy.onlineTitle', lines('privacy.onlineBody'), h('p', {}, h('a', { text: tr('privacy.onlineMore'), attrs: { href: '#/help' } }))),
            sec('star', 'privacy.adsTitle', para(ads ? 'privacy.adsOn' : 'privacy.adsOff'), ads ? button(tr('privacy.adsChoice'), () => void import("../ads.js").then((m) => { m.resetConsent(); toHome(); location.reload(); }), { variant: 'ghost', cls: 'ads-reset' }) : null),
        ],
        actions: [button(tr('play.home'), toHome, { icon: 'home', big: true })],
    }));
}
