import { h, show } from "./dom.js";
import { tr } from "./prefs.js";
import { button, iconBtn } from "./kit/controls.js";
import { die } from "./kit/die.js";
import { mascot } from "./shell/mascot.js";
import { helpButton } from "./kit/help.js";
import { confirmLeave, isLeave } from "./shell/leave.js";
import { cue, quiet } from "./sound.js";
import { svgEl } from "./kit/icon.js";
import { clearLive } from "./kit/live.js";
const rings = () => svgEl('svg', { class: 'cp-glyph', viewBox: '0 0 64 40', 'aria-hidden': 'true', focusable: 'false', fill: 'none', stroke: 'currentColor', 'stroke-width': 3 }, svgEl('circle', { cx: 24, cy: 20, r: 14 }), svgEl('circle', { cx: 40, cy: 20, r: 14 }));
export { icon, svgEl, GAME_ICONS } from "./kit/icon.js";
export { button, iconBtn, card, tile, chip, playerPill, peg, stepper, clampStep } from "./kit/controls.js";
export { shapeSvg, playerColour, SHAPE_PATHS, SEAT_COLOURS } from "./kit/shapes.js";
export { die, pips } from "./kit/die.js";
export { sheet } from "./kit/sheet.js";
export { toast } from "./kit/toast.js";
export { timerRing, ringOffset } from "./kit/timer.js";
export { confetti, confettiPieces, clearConfetti } from "./kit/confetti.js";
export { mascot } from "./shell/mascot.js";
export { helpButton, openHelp, helpLines } from "./kit/help.js";
export { screen } from "./shell/layout.js";
export { onKey, onPrimary, onBack } from "./shell/keys.js";
export { secretCard } from "./kit/secret.js";
export { announce, clearLive } from "./kit/live.js";
export { coach, coachDone } from "./kit/coach.js";
export { buildUp, buildUpMs } from "./kit/buildup.js";
export { confirmLeave } from "./shell/leave.js";
export { showResults } from "./shell/results.js";
export { onLeave } from "./dom.js";
export { loadStyle } from "./kit/style.js";
export const btn = (label, onClick, cls = '') => h('button', { class: cls, text: label, attrs: { type: 'button' }, on: { click: onClick } });
export function topbar(title, onBack, backKey = 'common.back', opts = {}) {
    const spacer = () => h('span', { attrs: { 'aria-hidden': 'true' } });
    let back = spacer();
    if (onBack) {
        const exit = backKey === 'play.exit';
        const run = exit && !isLeave(onBack) ? () => confirmLeave(onBack) : onBack;
        back = iconBtn(exit ? 'close' : backKey === 'play.home' ? 'home' : 'back', tr(backKey), run, 'back');
        back.dataset.esc = '';
    }
    const rightKids = [opts.right ?? null, opts.help ? helpButton(opts.help) : null].filter((x) => x !== null);
    const right = rightKids.length ? h('div', { class: 'topbar-right' }, ...rightKids) : spacer();
    return h('div', { class: 'topbar' }, back, h('h1', { class: 'title', text: title, attrs: { tabindex: '-1', 'data-focus': '' } }), right);
}
export function handover(host, name, onReady, opts = {}) {
    const ready = button(tr('handover.ready', { name }), () => { cue('pass'); onReady(); }, { variant: 'primary', big: true, icon: 'eye', primaryKey: true });
    ready.disabled = true;
    setTimeout(() => { ready.disabled = false; if (ready.isConnected && !document.querySelector('.sheet-scrim'))
        ready.focus(); }, 450);
    const couples = quiet();
    if (couples)
        clearLive();
    show(host, h('div', { class: couples ? 'curtain cp-curtain' : 'curtain', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'curtain-who' } }, couples ? rings() : mascot('peek'), h('p', { class: 'pass', text: tr('common.passTo', { name }) }), h('div', { class: 'who', text: name, attrs: { id: 'curtain-who' } }), opts.purpose ? h('p', { class: 'purpose', text: opts.purpose }) : null, h('p', { class: 'hint', text: tr('handover.hint', { name }) }), ready));
}
export function confirmBar(label, question, onYes) {
    const box = h('div', { class: 'row' });
    const ask = () => {
        box.replaceChildren(h('span', { text: question }), btn(tr('common.yes'), onYes, 'danger'), btn(tr('common.cancel'), reset, 'ghost'));
        box.querySelector('button.ghost')?.focus();
    };
    const reset = () => box.replaceChildren(btn(label, ask, 'ghost'));
    reset();
    return box;
}
export const dieEl = (value, cls = '') => die(value, { cls });
