import { h } from "../../dom.js";
import { chip, icon, loadStyle, shapeSvg, stepper } from "../../kit.js";
import { tr } from "../../prefs.js";
import { DEFAULT_SETTINGS } from "../../../games/code-breaker/rules.js";
export function settingsForm(online = false) {
    void loadStyle('css/cb.css');
    let len = DEFAULT_SETTINGS.codeLength;
    let sym = DEFAULT_SETTINGS.symbols;
    let gs = DEFAULT_SETTINGS.maxGuesses;
    let rep = DEFAULT_SETTINGS.allowRepeats;
    let style = 'race';
    let count = 2;
    let gsTouched = false;
    let syncing = false;
    const summary = h('p', { class: 'cb-sum' });
    const preview = h('div', { class: 'cb-preview', attrs: { 'aria-hidden': 'true' } });
    const repNote = h('p', { class: 'muted' });
    const clampNote = h('p', { class: 'muted' });
    const field = (label, el) => h('div', { class: 'field-row' }, h('span', { text: label }), el);
    const draw = () => {
        summary.textContent = tr(rep ? 'cb.set.summary' : 'cb.set.summaryNoRepeats', { length: len, symbols: sym, guesses: gs });
        preview.replaceChildren(...Array.from({ length: sym }, (_, n) => shapeSvg(n)));
        repNote.textContent = tr(rep ? 'cb.set.repeatsNote' : 'cb.set.noRepeatsNote');
        clampNote.textContent = !rep && len > 4 ? tr('cb.set.clamp', { n: len }) : '';
    };
    const sSym = stepper({ label: tr('cb.set.symbols'), value: sym, min: 4, max: 8, onChange: (v) => { sym = v; draw(); } });
    const clamp = () => { sSym.setRange(rep ? 4 : Math.max(4, len), 8); sym = sSym.get(); };
    const sLen = stepper({ label: tr('cb.set.length'), value: len, min: 3, max: 6, onChange: (v) => { len = v; clamp(); draw(); } });
    const sGs = stepper({ label: tr('cb.set.guesses'), value: gs, min: 4, max: 15, onChange: (v) => { gs = v; if (!syncing)
            gsTouched = true; draw(); } });
    const suggestGs = () => {
        if (gsTouched)
            return;
        syncing = true;
        sGs.set(style === 'crew' && count >= 4 ? 8 : DEFAULT_SETTINGS.maxGuesses);
        syncing = false;
    };
    const styles = ['race', 'crew'];
    const styleBtns = styles.map((st) => h('button', {
        class: 'cb-style', attrs: { type: 'button', role: 'radio', 'aria-checked': String(st === style), tabindex: st === style ? '0' : '-1', 'data-style': st },
        on: { click: () => pickStyle(st), keydown: (e) => {
                const k = e.key;
                if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(k))
                    return;
                e.preventDefault();
                const nx = styles[(styles.indexOf(st) + 1) % styles.length];
                pickStyle(nx);
                styleBtns[styles.indexOf(nx)]?.focus();
            } },
    }, icon(st === 'race' ? 'flag' : 'users'), h('span', { class: 'cb-style-t', text: tr(st === 'race' ? 'cb.style.race' : 'cb.style.crew') }), h('span', { class: 'cb-style-h', text: tr(st === 'race' ? 'cb.style.raceHint' : 'cb.style.crewHint') })));
    let win = 'fewest';
    const wins = ['fewest', 'fastest'];
    const winBtns = wins.map((w) => h('button', {
        class: 'cb-style cb-win', attrs: { type: 'button', role: 'radio', 'aria-checked': String(w === win), tabindex: w === win ? '0' : '-1', 'data-win': w },
        on: { click: () => pickWin(w), keydown: (e) => {
                const k = e.key;
                if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(k))
                    return;
                e.preventDefault();
                const nx = wins[(wins.indexOf(w) + 1) % wins.length];
                pickWin(nx);
                winBtns[wins.indexOf(nx)]?.focus();
            } },
    }, icon(w === 'fewest' ? 'flag' : 'timer'), h('span', { class: 'cb-style-t', text: tr(w === 'fewest' ? 'cb.win.fewest' : 'cb.win.fastest') }), h('span', { class: 'cb-style-h', text: tr(w === 'fewest' ? 'cb.win.fewestHint' : 'cb.win.fastestHint') })));
    const winBox = h('div', { class: 'stack cb-wins' }, h('p', { class: 'cb-style-l', text: tr('cb.win.label'), attrs: { id: 'cb-win-l' } }), h('div', { class: 'cb-styles', attrs: { role: 'radiogroup', 'aria-labelledby': 'cb-win-l' } }, ...winBtns));
    winBox.hidden = !online;
    function pickWin(w) {
        win = w;
        winBtns.forEach((b, i) => { b.setAttribute('aria-checked', String(wins[i] === w)); b.tabIndex = wins[i] === w ? 0 : -1; });
    }
    function pickStyle(st) {
        style = st;
        winBox.hidden = !online || st === 'crew';
        styleBtns.forEach((b, i) => { b.setAttribute('aria-checked', String(styles[i] === st)); b.tabIndex = styles[i] === st ? 0 : -1; });
        suggestGs();
    }
    const repChip = chip(tr('cb.set.repeats'), {
        on: rep,
        onClick: () => { rep = !rep; repChip.setAttribute('aria-pressed', String(rep)); clamp(); draw(); },
    });
    draw();
    return {
        el: h('div', { class: 'stack cb-set' }, h('p', { class: 'cb-style-l', text: tr('cb.style.label'), attrs: { id: 'cb-style-l' } }), h('div', { class: 'cb-styles', attrs: { role: 'radiogroup', 'aria-labelledby': 'cb-style-l' } }, ...styleBtns), online ? winBox : null, summary, field(tr('cb.set.length'), sLen.el), field(tr('cb.set.symbols'), sSym.el), h('p', { class: 'muted cb-prev-label', text: tr('cb.set.preview') }), preview, clampNote, field(tr('cb.set.guesses'), sGs.el), h('div', { class: 'row' }, repChip), repNote, online ? null : h('p', { class: 'muted', text: tr('cb.set.rule') })),
        get: () => ({
            winRule: online && style === 'race' ? win : 'fewest', codeLength: len, symbols: sym, maxGuesses: gs, allowRepeats: rep,
            ...(online ? {} : { turnBased: true }), style,
        }),
        onCount: (c) => { count = c; suggestGs(); },
    };
}
