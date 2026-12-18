import { resetKeys } from "./shell/keys.js";
export function h(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    if (props.class)
        el.className = props.class;
    if (props.text !== undefined)
        el.textContent = props.text;
    if (props.attrs)
        for (const [k, v] of Object.entries(props.attrs))
            el.setAttribute(k, v);
    if (props.value !== undefined)
        el.value = props.value;
    if (props.checked !== undefined)
        el.checked = props.checked;
    if (props.disabled)
        el.disabled = true;
    if (props.on)
        for (const [k, fn] of Object.entries(props.on))
            el.addEventListener(k, fn);
    for (const c of children) {
        if (c === null || c === undefined || c === false)
            continue;
        el.append(typeof c === 'number' ? String(c) : c);
    }
    return el;
}
const cleanups = [];
export function onLeave(fn) { cleanups.push(fn); }
export function show(host, ...nodes) {
    resetKeys();
    for (const fn of cleanups.splice(0)) {
        try {
            fn();
        }
        catch { }
    }
    host.replaceChildren(...nodes);
    host.classList.remove('anim-screen-in');
    void host.offsetWidth;
    host.classList.add('anim-screen-in');
    window.scrollTo(0, 0);
    host.setAttribute('tabindex', '-1');
    const target = host.querySelector('[data-focus="hero"]') ?? host.querySelector('[data-focus]') ?? host;
    target.focus({ preventScroll: true });
}
