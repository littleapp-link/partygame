import { minLegalBid } from "../../../games/liars-dice/rules.js";
export function defaultBid(prev, total, wild) {
    const low = wild ? 2 : 1;
    if (!prev)
        return total >= 1 ? { qty: Math.max(1, Math.floor(total / 6)), face: low } : null;
    const next = prev.face < 6 ? { qty: prev.qty, face: prev.face + 1 } : { qty: prev.qty + 1, face: low };
    return next.qty <= total ? next : minLegalBid(prev, total);
}
export const counts = (d, face, wild) => d === face || (wild && face !== 1 && d === 1);
