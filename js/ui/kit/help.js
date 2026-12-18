import { h } from "../dom.js";
import { tr } from "../prefs.js";
import { hasKey } from "../../i18n/index.js";
import { iconBtn } from "./controls.js";
import { sheet } from "./sheet.js";
const TITLE_KEYS = {
    'whos-the-spy': 'game.spy.title', 'code-breaker': 'game.codeBreaker.title', 'liars-dice': 'game.liarsDice.title', dice: 'game.dice.title',
    charades: 'game.charades.title', 'fake-artist': 'game.fakeArtist.title', 'draw-guess': 'game.drawGuess.title', 'doodle-chain': 'game.doodleChain.title',
};
export const helpLines = (text) => text.split('\n').map((l) => l.trim().replace(/^(\d+[.)]|[-•])\s*/, '')).filter(Boolean);
export function openHelp(gameId) {
    const k = (part) => `help.${gameId}.${part}`;
    const tk = TITLE_KEYS[gameId];
    const title = tk && hasKey(tk) ? tr('help.open', { game: tr(tk) }) : tr('help.title');
    const body = [];
    const goal = k('goal'), steps = k('steps'), tips = k('tips');
    if (hasKey(goal))
        body.push(h('section', { class: 'help-sec' }, h('h3', { text: tr('help.goalLabel') }), h('p', { text: tr(goal) })));
    if (hasKey(steps))
        body.push(h('section', { class: 'help-sec' }, h('h3', { text: tr('help.stepsLabel') }), h('ol', { class: 'help-steps' }, ...helpLines(tr(steps)).map((s) => h('li', { text: s })))));
    if (hasKey(tips))
        body.push(h('section', { class: 'help-sec' }, h('h3', { text: tr('help.tipsLabel') }), h('ul', { class: 'help-tips' }, ...helpLines(tr(tips)).map((s) => h('li', { text: s })))));
    if (!body.length)
        body.push(h('p', { class: 'muted', text: tr('shell.help.missing') }));
    return sheet({ title, body });
}
export const helpButton = (gameId) => {
    const tk = TITLE_KEYS[gameId];
    const label = tk && hasKey(tk) ? tr('help.open', { game: tr(tk) }) : tr('help.title');
    return iconBtn('help', label, () => openHelp(gameId), 'help-btn');
};
