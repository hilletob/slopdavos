import { DAVOS_DATA } from './davos-geodata.js';
import { viaduct } from './viaduct-kit.js';

// js/landwasser-viadukt-data.js
// Two viaducts of the Albula line (Thusis – Filisur, 1902–03), on the lines and decks of swisstopo and OpenStreetMap:
//  - the Landwasserviadukt: 65 m over the Landwasser, on a curve of 100 m radius, 20 per mille steep, six arches on slender,
//    battered piers of dark limestone; its last arch springs straight off the cliff in which the tunnel to Filisur begins.
//    From the cliff to the ground at the other end there is room for 117 m, so the six spans, 20 m in the books, are 17 m clear here.
//  - the Schmittentobelviadukt, 300 m before it: seven arches of 15 m, 35 m high, 137 m long, on a curve the other way.
// The look after photographs on Wikimedia Commons; the piers' batter is estimated from them.

const way = (id) => (DAVOS_DATA.railways || []).find((r) => r.id === id && r.bridge) || null;
const row = (n, from, span, pier, more) => Array.from({ length: n }, (_, i) => ({ name: `A${i + 1}`, from: from + i * (span + pier), to: from + i * (span + pier) + span, rise: span / 2, ...more }));
const NARROW = {
  WIDTH: 4.2, DECK: { north: -2.45, slab: 0.6, curb: 0.25 }, RAILING: { north: -2.3, height: 1.0, post: 2.0 }
};

// s from the tunnel's mouth in the cliff to the west
export const LANDWASSER = viaduct({
  name: 'Landwasserviadukt', rail: way('w22986000'), past: [[-11406.5, 13087.9, 0.15]], ...NARROW,
  BATTER: { along: 1 / 42, across: 1 / 30 }, ARCHES: row(6, 0.6, 17, 2.8, { crown: 1.6, ring: 0.8 }), ABUTMENTS: [{ from: -1, to: 0.6 }, { from: 116.6, to: 123 }]
});
// s from the halt Landwasserviadukt to the west
export const SCHMITTENTOBEL = viaduct({
  name: 'Schmittentobelviadukt', rail: way('w33236805'), ...NARROW,
  BATTER: { along: 1 / 40, across: 1 / 28 }, ARCHES: row(7, 9.3, 15, 2.4, { crown: 1.5, ring: 0.75 }), ABUTMENTS: [{ from: 0, to: 9.3 }, { from: 128.7, to: 137 }]
});
/** The ways they carry (js/city-grid.js leaves their generic slabs, parapets and piers out) */
export const ALBULA_VIADUCTS = new Set(['w22986000', 'w33236805']);
