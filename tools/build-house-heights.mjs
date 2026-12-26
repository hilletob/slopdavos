// tools/build-house-heights.mjs — writes js/house-heights-data.js: how far each hand-built house of the quarters comes down
// (js/house-heights.js), from the measurement of tools/measure-house-heights.mjs against the surface model of 2020.
//
//   node tools/build-house-heights.mjs [--list]      --list: the houses to look at by hand, with the reason
//
// A house takes the median over its roofs where that is clear (enough points, little spread); a part whose own roof is
// clearly otherwise takes its own. Trees over the roof, a house built or pulled down since the flight and roofs of another
// shape are not clear: those take the usual depth of the survey's bodies under the ground, and are listed.
import { writeFileSync, existsSync, readFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
globalThis.HOUSES_AS_SURVEYED = true;
const { houseKeys, lowerHouse } = await load('js/house-heights.js');
const { outwardRing, wallFrame, onWall, pointInRing } = await load('js/spital-data.js');
const { groundHeight } = await load('js/terrain.js');

// The usual depth, and houses set by hand after a look (slug: { key: metres })
const USUAL = 2.9;
const BY_HAND = JSON.parse(readFileSync(path.join(ROOT, 'tools/data/house-heights-by-hand.json'), 'utf8'));

const tmp = path.join(mkdtempSync(path.join(os.tmpdir(), 'heights-')), 'rows.json');
execFileSync('node', [path.join(ROOT, 'tools/measure-house-heights.mjs'), '--raw', '--json', tmp], { stdio: ['ignore', 'ignore', 'inherit'] });
const rows = JSON.parse(readFileSync(tmp, 'utf8'));
const r1 = (v) => Math.round(v * 10) / 10;

// (some roofs hold functions, which structuredClone refuses)
const copy = (v) => (Array.isArray(v) ? v.map(copy) : v && typeof v === 'object' && !ArrayBuffer.isView(v) ? Object.fromEntries(Object.entries(v).map(([k, w]) => [k, copy(w)])) : v);

// The quarters whose walls know no storey height of their own
const FIXED = new Set(['buenda-ost', 'dischma-row-a', 'mattastrasse-1', 'obere-strasse-1', 'promenade-west']);

/**
 * How a house's storeys fill its walls under its new roofs, wall by wall as js/house-group.js draws them: the storey height
 * and the shift of the grid with the fewest blind walls and blank tops, as near to what they were as that goes. Returns
 * { s?, f?, g? } (js/house-heights.js lowerHouse), or null where nothing is to change.
 */
function fitHouse(D, house, drop, parts, fixed, bays) {
  fitHouse.blind = 0;
  const h = copy(house), storey = house.storey || D.STOREY, out = {};
  lowerHouse(h, drop, parts, storey);
  const walls = [], solid = h.parts.filter((p) => !p.deck && !p.stack && Array.isArray(p.ring?.[0]));
  const top = (p, x, z) => D.partTop(h, p, x, z);
  for (const p of solid) {
    if (p.closed) continue;
    const R = outwardRing(p.ring);
    R.forEach((a, i) => {
      const F = wallFrame(a, R[(i + 1) % R.length]);
      if (F.len < 1.5) return;
      // the wall's bays as js/house-group.js counts them (from its middle), one for the whole wall in the older modules
      const w = bays ? (D.BAY || 2.7) * (h.bay || 1) : Infinity, bay = (s) => (bays ? Math.round((s - F.len / 2) / w) : 0);
      const own = new Map(), last = bays ? Math.round((F.len / 2) / w) : 0;
      for (let k = -last; k <= last; k++) {
        const sa = bays ? Math.max(0, F.len / 2 + (k - 0.5) * w) : 0, sb = bays ? Math.min(F.len, F.len / 2 + (k + 0.5) * w) : F.len;
        if (sb - sa < 0.05) continue;
        const b = { lo: Infinity, hi: -Infinity, g: -Infinity, over: -Infinity, bare: -Infinity, len: sb - sa }, n = Math.max(2, Math.ceil((sb - sa) / 0.3));
        for (let m = 0; m <= n; m++) {
          const s = sa + ((sb - sa) * m) / n, t = top(p, ...onWall(F, s, -0.05)), q = Math.max(groundHeight(...onWall(F, s, 0.05)), groundHeight(...onWall(F, s, 0.5)));
          for (const c of solid) if (c !== p && pointInRing(c.ring, ...onWall(F, s, 0.3))) b.over = Math.max(b.over, top(c, ...onWall(F, s, 0.3)));
          b.lo = Math.min(b.lo, t); b.hi = Math.max(b.hi, t); b.g = Math.max(b.g, q); b.bare = Math.max(b.bare, t - q);
        }
        own.set(k, b);
      }
      // the bays its doors stand in have no window on the doors' storey
      const doors = new Set((h.doors || []).map((Dr) => {
        const E = D.wallOut ? D.wallOut(h, Dr.on[0], Dr.on[1]) : wallFrame(...Dr.on), [x, z] = onWall(E, Dr.s, 0), dx = x - F.a[0], dz = z - F.a[1], sd = dx * F.u[0] + dz * F.u[1];
        return Math.abs(dx * F.n[0] + dz * F.n[1]) > 0.3 || sd < 0 || sd > F.len ? null : bay(sd);
      }));
      const W = { len: F.len, bare: -Infinity, free: true, bays: [] };
      for (const [k, b] of own) {
        const from = b.over > b.g ? b.over + 0.3 : b.g + Math.max(0.15, (h.plinth || 0) + 0.1);
        W.bare = Math.max(W.bare, b.bare); if (b.over > b.g && k === 0) W.free = false;
        if (b.hi - from > 1.8) W.bays.push({ door: bays && doors.has(k), lo: b.lo, hi: b.hi, from, len: b.len });
      }
      if (W.bays.length) walls.push(W);
    });
  }
  const sum = walls.reduce((v, w) => v + w.bays.reduce((u, b) => u + b.len, 0), 0);
  // the balconies that come to lie in the slope, on the grid as it is in the end
  // (again until none is new: one that goes may leave its place to another on the same wall)
  const done = (g = {}, left0 = 4) => {
    const e = copy(house), before = Object.keys(g).length;
    lowerHouse(e, drop, parts, storey, out);
    const left = new Set((e.balconies || []).map((b) => JSON.stringify(b.on) + b.s0));
    (house.balconies || []).forEach((b, i) => {
      if (!Array.isArray(b.on) || !Array.isArray(b.floors) || !left.has(JSON.stringify(b.on) + b.s0)) return;
      let F = wallFrame(...b.on), hi = -Infinity;
      if (e.parts.some((p) => Array.isArray(p.ring?.[0]) && pointInRing(p.ring, ...onWall(F, F.len / 2, 0.4)))) F = wallFrame(b.on[1], b.on[0]);
      const s0 = b.s0 ?? 0, s1 = b.s1 ?? F.len;
      for (const s of [s0, (s0 + s1) / 2, s1]) hi = Math.max(hi, groundHeight(...onWall(F, s, (b.depth || 1.2) / 2)));
      const mine = e.balconies.find((c) => c.s0 === b.s0 && JSON.stringify(c.on) === JSON.stringify(b.on) && c.floors.some((y) => y < hi + 0.6));
      if (mine) g[i] = Math.ceil(hi * 10) / 10;
    });
    if (Object.keys(g).length) out.g = g;
    if (Object.keys(g).length > before && left0) return done(g, left0 - 1);
    return Object.keys(out).length ? out : null;
  };
  if (!sum || fixed) return done();
  let blind = 0;
  const cost = (st, f) => {
    blind = 0;
    const k = st / D.STOREY, lo = D.WIN.lo * k, hi = D.WIN.hi * k;
    let c = Math.abs(st / storey - 1) * 3.5 + Math.abs(f) * 0.2;
    for (const w of walls) {
      let seen = false;
      for (const b of w.bays) {
        const k0 = Math.ceil((b.from - lo - h.floor - f) / st - 1e-6), k1 = Math.floor((b.lo - hi - 0.21 - h.floor - f) / st + 1e-6);
        const share = b.len / sum;
        if (k1 >= k0) { if ((!b.door || k1 > Math.max(k0, 0))) seen = true; c += share * Math.max(0, b.lo - (h.floor + f + k1 * st + hi) - 0.9); }
        // (a gable over a low eave has a window of its own)
        else if (b.hi - b.lo > 2 && h.floor + f + Math.max(k0, k1 + 1) * st + hi + 0.35 < b.hi) c += share * 0.3;
        else c += share * 1.5;
      }
      if (!seen && w.free && w.len > 6 && w.bare > 3.95) { c += 6; blind++; }
    }
    return c;
  };
  // (the ground floor's foot stays by the lowest ground along the walls, and at their corners)
  let ground = Infinity;
  const corner = Math.min(...(Array.isArray(h.outline?.[0]) && typeof h.outline[0][0] === 'number' ? h.outline : solid.flatMap((p) => p.ring)).map(([x, z]) => groundHeight(x, z)));
  for (const ring of Array.isArray(h.outline?.[0]) && typeof h.outline[0][0] === 'number' ? [h.outline] : D.outlineRings ? D.outlineRings(h) : solid.map((p) => p.ring)) {
    const R = outwardRing(ring);
    R.forEach((a, i) => { const F = wallFrame(a, R[(i + 1) % R.length]); for (const k of [0, 0.25, 0.5, 0.75, 1]) ground = Math.min(ground, groundHeight(...onWall(F, F.len * k, 0.3))); });
  }
  const low = Math.max(storey * 0.9, Math.min(storey, 2.61)), high = Math.min(storey * 1.1, Math.max(storey, 3.34));
  let best = [storey, 0], least = cost(storey, 0) - 0.08;
  fitHouse.blind = blind;
  const search = (upTo) => {
    for (let st = low; st <= high + 1e-9; st += storey / 100) for (let f = -1.3; f <= upTo; f += 0.1) {
      if (Math.abs(f) > 0.05 && (Math.abs(h.floor + f - ground) > 1.3 || Math.abs(h.floor + f - corner) > 1.4)) continue;
      const c = cost(st, f);
      if (c < least - 1e-9) { least = c; best = [st, f]; fitHouse.blind = blind; }
    }
  };
  search(0.31);
  if (fitHouse.blind) search(1.31);
  if (Math.abs(best[0] - storey) > 0.004) out.s = Math.round(best[0] * 100) / 100;
  if (Math.abs(best[1]) > 0.05) out.f = r1(best[1]);
  return done();
}

const table = {}, look = [], raised = [], bySlug = new Map();
for (const r of rows) { if (!bySlug.has(r.slug)) bySlug.set(r.slug, []); bySlug.get(r.slug).push(r); }
for (const [slug, list] of bySlug) {
  const D = await load(`js/${slug}-data.js`);
  if (!Array.isArray(D.HOUSES) || !/lowerHouses\(/.test(readFileSync(path.join(ROOT, `js/${slug}-data.js`), 'utf8'))) continue;
  const keys = houseKeys(D.HOUSES), out = {}, js = path.join(ROOT, `js/${slug}.js`);
  const grouped = existsSync(js) && readFileSync(js, 'utf8').includes('house-group');
  if (list.length !== keys.length) throw new Error(`${slug}: ${list.length} measured, ${keys.length} houses`);
  list.forEach((r, i) => {
    const h = D.HOUSES[i], hand = BY_HAND[slug]?.[keys[i]];
    const clear = r.n >= 12 && r.spread <= 0.6 && r.diff > -4 && r.diff < 7;
    // (by hand: metres, or a whole entry [metres, parts or 0, { s, f }])
    if (Array.isArray(hand)) { out[keys[i]] = hand; return; }
    // (a roof far under the surveyed one is a site cleared in 2020: the usual; one far over it is left as it is)
    let d = hand ?? (clear ? r1(r.diff) : (r.diff ?? 1) < -0.5 ? 0 : USUAL);
    if (hand === undefined && (!clear || r.diff > 5 || r.diff < -0.6)) look.push([slug, keys[i], r.name, r.n, r1(r.diff), r1(r.spread), clear ? 'far off' : r.n < 12 ? 'few points' : r.spread > 0.6 ? 'spread' : 'too far']);
    if (Math.abs(d) < 0.4 || (hand === undefined && !clear && /wall/.test(r.name || '') && !h.roofs?.length)) d = 0;
    // no wall under two metres: the lowest point of each part's roof over the lowest ground at its corners
    const parts = {};
    h.parts.forEach((p, k) => {
      const q = r.parts[k];
      let e = d;
      if (hand === undefined && q.n >= 12 && q.spread <= 0.4 && Math.abs(q.diff - d) > 0.5 && q.diff > (d > 1 ? -0.5 : -4) && q.diff < 7) e = r1(q.diff);
      if (p.socket || (p.canopy && !p.lean)) e = 0; // (rubble under the ground floor, a roof on posts: they stand on the ground)
      else if (Array.isArray(p.ring?.[0])) {
        const tops = p.ring.map(([x, z]) => (typeof p.top === 'number' ? p.top : D.partTop?.(h, p, x, z) ?? NaN)).filter(Number.isFinite), low = Math.min(...tops);
        if (tops.length) {
          const g = Math.min(...p.ring.map(([x, z]) => groundHeight(x, z))), own = q.n >= 4 && q.spread <= 0.4;
          // (a low annexe that was not measured keeps a storey over the ground floor's foot, a door its room under the wall)
          let room = Math.min(low - (p.deck || p.stack ? g : Math.max(g, h.floor - 0.5)) - (p.deck || p.stack ? 0.3 : 2.1), own || p.deck || p.stack || low - h.floor < 3 ? Infinity : low - h.floor - (h.storey || D.STOREY) - 0.1);
          for (const Dr of h.doors || []) {
            if (!Array.isArray(Dr.on) || Dr.s === undefined) continue;
            const F = D.wallOut ? D.wallOut(h, Dr.on[0], Dr.on[1]) : wallFrame(...Dr.on), at = onWall(F, Dr.s, -0.05);
            if (!pointInRing(p.ring, ...onWall(F, Dr.s, -0.2)) || h.parts.some((c, m) => m !== k && Array.isArray(c.ring?.[0]) && pointInRing(c.ring, ...onWall(F, Dr.s, -0.2)))) continue;
            const t = typeof p.top === 'number' ? p.top : D.partTop?.(h, p, ...at) ?? NaN;
            const need = Math.max(...[-0.5, 0, 0.5].map((f) => groundHeight(...onWall(F, Dr.s + f * (Dr.w || 1), 0.3)))) + 2.05;
            if (Number.isFinite(t)) room = Math.min(room, t - need);
          }
          if (e > room) e = Math.max(Math.min(e, 0), Math.floor(room * 10) / 10);
        }
      }
      if (Math.abs(e - d) > 0.05) parts[k] = r1(e);
    });
    const some = Object.keys(parts).length > 0;
    let shift = null;
    if (!d && !some) return;
    // (where a long wall would be left without any window, the roof stays up to 0.8 m higher than measured)
    let fit = fitHouse(D, h, r1(d), parts, FIXED.has(slug), grouped);
    if (fitHouse.blind && d > 1 && !FIXED.has(slug)) {
      const n0 = fitHouse.blind; let least = n0;
      for (const up of [0.2, 0.4, 0.6, 0.8]) {
        const more = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v > 1 ? r1(v - up) : v])), g = fitHouse(D, h, r1(d - up), more, false, grouped);
        if (fitHouse.blind < least) { least = fitHouse.blind; fit = g; shift = [up, more]; }
        if (!least) break;
      }
      if (shift) { d -= shift[0]; Object.assign(parts, shift[1]); }
      raised.push([slug, r.name, `${n0} blind walls`, `left ${least}`, shift ? `+${shift[0]}` : '-']);
    }
    out[keys[i]] = fit ? [r1(d), some ? parts : 0, fit] : some ? [r1(d), parts] : r1(d);
  });
  table[slug] = out;
}
const lit = (v) => JSON.stringify(v).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'");
const body = Object.entries(table).map(([slug, t]) => {
  const items = Object.entries(t).map(([k, v]) => `${JSON.stringify(k).replace(/'/g, "\\'").replace(/^"|"$/g, "'")}: ${lit(v)}`);
  const lines = [];
  for (const s of items) { if (lines.length && lines.at(-1).length + s.length < 124) lines[lines.length - 1] += `, ${s}`; else lines.push(`    ${s}`); }
  return `  '${slug}': {\n${lines.join(',\n')}\n  }`;
});
writeFileSync(path.join(ROOT, 'js/house-heights-data.js'), `// How far each hand-built house comes down from its swissBUILDINGS3D height, in metres (js/house-heights.js): by quarter and
// house (its OpenStreetMap id without the letter), or [metres, { part: metres } where a part's roof was measured otherwise,
// { s: its storeys' height, f: their grid's shift, g: the ground under its balconies }]. Measured in swissSURFACE3D (2020, open
// data of swisstopo). Written by tools/build-house-heights.mjs; by hand: tools/data/house-heights-by-hand.json.
export const HOUSE_HEIGHTS = {\n${body.join(',\n')}\n};\n`);
console.log(`${Object.values(table).reduce((s, t) => s + Object.keys(t).length, 0)} houses in ${Object.keys(table).length} quarters, ${look.length} to look at`);
if (process.argv.includes('--list')) for (const l of raised) console.log('raised', l.join('  '));
if (process.argv.includes('--list')) for (const l of look) console.log(l.join('  '));
