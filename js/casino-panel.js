import {
  CHIPS, FIELDS, PAIR, SLOT_STAKES, TRIPLE, SYMBOLS, actionText, backText, chipText, chooseText, clearText, colourOf, dealText, dealerText, fieldText, lastWinText, leaveText, oddsText, pairText, paytableText,
  playMoneyText, purseText, repeatText, signedFrancs, spinText, stakeText, tableText, timesText, tonightText, undoText, youText
} from './casino.js';
import { CHIP_COLOURS, cellOf, drawSymbol } from './casino-tables.js';
import { francsNumber, francsText } from './economy.js';
import { msg } from './messages.js';
import { setLocalizedText, t as translated } from './i18n.js';
import { el } from './dom.js';

// js/casino-panel.js
// What one touches in the Casino Davos (js/casino-room.js): the line with the money at the top, and at the foot the choice
// of tables, the roulette's fields with the chips, the cards' decisions, the machine's stakes. Plain buttons, so that a
// finger, a mouse, a screen reader, the keyboard and a gamepad all press the same thing: the arrows (WASD, the d-pad) move the
// focus to the next button that way (move()), Enter or A presses it, Space or X the round's own button (data-main), the
// digits what carries them (data-key). Every target is at least 40 px high on a phone; the roulette's table has two
// layouts for it, the real one lying across and a folded one (1-18 beside 19-36) for a phone held upright.

const STYLE = `
body.cas-in .hud, body.cas-in #touch-controls, body.cas-in .popover, body.cas-in .gta-prompt, body.cas-in .mission-prompt, body.cas-in #mission-pins, body.cas-in .side-job { visibility: hidden !important; }
.cas { position: fixed; inset: 0; z-index: var(--z-room); display: flex; flex-direction: column; justify-content: space-between; pointer-events: none; color: var(--text); font-variant-numeric: tabular-nums;
  padding: calc(env(safe-area-inset-top) + 10px) calc(env(safe-area-inset-right) + 12px) calc(env(safe-area-inset-bottom) + 10px) calc(env(safe-area-inset-left) + 12px); }
.cas [hidden] { display: none !important; }
.cas button { pointer-events: auto; touch-action: manipulation; }
.cas button:focus-visible, .cas button.is-at { outline: 3px solid #fff; outline-offset: 1px; z-index: 2; }
.cas button:disabled { opacity: 0.38; cursor: default; }
.cas-top { display: flex; align-items: stretch; gap: 8px; max-width: 760px; width: 100%; margin: 0 auto; }
.cas-back { flex: none; min-width: 48px; min-height: 48px; padding: 0 14px; border-radius: var(--r-ctl); background: var(--glass-strong); font-weight: 650; }
.cas-money { flex: 1; display: grid; grid-template-columns: repeat(4, 1fr); border-radius: var(--r-ctl); background: var(--glass-strong); overflow: hidden; }
.cas-money div { display: flex; flex-direction: column; justify-content: center; gap: 1px; padding: 5px 12px; min-width: 0; }
.cas-money span { font-size: var(--t-1); color: var(--text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cas-money b { font-size: var(--t-3); font-weight: 700; white-space: nowrap; }
.cas-money .is-up b { color: var(--ok); }
.cas-say { align-self: center; max-width: 92%; margin: 10px auto auto; padding: 9px 18px; border-radius: 999px; background: var(--glass-strong); font-size: var(--t-3); font-weight: 650; text-align: center; opacity: 0; transition: opacity 0.25s; }
.cas-say.is-on { opacity: 1; }
.cas-say.is-win { color: var(--taxi-ink); background: var(--taxi); font-size: var(--t-4); }
.cas-foot { align-self: center; width: 100%; max-width: 760px; transition: transform 0.35s var(--ease-out), opacity 0.25s; }
.cas-foot.is-away { transform: translateY(calc(100% + 40px)); opacity: 0; } .cas-foot.is-away button { pointer-events: none; }
.cas-foot > section { padding: 10px; border-radius: var(--r-panel); background: var(--glass-strong); }
.cas-note { margin: 0 4px 8px; font-size: var(--t-2); line-height: 1.35; color: var(--text-2); } .cas-note b { color: var(--text); font-weight: 650; }
.cas-keys { margin: 8px 4px 0; font-size: var(--t-1); color: var(--text-3); } .touch-enabled .cas-keys { display: none; }
.cas-places { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.cas-places button { display: flex; flex-direction: column; justify-content: center; gap: 3px; min-height: 74px; padding: 10px 12px; border-radius: var(--r-ctl); background: var(--well); text-align: left; }
.cas-places button:hover, .cas-places button.is-at { background: rgba(255, 255, 255, 0.22); }
.cas-places b { font-size: 16px; } .cas-places span { font-size: var(--t-1); line-height: 1.3; color: var(--text-2); }
.cas-row { display: flex; gap: 6px; margin-top: 8px; } .cas-row:first-child { margin-top: 0; }
.cas-act { flex: 1; min-width: 0; min-height: 46px; padding: 0 8px; border-radius: var(--r-ctl); background: var(--well); font-size: var(--t-2); font-weight: 650; line-height: 1.15; }
.cas-act[data-main] { flex: 1.5; background: var(--taxi); color: var(--taxi-ink); font-size: var(--t-3); font-weight: 750; }
.cas-chip { --c: #888; flex: 1; display: grid; place-items: center; min-width: 40px; height: 48px; border-radius: var(--r-ctl); }
.cas-chip i { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 50%; font-style: normal; font-size: 12.5px; font-weight: 800; color: #1a1613; background: radial-gradient(circle, #f3ecdc 0 52%, transparent 53%), repeating-conic-gradient(#f6f0e2 0 18deg, var(--c) 18deg 60deg); box-shadow: 0 2px 5px rgba(0, 0, 0, 0.5); }
.cas-chip[aria-pressed='true'] { background: rgba(255, 194, 26, 0.32); box-shadow: inset 0 0 0 2px var(--taxi); }
.cas-felt { display: grid; gap: 2px; padding: 5px; border-radius: 10px; background: #8d412c; grid-template-columns: repeat(14, 1fr); grid-auto-rows: 42px; }
.cas-field { position: relative; grid-column: var(--lc) / span var(--lw); grid-row: var(--lr) / span var(--lh); min-width: 0; border-radius: 5px; font-size: 15px; font-weight: 700; color: #fbf3e4; background: rgba(0, 0, 0, 0.2); box-shadow: inset 0 0 0 1px rgba(248, 234, 210, 0.45); }
.cas-field.is-red { background: #b71f29; } .cas-field.is-black { background: #17161a; } .cas-field.is-green { background: #22744c; }
.cas-field.is-wide { font-size: var(--t-2); } .cas-field:hover { filter: brightness(1.2); } .cas-field.is-hit { box-shadow: inset 0 0 0 3px #ffd45c; }
.cas-field em { position: absolute; right: 2px; bottom: 2px; min-width: 22px; padding: 2px 4px; border-radius: 999px; font-size: 11px; line-height: 1.15; font-style: normal; font-weight: 800; color: var(--taxi-ink); background: var(--taxi); box-shadow: 0 1px 3px rgba(0, 0, 0, 0.5); }
.cas-field em:empty { display: none; }
.cas-hands { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 10px; min-height: 30px; margin: 0; list-style: none; }
.cas-hands li { display: flex; align-items: baseline; gap: 7px; padding: 5px 12px; border-radius: 999px; background: var(--well); font-size: var(--t-2); } .cas-hands li.is-turn { box-shadow: inset 0 0 0 2px var(--taxi); }
.cas-hands b { font-size: var(--t-3); } .cas-hands small { color: var(--text-2); font-size: var(--t-2); }
.cas-pays { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; margin: 0; list-style: none; } .cas-pays li { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 4px 0; border-radius: 8px; background: var(--well); font-size: 12px; font-weight: 700; }
.cas-pays canvas { width: 28px; height: 28px; } .cas-pays .is-hit { color: var(--taxi-ink); background: var(--taxi); } .cas-pays div { display: flex; } .cas-pays div canvas + canvas { margin-left: -10px; }
@media (max-width: 520px) and (orientation: portrait) {
  .cas-money { grid-template-columns: 1.1fr 1fr 1.1fr; } .cas-money .cas-last { display: none; } .cas-money div { padding: 5px 9px; }
  .cas-foot > section { padding: 7px; } .cas-row { margin-top: 6px; } .cas-chip { height: 44px; } .cas-chip i { width: 40px; height: 40px; }
  .cas-felt { grid-template-columns: repeat(6, 1fr); grid-auto-rows: 40px; padding: 4px; }
  .cas-field { grid-column: var(--pc) / span var(--pw); grid-row: var(--pr) / span var(--ph); }
  .cas-field.is-wide { font-size: 11px; letter-spacing: -0.01em; }
  .cas-places { grid-template-columns: 1fr; } .cas-places button { min-height: 56px; }
}
@media (max-height: 500px) and (orientation: landscape) {
  .cas { padding-top: calc(env(safe-area-inset-top) + 6px); padding-bottom: calc(env(safe-area-inset-bottom) + 6px); }
  .cas-top { max-width: none; } .cas-back, .cas-money { min-height: 40px; } .cas-money div { flex-direction: row; align-items: center; justify-content: flex-start; gap: 8px; }
  .cas-foot { max-width: none; } .cas-foot > section { padding: 6px; } .cas-foot > .cas-roulette:not([hidden]) { display: grid; grid-template-columns: 1fr 150px; gap: 0 8px; }
  .cas-roulette .cas-felt { grid-row: 1 / span 3; grid-auto-rows: 40px; } .cas-roulette .cas-note, .cas-roulette .cas-keys { display: none; }
  .cas-roulette .cas-chips { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px; margin: 0; align-self: start; } .cas-roulette .cas-chip { height: 42px; } .cas-roulette .cas-chip i { width: 38px; height: 38px; }
  .cas-roulette .cas-acts { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin: 4px 0 0; } .cas-roulette .cas-act { min-height: 40px; padding: 0 4px; font-size: 11.5px; }
  .cas-slots .cas-note { display: none; } .cas-foot > .cas-slots, .cas-foot > .cas-blackjack { max-width: 620px; margin: 0 auto; }
  .cas-say { margin-top: 6px; padding: 6px 16px; }
}
@media (prefers-reduced-motion: reduce) { .cas-foot, .cas-say { transition: none; } }
`;
function addStyle() {
  if (document.getElementById('casino-css')) return;
  const s = el('style', null, STYLE);
  s.id = 'casino-css';
  document.head.append(s);
}

/** Where a field stands in the folded table of a phone held upright, six columns: { c, r, w, h } from 0 */
export function foldedCell(id) {
  if (id === 'n0') return { c: 0, r: 0, w: 3, h: 1 };
  if (id[0] === 'n') { const n = +id.slice(1) - 1, half = n >= 18 ? 3 : 0; return { c: half + (n % 3), r: 1 + Math.floor((n % 18) / 3), w: 1, h: 1 }; }
  if (/^c\d/.test(id)) return { c: 2 + +id[1], r: 0, w: 1, h: 1 };
  if (/^d\d/.test(id)) return { c: (+id[1] - 1) * 2, r: 7, w: 2, h: 1 };
  return { c: ['low', 'even', 'red', 'black', 'odd', 'high'].indexOf(id), r: 8, w: 1, h: 1 };
}

/**
 * The panel; `on` { go(table), back(), field(id), chip(francs), undo(), clear(), repeat(), main(), act(what), stake(francs) }.
 * Texts in German follow a switch of the language by themselves (js/i18n.js setLocalizedText)
 */
export function createPanel(on) {
  addStyle();
  const root = el('div', 'cas'), text = (node, t) => { if (node.shown !== t) { node.shown = t; setLocalizedText(node, t); } return node; };
  const button = (cls, label, run, data = {}) => { const b = el('button', cls); b.type = 'button'; if (label) text(b, label); Object.assign(b.dataset, data); b.addEventListener('click', () => { if (!b.disabled) run(b); }); return b; };
  const name = (b, t) => { if (b.named !== t) { b.named = t; b.setAttribute('aria-label', translated(t)); } };

  // --- The money at the top
  const top = el('div', 'cas-top'), back = button('cas-back', leaveText(), () => on.back()), money = el('div', 'cas-money'), cells = {};
  for (const [id, label] of [['purse', purseText()], ['stake', stakeText()], ['last', lastWinText()], ['net', tonightText()]]) { const d = el('div', `cas-${id}`), b = el('b'); d.append(text(el('span'), label), b); money.append(d); cells[id] = { d, b }; }
  top.append(back, money);
  const say = el('p', 'cas-say'); say.setAttribute('role', 'status');
  const foot = el('div', 'cas-foot'), views = {}, view = (id) => { const s = el('section', `cas-${id}`); s.hidden = true; foot.append(s); views[id] = s; return s; };
  root.append(top, say, foot);
  const keys = (t) => text(el('p', 'cas-keys'), t);

  // --- The choice of tables
  {
    const v = view('room'), note = el('p', 'cas-note'), places = el('div', 'cas-places');
    note.append(text(el('b'), chooseText()), ' ', text(el('span'), playMoneyText()));
    ['roulette', 'blackjack', 'slots'].forEach((id, i) => { const b = button('', null, () => on.go(id), { go: id, key: i + 1 }); b.append(text(el('b'), tableText(id)), text(el('span'), oddsText(id))); places.append(b); b.addEventListener('focus', () => on.look?.(id)); b.addEventListener('pointerenter', () => on.look?.(id)); });
    v.append(note, places, keys(msg('Arrows to choose, Enter to go there, F to leave', 'Pfeile wählen, Enter geht hin, F geht raus')));
  }
  const chipRow = (list, run) => { const row = el('div', 'cas-row cas-chips'); list.forEach((n, i) => { const b = button('cas-chip', null, () => run(n), { chip: n, key: i + 1 }), face = el('i', null, String(n)); b.style.setProperty('--c', `#${CHIP_COLOURS[n].toString(16).padStart(6, '0')}`); b.append(face); name(b, chipText(n)); b.setAttribute('aria-pressed', 'false'); row.append(b); }); return row; };
  const acts = (...list) => { const row = el('div', 'cas-row cas-acts'); row.append(...list); return row; };
  const undo = () => button('cas-act', undoText(), () => on.undo(), { act: 'undo' }), clear = () => button('cas-act', clearText(), () => on.clear(), { act: 'clear' }), again = () => button('cas-act', repeatText(), () => on.repeat(), { act: 'repeat' });

  // --- Roulette
  const fields = {};
  {
    const v = view('roulette'), felt = el('div', 'cas-felt');
    // (in the order of the numbers, for who goes through them with Tab)
    for (const f of Object.values(FIELDS).sort((a, b) => (a.id[0] === 'n' && b.id[0] === 'n' ? a.id.slice(1) - b.id.slice(1) : 0))) {
      const n = f.id[0] === 'n' ? +f.id.slice(1) : null, L = cellOf(f.id), P = foldedCell(f.id), colour = n !== null ? colourOf(n) : ['red', 'black'].includes(f.id) ? f.id : null;
      const b = button(`cas-field${colour ? ` is-${colour}` : ''}${n === null ? ' is-wide' : ''}`, null, () => on.field(f.id), { field: f.id }), mark = el('em');
      for (const [k, c] of [['l', L], ['p', P]]) for (const [q, val] of [['c', c.c + 1], ['r', c.r + 1], ['w', c.w], ['h', c.h]]) b.style.setProperty(`--${k}${q}`, val);
      b.append(text(el('span'), f.id[0] === 'c' ? msg('2 to 1', '2 zu 1') : f.name()), mark);
      felt.append(b); fields[f.id] = { b, mark };
    }
    v.append(felt, chipRow(CHIPS, (n) => on.chip(n)), acts(undo(), clear(), again(), button('cas-act', spinText(), () => on.main(), { main: '' })), keys(msg('Arrows to choose, Enter lays a chip, 1 to 6 change it, Space spins, F back', 'Pfeile wählen, Enter legt einen Jeton, 1 bis 6 wechseln ihn, Leertaste dreht, F zurück')));
  }

  // --- Blackjack: the stakes, or the decisions
  const jack = {};
  {
    const v = view('blackjack');
    jack.hands = el('ul', 'cas-hands'); jack.bet = el('div'); jack.play = acts();
    jack.bet.append(chipRow(CHIPS, (n) => on.chip(n)), acts(undo(), clear(), again(), button('cas-act', dealText(), () => on.main(), { main: '' })));
    jack.bet.firstChild.classList.add('is-adding');
    for (const [i, what] of ['hit', 'stand', 'double', 'split', 'insure'].entries()) jack.play.append(jack[what] = button('cas-act', actionText(what), () => on.act(what), { act: what, key: i + 1 }));
    v.append(jack.hands, jack.bet, jack.play, keys(msg('Arrows to choose, Enter presses, 1 to 6 at once, Space deals, F back', 'Pfeile wählen, Enter drückt, 1 bis 6 direkt, Leertaste gibt, F zurück')));
  }

  // --- The machine
  const pays = {};
  {
    const v = view('slots'), list = el('ul', 'cas-pays'), icon = (id) => { const c = el('canvas'); c.width = c.height = 64; drawSymbol(c.getContext('2d'), id, 32, 32, 62); return c; };
    list.setAttribute('aria-label', translated(paytableText()));
    for (const id of Object.keys(TRIPLE)) { const li = el('li'); li.append(icon(id), el('span', null, `${TRIPLE[id]}×`)); name(li, msg('Three {s|t}: {n|t}', 'Drei {s|t}: {n|t}', { s: SYMBOLS[id](), n: timesText(TRIPLE[id]) })); list.append(li); pays[id] = li; }
    const pair = el('li'), two = el('div'); two.append(icon('edelweiss'), icon('edelweiss')); pair.append(two, el('span', null, `${PAIR}×`)); name(pair, pairText()); list.append(pair); pays.pair = pair;
    v.append(list, chipRow(SLOT_STAKES, (n) => on.stake(n)), acts(button('cas-act', spinText(), () => on.main(), { main: '' })), keys(msg('1 to 5 for the stake, Space spins, F back', '1 bis 5 für den Einsatz, Leertaste dreht, F zurück')));
  }
  document.body.append(root);
  document.body.classList.add('cas-in');

  // --- The focus by direction
  let current = null, at = null;
  const open = () => [...root.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent !== null && !b.closest('.is-away'));
  function focus(b, quiet = false) { at?.classList.remove('is-at'); at = b || null; if (!b) return; if (!quiet) b.classList.add('is-at'); b.focus({ preventScroll: true, focusVisible: !quiet }); }
  root.addEventListener('pointerdown', () => { at?.classList.remove('is-at'); });
  /** The next button that way (dx, dy: -1, 0, 1): the nearest in the direction, straight ahead before aside */
  function move(dx, dy) {
    const list = open(), from = list.includes(document.activeElement) ? document.activeElement : null;
    if (!from) { focus(list.find((b) => b.closest('.cas-foot')) || list[0]); return; }
    const a = from.getBoundingClientRect(), ax = (a.left + a.right) / 2, ay = (a.top + a.bottom) / 2;
    let best = null, score = Infinity;
    for (const b of list) {
      if (b === from) continue;
      const r = b.getBoundingClientRect(), ahead = dx ? (dx > 0 ? r.left - a.right : a.left - r.right) : dy > 0 ? r.top - a.bottom : a.top - r.bottom;
      if (ahead < -4) continue;
      const aside = dx ? Math.max(0, r.top - ay, ay - r.bottom) : Math.max(0, r.left - ax, ax - r.right), mid = Math.abs(dx ? (r.top + r.bottom) / 2 - ay : (r.left + r.right) / 2 - ax), s = Math.max(0, ahead) + aside * 3 + mid * 0.05;
      if (s < score) { score = s; best = b; }
    }
    if (best) focus(best); else at?.classList.add('is-at');
  }

  let sayUntil = 0;
  return {
    root, foot, views, move, focus,
    get view() { return current; },
    /** Show the foot of a place: 'room' | 'roulette' | 'blackjack' | 'slots' */
    show(id) {
      for (const [k, v] of Object.entries(views)) v.hidden = k !== id;
      current = id;
      text(back, id === 'room' ? leaveText() : backText());
      focus(id === 'room' ? views.room.querySelector('button') : views[id].querySelector(id === 'roulette' ? "[data-field='red']" : id === 'slots' ? '[data-main]:not(:disabled)' : '.cas-chip') || views[id].querySelector('button'), true);
    },
    away(on) { foot.classList.toggle('is-away', on); foot.inert = on; },
    /** Enter / A: the button in focus */
    press() { const b = document.activeElement; if (open().includes(b)) b.click(); },
    /** Space / X: the round's own button, else the one in focus */
    main() { const b = open().find((x) => 'main' in x.dataset); if (b) b.click(); else this.press(); },
    /** A digit */
    key(n) { open().find((x) => x.dataset.key === String(n))?.click(); },
    /** { purse, stake, last, net } in francs */
    money({ purse, stake, last, net }) {
      text(cells.purse.b, francsText(purse)); text(cells.stake.b, stake ? francsText(stake) : '–'); text(cells.last.b, last ? francsText(last) : '–'); text(cells.net.b, signedFrancs(net));
      cells.net.d.classList.toggle('is-up', net > 0);
    },
    say(t, { win = false, seconds = 2.6 } = {}) { text(say, t); say.classList.toggle('is-win', win); say.classList.add('is-on'); sayUntil = performance.now() + seconds * 1000; },
    quiet() { sayUntil = 0; say.classList.remove('is-on'); },
    chip(n, view2 = current) { for (const b of views[view2].querySelectorAll('.cas-chip')) b.setAttribute('aria-pressed', String(+b.dataset.chip === n)); },
    /** The chips that can (not) be laid, the buttons beside them */
    can({ chips, undo: u, clear: c, repeat, main }) {
      const v = views[current]; if (!v) return;
      for (const b of v.querySelectorAll('.cas-chip')) b.disabled = !chips(+b.dataset.chip);
      for (const [k, ok] of [['undo', u], ['clear', c], ['repeat', repeat]]) { const b = v.querySelector(`[data-act='${k}']`); if (b) b.disabled = !ok; }
      const m = v.querySelector('[data-main]'); if (m) m.disabled = !main;
    },
    bets(bets, hit = null) {
      for (const [id, f] of Object.entries(fields)) { const n = bets[id] || 0, t = n ? francsNumber(n) : ''; if (f.mark.textContent !== t) f.mark.textContent = t; name(f.b, fieldText(id, n)); f.b.classList.toggle('is-hit', hit !== null && FIELDS[id].covers(hit)); }
    },
    /** hands: [{ who: 'dealer' | 'you', cards (text), total, note, turn }]; `can(what)` in the middle of a round, null between them */
    cards(hands, can, insurance = 0) {
      jack.hands.replaceChildren(...hands.map((h) => { const li = el('li', h.turn ? 'is-turn' : ''); li.append(text(el('span'), h.who === 'dealer' ? dealerText() : youText()), el('b', null, h.total), el('small', null, h.cards)); if (h.note) li.append(text(el('span'), h.note)); return li; }));
      jack.hands.hidden = !hands.length;
      jack.bet.hidden = !!can; jack.play.hidden = !can;
      if (!can) return;
      for (const what of ['hit', 'stand', 'double', 'split', 'insure']) jack[what].disabled = !can(what);
      jack.insure.hidden = !can('insure'); text(jack.insure, actionText('insure', insurance));
      if (!jack.play.contains(document.activeElement) || document.activeElement.disabled) focus(jack.hit.disabled ? jack.stand : jack.hit, !root.querySelector('.is-at'));
    },
    pays(id) { for (const [k, li] of Object.entries(pays)) li.classList.toggle('is-hit', k === id); },
    /** How much of the picture is free: [top, bottom] in px */
    free() { const a = top.getBoundingClientRect().bottom, away = foot.classList.contains('is-away'), b = away ? innerHeight : foot.offsetTop; return [a, Math.max(a + 60, b)]; },
    step() { if (sayUntil && performance.now() > sayUntil) { sayUntil = 0; say.classList.remove('is-on'); } },
    dispose() { root.remove(); document.body.classList.remove('cas-in'); }
  };
}
