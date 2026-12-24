import { ApiError, CLIENT_ID_MAX, newClientId, toApiError } from "./api.js";
export function memoryStorage() {
    const m = new Map();
    return {
        getItem: (k) => (m.has(k) ? m.get(k) : null),
        setItem: (k, v) => void m.set(k, String(v)),
        removeItem: (k) => void m.delete(k),
    };
}
export function safeStorage() {
    try {
        const ls = globalThis.localStorage;
        if (ls) {
            const probe = '__pg_probe__';
            ls.setItem(probe, '1');
            ls.removeItem(probe);
            return ls;
        }
    }
    catch {
    }
    return memoryStorage();
}
export const DEFAULT_MAX_AGE_MS = 120000;
export const queueKey = (roomId, playerId) => `partygame.queue.${roomId}.${playerId}`;
function isItem(x) {
    if (!x || typeof x !== 'object')
        return false;
    const o = x;
    return typeof o.clientId === 'string' && o.clientId.length > 0 && o.clientId.length <= CLIENT_ID_MAX && 'intent' in o && typeof o.at === 'number';
}
export function createIntentQueue(options) {
    const storage = options.storage ?? safeStorage();
    const newId = options.newId ?? newClientId;
    const now = options.now ?? (() => Date.now());
    const maxAgeMs = options.maxAgeMs ?? DEFAULT_MAX_AGE_MS;
    const done = new Set();
    let items = load();
    let running = null;
    function load() {
        try {
            const raw = storage.getItem(options.key);
            if (!raw)
                return [];
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed))
                return [];
            const seen = new Set();
            return parsed.filter((x) => isItem(x) && !seen.has(x.clientId) && (seen.add(x.clientId), true));
        }
        catch {
            return [];
        }
    }
    function persist() {
        const known = new Set(items.map((x) => x.clientId));
        const extra = load().filter((x) => !known.has(x.clientId) && !done.has(x.clientId));
        if (extra.length > 0)
            items = [...items, ...extra].sort((a, b) => a.at - b.at);
        try {
            if (items.length === 0)
                storage.removeItem(options.key);
            else
                storage.setItem(options.key, JSON.stringify(items));
        }
        catch {
        }
    }
    function finish(item) {
        done.add(item.clientId);
        items = items.filter((x) => x.clientId !== item.clientId);
        persist();
    }
    async function run() {
        const result = { sent: 0, dropped: 0, remaining: 0, error: null };
        await Promise.resolve();
        while (items.length > 0) {
            const item = items[0];
            if (now() - item.at > maxAgeMs) {
                result.dropped += 1;
                finish(item);
                try {
                    options.onDrop?.(item, new ApiError('INTENT_EXPIRED'));
                }
                catch { }
                continue;
            }
            try {
                const r = await options.send(item);
                result.sent += 1;
                finish(item);
                try {
                    options.onSent?.(item, r);
                }
                catch { }
            }
            catch (e) {
                const err = toApiError(e);
                if (err.retryable) {
                    result.error = err;
                    break;
                }
                result.dropped += 1;
                finish(item);
                try {
                    options.onDrop?.(item, err);
                }
                catch { }
            }
        }
        result.remaining = items.length;
        running = null;
        return result;
    }
    return {
        enqueue(intent, clientId) {
            const id = clientId ?? newId();
            if (!id || id.length > CLIENT_ID_MAX)
                throw new RangeError(`clientId must be 1..${CLIENT_ID_MAX} chars`);
            if (!items.some((x) => x.clientId === id)) {
                items = [...items, { clientId: id, intent, at: now() }];
                persist();
            }
            return id;
        },
        flush() {
            if (!running)
                running = run();
            return running;
        },
        get pending() {
            return items.map((x) => ({ ...x }));
        },
        clear() {
            for (const x of items)
                done.add(x.clientId);
            for (const x of load())
                done.add(x.clientId);
            items = [];
            persist();
        },
    };
}
export function flushOnReconnect(queue, target = globalThis) {
    if (!target || typeof target.addEventListener !== 'function')
        return () => { };
    const on = () => void queue.flush();
    target.addEventListener('online', on);
    return () => target.removeEventListener('online', on);
}
