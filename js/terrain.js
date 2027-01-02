import { lakeFloor } from './davos-lake.js';
import * as THREE from 'three/webgpu';
import { heightAround } from './terrain-around.js';
import { parseTerrain, cellOn, cellAt, gridHeight, gridHeightOn, gridNormal, subdivideTriangles, cutToGrid, splitAtCuts, cutOf, cutRegion, fillCuts, gridLevels, pickLevel, cutTriangles, fineSlot, fineIn, clearFine, lowerGround, plainHeight, plainHeightOn, sparseArray } from './terrain-grid.js';
import { loadBinary } from './load-binary.js';
import { unpack } from './packed-terrain.js';
import { cutAtGrid } from './ground-geometry.js';
import { DAVOS_DATA } from './davos-geodata.js';
import { QUALITY } from './quality.js';
import { tunnelProfile, openRuns, runRects, sideRects, isDrivableTunnel, isGallery, GALLERY_FOOT, SEEHORN_GALLERY } from './tunnel-profile.js';
import { funicularTunnels } from './funicular-track.js';
import { createBenches, outsideQuads } from './path-bench.js';
import { deckLimit, fitBridgeEnds } from './bridge-ends.js';
import { channelAt, channelGround, stretchCorners, subtractQuads } from './channels.js';
import { inFlatRing, inPairRing } from './ring.js';
import { ringBounds, ringDistance } from './ground-geometry.js';

// Zurich's relief for the engine (which was written for a flat Manhattan at y = 0).
//  - groundHeight(x, z): the bare-earth surface (swissALTI3D, data/davos-terrain.bin, with the bridgeheads raised and
//    the tunnel ramps filled below), exactly as the terrain mesh draws it (see terrain-grid.js).
//  - deckHeight(x, z): the surveyed deck of the bridge under (x, z) (tools/build-davos-geodata.mjs, roads[].ys), or NaN.
//  - surfaceHeight(x, z, nearY): what an actor at height ~nearY stands on: the deck when on a bridge, unless it is
//    clearly passing underneath on land (the Hardbrücke spans streets and the tracks; there is no going under a bridge
//    over the water).
//  - Static geometry built flat by the engine is laid onto the surface afterwards: drapeOverlay() for ground layers
//    (roads, paths, lawns, rivers: subdivided and lifted vertex by vertex), placeOnTerrain() for everything else
//    (street furniture, trees, facades, …).

const TERRAIN_URL = new URL('../data/davos-terrain.bin', import.meta.url), AROUND_URL = new URL('../data/davos-surroundings.bin', import.meta.url);

// Heights of the drawn surfaces above the terrain. The engine's flat world has the roadway at 0 and raised sidewalks
// (0.22 m, city-config.js TOWN_BOUNDS.sidewalkHeight); here the terrain itself is the sidewalk, and the roads are
// laid on it (city-grid.js: 0.06 m layer + drapeOverlay's 0.05 m lift).
export const ROAD_TOP = 0.11;
export const SIDEWALK_TOP = 0;
// The raised sidewalks along the streets (js/city-grid.js): their top over the ground, and where they lie
export const RAISED_SIDEWALK_TOP = 0.16;
const RAISED_CELL = 16;
const raisedCells = new Map();
/** Registers a raised sidewalk piece (a polygon, [{ x, z }]) for sidewalkRise(); `owner`: whoever built it
 *  (js/world-stream.js: a cell, whose pieces go with it, removeRaisedSidewalks); `rise`: its top over the ground (the
 *  stations' platforms stand higher than the sidewalks, js/landmark-buildings.js) */
export function addRaisedSidewalk(poly, owner = null, rise = RAISED_SIDEWALK_TOP) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of poly) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
  const piece = { poly, minX, maxX, minZ, maxZ, owner, rise };
  for (let ix = Math.floor(minX / RAISED_CELL); ix <= Math.floor(maxX / RAISED_CELL); ix++) {
    for (let iz = Math.floor(minZ / RAISED_CELL); iz <= Math.floor(maxZ / RAISED_CELL); iz++) {
      const k = ix * 65536 + iz;
      if (!raisedCells.has(k)) raisedCells.set(k, []);
      raisedCells.get(k).push(piece);
    }
  }
}
/** How many raised sidewalk pieces are registered, and by how many owners (for the probes and the tests) */
export function raisedSidewalkStats() {
  const pieces = new Set(), owners = new Set();
  for (const list of raisedCells.values()) for (const piece of list) { pieces.add(piece); owners.add(piece.owner); }
  return { pieces: pieces.size, owners: owners.size };
}
/** Forgets the raised sidewalk pieces registered by `owner` (their slabs are gone) */
export function removeRaisedSidewalks(owner) {
  for (const [k, list] of raisedCells) {
    const kept = list.filter((piece) => piece.owner !== owner);
    if (kept.length === list.length) continue;
    if (kept.length) raisedCells.set(k, kept); else raisedCells.delete(k);
  }
}
/** How far the surface at (x, z) stands over the ground on a raised sidewalk or platform (its rise), else 0 */
export function sidewalkRise(x, z) {
  const list = raisedCells.get(Math.floor(x / RAISED_CELL) * 65536 + Math.floor(z / RAISED_CELL));
  if (!list) return 0;
  let top = 0;
  for (const { poly, minX, maxX, minZ, maxZ, rise } of list) {
    if (x < minX || x > maxX || z < minZ || z > maxZ) continue;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
    }
    if (inside) top = Math.max(top, rise);
  }
  return top;
}
const ENGINE_SIDEWALK = 0.22;
// Flat-world objects standing on the engine's sidewalks (their base at 0.15-0.3 m) stand on the terrain instead
const sidewalkDrop = (base) => (base >= 0.15 && base <= 0.3 ? ENGINE_SIDEWALK - SIDEWALK_TOP : 0);

// (parsed in a function of its own: the downloaded file, awaited in this module's top level, would stay alive with it)
const loadTerrain = async () => {
  const [ground, around] = await Promise.all([TERRAIN_URL, AROUND_URL].map(async (url) => unpack(await loadBinary(url)))), grid = parseTerrain(ground);
  grid.around = heightAround(grid, around, (x, z) => plainHeight(grid, x, z)); // (a stream's bed at the edge asks for the ground beyond it)
  grid.aroundCell = 64; // m: the cells of its inner ring
  grid.aroundFile = around; // (js/surroundings.js builds the relief from it)
  return grid;
};
export const TERRAIN = await loadTerrain();
/** Whether node (i, j) is a corner of a mapped cell */
const nodeOn = (i, j) => cellOn(TERRAIN, i, j) || cellOn(TERRAIN, i - 1, j) || cellOn(TERRAIN, i, j - 1) || cellOn(TERRAIN, i - 1, j - 1);

// The rivers and the lake (DAVOS_DATA.water rings, flat [x, z, …])
const pip = (ring, x, z) => { let inside = false; for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) { if ((ring[i + 1] > z) !== (ring[j + 1] > z) && x < ((ring[j] - ring[i]) * (z - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) inside = !inside; } return inside; };
// (without a riverbed mapped as an area that has its channel, js/channels.js: one may go under its bridges)
const WATER = DAVOS_DATA.water.filter((w) => w.kind !== 'river' || !TERRAIN.channels).map((w) => {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < w.ring.length; i += 2) { minX = Math.min(minX, w.ring[i]); maxX = Math.max(maxX, w.ring[i]); minZ = Math.min(minZ, w.ring[i + 1]); maxZ = Math.max(maxZ, w.ring[i + 1]); }
  return { ring: w.ring, holes: w.holes || [], minX, maxX, minZ, maxZ };
});
const inWater = (x, z) => WATER.some((w) => x >= w.minX && x <= w.maxX && z >= w.minZ && z <= w.maxZ && pip(w.ring, x, z) && !w.holes.some((h) => pip(h, x, z)));

// Bridgeheads: the survey lowers the ground under bridges towards the river, bridgeheads included. The data tool lists
// where the surveyed road is higher (DAVOS_DATA.terrainPatches); the ground rises smoothly to meet it there (never
// inside the rivers and the lake).
//
// Overpasses: a road bridge over a street at ground level (the Meierhofstrasse over the Prättigauerstrasse at Wolfgang).
// The 8 m grid cannot hold the cut the street runs in: the embankments' nodes stand a cell beside the carriageway, the
// triangles between pull its edges metres up, and the bridgeheads' patches add humps under the deck (in winter a white
// wall the street seemed to run into). So under a deck the street's corridor is laid at the street's level, the patches
// keep out of it, and js/city-grid.js stands the abutments (concrete walls up to the deck) along its sides.
const OVERPASS = { VERGE: 1.5, CLEARANCE: 4.5, RAIL_CLEARANCE: 3, WING: 2 }; // (a lower deck is a bridgehead meeting a street, not a span over it; a track's deck is thinner, tools/underpass.mjs RAIL_OVERPASS)
export const OVERPASSES = [];
{
  const { cols, rows, cell, minX, minZ, heights } = TERRAIN;
  const raw = (x, z) => gridHeight(TERRAIN, x, z);
  const DRIVE = /^(primary|secondary|tertiary|residential|unclassified|living_street|service)(_link)?$/;
  // (and the rail bridges over a street, the RhB over the Mattastrasse: tools/build-davos-terrain.mjs has left the street
  // its level under the deck already, the fine level holds the step — no corridor to lower, the abutments and the deck)
  const decks = [...DAVOS_DATA.roads.filter((r) => r.bridge && !r.tunnel && r.ys && DRIVE.test(r.kind)),
    ...DAVOS_DATA.railways.filter((r) => r.bridge && !r.tunnel && r.ys && /^(rail|narrow_gauge)$/.test(r.kind))];
  // (the street of a road underpass, tools/underpass.mjs, has its lid and walls already)
  const underpassIds = new Set((DAVOS_DATA.underpasses || []).map((u) => u.id));
  const streets = DAVOS_DATA.roads.filter((r) => !r.bridge && !r.tunnel && DRIVE.test(r.kind) && r.width >= 2.8 && !underpassIds.has(r.id));
  // (each street's box first: a deck crosses a handful of the valley's two thousand)
  const boxes = streets.map(({ pts }) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); z0 = Math.min(z0, pts[i + 1]); z1 = Math.max(z1, pts[i + 1]); } return { x0: x0 - 1, x1: x1 + 1, z0: z0 - 1, z1: z1 + 1 }; });
  for (const d of decks) for (let i = 0; i + 3 < d.pts.length; i += 2) {
    const ax = d.pts[i], az = d.pts[i + 1], bx = d.pts[i + 2], bz = d.pts[i + 3];
    const near = streets.filter((_, q) => Math.max(ax, bx) >= boxes[q].x0 && Math.min(ax, bx) <= boxes[q].x1 && Math.max(az, bz) >= boxes[q].z0 && Math.min(az, bz) <= boxes[q].z1);
    for (const r of near) for (let k = 0; k + 3 < r.pts.length; k += 2) {
      const cx = r.pts[k], cz = r.pts[k + 1], ex = r.pts[k + 2], ez = r.pts[k + 3];
      const den = (bx - ax) * (ez - cz) - (bz - az) * (ex - cx);
      if (Math.abs(den) < 1e-9) continue;
      const t = ((cx - ax) * (ez - cz) - (cz - az) * (ex - cx)) / den, u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / den;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t, deckY = d.ys[i / 2] + (d.ys[i / 2 + 1] - d.ys[i / 2]) * t, roadY = raw(x, z);
      const rail = !DRIVE.test(d.kind);
      if (deckY - roadY < (rail ? OVERPASS.RAIL_CLEARANCE : OVERPASS.CLEARANCE)) continue;
      const L = Math.hypot(ex - cx, ez - cz), ux = (ex - cx) / L, uz = (ez - cz) / L;
      const dl = Math.hypot(bx - ax, bz - az), sin = Math.abs(((bx - ax) * uz - (bz - az) * ux) / dl);
      if (sin < 0.3) continue;
      // `along`: half the deck's footprint along the street; `wall`: the abutments' faces from the street's centre
      // (`dx, dz`: the deck's own direction, the track's or road's across the street)
      OVERPASSES.push({ x, z, ux, uz, dx: (bx - ax) / dl, dz: (bz - az) / dl, deckY, roadY, along: deckHalfWidth(d) / sin, wall: r.width / 2 + OVERPASS.VERGE, name: d.name, under: r.name, rail });
    }
  }
  // The nodes of the corridor under each deck, out to a cell beyond the abutments' faces (behind them, under the walls),
  // go down to the street's level: the raw ground at its centreline (the road bed of tools/build-davos-terrain.mjs)
  const bed = [];
  for (const o of OVERPASSES) {
    if (o.rail) continue;
    const S = o.along + OVERPASS.WING, V = o.wall + cell, R = Math.hypot(S, V);
    for (let j = Math.max(0, Math.ceil((o.z - R - minZ) / cell)); j <= Math.min(rows - 1, Math.floor((o.z + R - minZ) / cell)); j++) {
      for (let i = Math.max(0, Math.ceil((o.x - R - minX) / cell)); i <= Math.min(cols - 1, Math.floor((o.x + R - minX) / cell)); i++) {
        const nx = minX + i * cell, nz = minZ + j * cell;
        const s = (nx - o.x) * o.ux + (nz - o.z) * o.uz, v = (nx - o.x) * -o.uz + (nz - o.z) * o.ux;
        if (Math.abs(s) <= S && Math.abs(v) <= V) bed.push([j * cols + i, raw(o.x + o.ux * s, o.z + o.uz * s)]);
      }
    }
  }
  // (but not round a rail bridge's abutments over a street: the terrain build laid them and the embankment behind,
  // tools/underpass.mjs RAIL_OVERPASS — raised to the deck there, the street under it would climb to the deck too)
  const byRailOverpass = (x, z) => OVERPASSES.some((o) => o.rail && Math.abs((x - o.x) * o.ux + (z - o.z) * o.uz) <= o.along + 12 && Math.abs((x - o.x) * -o.uz + (z - o.z) * o.ux) <= o.wall + 4);
  const C = TERRAIN.channels, k0 = (i, j) => j * cols + i, has = (k) => k >= 0 && !!(C.mask[k >> 3] & (1 << (k & 7))), nearChannel = (k) => !!C && (has(k) || has(k - 1) || has(k - cols) || has(k - cols - 1));
  for (const { x, z, h, r } of DAVOS_DATA.terrainPatches || []) {
    for (let j = Math.max(0, Math.ceil((z - r - minZ) / cell)); j <= Math.min(rows - 1, Math.floor((z + r - minZ) / cell)); j++) {
      for (let i = Math.max(0, Math.ceil((x - r - minX) / cell)); i <= Math.min(cols - 1, Math.floor((x + r - minX) / cell)); i++) {
        const nx = minX + i * cell, nz = minZ + j * cell, d = Math.hypot(nx - x, nz - z);
        if (d > r || inWater(nx, nz) || byRailOverpass(nx, nz) || nearChannel(k0(i, j))) continue; // (by a stream's channel the ground is laid to the decks already, tools/build-channels.mjs)
        const t = 1 - d / r, w = t * t * (3 - 2 * t), k = j * cols + i;
        heights[k] = Math.max(heights[k], heights[k] + (h - heights[k]) * w);
      }
    }
  }
  for (const [k, y] of bed) heights[k] = Math.min(heights[k], y);
}
export const groundHeight = (x, z) => gridHeight(TERRAIN, x, z);
/** The ground without the streams' channels (js/channels.js): level from bank to bank over them */
export const bankHeight = (x, z) => plainHeight(TERRAIN, x, z);
/** The stream's channel at (x, z), or null (js/channels.js channelAt: `wet` in its water, `bank` 0 at the foot … 1 at the rim) */
export const streamAt = (x, z) => channelAt(TERRAIN, x, z);
// The paths and tracks, level benches drawn over the slope (js/path-bench.js, js/city-grid.js): the height of the bench
// under (x, z), NaN off them; and the ground with them, for whatever walks or lies along a path
// (on the ground without the streams' channels: a path along a bank keeps to it, one across a small stream spans it)
export const PATH_BENCHES = createBenches(DAVOS_DATA.roads, { ...TERRAIN, channels: null });
// (`pad`: also within that many metres of a bench's edge, 2 at most)
export const benchHeight = (x, z, pad = 0) => PATH_BENCHES.heightAt(x, z, pad);
export const trodHeight = (x, z, pad = 0) => { const g = gridHeight(TERRAIN, x, z), b = PATH_BENCHES.heightAt(x, z, pad); return b > g ? b : g; };
// (what is laid along a trail: over a stream's channel level from bank to bank, on its footbridge)
const DECK_SNOW = 0.12, DECK_ROUND = [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]; // m
const TRAIL_ON_DECK = 1.2; // m between a deck and the banks' level over the water: a trail there runs over the bridge, not under it
export const trodWide = (x, z) => {
  const g = plainHeight(TERRAIN, x, z), b = PATH_BENCHES.heightAt(x, z, 1.5), h = b > g ? b : g;
  if (FOOTBRIDGES.length) { const f = footbridgeAt(x, z); if (f > h) return f; }
  const d = deckHeight(x, z, false); // (on a bridge of the map on its deck, not over it)
  if (Math.abs(h - d) < TRAIL_ON_DECK) return d + DECK_SNOW;
  // (and up to its ends and edges, so that the snow between two points does not dip under the planks)
  for (const [a, b] of DECK_ROUND) { const e = deckHeight(x + a, z + b, false); if (Math.abs(h - e) < 0.6 && e + DECK_SNOW > h) return e + DECK_SNOW; }
  return h;
};
export const groundNormal = (x, z, out) => gridNormal(TERRAIN, x, z, out);

// --- Tunnels --------------------------------------------------------------------------------------------------------------
// The terrain is the surface of the mountain; the road and the track run below it on the grade of tunnel-profile.js.
// (Built on first use: the ground's fills further down this module are in by then.)
export const TUNNEL_ROOF = { road: 5.8, rail: 5.5 };
let roadTunnels = null, rhbTunnels = null, cutRects = null;
export const getRoadTunnels = () => roadTunnels || (roadTunnels = DAVOS_DATA.roads
  .filter((r) => r.tunnel && isDrivableTunnel(r.name))
  .map((r) => tunnelProfile(r, groundHeight, 5)));
export const getLandwasserTunnel = () => getRoadTunnels().find((t) => t.name === 'Landwassertunnel');
// (The tunnels of the line through the map: a way running off it, like the Vereina's, has no mouth to open.)
export const getRhBTunnels = () => {
  if (rhbTunnels) return rhbTunnels;
  const inside = (x, z) => cellAt(TERRAIN, x, z) >= 0;
  return rhbTunnels = DAVOS_DATA.railways
    .filter((r) => r.kind === 'narrow_gauge' && r.tunnel && r.pts.length >= 4 && inside(r.pts[0], r.pts[1]) && inside(r.pts.at(-2), r.pts.at(-1)))
    .map((r) => tunnelProfile(r, groundHeight, 3));
};
// The funiculars' tunnels (js/funicular-track.js): the track's own grade line, a bore 5.2 m wide
export const getFunicularTunnels = () => funicularTunnels();
const allTunnels = () => [...getRoadTunnels(), ...getRhBTunnels()]; // (the ones to walk and drive through)
const roofOf = (profile) => getRoadTunnels().includes(profile) ? TUNNEL_ROOF.road : TUNNEL_ROOF.rail;
/** The stretches of a tunnel open to the sky (tunnel-profile.js openRuns) */
export const tunnelOpenRuns = (profile) => profile.openRuns || (profile.openRuns = profile.id === SEEHORN_GALLERY ? [{ from: 0, to: profile.length }] : profile.funicular ? [...(funicularTunnelParts(profile)?.galleries || []), ...(funicularTunnelParts(profile)?.approaches || [])] : openRuns(profile, groundHeight, roofOf(profile)));
/**
 * A funicular tunnel's parts: the enclosed stretch { from, to } (the portals: where the ground first rises over
 * the track, or the station underground at the path's end) and in it the `galleries`, where the mountain is too thin
 * for a bore (under the roof plus a metre of cover): there the terrain is cut and js/tunnels.js closes a concrete box
 * (cut and cover). Outside [from, to] the track runs in the open (on its bed, js/bergbahnen.js). Null: no portal at all.
 */
// Portals in a house, past where the ground falls away below the track (swissALTI3D has no ground under a house over
// the track): the enclosed stretch reaches the house's far wall, js/bergbahnen.js carves the bore through the house.
// Davos Dorf: the Parsennbahn leaves its tunnel through the house at the Palüdastrasse (swisstopo's map, SWISSIMAGE)
const FUNICULAR_HOUSE_PORTALS = [{ funicular: 'Parsennbahn|2200', x: 525.9, z: -1629.3 }];
export function funicularTunnelParts(t) {
  if (t.parts !== undefined) return t.parts;
  const half = t.width / 2, roof = TUNNEL_ROOF.rail, n = Math.max(2, Math.ceil(t.length));
  const S = [];
  for (let i = 0; i <= n; i++) {
    const s = t.length * i / n, p = t.at(s), side = [-half, 0, half].map((o) => groundHeight(p.x - p.dz * o, p.z + p.dx * o));
    S.push({ s, under: side[1] - p.y, side: Math.max(...side) - p.y, cover: Math.min(...side) - p.y - roof });
  }
  // (the stretch reaches some 24 m past the mapped tunnel: the portal is where the ground over the track begins)
  const inside = S.filter((q) => q.under >= 0.2);
  let from = t.stationStart ? 0 : inside[0]?.s, to = t.stationEnd ? t.length : inside.at(-1)?.s;
  if (from === undefined || to === undefined || to - from < 4) return (t.parts = null);
  for (const h of FUNICULAR_HOUSE_PORTALS) {
    const p = h.funicular === t.funicular && t.project(h.x, h.z, 3, true);
    if (!p) continue;
    if (!t.stationEnd && p.s > to && p.s - to < 30) to = p.s;
    if (!t.stationStart && p.s < from && from - p.s < 30) from = p.s;
  }
  // (a bore needs some cover; deep inside, out of sight of the portals, a thin one will do: no cut there)
  const mouths = [...(t.stationStart ? [] : [from]), ...(t.stationEnd ? [] : [to])];
  for (const q of S) q.covered = q.cover >= 0.3 || (q.cover >= -1.5 && mouths.every((m) => Math.abs(q.s - m) > 45));
  const galleries = [];
  let start = null;
  for (const q of S) {
    const open = q.s >= from && q.s <= to && !q.covered;
    if (open && start === null) start = q.s;
    if ((!open || q === S.at(-1)) && start !== null) { galleries.push({ from: start, to: open ? q.s : Math.max(start, q.s - t.length / n) }); start = null; }
  }
  const merged = [];
  for (const r of galleries) { if (merged.length && r.from - merged.at(-1).to < 8) merged.at(-1).to = r.to; else if (r.to - r.from > 0.5) merged.push({ ...r }); }
  // The cuts before the portals: where the slope beside the track stands over it, retaining walls (no more than 20 m out)
  const approaches = [];
  for (const [m, dir] of [[from, -1], ...(t.stationEnd ? [] : [[to, 1]])]) {
    if ((dir < 0 && t.stationStart)) continue;
    let end = m;
    for (const q of S) if ((q.s - m) * dir > 0 && (q.s - m) * dir <= 20 && q.side > 0.3) end = dir < 0 ? Math.min(end, q.s - 1) : Math.max(end, q.s + 1);
    if (end !== m) approaches.push(dir < 0 ? { from: Math.max(0, end), to: m } : { from: m, to: Math.min(t.length, end) });
  }
  return (t.parts = { from, to, galleries: merged, approaches });
}
/** Whether the funicular track at (x, z) runs enclosed (in a bore or a gallery, from portal to portal) */
export function funicularEnclosedAt(x, z) {
  for (const t of getFunicularTunnels()) {
    if (x < t.minX - 3 || x > t.maxX + 3 || z < t.minZ - 3 || z > t.maxZ + 3) continue;
    const p = t.project(x, z, 3), parts = funicularTunnelParts(t);
    if (p && parts && p.s >= parts.from - 0.01 && p.s <= parts.to + 0.01) return true;
  }
  return false;
}
/** Whether the ground over a funicular's track is cut away at (x, z): its cut-and-cover galleries and the cuts before its portals */
export function funicularCutAt(x, z) {
  for (const t of getFunicularTunnels()) {
    if (x < t.minX - 4 || x > t.maxX + 4 || z < t.minZ - 4 || z > t.maxZ + 4) continue;
    const p = t.project(x, z, t.width / 2 + 0.5), parts = p && funicularTunnelParts(t);
    if (parts && [...parts.galleries, ...parts.approaches].some((r) => p.s >= r.from - 0.5 && p.s <= r.to + 0.5)) return true;
  }
  return false;
}
// Buildings one drives or walks through on two levels: a deck over a floor of its own that the terrain is cut out of (the
// Pischabahn's parking deck, js/pischa-deck.js). { minX, maxX, minZ, maxZ, deck(x, z), floor(x, z) (NaN outside), cuts }
const STOREYS = [];
export function addStorey(s) { STOREYS.push(s); openQuads = openCells = null; }
/** The storey at (x, z): { deck, floor } (NaN where it has none), or null outside every one; where floors lie over one another
 *  the one nearest to `nearY` */
export function storeyAt(x, z, nearY) {
  for (const s of STOREYS) {
    if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
    const floor = s.floor(x, z, nearY);
    if (floor === floor) return { deck: s.deck(x, z, nearY), floor };
  }
  return null;
}
/** The ceiling over somebody at (x, y, z) in a room (a storey's `ceiling`, js/parsenn-rooms.js), NaN under the sky */
export function ceilingAt(x, y, z) {
  for (const s of STOREYS) if (s.ceiling && x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ) { const c = s.ceiling(x, y, z); if (c === c) return c; }
  return NaN;
}
/** The rectangles (terrain-grid.js cutTriangles) these are cut out of the ground with, near a box */
export const storeyCuts = (x0, z0, x1, z1) => STOREYS.filter((s) => s.minX <= x1 && s.maxX >= x0 && s.minZ <= z1 && s.maxZ >= z0).flatMap((s) => s.cuts);
// Where the ground lies open to a way below it (`quads` of a storey, js/subways.js): nothing laid over the ground covers it
let openQuads = null;
const openings = () => openQuads || (openQuads = STOREYS.flatMap((s) => (s.quads || []).map((ring) => { const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]); return { ring, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) }; })));
/** The openings' quads touching a box */
export const openingsIn = (x0, x1, z0, z1) => openings().filter((q) => q.maxX > x0 && q.minX < x1 && q.maxZ > z0 && q.minZ < z1).map((q) => q.ring);
/** The ground in an opening where grass grows (a storey's `meadow`: banks, ramps that are a meadow), NaN elsewhere */
export function meadowFloor(x, z) {
  for (const s of STOREYS) if (s.meadow && x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) { const y = s.meadow(x, z); if (y === y) return y; }
  return NaN;
}
/** The floor of a way under a street that a Loipe takes (a storey's `trail`, js/subways.js), NaN elsewhere */
export function trailFloor(x, z) {
  for (const s of STOREYS) if (s.trail && x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ) { const y = s.floor(x, z); if (y === y) return y; }
  return NaN;
}
/** Whether (x, z) lies in an opening, `pad` m about it too */
export const inOpening = (x, z, pad = 0) => {
  const list = pad > OPEN_PAD ? openings() : (openCells || cellOpenings()).get(Math.floor(x / OPEN_CELL) * 65536 + Math.floor(z / OPEN_CELL));
  if (list) for (const q of list) if (x > q.minX - pad && x < q.maxX + pad && z > q.minZ - pad && z < q.maxZ + pad && (pad > 0 || inPairRing(q.ring, x, z))) return true;
  return false;
};
// (by cells: half a million trees and every metre of the walls ask, of some hundred and fifty quads)
const OPEN_CELL = 32, OPEN_PAD = 2;
let openCells = null;
function cellOpenings() {
  openCells = new Map();
  for (const q of openings()) for (let i = Math.floor((q.minX - OPEN_PAD) / OPEN_CELL); i <= Math.floor((q.maxX + OPEN_PAD) / OPEN_CELL); i++) for (let j = Math.floor((q.minZ - OPEN_PAD) / OPEN_CELL); j <= Math.floor((q.maxZ + OPEN_PAD) / OPEN_CELL); j++) {
    const k = i * 65536 + j, list = openCells.get(k);
    if (list) list.push(q); else openCells.set(k, [q]);
  }
  return openCells;
}
/** Triangles (positions, weights, sources, nudge as terrain-grid.js splits them) without what lies over an opening; null: none does */
function outOfOpenings({ positions: p, weights: w, sources, nudge }) {
  if (!openings().length) return null;
  const P = [], W = [], S = [], N = [];
  let any = false, last = 0;
  const keep = (from, to) => { for (let v = from; v < to; v++) { P.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]); W.push(w[v * 3], w[v * 3 + 1], w[v * 3 + 2]); S.push(sources[v]); if (nudge) N.push(nudge[v * 2], nudge[v * 2 + 1]); } };
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < p.length; i += 3) { if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i]; if (p[i + 2] < z0) z0 = p[i + 2]; if (p[i + 2] > z1) z1 = p[i + 2]; }
  const near = openings().filter((q) => q.maxX > x0 && q.minX < x1 && q.maxZ > z0 && q.minZ < z1);
  if (!near.length) return null;
  const n = p.length / 3;
  for (let v = 0; v < n; v += 3) {
    const i = v * 3, ax = Math.min(p[i], p[i + 3], p[i + 6]), bx = Math.max(p[i], p[i + 3], p[i + 6]), az = Math.min(p[i + 2], p[i + 5], p[i + 8]), bz = Math.max(p[i + 2], p[i + 5], p[i + 8]);
    const over = near.filter((q) => q.maxX > ax && q.minX < bx && q.maxZ > az && q.minZ < bz);
    if (!over.length) continue;
    const tri = [0, 1, 2].map((k) => { const o = v + k; return [p[o * 3], p[o * 3 + 1], p[o * 3 + 2], w[o * 3], w[o * 3 + 1], w[o * 3 + 2], nudge ? nudge[o * 2] : 0, nudge ? nudge[o * 2 + 1] : 0]; });
    const left = outsideQuads(tri, over.map((q) => q.ring));
    if (left.length === 1 && left[0] === tri) continue;
    any = true;
    keep(last, v); last = v + 3;
    for (const poly of left) for (let k = 2; k < poly.length; k++) for (const q of [poly[0], poly[k - 1], poly[k]]) { P.push(q[0], q[1], q[2]); W.push(q[3], q[4], q[5]); S.push(sources[v]); if (nudge) N.push(q[6], q[7]); }
  }
  if (!any) return null;
  keep(last, n);
  return { positions: Float32Array.from(P), weights: Float32Array.from(W), sources: Uint32Array.from(S), nudge: nudge ? Float32Array.from(N) : null };
}
const tunnelCuts = () => cutRects || (cutRects = [...allTunnels(), ...getFunicularTunnels()].flatMap((t) => [
  ...runRects(t, tunnelOpenRuns(t), t.width / 2 + 0.1),
  // (a gallery: GALLERY_FOOT m more on its valley side, where js/tunnels.js lays the foot of its wall)
  ...(isGallery(t.name) || t.id === SEEHORN_GALLERY ? sideRects(t, tunnelOpenRuns(t), t.width / 2, t.width / 2 + 0.1 + GALLERY_FOOT, galleryValley(t)) : [])
]));
/** The side of a gallery the valley lies on: +1 right of its centreline, -1 left (where the ground a few metres out is lower, mostly) */
export function galleryValley(t) {
  let votes = 0;
  for (let s = 5; s < t.length; s += 10) {
    const p = t.at(s), o = t.width / 2 + 4;
    votes += groundHeight(p.x - p.dz * o, p.z + p.dx * o) < groundHeight(p.x + p.dz * o, p.z - p.dx * o) ? 1 : -1;
  }
  return votes >= 0 ? 1 : -1;
}
export function railTunnelHeight(x, z) {
  for (const tunnel of getRhBTunnels()) { const p = tunnel.project(x, z, 4); if (p) return p.y; }
  return NaN;
}
/** The road tunnel at (x, z), whatever lies above it */
export function roadTunnelAt(x, z, margin = 6) {
  for (const t of getRoadTunnels()) {
    if (x < t.minX - margin || x > t.maxX + margin || z < t.minZ - margin || z > t.maxZ + margin) continue;
    const p = t.project(x, z, margin, true);
    if (p) return p;
  }
  return null;
}
const inTunnel = (x, z, nearY, margin) => {
  for (const t of allTunnels()) {
    if (x < t.minX - margin || x > t.maxX + margin || z < t.minZ - margin || z > t.maxZ + margin) continue;
    const p = t.project(x, z, t.width / 2 + margin, true);
    if (!p) continue;
    // (outside the Seehorn gallery's valley wall, on the path along its foot: not in it)
    if (t.id === SEEHORN_GALLERY && p.distance > t.width / 2) { const c = t.at(p.s); if ((z - c.z) * c.dx < (x - c.x) * c.dz) continue; }
    const g = groundHeight(x, z);
    // Entering at a mouth, or already down at the tunnel's level (not on the mountain above it)
    if ((g - p.y < 2 && nearY < g + 1.4) || Math.abs(nearY - p.y) < 2.5) return { p, t, g };
  }
  return null;
};
/** The floor of the tunnel someone at about `nearY` is in at (x, z), or NaN */
export function tunnelFloor(x, z, nearY) {
  if (!Number.isFinite(nearY)) return NaN;
  const hit = inTunnel(x, z, nearY, 3);
  return hit ? hit.p.y : NaN;
}
/** The ground under a camera at about `nearY`: the mountain, or the floor when it follows someone through a tunnel */
export function cameraGround(x, z, nearY) {
  const floor = tunnelFloor(x, z, nearY);
  if (Number.isFinite(floor)) return floor;
  const lake = lakeFloor(x, z); // (down in the drained lake, js/davos-lake.js)
  if (lake === lake) return lake;
  const storey = STOREYS.length ? storeyAt(x, z, nearY) : null;
  if (storey) return nearY < storey.deck - 1.2 || !(storey.deck === storey.deck) ? storey.floor : storey.deck;
  return groundHeight(x, z);
}
/** Keeps someone between a tunnel's walls: without them, the surface beyond the wall would be the top of the mountain */
export function constrainToTunnel(position, radius = 1.2) {
  const hit = inTunnel(position.x, position.z, position.y, 3);
  if (!hit) return false;
  const limit = hit.t.width / 2 - radius, { p, g } = hit;
  if (p.distance <= limit || g - p.y < 1) return false;
  const k = limit / p.distance;
  position.x = p.x + (position.x - p.x) * k;
  position.z = p.z + (position.z - p.z) * k;
  return true;
}

// --- Bridge decks -------------------------------------------------------------------------------------------------------
const DECK_CELL = 32;
/** Half width of a bridge's deck: a street's carriageway plus the sidewalks city-grid.js lays along it (width / 2 + 2.8 m; a lane
 *  or a track has none), a path, or a track bed. The deck slab and its parapets are drawn to this edge. */
export function deckHalfWidth(r) { return r.width ? r.width / 2 + (r.verge ?? (/^(footway|path|steps|cycleway|pedestrian|track|service|living_street)$/.test(r.kind) ? 0.6 : 3.2)) : 3; }
const deckCells = new Map();
let deckSegments = 0;
// The rail bridges' ends. A rail bridge between two tunnels (the RhB's short spans over the gullies below Wiesen) meets their tracks where they
// come out: a tunnel's grade starts on the ground at its mouth (tunnel-profile.js), the deck's surveyed height lay up to
// 1.8 m under it — a dip into each span. Its ends there take the mouth's height, in the data itself, so that the deck,
// the rails, the overhead line and the trains (deckHeight) all have it.
{
  const mouths = [];
  for (const r of DAVOS_DATA.railways) {
    if (r.kind !== 'narrow_gauge' || !r.tunnel || r.pts.length < 4) continue;
    mouths.push([r.pts[0], r.pts[1], r.mouthYs?.[0]], [r.pts.at(-2), r.pts.at(-1), r.mouthYs?.[1]]);
  }
  for (const r of DAVOS_DATA.railways) {
    if (r.kind !== 'narrow_gauge' || !r.bridge || r.tunnel || !r.ys || r.railMouths) continue;
    r.railMouths = true;
    for (const i of [0, r.ys.length - 1]) {
      const x = r.pts[i * 2], z = r.pts[i * 2 + 1];
      const m = mouths.find(([mx, mz]) => Math.hypot(mx - x, mz - z) < 1.5);
      if (m) { r.ys[i] = m[2] ?? groundHeight(m[0], m[1]); continue; }
      // (elsewhere the track's bed off the end, carried on to it, where it lies a few centimetres off the survey: the
      // terrain's ramp to the deck, tools/build-davos-terrain.mjs, takes the deck's ends from swissSURFACE3D, the
      // ys here from the bridge's own nodes — up to 0.15 m apart, a step at the abutment)
      const j = i ? i - 1 : 1, dx = x - r.pts[j * 2], dz = z - r.pts[j * 2 + 1], L = Math.hypot(dx, dz) || 1;
      const g1 = groundHeight(x + (dx / L) * 1.5, z + (dz / L) * 1.5), g3 = groundHeight(x + (dx / L) * 4.5, z + (dz / L) * 4.5);
      const bed = g1 - (g3 - g1) / 2;
      if (Math.abs(bed - r.ys[i]) < 0.3) r.ys[i] = bed;
    }
  }
}
// (the road bridges' ends: out of the channels and level with their roads, in the data itself too)
export const BRIDGE_ENDS = fitBridgeEnds(DAVOS_DATA.roads, groundHeight, streamAt, deckHalfWidth);
// (and nothing of the banks through the carriageway: the survey's bumps beside a stream, the ramps once raised to a deck that lies lower)
for (const r of DAVOS_DATA.roads) {
  if (!r.bridge || r.tunnel || !r.ys || r.width < 5) continue;
  const { box, limit } = deckLimit(r, deckHalfWidth(r));
  lowerGround(TERRAIN, ...box, (x, z) => { const top = limit(x, z); return groundHeight(x, z) - top < 1.2 ? top : Infinity; });
}
for (const list of [DAVOS_DATA.roads, DAVOS_DATA.railways]) {
  for (const r of list) {
    if (!r.bridge || r.tunnel || !r.ys) continue;
    const half = deckHalfWidth(r);
    for (let i = 0; i + 1 < r.ys.length; i++) {
      const s = { ax: r.pts[i * 2], az: r.pts[i * 2 + 1], bx: r.pts[i * 2 + 2], bz: r.pts[i * 2 + 3], ya: r.ys[i], yb: r.ys[i + 1], half, road: r,
        first: i === 0, last: i + 2 === r.ys.length, rail: list === DAVOS_DATA.railways };
      const ix0 = Math.floor((Math.min(s.ax, s.bx) - half) / DECK_CELL), ix1 = Math.floor((Math.max(s.ax, s.bx) + half) / DECK_CELL);
      const iz0 = Math.floor((Math.min(s.az, s.bz) - half) / DECK_CELL), iz1 = Math.floor((Math.max(s.az, s.bz) + half) / DECK_CELL);
      for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
        const k = ix * 65536 + iz;
        if (!deckCells.has(k)) deckCells.set(k, []);
        deckCells.get(k).push(s);
      }
      deckSegments++;
    }
  }
}

// The lids of the road underpasses (tools/underpass.mjs), rectangles one can stand and drive on: the segment runs across
// the road, half way through the underpass, and `half` is half its length along the road
for (const u of DAVOS_DATA.underpasses || []) {
  // (two of them where a corner beside the carriageway is open: js/underpass-parts.js)
  for (const [v0, v1, s1] of u.corner ? [[-u.left, u.corner.v, u.len], [u.corner.v, u.right, u.corner.s]] : [[-u.left, u.right, u.len]]) {
    const mx = u.ax + u.ux * s1 / 2, mz = u.az + u.uz * s1 / 2;
    const s = { ax: mx - u.uz * v0, az: mz + u.ux * v0, bx: mx - u.uz * v1, bz: mz + u.ux * v1, ya: u.y, yb: u.y, half: s1 / 2, road: null, lid: true };
    const ix0 = Math.floor((Math.min(s.ax, s.bx) - s.half) / DECK_CELL), ix1 = Math.floor((Math.max(s.ax, s.bx) + s.half) / DECK_CELL);
    const iz0 = Math.floor((Math.min(s.az, s.bz) - s.half) / DECK_CELL), iz1 = Math.floor((Math.max(s.az, s.bz) + s.half) / DECK_CELL);
    for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
      const k = ix * 65536 + iz;
      if (!deckCells.has(k)) deckCells.set(k, []);
      deckCells.get(k).push(s);
    }
  }
}

// The cross-country trails over a stream in its channel where the map has no bridge: a footbridge of planks from bank to
// bank (js/streams.js draws it), a deck like the others for whoever skis, walks or drives there
export const FOOTBRIDGES = []; // { ax, az, bx, bz, ya, yb, half }
if (TERRAIN.channels) {
  const HALF = 2, HOLD = 0.7;
  for (const l of DAVOS_DATA.loipen) {
    let from = null, wet = false, last = null;
    for (let i = 0; i + 3 < l.pts.length; i += 2) {
      const [ax, az, bx, bz] = l.pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 0.5));
      for (let m = 0; m < n; m++) {
        const p = { x: ax + ((bx - ax) * m) / n, z: az + ((bz - az) * m) / n }, s = channelAt(TERRAIN, p.x, p.z);
        if (s) { from = from || last || p; wet = wet || s.wet; last = p; continue; }
        if (from && wet) {
          const w = Math.hypot(p.x - from.x, p.z - from.z), ux = (p.x - from.x) / w, uz = (p.z - from.z) / w, mx = (p.x + from.x) / 2, mz = (p.z + from.z) / 2, d = deckHeight(mx, mz);
          if (!(d === d) && w > 2 && w < 30) {
            const b = { ax: from.x - ux * HOLD, az: from.z - uz * HOLD, bx: p.x + ux * HOLD, bz: p.z + uz * HOLD, half: HALF };
            b.ya = plainHeight(TERRAIN, b.ax, b.az) + 0.08; b.yb = plainHeight(TERRAIN, b.bx, b.bz) + 0.08;
            FOOTBRIDGES.push(b);
            const s2 = { ...b, road: null, plank: true };
            for (let ix = Math.floor((Math.min(b.ax, b.bx) - HALF) / DECK_CELL); ix <= Math.floor((Math.max(b.ax, b.bx) + HALF) / DECK_CELL); ix++) for (let iz = Math.floor((Math.min(b.az, b.bz) - HALF) / DECK_CELL); iz <= Math.floor((Math.max(b.az, b.bz) + HALF) / DECK_CELL); iz++) {
              const k = ix * 65536 + iz;
              if (!deckCells.has(k)) deckCells.set(k, []);
              deckCells.get(k).push(s2);
            }
          }
        }
        from = null; wet = false; last = p;
      }
    }
  }
}
function footbridgeAt(x, z) {
  for (const b of FOOTBRIDGES) {
    const dx = b.bx - b.ax, dz = b.bz - b.az, t = ((x - b.ax) * dx + (z - b.az) * dz) / (dx * dx + dz * dz);
    if (t >= 0 && t <= 1 && Math.abs((x - b.ax) * dz - (z - b.az) * dx) / Math.hypot(dx, dz) < b.half + 2) return b.ya + (b.yb - b.ya) * t;
  }
  return NaN;
}

/** Registers a landing platform: a disc of radius `r` round (x, z) whose surface lies at `y`. It counts as a deck for
 *  surfaceHeight(), so the helicopter sets down on it (js/controllers.js: the floor is the surface) — the Rega pad on
 *  the roof of the Spital Davos (js/helipad.js) */
export function addPlatform(x, z, r, y) {
  const s = { ax: x, az: z, bx: x, bz: z, ya: y, yb: y, half: r, road: null, platform: true };
  for (let ix = Math.floor((x - r) / DECK_CELL); ix <= Math.floor((x + r) / DECK_CELL); ix++) {
    for (let iz = Math.floor((z - r) / DECK_CELL); iz <= Math.floor((z + r) / DECK_CELL); iz++) {
      const k = ix * 65536 + iz;
      if (!deckCells.has(k)) deckCells.set(k, []);
      deckCells.get(k).push(s);
    }
  }
}

/** Registers a level area: the polygon `ring` ([x, z, …]) whose surface lies at `y` — a car park levelled on its retaining
 *  walls (js/level-lots.js). It counts as a landing platform for surfaceHeight() (the cars and whoever walks or drives
 *  on it stand on its level), not as a bridge; `y` may be a function of (x, z): a ramp. `under`: a roof that carries a platform (addPlatform): the platform on it goes first */
export function addLevelArea(ring, y, { under = false } = {}) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < ring.length; i += 2) { minX = Math.min(minX, ring[i]); maxX = Math.max(maxX, ring[i]); minZ = Math.min(minZ, ring[i + 1]); maxZ = Math.max(maxZ, ring[i + 1]); }
  const s = { poly: ring, y, minX, maxX, minZ, maxZ, platform: true, under };
  for (let ix = Math.floor(minX / DECK_CELL); ix <= Math.floor(maxX / DECK_CELL); ix++) {
    for (let iz = Math.floor(minZ / DECK_CELL); iz <= Math.floor(maxZ / DECK_CELL); iz++) {
      const k = ix * 65536 + iz;
      if (!deckCells.has(k)) deckCells.set(k, []);
      deckCells.get(k).push(s);
    }
  }
}
const inLevelArea = (s, x, z) => {
  if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) return false;
  const r = s.poly;
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) inside = !inside;
  }
  return inside;
};

/** Height of the bridge deck under (x, z) (nearest bridge centreline within its half width), or NaN.
 *  `platforms` false: the bridges only, not the landing platforms on a roof (addPlatform) */
export function deckHeight(x, z, platforms = true) {
  const list = deckCells.get(Math.floor(x / DECK_CELL) * 65536 + Math.floor(z / DECK_CELL));
  if (!list) return NaN;
  let best = Infinity, h = NaN, roof = NaN;
  for (const s of list) {
    if (s.platform && !platforms) continue;
    if (s.poly) { if (inLevelArea(s, x, z)) { if (s.under) roof = s.y; else { best = 0; h = typeof s.y === 'function' ? s.y(x, z) : s.y; } } continue; }
    const dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz || 1e-9;
    const raw = ((x - s.ax) * dx + (z - s.az) * dz) / L2;
    if ((s.lid || s.plank) && (raw < 0 || raw > 1)) continue; // (a rectangle, no round ends: its long sides fall away into the cut)
    const t = Math.max(0, Math.min(1, raw));
    const d = Math.hypot(s.ax + t * dx - x, s.az + t * dz - z);
    if (d <= s.half && d < best) { best = d; h = s.ya + t * (s.yb - s.ya); }
  }
  return h === h ? h : roof;
}

/** The way whose bridge has its deck at (x, z), or null: 'planks' on a trail's footbridge */
export function deckWay(x, z) {
  if (FOOTBRIDGES.length && footbridgeAt(x, z) > -1e4) return 'planks';
  let way = null, best = Infinity;
  for (const s of deckCells.get(Math.floor(x / DECK_CELL) * 65536 + Math.floor(z / DECK_CELL)) || []) {
    if (!s.road || s.rail || s.poly) continue;
    const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1e-9)));
    const d = Math.hypot(s.ax + t * dx - x, s.az + t * dz - z);
    if (d <= s.half && d < best) { best = d; way = s.road; }
  }
  return way;
}

// The deck of a road bridge at (x, z), or NaN
function roadDeckHeight(x, z) {
  const list = deckCells.get(Math.floor(x / DECK_CELL) * 65536 + Math.floor(z / DECK_CELL));
  if (!list) return NaN;
  let best = Infinity, h = NaN;
  for (const s of list) {
    if (s.rail || s.poly || s.lid || s.plank || s.platform) continue;
    const dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / L2));
    const d = Math.hypot(s.ax + t * dx - x, s.az + t * dz - z);
    if (d <= s.half && d < best) { best = d; h = s.ya + t * (s.yb - s.ya); }
  }
  return h;
}
// The deck of a rail bridge between its two ends (not the round ends past them), or NaN: the span the track lies on;
// -Infinity on a round end only (the track there lies on its bed, which meets the deck's end)
function railSpanHeight(x, z) {
  const list = deckCells.get(Math.floor(x / DECK_CELL) * 65536 + Math.floor(z / DECK_CELL));
  if (!list) return NaN;
  let best = Infinity, h = NaN, end = false;
  for (const s of list) {
    if (!s.rail) continue;
    const dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz || 1e-9;
    const raw = ((x - s.ax) * dx + (z - s.az) * dz) / L2;
    const t = Math.max(0, Math.min(1, raw));
    const d = Math.hypot(s.ax + t * dx - x, s.az + t * dz - z);
    if (d > s.half) continue;
    if ((s.first && raw < 0) || (s.last && raw > 1)) { end = true; continue; }
    if (d < best) { best = d; h = s.ya + t * (s.yb - s.ya); }
  }
  return h === h ? h : end ? -Infinity : NaN;
}

/** The surface at (x, z) for something at about `nearY`: a bridge deck, or the ground under a bridge (never the water) */
export function surfaceHeight(x, z, nearY) {
  const g = trodHeight(x, z);
  // (a tunnel's floor lies beneath the surveyed mountain: only for someone entering a mouth or already down there)
  const floor = tunnelFloor(x, z, nearY);
  if (floor === floor) return floor;
  const lake = lakeFloor(x, z);
  if (lake === lake) return lake;
  const storey = STOREYS.length ? storeyAt(x, z, nearY) : null;
  if (storey) {
    if (!(storey.deck === storey.deck)) return storey.floor;
    return nearY === undefined || Math.abs(nearY - storey.deck) <= Math.abs(nearY - storey.floor) ? storey.deck : storey.floor;
  }
  const d = deckHeight(x, z);
  if (!(d === d)) return g;
  if (nearY === undefined || d - g < 2) return d > g ? d : g;
  return Math.abs(nearY - d) <= Math.abs(nearY - g) || inWater(x, z) ? d : g;
}

/** The rails' surface at (x, z) for a train at about `nearY` off the tunnels (js/rhb.js; railTunnelHeight in them): the
 *  bridge deck or the ground its track is draped on — not a road tunnel's floor under the track (the Landwasserstrasse's
 *  covered cut at Glaris took the trains 0.8 m down into the ballast), nor a path's tread */
export function railSurfaceHeight(x, z, nearY) {
  // (on a rail bridge's span the deck, whatever ground of an abutment's corner or a hillside at a tunnel's mouth
  // pokes up a few decimetres beside it — the rails would hop onto it)
  const span = railSpanHeight(x, z), g = groundHeight(x, z);
  if (span === -Infinity && !(roadDeckHeight(x, z) === roadDeckHeight(x, z))) return g;
  if (span === span && span !== -Infinity && (nearY === undefined || Math.abs(nearY - span) < 3)) return span;
  const d = deckHeight(x, z);
  if (!(d === d)) return g;
  if (nearY === undefined || d - g < 2) return d > g ? d : g;
  return Math.abs(nearY - d) <= Math.abs(nearY - g) || inWater(x, z) ? d : g;
}

// Streets on the ground, kept clear of the bridges' piers (city-grid.js stands one every ~24 m along a span: the
// Lindenhofstrasse's would land in the middle of the Uraniastrasse under it). Only the streets crossing under a bridge
// count: the lanes running beneath a viaduct along it (the Hardstrasse under the Hardbrücke) keep its piers.
const STREET_CELL = 48;
const streetCells = new Map();
for (const r of DAVOS_DATA.roads) {
  if (r.bridge || r.tunnel || !/^(motorway|trunk|primary|secondary|tertiary)(_link)?$|^(residential|unclassified|living_street|service)$/.test(r.kind)) continue;
  const half = (r.width || 6) / 2;
  for (let i = 0; i + 2 < r.pts.length; i += 2) {
    const s = { ax: r.pts[i], az: r.pts[i + 1], bx: r.pts[i + 2], bz: r.pts[i + 3], half };
    s.len = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1e-9;
    for (let ix = Math.floor((Math.min(s.ax, s.bx) - half) / STREET_CELL); ix <= Math.floor((Math.max(s.ax, s.bx) + half) / STREET_CELL); ix++) {
      for (let iz = Math.floor((Math.min(s.az, s.bz) - half) / STREET_CELL); iz <= Math.floor((Math.max(s.az, s.bz) + half) / STREET_CELL); iz++) {
        const k = ix * 65536 + iz;
        if (!streetCells.has(k)) streetCells.set(k, []);
        streetCells.get(k).push(s);
      }
    }
  }
}

/** Whether a bridge pier at (x, z), across the deck (direction ux, uz) of half width `half`, keeps off the streets
 *  crossing under it (at more than 30° to the deck) */
export function pierClear(x, z, ux, uz, half) {
  const nx = -uz, nz = ux, across = half * 0.6 + 0.5;
  for (let k = -4; k <= 4; k++) {
    const px = x + nx * across * k / 4, pz = z + nz * across * k / 4;
    for (const s of streetCells.get(Math.floor(px / STREET_CELL) * 65536 + Math.floor(pz / STREET_CELL)) || []) {
      const dx = s.bx - s.ax, dz = s.bz - s.az;
      if (Math.abs(ux * dz - uz * dx) < 0.5 * s.len) continue;
      const t = Math.max(0, Math.min(1, ((px - s.ax) * dx + (pz - s.az) * dz) / (s.len * s.len)));
      if (Math.hypot(s.ax + t * dx - px, s.az + t * dz - pz) < s.half + 1.1) return false;
    }
  }
  return true;
}

// --- Tunnel approaches: the ramps down to the road tunnels' mouths are filled to the street ------------------------------
// Most road tunnels are not drawn (js/tunnels.js has those of the Landwasser road) and their mouths are filled by the data tool, but the open
// ramps leading down to them stay in the bare-earth survey as trenches between retaining walls, which the 4 m grid
// turns into lumpy slopes (the Ulmbergtunnel's ramps on the Tunnelstrasse, the Letten tunnel's on the
// Wasserwerkstrasse). The trench along the streets within APPROACH m of a road tunnel's mouth, from the mouth on, is
// filled from the ground around it (terrain-grid.js fillCuts), so the street stays level and ends at the hill. Only the
// drivable streets lead there: real cuttings (the Rämistrasse under the Hohe Promenade, the Seebahn's trench) stay.
{
  const APPROACH = 150;
  const DRIVABLE = /^(motorway|trunk|primary|secondary|tertiary)(_link)?$|^(residential|unclassified|living_street)$/;
  const streets = DAVOS_DATA.roads.filter((r) => DRIVABLE.test(r.kind));
  const key = (x, z) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
  const at = new Map(); // point -> [street, point index] of the open streets through it
  for (const r of streets) {
    if (r.tunnel || r.bridge) continue;
    for (let i = 0; i < r.pts.length; i += 2) {
      const k = key(r.pts[i], r.pts[i + 1]);
      if (!at.has(k)) at.set(k, []);
      at.get(k).push([r, i / 2]);
    }
  }
  // Mouths: tunnel ends where an open street continues. Walk the open streets from them, up to APPROACH m away.
  const seeds = [], queue = [], left = new Map(), reached = new Map();
  for (const r of streets) {
    if (!r.tunnel) continue;
    for (const i of [0, r.pts.length - 2]) {
      const k = key(r.pts[i], r.pts[i + 1]);
      if (at.has(k)) { seeds.push({ x: r.pts[i], z: r.pts[i + 1], r: 12 }); queue.push([k, APPROACH]); }
    }
  }
  while (queue.length) {
    const [k, budget] = queue.pop();
    for (const [r, i] of at.get(k)) {
      for (const step of [-1, 1]) {
        let b = budget;
        for (let j = i; b > 0 && j + step >= 0 && j + step < r.pts.length / 2; j += step) {
          if (!reached.has(r)) reached.set(r, new Set());
          reached.get(r).add(Math.min(j, j + step));
          b -= Math.hypot(r.pts[(j + step) * 2] - r.pts[j * 2], r.pts[(j + step) * 2 + 1] - r.pts[j * 2 + 1]);
          const nk = key(r.pts[(j + step) * 2], r.pts[(j + step) * 2 + 1]);
          if (b > 0 && (left.get(nk) ?? 0) < b) { left.set(nk, b); queue.push([nk, b]); }
        }
      }
    }
  }
  const corridors = [];
  for (const [r, segments] of reached) for (const s of segments) corridors.push({ pts: r.pts.slice(s * 2, s * 2 + 4), half: r.width / 2 + 3 });
  fillCuts(TERRAIN, corridors, { seeds, skip: (x, z) => inWater(x, z) || deckHeight(x, z) === deckHeight(x, z) });
}

// --- Water level: the river and lake surfaces are the lowest ground within ~12 m (banks and quays rise above) --------
// (asked at the water's own corners only: worked out there, not for the whole map, which took twice the grid's memory)
const lowestRound = (i, j) => {
  const { cols, rows, heights } = TERRAIN, R = 3;
  let m = Infinity;
  for (let b = Math.max(0, j - R); b <= Math.min(rows - 1, j + R); b++) for (let a = Math.max(0, i - R); a <= Math.min(cols - 1, i + R); a++) if (heights[b * cols + a] < m && nodeOn(a, b)) m = heights[b * cols + a];
  return m;
};
export function waterSurfaceHeight(x, z) {
  const { cols, minX, minZ, cell } = TERRAIN, k = cellAt(TERRAIN, x, z);
  if (k < 0) return groundHeight(x, z);
  const i = k % cols, j = (k - i) / cols, fu = (x - minX) / cell - i, fv = (z - minZ) / cell - j, h00 = lowestRound(i, j), h11 = lowestRound(i + 1, j + 1);
  if (fu >= fv) { const h10 = lowestRound(i + 1, j); return h00 + fu * (h10 - h00) + fv * (h11 - h10); }
  const h01 = lowestRound(i, j + 1);
  return h00 + fv * (h01 - h00) + fu * (h11 - h01);
}

// --- The water bodies' edges: what the mapped water (DAVOS_DATA.water) is like at its shore, still or running, and where
// a pond lies level in the survey, the natural bank js/city-grid.js draws round it instead of a quay wall (plain
// functions of the rings and a ground, js/vector-ground.js asks onMappedWater) ---------------------------------------
//
// Still water is a lake, a pond or a reservoir by its OSM kind, or a named natural=water (the Seehof Seeli in Davos Dorf
// carries no water=* tag; the Landwasser's pieces through the town are unnamed natural=water and run). Still water
// freezes in winter wherever it lies (js/season.js freezeWater; the rest by its height, so that the rivers run).
//
// The natural bank: swissALTI3D holds a pond's surface level, the banks rising from it. A small still water whose survey
// is level inside it (its lowest tenth and its median within BANK.flat) and whose banks hold it all round (the ground out to
// BANK.reach metres from the shore no more than BANK.hold below that level) is drawn flat at that level; the terrain under it is
// carved as a shelving bed (BANK.depth under the level at the shore, BANK.slope deeper a metre out) instead of 2.5 m straight down,
// and a short apron of water, falling away under the bank, fills the strip between the shore and where the drawn
// ground (an 8 m grid: its triangles run from the bed's nodes to the bank's) comes up out of the water. No quay wall.
// The rest keeps the old way: draped on the lowest ground round it (waterSurfaceHeight, above), quay walls round.
export const BANK = {
  maxArea: 20000, // m²: ponds and small lakes (the Davosersee keeps its quays)
  flat: 0.3, // m between the survey's lowest tenth inside the water and its median
  hold: 0.15, // m the bank may lie under the level
  reach: 6, // m from the shore the bank is checked to
  lift: 0.02, // m the water lies over the surveyed level
  depth: 0.15, slope: 0.1, maxCut: 2.5, // the bed: m under the level at the shore, m deeper a metre out, at most this cut
  apron: 3, apronFall: 0.3, // the apron: m out from the shore, m it falls by there
  stones: 9 // m of shore a stone (about)
};

const STILL_KINDS = /^(lake|pond|reservoir)$/;
/** Still water (a lake, pond or reservoir, or a named natural=water), not running */
export const stillWater = (w) => STILL_KINDS.test(w.kind || '') || (w.kind === 'water' && !!w.name);

/** The area of a flat [x, z, …] ring (m²) */
export function ringArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) a += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
  return Math.abs(a / 2);
}

/** In the water body (its ring, not its islands)? */
export const inWaterBody = (w, x, z) => inFlatRing(w.ring, x, z) && !(w.holes || []).some((h) => inFlatRing(h, x, z));

/** Distance from (x, z) to the water body's shore (its ring and its islands') */
export function shoreDistance(w, x, z) {
  let d = ringDistance(w.ring, x, z);
  for (const h of w.holes || []) d = Math.min(d, ringDistance(h, x, z));
  return d;
}

/**
 * Each stretch of the shore every `step` metres: { x, z, nx, nz } (the point and the unit normal out of the water), the
 * islands' shores included
 */
export function shorePoints(w, step = 2) {
  const out = [];
  for (const ring of [w.ring, ...(w.holes || [])]) {
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const ax = ring[j], az = ring[j + 1], dx = ring[i] - ax, dz = ring[i + 1] - az, len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      const n = Math.max(1, Math.ceil(len / step));
      for (let k = 0; k < n; k++) {
        const x = ax + dx * (k + 0.5) / n, z = az + dz * (k + 0.5) / n;
        let nx = -dz / len, nz = dx / len;
        if (inWaterBody(w, x + nx * 0.05, z + nz * 0.05)) { nx = -nx; nz = -nz; }
        out.push({ x, z, nx, nz });
      }
    }
  }
  return out;
}

/**
 * The natural bank of a water body, or null where it keeps the quay walls: { level (the surveyed surface, y), box }.
 * `groundAt(x, z)`: the surveyed ground (js/terrain.js groundHeight).
 */
export function naturalBank(w, groundAt) {
  if (!stillWater(w) || !w.ring || w.ring.length < 6) return null;
  const area = ringArea(w.ring);
  if (area > BANK.maxArea) return null;
  const box = ringBounds(w.ring);
  const step = Math.min(2, Math.max(0.5, Math.sqrt(area) / 10)), inside = [];
  for (let x = box[0] + step / 2; x < box[2]; x += step) for (let z = box[1] + step / 2; z < box[3]; z += step) if (inWaterBody(w, x, z)) inside.push(groundAt(x, z));
  if (inside.length < 8) return null;
  inside.sort((a, b) => a - b);
  const level = inside[Math.floor(inside.length * 0.1)];
  if (inside[inside.length >> 1] - level > BANK.flat) return null;
  for (const p of shorePoints(w, 2)) {
    for (let o = 0; o <= BANK.reach; o += 1.5) {
      const x = p.x + p.nx * o, z = p.z + p.nz * o;
      if (o > 0 && inWaterBody(w, x, z)) continue;
      if (groundAt(x, z) < level - BANK.hold) return null;
    }
  }
  return { level, box };
}

/** Metres to sink the terrain's node at (x, z), height `y`, inside a water body with a natural bank: down to its bed */
export function bedCut(w, bank, x, z, y) {
  const bed = bank.level - BANK.depth - BANK.slope * shoreDistance(w, x, z);
  return Math.min(BANK.maxCut, Math.max(0, y - bed));
}

/**
 * The apron round a water body with a natural bank: triangles as a flat [x, y, z, …] list, each facing up, from the
 * shore at the water's height out and down under the bank
 */
export function apronTriangles(w, bank) {
  const out = [], y0 = bank.level + BANK.lift, y1 = y0 - BANK.apronFall, A = BANK.apron;
  const tri = (a, b, c) => {
    // (up: (b − a) × (c − a) has a positive y, in a frame whose z runs south)
    const cross = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    if (Math.abs(cross) < 1e-6) return;
    if (cross > 0) out.push(...a, ...b, ...c); else out.push(...a, ...c, ...b);
  };
  for (const ring of [w.ring, ...(w.holes || [])]) {
    const n = ring.length / 2, outs = [];
    // each edge's outward normal (out of the water)
    for (let i = 0; i < n; i++) {
      const ax = ring[i * 2], az = ring[i * 2 + 1], bx = ring[((i + 1) % n) * 2], bz = ring[((i + 1) % n) * 2 + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.05) { outs.push(null); continue; }
      let nx = -(bz - az) / len, nz = (bx - ax) / len;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (inWaterBody(w, mx + nx * 0.05, mz + nz * 0.05)) { nx = -nx; nz = -nz; }
      outs.push([nx, nz]);
      const a = [ax, y0, az], b = [bx, y0, bz], a2 = [ax + nx * A, y1, az + nz * A], b2 = [bx + nx * A, y1, bz + nz * A];
      tri(a, b, b2); tri(a, b2, a2);
    }
    // the corners between two edges' strips
    for (let i = 0; i < n; i++) {
      const p = outs[(i + n - 1) % n], q = outs[i];
      if (!p || !q) continue;
      const x = ring[i * 2], z = ring[i * 2 + 1];
      tri([x, y0, z], [x + p[0] * A, y1, z + p[1] * A], [x + q[0] * A, y1, z + q[1] * A]);
    }
  }
  return out;
}

/** A few stones along a natural bank, at the waterline: [{ x, y, z, r, yaw }] (deterministic) */
export function bankStones(w, bank, groundAt) {
  const out = [];
  const hash = (x, z, s) => { const v = Math.sin(x * 12.9898 + z * 78.233 + s) * 43758.5453; return v - Math.floor(v); };
  for (const p of shorePoints(w, BANK.stones)) {
    if (hash(p.x, p.z, 1) < 0.35) continue;
    const o = 0.1 + hash(p.x, p.z, 2) * 0.6, x = p.x + p.nx * o, z = p.z + p.nz * o;
    out.push({ x, z, y: Math.max(bank.level, groundAt(x, z)) - 0.08, r: 0.22 + hash(p.x, p.z, 3) * 0.3, yaw: hash(p.x, p.z, 4) * Math.PI * 2 });
  }
  return out;
}

// --- Where the mapped water is, for the vector ground (js/vector-ground.js: no yard traced over a pond) ---------------
let waterIndex = null;
/** On any of `water`'s bodies (a box test first) */
export function onMappedWater(water, x, z) {
  if (!waterIndex || waterIndex.water !== water) waterIndex = { water, boxes: water.filter((w) => w.ring?.length >= 6).map((w) => ({ w, b: ringBounds(w.ring) })) };
  for (const { w, b } of waterIndex.boxes) if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && inWaterBody(w, x, z)) return true;
  return false;
}

/**
 * Per-node depths by which the drawn terrain sinks under the ground layers laid on it: the survey has kerb- and
 * rail-sized bumps that a road surface following it vertex by vertex every few metres would let poke through.
 * `strips`: [{ a: {x, z}, b: {x, z}, half }] (nodes within `half` of the centreline sink by `depth`).
 */
export function carveDepths(strips, depth = 0.3) {
  const { cols, rows, cell, minX, minZ } = TERRAIN;
  const depths = new Float32Array(cols * rows);
  for (const { a, b, half } of strips) {
    if (half <= 0) continue;
    const i0 = Math.max(0, Math.ceil((Math.min(a.x, b.x) - half - minX) / cell)), i1 = Math.min(cols - 1, Math.floor((Math.max(a.x, b.x) + half - minX) / cell));
    const j0 = Math.max(0, Math.ceil((Math.min(a.z, b.z) - half - minZ) / cell)), j1 = Math.min(rows - 1, Math.floor((Math.max(a.z, b.z) + half - minZ) / cell));
    const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1e-9;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = minX + i * cell, z = minZ + j * cell;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2));
      if (Math.hypot(a.x + t * dx - x, a.z + t * dz - z) <= half) depths[j * cols + i] = Math.max(depths[j * cols + i], depth);
    }
  }
  return depths;
}

// The roads' carving as it changes while playing (js/world-stream.js builds and removes the streets cell by cell): per
// node, how many strips sink it (ROAD_CARVE m while any does); the chunks touched are rebuilt (refreshTerrainChunks)
const ROAD_CARVE_MM = 300;
let roadCarve = null; // (sparse: 5 MB for the whole valley otherwise)
const dirtyChunks = new Set(); // "i0/j0" keys of the chunks whose nodes' carving changed since they were last built
const CHUNK = QUALITY.terrainChunk || 64; // nodes a chunk side (buildTerrainMeshes; js/quality.js: 128 on a phone)
/**
 * Sinks the drawn terrain under the given road strips ([{ a: {x, z}, b: {x, z}, half }]; `sign` 1), or lets it come up
 * again where they are removed (`sign` -1, the very same strips). The terrain chunks touched are rebuilt as
 * streamTerrain() gets to them (or refreshTerrainChunks({ all: true }) at once).
 */
export function carveRoads(strips, sign = 1) {
  const { cols, rows, cell, minX, minZ } = TERRAIN;
  if (!roadCarve) roadCarve = sparseArray(Uint8Array, cols * rows);
  let changed = 0;
  for (const { a, b, half } of strips) {
    if (half <= 0) continue;
    const i0 = Math.max(0, Math.ceil((Math.min(a.x, b.x) - half - minX) / cell)), i1 = Math.min(cols - 1, Math.floor((Math.max(a.x, b.x) + half - minX) / cell));
    const j0 = Math.max(0, Math.ceil((Math.min(a.z, b.z) - half - minZ) / cell)), j1 = Math.min(rows - 1, Math.floor((Math.max(a.z, b.z) + half - minZ) / cell));
    if (i0 > i1 || j0 > j1) continue;
    const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1e-9;
    let touched = false;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = minX + i * cell, z = minZ + j * cell;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2));
      if (Math.hypot(a.x + t * dx - x, a.z + t * dz - z) > half) continue;
      const k = j * cols + i, was = roadCarve.get(k), is = sign > 0 ? Math.min(255, was + 1) : Math.max(0, was - 1);
      roadCarve.set(k, is);
      if ((was > 0) !== (is > 0)) { touched = true; changed++; }
    }
    if (!touched) continue;
    // (a node on a chunk's border belongs to the chunk before it too)
    for (let cj = Math.floor((j0 - 1) / CHUNK); cj <= Math.floor(j1 / CHUNK); cj++) for (let ci = Math.floor((i0 - 1) / CHUNK); ci <= Math.floor(i1 / CHUNK); ci++) {
      if (ci >= 0 && cj >= 0 && ci * CHUNK < cols - 1 && cj * CHUNK < rows - 1) dirtyChunks.add(`${ci * CHUNK}/${cj * CHUNK}`);
    }
  }
  return changed;
}
/** The carving at node k (mm): the ground layers' (buildTerrainMeshes `carve`, `depths`) or the roads' */
const cutAt = (k) => Math.max(baseCut ? baseCut.get(k) : 0, roadCarve && roadCarve.get(k) ? ROAD_CARVE_MM : 0);
let baseCut = null; // (sparse: 10 MB otherwise)

// --- Terrain mesh (same triangulation as gridHeight), in square chunks for culling ---------------------------------------
const LOD_STEPS = [1, 2, 4, 8];
const LOD_TOLERANCE = 1; // px

/** Mesh.onBeforeRender of a block drawn in levels of detail (userData.lodLevels, terrain-grid.js gridLevels): picks the
 *  level for this view's camera (the shadow cascades' keep the view's). */
export function drawLevel(renderer, scene, camera, geometry) {
  if (camera.isOrthographicCamera) return;
  // (the levels of the geometry being drawn: right after a chunk swaps between coarse and full, the renderer may still
  // draw the other one, whose index ranges differ: the mesh's levels would point past its index buffer)
  const levels = geometry.userData.lodLevels || this.userData.lodLevels;
  if (!levels) return;
  const l = levels[pickLevel(levels, geometry.boundingBox, camera, renderer.domElement?.clientHeight || 800, this.userData.lodTolerance ?? LOD_TOLERANCE)];
  geometry.drawRange.start = l.start; geometry.drawRange.count = l.count;
}
drawLevel.perView = true; // (all it does: js/static-draws.js may record the chunk)

// `carve(x, z)`: metres to sink the drawn node by; `depths`: per-node sinking (carveDepths), both optional.
// The chunks stream (streamTerrain): within TERRAIN_FULL of the camera a chunk holds every node; farther
// off only the coarse levels (STEPS_FAR; every node along its border still, so neighbours meet without cracks), a tenth
// of the vertices. The full geometry is rebuilt from the grid when the camera comes near again (the carving is kept per
// node, in millimetres) and disposed (GPU memory) when it leaves: the terrain's 572 chunks in full took ~115 MB of GPU
// memory once all had been seen.
const TERRAIN_FULL = QUALITY.mobile ? [900, 1200] : [1500, 2000]; // full within, coarse beyond (hysteresis)
// Flat WebGPU draws would expand *every* level into a permanent vertex buffer.
// On a phone keep only the current level, with a middle ring around the town.
const SINGLE_LEVEL = QUALITY.name === 'mobile' && QUALITY.flatDraws;
const STEPS_FAR = SINGLE_LEVEL ? [8] : QUALITY.mobile ? [4, 8] : [2, 4, 8];
const STEPS_MID = [4];
export function terrainDetail(distance, current, single = SINGLE_LEVEL) {
  const [near, far] = TERRAIN_FULL;
  if (distance < near || (current === 'full' && distance <= far)) return 'full';
  if (single && distance < (current === 'far' ? 3200 : 3700)) return 'mid';
  return 'far';
}
const scratchBuffers = {};
const scratch = (name, Type, n) => {
  const b = scratchBuffers[name];
  return b && b.length >= n ? b.subarray(0, n) : (scratchBuffers[name] = new Type(n));
};
const terrainChunks = [];
const chunkByKey = new Map(); // "i0/j0" -> its record in terrainChunks
const _n = { x: 0, y: 1, z: 0 };
// The cells of a block that are not mapped (js/terrain-grid.js grid.fields), for gridLevels; null: all of them are
function holeIn(i0, j0, nc, nr) {
  const F = TERRAIN.fields;
  if (!F) return null;
  let some = false;
  for (let j = j0; j < j0 + nr - 1; j += F.n) for (let i = i0; i < i0 + nc - 1; i += F.n) if (!cellOn(TERRAIN, i, j)) some = true;
  return some ? (a, b, c) => !cellOn(TERRAIN, i0 + a, j0 + c) : null;
}
const anyOn = (i0, j0, nc, nr) => {
  const n = TERRAIN.fields?.n || Infinity;
  for (let j = j0; j < j0 + nr - 1; j += n) for (let i = i0; i < i0 + nc - 1; i += n) if (cellOn(TERRAIN, i, j)) return true;
  return false;
};
// (and its nodes out there, which no triangle uses, at the height of one on the map: for the bounds)
function levelHole(i0, j0, nc, nr, ys) {
  let on = 0;
  for (let v = 0; v < nc * nr; v++) if (nodeOn(i0 + v % nc, j0 + Math.floor(v / nc))) { on = ys[v]; break; }
  for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) if (!nodeOn(i0 + c, j0 + r)) ys[r * nc + c] = on;
}
// One chunk's geometry: every node (`steps` null) or only those the given coarse levels use, renumbered
function chunkGeometry(i0, j0, nc, nr, steps = null) {
  const work = chunkSteps(i0, j0, nc, nr, steps);
  for (;;) { const { done, value } = work.next(); if (done) return value; }
}
// The same in steps of a few ms (yield): in full a chunk of the town, with its house fronts, streams and underpasses, takes
// longer than a frame has (streamTerrain)
function* chunkSteps(i0, j0, nc, nr, steps = null) {
  if (steps) return coarseGeometry(i0, j0, nc, nr, steps);
  const { cols, rows, cell, minX, minZ, heights } = TERRAIN;
  const n = _n;
  // (normals as normalized bytes: a third of the memory, shading only)
  const positions = new Float32Array(nc * nr * 3);
  const normals = new Int8Array(nc * nr * 3);
  for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) {
    const i = i0 + c, j = j0 + r, v = (r * nc + c) * 3;
    positions[v] = minX + i * cell; positions[v + 2] = minZ + j * cell;
    positions[v + 1] = heights[j * cols + i] - cutAt(j * cols + i) / 1000;
    // Vertex normal: the average slope around the node (shading only; the surface itself stays planar per triangle)
    const hl = heights[j * cols + Math.max(0, i - 1)], hr = heights[j * cols + Math.min(cols - 1, i + 1)];
    const hu = heights[Math.max(0, j - 1) * cols + i], hd = heights[Math.min(rows - 1, j + 1) * cols + i];
    n.x = (hl - hr) / (2 * cell); n.z = (hu - hd) / (2 * cell); n.y = 1;
    const len = Math.hypot(n.x, n.y, n.z);
    normals[v] = Math.round(n.x / len * 127); normals[v + 1] = Math.round(n.y / len * 127); normals[v + 2] = Math.round(n.z / len * 127);
  }
  // Levels of detail (terrain-grid.js gridLevels): every node near by, every 2nd, 4th or 8th further off as long as
  // the surface stays within a pixel of the full grid (the carved road and river beds count, so they stay in detail
  // wherever they show); the chunk's border keeps every node, so neighbours at any levels meet without cracks.
  const ys = scratch('ys', Float32Array, nc * nr);
  for (let v = 0; v < ys.length; v++) ys[v] = positions[v * 3 + 1];
  const hole = holeIn(i0, j0, nc, nr);
  if (hole) { levelHole(i0, j0, nc, nr, ys); for (let v = 0; v < ys.length; v++) positions[v * 3 + 1] = ys[v]; }
  let { index, levels } = gridLevels(nc - 1, nr - 1, SINGLE_LEVEL ? null : ys, SINGLE_LEVEL ? [1] : LOD_STEPS, { hole });
  let pos = positions, nor = normals;
  // The fine level's cells (terrain-grid.js grid.fine: the house fronts in town) drawn finer at full detail
  if (TERRAIN.fine || TERRAIN.channels) { yield; ({ positions: pos, normals: nor, index, levels } = yield* refineChunk(i0, j0, nc, nr, positions, normals, index, levels)); }
  const g = new THREE.BufferGeometry();
  const box = new THREE.Box3().setFromArray(pos), sphere = box.getBoundingSphere(new THREE.Sphere());
  // A tunnel's mouth in this chunk: the surface is cut open there, in full detail at every distance (only the coarse
  // geometry, beyond TERRAIN_FULL, stays closed)
  const x0 = minX + i0 * cell, z0 = minZ + j0 * cell, x1 = x0 + (nc - 1) * cell, z1 = z0 + (nr - 1) * cell;
  const cuts = [...tunnelCuts(), ...storeyCuts(x0, z0, x1, z1)].filter((r) => Math.max(r.ax, r.bx) + r.half >= x0 && Math.min(r.ax, r.bx) - r.half <= x1 && Math.max(r.az, r.bz) + r.half >= z0 && Math.min(r.az, r.bz) - r.half <= z1);
  if (cuts.length) {
    yield;
    const cut = cutTriangles(pos, nor, index, levels[0].start, levels[0].count, cuts);
    pos = cut.positions; nor = cut.normals; index = cut.index;
    levels = [{ ...levels[0], start: 0, count: index.length }];
  }
  return finishChunk(g, pos, nor, index, levels, box, sphere);
}
function finishChunk(g, pos, nor, index, levels, box, sphere) {
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.setDrawRange(levels[0].start, levels[0].count);
  g.boundingBox = box; g.boundingSphere = sphere; // (the full chunk's, for either)
  g.userData.lodLevels = levels;
  // (the flat-draws profile writes the corners out in index order the first time the chunk is drawn, gpu-memory.js
  // flattenDraws, a level's range drawing the same triangles; until then, and for the chunks behind the camera for good,
  // the indexed chunk is a third of the size in JavaScript)
  return g;
}
// A coarse chunk or block: the levels' triangles are chosen by the heights alone, and only the nodes they use get a corner
// and a normal (a quarter of them and the border's; ~1.4 million nodes are looked at while the game starts)
function coarseGeometry(i0, j0, nc, nr, steps) {
  const { cols, rows, cell, minX, minZ, heights } = TERRAIN;
  // (scratch buffers kept between the chunks)
  const ys = scratch('ys', Float32Array, nc * nr);
  for (let r = 0; r < nr; r++) for (let c = 0, k = (j0 + r) * cols + i0, v = r * nc; c < nc; c++, k++, v++) ys[v] = heights[k] - cutAt(k) / 1000;
  const hole = holeIn(i0, j0, nc, nr);
  if (hole) levelHole(i0, j0, nc, nr, ys);
  if (TERRAIN.channels) sinkChannels(i0, j0, nc, nr, ys, steps[0]);
  const { index, levels } = gridLevels(nc - 1, nr - 1, SINGLE_LEVEL ? null : ys, steps, { view: true, hole });
  const box = new THREE.Box3();
  chunkBounds(box, i0, j0, nc, nr, ys);
  // The nodes renumbered in the order the triangles ask for them (typed buffers: many chunks one after the other)
  let total = 0;
  for (const l of levels) total += l.count;
  const map = scratch('map', Int32Array, nc * nr).fill(-1), out = scratch('out', Uint32Array, total), used = scratch('used', Uint32Array, nc * nr);
  let nu = 0;
  for (let t = 0; t < total; t++) {
    const a = index[t];
    if (map[a] < 0) { map[a] = nu; used[nu++] = a; }
    out[t] = map[a];
  }
  const pos = new Float32Array(nu * 3), nor = new Int8Array(nu * 3);
  for (let k = 0; k < nu; k++) {
    const a = used[k], c = a % nc, i = i0 + c, j = j0 + (a - c) / nc, v = k * 3;
    pos[v] = minX + i * cell; pos[v + 1] = ys[a]; pos[v + 2] = minZ + j * cell;
    const x = (heights[j * cols + Math.max(0, i - 1)] - heights[j * cols + Math.min(cols - 1, i + 1)]) / (2 * cell);
    const z = (heights[Math.max(0, j - 1) * cols + i] - heights[Math.min(rows - 1, j + 1) * cols + i]) / (2 * cell), len = Math.sqrt(x * x + 1 + z * z);
    nor[v] = Math.round(x / len * 127); nor[v + 1] = Math.round(1 / len * 127); nor[v + 2] = Math.round(z / len * 127);
  }
  return finishChunk(new THREE.BufferGeometry(), pos, nor, nu > 65535 ? out.slice(0, total) : Uint16Array.from(out.subarray(0, total)), levels, box, box.getBoundingSphere(new THREE.Sphere()));
}
/** `box` round the chunk's nodes at the heights `ys` */
function chunkBounds(box, i0, j0, nc, nr, ys) {
  const { cell, minX, minZ } = TERRAIN, f = Math.fround;
  let lo = Infinity, hi = -Infinity;
  for (let v = 0; v < nc * nr; v++) { const y = ys[v]; if (y < lo) lo = y; if (y > hi) hi = y; }
  box.min.set(f(minX + i0 * cell), lo, f(minZ + j0 * cell)); box.max.set(f(minX + (i0 + nc - 1) * cell), hi, f(minZ + (j0 + nr - 1) * cell));
}
/** What a chunk behind its block has until it is wanted: its bounds, and nothing to draw */
let nothing = null;
function unbuiltGeometry(i0, j0, nc, nr) {
  const { cols, heights } = TERRAIN, ys = scratch('ys', Float32Array, nc * nr), g = new THREE.BufferGeometry();
  for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) ys[r * nc + c] = heights[(j0 + r) * cols + i0 + c] - cutAt((j0 + r) * cols + i0 + c) / 1000;
  if (holeIn(i0, j0, nc, nr)) levelHole(i0, j0, nc, nr, ys);
  nothing ??= [new THREE.BufferAttribute(new Float32Array(9), 3), new THREE.BufferAttribute(new Int8Array(9), 3, true), new THREE.BufferAttribute(new Uint16Array(3), 1)];
  g.setAttribute('position', nothing[0]); g.setAttribute('normal', nothing[1]); g.setIndex(nothing[2]); g.setDrawRange(0, 0);
  chunkBounds(g.boundingBox = new THREE.Box3(), i0, j0, nc, nr, ys);
  if (TERRAIN.channels) g.boundingBox.min.y -= SINK_MOST; // (a stream's bed may lie that much lower)
  g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  g.userData.lodLevels = [{ step: STEPS_FAR[0], start: 0, count: 0, error: 0 }];
  return g;
}
// In a coarse chunk a channel is not cut out: the nodes of the triangles over its bed sink to it, so that its water
// (js/streams.js) shows; the block's border only where the channel crosses it, as the neighbour in full has it
const SINK_MOST = 5;
function sinkChannels(i0, j0, nc, nr, ys, step) {
  const { cols, cell, minX, minZ, channels: C } = TERRAIN;
  const sink = (c, r, y) => {
    if (c < 0 || r < 0 || c >= nc || r >= nr) return;
    const v = r * nc + c;
    if ((c === 0 || r === 0 || c === nc - 1 || r === nr - 1) && !channelAt(TERRAIN, Math.fround(minX + (i0 + c) * cell), Math.fround(minZ + (j0 + r) * cell))) return;
    if (ys[v] > y) ys[v] = Math.max(y, ys[v] - SINK_MOST);
  };
  for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) {
    const k = (j0 + r) * cols + i0 + c;
    if (!(C.mask[k >> 3] & (1 << (k & 7)))) continue;
    for (const code of C.cells.get(k)) {
      const ch = C.list[Math.floor(code / 65536)], i = code % 65536;
      const u = ((ch.x[i] - minX) / cell - i0) / step, v = ((ch.z[i] - minZ) / cell - j0) / step, a = Math.floor(u) * step, b = Math.floor(v) * step, y = ch.bed[i] - 0.3;
      sink(a, b, y); sink(Math.min(nc - 1, a + step), Math.min(nr - 1, b + step), y);
      if (u - Math.floor(u) >= v - Math.floor(v)) sink(Math.min(nc - 1, a + step), b, y); else sink(a, Math.min(nr - 1, b + step), y);
    }
  }
}
/**
 * A full chunk's geometry with its fine cells (terrain-grid.js grid.fine) split R × R: the full level's two triangles of
 * such a cell give way to the fine ones (their inner and edge vertices appended, the corners the chunk's nodes, the
 * carving interpolated from the corners as on a plain cell), and the coarse levels count the residuals they leave out
 * in their error, so that the chunk is drawn in full wherever the fine level shows.
 * The streams' channels too (js/channels.js): the triangles of the cells they run through cut along their rims, and
 * their beds and banks put in.
 */
const CELLS_AT_ONCE = 60;
function* refineChunk(i0, j0, nc, nr, positions, normals, index, levels) {
  const { cols, cell, minX, minZ, fine, channels } = TERRAIN, R = fine ? fine.R : 1, V = R + 1, step = cell / R;
  const wet = new Map(); // (c, r in the chunk) -> the channels' stretches in the cell
  if (channels) for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) { const k = (j0 + r) * cols + i0 + c; if (channels.mask[k >> 3] & (1 << (k & 7))) wet.set(r * nc + c, channels.cells.get(k)); }
  const cells = new Map(); // (c, r in the chunk) -> residuals' offset
  let most = 0;
  for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) {
    const o = fineSlot(TERRAIN, (j0 + r) * cols + i0 + c);
    if (o < 0) continue;
    cells.set(r * nc + c, o);
    for (let v = 0; v < V * V; v++) most = Math.max(most, Math.abs(fine.res[o + v]));
    const cut = cutOf(TERRAIN, (j0 + r) * cols + i0 + c);
    if (cut) for (let v = 0; v < (V * V) << cut.chords.length; v++) most = Math.max(most, Math.abs(fine.cutRes[cut.at + v]));
  }
  if (!cells.size && !wet.size) return { positions, normals, index, levels };
  // The full level's triangles of plain cells (each lies in one cell: its lowest corner's)
  const l0 = levels[0], kept = [];
  for (let t = l0.start; t < l0.start + l0.count; t += 3) {
    const a = index[t], b = index[t + 1], c = index[t + 2];
    const cc = Math.min(a % nc, b % nc, c % nc), rr = Math.min(Math.floor(a / nc), Math.floor(b / nc), Math.floor(c / nc));
    if (!cells.has(rr * nc + cc) && !wet.has(rr * nc + cc)) kept.push(a, b, c);
  }
  const extra = [], ids = new Map(), tris = [];
  const n0 = nc * nr;
  const vertex = (c, r, a, b, o, own = fine.res[o + b * V + a]) => {
    // (a corner is the chunk's node, unless the fine level moves it: then every cell round it is fine, and shares it)
    if (a % R === 0 && b % R === 0 && !fine.res[o + b * V + a] && Math.abs(own) < 0.05) return (r + b / R) * nc + c + a / R;
    // (shared by the cells that have it at one height: where a wall runs through the vertex itself, the cell before the wall has it
    // at the wall's foot and the one behind at its top; of one height for both, a cone of earth stood before the wall)
    const key = (r * R + b) * (nc * R + 1) + c * R + a, y = base(c, r, a, b) + own, there = ids.get(key) || [];
    let id = there.find((i) => Math.abs(extra[(i - n0) * 6 + 1] - y) < 0.05);
    if (id !== undefined) return id;
    id = n0 + extra.length / 6;
    ids.set(key, [...there, id]);
    const x = minX + (i0 + c + a / R) * cell, z = minZ + (j0 + r + b / R) * cell;
    extra.push(x, y, z, ...normalAt(x, z, x, z));
    return id;
  };
  // (the drawn corners, carving included, interpolated as the cell's triangles; the residual goes on top)
  const base = (c, r, a, b) => {
    const p = (cr) => positions[cr * 3 + 1], k = r * nc + c;
    const h00 = p(k), h10 = p(k + 1), h01 = p(k + nc), h11 = p(k + nc + 1), fu = a / R, fv = b / R;
    return fu >= fv ? h00 + fu * (h10 - h00) + fv * (h11 - h10) : h00 + fv * (h01 - h00) + fu * (h11 - h01);
  };
  // (the slope round a point, on the side of a retaining wall that (sx, sz) lies on)
  const normalAt = (x, z, sx, sz) => {
    const hl = plainHeightOn(TERRAIN, x - step, z, sx, sz), hr = plainHeightOn(TERRAIN, x + step, z, sx, sz), hu = plainHeightOn(TERRAIN, x, z - step, sx, sz), hd = plainHeightOn(TERRAIN, x, z + step, sx, sz);
    const nx = (hl - hr) / (2 * step), nz = (hu - hd) / (2 * step), len = Math.hypot(nx, 1, nz);
    return [Math.round((nx / len) * 127), Math.round((1 / len) * 127), Math.round((nz / len) * 127)];
  };
  // A cell retaining walls run through (terrain-grid.js fine.cuts): each fine triangle split along the walls' chords,
  // each part on its region's surface (the vertices in their own region shared with the cells round, those on a chord
  // the cell's own, at the height of the region they bound)
  const cutCell = (c, r, o, cut, pieces = null) => {
    const res = fine.cutRes, regions = 1 << cut.chords.length, VV = V * V;
    // (a polygon's corner: x, z, its height in every region, its region, its shared id if it is the cell's vertex)
    const corner = (a, b) => {
      const x = minX + (i0 + c + a / R) * cell, z = minZ + (j0 + r + b / R) * cell, h0 = base(c, r, a, b), h = [];
      for (let g = 0; g < regions; g++) h.push(h0 + res[cut.at + g * VV + b * V + a]);
      const region = cutRegion(cut, x, z);
      return { x, z, h, region, id: () => vertex(c, r, a, b, o, res[cut.at + region * VV + b * V + a]) };
    };
    const onChord = new Map();
    for (let b = 0; b < R; b++) for (let a = 0; a < R; a++) {
      const p00 = corner(a, b), p10 = corner(a + 1, b), p01 = corner(a, b + 1), p11 = corner(a + 1, b + 1);
      for (const tri of [[p00, p11, p10], [p00, p01, p11]]) {
        // split by each chord in turn: the pieces with the region bits fixed so far
        let parts = [{ poly: tri, bits: 0 }];
        cut.chords.forEach((ch, i) => {
          const next = [], d = (p) => (ch.bx - ch.ax) * (p.z - ch.az) - (ch.bz - ch.az) * (p.x - ch.ax);
          for (const { poly, bits } of parts) {
            for (const left of [0, 1]) {
              const out = [];
              for (let m = 0; m < poly.length; m++) {
                const p = poly[m], q = poly[(m + 1) % poly.length], dp = d(p), dq = d(q);
                if ((dp > 0 ? 1 : 0) === left) out.push(p);
                if ((dp > 0) !== (dq > 0)) {
                  const t = dp / (dp - dq);
                  out.push({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, h: p.h.map((hp, g) => hp + (q.h[g] - hp) * t), region: -1 });
                }
              }
              if (out.length >= 3) next.push({ poly: out, bits: bits | (left << i) });
            }
          }
          parts = next;
        });
        for (const { poly, bits } of parts) {
          const ids = poly.map((p) => {
            if (p.region === bits) return p.id();
            const key = `${Math.round(p.x * 1000)}/${Math.round(p.z * 1000)}/${bits}`;
            let id = onChord.get(key);
            if (id === undefined) {
              // (its slope read a centimetre into the piece)
              let cx = 0, cz = 0;
              for (const q of poly) { cx += q.x / poly.length; cz += q.z / poly.length; }
              const l = Math.hypot(cx - p.x, cz - p.z) || 1;
              id = n0 + extra.length / 6;
              extra.push(p.x, p.h[bits], p.z, ...normalAt(p.x, p.z, p.x + ((cx - p.x) / l) * 0.01, p.z + ((cz - p.z) / l) * 0.01));
              onChord.set(key, id);
            }
            return id;
          });
          if (pieces) { pieces.push(poly.map((p, m) => Object.assign([p.x, p.z, p.h[bits], ids[m]], { whole: true }))); continue; } // (for a stream's channel to cut)
          for (let m = 2; m < ids.length; m++) tris.push(ids[0], ids[m - 1], ids[m]);
        }
      }
    }
  };
  // (the triangles of the cells a stream's channel runs through, cut along its rims after the walls', below)
  const wetPieces = new Map();
  for (const cr of wet.keys()) {
    const c = cr % nc, r = (cr - c) / nc, cut = cells.has(cr) && cutOf(TERRAIN, (j0 + r) * cols + i0 + c);
    if (cut) { const pieces = []; cutCell(c, r, cells.get(cr), cut, pieces); wetPieces.set(cr, pieces); }
  }
  // (the vertices of the streams' banks and of the steep ground by them: BANK_NORMAL, below)
  const banks = new Set(), beside = new Set();
  // A cell a stream's channel runs through: its triangles outside the rims (new corners at the drawn surface's height)
  if (wet.size) {
    const rims = new Map();
    const wetCell = (cr, stretches) => {
      const c = cr % nc, r = (cr - c) / nc, o = cells.get(cr), F = o === undefined ? 1 : R, m = cell / F;
      const quads = Array.from(stretches, (code) => stretchCorners(channels.list[Math.floor(code / 65536)], code % 65536));
      const corner = (a, b) => {
        const v = o === undefined ? (r + b) * nc + c + a : vertex(c, r, a, b, o), e = (v - n0) * 6 + 1;
        return [minX + (i0 + c) * cell + a * m, minZ + (j0 + r) * cell + b * m, v < n0 ? positions[v * 3 + 1] : extra[e], v];
      };
      const id = (p) => {
        if (Number.isInteger(p[3]) && p.whole) return p[3];
        const key = `${Math.round(p[0] * 1000)}/${Math.round(p[1] * 1000)}/${Math.round(p[2] * 200)}`; // (two heights at a wall)
        let v = rims.get(key);
        if (v === undefined) { v = n0 + extra.length / 6; rims.set(key, v); extra.push(p[0], p[2], p[1], ...normalAt(p[0], p[1], p[0], p[1])); }
        return v;
      };
      const put = (pieces) => {
        for (const poly of subtractQuads(pieces, quads)) { const ids = poly.map(id); for (let q = 2; q < ids.length; q++) tris.push(ids[0], ids[q - 1], ids[q]); for (const v of ids) beside.add(v); }
      };
      if (wetPieces.has(cr)) { put(wetPieces.get(cr)); return; }
      for (let b = 0; b < F; b++) for (let a = 0; a < F; a++) {
        const p00 = corner(a, b), p10 = corner(a + 1, b), p01 = corner(a, b + 1), p11 = corner(a + 1, b + 1);
        for (const p of [p00, p10, p01, p11]) p.whole = true;
        put([[p00, p11, p10], [p00, p01, p11]]);
      }
    };
    let n = 0;
    for (const [cr, stretches] of wet) { wetCell(cr, stretches); if (++n % 12 === 0) yield; }
    yield;
    // (the drawn surface at a point: the ground's, sunk under the streets as the nodes are)
    const drawn = (x, z) => {
      const u = (x - minX) / cell, v = (z - minZ) / cell, i = Math.floor(u), j = Math.floor(v), k = j * cols + i, fu = u - i, fv = v - j;
      const c00 = cutAt(k), c10 = cutAt(k + 1), c01 = cutAt(k + cols), c11 = cutAt(k + cols + 1);
      return bankHeight(x, z) - (fu >= fv ? c00 + fu * (c10 - c00) + fv * (c11 - c10) : c00 + fv * (c01 - c00) + fu * (c11 - c01)) / 1000;
    };
    const own = new Map();
    channelGround(TERRAIN, i0, j0, nc, nr, drawn, bankHeight, (poly) => {
      const ids = poly.map((p) => {
        const key = p.map((v) => Math.round(v * 500)).join('/');
        let v = own.get(key);
        if (v === undefined) { v = n0 + extra.length / 6; own.set(key, v); banks.add(v); extra.push(p[0], p[2], p[1], Math.round(p[3] * 127), Math.round(p[4] * 127), Math.round(p[5] * 127)); }
        return v;
      });
      for (let q = 2; q < ids.length; q++) tris.push(ids[0], ids[q - 1], ids[q]);
    });
    most = Math.max(most, 2);
    yield;
  }
  let done = 0;
  for (const [cr, o] of cells) {
    if (wet.has(cr)) continue;
    if (++done % CELLS_AT_ONCE === 0) yield;
    const c = cr % nc, r = (cr - c) / nc;
    const cut = cutOf(TERRAIN, (j0 + r) * cols + i0 + c);
    if (cut) { cutCell(c, r, o, cut); continue; }
    for (let b = 0; b < R; b++) for (let a = 0; a < R; a++) {
      const v00 = vertex(c, r, a, b, o), v10 = vertex(c, r, a + 1, b, o), v01 = vertex(c, r, a, b + 1, o), v11 = vertex(c, r, a + 1, b + 1, o);
      tris.push(v00, v11, v10, v00, v01, v11);
    }
  }
  const count = n0 + extra.length / 6;
  const pos = new Float32Array(count * 3), nor = new Int8Array(count * 3);
  pos.set(positions.subarray(0, n0 * 3)); nor.set(normals.subarray(0, n0 * 3));
  for (let e = 0, v = n0 * 3; e < extra.length; e += 6, v += 3) {
    pos[v] = extra[e]; pos[v + 1] = extra[e + 1]; pos[v + 2] = extra[e + 2];
    nor[v] = extra[e + 3]; nor[v + 1] = extra[e + 4]; nor[v + 2] = extra[e + 5];
  }
  for (const v of [...banks, ...beside]) {
    const l = Math.hypot(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]) / 127;
    if (!banks.has(v) && nor[v * 3 + 1] < l * 127 * 0.64) continue; // (a rock face by the stream, js/swissimage.js rockFace: no bank)
    if (nor[v * 3 + 1] < l * 127 * 0.85) for (let q = 0; q < 3; q++) nor[v * 3 + q] = Math.round((nor[v * 3 + q] / l) * BANK_NORMAL);
  }
  // The new index: the full level (plain cells' triangles, then the fine ones), then the coarse levels as they were
  const rest = levels.slice(1).reduce((s, l) => s + l.count, 0);
  const out = new (count > 65535 ? Uint32Array : Uint16Array)(kept.length + tris.length + rest);
  out.set(kept); out.set(tris, kept.length);
  let at = kept.length + tris.length;
  const next = [{ ...l0, start: 0, count: at }];
  for (const l of levels.slice(1)) {
    out.set(index.subarray(l.start, l.start + l.count), at);
    next.push({ ...l, start: at, error: Math.max(l.error, most) });
    at += l.count;
  }
  return { positions: pos, normals: nor, index: out, levels: next };
}
// The steep ground of a stream's bank is marked by the length of its normals (js/swissimage.js bankInWinter: the shading
// takes only their direction): a channel stands steeper than the slopes the snow lies on, and its grass stayed green
export const BANK_NORMAL = 0.55;
const fineTest = (x0, x1, z0, z1) => fineIn(TERRAIN, x0, x1, z0, z1);
/** How many cells the fine level holds (for the tests and the probes) */
export const fineTerrainCells = () => TERRAIN.fine?.slot.size || 0;
/** Drops the fine level in a box (a module that reshapes the 8 m nodes there at load, before the meshes: js/level-lots.js) */
export const clearFineGround = (x0, x1, z0, z1) => clearFine(TERRAIN, x0, x1, z0, z1);

// The chunks behind a block are built once the camera comes near (not on the phone: there it stood still for a second
// on a long flight)
const LATE_CHUNKS = QUALITY.terrainBlock > 1 && !QUALITY.mobile;
export function buildTerrainMeshes(material, { chunk = CHUNK, carve = null, depths = null } = {}) {
  const { cols, rows, cell, minX, minZ } = TERRAIN;
  baseCut = sparseArray(Uint16Array, cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    if (!nodeOn(i, j)) continue;
    const k = j * cols + i, d = Math.max(carve ? carve(minX + i * cell, minZ + j * cell) : 0, depths ? depths[k] : 0);
    if (d > 0) baseCut.set(k, Math.min(65535, Math.round(d * 1000)));
  }
  const meshes = [];
  for (let j0 = 0; j0 < rows - 1; j0 += chunk) for (let i0 = 0; i0 < cols - 1; i0 += chunk) {
    const nc = Math.min(chunk, cols - 1 - i0) + 1, nr = Math.min(chunk, rows - 1 - j0) + 1;
    if (!anyOn(i0, j0, nc, nr)) continue;
    // (behind a block, far off: built when the camera comes near, streamTerrain)
    const coarse = LATE_CHUNKS ? unbuiltGeometry(i0, j0, nc, nr) : chunkGeometry(i0, j0, nc, nr, STEPS_FAR);
    const mesh = new THREE.Mesh(coarse, material);
    mesh.userData.lodLevels = coarse.userData.lodLevels;
    mesh.onBeforeRender = drawLevel;
    mesh.receiveShadow = true;
    mesh.name = `terrain ${i0}/${j0}`;
    mesh.userData.chunk = { i0, j0, n: chunk }; // its orthophoto(s) (swissimage.js: tiles of 64 nodes)
    const c = coarse.boundingSphere.center;
    const record = {
      mesh, level: LATE_CHUNKS ? 'none' : 'far', x: c.x, z: c.z,
      steps: (level) => chunkSteps(i0, j0, nc, nr, level === 'full' ? null : level === 'mid' ? STEPS_MID : STEPS_FAR)
    };
    terrainChunks.push(record);
    chunkByKey.set(`${i0}/${j0}`, record);
    meshes.push(mesh);
  }
  dirtyChunks.clear(); // (whatever was carved before the meshes existed is in them)
  if (QUALITY.terrainBlock > 1) {
    meshes.push(...buildTerrainBlocks(material, chunk));
    const behind = new Set(terrainBlocks.flatMap((b) => b.chunks));
    for (const t of terrainChunks) if (!behind.has(t) && t.level === 'none') setChunkGeometry(t, 'far');
  }
  return meshes;
}

// Far off, `QUALITY.terrainBlock` x as many chunks are drawn as one (its coarse levels, its photograph composed of
// theirs, js/swissimage.js): of ~590 terrain draws in a view from the town ~530 lay beyond 4 km. A block gives way to its
// chunks once the camera comes within BLOCK_NEAR of it and their photographs are in (at BLOCK_LATEST whatever is)
const BLOCK_FAR = 3000, BLOCK_NEAR = 2600, BLOCK_LATEST = 2100, BLOCK_SOON = 3400; // m from the block's edge
const terrainBlocks = [];
function buildTerrainBlocks(material, chunk) {
  const { cols, rows } = TERRAIN, size = chunk * QUALITY.terrainBlock, meshes = [];
  for (let j0 = 0; j0 < rows - 1; j0 += size) for (let i0 = 0; i0 < cols - 1; i0 += size) {
    const chunks = terrainChunks.filter(({ mesh: { userData: { chunk: c } } }) => c.i0 >= i0 && c.i0 < i0 + size && c.j0 >= j0 && c.j0 < j0 + size);
    if (chunks.length < 2) continue;
    const g = chunkGeometry(i0, j0, Math.min(size, cols - 1 - i0) + 1, Math.min(size, rows - 1 - j0) + 1, STEPS_FAR);
    const mesh = new THREE.Mesh(g, material);
    mesh.name = `terrain block ${i0}/${j0}`;
    mesh.userData.lodLevels = g.userData.lodLevels;
    mesh.userData.chunk = { i0, j0, n: size };
    mesh.userData.block = true;
    mesh.onBeforeRender = drawLevel;
    mesh.receiveShadow = true;
    mesh.visible = false;
    terrainBlocks.push({ mesh, chunks, box: g.boundingBox });
    meshes.push(mesh);
  }
  return meshes;
}
/** Whether a block stands in for its chunks, `d` m from its edge; `ready`: the chunks' photographs are in */
export function blockShown(d, shown, ready) {
  if (d > BLOCK_FAR) return true;
  return shown && (d > BLOCK_NEAR || (!ready && d > BLOCK_LATEST));
}
/** Blocks or their chunks, by the distance from `position` (streamTerrain, and once before the photographs load) */
export function placeTerrainBlocks(position) {
  for (const b of terrainBlocks) {
    const d = Math.hypot(Math.max(b.box.min.x - position.x, 0, position.x - b.box.max.x), Math.max(b.box.min.z - position.z, 0, position.z - b.box.max.z));
    const ready = b.chunks.every((c) => c.mesh.userData.orthoMap || !c.mesh.userData.orthoRect);
    const shown = blockShown(d, b.mesh.visible, ready);
    b.mesh.visible = shown;
    for (const c of b.chunks) { if (!shown && c.level === 'none') setChunkGeometry(c, 'far'); c.mesh.visible = !shown; c.mesh.userData.hidden = shown && d > BLOCK_SOON; } // (hidden: its photograph may go, js/swissimage.js)
  }
}

/**
 * Rebuilds the terrain chunks whose carving changed (carveRoads), nearest to `position` first, until `until`
 * (performance.now() ms; `all` every one at once). Returns how many were rebuilt.
 */
export function refreshTerrainChunks({ all = false, until = Infinity, position = null } = {}) {
  if (!dirtyChunks.size || !terrainChunks.length) return 0;
  let keys = [...dirtyChunks];
  if (position && !all) {
    const dist = (k) => { const t = chunkByKey.get(k); return t ? Math.hypot(t.x - position.x, t.z - position.z) : Infinity; };
    keys.sort((p, q) => dist(p) - dist(q));
  }
  let n = 0;
  for (const key of keys) {
    if (!all && performance.now() >= until) break;
    dirtyChunks.delete(key);
    const t = chunkByKey.get(key);
    if (!t || t.level === 'none') continue;
    if (!setChunkGeometry(t, t.level, until)) break;
    n++;
  }
  return n;
}
/** How many terrain chunks still wait to be rebuilt after a change of carving (for the tests and the probes) */
export const dirtyTerrainChunks = () => dirtyChunks.size;

let working = null; // (the chunk being built over several frames: { t, level, steps })
/** Gives chunk `t` its geometry at `level`; false: not done by `until`, and carried on by streamTerrain in the next frames */
function setChunkGeometry(t, level, until = Infinity) {
  if (working?.t === t) working = null; // (begun before: its ground has changed since, or it is wanted at another level)
  const steps = t.steps(level);
  if (until === Infinity) { for (;;) { const { done, value } = steps.next(); if (done) { putChunkGeometry(t, level, value); return true; } } }
  working = { t, level, steps };
  return workOn(until);
}
function workOn(until) {
  const { t, level, steps } = working;
  do {
    const { done, value } = steps.next();
    if (done) { working = null; putChunkGeometry(t, level, value); return true; }
  } while (performance.now() < until);
  return false;
}
function putChunkGeometry(t, level, next) {
  // flattenDraws can replace the original geometry on first use. Dispose the
  // geometry actually holding the GPU buffers, including on a road re-carve.
  t.mesh.geometry.dispose();
  t.mesh.geometry = next;
  t.mesh.userData.lodLevels = next.userData.lodLevels;
  t.level = level;
}
let lastStream = -Infinity, pending = [];
/**
 * Swaps the terrain chunks between their full and coarse geometry by the distance from `position` (call every frame:
 * it looks every 0.3 s, and builds the chunks due, nearest first, within ~4 ms a frame); `all` brings every chunk in
 * range up to date at once (before the first frame).
 */
export function streamTerrain(position, { all = false } = {}) {
  const now = performance.now();
  if (all || now - lastStream > 300) {
    lastStream = now;
    placeTerrainBlocks(position);
    pending = [];
    for (const t of terrainChunks) {
      if (t.level === 'none' && t.mesh.userData.hidden) continue; // (its block is what is seen; built from BLOCK_SOON on, before it shows)
      const d = Math.hypot(t.x - position.x, t.z - position.z);
      const level = terrainDetail(d, t.level);
      if (level !== t.level && !(working?.t === t && working.level === level)) pending.push({ t, d, level });
    }
    pending.sort((a, b) => b.d - a.d); // (nearest last: popped first)
  }
  const until = all ? Infinity : now + 4;
  if (working && !workOn(until)) return;
  while (pending.length && performance.now() < until) {
    const { t, level } = pending.pop();
    if (!setChunkGeometry(t, level, until)) return;
  }
  // (and the chunks whose carving changed, js/world-stream.js, in what is left of the budget)
  if (dirtyChunks.size) refreshTerrainChunks({ all, until, position });
}
/** How many terrain chunks hold their full geometry (for the tests and the HUD) */
export const fullTerrainChunks = () => terrainChunks.filter((t) => t.level === 'full').length;

// --- Laying flat engine geometry onto the surface -------------------------------------------------------------------------
function interpolateAttribute(attr, weights, sources) {
  const size = attr.itemSize, src = attr.array, n = sources.length;
  const out = new (attr.normalized ? src.constructor : Float32Array)(n * size);
  for (let v = 0; v < n; v++) {
    const base = sources[v] * 3;
    for (let c = 0; c < size; c++) {
      let s = 0;
      for (let k = 0; k < 3; k++) s += weights[v * 3 + k] * src[(base + k) * size + c];
      out[v * size + c] = attr.normalized ? Math.round(s) : s;
    }
  }
  return new THREE.BufferAttribute(out, size, attr.normalized);
}

const SLACK_OVER = 8; // (over the ground an eighth of the slack: the road paint lies 1-2 cm over the asphalt)
/**
 * A layer's triangles as cutToGrid cut them along the terrain's (`cut`: positions, weights, sources), put together again
 * where the ground hardly bends: a triangle of the layer (`flat`: its corners) stays whole, or is halved along its longest
 * edge as often as it takes, while it lies no more than `slack` under the ground and an eighth of that over it. Where this
 * saves nothing, the cuts stay.
 */
export function easeCuts(cut, flat, heightAt, slack) {
  if (!(slack > 0)) return cut;
  const { positions: P, weights: W, sources: S } = cut, n = S.length, oP = [], oW = [], oS = [];
  for (let v0 = 0; v0 < n;) {
    const tri = S[v0], b = tri * 9;
    let v1 = v0;
    while (v1 < n && S[v1] === tri) v1++;
    const count = (v1 - v0) / 3, at = (w, k) => w[0] * flat[b + k] + w[1] * flat[b + 3 + k] + w[2] * flat[b + 6 + k];
    const height = (w) => heightAt(at(w, 0), at(w, 2)), H = new Float64Array(v1 - v0);
    for (let v = v0; v < v1; v++) H[v - v0] = heightAt(P[v * 3], P[v * 3 + 2]);
    const whole = [], mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
    const over = (off) => (off > 0 ? off * SLACK_OVER : -off) > slack;
    const lies = (A, B, C, ha, hb, hc) => {
      const det = A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0]);
      for (let v = v0; v < v1; v++) {
        const x = W[v * 3], y = W[v * 3 + 1], z = W[v * 3 + 2];
        const p = (x * (B[1] * C[2] - B[2] * C[1]) - y * (B[0] * C[2] - B[2] * C[0]) + z * (B[0] * C[1] - B[1] * C[0])) / det;
        const q = (A[0] * (y * C[2] - z * C[1]) - A[1] * (x * C[2] - z * C[0]) + A[2] * (x * C[1] - y * C[0])) / det, r = 1 - p - q;
        if (p > -1e-6 && q > -1e-6 && r > -1e-6 && over(p * ha + q * hb + r * hc - H[v - v0])) return false;
      }
      for (const [s, t, hs, ht] of [[A, B, ha, hb], [B, C, hb, hc], [C, A, hc, ha]]) if (over((hs + ht) / 2 - height(mid(s, t)))) return false;
      return true;
    };
    const len = (p, q) => Math.hypot(at(p, 0) - at(q, 0), at(p, 2) - at(q, 2));
    const halve = (A, B, C, ha, hb, hc) => {
      if (whole.length >= count * 3) return;
      if (lies(A, B, C, ha, hb, hc)) { whole.push(A, B, C); return; }
      const ab = len(A, B), bc = len(B, C), ca = len(C, A);
      if (Math.max(ab, bc, ca) < 1) { whole.length = count * 3; return; } // (no use: the cuts are as good)
      if (ab >= bc && ab >= ca) { const M = mid(A, B), h = height(M); halve(A, M, C, ha, h, hc); halve(M, B, C, h, hb, hc); }
      else if (bc >= ca) { const M = mid(B, C), h = height(M); halve(B, M, A, hb, h, ha); halve(M, C, A, h, hc, ha); }
      else { const M = mid(C, A), h = height(M); halve(C, M, B, hc, h, hb); halve(M, A, B, h, ha, hb); }
    };
    if (count > 1) { const A = [1, 0, 0], B = [0, 1, 0], C = [0, 0, 1]; halve(A, B, C, height(A), height(B), height(C)); }
    if (count > 1 && whole.length < count * 3) for (const w of whole) { oP.push(at(w, 0), at(w, 1), at(w, 2)); oW.push(...w); oS.push(tri); }
    else for (let v = v0; v < v1; v++) { oP.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); oW.push(W[v * 3], W[v * 3 + 1], W[v * 3 + 2]); oS.push(tri); }
    v0 = v1;
  }
  return { positions: new Float32Array(oP), weights: new Float32Array(oW), sources: new Uint32Array(oS) };
}

/**
 * A flat ground layer (built at a small y offset over a flat world) laid on the terrain: subdivided until no edge is
 * longer than `maxEdge` (the city's streets are smooth at that scale), every vertex lifted onto the surface plus `lift`
 * (so that the chords between vertices stay above the ground), with the terrain's normals.
 * `deck`: the layer belongs to a bridge and follows its deck. `surface`: 'ground' (default), 'water', or 'trod': the
 * ground with the paths' benches (what is laid along a path, a groomed trail, lies on its bench and level with it).
 * `conform`: the layer is cut along the terrain's own triangles already (js/ground-geometry.js tiledPolygon): not split.
 * `fit`: it is cut along them here (terrain-grid.js cutToGrid) and so lies on the ground everywhere: the streets;
 * `slack` (m): with fewer pieces, where the ground hardly bends (easeCuts).
 */
export function drapeOverlay(geometry, { deck = false, surface = 'ground', maxEdge = 8, lift = 0.05, fineEdge = 0, conform = false, fit = false, slack = 0 } = {}) {
  // (the mobile profile, js/quality.js, splits the finer overlays less: up to twice the edge, never past the terrain's
  // own 8 m cells, under which the chords keep to the ground)
  if (QUALITY.drapeScale > 1 && maxEdge < 8) maxEdge = Math.min(8, maxEdge * QUALITY.drapeScale);
  const heightAt = deck ? (surface === 'rail' ? (x, z) => railSurfaceHeight(x, z) : (x, z) => surfaceHeight(x, z)) : surface === 'water' ? waterSurfaceHeight : surface === 'trod' ? trodWide : groundHeight;
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  // (over the fine level, chords no longer than its cells: a layer laid over a house front's step keeps to it — or
  // `fineEdge`, shorter: a broad surface over a retaining wall's slope, whose 4 m chords would sag under its crest)
  const finer = TERRAIN.fine && surface !== 'water' ? { edge: Math.min(fineEdge || Infinity, TERRAIN.cell / TERRAIN.fine.R), test: fineTest } : null;
  let { positions, weights, sources } = fit && !deck ? easeCuts(cutToGrid(TERRAIN, g.attributes.position.array), g.attributes.position.array, heightAt, slack)
    : subdivideTriangles(g.attributes.position.array, conform ? Infinity : maxEdge, conform ? null : finer);
  // (along a retaining wall, terrain-grid.js splitAtCuts: split on its line, each side lying on its own ground)
  const split = surface !== 'water' && !deck ? splitAtCuts(TERRAIN, positions, weights, sources) : null;
  if (split) ({ positions, weights, sources } = split);
  let nudge = split ? split.nudge : null;
  const open = deck || surface === 'water' ? null : outOfOpenings({ positions, weights, sources, nudge });
  if (open) ({ positions, weights, sources, nudge } = open);
  const normals = new Float32Array(positions.length);
  const n = { x: 0, y: 1, z: 0 };
  for (let v = 0; v < positions.length; v += 3) {
    const x = nudge ? positions[v] + nudge[(v / 3) * 2] : positions[v], z = nudge ? positions[v + 2] + nudge[(v / 3) * 2 + 1] : positions[v + 2];
    positions[v + 1] += heightAt(x, z) + lift;
    groundNormal(x, z, n);
    normals[v] = n.x; normals[v + 1] = n.y; normals[v + 2] = n.z;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  for (const [name, attr] of Object.entries(g.attributes)) {
    if (name !== 'position' && name !== 'normal') out.setAttribute(name, interpolateAttribute(attr, weights, sources));
  }
  out.computeBoundingSphere(); out.computeBoundingBox();
  if (g !== geometry) g.dispose();
  return out;
}

/** A groomed trail's snow: along the terrain's own triangles first, then fine enough for the paths' benches under it */
export function drapeTrail(geometry, { lift, maxEdge = 4 }) {
  const cut = drapeOverlay(geometry, { fit: true, lift: 0, surface: 'trod' }), p = cut.attributes.position.array;
  for (let i = 1; i < p.length; i += 3) p[i] = 0;
  const out = drapeOverlay(cut, { maxEdge, lift, surface: 'trod' });
  cut.dispose();
  return out;
}

/** Layers laid on the ground a few triangles at a time (js/steps.js), the pieces in order into `out`: merged, they are what one go gives */
export function* drapeSteps(out, geometry, options, drape = drapeOverlay, batch = 120) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, n = g.attributes.position.count;
  for (let from = 0; from < n; from += batch * 3) {
    const part = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) part.setAttribute(name, new THREE.BufferAttribute(a.array.subarray(from * a.itemSize, (from + batch * 3) * a.itemSize), a.itemSize, a.normalized));
    out.push(drape(part, options));
    part.dispose();
    yield;
  }
  if (g !== geometry) g.dispose();
}

const _px = new Float64Array(4), _pz = new Float64Array(4), _ph = new Float64Array(4);
/** Lifts every vertex by the surface height under it (small solids: curbs, walls; `deck` follows bridge decks) */
export function displaceGeometry(geometry, { deck = false } = {}) {
  const p = geometry.attributes.position;
  // (a solid by a retaining wall, terrain-grid.js fine.cuts, stands on the ground of its own side, read a little in
  // from each corner towards its middle: a curb along the wall's foot whose end reaches over the line would otherwise
  // be pulled up the wall's face by its full height)
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const cx = (geometry.boundingBox.min.x + geometry.boundingBox.max.x) / 2, cz = (geometry.boundingBox.min.z + geometry.boundingBox.max.z) / 2;
  // (a box's corners stand over four places: a height just read is not read again)
  let seen = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    let k = 0;
    while (k < 4 && k < seen && (_px[k] !== x || _pz[k] !== z)) k++;
    if (k === 4 || k === seen) {
      const d = Math.hypot(cx - x, cz - z), f = d > 2 ? 2 / d : 1;
      k = seen++ & 3;
      _px[k] = x; _pz[k] = z; _ph[k] = deck ? surfaceHeight(x, z) : gridHeightOn(TERRAIN, x, z, x + (cx - x) * f, z + (cz - z) * f);
    }
    p.setY(i, p.getY(i) + _ph[k]);
  }
  p.needsUpdate = true;
  geometry.computeBoundingSphere(); geometry.computeBoundingBox();
  return geometry;
}

// The terrain's grid of triangles, as js/ground-geometry.js cuts along it (cell by cell: how fine it is there)
let tiles = null;
export function terrainTiles() {
  if (tiles) return tiles;
  const { minX, minZ, cell, fine } = TERRAIN;
  return (tiles = { minX, minZ, cell, parts: fine ? (x, z) => (fineIn(TERRAIN, x + 0.5, x + cell - 0.5, z + 0.5, z + cell - 0.5) ? fine.R : 1) : undefined });
}
/** A polyline cut where it passes into the terrain's next triangle: what is laid along it lies on the ground (a painted line: drape it with `conform`) */
export const fitLine = (pts) => cutAtGrid(pts, terrainTiles());
/** The same for a kerb or a sidewalk's edge: on the phone without the cuts the ground hardly bends at (QUALITY.fitSlack) */
export function fitEdge(pts, slack = QUALITY.fitSlack, heightAt = groundHeight) {
  const cut = fitLine(pts);
  if (!(slack > 0) || cut.length <= 4) return cut;
  const n = cut.length / 2, h = Array.from({ length: n }, (_, i) => heightAt(cut[2 * i], cut[2 * i + 1])), out = [cut[0], cut[1]];
  const from = (i, j) => {
    const L = Math.hypot(cut[2 * j] - cut[2 * i], cut[2 * j + 1] - cut[2 * i + 1]) || 1;
    let worst = 0, at = -1;
    for (let k = i + 1; k < j; k++) {
      const off = h[i] + (h[j] - h[i]) * Math.hypot(cut[2 * k] - cut[2 * i], cut[2 * k + 1] - cut[2 * i + 1]) / L - h[k]; // (over the ground: positive)
      const bad = off > 0 ? off * SLACK_OVER : -off;
      if (bad > worst) { worst = bad; at = k; }
    }
    if (worst > slack) { from(i, at); from(at, j); } else out.push(cut[2 * j], cut[2 * j + 1]);
  };
  // (corner by corner of the line given: those stay)
  let i = 0;
  for (let c = 2; c < pts.length; c += 2) {
    let j = i + 1;
    while (j < n - 1 && (cut[2 * j] !== pts[c] || cut[2 * j + 1] !== pts[c + 1])) j++;
    from(i, j); i = j;
  }
  return out;
}

const RIGID_RADIUS = 20;
const _box = new THREE.Box3(), _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _inv = new THREE.Matrix4();
const isIdentity = (m) => m.equals(_m.identity());

/**
 * Lays an engine-built static subtree (built for a flat world) onto the terrain:
 *  - small objects (< 20 m) and groups of them move rigidly by the surface height under their centre, staying upright;
 *  - instanced meshes move each instance the same way;
 *  - both come down from the engine's raised sidewalks onto the terrain (sidewalkDrop);
 *  - large flat meshes (ground decals: road paint, plazas) are draped; other large merged meshes are displaced per vertex.
 * Subtrees whose userData.terrain is 'absolute' (already in world heights) are left alone.
 */
export function placeOnTerrain(root, stats = { rigid: 0, instances: 0, draped: 0, displaced: 0 }) {
  root.updateMatrixWorld(true);
  const visit = (obj) => {
    if (obj.userData.terrain === 'absolute' || obj.userData.terrainPlaced) return;
    obj.userData.terrainPlaced = true;
    if (obj.isInstancedMesh) {
      if (obj.instanceMatrix.usage === THREE.DynamicDrawUsage) return; // driven every frame by its owner
      _inv.copy(obj.matrixWorld).invert();
      const lifted = new THREE.Vector3();
      for (let i = 0; i < obj.count; i++) {
        obj.getMatrixAt(i, _m);
        _v.setFromMatrixPosition(_m).applyMatrix4(obj.matrixWorld);
        // The world-space lift expressed in the mesh's own frame
        lifted.copy(_v).setY(_v.y + surfaceHeight(_v.x, _v.z) - sidewalkDrop(_v.y)).applyMatrix4(_inv);
        _m.elements[12] = lifted.x; _m.elements[13] = lifted.y; _m.elements[14] = lifted.z;
        obj.setMatrixAt(i, _m);
      }
      obj.instanceMatrix.needsUpdate = true;
      obj.computeBoundingSphere?.(); obj.computeBoundingBox?.();
      stats.instances += obj.count;
      return;
    }
    {
      _box.setFromObject(obj, true);
      const size = _box.isEmpty() ? null : _box.getSize(new THREE.Vector3());
      const radius = size ? Math.hypot(size.x, size.z) / 2 : 0;
      if (!size || radius <= RIGID_RADIUS) {
        const c = size ? _box.getCenter(new THREE.Vector3()) : _v.setFromMatrixPosition(obj.matrixWorld);
        const dy = surfaceHeight(c.x, c.z) - (size ? sidewalkDrop(_box.min.y) : 0);
        // Rigid lift in the parent's frame (parents here are plain, unrotated groups)
        obj.position.y += dy;
        obj.updateMatrixWorld(true);
        stats.rigid++;
        return;
      }
      if ((obj.isMesh || obj.isLine || obj.isPoints) && obj.geometry?.attributes?.position) {
        if (!isIdentity(obj.matrixWorld)) {
          obj.geometry.applyMatrix4(obj.matrixWorld);
          obj.position.set(0, 0, 0); obj.quaternion.identity(); obj.scale.set(1, 1, 1);
          if (obj.parent) { obj.applyMatrix4(_inv.copy(obj.parent.matrixWorld).invert()); }
          obj.updateMatrixWorld(true);
        }
        const flat = size.y < 0.6 && obj.isMesh;
        if (flat) { const g = drapeOverlay(obj.geometry, { deck: !!obj.userData.deck, maxEdge: 16 }); if (g !== obj.geometry) { obj.geometry.dispose(); obj.geometry = g; } stats.draped++; }
        else { displaceGeometry(obj.geometry, { deck: true }); stats.displaced++; }
      }
      for (const child of [...obj.children]) visit(child);
    }
  };
  visit(root);
  return stats;
}

export const TERRAIN_INFO = { fields: TERRAIN.fields, cols: TERRAIN.cols, rows: TERRAIN.rows, cell: TERRAIN.cell, deckSegments };

/** Shifts flat-world colliders ({ minX, maxX, minZ, maxZ, minY?, maxY }) onto the terrain: from the lowest ground under
 * the footprint up to the height above the highest. `baseY` keeps the shift (heights relative to the ground: maxY - baseY).
 * The ground or a bridge's deck, not a landing platform on a roof (addPlatform): the wall under the Spital Davos' Rega
 * pad was measured from the pad, 14 m over the ground, and stood 9 m over the pad along its south edge, unseen. */
export function liftColliders(colliders) {
  for (const c of colliders) {
    if (c.baseY !== undefined) continue;
    let lo = Infinity, hi = -Infinity;
    for (const x of [c.minX, (c.minX + c.maxX) / 2, c.maxX]) for (const z of [c.minZ, (c.minZ + c.maxZ) / 2, c.maxZ]) {
      const g = trodHeight(x, z), d = deckHeight(x, z, false);
      const h = d > g ? d : g;
      if (h < lo) lo = h;
      if (h > hi) hi = h;
    }
    c.baseY = lo;
    c.minY = (c.minY ?? 0) + lo;
    c.maxY = (c.maxY ?? 0) + hi;
  }
  return colliders;
}
