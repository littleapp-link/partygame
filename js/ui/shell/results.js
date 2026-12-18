import { h, show } from "../dom.js";
import { tr } from "../prefs.js";
import { button, playerPill } from "../kit/controls.js";
import { icon, GAME_ICONS } from "../kit/icon.js";
import { confetti, clearConfetti } from "../kit/confetti.js";
import { announce } from "../kit/live.js";
import { screen } from "./layout.js";
import { adHost } from "../ad-host.js";
import { cue } from "../sound.js";
import { leaders, standings as sessionRows } from "../../engine/session.js";
const AWARD_ICON = {
    'spy.bluffer': 'mask', 'spy.detective': 'eye', 'spy.suspect': 'laugh',
    'act.guesser': 'bolt', 'act.actor': 'laugh', 'act.passer': 'skip',
    'draw.eye': 'eye', 'draw.fast': 'bolt', 'draw.artist': 'pencil',
    'fake.slippery': 'mask', 'fake.eye': 'eye', 'fake.thief': 'hand',
    'liars.caller': 'flag', 'liars.bluffer': 'dice', 'doodle.stars': 'star',
};
export function awardsRecap(list, who) {
    const shown = (list ?? []).filter((a) => a.kind in AWARD_ICON);
    if (!shown.length)
        return null;
    return h('section', { class: 'card awards', attrs: { 'aria-label': tr('award.title') } }, h('h2', { class: 'aw-title', text: tr('award.title') }), h('ul', { class: 'aw-list' }, ...shown.map((a, i) => {
        const w = who(a.id);
        const li = h('li', { class: 'aw-card anim-pop' }, icon(AWARD_ICON[a.kind], { cls: 'aw-ic' }), h('div', { class: 'aw-txt' }, h('strong', { class: 'aw-name', text: tr(`award.${a.kind}`) }), h('span', { class: 'muted aw-d', text: tr(`award.${a.kind}.d`, { n: a.n }) })), playerPill(w.name, w.seat));
        li.style.setProperty('--delay', `calc(var(--dur-tap) * ${i + 2})`);
        return li;
    })));
}
export function scoreboard(s, seatOf) {
    const rows = sessionRows(s);
    const max = Math.max(1, ...rows.map((r) => r.points));
    const top = leaders(s);
    return h('section', { class: 'card scoreboard', attrs: { 'aria-label': tr('score.title') } }, h('h2', { class: 'sb-round', text: tr('score.round', { n: s.rounds }) }), top.length ? h('p', { class: 'muted sb-lead', text: top.length > 1 ? tr('score.tied') : tr('score.leader', { name: top[0] }) }) : null, h('ol', { class: 'sb-rows' }, ...rows.map((r, i) => {
        const bar = h('span', { class: 'sb-bar', attrs: { 'aria-hidden': 'true' } });
        bar.style.setProperty('--v', String(r.points / max));
        bar.style.setProperty('--delay', `calc(var(--dur-tap) * ${i})`);
        return h('li', { class: r.leader ? 'lead' : '' }, h('span', { class: 'rank', text: String(r.rank) }), r.leader ? icon('crown', { cls: 'sb-crown' }) : null, playerPill(r.name, seatOf(r.name)), h('span', { class: 'sb-track' }, bar), h('span', { class: 'val', text: String(r.points) }), r.gained > 0 ? h('span', { class: 'sb-gain anim-pop', text: `+${r.gained}` }) : null);
    })));
}
export const celebrateAfter = (delay, reduced) => (reduced ? 0 : Math.max(0, delay ?? 0));
const celebrated = new WeakSet();
export function showResults(host, o) {
    o.io.finished();
    const zero = o.zeroIsNoPoints !== false && !!o.score?.outcome && !!o.winners?.length && !Object.values(o.score.outcome.points).some((p) => p > 0);
    const winners = zero ? [] : o.winners ?? [];
    const text = zero ? tr('win.noPoints') : o.headline;
    const reason = zero ? undefined : o.reason;
    const headline = h('p', { class: 'res-headline', text, attrs: { tabindex: '-1', 'data-focus': 'hero' } });
    const gIcon = GAME_ICONS[o.gameId];
    const MAX = 4;
    const chips = winners.slice(0, MAX).map((w, i) => {
        const c = h('span', { class: 'res-win anim-win-pop' }, playerPill(w.name, w.seat), icon('medal', { cls: 'res-medal' }));
        c.style.setProperty('--delay', `calc(var(--dur-reveal) + var(--dur-tap) * ${i})`);
        return c;
    });
    if (winners.length > MAX)
        chips.push(h('span', { class: 'chip res-more', text: `+${winners.length - MAX}` }));
    const hero = h('section', { class: `res-hero res-band${winners.length ? ' won' : ''}` }, gIcon ? icon(gIcon, { cls: `res-gicon anim-pop${winners.length ? ' res-crown' : ''}` })
        : winners.length ? icon('crown', { cls: 'res-crown' }) : null, headline, ...(o.heroExtra ?? []), winners.length ? h('div', { class: 'res-winners' }, ...chips) : null, reason ? h('p', { class: 'muted', text: reason }) : null);
    const session = o.score?.outcome && o.io.score ? o.io.score(o.score.outcome, o.score.players) : null;
    const rowsNow = session ? sessionRows(session) : [];
    const same = o.board === 'distinct' && rowsNow.every((r) => r.points === rowsNow[0]?.points);
    const board = o.board !== false && !same && session && rowsNow.some((r) => r.points > 0) ? scoreboard(session, (name) => Math.max(0, o.io.names.indexOf(name))) : null;
    const standings = o.standings?.length
        ? [h('ol', { class: 'standings' }, ...o.standings.map((s, i) => h('li', {}, h('span', { class: 'rank', text: String(i + 1) }), playerPill(s.name, s.seat), s.value ? h('span', { class: 'val', text: s.value }) : null)))]
        : undefined;
    const recap = o.awards ? awardsRecap(o.awards.list, o.awards.who) : null;
    const off = (go) => () => { clearConfetti(); go(); };
    show(host, screen({
        title: tr('results.title'), onBack: off(o.io.home), backKey: 'play.home', help: o.gameId, layout: o.layout ?? 'table', cls: o.cls,
        main: [hero, ...(board ? [board] : []), ...(recap ? [recap] : []), ...(o.reveal ?? []), adHost('results')],
        side: standings,
        actions: [
            button(tr(session ? 'score.again' : 'play.again'), off(o.io.again), { variant: 'primary', big: true, icon: 'restart' }),
            button(tr('play.changePlayers'), off(o.io.exit), { big: true, icon: 'users' }),
        ],
    }));
    headline.focus({ preventScroll: true });
    announce(text);
    if (o.celebrate !== false && winners.length && !celebrated.has(o.io)) {
        celebrated.add(o.io);
        cue('win');
        const wait = celebrateAfter(o.celebrateDelay, !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
        if (wait === 0)
            confetti(hero, { band: o.confettiBand });
        else
            setTimeout(() => { if (hero.isConnected)
                confetti(hero, { band: o.confettiBand }); }, wait);
    }
}
