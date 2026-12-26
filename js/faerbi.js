import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, mix, smoothstep, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, lateNight, litWindow, nightGlow, twoTones, worldNoise } from './building-kit.js';
import { FAERBI, groundOutlines, hallBays, hallKind, insetRing, onWall, outwardRing, pointInRing, skylights, wallFrame } from './faerbi-data.js';

export { FAERBI };

// The Sporthalle Färbi rebuilt by hand (js/faerbi-data.js), standing in for its two swissBUILDINGS3D volumes, which the
// streamed tiles drew as white blocks with the town houses' windows: the big low hall in dark brown profiled cladding,
// its fronts towards the car park and the north over a band of polycarbonate panels between posts (the band starting
// over the ground in each bay, a concrete plinth under it), its long front along the Landwasser all brown with leaning
// panels, a brown fascia round its dark roof; the white block dug into the meadow along its west side with the
// skylights on its gravel roof, the name on its long wall; at its end the entrance's glass under the terrace's slab, the
// low box with the terrace and its parapet, the door onto the terrace and the name over it; the machine room on the
// hall's roof. Eight meshes: the plaster, the cladding, the polycarbonate, the glass, the trim (one vertex-coloured
// mesh), the two roofs and the lettering (one canvas atlas). The tennis mission's court is a stage of its own above the
// door (js/missions-local.js), so the hall needs no inside.

excludeBuildings(FAERBI.exclude);
// (the player's walls on the surveyed volumes, not on OSM's outline, which stood up to 1.1 m off them: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(FAERBI.osm, groundOutlines());

const H = FAERBI.hall, O = FAERBI.office;
const LEAN = H.lean;

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const PLASTER = [0.6, 0.6, 0.58], BROWN = [0.15, 0.072, 0.04], POLY = [0.42, 0.44, 0.45];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.34, 0.335, 0.32], 0.95); // the white block's gravel, the terrace, the machine room
  M.roofHall = SIMPLE_SKINS.snowRoof([0.11, 0.112, 0.12], 0.7, 0.1); // the hall's dark membrane
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, the panels and the windows glowing from dusk on: js/landmark-buildings.js)
    M.plaster = SIMPLE_SKINS.plain([0.55, 0.55, 0.53], 0.9);
    M.clad = SIMPLE_SKINS.plain([0.13, 0.064, 0.036], 0.6, 0.25);
    M.poly = SIMPLE_SKINS.glow([0.4, 0.42, 0.43], 0.4, 0, [1.0, 0.95, 0.84], 0.3);
    M.glass = SIMPLE_SKINS.glow([0.05, 0.06, 0.07], 0.12, 0.6, [1.0, 0.8, 0.56], 0.25);
    return M;
  }
  const U = uv().x, V = uv().y;
  const glow = nightGlow();
  // White plaster, a little weathered
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    m.colorNode = mix(vec3(0.54, 0.54, 0.52), vec3(...PLASTER).mul(1.04), worldNoise(0.35));
    M.plaster = m;
  }
  // The hall's dark brown profiled cladding: ribs every 25 cm (fading out by 28 m), the panels' joints every bay
  // (u in metres along the wall, slanted on the leaning panels), streaks of weather
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0.35 });
    const rib = smoothstep(0.28, 0.48, abs(fract(U.div(0.25)).sub(0.5))).mul(fade(8, 28));
    const toJoint = float(0.5).sub(abs(fract(U.div(H.bay)).sub(0.5))).mul(H.bay);
    const joint = smoothstep(0.05, 0.02, toJoint).mul(fade(30, 140));
    const streak = worldNoise(0.06).mul(0.5).add(hash(floor(U.div(0.25)).mul(3.1)).mul(0.12));
    const c = mix(vec3(0.11, 0.053, 0.03), vec3(...BROWN).mul(1.2), streak);
    m.colorNode = c.mul(float(1).sub(rib.mul(0.22))).mul(float(1).sub(joint.mul(0.45)));
    m.roughnessNode = mix(float(0.55), float(0.75), joint);
    M.clad = m;
  }
  // The polycarbonate panels: pale, translucent, their channels every 0.5 m (fading out), a darker rail across the
  // middle; the hall's light coming through them in the evening, less towards midnight
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.35, metalness: 0.05 });
    const ch = smoothstep(0.38, 0.5, abs(fract(U.div(0.5)).sub(0.5))).mul(fade(10, 35));
    // (the rails every 2.6 m up from the band's foot: the distance to the nearest)
    const rail = smoothstep(0.07, 0.035, abs(fract(V.div(2.6).add(0.5)).sub(0.5)).mul(2.6)).mul(smoothstep(0.8, 1.0, V)).mul(fade(20, 90));
    const c = mix(vec3(0.36, 0.38, 0.39), vec3(...POLY).mul(1.08), worldNoise(0.12));
    m.colorNode = c.mul(float(1).sub(ch.mul(0.12))).mul(float(1).sub(rail.mul(0.4)));
    m.emissiveNode = vec3(1.0, 0.95, 0.84).mul(float(1).sub(rail.mul(0.6))).mul(glow.mul(mix(float(0.42), float(0.12), lateNight())));
    M.poly = m;
  }
  // The office's windows and the entrance's glass: dark, a faint light behind most, a few lit (u: the window's number)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.6 });
    const id = floor(U);
    m.colorNode = mix(vec3(0.03, 0.04, 0.05), vec3(0.08, 0.1, 0.12), worldNoise(0.2));
    const lit = litWindow(id, float(0), 23, { share: 0.4, late: 0.1, tone: twoTones([1.0, 0.8, 0.56], [0.88, 0.92, 1.0], 0.6) });
    m.emissiveNode = lit.add(vec3(1.0, 0.8, 0.56).mul(0.06)).mul(glow);
    M.glass = m;
  }
  return M;
}

// --- The lettering: one canvas atlas -----------------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  long: [0, 0, 1024, 128],
  end: [0, 136, 640, 192],
  town: [656, 136, 256, 112]
};
const INK = '#36414c';

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
  cell('long', (w, h) => { g.font = `600 ${Math.round(h * 0.78)}px Helvetica, Arial, sans-serif`; g.fillText('SPORTHALLE FÄRBI', w / 2, h / 2 + 4, w - 12); });
  cell('end', (w, h) => {
    g.textAlign = 'left';
    g.font = `bold ${Math.round(h * 0.34)}px Helvetica, Arial, sans-serif`; g.fillText('DAVOS', 8, h * 0.27, w - 16);
    g.font = `600 ${Math.round(h * 0.36)}px Helvetica, Arial, sans-serif`; g.fillText('SPORTHALLE FÄRBI', 8, h * 0.71, w - 16);
  });
  cell('town', (w, h) => { g.font = `bold ${Math.round(h * 0.62)}px Helvetica, Arial, sans-serif`; g.fillText('DAVOS', w / 2, h / 2 + 3, w - 12); });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  plinth: [0.24, 0.235, 0.22], post: [0.075, 0.05, 0.035], fascia: [0.12, 0.058, 0.032], white: [0.56, 0.56, 0.54],
  frame: [0.06, 0.065, 0.07], curb: [0.3, 0.3, 0.29], sky: [0.42, 0.44, 0.45], skyGlass: [0.36, 0.46, 0.52],
  rail: [0.05, 0.05, 0.055], louvre: [0.1, 0.105, 0.11], soffit: [0.5, 0.5, 0.48]
};

const at = (F, s, y, o = 0) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
/** A quad on a wall from s0 to s1 and y0 to y1, `o` m before it, uv from uvOf(s, y) */
function face(B, bucket, F, s0, s1, y0, y1, uvOf = (s, y) => [s, y], opt = {}, o = 0) {
  B.quad(bucket, at(F, s0, y0, o), at(F, s1, y0, o), at(F, s1, y1, o), at(F, s0, y1, o), [uvOf(s0, y0), uvOf(s1, y0), uvOf(s1, y1), uvOf(s0, y1)], opt);
}
/** The highest ground along a wall from s0 to s1, a little before it */
function groundAlong(F, s0, s1) {
  let hi = -Infinity;
  const n = Math.max(2, Math.ceil((s1 - s0) / 1.0));
  for (let i = 0; i <= n; i++) hi = Math.max(hi, groundHeight(...onWall(F, s0 + ((s1 - s0) * i) / n, 0.6)));
  return hi;
}
/** The underside of a flat slab over an outline, facing down */
function underside(B, ring, y, bucket, colour) {
  const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const p = [ring[i], ring[j], ring[k]].map((q) => [q[0], y, q[1]]);
    const up = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) > 0;
    const t = up ? [p[0], p[2], p[1]] : p;
    B.tri(bucket, t[0], t[1], t[2], t.map((q) => [q[0], q[2]]), { colour });
  }
}

// The hall: per wall, white plaster (over the white block's roof only where the block stands before it), or bays of
// concrete plinth, polycarbonate and brown cladding; the fascia round the roof; the roof
function buildHall(B) {
  const ring = outwardRing(H.ring), base = FAERBI.base, top = H.top;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    const kind = hallKind(a, b);
    if (kind === 'white') {
      const behind = pointInRing(O.ring, ...onWall(F, F.len / 2, 0.3));
      face(B, 'plaster', F, 0, F.len, behind ? O.roof - 0.1 : base, top);
      B.box('trim', F, -0.05, F.len + 0.05, -0.05, 0.06, top - 0.3, top + 0.06, C.white);
      continue;
    }
    for (const bay of hallBays(F.len)) {
      const w = bay.to - bay.from, k = H.bay / w; // (u stretched so that the cladding's joints fall on the bays' edges)
      const foot = groundAlong(F, bay.from, bay.to) + 0.3;
      const glazed = kind === 'glazed' && H.glazeTop - foot >= H.minGlaze;
      const cladUv = (s, y) => [s * k + (kind === 'plain' ? LEAN * (y - H.floor) : 0), y];
      face(B, 'trim', F, bay.from, bay.to, base, foot, undefined, { colour: C.plinth });
      if (glazed) {
        const mid = (bay.from + bay.to) / 2;
        face(B, 'poly', F, bay.from, bay.to, foot, H.glazeTop, (s, y) => [s - mid, y - foot]);
        face(B, 'clad', F, bay.from, bay.to, H.glazeTop, top, cladUv);
        // the posts at the bay's edges, the sill and the lintel
        for (const s of [bay.from, bay.to]) B.box('trim', F, s - 0.09, s + 0.09, 0, 0.12, foot - 0.05, H.glazeTop, C.post);
        B.box('trim', F, bay.from, bay.to, 0, 0.1, H.glazeTop - 0.06, H.glazeTop + 0.1, C.post);
        B.box('trim', F, bay.from, bay.to, 0, 0.16, foot - 0.12, foot, C.curb);
      } else face(B, 'clad', F, bay.from, bay.to, foot, top, cladUv);
    }
    B.box('trim', F, -0.05, F.len + 0.05, -0.05, 0.14, top - 0.35, top + 0.08, C.fascia);
  }
  flatRoof(B, ring, top, { bucket: 'roofHall' });
}

// The white block: its walls over the meadow and at its end (none where the hall stands before them), the parapet's
// inner face, the gravel roof with its skylights
function buildOffice(B) {
  const ring = outwardRing(O.ring);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05 || pointInRing(H.ring, ...onWall(F, F.len / 2, 0.3))) continue;
    face(B, 'plaster', F, 0, F.len, FAERBI.base, O.top);
    B.box('plaster', F, 0, F.len, -0.3, -0.01, O.roof - 0.05, O.top);
  }
  flatRoof(B, ring, O.roof);
  const S = O.skylights, { F, at: spots } = skylights();
  spots.forEach(([x, z]) => {
    // (in the hall wall's frame: s along it, o out of it; the block lies at −o)
    const s = (x - F.a[0]) * F.u[0] + (z - F.a[1]) * F.u[1], o = (x - F.a[0]) * F.n[0] + (z - F.a[1]) * F.n[1];
    B.box('trim', F, s - S.half[0], s + S.half[0], o - S.half[1], o + S.half[1], O.roof, O.roof + S.h * 0.6, C.sky);
    B.box('trim', F, s - S.half[0] + 0.12, s + S.half[0] - 0.12, o - S.half[1] + 0.12, o + S.half[1] - 0.12, O.roof + S.h * 0.6, O.roof + S.h, C.skyGlass);
  });
}

// A window or a door: its glass (u: its number, for the lights behind it) and a dark frame round it
let pane = 0;
function windowAt(B, F, s0, s1, y0, y1) {
  const n = pane++;
  face(B, 'glass', F, s0, s1, y0, y1, (s, y) => [n + 0.05 + (0.9 * (s - s0)) / (s1 - s0), (y - y0) / (y1 - y0)], {}, 0.03);
  B.box('trim', F, s0 - 0.08, s1 + 0.08, -0.02, 0.06, y1, y1 + 0.08, C.frame);
  B.box('trim', F, s0 - 0.08, s1 + 0.08, -0.02, 0.08, y0 - 0.08, y0, C.frame);
  for (const s of [s0 - 0.08, s1]) B.box('trim', F, s, s + 0.08, -0.02, 0.06, y0, y1, C.frame);
}

// The block's end: the entrance's glass and doors under the slab, the door onto the terrace, the window beside it
function buildEntrance(B) {
  const E = FAERBI.end, F = wallFrame(E.a, E.b), g = groundAlong(F, E.entrance.from, E.entrance.to);
  const en = E.entrance;
  windowAt(B, F, en.from, en.to, g + 0.05, en.y1);
  // (the posts, the doors' frame and a transom over them)
  for (const s of [...en.doors, (en.doors[0] + en.doors[1]) / 2]) B.box('trim', F, s - 0.04, s + 0.04, 0, 0.08, g + 0.05, en.y1, C.frame);
  B.box('trim', F, en.doors[0], en.doors[1], 0, 0.08, g + 2.35, g + 2.45, C.frame);
  B.box('trim', F, en.doors[0] - 0.3, en.doors[1] + 0.3, -0.2, 1.4, g - 0.6, g + 0.05, C.curb);
  windowAt(B, F, E.door.from, E.door.to, O.upper + 0.02, E.door.y1);
  const T = FAERBI.terraceWall, TF = wallFrame(T.a, T.b);
  windowAt(B, TF, T.window.from, T.window.to, T.window.y0, T.window.y1);
}

// The low box before the block's end: its walls, the parapet round the terrace on it, its door; the slab from it to the
// hall's corner with its rail; the terrace's floor over both
function buildAnnex(B) {
  const A = FAERBI.annex, ring = outwardRing(A.ring), Cn = FAERBI.canopy;
  const onCanopy = (a, b) => Cn.ring.some((p, i) => { const q = Cn.ring[(i + 1) % Cn.ring.length]; return (Math.hypot(p[0] - a[0], p[1] - a[1]) < 0.06 && Math.hypot(q[0] - b[0], q[1] - b[1]) < 0.06) || (Math.hypot(p[0] - b[0], p[1] - b[1]) < 0.06 && Math.hypot(q[0] - a[0], q[1] - a[1]) < 0.06); });
  let door = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05 || pointInRing(O.ring, ...onWall(F, F.len / 2, 0.3))) continue; // (against the block)
    face(B, 'plaster', F, 0, F.len, FAERBI.base, O.upper);
    if (onCanopy(a, b)) continue; // (its side under the slab: the terrace runs on over it)
    B.box('plaster', F, -0.02, F.len + 0.02, -A.parapet, 0, O.upper, A.top);
    if (F.n[1] > 0.8) door = F; // (its front towards the car park)
  }
  flatRoof(B, insetRing(A.ring, A.parapet * 0.5), O.upper, { bucket: 'roof' });
  if (door) {
    const g = groundAlong(door, 0, door.len), m = door.len / 2;
    windowAt(B, door, m - 0.6, m + 0.6, g + 0.05, g + 2.3);
  }
  // the slab: its floor, its underside, its edge and the rail along its front
  flatRoof(B, Cn.ring, O.upper, { bucket: 'roof' });
  underside(B, Cn.ring, O.upper - Cn.thick, 'trim', C.soffit);
  const F = wallFrame(Cn.front.a, Cn.front.b);
  B.box('trim', F, 0, F.len, -0.02, 0.05, O.upper - Cn.thick, O.upper + 0.05, C.white);
  B.box('trim', F, 0, F.len, -0.05, 0, O.upper + Cn.rail - 0.05, O.upper + Cn.rail, C.rail);
  B.box('trim', F, 0, F.len, -0.04, -0.01, O.upper + 0.45, O.upper + 0.5, C.rail);
  const n = Math.max(2, Math.round(F.len / 1.2));
  for (let i = 0; i <= n; i++) { const s = Math.min(F.len - 0.03, Math.max(0.03, (F.len * i) / n)); B.box('trim', F, s - 0.025, s + 0.025, -0.05, 0, O.upper + 0.05, O.upper + Cn.rail, C.rail); }
}

// The machine room on the hall's roof: white walls, a louvre or a door on its longer sides, its roof
function buildTower(B) {
  const T = FAERBI.tower, ring = outwardRing(T.ring);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    face(B, 'plaster', F, 0, F.len, H.top - 0.2, T.top);
    if (F.len > 3) { const m = F.len / 2; B.box('trim', F, m - 0.55, m + 0.55, 0, 0.05, H.top + 0.1, H.top + 2.1, C.louvre); }
    B.box('trim', F, -0.03, F.len + 0.03, -0.25, 0.04, T.top - 0.12, T.top + 0.04, C.white);
  }
  flatRoof(B, ring, T.top - 0.05);
}

// The lettering: the name on the long wall over the meadow and the town's after it, the name over the terrace's door
function buildLettering(B) {
  const L = FAERBI.longWall, F = wallFrame(L.a, L.b);
  B.decal(F, L.name.from, L.name.to, 0.03, L.name.y0, L.name.y1, 'long');
  B.decal(F, L.town.from, L.town.to, 0.03, L.town.y0, L.town.y1, 'town');
  const E = FAERBI.end, EF = wallFrame(E.a, E.b);
  B.decal(EF, E.name.from, E.name.to, 0.03, E.name.y0, E.name.y1, 'end');
}

/**
 * Builds the Sporthalle Färbi into `scene`. Returns { group, colliders } (no colliders of its own: the player's walls
 * stand on the surveyed outlines registered above, the slab over the entrance rests on the annex and the hall's corner).
 */
export function buildFaerbi(scene) {
  const root = new THREE.Group();
  root.name = 'Sporthalle Färbi';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, name: 'Färbi' }), M = materials();
  pane = 0;
  buildHall(B);
  buildOffice(B);
  buildEntrance(B);
  buildAnnex(B);
  buildTower(B);
  buildLettering(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('faerbi', { group: root, colliders: [] });
}
