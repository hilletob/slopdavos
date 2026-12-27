// js/seehorn-gallery.js — the avalanche gallery Seehorn of the Rhaetian Railway above the Davosersee (2008; OSM way
// w957218559, 81 m), after the engineers' and the builders' photographs (DIAG Davoser Ingenieure, Vetsch Klosters), the
// aerial picture and the surface model: a closed wall on the hillside, on the valley side slender columns on a parapet,
// a flat slab standing out over them, earth and meadow on it, and at both portals wing walls that sweep down to the track.
//
// The terrain's grid runs the slope through all this: it is cut open along the gallery (js/terrain.js tunnelOpenRuns, the
// foot of the valley wall with it: lowerSeehornFoot), and the fill on the hillside, up to 7 m over that grid by the
// portals, is a surface of its own (FILL, from swissSURFACE3D), draped like the terrain and walked on (addLevelArea).
// js/tunnels.js draws it with the other tunnels; sides are metres right of the way's direction (Davos Dorf to Wolfgang),
// so the valley is on the left, negative.
import { getRhBTunnels, groundHeight, addLevelArea, clearFineGround, TERRAIN, PATH_BENCHES, ROAD_TOP } from './terrain.js';
import { GALLERY_FOOT, SEEHORN_GALLERY } from './tunnel-profile.js';

const G = {
  half: 3, wall: 0.4, sill: 2.3, under: 6.1, top: 6.65, kerb: 6.95, edge: -4.15, // (heights over the rails' bed)
  earth: 6.9, column: 2, grating: 3, wing: 10, low: 1.2, chunk: 64
};
const BACK = G.half + 0.55; // the outer face of the hillside wall: the fill begins there
// The fill's surface, m over 1558 m a.s.l. (swissSURFACE3D, the median of a square metre), at `ACROSS` m from the track
const ACROSS = [3.6, 5, 7, 9, 12, 15, 19, 24], STEP = 4, FIRST = -12;
const FILL = [
  [31.3, 30.8, 30.3, 28.9, 29.3, 29.8, 32.3, 32.5], [33.7, 33, 32.3, 31.8, 31, 30.2, 31.1, 32.3], [35, 34.9, 34.3, 33.5, 32.8, 32.2, 31.2, 32],
  [35.8, 35.7, 35.7, 35.3, 35, 34.3, 33.2, 32.2], [37.9, 37.7, 37.5, 37.3, 37.2, 36.4, 35.5, 34.7], [38.4, 38.8, 39.2, 39.2, 38.4, 38.2, 37.5, 37],
  [38.4, 38.9, 39.6, 40, 40.2, 39.5, 39.2, 38.9], [38.4, 38.9, 39.6, 40.2, 40.9, 41, 40.8, 40.5], [38.3, 38.3, 38.6, 39, 39.4, 39.8, 40.3, 41.3],
  [38.4, 38.3, 38.3, 38.3, 38.8, 39.1, 39.6, 40.2], [38.6, 38.6, 38.6, 38.5, 38.8, 39, 39.3, 39.8], [38.7, 38.7, 38.8, 38.7, 39.1, 39.2, 39.3, 39.7],
  [38.8, 38.8, 38.8, 38.8, 39.2, 39.3, 39.3, 39.7], [38.8, 38.8, 39, 39, 39.2, 39.4, 39.5, 39.8], [39, 39, 39, 39.1, 39.4, 39.5, 39.5, 39.8],
  [39, 39, 39.1, 39.3, 39.3, 39.6, 39.6, 40.3], [39.1, 39.1, 39.2, 39.3, 39.5, 39.5, 39.7, 40.3], [39.3, 39.3, 39.3, 39.3, 39.6, 39.7, 39.8, 40.3],
  [39.3, 39.3, 39.4, 39.5, 39.8, 40, 40.1, 40.7], [39.4, 39.5, 39.7, 39.8, 40.2, 40.4, 40.5, 41.2], [39.8, 40, 40.3, 40.8, 41.2, 41.8, 42.3, 42.7],
  [40.4, 40.7, 41.2, 41.8, 42.4, 42.9, 43.4, 44], [40.3, 40.5, 41, 41.5, 41.8, 42, 42.5, 43.2], [38.8, 38.8, 39, 39.3, 39.7, 40, 40.7, 42],
  [37, 37.3, 37.5, 38, 38.6, 39.1, 40.7, 43], [36.3, 36.5, 36.8, 37.2, 38.1, 38.8, 40.6, 42.5], [35.5, 35.7, 36.3, 37, 37.9, 38.7, 40.5, 42.9],
  [34.7, 35.5, 36.2, 36.8, 37.8, 39, 41.1, 43.3], [34.8, 35.5, 36.4, 37, 38.1, 39.4, 41.2, 43], [34.8, 35.5, 36.5, 37, 38.2, 39.6, 41.4, 43.6]
];
const LAST = FIRST + STEP * (FILL.length - 1);

let profile = null;
const gallery = () => profile || (profile = getRhBTunnels().find((t) => t.id === SEEHORN_GALLERY) || null);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** The place `s` m along the gallery (also a little beyond its ends), its direction eased over the bends of the way */
function frame(t, s) {
  const p = t.at(s), a = t.at(s - 3), b = t.at(s + 3), over = s < 0 ? s : s > t.length ? s - t.length : 0;
  const end = over ? t.at(over < 0 ? 0 : t.length) : null, dx = end ? end.dx : a.dx + b.dx, dz = end ? end.dz : a.dz + b.dz, d = Math.hypot(dx, dz);
  return { x: p.x + (over * dx) / d, z: p.z + (over * dz) / d, y: p.y, dx: dx / d, dz: dz / d, s };
}
const at = (p, side, up) => [p.x - p.dz * side, p.y + up, p.z + p.dx * side];
const groundAt = (p, side) => groundHeight(p.x - p.dz * side, p.z + p.dx * side);

/** The fill's height over the rails' bed at (s, side), side >= BACK; on the ground where that lies higher and at its edges */
function fillAt(t, p, side) {
  const s = p.s, L = t.length, i = clamp((s - FIRST) / STEP, 0, FILL.length - 1.001), r = Math.floor(i), f = i - r;
  let k = 0;
  while (k < ACROSS.length - 2 && ACROSS[k + 1] < side) k++;
  const g = clamp((side - ACROSS[k]) / (ACROSS[k + 1] - ACROSS[k]), 0, 1), row = (q) => FILL[q][k] + (FILL[q][k + 1] - FILL[q][k]) * g;
  const ground = groundAt(p, side), measured = row(r) + (row(r + 1) - row(r)) * f;
  let w = smooth(FIRST, FIRST + 4, s) * (1 - smooth(L + 12, LAST, s)) * (1 - smooth(19, 24, side));
  // (past the wing walls nothing holds the fill at the track: it slopes down to it)
  const past = Math.max(-G.wing - s, s - L - G.wing);
  if (past > -1) w *= Math.max(smooth(BACK, 6, side), smooth(1, -1, past));
  return Math.max(ground + 0.04, ground + (measured - ground) * w) - p.y;
}
const wingTop = (t, p, out) => Math.max(fillAt(t, p, BACK) + 0.12, G.low + (4.6 - G.low) * (1 - smooth(0, G.wing, out)));

/** The place of (x, z) along and beside the gallery, a little beyond its ends too, or null */
function locate(t, x, z, reach) {
  if (x < t.minX - reach || x > t.maxX + reach || z < t.minZ - reach || z > t.maxZ + reach) return null;
  const q = t.project(x, z, reach);
  if (!q) return null;
  let s = q.s;
  for (const end of [0, t.length]) if (Math.abs(s - end) < 0.01) { const p = t.at(end); s = end + (x - p.x) * p.dx + (z - p.z) * p.dz; }
  const p = frame(t, s);
  return { s, p, side: -(x - p.x) * p.dz + (z - p.z) * p.dx };
}

/** The surface over the gallery: its slab with the meadow, and the fill beside it */
function surface(t, x, z) {
  const q = locate(t, x, z, 45);
  if (!q) return NaN;
  return q.p.y + (q.side < BACK ? G.earth : Math.max(q.s >= 0 && q.s <= t.length && q.side < BACK + 0.3 ? G.earth : -Infinity, fillAt(t, q.p, q.side)));
}

/**
 * Lays the terrain's nodes along the valley wall at its foot (as js/tunnels.js lowerGalleryFeet does the Seegalerie's): the
 * grid's slope runs up to 5 m over the rails there. Down to the path along the wall, or 0.6 m under the rails.
 */
export function lowerSeehornFoot() {
  const t = gallery(), T = TERRAIN;
  if (!t) return 0;
  const reach = G.half + GALLERY_FOOT + 1, lower = [];
  for (let j = Math.floor((t.minZ - reach - T.minZ) / T.cell); j <= Math.ceil((t.maxZ + reach - T.minZ) / T.cell); j++) {
    for (let i = Math.floor((t.minX - reach - T.minX) / T.cell); i <= Math.ceil((t.maxX + reach - T.minX) / T.cell); i++) {
      const x = T.minX + i * T.cell, z = T.minZ + j * T.cell, q = locate(t, x, z, reach);
      if (!q || q.s < 6 || q.s > t.length - 6 || q.side > -(G.half - 1)) continue;
      const bench = PATH_BENCHES.heightAt(x, z, 2);
      lower.push([j * T.cols + i, Math.max(q.p.y - 0.6, bench === bench ? bench - 0.05 : -Infinity), x, z]);
    }
  }
  let lowered = 0;
  for (const [k, y, x, z] of lower) if (T.heights[k] > y) { T.heights[k] = y; lowered++; clearFineGround(x - 4.1, x + 4.1, z - 4.1, z + 4.1); }
  return lowered;
}

/** The surface over the gallery as a level one can walk on (js/terrain.js surfaceHeight), before the trees are planted */
export function layLid() {
  const t = gallery();
  if (!t) return;
  const near = [], far = [];
  for (let s = FIRST; s <= LAST; s += 2) {
    const p = frame(t, s), over = s >= 0 && s <= t.length;
    near.push(at(p, over ? G.edge : BACK, 0)); far.push(at(p, 24, 0));
  }
  addLevelArea([...near, ...far.reverse()].flatMap(([x, , z]) => [x, z]), (x, z) => surface(t, x, z));
}

/** What one runs into: the parapet, the hillside wall and the wings, as the controllers take them (js/controllers.js) */
export function seehornColliders() {
  const t = gallery(), out = [];
  if (!t) return out;
  const L = t.length, wall = (s0, s1, side, y0, y1) => {
    const a = frame(t, s0), b = frame(t, s1), [ax, , az] = at(a, side, 0), [bx, , bz] = at(b, side, 0), len = Math.hypot(bx - ax, bz - az);
    const cs = (bx - ax) / len, sn = -(bz - az) / len, hx = len / 2 + 0.05, hz = 0.25, cx = (ax + bx) / 2, cz = (az + bz) / 2;
    const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
    out.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: a.y + y0, minY: a.y + y0, maxY: Math.min(a.y, b.y) + y1, obb: { cx, cz, hx, hz, cs, sn } });
  };
  const n = Math.round(L / 6);
  for (let i = 0; i < n; i++) {
    wall((L * i) / n, (L * (i + 1)) / n, -(G.half + G.wall / 2), -2, G.under);
    wall((L * i) / n, (L * (i + 1)) / n, G.half + 0.3, -1, G.under);
  }
  for (const [from, dir] of [[0, -1], [L, 1]]) {
    wall(from, from + dir * 5, -(G.half + G.wall / 2), -2, G.low);
    for (let k = 0; k < 2; k++) wall(from + dir * k * 5, from + dir * (k + 1) * 5, G.half + 0.3, -1, wingTop(t, frame(t, from + dir * (k + 1) * 5), (k + 1) * 5));
  }
  return out;
}

/** Draws the gallery into js/tunnels.js' parts: concrete (`seehorn`), ballast and rails, the grass at its foot, the meadow over it */
export function addSeehornGallery(parts) {
  const t = gallery();
  if (!t) return;
  const L = t.length, out = parts.seehorn, quad = (o, a, b, c, d) => o.push(...a, ...b, ...c, ...a, ...c, ...d);
  const list = [];
  for (let i = 0, n = Math.round(L / 3); i <= n; i++) list.push((L * i) / n);
  const floorUp = ROAD_TOP / 2, inner = -G.half, outer = -(G.half + G.wall);
  // a wall between two faces, its top given at both ends
  const wall = (a, b, s0, s1, lowA, lowB, topA, topB) => {
    for (const s of [s0, s1]) quad(out, at(a, s, lowA), at(b, s, lowB), at(b, s, topB), at(a, s, topA));
    quad(out, at(a, s0, topA), at(b, s0, topB), at(b, s1, topB), at(a, s1, topA));
  };
  const endFace = (p, s0, s1, low, top) => quad(out, at(p, s0, low), at(p, s1, low), at(p, s1, top), at(p, s0, top));
  const slab = (a, b, s0, s1) => { for (const u of [G.under, G.top]) quad(out, at(a, s0, u), at(b, s0, u), at(b, s1, u), at(a, s1, u)); };
  // The foot's level over the rails: the path's bench, else the terrain at the cut's edge, eased along the wall
  const edge = G.half + 0.1 + GALLERY_FOOT, raw = list.map((s) => {
    const p = frame(t, s), [x, , z] = at(p, -(G.half + 3.5), 0), bench = PATH_BENCHES.heightAt(x, z, 2);
    return Math.min(0, (bench === bench ? bench - 0.05 : groundAt(p, -edge)) - p.y);
  });
  const foot = (i) => { let sum = 0, n = 0; for (let k = Math.max(0, i - 2); k <= Math.min(raw.length - 1, i + 2); k++) { sum += raw[k]; n++; } return sum / n + 0.03; };
  const footUp = (i, o) => (o < edge ? foot(i) : groundAt(frame(t, list[i]), -edge) - t.at(list[i]).y + 0.02);
  for (let i = 0; i + 1 < list.length; i++) {
    const a = frame(t, list[i]), b = frame(t, list[i + 1]), lowA = Math.min(0, foot(i)) - 0.6, lowB = Math.min(0, foot(i + 1)) - 0.6;
    quad(parts.ballastOut, at(a, -G.half, floorUp), at(a, G.half, floorUp), at(b, G.half, floorUp), at(b, -G.half, floorUp));
    for (const o of [-0.5, 0.5]) quad(parts.steel, at(a, o - 0.055, 0.14), at(a, o + 0.055, 0.14), at(b, o + 0.055, 0.14), at(b, o - 0.055, 0.14));
    wall(a, b, G.half, BACK, 0, 0, G.top, G.top);
    wall(a, b, inner, outer, lowA, lowB, G.sill, G.sill);
    // the slab, open over the track in the first metres (the grating there, below), and the kerb that holds the earth
    if (a.s < G.grating - 0.5 || b.s > L - G.grating + 0.5) { slab(a, b, G.edge, -1.3); slab(a, b, 1.3, BACK); } else slab(a, b, G.edge, BACK);
    wall(a, b, G.edge, G.edge + 0.35, G.under, G.under, G.kerb, G.kerb);
    const outs = [G.half + G.wall - 0.05, G.half + 4.6, edge];
    for (let k = 0; k < 2; k++) quad(parts.galleryFoot, at(a, -outs[k], footUp(i, outs[k])), at(b, -outs[k], footUp(i + 1, outs[k])), at(b, -outs[k + 1], footUp(i + 1, outs[k + 1])), at(a, -outs[k + 1], footUp(i, outs[k + 1])));
  }
  // the columns: narrow along the wall, rounded towards the valley and the track
  const cols = Math.round((L - 0.8) / G.column), ring = Array.from({ length: 8 }, (_, k) => [Math.cos((k + 0.5) * Math.PI / 4) * 0.17, Math.sin((k + 0.5) * Math.PI / 4) * 0.24]);
  for (let c = 0; c <= cols; c++) {
    const p = frame(t, 0.4 + ((L - 0.8) * c) / cols), stout = c === 0 || c === cols ? 1.45 : 1; // (the portals' own a little stouter)
    const corner = ([along, across], up) => { const [x, y, z] = at(p, (inner + outer) / 2 + across * (stout > 1 ? 1.1 : 1), up); return [x + p.dx * along * stout, y, z + p.dz * along * stout]; };
    ring.forEach((q, k) => { const r = ring[(k + 1) % 8]; quad(out, corner(q, G.sill), corner(r, G.sill), corner(r, G.under), corner(q, G.under)); });
  }
  for (const [end, dir] of [[0, -1], [L, 1]]) {
    const p = frame(t, end);
    // the portal's faces: the slab in two parts, the kerb's end, the bars of the grating between them
    endFace(p, G.edge, -1.3, G.under, G.kerb); endFace(p, 1.3, BACK, G.under, G.kerb);
    for (const s of [-1.3, 1.3]) { const q = frame(t, end - dir * G.grating); quad(out, at(p, s, G.under), at(q, s, G.under), at(q, s, G.top), at(p, s, G.top)); }
    { const q = frame(t, end - dir * G.grating); endFace(q, -1.3, 1.3, G.under, G.kerb); }
    for (let k = 0; k <= 7; k++) {
      const q0 = frame(t, end - dir * (0.05 + k * 0.4)), q1 = frame(t, end - dir * (0.13 + k * 0.4));
      quad(parts.steel, at(q0, -1.3, 6.5), at(q0, 1.3, 6.5), at(q1, 1.3, 6.5), at(q1, -1.3, 6.5));
      quad(parts.steel, at(q0, -1.3, 6.3), at(q0, 1.3, 6.3), at(q0, 1.3, 6.5), at(q0, -1.3, 6.5));
    }
    // the kerb along the portal: it holds the meadow's end
    { const q = frame(t, end - dir * 0.35); for (const [s0, s1] of [[G.edge, -1.3], [1.3, BACK]]) { quad(out, at(p, s0, G.kerb), at(p, s1, G.kerb), at(q, s1, G.kerb), at(q, s0, G.kerb)); endFace(q, s0, s1, G.top, G.kerb); } }
    // the wings: the hillside's sweeps down over G.wing m, the parapet's over 5 m
    const steps = 6;
    for (let k = 0; k < steps; k++) {
      const oa = (G.wing * k) / steps, ob = (G.wing * (k + 1)) / steps, a = frame(t, end + dir * oa), b = frame(t, end + dir * ob);
      wall(a, b, G.half, BACK, -0.4, -0.4, wingTop(t, a, oa), wingTop(t, b, ob));
    }
    const last = frame(t, end + dir * G.wing), low = frame(t, end + dir * 5);
    endFace(last, G.half, BACK, -0.4, wingTop(t, last, G.wing));
    wall(p, low, inner, outer, -1.2, -1.2, G.sill, G.low); endFace(low, inner, outer, -1.2, G.low);
    endFace(p, G.half, BACK, 0, G.top);
  }
  // The meadow: over the slab from the kerb to the hillside wall, then the fill out to where the terrain takes over (one
  // piece per terrain chunk, its image's; wound to face up)
  const span = G.chunk * TERRAIN.cell;
  const cover = (a, b, s0, s1, y) => {
    const key = `${Math.floor((a.x - TERRAIN.minX) / span)}/${Math.floor((a.z - TERRAIN.minZ) / span)}`;
    quad(parts.cover[key] || (parts.cover[key] = []), at(a, s1, y(a, s1)), at(b, s1, y(b, s1)), at(b, s0, y(b, s0)), at(a, s0, y(a, s0)));
  };
  const sides = [BACK, 5, 7, 9, 12, 15, 19, 24];
  const along = [...new Set([...list, ...Array.from({ length: Math.floor((LAST - FIRST) / 2) + 1 }, (_, i) => FIRST + 2 * i).filter((s) => s < -0.5 || s > L + 0.5)])].sort((p, q) => p - q);
  for (let i = 0; i + 1 < along.length; i++) {
    const a = frame(t, along[i]), b = frame(t, along[i + 1]);
    for (let k = 0; k + 1 < sides.length; k++) cover(a, b, sides[k], sides[k + 1], (p, s) => fillAt(t, p, s));
    if (a.s < -0.01 || b.s > L + 0.01) continue;
    const roof = (p, s) => (s > G.half ? Math.max(G.top + 0.03, Math.min(G.earth + 0.4, fillAt(t, p, BACK))) : G.earth);
    const open = a.s < G.grating - 0.5 || b.s > L - G.grating + 0.5;
    for (const [s0, s1] of open ? [[G.edge + 0.35, -1.3], [1.3, BACK]] : [[G.edge + 0.35, 0], [0, BACK]]) cover(a, b, s0, s1, roof);
    // (where the fill stands higher than the slab's earth: the step between them)
    quad(parts.galleryFoot, at(a, BACK, roof(a, BACK)), at(b, BACK, roof(b, BACK)), at(b, BACK, fillAt(t, b, BACK)), at(a, BACK, fillAt(t, a, BACK)));
  }
}
