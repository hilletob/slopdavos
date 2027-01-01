import { finishedPicture } from './gpu-memory.js';
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cos, float, fract, fwidth, mix, positionGeometry, positionWorld, sin, smoothstep, step, texture, uv, vec2, vec3 } from 'three/tsl';
import { logoIndex, logoImage, drawLogo } from './logos.js';
import { cityUniforms } from './tsl-materials.js';
import { mirrorsSurround, vehicleMaterial } from './surround-reflections.js';

// js/rhb-model.js
// The RhB's ABe 4/16 "Capricorn" (Stadler, 2019-, nos. 3111-3172) built in code: no freely licensed model of it exists.
// Shape and lengths after the published data (76.4 m over the couplers, 2.67 m wide, 3.78 m high, 12.83 m between a
// car's bogies) and a scale drawing of both sides; the look after photographs (references only, nothing of them is
// used). js/rhb.js places the cars and runs the line.
//
// The unit, from its powered end: the motor car (second class, high floor, both pantographs, the converters' hatches),
// two trailers (each its own window rhythm: tall panes where the floor is low, beside the doors) and the driving
// trailer (first class: the yellow line over its windows). It keeps this order whichever way it runs; the lamps change.
//
// One geometry per car type and one cheap one for the distance, all drawn with ONE material. A vertex carries `aPart`:
// what it is (KIND) and two numbers of it (a pane's half width and height; a plain part's shade). A car carries
// `aTrain`: its destination, whether it leads (1; + 2 in a tunnel, its lamps lit there as at night), its unit and its
// heading (for the view into the windows). The windows
// are not black holes: the shader looks through the pane at seats, the far side and its windows (lit at night).
// The frame of a car: x to the left of +z, y over the rails, z along it from the middle; an end car's nose at +z.

/** The cars' lengths over couplers and gangways, the gap a gangway spans, the bogies' places along each car (m) */
export const END_LENGTH = 19.3, MID_LENGTH = 17.55, CAR_GAP = 0.9, HALF_WIDTH = 1.335;
export const BOGIES = { end: [5.66, -7.12], mid: [6.4, -6.4] };
/** The front of the body (the coupler reaches 0.4 m further) and the joint where the nose begins */
export const TIP = 9.25, JOINT = 7.24;
// The unit's cars from its powered end: the motor car (Bo'Bo'), the two trailers (2'2'), the driving trailer, which
// stands the other way round. `front`, `rear`: how far a car's bogies stand behind its leading end
const bogiesOf = (length, [a, b]) => ({ len: length, front: length / 2 - a, rear: length / 2 - b });
const UNIT = [
  { type: 'motor', ...bogiesOf(END_LENGTH, BOGIES.end) },
  { type: 'midB', ...bogiesOf(MID_LENGTH, BOGIES.mid) },
  { type: 'midA', ...bogiesOf(MID_LENGTH, BOGIES.mid) },
  { type: 'control', ...bogiesOf(END_LENGTH, [-BOGIES.end[1], -BOGIES.end[0]]), turned: true }
];
/**
 * ... in the order they come along the track, leading car first, by the direction of travel (js/rhb-route.js): the
 * powered end leads towards Filisur, the driving trailer towards Landquart, the unit is never turned. `flip`: the car
 * runs with its -z end first. The whole length over the couplers (76.4 m).
 */
export const CONSIST = {
  south: UNIT.map((c) => ({ ...c, flip: !!c.turned })),
  north: [...UNIT].reverse().map((c) => ({ ...c, front: c.len - c.rear, rear: c.len - c.front, flip: !c.turned }))
};
export const UNIT_LENGTH = UNIT.reduce((a, c) => a + c.len + CAR_GAP, -CAR_GAP);
export const UNIT_NUMBERS = ['3111', '3130', '3124'];

const KIND = {
  BODY: 0, GLASS: 1, DOOR: 2, GEAR: 3, ROOF: 4, BELLOWS: 5, STEEL: 6, NOSE: 7, MASK: 8, FLANK: 9,
  DECAL: 10, NUMBER: 11, DISPLAY: 12, BLACK: 13, YELLOW: 14, GRILLE: 15
};
const WALL_FOOT = 0.54, CUT = 0.71, CUT_HALF = 1.42, WALL_TOP = 2.94; // (over a bogie the wall's foot is cut out up to CUT)
// the side wall; above it the red cornice leans in
const WINDOW = [1.75, 2.81], TALL = [1.16, 2.81], DOOR = [0.54, 2.9];
// The cross-section over the wall: the cornice, the sloping side of the roof, its flat top
const CORNICE = [1.13, 3.19], EAVE = [0.71, 3.7], RIDGE = [0.58, 3.77];

// The sides, [z0, z1] of every pane and door in the car's frame, by side: L the +x side, R the -x side. `groups` are
// panes in one black band; a pane written as [z0, z1, 'h'] has a hopper (a bar across), 't' is a tall one.
const END_FRONT = { motor: [[1.42, 3.04, 'h'], [3.22, 5.71]], control: [[-0.01, 1.45, 't'], [1.87, 3.7], [3.9, 5.71, 'h']] };
const CARS = {
  motor: {
    end: true, name: 'Rhätische Bahn', classNo: 2, door: [[-1.38, 0.04], [-1.38, 0.04]],
    groups: [[[-7.34, -5.77], [-5.55, -3.98], [-3.77, -2.18, 'h']], END_FRONT.motor], display: [1.55, 2.75], text: -4.1, class: [[0.62, -1.75], [0.62, -1.75]]
  },
  midB: {
    name: 'Viafier retica', classNo: 2, door: [[-2.47, -1.05], [-1.95, -0.54]],
    groups: [
      { L: [[6.77, 8.35, 'h'], [4.99, 6.58], [3.2, 4.77]], R: [[6.77, 8.32], [4.99, 6.55, 'h'], [3.17, 4.76]] },
      { L: [[1.24, 2.7, 't']], R: [[1.36, 2.65, 't'], [-0.12, 1.15, 't']] },
      { L: [[-4.15, -2.7, 't']], R: [[-4.2, -2.93, 't']] },
      { L: [[-6.07, -4.48], [-7.85, -6.28, 'h']], R: [[-6.07, -4.52, 'h'], [-7.9, -6.3]] }
    ],
    display: [-5.9, -4.7], text: 5.6, class: [[0.1], [-0.33, -2.44]]
  },
  midA: {
    name: 'Ferrovia retica', classNo: 2, door: [[-0.6, 0.82], [-0.63, 0.77]],
    groups: [
      { L: [[6.77, 8.35], [4.99, 6.58, 'h']], R: [[6.77, 8.32, 'h'], [4.97, 6.54]] },
      { L: [[3.07, 4.34, 't'], [1.6, 2.84, 't']], R: [[3.07, 4.34, 't'], [1.57, 2.84, 't']] },
      { L: [[-2.56, -1.1, 't']], R: [[-2.6, -1.15, 't']] },
      { L: [[-4.48, -2.88], [-6.26, -4.66, 'h']], R: [[-4.48, -2.93], [-6.3, -4.71, 'h']] }
    ],
    display: [-4.3, -3.1], text: 5.7, class: [[1.21, -0.85], [1.17, -0.89]]
  },
  control: {
    end: true, name: 'Rhätische Bahn', classNo: 1, door: [[-2.79, -1.39], [-2.82, -1.41]],
    groups: [[[-9.2, -7.4], [-7.16, -5.35, 'h']], [[-4.92, -3.48, 't']], END_FRONT.control], display: [1.85, 3.05], text: -7.1, class: [[-1.08, -3.12], [-1.1, -3.14]], first: true
  }
};
export const CAR_TYPES = Object.keys(CARS);
export const carLength = (type) => (CARS[type].end ? END_LENGTH : MID_LENGTH);
/** The panes and doors of a car's side (1: +x, -1: -x): { z0, z1, tall, hopper, first, last } and [z0, z1] */
export function sideOf(type, side) {
  const c = CARS[type], groups = c.groups.map((g) => (Array.isArray(g) ? g : side > 0 ? g.L : g.R));
  const panes = groups.flatMap((g) => {
    const row = [...g].sort((a, b) => a[0] - b[0]);
    return row.map(([z0, z1, how], i) => ({ z0, z1, tall: how === 't', hopper: how === 'h', first: i === 0, last: i === row.length - 1, next: row[i + 1]?.[0], nextTall: how === 't' && row[i + 1]?.[2] === 't' }));
  }).sort((a, b) => a.z0 - b.z0);
  return { panes, door: c.door[side > 0 ? 0 : 1] };
}

// --- The lettering ----------------------------------------------------------------------------------------------------
// One canvas for everything written on the train: the RhB's emblem with the railway's name (each car carries it in one
// of the canton's three languages), the class figures, the unit's number, the displays, Graubünden's arms.
const ATLAS = [1024, 512];
const RECT = {
  names: { 'Rhätische Bahn': [0, 0, 832, 76], 'Viafier retica': [0, 80, 832, 76], 'Ferrovia retica': [0, 160, 832, 76] },
  arms: [852, 4, 164, 196], number: [336, 244, 176, 60], display: [0, 244, 320, 60], 1: [560, 244, 64, 104], 2: [640, 244, 64, 104]
};
const ROW = 64; // the next unit's number and destination, one row down
const uvOf = ([x, y, w, h]) => [x / ATLAS[0], 1 - (y + h) / ATLAS[1], (x + w) / ATLAS[0], 1 - y / ATLAS[1]];
const FACE = '"Futura", "Gill Sans", "Trebuchet MS", Arial, sans-serif';

function drawArms(ctx, [x, y, w, h]) {
  // Graubünden: per fess, above per pale sable and argent (the Grey League) and azure and or quartered with a cross
  // (the Ten Jurisdictions), below the ibex of the League of God's House, on a silver-rimmed shield
  const shield = (m) => {
    const l = x + m, r = x + w - m, t = y + m, b = y + h - m * 1.3, s = y + h * 0.52, c = x + w / 2;
    ctx.beginPath(); ctx.moveTo(l, t); ctx.lineTo(r, t); ctx.lineTo(r, s);
    ctx.bezierCurveTo(r, s + (b - s) * 0.55, c + (r - c) * 0.55, b - (b - s) * 0.12, c, b);
    ctx.bezierCurveTo(c - (c - l) * 0.55, b - (b - s) * 0.12, l, s + (b - s) * 0.55, l, s);
    ctx.closePath();
  };
  ctx.fillStyle = '#b9bdc1'; shield(0); ctx.fill();
  ctx.save();
  shield(13); ctx.clip();
  ctx.fillStyle = '#f6f6f3'; ctx.fillRect(x, y, w, h);
  const l = x + 13, t = y + 13, iw = w - 26, half = iw / 2, up = h * 0.38;
  ctx.fillStyle = '#17181a'; ctx.fillRect(l, t, half / 2, up);
  const qx = l + half, blue = '#1d7fc4', gold = '#f6c414';
  ctx.fillStyle = blue; ctx.fillRect(qx, t, half, up);
  ctx.fillStyle = gold;
  ctx.fillRect(qx + half / 2, t, half / 2, up / 2); ctx.fillRect(qx, t + up / 2, half / 2, up / 2);
  // (the cross, its arms counterchanged)
  const cw = half * 0.15, ch = up * 0.15, mx = qx + half / 2, my = t + up / 2;
  ctx.fillStyle = gold; ctx.fillRect(mx - cw, t, cw, up / 2); ctx.fillRect(mx, my, cw, up / 2); ctx.fillRect(qx, my - ch, half / 2, ch); ctx.fillRect(mx, my, half / 2, ch);
  ctx.fillStyle = blue; ctx.fillRect(mx, t, cw, up / 2); ctx.fillRect(mx - cw, my, cw, up / 2); ctx.fillRect(qx, my, half / 2, ch); ctx.fillRect(mx, my - ch, half / 2, ch);
  ctx.fillStyle = '#17181a'; ctx.fillRect(l, t + up - 1, iw, 2);
  // the ibex, climbing to the left
  const X = (v) => l + iw * v, Y = (v) => t + up + (h - 26 - up) * v;
  ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = ctx.fillStyle = '#141517';
  const line = (width, ...p) => { ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(X(p[0]), Y(p[1])); for (let i = 2; i < p.length; i += 2) ctx.lineTo(X(p[i]), Y(p[i + 1])); ctx.stroke(); };
  line(17, 0.42, 0.37, 0.55, 0.46, 0.68, 0.5);
  line(12, 0.42, 0.36, 0.45, 0.2);
  line(9, 0.46, 0.18, 0.36, 0.21);
  ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(X(0.46), Y(0.12)); ctx.quadraticCurveTo(X(0.72), Y(0.02), X(0.76), Y(0.32)); ctx.stroke();
  line(7, 0.4, 0.4, 0.26, 0.3, 0.16, 0.24); line(7, 0.42, 0.44, 0.27, 0.48, 0.18, 0.58);
  line(8, 0.68, 0.52, 0.74, 0.66, 0.68, 0.84); line(8, 0.62, 0.52, 0.55, 0.68, 0.5, 0.82);
  line(4, 0.71, 0.45, 0.78, 0.42);
  ctx.restore();
}

let atlas = null;
function letteringTexture(destinations) {
  if (atlas) return atlas;
  const c = document.createElement('canvas');
  [c.width, c.height] = ATLAS;
  const ctx = c.getContext('2d');
  const fit = (text, x, y, w, h, font, align = 'center') => {
    ctx.save(); ctx.font = font; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const m = ctx.measureText(text).width || 1, k = Math.min(1, w / m);
    ctx.translate(align === 'center' ? x + (w - m * k) / 2 : x, y + h / 2 + h * 0.04); ctx.scale(k, 1); ctx.fillText(text, 0, 0); ctx.restore();
  };
  const names = (emblem) => {
    ctx.clearRect(0, 0, 840, 240); ctx.fillStyle = '#ffffff';
    for (const [name, r] of Object.entries(RECT.names)) {
      if (emblem) ctx.drawImage(emblem, r[0], r[1] + 6);
      else fit('RhB', r[0], r[1], 240, r[3], `italic 900 66px ${FACE}`);
      fit(name, 276, r[1], 540, r[3], `800 66px ${FACE}`, 'left');
    }
  };
  names(null);
  ctx.fillStyle = '#ffffff';
  UNIT_NUMBERS.forEach((n, i) => { const r = RECT.number; fit(n, r[0], r[1] + i * ROW, r[2], r[3], `italic 900 62px ${FACE}`); });
  for (const k of [1, 2]) { const r = RECT[k]; fit(String(k), ...r, `900 112px ${FACE}`); }
  // the displays' LED text: amber dots
  destinations.forEach((d, i) => {
    const [x, y, w, h] = RECT.display;
    ctx.fillStyle = '#060606'; ctx.fillRect(x, y + i * ROW, w, h);
    ctx.fillStyle = '#ffb01c'; fit(d, x + 10, y + i * ROW, w - 20, h, '700 50px Arial, Helvetica, sans-serif');
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    for (let k = 0; k < w; k += 5) ctx.fillRect(x + k, y + i * ROW, 1.2, h);
    for (let k = 0; k < h; k += 5) ctx.fillRect(x, y + i * ROW + k, w, 1.2);
  });
  drawArms(ctx, RECT.arms);
  atlas = new THREE.CanvasTexture(c);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  // the RhB's emblem out of its logo (assets/logos/rhb.svg: the emblem, then the name in German)
  logoIndex().then((index) => index.rhb && logoImage(index.rhb).then((img) => {
    const e = document.createElement('canvas'), g = e.getContext('2d'), aspect = index.rhb.aspect;
    e.width = 252; e.height = 66;
    drawLogo(g, img, aspect, 0, 0, 800, 800 / aspect, { tint: '#ffffff' });
    names(e);
    atlas.needsUpdate = true;
    finishedPicture(atlas);
  })).catch((error) => console.warn('[rhb] logo', error));
  return atlas;
}

// --- The geometry -----------------------------------------------------------------------------------------------------
class Shell {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.part = []; }
  get triangles() { return this.pos.length / 9; }
  vertex(p, n, u, v, kind, a, b) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.uv.push(u, v); this.part.push(kind, a, b); }
  /** A flat quad, its corners counter-clockwise seen from outside; `t`: [u0, v0, u1, v1] from a to c */
  quad(a, b, c, d, kind, { a: pa = 1, b: pb = 1, uv: t = [0, 0, 1, 1], normals = null } = {}) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], e3 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    let n = cross(e1, e2);
    if (Math.hypot(...n) < 1e-9) n = cross(e2, e3);
    const L = Math.hypot(...n) || 1;
    n = n.map((v) => v / L);
    const N = normals || [n, n, n, n], T = [[t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [t[0], t[3]]], P = [a, b, c, d];
    for (const tri of [[0, 1, 2], [0, 2, 3]]) {
      const [i, j, k] = tri;
      if (Math.hypot(...cross([P[j][0] - P[i][0], P[j][1] - P[i][1], P[j][2] - P[i][2]], [P[k][0] - P[i][0], P[k][1] - P[i][1], P[k][2] - P[i][2]])) < 1e-9) continue;
      for (const m of tri) this.vertex(P[m], N[m], T[m][0], T[m][1], kind, pa, pb);
    }
    return this;
  }
  /** Any three.js geometry in one plain kind and shade */
  add(geometry, kind, shade = 1) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) this.vertex([p[i], p[i + 1], p[i + 2]], [n[i], n[i + 1], n[i + 2]], 0, 0, kind, shade, 1);
    return this;
  }
  box(w, h, d, x, y, z, kind, shade = 1, { rx = 0, ry = 0 } = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    return this.add(g.translate(x, y, z), kind, shade);
  }
  /** A bar from one point to another */
  bar(from, to, w, kind, shade = 1, h = w) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), len = a.distanceTo(b);
    const g = new THREE.BoxGeometry(w, h, len).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize()));
    return this.add(g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), kind, shade);
  }
  /** A wheel or drum across the track */
  drum(r, w, x, y, z, kind, shade = 1, segments = 14) {
    return this.add(new THREE.CylinderGeometry(r, r, w, segments).rotateZ(Math.PI / 2).translate(x, y, z), kind, shade);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [name, list, size] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2], ['aPart', this.part, 3]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), size));
    return g;
  }
}

// The side wall leans in a little below the white line
const wallX = (y) => (y >= 0.95 ? HALF_WIDTH : HALF_WIDTH - (0.95 - y) * 0.13);
/** A quad on the side `s` (1: +x, -1: -x) standing `out` off the wall, its u running to the right as one faces it */
function onSide(S, s, z0, z1, y0, y1, kind, o = {}, out = 0) {
  const right = s > 0 ? z0 : z1, left = s > 0 ? z1 : z0;
  const at = (z, y) => [s * (wallX(y) + out), y, z];
  return S.quad(at(left, y0), at(right, y0), at(right, y1), at(left, y1), kind, o);
}
/** Lettering on the side: its middle at (z, y), `h` high, the rectangle of the canvas it shows */
function letter(S, s, z, y, h, rect, kind = KIND.DECAL) {
  const w = (h * rect[2]) / rect[3];
  onSide(S, s, z - w / 2, z + w / 2, y - h / 2, y + h / 2, kind, { uv: uvOf(rect) }, 0.004);
}

// Where the wall is cut out over the bogies: [[z0, z1], ...] from the rear
const cutouts = (type) => [...(CARS[type].end ? BOGIES.end : BOGIES.mid)].reverse().map((z) => [z - CUT_HALF, z + CUT_HALF]);

// One side of the body between z0 and z1: a grid cut at every pane and door, so that nothing overlaps
function sideWall(S, type, s, z0, z1, far) {
  const { panes, door } = sideOf(type, s), rects = [];
  for (const p of panes) {
    const [y0, y1] = p.tall ? TALL : WINDOW;
    // (the outer corners of a band of panes are round, the inner ones meet the black between them: the signs say which)
    rects.push({ z0: p.z0, z1: p.z1, y0, y1, kind: KIND.GLASS, a: ((p.z1 - p.z0) / 2) * (p.first ? 1 : -1), b: ((y1 - y0) / 2) * (p.last ? 1 : -1) });
    if (p.next !== undefined) rects.push({ z0: p.z1, z1: p.next, y0: p.nextTall ? TALL[0] : WINDOW[0], y1, kind: KIND.BLACK });
  }
  rects.push({ z0: door[0], z1: door[1], y0: DOOR[0], y1: DOOR[1], kind: KIND.DOOR, a: (door[1] - door[0]) / 2, b: (DOOR[1] - DOOR[0]) / 2 });
  if (CARS[type].end) {
    rects.push({ z0: 6.51, z1: 7.02, y0: 1.75, y1: 2.8, kind: KIND.GLASS, a: 0.255, b: 0.525 });
  }
  const cuts = (list) => [...new Set(list.map((v) => +v.toFixed(3)))].sort((a, b) => a - b);
  const over = far ? [] : cutouts(type), zs = cuts([z0, z1, ...over.flat(), ...rects.flatMap((r) => [r.z0, r.z1])]), ys = cuts([WALL_FOOT, ...(far ? [] : [CUT]), 0.95, WALL_TOP, ...rects.flatMap((r) => [r.y0, r.y1])]);
  for (let i = 0; i < zs.length - 1; i++) {
    for (let j = 0; j < ys.length - 1; j++) {
      const zm = (zs[i] + zs[i + 1]) / 2, ym = (ys[j] + ys[j + 1]) / 2;
      if (ym < CUT && over.some(([a, b]) => zm > a && zm < b)) continue;
      const r = rects.find((q) => zm > q.z0 && zm < q.z1 && ym > q.y0 && ym < q.y1);
      if (!r) { onSide(S, s, zs[i], zs[i + 1], ys[j], ys[j + 1], KIND.BODY); continue; }
      // (metres from the pane's middle: u to +z)
      const zc = (r.z0 + r.z1) / 2, yc = (r.y0 + r.y1) / 2, u0 = zs[i] - zc, u1 = zs[i + 1] - zc;
      onSide(S, s, zs[i], zs[i + 1], ys[j], ys[j + 1], r.kind, { a: r.a, b: r.b, uv: s > 0 ? [u1, ys[j] - yc, u0, ys[j + 1] - yc] : [u0, ys[j] - yc, u1, ys[j + 1] - yc] });
    }
  }
}

// The cornice and the roof between two cross-sections; `kind(part)`: 'cornice' | 'roof'
function roofSpan(S, z0, z1, roofKind, z0Top = z0, z1Top = z1, shade = 1) {
  for (const s of [1, -1]) {
    const q = (p0, p1, a0, a1, b0, b1, kind) => {
      // p0 lower, p1 upper point of the section; a: z0, z1 at the lower edge, b: at the upper
      const A = [s * p0[0], p0[1], a0], B = [s * p0[0], p0[1], a1], C = [s * p1[0], p1[1], b1], D = [s * p1[0], p1[1], b0];
      if (s > 0) S.quad(B, A, D, C, kind, { a: shade }); else S.quad(A, B, C, D, kind, { a: shade });
    };
    const lerp = (a, b, t) => a + (b - a) * t;
    if (roofKind === null) { q([HALF_WIDTH, WALL_TOP], CORNICE, z0, z1, z0, z1, KIND.BODY); continue; }
    q(CORNICE, EAVE, z0, z1, lerp(z0, z0Top, 0.88), lerp(z1, z1Top, 0.88), roofKind);
    q(EAVE, RIDGE, lerp(z0, z0Top, 0.88), lerp(z1, z1Top, 0.88), z0Top, z1Top, roofKind);
    q(RIDGE, [0, 3.79], z0Top, z1Top, z0Top, z1Top, roofKind);
  }
}

// A panel lying on the roof's sloping side, 6 mm proud (a cover, a grille)
function onRoofSlope(S, s, z0, z1, t0, t1, kind, shade) {
  const at = (z, t) => [s * (CORNICE[0] + (EAVE[0] - CORNICE[0]) * t + 0.006), CORNICE[1] + (EAVE[1] - CORNICE[1]) * t + 0.006, z];
  if (s > 0) S.quad(at(z1, t0), at(z0, t0), at(z0, t1), at(z1, t1), kind, { a: shade }); else S.quad(at(z0, t0), at(z1, t0), at(z1, t1), at(z0, t1), kind, { a: shade });
}

// The end wall towards a gangway (at z, looking to `dir`), dark, in the body's red frame
function endWall(S, z, dir) {
  const ring = [[HALF_WIDTH - 0.05, WALL_FOOT], [HALF_WIDTH, 0.95], [HALF_WIDTH, WALL_TOP], CORNICE, EAVE, RIDGE], inner = ring.map(([x, y]) => [Math.max(0, x - 0.17), y - (y > 3.2 ? 0.14 : 0)]);
  const P = (p, s) => [s * p[0], p[1], z];
  for (const s of [1, -1]) {
    for (let i = 0; i < ring.length - 1; i++) {
      const [a, b, c, d] = [P(ring[i], s), P(ring[i + 1], s), P(inner[i + 1], s), P(inner[i], s)];
      if (s * dir > 0) S.quad(a, b, c, d, KIND.BODY); else S.quad(d, c, b, a, KIND.BODY);
      const m0 = [0, inner[i][1], z], m1 = [0, inner[i + 1][1], z];
      if (s * dir > 0) S.quad(d, c, m1, m0, KIND.BLACK); else S.quad(m0, m1, c, d, KIND.BLACK);
    }
    const top = [0, 3.79, z], low = [0, inner[5][1], z];
    if (s * dir > 0) S.quad(P(ring[5], s), top, low, P(inner[5], s), KIND.BODY); else S.quad(P(inner[5], s), low, top, P(ring[5], s), KIND.BODY);
  }
}

// --- The nose ---------------------------------------------------------------------------------------------------------
// Five lines down one half of it (x, y, metres behind the tip): the middle, 0.4 m beside it, the edge of the black
// mask, the corner between front and flank, the joint to the car's body; the rows from the bumper's foot to the roof.
const NOSE = {
  middle: [[0, 0.56, 0.16], [0, 1.15, 0], [0, 1.2, 0.035], [0, 1.5, 0.045], [0, 1.66, 0.06], [0, 2.35, 0.435], [0, 3.0, 0.785], [0, 3.07, 0.83], [0, 3.67, 1.35], [0, 3.775, 1.55]],
  inner: [[0.4, 0.56, 0.18], [0.4, 1.15, 0.02], [0.4, 1.2, 0.055], [0.4, 1.5, 0.065], [0.4, 1.66, 0.08], [0.4, 2.35, 0.455], [0.42, 3.0, 0.81], [0.42, 3.07, 0.855], [0.32, 3.67, 1.37], [0.3, 3.77, 1.57]],
  mask: [[0.84, 0.56, 0.3], [0.88, 1.15, 0.12], [0.87, 1.2, 0.155], [0.88, 1.53, 0.18], [0.89, 1.86, 0.29], [0.955, 2.4, 0.59], [1.02, 3.0, 0.935], [1.02, 3.07, 0.985], [0.62, 3.66, 1.44], [0.55, 3.75, 1.62]],
  corner: [[1.17, 0.56, 0.78], [1.215, 1.15, 0.64], [1.2, 1.2, 0.65], [1.2, 1.53, 0.58], [1.2, 1.9, 0.52], [1.205, 2.4, 0.78], [1.2, 2.94, 1.12], [1.15, 3.04, 1.2], [0.78, 3.58, 1.58], [0.69, 3.695, 1.74]],
  joint: [[HALF_WIDTH - 0.05, 0.56], [HALF_WIDTH, 1.15], [HALF_WIDTH, 1.2], [HALF_WIDTH, 1.53], [HALF_WIDTH, 1.9], [HALF_WIDTH, 2.4], [HALF_WIDTH, WALL_TOP], [1.28, 3.007], [0.8, 3.59], [EAVE[0], EAVE[1]]].map(([x, y]) => [x, y, TIP - JOINT])
};
const NOSE_LINES = [NOSE.middle, NOSE.inner, NOSE.mask, NOSE.corner, NOSE.joint];
/** A point on the nose's front between the middle and the mask's edge, at height y (for what is mounted on it) */
function noseAt(x, y, out = 0) {
  const at = (line) => { for (let i = 1; i < line.length; i++) if (y <= line[i][1]) { const [a, b] = [line[i - 1], line[i]], t = (y - a[1]) / (b[1] - a[1] || 1); return a.map((v, k) => v + (b[k] - v) * t); } return line[line.length - 1]; };
  const ax = Math.abs(x), m = at(NOSE.middle), i = at(NOSE.inner), e = at(NOSE.mask);
  const [p, q] = ax <= i[0] ? [m, i] : [i, e], t = (ax - p[0]) / (q[0] - p[0] || 1);
  return [x, y, TIP - (p[2] + (q[2] - p[2]) * t) + out];
}

function nose(S, far) {
  // (a narrow strip beside each edge carries the turn of the normals: soft edges on flat faces)
  const lines = far ? NOSE_LINES : (() => {
    const mixed = (a, b, t) => a.map((p, i) => p.map((v, k) => v + (b[i][k] - v) * t)), [m, i, e, c, j] = NOSE_LINES;
    return [m, i, e, mixed(e, c, 0.12), mixed(e, c, 0.88), c, mixed(c, j, 0.07), j];
  })();
  const edge = lines.indexOf(NOSE.mask), corner = lines.indexOf(NOSE.corner), rows = NOSE.middle.length;
  for (const s of [1, -1]) {
    const P = lines.map((l) => l.map(([x, y, back]) => new THREE.Vector3(s * x, y, TIP - back)));
    // the vertices' normals: the faces round each one, by their area
    const N = P.map((l) => l.map(() => new THREE.Vector3()));
    const face = (i, j) => new THREE.Vector3().subVectors(P[i + 1][j + 1], P[i][j]).cross(new THREE.Vector3().subVectors(P[i][j + 1], P[i + 1][j])).multiplyScalar(s);
    for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < rows - 1; j++) { const f = face(i, j); for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) N[a][b].add(f); }
    N.forEach((l, i) => l.forEach((n) => { if (i === 0) n.x = 0; n.normalize(); }));
    for (let i = 0; i < P.length - 1; i++) {
      for (let j = 0; j < rows - 1; j++) {
        const kind = i < edge ? (j >= 4 && j < 8 ? KIND.MASK : KIND.NOSE) : i >= corner && j >= 2 && j < 6 ? KIND.FLANK : KIND.NOSE;
        const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        if (s < 0) c.reverse();
        S.quad(...c.map(([a, b]) => P[a][b].toArray()), kind, { normals: c.map(([a, b]) => N[a][b].toArray()) });
      }
    }
    // the roof behind it, back to the joint
    const top = P.map((l) => l[rows - 1]), back = [[0, 3.79], [0.4, 3.782], [RIDGE[0], RIDGE[1]], [EAVE[0], EAVE[1]]];
    const front = [top[0], top[1], top[edge], top[corner]];
    for (let i = 0; i < 3; i++) {
      const a = front[i].toArray(), b = front[i + 1].toArray(), c = [s * back[i + 1][0], back[i + 1][1], JOINT], d = [s * back[i][0], back[i][1], JOINT];
      if (s > 0) S.quad(a, b, c, d, KIND.NOSE); else S.quad(b, a, d, c, KIND.NOSE);
    }
  }
}

function noseFittings(S) {
  const at = (x, y, out) => noseAt(x, y, out);
  // the coat of arms, a shield a finger proud of the front
  { const [, y, z] = at(0, 1.415, 0.03), w = 0.17, h = 0.205, t = uvOf(RECT.arms); S.quad([-w, y - h, z + 0.004], [w, y - h, z + 0.004], [w, y + h, z - 0.012], [-w, y + h, z - 0.012], KIND.DECAL, { uv: t }); }
  // the wiper: two arms from the middle of the mask, the blade up the glass
  S.bar(at(0.02, 1.76, 0.05), at(0.42, 2.26, 0.055), 0.016, KIND.BLACK);
  S.bar(at(0.1, 1.77, 0.05), at(0.46, 2.22, 0.055), 0.016, KIND.BLACK);
  S.bar(at(0.33, 2.0, 0.03), at(0.62, 2.72, 0.03), 0.015, KIND.BLACK);
  // the mirrors on their arms under a red bracket
  for (const s of [1, -1]) {
    S.box(0.3, 0.09, 0.3, s * 1.3, 2.88, TIP - 1.5, KIND.BODY);
    S.bar([s * 1.42, 2.84, TIP - 1.4], [s * 1.47, 2.62, TIP - 1.36], 0.03, KIND.BLACK);
    S.box(0.13, 0.36, 0.17, s * 1.47, 2.45, TIP - 1.36, KIND.BLACK);
  }
  // the coupler in the bumper's opening, the snow plough's two blades with their wings
  S.box(0.24, 0.24, 0.5, 0, 0.72, TIP - 0.1, KIND.GEAR, 0.8).box(0.44, 0.3, 0.2, 0, 0.7, TIP + 0.18, KIND.GEAR, 1.5).box(0.3, 0.36, 0.14, 0.02, 0.71, TIP + 0.3, KIND.GEAR, 2.2);
  for (const dy of [0.08, -0.06]) S.add(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 10).rotateX(Math.PI / 2).translate(0.02, 0.71 + dy, TIP + 0.38), KIND.GEAR, 0.5);
  S.box(0.3, 0.07, 0.2, 0, 0.47, TIP + 0.2, KIND.STEEL, 1).box(0.09, 0.2, 0.18, -0.27, 0.72, TIP + 0.16, KIND.GEAR, 0.9);
  for (const s of [1, -1]) {
    const blade = (x0, z0, x1, z1, y0, y1) => {
      const a = [s * x0, y0, z0 + 0.1], b = [s * x1, y0, z1 + 0.1], c = [s * x1, y1, z1 - 0.06], d = [s * x0, y1, z0 - 0.06];
      if (s > 0) S.quad(a, b, c, d, KIND.GEAR, { a: 1.6 }).quad(b, a, d, c, KIND.GEAR, { a: 0.7 }); else S.quad(b, a, d, c, KIND.GEAR, { a: 1.6 }).quad(a, b, c, d, KIND.GEAR, { a: 0.7 });
    };
    blade(0.0, TIP - 0.12, 1.22, TIP - 0.75, 0.13, 0.5);
    blade(0.8, TIP - 0.95, 1.24, TIP - 1.5, 0.15, 0.4);
  }
  S.box(2.1, 0.3, 0.9, 0, 0.42, TIP - 1.2, KIND.GEAR, 0.5);
}

// The driver's door on the left of the nose: its outline, the handrails, the handle
function cabDoor(S) {
  const seam = (z0, z1, y0, y1) => onSide(S, 1, z0, z1, y0, y1, KIND.BLACK, {}, 0.003);
  seam(6.4, 6.415, 1.08, 2.88); seam(7.1, 7.115, 1.08, 2.88); seam(6.4, 7.115, 2.88, 2.892); seam(6.4, 7.115, 1.07, 1.082);
  for (const z of [6.33, 7.18]) {
    S.bar([HALF_WIDTH + 0.055, 1.1, z], [HALF_WIDTH + 0.055, 2.62, z], 0.028, KIND.STEEL, 3.4);
    for (const y of [1.1, 2.62]) S.bar([HALF_WIDTH, y, z], [HALF_WIDTH + 0.06, y, z], 0.028, KIND.STEEL, 3.4);
  }
  onSide(S, 1, 6.92, 7.04, 1.24, 1.46, KIND.BLACK, {}, 0.004);
  S.box(0.03, 0.03, 0.14, HALF_WIDTH + 0.02, 1.4, 6.97, KIND.STEEL, 3.4);
}

function bogie(S, z, r, base, motored, far) {
  if (far) { for (const w of [-base / 2, base / 2]) S.drum(r, 1.2, 0, r, z + w, KIND.STEEL, 0.6, 8); S.box(1.9, 0.24, base + 0.7, 0, 0.5, z, KIND.GEAR); return; }
  for (const w of [-base / 2, base / 2]) {
    for (const s of [1, -1]) {
      S.drum(r, 0.13, s * 0.53, r, z + w, KIND.STEEL, 0.8).drum(r * 0.8, 0.02, s * 0.605, r, z + w, KIND.STEEL, 0.4, 12);
      S.box(0.2, 0.26, 0.3, s * 0.84, r, z + w, KIND.GEAR, 1.3); // the axle box and its spring
      S.drum(0.09, 0.03, s * 0.95, r, z + w, KIND.STEEL, 0.9, 10);
      S.box(0.12, 0.13, 0.22, s * 0.84, r + 0.19, z + w, KIND.GEAR, 0.7);
    }
    S.drum(0.07, 1.6, 0, r, z + w, KIND.STEEL, 0.7, 8);
  }
  for (const s of [1, -1]) {
    S.box(0.14, 0.17, base + 0.5, s * 0.84, 0.52, z, KIND.GEAR, 1.1);
    S.box(0.2, 0.24, 0.62, s * 0.85, 0.44, z, KIND.GEAR, 1.4); // the air spring's seat
    S.bar([s * 0.93, 0.34, z - 0.5], [s * 0.93, 0.4, z + 0.55], 0.05, KIND.GEAR, 2);
  }
  S.box(1.5, 0.2, 0.7, 0, 0.5, z, KIND.GEAR, 0.8);
  if (motored) S.box(0.9, 0.36, base - 0.3, 0, 0.42, z, KIND.GEAR, 0.7);
}

// A single-arm pantograph on its well in the roof, foot at z, the knee towards +z; `raised`: the head at the wire
function pantograph(S, z, raised, far) {
  const wire = 4.87; // (js/rhb.js: the wire 4.95 over the ground's rail level, the car 6 cm higher)
  if (!far) {
    S.box(1.2, 0.04, 1.9, 0, 3.795, z + 0.6, KIND.GEAR, 0.6);
    for (const s of [1, -1]) for (const dz of [-0.1, 1.25]) S.box(0.09, 0.12, 0.09, s * 0.42, 3.86, z + dz, KIND.YELLOW, 0.35);
    S.box(1.0, 0.05, 0.08, 0, 3.93, z - 0.1, KIND.GEAR, 1).box(1.0, 0.05, 0.08, 0, 3.93, z + 1.25, KIND.GEAR, 1);
    for (const s of [1, -1]) S.bar([s * 0.42, 3.93, z - 0.1], [s * 0.42, 3.93, z + 1.25], 0.05, KIND.GEAR, 1);
  }
  const foot = [0, 3.95, z], knee = raised ? [0, 4.46, z + 1.62] : [0, 4.03, z + 1.7], head = raised ? [0, wire - 0.05, z + 0.02] : [0, 4.07, z + 0.05];
  S.bar(foot, knee, 0.085, KIND.GEAR, 0.9);
  if (!far) S.bar([0.07, foot[1] + 0.04, z + 0.22], [0.07, knee[1] - 0.08, knee[2] - 0.05], 0.028, KIND.GEAR, 0.9);
  for (const s of [1, -1]) S.bar([s * 0.07, knee[1], knee[2]], [s * 0.3, head[1] - 0.03, head[2]], 0.04, KIND.GEAR, 0.9);
  S.box(0.3, 0.06, 0.06, 0, knee[1], knee[2], KIND.GEAR, 0.9);
  // the head: two carbon strips, their horns bent down
  for (const dz of far ? [0] : [-0.17, 0.17]) {
    S.box(1.05, 0.045, 0.055, 0, head[1] + 0.025, head[2] + dz, KIND.GEAR, 0.7);
    for (const s of [1, -1]) S.bar([s * 0.52, head[1] + 0.025, head[2] + dz], [s * 0.74, head[1] - 0.11, head[2] + dz], 0.035, KIND.GEAR, 0.7);
  }
  if (!far) for (const s of [1, -1]) S.box(0.035, 0.035, 0.36, s * 0.3, head[1] - 0.02, head[2], KIND.GEAR, 0.8);
}

/** A car of the unit (CAR_TYPES); `far`: the plain one for the distance. Attributes: position, normal, uv, aPart */
export function carGeometry(type, { far = false } = {}) {
  const c = CARS[type], S = new Shell(), half = carLength(type) / 2, motor = type === 'motor';
  const zBack = -half, zFront = c.end ? JOINT : half;
  for (const s of [1, -1]) sideWall(S, type, s, zBack, zFront, far);
  // the roof: grey between red ends (an end car's red cap slants back over its driver's door)
  const RIM = 0.2;
  roofSpan(S, zBack, zFront, null);
  roofSpan(S, zBack, zBack + RIM, KIND.BODY);
  if (c.end) {
    roofSpan(S, zBack + RIM, 5.62, KIND.ROOF, zBack + RIM, 6.08);
    roofSpan(S, 5.62, zFront, KIND.BODY, 6.08, zFront);
    nose(S, far);
  } else {
    roofSpan(S, zBack + RIM, zFront - RIM, KIND.ROOF);
    roofSpan(S, zFront - RIM, zFront, KIND.BODY);
    endWall(S, zFront, 1);
  }
  endWall(S, zBack, -1);
  // the floor
  const floor = (y0, z0, y1, z1) => S.quad([-1.28, y0, z0], [1.28, y0, z0], [1.28, y1, z1], [-1.28, y1, z1], KIND.GEAR, { a: 0.5 });
  let zf = zBack;
  for (const [a, b] of far ? [] : cutouts(type)) { floor(WALL_FOOT, zf, WALL_FOOT, a); floor(WALL_FOOT, a, CUT, a); floor(CUT, a, CUT, b); floor(CUT, b, WALL_FOOT, b); zf = b; }
  floor(WALL_FOOT, zf, WALL_FOOT, zFront + (c.end ? 0.9 : 0));
  // the gangways: each car's half of the bellows, and a slightly smaller piece reaching into the other half (a curve opens a gap)
  for (const [z, dir] of c.end ? [[zBack, -1]] : [[zBack, -1], [zFront, 1]]) {
    const d = CAR_GAP / 2 + 0.02;
    S.box(2.34, 2.5, d, 0, 1.86, z + dir * d / 2, KIND.BELLOWS).box(1.9, 0.12, d, 0, 3.16, z + dir * d / 2, KIND.BELLOWS);
    S.box(2.2, 2.42, 0.4, 0, 1.86, z + dir * (d + 0.12), KIND.BELLOWS);
    if (!far) S.box(0.3, 0.16, d + 0.05, 0, 0.42, z + dir * d / 2, KIND.GEAR, 0.8); // (the short coupler)
  }
  const [b0, b1] = c.end ? BOGIES.end : BOGIES.mid, leadBase = c.end ? 2 : 1.8, r = 0.405, small = 0.3425;
  bogie(S, b0, c.end ? r : small, leadBase, motor, far);
  bogie(S, b1, motor ? r : small, motor ? 2 : 1.8, motor, far);
  if (motor) pantograph(S, -7.55, true, far);
  // the grey sill and what hangs under the floor between the bogies
  const g0 = b1 + 1.6, g1 = b0 - 1.6;
  if (motor) S.box(2.3, 0.2, 3.4, 0, 0.44, -0.6, KIND.GEAR, 1.2).box(2.2, 0.17, 2.1, 0, 0.45, g0 + 1.2, KIND.GEAR, 0.9).box(2.2, 0.17, 2.1, 0, 0.45, g1 - 1.2, KIND.GEAR, 0.9);
  else S.box(2.52, 0.13, g1 - g0, 0, 0.49, (g0 + g1) / 2, KIND.ROOF, 0.55);
  if (far) return S.geometry();

  if (c.end) { noseFittings(S); cabDoor(S); }
  if (motor) pantograph(S, 3.95, false, false);
  for (const s of [1, -1]) {
    const { panes, door } = sideOf(type, s), k = s > 0 ? 0 : 1;
    // the bar of a hopper window, the yellow line over the first class
    for (const p of panes) if (p.hopper) onSide(S, s, p.z0 + 0.05, p.z1 - 0.05, 2.25, 2.29, KIND.BLACK, {}, 0.008);
    if (c.first) for (const row of [panes.filter((p) => p.z1 < door[0]), panes.filter((p) => p.z0 > door[1])]) onSide(S, s, row[0].z0, row[row.length - 1].z1, 2.85, 2.905, KIND.YELLOW, {}, 0.004);
    // the door's step and its rubber frame
    S.box(0.1, 0.05, door[1] - door[0], s * 1.33, 0.5, (door[0] + door[1]) / 2, KIND.STEEL, 2.2);
    onSide(S, s, door[0] - 0.018, door[0], 0.55, 2.915, KIND.BLACK, {}, 0.004); onSide(S, s, door[1], door[1] + 0.018, 0.55, 2.915, KIND.BLACK, {}, 0.004);
    onSide(S, s, door[0] - 0.018, door[1] + 0.018, 2.9, 2.916, KIND.BLACK, {}, 0.004);
    // the lettering: emblem and name, the class by the door, the display, an end car's number
    letter(S, s, c.text, 1.33, 0.215, RECT.names[c.name]);
    for (const z of c.class[k]) letter(S, s, z, 2.63, 0.34, RECT[c.classNo]);
    const [d0, d1] = c.display;
    onSide(S, s, d0 - 0.05, d1 + 0.05, 1.27, 1.53, KIND.BLACK, {}, 0.003);
    onSide(S, s, d0 + 0.02, d1 - 0.02, 1.31, 1.49, KIND.DISPLAY, { uv: uvOf(RECT.display) }, 0.006);
    if (c.end) letter(S, s, 6.1, 1.86, 0.17, RECT.number, KIND.NUMBER);
    // the roof's covers and grilles (the motor car's carries the converters and the air conditioning all along)
    if (motor) {
      for (const [z0, z1, grille] of [[-5.1, -4.0], [-3.7, -2.75, 1], [-2.55, -1.95, 1], [-1.0, 0.25], [0.45, 1.45], [1.6, 2.6], [2.75, 3.85, 1]]) onRoofSlope(S, s, z0, z1, 0.18, 0.86, grille ? KIND.GRILLE : KIND.ROOF, grille ? 1 : 1.35);
      onRoofSlope(S, s, -8.8, -7.9, 0.18, 0.86, KIND.ROOF, 1.35);
      // the hatch by the gangway
      const h = s > 0 ? [-8.6, -7.95, 1.12, 2.62] : [-9.05, -7.75, 1.2, 2.2];
      for (const [z0, z1, y0, y1] of [[h[0], h[1], h[2], h[2] + 0.012], [h[0], h[1], h[3], h[3] + 0.012], [h[0], h[0] + 0.012, h[2], h[3]], [h[1], h[1] + 0.012, h[2], h[3]]]) onSide(S, s, z0, z1, y0, y1, KIND.BODY, { a: 0.45 }, 0.003);
    } else {
      const z = c.end ? -0.6 : 0.2;
      onRoofSlope(S, s, z - 0.75, z - 0.05, 0.4, 0.86, KIND.GRILLE, 1); onRoofSlope(S, s, z + 0.1, z + 0.6, 0.4, 0.86, KIND.GRILLE, 1);
    }
    // the seams: the nose's joint, the cover over each bogie
    if (c.end) onSide(S, s, JOINT - 0.012, JOINT, 0.55, WALL_TOP, KIND.BLACK, {}, 0.002);
  }
  return S.geometry();
}

// --- The material -----------------------------------------------------------------------------------------------------
// Signed distance to a convex polygon's edge (positive inside), its corners in order; nodes
function inside(p, corners) {
  let area = 0;
  corners.forEach(([x, y], i) => { const [u, v] = corners[(i + 1) % corners.length]; area += x * v - u * y; });
  let d = null;
  corners.forEach(([x, y], i) => {
    const [u, v] = corners[(i + 1) % corners.length], L = Math.hypot(u - x, v - y), k = Math.sign(area) / L;
    const e = p.y.sub(y).mul((u - x) * k).sub(p.x.sub(x).mul((v - y) * k));
    d = d ? d.min(e) : e;
  });
  return d;
}
const cover = (d) => { const w = fwidth(d).max(0.0015); return smoothstep(w.negate(), w, d); }; // 0 outside, 1 inside, a pixel's edge
const roundBox = (p, hw, hh, r) => { const q = p.abs().sub(vec2(hw, hh)).add(r); return q.max(0).length().add(q.x.max(q.y).min(0)).sub(r).negate(); };

let material = null;
/** The one material of all the cars. `destinations`: the texts of aTrain.x 0, 1, … (four at the most) */
export function capricornMaterial(destinations) {
  if (material) return material;
  const m = vehicleMaterial({ roughness: 0.3, metalness: 0 });
  m.name = 'RhB Capricorn';
  const P = positionGeometry, x = P.x, y = P.y, z = P.z, t = uv();
  const part = attribute('aPart', 'vec3'), train = attribute('aTrain', 'vec4');
  const is = (k) => step(part.x.sub(k).abs(), 0.5);
  const lead = train.y.mod(2), night = smoothstep(0.7, 1.45, cityUniforms.uInteriorGlow).max(step(1.5, train.y)), day = night.oneMinus();
  const map = letteringTexture(destinations);

  // -- the view into the car: the ray from the eye on through the pane, in the car's own frame
  const V = positionWorld.sub(cameraPosition), C = cos(train.w), N = sin(train.w);
  const ray = vec3(C.mul(V.x).sub(N.mul(V.z)), V.y, N.mul(V.x).add(C.mul(V.z)));
  const s = x.sign(), across = s.negate().mul(ray.x).max(ray.length().mul(0.06));
  const deep = (d) => vec2(z, y).add(ray.zy.div(across).mul(d)); // (z, y) where the ray is `d` metres in from the side
  const tall = step(0.7, part.z.abs()).mul(is(KIND.GLASS)).max(is(KIND.DOOR)), floorY = mix(float(0.96), float(0.45), tall);
  const seats = (q, shift) => {
    // rows of seats back to back, 1.76 m from one pair to the next: the backs with their headrests, the cushions
    const f = fract(q.x.add(shift).div(1.76)).sub(0.5).abs().mul(1.76), h = q.y.sub(floorY);
    const back = smoothstep(0.17, 0.14, f.sub(h.sub(0.45).max(0).mul(-0.06))).mul(smoothstep(1.22, 1.19, h)), cushion = smoothstep(0.62, 0.6, f).mul(smoothstep(0.47, 0.44, h));
    return vec2(back.max(cushion), back.mul(smoothstep(0.9, 0.94, h)));
  };
  const wall = deep(2.5), farPane = smoothstep(1.75, 1.78, wall.y).mul(smoothstep(2.78, 2.75, wall.y)).mul(smoothstep(0.05, 0.08, fract(wall.x.div(1.79)).sub(0.5).abs().mul(-1).add(0.5)));
  const lampRow = smoothstep(0.1, 0.0, deep(0.9).y.sub(3.0).abs());
  // (linear: the panels off-white, the seats black and dark blue; by day the far panes show the sky, at night nothing)
  const inner = (() => {
    let c = mix(vec3(0.3, 0.31, 0.31), vec3(0.1, 0.07, 0.05), smoothstep(1.3, 1.25, wall.y)).mul(mix(float(0.22), float(1), night));
    c = mix(c, mix(mix(vec3(0.16, 0.19, 0.17), vec3(0.42, 0.5, 0.58), smoothstep(2.1, 2.5, wall.y)), vec3(0.03, 0.034, 0.042), night), farPane);
    const a = seats(deep(1.95), 0.3), b = seats(deep(0.5), 0.0), lit = mix(float(0.35), float(1), night);
    c = mix(c, mix(vec3(0.03, 0.034, 0.045), vec3(0.16, 0.165, 0.175), a.y).mul(lit), a.x.mul(tall.mul(0.6).oneMinus()));
    c = mix(c, mix(vec3(0.02, 0.024, 0.035), vec3(0.13, 0.135, 0.145), b.y).mul(lit), b.x.mul(is(KIND.DOOR).oneMinus()));
    return c.add(vec3(2.6, 2.45, 2.2).mul(lampRow).mul(night));
  })();
  const tint = mix(float(0.2), float(0.42), night); // the glass is dark by day, the saloon bright by night

  // -- the livery
  const RED = vec3(0.44, 0.006, 0.0075), WHITE = vec3(0.68, 0.69, 0.7), BLACK = vec3(0.011, 0.012, 0.014);
  const line = cover(y.sub(0.885)).mul(cover(float(1.02).sub(y)));
  // (the unit's front: no line across the coupler's cover, the opening under it)
  const front = is(KIND.NOSE).mul(step(TIP - 0.7, z)), ax = x.abs();
  const body = mix(RED.mul(part.y).mul(mix(float(0.78), float(1), step(0.95, y))), WHITE, line.mul(front.mul(step(ax, 0.38)).oneMinus()).mul(is(KIND.BODY).max(is(KIND.NOSE))));

  // -- side panes: rounded in a black rubber, their inner corners black where the next pane follows
  const hw = part.y.abs(), hh = part.z.abs();
  const outer = cover(roundBox(t, hw, hh, 0.09)), inBand = mix(step(part.y, 0), step(part.z, 0), step(0, t.x)), pane = cover(roundBox(t, hw.sub(0.045), hh.sub(0.045), 0.06));
  // -- doors: two silver leaves, each a narrow tall window, the button on the right one
  const leaf = t.x.abs().sub(hw.mul(0.5)), doorPane = cover(roundBox(vec2(leaf, t.y.sub(0.07)), 0.155, 0.7, 0.03)), doorGap = cover(float(0.009).sub(t.x.abs())), doorRubber = cover(roundBox(vec2(leaf, t.y.sub(0.07)), 0.185, 0.73, 0.04));
  const button = cover(float(0.045).sub(vec2(t.x.abs().sub(0.075), t.y.add(0.42)).length()));

  // -- the nose: the flank's window, the lamps under the mask, the black opening for the coupler
  const flank = inside(vec2(z.sub(TIP), y), [[-1.77, 1.78], [-0.79, 1.74], [-0.72, 1.97], [-1.2, 2.82], [-1.77, 2.82]]);
  const flankGlass = is(KIND.FLANK).mul(cover(flank)), flankPane = is(KIND.FLANK).mul(cover(flank.sub(0.05)));
  const q = vec2(ax, y);
  const housing = front.mul(cover(inside(q, [[0.455, 1.53], [0.875, 1.585], [0.9, 1.84], [0.455, 1.69]])));
  const bandD = inside(q, [[0.48, 1.555], [0.85, 1.605], [0.872, 1.8], [0.48, 1.665]]), notch = inside(q, [[0.4, 1.605], [0.785, 1.66], [0.805, 1.9], [0.4, 1.9]]);
  const strip = front.mul(cover(bandD)).mul(cover(notch.negate())); // the L of small diodes: white ahead, red behind
  const along = ax.sub(0.525).div(0.0545), led = front.mul(step(-0.5, along)).mul(step(along, 4.5)).mul(cover(float(0.0245).sub(vec2(fract(along.add(0.5)).sub(0.5).mul(0.0545), y.sub(ax.sub(0.525).mul(0.235).add(1.648))).length())));
  const opening = front.mul(cover(inside(q, [[-1, 0], [0.62, 0], [0.52, 0.86], [-1, 0.86]])));

  // -- the mask: the windscreen, the destination above it, the third lamp and the unit's number at the top
  const mask = is(KIND.MASK), glassD = inside(q, [[-1, 1.89], [0.34, 1.89], [0.835, 2.03], [0.965, 2.96], [-1, 2.96]]), screen = mask.mul(cover(glassD)), rim = mask.mul(cover(glassD.add(0.016))).mul(screen.oneMinus());
  const destPane = mask.mul(cover(inside(q, [[-1, 3.07], [0.9, 3.07], [0.66, 3.41], [-1, 3.41]])));
  const topLamp = mask.mul(cover(inside(q, [[-1, 3.48], [0.2, 3.48], [0.15, 3.61], [-1, 3.61]])));
  const dots = smoothstep(0.42, 0.25, vec2(fract(x.div(0.034)).sub(0.5), fract(y.div(0.03)).sub(0.5)).length());
  const rect = (r, u, v, shift) => { const [u0, v0, u1, v1] = uvOf(r); return texture(map, vec2(mix(float(u0), float(u1), u.clamp(0, 1)), mix(float(v0), float(v1), v.clamp(0, 1)).sub(shift.mul(ROW / ATLAS[1])))); };
  const box = (u, v) => step(0, u).mul(step(u, 1)).mul(step(0, v)).mul(step(v, 1));
  const nu = x.sub(0.235).div(0.36), nv = y.sub(3.485).div(0.125), numberInk = mask.mul(box(nu, nv)).mul(rect(RECT.number, nu, nv, train.z).a);
  const du = x.div(1.0).add(0.5), dv = y.sub(3.13).div(0.2), destText = destPane.mul(box(du, dv)), destInk = rect(RECT.display, du, dv, train.x).rgb.mul(destText);
  // the cab behind the windscreen: the desk, the driver's seat (and at the leading end the driver), the wall behind
  const ahead = ray.z.negate().max(ray.length().mul(0.06)), cabAt = (at) => vec2(x, y).add(ray.xy.div(ahead).mul(z.sub(at).max(0)));
  const c1 = cabAt(TIP - 1.55), c2 = cabAt(TIP - 2.6), dial = cabAt(TIP - 0.75);
  const figure = cover(float(0.115).sub(vec2(c1.x, c1.y.sub(2.33).mul(0.86)).length())), chest = cover(roundBox(vec2(c1.x, c1.y.sub(1.75)), 0.24, 0.38, 0.16)), seat = cover(roundBox(vec2(c1.x, c1.y.sub(1.75)), 0.27, 0.42, 0.1)).max(cover(roundBox(vec2(c1.x, c1.y.sub(2.27)), 0.13, 0.14, 0.05)));
  const cab = (() => {
    const lit = mix(float(1), float(0.035), night);
    let c = mix(vec3(0.2, 0.21, 0.215), vec3(0.07, 0.09, 0.1), cover(roundBox(vec2(c2.x, c2.y.sub(2.1)), 0.36, 0.95, 0.03)));
    c = mix(c, vec3(0.018, 0.02, 0.026), seat);
    c = mix(c, vec3(0.05, 0.055, 0.09), chest.mul(lead));
    c = mix(c, vec3(0.3, 0.16, 0.1), figure.mul(lead));
    c = mix(c, vec3(0.06, 0.063, 0.068), cover(float(1.86).sub(dial.y)));
    return c.mul(lit).add(vec3(0.004, 0.012, 0.015).mul(cover(float(1.9).sub(dial.y))).mul(night).mul(lead));
  })();
  const flankView = (() => { const w = deep(1.2); return mix(vec3(0.09, 0.1, 0.105), vec3(0.02, 0.022, 0.03), cover(roundBox(vec2(w.x.sub(TIP - 1.55), w.y.sub(1.85)), 0.22, 0.5, 0.1))).mul(mix(float(1), float(0.05), night)); })();

  // -- decals and the plain parts
  const ink = texture(map, t), numberSide = texture(map, vec2(t.x, t.y.sub(train.z.mul(ROW / ATLAS[1])))), sideDest = texture(map, vec2(t.x, t.y.sub(train.x.mul(ROW / ATLAS[1])))).rgb;
  const pleat = smoothstep(0.12, 0.5, fract(z.mul(11)).sub(0.5).abs()), slat = smoothstep(0.2, 0.35, fract(z.mul(13)).sub(0.5).abs());

  // The colour, kind by kind
  let colour = body;
  colour = mix(colour, mix(mix(RED, BLACK, outer.max(inBand)), vec3(0.004), pane), is(KIND.GLASS));
  colour = mix(colour, mix(mix(mix(vec3(0.6, 0.61, 0.62), BLACK, doorRubber.max(doorGap)), vec3(0.004), doorPane), mix(vec3(0.04), vec3(0.1, 0.42, 0.08), step(0, t.y.add(0.42))), button), is(KIND.DOOR));
  colour = mix(colour, vec3(0.042, 0.045, 0.05).mul(part.y), is(KIND.GEAR));
  colour = mix(colour, vec3(0.27, 0.28, 0.295).mul(part.y), is(KIND.ROOF));
  colour = mix(colour, vec3(0.055, 0.057, 0.06).mul(pleat.mul(0.8).add(0.2)), is(KIND.BELLOWS));
  colour = mix(colour, vec3(0.17, 0.165, 0.16).mul(part.y), is(KIND.STEEL));
  colour = mix(colour, mix(vec3(0.05), vec3(0.27, 0.28, 0.295), slat), is(KIND.GRILLE));
  colour = mix(colour, vec3(0.8, 0.5, 0.02).mul(part.y), is(KIND.YELLOW));
  colour = mix(colour, BLACK, is(KIND.BLACK).max(mask).max(housing).max(flankGlass).max(opening));
  colour = mix(colour, vec3(0.004), screen.max(flankPane).max(destPane));
  colour = mix(colour, vec3(0.09), rim);
  colour = mix(colour, mix(vec3(0.3, 0.012, 0.01), vec3(0.55), lead.max(topLamp).max(led)), strip.max(topLamp.mul(dots)).mul(0.8).max(led));
  colour = mix(colour, mix(RED, ink.rgb, ink.a), is(KIND.DECAL));
  colour = mix(colour, mix(RED, vec3(0.85), numberSide.a), is(KIND.NUMBER));
  colour = mix(colour, vec3(0.85), numberInk);
  colour = mix(colour, vec3(0.004), is(KIND.DISPLAY));
  m.colorNode = colour;
  // What shines by itself: the saloon and the cab behind their panes, the displays, the lamps
  const lamps = mix(vec3(1, 0.0, 0.0).mul(strip).mul(mix(float(0.8), float(0.9), night)), vec3(1, 0.96, 0.88).mul(led.mul(9).add(strip.mul(dots.mul(1.2).add(0.8))).add(topLamp.mul(dots.mul(3).add(0.5)))), lead);
  m.emissiveNode = inner.mul(tint).mul(pane.mul(is(KIND.GLASS)).max(doorPane.mul(is(KIND.DOOR))))
    .add(cab.mul(screen).mul(mix(float(0.24), float(1), night))).add(flankView.mul(flankPane).mul(0.35))
    .add(sideDest.mul(is(KIND.DISPLAY)).mul(1.3)).add(destInk.mul(1.6)).add(lamps)
    .add(vec3(0.01, 0.011, 0.013).mul(destPane).mul(day));
  const glazed = pane.mul(is(KIND.GLASS)).max(doorPane.mul(is(KIND.DOOR))).max(mask).max(flankGlass).max(housing);
  m.roughnessNode = mix(mix(float(0.27), float(0.62), is(KIND.GEAR).max(is(KIND.BELLOWS)).max(is(KIND.ROOF).mul(0.7)).max(is(KIND.GRILLE)).max(is(KIND.STEEL)).max(opening)), float(0.06), glazed);
  m.metalnessNode = is(KIND.STEEL).mul(0.6).add(is(KIND.ROOF).mul(0.25));
  return (material = mirrorsSurround(m, { gloss: 1.9, hue: 0.25 }));
}

// --- The saloon from within ---------------------------------------------------------------------------------------------
// What a passenger sees in first person (js/cockpit.js, kind 'saloon'): the trailer they ride in, by the same panes and
// doors as its outside, in the frame of js/rhb.js seat() (SEAT_LIFT over the rails' level, the car's zero 0.17 m over it),
// +z the way the train runs. The outside shell is not seen from in here (its faces look outwards).
export const SEAT_LIFT = 0.9;
const LIFT = 0.17 - SEAT_LIFT, HIGH = 0.96, LOW = 0.45;
/** The spec of a trailer's saloon; `turned`: the car runs with its -z end first */
export function saloon(type, turned) {
  return { kind: 'saloon', key: `rhb-${type}${turned ? '-turned' : ''}`, type, turned, seat: [0.62, HIGH + 1.24 + LIFT, -MID_LENGTH / 2 + 2.35], topKmh: 60 };
}
export function buildSaloon(c, kit) {
  const S = new kit.Sculpt(), LIT = { lamp: kit.LAMP.SPARE }, W = 1.24, half = MID_LENGTH / 2 - 0.1, Y = (y) => y + LIFT;
  const WALL = 0xc9cfcd, PANEL = 0x9aa8a8, FLOOR = 0x3a3d42, SEAT = 0x1b1e25, HEAD = 0x8d9197, TRIM = 0x2a2d31, POLE = 0xe0ae10;
  const box = (w, h, l, x, y, z, colour, o = LIT) => S.box(w, h, l, x, Y(y), z, colour, o);
  const sides = [1, -1].map((s) => {
    const { panes, door } = sideOf(c.type, c.turned ? -s : s);
    const f = c.turned ? (p) => ({ ...p, z0: -p.z1, z1: -p.z0 }) : (p) => p;
    return { s, panes: panes.map(f).sort((a, b) => a.z0 - b.z0), door: c.turned ? [-door[1], -door[0]] : door };
  });
  // the low floor from the first tall pane to the last, a step up to the seats over the bogies at both ends
  const tall = sides.flatMap((q) => q.panes.filter((p) => p.tall)), lo = Math.min(...tall.map((p) => p.z0)) - 0.12, hi = Math.max(...tall.map((p) => p.z1)) + 0.12;
  box(2 * W, 0.04, hi - lo, 0, LOW - 0.02, (lo + hi) / 2, FLOOR);
  for (const [z0, z1] of [[-half, lo], [hi, half]]) box(2 * W, HIGH - LOW, z1 - z0, 0, (HIGH + LOW) / 2, (z0 + z1) / 2, FLOOR);
  // the ceiling with its two rows of lamps, the racks over the windows
  box(2 * W, 0.05, 2 * half, 0, 3.075, 0, WALL);
  for (const s of [1, -1]) {
    box(0.12, 0.012, 2 * half - 0.6, s * 0.42, 3.045, 0, 0xffffff, { lamp: kit.LAMP.ALWAYS });
    box(0.22, 0.025, 2 * half - 0.3, s * 1.1, 2.93, 0, HEAD);
  }
  for (const { s, panes, door } of sides) {
    const x = s * W, holes = [...panes, { z0: door[0], z1: door[1], door: true }].sort((a, b) => a.z0 - b.z0);
    box(0.05, 3.06 - 2.81, 2 * half, x, (3.06 + 2.81) / 2, 0, WALL);
    let z = -half;
    for (const h of holes) {
      if (h.z0 - z > 0.005) box(0.05, 2.81 - LOW, h.z0 - z, x, (2.81 + LOW) / 2, (h.z0 + z) / 2, h.z0 - z < 0.45 ? TRIM : WALL);
      z = h.z1;
      const zc = (h.z0 + h.z1) / 2, w = h.z1 - h.z0;
      if (h.door) {
        // two leaves, their tall panes
        for (const k of [-1, 1]) {
          const m = zc + (k * w) / 4;
          for (const e of [-1, 1]) box(0.05, 2.81 - LOW, w / 4 - 0.155, x, (2.81 + LOW) / 2, m + e * (w / 8 + 0.0775), PANEL);
          box(0.05, 0.61, 0.32, x, 0.755, m, PANEL); box(0.05, 0.4, 0.32, x, 2.62, m, PANEL);
        }
        for (const e of [h.z0 - 0.1, h.z1 + 0.1]) S.tube([s * 1.05, Y(LOW), e], [s * 1.05, Y(3.05), e], 0.017, POLE, 8, kit.LAMP.SPARE);
        continue;
      }
      const sill = h.tall ? TALL[0] : WINDOW[0];
      box(0.05, sill - LOW, w, x, (sill + LOW) / 2, zc, PANEL);
      box(0.09, 0.03, w, x - s * 0.02, sill, zc, HEAD);
      if (h.hopper) box(0.03, 0.045, w, x, 2.27, zc, TRIM);
    }
    if (half - z > 0.005) box(0.05, 2.81 - LOW, half - z, x, (2.81 + LOW) / 2, (half + z) / 2, WALL);
    // the seats two by two over the bogies, back to back, facing each other across a bay
    for (const [z0, z1] of [[-half, lo], [hi, half]]) {
      for (let at = z0 + 0.12; at < z1 - 0.4; at += 1.76) {
        for (const [dz, face] of [[0, 1], [1.62, -1]]) {
          const back = at + dz;
          if (back > z1 - 0.05) continue;
          for (const sx of [0.62, 1.0]) {
            box(0.4, 0.12, 0.44, s * sx, HIGH + 0.4, back + face * 0.27, SEAT);
            S.box(0.4, 0.62, 0.09, s * sx, Y(HIGH + 0.74), back + face * 0.05, SEAT, { rx: -face * 0.12, ...LIT });
            S.box(0.3, 0.2, 0.08, s * sx, Y(HIGH + 1.02), back + face * 0.02, HEAD, { rx: -face * 0.12, ...LIT });
          }
          box(0.7, 0.36, 0.3, s * 0.82, HIGH + 0.18, back + face * 0.22, TRIM);
        }
      }
    }
  }
  // the ends: the door to the gangway in its frame
  for (const e of [1, -1]) {
    for (const s of [1, -1]) box(W - 0.42, 3.06 - LOW, 0.05, s * (0.42 + (W - 0.42) / 2), (3.06 + LOW) / 2, e * half, WALL);
    box(0.84, 0.2, 0.05, 0, 2.97, e * half, WALL); box(0.84, 2.87 - HIGH, 0.03, 0, (2.87 + HIGH) / 2, e * (half + 0.02), 0x14181d);
    box(0.05, 0.5, 0.03, 0.34, 2.0, e * (half - 0.01), HEAD);
    box(0.62, 0.13, 0.04, 0, 2.97, e * (half - 0.03), 0x101214);
  }
  return { parts: [{ geometry: S.geometry() }] };
}

// --- The fleet --------------------------------------------------------------------------------------------------------
/**
 * The meshes of `count` units: per car type one InstancedMesh with everything on it and one for the distance. set()
 * places a car for this frame, flush() hands the frame over: { group: [meshes], set(type, matrix, train, near), begin(), flush() }.
 * A type with no car near (or none far) is not drawn at all; the spheres let the renderer leave out what is not in view.
 */
export function createCapricorns(count, destinations) {
  const m = capricornMaterial(destinations), sets = {}, meshes = [], one = new THREE.Sphere(new THREE.Vector3(), END_LENGTH / 2 + 1.5);
  for (const type of CAR_TYPES) {
    sets[type] = [false, true].map((far) => {
      const g = carGeometry(type, { far }), a = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aTrain', a);
      const mesh = new THREE.InstancedMesh(g, m, count);
      mesh.name = `RhB ${type}${far ? ' far' : ''}`;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.boundingSphere = new THREE.Sphere();
      mesh.count = 0;
      meshes.push(mesh);
      return mesh;
    });
  }
  return {
    meshes,
    begin() { for (const mesh of meshes) { mesh.count = 0; mesh.boundingSphere.makeEmpty(); } },
    /** `train`: [destination, leads + 2 in a tunnel, unit, heading of the car's +z] */
    set(type, matrix, train, near) {
      const mesh = sets[type][near ? 0 : 1], i = mesh.count++;
      mesh.setMatrixAt(i, matrix);
      mesh.geometry.attributes.aTrain.array.set(train, i * 4);
      one.center.setFromMatrixPosition(matrix);
      mesh.boundingSphere.union(one);
    },
    flush() { for (const mesh of meshes) if (mesh.count) { mesh.instanceMatrix.needsUpdate = true; mesh.geometry.attributes.aTrain.needsUpdate = true; } }
  };
}
