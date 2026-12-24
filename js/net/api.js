export const SERVER_ERROR_CODES = [
    'BAD_REQUEST', 'UNKNOWN_ACTION', 'ROOM_NOT_FOUND', 'BAD_TOKEN', 'BAD_JOIN_TOKEN', 'NOT_HOST',
    'PIN_REQUIRED', 'PIN_WRONG', 'PIN_LOCKED', 'BAD_NAME', 'ROOM_FULL', 'PAYLOAD_TOO_LARGE',
    'RATE_LIMITED', 'INBOX_FULL', 'BUSY', 'TOO_MANY_ROOMS', 'SERVER_ERROR', 'HOST_ACTIVE', 'NOT_SEATED', 'REMOVED',
];
export const CLIENT_ERROR_CODES = ['NETWORK', 'TIMEOUT', 'BAD_RESPONSE', 'BAD_BACKEND_URL', 'SNAPSHOT_TOO_LARGE', 'INTENT_EXPIRED', 'BACKEND_OUTDATED', 'VIEW_TOO_LARGE'];
const RETRYABLE = new Set(['NETWORK', 'TIMEOUT', 'BUSY', 'RATE_LIMITED', 'INBOX_FULL', 'SERVER_ERROR', 'BAD_RESPONSE']);
const KNOWN = new Set([...SERVER_ERROR_CODES, ...CLIENT_ERROR_CODES]);
export function isErrorCode(code) {
    return typeof code === 'string' && KNOWN.has(code);
}
export function errorKey(code) {
    return `error.${isErrorCode(code) ? code : 'SERVER_ERROR'}`;
}
export class ApiError extends Error {
    code;
    raw;
    aborted;
    constructor(code, options = {}) {
        const known = isErrorCode(code) ? code : 'SERVER_ERROR';
        super(known);
        this.name = 'ApiError';
        this.code = known;
        this.raw = code;
        this.aborted = options.aborted ?? false;
    }
    get i18nKey() {
        return errorKey(this.code);
    }
    get retryable() {
        return RETRYABLE.has(this.code);
    }
}
export function toApiError(err) {
    return err instanceof ApiError ? err : new ApiError('NETWORK');
}
export const DEFAULT_TIMEOUT_MS = 15000;
export const CLIENT_ID_MAX = 40;
export const DEFAULT_POLL_TIMEOUT_MS = 10000;
export async function post(url, body, options = {}) {
    const doFetch = options.fetch ?? ((u, i) => fetch(u, i));
    const controller = new AbortController();
    let timedOut = false;
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
    }, timeoutMs);
    const outer = options.signal;
    const onOuterAbort = () => controller.abort();
    if (outer) {
        if (outer.aborted)
            controller.abort();
        else
            outer.addEventListener('abort', onOuterAbort, { once: true });
    }
    try {
        let res;
        try {
            res = await doFetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify(body),
                redirect: 'follow',
                credentials: 'omit',
                signal: controller.signal,
            });
        }
        catch {
            if (timedOut)
                throw new ApiError('TIMEOUT');
            throw new ApiError('NETWORK', { aborted: outer?.aborted ?? false });
        }
        if (!res.ok)
            throw new ApiError('BAD_RESPONSE');
        let text;
        try {
            text = await res.text();
        }
        catch {
            throw new ApiError(timedOut ? 'TIMEOUT' : 'NETWORK', { aborted: outer?.aborted ?? false });
        }
        let parsed;
        try {
            parsed = JSON.parse(text);
        }
        catch {
            throw new ApiError('BAD_RESPONSE');
        }
        if (!parsed || typeof parsed !== 'object' || typeof parsed.ok !== 'boolean')
            throw new ApiError('BAD_RESPONSE');
        const env = parsed;
        if (!env.ok)
            throw new ApiError(typeof env.error === 'string' ? env.error : 'SERVER_ERROR');
        return env.data;
    }
    finally {
        clearTimeout(timer);
        outer?.removeEventListener('abort', onOuterAbort);
    }
}
export const saveLines = (url, code, lists, options = {}) => post(url, { action: 'saveLines', code, lists }, options);
export const loadLines = async (url, code, options = {}) => (await post(url, { action: 'loadLines', code }, options))?.lists ?? {};
export function createRemoteBackend(url, options = {}) {
    const call = (action, input, opts = {}, timeoutMs = options.timeoutMs) => post(url, { ...input, action }, { fetch: options.fetch, signal: opts.signal, timeoutMs: opts.timeoutMs ?? timeoutMs });
    return {
        ping: async (opts) => {
            const data = await call('ping', {}, opts);
            if (!data || data.app !== 'partygame' || typeof data.version !== 'string')
                throw new ApiError('BAD_RESPONSE');
            return data;
        },
        createRoom: (input, opts) => call('createRoom', input, opts),
        join: (input, opts) => call('join', input, opts),
        poll: (input, opts) => call('poll', input, opts, options.pollTimeoutMs ?? DEFAULT_POLL_TIMEOUT_MS),
        send: (input, opts) => call('send', input, opts),
        hostWrite: (input, opts) => call('hostWrite', input, opts),
        closeRoom: (input, opts) => call('closeRoom', input, opts),
        claimHost: (input, opts) => call('claimHost', input, opts),
        leave: (input, opts) => call('leave', input, opts),
        kick: (input, opts) => call('kick', input, opts),
    };
}
export const MIN_BACKEND_VERSION = '0.2.1';
export function compareVersions(a, b) {
    const pa = a.split('.').map((x) => parseInt(x, 10) || 0);
    const pb = b.split('.').map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const d = (pa[i] ?? 0) - (pb[i] ?? 0);
        if (d !== 0)
            return d;
    }
    return 0;
}
export async function testBackend(url, options = {}) {
    const data = await createRemoteBackend(url, options).ping();
    if (compareVersions(data.version, MIN_BACKEND_VERSION) < 0)
        throw new ApiError('BACKEND_OUTDATED');
    return data;
}
export function newClientId() {
    const c = globalThis.crypto;
    if (c && typeof c.randomUUID === 'function')
        return c.randomUUID();
    return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`.slice(0, CLIENT_ID_MAX);
}
