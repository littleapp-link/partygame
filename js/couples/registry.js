export const COUPLES_GAMES = [
    { id: 'spark-dice', code: 'k2', own: ['do'], title: ['Spark Dice', '火花骰'], about: ['Roll an action and a spot.', '擲出一個動作和一個部位。'], icon: 'dice', load: () => import("./ui/games/spark-dice.js").then((m) => m.ui) },
    { id: 'truth-dare-two', code: 'v5', own: ['questions', 'do', 'never'], title: ['Truth or Dare for Two', '二人真心話大冒險'], about: ['Take turns: truth, dare or never.', '輪流選真心話、大冒險或「我從未」。'], icon: 'ballot', load: () => import("./ui/games/truth-dare-two.js").then((m) => m.ui) },
    { id: 'wish-cards', code: 'c8', title: ['Wish Cards', '心願卡'], about: ['Write wishes in secret, then draw.', '各自秘密寫下心願，再抽卡。'], icon: 'pencil', load: () => import("./ui/games/wish-cards.js").then((m) => m.ui) },
    { id: 'match-made', code: 'r3', own: ['ideas'], title: ['Match Made', '心有靈犀'], about: ['Only what you both like is shown.', '只顯示雙方都喜歡的主意。'], icon: 'users', load: () => import("./ui/games/match-made.js").then((m) => m.ui) },
    { id: 'two-truths-turn-on', code: 'w6', own: ['questions'], title: ['Two Truths and a Turn-On', '兩真一心動'], about: ['Can you spot what stirs your partner?', '猜猜哪一句令對方心動。'], icon: 'eye', load: () => import("./ui/games/two-truths-turn-on.js").then((m) => m.ui) },
    { id: 'forfeit-draw', code: 'g5', own: ['do'], title: ['Draw a Forfeit', '懲罰抽卡'], about: ['Just draw a forfeit card, no game needed.', '不用玩遊戲，直接抽一張懲罰卡。'], icon: 'cup', load: () => import("./ui/games/forfeit-draw.js").then((m) => m.ui) },
    { id: 'forfeit', code: 'f4', own: ['do'], title: ['Forfeit Mode', '輸了要罰'], about: ['Whoever loses a round draws a forfeit.', '輸了一局的人抽一張懲罰卡。'], icon: 'trophy', load: () => import("./ui/games/forfeit.js").then((m) => m.ui) },
    { id: 'minute-challenges', code: 'n9', own: ['do'], title: ['Minute Challenges', '一分鐘挑戰'], about: ['Quick timed challenges for two.', '兩個人的限時小挑戰。'], icon: 'timer', load: () => import("./ui/games/minute-challenges.js").then((m) => m.ui) },
    { id: 'story-swap', code: 'j7', own: ['questions'], title: ['Story Swap', '故事接力'], about: ['Write a story, one hidden line at a time.', '輪流接寫故事，只看到上一句。'], icon: 'pencil', load: () => import("./ui/games/story-swap.js").then((m) => m.ui) },
    { id: 'pose-deck', code: 'h8', own: ['ideas'], title: ['Pose Deck', '姿勢卡'], about: ['Only the poses you both want.', '只顯示雙方都想試的姿勢。'], icon: 'hand', load: () => import("./ui/games/pose-deck.js").then((m) => m.ui) },
    { id: 'pleasure-map', code: 'm2', own: ['ideas'], title: ['Pleasure Map', '愛撫地圖'], about: ['Find the touches you both like.', '找出雙方都喜歡的觸碰方式。'], icon: 'star', load: () => import("./ui/games/pleasure-map.js").then((m) => m.ui) },
    { id: 'slow-build', code: 'd6', title: ['Slow Build', '慢慢升溫'], about: ['Five steps, set by the slower pace.', '分五步，以較慢的步調為準。'], icon: 'moon', load: () => import("./ui/games/slow-build.js").then((m) => m.ui) },
];
export const couplesGame = (key) => COUPLES_GAMES.find((g) => g.code === key || g.id === key);
