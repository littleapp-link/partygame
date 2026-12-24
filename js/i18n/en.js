import { uiEn } from "./parts/ui.en.js";
import { diceEn } from "./parts/dice.en.js";
import { spyEn } from "./parts/spy.en.js";
import { liarsEn } from "./parts/liars.en.js";
import { cbEn } from "./parts/cb.en.js";
import { helpEn } from "./parts/help.en.js";
import { shellEn } from "./parts/shell.en.js";
import { charadesEn } from "./parts/charades.en.js";
import { fakeArtistEn } from "./parts/fake-artist.en.js";
import { drawGuessEn } from "./parts/draw-guess.en.js";
import { onlineEn } from "./parts/online.en.js";
import { aboutEn } from "./parts/about.en.js";
import { awardsEn } from "./parts/awards.en.js";
const core = {
    'app.title': 'Party Games',
    'app.tagline': 'Free party games. No install.',
    'common.back': 'Back',
    'common.continue': 'Continue',
    'common.cancel': 'Cancel',
    'common.players': 'Players',
    'common.playerCount': '{count} players',
    'common.passTo': 'Pass the device to {name}',
    'mode.local.title': 'Pass and play',
    'mode.local.description': 'One device, no setup.',
    'mode.online.title': 'Online room',
    'mode.online.description': 'Everyone joins on their own phone.',
    'game.spy.title': "Who's the Spy",
    'game.spy.description': 'Everyone gets a word. One word is different. Find the spy.',
    'error.BAD_REQUEST': 'Something went wrong with that request. Please try again.',
    'error.UNKNOWN_ACTION': 'The backend does not understand that request. Update the backend script.',
    'error.ROOM_NOT_FOUND': 'Room not found. It may have expired.',
    'error.BAD_TOKEN': 'You are not in this room. Join it again.',
    'error.BAD_JOIN_TOKEN': 'This invite link is not valid.',
    'error.NOT_HOST': 'Only the host can do that.',
    'error.PIN_REQUIRED': 'This room needs a PIN.',
    'error.PIN_WRONG': 'Wrong PIN.',
    'error.PIN_LOCKED': 'Too many wrong PINs. Try again later.',
    'error.BAD_NAME': 'Please enter a name of up to 24 characters.',
    'error.ROOM_FULL': 'This room is full.',
    'error.REMOVED': 'The host removed you from this room.',
    'error.PAYLOAD_TOO_LARGE': 'That is too much data to send.',
    'error.RATE_LIMITED': 'Too fast. Wait a moment.',
    'error.INBOX_FULL': 'The host is busy. Try again in a moment.',
    'error.BUSY': 'The backend is busy. Try again in a moment.',
    'error.TOO_MANY_ROOMS': 'The backend has too many rooms right now. Try again later.',
    'error.SERVER_ERROR': 'Backend error. Please try again.',
    'error.HOST_ACTIVE': 'The host is still here. You can take over only after the host has been gone for a few minutes.',
    'error.NOT_SEATED': 'You are not playing in this game, so you cannot take over as host.',
    'error.SNAPSHOT_TOO_LARGE': 'The game is too big to save on the backend. If the host leaves, the game cannot be resumed.',
    'error.BACKEND_OUTDATED': 'This backend script is out of date. Paste the new Code.gs and redeploy.',
    'error.VIEW_TOO_LARGE': "A player's screen has too much data to send. They may not see the latest game state.",
    'error.INTENT_EXPIRED': 'Your move could not be sent in time and was cancelled.',
    'error.NETWORK': 'Cannot reach the backend. Check your connection.',
    'error.TIMEOUT': 'The backend took too long to answer.',
    'error.BAD_RESPONSE': 'The backend sent an unexpected answer. Check the backend URL and deployment.',
    'error.BAD_BACKEND_URL': 'This backend link is not valid.',
    'game.codeBreaker.title': 'Code Breaker',
    'game.codeBreaker.description': 'Crack the hidden code of shapes. Fewest guesses wins.',
    'game.dice.title': 'Roll the Dice',
    'game.dice.description': 'Roll dice for any party game. Keep them under your cup or show everyone.',
    'game.liarsDice.title': "Liar's Dice",
    'game.liarsDice.description': 'Bid on how many dice are on the table, or call the bluff. Last player with dice wins.',
    'spy.phase.reveal': 'Look at your word',
    'spy.phase.elimination': '{name} is out',
    'spy.yourWord': 'Your word',
    'spy.winner.civilians': 'Civilians win',
    'spy.winner.spies': 'Spies win',
    'spy.winner.blank': 'The blank wins',
};
export const en = { ...core, ...uiEn, ...diceEn, ...spyEn, ...liarsEn, ...cbEn, ...helpEn, ...shellEn, ...charadesEn, ...fakeArtistEn, ...drawGuessEn, ...onlineEn, ...aboutEn, ...awardsEn };
