import { h } from "../../ui/dom.js";
import { L, strings } from "../ui/i18n.js";
import { ADULT_TEXT } from "../kit/adult-labels.js";
import { animalPicker } from "./animal-ui.js";
const s = strings({
    title: ['Pick your animal', '選一隻動物'],
    privacy: ['The cards pass through the host\'s own Google Sheet for up to 6 hours. No real names are sent, only your animal.', '卡牌會經房主自己的 Google 試算表傳送，最多保留 6 小時。不會傳送真實姓名，只會傳送你的動物。'],
});
import { COUPLES_MODE } from "../../ui/build-info.js";
export function couplesJoinFields() {
    const taken = /[?&]a=([^&#]+)/.exec(location.hash)?.[1];
    const pick = animalPicker(undefined, taken ? decodeURIComponent(taken) : undefined);
    const ok = h('input', { attrs: { type: 'checkbox' } });
    return {
        ok,
        el: h('div', { class: 'stack' }, h('h2', { text: s('title') }), pick.el, h('p', { class: 'muted', text: s('privacy') }), ...(COUPLES_MODE === 'clean' ? [] : [h('label', { class: 'cp-check' }, ok, h('span', { text: L(ADULT_TEXT.adultsMe) }))])),
        error: L(ADULT_TEXT.adultsErr),
        name: () => (COUPLES_MODE === 'clean' || ok.checked ? pick.get() : null),
    };
}
