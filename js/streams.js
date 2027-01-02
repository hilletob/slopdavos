import * as THREE from 'three/webgpu';
import { attribute, float, floor, fract, mix, mx_noise_float, mx_worley_noise_vec2, positionView, positionWorld, sin, smoothstep, time, uv, vec2, vec3 } from 'three/tsl';
import { STREAMS } from './streams-data.js';
import { FOOTBRIDGES, TERRAIN, bankHeight, fitLine, groundHeight, streamAt } from './terrain.js';
import { CULVERT_IN, CULVERT_OUT, WALL_L, WALL_R, quadsAbove, profileAt, subtractQuads } from './channels.js';
import { bumpedNormal } from './groom-map.js';
import { winter, snowAltitude } from './season.js';
import { QUALITY, segmentInWorld, WORLD } from './quality.js';

// The streams of Davos (js/streams-data.js, tools/fetch-streams.mjs: OSM waterways), in two ways:
//
// The Landwasser, Flüelabach, Dischmabach and Sertigbach and the torrents through the villages lie in channels cut into
// the terrain (js/channels.js, TERRAIN.channels, tools/build-channels.mjs from swisstopo's 2 m model): the ground module
// draws the bed and the grass of the banks; here is the water in it, level across and 0.2 to 0.45 m deep, the stones
// along its edges (block stone up to half a metre over the water, a wall of masonry where the bank is one) and the
// concrete heads where a torrent goes under a street.
//
// The rest, the side creeks and ditches, is a ribbon of water in the lowest line of the ground, narrower than mapped
// (the maps' widths are of the bed), level across so that it never climbs a side: the uphill edge dips under the
// meadow, the downhill one stays on it, between two strips of wet gravel the grass grows into.
//
// The ripples run downstream at a speed set by the slope, and the steep stretches (over ~8%) and the steps in the bed
// foam white. In winter (season.js) the stones and banks lie under snow, ice creeps in from the edges and the open water
// narrows and darkens (the more so higher up); the small creeks and ditches (under SMALL m wide) lie snowed under, out
// of sight, and only the Landwasser and the larger streams of the side valleys stay open.

const SMALL = 3; // streams narrower than this (m) are snowed under in winter

const CREEK_STEP = 6; // metres between a creek's cross-sections at most (and one wherever it crosses into the ground's next triangle)
const CREEK_WIDTH = 0.55; // a creek's water, as a share of its mapped width
const LIFT = 0.07; // the water over the ground
const CELL = 800; // the ribbons are cut into square cells of this size, culled by the view
const MIN_PX = 1; // a strip is drawn as long as it stays about this many pixels wide
const STONES_BEYOND = 1500; // m: the stones reach this far beyond the detailed part of the valley (a phone's, js/quality.js worldRadius); the water lies in its channels everywhere
const STONE_LIFT = 0.045; // the stones over the bank the terrain draws

/** The slope of the water at each of the points { y, s } (m along): the drop downstream per metre over ±`reach` m */
function slopes(points, reach) {
  for (let i = 0; i < points.length; i++) {
    let j0 = i, j1 = i;
    while (j0 > 0 && points[i].s - points[j0].s < reach) j0--;
    while (j1 < points.length - 1 && points[j1].s - points[i].s < reach) j1++;
    points[i].slope = Math.max(0, (points[j0].y - points[j1].y) / Math.max(1, points[j1].s - points[j0].s));
  }
}

// A list of triangles facing up on shared corners, [x, z, y, …the values of `names`, in their order]; `size`: per triangle
const list = (names) => ({ names, corners: [], index: [], size: [] });
function addTriangle(out, a, b, c, size) {
  const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
  if (Math.abs(up) < 1e-6) return;
  for (const v of up > 0 ? [a, b, c] : [a, c, b]) {
    if (v.id === undefined) { v.id = out.corners.length; out.corners.push(v); } // (a corner belongs to one list)
    out.index.push(v.id);
  }
  out.size.push(size);
}

// --- The channels' water and stones --------------------------------------------------------------------------------------
// Water: uv (0 … 1 from edge to edge at the waterline, m along), aFlow (slope, m wide). Stones: normal, uv (m up the bank from its foot,
// m along), aSide (1 a wall, 0 loose stones; 0 … 1 fading out into the grass; m over the water)
function* channelWater(o, water, stones) {
  const c = TERRAIN.channels.list[o], points = [];
  for (let i = 0, s = 0; i < c.n; i++) { if (i) s += Math.hypot(c.x[i] - c.x[i - 1], c.z[i] - c.z[i - 1]); points.push({ s, y: c.bed[i] + c.depth[i] }); }
  slopes(points, 12);
  for (let i = 1; i < c.n; i++) { const d = (points[i - 1].y - points[i].y) / Math.max(0.5, points[i].s - points[i - 1].s); for (const p of [points[i - 1], points[i]]) p.slope = Math.max(p.slope, d * 0.9); }
  // (each section's row of corners across: the water's two, the stones' four a side)
  const row = (i) => {
    const P = profileAt(TERRAIN, o, i, bankHeight), { s, y, slope } = points[i], at = (d, h, ...v) => [c.x[i] + c.nx[i] * d, c.z[i] + c.nz[i] * d, h, ...v];
    const edge = (f, k, h) => f + (k - f) * Math.min(1, c.depth[i] / Math.max(0.05, h)), el = edge(c.fl[i], c.kl[i], c.hl[i]), er = edge(c.fr[i], c.kr[i], c.hr[i]), w = el + er, over = 0.22;
    const W = [at(-el - over, y, -over / w, s, slope, w), at(er + over, y, 1 + over / w, s, slope, w)];
    const side = (sg, foot, knee, rim, hk, top, wall) => {
      const reach = wall ? rim - 0.02 : Math.min(rim, knee + Math.min(0.7, 0.2 * (rim - knee) + 0.15)), kneeY = Math.min(c.bed[i] + hk, top), topY = kneeY + (top - kneeY) * ((reach - knee) / Math.max(0.01, rim - knee));
      const normal = (d0, h0, d1, h1) => { const g = Math.min(8, Math.max(0, (h1 - h0) / Math.max(0.02, d1 - d0))), l = Math.hypot(g, 1); return [(-g * sg * c.nx[i]) / l, 1 / l, (-g * sg * c.nz[i]) / l]; };
      const n1 = normal(foot, c.bed[i], knee, kneeY), n2 = normal(knee, kneeY, reach, topY), nk = n1.map((v, q) => (v + n2[q]) / 2);
      // (bare to the knee where the bank is steep; in a gentle grass slope the blocks lie at the water only)
      const steep = Math.min(1, Math.max(0, ((top - kneeY) / Math.max(0.3, rim - knee) - 0.3) / 0.4)), fade = 0.6 - 0.32 * steep;
      const s1 = Math.hypot(knee - foot, kneeY - c.bed[i]), middle = (c.fr[i] - c.fl[i]) / 2 * sg, v = (d, h, n, t, m) => at(sg * d, h + STONE_LIFT, ...n, m, s, wall ? 1 : 0, t, h - y);
      return [v(middle, c.bed[i], [0, 1, 0], 0, middle - foot), v(foot, c.bed[i], [0, 1, 0], 0, 0), v(knee, kneeY, nk, wall ? 0 : fade, s1), v(reach, topY, n2, 1, s1 + Math.hypot(reach - knee, topY - kneeY))];
    };
    // (a side's corners as stones and, where it is one, as a wall)
    const L = (wall) => side(-1, c.fl[i], c.kl[i], c.rl[i], c.hl[i], P[0][2], wall), R = (wall) => side(1, c.fr[i], c.kr[i], c.rr[i], c.hr[i], P[5][2], wall);
    return { W, w, L: [L(false), c.marks[i] & WALL_L ? L(true) : null], R: [R(false), c.marks[i] & WALL_R ? R(true) : null] };
  };
  let a = null;
  for (let i = 0; i + 1 < c.n; i++) {
    if (i % 24 === 23) yield; // (the Landwasser has hundreds of sections)
    const dressed = segmentInWorld(c.x[i], c.z[i], c.x[i + 1], c.z[i + 1], STONES_BEYOND);
    a = a || row(i);
    const b = row(i + 1), above = quadsAbove(TERRAIN, o, i);
    const quad = (out, p, q, r, t, size) => {
      for (const tri of [[p, q, r], [q, t, r]]) for (const poly of above.length ? subtractQuads([tri], above) : [tri]) for (let k = 2; k < poly.length; k++) addTriangle(out, poly[0], poly[k - 1], poly[k], size);
    };
    quad(water, a.W[0], a.W[1], b.W[0], b.W[1], a.w);
    // (a wall from one section to the next only where both have it: it ends square, no wedge of it in the grass)
    if (dressed) for (const s of ['L', 'R']) {
      const wall = a[s][1] && b[s][1] ? 1 : 0, p = a[s][wall], q = b[s][wall];
      for (let k = 0; k < 3; k++) {
        if (!wall || k < 2) { quad(stones, p[k], p[k + 1], q[k], q[k + 1], 1.5); continue; }
        // (a wall's top on the ground behind it, which goes up and down between two sections)
        let low = p[2], top = p[3];
        for (const t of [0.2, 0.4, 0.6, 0.8, 1]) {
          const mix = (v, w) => v.map((e, m) => e + (w[m] - e) * t), l = t === 1 ? q[2] : mix(p[2], q[2]), h = t === 1 ? q[3] : mix(p[3], q[3]);
          if (t < 1) { const y = bankHeight(h[0], h[1]) + STONE_LIFT; h[9] += y - h[2]; h[6] += y - h[2]; h[2] = y; }
          quad(stones, low, top, l, h, 1.5);
          low = l; top = h;
        }
      }
    }
    a = b;
  }
}

// The concrete heads where a channel goes underground: a wall across it a little before the terrain's own end, its top a
// hand over the ground, the mouth of the culvert dark in it. Boxes as [centre x, z, half widths along and across, from, to]
function culvertHeads(solids, mouths) {
  TERRAIN.channels.list.forEach((c, o) => {
    for (const [flag, i, dir] of [[CULVERT_IN, 0, 1], [CULVERT_OUT, c.n - 1, -1]]) {
      if (!(c.flags & flag) || !segmentInWorld(c.x[i], c.z[i], c.x[i], c.z[i], 0)) continue;
      const P = profileAt(TERRAIN, o, i, bankHeight), tx = c.nz[i] * dir, tz = -c.nx[i] * dir; // (into the channel)
      const top = Math.max(P[0][2], P[5][2]) + 0.15, bed = c.bed[i], mid = (c.rr[i] - c.rl[i]) / 2, half = (c.rr[i] + c.rl[i]) / 2 + 0.2;
      const box = (out, a, h, d0, d1, y0, y1) => {
        const g = new THREE.BoxGeometry(h * 2, y1 - y0, d1 - d0);
        // (x across, z along the stream)
        const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(c.nx[i], 0, c.nz[i]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-c.nz[i], 0, c.nx[i]).multiplyScalar(-1));
        if (m.determinant() < 0) m.scale(new THREE.Vector3(1, 1, -1));
        const s = (d0 + d1) / 2;
        m.setPosition(c.x[i] + c.nx[i] * a + tx * s, (y0 + y1) / 2, c.z[i] + c.nz[i] * a + tz * s);
        const q = g.applyMatrix4(m).toNonIndexed();
        out.push(q);
      };
      box(solids, mid, half, -0.15, 0.22, bed - 0.3, top);
      box(solids, mid, half + 0.08, -0.2, 0.3, top, top + 0.16);
      const w = Math.min(c.fl[i], c.fr[i]) + 0.1, high = Math.max(0.45, Math.min(1.7, top - bed - 0.4));
      box(mouths, (c.fr[i] - c.fl[i]) / 2, w, 0.1, 0.24, bed - 0.2, bed + high);
    }
  });
}

// The footbridges of the cross-country trails (js/terrain.js FOOTBRIDGES): two beams, planks across them, a handrail each side
function footbridges(out) {
  for (const b of FOOTBRIDGES) {
    if (!segmentInWorld(b.ax, b.az, b.bx, b.bz, 0)) continue;
    const dx = b.bx - b.ax, dz = b.bz - b.az, L = Math.hypot(dx, dz), slope = new THREE.Vector3(dx, b.yb - b.ya, dz).normalize(), across = new THREE.Vector3(-dz / L, 0, dx / L), up = new THREE.Vector3().crossVectors(across, slope);
    const frame = new THREE.Matrix4().makeBasis(slope, up, across).setPosition((b.ax + b.bx) / 2, (b.ya + b.yb) / 2, (b.az + b.bz) / 2);
    const box = (x, y, z, w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); out.push(g.applyMatrix4(frame).toNonIndexed()); };
    box(0, -0.05, 0, L, 0.08, b.half * 2);
    for (const s of [-1, 1]) {
      box(0, -0.24, s * (b.half - 0.45), L, 0.3, 0.22);
      box(0, 1, s * (b.half - 0.06), L - 0.4, 0.09, 0.09); box(0, 0.52, s * (b.half - 0.06), L - 0.4, 0.06, 0.05);
      const n = Math.max(1, Math.round((L - 0.5) / 2));
      for (let i = 0; i <= n; i++) box(-L / 2 + 0.25 + ((L - 0.5) * i) / n, 0.45, s * (b.half - 0.06), 0.1, 1.05, 0.1);
    }
  }
}

// --- The creeks on the ground ----------------------------------------------------------------------------------------------
/** The stretches of stream `s` that have no channel: point lists [{ x, z }, …] */
export function openStretches(s) {
  const line = fitLine(s.pts), flat = [], dense = [];
  for (let i = 0; i < line.length; i += 2) flat.push({ x: line[i], z: line[i + 1] });
  for (let i = 0; i < flat.length; i++) {
    const a = flat[i - 1], b = flat[i];
    if (a) { const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(L / CREEK_STEP)); for (let k = 1; k < n; k++) dense.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }); if (L < 0.4 && i < flat.length - 1) continue; }
    dense.push({ x: b.x, z: b.z });
  }
  if (!TERRAIN.channels) return [dense];
  const cut = dense.map((p) => !!(streamAt(p.x, p.z) || [[4, 0], [-4, 0], [0, 4], [0, -4]].some(([x, z]) => streamAt(p.x + x, p.z + z)))), out = [];
  for (let i = 0; i < dense.length; i++) {
    if (cut[i]) continue;
    let j = i, L = 0;
    while (j + 1 < dense.length && !cut[j + 1]) { j++; L += Math.hypot(dense[j].x - dense[j - 1].x, dense[j].z - dense[j - 1].z); }
    // (a short gap between two channels: a culvert, or a trifle)
    if (j > i && !(L < 45 && i > 0 && j < dense.length - 1) && L > 6) out.push(dense.slice(Math.max(0, i - 1), j + 2));
    i = j;
  }
  return out;
}

// A creek: water uv (0 … 1 across, m along), aFlow (slope, m wide); banks uv (0 at the water, 1 outside; m along)
function creek(line, width, out, bankOut) {
  if (line.length < 2) return;
  // Into the lowest line of the ground near by, smoothed so that it does not jump
  const across = (l) => l.map((_, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [-(b.z - a.z) / d, (b.x - a.x) / d]; });
  const M = across(line), last = line.length - 1, half = Math.max(0.25, (width * CREEK_WIDTH) / 2);
  const off = line.map((p, i) => { let lo = Infinity, at = 0; for (let d = -2; d <= 2; d += 0.5) { const h = groundHeight(p.x + M[i][0] * d, p.z + M[i][1] * d) + Math.abs(d) * 0.02; if (h < lo) { lo = h; at = d; } } return at; });
  // (eased along ~20 m, its corners rounded, and a point again wherever it crosses into the ground's next triangle: no
  // bulge of the ground between two)
  const ease = (a, reach) => a.map((v, i) => { let sum = 0, w = 0; for (let k = Math.max(0, i - reach); k <= Math.min(last, i + reach); k++) { const g = reach + 1 - Math.abs(k - i); sum += a[k] * g; w += g; } return i === 0 || i === last ? v : sum / w; });
  const O = ease(off, 4), X = ease(line.map((p, i) => p.x + M[i][0] * O[i]), 1), Z = ease(line.map((p, i) => p.z + M[i][1] * O[i]), 1);
  const moved = fitLine(X.flatMap((x, i) => [x, Z[i]])), pts = [];
  for (let i = 0; i < moved.length; i += 2) { const q = pts.at(-1); if (!q || Math.hypot(moved[i] - q.x, moved[i + 1] - q.z) > 0.15) pts.push({ x: moved[i], z: moved[i + 1] }); }
  const n = pts.length, N = across(pts);
  if (n < 2) return;
  let s = 0;
  pts.forEach((p, i) => { if (i) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z); p.s = s; p.y = groundHeight(p.x, p.z) + LIFT; });
  slopes(pts, 12);
  // Kept: the corners of the line, and where the ground bends by more than a few centimetres
  const keep = new Uint8Array(n);
  const refine = (i, j) => {
    let worst = 0, at = -1;
    for (let k = i + 1; k < j; k++) {
      const f = (pts[k].s - pts[i].s) / (pts[j].s - pts[i].s || 1), e = Math.max(Math.abs(pts[k].y - pts[i].y - (pts[j].y - pts[i].y) * f) / 0.035, Math.hypot(pts[k].x - pts[i].x - (pts[j].x - pts[i].x) * f, pts[k].z - pts[i].z - (pts[j].z - pts[i].z) * f) / 0.3);
      if (e > worst) { worst = e; at = k; }
    }
    if (worst > 1 || (at > 0 && pts[j].s - pts[i].s > 20)) { keep[at] = 1; refine(i, at); refine(at, j); }
  };
  keep[0] = keep[n - 1] = 1;
  refine(0, n - 1);
  const w = half * 0.6 + 0.45;
  let a = null;
  for (let i = 0; i < n; i++) {
    if (!keep[i]) continue;
    const p = pts[i], at = (r) => { const x = p.x + N[i][0] * r, z = p.z + N[i][1] * r; return [x, z, groundHeight(x, z)]; };
    // (level across in the hollow; where the ground falls to one side the water leans with it, never more)
    const W = [at(-half), at(half)], fall = Math.max(0, p.y - LIFT - Math.min(W[0][2], W[1][2]));
    for (const e of W) e[2] = Math.min(e[2] + LIFT, p.y + fall);
    const b = { W: W.map((e, q) => [...e, q, p.s, p.slope, half * 2]), B: [-1, 1].map((sg) => [0, 1].map((q) => { const e = at((q ? half + w : half * 0.6) * sg); e[2] += 0.03; return [...e, q, p.s]; })) };
    if (a) {
      const quad = (o, p0, p1, q0, q1, size) => { addTriangle(o, p0, p1, q0, size); addTriangle(o, p1, q1, q0, size); };
      quad(out, a.W[0], a.W[1], b.W[0], b.W[1], half * 2);
      if (bankOut) for (const e of [0, 1]) quad(bankOut, a.B[e][0], a.B[e][1], b.B[e][0], b.B[e][1], w);
    }
    a = b;
  }
}

// Running water: dark and clear in the deep middle, lighter over the shallow edges, ripples drifting downstream,
// white foam on the steep stretches; transparent at the edges. Winter: ice and snow in from the edges, darker water;
// `small`: snowed under, gone.
function createStreamMaterial({ small = false } = {}) {
  // (physical: its specular can be turned down — a shallow stream over stones mirrors much less sky than a lake)
  // (the standard material on the mobile profile: the physical one's much larger shader, with the clustered lights,
  // was where iOS Safari's GPU process gave up compiling)
  const Material = QUALITY.mobile ? THREE.MeshStandardNodeMaterial : THREE.MeshPhysicalNodeMaterial;
  const m = new Material({ transparent: true, depthWrite: false, roughness: 0.2, metalness: 0 });
  const across = uv().x, along = uv().y, slope = attribute('aFlow', 'vec2').x, offset = across.sub(0.5).mul(attribute('aFlow', 'vec2').y); // (m from mid-stream)
  const speed = slope.mul(18).add(0.35).min(3.2);
  const run = along.sub(time.mul(speed));
  const ripple = mx_noise_float(vec3(offset.mul(0.6), run.mul(0.55), time.mul(0.3))).mul(0.5).add(0.5);
  const fine = mx_noise_float(vec3(offset.mul(2.6), run.mul(1.5), time.mul(0.8))).mul(0.5).add(0.5);
  const centre = float(1).sub(across.sub(0.5).abs().mul(2)); // 1 mid-stream, 0 at the banks
  const deep = vec3(0.006, 0.02, 0.02), shallow = vec3(0.045, 0.055, 0.04);
  let colour = mix(shallow, deep, smoothstep(0.1, 0.8, centre));
  colour = colour.add(vec3(0.05, 0.07, 0.08).mul(ripple.mul(fine)));
  // Foam: on the steep stretches, torn into streaks along the flow round standing waves that stay where they are; at the
  // edges first, and a thin line of it here and there at any slope
  const steep = smoothstep(0.035, 0.2, slope);
  const waves = mx_noise_float(vec3(offset.mul(0.9), along.mul(0.9), time.mul(0.25))).mul(0.5).add(0.5);
  const streaks = mx_noise_float(vec3(offset.mul(5.5), run.mul(0.9), 0.5)).mul(0.5).add(0.5);
  const spray = mx_noise_float(vec3(offset.mul(9), run.mul(4), time)).mul(0.5).add(0.5);
  const torn = streaks.mul(0.5).add(waves.mul(0.4)).add(spray.mul(0.25)).add(float(1).sub(centre).mul(0.1));
  const foam = smoothstep(float(0.98).sub(steep.mul(0.47)), float(1.18).sub(steep.mul(0.36)), torn).mul(steep.mul(0.7).add(0.12).min(0.8)).mul(smoothstep(0.4, 3, attribute('aFlow', 'vec2').y).mul(0.4).add(0.6)); // (less of it on a creek)
  colour = mix(colour, vec3(0.72, 0.77, 0.79), foam);
  // Winter: ice and snow in from the edges, the open water darker
  const ice = winter.mul(smoothstep(0.62, 0.3, centre.add(fine.mul(0.12)).sub(snowAltitude().mul(0.18))));
  colour = mix(colour.mul(float(1).sub(winter.mul(0.35))), mix(vec3(0.62, 0.68, 0.76), vec3(0.85, 0.88, 0.93), fine), ice);
  m.colorNode = colour;
  // (rough enough not to mirror the whole sky: a shallow, broken mountain stream)
  m.roughnessNode = mix(mix(float(0.16).add(ripple.mul(0.1)), float(0.6), foam), float(0.45), ice);
  if (!QUALITY.mobile) m.specularIntensityNode = mix(float(0.22), float(0.6), foam.max(ice));
  m.opacityNode = smoothstep(0.0, 0.18, centre).mul(mix(float(0.88), float(1), foam.max(ice)));
  if (small) {
    // (a creek: no edge of its own, it runs out raggedly between the stones and the grass, dark where it is shallow)
    const ragged = mx_noise_float(vec3(offset.mul(3.2), along.mul(1.3), 2)).mul(0.5).add(0.5), torn2 = mx_noise_float(vec3(offset.mul(8), along.mul(4.5), 4)).mul(0.5).add(0.5);
    const inside = smoothstep(0.22, 0.6, centre.add(ragged.mul(0.6)).add(torn2.mul(0.3)).sub(0.42));
    m.colorNode = mix(vec3(0.02, 0.024, 0.018), colour, inside);
    m.opacityNode = smoothstep(0.0, 0.3, centre.add(ragged.mul(0.5)).add(torn2.mul(0.25)).sub(0.36)).mul(0.92).mul(float(1).sub(winter));
  }
  return m;
}

// The stones along a channel: rough blocks laid in the bank, wet and dark at the waterline, the grass growing in between
// them from above; a wall (`aSide.x`) of squared stone in courses up to the bank's top. Snow on them in winter.
function createStoneMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const along = uv().y, side = attribute('aSide', 'vec3'), wall = side.x, out = side.y, above = side.z;
  const grit = mx_noise_float(positionWorld.mul(vec3(7, 9, 7))).mul(0.5).add(0.5);
  const p = vec2(along, uv().x);
  // (blocks of 0.3 to 0.9 m, bent out of the regular, each of its own tone from grey to brown, lit on its crown; the
  // joints narrow and shaded, not drawn, and gone with the distance; smaller stones and earth between them)
  const far = smoothstep(12, 60, positionView.z.negate());
  let crown, joint, tone;
  const warp = vec2(mx_noise_float(vec3(p.mul(1.3), 1)), mx_noise_float(vec3(p.mul(1.3), 5))).mul(0.55);
  if (QUALITY.simpleMaterials) {
    const lumps = mx_noise_float(vec3(p.mul(3.4).add(warp), 3)).mul(0.5).add(0.5);
    crown = lumps; joint = smoothstep(0.25, 0.5, lumps); tone = mx_noise_float(vec3(p.mul(1.7), 11)).mul(0.5).add(0.5);
  } else {
    const cells = mx_worley_noise_vec2(p.mul(vec2(2.3, 2.8)).add(warp)), small = mx_worley_noise_vec2(p.mul(vec2(5.7, 6.6)).add(warp.mul(2)));
    const gap = cells.y.sub(cells.x), pebble = small.y.sub(small.x), mixed = smoothstep(0.35, 0.65, mx_noise_float(vec3(p.mul(0.7), 13)).mul(0.5).add(0.5)); // (stretches of big blocks and of small ones)
    const body = mix(smoothstep(0, 0.38, gap), smoothstep(0, 0.32, pebble), mixed.mul(0.8));
    crown = float(1).sub(mix(cells.x, small.x, mixed).mul(0.9)).clamp(0, 1);
    joint = body.max(smoothstep(0, 0.4, pebble).mul(0.6));
    tone = mx_noise_float(vec3(p.mul(vec2(1.9, 2.3)).add(warp), 7)).mul(0.75).add(0.5);
    // (rounded blocks: the light falls on them as on their crowns)
    const height = body.mul(0.12).add(pebble.min(0.4).mul(0.05)).add(grit.mul(0.02)).mul(float(1).sub(wall)).mul(smoothstep(60, 15, positionView.z.negate()));
    m.normalNode = bumpedNormal(height);
  }
  const stone = mix(mix(vec3(0.098, 0.09, 0.078), vec3(0.17, 0.165, 0.152), tone.clamp(0, 1)), vec3(0.155, 0.128, 0.098), smoothstep(0.62, 0.85, fract(tone.mul(3.7))).mul(0.6));
  // (earth, moss and shade in the joints)
  const loose = mix(mix(vec3(0.055, 0.06, 0.036), stone, joint.mul(0.55).add(0.45)), stone.mul(0.9), far).mul(crown.mul(0.45).add(0.68)).mul(grit.mul(0.5).add(0.72));
  // (courses of 0.45 m, the blocks about a metre long, every second one shifted)
  const row = above.div(0.45), course = floor(row), brick = along.div(1.05).add(course.mul(0.5)), id = fract(sin(floor(brick).mul(12.99).add(course.mul(78.23))).mul(4375.5));
  const seam = smoothstep(0.0, 0.07, fract(row)).mul(smoothstep(0.0, 0.035, fract(brick)));
  const laid = mix(vec3(0.06, 0.058, 0.054), mix(vec3(0.17, 0.168, 0.16), vec3(0.28, 0.275, 0.26), id), seam).mul(grit.mul(0.3).add(0.82));
  let colour = mix(loose, laid, wall);
  // the bed: gravel and cobbles, paler where the current keeps them bare
  colour = mix(colour, mix(vec3(0.05, 0.052, 0.045), vec3(0.15, 0.148, 0.13), tone.mul(0.5).add(grit.mul(0.5)).clamp(0, 1)), smoothstep(0.05, -0.4, uv().x));
  // wet at the waterline, a dark green film just over it
  const wet = smoothstep(0.32, 0.02, above.add(grit.mul(0.12)));
  colour = mix(colour, colour.mul(vec3(0.42, 0.45, 0.4)), wet);
  const moss = mx_noise_float(positionWorld.mul(1.7)).mul(0.5).add(0.5);
  colour = mix(colour, vec3(0.055, 0.085, 0.03), smoothstep(0.5, 0.8, moss.add(out.mul(0.35))).mul(float(1).sub(wet)).mul(0.65).mul(float(1).sub(wall.mul(0.7))));
  const lying = mix(smoothstep(0.1, 0.38, above.add(grit.mul(0.2))), smoothstep(0.75, 1.0, out), wall);
  const snow = winter.mul(lying);
  m.colorNode = mix(colour, mix(vec3(0.74, 0.79, 0.88), vec3(0.9, 0.93, 0.98), grit), snow);
  m.roughnessNode = mix(float(0.92), float(0.4), wet.mul(float(1).sub(snow)));
  // (the grass comes down between the blocks unevenly: tongues of it a metre or two wide, tufts at their edge)
  const tongues = mx_noise_float(vec3(along.mul(0.45), uv().x.mul(0.7), 3)).mul(0.5).add(0.5), tufts = mx_noise_float(positionWorld.mul(5)).mul(0.5).add(0.5);
  m.opacityNode = mix(smoothstep(0.72, 0.5, out.add(tongues.mul(0.95).sub(0.45)).add(tufts.mul(0.3).sub(0.15)).mul(smoothstep(-0.02, 0.2, above))), float(1), wall);
  return m;
}
// Cast concrete with the drips of years down its face, for the culverts' heads
function createConcreteMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, metalness: 0 });
  const patch = mx_noise_float(positionWorld.mul(vec3(1.4, 0.5, 1.4))).mul(0.5).add(0.5), grit = mx_noise_float(positionWorld.mul(9)).mul(0.5).add(0.5);
  m.colorNode = mix(vec3(0.17, 0.168, 0.16), vec3(0.3, 0.295, 0.285), patch).mul(grit.mul(0.25).add(0.85));
  return m;
}

// Wet gravel and stones along the water, drier and greener outwards; snowed over in winter (`small`: gone with its creek)
function createBankMaterial({ small = false } = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.85, metalness: 0 });
  const out = uv().x; // 0 at the water, 1 outside
  const stones = mx_noise_float(positionWorld.xz.mul(2.6)).mul(0.5).add(0.5);
  const grit = mx_noise_float(positionWorld.xz.mul(11)).mul(0.5).add(0.5);
  const wet = smoothstep(0.55, 0.0, out);
  let colour = mix(vec3(0.05, 0.047, 0.042), vec3(0.12, 0.113, 0.1), stones.mul(0.7).add(grit.mul(0.3)));
  colour = mix(colour, colour.mul(0.55), wet);
  // moss and grass creeping in from the outer edge
  colour = mix(colour, vec3(0.06, 0.085, 0.035), smoothstep(0.45, 0.95, out).mul(stones.add(0.3).min(1)));
  const snow = winter.mul(smoothstep(0.15, 0.45, out.add(grit.mul(0.15))));
  m.colorNode = mix(colour, mix(vec3(0.74, 0.79, 0.88), vec3(0.9, 0.93, 0.98), grit), snow);
  m.roughnessNode = mix(float(0.88), float(0.35), wet.mul(float(1).sub(snow)));
  // (overgrown: the grass reaches in unevenly, here and there to the water)
  const tufts = mx_noise_float(positionWorld.xz.mul(0.7)).mul(0.5).add(0.5);
  m.opacityNode = smoothstep(1.0, 0.4, out.add(grit.mul(0.25)).add(tufts.mul(0.55)).sub(0.1)).mul(0.9);
  if (small) m.opacityNode = m.opacityNode.mul(float(1).sub(winter));
  return m;
}

// The triangles cut into square cells, each cell a mesh culled by the view and hidden beyond the distance at which its
// widest strip (`size`) shrinks under a pixel
function* cellMeshes({ names, corners, index, size }, material, name) {
  const cells = new Map(), meshes = [], own = new Int32Array(corners.length);
  for (let t = 0; t < size.length; t++) {
    const [a, b, c] = [corners[index[t * 3]], corners[index[t * 3 + 1]], corners[index[t * 3 + 2]]];
    const key = Math.floor((a[0] + b[0] + c[0]) / 3 / CELL) * 65536 + Math.floor((a[1] + b[1] + c[1]) / 3 / CELL), list = cells.get(key);
    if (list) list.push(t); else cells.set(key, [t]);
  }
  for (const tris of cells.values()) {
    yield;
    own.fill(-1);
    const used = [], order = new Uint32Array(tris.length * 3);
    tris.forEach((t, k) => { for (let i = 0; i < 3; i++) { const v = index[t * 3 + i]; if (own[v] < 0) { own[v] = used.length; used.push(corners[v]); } order[k * 3 + i] = own[v]; } });
    const g = new THREE.BufferGeometry(), position = new Float32Array(used.length * 3);
    used.forEach((v, i) => { position[i * 3] = v[0]; position[i * 3 + 1] = v[2]; position[i * 3 + 2] = v[1]; });
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    let at = 3;
    for (const [attr, n] of Object.entries(names)) {
      // (normals as bytes: a third of the memory)
      const bytes = attr === 'normal', out = new (bytes ? Int8Array : Float32Array)(used.length * n);
      used.forEach((v, i) => { for (let q = 0; q < n; q++) out[i * n + q] = bytes ? Math.round(v[at + q] * 127) : v[at + q]; });
      g.setAttribute(attr, new THREE.BufferAttribute(out, n, bytes));
      at += n;
    }
    if (!names.normal) { const up = new Int8Array(used.length * 3); for (let k = 1; k < up.length; k += 3) up[k] = 127; g.setAttribute('normal', new THREE.BufferAttribute(up, 3, true)); }
    g.setIndex(new THREE.BufferAttribute(used.length > 65535 ? order : Uint16Array.from(order), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    const mesh = new THREE.Mesh(g, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.userData.width = tris.reduce((w, t) => Math.max(w, size[t]), 0);
    if (meshes.length) mesh.userData.sharesPipelineWith = meshes[0];
    meshes.push(mesh);
  }
  return meshes;
}
function solidMesh(parts, material, name) {
  const total = parts.reduce((n, g) => n + g.attributes.position.count, 0), position = new Float32Array(total * 3), normal = new Float32Array(total * 3);
  let at = 0;
  for (const g of parts) { position.set(g.attributes.position.array, at); normal.set(g.attributes.normal.array, at); at += g.attributes.position.array.length; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.computeBoundingSphere(); g.computeBoundingBox();
  const mesh = new THREE.Mesh(g, material);
  mesh.name = name; mesh.receiveShadow = true; mesh.castShadow = false;
  return mesh;
}

export function buildStreams(scene) {
  const steps = streamSteps(scene);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}
/** The same for `ms` at a time, `wait()` (a promise) in between: all at once it held the picture up and left ~200 MB behind on a phone */
export async function buildStreamsCalmly(scene, wait, ms = 5) {
  const steps = streamSteps(scene);
  for (;;) {
    const until = performance.now() + ms;
    let step;
    do step = steps.next(); while (!step.done && performance.now() < until);
    if (step.done) return step.value;
    await wait();
  }
}
function* streamSteps(scene) {
  const group = new THREE.Group();
  group.name = 'Streams';
  group.userData.terrain = 'absolute';
  const streams = STREAMS?.streams || [];
  const WATER = { uv: 2, aFlow: 2 };
  // (two sets of water and banks: the small creeks, snowed under in winter, and the larger streams that stay open)
  const sets = [false, true].map((small) => ({ small, water: list(WATER), bank: list({ uv: 2 }) })), stones = list({ normal: 3, uv: 2, aSide: 3 });
  if (TERRAIN.channels) for (let o = 0; o < TERRAIN.channels.list.length; o++) { yield; yield* channelWater(o, sets[0].water, stones); }
  // (the mobile profile, js/quality.js worldRadius: only the stretches near the start)
  const near = [];
  for (const s of streams) {
    if (WORLD.radius === Infinity) { near.push(s); continue; }
    let run = null;
    for (let i = 2; i < s.pts.length; i += 2) {
      if (segmentInWorld(s.pts[i - 2], s.pts[i - 1], s.pts[i], s.pts[i + 1], 40)) {
        if (!run) { run = [s.pts[i - 2], s.pts[i - 1]]; near.push({ ...s, pts: run }); }
        run.push(s.pts[i], s.pts[i + 1]);
      } else run = null;
    }
  }
  let points = 0;
  for (const s of near) {
    if ((points += s.pts.length) > 150) { points = 0; yield; }
    const set = sets[s.width < SMALL ? 1 : 0];
    for (const line of openStretches(s)) { creek(line, s.width, set.water, s.kind !== 'ditch' && s.kind !== 'drain' ? set.bank : null); yield; }
  }
  let triangles = 0;
  const cells = [];
  const add = function* (attrs, material, name, order, small = false) {
    if (!attrs.size.length) return;
    for (const mesh of yield* cellMeshes(attrs, material, name)) { mesh.renderOrder = order; mesh.userData.small = small; cells.push(mesh); }
    triangles += attrs.size.length;
  };
  for (const { small, water, bank } of sets) {
    yield;
    yield* add(water, createStreamMaterial({ small }), 'Stream water', 3, small);
    yield* add(bank, createBankMaterial({ small }), 'Stream banks', 2, small);
  }
  yield;
  yield* add(stones, createStoneMaterial(), 'Stream stones', 2);
  const planks = [];
  footbridges(planks);
  if (planks.length) group.add(solidMesh(planks, new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.9 }), 'Footbridges'));
  const solids = [], mouths = [];
  if (TERRAIN.channels) culvertHeads(solids, mouths);
  if (solids.length) group.add(solidMesh(solids, createConcreteMaterial(), 'Culvert heads'), solidMesh(mouths, new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1 }), 'Culvert mouths'));
  if (cells.length) group.add(...cells);
  // Hide the cells too far off for their strips to show, from the view camera of every scene render (the shadow
  // cascades are orthographic and keep the view's)
  const was = { x: Infinity, y: 0, z: 0, k: 0, under: false }; // (the view they were last looked over for)
  const prevBeforeRender = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, scn, camera, target) {
    prevBeforeRender.call(this, renderer, scn, camera, target);
    // (a VR headset's two eyes come as an array camera with the head's pose: js/xr.js)
    if (camera.isOrthographicCamera === true || (camera.isArrayCamera === true && renderer.xr?.isPresenting !== true)) return;
    const e = camera.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14];
    const k = camera.projectionMatrix.elements[5] * (renderer.domElement?.clientHeight || 800) / 2 / MIN_PX; // px per metre at 1 m
    const snowedUnder = winter.value >= 1; // (the small creeks, fully faded out: not drawn at all)
    // (the ~500 cells are looked over again once the camera has gone a metre: standing still nothing changes)
    if (snowedUnder === was.under && k === was.k && Math.abs(cx - was.x) + Math.abs(cy - was.y) + Math.abs(cz - was.z) < 1) return;
    was.x = cx; was.y = cy; was.z = cz; was.k = k; was.under = snowedUnder;
    for (const mesh of cells) {
      if (snowedUnder && mesh.userData.small) { mesh.visible = false; continue; }
      const { min, max } = mesh.geometry.boundingBox;
      const dx = Math.max(min.x - cx, 0, cx - max.x), dy = Math.max(min.y - cy, 0, cy - max.y), dz = Math.max(min.z - cz, 0, cz - max.z);
      mesh.visible = dx * dx + dy * dy + dz * dz <= (mesh.userData.width * k) ** 2;
    }
  };
  group.userData.stats = { streams: streams.length, channels: TERRAIN.channels?.list.length || 0, triangles: Math.round(triangles), cells: cells.length };
  scene.add(group);
  return group;
}
