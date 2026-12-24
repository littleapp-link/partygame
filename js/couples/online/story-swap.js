import { h } from "../../ui/dom.js";
import { button } from "../../ui/kit/controls.js";
import { LINE_MAX } from "../games/story-swap/rules.js";
import { L, strings } from "../ui/i18n.js";
import { limitsForm } from "./limits-form.js";
import { shownName, whoIs } from "./animal-ui.js";
import { choice, coupleGame, endedFrame, guarded, k } from "./kit.js";
const s = strings({
    title: ['Story Swap', '故事接力'],
    lines: ['Lines in the story', '故事行數'],
    linesN: ['{n} lines', '{n} 行'],
    line: ['Line {n} of {total}', '第 {n} / {total} 行'],
    opener: ['Opening', '開頭'],
    accept: ['Use this opening', '用這個開頭'],
    other: ['Another opening', '換一個開頭'],
    before: ['The line before', '上一行'],
    write: ['Your line', '你的一行'],
    send: ['Add line', '加入這一行'],
    pass: ['Pass', '跳過這回合'],
    finish: ['Finish the story', '完成故事'],
    ready: ['The story is ready. Read it together.', '故事完成了，一起讀出來吧。'],
    read: ['Read the story', '讀故事'],
    again: ['Another story', '再來一個故事'],
});
let draft = '';
const rules = await guarded(async () => (await import("../games/story-swap/rules.js")).storySwap);
export const online = coupleGame({
    id: 'cp-story-swap', plugin: rules, defaults: { heatCap: 1, offLimits: [], lines: 8 },
    noCool: true,
    settings: () => {
        const form = limitsForm();
        let lines = 8;
        return { el: h('div', { class: 'stack' }, form.el, choice('cp-lines', s('lines'), [6, 8, 10, 12], lines, (n) => s('linesN', { n }), (n) => { lines = n; })), get: () => ({ ...form.get(), lines }) };
    },
    actions: ['skip', 'accept', 'submit', 'pass', 'finish', 'read', 'again'],
    render(io, busy) {
        const v = io.view;
        if (v.phase === 'ended')
            return endedFrame(s('title'), io);
        const writer = v.players.find((p) => p.id === v.writer);
        const mine = v.writer === io.me;
        const head = h('h2', { class: 'center cp-who-line' }, whoIs(writer?.name ?? '', 36, false), h('span', { text: mine ? k('yourTurn') : k('theirTurn', { name: shownName(writer?.name ?? '') }) }));
        const opener = v.opener ? h('p', { class: 'card cp-card', text: `${s('opener')}: ${L([v.opener.en, v.opener.zhHant])}` }) : null;
        if (v.phase === 'opener') {
            return { title: s('title'), main: [head, opener], actions: mine ? [button(s('accept'), () => io.send({ type: 'accept' }), { variant: 'primary', big: true, cls: 'cp-accept', disabled: busy }), button(s('other'), () => io.send({ type: 'skip' }), { cls: 'cp-skip', disabled: busy })] : [] };
        }
        if (v.phase === 'write') {
            if (!mine)
                return { title: s('title'), main: [head, h('p', { class: 'center muted', text: s('line', { n: v.lineNumber, total: v.totalLines }) })], actions: [] };
            const box = h('textarea', { class: 'cp-line', attrs: { maxlength: String(LINE_MAX), rows: '3', 'aria-label': s('write') } });
            box.value = draft;
            box.addEventListener('input', () => { draft = box.value; });
            return { title: s('title'), main: [head, h('p', { class: 'center muted', text: s('line', { n: v.lineNumber, total: v.totalLines }) }), opener, v.previous ? h('p', { class: 'card cp-card', text: `${s('before')}: ${v.previous}` }) : null, h('label', { class: 'field' }, h('span', { text: s('write') }), box)],
                actions: [button(s('send'), () => { const t = box.value.trim(); if (t) {
                        draft = '';
                        io.send({ type: 'submit', text: t });
                    } }, { variant: 'primary', big: true, cls: 'cp-send', disabled: busy }),
                    button(s('pass'), () => io.send({ type: 'pass' }), { cls: 'cp-pass', disabled: busy }),
                    v.canFinish ? button(s('finish'), () => io.send({ type: 'finish' }), { variant: 'ghost', cls: 'cp-finish', disabled: busy }) : null] };
        }
        if (v.phase === 'ready')
            return { title: s('title'), main: [h('p', { class: 'center', text: s('ready') })], actions: [button(s('read'), () => io.send({ type: 'read' }), { variant: 'primary', big: true, cls: 'cp-read', disabled: busy })], cool: false };
        return { title: s('title'), speak: v.story?.lines.map((l) => l.text).join(' ') ?? '', cool: false,
            main: [v.story?.opener ? h('p', { class: 'card cp-card', text: L([v.story.opener.en, v.story.opener.zhHant]) }) : null, ...(v.story?.lines ?? []).map((l) => h('p', { class: 'card cp-card cp-story-line' }, whoIs(v.players.find((p) => p.id === l.by)?.name ?? '', 24), h('span', { text: ` ${l.text}` })))],
            actions: [button(s('again'), () => io.send({ type: 'again' }), { variant: 'primary', big: true, cls: 'cp-again', disabled: busy })] };
    },
});
