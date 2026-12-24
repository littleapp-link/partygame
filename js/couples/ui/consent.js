import { COUPLES_MODE } from "../../ui/build-info.js";
import { h, show } from "../../ui/dom.js";
import { button } from "../../ui/kit/controls.js";
import { applyMood, combineConsent, emptyPick } from "../kit/consent-logic.js";
import { MOOD_HEAT } from "../kit/consent-logic.js";
import { ownEditor } from "./own-editor.js";
import { TAG_LABELS, TAG_MIN_HEAT } from "../kit/tag-labels.js";
import { ADULT_GLOSS, ADULT_HEATS, ADULT_MOODS, ADULT_TEXT } from "../kit/adult-labels.js";
import { strings, L } from "./i18n.js";
import { picks, readJson, writeJson, REMEMBER_KEY } from "./state.js";
const s = strings({
    ...ADULT_TEXT,
    title: ['Set tonight’s limits for both of you', '為你們兩人設定今晚的界線'],
    heat: ['How warm tonight?', '今晚想要多火熱？'],
    heatNote: ['These limits apply to both of you. Either of you can tap Cool down at any time, and every card can be skipped.', '這些界線適用於你們兩人。任何一方隨時可以按「降溫」，每張牌也可以跳過。'],
    custom: ['Fine-tune heat and topics', '微調火熱程度和項目'],
    customClean: ['Fine-tune topics', '微調項目'],
    topicsClean: ['Every topic is on unless you switch it off under Fine-tune topics.', '所有項目預設開啟，可在「微調項目」中取消勾選。'],
    heatNoteClean: ['These choices apply to both of you, and every card can be skipped.', '這些選擇適用於你們兩人，每張卡也可以跳過。'],
    topics: ['Every topic is on unless you switch it off under Fine-tune.', '除非你在「微調火熱程度和項目」中取消勾選，否則包括所有項目。'],
    level: ['Heat level', '火熱程度'],
    tags: ['Untick anything you would rather not do', '取消勾選你不想做的事'],
    remember: ['Remember the topics I switched off on this device', '在此裝置記住我已關閉的話題'],
    fromHeat: ['Appears from {heat}', '由{heat}起出現'],
    in: ["Let's play", '開始玩'],
    no: ['Not tonight', '今晚不了'],
});
const HEATS = [[1, ['Sweet', '甜蜜']], ...ADULT_HEATS];
export function tonightName(l) {
    if (l.own)
        return L(['Custom', '自訂']);
    const m = MOODS.find(([mood]) => mood !== 'custom' && MOOD_HEAT[mood] === l.heatCap);
    return m ? L(m[1]) : L(HEATS.find(([h]) => h === l.heatCap)?.[1] ?? ['Sweet', '甜蜜']);
}
const MOODS = [
    ['fun', ['Just for fun', '純粹玩樂'], ['Sweet.', '甜蜜。']],
    ...ADULT_MOODS,
    ['custom', ['Custom', '自訂'], ['Only the cards you type yourself. No heat level.', '只使用你自己輸入的卡牌，不設火熱程度。']],
];
export { TAG_LABELS };
export function consent(host, names, done, quit) {
    const saved = readJson(REMEMBER_KEY, 'local') ?? {};
    const KEY = 'host';
    const remembered = Array.isArray(saved[KEY]) ? saved[KEY] : null;
    let pick = picks.get(KEY) ?? emptyPick(remembered ?? []);
    if (COUPLES_MODE === 'clean' && !pick.heat)
        pick = { ...pick, mood: 'fun', heat: 1 };
    let sure = false;
    const go = button(s('in'), () => {
        if (!pick.heat || (pick.heat === 4 && !sure))
            return;
        picks.set(KEY, pick);
        if (pick.mood !== 'custom')
            writeJson(REMEMBER_KEY, remember.checked ? { [KEY]: pick.offLimits } : null, 'local');
        show(host);
        const limits = combineConsent({ inGame: true, heat: pick.heat, offLimits: pick.offLimits }, { inGame: true, heat: pick.heat, offLimits: pick.offLimits });
        const lines = pick.mood === 'custom' ? own.get() : undefined;
        if (limits)
            done(lines ? { ...limits, own: lines } : limits);
        else
            quit();
    }, { variant: 'primary', big: true });
    const radio = (name, value, change) => h('input', { attrs: { type: 'radio', name, value }, on: { change } });
    const reveal = (el) => el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const moods = MOODS.map(([mood, label, note]) => {
        const input = radio('cp-mood', mood, () => {
            pick = applyMood(mood, pick);
            sure = false;
            if (mood === 'hot')
                more.open = true;
            sync();
            if (mood === 'hot')
                reveal(confirm);
        });
        return { mood, input, el: h('label', { class: 'card cp-check cp-mood' }, input, h('span', {}, h('strong', { text: L(label) }), h('span', { class: 'muted', text: L(note) }))) };
    });
    const adjust = (change) => { pick = { ...pick, ...change, mood: 'tuned' }; sync(); };
    const heats = HEATS.map(([value, label]) => {
        const input = radio('cp-heat', String(value), () => {
            sure = false;
            adjust({ heat: value });
            if (value === 4)
                reveal(confirm);
        });
        return { value, input, el: h('label', { class: 'cp-check' }, input, h('span', { text: L(label) })) };
    });
    const boxes = TAG_LABELS.map(([tag, label]) => {
        const input = h('input', { attrs: { type: 'checkbox', value: tag }, on: { change: () => adjust({ offLimits: boxes.filter((b) => !b.input.checked).map((b) => b.tag) }) } });
        const hint = ADULT_GLOSS[tag];
        const gloss = hint ? L([hint[0], hint[1]]) : '';
        const min = TAG_MIN_HEAT[tag] ?? 1;
        const from = min > 1 ? s('fromHeat', { heat: L((HEATS.find(([v]) => v === min) ?? HEATS[0])[1]) }) : '';
        const note = [gloss, from].filter(Boolean).join(' ');
        return { tag, input, el: h('label', { class: 'cp-check' }, input, note ? h('span', { class: 'cp-tagtext' }, h('span', { text: L(label) }), h('small', { class: 'muted', text: note })) : h('span', { text: L(label) })) };
    });
    const keepBtn = button(s('heat4Keep'), () => { sure = true; sync(); }, { cls: 'cp-h4-keep' });
    const coolBtn = button(s('heat4Cool'), () => { sure = false; adjust({ heat: 3 }); }, { variant: 'ghost', cls: 'cp-h4-cool' });
    const confirm = h('div', { class: 'card cp-h4', attrs: { role: 'group', 'aria-label': s('heat4Title') } }, h('strong', { text: s('heat4Title') }), h('p', { class: 'muted', text: s('heat4Note') }), h('div', { class: 'row' }, keepBtn, coolBtn));
    const why = h('p', { class: 'muted cp-h4-why', text: s('heat4Why'), attrs: { role: 'status' } });
    const more = h('details', { class: 'cp-custom' }, h('summary', { text: s(COUPLES_MODE === 'clean' ? 'customClean' : 'custom') }), COUPLES_MODE === 'clean' || heats.length < 2 ? null : h('fieldset', {}, h('legend', { text: s('level') }), ...heats.map((x) => x.el), confirm), h('fieldset', {}, h('legend', { text: s('tags') }), ...boxes.map((x) => x.el)));
    const own = ownEditor();
    const topicsNote = h('p', { class: 'muted', text: s(COUPLES_MODE === 'clean' ? 'topicsClean' : 'topics') });
    function sync() {
        own.el.hidden = pick.mood !== 'custom';
        more.hidden = topicsNote.hidden = pick.mood === 'custom';
        moods.forEach((m) => { m.input.checked = m.mood === pick.mood; });
        heats.forEach((x) => { x.input.checked = x.value === pick.heat; });
        boxes.forEach((b) => { b.input.checked = !pick.offLimits.includes(b.tag); });
        if (pick.heat !== 4)
            sure = false;
        confirm.hidden = pick.heat !== 4;
        keepBtn.style.display = sure ? 'none' : '';
        go.disabled = !pick.heat || (pick.heat === 4 && !sure);
        why.hidden = !(pick.heat === 4 && !sure);
    }
    more.open = pick.mood === 'tuned' || pick.offLimits.length > 0;
    const remember = h('input', { attrs: { type: 'checkbox' }, checked: !!remembered });
    sync();
    void names;
    show(host, h('div', { class: 'scr scr-single cp-consent' }, h('h1', { class: 'title', text: s('title'), attrs: { tabindex: '-1', 'data-focus': '' } }), h('fieldset', { class: 'cp-moods' }, h('legend', { text: s('heat') }), ...moods.map((m) => m.el)), h('p', { class: 'muted', text: s(COUPLES_MODE === 'clean' ? 'heatNoteClean' : 'heatNote') }), topicsNote, more, own.el, h('label', { class: 'cp-check' }, remember, h('span', { text: s('remember') })), why, h('div', { class: 'actbar' }, go, button(s('no'), quit, { variant: 'ghost', cls: 'cp-no' }))));
}
