const deck = (heat, rows) => rows.map(([tags, en, zhHant], i) => ({ id: `ss-${heat}-${String(i + 1).padStart(2, '0')}`, heat, tags, kind: 'prompt', en, zhHant }));
const SWEET = deck(1, [
    [[], 'The power went out just as we sat down, and one of us found a single candle.', '剛坐下就停電了，我們其中一人找到唯一一枝蠟燭。'],
    [[], 'We missed the last ferry and had the whole pier to ourselves.', '我們錯過了尾班渡輪，整個碼頭只剩下我們。'],
    [[], 'A letter arrived, addressed to the two of us, dated ten years from now.', '我們收到一封寫給兩人的信，日期竟是十年後。'],
    [[], 'It rained so hard that we decided to cancel everything.', '雨大得令我們決定取消所有安排。'],
    [[], 'The recipe said “serves two”, and that was the only thing we got right.', '食譜寫着「二人份量」，而我們只做對了這一項。'],
    [[], 'At the night market, a stall holder handed us a map with a heart on it.', '在夜市，一位檔主遞給我們一張畫了心形的地圖。'],
    [[], 'The first thing we saw in our new little flat was a very confident cat.', '在我們的新蝸居裏，第一眼看到的是一隻神氣十足的貓。'],
    [[], 'We swore this would be a quiet weekend.', '我們發誓這會是一個安靜的週末。'],
    [[], 'One of us woke up and declared today a holiday for two.', '其中一人醒來後宣布：今天是二人假期。'],
    [[], 'The photo booth printed a picture of a place we had never been.', '自助拍照亭印出了一個我們從未去過的地方。'],
    [[], 'Our umbrella was only big enough for one and a half people.', '我們的雨傘只夠遮一個半人。'],
    [[], 'The fortune cookie said, “Look at the person next to you.”', '幸運餅乾寫着：「看看你身邊的人。」'],
]);
const FLIRTY = deck(2, [
    [[], 'The hotel had only one room left, and it was far too romantic.', '酒店只剩一間房，而且浪漫得過分。'],
    [[], 'Across the crowded room, a stranger who looked exactly like you raised an eyebrow at me.', '在擠滿人的房間另一端，一個跟你一模一樣的陌生人向我挑了挑眉。'],
    [['dance'], 'The dance teacher said we were standing much too far apart.', '舞蹈老師說我們站得實在太遠了。'],
    [['massage'], 'The spa voucher said we had to give the massage ourselves.', '水療禮券寫明：按摩要由我們親自動手。'],
    [['kiss'], 'The lift stopped between floors, right in the middle of a kiss.', '升降機停在兩層之間，剛好是我們接吻的時候。'],
    [['food'], 'There was one strawberry left, and neither of us would give it up.', '只剩下一粒士多啤梨，我們誰也不肯讓。'],
    [[], 'You borrowed my shirt and I forgot what I was going to say.', '你借了我的恤衫穿上，我頓時忘了想說甚麼。'],
    [['roleplay'], 'We agreed to meet at the café and pretend we had never met.', '我們約定在咖啡店見面，假裝素未謀面。'],
    [[], 'The note under the pillow said, “Meet me at nine. Dress to impress.”', '枕頭下的字條寫着：「九點見，請悉心打扮。」'],
    [['ice'], 'On the hottest night of summer, we had one tray of ice and a lot of ideas.', '盛夏最熱的一晚，我們有一盒冰粒和很多主意。'],
    [['blindfold'], '“No peeking,” you said, and tied a scarf over my eyes.', '「不准看啊。」你一邊說，一邊用頸巾蒙住我的雙眼。'],
    [[], 'Neither of us wanted to be the first to look away.', '我們誰都不想先移開視線。'],
]);
const SPICY = deck(3, [
    [[], 'The door closed, the phones went off, and the whole night was ours.', '門關上，手機關掉，整個晚上都屬於我們。'],
    [['undress'], 'The game had one rule: every wrong answer cost a layer.', '遊戲只有一條規則：答錯一次，脫一件。'],
    [['blindfold'], 'With the blindfold on, every sound in the room became interesting.', '戴上眼罩後，房裏每一點聲響都變得引人遐想。'],
    [['food'], 'The dessert was never going to make it to the plates.', '這份甜品注定上不了碟。'],
    [['massage'], 'The bottle of massage oil came with a warning: allow at least one hour.', '按摩油瓶上印着提示：請預留最少一小時。'],
    [['roleplay'], 'The secret agent had one mission tonight: to distract you completely.', '特工今晚只有一個任務：令你徹底分心。'],
    [[], 'The body paint was meant for a small flower. It did not stay small.', '人體彩繪本來只打算畫一朵小花，結果越畫越大。'],
    [['dance'], 'You put on that song and walked towards me very slowly.', '你播起那首歌，慢慢向我走近。'],
    [['kiss'], '“Count my kisses,” you said, and I lost count almost at once.', '「數着我的吻。」你說完，我幾乎立刻就數亂了。'],
    [[], '“Tonight you get three wishes,” you whispered.', '你輕聲說：「今晚給你三個願望。」'],
    [['undress'], 'My zip got stuck, and your help was suspiciously slow.', '我的拉鏈卡住了，而你幫忙的速度慢得可疑。'],
    [[], 'We turned the living room into a hideaway made of blankets and low light.', '我們用被子和柔和燈光，把客廳變成秘密小天地。'],
]);
export const CARDS = [...SWEET, ...FLIRTY, ...SPICY];
