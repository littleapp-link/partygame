import { guarded } from "./kit.js";
import { matchOnline } from "./match-made.js";
const rules = await guarded(async () => (await import("../games/pose-deck/rules.js")).poseDeck);
export const online = matchOnline('cp-pose-deck', ['Pose Deck', '姿勢卡'], rules);
