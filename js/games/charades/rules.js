import { cleanText, isInt, topIds } from "../shared/text.js";
import { mk, pack, soleTop } from "../shared/awards.js";
export const GRACE_MS = 3000;
export const MIN_PROMPTS = 10;
export const MAX_PROMPT_CHARS = 60;
export const MAX_DECK = 300;
export const DEFAULT_PASS_CAP = 3;
export const MAX_PASS_CAP = 10;
function validate(s, players) {
    const n = players.length;
    if (n < 2 || n > 12)
        throw new Error('2 to 12 players');
    if (s.style !== 'forehead' && s.style !== 'act')
        throw new Error('style forehead|act');
    if (![0, 2, 3, 4].includes(s.teamCount))
        throw new Error('teamCount 0, 2, 3 or 4');
    if (s.teamCount > 0 && n < s.teamCount * 2)
        throw new Error('At least 2 players per team');
    if (!isInt(s.rounds, 1, 10))
        throw new Error('rounds 1..10');
    if (!isInt(s.turnSeconds, 30, 180) || (s.turnSeconds - 30) % 15 !== 0)
        throw new Error('turnSeconds 30..180 step 15');
    if (typeof s.passPenalty !== 'boolean')
        throw new Error('passPenalty boolean');
    if (s.passCap !== undefined && !isInt(s.passCap, 0, MAX_PASS_CAP))
        throw new Error('passCap 0..10');
    if (s.teams !== null) {
        if (s.teamCount === 0)
            throw new Error('teams given without teamCount');
        if (!Array.isArray(s.teams) || s.teams.length !== s.teamCount)
            throw new Error('teams must have teamCount lists');
        const ids = players.map((p) => p.id);
        const seen = new Set();
        for (const team of s.teams) {
            if (!Array.isArray(team) || team.length < 2)
                throw new Error('Each team needs at least 2 players');
            for (const id of team) {
                if (!ids.includes(id) || seen.has(id))
                    throw new Error('teams must cover every player exactly once');
                seen.add(id);
            }
        }
        if (seen.size !== n)
            throw new Error('teams must cover every player exactly once');
    }
}
function cleanPrompts(prompts) {
    if (!Array.isArray(prompts))
        throw new Error('prompts must be a list');
    const out = [];
    for (const p of prompts) {
        const t = cleanText(p, MAX_PROMPT_CHARS);
        if (t === null)
            throw new Error(`Prompts must be 1..${MAX_PROMPT_CHARS} characters`);
        if (!out.includes(t))
            out.push(t);
    }
    if (out.length < MIN_PROMPTS)
        throw new Error(`At least ${MIN_PROMPTS} prompts`);
    return out;
}
function init(settings, players, ctx) {
    validate(settings, players);
    const deck = ctx.rng.shuffle(cleanPrompts(settings.prompts)).slice(0, MAX_DECK);
    let teams = [];
    if (settings.teamCount > 0) {
        if (settings.teams)
            teams = settings.teams.map((t) => t.slice());
        else {
            teams = Array.from({ length: settings.teamCount }, () => []);
            ctx.rng.shuffle(players.map((p) => p.id)).forEach((id, i) => teams[i % settings.teamCount].push(id));
        }
    }
    const s = {
        style: settings.style,
        teamCount: settings.teamCount,
        rounds: settings.rounds,
        turnSeconds: settings.turnSeconds,
        passPenalty: settings.passPenalty,
        passCap: settings.passCap ?? DEFAULT_PASS_CAP,
        phase: 'ready',
        seats: players.map((p) => ({ id: p.id, name: p.name })),
        gone: [],
        teams,
        deck,
        round: 1,
        slot: -1,
        teamPtr: teams.map(() => 0),
        turn: 0,
        turnPlayer: null,
        turnTeam: null,
        startedAt: null,
        endsAt: null,
        card: 0,
        current: null,
        turns: [],
        deckEmpty: false,
        endReason: null,
    };
    return nextTurn(s);
}
const isTeams = (s) => s.teamCount > 0;
function nextTurn(s) {
    const size = isTeams(s) ? s.teams.length : s.seats.length;
    const eligible = (slot) => isTeams(s)
        ? s.teams[slot].some((id) => !s.gone.includes(id))
        : !s.gone.includes(s.seats[slot].id);
    let { round, slot } = s;
    const base = { ...s, turnPlayer: null, turnTeam: null, startedAt: null, endsAt: null, card: 0, current: null };
    for (let guard = 0; guard <= size * (s.rounds + 1); guard++) {
        slot += 1;
        if (slot >= size) {
            slot = 0;
            round += 1;
        }
        if (round > s.rounds)
            return { ...base, phase: 'gameOver', round: s.rounds, endReason: 'rounds' };
        if (!eligible(slot))
            continue;
        let player;
        let teamPtr = s.teamPtr;
        if (isTeams(s)) {
            const team = s.teams[slot];
            let i = s.teamPtr[slot];
            while (s.gone.includes(team[i % team.length]))
                i++;
            player = team[i % team.length];
            teamPtr = s.teamPtr.map((p, t) => (t === slot ? (i + 1) % team.length : p));
        }
        else {
            player = s.seats[slot].id;
        }
        return {
            ...base,
            phase: 'ready',
            round,
            slot,
            teamPtr,
            turn: s.turn + 1,
            turnPlayer: player,
            turnTeam: isTeams(s) ? slot : null,
        };
    }
    return { ...base, phase: 'gameOver', endReason: 'noPlayers' };
}
const curTurn = (s) => s.turns[s.turns.length - 1];
const withCurTurn = (s, rec) => [...s.turns.slice(0, -1), rec];
function finishTurn(s, phase) {
    const rec = curTurn(s);
    const cards = s.current !== null ? [...rec.cards, { text: s.current, result: 'unfinished', by: null }] : rec.cards;
    const deck = s.deckEmpty ? s.deck : s.deck.slice(1);
    return { ...s, phase, turns: withCurTurn(s, { ...rec, cards }), current: null, deck, deckEmpty: s.deckEmpty || deck.length === 0 };
}
const passesUsed = (rec) => rec.cards.filter((c) => c.result === 'pass').length;
function play(s, from, card, result, ctx) {
    if (s.phase !== 'play' || from !== s.turnPlayer || card !== s.card || s.current === null)
        return s;
    if (ctx.now() > s.endsAt + GRACE_MS)
        return s;
    const rec = curTurn(s);
    if (result === 'pass' && s.passCap > 0 && passesUsed(rec) >= s.passCap)
        return s;
    const turns = withCurTurn(s, { ...rec, cards: [...rec.cards, { text: s.current, result, by: null }] });
    if (s.deck.length === 0) {
        return { ...s, turns, card: s.card + 1, current: null, phase: 'turnEnd', deckEmpty: true };
    }
    return { ...s, turns, card: s.card + 1, current: s.deck[0], deck: s.deck.slice(1) };
}
function reduce(s, env, ctx) {
    const { from } = env;
    const action = env.action;
    if (!action || typeof action !== 'object' || !s.seats.some((x) => x.id === from))
        return s;
    const isHost = env.asHost === true;
    switch (action.type) {
        case 'start': {
            if (s.phase !== 'ready' || from !== s.turnPlayer || s.deck.length === 0)
                return s;
            const startedAt = ctx.now();
            const last = s.turns[s.turns.length - 1];
            const resumed = last !== undefined && last.turn === s.turn && !last.skipped;
            const rec = resumed ? last : { turn: s.turn, round: s.round, player: from, team: s.turnTeam, skipped: false, cards: [] };
            return {
                ...s,
                phase: 'play',
                startedAt,
                endsAt: startedAt + s.turnSeconds * 1000,
                card: rec.cards.length,
                current: s.deck[0],
                deck: s.deck.slice(1),
                turns: resumed ? s.turns : [...s.turns, rec],
            };
        }
        case 'undo': {
            if (s.phase !== 'play' || from !== s.turnPlayer || action.card !== s.card - 1 || s.current === null)
                return s;
            if (ctx.now() > s.endsAt + GRACE_MS)
                return s;
            const rec = curTurn(s);
            const last = rec.cards[rec.cards.length - 1];
            if (!last || last.result === 'unfinished' || rec.cards.length !== s.card)
                return s;
            return {
                ...s,
                turns: withCurTurn(s, { ...rec, cards: rec.cards.slice(0, -1) }),
                card: s.card - 1,
                current: last.text,
                deck: [s.current, ...s.deck],
            };
        }
        case 'restartTurn': {
            if (s.phase !== 'play' || !isHost)
                return s;
            const ended = finishTurn(s, 'turnEnd');
            if (ended.deckEmpty)
                return ended;
            return { ...ended, phase: 'ready', startedAt: null, endsAt: null, current: null };
        }
        case 'correct':
        case 'pass':
            return play(s, from, action.card, action.type, ctx);
        case 'timeUp':
            if (s.phase !== 'play' || from !== s.turnPlayer)
                return s;
            return finishTurn(s, 'turnEnd');
        case 'endTurn':
            if (s.phase !== 'play' || !isHost || ctx.now() < s.endsAt + GRACE_MS)
                return s;
            return finishTurn(s, 'turnEnd');
        case 'skipTurn': {
            if (s.phase !== 'ready' || !isHost)
                return s;
            return skipReadyTurn(s);
        }
        case 'assign': {
            if (s.phase !== 'turnEnd' || s.style !== 'act' || isTeams(s))
                return s;
            if (from !== s.turnPlayer && !isHost)
                return s;
            const rec = curTurn(s);
            if (!isInt(action.card, 0, rec.cards.length - 1) || rec.cards[action.card]?.result !== 'correct')
                return s;
            const to = action.to;
            if (to !== null && (typeof to !== 'string' || to === s.turnPlayer || !s.seats.some((x) => x.id === to)))
                return s;
            const cards = rec.cards.map((c, i) => (i === action.card ? { ...c, by: to } : c));
            return { ...s, turns: withCurTurn(s, { ...rec, cards }) };
        }
        case 'continue': {
            if (s.phase !== 'turnEnd' || (from !== s.turnPlayer && !isHost))
                return s;
            if (s.deckEmpty)
                return { ...s, phase: 'gameOver', endReason: 'deckEmpty', turnPlayer: null, turnTeam: null };
            return nextTurn(s);
        }
        case 'end': {
            if (s.phase === 'gameOver' || !isHost)
                return s;
            const done = s.phase === 'play' ? finishTurn(s, 'gameOver') : { ...s, phase: 'gameOver' };
            return { ...done, endReason: 'ended', turnPlayer: null, turnTeam: null, current: null };
        }
        case 'drop': {
            if (!isHost || s.phase === 'gameOver' || typeof action.player !== 'string')
                return s;
            if (!s.seats.some((x) => x.id === action.player) || s.gone.includes(action.player))
                return s;
            const next = { ...s, gone: [...s.gone, action.player] };
            if (action.player !== s.turnPlayer)
                return next;
            if (s.phase === 'ready')
                return skipReadyTurn(next);
            if (s.phase === 'play')
                return finishTurn(next, 'turnEnd');
            return next;
        }
        case 'rejoin': {
            if (!isHost || typeof action.player !== 'string' || !s.gone.includes(action.player))
                return s;
            return { ...s, gone: s.gone.filter((id) => id !== action.player) };
        }
        default:
            return s;
    }
}
function skipReadyTurn(s) {
    const rec = { turn: s.turn, round: s.round, player: s.turnPlayer, team: s.turnTeam, skipped: true, cards: [] };
    return nextTurn({ ...s, turns: [...s.turns, rec] });
}
export function scoresOf(s) {
    const scores = {};
    for (const x of s.seats)
        scores[x.id] = 0;
    const teamScores = s.teams.map(() => 0);
    const bonus = s.style === 'act' && !isTeams(s);
    for (const rec of s.turns) {
        for (const c of rec.cards) {
            const pts = c.result === 'correct' ? 1 : c.result === 'pass' && s.passPenalty ? -1 : 0;
            scores[rec.player] = (scores[rec.player] ?? 0) + pts;
            if (rec.team !== null)
                teamScores[rec.team] = (teamScores[rec.team] ?? 0) + pts;
            if (bonus && c.result === 'correct' && c.by !== null)
                scores[c.by] = (scores[c.by] ?? 0) + 1;
        }
    }
    return { scores, teamScores };
}
function viewFor(s, playerId) {
    if (!s.seats.some((x) => x.id === playerId))
        throw new Error('Unknown player');
    const { scores, teamScores } = scoresOf(s);
    const inTurn = s.phase === 'play' || s.phase === 'turnEnd';
    const rec = inTurn && s.turns.length ? curTurn(s) : null;
    const playingMe = s.phase === 'play' && playerId === s.turnPlayer;
    const over = s.phase === 'gameOver';
    const teamOf = (id) => {
        const t = s.teams.findIndex((team) => team.includes(id));
        return t < 0 ? null : t;
    };
    let winners = null;
    if (over) {
        winners = isTeams(s)
            ? topIds(Object.fromEntries(teamScores.map((v, i) => [String(i), v])), s.teams.map((_, i) => String(i)))
            : topIds(scores, s.seats.map((x) => x.id));
    }
    return {
        phase: s.phase,
        style: s.style,
        round: s.round,
        rounds: s.rounds,
        turn: s.turn,
        turnSeconds: s.turnSeconds,
        passPenalty: s.passPenalty,
        passCap: s.passCap ?? 0,
        passesLeft: playingMe && (s.passCap ?? 0) > 0 && rec ? Math.max(0, (s.passCap ?? 0) - passesUsed(rec)) : null,
        teamCount: s.teamCount,
        players: s.seats.map((x) => ({ id: x.id, name: x.name, team: teamOf(x.id), gone: s.gone.includes(x.id) })),
        teams: s.teams,
        scores,
        teamScores,
        turnPlayer: s.turnPlayer,
        turnTeam: s.turnTeam,
        startedAt: s.phase === 'play' ? s.startedAt : null,
        endsAt: s.phase === 'play' ? s.endsAt : null,
        card: s.card,
        correctCount: rec ? rec.cards.filter((c) => c.result === 'correct').length : 0,
        passCount: rec ? rec.cards.filter((c) => c.result === 'pass').length : 0,
        turnCards: s.phase === 'turnEnd' && rec ? rec.cards : null,
        history: over ? s.turns : null,
        awards: over ? awards(s) : null,
        winners,
        endReason: s.endReason,
        me: {
            id: playerId,
            prompt: playingMe ? s.current : null,
            nextPrompt: playingMe ? (s.deck[0] ?? null) : null,
        },
    };
}
export function awards(s) {
    if (s.phase !== 'gameOver')
        return [];
    const ids = s.seats.map((x) => x.id);
    const guessed = {};
    const acted = {};
    const passed = {};
    for (const t of s.turns) {
        for (const c of t.cards) {
            if (c.result === 'correct') {
                acted[t.player] = (acted[t.player] ?? 0) + 1;
                if (c.by !== null)
                    guessed[c.by] = (guessed[c.by] ?? 0) + 1;
            }
            else if (c.result === 'pass')
                passed[t.player] = (passed[t.player] ?? 0) + 1;
        }
    }
    return pack([
        mk('act.guesser', soleTop(guessed, ids, { min: 2 })),
        mk('act.actor', soleTop(acted, ids, { min: 2 })),
    ]);
}
function outcome(s) {
    if (s.phase !== 'gameOver')
        return null;
    const { scores, teamScores } = scoresOf(s);
    const points = {};
    if (isTeams(s)) {
        const top = topIds(Object.fromEntries(teamScores.map((v, i) => [String(i), v])), s.teams.map((_, i) => String(i)));
        const winners = [];
        s.teams.forEach((team, i) => {
            for (const id of team) {
                if ((teamScores[i] ?? 0) > 0)
                    points[id] = teamScores[i];
                if (top.includes(String(i)))
                    winners.push(id);
            }
        });
        return { winners, points };
    }
    for (const x of s.seats)
        if ((scores[x.id] ?? 0) > 0)
            points[x.id] = scores[x.id];
    return { winners: topIds(scores, s.seats.map((x) => x.id)), points };
}
export const charades = {
    id: 'charades',
    minPlayers: 2,
    maxPlayers: 12,
    meta: { titleKey: 'game.charades.title', descriptionKey: 'game.charades.description', modes: { local: true, online: true } },
    init,
    reduce,
    viewFor,
    outcome,
};
