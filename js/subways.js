import { upright } from './upright.js';
import * as THREE from 'three/webgpu';
import { attribute, float, vec3 } from 'three/tsl';
import { TERRAIN, addStorey, clearFineGround, deckHeight, groundHeight, liftColliders, trodHeight } from './terrain.js';
import { drapeLikeTerrain } from './swissimage.js';
import { wallMaterial } from './street-walls.js';
import { KIND } from './street-walls-data.js';
import { nightGlow } from './building-kit.js';
import { snowyStreet } from './season.js';
import { QUALITY } from './quality.js';
import { BANK, COVER, SUBWAYS, floorIn, inQuad, layLeg, legCells, moundAt } from './subways-data.js';

// js/subways.js — the ways under the railway, the streets and a meadow (js/subways-data.js: where they run and what is
// measured). The terrain is one surface: it is cut open here (js/terrain.js addStorey) along the ramps and the cuttings and
// stays whole over the roofs; in the opening stand the floor, the walls or grassy banks, the portals with their railings,
// inside the ceiling with its lamps. One walks through at the bottom and over the top.

const ground = (x, z) => groundHeight(x, z);
const THICK = 0.3, CROWN = 0.14, RAIL = 1.0, HEAD = 0.32;
// The ridge over the Palüdastrasse: the terrain's 8 m nodes under it are raised before the way is cut through
for (const { mound } of SUBWAYS) {
  if (!mound) continue;
  const R = 26, x0 = Math.min(mound.a[0], mound.b[0]) - R, x1 = Math.max(mound.a[0], mound.b[0]) + R, z0 = Math.min(mound.a[1], mound.b[1]) - R, z1 = Math.max(mound.a[1], mound.b[1]) + R, { minX, minZ, cell, cols, heights } = TERRAIN, up = [];
  for (let j = Math.ceil((z0 - minZ) / cell); j <= (z1 - minZ) / cell; j++) for (let i = Math.ceil((x0 - minX) / cell); i <= (x1 - minX) / cell; i++) {
    const x = minX + i * cell, z = minZ + j * cell, y = moundAt(mound, x, z);
    if (y > heights[j * cols + i]) up.push([j * cols + i, y, x, z]);
  }
  for (const [k, y, x, z] of up) { clearFineGround(x - cell + 0.1, x + cell - 0.1, z - cell + 0.1, z + cell - 0.1); heights[k] = y; }
}
const LAID = SUBWAYS.map((site) => {
  const legs = site.legs.map((leg) => { const laid = layLeg(leg, ground); return { ...laid, leg, cells: legCells(laid, leg, ground) }; });
  const cells = legs.flatMap((l) => l.cells.map((c) => ({ ...c, clear: l.leg.clear })));
  const rings = cells.map((c) => c.ring).flat(), xs = rings.map((p) => p[0]), zs = rings.map((p) => p[1]);
  return { site, legs, cells, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
});
const over = (c, x, z) => c.convex.some((r) => inQuad(r, x, z));
const cellAt = (cells, x, z) => cells.find((c) => !c.roofed && over(c, x, z)) || cells.find((c) => c.roofed && over(c, x, z));
/** Whether grass grows at (x, z) in an open cell: on its banks, and on the way itself where that is a meadow (`way`); not at a wall's foot */
function grassy({ a, b }, x, z, way) {
  const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2)), v = ((z - a.z) * dx - (x - a.x) * dz) / Math.sqrt(L2);
  const half = a.half + (b.half - a.half) * t, side = v < 0 ? 'L' : 'R', bank = a[side].w && b[side].w;
  return Math.abs(v) > half ? !!bank : way && (bank || half - Math.abs(v) > 0.2);
}
for (const { site, cells, minX, maxX, minZ, maxZ } of LAID) {
  const quads = cells.filter((c) => c.cut).flatMap((c) => c.convex);
  addStorey({
    minX, maxX, minZ, maxZ, quads, trail: site.trail,
    // (what terrain-grid.js cutTriangles takes: the quad itself, and a line with its half width for the box round it)
    cuts: cells.filter((c) => c.cut).flatMap((c) => c.convex.map((ring) => ({ ax: c.a.x, az: c.a.z, bx: c.b.x, bz: c.b.z, half: Math.max(c.a.half, c.b.half) + Math.max(c.a.L.w, c.b.L.w, c.a.R.w, c.b.R.w) + 0.5, ring }))),
    floor: (x, z) => { const c = cellAt(cells, x, z); return c ? floorIn(c, x, z) : NaN; },
    meadow: (x, z) => { const c = cellAt(cells, x, z); return c && !c.roofed && grassy(c, x, z, site.floor === 'grass') ? floorIn(c, x, z) : NaN; },
    deck: (x, z) => {
      const c = cellAt(cells, x, z);
      if (!c || !c.roofed) return NaN;
      const d = deckHeight(x, z), g = trodHeight(x, z), h = d > g ? d : g;
      return c.lid ? Math.max(h, floorIn(c, x, z) + c.clear + COVER) : h;
    }
  });
}

const FLOOR = { path: [0.27, 0.225, 0.165], asphalt: [0.1, 0.1, 0.102], concrete: [0.25, 0.245, 0.23], step: [0.36, 0.355, 0.34], grass: [0.15, 0.13, 0.085] }; // (grass: the earth under the roof; outside it is the meadow's own ground)
const STEEL = [0.2, 0.215, 0.22], CEILING = [0.36, 0.355, 0.335], ROCK = [0.13, 0.125, 0.12];

const V = (x, y, z) => new THREE.Vector3(x, y, z), e1 = V(), e2 = V(), nn = V(), UP = V(0, 1, 0), DOWN = V(0, -1, 0);
export class Faces {
  constructor() { this.p = []; this.uv = []; this.kind = []; this.c = []; }
  /** A quad a b c d round its outline, turned to face `out` */
  quad(a, b, c, d, out, { kind = 0, u0 = 0, u1 = 1, us = null, colour = null } = {}) {
    const [ua, ub, uc, ud] = us || [u0, u1, u1, u0];
    nn.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
    if (nn.lengthSq() < 1e-10) nn.crossVectors(e1.subVectors(c, a), e2.subVectors(d, a));
    const list = nn.dot(out) >= 0 ? [[a, ua], [b, ub], [c, uc], [a, ua], [c, uc], [d, ud]] : [[a, ua], [c, uc], [b, ub], [a, ua], [d, ud], [c, uc]];
    for (const [q, u] of list) { this.p.push(q.x, q.y, q.z); this.uv.push(u, 0); this.kind.push(kind); if (colour) this.c.push(...colour); }
  }
  /** A bar from a to b, `w` thick */
  bar(a, b, w, colour) {
    const d = V().subVectors(b, a).normalize(), s = Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(-d.z, 0, d.x).normalize(), t = V().crossVectors(d, s), h = w / 2;
    const at = (p, i, j) => p.clone().addScaledVector(s, i * h).addScaledVector(t, j * h);
    for (const [i, j, k, l, o] of [[-1, -1, -1, 1, s.clone().negate()], [1, -1, 1, 1, s], [-1, -1, 1, -1, t.clone().negate()], [-1, 1, 1, 1, t]]) this.quad(at(a, i, j), at(b, i, j), at(b, k, l), at(a, k, l), o, { colour });
  }
  geometry(colours) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    if (colours) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    else { g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(this.kind, 1)); }
    g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}
/** One site's faces and colliders: { wall, plain, light, bank, colliders } */
export function siteFaces({ site, legs, cells }) {
  const wall = new Faces(), plain = new Faces(), light = new Faces(), bank = new Faces(), floor = new Faces(), wallLit = new Faces(), plainLit = new Faces(), colliders = [];
  const kind = KIND[site.kind] ?? KIND.concrete, tone = FLOOR[site.floor] || FLOOR.concrete;
  const edge = (p, sgn, o, y) => V(p.x + p.nx * sgn * (p.half + o), y, p.z + p.nz * sgn * (p.half + o));
  // (a bank's upper edge lies in the ground it meets, not a hand over it)
  const crest = (p, S) => (S.w ? Math.min(p.y + S.w / BANK, Math.max(p.y, S.g) + 0.015) : p.y);
  const outward = (p, sgn) => V(p.nx * sgn, 0, p.nz * sgn);
  for (const { leg, stations, cells: own, roof } of legs) {
    const rails = (leg.railing ?? site.railing) !== false;
    // Another leg's way runs there: no wall across it (a hand beyond this one's edge)
    const others = cells.filter((c) => !own.some((o) => o.ring === c.ring));
    const joins = (a, b, sgn) => { const q = V().addVectors(edge(a, sgn, 0.06, 0), edge(b, sgn, 0.06, 0)).multiplyScalar(0.5); return others.filter((c) => over(c, q.x, q.z)); };
    // A stretch's edge in the pieces along which another leg joins, and those with a wall
    const split = (a, b, sgn) => {
      if (!others.length) return [[a, b, []]];
      const n = Math.max(1, Math.ceil((b.s - a.s) / 0.05)), mix = (t) => {
        if (t === 0) return a; if (t === 1) return b;
        const f = (p, q) => p + (q - p) * t, side = (k) => ({ w: a[k].w && b[k].w ? f(a[k].w, b[k].w) : 0, g: f(a[k].g, b[k].g) }), p = { L: side('L'), R: side('R') };
        for (const k of ['s', 'x', 'z', 'y', 'half', 'nx', 'nz']) p[k] = f(a[k], b[k]);
        return p;
      };
      const cut = Array.from({ length: n + 1 }, (_, i) => mix(i / n)), found = cut.slice(1).map((q, i) => joins(cut[i], q, sgn)), out = [];
      // (the wall a finger's breadth on into the opening: no slit between it and the other leg's)
      const ways = found.map((w, i) => ([-4, -3, -2, -1, 1, 2, 3, 4].every((d) => (found[i + d] ?? w).length) ? w : []));
      for (let i = 0; i < n; i++) {
        let e = i; while (e + 1 < n && !!ways[e + 1].length === !!ways[i].length) e++;
        out.push([cut[i], cut[e + 1], ways[i]]); i = e;
      }
      return out;
    };
    const railing = (p, q) => { // along a wall's crown
      const L = p.distanceTo(q), n = Math.max(1, Math.round(L / 1.6));
      for (let i = 0; i <= n; i++) { const a = p.clone().lerp(q, i / n); plain.bar(a, a.clone().setY(a.y + RAIL), 0.045, STEEL); }
      for (const h of [RAIL, RAIL * 0.52]) plain.bar(p.clone().setY(p.y + h), q.clone().setY(q.y + h), 0.045, STEEL);
    };
    const runs = { '-1': null, 1: null };
    const flush = (sgn) => { const r = runs[sgn]; if (r) colliders.push(upright(r.a, r.b, THICK, r.y0, r.y1)); runs[sgn] = null; };
    for (const { a, b, roofed, lid } of own) {
      // (under a roof with lamps the faces shine a little at night; under the sky snow lies on the floor, and where a Loipe goes through)
      const lit = roofed && leg.lamps !== false, ground0 = lit ? plainLit : roofed && !site.trail ? plain : !roofed && site.floor === 'grass' ? bank : floor, side0 = lit ? wallLit : wall;
      const lift = 0.025, drop = Math.abs(a.y - b.y), L = Math.hypot(b.x - a.x, b.z - a.z);
      if (leg.steps && drop / L > 0.3) {
        const n = Math.max(1, Math.round(drop / 0.17)), up = b.y > a.y;
        for (let k = 0; k < n; k++) {
          const f0 = k / n, f1 = (k + 1) / n, y0 = a.y + (b.y - a.y) * f0, y1 = a.y + (b.y - a.y) * f1, y = Math.max(y0, y1), foot = Math.min(y0, y1);
          const c = (f, s) => V(a.x + (b.x - a.x) * f + a.nx * s * a.half, y, a.z + (b.z - a.z) * f + a.nz * s * a.half);
          ground0.quad(c(f0, -1), c(f1, -1), c(f1, 1), c(f0, 1), UP, { colour: FLOOR.step });
          const f = up ? f0 : f1, d = V(a.x - b.x, 0, a.z - b.z).multiplyScalar(up ? 1 : -1);
          ground0.quad(c(f, -1).setY(foot), c(f, 1).setY(foot), c(f, 1), c(f, -1), d, { colour: FLOOR.step.map((v) => v * 0.8) });
        }
      } else ground0.quad(edge(a, -1, 0, a.y + lift), edge(b, -1, 0, b.y + lift), edge(b, 1, 0, b.y + lift), edge(a, 1, 0, a.y + lift), UP, { colour: tone });
      const from = a, to = b;
      for (const [side, sgn] of [['L', -1], ['R', 1]]) for (const [a, b, way] of split(from, to, sgn)) {
        const out = outward(a, sgn), into = out.clone().negate(), A = a[side], B = b[side];
        if (way.length) {
          flush(sgn);
          // (it goes in under its own ceiling there: the wall goes on over it)
          if (!roofed && way.every((c) => c.roofed)) {
            const over0 = Math.min(...way.map((c) => Math.min(c.a.y, c.b.y) + c.clear)), t = (p, S) => Math.max(p.y, S.g + CROWN);
            if (Math.min(t(a, A), t(b, B)) > over0 + 0.05) {
              wall.quad(edge(a, sgn, 0, over0), edge(b, sgn, 0, over0), edge(b, sgn, 0, t(b, B)), edge(a, sgn, 0, t(a, A)), into, { kind, u0: a.s, u1: b.s });
              wall.quad(edge(a, sgn, 0, t(a, A)), edge(b, sgn, 0, t(b, B)), edge(b, sgn, THICK, t(b, B)), edge(a, sgn, THICK, t(a, A)), UP, { kind: KIND.coping, u0: a.s, u1: b.s });
              if (rails) railing(edge(a, sgn, THICK / 2, t(a, A)), edge(b, sgn, THICK / 2, t(b, B)));
            }
          }
          continue;
        }
        // (a bank that runs out to nothing stays one: no corner of a wall where the ramp meets the meadow)
        const runsOut = (S, O, p) => S.w && !O.w && O.g - p.y < 0.45;
        if (!roofed && ((A.w && B.w) || runsOut(A, B, b) || runsOut(B, A, a))) {
          flush(sgn);
          // (its upper edge runs on a hand under the ground, no slit between the two)
          bank.quad(edge(a, sgn, A.w, crest(a, A)), edge(b, sgn, B.w, crest(b, B)), edge(b, sgn, B.w + 0.4, crest(b, B) - 0.12), edge(a, sgn, A.w + 0.4, crest(a, A) - 0.12), UP);
          bank.quad(edge(a, sgn, 0, a.y + lift), edge(b, sgn, 0, b.y + lift), edge(b, sgn, B.w, crest(b, B)), edge(a, sgn, A.w, crest(a, A)), UP);
          continue;
        }
        const top = (p, S) => (roofed ? p.y + leg.clear : Math.max(p.y, S.g + CROWN));
        const ya = top(a, A), yb = top(b, B);
        if (!roofed && ya - a.y < 0.3 && yb - b.y < 0.3) { flush(sgn); continue; }
        side0.quad(edge(a, sgn, 0, a.y - 0.2), edge(b, sgn, 0, b.y - 0.2), edge(b, sgn, 0, yb), edge(a, sgn, 0, ya), into, { kind, u0: a.s, u1: b.s });
        if (!roofed || lid) {
          const ta = roofed ? ya + COVER : ya, tb = roofed ? yb + COVER : yb;
          if (!roofed) wall.quad(edge(a, sgn, 0, ta), edge(b, sgn, 0, tb), edge(b, sgn, THICK, tb), edge(a, sgn, THICK, ta), UP, { kind: KIND.coping, u0: a.s, u1: b.s });
          const low = (p) => { const q = edge(p, sgn, THICK, 0); return Math.min(ground(q.x, q.z), p[side].g) - 0.4; };
          wall.quad(edge(a, sgn, THICK, Math.min(low(a), ta)), edge(b, sgn, THICK, Math.min(low(b), tb)), edge(b, sgn, THICK, tb), edge(a, sgn, THICK, ta), out, { kind, u0: a.s, u1: b.s });
          if (!roofed && Math.min(ya - a.y, yb - b.y) > 1.1 && rails) railing(edge(a, sgn, THICK / 2, ya), edge(b, sgn, THICK / 2, yb));
        }
        // (a wall's end towards a bank: the bank's cross section)
        for (const [p, S, O] of [[a, A, B], [b, B, A]]) if (!roofed && S.w && !O.w) {
          const q = [edge(p, sgn, 0, p.y), edge(p, sgn, S.w, crest(p, S)), edge(p, sgn, 0, crest(p, S)), edge(p, sgn, 0, crest(p, S))], d = V(b.x - a.x, 0, b.z - a.z);
          const us = [0, S.w, 0, 0];
          wall.quad(...q, d, { kind, us }); wall.quad(...q, d.clone().negate(), { kind, us });
        }
        // the collider, one for a straight stretch
        const y0 = Math.min(a.y, b.y) - 0.5, y1 = roofed ? Math.min(ya, yb) : Math.max(ya, yb) + (Math.max(ya - a.y, yb - b.y) > 1.1 ? RAIL : 0), mid = (p) => { const q = edge(p, sgn, THICK / 2, 0); return [q.x, q.z]; };
        const r = runs[sgn], d = [(b.x - a.x) / L, (b.z - a.z) / L];
        if (r && r.roofed === roofed && r.d[0] * d[0] + r.d[1] * d[1] > 0.9995 && r.n < 6) { r.b = mid(b); r.y0 = Math.min(r.y0, y0); r.y1 = roofed ? Math.min(r.y1, y1) : Math.max(r.y1, y1); r.n++; } else { flush(sgn); runs[sgn] = { a: mid(a), b: mid(b), y0, y1, d, roofed, n: 1 }; }
      }
      if (roofed) {
        const ca = a.y + leg.clear, cb = b.y + leg.clear;
        ground0.quad(edge(a, -1, 0, ca), edge(b, -1, 0, cb), edge(b, 1, 0, cb), edge(a, 1, 0, ca), DOWN, { colour: site.kind === 'rock' ? ROCK : CEILING });
        if (lid) wall.quad(edge(a, -1, THICK, ca + COVER), edge(b, -1, THICK, cb + COVER), edge(b, 1, THICK, cb + COVER), edge(a, 1, THICK, ca + COVER), UP, { kind: KIND.coping, u0: a.s, u1: b.s });
      }
    }
    flush(-1); flush(1);
    // the portals: the face over the mouth up to the ground, a railing on it
    if (roof) for (const s of roof) {
      const i = stations.findIndex((p) => Math.abs(p.s - s) < 1e-6), p = stations[i], q = stations[s === roof[0] ? i - 1 : i + 1];
      if (!p || !q || leg.noPortal || (leg.portals && !leg.portals.includes(roof.indexOf(s)))) continue;
      const d = V(q.x - p.x, 0, q.z - p.z).normalize(), y = p.y + leg.clear, back = (v) => v.clone().addScaledVector(d, -HEAD);
      const top = Math.max(y + COVER, ground(p.x, p.z) + CROWN, p.L.g + CROWN, p.R.g + CROWN), l = edge(p, -1, THICK, 0), r = edge(p, 1, THICK, 0), at = (v, h) => v.clone().setY(h);
      wall.quad(at(l, y), at(r, y), at(r, top), at(l, top), d, { kind, u0: 0, u1: 3 });
      wall.quad(at(l, top), at(r, top), back(at(r, top)), back(at(l, top)), UP, { kind: KIND.coping, u0: 0, u1: 3 });
      wall.quad(back(at(l, y)), back(at(r, y)), back(at(r, top)), back(at(l, top)), d.clone().negate(), { kind, u0: 0, u1: 3 });
      for (const v of [l, r]) wall.quad(at(v, y), back(at(v, y)), back(at(v, top)), at(v, top), V().subVectors(v, v === l ? r : l), { kind });
      wall.quad(at(l, y), at(r, y), back(at(r, y)), back(at(l, y)), DOWN, { kind });
      const m = d.clone().multiplyScalar(-HEAD / 2);
      if (rails) railing(at(l, top).add(m), at(r, top).add(m));
      colliders.push(upright([l.x + m.x, l.z + m.z], [r.x + m.x, r.z + m.z], HEAD, y + 0.02, top + (!rails ? 0 : RAIL)));
    }
    // where a ramp between banks comes out of the ground its end is closed up to the ground round it (a corner stood open to the sky there)
    for (const [p, q] of [[stations[0], stations[1]], [stations.at(-1), stations.at(-2)]]) {
      if (p.roofed || leg.steps || !(p.L.w || p.R.w)) continue;
      const into = V(q.x - p.x, 0, q.z - p.z), lo = p.half + p.L.w + 0.4, hi = p.half + p.R.w + 0.4, n = Math.ceil((lo + hi) / 0.3);
      const at = (k) => {
        const o = -lo + (k * (lo + hi)) / n, x = p.x + p.nx * o, z = p.z + p.nz * o, side = p[o < 0 ? 'L' : 'R'], w = side.w, up = crest(p, side) - p.y, out = Math.max(0, Math.abs(o) - p.half);
        const top = p.y + 0.025 + (out > w ? up - 0.12 * ((out - w) / 0.4) : up * (out / (w || 1)));
        return [V(x, top - 0.4, z), V(x, Math.max(top - 0.3, ground(x, z) + 0.01), z), V(x, top, z)];
      };
      for (let k = 0; k < n; k++) { const [a, b, e] = at(k), [c, d, f] = at(k + 1); bank.quad(a, c, d, b, into); bank.quad(a, c, f, e, into.clone().negate()); }
    }
    // the floor's open ends run on under the ground, no slit where the ground lies a hand lower at one side
    for (const [p, q, end] of [[stations[0], stations[1], 0], [stations.at(-1), stations.at(-2), 1]]) {
      if (p.roofed || leg.steps || (leg.closed || []).includes(end)) continue;
      const d = V(p.x - q.x, 0, p.z - q.z).normalize().multiplyScalar(0.7), l = edge(p, -1, 0, p.y + 0.025), r = edge(p, 1, 0, p.y + 0.025);
      (site.floor === 'grass' ? bank : floor).quad(l, r, r.clone().add(d).setY(p.y - 0.3), l.clone().add(d).setY(p.y - 0.3), UP, { colour: tone });
    }
    // a wall across an end that leads nowhere (`closed`)
    for (const end of leg.closed || []) {
      const p = end ? stations.at(-1) : stations[0], q = end ? stations.at(-2) : stations[1], d = V(q.x - p.x, 0, q.z - p.z).normalize(), top = p.roofed ? p.y + leg.clear : Math.max(p.L.g, p.R.g, ground(p.x, p.z)) + CROWN;
      const l = edge(p, -1, 0, 0), r = edge(p, 1, 0, 0);
      wall.quad(l.clone().setY(p.y - 0.2), r.clone().setY(p.y - 0.2), r.clone().setY(top), l.clone().setY(top), d, { kind, u0: 0, u1: 3 });
      if (!p.roofed && rails && top - p.y > 1.1) railing(l.clone().setY(top), r.clone().setY(top));
      colliders.push(upright([l.x, l.z], [r.x, r.z], 0.2, p.y - 0.5, top + (p.roofed ? 0 : RAIL)));
    }
    // a little roof over a flight: a slab falling a hand to the back on four steel posts (`canopy`)
    if (leg.canopy) {
      const p = stations[0], q = stations.at(-1), y = Math.max(p.L.g, q.L.g, p.y, q.y) + 2.5, k = (v, sgn, h) => edge(v, sgn, 0.35, h), low = [k(p, -1, y), k(q, -1, y), k(q, 1, y), k(p, 1, y)], high = low.map((v) => v.clone().setY(y + 0.16));
      plain.quad(...low, DOWN, { colour: CEILING }); plain.quad(...high, UP, { colour: STEEL });
      low.forEach((v, i) => { const j = (i + 1) % 4, m = low[j].clone().add(v).multiplyScalar(0.5).sub(low[0].clone().add(low[2]).multiplyScalar(0.5)).setY(0); plain.quad(v, low[j], high[j], high[i], m, { colour: STEEL }); });
      for (const [v, sgn] of [[p, -1], [p, 1], [q, -1], [q, 1]]) { const f = edge(v, sgn, 0.12, 0); plain.bar(f.clone().setY(ground(f.x, f.z)), f.clone().setY(y), 0.09, STEEL); }
    }
    if (roof && leg.lamps !== false) for (let s = roof[0] + 1.6; s < roof[1] - 0.6; s += leg.lamps || 4) {
      const i = stations.findIndex((p) => p.s >= s), a = stations[i - 1], b = stations[i]; if (!a) continue;
      const d = V(b.x - a.x, 0, b.z - a.z).normalize(), y = a.y + leg.clear - 0.05, c = V(a.x, y, a.z).lerp(V(b.x, b.y + leg.clear - 0.05, b.z), (s - a.s) / (b.s - a.s || 1)), n = V(-d.z, 0, d.x);
      const k = (u, v) => c.clone().addScaledVector(d, u * 0.55).addScaledVector(n, v * 0.07);
      light.quad(k(-1, -1), k(1, -1), k(1, 1), k(-1, 1), DOWN, { colour: [1, 1, 1] });
    }
  }
  return { wall, wallLit, plain, plainLit, floor, light, bank, colliders };
}

let mats = null;
export function subwayMaterials() {
  if (mats) return mats;
  const plain = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  plain.name = 'Subway floors and railings';
  const light = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0 });
  light.name = 'Subway lamps';
  light.colorNode = vec3(0.8, 0.8, 0.76);
  light.emissiveNode = vec3(1, 0.94, 0.82).mul(QUALITY.simpleMaterials ? 1.2 : 2.2);
  // the lamps' light on the faces about them, at night
  const lit = (m, colour) => { const c = m.clone(); c.name = `${m.name || 'Subway walls'}, lit`; c.emissiveNode = colour.mul(vec3(1, 0.94, 0.82)).mul(nightGlow()).mul(0.55); return c; };
  const wall = wallMaterial(), tone = attribute('color', 'vec3'), floor = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
  floor.name = 'Subway ramps'; floor.colorNode = tone; floor.roughnessNode = float(0.9);
  return (mats = { wall, wallLit: lit(wall, wall.colorNode), plain, plainLit: lit(plain, tone), floor: snowyStreet(floor, { cover: 0.8, top: true }), light });
}

const SEEN = 900; // m: how far off they show on a phone (they lie in the ground)

/** Builds them all into `scene`: { group, colliders } at world heights. `near` (js/near-parts.js, the phone): each only when the camera comes near */
export function buildSubways(scene, near = null) {
  const root = new THREE.Group(), M = subwayMaterials(), colliders = [];
  root.name = 'Subways';
  root.userData.terrain = 'absolute';
  const build = (laid) => {
    const F = siteFaces(laid), objects = [];
    for (const key of ['wall', 'wallLit', 'plain', 'plainLit', 'floor', 'light', 'bank']) {
      if (!F[key].p.length) continue;
      const mesh = new THREE.Mesh(F[key].geometry(key.startsWith('plain') || key === 'floor'), M[key]);
      mesh.name = `Subway ${laid.site.id} ${key}`;
      mesh.castShadow = key === 'wall' || key === 'plain'; mesh.receiveShadow = true;
      if (key === 'bank') drapeLikeTerrain(mesh);
      objects.push(mesh);
    }
    return { objects, colliders: F.colliders };
  };
  for (const laid of LAID) {
    if (near) {
      const { minX, maxX, minZ, maxZ } = laid;
      near.add({ name: `Subway ${laid.site.id}`, box: { minX, maxX, minZ, maxZ }, reach: SEEN, into: root, build: () => { const b = build(laid); liftColliders(b.colliders); return b; } });
      continue;
    }
    const b = build(laid);
    if (b.objects.length) root.add(...b.objects);
    colliders.push(...b.colliders);
  }
  scene.add(root);
  return { group: root, colliders };
}
export const laidSubways = () => LAID;

export { upright };
