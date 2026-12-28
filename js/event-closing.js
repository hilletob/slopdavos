import * as THREE from 'three/webgpu';
import { normalLocal, positionWorld, sin, time, transformNormalToView, vec3 } from 'three/tsl';
import { craftBeerStand } from './event-craft-beer.js';
import { EventSet, barTable, beerTable, flag, pagoda, stall, standing, truss } from './event-kit.js';
import { LANE, laneY } from './missions-data-waterslide.js';
import { KRAFTWERK_BOARD, KRAFTWERK_FLAG, NETNODE_BOARD, NETNODE_FLAG } from './sponsor-boards.js';

// js/event-closing.js
// The season's end below the Bolgen (js/event-world.js puts it up): the run-in of pushed-up snow down to a basin of ice water,
// after the pictures of the contest the igloo village holds on the Parsenn (April 2025): the shining blue tarpaulin laid over the
// rim and pegged with red cords, white teardrop flags down both sides, the crowd in red deckchairs along one long side, an igloo,
// a pavilion with the music. That it is held at the Bolgen is the game's own idea.

const SNOW = 0xe9eff5, SHADE = 0xd3deea, BLUE = 0x1f78d8, RED = 0xc4202b, TIMBER = 0xb98a55;
const banner = { key: 'slide-banner', ppm: 70, draw(g, W, H) {
  const c = g.createLinearGradient(0, 0, W, 0); c.addColorStop(0, '#0a4fae'); c.addColorStop(1, '#17b3d6'); g.fillStyle = c; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = H * 0.05; for (let i = 0; i < 2; i++) { g.beginPath(); for (let x = 0; x <= W; x += 6) g.lineTo(x, H * (0.86 + i * 0.09) + Math.sin(x / W * 26 + i) * H * 0.03); g.stroke(); }
  g.fillStyle = '#fff'; g.font = `900 ${H * 0.4}px Helvetica, Arial`; g.fillText('WATERSLIDE CONTEST', W / 2, H * 0.34, W * 0.94); g.font = `700 ${H * 0.2}px Helvetica, Arial`; g.fillText('Saisonschluss am Bolgen', W / 2, H * 0.66);
} };
const rules = { key: 'slide-rules', ppm: 90, draw(g, W, H) {
  g.fillStyle = '#f4d21f'; g.fillRect(0, 0, W, H); g.fillStyle = '#111'; g.font = `900 ${H * 0.13}px Helvetica, Arial`; g.fillText('REGELN', W / 2, H * 0.13); g.font = `600 ${H * 0.085}px Helvetica, Arial`;
  ['1. Alles, was rutscht', '2. Wer nass ist, ist draussen', '3. Jede Runde kürzer', '4. Letzter Trockener gewinnt', '5. Den Hamen gibt es', '    nur einmal'].forEach((t, i) => g.fillText(t.replace('Hamen', 'Schinken'), W / 2, H * (0.3 + i * 0.12), W * 0.92));
} };

/** The middle line's frame: +z down the lane (west), +x to its left (south), y the world's */
const along = (set) => set.at(LANE.x, LANE.z, -Math.PI / 2, 0);
const lane = (s, u) => ({ x: LANE.x - s, z: LANE.z - u });

/** A sheet over a grid of (s, u): height(s, u) in the world, colour(s, u) */
function sheet(f, ss, us, height, hex, o = {}) {
  const pos = [], p = (s, u) => [-u, height(s, u), s];
  for (let i = 0; i + 1 < ss.length; i++) for (let k = 0; k + 1 < us.length; k++) { const a = p(ss[i], us[k]), b = p(ss[i], us[k + 1]), c = p(ss[i + 1], us[k + 1]), d = p(ss[i + 1], us[k]); pos.push(...a, ...b, ...c, ...a, ...c, ...d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  f.put(g, hex, 0, 0, 0, { bucket: 'cloth', ...o });
}
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

function run(set) {
  const f = along(set), G = (s, u) => { const p = lane(s, u); return set.ground(p.x, p.z); }, lump = (s, u) => Math.sin(s * 1.9 + u * 2.3) * 0.035 + Math.sin(s * 0.7 - u * 3.1) * 0.04;
  // the lane, the walls it was shovelled out of, their slopes down to the meadow
  const H = LANE.half, us = [-H - 2.6, -H - 1, -H - 0.75, -H - 0.35, -H, -1.2, 0, 1.2, H, H + 0.35, H + 0.75, H + 1, H + 2.6];
  sheet(f, range(-1.5, LANE.l - 0.25, 44), us, (s, u) => {
    const a = Math.abs(u), top = laneY(s);
    if (a <= H + 0.01) return top + Math.sin(u * 5 + s * 0.2) * 0.008;
    if (a > H + 2) return Math.min(top, G(s, u) - 0.08);
    return Math.max(top, G(s, u)) + (a > H + 0.3 ? 0.3 : 0.12) + lump(s, u);
  }, SNOW);
  // the way out behind the basin
  sheet(f, range(LANE.l + LANE.pool + 0.2, LANE.end, 10), range(-4.4, 4.4, 8), (s, u) => { const k = Math.max(0, (s - LANE.l - LANE.pool) / (LANE.end - LANE.l - LANE.pool)); return LANE.water + 0.03 + (G(s, u) + 0.03 - LANE.water) * k * k * (3 - 2 * k) - (Math.abs(u) > 4 ? 0.5 : 0); }, SNOW);
  for (const u of [-4.6, 4.6]) sheet(f, range(LANE.l + LANE.pool, LANE.end, 8), [u - 0.8, u - 0.3, u + 0.2, u + 0.8], (s, v) => G(s, v) + (Math.abs(v - u) < 0.5 ? 0.45 : -0.05) + lump(s, v), SHADE);
  // the flags like teardrops, nine a side, the tape on its orange poles behind them
  const drop = (s, u, k) => {
    const p = lane(s, u), q = set.at(p.x, p.z, 0), h = 3.5, art = [0xffffff, 0xf3f6f8][k % 2];
    const pts = [[0, 0.9, 0], [0.55, 1.15, 0], [0.82, 1.9, 0], [0.78, 2.7, 0], [0.5, 3.35, 0], [0.12, h, 0], [0, 3.2, 0]];
    q.rod([0, 0, 0], [0, 3.1, 0], 0.018, 0x33383d); q.face(pts, art, { wave: (x) => x * 0.35, glow: 0.1 }); q.face(pts.map(([x, y]) => [x * 0.55 + 0.12, y * 0.35 + 1.45, 0.012]), [0x0a4fae, RED][k % 2], { wave: (x) => x * 0.35 });
  };
  for (let i = 0; i < 9; i++) for (const e of [-1, 1]) drop(3 + i * 6.2, e * (H + 1.5), i);
  for (const e of [-1, 1]) {
    let last = null;
    for (let s = -2; s <= LANE.end + 0.1; s += 4) {
      const wide = s > LANE.l - 3 ? LANE.poolHalf + 2.6 : H + 3, p = lane(s, e * wide), y = set.ground(p.x, p.z), here = [-e * wide, y, s];
      f.cyl(0.02, 0.02, 1.5, -e * wide, y, s, 0xf07818, { seg: 6 });
      if (last) for (const [h, w, c] of [[1.05, 0.12, 0xf6ead0], [1.2, 0.03, 0xf07818], [0.6, 0.05, 0xf07818]]) f.face([[last[0], last[1] + h, last[2]], [here[0], here[1] + h, here[2]], [here[0], here[1] + h + w, here[2]], [last[0], last[1] + h + w, last[2]]], c);
      last = here;
    }
    // (nobody walks into it: the whole length of the tape)
    for (const [a, b, wide] of [[-2, LANE.l - 3, H + 3], [LANE.l - 3, LANE.end, LANE.poolHalf + 2.6]]) for (let s = a; s < b; s += 9) { const m = Math.min(9, b - s), p = lane(s + m / 2, e * wide); set.at(p.x, p.z, -Math.PI / 2).solid(0.2, 1.4, m, 0, 0); }
  }
  // the bar across the top, and the other end left open but for a board
  const p = lane(-2.1, 0), t = set.at(p.x, p.z, Math.PI / 2);
  t.box(2 * H + 5.8, 0.06, 0.06, 0, 1, 0, 0xf07818).solid(2 * H + 6, 1.3, 0.3, 0, 0);
  // (the banner well behind the start: the riders' camera stands before it)
  const b0 = lane(-10.5, 0), T = set.at(b0.x, b0.z, Math.PI / 2 + Math.PI);
  for (const e of [-1, 1]) T.rod([e * 3.4, -0.5, 0], [e * 3.4, 4.1, 0], 0.07, 0x9aa0a4);
  truss(T, [-3.4, 4.1, 0], [3.4, 4.1, 0], { s: 0.28 }); T.sign(6.6, 1.3, 0, 3.3, 0.18, banner, { glow: 0.5 }); T.sign(6.6, 1.3, 0, 3.3, -0.18, banner, { yaw: Math.PI, glow: 0.5 });
  // the advertising: at the basin's far end facing the riders, on both sides of the start, flags by the pool
  const far = lane(LANE.end + 0.9, 0), A = set.at(far.x, far.z, Math.PI / 2);
  [-4.1, -1.4, 1.4, 4.1].forEach((x, i) => A.sign(2.6, 0.92, x, 0.62, 0, i % 2 ? KRAFTWERK_BOARD : NETNODE_BOARD, { glow: 0.2, both: true }));
  for (const e of [-1, 1]) {
    for (const [s, art] of [[6, NETNODE_BOARD], [15, KRAFTWERK_BOARD], [24, NETNODE_BOARD], [33, KRAFTWERK_BOARD], [42, NETNODE_BOARD]]) { const p = lane(s, e * (H + 2.8)); set.at(p.x, p.z, e > 0 ? Math.PI : 0).sign(2.4, 0.84, 0, 0.72, 0, art, { glow: 0.15, both: true }); }
    const p = lane(LANE.end - 1, e * (LANE.poolHalf + 3.4)); flag(set.at(p.x, p.z, Math.PI / 2), e > 0 ? NETNODE_FLAG : KRAFTWERK_FLAG, { pole: 5.4, w: 1.05, h: 3.6, banner: true });
  }
  const q = lane(LANE.end + 0.3, 0); set.at(q.x, q.z, -Math.PI / 2).solid(11, 1.2, 0.3, 0, 0).box(11, 0.05, 0.05, 0, 0.95, 0, 0xf07818);
}

function basin(set, on) {
  const f = along(set), a = LANE.l, b = LANE.l + LANE.pool, W = LANE.poolHalf, y = LANE.water, G = (s, u) => { const p = lane(s, u); return set.ground(p.x, p.z); };
  const crease = (s, u) => Math.sin(s * 3.1 + u) * 0.03 + Math.sin(s * 7.3) * 0.02;
  // the tarpaulin: up out of the water, over the rim and down its other side; darker below
  for (const e of [-1, 1]) sheet(f, range(a - 0.6, b + 0.6, 40), [W - 0.5, W - 0.1, W + 0.15, W + 0.5, W + 0.85].map((u) => e * u), (s, u) => { const k = Math.abs(u) - W; return y + (k < -0.3 ? -0.45 : k < 0 ? 0.06 : k < 0.3 ? 0.42 : k < 0.6 ? 0.5 : 0.2) + crease(s, u) * (k < 0 ? 0.4 : 1.6); }, BLUE);
  sheet(f, [a - 0.8, a - 0.15, a + 0.15, a + 0.6], range(-W - 0.1, W + 0.1, 12), (s, u) => y + (s < a ? 0.02 : -0.45 * Math.min(1, (s - a) / 0.5)) + crease(u * 1.4, s) * 0.3, BLUE);
  sheet(f, [b - 0.6, b - 0.1, b + 0.2, b + 0.9], range(-W - 0.1, W + 0.1, 12), (s, u) => y + (s < b - 0.4 ? -0.45 : s < b ? 0 : 0.05) + crease(u * 1.4, s) * 0.3, BLUE);
  if (!on) sheet(f, [a, b], [-W, W], () => y - 0.44, 0x1a62b4);
  // the snow it is laid over, in lumps, and the red cords to their pegs
  for (const e of [-1, 1]) {
    sheet(f, range(a - 2.4, b + 1.4, 26), [W + 0.55, W + 0.9, W + 1.5, W + 2.1].map((u) => e * u), (s, u) => { const k = Math.abs(u) - W; return k < 0.7 ? y + 0.3 : k < 1 ? y + 0.42 + Math.sin(s * 2.7) * 0.09 : k < 1.6 ? y + 0.3 + Math.sin(s * 1.7 + 1) * 0.1 : G(s, u) - 0.08; }, SNOW);
    for (let s = a; s < b; s += 1.15) {
      f.ball(0.2 + set.rand() * 0.16, -e * (W + 1.2 + set.rand() * 0.5), y + 0.32, s + set.rand(), set.rand() < 0.5 ? SNOW : SHADE, { seg: 6, rings: 4 });
      if (s < a + 9) { f.rod([-e * (W + 0.8), y + 0.42, s], [-e * (W + 1.75), y + 0.32, s + 0.2], 0.012, RED); f.rod([-e * (W + 1.75), y + 0.05, s + 0.2], [-e * (W + 1.8), y + 0.45, s + 0.2], 0.018, 0x2a2d31); }
    }
    for (const s of [a - 0.6, b + 0.8]) for (let i = 0; i < 5; i++) f.cyl(0.035, 0.035, 0.42, -e * (W + 1.1), y + 0.2 + i * 0.42, s, i % 2 ? 0x15171a : 0xf4cf1c, { seg: 8 });
  }
  if (!on) return;
  // the water
  const g = new THREE.PlaneGeometry(LANE.pool + 0.2, W * 2 + 0.1, 1, 1).rotateX(-Math.PI / 2), m = new THREE.MeshStandardNodeMaterial({ color: 0x0f6fc4, roughness: 0.09, metalness: 0.05, transparent: true, opacity: 0.86 });
  const P = positionWorld, t = time, w = (kx, kz, v) => sin(P.x.mul(kx).add(P.z.mul(kz)).add(t.mul(v)));
  m.normalNode = transformNormalToView(normalLocal.add(vec3(w(2.1, 3.3, 2.2).add(w(-4.7, 2.9, 3.1)).mul(0.05), 0, w(3.7, -2.3, 1.7).add(w(1.3, 6.1, 2.7)).mul(0.05))).normalize());
  const water = new THREE.Mesh(g, m), c = lane((a + b) / 2, 0); water.position.set(c.x, y - 0.03, c.z); water.receiveShadow = true; water.name = 'Season\'s end water'; g.computeBoundingSphere(); g.boundingSphere.center.set(c.x, y, c.z);
  set.group.add(water); set.disposals.push(() => { g.dispose(); m.dispose(); });
  sheet(f, [a + 0.3, b - 0.3], [-W + 0.1, W - 0.1], () => y - 0.44, 0x1a66bd);
  for (let i = 0; i < 26; i++) { const s = a + 0.5 + set.rand() * (LANE.pool - 1), u = (W - 0.25 - set.rand() * 0.35) * (i % 2 ? 1 : -1); f.box(0.12 + set.rand() * 0.25, 0.05, 0.1 + set.rand() * 0.2, -u, y - 0.03, s, 0xe6f2fa, { yaw: set.rand() * 3 }); }
}

function deckchair(f, taken, hex = RED) {
  f.rod([-0.3, 0.05, 0.5], [-0.3, 0.95, -0.42], 0.018, TIMBER); f.rod([0.3, 0.05, 0.5], [0.3, 0.95, -0.42], 0.018, TIMBER); f.rod([-0.3, 0.02, -0.4], [-0.3, 0.55, 0.45], 0.018, TIMBER); f.rod([0.3, 0.02, -0.4], [0.3, 0.55, 0.45], 0.018, TIMBER);
  f.face([[-0.27, 0.5, 0.45], [0.27, 0.5, 0.45], [0.27, 0.36, 0.05], [-0.27, 0.36, 0.05]], hex); f.face([[-0.27, 0.36, 0.05], [0.27, 0.36, 0.05], [0.27, 0.95, -0.42], [-0.27, 0.95, -0.42]], hex);
  if (taken) f.person(0, 0.02, 0, { kind: f.set.rand() < 0.5 ? 'summer' : 'winter', pose: 'bench', y: -0.06, beat: 3 });
}

function party(set, on) {
  const m = LANE.l + LANE.pool / 2;
  // along the basin's north side, towards the Bolgen Plaza: deckchairs in two rows, benches, people standing behind
  if (on) {
    for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) { const p = lane(LANE.l - 1 + i * 1.5, LANE.poolHalf + 3.7 + r * 1.9); deckchair(set.at(p.x, p.z, (set.rand() - 0.5) * 0.3), set.rand() < 0.75, r && i % 4 === 0 ? 0xf0ead8 : RED); }
    const b = lane(m, LANE.poolHalf + 9.4);
    standing(set.at(b.x, b.z, 0), 34, 22, 4.4, { poses: ['cheer', 'clap', 'stand', 'wave', 'drink', 'phone'], jump: 0.06, beat: 5, yaw: 0, turn: 0.4 });
    // two rows down both sides of the lane, thicker to the top
    for (const e of [-1, 1]) for (let i = 0; i < 34; i++) { const s = 1 + Math.pow(set.rand(), 1.3) * 48, p = lane(s, e * (LANE.half + 3.7 + set.rand() * 2.2)); set.at(p.x, p.z, e > 0 ? 0 : Math.PI).person(0, 0, (set.rand() - 0.5) * 0.6, { kind: set.rand() < 0.3 ? 'summer' : 'winter', pose: ['stand', 'clap', 'cheer', 'phone', 'wave', 'drink'][i % 6], jump: i % 6 === 2 ? 0.07 : 0, beat: 5 }); }
  }
  // the music and the speaker on the south side: a white pavilion on a deck of pallets, its loudspeakers
  const d = lane(m + 1, -LANE.poolHalf - 7), D = set.at(d.x, d.z, Math.PI);
  D.box(6, 0.35, 4.6, 0, 0, 0, 0xb28a5a).solid(6, 1.2, 4.6, 0, 0); pagoda(D.at(0, 0, 0, { level: true, y: 0.35 }), { s: 4.4, eave: 2.5, peak: 4.4, open: ['front', 'left', 'right'], solid: false });
  D.box(2.6, 0.95, 0.7, 0, 0.35, 0.9, 0x15171a).sign(2.5, 0.85, 0, 0.84, 1.26, { text: 'DJ Schneeschmelze', bg: '#0a4fae', fg: '#fff', weight: 900 }, { glow: 0.8 });
  for (const e of [-1, 1]) { D.box(0.62, 1.7, 0.6, e * 3.5, 0, 1.6, 0x16181b).cyl(0.22, 0.22, 0.03, e * 3.5, 1.2, 1.9, 0x3a3e43, { pitch: Math.PI / 2, seg: 14 }).cyl(0.24, 0.24, 0.03, e * 3.5, 0.55, 1.9, 0x3a3e43, { pitch: Math.PI / 2, seg: 14 }); }
  if (on) { D.person(-0.4, 0.2, 0, { kind: 'summer', pose: 'clap', y: 0.35, jump: 0.05, beat: 5, keep: true }); D.person(0.7, 0.1, 0.1, { kind: 'winter', pose: 'wave', y: 0.35, keep: true }); }
  // the jury at its table by the water's end
  const j = lane(LANE.l + LANE.pool - 1, -LANE.poolHalf - 4), J = set.at(j.x, j.z, Math.PI);
  J.box(3, 0.05, 0.7, 0, 0.72, 0, TIMBER).box(2.9, 0.66, 0.02, 0, 0.06, 0.34, 0xf4f4f0).sign(2.8, 0.55, 0, 0.4, 0.36, { text: 'JURY', bg: '#f4d21f', fg: '#111', weight: 900 }).solid(3, 0.9, 0.8, 0, 0);
  if (on) for (let i = 0; i < 3; i++) J.person(-1 + i, -0.55, 0, { kind: 'coat', pose: i === 1 ? 'clap' : 'stand', keep: i === 1 });
  // the igloo with its banner beside the run-in, and the shelter of blocks round its door
  const g = lane(30, 10.5), I = set.at(g.x, g.z, 0);
  for (let r = 0; r < 7; r++) { const a0 = r / 7 * Math.PI / 2, a1 = (r + 1) / 7 * Math.PI / 2, n = Math.max(5, Math.round(18 * Math.cos(a0))); for (let i = 0; i < n; i++) { const t = (i + (r % 2) / 2) / n * Math.PI * 2, R = 2.7, h = R * (Math.sin(a1) - Math.sin(a0)); if (r < 3 && Math.cos(t) > 0.93) continue; I.box(2 * Math.PI * R * Math.cos((a0 + a1) / 2) / n * 0.97, h * 1.04, 0.36, Math.sin(t) * R * Math.cos((a0 + a1) / 2), R * Math.sin(a0) - 0.05, Math.cos(t) * R * Math.cos((a0 + a1) / 2), (i + r) % 3 ? SNOW : SHADE, { yaw: t, pitch: -(a0 + a1) / 2 * 0.9 }); } }
  I.box(1, 1.5, 0.08, 0, 0, 2.72, 0x7a5230).solid(5.4, 2.6, 5.4, 0, 0); I.sign(3.4, 0.7, 0, 2.2, 2.75, { text: 'IGLU-BAR', bg: '#54708a', fg: '#fff', weight: 900 }, { glow: 0.5, pitch: -0.3 });
  // stalls, tables, parasols between the basin and the terrace; the board with the rules at the top
  const s1 = lane(LANE.l + LANE.pool + 6, 12.5), s2 = lane(LANE.l - 7, 13), s3 = lane(LANE.l - 12.5, 13);
  if (on) set.at(s1.x, s1.z, 0.35).sound('festival-grill', 0, 1.1, 0, { level: 0.9, ref: 2.5, range: 25, hours: [9.5, 18.5] });
  stall(set.at(s1.x, s1.z, 0.35), { w: 3.6, sign: { text: 'Bratwurst', bg: '#a02a20', fg: '#fff' }, keeper: on }); stall(set.at(s2.x, s2.z, 0), { w: 3.4, sign: { text: 'Kafi Luz', bg: '#5a3a22', fg: '#fff' }, keeper: on }); stall(set.at(s3.x, s3.z, 0), { w: 3.4, sign: { text: 'Anmeldung', bg: '#0a4fae', fg: '#fff' }, keeper: on });
  if (on) {
    for (const [s, u] of [[LANE.l + 1, 17.5], [LANE.l + 5, 18], [LANE.l + 9, 17.5], [LANE.l + 13, 18]]) { const p = lane(s, u), T = set.at(p.x, p.z, Math.PI / 2); beerTable(T, { n: 6 }); const q = set.at(p.x + 1.4, p.z, 0); q.cyl(0.03, 0.03, 2.5, 0, 0, 0, TIMBER, { seg: 6 }).cyl(1.5, 0.05, 0.5, 0, 2.2, 0, 0xf4ecd6, { seg: 8, open: true, bucket: 'cloth', glow: 0.2 }); }
    for (const [s, u] of [[LANE.l - 4, 18], [LANE.l + 19, 14], [LANE.l + 20, -9]]) { const p = lane(s, u); barTable(set.at(p.x, p.z, 0), { n: 3 }); }
  }
  const cb = lane(LANE.l - 1.2, 13.2); craftBeerStand(set.at(cb.x, cb.z, 0), { on });
  const r = lane(1, 7.4), Rl = set.at(r.x, r.z, Math.PI / 2 - 0.3); for (const e of [-0.75, 0.75]) Rl.cyl(0.04, 0.04, 2.1, e, 0, 0, TIMBER, { seg: 6 }); Rl.sign(1.7, 1.5, 0, 1.45, 0.05, rules);
  // the yellow snow gun at the crest, retired till next winter; the flags of the place
  const c = lane(0, -8), C = set.at(c.x, c.z, -0.8);
  C.cyl(0.62, 0.55, 1.1, 0, 1.3, -0.5, 0xf2c200, { pitch: 1.2, seg: 16 }).cyl(0.5, 0.5, 0.05, 0, 1.66, 0.5, 0x2a2d31, { pitch: 1.2, seg: 16 }).rod([0, 0.3, 0], [0, 1.6, 0], 0.09, 0x4a4f55); for (const a of [0, 2.1, 4.2]) C.rod([0, 0.5, 0], [Math.sin(a) * 1.1, 0.05, Math.cos(a) * 1.1], 0.05, 0x4a4f55); C.solid(1.6, 2, 1.6, 0, 0);
  for (let i = 0; i < 4; i++) { const p = lane(LANE.l + 1 + i * 5, 21); flag(set.at(p.x, p.z, 0.4), i % 2 ? { text: 'DAVOS', bg: '#ffffff', fg: '#16357f', weight: 900 } : 0xc8202b, { pole: 5.4, w: 1.6, h: 1 }); }
}

export const closing = {
  id: 'closing',
  places: [{ x: -430, z: 640 }],
  slopes: true, // (it stands on the foot of a run)
  build({ phase, winter = true }) {
    const set = new EventSet('Season\'s end', { winter, seed: 41 }), on = phase === 'on';
    set.hours = [9, 19];
    run(set); basin(set, on); party(set, on);
    return set.part();
  },
  closures: () => [],
  clear: () => [[[-382, 624], [-382, 652], [-474, 654], [-474, 618], [-440, 616]]]
};
