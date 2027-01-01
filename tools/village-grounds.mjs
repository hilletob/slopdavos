// tools/village-grounds.mjs — the paved ground of the villages that came to the map with Filisur and Laret, where no road paint was traced from
// the photo (tools/trace-ground.mjs): forecourts, squares, drives and the streets' mouths after the land cover of the cadastral
// survey (npm run data:av), in the cells and the format of the traced ground (data/ground-markings/<cell>.json, js/vector-ground.js), listed
// in js/village-grounds-data.js. The cells hold yards, pavements and islands only; the game's own road paint stays there.
//   Yards: the survey's paved plots ("übrige befestigte") that the aerial picture shows grey or bare, not green, and its street
//   ground beside a carriageway of the game (a strip of one width), less the carriageways, the houses as they are built and what others lay.
// What a plot is paved with the survey does not say: asphalt for all of them.
// usage: node tools/village-grounds.mjs [--survey <directory with av_lcsf.json>]
// © Kanton Graubünden, amtliche Vermessung (geodienste.ch); aerial picture © swisstopo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { isCarriageway } from '../js/street-corners.js';
import { RES, grown, raster, shrunk } from './markings-yards.mjs';
import { componentPolygon, components } from './sports-fit.mjs';
import * as FILISUR from '../js/filisur-data.js';
import * as SCHMITTEN from '../js/schmitten-data.js';
import * as LARET from '../js/laret-data.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), DATA = path.join(ROOT, 'data', 'ground-markings'), OUT = path.join(ROOT, 'js', 'village-grounds-data.js');
const arg = process.argv.indexOf('--survey'), SURVEY = arg > 0 ? path.resolve(process.argv[arg + 1]) : path.join(ROOT, 'tools', 'data', 'cache');
const SIZE = 120, MARGIN = 20, SEAM = 0.8, Q = 0.02, BESIDE = 7, THIN = 1, SLIVER = 0.35, LEAST = 8, GREEN = 0.5; // (MARGIN: m round a cell)
const VILLAGES = { filisur: [-11520, 12960, -9840, 14400], schmitten: [-12000, 12120, -11040, 12840], laret: [2400, -6240, 3720, -4800] };
// Laid by others: the station squares of Filisur (js/filisur-station.js) and of Laret (being rebuilt) [x0, z0, x1, z1]
const OTHERS = [[2975, -6008, 3262, -5796]];

const boxOf = (q) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < q.length; i += 2) { b[0] = Math.min(b[0], q[i]); b[2] = Math.max(b[2], q[i]); b[1] = Math.min(b[1], q[i + 1]); b[3] = Math.max(b[3], q[i + 1]); } return b; };
const meets = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const areaOf = (r) => { let s = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) s += r[j] * r[i + 1] - r[i] * r[j + 1]; return Math.abs(s) / 2; };

// The aerial pictures, read where they are needed: is (x, z) green there?
const photos = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/swissimage/index.json'), 'utf8')).tiles, read = new Map();
async function photoOver(box) {
  for (const t of photos) if (!read.has(t.f) && meets([t.x0, t.z0, t.x1, t.z1], box)) { const { data, info } = await sharp(path.join(ROOT, 'data/swissimage', t.f)).raw().toBuffer({ resolveWithObject: true }); read.set(t.f, { ...t, data, w: info.width, h: info.height, c: info.channels }); }
}
function green(x, z) {
  for (const t of read.values()) if (x >= t.x0 && x < t.x1 && z >= t.z0 && z < t.z1) {
    const i = Math.floor(((x - t.x0) / (t.x1 - t.x0)) * t.w), j = Math.floor(((z - t.z0) / (t.z1 - t.z0)) * t.h), p = (j * t.w + i) * t.c, [r, g, b] = [t.data[p], t.data[p + 1], t.data[p + 2]];
    return g > r * 1.04 && g > b * 1.16;
  }
  return false;
}
function greenShare(f) {
  let n = 0, k = 0;
  for (let x = f.box[0] + 0.4; x < f.box[2]; x += 0.8) for (let z = f.box[1] + 0.4; z < f.box[3]; z += 0.8) if (inRing(f.rings[0], x, z) && !f.rings.slice(1).some((h) => inRing(h, x, z))) { n++; if (green(x, z)) k++; }
  return n ? k / n : 0;
}

const all = Object.values(VILLAGES), land = JSON.parse(fs.readFileSync(path.join(SURVEY, 'av_lcsf.json'), 'utf8')).map((f) => ({ ...f, box: boxOf(f.rings[0]) })).filter((f) => all.some((b) => meets(f.box, b)));
for (const b of all) await photoOver(b);
const plots = land.filter((f) => f.art === 'uebrige_befestigte'), soft = plots.filter((f) => greenShare(f) > GREEN);
console.log(`[village-grounds] ${plots.length} paved plots, ${soft.length} of them green in the picture`);
const plotSet = new Set(plots.filter((f) => !soft.includes(f)));
const roads = DAVOS_DATA.roads.filter((r) => !r.tunnel && isCarriageway(r)).map((r) => ({ pts: r.pts, half: r.width / 2, bridge: r.bridge, box: boxOf(r.pts) })).filter((r) => all.some((b) => meets(r.box, b)));
const houses = [FILISUR, SCHMITTEN, LARET].flatMap((D) => D.HOUSES.filter((h) => h.use !== 'roof')).map((h) => ({ ring: h.outline.flat(), box: boxOf(h.outline.flat()) }));

const cells = [], sum = {};
for (const f of fs.existsSync(OUT) ? (await import(OUT)).VILLAGE_CELLS : []) fs.rmSync(path.join(DATA, `${f.id}.json`), { force: true });
for (const [village, V] of Object.entries(VILLAGES)) for (let cx = V[0]; cx < V[2]; cx += SIZE) for (let cz = V[1]; cz < V[3]; cz += SIZE) {
  const m = Math.round(MARGIN / RES), core = Math.round(SIZE / RES), n = core + 2 * m, x0 = cx - MARGIN, z0 = cz - MARGIN, N = n * n, wide = [x0, z0, x0 + n * RES, z0 + n * RES];
  const R = () => raster(x0, z0, n), street = R(), plot = R(), road = R(), near = R(), house = R(), off = R();
  for (const f of land) if (meets(f.box, wide)) {
    if (f.art === 'Strasse_Weg') street.fill(f.rings);
    else if (plotSet.has(f)) plot.fill(f.rings);
  }
  for (const r of roads) if (meets(r.box, [wide[0] - 12, wide[1] - 12, wide[2] + 12, wide[3] + 12])) { road.stroke(r.pts, r.half); if (!r.bridge) near.stroke(r.pts, r.half + BESIDE); }
  for (const h of houses) if (meets(h.box, wide)) house.fill(h.ring);
  for (const [a, b, c, d] of OTHERS) off.fill([a, b, c, b, c, d, a, d]);
  const u = new Uint8Array(N), broad = new Uint8Array(N), every = new Uint8Array(N), inRoad = shrunk(road.a, n, n, 0.5), inHouse = shrunk(house.a, n, n, 0.4), final = new Uint8Array(N);
  for (let i = 0; i < N; i++) broad[i] = plot.a[i] || road.a[i] || (street.a[i] && near.a[i]) ? 1 : 0;
  const open = grown(shrunk(broad, n, n, THIN), n, n, THIN + 0.1);
  for (let i = 0; i < N; i++) { u[i] = (plot.a[i] || (street.a[i] && near.a[i] && open[i])) && !off.a[i] ? 1 : 0; every[i] = u[i] || road.a[i] || house.a[i] ? 1 : 0; }
  const closed = shrunk(grown(every, n, n, 0.4), n, n, 0.4), firm = grown(shrunk(closed, n, n, SLIVER), n, n, SLIVER + 0.05), lo = m - Math.round(SEAM / RES), hi = m + core + Math.round(SEAM / RES);
  for (let y = lo; y < hi; y++) for (let x = lo; x < hi; x++) { const i = y * n + x; if (closed[i] && firm[i] && !off.a[i] && !inRoad[i] && !inHouse[i]) final[i] = 1; }
  const g = { w: n, h: n, a: final, cell: RES, x0, z0 }, cc = components(g), own = new Map();
  for (let i = 0; i < N; i++) if (cc.labels[i] && u[i] && !road.a[i] && !house.a[i]) own.set(cc.labels[i], (own.get(cc.labels[i]) || 0) + RES * RES);
  const enc = (ring) => ring.map((v, i) => Math.round((v - (i % 2 ? cz : cx)) / Q)), surfaces = [];
  for (const comp of cc.comps) {
    if ((own.get(comp.id) || 0) < LEAST) continue;
    const poly = componentPolygon(cc, g, comp, 0.2, 6), holes = poly.holes.map((h) => h.ring).filter((h) => h?.length >= 6);
    if (poly.ring?.length >= 6) surfaces.push({ kind: 'yard', ring: enc(poly.ring), ...(holes.length ? { holes: holes.map(enc) } : {}) });
    sum[village] = (sum[village] || 0) + own.get(comp.id);
  }
  for (const f of land) if ((f.art === 'Trottoir' || f.art === 'Verkehrsinsel') && f.box[0] >= cx && f.box[0] < cx + SIZE && f.box[1] >= cz && f.box[1] < cz + SIZE && areaOf(f.rings[0]) > 0.5 && !OTHERS.some((b) => meets(f.box, b)))
    surfaces.push({ kind: f.art === 'Trottoir' ? 'pavement' : 'island', ring: enc(f.rings[0]), ...(f.rings.length > 1 ? { holes: f.rings.slice(1).map(enc) } : {}) });
  if (!surfaces.length) continue;
  const id = `f${cx / SIZE}_${cz / SIZE}`;
  fs.writeFileSync(path.join(DATA, `${id}.json`), JSON.stringify({ o: [cx, cz], q: Q, surfaces, lines: [], fills: [] }));
  cells.push({ id, box: [cx, cz, cx + SIZE, cz + SIZE], fill: 1, lots: [] });
}
fs.writeFileSync(OUT, `// js/village-grounds-data.js — GENERATED by tools/village-grounds.mjs, do not edit by hand.\n// The cells of the paved ground in Filisur, Schmitten and Laret (data/ground-markings/<id>.json): yards, pavements and islands after the cadastral\n// survey, no paint (\`fill\`: js/ground-markings-area.js). © Kanton Graubünden, amtliche Vermessung (geodienste.ch).\nexport const VILLAGE_CELLS = ${JSON.stringify(cells)};\n`);
console.log('[village-grounds]', cells.length, 'cells,', JSON.stringify(Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, `${Math.round(v)} m²`]))), `${Math.round(cells.reduce((a, c) => a + fs.statSync(path.join(DATA, `${c.id}.json`)).size, 0) / 1024)} KB`);
