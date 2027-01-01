import { HOUSE_HEIGHTS } from './house-heights-data.js';
import { closeGaps } from './house-gaps.js';

// The hand-built houses' heights put right. Their volumes were read from swissBUILDINGS3D with each building's floor set on
// the lowest ground under it; the survey's bodies reach some three metres under the ground, so nearly every roof stood a
// storey too high. The floors' grid, the doors and the shops hang on the ground and are right: what is wrong is the roofs
// and what hangs by them. `lowerHouses` takes a quarter's houses down to the roof heights measured in the surface model
// (js/house-heights-data.js, written by tools/build-house-heights.mjs), once, as its data module is read: so the browser,
// the tests and the tools all see the same houses. A house's top row of windows goes with its top storey, a balcony above
// the new roof goes or comes down, a timber storey or a name under the eaves comes down by whole storeys.

/** The key of a house in the table: its OpenStreetMap id without its letter (this table builds no house: who looks for the
 * module that does finds the quarter's) or its name, numbered where a quarter has it twice */
export function houseKeys(houses) {
  const seen = new Map();
  return houses.map((h) => {
    const k = (h.id || h.osm || h.name || 'house').replace(/^[wr](?=\d+$)/, ''), n = seen.get(k) || 0;
    seen.set(k, n + 1);
    return n ? `${k}#${n}` : k;
  });
}

const r2 = (v) => Math.round(v * 100) / 100;

/** The highest of a pitched roof's triangles over a point (`slack` past their edges), or null */
function trisAt(tris, x, z, slack = 0.002) {
  let y = null;
  for (let i = 0; i < tris.length; i++) {
    const t = tris[i], ax = t[0], ay = t[1], az = t[2], bx = t[3], by = t[4], bz = t[5], cx = t[6], cy = t[7], cz = t[8];
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(d) < 1e-9) continue;
    const p = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, q = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, r = 1 - p - q;
    if (Math.min(p, q, r) < -slack) continue;
    const v = p * ay + q * by + r * cy;
    if (y === null || v > y) y = v;
  }
  return y ?? (slack < 0.05 ? trisAt(tris, x, z, 0.05) : null);
}
const roofOf = (h, p) => (h.roofs || [])[p.roof ?? p.roofs?.[0]];
/** How high a part's walls stand at a point */
function topAt(h, p, x, z) {
  if (typeof p.top === 'number') return p.top;
  const R = roofOf(h, p);
  if (!R) return Infinity;
  if (R.tris) return trisAt(R.tris, x, z) ?? Math.min(...R.tris.map((t) => Math.min(t[1], t[4], t[7])));
  return R.eaves ?? R.y ?? Infinity;
}
const inRing = (r, x, z) => {
  let on = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) on = !on;
  return on;
};
/** The top of the wall behind a balcony, at the lowest of its two ends and its middle; `under`: the roof it stands over, if any */
function wallTop(h, b, under = false) {
  const [p, q] = b.on, len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
  const solid = h.parts.filter((o) => !o.deck && !o.stack && Array.isArray(o.ring?.[0]));
  // (`s0` and `s1` count along the wall with the house behind it)
  const at = (s, o) => [p[0] + u[0] * s - u[1] * o, p[1] + u[1] * s + u[0] * o];
  // (over an annexe's roof there is a part on both sides: the higher wall is the balcony's)
  const over = (s, side) => Math.max(...solid.filter((o) => inRing(o.ring, ...at(s, 0.2 * side))).map((o) => topAt(h, o, ...at(s, 0.05 * side))));
  const top = (s) => Math.max(over(s, 1), over(s, -1));
  if (under) return Math.max(...[0.3, 0.5, 0.7].map((f) => Math.min(over(len * f, 1), over(len * f, -1))));
  const s0 = b.s0 ?? 0, s1 = b.s1 ?? len, ends = [s0, (s0 + s1) / 2, s1];
  const all = [...ends, ...ends.map((s) => len - s)].map((s) => top(Math.min(len - 0.02, Math.max(0.02, s)))).filter(Number.isFinite);
  return all.length ? Math.min(...all) : Math.max(...solid.map((o) => topAt(h, o, ...at(len / 2, 0))));
}

/**
 * Takes one house down (or up: a negative `drop`) in place. `drop` metres for its roofs; `parts` { index: metres } where a
 * part's own roof was measured otherwise; `storey` the height of its storeys; `fit` { s: their height under the new roof,
 * f: how far their grid is shifted, g: { index of a balcony: the highest ground under it } where one would come to lie in it }.
 */
export function lowerHouse(h, drop, parts, storey, fit = {}) {
  // The storeys that are left fill the walls: where a roof came down by a little more than its storeys, the last row would go
  // too and leave a blank wall, so the house's storeys are some centimetres lower (or higher), and what hangs on them. First, for all below counts by them
  if (fit.s || fit.f) {
    const st = fit.s || storey, up = fit.f || 0, floor = h.floor;
    if (fit.s) h.storey = st;
    h.floor = floor + up;
    if (typeof h.base === 'number') h.base = Math.min(h.base, r2(h.floor - 0.3));
    const on = (y) => floor + up + ((y - floor) * st) / storey;
    for (const o of [h, ...h.parts]) {
      if (o.timber && typeof o.timber.from === 'number') o.timber.from = on(o.timber.from);
      if (Array.isArray(o.bands)) o.bands = o.bands.map(([y, ...c]) => [on(y), ...c]);
    }
    if (typeof h.winUpTo === 'number') h.winUpTo = on(h.winUpTo);
    for (const p of h.parts) if (typeof p.timberFrom === 'number') p.timberFrom = on(p.timberFrom);
    for (const b of [...(h.balconies || []).filter((o) => Array.isArray(o.on)), ...(h.bows || [])]) if (Array.isArray(b.floors)) b.floors = b.floors.map(on);
    for (const o of [...(h.shops || []), ...(h.canopies || []), ...(h.awnings || [])]) for (const key of ['top', 'y']) if (typeof o[key] === 'number') o[key] = on(o[key]);
    // (what hangs on a wall keeps its place in its storey)
    for (const key of ['letters', 'signs', 'decals', 'glazing', 'claddings', 'gableWindows', 'oriels']) for (const s of h[key] || []) {
      if (typeof s.y0 !== 'number' || typeof s.y1 !== 'number' || s.y0 - floor < 0.6 * storey) continue;
      const foot = floor + Math.floor((s.y0 - floor) / storey + 0.02) * storey, by = on(foot) - foot;
      s.y0 = r2(s.y0 + by); s.y1 = r2(s.y1 + by);
    }
    for (const p of h.parts) if (p.socket && typeof p.top === 'number') p.top = on(p.top);
    storey = st;
  }
  const partDrop = (p, i) => parts?.[i] ?? drop;
  // The walls between two roofs (`steps`, triangles; `cliffs`, a line with its heights): each corner goes with the roof it touched, a foot on neither with its
  // house (looked up before the roofs themselves come down)
  if ((h.steps || h.cliffs) && (drop || parts)) {
    const solid = h.parts.map((p, i) => [p, i]).filter(([p]) => !p.deck && !p.stack && Array.isArray(p.ring?.[0]));
    const near = (x, y, z) => {
      let best = 0.45, d = null;
      for (const [p, i] of solid) for (const [dx, dz] of [[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]]) {
        const t = typeof p.top === 'number' ? (inRing(p.ring, x + dx, z + dz) ? p.top : null) : roofOf(h, p)?.tris ? trisAt(roofOf(h, p).tris, x + dx, z + dz) : null;
        if (t !== null && Math.abs(t - y) < best) { best = Math.abs(t - y); d = partDrop(p, i); }
      }
      return d;
    };
    if (h.steps) h.steps = h.steps.map((t) => {
      const ds = [0, 3, 6].map((k) => near(t[k], t[k + 1], t[k + 2])), any = ds.find((d) => d !== null) ?? drop;
      return t.map((v, k) => (k % 3 === 1 ? r2(v - (ds[(k - 1) / 3] ?? any)) : v));
    });
    // (a cliff: [ax, az, bx, bz, the upper edge at a and b, the lower roof there])
    if (h.cliffs) h.cliffs = h.cliffs.map(([ax, az, bx, bz, ta, tb, ba, bb]) => {
      const up = near(ax, ta, az) ?? near(bx, tb, bz) ?? drop, low = near(ax, ba, az) ?? near(bx, bb, bz) ?? drop;
      return [ax, az, bx, bz, r2(ta - up), r2(tb - up), r2(ba - low), r2(bb - low)];
    });
  }
  const roofDrop = new Map();
  h.parts.forEach((p, i) => {
    const d = partDrop(p, i);
    if (typeof p.top === 'number' && d) p.top = r2(p.top - d);
    for (const k of p.roof !== undefined ? [p.roof] : p.roofs || []) if (!roofDrop.has(k)) roofDrop.set(k, d);
  });
  (h.roofs || []).forEach((R, i) => {
    const d = roofDrop.get(i) ?? drop;
    if (R.tris) R.tris = R.tris.map((t) => t.map((v, k) => (k % 3 === 1 ? r2(v - d) : v)));
    for (const k of ['y', 'eaves', 'eavesR', 'eL', 'eR']) if (typeof R[k] === 'number') R[k] = r2(R[k] - d);
    for (const k of ['left', 'right']) if (typeof R[k]?.[2] === 'number') R[k] = [R[k][0], R[k][1], r2(R[k][2] - d)];
  });
  // (roofs of other kinds: single planes, a tower's cone, a dormer's front, panels on the roof, a chapel's cross)
  for (const o of [...(h.planes || []), ...(h.cones || []), ...(h.dormers || []), ...[h.solar, h.flat].filter(Boolean)]) for (const k of ['y', 'y0', 'y1', 'yF', 'yI']) if (typeof o[k] === 'number') o[k] = r2(o[k] - drop);
  if (typeof h.cross?.[2] === 'number') h.cross = [h.cross[0], h.cross[1], r2(h.cross[2] - drop)];
  if (typeof h.canopy?.y === 'number' && h.parts.some((p) => typeof p.top === 'number' && Math.abs(p.top + drop - h.canopy.y) < 0.6)) h.canopy.y = r2(h.canopy.y - drop);
  h.chimneys = h.chimneys?.map(([x, z, y, ...rest]) => (typeof y === 'number' ? [x, z, r2(y - drop), ...rest] : [x, z, ...(y === undefined ? [] : [y]), ...rest]));
  if (!h.chimneys) delete h.chimneys;

  // What hangs on the storeys' grid moves by whole storeys, but not under the first floor
  const by = Math.round(drop / storey) * storey, floor = h.floor;
  const onGrid = (y) => {
    if (by <= 0 || y - floor <= 1.35 * storey) return y;
    return Math.max(y - by, y - Math.floor((y - floor) / storey - 0.9) * storey, floor + storey);
  };
  const timber = (T) => { if (T && typeof T.from === 'number') T.from = onGrid(T.from); };
  timber(h.timber);
  for (const p of h.parts) timber(p.timber);
  for (const o of [h, ...h.parts]) if (Array.isArray(o.bands)) o.bands = o.bands.map(([y, ...c]) => [onGrid(y), ...c]);
  if (typeof h.winUpTo === 'number') h.winUpTo = onGrid(h.winUpTo);
  for (const p of h.parts) if (typeof p.timberFrom === 'number') p.timberFrom = onGrid(p.timberFrom);
  // (a bow front's top comes down with the roof, its floors that no longer have a storey's room go)
  for (const b of h.bows || []) if (typeof b.top === 'number') { b.top = r2(b.top - drop); b.floors = b.floors.filter((y) => y + 2.2 < b.top); }

  // A balcony's floors: those with a storey's room under the new roof stay; one that has none comes down to a free floor
  if (Array.isArray(h.balconies)) h.balconies = h.balconies.filter((b, i) => {
    if (!Array.isArray(b.floors) || !Array.isArray(b.on)) return true;
    const roof = wallTop(h, b, true), dry = (y) => y >= (fit.g?.[i] ?? -Infinity) + 0.6 && y > roof - 0.25;
    const top = wallTop(h, b), fits = (y) => y + 2.05 <= top, keep = b.floors.filter((y) => fits(y) && dry(y));
    for (const y of b.floors) if (!fits(y)) {
      const d = y - by;
      if (by > 0 && d - floor >= 0.6 * storey && dry(d) && fits(d) && !keep.some((k) => Math.abs(k - d) < 0.6 * storey)) keep.push(d);
    }
    b.floors = keep.sort((p, q) => p - q);
    return keep.length > 0;
  });
  // (two on one wall that came down to the same floor: the longer one stays)
  if (Array.isArray(h.balconies)) for (const b of h.balconies) for (const c of h.balconies) {
    if (b === c || !Array.isArray(b.on) || !Array.isArray(c.on) || String(b.on) !== String(c.on) || c.s0 < b.s0 - 0.01 || c.s1 > b.s1 + 0.01 || (c.s0 === b.s0 && c.s1 === b.s1 && h.balconies.indexOf(c) < h.balconies.indexOf(b))) continue;
    c.floors = c.floors.filter((y) => !b.floors.some((q) => Math.abs(q - y) < 0.05));
  }
  if (Array.isArray(h.balconies)) h.balconies = h.balconies.filter((b) => !Array.isArray(b.floors) || b.floors.length);
  // Names, signs, panes and boards: one that hangs by the roof comes down with it, any other stays by its storey, whole storeys
  // lower where it would stand over the new wall
  for (const key of ['letters', 'signs', 'decals', 'glazing', 'claddings', 'gableWindows', 'oriels']) for (const s of h[key] || []) {
    if (typeof s.y0 !== 'number' || typeof s.y1 !== 'number') continue;
    const top = Array.isArray(s.on) ? wallTop(h, { on: s.on, s0: s.s0 ?? (s.s === undefined ? undefined : s.s - (s.w || 1) / 2), s1: s.s1 ?? (s.s === undefined ? undefined : s.s + (s.w || 1) / 2) }) : Math.max(...h.parts.map((p) => p.top ?? -Infinity));
    const high = s.y1 - s.y0;
    if (drop > 0 && top + drop - s.y1 < 1.3 && s.y0 - h.floor > 1.35 * storey) { s.y0 = r2(s.y0 - drop); s.y1 = r2(s.y1 - drop); continue; }
    while (s.y1 + 0.15 > top && s.y0 - storey > h.floor + 0.4 * storey) { s.y0 = r2(s.y0 - storey); s.y1 = r2(s.y1 - storey); }
    if (s.y1 + 0.15 > top && high > 1.6) s.y1 = r2(Math.max(s.y0 + 0.8, top - 0.25));
  }
  // (a shop's fascia stays under its house's flat roof)
  if (!h.roofs?.length) for (const s of h.shops || []) if (typeof s.top === 'number') s.top = r2(Math.min(s.top, Math.max(...h.parts.map((p) => p.top ?? -Infinity)) - 0.1));
  for (const s of h.slabs || []) if (typeof s.y === 'number') s.y = r2(s.y - (parts?.[s.part] ?? drop));
  for (const s of [...(h.awnings || []), ...(h.canopies || [])]) if (typeof s.y === 'number') s.y = onGrid(s.y);
}

/** Takes the houses of the quarter `slug` to their measured heights, once (js/<slug>-data.js calls it after its HOUSES) */
export function lowerHouses(slug, houses, storey) {
  if (globalThis.HOUSES_AS_SURVEYED) return;
  const table = HOUSE_HEIGHTS[slug] || {};
  houseKeys(houses).forEach((k, i) => {
    const e = table[k];
    if (e === undefined) return;
    const [drop, parts, fit] = Array.isArray(e) ? e : [e];
    lowerHouse(houses[i], drop, parts || undefined, houses[i].storey || storey, fit);
  });
  closeGaps(slug, houses); // (the walls missing between their roofs)
}
