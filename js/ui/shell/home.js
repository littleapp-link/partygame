import { h, show } from "../dom.js";
import { tr } from "../prefs.js";
import { button, iconBtn, tile } from "../kit/controls.js";
import { icon } from "../kit/icon.js";
import { mascot } from "./mascot.js";
import { openSettings } from "./settings.js";
import { clearResume, readResume } from "./resume.js";
import { GAMES, gameById } from "../games/registry.js";
import { hasKey } from "../../i18n/index.js";
import { onlineCard } from "../online/entry.js";
import { adHost } from "../ad-host.js";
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
    const settingsBtn = iconBtn('settings', tr('shell.settings'), () => openSettings(rerender), 'settings-btn');
    show(app, h('div', { class: 'home' }, h('header', { class: 'home-hero' }, h('span', { class: 'hero-art anim-pop' }, mascot('wave')), h('div', {}, h('h1', { text: tr('app.title'), attrs: { tabindex: '-1', 'data-focus': '' } }), h('p', { text: tr('app.tagline') })), settingsBtn), resumeCard(rerender, onResume), h('section', { class: 'stack', attrs: { 'aria-labelledby': 'home-choose' } }, h('h2', { text: tr('home.choose'), attrs: { id: 'home-choose' } }), h('div', { class: 'tiles' }, ...GAMES.map((g) => g.ready ? tile({
        icon: g.icon,
        title: tr(g.titleKey),
        pitch: tr(pitchKey(g.id, g.descriptionKey)),
        meta: tr('home.playersRange', { min: g.min, max: g.max }),
        onClick: () => { location.hash = `#/g/${g.id}`; },
    }) : soonTile(g)))), onlineCard(), adHost('home')));
}
