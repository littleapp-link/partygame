import { ADULT_TAG_LABELS, ADULT_TAG_MIN_HEAT } from "./adult-labels.js";
export const TAG_LABELS = [
    ['food', ['Food', '食物']], ['dance', ['Dancing', '跳舞']], ['outside-bedroom', ['Outside the bedroom', '睡房以外']],
    ...ADULT_TAG_LABELS,
];
export const TAG_MIN_HEAT = { food: 1, dance: 1, 'outside-bedroom': 1, ...ADULT_TAG_MIN_HEAT };
