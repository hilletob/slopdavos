// tools/character-studio/stage.mjs
// The studio's stage: people of js/character/ on a snow-bright floor, moving in place (the ground runs under them), with
// what their sport needs. The sports the game already poses use the game's own functions (skating, cross-country, golf,
// bicycle, paraglider, pistes), so that what is seen here is what the game will show.
import * as THREE from 'three/webgpu';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { QUALITY } from '../../js/quality.js';
import { PersonRig, poseBuffer } from '../../js/pedestrians.js';
import { BOARD_TOES, Poser, Cast, STANCE, between } from '../../js/mission-people.js';
import { loadPersonClips } from '../../js/person-clips.js';
import { SKIER_TECH, skierCadence } from '../../js/cross-country.js';
import { STANDS } from '../../js/character/footwear.js';
import { NordicBody } from '../../js/character/nordic.js';
import { MIDDLE, boarderAloft, ducked, flying, skierAloft, tucking } from '../../js/character/freeride.js';
import { boarderPose } from '../../js/winter-sports.js';
import { poseHockeyPlayer } from '../../js/character/hockey.js';
import { PairMotion } from '../../js/schwinger-figures.js';
import { CharacterCrowd } from '../../js/character/crowd.js';
import { CharacterFigure } from '../../js/character/figure.js';
import { loadPeople } from '../../js/character/library.js';
import { GEAR } from '../../js/character/gear.js';
import { poseSkater } from '../../js/missions-ice.js';
import { layStick } from '../../js/character/hockey-stick.js';
import { Life, carving, cheering, dancing, gliding, golfing, headTo, keyed, sitting, skateboarding, skating, sledging, softReach, stickhandling, swimming, trunk, wakeboarding, waving } from '../../js/character/moves.js';
import { B } from '../../js/character/skeleton.js';
import { Hike } from '../../js/character/hike.js';
import { Supple } from '../../js/character/supple.js';

const Q = new URLSearchParams(globalThis.location?.search);
export const FLAGS = { webgl: Q.has('webgl'), phone: Q.has('phone') };
if (FLAGS.webgl) QUALITY.backend = 'WebGL2';

const IDQ = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _at = new THREE.Vector3(), _m = new THREE.Matrix4();
const yawQ = (a) => new THREE.Quaternion().setFromAxisAngle(Y, a);
const flat = () => 0, { sin, cos, PI, max, min, abs } = Math;
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
/** A stick from the hand `i`, running along `dir` (world) */
function stick(prop, a, i, dir) { const g = a.figure.full.grip(i, a.figure.scale); prop.visible = true; prop.position.set(...g.p); prop.quaternion.setFromUnitVectors(DOWN, _v.set(...norm(dir))); return g; }
function under(prop, a, bone, y = 0, z = 0, q = null) { // (what is strapped under a foot)
  const m = a.figure.full.m[bone], j = a.figure.full.j[bone], s = a.figure.scale, p = a.figure.full.at(bone, [j[0], 0.0, j[2]], s);
  prop.quaternion.set(...m.q); if (q) prop.quaternion.multiply(q);
  prop.position.set(...p).add(_v.set(0, y, z).applyQuaternion(prop.quaternion)); prop.scale.setScalar(1); prop.visible = true;
}
const gait = (speed, extra = {}, slope = 0) => ({ speed, play(a, t, dt) { const g = slope ? (o, x, z) => (z ?? 0) * slope : flat; a.z += speed * dt; a.poser.rig.update(dt, 0, a.z, 0, g); a.dy = slope * a.z; return extra; } });

// Another way every other second, a stop and a turn on the spot: [until (s), the way (rad), the pace's share], as js/controllers.js walks the player
const WAYS = [[2, 0, 1], [4, 1.57, 1], [6, -1.57, 1], [8, 0.6, 1], [9.4, 0.6, 0], [10.4, 3.1, 0], [11.4, 1.2, 0], [13, 1.2, 1], [15, 4.3, 1]];
const turning = (speed, extra = {}) => ({ speed, timed: true, play(a, t, dt) {
  const u = t % 15, [, to, on] = WAYS.find((w) => u < w[0]); let e = to - (a.way ?? 0); e -= Math.round(e / (2 * Math.PI)) * 2 * Math.PI; const spin = on ? 14 : 2.6; a.way = (a.way ?? 0) + max(-spin * dt, min(spin * dt, e));
  const want = speed * on * max(0, min(1, (cos(e) + 0.3) / 1.3)), v = a.pace ?? 0; a.pace = v + max(-12 * dt, min((5.5 * dt * speed) / 8.2 * 1.6, want - v)); a.x = (a.x ?? 0) + sin(a.way) * a.pace * dt; a.z += cos(a.way) * a.pace * dt;
  a.clips('idle'); a.poser.rig.update(dt, a.x, a.z, a.way, flat); return extra; } });

// Off at a run and to a stop again, every five seconds, as the player goes (5.5 and 12 m/s²)
const halting = (speed) => ({ speed, timed: true, play(a, t, dt) {
  const u = t % 5;
  a.pace = max(0, min(speed, (u - 0.8) * 5.5, speed - (u - 2.9) * 12));
  a.z += a.pace * dt;
  a.clips('street'); a.poser.rig.update(dt, 0, a.z, 0, flat);
  return null;
} });

// Leave a second for the run-up, then jump every two seconds as in js/controllers.js updatePerson.
const jumping = (speed) => ({ speed, timed: true, play(a, t, dt) {
  const u = (t + 1) % 2, air = max(0, 5.2 * u - 7.25 * u * u);
  a.z += speed * dt;
  if (!speed) a.clips('idle');
  a.poser.rig.update(dt, 0, a.z, 0, flat, null, air > 0.02 ? air : 0);
  return null;
} });

// One jump after the other over a kicker, 1.5 s in the air: a turn to the left, one to the right, a somersault forwards, one backwards
const TRICKS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function leaping(a, t, dt) {
  const T = 2.8, AIR = 1.5, u = t % T, [spin, flip] = TRICKS[Math.floor(t / T) % 4], x = (u - 0.8) / AIR, up = x > 0 && x < 1, e = max(0, min(1, (x - 0.06) / 0.74)), turned = 2 * PI * e * e * (3 - 2 * e), rate = (2 * PI * 6 * e * (1 - e)) / (0.74 * AIR), y = up ? 7.4 * x * (1 - x) : 0;
  const sky = flying(a.sky ??= {}, { airborne: up, air: { spinRate: spin * rate, flipRate: flip * rate }, vy: (7.4 * (1 - 2 * x)) / AIR }, y, dt), q = yawQ(up ? spin * turned : 0).multiply(new THREE.Quaternion().setFromAxisAngle(_v.set(1, 0, 0), up ? flip * turned : 0));
  a.poser.rig.gaze = 'riding'; a.poser.rig.toTurn = up ? spin * (2 * PI - turned) : null;
  const p = _v.set(0, -MIDDLE, 0).applyQuaternion(q).add(_at.set(0, y + MIDDLE, 0)).toArray(); // (round the middle of the body)
  return { q, p, sky, low: up ? 0 : max(0, min(1, u / 0.5) * min(1, (0.85 - u) / 0.12)) * (u < 0.85 ? 0.8 : 0) };
}

/** The sports and moments: { label, group, outfit, gear, speed (the ground's), play(actor, t, dt) → extra, after(actor, t, props, extra) } */
export const SPORTS = {
  idle: { label: 'Stehen', group: 'Alltag', play(a, t, dt) { a.clips('idle'); a.poser.rig.update(dt, 0, a.z, 0, flat); return null; } },
  wait: { label: 'Warten in der Stadt', group: 'Alltag', play(a, t, dt) { a.clips('street'); a.poser.rig.setHabits(['pockets', 'folded', 'back', 'front']); a.poser.rig.update(dt, 0, a.z, 0, flat); return null; } },
  talk: { label: 'Reden', group: 'Alltag', speech: true, play(a, t, dt) { a.clips('talk'); a.poser.rig.update(dt, 0, a.z, 0, flat); return null; } },
  listen: { label: 'Zuhören', group: 'Alltag', play(a, t, dt) { a.clips('listen'); a.poser.rig.update(dt, 0, a.z, 0, flat); return null; } },
  walk: { label: 'Gehen', group: 'Alltag', ...gait(1.38) },
  halts: { label: 'Anlaufen und bremsen', group: 'Alltag', ...halting(6.5) },
  run: { label: 'Rennen', group: 'Alltag', outfit: 'sommer', ...gait(3.7) },
  turns: { label: 'Gehen, Richtungswechsel', group: 'Alltag', ...turning(1.9) },
  runTurns: { label: 'Rennen, Richtungswechsel', group: 'Alltag', outfit: 'sommer', ...turning(5.5) },
  jump: { label: 'Springen', group: 'Alltag', ...jumping(0) },
  leap: { label: 'Springen aus dem Lauf', group: 'Alltag', outfit: 'sommer', ...jumping(4.6) },
  sit: { label: 'Sitzen', group: 'Alltag', gear: ['chair'], play(a, t) { a.strike(sitting(t)); return { curl: [0.3, 0.3] }; }, after(a, t, p) { p.chair[0].visible = true; } },
  wave: { label: 'Winken', group: 'Alltag', mood: 'happy', play(a, t) { const u = t % 5, p = waving(u, max(0, min(1, u * 1.8, (4.6 - u) * 1.8))); a.strike(p); return { curl: [0.25, 0.04], thumb: [0.2, 0] }; } },
  cheer: { label: 'Jubeln', group: 'Alltag', mood: 'laugh', play(a, t) { a.strike(cheering(t)); return { curl: [0.9, 0.9], thumb: [0.8, 0.8] }; } },
  dance: { label: 'Tanzen', group: 'Alltag', mood: 'happy', play(a, t) { a.strike(dancing(t)); return { curl: [0.35, 0.35] }; } },
  hike: { label: 'Wandern', group: 'Sommer', outfit: 'wandern', gear: ['hikingPoles'], speed: 1.2, play(a, t, dt) { a.z += 1.2 * dt; a.poser.rig.update(dt, 0, a.z, 0, flat); return (a.hike ??= new Hike()).step(a.poser, () => 0, dt); },
    after(a, t, p) { a.hike.poles.forEach((P, i) => { stick(p.hikingPoles[i], a, i, P.dir.toArray()); p.hikingPoles[i].scale.y = P.long / 1.12; }); } },
  bike: { label: 'Velo', group: 'Sommer', outfit: 'velo', gear: ['bike'], speed: 6, play(a, t) {
    const b = a.props.bike[0], u = b.userData, stand = 0.5 - 0.5 * cos(Math.max(0, (t % 12) - 7) * PI * 2 / 5), crank = t * 7.4, sway = sin(crank) * 0.07 * stand;
    b.visible = true; b.rotation.set(0, 0, sway); b.position.set(0, 0, 0); u.crank.rotation.x = crank; u.rear.rotation.x = u.front.children[0].rotation.x = u.front.children[1].rotation.x = t * 6 / u.R; b.updateMatrixWorld(true);
    a.poser.rig.ride(a.frame(b), crank, { seat: { y: 0.96, z: -0.27 }, bars: { y: 1.0, z: 0.42 }, gripHalf: 0.27, bracket: { y: 0.29, z: -0.06 }, crankLength: 0.17, pedalHalf: 0.115, lean: 0.5 + 0.035 * sin(crank * 2) * (1 + stand) + 0.05 * sin(t * 0.6), stand: stand * 0.8 });
    // the shoulders work against the pedals, more so out of the saddle; a look aside now and then
    const w = sin(crank + 0.4), much = 1 + stand * 1.1, aside = keyed([[0, 0], [2.4, 0], [3, 0.55], [4, 0.5], [4.7, 0], [12, 0]], t, 12); trunk(a.poser, [0.03 * cos(crank * 2) * much, 0.105 * w * much + aside * 0.12, -0.085 * w * much - sway * 0.5], { hold: true, follow: 0.35, look: [0.04 * cos(crank * 2 + 0.6), aside, 0.03 * w] });
    return { shrug: [0.25 + 0.2 * w, 0.25 - 0.2 * w], hand: [{ along: [1, sway, 0], either: true }, { along: [1, sway, 0], either: true }], curl: [0.82, 0.82], thumb: [0.75, 0.75] };
  } },
  skateboard: { label: 'Skateboard', group: 'Sommer', outfit: 'hoodie', gear: ['skateboard'], speed: 3.4, play(a, t) { const p = a.now = skateboarding(t); a.strike(p, p.lift, -PI / 2); return { curl: [0.15, 0.15] }; }, after(a, t, p) { const b = p.skateboard[0]; b.visible = true; b.position.set(0, a.now.lift + Math.max(0, a.now.tilt) * 0.12, 0); b.rotation.set(-a.now.tilt * 0.9, 0, 0); } },
  golf: { label: 'Golf', group: 'Sommer', outfit: 'hemd', gear: ['golfClub', 'ball'], play(a, t) {
    const g = a.golf = golfing(t); a.poser.rig.yaw = 0; a.poser.rig.speed = a.poser.rig.gait = 0; const s = a.poser.rig.s; a.poser.strike(g, 0, 0, 0, IDQ, { lean: _q2.set(...g.lean), hold: g.hands.map((h) => new THREE.Vector3(...h).multiplyScalar(s)) }); g.hands.forEach((h, i) => softReach(a.poser, i, _w.set(...h).multiplyScalar(s), _v.set(...g.elbows[i]).applyQuaternion(_q2))); headTo(a.poser, g.look);
    const d = g.dir.map((x) => -x); return { hand: [{ along: d, palm: g.face.map((x) => -x), bend: 0.75 }, { along: d, palm: g.face, bend: 0.75 }], curl: [0.92, 0.92], thumb: [0.55, 0.55] }; // (the thumbs down the shaft)
  }, after(a, t, p) {
    const l = a.figure.full.grip(0, a.figure.scale).p, r = a.figure.full.grip(1, a.figure.scale).p, c = p.golfClub[0], u = t % 6, b = p.ball[0], f = max(0, u - 2.56), at = l.map((x, k) => (x + r[k]) / 2 - a.golf.dir[k] * 0.05), long = 1.04 * a.figure.scale;
    c.visible = true; c.position.set(...at); c.quaternion.setFromUnitVectors(DOWN, _v.set(...a.golf.dir)); c.scale.set(1, long, 1); c.children[2].scale.y = 1 / long; c.children[2].position.y = -1 + 1 / long;
    if (u < 0.05 || !a.tee) { const k = at[1] / -a.golf.dir[1]; a.tee = [at[0] + a.golf.dir[0] * k + 0.05, at[2] + a.golf.dir[2] * k + 0.03]; } b.position.set(a.tee[0] + f * 40, 0.03 + f * 13 - f * f * 5, a.tee[1]); b.visible = f < 1.2; } },
  swim: { label: 'Schwimmen', group: 'Sommer', outfit: 'wasser', water: 1, speed: 1.3, gear: [], play(a, t) { a.strike(swimming(t, 1)); return { curl: [0.12, 0.12], thumb: [0.1, 0.1] }; } },
  wake: { label: 'Wakeboard', group: 'Sommer', outfit: 'wasser', water: 0.02, speed: 8, gear: ['wakeboard', 'handle'], play(a, t) { const p = a.now = wakeboarding(t), e = _q2.setFromEuler(new THREE.Euler(0, 0, -p.cut * 0.3)).clone(); a.cutQ = e; a.strike(p, 0, -PI / 2, e.clone().multiply(yawQ(-PI / 2))); return { hand: [{ along: [1, 0, 0], either: true }, { along: [1, 0, 0], either: true }], curl: [0.9, 0.9], thumb: [0.8, 0.8] }; }, after(a, t, p) { const b = p.wakeboard[0]; b.visible = true; b.quaternion.copy(a.cutQ); b.position.set(0, 0.01, 0); const l = a.figure.full.grip(0, a.figure.scale).p, r = a.figure.full.grip(1, a.figure.scale).p, h = p.handle[0]; h.visible = true; h.position.set((l[0] + r[0]) / 2, (l[1] + r[1]) / 2, (l[2] + r[2]) / 2); } },
  paraglide: { label: 'Gleitschirm', group: 'Sommer', outfit: 'wandern', hat: 'bikeHelmet', gear: ['wing', 'brakes'], air: true, play(a, t) {
    // the wing goes into the turn first, the pilot swings out after it
    const turn = (u) => 0.26 * sin(u * 0.62) + 0.07 * sin(u * 1.37 + 1), b = turn(t), late = turn(t - 0.7), surge = 0.07 * sin(t * 0.9), C = new THREE.Vector3(0, 1.25 + 0.03 * sin(t * 0.7), 0), Z = (x, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, -z));
    a.hang = { C, q: Z(surge * 0.5, late), wing: Z(surge, b * 1.12) }; const p = a.now = gliding(t, b, late); a.poser.rig.yaw = 0; a.poser.rig.speed = a.poser.rig.gait = 0; a.poser.strike(p, C.x, C.y, C.z, a.hang.q); a.ease(p, C.x, C.y, C.z, a.hang.q); return { curl: [0.88, 0.88], thumb: [0.7, 0.7], hand: [1, -1].map((s) => ({ along: [s, 0.1, 0.25], either: true })), shrug: p.pull.map((x) => 0.5 * (1 - x)) };
  }, after(a, t, p) { const w = p.wing[0]; w.visible = true; w.position.copy(a.hang.C); w.quaternion.copy(a.hang.wing); { // (the seat goes with the hips)
    const n = a.now, h = new THREE.Vector3(...n.hip).multiplyScalar(a.figure.scale).applyQuaternion(a.hang.q), q = a.hang.q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(n.hipR[0] + 0.12, n.hipR[1], n.hipR[2], 'YXZ'))), k = a.hang.wing.clone().invert(); w.children[2].position.copy(h.sub(_v.set(0, -0.42, -0.03).applyQuaternion(q))).applyQuaternion(k); w.children[2].quaternion.copy(k).multiply(q); }
    for (let i = 0; i < 2; i++) { const g = p.brakes[i], s = i ? -1 : 1, h = a.figure.full.grip(i, a.figure.scale).p; g.visible = true; g.position.set(...h); const to = _v.set(s * 2.4, 5.0, -0.62).applyQuaternion(a.hang.wing).add(a.hang.C).sub(g.position), l = to.length(); g.quaternion.setFromUnitVectors(Y, to.divideScalar(l)); g.children[1].scale.y = l; } } },
  schwingen: { label: 'Schwingen', group: 'Sommer', outfit: 'schwinger', pair: true, mood: 'effort', play(a, t, dt) { return { curl: [0.75, 0.75], thumb: [0.6, 0.6] }; } },
  ski: { label: 'Ski Carving', group: 'Winter', outfit: 'ski', gear: ['skis', 'skiPoles'], speed: 11, play(a, t) {
    const n = sin(t * 2.15), lean = 0.8 * n * (1.2 - 0.2 * n * n), c = cos(t * 2.15 + 0.25), plant = Math.abs(c) ** 8 * Math.sign(c), turn = -0.5 * cos(t * 2.15), q = yawQ(turn), tip = new THREE.Quaternion().setFromAxisAngle(_v.set(0, 0, 1), -Math.atan(lean)); a.turn = turn; a.lean = lean;
    a.strike(carving(lean, plant, t, turn), 0, turn, q.clone().multiply(tip)); const d = (s) => { const v = _v.set(s * 0.2, -0.75, -0.72 + 0.6 * max(0, s * plant)).applyQuaternion(q); return [v.x, v.y, v.z]; }; a.dirs = [d(1), d(-1)];
    return { hand: a.dirs.map((x) => ({ along: x })), curl: [0.9, 0.9], thumb: [0.8, 0.8] };
  }, after(a, t, p) { for (let i = 0; i < 2; i++) { under(p.skis[i], a, i ? B.footR : B.footL, 0.08 - STANDS.ski, 0.0); stick(p.skiPoles[i], a, i, a.dirs[i]); } } },
  tuck: { label: 'Ski Hocke mit Kurven', group: 'Winter', outfit: 'ski', gear: ['skis', 'skiPoles'], speed: 18, mood: 'focus', play(a, t) {
    const n = sin(t * 1.7), lean = 0.75 * n * (1.2 - 0.2 * n * n), turn = -0.35 * cos(t * 1.7), q = yawQ(turn), p = { ...tucking(lean, t), feet: carving(lean, 0, t, turn).feet }; a.lean = lean; a.strike(p, 0, turn, q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(_v.set(0, 0, 1), -Math.atan(lean))));
    a.dirs = p.poles.map((d) => { const v = _v.set(...d).applyQuaternion(q); return [v.x, v.y, v.z]; }); return { hand: a.dirs.map((x) => ({ along: x })), curl: [0.95, 0.95], thumb: [0.8, 0.8] }; }, after(a, t, p) { SPORTS.ski.after(a, t, p); } },
  skiAir: { label: 'Ski Sprünge', group: 'Winter', outfit: 'ski', gear: ['skis', 'skiPoles'], speed: 12, mood: 'focus', play(a, t, dt) {
    const { q, p: [x, y, z], sky, low } = leaping(a, t, dt), p = skierAloft(between(carving(0, 0, t, 0), tucking(0, t), low), sky); a.poser.rig.yaw = 0; a.poser.strike(p, x, y, z, q); a.ease(p, x, y, z, q);
    a.dirs = p.poles.map((d) => { const v = _v.set(...d).applyQuaternion(q); return [v.x, v.y, v.z]; }); return { hand: a.dirs.map((x) => ({ along: x })), curl: [0.95, 0.95], thumb: [0.8, 0.8] }; }, after(a, t, p) { SPORTS.ski.after(a, t, p); } },
  boardAir: { label: 'Snowboard Sprünge', group: 'Winter', outfit: 'snowboard', gear: ['snowboard'], speed: 10, mood: 'focus', play(a, t, dt) {
    const { q, p: [x, y, z], sky, low } = leaping(a, t, dt), p = boarderAloft(ducked(boarderPose({ phase: t }, 0, 1), low), sky); a.boardQ = q; const b = q.clone().multiply(yawQ(-PI / 2)); a.poser.rig.yaw = 0; a.poser.strike(p, x, y, z, b); a.ease(p, x, y, z, b); return { curl: [0.3, 0.3] }; }, after(a, t, p) { SPORTS.snowboard.after(a, t, p); } },
  snowboard: { label: 'Snowboard', group: 'Winter', outfit: 'snowboard', gear: ['snowboard'], speed: 9, play(a, t) { const lean = 0.6 * sin(t * 1.8), turn = 0.4 * cos(t * 1.8), q = yawQ(turn), tip = new THREE.Quaternion().setFromAxisAngle(_v.set(0, 0, 1), Math.atan(lean)); a.boardQ = q.clone().multiply(tip); a.strike(boarderPose({ phase: t * 1.8 }, lean, 1), 0.135 * Math.abs(sin(Math.atan(lean))), 0, a.boardQ.clone().multiply(yawQ(-PI / 2))); return { curl: [0.3, 0.3] }; }, after(a, t, p) { const b = p.snowboard[0], f = a.figure.full, s = a.figure.scale, l = f.at(B.footL, [f.j[B.footL][0], 0.08 - STANDS.board, f.j[B.footL][2] - BOARD_TOES], s); b.visible = true; b.quaternion.copy(a.boardQ); b.position.set(...l).add(_v.set(0, 0, -STANCE * s).applyQuaternion(a.boardQ)); } },
  classic: { label: 'Langlauf klassisch', group: 'Winter', outfit: 'langlauf', gear: ['xcSkis', 'xcPoles'], speed: 3.6, play(a, t, dt) { return a.nordic(SKIER_TECH.DIAGONAL, 3.6, 0.03, 'classic', dt); }, after(a, t, p) { a.nordicGear(p); } },
  skating: { label: 'Langlauf Skating', group: 'Winter', outfit: 'langlauf', gear: ['xcSkis', 'xcPoles'], speed: 5.2, play(a, t, dt) { return a.nordic(SKIER_TECH.V2, 5.2, 0.01, 'skate', dt); }, after(a, t, p) { a.nordicGear(p); } },
  offset: { label: 'Langlauf Skating bergauf', group: 'Winter', outfit: 'langlauf', gear: ['xcSkis', 'xcPoles'], speed: 3.4, play(a, t, dt) { return a.nordic(SKIER_TECH.V2_ALT, 3.4, 0.06, 'skate', dt); }, after(a, t, p) { a.nordicGear(p); } },
  doublePole: { label: 'Langlauf Doppelstock', group: 'Winter', outfit: 'langlauf', gear: ['xcSkis', 'xcPoles'], speed: 5.2, play(a, t, dt) { return a.nordic(SKIER_TECH.DOUBLE_POLE, 5.2, 0, 'classic', dt); }, after(a, t, p) { a.nordicGear(p); } },
  herringbone: { label: 'Langlauf Grätenschritt', group: 'Winter', outfit: 'langlauf', gear: ['xcSkis', 'xcPoles'], speed: 1.3, play(a, t, dt) { return a.nordic(SKIER_TECH.HERRINGBONE, 1.3, 0.2, 'classic', dt); }, after(a, t, p) { a.nordicGear(p); } },
  xcTuck: { label: 'Langlauf Abfahrt', group: 'Winter', outfit: 'langlauf', gear: ['xcSkis', 'xcPoles'], speed: 8, play(a, t, dt) { return a.nordic(SKIER_TECH.TUCK, 8, -0.1, 'classic', dt); }, after(a, t, p) { a.nordicGear(p); } },
  xcWait: { label: 'Langlauf Warten', group: 'Winter', outfit: 'langlauf', gear: ['xcSkis', 'xcPoles'], speed: 0.01, play(a, t, dt) { return a.nordic(SKIER_TECH.STAND, 0.01, 0, 'classic', dt); }, after(a, t, p) { a.nordicGear(p); } },
  speed: { label: 'Eisschnelllauf', group: 'Winter', outfit: 'langlauf', hat: 'none', gear: ['blades'], speed: 9, play(a, t) { poseSkater(a.poser.rig, 0, 0, 0, 0, { crouch: 0.9, phase: t * 3, push: 1, lean: 0, arms: 'swing' }); return { curl: [0.3, 0.3] }; }, after(a, t, p) { SPORTS.ice.after(a, t, p); } },
  ice: { label: 'Eislauf', group: 'Winter', outfit: 'pullover', hat: 'headband', gear: ['blades'], speed: 4.4, play(a, t) { a.strike(skating(t)); return { curl: [0.3, 0.3] }; }, after(a, t, p) { for (let i = 0; i < 2; i++) under(p.blades[i], a, i ? B.footR : B.footL); } },
  hockey: { label: 'Eishockey', group: 'Winter', outfit: 'hockey', gear: ['blades', 'hockeyStick', 'puck'], speed: 5, mood: 'focus', play(a, t) {
    const p = a.now = stickhandling(t), d = p.dir.map((x) => -x); a.fix ??= [0, 0, 0]; p.hands[0] = p.hands[0].map((x, k) => x + a.fix[k]); a.strike(p); return { hand: [{ along: d, bend: 0.55 }, { along: d, bend: 0.55 }], curl: [0.92, 0.92], thumb: [0.7, 0.7] }; // (both thumbs towards the blade)
  }, after(a, t, p) { SPORTS.ice.after(a, t, p); const g = a.figure.full.grip(1, a.figure.scale).p, h = p.hockeyStick[0], n = a.now, d = [n.blade[0] - g[0], n.blade[1] - g[1], n.blade[2] - 0.12 - g[2]], push = Math.sign(cos(t * 4.6)); h.visible = true; h.matrixAutoUpdate = false; layStick(h.matrix, _at.set(g[0] + d[0], g[1] + d[1], g[2] + d[2]), _v.set(...g), 0, 1, 0);
    const l = a.figure.full.grip(0, a.figure.scale).p, u = norm(d); a.fix = a.fix.map((x, k) => max(-0.16, min(0.16, x + (g[k] + u[k] * 0.3 - l[k]) * 0.35))); // (the lower hand onto the stick where it is)
    a.puck = (a.puck ?? 0) + (push * 0.05 - (a.puck ?? 0)) * 0.25; p.puck[0].visible = true; p.puck[0].position.set(n.blade[0] + a.puck, 0.013, n.blade[2] + 0.02); } },
  hockeyPlay: { label: 'Eishockey im Spiel', group: 'Winter', outfit: 'hockey', gear: ['blades', 'hockeyStick', 'puck'], speed: 5, mood: 'focus', play(a, t, dt) {
    // (what the match asks for, one after the other: skating, a turn, the puck led, the wind-up and the shot, a poke, the stop, a check, the cheer)
    const u = t % 17, k = (x, y, e = 0.25) => max(0, min(1, (u - x) / e)) * max(0, min(1, (y - u) / e)), led = u > 5 && u < 8.6, f = a.poser; f.blade ??= new THREE.Vector3(1e6, 0, 0);
    a.beat = (a.beat || 0) + dt * (3 + 3 * k(0, 5) + 1.5 * k(5, 8)); const side = 0.48 * sin(t * 4.2), puck = led && u < 7.7 ? _at.set(-side, 0.03, 1.0 - 0.3 * abs(side)).clone() : null; a.puckAt = puck;
    a.now = poseHockeyPlayer(f, 0, 0, 0, 0, { phase: a.beat * 1.2, push: 1 * k(0, 8, 0.6), speed: k(0, 8, 0.8), lean: 0.42 * k(2, 4.6, 0.5), wind: k(7.7, 8.55, 0.7) > 0 && u < 8.5 ? min(1, (u - 7.7) / 0.6) : 0, swing: u >= 8.5 && u < 8.9 ? 1 - (u - 8.5) * 2.6 : u >= 8.9 && u < 9 ? max(0, 1 - (u - 8.5) * 2.6) : 0, power: 1, poke: u > 9.8 && u < 10.4 ? sin(((u - 9.8) / 0.6) * PI) : 0, turn: -1.15 * k(11, 12.2), fall: k(12.8, 14.2, 0.45), party: u > 14.8 && u < 16.8 ? (u - 14.8) * 6 : null, t }, puck, dt);
    return f.rig.extra; }, after(a, t, p) { SPORTS.ice.after(a, t, p); const h = p.hockeyStick[0], n = a.now; h.visible = true; h.matrixAutoUpdate = false; layStick(h.matrix, n.blade, n.top, 0, 1, 0); p.puck[0].visible = !!a.puckAt; if (a.puckAt) p.puck[0].position.set(a.puckAt.x, 0.013, a.puckAt.z); } },
  sled: { label: 'Schlitteln', group: 'Winter', outfit: 'winter', gear: ['sled'], speed: 7, mood: 'laugh', play(a, t) { a.now = sledging(t); a.strike(a.now); return { curl: [0.85, 0.85], thumb: [0.6, 0.6] }; }, after(a, t, p) { const s = p.sled[0]; s.visible = true; s.position.y = 0.006 * sin(t * 23); s.rotation.set(0, a.now.turn * 0.08, -a.now.turn * 0.05); } }
};

/** One person on the stage with a movement of theirs */
export class Actor {
  constructor(stage, spec, { level = 0, x = 0, z = 0, yaw = 0, seed = 0.3, move = 'idle' } = {}) {
    this.stage = stage; this.root = new THREE.Group(); this.root.position.set(x, 0, z); this.root.rotation.y = yaw; this.inner = new THREE.Group(); this.root.add(this.inner); stage.scene.add(this.root);
    this.figure = new CharacterFigure(stage.lib, spec, { level, lean: FLAGS.phone, poseBuffer, seed }); this.inner.add(this.figure.mesh);
    this.poser = new Poser({ seed, scale: this.figure.scale, female: this.figure.female }); this.life = new Life(seed);
    this.props = {}; this.dirs = [[0, -1, 0], [0, -1, 0]]; this.t = seed * 7; this.z = 0; this.dy = 0; this.fade = 1; this.old = new Float32Array(31 * 4); this.posed = false;
    this.poser.rig.reset(0, 0, 0, flat); this.start(move);
  }
  dress(spec) { this.figure.dress(spec); this.poser.rig.setBuild({ scale: this.figure.scale, female: this.figure.female }); this.golf = null; this.poser.rig._ski = null; this.posed = false; }
  start(move) {
    if (this.move === move) return this;
    if (SPORTS[move].timed) this.t = 0;
    this.posed = false;
    this.old.set(this.poser.rig.pose); this.oldZ = this.z; this.oldY = this.dy; this.fade = this.move ? 0 : 1; this.move = move; this.dy = 0; this.plant = null;
    for (const k in this.props) for (const g of this.props[k]) { g.visible = false; g.scale.setScalar(1); }
    for (const k of SPORTS[move].gear || []) if (!this.props[k]) { this.props[k] = GEAR[k](); this.inner.add(...this.props[k]); }
    this.poser.rig.setClips(null); this.poser.rig.setHabits(null); this.poser.rig.hold = null; this.poser.rig.holdW = 0; this.poser.rig.placed = false; this.poser.rig.gaze = undefined; this.poser.rig.toTurn = null; this.z = this.x = 0; this.way = this.pace = undefined;
    return this;
  }
  clips(kind) { if (this.stage.clips) this.poser.rig.setClips(this.stage.clips[kind](this.figure.female)); }
  strike(pose, y = 0, yaw = 0, lean = null) { const q = lean || yawQ(yaw); this.poser.rig.yaw = yaw; this.poser.rig.speed = 0; this.poser.rig.gait = 0; this.poser.strike(pose, 0, y, 0, q); this.ease(pose, 0, y, 0, q); }
  ease(pose, x, y, z, q) { const s = this.poser.rig.s; for (let i = 0; i < 2; i++) softReach(this.poser, i, _w.set(...pose.hands[i]).multiplyScalar(s).applyQuaternion(q).add(_at.set(x, y, z)), _v.set(...pose.elbows[i]).applyQuaternion(q)); }
  frame(b) { this.dummy ??= new THREE.Object3D(); this.dummy.position.copy(b.position); this.dummy.quaternion.copy(b.quaternion); this.dummy.updateMatrixWorld(true); return this.dummy; }
  /** Where the skis or the board point (rad off +z) */
  course() { return this.move === 'ski' ? this.turn || 0 : this.move === 'snowboard' ? 0.4 * cos(this.t * 1.8) : this.move === 'tuck' ? -0.35 * cos(this.t * 1.7) : this.way ?? 0; }
  nordic(tech, v, grade, style, dt) {
    const r = this.poser.rig, slip = (this.slip ?? 0) + v * dt; this.slip = slip; this.phase = ((this.phase || 0) + skierCadence(tech, v, grade) * dt) % 1; r.yaw = 0; r.speed = 0;
    // (the ground runs under them: the poles' tips with it)
    const body = this.snow ??= new NordicBody(r); for (const p of body.poles) p.tip.z -= v * dt;
    body.pose({ tech, u: this.phase, v, grade, style, x: 0, z: 0, ground: flat, dt }); this.dirs = body.poles.map((p) => [p.dir.x, p.dir.y, p.dir.z]);
    return body.extra;
  }
  nordicGear(p) { const r = this.poser.rig; for (let i = 0; i < 2; i++) { const s = p.xcSkis[i]; s.visible = true; r.skis[i].decompose(s.position, s.quaternion, _v); stick(p.xcPoles[i], this, i, this.dirs[i]); } }
  update(dt) {
    if (dt === 0 && this.posed) return;
    this.posed = true;
    const S = SPORTS[this.move]; this.t += dt; this.fade = min(1, this.fade + dt / 0.45);
    let extra = this.pairPlayed ? { curl: [0.75, 0.75], thumb: [0.6, 0.6] } : S.play(this, this.t, dt);
    if (this.fade < 1) { // (from the last movement into this one)
      const s = this.poser.saved; s.set(this.old); for (let b = 0; b < 15; b++) { s[b * 8 + 6] += this.z - this.oldZ; s[b * 8 + 5] += this.dy - this.oldY; }
      const k = this.fade; this.poser.blend(k * k * (3 - 2 * k));
    }
    this.inner.position.set(-(this.x ?? 0), -this.dy, -this.z);
    if (!Q.has('stiff')) (this.supple ??= new Supple(this.life.t / 50)).step(this.poser.rig, dt, 1, this.x || this.z || this.pace !== undefined ? null : [Math.sin(this.course()) * (S.speed || 0), Math.cos(this.course()) * (S.speed || 0)]);
    extra = this.life.step(this.figure.full, this.poser.rig, dt, extra);
    this.figure.pose(this.poser.rig, extra, dt); S.after?.(this, this.t, this.props, extra);
  }
  dispose() { this.root.removeFromParent(); this.figure.dispose(); }
}

export class Stage {
  constructor(canvas) { this.canvas = canvas; this.actors = []; this.time = 1; this.run = this.aside = 0; this.view = { yaw: 0.35, pitch: 0.08, dist: 5, at: new THREE.Vector3(0, 0.95, 0), fov: 28 }; }
  async init() {
    const r = this.renderer = new THREE.WebGPURenderer({ canvas: this.canvas, antialias: true, forceWebGL: FLAGS.webgl });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; await r.init();
    if (!r.backend.isWebGPUBackend) QUALITY.backend = 'WebGL2';
    this.backend = r.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0xb9c6d2); s.fog = new THREE.Fog(0xb9c6d2, 14, 46);
    const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), 0.05).texture; s.environmentIntensity = 0.3;
    const sun = this.sun = new THREE.DirectionalLight(0xfff0dc, 2.3); sun.position.set(3.4, 5.4, 4.6); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.camera.layers.enableAll(); s.add(sun, sun.target); s.add(new THREE.HemisphereLight(0xcfe0f2, 0x8f8a84, 0.55));
    this.shadowSpan(4);
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#c4c9ce'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#aeb6bd'; g.lineWidth = 2; g.strokeRect(1, 1, 254, 254); g.fillStyle = '#b8bfc6'; for (let i = 0; i < 240; i++) g.fillRect(Math.random() * 256, Math.random() * 256, 1.6, 1.6);
    const tex = this.floorMap = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(80, 80); tex.anisotropy = 8; tex.colorSpace = THREE.SRGBColorSpace;
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })); this.floor.receiveShadow = true; s.add(this.floor);
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: 0x2f7f94, roughness: 0.12, transparent: true, opacity: 0.72 })); this.water.visible = false; s.add(this.water);
    this.camera = new THREE.PerspectiveCamera(28, 1, 0.05, 120);
    [this.lib, this.clips] = await Promise.all([loadPeople({ scale: FLAGS.phone ? 0.5 : 1 }), loadPersonClips().catch(() => null)]);
    this.resize(); addEventListener('resize', () => this.resize()); this.pointer();
    let last = performance.now();
    r.setAnimationLoop((now) => { const dt = min(0.05, (now - last) / 1000); last = now; this.frame(dt * this.time); });
    return this;
  }
  shadowSpan(w) { const c = this.sun.shadow.camera; c.left = -w; c.right = w; c.top = w; c.bottom = -w; c.near = 0.5; c.far = 24 + w; c.updateProjectionMatrix(); this.sun.shadow.normalBias = 0.012 * Math.max(1, w / 6); }
  resize() { const b = this.canvas.parentElement.getBoundingClientRect(); this.renderer.setPixelRatio(min(2, devicePixelRatio)); this.renderer.setSize(b.width, b.height, false); this.canvas.style.width = `${b.width}px`; this.canvas.style.height = `${b.height}px`; this.camera.aspect = b.width / b.height; }
  pointer() {
    const v = this.view, c = this.canvas; let on = null; const pts = new Map();
    c.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, e); c.setPointerCapture(e.pointerId); on = e; });
    c.addEventListener('pointermove', (e) => { const p = pts.get(e.pointerId); if (!p) return; if (pts.size === 2) { const [a, b] = [...pts.values()], d0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); pts.set(e.pointerId, e); const [x, y] = [...pts.values()]; v.dist *= d0 / Math.max(1, Math.hypot(x.clientX - y.clientX, x.clientY - y.clientY)); return; } v.yaw -= (e.clientX - p.clientX) * 0.008; v.pitch = max(-0.2, min(1.3, v.pitch + (e.clientY - p.clientY) * 0.006)); pts.set(e.pointerId, e); void on; });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, (e) => pts.delete(e.pointerId));
    c.addEventListener('wheel', (e) => { e.preventDefault(); v.dist = max(0.35, min(30, v.dist * Math.exp(e.deltaY * 0.001))); }, { passive: false });
  }
  add(spec, o) { const a = new Actor(this, spec, o); this.actors.push(a); return a; }
  clear() { this.run = this.aside = 0; this.cells = null; this.floor.position.x = this.water.position.x = 0; for (const a of this.actors) a.dispose(); this.actors = []; this.many?.c.dispose(); this.many = null; this.pair = null; this.old?.group.removeFromParent(); this.old = null; }
  look(at, dist, yaw = this.view.yaw, pitch = this.view.pitch) { const v = this.view; v.at.set(...at); v.dist = dist; v.yaw = yaw; v.pitch = pitch; }
  /** Two wrestlers from the first two actors */
  wrestle(a, b) { this.pair = { m: new PairMotion({}), a, b, i: 0 }; this.pair.m.pose('grip', { fade: 0 }); a.pairPlayed = b.pairPlayed = true; }
  /** n people of a dozen kinds (js/character/crowd.js) going round, near ones and far ones */
  crowd(specs, n) {
    const c = new CharacterCrowd(this.lib, specs, { max: Math.ceil(n / specs.length) + 1, far: 22, poseBuffer }); this.scene.add(...c.meshes);
    const list = Array.from({ length: n }, (_, i) => {
      const r = (k) => Math.abs(sin(i * 12.9 + k * 78.2) * 43758.5) % 1, who = i % specs.length, p = c.people[who], rig = new PersonRig({ seed: r(1), scale: p.scale, female: p.female }), o = { rig, who, x: (r(2) - 0.5) * 22, z: 5 - r(3) * 38, dir: r(4) < 0.5 ? 0 : Math.PI, v: 1.1 + r(5) * 0.5 };
      if (this.clips) rig.setClips(this.clips.idle(p.female)); rig.reset(o.x, o.z, o.dir, flat); return o;
    });
    this.many = { c, list, fresh: true };
  }
  /** The people of before, js/mission-people.js, in a row */
  async before(list) { const run = { group: new THREE.Group(), cleanups: [] }; this.scene.add(run.group); const cast = new Cast(run, list.length); this.old = { group: run.group, cast, fresh: true, list: list.map(({ x, z = 0, ...o }) => { const f = cast.add(o); f.shown = true; f.place(x, z, 0, flat); return { f, x, z }; }) }; }
  /** Everybody in a picture of their own: cells = [{ actor, at: the height looked at, dist }], `cols` to a row */
  grid() {
    const r = this.renderer, c = this.camera, w = this.canvas.clientWidth, h = this.canvas.clientHeight, cols = this.cols, rows = Math.ceil(this.cells.length / cols), cw = w / cols, ch = (h - this.top) / rows, v = this.view;
    r.setScissorTest(true); r.autoClear = false; r.setScissor(0, 0, w, h); r.setViewport(0, 0, w, h);
    c.aspect = cw / ch; this.cells.forEach(({ actor }, i) => actor.root.traverse((o) => o.layers.set(i + 1))); // (a layer each: all cast their shadows, each picture shows its own)
    this.cells.forEach(({ actor, at, dist, water, air }, i) => {
      this.water.visible = water !== undefined; this.water.position.set(actor.root.position.x, water || 0, 0); this.floor.visible = !air; this.floor.position.set(Math.round(actor.root.position.x), water ? water - 1.6 : 0, 0);
      c.layers.set(0); c.layers.enable(i + 1);
      const x = (i % cols) * cw, y = this.top + Math.floor(i / cols) * ch; r.setViewport(x, y, cw, ch); r.setScissor(x, y, cw, ch);
      const p = actor.root.position; c.position.set(p.x + sin(v.yaw) * dist, at + sin(v.pitch) * dist, p.z + cos(v.yaw) * dist); c.lookAt(p.x, at, p.z); c.updateProjectionMatrix(); r.clear(); r.render(this.scene, c);
    });
    r.setScissorTest(false); r.setViewport(0, 0, w, h); r.autoClear = true; c.aspect = w / h; c.layers.set(0);
  }
  // Advance the simulation separately so pausing still allows orbiting and zooming.
  advance(dt) {
    if (!dt && this.actors.every((a) => a.posed) && !this.many?.fresh && !this.old?.fresh) return;
    if (this.many) this.many.fresh = false;
    if (this.old) this.old.fresh = false;
    if (this.pair) { const P = this.pair, m = P.m; P.clock = (P.clock || 0) + dt; if (P.clock > 2.4 && m.clip.kind === 'pose') { m.move(['kurz', 'huefter', 'uebersprung', 'brienzer'][P.i++ % 4]); } if (m.done) { m.t2 = (m.t2 || 0) + dt; if (m.t2 > 1.3) { m.t2 = 0; P.clock = 0; m.at = { x: 0, y: 0, z: 0, yaw: 0 }; m.turn = 0; m.pose('grip', { fade: 0 }); } } m.update(dt); (m.strike ? m.strike(P.a.poser, P.b.poser) : m.poser.strike(P.a.poser, P.b.poser, m.at, m.turn)); }
    for (const a of this.actors) a.update(dt);
    // Read this frame's heading and pace after the movement has chosen them.
    const actor = this.actors[0], solo = this.actors.length === 1;
    const way = solo ? actor.course() : 0, pace = (solo ? actor.pace : undefined) ?? SPORTS[actor?.move]?.speed ?? 0;
    this.run += pace * cos(way) * dt;
    this.aside += pace * sin(way) * dt;
    this.floorMap.offset.set(this.aside % 1, -(this.run % 1));
    if (this.many) {
      const { c, list } = this.many; c.begin();
      for (const o of list) { o.z += cos(o.dir) * o.v * dt; if (o.z > 6 || o.z < -34) { o.z = o.z > 6 ? 6 : -34; o.dir = Math.PI - o.dir; } o.rig.update(dt, o.x, o.z, o.dir, flat); c.add(o.rig, o.who, Math.hypot(o.x - this.camera.position.x, o.z - this.camera.position.z)); }
      c.end();
    }
    if (this.old) { for (const o of this.old.list) o.f.step(dt, o.x, o.z, 0, flat); this.old.cast.flush(); }
  }
  frame(dt) {
    const v = this.view, S = SPORTS[this.actors[0]?.move];
    this.advance(dt);
    const w = S?.water; this.water.visible = w !== undefined; if (this.water.visible) this.water.position.y = w; this.floor.visible = !S?.air; this.floor.position.y = w ? w - 1.6 : 0;
    const c = this.camera; c.fov = v.fov; c.position.set(v.at.x + sin(v.yaw) * cos(v.pitch) * v.dist, v.at.y + sin(v.pitch) * v.dist, v.at.z + cos(v.yaw) * cos(v.pitch) * v.dist); c.lookAt(v.at); c.updateProjectionMatrix();
    // whoever is near looks at the viewer
    for (const a of this.actors) if (a.figure.face && a.gaze !== false) { const m = a.figure.full.m[B.head], h = a.figure.full.at(B.head, a.figure.body.eye, a.figure.scale); _v.copy(c.position); if (this.cells) _v.set(a.root.position.x + sin(v.yaw), 1.5, a.root.position.z + 1.2); a.inner.updateWorldMatrix(true, false); _v.applyMatrix4(_m.copy(a.inner.matrixWorld).invert()).sub(_w.set(...h)).applyQuaternion(_q.set(...m.q).invert()); const yaw = Math.atan2(_v.x, _v.z), pitch = -Math.atan2(_v.y, Math.hypot(_v.x, _v.z)); a.figure.face.lookAt(Math.abs(yaw) < 0.75 ? [yaw, pitch] : null); }
    if (this.cells) this.grid(); else this.renderer.render(this.scene, c); this.frames = (this.frames || 0) + 1;
  }
}
void keyed; void IDQ;
