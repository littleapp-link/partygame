export const DEFAULT_SETTINGS = { winRule: 'fewest', codeLength: 4, symbols: 6, maxGuesses: 10, allowRepeats: true };
export function score(code, guess) {
    let black = 0;
    const codeLeft = new Map();
    const guessLeft = new Map();
    for (let i = 0; i < code.length; i++) {
        const c = code[i];
        const g = guess[i];
        if (c === g)
            black++;
        else {
            codeLeft.set(c, (codeLeft.get(c) ?? 0) + 1);
            guessLeft.set(g, (guessLeft.get(g) ?? 0) + 1);
        }
    }
    let white = 0;
    for (const [sym, n] of guessLeft)
        white += Math.min(n, codeLeft.get(sym) ?? 0);
    return { black, white };
}
function checkSettings(s) {
    if (s.winRule !== 'fewest' && s.winRule !== 'fastest')
        throw new Error('winRule fewest|fastest');
    const int = Number.isInteger;
    if (!int(s.codeLength) || s.codeLength < 3 || s.codeLength > 6)
        throw new Error('codeLength 3..6');
    if (!int(s.symbols) || s.symbols < 4 || s.symbols > 8)
        throw new Error('symbols 4..8');
    if (!int(s.maxGuesses) || s.maxGuesses < 4 || s.maxGuesses > 15)
        throw new Error('maxGuesses 4..15');
    if (!s.allowRepeats && s.symbols < s.codeLength)
        throw new Error('Not enough symbols without repeats');
    if (s.turnBased !== undefined && typeof s.turnBased !== 'boolean')
        throw new Error('turnBased boolean');
    if (s.turnBased && s.winRule === 'fastest')
        throw new Error('fastest is for parallel (online) play only');
}
function init(settings, players, ctx) {
    checkSettings(settings);
    if (players.length < 1 || players.length > 8)
        throw new Error('1 to 8 players');
    let code;
    if (settings.allowRepeats) {
        code = Array.from({ length: settings.codeLength }, () => ctx.rng.int(settings.symbols));
    }
    else {
        const pool = ctx.rng.shuffle(Array.from({ length: settings.symbols }, (_, i) => i));
        code = pool.slice(0, settings.codeLength);
    }
    return {
        settings,
        code,
        boards: players.map((p) => ({ id: p.id, name: p.name, guesses: [], solvedAt: null })),
        phase: 'playing',
        winner: null,
        endReason: null,
        tieBreak: false,
    };
}
const finished = (s, b) => b.solvedAt !== null || b.guesses.length >= s.settings.maxGuesses;
function validCode(s, code) {
    if (!Array.isArray(code) || code.length !== s.codeLength)
        return false;
    if (!code.every((x) => Number.isInteger(x) && x >= 0 && x < s.symbols))
        return false;
    return s.allowRepeats || new Set(code).size === code.length;
}
function pickWinner(s) {
    const solved = s.boards
        .map((b, seat) => ({ b, seat }))
        .filter((x) => x.b.solvedAt !== null)
        .sort((x, y) => {
        const byGuesses = x.b.guesses.length - y.b.guesses.length;
        const byTime = x.b.solvedAt - y.b.solvedAt;
        const [first, second] = s.settings.winRule === 'fastest' ? [byTime, byGuesses] : [byGuesses, byTime];
        return first || second || x.seat - y.seat;
    });
    return solved[0]?.b.id ?? null;
}
function finish(s, host) {
    const winner = pickWinner(s);
    const w = s.boards.find((b) => b.id === winner);
    const tieBreak = !!w &&
        s.boards.some((b) => b.id !== w.id &&
            b.solvedAt !== null &&
            (s.settings.winRule === 'fastest' ? b.solvedAt === w.solvedAt : b.guesses.length === w.guesses.length));
    const endReason = host ? 'host' : s.boards.some((b) => b.solvedAt !== null) ? 'solved' : 'allFinished';
    return { ...s, phase: 'gameOver', winner, endReason, tieBreak };
}
const unfinished = (s) => s.boards.filter((b) => !finished(s, b));
function roundOf(s) {
    const open = unfinished(s);
    if (open.length)
        return Math.min(...open.map((b) => b.guesses.length)) + 1;
    return Math.max(0, ...s.boards.map((b) => b.guesses.length));
}
function turnOf(s) {
    if (!s.settings.turnBased || s.phase !== 'playing')
        return null;
    const r = roundOf(s) - 1;
    return unfinished(s).find((b) => b.guesses.length === r)?.id ?? null;
}
function settle(s) {
    if (s.settings.turnBased) {
        const solved = s.boards.filter((b) => b.solvedAt !== null).map((b) => b.guesses.length);
        const best = solved.length ? Math.min(...solved) : Infinity;
        const open = unfinished(s);
        if (open.length === 0 || (solved.length > 0 && open.every((b) => b.guesses.length >= best)))
            return finish(s, false);
        return s;
    }
    if (s.settings.winRule === 'fastest' && s.boards.some((b) => b.solvedAt !== null))
        return finish(s, false);
    const solvedCounts = s.boards.filter((b) => b.solvedAt !== null).map((b) => b.guesses.length);
    const best = solvedCounts.length ? Math.min(...solvedCounts) : Infinity;
    const someoneCanWin = s.boards.some((b) => !finished(s, b) && b.guesses.length + 1 < best);
    const allDone = s.boards.every((b) => finished(s, b));
    if (allDone || (solvedCounts.length > 0 && !someoneCanWin))
        return finish(s, false);
    return s;
}
function reduce(s, env, ctx) {
    const { from, action } = env;
    if (s.phase !== 'playing')
        return s;
    const idx = s.boards.findIndex((b) => b.id === from);
    if (idx < 0)
        return s;
    if (action.type === 'end') {
        return env.asHost === true ? finish(s, true) : s;
    }
    if (action.type !== 'guess')
        return s;
    const board = s.boards[idx];
    if (finished(s, board) || !validCode(s.settings, action.code))
        return s;
    if (s.settings.turnBased && turnOf(s) !== from)
        return s;
    const { black, white } = score(s.code, action.code);
    const guess = { code: [...action.code], black, white };
    const solved = black === s.settings.codeLength;
    const updated = {
        ...board,
        guesses: [...board.guesses, guess],
        solvedAt: solved ? ctx.now() : null,
    };
    return settle({ ...s, boards: s.boards.map((b, i) => (i === idx ? updated : b)) });
}
function viewFor(s, playerId) {
    const mine = s.boards.find((b) => b.id === playerId);
    if (!mine)
        throw new Error('Unknown player');
    const over = s.phase === 'gameOver';
    return {
        phase: s.phase,
        settings: s.settings,
        me: { id: mine.id, guesses: mine.guesses, solved: mine.solvedAt !== null, finished: finished(s, mine) },
        players: s.boards.map((b) => ({
            id: b.id,
            name: b.name,
            used: b.guesses.length,
            solved: b.solvedAt !== null,
            finished: finished(s, b),
        })),
        winner: over ? s.winner : null,
        round: roundOf(s),
        turn: turnOf(s),
        endReason: over ? s.endReason : null,
        tieBreak: over ? s.tieBreak : false,
        code: over ? s.code : null,
        boards: over ? s.boards.map((b) => ({ id: b.id, guesses: b.guesses, solvedAt: b.solvedAt })) : null,
    };
}
export const codeBreaker = {
    id: 'code-breaker',
    minPlayers: 1,
    maxPlayers: 8,
    meta: {
        titleKey: 'game.codeBreaker.title',
        descriptionKey: 'game.codeBreaker.description',
        modes: { local: true, online: true },
    },
    init,
    reduce,
    viewFor,
};
