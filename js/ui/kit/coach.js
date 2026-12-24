import { h, onLeave } from "../dom.js";
import { tr } from "../prefs.js";
const key = (id) => `pg.coach.${id}`;
export function coachDone(id) {
    try {
        return localStorage.getItem(key(id)) === 'done';
    }
    catch {
        return true;
    }
}
function markDone(id) { try {
    localStorage.setItem(key(id), 'done');
}
catch { } }
export function coach(gameId, steps) {
    if (coachDone(gameId) || !steps.length)
        return;
    let i = -1;
    let ring = null;
    const text = h('p', { class: 'coach-text' });
    const next = h('button', { class: 'ghost coach-next', text: tr('coach.next'), attrs: { type: 'button' }, on: { click: () => go() } });
    const skip = h('button', { class: 'ghost coach-skip', text: tr('coach.skip'), attrs: { type: 'button' }, on: { click: () => end() } });
    const bubble = h('div', { class: 'coach anim-pop', attrs: { role: 'status', 'aria-live': 'polite' } }, text, h('div', { class: 'coach-row' }, skip, next));
    const onTap = (e) => {
        const k = steps.findIndex((s) => s.target.contains(e.target));
        if (k < i)
            return;
        i = k;
        go();
    };
    for (const s of steps)
        s.target.addEventListener('click', onTap);
    const place = () => {
        if (!ring || !bubble.isConnected)
            return;
        const r = ring.getBoundingClientRect();
        const b = { width: bubble.offsetWidth, height: bubble.offsetHeight };
        const vw = document.documentElement.clientWidth;
        const below = r.top < b.height + 16;
        const left = Math.max(8, Math.min(vw - b.width - 8, r.left + r.width / 2 - b.width / 2));
        bubble.style.left = `${left}px`;
        bubble.style.top = `${below ? r.bottom + 12 : r.top - b.height - 12}px`;
        bubble.dataset.side = below ? 'below' : 'above';
        bubble.style.setProperty('--arrow', `${Math.max(16, Math.min(b.width - 16, r.left + r.width / 2 - left))}px`);
    };
    function go() {
        ring?.classList.remove('coach-ring');
        i++;
        const s = steps[i];
        if (!s || !s.target.isConnected) {
            end();
            return;
        }
        ring = s.target;
        ring.classList.add('coach-ring');
        text.textContent = s.text;
        if (!bubble.isConnected)
            document.body.append(bubble);
        bubble.classList.remove('anim-pop');
        void bubble.offsetWidth;
        bubble.classList.add('anim-pop');
        place();
    }
    function end() {
        markDone(gameId);
        stop();
    }
    function stop() {
        ring?.classList.remove('coach-ring');
        for (const s of steps)
            s.target.removeEventListener('click', onTap);
        bubble.remove();
        removeEventListener('resize', place);
        removeEventListener('scroll', place, true);
    }
    addEventListener('resize', place);
    addEventListener('scroll', place, true);
    onLeave(() => { markDone(gameId); stop(); });
    go();
}
