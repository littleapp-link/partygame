import { h, show, onLeave } from "../../../ui/dom.js";
import { announce } from "../../../ui/kit.js";
import { button } from "../../../ui/kit/controls.js";
import { timerRing } from "../../../ui/kit/timer.js";
import { screen } from "../../../ui/shell/layout.js";
import { minuteChallenges } from "../../games/minute-challenges/rules.js";
import { L, strings } from "../i18n.js";
import { ADULT_TITLES } from "../../kit/adult-labels.js";
import { cpRoom, winFlash } from "../kit.js";
import { faceGlyph } from "../glyphs.js";
import { CARDS } from "../../content/minute-challenges.js";
const s = strings({
    title: ['Minute Challenges', '一分鐘挑戰'],
    turnsEach: ['Turns each', '每人回合數目'],
    seconds: ['Timer', '計時'],
    secondsN: ['{n} seconds', '{n}秒'],
    noTimer: ['No timer', '不計時'],
    turn: ['Turn {n} of {total}', '第{n}回合，共{total}回合'],
    pick: ['{picker} picks a challenge for {performer}', '{picker}為{performer}選一個挑戰'],
    none: ['No card fits your limits.', '沒有符合你們界線的卡。'],
    start: ['Start', '開始'],
    pickLead: ['Choose something {name} will enjoy.', '選一個{name}會喜歡的。'],
    readyTimed: ['{n} seconds on the clock. Tap Start when you are both ready.', '限時{n}秒。兩人準備好就按「開始」。'],
    readyFree: ['No timer. Tap Start when you are both ready.', '不計時。兩人準備好就按「開始」。'],
    performs: ['{name} performs, {other} watches', '由{name}完成挑戰，{other}觀看'],
    recap: ['Turn by turn', '逐回合回顧'],
    didIt: ['Did it', '完成了'],
    recapLine: ['{name}: {card}', '{name}：{card}'],
    watched: ['{name} watched', '{name}在旁觀看'],
    seeAll: ['See all {n} turns', '查看全部{n}回合'],
    showLess: ['Show the last 5 only', '只顯示最近5回合'],
    stop: ['Done', '完成'],
    paused: ['The timer is paused.', '計時已暫停。'],
    resume: ['Resume timer', '繼續計時'],
    judge: ['Did {name} do it?', '{name}完成了嗎？'],
    gotPoint: ['{name} gets a point.', '{name}得一分。'],
    noPoint: ['No point this time.', '這次沒有得分。'],
    yes: ['Yes, one point', '完成了，得一分'],
    no: ['Not this time', '這次未完成'],
    skip: ['Skip', '跳過'],
    end: ['Finish', '結束'],
    over: ['Final score', '最終分數'],
    wins: ['{name} wins', '{name}勝出'],
    allDone: ['You did every challenge together', '你們一起完成了所有挑戰'],
    level: ['Level on points', '兩人同分'],
    score: ['{name}: {n}', '{name}：{n}'],
    sofar: ['So far', '至今'],
    again: ['Play again', '再玩一次'],
    back: ['Back to couples games', '返回情侶遊戲'],
});
const TITLE = {
    ...ADULT_TITLES,
    food: ['A little taste', '嚐一嚐'], dance: ['Dance', '跳舞'], 'outside-bedroom': ['Out of the bedroom', '離開睡房'], talk: ['Talk', '談心'],
};
function titleOf(cardId) {
    const tags = CARDS.find((c) => c.id === cardId)?.tags ?? [];
    const tag = tags.find((x) => x !== 'talk') ?? tags[0];
    const title = tag ? TITLE[tag] : undefined;
    if (title)
        return L([title[0], title[1]]);
    const en = CARDS.find((c) => c.id === cardId)?.en ?? '';
    const hit = BY_TEXT.find(([re]) => re.test(en));
    return L(hit ? hit[1] : ['Challenge', '挑戰']);
}
const BY_TEXT = [
    [/staring|eye contact|eyes only|stay as close|smile/i, ['Hold the gaze', '四目相對']],
    [/act out|mirror|guess|draw|write a word|spell/i, ['Guess and show', '猜猜看']],
    [/tower|fold|balance|match five|balloon|pass a straw|thumb war/i, ['A little game', '小遊戲']],
    [/hug|touch|fingertips|find five|paint/i, ['Closer', '靠近一點']],
    [/mood/i, ['Set the mood', '營造氣氛']],
];
function wrapped(o) {
    const el = screen(o);
    const acts = el.querySelector('.actbar');
    if (acts) {
        acts.style.flexWrap = 'wrap';
        acts.classList.add('cp-actmix');
    }
    return el;
}
export const ui = {
    id: 'minute-challenges',
    help: [
        ['Take turns performing. The picker chooses one of three cards for the performer.', '輪流挑戰。選卡的人從三張卡中為挑戰者選一張。'],
        ['The partner judges. The winner of each turn picks the next card.', '由對方判定是否完成。每回合的贏家選下一張卡。'],
        ['If you do not have an item a card needs, skip it. A scarf or closed eyes will do.', '如缺少卡上所需物品，可以跳過。可用頸巾或閉上眼睛代替。'],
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
        const log = [];
        const act = (a, id = g.ids[0]) => {
            if (a.type === 'judge') {
                const before = g.view();
                announce(a.success ? s('gotPoint', { name: g.nameOf(before.performer) }) : s('noPoint'));
                if (before.card)
                    log.push({ name: g.nameOf(before.performer), card: L([before.card.en, before.card.zhHant]), ok: a.success });
            }
            g.act(id, a);
            render();
            if (a.type === 'judge' && a.success)
                winFlash(io.stage);
        };
        const roles = (v) => h('h2', { class: 'cp-roles', text: s('performs', { name: g.nameOf(v.performer), other: g.nameOf(g.ids.find((id) => id !== v.performer) ?? v.performer) }) });
        const skipButton = () => button(s('skip'), () => act({ type: 'skip' }), { big: true, cls: 'cp-skip' });
        const endButton = () => button(s('end'), () => act({ type: 'end' }), { variant: 'ghost', cls: 'cp-end' });
        const scores = (v, lit = '') => h('div', { class: 'cp-scores cp-pills', attrs: { role: 'group', 'aria-label': g.ids.map((id) => s('score', { name: g.nameOf(id), n: v.scores[id] ?? 0 })).join(', ') } }, ...g.ids.map((id, i) => h('span', { class: `cp-pill cp-pill-${i}${id === lit ? ' cp-pill-lit' : ''}`, attrs: { 'aria-hidden': 'true' } }, h('span', { class: 'cp-pill-av', text: [...g.nameOf(id)][0]?.toUpperCase() ?? '' }), h('span', { class: 'cp-pill-name', text: g.nameOf(id) }), h('strong', { text: String(v.scores[id] ?? 0) }))));
        const trail = () => log.length ? h('section', { class: 'stack cp-ghost-log', attrs: { 'aria-label': s('sofar') } }, h('h3', { class: 'muted', text: s('sofar') }), h('ul', { class: 'list' }, ...log.slice(-3).reverse().map((e) => h('li', { class: 'cp-ghost-row' }, h('span', { class: 'cp-mark', text: e.ok ? '\u2713' : '\u25CB', attrs: { 'aria-hidden': 'true' } }), h('span', { text: s('recapLine', { name: e.name, card: e.card }) }))))) : null;
        const cardText = (v) => h('p', { class: 'card cp-card', text: v.card ? L([v.card.en, v.card.zhHant]) : s('none') });
        let allTurns = false;
        const recap = () => {
            if (!log.length)
                return null;
            const rows = allTurns ? log : log.slice(-5);
            const list = h('ul', { class: 'list' }, ...rows.map((e) => h('li', { class: `cp-recap-row ${e.ok ? 'cp-ok' : 'cp-miss'}` }, h('span', { class: 'cp-mark', text: e.ok ? '\u2713' : '\u25CB', attrs: { 'aria-hidden': 'true' } }), h('span', {}, s('recapLine', { name: e.name, card: e.card }), ' ', h('span', { class: 'muted', text: e.ok ? s('didIt') : s('no') })))));
            const sec = h('section', { class: 'stack cp-recap' }, h('h3', { text: s('recap') }), list);
            if (log.length > 5) {
                const more = button(allTurns ? s('showLess') : s('seeAll', { n: log.length }), () => { allTurns = !allTurns; render(); }, { variant: 'ghost', cls: 'cp-see-all' });
                more.setAttribute('aria-expanded', String(allTurns));
                sec.append(more);
            }
            return sec;
        };
        const watchedRow = (v) => {
            const other = g.ids.find((id) => id !== v.performer) ?? v.performer;
            const eye = h('span', { class: 'cp-watch-eye', attrs: { 'aria-hidden': 'true' } });
            eye.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M2 12c3-5 7-7 10-7s7 2 10 7c-3 5-7 7-10 7s-7-2-10-7z"/><circle cx="12" cy="12" r="2.5"/></svg>';
            return h('p', { class: 'center cp-watched' }, eye, h('span', { class: 'cp-pill-av', attrs: { 'aria-hidden': 'true' }, text: [...g.nameOf(other)][0]?.toUpperCase() ?? '' }), h('span', { text: s('watched', { name: g.nameOf(other) }) }));
        };
        const render = () => {
            const v = g.view();
            if (v.phase === 'ended') {
                io.save(null);
                const winners = v.winners ?? [];
                show(io.stage, wrapped({
                    title: s('title'), layout: 'single', cls: 'cp-over',
                    main: [h('h2', { text: s('over') }), h('p', { class: 'card cp-card cp-win', text: winners.length === 1 ? s('wins', { name: g.nameOf(winners[0]) }) : log.length > 0 && log.every((e) => e.ok) ? s('allDone') : s('level') }),
                        h('div', { class: 'cp-score-row' }, ...g.ids.map((id) => h('div', { class: `cp-score-box${winners.includes(id) ? ' cp-best' : ''}` }, h('strong', { text: String(v.scores[id] ?? 0) }), h('span', { class: 'muted', text: g.nameOf(id) })))),
                        recap()],
                    actions: [button(s('again'), io.again, { variant: 'primary', big: true, cls: 'cp-again' }), button(s('back'), io.quit, { big: true, cls: 'cp-quit' })],
                }));
                return;
            }
            const performer = g.nameOf(v.performer);
            const turnLine = h('p', { class: 'muted center', text: s('turn', { n: v.turn, total: v.totalTurns }) });
            if (v.phase === 'choose') {
                show(io.stage, wrapped({
                    title: s('title'), layout: 'single', cls: 'cp-mc cp-fill cp-choose',
                    main: [turnLine, h('h2', { text: s('pick', { picker: g.nameOf(v.picker), performer }) }),
                        h('p', { class: 'muted cp-lead', text: s('pickLead', { name: performer }) }),
                        v.offer.length ? h('div', { class: 'cp-picks' }, ...v.offer.map((c) => {
                            const b = button(L([c.en, c.zhHant]), () => act({ type: 'choose', cardId: c.id }, v.picker), { big: true, cls: 'cp-pick' });
                            b.replaceChildren(h('strong', { class: 'cp-pick-title', text: titleOf(c.id) }), h('span', { class: 'cp-pick-desc', text: L([c.en, c.zhHant]) }));
                            return b;
                        }))
                            : h('p', { class: 'card cp-card', text: s('none') }),
                        scores(v)],
                    actions: [skipButton(), endButton()],
                }));
                io.stage.querySelector('.actbar [data-primary]')?.removeAttribute('data-primary');
                return;
            }
            if (v.phase === 'ready') {
                show(io.stage, wrapped({
                    title: s('title'), layout: 'single', cls: 'cp-mc cp-fill cp-ready',
                    main: [turnLine, h('div', { class: 'cp-judge-flair', attrs: { 'aria-hidden': 'true' } }, faceGlyph('action', 'heart')), roles(v), cardText(v),
                        h('p', { class: 'muted cp-lead', text: v.seconds ? s('readyTimed', { n: v.seconds }) : s('readyFree') }), scores(v)],
                    actions: [button(s('start'), () => act({ type: 'start' }), { variant: 'primary', big: true, cls: 'cp-go' }), skipButton(), endButton()],
                }));
                return;
            }
            if (v.phase === 'running') {
                const paused = v.remainingMs !== null;
                const ring = v.seconds && !paused && v.endsAt !== null
                    ? timerRing(v.seconds, { endsAt: v.endsAt, onEnd: () => bell(),
                        onSecond: (left) => document.querySelector('.cp-hero-timer .timer')?.classList.toggle('mid', left <= 20 && left > 10) })
                    : null;
                show(io.stage, wrapped({
                    title: s('title'), layout: 'single', cls: paused ? 'cp-running cp-timer-paused' : 'cp-running',
                    main: [turnLine, roles(v), ring ? h('div', { class: 'cp-hero-timer' }, ring.el) : null, paused ? h('p', { class: 'center', text: s('paused') }) : null, cardText(v)],
                    actions: [paused
                            ? button(s('resume'), () => act({ type: 'resume' }), { variant: 'primary', big: true, cls: 'cp-resume-timer' })
                            : button(s('stop'), () => act({ type: 'stop' }), { variant: 'primary', big: true, cls: 'cp-stop' }),
                        skipButton(), endButton()],
                }));
                const bell = () => {
                    const root = io.stage.querySelector('.cp-running');
                    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                    if (!root || calm)
                        return act({ type: 'timeUp' });
                    root.classList.add('cp-bell');
                    setTimeout(() => { if (io.stage.contains(root))
                        act({ type: 'timeUp' }); }, 900);
                };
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
                main: [turnLine, h('div', { class: 'cp-judge-flair', attrs: { 'aria-hidden': 'true' } }, faceGlyph('action', 'heart')), h('h2', { class: 'center', text: s('judge', { name: performer }) }), cardText(v), watchedRow(v), scores(v), trail()],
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
