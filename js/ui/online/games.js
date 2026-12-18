import { GAMES } from "../games/registry.js";
import { PREVIEW_GAMES } from "./flags.js";
export function onlineGames() {
    const list = GAMES.filter((g) => g.ready && g.online && g.loadOnline)
        .map((g) => ({ id: g.id, titleKey: g.titleKey, icon: g.icon, preview: false, load: () => g.loadOnline() }));
    if (PREVIEW_GAMES && !list.some((g) => g.id === 'dice')) {
        list.push({ id: 'dice', titleKey: 'game.dice.title', icon: 'g-dice', preview: true,
            load: () => import("./proof-dice.js").then((m) => m.proofDiceOnline) });
    }
    return list;
}
export const onlineGameById = (id) => onlineGames().find((g) => g.id === id);
