import { h, onLeave, show } from "../../ui/dom.js";
import { handover } from "../../ui/kit.js";
import { button } from "../../ui/kit/controls.js";
import { combineConsent } from "../kit/consent-logic.js";
import { strings, L } from "./i18n.js";
import { readJson, writeJson, REMEMBER_KEY } from "./state.js";
const s = strings({
    purpose: ['Private choices', '私人選擇'],
    title: ['{name}, just for you', '{name}，只給你看'],
    heat: ['How warm tonight?', '今晚想要多火熱？'],
    heatNote: ['The game uses the lower of your two choices. Nobody is told who chose what.', '遊戲會採用兩人中較低的程度，不會透露誰選了甚麼。'],
    tags: ['Untick anything you would rather not do', '取消勾選你不想做的事'],
    remember: ['Remember my choices on this device (only if you both tick this)', '在此裝置記住我的選擇（兩人都勾選才會記住）'],
    in: ["I'm in", '我加入'],
    no: ['Not tonight', '今晚不了'],
});
const HEATS = [[1, ['Sweet', '甜蜜']], [2, ['Flirty', '調情']], [3, ['Spicy', '火辣']]];
export const TAG_LABELS = [
    ['undress', ['Undressing', '脫衣']], ['kiss', ['Kissing', '親吻']], ['massage', ['Massage', '按摩']], ['food', ['Food', '食物']],
    ['ice', ['Ice', '冰塊']], ['blindfold', ['Blindfold', '蒙眼']], ['tickle', ['Tickling', '搔癢']], ['dance', ['Dancing', '跳舞']],
    ['roleplay', ['Role play', '角色扮演']], ['outside-bedroom', ['Outside the bedroom', '睡房以外']],
];
export function consent(host, names, done, quit) {
    const saved = readJson(REMEMBER_KEY, 'local') ?? {};
    const key = (n) => `n:${n.trim().toLowerCase()}`;
    const isDefault = (n) => /^(partner [12]|伴侶[一二])$/i.test(n.trim());
    const named = !names.some(isDefault);
    const remembered = names.map((n) => (isDefault(n) ? undefined : saved[key(n)]));
    const choices = [];
    const keep = [];
    const step = (i) => handover(host, names[i], () => form(i), { purpose: s('purpose') });
    const form = (i) => {
        let heat = null;
        const go = button(s('in'), () => {
            if (!heat)
                return;
            choices[i] = { inGame: true, heat, offLimits: boxes.filter(([, b]) => !b.checked).map(([t]) => t) };
            keep[i] = remember.checked;
            if (i === 0)
                return step(1);
            const limits = combineConsent(choices[0], choices[1]);
            writeJson(REMEMBER_KEY, named && keep[0] && keep[1] ? Object.fromEntries(choices.map((c, k) => [key(names[k]), c.offLimits])) : null, 'local');
            if (limits)
                done(limits);
            else
                quit();
        }, { variant: 'primary', big: true, disabled: true });
        const radios = HEATS.map(([value, label]) => h('label', { class: 'cp-check' }, h('input', { attrs: { type: 'radio', name: 'cp-heat', value: String(value) }, on: { change: () => { heat = value; go.disabled = false; } } }), h('span', { text: L(label) })));
        const boxes = TAG_LABELS.map(([tag, label]) => {
            const box = h('input', { attrs: { type: 'checkbox', value: tag }, checked: !remembered[i]?.includes(tag) });
            return [tag, box, h('label', { class: 'cp-check' }, box, h('span', { text: L(label) }))];
        });
        const remember = h('input', { attrs: { type: 'checkbox' }, checked: !!remembered[i] });
        show(host, h('div', { class: 'scr scr-single cp-consent' }, h('h1', { class: 'title', text: s('title', { name: names[i] }), attrs: { tabindex: '-1', 'data-focus': '' } }), h('fieldset', {}, h('legend', { text: s('heat') }), ...radios, h('p', { class: 'muted', text: s('heatNote') })), h('fieldset', {}, h('legend', { text: s('tags') }), ...boxes.map((b) => b[2])), named ? h('label', { class: 'cp-check' }, remember, h('span', { text: s('remember') })) : null, h('div', { class: 'actbar' }, go, button(s('no'), quit, { variant: 'ghost', cls: 'cp-no' }))));
        const cover = () => step(i);
        const vis = () => { if (document.visibilityState === 'hidden')
            cover(); };
        const events = ['blur', 'pagehide', 'orientationchange'];
        events.forEach((n) => window.addEventListener(n, cover));
        document.addEventListener('visibilitychange', vis);
        onLeave(() => { events.forEach((n) => window.removeEventListener(n, cover)); document.removeEventListener('visibilitychange', vis); });
    };
    step(0);
}
