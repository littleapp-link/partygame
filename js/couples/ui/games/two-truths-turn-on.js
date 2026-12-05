import { h, show, onLeave } from "../../../ui/dom.js";
import { handover } from "../../../ui/kit.js";
import { button } from "../../../ui/kit/controls.js";
import { screen } from "../../../ui/shell/layout.js";
import { twoTruthsTurnOn, TEXT_MAX } from "../../games/two-truths-turn-on/rules.js";
import { L, strings } from "../i18n.js";
import { cpRoom } from "../kit.js";
const s = strings({
    title: ['Two Truths and a Turn-On', '兩真一心動'],
    rounds: ['Rounds', '回合數目'],
    purpose: ['Private turn', '私人回合'],
    round: ['Round {n} of {total}', '第 {n} 回合，共 {total} 回合'],
    write: ['{name}, write three true things', '{name}，寫下三件真實的事'],
    writeHint: ['Two ordinary truths and one turn-on. Make them sound alike.', '兩件平常事和一件令你心動的事，語氣要相似。'],
    truth1: ['Truth 1', '真話一'],
    truth2: ['Truth 2', '真話二'],
    turnOn: ['Turn-on', '心動事'],
    idea: ['Need an idea?', '需要靈感嗎？'],
    another: ['Another idea', '換一個靈感'],
    submit: ['Hide and pass on', '收起並傳給對方'],
    guess: ['{name}, which one is the turn-on?', '{name}，哪一句是心動事？'],
    confirm: ['This one', '就是這句'],
    right: ['{name} guessed it and gets a point.', '{name} 猜中了，得一分。'],
    wrong: ['Not that one. {name} gets a point.', '不是這句。{name} 得一分。'],
    isTurnOn: ['Turn-on', '心動事'],
    picked: ['The guess', '所猜的一句'],
    next: ['Next', '下一步'],
    skip: ['Skip', '跳過'],
    end: ['Finish', '結束'],
    over: ['Final score', '最終分數'],
    wins: ['{name} wins', '{name} 勝出'],
    tie: ['A shared win', '兩人並列勝出'],
    score: ['{name}: {n}', '{name}：{n}'],
    again: ['Play again', '再玩一次'],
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
    id: 'two-truths-turn-on',
    help: [
        ['Take turns. Write two ordinary truths and one turn-on, then pass the device.', '輪流寫下兩件平常事和一件心動事，然後把裝置傳給對方。'],
        ['The partner guesses the turn-on. A correct guess scores for the guesser, otherwise for the writer.', '對方猜哪一句是心動事。猜中則猜的人得分，否則寫的人得分。'],
        ['Typed words are not filtered: stay within what you both agreed.', '自行輸入的內容不會經過篩選，請保持在雙方同意的範圍內。'],
    ],
    settings() {
        let rounds = 4;
        const el = h('fieldset', {}, h('legend', { text: s('rounds') }), ...[2, 4, 6].map((n) => h('label', { class: 'cp-check' }, h('input', { checked: n === rounds, attrs: { type: 'radio', name: 'cp-rounds', value: String(n) }, on: { change: () => { rounds = n; } } }), h('span', { text: String(n) }))));
        return { el, get: () => ({ rounds }) };
    },
    play(io) {
        const rounds = (io.settings.rounds ?? 4);
        const g = cpRoom(twoTruthsTurnOn, io, { ...io.limits, rounds });
        let draft = ['', '', ''];
        const act = (id, a) => { g.act(id, a); render(); };
        const skip = (id) => { draft = ['', '', '']; act(id, { type: 'skip' }); };
        const roundLine = (v) => h('p', { class: 'muted', text: s('round', { n: v.round, total: v.rounds }) });
        const skipButton = (id) => button(s('skip'), () => skip(id), { big: true, cls: 'cp-skip' });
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
        const write = () => {
            const id = g.view().author;
            const v = g.view(id);
            const send = button(s('submit'), () => {
                const [a, b, c] = draft;
                if (![a, b, c].every((t) => t.trim()))
                    return;
                draft = ['', '', ''];
                act(id, { type: 'submit', truths: [a, b], turnOn: c });
            }, { variant: 'primary', big: true, cls: 'cp-submit' });
            const check = () => { send.disabled = !draft.every((t) => t.trim()); };
            const fields = ['truth1', 'truth2', 'turnOn'].map((key, i) => {
                const input = h('input', { value: draft[i] ?? '', attrs: { type: 'text', maxlength: String(TEXT_MAX), autocomplete: 'off' },
                    on: { input: () => { draft[i] = input.value; check(); } } });
                return h('label', { class: 'cp-field' }, h('span', { text: s(key) }), input);
            });
            check();
            show(io.stage, wrapped({
                title: s('title'), layout: 'single', cls: 'cp-write',
                main: [roundLine(v), h('h2', { text: s('write', { name: g.nameOf(id) }) }), h('p', { class: 'muted', text: s('writeHint') }),
                    v.prompt ? h('div', { class: 'card stack cp-prompt' }, h('strong', { text: s('idea') }), h('p', { text: L([v.prompt.en, v.prompt.zhHant]) }), button(s('another'), () => { g.act(id, { type: 'inspire' }); write(); }, { cls: 'cp-inspire' })) : null,
                    ...fields],
                actions: [send, skipButton(id), endButton()],
            }));
            guard();
        };
        const guess = () => {
            const id = g.view().guesser;
            const v = g.view(id);
            let picked = null;
            const go = button(s('confirm'), () => { if (picked !== null)
                act(id, { type: 'guess', index: picked }); }, { variant: 'primary', big: true, disabled: true, cls: 'cp-confirm-guess' });
            show(io.stage, wrapped({
                title: s('title'), layout: 'single', cls: 'cp-guess',
                main: [roundLine(v), h('h2', { text: s('guess', { name: g.nameOf(id) }) }),
                    ...(v.statements ?? []).map((text, i) => h('label', { class: 'card cp-check' }, h('input', { attrs: { type: 'radio', name: 'cp-guess', value: String(i) }, on: { change: () => { picked = i; go.disabled = false; } } }), h('span', { text })))],
                actions: [go, skipButton(id), endButton()],
            }));
            guard();
        };
        const scores = (v) => h('p', { class: 'cp-scores', text: g.ids.map((id) => s('score', { name: g.nameOf(id), n: v.scores[id] ?? 0 })).join(' · ') });
        const render = () => {
            const v = g.view();
            if (v.phase === 'write' || v.phase === 'guess') {
                const who = v.phase === 'write' ? v.author : v.guesser;
                handover(io.stage, g.nameOf(who), v.phase === 'write' ? write : guess, { purpose: s('purpose') });
                return;
            }
            if (v.phase === 'reveal') {
                const hit = v.guessIndex === v.turnOnIndex;
                show(io.stage, wrapped({
                    title: s('title'), layout: 'single', cls: 'cp-reveal',
                    main: [roundLine(v), h('h2', { text: s(hit ? 'right' : 'wrong', { name: g.nameOf(hit ? v.guesser : v.author) }) }),
                        ...(v.statements ?? []).map((text, i) => h('div', { class: 'card stack' }, h('p', { text }), i === v.turnOnIndex ? h('strong', { text: s('isTurnOn') }) : null, i === v.guessIndex ? h('span', { class: 'muted', text: s('picked') }) : null)),
                        scores(v)],
                    actions: [button(s('next'), () => act(g.ids[0], { type: 'next' }), { variant: 'primary', big: true, cls: 'cp-next' }), endButton()],
                }));
                return;
            }
            io.save(null);
            const winners = v.winners ?? [];
            show(io.stage, wrapped({
                title: s('title'), layout: 'single', cls: 'cp-over',
                main: [h('h2', { text: s('over') }), h('p', { class: 'card cp-card', text: winners.length === 1 ? s('wins', { name: g.nameOf(winners[0]) }) : s('tie') }), scores(v)],
                actions: [button(s('again'), io.again, { variant: 'primary', big: true, cls: 'cp-again' }), button(s('back'), io.quit, { big: true, cls: 'cp-quit' })],
            }));
        };
        render();
        return {
            setLimits: (l) => {
                if (g.view().phase !== 'ended')
                    g.host({ type: 'setLimits', ...l });
                render();
            },
        };
    },
};
