import { GAMES } from "../games/registry.js";
import { PREVIEW_GAMES } from "./flags.js";
import { COUPLES } from "../build-info.js";
export function onlineGames() {
    const list = GAMES.filter((g) => g.ready && g.online && g.loadOnline)
        .map((g) => ({ id: g.id, titleKey: g.titleKey, icon: g.icon, preview: false, load: () => g.loadOnline() }));
    if (PREVIEW_GAMES) {
        list.push({ id: 'proof-dice', titleKey: 'game.dice.title', icon: 'g-dice', preview: true,
            load: () => import("./proof-dice.js").then((m) => m.proofDiceOnline) });
    }
    return list;
}
function couplesOnline(id) {
    if (!COUPLES || !id.startsWith('cp-'))
        return undefined;
    const load = async () => {
        const g = (await import("../../couples/registry.js")).COUPLES_GAMES.find((x) => `cp-${x.id}` === id);
        if (!g?.online)
            throw new Error('UNKNOWN_GAME');
        return g.online();
    };
    return { id, titleKey: 'online.title', icon: 'g-dice', preview: false, titleText: 'Couples', load };
}
export const onlineGameById = (id) => onlineGames().find((g) => g.id === id) ?? couplesOnline(id);
