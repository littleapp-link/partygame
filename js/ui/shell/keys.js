const handlers = new Map();
export function onKey(key, fn) {
    handlers.set(key, fn);
    return () => { if (handlers.get(key) === fn)
        handlers.delete(key); };
}
export const onPrimary = (fn) => onKey('primary', fn);
export const onBack = (fn) => onKey('back', fn);
export function resetKeys() { handlers.clear(); }
let escFallback = null;
export function setEscFallback(fn) { escFallback = fn; }
const INTERACTIVE = new Set(['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA', 'SUMMARY']);
export function keyAction(key, targetTag, opts = {}) {
    if (opts.repeat || opts.mod)
        return null;
    const typing = opts.editable || targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT';
    if (key === 'Escape')
        return 'back';
    if (typing)
        return null;
    if (key === 'Enter' || key === ' ')
        return INTERACTIVE.has(targetTag) ? null : 'primary';
    return key.length === 1 ? key : null;
}
function clickable(sel) {
    for (const el of document.querySelectorAll(sel))
        if (!el.disabled && el.getClientRects().length > 0)
            return el;
    return null;
}
function onKeydown(e) {
    if (e.defaultPrevented || document.querySelector('.sheet-scrim'))
        return;
    const t = e.target;
    const action = keyAction(e.key, t.tagName ?? '', { repeat: e.repeat, mod: e.ctrlKey || e.metaKey || e.altKey, editable: t.isContentEditable });
    if (!action)
        return;
    const fn = handlers.get(action);
    if (fn) {
        e.preventDefault();
        fn();
        return;
    }
    const el = action === 'primary' ? clickable('#app [data-primary], #app button.primary.big')
        : action === 'back' ? clickable('#app [data-esc]')
            : action === '?' ? clickable('#app .help-btn') : null;
    if (el) {
        e.preventDefault();
        el.click();
        return;
    }
    if (action === 'back' && escFallback) {
        e.preventDefault();
        escFallback();
    }
}
export function blocksRepeat(key, repeat, targetTag, editable = false) {
    return repeat && (key === 'Enter' || key === ' ') && !editable && targetTag !== 'TEXTAREA';
}
function onRepeatCapture(e) {
    const t = e.target;
    if (blocksRepeat(e.key, e.repeat, t.tagName ?? '', t.isContentEditable)) {
        e.preventDefault();
        e.stopPropagation();
    }
}
if (typeof document !== 'undefined') {
    document.addEventListener('keydown', onRepeatCapture, true);
    document.addEventListener('keydown', onKeydown);
}
