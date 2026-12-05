export const TAGS = ['undress', 'kiss', 'massage', 'food', 'ice', 'blindfold', 'tickle', 'dance', 'photo', 'roleplay', 'outside-bedroom', 'talk'];
export function filterCards(cards, heatCap, offLimits, kind) {
    return cards.filter((c) => c.heat <= heatCap && (!kind || c.kind === kind) && !c.tags.some((t) => offLimits.includes(t)));
}
export const cardText = (c, lang) => (lang === 'en' ? c.en : c.zhHant);
