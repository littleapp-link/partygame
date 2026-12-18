import { svgEl } from "../kit/icon.js";
const P = 'var(--c-primary)', ON = 'var(--c-on-primary)', GOLD = 'var(--c-gold)', ACC = 'var(--c-accent)', LINE = 'var(--c-line)';
export function mascot(pose = 'wave', cls = '') {
    const S = svgEl;
    const limb = (d, extra = {}) => S('path', { d, fill: 'none', stroke: P, 'stroke-width': 9, 'stroke-linecap': 'round', ...extra });
    const outline = pose === 'peek' ? { stroke: ON, 'stroke-width': 4 } : {};
    const kids = [
        S('ellipse', { cx: 60, cy: 113, rx: 32, ry: 4.5, fill: pose === 'peek' ? ON : LINE, opacity: pose === 'peek' ? .25 : 1 }),
        S('rect', { x: 38, y: 96, width: 16, height: 15, rx: 7, fill: ACC }),
        S('rect', { x: 66, y: 96, width: 16, height: 15, rx: 7, fill: ACC }),
    ];
    if (pose === 'wave')
        kids.push(limb('M24 66q-12 2-14 14'));
    kids.push(S('rect', { x: 18, y: 22, width: 84, height: 80, rx: 26, fill: P, ...outline }), S('rect', { x: 32, y: 29, width: 56, height: 7, rx: 3.5, fill: ON, opacity: .22 }), S('circle', { cx: 60, cy: 46, r: 5, fill: GOLD }), S('circle', { cx: 36, cy: 78, r: 5.5, fill: GOLD, opacity: .75 }), S('circle', { cx: 84, cy: 78, r: 5.5, fill: GOLD, opacity: .75 }));
    if (pose === 'wave') {
        kids.push(S('g', { class: 'm-eye' }, S('circle', { cx: 44, cy: 64, r: 9.5, fill: ON }), S('circle', { cx: 46, cy: 66, r: 4.5, fill: P })), S('g', { class: 'm-eye' }, S('circle', { cx: 76, cy: 64, r: 9.5, fill: ON }), S('circle', { cx: 78, cy: 66, r: 4.5, fill: P })), S('path', { d: 'M51 82q9 8 18 0', fill: 'none', stroke: ON, 'stroke-width': 4, 'stroke-linecap': 'round' }), limb('M97 62q14-6 13-22', { class: 'm-arm-r' }));
    }
    else {
        const paw = (cx) => [
            S('circle', { cx, cy: 62, r: 12.5, fill: ON }),
            S('path', { d: `M${cx - 5} 54v7M${cx} 52v8M${cx + 5} 54v7`, stroke: P, 'stroke-width': 2.5, 'stroke-linecap': 'round' }),
        ];
        kids.push(S('path', { d: 'M22 92q8-14 20-26M98 92q-8-14-20-26', fill: 'none', stroke: ON, 'stroke-width': 6, 'stroke-linecap': 'round' }), ...paw(42), ...paw(78), S('circle', { cx: 60, cy: 87, r: 4.5, fill: 'none', stroke: ON, 'stroke-width': 3.5 }));
    }
    return S('svg', { viewBox: '0 0 120 120', class: `mascot ${cls}`.trim(), 'aria-hidden': 'true', focusable: 'false' }, ...kids);
}
