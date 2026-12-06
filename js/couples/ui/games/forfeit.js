import { h, show } from "../../../ui/dom.js";
import { button } from "../../../ui/kit/controls.js";
import { screen } from "../../../ui/shell/layout.js";
import { forfeit } from "../../games/forfeit/rules.js";
import { L, strings } from "../i18n.js";
import { cpRoom } from "../kit.js";
const s = strings({
    title: ['Forfeit Mode', '輸了要罰'],
    who: ['Who lost the round?', '這一局誰輸了？'],
    lead: ['Play a quick round of anything, then tap who lost.', '先玩一局任何小遊戲，然後按輸家的名字。'],
    ideas: ['Ideas: rock paper scissors, thumb war, a staring contest, a coin toss or any board game you have.', '提議：包剪揼、拇指大戰、對望比賽、擲硬幣，或任何你們有的桌上遊戲。'],
    forName: ['A forfeit for {name}', '{name} 的懲罰'],
    none: ['No card fits your limits.', '沒有符合你們界線的卡。'],
    done: ['Done', '完成'],
    skip: ['Skip', '跳過'],
    end: ['Finish', '結束'],
});
export const ui = {
    id: 'forfeit',
    help: [
        ['Play any quick two-player game, in person or on another device.', '玩任何快速的雙人遊戲，面對面或用另一部裝置都可以。'],
        ['Tap the name of whoever lost, then do the card together if you both want to.', '按輸家的名字，如雙方願意，就一起完成卡上內容。'],
    ],
    play(io) {
        const g = cpRoom(forfeit, io, io.limits);
        const render = () => {
            const v = g.view();
            if (v.phase === 'ended')
                return io.quit();
            const act = (a) => { g.act(g.ids[0], a); render(); };
            const card = v.phase === 'card';
            const end = button(s('end'), () => act({ type: 'end' }), { variant: 'ghost', cls: 'cp-end' });
            show(io.stage, screen({
                title: s('title'), layout: 'single', cls: 'cp-forfeit',
                main: card
                    ? [h('h2', { text: s('forName', { name: g.nameOf(v.loser ?? '') }) }),
                        h('p', { class: 'card cp-card', text: v.card ? L([v.card.en, v.card.zhHant]) : s('none') })]
                    : [h('p', { text: s('lead') }), h('p', { class: 'muted', text: s('ideas') }), h('h2', { text: s('who') })],
                actions: card
                    ? [button(s('done'), () => act({ type: 'done' }), { variant: 'primary', big: true, cls: 'cp-done' }),
                        button(s('skip'), () => act({ type: 'skip' }), { big: true, cls: 'cp-skip' }), end]
                    : [...g.ids.map((id) => button(g.nameOf(id), () => act({ type: 'lost', loser: id }), { variant: 'primary', big: true, cls: 'cp-lost' })),
                        end],
            }));
        };
        render();
        return { setLimits: (l) => { g.host({ type: 'setLimits', ...l }); render(); } };
    },
};
