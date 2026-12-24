import { h, show, onLeave } from "../../../ui/dom.js";
import { handover } from "../../../ui/kit.js";
import { button } from "../../../ui/kit/controls.js";
import { screen } from "../../../ui/shell/layout.js";
import { sheet } from "../../../ui/kit/sheet.js";
import { copyText } from "../../../ui/online/clip.js";
import { storySwap, LINE_MAX } from "../../games/story-swap/rules.js";
import { L, strings } from "../i18n.js";
import { ringsGlyph } from "../glyphs.js";
import { cpRoom } from "../kit.js";
const s = strings({
    title: ['Story Swap', '故事接力'],
    lines: ['Story length', '故事長度'],
    short: ['Short ({n} lines)', '短篇（{n}句）'],
    medium: ['Medium ({n} lines)', '中篇（{n}句）'],
    long: ['Long ({n} lines)', '長篇（{n}句）'],
    purpose: ['Private turn', '私人回合'],
    opener: ['{name}, here is the opening', '{name}，這是故事開頭'],
    noOpener: ['Begin the story however you like.', '你可以隨意開始這個故事。'],
    accept: ['Use this opening', '採用這個開頭'],
    line: ['Line {n} of {total}', '第{n}句，共{total}句'],
    previous: ['The line before', '上一句'],
    yours: ['Your line', '你的句子'],
    hintNear: ['Nearly there. Start bringing the story home.', '快要寫完了，開始為故事收尾吧。'],
    hintLast: ['Last line: end with a kiss, a cliffhanger or a promise.', '最後一句：以一個吻、一個懸念或一個承諾作結。'],
    submit: ['Hide and pass on', '收起並傳給對方'],
    skip: ['Skip', '跳過'],
    finish: ['Finish the story', '完成故事'],
    end: ['End', '結束'],
    done: ['Story done', '故事完成了'],
    sit: ['Sit together and read it aloud, one line at a time.', '請坐在一起，逐句朗讀。'],
    read: ['Read the story', '閱讀故事'],
    story: ['Your story', '你們的故事'],
    opening: ['Opening', '開頭'],
    next: ['Next line', '下一句'],
    theEnd: ['The end', '故事完結'],
    readAll: ['Read it all', '一次看全文'],
    readAgain: ['Read again', '再讀一次'],
    again: ['Another story', '再寫一個故事'],
    back: ['Back to couples games', '返回情侶遊戲'],
    lastChip: ['Last line', '最後一句'],
    sealIt: ['Seal the story', '為故事畫上句號'],
    endNote: ['You wrote this together.', '這是你們一起寫的故事。'],
    keep: ['Keep this story', '保存這個故事'],
    copied: ['Copied. Paste it wherever you like.', '已複製，可貼到任何地方。'],
    keepTitle: ['Your story as text', '故事全文'],
    keepManual: ['Copy this yourself: select the text below.', '請自行複製：選取下面的文字。'],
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
    noResume: true,
    settings() {
        let lines = 8;
        const label = (n) => s(n <= 6 ? 'short' : n <= 8 ? 'medium' : 'long', { n });
        const el = h('fieldset', {}, h('legend', { text: s('lines') }), ...[6, 8, 12].map((n) => h('label', { class: 'cp-check' }, h('input', { checked: n === lines, attrs: { type: 'radio', name: 'cp-lines', value: String(n) }, on: { change: () => { lines = n; } } }), h('span', { text: label(n) }))));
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
        const endButton = () => button(s('end'), () => act(g.ids[0], { type: 'end' }), { cls: 'cp-end' });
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
        const miniRow = (...b) => h('div', { class: 'cp-mini' }, ...b.filter((x) => x !== null));
        const progress = (done, total) => h('div', { class: 'cp-prog', attrs: { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(done) } }, h('span', { class: 'cp-prog-fill', attrs: { style: `width:${Math.round((done / total) * 100)}%` } }));
        const turn = () => {
            const id = g.view().writer;
            const v = g.view(id);
            const opener = v.opener ? L([v.opener.en, v.opener.zhHant]) : null;
            if (v.phase === 'opener') {
                show(io.stage, wrapped({
                    title: s('title'), layout: 'single', cls: 'cp-opener cp-fill',
                    main: [h('h2', { text: s('opener', { name: g.nameOf(id) }) }),
                        h('div', { class: 'card cp-card cp-flipin cp-opencard' }, h('span', { class: 'cp-chip-gold', text: s('opening') }), h('p', { class: 'cp-line', text: opener ?? s('noOpener') })),
                        miniRow(button(s('skip'), () => { g.act(id, { type: 'skip' }); turn(); }, { cls: 'cp-skip' }), endButton())],
                    actions: [button(s('accept'), () => { g.act(id, { type: 'accept' }); turn(); }, { variant: 'primary', big: true, cls: 'cp-accept' })],
                }));
                guard();
                return;
            }
            const before = v.previous ?? opener;
            const send = button(s(v.lineNumber >= v.totalLines ? 'sealIt' : 'submit'), () => {
                if (!draft.trim())
                    return;
                const text = draft;
                draft = '';
                act(id, { type: 'submit', text });
            }, { variant: 'primary', big: true, cls: 'cp-submit', disabled: !draft.trim() });
            const input = h('textarea', { value: draft, attrs: { rows: '3', maxlength: String(LINE_MAX), autocomplete: 'off' },
                on: { input: () => { draft = input.value; send.disabled = !draft.trim(); } } });
            const isLast = v.lineNumber >= v.totalLines;
            const hint = isLast ? s('hintLast') : v.lineNumber >= v.totalLines - 2 && v.totalLines > 6 ? s('hintNear') : null;
            show(io.stage, wrapped({
                title: s('title'), layout: 'single', cls: 'cp-write cp-ss-write',
                main: [h('div', { class: 'cp-step' }, h('span', { class: 'muted', text: s('line', { n: v.lineNumber, total: v.totalLines }) }), progress(v.lineNumber - 1, v.totalLines)),
                    h('h2', { text: s('previous') }), h('blockquote', { class: 'cp-quote cp-line', text: before ?? s('noOpener') }),
                    hint ? h('p', { class: `cp-hint cp-endhint${isLast ? ' cp-lastline' : ''}` }, isLast ? h('span', { class: 'cp-chip-gold', text: s('lastChip') }) : null, h('span', { text: hint })) : null,
                    h('label', { class: 'cp-field' }, h('span', { text: s('yours') }), input),
                    miniRow(button(s('skip'), () => { draft = ''; act(id, { type: 'pass' }); }, { cls: 'cp-skip' }), v.canFinish && !isLast ? button(s('finish'), () => { draft = ''; act(id, { type: 'finish' }); }, { cls: 'cp-finish' }) : null, isLast ? null : endButton())],
                actions: [send],
            }));
            guard();
        };
        const legend = () => h('div', { class: 'cp-legend', attrs: { 'aria-hidden': 'true' } }, ...g.ids.map((id, i) => h('span', { class: `cp-byname cp-by-${i}` }, h('span', { class: 'cp-byav', text: [...g.nameOf(id)][0]?.toUpperCase() ?? '' }), h('span', { class: 'cp-bynm', text: g.nameOf(id) }))));
        let page = 0;
        let all = false;
        const render = () => {
            const v = g.view();
            if (v.phase === 'ended')
                return io.quit();
            if (v.phase === 'opener' || v.phase === 'write') {
                page = 0;
                all = false;
                handover(io.stage, g.nameOf(v.writer), turn, { purpose: s('purpose') });
                return;
            }
            if (v.phase === 'ready') {
                show(io.stage, wrapped({
                    title: s('title'), layout: 'single', cls: 'cp-ready',
                    main: [h('div', { class: 'cp-donemark' }, ringsGlyph()), h('h2', { class: 'center', text: s('done') }), h('p', { class: 'center muted', text: s('sit') })],
                    actions: [button(s('read'), () => act(g.ids[0], { type: 'read' }), { variant: 'primary', big: true, cls: 'cp-read' })],
                }));
                return;
            }
            const story = v.story;
            const lines = story?.lines ?? [];
            const opener = story?.opener ? L([story.opener.en, story.opener.zhHant]) : null;
            const pages = [...(opener ? [{ by: null, text: opener }] : []), ...lines.map((l) => ({ by: l.by, text: l.text }))];
            const last = page >= pages.length - 1;
            const finalActions = [button(s('again'), () => act(g.ids[0], { type: 'again' }), { variant: 'primary', big: true, cls: 'cp-again' }),
                button(s('back'), io.quit, { big: true, cls: 'cp-quit' })];
            const storyText = () => pages.map((p) => p.text).join('\n');
            const keepStory = (b) => {
                void copyText(storyText()).then((ok) => {
                    if (ok) {
                        b.classList.add('cp-kept');
                        io.stage.querySelector('.cp-copied')?.remove();
                        const note = h('p', { class: 'muted center cp-copied', attrs: { role: 'status' }, text: s('copied') });
                        io.stage.querySelector('.cp-step')?.after(note);
                        window.setTimeout(() => note.remove(), 2000);
                        return;
                    }
                    const box = h('textarea', { value: storyText(), attrs: { readonly: '', rows: '8', 'aria-label': s('keepTitle') } });
                    sheet({ title: s('keepTitle'), body: [h('p', { class: 'muted', text: s('keepManual') }), box] });
                    box.focus();
                    box.select();
                });
            };
            const keepRow = (withAll) => {
                const keep = button(s('keep'), () => keepStory(keep), { big: true, cls: 'cp-keep-story' });
                return h('div', { class: `cp-endrow${withAll ? '' : ' cp-endrow-2'}` }, keep, withAll ? button(s('readAll'), () => { all = true; render(); }, { cls: 'cp-readall' }) : null, button(s('readAgain'), () => { page = 0; all = false; render(); }, { cls: 'cp-reread' }));
            };
            const endMoment = () => h('div', { class: 'cp-endmoment' }, h('div', { class: 'cp-donemark' }, ringsGlyph()), h('strong', { class: 'cp-theend cp-theend-big', text: s('theEnd') }), h('p', { class: 'muted center cp-endnote', text: s('endNote') }));
            if (all) {
                show(io.stage, wrapped({
                    title: s('title'), layout: 'stage', cls: 'cp-story cp-side cp-readall-screen', side: [legend()],
                    main: [h('h2', { text: s('story') }),
                        opener ? h('div', { class: 'card stack cp-opening' }, h('span', { class: 'cp-by', text: s('opening') }), h('p', { text: opener })) : null,
                        ...lines.map((line) => h('div', { class: `card stack cp-entry cp-by-${g.seatOf(line.by)}` }, h('span', { class: 'cp-by', text: g.nameOf(line.by) }), h('p', { text: line.text }))),
                        endMoment(), keepRow(false)],
                    actions: finalActions,
                }));
                return;
            }
            const cur = pages[page] ?? { by: null, text: '' };
            const lineNo = pages.slice(0, page + 1).filter((p) => p.by !== null).length;
            show(io.stage, wrapped({
                title: s('title'), layout: 'stage', side: [legend()], cls: `cp-story cp-side cp-paged${last ? ' cp-held' : ''}`,
                main: [h('div', { class: 'cp-step' }, h('span', { class: 'muted', text: cur.by === null ? s('opening') : s('line', { n: lineNo, total: lines.length }) }), progress(page + 1, pages.length)),
                    h('div', { class: `card cp-card cp-readcard cp-by-${cur.by === null ? 'open' : g.seatOf(cur.by)}`, attrs: { 'data-page': String(page) } }, h('span', { class: 'cp-by', text: cur.by === null ? s('opening') : g.nameOf(cur.by) }), h('p', { class: 'cp-readline', text: cur.text })),
                    last ? endMoment() : null,
                    last ? keepRow(true) : null],
                actions: last ? finalActions : [button(s('next'), () => { page += 1; render(); }, { variant: 'primary', big: true, cls: 'cp-next' })],
            }));
        };
        render();
        return { setLimits: (l) => { g.host({ type: 'setLimits', ...l }); render(); } };
    },
};
