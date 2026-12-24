import { h } from "../../ui/dom.js";
import { MOOD_HEAT } from "../kit/consent-logic.js";
import { ADULT_MOODS } from "../kit/adult-labels.js";
import { parseOwn } from "../kit/own.js";
import { L, strings } from "../ui/i18n.js";
import { readJson, OWN_KEY } from "../ui/state.js";
const s = strings({
    heat: ['How warm tonight?', '今晚想要多火熱？'],
    note: ['One choice for both of you. Either of you can tap Cool down at any time, and every card can be skipped.', '這是你們兩人共用的選擇。任何一方隨時可以按「降溫」，每張牌也可以跳過。'],
    fun: ['Just for fun', '純粹玩樂'],
    funNote: ['Sweet.', '甜蜜。'],
    own: ['Use the cards I typed under Custom on this phone', '使用我在此手機「自訂」中輸入的卡牌'],
});
export function limitsForm() {
    const moods = [['fun', [s('fun'), s('fun')], ['', '']], ...ADULT_MOODS.filter(([m]) => m !== 'hot')];
    let mood = 'fun';
    const stored = Object.fromEntries(Object.entries(readJson(OWN_KEY, 'local') ?? {}).map(([k, v]) => [k, typeof v === 'string' ? v.split('\n') : []]));
    const own = parseOwn(stored);
    const ownBox = h('input', { attrs: { type: 'checkbox' } });
    const el = h('div', { class: 'stack' }, moods.length < 2 ? null : h('fieldset', { class: 'cp-moods' }, h('legend', { text: s('heat') }), ...moods.map(([m, label, note]) => h('label', { class: 'card cp-check cp-mood' }, h('input', { checked: m === mood, attrs: { type: 'radio', name: 'cp-olmood', value: m }, on: { change: () => { mood = m; } } }), h('span', {}, h('strong', { text: m === 'fun' ? s('fun') : L(label) }), h('span', { class: 'muted', text: m === 'fun' ? s('funNote') : L(note) }))))), moods.length < 2 ? null : h('p', { class: 'muted', text: s('note') }), own ? h('label', { class: 'cp-check' }, ownBox, h('span', { text: s('own') })) : null);
    return {
        el,
        get: () => ({ heatCap: MOOD_HEAT[mood] ?? 1, offLimits: [], ...(own && ownBox.checked ? { own } : {}) }),
    };
}
