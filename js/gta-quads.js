import * as THREE from 'three/webgpu';
import { QUAD_MODEL, createQuad, setQuadLamps } from './quad.js';
import { QUAD } from './missions-data-rural.js';
import { PersonCrowd, PersonRig } from './pedestrians.js';
import { dressRider } from './player-figure.js';

// js/gta-quads.js
// The GTA mode (js/gta.js, js/gta-takeover.js): the quads of the street traffic (js/traffic.js quads) that the player
// takes. Like a taken car, a quad is a body the player's car wears (js/gta-takeover.js setPlayerCarBody({ kind: 'quad',
// quad: { v, paint } }), v the traffic's vehicle): wear() hangs the driven quad (js/quad.js createQuad: body, bars and
// four wheels) on the car, with the quad's size, handling (js/missions-data-rural.js QUAD.drive, the mission's), headlamp
// places and chase camera; the player's figure rides it (PersonRig.ride, the hands following the bars). Got off, it
// stands in the traffic's own draw like a taken car. At night the driven quad's lamps glow (setQuadLamps) and the car's
// two spots shine from its headlamps (car.lightSpec).

export function createQuads({ scene, cm }) {
  const car = cm.entities.car;
  let driven = null, worn = null;
  function drivenQuad() {
    if (driven) return driven;
    const m = createQuad();
    // (the wheels on the car's root, not its sprung chassis, each on a pivot that steers: js/controllers.js updateCar)
    const wheels = m.wheels.map((w) => {
      const steerPivot = new THREE.Group();
      steerPivot.position.copy(w.mesh.position);
      w.mesh.position.set(0, 0, 0);
      steerPivot.add(w.mesh);
      return { steerPivot, tire: w.mesh, isFront: w.front };
    });
    const riderCrowd = new PersonCrowd(1, { farDistance: Infinity });
    for (const mesh of riderCrowd.meshes) scene.add(mesh);
    const rider = { riderCrowd, riderRig: new PersonRig({ seed: 7.7, scale: 1.0, girth: 0.97, hair: 0.1 }) };
    dressRider(cm, rider); // (the player's figure, now and when another is chosen: js/player-figure.js)
    driven = { root: m.group, steer: m.steer, look: m.look, wheels, rider, seat: { ...QUAD_MODEL.seat, steerPivot: QUAD_MODEL.steerPivot, steerAngle: 0 } };
    return driven;
  }
  /** The player's car wears quad q ({ v, paint }): what js/gta-takeover.js gives the car (size, handling, lamps, camera) */
  function wear(q) {
    const d = drivenQuad();
    worn = q;
    d.look.paint.value.setHex(q.paint);
    car.chassisPivot.add(d.root);
    for (const w of d.wheels) car.mesh.add(w.steerPivot);
    return {
      wheels: d.wheels, wheelRadius: QUAD_MODEL.wheelRadius, dims: QUAD_MODEL.dims, drive: QUAD.drive, lightSpec: QUAD_MODEL.lights,
      label: 'Quad', chaseDistance: QUAD_MODEL.chase[0], chaseHeight: QUAD_MODEL.chase[1]
    };
  }
  /** Off the car again (js/gta-takeover.js leaves it standing in the traffic) */
  function unwear() {
    if (!worn) return;
    worn = null;
    driven.root.removeFromParent();
    for (const w of driven.wheels) w.steerPivot.removeFromParent();
    driven.rider.riderCrowd.begin();
    driven.rider.riderCrowd.end();
  }
  function update(active) {
    if (!worn) return;
    const d = driven, riding = active && !car.hidden;
    d.steer.rotation.y = car.steerAngle || 0;
    setQuadLamps(d.look, { night: cm.beamScale || 0, high: !!cm.highBeam, brake: car.carState?.value.x || 0, on: riding });
    d.rider.riderCrowd.begin();
    // (not drawn while the 'pov' camera sits in the rider's head with the instrument before it: js/cockpit.js)
    if (riding && !car.cockpitShown) {
      d.seat.steerAngle = car.steerAngle || 0;
      d.rider.riderRig.ride(d.root, 0, d.seat);
      d.rider.riderCrowd.add(d.rider.riderRig, 0);
    }
    d.rider.riderCrowd.end();
  }
  return { wear, unwear, update, get worn() { return worn; } };
}
