import { HINGE, KIND, Kit, PART, STEEL, paint } from './lift-parts.js';
import { QUALITY } from './quality.js';
import { POSES, bakeFigure } from './mission-people.js';
import { bodies, coarse, intoKit, twice } from './character/baked.js';

// js/lift-chairs.js
// The chairs of Davos's chair lifts and the T-bars, after photographs of each lift (bergbahnen.org and the like, winter
// 2016 to 2026). Origin on the rope, y up, +z the way the chair travels (the riders look that way), -x the outside of the
// loop, where the hanger passes the pylons' rollers.
//  - the six-seaters with bubble, Clavadeler Bubble and Parsenn Rapid: tube frame round a wide dark bench with a silver
//    shell behind, a smoked hood that turns up over the frame in the stations; the Bräma Jet's four red seats under a
//    clear hood, the Totalp's under a yellow one;
//  - the open four-seaters: Jatz Quattro and Usser Isch (red cushions, grey tubes); the Meierhoftälli's four black seats have had an
//    orange hood since November 2025;
//  - the two-seaters: Carjöl (black, dark tubes) and the Schatzalp's (white tubes, a slatted bench).
// chairKit(style, near) builds one; the far shape has at most 60 triangles. SEAT is where a rider's hips are.

const FINE = !QUALITY.mobile;
const tube = (c) => paint(c, 0.38, 0.5);
export const CHAIR_STYLES = {
  bubble6: { seats: 6, tube: tube(0x5d6468), seat: paint(0x1b1c1f, 0.7), piping: paint(0x8e1b22, 0.6), shell: paint(0xb9bec2, 0.35, 0.5), glass: paint(0x9a9084, 0.14, 0.1, KIND.PLAIN, 0.62) },
  rapid6: { seats: 6, tube: tube(0xb4babe), seat: paint(0x1b1c1f, 0.7), piping: paint(0x303236, 0.6), shell: paint(0xc4c9cc, 0.35, 0.5), glass: paint(0x6a7178, 0.14, 0.1, KIND.PLAIN, 0.62) },
  braema4: { seats: 4, tube: tube(0x9aa0a4), seat: paint(0x9c1624, 0.6), shell: paint(0xa8adb1, 0.4, 0.4), glass: paint(0xa9b2b6, 0.1, 0.1, KIND.PLAIN, 0.34) },
  totalp4: { seats: 4, tube: tube(0x6f777b), seat: paint(0x202225, 0.7), shell: paint(0x25282b, 0.6), glass: paint(0xd6e021, 0.2, 0.05, KIND.PLAIN, 0.72) },
  red4: { seats: 4, tube: tube(0x7d8589), seat: paint(0x9a1523, 0.58), shell: paint(0xb2b6b9, 0.42, 0.35) },
  meier4: { seats: 4, tube: tube(0xb7bdc1), seat: paint(0x1c1e20, 0.7), shell: paint(0x2a2d30, 0.6), glass: paint(0xe2500f, 0.16, 0.05, KIND.PLAIN, 0.8) },
  black4: { seats: 4, tube: tube(0xb7bdc1), seat: paint(0x1c1e20, 0.7), shell: paint(0x2a2d30, 0.6) },
  carjoel2: { seats: 2, tube: tube(0x4d5357), seat: paint(0x1b1c1f, 0.7), shell: paint(0x2a2d30, 0.6) },
  schatz2: { seats: 2, tube: tube(0xdfe3e5), seat: paint(0x26292c, 0.65), shell: paint(0x26292c, 0.65), slats: true }
};
const BY_LIFT = { 'Clavadeler Bubble': 'bubble6', 'Parsenn Rapid': 'rapid6', 'Bräma Jet': 'braema4', Totalp: 'totalp4', 'Jatz Quattro': 'red4', 'Usser Isch-Express': 'red4', 'Meierhofertäli': 'meier4', 'Schatzalp-Strelaberg': 'schatz2' };
export const chairStyle = (r) => BY_LIFT[r.name] || (/Carjöl/.test(r.name) ? 'carjoel2' : (r.occupancy || 2) >= 6 ? 'rapid6' : (r.occupancy || 2) >= 4 ? 'black4' : 'carjoel2');

const PITCH = 0.5; // m a seat
/** The frame's width over its tubes */
export const chairWidth = (seats) => seats * PITCH + (seats > 2 ? 0.36 : 0.26);
export const SEAT = { y: -3.2, z: 0.08 }; // the cushion's top under the rope
export const CHAIR_DROP = 3.75; // rope to snow where one gets on

export function chairKit(id, near = true) {
  const s = CHAIR_STYLES[id], k = new Kit(), W = chairWidth(s.seats), X = W / 2 - 0.05, two = s.seats <= 2;
  const top = -1.86, seat = SEAT.y, sides = FINE ? 5 : 4, soft = FINE ? 2 : 1;
  if (!near) {
    // ≤ 60 triangles: the hanger, the frame's hoop, the bench and its back, the hood
    k.bar([-0.2, 0, 0], [-0.22, -1.4, 0], 0.13, 0.13, s.tube);
    k.bar([-0.22, -1.35, 0], [0, top, 0], 0.13, 0.13, s.tube);
    k.bar([-X, top, 0], [X, top, 0], 0.12, 0.1, s.tube);
    for (const e of [-1, 1]) k.bar([e * X, top, 0], [e * X, seat, -0.1], 0.09, 0.09, s.tube);
    k.box(W - 0.1, 0.14, 0.5, 0, seat - 0.05, 0.12, s.seat);
    if (s.glass) {
      const g = { ...s.glass, rgb: s.glass.rgb.map((c) => c * 0.62) };
      k.face([[-X, -2.75, 0.86], [X, -2.75, 0.86], [X, top - 0.1, 0.25], [-X, top - 0.1, 0.25]], g);
      k.face([[X, seat + 0.05, -0.2], [-X, seat + 0.05, -0.2], [-X, top, -0.12], [X, top, -0.12]], g);
    } else k.box(W - 0.1, 0.48, 0.07, 0, seat + 0.3, -0.18, s.seat, { rx: -0.18, skip: 'bt' });
    return k;
  }
  // The grip on the rope: its jaw, the spring packs, the guide rollers
  k.as(PART.GRIP, () => {
    k.box(0.13, 0.17, 0.52, -0.09, 0.03, 0, STEEL.dark);
    k.box(0.1, 0.22, 0.2, 0, 0.02, 0, STEEL.galv);
    for (const z of [-0.19, 0.19]) {
      k.tube([[-0.18, 0.12, z], [-0.02, 0.12, z]], 0.055, STEEL.galv, { sides, caps: FINE });
      if (!two) k.wheel([-0.3, 0.06, z], 0.03, 0.075, STEEL.black, { seg: FINE ? 9 : 6 });
    }
  });
  // The hanger: down on the outside past the rollers, then in to the frame's middle
  k.tube([[-0.14, 0.05, 0], [-0.24, -0.12, 0], [-0.25, -0.7, 0], [-0.25, -1.2, 0], [-0.17, -1.56, 0], [0, top + 0.03, 0]], two ? 0.036 : 0.052, s.tube, { sides: sides + 1, smooth: soft });
  // The frame: the cross beam with its number, the tubes round to the bench
  k.box(W * 0.5, 0.09, 0.15, 0, top, 0, two ? s.tube : STEEL.dark);
  if (!two) k.box(0.3, 0.13, 0.17, 0, top + 0.03, 0, s.tube);
  for (const e of [-1, 1]) {
    k.tube([[e * W * 0.24, top, 0], [e * (X - 0.24), top - 0.02, 0], [e * X, top - 0.24, -0.01], [e * (X + 0.03), -2.6, -0.05], [e * (X - 0.02), seat - 0.02, -0.1], [e * (X - 0.12), seat - 0.09, 0.02]], two ? 0.027 : 0.037, s.tube, { sides, smooth: soft });
    // the armrest: a black loop from the frame to the bench's front edge
    k.tube([[e * (X + 0.01), seat + 0.44, -0.06], [e * (X + 0.02), seat + 0.36, 0.26], [e * (X - 0.02), seat + 0.02, 0.4], [e * (X - 0.08), seat - 0.06, 0.26]], 0.024, STEEL.black, { sides: FINE ? 5 : 4, smooth: FINE ? 1 : 0 });
  }
  // The bench: a cushion and a back a seat, the shell behind, the rail under it
  const n = s.seats, w = PITCH - 0.02;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * PITCH;
    if (s.slats) {
      for (let j = 0; j < 4; j++) k.box(w, 0.03, 0.085, x, seat - 0.02, -0.02 + j * 0.115, s.seat, { rx: -0.05 });
      for (let j = 0; j < 3; j++) k.box(w, 0.1, 0.03, x, seat + 0.16 + j * 0.13, -0.17 - j * 0.03, s.seat, { rx: -0.2 });
      continue;
    }
    k.box(w, 0.09, 0.4, x, seat - 0.045, 0.1, s.seat, { rx: -0.06, skip: 'bk' });
    k.tube([[x - w / 2, seat - 0.045, 0.31], [x + w / 2, seat - 0.045, 0.31]], 0.05, s.seat, { sides: 5 }); // the rolled front edge
    k.box(w, 0.5, 0.07, x, seat + 0.27, -0.14, s.seat, { rx: -0.16, skip: 'bk' });
    if (s.piping && FINE && i) k.box(0.022, 0.5, 0.078, x - PITCH / 2, seat + 0.27, -0.14, s.piping, { rx: -0.16, skip: 'bk' });
  }
  if (!s.slats) {
    k.box(n * PITCH, 0.52, 0.03, 0, seat + 0.26, -0.195, s.shell, { rx: -0.16, skip: 'f' });
    k.box(n * PITCH, 0.03, 0.44, 0, seat - 0.105, 0.08, s.shell, { rx: -0.06, skip: 't' });
  }
  k.tube([[-X, seat - 0.13, -0.08], [X, seat - 0.13, -0.08]], 0.03, s.tube, { sides: 5 });
  // The safety bar with its footrests: swung up in the stations
  k.part = PART.BAR;
  const bx = X - 0.13, by = seat + 0.3, bz = 0.42;
  k.tube([[-bx, HINGE.y, HINGE.z], [-bx, by + 0.3, bz - 0.08], [-bx + 0.08, by, bz], [bx - 0.08, by, bz], [bx, by + 0.3, bz - 0.08], [bx, HINGE.y, HINGE.z]], 0.019, s.tube, { sides: 4, smooth: FINE ? 1 : 0 });
  for (let i = 0; i < n / 2; i++) {
    const x = (i - (n / 2 - 1) / 2) * PITCH * 2;
    k.bar([x, by, bz], [x, by - 0.72, bz + 0.16], 0.03, 0.03, s.tube);
    k.box(0.62, 0.03, 0.06, x, by - 0.73, bz + 0.17, STEEL.dark);
  }
  // The hood: a shell bent round the riders' heads and knees, two cheeks, its rim
  if (s.glass) {
    k.part = PART.BUBBLE;
    const P = FINE ? [[-0.16, -1.98], [0.1, -1.94], [0.42, -2.03], [0.68, -2.25], [0.84, -2.55], [0.88, -2.85], [0.8, -3.06]] : [[-0.16, -1.98], [0.3, -1.98], [0.72, -2.3], [0.88, -2.75], [0.8, -3.06]];
    const hx = X - 0.075, nr = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    k.bar([-hx, P.at(-1)[1], P.at(-1)[0]], [hx, P.at(-1)[1], P.at(-1)[0]], 0.03, 0.045, STEEL.dark);
    for (const e of [-1, 1]) for (let i = 0; i < P.length - 1; i++) k.bar([e * hx, P[i][1], P[i][0]], [e * hx, P[i + 1][1], P[i + 1][0]], 0.03, 0.04, STEEL.dark);
    const base = k.count;
    P.forEach(([z, y], i) => { for (const e of [-1, 1]) k.vertex(e * hx, y, z, 0, nr[i][1], nr[i][0], s.glass, 0, 0); });
    for (let i = 0; i < P.length - 1; i++) { const b = base + i * 2; k.index.push(b, b + 2, b + 3, b, b + 3, b + 1); }
    for (const e of [-1, 1]) { const c = P.map(([z, y]) => [e * hx, y, z]); k.face(e > 0 ? [...c].reverse() : c, s.glass); }
  }
  return k;
}

// --- The T-bars -----------------------------------------------------------------------------------------------------------------
// The bent hanger on the rope, the spring box with the reel, the cord with its red sleeve, the black T: 3 m under the rope,
// wound up, as it runs empty. In use the hanger is drawn without its bar (`out`), and the bar (tbarBarKit: the T at the origin,
// its red stem up +y) and the cord (tbarCordKit: a metre of it, up +y) for themselves, from the box to the riders behind it
export const TBAR_BOX = 1.5, TBAR_REST = 2.5, TBAR_STEM = 0.95; // m from the rope to where the cord leaves the box, to the T wound up; the stem's length
export function tbarBarKit(near = true) {
  const k = new Kit(), red = paint(0xc23a30, 0.6), T = paint(0x1b1d1f, 0.7);
  k.tube([[0, 0.03, 0], [0, TBAR_STEM, 0]], 0.024, red, { sides: near ? 5 : 3 });
  k.tube([[-0.55, 0.01, 0], [-0.3, 0, 0], [0, 0.03, 0], [0.3, 0, 0], [0.55, 0.01, 0]], 0.036, T, { sides: near ? 6 : 4, smooth: near ? 1 : 0, caps: true });
  return k;
}
export function tbarCordKit() { return new Kit().tube([[0, 0, 0], [0, 1, 0]], 0.012, STEEL.white, { sides: 4 }); }
export function tbarKit(near = true, out = false) {
  const k = new Kit(), galv = paint(0xd5d9dc, 0.4, 0.4), red = paint(0xc23a30, 0.6), T = paint(0x1b1d1f, 0.7);
  if (!near) {
    k.bar([-0.05, 0, 0], [-0.14, -0.9, 0], 0.06, 0.06, galv);
    k.box(0.22, 0.3, 0.28, 0, -1.25, 0, galv, { skip: 'b' });
    k.bar([0, -1.4, 0], [0, 0.05 - TBAR_REST, 0], 0.035, 0.035, red);
    k.box(1.05, 0.08, 0.08, 0, -TBAR_REST, 0, T);
    return k;
  }
  k.box(0.12, 0.12, 0.24, -0.02, 0.02, 0, STEEL.dark);
  k.tube([[-0.04, 0, 0], [-0.24, -0.16, 0], [-0.28, -0.5, 0], [-0.12, -0.85, 0], [0, -1.1, 0]], 0.028, galv, { sides: 5, smooth: 2 });
  k.wheel([0, -1.24, 0], 0.07, 0.17, galv, { seg: 12 });
  k.box(0.16, 0.2, 0.16, 0, -1.4, 0, STEEL.white);
  if (out) return k;
  k.tube([[0, -1.46, 0], [0, 0.8 - TBAR_REST, 0]], 0.012, STEEL.white, { sides: 4 });
  k.tube([[0, 0.85 - TBAR_REST, 0], [0, 0.05 - TBAR_REST, 0]], 0.024, red, { sides: 5 });
  k.tube([[-0.55, 0.01, 0], [-0.3, 0, 0], [0, 0.03, 0], [0.3, 0, 0], [0.55, 0.01, 0]].map(([x, y, z]) => [x, y - TBAR_REST, z]), 0.036, T, { sides: 6, smooth: 1, caps: true });
  return k;
}

// --- The riders ------------------------------------------------------------------------------------------------------------------
/** The new people's skier for a kit: their clothes by the instance's number (js/lift-parts.js KIND.CLOTH: the red says whose) */
export function skierInto(k, pose, at, how = {}) {
  const cloth = paint(0xff0000, 0.8, 0, KIND.CLOTH), of = (r, more) => ({ ...cloth, rgb: [r, 0, 0], ...more }), f = bakeFigure('rider', pose, { kinds: ['skis'], low: true, far: !FINE, ...how }), body = coarse(f, FINE ? 0.05 : 0.08, (y) => (y < 0.13 ? 0.1 : y > 1 ? 0.7 : 1)); // (the skis whole)
  body.role = body.role.map((r, i) => (r === 2 && body.position[i * 3 + 1] < 0.4 ? 7 : r)); // (the skis: brighter than the helmet)
  return intoKit(k, body, [cloth, of(0.45), of(0.12, { r: 0.35 }), paint(0xc98f6d, 0.7), paint(0x24262a, 0.5), STEEL.galv, paint(0xb4541a, 0.15, 0.3), of(0.8, { r: 0.35 })], at);
}
const SEATED = { ...POSES.ski, hip: [0, 0.55, 0], hipR: [-0.06, 0, 0], spine: [0.05, 0, 0], head: [0.04, 0, 0], hands: [[0.14, 0.7, 0.32], [-0.14, 0.7, 0.32]], elbows: [[0.7, -0.6, -0.4], [-0.7, -0.6, -0.4]], feet: [[0.1, 0.17, 0.47], [-0.1, 0.17, 0.47]], feetR: [[0.05, 0, 0], [0.05, 0, 0]], knees: [[0.05, 0.6, 1], [-0.05, 0.6, 1]] };
/** Someone on skis sitting on a chair: the origin where the hips are on the cushion; clothes by the instance's number */
export function riderKit() {
  if (bodies()) return skierInto(new Kit(), SEATED, [0, -0.46, 0]);
  const k = twice(new Kit(), riderKit), jacket = paint(0xff0000, 0.8, 0, KIND.CLOTH), trousers = { ...jacket, rgb: [0.45, 0, 0] }, helmet = { ...jacket, r: 0.35, rgb: [0.12, 0, 0] }, skin = paint(0xc98f6d, 0.7), boot = paint(0x24262a, 0.5), sides = FINE ? 6 : 4;
  k.tube([[0, 0.04, -0.02], [0, 0.3, -0.04], [0, 0.5, -0.02], [0, 0.58, 0]], [0.17, 0.15], jacket, { sides, caps: true });
  k.tube([[0, 0.56, 0.01], [0, 0.66, 0.03]], 0.06, skin, { sides: 5 });
  k.box(0.15, 0.13, 0.1, 0, 0.7, 0.07, skin); k.box(0.17, 0.05, 0.03, 0, 0.735, 0.13, STEEL.black);
  k.tube([[0, 0.67, -0.02], [0, 0.78, -0.01]], [0.112, 0.122], helmet, { sides: sides + 1 }); k.tube([[0, 0.78, -0.01], [0, 0.88, 0.01]], [0.122, 0.055], helmet, { sides: sides + 1, caps: true });
  for (const e of [-1, 1]) {
    k.tube([[e * 0.09, 0.08, 0], [e * 0.1, 0.09, 0.42]], [0.085, 0.07], trousers, { sides: 5, caps: FINE });
    k.tube([[e * 0.1, 0.11, 0.41], [e * 0.1, -0.24, 0.47]], [0.07, 0.065], trousers, { sides: 5 });
    k.box(0.11, 0.24, 0.24, e * 0.1, -0.3, 0.5, boot, { skip: 't' });
    k.box(0.085, 0.025, 1.6, e * 0.1, -0.435, 0.56, { ...helmet, rgb: [0.8, 0, 0] }, { rx: 0.05 });
    k.tube([[e * 0.18, 0.5, 0], [e * 0.24, 0.26, 0.1], [e * 0.14, 0.2, 0.32]], [0.065, 0.05], jacket, { sides: 4 });
  }
  return k;
}
