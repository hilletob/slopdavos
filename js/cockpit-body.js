// js/cockpit-body.js
// Whoever drives, seen from their own eyes (js/cockpit.js, the camera preset 'pov'): the player's figure (js/character/)
// without its head, sitting in the seat, its hands on what the cockpit gives them to hold. One figure for all cabins, dressed
// anew when it sits down; it hangs in the cockpit's frame (x to the driver's left, y up, z ahead) and casts no shadow.
//
// What the hands hold is a function (state) → [left, right], each { p: the middle of the closed hand, along: which way what it
// holds runs, from the thumb's side to the little finger's, palm: where the palm looks, curl, thumb }: the wheel's rim
// (wheelHolds), or what a cockpit's builder says by itself (`holds`: the train's levers, the helicopter's stick, the groomer's).
import * as THREE from 'three/webgpu';
import { poseBuffer } from './pedestrians.js';
import { QUALITY } from './quality.js';
import { Poser } from './mission-people.js';
import { chosenFigure } from './player-figure.js';
import { CharacterFigure } from './character/figure.js';
import { GRIP, newFigures, people, playerSpec } from './character/in-game.js';
import { person } from './character/spec.js';
import { OUTFITS } from './character/wardrobe.js';
import { B } from './character/skeleton.js';

const HANDS_AT = 0.9; // (the hands on the rim, rad from its top to either side: ten to two)
const MOST = 1.05; // (as far as they go with it; then the rim runs through them)
/** How far the hands go with a wheel turned by `a` rad: with it at first, less and less further round */
export const handTurn = (a) => MOST * Math.tanh(a / MOST);
/** The hands on a steering wheel ({ at, rake, radius, ratio } of js/cockpit-specs.js; its frame as js/cockpit.js faceFrame) */
export function wheelHolds(w) {
  const F = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-w.rake, Math.PI, 0, 'YXZ')).setPosition(...w.at), v = new THREE.Vector3();
  const turn = (x, y, z) => v.set(x, y, z).transformDirection(F).toArray();
  return (st) => {
    const a = handTurn(st.steer * w.ratio);
    return [1, -1].map((side) => {
      const t = Math.PI / 2 + side * HANDS_AT + a, c = Math.cos(t), s = Math.sin(t); // (in the wheel's plane, from its right side up; +x of the car, the left hand's, is left)
      return { p: v.set(c * (w.radius + 0.004), s * (w.radius + 0.004), 0.004).applyMatrix4(F).toArray(), along: turn(-s * side, c * side, 0), palm: turn(-c * 0.6, -s * 0.6, -0.8), curl: 0.86, thumb: 0.62 };
    });
  };
}

/** The same for whoever rides an open machine with a steering wheel (its model's seat.wheel): `seat` for PersonRig.ride, both hands closed round the rim */
export function atWheel(rig, seat) {
  if (!seat.wheel || !newFigures()) return seat;
  rig.grip = GRIP;
  return { ...seat, grips: wheelHolds({ ratio: 0, ...seat.wheel })({ steer: 0 }).map((h) => ({ at: new THREE.Vector3(...h.p), dir: new THREE.Vector3(...h.along) })) };
}

const FACELESS = new Set([B.neck, B.head, B.eyeL, B.eyeR]);
/** The triangles without those of the head and the neck: what one does not see of oneself */
export function withoutHead(geometry) {
  const { boneAt, weight, position, normal } = geometry.attributes, from = geometry.index.array, to = [];
  const head = (v) => { let on = 0; for (let i = 0; i < 4; i++) if (FACELESS.has(boneAt.array[v * 4 + i])) on += weight.array[v * 4 + i]; return on > 150; };
  for (let i = 0; i < from.length; i += 3) if (!head(from[i]) && !head(from[i + 1]) && !head(from[i + 2])) to.push(from[i], from[i + 1], from[i + 2]);
  geometry.setIndex(new THREE.BufferAttribute(new from.constructor(to), 1));
  position.setUsage(THREE.StaticDrawUsage); normal.setUsage(THREE.StaticDrawUsage); // (no face that moves: as still as any body)
}

const Q0 = new THREE.Quaternion(), POLE = [[0.62, -0.75, -0.25], [-0.62, -0.75, -0.25]], _t = new THREE.Vector3(), _g = new THREE.Vector3(), _hold = [new THREE.Vector3(), new THREE.Vector3()];
/** `figure` (js/character/figure.js) sat down: { sit(eye, floor, holds), pose(state) }, its eyes at `eye`, its hands on what `holds` gives them */
export function seated(figure) {
  const poser = new Poser({ seed: 0.3, scale: figure.scale, female: figure.female }), s = figure.scale;
  let holds = null, floor = 0, lean = 0, twist = 0; // (rad: forward, and the shoulder of the arm that is too short ahead)
  const off = [new THREE.Vector3(), new THREE.Vector3()], base = new THREE.Vector3(), extra = { hand: [null, null], curl: [0.8, 0.8], thumb: [0.6, 0.6] };
  const pose = { hip: [0, 0, 0], hipR: [-0.2, 0, 0], spine: [0.1, 0, 0], head: [0.1, 0, 0], hands: [[0, 0, 0], [0, 0, 0]], elbows: POLE, feet: [[0, 0, 0], [0, 0, 0]], feetR: [[-0.45, 0.12, 0], [-0.45, -0.12, 0]], knees: [[0.3, 1, 0.2], [-0.3, 1, 0.2]] };
  // (the hands where they have to be, less what they were off by the last time)
  function strike(st, rounds) {
    const hands = holds(st), h = base.y - floor, short = [0, 0];
    pose.hip = [base.x / s, base.y / s, base.z / s];
    for (let i = 0; i < 2; i++) pose.feet[i] = [(base.x + (i ? -0.13 : 0.13)) / s, (floor + 0.09) / s, (base.z + Math.sqrt(Math.max(0.1, 0.55 - (h - 0.1) ** 2))) / s];
    for (let n = 0; n < rounds; n++) {
      pose.spine[0] = 0.1 + lean; pose.spine[1] = twist;
      poser.strike(pose, 0, 0, 0, Q0, { hold: hands.map((q, i) => _hold[i].set(...q.p).add(off[i])) });
      hands.forEach((q, i) => { extra.hand[i] = { along: q.along, palm: q.palm, bend: 0.95 }; extra.curl[i] = q.curl ?? 0.8; extra.thumb[i] = q.thumb ?? 0.6; });
      figure.pose(poser.rig, extra, -1);
      hands.forEach((q, i) => { _t.set(...q.p).sub(_g.set(...figure.full.grip(i, s).p)); short[i] = _t.length(); off[i].add(_t.multiplyScalar(0.8)).clampLength(0, 0.14); });
      lean = Math.min(0.2, Math.max(0, lean * 0.985 + Math.min(...short) * 0.5));
      twist = Math.max(-0.4, Math.min(0.4, twist * 0.985 + (short[1] - short[0]) * 0.5));
    }
  }
  return {
    sit(eye, ground, hold) {
      holds = hold; floor = ground;
      off[0].set(0, 0, 0); off[1].set(0, 0, 0); lean = twist = 0;
      base.set(eye[0], eye[1] - 0.72 * s, eye[2]);
      const still = { steer: 0, entity: {}, cm: {} };
      for (let i = 0; i < 3; i++) { strike(still, 1); const at = figure.eyes(); base.x += eye[0] - at[0]; base.y += eye[1] - at[1]; base.z += eye[2] - at[2]; }
      strike(still, 6);
    },
    pose(st) { strike(st, 1); }
  };
}

/** The body behind a wheel: { mesh, sit(spec, holds), pose(state) }; null while the figures are not there */
export function createCockpitBody({ onMaterial }) {
  const lib = people();
  if (!newFigures() || !lib) return null;
  const bare = (p) => person({ ...p, outfit: { ...p.outfit, hat: 'none' } });
  let figure = null, seat = null;
  return {
    get mesh() { return figure?.mesh ?? null; },
    /** Into the seat of `spec` (js/cockpit-specs.js: seat, the eye; floor; wear: an outfit of js/character/wardrobe.js they are at work in) */
    sit(spec, holds) {
      const p = playerSpec(chosenFigure()), who = bare(spec.wear ? { ...p, outfit: OUTFITS[spec.wear] } : p), [x, y, z] = spec.seat;
      if (!figure) {
        figure = new CharacterFigure(lib, who, { level: 0, lean: !!QUALITY.mobile, poseBuffer, onBody: (body) => withoutHead(body.geometry), onMaterial });
        figure.mesh.name = 'Driver'; figure.mesh.castShadow = false; figure.mesh.receiveShadow = true;
      } else figure.dress(who);
      seat = seated(figure);
      seat.sit([x, y, z - 0.03], spec.floor ?? y - 1.1, holds); // (the camera a little ahead of the eyes: the collar stays out of the picture)
    },
    pose(st) { seat.pose(st); }
  };
}
