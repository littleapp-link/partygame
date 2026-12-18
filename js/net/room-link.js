const APPS_SCRIPT = /^https:\/\/script\.google\.com\/(?:a\/macros\/[A-Za-z0-9.-]+|macros)\/s\/[A-Za-z0-9_-]{10,200}\/(?:exec|dev)$/;
const LOCAL = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d{1,5})?(?:\/[A-Za-z0-9._~\/-]*)?$/;
export const ROOM_ID = /^[A-HJ-NP-Z2-9]{5}$/;
const JOIN_TOKEN = /^[A-Za-z0-9-]{8,64}$/;
export function isBackendUrl(url, options = {}) {
    if (typeof url !== 'string' || url.length > 400)
        return false;
    if (APPS_SCRIPT.test(url))
        return true;
    return (options.allowLocal ?? false) && LOCAL.test(url);
}
export function normalizeBackendUrl(raw, options = {}) {
    const s = raw.trim().replace(/[?#].*$/, '');
    return isBackendUrl(s, options) ? s : null;
}
export function buildRoomLink(siteUrl, link, options = {}) {
    if (!ROOM_ID.test(link.roomId) || !JOIN_TOKEN.test(link.joinToken))
        throw new Error('buildRoomLink: bad room id or join token');
    if (!isBackendUrl(link.backendUrl, options))
        throw new Error('buildRoomLink: bad backend URL');
    const base = siteUrl.replace(/#.*$/, '');
    return `${base}#/r/${link.roomId}/${link.joinToken}?b=${encodeURIComponent(link.backendUrl)}`;
}
export function parseRoomLink(href, options = {}) {
    if (typeof href !== 'string')
        return { ok: false, error: 'BAD_REQUEST' };
    const hashAt = href.indexOf('#');
    const beforeHash = hashAt >= 0 ? href.slice(0, hashAt) : '';
    const hash = hashAt >= 0 ? href.slice(hashAt + 1) : href;
    const [path = '', hashQuery = ''] = hash.split('?', 2);
    const m = /^\/?r\/([^/]+)\/([^/]+)\/?$/.exec(path);
    if (!m)
        return { ok: false, error: 'BAD_REQUEST' };
    const roomId = decodeSafe(m[1])?.toUpperCase();
    const joinToken = decodeSafe(m[2]);
    if (!roomId || !joinToken || !ROOM_ID.test(roomId) || !JOIN_TOKEN.test(joinToken))
        return { ok: false, error: 'BAD_REQUEST' };
    const pageQuery = beforeHash.includes('?') ? beforeHash.slice(beforeHash.indexOf('?') + 1) : '';
    const b = new URLSearchParams(hashQuery).get('b') ?? new URLSearchParams(pageQuery).get('b');
    const backendUrl = b ?? options.defaultBackend ?? null;
    if (!isBackendUrl(backendUrl, { allowLocal: options.allowLocal }))
        return { ok: false, error: 'BAD_BACKEND_URL' };
    return { ok: true, roomId, joinToken, backendUrl };
}
function decodeSafe(s) {
    try {
        return decodeURIComponent(s);
    }
    catch {
        return null;
    }
}
