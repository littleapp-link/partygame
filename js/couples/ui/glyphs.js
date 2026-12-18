import { h } from "../../ui/dom.js";
import { svgEl } from "../../ui/kit/icon.js";
const PATHS = {
    hand: ['M8 12V6.5a1.5 1.5 0 013 0V11', 'M11 11V4.5a1.5 1.5 0 013 0V11', 'M14 11V6a1.5 1.5 0 013 0v6', 'M17 12V9a1.5 1.5 0 013 0v6c0 4-3 7-7 7h-1c-3 0-5-2-6.500-4.500L3.500 14a1.500 1.500 0 012.500-1.500L8 15'],
    lips: ['M3 12c3-4.500 6-5 9-3 3-2 6-1.500 9 3-3 5-6 7-9 7s-6-2-9-7z', 'M3 12h18'],
    breath: ['M3 8c2-2.500 3 2.500 5 0s3 2.500 5 0 3 2.500 5 0', 'M5 13c2-2.500 3 2.500 5 0s3 2.500 5 0 3 2.500 5 0', 'M3 18c2-2.500 3 2.500 5 0s3 2.500 5 0'],
    eye: ['M2 12c3-5 7-7 10-7s7 2 10 7c-3 5-7 7-10 7s-7-2-10-7z', 'M12 9.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z'],
    drop: ['M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z'],
    trace: ['M4 20l1-4L16.500 4.500a2.100 2.100 0 013 3L8 19z', 'M14.500 6.500l3 3'],
    speech: ['M4 5h16v11H10l-5 4v-4H4z'],
    music: ['M9 18V5l11-2v13', 'M9 18a3 3 0 11-3-3 3 3 0 013 3z', 'M20 16a3 3 0 11-3-3 3 3 0 013 3z'],
    heart: ['M12 20s-8-4.500-8-10.500A4.500 4.500 0 0112 7a4.500 4.500 0 018 2.500C20 15.500 12 20 12 20z'],
    embrace: ['M4 20c0-6 3-9 8-9', 'M20 20c0-6-3-9-8-9', 'M12 11c-2-1.500-3-3-3-4.500a3 3 0 016-0.300', 'M12 11c2-1.500 3-3 3-4.500a3 3 0 00-6-0.300'],
    flame: ['M12 3c1 4 5 6 5 11a5 5 0 01-10 0c0-2 1-3.500 2-4.500 0 2 1 3 2 3 0-3-1-6 1-9.500z'],
    spark: ['M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3'],
};
export function actionGlyph(en) {
    const t = en.toLowerCase();
    const rules = [
        [/pull close|hold close/, 'embrace'], [/linger|would like to try/, 'flame'], [/slide/, 'hand'],
        [/kiss/, 'lips'], [/whisper|say something/, 'speech'], [/blow|breath/, 'breath'], [/eyes|look/, 'eye'],
        [/ice|cream|honey|chocolate|sauce|dab/, 'drop'], [/draw|trace|letter|word|paint/, 'trace'], [/dance|sway/, 'music'],
        [/stroke|massage|knead|rub|squeeze|tap|tickle|brush|cup|warm|touch|walk|run|glide|rest|slip|guide|hands/, 'hand'],
    ];
    return rules.find(([re]) => re.test(t))?.[1] ?? 'heart';
}
const ZONES = [
    [/forehead|cheek|ear\b|nose|chin|lips|jaw|temple/, [24, 8]],
    [/neck|throat/, [24, 15]], [/collarbone|shoulder/, [17, 17]],
    [/hand|palm|finger|knuckle|wrist/, [8, 33]], [/arm|elbow/, [12, 25]],
    [/knee/, [21, 40]], [/ankle|calf/, [21, 44]],
    [/waist|tummy|back|spine/, [24, 28]], [/hip/, [19, 33]],
];
export function areaZone(en) {
    const t = en.toLowerCase();
    return ZONES.find(([re]) => re.test(t))?.[1] ?? null;
}
const stroke = { fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
export function faceGlyph(die, en) {
    if (die === 'action') {
        const name = actionGlyph(en);
        return svgEl('svg', { class: 'cp-gl', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, ...PATHS[name].map((d) => svgEl('path', { d, ...stroke })));
    }
    const z = areaZone(en);
    const body = [svgEl('circle', { cx: 24, cy: 8, r: 5, ...stroke }), svgEl('path', { d: 'M16 17h16l2 12h-4l-1 17h-5l-1-12-1 12h-5l-1-17h-4z', ...stroke, 'stroke-width': 1.600 })];
    const mark = z ? svgEl('circle', { class: 'cp-zone', cx: z[0], cy: z[1], r: 4.500 }) : null;
    const svg = svgEl('svg', { class: 'cp-gl', viewBox: '0 0 48 48', 'aria-hidden': 'true', focusable: 'false' }, ...body);
    if (mark)
        svg.append(mark);
    else
        svg.append(...PATHS.spark.map((d) => svgEl('path', { d, ...stroke, transform: 'translate(12 12)' })));
    return svg;
}
export function ringsGlyph() {
    return svgEl('svg', { class: 'cp-rings', viewBox: '0 0 64 40', 'aria-hidden': 'true', focusable: 'false', fill: 'none', stroke: 'currentColor', 'stroke-width': 3 }, svgEl('circle', { cx: 24, cy: 20, r: 14 }), svgEl('circle', { cx: 40, cy: 20, r: 14 }));
}
export function seal(size) {
    const el = h('span', { class: 'cp-seal', attrs: { 'aria-hidden': 'true' } });
    el.innerHTML = `<svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.2" focusable="false"><circle cx="32" cy="32" r="28"/><circle cx="32" cy="32" r="21" opacity=".6"/><path d="M32 18l9 14-9 14-9-14z" fill="currentColor" stroke="none"/></svg>`;
    return el;
}
