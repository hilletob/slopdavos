import * as THREE from 'three/webgpu';
import { PAINT } from './event-kit.js';

// js/event-tour-vehicles.js
// What the teams of the Tour de Suisse come with (js/event-tour.js sets it up behind the finish), after the car parks of the
// real race: the coach with its awning, the workshop lorry with the bikes on their stands, the team car with bikes and wheels
// on its roof, the minibus; and the estate cars of the caravan and the race's direction. A side of each is one painted picture
// (body, glass, doors, lettering, the wheel arches), cut to the vehicle's outline, so that a team's design runs over all of it;
// what stands out is built: wheels, lamps, mirrors, flaps, racks. Frame: the front to +x, the right-hand side +z.

const H = 'Helvetica, Arial, sans-serif', GLASS = '#11171d', DARK = 0x15191e, LAMP = 0xf5f2dc, TAIL = 0xa3131a;
const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

/** The teams: names, colours (body, band, accent, ink); js/missions-data-tourdesuisse.js has their riders */
export const TEAMS = [
  { key: 'gipfeli', name: 'GIPFELI-EXPRESS', sub: 'Das Team mit Butter in den Beinen', hex: 0xe98a2d, band: 0x7a3f14, accent: 0xf7d9a0, ink: '#3b1d08', plate: 'BE · 71 204' },
  { key: 'gelato', name: 'GELATO VOLANTE', sub: 'Squadra Ciclistica', hex: 0xf1f2f0, band: 0x1f8f6a, accent: 0xe05a72, ink: '#c3202b', plate: 'GV 318 TS' },
  { key: 'polder', name: 'POLDER PANNENKOEK', sub: 'Wielerploeg · altijd tegenwind', hex: 0x1b5fa8, band: 0xf27a1a, accent: 0x8fc4ee, ink: '#ffffff', plate: '48-PPK-7' },
  { key: 'churros', name: 'CHURROS CUMBRE', sub: 'Equipo Ciclista', hex: 0xc3202b, band: 0x1a1c20, accent: 0xf2c437, ink: '#ffffff', plate: '7203 CCB' }
];

// --- Painting a side ---------------------------------------------------------------------------------------------------------------
/** The side of a vehicle as a picture, cut to `pts` ([x, y] of its outline); paint(P) draws in metres, the same for both sides (lettering stays readable) */
function sideArt(f, pts, z, side, key, ppm, paint, glow = 0.1) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), W = x1 - x0, T = y1 - y0;
  const cell = f.set.art({ key: `${key}|${side}`, ppm, draw(g, w, h) {
    const k = w / W, X = (x) => (side > 0 ? x - x0 : x1 - x) * k, Y = (y) => (y1 - y) * h / T;
    const P = {
      g, X, Y, k, side, x0, x1, y0, y1,
      poly(list, c) { g.fillStyle = c; g.beginPath(); list.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Y(y))); g.closePath(); g.fill(); return P; },
      rect: (a, b, c, d, hex) => P.poly([[a, b], [c, b], [c, d], [a, d]], hex),
      line(list, c, width = 0.02) { g.strokeStyle = c; g.lineWidth = Math.max(1, width * k); g.beginPath(); list.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Y(y))); g.stroke(); return P; },
      /** A band that swings up from (a) to (b), `t0` and `t1` m high at its ends */
      swoosh(a, b, t0, t1, c) { const m = (a[0] + b[0]) / 2; g.fillStyle = c; g.beginPath(); g.moveTo(X(a[0]), Y(a[1])); g.bezierCurveTo(X(m), Y(a[1]), X(m), Y(b[1]), X(b[0]), Y(b[1])); g.lineTo(X(b[0]), Y(b[1] + t1)); g.bezierCurveTo(X(m), Y(b[1] + t1), X(m), Y(a[1] + t0), X(a[0]), Y(a[1] + t0)); g.closePath(); g.fill(); return P; },
      text(s, x, y, size, c, { font = 'italic 900', max = 99, edge = null } = {}) { g.font = `${font} ${size * k}px ${H}`; if (edge) { g.strokeStyle = edge; g.lineWidth = size * k * 0.2; g.lineJoin = 'round'; g.strokeText(s, X(x), Y(y), max * k); } g.fillStyle = c; g.fillText(s, X(x), Y(y), max * k); return P; },
      wheel(x, r) { g.fillStyle = '#0d0f11'; g.beginPath(); g.arc(X(x), Y(r), (r + 0.09) * k, 0, 7); g.fill(); return P.rect(x - r - 0.09, y0, x + r + 0.09, Math.min(r, y1), '#0d0f11'); },
      /** Glass with the light falling over it */
      glass(list) { P.poly(list, GLASS); g.save(); g.beginPath(); list.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Y(y))); g.clip(); for (let x = x0 - 1; x < x1; x += 2.7) P.poly([[x, y0], [x + 0.5, y0], [x + 1.7, y1], [x + 1.2, y1]], 'rgba(160,190,215,0.13)').poly([[x + 0.7, y0], [x + 0.85, y0], [x + 2.05, y1], [x + 1.9, y1]], 'rgba(160,190,215,0.1)'); g.restore(); return P; }
    };
    paint(P);
  } }, W, T);
  const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(side > 0 ? x : -x, y)))), p = geo.attributes.position, uv = geo.attributes.uv, m0 = side > 0 ? x0 : -x1;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - m0) / W, (p.getY(i) - y0) / T);
  geo.userData.cell = cell;
  f.put(geo, 0xffffff, 0, 0, side * z, { yaw: side > 0 ? 0 : Math.PI, bucket: 'sign', glow });
}
/** A body cut from its outline, w wide over all, its long edges rounded by r; the sides stay flat within `pts` */
function hull(f, pts, w, r, hex, o) {
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  f.put(new THREE.ExtrudeGeometry(shape, { depth: w - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.55, bevelSegments: 3, curveSegments: 4 }).translate(0, 0, -(w - 2 * r) / 2), hex, 0, 0, 0, o);
}
/** Wheels with their rims, standing a little out of the painted arches */
function wheels(f, xs, r, w, { rim = 0xb9bec3, wide = 0.28, bolts = false } = {}) {
  for (const x of xs) for (const s of [-1, 1]) {
    const z = s * (w / 2 - wide / 2 + 0.035), out = s * (w / 2 + 0.036), disc = (a, b, d, hex, at) => f.put(new THREE.CylinderGeometry(a, b, d, 20).rotateX(Math.PI / 2), hex, x, r, at);
    disc(r, r, wide, 0x17181a, z); disc(r * 0.64, r * 0.64, 0.02, rim, out); disc(r * 0.5, r * 0.5, 0.024, 0x4a4f54, out); disc(r * 0.24, r * 0.2, 0.06, rim, out);
    for (let i = 0; i < (bolts ? 8 : 5); i++) { const a = i * Math.PI * 2 / (bolts ? 8 : 5); if (bolts) f.put(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 6).rotateX(Math.PI / 2), rim, x + Math.cos(a) * r * 0.35, r + Math.sin(a) * r * 0.35, out); else f.put(new THREE.BoxGeometry(r * 0.42, r * 0.13, 0.03), rim, x + Math.cos(a) * r * 0.38, r + Math.sin(a) * r * 0.38, out, { roll: a }); }
  }
}
const plate = (f, x, y, yaw, text) => f.sign(0.52, 0.115, x, y, 0, { text, bg: '#f4f5f3', fg: '#15171a', border: '#15171a' }, { yaw, glow: 0.15 });
const lift = (pts, dx, dy) => pts.map(([x, y]) => [x + dx, y + dy]);

// --- Bikes and wheels ----------------------------------------------------------------------------------------------------------------
/** A racing bike, its wheels along z (flat wheels and tubes; seen from a few metres); `wheel: false`: the front wheel is out, as on a roof */
export function bike(f, hex, { wheel = true } = {}) {
  for (const z of wheel ? [-0.5, 0.5] : [-0.5]) { f.put(new THREE.TorusGeometry(0.33, 0.016, 5, 20).rotateY(Math.PI / 2), 0x17181a, 0, 0.34, z); f.put(new THREE.TorusGeometry(0.3, 0.018, 4, 20).rotateY(Math.PI / 2), 0x33373c, 0, 0.34, z); }
  const p = { head: [0, 0.86, 0.36], low: [0, 0.74, 0.39], bb: [0, 0.28, -0.05], seat: [0, 0.82, -0.2], top: [0, 0.96, -0.24], rear: [0, 0.34, -0.5], front: [0, 0.34, 0.5] };
  for (const [a, b, r] of [['head', 'seat', 0.016], ['low', 'bb', 0.021], ['bb', 'top', 0.015], ['bb', 'rear', 0.01], ['seat', 'rear', 0.008], ['head', 'front', 0.014]]) f.rod(p[a], p[b], r, hex, { seg: 6 });
  f.box(0.13, 0.04, 0.26, 0, 0.96, -0.26, 0x15171a); f.rod([-0.2, 0.92, 0.42], [0.2, 0.92, 0.42], 0.013, 0x15171a); for (const s of [-1, 1]) f.rod([s * 0.2, 0.92, 0.42], [s * 0.2, 0.8, 0.46], 0.013, 0x15171a);
  f.put(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 14).rotateZ(Math.PI / 2), 0x2a2d31, 0.05, 0.28, -0.05);
}
/** A loose wheel, its axle along the frame's `axis` ('x' | 'z') */
function spare(f, x, y, z, axis = 'x', rim = 0x2a2d31) {
  const turn = (g) => (axis === 'x' ? g.rotateY(Math.PI / 2) : g);
  f.put(turn(new THREE.TorusGeometry(0.33, 0.016, 5, 20)), 0x17181a, x, y, z); f.put(turn(new THREE.TorusGeometry(0.295, 0.022, 4, 20)), rim, x, y, z);
  for (let i = 0; i < 3; i++) { const g = new THREE.BoxGeometry(0.58, 0.006, 0.006).rotateZ(i * Math.PI / 3); f.put(turn(g), 0xb9bec3, x, y, z); }
}

// --- The coach --------------------------------------------------------------------------------------------------------------------------
const COACH = { l: 13, w: 2.55, axles: [3.8, -2.6, -3.9] };
/** A team's three-axle coach, 13 m; its awning on the side +z, under it the bikes on their rollers, table and chairs. `on`: with its people */
export function teamBus(f, T, on = true) {
  const { l, w } = COACH, a = l / 2, z = w / 2, body = css(T.hex), band = css(T.band), accent = css(T.accent);
  const pts = [[-a, 0.5], [-a + 0.06, 0.34], [a - 0.24, 0.34], [a - 0.06, 0.62], [a - 0.03, 1.15], [a - 0.36, 2.9], [a - 0.62, 3.36], [a - 1.1, 3.55], [-a + 0.35, 3.62], [-a + 0.08, 3.45], [-a, 3.1]];
  hull(f, pts, w, 0.16, T.hex);
  for (const s of [-1, 1]) sideArt(f, pts, z + 0.012, s, `coach-${T.key}`, 46, (P) => {
    P.rect(-a, 0, a, 4, body).swoosh([a, 0.3], [-a, 1.7], 0.5, 1.95, band).swoosh([a, 0.92], [-a, 1.45], 0.1, 0.2, accent).rect(-a, 0.34, a, 0.44, '#1b1e22');
    // the glass: one dark band, falling to the windscreen; the driver's window lower
    P.glass([[-a + 0.75, 1.92], [a - 2.05, 1.92], [a - 1.75, 1.5], [a - 0.36, 1.5], [a - 0.62, 2.9], [a - 0.95, 3.06], [-a + 0.75, 3.06]]);
    for (let x = -a + 2.4; x < a - 2.2; x += 1.72) P.line([[x, 1.94], [x, 3.04]], '#2d343b', 0.035);
    P.line([[a - 1.95, 1.52], [a - 1.95, 3.04]], '#2d343b', 0.07);
    // the luggage flaps, the engine's louvres, the tank
    P.line([[-2, 0.5], [3, 0.5], [3, 1.2], [-2, 1.2], [-2, 0.5]], 'rgba(0,0,0,0.35)'); for (const x of [-0.35, 1.3]) P.line([[x, 0.5], [x, 1.2]], 'rgba(0,0,0,0.35)');
    for (let i = 0; i < 6; i++) P.line([[-a + 0.3, 0.72 + i * 0.09], [-a + 1.25, 0.72 + i * 0.09]], 'rgba(0,0,0,0.5)', 0.035);
    // the right-hand side has the doors: in front, and one in the middle
    if (s > 0) for (const [x0, x1, y1] of [[a - 1.62, a - 0.72, 2.95], [-1.5, -0.6, 2.75]]) P.rect(x0, 0.42, x1, y1, '#2a3036').rect(x0 + 0.07, 0.62, x1 - 0.07, y1 - 0.1, GLASS).line([[(x0 + x1) / 2, 0.62], [(x0 + x1) / 2, y1 - 0.1]], '#2d343b', 0.03).line([[x1 - 0.17, 1.1], [x1 - 0.17, 1.7]], '#c9ced2', 0.03);
    for (const x of COACH.axles) P.wheel(x, 0.5);
    // the name on the glass's lower edge and the body under it
    P.text(T.name, 0.55, 1.62, 0.52, T.ink, { max: 6.6, edge: body }).text(T.sub, 0.55, 1.28, 0.17, T.ink, { font: '700', max: 5, edge: body });
    P.text(T.name, -a + 3.3, 2.5, 0.42, 'rgba(255,255,255,0.88)', { max: 4.2 });
  });
  // the front: the windscreen in one piece, the wipers, the name above it, lamps, bumper, the mirrors like feelers
  const lean = 0.187;
  f.put(new THREE.BoxGeometry(0.05, 1.72, 2.26), DARK, a - 0.1, 2.02, 0, { roll: lean }); f.put(new THREE.BoxGeometry(0.02, 1.4, 0.5), 0x34414c, a - 0.075, 2.05, 0.45, { roll: lean });
  f.sign(1.7, 0.24, a - 0.185, 2.74, 0, { text: T.name, bg: '#0c0f12', fg: '#ffb52e' }, { yaw: Math.PI / 2, pitch: -lean, glow: 0.9 });
  for (const s of [-1, 1]) {
    f.rod([a + 0.08, 1.24, s * 0.12], [a - 0.055, 2.02, s * 0.75], 0.014, 0x0c0f12);
    f.box(0.05, 0.3, 0.62, a + 0.03, 0.74, s * 0.86, 0x101317).box(0.05, 0.13, 0.2, a + 0.06, 0.83, s * 1.02, LAMP, { glow: 0.4 }).box(0.05, 0.13, 0.2, a + 0.06, 0.83, s * 0.76, LAMP, { glow: 0.4 }).box(0.055, 0.035, 0.56, a + 0.06, 0.77, s * 0.86, 0xf2a020, { glow: 0.2 });
    f.rod([a - 0.62, 3.2, s * 1.18], [a + 0.16, 3, s * 1.36], 0.035, DARK).rod([a + 0.16, 3, s * 1.36], [a + 0.2, 2.72, s * 1.38], 0.03, DARK).box(0.12, 0.62, 0.26, a + 0.2, 2.12, s * 1.38, T.band).box(0.02, 0.5, 0.2, a + 0.135, 2.18, s * 1.38, 0x9fb2bf);
    // the back: tall lamps
    f.box(0.05, 0.75, 0.16, -a - 0.09, 0.95, s * 1.06, TAIL, { glow: 0.3 }).box(0.055, 0.12, 0.16, -a - 0.09, 1.72, s * 1.06, 0xf2a020, { glow: 0.2 });
  }
  f.box(0.1, 0.2, 2.2, a + 0.0, 0.36, 0, 0x1b1e22).box(0.05, 0.1, 1, a + 0.05, 1.02, 0, 0xc9ced2); plate(f, a + 0.09, 0.62, Math.PI / 2, T.plate);
  f.sign(2.2, 2.2, -a - 0.095, 2.2, 0, { key: `coach-back-${T.key}`, ppm: 50, draw(g, W, h) { g.fillStyle = band; g.fillRect(0, 0, W, h); g.fillStyle = GLASS; g.fillRect(W * 0.08, h * 0.06, W * 0.84, h * 0.36); g.fillStyle = accent; g.fillRect(0, h * 0.49, W, h * 0.03); g.fillStyle = '#fff'; g.font = `italic 900 ${h * 0.12}px ${H}`; g.fillText(T.name, W / 2, h * 0.63, W * 0.9); g.fillStyle = 'rgba(0,0,0,0.45)'; for (let i = 0; i < 5; i++) g.fillRect(W * 0.2, h * (0.76 + i * 0.045), W * 0.6, h * 0.02); } }, { yaw: -Math.PI / 2, glow: 0.1 });
  f.box(0.12, 0.24, 2.3, -a - 0.03, 0.4, 0, 0x1b1e22); plate(f, -a - 0.1, 0.8, -Math.PI / 2, T.plate);
  wheels(f, COACH.axles, 0.5, w, { bolts: true });
  // the roof: two air conditioners, hatches, the dish, the awning's long case
  for (const [x, len] of [[2.6, 2.2], [-2.9, 2.6]]) { f.box(len, 0.2, 1.7, x, 3.56, 0, 0xd4d7d9); for (let i = 0; i < 4; i++) f.box(0.04, 0.02, 1.4, x - len / 2 + 0.4 + i * 0.3, 3.76, 0, 0x5b6167); f.cyl(0.34, 0.34, 0.03, x + len / 2 - 0.5, 3.76, 0, 0x33383d, { seg: 16 }); }
  f.box(0.7, 0.08, 0.7, 0, 3.6, 0, 0x2b3137).cyl(0.3, 0.3, 0.12, -0.0, 3.68, 0, 0xf4f5f3, { seg: 16 }).ball(0.3, 0, 3.8, 0, 0xf4f5f3).box(6.8, 0.16, 0.16, -1.2, 3.16, z + 0.06, 0xd8dbdd);
  // two flaps of the hold stand open, the boxes behind them; the step before the door
  for (const x of [0.48, 2.14]) { f.put(new THREE.BoxGeometry(1.56, 0.04, 0.7), T.hex, x, 1.36, z + 0.32, { pitch: -0.3 }); f.box(1.56, 0.66, 0.02, x, 0.52, z + 0.02, 0x0e1114); for (let i = 0; i < 3; i++) f.box(0.42, 0.3 + (i % 2) * 0.14, 0.05, x - 0.5 + i * 0.5, 0.54, z + 0.035, [T.band, 0x2b6fb0, 0x8b9196][(i + (x > 1 ? 1 : 0)) % 3]); }
  f.box(0.85, 0.2, 0.34, -1.05, 0, z + 0.28, 0x4a4f54);
  // the awning on its arms, its valance with the name
  const z1 = z + 2.9, x0 = -4.6, x1 = 2.2;
  f.face([[x0, 3.12, z + 0.1], [x1, 3.12, z + 0.1], [x1, 2.6, z1], [x0, 2.6, z1]], T.band, { glow: 0.1 }); f.box(x1 - x0, 0.1, 0.08, (x0 + x1) / 2, 2.54, z1, 0xd8dbdd);
  for (const x of [x0 + 0.1, x1 - 0.1]) f.rod([x, 0, z1 - 0.05], [x, 2.56, z1 - 0.05], 0.03, PAINT.ALU).rod([x, 2.9, z + 0.1], [x, 2.56, z1 - 0.05], 0.022, PAINT.ALU);
  f.sign(x1 - x0, 0.3, (x0 + x1) / 2, 2.38, z1 + 0.045, { key: `awning-${T.key}`, ppm: 42, draw(g, W, h) { g.fillStyle = body; g.fillRect(0, 0, W, h); g.fillStyle = T.ink; g.font = `italic 900 ${h * 0.72}px ${H}`; for (const x of [0.25, 0.75]) g.fillText(T.name, W * x, h * 0.54, W * 0.4); } }, { both: true, glow: 0.2 });
  f.carpet(x1 - x0 - 0.3, 2.5, 0x3a3f45, { at: [(x0 + x1) / 2, z + 1.55], step: 1.6 });
  // four bikes on rollers with towels and bottles, the table with the food, chairs, the cool box, the beach flag
  for (let i = 0; i < 4; i++) { const x = -4 + i * 1.15, b = f.at(x, z + 1.75, 0); bike(b, [T.hex, T.band][i % 2]); f.box(0.42, 0.09, 0.3, x, 0, z + 1.25, 0x22262b).cyl(0.13, 0.13, 0.1, x, 0.04, z + 1.02, 0x55595f, { seg: 10 }); f.rod([x - 0.24, 0.02, z + 1.25], [x, 0.34, z + 1.25], 0.015, 0x55595f).rod([x + 0.24, 0.02, z + 1.25], [x, 0.34, z + 1.25], 0.015, 0x55595f); f.box(0.3, 0.02, 0.22, x, 0.96, z + 2.12, 0xf4f5f3); }
  f.box(1.5, 0.05, 0.65, 1.2, 0.74, z + 1.3, 0xf0f1ef); for (const [x, y] of [[0.55, 1.05], [1.85, 1.05], [0.55, 1.55], [1.85, 1.55]]) f.box(0.04, 0.74, 0.04, x, 0, z + y, 0x8b9196);
  for (let i = 0; i < 7; i++) f.cyl(0.037, 0.037, 0.2, 0.65 + i * 0.1, 0.79, z + 1.12 + (i % 2) * 0.1, i % 3 ? T.hex : T.band, { seg: 8 }); f.box(0.4, 0.12, 0.3, 1.65, 0.79, z + 1.3, 0xd9a55a).box(0.62, 0.42, 0.42, 1.3, 0, z + 2.3, 0x2b6fb0).box(0.64, 0.06, 0.44, 1.3, 0.42, z + 2.3, 0xf0f1ef);
  for (const [x, t] of [[-5.4, 0.3], [-5.5, -0.5]]) { const c = f.at(x, z + 1.3 + (t < 0 ? 0.9 : 0), Math.PI / 2 + t); c.box(0.46, 0.04, 0.42, 0, 0.44, 0, T.band).box(0.46, 0.46, 0.04, 0, 0.5, -0.22, T.band); for (const s of [-1, 1]) c.rod([s * 0.21, 0, 0.2], [s * 0.21, 0.94, -0.24], 0.012, PAINT.ALU).rod([s * 0.21, 0, -0.24], [s * 0.21, 0.46, 0.2], 0.012, PAINT.ALU); }
  if (on) {
    f.person(1.2, z + 0.75, 0, { pose: 'stand', jacket: T.hex, pants: 0x1c2027, keep: true }); f.person(2.6, z + 2.2, -2.2, { pose: 'drink', jacket: T.band, pants: 0x15171a });
    f.person(-2.3, z + 3.5, Math.PI - 0.3, { pose: 'wave' }); f.person(-3.2, z + 3.7, Math.PI + 0.2, { pose: 'stand' });
  }
  f.solid(l, 3.6, w, 0, 0); f.solid(4.6, 1, 1.4, -2.3, z + 1.7); f.solid(1.5, 0.8, 0.7, 1.2, z + 1.3);
}

// --- The workshop lorry -----------------------------------------------------------------------------------------------------------------
/** The mechanics' lorry, 8.4 m: its right side stands open, wheels hanging in it, before it two bikes on their stands and the wash */
export function workshop(f, T, on = true) {
  const a = 4.2, w = 2.5, z = w / 2, body = css(T.hex), band = css(T.band), accent = css(T.accent), B = [-a, 2.05]; // (the box from B[0] to B[1])
  const box = [[B[0], 0.95], [B[1], 0.95], [B[1], 3.6], [B[0], 3.6]], cab = [[2.12, 0.42], [a - 0.04, 0.42], [a, 1.35], [a - 0.36, 2.35], [a - 0.75, 2.66], [2.12, 2.7]], open = [-3.1, 0.9, 1.3, 3.25];
  f.box(B[1] - B[0], 2.63, w - 0.02, (B[0] + B[1]) / 2, 0.96, 0, T.hex).box(2 * a - 0.5, 0.26, 1, -0.2, 0.62, 0, 0x22262b); hull(f, cab, w - 0.12, 0.12, T.hex);
  f.put(new THREE.BoxGeometry(1.5, 0.62, w - 0.3), T.band, 2.72, 2.98, 0, { roll: -0.3 }); // the wind deflector
  for (const s of [-1, 1]) {
    sideArt(f, box, z + 0.012, s, `lorry-${T.key}`, 42, (P) => {
      P.rect(-9, 0, 9, 4, body).swoosh([B[1], 0.95], [B[0], 1.7], 0.5, 1.7, band).swoosh([B[1], 1.55], [B[0], 1.45], 0.08, 0.18, accent);
      if (s < 0) P.text(T.name, -1.05, 2.45, 0.62, T.ink, { max: 5.6, edge: body }).text('SERVICE COURSE', -1.05, 1.62, 0.26, '#ffffff', { font: '800', max: 4 });
      else {
        // the workshop within: warm light, the wall of tools, drawers, shelves with boxes
        P.rect(open[0], open[2], open[1], open[3], '#d9d2c0').rect(open[0], open[2], open[1], 1.85, '#5b6167').rect(open[0], 1.85, open[1], 1.93, '#b98f58');
        for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) P.rect(open[0] + 0.1 + i * 0.66, 1.36 + j * 0.24, open[0] + 0.68 + i * 0.66, 1.56 + j * 0.24, '#c3202b').line([[open[0] + 0.28 + i * 0.66, 1.5 + j * 0.24], [open[0] + 0.5 + i * 0.66, 1.5 + j * 0.24]], '#e8e9e6', 0.02);
        for (let i = 0; i < 9; i++) P.line([[open[0] + 0.25 + i * 0.17, 2.05], [open[0] + 0.25 + i * 0.17, 2.3 + (i % 3) * 0.07]], ['#2b2f34', '#1b5fa8', '#c3202b'][i % 3], 0.045);
        P.text(T.name, 1.48, 2.3, 0.2, T.ink, { max: 1, edge: body }).text('SERVICE', 1.48, 2, 0.17, T.ink, { font: '800', max: 1, edge: body });
      }
    }, s > 0 ? 0.3 : 0.1);
    sideArt(f, cab, w / 2 - 0.046, s, `cab-${T.key}`, 40, (P) => { P.rect(0, 0, 9, 4, body).rect(0, 0.4, 9, 0.62, '#1b1e22').swoosh([a, 0.7], [2, 0.95], 0.12, 0.5, band).glass([[2.62, 1.6], [a - 0.2, 1.6], [a - 0.5, 2.3], [a - 0.78, 2.48], [2.62, 2.48]]).line([[2.5, 0.75], [2.5, 2.55], [a - 0.85, 2.55]], 'rgba(0,0,0,0.4)').line([[2.62, 1.42], [2.85, 1.42]], '#22262b', 0.05).wheel(3, 0.46); });
    f.box(0.05, 0.22, 0.42, a + 0.05, 0.78, s * 0.86, LAMP, { glow: 0.4 }).box(0.16, 0.46, 0.22, a - 0.45, 1.62, s * 1.36, DARK).box(0.05, 0.34, 0.14, -a - 0.02, 0.6, s * 1.05, TAIL, { glow: 0.3 });
  }
  f.put(new THREE.BoxGeometry(0.05, 0.98, 2.1), DARK, a - 0.105, 1.87, 0, { roll: 0.345 }); f.box(0.05, 0.34, 1.2, a + 0.055, 0.76, 0, 0x101317).box(0.12, 0.24, 2.3, a + 0.02, 0.36, 0, 0x22262b); plate(f, a + 0.09, 0.6, Math.PI / 2, T.plate); plate(f, -a - 0.03, 0.72, -Math.PI / 2, T.plate);
  f.sign(2.3, 2.4, -a - 0.03, 2.25, 0, { key: `lorry-back-${T.key}`, ppm: 46, draw(g, W, h) { g.fillStyle = body; g.fillRect(0, 0, W, h); g.fillStyle = band; g.fillRect(0, h * 0.62, W, h * 0.38); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(W / 2 - 1, 0, 2, h); for (const x of [0.4, 0.6]) g.fillRect(W * x, h * 0.05, W * 0.015, h * 0.9); g.fillStyle = T.ink; g.font = `italic 900 ${h * 0.14}px ${H}`; g.fillText(T.name, W / 2, h * 0.3, W * 0.92); } }, { yaw: -Math.PI / 2, glow: 0.1 });
  wheels(f, [3, -2.5], 0.46, w - 0.04, { bolts: true });
  // the flap up as a roof, the wheels on their rail, the bench let down
  f.put(new THREE.BoxGeometry(open[1] - open[0], 0.05, 1.5), T.band, (open[0] + open[1]) / 2, 3.42, z + 0.74, { pitch: -0.14 }); for (const x of [open[0] + 0.1, open[1] - 0.1]) f.rod([x, 2.7, z], [x, 3.45, z + 1.1], 0.018, PAINT.ALU);
  f.rod([open[0] + 0.2, 3.12, z + 0.36], [open[1] - 0.2, 3.12, z + 0.36], 0.018, PAINT.ALU); for (let i = 0; i < 6; i++) spare(f, open[0] + 1.9 + i * 0.3, 2.77, z + 0.36, 'x', i % 2 ? T.band : 0x2a2d31);
  f.box(open[1] - open[0], 0.05, 0.5, (open[0] + open[1]) / 2, 1.26, z + 0.27, 0xb98f58); f.box(0.4, 0.22, 0.26, -2.6, 1.31, z + 0.3, 0xc3202b).cyl(0.05, 0.05, 0.2, -1.8, 1.31, z + 0.3, 0x2b6fb0, { seg: 8 }).cyl(0.05, 0.05, 0.16, -1.6, 1.31, z + 0.26, 0xf2c437, { seg: 8 });
  for (const [x, hex] of [[-2.4, T.hex], [-0.4, T.band]]) { // two bikes on the stands, off the ground
    const y = 0.42, k = z + 1.75; f.cyl(0.03, 0.03, 1.1, x - 0.1, 0, k, PAINT.ALU, { seg: 8 }); for (const q of [0, 2.1, 4.2]) f.rod([x - 0.1, 0.12, k], [x - 0.1 + Math.cos(q) * 0.42, 0.01, k + Math.sin(q) * 0.42], 0.018, PAINT.ALU);
    bike(f.at(x, k, Math.PI / 2, { level: true, y }), hex);
  }
  // the wash: mat, two buckets, the pressure washer with its hose
  f.carpet(1.6, 1.4, 0x2f5f86, { at: [2.5, z + 1.7], step: 1.6 }); f.cyl(0.13, 0.16, 0.28, 2.1, 0.03, z + 1.3, 0xf2c437, { seg: 12 }).cyl(0.13, 0.16, 0.28, 2.5, 0.03, z + 1.25, 0x2b6fb0, { seg: 12 }).box(0.34, 0.62, 0.32, 3.2, 0.06, z + 1.3, 0xf2c437).box(0.36, 0.2, 0.34, 3.2, 0.2, z + 1.3, 0x22262b);
  f.rod([3.05, 0.3, z + 1.42], [2.5, 0.08, z + 1.95], 0.014, 0x15171a).rod([2.5, 0.08, z + 1.95], [2.1, 0.55, z + 2.1], 0.014, 0x15171a);
  if (on) { f.person(-1.4, z + 1.15, 0.5, { pose: 'stand', jacket: T.band, pants: 0x1c2027, keep: true }); f.person(-3.4, z + 1.6, Math.PI / 2, { pose: 'stand', jacket: T.hex, pants: 0x1c2027 }); }
  f.solid(2 * a, 3.6, w, 0, 0); f.solid(3.6, 1.4, 0.8, -1.4, z + 1.75);
}

// --- Cars and the minibus ---------------------------------------------------------------------------------------------------------------
const CAR = { a: 2.36, w: 1.86, body: [[-2.34, 0.5], [-2.2, 0.27], [2.2, 0.25], [2.34, 0.42], [2.32, 0.66], [2.12, 0.8], [1.1, 0.98], [-2.2, 1.04], [-2.33, 0.86]], cabin: [[-2.14, 1.02], [-1.86, 1.38], [-1.55, 1.46], [-0.1, 1.48], [0.32, 1.42], [1.16, 0.97]] };
/**
 * An estate car. design: { key, body, band, accent, ink, name, sub } the team's paint, or { key, body } and `art` (a sign on its doors, as
 * js/event-kit.js has them); `rack`: so many bikes on the roof, spare wheels behind them; `load(f)` rides on it instead (from y = 1.5)
 */
export function estate(f, hex, { art = null, team = null, rack = 0, load = null, beacon = false } = {}) {
  const { a, w } = CAR, z = w / 2, body = css(hex), key = team ? `car-${team.key}` : `car-${body}`;
  hull(f, CAR.body, w, 0.1, hex); hull(f, CAR.cabin, w - 0.26, 0.12, 0x171d23); hull(f, [[-1.84, 1.385], [-1.52, 1.465], [-0.1, 1.485], [0.26, 1.43], [0.1, 1.41], [-1.6, 1.4]].map(([x, y]) => [x, y + 0.045]), w - 0.3, 0.1, hex);
  for (const s of [-1, 1]) {
    sideArt(f, CAR.body, z + 0.008, s, key, 54, (P) => {
      P.rect(-3, 0, 3, 2, body);
      if (team) P.swoosh([2.3, 0.3], [-2.34, 0.62], 0.12, 0.5, css(team.band)).swoosh([2.3, 0.46], [-2.34, 0.55], 0.03, 0.07, css(team.accent));
      P.rect(-3, 0.2, 3, 0.33, '#1b1e22'); for (const x of [-0.75, 0.42]) P.line([[x, 0.36], [x, 1.02]], 'rgba(0,0,0,0.45)'); P.line([[1.32, 0.5], [1.3, 0.94]], 'rgba(0,0,0,0.45)'); for (const x of [-0.55, 0.62]) P.line([[x - 0.12, 0.86], [x + 0.06, 0.86]], 'rgba(0,0,0,0.55)', 0.035);
      P.wheel(1.48, 0.34).wheel(-1.42, 0.34);
      if (team) P.text(team.name, 0, 0.66, 0.25, team.ink, { max: 2, edge: body });
    });
    sideArt(f, lift(CAR.cabin, 0, 0), z - 0.118, s, `glass-${body}`, 50, (P) => { P.rect(-3, 0, 3, 2, body).glass([[-2.0, 1.05], [-1.72, 1.35], [-1.45, 1.41], [-0.15, 1.42], [0.24, 1.36], [0.92, 1.05]]); for (const x of [-1.42, -0.62, 0.3]) P.line([[x, 1.03], [x, 1.42]], '#14181c', 0.07); });
    f.box(0.16, 0.12, 0.36, a - 0.04, 0.6, s * 0.66, LAMP, { glow: 0.35 }).box(0.06, 0.24, 0.24, -a - 0.02, 0.7, s * 0.74, TAIL, { glow: 0.3 }).box(0.14, 0.13, 0.2, 0.72, 0.98, s * (z + 0.07), hex); f.rod([-1.75, 1.56, s * 0.66], [0.02, 1.56, s * 0.66], 0.018, 0x22262b);
    if (art) f.sign(2.3, 0.46, -0.03, 0.67, s * (z + 0.02), art, { yaw: s > 0 ? 0 : Math.PI, glow: 0.1 });
  }
  f.box(0.04, 0.2, 1.1, a + 0.03, 0.4, 0, 0x101317); plate(f, a + 0.06, 0.42, Math.PI / 2, team?.plate || 'GR · 71 936'); plate(f, -a - 0.035, 0.62, -Math.PI / 2, team?.plate || 'GR · 71 936');
  wheels(f, [1.48, -1.42], 0.34, w, { wide: 0.22 });
  if (rack || team) {
    for (const x of [-1.5, -0.25]) f.box(0.05, 0.05, 1.6, x, 1.57, 0, 0x22262b);
    for (let i = 0; i < rack; i++) { const k = -0.6 + i * 1.2 / Math.max(1, rack - 1); f.box(1.5, 0.03, 0.06, -0.85, 1.62, k, 0x8b9196); bike(f.at(-0.88, k, Math.PI / 2, { level: true, y: 1.63 }), team ? [team.band, team.hex, 0x17181a, team.accent][i % 4] : [0xf5dc1e, 0x1b5fa8, 0xd8232a, 0xf4f5f3][i % 4], { wheel: false }); }
    if (rack) for (const s of [-1, 1]) spare(f, -1.86, 1.94, s * 0.3, 'z', 0x2a2d31);
  }
  if (beacon) f.box(0.16, 0.1, 0.9, 0.12, 1.49, 0, 0xf2a020, { glow: 0.8 });
  f.rod([-1.55, 1.46, 0.3], [-1.95, 2.3, 0.3], 0.006, 0x15171a); // the radio's aerial
  load?.(f);
  f.solid(2 * a, rack ? 2.5 : 1.5, w, 0, 0);
}
/** The team's minibus, 5.9 m, high roof: takes the riders to the hotel */
export function minibus(f, T) {
  const a = 2.95, w = 2, z = w / 2, body = css(T.hex);
  const pts = [[-a, 0.5], [-a + 0.05, 0.32], [a - 0.12, 0.32], [a, 0.55], [a - 0.04, 0.98], [a - 0.8, 1.28], [a - 1.52, 2.32], [a - 1.95, 2.5], [-a + 0.25, 2.55], [-a, 2.35]];
  hull(f, pts, w, 0.12, T.hex);
  for (const s of [-1, 1]) {
    sideArt(f, pts, z + 0.01, s, `minibus-${T.key}`, 44, (P) => {
      P.rect(-4, 0, 4, 3, body).swoosh([a, 0.35], [-a, 1.05], 0.2, 1.5, css(T.band)).swoosh([a, 0.62], [-a, 0.9], 0.05, 0.12, css(T.accent)).rect(-4, 0.3, 4, 0.42, '#1b1e22');
      P.glass([[-a + 0.3, 1.42], [a - 1.1, 1.42], [a - 1.6, 2.16], [-a + 0.3, 2.2]]); for (const x of [-1.35, 0.1, 1.2]) P.line([[x, 1.4], [x, 2.2]], s > 0 || x !== 0.1 ? '#2d343b' : body, 0.08);
      for (const x of [0.1, 1.2]) P.line([[x, 0.5], [x, 1.4]], 'rgba(0,0,0,0.4)'); if (s > 0) P.line([[-2.6, 1.3], [0.05, 1.3]], 'rgba(0,0,0,0.5)', 0.04);
      P.wheel(1.95, 0.35).wheel(-1.75, 0.35); P.text(T.name, 0.05, 1.05, 0.33, T.ink, { max: 2.9, edge: body });
    });
    f.box(0.18, 0.2, 0.3, a - 0.01, 0.72, s * 0.76, LAMP, { glow: 0.35 }).box(0.05, 0.6, 0.12, -a - 0.06, 0.9, s * 0.88, TAIL, { glow: 0.3 }).box(0.12, 0.26, 0.2, a - 1.1, 1.36, s * (z + 0.12), DARK);
  }
  f.put(new THREE.BoxGeometry(0.04, 1.16, 1.66), DARK, a - 1.085, 1.84, 0, { roll: 0.605 }); f.box(0.05, 0.22, 1, a + 0.05, 0.6, 0, 0x101317); f.box(0.04, 0.62, 1.6, -a - 0.055, 1.5, 0, DARK); plate(f, a + 0.085, 0.45, Math.PI / 2, T.plate); plate(f, -a - 0.075, 0.75, -Math.PI / 2, T.plate);
  wheels(f, [1.95, -1.75], 0.35, w, { wide: 0.22 }); f.box(2.6, 0.05, 1.3, -0.9, 2.57, 0, 0x22262b);
  f.solid(2 * a, 2.5, w, 0, 0);
}
