import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, attribute, float, floor, fract, hash, mix, positionWorld, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  FOOTPRINTS, HALL, HALL_RING, JAKOBSHORN_BERG, bandsFor, bulgeChain, hallLocal, hallTop, hallWorld, isOpenEnd, offsetChain, onWall,
  outwardRing, part, partAt, pointInRing, stretchesOf, wallFrame
} from './jakobshorn-berg-data.js';

export { JAKOBSHORN_BERG };

// The Jakobshorn's summit station rebuilt by hand (js/jakobshorn-berg-data.js), standing in for its three
// swissBUILDINGS3D volumes, which the streamed tiles drew as white blocks with the town houses' windows: the cabin hall
// of the Jakobshornbahn's second section, a box in rust-brown sheet on pink legs open to the ropes in the north-west
// (the portal on its open end is js/bergbahnen.js'; the cabins run in between the platform and the walls), and the
// summit restaurant beside it in pink and cream: the drum at its south-west end with the restaurant's ring of windows
// out before its plinth, two storeys of small white-framed windows, the pink band with its sawtooth frieze, the glazed
// top storey and the pink parapet; the upper block in pale pink with the frieze under its roof, the black panels with
// the name over the south-east front, the cream east wing; the terrace on timber posts before the south-east front, the
// stone wall with its timber rail on the slope east of it, the short lattice masts with antennas and dishes on
// the roof. The walls' bands (plinth, storeys, frieze, glazed ribbons) are the data's; their colours ride on the walls'
// vertices, the windows are drawn by the wall's material from its uv (metres along the wall from its middle, metres up
// the floors' grid). Seven meshes: the plaster, the glass, the hall's sheet, the roofs, the trim (one vertex-coloured
// mesh), the lettering (one canvas atlas).

excludeBuildings(JAKOBSHORN_BERG.exclude);
// (the player's walls on the surveyed volumes and the hall as built, not on OSM's outlines: js/landmarks.js)
for (const [osm, rings] of Object.entries(FOOTPRINTS)) SURVEYED_FOOTPRINTS.set(osm, rings);

const STOREY = JAKOBSHORN_BERG.storey;
const BAY = 3.0; // a window's bay along a wall
// v of a wall: metres up the floors' grid (the scheme's `line` at 40 storeys); closed walls carry v − CLOSED, the
// frieze's bands metres up from their foot − FRIEZE
const UP = 40 * STOREY;
const CLOSED = 300 * STOREY;
const FRIEZE = 2 * CLOSED;
// A window in its storey (m up from the floor's foot) and its half width
const WIN = { lo: 0.95, hi: 2.35, half: 0.55 };

// --- Colours (linear) ----------------------------------------------------------------------------------------------------
const TONES = {
  pink: [0.44, 0.2, 0.23], pale: [0.54, 0.37, 0.37], cream: [0.6, 0.54, 0.43], white: [0.6, 0.59, 0.55], black: [0.022, 0.024, 0.027],
  interior: [0.06, 0.058, 0.058], shade: [0.16, 0.105, 0.11], stone: [0.19, 0.18, 0.17]
};
const C = {
  frame: [0.62, 0.62, 0.6], brownFrame: [0.11, 0.055, 0.028], dark: [0.05, 0.05, 0.055], steel: [0.13, 0.14, 0.15], concrete: [0.26, 0.25, 0.24],
  timber: [0.3, 0.16, 0.07], timberDark: [0.14, 0.075, 0.035], red: [0.5, 0.04, 0.03], white: [0.62, 0.62, 0.6], fascia: [0.09, 0.045, 0.025],
  rail: [0.35, 0.36, 0.37], door: [0.12, 0.06, 0.03]
};

// --- Materials -----------------------------------------------------------------------------------------------------------
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.26, 0.25, 0.24], 0.9);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the bands' colours on the vertices, a lit window per bay and floor at night,
    // js/landmark-buildings.js SIMPLE_SKINS)
    M.plaster = SIMPLE_SKINS.windowed([1, 1, 1], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.35, { bay: BAY, half: WIN.half });
    M.plaster.vertexColors = true;
    M.glass = SIMPLE_SKINS.glow([0.08, 0.1, 0.11], 0.15, 0.6, [1.0, 0.8, 0.55], 0.25);
    M.metal = SIMPLE_SKINS.plain([0.25, 0.09, 0.05], 0.55, 0.3);
    return M;
  }
  const U = uv().x, V = uv().y;
  const near = fade(60, 200), glow = nightGlow();
  // The plaster: the band's colour (the vertices'), the frieze's pink teeth, a small window per bay and floor in a white
  // frame with a post in its middle and a sill
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
    const tone = attribute('color', 'vec3');
    const { bay, bu, storey, half, open, rect, fv: up } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: WIN.half });
    // the sawtooth: teeth 0.6 m apart hanging 0.5 m from the band's top quarter (their mean far off)
    const isFrieze = step(V, -1.5 * CLOSED), fv = V.add(FRIEZE), tri = abs(fract(U.div(0.6)).sub(0.5)).mul(2);
    const tooth = smoothstep(-0.015, 0.015, fv.sub(tri.mul(0.5).add(0.05)));
    const teeth = mix(float(0.55), tooth, fade(40, 160)).mul(isFrieze);
    const wall = mix(tone, vec3(...TONES.pink), teeth).mul(worldNoise(0.35).mul(0.12).add(0.94));
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv: up, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi, sill: { half: WIN.half + 0.07, lo: WIN.lo - 0.08, hi: WIN.lo } });
    const win = sunk.win;
    const post = smoothstep(0.035, 0.02, abs(sunk.u)).mul(near);
    const pane = sunk.rect(WIN.half - 0.08, WIN.lo + 0.08, WIN.hi - 0.08).mul(open).mul(float(1).sub(post));
    const sill = sunk.flat(rect(WIN.half + 0.07, WIN.lo - 0.08, WIN.lo).mul(open).mul(near));
    const glassC = mix(vec3(0.025, 0.03, 0.036), vec3(0.08, 0.1, 0.115), worldNoise(0.07));
    let c = mix(wall, vec3(0.5, 0.5, 0.48), sill);
    c = mix(c, vec3(...C.frame), win);
    c = mix(c, glassC, pane);
    sunk.finish(m, c, vec3(0.5, 0.5, 0.48));
    m.roughnessNode = mix(float(0.9), float(0.12), pane);
    m.metalnessNode = pane.mul(0.5);
    // (the staff's rooms: lit here and there in the evening)
    m.emissiveNode = litWindow(bay, storey.add(half.mul(3.3)), 23, { share: 0.3, late: 0.08, tone: twoTones([1.0, 0.74, 0.44], [0.86, 0.9, 1.0], 0.85) }).mul(pane).mul(glow.mul(1.1));
    sunk.mirror(m, pane, bay);
    M.plaster = m;
  }
  // The glazed ribbons (the restaurant round the drum, the top storey): a post every 1.3 m, a rail at the foot, the head
  // and a transom, in the vertices' colour; shut at night: a faint glow behind the panes, a few lit
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.6 });
    const frameC = attribute('color', 'vec3');
    const cell = floor(U.div(1.3));
    const frame = smoothstep(0.465, 0.475, abs(fract(U.div(1.3)).sub(0.5))).max(step(V, 0.05)).max(step(0.95, V)).max(smoothstep(0.014, 0.006, abs(V.sub(0.8)))).mul(near.mul(0.8).add(0.2));
    const paneId = hash(cell.mul(13.1).add(floor(positionWorld.y.div(4)).mul(7.7)));
    m.colorNode = mix(mix(vec3(0.045, 0.06, 0.07), vec3(0.12, 0.15, 0.17), paneId), frameC, frame);
    m.roughnessNode = mix(float(0.1), float(0.6), frame);
    m.metalnessNode = mix(float(0.6), float(0.1), frame);
    const lit = litWindow(cell, floor(positionWorld.y.div(4)), 41, { share: 0.18, late: 0.04, tone: twoTones([1.0, 0.76, 0.48], [1.0, 0.86, 0.66], 0.5) });
    m.emissiveNode = vec3(1.0, 0.78, 0.5).mul(0.07).add(lit.mul(0.8)).mul(float(1).sub(frame)).mul(glow);
    M.glass = m;
  }
  // The hall's sheet: rust-brown, its ribs 0.25 m apart (gone by 28 m: no shimmer)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0.3 });
    const rib = smoothstep(0.36, 0.46, abs(fract(U.div(0.25)).sub(0.5))).mul(fade(8, 28));
    m.colorNode = mix(vec3(0.2, 0.072, 0.038), vec3(0.29, 0.105, 0.055), worldNoise(0.2)).mul(float(1).sub(rib.mul(0.3)));
    M.metal = m;
  }
  return M;
}

// --- The lettering and the leg's ornament: one canvas atlas ----------------------------------------------------
const ATLAS_SIZE = [1024, 256];
export const ATLAS = {
  name: [0, 0, 704, 144],
  diamonds: [864, 0, 40, 130]
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  cell('name', (w, h) => {
    g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = '600 112px Helvetica, Arial, sans-serif';
    g.fillText('jakobshorn', 12, h / 2 + 4, w - 24);
  });
  // the white diamonds stacked up the hall's pink legs
  cell('diamonds', (w, h) => {
    g.fillStyle = '#f2efea';
    for (let k = 0; k < 6; k++) {
      const y = 4 + k * ((h - 8) / 6), dy = (h - 8) / 6;
      g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w - 4, y + dy / 2); g.lineTo(w / 2, y + dy); g.lineTo(4, y + dy / 2); g.closePath(); g.fill();
    }
  });
  return canvasTexture(c);
}

// --- Geometry helpers ----------------------------------------------------------------------------------------------------
/** The highest ground along a wall's stretch, half a metre before it */
function groundAlong(F, from, to) {
  let hi = -Infinity;
  const n = Math.max(1, Math.ceil((to - from) / 1.5));
  for (let k = 0; k <= n; k++) {
    const g = groundHeight(...onWall(F, from + ((to - from) * k) / n, 0.5));
    if (Number.isFinite(g)) hi = Math.max(hi, g);
  }
  return hi;
}
/** A quad (four [x, y, z]) facing up (`up` true) or down, whichever way round its points come */
function level(B, bucket, pts, up, opt = {}, uvOf = (p) => [p[0], p[2]]) {
  const [a, b, , d] = pts;
  const ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]);
  const q = (ny > 0) === up ? pts : [pts[0], pts[3], pts[2], pts[1]];
  B.quad(bucket, ...q, q.map(uvOf), opt);
}
/** A level polygon ([x, z] ring) at y facing down: a ceiling, a soffit */
function ceiling(B, bucket, ring, y, colour) {
  const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const p = [ring[i], ring[j], ring[k]].map((q) => [q[0], y, q[1]]);
    const up = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) > 0;
    const t = up ? [p[0], p[2], p[1]] : p;
    B.tri(bucket, t[0], t[1], t[2], t.map((q) => [q[0], q[2]]), { colour });
  }
}
/** A ring clipped to the hall's frame dp ≥ d (Sutherland–Hodgman against one line) */
function clipHall(ring, d) {
  const out = [], f = (p) => hallLocal(...p).dp - d;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], fp = f(p), fq = f(q);
    if (fp >= 0) out.push(p);
    if ((fp >= 0) !== (fq >= 0)) { const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}
// A frame along the hall: u into it (south-east), n towards the south-west (o = −x of the hall's frame)
const hallFrame = (dp = 0, x = 0) => { const a = hallWorld(dp, x), u = HALL.e; return { a, u, n: [-u[1], u[0]], len: 1 }; };
// A frame on the plan: u east, n south
const planFrame = ([x, z]) => ({ a: [x, z], u: [1, 0], n: [0, 1], len: 1 });

// The bands of a wall's stretch as quads: closed plaster, the frieze, a storey's windows, a glazed ribbon
function wallBands(B, F, from, to, bands, line) {
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const len = to - from, mid = (from + to) / 2;
  for (const q of bands) {
    const { y0, y1 } = q, colour = TONES[q.tone] || C.frame;
    if (q.kind === 'glass') {
      B.quad('glass', P(from, y0), P(to, y0), P(to, y1), P(from, y1), [[from - mid, 0], [to - mid, 0], [to - mid, 1], [from - mid, 1]], { colour: q.tone === 'white' ? C.frame : C.brownFrame });
      continue;
    }
    if (q.kind === 'frieze') {
      B.quad('plaster', P(from, y0), P(to, y0), P(to, y1), P(from, y1), [[from, -FRIEZE], [to, -FRIEZE], [to, y1 - y0 - FRIEZE], [from, y1 - y0 - FRIEZE]], { colour });
      continue;
    }
    const windows = q.kind === 'windows' && len >= 2.1;
    const v = (y) => y - line + UP - (windows ? 0 : CLOSED);
    B.quad('plaster', P(from, y0), P(to, y0), P(to, y1), P(from, y1), [[from - mid, v(y0)], [to - mid, v(y0)], [to - mid, v(y1)], [from - mid, v(y1)]], { half: windows ? len / 2 : 0, colour });
  }
}

// --- The restaurant ------------------------------------------------------------------------------------------------------
// A volume: its walls in their bands from the base up to its roof, the roof over them
function buildPart(B, p) {
  const ring = outwardRing(p.ring), line = JAKOBSHORN_BERG.schemes[p.scheme].line;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    for (const st of stretchesOf(p, a, b)) wallBands(B, F, st.from, st.to, bandsFor(p, a, b, st.from, st.to, groundAlong(F, st.from, st.to)), line);
  }
  flatRoof(B, ring, p.top);
}

// The restaurant's ring out before the drum: glass in brown timber on a pink sill, the dark roof falling outwards over it, its
// ends closed; under it the plinth, where that reaches out so far, else the timber soffit and the struts
function buildBulge(B) {
  const G = JAKOBSHORN_BERG.bulge, chain = bulgeChain(), outer = offsetChain(chain, G.out), eave = offsetChain(chain, G.out + 0.35);
  const [g0, g1] = G.glass, n = chain.length - 1, first = Math.hypot(chain[0][0] - G.from[0], chain[0][1] - G.from[1]) < 0.06;
  const solid = (i) => (first ? i <= G.solid : n - i < G.solid); // (the wall from chain[i − 1] to chain[i])
  const V = (p, y) => [p[0], y, p[1]], shut = [0, 1, 1, 0].map(() => [0, -CLOSED]);
  let u = 0;
  for (let i = 1; i <= n; i++) {
    const a = chain[i - 1], b = chain[i], A = outer[i - 1], Bp = outer[i], l = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), foot = solid(i) ? JAKOBSHORN_BERG.base : G.y0;
    B.quad('glass', V(A, g0), V(Bp, g0), V(Bp, g1), V(A, g1), [[u, 0], [u + l, 0], [u + l, 1], [u, 1]], { colour: C.brownFrame });
    B.quad('plaster', V(A, foot), V(Bp, foot), V(Bp, g0), V(A, g0), shut, { colour: TONES.pink });
    B.quad('trim', V(A, g1), V(Bp, g1), V(Bp, G.ledge), V(A, G.ledge), undefined, { colour: C.brownFrame });
    // (the roof, 35 cm out over the glass, its edge and soffit)
    const E0 = eave[i - 1], E1 = eave[i], low = G.ledge - 0.05;
    level(B, 'roof', [V(a, G.top), V(b, G.top), V(E1, low), V(E0, low)], true);
    B.quad('trim', V(E0, low - 0.14), V(E1, low - 0.14), V(E1, low), V(E0, low), undefined, { colour: C.fascia });
    level(B, 'trim', [V(A, low - 0.14), V(Bp, low - 0.14), V(E1, low - 0.14), V(E0, low - 0.14)], false, { colour: C.fascia });
    if (!solid(i)) {
      level(B, 'trim', [V(a, G.y0), V(b, G.y0), V(Bp, G.y0), V(A, G.y0)], false, { colour: C.timber });
      const F = wallFrame(a, b), k = Math.max(1, Math.round(F.len / 2.2));
      for (let j = 0; j < k; j++) strut(B, F, ((j + 0.5) * F.len) / k, G.y0 - 2.6, G.out - 0.5, G.y0);
    }
    u += l;
  }
  // the ends, facing away from the ring's next point; where the plinth stops, its end wall
  const end = (p, q, next, y0, closed) => {
    const F = wallFrame(p, q), away = (next[0] - p[0]) * F.n[0] + (next[1] - p[1]) * F.n[1] > 0, top = (w) => (closed ?? (w === p ? G.top : G.ledge));
    const [s, t] = away ? [q, p] : [p, q];
    B.quad('plaster', V(s, y0), V(t, y0), V(t, top(t)), V(s, top(s)), shut, { colour: TONES.pink });
  };
  end(chain[0], outer[0], chain[1], solid(1) ? JAKOBSHORN_BERG.base : G.y0);
  end(chain[n], outer[n], chain[n - 1], solid(n) ? JAKOBSHORN_BERG.base : G.y0);
  const m = first ? G.solid : n - G.solid;
  end(chain[m], outer[m], chain[first ? m - 1 : m + 1], JAKOBSHORN_BERG.base, G.y0);
}
// A strut square to a wall: from the wall at y0 up to `out` m before it at y1
function strut(B, F, s, y0, out, y1) {
  const h = 0.09, P = (ds, o, y) => { const [x, z] = onWall(F, s + ds, o); return [x, y, z]; };
  for (const [d0, d1, dy] of [[-h, h, 0], [h, -h, 0.25]]) B.quad('trim', P(d0, 0, y0 + dy), P(d1, 0, y0 + dy), P(d1, out, y1 + dy), P(d0, out, y1 + dy), undefined, { colour: C.steel });
  for (const d of [-h, h]) { const q = [P(d, 0, y0), P(d, out, y1), P(d, out, y1 + 0.25), P(d, 0, y0 + 0.25)]; B.quad('trim', ...(d > 0 ? q.reverse() : q), undefined, { colour: C.steel }); }
}

// The black panels' name over the south-east front, the terrace before it, the door onto it
function buildFront(B, colliders) {
  const N = JAKOBSHORN_BERG.name, FN = wallFrame(N.a, N.b);
  B.decal(FN, N.from, N.from + N.w, 0.04, N.y0, N.y1, 'name');
  // the terrace: the deck, its posts, the rail round it, three red benches
  const T = JAKOBSHORN_BERG.deck, F = wallFrame(T.a, T.b), y = T.y;
  const D = JAKOBSHORN_BERG.door, FD = wallFrame(D.a, D.b);
  B.box('trim', FD, D.at - D.w / 2 - 0.1, D.at + D.w / 2 + 0.1, 0, 0.08, y, y + D.h + 0.1, C.frame);
  B.box('trim', FD, D.at - D.w / 2, D.at + D.w / 2, 0.08, 0.11, y, y + D.h, C.door);
  B.box('trim', F, T.from, T.to, 0, T.out, y - 0.3, y, C.timber);
  for (let k = 0; k < T.posts; k++) {
    const s = T.from + 0.3 + (k * (T.to - T.from - 0.6)) / (T.posts - 1);
    for (const o of [T.out - 0.25, T.out / 2]) { const g = groundHeight(...onWall(F, s, o)); if (g < y - 0.4) B.box('trim', F, s - 0.1, s + 0.1, o - 0.1, o + 0.1, g - 0.5, y - 0.3, C.timberDark); }
  }
  colliders.push(obb(onWall(F, T.from, T.out / 2), onWall(F, T.to, T.out / 2), T.out, 1000, y + T.rail));
  const rail = (s0, s1, o0, o1) => {
    B.box('trim', F, s0, s1, o0, o1, y + T.rail - 0.08, y + T.rail, C.timberDark);
    B.box('trim', F, s0, s1, o0, o1, y + 0.45, y + 0.52, C.timberDark);
  };
  rail(T.from, T.to, T.out - 0.08, T.out);
  rail(T.from, T.from + 0.08, 0, T.out);
  rail(T.to - 0.08, T.to, 0, T.out);
  for (let s = T.from; s <= T.to + 0.01; s += (T.to - T.from) / 8) B.box('trim', F, s - 0.05, s + 0.05, T.out - 0.09, T.out + 0.01, y, y + T.rail, C.timberDark);
  for (const s of T.benches) {
    B.box('trim', F, s - 0.8, s + 0.8, 0.45, 0.85, y + 0.42, y + 0.47, C.red);
    B.box('trim', F, s - 0.8, s + 0.8, 0.3, 0.36, y + 0.5, y + 0.85, C.red);
    for (const d of [-0.7, 0.7]) B.box('trim', F, s + d - 0.03, s + d + 0.03, 0.5, 0.8, y, y + 0.42, C.steel);
  }
}

// A rail round the main block's roof, on the walls not against the upper block or the hall
function buildRoofRail(B) {
  const p = part('main'), upper = part('upper'), R = JAKOBSHORN_BERG.railing, ring = outwardRing(p.ring), y = p.top;
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    if (F.len < 1) continue;
    const [x, z] = onWall(F, F.len / 2, 0.3);
    if (pointInRing(upper.ring, x, z) || pointInRing(HALL_RING, x, z)) continue;
    B.box('trim', F, 0, F.len, -0.2, -0.15, y + R.h - 0.05, y + R.h, C.rail);
    const n = Math.max(1, Math.round(F.len / R.step));
    for (let k = 0; k < n; k++) { const s = (k + 0.5) * (F.len / n); B.box('trim', F, s - 0.025, s + 0.025, -0.2, -0.15, y, y + R.h, C.rail); }
  }
}

// The masts on the upper block's roof and its head: four legs, a ring every 1.6 m, the antennas' panels and the dishes
function buildMasts(B) {
  for (const m of JAKOBSHORN_BERG.masts) {
    const top = partAt(...m.at).top, F = planFrame(m.at), w = m.w / 2, y1 = top + m.h;
    for (const [s, o] of [[-w, -w], [w, -w], [w, w], [-w, w]]) B.box('trim', F, s - 0.045, s + 0.045, o - 0.045, o + 0.045, top - 0.1, y1, C.steel);
    for (let y = top + 1.6; y < y1; y += 1.6) {
      B.box('trim', F, -w, w, -w - 0.025, -w + 0.025, y - 0.025, y + 0.025, C.steel);
      B.box('trim', F, -w, w, w - 0.025, w + 0.025, y - 0.025, y + 0.025, C.steel);
      B.box('trim', F, -w - 0.025, -w + 0.025, -w, w, y - 0.025, y + 0.025, C.steel);
      B.box('trim', F, w - 0.025, w + 0.025, -w, w, y - 0.025, y + 0.025, C.steel);
    }
    B.box('trim', F, -w - 0.3, w + 0.3, -w - 0.3, w + 0.3, top, top + 0.3, C.concrete, { top: 'roof' });
    B.box('trim', F, -0.03, 0.03, -0.03, 0.03, y1, y1 + 1.2, C.rail);
    if (!m.antennas) continue;
    // the antennas' panels near the top on three sides, two dishes lower down
    const y = y1 - 1.9;
    B.box('trim', F, -0.15, 0.15, -w - 0.2, -w - 0.08, y, y + 1.5, C.white);
    B.box('trim', F, w + 0.08, w + 0.2, -0.15, 0.15, y, y + 1.5, C.white);
    B.box('trim', F, -0.15, 0.15, w + 0.08, w + 0.2, y, y + 1.5, C.white);
    B.box('trim', F, -w - 0.35, -w - 0.1, -0.4, 0.4, top + 1.2, top + 2.0, C.white);
    B.box('trim', F, -0.4, 0.4, w + 0.1, w + 0.35, top + 2.2, top + 3.0, C.white);
  }
}

// The stone wall on the slope east of the east wing: up out of the ground, a timber rail on it
function buildRetainingWall(B, colliders) {
  const W = JAKOBSHORN_BERG.wall, t = W.thick / 2;
  const top = (p) => groundHeight(...p) + W.up, foot = (p) => groundHeight(...p) - W.down;
  for (let i = 1; i < W.pts.length; i++) {
    const a = W.pts[i - 1], b = W.pts[i], F = wallFrame(a, b);
    const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
    const ta = top(a), tb = top(b), fa = foot(a), fb = foot(b);
    const v = -CLOSED, uvs = [[0, v], [F.len, v], [F.len, v], [0, v]], opt = { colour: TONES.stone };
    B.quad('plaster', P(0, t, fa), P(F.len, t, fb), P(F.len, t, tb), P(0, t, ta), uvs, opt);
    B.quad('plaster', P(F.len, -t, fb), P(0, -t, fa), P(0, -t, ta), P(F.len, -t, tb), uvs, opt);
    B.quad('plaster', P(0, t, ta), P(F.len, t, tb), P(F.len, -t, tb), P(0, -t, ta), uvs, opt);
    if (i === 1) B.quad('plaster', P(0, -t, fa), P(0, t, fa), P(0, t, ta), P(0, -t, ta), uvs, opt);
    if (i === W.pts.length - 1) B.quad('plaster', P(F.len, t, fb), P(F.len, -t, fb), P(F.len, -t, tb), P(F.len, t, tb), uvs, opt);
    // the rail: a post every 1.5 m, two bars stepped between them
    const n = Math.max(1, Math.round(F.len / 1.5));
    for (let k = 0; k <= n; k++) {
      const s = (k * F.len) / n, y = ta + ((tb - ta) * k) / n;
      if (k > 0 || i === 1) B.box('trim', F, s - 0.06, s + 0.06, -0.06, 0.06, y, y + 1.0, C.timberDark);
      if (k < n) {
        const ym = ta + ((tb - ta) * (k + 0.5)) / n;
        for (const h of [0.45, 0.9]) B.box('trim', F, s, s + F.len / n, -0.05, 0.05, ym + h, ym + h + 0.1, C.timberDark);
      }
    }
    colliders.push(obb(a, b, W.thick, Math.min(fa, fb), Math.max(ta, tb) + 1.0));
  }
}

// --- The cabin hall ------------------------------------------------------------------------------------------------------
// Its walls (but the open end): the pink legs' wall up to the slab, the sheet over it to the roof's sloping edge, the
// dark inside of its two long walls; the roof falling to the eave over the open end and flat behind; the steel frames
// across it, the platform between the lanes, the legs with their ornament
function buildHall(B) {
  const ring = outwardRing(HALL_RING), base = JAKOBSHORN_BERG.base;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05 || isOpenEnd(a, b)) continue;
    const P = (s, y, o = 0) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
    const ta = hallTop(...a), tb = hallTop(...b), L = F.len;
    const closed = (y0, y1, tone) => B.quad('plaster', P(0, y0), P(L, y0), P(L, y1), P(0, y1), [[0, -CLOSED], [L, -CLOSED], [L, -CLOSED], [0, -CLOSED]], { colour: TONES[tone] });
    closed(base, HALL.slab, 'shade');
    closed(HALL.slab, HALL.clad, 'pink');
    B.quad('metal', P(0, HALL.clad), P(L, HALL.clad), P(L, tb), P(0, ta), [[0, HALL.clad], [L, HALL.clad], [L, tb], [0, ta]]);
    // (the long walls' inside, seen through the open end)
    const along = Math.abs(F.u[0] * HALL.e[0] + F.u[1] * HALL.e[1]) > 0.95 && Math.max(hallLocal(...a).dp, hallLocal(...b).dp) < 14;
    if (along) B.quad('trim', P(L, 999, -0.02), P(0, 999, -0.02), P(0, ta - 0.05, -0.02), P(L, tb - 0.05, -0.02), undefined, { colour: C.dark });
  }
  // the roof: the slope from the eave to the break, flat behind it; their undersides dark
  const W = (dp, x, y) => { const [X, Z] = hallWorld(dp, x); return [X, y, Z]; };
  const e0 = -HALL.eave, e1 = HALL.break, x0 = HALL.sw - 0.1, x1 = HALL.ne + 0.1;
  const slope = [W(e0, x0, HALL.low), W(e0, x1, HALL.low), W(e1, x1, HALL.top), W(e1, x0, HALL.top)];
  level(B, 'roof', slope, true);
  level(B, 'trim', slope.map((p) => [p[0], p[1] - 0.15, p[2]]), false, { colour: C.dark });
  const flat = clipHall(HALL_RING, HALL.break);
  flatRoof(B, flat, HALL.top);
  ceiling(B, 'trim', flat, HALL.top - 0.15, C.dark);
  // the fascia along the eave
  const FE = { a: hallWorld(e0, x0), u: HALL.across, n: [-HALL.across[1], HALL.across[0]], len: x1 - x0 };
  B.box('trim', FE, 0, x1 - x0, -0.12, 0, HALL.low - 0.4, HALL.low + 0.05, C.fascia);
  // the steel frames: a column inside the south-west wall, a beam across under the roof to the north-east wall
  const H = hallFrame();
  for (const dp of HALL.frames) {
    const y = hallTop(...hallWorld(dp - 0.15, 0)) - 0.2;
    B.box('trim', H, dp - 0.15, dp + 0.15, -HALL.sw - 0.33, -HALL.sw - 0.05, 999, y, C.steel);
    B.box('trim', H, dp - 0.15, dp + 0.15, -HALL.ne + 0.05, -HALL.sw - 0.05, y - 0.4, y, C.steel);
  }
  // the platform between the lanes at the cabins' floor
  const Pl = HALL.platform;
  B.box('trim', H, Pl.from, Pl.to, -Pl.x, Pl.x, 999, Pl.top, C.concrete);
  B.box('trim', H, Pl.from, Pl.to, -Pl.x, -Pl.x + 0.05, Pl.top, Pl.top + 1.0, C.rail);
  B.box('trim', H, Pl.from, Pl.to, Pl.x - 0.05, Pl.x, Pl.top, Pl.top + 1.0, C.rail);
  // the legs on the two long walls, out of the wall's foot, the white diamonds up their fronts
  for (const [side, x, list] of [[1, HALL.sw, HALL.legs.sw], [-1, HALL.ne, HALL.legs.ne]]) {
    for (const dp of list) {
      const a = hallWorld(dp, x), u = side > 0 ? HALL.e : [-HALL.e[0], -HALL.e[1]];
      const F = { a, u, n: [-u[1], u[0]], len: 1 };
      const g = groundHeight(...onWall(F, 0, 0.6));
      B.box('trim', F, -0.55, 0.55, 0, 0.4, g - 1.5, HALL.clad, TONES.pink);
      B.decal(F, -0.32, 0.32, 0.42, Math.max(g + 0.4, HALL.slab - 4.6), HALL.slab - 0.25, 'diamonds');
    }
  }
}

// A thin oriented box between two points (world x, z), `thick` m across, at world heights (baseY set)
function obb(a, b, thick, y0, y1) {
  const F = wallFrame(a, b), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, hx = F.len / 2, hz = thick / 2;
  const cs = F.u[0], sn = -F.u[1]; // (the box's long axis in the world: (cs, −sn), js/buildings.js)
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}

/**
 * Builds the Jakobshorn's summit station into `scene`. Returns { group, colliders }: the terrace's posts and the stone
 * wall, at world heights (baseY set, so liftColliders leaves them be); the walls of the volumes and the hall are
 * js/buildings.js', on the outlines registered above.
 */
export function buildJakobshornBerg(scene) {
  const root = new THREE.Group();
  root.name = 'Jakobshorn summit station';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'plaster', name: 'Jakobshorn summit' }), M = materials();
  const colliders = [];
  for (const p of JAKOBSHORN_BERG.parts) buildPart(B, p);
  buildBulge(B);
  buildFront(B, colliders);
  buildRoofRail(B);
  buildMasts(B);
  buildRetainingWall(B, colliders);
  buildHall(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('jakobshorn-berg', { group: root, colliders });
}
