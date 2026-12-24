import { h, show } from "../dom.js";
import { tr } from "../prefs.js";
import { button } from "../kit/controls.js";
import { icon } from "../kit/icon.js";
import { screen } from "../shell/layout.js";
import { helpLines } from "../kit/help.js";
export function helpPage(app) {
    let first = true;
    const sec = (ic, title, body) => {
        const d = h('details', { class: 'card stack help-sec' }, h('summary', {}, h('h2', {}, icon(ic), tr(title))), h('ul', { class: 'help-tips' }, ...helpLines(tr(body)).map((l) => h('li', { text: l }))));
        if (first) {
            d.open = true;
            first = false;
        }
        return d;
    };
    show(app, screen({
        title: tr('helpPage.title'), onBack: () => { location.hash = '#/'; }, backKey: 'play.home', layout: 'single', cls: 'online-help',
        main: [
            sec('users', 'helpPage.modesTitle', 'helpPage.modesBody'),
            sec('wifi', 'helpPage.onlineTitle', 'helpPage.onlineBody'),
            sec('lock', 'helpPage.privacyTitle', 'helpPage.privacyBody'),
            sec('restart', 'helpPage.updateTitle', 'helpPage.updateBody'),
        ],
        actions: [button(tr('online.setupStart'), () => { location.hash = '#/help/setup'; }, { variant: 'primary', big: true, icon: 'settings', cls: 'on-to-setup' })],
    }));
}
