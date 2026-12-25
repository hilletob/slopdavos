// Touch input stays separate from the keyboard, so releasing a finger never releases a held key.
//
// The stick floats under the left thumb (on foot, in the helicopter and on the rails it moves and steers; in a wheeled
// vehicle it only steers, left and right, and two pedals under the right thumb drive: gas and brake): a finger set down in the lower left of the picture (stickZone) puts it there,
// and it comes along when the thumb pulls past its rim; at rest it waits faintly in the corner. The rest of the
// picture turns the camera (js/cameras.js), so the right thumb looks around. The buttons sit under the right thumb
// (play.html #touch-controls): the big primary row (getting in, jump / ascend / descend, the brake, a mission's Fire
// or Shovel), over it the small extras a mission brings (a crane's hook, a blower's chute: always in sight), and the
// game's own small extras (the horn, the indicators, the high beam, the radio: actions marked `fold`) folded away
// behind the "more" button. Which buttons there are comes from the register of actions (js/actions.js): every action
// with a touch face is drawn here, holds held, taps tapped, toggles switched, and the register's labels (a mission's
// "Swing" for the jump) are followed. The two fixed buttons `up` and `down` feed the controllers' inputs straight (an
// analog hold like the stick); the others call the register.
import { MODES } from './vehicle-specs.js';
import { sizeHud } from './hud-size.js';

const DEAD_ZONE = 0.15;
const ROW = 3; // buttons in a row, and there are two rows
const STICK_RADIUS = 50; // (px: the knob's travel from the centre to full strength)
const STICK_MARGIN = 66; // (px: how near the screen's edges the stick's ring is drawn, so it stays in sight)
const FINGER_REACH = 72; // (px: a touch this near the stick's finger is that finger, releaseLiftedFingers)
// Where the gas and the brake are pedals (js/main.js, the actions 'gas' and 'brake'), the stick only steers
const STEER_ONLY = new Set(['car', 'cyclist', 'cargobike', 'snowcat']);
const FIXED_LABELS = (mode) => ({ up: mode === 'helicopter' ? 'Ascend' : 'Jump', down: 'Descend' });

/** The buttons in this order in a row; where they stand so already nothing is touched (moving one would let go of the finger on it) */
function settle(row, buttons) {
  const now = row.children ? [...row.children].filter((b) => buttons.includes(b)) : [];
  if (now.length === buttons.length && buttons.every((b, i) => now[i] === b)) return;
  for (const b of buttons) row.append(b);
}

class TouchControls {
  constructor(controllerManager, { actions = null } = {}) {
    this.controller = controllerManager;
    this.actions = actions;
    this.root = document.getElementById('touch-controls');
    this.stick = document.getElementById('touch-stick');
    this.knob = document.getElementById('touch-stick-knob');
    this.movement = this.stick?.parentNode || null; // (.touch-movement: hidden while a mission's own controls are in charge)
    // the picture: fingers set down on it in the stick's zone move the player, the others turn the camera
    this.surface = document.getElementById('canvas-container') || null;
    this.more = document.getElementById('touch-more') || null; // (the extras' fold: closed until tapped, closed again in the next vehicle)
    this.extraOpen = false;
    this.pedals = false; // (setPedals)
    // (the big row; the folded extras; the small row of the "more" button and the extras that are not folded: without
    // that row, an older page, every extra is in the one row and none is folded)
    this.rows = { primary: document.getElementById('touch-primary') || null, extra: document.getElementById('touch-extra') || null, pinned: document.getElementById('touch-pinned') || null };
    this.buttons = this.root ? [...this.root.querySelectorAll('[data-touch-action]')] : [];
    this.buttonPointers = new Map();
    this.dynamic = new Map(); // action id → { button, action, pointer, label?, glyph? } (the register's buttons)
    this.stickPointer = null;
    this.enabled = true;
    this.available = false;
    this.touchSeen = false;
    this.onAvailabilityChange = null;
    this.media = window.matchMedia('(any-pointer: coarse)');

    if (!this.root || !this.stick || !this.knob) return;

    // iOS Safari starts a text selection or the callout on a long press / drag over the page, even with
    // user-select: none; only the form fields keep theirs
    const inField = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    document.addEventListener('selectstart', (e) => { if (!inField(e.target)) e.preventDefault(); });
    document.addEventListener('contextmenu', (e) => { if (!inField(e.target) && this.media.matches) e.preventDefault(); });

    // The stick: a finger (not a mouse: a laptop with a touch screen keeps its camera drag) set down in the zone takes
    // it. The listeners sit on the picture's container and run before the camera's on the canvas (capture), so the
    // camera never sees the stick's finger; a touch pointer keeps reporting to where it was set down, wherever it goes.
    const surface = this.surface || this.stick;
    surface.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'touch' || event.button !== 0 || !this.canInteract() || this.buttonPointers.has(event.pointerId)) return;
      if (!this.stickShown() || !this.inStickZone(event.clientX, event.clientY)) return;
      event.preventDefault();
      event.stopPropagation();
      // A new finger on the stick while it counts as held: the old finger's release never came, so the new one takes over
      if (this.stickPointer !== null) this.releaseStick(this.stickPointer);
      this.stickPointer = event.pointerId;
      this.placeStick(event.clientX, event.clientY);
      this.stick.classList.add('is-pressed');
      this.root.classList.add('is-used'); // (the hints have done their work)
      this.moveStick(event);
    }, { capture: true });
    surface.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.stickPointer) return;
      event.preventDefault();
      event.stopPropagation();
      this.moveStick(event);
    }, { capture: true });
    for (const type of ['pointerup', 'pointercancel']) {
      surface.addEventListener(type, (event) => {
        if (event.pointerId !== this.stickPointer) return;
        event.stopPropagation();
        this.releaseStick(event.pointerId);
      }, { capture: true });
    }

    if (this.more) {
      this.more.addEventListener('pointerdown', (event) => {
        if (!this.canInteract() || this.more.hidden || event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        this.setExtraOpen(!this.extraOpen);
      });
      // (the keyboard's Enter on the focused button)
      this.more.addEventListener('click', (event) => { if (event.detail === 0 && !this.more.hidden) this.setExtraOpen(!this.extraOpen); });
    }

    for (const button of this.buttons) {
      const action = button.getAttribute('data-touch-action');
      button.addEventListener('pointerdown', (event) => {
        if (!this.canInteract() || button.hidden || event.button !== 0 || this.buttonPointers.has(event.pointerId) || event.pointerId === this.stickPointer) return;
        event.preventDefault();
        event.stopPropagation();
        this.buttonPointers.set(event.pointerId, { button, action });
        button.setPointerCapture(event.pointerId);
        this.updateButton(button, action);
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        button.addEventListener(type, (event) => this.releaseButton(event.pointerId));
      }
    }

    // iOS can lose a pointer's pointerup when a second finger moves the camera at the same time, which left the stick (or a
    // button) held where it was. The touch events still say which fingers are down, so they settle what is held.
    for (const type of ['touchend', 'touchcancel']) {
      document.addEventListener(type, (event) => this.releaseLiftedFingers(event.touches), { capture: true, passive: true });
    }
    this.media.addEventListener('change', () => this.updateAvailability());
    // Hybrid devices can report a fine pointer until their first touch. Capture runs before the control handlers.
    document.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'touch' || this.touchSeen) return;
      this.touchSeen = true;
      this.updateAvailability();
    }, { capture: true, passive: true });
    window.addEventListener('blur', () => this.reset());
    window.addEventListener('resize', () => this.reset());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.reset();
    });

    this.actions?.subscribe(() => this.render());
    this.setMode(controllerManager.activeMode || 'car');
    this.updateAvailability();
  }

  canInteract() {
    return this.enabled && this.available && !document.hidden;
  }

  updateAvailability() {
    const available = this.media.matches || this.touchSeen;
    const changed = available !== this.available;
    if (changed) this.reset();
    this.available = available;
    document.body.classList.toggle('touch-enabled', available);
    sizeHud();
    this.root.hidden = !this.enabled || !available;
    if (changed && typeof this.onAvailabilityChange === 'function') this.onAvailabilityChange(available);
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) this.reset();
    if (this.root) this.root.hidden = !this.enabled || !this.available;
  }

  setMode(mode) {
    if (!MODES.includes(mode)) return;
    this.reset();
    if (!this.root) return;
    if (mode !== this.mode) this.extraOpen = false; // (another vehicle: its extras folded away again)
    this.mode = mode;
    if (!this.actions) this.setPedals(false); // (no register, no pedals: the stick drives)
    this.render();
  }

  /** Whether the gas and the brake are pedals now (a wheeled vehicle whose 'gas' action is among the buttons): the
   *  stick then only steers and is drawn as a bar. Where a mission's layer hides the game's buttons, pedals included,
   *  the stick drives as well, so no vehicle is ever left without a throttle. */
  setPedals(on) {
    on = !!on;
    if (on === this.pedals) return;
    this.pedals = on;
    if (this.stickPointer !== null) this.releaseStick(this.stickPointer); // (the held stick meant something else)
    this.stick?.classList.toggle('is-steer', on);
    const caption = this.movement?.querySelector?.('.touch-caption');
    if (caption) caption.textContent = on ? 'Steer' : 'Move & steer';
  }

  /** The extras (the horn, the indicators, the lights, the radio) unfolded over the big buttons, or folded away */
  setExtraOpen(open) {
    this.extraOpen = !!open;
    this.render();
  }

  // --- The buttons from the register --------------------------------------------------------------------------------

  /** The fixed buttons' labels and the register's buttons, as things stand now */
  render() {
    if (!this.root) return;
    const A = this.actions;
    const fixed = FIXED_LABELS(this.mode);
    for (const button of this.buttons) {
      const action = button.getAttribute('data-touch-action');
      let label, hidden;
      if (A) {
        // (the fixed buttons are described in the register with `input`: the person's jump, the helicopter's ascend and
        // descend; a mission may relabel one, or show one the mode has not: relabel(id, label))
        const a = A.find(action), o = A.override(action);
        hidden = o === null || (!a && o === undefined);
        label = o ?? (a ? A.label(a) : fixed[action]);
      } else {
        hidden = (action === 'up' && this.mode !== 'person' && this.mode !== 'helicopter') || (action === 'down' && this.mode !== 'helicopter');
        label = fixed[action];
      }
      if (hidden && !button.hidden) this.releaseButtonsOf(button);
      button.hidden = hidden;
      if (button.getAttribute('data-label') !== label) {
        button.setAttribute('data-label', label);
        button.setAttribute('aria-label', label);
        const text = this.root.querySelector(`[data-touch-label="${action}"]`);
        if (text) text.textContent = label;
      }
    }
    if (!A) return;
    const wanted = new Map();
    for (const a of A.list()) {
      if (a.kind === 'hint' || a.input || A.hidden(a.id)) continue;
      const face = typeof a.touch === 'function' ? a.touch() : a.touch !== false;
      if (face) wanted.set(a.id, a);
    }
    this.setPedals(STEER_ONLY.has(this.mode) && wanted.has('gas'));
    for (const [id, entry] of this.dynamic) {
      const a = wanted.get(id);
      if (!a && !entry.keep) { this.dropButton(entry); this.dynamic.delete(id); continue; }
      if (!a) { entry.button.hidden = true; if (entry.pointer !== null) this.releaseDynamic(entry, false); continue; }
      entry.action = a;
    }
    // Two rows at most, three buttons each: the big one under the thumb, over it the small one with "more" in its corner (arrange)
    const where = this.arrange([...wanted], this.buttons.filter((b) => !b.hidden).length);
    const order = { primary: { before: [], after: [] }, extra: [], pinned: [] };
    for (const [id, a] of wanted) {
      let entry = this.dynamic.get(id);
      if (!entry) { entry = this.makeButton(a); this.dynamic.set(id, entry); }
      entry.action = a;
      const b = entry.button;
      b.hidden = false;
      const row = where.get(id);
      if (!row) { if (entry.pointer !== null) this.releaseDynamic(entry, false); b.hidden = true; continue; } // (no place for it here)
      b.classList.toggle('is-primary', row === 'primary');
      b.classList.toggle('is-extra', row !== 'primary');
      b.classList.toggle('is-held', a.kind === 'hold' && A.held(a));
      if (a.kind === 'toggle') b.setAttribute('data-on', String(!!a.state?.())); else b.removeAttribute?.('data-on');
      const label = (typeof a.touchLabel === 'function' ? a.touchLabel() : a.touchLabel) ?? A.label(a); // (a short face for a long hint: "Hook" for "Hook on / let go"; the German has to fit too)
      if (b.getAttribute('data-label') !== label) {
        b.setAttribute('data-label', label);
        b.setAttribute('aria-label', label);
        entry.text.textContent = label;
      }
      if (a.image !== undefined || entry.image) {
        // (a picture for the face while there is one: the radio's station logo; the icon again without, also when
        // another action of the same id took the button over: the WEF escort's "Radio" over the car radio)
        const image = (typeof a.image === 'function' ? a.image() : a.image) || '';
        if ((entry.image || '') !== image) {
          entry.image = image;
          b.classList.toggle('has-image', !!image);
          if (image) {
            const img = document.createElement('img');
            img.className = 'touch-image';
            img.alt = '';
            img.draggable = false;
            img.src = image;
            entry.face.replaceChildren(img);
          } else if (a.icon) entry.face.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#${a.icon}"/></svg>`;
          else entry.face.textContent = a.glyph ?? '•';
        }
      }
      const glyph = entry.glyph ?? a.glyph;
      if (!a.icon && glyph != null && entry.face.textContent !== glyph) entry.face.textContent = glyph;
      if (row === 'primary') (a.order < 0 ? order.primary.before : order.primary.after).push(b);
      else order[row].push(b);
    }
    const rows = this.rows;
    if (rows.primary) {
      const first = this.buttons[0] || null;
      for (const b of order.primary.before) if (b.nextSibling !== first || b.parentNode !== rows.primary) rows.primary.insertBefore(b, first);
      settle(rows.primary, order.primary.after);
    }
    if (rows.extra) settle(rows.extra, order.extra);
    if (rows.pinned) settle(rows.pinned, order.pinned);
    // (without the fold's button and its row, an older page: the extras always in sight)
    const folding = !!this.more && !!rows.pinned;
    const open = this.extraOpen || !folding;
    if (rows.extra) rows.extra.hidden = !order.extra.length || !open;
    if (rows.pinned) rows.pinned.hidden = !order.pinned.length && !order.extra.length;
    if (this.more) {
      this.more.hidden = !folding || !order.extra.length;
      this.more.classList.toggle('is-open', folding && open);
      this.more.setAttribute('aria-expanded', String(folding && open));
      // folded away, a switch that is on (the hazard lights, the high beam) shows on the fold's button
      let on = false;
      if (folding && !open) for (const [id, a] of wanted) if (where.get(id) === 'extra' && a.kind === 'toggle' && a.id !== 'radio' && a.state?.()) { on = true; break; }
      this.more.setAttribute('data-on', String(on));
    }
    this.measure();
  }

  /** Which row each button stands in: id → 'primary' | 'pinned' | 'extra' (folded away). What a mission and the pedals need
   *  comes first; the handbrake takes a big place that is left, getting out one of either size; short of places the
   *  handbrake is left out, then a mission's last small ones are folded away. `fixed`: how many of the fixed buttons (jump, descend) show */
  arrange(list, fixed) {
    const where = new Map();
    if (!this.more || !this.rows.pinned) { // (an older page, without the fold's button and its row)
      for (const [id, a] of list) where.set(id, a.primary ? 'primary' : this.rows.pinned ? 'pinned' : 'extra');
      return where;
    }
    const big = [], small = [], late = [];
    const out = new Set(['touch-use', ...[...list].filter(([, a]) => a.leave).map(([id]) => id)]); // (the ways out: never behind "more")
    for (const [id, a] of list) {
      if (a.fold) where.set(id, 'extra');
      else if (id === 'handbrake' || id === 'touch-use') late.push(id);
      else (a.primary ? big : small).push(id);
    }
    const bigRoom = Math.max(0, ROW - fixed), more = () => ([...where.values()].includes('extra') ? 1 : 0);
    small.unshift(...big.splice(bigRoom)); // (more big ones than places: the last are drawn small)
    const room = () => bigRoom - big.length + ROW - more() - small.length;
    if (late.includes('handbrake') && room() < late.length) late.splice(late.indexOf('handbrake'), 1); // (left out: behind "more" nobody pulls it in time)
    for (const id of ['handbrake', 'touch-use']) if (late.includes(id)) (big.length < bigRoom ? big : small).push(id);
    while (small.length + more() > ROW) { // (still too many: a mission's last small ones; getting out stays)
      const i = small.findLastIndex((id) => !out.has(id));
      where.set(small[i], 'extra');
      small.splice(i, 1);
    }
    for (const id of big) where.set(id, 'primary');
    for (const id of small) where.set(id, 'pinned');
    return where;
  }

  /** How high the buttons stand, for what is shown over them (css/hud.css #hud-dock) */
  measure() {
    const height = this.rows.primary?.parentNode?.offsetHeight;
    if (!Number.isFinite(height) || height === this.cleared) return;
    this.cleared = height;
    document.body.style?.setProperty?.('--touch-clear', `${height ? height + 6 : 0}px`);
  }

  makeButton(a) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `touch-action ${a.className || ''}`.trim();
    button.setAttribute('data-action', a.id);
    const face = document.createElement('span');
    face.className = 'touch-face';
    face.setAttribute('aria-hidden', 'true');
    if (a.icon) face.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#${a.icon}"/></svg>`;
    else face.textContent = a.glyph ?? '•';
    const text = document.createElement('span');
    text.className = 'touch-label';
    button.append(face, text);
    const entry = { button, action: a, pointer: null, face, text, keep: false };
    button.addEventListener('pointerdown', (event) => {
      if (!this.canInteract() || button.hidden || event.button !== 0 || entry.pointer !== null || event.pointerId === this.stickPointer) return;
      event.preventDefault();
      event.stopPropagation();
      entry.pointer = event.pointerId;
      button.setPointerCapture(event.pointerId);
      button.classList.add('is-pressed');
      const k = entry.action.kind;
      if (k === 'hold') this.actions.hold(entry.action, true);
      else if (k === 'toggle') this.actions.press(entry.action);
    });
    button.addEventListener('pointerup', (event) => this.releaseDynamic(entry, true, event.pointerId));
    for (const type of ['pointercancel', 'lostpointercapture']) button.addEventListener(type, (event) => this.releaseDynamic(entry, false, event.pointerId));
    // (a mouse click on a hybrid device, or the keyboard's Enter on the focused button)
    button.addEventListener('click', (event) => { if (event.detail === 0 && !button.hidden && entry.action.kind === 'tap') this.actions.press(entry.action); });
    return entry;
  }

  releaseDynamic(entry, fire, pointerId = entry.pointer) {
    if (entry.pointer === null || pointerId !== entry.pointer) return;
    entry.pointer = null;
    this.releaseCapture(entry.button, pointerId);
    entry.button.classList.remove('is-pressed');
    const a = entry.action;
    if (a.kind === 'hold') this.actions.hold(a, false);
    else if (a.kind === 'tap' && fire && !entry.button.hidden && this.canInteract()) this.actions.press(a);
  }

  dropButton(entry) {
    if (entry.pointer !== null) this.releaseDynamic(entry, false);
    entry.button.remove();
  }

  // A button that acts once per tap, kept by its maker: the GTA mode's "Get in / Get out" (js/gta.js) and the free
  // flight's "Fly / Pack up" (js/paraglide-free.js). It is first in the primary row (drawn at its far end from the corner, css/style.css); hidden
  // until shown with setTapButton(button, label, glyph). Returns the button element (null without the register).
  addTapButton({ className = '', label = '', icon = '', onTap = () => {} } = {}) {
    if (!this.actions || !this.rows.primary) return null;
    const id = className || `tap-${this.dynamic.size}`;
    const entry = this.makeButton({ id, kind: 'tap', className, glyph: icon, label });
    entry.keep = true;
    entry.label = null;
    entry.glyph = icon;
    entry.button.hidden = true;
    this.dynamic.set(id, entry);
    this.actions.layer(`touch:${id}`, [{ id, kind: 'tap', primary: true, order: -1, hint: false, label: () => entry.label || label, glyph: icon, when: () => !!entry.label, run: () => onTap() }]);
    return entry.button;
  }

  // Shows the tap button with `label` (and `glyph`), or hides it (label null)
  setTapButton(button, label, glyph = null) {
    const entry = button && this.dynamic.get(button.getAttribute('data-action'));
    if (!entry) return;
    const next = label || null;
    const nextGlyph = glyph != null ? glyph : entry.glyph;
    if (entry.label === next && entry.glyph === nextGlyph) return;
    entry.label = next;
    entry.glyph = nextGlyph;
    this.actions.notify();
  }

  // --- The stick and the fixed buttons -----------------------------------------------------------------------------

  viewport() {
    return { w: window.innerWidth || 390, h: window.innerHeight || 844 };
  }

  /** Whether a finger set down at (x, y) takes the stick: the lower left of the picture, the left half of a phone held
   *  upright (its lower 58 %), a bit less of the width and more of the height held across */
  inStickZone(x, y) {
    const { w, h } = this.viewport();
    return w < h ? x <= w * 0.5 && y >= h * 0.42 : x <= w * 0.45 && y >= h * 0.25;
  }

  /** Whether the stick is on the screen at all: a mission's own controls hide it (css/style.css, mission-own-controls),
   *  the missions' rooms and boards hide all the touch controls (body.fun-indoor #touch-controls and the like), and
   *  then the fingers on the picture are the mission's or the camera's */
  stickShown() {
    const stick = this.stick;
    if (typeof stick.getClientRects !== 'function') return true;
    if (!stick.getClientRects().length) return false; // (display: none on it or on anything it is in)
    return typeof getComputedStyle !== 'function' || getComputedStyle(stick).visibility !== 'hidden';
  }

  /** The stick's centre under the finger at (x, y): the stick is at rest there, wherever on the screen that is */
  placeStick(x, y) {
    this.stickCenter = { x, y };
    this.stickRadius = STICK_RADIUS;
    this.stickAt = { x, y };
    this.showStickAt();
  }

  /** The ring drawn at the stick's centre, kept on the screen (a thumb set down right at the edge: the ring beside it) */
  showStickAt() {
    const { w, h } = this.viewport();
    this.stick.style.setProperty('--stick-cx', `${Math.max(STICK_MARGIN, Math.min(w - STICK_MARGIN, this.stickCenter.x))}px`);
    this.stick.style.setProperty('--stick-cy', `${Math.max(STICK_MARGIN, Math.min(h - STICK_MARGIN, this.stickCenter.y))}px`);
  }

  /** In a wheeled vehicle the stick steers and nothing else: it moves left and right only (the pedals drive). Not under
   *  the bird's-eye camera, where the stick points where to go and drives there. */
  steersOnly() {
    return !!this.pedals && !this.controller.directionalSteering;
  }

  moveStick(event) {
    const steer = this.steersOnly();
    let dx = event.clientX - this.stickCenter.x;
    let dy = steer ? 0 : event.clientY - this.stickCenter.y;
    let distance = Math.hypot(dx, dy);
    this.stickAt = { x: event.clientX, y: event.clientY };
    // the thumb pulled past the rim: the stick comes along, so turning back answers at once instead of after the way back
    if (distance > this.stickRadius) {
      const over = (distance - this.stickRadius) / distance;
      this.stickCenter.x += dx * over;
      this.stickCenter.y += dy * over;
      this.showStickAt();
      dx -= dx * over;
      dy -= dy * over;
      distance = this.stickRadius;
    }
    const reach = Math.min(distance / this.stickRadius, 1);
    const strength = Math.max(0, (reach - DEAD_ZONE) / (1 - DEAD_ZONE));
    const x = distance ? dx / distance : 0;
    const y = distance ? dy / distance : 0;
    this.knob.style.setProperty('--stick-x', `${x * reach * this.stickRadius}px`);
    this.knob.style.setProperty('--stick-y', `${y * reach * this.stickRadius}px`);
    // the stick points where to go on the screen: under the bird's-eye camera, and on foot by the camera's view
    // (js/controllers.js setStickDirection, cameraSteering)
    if (this.controller.directionalSteering || this.controller.cameraSteering) { this.controller.setStickDirection('touch', x, y, strength); return; }
    if (steer) { // (the throttle is the pedals')
      this.controller.setTouchInput('left', Math.max(0, -x * strength));
      this.controller.setTouchInput('right', Math.max(0, x * strength));
      return;
    }
    this.controller.setTouchInput('left', Math.max(0, -x * strength));
    this.controller.setTouchInput('right', Math.max(0, x * strength));
    this.controller.setTouchInput('forward', Math.max(0, -y * strength));
    this.controller.setTouchInput('backward', Math.max(0, y * strength));
  }

  releaseCapture(element, pointerId) {
    if (element.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId);
  }

  releaseStick(pointerId) {
    if (pointerId !== this.stickPointer || this.stickPointer === null) return;
    this.stickPointer = null;
    this.stickAt = null;
    this.stick.classList.remove('is-pressed');
    this.stick.style.removeProperty('--stick-cx'); // (back to its place of rest in the corner)
    this.stick.style.removeProperty('--stick-cy');
    this.knob.style.setProperty('--stick-x', '0px');
    this.knob.style.setProperty('--stick-y', '0px');
    this.controller.setStickDirection?.('touch', null);
    for (const action of ['forward', 'backward', 'left', 'right']) this.controller.setTouchInput(action, 0);
  }

  updateButton(button, action) {
    const held = [...this.buttonPointers.values()];
    const pressed = held.some((pointer) => pointer.button === button);
    button.classList.toggle('is-pressed', pressed);
    button.setAttribute('aria-pressed', String(pressed));
    this.controller.setTouchInput(action, held.some((pointer) => pointer.action === action) ? 1 : 0);
  }

  releaseButton(pointerId) {
    const pointer = this.buttonPointers.get(pointerId);
    if (!pointer) return;
    this.buttonPointers.delete(pointerId);
    this.releaseCapture(pointer.button, pointerId);
    this.updateButton(pointer.button, pointer.action);
  }

  releaseButtonsOf(button) {
    for (const [pointerId, pointer] of [...this.buttonPointers]) if (pointer.button === button) this.releaseButton(pointerId);
  }

  // Lets go of whatever no finger in `touches` (the touches still down) started on
  releaseLiftedFingers(touches) {
    const heldOn = (element) => { for (let i = 0; i < touches.length; i++) if (element.contains(touches[i].target)) return true; return false; };
    // (the stick's finger and the camera's are both on the picture: the stick's is the one still near where it last was)
    const near = (at) => { for (let i = 0; i < touches.length; i++) if (Math.hypot(touches[i].clientX - at.x, touches[i].clientY - at.y) <= FINGER_REACH) return true; return false; };
    if (this.stickPointer !== null && !(this.stickAt && near(this.stickAt))) this.releaseStick(this.stickPointer);
    for (const [pointerId, { button }] of [...this.buttonPointers]) if (!heldOn(button)) this.releaseButton(pointerId);
    for (const entry of this.dynamic.values()) if (entry.pointer !== null && !heldOn(entry.button)) this.releaseDynamic(entry, false);
  }

  reset() {
    this.releaseStick(this.stickPointer);
    for (const pointerId of this.buttonPointers.keys()) this.releaseButton(pointerId);
    for (const button of this.buttons) {
      button.classList.remove('is-pressed');
      button.setAttribute('aria-pressed', 'false');
    }
    for (const entry of this.dynamic.values()) if (entry.pointer !== null) this.releaseDynamic(entry, false);
    this.controller.clearTouchInput();
  }
}

export { TouchControls };

// iOS Safari zooms the page on a double tap and on a pinch outside the canvas, whatever the viewport meta says
// (user-scalable=no is ignored there since iOS 10): the game is a fixed full-screen page, so neither may scale it. The
// game's own two-finger zoom is on the canvas (touch-action: none) and is not a page gesture.
if (typeof document !== 'undefined') {
  const stop = (e) => e.preventDefault();
  document.addEventListener('gesturestart', stop, { passive: false });
  document.addEventListener('dblclick', stop, { passive: false });
  let lastEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = e.timeStamp;
    const field = e.target?.closest?.('input, textarea, select, button, a, label, [role="button"], [contenteditable="true"]');
    if (!field && now - lastEnd < 320 && e.touches.length === 0) e.preventDefault(); // (a second tap on plain HUD: no zoom; buttons keep quick repeated taps, touch-action: manipulation keeps them from zooming)
    lastEnd = now;
  }, { passive: false });
}
