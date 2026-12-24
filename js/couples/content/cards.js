export const TAGS = ['undress', 'kiss', 'massage', 'food', 'ice', 'blindfold', 'tickle', 'dance', 'photo', 'roleplay', 'outside-bedroom', 'talk', 'positions', 'places', 'lead', 'touch', 'tease'];
export function filterCards(cards, heatCap, offLimits, kind) {
    return cards.filter((c) => c.heat <= heatCap && (!kind || c.kind === kind) && !c.tags.some((t) => offLimits.includes(t)));
}
export const cardText = (c, lang) => (lang === 'en' ? c.en : c.zhHant);
export const CLEAN_TAGS = ['talk', 'food', 'dance', 'outside-bedroom'];
export const isClean = (c) => c.heat === 1 && c.tags.every((t) => CLEAN_TAGS.includes(t));
