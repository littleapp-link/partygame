const deck = (heat, rows) => rows.map(([tags, en, zhHant], i) => ({ id: `tt-${heat}-${String(i + 1).padStart(2, '0')}`, heat, tags, kind: 'prompt', en, zhHant }));
const SWEET = deck(1, [
    [['talk'], 'Something your partner does that makes your heart skip.', '伴侶做哪件事會令你心跳漏一拍。'],
    [['talk'], 'A small habit of yours that nobody has noticed yet.', '你一個還沒有人發現的小習慣。'],
    [['talk'], 'The kind of compliment that stays with you all day.', '哪一類讚美會令你回味一整天。'],
    [['talk'], 'A childhood dream you still think about.', '一個你至今仍會想起的童年夢想。'],
    [['talk'], 'A smell or sound that instantly makes you feel close to someone.', '一種令你立即想親近伴侶的氣味或聲音。'],
    [['talk'], 'What you secretly enjoy about quiet evenings together.', '二人安靜的晚上，你暗自享受甚麼。'],
    [['talk'], 'A food you pretended to like.', '一種你曾經假裝喜歡的食物。'],
    [['talk'], 'The first thing you noticed about your partner.', '你最先留意到伴侶的哪一點。'],
    [['talk'], 'A song that puts you in a romantic mood.', '一首令你有浪漫心情的歌。'],
    [['talk'], 'Something practical your partner does that you find oddly charming.', '伴侶做哪件日常小事，你覺得格外迷人。'],
    [['talk'], 'A silly fear you have never fully explained.', '一個你從未好好解釋過的傻氣恐懼。'],
    [['talk'], 'The date you would happily repeat.', '一次你很想重溫的約會。'],
]);
const FLIRTY = deck(2, [
    [['talk'], 'A look from your partner that you cannot resist.', '伴侶哪一個眼神令你無法抗拒。'],
    [['talk'], 'Where a light touch makes you melt.', '輕觸哪裏會令你整個人軟化。'],
    [['talk'], 'An outfit that gets your full attention.', '哪一身打扮會令你目不轉睛。'],
    [['talk', 'kiss'], 'The kind of kiss you like best.', '你最喜歡哪一種吻。'],
    [['talk'], 'A time you flirted and hoped it was noticed.', '一次你暗中放電、盼望對方察覺的經歷。'],
    [['talk'], 'Words you love hearing whispered.', '你最愛聽人在耳邊說的話。'],
    [['talk', 'massage'], 'The sort of massage that wins you over.', '哪一種按摩最能收服你。'],
    [['talk', 'dance'], 'How you feel about dancing close.', '貼身跳舞給你甚麼感覺。'],
    [['talk'], 'Something your partner wears to bed or around the home that you like.', '伴侶在家或睡覺時穿甚麼最合你心意。'],
    [['talk'], 'A moment you replay when you are alone: a smile, a wink, a hand on your back.', '一個你獨處時會回味的瞬間：一個微笑、一下俏皮的眨眼，或背上的一隻手。'],
    [['talk'], 'Your idea of the perfect slow build-up to an evening.', '你心目中一個晚上最理想的慢熱方式。'],
    [['talk'], 'A daydream about your partner you can admit to.', '一個你敢承認、關於伴侶的白日夢。'],
]);
const SPICY = deck(3, [
    [['talk'], 'A private wish you have not said out loud.', '一個你未曾說出口的私密心願。'],
    [['talk', 'blindfold'], 'What you think about being blindfolded.', '被蒙上眼睛，你有甚麼想法。'],
    [['talk', 'undress'], 'How you like the last layers to come off.', '最後幾件衣物，你喜歡怎樣脫下。'],
    [['talk', 'food'], 'A sweet treat you would like to share somewhere cosier than the table.', '一款你想在比餐桌更舒適的地方分享的甜品。'],
    [['talk', 'ice'], 'Cool or warm: which touch you secretly prefer, and where on your arm or back.', '冰涼還是溫暖：你暗中偏愛哪種觸感，喜歡在手臂還是背上。'],
    [['talk', 'roleplay'], 'A pair of characters you would enjoy playing together.', '一對你想和伴侶一起扮演的角色。'],
    [['talk'], 'What instantly puts you in the mood.', '甚麼會令你馬上來了興致。'],
    [['talk'], 'A time your partner left you wanting more.', '一次伴侶令你意猶未盡的經歷。'],
    [['talk'], 'Whether you like to lead, to follow, or to take turns.', '你喜歡主導、跟隨，還是輪流。'],
    [['talk'], 'A place at home that suddenly seems romantic to you.', '家中哪個角落忽然令你覺得很浪漫。'],
    [['talk', 'massage'], 'The part of a long massage you look forward to most.', '一次長長的按摩中，你最期待哪一部分。'],
    [['talk'], 'Something new you are curious to try together.', '一件你好奇想一起嘗試的新事物。'],
]);
export const CARDS = [...SWEET, ...FLIRTY, ...SPICY];
