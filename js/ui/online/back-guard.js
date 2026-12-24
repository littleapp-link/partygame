let guard = null;
export function setBackGuard(fn) { guard = fn; }
export function backGuard(hash) { return guard ? guard(hash) : false; }
