import { safeStorage } from "../../net/queue.js";
import { normalizeBackendUrl, ROOM_ID } from "../../net/room-link.js";
import { ALLOW_LOCAL } from "./flags.js";
export const BACKEND_KEY = 'partygame.backend';
export const ROOMS_KEY = 'partygame.rooms';
export const NAME_KEY = 'partygame.name';
export const RECORD_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const MAX_RECORDS = 8;
let store = null;
const st = () => (store ??= safeStorage());
export function useStorage(s) { store = s; }
export const allowLocal = () => ALLOW_LOCAL;
export function getBackend() {
    const raw = st().getItem(BACKEND_KEY);
    return raw ? normalizeBackendUrl(raw, { allowLocal: ALLOW_LOCAL }) : null;
}
export function setBackend(url) { try {
    st().setItem(BACKEND_KEY, url);
}
catch { } }
export function clearBackend() { try {
    st().removeItem(BACKEND_KEY);
}
catch { } }
export function getName() { return (st().getItem(NAME_KEY) ?? '').slice(0, 24); }
export function setName(n) { try {
    st().setItem(NAME_KEY, n.slice(0, 24));
}
catch { } }
const isStr = (x, max = 400) => typeof x === 'string' && x.length > 0 && x.length <= max;
export function parseRecords(raw, now, maxAge = RECORD_MAX_AGE_MS, allowLocalUrls = ALLOW_LOCAL) {
    if (!raw)
        return [];
    let list;
    try {
        list = JSON.parse(raw);
    }
    catch {
        return [];
    }
    if (!Array.isArray(list))
        return [];
    return list.filter((r) => {
        if (!r || typeof r !== 'object')
            return false;
        const o = r;
        return isStr(o.roomId) && ROOM_ID.test(o.roomId) && isStr(o.joinToken, 64) && isStr(o.playerId, 40) && isStr(o.playerToken, 80)
            && (o.hostToken === null || isStr(o.hostToken, 80)) && typeof o.name === 'string' && typeof o.game === 'string' && o.game.length <= 40
            && typeof o.at === 'number' && now - o.at <= maxAge
            && typeof o.backendUrl === 'string' && normalizeBackendUrl(o.backendUrl, { allowLocal: allowLocalUrls }) === o.backendUrl;
    });
}
function readAll() { return parseRecords(st().getItem(ROOMS_KEY), Date.now()); }
function writeAll(list) {
    try {
        if (list.length)
            st().setItem(ROOMS_KEY, JSON.stringify(list.slice(0, MAX_RECORDS)));
        else
            st().removeItem(ROOMS_KEY);
    }
    catch { }
}
export function getRecord(roomId, backendUrl) {
    return readAll().find((r) => r.roomId === roomId && r.backendUrl === backendUrl) ?? null;
}
export function latestRecord() {
    return readAll().sort((a, b) => b.at - a.at)[0] ?? null;
}
export function putRecord(r) {
    const rest = readAll().filter((x) => !(x.roomId === r.roomId && x.backendUrl === r.backendUrl));
    writeAll([{ ...r, at: Date.now() }, ...rest]);
}
export function dropRecord(roomId, backendUrl) {
    writeAll(readAll().filter((x) => !(x.roomId === roomId && x.backendUrl === backendUrl)));
}
