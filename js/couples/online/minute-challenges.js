import { h } from "../../ui/dom.js";
import { button } from "../../ui/kit/controls.js";
import { timerRing } from "../../ui/kit/timer.js";
import { L, strings } from "../ui/i18n.js";
import { limitsForm } from "./limits-form.js";
import { shownName } from "./animal-ui.js";
import { coupleGame, endedFrame, guarded, k } from "./kit.js";
const s = strings({
    title: ['Minute Challenges', '一分鐘挑戰'],
    turns: ['Turns each', '每人回合數'],
    seconds: ['Time per challenge', '每個挑戰的時間'],
    secondsN: ['{n} seconds', '{n} 秒'],
    noTimer: ['No timer', '不計時'],
    picks: ['{name} picks a challenge', '由{name}選擇挑戰'],
    performs: ['{name} performs', '由{name}挑戰'],
    start: ['Start', '開始'],
    stop: ['Stop', '停止'],
    skip: ['Other challenges', '換其他挑戰'],
    got: ['Got it', '成功'],
    not: ['Not quite', '未成功'],
    judge: ['{name}, did {other} do it?', '{name}，{other}成功了嗎？'],
    score: ['{a}: {x}, {b}: {y}', '{a}：{x}，{b}：{y}'],
    winner: ['{name} wins', '{name}勝出'],
    tie: ['A tie', '平手'],
    readyFree: ['Tap Start when you are both ready.', '兩人準備好就按「開始」。'],
});
const rules = await guarded(async () => (await import("../games/minute-challenges/rules.js")).minuteChallenges);
const settings = () => {
    const form = limitsForm();
    let turnsEach = 3;
    let seconds = 60;
    const group = (name, legend, values, cur, label, set) => h('fieldset', {}, h('legend', { text: legend }), ...values.map((n) => h('label', { class: 'cp-check' }, h('input', { checked: n === cur, attrs: { type: 'radio', name, value: String(n) }, on: { change: () => set(n) } }), h('span', { text: label(n) }))));
    const el = h('div', { class: 'stack' }, form.el, group('cp-turns', s('turns'), [3, 5, 7], turnsEach, String, (n) => { turnsEach = n; }), group('cp-seconds', s('seconds'), [60, 90, 0], seconds, (n) => (n ? s('secondsN', { n }) : s('noTimer')), (n) => { seconds = n; }));
    return { el, get: () => ({ ...form.get(), turnsEach, seconds }) };
};
let poll = null;
export const online = coupleGame({
    id: 'cp-minute-challenges', plugin: rules, defaults: { heatCap: 1, offLimits: [], turnsEach: 3, seconds: 60 }, settings,
    actions: ['choose', 'start', 'stop', 'timeUp', 'judge', 'skip', 'cool'],
    render(io, busy) {
        const v = io.view;
        if (poll) {
            clearInterval(poll);
            poll = null;
        }
        const name = (id) => shownName(v.players.find((p) => p.id === id)?.name ?? '');
        if (v.phase === 'ended') {
            const [a, b] = v.players;
            const f = endedFrame(s('title'), io);
            const line = a && b ? s('score', { a: name(a.id), x: v.scores[a.id] ?? 0, b: name(b.id), y: v.scores[b.id] ?? 0 }) : '';
            const win = v.winners && v.winners.length === 1 ? s('winner', { name: name(v.winners[0]) }) : s('tie');
            return { ...f, main: [h('h2', { class: 'center', text: win }), h('p', { class: 'center', text: line }), ...f.main] };
        }
        const performing = v.performer === io.me;
        const head = h('h2', { class: 'center cp-who-line' }, h('span', { text: `${v.turn}/${v.totalTurns}` }));
        const text = v.card ? L([v.card.en, v.card.zhHant]) : '';
        const card = h('p', { class: 'card cp-card', text });
        if (v.phase === 'choose') {
            const picker = v.picker === io.me;
            return { title: s('title'), main: [head, h('h2', { class: 'center', text: s('picks', { name: name(v.picker) }) }), ...(picker ? [] : v.offer.map((f) => h('p', { class: 'card cp-card cp-preview', attrs: { 'aria-disabled': 'true' }, text: L([f.en, f.zhHant]) })))],
                actions: picker ? [...v.offer.map((f, i) => button(`${i + 1}. ${L([f.en, f.zhHant])}`, () => io.send({ type: 'choose', cardId: f.id }), { big: true, cls: 'cp-offer', disabled: busy })),
                    button(s('skip'), () => io.send({ type: 'skip' }), { variant: 'ghost', cls: 'cp-skip', disabled: busy })] : [] };
        }
        if (v.phase === 'ready') {
            return { title: s('title'), speak: text, main: [head, h('h2', { class: 'center', text: s('performs', { name: name(v.performer) }) }), card, v.seconds ? null : h('p', { class: 'muted center', text: s('readyFree') })],
                actions: performing ? [button(s('start'), () => io.send({ type: 'start' }), { variant: 'primary', big: true, cls: 'cp-go', disabled: busy })] : [] };
        }
        if (v.phase === 'running') {
            const ring = v.seconds && v.endsAt !== null ? timerRing(v.seconds, { endsAt: v.endsAt }) : null;
            if (ring)
                ring.start();
            if (v.endsAt !== null) {
                const at = v.endsAt;
                poll = setInterval(() => { if (!document.querySelector('.cp-online') && poll) {
                    clearInterval(poll);
                    poll = null;
                    return;
                } if (Date.now() >= at)
                    io.send({ type: 'timeUp' }); }, 1000);
            }
            return { title: s('title'), main: [head, h('h2', { class: 'center', text: s('performs', { name: name(v.performer) }) }), ring ? h('div', { class: 'cp-hero-timer' }, ring.el) : null, card],
                actions: performing ? [button(s('stop'), () => io.send({ type: 'stop' }), { variant: 'primary', big: true, cls: 'cp-stop', disabled: busy })] : [] };
        }
        return { title: s('title'), main: [head, card, h('h2', { class: 'center', text: performing ? '' : s('judge', { name: name(io.me), other: name(v.performer) }) })],
            actions: performing ? [] : [button(s('got'), () => io.send({ type: 'judge', success: true }), { variant: 'primary', big: true, cls: 'cp-yes', disabled: busy }),
                button(s('not'), () => io.send({ type: 'judge', success: false }), { big: true, cls: 'cp-no', disabled: busy })] };
    },
});
