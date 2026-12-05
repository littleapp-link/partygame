import { h, show, onLeave } from "../../../ui/dom.js";
import { button } from "../../../ui/kit/controls.js";
import { timerRing } from "../../../ui/kit/timer.js";
import { screen } from "../../../ui/shell/layout.js";
import { minuteChallenges } from "../../games/minute-challenges/rules.js";
import { L, strings } from "../i18n.js";
import { cpRoom } from "../kit.js";
const s = strings({
    title: ['Minute Challenges', '一分鐘挑戰'],
    turnsEach: ['Turns each', '每人回合數目'],
    seconds: ['Timer', '計時'],
    secondsN: ['{n} seconds', '{n} 秒'],
    noTimer: ['No timer', '不計時'],
    turn: ['Turn {n} of {total}', '第 {n} 回合，共 {total} 回合'],
    pick: ['{picker} picks a challenge for {performer}', '{picker} 為 {performer} 選一個挑戰'],
    none: ['No card fits your limits.', '沒有符合你們界線的卡。'],
    ready: ['{name}, ready?', '{name}，準備好了嗎？'],
    start: ['Start', '開始'],
    go: ['{name} is on', '{name} 正在挑戰'],
    stop: ['Done', '完成'],
    paused: ['The timer is paused.', '計時已暫停。'],
    resume: ['Resume timer', '繼續計時'],
    judge: ['Did {name} do it?', '{name} 完成了嗎？'],
    yes: ['Yes, one point', '完成了，得一分'],
    no: ['Not this time', '這次未完成'],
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
    id: 'minute-challenges',
    help: [
        ['Take turns performing. The picker chooses one of three cards for the performer.', '輪流挑戰。選卡的人從三張卡中為挑戰者選一張。'],
        ['The partner judges. The winner of each turn picks the next card.', '由對方判定是否完成。每回合的贏家選下一張卡。'],
        ['If you do not have an item a card needs, skip it. A scarf or closed eyes can be a blindfold.', '如缺少卡上所需物品，可以跳過。蒙眼可用頸巾，或閉上眼睛。'],
    ],
    settings() {
        let turnsEach = 3;
        let seconds = 60;
        const group = (name, legend, values, current, label, set) => h('fieldset', {}, h('legend', { text: legend }), ...values.map((n) => h('label', { class: 'cp-check' }, h('input', { checked: n === current, attrs: { type: 'radio', name, value: String(n) }, on: { change: () => set(n) } }), h('span', { text: label(n) }))));
        const el = h('div', { class: 'stack' }, group('cp-turns', s('turnsEach'), [3, 5, 7], turnsEach, String, (n) => { turnsEach = n; }), group('cp-seconds', s('seconds'), [60, 90, 0], seconds, (n) => (n ? s('secondsN', { n }) : s('noTimer')), (n) => { seconds = n; }));
        return { el, get: () => ({ turnsEach, seconds }) };
    },
    play(io) {
        const g = cpRoom(minuteChallenges, io, {
            ...io.limits,
            turnsEach: (io.settings.turnsEach ?? 3),
            seconds: (io.settings.seconds ?? 60),
        });
        const first = g.view();
        if (io.resume && first.phase === 'running' && first.endsAt !== null && Date.now() >= first.endsAt)
            g.act(g.ids[0], { type: 'timeUp' });
        const act = (a, id = g.ids[0]) => { g.act(id, a); render(); };
        const skipButton = () => button(s('skip'), () => act({ type: 'skip' }), { big: true, cls: 'cp-skip' });
        const endButton = () => button(s('end'), () => act({ type: 'end' }), { variant: 'ghost', cls: 'cp-end' });
        const scores = (v) => h('p', { class: 'cp-scores', text: g.ids.map((id) => s('score', { name: g.nameOf(id), n: v.scores[id] ?? 0 })).join(' · ') });
        const cardText = (v) => h('p', { class: 'card cp-card', text: v.card ? L([v.card.en, v.card.zhHant]) : s('none') });
        const render = () => {
            const v = g.view();
            if (v.phase === 'ended') {
                io.save(null);
                const winners = v.winners ?? [];
                show(io.stage, wrapped({
                    title: s('title'), layout: 'single', cls: 'cp-over',
                    main: [h('h2', { text: s('over') }), h('p', { class: 'card cp-card', text: winners.length === 1 ? s('wins', { name: g.nameOf(winners[0]) }) : s('tie') }), scores(v)],
                    actions: [button(s('again'), io.again, { variant: 'primary', big: true, cls: 'cp-again' }), button(s('back'), io.quit, { big: true, cls: 'cp-quit' })],
                }));
                return;
            }
            const performer = g.nameOf(v.performer);
            const turnLine = h('p', { class: 'muted', text: s('turn', { n: v.turn, total: v.totalTurns }) });
            if (v.phase === 'choose') {
                show(io.stage, wrapped({
                    title: s('title'), layout: 'single', cls: 'cp-choose',
                    main: [turnLine, h('h2', { text: s('pick', { picker: g.nameOf(v.picker), performer }) }),
                        v.offer.length ? h('div', { class: 'stack' }, ...v.offer.map((c) => button(L([c.en, c.zhHant]), () => act({ type: 'choose', cardId: c.id }, v.picker), { big: true, cls: 'cp-pick' })))
                            : h('p', { class: 'card cp-card', text: s('none') }),
                        scores(v)],
                    actions: [skipButton(), endButton()],
                }));
                io.stage.querySelector('.actbar [data-primary]')?.removeAttribute('data-primary');
                return;
            }
            if (v.phase === 'ready') {
                show(io.stage, wrapped({
                    title: s('title'), layout: 'single', cls: 'cp-ready',
                    main: [turnLine, h('h2', { text: s('ready', { name: performer }) }), cardText(v)],
                    actions: [button(s('start'), () => act({ type: 'start' }), { variant: 'primary', big: true, cls: 'cp-go' }), skipButton(), endButton()],
                }));
                return;
            }
            if (v.phase === 'running') {
                const paused = v.remainingMs !== null;
                const ring = v.seconds && !paused && v.endsAt !== null
                    ? timerRing(v.seconds, { endsAt: v.endsAt, onEnd: () => act({ type: 'timeUp' }) })
                    : null;
                show(io.stage, wrapped({
                    title: s('title'), layout: 'single', cls: paused ? 'cp-running cp-timer-paused' : 'cp-running',
                    main: [turnLine, h('h2', { text: s('go', { name: performer }) }), ring?.el, paused ? h('p', { text: s('paused') }) : null, cardText(v)],
                    actions: [paused
                            ? button(s('resume'), () => act({ type: 'resume' }), { variant: 'primary', big: true, cls: 'cp-resume-timer' })
                            : button(s('stop'), () => act({ type: 'stop' }), { variant: 'primary', big: true, cls: 'cp-stop' }),
                        skipButton(), endButton()],
                }));
                if (ring) {
                    ring.start();
                    const pause = () => act({ type: 'pause' });
                    const vis = () => { if (document.visibilityState === 'hidden')
                        pause(); };
                    window.addEventListener('blur', pause);
                    window.addEventListener('pagehide', pause);
                    document.addEventListener('visibilitychange', vis);
                    onLeave(() => {
                        ring.stop();
                        window.removeEventListener('blur', pause);
                        window.removeEventListener('pagehide', pause);
                        document.removeEventListener('visibilitychange', vis);
                    });
                }
                return;
            }
            show(io.stage, wrapped({
                title: s('title'), layout: 'single', cls: 'cp-judge',
                main: [turnLine, h('h2', { text: s('judge', { name: performer }) }), cardText(v)],
                actions: [button(s('yes'), () => act({ type: 'judge', success: true }), { variant: 'primary', big: true, cls: 'cp-yes-judge' }),
                    button(s('no'), () => act({ type: 'judge', success: false }), { big: true, cls: 'cp-no-judge' }),
                    skipButton(), endButton()],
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
