// tools/tlm-road-widths.mjs — how wide the minor roads and streets are, from swissTLM3D (tools/fetch-tlm-roads.mjs).
//
// OpenStreetMap seldom has a width out there: a track got its tracktype's guess (2.2 to 3 m), an `unclassified` alp road
// the 6 m of a street in town. swissTLM3D has every road's width as a class, its `objektart` (Objektkatalog swissTLM3D 2.4,
// TLM_STRASSE): a range in metres, not a measurement. So a width that lies in its class stays, and one that does not
// becomes the class's usual width here, checked on the aerial image: a "3m Strasse" is 3.5 m of gravel (a track's
// guessed 3 m too), a street of the "2m Weg" class lies at the class's upper end.
// In a settlement a "3m Strasse" has the width its paving measures on the orthophoto (tools/measure-street-widths.mjs),
// within its class.
//
// Ways are matched along their whole length: every STEP m the nearest TLM line within REACH m that runs the same way,
// and only where no other way of OpenStreetMap lies nearer that line (a path beside a road is not the road).
import { lv95ToWorld } from '../js/davos-frame.js';

const M3 = 11, M2 = 15, M1 = 16;
/** objektart -> [the narrowest, the widest] (m) */
export const TLM_CLASS = { 8: [10.21, 14], 20: [8.21, 10.2], 9: [6.21, 8.2], 10: [4.21, 6.2], [M3]: [2.81, 4.2], [M2]: [1.81, 2.8], [M1]: [0, 1.8] };
export const TLM_CLASS_NAME = { 8: '10m Strasse', 20: '8m Strasse', 9: '6m Strasse', 10: '4m Strasse', [M3]: '3m Strasse', [M2]: '2m Weg', [M1]: '1m Weg' };
const FRAGMENT = { 17: M1, 18: M2 }; // (1m / 2m Wegfragment: the same widths, cut off from the network)

const STEP = 4, REACH = 8, CELL = 24;
const TURN = 0.45; // the sine of the angle two lines may differ by
const CONTESTED = 0.7; // m by which another way must lie nearer to the TLM line to have it
const COVERED = 0.6; // of a way's length with a TLM line, and of that length in one class
const STREET = /^(residential|unclassified|living_street|service)$/;
const SETTLED = 60, SETTLED_HOUSES = 2; // more houses than this within 60 m, on average along a street: it runs in a settlement
const NEAR = 0.25; // m over its class at which a width is left as it is (nobody sees it, and the class is no measurement)
// Where the class is wrong on the aerial image: the Dammweg, "1m Weg", is 3 m of asphalt along the
// river; the Hertistrasse and the Horlaubenstrasse, "4m Strasse", measure 6.2 to 6.6 m, as their width=6.5 has it
const NOT_AS_SURVEYED = new Set([434716771, 26149612, 219004064]);

function segmentIndex(margin) {
  const cells = new Map();
  return {
    add(a, b, of) {
      const s = { ax: a[0], az: a[1], dx: b[0] - a[0], dz: b[1] - a[1], of };
      s.len = Math.hypot(s.dx, s.dz);
      if (s.len < 0.01) return;
      for (let x = Math.floor((Math.min(a[0], b[0]) - margin) / CELL); x <= Math.floor((Math.max(a[0], b[0]) + margin) / CELL); x++) {
        for (let z = Math.floor((Math.min(a[1], b[1]) - margin) / CELL); z <= Math.floor((Math.max(a[1], b[1]) + margin) / CELL); z++) {
          const k = `${x},${z}`;
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k).push(s);
        }
      }
    },
    // The nearest line to (x, z) that runs along (ux, uz): { d, x, z (its nearest point), of }, or null
    nearest(x, z, ux, uz) {
      let best = null, cost = Infinity;
      for (const s of cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) || []) {
        const sin = Math.abs(ux * s.dz - uz * s.dx) / s.len;
        if (sin > TURN) continue;
        const t = Math.max(0, Math.min(1, ((x - s.ax) * s.dx + (z - s.az) * s.dz) / (s.len * s.len)));
        const qx = s.ax + t * s.dx, qz = s.az + t * s.dz, d = Math.hypot(qx - x, qz - z);
        if (d <= margin && d + 6 * sin < cost) { cost = d + 6 * sin; best = { d, x: qx, z: qz, of: s.of }; }
      }
      return best;
    }
  };
}

/**
 * features: swissTLM3D's roads (GeoJSON, LV95); ways: [{ id, name, nodes, pts: [[x, z], …] }] every way of OpenStreetMap with a highway;
 * houses: [[x, z], …]; measured: { id: metres } the settlements' streets on the orthophoto. Returns match(id): { cls (the class along most of the way, or 0), share (of its length), d (mean
 * distance, m), settled } and widthOf(id, kind, width, tagged): the way's width, or null where it keeps `width`, the
 * one it has (`tagged`: from a width=*).
 */
export function tlmRoadWidths(features, ways, houses, measured = {}) {
  const tlm = segmentIndex(REACH), osm = segmentIndex(REACH), byId = new Map();
  for (const f of features) {
    const art = f.properties.objektart, cls = FRAGMENT[art] ?? art;
    if (!TLM_CLASS[cls]) continue;
    for (const line of f.geometry?.coordinates || []) {
      const pts = line.map(([e, n]) => { const w = lv95ToWorld(e, n); return [w.x, w.z]; });
      for (let i = 1; i < pts.length; i++) tlm.add(pts[i - 1], pts[i], cls);
    }
  }
  for (const w of ways) {
    byId.set(w.id, w);
    for (let i = 1; i < w.pts.length; i++) osm.add(w.pts[i - 1], w.pts[i], w.id);
  }
  const houseCells = new Map();
  for (const h of houses) {
    const k = `${Math.floor(h[0] / SETTLED)},${Math.floor(h[1] / SETTLED)}`;
    if (!houseCells.has(k)) houseCells.set(k, []);
    houseCells.get(k).push(h);
  }
  const housesBy = (x, z) => {
    const cx = Math.floor(x / SETTLED), cz = Math.floor(z / SETTLED);
    let n = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const h of houseCells.get(`${cx + i},${cz + j}`) || []) if (Math.hypot(h[0] - x, h[1] - z) < SETTLED) n++;
    return n;
  };

  // A street mapped in pieces is in the settlement or out of it as a whole (its ways of one name that meet), so that it
  // does not change its width from piece to piece
  const streetOf = new Map(), find = (id) => { while (streetOf.get(id) !== id) id = streetOf.get(id); return id; };
  const ends = new Map(), crowds = new Map();
  for (const w of ways) {
    streetOf.set(w.id, w.id);
    if (w.name) for (const n of w.nodes || []) {
      const k = `${n} ${w.name}`;
      if (ends.has(k)) streetOf.set(find(w.id), find(ends.get(k))); else ends.set(k, w.id);
    }
  }
  const pieces = new Map();
  for (const w of ways) { const s = find(w.id); if (!pieces.has(s)) pieces.set(s, []); pieces.get(s).push(w); }
  const settledAt = (id) => {
    const s = find(id);
    if (!crowds.has(s)) {
      let length = 0, near = 0;
      for (const { pts } of pieces.get(s)) for (let i = 1; i < pts.length; i++) {
        const len = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]), n = Math.max(1, Math.round(len / 10));
        for (let k = 0; k < n; k++) near += (housesBy(pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * (k + 0.5)) / n, pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * (k + 0.5)) / n) * len) / n;
        length += len;
      }
      crowds.set(s, length > 0 && near / length > SETTLED_HOUSES);
    }
    return crowds.get(s);
  };

  const matches = new Map();
  const match = (id) => {
    if (matches.has(id)) return matches.get(id);
    const pts = byId.get(id)?.pts || [], along = {};
    let length = 0, found = 0, off = 0;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i][0] - pts[i - 1][0], dz = pts[i][1] - pts[i - 1][1], len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const n = Math.max(1, Math.round(len / STEP)), ux = dx / len, uz = dz / len;
      for (let k = 0; k < n; k++) {
        const x = pts[i - 1][0] + (dx * (k + 0.5)) / n, z = pts[i - 1][1] + (dz * (k + 0.5)) / n, piece = len / n;
        length += piece;
        const hit = tlm.nearest(x, z, ux, uz);
        if (!hit) continue;
        const rival = osm.nearest(hit.x, hit.z, ux, uz);
        if (rival && rival.of !== id && rival.d < hit.d - CONTESTED) continue;
        along[hit.of] = (along[hit.of] || 0) + piece; found += piece; off += hit.d * piece;
      }
    }
    const [cls, most] = Object.entries(along).sort((a, b) => b[1] - a[1])[0] || [0, 0];
    const sure = length > 0 && found >= COVERED * length && most >= COVERED * found;
    const out = { cls: sure ? Number(cls) : 0, share: length ? most / length : 0, d: found ? off / found : NaN, length, along, settled: byId.has(id) && settledAt(id), street: byId.has(id) ? find(id) : id };
    matches.set(id, out);
    return out;
  };

  const widthOf = (id, kind, width, tagged) => {
    const track = kind === 'track', street = STREET.test(kind);
    if ((!track && !street && kind !== 'path') || NOT_AS_SURVEYED.has(id)) return null;
    const { cls, settled } = match(id);
    // (a settlement's paths keep theirs, and its few drives of the "1m Weg" class: a car drives there)
    if (!cls || (settled && !track && (!street || cls === M1))) return null;
    const [from, to] = TLM_CLASS[cls];
    if (settled && street && cls === M3 && measured[id]) return Math.min(4.2, Math.max(3, measured[id]));
    // A path a car can drive on is a road in the forest; the others keep the width they are trodden
    if (kind === 'path' && cls !== M2 && cls !== M3) return null;
    if (cls === M3 && !tagged && track) return 3.5; // (a tracktype's guess, 3 m at most)
    if (width >= from && width <= to + NEAR) return null;
    if (cls === M3) return 3.5;
    if (cls === M2) return street ? 2.8 : width > to ? 2.8 : 2.2;
    if (cls === M1) return 1.7;
    return cls === 10 ? 5 : null; // (wider than 6.2 m: a main road beside it, not a forest road)
  };
  return { match, widthOf };
}
