import { COUPLES_GAMES } from "../registry.js";
import { L } from "../ui/i18n.js";
import { shownName, whoIs } from "./animal-ui.js";
export function couplesRoomUi(gameId) {
    const g = COUPLES_GAMES.find((x) => `cp-${x.id}` === gameId);
    return { title: g ? L(g.title) : '', name: shownName, pill: (n) => whoIs(n, 28) };
}
