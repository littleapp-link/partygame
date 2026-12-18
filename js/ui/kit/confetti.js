import { h } from "../dom.js";
import { tr } from "../prefs.js";
import { icon } from "./icon.js";
import { shapeSvg } from "./shapes.js";
export const MAX_CONFETTI = 40;
export function confettiPieces(n, seed = 1) {
    let s = (seed >>> 0) || 1;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
    return Array.from({ length: Math.max(0, Math.min(MAX_CONFETTI, Math.floor(n))) }, (_, i) => ({
        x: Math.round(rnd() * 100), dx: Math.round((rnd() - .5) * 30), rot: Math.round(360 + rnd() * 720) * (rnd() < .5 ? -1 : 1),
        delay: Math.round(rnd() * 600), shape: i % 8, colour: Math.floor(rnd() * 8), size: .7 + Math.round(rnd() * 6) / 10,
    }));
}
export function clearConfetti() {
    for (const n of document.querySelectorAll('.confetti'))
        n.remove();
}
export function confetti(host, o = {}) {
    const badge = h('div', { class: 'confetti-badge', attrs: { role: 'status' } }, icon('trophy'), h('span', { text: o.label ?? tr('shell.celebrate') }));
    host.append(badge);
    const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced)
        return badge;
    const layer = h('div', { class: o.band ? 'confetti band' : 'confetti', attrs: { 'aria-hidden': 'true' } });
    if (o.band)
        layer.style.setProperty('--fall', `${Math.round(host.getBoundingClientRect().height)}px`);
    for (const p of confettiPieces(o.count ?? MAX_CONFETTI, Date.now())) {
        const piece = h('span', { class: 'confetti-piece' }, shapeSvg(p.shape, p.colour));
        piece.style.cssText = `left:${p.x}%;--dx:${p.dx}vw;--rot:${p.rot}deg;--delay:${p.delay}ms;scale:${p.size}`;
        layer.append(piece);
    }
    (o.band ? host : document.body).append(layer);
    setTimeout(() => layer.remove(), 4000);
    return badge;
}
