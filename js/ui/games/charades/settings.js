import { h } from "../../dom.js";
import { chip, icon, shapeSvg, stepper } from "../../kit.js";
import { prefs, tr } from "../../prefs.js";
import { uniqueNames } from "../../names.js";
import { CHARADES_CATEGORIES, promptsFor } from "../../../games/charades/content/prompts.js";
const TEAM_OPTS = [0, 2, 3, 4];
const CAP_OPTS = [0, 1, 2, 3, 5, 10];
export const teamTag = (t) => h('span', { class: 'ch-team' }, shapeSvg(t, t), h('span', { text: tr('charades.team', { n: t + 1 }) }));
function radio(labels, icons, labelId, pick) {
    const chips = labels.map((l, i) => {
        const c = chip(l, { icon: icons[i], onClick: () => pick(i) });
        c.setAttribute('role', 'radio');
        c.removeAttribute('aria-pressed');
        return c;
    });
    const el = h('div', { class: 'row', attrs: { role: 'radiogroup', 'aria-labelledby': labelId } }, ...chips);
    el.addEventListener('keydown', (e) => {
        const i = chips.indexOf(document.activeElement);
        const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (i < 0 || !d)
            return;
        e.preventDefault();
        let j = i;
        do
            j = (j + d + chips.length) % chips.length;
        while (chips[j]?.disabled && j !== i);
        chips[j]?.focus();
        pick(j);
    });
    return { el, chips };
}
const mark = (chips, on) => {
    for (const [i, c] of chips.entries()) {
        c.setAttribute('aria-checked', String(i === on));
        c.tabIndex = i === on ? 0 : -1;
    }
};
export function settingsForm(count) {
    let n = count;
    let style = 'forehead';
    let teamCount = n >= 4 ? 2 : 0;
    let teamTouched = false;
    let seats = [];
    let penalty = false;
    let passCap = 3;
    const cats = new Set();
    const summary = h('p', { class: 'ch-summary', attrs: { 'aria-live': 'polite' } });
    const styleHint = h('p', { class: 'muted ch-note' });
    const styles = ['forehead', 'act'];
    const styleR = radio(styles.map((s) => tr(`charades.style.${s}`)), ['tilt', 'hand'], 'ch-style-l', (i) => { style = styles[i] ?? 'forehead'; refresh(); });
    const teamR = radio(TEAM_OPTS.map((t) => (t ? String(t) : tr('charades.set.ffa'))), [], 'ch-teams-l', (i) => { teamTouched = true; teamCount = TEAM_OPTS[i] ?? 0; split(); refresh(); });
    const capR = radio(CAP_OPTS.map((c) => (c ? String(c) : tr('charades.setting.passCap.unlimited'))), [], 'ch-cap-l', (i) => { passCap = CAP_OPTS[i] ?? 3; refresh(); });
    const teamNote = h('p', { class: 'muted ch-note' });
    const teamErr = h('p', { class: 'err', attrs: { role: 'alert' } });
    const lists = h('div', { class: 'ch-lists' });
    const shuffleBtn = chip(tr('charades.set.shuffle'), { icon: 'restart', onClick: () => { split(); refresh(); } });
    shuffleBtn.removeAttribute('aria-pressed');
    const teamBox = h('div', { class: 'stack' }, lists, h('div', { class: 'row' }, shuffleBtn));
    const rounds = stepper({ label: tr('charades.set.rounds'), value: 2, min: 1, max: 10, onChange: () => refresh() });
    const secs = stepper({ label: tr('charades.set.seconds'), value: 60, min: 30, max: 180, step: 15, onChange: () => refresh() });
    const penaltyChip = chip(tr('charades.set.penalty'), { icon: 'skip', onClick: () => { penalty = !penalty; refresh(); } });
    const allChip = chip(tr('setup.all'), { onClick: () => { cats.clear(); refresh(); } });
    const catChips = CHARADES_CATEGORIES.map((c) => chip(tr(`charades.cat.${c}`), {
        onClick: () => { if (cats.has(c))
            cats.delete(c);
        else
            cats.add(c); if (cats.size === CHARADES_CATEGORIES.length)
            cats.clear(); refresh(); },
    }));
    function split() {
        const order = Array.from({ length: n }, (_, i) => i);
        for (let i = n - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [order[i], order[j]] = [order[j], order[i]];
        }
        seats = Array.from({ length: teamCount }, () => []);
        order.forEach((s, i) => seats[i % teamCount]?.push(s));
        for (const t of seats)
            t.sort((a, b) => a - b);
    }
    const nameAt = (i) => {
        const raw = [...document.querySelectorAll('#app .name-row input')].map((x) => x.value);
        while (raw.length < n)
            raw.push('');
        return uniqueNames(raw, (k) => tr('setup.defaultName', { n: k + 1 }))[i] ?? tr('setup.defaultName', { n: i + 1 });
    };
    const bad = () => teamCount > 0 && seats.some((t) => t.length < 2);
    function drawLists() {
        lists.replaceChildren(...seats.map((team, t) => h('div', { class: 'ch-list' }, teamTag(t), h('div', { class: 'row' }, ...team.map((s) => {
            const b = chip(nameAt(s), { seat: s, onClick: () => {
                    seats[t] = team.filter((x) => x !== s);
                    const to = (t + 1) % seats.length;
                    seats[to] = [...(seats[to] ?? []), s].sort((a, b2) => a - b2);
                    refresh();
                } });
            b.removeAttribute('aria-pressed');
            b.setAttribute('aria-label', tr('charades.set.move', { name: nameAt(s), team: t + 1 === seats.length ? 1 : t + 2 }));
            return b;
        })))));
    }
    function refresh() {
        const maxTeams = Math.floor(n / 2);
        if (teamCount > maxTeams) {
            teamCount = maxTeams >= 2 ? Math.min(teamCount, maxTeams) : 0;
            split();
        }
        if (!teamTouched && teamCount === 0 && n >= 4) {
            teamCount = 2;
            split();
        }
        if (seats.length !== teamCount || seats.flat().length !== n)
            split();
        mark(styleR.chips, styles.indexOf(style));
        for (const [i, c] of teamR.chips.entries())
            c.disabled = (TEAM_OPTS[i] ?? 0) > maxTeams;
        mark(teamR.chips, TEAM_OPTS.indexOf(teamCount));
        mark(capR.chips, CAP_OPTS.indexOf(passCap));
        styleHint.textContent = tr(style === 'act' ? 'charades.style.actHint' : 'charades.style.foreheadHint');
        teamNote.textContent = n < 4 ? tr('charades.set.teamsNeed') : '';
        teamBox.hidden = teamCount === 0;
        drawLists();
        teamErr.textContent = bad() ? tr('charades.set.teamMin') : '';
        const start = el.closest('.scr')?.querySelector('.actbar [data-primary]');
        if (start && bad())
            start.disabled = true;
        else if (start && start.disabled && n >= 2)
            start.disabled = false;
        penaltyChip.setAttribute('aria-pressed', String(penalty));
        allChip.setAttribute('aria-pressed', String(cats.size === 0));
        for (const [i, c] of catChips.entries())
            c.setAttribute('aria-pressed', String(cats.has(CHARADES_CATEGORIES[i])));
        summary.textContent = tr('charades.set.summary', {
            style: tr(`charades.style.${style}`),
            teams: teamCount ? tr('charades.set.teamsN', { n: teamCount }) : tr('charades.set.ffa'),
            rounds: rounds.get(), seconds: secs.get(),
        });
    }
    const group = (id, label, ...kids) => h('div', { class: 'stack ch-group' }, h('span', { class: 'ch-label', text: label, attrs: { id } }), ...kids);
    const el = h('div', { class: 'stack ch-set' }, summary, group('ch-style-l', tr('charades.set.style'), styleR.el, styleHint, h('p', { class: 'muted ch-note desk-only', text: tr('charades.set.bigScreen') })), group('ch-teams-l', tr('charades.set.teams'), teamR.el, teamNote, teamBox, teamErr), h('div', { class: 'field-row' }, h('span', { text: tr('charades.set.rounds') }), rounds.el), h('div', { class: 'field-row' }, h('span', { text: tr('charades.set.seconds') }), secs.el), group('ch-cap-l', tr('charades.setting.passCap'), capR.el, h('p', { class: 'muted ch-note', text: tr('charades.setting.passCap.hint') })), h('div', { class: 'row' }, penaltyChip), h('div', { class: 'stack ch-group', attrs: { role: 'group', 'aria-labelledby': 'ch-cats-l' } }, h('span', { class: 'ch-label', text: tr('charades.set.prompts'), attrs: { id: 'ch-cats-l' } }), h('div', { class: 'row' }, allChip, ...catChips)));
    const onInput = (e) => {
        if (!el.isConnected)
            return;
        if (e.target.closest?.('.name-row'))
            drawLists();
    };
    document.addEventListener('input', onInput);
    split();
    refresh();
    queueMicrotask(refresh);
    return {
        el,
        onCount(c) { n = c; refresh(); },
        get() {
            if (bad())
                throw new Error(tr('charades.set.teamMin'));
            return {
                style, teamCount, teamSeats: teamCount ? seats.map((t) => t.slice()) : null,
                rounds: rounds.get(), turnSeconds: secs.get(), passPenalty: penalty, passCap,
                prompts: promptsFor(prefs.lang, cats.size ? CHARADES_CATEGORIES.filter((c) => cats.has(c)) : undefined),
            };
        },
    };
}
