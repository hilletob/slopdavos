// tools/survey-grounds.mjs — the last step over the traced ground (data/ground-markings/<cell>.json, tools/markings-clean.mjs): its yards set
// right by the land cover of the cadastral survey (npm run data:av), the surveyed pavements and traffic islands added.
//   Asphalt: a yard ends where the survey has a garden, a lawn, a wood or water (the tracer took the shade of the houses on their lawns and
//   building sites for asphalt; KEEP: paved since). Added: the surveyed street beside a carriageway of the game (its mouths, squares and
//   lay-bys: the game's street is a strip of one width), and the whole of a paved plot of which the tracer saw a third or more.
//   Pavements, islands: the survey's outlines as they are (js/vector-ground.js: pavements over the yards and under the streets and the raised
//   sidewalks, islands on the street).
// Run again it changes nothing more. usage: node tools/survey-grounds.mjs   (after npm run data:av and tools/trace-ground.mjs --layer markings)
// © Kanton Graubünden, amtliche Vermessung (geodienste.ch).
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { GROUND_MARKINGS } from '../js/ground-markings-data.js';
import { GROUND_SPORTS } from '../js/ground-sports-data.js';
import { decodeMarkingsCell } from '../js/ground-markings-area.js';
import { isCarriageway } from '../js/street-corners.js';
import { RES, grown, raster, shrunk } from './markings-yards.mjs';
import { componentPolygon, components } from './sports-fit.mjs';

const SELF = fileURLToPath(import.meta.url), ROOT = path.join(path.dirname(SELF), '..'), DATA = path.join(ROOT, 'data', 'ground-markings');
const PARTS = 4, SIZE = 120, MARGIN = 60, SEAM = 0.8, Q = 0.02; // (MARGIN: px round a cell)
const BESIDE = 9, THIN = 1.1, SLIVER = 0.35, SHARE = 0.33, LEAST = 5; // m, m, m, share, m²
const KEEP = [[-295, 299, 45], [-597, 84, 16], [-721, -85, 20]]; // [x, z, radius]: paved since the survey (the aerial photo of 2025)
const SOFT = /^(Gartenanlage|Acker_Wiese_Weide|uebrige_humusierte|geschlossener_Wald|uebrige_bestockte|Gewaesser_fliessendes|Gewaesser_stehendes|Wasserbecken|Hoch_Flachmoor)$/;

const boxOf = (q) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < q.length; i += 2) { a = Math.min(a, q[i]); c = Math.max(c, q[i]); b = Math.min(b, q[i + 1]); d = Math.max(d, q[i + 1]); } return [a, b, c, d]; };
const meets = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
/** A ring cut to a box (edges along the box where it leaves it) */
function clipped(ring, box) {
  let pts = []; for (let i = 0; i < ring.length; i += 2) pts.push([ring[i], ring[i + 1]]);
  for (const [k, at, sign] of [[0, box[0], 1], [0, box[2], -1], [1, box[1], 1], [1, box[3], -1]]) {
    const out = [], inside = (p) => (p[k] - at) * sign >= 0;
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length], t = (at - p[k]) / (q[k] - p[k]);
      if (inside(p)) out.push(p);
      if (inside(p) !== inside(q)) out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    });
    pts = out;
  }
  return pts.flat();
}
/** A ring without the corners less than `eps` off the line of their neighbours */
function plain(ring, eps = 0.03) {
  let pts = []; for (let i = 0; i < ring.length; i += 2) { const p = [ring[i], ring[i + 1]], l = pts.at(-1); if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.05) pts.push(p); }
  for (let go = true; go && pts.length > 3;) {
    go = false;
    for (let i = 0; i < pts.length && pts.length > 3; i++) {
      const a = pts[(i + pts.length - 1) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (L > 1e-6 && L < 30 && Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / L < eps) { pts.splice(i, 1); go = true; }
    }
  }
  return pts.flat();
}
const areaOf = (r) => { let s = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) s += r[j] * r[i + 1] - r[i] * r[j + 1]; return Math.abs(s) / 2; };

const cells = GROUND_MARKINGS.cells, files = new Map();
for (const c of cells) if (!c.empty) { const file = JSON.parse(fs.readFileSync(path.join(DATA, `${c.id}.json`), 'utf8')); files.set(c.id, { file, surfaces: decodeMarkingsCell(c.id, file).surfaces.map((s) => ({ ...s, box: boxOf(s.ring) })) }); }

if (process.argv[2] !== '--part') {
  const done = await Promise.all(Array.from({ length: PARTS }, (_, k) => new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [SELF, '--part', String(k)], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = ''; p.stdout.on('data', (d) => { out += d; }); p.on('close', (code) => (code ? reject(new Error(`part ${k}: ${code}`)) : resolve(JSON.parse(out))));
  })));
  // (written only once every cell is reckoned: each reads its neighbours' yards)
  const sum = {};
  for (const { out, stats } of done) { for (const [id, text] of Object.entries(out)) fs.writeFileSync(path.join(DATA, `${id}.json`), text); for (const [k, v] of Object.entries(stats)) sum[k] = Math.round((sum[k] || 0) + v); }
  console.log('[survey-grounds]', JSON.stringify(sum));
} else {
  const part = Number(process.argv[3]), LAND = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'cache', 'av_lcsf.json'), 'utf8')).map((f) => ({ ...f, box: boxOf(f.rings[0]) }));
  const yards = [...files.values()].flatMap((f) => f.surfaces.filter((s) => s.kind === 'yard')), yardAt = new Map();
  for (const y of yards) for (let a = Math.floor(y.box[0] / 40); a <= Math.floor(y.box[2] / 40); a++) for (let b = Math.floor(y.box[1] / 40); b <= Math.floor(y.box[3] / 40); b++) { const k = `${a},${b}`; if (!yardAt.has(k)) yardAt.set(k, []); yardAt.get(k).push(y); }
  const onYard = (x, z) => (yardAt.get(`${Math.floor(x / 40)},${Math.floor(z / 40)}`) || []).some((y) => inRing(y.ring, x, z) && !(y.holes || []).some((h) => inRing(h, x, z)));
  // How much of a paved plot the tracer saw as such (sampled by the metre and a half)
  const shareOf = (f) => {
    if (f.share !== undefined) return f.share;
    let n = 0, k = 0;
    for (let x = f.box[0] + 0.5; x < f.box[2]; x += 1.5) for (let z = f.box[1] + 0.5; z < f.box[3]; z += 1.5) if (inRing(f.rings[0], x, z) && !f.rings.slice(1).some((h) => inRing(h, x, z))) { n++; if (onYard(x, z)) k++; }
    return (f.share = n ? k / n : 0);
  };
  const roads = DAVOS_DATA.roads.filter((r) => !r.tunnel && isCarriageway(r)).map((r) => ({ pts: r.pts, half: r.width / 2, bridge: r.bridge, box: boxOf(r.pts) }));
  const sports = GROUND_SPORTS.sites.flatMap((s) => s.surfaces.map((f) => ({ ring: f.ring, box: boxOf(f.ring) })));
  const lots = cells.flatMap((c) => (c.lots || []).map((l) => ({ ring: l.ring, box: boxOf(l.ring) })));
  const houses = DAVOS_DATA.buildings.map((b) => ({ ring: b.ring, box: boxOf(b.ring) }));
  const out = {}, stats = { cells: 0, 'yards before m²': 0, 'after m²': 0, 'off gardens m²': 0, 'added m²': 0, corners: 0, pavements: 0, 'pavements m²': 0, islands: 0 };
  for (const [index, c] of cells.entries()) {
    if (index % PARTS !== part || c.empty) continue;
    const core = Math.round(SIZE / RES), n = core + 2 * MARGIN, x0 = c.box[0] - MARGIN * RES, z0 = c.box[1] - MARGIN * RES, N = n * n, wide = [x0, z0, x0 + n * RES, z0 + n * RES];
    const R = () => raster(x0, z0, n), yard = R(), soft = R(), street = R(), plot = R(), road = R(), near = R(), house = R(), off = R(), lot = R();
    for (const y of yards) if (meets(y.box, wide)) yard.fill([y.ring, ...(y.holes || [])]);
    for (const f of LAND) if (meets(f.box, wide)) {
      if (SOFT.test(f.art)) soft.fill(f.rings);
      else if (f.art === 'Strasse_Weg' || f.art === 'Trottoir' || f.art === 'Verkehrsinsel') street.fill(f.rings);
      else if (f.art === 'uebrige_befestigte' && shareOf(f) >= SHARE) plot.fill(f.rings);
    }
    for (const r of roads) if (meets(r.box, [wide[0] - 12, wide[1] - 12, wide[2] + 12, wide[3] + 12])) { road.stroke(r.pts, r.half); if (!r.bridge) near.stroke(r.pts, r.half + BESIDE); }
    for (const h of houses) if (meets(h.box, wide)) house.fill(h.ring);
    for (const s of sports) if (meets(s.box, wide)) off.fill(s.ring);
    for (const l of lots) if (meets(l.box, wide)) lot.fill(l.ring);
    for (const [x, z, r] of KEEP) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (Math.hypot(x0 + (i + 0.5) * RES - x, z0 + (j + 0.5) * RES - z) < r) soft.a[j * n + i] = 0;
    // the streets' surveyed ground beside the game's, without the narrow paths branching off
    const beside = new Uint8Array(N); for (let i = 0; i < N; i++) beside[i] = street.a[i] && near.a[i] ? 1 : 0;
    const broad = new Uint8Array(N); for (let i = 0; i < N; i++) broad[i] = beside[i] || road.a[i] || yard.a[i] || plot.a[i] ? 1 : 0;
    const open = grown(shrunk(broad, n, n, THIN), n, n, THIN + 0.1), byLot = grown(lot.a, n, n, 1), inRoad = shrunk(road.a, n, n, 0.5), inHouse = shrunk(house.a, n, n, 0.4);
    let u = new Uint8Array(N);
    for (let i = 0; i < N; i++) u[i] = ((yard.a[i] && (!soft.a[i] || byLot[i])) || (beside[i] && open[i]) || plot.a[i]) && !off.a[i] ? 1 : 0;
    // (what is left of a yard along a garden's edge: no slivers; the seam between a yard and the surveyed street closed)
    const all = new Uint8Array(N); for (let i = 0; i < N; i++) all[i] = u[i] || road.a[i] || house.a[i] ? 1 : 0;
    const closed = shrunk(grown(all, n, n, 0.4), n, n, 0.4), firm = grown(shrunk(closed, n, n, SLIVER), n, n, SLIVER + 0.05), final = new Uint8Array(N);
    const lo = MARGIN - Math.round(SEAM / RES), hi = MARGIN + core + Math.round(SEAM / RES), P = RES * RES;
    for (let y = lo; y < hi; y++) for (let x = lo; x < hi; x++) {
      const i = y * n + x, on = closed[i] && firm[i] && (u[i] || !soft.a[i]) && !off.a[i] && !inRoad[i] && !inHouse[i], own = !road.a[i] && !house.a[i];
      if (yard.a[i] && own) stats['yards before m²'] += P;
      if (!on) { if (yard.a[i] && own) stats['off gardens m²'] += P; continue; }
      final[i] = 1;
      if (own) { stats['after m²'] += P; if (!yard.a[i]) stats['added m²'] += P; }
    }
    const g = { w: n, h: n, a: final, cell: RES, x0, z0 }, cc = components(g), own = new Map();
    for (let i = 0; i < N; i++) if (cc.labels[i] && !road.a[i] && !house.a[i]) own.set(cc.labels[i], (own.get(cc.labels[i]) || 0) + P);
    const enc = (flat) => flat.map((v, i) => Math.round((v - (i % 2 ? c.box[1] : c.box[0])) / Q)), surfaces = [];
    for (const comp of cc.comps) {
      if ((own.get(comp.id) || 0) < LEAST) continue;
      const poly = componentPolygon(cc, g, comp, 0.2, 6), holes = poly.holes.map((h) => h.ring).filter((h) => h?.length >= 6);
      if (!(poly.ring?.length >= 6)) continue;
      stats.corners += poly.ring.length / 2 + holes.reduce((a, h) => a + h.length / 2, 0);
      surfaces.push({ kind: 'yard', ring: enc(poly.ring), ...(holes.length ? { holes: holes.map(enc) } : {}) });
    }
    // (out over the seam: the neighbour's yard reaches that far in here and may be drawn later)
    const seamed = [c.box[0] - SEAM - 0.3, c.box[1] - SEAM - 0.3, c.box[2] + SEAM + 0.3, c.box[3] + SEAM + 0.3];
    for (const f of LAND) if ((f.art === 'Trottoir' || f.art === 'Verkehrsinsel') && meets(f.box, seamed)) {
      const [ring, ...holes] = f.rings.map((r) => plain(clipped(r, seamed))), kind = f.art === 'Trottoir' ? 'pavement' : 'island';
      if (ring.length < 6 || areaOf(ring) < 0.5) continue;
      const inner = holes.filter((h) => h.length >= 6 && areaOf(h) > 0.3);
      surfaces.push({ kind, ring: enc(ring), ...(inner.length ? { holes: inner.map(enc) } : {}) });
      stats.corners += ring.length / 2;
      if (kind === 'island') stats.islands++; else { stats.pavements++; stats['pavements m²'] += areaOf(ring); }
    }
    stats.cells++;
    out[c.id] = JSON.stringify({ ...files.get(c.id).file, surfaces });
  }
  process.stdout.write(JSON.stringify({ out, stats }));
}
