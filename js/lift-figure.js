import * as THREE from 'three/webgpu';
import { SEAT } from './lift-chairs.js';
import { POSES, Poser } from './mission-people.js';

// js/lift-figure.js
// The player's own figure on a lift (js/lift-rides.js, js/controllers.js setLifts): sitting in the chair with the hands on
// the bar and the feet on its rest, swinging with it, or standing in the cabin; with somebody's skis or board
// (js/ski-theft.js) on the feet in the chair, upright beside it in a cabin.

// Sitting on a chair: the origin where the hips are on the cushion (js/lift-chairs.js riderKit sits there too)
export const CHAIR_SIT = {
  hip: [0, 0.1, -0.02], hipR: [-0.12, 0, 0], spine: [0.16, 0, 0], head: [-0.02, 0, 0],
  hands: [[0.2, 0.33, 0.35], [-0.2, 0.33, 0.35]], elbows: [[0.6, -0.8, -0.3], [-0.6, -0.8, -0.3]],
  feet: [[0.12, -0.33, 0.46], [-0.12, -0.33, 0.46]], feetR: [[-0.1, 0.06, 0], [-0.1, -0.06, 0]], knees: [[0.1, 0.5, 1], [-0.1, 0.5, 1]]
};
const SOLE = 0.09; // m from the ankle to under the boot

export function createLiftFigure(lifts) {
  const seat = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), feet = [new THREE.Vector3(), new THREE.Vector3()], hands = [new THREE.Vector3(), new THREE.Vector3()];
  let poser = { rig: null };
  /** js/controllers.js poseCharacters: (dt, the pedestrian, the manager) */
  return (dt, person, cm) => {
    const at = lifts.seat(), rig = person.rig;
    if (!at) return;
    // (the player's own rig, posed as js/mission-people.js poses anybody)
    if (poser.rig !== rig) poser = Object.assign(Object.create(Poser.prototype), { rig, saved: new Float32Array(rig.pose.length) });
    const { line } = lifts.ride, sits = at.pose === 'sit', shape = sits ? CHAIR_SIT : POSES.stand;
    q.setFromEuler(e.set(at.pitch, at.heading, 0));
    if (sits) { // (the inner seat of the middle: the hanger is on the outside)
      const x = (Math.floor(line.seats / 2) - (line.seats - 1) / 2) * 0.5;
      seat.set(x, SEAT.y, SEAT.z).applyQuaternion(q).add(hands[0].set(at.x, at.y, at.z));
    } else {
      const side = line.kind === 'funicular' ? 0.5 : line.kind === 'tram' ? -0.7 : 0;
      // (waiting for the chair one stands on the snow as anywhere, on skis on top of it)
      const floor = at.pose === 'wait' ? cm.getGroundHeight(at.x, at.z, 'person', at.y) + (cm.snowGear ? 0.24 : 0.08) : at.y - line.drop;
      seat.set(at.pose === 'wait' ? 0 : side, 0, 0).applyQuaternion(q).add(hands[0].set(at.x, floor, at.z));
    }
    Object.assign(rig, { x: seat.x, z: seat.z, yaw: at.heading, speed: 0, gait: 0, run: 0, placed: true });
    poser.strike(shape, seat.x, seat.y, seat.z, q);
    const gear = cm.snowGear;
    if (!gear?.carry) return;
    if (at.hidden) { gear.carry(null); return; }
    if (!sits && at.pose !== 'wait') { gear.carry('stowed', [seat], [seat], q); return; }
    const s = rig.s;
    for (let i = 0; i < 2; i++) {
      feet[i].fromArray(shape.feet[i]).multiplyScalar(s).applyQuaternion(q).add(seat);
      feet[i].y -= SOLE * s;
      hands[i].fromArray(shape.hands[i]).multiplyScalar(s).applyQuaternion(q).add(seat);
    }
    gear.carry(sits ? 'lap' : 'stand', feet, hands, q);
  };
}
