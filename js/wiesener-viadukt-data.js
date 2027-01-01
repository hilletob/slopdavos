import { DAVOS_DATA } from './davos-geodata.js';
import { viaduct } from './viaduct-kit.js';

// The Wiesener Viadukt of the Rhaetian Railway (Davos – Filisur, 1909): the highest and longest stone arch bridge of the
// RhB, 210 m long, the rails 88.9 m over the Landwasser, a main arch of 55 m and six side arches of 20 m, two on the
// Filisur side (west) and four on the Wiesen side (east), on slender, battered piers, its western arches on a curve.
// Built of limestone masonry (the arches' rings over a concrete core), a walkway on the south side towards Filisur.
// The numbers here; what they mean and the functions over them: js/viaduct-kit.js (js/viaduct.js builds it).
//
// The line: the OpenStreetMap way "Wiesner Viadukt" (narrow_gauge, bridge=viaduct, w31961398), which swissTLM3D's
// Eisenbahnnetz agrees with to a metre or two (its bridge runs 210 m from LV95 2773867.4 / 1173944.0). Its deck heights
// are the surveyed ones (tools/fetch-bridge-decks.mjs, swissSURFACE3D: 1189.6 m a.s.l. at the west end, 1196.4 m at the
// east end, 35 ‰ as the RhB has it), the very heights the rails, the overhead line and the trains follow (js/terrain.js
// deckHeight): the masonry's top is laid on them, so the track lies exactly on the viaduct. The walkway follows the
// footpath's own surveyed deck (w38021440, 2.4–3.3 m south of the track, 0.2–0.8 m below the rails).
//
// Distances `s` run along the way from its western end (s = 0, LV95 2773867.5 / 1173943.5) to the east (216 m, the
// bridgehead at the meadow below the station Davos Wiesen); offsets `o` are across, positive to the south (the left of
// the way's direction, the walkway's side).

export const RAIL_WAY = 'w31961398';
export const PATH_WAY = 'w38021440';

// The masonry's width (the arches' barrels and the spandrel walls), the deck slab's edges, the walkway's
export const WIDTH = 4.2;
export const DECK = { north: -2.45, walkway: 2.05, edge: 3.75, slab: 0.75, curb: 0.2, walkSlab: 0.35 };
// The railings: steel, 1.0 m over their curbs; the north one over the track's curb, the south one along the walkway's edge
export const RAILING = { north: -2.3, south: 3.62, height: 1.0, post: 2.0 };
// The batter of the piers (horizontal per vertical, each side): along the bridge and across it
export const BATTER = { along: 1 / 30, across: 1 / 24 };

// The arches from west to east: [from, to] in s, and their rise; `crown`: the crown's intrados under the rails
export const ARCHES = [
  { name: 'W1', from: 4, to: 24, rise: 10, crown: 2.0, ring: 0.9 },
  { name: 'W2', from: 27.5, to: 47.5, rise: 10, crown: 2.0, ring: 0.9 },
  { name: 'main', from: 53, to: 108, rise: 25, crown: 3.0, ring: 1.6 },
  { name: 'E1', from: 113.5, to: 133.5, rise: 10, crown: 2.0, ring: 0.9 },
  { name: 'E2', from: 137, to: 157, rise: 10, crown: 2.0, ring: 0.9 },
  { name: 'E3', from: 160.5, to: 180.5, rise: 10, crown: 2.0, ring: 0.9 },
  { name: 'E4', from: 184, to: 204, rise: 10, crown: 2.0, ring: 0.9 }
];
// The abutments: the masonry down into the slopes at either end (the west one a few metres back into the cutting)
export const ABUTMENTS = [{ from: -6, to: 4 }, { from: 204, to: 216 }];

function findWay(list, id, test) {
  return list.find((r) => r.id === id) || list.find(test) || null;
}

const railWay = findWay(DAVOS_DATA.railways || [], RAIL_WAY, (r) => r.bridge && /Wiesn?er Viadukt/i.test(r.name || ''));
const pathWay = railWay ? findWay(DAVOS_DATA.roads || [], PATH_WAY, (r) => r.bridge && r.kind === 'path' && Array.isArray(r.ys) &&
  Math.hypot(r.pts[0] - railWay.pts[0], r.pts[1] - railWay.pts[1]) < 8) : null;

/** The OpenStreetMap ids of the bridge ways the viaduct carries (js/city-grid.js leaves their generic slabs, parapets and piers out) */
export const VIADUCT_WAYS = new Set([railWay?.id, pathWay?.id].filter(Boolean));
export const WIESENER = viaduct({ name: 'Wiesener Viadukt', rail: railWay, path: pathWay, WIDTH, DECK, RAILING, BATTER, ARCHES, ABUTMENTS });
/** (LINE: null when the map has no such way) */
export const { LINE, PIERS, frameAt, place, deckAt, walkwayAt, springOf, intrados, pierTop, bottomSamples, footprintRing } = WIESENER;
