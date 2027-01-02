import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, attribute, float, floor, fract, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { addLevelArea, groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { BERGBAHNEN } from './bergbahnen-data.js';
import { funicularTrack } from './funicular-track.js';
import { buildSnowFences } from './snow-fences.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  HOEHENWEG, DECK, FLOOR, coveredTo, cornerTop, deckRing, frontStretches, hallBoxes, HALL, inBox, isFront, onWall, outFrame,
  outwardRing, partById, roofPlane, stationHalls, restaurantOutline, segmentInBox, tablePlaces, wallFrame
} from './hoehenweg-data.js';
import { carveStation } from './parsenn-rooms.js';

export { HOEHENWEG };

// The Parsennbahn's middle station Höhenweg and the Restaurant Höhenweg rebuilt by hand (js/hoehenweg-data.js), standing
// in for their swissBUILDINGS3D volumes, which the streamed tiles drew as white blocks with the town houses' windows.
// The restaurant: its red-painted timber storey with white-framed windows over the sun deck, grey concrete under it
// towards the slope; on the deck before its front the timber kiosk with its serving hatch and the flap over it, the
// door up five steps under the black board "Herzlich Willkommen · HÖHENWEG", the wing's stair at the deck's south-east
// corner, the beer tables in rows, a timber hut by the west corner, the railing with glass panes round the deck's
// open edges and three flagpoles on its north-west edge. The station: white plaster under grey tiles, the row of small
// windows that climbs with the slope along its east side, the lower section's blue mouth under its gable, the bay window at
// the south end, the raised roof over the platforms with its glazed strip, dark timber in the north-east; the antenna mast in
// the meadow. The walls in one material (its four skins drawn from the walls' uv: metres along a wall from its middle;
// metres over y 600 plus a thousand per skin), the roofs, the deck, the trim (one vertex-coloured mesh), the glass panes
// and the lettering (one canvas atlas). The funicular's halls stay free: a wall crossing one starts above its ceiling, and
// the station's walls for the player keep out of them.

excludeBuildings(HOEHENWEG.exclude);
for (const id of HOEHENWEG.shops) SHOP_EXCLUSIONS.add(id);
// (the player's walls: the restaurant's on one outline round the deck, the wing and the restaurant; the station's are
// this module's own colliders, open where the tracks run in: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(HOEHENWEG.osm, [restaurantOutline()]);
SURVEYED_FOOTPRINTS.set(HOEHENWEG.station, []);

// --- The funicular's halls through the station -------------------------------------------------------------------------
const SECTIONS = ['Parsennbahn|2200', 'Parsennbahn|1160'];
const [LOWER, UPPER] = SECTIONS.map((id) => ({ id, pts: funicularTrack(BERGBAHNEN.funiculars.find((f) => f.id === id))[0] }));
/** The halls at Höhenweg and the boxes along them that stay free */
export const HALLS = stationHalls(LOWER, UPPER);
export const HALL_BOXES = hallBoxes(HALLS);

// --- The skins ---------------------------------------------------------------------------------------------------------
const Y0 = 600; // v's zero
const SKINS = ['timber', 'concrete', 'plaster', 'dark'];
const SK = HOEHENWEG.skins;
const RED = [0.36, 0.035, 0.028], CONCRETE = [0.24, 0.235, 0.22], PLASTER = [0.5, 0.49, 0.46], DARK = [0.085, 0.055, 0.038];

// v of a wall at height y: the desktop's skin index in the thousands; the phone's windowed skins count from the first
// floor's foot, closed walls far under it (no windows under v 0)
const vOf = (skin, y, windows) => {
  if (!QUALITY.simpleMaterials) return y - Y0 + SKINS.indexOf(skin) * 1000;
  return windows ? y - SK[skin].org : y - 5000;
};
const bucketOf = (skin) => (QUALITY.simpleMaterials ? skin : 'walls');

function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.135, 0.125, 0.12], 0.9);
  M.roofLight = SIMPLE_SKINS.snowRoof([0.42, 0.41, 0.385], 0.7);
  M.deck = SIMPLE_SKINS.snowRoof([0.27, 0.215, 0.165], 0.88); // (weathered boards: the aerial picture)
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  M.glass = SIMPLE_SKINS.plain([0.2, 0.26, 0.3], 0.08, 0.3, { transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit band per floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    const w = (rgb, s, rough, strength) => SIMPLE_SKINS.windowed(rgb, s.storey, s.lo / s.storey, s.hi / s.storey, rough, strength, { bay: s.bay, half: s.half });
    M.timber = w([0.32, 0.04, 0.032], SK.timber, 0.85, 0.3);
    M.concrete = w(CONCRETE, SK.concrete, 0.9, 0.3);
    M.plaster = w(PLASTER, SK.plaster, 0.9, 0.3);
    M.dark = w(DARK, SK.dark, 0.85, 0.3);
    return M;
  }
  const U = uv().x, V = uv().y, half = attribute('aHalf', 'float');
  const skin = floor(V.div(1000)), y = V.sub(skin.mul(1000));
  const isC = step(0.5, skin).mul(step(skin, 1.5)), isT = float(1).sub(step(0.5, skin)), isD = step(2.5, skin);
  // (a value per skin, in the order of SKINS)
  const bySkin = (v) => v.reduce((a, b, i) => (i ? mix(a, b, step(i - 0.5, skin)) : b));
  const pick = (k) => bySkin(SKINS.map((s) => float(SK[s][k]))), pick3 = (...v) => bySkin(v.map((c) => vec3(...c)));
  const near = fade(8, 28), mid = fade(60, 220);
  const glow = nightGlow();
  // the windows' grid: the bay (u from the wall's middle) and the storey over the skin's first floor
  const ST = pick('storey'), BAY = pick('bay'), WH = pick('half'), LO = pick('lo'), HI = pick('hi');
  const rel = y.sub(bySkin(SKINS.map((s) => float(SK[s].org - Y0))));
  const storey = floor(rel.div(ST)), fv = rel.sub(storey.mul(ST));
  const bay = floor(U.div(BAY).add(0.5)), bu = U.sub(bay.mul(BAY));
  const open = step(abs(bay.mul(BAY)).add(WH).add(0.4), half).mul(step(0, rel));
  // sunk into the wall (js/window-depth.js)
  const sunk = windowDepth({ bu, fv, open, half: WH, lo: LO, hi: HI });
  const win = sunk.win, pane = sunk.shape(0.08);
  // the timber windows: a post in the middle and a rail under the top light
  const bars = smoothstep(0.04, 0.025, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(HI.sub(0.55))))).mul(isT).mul(near);
  const glassOn = pane.mul(float(1).sub(bars));
  // The walls: red and dark boards (horizontal, a groove every 16 cm), board-marked concrete, plain plaster
  const groove = smoothstep(0.43, 0.5, abs(fract(y.div(0.16)).sub(0.5))).mul(near).mul(isT.add(isD)).mul(0.45);
  const marks = smoothstep(0.46, 0.5, abs(fract(y.div(0.5)).sub(0.5))).mul(near).mul(isC).mul(0.12);
  const base = pick3(RED, CONCRETE, PLASTER, DARK).mul(worldNoise(0.35).mul(0.16).add(0.92));
  const wall = base.mul(float(1).sub(groove).sub(marks)).mul(float(1).sub(smoothstep(0.05, 0.0, fv).mul(isC).mul(mid).mul(0.08)));
  const frame = pick3([0.56, 0.56, 0.54], [0.3, 0.3, 0.28], [0.4, 0.39, 0.36], [0.36, 0.33, 0.28]);
  const glass = mix(vec3(0.025, 0.032, 0.04), vec3(0.08, 0.1, 0.12), worldNoise(0.08));
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, metalness: 0 });
  sunk.finish(m, mix(mix(wall, frame, win), glass, glassOn));
  m.roughnessNode = mix(float(0.88), float(0.12), glassOn);
  m.metalnessNode = glassOn.mul(0.5);
  // At night: the restaurant shut (a faint glow behind the panes, a few lit), the station's rooms lit here and there
  const lit = litWindow(bay, storey.add(half.mul(3.3)).add(skin.mul(17)), 29, { share: 0.22, late: 0.06, tone: twoTones([1.0, 0.74, 0.44], [0.86, 0.9, 1.0], 0.75) });
  m.emissiveNode = lit.add(vec3(0.05, 0.035, 0.02)).mul(glassOn).mul(glow);
  sunk.mirror(m, glassOn, bay.add(storey.mul(7.3)));
  M.walls = m;
  return M;
}

// --- The lettering and the flags: one canvas atlas ------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 256];
export const ATLAS = {
  board: [0, 0, 640, 196],
  flagBlue: [656, 0, 180, 120],
  flagSwiss: [852, 0, 120, 120]
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  cell('board', (w, h) => {
    g.fillStyle = '#1b1c1f'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#4a4744'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    // the edelweiss over the greeting: white petals round a yellow heart (drawn simply, not the house's logo)
    const cx = 170, cy = 52;
    g.fillStyle = '#f4f1ea';
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      g.save(); g.translate(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 17, 6.5, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
    g.fillStyle = '#e9c64a'; g.beginPath(); g.arc(cx, cy, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f4f1ea'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 600 36px "Brush Script MT", "Snell Roundhand", Georgia, serif';
    g.fillText('Herzlich', cx - 10, 112, 300);
    g.fillText('Willkommen', cx + 10, 152, 300);
    // the name, a small Swiss cross over its end, the kind under it
    g.font = 'bold 64px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
    g.fillText('HÖHENWEG', 470, 104, 290);
    g.font = 'bold 22px "Arial Narrow", Arial, sans-serif';
    g.fillText('BERGRESTAURANT', 470, 150, 260);
    g.fillStyle = '#d5171c'; g.fillRect(590, 30, 30, 30);
    g.fillStyle = '#ffffff'; g.fillRect(602, 35, 6, 20); g.fillRect(595, 42, 20, 6);
  });
  cell('flagBlue', (w, h) => {
    g.fillStyle = '#1d3c8c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2f2f2'; g.fillRect(0, h * 0.78, w, h * 0.06);
  });
  cell('flagSwiss', (w, h) => {
    g.fillStyle = '#d5171c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.fillRect(w * 0.4, h * 0.19, w * 0.2, h * 0.62); g.fillRect(w * 0.19, h * 0.4, w * 0.62, h * 0.2);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  eave: [0.09, 0.09, 0.09], coping: [0.3, 0.3, 0.29], fascia: [0.11, 0.075, 0.05], plaster: PLASTER, blue: [0.12, 0.27, 0.4], frame: [0.42, 0.41, 0.38], pane: [0.045, 0.06, 0.075],
  timber: [0.3, 0.16, 0.07], darkTimber: [0.14, 0.075, 0.035],
  pine: [0.42, 0.27, 0.13], steel: [0.05, 0.05, 0.055], step: [0.3, 0.3, 0.29], door: [0.16, 0.03, 0.025], hatch: [0.02, 0.018, 0.016],
  board: [0.02, 0.02, 0.022], pole: [0.6, 0.6, 0.6], mast: [0.3, 0.31, 0.32], chimney: [0.17, 0.12, 0.095], panel: [0.62, 0.62, 0.6], fleece: [0.55, 0.5, 0.42]
};

// A box in a wall's frame whose foot and top slope along it (ya at s0, yb at s1); faces as Builder.box
function slopedBox(B, F, s0, s1, o0, o1, ya0, ya1, yb0, yb1, colour) {
  const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  const y0 = (s) => (s === s0 ? ya0 : yb0), y1 = (s) => (s === s0 ? ya1 : yb1), opt = { colour };
  const q = (a, b, c, d) => B.quad('trim', a, b, c, d, undefined, opt);
  q(P(s0, o1, y0(s0)), P(s1, o1, y0(s1)), P(s1, o1, y1(s1)), P(s0, o1, y1(s0)));
  q(P(s1, o0, y0(s1)), P(s0, o0, y0(s0)), P(s0, o0, y1(s0)), P(s1, o0, y1(s1)));
  q(P(s0, o0, y0(s0)), P(s0, o1, y0(s0)), P(s0, o1, y1(s0)), P(s0, o0, y1(s0)));
  q(P(s1, o1, y0(s1)), P(s1, o0, y0(s1)), P(s1, o0, y1(s1)), P(s1, o1, y1(s1)));
  q(P(s0, o1, y1(s0)), P(s1, o1, y1(s1)), P(s1, o0, y1(s1)), P(s0, o0, y1(s0)));
  q(P(s0, o0, y0(s0)), P(s1, o0, y0(s1)), P(s1, o1, y0(s1)), P(s0, o1, y0(s0)));
}

// A wall's face from y0 up to its top (ta at s0, tb at s1): a quad, or a triangle where it runs out at one end (a quad
// with two equal corners has no normal)
function face(B, bucket, F, s0, s1, y0, ta, tb, uvOf, half) {
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const ha = ta - y0, hb = tb - y0;
  if (ha < 0.01 && hb < 0.01) return;
  if (ha < 0.01) { B.tri(bucket, P(s0, y0), P(s1, y0), P(s1, tb), [uvOf(s0, y0), uvOf(s1, y0), uvOf(s1, tb)]); return; }
  if (hb < 0.01) { B.tri(bucket, P(s0, y0), P(s1, y0), P(s0, ta), [uvOf(s0, y0), uvOf(s1, y0), uvOf(s0, ta)]); return; }
  B.quad(bucket, P(s0, y0), P(s1, y0), P(s1, tb), P(s0, ta), [uvOf(s0, y0), uvOf(s1, y0), uvOf(s1, tb), uvOf(s0, ta)], { half });
}

/** The highest and the lowest ground before a wall from s0 to s1, half a metre out */
function groundAlong(F, s0, s1) {
  let hi = -Infinity, lo = Infinity;
  const n = Math.max(1, Math.ceil((s1 - s0) / 0.75));
  for (let k = 0; k <= n; k++) { const g = groundHeight(...onWall(F, s0 + ((s1 - s0) * k) / n, 0.5)); if (Number.isFinite(g)) { hi = Math.max(hi, g); lo = Math.min(lo, g); } }
  return { hi: Number.isFinite(hi) ? hi : 647, lo: Number.isFinite(lo) ? lo : 647 };
}
/** Where a skin's windows may start: the foot of the first storey whose sill lies over `above` */
function firstRow(skin, above) {
  const s = SK[skin];
  const k = Math.max(0, Math.ceil((above - s.org - s.lo) / s.storey));
  return s.org + k * s.storey;
}

/**
 * A wall of a part cut into pieces (0.5 m) by what stands before it: [{ s0, s1, foot }], the foot over a neighbour's roof
 * where one stands against it, over a funicular hall's ceiling where the wall crosses one; the
 * pieces under the wall's top only
 */
export function wallPieces(part, a, b) {
  const F = wallFrame(a, b), ta = cornerTop(part, a), tb = cornerTop(part, b);
  const { lo } = groundAlong(F, 0, F.len), base = lo - 1.0;
  const n = Math.max(1, Math.ceil(F.len / 0.5)), out = [];
  for (let k = 0; k < n; k++) {
    const s0 = (F.len * k) / n, s1 = (F.len * (k + 1)) / n, sm = (s0 + s1) / 2;
    let foot = Math.max(base, coveredTo(part, ...onWall(F, sm, 0.3)));
    const [x0, z0] = onWall(F, s0), [x1, z1] = onWall(F, s1);
    for (const box of HALL_BOXES) if (segmentInBox(box, x0, z0, x1, z1, 0.05)) foot = Math.max(foot, box.y1 + 0.03);
    const top = Math.min(ta + ((tb - ta) * s0) / F.len, ta + ((tb - ta) * s1) / F.len);
    if (foot > top - 0.05) continue;
    const last = out[out.length - 1];
    if (last && Math.abs(last.foot - foot) < 1e-6 && Math.abs(last.s1 - s0) < 1e-6) last.s1 = s1; else out.push({ s0, s1, foot });
  }
  return { F, ta, tb, base, pieces: out };
}

// A part: its walls (each piece in its skin: concrete under the deck's level on the restaurant, windows from the first
// storey over the ground before it, a closed plinth under them), the eave or the coping; its roof
function buildPart(B, part) {
  const ring = outwardRing(part.ring);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue;
    const { F, ta, tb, pieces } = wallPieces(part, a, b);
    const topAt = (s) => ta + ((tb - ta) * s) / F.len, mid = F.len / 2;
    const front = isFront(a, b);
    for (const p of pieces) {
      // (the front: closed behind the door and the kiosk)
      const stretches = front ? frontStretches(F.len).filter((st) => st.to > p.s0 && st.from < p.s1).map((st) => ({ ...st, from: Math.max(st.from, p.s0), to: Math.min(st.to, p.s1) }))
        : [{ from: p.s0, to: p.s1, windows: part.windows !== false && !part.closed?.some(([x, z]) => Math.hypot(a[0] - x, a[1] - z) < 0.06) }];
      for (const st of stretches) {
        const s0 = st.from, s1 = st.to;
        if (s1 - s0 < 0.01) continue;
        const layers = part.skin === 'timber' ? [['concrete', p.foot, DECK], ['timber', Math.max(p.foot, DECK), Infinity]] : [[part.skin, p.foot, Infinity]];
        for (const [skin, y0, y1] of layers) {
          if (y0 >= Math.max(topAt(s0), topAt(s1)) - 0.01 || y1 <= y0) continue;
          const t0 = Math.min(topAt(s0), y1), t1 = Math.min(topAt(s1), y1);
          // (the lowest windows over the highest ground before this stretch, or over the hall's ceiling)
          const above = Math.max(groundAlong(F, s0, s1).hi + 0.3, y0 + 0.3);
          const cut = st.windows ? Math.max(y0, skin === 'timber' ? DECK : firstRow(skin, above)) : Infinity;
          const half = front ? (st.to - st.from) / 2 : mid;
          const um = front ? (st.from + st.to) / 2 : mid;
          const uvc = (s, y) => [s - um, vOf(skin, y, false)], uvw = (s, y) => [s - um, vOf(skin, y, true)];
          face(B, bucketOf(skin), F, s0, s1, y0, Math.min(t0, cut), Math.min(t1, cut), uvc, 0);
          if (cut < Math.max(t0, t1)) face(B, bucketOf(skin), F, s0, s1, cut, Math.max(t0, cut), Math.max(t1, cut), uvw, half);
        }
        // the eave (the restaurant: a dark fascia over the wall; the station: a brown one) or the slab's coping
        const ya = topAt(s0), yb = topAt(s1);
        if (part.id === 'deck') {
          // (the deck's edge: a timber fascia under its boards)
          if (p.foot < Math.min(ya, yb) - 0.6) slopedBox(B, F, s0, s1, 0, 0.06, ya - 0.55, ya, yb - 0.55, yb, C.timber);
        } else if (part.skin === 'timber') {
          if (p.foot < Math.min(ya, yb) - 0.4) slopedBox(B, F, s0, s1, -0.1, 0.55, ya - 0.38, ya + 0.06, yb - 0.38, yb + 0.06, C.eave);
        } else if (part.skin === 'concrete') {
          if (p.foot < Math.min(ya, yb) - 0.3) slopedBox(B, F, s0, s1, -0.1, 0.12, ya - 0.22, ya + 0.08, yb - 0.22, yb + 0.08, C.coping);
        } else if (p.foot < Math.min(ya, yb) - 0.4) slopedBox(B, F, s0, s1, -0.1, 0.4, ya - 0.2, ya + 0.05, yb - 0.2, yb + 0.05, C.fascia);
      }
    }
  }
  const top = part.ring[0].length > 2 ? (q) => q[2] : part.top;
  flatRoof(B, part.ring, top, { bucket: part.id === 'deck' ? 'deck' : 'roof' });
}

// The restaurant's front on the deck: the door up five steps, the board over it, the kiosk with its hatch and flap, the
// railing on the kiosk's roof
function buildFront(B) {
  const Fr = HOEHENWEG.front, F = wallFrame(Fr.a, Fr.b), D = Fr.door, S = Fr.steps;
  B.box('trim', F, D.s - D.half, D.s + D.half, 0, 0.07, FLOOR, FLOOR + D.h, C.door);
  B.box('trim', F, D.s - D.half + 0.15, D.s + D.half - 0.15, 0.07, 0.09, FLOOR + 1.0, FLOOR + D.h - 0.15, C.hatch);
  B.box('trim', F, D.s - D.half - 0.1, D.s + D.half + 0.1, 0, 0.1, FLOOR + D.h, FLOOR + D.h + 0.12, C.darkTimber);
  const rise = (FLOOR - DECK) / S.n;
  for (let k = 0; k < S.n; k++) B.box('trim', F, D.s - S.half, D.s + S.half, 0, S.out - k * (S.out / S.n), DECK - 0.3, DECK + (k + 1) * rise, C.step);
  // the board on its post
  const Bd = Fr.board;
  B.box('trim', F, Bd.s0, Bd.s1, 0.04, 0.14, Bd.y0, Bd.y1, C.board);
  B.decal(F, Bd.s0 + 0.04, Bd.s1 - 0.04, 0.15, Bd.y0 + 0.04, Bd.y1 - 0.04, 'board');
  B.box('trim', F, Bd.s0 - 0.28, Bd.s0 - 0.08, 0.1, 0.3, DECK, Bd.y1 + 0.1, C.darkTimber);
  // the kiosk: weathered boards, a door, the hatch with its counter, the flap propped up over it
  const K = Fr.kiosk, o1 = K.depth, top = DECK + K.h;
  B.box('trim', F, K.s0, K.s1, 0, o1, DECK, top, C.timber);
  B.box('trim', F, K.s0 - 0.15, K.s1 + 0.15, 0, o1 + 0.3, top, top + 0.2, C.darkTimber, { top: 'roof' });
  B.box('trim', F, K.s0 + 0.6, K.s0 + 1.6, o1, o1 + 0.04, DECK, DECK + 2.1, C.darkTimber);
  const [h0, h1] = K.hatch;
  B.box('trim', F, h0, h1, o1, o1 + 0.03, DECK + 1.0, DECK + 2.45, C.hatch);
  B.box('trim', F, h0 - 0.05, h1 + 0.05, o1, o1 + 0.35, DECK + 0.98, DECK + 1.04, C.pine);
  {
    const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
    const a = P(h0, o1, DECK + 2.5), b = P(h1, o1, DECK + 2.5), c = P(h1, o1 + 1.3, DECK + 2.95), d = P(h0, o1 + 1.3, DECK + 2.95);
    B.quad('trim', a, b, c, d, undefined, { colour: C.pine }); // (its top, facing up and out)
    B.quad('trim', b, a, d, c, undefined, { colour: C.darkTimber }); // (its underside)
    for (const s of [h0 + 0.1, h1 - 0.1]) B.box('trim', F, s - 0.03, s + 0.03, o1 + 1.1, o1 + 1.16, DECK + 1.04, DECK + 2.9, C.darkTimber);
  }
  // the railing round the kiosk's roof
  for (let s = K.s0; s <= K.s1 + 0.01; s += (K.s1 - K.s0) / 5) B.box('trim', F, s - 0.06, s + 0.06, o1 + 0.1, o1 + 0.22, top + 0.2, top + 1.15, C.darkTimber);
  B.box('trim', F, K.s0, K.s1, o1 + 0.08, o1 + 0.24, top + 1.1, top + 1.22, C.darkTimber);
  B.box('trim', F, K.s0, K.s1, o1 + 0.12, o1 + 0.2, top + 0.6, top + 0.7, C.darkTimber);
}

// The wing's stair up from the deck along its north wall, a board parapet beside it, the door on the landing
function buildStair(B) {
  const wing = partById('wing'), A = wing.ring[0], Bp = wing.ring[3];
  const F = outFrame([A[0], A[1]], [Bp[0], Bp[1]], wing.ring), up = 2.4, n = 13, run = 4.2;
  // (rising towards the restaurant's corner: s grows from the deck's side)
  const s0 = F.len - 0.3 - run - 0.9, depth = 1.1;
  for (let k = 0; k < n; k++) {
    const sa = s0 + (run * k) / n;
    B.box('trim', F, sa, sa + run / n + 0.02, 0, depth, DECK + (up * k) / n, DECK + (up * (k + 1)) / n, C.timber);
  }
  B.box('trim', F, s0 + run, s0 + run + 0.9, 0, depth, DECK, DECK + up, C.timber);
  B.box('trim', F, s0 + run + 0.1, s0 + run + 0.8, -0.02, 0.05, DECK + up, DECK + up + 2.1, C.door);
  // the parapet: grey boards along the stair's open side, rising with it
  slopedBox(B, F, s0, s0 + run, depth, depth + 0.08, DECK, DECK + 1.0, DECK, DECK + up + 1.0, [0.36, 0.36, 0.34]);
  B.box('trim', F, s0 + run, s0 + run + 0.9, depth, depth + 0.08, DECK, DECK + up + 1.0, [0.36, 0.36, 0.34]);
}

// The deck: the railing round its open edges (timber posts and rail, glass panes), the timber hut by its west corner,
// the flags on its north-west edge, the beer tables
function buildDeck(B) {
  const ring = deckRing(), edges = [[1, 2], [2, 3], [3, 4]];
  for (const [i, j] of edges) {
    const F = outFrame(ring[i], ring[j], ring), y = DECK;
    const n = Math.max(1, Math.round(F.len / 2.0));
    for (let k = 0; k <= n; k++) { const s = 0.1 + ((F.len - 0.2) * k) / n; B.box('trim', F, s - 0.06, s + 0.06, -0.2, -0.08, y, y + 1.18, C.darkTimber); }
    B.box('trim', F, 0.05, F.len - 0.05, -0.24, -0.04, y + 1.12, y + 1.2, C.timber);
    const P = (s, yy) => { const [x, z] = onWall(F, s, -0.14); return [x, yy, z]; };
    B.quad('glass', P(0.1, y + 0.1), P(F.len - 0.1, y + 0.1), P(F.len - 0.1, y + 1.1), P(0.1, y + 1.1), [[0, 0], [F.len, 0], [F.len, 1], [0, 1]]);
  }
  // the hut
  const H = HOEHENWEG.hut, Fw = wallFrame(HOEHENWEG.front.a, HOEHENWEG.front.b);
  const Fh = { a: H.at, u: Fw.u, n: Fw.n, len: 1 };
  B.box('trim', Fh, -H.w / 2, H.w / 2, -H.d / 2, H.d / 2, DECK, DECK + H.h, C.timber);
  B.box('trim', Fh, -H.w / 2 - 0.3, H.w / 2 + 0.3, -H.d / 2 - 0.3, H.d / 2 + 0.3, DECK + H.h, DECK + H.h + 0.18, C.darkTimber, { top: 'roof' });
  B.box('trim', Fh, -0.5, 0.5, -H.d / 2 - 0.03, -H.d / 2, DECK, DECK + 2.0, C.darkTimber);
  B.box('trim', Fh, -1.2, 1.2, H.d / 2, H.d / 2 + 0.03, DECK + 1.0, DECK + 1.9, C.hatch);
  // the flags: a pole each, the flag out from it along the edge, both its sides
  const Fl = HOEHENWEG.flags, Fe = wallFrame(Fl.a, Fl.b);
  Fl.at.forEach((s, k) => {
    const y1 = DECK + Fl.pole, [px, pz] = onWall(Fe, s, -Fl.in);
    B.box('trim', { a: [px, pz], u: Fe.u, n: Fe.n, len: 1 }, -0.05, 0.05, -0.05, 0.05, DECK - 0.4, y1, C.pole);
    const front = { a: [px + Fe.u[0] * 0.06, pz + Fe.u[1] * 0.06], u: Fe.u, n: Fe.n };
    const back = { a: [px + Fe.u[0] * (0.06 + Fl.w), pz + Fe.u[1] * (0.06 + Fl.w)], u: [-Fe.u[0], -Fe.u[1]], n: [-Fe.n[0], -Fe.n[1]] };
    B.decal(front, 0, Fl.w, 0.01, y1 - Fl.h - 0.1, y1 - 0.1, Fl.kinds[k], { fly: 1 });
    B.decal(back, 0, Fl.w, 0.01, y1 - Fl.h - 0.1, y1 - 0.1, Fl.kinds[k], { fly: -1 });
  });
  // the beer tables: the top, two trestles, a bench each side (a fleece on some)
  tablePlaces().forEach((t, k) => {
    const F = { a: [t.x, t.z], u: [t.ux, t.uz], n: [-t.uz, t.ux], len: 1 }, L = HOEHENWEG.tables.length / 2;
    B.box('trim', F, -L, L, -0.3, 0.3, DECK + 0.72, DECK + 0.76, C.pine);
    for (const s of [-L + 0.25, L - 0.25]) for (const o of [-0.22, 0.22]) B.box('trim', F, s - 0.015, s + 0.015, o - 0.015, o + 0.015, DECK, DECK + 0.72, C.steel);
    for (const o of [-0.62, 0.62]) {
      B.box('trim', F, -L, L, o - 0.13, o + 0.13, DECK + 0.43, DECK + 0.47, (k + (o > 0 ? 1 : 0)) % 3 === 0 ? C.fleece : C.pine);
      for (const s of [-L + 0.25, L - 0.25]) B.box('trim', F, s - 0.015, s + 0.015, o - 0.015, o + 0.015, DECK, DECK + 0.43, C.steel);
    }
  });
}

// The lower section's mouth (HOEHENWEG.mouth): the blue lining from the hall's end out before the building, the plate beside
// it where the hall behind is wider, the gable over it
function mouthFrames() {
  const H = HALLS.find((h) => h.mouth), a = H.pts[0], b = H.pts.at(-1), L = Math.hypot(b.x - a.x, b.z - a.z), d = [(b.x - a.x) / L, (b.z - a.z) / L];
  // (`along`: s downhill from the hall, o to the left looking uphill; `across`: s to the right, o downhill)
  return { L, rise: b.y - a.y, y: b.y, along: { a: [b.x, b.z], u: [-d[0], -d[1]], n: [d[1], -d[0]], len: L }, across: { a: [b.x, b.z], u: [-d[1], d[0]], n: [-d[0], -d[1]], len: 1 } };
}
function buildMouth(B) {
  const { L, rise, y, along: F, across: X } = mouthFrames(), M = HOEHENWEG.mouth.half, h = HALL.height, yo = y - rise;
  for (const s of [-1, 1]) {
    const [o0, o1] = s < 0 ? [-M - 0.3, -M] : [M, M + 0.3];
    slopedBox(B, F, 0, L, o0, o1, y - 1, y + h, yo - 1, yo + h, C.blue);
    // (the surround at the front, leaning out at its foot)
    const P = (r, o, yy) => { const [x, z] = onWall(X, r * s, L + o); return [x, yy, z]; }, q = [P(M, 0.05, yo + h), P(M + 0.9, 0.05, yo + h), P(M + 1.3, 0.9, yo - 1), P(M, 0.9, yo - 1)];
    B.quad('trim', ...(s > 0 ? [q[3], q[2], q[1], q[0]] : q), undefined, { colour: C.blue });
    B.tri('trim', ...(s > 0 ? [P(M + 1.3, 0.9, yo - 1), P(M + 0.9, -0.6, yo - 1), P(M + 0.9, 0.05, yo + h)] : [P(M + 0.9, -0.6, yo - 1), P(M + 1.3, 0.9, yo - 1), P(M + 0.9, 0.05, yo + h)]), undefined, { colour: C.blue });
    B.tri('trim', ...(s > 0 ? [P(M, 0, yo - 1), P(M, 0.9, yo - 1), P(M, 0.05, yo + h)] : [P(M, 0.9, yo - 1), P(M, 0, yo - 1), P(M, 0.05, yo + h)]), undefined, { colour: C.blue });
  }
  slopedBox(B, F, 0, L, -M - 0.3, M + 0.3, y + h - 0.15, y + h + 0.1, yo + h - 0.15, yo + h + 0.1, C.blue);
  // (the hall behind is wider: its end beside the mouth)
  B.box('trim', X, M, 3.75, 0, 0.25, y - 0.7, y + h + 0.1, C.plaster);
  // the gable: a tiled saddle over the mouth, its white face, brown verges
  const ridge = yo + h + 2.3, eave = yo + h + 0.45, half = M + 1.5, o0 = L - 2.2, o1 = L + 0.9;
  const P = (r, o, yy) => { const [x, z] = onWall(X, r, o); return [x, yy, z]; };
  B.quad('trim', P(-half + 0.35, L + 0.06, yo + h), P(half - 0.35, L + 0.06, yo + h), P(half - 0.35, L + 0.06, eave), P(-half + 0.35, L + 0.06, eave), undefined, { colour: C.blue });
  B.tri('trim', P(-half + 0.35, L + 0.06, eave), P(half - 0.35, L + 0.06, eave), P(0, L + 0.06, ridge - 0.1), undefined, { colour: C.plaster });
  for (const s of [-1, 1]) {
    const q = [P(0, o0, ridge), P(0, o1, ridge), P(half * s, o1, eave), P(half * s, o0, eave)], up = s > 0 ? q : [...q].reverse();
    B.quad('roof', ...up);
    B.quad('trim', ...[...up].reverse().map(([a, b, c]) => [a, b - 0.14, c]), undefined, { colour: C.fascia });
    const v = [P(0, o1, ridge - 0.14), P(half * s, o1, eave - 0.14), P(half * s, o1, eave), P(0, o1, ridge)];
    B.quad('trim', ...(s > 0 ? v : [v[1], v[0], v[3], v[2]]), undefined, { colour: C.fascia });
  }
}

// The east side: the row of small windows climbing with the roof, the bay window at the south end, the raised roof's glazed strip
function buildEast(B) {
  const pane = (F, s, w, y0, y1, o) => {
    B.box('trim', F, s - w / 2 - 0.08, s + w / 2 + 0.08, o, o + 0.05, y0 - 0.08, y1 + 0.08, C.frame);
    for (const [a, b] of [[s - w / 2, s - 0.03], [s + 0.03, s + w / 2]]) for (const [c, e] of [[y0, (y0 + y1) / 2 - 0.02], [(y0 + y1) / 2 + 0.02, y1]]) B.box('trim', F, a, b, o + 0.05, o + 0.06, c, e, C.pane);
  };
  const entry = partById('entry'), [n, s] = entry.ring, F = outFrame([n[0], n[1]], [s[0], s[1]], entry.ring), roof = roofPlane(entry), count = 8;
  for (let k = 0; k < count; k++) {
    const at = 1.5 + (k * (F.len - 3)) / (count - 1), [x, z] = onWall(F, at), y1 = roof(x, z) - 1.0;
    if (y1 - 1.35 > groundHeight(...onWall(F, at, 0.5)) + 0.25) pane(F, at, 0.95, y1 - 1.25, y1, 0);
  }
  // the bay at the south end, hung on the wall over the slope
  const south = partById('south'), W = outFrame([south.ring[2][0], south.ring[2][1]], [south.ring[3][0], south.ring[3][1]], south.ring), y = south.ring[3][2] - 3.3;
  B.box('trim', W, 0.5, W.len - 0.5, 0, 1.3, y, y + 2.95, C.plaster);
  B.box('trim', W, 0.3, W.len - 0.3, 0, 1.6, y + 2.95, y + 3.12, C.fascia);
  B.box('trim', W, 1.0, W.len - 1.0, 1.3, 1.34, y + 0.95, y + 2.5, C.frame);
  for (let k = 0; k < 3; k++) { const a = 1.08 + (k * (W.len - 2.16)) / 3; B.box('trim', W, a + 0.03, a + (W.len - 2.16) / 3 - 0.03, 1.34, 1.35, y + 1.03, y + 2.42, C.pane); }
  // the glazed strip under the raised roof
  const top = partById('hall-top'), [, a, b] = top.ring, G = outFrame([a[0], a[1]], [b[0], b[1]], top.ring), tp = roofPlane(top), bays = 9, foot = 666.25;
  const yAt = (q) => tp(...onWall(G, q)) - 0.4;
  slopedBox(B, G, 0.25, G.len - 0.25, 0, 0.05, foot - 0.1, yAt(0.25) + 0.1, foot - 0.1, yAt(G.len - 0.25) + 0.1, C.frame);
  for (let k = 0; k < bays; k++) { const s0 = 0.35 + (k * (G.len - 0.7)) / bays, s1 = s0 + (G.len - 0.7) / bays - 0.1; slopedBox(B, G, s0, s1, 0.05, 0.06, foot, yAt(s0), foot, yAt(s1), C.pane); }
  // the chimneys on the restaurant's roof
  for (const at of HOEHENWEG.chimneys) {
    const K = { a: at, u: wallFrame(HOEHENWEG.front.a, HOEHENWEG.front.b).u, n: wallFrame(HOEHENWEG.front.a, HOEHENWEG.front.b).n, len: 1 }, y0 = partById('restaurant').top;
    B.box('trim', K, -0.45, 0.45, -0.4, 0.4, y0 - 0.1, y0 + 1.25, C.chimney);
    B.box('trim', K, -0.55, 0.55, -0.5, 0.5, y0 + 1.25, y0 + 1.37, C.coping, { top: 'roof' });
  }
}

// The antenna mast in the meadow: a steel tube getting slimmer upwards, dishes low on it, antenna panels half way up and at the top
function buildMast(B) {
  const { at: [x, z], h } = HOEHENWEG.mast, y = groundHeight(x, z), N = 8;
  const tube = (r0, r1, a, b) => {
    for (let k = 0; k < N; k++) {
      const c = [k, k + 1].map((i) => [Math.cos((i / N) * Math.PI * 2), Math.sin((i / N) * Math.PI * 2)]), P = (i, r, yy) => [x + c[i][0] * r, yy, z + c[i][1] * r];
      B.quad('trim', P(1, r0, a), P(0, r0, a), P(0, r1, b), P(1, r1, b), undefined, { colour: C.mast });
    }
  };
  tube(0.9, 0.9, y - 1, y + 0.35);
  tube(0.5, 0.36, y, y + h * 0.56);
  tube(0.24, 0.17, y + h * 0.56, y + h * 0.8);
  tube(0.1, 0.07, y + h * 0.8, y + h * 0.97);
  tube(0.03, 0.02, y + h * 0.97, y + h);
  const F = (k, n) => { const a = (k / n) * Math.PI * 2, d = [Math.cos(a), Math.sin(a)]; return { a: [x, z], u: [d[1], -d[0]], n: d, len: 1 }; };
  const box = (Q, ...v) => B.box('trim', Q, ...v);
  // (the dishes: a drum on an arm)
  [[0.16, 0, 0.45], [0.25, 2, 0.5], [0.26, 5, 0.5], [0.31, 1, 0.3], [0.35, 4, 0.35], [0.36, 7, 0.35]].forEach(([at, k, r]) => {
    const Q = F(k, 8), yy = y + h * at;
    box(Q, -0.04, 0.04, 0.3, 0.85, yy - 0.04, yy + 0.04, C.mast);
    box(Q, -r, r, 0.85, 1.15, yy - r * 0.45, yy + r * 0.45, C.panel);
    box(Q, -r * 0.45, r * 0.45, 0.85, 1.15, yy - r, yy + r, C.panel);
    box(Q, -r * 0.8, r * 0.8, 0.85, 1.15, yy - r * 0.8, yy + r * 0.8, C.panel);
  });
  // (the panels: three round the tube at two heights, three at the top; their arms)
  for (const [at, len, out] of [[0.58, 1.9, 0.75], [0.68, 1.9, 0.6], [0.93, 1.5, 0.35]]) for (let k = 0; k < 3; k++) {
    const Q = F(k + at, 3), yy = y + h * at;
    box(Q, -0.03, 0.03, 0.05, out, yy + 0.3, yy + 0.36, C.mast);
    box(Q, -0.03, 0.03, 0.05, out, yy + len - 0.36, yy + len - 0.3, C.mast);
    box(Q, -0.15, 0.15, out, out + 0.12, yy, yy + len, C.panel);
  }
  for (const k of [0, 1]) box(F(k, 2), -0.03, 0.03, 0, 2.2, y + h * 0.635, y + h * 0.635 + 0.06, C.mast);
}

// --- Colliders -------------------------------------------------------------------------------------------------------------
// An oriented box centred at (x, z), hx × hz half sizes along (cs, −sn) and across, from y0 to y1 (world heights)
function box(x, z, hx, hz, cs, sn, y0, y1) {
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: x - ex, maxX: x + ex, minZ: z - ez, maxZ: z + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx: x, cz: z, hx, hz, cs, sn } };
}
// A thin wall from s0 to s1 along frame F, `thick` across, reaching from `out` m before its line to `thick` behind that
function wallBox(F, s0, s1, y0, y1, thick = 0.4, out = 0) {
  const [x, z] = onWall(F, (s0 + s1) / 2, out - thick / 2);
  return box(x, z, (s1 - s0) / 2, thick / 2, F.u[0], -F.u[1], y0, y1);
}

/**
 * The colliders this module brings: the station's walls at the ground (open where the tracks run in), the halls' walls
 * (the player keeps to the hall and its platform), the deck's railing, the restaurant's and the wing's walls on the
 * deck, the kiosk and the hut
 */
export function ownColliders() {
  const out = [];
  const restaurantSide = new Set(['deck', 'restaurant', 'wing']);
  for (const part of HOEHENWEG.parts) {
    if (restaurantSide.has(part.id)) continue;
    const ring = outwardRing(part.ring), ta = (q) => cornerTop(part, q);
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 0.3) continue;
      const n = Math.max(1, Math.ceil(F.len / 0.5));
      let run = null;
      const ya = ta(ring[i]), yb = ta(ring[(i + 1) % ring.length]), slope = Math.abs(yb - ya) > 0.8, topAt = (s) => ya + ((yb - ya) * s) / F.len;
      // (nothing where the top lies level with the ground: the slab; a wall under a falling roof in pieces of 2.5 m)
      const flush = () => { if (run) { const { lo } = groundAlong(F, run[0], run[1]), top = Math.min(topAt(run[0]), topAt(run[1])); if (top > lo + 0.55) out.push(wallBox(F, run[0], run[1], lo - 1, top)); run = null; } };
      for (let k = 0; k < n; k++) {
        const s0 = (F.len * k) / n, s1 = (F.len * (k + 1)) / n, [x0, z0] = onWall(F, s0), [x1, z1] = onWall(F, s1);
        // (free at the ground before it: no other volume there, no hall or portal crossing)
        const free = coveredTo(part, ...onWall(F, (s0 + s1) / 2, 0.3)) === -Infinity && !HALL_BOXES.some((b) => segmentInBox(b, x0, z0, x1, z1, 0.25));
        if (run && slope && run[1] - run[0] > 2.4) flush();
        if (free) run = run ? [run[0], s1] : [s0, s1]; else flush();
      }
      flush();
    }
  }
  // the halls' walls, just behind the lining, and the end wall where it is closed
  for (const h of HALLS) {
    const P = h.pts;
    for (let k = 1; k < P.length; k++) {
      const A = P[k - 1], Bq = P[k], L = Math.hypot(Bq.x - A.x, Bq.z - A.z) || 1, ux = (Bq.x - A.x) / L, uz = (Bq.z - A.z) / L;
      const y0 = Math.min(A.y, Bq.y) - 0.5, y1 = Math.max(A.y, Bq.y) + HALL.height, mx = (A.x + Bq.x) / 2, mz = (A.z + Bq.z) / 2;
      for (const side of [-(h.left + 0.2), h.right + 0.2]) out.push(box(mx - uz * side, mz + ux * side, L / 2 + 0.05, 0.2, ux, -uz, y0, y1));
    }
    for (const [i, open] of [[0, h.open0], [P.length - 1, h.open1]]) {
      if (open) continue;
      const q = P[i], A = P[Math.max(0, i - 1)], Bq = P[Math.min(P.length - 1, i + 1)], L = Math.hypot(Bq.x - A.x, Bq.z - A.z) || 1;
      const ux = (Bq.x - A.x) / L, uz = (Bq.z - A.z) / L, sgn = i === 0 ? -1 : 1, mid = (h.right - h.left) / 2;
      // (across the track, 0.2 m beyond its end)
      out.push(box(q.x + ux * 0.2 * sgn - uz * mid, q.z + uz * 0.2 * sgn + ux * mid, 0.2, (h.left + h.right) / 2 + 0.2, ux, -uz, q.y - 0.5, q.y + HALL.height));
    }
  }
  // (beside the mouth, where the hall behind is wider; the mast)
  const Mo = mouthFrames();
  out.push(wallBox(Mo.across, HOEHENWEG.mouth.half, 3.75, Mo.y - 1, Mo.y + HALL.height, 0.25, 0.25));
  { const [x, z] = HOEHENWEG.mast.at, g = groundHeight(x, z); out.push(box(x, z, 0.6, 0.6, 1, 0, g - 1, g + HOEHENWEG.mast.h)); }
  // the deck: its railing, the restaurant's front and the wing's wall over it, the kiosk, the hut
  const ring = deckRing();
  for (const [i, j] of [[1, 2], [2, 3], [3, 4]]) { const F = outFrame(ring[i], ring[j], ring); out.push(wallBox(F, 0, F.len, DECK - 0.3, DECK + 1.2, 0.3, 0)); }
  // (the walls on the deck: their faces on the deck's edge, the box reaching back into the building)
  for (const [i, j] of [[0, 1], [4, 0]]) { const F = outFrame(ring[i], ring[j], ring); out.push(wallBox(F, 0, F.len, DECK - 0.3, partById('restaurant').top, 0.4, 0.4)); }
  const Fr = HOEHENWEG.front, F = wallFrame(Fr.a, Fr.b), K = Fr.kiosk;
  out.push(wallBox(F, K.s0, K.s1, DECK - 0.3, DECK + K.h, K.depth, K.depth));
  const H = HOEHENWEG.hut, [hx, hz] = H.at;
  out.push(box(hx, hz, H.w / 2, H.d / 2, F.u[0], -F.u[1], DECK - 0.3, DECK + H.h));
  return out;
}

/**
 * Builds the station and the restaurant into `scene`. Returns { group, colliders } (the restaurant's walls at the ground
 * are js/buildings.js' on the outline registered above; the deck is a level area one walks on)
 */
export function buildHoehenweg(scene) {
  const root = new THREE.Group();
  root.name = 'Höhenweg';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const walls = QUALITY.simpleMaterials ? SKINS : 'walls';
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls, name: 'Höhenweg' }), M = materials();
  for (const part of HOEHENWEG.parts) buildPart(B, part);
  buildFront(B);
  buildStair(B);
  buildDeck(B);
  buildMouth(B);
  buildEast(B);
  buildMast(B);
  flatRoof(B, HOEHENWEG.sheet.ring, HOEHENWEG.sheet.y, { bucket: 'roofLight' });
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  carveStation(root, 'hoehenweg'); // (the rooms one walks through: js/parsenn-rooms.js)
  scene.add(root);
  scene.add(buildSnowFences()); // (the three snow fences west of the track below the station: js/snow-fences.js)
  addLevelArea(deckRing().flat(), DECK);
  addLevelArea(partById('north-block').ring.flat(), partById('north-block').top);
  return settled('hoehenweg', { group: root, colliders: ownColliders() });
}

export { inBox };
