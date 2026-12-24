import { h, show, onLeave } from "../dom.js";
import { tr } from "../prefs.js";
import { button, iconBtn } from "../kit/controls.js";
import { icon } from "../kit/icon.js";
import { mascot } from "./mascot.js";
import { openSettings } from "./settings.js";
import { clearResume, readResume } from "./resume.js";
import { GAMES, gameById } from "../games/registry.js";
import { hasKey } from "../../i18n/index.js";
import { onlineCard } from "../online/entry.js";
const KEY_LAST = 'pg.lastGame';
export function saveLastGame(id) {
    try {
        localStorage.setItem(KEY_LAST, id);
    }
    catch { }
}
function readLastGame() {
    try {
        return localStorage.getItem(KEY_LAST);
    }
    catch {
        return null;
    }
}
export function heroGame(last, games = GAMES, day) {
    const g = games.find((x) => x.id === last && x.ready);
    if (g)
        return { game: g, again: true };
    const ready = games.filter((x) => x.ready);
    if (day !== undefined && ready.length)
        return { game: ready[((day % ready.length) + ready.length) % ready.length], again: false };
    return { game: ready.find((x) => x.id === 'whos-the-spy') ?? ready[0], again: false };
}
const hue = (g) => `--g:var(${g.colour})`;
const gameIcon = (g, cls) => icon(g.icon, { cls });
const meta = (g) => tr('home.meta', { min: g.min, max: g.max, mins: g.mins });
const teaseKey = (g) => {
    const k = `home.tease.${g.titleKey.split('.')[1] ?? ''}`;
    return hasKey(k) ? k : g.descriptionKey;
};
const GROUPS = [
    { label: '2', lo: 2, hi: 2 }, { label: '3-4', lo: 3, hi: 4 }, { label: '5-8', lo: 5, hi: 8 }, { label: '9+', lo: 9, hi: 99 }
];
let group = null;
const fits = (g) => { const r = group === null ? null : GROUPS[group]; return !r || (g.min <= r.hi && g.max >= r.lo); };
const open = (g) => () => { location.hash = `#/g/${g.id}`; };
function heroCard(g, again) {
    return h('section', { class: 'quick-hero anim-tile-in', attrs: { style: hue(g), 'aria-labelledby': 'quick-t' } }, h('p', { class: 'quick-label' }, icon('bolt'), h('span', { text: tr(again ? 'home.quickAgain' : 'home.quick') })), h('h2', { text: tr(g.titleKey), attrs: { id: 'quick-t' } }), h('p', { class: 'quick-tease', text: tr(teaseKey(g)) }), h('p', { class: 'quick-meta', text: meta(g) }), gameIcon(g, 'quick-art anim-bob'), button(tr('home.play'), open(g), { icon: 'play', big: true, cls: 'quick-play', primaryKey: true }));
}
function tileMeta(g) {
    const parts = meta(g).split(' · ');
    if (parts.length !== 2)
        return h('span', { class: 'tile-meta', text: meta(g) });
    return h('span', { class: 'tile-meta', attrs: { 'aria-label': meta(g) } }, h('span', { text: parts[0] }), h('span', { class: 'tile-sep', attrs: { 'aria-hidden': 'true' }, text: ' · ' }), h('span', { text: parts[1] }));
}
function gameTile(g, i) {
    return h('button', { class: `card gamecard gtile anim-tile-in${fits(g) ? '' : ' nofit'}`, attrs: { type: 'button', style: `${hue(g)};--delay:calc(var(--dur-tap) * ${Math.min(i + 1, 8)})` }, on: { click: open(g) } }, gameIcon(g, 'gtile-art'), h('strong', { text: tr(g.titleKey) }), tileMeta(g), h('span', { class: 'tile-tease', text: tr(teaseKey(g)) }));
}
function howMany(rerender) {
    const pick = (i) => () => { group = i; rerender(); };
    return h('div', { class: 'how-many', attrs: { role: 'group', 'aria-labelledby': 'how-many-l' } }, h('span', { class: 'how-many-l', text: tr('home.howMany'), attrs: { id: 'how-many-l' } }), h('div', { class: 'row how-many-chips' }, ...GROUPS.map((x, i) => h('button', { class: `chip${group === i ? ' on' : ''}`, attrs: { type: 'button', 'aria-pressed': String(group === i) }, on: { click: pick(group === i ? null : i) } }, x.label)), h('button', { class: `chip${group === null ? ' on' : ''}`, attrs: { type: 'button', 'aria-pressed': String(group === null) }, on: { click: pick(null) } }, tr('home.anyCount'))));
}
function promises() {
    return h('ul', { class: 'promise-strip', attrs: { 'aria-label': tr('app.tagline') } }, ...[['check', 'home.p1'], ['hand', 'home.p2'], ['star', 'home.p3']].map(([ic, k]) => h('li', {}, icon(ic), h('span', { text: tr(k) }))));
}
function howItWorks() {
    return h('section', { class: 'how-works', attrs: { 'aria-labelledby': 'how-works-l' } }, h('h2', { text: tr('home.how'), attrs: { id: 'how-works-l' } }), h('ol', {}, ...[['play', 'home.how1'], ['users', 'home.how2'], ['hand', 'home.how3']].map(([ic, k], i) => h('li', {}, h('span', { class: 'how-n', text: String(i + 1) }), icon(ic), h('span', { text: tr(k) })))));
}
function bigScreen() {
    const go = () => { if (!document.fullscreenElement)
        void document.documentElement.requestFullscreen?.().catch(() => undefined); };
    const key = (e) => {
        if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target instanceof HTMLInputElement))
            go();
    };
    document.addEventListener('keydown', key);
    onLeave(() => document.removeEventListener('keydown', key));
    return h('button', { class: 'chip big-screen', attrs: { type: 'button' }, on: { click: go } }, icon('arrow-up'), h('span', { text: tr('home.bigScreen') }));
}
export function pitchKey(id, fallback) {
    const k = `shell.pitch.${id}`;
    return hasKey(k) ? k : fallback;
}
function soonTile(g) {
    return h('div', { class: 'card gamecard soon', attrs: { 'aria-disabled': 'true' } }, h('span', { class: 'tile-art' }, icon(g.icon)), h('strong', { text: tr(g.titleKey) }), h('span', { text: tr(pitchKey(g.id, g.descriptionKey)) }), h('span', { class: 'chip soon-chip' }, icon('timer'), tr('shell.comingSoon')));
}
export function resumeCard(onDiscard, onResume) {
    const r = readResume();
    const g = r ? gameById(r.gameId) : undefined;
    if (!r || !g || !g.ready)
        return null;
    return h('section', { class: 'card resume-card', attrs: { 'aria-labelledby': 'resume-t' } }, h('span', { class: 'tile-art' }, icon(g.icon)), h('div', { class: 'resume-text' }, h('h2', { text: tr('resume.title'), attrs: { id: 'resume-t' } }), h('p', { class: 'muted', text: tr('resume.meta', { game: tr(g.titleKey), count: r.names.length }) })), h('div', { class: 'resume-acts' }, button(tr('resume.resume'), () => onResume(g.id), { variant: 'primary', icon: 'play', primaryKey: true }), button(tr('resume.discard'), () => { clearResume(); onDiscard(); }, { variant: 'ghost' })));
}
export function home(app, rerender, onResume) {
    const base = heroGame(readLastGame(), GAMES, Math.floor(Date.now() / 86400000));
    const best = fits(base.game) ? base.game : GAMES.find((g) => g.ready && fits(g));
    const hero = best && best !== base.game ? { game: best, again: false } : base;
    const settingsBtn = iconBtn('settings', tr('shell.settings'), () => openSettings(rerender), 'settings-btn');
    show(app, h('div', { class: 'home' }, h('header', { class: 'home-hero' }, h('span', { class: 'hero-art anim-pop' }, mascot('wave')), h('div', {}, h('h1', { text: tr('app.title'), attrs: { tabindex: '-1', 'data-focus': '' } }), h('p', { class: 'tagline', text: tr('app.tagline') })), settingsBtn), resumeCard(rerender, onResume), h('div', { class: 'home-play' }, h('div', { class: 'stack home-lead' }, heroCard(hero.game, hero.again), howMany(rerender), promises(), bigScreen(), howItWorks()), h('section', { class: 'stack', attrs: { 'aria-labelledby': 'home-choose' } }, h('h2', { text: tr('home.allGames'), attrs: { id: 'home-choose' } }), h('div', { class: 'tiles gtiles' }, ...GAMES.filter((g) => g !== hero.game).map((g, i) => g.ready ? gameTile(g, i) : soonTile(g))))), onlineCard()));
}
