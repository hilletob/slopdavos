import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PARKING_DATA } from './parking-data.js';
import { drapeOverlay, groundHeight, surfaceHeight, liftColliders, fitEdge } from './terrain.js';
import { BODY_SPECS, LAMPS_OUT, buildCarGeometry, buildCarProxyGeometry, createLoftedCarMaterial } from './actor-models.js';
import { createPv5Mesh } from './kia-pv5.js';
import { PV5_KINDS, isPv5 } from './kia-pv5-shape.js';
import { createRoadSurfaceMaterial, createRoadPaintMaterial } from './tsl-materials.js';
import { snowyStreet } from './season.js';
import { mappedPolygonGeometry } from './mapped-geometry.js';
import { QUALITY, worldRegion, LIVE } from './quality.js';
import { bayKey, createLotRegistry } from './hijack.js';
import { lotPaint, lotRowsOf, rowBays } from './ground-markings-area.js';
import { GROUND_MARKINGS } from './ground-markings-data.js';
import { createLooseCars, LOOSE_MASS } from './loose-cars.js';
import { LEVEL_LOTS, buildLevelLots } from './level-lots.js';
import { pavedGeometry, withoutCuts } from './vector-ground.js';
import { drawnLift } from './drawn-ground.js';
import { DECK_BAYS, PISCHA_LOT_ID, deckAt, floorAt, nearDeck } from './pischa-deck-data.js';
import { SEEGALERIE_LOT_ID, SEEGALERIE_BAYS, SEEGALERIE_HOLES, SEEGALERIE_FLOOR } from './seegalerie-lot.js';

// The car parks OSM lacks (private yards and forecourts): their bays read from the paint in the aerial photo
// (js/ground-markings-data.js lots, tools/markings-rows.mjs: kind 'traced', their asphalt the yard round them, which
// js/vector-ground.js lays)
const ALL_LOTS = [...(PARKING_DATA || []), ...(GROUND_MARKINGS.cells || []).flatMap((c) => c.lots || [])];
// The lots laid out by hand: their bays ([x, z, angle, w, l, occupied, kind, pitch]: kind a body type for the campers,
// pitch a gravel pitch without lines) and the pieces left out of their asphalt
const HAND_LOTS = { [SEEGALERIE_LOT_ID]: { bays: SEEGALERIE_BAYS, holes: SEEGALERIE_HOLES, floor: SEEGALERIE_FLOOR },
  // (the Pischabahn's: the yard as anywhere, without what lies under its parking deck and its ramp, and the deck's bays)
  [PISCHA_LOT_ID]: { deck: true } };

// The open-air car parks of Davos (js/parking-data.js, tools/fetch-parking.mjs: OSM amenity=parking areas) with their
// bays and parked cars. The bays come in straight rows, worked out by tools/markings-clean.mjs over the whole town
// (js/ground-markings-data.js lotRows, tools/markings-rows.mjs): where the SWISSIMAGE aerial photo shows a lot's painted
// bays, its rows as they are there, completed and evened out, with a car where the photo shows one; in the others rows
// laid out by rule (bays of 2.5 × 5 m square to the mapped aisles, or double rows with 6 m aisles, clear of buildings,
// water and streets; parallel bays of 6 × 2.3 m along the thin street-side lots), about
// seven bays in ten holding a car. The bay lines are drawn here, all of them, and draped on the ground; the cars (the traffic's
// sedans and SUVs, with their materials and the Swiss plates of js/plates.js), standing on the slope. The cars within
// NEAR of the camera are the full models (with wheels, casting shadows), the rest the lofted proxies instanced per
// 200 m cell (no shadows); all are solid: colliders for the player. They are not bolted down: a vehicle that runs into
// one shoves it (js/loose-cars.js: it slides on its locked wheels, turns, rocks on its springs and pushes the next car),
// and it stays where it came to rest, collider and all, until its cell is built anew.
// Each lot is paved: the asphalt of the streets (snowed over in winter, js/season.js) draped flush on the terrain over
// the orthophoto, a little under the streets and pushed back in depth (polygonOffset) so that the aisles mapped as
// service roads and the streets crossing a lot win; the bay lines, in the road paint (anti-aliased, worn, faded under
// the snow), lie on it and are pulled forward. As in Switzerland the lines are white on public car parks, blue for the
// blue zone along the streets and yellow on private ground (hotel car parks, the small lots of the houses).
// The player can get into the parked cars (js/gta-takeover.js, the rules in js/hijack.js): lotCars knows the cars built and
// the bays whose car is in use, which stay empty (near and far instances hidden, collider gone), also when the mobile
// profile's cell is torn down and built anew. Taken bays are not saved, except the one of the car being driven.

const LINE = 0.12;
// m over the terrain (the streets lie at 0.11; the lines over them too, where a bay reaches onto an aisle or the strip of
// carriageway before the bays beside a street, js/bus-bays.js streetBaySegments)
const SURFACE_LIFT = 0.09, LINE_LIFT = 0.13;
const LINE_COLOURS = { white: [0.9, 0.89, 0.86], yellow: [0.91, 0.68, 0.13], blue: [0.16, 0.38, 0.78] };
const CELL = 200, NEAR = 100, farNow = () => QUALITY.parkedFar * LIVE.parked;
const KINDS = ['sedan', 'suv'];
// (a few Kia PV5s among them, js/kia-pv5.js, not on the mobile profile; and the campers of the hand-laid lots: the PV5 light
// camper, or a coachbuilt motorhome with its windows, BODY_SPECS.camper)
const VANS = QUALITY.mobile ? [] : ['pv5', 'pv5cargo'], VAN_SHARE = 0.05;
const ALL_KINDS = [...KINDS, 'pv5', 'pv5cargo', 'pv5camper', 'camper'];
const CAMPER_PALETTE = [0xf2f2ee, 0xe9e7e0, 0xdcdcd8, 0xf4f1e8, 0xc9cdd1];
const BODY = { sedan: { halfWidth: 0.95, top: 1.5 }, suv: { halfWidth: 0.95, top: 1.7 }, ...PV5_KINDS, camper: { halfWidth: 1.2, top: 3.3 } };
// Swiss car colours (as the traffic's palettes): white, black, greys, silver, dark blue, a few in red, light blue or sage green
const PALETTE = [0xf3f4f4, 0x0d0e10, 0x5b6066, 0xb3b8bc, 0x15171a, 0xeceeee, 0x44494f, 0x16233c, 0x83888d, 0xf6f6f3, 0x111316, 0x6f757b, 0x8a1518, 0xc6cace, 0x1d3150, 0x33373c, 0x6d92ac, 0x59635b];

function hash(n) {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
const flatPts = (ring) => { const p = []; for (let i = 0; i < ring.length; i += 2) p.push({ x: ring[i], z: ring[i + 1] }); return p; };

// The colour of a lot's lines (see above)
function lineColour(lot, bayCount) {
  const paint = lotPaint(lot);
  if (paint) return paint === 'y' ? 'yellow' : 'white'; // (as photographed)
  if (lot.kind === 'street') return 'blue';
  if (/hotel|gäste|privat|anwohner|mieter/i.test(lot.name || '')) return 'yellow';
  if (lot.kind === 'surface' && !lot.name && bayCount > 0 && bayCount < 12) return 'yellow';
  return 'white';
}

// The lines between the bays (and their back ends), draped on the lot, with the road paint's attributes (`paint`: metres
// along, period, duty; `side`: offset from the line's centre, for the anti-aliased widening; `color`)
function bayLines(bays, levelY = null, heightAt = null) {
  const positions = [], paints = [], sides = [], colors = [];
  // (cut where it passes into the terrain's next triangle, js/terrain.js fitEdge; not on a level deck)
  const line = (ax, az, bx, bz, col) => {
    const p = levelY === null && !heightAt ? fitEdge([ax, az, bx, bz], QUALITY.fitSlack / 2) : [ax, az, bx, bz];
    for (let i = 2, along = 0; i < p.length; i += 2) along += quad(p[i - 2], p[i - 1], p[i], p[i + 1], col, along);
  };
  const quad = (ax, az, bx, bz, col, s0) => {
    const L = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L * LINE / 2, nz = (bx - ax) / L * LINE / 2;
    // (counter-clockwise seen from above, so that the strips face up)
    const corners = [[ax - nx, az - nz, 0, -1], [bx + nx, bz + nz, L, 1], [bx - nx, bz - nz, L, -1], [ax - nx, az - nz, 0, -1], [ax + nx, az + nz, 0, 1], [bx + nx, bz + nz, L, 1]];
    for (const [x, z, along, side] of corners) {
      positions.push(x, 0, z);
      paints.push(s0 + along, 1, 1);
      sides.push(nx * side, nz * side);
      colors.push(...col);
    }
    return L;
  };
  for (const b of bays) {
    const sx = -b.uz, sz = b.ux, hw = b.w / 2, hl = b.l / 2, col = LINE_COLOURS[b.colour] || LINE_COLOURS.white;
    // the two side lines along the bay (the one it shares with the bay before it is drawn there), and the back line
    for (const s of [-1, 1]) if (s !== b.shared) line(b.x + sx * hw * s - b.ux * hl, b.z + sz * hw * s - b.uz * hl, b.x + sx * hw * s + b.ux * hl, b.z + sz * hw * s + b.uz * hl, col);
    line(b.x - b.ux * hl - sx * hw, b.z - b.uz * hl - sz * hw, b.x - b.ux * hl + sx * hw, b.z - b.uz * hl + sz * hw, col);
  }
  if (!positions.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(positions.length).fill(0).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('paint', new THREE.Float32BufferAttribute(paints, 3));
  g.setAttribute('side', new THREE.Float32BufferAttribute(sides, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if (heightAt) { // (on the storeys of a parking deck, js/pischa-deck.js)
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = heightAt(p.getX(i), p.getZ(i)); p.setY(i, (Number.isFinite(y) ? y : 0) + LINE_LIFT); }
    return g;
  }
  // (on a level car park, js/level-lots.js: flat on its deck — draped, the lines along its edge would hang down its wall)
  if (levelY !== null) { g.translate(0, levelY + LINE_LIFT, 0); return g; }
  const draped = drapeOverlay(g, { conform: true, lift: LINE_LIFT });
  g.dispose();
  return draped;
}

const lowerFloor = (x, z) => floorAt(x, z, groundHeight);
// The asphalt of a lot, draped on the terrain
function lotSurface(lot) {
  if (lot.kind === 'traced') return null; // (the yard's, js/vector-ground.js)
  const ring = flatPts(lot.ring);
  if (ring.length > 2 && ring[0].x === ring[ring.length - 1].x && ring[0].z === ring[ring.length - 1].z) ring.pop();
  if (ring.length < 3) return null;
  const holes = (HAND_LOTS[lot.id]?.holes || []).map(flatPts);
  const flatGeometry = mappedPolygonGeometry(ring, holes, 0);
  const level = LEVEL_LOTS[lot.id];
  if (level) {
    // (a level one: flat on its deck, js/level-lots.js — not draped, whose edge points would fall off the deck)
    const flat = flatGeometry.index ? flatGeometry.toNonIndexed() : flatGeometry.clone();
    flat.translate(0, level.y + SURFACE_LIFT, 0);
    flat.computeVertexNormals();
    flatGeometry.dispose();
    return flat;
  }
  const hand = HAND_LOTS[lot.id];
  // (cut along the terrain's own triangles, js/vector-ground.js pavedGeometry)
  if (!hand || hand.deck) {
    flatGeometry.dispose();
    const paved = pavedGeometry(ring.flatMap((p) => [p.x, p.z]), [], SURFACE_LIFT);
    return hand && paved ? withoutCuts(paved) : paved; // (not in under a parking deck)
  }
  // (split to 2 m: the pieces too steep or too low are taken out triangle by triangle)
  const draped = drapeOverlay(flatGeometry, { maxEdge: 2, lift: SURFACE_LIFT });
  flatGeometry.dispose();
  // (a hand-laid lot keeps to its level ground, no lower than its `floor`: OSM's outline runs on down the bank and the
  // ramp to the lake, where the terrain's coarser levels of detail, seen from afar, stood through the asphalt in shards)
  return withoutSteep(draped, 0.93, hand.floor + SURFACE_LIFT);
}

// `g` (non-indexed, with the drape's normals) without the triangles any of whose corners lies on ground steeper than
// the normal's `minUp`, or lower than `minY`
function withoutSteep(g, minUp, minY = -Infinity) {
  const n = g.attributes.normal.array, y = g.attributes.position.array, count = n.length / 9, keep = [];
  for (let t = 0; t < count; t++) {
    const o = t * 9;
    if (n[o + 1] >= minUp && n[o + 4] >= minUp && n[o + 7] >= minUp && y[o + 1] >= minY && y[o + 4] >= minY && y[o + 7] >= minY) keep.push(t);
  }
  if (keep.length === count) return g;
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const size = a.itemSize, arr = new a.array.constructor(keep.length * 3 * size);
    keep.forEach((t, k) => arr.set(a.array.subarray(t * 3 * size, (t + 1) * 3 * size), k * 3 * size));
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  g.dispose();
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}

/** The parked cars built so far and the taken bays (js/hijack.js createLotRegistry) */
export const lotCars = createLotRegistry();
/** The car of bay `key` is in use: its bay stands empty, now (if it is built) and whenever its cell is built */
export function takeLotBay(key, controllers) {
  lotCars.take(key);
  const car = lotCars.get(key);
  if (car) car.setTaken(car, true, controllers);
}
/** The car of bay `key` is back */
export function returnLotBay(key, controllers) {
  lotCars.give(key);
  const car = lotCars.get(key);
  if (car) car.setTaken(car, false, controllers);
}

/** The parked cars as loose bodies (js/loose-cars.js): js/controllers.js strikes them, stepParkedCars moves them */
export const looseParkedCars = createLooseCars();
/** The player's controllers know the parked cars as bodies to shove, and the cars the solid world round them */
export function bindParkedCars(controllers) {
  controllers.looseCars = looseParkedCars;
  looseParkedCars.env = {
    leave: (car) => lotCars.remove(car),
    moved: (car) => car.moved(car, controllers),
    near: (car) => controllers.nearColliders(car.x, car.z, car.half + 3),
    contact: (collider, car, out) => controllers.boxContact(collider, car.x, car.y, car.z, car.heading, car.halfWidth, car.half, car.top, out)
  };
}
/** The car of a bay is another one now (one of the traffic that parked there, js/parking-traffic.js): its paint */
export function paintLotCar(car, paint) {
  car.paint = [Math.fround(paint[0]), Math.fround(paint[1]), Math.fround(paint[2])];
  car.repaint(car);
}
/** A frame of the parked cars set moving */
export function stepParkedCars(dt) { looseParkedCars.step(dt); }

let sharedMaterials = null, sharedFarGeometry = null;
/** The bays of a lot: laid out by hand, or its rows (js/ground-markings-area.js) */
const baysOf = (lot) => (HAND_LOTS[lot.id]?.deck ? [...rowBays(lotRowsOf(lot)).filter((b) => !nearDeck(b.x, b.z)), ...DECK_BAYS] : HAND_LOTS[lot.id]
  ? HAND_LOTS[lot.id].bays.map(([x, z, angle, w, l, occupied, kind, pitch]) => ({ x, z, ux: Math.sin(angle), uz: Math.cos(angle), w, l, occupied: !!occupied, kind: kind || null, pitch: !!pitch, shared: 0 }))
  : rowBays(lotRowsOf(lot)));
/**
 * The car parks in `region` (js/quality.js regions: everything on the desktop profile; on the mobile one
 * js/world-stream.js asks for its cells round the player, one group each), added to `scene` (or the group passed).
 */
export function buildParking(scene, region = worldRegion()) {
  const group = new THREE.Group();
  group.name = 'Parking';
  group.userData.terrain = 'absolute'; // laid on the terrain here
  scene.add(group);
  // (the mobile profile, js/quality.js worldRadius: only the car parks of the cell being built)
  const lots = ALL_LOTS.filter((lot) => !lot.ring?.length ? region.all : region.owns(lot.ring[0], lot.ring[1]));
  const bays = [];
  for (const lot of lots) {
    const own = baysOf(lot), colour = lineColour(lot, own.length);
    for (const b of own) bays.push({ ...b, lot: lot.id, colour, kerb: lot.kerb || 0 });
  }

  // Asphalt (one merged mesh), pushed back in depth under the streets and the lines
  const surfaces = lots.map(lotSurface).filter(Boolean);
  for (const g of surfaces) g.deleteAttribute('uv'); // (the streets' asphalt is painted by its place in the world)
  if (surfaces.length) {
    const material = snowyStreet(createRoadSurfaceMaterial(), { cover: 0.85 });
    material.polygonOffset = true; material.polygonOffsetFactor = 1; material.polygonOffsetUnits = 2;
    const asphalt = new THREE.Mesh(mergeGeometries(surfaces, false), material);
    surfaces.forEach((g) => g.dispose());
    asphalt.name = 'Parking asphalt';
    asphalt.receiveShadow = true;
    group.add(asphalt);
  }

  // Lines (one merged mesh), pulled forward over the asphalt
  const lineGeometries = [];
  const painted = bays.filter((b) => !b.pitch && !b.storey);
  for (const [storey, heightAt] of [['roof', deckAt], ['lower', lowerFloor]]) {
    const g = bayLines(bays.filter((b) => b.storey === storey), null, heightAt);
    if (g) lineGeometries.push(g);
  }
  for (const levelY of [null, ...new Set(painted.map((b) => LEVEL_LOTS[b.lot]?.y).filter((y) => y !== undefined))]) {
    const some = painted.filter((b) => (LEVEL_LOTS[b.lot]?.y ?? null) === levelY);
    for (let i = 0; i < some.length; i += 400) { const g = bayLines(some.slice(i, i + 400), levelY); if (g) lineGeometries.push(g); }
  }
  if (lineGeometries.length) {
    const material = snowyStreet(createRoadPaintMaterial(), { paint: true });
    material.polygonOffset = true; material.polygonOffsetFactor = -1; material.polygonOffsetUnits = -4;
    const lines = new THREE.Mesh(mergeGeometries(lineGeometries, false), material);
    lineGeometries.forEach((g) => g.dispose());
    lines.name = 'Parking bay lines';
    lines.receiveShadow = true;
    lines.renderOrder = 2; // (after the asphalt and the yards, js/vector-ground.js: both see-through, the later one lies on top)
    group.add(lines);
  }

  // The car parks levelled on their retaining walls (js/level-lots.js): the walls and railings, solid
  const level = buildLevelLots(lots);
  for (const mesh of level.meshes) group.add(mesh);

  // The cars, sedans and SUVs in the traffic's materials
  const cars = [];
  bays.forEach((b, i) => {
    if (!b.occupied) return;
    const van = VANS.length && hash(i * 19 + 11) < VAN_SHARE ? VANS[hash(i * 23 + 2) < 0.5 ? 0 : 1] : null;
    const kind = b.kind || van || KINDS[hash(i * 7 + 3) < 0.55 ? 0 : 1];
    const palette = b.kind || van === 'pv5cargo' ? CAMPER_PALETTE : PALETTE;
    const col = new THREE.Color(palette[Math.floor(hash(i * 13 + 5) * palette.length)]);
    // Nose in or nose out (along the kerb: the way the traffic goes)
    const flip = !b.kerb && hash(i * 31 + 7) < 0.35 ? -1 : 1;
    const key = b.key || bayKey(b.x, b.z);
    cars.push({ key, x: b.x, z: b.z, ux: b.ux * flip, uz: b.uz * flip, kind, col, taken: lotCars.isTaken(key), stays: b.kerb === 2 || !!b.stays, storey: b.storey, y: b.storey === 'lower' ? lowerFloor(b.x, b.z) : undefined }); // (stays: beside the buses' lane, nobody pulls out across it, nor from the parking deck)
  });

  // Far: the lofted proxies (no shadows), one instanced mesh per body type holding the cars of the 200 m cells within FAR,
  // refilled when a cell comes or goes (a mesh per cell and type was ~80 draws, each with a copy of the body's vertices;
  // the cars behind the camera cost less than that). Near: the full cars (with wheels, casting shadows) within NEAR of the
  // camera, one instanced mesh per body type refilled as the camera moves, their proxies hidden meanwhile (a zero matrix)
  const cells = new Map();
  for (const c of cars) {
    const key = `${Math.floor(c.x / CELL)},${Math.floor(c.z / CELL)}`;
    if (!cells.has(key)) cells.set(key, { x: (Math.floor(c.x / CELL) + 0.5) * CELL, z: (Math.floor(c.z / CELL) + 0.5) * CELL, cars: Object.fromEntries(ALL_KINDS.map((k) => [k, []])) });
    cells.get(key).cars[c.kind].push(c);
  }
  const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const colliders = [...level.colliders];
  // A car on the ground where it stands: on the slope (pitched along the car, rolled across it), leaning on its springs
  // while it is being shoved (js/loose-cars.js)
  const pose = (c) => {
    const half = c.half, ux = Math.sin(c.heading), uz = Math.cos(c.heading), sx = -uz, sz = ux;
    const yf = surfaceHeight(c.x + ux * half, c.z + uz * half, c.y), yb = surfaceHeight(c.x - ux * half, c.z - uz * half, c.y);
    const yl = surfaceHeight(c.x - sx * 0.85, c.z - sz * 0.85, c.y), yr = surfaceHeight(c.x + sx * 0.85, c.z + sz * 0.85, c.y);
    e.set(-Math.atan2(yf - yb, 2 * half) + (c.pitch || 0), c.heading, Math.atan2(yr - yl, 1.7) + (c.roll || 0));
    // (on the ground as it is drawn: a street's, a car park's asphalt, a yard's)
    c.lift = drawnLift(c.x, c.z);
    c.y = (yf + yb) / 2 + c.lift;
    (c.matrix ||= new THREE.Matrix4()).compose(p.set(c.x, c.y, c.z), q.setFromEuler(e), one);
  };
  // Its collider where it stands (ground: its height range too, once the car has moved)
  const bound = (c, ground) => {
    const sn = Math.sin(c.heading), cs = Math.cos(c.heading), col = c.collider;
    const ex = Math.abs(sn) * c.half + Math.abs(cs) * c.halfWidth, ez = Math.abs(cs) * c.half + Math.abs(sn) * c.halfWidth;
    col.minX = c.x - ex; col.maxX = c.x + ex; col.minZ = c.z - ez; col.maxZ = c.z + ez;
    col.obb.cx = c.x; col.obb.cz = c.z; col.obb.cs = cs; col.obb.sn = sn;
    if (ground) { col.baseY = c.y; col.minY = c.y - 0.3; col.maxY = c.y + c.top; }
  };
  // A shoved car has moved (js/loose-cars.js): on the ground, solid and drawn where it is now, and found there
  function moved(c, controllers) {
    pose(c);
    if (!c.taken) {
      controllers.rebucketCollider(c.collider, () => bound(c, true));
      const inNear = c.near && c.nearSlot >= 0;
      if (c.ownBody) { c.ownBody.matrix.copy(c.matrix); c.ownBody.updateMatrixWorld(true); }
      else if (inNear || c.slot >= 0) setAt(inNear ? near[c.kind] : far[c.kind], inNear ? c.nearSlot : c.slot, c.matrix);
    }
    lotCars.add(c);
  }
  // Another paint (paintLotCar): in the far mesh now, in the near one with its next refill
  function repaint(c) {
    if (c.slot < 0) return;
    const { paintColor } = far[c.kind].geometry.attributes;
    paintColor.array.set(c.paint, c.slot * 3);
    paintColor.needsUpdate = true;
  }
  const parkedCells = [];
  // (a dented one is drawn by a body of its own, js/gta-damage.js: `ownBody`)
  const gone = (c) => c.taken || !!c.ownBody;
  const setAt = (mesh, slot, matrix) => { mesh.setMatrixAt(slot, matrix); mesh.instanceMatrix.needsUpdate = true; };
  // (the campers' bodies only where some stand: each is one more material to compile)
  const kinds = ALL_KINDS.filter((k) => KINDS.includes(k) || cars.some((c) => c.kind === k));
  const materials = sharedMaterials || (sharedMaterials = {}), farGeometry = sharedFarGeometry || (sharedFarGeometry = {});
  for (const k of kinds) {
    if (isPv5(k)) continue; // (js/kia-pv5.js: one material, vertices shared)
    materials[k] ||= createLoftedCarMaterial(BODY_SPECS[k]);
    farGeometry[k] ||= buildCarProxyGeometry(BODY_SPECS[k]);
  }
  const loftedMesh = (geo, kind, n) => {
    geo.setAttribute('paintColor', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
    const state = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) state[i * 4] = LAMPS_OUT;
    geo.setAttribute('carState', new THREE.InstancedBufferAttribute(state, 4));
    return new THREE.InstancedMesh(geo, materials[kind], n);
  };
  for (const cell of cells.values()) {
    const entry = { x: cell.x, z: cell.z, cars: [], shown: false };
    for (const kind of kinds) {
      const list = cell.cars[kind];
      if (!list.length) continue;
      const spec = PV5_KINDS[kind] || BODY_SPECS[kind], half = (spec.zFront - spec.zRear) / 2;
      for (const c of list) {
        const hw = BODY[kind].halfWidth;
        c.heading = Math.atan2(c.ux, c.uz); c.half = half; c.halfWidth = hw; c.top = BODY[kind].top;
        c.mass = LOOSE_MASS[kind]; c.setTaken = setTaken; c.moved = moved; c.repaint = repaint; c.setOwnBody = setOwnBody;
        pose(c);
        c.paint = [Math.fround(c.col.r), Math.fround(c.col.g), Math.fround(c.col.b)];
        c.slot = c.nearSlot = -1; c.near = false; // (its places in the far and the near mesh)
        entry.cars.push(c);
        // (loose: js/controllers.js shoves the car instead of stopping dead at it)
        c.collider = { minY: 0, maxY: c.top, obb: { cx: c.x, cz: c.z, hx: hw, hz: half, cs: 1, sn: 0 }, loose: c };
        bound(c, !!c.storey); // (on a parking deck: at its height already, js/terrain.js liftColliders leaves it)
        if (!c.taken) colliders.push(c.collider);
        lotCars.add(c);
      }
    }
    parkedCells.push(entry);
  }
  const far = {};
  for (const kind of kinds) {
    const n = cars.filter((c) => c.kind === kind).length;
    if (!n) continue;
    const mesh = far[kind] = isPv5(kind) ? createPv5Mesh(kind, 'far', n) : loftedMesh(farGeometry[kind].clone(), kind, n);
    mesh.count = 0;
    mesh.visible = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.name = `Parked ${kind} far`;
    mesh.userData.dynamic = true; // (its cars come and go: not recorded, js/static-draws.js)
    group.add(mesh);
  }
  // The cars of the cells within FAR, packed
  function fillFar() {
    for (const kind of kinds) {
      const mesh = far[kind];
      if (!mesh) continue;
      const paint = mesh.geometry.attributes.paintColor;
      let n = 0;
      for (const cell of parkedCells) for (const c of cell.cars) {
        if (c.kind !== kind) continue;
        c.slot = cell.shown ? n++ : -1;
        if (c.slot < 0) continue;
        mesh.setMatrixAt(c.slot, c.matrix);
        paint.array.set(c.paint, c.slot * 3);
      }
      mesh.count = n;
      mesh.visible = n > 0;
      if (!n) continue;
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius += 15; // (room for the cars shoved out of their bays)
      // (after the sphere: a zero matrix would stretch it to the origin)
      for (const cell of parkedCells) if (cell.shown) for (const c of cell.cars) if (c.kind === kind && (c.near || gone(c))) mesh.setMatrixAt(c.slot, hidden);
      mesh.instanceMatrix.needsUpdate = true;
      paint.needsUpdate = true;
    }
  }
  // (capacity at least one: WebGPU rejects zero-sized buffers)
  const near = Object.fromEntries(kinds.map((kind) => {
    const n = Math.max(1, cars.filter((c) => c.kind === kind).length);
    const mesh = isPv5(kind) ? createPv5Mesh(kind, 'near', n, { wheels: true }) : loftedMesh(buildCarGeometry(BODY_SPECS[kind], true), kind, n);
    mesh.count = 0;
    mesh.visible = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = `Parked ${kind} near`;
    mesh.userData.dynamic = true;
    group.add(mesh);
    return [kind, mesh];
  }));

  // Every 0.3 s: the cells within FAR show their proxies; the cars within NEAR (NEAR + 12 m to leave) the full model
  let last = -1e9, lastCamera = null;
  const nearCars = [];
  function update(camera) {
    const now = performance.now();
    if (now - last < 300) return;
    last = now;
    lastCamera = camera;
    nearCars.length = 0;
    const reach = NEAR + 12 + CELL * 0.71;
    let refill = false;
    for (const c of parkedCells) {
      const d = Math.hypot(c.x - camera.x, c.z - camera.z);
      if (c.shown !== d < farNow()) { c.shown = d < farNow(); refill = true; }
      if (d > reach && !c.anyNear) continue;
      let any = false;
      for (const car of c.cars) {
        if (gone(car)) continue;
        const dc = Math.hypot(car.x - camera.x, car.y - camera.y, car.z - camera.z);
        const isNear = dc < (car.near ? NEAR + 12 : NEAR);
        if (isNear !== car.near) {
          car.near = isNear;
          if (car.slot >= 0) setAt(far[car.kind], car.slot, isNear ? hidden : car.matrix);
        }
        if (isNear) { nearCars.push(car); any = true; }
      }
      c.anyNear = any;
    }
    if (refill) fillFar();
    for (const kind of kinds) {
      const mesh = near[kind], paint = mesh.geometry.attributes.paintColor;
      let n = 0;
      for (const car of nearCars) {
        if (car.kind !== kind) continue;
        mesh.setMatrixAt(n, car.matrix);
        paint.array.set(car.paint, n * 3);
        car.nearSlot = n;
        n++;
      }
      mesh.count = n;
      mesh.visible = n > 0;
      if (n) {
        mesh.instanceMatrix.needsUpdate = true;
        paint.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
    }
  }

  // A car goes out of its bay or back into it (takeLotBay, returnLotBay): at once, not at the next refill
  function setTaken(car, taken, controllers) {
    if (car.taken === taken) return;
    car.taken = taken;
    car.near = false;
    if (taken) looseParkedCars.drop(car);
    if (car.slot >= 0) setAt(far[car.kind], car.slot, gone(car) ? hidden : car.matrix);
    if (taken) {
      const i = colliders.indexOf(car.collider);
      if (i >= 0) colliders.splice(i, 1);
      controllers?.removeColliders([car.collider]);
    } else {
      liftColliders([car.collider]); // (a cell built with the bay empty has not been lifted with the rest)
      colliders.push(car.collider);
      controllers?.addColliders([car.collider]);
    }
    last = -1e9;
    if (lastCamera) update(lastCamera);
  }
  // Drawn by `body` from now on (dented), or by the shared meshes again (null)
  function setOwnBody(car, body) {
    car.ownBody = body;
    car.near = false;
    if (body) { body.matrix.copy(car.matrix); body.updateMatrixWorld(true); }
    if (car.slot >= 0) setAt(far[car.kind], car.slot, gone(car) ? hidden : car.matrix);
    last = -1e9;
    if (lastCamera) update(lastCamera);
  }
  const dispose = () => { for (const c of cars) { looseParkedCars.drop(c); lotCars.remove(c); } };

  group.userData.stats = { lots: lots.length, bays: bays.length, cars: cars.length, cells: cells.size };
  if (region.all) console.info(`[parking] ${lots.length} lots, ${bays.length} bays, ${cars.length} parked cars in ${cells.size} cells`);
  return { group, update, colliders, dispose, stats: group.userData.stats };
}

/** The bays of one lot as buildParking lays them out: [{ x, z, ux, uz, w, l, occupied }] (`occupied`: a parked car stands
 *  there; the missions' marshal, js/missions-resort.js, sends cars to the free ones) */
export function lotBays(lotId) {
  const lot = ALL_LOTS.find((l) => l.id === lotId);
  return lot ? baysOf(lot).filter((b) => !b.pitch).map(({ x, z, ux, uz, w, l, occupied }) => ({ x, z, ux, uz, w, l, occupied })) : [];
}
