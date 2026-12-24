import { h } from "../dom.js";
export async function copyText(text, select) {
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    }
    catch { }
    try {
        const el = select ?? h('textarea', { value: text, attrs: { readonly: '', class: 'sr' } });
        if (!select)
            document.body.append(el);
        el.focus();
        el.select();
        const ok = document.execCommand('copy');
        if (!select)
            el.remove();
        return ok;
    }
    catch {
        return false;
    }
}
