import { h, show, onLeave } from "../../../ui/dom.js";
import { handover } from "../../../ui/kit.js";
import { button } from "../../../ui/kit/controls.js";
import { screen } from "../../../ui/shell/layout.js";
import { storySwap, LINE_MAX } from "../../games/story-swap/rules.js";
import { L, strings } from "../i18n.js";
import { cpRoom } from "../kit.js";
const s = strings({
    title: ['Story Swap', '故事接力'],
    lines: ['Lines to write', '要寫的句數'],
    purpose: ['Private turn', '私人回合'],
    opener: ['{name}, here is the opening', '{name}，這是故事開頭'],
    noOpener: ['Begin the story however you like.', '你可以隨意開始這個故事。'],
    accept: ['Use this opening', '採用這個開頭'],
    line: ['Line {n} of {total}', '第 {n} 句，共 {total} 句'],
    previous: ['The line before', '上一句'],
    yours: ['Your line', '你的句子'],
    submit: ['Hide and pass on', '收起並傳給對方'],
    skip: ['Skip', '跳過'],
    finish: ['Finish the story', '完成故事'],
    end: ['End', '結束'],
    done: ['Story done. Sit together.', '故事寫完了，請坐在一起。'],
    read: ['Read the story', '閱讀故事'],
    story: ['Your story', '你們的故事'],
    opening: ['Opening', '開頭'],
    again: ['Another story', '再寫一個故事'],
    back: ['Back to couples games', '返回情侶遊戲'],
});
function wrapped(o) {
    const el = screen(o);
    const acts = el.querySelector('.actbar');
    if (acts)
        acts.style.flexWrap = 'wrap';
    return el;
}
export const ui = {
    id: 'story-swap',
    help: [
        ['Take turns adding one line. You see only the line just before yours.', '輪流加寫一句，你只看到緊接着的上一句。'],
        ['When the story is complete, sit together and read all of it.', '故事完成後，坐在一起閱讀全文。'],
        ['Typed words are not filtered: stay within what you both agreed.', '自行輸入的內容不會經過篩選，請保持在雙方同意的範圍內。'],
    ],
    settings() {
        let lines = 8;
        const el = h('fieldset', {}, h('legend', { text: s('lines') }), ...[6, 8, 10, 12].map((n) => h('label', { class: 'cp-check' }, h('input', { checked: n === lines, attrs: { type: 'radio', name: 'cp-lines', value: String(n) }, on: { change: () => { lines = n; } } }), h('span', { text: String(n) }))));
        return { el, get: () => ({ lines }) };
    },
    play(io) {
        const lines = (io.settings.lines ?? 8);
        const g = cpRoom(storySwap, io, { ...io.limits, lines });
        let draft = '';
        const act = (id, a) => {
            g.act(id, a);
            if (g.view().phase === 'ended')
                return io.quit();
            render();
        };
        const endButton = () => button(s('end'), () => act(g.ids[0], { type: 'end' }), { variant: 'ghost', cls: 'cp-end' });
        const guard = () => {
            const cover = () => render();
            const vis = () => { if (document.visibilityState === 'hidden')
                render(); };
            const events = ['blur', 'pagehide', 'orientationchange'];
            for (const e of events)
                window.addEventListener(e, cover);
            document.addEventListener('visibilitychange', vis);
            onLeave(() => {
                for (const e of events)
                    window.removeEventListener(e, cover);
                document.removeEventListener('visibilitychange', vis);
            });
        };
        const turn = () => {
            const id = g.view().writer;
            const v = g.view(id);
            const opener = v.opener ? L([v.opener.en, v.opener.zhHant]) : null;
            if (v.phase === 'opener') {
                show(io.stage, wrapped({
                    title: s('title'), layout: 'single', cls: 'cp-opener',
                    main: [h('h2', { text: s('opener', { name: g.nameOf(id) }) }), h('p', { class: 'card cp-card cp-line', text: opener ?? s('noOpener') })],
                    actions: [button(s('accept'), () => { g.act(id, { type: 'accept' }); turn(); }, { variant: 'primary', big: true, cls: 'cp-accept' }),
                        button(s('skip'), () => { g.act(id, { type: 'skip' }); turn(); }, { big: true, cls: 'cp-skip' }),
                        endButton()],
                }));
                guard();
                return;
            }
            const before = v.previous ?? opener;
            const send = button(s('submit'), () => {
                if (!draft.trim())
                    return;
                const text = draft;
                draft = '';
                act(id, { type: 'submit', text });
            }, { variant: 'primary', big: true, cls: 'cp-submit', disabled: !draft.trim() });
            const input = h('textarea', { value: draft, attrs: { rows: '3', maxlength: String(LINE_MAX), autocomplete: 'off' },
                on: { input: () => { draft = input.value; send.disabled = !draft.trim(); } } });
            show(io.stage, wrapped({
                title: s('title'), layout: 'single', cls: 'cp-write',
                main: [h('p', { class: 'muted', text: s('line', { n: v.lineNumber, total: v.totalLines }) }),
                    h('h2', { text: s('previous') }), h('p', { class: 'card cp-card cp-line', text: before ?? s('noOpener') }),
                    h('label', { class: 'cp-field' }, h('span', { text: s('yours') }), input)],
                actions: [send,
                    button(s('skip'), () => { draft = ''; act(id, { type: 'pass' }); }, { big: true, cls: 'cp-skip' }),
                    v.canFinish ? button(s('finish'), () => { draft = ''; act(id, { type: 'finish' }); }, { big: true, cls: 'cp-finish' }) : null,
                    endButton()].filter((b) => b !== null),
            }));
            guard();
        };
        const render = () => {
            const v = g.view();
            if (v.phase === 'ended')
                return io.quit();
            if (v.phase === 'opener' || v.phase === 'write') {
                handover(io.stage, g.nameOf(v.writer), turn, { purpose: s('purpose') });
                return;
            }
            if (v.phase === 'ready') {
                show(io.stage, wrapped({
                    title: s('title'), layout: 'single', cls: 'cp-ready',
                    main: [h('h2', { text: s('done') })],
                    actions: [button(s('read'), () => act(g.ids[0], { type: 'read' }), { variant: 'primary', big: true, cls: 'cp-read' }), endButton()],
                }));
                return;
            }
            const story = v.story;
            show(io.stage, wrapped({
                title: s('title'), layout: 'single', cls: 'cp-story',
                main: [h('h2', { text: s('story') }),
                    story?.opener ? h('div', { class: 'card stack' }, h('span', { class: 'muted', text: s('opening') }), h('p', { text: L([story.opener.en, story.opener.zhHant]) })) : null,
                    ...(story?.lines ?? []).map((line) => h('div', { class: 'card stack cp-entry' }, h('span', { class: 'muted', text: g.nameOf(line.by) }), h('p', { text: line.text })))],
                actions: [button(s('again'), () => act(g.ids[0], { type: 'again' }), { variant: 'primary', big: true, cls: 'cp-again' }),
                    button(s('back'), io.quit, { big: true, cls: 'cp-quit' })],
            }));
        };
        render();
        return { setLimits: (l) => { g.host({ type: 'setLimits', ...l }); render(); } };
    },
};
