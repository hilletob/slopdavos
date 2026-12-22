// js/xr-controls.js
// The VR headset's two controllers (WebXR, mapping 'xr-standard') as one standard gamepad, so that js/gamepad-controls.js
// drives the game with them as it does with a pad: no second set of rules for the vehicles, the wing or the register's
// actions (js/actions.js PAD_SLOTS). Pure functions (no three.js): js/xr.js reads the input sources each frame.
//
// xr-standard: buttons 0 trigger, 1 grip, 3 stick press, 4 A / X, 5 B / Y; axes 2, 3 the thumbstick.
// What the standard pad gets:
//   left stick       → axes 0/1 (on foot turned into the world's direction the head looks: headRelative)
//   right trigger    → 7 (gas, climb)          left trigger  → 6 (brake / reverse, descend)
//   A (right)        → 0 (jump)                B (right)     → 1 (high beam, searchlight)
//   X (left)         → 2 (get in / out)        Y (left)      → 14 (the wing, a groomer's track setter; d-pad left)
//   left stick press → 10 (horn, L3)           left grip     → 15 (a groomer's tiller, a mission's extra)
//   right stick press→ 11 (recenter)       right grip    → 3 (the 'y' slot: a mission's horn)
//   right stick up / down → 12 / 13 (d-pad: a mission's lever, choices)
// The right stick's sideways push turns the view in steps (snapTurn), handled by js/xr.js.

export const XR_BUTTONS = { trigger: 0, grip: 1, stick: 3, a: 4, b: 5 };
export const SNAP_ANGLE = Math.PI / 6; // 30°
const SNAP_ON = 0.7, SNAP_OFF = 0.35;

const value = (gp, i) => {
  const b = gp?.buttons?.[i];
  if (!b) return 0;
  return Number.isFinite(b.value) ? Math.max(0, Math.min(1, b.value)) : b.pressed ? 1 : 0;
};
const pressed = (gp, i) => !!gp?.buttons?.[i]?.pressed || value(gp, i) > 0.5;
const stickOf = (gp) => {
  const a = gp?.axes || [];
  // (xr-standard puts the thumbstick on 2/3; some runtimes only report two axes)
  const x = a.length >= 4 ? a[2] : a[0], y = a.length >= 4 ? a[3] : a[1];
  return { x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0 };
};

/** The left and right controllers' gamepads out of the session's input sources (hands without a gamepad: none) */
export function controllerPads(inputSources) {
  const pads = { left: null, right: null };
  for (const s of inputSources || []) {
    if (!s?.gamepad || (s.handedness !== 'left' && s.handedness !== 'right')) continue;
    pads[s.handedness] = s.gamepad;
  }
  return pads;
}

/**
 * The stick (x right, y down = pulled back) in the world's frame for a head looking along (fx, fz) on the ground:
 * the direction to walk, as world x and z, its length the stick's. js/controllers.js setStickDirection takes it as
 * its "screen" direction (x, y) = (world x, world z).
 */
export function headRelative(sx, sy, fx, fz) {
  const len = Math.hypot(fx, fz) || 1;
  fx /= len; fz /= len;
  const rx = -fz, rz = fx; // (the right hand side of the way the head looks)
  return { x: fx * -sy + rx * sx, y: fz * -sy + rz * sx };
}

/**
 * One standard gamepad made of the two controllers. `walkDir` (optional, {fx, fz}): the head's direction on the ground,
 * when the left stick is to walk that way rather than to steer.
 */
export function standardPad({ left, right }, walkDir = null) {
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
  const set = (i, gp, j) => { buttons[i] = { pressed: pressed(gp, j), value: value(gp, j) }; };
  set(0, right, XR_BUTTONS.a);
  set(1, right, XR_BUTTONS.b);
  set(2, left, XR_BUTTONS.a);
  set(14, left, XR_BUTTONS.b);
  set(6, left, XR_BUTTONS.trigger);
  set(7, right, XR_BUTTONS.trigger);
  set(10, left, XR_BUTTONS.stick);
  set(11, right, XR_BUTTONS.stick);
  set(15, left, XR_BUTTONS.grip);
  set(3, right, XR_BUTTONS.grip);
  // (the right stick up and down as the d-pad's: a mission's lever, choices, a zoom; sideways it turns the view)
  const ry = stickOf(right).y;
  buttons[12] = { pressed: ry < -0.6, value: ry < -0.6 ? 1 : 0 };
  buttons[13] = { pressed: ry > 0.6, value: ry > 0.6 ? 1 : 0 };
  let { x, y } = stickOf(left);
  if (walkDir) ({ x, y } = headRelative(x, y, walkDir.fx, walkDir.fz));
  return {
    id: 'WebXR controllers',
    index: -1,
    connected: !!(left || right),
    mapping: 'standard',
    axes: [x, y, 0, 0],
    buttons
  };
}

/**
 * The right stick pushed sideways turns the view a step (SNAP_ANGLE) once until it comes back to the middle.
 * `state` keeps whether it is out ({ armed }); returns the yaw to add (radians, positive turns to the left).
 */
export function snapTurn(state, right) {
  const x = stickOf(right).x;
  if (Math.abs(x) < SNAP_OFF) { state.armed = true; return 0; }
  if (!state.armed || Math.abs(x) < SNAP_ON) return 0;
  state.armed = false;
  return x > 0 ? -SNAP_ANGLE : SNAP_ANGLE;
}

/** Whether a button of a controller went down this frame (`state` keeps the last frame's) */
export function buttonEdge(state, key, gp, i) {
  const now = pressed(gp, i), was = !!state[key];
  state[key] = now;
  return now && !was;
}

/**
 * Where the rig (the tracked space's origin) stands and which way it faces, for the followed entity: the eye at the
 * camera preset 'pov''s seat (js/vehicle-specs.js camera.pov: forward of the entity, eye above it). Seated (a vehicle,
 * the wing) the rig turns with the entity; on foot it keeps the player's own yaw, which the snap turns change.
 * Yaw as three.js turns about +y; the entity's heading 0 looks along +z, the rig's yaw 0 along −z.
 */
export function rigPose(entity, pov, { seated, yaw }) {
  const h = entity.heading || 0, fwd = pov?.forward ?? 0.35, eye = pov?.eye ?? 1.68;
  return {
    x: entity.position.x + Math.sin(h) * fwd,
    y: entity.position.y + eye,
    z: entity.position.z + Math.cos(h) * fwd,
    yaw: seated ? h + Math.PI + yaw : yaw
  };
}
