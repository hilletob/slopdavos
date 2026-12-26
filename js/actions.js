// js/actions.js
// One register for everything the player does besides moving and steering: the van's horn and indicators, the high
// beam, the groomer's beacon and tiller, getting in and out (js/gta.js), the wing (js/paraglide-free.js) and whatever
// a mission adds (a crane's hook, a blower's chute, the escort's blue light). An action is described once, with its
// key, how it is used (a tap, a hold, a switch), its icon and its gamepad slot; the keyboard (bindKeyboard below), the
// key hints at the bottom (js/hud-keybar.js), the touch buttons (js/touch-controls.js) and the gamepad
// (js/gamepad-controls.js) all read the same list.
//
// The actions come in layers (the vehicle's, the GTA mode's, a mission's): the layers above are listed after the ones
// below, and a layer that `replace`s hides those under it (a crane's cab, a mission whose own controls are in charge).
// Each layer is removed with the function `layer()` returns. Movement hints that are no action at all (W/S Walk) are
// entries of kind 'hint': they appear in the key bar and nowhere else.
//
// An action:
//   { id, label (text or () => text), kind: 'tap' | 'hold' | 'toggle' | 'hint',
//     keys: ['KeyL'] (the KeyboardEvent codes; keyboard: false lists them in the bar only: a mission's own capture
//     listener handles them), kbd: ['L'] (what the bar shows; derived from keys when left out),
//     icon: 'i-beam' (a symbol of index.html's sprite) or glyph: '↗' (a character), image: url or () => url (a picture
//     as the touch button's face instead, without its label, while there is one: the radio's station logo), touchLabel or () => touchLabel (a shorter face for
//     the touch button), pad: 'a' | 'b' | 'x' | 'l3' |
//     'left' | 'right' (the gamepad's button), primary: true (the big touch row; the small row otherwise),
//     fold: true (a small touch button folded away behind the "more" button: the game's own horn, indicators, lights
//     and radio; a mission's small buttons are not folded),
//     role: 'act' | 'second' | 'fast' | 'look' | 'low' | 'horn' | 'blue' (ROLES below: the key, the gamepad's button and the
//     size the same thing has everywhere; what the action says itself goes first),
//     touch: false (no touch button; or a function saying when), hint: false (not in the bar),
//     when: () => bool (available now), state: () => bool (a toggle's on/off), run(arg) (a tap: the key code or
//     nothing; a hold: true on press, false on release; a toggle: nothing; returns false to say it did nothing, so a
//     key goes on to the next action) }

const KEY_NAMES = { Space: 'Space', Enter: 'Enter', Escape: 'Esc', ShiftLeft: 'Shift', ShiftRight: 'Shift', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Tab: 'Tab' };
/** What the bar shows for a KeyboardEvent code: 'KeyL' → 'L', 'Digit1' → '1', 'Space' → 'Space' */
export function keyName(code) {
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  const m = /^(?:Key|Digit|Numpad)(\w)$/.exec(code);
  return m ? m[1] : code;
}

/** The standard gamepad's button indices of the slots an action may name */
export const PAD_SLOTS = { a: 0, b: 1, x: 2, y: 3, l3: 10, up: 12, down: 13, left: 14, right: 15 };

/** The same thing has the same key, gamepad button and place in every mission (docs/hud-styleguide.md) */
export const ROLES = {
  act: { keys: ['Space'], pad: 'a', primary: true }, // what one does here: grip, throw, pour, press
  second: { keys: ['KeyE'], pad: 'b', primary: true }, // the other thing one does here
  fast: { keys: ['ShiftLeft', 'ShiftRight'], kbd: ['Shift'], pad: 'x', primary: true }, // quicker, all out
  look: { keys: ['KeyC'], pad: 'y' }, // look closely, the overview, the camera in the hand
  low: { keys: ['KeyQ'], pad: 'down' }, // duck, quietly
  horn: { keys: ['KeyB'], pad: 'l3', icon: 'i-horn' },
  blue: { keys: ['KeyK'], pad: 'right', icon: 'i-beacon' }
};

const call = (v) => (typeof v === 'function' ? v() : v);
const typing = (e) => { const t = e.target; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable); };

export class ActionRegistry {
  constructor() {
    this._layers = [];
    this._listeners = new Set();
    this._labels = new Map(); // id → label override (null: hidden): relabel(), the missions' "Swing", "Lift"
    this._held = new Set();
  }

  /** Adds a layer of actions (bottom to top: by `rank`, then in the order added; the missions' layers rank above the
   *  game's whenever they come); returns what removes it again */
  layer(name, actions, { replace = false, rank = 0 } = {}) {
    const layer = { name, actions: actions.map((a) => ({ kind: 'tap', ...ROLES[a.role], ...a })), replace, rank };
    let i = this._layers.length;
    while (i > 0 && this._layers[i - 1].rank > rank) i--;
    this._layers.splice(i, 0, layer);
    this.notify();
    return () => {
      const i = this._layers.indexOf(layer);
      if (i < 0) return;
      for (const a of layer.actions) if (this._held.has(a)) this.hold(a, false);
      this._layers.splice(i, 1);
      this.notify();
    };
  }

  /** The actions available now, the lowest layer first; a replacing layer hides those under it */
  list() {
    let start = 0;
    for (let i = this._layers.length - 1; i >= 0; i--) if (call(this._layers[i].replace)) { start = i; break; }
    const out = [];
    for (let i = start; i < this._layers.length; i++) for (const a of this._layers[i].actions) if (!a.when || a.when()) out.push(a);
    return out;
  }

  /** The topmost available action with this id, or null */
  find(id) {
    const list = this.list();
    for (let i = list.length - 1; i >= 0; i--) if (list[i].id === id) return list[i];
    return null;
  }

  /** The action's label now (a mission may have relabelled it) */
  label(action) {
    const o = this._labels.get(action.id);
    return o !== undefined && o !== null ? o : call(action.label) || '';
  }
  /** Another label for the action `id` (the missions: the jump button as "Swing"); null hides it, undefined restores it */
  relabel(id, label) {
    if (label === undefined) this._labels.delete(id); else this._labels.set(id, label);
    this.notify();
  }
  /** Whether relabel() hid the action `id` */
  hidden(id) { return this._labels.get(id) === null; }
  /** relabel()'s label for `id`: a string, null (hidden) or undefined (none) */
  override(id) { return this._labels.get(id); }

  /** Whether another action or hint than `id` available now goes by this key or gamepad button (the handbrake gives way to a
   *  mission's Space) */
  taken(id, code, pad = null) {
    const name = keyName(code);
    return this._layers.some((l) => l.actions.some((a) => a.id !== id && (a.keys?.includes(code) || (pad && a.pad === pad) || (a.kbd && call(a.kbd)?.includes(name))) && (!a.when || a.when())));
  }

  /** What the key bar shows: [{ kbd: ['L'], label, on, action }] in the list's order */
  hints() {
    const out = [];
    for (const a of this.list()) {
      if (a.hint === false || this.hidden(a.id)) continue;
      const kbd = a.kbd ? call(a.kbd) : (a.keys || []).map(keyName);
      if (!kbd.length) continue;
      out.push({ kbd, label: this.label(a), on: a.kind === 'toggle' ? !!a.state?.() : false, action: a });
    }
    return out;
  }

  /** Looks again whether what is on offer has changed without anybody saying so (a `when` that goes by where the player stands): then
   *  the buttons follow, as the keyboard does anyway. js/main.js calls it a few times a second */
  poll() {
    let now = '';
    for (const a of this.list()) if (a.kind !== 'hint') now += `${a.id} `;
    if (now === this._polled) return false;
    const first = this._polled === undefined;
    this._polled = now;
    if (!first) this.notify();
    return !first;
  }

  subscribe(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn); }
  notify() { for (const fn of [...this._listeners]) fn(this); }

  /** A tap or a toggle, from a button or a gamepad; `arg`: what run() gets (a key code from the keyboard) */
  press(action, arg = undefined) {
    const a = typeof action === 'string' ? this.find(action) : action;
    if (!a || a.kind === 'hint' || a.kind === 'hold') return false;
    const r = a.run?.(arg);
    this.notify();
    return r !== false;
  }

  /** A hold pressed (on) or let go; nothing happens twice */
  hold(action, on) {
    const a = typeof action === 'string' ? this.find(action) : action;
    if (!a || a.kind !== 'hold') return false;
    if (on === this._held.has(a)) return true;
    if (on) this._held.add(a); else this._held.delete(a);
    a.run?.(on);
    this.notify();
    return true;
  }
  held(action) { return this._held.has(action); }
  /** Every hold let go (the window lost its focus) */
  releaseAll() { for (const a of [...this._held]) this.hold(a, false); }

  /** A keyboard event: the action bound to its code runs; true when one took it */
  key(e, isDown) {
    if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return false;
    const list = this.list();
    for (let i = list.length - 1; i >= 0; i--) {
      const a = list[i];
      if (a.kind === 'hint' || a.keyboard === false || !a.keys?.includes(e.code) || this.hidden(a.id)) continue;
      if (a.kind === 'hold') {
        if (isDown && e.repeat) return true;
        this.hold(a, isDown);
        return true;
      }
      if (!isDown || e.repeat) return true;
      if (this.press(a, e.code)) return true;
    }
    return false;
  }
}

/** The keyboard for the register: keydown and keyup on the window (after the missions' capture listeners, which
 *  swallow what is theirs); `blocked()` says when nothing runs (the map or a dialog open) */
export function bindKeyboard(registry, { target = globalThis.window, blocked = () => false } = {}) {
  if (!target?.addEventListener) return;
  const on = (isDown) => (e) => {
    if (blocked()) return;
    if (registry.key(e, isDown)) e.preventDefault();
  };
  target.addEventListener('keydown', on(true));
  target.addEventListener('keyup', on(false));
  target.addEventListener('blur', () => registry.releaseAll());
}

// --- The keys' names in the texts, for who has no keyboard ------------------------------------------------------------------
const NAMED = /\b(Space|Leertaste|Shift|Umschalttaste|Enter|Eingabetaste)\b|[[(][A-Z][\])]|\b[A-Z] ?\/ ?[A-Z]\b|^[A-Z]: |\b(mit|with) [A-Z]\b/;
const WORDS = { en: { gas: 'Gas', brake: 'Brake' }, de: { gas: 'Gas', brake: 'Bremse' } };
/**
 * A text that names keys, for a touch screen: each key becomes the name of the button that does it now («Werfen»), the
 * movement keys the stick or the pedals; a key in brackets that no button stands for goes with its brackets.
 * `translate`: the buttons' labels into the language shown
 */
export function keyText(text, { registry = actions, german = false, translate = (v) => v, pedals = false } = {}) {
  if (!NAMED.test(text)) return text;
  const list = registry.list().filter((a) => a.kind !== 'hint' && a.touch !== false), W = german ? WORDS.de : WORDS.en;
  const quoted = (v) => (german ? `«${v}»` : `“${v}”`);
  const button = (name) => {
    for (let i = list.length - 1; i >= 0; i--) {
      const a = list[i], keys = a.kbd ? call(a.kbd) : (a.keys || []).map(keyName);
      if (!keys.includes(name) || registry.hidden(a.id)) continue;
      return quoted(translate((registry.override(a.id) ?? call(a.touchLabel)) || registry.label(a)));
    }
    return null;
  };
  const move = (k) => (pedals && k === 'W' ? quoted(W.gas) : pedals && k === 'S' ? quoted(W.brake) : 'WASD'.includes(k) ? (german ? 'Stick' : 'stick') : null);
  const word = german ? 'Knopf' : 'button';
  return text
    .replace(/^([A-Z]): /, (_, k) => { const v = button(k) ?? move(k); return v ? `${v}: ` : ''; })
    .replace(/(?:\b(?:[Dd]er|[Dd]ie|the) )?\b(Space|Leertaste)\b/g, () => button('Space') ?? word)
    .replace(/(?:\b(?:[Dd]er|[Dd]ie|the) )?\b(Shift|Umschalttaste)\b/g, () => button('Shift') ?? word)
    .replace(/\b(Enter|Eingabetaste)\b/g, () => button('Enter') ?? word)
    .replace(/\b(mit|with) ([A-Z])\b(?! ?\/)/g, (all, w, k) => { const v = button(k); return v ? `${w} ${v}` : move(k) ? (pedals && 'WS'.includes(k) ? `${w} ${move(k)}` : german ? `${w} dem Stick` : `${w} the stick`) : all; })
    .replace(/ ?[[(]([A-Z])[\])]/g, (_, k) => { const v = button(k) ?? move(k); return v ? ` (${v})` : ''; })
    .replace(/([[(]?)\b([A-Z]) ?\/ ?([A-Z])\b([\])]?)/g, (all, open, a, b, close) => { const v = move(a) && move(b) ? (german ? 'Stick' : 'stick') : null; return v ? `${open}${v}${close}` : all; })
    .replace(/\bmit Stick\b/g, 'mit dem Stick').replace(/\bwith stick\b/g, 'with the stick')
    .replace(/\[(«[^»]*»|“[^”]*”|Knopf|button)\]/g, '$1');
}

/** The one register of the game */
export const actions = new ActionRegistry();
