export const SALT = 'pg-couples-v1';
export const ITER = 150000;
const STORE = 'pg.couples.k';
let bits = null;
const b64 = (u) => btoa(String.fromCharCode(...u));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const store = () => { try {
    return globalThis.localStorage ?? null;
}
catch {
    return null;
} };
export async function unlockWith(code) {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle)
        throw new Error('locked');
    const base = await subtle.importKey('raw', new TextEncoder().encode(code.trim().toUpperCase()), 'PBKDF2', false, ['deriveBits']);
    const out = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(SALT), iterations: ITER }, base, 256);
    bits = b64(new Uint8Array(out));
}
export function remember() { try {
    if (bits)
        store()?.setItem(STORE, bits);
}
catch { } }
export function forget() { bits = null; try {
    store()?.removeItem(STORE);
}
catch { } }
export async function open(iv, data) {
    const subtle = globalThis.crypto?.subtle;
    let k = bits;
    if (!k) {
        try {
            k = store()?.getItem(STORE) ?? null;
        }
        catch {
            k = null;
        }
    }
    if (!subtle || !k)
        throw new Error('locked');
    try {
        const key = await subtle.importKey('raw', unb64(k), 'AES-GCM', false, ['decrypt']);
        const plain = await subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, unb64(data));
        return JSON.parse(new TextDecoder().decode(plain));
    }
    catch {
        throw new Error('locked');
    }
}
