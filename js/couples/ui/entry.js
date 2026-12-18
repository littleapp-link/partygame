import { h, onLeave, show } from "../../ui/dom.js";
import { loadStyle } from "../../ui/kit/style.js";
import { button } from "../../ui/kit/controls.js";
import { icon } from "../../ui/kit/icon.js";
import { toast } from "../../ui/kit/toast.js";
import { clearLive } from "../../ui/kit/live.js";
import { tr } from "../../ui/prefs.js";
import { CP_HASH } from "../../ui/cp-route.js";
import { couplesGame, COUPLES_GAMES } from "../registry.js";
import { L, strings } from "./i18n.js";
import { bar, helpSheet, hideNow, rail } from "./kit.js";
import { consent } from "./consent.js";
import { enabled, isRedeemed, forgetCode, confirm, readJson, writeJson, readSetup, writeSetup, SESSION_KEY, NAMES_KEY } from "./state.js";
const s = strings({
    confirmTitle: ['Adults only', '只限成人'],
    confirmBody: ['These games are suggestive and meant for two consenting adults, playing together on one device. Nothing leaves the device unless you save your own cards to your Google Sheet.', '以下遊戲帶有挑逗內容，只供兩位自願參與的成年人在同一部裝置上一起玩。除非你把自訂卡牌儲存到自己的 Google 試算表，否則所有資料不會離開此裝置。'],
    confirmYes: ['We are both adults and want to see adult content', '我們都是成年人，並希望看到成人內容'],
    confirmNo: ['Go back', '返回'],
    hub: ['For two', '二人世界'],
    tonight: ['Tonight, {a} and {b}', '今晚，{a}和{b}'],
    names: ['Your names', '你們的名字'],
    partner1: ['Partner 1', '伴侶一'],
    partner2: ['Partner 2', '伴侶二'],
    same: ['Use two different names.', '請使用兩個不同的名字。'],
    start: ['Start', '開始'],
    next: ['Continue', '繼續'],
    once: ['Next, one of you sets the limits for both. You only do this once.', '接下來由其中一人為兩人設定界線，只需做一次。'],
    cooled: ['Cooled down one level.', '已降低一級。'],
    coolMin: ['Already at the gentlest level.', '已經是最溫和的程度。'],
    back: ['All couples games', '所有情侶遊戲'],
    resume: ['Resume {title}', '繼續《{title}》'],
});
export async function couplesRoute(app, hash, current) {
    if (!enabled() && !isRedeemed()) {
        location.replace(`${location.pathname}${location.search}#/`);
        return;
    }
    await Promise.all([loadStyle('couples/tokens.css'), loadStyle('couples/couples.css')]);
    if (!current())
        return;
    velvet();
    clearLive();
    document.title = tr('app.title');
    document.querySelectorAll('.sheet .sheet-head button').forEach((b) => b.click());
    app.inert = !!document.querySelector('.cp-pause');
    if (!enabled())
        return confirmAdults(app, () => void couplesRoute(app, hash, current));
    const again = () => void couplesRoute(app, location.hash, current);
    const done = readSetup();
    if (!done)
        return askNames(app, again);
    if (!done.limits)
        return privateSteps(app, done.names, again);
    const ready = { names: done.names, limits: done.limits };
    const meta = couplesGame(hash.replace(/^#\/p\/?/, '').replace(/\?.*$/, ''));
    if (!meta)
        return hub(app, ready);
    let ui;
    const before = app.firstElementChild;
    try {
        ui = await meta.load();
    }
    catch (e) {
        if (e instanceof Error && e.message === 'locked') {
            hideNow();
            return;
        }
        toast(tr('play.error'));
        location.hash = CP_HASH;
        return;
    }
    if (current() && app.firstElementChild === before)
        gameSetup(app, meta, ui, ready);
}
function askNames(app, then) {
    const prev = readJson(NAMES_KEY);
    const fields = [0, 1].map((i) => h('input', { value: prev?.[i] ?? '', attrs: { type: 'text', maxlength: '24', autocomplete: 'off', placeholder: s(i ? 'partner2' : 'partner1'), 'aria-label': s(i ? 'partner2' : 'partner1') } }));
    const msg = h('p', { class: 'err', attrs: { role: 'alert' } });
    const next = () => {
        const names = fields.map((f, i) => f.value.trim() || s(i ? 'partner2' : 'partner1'));
        if (names[0].toLowerCase() === names[1].toLowerCase()) {
            msg.textContent = s('same');
            return;
        }
        writeJson(NAMES_KEY, names);
        writeJson(SESSION_KEY, null);
        writeSetup({ names, limits: null });
        then();
    };
    show(app, bar(), h('div', { class: 'scr scr-single cp-names' }, h('h1', { class: 'title', text: s('names'), attrs: { tabindex: '-1', 'data-focus': '' } }), ...fields, msg, h('p', { class: 'muted', text: s('once') }), h('div', { class: 'actbar' }, button(s('next'), next, { variant: 'primary', big: true, cls: 'cp-continue', primaryKey: true }))));
}
function notTonight() {
    writeSetup(null);
    writeJson(SESSION_KEY, null);
    location.hash = '#/';
}
function choose(stage, names, done) {
    writeSetup({ names, limits: null });
    consent(stage, names, (limits) => { writeSetup({ names, limits }); done(limits); }, notTonight);
}
function privateSteps(app, names, then) {
    const stage = h('div', { class: 'cp-stage' });
    show(app, bar({ names }), stage);
    choose(stage, names, then);
}
function velvet() {
    const root = document.documentElement;
    root.setAttribute('data-palette', 'velvet');
    const bg = getComputedStyle(root).getPropertyValue('--c-bg').trim();
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.dataset.party ??= m.content; m.content = bg; });
}
function confirmAdults(app, then) {
    show(app, h('div', { class: 'scr scr-single cp-confirm' }, h('h1', { class: 'title', text: s('confirmTitle'), attrs: { tabindex: '-1', 'data-focus': '' } }), h('p', { text: s('confirmBody') }), h('div', { class: 'actbar' }, button(s('confirmYes'), () => { confirm(); then(); }, { variant: 'primary', big: true, cls: 'cp-yes' }), button(s('confirmNo'), hideNow, { big: true, cls: 'cp-no' }))));
    onLeave(forgetCode);
}
function hub(app, ready) {
    const stored = readJson(SESSION_KEY);
    const saved = stored && stored.names.join('\n') === ready.names.join('\n') ? stored : null;
    const savedMeta = saved ? couplesGame(saved.id) : undefined;
    const changeLimits = () => {
        history.replaceState(null, '', CP_HASH);
        privateSteps(app, ready.names, () => { const now = readSetup(); if (now?.limits)
            hub(app, { names: now.names, limits: now.limits }); });
    };
    show(app, bar({ names: ready.names, onLimits: changeLimits }), h('div', { class: 'scr scr-single cp-hub' }, h('h1', { class: 'title', text: s('hub'), attrs: { tabindex: '-1', 'data-focus': '' } }), h('p', { class: 'muted cp-sub', text: s('tonight', { a: ready.names[0], b: ready.names[1] }) }), savedMeta ? button(s('resume', { title: L(savedMeta.title) }), () => {
        const here = app.firstElementChild;
        void savedMeta.load().then((ui) => {
            const limits = readSetup()?.limits;
            if (here?.isConnected && limits)
                run(app, savedMeta, ui, saved, limits);
        }, () => toast(tr('play.error')));
    }, { variant: 'primary', big: true, cls: 'cp-resume' }) : null, ...COUPLES_GAMES.map((g) => h('a', { class: 'card cp-tile', attrs: { href: `${CP_HASH}/${g.code}`, 'data-game': g.id } }, icon(g.icon), h('span', {}, h('strong', { text: L(g.title) }), h('span', { class: 'muted', text: L(g.about) }))))));
}
function gameSetup(app, meta, ui, ready, form = ui.settings?.()) {
    const { names } = ready;
    const start = () => {
        const limits = readSetup()?.limits;
        if (!limits)
            return changeLimits();
        writeJson(SESSION_KEY, null);
        run(app, meta, ui, { v: 1, id: meta.id, names, limits, settings: form?.get() ?? {}, data: null }, limits);
    };
    function changeLimits() {
        privateSteps(app, names, () => { const now = readSetup(); if (now?.limits)
            gameSetup(app, meta, ui, { names, limits: now.limits }, form); });
    }
    show(app, bar({ names, onLimits: changeLimits, help: () => helpSheet(L(meta.title), ui.help) }), h('div', { class: 'scr scr-single cp-setup' }, h('h1', { class: 'title', text: L(meta.title), attrs: { tabindex: '-1', 'data-focus': '' } }), h('p', { class: 'muted', text: L(meta.about) }), form?.el, h('div', { class: 'actbar' }, button(s('start'), start, { variant: 'primary', big: true, cls: 'cp-start', primaryKey: true }), button(s('back'), () => { location.hash = CP_HASH; }, { variant: 'ghost', cls: 'cp-back' }))));
}
function run(app, meta, ui, saved, now) {
    let limits = now;
    const stage = h('div', { class: 'cp-stage' });
    let running = null;
    const save = (data) => {
        if (!stage.isConnected && data)
            return;
        writeJson(SESSION_KEY, data && !ui.noResume ? { ...saved, limits, data } : null);
    };
    const quit = () => {
        save(null);
        if (location.hash !== CP_HASH) {
            location.hash = CP_HASH;
            return;
        }
        hub(app, { names: saved.names, limits });
    };
    const mount = () => show(app, bar({
        names: saved.names,
        title: L(meta.title),
        help: () => helpSheet(L(meta.title), ui.help),
        onLimits: () => {
            window.dispatchEvent(new Event('blur'));
            choose(stage, saved.names, (l) => { limits = l; running?.setLimits(l); });
        },
        onCool: () => {
            if (limits.heatCap <= 1 && !limits.own) {
                toast(s('coolMin'));
                return;
            }
            const lower = { heatCap: Math.max(1, limits.heatCap - 1), offLimits: limits.offLimits };
            limits = lower;
            writeSetup({ names: saved.names, limits: lower });
            running?.setLimits(lower);
            toast(s('cooled'));
        },
    }), stage, rail(L(meta.title), saved.names, L(ui.help[0] ?? ['', ''])));
    mount();
    const io = {
        stage, names: saved.names, limits, settings: saved.settings, ...(saved.data ? { resume: saved.data } : {}),
        save, quit, again: () => run(app, meta, ui, { ...saved, limits, data: null }, limits),
    };
    try {
        running = ui.play(io);
        if (saved.data && JSON.stringify(saved.limits) !== JSON.stringify(limits))
            running.setLimits(limits);
    }
    catch {
        save(null);
        toast(tr('resume.failed'));
        quit();
    }
}
