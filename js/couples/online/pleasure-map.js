import { guarded } from "./kit.js";
import { matchOnline } from "./match-made.js";
const rules = await guarded(async () => (await import("../games/pleasure-map/rules.js")).pleasureMap);
export const online = matchOnline('cp-pleasure-map', ['Pleasure Map', '愛撫地圖'], rules);
