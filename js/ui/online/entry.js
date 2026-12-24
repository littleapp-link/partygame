import { h } from "../dom.js";
import { tr } from "../prefs.js";
import { button } from "../kit/controls.js";
import { loadStyle } from "../kit/style.js";
const ROUTE = /^#\/(online|help(?:\/setup)?|r\/[^/?]+\/[^/?]+)(?:\?.*)?$/;
let stopper = null;
export async function onlineRoute(app, hash, stillCurrent) {
    const m = ROUTE.exec(hash);
    stopper?.();
    stopper = null;
    if (!m)
        return false;
    const kind = m[1];
    app.setAttribute('aria-busy', 'true');
    try {
        await loadStyle('css/online.css');
        if (kind === 'online') {
            const mod = await import("./create.js");
            if (stillCurrent())
                mod.createRoomScreen(app);
        }
        else if (kind === 'help') {
            const mod = await import("./help.js");
            if (stillCurrent())
                mod.helpPage(app);
        }
        else if (kind === 'help/setup') {
            const mod = await import("./wizard.js");
            if (stillCurrent())
                mod.setupWizard(app);
        }
        else {
            const mod = await import("./room.js");
            if (stillCurrent()) {
                stopper = mod.stopRoom;
                await mod.openRoom(app);
            }
        }
    }
    finally {
        app.removeAttribute('aria-busy');
    }
    return true;
}
export function onlineCard(mode = 'party') {
    const cp = mode === 'couples';
    const rec = recentRoom(cp);
    return h('section', { class: 'card stack on-card', attrs: { 'aria-labelledby': 'on-card-t' } }, h('div', { class: 'resume-text' }, h('h2', { text: tr('mode.online.title'), attrs: { id: 'on-card-t' } }), h('p', { class: 'muted', text: tr(cp ? 'online.cpCardBody' : 'online.cardBody') })), h('div', { class: 'row on-card-acts' }, button(tr('online.createTitle'), () => { location.hash = cp ? '#/online?c=1' : '#/online'; }, { variant: 'primary', icon: 'plus', cls: 'on-create-entry' }), button(tr('online.joinRoom'), () => void import("./join-sheet.js").then((m) => m.openJoinSheet()), { icon: 'users', cls: 'on-join-entry' }), rec ? button(tr('online.rejoin', { code: rec.roomId }), () => {
        location.hash = `#/r/${rec.roomId}/${rec.joinToken}?b=${encodeURIComponent(rec.backendUrl)}${cp ? '&c=1' : ''}`;
    }, { variant: 'ghost', icon: 'restart', cls: 'on-rejoin' }) : null), h('p', { class: 'muted' }, h('a', { text: tr('online.howItWorks'), attrs: { href: '#/help' } })));
}
export function recentRoom(couples) {
    try {
        const list = JSON.parse(localStorage.getItem('partygame.rooms') ?? '[]');
        if (!Array.isArray(list))
            return null;
        const ok = list.filter((r) => !!r && typeof r === 'object' && /^[A-HJ-NP-Z2-9]{5}$/.test(String(r.roomId)) && typeof r.joinToken === 'string'
            && typeof r.backendUrl === 'string' && typeof r.at === 'number' && Date.now() - r.at <= 6 * 60 * 60 * 1000
            && String(r.game ?? '').startsWith('cp-') === couples);
        return ok.sort((a, b) => b.at - a.at)[0] ?? null;
    }
    catch {
        return null;
    }
}
export function couplesLook() {
    void loadStyle('couples/tokens.css');
    void loadStyle('couples/couples.css');
    const root = document.documentElement;
    root.setAttribute('data-palette', 'velvet');
    const bg = getComputedStyle(root).getPropertyValue('--c-bg').trim();
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.content = bg; });
}
