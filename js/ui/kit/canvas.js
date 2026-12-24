import { h } from "../dom.js";
import { svgEl } from "./icon.js";
import { loadStyle } from "./style.js";
import { CANVAS_SIZE, MAX_COORD, decodePoints } from "../../games/shared/strokes.js";
const css = () => { void loadStyle('css/canvas.css'); };
export const WIDTHS = [6, 14, 28, 56];
export const inkVar = (c) => `var(--ink-${Math.max(0, Math.min(11, c | 0))})`;
export function pathD(pts) {
    const a = pts[0];
    if (!a)
        return '';
    if (pts.length === 1)
        return `M${a.x} ${a.y}l.01 0`;
    let d = `M${a.x} ${a.y}`;
    for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i];
        const q = pts[i + 1];
        d += `Q${p.x} ${p.y} ${(p.x + q.x) / 2} ${(p.y + q.y) / 2}`;
    }
    const z = pts[pts.length - 1];
    return `${d}L${z.x} ${z.y}`;
}
const clamp = (v) => Math.min(MAX_COORD, Math.max(0, Math.round(v)));
const safeDecode = (p) => { try {
    return decodePoints(p);
}
catch {
    return [];
} };
export function drawCanvas(o) {
    css();
    const colour = o.colour ?? inkVar;
    let ink = o.ink ?? 1;
    let width = o.width ?? 1;
    let editable = !!o.editable;
    let committed = [];
    let pend = [];
    const done = svgEl('g');
    const pendG = svgEl('g');
    const live = svgEl('path', { class: 'cv-live' });
    const svg = svgEl('svg', { viewBox: `0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`, class: 'paper cv-svg', role: 'img', focusable: 'false' }, done, pendG, live);
    const el = h('div', { class: `cv ${o.cls ?? ''}`.trim() });
    el.append(svg);
    const paint = (path, c, w) => {
        path.style.stroke = colour(c);
        path.style.strokeWidth = String(WIDTHS[w] ?? WIDTHS[1]);
        return path;
    };
    const strokePath = (s, pts) => paint(svgEl('path', { d: pathD(pts) }), s.c, s.w);
    function setStrokes(list, a = {}) {
        committed = list.slice();
        pend = [];
        pendG.replaceChildren();
        done.replaceChildren(...committed.map((s, i) => {
            const pts = safeDecode(s.p);
            const path = strokePath(s, pts);
            if (a.animate === 'all' || (a.animate === 'last' && i === committed.length - 1)) {
                const f = pts[0];
                const minX = Math.min(...pts.map((p) => p.x));
                const minY = Math.min(...pts.map((p) => p.y));
                if (f) {
                    path.style.setProperty('--ox', `${f.x - minX}px`);
                    path.style.setProperty('--oy', `${f.y - minY}px`);
                }
                if (a.animate === 'all')
                    path.style.animationDelay = `calc(var(--dur-ui) * ${i})`;
                path.classList.add('anim-draw-in');
            }
            return path;
        }));
    }
    const drawPending = () => { pendG.replaceChildren(...pend.map((pts) => paint(svgEl('path', { d: pathD(pts) }), ink, width))); };
    let active = null;
    let pts = [];
    let raf = 0;
    const at = (e) => {
        const r = svg.getBoundingClientRect();
        return { x: clamp(((e.clientX - r.left) / (r.width || 1)) * CANVAS_SIZE), y: clamp(((e.clientY - r.top) / (r.height || 1)) * CANVAS_SIZE) };
    };
    const push = (p) => {
        const l = pts[pts.length - 1];
        if (!l || Math.abs(l.x - p.x) + Math.abs(l.y - p.y) >= 2)
            pts.push(p);
    };
    const render = () => { raf = 0; live.setAttribute('d', pathD(pts)); };
    const finish = (e) => {
        if (e.pointerId !== active)
            return;
        active = null;
        if (raf)
            cancelAnimationFrame(raf);
        raf = 0;
        live.removeAttribute('d');
        const line = pts;
        pts = [];
        if (!line.length)
            return;
        pend.push(line);
        drawPending();
        o.onLine?.(line.slice());
    };
    svg.addEventListener('pointerdown', (e) => {
        if (!editable || active !== null || (e.pointerType === 'mouse' && e.button !== 0))
            return;
        e.preventDefault();
        active = e.pointerId;
        try {
            svg.setPointerCapture(e.pointerId);
        }
        catch { }
        paint(live, ink, width);
        pts = [at(e)];
        render();
        o.onStart?.();
    });
    svg.addEventListener('pointermove', (e) => {
        if (e.pointerId !== active)
            return;
        e.preventDefault();
        const list = e.getCoalescedEvents?.() ?? [];
        for (const c of list.length ? list : [e])
            push(at(c));
        if (!raf)
            raf = requestAnimationFrame(render);
    });
    svg.addEventListener('pointerup', finish);
    svg.addEventListener('pointercancel', finish);
    svg.addEventListener('lostpointercapture', finish);
    svg.addEventListener('contextmenu', (e) => e.preventDefault());
    const api = {
        el,
        setStrokes,
        pending: () => pend.map((l) => l.slice()),
        setPending(lines) { pend = lines.map((l) => l.slice()); drawPending(); },
        undo() { const l = pend.pop(); drawPending(); return l; },
        clearPending() { pend = []; drawPending(); },
        setEditable(on) { editable = on; el.classList.toggle('cv-on', on); },
        setTool(t) { if (t.ink !== undefined)
            ink = t.ink; if (t.width !== undefined)
            width = t.width; drawPending(); },
        highlight(keep) { [...done.children].forEach((p, i) => p.classList.toggle('cv-dim', !!keep && !keep(committed[i], i))); },
        setLabel(text) { svg.setAttribute('aria-label', text); },
    };
    api.setLabel(o.label);
    api.setEditable(editable);
    setStrokes(o.strokes ?? []);
    return api;
}
export function toolGroup(label, options, value, onPick) {
    css();
    const btns = options.map((op, i) => h('button', { class: 'cv-tool', attrs: { type: 'button', role: 'radio', 'aria-label': op.label, title: op.label }, on: { click: () => pick(i) } }, op.node));
    const el = h('div', { class: 'cv-tools', attrs: { role: 'radiogroup', 'aria-label': label } }, ...btns);
    const set = (i) => btns.forEach((b, k) => { b.setAttribute('aria-checked', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
    function pick(i) { set(i); onPick(i); }
    el.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        const i = btns.indexOf(document.activeElement);
        if (!d || i < 0)
            return;
        e.preventDefault();
        const j = (i + d + btns.length) % btns.length;
        pick(j);
        btns[j]?.focus();
    });
    set(value);
    return { el, set };
}
export const inkSwatch = (c, colour = inkVar) => {
    const s = h('span', { class: `cv-sw${c === 0 ? ' cv-eraser' : ''}`, attrs: { 'aria-hidden': 'true' } });
    s.style.background = colour(c);
    return s;
};
export const widthSwatch = (w, c = 1, colour = inkVar) => {
    const line = svgEl('path', { d: 'M12 36L52 28' });
    line.style.stroke = colour(c);
    line.style.strokeWidth = String((WIDTHS[w] ?? 14) / 4);
    return svgEl('svg', { viewBox: '0 0 64 64', class: 'cv-wsw', 'aria-hidden': 'true', focusable: 'false' }, line);
};
