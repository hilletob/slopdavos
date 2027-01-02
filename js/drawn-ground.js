import { surfaceHeight, groundHeight, trodWide, sidewalkRise, ROAD_TOP, trailFloor } from './terrain.js';
import { snowLift, snowLifts } from './snow-surface.js';
import { CellLists } from './cell-lists.js';
import { mappedRoadAt, mappedRoadSegments, onSegment } from './mapped-geometry.js';
import { inCornerCut, streetCorners, isCarriageway } from './street-corners.js';
import { busBaySegments, streetBaySegments } from './bus-bays.js';
import { TOWN_DATA } from './city-config.js';
import { PARKING_DATA } from './parking-data.js';
import { LARET_GROUND } from './laret-station-data.js';
import { GROUND_CELLS, decodeMarkingsCell, inParkingBay } from './ground-markings-area.js';
import { pointInSurface, ringBounds } from './ground-geometry.js';

// js/drawn-ground.js
// The ground as it is drawn: how far its asphalt, slabs and yards lie over the terrain at a point, for what stands
// still on it and is looked at from close by (the cars of the player's homes, js/gta-garage.js), and for all that walks and drives
// (standLift: js/controllers.js getGroundHeight, js/pedestrian-system.js), in winter with the runs' and the Loipen's snow. The heights are those of the drawing modules: raised sidewalks and platforms their own rise
// (js/terrain.js sidewalkRise) > the streets 0.11 (js/city-grid.js, with their rounded corners, the bus bays and the
// asphalt of the bays beside them) > the car parks 0.09 (js/parking.js) > the
// surveyed pavements 0.07 and the yards 0.06, the traffic islands 0.125 over the street (js/vector-ground.js PAVED_LIFT).
// The yards lie in the cells of the traced ground (data/ground-markings/<cell>.json), fetched for the drawing and not
// kept: loadYards() fetches (from the browser's cache) and keeps the cell of a point; until then the painted bays count
// as yards.

const LOT_TOP = 0.09, YARD_TOP = 0.06, KIND_TOP = { pavement: 0.07, island: 0.125 }, WAY_TOP = 0.105; // (a footway's slabs)
const PATH_TOP = 0.08; // m: a path's own surface over its bench
const KEPT_CELLS = 24; // the cells whose yards stay in memory

// (the lane and the turning place of Davos Laret's station, no traced cell's)
const LARET = LARET_GROUND.sites[0].surfaces.map(({ ring }) => ({ ring, box: ringBounds(ring) }));
let lots = null;
/** The car parks with an asphalt of their own (js/parking.js lotSurface: the traced ones lie on their yard's) */
const lotList = () => lots || (lots = (PARKING_DATA || []).filter((l) => l.kind !== 'traced' && l.ring?.length >= 6).map((l) => ({ ring: l.ring, box: ringBounds(l.ring) })));
const inBox = (b, x, z) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3];
let cellGrid = null;
function cellAt(x, z) {
  if (!cellGrid) {
    cellGrid = new Map();
    for (const c of GROUND_CELLS) for (let i = Math.floor(c.box[0] / 120); i * 120 < c.box[2]; i++) for (let j = Math.floor(c.box[1] / 120); j * 120 < c.box[3]; j++) {
      const k = i * 65536 + j;
      if (!cellGrid.has(k)) cellGrid.set(k, []);
      cellGrid.get(k).push(c);
    }
  }
  const list = cellGrid.get(Math.floor(x / 120) * 65536 + Math.floor(z / 120));
  if (list) for (const c of list) if (x >= c.box[0] && x < c.box[2] && z >= c.box[1] && z < c.box[3]) return c;
  return null;
}

const yards = new Map(); // cell id -> [{ ring, holes, box }] | a promise of them
const URL_BASE = new URL('../data/ground-markings/', import.meta.url);
/** Fetches the yards round (x, z); resolves to true when they are new (what stands there wants placing again) */
export async function loadYards(x, z) {
  const cell = cellAt(x, z);
  if (!cell || cell.empty || yards.has(cell.id)) return false;
  const load = fetch(new URL(`${cell.id}.json`, URL_BASE))
    .then((res) => (res.ok ? res.json() : null))
    .then((file) => (file ? decodeMarkingsCell(cell.id, file).surfaces.map((s) => ({ top: KIND_TOP[s.kind] || YARD_TOP, ring: s.ring, holes: s.holes, box: ringBounds(s.ring) })) : []));
  yards.set(cell.id, load);
  for (const id of yards.keys()) { if (yards.size <= KEPT_CELLS) break; if (Array.isArray(yards.get(id))) yards.delete(id); } // (the oldest go)
  try { yards.set(cell.id, await load); } catch { yards.delete(cell.id); return false; } // (no network: asked for again)
  return true;
}
const unread = new Set(); // (cells whose yards could not be fetched: not asked for again and again)
/** Whether what lies on the ground round (x, z) is known; fetches it if not */
export function yardsReady(x, z) {
  const cell = cellAt(x, z);
  if (!cell || cell.empty || unread.has(cell.id)) return true;
  const known = yards.get(cell.id);
  if (Array.isArray(known)) return true;
  if (!known) loadYards(x, z).then((fresh) => { if (!fresh && !yards.has(cell.id)) unread.add(cell.id); });
  return false;
}
/** The height of the highest yard, pavement or island at (x, z), 0 without one */
function yardTop(x, z) {
  if (LARET.some((y) => inBox(y.box, x, z) && pointInSurface(y, x, z))) return YARD_TOP;
  const cell = cellAt(x, z);
  if (!cell) return 0;
  const known = yards.get(cell.id);
  if (!Array.isArray(known)) return inParkingBay(x, z, 0.3) ? YARD_TOP : 0;
  let top = 0;
  for (const s of known) if (s.top > top && inBox(s.box, x, z) && pointInSurface(s, x, z)) top = s.top;
  return top;
}

// The streets' asphalt: the carriageways, their rounded corners, the bays beside them (js/bus-bays.js)
const onStreet = (x, z) => !!mappedRoadAt(x, z, isCarriageway) || inCornerCut(streetCorners(TOWN_DATA.roads), x, z)
  || busBaySegments().some((s) => onSegment(s, x, z)) || streetBaySegments().some((s) => onSegment(s, x, z));

/** How far the drawn ground at (x, z) lies over the terrain (or a bridge's deck) */
export function drawnLift(x, z) {
  const rise = sidewalkRise(x, z);
  if (rise > 0) return rise;
  const yard = yardTop(x, z);
  if (yard > ROAD_TOP) return yard; // (an island)
  if (onStreet(x, z)) return ROAD_TOP;
  if (lotList().some((l) => inBox(l.box, x, z) && pointInSurface(l, x, z))) return LOT_TOP;
  return yard;
}

// The footways, paths and unsealed roads by 32 m square (mappedRoadAt knows the streets only)
let ways = null;
function onWay(x, z) {
  if (!ways) {
    ways = new CellLists((put) => mappedRoadSegments().forEach((s, n) => {
      if (isCarriageway(s.road)) return;
      const pad = s.width / 2;
      for (let i = Math.floor((Math.min(s.a.x, s.b.x) - pad) / 32); i <= Math.floor((Math.max(s.a.x, s.b.x) + pad) / 32); i++) {
        for (let j = Math.floor((Math.min(s.a.z, s.b.z) - pad) / 32); j <= Math.floor((Math.max(s.a.z, s.b.z) + pad) / 32); j++) {
          put(i * 65536 + j, n);
        }
      }
    }));
  }
  const list = ways.slot(Math.floor(x / 32) * 65536 + Math.floor(z / 32)), segments = mappedRoadSegments();
  if (list >= 0) for (let k = ways.start[list]; k < ways.start[list + 1]; k++) if (onSegment(segments[ways.values[k]], x, z)) return true;
  return false;
}
/** How far what one walks and drives on at (x, z) lies over `base` (js/terrain.js surfaceHeight there): the drawn ground, a path, in
 *  `winter` a run's or a Loipe's snow; the bare meadow 0 */
export function standLift(x, z, base, winter = false) {
  let lift = drawnLift(x, z);
  if (!lift && onWay(x, z)) lift = base > groundHeight(x, z) + 0.02 ? PATH_TOP : WAY_TOP;
  return winter ? Math.max(lift, snowOver(x, z, base)) : lift;
}
/** The height of the drawn ground at (x, z) for something at about `nearY` */
export const drawnHeight = (x, z, nearY) => surfaceHeight(x, z, nearY) + drawnLift(x, z);

/**
 * Four wheels on a ground (`height(x, z)`), `half` the wheelbase's half and `track` the track's: { y (under the middle), pitch, roll (for a
 * rotation in the order YXZ), warp }: the plane through them, and how far the ground stands over it at the front left
 * and the rear right wheel, under it at the other two (a kerb under one wheel: the springs take it up).
 */
export function wheelPlane(x, z, heading, half, track, height) {
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const at = (l, t) => height(x + fx * half * l + fz * track * t, z + fz * half * l - fx * track * t); // (t = 1: the left)
  const fl = at(1, 1), fr = at(1, -1), bl = at(-1, 1), br = at(-1, -1);
  return {
    y: (fl + fr + bl + br) / 4,
    pitch: Math.atan2(bl + br - fl - fr, 4 * half),
    roll: Math.atan2(fl + bl - fr - br, 4 * track),
    warp: (fl - fr - bl + br) / 4
  };
}

// How far (m) a standing car's wheel goes up into its arch, and hangs down out of it
const TRAVEL_UP = 0.045, TRAVEL_DOWN = 0.1;
/** The springs on a ground of `warp` (wheelPlane): the pair of wheels on the higher diagonal goes `up`, the other
 *  `down`, and where the arches are full the body stands `lift` higher, so that no wheel sinks into the ground */
export function springs(warp) {
  const w = Math.abs(warp), up = Math.min(w, TRAVEL_UP), lift = w - up;
  return { up, down: Math.min(w + lift, TRAVEL_DOWN), lift };
}

const _s = {};
/**
 * The height of the winter's prepared snow as it is drawn at (x, z), over `base` (the ground one stands on there): a run's band lies on
 * the bare terrain, whatever path's bench crosses under it; a Loipe's on its trail, level over the bench's edges, wider than the bench
 * (js/terrain.js drapeOverlay, surface 'trod'). m over `base`.
 */
export function snowOver(x, z, base) {
  snowLifts(x, z, _s);
  let up = 0;
  if (_s.run > 0) up = Math.max(up, Math.min(_s.run, groundHeight(x, z) + _s.run - base));
  if (_s.loipe > 0) {
    const under = trailFloor(x, z); // (through an underpass: on its floor, and none on the street over it)
    up = Math.max(up, under === under ? (Math.abs(base - under) < 0.6 ? _s.loipe : 0) : trodWide(x, z) - base + _s.loipe);
  }
  return up;
}
/** What skis and boards stand on at (x, z): the run's snow, the Loipe's, or a path's bench that comes up through them (a summit's) */
export function skiHeight(x, z) {
  const g = groundHeight(x, z), base = surfaceHeight(x, z, g);
  return base + Math.max(snowOver(x, z, base), base > g + 0.02 ? PATH_TOP : 0);
}
/** A groomed trail's ground at (x, z): level over the path's bench and past its edges, a bridge's deck on one */
// (through the underpass at the Clavadelerstrasse on its floor)
export const trailHeight = (x, z) => { const under = trailFloor(x, z); if (under === under) return under + 0.03; const g = surfaceHeight(x, z, groundHeight(x, z)), t = trodWide(x, z); return t > g ? t : g; };

/** Whether loose or groomed snow lies at (x, z) in winter, which gives under a wheel or a track: not on the streets, yards and ways, cleared and driven hard */
export const softSnow = (x, z) => snowLift(x, z) > 0.1 || (!drawnLift(x, z) && !onWay(x, z));
