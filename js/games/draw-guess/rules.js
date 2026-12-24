import { cleanStrokes, drawingChars, MAX_POINTS_CLASSIC, MAX_POINTS_WHISPER, MAX_STROKES_CLASSIC, MAX_STROKES_WHISPER, MAX_INTENT_CHARS, thinStrokes, totalPoints, VIEW_MAX_CHARS, } from "../shared/strokes.js";
import { cleanText, isInt, normGuess, topIds } from "../shared/text.js";
import { bump, mk, pack, soleTop } from "../shared/awards.js";
export const GRACE_MS = 3000;
export const MAX_WORD_CHARS = 40;
export const MAX_BATCHES = 200;
export const MAX_BATCH_STROKES = 100;
export const GUESS_LOG_VIEW = 30;
export const GUESS_LOG_STATE = 50;
export const DRAWER_BONUS_CAP = 3;
export const CLASSIC_STATE_TARGET = 24000;
const CURRENT_DRAWING_RESERVE = MAX_STROKES_CLASSIC * 22 + MAX_POINTS_CLASSIC * 4;
const MISC_RESERVE = 1500;
export const REVEAL_DRAWING_CHARS = 23000;
export const GALLERY_DRAWING_CHARS = 20000;
export function maxRoundsFor(players, choices, packSize) {
    if (players < 1 || choices < 1)
        return 0;
    return Math.max(0, Math.min(5, Math.floor(packSize / (choices * players))));
}
export const defaultSteps = (n) => Math.min(n, 6);
function cleanWords(words) {
    if (!Array.isArray(words))
        throw new Error('words must be a list');
    const out = [];
    const seen = new Set();
    for (const w of words) {
        const t = cleanText(w, MAX_WORD_CHARS);
        if (t === null || normGuess(t) === '')
            throw new Error(`Words must be 1..${MAX_WORD_CHARS} characters`);
        if (seen.has(normGuess(t)))
            continue;
        seen.add(normGuess(t));
        out.push(t);
    }
    return out;
}
function init(settings, players, ctx) {
    const n = players.length;
    const s = settings;
    if (s.variant !== 'classic' && s.variant !== 'whisper')
        throw new Error('variant classic|whisper');
    if (!isInt(s.drawSeconds, 30, 180) || s.drawSeconds % 10 !== 0)
        throw new Error('drawSeconds 30..180 step 10');
    const words = cleanWords(s.words);
    const seats = players.map((p) => ({ id: p.id, name: p.name }));
    const scores = Object.fromEntries(seats.map((x) => [x.id, 0]));
    const base = { seats, gone: [], drawSeconds: s.drawSeconds, scores, endReason: null };
    if (s.variant === 'classic') {
        if (n < 3 || n > 12)
            throw new Error('3 to 12 players');
        if (!isInt(s.rounds, 1, 5))
            throw new Error('rounds 1..5');
        if (!isInt(s.choices, 1, 4))
            throw new Error('choices 1..4');
        if (s.guessInput !== 'typed' && s.guessInput !== 'spoken')
            throw new Error('guessInput typed|spoken');
        if (typeof s.showLength !== 'boolean')
            throw new Error('showLength boolean');
        if (words.length < s.choices * s.rounds * n)
            throw new Error('Not enough words: need choices x turns');
        const deckSize = s.choices * s.rounds * n;
        const classic = {
            rounds: s.rounds,
            choices: s.choices,
            guessInput: s.guessInput,
            showLength: s.showLength,
            round: 1,
            slot: -1,
            turn: 0,
            drawerId: null,
            deck: ctx.rng.shuffle(words).slice(0, deckSize),
            options: null,
            word: null,
            startedAt: null,
            endsAt: null,
            strokes: [],
            inkSeq: 0,
            correct: [],
            guesses: [],
            history: [],
        };
        return nextClassicTurn({ ...base, variant: 'classic', phase: 'choose', classic, whisper: null });
    }
    if (n < 4 || n > 10)
        throw new Error('Doodle Chain needs 4 to 10 players');
    if (!isInt(s.guessSeconds, 15, 90) || s.guessSeconds % 5 !== 0)
        throw new Error('guessSeconds 15..90 step 5');
    if (s.startWith !== 'pack' && s.startWith !== 'write')
        throw new Error('startWith pack|write');
    if (typeof s.stars !== 'boolean')
        throw new Error('stars boolean');
    if (words.length < n)
        throw new Error('Not enough words: need one per player');
    const steps = s.steps ?? defaultSteps(n);
    if (!isInt(steps, 2, n))
        throw new Error('steps 2..players');
    const whisper = {
        startWith: s.startWith,
        stars: s.stars,
        guessSeconds: s.guessSeconds,
        steps,
        step: 0,
        endsAt: null,
        startWords: ctx.rng.shuffle(words).slice(0, n),
        chains: seats.map(() => []),
        work: {},
        revealChain: 0,
        revealItem: 0,
        revealed: 0,
        starred: {},
    };
    return startStep({ ...base, variant: 'whisper', phase: 'step', classic: null, whisper }, 0, ctx);
}
const present = (s) => s.seats.map((x) => x.id).filter((id) => !s.gone.includes(id));
function applyInk(strokes, inkSeq, a, maxPoints, maxStrokes) {
    if (a.seq !== inkSeq || inkSeq >= MAX_BATCHES)
        return null;
    if (!isInt(a.undo, 0, strokes.length))
        return null;
    const add = cleanStrokes(a.add, MAX_BATCH_STROKES);
    if (add === null || drawingChars(add) > MAX_INTENT_CHARS)
        return null;
    const next = [...strokes.slice(0, strokes.length - a.undo), ...add];
    return next.length <= maxStrokes && totalPoints(next) <= maxPoints ? next : null;
}
export function lengthPattern(word) {
    return word.trim().split(/\s+/).map((part) => Array.from(part).length);
}
export function bandPoints(elapsedMs, drawSeconds) {
    const total = drawSeconds * 1000;
    if (elapsedMs * 3 < total)
        return 3;
    if (elapsedMs * 3 < total * 2)
        return 2;
    return 1;
}
const cl = (s) => s.classic;
function nextClassicTurn(s) {
    const c = cl(s);
    const n = s.seats.length;
    let { round, slot } = c;
    const reset = { options: null, word: null, startedAt: null, endsAt: null, strokes: [], inkSeq: 0, correct: [], guesses: [], drawerId: null };
    for (let guard = 0; guard <= n * (c.rounds + 1); guard++) {
        slot += 1;
        if (slot >= n) {
            slot = 0;
            round += 1;
        }
        if (round > c.rounds)
            return { ...s, phase: 'gameOver', endReason: 'rounds', classic: { ...c, ...reset, round: c.rounds } };
        const id = s.seats[slot].id;
        if (s.gone.includes(id))
            continue;
        if (c.deck.length === 0)
            return { ...s, phase: 'gameOver', endReason: 'deckEmpty', classic: { ...c, ...reset } };
        const options = c.deck.slice(0, c.choices);
        return {
            ...s,
            phase: 'choose',
            classic: { ...c, ...reset, round, slot, turn: c.turn + 1, drawerId: id, options, deck: c.deck.slice(options.length) },
        };
    }
    return { ...s, phase: 'gameOver', endReason: 'noPlayers', classic: { ...c, ...reset } };
}
function choose(s, index, ctx) {
    const c = cl(s);
    const options = c.options;
    const word = options[index];
    const startedAt = ctx.now();
    return {
        ...s,
        phase: 'draw',
        classic: {
            ...c,
            word,
            options: null,
            deck: [...c.deck, ...options.filter((_, i) => i !== index)],
            startedAt,
            endsAt: startedAt + s.drawSeconds * 1000,
            strokes: [],
            inkSeq: 0,
            correct: [],
            guesses: [],
        },
    };
}
function abandonChoose(s) {
    const c = cl(s);
    return { ...s, classic: { ...c, deck: [...c.deck, ...(c.options ?? [])], options: null } };
}
function guessLogReserve(s) {
    const by = s.seats.reduce((a, x) => (x.id.length > a.length ? x.id : a), '');
    const worst = { by, text: 'x'.repeat(MAX_WORD_CHARS), kind: 'hidden', points: null };
    return GUESS_LOG_STATE * (JSON.stringify(worst).length + 1) + 2;
}
function fitHistory(history, budget) {
    if (JSON.stringify(history).length <= budget)
        return history;
    const meta = JSON.stringify(history.map((h) => ({ ...h, strokes: [] }))).length;
    const per = Math.max(0, Math.floor((budget - meta) / Math.max(1, history.length)) + 2);
    return history.map((h) => ({ ...h, strokes: thinStrokes(h.strokes, per) }));
}
function endClassicTurn(s, phase) {
    const c = cl(s);
    const rec = { turn: c.turn, drawerId: c.drawerId, word: c.word, strokes: c.strokes };
    const fixed = CURRENT_DRAWING_RESERVE + guessLogReserve(s) + MISC_RESERVE + JSON.stringify(c.deck).length + JSON.stringify(s.seats).length * 2;
    const history = fitHistory([...c.history, rec], Math.max(0, CLASSIC_STATE_TARGET - fixed));
    return { ...s, phase, classic: { ...c, history } };
}
function credit(c, id) {
    const st = c.stats ?? { hits: {}, firsts: {}, drawn: {} };
    return {
        hits: bump(st.hits, id),
        firsts: c.correct.length === 0 ? bump(st.firsts, id) : st.firsts,
        drawn: bump(st.drawn, c.drawerId),
    };
}
const guessersLeft = (s) => {
    const c = cl(s);
    return present(s).filter((id) => id !== c.drawerId && !c.correct.some((x) => x.id === id));
};
function reduceClassic(s, env, ctx) {
    const { from, action } = env;
    const c = cl(s);
    const isHost = env.asHost === true;
    const isDrawer = from === c.drawerId;
    switch (action.type) {
        case 'choose':
            if (s.phase !== 'choose' || !isDrawer || !isInt(action.index, 0, (c.options?.length ?? 0) - 1))
                return s;
            return choose(s, action.index, ctx);
        case 'skip':
            if (s.phase !== 'choose' || !isHost)
                return s;
            return choose(s, 0, ctx);
        case 'ink': {
            if (s.phase !== 'draw' || !isDrawer)
                return s;
            const strokes = applyInk(c.strokes, c.inkSeq, action, MAX_POINTS_CLASSIC, MAX_STROKES_CLASSIC);
            return strokes ? { ...s, classic: { ...c, strokes, inkSeq: c.inkSeq + 1 } } : s;
        }
        case 'guess': {
            if (s.phase !== 'draw' || c.guessInput !== 'typed' || isDrawer || s.gone.includes(from))
                return s;
            if (c.correct.some((x) => x.id === from))
                return s;
            const now = ctx.now();
            if (now > c.endsAt + GRACE_MS)
                return s;
            const text = cleanText(action.text, MAX_WORD_CHARS);
            if (text === null)
                return s;
            const g = normGuess(text);
            const w = normGuess(c.word);
            const log = (e) => [...c.guesses, e].slice(-GUESS_LOG_STATE);
            if (g !== w) {
                const kind = g !== '' && g.includes(w) ? 'hidden' : 'wrong';
                return { ...s, classic: { ...c, guesses: log({ by: from, text, kind, points: null }) } };
            }
            const points = bandPoints(now - c.startedAt, s.drawSeconds);
            const scores = { ...s.scores, [from]: (s.scores[from] ?? 0) + points };
            if (c.correct.length < DRAWER_BONUS_CAP)
                scores[c.drawerId] = (scores[c.drawerId] ?? 0) + 1;
            const next = {
                ...s,
                scores,
                classic: { ...c, stats: credit(c, from), correct: [...c.correct, { id: from, points }], guesses: log({ by: from, text: null, kind: 'correct', points }) },
            };
            return guessersLeft(next).length === 0 ? endClassicTurn(next, 'turnEnd') : next;
        }
        case 'award': {
            if (s.phase !== 'draw' || c.guessInput !== 'spoken' || (!isDrawer && !isHost))
                return s;
            const to = action.to;
            if (typeof to !== 'string' || to === c.drawerId || !s.seats.some((x) => x.id === to))
                return s;
            const drawer = c.drawerId;
            const scores = { ...s.scores, [to]: (s.scores[to] ?? 0) + 2, [drawer]: (s.scores[drawer] ?? 0) + 1 };
            return endClassicTurn({ ...s, scores, classic: { ...c, stats: credit(c, to), correct: [{ id: to, points: 2 }] } }, 'turnEnd');
        }
        case 'timeUp':
            if (s.phase !== 'draw' || !isDrawer)
                return s;
            return endClassicTurn(s, 'turnEnd');
        case 'endTurn':
            if (s.phase !== 'draw' || !isHost || ctx.now() < c.endsAt + GRACE_MS)
                return s;
            return endClassicTurn(s, 'turnEnd');
        case 'continue':
            if (s.phase !== 'turnEnd' || (!isDrawer && !isHost))
                return s;
            return nextClassicTurn(s);
        case 'end':
            if (!isHost)
                return s;
            if (s.phase === 'draw')
                return { ...endClassicTurn(s, 'gameOver'), endReason: 'ended' };
            if (s.phase === 'choose')
                return { ...abandonChoose(s), phase: 'gameOver', endReason: 'ended' };
            return { ...s, phase: 'gameOver', endReason: 'ended' };
        case 'drop': {
            const next = dropPlayer(s, isHost, action.player);
            if (next === s)
                return s;
            if (action.player === c.drawerId) {
                if (s.phase === 'choose')
                    return nextClassicTurn(abandonChoose(next));
                if (s.phase === 'draw')
                    return endClassicTurn(next, 'turnEnd');
            }
            if (s.phase === 'draw' && c.guessInput === 'typed' && guessersLeft(next).length === 0)
                return endClassicTurn(next, 'turnEnd');
            return next;
        }
        default:
            return s;
    }
}
function dropPlayer(s, isHost, player) {
    if (!isHost || s.phase === 'gameOver' || typeof player !== 'string')
        return s;
    if (!s.seats.some((x) => x.id === player) || s.gone.includes(player))
        return s;
    return { ...s, gone: [...s.gone, player] };
}
function viewClassic(s, playerId) {
    const c = cl(s);
    const over = s.phase === 'gameOver';
    const open = s.phase === 'turnEnd' || over;
    const isDrawer = playerId === c.drawerId;
    const meCorrect = c.correct.some((x) => x.id === playerId);
    const knows = open || (s.phase === 'draw' && (isDrawer || meCorrect));
    const visible = c.guesses.filter((g) => g.kind !== 'hidden' || knows || g.by === playerId).slice(-GUESS_LOG_VIEW);
    const view = {
        variant: 'classic',
        phase: s.phase,
        round: c.round,
        rounds: c.rounds,
        turn: c.turn,
        drawerId: over ? null : c.drawerId,
        guessInput: c.guessInput,
        drawSeconds: s.drawSeconds,
        startedAt: s.phase === 'draw' ? c.startedAt : null,
        endsAt: s.phase === 'draw' ? c.endsAt : null,
        players: s.seats.map((x) => {
            const hit = c.correct.find((y) => y.id === x.id);
            return { id: x.id, name: x.name, gone: s.gone.includes(x.id), done: !!hit, points: hit ? hit.points : null };
        }),
        strokes: s.phase === 'draw' || s.phase === 'turnEnd' ? c.strokes : [],
        inkSeq: c.inkSeq,
        length: c.showLength && s.phase === 'draw' && c.word !== null ? lengthPattern(c.word) : null,
        guesses: s.phase === 'draw' || s.phase === 'turnEnd' ? visible : [],
        answer: s.phase === 'turnEnd' ? c.word : null,
        scores: s.scores,
        history: over ? c.history : null,
        awards: over ? classicAwards(s) : null,
        winners: over ? topIds(s.scores, s.seats.map((x) => x.id)) : null,
        endReason: s.endReason,
        me: {
            id: playerId,
            options: s.phase === 'choose' && isDrawer ? c.options : null,
            word: knows && !over ? c.word : null,
            correct: meCorrect,
        },
    };
    if (view.history && JSON.stringify(view).length > VIEW_MAX_CHARS) {
        const rest = JSON.stringify({ ...view, history: [] }).length;
        view.history = fitHistory(view.history, VIEW_MAX_CHARS - 200 - rest);
    }
    return view;
}
export function classicAwards(s) {
    if (s.phase !== 'gameOver' || !s.classic?.stats)
        return [];
    const c = s.classic;
    const ids = s.seats.map((x) => x.id);
    const st = c.stats;
    return pack([
        mk('draw.eye', soleTop(st.hits, ids, { min: 2 })),
        c.guessInput === 'typed' ? mk('draw.fast', soleTop(st.firsts, ids, { min: 2 })) : null,
        mk('draw.artist', soleTop(st.drawn, ids, { min: 2 })),
    ]);
}
export function whisperAwards(s) {
    if (s.phase !== 'gameOver' || !s.whisper)
        return [];
    const w = s.whisper;
    const got = {};
    for (const v of Object.values(w.starred)) {
        const by = w.chains[v.chain]?.[v.step]?.by;
        if (by)
            got[by] = (got[by] ?? 0) + 1;
    }
    return pack([mk('doodle.stars', soleTop(got, s.seats.map((x) => x.id), { min: 2 }))]);
}
const wh = (s) => s.whisper;
const N = (s) => s.seats.length;
const mod = (a, n) => ((a % n) + n) % n;
export function stepKind(startWith, k) {
    return startWith === 'pack' ? (k % 2 === 0 ? 'draw' : 'write') : k % 2 === 0 ? 'write' : 'draw';
}
export const chainFor = (seat, k, n) => mod(seat - k, n);
function startStep(s, k, ctx) {
    const w = wh(s);
    const kind = stepKind(w.startWith, k);
    const work = {};
    for (const x of s.seats)
        work[x.id] = { strokes: [], inkSeq: 0, text: null, submitted: false };
    const endsAt = ctx.now() + (kind === 'draw' ? s.drawSeconds : w.guessSeconds) * 1000;
    return settleWhisper({ ...s, phase: 'step', whisper: { ...w, step: k, work, endsAt } }, ctx);
}
function settleWhisper(s, ctx) {
    if (s.phase !== 'step')
        return s;
    let st = s;
    for (const id of st.gone)
        if (!wh(st).work[id]?.submitted)
            st = submitFor(st, id, null);
    const w = wh(st);
    if (!st.seats.every((x) => w.work[x.id]?.submitted))
        return st;
    if (w.step + 1 < w.steps)
        return startStep(st, w.step + 1, ctx);
    return { ...st, phase: 'reveal', whisper: { ...w, endsAt: null, revealChain: 0, revealItem: 0 } };
}
function submitFor(s, id, text) {
    const w = wh(s);
    const seat = s.seats.findIndex((x) => x.id === id);
    const c = chainFor(seat, w.step, N(s));
    const kind = stepKind(w.startWith, w.step);
    const mine = w.work[id];
    let item;
    const step = w.step;
    if (kind === 'draw')
        item = { kind: 'draw', strokes: mine.strokes, by: id, step };
    else if (text === null && step === 0)
        item = { kind: 'text', text: w.startWords[c], by: null, step };
    else
        item = { kind: 'text', text: text ?? '', by: id, step };
    const chains = w.chains.map((items, i) => (i === c ? [...items, item] : items));
    const work = { ...w.work, [id]: { ...mine, strokes: [], text: kind === 'write' ? text : null, submitted: true } };
    return { ...s, whisper: { ...w, chains, work } };
}
function inputFor(s, seat, k) {
    const w = wh(s);
    const c = chainFor(seat, k, N(s));
    const items = w.chains[c];
    if (stepKind(w.startWith, k) === 'draw') {
        for (let j = k - 1; j >= 0; j--) {
            const it = items[j];
            if (it && it.kind === 'text' && it.text !== '')
                return { kind: 'text', text: it.text, fallback: j !== k - 1 };
        }
        return { kind: 'text', text: w.startWords[c], fallback: k > 0 };
    }
    if (k === 0)
        return null;
    const prev = items[k - 1];
    return { kind: 'draw', strokes: prev && prev.kind === 'draw' ? prev.strokes : [] };
}
function entriesOf(s, c) {
    const w = wh(s);
    const items = w.chains[c];
    return w.startWith === 'pack' ? [{ kind: 'text', text: w.startWords[c], by: null, step: null }, ...items] : items;
}
function toGameOver(s, reason) {
    return { ...s, phase: 'gameOver', endReason: reason, whisper: { ...wh(s), endsAt: null } };
}
function afterReveal(s) {
    const next = { ...s, whisper: { ...wh(s), revealed: N(s) } };
    return wh(s).stars ? { ...next, phase: 'starVote' } : toGameOver(next, 'chainsDone');
}
function reduceWhisper(s, env, ctx) {
    const { from, action } = env;
    const w = wh(s);
    const isHost = env.asHost === true;
    const mine = w.work[from];
    switch (action.type) {
        case 'ink': {
            if (s.phase !== 'step' || action.step !== w.step || stepKind(w.startWith, w.step) !== 'draw')
                return s;
            if (!mine || mine.submitted || s.gone.includes(from))
                return s;
            const strokes = applyInk(mine.strokes, mine.inkSeq, action, MAX_POINTS_WHISPER, MAX_STROKES_WHISPER);
            if (!strokes)
                return s;
            return { ...s, whisper: { ...w, work: { ...w.work, [from]: { ...mine, strokes, inkSeq: mine.inkSeq + 1 } } } };
        }
        case 'submit': {
            if (s.phase !== 'step' || action.step !== w.step || !mine || mine.submitted || s.gone.includes(from))
                return s;
            let text = null;
            if (stepKind(w.startWith, w.step) === 'write') {
                text = cleanText(action.text, MAX_WORD_CHARS);
                if (text === null)
                    return s;
            }
            return settleWhisper(submitFor(s, from, text), ctx);
        }
        case 'timeUp': {
            if (s.phase !== 'step' || action.step !== w.step || !mine || mine.submitted || s.gone.includes(from))
                return s;
            const text = stepKind(w.startWith, w.step) === 'write' ? cleanText(action.text, MAX_WORD_CHARS) : null;
            return settleWhisper(submitFor(s, from, text), ctx);
        }
        case 'skip': {
            if (s.phase !== 'step' || !isHost || ctx.now() < w.endsAt + GRACE_MS)
                return s;
            let st = s;
            for (const x of s.seats)
                if (!wh(st).work[x.id]?.submitted)
                    st = submitFor(st, x.id, null);
            return settleWhisper(st, ctx);
        }
        case 'next': {
            if (s.phase !== 'reveal')
                return s;
            const owner = s.seats[w.revealChain].id;
            if (!isHost && from !== owner)
                return s;
            if (w.revealItem + 1 < entriesOf(s, w.revealChain).length)
                return { ...s, whisper: { ...w, revealItem: w.revealItem + 1 } };
            if (w.revealChain + 1 < N(s))
                return { ...s, whisper: { ...w, revealChain: w.revealChain + 1, revealItem: 0, revealed: w.revealChain + 1 } };
            return afterReveal(s);
        }
        case 'star': {
            if (s.phase !== 'starVote' || from in w.starred || s.gone.includes(from))
                return s;
            if (!isInt(action.chain, 0, N(s) - 1) || !isInt(action.step, 0, w.steps - 1))
                return s;
            const item = w.chains[action.chain]?.[action.step];
            if (!item || item.by === null || item.by === from)
                return s;
            if (item.kind === 'text' ? item.text === '' : item.strokes.length === 0)
                return s;
            const starred = { ...w.starred, [from]: { chain: action.chain, step: action.step } };
            const next = { ...s, whisper: { ...w, starred } };
            return present(s).every((id) => id in starred) ? toGameOver(next, 'chainsDone') : next;
        }
        case 'closeVote':
            if (s.phase !== 'starVote' || !isHost)
                return s;
            return toGameOver(s, 'chainsDone');
        case 'end':
            if (!isHost)
                return s;
            return toGameOver(s, 'ended');
        case 'drop': {
            const next = dropPlayer(s, isHost, action.player);
            if (next === s)
                return s;
            if (s.phase === 'step')
                return settleWhisper(next, ctx);
            if (s.phase === 'starVote' && present(next).every((id) => id in w.starred))
                return toGameOver(next, 'chainsDone');
            return next;
        }
        default:
            return s;
    }
}
function thinItems(items, totalChars) {
    const drawings = items.filter((i) => i.kind === 'draw');
    const used = drawings.reduce((n, i) => n + drawingChars(i.strokes), 0);
    if (used <= totalChars)
        return items;
    const per = Math.floor(totalChars / Math.max(1, drawings.length));
    return items.map((it) => (it.kind === 'draw' ? { ...it, strokes: thinStrokes(it.strokes, per) } : it));
}
function viewWhisper(s, playerId) {
    let gallery = GALLERY_DRAWING_CHARS;
    let reveal = REVEAL_DRAWING_CHARS;
    let view = buildWhisperView(s, playerId, gallery, reveal);
    while (JSON.stringify(view).length > VIEW_MAX_CHARS && (gallery > 0 || reveal > 0)) {
        gallery = Math.floor(gallery * 0.7);
        reveal = Math.floor(reveal * 0.7);
        view = buildWhisperView(s, playerId, gallery, reveal);
    }
    return view;
}
function buildWhisperView(s, playerId, galleryChars, revealChars) {
    const w = wh(s);
    const seat = s.seats.findIndex((x) => x.id === playerId);
    const mine = w.work[playerId];
    const inStep = s.phase === 'step';
    const all = s.phase === 'starVote' || s.phase === 'gameOver';
    let chains = null;
    if (all) {
        const unrevealed = s.seats.map((_, c) => c).filter((c) => c >= w.revealed);
        const drawings = unrevealed.reduce((n, c) => n + w.chains[c].filter((i) => i.kind === 'draw').length, 0);
        const per = Math.floor(galleryChars / Math.max(1, drawings));
        chains = s.seats.map((x, c) => ({
            owner: x.id,
            entries: c < w.revealed
                ? entriesOf(s, c).map((it) => (it.kind === 'draw' ? { ...it, strokes: null } : it))
                : entriesOf(s, c).map((it) => (it.kind === 'draw' ? { ...it, strokes: thinStrokes(it.strokes, per) } : it)),
        }));
    }
    let stars = null;
    let favourites = null;
    if (s.phase === 'gameOver') {
        stars = {};
        for (const v of Object.values(w.starred))
            stars[`${v.chain}:${v.step}`] = (stars[`${v.chain}:${v.step}`] ?? 0) + 1;
        const keys = Object.keys(stars);
        favourites = topIds(stars, keys).map((k) => {
            const [chain, step] = k.split(':').map(Number);
            return { chain: chain, step: step };
        });
    }
    const done = (id) => inStep ? !!w.work[id]?.submitted : s.phase === 'starVote' ? id in w.starred : false;
    return {
        variant: 'whisper',
        phase: s.phase,
        step: w.step,
        steps: w.steps,
        stepKind: inStep ? stepKind(w.startWith, w.step) : null,
        startWith: w.startWith,
        drawSeconds: s.drawSeconds,
        guessSeconds: w.guessSeconds,
        endsAt: inStep ? w.endsAt : null,
        players: s.seats.map((x) => ({ id: x.id, name: x.name, gone: s.gone.includes(x.id), done: done(x.id) })),
        me: {
            id: playerId,
            input: inStep ? inputFor(s, seat, w.step) : null,
            ink: inStep && mine && stepKind(w.startWith, w.step) === 'draw' ? mine.strokes : null,
            inkSeq: inStep && mine ? mine.inkSeq : 0,
            text: inStep && mine ? mine.text : null,
            submitted: inStep && !!mine?.submitted,
            star: w.starred[playerId] ?? null,
        },
        reveal: s.phase === 'reveal'
            ? {
                chain: w.revealChain,
                owner: s.seats[w.revealChain].id,
                item: w.revealItem,
                total: entriesOf(s, w.revealChain).length,
                entries: thinItems(entriesOf(s, w.revealChain).slice(0, w.revealItem + 1), revealChars),
            }
            : null,
        chains,
        stars,
        favourites,
        awards: s.phase === 'gameOver' ? whisperAwards(s) : null,
        scores: s.scores,
        endReason: s.endReason,
    };
}
function reduce(s, env, ctx) {
    const { from } = env;
    const action = env.action;
    if (!action || typeof action !== 'object' || !s.seats.some((x) => x.id === from) || s.phase === 'gameOver')
        return s;
    if (action.type === 'rejoin') {
        if (env.asHost !== true || typeof action.player !== 'string' || !s.gone.includes(action.player))
            return s;
        return { ...s, gone: s.gone.filter((id) => id !== action.player) };
    }
    const clean = { from, action, ...(env.asHost === true ? { asHost: true } : {}) };
    return s.variant === 'classic' ? reduceClassic(s, clean, ctx) : reduceWhisper(s, clean, ctx);
}
function viewFor(s, playerId) {
    if (!s.seats.some((x) => x.id === playerId))
        throw new Error('Unknown player');
    return s.variant === 'classic' ? viewClassic(s, playerId) : viewWhisper(s, playerId);
}
function outcome(s) {
    if (s.phase !== 'gameOver')
        return null;
    const ids = s.seats.map((x) => x.id);
    const points = Object.fromEntries(ids.filter((id) => (s.scores[id] ?? 0) > 0).map((id) => [id, s.scores[id]]));
    return { winners: topIds(s.scores, ids), points };
}
export const drawGuess = {
    id: 'draw-guess',
    minPlayers: 3,
    maxPlayers: 12,
    meta: { titleKey: 'game.drawGuess.title', descriptionKey: 'game.drawGuess.description', modes: { local: true, online: true } },
    init,
    reduce,
    viewFor,
    outcome,
};
export const doodleChain = {
    id: 'doodle-chain',
    minPlayers: 4,
    maxPlayers: 10,
    meta: { titleKey: 'game.doodleChain.title', descriptionKey: 'game.doodleChain.description', modes: { local: true, online: true } },
    init: (settings, players, ctx) => init({ ...settings, variant: 'whisper' }, players, ctx),
    reduce,
    viewFor,
    outcome,
};
