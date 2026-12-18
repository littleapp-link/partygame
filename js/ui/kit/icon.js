export const SVG_NS = 'http://www.w3.org/2000/svg';
export const SPRITE = 'icons.svg';
export function svgEl(tag, attrs = {}, ...kids) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs))
        el.setAttribute(k, String(v));
    el.append(...kids);
    return el;
}
export function icon(name, opts = {}) {
    const base = name.startsWith('g-') ? 'gi' : 'ic';
    const svg = svgEl('svg', { class: `${base} ${opts.cls ?? ''}`.trim(), focusable: 'false' }, svgEl('use', { href: `${SPRITE}#${name}` }));
    if (opts.label) {
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', opts.label);
    }
    else
        svg.setAttribute('aria-hidden', 'true');
    return svg;
}
export const GAME_ICONS = {
    'whos-the-spy': 'g-spy', 'code-breaker': 'g-code-breaker', 'liars-dice': 'g-liars-dice', dice: 'g-dice',
    charades: 'g-charades', 'fake-artist': 'g-fake-artist', 'draw-guess': 'g-draw-guess', 'doodle-chain': 'g-doodle-chain',
};
