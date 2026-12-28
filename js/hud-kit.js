import { hushed, spoken } from './character/life.js';
import { el } from './dom.js';
import { t } from './i18n.js';

// js/hud-kit.js
// The parts every mission's display is made of (their look: css/hud.css, the rules: docs/hud-styleguide.md, to be seen in
// tools/hud-lab). No three.js in here, so that the lab and the tests can build them. What a part shows is handed to it in
// numbers and words; where things of the world lie on the screen is the mission's to work out (tag().at(x, y)).
//
// The parts sit in two places of the screen and stack there by themselves, so no mission keeps a distance of its own:
//   top   under the brand (on a phone: under the notch): the mission's strip, its panel, a word on what just happened
//   dock  at the foot, over the key bar or the thumbs' buttons: what the hands do right now, choices, what somebody says
// Everything made with a `run` goes with it (run.cleanups).

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const px = (v) => `${(100 * clamp(v, 0, 1)).toFixed(1)}%`;
/** Written only when it changes (every one of these is called each frame) */
export const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };
const setHidden = (node, hidden) => { if (node.hidden !== hidden) node.hidden = hidden; };
const setData = (node, key, value) => { if (node.dataset[key] !== value) node.dataset[key] = value; };

// --- The places ------------------------------------------------------------------------------------------------------------
/** 'top' or 'dock': the place's element, made when it is first asked for */
export function hudSlot(name) {
  const id = `hud-${name}`;
  let slot = document.getElementById(id);
  if (!slot) {
    slot = el('div', `hud hud-slot hud-slot-${name}`);
    slot.id = id;
    document.body.append(slot);
  }
  return slot;
}
const TOP_ORDER = ['strip', 'job', 'panel', 'extra', 'say']; // (from the top down)
const DOCK_ORDER = ['speech', 'info', 'choice', 'act']; // (what the hands do lies nearest to them)
/** Puts `node` into a place, among the others by its kind (TOP_ORDER, DOCK_ORDER) */
export function place(slot, node, kind) {
  const order = slot === 'top' ? TOP_ORDER : DOCK_ORDER, home = hudSlot(slot), rank = order.indexOf(kind);
  node.dataset.hud = kind;
  const after = [...home.children].find((c) => order.indexOf(c.dataset.hud) > rank);
  home.insertBefore(node, after || null);
  return node;
}
/** A panel in a place, gone with the run */
export function hudPanel(run, slot, kind, className = '') {
  const root = place(slot, el('div', `panel hud-panel ${className}`.trim()), kind);
  run?.cleanups?.push(() => root.remove());
  return root;
}

// --- Tones -------------------------------------------------------------------------------------------------------------------
/** The tone of a colour written as a number: the missions of before name their bars' colours one by one */
export function toneOf(colour) {
  const m = /^#?([0-9a-f]{6})$/i.exec(colour || '');
  if (!m) return ({ good: 'ok', 'is-good': 'ok', gold: 'gold', 'is-gold': 'gold', bad: 'bad', 'is-bad': 'bad', ok: 'ok', warn: 'warn', info: 'info' })[colour] || '';
  const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  if (d / (max || 1) < 0.24) return '';
  const h = (60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4));
  return h < 22 || h > 320 ? 'bad' : h < 70 ? 'gold' : h < 165 ? 'ok' : 'info';
}

// --- A word on what just happened ---------------------------------------------------------------------------------------------
let says = null;
/** One line for the whole page: the newest word takes the last one's place. `tone`: 'ok' | 'gold' | 'bad' | '' */
export function hudSay(text, tone = '', seconds = 1.6, { big = false } = {}) {
  if (!says?.node.isConnected) says = { node: place('top', el('div', 'hud-say'), 'say'), timer: 0 };
  const { node } = says;
  node.setAttribute('role', 'status');
  setText(node, t(text));
  node.className = `hud-say is-on${big ? ' is-big' : ''}`;
  setData(node, 'tone', tone);
  clearTimeout(says.timer);
  says.timer = setTimeout(() => node.classList.remove('is-on'), seconds * 1000);
  return node;
}
export function hudHush() { if (says) { clearTimeout(says.timer); says.node.classList.remove('is-on'); } }

// --- The mission's panel ----------------------------------------------------------------------------------------------------------
/**
 * One panel a mission, three lines at most:
 *   points   the score, counted up; `mult` the multiplier beside it, `left` how long it still holds (0..1)
 *   rows     [{ id, label, tone, band: [from, to] (the good range, 0..1), over: from (too much from there on), needle: true
 *            (a hand instead of a fill) }]
 *   road     how many lines of a roadbook (what comes next)
 *   stats    [{ id, label, unit }]: values in a line (the speed, the gap, the time)
 * update(dt, { points, mult, left, rows: { id: { f, text, tone, low, label, hidden, band } }, road: [{ sign, tone, text, far }],
 * stats: { id: text | { text, tone } } }): each frame, what is left out stays as it is.
 */
export function missionPanel(run, { points = true, mult = true, left = false, rows = [], road = 0, stats = [], unit = 'pts', hidden = false } = {}) {
  const root = hudPanel(run, 'top', 'panel', 'hud-mission');
  const score = el('div', 'hud-score'), number = el('span', 'hud-points', '0'), times = el('span', 'hud-mult', '×1'), time = el('div', 'hud-left'), timeFill = el('span');
  time.append(timeFill);
  if (points) { score.append(number, el('span', 'hud-unit', t(unit))); if (mult) score.append(times); if (left) score.append(time); root.append(score); }
  let statNodes = null;
  if (stats.length) {
    const line = el('div', 'hud-stats');
    statNodes = {};
    for (const s of stats) { const box = el('div', 'hud-stat'), v = el('strong', null, '–'), n = el('span', null, t(s.label)); box.append(v, n); if (s.unit) box.dataset.unit = s.unit; line.append(box); statNodes[s.id] = { box, v, unit: s.unit ? ` ${s.unit}` : '' }; }
    root.append(line);
  }
  const list = el('div', 'hud-rows'), R = {};
  for (const o of rows) { const r = meter(o); R[o.id] = r; list.append(r.root); }
  if (rows.length) root.append(list);
  const lines = Array.from({ length: road }, () => { const r = el('div', 'hud-next'), sign = el('em'), text = el('span'), far = el('small'); r.append(sign, text, far); r.hidden = true; return { r, sign, text, far }; });
  if (road) { const box = el('div', 'hud-road'); box.append(...lines.map((l) => l.r)); root.append(box); }
  root.hidden = hidden;
  let shown = 0, was = 1;
  return {
    root, rows: R,
    flash: (text, tone = '', seconds = 1.7) => hudSay(text, toneOf(tone) || tone, seconds),
    clear() { hudHush(); shown = 0; },
    update(dt, v) {
      if (v.points !== undefined && points) {
        const to = Math.round(v.points);
        shown = Math.abs(to - shown) < 1 ? to : shown + (to - shown) * Math.min(1, dt * 9);
        setText(number, String(Math.round(shown)));
      }
      if (v.mult !== undefined && mult && v.mult !== was) {
        setText(times, `×${v.mult}`);
        times.classList.toggle('is-high', v.mult > 1);
        times.classList.remove('is-up');
        if (v.mult > was) { void times.offsetWidth; times.classList.add('is-up'); }
        was = v.mult;
      }
      if (v.left !== undefined && left) timeFill.style.transform = `scaleX(${clamp(v.left, 0, 1).toFixed(3)})`;
      if (v.rows) for (const id in v.rows) R[id]?.set(v.rows[id]);
      if (v.stats && statNodes) for (const id in v.stats) { const s = statNodes[id], o = v.stats[id], text = o?.text ?? o; if (!s) continue; setHidden(s.box, text == null); setText(s.v, `${text}${s.unit}`); setData(s.box, 'tone', o?.tone || ''); }
      if (v.road !== undefined) lines.forEach((l, i) => { const a = v.road?.[i]; setHidden(l.r, !a); if (!a) return; setText(l.sign, a.sign); setData(l.r, 'tone', a.tone || ''); setText(l.text, t(a.text)); setText(l.far, a.far ?? ''); });
    }
  };
}

/** A bar with its name and its value: { root, set({ f, text, tone, low, label, hidden, band, over }) } */
export function meter({ label = '', tone = '', colour = null, band = null, over = null, needle = false } = {}) {
  const root = el('div', 'hud-row'), name = el('b', null, t(label)), bar = el('div', `hud-bar${needle ? ' has-needle' : ''}`), good = el('i', 'hud-band'), much = el('i', 'hud-over'), fill = el('span'), value = el('small');
  bar.append(good, much, fill);
  root.append(name, bar, value);
  const base = tone || toneOf(colour);
  setData(root, 'tone', base);
  const memo = { f: NaN, band: '', over: NaN, label };
  const range = (b, o) => {
    const key = b ? `${b[0]},${b[1]}` : '';
    if (key !== memo.band) { memo.band = key; good.hidden = !b; if (b) { good.style.left = px(b[0]); good.style.width = px(b[1] - b[0]); } }
    if (o !== memo.over) { memo.over = o; much.hidden = o == null; if (o != null) much.style.left = px(o); }
  };
  good.hidden = much.hidden = true;
  memo.over = null;
  range(band, over);
  return {
    root,
    set(v) {
      setHidden(root, !!v.hidden);
      if (v.hidden) return;
      if (v.band !== undefined || v.over !== undefined) range(v.band !== undefined ? v.band : band, v.over !== undefined ? v.over : over);
      if (v.f !== undefined) { const f = Math.round(clamp(v.f, 0, 1) * 500) / 500; if (f !== memo.f) { memo.f = f; if (needle) fill.style.left = px(f); else fill.style.transform = `scaleX(${f})`; } }
      if (v.low !== undefined) bar.classList.toggle('is-low', !!v.low);
      if (v.tone !== undefined || v.colour) setData(root, 'tone', v.tone ?? toneOf(v.colour));
      if (v.text !== undefined) setText(value, v.text ?? '');
      if (v.label && v.label !== memo.label) { memo.label = v.label; setText(name, t(v.label)); }
    }
  };
}

// --- The dock: what the hands do -----------------------------------------------------------------------------------------------------
/**
 * The moment to press or to let go: a track with its good range (and one that will do) and a hand that wanders, or three
 * beats. show({ label, band: [a, b], ok: [a, b], at, done, tone }), beats(label, n, of), hide(). Bands and `at` are 0..1
 */
export function timingBar(run, { side = false } = {}) {
  const root = hudPanel(run, 'dock', 'act', `hud-timing${side ? ' is-side' : ''}`), label = el('div', 'hud-timing-label'), track = el('div', 'hud-track'), will = el('i', 'hud-will'), good = el('i', 'hud-band'), hand = el('b'), beats = el('div', 'hud-beats'), done = el('div', 'hud-done'), fill = el('span');
  track.append(will, good, hand);
  done.append(fill);
  root.append(label, track, beats, done);
  root.hidden = true;
  const dots = [];
  return {
    root,
    show(o) {
      setHidden(root, false); setText(label, t(o.label ?? ''));
      setHidden(track, false); setHidden(beats, true);
      good.style.left = px(o.band[0]); good.style.width = px(o.band[1] - o.band[0]);
      setHidden(will, !o.ok); if (o.ok) { will.style.left = px(o.ok[0]); will.style.width = px(o.ok[1] - o.ok[0]); }
      hand.style.left = px(o.at);
      setData(root, 'tone', o.tone ?? (o.at >= o.band[0] && o.at <= o.band[1] ? 'ok' : ''));
      setHidden(done, o.done == null); if (o.done != null) fill.style.transform = `scaleX(${clamp(o.done, 0, 1).toFixed(3)})`;
    },
    beats(text, n, of = 3) {
      setHidden(root, false); setText(label, t(text));
      setHidden(track, true); setHidden(beats, false); setHidden(done, true);
      while (dots.length < of) { const d = el('span', null, String(dots.length + 1)); dots.push(d); beats.append(d); }
      dots.forEach((d, i) => { setHidden(d, i >= of); d.classList.toggle('is-on', n > i); });
    },
    hide() { setHidden(root, true); }
  };
}

/**
 * A question with its answers as buttons (44 px and more on a touch screen):
 * show({ title, items: [{ id, label, sub, picture: Node, key: '1', state: 'on' | 'right' | 'wrong', disabled }] }), hide(). `onPick(id, item)`
 */
export function choiceCards(run, { onPick, columns = 0, kind = 'choice' } = {}) {
  const root = hudPanel(run, 'dock', kind, 'hud-choice'), title = el('div', 'hud-choice-title'), row = el('div', 'hud-choice-row');
  root.append(title, row);
  root.hidden = true;
  if (columns) row.style.setProperty('--columns', columns);
  let key = '', nodes = [];
  return {
    root,
    show({ title: head = '', items }) {
      setHidden(root, false);
      setText(title, t(head)); setHidden(title, !head);
      const now = items.map((i) => `${i.id}|${i.label}|${i.sub ?? ''}`).join('§') + document.documentElement.lang;
      if (now !== key) {
        key = now;
        nodes = items.map((item) => {
          const b = el('button', 'hud-pick'), words = el('span', 'hud-pick-words');
          b.type = 'button';
          if (item.picture) b.append(item.picture);
          if (item.key) b.append(el('kbd', null, item.key));
          words.append(el('strong', null, t(item.label)));
          if (item.sub) words.append(el('small', null, t(item.sub)));
          b.append(words);
          // (on the press, not the release: some of these are answers against the clock)
          b.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); e.stopPropagation(); if (!b.disabled) onPick?.(item.id, item); });
          b.addEventListener('click', (e) => { if (e.detail === 0 && !b.disabled) onPick?.(item.id, item); b.blur(); });
          return b;
        });
        row.replaceChildren(...nodes);
      }
      items.forEach((item, i) => { setData(nodes[i], 'state', item.state || ''); if (nodes[i].disabled !== !!item.disabled) nodes[i].disabled = !!item.disabled; });
    },
    hide() { setHidden(root, true); }
  };
}

/** What somebody says: their name and a line. say(text, { who, seconds }), hush() */
export function speech(run, who = '', { tone = 'gold' } = {}) {
  const root = hudPanel(run, 'dock', 'speech', 'hud-speech'), name = el('strong', null, who), line = el('span');
  root.append(name, line);
  root.hidden = true;
  setData(root, 'tone', tone);
  let timer = 0;
  run?.cleanups?.push(() => clearTimeout(timer));
  return {
    root,
    say(text, { who: by = who, seconds = clamp(1.6 + String(text).length * 0.055, 2.4, 8) } = {}) {
      setText(name, by); setHidden(name, !by); setText(line, t(text)); setHidden(root, false);
      spoken(line.textContent, name.textContent, seconds); // (in somebody's face, js/character/life.js)
      clearTimeout(timer);
      if (seconds) timer = setTimeout(() => { root.hidden = true; }, seconds * 1000);
    },
    hush() { clearTimeout(timer); setHidden(root, true); hushed(); }
  };
}

/** A line of values at the foot: the speed, the limit, the tilt. As missionPanel's stats and rows, in the dock */
export function dockPanel(run, { stats = [], rows = [], label = false, hidden = false } = {}) {
  const root = hudPanel(run, 'dock', 'info', 'hud-info'), head = el('div', 'hud-info-label'), line = el('div', 'hud-stats'), list = el('div', 'hud-rows'), S = {}, R = {};
  if (label) root.append(head);
  for (const s of stats) { const box = el('div', 'hud-stat'), v = el('strong', null, '–'), n = el('span', null, t(s.label)); box.append(v, n); line.append(box); S[s.id] = { box, v, unit: s.unit ? ` ${s.unit}` : '' }; }
  for (const o of rows) { const r = meter(o); R[o.id] = r; list.append(r.root); }
  if (stats.length) root.append(line);
  if (rows.length) root.append(list);
  root.hidden = hidden;
  return {
    root, rows: R,
    show(on) { setHidden(root, !on); },
    update(v) {
      if (v.label !== undefined) setText(head, t(v.label || ''));
      if (v.stats) for (const id in v.stats) { const s = S[id], o = v.stats[id], text = o?.text ?? o; setHidden(s.box, text == null); setText(s.v, `${text}${s.unit}`); setData(s.box, 'tone', o?.tone || ''); }
      if (v.rows) for (const id in v.rows) R[id]?.set(v.rows[id]);
    }
  };
}

// --- A sign over a point of the picture ------------------------------------------------------------------------------------------------
/** A tag at (x, y) of the window: { node, at(x, y), set({ big, text, key, tone, share, pulse }), hide() }; `tap`: what a tap on it does */
export function hudTag(run, { tap = null, className = '' } = {}) {
  const node = el('div', `hud-tag${tap ? ' is-tap' : ''} ${className}`.trim()), key = el('kbd'), big = el('b'), text = el('span'), bar = el('i'), fill = el('u');
  bar.append(fill);
  node.append(key, big, text, bar);
  node.hidden = true;
  if (tap) node.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); tap(); });
  document.body.append(node);
  run?.cleanups?.push(() => node.remove());
  return {
    node,
    at(x, y) { setHidden(node, false); node.style.left = `${x.toFixed(1)}px`; node.style.top = `${y.toFixed(1)}px`; },
    /** At the picture's edge, 'left' or 'right', inside the notch: something to turn to */
    edge(side, y) { setHidden(node, false); node.style.left = side === 'left' ? 'calc(34px + env(safe-area-inset-left))' : 'calc(100% - 34px - env(safe-area-inset-right))'; node.style.top = `${y.toFixed(1)}px`; },
    set(o) {
      setText(text, o.text ? t(o.text) : ''); setHidden(text, !o.text);
      setText(big, String(o.big ?? '')); setHidden(big, o.big == null || o.big === '');
      setText(key, o.key ?? ''); setHidden(key, !o.key);
      setData(node, 'tone', o.tone ?? '');
      node.classList.toggle('is-pulse', !!o.pulse);
      setHidden(bar, o.share == null);
      if (o.share != null) fill.style.transform = `scaleX(${clamp(o.share, 0, 1).toFixed(2)})`;
    },
    hide() { setHidden(node, true); }
  };
}
