import { uiZh } from "./parts/ui.zh.js";
import { diceZh } from "./parts/dice.zh.js";
import { spyZh } from "./parts/spy.zh.js";
import { liarsZh } from "./parts/liars.zh.js";
import { cbZh } from "./parts/cb.zh.js";
import { helpZh } from "./parts/help.zh.js";
import { shellZh } from "./parts/shell.zh.js";
import { charadesZh } from "./parts/charades.zh.js";
import { fakeArtistZh } from "./parts/fake-artist.zh.js";
import { drawGuessZh } from "./parts/draw-guess.zh.js";
import { onlineZh } from "./parts/online.zh.js";
import { aboutZh } from "./parts/about.zh.js";
import { awardsZh } from "./parts/awards.zh.js";
const core = {
    'app.title': '派對遊戲',
    'app.tagline': '免費派對遊戲，無需安裝。',
    'common.back': '返回',
    'common.continue': '繼續',
    'common.cancel': '取消',
    'common.players': '玩家',
    'common.playerCount': '{count} 位玩家',
    'common.passTo': '請將裝置交給 {name}',
    'mode.local.title': '單機輪流玩',
    'mode.local.description': '只需一部裝置，無需設定。',
    'mode.online.title': '線上房間',
    'mode.online.description': '大家用自己的手機加入。',
    'game.spy.title': '誰是臥底',
    'game.spy.description': '每人獲派一個詞語，其中一個不同。找出臥底。',
    'game.codeBreaker.title': '解碼高手',
    'game.codeBreaker.description': '破解隱藏的圖形密碼。猜測次數最少者勝出。',
    'game.dice.title': '擲骰子',
    'game.dice.description': '為任何派對遊戲擲骰子。可蓋在骰盅內，或揭盅給大家看。',
    'game.liarsDice.title': '大話骰',
    'game.liarsDice.description': '叫出桌上有多少顆骰子，或者揭穿對方的謊話。最後仍有骰子的玩家勝出。',
    'spy.phase.reveal': '查看你的詞語',
    'spy.phase.elimination': '{name} 出局',
    'spy.yourWord': '你的詞語',
    'spy.winner.civilians': '平民勝出',
    'spy.winner.spies': '臥底勝出',
    'spy.winner.blank': '白板勝出',
    'error.BAD_REQUEST': '請求出了問題，請再試一次。',
    'error.UNKNOWN_ACTION': '後台無法處理這個請求。請更新後台程式碼。',
    'error.ROOM_NOT_FOUND': '找不到房間，可能已經過期。',
    'error.BAD_TOKEN': '你不在這個房間內，請重新加入。',
    'error.BAD_JOIN_TOKEN': '這個邀請連結無效。',
    'error.NOT_HOST': '只有房主可以這樣做。',
    'error.PIN_REQUIRED': '這個房間需要輸入 PIN。',
    'error.PIN_WRONG': 'PIN 不正確。',
    'error.PIN_LOCKED': 'PIN 錯誤次數太多，請稍後再試。',
    'error.BAD_NAME': '請輸入名稱，最多 24 個字元。',
    'error.ROOM_FULL': '這個房間已滿。',
    'error.REMOVED': '房主已將你移出這個房間。',
    'error.PAYLOAD_TOO_LARGE': '要傳送的資料太多。',
    'error.RATE_LIMITED': '操作太快，請稍等一會。',
    'error.INBOX_FULL': '房主正忙，請稍後再試。',
    'error.BUSY': '後台正忙，請稍後再試。',
    'error.TOO_MANY_ROOMS': '後台目前房間太多，請稍後再試。',
    'error.SERVER_ERROR': '後台出錯，請再試一次。',
    'error.HOST_ACTIVE': '房主仍在房間內。房主離開數分鐘後，你才可以接手。',
    'error.NOT_SEATED': '你沒有參與這局遊戲，不能接手做房主。',
    'error.SNAPSHOT_TOO_LARGE': '遊戲資料太大，無法儲存到後台。如房主離開，遊戲將無法繼續。',
    'error.BACKEND_OUTDATED': '這個後台程式版本太舊，請貼上新的 Code.gs 並重新部署。',
    'error.VIEW_TOO_LARGE': '某位玩家的畫面資料太多，無法傳送。該玩家可能看不到最新的遊戲狀態。',
    'error.INTENT_EXPIRED': '你的操作未能及時送出，已經取消。',
    'error.NETWORK': '無法連接後台，請檢查網絡連線。',
    'error.TIMEOUT': '後台回應太慢。',
    'error.BAD_RESPONSE': '後台傳回無法識別的回應，請檢查後台網址和部署設定。',
    'error.BAD_BACKEND_URL': '這個後台連結無效。',
};
export const zhHant = { ...core, ...uiZh, ...diceZh, ...spyZh, ...liarsZh, ...cbZh, ...helpZh, ...shellZh, ...charadesZh, ...fakeArtistZh, ...drawGuessZh, ...onlineZh, ...aboutZh, ...awardsZh };
