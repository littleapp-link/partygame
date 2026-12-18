import { addOutcome, sessionFor } from "../../engine/session.js";
import { tr } from "../prefs.js";
import { toast } from "../kit/toast.js";
import { setEscFallback } from "./keys.js";
import { confirmLeave, markLeave, setLeaveBody } from "./leave.js";
import { clearResume, writeResume } from "./resume.js";
const GUARD = { pg: 'game' };
let active = false;
let current = null;
let swallow = false;
let afterPop = null;
let session = null;
let sessionGame = '';
if (typeof window !== 'undefined') {
    window.addEventListener('popstate', () => {
        if (swallow) {
            swallow = false;
            const f = afterPop;
            afterPop = null;
            f?.();
            return;
        }
        if (!active || !current)
            return;
        history.pushState(GUARD, '');
        current.leave();
    });
}
function guardOn() {
    if (active)
        return;
    active = true;
    if (swallow) {
        const prev = afterPop;
        afterPop = () => { prev?.(); if (active)
            history.pushState(GUARD, ''); };
    }
    else if (history.state?.pg !== 'game')
        history.pushState(GUARD, '');
}
function guardOff(then) {
    const wasActive = active;
    active = false;
    current = null;
    setEscFallback(null);
    if (wasActive && history.state?.pg === 'game') {
        swallow = true;
        afterPop = then ?? null;
        history.back();
    }
    else
        then?.();
}
export function abandonSession() { active = false; current = null; setEscFallback(null); }
export function runGame(host, a) {
    const startSeat = ((a.startSeat ?? 0) % a.names.length + a.names.length) % a.names.length;
    setLeaveBody(a.meta.leaveBodyKey);
    let done = false;
    if (sessionGame !== a.meta.id) {
        session = null;
        sessionGame = a.meta.id;
    }
    session = sessionFor(session, a.names);
    let scored = null;
    const io = {
        names: a.names,
        settings: a.settings,
        startSeat,
        ...(a.resume !== undefined ? { resume: a.resume } : {}),
        exit: () => { clearResume(); guardOff(); a.onExit(); },
        leave: markLeave(() => confirmLeave(io.exit)),
        again: () => { clearResume(); runGame(host, { ...a, startSeat: startSeat + 1, resume: undefined }); },
        home: () => { clearResume(); session = null; guardOff(a.onHome); },
        saveResume: (data) => {
            if (done)
                return;
            if (data === null)
                clearResume();
            else
                writeResume({ v: 1, gameId: a.meta.id, names: a.names, settings: a.settings, startSeat, data });
        },
        finished: () => { done = true; clearResume(); guardOff(); },
        score: (outcome, players) => {
            if (!scored) {
                scored = addOutcome(sessionFor(session, a.names), outcome, players);
                session = scored;
            }
            return scored;
        },
    };
    current = io;
    guardOn();
    setEscFallback(() => io.leave());
    try {
        a.ui.play(host, io);
    }
    catch (e) {
        if (a.resume === undefined)
            throw e;
        clearResume();
        guardOff(a.onHome);
        toast(tr('resume.failed'));
    }
}
