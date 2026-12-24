import { poseDeck } from "../../games/pose-deck/rules.js";
import { makeMatchUi } from "./match-made.js";
export const ui = makeMatchUi({
    id: 'pose-deck', plugin: poseDeck, title: ['Pose Deck', '姿勢卡'],
    help: [
        ['You each go through the same poses in private: Yes, Maybe or No. "Not tonight" counts as No.', '兩人各自私下看同一批姿勢，選「想」、「也許」或「不想」。「今晚先不要」等同「不想」。'],
        ['Only poses you both said yes to are shown. A no is never shown, so nobody has to explain a no.', '只會顯示雙方都選「想」的姿勢。「不想」永遠不會顯示，所以不用解釋。'],
        ['Pick one for tonight, or pick another. Stop or swap at any time.', '可以選一個今晚試，也可以換一個。隨時可以停下或更換。'],
        ['Nothing is saved: reloading the page ends the game.', '不會儲存任何資料：重新載入頁面會結束遊戲。'],
    ],
});
