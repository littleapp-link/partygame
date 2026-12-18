export const DEFAULT_SETTINGS = { dice: 5, sides: 6, cup: true };
export const HISTORY_MAX = 30;
function init(settings, players, _ctx) {
    const int = Number.isInteger;
    if (!int(settings.dice) || settings.dice < 1 || settings.dice > 6)
        throw new Error('dice 1..6');
    if (!int(settings.sides) || settings.sides < 4 || settings.sides > 20)
        throw new Error('sides 4..20');
    if (typeof settings.cup !== 'boolean')
        throw new Error('cup boolean');
    if (players.length < 1 || players.length > 12)
        throw new Error('1 to 12 players');
    return { settings, players: players.map((p) => ({ id: p.id, name: p.name })), rolls: [], nextId: 1 };
}
function capHistory(rolls) {
    let extra = rolls.length - HISTORY_MAX;
    if (extra <= 0)
        return rolls;
    return rolls.filter((r) => (extra > 0 && r.revealed ? (extra--, false) : true));
}
const hiddenOf = (s, id) => [...s.rolls].reverse().find((r) => r.by === id && !r.revealed);
function reduce(s, env, ctx) {
    const { from, action } = env;
    if (!s.players.some((p) => p.id === from))
        return s;
    switch (action.type) {
        case 'roll': {
            const values = Array.from({ length: s.settings.dice }, () => ctx.rng.int(s.settings.sides) + 1);
            const roll = { id: s.nextId, by: from, values, at: ctx.now(), revealed: !s.settings.cup };
            const kept = s.settings.cup ? s.rolls.filter((r) => !(r.by === from && !r.revealed)) : s.rolls;
            return { ...s, rolls: capHistory([...kept, roll]), nextId: s.nextId + 1 };
        }
        case 'reveal': {
            const h = hiddenOf(s, from);
            if (!h)
                return s;
            return { ...s, rolls: s.rolls.map((r) => (r.id === h.id ? { ...r, revealed: true } : r)) };
        }
        case 'clear':
            return env.asHost === true && s.rolls.length ? { ...s, rolls: [] } : s;
        default:
            return s;
    }
}
function viewFor(s, playerId) {
    if (!s.players.some((p) => p.id === playerId))
        throw new Error('Unknown player');
    const cup = hiddenOf(s, playerId);
    return {
        settings: s.settings,
        players: s.players,
        rolls: s.rolls.map((r) => ({
            id: r.id,
            by: r.by,
            count: r.values.length,
            at: r.at,
            revealed: r.revealed,
            values: r.revealed || r.by === playerId ? r.values : null,
        })),
        me: { id: playerId, cup: cup ? cup.values : null },
    };
}
export const dice = {
    id: 'dice',
    minPlayers: 1,
    maxPlayers: 12,
    meta: { titleKey: 'game.dice.title', descriptionKey: 'game.dice.description', modes: { local: true, online: true } },
    init,
    reduce,
    viewFor,
};
