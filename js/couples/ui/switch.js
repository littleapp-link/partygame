import { h } from "../../ui/dom.js";
import { button } from "../../ui/kit/controls.js";
import { strings } from "./i18n.js";
import { enabled, setEnabled, setHidden } from "./state.js";
const s = strings({
    title: ['Couples games (18+)', '情侶遊戲（18+）'],
    turnOn: ['Turn on', '開啟'],
    open: ['Open', '進入'],
    hide: ['Hide again', '重新隱藏'],
});
export function settingsRow(close, rebuild) {
    const go = () => { setHidden(false); close(); location.hash = '#/couples'; };
    return h('div', { class: 'opt-group', attrs: { role: 'group', 'aria-label': s('title') } }, h('h3', { text: s('title') }), h('div', { class: 'row' }, ...(enabled()
        ? [button(s('open'), go, { cls: 'cp-open' }), button(s('hide'), () => { setEnabled(false); rebuild(); }, { variant: 'ghost', cls: 'cp-off' })]
        : [button(s('turnOn'), go, { cls: 'cp-on' })])));
}
