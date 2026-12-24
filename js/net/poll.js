import { ApiError, toApiError } from "./api.js";
export const realClock = {
    now: () => Date.now(),
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (h) => clearTimeout(h),
};
export function documentVisibility() {
    const doc = globalThis.document;
    if (!doc)
        return { isHidden: () => false, subscribe: () => () => { } };
    return {
        isHidden: () => doc.visibilityState === 'hidden',
        subscribe: (cb) => {
            doc.addEventListener('visibilitychange', cb);
            return () => doc.removeEventListener('visibilitychange', cb);
        },
    };
}
export const FATAL_POLL_CODES = new Set(['ROOM_NOT_FOUND', 'BAD_TOKEN', 'UNKNOWN_ACTION', 'REMOVED']);
export const POLL_DEFAULTS = {
    intervalMs: 1500,
    idleIntervalMs: 3000,
    idleAfter: 10,
    maxBackoffMs: 20000,
    jitter: 0.2,
};
export function createPoller(options) {
    const clock = options.clock ?? realClock;
    const random = options.random ?? Math.random;
    const visibility = options.visibility ?? documentVisibility();
    const pauseWhenHidden = options.pauseWhenHidden ?? options.role !== 'host';
    const intervalMs = options.intervalMs ?? POLL_DEFAULTS.intervalMs;
    const idleIntervalMs = options.idleIntervalMs ?? POLL_DEFAULTS.idleIntervalMs;
    const idleAfter = options.idleAfter ?? POLL_DEFAULTS.idleAfter;
    const maxBackoffMs = options.maxBackoffMs ?? POLL_DEFAULTS.maxBackoffMs;
    const jitter = options.jitter ?? POLL_DEFAULTS.jitter;
    let running = false;
    let version = options.initialVersion ?? -1;
    let timer = null;
    let inFlight = null;
    let again = false;
    let errors = 0;
    let unchanged = 0;
    let nextDelayMs = 0;
    let unsubscribe = null;
    let generation = 0;
    const baseDelay = () => {
        if (errors > 0)
            return Math.min(maxBackoffMs, intervalMs * 2 ** errors);
        return unchanged >= idleAfter ? idleIntervalMs : intervalMs;
    };
    const withJitter = (ms) => Math.max(0, Math.round(ms * (1 + jitter * (2 * random() - 1))));
    const clearTimer = () => {
        if (timer !== null)
            clock.clearTimeout(timer);
        timer = null;
    };
    const schedule = (ms) => {
        clearTimer();
        if (!running)
            return;
        if (pauseWhenHidden && visibility.isHidden())
            return;
        nextDelayMs = ms;
        timer = clock.setTimeout(() => {
            timer = null;
            void tick();
        }, ms);
    };
    const tick = async () => {
        if (!running)
            return;
        if (inFlight) {
            again = true;
            return;
        }
        const controller = new AbortController();
        inFlight = controller;
        const gen = generation;
        let fatal = null;
        try {
            const data = await options.poll({ sinceVersion: version, sinceSeq: options.sinceSeq?.() ?? 0, signal: controller.signal });
            if (controller.signal.aborted)
                return;
            errors = 0;
            const stale = gen !== generation;
            if (stale)
                again = true;
            const changed = !stale && (Object.keys(data).some((k) => k !== 'version') || data.version !== version);
            if (!stale && typeof data.version === 'number')
                version = data.version;
            if (stale) {
            }
            else if (changed) {
                unchanged = 0;
                try {
                    await options.onChange(data);
                }
                catch {
                }
            }
            else {
                unchanged += 1;
            }
        }
        catch (e) {
            if (controller.signal.aborted)
                return;
            const err = toApiError(e);
            if (FATAL_POLL_CODES.has(err.code)) {
                fatal = err;
            }
            else {
                errors += 1;
                options.onError?.(err, { consecutive: errors, nextDelayMs: baseDelay() });
            }
        }
        finally {
            if (inFlight === controller)
                inFlight = null;
        }
        if (fatal) {
            stop();
            options.onFatal?.(fatal);
            return;
        }
        if (again) {
            again = false;
            schedule(0);
        }
        else {
            schedule(withJitter(baseDelay()));
        }
    };
    const onVisibility = () => {
        if (!running || !pauseWhenHidden)
            return;
        if (visibility.isHidden())
            clearTimer();
        else if (!inFlight)
            schedule(0);
    };
    function stop() {
        running = false;
        clearTimer();
        inFlight?.abort();
        inFlight = null;
        again = false;
        unsubscribe?.();
        unsubscribe = null;
    }
    return {
        start() {
            if (running)
                return;
            running = true;
            errors = 0;
            unchanged = 0;
            unsubscribe = visibility.subscribe(onVisibility);
            schedule(0);
        },
        stop,
        pollNow() {
            if (!running)
                return;
            unchanged = 0;
            if (inFlight)
                again = true;
            else
                schedule(0);
        },
        get running() {
            return running;
        },
        get version() {
            return version;
        },
        resetVersion() {
            version = -1;
            generation += 1;
        },
        get nextDelayMs() {
            return nextDelayMs;
        },
    };
}
