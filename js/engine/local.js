import { createRng } from "./types.js";
function deepFreeze(value) {
    if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
        Object.freeze(value);
        for (const v of Object.values(value))
            deepFreeze(v);
    }
    return value;
}
export const ENGINE_VERSION = 2;
export function rngFor(seed, index) {
    return createRng((seed + Math.imul(index + 1, 0x9e3779b9)) >>> 0);
}
export function createLocalRoom(plugin, settings, options = {}) {
    return buildLocalRoom(plugin, settings, options, null);
}
function buildLocalRoom(plugin, settings, options, restore) {
    const seed = options.seed ?? Date.now();
    const liveNow = options.now ?? (() => Date.now());
    const ctxAt = (index, t) => ({ rng: rngFor(seed, index), now: () => t });
    const log = [];
    let startedAt = null;
    let actionIndex = 0;
    const players = [];
    let state;
    let nextId = 1;
    const requireState = () => {
        if (state === undefined)
            throw new Error('Game has not started');
        return state;
    };
    const apply = (i, t, from, action, asHost) => {
        const current = requireState();
        const envelope = asHost ? { from, action, asHost: true } : { from, action };
        actionIndex = i;
        state = deepFreeze(plugin.reduce(current, envelope, ctxAt(i, t)));
        log.push({ i, from, action: structuredClone(action), t, asHost });
    };
    const dispatch = (from, action, opts) => {
        requireState();
        if (!players.some((p) => p.id === from))
            throw new Error('Unknown player');
        apply(actionIndex + 1, liveNow(), from, action, opts?.asHost === true);
    };
    if (restore) {
        for (const p of restore.players)
            players.push({ id: p.id, name: p.name });
        nextId = players.length + 1;
        if (players.some((p, k) => p.id !== `p${k + 1}`))
            throw new Error('Snapshot seats are out of order');
        if (restore.startedAt !== null) {
            startedAt = restore.startedAt;
            state = deepFreeze(plugin.init(settings, players.map((p) => ({ ...p })), ctxAt(0, startedAt)));
            for (const e of restore.log) {
                if (!Number.isInteger(e.i) || e.i <= actionIndex)
                    throw new Error('Snapshot log out of order');
                apply(e.i, e.t, e.from, e.action, e.asHost === true);
            }
        }
    }
    return {
        get players() {
            return Object.freeze(players.map((p) => ({ ...p })));
        },
        get started() {
            return state !== undefined;
        },
        addPlayer(name) {
            if (state !== undefined)
                throw new Error('Cannot add players after start');
            if (players.length >= plugin.maxPlayers)
                throw new Error('Room is full');
            const player = { id: `p${nextId++}`, name };
            players.push(player);
            return { ...player };
        },
        start() {
            if (state !== undefined)
                throw new Error('Already started');
            if (players.length < plugin.minPlayers)
                throw new Error('Not enough players');
            startedAt = liveNow();
            state = deepFreeze(plugin.init(settings, players.map((p) => ({ ...p })), ctxAt(0, startedAt)));
        },
        dispatch,
        dispatchAsHost(action, from) {
            if (players.length === 0)
                throw new Error('No players');
            dispatch(from ?? players[0].id, action, { asHost: true });
        },
        view(playerId) {
            if (!players.some((p) => p.id === playerId))
                throw new Error('Unknown player');
            return structuredClone(plugin.viewFor(requireState(), playerId));
        },
        getState: () => structuredClone(requireState()),
        outcome: () => (state === undefined || !plugin.outcome ? null : structuredClone(plugin.outcome(state))),
        snapshot: () => ({
            v: 1,
            engine: ENGINE_VERSION,
            game: plugin.id,
            seed,
            settings: structuredClone(settings),
            players: players.map((p) => ({ id: p.id, name: p.name })),
            startedAt,
            log: structuredClone(log),
        }),
    };
}
export function restoreLocalRoom(plugin, snapshot, options = {}) {
    if (!snapshot || snapshot.v !== 1 || snapshot.game !== plugin.id)
        throw new Error('Snapshot does not match this game');
    if (snapshot.engine !== ENGINE_VERSION)
        throw new Error('Snapshot is from another engine version');
    return buildLocalRoom(plugin, snapshot.settings, { ...options, seed: snapshot.seed }, snapshot);
}
