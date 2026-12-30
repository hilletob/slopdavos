import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, attribute, float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  BAY, CLOSED, HOUSES, KIND, PAIR, STOREY, UP, WINDOWS, groundOutlines, halfCode, onWall, outerWalls, outwardRing, uOf, vOf, wallAt,
  pointInRing, wallFrame, wallLook, wallQuads, walls
} from './einzelbauten-6-data.js';

export { HOUSES };

// Five named houses rebuilt by hand (js/einzelbauten-6-data.js): the Krawattenhaus in Davos Dorf, the Rose above the
// Scalettastrasse, the Hotel Casanna on the Alteinstrasse, the Caselva on the slope above the Promenade and the SAMD's
// Aula on the Guggerbachstrasse. Each on its surveyed volumes (the Casanna on OSM's outline), its render's colour, its
// windows drawn by the walls' material from their uv (metres along the wall from its middle, metres up the house's
// floors' grid; punched, tall ones in pairs, wide with grey blinds, ribbons with grey blinds, a loggia's glazing, garage
// doors; roller blinds down at some), the windows starting over the ground on the slopes with a plinth under them, the
// balconies, trays, awnings and flower boxes, the Rose's parapets and carport deck, the doors under their canopies, the
// copings and eaves, the flagpoles, the lettering (the Casanna's gilt letters on its roof and its plaque, the Rose's
// name on the deck, AULA and the school's name on the hall). Four meshes for all five: the walls (colours as vertex
// colours), the roofs, the trim (vertex colours) and the lettering. Only the faces that show are built of the trim's
// pieces.

for (const h of HOUSES) if (h.exclude.length) excludeBuildings(h.exclude);
// (the player's walls on the surveyed walls at the ground, not on OSM's outlines: js/landmarks.js)
for (const h of HOUSES) SURVEYED_FOOTPRINTS.set(h.osm, groundOutlines(h));
// (the Casanna's name is its own, on the roof: no generic hotel sign hung on it)
for (const h of HOUSES) if (h.shop) SHOP_EXCLUSIONS.add(h.shop);

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const ROOF = [0.2, 0.2, 0.195];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof(ROOF, 0.92);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  const P = WINDOWS[KIND.punched];
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the houses' colours from the vertices, a window per bay and floor lit at night)
    M.walls = SIMPLE_SKINS.windowed([1, 1, 1], STOREY, P.lo / STOREY, P.hi / STOREY, 0.88, 0.3, { bay: BAY, half: P.half });
    M.walls.vertexColors = true;
    return M;
  }
  const fine = fade(8, 28), near = fade(40, 160), glow = nightGlow();
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
  const U = uv().x, V = uv().y.sub(UP), A = attribute('aHalf', 'float');
  const hi = floor(A.add(0.5).div(10000)), rest = A.sub(hi.mul(10000)), kind = floor(rest.add(0.5).div(1000)), half = rest.sub(kind.mul(1000));
  // (a value per house, picked by its index)
  const perHouse = (f) => { let v = f(HOUSES[0]); HOUSES.forEach((h, i) => { if (i) v = mix(v, f(h), step(i - 0.5, hi)); }); return v; };
  // the kinds: 0 punched, 1 wide, 2 ribbon, 3 garage, 4 loggia, 5 pairs
  const isK = (k) => step(k - 0.5, kind).mul(step(kind, k + 0.5));
  const k0 = isK(0), k1 = isK(1), k2 = isK(2), k3 = isK(3), k4 = isK(4), k5 = isK(5), rib = k2.add(k4);
  const pick = (i) => {
    let v = float(WINDOWS[0][i]);
    for (const k of [1, 2, 3, 4, 5]) v = mix(v, float(WINDOWS[k][i]), isK(k));
    return v;
  };
  const wHalf = pick('half'), lo = pick('lo'), hiY = pick('hi');
  const bay = floor(U.div(BAY).add(0.5)), bc = U.sub(bay.mul(BAY));
  // (the pairs' two windows at ±PAIR from the bay's middle; ribbons along the whole wall)
  const bu = mix(mix(bc, abs(bc).sub(PAIR), k5), float(0), rib);
  // (a window fits: a bay's, or the ribbon's stretch short of the wall's ends)
  const open = mix(step(abs(bay.mul(BAY)).add(wHalf).add(k5.mul(PAIR)).add(0.35), half), step(abs(U).add(0.6), half), rib);
  // (a soft-edged rectangle in the bay; building-kit's rectMask adds with JS' +, its measures must be numbers, these are
  // nodes per kind)
  const e = 0.012, fw = perHouse((h) => float(h.surround ?? 0.07));
  const rect = (hw, l, h) => smoothstep(hw.add(e), hw.sub(e), abs(bu)).mul(smoothstep(l.sub(e), l.add(e), fv)).mul(smoothstep(h.add(e), h.sub(e), fv));
  const storey = floor(V.div(STOREY)), fv = V.sub(storey.mul(STOREY));
  // sunk into the wall (js/window-depth.js)
  const sunk = windowDepth({ bu, fv, open, half: wHalf, lo: lo, hi: hiY, sill: { half: wHalf.add(0.07), lo: lo.sub(0.09), hi: lo } });
  const win = sunk.win;
  const pane = sunk.rect(wHalf.sub(fw), lo.add(fw), hiY.sub(fw)).mul(open);
  // the render with a little weathering, the plinth's vertex colour as it is
  const base = attribute('color', 'vec3');
  const wall = base.mul(mix(float(0.95), float(1.04), worldNoise(0.35)));
  // bars: a post and a rail in a punched window (and each of a pair), a post off-centre in a wide one, a mullion every
  // 1.5 m in a ribbon, every 2.45 m in a loggia's glazing
  const rail = lo.add(hiY.sub(lo).mul(0.62));
  const bar0 = smoothstep(0.035, 0.02, abs(bu)).max(smoothstep(0.03, 0.018, abs(fv.sub(rail))));
  const bar1 = smoothstep(0.04, 0.025, abs(bu.sub(wHalf.mul(0.2))));
  const bar2 = smoothstep(0.47, 0.485, abs(fract(U.div(1.5)).sub(0.5)));
  const bar4 = smoothstep(0.482, 0.492, abs(fract(U.div(2.45)).sub(0.5)));
  const bars = mix(mix(mix(bar0, bar1, k1), bar2, k2), bar4, k4).mul(fine);
  // the wide windows: a grey blind down over the left pane in some; curtains drawn in the others
  const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(hi.mul(13.1)));
  const blind = k1.mul(step(sunk.u, wHalf.mul(0.2))).mul(step(0.35, id)).mul(pane);
  // roller blinds down a part of the way (or all of it) in a house's share of the punched windows, grey blinds in the
  // ribbons' 1.5 m stretches
  const id2 = hash(bay.mul(17.1).add(storey.mul(53.7)).add(hi.mul(7.7)).add(step(0, bc).mul(3.3)));
  const down = (amount) => step(hiY.sub(fw).sub(amount.mul(hiY.sub(lo).sub(fw.mul(2)))), fv).mul(pane);
  const roller = k0.add(k5).mul(step(float(1).sub(perHouse((h) => float(h.blinds?.share ?? 0))), id2)).mul(down(mix(float(0.3), float(1), fract(id2.mul(7.3)))));
  const id3 = hash(floor(U.div(1.5)).mul(11.3).add(storey.mul(29.1)).add(hi.mul(5.1)));
  const ribBlind = k2.mul(step(0.3, id3)).mul(down(mix(float(0.15), float(1), fract(id3.mul(13.7)))));
  const drawn = step(0.6, id).mul(mix(float(0.3), float(0.7), step(0.85, id)));
  const curtain = step(hiY.sub(0.07).sub(drawn.mul(hiY.sub(lo).sub(0.14))), sunk.v).mul(pane).mul(near).mul(float(1).sub(k1)).mul(float(1).sub(k3));
  const sill = sunk.flat(rect(wHalf.add(0.07), lo.sub(0.09), lo).mul(open).mul(near).mul(float(1).sub(rib)).mul(float(1).sub(k3)));
  // the frames by house (js/einzelbauten-6-data.js), the garage's doors ribbed
  const frameC = perHouse((h) => vec3(...h.frame));
  const ribs = smoothstep(0.06, 0.0, abs(fract(fv.div(0.3)).sub(0.5)).sub(0.42)).mul(fine).mul(0.3);
  const glassC = mix(vec3(0.02, 0.024, 0.028), vec3(0.06, 0.075, 0.09), worldNoise(0.07));
  // (the loggias' glazing paler: the sky in it)
  const glass = mix(glassC, glassC.add(vec3(0.12, 0.13, 0.14)), k4);
  const doorC = vec3(0.34, 0.33, 0.31).mul(float(1).sub(ribs));
  let c = mix(wall, vec3(0.3, 0.29, 0.27), sill);
  c = mix(c, frameC, win);
  c = mix(c, mix(glass, doorC, k3), pane.mul(float(1).sub(bars.mul(float(1).sub(k3)))));
  c = mix(c, vec3(0.3, 0.31, 0.32), blind);
  c = mix(c, vec3(0.55, 0.52, 0.46), curtain);
  const shut = roller.add(ribBlind).min(1);
  c = mix(c, perHouse((h) => vec3(...(h.blinds?.colour ?? [0.3, 0.31, 0.31]))).mul(float(1).sub(ribs.mul(0.6))), roller);
  c = mix(c, vec3(0.3, 0.31, 0.31).mul(float(1).sub(ribs.mul(0.5))), ribBlind);
  sunk.finish(m, c, vec3(0.3, 0.29, 0.27), float(1).mul(float(1).sub(rib)).mul(float(1).sub(k3)));
  const shiny = pane.mul(float(1).sub(curtain)).mul(float(1).sub(blind)).mul(float(1).sub(k3)).mul(float(1).sub(shut));
  m.roughnessNode = mix(float(0.9), float(0.12), shiny);
  m.metalnessNode = shiny.mul(0.5);
  // (flats: a window lit here and there in the evening, the hotel and the hall more; no garage)
  m.emissiveNode = litWindow(bay.add(hi.mul(31)), storey, 83, { share: 0.4, late: 0.1, tone: twoTones([1.0, 0.8, 0.56], [0.9, 0.92, 1.0], 0.75) })
    .mul(pane).mul(float(1).sub(k3)).mul(float(1).sub(blind)).mul(float(1).sub(shut)).mul(mix(float(1), float(0.55), curtain)).mul(glow.mul(1.1));
  sunk.mirror(m, shiny, id);
  M.walls = m;
  return M;
}

// --- The lettering: one canvas atlas -------------------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  casanna: [0, 0, 1024, 128], aula: [0, 128, 256, 128], rose: [256, 128, 384, 128], plaque: [640, 128, 128, 128], samd: [0, 256, 512, 256]
};
function atlasTexture() {
  const { canvas, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  cell('casanna', (w, h) => {
    g.font = 'bold 96px Georgia, "Times New Roman", serif';
    g.lineWidth = 6; g.strokeStyle = '#5a3d0c'; g.strokeText('HOTEL CASANNA', w / 2, h / 2 + 4, w - 24);
    g.fillStyle = '#e2b648'; g.fillText('HOTEL CASANNA', w / 2, h / 2 + 4, w - 24);
  });
  cell('aula', (w, h) => {
    g.font = 'bold 92px Helvetica, Arial, sans-serif';
    g.fillStyle = '#1d3a35'; g.fillText('AULA', w / 2, h / 2 + 4, w - 24);
  });
  // (the name on the deck's fascia in a black letter)
  cell('rose', (w, h) => {
    g.font = 'bold 100px "Old English Text MT", "Luminari", "Apple Chancery", Georgia, serif';
    g.fillStyle = '#2b2620'; g.fillText('Rose', w / 2, h / 2 + 6, w - 30);
  });
  // (the hotel's white plaque: a pale yellow field, a black brush-stroke M, the name)
  cell('plaque', (w, h) => {
    g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#efd98c'; g.fillRect(w * 0.42, h * 0.08, w * 0.3, h * 0.84);
    g.strokeStyle = '#141414'; g.lineWidth = 11; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(w * 0.24, h * 0.6); g.lineTo(w * 0.4, h * 0.26); g.lineTo(w * 0.52, h * 0.5); g.lineTo(w * 0.64, h * 0.24); g.lineTo(w * 0.74, h * 0.58); g.stroke();
    g.fillStyle = '#141414'; g.font = 'bold 21px Helvetica, Arial, sans-serif'; g.fillText('CASANNA', w / 2, h * 0.76, w - 14);
    g.font = 'italic 13px Georgia, serif'; g.fillText('hotel', w * 0.62, h * 0.66); g.fillText('davos', w * 0.66, h * 0.88);
  });
  // (the school's name on the hall, dark green)
  cell('samd', (w, h) => {
    g.fillStyle = '#183833';
    g.font = 'bold 58px "Futura", "Avenir Next Condensed", Helvetica, Arial, sans-serif';
    ['SCHWEIZERISCHE', 'ALPINE', 'MITTELSCHULE'].forEach((t, i) => g.fillText(t, w / 2, 42 + i * 66, w - 30));
    g.font = 'bold 19px Helvetica, Arial, sans-serif';
    g.fillText('GYMNASIUM HANDELSMITTELSCHULE INTERNAT', w / 2, 232, w - 60);
  });
  return canvasTexture(canvas);
}

// --- Geometry --------------------------------------------------------------------------------------------------------------
const C = {
  white: [0.58, 0.57, 0.55], glass: [0.22, 0.27, 0.29], timber: [0.15, 0.075, 0.04], slab: [0.5, 0.49, 0.47], metal: [0.12, 0.125, 0.13],
  flowers: [0.5, 0.05, 0.04], leaves: [0.06, 0.16, 0.04], door: [0.09, 0.07, 0.05], doorFrame: [0.42, 0.41, 0.39], step: [0.33, 0.33, 0.32],
  sand: [0.55, 0.4, 0.2], tray: [0.62, 0.62, 0.6], deck: [0.36, 0.35, 0.33], pole: [0.6, 0.6, 0.6]
};
const RAIL = { white: C.white, glass: C.glass, timber: C.timber, sand: C.sand };
const P = (F, s, y, o = 0) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };

/**
 * A box in a wall's frame (s along it, o out of it, y up) built of only the faces that show: `faces` of f the front
 * (out), b the back, e the ends, t the top (into the bucket `top`, uv over the plan), u the underside
 */
function piece(B, bucket, F, s0, s1, o0, o1, y0, y1, colour, faces = 'fbetu', top = bucket) {
  const q = (a, b, c, d) => B.quad(bucket, a, b, c, d, undefined, { colour });
  const Q = (s, o, y) => P(F, s, y, o);
  if (faces.includes('f')) q(Q(s0, o1, y0), Q(s1, o1, y0), Q(s1, o1, y1), Q(s0, o1, y1));
  if (faces.includes('b')) q(Q(s1, o0, y0), Q(s0, o0, y0), Q(s0, o0, y1), Q(s1, o0, y1));
  if (faces.includes('e')) {
    q(Q(s0, o0, y0), Q(s0, o1, y0), Q(s0, o1, y1), Q(s0, o0, y1));
    q(Q(s1, o1, y0), Q(s1, o0, y0), Q(s1, o0, y1), Q(s1, o1, y1));
  }
  if (faces.includes('t')) {
    const t = [Q(s0, o1, y1), Q(s1, o1, y1), Q(s1, o0, y1), Q(s0, o0, y1)];
    if (top === bucket) q(...t);
    else B.quad(top, ...t, t.map((p) => [p[0], p[2]]));
  }
  if (faces.includes('u')) q(Q(s0, o0, y0), Q(s1, o0, y0), Q(s1, o1, y0), Q(s0, o1, y0));
}
// (a wall's frame and the stretch along it of two points given on it, in either order)
function onHouseWall(house, a, b) {
  const w = wallAt(house, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), F = w.F;
  const proj = ([x, z]) => (x - F.a[0]) * F.u[0] + (z - F.a[1]) * F.u[1];
  return { w, F, proj };
}

/** The house's foot: a metre under the lowest ground round its parts */
function footOf(house) {
  let lo = Infinity;
  for (const { F } of walls(house)) for (let s = 0; s <= F.len; s += 1) lo = Math.min(lo, groundHeight(...onWall(F, s, 0.5)));
  return lo - 1;
}
// One wall: its quads (js/einzelbauten-6-data.js wallQuads), the windows' code on the open ones
function wall(B, hi, house, part, F, base) {
  const { colour, kind } = wallLook(house, part, F);
  const half = ((F.len / 2) * BAY) / house.bay;
  for (const q of wallQuads(house, part, F, groundHeight, base)) {
    const open = q.look === 'open', shut = open ? 0 : -CLOSED;
    const u0 = uOf(house, F, q.s0), u1 = uOf(house, F, q.s1), v0 = vOf(house, q.y0) + shut, v1 = vOf(house, q.y1) + shut;
    B.quad('walls', P(F, q.s0, q.y0), P(F, q.s1, q.y0), P(F, q.s1, q.y1), P(F, q.s0, q.y1), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]],
      { half: halfCode(hi, kind, open ? half : 0), colour: q.look === 'plinth' ? house.plinth : colour });
  }
}
// The roof's edge over an outer wall: a coping, or an eave (the Rose's a tall dark fascia band)
function edge(B, house, part, F) {
  const t = part.top;
  if (house.eave && !part.low) piece(B, 'trim', F, -house.eave, F.len + house.eave, -0.4, house.eave, t - (house.eaveDrop ?? 0.55), t + 0.06, house.coping, 'fetu', 'roof');
  else piece(B, 'trim', F, -0.04, F.len + 0.04, -0.28, 0.05, t, t + 0.24, house.coping, 'fet');
  if (part.railing) piece(B, 'trim', F, 0.3, F.len - 0.3, -0.45, -0.4, t + 0.24, t + 1.2, C.metal, 'fbt');
}
// A balcony run: a slab (or a thick white tray), the rail and its ends per floor (a floor too close to the ground or the
// roof left out), awnings over them, flower boxes on the rail
function balcony(B, house, Bl) {
  const { w, F, proj } = onHouseWall(house, Bl.a, Bl.b);
  const s0 = Math.max(0.2, Math.min(proj(Bl.a), proj(Bl.b))), s1 = Math.min(F.len - 0.2, Math.max(proj(Bl.a), proj(Bl.b)));
  let gHi = -Infinity;
  for (let s = s0; s <= s1 + 0.01; s += 0.5) gHi = Math.max(gHi, groundHeight(...onWall(F, s, Bl.depth)));
  const rail = RAIL[Bl.rail], D = Bl.depth, slab = Bl.tray ? 0.38 : 0.2;
  for (let k = Bl.floors[0]; k <= Bl.floors[1]; k++) {
    const y = house.floor + k * house.storey;
    if (y < gHi + 2.2 || y + 1.1 > w.part.top - 0.15) continue;
    piece(B, 'trim', F, s0, s1, 0, D, y - slab, y, Bl.tray ? C.tray : C.slab, 'fetu');
    piece(B, 'trim', F, s0, s1, D - 0.06, D, y, y + 1.05, rail, 'fbt');
    piece(B, 'trim', F, s0, s0 + 0.06, 0, D - 0.06, y, y + 1.05, rail, 'et');
    piece(B, 'trim', F, s1 - 0.06, s1, 0, D - 0.06, y, y + 1.05, rail, 'et');
    if (Bl.flowers) {
      piece(B, 'trim', F, s0 + 0.1, s1 - 0.1, D, D + 0.22, y + 0.82, y + 0.98, C.leaves, 'ft');
      piece(B, 'trim', F, s0 + 0.15, s1 - 0.15, D + 0.02, D + 0.26, y + 0.98, y + 1.16, C.flowers, 'ft');
    }
    if (Bl.awning && y + house.storey + 0.3 <= w.part.top) {
      const a = y + house.storey - 0.35, b = a - 0.55;
      // (both faces: seen from the street and from the balcony under it)
      const q = [P(F, s0, b, D + 0.1), P(F, s1, b, D + 0.1), P(F, s1, a, 0.02), P(F, s0, a, 0.02)];
      B.quad('trim', ...q, undefined, { colour: Bl.awning });
      B.quad('trim', q[3], q[2], q[1], q[0], undefined, { colour: Bl.awning });
    }
  }
}
// The Rose's loggia parapets: per floor a band before the glazing, dark timber with cream panels
function parapets(B, house) {
  const Pp = house.parapets, { F, proj } = onHouseWall(house, ...Pp.wall);
  const s0 = Math.min(proj(Pp.wall[0]), proj(Pp.wall[1])), s1 = Math.max(proj(Pp.wall[0]), proj(Pp.wall[1])), L = s1 - s0;
  const cuts = [s0];
  for (const f of Pp.panels) cuts.push(s0 + L * f - Pp.panel / 2, s0 + L * f + Pp.panel / 2);
  cuts.push(s1);
  for (let k = Pp.floors[0]; k <= Pp.floors[1]; k++) {
    const y = house.floor + k * house.storey;
    for (let i = 0; i + 1 < cuts.length; i++) piece(B, 'trim', F, cuts[i], cuts[i + 1], 0, 0.22, y - 0.3, y + 1.0, i % 2 ? Pp.cream : Pp.colour, 'fetu');
  }
}
// The Rose's carport: a deck at the house's floor before the street front, its cream fascia, a timber railing, posts
function deck(B, house) {
  const Dk = house.deck, { F } = onHouseWall(house, ...Dk.wall), [s0, s1] = Dk.s, D = Dk.depth, t = Dk.top;
  piece(B, 'trim', F, s0, s1, 0, D, t - Dk.fascia, t, house.colour, 'feu');
  piece(B, 'trim', F, s0, s1, 0, D, t, t + 0.04, C.deck, 't');
  piece(B, 'trim', F, s0 + 0.05, s1 - 0.05, D - 0.1, D - 0.04, t, t + 1.0, C.timber, 'fbt');
  piece(B, 'trim', F, s0 + 0.05, s0 + 0.11, 0, D - 0.1, t, t + 1.0, C.timber, 'et');
  piece(B, 'trim', F, s1 - 0.11, s1 - 0.05, 0, D - 0.1, t, t + 1.0, C.timber, 'et');
  for (const s of Dk.posts) {
    const g = groundHeight(...onWall(F, s, D - 1.0));
    if (g < t - Dk.fascia - 0.2) piece(B, 'trim', F, s - 0.18, s + 0.18, D - 1.2, D - 0.84, g - 0.3, t - Dk.fascia, C.slab, 'fbe');
  }
}
// A door in the bay nearest its place: the leaf, its frame, a step, the canopy over it
function door(B, house, Dr) {
  const w = wallAt(house, Dr.at), F = w.F, bay = house.bay, mid = F.len / 2;
  const s = Math.max(Dr.w, Math.min(F.len - Dr.w, mid + Math.round((w.s - mid) / bay) * bay)), h = Dr.w / 2;
  const g = groundHeight(...onWall(F, s, 0.8)), D = Dr.depth || 1.3;
  piece(B, 'trim', F, s - h - 0.14, s + h + 0.14, 0, 0.05, g - 0.3, g + 2.5, C.doorFrame, 'fet');
  piece(B, 'trim', F, s - h, s + h, 0, 0.09, g - 0.3, g + 2.35, C.door, 'fe');
  piece(B, 'trim', F, s - h - 0.3, s + h + 0.3, 0, 0.9, g - 0.6, g + 0.08, C.step, 'fet');
  piece(B, 'trim', F, s - h - 0.6, s + h + 0.6, 0, D, g + 2.65, g + 2.85, Dr.canopy, 'fetu', 'roof');
}
// The lettering: standing letters on a roof (read from both sides), or flat on a wall (or a deck's fascia) at absolute
// heights or over the ground
function sign(B, house, Sg) {
  const [a, b] = Sg.wall, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const at = (s) => [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L];
  const w = wallAt(house, at((Sg.s[0] + Sg.s[1]) / 2)), F = w.F;
  const proj = ([x, z]) => (x - F.a[0]) * F.u[0] + (z - F.a[1]) * F.u[1];
  const p0 = proj(at(Sg.s[0])), p1 = proj(at(Sg.s[1])), s0 = Math.min(p0, p1), s1 = Math.max(p0, p1);
  if (Sg.in) {
    const t = w.part.top, y0 = t + Sg.y[0], y1 = t + Sg.y[1], o = -Sg.in;
    B.decal(F, s0, s1, o + 0.01, y0, y1, Sg.key);
    const Fr = wallFrame(onWall(F, F.len, 0), onWall(F, 0, 0));
    B.decal(Fr, F.len - s1, F.len - s0, -o + 0.01, y0, y1, Sg.key);
    for (const s of [s0 + 0.6, s1 - 0.6]) piece(B, 'trim', F, s - 0.05, s + 0.05, o - 0.05, o + 0.05, t, y0 + 0.2, C.metal, 'fbe');
    piece(B, 'trim', F, s0 + 0.3, s1 - 0.3, o - 0.03, o + 0.03, y0 + 0.05, y0 + 0.12, C.metal, 'fbt');
  } else {
    const g = Sg.ground ? groundHeight(...onWall(F, (s0 + s1) / 2, 0.5)) : 0;
    B.decal(F, s0, s1, Sg.out, g + Sg.y[0], g + Sg.y[1], Sg.key);
  }
}
// Flagpoles standing on the roof of the part under them
function poles(B, house) {
  const Pl = house.poles, F = wallFrame([0, 0], [1, 0]);
  for (const [x, z] of Pl.at) {
    const t = Math.max(...house.parts.filter((p) => pointInRing(p.ring, x, z)).map((p) => p.top));
    piece(B, 'trim', F, x - 0.05, x + 0.05, z - 0.05, z + 0.05, t, t + Pl.h, C.pole, 'fbe');
  }
}

/**
 * Builds the five houses into `scene`. Returns { group, colliders } (none of their own: the walls at the ground are
 * registered as surveyed outlines, the balconies, canopies and the Rose's deck hang over head height or are walked
 * under)
 */
export function buildEinzelbauten6(scene) {
  const root = new THREE.Group();
  root.name = 'Einzelbauten 6';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'walls', name: 'Einzelbauten 6' }), M = materials();
  HOUSES.forEach((house, hi) => {
    const base = footOf(house);
    for (const { part, F } of walls(house)) wall(B, hi, house, part, F, base);
    for (const part of house.parts) flatRoof(B, outwardRing(part.ring), part.top + (house.eave && !part.low ? 0.06 : 0));
    for (const { part, F } of outerWalls(house)) edge(B, house, part, F);
    for (const Bl of house.balconies) balcony(B, house, Bl);
    if (house.parapets) parapets(B, house);
    if (house.deck) deck(B, house);
    for (const Dr of house.doors) door(B, house, Dr);
    for (const Sg of house.signs || []) sign(B, house, Sg);
    if (house.poles) poles(B, house);
  });
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('einzelbauten-6', { group: root, colliders: [] });
}
