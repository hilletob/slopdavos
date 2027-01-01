// tools/fetch-timetable.mjs — writes js/timetable-data.js: when the buses and trains leave, from the national timetable
// (Systemaufgaben Kundeninformation SKI, opentransportdata.swiss, asked through the open search at transport.opendata.ch).
// The stops' places there are those of the federal register of stops (geo.admin.ch, ch.bav.haltestellen-oev), which has no times itself.
// One ordinary weekday in winter. The boards of the places the lines start at and meet are read; every entry brings the
// stops after it with their times. Each run is laid on its line's way through the map (js/vbd-data.js: tools/fetch-vbd.mjs first).
// usage: node tools/fetch-timetable.mjs [YYYY-MM-DD] [--refresh]   (raw answers cached in tools/data/cache/timetable.json)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { geomPts } from './osm-geometry.mjs';
import { VBD_DATA } from '../js/vbd-data.js';

const DIR = path.dirname(fileURLToPath(import.meta.url)), CACHE = path.join(DIR, 'data', 'cache', 'timetable.json'), OUT = path.join(DIR, '..', 'js', 'timetable-data.js');
const DAY = process.argv.slice(2).find((a) => /^\d{4}-\d\d-\d\d$/.test(a)) || '2027-01-06';
/** The lines kept, and who runs them (308 and 310 by PostAuto since December 2026) */
const LINES = new Set(['183', '301', '303', '304', '305', '308', '310', '312', '313', '331', '572', 'N34']);
const BUS = [8575116, 8574848, 8574869, 8509967, 8509980, 8509775, 8511946, 8509875, 8574871, 8592591, 8574836, 8574835, 8592605, 8574849, 8509878, 8587444, 8587441, 8588893, 8582958, 8593313, 8592616, 8588890, 8588896];
const RAIL = [8509068, 8509070, 8509072, 8509073, 8509075, 8509077, 8509078, 8509195, 8510456];
const RAIL_NAMES = /^(Davos|Filisur$|Klosters Platz$)/, NEAR = 70;
// (hourly from the station at Dorf, back an hour later: the 331 from Platz over the pass, the 312 to the end of the Dischma)
const hourly = (from, to, min) => Array.from({ length: to - from + 1 }, (_, i) => (from + i) * 60 + min);
const SUMMER = { 312: [[/Dürrboden/, hourly(8, 17, 5)], [/Bahnhof/, hourly(8, 17, 45)]], 331: [[/Susch/, hourly(8, 17, 12)], [/Davos/, hourly(9, 18, 20)]] };
const place = (st) => geomPts([{ lat: st.coordinate.x, lon: st.coordinate.y }])[0].map(Math.round);
const log = (...a) => console.log('[timetable]', ...a);

async function board(id) {
  const url = `https://transport.opendata.ch/v1/stationboard?${new URLSearchParams({ id, limit: 400, datetime: `${DAY} 04:00` })}`;
  for (let k = 0; k < 4; k++) {
    try { const r = await fetch(url, { headers: { 'user-agent': 'map-tools' } }); if (r.ok) return (await r.json()).stationboard || []; } catch { /* again */ }
    await new Promise((q) => setTimeout(q, 3000));
  }
  throw new Error(`no board for ${id}`);
}
let raw = !process.argv.includes('--refresh') && fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : null;
if (raw?.day !== DAY) {
  raw = { day: DAY, boards: {} };
  for (const id of [...BUS, ...RAIL]) {
    raw.boards[id] = (await board(id)).map((s) => ({
      cat: s.category, no: s.number, op: s.operator, to: s.to,
      stops: s.passList.map((p, i) => [p.station?.name || (i ? '' : s.stop.station.name), (i ? p.departure || p.arrival : s.stop.departure) || '', ...place(p.station?.coordinate?.y ? p.station : s.stop.station)])
    }));
    log(id, raw.boards[id].length);
    await new Promise((q) => setTimeout(q, 400));
  }
  fs.writeFileSync(CACHE, JSON.stringify(raw));
}
// (minutes from the day's midnight, the night's last runs after 1440)
const minute = (iso) => { const d = iso.slice(0, 10), m = +iso.slice(11, 13) * 60 + +iso.slice(14, 16); return d === DAY ? m : m + 1440; };
const runs = [];
for (const list of Object.values(raw.boards)) for (const b of list) {
  const rail = b.op !== 'PAG' && b.op !== 'VBD', ref = rail ? b.cat : String(b.no);
  if (rail ? !/^(R|RE|IR|PE|GEX|BEX|EXT)$/.test(b.cat) : !LINES.has(ref)) continue;
  const stops = b.stops.filter(([n, t]) => n && t).map(([n, t, x, z]) => ({ n, t: minute(t), x, z }));
  if (stops.length > 1 && stops[0].t < 1440 + 240) runs.push({ ref, op: rail ? 'RhB' : b.op, to: b.to, stops });
}
// A run seen from a later stop too is the rest of the one seen from the earlier
runs.sort((a, b) => b.stops.length - a.stops.length);
const seen = new Set(), kept = [];
for (const r of runs) {
  const keys = r.stops.map(({ n, t }) => `${r.ref}|${r.to}|${n}|${t}`);
  if (seen.has(keys[0])) continue;
  keys.forEach((k) => seen.add(k)); kept.push(r);
}
// Each run laid on the line's way through the map (js/vbd-data.js): the variant that passes most of its stops one after the other. Kept:
// when it leaves the way's start, so its first stop on the map's minute less the time from the start to there.
const routes = VBD_DATA.variants.map((v) => { const pts = []; let len = 0; for (let i = 0; i < v.pts.length; i += 2) { const p = { x: v.pts[i], z: v.pts[i + 1] }, q = pts.at(-1); if (q) len += Math.hypot(p.x - q.x, p.z - q.z); pts.push({ ...p, s: len }); } return { ...v, pts }; });
function along(route, { x, z }, from) {
  for (let i = 1; i < route.pts.length; i++) {
    const a = route.pts[i - 1], b = route.pts[i], L = b.s - a.s;
    if (!L || b.s < from) continue;
    const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / (L * L))), d = Math.hypot(a.x + (b.x - a.x) * t - x, a.z + (b.z - a.z) * t - z);
    if (d < NEAR) { // (on to the nearest point of this pass)
      let best = { d, s: a.s + t * L };
      for (let k = i + 1; k < route.pts.length && route.pts[k - 1].s < best.s + 2 * NEAR; k++) {
        const c = route.pts[k - 1], e = route.pts[k], M = e.s - c.s; if (!M) continue;
        const u = Math.max(0, Math.min(1, ((x - c.x) * (e.x - c.x) + (z - c.z) * (e.z - c.z)) / (M * M))), f = Math.hypot(c.x + (e.x - c.x) * u - x, c.z + (e.z - c.z) * u - z);
        if (f < best.d) best = { d: f, s: c.s + u * M };
      }
      return best.s;
    }
  }
  return null;
}
const departures = {}, lost = {};
for (const r of kept) {
  if (r.op === 'RhB') continue;
  let best = null;
  for (const v of routes) if (v.ref === r.ref) {
    const on = []; let s = -1;
    for (const q of r.stops) { const at = along(v, q, s); if (at != null && at > s) { on.push([at, q.t]); s = at; } }
    if (on.length < 2) continue;
    const over = on.at(-1)[0] - on[0][0], score = over - 0.5 * (v.len - over);
    if (!best || score > best.score) best = { v, on, score, over };
  }
  // (short workings that cover less than half of a way are left out: a bus here drives its way from end to end)
  if (!best || best.over < 0.5 * best.v.len) { (lost[r.ref] ??= []).push(`${r.stops[0].n} ${r.stops[0].t} → ${r.to}`); continue; }
  const [[s0, t0]] = best.on, [s1, t1] = best.on.at(-1);
  (departures[best.v.id] ??= new Set()).add(Math.round(t0 - s0 * (t1 - t0) / Math.max(1, s1 - s0)));
}
for (const [ref, l] of Object.entries(lost)) log(ref, 'not laid:', l.length, l.slice(0, 4).join('; '));
// The trains: when they leave the stations on the map, per station and direction (the place the train goes to)
const trains = {};
for (const r of kept) if (r.op === 'RhB') for (const q of r.stops.slice(0, -1)) if (RAIL_NAMES.test(q.n)) ((trains[q.n] ??= {})[r.to] ??= new Set()).add(q.t);
const sorted = (set) => [...set].sort((a, b) => a - b);
const summer = Object.fromEntries(Object.entries(SUMMER).flatMap(([ref, by]) => by.map(([to, at]) => [routes.find((v) => v.ref === ref && to.test(v.to)).id, at])));
const row = (o, f) => Object.entries(o).map(([k, v]) => `  ${JSON.stringify(k)}: ${f(v)}`).join(',\n');
fs.writeFileSync(OUT, `// js/timetable-data.js — GENERATED by tools/fetch-timetable.mjs, do not edit by hand.
// When the buses leave, in minutes after midnight, per way in js/vbd-data.js: national timetable (opentransportdata.swiss), ${DAY}, an
// ordinary weekday in winter. \`SUMMER_ONLY\`: the lines over the Flüela and to Dürrboden, whose summer times were not out yet: estimated,
// hourly through the day; \`WINTER_ONLY\`: lines that do not run in summer.
export const DEPARTURES = {
${row(departures, (v) => JSON.stringify(sorted(v)))}
};
export const SUMMER_ONLY = {
${row(summer, (v) => JSON.stringify(v))}
};
export const WINTER_ONLY = ['305'];
/** The trains of the RhB: station → where the train goes → minutes after midnight */
export const TRAINS = {
${row(trains, (v) => JSON.stringify(Object.fromEntries(Object.entries(v).map(([k, q]) => [k, sorted(q)]))))}
};
`);
log(`${runs.length} sightings, ${kept.length} runs, ${Object.keys(departures).length} ways with departures, ${fs.statSync(OUT).size} bytes`);
for (const [id, v] of Object.entries(departures)) { const r = routes.find((q) => q.id === id); log(r.ref, r.from, '→', r.to, v.size, sorted(v).slice(0, 6).map((m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`).join(' ')); }
