// tools/ground-cover.mjs — reads the ground cover out of an orthophoto (tools/classes-layer.mjs): which ground is hard
// (asphalt, paving) and which natural (lawn, shrubs and the ground under trees, bare earth and gravel), as two soft
// fields whose half-way line is the border, and the natural ground's own colour without the photo's shadows, cars and
// roofs. Pure functions over typed arrays (row-major, north up), no files: tests/ground-cover.test.mjs.
// What the game draws as solids is masked out first (houses with the metre their roofs lean over their feet, streets with
// their sidewalks, paths): there the ground takes what lies next to it, so that a lawn reaches the wall and the path.

/** Mean over a (2r+1)² box, edges repeated: a running sum along the rows, then the columns */
export function boxMean(src, W, H, r, out = new Float32Array(W * H)) {
  r = Math.max(0, Math.round(r));
  if (!r) { out.set(src); return out; }
  const tmp = new Float32Array(W * H), k = 1 / (2 * r + 1);
  for (let y = 0; y < H; y++) {
    const o = y * W;
    let s = src[o] * (r + 1);
    for (let i = 1; i <= r; i++) s += src[o + Math.min(W - 1, i)];
    for (let x = 0; x < W; x++) {
      tmp[o + x] = s * k;
      s += src[o + Math.min(W - 1, x + r + 1)] - src[o + Math.max(0, x - r)];
    }
  }
  const col = new Float64Array(W);
  for (let x = 0; x < W; x++) col[x] = tmp[x] * (r + 1);
  for (let i = 1; i <= r; i++) { const o = Math.min(H - 1, i) * W; for (let x = 0; x < W; x++) col[x] += tmp[o + x]; }
  for (let y = 0; y < H; y++) {
    const o = y * W, a = Math.min(H - 1, y + r + 1) * W, b = Math.max(0, y - r) * W;
    for (let x = 0; x < W; x++) { out[o + x] = col[x] * k; col[x] += tmp[a + x] - tmp[b + x]; }
  }
  return out;
}
/** Two boxes of half the radius: close to a Gaussian */
export const softMean = (src, W, H, r) => boxMean(boxMean(src, W, H, r / 2), W, H, r / 2);

/** Fills a polygon (flat [x, y, …] in pixels) into `mask`; scanlines through the pixels' middles */
export function fillPolygon(mask, W, H, ring, value = 1) {
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 1; i < ring.length; i += 2) { y0 = Math.min(y0, ring[i]); y1 = Math.max(y1, ring[i]); }
  const n = ring.length / 2, xs = [];
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++) {
    xs.length = 0;
    const yc = y + 0.5;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ay = ring[j * 2 + 1], by = ring[i * 2 + 1];
      if ((ay > yc) !== (by > yc)) xs.push(ring[j * 2] + (yc - ay) / (by - ay) * (ring[i * 2] - ring[j * 2]));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x <= Math.min(W - 1, Math.floor(xs[i + 1] - 0.5)); x++) mask[y * W + x] = value;
    }
  }
}
/** Strokes a line of `half` pixels to each side, with round joints */
export function strokeLine(mask, W, H, pts, half, value = 1) {
  const h2 = half * half;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const ax = pts[i], ay = pts[i + 1], dx = pts[i + 2] - ax, dy = pts[i + 3] - ay, L2 = dx * dx + dy * dy || 1e-9;
    const x0 = Math.max(0, Math.floor(Math.min(ax, ax + dx) - half)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, ax + dx) + half));
    const y0 = Math.max(0, Math.floor(Math.min(ay, ay + dy) - half)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, ay + dy) + half));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5 - ax, py = y + 0.5 - ay, t = Math.max(0, Math.min(1, (px * dx + py * dy) / L2));
      const ex = px - t * dx, ey = py - t * dy;
      if (ex * ex + ey * ey <= h2) mask[y * W + x] = value;
    }
  }
}
/** Distance (pixels, chamfer 3-4) to the nearest set pixel of `mask` */
export function distanceTo(mask, W, H) {
  const d = new Float32Array(W * H), D = Math.SQRT2;
  for (let i = 0; i < d.length; i++) d[i] = mask[i] ? 0 : 1e6;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let v = d[i];
    if (!v) continue;
    if (x) v = Math.min(v, d[i - 1] + 1);
    if (y) { v = Math.min(v, d[i - W] + 1); if (x) v = Math.min(v, d[i - W - 1] + D); if (x < W - 1) v = Math.min(v, d[i - W + 1] + D); }
    d[i] = v;
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x; let v = d[i];
    if (!v) continue;
    if (x < W - 1) v = Math.min(v, d[i + 1] + 1);
    if (y < H - 1) { v = Math.min(v, d[i + W] + 1); if (x) v = Math.min(v, d[i + W - 1] + D); if (x < W - 1) v = Math.min(v, d[i + W + 1] + D); }
    d[i] = v;
  }
  return d;
}
/** Flips the connected patches (4 neighbours) of 1 smaller than `minOn` pixels and of 0 smaller than `minOff`, in place;
 *  patches touching the edge stay (they go on beyond it). `within`: only pixels set there belong to a patch. */
export function dropSmall(mask, W, H, minOn, minOff, within = null) {
  const seen = new Uint8Array(W * H), stack = new Int32Array(W * H);
  for (const [v, min] of [[1, minOn], [0, minOff]]) {
    if (!min) continue;
    seen.fill(0);
    for (let s = 0; s < mask.length; s++) {
      if (seen[s] || mask[s] !== v || (within && !within[s])) continue;
      let top = 0, tail = 0, edge = false;
      stack[tail++] = s; seen[s] = 1;
      while (top < tail) {
        const i = stack[top++], x = i % W, y = (i / W) | 0;
        if (!x || !y || x === W - 1 || y === H - 1) edge = true;
        if (x && !seen[i - 1] && mask[i - 1] === v && (!within || within[i - 1])) { seen[i - 1] = 1; stack[tail++] = i - 1; }
        if (x < W - 1 && !seen[i + 1] && mask[i + 1] === v && (!within || within[i + 1])) { seen[i + 1] = 1; stack[tail++] = i + 1; }
        if (y && !seen[i - W] && mask[i - W] === v && (!within || within[i - W])) { seen[i - W] = 1; stack[tail++] = i - W; }
        if (y < H - 1 && !seen[i + W] && mask[i + W] === v && (!within || within[i + W])) { seen[i + W] = 1; stack[tail++] = i + W; }
      }
      // (a flipped patch is marked seen for this pass, so that it isn't walked again as part of what surrounds it)
      if (!edge && tail < min) for (let k = 0; k < tail; k++) mask[stack[k]] = 1 - v;
    }
  }
  return mask;
}
/** Clears the connected patches of `mask` that hold no pixel of `touch`, in place */
export function dropLoose(mask, touch, W, H) {
  const seen = new Uint8Array(W * H), stack = new Int32Array(W * H);
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || seen[s]) continue;
    let top = 0, tail = 0, held = false;
    stack[tail++] = s; seen[s] = 1;
    while (top < tail) {
      const i = stack[top++], x = i % W;
      if (touch[i]) held = true;
      for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < mask.length && mask[j] && !seen[j]) { seen[j] = 1; stack[tail++] = j; }
    }
    if (!held) for (let k = 0; k < tail; k++) mask[stack[k]] = 0;
  }
  return mask;
}
/** The share of `on` among `on` + `off` round every pixel: over the smallest of `radii` that sees enough of either */
export function shareOf(on, off, W, H, radii, fallback = 0) {
  const out = new Float32Array(W * H).fill(-1);
  radii.forEach((r, k) => {
    const a = softMean(on, W, H, r), b = softMean(off, W, H, r), enough = k === radii.length - 1 ? 0.002 : 0.12;
    for (let i = 0; i < out.length; i++) if (out[i] < 0 && a[i] + b[i] > enough) out[i] = a[i] / (a[i] + b[i]);
  });
  for (let i = 0; i < out.length; i++) if (out[i] < 0) out[i] = fallback;
  return out;
}

export const srgbToLinear = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
export const linearToSrgb = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055));
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * The cover of a photo. `rgb` (bytes, 3 a pixel, W × H, `res` metres a pixel); in pixels of it: `buildings` (rings),
 * `streets` ([{ pts, half }]: carriageway with its sidewalks), `rails` ([{ pts, half }]: tracks with their ballast),
 * `sealed` ([{ pts, half }]: the streets and tracks with asphalt; null: not known),
 * `bridges` ([{ pts, half, reach }]: decks, and how far to each side no ground is paved), `walks` ([{ pts, half }]: paths), `lots` (rings:
 * the mapped car parks, hard ground), `water` (rings) and `streams` ([{ pts, half }]): their beds are no paving;
 * `steep`: optional, per pixel, 1 where the slope is too steep for paving but at a house's foot, 2 there too; `fade`: optional 0..1 per pixel, 0 where the picture must look like the photo (the outer edge of the coverage).
 * Returns per pixel `hard` (0..1, ground hard over 0.5), `detail` (0..1: natural ground 0 shrub – 0.5 lawn – 1 earth and
 * gravel; hard ground 0 asphalt – 0.5 paving) and per block of `tintStep` pixels `tint` (linear RGB of the natural
 * ground, tw × th).
 */
export function readCover({ rgb, W, H, res, buildings = [], streets = [], walks = [], lots = [], water = [], streams = [], rails = [], bridges = [], sealed = null, steep = null, fade = null, tintStep = 8 }) {
  const N = W * H, m = (metres) => metres / res, area = (m2) => m2 / (res * res);
  // --- what the photo shows, pixel by pixel ---
  const chan = [0, 1, 2].map((c) => { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = rgb[i * 3 + c] / 255; return a; });
  const v = new Float32Array(N), v2 = new Float32Array(N);
  for (let i = 0; i < N; i++) { v[i] = Math.max(chan[0][i], chan[1][i], chan[2][i]); v2[i] = v[i] * v[i]; }
  const vm = boxMean(v, W, H, m(0.9)), v2m = boxMean(v2, W, H, m(0.9), v2);
  // (the hue of a little neighbourhood: the picture's compression smears single pixels' colours)
  const [r, g, b] = chan.map((a) => boxMean(a, W, H, m(0.3)));
  const GREEN = 1, WOODS = 2, HARD = 3, EARTH = 4, SHADE = 5, DARK = 6, code = new Uint8Array(N); // (SHADE: green in shade, lawn or shrub; DARK: shade whose ground can't be told)
  for (let i = 0; i < N; i++) {
    const R = r[i], G = g[i], B = b[i], hi = Math.max(R, G, B), lo = Math.min(R, G, B), c = hi - lo, s = c / Math.max(hi, 1e-3);
    let h = 0;
    if (c > 1e-6) h = 60 * (hi === R ? (((G - B) / c) % 6 + 6) % 6 : hi === G ? (B - R) / c + 2 : (R - G) / c + 4);
    // green: by hue, or in shade (where the light is blue) by the green standing above red and blue
    const green = (h > 52 && h < 170 && s > 0.14 && G > R * 1.01) || (hi < 0.3 && G > R * 1.03 && G > B * 1.0);
    const sd = Math.sqrt(Math.max(0, v2m[i] - vm[i] * vm[i]));
    if (green) code[i] = sd > 0.075 ? WOODS : hi < 0.24 ? SHADE : GREEN;
    else if (hi < 0.3) code[i] = DARK;
    else code[i] = h > 20 && h <= 52 && s > 0.16 && s < 0.5 ? EARTH : HARD;
  }
  // --- what stands on the ground: its photo tells nothing of the ground there ---
  const house = new Uint8Array(N), lane = new Uint8Array(N), walk = new Uint8Array(N);
  for (const ring of buildings) fillPolygon(house, W, H, ring);
  for (const l of streets) strokeLine(lane, W, H, l.pts, l.half + m(0.6));
  for (const l of walks) strokeLine(walk, W, H, l.pts, l.half + m(0.6));
  const fromHouse = distanceTo(house, W, H), fromLane = distanceTo(lane, W, H);
  // (a bridge is no street on the ground below it: its deck, piers and their shadows are out of the count, and round a
  // high one nothing is paved)
  const axis = new Uint8Array(N), rail = new Uint8Array(N), span = new Uint8Array(N), piers = new Uint8Array(N), below = new Uint8Array(N);
  for (const l of rails) { strokeLine(axis, W, H, l.pts, 0.8); strokeLine(rail, W, H, l.pts, l.half); }
  for (const l of bridges) { strokeLine(span, W, H, l.pts, l.half + m(1)); strokeLine(piers, W, H, l.pts, l.half + Math.min(l.reach, m(10))); strokeLine(below, W, H, l.pts, l.half + l.reach); }
  const fromRail = distanceTo(axis, W, H), wet = new Uint8Array(N), lot = new Uint8Array(N);
  for (const ring of water) fillPolygon(wet, W, H, ring);
  for (const l of streams) strokeLine(wet, W, H, l.pts, l.half);
  for (const ring of lots) fillPolygon(lot, W, H, ring);
  for (let i = 0; i < N; i++) if (lane[i] || walk[i] || rail[i] || span[i] || fromHouse[i] < m(1.4) || (piers[i] && !lot[i] && (code[i] === HARD || code[i] === EARTH || code[i] === DARK))) code[i] = 0; else if (wet[i]) code[i] = SHADE; else if (lot[i]) code[i] = HARD;
  // Out in the open, away from houses and streets, bare ground is no paving: rock, a stream's bed, a track in the
  // grass. It stays natural ground in the photo's own colour.
  const town = new Float32Array(N); // 1 in the town, 0 in the open
  for (let i = 0; i < N; i++) town[i] = Math.max(1 - smooth(m(22), m(38), fromHouse[i]), 1 - smooth(m(7), m(14), fromLane[i])) * (fade ? smooth(0.3, 0.7, fade[i]) : 1);
  const settled = town.slice(), unpaved = new Uint8Array(N); // no paving here, whatever the photo shows: steep ground, and round a high bridge
  for (let i = 0; i < N; i++) if (((steep && (steep[i] > 1 || (steep[i] && fromHouse[i] > m(10)))) || below[i]) && !lane[i] && !lot[i]) unpaved[i] = 1;
  for (let i = 0; i < N; i++) if (unpaved[i]) town[i] = 0;
  // (but a yard or a car park that begins in the town is paved to its far end: even, grey ground, joined over the
  // photo's pixels to some within the town, up to 130 m from a house)
  {
    const even = new Float32Array(N), stack = new Int32Array(N);
    for (let i = 0; i < N; i++) even[i] = code[i] === HARD ? 1 : 0;
    const e = boxMean(even, W, H, m(1.5)), open = new Uint8Array(N);
    let tail = 0;
    for (let i = 0; i < N; i++) { open[i] = e[i] > 0.75 && !unpaved[i] && fromHouse[i] < m(130) && (!fade || fade[i] > 0.5) ? 1 : 0; if (open[i] && town[i] > 0.9) { open[i] = 0; stack[tail++] = i; } }
    for (let k = 0; k < tail; k++) {
      const i = stack[k], x = i % W;
      town[i] = 1;
      for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && open[j]) { open[j] = 0; stack[tail++] = j; }
    }
  }
  // --- hard or natural ---
  const on = new Float32Array(N), off = new Float32Array(N);
  for (let i = 0; i < N; i++) { const c = code[i]; if (!c || c === DARK) continue; if ((c === HARD || c === EARTH) && town[i] > 0.5) on[i] = c === HARD ? 1 : 0.6; else off[i] = 1; }
  const share = shareOf(on, off, W, H, [m(1), m(2.5), m(6), m(16), m(40)]);
  const hardMask = new Uint8Array(N);
  for (let i = 0; i < N; i++) hardMask[i] = share[i] > 0.5 && !unpaved[i] ? 1 : 0;
  dropSmall(hardMask, W, H, area(14), area(10));
  // straightened: what is narrower than ~1.5 m goes, corners round off a little; the field's half-way line is the border
  const f = new Float32Array(N);
  for (let i = 0; i < N; i++) f[i] = hardMask[i];
  const blurred = softMean(f, W, H, m(1.6));
  for (let i = 0; i < N; i++) hardMask[i] = blurred[i] > 0.5 ? 1 : 0;
  dropSmall(hardMask, W, H, area(28), area(12));
  // beside a railway, away from streets and houses, only a yard at least 10 m wide is paved: the photo's narrow grey
  // strip there is the ballast's shoulder, gravel, 1.8 m to each side of the track's bed where it is bare, else meadow;
  // wider than ~3 m (a siding the map lacks, a maintenance track) it is gravel as far as it goes
  const gravel = new Uint8Array(N);
  if (rails.length) {
    const side = new Uint8Array(N), rest = new Uint8Array(N), bare = new Float32Array(N), grown = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      side[i] = fromRail[i] < m(12) && fromLane[i] > m(4) && fromHouse[i] > m(6) && !lot[i] ? 1 : 0;
      rest[i] = !hardMask[i] || (side[i] && rail[i]) ? 1 : 0;
      if (fromRail[i] < m(4.5) && code[i]) { if (code[i] === HARD || code[i] === EARTH) bare[i] = 1; else if (code[i] !== DARK) grown[i] = 1; }
    }
    const inner = distanceTo(rest, W, H), wide = new Uint8Array(N);
    for (let i = 0; i < N; i++) wide[i] = inner[i] >= m(5) ? 1 : 0;
    const strip = new Float32Array(N), toWide = distanceTo(wide, W, H), bareShare = shareOf(bare, grown, W, H, [m(30), m(60)], 0);
    for (let i = 0; i < N; i++) if (side[i] && toWide[i] > m(5)) {
      if (hardMask[i]) strip[i] = 1;
      hardMask[i] = 0;
      if (fromRail[i] < m(3.2) && bareShare[i] > 0.35 && !span[i]) gravel[i] = 1;
    }
    const broad = softMean(strip, W, H, m(4)), broadMask = new Uint8Array(N);
    for (let i = 0; i < N; i++) broadMask[i] = broad[i] > 0.55 ? 1 : 0;
    dropSmall(broadMask, W, H, area(60), 0);
    for (let i = 0; i < N; i++) if (broadMask[i] && side[i]) gravel[i] = 1;
    // (the gap between two tracks is gravel too)
    const toGravel = distanceTo(gravel, W, H), far = new Uint8Array(N);
    for (let i = 0; i < N; i++) far[i] = toGravel[i] > m(1.8) ? 1 : 0;
    const toFar = distanceTo(far, W, H);
    for (let i = 0; i < N; i++) if (side[i] && !gravel[i] && toFar[i] > m(1.8)) { gravel[i] = 1; hardMask[i] = 0; }
  }
  // nor is anything paved that touches no street, house, car park or path
  const touch = new Uint8Array(N);
  for (let i = 0; i < N; i++) touch[i] = lane[i] || walk[i] || lot[i] || fromHouse[i] < m(2.4) ? 1 : 0;
  dropLoose(hardMask, touch, W, H);
  dropSmall(hardMask, W, H, area(20), area(12));
  // and round a farm, a hut or a cable car's station that only a track leads to nothing is asphalted: the yards there
  // that lie further than 25 m from every sealed way are gravel up to 9 m from the house, beyond that the dry brown
  // meadow the photo's grey mostly is up there
  if (sealed) {
    const way = new Uint8Array(N);
    for (const s of sealed) strokeLine(way, W, H, s.pts, s.half);
    for (let i = 0; i < N; i++) if (lot[i]) way[i] = 1;
    const toWay = distanceTo(way, W, H), served = new Uint8Array(N), yard = hardMask.slice();
    for (let i = 0; i < N; i++) served[i] = toWay[i] < m(25) ? 1 : 0;
    dropLoose(hardMask, served, W, H);
    for (let i = 0; i < N; i++) if (yard[i] && !hardMask[i] && fromHouse[i] < m(9)) gravel[i] = 1;
  }
  for (let i = 0; i < N; i++) f[i] = hardMask[i];
  const hard = softMean(f, W, H, m(1.2));
  // --- on the hard ground: asphalt, or paving (concrete, slabs) where the lit ground is bright over a few metres ---
  const litHard = new Float32Array(N), litV = new Float32Array(N), bareEarth = new Float32Array(N), bareHard = new Float32Array(N);
  for (let i = 0; i < N; i++) if (hardMask[i]) {
    if (code[i] === HARD && vm[i] > 0.42 && !lot[i] && Math.sqrt(Math.max(0, v2m[i] - vm[i] * vm[i])) < 0.09) { litHard[i] = vm[i] > 0.66 ? 1 : 0; litV[i] = 1 - litHard[i]; }
    if (code[i] === EARTH) bareEarth[i] = 1; else if (code[i] === HARD) bareHard[i] = 1;
  }
  const bright = shareOf(litHard, litV, W, H, [m(4), m(10), m(25)], 0);
  const pavingMask = new Uint8Array(N), earthMask = new Uint8Array(N);
  const earthShare = shareOf(bareEarth, bareHard, W, H, [m(4), m(10)], 0);
  for (let i = 0; i < N; i++) { pavingMask[i] = bright[i] > 0.5 ? 1 : 0; earthMask[i] = earthShare[i] > 0.62 && hardMask[i] ? 1 : 0; }
  dropSmall(pavingMask, W, H, area(110), area(90), hardMask);
  // (earth and gravel lie among the natural ground: the hard ground gives them up)
  dropSmall(earthMask, W, H, area(150), area(30));
  for (let i = 0; i < N; i++) if (gravel[i]) earthMask[i] = 1;
  // --- on the natural ground: lawn, or shrubs and the ground under trees ---
  const wood = new Float32Array(N), lawn = new Float32Array(N);
  for (let i = 0; i < N; i++) if (!hardMask[i]) { if (code[i] === WOODS || (town[i] < 0.5 && (code[i] === DARK || (code[i] === SHADE && !wet[i])))) wood[i] = 1; else if (code[i] === GREEN || ((code[i] === HARD || code[i] === EARTH) && town[i] < 0.5)) lawn[i] = 1; }
  const woodShare = shareOf(wood, lawn, W, H, [m(3), m(8), m(20)], 0), woodMask = new Uint8Array(N);
  for (let i = 0; i < N; i++) woodMask[i] = woodShare[i] > 0.55 ? 1 : 0;
  dropSmall(woodMask, W, H, area(90), area(60));
  const woodF = new Float32Array(N), pavF = new Float32Array(N), earthF = new Float32Array(N);
  for (let i = 0; i < N; i++) { woodF[i] = woodMask[i]; pavF[i] = pavingMask[i]; earthF[i] = earthMask[i]; }
  const woodSoft = softMean(woodF, W, H, m(3)), pavSoft = softMean(pavF, W, H, m(1.2)), earthSoft = softMean(earthF, W, H, m(1.4));
  const detail = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    hard[i] *= 1 - earthSoft[i];
    const natural = 0.5 - 0.5 * woodSoft[i] * (1 - earthSoft[i]) + 0.5 * earthSoft[i], paved = 0.5 * pavSoft[i];
    const k = smooth(0.42, 0.58, hard[i]);
    detail[i] = natural + (paved - natural) * k;
  }
  // --- the natural ground's colour, without shade, cars and roofs ---
  const tw = Math.floor(W / tintStep), th = Math.floor(H / tintStep), T = tw * th;
  const step = tintStep, px = res * step, tm = (metres) => metres / px;
  const raw = [0, 1, 2].map(() => new Float32Array(T)), lit = [0, 1, 2].map(() => new Float32Array(T)), litW = new Float32Array(T);
  const wd = [0, 1, 2].map(() => new Float32Array(T)), wdW = new Float32Array(T), cleanT = new Float32Array(T), openT = new Float32Array(T), woodT = new Float32Array(T), earthT = new Float32Array(T);
  // (how bright the lit grass is round about: what is much darker lies in shade)
  const vg = new Float32Array(N), wg = new Float32Array(N);
  for (let i = 0; i < N; i++) if (code[i] === GREEN && v[i] > 0.3 && !hardMask[i]) { vg[i] = v[i]; wg[i] = 1; }
  const vgm = boxMean(vg, W, H, m(18)), wgm = boxMean(wg, W, H, m(18), wg);
  for (let y = 0; y < th * step; y++) for (let x = 0; x < tw * step; x++) {
    const i = y * W + x, t = ((y / step) | 0) * tw + ((x / step) | 0), c = [srgbToLinear[rgb[i * 3]], srgbToLinear[rgb[i * 3 + 1]], srgbToLinear[rgb[i * 3 + 2]]];
    for (let k = 0; k < 3; k++) raw[k][t] += c[k];
    cleanT[t] += fade ? fade[i] : 1;
    openT[t] += piers[i] ? 1 : 1 - smooth(m(30), m(90), fromHouse[i]);
    woodT[t] += woodSoft[i]; earthT[t] += earthSoft[i];
    // (lit grass, among the houses without the pale edge of a path or a wall; in the open also what else lies in the
    // light: rock, a track, the bed of a stream)
    if ((code[i] === GREEN && wgm[i] > 0 && v[i] > 0.75 * vgm[i] / wgm[i] && !(town[i] > 0.2 && (v[i] > 1.3 * vgm[i] / wgm[i] || g[i] < 1.12 * b[i]))) || ((code[i] === HARD || code[i] === EARTH) && settled[i] < 0.2 && fromRail[i] > m(14) && v[i] > 0.35)) { for (let k = 0; k < 3; k++) lit[k][t] += c[k]; litW[t]++; }
    if (code[i] === WOODS && v[i] > 0.12) { for (let k = 0; k < 3; k++) wd[k][t] += c[k]; wdW[t]++; }
  }
  const per = 1 / (step * step);
  for (let t = 0; t < T; t++) { for (let k = 0; k < 3; k++) raw[k][t] *= per; cleanT[t] *= per; openT[t] *= per; woodT[t] *= per; earthT[t] *= per; }
  // a colour known in places, carried on over the gaps: the mean of what is known within a little, a wider, a wide reach
  const carry = (sums, weight, radii, fallback) => {
    const out = sums.map(() => new Float32Array(T)), left = new Float32Array(T).fill(1);
    for (const reach of radii) {
      const w = softMean(weight, tw, th, reach), cs = sums.map((s) => softMean(s, tw, th, reach));
      for (let t = 0; t < T; t++) {
        if (left[t] <= 0 || w[t] <= 1e-3) continue;
        const a = Math.min(left[t], smooth(0, 0.35 * step * step, w[t])); // (well known: all of it from here; else some from farther off)
        for (let k = 0; k < 3; k++) out[k][t] += a * cs[k][t] / w[t];
        left[t] -= a;
      }
    }
    for (let t = 0; t < T; t++) if (left[t] > 0) for (let k = 0; k < 3; k++) out[k][t] += left[t] * fallback[k];
    return out;
  };
  const LAWN = [0.105, 0.157, 0.06], WOOD = [0.05, 0.078, 0.034], SOIL = [0.21, 0.192, 0.16]; // (SOIL: js/ground-kinds.js GRAVEL)
  const lawnC = carry(lit, litW, [1, tm(6), tm(16), tm(45), tm(110)], LAWN), woodC = carry(wd, wdW, [tm(8), tm(20), tm(60)], WOOD);
  const tint = new Float32Array(T * 3), mean = raw.map((a) => softMean(a, tw, th, tm(12)));
  for (let t = 0; t < T; t++) {
    const wo = woodT[t], ea = earthT[t], tn = cleanT[t], near = openT[t];
    // (the ground under trees: never as black as their shade in the photo)
    const lw = 0.2126 * woodC[0][t] + 0.7152 * woodC[1][t] + 0.0722 * woodC[2][t], up = Math.max(1, 0.055 / Math.max(lw, 0.004));
    // (among the houses it is mown or planted ground in the shade, not a forest's floor: half way to the lawn)
    // (a wood out in the open is as bright as in the photo, its crowns half as marked: it goes on beyond the coverage)
    const deep = wo * (1 - 0.45 * near);
    const lit3 = [0, 1, 2].map((k) => { 
      const garden = Math.min(woodC[k][t] * up, 0.12) * 0.75 + WOOD[k] * 0.25, forest = (raw[k][t] + mean[k][t]) / 2;
      const nat = lawnC[k][t] + (forest + (garden - forest) * near - lawnC[k][t]) * deep;
      return nat + (SOIL[k] - nat) * ea;
    });
    for (let k = 0; k < 3; k++) tint[t * 3 + k] = raw[k][t] + (lit3[k] - raw[k][t]) * tn;
  }
  return { hard, detail, tint, tw, th, code };
}
