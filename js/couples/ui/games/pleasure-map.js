import { pleasureMap } from "../../games/pleasure-map/rules.js";
import { makeMatchUi } from "./match-made.js";
export const ui = makeMatchUi({
    id: 'pleasure-map', plugin: pleasureMap, title: ['Pleasure Map', '愛撫地圖'],
    help: [
        ['You each say, in private, how you like to be touched: Yes, Maybe or No. "Not tonight" counts as No.', '兩人各自私下說出喜歡怎樣被觸碰：「想」、「也許」或「不想」。「今晚先不要」等同「不想」。'],
        ['Only touches you both said yes to are shown. A no is never shown.', '只會顯示雙方都選「想」的觸碰方式。「不想」永遠不會顯示。'],
        ['Use the result as a menu for tonight, and say faster, slower or stop whenever you like.', '把結果當作今晚的選單，隨時可以說快一點、慢一點或停下。'],
        ['Nothing is saved: reloading the page ends the game.', '不會儲存任何資料：重新載入頁面會結束遊戲。'],
    ],
});
