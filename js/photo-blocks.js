import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { NO_BUILDING, SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { NEWER_THAN_SWISSBUILDINGS } from './buildings.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { QUALITY } from './quality.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, flatRoof, roomGlass, roomUV } from './building-kit.js';
import { BLOCK_SITES, BUILT_ELSEWHERE, DEMOLISHED, NOTHING_THERE, blockWalls, feetOf, offsetRing, onWall, outwardRing, pointInRing, topOver } from './photo-blocks-data.js';

// The larger flat-roofed houses built after photographs (js/photo-blocks-data.js): the two old sanatoria, the cantonal
// bank, the Davoserhof and the blocks of flats built since 2021. A house is a few volumes, each a ring with its roof; its
// walls carry rows of windows, open loggias or balconies storey by storey, all counted from its floor and left out where
// the ground or a lower roof before the wall covers them. One group per site, five to seven meshes each.

for (const site of Object.values(BLOCK_SITES)) {
  for (const h of site.houses) {
    if (h.exclude) excludeBuildings(h.exclude);
    for (const id of h.ids) { SURVEYED_FOOTPRINTS.set(id, []); NEWER_THAN_SWISSBUILDINGS.delete(id); }
    SURVEYED_FOOTPRINTS.set(h.ids[0], h.outlines || h.parts.filter((p) => !p.above).map((p) => p.ring));
  }
}
excludeBuildings(DEMOLISHED);
for (const id of NOTHING_THERE) { NO_BUILDING.add(id); SURVEYED_FOOTPRINTS.set(id, []); NEWER_THAN_SWISSBUILDINGS.delete(id); }
for (const id of BUILT_ELSEWHERE) NEWER_THAN_SWISSBUILDINGS.delete(id);

const at = (F, s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
// (`room`: where along the wall the middle of its window is, whose panes are lit together)
const sheet = (B, bucket, F, s0, s1, o, y0, y1, colour, room = (s0 + s1) / 2) => {
  if (s1 - s0 > 0.01 && y1 - y0 > 0.01) B.quad(bucket, at(F, s0, o, y0), at(F, s1, o, y0), at(F, s1, o, y1), at(F, s0, o, y1), bucket === 'glass' ? roomUV(...at(F, room, 0, y0)) : undefined, colour ? { colour } : {});
};

/** What covers a wall at s, `o` m before it: the ground or a lower volume's roof */
function coverAt(h, part, F, s, o = 0.5) {
  const [x, z] = onWall(F, s, o);
  return Math.max(groundHeight(x, z), topOver(h, part, x, z));
}

function windowAt(B, F, s, w, y0, y1, W, o = 0) {
  sheet(B, 'trim', F, s - w / 2 - 0.09, s + w / 2 + 0.09, o + 0.025, y0 - 0.09, y1 + 0.09, W.frame);
  if (W.surround) sheet(B, 'trim', F, s - w / 2 - 0.24, s + w / 2 + 0.24, o + 0.015, y0 - 0.24, y1 + 0.24, W.surround);
  const n = Math.max(1, W.panes || Math.round(w / 1.1)), p = w / n;
  for (let i = 0; i < n; i++) sheet(B, 'glass', F, s - w / 2 + i * p + 0.03, s - w / 2 + (i + 1) * p - 0.03, o + 0.045, y0, y1, undefined, s);
}

// A row of windows on every storey the ground leaves free
function windows(B, h, part, F, W, from, to, skip) {
  const n = Math.floor((to - from - 0.5) / W.step);
  if (n < 1) return;
  const s0 = (from + to) / 2 - ((n - 1) * W.step) / 2;
  for (let i = 0; i < n; i++) {
    const s = s0 + i * W.step, clear = coverAt(h, part, F, s);
    feetOf(part).forEach(({ y, k }) => {
      if ((W.floors && !W.floors.includes(k)) || y + W.lo < clear + 0.15 || skip?.(k, s)) return;
      windowAt(B, F, s, W.w, y + W.lo, y + W.hi, W);
    });
  }
}

// The storeys a stack of loggias has: those named, clear of the ground before it
function loggiaFeet(h, part, F, L) {
  const clear = Math.max(...[L.s0 + 0.2, (L.s0 + L.s1) / 2, L.s1 - 0.2].map((s) => coverAt(h, part, F, s, L.depth)));
  return feetOf(part).filter(({ y, k }) => (L.floors ? L.floors.includes(k) : true) && y > clear + (L.min ?? 1.2)).map((f) => f.y);
}

// Open loggias or balconies: slab, parapet and posts before the wall, French windows behind them
function loggia(B, h, part, F, L) {
  const s0 = L.s0 ?? 0, s1 = L.s1 ?? F.len, D = L.depth;
  const own = loggiaFeet(h, part, F, L);
  if (!own.length) return;
  const top = L.top ?? Math.min(part.top - 0.15, own[own.length - 1] + part.storey);
  for (const y of own) {
    B.box('trim', F, s0, s1, 0, D, y - 0.22, y, L.slab);
    if (L.back) sheet(B, 'trim', F, s0, s1, 0.012, y, y + part.storey - 0.22, L.back);
    const n = Math.max(1, Math.round((s1 - s0) / L.bay)), w = (s1 - s0) / n;
    for (let i = 0; i < n; i++) windowAt(B, F, s0 + (i + 0.5) * w, Math.min(L.win ?? 1.9, w - 0.5), y + 0.12, y + 2.25, { frame: L.frame, panes: 2 });
    if (L.rail) { // (upright bars: a panel one sees through, its rail)
      sheet(B, 'rail', F, s0, s1, D - 0.04, y, y + 0.98);
      for (const s of [s0 + 0.02, s1 - 0.02]) B.quad('rail', at(F, s, 0, y), at(F, s, D - 0.04, y), at(F, s, D - 0.04, y + 0.98), at(F, s, 0, y + 0.98));
      B.box('trim', F, s0, s1, D - 0.07, D, y + 0.98, y + 1.03, L.rail);
    } else {
      B.box('trim', F, s0, s1, D - 0.08, D, y - 0.02, y + (L.high ?? 0.98), L.parapet);
      for (const s of [s0, s1 - 0.08]) B.box('trim', F, s, s + 0.08, 0, D - 0.08, y, y + (L.high ?? 0.98), L.parapet);
    }
  }
  const step = L.posts ?? 0, n = step ? Math.max(1, Math.round((s1 - s0) / step)) : 1;
  if (L.post) for (let i = 0; i <= n; i++) {
    const s = Math.min(s1 - 0.11, Math.max(s0 + 0.11, s0 + ((s1 - s0) * i) / n)), foot = L.toGround ? coverAt(h, part, F, s, D) - 0.4 : own[0];
    B.box('trim', F, s - (L.thick ?? 0.1), s + (L.thick ?? 0.1), D - 0.22, D - 0.02, foot, top, L.post);
  }
  if (L.lid) B.box('trim', F, s0 - 0.1, s1 + 0.1, 0, D + 0.15, top, top + 0.25, L.lid);
}

// Bands of windows over panels, a hand before the wall, storey by storey
function ribbon(B, h, part, F, R) {
  const s0 = R.s0 < 0 ? F.len + R.s0 : R.s0, s1 = R.s1 <= 0 ? F.len + R.s1 : R.s1, n = Math.max(1, Math.round((s1 - s0) / 1.35)), w = (s1 - s0) / n;
  const clear = Math.max(...[s0 + 0.1, (s0 + s1) / 2, s1 - 0.1].map((s) => coverAt(h, part, F, s)));
  for (const { y, k } of feetOf(part)) {
    const lo = R.lo ?? 0.95, hi = R.hi ?? 2.6;
    if (!R.floors.includes(k) || y + lo < clear + 0.1) continue;
    B.box('trim', F, s0, s1, 0, 0.16, Math.max(y - 0.05, clear - 0.3), Math.min(part.top - 0.05, y + part.storey - 0.05), R.panel);
    for (let i = 0; i < n; i++) sheet(B, 'glass', F, s0 + i * w + 0.05, s0 + (i + 1) * w - 0.05, 0.175, y + lo, y + hi, undefined, s0 + (Math.floor(i / 3) * 3 + 1.5) * w);
  }
}

// A saddle roof along the longer side of the ring's box, its gables in the wall's colour
function gable(B, h, part) {
  const e = blockWalls(part).reduce((a, b) => (b.F.len > a.F.len ? b : a)).F, u = e.u, v = [-u[1], u[0]];
  const P = part.ring.map((q) => [q[0] * u[0] + q[1] * u[1], q[0] * v[0] + q[1] * v[1]]), lim = (k, f) => f(...P.map((p) => p[k]));
  const [a0, a1, c0, c1] = [lim(0, Math.min), lim(0, Math.max), lim(1, Math.min), lim(1, Math.max)], m = (c0 + c1) / 2, o = 0.7, slope = part.gable / ((c1 - c0) / 2);
  const W = (a, c, y) => [a * u[0] + c * v[0], y, a * u[1] + c * v[1]], y = part.top, colour = { ...h.style, ...part.style }.colour, edge = { colour: part.roof?.edge || [0.12, 0.1, 0.09] };
  const up = (bucket, p, opt) => { const n = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]); B.quad(bucket, ...(n > 0 ? p : [p[0], p[3], p[2], p[1]]), undefined, opt); };
  for (const c of [c0 - o, c1 + o]) {
    const p = [W(a0 - o, c, y - o * slope), W(a1 + o, c, y - o * slope), W(a1 + o, m, y + part.gable), W(a0 - o, m, y + part.gable)];
    up('roof', p.map((q) => [q[0], q[1] + 0.16, q[2]]), {});
    const under = p.map((q) => [q[0], q[1] - 0.02, q[2]]), n = (under[1][2] - under[0][2]) * (under[2][0] - under[0][0]) - (under[1][0] - under[0][0]) * (under[2][2] - under[0][2]);
    B.quad('trim', ...(n > 0 ? [under[0], under[3], under[2], under[1]] : under), undefined, edge);
    // (the boards along the eaves and the verges, seen from both sides)
    for (const [q, s] of [[0, 1], [1, 2], [3, 0]]) {
      const lo = [under[q], under[s]], hi = lo.map((g) => [g[0], g[1] + 0.18, g[2]]);
      B.quad('trim', lo[0], lo[1], hi[1], hi[0], undefined, edge); B.quad('trim', lo[1], lo[0], hi[0], hi[1], undefined, edge);
    }
  }
  for (const a of [a0, a1]) for (const t of [[W(a, c0, y), W(a, c1, y), W(a, m, y + part.gable)]]) { B.tri('trim', t[0], t[1], t[2], undefined, { colour }); B.tri('trim', t[1], t[0], t[2], undefined, { colour }); }
}

function volume(B, h, part) {
  const roof = part.roof || {}, out = roof.out ?? 0.15, thick = roof.thick ?? 0.3;
  for (const { F, i } of blockWalls(part)) {
    const [mx, mz] = onWall(F, F.len / 2, 0.3), under = Math.min(...[0.2, F.len / 2, F.len - 0.2].map((s) => topOver(h, part, ...onWall(F, s, 0.3))));
    if (under >= part.top - 0.05) continue; // (inside a higher volume)
    const style = { ...h.style, ...part.style, ...part.walls?.[i] };
    const foot = part.above ? part.floor - 0.4 : Math.max(Math.min(groundHeight(...onWall(F, 0, 0.3)), groundHeight(...onWall(F, F.len, 0.3)), groundHeight(mx, mz)) - 1.2, under - 0.3);
    sheet(B, 'trim', F, 0, F.len, 0, foot, part.top, style.colour);
    if (style.plinth) {
      const n = Math.max(1, Math.ceil(F.len / 5));
      for (let k = 0; k < n; k++) {
        const a = (F.len * k) / n, b = (F.len * (k + 1)) / n, [ga, gb] = [a, b].map((s) => coverAt(h, part, F, s) + style.plinth[0]);
        if (Math.max(ga, gb) < part.top - 0.5) B.quad('trim', at(F, a, 0.03, foot), at(F, b, 0.03, foot), at(F, b, 0.03, gb), at(F, a, 0.03, ga), undefined, { colour: style.plinth[1] });
      }
    }
    for (const [y0, y1, colour, s0 = 0, s1 = F.len, o = 0.01] of style.bands || []) sheet(B, 'trim', F, s0 < 0 ? F.len + s0 : s0, s1 <= 0 ? F.len + s1 : s1, o, Math.max(y0, foot), Math.min(y1, part.top), colour);
    if (F.len < 1.2) continue;
    const L = [style.loggia || []].flat().map((l) => ({ ...l, s0: l.s0 === undefined ? 0 : l.s0 < 0 ? F.len + l.s0 : l.s0, s1: l.s1 === undefined ? F.len : l.s1 <= 0 ? F.len + l.s1 : l.s1 }));
    const strips = (style.ribbons || []).map((q) => ({ ...q, s0: q.s0 < 0 ? F.len + q.s0 : q.s0, s1: q.s1 <= 0 ? F.len + q.s1 : q.s1 }));
    const own = L.map((l) => loggiaFeet(h, part, F, l)), ys = new Map(feetOf(part).map((f) => [f.k, f.y])), over = (l, s) => s > l.s0 - 0.8 && s < l.s1 + 0.8;
    const taken = (k, s) => L.some((l, n) => over(l, s) && own[n].includes(ys.get(k))) || strips.some((l) => over(l, s) && l.floors.includes(k));
    if (style.win) windows(B, h, part, F, style.win, 0, F.len, taken);
    for (const l of L) loggia(B, h, part, F, l);
    for (const q of style.ribbons || []) ribbon(B, h, part, F, q);
    for (const d of style.doors || []) {
      const y = coverAt(h, part, F, d.s) + 0.05;
      B.box('trim', F, d.s - d.w / 2 - 0.12, d.s + d.w / 2 + 0.12, 0, 0.07, y - 0.3, y + d.h + 0.12, d.frame || [0.1, 0.1, 0.1]);
      sheet(B, d.colour ? 'trim' : 'glass', F, d.s - d.w / 2, d.s + d.w / 2, 0.085, y, y + d.h, d.colour);
      if (d.canopy) B.box('trim', F, d.s - d.w / 2 - 0.6, d.s + d.w / 2 + 0.6, 0, d.canopy, y + d.h + 0.35, y + d.h + 0.5, roof.edge || [0.4, 0.4, 0.39]);
    }
    for (const t of style.letters || []) B.decal(F, t.s - t.w / 2, t.s + t.w / 2, t.o ?? 0.12, t.y0, t.y1, t.key);
  }
  if (part.gable) return gable(B, h, part);
  // the roof: its edge round the overhang, the soffit under it, the lid
  const R = outwardRing(part.ring), O = offsetRing(part.ring, out), y1 = part.top + (roof.up ?? 0.05), y0 = y1 - thick;
  for (let i = 0; i < R.length; i++) {
    const j = (i + 1) % R.length, a = O[i], b = O[j], edge = { colour: roof.edge || [0.42, 0.42, 0.4] };
    if (topOver(h, part, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2) >= y1) continue;
    B.quad('trim', [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], undefined, edge);
    if (out > 0.2) B.quad('trim', [R[i][0], y0, R[i][1]], [R[j][0], y0, R[j][1]], [b[0], y0, b[1]], [a[0], y0, a[1]], undefined, { colour: roof.soffit || roof.edge || [0.42, 0.42, 0.4] });
  }
  flatRoof(B, O, y1, { bucket: roof.green ? 'green' : 'roof' });
  if (roof.solar) solar(B, h, part, O, y1);
}

// Rows of solar panels, tilted to the south, clear of the roof's edge
function solar(B, h, part, ring, y) {
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  for (let z = Math.min(...zs) + 1.4; z < Math.max(...zs) - 2; z += 2.1) for (let x = Math.min(...xs) + 1; x < Math.max(...xs) - 3.4; x += 3.5) {
    const c = [[x, z], [x + 3.3, z], [x + 3.3, z + 1.3], [x, z + 1.3]];
    if (!c.every(([a, b]) => pointInRing(ring, a, b) && topOver(h, part, a, b) < y)) continue;
    B.quad('trim', [x, y + 0.12, z + 1.3], [x + 3.3, y + 0.12, z + 1.3], [x + 3.3, y + 0.42, z], [x, y + 0.42, z], undefined, { colour: [0.022, 0.028, 0.05] });
  }
}

/** Builds one site's houses into `scene`: { group, colliders } (the player's walls stand on the outlines) */
function buildBlocks(key, scene) {
  const site = BLOCK_SITES[key], root = new THREE.Group();
  root.name = site.name;
  root.userData.terrain = 'absolute';
  const A = site.atlas, B = new Builder({ name: site.name, ...(A ? { atlas: A.cells, atlasSize: A.size } : {}) });
  for (const h of site.houses) for (const p of h.parts) volume(B, h, p);
  const M = {
    roof: SIMPLE_SKINS.snowRoof(site.roof || [0.27, 0.27, 0.26], 0.95),
    trim: SIMPLE_SKINS.plain([1, 1, 1], 0.88, 0, { vertexColors: true }),
    glass: !QUALITY.simpleMaterials ? roomGlass(site.glass || [0.05, 0.062, 0.075]) : SIMPLE_SKINS.glow(site.glass || [0.05, 0.062, 0.075], 0.12, 0.5, [1.0, 0.82, 0.58], 0.28),
    green: SIMPLE_SKINS.snowRoof([0.12, 0.15, 0.06], 0.95),
    rail: SIMPLE_SKINS.plain([0.33, 0.34, 0.34], 0.7, 0.2, { transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })
  };
  if (A) {
    const { canvas, cell, g } = atlasCanvas(A.size, A.cells);
    for (const [name, t] of Object.entries(A.text)) cell(name, (w, y) => {
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = t.ink; g.font = t.font;
      g.fillText(t.say, w / 2, y / 2 + 4, w - 16);
    });
    M.decal = decalMaterial(canvasTexture(canvas));
  }
  root.add(...B.meshes(M));
  scene.add(root);
  return { group: root, colliders: [] };
}
export const buildKlinikTsh = (scene) => buildBlocks('tsh', scene);
export const buildValbella = (scene) => buildBlocks('valbella', scene);
export const buildGkb = (scene) => buildBlocks('gkb', scene);
export const buildDavoserhof = (scene) => buildBlocks('davoserhof', scene);
export const buildCasaAlberti = (scene) => buildBlocks('alberti', scene);
export const buildNeubautenPlatz = (scene) => buildBlocks('platz', scene);
export const buildNeubautenDorf = (scene) => buildBlocks('dorf', scene);
export const buildNeubautenOst = (scene) => buildBlocks('ost', scene);
export const buildWerkhoefe = (scene) => buildBlocks('werk', scene);
