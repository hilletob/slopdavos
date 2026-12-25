const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

const source = readFileSync(join(__dirname, '../js/touch-controls.js'), 'utf8');

function element(attributes = {}) {
  const listeners = new Map();
  const classes = new Set();
  const captures = new Set();
  const styles = new Map();
  return {
    hidden: false,
    textContent: '',
    classList: {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name),
      toggle(name, force) { if (force) classes.add(name); else classes.delete(name); }
    },
    style: { setProperty: (name, value) => styles.set(name, value), getPropertyValue: (name) => styles.get(name), removeProperty: (name) => styles.delete(name) },
    getAttribute: (name) => attributes[name],
    setAttribute: (name, value) => { attributes[name] = value; },
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(listener);
    },
    dispatch(type, options = {}) {
      const event = { pointerId: 1, pointerType: 'touch', button: 0, clientX: 64, clientY: 64, preventDefault() {}, stopPropagation() {}, ...options };
      for (const listener of listeners.get(type) || []) listener(event);
    },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 128, height: 128 }),
    setPointerCapture: (id) => captures.add(id),
    hasPointerCapture: (id) => captures.has(id),
    releasePointerCapture(id) {
      if (captures.delete(id)) this.dispatch('lostpointercapture', { pointerId: id });
    }
  };
}

function row() {
  const r = element();
  r.children = [];
  r.append = (...kids) => { for (const k of kids) { const i = r.children.indexOf(k); if (i >= 0) r.children.splice(i, 1); r.children.push(k); k.parentNode = r; } };
  r.insertBefore = (k, ref) => { const i = r.children.indexOf(k); if (i >= 0) r.children.splice(i, 1); const j = r.children.indexOf(ref); r.children.splice(j < 0 ? r.children.length : j, 0, k); k.parentNode = r; };
  return r;
}

// (a phone held upright, 390 × 844: the stick's zone is its left half below 42 % of the height; START is a thumb there)
const START = { clientX: 100, clientY: 600 };
/** A finger set down in the stick's zone and pushed by (dx, dy) px from there */
function push(surface, dx, dy, pointerId = 1) {
  surface.dispatch('pointerdown', { pointerId, ...START });
  surface.dispatch('pointermove', { pointerId, clientX: START.clientX + dx, clientY: START.clientY + dy });
}

function harness({ coarse = true, mode = 'person', actions = null, width = 390, height = 844, fold = false } = {}) {
  const window = element();
  window.innerWidth = width;
  window.innerHeight = height;
  const document = { ...element(), body: element(), hidden: false };
  document.createElement = () => {
    const e = element();
    e.children = [];
    e.dataset = {};
    e.append = (...kids) => { e.children.push(...kids); if (!e.firstChild) e.firstChild = kids[0]; };
    e.remove = () => { const p = e.parentNode; if (p) { const i = p.children.indexOf(e); if (i >= 0) p.children.splice(i, 1); } };
    return e;
  };
  const media = { ...element(), matches: coarse };
  window.matchMedia = () => media;
  const root = element();
  const stick = element();
  const knob = element();
  const surface = element();
  const more = element();
  more.hidden = true;
  const buttons = Object.fromEntries(['up', 'down'].map((action) => [action, element({ 'data-touch-action': action })]));
  const labels = Object.fromEntries(Object.keys(buttons).map((action) => [action, element()]));
  const rows = { primary: row(), extra: row(), pinned: row() }; // (pinned: the small row with the "more" button, only with `fold`)
  rows.primary.append(buttons.up, buttons.down);
  root.querySelectorAll = () => Object.values(buttons);
  root.querySelector = (selector) => labels[selector.match(/"(.*?)"/)[1]];
  document.getElementById = (id) => ({ 'touch-controls': root, 'touch-stick': stick, 'touch-stick-knob': knob, 'touch-primary': rows.primary, 'touch-extra': rows.extra, 'canvas-container': surface, 'touch-more': more, 'touch-pinned': fold ? rows.pinned : undefined })[id];
  const input = Object.fromEntries(['forward', 'backward', 'left', 'right', 'up', 'down'].map((action) => [action, 0]));
  const controller = {
    activeMode: mode,
    setTouchInput(action, value) { input[action] = value; },
    clearTouchInput() { for (const action of Object.keys(input)) input[action] = 0; }
  };
  const { TouchControls } = loadModule(source, { globals: { window, document }, imports: { './vehicle-specs.js': require('../js/vehicle-specs.js'), './hud-size.js': { sizeHud() {} } } });
  const controls = new TouchControls(controller, { actions });
  return { controls, controller, window, document, media, root, stick, knob, surface, more, buttons, labels, input, rows };
}

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} should be close to ${expected}`);
}

test('the stick floats: it is put under the thumb, keeps analog strength with a radial deadzone, and comes along past its rim', () => {
  const { controls, surface, stick, knob, root, input } = harness();
  surface.dispatch('pointerdown', START);
  assert.equal(stick.style.getPropertyValue('--stick-cx'), '100px', 'under the thumb');
  assert.equal(stick.style.getPropertyValue('--stick-cy'), '600px');
  assert.equal(stick.classList.contains('is-pressed'), true);
  assert.equal(root.classList.contains('is-used'), true, 'the hints go after the first use');
  surface.dispatch('pointermove', { clientX: 106, clientY: 600 });
  assert.equal(input.right, 0, 'small motions stay in the deadzone');
  surface.dispatch('pointermove', { clientX: 125, clientY: 600 });
  near(input.right, (0.5 - 0.15) / 0.85);
  assert.equal(input.left, 0);
  assert.equal(input.forward, 0);
  surface.dispatch('pointermove', { clientX: 200, clientY: 500 });
  near(input.right, Math.SQRT1_2);
  near(input.forward, Math.SQRT1_2);
  near(Math.hypot(input.right, input.forward), 1);
  near(Math.hypot(parseFloat(knob.style.getPropertyValue('--stick-x')), parseFloat(knob.style.getPropertyValue('--stick-y'))), 50);
  // past the rim the stick came along: its centre is one radius behind the finger, so the way back answers at once
  near(controls.stickCenter.x, 200 - 50 * Math.SQRT1_2);
  near(controls.stickCenter.y, 500 + 50 * Math.SQRT1_2);
  surface.dispatch('pointermove', { clientX: 200 - 50 * Math.SQRT1_2, clientY: 500 + 50 * Math.SQRT1_2 });
  assert.equal(input.right, 0, 'back at the centre after one radius, not after the whole way');
  assert.equal(input.forward, 0);
  surface.dispatch('pointerup', START);
  assert.equal(stick.style.getPropertyValue('--stick-cx'), undefined, 'back at its place of rest');
  assert.equal(stick.classList.contains('is-pressed'), false);
});

test('only a finger in the lower left takes the stick: the rest of the picture, and a mouse, are the camera\'s', () => {
  const { controls, surface, stick, input } = harness();
  const stopped = [];
  const down = (o) => surface.dispatch('pointerdown', { stopPropagation: () => stopped.push(o), ...o });
  down({ clientX: 300, clientY: 600 }); // the right half
  down({ clientX: 100, clientY: 200 }); // the upper part
  down({ clientX: 100, clientY: 600, pointerType: 'mouse' });
  assert.equal(controls.stickPointer, null);
  assert.deepEqual(stopped, [], 'left to the camera');
  down({ clientX: 100, clientY: 600 });
  assert.equal(controls.stickPointer, 1);
  assert.equal(stopped.length, 1, 'the camera does not see the stick\'s finger');
  surface.dispatch('pointermove', { clientX: 100, clientY: 540 });
  assert.equal(input.forward, 1);
  // right at the screen's edge the ring is drawn in sight, and the stick is at rest under the thumb all the same
  surface.dispatch('pointerup');
  down({ clientX: 8, clientY: 836 });
  assert.equal(stick.style.getPropertyValue('--stick-cx'), '66px');
  assert.equal(stick.style.getPropertyValue('--stick-cy'), `${844 - 66}px`);
  assert.equal(Object.values(input).some(Boolean), false, 'no push from being set down');
  // held across, the zone is the left 45 % below a quarter of the height
  const wide = harness({ width: 844, height: 390 });
  assert.equal(wide.controls.inStickZone(370, 120), true);
  assert.equal(wide.controls.inStickZone(400, 300), false);
  assert.equal(wide.controls.inStickZone(100, 80), false);
});

test('on foot by the camera (or under the bird\'s-eye camera) the stick hands over its direction on the screen', () => {
  const { controller, surface, input } = harness();
  const directions = [];
  controller.setStickDirection = (source, x, y, strength) => directions.push([source, x, y, strength]);
  controller.cameraSteering = true;
  push(surface, 50, 0);
  assert.deepEqual(directions.at(-1), ['touch', 1, 0, 1]);
  assert.equal(input.right, 0, 'no turn input: the controller walks toward the direction');
  surface.dispatch('pointerup');
  assert.deepEqual(directions.at(-1).slice(0, 2), ['touch', null]);
});

test('in a wheeled vehicle the stick only steers: left and right, no throttle (the pedals drive); under the bird\'s-eye camera it points and drives', () => {
  const { ActionRegistry } = loadModule(readFileSync(join(__dirname, '../js/actions.js'), 'utf8'), {});
  const registry = new ActionRegistry();
  const pedals = [];
  const off = registry.layer('vehicle', [
    { id: 'gas', kind: 'hold', primary: true, label: 'Gas', run: (on) => pedals.push(`gas:${on}`) },
    { id: 'brake', kind: 'hold', primary: true, label: 'Brake', run: (on) => pedals.push(`brake:${on}`) }
  ]);
  const { controls, controller, surface, stick, knob, input, rows } = harness({ mode: 'car', actions: registry });
  assert.equal(stick.classList.contains('is-steer'), true, 'drawn as a bar');
  const gas = rows.primary.children.find((b) => b.getAttribute('data-action') === 'gas');
  gas.dispatch('pointerdown', { pointerId: 9 });
  gas.dispatch('pointerup', { pointerId: 9 });
  assert.deepEqual(pedals, ['gas:true', 'gas:false'], 'the gas is a held button');
  push(surface, 30, -60); // (up and a little to the right)
  near(input.right, (0.6 - 0.15) / 0.85);
  assert.equal(input.forward, 0, 'no throttle from the stick');
  assert.equal(input.backward, 0);
  assert.equal(knob.style.getPropertyValue('--stick-y'), '0px', 'the knob keeps to its line');
  surface.dispatch('pointermove', { clientX: 20, clientY: 700 });
  assert.equal(input.left, 1);
  assert.equal(input.backward, 0);
  near(controls.stickCenter.y, 600);
  surface.dispatch('pointerup');
  assert.equal(input.left, 0);
  // north up: the stick's direction on the screen, as before
  const directions = [];
  controller.directionalSteering = true;
  controller.setStickDirection = (source, x, y, strength) => directions.push([source, x, y, strength]);
  push(surface, 0, -60);
  assert.deepEqual(directions.at(-1), ['touch', 0, -1, 1]);
  surface.dispatch('pointerup');
  controller.directionalSteering = false;
  // a mission's layer hiding the game's buttons, the pedals among them: the stick drives again, held or not
  push(surface, 40, 0);
  const hide = registry.layer('mission:own', [], { replace: true, rank: 9 });
  assert.equal(stick.classList.contains('is-steer'), false);
  assert.equal(input.right, 0, 'the held stick let go when its meaning changed');
  push(surface, 0, -60, 4);
  assert.equal(input.forward, 1, 'no pedals: the stick is the throttle');
  surface.dispatch('pointerup', { pointerId: 4 });
  hide();
  assert.equal(stick.classList.contains('is-steer'), true);
  // out of the car the round stick again
  controls.setMode('person');
  assert.equal(stick.classList.contains('is-steer'), false);
  push(surface, 0, -60);
  assert.equal(input.forward, 1);
  off();
});

test('stick and multiple held button pointers release independently', () => {
  const { surface, buttons, input } = harness({ mode: 'helicopter' });
  push(surface, 0, -60);
  buttons.up.dispatch('pointerdown', { pointerId: 2 });
  buttons.up.dispatch('pointerdown', { pointerId: 3 });
  buttons.down.dispatch('pointerdown', { pointerId: 4 });
  assert.equal(input.forward, 1);
  assert.equal(input.up, 1);
  assert.equal(input.down, 1);
  surface.dispatch('pointermove', { pointerId: 5, clientX: 100, clientY: 700 });
  assert.equal(input.forward, 1, 'an unrelated camera pointer cannot move the stick');
  buttons.up.dispatch('pointerup', { pointerId: 2 });
  assert.equal(input.up, 1, 'the second ascend pointer remains held');
  assert.equal(buttons.up.getAttribute('aria-pressed'), 'true');
  surface.dispatch('pointerup', { pointerId: 5 });
  assert.equal(input.forward, 1, 'nor let it go');
  surface.dispatch('pointerup');
  assert.equal(input.forward, 0);
  assert.equal(input.up, 1);
  assert.equal(input.down, 1);
  buttons.up.dispatch('pointerup', { pointerId: 3 });
  assert.equal(input.up, 0);
  assert.equal(buttons.up.classList.contains('is-pressed'), false);
  assert.equal(buttons.up.getAttribute('aria-pressed'), 'false');
  assert.equal(input.down, 1);
});

for (const type of ['pointercancel', 'lostpointercapture']) {
  test(`${type} clears only the affected pointer and its feedback`, () => {
    const { surface, stick, knob, buttons, input } = harness();
    push(surface, -60, 0);
    assert.equal(input.left, 1);
    buttons.up.dispatch('pointerdown', { pointerId: 2 });
    surface.dispatch('pointercancel'); // (the stick's finger reports to the picture: it has no capture to lose)
    assert.equal(input.left, 0);
    assert.equal(input.up, 1);
    assert.equal(stick.classList.contains('is-pressed'), false);
    assert.equal(knob.style.getPropertyValue('--stick-x'), '0px');
    buttons.up.dispatch(type, { pointerId: 2 });
    assert.equal(input.up, 0);
    assert.equal(buttons.up.getAttribute('aria-pressed'), 'false');
  });
}

test('mode changes clear touches and expose the relevant actions', () => {
  const { controls, surface, buttons, labels, input } = harness();
  assert.equal(labels.up.textContent, 'Jump');
  assert.equal(buttons.up.hidden, false);
  assert.equal(buttons.down.hidden, true);
  push(surface, 0, -60);
  buttons.up.dispatch('pointerdown', { pointerId: 2 });
  controls.setMode('helicopter');
  assert.equal(Object.values(input).some(Boolean), false);
  assert.equal(controls.stickPointer, null);
  assert.equal(buttons.up.hasPointerCapture(2), false);
  assert.equal(labels.up.textContent, 'Ascend');
  assert.equal(buttons.up.hidden, false);
  assert.equal(buttons.down.hidden, false);
  controls.setMode('car');
  assert.equal(buttons.up.hidden, true);
  assert.equal(buttons.down.hidden, true);
  buttons.up.dispatch('pointerdown', { pointerId: 3 });
  assert.equal(input.up, 0, 'hidden actions cannot receive input');
  controls.setMode('cargobike');
  assert.equal(buttons.up.hidden, true);
  assert.equal(buttons.down.hidden, true);
  controls.setMode('cyclist');
  assert.equal(buttons.up.hidden, true);
  assert.equal(buttons.down.hidden, true);
});

test('disabling controls clears held input and blocks new input until enabled', () => {
  const { controls, root, surface, buttons, input } = harness();
  push(surface, 0, -60);
  buttons.up.dispatch('pointerdown', { pointerId: 2 });
  controls.setEnabled(false);
  assert.equal(root.hidden, true);
  assert.equal(Object.values(input).some(Boolean), false);
  push(surface, 0, -60);
  buttons.up.dispatch('pointerdown', { pointerId: 3 });
  assert.equal(Object.values(input).some(Boolean), false);
  controls.setEnabled(true);
  assert.equal(root.hidden, false);
  push(surface, 0, -60);
  assert.equal(input.forward, 1);
});

for (const interruption of ['blur', 'hidden', 'resize']) {
  test(`${interruption} resets all held input and pointer captures`, () => {
    const { controls, window, document, surface, buttons, input } = harness();
    push(surface, 0, -60);
    buttons.up.dispatch('pointerdown', { pointerId: 2 });
    if (interruption === 'hidden') {
      document.hidden = true;
      document.dispatch('visibilitychange');
    } else {
      window.dispatch(interruption);
    }
    assert.equal(Object.values(input).some(Boolean), false);
    assert.equal(controls.stickPointer, null);
    assert.equal(buttons.up.hasPointerCapture(2), false);
  });
}

test('desktop controls stay hidden until a coarse pointer or first touch is available', () => {
  const { document, media, root, surface, input } = harness({ coarse: false });
  assert.equal(root.hidden, true);
  assert.equal(document.body.classList.contains('touch-enabled'), false);
  push(surface, 0, -60);
  assert.equal(input.forward, 0, 'no stick while the controls are not there');
  media.matches = true;
  media.dispatch('change');
  assert.equal(root.hidden, false);
  push(surface, 0, -60);
  assert.equal(input.forward, 1);
  media.matches = false;
  media.dispatch('change');
  assert.equal(root.hidden, true);
  assert.equal(input.forward, 0, 'losing availability clears active controls');
  document.dispatch('pointerdown', { pointerType: 'mouse' });
  assert.equal(root.hidden, true);
  document.dispatch('pointerdown', { pointerType: 'touch' });
  assert.equal(root.hidden, false);
  assert.equal(document.body.classList.contains('touch-enabled'), true);
});

test('availability callback runs after visibility updates and only on an actual change', () => {
  const { controls, document, media, root } = harness({ coarse: false });
  assert.equal(controls.onAvailabilityChange, null);
  const changes = [];
  controls.onAvailabilityChange = (available) => {
    changes.push(available);
    assert.equal(document.body.classList.contains('touch-enabled'), available);
    assert.equal(root.hidden, !available);
  };
  media.dispatch('change');
  assert.deepEqual(changes, []);
  media.matches = true;
  media.dispatch('change');
  media.dispatch('change');
  assert.deepEqual(changes, [true]);
  media.matches = false;
  media.dispatch('change');
  document.dispatch('pointerdown', { pointerType: 'touch' });
  document.dispatch('pointerdown', { pointerType: 'touch' });
  assert.deepEqual(changes, [true, false, true]);
});

test('the tap button (the GTA mode\'s get in / out): first among the actions, fires once on release, hidden until labelled', () => {
  const { ActionRegistry } = loadModule(readFileSync(join(__dirname, '../js/actions.js'), 'utf8'), {});
  const registry = new ActionRegistry();
  const { controls, rows } = harness({ actions: registry });
  let taps = 0;
  const button = controls.addTapButton({ className: 'touch-use', label: 'Get in', icon: '↗', onTap: () => taps++ });
  assert.equal(button.hidden, true);
  button.dispatch('pointerdown');
  button.dispatch('pointerup');
  assert.equal(taps, 0, 'hidden: no tap');
  controls.setTapButton(button, 'Get out', '↙');
  assert.equal(button.hidden, false);
  assert.equal(button.getAttribute('aria-label'), 'Get out');
  assert.equal(rows.primary.children[0], button, 'before the hold buttons');
  button.dispatch('pointerdown');
  assert.equal(taps, 0, 'not on the press');
  button.dispatch('pointerup');
  assert.equal(taps, 1, 'once, on the release');
  button.dispatch('pointerdown');
  button.dispatch('pointercancel');
  assert.equal(taps, 1, 'a cancelled touch does nothing');
  controls.setTapButton(button, null);
  assert.equal(button.hidden, true);
});

test('the register\'s actions become buttons: a hold held, a toggle switched on the press, a tap on the release; a relabelled jump', () => {
  const { ActionRegistry } = loadModule(readFileSync(join(__dirname, '../js/actions.js'), 'utf8'), {});
  const registry = new ActionRegistry();
  let beam = false;
  const log = [];
  registry.layer('vehicle', [
    { id: 'up', kind: 'hold', input: 'up', label: 'Jump', keys: ['Space'], keyboard: false },
    { id: 'highBeam', kind: 'toggle', label: 'High beam', keys: ['KeyL'], icon: 'i-beam', state: () => beam, run: () => { beam = !beam; } },
    { id: 'horn', label: 'Horn', keys: ['KeyB'], icon: 'i-horn', run: () => log.push('horn') },
    { id: 'shovel', kind: 'hold', primary: true, label: 'Shovel', run: (on) => log.push(`shovel:${on}`) }
  ]);
  const { rows, buttons, labels } = harness({ actions: registry });
  assert.equal(labels.up.textContent, 'Jump');
  assert.equal(buttons.up.hidden, false);
  assert.deepEqual(rows.extra.children.map((b) => b.getAttribute('data-action')), ['highBeam', 'horn']);
  assert.deepEqual(rows.primary.children.map((b) => b.getAttribute('data-action') || b.getAttribute('data-touch-action')), ['up', 'down', 'shovel'], 'after the fixed buttons');
  const [beamBtn, hornBtn] = rows.extra.children;
  assert.equal(beamBtn.getAttribute('data-on'), 'false');
  beamBtn.dispatch('pointerdown');
  assert.equal(beam, true, 'a toggle switches on the press');
  assert.equal(beamBtn.getAttribute('data-on'), 'true');
  beamBtn.dispatch('pointerup');
  hornBtn.dispatch('pointerdown');
  assert.deepEqual(log, []);
  hornBtn.dispatch('pointerup');
  assert.deepEqual(log, ['horn']);
  const shovel = rows.primary.children[2];
  shovel.dispatch('pointerdown', { pointerId: 7 });
  assert.deepEqual(log, ['horn', 'shovel:true']);
  shovel.dispatch('pointercancel', { pointerId: 7 });
  assert.deepEqual(log, ['horn', 'shovel:true', 'shovel:false']);
  registry.relabel('up', 'Swing');
  assert.equal(labels.up.textContent, 'Swing');
  assert.equal(buttons.up.getAttribute('aria-label'), 'Swing');
  registry.relabel('up', null);
  assert.equal(buttons.up.hidden, true);
  registry.relabel('down', 'Lower');
  assert.equal(buttons.down.hidden, false, 'shown although the mode has no descend');
  assert.equal(labels.down.textContent, 'Lower');
  registry.relabel('up');
  registry.relabel('down');
  assert.equal(labels.up.textContent, 'Jump');
  assert.equal(buttons.down.hidden, true);
});

test('a stick whose finger never reported its release lets go when the touches say so, or a new finger takes over', () => {
  const { controls, document, surface, input } = harness();
  push(surface, 0, -60);
  assert.equal(input.forward, 1);
  // a camera finger comes and goes, the stick's thumb still down where it last was: it stays held
  document.dispatch('touchend', { touches: [{ target: surface, clientX: 102, clientY: 538 }] });
  assert.equal(input.forward, 1, 'still held while its finger is down');
  // the thumb's pointerup never comes, only the touch list shows it gone (the camera's finger is elsewhere)
  document.dispatch('touchend', { touches: [{ target: surface, clientX: 300, clientY: 300 }] });
  assert.equal(input.forward, 0, 'released');
  assert.equal(controls.stickPointer, null);
  // and with no touch event either: the next finger in the zone is not ignored
  push(surface, 0, -60, 2);
  assert.equal(input.forward, 1);
  push(surface, 0, 60, 3);
  assert.equal(controls.stickPointer, 3);
  assert.equal(input.forward, 0);
  assert.equal(input.backward, 1, 'the new finger steers');
});

test('the game\'s own extras are folded away behind the "more" button, a mission\'s stay in sight; another vehicle folds them again', () => {
  const { ActionRegistry } = loadModule(readFileSync(join(__dirname, '../js/actions.js'), 'utf8'), {});
  const registry = new ActionRegistry();
  let hazard = false;
  registry.layer('vehicle', [
    { id: 'hazard', fold: true, kind: 'toggle', label: 'Hazard', icon: 'i-hazard', state: () => hazard, run: () => { hazard = !hazard; } },
    { id: 'horn', fold: true, label: 'Horn', icon: 'i-horn', run: () => {} },
    { id: 'brake', kind: 'hold', primary: true, label: 'Brake', run: () => {} }
  ]);
  const { controls, rows, more } = harness({ actions: registry, mode: 'car', fold: true });
  assert.equal(more.hidden, false, 'there are extras to unfold');
  assert.equal(rows.extra.hidden, true, 'folded away to begin with');
  assert.equal(rows.pinned.hidden, false, 'the row of the "more" button');
  assert.deepEqual(rows.extra.children.map((b) => b.getAttribute('data-action')), ['hazard', 'horn']);
  assert.equal(rows.primary.children.at(-1).getAttribute('data-action'), 'brake', 'the brake is one of the big buttons');
  more.dispatch('pointerdown');
  assert.equal(rows.extra.hidden, false);
  assert.equal(more.getAttribute('aria-expanded'), 'true');
  rows.extra.children[0].dispatch('pointerdown');
  assert.equal(hazard, true);
  more.dispatch('pointerdown');
  assert.equal(rows.extra.hidden, true);
  assert.equal(more.getAttribute('data-on'), 'true', 'a switch left on shows on the fold');
  // a mission's small button (a crane's hook): never folded, beside the "more" button
  const off = registry.layer('mission:crane', [{ id: 'hook', label: 'Hook', icon: 'i-hook', run: () => {} }], { rank: 10 });
  assert.deepEqual(rows.pinned.children.map((b) => b.getAttribute('data-action')), ['hook']);
  assert.equal(rows.pinned.children[0].hidden, false);
  assert.deepEqual(rows.extra.children.map((b) => b.getAttribute('data-action')), ['hazard', 'horn']);
  assert.equal(rows.extra.hidden, true, 'the game\'s own stay folded');
  off();
  assert.deepEqual(rows.pinned.children, []);
  more.dispatch('pointerdown');
  controls.setMode('snowcat');
  assert.equal(rows.extra.hidden, true, 'folded again in the next vehicle');
  more.dispatch('pointerdown');
  controls.setMode('snowcat');
  assert.equal(rows.extra.hidden, false, 'the same vehicle again (a mission putting the player back) leaves it as it is');
  // a mission whose layer replaces the game's: nothing to unfold, no "more" button
  registry.layer('mission:room', [{ id: 'throw', primary: true, label: 'Throw', run: () => {} }], { replace: true, rank: 10 });
  assert.equal(more.hidden, true);
  assert.equal(rows.pinned.hidden, true);
});

test('a held button lets go when no finger is on it any more', () => {
  const { document, buttons, input } = harness({ mode: 'helicopter' });
  buttons.up.contains = (target) => target === buttons.up;
  buttons.up.dispatch('pointerdown', { pointerId: 2 });
  assert.equal(input.up, 1);
  document.dispatch('touchcancel', { touches: [] });
  assert.equal(input.up, 0);
  assert.equal(buttons.up.getAttribute('aria-pressed'), 'false');
});

test('two rows of three buttons at most: the pedals and a mission\'s own first, the handbrake in reach or not there, getting out always', async () => {
  const { ActionRegistry } = await import('../js/actions.js');
  const rowsOf = (list) => {
    const A = new ActionRegistry();
    A.layer('car', list);
    const h = harness({ mode: 'car', actions: A, fold: true });
    for (const b of Object.values(h.buttons)) b.hidden = true;
    const where = h.controls.arrange(list.map((a) => [a.id, a]), 0), of = (row) => [...where].filter(([, r]) => r === row).map(([id]) => id).sort();
    assert.ok(of('primary').length <= 3 && of('pinned').length + (of('extra').length ? 1 : 0) <= 3);
    return { big: of('primary'), small: of('pinned'), folded: of('extra') };
  };
  const horn = { id: 'horn', fold: true }, gas = { id: 'gas', primary: true }, brake = { id: 'brake', primary: true }, hand = { id: 'handbrake', primary: true }, out = { id: 'touch-use', primary: true, order: -1 }, own = (id) => ({ id });
  assert.deepEqual(rowsOf([gas, brake, hand, out, horn]), { big: ['brake', 'gas', 'handbrake'], small: ['touch-use'], folded: ['horn'] });
  assert.deepEqual(rowsOf([gas, brake, hand, out, horn, own('blue')]), { big: ['brake', 'gas', 'handbrake'], small: ['blue', 'touch-use'], folded: ['horn'] });
  assert.deepEqual(rowsOf([gas, brake, hand, out, horn, own('lift'), own('side')]), { big: ['brake', 'gas', 'touch-use'], small: ['lift', 'side'], folded: ['horn'] }, 'the plough: no handbrake at all, never behind "more"');
  assert.deepEqual(rowsOf([gas, brake, out, own('a'), own('b'), own('c'), own('d')]).small, ['a', 'b']);
  assert.deepEqual(rowsOf([...['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, primary: true })), { id: 'x', primary: true, leave: true }]), { big: ['a', 'b', 'c'], small: ['d', 'x'], folded: ['e', 'f'] }, 'the dance floor: its way out stays');
  assert.deepEqual(rowsOf(['a', 'b', 'c', 'd'].map((id) => ({ id, primary: true }))), { big: ['a', 'b', 'c'], small: ['d'], folded: [] });
});
