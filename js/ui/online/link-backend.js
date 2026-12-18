import { normalizeBackendUrl } from "../../net/room-link.js";
import { allowLocal, getBackend, setBackend } from "./store.js";
const ID = /^[A-Za-z0-9_-]{10,200}$/;
export function backendFromParam(raw) {
    if (!raw)
        return null;
    const v = raw.trim();
    return ID.test(v) ? `https://script.google.com/macros/s/${v}/exec` : normalizeBackendUrl(v, { allowLocal: allowLocal() });
}
export function adoptBackendFromUrl(loc, ask) {
    const params = new URLSearchParams(loc.search);
    if (!params.has('backend'))
        return null;
    const url = backendFromParam(params.get('backend'));
    params.delete('backend');
    const rest = params.toString();
    try {
        history.replaceState(null, '', `${loc.pathname}${rest ? `?${rest}` : ''}${loc.hash}`);
    }
    catch { }
    if (!url)
        return 'bad';
    const have = getBackend();
    if (have && have !== url && !ask(url))
        return 'kept';
    setBackend(url);
    return 'saved';
}
