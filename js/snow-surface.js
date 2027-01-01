// js/snow-surface.js
// How high the winter's prepared snow lies over the terrain, as it is drawn: what skis, boards and sledges stand on. The runs and the
// mapped areas (practice slopes, runouts) are ribbons 0.22 m over it (js/ski-pistes.js), the Loipen 0.16 m (js/loipen.js), the
// cleared streets and their sidewalks have heights of their own (js/drawn-ground.js); anywhere else the terrain's own snow is what
// one sees. The ribbons end at their edge: so does the height, over a step's width, and not somewhere beside it, or the
// skis hang in the air there. No three.js in here.
import { SKI_PISTES } from './ski-pistes-data.js';
import { PARK_BANDS } from './snow-park-data.js';
import { LOIPEN } from './loipe-paths.js';
import { closedUp } from './loipe-narrows.js';
import { inFlatRing } from './ring.js';

export const PISTE_LIFT = 0.22, LOIPE_LIFT = 0.16;
const LOIPE_WIDTH = { classic: 3.4, skating: 4, 'classic+skating': 6.5 }; // (js/loipen.js LAYOUT)
const CELL = 40, EDGE = 0.5; // m; the ribbons fade out towards their edge over the last metres, the height over the last half
let grid = null;

function build() {
  grid = new Map();
  const put = (x0, z0, x1, z1, piece) => {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const k = i * 65536 + j, list = grid.get(k);
      if (list) list.push(piece); else grid.set(k, [piece]);
    }
  };
  const band = (pts, half, lift, run) => {
    for (let i = 2; i < pts.length; i += 2) {
      const ax = pts[i - 2], az = pts[i - 1], bx = pts[i], bz = pts[i + 1];
      put(Math.min(ax, bx) - half, Math.min(az, bz) - half, Math.max(ax, bx) + half, Math.max(az, bz) + half, { ax, az, dx: bx - ax, dz: bz - az, half, lift, run });
    }
  };
  for (const r of [...SKI_PISTES.runs.filter((q) => q.groomed), ...PARK_BANDS]) band(r.pts, r.w / 2, PISTE_LIFT, true);
  for (const r of LOIPEN) band(r.pts, (LOIPE_WIDTH[r.grooming] || LOIPE_WIDTH['classic+skating']) / 2, LOIPE_LIFT, false);
  for (const a of SKI_PISTES.areas.filter((q) => q.groomed)) {
    const xs = a.ring.filter((_, i) => !(i % 2)), zs = a.ring.filter((_, i) => i % 2);
    const x0 = Math.min(...xs), z0 = Math.min(...zs), x1 = Math.max(...xs), z1 = Math.max(...zs), rings = [a.ring, ...(a.holes || [])];
    const piece = { ring: a.ring, holes: a.holes || [], lift: PISTE_LIFT, run: true }, whole = { all: true, lift: PISTE_LIFT, run: true };
    // (a cell that no edge comes near lies in the area altogether or not at all: said once here, not at every corner that asks)
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const ax = i * CELL - 1, az = j * CELL - 1, bx = ax + CELL + 2, bz = az + CELL + 2;
      const edge = rings.some((r) => { for (let k = 0, l = r.length - 2; k < r.length; l = k, k += 2) if (Math.min(r[k], r[l]) <= bx && Math.max(r[k], r[l]) >= ax && Math.min(r[k + 1], r[l + 1]) <= bz && Math.max(r[k + 1], r[l + 1]) >= az) return true; return false; });
      const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL;
      if (edge) put(x, z, x, z, piece); else if (inFlatRing(a.ring, x, z) && !piece.holes.some((h) => inFlatRing(h, x, z))) put(x, z, x, z, whole);
    }
  }
}
const smooth = (t) => { const k = t < 0 ? 0 : t > 1 ? 1 : t; return k * k * (3 - 2 * k); };

/** m: the runs' snow over the terrain at (x, z) and the Loipen's over their trail (`out.run`, `out.loipe`), 0 beside them */
export function snowLifts(x, z, out = {}) {
  if (!grid) build();
  const list = grid.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL));
  let run = 0, loipe = 0; // (written out once: every number put in an object is one for the garbage, and three million corners ask)
  if (list) for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (p.lift <= (p.run ? run : loipe)) continue;
    if (p.all) { if (p.run) run = p.lift; else loipe = p.lift; continue; }
    if (p.ring) { if (inFlatRing(p.ring, x, z) && !p.holes.some((h) => inFlatRing(h, x, z))) { if (p.run) run = p.lift; else loipe = p.lift; } continue; }
    const px = x - p.ax, pz = z - p.az, L2 = p.dx * p.dx + p.dz * p.dz || 1, t = Math.max(0, Math.min(1, (px * p.dx + pz * p.dz) / L2));
    const ex = px - p.dx * t, ez = pz - p.dz * t;
    if (ex * ex + ez * ez > p.half * p.half + 0.01) continue; // (beside it)
    const half = p.run ? p.half : closedUp(p.half, p.half, p.ax + p.dx * t, p.az + p.dz * t);
    const lift = p.lift * smooth((half - Math.hypot(ex, ez)) / EDGE);
    if (p.run) run = Math.max(run, lift); else loipe = Math.max(loipe, lift);
  }
  out.run = run; out.loipe = loipe;
  return out;
}
const _l = {};
/** m: the prepared snow over the terrain at (x, z), the higher of the two */
export const snowLift = (x, z) => { snowLifts(x, z, _l); return Math.max(_l.run, _l.loipe); };
/** Whether (x, z) lies in one of the groomed areas (practice slopes, runouts), which no run's line says */
export function inGroomedArea(x, z) {
  if (!grid) build();
  return !!grid.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL))?.some((p) => p.all || p.ring && inFlatRing(p.ring, x, z) && !p.holes.some((h) => inFlatRing(h, x, z)));
}

/**
 * How a ski (or a board) lies on the snow: its middle at (x, z), pointing along (sx, cx) = (sin, cos) of its heading, `half` m from the
 * middle to its ends. Raised until neither its ends nor its middle are in the snow. Returns { y (of the middle), pitch (rise per metre ahead) }
 */
export function layOnSnow(height, x, z, sx, cx, half, out = {}) {
  const f = height(x + sx * half, z + cx * half), b = height(x - sx * half, z - cx * half), m = height(x, z);
  out.pitch = (f - b) / (2 * half);
  // (stiff: over a hump it rests on its middle, over a dip on its ends; it gives a little)
  const chord = (f + b) / 2;
  out.y = m >= chord ? m : m + (chord - m) * 0.7;
  return out;
}
