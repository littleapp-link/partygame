import { h, show, onLeave } from "../../../ui/dom.js";
import { announce, handover } from "../../../ui/kit.js";
import { button } from "../../../ui/kit/controls.js";
import { screen } from "../../../ui/shell/layout.js";
import { twoTruthsTurnOn, TEXT_MAX } from "../../games/two-truths-turn-on/rules.js";
import { L, strings } from "../i18n.js";
import { cpRoom, winMoment } from "../kit.js";
const s = strings({
    title: ['Two Truths and a Turn-On', '兩真一心動'],
    rounds: ['Rounds', '回合數目'],
    purpose: ['Private turn', '私人回合'],
    round: ['Round {n} of {total}', '第{n}回合，共{total}回合'],
    write: ['{name}, write three true things', '{name}，寫下三件真實的事'],
    writeHint: ['Two ordinary truths and one turn-on. Make them sound alike.', '兩件平常事和一件令你心動的事，語氣要相似。'],
    truth1: ['Truth 1', '真話一'],
    truth2: ['Truth 2', '真話二'],
    turnOn: ['Turn-on', '心動事'],
    idea: ['Idea', '靈感'],
    another: ['Another idea', '換一個靈感'],
    submit: ['Hide and pass on', '收起並傳給對方'],
    guess: ['{name}, which one is the turn-on?', '{name}，哪一句是心動事？'],
    guessHint: ['Go with your gut. Only one of them is the turn-on.', '憑直覺選，只有一句是心動事。'],
    confirm: ['This one', '就是這句'],
    right: ['{name} guessed it and gets a point.', '{name}猜中了，得一分。'],
    wrong: ['Not that one. {name} gets a point.', '不是這句。{name}得一分。'],
    isTurnOn: ['Turn-on', '心動事'],
    picked: ['{name}\'s guess', '{name}所猜的一句'],
    next: ['Next', '下一步'],
    turnOver: ['Turn them over, one at a time', '逐句翻開來看'],
    tapNext: ['Tap to turn over the next one', '點一下翻開下一句'],
    tapLast: ['Tap for the turn-on', '點一下翻開心動事'],
    recapHit: ['Round {n}: {name} guessed it', '第{n}回合：{name}猜中了'],
    recapMiss: ['Round {n}: {name} kept the turn-on hidden', '第{n}回合：{name}的心動事沒有被猜中'],
    recap: ['Round by round', '逐回合回顧'],
    prizeFor: ["{name}'s prize", '{name}的獎賞'],
    prizeBody: ['Ask for one small treat. Skip is always free.', '提出一個小小心願。隨時可以跳過。'],
    prizeDraw: ['Tap to draw a treat', '點一下抽出一個小獎賞'],
    prizeAgain: ['Draw another', '再抽一個'],
    treatHug: ['A long hug', '長長的擁抱'],
    treatDance: ['A slow dance', '一支慢舞'],
    treatRub: ['A shoulder rub', '肩膊按摩'],
    treatTea: ['Breakfast in bed, your choice', '床上早餐，由你決定'],
    tieTitle: ['Swap a kiss', '交換一個吻'],
    tieBody: ['Nobody lost. Swap a kiss, or a long hug if you prefer.', '沒有輸家。交換一個吻，或者改為擁抱也可以。'],
    skip: ['Skip', '跳過'],
    end: ['Finish', '結束'],
    over: ['Final score', '最終分數'],
    wins: ['{name} wins', '{name}勝出'],
    level: ['Level on points', '兩人同分'],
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
    noResume: true,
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
        const skipButton = (id) => button(s('skip'), () => skip(id), { variant: 'ghost', cls: 'cp-skip' });
        const endButton = () => button(s('end'), () => act(g.ids[0], { type: 'end' }), { variant: 'ghost', cls: 'cp-end' });
        const miniRow = (...b) => h('div', { class: 'cp-mini' }, ...b);
        let revealRound = 0;
        let shown = 0;
        const log = [];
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
                title: s('title'), layout: 'stage', cls: 'cp-write cp-side', side: [scores(v, '')],
                main: [roundLine(v), h('h2', { text: s('write', { name: g.nameOf(id) }) }),
                    ...fields,
                    h('p', { class: 'muted cp-hint', text: s('writeHint') }),
                    v.prompt ? h('div', { class: 'cp-prompt' }, h('p', { class: 'cp-idea' }, h('strong', { text: `${s('idea')}${L([': ', '：'])}` }), L([v.prompt.en, v.prompt.zhHant])), button(s('another'), () => { g.act(id, { type: 'inspire' }); write(); }, { variant: 'ghost', cls: 'cp-inspire' })) : null,
                    miniRow(skipButton(id), endButton())],
                actions: [send],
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
                title: s('title'), layout: 'stage', cls: 'cp-guess cp-side', side: [scores(v, '')],
                main: [roundLine(v), h('h2', { text: s('guess', { name: g.nameOf(id) }) }), h('p', { class: 'muted cp-lead', text: s('guessHint') }),
                    ...(v.statements ?? []).map((text, i) => h('label', { class: 'card cp-check' }, h('input', { attrs: { type: 'radio', name: 'cp-guess', value: String(i) }, on: { change: () => { picked = i; go.disabled = false; } } }), h('span', { text }))),
                    miniRow(skipButton(id), endButton())],
                actions: [go],
            }));
            guard();
        };
        const prizeCard = (name) => {
            const treats = ['treatHug', 'treatDance', 'treatRub', 'treatTea'];
            let last = -1;
            const box = h('div', { class: 'card stack cp-prize' });
            const draw = () => {
                let n = Math.floor(Math.random() * treats.length);
                if (n === last)
                    n = (n + 1) % treats.length;
                last = n;
                box.replaceChildren(h('strong', { text: s('prizeFor', { name }) }), h('p', { class: 'cp-treat cp-flipin', text: s(treats[n]) }), h('p', { class: 'muted', text: s('prizeBody') }), button(s('prizeAgain'), draw, { variant: 'ghost', cls: 'cp-prize-again' }));
            };
            box.append(h('strong', { text: s('prizeFor', { name }) }), button(s('prizeDraw'), draw, { big: true, cls: 'cp-prize-draw' }));
            return box;
        };
        const scores = (v, lit) => h('div', { class: 'cp-scores cp-pills', attrs: { role: 'group', 'aria-label': g.ids.map((id) => s('score', { name: g.nameOf(id), n: v.scores[id] ?? 0 })).join(', ') } }, ...g.ids.map((id, i) => h('span', { class: `cp-pill cp-pill-${i}${id === lit ? ' cp-pill-lit' : ''}`, attrs: { 'aria-hidden': 'true' } }, h('span', { class: 'cp-pill-av', text: [...g.nameOf(id)][0]?.toUpperCase() ?? '' }), h('span', { class: 'cp-pill-name', text: g.nameOf(id) }), h('strong', { text: String(v.scores[id] ?? 0) }))));
        const render = () => {
            const v = g.view();
            if (v.phase === 'write' || v.phase === 'guess') {
                const who = v.phase === 'write' ? v.author : v.guesser;
                handover(io.stage, g.nameOf(who), v.phase === 'write' ? write : guess, { purpose: s('purpose') });
                return;
            }
            if (v.phase === 'reveal') {
                const hit = v.guessIndex === v.turnOnIndex;
                if (!log.some((e) => e.round === v.round))
                    log.push({ round: v.round, name: g.nameOf(hit ? v.guesser : v.author), hit });
                if (revealRound !== v.round) {
                    revealRound = v.round;
                    shown = 0;
                }
                const who = g.nameOf(hit ? v.guesser : v.author);
                const order = [...(v.statements ?? []).keys()].sort((x, y) => Number(x === v.turnOnIndex) - Number(y === v.turnOnIndex));
                const card = (i, k) => h('div', { class: `card stack cp-stmt${i === v.turnOnIndex ? ' cp-hit' : ' cp-soft'}${k === shown - 1 ? ' cp-flip' : ''}`, attrs: { style: '--i:0' } }, i === v.turnOnIndex ? h('strong', { class: 'cp-tag cp-tag-on', text: s('isTurnOn') }) : null, i === v.guessIndex ? h('span', { class: 'cp-tag cp-tag-guess', text: s('picked', { name: g.nameOf(v.guesser) }) }) : null, h('p', { text: (v.statements ?? [])[i] ?? '' }));
                const done = shown >= order.length;
                const turn = () => { shown += 1; render(); };
                const back = done ? null : button(s(shown === order.length - 1 ? 'tapLast' : 'tapNext'), turn, { big: true, cls: 'cp-turn' });
                if (back)
                    back.dataset.primary = '';
                if (done)
                    announce(s(hit ? 'right' : 'wrong', { name: who }));
                show(io.stage, wrapped({
                    title: s('title'), layout: 'stage', cls: `cp-reveal cp-side${done ? '' : ' cp-turning'}`, side: [scores(v, done ? (hit ? v.guesser : v.author) : '')],
                    main: [roundLine(v), ...(done && hit ? [winMoment()] : []), h('h2', { text: done ? s(hit ? 'right' : 'wrong', { name: who }) : s('turnOver') }),
                        ...order.map((i, k) => k < shown ? card(i, k) : k === shown && back ? back : h('div', { class: 'card cp-stmt-ghost', attrs: { 'aria-hidden': 'true' } }, h('span', { class: 'cp-ghost-q', text: '?' }))),
                        miniRow(endButton())],
                    actions: done ? [button(s('next'), () => act(g.ids[0], { type: 'next' }), { variant: 'primary', big: true, cls: 'cp-next' })] : [],
                }));
                return;
            }
            io.save(null);
            const winners = v.winners ?? [];
            show(io.stage, wrapped({
                title: s('title'), layout: 'single', cls: 'cp-over',
                main: [h('h2', { text: s('over') }), h('p', { class: 'card cp-card cp-win', text: winners.length === 1 ? s('wins', { name: g.nameOf(winners[0]) }) : s('level') }),
                    h('div', { class: 'cp-score-row' }, ...g.ids.map((id) => h('div', { class: `cp-score-box${winners.includes(id) ? ' cp-best' : ''}` }, h('strong', { text: String(v.scores[id] ?? 0) }), h('span', { class: 'muted', text: g.nameOf(id) })))),
                    winners.length === 1 ? prizeCard(g.nameOf(winners[0])) : h('div', { class: 'card stack cp-prize' }, h('strong', { text: s('tieTitle') }), h('p', { text: s('tieBody') })),
                    log.length ? h('section', { class: 'stack cp-recap' }, h('h3', { text: s('recap') }), h('ul', { class: 'list' }, ...log.map((e) => h('li', { class: `cp-recap-row ${e.hit ? 'cp-ok' : 'cp-miss'}` }, h('span', { class: 'cp-mark', text: e.hit ? '\u2713' : '\u25CB', attrs: { 'aria-hidden': 'true' } }), h('span', { text: s(e.hit ? 'recapHit' : 'recapMiss', { n: e.round, name: e.name }) }))))) : null],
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
