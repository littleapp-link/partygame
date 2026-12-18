import { h } from "../dom.js";
import { tr } from "../prefs.js";
import { hasKey } from "../../i18n/index.js";
import { button } from "../kit/controls.js";
import { sheet } from "../kit/sheet.js";
let openSheet = null;
let bodyKey = 'play.leave.body';
const LEAVE_FNS = new WeakSet();
export function setLeaveBody(key) { bodyKey = key && hasKey(key) ? key : 'play.leave.body'; }
export function markLeave(fn) { LEAVE_FNS.add(fn); return fn; }
export const isLeave = (fn) => LEAVE_FNS.has(fn);
export const leaveOpen = () => openSheet !== null;
export function confirmLeave(onEnd) {
    if (openSheet)
        return;
    const keep = button(tr('play.keep'), () => s.close(), { variant: 'primary', big: true, cls: 'keep' });
    const end = button(tr('play.exit'), () => { s.close(); onEnd(); }, { variant: 'danger', big: true });
    const s = sheet({
        title: tr('play.exitConfirm'),
        body: [h('p', { text: tr(bodyKey) })],
        actions: [keep, end],
        onClose: () => { openSheet = null; },
    });
    s.el.classList.add('leave-sheet');
    openSheet = s;
    keep.focus();
}
