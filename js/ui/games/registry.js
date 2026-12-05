const notYet = () => Promise.reject(new Error('Game UI not built yet'));
export const GAMES = [
    { id: 'whos-the-spy', titleKey: 'game.spy.title', descriptionKey: 'game.spy.description', min: 3, max: 12, defaultPlayers: 4,
        icon: 'g-spy', ready: true, online: false, load: () => import("./spy.js").then((m) => m.spyUI) },
    { id: 'code-breaker', titleKey: 'game.codeBreaker.title', descriptionKey: 'game.codeBreaker.description', min: 1, max: 8, defaultPlayers: 2,
        icon: 'g-code-breaker', ready: true, online: false, load: () => import("./code-breaker.js").then((m) => m.codeBreakerUI) },
    { id: 'liars-dice', titleKey: 'game.liarsDice.title', descriptionKey: 'game.liarsDice.description', min: 2, max: 8, defaultPlayers: 3,
        icon: 'g-liars-dice', ready: true, online: false, load: () => import("./liars-dice.js").then((m) => m.liarsDiceUI) },
    { id: 'dice', titleKey: 'game.dice.title', descriptionKey: 'game.dice.description', min: 1, max: 12, defaultPlayers: 2,
        icon: 'g-dice', ready: true, online: false, leaveBodyKey: 'dice.leaveBody', load: () => import("./dice.js").then((m) => m.diceUI) },
    { id: 'charades', titleKey: 'game.charades.title', descriptionKey: 'game.charades.description', min: 2, max: 12, defaultPlayers: 4,
        icon: 'g-charades', ready: true, online: false, load: () => import("./charades.js").then((m) => m.charadesUI) },
    { id: 'fake-artist', titleKey: 'game.fakeArtist.title', descriptionKey: 'game.fakeArtist.description', min: 4, max: 10, defaultPlayers: 5,
        icon: 'g-fake-artist', ready: true, online: false, load: () => import("./fake-artist.js").then((m) => m.fakeArtistUI) },
    { id: 'draw-guess', titleKey: 'game.drawGuess.title', descriptionKey: 'game.drawGuess.description', min: 3, max: 12, defaultPlayers: 4,
        icon: 'g-draw-guess', ready: true, online: false, load: () => import("./draw-guess.js").then((m) => m.drawGuessUI) },
    { id: 'doodle-chain', titleKey: 'game.doodleChain.title', descriptionKey: 'game.doodleChain.description', min: 4, max: 10, defaultPlayers: 5,
        icon: 'g-doodle-chain', ready: true, online: false, load: () => import("./doodle-chain.js").then((m) => m.doodleChainUI) },
];
export const gameById = (id) => GAMES.find((g) => g.id === id);
