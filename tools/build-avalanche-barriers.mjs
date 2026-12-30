// tools/build-avalanche-barriers.mjs — writes js/avalanche-barriers-data.js: the avalanche barriers of the cadastral survey (npm run
// data:av, art «Lawinenverbauung») as lines along the uphill foot of the grate, from the west end or the east end so that downhill lies to
// their left (js/avalanche-barriers.js sets the works on them), each with its kind read from the aerial photo (SWISSIMAGE, 0.25 m):
//   0 steel snow bridges, rusty brown, in unbroken rows      1 grey works (timber, galvanised steel), field by field with gaps
//   2 the short trestles against gliding snow                (walls: the surveyed areas, as rings)
// Under trees and in the shade the photo tells nothing: such a line takes the kind of the nearest one that could be read.
// Left out: what stands on a carriageway, a way, a groomed run or a track (the survey is older than some of them).
// © Kanton Graubünden, amtliche Vermessung (geodienste.ch); kinds from swisstopo SWISSIMAGE.
// usage: node tools/build-avalanche-barriers.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { FRAME } from '../js/davos-frame.js';
import { groundHeight } from '../js/terrain.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { TOUR_ROUTES } from '../js/tour-routes-data.js';
import { SKI_PISTES } from '../js/ski-pistes-data.js';

const DIR = path.dirname(fileURLToPath(import.meta.url)), PHOTOS = path.join(DIR, 'data', 'cache', 'av-photos');
const read = (layer) => JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'cache', `av_${layer}.json`), 'utf8')).filter((f) => f.art === 'Lawinenverbauung');
const log = (...a) => console.log('[barriers]', ...a);
const r1 = (v) => Math.round(v * 10) / 10;
const lengthOf = (q) => { let L = 0; for (let i = 2; i < q.length; i += 2) L += Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]); return L; };
/** Points every `step` along a flat line: { x, z, ux, uz } */
function* along(q, step) {
  for (let i = 2; i < q.length; i += 2) {
    const dx = q[i] - q[i - 2], dz = q[i + 1] - q[i - 1], L = Math.hypot(dx, dz);
    for (let s = step / 2; s < L; s += step) yield { x: q[i - 2] + dx / L * s, z: q[i - 1] + dz / L * s, ux: dx / L, uz: dz / L };
  }
}

// --- Downhill to the left of the line ((uz, −ux) seen from above with z south) ---------------------------------------------------------
const lines = read('soli').map((f) => {
  let fall = 0;
  for (const p of along(f.line, 2)) fall += groundHeight(p.x - p.uz * 3, p.z + p.ux * 3) - groundHeight(p.x + p.uz * 3, p.z - p.ux * 3);
  const q = fall >= 0 ? f.line : f.line.flatMap((_, i, a) => (i % 2 ? [] : [a[a.length - 2 - i], a[a.length - 1 - i]]));
  return { q, length: lengthOf(q) };
}).filter((l) => l.length > 0.8);

// --- Clear of the ways, the runs and the tracks --------------------------------------------------------------------------------------------
const near = new Map(), CELL = 40;
const put = (pts, half) => { for (let i = 2; i < pts.length; i += 2) {
  const s = [pts[i - 2], pts[i - 1], pts[i], pts[i + 1], half];
  for (let a = Math.floor((Math.min(s[0], s[2]) - 12) / CELL); a <= Math.floor((Math.max(s[0], s[2]) + 12) / CELL); a++) for (let b = Math.floor((Math.min(s[1], s[3]) - 12) / CELL); b <= Math.floor((Math.max(s[1], s[3]) + 12) / CELL); b++) {
    const k = `${a}/${b}`; if (!near.has(k)) near.set(k, []); near.get(k).push(s);
  }
} };
for (const r of DAVOS_DATA.roads) if (!r.tunnel) put(r.pts, (r.width || 2) / 2 + 0.4);
for (const r of DAVOS_DATA.railways) if (!r.tunnel) put(r.pts, 2.5);
for (const r of SKI_PISTES.runs) if (r.groomed) put(r.pts, r.w / 2);
for (const r of TOUR_ROUTES.hiking) put(r.pts, 1.2);
for (const r of TOUR_ROUTES.mobil) for (const l of r.lines) put(l, 1.2);
const blocked = (x, z) => (near.get(`${Math.floor(x / CELL)}/${Math.floor(z / CELL)}`) || []).some(([ax, az, bx, bz, half]) => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(ax + dx * t - x, az + dz * t - z) < half;
});
let cut = 0;
const clear = [];
for (const l of lines) {
  // (the grate's foot and the props' feet, 3 m downhill)
  let run = null;
  const q = l.q, close = () => { if (run && run.length >= 4 && lengthOf(run) > 0.8) clear.push({ q: run, length: lengthOf(run) }); run = null; };
  if (![...along(q, 1)].some((p) => blocked(p.x, p.z) || blocked(p.x + p.uz * 3, p.z - p.ux * 3))) { clear.push(l); continue; }
  for (const p of along(q, 1)) {
    if (blocked(p.x, p.z) || blocked(p.x + p.uz * 3, p.z - p.ux * 3)) { cut++; close(); } else (run ||= []).push(p.x, p.z);
  }
  close();
}

// --- The kind, from the photo's colour over the work (1–2.5 m downhill of its foot) against the ground beside it ----------------------------
const SIZE = 250, PX = 1000, photos = new Map();
const keyOf = (x, z) => `${Math.floor((x + FRAME.E0) / SIZE)}_${Math.floor((FRAME.N0 - z) / SIZE)}`;
const wanted = new Set();
for (const l of clear) for (const p of along(l.q, 1)) { wanted.add(keyOf(p.x, p.z)); wanted.add(keyOf(p.x + p.uz * 8, p.z - p.ux * 8)); wanted.add(keyOf(p.x - p.uz * 5, p.z + p.ux * 5)); }
fs.mkdirSync(PHOTOS, { recursive: true });
const todo = [...wanted];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let k; (k = todo.pop());) {
    const file = path.join(PHOTOS, `${k}.jpg`), [e, n] = k.split('_').map((v) => v * SIZE);
    if (!fs.existsSync(file)) {
      const a = await fetch(`https://wms.geo.admin.ch/?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ch.swisstopo.swissimage&STYLES=&CRS=EPSG:2056&BBOX=${e},${n},${e + SIZE},${n + SIZE}&WIDTH=${PX}&HEIGHT=${PX}&FORMAT=image/jpeg`, { signal: AbortSignal.timeout(60000) });
      if (!a.ok) throw new Error(`SWISSIMAGE ${k}: HTTP ${a.status}`);
      fs.writeFileSync(file, Buffer.from(await a.arrayBuffer()));
    }
    photos.set(k, await sharp(file).removeAlpha().raw().toBuffer());
  }
}));
const colour = (x, z) => {
  const E = x + FRAME.E0, N = FRAME.N0 - z, d = photos.get(keyOf(x, z)); if (!d) return null;
  const i = Math.min(PX - 1, Math.floor((E / SIZE % 1) * PX)), j = Math.min(PX - 1, Math.floor((1 - (N / SIZE % 1)) * PX)), o = (j * PX + i) * 3;
  return [d[o], d[o + 1], d[o + 2]];
};
const tally = [0, 0, 0, 0];
for (const l of clear) {
  if (l.length < 3.2) { l.kind = 2; tally[2]++; continue; }
  let rust = 0, grey = 0, n = 0;
  for (const p of along(l.q, 0.5)) for (const d of [0.7, 1.2, 1.7, 2.2]) {
    const c = colour(p.x + p.uz * d, p.z - p.ux * d); if (!c) continue;
    const [r, g, b] = c, light = (r + g + b) / 3; n++;
    if (light < 38) continue;
    if (r - g > 0.075 * light && r - b > 0.1 * light) rust++; else if (Math.abs(r - g) < 0.06 * light && g - b < 0.13 * light && light > 70) grey++;
  }
  if (rust > n * 0.28 && rust > grey) l.kind = 0; else if (grey > n * 0.28) l.kind = 1; else { l.kind = -1; tally[3]++; }
}
// Trestles stand in groups; a short piece beside long works is one field of theirs
const mid = (l) => { const k = (l.q.length >> 2) * 2; return [l.q[k], l.q[k + 1]]; };
const known = clear.filter((l) => l.kind === 0 || l.kind === 1).map((l) => ({ l, m: mid(l) }));
for (const l of clear) {
  const m = mid(l);
  if (l.kind === 2) {
    const around = clear.filter((o) => { const q = mid(o); return Math.hypot(q[0] - m[0], q[1] - m[1]) < 25; });
    if (around.filter((o) => o.length < 3.2).length >= around.length * 0.6) continue;
    l.kind = -1;
  }
  if (l.kind !== -1) continue;
  let best = Infinity;
  for (const o of known) { const d = Math.hypot(o.m[0] - m[0], o.m[1] - m[1]); if (d < best) { best = d; l.kind = o.l.kind; } }
}
const count = [0, 1, 2].map((k) => { const s = clear.filter((l) => l.kind === k); return `${s.length} (${Math.round(s.reduce((a, l) => a + l.length, 0))} m)`; });
log(`${lines.length} lines, ${cut} m cut for ways and runs; steel ${count[0]}, grey ${count[1]}, trestles ${count[2]}; ${tally[3]} not to be read from the photo`);

const walls = read('sosf').map((f) => f.rings[0].map(r1)).filter((r) => { for (let i = 0; i < r.length; i += 2) if (blocked(r[i], r[i + 1])) return false; return true; });
log(`${walls.length} walls`);
const row = (l) => `[${[l.kind, ...l.q.map(r1)].join(',')}]`;
fs.writeFileSync(path.join(DIR, '..', 'js', 'avalanche-barriers-data.js'), `// js/avalanche-barriers-data.js — GENERATED by tools/build-avalanche-barriers.mjs, do not edit by hand.
// The avalanche barriers round Davos, world frame of js/davos-frame.js. © Kanton Graubünden, amtliche Vermessung (geodienste.ch).
// LINES: [kind, x, z, x, z, …] along the uphill foot, downhill to the left; kind 0 steel snow bridge, 1 grey work, 2 trestle. WALLS: rings [x, z, …].
export const BARRIER_LINES = [
${clear.map(row).join(',\n')}
];
export const BARRIER_WALLS = [
${walls.map((r) => `[${r.join(',')}]`).join(',\n')}
];
`);
