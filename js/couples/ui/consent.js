import { h, onLeave, show } from "../../ui/dom.js";
import { handover } from "../../ui/kit.js";
import { button } from "../../ui/kit/controls.js";
import { applyMood, combineConsent, emptyPick } from "../kit/consent-logic.js";
import { strings, L } from "./i18n.js";
import { picks, readJson, writeJson, REMEMBER_KEY } from "./state.js";
const s = strings({
    purpose: ['Private choices', '私人選擇'],
    title: ['{name}, just for you', '{name}，只給你看'],
    heat: ['How warm tonight?', '今晚想要多火熱？'],
    heatNote: ['The game uses the lower of your two choices. Nobody is told who chose what.', '遊戲會採用兩人中較低的程度，不會透露誰選了甚麼。'],
    custom: ['Customise', '自訂內容'],
    topics: ['Every topic is on unless you switch it off under Customise.', '除非你在「自訂內容」中取消勾選，否則包括所有項目。'],
    level: ['Heat level', '火熱程度'],
    tags: ['Untick anything you would rather not do', '取消勾選你不想做的事'],
    remember: ['Remember what I switched off on this device (only if you both tick this)', '在此裝置記住我取消勾選的項目（兩人都勾選此選項才會記住）'],
    in: ["I'm in", '我加入'],
    no: ['Not tonight', '今晚不了'],
});
const HEATS = [[1, ['Sweet', '甜蜜']], [2, ['Flirty', '調情']], [3, ['Spicy', '火辣']]];
const MOODS = [
    ['fun', ['Just for fun', '純粹玩樂'], ['Sweet.', '甜蜜。']],
    ['date', ['Date night', '約會之夜'], ['Flirty.', '調情。']],
    ['sex', ['For sex', '性愛之夜'], ['Spicy.', '火辣。']],
    ['custom', ['Custom', '自訂'], ['Choose the heat and topics yourself.', '自行選擇火熱程度和項目。']],
];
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
    const remembered = names.map((n) => (!isDefault(n) && Array.isArray(saved[key(n)]) ? saved[key(n)] : null));
    const choices = [];
    const mine = [];
    const keep = [];
    const step = (i) => handover(host, names[i], () => form(i), { purpose: s('purpose') });
    const finish = () => {
        const limits = combineConsent(choices[0], choices[1]);
        names.forEach((n, i) => picks.set(key(n), mine[i]));
        writeJson(REMEMBER_KEY, named && keep[0] && keep[1] ? Object.fromEntries(names.map((n, i) => [key(n), mine[i].offLimits])) : null, 'local');
        show(host);
        if (limits)
            done(limits);
        else
            quit();
    };
    const form = (i) => {
        let pick = picks.get(key(names[i])) ?? emptyPick(remembered[i] ?? []);
        const go = button(s('in'), () => {
            if (!pick.heat)
                return;
            choices[i] = { inGame: true, heat: pick.heat, offLimits: pick.offLimits };
            mine[i] = pick;
            keep[i] = remember.checked;
            if (i === 0)
                step(1);
            else
                finish();
        }, { variant: 'primary', big: true });
        const radio = (name, value, change) => h('input', { attrs: { type: 'radio', name, value }, on: { change } });
        const moods = MOODS.map(([mood, label, note]) => {
            const input = radio('cp-mood', mood, () => {
                pick = applyMood(mood, pick);
                if (mood === 'custom')
                    more.open = true;
                sync();
            });
            return { mood, input, el: h('label', { class: 'card cp-check cp-mood' }, input, h('span', {}, h('strong', { text: L(label) }), h('span', { class: 'muted', text: L(note) }))) };
        });
        const adjust = (change) => { pick = { ...pick, ...change, mood: 'custom' }; sync(); };
        const heats = HEATS.map(([value, label]) => {
            const input = radio('cp-heat', String(value), () => adjust({ heat: value }));
            return { value, input, el: h('label', { class: 'cp-check' }, input, h('span', { text: L(label) })) };
        });
        const boxes = TAG_LABELS.map(([tag, label]) => {
            const input = h('input', { attrs: { type: 'checkbox', value: tag }, on: { change: () => adjust({ offLimits: boxes.filter((b) => !b.input.checked).map((b) => b.tag) }) } });
            return { tag, input, el: h('label', { class: 'cp-check' }, input, h('span', { text: L(label) })) };
        });
        const more = h('details', { class: 'cp-custom' }, h('summary', { text: s('custom') }), h('fieldset', {}, h('legend', { text: s('level') }), ...heats.map((x) => x.el)), h('fieldset', {}, h('legend', { text: s('tags') }), ...boxes.map((x) => x.el)));
        function sync() {
            moods.forEach((m) => { m.input.checked = m.mood === pick.mood; });
            heats.forEach((x) => { x.input.checked = x.value === pick.heat; });
            boxes.forEach((b) => { b.input.checked = !pick.offLimits.includes(b.tag); });
            go.disabled = !pick.heat;
        }
        more.open = pick.mood === 'custom' || pick.offLimits.length > 0;
        const remember = h('input', { attrs: { type: 'checkbox' }, checked: !!remembered[i] });
        sync();
        show(host, h('div', { class: 'scr scr-single cp-consent' }, h('h1', { class: 'title', text: s('title', { name: names[i] }), attrs: { tabindex: '-1', 'data-focus': '' } }), h('fieldset', { class: 'cp-moods' }, h('legend', { text: s('heat') }), ...moods.map((m) => m.el)), h('p', { class: 'muted', text: s('heatNote') }), h('p', { class: 'muted', text: s('topics') }), more, named ? h('label', { class: 'cp-check' }, remember, h('span', { text: s('remember') })) : null, h('div', { class: 'actbar' }, go, button(s('no'), quit, { variant: 'ghost', cls: 'cp-no' }))));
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
