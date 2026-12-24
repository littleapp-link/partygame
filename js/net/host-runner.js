import { rngFor } from "../engine/local.js";
import { VIEW_MAX_CHARS } from "../games/shared/strokes.js";
import { ApiError, toApiError } from "./api.js";
export const SNAPSHOT_VERSION = 1;
export function readSnapshot(json, gameId) {
    if (json === null || json === undefined)
        return { ok: false, reason: 'NONE' };
    if (typeof json !== 'object' || Array.isArray(json))
        return { ok: false, reason: 'BAD_FORMAT' };
    const o = json;
    if (o.v !== SNAPSHOT_VERSION || typeof o.seed !== 'number' || typeof o.index !== 'number' || typeof o.lastSeq !== 'number' || !Array.isArray(o.players)) {
        return { ok: false, reason: 'BAD_FORMAT' };
    }
    if (o.game !== gameId)
        return { ok: false, reason: 'OTHER_GAME' };
    return { ok: true, snapshot: json };
}
function deepFreeze(value) {
    if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
        Object.freeze(value);
        for (const v of Object.values(value))
            deepFreeze(v);
    }
    return value;
}
const isPlainObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
function stripEnvelopeFields(intent) {
    if (!isPlainObject(intent))
        return intent;
    const o = intent;
    if (!('asHost' in o) && !('from' in o))
        return intent;
    const { asHost: _a, from: _f, ...rest } = o;
    void _a;
    void _f;
    return rest;
}
export const DEFAULT_ABSENT_MS = 20000;
export const DEFAULT_SNAPSHOT_MAX = 28000;
export function replay(plugin, snap, now = () => 0) {
    if (!snap.log)
        throw new Error('replay: snapshot has no log');
    let state = plugin.init(snap.settings, snap.players, { rng: rngFor(snap.seed, 0), now });
    for (const e of snap.log) {
        const env = e.asHost ? { from: e.from, action: e.action, asHost: true } : { from: e.from, action: e.action };
        state = plugin.reduce(state, env, { rng: rngFor(snap.seed, e.i), now });
    }
    return state;
}
export function createHostRunner(options) {
    const { backend, roomId, plugin, hostId } = options;
    const now = options.now ?? (() => Date.now());
    const isAction = options.isAction ?? ((x) => isPlainObject(x));
    const snapshotMax = options.snapshotMax ?? DEFAULT_SNAPSHOT_MAX;
    const resume = options.resume ?? null;
    if (resume && (resume.v !== SNAPSHOT_VERSION || resume.game !== plugin.id))
        throw new Error('Snapshot is for another game or format');
    const seed = resume?.seed ?? options.seed ?? (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
    let settings = (resume?.settings ?? options.settings);
    let seats = resume?.players.map((p) => ({ ...p })) ?? [];
    let state = resume?.state != null ? deepFreeze(structuredClone(resume.state)) : null;
    let index = resume?.index ?? 0;
    let lastSeq = resume?.lastSeq ?? 0;
    let log = resume?.log ? structuredClone(resume.log) : [];
    let logComplete = resume ? resume.log !== null : true;
    let present = null;
    const seen = new Map();
    const written = new Map();
    let dirty = true;
    let ackDirty = false;
    let demoted = false;
    let writing = null;
    let seatsWritten = null;
    let snapshotTooLarge = false;
    let viewTooLargeReported = false;
    const ctxAt = (i) => ({ rng: rngFor(seed, i), now });
    const changed = () => {
        try {
            options.onUpdate?.();
        }
        catch {
        }
    };
    function apply(from, action, seq, forced, asHost) {
        if (state === null || !seats.some((p) => p.id === from) || !isAction(action))
            return false;
        const i = index + 1;
        index = i;
        const env = asHost ? { from, action, asHost: true } : { from, action };
        let next;
        try {
            next = plugin.reduce(state, env, ctxAt(i));
        }
        catch {
            return false;
        }
        if (next === state)
            return false;
        state = deepFreeze(next);
        const entry = { i, from, action: structuredClone(action), seq };
        if (forced)
            entry.forced = true;
        if (asHost)
            entry.asHost = true;
        log.push(entry);
        dirty = true;
        return true;
    }
    function lobby() {
        const list = present ?? [];
        const host = list.filter((p) => p.id === hostId);
        const rest = list.filter((p) => p.id !== hostId);
        return [...host, ...rest].map((p) => ({ id: p.id, name: p.name }));
    }
    function buildSnapshot() {
        const snap = {
            v: SNAPSHOT_VERSION,
            game: plugin.id,
            seed,
            settings,
            players: seats.map((p) => ({ ...p })),
            state: state === null ? null : structuredClone(state),
            index,
            lastSeq,
            log: logComplete ? structuredClone(log) : null,
        };
        if (snap.log === null || JSON.stringify(snap).length > snapshotMax) {
            snap.log = null;
            snap.settings = null;
        }
        return snap;
    }
    async function writeOnce() {
        const pub = { status: state === null ? 'lobby' : 'playing', game: plugin.id, index };
        const priv = {};
        const pending = new Map();
        if (state !== null && present !== null) {
            for (const p of present) {
                if (!seats.some((s) => s.id === p.id))
                    continue;
                let view = plugin.viewFor(state, p.id);
                let json = JSON.stringify(view);
                if (json.length > VIEW_MAX_CHARS) {
                    view = { tooLarge: true };
                    json = JSON.stringify(view);
                    if (!viewTooLargeReported) {
                        viewTooLargeReported = true;
                        options.onError?.(new ApiError('VIEW_TOO_LARGE'));
                    }
                }
                if (written.get(p.id) !== json) {
                    priv[p.id] = view;
                    pending.set(p.id, json);
                }
            }
        }
        const snap = buildSnapshot();
        if (snap.log === null)
            logComplete = false;
        const fits = JSON.stringify(snap).length <= snapshotMax;
        const seatIds = state === null ? [] : present !== null ? seats.map((p) => p.id).filter((id) => present.some((p) => p.id === id)) : null;
        const seatsJson = seatIds ? JSON.stringify(seatIds) : null;
        await backend.hostWrite({
            roomId,
            hostToken: options.hostToken,
            public: pub,
            ...(pending.size > 0 ? { private: priv } : {}),
            snapshot: fits && state !== null ? snap : null,
            ...(seatIds && seatsJson !== seatsWritten ? { seats: seatIds } : {}),
            ackSeq: lastSeq,
        });
        for (const [id, json] of pending)
            written.set(id, json);
        if (seatsJson)
            seatsWritten = seatsJson;
        if (state !== null && !fits && !snapshotTooLarge) {
            snapshotTooLarge = true;
            options.onError?.(new ApiError('SNAPSHOT_TOO_LARGE'));
        }
        else if (fits)
            snapshotTooLarge = false;
    }
    function flush() {
        if (demoted)
            return Promise.resolve();
        if (writing)
            return writing;
        if (!dirty && !ackDirty)
            return Promise.resolve();
        let run = null;
        run = (async () => {
            await Promise.resolve();
            try {
                while ((dirty || ackDirty) && !demoted) {
                    dirty = false;
                    ackDirty = false;
                    try {
                        await writeOnce();
                    }
                    catch (e) {
                        dirty = true;
                        const err = toApiError(e);
                        if (err.code === 'NOT_HOST') {
                            demoted = true;
                            options.onDemoted?.();
                        }
                        else {
                            options.onError?.(err);
                        }
                        break;
                    }
                }
            }
            finally {
                if (writing === run)
                    writing = null;
            }
        })();
        writing = run;
        return run;
    }
    function absentPlayers(afterMs = DEFAULT_ABSENT_MS) {
        const t = now();
        return seats
            .filter((s) => s.id !== hostId)
            .filter((s) => {
            if (present === null)
                return false;
            if (!present.some((p) => p.id === s.id))
                return true;
            const info = seen.get(s.id);
            return !info || t - info.movedAt > afterMs;
        })
            .map((s) => s.id);
    }
    return {
        get started() {
            return state !== null;
        },
        get demoted() {
            return demoted;
        },
        get players() {
            return Object.freeze((state !== null ? seats : lobby()).map((p) => ({ ...p })));
        },
        get lastSeq() {
            return lastSeq;
        },
        get index() {
            return index;
        },
        get dirty() {
            return dirty || ackDirty;
        },
        async handlePoll(data) {
            if (demoted)
                return;
            let update = false;
            if (data.players) {
                const t = now();
                for (const p of data.players) {
                    const prev = seen.get(p.id);
                    if (!prev || prev.lastSeen !== p.lastSeen)
                        seen.set(p.id, { lastSeen: p.lastSeen, movedAt: t });
                }
                const before = JSON.stringify(present);
                present = data.players.map((p) => ({ ...p }));
                if (before !== JSON.stringify(present)) {
                    update = true;
                    if (state !== null)
                        dirty = true;
                    for (const id of [...written.keys()])
                        if (!present.some((p) => p.id === id))
                            written.delete(id);
                }
            }
            const inbox = [...(data.inbox ?? [])].sort((a, b) => a.seq - b.seq);
            for (const m of inbox) {
                if (typeof m.seq !== 'number' || m.seq <= lastSeq)
                    continue;
                lastSeq = m.seq;
                ackDirty = true;
                if (apply(m.playerId, stripEnvelopeFields(m.intent), m.seq, false, false))
                    update = true;
            }
            if (update)
                changed();
            await flush();
        },
        async start(chosen, shown) {
            if (state !== null)
                throw new Error('Already started');
            if (shown && shown.length && (present === null || shown.some((p) => !present.some((q) => q.id === p.id))))
                present = shown.map((p) => ({ ...p }));
            const players = lobby();
            if (players.length < plugin.minPlayers)
                throw new Error('Not enough players');
            if (players.length > plugin.maxPlayers)
                throw new Error('Too many players');
            const use = chosen !== undefined ? structuredClone(chosen) : settings;
            const initial = plugin.init(use, players.map((p) => ({ ...p })), ctxAt(0));
            settings = use;
            seats = players;
            state = deepFreeze(initial);
            index = 0;
            log = [];
            logComplete = true;
            dirty = true;
            changed();
            await flush();
        },
        async dispatch(action) {
            if (state === null)
                throw new Error('Game has not started');
            if (apply(hostId, action, null, false, true))
                changed();
            await flush();
        },
        async dispatchAs(from, action, opts) {
            if (state === null)
                throw new Error('Game has not started');
            if (apply(from, action, null, from !== hostId, opts?.asHost === true))
                changed();
            await flush();
        },
        async forceResolve(resolver, absentAfterMs) {
            if (state === null)
                return 0;
            const absent = absentPlayers(absentAfterMs);
            const presentIds = seats.map((s) => s.id).filter((id) => !absent.includes(id));
            const envelopes = resolver(state, { absent, present: presentIds, hostId, seats: seats.map((p) => ({ ...p })) });
            let n = 0;
            for (const env of envelopes)
                if (apply(env.from, env.action, null, true, env.asHost === true))
                    n += 1;
            if (n > 0)
                changed();
            await flush();
            return n;
        },
        absentPlayers,
        view(playerId) {
            if (state === null)
                throw new Error('Game has not started');
            if (!seats.some((p) => p.id === playerId))
                throw new Error('Unknown player');
            return structuredClone(plugin.viewFor(state, playerId));
        },
        getState() {
            if (state === null)
                throw new Error('Game has not started');
            return structuredClone(state);
        },
        getLog: () => structuredClone(log),
        snapshot: buildSnapshot,
        flush,
    };
}
