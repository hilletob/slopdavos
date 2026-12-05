import assert from 'node:assert/strict';
import test from 'node:test';
import { controllerPads, headRelative, standardPad, snapTurn, rigPose, SNAP_ANGLE } from '../js/xr-controls.js';
import { detectProfile } from '../js/quality.js';

// js/xr-controls.js: the VR headset's controllers as one standard gamepad, the snap turn and the rig at the eye

const button = (v) => ({ pressed: v > 0.5, value: v });
const gp = ({ trigger = 0, grip = 0, stick = 0, a = 0, b = 0, x = 0, y = 0 } = {}) => ({
  axes: [0, 0, x, y],
  buttons: [button(trigger), button(grip), button(0), button(stick), button(a), button(b)]
});
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg ?? ''} ${a} ≠ ${b}`);

test('the input sources give the left and the right controller; hands without a gamepad are left out', () => {
  const l = gp(), r = gp();
  const pads = controllerPads([{ handedness: 'left', gamepad: l }, { handedness: 'right', gamepad: r }, { handedness: 'left' }, { handedness: 'none', gamepad: gp() }]);
  assert.equal(pads.left, l);
  assert.equal(pads.right, r);
  assert.deepEqual(controllerPads(undefined), { left: null, right: null });
});

test('the two controllers make one standard pad: triggers, A/B/X/Y and the sticks in the pad slots js/gamepad-controls.js reads', () => {
  const pad = standardPad({ left: gp({ trigger: 0.4, a: 1, b: 1, grip: 1, stick: 1, x: 0.5, y: -1 }), right: gp({ trigger: 0.9, a: 1, stick: 1, x: 1 }) });
  assert.equal(pad.mapping, 'standard');
  assert.equal(pad.connected, true);
  assert.equal(pad.buttons.length, 17);
  assert.equal(pad.buttons[0].pressed, true, 'A: jump');
  assert.equal(pad.buttons[1].pressed, false, 'B');
  assert.equal(pad.buttons[2].pressed, true, 'X: get in');
  assert.equal(pad.buttons[14].pressed, true, 'Y: the wing (d-pad left)');
  assert.equal(pad.buttons[6].value, 0.4, 'left trigger: brake');
  assert.equal(pad.buttons[7].value, 0.9, 'right trigger: gas');
  assert.equal(pad.buttons[10].pressed, true, 'left stick press: horn');
  assert.equal(pad.buttons[11].pressed, true, 'right stick press: recenter');
  assert.equal(pad.buttons[15].pressed, true, 'left grip');
  assert.equal(pad.buttons[3].pressed, false, 'no camera cycling in VR');
  assert.deepEqual(pad.axes, [0.5, -1, 0, 0], 'the left stick only; the right one turns the view');
  assert.equal(standardPad({ left: null, right: null }).connected, false);
  const up = standardPad({ left: null, right: gp({ y: -0.9, grip: 1 }) });
  assert.equal(up.buttons[12].pressed, true, 'right stick up: d-pad up (a lever)');
  assert.equal(up.buttons[13].pressed, false);
  assert.equal(up.buttons[3].pressed, true, "right grip: the 'y' slot");
  assert.equal(standardPad({ left: null, right: gp({ y: 0.9 }) }).buttons[13].pressed, true, 'down');
});

test('on foot the left stick walks the way the head looks', () => {
  // looking north (−z): pushed forward walks north, to the right walks east
  let d = headRelative(0, -1, 0, -1);
  near(d.x, 0); near(d.y, -1);
  d = headRelative(1, 0, 0, -1);
  near(d.x, 1); near(d.y, 0);
  // looking east (+x): forward is east, right is south (+z), back is west
  d = headRelative(0, -1, 1, 0);
  near(d.x, 1); near(d.y, 0);
  d = headRelative(1, 0, 1, 0);
  near(d.x, 0); near(d.y, 1);
  d = headRelative(0, 0.5, 2, 0); // (the head's direction needn't be of length 1; the stick's length is kept)
  near(d.x, -0.5); near(d.y, 0);
  // and on the pad's axes: the heading js/controllers.js turns to, atan2(x, y), is the world's direction
  const pad = standardPad({ left: gp({ y: -1 }), right: null }, { fx: 1, fz: 0 });
  near(Math.atan2(pad.axes[0], pad.axes[1]), Math.PI / 2, 'heading east');
});

test('the snap turn steps once per push and waits for the stick to come back', () => {
  const s = { armed: true };
  assert.equal(snapTurn(s, gp({ x: 0.5 })), 0, 'not far enough');
  assert.equal(snapTurn(s, gp({ x: 0.9 })), -SNAP_ANGLE, 'right: yaw down');
  assert.equal(snapTurn(s, gp({ x: 1 })), 0, 'held: no second step');
  assert.equal(snapTurn(s, gp({ x: 0.5 })), 0, 'between: still held');
  assert.equal(snapTurn(s, gp({ x: 0.1 })), 0, 'back in the middle');
  assert.equal(snapTurn(s, gp({ x: -0.8 })), SNAP_ANGLE, 'left');
  assert.equal(snapTurn({ armed: true }, null), 0, 'no controller');
});

test('the rig stands at the eye: on foot with its own yaw, seated turned with the vehicle', () => {
  const entity = { position: { x: 10, y: 1500, z: -20 }, heading: Math.PI / 2 }; // (facing east, +x)
  const foot = rigPose(entity, { forward: 0, eye: 1.68 }, { seated: false, yaw: 0.3 });
  near(foot.x, 10); near(foot.y, 1501.68); near(foot.z, -20); near(foot.yaw, 0.3);
  const seat = rigPose(entity, { forward: 0.55, eye: 1.52 }, { seated: true, yaw: 0 });
  near(seat.x, 10.55); near(seat.y, 1501.52); near(seat.z, -20);
  // the rig's −z (three.js's forward) turned by its yaw looks the way the vehicle heads: +x
  near(-Math.sin(seat.yaw), 1, 'x'); near(-Math.cos(seat.yaw), 0, 'z');
});

test('a VR headset or ?vr picks the quest profile', () => {
  const env = (ua, search = '') => ({ navigator: { userAgent: ua }, location: { search } });
  const quest = 'Mozilla/5.0 (X11; Linux x86_64; Quest 3) AppleWebKit/537.36 (KHTML, like Gecko) OculusBrowser/38.0 Chrome/132.0 VR Safari/537.36';
  assert.equal(detectProfile(env(quest)).name, 'quest');
  assert.equal(detectProfile(env('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', '?vr=1')).name, 'quest');
  assert.equal(detectProfile(env('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', '?vr=0')).name, 'desktop');
  assert.equal(detectProfile(env(quest, '?quality=desktop')).name, 'desktop', '?quality wins');
});
