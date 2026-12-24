import { h } from "../../ui/dom.js";
import { button } from "../../ui/kit/controls.js";
import { L, strings } from "../ui/i18n.js";
import { limitsForm } from "./limits-form.js";
import { shownName, whoIs } from "./animal-ui.js";
import { choice, coupleGame, endedFrame, guarded, k } from "./kit.js";
const s = strings({
    title: ['Two Truths and a Turn-On', '兩真一心動'],
    rounds: ['Rounds', '回合數'],
    roundsN: ['{n} rounds', '{n} 回合'],
    round: ['Round {n} of {total}', '第 {n} / {total} 回合'],
    truth: ['A true thing {n}', '真實的一句 {n}'],
    turnOn: ['The one that stirs you', '令你心動的一句'],
    send: ['Send', '送出'],
    another: ['Another prompt', '換一個提示'],
    guess: ['Which one stirs {name}?', '哪一句令{name}心動？'],
    wait: ['{name} is guessing...', '{name}正在猜…'],
    yours: ['Yours is marked.', '你的那一句已標記。'],
    right: ['Right!', '猜中了！'],
    wrong: ['Not this time.', '這次沒猜中。'],
    next: ['Next round', '下一回合'],
    skip: ['Skip', '跳過'],
    score: ['{a} {x} : {y} {b}', '{a} {x} : {y} {b}'],
    winner: ['{name} wins', '{name}勝出'],
    tie: ['A tie', '平手'],
});
let drafts = ['', '', ''];
const rules = await guarded(async () => (await import("../games/two-truths-turn-on/rules.js")).twoTruthsTurnOn);
export const online = coupleGame({
    id: 'cp-two-truths-turn-on', plugin: rules, defaults: { heatCap: 1, offLimits: [], rounds: 2 }, noCool: true,
    settings: () => {
        const form = limitsForm();
        let rounds = 2;
        return { el: h('div', { class: 'stack' }, form.el, choice('cp-rounds', s('rounds'), [2, 4, 6], rounds, (n) => s('roundsN', { n }), (n) => { rounds = n; })), get: () => ({ ...form.get(), rounds }) };
    },
    actions: ['inspire', 'submit', 'guess', 'skip', 'next'],
    render(io, busy) {
        const v = io.view;
        const name = (id) => shownName(v.players.find((p) => p.id === id)?.name ?? '');
        if (v.phase === 'ended') {
            const f = endedFrame(s('title'), io);
            const [a, b] = v.players;
            const win = v.winners && v.winners.length === 1 ? s('winner', { name: name(v.winners[0]) }) : s('tie');
            return { ...f, main: [h('h2', { class: 'center', text: win }), a && b ? h('p', { class: 'center', text: s('score', { a: name(a.id), x: v.scores[a.id] ?? 0, y: v.scores[b.id] ?? 0, b: name(b.id) }) }) : null, ...f.main] };
        }
        const author = v.author === io.me;
        const head = h('p', { class: 'center muted', text: s('round', { n: v.round, total: v.rounds }) });
        if (v.phase === 'write') {
            if (!author)
                return { title: s('title'), main: [head, h('p', { class: 'center', text: k('theirTurn', { name: name(v.author) }) })], actions: [] };
            const boxes = [0, 1, 2].map((i) => {
                const b = h('input', { attrs: { type: 'text', maxlength: '140', 'aria-label': i < 2 ? s('truth', { n: i + 1 }) : s('turnOn') } });
                b.value = drafts[i] ?? '';
                b.addEventListener('input', () => { drafts[i] = b.value; });
                return h('label', { class: 'field' }, h('span', { text: i < 2 ? s('truth', { n: i + 1 }) : s('turnOn') }), b);
            });
            const ready = () => drafts.every((d) => d.trim());
            return { title: s('title'), main: [head, v.prompt ? h('p', { class: 'card cp-card', text: L([v.prompt.en, v.prompt.zhHant]) }) : null, ...boxes],
                actions: [button(s('send'), () => { if (!ready())
                        return; const [a, b, c] = drafts.map((d) => d.trim()); drafts = ['', '', '']; io.send({ type: 'submit', truths: [a, b], turnOn: c }); }, { variant: 'primary', big: true, cls: 'cp-send', disabled: busy }),
                    button(s('another'), () => io.send({ type: 'inspire' }), { cls: 'cp-inspire', disabled: busy }), button(s('skip'), () => io.send({ type: 'skip' }), { variant: 'ghost', cls: 'cp-skip', disabled: busy })] };
        }
        const list = (mark, pick, onPick) => (v.statements ?? []).map((t, i) => h('div', { class: `card cp-card${mark === i ? ' cp-mark' : ''}${pick === i ? ' cp-pick' : ''}` }, h('span', { text: `${mark === i ? '♥ ' : ''}${t}` }), onPick ? button(String(i + 1), () => onPick(i), { cls: `cp-guess cp-guess-${i}`, disabled: busy }) : null));
        if (v.phase === 'guess') {
            if (author)
                return { title: s('title'), main: [head, h('p', { class: 'center', text: s('wait', { name: name(v.guesser) }) }), h('p', { class: 'muted center', text: s('yours') }), ...list(v.turnOnIndex, null, null)], actions: [] };
            return { title: s('title'), main: [head, h('h2', { class: 'center cp-who-line' }, whoIs(v.players.find((p) => p.id === v.author)?.name ?? '', 32), h('span', { text: s('guess', { name: name(v.author) }) })), ...list(null, null, (i) => io.send({ type: 'guess', index: i }))], actions: [] };
        }
        const right = v.guessIndex !== null && v.guessIndex === v.turnOnIndex;
        return { title: s('title'), main: [head, h('h2', { class: 'center', text: v.guessIndex === null ? '' : right ? s('right') : s('wrong') }), ...list(v.turnOnIndex, v.guessIndex, null)],
            actions: [button(s('next'), () => io.send({ type: 'next' }), { variant: 'primary', big: true, cls: 'cp-next', disabled: busy })] };
    },
});
