// js/kraftwerk-signal.js
// The mark of Kraftwerk AI, the K on its grid of 16 × 16 square dots, and how it moves: the way it does on the product's
// own page (signal.js there, MIT, NETNODE AG). At rest; thinking (a wave runs through the K, sparks round it); working
// (a light runs round the edge); done (a green tick, then the K again). Pure logic without three.js
// (tests/kraftwerk-signal.test.mjs); js/event-wef-netnode.js draws it as a wall of lamps.

export const N = 16;
export const TONES = { amber: [255, 171, 46], ok: [102, 214, 144] }, DIM = [58, 49, 66], TILE = 0x221c2b;

/** Is the dot (x, y) one of the K's? (from the top left) */
export function inK(x, y) {
  if (y < 1 || y > 14) return false;
  if (x >= 2 && x <= 4) return true;
  const n = y <= 7 ? 7 - y : y - 8, from = n ? 4 + n : 5;
  return x >= from && x <= (n ? from + 2 : 6);
}
/** Which place on the way round the edge the dot is, clockwise from the top left, or -1 */
export const onEdge = (x, y) => (y === 0 ? x : x === N - 1 ? N - 1 + y : y === N - 1 ? 3 * (N - 1) - x : x === 0 ? 4 * (N - 1) - y : -1);
const spark = (x, y, k) => { const r = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return r - Math.floor(r); };

// The tick: how far along its stroke a dot lies (0–1), or -1
const STROKE = [[0.2, 0.54], [0.4, 0.74], [0.8, 0.27]];
const TICK = Array.from({ length: N * N }, (_, i) => {
  const px = (i % N + 0.5) / N, py = (Math.floor(i / N) + 0.5) / N, parts = [0, 1].map((k) => Math.hypot(STROKE[k + 1][0] - STROKE[k][0], STROKE[k + 1][1] - STROKE[k][1])), all = parts[0] + parts[1];
  let best = Infinity, at = 0;
  for (const k of [0, 1]) {
    const [ax, ay] = STROKE[k], [bx, by] = STROKE[k + 1], t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / parts[k] ** 2)), d = Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay));
    if (d < best) { best = d; at = ((k ? parts[0] : 0) + t * parts[k]) / all; }
  }
  return best <= 0.085 ? at : -1;
});

/** What it does, one after the other: [state, seconds] */
export const CYCLE = [['idle', 2.4], ['thinking', 5.2], ['working', 6], ['done', 2.6]];
export const PERIOD = CYCLE.reduce((n, [, s]) => n + s, 0);
export function stateAt(t) {
  let s = ((t % PERIOD) + PERIOD) % PERIOD;
  for (const [state, length] of CYCLE) { if (s < length) return { state, t: s }; s -= length; }
  return { state: 'idle', t: 0 };
}
/** How bright the dot is (0–1), `t` s into the state */
export function dot(state, t, x, y) {
  const k = inK(x, y);
  if (state === 'thinking') return k ? 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(2 * Math.PI * (t * 0.85 - ((x + y) / N) * 0.9))) : spark(x, y, Math.floor(t * 7)) > 0.985 ? 0.55 : 0;
  if (state === 'working') {
    if (k) return 1;
    const at = onEdge(x, y), round = 4 * (N - 1), tail = N * 0.9;
    if (at < 0) return 0;
    const behind = (((t * round / 1.5 - at) % round) + round) % round;
    return behind < tail ? 1 - behind / tail : 0;
  }
  if (state === 'done') {
    const drawn = Math.min(1, t / 0.45), back = Math.max(0, Math.min(1, (t - 1.9) / 0.5)), at = TICK[y * N + x];
    return Math.max(at >= 0 && at <= drawn ? 1 - back : 0, k ? back : 0);
  }
  return k ? 1 : 0;
}
/** The whole grid at time t into `out` (RGBA bytes, the bottom row first, as a texture wants it) */
export function paint(t, out) {
  const s = stateAt(t), tone = s.state === 'done' && s.t < 2.4 ? TONES.ok : TONES.amber;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = Math.max(0, Math.min(1, dot(s.state, s.t, x, y))), o = ((N - 1 - y) * N + x) * 4;
    for (let c = 0; c < 3; c++) out[o + c] = Math.round(DIM[c] + (tone[c] - DIM[c]) * v);
    out[o + 3] = Math.round(v * 255);
  }
  return out;
}
