import { h } from "../dom.js";
import { tr } from "../prefs.js";
import { svgEl } from "./icon.js";
const R = 21;
export const RING_C = 2 * Math.PI * R;
export function ringOffset(left, total, c = RING_C) {
    if (total <= 0)
        return c;
    return c * (1 - Math.min(1, Math.max(0, left / total)));
}
export const secondsLeft = (endsAt, now) => Math.max(0, Math.ceil((endsAt - now) / 1000));
export function timerRing(seconds, o = {}) {
    const warnAt = o.warnAt ?? Math.min(10, Math.ceil(seconds / 4));
    const bar = svgEl('circle', { class: 'bar', cx: 24, cy: 24, r: R, 'stroke-dasharray': RING_C.toFixed(2), 'stroke-dashoffset': 0 });
    const num = h('span', { class: 'timer-num', attrs: { 'aria-hidden': 'true' } });
    const live = h('span', { class: 'sr', attrs: { 'aria-live': 'polite' } });
    const el = h('div', { class: 'timer', attrs: { role: 'timer' } }, svgEl('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true' }, svgEl('circle', { class: 'track', cx: 24, cy: 24, r: R }), bar), num, live);
    let id, warned = false;
    let fixedEnd = o.endsAt ?? null;
    let end = fixedEnd ?? 0;
    let leftS = fixedEnd !== null ? secondsLeft(fixedEnd, Date.now()) : Math.min(seconds, Math.max(0, Math.ceil(o.startLeft ?? seconds)));
    const draw = () => {
        num.textContent = String(leftS);
        el.setAttribute('aria-label', leftS > 0 ? tr('shell.timer.left', { seconds: leftS }) : tr('shell.timer.up'));
        bar.setAttribute('stroke-dashoffset', ringOffset(leftS, seconds).toFixed(2));
        el.classList.toggle('low', leftS <= warnAt);
    };
    const tick = () => {
        if (!el.isConnected && id !== undefined) {
            stop();
            return;
        }
        const before = leftS;
        leftS = secondsLeft(end, Date.now());
        if (leftS !== before)
            o.onSecond?.(leftS);
        if (leftS <= warnAt && !warned) {
            warned = true;
            live.textContent = tr('shell.timer.left', { seconds: leftS });
        }
        draw();
        if (leftS === 0) {
            stop();
            live.textContent = tr('shell.timer.up');
            o.onEnd?.();
        }
    };
    function stop() { if (id !== undefined) {
        clearInterval(id);
        id = undefined;
    } }
    draw();
    return {
        el,
        start() { stop(); end = fixedEnd ?? Date.now() + leftS * 1000; fixedEnd = end; id = window.setInterval(tick, 250); draw(); },
        stop() { stop(); fixedEnd = null; },
        left: () => leftS,
        setLeft(n) {
            leftS = Math.min(seconds, Math.max(0, Math.ceil(n)));
            fixedEnd = id !== undefined ? Date.now() + leftS * 1000 : null;
            end = fixedEnd ?? end;
            warned = leftS <= warnAt && warned;
            draw();
        },
        setEndsAt(ms) { fixedEnd = ms; end = ms; leftS = secondsLeft(ms, Date.now()); draw(); },
        endsAt: () => fixedEnd,
    };
}
