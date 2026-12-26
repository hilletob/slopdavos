import { msg } from './messages.js';

// js/lvs-check.js
// The group check of the avalanche transceivers before a tour, as two do it (after the leaflet "Achtung Lawinen!" and the check the
// SLF and the mountain guides teach): switched on, the self-test and the battery read, the phone away from the device; then the
// one searches while the other sends, and the other way round, each time walking up from some way off until the reading is under
// a metre; at last both back on sending, the device under the jacket. No three.js, no DOM: tests/lvs-check.test.mjs;
// js/missions-splitboard.js shows it.
//
// What there is to it: the signal is only worth confirming where the display shows it, and under a metre. Now and then the partner's
// device is not right (still on searching, or its battery flat): then he stands before you and the display stays empty.

export const LVS = {
  on: 1.1, stow: 0.6, // s it takes once pressed: the self-test; away under the jacket
  from: 14, quickFrom: 6, near: 0.7, ok: 1, // m: where he starts, where he stops, under what the reading counts
  pace: 2.6, back: 4.5, // m/s
  faults: 0.45, // how often something is wrong with his
  low: 20 // %: a battery that has to be changed
};
const FULL = ['on', 'phone', 'send', 'switch', 'receive', 'stow'], QUICK = ['on', 'receive', 'stow'];

/** `quick`: the short form, for whoever has done the tour before */
export function createCheck({ quick = false, rand = Math.random } = {}) {
  const wrong = rand() < LVS.faults ? (rand() < 0.5 ? 'mode' : 'battery') : null;
  return {
    steps: quick ? QUICK : FULL, step: 0, t: 0, done: false, quick, held: false, going: false, mode: 'off', battery: 72 + Math.floor(rand() * 27),
    mate: { d: quick ? LVS.quickFrom : LVS.from, fault: wrong, battery: wrong === 'battery' ? 6 + Math.floor(rand() * 9) : 55 + Math.floor(rand() * 40) }, mistakes: 0, empty: 0, events: []
  };
}
export const stepOf = (c) => (c.done ? null : c.steps[c.step]);
/** What the device in the hand reads (m), or null: nothing to hear */
export const reading = (c) => (c.mode === 'search' && !c.mate.fault ? c.mate.d : null);
/** How far through it all, 0-1 */
export const checkShare = (c) => (c.done ? 1 : (c.step + (c.going ? Math.min(1, c.t / LVS[stepOf(c)]) : 0)) / c.steps.length);

const say = (c, kind, more) => c.events.push({ kind, ...more });
function next(c) {
  c.step++; c.t = 0; c.going = false;
  if (c.step >= c.steps.length) { c.done = true; say(c, 'done'); return; }
  const id = stepOf(c);
  if (id === 'send') c.mate.d = LVS.from;
  if (id === 'receive') { c.mode = 'search'; c.away = !c.quick; c.far = c.quick ? LVS.quickFrom : LVS.from; if (c.quick) c.mate.d = c.far; }
}
/** One step. `hold`: Space (a short press does), `ask`: E pressed just now (have a look at his device) */
export function stepCheck(c, { hold = false, ask = false } = {}, dt) {
  if (c.done) return c;
  const tap = hold && !c.held, M = c.mate, id = stepOf(c);
  c.held = hold;
  const comes = () => { M.d = Math.max(LVS.near, M.d - LVS.pace * dt); };
  if (id === 'on' || id === 'stow') {
    if (tap) c.going = true; // (from here it runs by itself)
    if (c.going) c.t += dt;
    if (id === 'stow') { c.mode = 'send'; M.d = Math.min(3.5, M.d + LVS.back * dt); }
    if (c.t >= LVS[id]) { if (id === 'on') { c.mode = 'send'; say(c, 'on', { battery: c.battery }); } next(c); }
  } else if (id === 'phone') {
    if (tap) { say(c, 'phone'); next(c); }
  } else if (id === 'send') {
    comes(); c.t += dt;
    if (M.d <= LVS.near) { say(c, 'sending'); next(c); }
  } else if (id === 'switch') {
    M.d = Math.min(LVS.from, M.d + LVS.back * dt); // (he goes back to where he came from)
    if (tap) { c.mode = 'search'; say(c, 'search'); next(c); }
  } else if (id === 'receive') {
    if (c.away) { M.d = Math.min(c.far, M.d + LVS.back * dt); if (M.d >= c.far) c.away = false; } else comes(); // (off he goes, and back)
    c.empty = M.fault && M.d <= LVS.near ? c.empty + dt : 0;
    if (ask) {
      if (M.fault) {
        say(c, 'found', { fault: M.fault, battery: M.battery });
        if (M.fault === 'battery') M.battery = 98;
        M.fault = null; c.away = true; c.far = LVS.quickFrom; // (and once more from a few metres off)
      } else say(c, 'fine');
    } else if (tap) {
      const d = reading(c);
      if (d === null) { c.mistakes++; say(c, 'nothing'); } else if (d > LVS.ok) say(c, 'early', { d }); else { say(c, 'heard'); next(c); }
    }
  }
  return c;
}

// --- Words ---------------------------------------------------------------------------------------------------------------
const n1 = (d) => d.toFixed(1);
/** What to do now: { text, hint, button (the big touch button's word, null: only watch) } */
export function checkWords(c, who) {
  switch (stepOf(c)) {
    case 'on': return { text: c.going ? msg('Self-test running …', 'Selbsttest läuft …') : msg('Switch on your transceiver', 'Schalte dein LVS ein'), hint: c.going ? null : msg('Space: self-test and battery', 'Leertaste: Selbsttest und Akku'), button: msg('Switch on', 'Einschalten') };
    case 'phone': return { text: msg('Phone away from the device: 20 cm at least', 'Handy weg vom Gerät: mindestens 20 cm'), hint: msg('Space: into the trouser pocket', 'Leertaste: in die Hosentasche'), button: msg('Phone away', 'Handy weg') };
    case 'send': return { text: msg('You send, {who} searches and comes towards you', 'Du sendest, {who} sucht und kommt auf dich zu', { who }), hint: null, button: null };
    case 'switch': return { text: msg('Now the other way round: switch to search', 'Jetzt umgekehrt: Schalte auf Suchen'), hint: msg('Space: search', 'Leertaste: Suchen'), button: msg('Search', 'Suchen') };
    case 'receive': return {
      text: c.empty > 1.2 ? msg('{who} stands before you, and you hear nothing', '{who} steht vor dir, und du hörst nichts', { who }) : msg('{who} sends and comes: confirm under 1 m', '{who} sendet und kommt: Bestätige unter 1 m', { who }),
      hint: c.empty > 1.2 ? msg('E: have a look at his device', 'E: Schau dir das Gerät an') : msg('Space: heard · E: look at the other device', 'Leertaste: gehört · E: anderes Gerät ansehen'), button: msg('Heard', 'Gehört')
    };
    case 'stow': return { text: msg('Back to sending, and under the jacket', 'Zurück auf Senden und unter die Jacke'), hint: msg('Space: done', 'Leertaste: fertig'), button: msg('Stow', 'Verstauen') };
    default: return { text: msg('Both are sending', 'Beide senden'), hint: null, button: null };
  }
}
/** What came of it: { text, good } or null */
export function checkSaid(e, who) {
  switch (e.kind) {
    case 'on': return { text: msg('Self-test OK · battery {b} %', 'Selbsttest OK · Akku {b} %', { b: e.battery }), good: true };
    case 'sending': return { text: msg('{who} hears you: sending ✓', '{who} hört dich: Senden ✓', { who }), good: true };
    case 'heard': return { text: msg('You hear {who}: receiving ✓', 'Du hörst {who}: Empfangen ✓', { who }), good: true };
    case 'early': return { text: msg('Still {d} m: wait until it is under 1 m', 'Noch {d} m: Warte, bis es unter 1 m ist', { d: n1(e.d) }), good: false };
    case 'nothing': return { text: msg('No signal: nothing to confirm', 'Kein Signal: Da gibt es nichts zu bestätigen'), good: false };
    case 'fine': return { text: msg('{who}: sending, battery fine', '{who}: sendet, Akku gut', { who }), good: false };
    case 'found': return e.fault === 'battery' ? { text: msg('Battery at {b} %: {who} puts in new ones', 'Akku bei {b} %: {who} setzt neue Batterien ein', { b: e.battery, who }), good: true }
      : { text: msg('It was still on search: {who} switches to send', 'Es stand noch auf Suchen: {who} schaltet auf Senden', { who }), good: true };
    default: return null;
  }
}
