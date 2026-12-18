import { standings } from "../../../engine/session.js";
const isObj = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
export function isAction(x) {
    if (!isObj(x))
        return false;
    if (x.type === 'end')
        return true;
    return x.type === 'guess' && Array.isArray(x.code) && x.code.length <= 6 && x.code.every((n) => Number.isInteger(n));
}
export function viewOutcome(v) {
    if (v.phase !== 'gameOver')
        return null;
    const ids = v.players.map((p) => p.id);
    if (v.settings.style === 'crew') {
        if (v.endReason !== 'solved')
            return { winners: [], points: {} };
        const pts = Math.max(1, v.settings.maxGuesses - (v.crew?.used ?? 0) + 1);
        return { winners: ids, points: Object.fromEntries(ids.map((id) => [id, pts])) };
    }
    return v.winner === null ? { winners: [], points: {} } : { winners: [v.winner], points: { [v.winner]: 1 } };
}
export function showBoard(s, crew) {
    const rows = standings(s);
    if (!rows.some((r) => r.points > 0))
        return false;
    return !(crew && rows.every((r) => r.points === rows[0]?.points));
}
