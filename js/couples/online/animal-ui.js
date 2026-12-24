import { h } from "../../ui/dom.js";
import { ANIMALS, animalByName } from "../kit/animals.js";
import { L } from "../ui/i18n.js";
export function animalArt(a, size = 48) {
    const span = h('span', { class: 'cp-animal', attrs: { 'aria-hidden': 'true' } });
    span.innerHTML = `<svg viewBox="0 0 48 48" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" focusable="false">${a.art}</svg>`;
    return span;
}
export function whoIs(name, size = 32, label = true) {
    const a = animalByName(name);
    return a ? h('span', { class: 'cp-who' }, animalArt(a, size), label ? h('span', { text: L([a.en, a.zh]) }) : null) : h('span', { class: 'cp-who', text: label ? name : '' });
}
export const shownName = (name) => { const a = animalByName(name); return a ? L([a.en, a.zh]) : name; };
export function animalPicker(initial, taken) {
    const free = ANIMALS.filter((a) => a.en !== taken);
    let pick = (free.find((a) => a === animalByName(initial ?? '')) ?? free[0] ?? ANIMALS[0]);
    const tiles = free.map((a) => {
        const input = h('input', { checked: a === pick, attrs: { type: 'radio', name: 'cp-animal', value: a.id }, on: { change: () => { pick = a; } } });
        return h('label', { class: 'card cp-animal-tile' }, input, animalArt(a, 56), h('span', { text: L([a.en, a.zh]) }));
    });
    return { el: h('div', { class: 'cp-animals', attrs: { role: 'radiogroup' } }, ...tiles), get: () => pick.en };
}
