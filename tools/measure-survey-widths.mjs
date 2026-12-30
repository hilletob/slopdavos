// tools/measure-survey-widths.mjs — how wide the streets' carriageways and pavements are in the cadastral survey (npm run data:av), into
// tools/data/survey-widths.json for tools/build-davos-geodata.mjs. Every 4 m a line square to the street: from its middle to the edges of the
// survey's carriageway (Strasse_Weg), and the pavement (Trottoir) that begins there. A street's width is the median over its lines;
// where fewer than SEEN of them meet a carriageway, or half of them differ by SPREAD and more, it is left out and keeps the width it had.
// { "<OpenStreetMap way>": [width, pavement left, right (of the way's direction, 0: none surveyed along most of it)] }
// © Kanton Graubünden, amtliche Vermessung (geodienste.ch).
// usage: node tools/measure-survey-widths.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DAVOS_DATA } from '../js/davos-geodata.js';

const STREET = /^(primary|secondary|tertiary|residential|unclassified|living_street|service)(_link)?$/;
const CELL = 16, ALONG = 4, REACH = 12, SEEN = 0.6, SPREAD = 0.6, FEWEST = 3, WIDEST = 12, NARROWEST = 2.6;
const DIR = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(DIR, 'data', 'survey-widths.json');
const survey = JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'cache', 'av_lcsf.json'), 'utf8'));
const median = (a) => [...a].sort((p, q) => p - q)[a.length >> 1];

const edgesOf = (art) => {
  const cells = new Map();
  for (const f of survey) if (f.art === art) for (const r of f.rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const s = [r[j], r[j + 1], r[i], r[i + 1]];
    for (let a = Math.floor(Math.min(s[0], s[2]) / CELL); a <= Math.floor(Math.max(s[0], s[2]) / CELL); a++) for (let b = Math.floor(Math.min(s[1], s[3]) / CELL); b <= Math.floor(Math.max(s[1], s[3]) / CELL); b++) {
      const k = a * 65536 + b;
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(s);
    }
  }
  return cells;
};
const carriageway = edgesOf('Strasse_Weg'), pavement = edgesOf('Trottoir');
/** Where the line through (x, z) along (nx, nz) crosses the edges, in metres from (x, z), in order */
const crossings = (cells, x, z, nx, nz, reach = REACH) => {
  const seen = new Set(), out = [];
  for (let q = -reach; q <= reach; q += 4) for (const s of cells.get(Math.floor((x + nx * q) / CELL) * 65536 + Math.floor((z + nz * q) / CELL)) || []) {
    if (seen.has(s)) continue;
    seen.add(s);
    const d1 = (s[1] - z) * nx - (s[0] - x) * nz, d2 = (s[3] - z) * nx - (s[2] - x) * nz;
    if ((d1 > 0) === (d2 > 0)) continue;
    const t = d1 / (d1 - d2), v = (s[0] + (s[2] - s[0]) * t - x) * nx + (s[1] + (s[3] - s[1]) * t - z) * nz;
    if (Math.abs(v) < reach) out.push(v);
  }
  return out.sort((a, b) => a - b);
};

const out = {};
let streets = 0;
for (const r of DAVOS_DATA.roads) {
  if (!STREET.test(r.kind) || r.tunnel || r.bridge || !/^w\d+$/.test(r.id)) continue;
  streets++;
  const widths = [], left = [], right = [];
  let n = 0;
  for (let i = 2; i < r.pts.length; i += 2) {
    const [ax, az, bx, bz] = r.pts.slice(i - 2, i + 2), L = Math.hypot(bx - ax, bz - az);
    if (L < 0.5) continue;
    const ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let s = Math.min(2, L / 2); s < L; s += ALONG) {
      n++;
      const x = ax + ux * s, z = az + uz * s, c = crossings(carriageway, x, z, -uz, ux);
      const hi = c.find((v) => v > 0), lo = c.filter((v) => v < 0).at(-1);
      // (in a carriageway at all? the edges east of it are odd in number)
      if (hi === undefined || lo === undefined || crossings(carriageway, x, z, 1, 0, 400).filter((v) => v > 0).length % 2 === 0) continue;
      const walks = crossings(pavement, x, z, -uz, ux);
      const beyond = (edge, sign) => { const q = walks.map((v) => v * sign).filter((v) => v > edge * sign - 0.3).sort((a, b) => a - b); return q.length > 1 && q[0] - edge * sign < 0.4 ? q[1] - q[0] : 0; };
      widths.push(hi - lo); right.push(beyond(hi, 1)); left.push(beyond(lo, -1));
    }
  }
  if (widths.length < FEWEST || widths.length < SEEN * n) continue;
  const w = median(widths);
  if (median(widths.map((v) => Math.abs(v - w))) >= SPREAD || w > WIDEST || w < NARROWEST) continue;
  out[r.id.slice(1)] = [w, median(left), median(right)].map((v) => Math.round(v * 10) / 10);
}
fs.writeFileSync(OUT, `{\n${Object.entries(out).map(([k, v]) => ` "${k}": [${v.join(', ')}]`).join(',\n')}\n}\n`);
console.log(`[survey-widths] ${Object.keys(out).length} of ${streets} streets measured, ${Object.values(out).filter((v) => v[1] || v[2]).length} with a pavement`);
