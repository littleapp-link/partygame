import { makeMatchGame } from "../match-made/rules.js";
import { CARDS } from "../../content/pleasure-map.js";
export const pleasureMap = makeMatchGame('pleasure-map', CARDS, { titleKey: 'couples.pleasureMap.title', descriptionKey: 'couples.pleasureMap.description', modes: { local: true, online: false } });
