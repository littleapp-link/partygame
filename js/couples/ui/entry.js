import { h, show } from "../../ui/dom.js";
import { loadStyle } from "../../ui/kit/style.js";
import { button } from "../../ui/kit/controls.js";
import { icon } from "../../ui/kit/icon.js";
import { toast } from "../../ui/kit/toast.js";
import { tr } from "../../ui/prefs.js";
import { couplesGame, COUPLES_GAMES } from "../registry.js";
import { L, strings } from "./i18n.js";
import { bar, helpSheet, hideNow } from "./kit.js";
import { consent } from "./consent.js";
import { enabled, setEnabled, isHidden, setHidden, readJson, writeJson, SESSION_KEY, NAMES_KEY } from "./state.js";
const s = strings({
    confirmTitle: ['Adults only', '只限成人'],
    confirmBody: ['These games are suggestive and meant for two consenting adults, playing together on one device. Nothing leaves the device.', '以下遊戲帶有挑逗內容，只供兩位自願參與的成年人在同一部裝置上一起玩。所有資料不會離開此裝置。'],
    confirmYes: ['We are both adults and want to see adult content', '我們都是成年人，並希望看到成人內容'],
    confirmNo: ['Go back', '返回'],
    hub: ['For two', '二人世界'],
    names: ['Your names', '你們的名字'],
    partner1: ['Partner 1', '伴侶一'],
    partner2: ['Partner 2', '伴侶二'],
    same: ['Use two different names.', '請使用兩個不同的名字。'],
    start: ['Start', '開始'],
    back: ['All couples games', '所有情侶遊戲'],
    resume: ['Resume {title}', '繼續《{title}》'],
});
export async function couplesRoute(app, hash, current) {
    await loadStyle('couples/couples.css');
    if (!current())
        return;
    document.documentElement.setAttribute('data-palette', 'night');
    document.title = tr('app.title');
    document.querySelectorAll('.sheet .sheet-head button').forEach((b) => b.click());
    app.inert = !!document.querySelector('.cp-pause');
    if (!enabled() || isHidden())
        return confirmAdults(app, () => void couplesRoute(app, hash, current));
    const meta = couplesGame(hash.replace(/^#\/couples\/?/, ''));
    if (!meta)
        return hub(app);
    let ui;
    try {
        ui = await meta.load();
    }
    catch {
        toast(tr('play.error'));
        location.hash = '#/couples';
        return;
    }
    if (current())
        setup(app, meta, ui);
}
function confirmAdults(app, then) {
    show(app, h('div', { class: 'scr scr-single cp-confirm' }, h('h1', { class: 'title', text: s('confirmTitle'), attrs: { tabindex: '-1', 'data-focus': '' } }), h('p', { text: s('confirmBody') }), h('div', { class: 'actbar' }, button(s('confirmYes'), () => { setEnabled(true); setHidden(false); then(); }, { variant: 'primary', big: true, cls: 'cp-yes' }), button(s('confirmNo'), hideNow, { big: true, cls: 'cp-no' }))));
}
function hub(app) {
    const saved = readJson(SESSION_KEY);
    const savedMeta = saved ? couplesGame(saved.id) : undefined;
    show(app, bar(), h('div', { class: 'scr scr-single cp-hub' }, h('h1', { class: 'title', text: s('hub'), attrs: { tabindex: '-1', 'data-focus': '' } }), savedMeta ? button(s('resume', { title: L(savedMeta.title) }), () => {
        const here = app.firstElementChild;
        void savedMeta.load().then((ui) => { if (here?.isConnected)
            run(app, savedMeta, ui, saved); }, () => toast(tr('play.error')));
    }, { variant: 'primary', big: true, cls: 'cp-resume' }) : null, ...COUPLES_GAMES.map((g) => h('a', { class: 'card cp-tile', attrs: { href: `#/couples/${g.id}`, 'data-game': g.id } }, icon(g.icon), h('span', {}, h('strong', { text: L(g.title) }), h('span', { class: 'muted', text: L(g.about) }))))));
}
function setup(app, meta, ui) {
    const prev = readJson(NAMES_KEY);
    const fields = [0, 1].map((i) => h('input', { value: prev?.[i] ?? '', attrs: { type: 'text', maxlength: '24', autocomplete: 'off', placeholder: s(i ? 'partner2' : 'partner1'), 'aria-label': s(i ? 'partner2' : 'partner1') } }));
    const form = ui.settings?.();
    const msg = h('p', { class: 'err', attrs: { role: 'alert' } });
    const start = () => {
        const names = fields.map((f, i) => f.value.trim() || s(i ? 'partner2' : 'partner1'));
        if (names[0].toLowerCase() === names[1].toLowerCase()) {
            msg.textContent = s('same');
            return;
        }
        writeJson(NAMES_KEY, names);
        writeJson(SESSION_KEY, null);
        const settings = form?.get() ?? {};
        const stage = h('div', { class: 'cp-stage' });
        show(app, bar(), stage);
        consent(stage, names, (limits) => run(app, meta, ui, { v: 1, id: meta.id, names, limits, settings, data: null }), () => { location.hash = '#/couples'; });
    };
    show(app, bar({ help: () => helpSheet(L(meta.title), ui.help) }), h('div', { class: 'scr scr-single cp-setup' }, h('h1', { class: 'title', text: L(meta.title), attrs: { tabindex: '-1', 'data-focus': '' } }), h('p', { class: 'muted', text: L(meta.about) }), h('h2', { text: s('names') }), ...fields, form?.el, msg, h('div', { class: 'actbar' }, button(s('start'), start, { variant: 'primary', big: true, cls: 'cp-start', primaryKey: true }), button(s('back'), () => { location.hash = '#/couples'; }, { variant: 'ghost', cls: 'cp-back' }))));
}
function run(app, meta, ui, saved) {
    let { limits } = saved;
    const stage = h('div', { class: 'cp-stage' });
    let running = null;
    const save = (data) => {
        if (!stage.isConnected && data)
            return;
        writeJson(SESSION_KEY, data && !ui.noResume ? { ...saved, limits, data } : null);
    };
    const quit = () => {
        save(null);
        if (location.hash === '#/couples')
            hub(app);
        else
            location.hash = '#/couples';
    };
    const mount = () => show(app, bar({
        names: saved.names,
        help: () => helpSheet(L(meta.title), ui.help),
        onLimits: () => {
            window.dispatchEvent(new Event('blur'));
            consent(stage, saved.names, (l) => { limits = l; running?.setLimits(l); }, quit);
        },
    }), stage);
    mount();
    const io = {
        stage, names: saved.names, limits, settings: saved.settings, ...(saved.data ? { resume: saved.data } : {}),
        save, quit, again: () => run(app, meta, ui, { ...saved, limits, data: null }),
    };
    try {
        running = ui.play(io);
    }
    catch {
        save(null);
        toast(tr('resume.failed'));
        quit();
    }
}
