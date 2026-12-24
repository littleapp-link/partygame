import { h, show } from "../../../ui/dom.js";
import { announce, handover } from "../../../ui/kit.js";
import { button } from "../../../ui/kit/controls.js";
import { screen } from "../../../ui/shell/layout.js";
import { strings } from "../i18n.js";
const s = strings({
    title: ['Forfeit Mode', '輸了要罰'],
    nearTitle: ['Closest number', '猜近數字'],
    nearNote: ['Secret pick, 1 to 10', '私下選一個1至10的數字'],
    nearPick: ['{name}, pick a number from 1 to 10', '{name}，請選一個1至10的數字'],
    nearHint: ['Whoever is closest to the hidden number wins.', '最接近隱藏數字的人勝出。'],
    nearPurpose: ['Secret number', '私下選數字'],
    nearLine: ['The number was {t}. {a} picked {x}, {b} picked {y}.', '隱藏數字是{t}。{a}選{x}，{b}選{y}。'],
    reactTitle: ['Reaction test', '反應測試'],
    reactNote: ['Tap when it turns green', '變綠色後，先按的人勝出'],
    reactLead: ['Wait for green, then tap your side first. Too early loses.', '等畫面變綠色才按自己那一邊，太早按即輸。'],
    reactWait: ['Wait for it...', '等一等…'],
    reactGo: ['Tap now!', '快按！'],
    reactStart: ['Start', '開始'],
    reactEarly: ['{name} tapped too early.', '{name}按得太早。'],
    reactFirst: ['{name} was first.', '{name}最快。'],
    coinTitle: ['Coin call', '擲硬幣'],
    coinNote: ['Call it, then flip', '先猜，再擲'],
    coinCall: ['{name}, call it', '{name}，請猜'],
    coinHint: ['A coin is flipped. Call heads or tails.', '擲一枚硬幣，猜公仔還是字。'],
    heads: ['Heads', '公仔'],
    tails: ['Tails', '字'],
    coinLine: ['It landed {x}. {name} called {y}.', '擲出{x}。{name}猜{y}。'],
    memoryTitle: ['Memory flash', '記憶閃閃'],
    memoryNote: ['Watch, then repeat the pattern', '看清楚，再按同一次序重複'],
    memoryPurpose: ['Memory test', '記憶測試'],
    memoryWatch: ['{name}, watch the pattern', '{name}，請留意閃動次序'],
    memoryRepeat: ['Now repeat it', '輪到你，按同一次序重複'],
    memoryLine: ['{a} got {x} of {n}. {b} got {y} of {n}.', '{a}記得{x}個（共{n}個）。{b}記得{y}個（共{n}個）。'],
    circle: ['Circle', '圓形'],
    triangle: ['Triangle', '三角形'],
    square: ['Square', '方形'],
    diamond: ['Diamond', '菱形'],
    back: ['Back', '返回'],
});
const gap = (x) => x.replace(/([A-Za-z0-9])([\u3400-\u9fff])/g, '$1\u2009$2').replace(/([\u3400-\u9fff])([A-Za-z0-9])/g, '$1\u2009$2');
const pick = (n) => Math.floor(Math.random() * n);
export const glyph = (inner) => {
    const span = h('span', { class: 'cp-hand-glyph', attrs: { 'aria-hidden': 'true' } });
    span.innerHTML = `<svg viewBox="0 0 48 48" width="56" height="56" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" focusable="false">${inner}</svg>`;
    return span;
};
export const NEW_TILES = [
    { id: 'near', title: () => s('nearTitle'), note: () => s('nearNote'), icon: '<path d="M10 36l8-22 6 14 5-9 9 17"/><circle cx="24" cy="10" r="3"/>' },
    { id: 'react', title: () => s('reactTitle'), note: () => s('reactNote'), icon: '<path d="M27 5L13 27h10l-2 16 14-23H25z"/>' },
    { id: 'coin', title: () => s('coinTitle'), note: () => s('coinNote'), icon: '<circle cx="24" cy="24" r="16"/><path d="M24 14v20M18 19c0-3 12-3 12 1s-12 3-12 7 12 4 12 1"/>' },
    { id: 'memory', title: () => s('memoryTitle'), note: () => s('memoryNote'), icon: '<rect x="8" y="8" width="13" height="13" rx="3"/><rect x="27" y="8" width="13" height="13" rx="3"/><rect x="8" y="27" width="13" height="13" rx="3"/><rect x="27" y="27" width="13" height="13" rx="3"/>' },
];
function near(e) {
    const picks = {};
    const turn = (id) => handover(e.stage, e.nameOf(id), () => {
        show(e.stage, screen({
            title: s('title'), layout: 'single', cls: 'cp-forfeit cp-fill cp-near',
            main: [h('h2', { class: 'center', text: gap(s('nearPick', { name: e.nameOf(id) })) }), h('p', { class: 'muted cp-rps-hint', text: s('nearHint') }),
                h('div', { class: 'cp-nums' }, ...Array.from({ length: 10 }, (_, i) => button(String(i + 1), () => choose(id, i + 1), { big: true, cls: 'cp-num' })))],
            actions: [e.end()],
        }));
    }, { purpose: s('nearPurpose') });
    const choose = (id, n) => {
        picks[id] = n;
        const x = picks[e.a], y = picks[e.b];
        if (x === undefined || y === undefined)
            return turn(e.b);
        const t = 1 + pick(10);
        const dx = Math.abs(x - t), dy = Math.abs(y - t);
        e.verdict(dx === dy ? null : dx < dy ? e.a : e.b, gap(s('nearLine', { t, a: e.nameOf(e.a), x, b: e.nameOf(e.b), y })), e.again);
    };
    turn(e.a);
}
function react(e) {
    const status = h('p', { class: 'center cp-race-status cp-react-status', attrs: { role: 'status' }, text: s('reactLead') });
    let state = 'idle';
    let timer = 0;
    const pad = (id) => {
        const p = button('', () => undefined, { big: true, cls: `cp-tap ${id === e.a ? 'cp-tap-a' : 'cp-tap-b'}` });
        p.replaceChildren(h('span', { class: 'cp-tap-name', text: e.nameOf(id) }));
        p.disabled = true;
        p.addEventListener('pointerdown', (ev) => { ev.preventDefault(); hit(id); });
        p.addEventListener('keydown', (ev) => { if ((ev.key === ' ' || ev.key === 'Enter') && !ev.repeat) {
            ev.preventDefault();
            hit(id);
        } });
        return p;
    };
    const pads = [pad(e.a), pad(e.b)];
    const other = (id) => (id === e.a ? e.b : e.a);
    function hit(id) {
        if (state === 'wait') {
            clearTimeout(timer);
            state = 'done';
            e.verdict(other(id), gap(s('reactEarly', { name: e.nameOf(id) })), e.again);
        }
        else if (state === 'go') {
            state = 'done';
            e.verdict(id, gap(s('reactFirst', { name: e.nameOf(id) })), e.again);
        }
    }
    const start = button(s('reactStart'), () => {
        start.style.display = 'none';
        state = 'wait';
        status.textContent = s('reactWait');
        root.classList.add('cp-react-wait');
        for (const p of pads)
            p.disabled = false;
        timer = window.setTimeout(() => {
            if (!root.isConnected)
                return;
            state = 'go';
            status.textContent = s('reactGo');
            root.classList.replace('cp-react-wait', 'cp-react-go');
            announce(s('reactGo'));
        }, 1500 + pick(3500));
    }, { variant: 'primary', big: true, cls: 'cp-race-go cp-react-go-btn' });
    const root = screen({
        title: s('title'), layout: 'single', cls: 'cp-forfeit cp-race cp-react',
        main: [e.tally(), status, h('div', { class: 'cp-pads' }, ...pads)],
        actions: [start, button(s('back'), () => { clearTimeout(timer); e.back(); }, { variant: 'ghost', cls: 'cp-back' })],
    });
    show(e.stage, root);
}
function coin(e) {
    const caller = e.round % 2 === 0 ? e.a : e.b;
    const call = (heads) => {
        const landed = pick(2) === 0;
        e.verdict(landed === heads ? caller : caller === e.a ? e.b : e.a, gap(s('coinLine', { x: s(landed ? 'heads' : 'tails'), name: e.nameOf(caller), y: s(heads ? 'heads' : 'tails') })), e.again);
    };
    show(e.stage, screen({
        title: s('title'), layout: 'single', cls: 'cp-forfeit cp-fill cp-coin',
        main: [e.tally(), h('h2', { class: 'center', text: gap(s('coinCall', { name: e.nameOf(caller) })) }), h('p', { class: 'muted center', text: s('coinHint') }),
            h('div', { class: 'cp-moves cp-coins' }, button(s('heads'), () => call(true), { big: true, cls: 'cp-move cp-coin-h' }), button(s('tails'), () => call(false), { big: true, cls: 'cp-move cp-coin-t' }))],
        actions: [e.end()],
    }));
}
const SHAPES = ['circle', 'triangle', 'square', 'diamond'];
const SHAPE_PATH = {
    circle: '<circle cx="24" cy="24" r="14"/>', triangle: '<path d="M24 9l15 27H9z"/>', square: '<rect x="10" y="10" width="28" height="28" rx="3"/>', diamond: '<path d="M24 7l17 17-17 17L7 24z"/>',
};
const SEQ = 5;
function memory(e) {
    const seq = Array.from({ length: SEQ }, () => pick(4));
    const got = {};
    const turn = (id) => handover(e.stage, e.nameOf(id), () => attempt(id), { purpose: s('memoryPurpose') });
    const attempt = (id) => {
        const status = h('p', { class: 'center cp-race-status', attrs: { role: 'status' }, text: s('memoryWatch', { name: gap(e.nameOf(id)) }) });
        let at = 0;
        let live = false;
        const pads = SHAPES.map((shape, i) => {
            const p = button(s(shape), () => tap(i), { big: true, cls: `cp-move cp-memo cp-memo-${i}` });
            p.prepend(glyph(SHAPE_PATH[shape]));
            p.disabled = true;
            return p;
        });
        const tap = (i) => {
            if (!live)
                return;
            if (i !== seq[at])
                return finish();
            at += 1;
            if (at === SEQ)
                finish();
        };
        const finish = () => {
            live = false;
            got[id] = at;
            if (id === e.a)
                return turn(e.b);
            const x = got[e.a] ?? 0, y = got[e.b] ?? 0;
            e.verdict(x === y ? null : x > y ? e.a : e.b, gap(s('memoryLine', { a: e.nameOf(e.a), x, b: e.nameOf(e.b), y, n: SEQ })), e.again);
        };
        const root = screen({
            title: s('title'), layout: 'single', cls: 'cp-forfeit cp-fill cp-memory',
            main: [status, h('div', { class: 'cp-memo-grid' }, ...pads)],
            actions: [e.end()],
        });
        show(e.stage, root);
        let step = 0;
        const play = () => {
            if (!root.isConnected)
                return;
            pads.forEach((p) => p.classList.remove('lit'));
            if (step >= SEQ) {
                live = true;
                for (const p of pads)
                    p.disabled = false;
                status.textContent = s('memoryRepeat');
                return;
            }
            window.setTimeout(() => {
                if (!root.isConnected)
                    return;
                pads[seq[step] ?? 0]?.classList.add('lit');
                step += 1;
                window.setTimeout(play, 650);
            }, 250);
        };
        window.setTimeout(play, 600);
    };
    turn(e.a);
}
export const RUN = { near, react, coin, memory };
