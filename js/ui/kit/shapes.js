import { svgEl } from "./icon.js";
export const SHAPE_PATHS = [
    'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17z',
    'M12 3l9.5 17h-19z',
    'M4 4h16v16H4z',
    'M12 2.5l9.5 9.5-9.5 9.5L2.5 12z',
    'M12 2.5l2.9 6.2 6.6.7-5 4.5 1.4 6.6L12 17.2l-5.9 3.3 1.4-6.6-5-4.5 6.6-.7z',
    'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
    'M12 20.5C5 15 2.5 11.5 2.5 8.3a4.8 4.8 0 0 1 9.5-1 4.8 4.8 0 0 1 9.5 1c0 3.2-2.5 6.7-9.5 12.2z',
    'M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z',
    'M2.5 4h19L12 21z',
    'M14.5 2.5a9.5 9.5 0 1 0 7 15.6A8 8 0 0 1 14.5 2.5z',
];
export const SHAPE_COUNT = SHAPE_PATHS.length;
export const SEAT_COLOURS = 10;
export const playerColour = (i) => `var(--pc-${(((i % SEAT_COLOURS) + SEAT_COLOURS) % SEAT_COLOURS) + 1})`;
export function shapeSvg(i, colour = i, cls = '') {
    const k = ((i % SHAPE_COUNT) + SHAPE_COUNT) % SHAPE_COUNT;
    const svg = svgEl('svg', { viewBox: '0 0 24 24', class: `shape ${cls}`.trim(), 'aria-hidden': 'true', focusable: 'false' }, svgEl('path', { d: SHAPE_PATHS[k] }));
    svg.style.color = playerColour(colour);
    return svg;
}
