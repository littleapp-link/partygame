import { ApiError, toApiError } from "../../net/api.js";
import { createPoller } from "../../net/poll.js";
import { createIntentQueue, flushOnReconnect, queueKey } from "../../net/queue.js";
import { createHostRunner, readSnapshot } from "../../net/host-runner.js";
import { putRecord, dropRecord } from "./store.js";
import { CLAIM_WAIT_MS } from "./flags.js";
export const HOST_SLOW_MS = 20000;
export function createSession(backend, record, game, ev, opts = {}) {
    const claimWaitMs = opts.claimWaitMs ?? CLAIM_WAIT_MS;
    const rec = { ...record };
    const state = {
        phase: 'connecting', role: rec.hostToken ? 'host' : 'player', me: rec.playerId, hostId: null, players: [],
        view: null, net: 'ok', pending: 0, hostSlow: false, goneCode: null, claimAt: Date.now() + claimWaitMs, claiming: false,
    };
    let alive = false;
    let poller = null;
    let runner = null;
    let queue = null;
    let unsubQueue = null;
    let errors = 0;
    let slowTimer = null;
    let retryTimer = null;
    let wake = null;
    let lastVersion = -1;
    let claimTimer = null;
    const hasWindow = typeof window !== 'undefined' && typeof document !== 'undefined';
    const emit = () => { if (alive || state.phase === 'gone')
        ev.onState({ ...state, players: [...state.players] }); };
    const save = () => putRecord(rec);
    const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
    function netOk() {
        errors = 0;
        let changed = false;
        if (state.net !== 'ok') {
            state.net = 'ok';
            changed = true;
        }
        if (queue && state.pending !== queue.pending.length) {
            state.pending = queue.pending.length;
            changed = true;
        }
        if (changed)
            emit();
        if (queue && queue.pending.length)
            void flushQueue();
    }
    function netErr(err) {
        if (err.aborted)
            return;
        errors += 1;
        const next = isOffline() ? 'offline' : errors >= 2 || err.code === 'NETWORK' || err.code === 'TIMEOUT' ? 'reconnecting' : state.net;
        if (next !== state.net) {
            state.net = next;
            emit();
        }
    }
    const onOffline = () => { state.net = 'offline'; emit(); };
    const onOnline = () => { poller?.pollNow(); };
    const onVisible = () => { if (document.visibilityState === 'visible' && state.role === 'host')
        void lockWake(); };
    async function lockWake() {
        const wl = navigator.wakeLock;
        if (!wl || wake || state.role !== 'host' || !alive)
            return;
        try {
            wake = await wl.request('screen');
        }
        catch { }
    }
    function releaseWake() { const w = wake; wake = null; void w?.release().catch(() => { }); }
    function gone(code) {
        stopLoops();
        state.phase = 'gone';
        state.goneCode = code;
        if (code === 'ROOM_NOT_FOUND' || code === 'BAD_TOKEN' || code === 'REMOVED')
            dropRecord(rec.roomId, rec.backendUrl);
        alive = false;
        emit();
    }
    function stopLoops() {
        poller?.stop();
        poller = null;
        unsubQueue?.();
        unsubQueue = null;
        if (slowTimer)
            clearTimeout(slowTimer);
        slowTimer = null;
        if (retryTimer)
            clearTimeout(retryTimer);
        retryTimer = null;
        if (claimTimer)
            clearTimeout(claimTimer);
        claimTimer = null;
        releaseWake();
    }
    function ingest(d) {
        if (d.players)
            state.players = d.players.map((p) => ({ ...p }));
        if ('hostId' in d)
            state.hostId = d.hostId ?? null;
        if (d.version !== lastVersion) {
            lastVersion = d.version;
            state.hostSlow = false;
            if (slowTimer) {
                clearTimeout(slowTimer);
                slowTimer = null;
            }
            state.claimAt = Date.now() + claimWaitMs;
        }
        if (state.hostId === null)
            state.claimAt = 0;
        armClaimTimer();
    }
    function armClaimTimer() {
        if (claimTimer) {
            clearTimeout(claimTimer);
            claimTimer = null;
        }
        if (!alive || state.role !== 'player')
            return;
        const left = state.claimAt - Date.now();
        if (left <= 0)
            return;
        claimTimer = setTimeout(() => { claimTimer = null; if (alive) {
            emit();
            armClaimTimer();
        } }, Math.min(left + 50, 30000));
    }
    function startPlayer() {
        if (!alive)
            return;
        state.role = 'player';
        state.claimAt = Date.now() + claimWaitMs;
        runner = null;
        releaseWake();
        queue = createIntentQueue({
            key: queueKey(rec.roomId, rec.playerId),
            send: (it) => backend.send({ roomId: rec.roomId, token: rec.playerToken, clientId: it.clientId, intent: it.intent }),
            onDrop: (_it, err) => ev.onNotice('error', err.code),
        });
        state.pending = queue.pending.length;
        unsubQueue = flushOnReconnect(queue);
        poller = createPoller({
            role: 'player',
            poll: async (r) => {
                try {
                    const d = await backend.poll({ roomId: rec.roomId, token: rec.playerToken, sinceVersion: r.sinceVersion }, { signal: r.signal });
                    netOk();
                    return d;
                }
                catch (e) {
                    throw toApiError(e);
                }
            },
            onChange: (d) => {
                if (d.game && rec.game && d.game !== rec.game) {
                    ev.onNotice('game', d.game);
                    return;
                }
                ingest(d);
                const pub = d.public;
                if (d.public !== undefined)
                    state.phase = pub && pub.status === 'playing' ? 'playing' : 'lobby';
                if ('private' in d)
                    state.view = d.private ?? null;
                if (state.phase !== 'playing')
                    state.view = null;
                emit();
            },
            onError: (err) => netErr(err),
            onFatal: (err) => gone(err.code),
        });
        poller.start();
        armClaimTimer();
        if (queue.pending.length)
            void flushQueue();
        emit();
    }
    async function flushQueue() {
        const q = queue;
        if (!q)
            return;
        const r = await q.flush();
        if (!alive || q !== queue)
            return;
        state.pending = q.pending.length;
        if (r.error)
            netErr(r.error);
        else if (r.sent > 0) {
            netOk();
            armSlow();
        }
        poller?.pollNow();
        emit();
    }
    function armSlow() {
        if (slowTimer)
            return;
        slowTimer = setTimeout(() => { slowTimer = null; if (alive && state.role === 'player') {
            state.hostSlow = true;
            emit();
        } }, HOST_SLOW_MS);
    }
    function makeRunner(resume) {
        return createHostRunner({
            backend, roomId: rec.roomId, hostToken: rec.hostToken, hostId: rec.playerId,
            plugin: game.plugin, settings: game.defaultSettings(Math.max(1, state.players.length)),
            resume: resume.ok ? resume.snapshot : null,
            ...(game.isAction ? { isAction: game.isAction } : {}),
            onError: (err) => {
                if (err.retryable)
                    netErr(err);
                else
                    ev.onNotice('error', err.code);
            },
            onDemoted: () => demote(),
            onUpdate: () => hostRefresh(),
        });
    }
    async function leavers(before, now) {
        const r = runner;
        if (!r || !r.started)
            return;
        for (const p of before) {
            if (p.id === rec.playerId || now.some((x) => x.id === p.id) || !r.players.some((s) => s.id === p.id))
                continue;
            ev.onNotice('playerLeft', p.name);
            for (const step of game.onLeave?.(p.id) ?? []) {
                try {
                    if (step.from === 'leaver')
                        await r.dispatchAs(p.id, step.action, { asHost: step.asHost === true });
                    else
                        await r.dispatch(step.action);
                }
                catch { }
            }
        }
    }
    function hostRefresh() {
        if (!runner || state.role !== 'host')
            return;
        state.phase = runner.started ? 'playing' : 'lobby';
        try {
            state.view = runner.started ? runner.view(rec.playerId) : null;
        }
        catch {
            state.view = null;
        }
        state.pending = 0;
        emit();
    }
    async function startHost() {
        state.role = 'host';
        let initial;
        try {
            initial = await backend.poll({ roomId: rec.roomId, token: rec.hostToken, sinceVersion: -1, sinceSeq: 0, withSnapshot: true });
        }
        catch (e) {
            const err = toApiError(e);
            if (!alive)
                return;
            if (err.code === 'BAD_TOKEN') {
                demote();
                return;
            }
            if (err.code === 'ROOM_NOT_FOUND' || err.code === 'UNKNOWN_ACTION') {
                gone(err.code);
                return;
            }
            netErr(err);
            retryTimer = setTimeout(() => { retryTimer = null; if (alive)
                void startHost(); }, Math.min(20000, 1500 * 2 ** Math.min(errors, 4)));
            return;
        }
        if (!alive)
            return;
        netOk();
        ingest(initial);
        const snap = readSnapshot(initial.snapshot, game.plugin.id);
        const wasPlaying = initial.public?.status === 'playing';
        let r;
        try {
            r = makeRunner(snap);
        }
        catch {
            r = makeRunner({ ok: false, reason: 'BAD_FORMAT' });
        }
        if (!snap.ok && wasPlaying)
            ev.onNotice('cantResume');
        runner = r;
        await r.handlePoll(initial);
        if (!alive || runner !== r || state.role !== 'host')
            return;
        hostRefresh();
        void lockWake();
        const hp = createPoller({
            role: 'host',
            initialVersion: initial.version,
            sinceSeq: () => runner?.lastSeq ?? 0,
            poll: async (q) => {
                try {
                    const d = await backend.poll({ roomId: rec.roomId, token: rec.hostToken, sinceVersion: q.sinceVersion, sinceSeq: q.sinceSeq }, { signal: q.signal });
                    netOk();
                    if (runner?.dirty)
                        void runner.flush();
                    return d;
                }
                catch (e) {
                    throw toApiError(e);
                }
            },
            onChange: async (d) => {
                const before = state.players;
                ingest(d);
                await runner?.handlePoll(d);
                if (d.players && runner?.started)
                    await leavers(before, d.players);
                hostRefresh();
            },
            onError: (err) => netErr(err),
            onFatal: (err) => { if (err.code === 'BAD_TOKEN')
                demote();
            else
                gone(err.code); },
        });
        if (!alive || poller)
            return;
        poller = hp;
        hp.start();
    }
    function demote() {
        if (state.role !== 'host' && !rec.hostToken)
            return;
        poller?.stop();
        poller = null;
        runner = null;
        rec.hostToken = null;
        save();
        state.view = null;
        state.phase = 'connecting';
        ev.onNotice('demoted');
        if (alive)
            startPlayer();
    }
    return {
        get state() { return state; },
        get record() { return rec; },
        game,
        start() {
            if (alive)
                return;
            alive = true;
            save();
            if (hasWindow) {
                window.addEventListener('offline', onOffline);
                window.addEventListener('online', onOnline);
                document.addEventListener('visibilitychange', onVisible);
            }
            if (isOffline())
                state.net = 'offline';
            emit();
            if (rec.hostToken)
                void startHost();
            else
                startPlayer();
        },
        stop() {
            alive = false;
            stopLoops();
            if (hasWindow) {
                window.removeEventListener('offline', onOffline);
                window.removeEventListener('online', onOnline);
                document.removeEventListener('visibilitychange', onVisible);
            }
        },
        async hostStart(settings) {
            if (!runner || runner.started)
                return;
            try {
                await runner.start(settings, state.players);
            }
            catch (e) {
                ev.onNotice('error', e instanceof ApiError ? e.code : 'BAD_REQUEST');
            }
            hostRefresh();
        },
        send(action) {
            if (state.role === 'host') {
                if (runner?.started)
                    void runner.dispatchAs(rec.playerId, action).then(hostRefresh);
                return;
            }
            if (!queue)
                return;
            queue.enqueue(action);
            state.pending = queue.pending.length;
            emit();
            void flushQueue();
        },
        hostDispatch(action) {
            if (state.role !== 'host' || !runner?.started)
                return;
            void runner.dispatch(action).then(hostRefresh);
        },
        async backToLobby() {
            const old = runner;
            if (state.role !== 'host' || !old)
                return;
            await old.flush();
            if (!alive || runner !== old || state.role !== 'host' || old.demoted)
                return;
            const fresh = makeRunner({ ok: false, reason: 'NONE' });
            runner = fresh;
            await fresh.handlePoll({ version: lastVersion, players: state.players });
            if (!alive || runner !== fresh)
                return;
            hostRefresh();
        },
        async hostKick(playerId) {
            if (state.role !== 'host' || playerId === rec.playerId)
                return;
            try {
                await backend.kick({ roomId: rec.roomId, hostToken: rec.hostToken, playerId });
                poller?.pollNow();
            }
            catch (e) {
                ev.onNotice('error', toApiError(e).code);
            }
        },
        async hostSwitchGame(id, maxPlayers) {
            const old = runner;
            if (state.role !== 'host' || !old || old.started || !id || id === rec.game)
                return;
            if (id.startsWith('cp-') !== rec.game.startsWith('cp-'))
                return;
            await old.flush();
            if (!alive || runner !== old || old.demoted || old.started || state.role !== 'host')
                return;
            try {
                await backend.hostWrite({ roomId: rec.roomId, hostToken: rec.hostToken, game: id, public: { status: 'lobby', game: id, index: 0 }, snapshot: null, seats: [], ...(maxPlayers ? { maxPlayers: Math.min(12, maxPlayers) } : {}) });
            }
            catch (e) {
                ev.onNotice('error', toApiError(e).code);
                return;
            }
            rec.game = id;
            save();
            ev.onNotice('game', id);
        },
        async claimHost() {
            if (state.role === 'host' || state.claiming || !alive)
                return;
            state.claiming = true;
            emit();
            if (queue && queue.pending.length)
                await flushQueue();
            if (!alive) {
                state.claiming = false;
                return;
            }
            let token;
            try {
                token = (await backend.claimHost({ roomId: rec.roomId, token: rec.playerToken })).hostToken;
            }
            catch (e) {
                state.claiming = false;
                if (alive) {
                    ev.onNotice('error', toApiError(e).code);
                    emit();
                }
                return;
            }
            rec.hostToken = token;
            save();
            state.claiming = false;
            if (!alive)
                return;
            const unsent = queue ? queue.pending.map((x) => x.intent) : [];
            poller?.stop();
            poller = null;
            unsubQueue?.();
            unsubQueue = null;
            queue?.clear();
            queue = null;
            if (claimTimer) {
                clearTimeout(claimTimer);
                claimTimer = null;
            }
            state.pending = 0;
            state.hostSlow = false;
            state.hostId = rec.playerId;
            state.phase = 'connecting';
            ev.onNotice('promoted');
            emit();
            await startHost();
            const r = runner;
            if (!alive || !r || !r.started || state.role !== 'host')
                return;
            for (const a of unsent)
                await r.dispatchAs(rec.playerId, a);
            if (unsent.length)
                hostRefresh();
        },
        async leave() {
            const token = state.role === 'host' && rec.hostToken ? rec.hostToken : rec.playerToken;
            this.stop();
            queue?.clear();
            dropRecord(rec.roomId, rec.backendUrl);
            try {
                await backend.leave({ roomId: rec.roomId, token });
            }
            catch { }
            ev.onNotice('left');
        },
        canStart() {
            return state.role === 'host' && !!runner && !runner.started && runner.players.length >= game.plugin.minPlayers
                && runner.players.length <= game.plugin.maxPlayers;
        },
    };
}
