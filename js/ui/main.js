import { applyPrefs, prefs, tr } from "./prefs.js";
import { loadLang } from "../i18n/index.js";
import { gameById } from "./games/registry.js";
import { home, resumeCard } from "./shell/home.js";
import { keepNames, setup } from "./shell/setup.js";
import { abandonSession, runGame } from "./shell/game.js";
import { clearResume, readResume, routeAction } from "./shell/resume.js";
import { toast } from "./kit/toast.js";
import { clearConfetti } from "./kit/confetti.js";
import { onlineRoute } from "./online/entry.js";
import { COUPLES } from "./build-info.js";
import { installTapSound } from "./sound.js";
import { inCp } from "./cp-route.js";
import { backGuard } from "./online/back-guard.js";
import { adoptBackendFromUrl } from "./online/link-backend.js";
const app = document.getElementById('app');
const toHome = () => { location.hash = '#/'; };
let pendingResume = null;
let seq = 0;
async function route() {
    if (backGuard(location.hash))
        return;
    const my = ++seq;
    applyPrefs();
    installTapSound();
    document.querySelectorAll('.sheet .sheet-head button').forEach((b) => b.click());
    abandonSession();
    clearConfetti();
    app.style.removeProperty('--g');
    if (await onlineRoute(app, location.hash, () => my === seq))
        return;
    if (my !== seq)
        return;
    if (COUPLES && inCp(location.hash)) {
        try {
            const mod = await import("../couples/ui/entry.js");
            if (my === seq)
                await mod.couplesRoute(app, location.hash, () => my === seq);
        }
        catch {
            toast(tr('play.error'));
            toHome();
        }
        return;
    }
    const page = /^#\/(about|privacy)$/.exec(location.hash);
    if (page) {
        const mod = await import("./shell/about.js");
        if (my === seq)
            (page[1] === 'about' ? mod.aboutPage : mod.privacyPage)(app);
        return;
    }
    const m = /^#\/g\/([\w-]+)$/.exec(location.hash);
    const meta = m ? gameById(m[1]) : undefined;
    if (meta?.ready)
        app.style.setProperty('--g', `var(${meta.colour})`);
    if (!meta || !meta.ready) {
        home(app, () => void route(), startResume);
        return;
    }
    app.setAttribute('aria-busy', 'true');
    let ui;
    try {
        ui = await meta.load();
    }
    catch {
        app.removeAttribute('aria-busy');
        toast(tr('play.error'));
        toHome();
        return;
    }
    app.removeAttribute('aria-busy');
    if (my !== seq)
        return;
    const r = readResume();
    const action = routeAction(meta.id, r, pendingResume);
    pendingResume = null;
    if (action === 'resume' && r) {
        keepNames(meta.id, r.names);
        runGame(app, { meta, ui, names: r.names, settings: r.settings, startSeat: r.startSeat, resume: r.data,
            onExit: () => setup(app, meta, ui, toHome), onHome: toHome });
        return;
    }
    if (action === 'offer') {
        setup(app, meta, ui, toHome, resumeCard(() => setup(app, meta, ui, toHome), startResume));
        return;
    }
    setup(app, meta, ui, toHome);
}
function startResume(gameId) {
    pendingResume = gameId;
    if (location.hash === `#/g/${gameId}`)
        void route();
    else
        location.hash = `#/g/${gameId}`;
}
const stale = readResume();
if (stale && !gameById(stale.gameId)?.ready)
    clearResume();
void loadLang(prefs.lang).catch(() => { prefs.lang = 'en'; }).then(() => {
    const linked = adoptBackendFromUrl(location, () => window.confirm(tr('online.backendReplace')));
    if (linked === 'saved')
        toast(tr('online.backendLinked'));
    else if (linked === 'bad')
        toast(tr('error.BAD_BACKEND_URL'));
    window.addEventListener('hashchange', () => void route());
    void route();
});
const startPwa = () => void import("./pwa.js").then((m) => m.registerSW()).catch(() => undefined);
if (document.readyState === 'complete')
    startPwa();
else
    window.addEventListener('load', startPwa, { once: true });
