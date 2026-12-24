import { h } from "../../ui/dom.js";
import { COUPLES_GAMES } from "../registry.js";
import { COUPLES_MODE } from "../../ui/build-info.js";
import { enabled } from "../ui/state.js";
import { L, strings } from "../ui/i18n.js";
import { ADULT_TEXT } from "../kit/adult-labels.js";
import { animalPicker } from "./animal-ui.js";
const s = strings({
    title: ['Pick your animal', '選一隻動物'],
    privacy: ['Couples cards pass through the host\'s own Google Sheet for up to 6 hours. No real names are sent, only your animal.', '情侶卡牌會經房主自己的 Google 試算表傳送，最多保留 6 小時。不會傳送真實姓名，只會傳送你的動物。'],
});
export function couplesExtra() {
    if (!enabled())
        return null;
    const pick = animalPicker();
    const ok = h('input', { attrs: { type: 'checkbox', class: 'cp-adult' } });
    return {
        games: COUPLES_GAMES.filter((g) => g.online).map((g) => ({ id: `cp-${g.id}`, label: L(g.title) })),
        fields: h('div', { class: 'stack cp-online-fields' }, h('h2', { text: s('title') }), pick.el, h('p', { class: 'muted', text: s('privacy') }), ...(COUPLES_MODE === 'clean' ? [] : [h('label', { class: 'cp-check' }, ok, h('span', { text: L(ADULT_TEXT.adultsBoth) }))])),
        name: () => (COUPLES_MODE === 'clean' || ok.checked ? pick.get() : null),
        error: L(ADULT_TEXT.adultsErr),
    };
}
