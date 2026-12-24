import { h } from "../../ui/dom.js";
import { button } from "../../ui/kit/controls.js";
import { tr } from "../../ui/prefs.js";
import { getBackend } from "../../ui/online/store.js";
import { errorKey, loadLines, saveLines, toApiError } from "../../net/api.js";
import { ownMax, parseLines, parseOwn } from "../kit/own.js";
import { COUPLES_GAMES } from "../registry.js";
import { L, strings } from "./i18n.js";
import { readJson, writeJson, OWN_KEY, OWN_CODE_KEY } from "./state.js";
const s = strings({
    title: ['Your own cards', '自訂卡牌'],
    note: ['One card per line. Games that draw cards use only the lines you type here. Leave a box empty and those games use their built-in Sweet cards. There is no heat level, so only write what you both agreed to. Cool down goes back to the built-in cards.', '每行一張卡。抽卡的遊戲只會使用你在這裡輸入的內容；留空的類別會使用內置的甜蜜卡。這裡沒有火熱程度，請只寫雙方同意的事。按「降溫」會改回內置卡牌。'],
    do: ['Things to do', '要做的事'],
    doNote: ['Forfeits, dares, minute challenges and both Spark Dice dice (actions and spots). The dice only use lines up to 40 characters and need at least 6.', '懲罰、大冒險、一分鐘挑戰，以及火花骰的動作和部位都會用這裡。骰子只會用不超過40字的內容，而且最少要有6行。'],
    questions: ['Questions', '問題'],
    questionsNote: ['Truths, prompts and story openers.', '真心話、題目和故事開頭。'],
    never: ['Never have I ever', '我從未'],
    neverNote: ['Used by Truth or Dare.', '用於真心話大冒險。'],
    ideas: ['Ideas to vote on', '供投票的主意'],
    ideasNote: ['The idea games where you both answer yes or no.', '雙方各自回答「想」或「不想」的主意遊戲。'],
    count: ['{n} lines, up to {max} characters each', '共{n}行，每行最多{max}字'],
    empty0: ['Empty: the built-in cards are used.', '留空：使用內置卡牌。'],
    sheet: ['Google Sheet', 'Google 試算表'],
    code: ['Sync code (8 characters or more)', '同步碼（最少8個字元）'],
    codeNote: ['Anyone with this code and your backend link can read these lines.', '任何人只要有此同步碼及你的後台連結，就能讀取這些內容。'],
    save: ['Save to Sheet', '儲存到試算表'],
    share: ['Copy share link', '複製分享連結'],
    shared: ['Link copied. Your partner opens it, then taps Load.', '已複製連結。對方開啟後按「從試算表載入」即可。'],
    shareFail: ['Could not copy. Long-press the address instead.', '無法複製。'],
    load: ['Load from Sheet', '從試算表載入'],
    setup: ['Set up your Google Sheet backend first.', '請先設定你的 Google 試算表後台。'],
    setupLink: ['Setup guide', '設定教學'],
    saved: ['Saved {n} lines.', '已儲存{n}行。'],
    loaded: ['Loaded from your Sheet.', '已從試算表載入。'],
    empty: ['Nothing is saved under this code.', '此同步碼沒有任何已儲存的內容。'],
    nothing: ['The text boxes are empty, so nothing was saved. Use Load to get your lines back.', '文字欄內未有內容，所以沒有儲存。如要取回內容，請按「從試算表載入」。'],
    busy: ['Working...', '處理中…'],
    old: ['Your Code.gs is out of date. Paste the new one and deploy a new version.', '你的 Code.gs 版本過舊，請貼上新版本並重新部署。'],
});
export function ownEditor() {
    const stored = parseOwn(Object.fromEntries(Object.entries(readJson(OWN_KEY, 'local') ?? {}).map(([k, v]) => [k, typeof v === 'string' ? v.split('\n') : []]))) ?? {};
    const names = [...new Set(COUPLES_GAMES.flatMap((m) => m.own ?? []))];
    const areas = new Map();
    const NOTE = { do: 'doNote', questions: 'questionsNote', never: 'neverNote', ideas: 'ideasNote' };
    const boxes = names.filter((n) => n in NOTE).map((list) => {
        const label = list;
        const area = h('textarea', { value: (stored[list] ?? []).join('\n'), attrs: { rows: '4', 'data-own': list, 'aria-label': s(label) } });
        const count = h('small', { class: 'muted' });
        const update = () => {
            const n = parseLines(area.value, list).length;
            count.textContent = n ? s('count', { n, max: ownMax(list) }) : s('empty0');
        };
        area.addEventListener('input', () => { update(); keep(); });
        areas.set(list, { area, update });
        return h('label', { class: 'stack' }, h('strong', { text: s(label) }), h('small', { class: 'muted', text: s(NOTE[list] ?? 'doNote') }), area, count);
    });
    function keep() { writeJson(OWN_KEY, Object.fromEntries([...areas].map(([l, a]) => [l, a.area.value])), 'local'); }
    const refresh = () => areas.forEach((a) => a.update());
    refresh();
    const lists = () => Object.fromEntries([...areas].map(([list, a]) => [list, parseLines(a.area.value, list)]));
    const status = h('p', { class: 'muted cp-own-status', attrs: { role: 'status' } });
    const url = getBackend();
    const code = h('input', { value: readJson(OWN_CODE_KEY, 'local') ?? '', attrs: { type: 'text', maxlength: '64', autocomplete: 'off', autocapitalize: 'off', 'aria-label': s('code'), placeholder: s('code') } });
    let busy = false;
    const sync = async (work) => {
        const key = code.value.trim();
        if (busy || !url)
            return;
        if (key.length < 8) {
            status.textContent = s('code');
            code.focus();
            return;
        }
        busy = true;
        status.textContent = s('busy');
        writeJson(OWN_CODE_KEY, key, 'local');
        try {
            status.textContent = await work(url, key);
        }
        catch (e) {
            const err = toApiError(e);
            status.textContent = err.raw === 'UNKNOWN_ACTION' ? s('old') : tr(errorKey(err.code));
        }
        busy = false;
    };
    const save = () => void sync(async (backend, key) => {
        if (!parseOwn(lists()))
            return s('nothing');
        return s('saved', { n: (await saveLines(backend, key, lists())).saved });
    });
    const load = () => void sync(async (backend, key) => {
        const got = parseOwn(await loadLines(backend, key));
        if (!got)
            return s('empty');
        areas.forEach((a, list) => { a.area.value = (got[list] ?? []).join('\n'); });
        refresh();
        keep();
        return s('loaded');
    });
    const share = () => {
        const key = code.value.trim();
        if (!url || key.length < 8) {
            status.textContent = s('code');
            code.focus();
            return;
        }
        const link = `${location.origin}${location.pathname}?backend=${encodeURIComponent(url)}&sync=${encodeURIComponent(key)}`;
        void import("../../ui/online/clip.js").then((m) => m.copyText(link)).then((ok) => { status.textContent = ok ? s('shared') : s('shareFail'); }, () => { status.textContent = s('shareFail'); });
    };
    const sheet = url
        ? [code, h('small', { class: 'muted', text: s('codeNote') }), h('div', { class: 'row' }, button(s('save'), save, { cls: 'cp-own-save' }), button(s('load'), load, { cls: 'cp-own-load' }), button(s('share'), share, { cls: 'cp-own-share' })), status]
        : [h('p', { class: 'muted', text: s('setup') }), h('a', { text: s('setupLink'), attrs: { href: '#/help/setup' } })];
    const el = h('fieldset', { class: 'stack cp-own' }, h('legend', { text: s('title') }), h('p', { class: 'muted', text: s('note') }), ...boxes, h('strong', { text: s('sheet') }), ...sheet);
    return { el, get: () => parseOwn(lists()) };
}
