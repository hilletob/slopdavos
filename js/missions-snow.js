import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { layOnSnow } from './snow-surface.js';
import { skiHeight } from './drawn-ground.js';
import { createRiderFigure, eitherBoarder, placeRiderFigure, polesOf, skierPose, wayOn } from './winter-sports.js';
import { MIDDLE, backwards, boarderAloft, ducked, flying, skierAloft, tucking, turnToCome } from './character/freeride.js';
import { Poser, between } from './mission-people.js';
import { GRAB, buildGear, disposeGear, drawnSnow, setMatrix, setPole } from './ski-theft.js';
import { chosenFigure } from './player-figure.js';
import { poseBuffer } from './pedestrians.js';
import { QUALITY } from './quality.js';
import { bodies } from './character/baked.js';
import { CharacterFigure } from './character/figure.js';
import { onPoles } from './character/hands.js';
import { playerSpec } from './character/in-game.js';
import { life, moodOf } from './character/life.js';
import { Supple } from './character/supple.js';
import { parkFrame, parkSnow } from './snow-park-data.js';
import { stepParkRider } from './snow-park-ride.js';
import { BALANCE, balanceRow, parkGround, railSound } from './snow-park.js';
import { SLOPESTYLE, bestRun, createRun, finishRun, recordTrick, runPoints } from './missions-data-slopestyle.js';
import { dockPanel, missionPanel } from './hud-kit.js';
import { createToast, particles } from './missions-kit.js';
import { jumpHints } from './missions-ice.js';
import { t } from './i18n.js';
import { msg } from './messages.js';
import { snowSpray, snowPuff, edgeSound } from './missions-fx.js';
import { addTrack, buildTrack, clearTrack, comeRound, flushTrack, followHeading, viewHeading } from './snow-track.js';
import { boardPlace, sponsorBoards } from './sponsor-boards.js';
import {
  createRider, stepRider, riderSpeed, SKI_PARAMS, BOARD_PARAMS, deepSnowAt,
  bigAirU, recordBigAirJump, BIG_AIR_JUMPS, SNOW_TEXT
} from './missions-data-snow.js';
import { waving } from './flag-wave.js';

// js/missions-snow.js
// (hud-kit)
// The mountain missions' runtime (js/missions-data-snow.js has their definitions and the pure logic; js/missions.js
// takes these features into its FEATURES):
//   skis  — the pedestrian on skis (ski-slalom): js/controllers.js personDriver steps the rider (stepRider) instead of
//           walking, the player's own figure in their ski clothes (ownRider; before the people are there a skier of
//           js/winter-sports.js) stands in for the walker, posed by the turn (lean, crouch, the skis across when braking); the slalom's gates (red and blue poles, instanced), the start house with its
//           light barrier and the finish banner.
//   board — the same on a snowboard, in the snow parks that stand there all winter (js/snow-park.js): the big air at the
//           Bolgen (the score of a jump shown as it lands, back up to the top after each) and the slopestyle in the
//           JatzPark (rails with their balance, three kickers, two runs). A touch button grabs.
// Everything is built for the run and goes with its group (js/missions.js disposes it): nothing stays in memory after.

const SUBSTEP = 1 / 120;
const _m = new THREE.Matrix4(), _c = new THREE.Color();
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** What just happened, with a word more on it: the trick of a jump, a missed gate */
const say = (toast, text, more, colour, seconds) => toast.show(more ? `${t(text)} · ${t(more)}` : text, colour, seconds);

// --- The rider (skis, board) -------------------------------------------------------------------------------------------
function riderFeature(kind) {
  // (beside the pistes the snow is deep; the board's park is groomed all over)
  const P = kind === 'board' ? BOARD_PARAMS : { ...SKI_PARAMS, snow: deepSnowAt };
  const board = kind === 'board';
  return {
    setup(run) {
      const cm = run.hooks.controllerManager;
      const s = run.snow = {
        P, board, rider: null, figure: null, touchGrab: false, steerSide: 1, toast: createToast(run), height: null,
        landings: [], person: cm.entities.person, saved: { chaseDistance: cm.entities.person.chaseDistance, chaseHeight: cm.entities.person.chaseHeight }
      };
      s.figure = bodies() ? ownRider(run, board) : run.storage(createRiderFigure(board ? { board: true, jacket: 0x6b3fb5, pants: 0x18191c, accent: 0xf0c419 } : { jacket: 0xd7261e, pants: 0x15161a, accent: 0xf2f2f0 }));
      run.group.add(s.figure);
      s.track = buildTrack(run);
      // (in a snow park, js/snow-park-data.js: on its snow and over its rails)
      const park = s.park = run.def.park?.place || run.def.snowPark || null;
      s.height = park ? (x, z) => parkGround(x, z) + parkSnow(x, z, park) : skiHeight;
      if (run.def.course === 'slalom') buildSlalomCourse(run, run.def.createState());
      if (run.def.snowPark) s.balance = dockPanel(run, { rows: [BALANCE], hidden: true });
      if (run.def.snowPark) s.panel = missionPanel(run, { mult: false, stats: [{ id: 'best', label: msg('Best run', 'Bester Lauf') }] });
      // the grab on touch screens: the jump button, held (the joystick spins and flips in the air)
      run.button('up', board ? 'Grab' : 'Jump');
      // the key bar: what the keys do on the skis or the board
      jumpHints(run, board
        ? [[['A', 'D'], 'carve · in the air: spin'], [['W', 'S'], 'tuck, brake · in the air: flip'], [['Space'], 'hold and let go: jump · in the air: grab'], ...(run.def.snowPark ? [[['A', 'D', 'S'], 'on a rail: balance · board across']] : [])]
        : [[['A', 'D'], 'steer'], [['W'], 'tuck'], [['S'], 'brake'], [['Space'], 'hold and let go: jump']]);
      run.vehiclePanel({ label: board ? 'Snowboard' : 'Skis', topSpeedKmh: board ? 90 : 100 }); // (the cluster at the bottom right, js/main.js)
      // the rider moves the pedestrian (js/controllers.js personDriver) while the mission lasts
      cm.personDriver = (dt) => drive(run, dt, cm);
      run.cleanups.push(() => { if (cm.personDriver) cm.personDriver = null; });
    },
    reset(run) {
      const cm = run.hooks.controllerManager;
      const s = run.snow;
      const st = run.resolveStart();
      placeRider(run, st.x, st.z, st.heading);
      cm.personDriver = (dt) => drive(run, dt, cm);
      cm.setEntityHidden('person', true);
      s.person.chaseDistance = board ? 7.5 : 6.4;
      s.person.chaseHeight = board ? 2.6 : 2.3;
      s.backT = 0; s.stillT = 0; s.left = false;
      s.landings.length = 0;
      clearTrack(s.track);
      s.gateColours = null;
    },
    teardown(run) {
      const cm = run.hooks.controllerManager;
      const s = run.snow;
      cm.personDriver = null;
      cm.setEntityHidden('person', cm.activeMode !== 'person');
      Object.assign(s.person, s.saved);
      s.person.slopePitch = 0;
      s.person.speed = 0;
      // (standing on the snow where the rider stopped)
      s.person.position.y = cm.getGroundHeight(s.person.position.x, s.person.position.z, 'person');
    },
    update(run, ctx, dt) {
      const s = run.snow;
      s.toast.update(dt);
      if (!run.sos) run.workParticles?.update(dt, ctx.camera); // (the piste rescue does it itself)
      if (run.def.course === 'slalom') updateSlalomCourse(run);
      if (run.def.park) updateBigAir(run, ctx, dt);
      if (run.def.snowPark) updateSlopestyle(run, dt);
    },
    after(run) { poseFigure(run); }
  };
}

function placeRider(run, x, z, heading) {
  const s = run.snow;
  s.rider = createRider(x, s.height(x, z), z, heading);
  const p = s.person;
  p.position.set(x, s.rider.y, z);
  p.heading = heading;
  p.speed = 0;
  p.verticalVel = 0;
  run.lastPos?.copy(p.position);
  poseFigure(run);
}

/** The controllers' input for the rider: steer A/D, tuck W, brake S; in the air spin A/D, flip W/S, grab Space (once a
 *  frame: the steering is the controllers' eased stick, js/controllers.js turnInput; the spin takes the keys as they are) */
function riderInput(run, cm, dt) {
  const k = cm.keys, s = run.snow;
  const num = (v) => (v === true ? 1 : Number(v) || 0);
  const left = num(k.left), right = num(k.right), fwd = num(k.forward), back = num(k.backward);
  const steer = cm.turnInput ? cm.turnInput(dt) : left - right;
  return { steer, tuck: fwd, brake: back, spin: left - right, flip: fwd - back, grab: !!k.up || s.touchGrab };
}

function drive(run, dt, cm) {
  const s = run.snow, r = s.rider, p = s.person;
  if (!r) return;
  const live = run.phase === 'running' || run.phase === 'done';
  if (!live) {
    // held in the start gate until the first input (the stopwatch starts with it)
    r.vx = r.vy = r.vz = 0;
  } else {
    let input = riderInput(run, cm, dt);
    // (a mission riding on this feature reads the keys its own way: run.snow.inputFilter, as its numbers run.snow.P;
    // js/missions-sos.js: the patroller with the rescue sledge behind)
    if (s.inputFilter) input = s.inputFilter(input, dt, r);
    if (run.phase === 'done') input = { steer: 0, tuck: 0, brake: 0.7, spin: 0, flip: 0, grab: false };
    if (input.steer) s.steerSide = Math.sign(input.steer);
    const lit = 1 - 0.8 * Math.min(1, cm.beamScale || 0);
    let left = Math.min(dt, 0.1);
    while (left > 1e-6) {
      const h = Math.min(SUBSTEP, left);
      const landing = s.park ? stepParkRider(r, input, h, s.height, s.P, parkGround) : stepRider(r, input, h, s.height, s.P);
      if (landing) {
        s.landings.push(landing);
        if (landing.time > 0.25) snowPuff(particles(run), r.x, r.y, r.z, landing.quality === 'crash' ? 26 : 3 + landing.impact, r.vx, r.vz, lit);
      }
      left -= h;
    }
    if (!r.rail) snowSpray(particles(run), r, dt, s.spray ??= { acc: 0 }, s.steerSide, lit);
    edgeSound(run, r);
    railSound(run, r);
  }
  p.position.set(r.x, r.y + 0.03, r.z);
  const back = live && comeRound(r, dt);
  p.heading = live ? followHeading(p.heading, viewHeading(r, back), dt, 4.2) : r.heading;
  r.heading = wrapNear(r.heading, p.heading);
  if (r.airborne || r.rail || !live) s.track.me.last = null; else addTrack(s.track, s.track.me, r.x, r.z, s.height, s.board ? 0.3 : 0.12, s.board ? [0] : [0.12, -0.12], true);
  flushTrack(s.track);
  p.speed = riderSpeed(r);
  p.verticalVel = r.vy;
  // the chase camera keeps the framing of level ground down the slope (js/cameras.js slopePitch)
  const fx = Math.sin(p.heading), fz = Math.cos(p.heading);
  const pitch = Math.atan2(groundHeight(r.x - fx * 2, r.z - fz * 2) - groundHeight(r.x + fx * 2, r.z + fz * 2), 4);
  p.slopePitch = (p.slopePitch ?? pitch) + (pitch - (p.slopePitch ?? pitch)) * Math.min(1, dt * 4);
}

// (keeps an unbounded angle near another: the heading wraps with the turns, the figure's basis doesn't mind)
const wrapNear = (a, ref) => a - Math.round((a - ref) / (Math.PI * 2)) * Math.PI * 2;

// --- The player's own figure on skis or a board ------------------------------------------------------------------------
/** Whoever the player is (js/character/in-game.js playerSpec), dressed for it, the skis and poles or the board with them; pose(): as js/ski-theft.js poses the free skier */
function ownRider(run, board) {
  const group = new THREE.Group(), gear = buildGear(board ? 'board' : 'ski', null, board ? 0xf0c419 : 0xd7261e);
  const figure = new CharacterFigure(bodies(), playerSpec(chosenFigure(), 'ski', { board }), { level: 0, lean: !!QUALITY.mobile, poseBuffer, seed: 0.3 });
  const poser = new Poser({ scale: figure.scale, female: figure.female }), stance = { style: 'carve', skill: 1, lean: 0, plant: 0, turn: 0, t: 0, phase: 0 }, ways = [new THREE.Vector3(), new THREE.Vector3()], fists = {};
  group.name = board ? 'Player snowboarder' : 'Player skier';
  group.add(figure.mesh, gear.group);
  run.cleanups.push(() => { figure.dispose(); disposeGear(gear); });
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3(), H = new THREE.Vector3(), D = new THREE.Vector3(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), M = new THREE.Matrix4();
  const supple = new Supple();
  let last = 0, grabbed = 0, time = 0, course = null, back = 0;
  const sky = {};
  /** How far the snow as it is drawn lies over what is in the frame at (fx, 0, fz) m, a ski or the board of `half` its length */
  const lay = {}, over = (fx, fz, half, y0) => { H.set(fx, 0, fz).applyQuaternion(Q).add(P); const l = Math.hypot(Z.x, Z.z) || 1; return clamp(layOnSnow((a, b) => drawnSnow(a, b, y0), H.x, H.z, Z.x / l, Z.z / l, half, lay).y - H.y, -0.3, 0.6); };
  /** `tuck` 0 … 1, `grab`: held; the rest as placeRiderFigure() */
  group.pose = ({ x, y, z, yaw, grade, lean, flip, tuck, grab, plant, across, r }) => {
    if (run.sos) return; // (js/missions-sos.js: a patroller of its own skis instead)
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000), k = poser.rig.s;
    last = now; time += dt; grabbed = clamp(grabbed + (grab ? 7 : -7) * dt, 0, 1);
    Z.set(Math.sin(yaw), grade, Math.cos(yaw)).normalize();
    X.set(Math.cos(yaw), 0, -Math.sin(yaw)); Y.crossVectors(Z, X).normalize().addScaledVector(X, Math.tan(lean)).normalize();
    X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y).normalize();
    if (flip) { T.setFromAxisAngle(X, -flip); Y.applyQuaternion(T); Z.applyQuaternion(T); }
    P.set(x, y, z); if (flip) { P.y += MIDDLE; P.addScaledVector(Y, -MIDDLE); }
    Q.setFromRotationMatrix(M.makeBasis(X, Y, Z));
    const onSnow = across !== null && !flip;
    stance.lean = Math.tan(clamp(lean, -0.8, 0.8)); stance.phase = time * 1.5; stance.plant = plant; stance.t = time;
    back = backwards(back, r, dt); const on = r.heading + (back > 0.5 ? Math.PI : 0);
    course = wayOn(course ?? on, on, dt); stance.turn += ((onSnow ? clamp(wrapNear(on, course) - course, -0.9, 0.9) : 0) - stance.turn) * (1 - Math.exp(-dt / 0.09));
    poser.rig.gaze = 'riding'; poser.rig.toTurn = turnToCome(r, run.snow.height);
    flying(sky, { airborne: r.airborne, air: r.air, vy: r.vy, crashed: r.crashT > 0 }, r.airborne ? r.y - run.snow.height(r.x, r.z) : 0, dt);
    const held = (shape, to) => (grabbed > 0.02 ? between(shape, { ...shape, ...to }, grabbed) : shape);
    if (board) {
      if (onSnow) P.y += over(0, 0, 0.6, y);
      T.setFromRotationMatrix(M.makeBasis(Z, Y, D.copy(X).negate()));
      poser.strike(held(boarderAloft(ducked(eitherBoarder(stance, -stance.lean, back), tuck), sky, 1 - 2 * back), GRAB.board), P.x, P.y, P.z, T);
      setMatrix(gear.feet[0], P, Q);
    } else {
      let shape = skierPose(stance);
      if (tuck > 0.03) shape = between(shape, tucking(stance.lean, time), tuck);
      shape = held(skierAloft(shape, sky), GRAB.ski);
      // (each ski where the snow is under it, the boot with it)
      const rise = shape.feet.map((f) => (onSnow ? over(f[0] * k, f[2] * k, 0.7, y) : 0)), up = (rise[0] + rise[1]) / 2;
      P.y += up;
      for (let i = 0; i < 2; i++) rise[i] = clamp((rise[i] - up) / (k * Math.max(0.5, Y.y)), -0.28, 0.28);
      shape = { ...shape, feet: shape.feet.map((f, i) => [f[0], f[1] + rise[i], f[2]]) };
      poser.strike(shape, P.x, P.y, P.z, Q); polesOf(shape, Q, ways);
      for (let i = 0; i < 2; i++) {
        setMatrix(gear.feet[i], H.set(shape.feet[i][0] * k, rise[i] * k, shape.feet[i][2] * k).applyQuaternion(Q).add(P), Q);
        H.set(...shape.hands[i]).multiplyScalar(k).applyQuaternion(Q).add(P);
        setPole(gear.poles[i], H, ways[i], gear.length * k);
      }
    }
    // (what is in the face: a fall, the air under them; else what js/character/life.js says)
    if (figure.face) figure.face.feel(...(r.crashT > 0 ? ['pain', 1] : r.airborne && r.air?.time > 0.35 ? ['happy', 1] : moodOf(poser.rig, { me: true, speed: Math.hypot(r.vx, r.vz), light: false })));
    supple.step(poser.rig, dt); // (the eyes on the way, js/character/gaze.js)
    figure.pose(poser.rig, board ? null : onPoles(fists, ways), dt);
    life.me = figure.eyes();
  };
  return group;
}

function poseFigure(run) {
  const s = run.snow, r = s.rider, fig = s.figure;
  if (!r || !fig) return;
  const air = r.air;
  // yaw: the skis' heading; across with the brake (a hockey stop, to the side of the last turn)
  const yaw = r.heading + (r.airborne ? 0 : r.brake * 1.15 * s.steerSide);
  // pitched with the slope under the skis
  const grade = r.airborne || r.rail ? 0 : (s.height(r.x + Math.sin(yaw) * 0.8, r.z + Math.cos(yaw) * 0.8) - s.height(r.x, r.z)) / 0.8;
  // (drawn a little less than the physics' angle: a racer's hips go further in than the shoulders)
  const lean = r.crashT > 0 ? 1.35 * s.steerSide : r.airborne ? 0 : clamp(r.lean * 0.75, -0.8, 0.8);
  const grab = air && (air.grab > 0 && (run.hooks.controllerManager.keys.up || s.touchGrab));
  const crouch = grab ? 0.72 : r.airborne ? 0.9 : 1 - Math.min(0.14, Math.abs(r.lean) * 0.15) - r.tuck * 0.16 - (s.board ? 0.03 : 0.05);
  // the pole plant: the inside pole as the turn begins (skis only)
  const plant = s.board || r.airborne ? 0 : clamp(r.omega * 0.6, -1, 1) * (Math.abs(r.lean) < 0.25 ? 1 : 0);
  // (the snow's rise to the left: both skis stay on it in the turn)
  const lx = Math.cos(yaw) * 0.3, lz = -Math.sin(yaw) * 0.3, across = r.airborne || r.rail || r.crashT > 0 ? null : (s.height(r.x + lx, r.z + lz) - s.height(r.x - lx, r.z - lz)) / 0.6;
  if (fig.pose) fig.pose({ x: r.x, y: r.y + 0.03, z: r.z, yaw, grade, lean, flip: air?.flip || 0, plant, across, r, grab, tuck: r.airborne ? 0 : clamp(Math.max(r.tuck * 0.9, r.spring || 0), 0, 1) });
  else placeRiderFigure(fig, { x: r.x, y: r.y + 0.03, z: r.z, yaw, grade, lean, flip: air?.flip || 0, crouch, plant, across });
  fig.visible = true;
}

// --- The slalom course -------------------------------------------------------------------------------------------------
const GATE_COLOURS = { red: 0xe0261d, blue: 0x1f5fd1, pass: 0x3fd66b, miss: 0x5b6068 };

function buildSlalomCourse(run, state) {
  const gates = state.gates;
  const n = gates.length * 2;
  // the poles: 1.8 m, a little flag on each
  const poleGeo = new THREE.CylinderGeometry(0.03, 0.034, 1.9, 6).translate(0, 0.95, 0);
  const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardNodeMaterial({ roughness: 0.45 }), n);
  const cloth = new THREE.MeshStandardNodeMaterial({ roughness: 0.7, side: THREE.DoubleSide });
  const flagGeo = waving(new THREE.PlaneGeometry(0.8, 0.55, 6, 1).translate(0.42, 1.55, 0), cloth, 0.02);
  const flags = new THREE.InstancedMesh(flagGeo, cloth, n);
  let k = 0;
  for (const g of gates) {
    for (const side of [1, -1]) {
      const x = g.x + g.nx * g.half * side, z = g.z + g.nz * g.half * side;
      const y = groundHeight(x, z) - 0.05;
      // the flags face up the run, pointing out of the gate
      _m.makeRotationY(Math.atan2(g.tx, g.tz) + (side > 0 ? 0 : Math.PI)).setPosition(x, y, z);
      poles.setMatrixAt(k, _m);
      flags.setMatrixAt(k, _m);
      _c.set(GATE_COLOURS[g.colour]);
      poles.setColorAt(k, _c);
      flags.setColorAt(k, _c);
      k++;
    }
  }
  for (const m of [poles, flags]) { m.castShadow = true; m.frustumCulled = false; run.group.add(run.storage(m)); }
  poles.name = 'SlalomPoles'; flags.name = 'SlalomFlags';
  run.slalom = { poles, flags, shown: gates.map(() => null) };

  // the start house beside the start (the racer's camera behind stays clear of it), the light barrier across the line
  const pts = state.pts;
  const sx = pts[0], sz = pts[1];
  const head = Math.atan2(pts[2] - sx, pts[3] - sz);
  const fx = Math.sin(head), fz = Math.cos(head);
  const wood = new THREE.MeshStandardNodeMaterial({ color: 0x8a5a33, roughness: 0.8 });
  const red = new THREE.MeshStandardNodeMaterial({ color: 0xd42a20, roughness: 0.55 });
  const house = new THREE.Group();
  house.name = 'SlalomStartHouse';
  const walls = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.5, 2.6), wood); walls.position.set(0, 1.25, -0.6); // (open at the front)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.25, 3.4), red); roof.position.set(0, 2.62, -0.4); roof.rotation.x = -0.12;
  const banner = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.5, 0.06), red); banner.position.set(0, 2.25, 0.72);
  house.add(walls, roof, banner);
  const lx0 = Math.cos(head), lz0 = -Math.sin(head);
  house.position.set(sx - fx * 1.5 + lx0 * 4.2, groundHeight(sx - fx * 1.5 + lx0 * 4.2, sz - fz * 1.5 + lz0 * 4.2), sz - fz * 1.5 + lz0 * 4.2);
  house.rotation.y = head;
  const post = new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8).translate(0, 0.55, 0);
  const lx = Math.cos(head), lz = -Math.sin(head);
  for (const side of [1, -1]) {
    const m = new THREE.Mesh(post, red);
    const x = sx + fx * 1.2 + lx * 1.6 * side, z = sz + fz * 1.2 + lz * 1.6 * side;
    m.position.set(x, groundHeight(x, z), z);
    run.group.add(m);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.015, 0.015), new THREE.MeshBasicNodeMaterial({ color: 0xff2a1a }));
  beam.position.set(sx + fx * 1.2, groundHeight(sx + fx * 1.2, sz + fz * 1.2) + 0.85, sz + fz * 1.2);
  beam.rotation.y = head;
  run.group.add(house, beam);

  // the finish banner over the finish line
  const f = state.finishLine;
  const fh = Math.atan2(f.tx, f.tz);
  const finish = new THREE.Group();
  finish.name = 'SlalomFinish';
  const ground = groundHeight(f.x, f.z);
  const tall = new THREE.CylinderGeometry(0.16, 0.16, 5, 10).translate(0, 2.5, 0);
  for (const side of [1, -1]) {
    const x = f.x + f.nx * f.half * side, z = f.z + f.nz * f.half * side;
    const m = new THREE.Mesh(tall, red);
    m.position.set(x, groundHeight(x, z), z);
    run.group.add(m);
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 64;
  const c2 = canvas.getContext('2d');
  c2.fillStyle = '#d42a20'; c2.fillRect(0, 0, 1024, 64);
  c2.fillStyle = '#fff'; c2.font = '800 40px Inter, sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle';
  c2.fillText('ZIEL · FINISH · DAVOS VERTICAL', 512, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.BoxGeometry(f.half * 2, 1.1, 0.08), new THREE.MeshStandardNodeMaterial({ map: tex, roughness: 0.6 }));
  sign.position.set(0, 4.4, 0);
  finish.add(sign);
  finish.position.set(f.x, Math.max(ground, groundHeight(f.x + f.nx * f.half, f.z + f.nz * f.half), groundHeight(f.x - f.nx * f.half, f.z - f.nz * f.half)), f.z);
  finish.rotation.y = fh;
  run.group.add(finish);
  // the advertising either side of the finish, facing the racer
  run.group.add(sponsorBoards([1, -1].flatMap((side) => [0, 1].map((i) => { const o = f.half + 2.6 + i * 4.4; return boardPlace(groundHeight, f.x + f.nx * o * side, f.z + f.nz * o * side, fh + Math.PI, { w: 4, h: 1, who: (i + (side > 0 ? 1 : 0)) % 2 }); }))));
}

function updateSlalomCourse(run) {
  const c = run.slalom, st = run.state;
  if (!c || !st?.results) return;
  let changed = false;
  for (let i = 0; i < st.results.length; i++) {
    const res = st.results[i];
    if (c.shown[i] === res) continue;
    c.shown[i] = res;
    _c.set(res === 'pass' ? GATE_COLOURS.pass : res === 'miss' ? GATE_COLOURS.miss : GATE_COLOURS[st.gates[i].colour]);
    // (the poles keep their colour; the flags tell passed and missed)
    c.flags.setColorAt(i * 2, _c); c.flags.setColorAt(i * 2 + 1, _c);
    if (res === 'miss') say(run.snow.toast, SNOW_TEXT.gateMissed(i + 1), '+3 s', '#ffb3a8', 1.6);
    changed = true;
  }
  if (changed) c.flags.instanceColor.needsUpdate = true;
}

// --- The big air (js/snow-park.js has its kicker, there all winter) ---------------------------------------------------------------------------------------------------------
function updateBigAir(run, ctx, dt) {
  const s = run.snow, st = run.state, r = s.rider, park = run.def.park;
  if (!r || !st) return;
  st.airborne = r.airborne;
  // the landings of the frame: a jump off the kicker scores
  for (const landing of s.landings.splice(0)) {
    if (landing.time < 0.35) continue;
    const jump = recordBigAirJump(st, landing, park);
    if (!jump) continue;
    const colour = jump.quality === 'clean' ? '#fff' : jump.quality === 'sketchy' ? '#ffd27a' : '#ff8f80';
    const facts = { p: jump.points, s: landing.time.toFixed(1) };
    say(s.toast, jump.quality === 'crash' ? 'Crash!' : msg(jump.name, jump.name), jump.quality === 'crash' ? msg('no points', 'keine Punkte') : jump.quality === 'clean' ? msg('clean landing · {p} pts · {s} s', 'sauber gelandet · {p} Pkt. · {s} s', facts) : msg('{q} landing · {p} pts · {s} s', 'wacklig gelandet · {p} Pkt. · {s} s', { ...facts, q: jump.quality }), colour, 2.8);
    s.backT = st.jumps.length < BIG_AIR_JUMPS ? 3.2 : 0;
    st.note = st.jumps.length < BIG_AIR_JUMPS ? 'Back up for the next jump …' : null;
  }
  if (run.phase !== 'running' || st.jumps.length >= BIG_AIR_JUMPS) return;
  // back up to the top: after a jump, past the kicker without one, or stopped on the way
  const u = bigAirU(r.x, r.z, park);
  const sp = riderSpeed(r);
  s.stillT = sp < 0.6 && !r.airborne ? s.stillT + dt : 0;
  let back = false;
  if (s.backT > 0) { if ((s.backT -= dt) <= 0) back = true; }
  else if (!r.airborne && (u > park.kickerLength + 3 || s.stillT > 4)) {
    back = true;
    st.note = u > park.kickerLength + 3 ? 'Missed the kicker: back to the top' : 'Stopped: back to the top';
    say(s.toast, u > park.kickerLength + 3 ? 'Missed the kicker' : 'Back to the top', 'Try again: this one does not count', '#ffd27a', 2);
  }
  if (back) {
    const start = run.resolveStart();
    placeRider(run, start.x, start.z, start.heading);
    run.hooks.cameraSystem?.resetForTeleport?.();
    s.stillT = 0;
    setTimeout(() => { if (!run.disposed && st.note && !st.airborne) st.note = null; }, 2500);
  }
}

// --- The slopestyle (js/missions-data-slopestyle.js) ----------------------------------------------------------------------------
function updateSlopestyle(run, dt) {
  const s = run.snow, st = run.state, r = s.rider, park = run.def.snowPark;
  if (!r || !st) return;
  st.airborne = r.airborne; st.rail = !!r.rail;
  for (const landing of s.landings.splice(0)) {
    const trick = recordTrick(st, landing);
    if (!trick) continue;
    const bad = trick.points <= 0, colour = trick.quality === 'clean' ? '#fff' : bad ? '#ff8f80' : '#ffd27a';
    say(s.toast, trick.fell ? 'Off the rail' : bad ? 'Crash!' : msg(trick.name, trick.name), bad ? msg('no points', 'keine Punkte') : trick.again ? msg('{p} pts · shown before', '{p} Pkt. · schon gezeigt', { p: trick.points }) : msg('{p} pts', '{p} Pkt.', { p: trick.points }), colour, 2.2);
  }
  const now = st.runs[st.runs.length - 1], { u, v } = parkFrame(park, r.x, r.z);
  s.panel?.update(dt, { points: runPoints(now), stats: { best: st.over ? String(bestRun(st)) : null } });
  s.balance?.show(!!r.rail);
  if (r.rail) s.balance?.update({ rows: { balance: balanceRow(r) } });
  if (run.phase !== 'running') return;
  s.stillT = riderSpeed(r) < 0.6 && !r.airborne ? s.stillT + dt : 0;
  if (s.backT > 0) {
    if ((s.backT -= dt) > 0) return;
    // (the second run, from the top)
    if (st.runs.length < SLOPESTYLE.runs) st.runs.push(createRun());
    st.note = null;
    toTheTop(run);
    return;
  }
  if (now.done) return;
  if (u > park.finish || (u > 60 && s.stillT > 5)) {
    const bonus = finishRun(st), last = st.runs.length >= SLOPESTYLE.runs, pts = runPoints(now);
    say(s.toast, msg('Run {n}: {p} pts', 'Lauf {n}: {p} Pkt.', { n: st.runs.length, p: pts }), bonus ? msg('all clean: +{b}', 'alles sauber: +{b}', { b: bonus }) : null, bonus ? '#ffd24a' : '#fff', 3.4);
    if (!last) { s.backT = SLOPESTYLE.backS; st.note = 'Up again for the second run …'; }
    st.over++;
  } else if (Math.abs(v) > SLOPESTYLE.off || s.stillT > 5) {
    say(s.toast, 'Back to the top', 'Off the line: the run starts again', '#ffd27a', 2);
    st.runs[st.runs.length - 1] = createRun();
    toTheTop(run);
  }
}
function toTheTop(run) {
  const start = run.resolveStart();
  placeRider(run, start.x, start.z, start.heading);
  run.hooks.cameraSystem?.resetForTeleport?.();
  run.snow.stillT = 0; run.snow.landings.length = 0;
}

export const SNOW_FEATURES = { skis: riderFeature('ski'), board: riderFeature('board') };
