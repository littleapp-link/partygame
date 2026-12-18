export const DEFAULT_SETTINGS = { winRule: 'fewest', codeLength: 4, symbols: 6, maxGuesses: 10, allowRepeats: true };
export const CREW_ID = 'crew';
const isCrew = (s) => s.settings.style === 'crew';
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
    if (s.style !== undefined && s.style !== 'race' && s.style !== 'crew')
        throw new Error('style race|crew');
    if (s.style === 'crew' && s.winRule !== 'fewest')
        throw new Error('crew requires winRule fewest');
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
    if (settings.style === 'crew') {
        return {
            settings,
            code,
            boards: [{ id: CREW_ID, name: CREW_ID, guesses: [], solvedAt: null }],
            phase: 'playing',
            winner: null,
            endReason: null,
            tieBreak: false,
            seats: players.map((p) => ({ id: p.id, name: p.name })),
            guessedBy: [],
            solverId: null,
        };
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
    if (isCrew(s)) {
        const seats = s.seats ?? [];
        if (s.phase !== 'playing' || !seats.length)
            return null;
        return seats[s.boards[0].guesses.length % seats.length]?.id ?? null;
    }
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
function reduceCrew(s, env, ctx) {
    const { from, action } = env;
    if (!(s.seats ?? []).some((p) => p.id === from))
        return s;
    const board = s.boards[0];
    if (action.type === 'end') {
        return env.asHost === true ? { ...s, phase: 'gameOver', winner: null, endReason: 'host', tieBreak: false } : s;
    }
    if (action.type !== 'guess' || finished(s, board) || !validCode(s.settings, action.code))
        return s;
    if (turnOf(s) !== from)
        return s;
    const { black, white } = score(s.code, action.code);
    const solved = black === s.settings.codeLength;
    const updated = { ...board, guesses: [...board.guesses, { code: [...action.code], black, white }], solvedAt: solved ? ctx.now() : null };
    const next = { ...s, boards: [updated], guessedBy: [...(s.guessedBy ?? []), from] };
    if (solved)
        return { ...next, phase: 'gameOver', endReason: 'solved', solverId: from };
    if (finished(next, updated))
        return { ...next, phase: 'gameOver', endReason: 'allFinished' };
    return next;
}
function reduce(s, env, ctx) {
    const { from, action } = env;
    if (s.phase !== 'playing')
        return s;
    if (isCrew(s))
        return reduceCrew(s, env, ctx);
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
function viewForCrew(s, playerId) {
    const seats = s.seats ?? [];
    if (!seats.some((p) => p.id === playerId))
        throw new Error('Unknown player');
    const board = s.boards[0];
    const over = s.phase === 'gameOver';
    const guessedBy = s.guessedBy ?? [];
    const solved = board.solvedAt !== null;
    const done = finished(s, board);
    return {
        phase: s.phase,
        settings: s.settings,
        me: { id: playerId, guesses: board.guesses, solved, finished: done },
        players: seats.map((p) => ({
            id: p.id,
            name: p.name,
            used: guessedBy.filter((g) => g === p.id).length,
            solved,
            finished: done,
            heat: null,
        })),
        winner: null,
        round: board.guesses.length + (over ? 0 : 1),
        turn: turnOf(s),
        endReason: over ? s.endReason : null,
        tieBreak: false,
        code: over ? s.code : null,
        boards: over ? [{ id: board.id, guesses: board.guesses, solvedAt: board.solvedAt }] : null,
        crew: { guesses: board.guesses, guessedBy, used: board.guesses.length },
        solverId: over ? (s.solverId ?? null) : null,
    };
}
function viewFor(s, playerId) {
    if (isCrew(s))
        return viewForCrew(s, playerId);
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
            heat: b.guesses.length ? b.guesses[b.guesses.length - 1].black : null,
        })),
        winner: over ? s.winner : null,
        round: roundOf(s),
        turn: turnOf(s),
        endReason: over ? s.endReason : null,
        tieBreak: over ? s.tieBreak : false,
        code: over ? s.code : null,
        boards: over ? s.boards.map((b) => ({ id: b.id, guesses: b.guesses, solvedAt: b.solvedAt })) : null,
        crew: null,
        solverId: null,
    };
}
function outcome(s) {
    if (s.phase !== 'gameOver')
        return null;
    if (isCrew(s)) {
        if (s.endReason !== 'solved')
            return { winners: [], points: {} };
        const used = s.boards[0].guesses.length;
        const pts = Math.max(1, s.settings.maxGuesses - used + 1);
        const ids = (s.seats ?? []).map((p) => p.id);
        return { winners: ids, points: Object.fromEntries(ids.map((id) => [id, pts])) };
    }
    return s.winner === null ? { winners: [], points: {} } : { winners: [s.winner], points: { [s.winner]: 1 } };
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
    outcome,
};
