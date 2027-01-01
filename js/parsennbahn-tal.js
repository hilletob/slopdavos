import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, mix, positionWorld, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import { PARSENNBAHN_TAL, groundOutlines, isWall, onWall, outwardRing, plan, pointInRing, wallFrame, wallStretches } from './parsennbahn-tal-data.js';
import { carveStation } from './parsenn-rooms.js';

export { PARSENNBAHN_TAL };

// The Parsennbahn's valley station in Davos Dorf rebuilt by hand (js/parsennbahn-tal-data.js), standing in for its
// swissBUILDINGS3D volume and for the rough station js/landmark-buildings.js built after a night photograph; the look
// after the user's photographs of December 2026: the surveyed volumes, white over the ground floor and grey concrete
// above it on the main block, the windows in orange-red frames joined into ribbons, most blinds down (drawn by the
// wall's material from its uv: metres along the wall from its middle, metres up the floors' grid), the dark timber
// fascia along the roof's edge with a red post at every bay, the painted stripes over the first floor and the
// cantilevered band over the shops, the stair bay with its gable, picture and red window grid, the ski school, the red
// door, the sports shop and the deep entrance open under the overhang, "parsenn" and its star over the pavilion's
// entrance, the banner on its side, the blue flags on the roof, the funicular's concrete hall with its green ribbon
// window. The walls between two volumes stand only where one rises over the other (the funicular's cut runs under the
// hall and the west block: no wall reaches down into it). Five meshes: the walls, the roofs, the glass, the trim (one
// vertex-coloured mesh) and the decals (one canvas atlas).

const P = PARSENNBAHN_TAL;
excludeBuildings([P.exclude]);
// (the shop's name drawn on the front: no sign board of the shop layer before it)
for (const id of P.shops) SHOP_EXCLUSIONS.add(id);
// (the player's walls on the surveyed volumes, not on OSM's outline: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(P.osm, groundOutlines());

const BAY = 3.0; // a window's bay along a wall
const STOREY = P.storey;
// v of a wall: metres up the floors' grid, a floor's top at every multiple of STOREY (the part's `line` at 40 of them);
// closed walls carry v − CLOSED
const UP = 40 * STOREY;
const CLOSED = 300 * STOREY;
// A window in its storey (m up from the floor's foot) and its half width: wide panes as in the photographs, their red
// frames running on from bay to bay as a ribbon
const WIN = { lo: 0.8, hi: 2.35, half: 1.25 };
const PIECE = 2.5; // the longest piece of wall (its foot follows the ground or the roof before it piece by piece)

// --- The roofs and the ground along the walls ----------------------------------------------------------------------------
// A sloping roof's triangles (the ring triangulated, each with its corners' heights)
const slopes = new Map();
function slopeTris(part) {
  if (!slopes.has(part)) {
    const r = part.ring;
    slopes.set(part, THREE.ShapeUtils.triangulateShape(r.map(([x, z]) => new THREE.Vector2(x, z)), []).map((t) => t.map((i) => r[i])));
  }
  return slopes.get(part);
}
/** A part's roof height over a point (in or by its outline) */
export function roofAt(part, x, z) {
  if (part.top !== undefined) return part.top;
  let best = null, bd = Infinity;
  for (const [a, b, c] of slopeTris(part)) {
    const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    const l1 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (z - c[1])) / d, l2 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (z - c[1])) / d, l3 = 1 - l1 - l2;
    const y = l1 * a[2] + l2 * b[2] + l3 * c[2], out = Math.max(0, -l1, -l2, -l3);
    if (out < bd) { bd = out; best = y; }
  }
  return best;
}
/** The highest roof of another part over a point, or null (the walls between two volumes) */
function coverAt(x, z, self) {
  let y = null;
  for (const p of P.parts) if (p !== self && pointInRing(plan(p), x, z)) y = Math.max(y ?? -Infinity, roofAt(p, x, z));
  return y;
}
/** The highest ground along a wall from s0 to s1, half a metre before it */
function groundAlong(F, s0 = 0, s1 = F.len) {
  let hi = -Infinity;
  const n = Math.max(1, Math.ceil((s1 - s0) / 0.5));
  for (let k = 0; k <= n; k++) hi = Math.max(hi, groundHeight(...onWall(F, s0 + (s1 - s0) * k / n, 0.5)));
  return hi;
}
/** The lowest ground along a wall from s0 to s1 (its foot goes under it) */
function groundUnder(F, s0, s1) {
  let lo = Infinity;
  const n = Math.max(1, Math.ceil((s1 - s0) / 0.5));
  for (let k = 0; k <= n; k++) for (const o of [0.5, -0.3]) lo = Math.min(lo, groundHeight(...onWall(F, s0 + (s1 - s0) * k / n, o)));
  return lo;
}
/** The first floor's foot whose windows clear `y` by 0.3 m (the part's floors' grid from its `line`) */
const windowsFrom = (line, y) => line - Math.max(0, Math.floor((line - (y + 0.3 - WIN.lo)) / STOREY)) * STOREY;

const H = P.shop.hole;
const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/**
 * Where a wall of the main block stands open under the overhang at the deep entrance ([from, to] m along a → b), or
 * null: the Promenade front from the hole's start to its north end, the north-east end its first `deep` m from there
 */
export function holeOn(part, a, b) {
  if (part.id !== 'main') return null;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (isWall(P.shop, a, b)) return same(a, P.shop.a) ? [H.s[0], len] : [0, len - H.s[0]];
  if (isWall(P.end, a, b)) return same(a, P.end.a) ? [0, H.deep] : [len - H.deep, len];
  return null;
}

/**
 * The walls' pieces: { part, F (the wall's frame), s0, s1 (m along it), stretch ({ from, to, windows }), bottom: [y0, y1],
 * top: [y0, y1], covered (standing on another volume's roof), open (over the deep entrance) }. A wall's foot is half a
 * metre under the lowest ground before it (the funicular's cut lies little deeper under the west block), or, between
 * two volumes, on the lower one's roof; where the other is as high, there is no wall; over the deep entrance, at the
 * overhang's soffit.
 */
export function wallPieces() {
  const out = [];
  for (const part of P.parts) {
    const ring = outwardRing(part.ring);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
      if (F.len < 0.05) continue;
      const tA = part.top ?? a[2], tB = part.top ?? b[2], topAt = (s) => tA + (tB - tA) * (s / F.len);
      const hole = holeOn(part, a, b);
      for (const stretch of wallStretches(a, b, part.skin === 'windowed')) {
        const n = Math.max(1, Math.ceil((stretch.to - stretch.from) / PIECE));
        const cuts = [];
        for (let k = 0; k <= n; k++) cuts.push(stretch.from + (stretch.to - stretch.from) * k / n);
        if (hole) for (const c of hole) if (c > stretch.from + 0.05 && c < stretch.to - 0.05 && cuts.every((q) => Math.abs(q - c) > 0.05)) cuts.push(c);
        cuts.sort((p, q) => p - q);
        for (let k = 1; k < cuts.length; k++) {
          const s0 = cuts[k - 1], s1 = cuts[k];
          const probe = (s) => coverAt(...onWall(F, Math.min(F.len - 0.1, Math.max(0.1, s)), 0.3), part);
          const c0 = probe(s0), c1 = probe(s1), top = [topAt(s0), topAt(s1)];
          const covered = c0 !== null && c1 !== null;
          const open = !!hole && (s0 + s1) / 2 > hole[0] && (s0 + s1) / 2 < hole[1];
          let bottom;
          if (covered) bottom = [Math.min(c0, top[0]), Math.min(c1, top[1])];
          else if (open) bottom = [H.top, H.top];
          else { const g = groundUnder(F, s0, s1) - 0.5; bottom = [g, g]; }
          if (bottom[0] >= top[0] - 0.02 && bottom[1] >= top[1] - 0.02) continue;
          out.push({ part, F, a, b, s0, s1, stretch, bottom, top, covered, open });
        }
      }
    }
  }
  return out;
}

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const PLASTER = [0.6, 0.6, 0.58], RED = [0.66, 0.1, 0.03];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.26, 0.25, 0.24], 0.92);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit band per floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.plaster = SIMPLE_SKINS.windowed([0.44, 0.44, 0.43], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.35, { bay: BAY, half: WIN.half });
    M.glass = SIMPLE_SKINS.glow([0.09, 0.11, 0.12], 0.15, 0.6, [1.0, 0.84, 0.62], 0.15);
    return M;
  }
  const U = uv().x, V = uv().y, Y = positionWorld.y;
  const near = fade(140, 420), fine = fade(25, 80), slats = fade(8, 28);
  const glow = nightGlow();
  // White plaster on the ground floor and the closed walls, grey concrete over the band on the windowed walls and on the
  // funicular's hall (its walls carry v − 2 CLOSED); a wide window per bay and floor, its orange-red frame running on to
  // the next as a ribbon, a post in its middle, a light sill under it; a dark roller blind down in most
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: WIN.half });
    // sunk into the wall, one band (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: BAY / 2, lo: WIN.lo, hi: WIN.hi, ribbon: BAY, sill: { half: 1e3, lo: WIN.lo - 0.08, hi: WIN.lo } });
    const ribbon = sunk.win;
    const post = smoothstep(0.06, 0.045, abs(sunk.u)).mul(near);
    const pane = sunk.rect(WIN.half, WIN.lo + 0.1, WIN.hi - 0.1).mul(float(1).sub(post)).mul(open);
    const sill = sunk.flat(rect(BAY / 2, WIN.lo - 0.08, WIN.lo).mul(open).mul(near));
    const stain = rect(WIN.half, WIN.lo - 0.7, WIN.lo - 0.08, 0.2).mul(open).mul(0.05);
    const concrete = step(V, -1.5 * CLOSED).max(step(-1, V).mul(step(P.balcony.top, Y)));
    const white = mix(vec3(0.55, 0.55, 0.53), vec3(...PLASTER).mul(1.05), worldNoise(0.3));
    const grey = mix(vec3(0.29, 0.29, 0.28), vec3(0.38, 0.38, 0.365), worldNoise(0.45));
    const wall = mix(white, grey, concrete).mul(float(1).sub(stain)).mul(float(1).sub(smoothstep(0.03, 0.012, fv).mul(fine).mul(0.05)));
    const id = hash(bay.add(sunk.over).mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
    const drawn = step(0.22, id).mul(mix(float(0.5), float(1), step(0.5, id)));
    const span = WIN.hi - WIN.lo - 0.2;
    const blind = step(float(WIN.hi - 0.1).sub(drawn.mul(span)), sunk.v).mul(pane);
    const slat = float(1).sub(step(0.5, fract(sunk.v.mul(14))).mul(slats).mul(0.25));
    const glassC = mix(vec3(0.02, 0.026, 0.032), vec3(0.07, 0.09, 0.105), worldNoise(0.07));
    let c = mix(wall, vec3(0.5, 0.5, 0.48), sill);
    c = mix(c, vec3(...RED), ribbon);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.1, 0.11, 0.125).mul(slat), blind);
    sunk.finish(m, c, vec3(0.5, 0.5, 0.48));
    const shiny = pane.mul(float(1).sub(blind));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.55);
    // (offices and staff rooms: a few lit in the evening, fewer towards midnight; a glow round a blind's edges)
    m.emissiveNode = litWindow(bay.add(sunk.over), storey.add(half.mul(3.3)), 23, { share: 0.3, late: 0.08, tone: twoTones([1.0, 0.8, 0.52], [0.86, 0.9, 1.0], 0.75) }).mul(pane).mul(mix(float(1), float(0.25), blind)).mul(glow.mul(1.1));
    sunk.mirror(m, shiny, id);
    M.plaster = m;
  }
  // The shops' and the entrance's glazing: dark frames every 1.6 m, a transom 2.6 m up; at night the shops are shut, a
  // faint glow behind the panes and a few lit
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.8 });
    const mu = abs(fract(U.div(1.6)).sub(0.5)), transom = smoothstep(0.05, 0.03, abs(V.sub(2.6)));
    const frame = smoothstep(0.46, 0.475, mu).max(transom).mul(near.mul(0.85).add(0.15));
    const paneId = hash(floor(U.div(1.6)).mul(13.1).add(step(2.6, V).mul(7.3)));
    m.colorNode = mix(mix(vec3(0.06, 0.08, 0.09), vec3(0.14, 0.17, 0.18), paneId), vec3(0.11, 0.12, 0.13), frame);
    m.roughnessNode = mix(float(0.1), float(0.6), frame);
    m.metalnessNode = mix(float(0.8), float(0.2), frame);
    const lit = float(0.1).add(step(0.82, paneId).mul(0.5));
    m.emissiveNode = vec3(1.0, 0.86, 0.66).mul(float(1).sub(frame)).mul(lit).mul(glow);
    M.glass = m;
  }
  return M;
}

// --- The lettering, the pictures and the flags: one canvas atlas ------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  parsenn: [0, 0, 480, 156], // over the pavilion's entrance (4.6 × 1.5 m)
  school: [0, 164, 640, 96], // the ski school's lettering (8 × 1.2 m)
  sport: [0, 268, 640, 54], // the sports shop's (6.4 × 0.53 m)
  stripesL: [0, 330, 640, 40], // the painted stripes flat on the front's south end
  stripesR: [0, 378, 640, 40], // ... and along the cantilevered band
  flag: [656, 0, 112, 352], // a flag (1.15 × 3.6 m)
  grid: [656, 360, 112, 72], // the stair bay's red window grid (2.6 × 1.65 m)
  panel: [776, 0, 248, 248], // the banner on the pavilion's side (6 × 6.2 m)
  gable: [776, 256, 248, 184] // the picture in the stair bay's gable (3.2 × 2.35 m)
};
const NAVY = '#1f2f5c', SLATE = '#3b4250', FLAG = '#2f4f8e', FRAME = '#c8341c';

// A five-pointed star (centre x, y, outer radius r)
function star(g, x, y, r, fill) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.42 : r;
    g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.closePath(); g.fillStyle = fill; g.fill();
}
// A filled polygon
function poly(g, pts, fill) {
  g.beginPath();
  for (const [x, y] of pts) g.lineTo(x, y);
  g.closePath(); g.fillStyle = fill; g.fill();
}
// The painted stripes from the top of a cell down (fractions of its height); `dip` [x0, x1] (fractions of its width):
// there they sweep down off the band, none after it
const STRIPES = [[0, 0.1, '#3f6fb4'], [0.1, 0.3, '#f2f2ee'], [0.3, 0.6, '#a9c9e6'], [0.6, 0.7, '#f2f2ee'], [0.7, 0.79, '#e2c445'], [0.79, 1, '#c3d9ec']];
function stripes(g, w, h, dip) {
  const end = dip ? dip[1] * w : w;
  const off = (x) => (!dip || x < dip[0] * w ? 0 : ((x - dip[0] * w) / (end - dip[0] * w)) * h * 1.05);
  for (const [t0, t1, c] of STRIPES) {
    const xs = [];
    for (let k = 0; k <= 64; k++) xs.push(end * k / 64);
    poly(g, [...xs.map((x) => [x, t0 * h + off(x)]), ...xs.reverse().map((x) => [x, t1 * h + off(x)])], c);
  }
}

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textBaseline = 'middle';
  // "parsenn" over the pavilion's entrance in dark slate, the star (blue over yellow) over its start
  cell('parsenn', (w, h) => {
    star(g, 66, 50, 46, '#f2c318');
    star(g, 60, 44, 40, '#2a55b8');
    g.font = 'bold 96px Helvetica, Arial, sans-serif'; g.textAlign = 'left'; g.fillStyle = SLATE;
    g.fillText('parsenn', 100, h - 52, w - 110);
  });
  // the ski school: its badge (a white cross in a red disc in a white ring), the name in two lines
  cell('school', (w, h) => {
    g.beginPath(); g.arc(42, h / 2, 38, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
    g.beginPath(); g.arc(42, h / 2, 32, 0, Math.PI * 2); g.fillStyle = '#d52b1e'; g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(36, h / 2 - 20, 12, 40); g.fillRect(22, h / 2 - 6, 40, 12);
    g.textAlign = 'center'; g.fillStyle = NAVY; g.font = 'bold 38px Helvetica, Arial, sans-serif';
    g.fillText('SCHWEIZER', 370, 26, 520);
    g.fillText('SCHNEESPORTSCHULE DAVOS', 370, 70, 530);
  });
  // the sports shop: a red mark, the chain's name in blue, the shop's after it in navy
  cell('sport', (w, h) => {
    poly(g, [[4, 10], [40, 10], [22, h - 10]], '#d52b1e');
    g.textAlign = 'left'; g.font = 'italic bold 44px Helvetica, Arial, sans-serif'; g.fillStyle = '#1f4fae';
    g.fillText('INTERSPORT', 46, h / 2 + 2, 270);
    g.font = 'bold 40px Helvetica, Arial, sans-serif'; g.fillStyle = NAVY;
    g.fillText('ANDRIST & BÜNDA', 336, h / 2 + 2, w - 340);
  });
  cell('stripesL', (w, h) => stripes(g, w, h, null));
  cell('stripesR', (w, h) => stripes(g, w, h, [0.78, 0.9]));
  // a flag: blue, "PARSENN" up it, the star under the name
  cell('flag', (w, h) => {
    g.fillStyle = FLAG; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4d6ba6'; g.fillRect(0, h - 10, w, 10);
    star(g, w / 2, h * 0.7, 26, '#ffffff');
    g.save(); g.translate(w / 2, h * 0.33); g.rotate(-Math.PI / 2);
    g.font = 'bold 50px Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ffffff';
    g.fillText('PARSENN', 0, 2, h * 0.58);
    g.restore();
  });
  // the stair bay's top floor: nine small panes in a red grid
  cell('grid', (w, h) => {
    g.fillStyle = FRAME; g.fillRect(0, 0, w, h);
    const pw = (w - 4 * 7) / 3, ph = (h - 4 * 6) / 3;
    g.fillStyle = '#26313a';
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) g.fillRect(7 + i * (pw + 7), 6 + j * (ph + 6), pw, ph);
  });
  // the banner on the pavilion's side: a car on a snowy road before the mountains, a line of lettering (no brand)
  cell('panel', (w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.6);
    sky.addColorStop(0, '#8fb0cf'); sky.addColorStop(1, '#dfe9f2');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    poly(g, [[0, h * 0.55], [w * 0.2, h * 0.3], [w * 0.36, h * 0.42], [w * 0.58, h * 0.18], [w * 0.8, h * 0.4], [w, h * 0.28], [w, h], [0, h]], '#eef2f6');
    poly(g, [[w * 0.58, h * 0.18], [w * 0.64, h * 0.34], [w * 0.7, h * 0.3], [w * 0.8, h * 0.4], [w * 0.66, h * 0.44]], '#8a97a5');
    g.fillStyle = '#c9d4de'; g.fillRect(0, h * 0.72, w, h * 0.12);
    // the car: a red body, dark windows and wheels
    poly(g, [[w * 0.42, h * 0.78], [w * 0.46, h * 0.68], [w * 0.6, h * 0.62], [w * 0.8, h * 0.62], [w * 0.92, h * 0.7], [w * 0.94, h * 0.8], [w * 0.42, h * 0.82]], '#b3161c');
    poly(g, [[w * 0.62, h * 0.645], [w * 0.79, h * 0.645], [w * 0.86, h * 0.69], [w * 0.58, h * 0.69]], '#1b232b');
    g.fillStyle = '#121518';
    for (const x of [0.52, 0.84]) { g.beginPath(); g.arc(w * x, h * 0.82, h * 0.045, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.font = 'bold 18px Helvetica, Arial, sans-serif';
    g.fillText('Winter in town.', w * 0.08, h * 0.5, w * 0.5);
    g.fillStyle = '#e8edf2'; g.fillRect(w * 0.08, h * 0.88, w * 0.5, 5); g.fillRect(w * 0.08, h * 0.92, w * 0.36, 5);
    g.strokeStyle = '#33373c'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
  });
  // the stair bay's gable: in a red frame shaped like a house, a red train climbing before the mountains
  cell('gable', (w, h) => {
    const house = [[18, h], [18, 70], [w / 2, 6], [w - 18, 70], [w - 18, h]];
    poly(g, house, FRAME);
    const inner = [[30, h - 10], [30, 76], [w / 2, 20], [w - 30, 76], [w - 30, h - 10]];
    g.save();
    g.beginPath(); for (const [x, y] of inner) g.lineTo(x, y); g.closePath(); g.clip();
    g.fillStyle = '#8fb6dc'; g.fillRect(0, 0, w, h);
    poly(g, [[0, 120], [60, 60], [100, 90], [150, 40], [200, 85], [w, 70], [w, h], [0, h]], '#f3f5f7');
    poly(g, [[60, 60], [80, 100], [100, 90]], '#59626b');
    poly(g, [[150, 40], [170, 95], [200, 85]], '#59626b');
    poly(g, [[0, 150], [w, 110], [w, h], [0, h]], '#3e5b45');
    // the train on its track, climbing to the right
    g.strokeStyle = '#2b2b2b'; g.lineWidth = 4; g.beginPath(); g.moveTo(20, 170); g.lineTo(w - 20, 120); g.stroke();
    poly(g, [[70, 150], [170, 131], [172, 103], [72, 122]], '#c2261b');
    g.fillStyle = '#e9eef2';
    for (let k = 0; k < 4; k++) { const x = 82 + k * 22, y = 127 - k * 4.2; poly(g, [[x, y], [x + 14, y - 2.7], [x + 14, y - 14], [x, y - 11.3]], '#e9eef2'); }
    g.restore();
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  white: [0.56, 0.56, 0.54], red: RED, blue: [0.02, 0.12, 0.42], timber: [0.085, 0.068, 0.055], frame: [0.2, 0.19, 0.17],
  coping: [0.34, 0.34, 0.33], fascia: [0.12, 0.13, 0.15], pole: [0.55, 0.56, 0.57], door: [0.6, 0.04, 0.025], dark: [0.03, 0.035, 0.04],
  slit: [0.04, 0.05, 0.06], green: [0.05, 0.25, 0.12]
};

// A quad of wall from s0 to s1, its foot y0 (at each end) and its top y1 (at each end); `line` the part's floors' grid;
// `concrete` (the hall's walls) one CLOSED further down
function wallQuad(B, F, s0, s1, y0, y1, { mid, half, line, windows, concrete = false }) {
  const Q = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const v = (y) => y - line + UP - (windows ? 0 : CLOSED) - (concrete ? CLOSED : 0);
  B.quad('plaster', Q(s0, y0[0]), Q(s1, y0[1]), Q(s1, y1[1]), Q(s0, y1[0]),
    [[s0 - mid, v(y0[0])], [s1 - mid, v(y0[1])], [s1 - mid, v(y1[1])], [s0 - mid, v(y1[0])]], { half: windows ? half : 0 });
}

// A pane of glass from s0 to s1 and y0 to y1, `o` m before a wall
function glassQuad(B, F, s0, s1, y0, y1, o = 0.03) {
  const Q = (s, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  B.quad('glass', Q(s0, y0), Q(s1, y0), Q(s1, y1), Q(s0, y1), [[s0, 0], [s1, 0], [s1, y1 - y0], [s0, y1 - y0]]);
}

// The walls: piece by piece, closed under the first windows that clear the ground (or the roof before them); the main
// block's ground floor closed (its shops stand before it, buildFront), over the deep entrance closed up to the band
function buildWalls(B, pieces) {
  const fromCache = new Map();
  for (const w of pieces) {
    const { part, F, s0, s1, stretch, bottom, top } = w;
    const line = part.line ?? P.line, windows = stretch.windows && stretch.to - stretch.from >= 2.4;
    const opt = { mid: (stretch.from + stretch.to) / 2, half: (stretch.to - stretch.from) / 2, line, windows };
    const closed = { ...opt, windows: false, concrete: part.id === 'hall' };
    const parapet = part.top === undefined ? 0.15 : part.id === 'main' ? 0 : 0.3;
    const t = [top[0] + parapet, top[1] + parapet];
    if (!windows) { wallQuad(B, F, s0, s1, bottom, t, closed); continue; }
    // the windows' foot: over the highest ground along the whole wall; over the roof before this piece, a window's foot
    // may hide behind that roof's fascia
    let from;
    if (w.covered) from = windowsFrom(line, Math.max(...bottom) - 0.7);
    else {
      const key = `${part.id} ${F.a} ${F.u}`;
      if (!fromCache.has(key)) fromCache.set(key, windowsFrom(line, groundAlong(F)));
      from = fromCache.get(key);
    }
    if (part.id === 'main') from = Math.max(from, w.open ? P.balcony.y : P.shopTop);
    const f = [Math.max(bottom[0], Math.min(from, t[0])), Math.max(bottom[1], Math.min(from, t[1]))];
    if (f[0] > bottom[0] + 0.01 || f[1] > bottom[1] + 0.01) wallQuad(B, F, s0, s1, bottom, f, closed);
    if (t[0] > f[0] + 0.01 || t[1] > f[1] + 0.01) wallQuad(B, F, s0, s1, f, t, opt);
  }
}

// The roofs, and round their edges the main block's timber fascia (a red post at every bay, a red strip under it), the
// wing's fascia, the west block's coping
function buildRoofs(B, pieces) {
  for (const part of P.parts) {
    if (part.top !== undefined) flatRoof(B, plan(part), part.top);
    else flatRoof(B, part.ring, (q) => q[2]);
  }
  const { y0, y1, out } = P.band;
  for (const w of pieces) {
    const { part, F, s0, s1, top, stretch } = w;
    if (part.top === undefined || Math.min(...top) - Math.max(...w.bottom) < 0.4) continue;
    if (part.id === 'main') {
      B.box('trim', F, s0, s1, -0.25, out, y0, y1, C.timber);
      B.box('trim', F, s0, s1, 0, 0.06, y0 - 0.14, y0, C.red);
      const mid = (stretch.from + stretch.to) / 2, front = isWall(P.shop, w.a, w.b);
      for (let k = Math.ceil((s0 - mid) / BAY - 0.5); mid + (k + 0.5) * BAY < s1; k++) {
        const s = mid + (k + 0.5) * BAY;
        if (s < stretch.from + 0.3 || s > stretch.to - 0.3) continue;
        // (none behind the stair bay)
        if (front && onBay(F, w.a, s)) continue;
        B.box('trim', F, s - 0.11, s + 0.11, out, out + 0.07, y0 - 0.14, y1 + 0.22, C.red);
      }
    } else if (part.id === 'wing') B.box('trim', F, s0, s1, -0.25, 0.12, part.top - 0.4, part.top + 0.25, C.timber);
    else B.box('trim', F, s0, s1, -0.32, 0.05, part.top + 0.3, part.top + 0.4, C.coping);
  }
}
/** Does the point s m along the front (its frame F from the corner a) lie behind the stair bay? */
function onBay(F, a, s) {
  const d = same(a, P.shop.a) ? s : F.len - s;
  return d > P.bay.s[0] - 0.2 && d < P.bay.s[1] + 0.2;
}

// Points of a face turned so that its normal points along `want` ([x, y, z])
function facing(pts, want) {
  const [a, b, c] = pts, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  return n[0] * want[0] + n[1] * want[1] + n[2] * want[2] >= 0 ? pts : [pts[0], ...pts.slice(1).reverse()];
}

// The Promenade front: the shops on the ground floor, the deep entrance, the band with its stripes, the blue stripe at
// the top floor's foot (round the north-east end too)
function buildFront(B) {
  const S = P.shop, F = wallFrame(S.a, S.b), L = F.len;
  // the ski school: its windows in a grey timber frame, the lettering over it
  {
    const [s0, s1] = S.school.s, y0 = groundAlong(F, s0, s1) + 0.35, y1 = S.school.glass;
    glassQuad(B, F, s0, s1, y0, y1, 0.06);
    B.box('trim', F, s0 - 0.25, s0, 0, 0.14, y0 - 0.6, y1 + 0.25, C.frame);
    B.box('trim', F, s1, s1 + 0.25, 0, 0.14, y0 - 0.6, y1 + 0.25, C.frame);
    B.box('trim', F, s0, s1, 0, 0.14, y1, y1 + 0.25, C.frame);
    B.box('trim', F, s0, s1, 0, 0.14, y0 - 0.6, y0, C.frame);
    for (let k = 1; k < 3; k++) { const s = s0 + (s1 - s0) * k / 3; B.box('trim', F, s - 0.08, s + 0.08, 0, 0.12, y0, y1, C.frame); }
    B.decal(F, 1.4, 9.4, 0.03, S.school.sign[0], S.school.sign[1], 'school');
  }
  // the sports shop: its glazing, the lettering on the white wall over it
  {
    const [s0, s1] = S.sport.s, y0 = groundAlong(F, s0, s1) + 0.12;
    glassQuad(B, F, s0, s1, y0, S.sport.glass);
    B.box('trim', F, s0 - 0.1, s1 + 0.1, 0, 0.1, S.sport.glass, S.sport.glass + 0.1, C.fascia);
    B.decal(F, s0 + 0.6, s0 + 7.0, 0.03, S.sport.sign[0], S.sport.sign[1], 'sport');
  }
  // the deep entrance: its back wall `deep` m in with the windows of the shop and the hall, the soffit over it, its end
  // walls, a column at the corner
  {
    const back = { ...F, a: onWall(F, 0, -H.deep) }, g = groundUnder(F, H.s[0], L) - 0.3;
    wallQuad(B, back, H.s[0], L + 0.02, [g, g], [H.top, H.top], { mid: 0, half: 0, line: P.line, windows: false });
    glassQuad(B, back, H.s[0] + 0.6, L - 0.4, groundAlong(F, H.s[0], L) + 0.05, H.top - 0.25);
    B.box('trim', F, H.s[0], L, -H.deep, 0, H.top - 0.15, H.top, C.white);
    B.box('trim', F, H.s[0] - 0.2, H.s[0], -H.deep, 0, g, H.top, C.white);
    B.box('trim', F, L - 0.4, L, -0.4, 0, g, H.top, C.white);
  }
  // the cantilevered band over the shops, its stripes; the stripes flat on the wall south of the stair bay
  {
    const { y, top, out, from } = P.balcony;
    B.box('trim', F, from, L, 0, out, y, top, C.white);
    B.decal(F, from, L, out + 0.01, y, top, 'stripesR');
    B.decal(F, 0, P.bay.s[0], 0.02, y - 0.2, top - 0.4, 'stripesL');
  }
  const E = wallFrame(P.end.a, P.end.b);
  for (const W of [F, E]) {
    B.box('trim', W, 0, W.len, 0, 0.14, P.stripe - 0.25, P.stripe + 0.05, C.white);
    B.box('trim', W, 0, W.len, 0.14, 0.16, P.stripe - 0.18, P.stripe - 0.04, C.blue);
  }
}

// The stair bay: a white box proud of the front up past the roof's band, its gable over it (the roof's slopes behind),
// the picture and the red window grid on it, the slits of the floors under them, the red door at its foot
function buildBay(B) {
  const Y = P.bay, F = wallFrame(P.shop.a, P.shop.b), [s0, s1] = Y.s, o = Y.out, top = P.band.y1;
  const foot = groundUnder(F, s0, s1) - 0.5, m = (s0 + s1) / 2, back = -1.2, e = 0.15;
  const Q = (s, oo, y) => { const [x, z] = onWall(F, s, oo); return [x, y, z]; };
  B.box('trim', F, s0, s1, -0.2, o, foot, top, C.white);
  const out = [F.n[0], 0, F.n[1]], inn = [-F.n[0], 0, -F.n[1]];
  const [a, b, c] = facing([Q(s0, o, top), Q(s1, o, top), Q(m, o, Y.peak)], out);
  B.tri('trim', a, b, c, undefined, { colour: C.white });
  const [d, f, h] = facing([Q(s0, back, top), Q(s1, back, top), Q(m, back, Y.peak)], inn);
  B.tri('trim', d, f, h, undefined, { colour: C.white });
  for (const se of [s0 - e, s1 + e]) {
    const drop = (Y.peak - top) * e / (m - s0);
    const q = facing([Q(se, o + e, top - drop), Q(m, o + e, Y.peak + 0.06), Q(m, back, Y.peak + 0.06), Q(se, back, top - drop)], [0, 1, 0]);
    B.quad('roof', ...q, q.map((p) => [p[0], p[2]]));
  }
  B.decal(F, s0 + 0.3, s1 - 0.3, o + 0.01, Y.picture[0], Y.picture[1], 'gable');
  B.decal(F, s0 + 0.6, s1 - 0.6, o + 0.01, Y.grid[0], Y.grid[1], 'grid');
  for (const [y0, y1] of Y.slits) for (const s of [m - 0.7, m, m + 0.7]) B.box('trim', F, s - 0.09, s + 0.09, o, o + 0.02, y0, y1, C.slit);
  const [d0, d1] = P.shop.door.s, g = groundAlong(F, d0, d1), dt = P.shop.door.top;
  B.box('trim', F, d0, d1, o, o + 0.06, g - 0.1, dt, C.door);
  glassQuad(B, F, d0 + 0.18, d1 - 0.18, g + 0.9, dt - 0.18, o + 0.07);
}

// The pavilion's entrance: open under "parsenn" and its star (the dark hall behind it, its frames); the banner on its
// side; the green ribbon window of the funicular's hall over the wing's roof
function buildEntrance(B) {
  const E = P.entrance, F = wallFrame(E.a, E.b), [d0, d1] = E.doors;
  const y0 = groundAlong(F) + 0.05, y1 = E.doorTop;
  glassQuad(B, F, d0, d1, y0, y1);
  for (const s of [d0, d1]) B.box('trim', F, s - 0.08, s + 0.08, 0, 0.1, y0, y1, C.dark);
  B.box('trim', F, d0 - 0.08, d1 + 0.08, 0, 0.1, y1, y1 + 0.14, C.dark);
  B.box('trim', F, d0 - 0.4, d1 + 0.4, -0.2, 0.06, y0 - 0.6, y0, C.coping);
  B.decal(F, E.sign.s[0], E.sign.s[1], 0.04, E.sign.y[0], E.sign.y[1], 'parsenn');
  const N = wallFrame(P.panel.a, P.panel.b);
  B.box('trim', N, P.panel.s[0] - 0.08, P.panel.s[1] + 0.08, 0, 0.05, P.panel.y[0] - 0.08, P.panel.y[1] + 0.08, C.fascia);
  B.decal(N, P.panel.s[0], P.panel.s[1], 0.07, P.panel.y[0], P.panel.y[1], 'panel');
  const hall = P.parts.find((p) => p.id === 'hall'), R = outwardRing(plan(hall));
  for (let i = 0; i < R.length; i++) {
    const a = R[i], b = R[(i + 1) % R.length];
    if (!isWall({ a: [653.5, -1459.6], b: [647.9, -1463.7] }, a, b)) continue;
    const W = wallFrame(a, b);
    B.box('trim', W, 0.6, W.len - 0.6, 0, 0.04, 8.2, 8.9, C.green);
  }
}

// The flags: a pole on the roof, the crossbar at its head, the flag hanging from it (both its sides)
function banner(B, F, s, o, foot, head, flag = true) {
  const { w, h } = P.flags;
  B.box('trim', F, s - 0.05, s + 0.05, o - 0.05, o + 0.05, foot, head, C.pole);
  if (!flag) return;
  B.box('trim', F, s, s + w + 0.08, o - 0.025, o + 0.025, head - 0.08, head - 0.03, C.pole);
  const y1 = head - 0.1, y0 = y1 - h, s0 = s + 0.07, s1 = s0 + w;
  B.decal(F, s0, s1, o, y0, y1, 'flag', { fly: 1, hang: true });
  const back = { a: onWall(F, s1, o), u: [-F.u[0], -F.u[1]], n: [-F.n[0], -F.n[1]], len: w };
  B.decal(back, 0, w, 0, y0, y1, 'flag', { fly: -1, hang: true });
}
function buildFlags(B) {
  const F = wallFrame(P.shop.a, P.shop.b), E = wallFrame(P.end.a, P.end.b), fl = P.flags;
  const top = P.parts.find((p) => p.id === 'main').top, head = P.band.y1 + fl.pole;
  for (const s of fl.front) banner(B, F, s, -fl.in, top, head);
  for (const s of fl.bare) banner(B, F, s, -fl.in, top, head - 0.4, false);
  for (const s of fl.end) banner(B, E, s, -fl.in, top, head);
}

/** The flags' poles (world [x, z]): for the tests */
export function flagPoles() {
  const F = wallFrame(P.shop.a, P.shop.b), E = wallFrame(P.end.a, P.end.b), fl = P.flags;
  return [...[...fl.front, ...fl.bare].map((s) => onWall(F, s, -fl.in)), ...fl.end.map((s) => onWall(E, s, -fl.in))];
}

/**
 * Builds the Parsennbahn's valley station into `scene`. Returns { group, colliders } (no colliders of its own: the
 * player's walls stand on the surveyed outlines, js/landmarks.js SURVEYED_FOOTPRINTS, the deep entrance cut out of the
 * main block's; the band hangs over the Promenade, the flags stand on the roof).
 */
export function buildParsennbahnTal(scene) {
  const root = new THREE.Group();
  root.name = 'Parsennbahn Talstation';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'plaster', name: 'Parsennbahn' }), M = materials();
  const pieces = wallPieces();
  buildWalls(B, pieces);
  buildRoofs(B, pieces);
  buildFront(B);
  buildBay(B);
  buildEntrance(B);
  buildFlags(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  carveStation(root, 'davos-dorf'); // (the rooms one walks through: js/parsenn-rooms.js)
  scene.add(root);
  return settled('parsennbahn-tal', { group: root, colliders: [] });
}
