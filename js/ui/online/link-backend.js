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
    const sync = params.get('sync');
    if (sync !== null) {
        params.delete('sync');
        if (/^[A-Za-z0-9_-]{8,64}$/.test(sync.trim())) {
            try {
                localStorage.setItem('pg.couples.owncode', JSON.stringify(sync.trim()));
            }
            catch { }
        }
        if (!params.has('backend')) {
            const r = params.toString();
            try {
                history.replaceState(null, '', `${loc.pathname}${r ? `?${r}` : ''}${loc.hash}`);
            }
            catch { }
        }
    }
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
