import { makeMatchGame } from "../match-made/rules.js";
import { CARDS } from "../../content/pose-deck.js";
export const poseDeck = makeMatchGame('pose-deck', CARDS, { titleKey: 'couples.poseDeck.title', descriptionKey: 'couples.poseDeck.description', modes: { local: true, online: false } });
