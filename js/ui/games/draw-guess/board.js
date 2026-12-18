import { h, onLeave } from "../../dom.js";
import { button, chip, icon, iconBtn, loadStyle, sheet } from "../../kit.js";
import { drawCanvas, inkSwatch, toolGroup, widthSwatch } from "../../kit/canvas.js";
import { tr } from "../../prefs.js";
import { batchStrokes, makeStrokes, totalPoints } from "../../../games/shared/strokes.js";
import { MAX_BATCHES } from "../../../games/draw-guess/rules.js";
void loadStyle('css/draw-guess.css');
export const reduced = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const durMs = (name, fallback) => {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const n = parseFloat(v);
    return Number.isFinite(n) ? (v.endsWith('ms') ? n : v.endsWith('s') ? n * 1000 : n) : fallback;
};
export const hint = (text, id) => h('p', { class: 'muted hintline', text, attrs: id ? { id } : {} });
export const key = (k) => k;
export function radioChips(labelId, labels, value, onPick) {
    const items = labels.map((l, i) => {
        const c = chip(l, { onClick: () => pick(i) });
        c.setAttribute('role', 'radio');
        c.removeAttribute('aria-pressed');
        return c;
    });
    const el = h('div', { class: 'row', attrs: { role: 'radiogroup', 'aria-labelledby': labelId } }, ...items);
    const set = (j) => items.forEach((c, k) => { c.setAttribute('aria-checked', String(k === j)); c.tabIndex = k === j ? 0 : -1; });
    function pick(i) { set(i); onPick(i); }
    el.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        const i = items.indexOf(document.activeElement);
        if (!d || i < 0)
            return;
        e.preventDefault();
        const j = (i + d + items.length) % items.length;
        pick(j);
        items[j]?.focus();
    });
    set(value);
    return el;
}
export function picture(strokes, label, cls, animate) {
    const cv = drawCanvas({ label, cls });
    cv.setStrokes(strokes, { animate: reduced() ? undefined : animate });
    return cv;
}
const tool = { ink: 1, width: 1 };
const INKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0];
export function board(port, o) {
    let enabled = true;
    let out = false;
    const fill = h('span', { class: 'dg-meter-fill' });
    const note = h('p', { class: 'muted dg-out', attrs: { 'aria-live': 'polite' } });
    const meter = h('div', { class: 'dg-meter-wrap' }, h('div', { class: 'dg-meter', attrs: { role: 'meter', 'aria-label': tr('draw.inkLeft'), 'aria-valuemin': '0', 'aria-valuemax': '100' } }, fill), note);
    const cv = drawCanvas({ label: o.label, editable: true, ink: tool.ink, width: tool.width, cls: o.cls, onLine: commit });
    cv.setStrokes(port.strokes());
    const inks = toolGroup(tr('draw.inks'), INKS.map((c) => ({
        label: c === 0 ? tr('draw.eraser') : tr(key(`draw.ink.${c}`)),
        node: c === 0 ? h('span', { class: 'dg-er' }, inkSwatch(0), icon('eraser')) : inkSwatch(c),
    })), INKS.indexOf(tool.ink), (i) => setInk(INKS[i] ?? 1));
    const wsw = () => [0, 1, 2, 3].map((w) => ({ label: tr(key(`draw.width.${w}`)), node: widthSwatch(w, tool.ink || 1) }));
    const widths = toolGroup(tr('draw.widths'), wsw(), tool.width, (i) => setWidth(i));
    const undoBtn = iconBtn('undo', tr('draw.undo'), () => undo());
    const clearBtn = iconBtn('trash', tr('draw.clear'), () => askClear());
    const tools = h('div', { class: 'dg-tools', attrs: { role: 'toolbar', 'aria-label': tr('draw.inks') } }, inks.el, widths.el, h('div', { class: 'dg-acts' }, undoBtn, clearBtn));
    function setInk(c) {
        tool.ink = c;
        cv.setTool({ ink: c });
        inks.set(INKS.indexOf(c));
        const w = wsw();
        widths.el.querySelectorAll('.cv-tool').forEach((b, i) => b.replaceChildren(w[i]?.node ?? ''));
    }
    function setWidth(w) { tool.width = w; cv.setTool({ width: w }); widths.set(w); }
    function refresh() {
        const s = port.strokes();
        const used = Math.max(totalPoints(s) / port.maxPoints, s.length / port.maxStrokes, port.seq() / MAX_BATCHES);
        const left = Math.max(0, 1 - used);
        if (left <= 0.01)
            out = true;
        fill.style.transform = `scaleX(${left.toFixed(3)})`;
        meter.firstElementChild?.setAttribute('aria-valuenow', String(Math.round(left * 100)));
        note.textContent = out ? tr('draw.outOfInk') : '';
        meter.classList.toggle('dg-empty', out);
        cv.setEditable(enabled && !out);
        undoBtn.disabled = !enabled || s.length === 0;
        clearBtn.disabled = !enabled || s.length === 0;
    }
    function send(undo, add) {
        const seq = port.seq();
        if (seq >= MAX_BATCHES)
            return false;
        port.send({ seq, undo, add });
        return port.seq() !== seq;
    }
    function commit(points) {
        const before = port.strokes().length;
        const add = makeStrokes(points, tool.ink, tool.width, 'split');
        for (const batch of batchStrokes(add))
            if (!send(0, batch)) {
                out = true;
                break;
            }
        const added = port.strokes().length - before;
        if (added > 0)
            o.lines.push(added);
        cv.setStrokes(port.strokes());
        refresh();
    }
    function undo() {
        const s = port.strokes();
        if (!enabled || !s.length)
            return;
        const n = Math.min(o.lines.pop() ?? 1, s.length);
        if (send(n, []))
            out = false;
        cv.setStrokes(port.strokes());
        refresh();
    }
    function askClear() {
        const sh = sheet({
            title: tr('draw.clearAsk'), body: [],
            actions: [
                button(tr('common.cancel'), () => sh.close(), { variant: 'primary', big: true }),
                button(tr('draw.clear'), () => {
                    sh.close();
                    if (send(port.strokes().length, [])) {
                        o.lines.length = 0;
                        out = false;
                    }
                    cv.setStrokes(port.strokes());
                    refresh();
                }, { variant: 'danger', big: true, icon: 'trash' }),
            ],
        });
        onLeave(() => sh.close());
    }
    refresh();
    return {
        canvas: cv, tools, meter, undo,
        eraser: () => setInk(0),
        width: (i) => setWidth(Math.max(0, Math.min(3, i))),
        colour: (d) => { const i = (INKS.indexOf(tool.ink) + d + INKS.length) % INKS.length; setInk(INKS[i] ?? 1); },
        setEnabled(on) { enabled = on; refresh(); },
    };
}
export function boardKeys(b, extra) {
    const typing = (e) => {
        const t = e.target;
        return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    };
    const down = (e) => {
        if (typing(e) || document.querySelector('.sheet-scrim'))
            return;
        if (extra?.(e, true)) {
            e.preventDefault();
            return;
        }
        if (e.repeat || e.altKey)
            return;
        const bd = b();
        if (!bd)
            return;
        const k = e.key.toLowerCase();
        if (k === 'z' && !e.shiftKey)
            bd.undo();
        else if (e.ctrlKey || e.metaKey)
            return;
        else if (k === 'e')
            bd.eraser();
        else if (k >= '1' && k <= '4')
            bd.width(Number(k) - 1);
        else if (k === '[')
            bd.colour(-1);
        else if (k === ']')
            bd.colour(1);
        else
            return;
        e.preventDefault();
    };
    const up = (e) => { if (!typing(e))
        extra?.(e, false); };
    document.addEventListener('keydown', down);
    document.addEventListener('keyup', up);
    return () => { document.removeEventListener('keydown', down); document.removeEventListener('keyup', up); };
}
