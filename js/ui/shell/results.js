import { h, show } from "../dom.js";
import { tr } from "../prefs.js";
import { button, playerPill } from "../kit/controls.js";
import { icon } from "../kit/icon.js";
import { confetti } from "../kit/confetti.js";
import { announce } from "../kit/live.js";
import { screen } from "./layout.js";
import { adHost } from "../ad-host.js";
export const celebrateAfter = (delay, reduced) => (reduced ? 0 : Math.max(0, delay ?? 0));
const celebrated = new WeakSet();
export function showResults(host, o) {
    o.io.finished();
    const winners = o.winners ?? [];
    const headline = h('p', { class: 'res-headline', text: o.headline, attrs: { tabindex: '-1', 'data-focus': 'hero' } });
    const hero = h('section', { class: 'res-hero' }, winners.length ? icon('crown', { cls: 'res-crown' }) : null, winners.length ? h('div', { class: 'res-winners' }, ...winners.map((w) => playerPill(w.name, w.seat))) : null, headline, o.reason ? h('p', { class: 'muted', text: o.reason }) : null);
    const standings = o.standings?.length
        ? [h('ol', { class: 'standings' }, ...o.standings.map((s, i) => h('li', {}, h('span', { class: 'rank', text: String(i + 1) }), playerPill(s.name, s.seat), s.value ? h('span', { class: 'val', text: s.value }) : null)))]
        : undefined;
    show(host, screen({
        title: tr('results.title'), onBack: o.io.home, backKey: 'play.home', help: o.gameId, layout: o.layout ?? 'table', cls: o.cls,
        main: [hero, ...(o.reveal ?? []), adHost('results')],
        side: standings,
        actions: [
            button(tr('play.again'), o.io.again, { variant: 'primary', big: true, icon: 'restart' }),
            button(tr('play.changePlayers'), o.io.exit, { big: true, icon: 'users' }),
        ],
    }));
    headline.focus({ preventScroll: true });
    announce(o.headline);
    if (o.celebrate !== false && winners.length && !celebrated.has(o.io)) {
        celebrated.add(o.io);
        const wait = celebrateAfter(o.celebrateDelay, !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
        if (wait === 0)
            confetti(hero);
        else
            setTimeout(() => { if (hero.isConnected)
                confetti(hero); }, wait);
    }
}
