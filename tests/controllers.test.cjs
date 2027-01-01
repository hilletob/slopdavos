const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');
const { flatTerrainImports } = require('./helpers/flat-terrain.cjs');

const source = readFileSync(join(__dirname, '../js/controllers.js'), 'utf8');
// The snow groomer's model module: only its constants are needed here (the builders want three.js)
const snowcat = loadModule(readFileSync(join(__dirname, '../js/snowcat.js'), 'utf8'), {
  imports: { 'three/webgpu': {}, 'three/tsl': {}, 'three/addons/utils/BufferGeometryUtils.js': {}, 'three/addons/geometries/RoundedBoxGeometry.js': {}, './surround-reflections.js': {}, './mission-people.js': {}, './character/baked.js': {}, './quality.js': { QUALITY: {} }, './track-setter.js': require('../js/track-setter.js'), './vehicle-specs.js': require('../js/vehicle-specs.js') }
});

function eventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(listener);
    },
    dispatch(type, event = {}) {
      for (const listener of listeners.get(type) || []) listener(event);
    }
  };
}

function keyboardHarness(nyc = {}) {
  const window = eventTarget();
  const document = { ...eventTarget(), hidden: false };
  const config = {
    streetZ: () => 0,
    isTypingInField: (event) => ['INPUT', 'SELECT'].includes(event.target?.tagName),
    ...nyc
  };
  const { ThirdPersonControllerManager } = loadModule(source, {
    globals: { window, document },
    imports: {
      'three/webgpu': {},
      './city-config.js': config,
      './int-map.js': require('../js/int-map.js'),
      './ring.js': require('../js/ring.js'),
      ...flatTerrainImports,
      './drawn-ground.js': { loadYards() {}, softSnow: () => false, standLift: () => 0 },
      './season.js': { isWinter: () => false },
      'three/addons/utils/BufferGeometryUtils.js': {},
      'three/tsl': {},
      './tsl-materials.js': {},
      './actor-models.js': {},
      './pedestrians.js': {},
      './bicycles.js': {},
      './character/in-game.js': { seenFromInside: () => true },
      './cockpit-specs.js': { upright: (seat) => seat },
      './bike-riders.js': {},
      './player-figure.js': { applyFigure: () => new Promise(() => {}), chosenFigure: () => 'f04' },
      './person-clips.js': { loadPersonClips: () => new Promise(() => {}) },
      './vehicle-lights.js': {},
      './quality.js': { QUALITY: { clusteredLighting: true } },
      './ground-beams.js': {},
      './vw-t3.js': {},
      './landmarks.js': {},
      './snowcat.js': snowcat,
      './track-setter.js': require('../js/track-setter.js'),
      './vehicle-specs.js': require('../js/vehicle-specs.js'),
      './vehicle-dynamics.js': require('../js/vehicle-dynamics.js'), './davos-lake.js': { inLake: () => false, lakeFrozen: () => false }
    }
  });
  // Exercise the production event handlers without constructing the scene's 3D models.
  const controller = Object.create(ThirdPersonControllerManager.prototype);
  controller.keys = Object.fromEntries(['forward', 'backward', 'left', 'right', 'up', 'down'].map((action) => [action, false]));
  controller.bindKeyboard();
  return {
    controller,
    window,
    document,
    key(type, code, tagName = 'BODY') {
      window.dispatch(type, { code, target: { tagName } });
    }
  };
}

test('releasing a movement key after focusing search stops movement', () => {
  const { controller, key } = keyboardHarness();
  key('keydown', 'KeyW');
  assert.equal(controller.keys.forward, true);
  key('keyup', 'KeyW', 'INPUT');
  assert.equal(controller.keys.forward, false);

  key('keydown', 'KeyW', 'INPUT');
  assert.equal(controller.keys.forward, false, 'typing in search does not move the player');
});

test('releasing one movement binding preserves another held binding', () => {
  const { controller, key } = keyboardHarness();
  key('keydown', 'KeyW');
  key('keydown', 'ArrowUp');
  key('keyup', 'ArrowUp');
  assert.equal(controller.keys.forward, true);
  key('keyup', 'KeyW');
  assert.equal(controller.keys.forward, false);
});

test('either jump binding stays active until both are released', () => {
  const { controller, key } = keyboardHarness();
  key('keydown', 'Space');
  key('keydown', 'KeyE');
  key('keyup', 'Space');
  assert.equal(controller.keys.up, true);
  key('keyup', 'KeyE');
  assert.equal(controller.keys.up, false);
});

test('keyboard and touch input remain active independently', () => {
  const { controller, key } = keyboardHarness();
  controller.setTouchInput('forward', 0.35);
  assert.equal(controller.keys.forward, 0.35);
  key('keydown', 'KeyW');
  assert.equal(controller.keys.forward, true);
  controller.setTouchInput('forward', 0.6);
  assert.equal(controller.keys.forward, true);
  key('keyup', 'KeyW');
  assert.equal(controller.keys.forward, 0.6);
  controller.setTouchInput('forward', 0);
  assert.equal(controller.keys.forward, false);
});

test('clearing touch input preserves held keyboard controls', () => {
  const { controller, key } = keyboardHarness();
  key('keydown', 'KeyW');
  controller.setTouchInput('forward', 0.4);
  controller.setTouchInput('left', 0.7);
  controller.setTouchInput('up', true);
  controller.clearTouchInput();
  assert.equal(controller.keys.forward, true);
  assert.equal(controller.keys.left, false);
  assert.equal(controller.keys.up, false);
  key('keyup', 'KeyW');
  assert.equal(controller.keys.forward, false);
});

test('touch strengths are clamped and unknown actions are ignored', () => {
  const { controller } = keyboardHarness();
  controller.setTouchInput('forward', 2);
  controller.setTouchInput('left', -0.5);
  controller.setTouchInput('up', true);
  controller.setTouchInput('unknown', 1);
  assert.equal(controller.keys.forward, 1);
  assert.equal(controller.keys.left, false);
  assert.equal(controller.keys.up, true);
  assert.equal(Object.hasOwn(controller.keys, 'unknown'), false);
});

for (const interruption of ['blur', 'hidden', 'reset']) {
  test(`${interruption} clears held controls and their physical key state`, () => {
    const { controller, window, document, key } = keyboardHarness();
    key('keydown', 'KeyW');
    key('keydown', 'KeyA');
    key('keydown', 'Space');
    key('keydown', 'KeyE');
    controller.setTouchInput('forward', 0.4);
    controller.setTouchInput('backward', 0.8);
    controller.setTouchInput('down', true);
    if (interruption === 'blur') {
      window.dispatch('blur');
    } else if (interruption === 'hidden') {
      document.hidden = true;
      document.dispatch('visibilitychange');
    } else {
      controller.resetInput();
    }
    assert.equal(Object.values(controller.keys).some(Boolean), false);

    // A fresh use of the alias must not revive the old key whose keyup was lost.
    key('keydown', 'ArrowUp');
    key('keyup', 'ArrowUp');
    assert.equal(controller.keys.forward, false);
  });
}

function advanceWithTouch(mode, strength, reverse) {
  const { controller } = keyboardHarness();
  const entity = { position: { x: 0, y: 0, z: 0 }, heading: 0, speed: 0 };
  if (mode === 'Person') Object.assign(entity, { verticalVel: 0 });
  if (mode === 'Car') Object.assign(entity, {
    vx: 0, vz: 0, angularVel: 0, steerAngle: 0, pitchVel: 0, rollVel: 0, heaveVel: 0, heaveY: 0, wheelSpin: 0,
    chassisPivot: { rotation: { x: 0, z: 0 }, position: { y: 0 } }, wheels: []
  });
  if (mode === 'Cyclist' || mode === 'CargoBike') Object.assign(entity, {
    leanAngle: 0, leanPivot: { rotation: { z: 0 } },
    frontWheel: { rotation: { x: 0 } }, rearWheel: { rotation: { x: 0 } },
    frontWheelRadius: mode === 'CargoBike' ? 0.248 : 0.35, rearWheelRadius: mode === 'CargoBike' ? 0.332 : 0.35,
    ...(mode === 'CargoBike' ? {
      frontSteerPivot: { rotation: { y: 0 } }, handlebarPivot: { rotation: { y: 0 } },
      bikeFrame: { steerPivot: { x: 0, z: 0 }, steerAngle: 0 }
    } : {}),
    pedalPhase: 0, crankPivot: { rotation: { x: 0 } }, pedals: []
  });
  if (mode === 'Helicopter') Object.assign(entity, {
    verticalSpeed: 0, pitchAngle: 0, rollAngle: 0,
    tiltPivot: { rotation: { x: 0, z: 0 }, position: { y: 0 } }
  });
  controller.entities = { [mode.toLowerCase()]: entity };
  controller.getGroundHeight = () => 0;
  controller.resolveHorizontalCollision = () => {};
  controller.setTouchInput(reverse ? 'backward' : 'forward', strength);
  controller.setTouchInput(reverse ? 'right' : 'left', strength);
  if (mode === 'Helicopter') controller.setTouchInput(reverse ? 'down' : 'up', strength);
  if (mode === 'Cyclist' || mode === 'CargoBike') controller.updateCyclist(0.1, entity, mode === 'CargoBike' ? 'cargobike' : 'cyclist');
  else controller[`update${mode}`](0.1, 0);
  return entity;
}

for (const mode of ['Person', 'Car', 'Cyclist', 'CargoBike', 'Helicopter']) {
  test(`analog ${mode.toLowerCase()} input proportionally scales movement and turning`, () => {
    for (const reverse of [false, true]) {
      const full = advanceWithTouch(mode, 1, reverse);
      const partial = advanceWithTouch(mode, 0.4, reverse);
      if (mode === 'Car') {
        assert.equal(Math.sign(partial.speed), Math.sign(full.speed));
        assert.ok(Math.abs(partial.speed) > 0 && Math.abs(partial.speed) < Math.abs(full.speed), 'partial throttle moves more slowly');
        assert.equal(Math.sign(partial.steerAngle), Math.sign(full.steerAngle));
        assert.ok(Math.abs(partial.steerAngle) > 0 && Math.abs(partial.steerAngle) < Math.abs(full.steerAngle), 'partial steering turns less');
        continue;
      }
      assert.ok(Math.abs(partial.speed - full.speed * 0.4) < 1e-10, 'movement should scale with joystick strength');
      // (the turn follows the stick through the response curve, js/controllers.js STEER_CURVE: finer near the centre)
      assert.ok(Math.abs(partial.heading - full.heading * 0.4 ** 1.5) < 1e-10, 'turning should follow the joystick through the response curve');
      if (mode === 'Helicopter') {
        assert.ok(Math.abs(partial.verticalSpeed - full.verticalSpeed * 0.4) < 1e-10);
      }
    }
  });
}

test('cargo bike wheels spin for their own radii and steering moves the fork, bars and rider grip target together', () => {
  const { controller } = keyboardHarness();
  const makeBike = (type, frontWheelRadius, rearWheelRadius, steer = false) => ({
    type,
    position: { x: 0, y: 0, z: 0 }, heading: 0, speed: 0, leanAngle: 0,
    leanPivot: { rotation: { z: 0 } },
    frontWheel: { rotation: { x: 0 } }, rearWheel: { rotation: { x: 0 } },
    frontWheelRadius, rearWheelRadius,
    ...(steer ? {
      frontSteerPivot: { rotation: { y: 0 } }, handlebarPivot: { rotation: { y: 0 } },
      bikeFrame: { steerPivot: { x: 0, z: 0 }, steerAngle: 0 }
    } : {}),
    pedalPhase: 0,
    crankPivot: { rotation: { x: 0 } }, pedals: []
  });
  const cyclist = makeBike('cyclist', 0.35, 0.35);
  const cargoBike = makeBike('cargobike', 0.248, 0.332, true);
  controller.entities = { cyclist, cargobike: cargoBike };
  controller.getGroundHeight = () => 0;
  controller.resolveHorizontalCollision = () => {};
  controller.keys.forward = true;
  controller.keys.left = true;
  controller.setMode('cyclist');
  assert.equal(controller.getActiveEntity(), cyclist);
  controller.updateCyclist(0.1, cyclist, 'cyclist');
  const cyclistDistance = cyclist.speed * 0.1;
  assert.ok(Math.abs(cyclist.frontWheel.rotation.x - cyclistDistance / 0.35) < 1e-10);
  assert.ok(Math.abs(cyclist.rearWheel.rotation.x - cyclistDistance / 0.35) < 1e-10);

  controller.setMode('cargobike');
  assert.equal(controller.getActiveEntity(), cargoBike);
  controller.updateCyclist(0.1, cargoBike, 'cargobike');
  const distance = cargoBike.speed * 0.1;
  assert.ok(Math.abs(cargoBike.frontWheel.rotation.x - distance / cargoBike.frontWheelRadius) < 1e-10);
  assert.ok(Math.abs(cargoBike.rearWheel.rotation.x - distance / cargoBike.rearWheelRadius) < 1e-10);
  assert.ok(cargoBike.frontWheel.rotation.x > cargoBike.rearWheel.rotation.x, 'the smaller front wheel turns farther over the same distance');
  // (a held key eases the steering in: after these 0.2 s part of the lock, the fork, bars and grips together)
  const lock = 0.34 * controller.steer;
  assert.ok(controller.steer > 0 && controller.steer < 1, 'a key held for a moment steers part of the way');
  assert.equal(cargoBike.frontSteerPivot.rotation.y, lock);
  assert.equal(cargoBike.handlebarPivot.rotation.y, lock);
  assert.equal(cargoBike.bikeFrame.steerAngle, lock);
  assert.equal(cyclist.frontWheel.rotation.x, cyclistDistance / 0.35, 'switching bikes leaves the parked cyclist state intact');
});

function carDynamicsHarness(motion = {}) {
  const { controller } = keyboardHarness();
  const car = {
    type: 'car', position: { x: 0, y: 0, z: 0 }, heading: 0, speed: 0,
    vx: 0, vz: 0, angularVel: 0, steerAngle: 0, pitchVel: 0, rollVel: 0, heaveVel: 0, heaveY: 0, wheelSpin: 0,
    chassisPivot: { rotation: { x: 0, z: 0 }, position: { y: 0 } }, wheels: [],
    carState: { value: { x: 0, w: 0 } },
    ...motion
  };
  controller.entities = { car };
  controller.getGroundHeight = () => 0;
  controller.resolveHorizontalCollision = () => {};
  return {
    controller, car,
    advance(seconds, hz = 60) {
      for (let i = 0; i < Math.round(seconds * hz); i++) controller.updateCar(1 / hz);
    }
  };
}

function carVelocity(car) {
  return [Math.sin(car.heading) * car.speed + car.vx, Math.cos(car.heading) * car.speed + car.vz];
}

// The open world's forces (freePhysics): the T3 from 80 km/h, the ground under it `ground(t)`
function slide(ground, { handbrake = false } = {}) {
  const { groundOf } = require('../js/vehicle-dynamics.js');
  const h = carDynamicsHarness({ speed: 22, dynamics: 't3' });
  let t = 0, over = 0;
  h.controller.freePhysics = () => true;
  h.controller.slopeHeight = () => 0;
  h.controller.groundUnder = (x, z, out) => groundOf(ground(t), {}, out);
  h.controller.onRollover = () => { over++; };
  h.controller.keys.left = true;
  for (; t < 4; t += 1 / 60) { h.controller.handbrakeOn = handbrake && t > 0.3 && t < 2; h.controller.updateCar(1 / 60); }
  return over;
}
test('a van stays on its wheels in a bend and in a slide on the road, thrown sideways into the meadow it goes over', () => {
  assert.equal(slide(() => 'road'), 0);
  assert.equal(slide(() => 'road', { handbrake: true }), 0);
  assert.equal(slide((t) => (t > 1 ? 'grass' : 'road'), { handbrake: true }), 1);
});

test('car accelerates gradually to full speed and preserves coasting and braking', () => {
  const acceleration = carDynamicsHarness();
  acceleration.controller.keys.forward = true;
  acceleration.advance(4);
  assert.ok(Math.abs(acceleration.car.speed * 3.6 - 60) < 1, 'reach city speeds gradually');
  acceleration.advance(5);
  assert.ok(acceleration.car.speed > 26 && acceleration.car.speed < 28, 'acceleration tapers at higher speeds');
  acceleration.advance(25);
  assert.equal(acceleration.car.speed, 36, 'holding the accelerator reaches the full top speed');

  const coasting = carDynamicsHarness({ speed: 50 / 3.6 });
  coasting.advance(5);
  assert.ok(Math.abs(coasting.car.speed * 3.6 - 33.07) < 0.2, 'keep the existing accelerator-release resistance');

  const braking = carDynamicsHarness({ speed: 50 / 3.6 });
  braking.controller.keys.backward = true;
  braking.advance(1.5);
  assert.ok(braking.car.speed >= 0 && braking.car.speed < 0.2, 'braking reaches a stop without reversing early');
  assert.ok(braking.car.position.z > 9.8 && braking.car.position.z < 10.6, 'preserve the roughly ten-metre stopping distance');
});

test('car steering follows speed and reverses direction when backing up', () => {
  const slow = carDynamicsHarness({ speed: 5 });
  const fast = carDynamicsHarness({ speed: 25 });
  const reverse = carDynamicsHarness({ speed: -5 });
  const stopped = carDynamicsHarness();
  for (const sim of [slow, fast, reverse, stopped]) {
    sim.controller.keys.left = true;
    sim.advance(1);
  }
  assert.ok(slow.car.heading > fast.car.heading && fast.car.heading > 0, 'fast steering follows a wider arc');
  assert.ok(fast.car.steerAngle < slow.car.steerAngle / 3, 'reduce steering lock at speed');
  assert.ok(Math.abs(fast.car.angularVel * fast.car.speed) < 9.5, 'high-speed turning stays within road-tire grip');
  assert.ok(reverse.car.heading < 0, 'the same steering input turns the opposite way in reverse');
  assert.ok(Math.abs(reverse.car.heading + slow.car.heading) < 0.05, 'forward and reverse steering remain symmetric');
  assert.equal(stopped.car.heading, 0, 'steering alone cannot rotate a stationary car');
  assert.equal(stopped.car.speed, 0);
});

test('car changes direction after braking with residual turning and sideways motion', () => {
  for (const direction of [-1, 1]) {
    for (const hz of [30, 60, 120]) {
      const sim = carDynamicsHarness({ speed: -direction * 10, angularVel: direction });
      sim.controller.keys[direction > 0 ? 'forward' : 'backward'] = true;
      sim.controller.keys.left = true;
      sim.advance(3, hz);
      assert.ok(sim.car.speed * direction > 5, 'holding the new direction must release the brakes and drive away');
    }
  }
});

test('player brake and reverse lamps follow braking and backward travel', () => {
  for (const [speed, input, brake, reverse] of [
    [0, null, 0, 0], [5, null, 0, 0], [5, 'forward', 0, 0], [5, 'backward', 1, 0],
    [-5, null, 0, 1], [-5, 'backward', 0, 1], [-5, 'forward', 1, 1]
  ]) {
    const sim = carDynamicsHarness({ speed });
    if (input) sim.controller.keys[input] = true;
    sim.advance(1 / 60);
    assert.equal(sim.car.carState.value.x, brake, `brake at speed ${speed}, input ${input}`);
    assert.equal(sim.car.carState.value.w, reverse, `reverse at speed ${speed}, input ${input}`);
    sim.controller.entities.person = {};
    sim.controller.setMode('person');
    assert.equal(sim.car.carState.value.x, 0, 'leaving the car releases its brake lights');
    assert.equal(sim.car.carState.value.w, 0, 'the parked car no longer shows reverse lights');
  }
});

test('releasing car steering settles smoothly and suspension leans outward', () => {
  const sim = carDynamicsHarness({ speed: 15 });
  sim.controller.keys.left = true;
  sim.advance(2);
  const turning = sim.car.angularVel;
  assert.ok(sim.car.chassisPivot.rotation.z > 0, 'the body rolls away from the turn');
  sim.controller.keys.left = false;
  sim.advance(1 / 60);
  assert.ok(sim.car.angularVel > 0, 'steering release does not snap away the existing yaw');
  sim.advance(1.5);
  assert.ok(Math.abs(sim.car.angularVel) < Math.abs(turning) * 0.1, 'yaw settles after the wheel recenters');
  assert.ok(Math.abs(sim.car.steerAngle) < 0.001);
});

test('hard braking reduces steering grip without counting air resistance as tire force', () => {
  const braking = carDynamicsHarness({ speed: 35 });
  const coasting = carDynamicsHarness({ speed: 35 });
  braking.controller.keys.backward = true;
  for (const sim of [braking, coasting]) {
    sim.controller.keys.left = true;
    sim.advance(0.3);
  }
  assert.ok(braking.car.angularVel > 0.01, 'some steering remains available under hard braking');
  assert.ok(braking.car.angularVel < coasting.car.angularVel, 'braking consumes part of the tire grip budget');
});

test('sustained car turns produce bounded slip that recovers with countersteering', () => {
  for (const speed of [5, 15, 25]) {
    const sim = carDynamicsHarness({ speed });
    sim.controller.keys.forward = true;
    sim.controller.keys.left = true;
    let peakSlip = 0;
    for (let i = 0; i < 900; i++) {
      sim.controller.updateCar(1 / 60);
      const slip = Math.atan2(Math.hypot(sim.car.vx, sim.car.vz), Math.abs(sim.car.speed));
      peakSlip = Math.max(peakSlip, slip);
      assert.ok(sim.car.speed > 4, 'holding a turn does not spin the car to a stop');
    }
    assert.ok(peakSlip > 0.08 && peakSlip < 0.27, 'hard turns allow a modest slide without a growing spin');

    sim.controller.keys.left = false;
    sim.controller.keys.right = true;
    sim.advance(0.5);
    assert.ok(sim.car.angularVel < 0, 'countersteering brings yaw back under control');
    sim.controller.keys.right = false;
    sim.controller.keys.forward = false;
    sim.advance(2);
    assert.ok(Math.hypot(sim.car.vx, sim.car.vz) < 0.05, 'the slide settles after steering is released');
  }
});

test('car collision momentum is retained and sideways motion settles through grip', () => {
  const forward = carDynamicsHarness({ vz: 8 });
  forward.advance(0.1);
  assert.ok(carVelocity(forward.car)[1] > 7.7, 'a forward impact becomes rolling motion instead of disappearing');
  assert.ok(forward.car.speed > 7.7, 'longitudinal momentum reaches the signed speed used by other systems');

  const sideways = carDynamicsHarness({ vx: 8 });
  sideways.advance(0.1);
  assert.ok(carVelocity(sideways.car)[0] > 6.9, 'tire grip cannot remove a sideways impact instantly');
  sideways.advance(2);
  assert.ok(Math.abs(carVelocity(sideways.car)[0]) < 0.1, 'sideways velocity eventually settles');
});

test('unpowered car steering and collision recovery never add translational energy', () => {
  const sim = carDynamicsHarness({ speed: 20, vx: 3, angularVel: 1 });
  sim.controller.keys.left = true;
  let speed = Math.hypot(...carVelocity(sim.car));
  for (let i = 0; i < 240; i++) {
    sim.controller.updateCar(1 / 60);
    const next = Math.hypot(...carVelocity(sim.car));
    assert.ok(Number.isFinite(next) && next <= speed + 1e-9, 'steering and grip may redirect or dissipate momentum, but cannot create it');
    speed = next;
  }
});

test('car turning and impact recovery agree across 30, 60 and 120 Hz', () => {
  const results = [30, 60, 120].map((hz) => {
    const sim = carDynamicsHarness({ speed: 15, vx: 2, angularVel: 0.5 });
    sim.controller.keys.left = 0.6;
    sim.controller.keys.forward = 0.5;
    sim.advance(2, hz);
    sim.controller.keys.left = false;
    sim.controller.keys.forward = false;
    sim.advance(1, hz);
    return sim.car;
  });
  for (const car of results.slice(0, 2)) {
    const reference = results[2];
    assert.ok(Math.hypot(car.position.x - reference.position.x, car.position.z - reference.position.z) < 0.1, 'path differs by less than ten centimetres');
    assert.ok(Math.abs(car.heading - reference.heading) < 0.01);
    assert.ok(Math.abs(car.speed - reference.speed) < 0.05);
    assert.ok(Math.abs(car.chassisPivot.rotation.z - reference.chassisPivot.rotation.z) < 0.01);
  }
});

function teleportHarness(mode, colliders = [], shore = () => ({ westX: -500, eastX: 500 })) {
  const harness = keyboardHarness({
    CENTRAL_PARK_BOUNDS: { minX: 1000, maxX: 1100, minZ: 1000, maxZ: 1100 },
    clampToMap: (x, z, inset = 0) => { const { westX, eastX } = shore(z); return { x: Math.max(westX + inset, Math.min(eastX - inset, x)), z: Math.max(-500 + inset, Math.min(500 - inset, z)) }; },
    blockAt: () => null
  });
  const { controller } = harness;
  const position = (x = 0, y = 0, z = 0) => ({ x, y, z, copy(p) { this.x = p.x; this.y = p.y; this.z = p.z; } });
  const pivot = () => ({ position: position(), rotation: { x: 0.1, y: 0, z: -0.2 } });
  const chase = { person: [4.3, 1.95], car: [6.9, 2.12], cyclist: [4.8, 2.05], cargobike: [6.2, 2.35], helicopter: [11.4, 3.3], snowcat: [10.5, 3.6] };
  const ent = {
    type: mode, chaseDistance: chase[mode][0], chaseHeight: chase[mode][1],
    position: position(400, mode === 'helicopter' ? 120 : 0, 400), heading: 1, speed: 20,
    mesh: pivot(),
    verticalVel: 5, vx: 3, vz: -4, angularVel: 2, steerAngle: 0.4,
    pitchVel: 3, rollVel: 4, heaveY: 0.1, heaveVel: 2, chassisPivot: pivot(),
    lastCollisionSpark: { speed: 5 }, carState: { value: { x: 1, w: 1 } }, wheelSpin: 1,
    wheels: [{ isFront: true, steerPivot: { rotation: { y: 0.4 } }, tire: { rotation: { x: 0 } } }],
    leanAngle: 0.3, leanPivot: pivot(), pedalPhase: 0.7,
    frontWheel: { rotation: { x: 0 } }, rearWheel: { rotation: { x: 0 } },
    crankPivot: { rotation: { x: 0 } }, pedals: [],
    verticalSpeed: -8, pitchAngle: 0.2, rollAngle: -0.2, tiltPivot: pivot(),
    rig: { reset(...args) { this.resetArgs = args; } },
    crowd: { begin() {}, add() {}, end() {} }
  };
  controller.activeMode = mode;
  controller.entities = { [mode]: ent };
  controller.colliders = colliders;
  controller._colliderCells = null;
  controller.getGroundHeight = (x, z, mode) => mode === 'person' ? (x < 0 ? 1.24 : 0.22) : 0;
  return { ...harness, ent };
}

test('the snowcat turns on the spot and crawls at no more than 25 km/h', () => {
  const { controller, ent, key } = teleportHarness('snowcat');
  Object.assign(ent, { position: { x: 0, y: 0, z: 0 }, heading: 0, speed: 0, turnRate: 0, trackPhases: [{ value: 0 }, { value: 0 }] });
  key('keydown', 'KeyA');
  for (let i = 0; i < 20; i++) controller.updateSnowcat(0.05);
  assert.ok(ent.heading > 0.5, `turned ${ent.heading.toFixed(2)} rad at a standstill`);
  assert.ok(Math.hypot(ent.position.x, ent.position.z) < 0.01, 'without moving');
  assert.ok(ent.trackPhases[0].value * ent.trackPhases[1].value < 0, 'the two tracks run in opposite directions');
  key('keyup', 'KeyA');
  key('keydown', 'KeyW');
  for (let i = 0; i < 200; i++) controller.updateSnowcat(0.05);
  assert.ok(ent.speed > 6 && ent.speed <= 6.95, `${(ent.speed * 3.6).toFixed(1)} km/h`);
});

test('a parked snow groomer is solid for the van and the pedestrian, and the driven one stops at the parked van', () => {
  const { controller, ent: car } = teleportHarness('car');
  const cat = teleportHarness('snowcat').ent;
  controller.entities.snowcat = cat;
  Object.assign(cat.position, { x: 0, y: 0, z: 0 });
  cat.heading = 0;
  Object.assign(car, { position: { x: 0.5, y: 0, z: 5 }, heading: 0, speed: -3, vx: 0, vz: 0 });
  controller.resolveHorizontalCollision(car.position, 1.35, car);
  assert.ok(car.position.z >= snowcat.SNOWCAT_MODEL.halfL + 2.33 - 1e-6, `the van backed into the groomer's blade and stops there (z ${car.position.z.toFixed(2)})`);

  const person = teleportHarness('person').ent;
  controller.entities.person = person;
  controller.activeMode = 'person';
  Object.assign(person.position, { x: 1.9, y: 0, z: 0 });
  controller.resolveHorizontalCollision(person.position, 0.48, null, person);
  assert.ok(person.position.x >= snowcat.SNOWCAT_MODEL.halfW + 0.48 - 1e-6, 'nor can one walk through its tracks');

  // The other way round: driven, the groomer is held off the parked van
  controller.activeMode = 'snowcat';
  Object.assign(car.position, { x: 0, y: 0, z: 7 });
  cat.position.z = 2;
  controller.resolveHorizontalCollision(cat.position, 2, null, cat);
  assert.ok(cat.position.z <= 7 - 2.33 - snowcat.SNOWCAT_MODEL.halfL + 1e-6, `the groomer stops at the van (z ${cat.position.z.toFixed(2)})`);
  car.position.y = 30; // high above (on a bridge deck): no contact
  cat.position.z = 2;
  controller.resolveHorizontalCollision(cat.position, 2, null, cat);
  assert.equal(cat.position.z, 2);
});

test('the driven snow groomer stops at tree trunks, other players pass them', () => {
  const { controller, ent: cat } = teleportHarness('snowcat');
  assert.equal(controller.setTrees([{ x: 0, z: 4, scale: 1 }, { x: 40, z: 40, scale: 0.2 }, { x: NaN, z: 0 }]), 1);
  Object.assign(cat.position, { x: 0, y: 0, z: 0 });
  cat.heading = 0;
  controller.resolveHorizontalCollision(cat.position, 2, null, cat);
  assert.ok(cat.position.z <= 4 - 0.35 - snowcat.SNOWCAT_MODEL.halfL + 1e-6, `pushed back off the trunk (z ${cat.position.z.toFixed(2)})`);
  const bike = teleportHarness('cyclist').ent;
  controller.entities.cyclist = bike;
  controller.activeMode = 'cyclist';
  Object.assign(bike.position, { x: 0, y: 0, z: 30 });
  const before = { ...bike.position };
  controller.resolveHorizontalCollision(bike.position, 0.65, null, bike);
  assert.deepEqual([bike.position.x, bike.position.z], [before.x, before.z]);
});

test('lamp and sign posts stop the walker and a crawling van, a vehicle at speed knocks them over and is braked', () => {
  const { controller, ent: car } = teleportHarness('car');
  const fallen = [];
  const set = { fall(post, dx, dz) { fallen.push({ i: post.i, dx, dz }); } };
  // (a post 2.5 m ahead of the van's nose at z = 0, one far off, two invalid)
  const posts = [{ x: 0, z: 2.5, r: 0.2, set, i: 7 }, { x: 0.3, z: 2.5, r: 0.2, set, i: 8 }, { x: 200, z: 200, r: 0.2, set, i: 9 },
    { x: NaN, z: 1, r: 0.2, set, i: 1 }, { x: 0, z: 1, r: 0.2, i: 2 }];
  assert.equal(controller.setKnockablePosts(posts), 3);
  const impacts = [];
  controller.setCollisionListener((e) => impacts.push({ ...e }));

  // Crawling up to it: held off (a plain contact), nothing falls
  Object.assign(car, { position: { x: 0, y: 0, z: 0 }, heading: 0, speed: 1, vx: 0, vz: 0, pitchVel: 0, heaveVel: 0, rollVel: 0 });
  controller.resolveHorizontalCollision(car.position, 1.35, car);
  assert.ok(car.position.z < 2.5 - 0.2 - 2.33 + 1e-6, `the van stops at the post (z ${car.position.z.toFixed(2)})`);
  assert.equal(fallen.length, 0);
  assert.equal(posts[0].fallen, undefined);
  assert.deepEqual(impacts.map((e) => e.kind), ['building']);
  impacts.length = 0;

  // At speed: both posts in its path go down in the direction of travel, the van loses 40 % of its speed, jolts, and isn't pushed back
  Object.assign(car, { position: { x: 0, y: 0, z: 0 }, heading: 0, speed: 10, vx: 0, vz: 0, pitchVel: 0, heaveVel: 0, rollVel: 0 });
  controller.resolveHorizontalCollision(car.position, 1.35, car);
  assert.deepEqual(fallen.map((f) => f.i).sort(), [7, 8]);
  assert.ok(Math.abs(fallen[0].dx) < 1e-9 && Math.abs(fallen[0].dz - 1) < 1e-9, 'it falls along the heading');
  assert.ok(posts[0].fallen && posts[1].fallen);
  assert.ok(Math.abs(car.speed - 10 * 0.36) < 1e-9, `braked twice to ${car.speed.toFixed(2)} m/s`);
  assert.deepEqual([car.position.x, car.position.z], [0, 0], 'the van drives on over it');
  assert.ok(car.pitchVel < 0 && car.heaveVel > 0, 'with a jolt');
  assert.equal(impacts.length, 2);
  assert.equal(impacts[0].kind, 'post');
  assert.equal(impacts[0].b, posts[0]);
  assert.ok(impacts[0].speed > 5, 'loud enough for the crash sound');

  // Fallen, it is driven over without a second thought
  Object.assign(car, { position: { x: 0, y: 0, z: 0 }, speed: 1 });
  controller.resolveHorizontalCollision(car.position, 1.35, car);
  assert.equal(car.position.z, 0);
  assert.equal(fallen.length, 2);

  // The walker is held off a standing post, the cyclist at speed fells it
  const standing = { x: 10, z: 0.6, r: 0.2, set, i: 3 };
  controller.setKnockablePosts([standing]);
  const person = teleportHarness('person').ent;
  controller.entities.person = person;
  controller.activeMode = 'person';
  Object.assign(person.position, { x: 10, y: 0, z: 0 });
  person.speed = 3;
  controller.resolveHorizontalCollision(person.position, 0.48, null, person);
  assert.ok(person.position.z <= 0.6 - 0.2 - 0.48 + 1e-6, `the walker stops at the post (z ${person.position.z.toFixed(2)})`);
  assert.equal(standing.fallen, undefined);
  const bike = teleportHarness('cyclist').ent;
  controller.entities.cyclist = bike;
  controller.activeMode = 'cyclist';
  Object.assign(bike, { position: { x: 10, y: 0, z: 0 }, heading: 0, speed: 6, leanAngle: 0 });
  controller.resolveHorizontalCollision(bike.position, 0.65, null, bike);
  assert.equal(standing.fallen, true);
  assert.ok(Math.abs(bike.speed - 3.6) < 1e-9, 'the bike is braked too');
  assert.deepEqual([bike.position.x, bike.position.z], [10, 0]);
});

test('toggleBeacon switches the groomer\'s beacon (K, js/actions.js); parked it is a traffic body, driven it is not', () => {
  const { controller, ent: cat } = teleportHarness('snowcat');
  const uniform = (value) => ({ value });
  const vec = () => ({ set(...v) { this.v = v; } });
  Object.assign(cat, {
    beaconOn: true, beaconAngle: 0, heading: 0.5, position: { x: 12, y: 1, z: -7 },
    beacon: { on: uniform(1), dir: { value: vec() }, world: { value: vec() } },
    trackPhases: [uniform(0), uniform(0)], model: { rolled: 0, rollWheels() { this.rolled++; } }
  });
  assert.equal(controller.toggleBeacon(), false);
  assert.equal(cat.beaconOn, false);
  controller.animateSnowcat(1.3);
  assert.equal(cat.beacon.on.value, 0, 'the dome and its glow go dark');
  assert.equal(controller.snowcatTrafficBody.x, 1e7, 'driven, the groomer is the player for the traffic');
  assert.equal(controller.toggleBeacon(), true);
  controller.activeMode = 'car';
  controller.animateSnowcat(0.1);
  assert.equal(cat.beacon.on.value, 1);
  const a = 0.1 * 1.6 * Math.PI * 2;
  assert.ok(Math.abs(cat.beacon.world.value.v[0] - Math.sin(0.5 + a)) < 1e-9, 'the beam turns with the groomer and its reflector');
  const body = controller.snowcatTrafficBody;
  assert.deepEqual([body.x, body.z, body.halfW, body.halfL], [12, -7, snowcat.SNOWCAT_MODEL.halfW, snowcat.SNOWCAT_MODEL.halfL]);
  assert.ok(Math.abs(body.sin - Math.sin(0.5)) < 1e-9);
  cat.trackPhases[0].value = -0.4;
  controller.animateSnowcat(0.2);
  assert.ok(cat.model.rolled >= 1, 'the road wheels roll with the belts');
});

test('in the RhB mode the player is bound to the rails: W and S go to the train, the entity rides in its cab', () => {
  const { controller, key } = teleportHarness('car');
  const sent = [];
  const railway = {
    taken: null,
    takeOver(on) { this.taken = on; return on ? {} : null; },
    setControls(throttle, brake) { sent.push([throttle, brake]); },
    cab: () => ({ x: 12, y: 3, z: -40, heading: 2, speed: 9 })
  };
  const rhb = { type: 'rhb', position: { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } }, heading: 0, speed: 0 };
  controller.entities.rhb = rhb;
  controller.setRailway(railway);
  controller.setMode('rhb');
  assert.equal(railway.taken, true, 'the train is taken over');
  key('keydown', 'KeyW');
  key('keydown', 'KeyA'); // no steering: A does nothing for a train
  controller.updateRhB(0.1);
  assert.deepEqual(sent.at(-1), [1, 0], 'W is the throttle');
  assert.deepEqual({ x: rhb.position.x, z: rhb.position.z, heading: rhb.heading, speed: rhb.speed }, { x: 12, z: -40, heading: 2, speed: 9 });
  key('keyup', 'KeyW');
  key('keydown', 'KeyS');
  controller.updateRhB(0.1);
  assert.deepEqual(sent.at(-1), [0, 1], 'S is the brake');
  assert.deepEqual({ ...controller.teleportActiveTo(500, 500, 0) }, { x: 12, z: -40 }, 'no teleporting off the rails');
  controller.setMode('car');
  assert.equal(railway.taken, false, 'leaving the mode hands the train back to the timetable');
});

test('a passenger rides the train without its controls; leaving gets off; mode listeners hear every change', () => {
  const { controller, key } = teleportHarness('car');
  const sent = [];
  const train = { id: 'south' };
  const railway = {
    taken: null, boarded: undefined,
    takeOver(on) { this.taken = on; return on ? {} : null; },
    board(t) { this.boarded = t; return t; },
    setControls(throttle, brake) { sent.push([throttle, brake]); },
    seat: (t) => (t === train ? { x: 5, y: 2, z: 7, heading: 1, speed: 3, visible: true } : null),
    cab: () => ({ x: 12, y: 3, z: -40, heading: 2, speed: 9 })
  };
  const rhb = { type: 'rhb', label: 'RhB', position: { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } }, heading: 0, speed: 0 };
  controller.entities.rhb = rhb;
  controller.setRailway(railway);
  const changes = [];
  controller.onModeChange((prev, next) => changes.push([prev, next]));
  controller.setMode('rhb', { passenger: train });
  assert.equal(railway.boarded, train);
  assert.equal(railway.taken, null, 'a passenger does not take the train over');
  assert.equal(controller.rhbPassenger, train);
  assert.equal(rhb.label, 'RhB · Passenger');
  controller.setMode('rhb'); // (the HUD's selectMode after boarding: no take-over)
  assert.equal(railway.taken, null);
  key('keydown', 'KeyW');
  controller.updateRhB(0.1);
  assert.equal(sent.length, 0, 'no throttle for a passenger');
  assert.deepEqual({ x: rhb.position.x, z: rhb.position.z, heading: rhb.heading, speed: rhb.speed }, { x: 5, z: 7, heading: 1, speed: 3 });
  controller.setMode('car');
  assert.equal(railway.boarded, null, 'got off');
  assert.equal(controller.rhbPassenger, null);
  assert.equal(railway.taken, null, 'nothing handed back: it was never taken');
  assert.deepEqual(changes, [['car', 'rhb'], ['rhb', 'car']]);
});

test('on a lift the entity rides in the seat; anything that changes the mode, a teleport too, lets go of the chair', () => {
  const { controller, ent } = teleportHarness('person');
  let left = 0;
  const seat = { x: 5, y: 40, z: 7, heading: 1, climb: 0.3, along: 200, kind: 'chair', pose: 'sit', hidden: false };
  const lifts = { riding: false, pace: 1, ride: { line: { drop: 3.2 } }, update() {}, seat: () => seat, label: () => 'Jet', leave() { left++; this.riding = false; } };
  controller.setLifts(lifts);
  controller._liftAt = { copy() { return this; }, distanceTo: () => 0.5 };
  const lift = controller.entities.lift = { type: 'lift', position: { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } }, heading: 0, speed: 0, chaseDistance: 9, chaseYaw: 0, slopePitch: 0, cameraTargetOffset: { y: 0 }, pov: {} };
  controller.setMode('lift');
  assert.equal(controller.activeMode, 'person', 'nobody has boarded');
  lifts.riding = true;
  controller.setMode('lift');
  controller.updateLift(0.1);
  assert.deepEqual([lift.position.x, lift.position.y, lift.position.z, lift.heading, lift.label], [5, 36.8, 7, 1, 'Jet']);
  assert.ok(lift.speed > 0 && lift.speed <= 5);
  assert.deepEqual({ ...controller.teleportActiveTo(30, 20, 0.7) }, { x: 30, z: 20 });
  assert.deepEqual([controller.activeMode, left, ent.position.x], ['person', 1, 30]);
});

test('cargo bike teleport clearance includes its forward cargo deck and small front wheel', () => {
  const obstacle = { minX: -0.12, maxX: 0.12, minZ: 0.84, maxZ: 1.04, maxY: 20 };
  const { controller } = teleportHarness('cargobike', [obstacle]);
  const arrival = controller.teleportActiveTo(0, 0, 0);
  assert.notDeepEqual({ ...arrival }, { x: 0, z: 0 }, 'the long frame must clear the obstacle in front of the rider');
});

for (const mode of ['person', 'car', 'cyclist', 'cargobike', 'helicopter']) {
  test(`${mode} teleport stops carried motion and updates its arrival pose immediately`, () => {
    const { controller, ent, key } = teleportHarness(mode);
    key('keydown', 'KeyW');
    key('keydown', 'Space');
    controller.setTouchInput('left', 0.8);
    const result = controller.teleportActiveTo(30, 20, 0.7);
    assert.deepEqual({ ...result }, { x: 30, z: 20 }, 'an open destination is kept exactly');
    assert.equal(ent.heading, 0.7);
    assert.equal(ent.speed, 0);
    assert.equal(Object.values(controller.keys).some(Boolean), false);
    assert.equal(controller._pressedCodes.size, 0);
    assert.deepEqual([ent.mesh.position.x, ent.mesh.position.y, ent.mesh.position.z], [ent.position.x, ent.position.y, ent.position.z]);
    assert.equal(ent.mesh.rotation.y, 0.7);
    if (mode === 'person') {
      assert.equal(ent.verticalVel, 0);
      assert.equal(ent.position.y, 0.22);
      assert.deepEqual(ent.rig.resetArgs.slice(0, 3), [30, 20, 0.7]);
      assert.equal(ent.rig.resetArgs[3](ent.rig.resetArgs[4], 30, 20), 0.22);
    } else if (mode === 'car') {
      for (const field of ['vx', 'vz', 'angularVel', 'steerAngle', 'pitchVel', 'rollVel', 'heaveY', 'heaveVel']) assert.equal(ent[field], 0, field);
      assert.equal(ent.chassisPivot.rotation.x, 0);
      assert.equal(ent.chassisPivot.rotation.z, 0);
      assert.equal(ent.chassisPivot.position.y, 0);
      assert.equal(ent.wheels[0].steerPivot.rotation.y, 0);
      assert.equal(ent.lastCollisionSpark, null);
      assert.equal(ent.carState.value.x, 0);
      assert.equal(ent.carState.value.w, 0);
    } else if (mode === 'cyclist' || mode === 'cargobike') {
      assert.equal(ent.leanAngle, 0);
      assert.equal(ent.leanPivot.rotation.z, 0);
    } else {
      for (const field of ['verticalSpeed', 'pitchAngle', 'rollAngle']) assert.equal(ent[field], 0, field);
      assert.equal(ent.tiltPivot.rotation.x, 0);
      assert.equal(ent.tiltPivot.rotation.z, 0);
      assert.equal(ent.tiltPivot.position.y, 0);
      assert.equal(ent.position.y, 120, 'keep the helicopter altitude when already above the minimum');
    }
    const before = [ent.position.x, ent.position.y, ent.position.z, ent.heading];
    if (mode === 'cargobike') controller.updateCyclist(0.1, ent, mode);
    else controller[`update${mode[0].toUpperCase()}${mode.slice(1)}`](0.1, 0);
    assert.deepEqual([ent.position.x, ent.position.y, ent.position.z, ent.heading], before, 'the first neutral frame stays at the arrival');
  });
}

test('teleport checks all overlapping buildings instead of leaving a sequential push trap', () => {
  const colliders = [
    { minX: 0, maxX: 10, minZ: 0, maxZ: 10, maxY: 200 },
    { minX: 9, maxX: 20, minZ: 0, maxZ: 10, maxY: 200 }
  ];
  for (const mode of ['person', 'car', 'cyclist', 'cargobike', 'helicopter']) {
    // Reverse order as well: a valid arrival must not rely on collider traversal order.
    for (const list of [colliders, colliders.slice().reverse()]) {
      const { controller, ent } = teleportHarness(mode, list.map(c => ({ ...c })));
      const result = controller.teleportActiveTo(11, 5, 0);
      assert.notDeepEqual({ ...result }, { x: 11, z: 5 });
      const before = [ent.position.x, ent.position.z];
      const radius = mode === 'helicopter' ? 4.5 : mode === 'person' ? 0.48 : 0.65;
      controller.resolveHorizontalCollision(ent.position, radius, mode === 'car' ? ent : null);
      assert.deepEqual([ent.position.x, ent.position.z], before, `${mode} must already be collision-free`);
      assert.equal(ent.position.y, mode === 'helicopter' ? 120 : controller.getGroundHeight(result.x, result.z, mode));
    }
  }
});

test('teleports use oriented building footprints without rejecting clear corners of their bounds', () => {
  const cs = Math.SQRT1_2;
  const box = { minX: -8, maxX: 8, minZ: -8, maxZ: 8, maxY: 200, obb: { cx: 0, cz: 0, hx: 8, hz: 2, cs, sn: cs } };
  for (const mode of ['person', 'car', 'cyclist', 'cargobike', 'helicopter']) {
    const { controller, ent } = teleportHarness(mode, [{ ...box }]);
    assert.deepEqual({ ...controller.teleportActiveTo(7, 7, 0.6) }, { x: 7, z: 7 });
    const actual = controller.teleportActiveTo(0, 0, 0.6);
    const before = [actual.x, actual.z];
    controller.resolveHorizontalCollision(ent.position, mode === 'helicopter' ? 4.5 : mode === 'person' ? 0.48 : 0.65,
      mode === 'car' ? ent : null);
    assert.deepEqual([ent.position.x, ent.position.z], before);
  }
});

test('pedestrians pass clear building corners and resolve real corner hits radially', () => {
  const { controller, ent } = teleportHarness('person', [{ minX: 0, maxX: 10, minZ: 0, maxZ: 10, maxY: 30 }]);
  ent.position.x = ent.position.z = -0.4;
  controller.resolveHorizontalCollision(ent.position, 0.48);
  assert.deepEqual([ent.position.x, ent.position.z], [-0.4, -0.4], 'distance to the corner exceeds the body radius');

  ent.position.x = ent.position.z = -0.2;
  controller.resolveHorizontalCollision(ent.position, 0.48);
  assert.ok(Math.abs(Math.hypot(ent.position.x, ent.position.z) - 0.48) < 1e-6);
  assert.ok(Math.abs(ent.position.x - ent.position.z) < 1e-6, 'a diagonal contact pushes along the corner normal');
});

test('corner collision normals follow an oriented building footprint', () => {
  const cs = Math.SQRT1_2;
  const { controller, ent } = teleportHarness('person', [{
    minX: -10 * cs, maxX: 10 * cs, minZ: -10 * cs, maxZ: 10 * cs, maxY: 30,
    obb: { cx: 0, cz: 0, hx: 5, hz: 5, cs, sn: cs }
  }]);
  // Local (-5.2, -5.2) lies just outside the rotated square's leftmost corner.
  ent.position.x = -10.4 * cs;
  ent.position.z = 0;
  controller.resolveHorizontalCollision(ent.position, 0.48);
  assert.ok(Math.abs(ent.position.x - (-10 * cs - 0.48)) < 1e-6);
  assert.ok(Math.abs(ent.position.z) < 1e-6, 'the correction must not slide sideways along the corner');
});

test('rotated cars use their own separating axes at building corners', () => {
  const { controller, ent } = teleportHarness('car', [{ minX: 0, maxX: 10, minZ: 0, maxZ: 10, maxY: 30 }]);
  ent.heading = -Math.PI / 4;
  ent.speed = 0;
  ent.vx = ent.vz = 0;
  ent.position.x = ent.position.z = -1.8;
  controller.resolveHorizontalCollision(ent.position, 1.35, ent);
  assert.deepEqual([ent.position.x, ent.position.z], [-1.8, -1.8], 'the projected bounds overlap, but the actual car does not');

  ent.position.x = ent.position.z = -0.3;
  controller.resolveHorizontalCollision(ent.position, 1.35, ent);
  assert.ok(Math.abs(ent.position.x + 0.93 * Math.SQRT1_2) < 1e-6);
  assert.ok(Math.abs(ent.position.z + 0.93 * Math.SQRT1_2) < 1e-6, 'the shortest correction is perpendicular to the car side');
});

test('teleports preserve clear rounded corners and separated rotated cars', () => {
  for (const [mode, coordinate, heading] of [['person', -0.45, 0], ['car', -1.8, -Math.PI / 4]]) {
    const { controller, ent } = teleportHarness(mode, [{ minX: 0, maxX: 10, minZ: 0, maxZ: 10, maxY: 30 }]);
    const arrival = controller.teleportActiveTo(coordinate, coordinate, heading);
    assert.deepEqual({ ...arrival }, { x: coordinate, z: coordinate }, `${mode} has room including the arrival margin`);
    controller.resolveHorizontalCollision(ent.position, mode === 'person' ? 0.48 : 1.35, mode === 'car' ? ent : null);
    assert.deepEqual([ent.position.x, ent.position.z], [coordinate, coordinate], 'teleport clearance agrees with movement');

    const blocked = controller.teleportActiveTo(-0.2, -0.2, heading);
    assert.notDeepEqual({ ...blocked }, { x: -0.2, z: -0.2 }, 'a real corner overlap still needs a different arrival');
  }
});

test('movement and teleports pass underneath elevated building sections', () => {
  for (const mode of ['person', 'car', 'cyclist', 'cargobike', 'helicopter']) {
    const { controller, ent } = teleportHarness(mode, [{ minX: 0, maxX: 10, minZ: 0, maxZ: 10, minY: 4, maxY: 30 }]);
    controller.getGroundHeight = () => 0;
    const y = mode === 'helicopter' ? 0.25 : 0;
    Object.assign(ent.position, { x: 5, y, z: 5 });
    controller.resolveHorizontalCollision(ent.position, mode === 'helicopter' ? 4.5 : 0.65, mode === 'car' ? ent : null);
    assert.deepEqual([ent.position.x, ent.position.z], [5, 5], `${mode} fits below the overhang`);
    assert.deepEqual({ ...controller.teleportActiveTo(5, 5, 0, y) }, { x: 5, z: 5 });
  }
});

test('building clearance uses the full player height beneath an overhang', () => {
  for (const [mode, height] of [['person', 1.9], ['car', 1.97], ['cyclist', 1.9], ['cargobike', 1.9], ['helicopter', 3.2]]) {
    const y = mode === 'helicopter' ? 0.25 : 0;
    const { controller, ent } = teleportHarness(mode, [{
      minX: 0, maxX: 10, minZ: 0, maxZ: 10, minY: y + height - 0.1, maxY: 30
    }]);
    controller.getGroundHeight = () => 0;
    Object.assign(ent.position, { x: 5, y, z: 5 });
    controller.resolveHorizontalCollision(ent.position, mode === 'helicopter' ? 4.5 : 0.65, mode === 'car' ? ent : null);
    assert.notDeepEqual([ent.position.x, ent.position.z], [5, 5], `${mode} intersects the underside`);
    assert.notDeepEqual({ ...controller.teleportActiveTo(5, 5, 0, y) }, { x: 5, z: 5 });
  }
});

test('players above a roof are clear once their body bottoms clear it', () => {
  for (const mode of ['person', 'car', 'cyclist', 'cargobike', 'helicopter']) {
    const { controller, ent } = teleportHarness(mode, [{ minX: 0, maxX: 10, minZ: 0, maxZ: 10, maxY: 10 }]);
    controller.getGroundHeight = () => 10.1;
    const y = mode === 'helicopter' ? 10.35 : 10.1;
    Object.assign(ent.position, { x: 5, y, z: 5 });
    controller.resolveHorizontalCollision(ent.position, mode === 'helicopter' ? 4.5 : 0.65, mode === 'car' ? ent : null);
    assert.deepEqual([ent.position.x, ent.position.z], [5, 5], `${mode} clears the visible roof`);
    assert.deepEqual({ ...controller.teleportActiveTo(5, 5, 0, y) }, { x: 5, z: 5 });
  }
});

test('helicopter skids cannot pass through a roof below the body origin', () => {
  const { controller, ent } = teleportHarness('helicopter', [{ minX: 0, maxX: 10, minZ: 0, maxZ: 10, maxY: 10 }]);
  Object.assign(ent.position, { x: 5, y: 10.2, z: 5 });
  controller.resolveHorizontalCollision(ent.position, 4.5);
  assert.notDeepEqual([ent.position.x, ent.position.z], [5, 5]);
  assert.notDeepEqual({ ...controller.teleportActiveTo(5, 5, 0, 10.2) }, { x: 5, z: 5 });
});

test('ground arrivals share movement shoreline limits while helicopters may remain above lower buildings', () => {
  const shore = () => ({ westX: -40, eastX: 40 });
  const { controller, ent } = teleportHarness('person', [], shore);
  const result = controller.teleportActiveTo(1000, -1000);
  assert.deepEqual({ ...result }, { x: 32, z: -492 });
  controller.resolveHorizontalCollision(ent.position, 0.48);
  assert.deepEqual([ent.position.x, ent.position.z], [result.x, result.z]);

  const heli = teleportHarness('helicopter', [{ minX: -30, maxX: 30, minZ: -30, maxZ: 30, maxY: 50 }]);
  heli.ent.position.y = 10;
  assert.deepEqual({ ...heli.controller.teleportActiveTo(0, 0) }, { x: 0, z: 0 });
  assert.equal(heli.ent.position.y, 92);
});

test('a displaced pedestrian samples ground and resets its feet at the resolved destination', () => {
  const { controller, ent } = teleportHarness('person', [{ minX: -4, maxX: 0, minZ: -10, maxZ: 10, maxY: 30 }]);
  assert.deepEqual({ ...controller.teleportActiveTo(-1, 0) }, { x: 3, z: 0 });
  assert.equal(ent.position.y, 0.22, 'the requested point was on the higher ground, but the clear arrival is lower');
  assert.deepEqual(ent.rig.resetArgs.slice(0, 2), [3, 0]);
});

test('failed or invalid teleports keep the current position and stop the player with bounded search', () => {
  const { controller, ent } = teleportHarness('car', [{ minX: -300, maxX: 300, minZ: -300, maxZ: 300, maxY: 500 }]);
  let checks = 0;
  const near = controller.nearColliders;
  controller.nearColliders = function (...args) { checks++; return near.apply(this, args); };
  assert.deepEqual({ ...controller.teleportActiveTo(0, 0) }, { x: 400, z: 400 });
  assert.ok(checks <= 2049, 'the search must be bounded even inside an enormous obstacle');
  assert.equal(ent.speed, 0);
  assert.equal(ent.vx, 0);
  assert.equal(ent.angularVel, 0);
  assert.deepEqual({ ...controller.teleportActiveTo(NaN, Infinity) }, { x: 400, z: 400 });
});

test('successive mode teleports keep parked players out of the arrival and default chase view', () => {
  const { controller, ent: car } = teleportHarness('car');
  const person = teleportHarness('person').ent;
  const cyclist = teleportHarness('cyclist').ent;
  const cargobike = teleportHarness('cargobike').ent;
  controller.entities = { car, person, cyclist, cargobike };
  person.position.x = 300;
  cyclist.position.x = 200;
  cargobike.position.x = 350;
  const heading = Math.PI / 2; // The first radial candidate is +X: its rear camera would sit on the parked car.
  assert.deepEqual({ ...controller.teleportActiveTo(0, 0, heading) }, { x: 0, z: 0 });
  const arrivals = [car];
  const radii = { car: 2.4, person: 0.48, cyclist: 1.0, cargobike: 1.45 };
  for (const mode of ['person', 'cyclist', 'cargobike']) {
    controller.activeMode = mode;
    const ent = controller.entities[mode];
    const actual = controller.teleportActiveTo(0, 0, heading);
    assert.notDeepEqual({ ...actual }, { x: 0, z: 0 });
    for (const parked of arrivals) {
      const dx = parked.position.x - actual.x, dz = parked.position.z - actual.z;
      const cameraBack = Math.cos(0.09) * ent.chaseDistance;
      const along = Math.max(0, Math.min(cameraBack, -dx));
      assert.ok(Math.hypot(dx, dz) > radii[parked.type] + radii[mode], 'player bodies must not overlap');
      assert.ok(Math.hypot(dx + along, dz) > radii[parked.type] + 0.5, 'the complete default chase corridor must be clear');
    }
    assert.deepEqual([car.position.x, car.position.z], [0, 0], 'switching modes leaves the parked car in place');
    arrivals.push(ent);
  }
});

test('player clearance respects altitude and permits a ground arrival under an airborne helicopter', () => {
  const { controller, ent } = teleportHarness('person');
  const helicopter = teleportHarness('helicopter').ent;
  helicopter.position.x = helicopter.position.z = 0;
  helicopter.position.y = 120;
  controller.entities.helicopter = helicopter;
  assert.deepEqual({ ...controller.teleportActiveTo(0, 0) }, { x: 0, z: 0 });
  assert.equal(ent.position.y, 0.22);
  helicopter.position.y = 1;
  assert.notDeepEqual({ ...controller.teleportActiveTo(0, 0) }, { x: 0, z: 0 }, 'a helicopter parked at street level must be avoided');
});

// The buildings' floor plans (js/buildings.js interiors): the walls are colliders, the inside is not, so the clearance
// checks must know the plans themselves, and the movement must put a player who is inside back out
function squarePlan(x0, z0, x1, z1, holes = []) {
  return { minX: x0, maxX: x1, minZ: z0, maxZ: z1, minY: 0, maxY: 200, ring: [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }], holes };
}

test('a teleport refuses the inside of a building and arrives outside it', () => {
  for (const mode of ['person', 'car', 'cyclist', 'cargobike']) {
    const { controller, ent } = teleportHarness(mode);
    controller.setBuildingInteriors([squarePlan(0, 0, 10, 10)]);
    assert.equal(controller.isSpotClear(mode, 5, 5), false, `${mode}: the inside is not a clear spot`);
    assert.equal(controller.isSpotClear(mode, 12, 5), true, `${mode}: beside it is`);
    const result = controller.teleportActiveTo(5, 5, 0);
    assert.equal(controller.insideBuilding(result.x, result.z), null, `${mode} arrives outside`);
    assert.ok(Math.hypot(result.x - 5, result.z - 5) < 12, `${mode} arrives close by`);
    assert.deepEqual([ent.position.x, ent.position.z], [result.x, result.z]);
  }
  // The helicopter flies over it
  const { controller } = teleportHarness('helicopter');
  controller.setBuildingInteriors([squarePlan(0, 0, 10, 10)]);
  assert.deepEqual({ ...controller.teleportActiveTo(5, 5, 0) }, { x: 5, z: 5 });
});

test('a player inside a building is set outside across the nearest wall, never into the neighbour', () => {
  const { controller, ent } = teleportHarness('person');
  controller.setBuildingInteriors([squarePlan(0, 0, 10, 10), squarePlan(10, 0, 20, 10)]);
  // Nearest to the shared wall at x = 10: across it is the neighbour, so out through z = 0 instead
  Object.assign(ent.position, { x: 9.5, y: 0, z: 1.2 });
  assert.equal(controller.keepOutOfBuildings(ent.position, 0.48), true);
  assert.equal(controller.insideBuilding(ent.position.x, ent.position.z), null);
  assert.ok(Math.abs(ent.position.x - 9.5) < 1e-9 && Math.abs(ent.position.z - -1.08) < 1e-9, `out through the near wall: ${ent.position.x}, ${ent.position.z}`);
  // Outside already: nothing moves
  assert.equal(controller.keepOutOfBuildings(ent.position, 0.48), false);
  // A courtyard is outside the building
  controller.setBuildingInteriors([squarePlan(0, 0, 30, 30, [[{ x: 10, z: 10 }, { x: 20, z: 10 }, { x: 20, z: 20 }, { x: 10, z: 20 }]])]);
  Object.assign(ent.position, { x: 15, y: 0, z: 15 });
  assert.equal(controller.keepOutOfBuildings(ent.position, 0.48), false);
  // ... and from the building's inside the courtyard is a way out too
  Object.assign(ent.position, { x: 15, y: 0, z: 9.5 });
  assert.equal(controller.keepOutOfBuildings(ent.position, 0.48), true);
  assert.ok(Math.abs(ent.position.z - 11.08) < 1e-9, `into the courtyard: ${ent.position.z}`);
  // Over the roof (a bridge): not inside
  controller.setBuildingInteriors([{ ...squarePlan(0, 0, 10, 10), maxY: 12 }]);
  assert.equal(controller.insideBuilding(5, 5, 14), null);
  assert.ok(controller.insideBuilding(5, 5, 3));
  // A roof that is not flat (the Eisstadion's stands round its pitched roof): only as high as the roof over the spot
  controller.setBuildingInteriors([{ ...squarePlan(0, 0, 10, 10), maxY: 30, roofAt: (x) => (x < 5 ? 10 : 30) }]);
  assert.equal(controller.insideBuilding(2, 5, 14), null);
  assert.ok(controller.insideBuilding(8, 5, 14));
});

// A yard walled in on all four sides by 0.44 m walls (no floor plan: it is not inside a building), with a gate of
// `gate` metres in the south wall
function walledYard(x0, z0, x1, z1, gate = 0) {
  const wall = (minX, maxX, minZ, maxZ) => ({ minX, maxX, minZ, maxZ, minY: 0, maxY: 8 });
  const mid = (x0 + x1) / 2;
  const south = gate > 0
    ? [wall(x0 - 0.22, mid - gate / 2, z0 - 0.22, z0 + 0.22), wall(mid + gate / 2, x1 + 0.22, z0 - 0.22, z0 + 0.22)]
    : [wall(x0 - 0.22, x1 + 0.22, z0 - 0.22, z0 + 0.22)];
  return [...south, wall(x0 - 0.22, x1 + 0.22, z1 - 0.22, z1 + 0.22), wall(x0 - 0.22, x0 + 0.22, z0, z1), wall(x1 - 0.22, x1 + 0.22, z0, z1)];
}

test('nobody arrives walled in: a closed yard is refused, one with a gate is not', () => {
  for (const mode of ['person', 'cyclist', 'car']) {
    const { controller, ent } = teleportHarness(mode, walledYard(0, 0, 12, 12));
    assert.equal(controller.isSpotClear(mode, 6, 6), true, `${mode}: the yard itself is clear of the walls`);
    assert.equal(controller.canWalkAway(6, 6, 0.4), false, 'but there is no way out of it');
    assert.equal(controller.canWalkAway(30, 6, 0.4), true, 'outside there is');
    const result = controller.teleportActiveTo(6, 6, 0);
    const inYard = result.x > 0 && result.x < 12 && result.z > 0 && result.z < 12;
    assert.ok(!inYard, `${mode} arrives outside the yard: ${result.x}, ${result.z}`);
    assert.ok(Math.hypot(result.x - 6, result.z - 6) < 20, `${mode} arrives close by`);
    assert.deepEqual([ent.position.x, ent.position.z], [result.x, result.z]);
  }
  // A 2 m gate lets the walker out (and the car, 1.86 m wide, too); a 0.6 m slot not
  const { controller } = teleportHarness('person', walledYard(0, 0, 12, 12, 2));
  assert.equal(controller.canWalkAway(6, 6, 0.4), true, 'through the gate');
  assert.deepEqual({ ...controller.teleportActiveTo(6, 6, 0) }, { x: 6, z: 6 }, 'a yard with a gate is a fine arrival');
  const narrow = teleportHarness('person', walledYard(0, 0, 12, 12, 0.6)).controller;
  assert.equal(narrow.canWalkAway(6, 6, 0.4), false, 'not through a slot narrower than the body');
  // A courtyard in a block's floor plan (its hole) is outside the building, yet closed: refused as well
  const block = teleportHarness('person');
  block.controller.setBuildingInteriors([squarePlan(0, 0, 30, 30, [[{ x: 10, z: 10 }, { x: 20, z: 10 }, { x: 20, z: 20 }, { x: 10, z: 20 }]])]);
  const out = block.controller.teleportActiveTo(15, 15, 0);
  assert.equal(block.controller.insideBuilding(out.x, out.z), null);
  assert.ok(out.x < 0 || out.x > 30 || out.z < 0 || out.z > 30, `out of the courtyard: ${out.x}, ${out.z}`);
});

test('a held turn key eases the steering in, a tap steers a little, and letting go centres it quickly', () => {
  const { controller } = keyboardHarness();
  controller.keys.left = true;
  const tap = controller.turnInput(0.1);
  assert.ok(tap > 0 && tap < 0.2, `a tap of 0.1 s is a small correction (${tap})`);
  for (let i = 0; i < 10; i++) controller.turnInput(0.05);
  assert.equal(controller.steer, 1, 'held for half a second it is full lock');
  controller.keys.left = false;
  controller.turnInput(0.05);
  assert.ok(controller.steer > 0 && controller.steer < 0.5, 'let go, it heads back to the centre');
  controller.turnInput(0.06);
  assert.equal(controller.steer, 0, 'and is there within 0.1 s');
  controller.keys.right = 0.5;
  assert.ok(Math.abs(controller.turnInput(0.01) + 0.5 ** 1.5) < 1e-12, 'an analog stick is followed at once, through the curve');
});

test('the helicopter keeps its height over an opening valley: the ceiling is a height over the sea, not over the ground', () => {
  const { controller } = keyboardHarness();
  const h = {
    position: { x: 0, y: 1000, z: 0 }, heading: 0, speed: 0, verticalSpeed: 0, pitchAngle: 0, rollAngle: 0,
    tiltPivot: { rotation: { x: 0, z: 0 }, position: { y: 0 } }
  };
  controller.entities = { helicopter: h };
  controller.resolveHorizontalCollision = () => {};
  // (the flat test world: the ground at 0, so 1000 m over it is far above the old 420 m over the ground)
  for (let i = 0; i < 30; i++) controller.updateHelicopter(1 / 30, i / 30);
  assert.ok(Math.abs(h.position.y - 1000) < 1e-9, `held at 1000 m, got ${h.position.y}`);
  // above the ceiling (4000 m a.s.l.) it sinks back at the climb rate, no drop
  const ceiling = 4000 - 406; // (the stub frame's H0)
  h.position.y = ceiling + 100;
  controller.updateHelicopter(0.1, 1);
  assert.ok(h.position.y < ceiling + 100 && h.position.y > ceiling + 98, `sinks gently, got ${h.position.y - ceiling}`);
});

test('a touch screen\'s pedals: the gas drives, the brake stops a rolling vehicle, held on it backs up, pressed while standing at once', () => {
  const { controller } = keyboardHarness();
  const car = { speed: 0 };
  controller.entities = { car, person: { speed: 0, heading: 0 } };
  controller.activeMode = 'car';
  controller.setGas(true);
  assert.equal(controller.keys.forward, 1, 'the gas pedal is the throttle');
  assert.equal(controller.keys.backward, false);
  car.speed = 8;
  assert.equal(controller.brakeReverses(), false, 'rolling: the brake brakes');
  controller.setBrake(true);
  assert.equal(controller.keys.forward, false, 'the brake wins over the gas');
  assert.equal(controller.keys.backward, 1, 'rolling ahead: braked with the reverse throttle');
  car.speed = 0.1;
  controller._syncPedals(0.5); // (every frame while a pedal is held: update())
  assert.equal(controller.keys.forward, false);
  assert.equal(controller.keys.backward, false, 'it stands: a brake held from the roll holds it a moment');
  assert.equal(controller.brakeReverses(), false);
  car.speed = -3;
  controller._syncPedals();
  assert.equal(controller.keys.forward, 1, 'rolling back: braked with the throttle');
  car.speed = 0;
  controller._syncPedals(0.5);
  assert.equal(controller.keys.backward, false, 'the moment starts anew');
  controller._syncPedals(0.5);
  assert.equal(controller.keys.backward, 1, 'held on, it backs up as S does on the keyboard');
  assert.equal(controller.brakeReverses(), true, 'and the button says so');
  controller.setBrake(false);
  assert.equal(controller.keys.forward, 1, 'let go: the gas drives again');
  controller.setGas(false);
  assert.equal(controller.keys.forward, false);
  // standing: the same pedal backs up for as long as it is held
  car.speed = 0;
  assert.equal(controller.brakeReverses(), true);
  controller.setBrake(true);
  assert.equal(controller.keys.backward, 1);
  car.speed = -4;
  controller._syncPedals();
  assert.equal(controller.keys.backward, 1, 'still backing up, not braking the backing');
  assert.equal(controller.keys.forward, false);
  controller.setBrake(false);
  assert.equal(controller.keys.backward, false);
  assert.equal(controller.brakeReverses(), false, 'rolling back now: the next press brakes');
  // the keyboard's W still drives beside the pedals; on foot the pedals do nothing
  controller.setGas(true);
  controller.activeMode = 'person';
  controller._syncPedals();
  assert.equal(controller.keys.forward, false);
  controller.setBrake(true);
  assert.equal(controller.keys.backward, false);
  controller.resetInput();
  assert.equal(controller._brakeHeld, false);
  assert.equal(controller._gasHeld, false);
  assert.equal(Object.values(controller.keys).some(Boolean), false);
});

test('on foot behind the chase camera the touch stick walks where it points on the screen and the camera keeps its view', () => {
  const { controller } = keyboardHarness();
  const person = { speed: 0, heading: 0.4 };
  const camera = { preset: 'chase', orbit: 0, turned: 0 };
  controller.entities = { person, car: { speed: 0 } };
  controller.activeMode = 'person';
  assert.equal(controller._cameraSteered(), false, 'not without a camera to go by');
  controller.cameraFrame = {
    active: () => camera.preset === 'chase',
    yaw: () => person.heading + camera.orbit,
    turn: (d) => { camera.orbit += d; camera.turned++; }
  };
  assert.equal(controller._cameraSteered(), true);
  const view = () => person.heading + camera.orbit;
  // the stick to the right: the figure turns a quarter to its right (a heading falls turning right) and walks
  controller.setStickDirection('touch', 1, 0, 1);
  for (let i = 0; i < 30; i++) controller.applyStickSteering(1 / 60);
  const swing = 0.9 * 0.5; // (CAMERA_SWING for half a second at the full stick)
  assert.ok(Math.abs(person.heading - (0.4 - Math.PI / 2 - swing)) < 0.05, `heading ${person.heading}`);
  assert.ok(Math.abs(view() - (0.4 - swing)) < 1e-9, 'the view only swings slowly toward that side; the figure\'s own turn is taken out of it');
  assert.equal(controller.keys.left, false, 'no turn input');
  assert.equal(controller.keys.right, false);
  assert.ok(controller.keys.forward > 0.9, 'walking');
  assert.equal(controller.touchSteered, true);
  // pulled down: toward the camera, the view stays (no sideways part)
  const before = view();
  controller.setStickDirection('touch', 0, 1, 0.5);
  for (let i = 0; i < 60; i++) controller.applyStickSteering(1 / 60);
  assert.ok(Math.abs(Math.cos(person.heading - (before + Math.PI)) - 1) < 1e-6, 'facing the camera');
  assert.ok(Math.abs(view() - before) < 1e-9);
  assert.ok(Math.abs(controller.keys.forward - 0.5) < 1e-9, 'at the stick\'s strength');
  // let go: it stands
  controller.setStickDirection('touch', null);
  assert.equal(controller.keys.forward, false);
  // a mission moving the figure itself, another camera, the bird's-eye steering: the stick is the old one
  controller.personDriver = () => {};
  assert.equal(controller._cameraSteered(), false, 'a mission\'s skis');
  controller.personDriver = null;
  camera.preset = 'pov';
  assert.equal(controller._cameraSteered(), false, 'another camera');
  camera.preset = 'chase';
  controller.setDirectionalSteering(true);
  assert.equal(controller._cameraSteered(), false, 'north up under the bird\'s-eye camera');
  controller.setDirectionalSteering(false);
  controller.activeMode = 'car';
  assert.equal(controller._cameraSteered(), false, 'in a vehicle');
});

// The pedestrian and the ground (js/controllers.js updatePerson)
function walker(ground, at = {}) {
  const { controller } = keyboardHarness();
  const p = { position: { x: 0, y: 0, z: 0 }, heading: 0, speed: 0, verticalVel: 0, ...at };
  controller.entities = { person: p };
  controller.getGroundHeight = (x, z) => ground(z);
  controller.resolveHorizontalCollision = () => {};
  controller.keepOutOfBuildings = () => {};
  p.position.y = ground(0);
  return { controller, p, step: (s, each = () => {}) => { for (let t = 0; t < s; t += 1 / 60) { controller.updatePerson(1 / 60); each(); } } };
}

test('running downhill the feet stay on the ground, and a jump goes off there too', () => {
  const slope = (z) => -0.5 * z;
  const { controller, p, step } = walker(slope);
  controller.keys.forward = 1;
  let most = 0;
  step(3, () => { most = Math.max(most, p.position.y - slope(p.position.z)); });
  assert.ok(p.speed > 7 && most < 1e-6, `over the ground at most ${most} m`);
  controller.keys.up = true;
  step(0.05);
  controller.keys.up = false;
  assert.ok(p.position.y - slope(p.position.z) > 0.1, 'in the air');
});

test('a kerb and a stair are stepped down, a wall is a fall', () => {
  for (const [height, falls] of [[0.15, false], [0.3, false], [1.5, true]]) {
    const { controller, p, step } = walker((z) => (z < 2 ? 0 : -height));
    controller.keys.forward = 1;
    let most = 0;
    step(2, () => { if (p.position.z >= 2) most = Math.max(most, p.position.y + height); });
    assert.equal(most > 0.01, falls, `${height} m`);
    assert.ok(Math.abs(p.position.y + height) < 1e-6, 'and lands');
  }
});

test('a jump asked for just before landing goes off on landing; a single tap is a single jump', () => {
  const { controller, p, step } = walker(() => 0);
  controller.updatePerson(1 / 60);
  let jumps = 0, was = 0;
  const count = () => { if (p.verticalVel > 4 && was <= 4) jumps++; was = p.verticalVel; };
  const tap = () => { controller.keys.up = true; step(0.05, count); controller.keys.up = false; };
  tap();
  step(1.5, count);
  assert.equal(jumps, 1);
  tap();
  while (!(p.verticalVel < 0 && p.position.y < 0.3)) step(1 / 60, count);
  tap();
  step(1.5, count);
  assert.equal(jumps, 3);
  assert.equal(p.position.y, 0);
});

// Two axles (js/vehicle-dynamics.js stepAxles): how far (degrees) the car stands across its way at most, and where it ends
function thrown(dynamics, plan, { speed = 14, seconds = 3.5, hz = 60, drive = null, winter = false } = {}) {
  const sim = carDynamicsHarness({ speed, dynamics, drive, dims: { mass: 1700, halfW: 0.93, halfL: 2.3, top: 1.9 } }), { controller, car } = sim;
  controller.freePhysics = () => true;
  controller.slopeHeight = () => 0;
  controller.groundUnder = (x, z, out) => Object.assign(out, winter ? { mu: 0.55, roll: 0.08, paved: true } : { mu: 1, roll: 0, paved: true });
  let most = 0;
  for (let i = 0; i < seconds * hz; i++) {
    const p = plan(i / hz);
    controller.keys.left = !!p.left; controller.keys.right = !!p.right; controller.keys.forward = p.gas || 0; controller.keys.backward = p.brake || 0;
    controller.setHandbrake(!!p.pull);
    controller.updateCar(1 / hz);
    const [x, z] = carVelocity(car), v = Math.hypot(x, z);
    if (v > 2.5) most = Math.max(most, Math.acos(Math.max(-1, Math.min(1, (x * Math.sin(car.heading) + z * Math.cos(car.heading)) / v))) * 57.3);
  }
  return { most, turned: car.heading * 57.3, car };
}
const LORRY_LIKE = { speed: 25, reverseSpeed: 6, acceleration: 2.4, powerSpeed: 10, rolling: 0.2, drag: 0.0012, coast: 1, brake: 6, wheelbase: 4, grip: 7, cornering: 5.5 };
const pullIntoBend = (t) => ({ left: t < 0.9, pull: t > 0.2 && t < 0.9, gas: t > 0.9 ? 0.6 : 0 });

test('the handbrake throws the T3 round, a modern car a little, a lorry hardly', () => {
  const t3 = thrown('t3', pullIntoBend), sedan = thrown('sedan', pullIntoBend), truck = thrown('truck', pullIntoBend, { drive: { ...LORRY_LIKE } });
  assert.ok(t3.most > 40 && t3.most < 95, `the T3 stands ${t3.most.toFixed(0)}° across`);
  assert.ok(sedan.most > 12 && sedan.most < t3.most - 15, `the sedan ${sedan.most.toFixed(0)}°`);
  assert.ok(truck.most < 15, `the lorry ${truck.most.toFixed(0)}°`);
  for (const r of [t3, sedan, truck]) assert.ok(Math.abs(r.car.angularVel) < 0.15, 'it has caught itself again');
});

test('without the handbrake nothing spins on a dry road, and a full lock turns as before', () => {
  for (const kind of ['t3', 'hatch', 'sedan', 'taxi', 'police', 'suv', 'sport', 'gt', 'pv5', 'ambulance']) {
    for (const speed of [8, 14, 25]) {
      const bend = thrown(kind, () => ({ left: 1, gas: 0.4 }), { speed }), swerve = thrown(kind, (t) => ({ left: t < 0.5 || (t > 1.2 && t < 1.6), right: t > 0.5 && t < 1.2 }), { speed });
      assert.ok(bend.most < 14, `${kind} at ${speed} m/s: ${bend.most.toFixed(0)}° in a bend`);
      assert.ok(swerve.most < 14 && Math.abs(swerve.car.angularVel) < 0.2, `${kind} at ${speed} m/s: ${swerve.most.toFixed(0)}° in a swerve`);
      assert.ok(bend.turned > (speed > 20 ? 45 : 60), `${kind} at ${speed} m/s turns ${bend.turned.toFixed(0)}°`);
    }
  }
});

test('the slide is the same at any frame rate, and the handbrake stops a car going straight', () => {
  const [slow, fast] = [30, 120].map((hz) => thrown('t3', pullIntoBend, { hz }));
  assert.ok(Math.abs(slow.turned - fast.turned) < 12, `${slow.turned.toFixed(0)}° and ${fast.turned.toFixed(0)}°`);
  const straight = thrown('t3', () => ({ pull: 1 }), { seconds: 5 });
  assert.ok(Math.abs(straight.car.speed) < 0.3 && Math.abs(straight.turned) < 2);
  assert.ok(straight.car.position.z > 14 && straight.car.position.z < 45, `in ${straight.car.position.z.toFixed(0)} m`);
  const snow = thrown('t3', (t) => ({ left: 1, gas: 1 }), { speed: 10, winter: true });
  assert.ok(snow.most > 12, 'on snow the pedal alone brings the T3 round');
});

test('on the winter roads\' own tyres the T3 turns on two axles too: the handbrake brings its tail round and stops it', async () => {
  const { TYRES } = await import('../js/missions-data-winterroad.js');
  const drive = (kind, plan, { speed = 9, seconds = 3, axles = true } = {}) => {
    const { controller, car } = carDynamicsHarness({ speed, dynamics: 't3', drive: { ...TYRES[kind].drive, axles } });
    controller.freePhysics = () => false; // (js/gta-damage.js: the mission reckons slope and tyres itself)
    assert.equal(controller.hasHandbrake(), axles);
    let most = 0;
    for (let i = 0; i < seconds * 60; i++) {
      const p = plan(i / 60);
      controller.keys.left = p.left || 0; controller.keys.forward = p.gas || 0;
      controller.setHandbrake(!!p.pull);
      controller.updateCar(1 / 60);
      const [x, z] = carVelocity(car), v = Math.hypot(x, z);
      if (v > 2.5) most = Math.max(most, Math.acos(Math.max(-1, Math.min(1, (x * Math.sin(car.heading) + z * Math.cos(car.heading)) / v))) * 57.3);
    }
    return { most, car };
  };
  const bend = (pull) => (t) => ({ left: 1, pull: pull && t > 0.3 && t < 1.6 });
  for (const kind of ['ploughed', 'summer', 'chains']) {
    const calm = drive(kind, bend(false)).most, pulled = drive(kind, bend(true)).most;
    assert.ok(calm < 15, `${kind}: ${calm.toFixed(0)}° without it`);
    assert.ok(pulled > calm + 12, `${kind}: ${pulled.toFixed(0)}° with it`);
  }
  const stopped = drive('ploughed', () => ({ pull: 1, gas: 1 }), { seconds: 9 });
  assert.ok(Math.abs(stopped.car.speed) < 0.3, 'it stops, the engine does not push against the locked wheels');
  assert.ok(drive('ploughed', bend(true), { axles: false }).most < 15, 'the plain handling has none');
});
