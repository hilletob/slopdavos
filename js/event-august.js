import * as THREE from 'three/webgpu';
import { craftBeerStand } from './event-craft-beer.js';
import { EventSet, beerTable, during, fence, flag, lampString, stage, stall, standing, streetSignals, tent } from './event-kit.js';
import { shoreRing } from './seeli-park-data.js';
import { QUALITY } from './quality.js';
import { addLevelArea, trodHeight } from './terrain.js';
import { DroneSky, SKY, bonfires, fountains, launchField, skyPoint, sky } from './drone-show.js';
import { DESK } from './drone-show-data.js';
import { PaperFlags } from './paper-flags.js';

// js/event-august.js
// 1 August at the Seehofseeli in Davos Dorf (js/event-world.js puts it up), after the pictures of the celebrations of 2021
// to 2023 and an aerial view: the wooden deck like a cloud in the pond with its bridge, the stage before the gable of the
// Hotel Parsenn, tables in rows on the deck and the lawn, the soup ladled out by the government, tents, flags, the brass
// band by day and a concert in the evening; the Promenade between the Parsennbahn and the Hotel Weber full of stalls. At
// 20, 21 and 22 o'clock the water plays in coloured light, from dusk on fires burn on the slopes, and at 22:15 the drones
// go up over the meadow behind the railway (js/drone-show.js). No fireworks: Davos does not allow any.
// Made up: the sponsors, the stalls, the figures of the drones, who sits where. The clock's minute is a second here.

const RED = 0xd3202a, BLUE = 0x1f56b5, PLANK = [0x8f897e, 0x878176, 0x979085], BARK = [0x6b4731, 0x62412d, 0x734d36], BLACK = 0x15171a, GOLD = 0xd8a63a;
const cross = (g, x, y, s) => { g.fillStyle = '#fff'; g.fillRect(x - s * 0.095, y - s * 0.31, s * 0.19, s * 0.62); g.fillRect(x - s * 0.31, y - s * 0.095, s * 0.62, s * 0.19); };
const swiss = { key: 'swiss', ppm: 70, draw(g, W, H) { g.fillStyle = '#d3202a'; g.fillRect(0, 0, W, H); cross(g, W / 2, H / 2, H); } };
const banner = { key: 'banner', ppm: 60, draw(g, W, H) { g.fillStyle = '#d3202a'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) g.fillRect(0, H * (0.52 + i * 0.13), W, H * 0.055); cross(g, W / 2, H * 0.25, W * 0.92); } };
// (Davos: a cross, the quarters blue and yellow; Graubünden: the ibex, the blue and yellow cross, the grey league's black and white)
const davos = { key: 'davos', ppm: 70, draw(g, W, H) { const b = '#1c4fa0', y = '#f2c12e'; for (const [i, k] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const d = i === k; g.fillStyle = d ? b : y; g.fillRect(i * W / 2, k * H / 2, W / 2, H / 2); g.fillStyle = d ? y : b; g.fillRect(i ? W / 2 : W * 0.42, k * H / 2, W * 0.08, H / 2); g.fillRect(i * W / 2, k ? H / 2 : H * 0.38, W / 2, H * 0.12); } } };
const canton = { key: 'canton', ppm: 70, draw(g, W, H) { g.fillStyle = '#e9e9e6'; g.fillRect(0, 0, W, H); g.fillStyle = '#16181b'; g.fillRect(0, 0, W * 0.25, H * 0.5); g.fillStyle = '#1c4fa0'; g.fillRect(W * 0.5, 0, W * 0.25, H * 0.25); g.fillRect(W * 0.75, H * 0.25, W * 0.25, H * 0.25); g.fillStyle = '#f2c12e'; g.fillRect(W * 0.75, 0, W * 0.25, H * 0.25); g.fillRect(W * 0.5, H * 0.25, W * 0.25, H * 0.25); g.fillStyle = g.strokeStyle = '#16181b'; g.lineWidth = W * 0.035; g.fillRect(W * 0.34, H * 0.68, W * 0.34, H * 0.12); for (const x of [0.36, 0.44, 0.58, 0.65]) g.fillRect(W * x, H * 0.78, W * 0.03, H * 0.16); g.fillRect(W * 0.29, H * 0.58, W * 0.1, H * 0.13); g.beginPath(); g.arc(W * 0.46, H * 0.66, W * 0.13, Math.PI, Math.PI * 1.75); g.stroke(); } };
const beach = (key, text, bg, fg) => ({ key: `beach-${key}`, ppm: 60, draw(g, W, H) { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.save(); g.translate(W * 0.54, H * 0.54); g.rotate(-Math.PI / 2); g.fillStyle = fg; g.font = `900 ${W * 0.5}px Helvetica, Arial`; g.fillText(text, 0, 0, H * 0.82); g.restore(); } });
const board = (key, title, lines, bg = '#22301f') => ({ key: `board-${key}`, ppm: 90, draw(g, W, H) { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = '#8a6238'; g.lineWidth = W * 0.035; g.strokeRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = `800 ${H * 0.14}px Georgia, serif`; g.fillText(title, W / 2, H * 0.15, W * 0.86); g.textAlign = 'left'; g.font = `600 ${H * 0.088}px Helvetica, Arial`; lines.forEach(([a, b], i) => { const y = H * (0.34 + i * 0.125); g.textAlign = 'left'; g.fillText(a, W * 0.08, y, W * 0.62); g.textAlign = 'right'; g.fillText(b, W * 0.92, y); }); } });

// --- The place --------------------------------------------------------------------------------------------------------------------------
/** The pond's water level, the deck's top */
export const WATER = -3.2, DECK_Y = -2.78;
const DECK = { x: 721, z: -1428 };
/** The deck's outline: a cloud of four lobes; the bridge to the bank */
export const deckRing = Array.from({ length: 40 }, (_, i) => { const a = i * Math.PI / 20, r = 10.9 + 1.25 * Math.cos(4 * a + 0.7); return [DECK.x + Math.sin(a) * r, DECK.z + Math.cos(a) * r]; });
const BRIDGE = { a: [704.2, -1441.2], b: [713.6, -1434.4], w: 3 };
const bx = BRIDGE.b[0] - BRIDGE.a[0], bz = BRIDGE.b[1] - BRIDGE.a[1], bl = Math.hypot(bx, bz), BYAW = Math.atan2(bx, bz);
export const bridgeRing = [[1, 0], [-1, 0], [-1, 1], [1, 1]].map(([s, k]) => [BRIDGE.a[0] + bx * k - s * (bz / bl) * BRIDGE.w / 2, BRIDGE.a[1] + bz * k + s * (bx / bl) * BRIDGE.w / 2]);
const inRing = (ring, x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, az] = ring[i], [cx, cz] = ring[j]; if ((az > z) !== (cz > z) && x < (cx - ax) * (z - az) / (cz - az) + ax) c = !c; } return c; };
const onDeck = (x, z) => inRing(deckRing, x, z) || inRing(bridgeRing, x, z);
const ground = (x, z) => (onDeck(x, z) ? DECK_Y : trodHeight(x, z));
export const pond = () => ({ ring: shoreRing(), decks: [deckRing, bridgeRing], y: WATER });

// (the deck carries whoever walks on it, while it stands: terrain.js keeps its platforms for good, this one says NaN)
let up = false, laid = false;
function deckCarries(on) {
  up = on;
  if (laid) return;
  laid = true;
  for (const r of [deckRing, bridgeRing]) addLevelArea(r.flat(), () => (up ? DECK_Y : NaN));
}

const STAGE = { x: 685.4, z: -1419.4, yaw: 2 };

function deck(set) {
  // planks across, cut to the outline; its edge and the posts it stands on
  const f = set.at(0, 0, 0, 0), step = 0.5;
  for (let x = DECK.x - 13, i = 0; x < DECK.x + 13; x += step, i++) {
    const cut = [];
    for (let k = 0; k < deckRing.length; k++) { const [ax, az] = deckRing[k], [cx, cz] = deckRing[(k + 1) % deckRing.length], m = x + step / 2; if ((ax > m) !== (cx > m)) cut.push(az + (cz - az) * (m - ax) / (cx - ax)); }
    cut.sort((p, q) => p - q);
    for (let k = 0; k + 1 < cut.length; k += 2) f.box(step - 0.02, 0.06, cut[k + 1] - cut[k], x + step / 2, DECK_Y - 0.06, (cut[k] + cut[k + 1]) / 2, PLANK[(i * 7) % 3]);
  }
  deckRing.forEach(([x, z], i) => { const [cx, cz] = deckRing[(i + 1) % 40]; f.face([[x, WATER - 0.3, z], [cx, WATER - 0.3, cz], [cx, DECK_Y - 0.02, cz], [x, DECK_Y - 0.02, z]], 0x6f675c); });
  const b = set.at((BRIDGE.a[0] + BRIDGE.b[0]) / 2, (BRIDGE.a[1] + BRIDGE.b[1]) / 2, BYAW, DECK_Y);
  for (let z = -bl / 2 + 0.15, i = 0; z < bl / 2 + 0.6; z += 0.3, i++) b.box(BRIDGE.w, 0.06, 0.28, 0, -0.055, z, PLANK[i % 3]);
  for (const s of [-1, 1]) b.box(0.14, 0.22, bl, s * 1.4, -0.26, 0, 0x6f675c);
  // a rope on posts round it, red and white, open to the bridge
  const posts = [];
  for (let i = 0; i < 40; i += 1) { const [x, z] = deckRing[i], k = 0.975; posts.push(Math.hypot(x - BRIDGE.b[0], z - BRIDGE.b[1]) < 3.3 ? null : [DECK.x + (x - DECK.x) * k, DECK.z + (z - DECK.z) * k]); }
  posts.forEach((p, i) => {
    if (!p) return;
    f.cyl(0.035, 0.035, 0.95, p[0], DECK_Y, p[1], 0xe8e6df, { seg: 6 });
    const q = posts[(i + 1) % 40];
    if (q) for (let k = 0; k < 4; k++) { const y = (t) => DECK_Y + 0.9 - 0.6 * t * (1 - t), at = (t) => [p[0] + (q[0] - p[0]) * t, y(t), p[1] + (q[1] - p[1]) * t]; f.rod(at(k / 4), at((k + 1) / 4), 0.018, k % 2 ? 0xf2f0ea : RED, { seg: 4 }); }
  });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.cyl(0.04, 0.04, 0.95, s * 1.42, 0, -bl / 2 + 0.6 + i * 3, 0xe8e6df, { seg: 6 });
  for (const s of [-1, 1]) b.rod([s * 1.42, 0.9, -bl / 2 + 0.6], [s * 1.42, 0.9, bl / 2 - 0.9], 0.018, RED, { seg: 4 });
  // the tables: pairs in five rows, an aisle down the middle towards the stage
  const t = set.at(DECK.x, DECK.z, STAGE.yaw - Math.PI / 2);
  for (let r = -2; r <= 2; r++) for (const x of [-4.4, -2.1, 2.1, 4.4]) beerTable(t.at(x, r * 3.05), { n: 2 + Math.floor(set.rand() * 4), glow: 0.12 });
  // two sunshades, the lanterns' mast in the middle, their strings to the edge
  for (const [x, z, hex] of [[-3.2, -1.5, RED], [3.2, 4.6, 0xe88327]]) { const p = t.at(x, z); p.cyl(0.03, 0.03, 2.5, 0, 0, 0, 0xe8e6df, { seg: 6 }); p.cyl(1.35, 0.03, 0.55, 0, 2.05, 0, hex, { seg: 8, open: true, bucket: 'cloth' }); }
  f.cyl(0.07, 0.05, 5, DECK.x, DECK_Y, DECK.z, 0x8b9196, { seg: 8 }); f.solid(0.3, 4, 0.3, DECK.x, DECK.z, { y: DECK_Y });
  for (let i = 0; i < 8; i++) { const p = posts[(i * 5 + 1) % 40] || posts[(i * 5 + 3) % 40]; if (!p) continue; f.cyl(0.05, 0.04, 2.9, p[0], DECK_Y, p[1], 0x8b9196, { seg: 6 }); lampString(set, [DECK.x, DECK_Y + 4.9, DECK.z], [p[0], DECK_Y + 2.8, p[1]], { sag: 0.5, step: 1.25, colours: LANTERNS, r: 0.17, lantern: true }); }
}
const LANTERNS = [0xff3b2f, 0xfff1d8, 0xffa52e, 0xff3b2f, 0xffd95e];

function water(set) {
  const f = set.at(0, 0, 0, 0);
  // the little parasols that stand in the pond
  [[737, -1428], [741.5, -1423.5], [746, -1427], [748.5, -1421], [743, -1417], [749, -1413.5], [738.5, -1411], [744, -1408], [735, -1417.5]].forEach(([x, z], i) => {
    const h = 1.1 + (i % 3) * 0.16;
    f.cyl(0.05, 0.05, h, x, WATER, z, 0xdfe5d8, { seg: 6 }); f.cyl(0.62, 0.08, 0.3, x, WATER + h - 0.06, z, [0xa8d48a, 0xb9dd9a, 0xf09ab4, 0xa8d48a, 0xf3d463][i % 5], { seg: 12, glow: 0.35 });
  });
}

function stageSide(set) {
  const f = set.at(STAGE.x, STAGE.z, STAGE.yaw);
  stage(f, { w: 10, d: 6, deck: 0.9, h: 5, roof: 0x1a1c1f, back: 0x101215 });
  // the roof is arched: two more slopes of the black tarpaulin; blue and orange lamps in the back
  for (const s of [-1, 1]) f.face([[s * 5.4, 5.3, 3.5], [s * 5.4, 5.3, -3.2], [0, 6.25, -3.2], [0, 6.25, 3.5]], 0x1a1c1f);
  for (let i = 0; i < 8; i++) f.ball(0.13, -4.2 + i * 1.2, 4.35, -2.7, i % 2 ? 0xff5a2a : 0x3a6cff, { glow: 2.2, seg: 8, rings: 5 });
  for (const s of [-1, 1]) f.box(0.7, 0.3, 0.5, s * 5.1, 0, 3.1, 0x3a3532); // (a step at each side)
  for (let i = 0; i < 3; i++) { const p = f.at(-3.2 + i * 3.2, 3.75); p.box(2.2, 0.5, 0.6, 0, 0, 0, 0x8d8a83); for (let k = 0; k < 9; k++) p.ball(0.15, -0.95 + k * 0.24, 0.6, (k % 3 - 1) * 0.14, [0xf2c42e, 0xe5528d, 0x4f8a3e][k % 3], { seg: 6, rings: 4 }); p.solid(2.2, 0.7, 0.6, 0, 0); }
}

function tents(set) {
  // the drinks at the stage's side, the barley soup by the bark square, the bar on the lawn, two of the sponsors
  const sign = (f, w, text, bg, y, z, sub = '') => f.sign(w, 0.5, 0, y, z, { text, sub, bg, fg: '#fff' }, { glow: 0.9 });
  const soup = set.at(711.5, -1460, 0.2);
  tent(soup, { w: 7, l: 3.2, eave: 2.4, ridge: 3.5, open: ['front', 'left', 'right'], glow: 0.55 });
  sign(soup, 5.4, 'GERSTENSUPPE GRATIS', '#a81c24', 2.72, 1.62, 'Es schöpft die Regierung persönlich');
  for (const s of [-1, 1]) { soup.box(2.3, 0.04, 0.6, s * 1.2, 0.76, 0.7, 0xd29a45); for (const x of [-0.9, 0.9]) soup.box(0.05, 0.76, 0.5, s * 1.2 + x, 0, 0.7, 0x2f5a3c); }
  soup.solid(4.8, 0.9, 0.7, 0, 0.7);
  for (const x of [-1, 0.9]) { soup.box(0.9, 0.62, 0.6, x, 0, -0.25, 0x4d5a3a); soup.box(0.9, 0.06, 0.6, x, 0.64, -0.42, 0x4d5a3a, { pitch: -1.1 }); soup.cyl(0.24, 0.24, 0.02, x, 0.625, -0.2, 0xc08a45); }
  for (const x of [-2, 0.1, 2]) { soup.cyl(0.24, 0.3, 0.16, x, 0.8, 0.72, 0x9a6b3a, { seg: 10 }); for (let i = 0; i < 6; i++) soup.ball(0.075, x + Math.sin(i * 1.05) * 0.14, 0.98, 0.72 + Math.cos(i * 1.05) * 0.14, 0xb9783a, { seg: 6, rings: 4 }); }
  for (let i = 0; i < 3; i++) soup.cyl(0.085, 0.1, 0.34, -1.1 + i * 0.24, 0.8, 0.85, 0xf4f3ee, { seg: 8 });
  for (const [x, w] of [[-1.3, 0.1], [0.2, -0.1], [1.5, 0.05]]) soup.person(x, -0.05, w, { kind: 'landlord', pose: 'drink', hours: [11.5, 15], keep: true });
  for (let i = 0; i < 9; i++) soup.person(-2.2 + (i % 2) * 0.3 + i * 0.1, 1.7 + i * 0.75, Math.PI + (set.rand() - 0.5) * 0.5, { hours: [11.6, 14.5], pose: i % 3 ? 'stand' : 'drink' });
  const bar = set.at(746, -1464, -0.5);
  tent(bar, { w: 6, l: 3, eave: 2.4, ridge: 3.4, hex: BLUE, open: ['front', 'left', 'right'], glow: 0.4 }); sign(bar, 4.6, 'ZUM LETZTEN ZAPFEN', '#133a80', 2.7, 1.52);
  bar.box(5.2, 1.02, 0.6, 0, 0, 0.9, 0xbfc5c8); bar.solid(5.2, 1.1, 0.6, 0, 0.9); for (const x of [-1.2, -0.9, -0.6]) bar.cyl(0.03, 0.03, 0.34, x, 1.02, 0.85, 0xd9dde0, { seg: 6 }); bar.box(0.7, 0.45, 0.4, 1.4, 1.02, 0.85, 0x2a2d31);
  for (const x of [-1.6, 0.2, 1.7]) bar.person(x, 0, 0, { kind: 'landlord', keep: x === 0.2 });
  standing(bar.at(0, 3), 7, 5, 2.2, { yaw: Math.PI, poses: ['drink', 'stand'] });
  // Tents of the sponsors
  const a = set.at(690.6, -1446.5, 1.05);
  tent(a, { w: 3, l: 3, eave: 2.2, ridge: 3.2, hex: BLUE, bay: 3, open: ['front', 'left', 'right'], glow: 0.4 }); sign(a, 2.6, 'DAVOS FEIERT', '#133a80', 2.42, 1.52); a.box(2.2, 0.8, 0.6, 0, 0, 0.6, 0xf1f1ee); a.solid(2.2, 0.8, 0.6, 0, 0.6); a.person(0.3, -0.3, 0, { keep: true });
  const c = set.at(694.5, -1452.8, 1.05);
  tent(c, { w: 3, l: 3, eave: 2.2, ridge: 3.2, hex: 0xf1f1ee, bay: 3, open: ['front', 'left', 'right'], glow: 0.4 }); sign(c, 2.6, 'SPORT UNLIMITIERT', '#0f6b8c', 2.42, 1.52); c.box(2.2, 0.8, 0.6, 0, 0, 0.6, 0x1f6f94); c.solid(2.2, 0.8, 0.6, 0, 0.6); c.person(-0.2, -0.3, 0, {});
  bar.sign(1, 1.5, 3.6, 1.1, 1.6, board('bar', 'Tranksame', [['Quöllfrisch? Nein', '–'], ['Monsteiner', '7.–'], ['Rivella blau', '5.–'], ['Schnupfwetter-Tee', '4.–']]), { glow: 0.6 });
}

function lawn(set) {
  const f = set.at(730, -1465.5, -0.12);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { const x = -10 + i * 4.2; if (r === 2 && (i === 3 || i === 4)) continue; beerTable(f.at(x, 4.4 - r * 3.4), { n: 2 + Math.floor(set.rand() * 4), glow: 0.1 }); }
  craftBeerStand(f.at(5.2, -4.4, 0));
  // the bark square with its heavy tables
  const b = set.at(700.5, -1444.5, Math.atan2(-20, 29));
  b.carpet(8.5, 27, (i, k) => BARK[(i * 5 + k * 3) % 3], { step: 0.75, lift: 0.035 });
  for (const [x, z] of [[-2.4, -4], [2.4, 5.2], [2.2, 9.6]]) beerTable(b.at(x, z, 0.2), { n: 3, l: 2.6, top: 0x6b4a2e, mugs: false });
  // flags: the three at the bridge, the country's, the canton's, Davos' along the bank
  [['a', 'DAVOS FEIERT', '#ffffff', '#1c4fa0', 701.8, -1447.2], ['b', 'SPORT UNLIMITIERT', '#0f6b8c', '#ffffff', 700.9, -1441.6], ['c', 'KEIN FEUERWERK', '#d3202a', '#ffffff', 703.9, -1438.2]].forEach(([k, text, bg, fg, x, z]) => flag(set.at(x, z, 0.9), beach(k, text, bg, fg), { pole: 4.4, w: 0.85, h: 3.4 }));
  [[727, -1457.6, swiss], [734, -1455.2, canton], [741, -1450.4, davos], [717, -1470, swiss], [736, -1473, davos], [748, -1457, swiss], [694.2, -1431.5, swiss], [756.5, -1441, canton]].forEach(([x, z, art]) => flag(set.at(x, z, 0.5), art, { pole: 7, w: art === swiss ? 1.7 : 2, h: 1.7 }));
  // the desk of those who fly the drones (js/missions-drones.js: the player's place is behind it)
  const d = set.at(DESK.x, DESK.z, DESK.yaw);
  d.box(2.1, 0.05, 0.75, 0, 0.92, 0, 0x2a2d31); for (const s of [-1, 1]) d.box(0.06, 0.92, 0.7, s * 0.98, 0, 0, 0x8b9196); d.box(2, 0.5, 0.03, 0, 0.4, 0.34, BLACK);
  d.solid(2.1, 1.1, 0.75, 0, 0);
  for (const s of [-1, 1]) { d.box(0.5, 0.03, 0.34, s * 0.6, 0.97, -0.08, 0x3a3f45); d.sign(0.48, 0.32, s * 0.6, 1.16, 0.1, { key: `screen${s}`, ppm: 120, draw(g, W, H) { g.fillStyle = '#061420'; g.fillRect(0, 0, W, H); g.fillStyle = s > 0 ? '#4fe08a' : '#58b8ff'; for (let i = 0; i < 40; i++) g.fillRect(W * ((i * 37 % 97) / 97), H * ((i * 53 % 89) / 89), 3, 3); } }, { yaw: Math.PI, pitch: 0.25, glow: 2.1 }); }
  const m = d.at(-2.6, 0.5); m.cyl(0.03, 0.02, 3.2, 0, 0, 0, 0xc6ccd0, { seg: 6 }); m.ball(0.06, 0, 3.25, 0, 0x4fe08a, { glow: 2.2, seg: 6, rings: 4 }); m.rod([-0.4, 2.7, 0], [0.4, 2.7, 0], 0.012, 0xc6ccd0);
  d.box(0.9, 0.5, 0.5, -1.7, 0, -0.1, BLACK); d.solid(0.9, 0.5, 0.5, -1.7, -0.1); d.box(0.92, 0.04, 0.52, -1.7, 0.5, -0.1, 0xb9bfc3);
}

/** The Promenade from the Parsennbahn to the Hotel Weber: closed, stalls along it */
const STREET = [[686, -1453], [668, -1426], [643, -1390], [630, -1371], [621, -1352]];
const LENGTH = STREET.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - STREET[i][0], p[1] - STREET[i][1]), 0);
function onStreet(set, s, off, turn = 0) {
  for (let i = 1; i < STREET.length; i++) {
    const [ax, az] = STREET[i - 1], [cx, cz] = STREET[i], L = Math.hypot(cx - ax, cz - az);
    if (s <= L || i === STREET.length - 1) { const dx = (cx - ax) / L, dz = (cz - az) / L; return set.at(ax + dx * s + dz * off, az + dz * s - dx * off, Math.atan2(dx, dz) + turn); }
    s -= L;
  }
}
const CRAFT = 'CRAFT BEER', STALLS = [['RACLETTE SCHMELZPUNKT', '#7a2f1a'], ['CERVELAT-AMT', '#a81c24'], ['RÖTELI & REUE', '#5b1f3a'], ['NUSSTORTE', '#6b4a2e'], ['GLETSCHERGLACE (REST)', '#1f7f9c'], ['LAMPIONS', '#c4571d'], ['PARKBUSSEN-TOMBOLA', '#133a80'], ['MAGENBROT', '#8a3f1d'], ['CAPUNS', '#2f6b3a'], ['ALPKÄSE', '#9a7a1c'], ['1.-AUGUST-WEGGEN', '#a81c24'], [CRAFT, '#14295c'], ['KAFI LUTZ', '#3a2a20'], ['VERKÄSTES', '#9a7a1c']];
function promenade(set) {
  // (off: + is the side of the Hotel Parsenn; every stall looks across the street)
  STALLS.forEach(([text, bg], i) => {
    const side = i % 2 ? 1 : -1, s = 10 + Math.floor(i / 2) * 13.6 + (i % 2) * 6, f = onStreet(set, s, side * 3.55, side > 0 ? -Math.PI / 2 : Math.PI / 2);
    if (s > LENGTH - 8) return;
    if (text === CRAFT) { craftBeerStand(f, { barrels: [[-2.5, 1.6]], board: null }); return; }
    if (i % 3 === 1) stall(f, { w: 3.2, d: 2, roof: i % 2 ? 0xb3262c : 0x6b4c31, sign: { text, bg, fg: '#fff' } });
    else {
      const hex = [BLUE, 0x2f7a46, RED][(i >> 1) % 3]; // (under the street's lamps: little light of their own, and no white one, which would burn out)
      tent(f, { w: 3, l: 2.6, eave: 2.25, ridge: 3.2, bay: 3, hex, open: ['front'], glow: 0.12, solid: false });
      f.solid(3, 2.4, 2.4, 0, 0); f.sign(2.7, 0.42, 0, 2.45, 1.34, { text, bg, fg: '#fff' }, { glow: 0.9 });
      f.box(2.7, 0.95, 0.55, 0, 0, 0.8, 0xe9e5da); f.box(2.8, 0.05, 0.62, 0, 0.95, 0.8, 0xb28a5a); for (let k = 0; k < 6; k++) f.box(0.26, 0.12 + (k % 2) * 0.08, 0.26, -1.1 + k * 0.44, 1, 0.8, [0xd8a63a, 0xc4571d, 0xf0ead8, 0x7d8a4c][k % 4]);
      f.person(0.2, 0.1, 0, { keep: true });
    }
    standing(f.at(0, 2.7), 4, 3, 1.4, { yaw: Math.PI, poses: ['stand', 'drink'] });
  });
  // the banners and the lanterns over it, the people between
  for (let i = 0; i < 9; i++) {
    const s = 5 + i * 12.4;
    if (s > LENGTH - 3) break;
    const l = onStreet(set, s, 5.1), r = onStreet(set, s + 6, -5.1);
    for (const p of [l, r]) { p.cyl(0.06, 0.045, 5.6, 0, 0, 0, 0x8b9196, { seg: 6 }); p.solid(0.25, 5, 0.25, 0, 0); p.sign(0.95, 2.8, 0, 3.9, 0.52 * 0, banner, { both: true, glow: 0.12, yaw: 0 }); }
    lampString(set, [l.x, l.y + 5.4, l.z], [r.x, r.y + 5.4, r.z], { sag: 0.9, step: 1.35, colours: LANTERNS, r: 0.18, lantern: true });
    if (i) lampString(set, [l.x, l.y + 5.4, l.z], [...(() => { const q = onStreet(set, s - 6.4, -5.1); return [q.x, q.y + 5.4, q.z]; })()], { sag: 0.9, step: 1.35, colours: LANTERNS, r: 0.18, lantern: true });
    standing(onStreet(set, s + 3, 0), 7, 3.4, 9, { turn: 3.1, poses: ['stand', 'drink', 'stand', 'wave'] });
  }
  // the bouncy castle at the far end
  const c = onStreet(set, LENGTH - 7, 0.6, Math.PI);
  c.box(4.6, 0.5, 4.6, 0, 0, 0, 0xf2c42e); c.box(4.6, 1.6, 0.6, 0, 0.5, -2, RED);
  for (const s of [-1, 1]) { c.box(0.6, 1.2, 4, s * 2, 0.5, 0, RED); for (const z of [-2, 2]) { c.cyl(0.42, 0.42, 2.7, s * 2, 0, z, 0xf2c42e, { seg: 12 }); c.cyl(0.5, 0.02, 0.8, s * 2, 2.7, z, RED, { seg: 12 }); } }
  c.solid(5, 2.4, 0.9, 0, -2); for (const s of [-1, 1]) c.solid(0.9, 1.8, 4.6, s * 2, 0); c.solid(4.6, 0.5, 4.6, 0, 0);
  for (let i = 0; i < 5; i++) c.person(-1.2 + i * 0.6, -0.8 + (i * 7 % 5) * 0.4, i, { y: 0.5, pose: i % 2 ? 'cheer' : 'wave', jump: 0.35, beat: 6, scale: 0.66 + (i % 3) * 0.05, hours: [10, 21.5] });
  // the ends of it: barriers and the sign
  for (const [s, turn] of [[1.5, Math.PI], [LENGTH - 1, 0]]) { const f = onStreet(set, s, 0, turn); for (const x of [-2.6, 2.6]) { f.box(2.2, 0.16, 0.05, x, 0.9, 0, RED); f.box(0.5, 0.17, 0.055, x, 0.9, 0, 0xf4f4f0); for (const q of [-0.9, 0.9]) { f.box(0.06, 1, 0.06, x + q, 0, 0, 0x8b9196); f.box(0.08, 0.05, 0.6, x + q, 0, 0, 0x8b9196); } f.solid(2.2, 1.1, 0.2, x, 0); } f.sign(1.5, 0.7, 2.6, 1.4, 0.05, { text: 'FEST', sub: 'Durchfahrt gesperrt', bg: '#fff', fg: '#111', border: '#d3202a' }, { glow: 0.3 }); }
}

// --- By day and in the evening -----------------------------------------------------------------------------------------------------------
function byDay(day) {
  // the brass band: dark blue, on green chairs, white cloths on their stands; the conductor before them
  const f = day.at(STAGE.x, STAGE.z, STAGE.yaw, trodHeight(STAGE.x, STAGE.z) + 0.9), suit = { kind: 'coat', jacket: 0x17203c, pants: 0x141828, accent: 0x2f62c0, y: 0, keep: false };
  let k = 0;
  for (const [r, n] of [[0, 7], [1, 8], [2, 8]]) for (let i = 0; i < n; i++, k++) {
    const x = (i - (n - 1) / 2) * 1.12, z = 1.3 - r * 1.45, p = f.at(x, z, x * 0.07, { level: true });
    p.box(0.42, 0.04, 0.42, 0, 0.42, -0.1, 0x2f7a48); p.box(0.42, 0.4, 0.03, 0, 0.5, -0.32, 0x2f7a48); for (const s of [-1, 1]) p.box(0.03, 0.42, 0.4, s * 0.19, 0, -0.1, 0x2a2d31);
    p.person(0, 0.02, 0, { ...suit, pose: 'bench', sway: 0.02 });
    // (what they play: horns, trumpets, a tuba now and then, clarinets)
    const what = (k * 5) % 7;
    if (what < 3) { p.rod([0, 1.1, 0.2], [0.02, 1.02, 0.62], 0.02, GOLD, { glow: 0.1 }); p.cyl(0.03, 0.09, 0.14, 0.02, 1.01, 0.6, GOLD, { pitch: 1.5, seg: 8 }); } else if (what < 5) { p.cyl(0.05, 0.2, 0.55, 0.12, 0.85, 0.22, GOLD, { seg: 10 }); p.ball(0.15, 0.05, 0.82, 0.24, GOLD, { seg: 8, rings: 6 }); } else p.rod([0, 1.1, 0.18], [0, 0.72, 0.44], 0.022, BLACK);
    if (r < 2) { p.rod([0, 0, 0.72], [0, 0.95, 0.72], 0.012, BLACK, { seg: 4 }); p.sign(0.5, 0.42, 0, 0.92, 0.75, { key: 'stand', ppm: 90, draw(g, W, H) { g.fillStyle = '#f5f4ef'; g.fillRect(0, 0, W, H); g.fillStyle = '#1c4fa0'; g.font = `800 ${H * 0.24}px Helvetica, Arial`; g.fillText('MG DAVOS', W / 2, H * 0.42, W * 0.9); g.fillStyle = '#f2c12e'; g.fillRect(W * 0.1, H * 0.66, W * 0.8, H * 0.1); } }, { glow: 0.2 }); }
  }
  f.at(4.2, -2.3, -0.3, { level: true }).cyl(0.42, 0.42, 0.42, 0, 0.55, 0, 0xc23a2f, { pitch: 1.57, seg: 18 }); // (the big drum)
  f.person(0, 2.5, Math.PI, { kind: 'coat', jacket: BLACK, pants: BLACK, y: 0, pose: 'cheer', sway: 0.12, beat: 5, keep: true });
  const e = f.at(-4.5, 2.4, 0, { level: true }); e.person(0, 0, 0, { ...suit, pose: 'wave', keep: true }); flag(e.at(-0.36, 0.14, 0, { level: true }), davos, { pole: 3.4, w: 1.6, h: 1.6 });
  // the lectern with the red board, the speech before noon
  const l = day.at(...f.world(-3.6, 4.9), STAGE.yaw); l.box(0.62, 1.05, 0.45, 0, 0, 0, 0xc9a06a); l.box(0.72, 0.05, 0.56, 0, 1.05, 0, 0xb98d55, { pitch: 0.2 }); l.sign(0.56, 0.7, 0, 0.62, 0.24, swiss, { glow: 0.1 }); l.solid(0.7, 1.1, 0.5, 0, 0);
  l.person(0, -0.5, 0, { kind: 'coat', pose: 'wave', hours: [11.3, 12.1], keep: true, sway: 0.05 });
  // the alphorns on the lawn, looking over the pond
  const a = day.at(735.5, -1450.6, -2.62);
  for (let i = -1; i <= 1; i++) {
    const p = a.at(i * 1.7, Math.abs(i) * -0.35, i * 0.12), hat = p.person(0, 0, 0, { jacket: 0xb52a2a, pants: BLACK, accent: BLACK, kind: 'summer', pose: 'drink', scale: 1, keep: true, sway: 0.02 });
    hat.cyl(0.19, 0.19, 0.02, 0, 1.72, 0, BLACK, { seg: 14 }); hat.cyl(0.115, 0.1, 0.12, 0, 1.73, 0, BLACK, { seg: 12 });
    p.rod([-0.05, 1.5, 0.18], [0, 0.42, 2.5], 0.028, 0xd9b27a, { seg: 8 }); p.rod([0, 0.42, 2.5], [0, 0.12, 3.05], 0.05, 0xd9b27a, { seg: 8 }); p.rod([0, 0.12, 3.05], [0, 0.32, 3.42], 0.075, 0xd9b27a, { seg: 8 }); p.cyl(0.08, 0.15, 0.2, 0, 0.3, 3.4, 0xcaa066, { seg: 12, pitch: 0.4 });
  }
  standing(day.at(733, -1457, -2.7 + Math.PI * 2), 12, 9, 2.6, { poses: ['stand', 'clap', 'stand', 'wave'], turn: 0.4 });
  standing(day.at(694.2, -1423, STAGE.yaw + Math.PI), 10, 8, 1.6, { poses: ['stand', 'clap'], turn: 0.3 });
}
/** The evening; returns who holds which paper flag */
function inTheEvening(eve) {
  const held = [];
  const f = eve.at(STAGE.x, STAGE.z, STAGE.yaw, trodHeight(STAGE.x, STAGE.z) + 0.9), on = { y: 0, lit: true, keep: true, hours: [19.5, 22.2] };
  // the band: a singer, two guitars, keys, drums
  f.person(0, 2, 0, { ...on, kind: 'summer', pose: 'drink', jacket: 0xf2f0ea, sway: 0.12, beat: 7.2 }); f.rod([0, 0, 2.35], [-0.05, 1.42, 2.32], 0.012, BLACK, { seg: 4 }); f.ball(0.04, -0.05, 1.46, 2.31, 0x2a2d31, { seg: 6, rings: 4 });
  for (const [x, hex, jacket] of [[-2.8, 0xb5322a, 0x23262c], [2.8, 0x2a4b7a, 0x5b1f3a]]) { const p = f.at(x, 1.2, -x * 0.06, { level: true }); p.person(0, 0, 0, { ...on, kind: 'summer', pose: 'drink', jacket, sway: 0.1, beat: 7.2 }); p.box(0.42, 0.34, 0.07, 0.1, 0.92, 0.2, hex, { roll: 0.2 }); p.rod([-0.05, 1.12, 0.24], [-0.62, 1.34, 0.26], 0.022, 0x7a5a35, { seg: 5 }); }
  const keys = f.at(-3.6, -1, 0.4, { level: true }); keys.box(1.4, 0.1, 0.4, 0, 0.95, 0.35, BLACK); keys.box(1.3, 0.02, 0.2, 0, 1.05, 0.3, 0xf4f3ee); for (const s of [-1, 1]) keys.rod([s * 0.5, 0, 0.35], [-s * 0.3, 0.95, 0.35], 0.02, 0x8b9196); keys.person(0, -0.1, 0, { ...on, pose: 'clap', sway: 0.08, beat: 7.2 });
  const drum = f.at(0.6, -1.4, 0, { level: true }); drum.cyl(0.3, 0.3, 0.42, 0, 0.3, 0.45, 0xc23a2f, { pitch: 1.57, seg: 16 }); for (const [x, z, y] of [[-0.45, 0.3, 0.62], [0.45, 0.3, 0.62], [0.72, 0, 0.5]]) drum.cyl(0.18, 0.18, 0.2, x, y, z, 0xc23a2f, { seg: 12 }); for (const s of [-1, 1]) { drum.rod([s * 0.85, 0, 0.35], [s * 0.85, 1.2, 0.35], 0.012, 0xc6ccd0, { seg: 4 }); drum.cyl(0.24, 0.24, 0.015, s * 0.85, 1.2, 0.35, GOLD, { seg: 14 }); } drum.person(0, -0.15, 0, { ...on, pose: 'bench', sway: 0.12, beat: 7.2 });
  for (const s of [-1, 1]) f.box(0.7, 0.6, 0.4, s * 4.2, 0, -1.8, BLACK);
  // those who stand on the banks and look up to the south-east, paper flags in every other hand
  const look = Math.atan2(SKY.x - DESK.x, SKY.z - DESK.z), only = (n) => (QUALITY.mobile ? Math.round(n / 3) : n);
  const crowd = (x, z, n, w, d, yaw = look) => {
    const g = eve.at(x, z, yaw), spots = [];
    for (let tries = 0; spots.length < only(n) && tries < n * 14; tries++) {
      const px = (eve.rand() - 0.5) * w, pz = (eve.rand() - 0.5) * d, [wx, wz] = g.world(px, pz), sx = wx - DESK.x, sz = wz - DESK.z, ahead = sx * Math.sin(look) + sz * Math.cos(look), side = sx * Math.cos(look) - sz * Math.sin(look);
      if (Math.hypot(sx, sz) < 3.6 || (ahead < 1 && ahead > -11 && Math.abs(side) < 3) || (ahead >= 1 && Math.abs(side) < 4 + ahead * 0.35) || inRing(POND, wx, wz) || spots.some((s) => Math.hypot(s[0] - px, s[1] - pz) < 0.7)) continue;
      spots.push([px, pz]);
      const turn = (eve.rand() - 0.5) * 0.7, i = spots.length, pose = i % 2 ? 'wave' : ['stand', 'clap', 'stand', 'cheer'][(i >> 1) % 4];
      g.person(px, pz, turn, { pose, keep: true, scale: i % 9 === 4 ? 0.68 : 0.93 + eve.rand() * 0.13, sway: 0.05, beat: 2.2, hours: [20.2, 0.5] });
      if (pose === 'wave' && i % 9 !== 4) held.push({ p: eve.crowd[eve.crowd.length - 1], art: [swiss, davos, canton][i % 3 ? 0 : 1 + (i >> 2) % 2] });
    }
  };
  const POND = pond().ring;
  crowd(726, -1452.5, 34, 20, 6); crowd(701, -1440, 22, 8, 12); crowd(742, -1443, 12, 9, 5); crowd(694.8, -1424, 18, 9, 2.4, STAGE.yaw + Math.PI); crowd(706, -1455, 10, 7, 6);
  return held;
}

/** Where the fires burn: as near to their real places as they are seen from the town */
export const FIRES = [{ x: -834, z: -781, name: 'Strela Alp' }, { x: -2718, z: 3207, name: 'Stafelalp' }, { x: -794, z: 2462, name: 'Clavadeleralp' }];
function fireSite(set, q) {
  const f = set.at(q.x, q.z, Math.atan2(720 - q.x, -1430 - q.z));
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 1.15 - (i % 4) * 0.16; f.rod([Math.sin(a) * r, 0, Math.cos(a) * r], [-Math.sin(a) * 0.2, 2.1 + (i % 3) * 0.3, -Math.cos(a) * 0.2], 0.09, [0x4a3524, 0x2c211a, 0x5a4029][i % 3], { seg: 6 }); }
  f.solid(2, 2, 2, 0, 0);
  for (let i = 0; i < 9; i++) { const a = 0.4 + i * 0.62, r = 5.4 + (i % 3) * 0.7; f.person(Math.sin(a) * r, Math.cos(a) * r, a + Math.PI, { hours: [20.3, 0.5], pose: ['stand', 'drink', 'stand', 'wave'][i % 4] }); }
  for (const a of [2.2, 3.6]) f.at(Math.sin(a) * 4.6, Math.cos(a) * 4.6, a).box(1.8, 0.36, 0.36, 0, 0, 0, 0x5a4029);
}

function field(set) {
  const line = [[-27, 15], [27, 15], [27, -15], [-27, -15], [-27, 15]].map(([x, z]) => { const p = skyPoint(x, 0, z); return [p[0], p[2]]; });
  fence(set, line, { h: 1.4, feet: 0x6a6e70 });
  const P = launchField(), f = set.at(0, 0, 0, 0), yaw = DESK.yaw;
  for (let i = 0; i < P.length; i += 3) { const [x, y, z] = skyPoint(P[i], P[i + 1], P[i + 2]); f.box(0.6, 0.07, 0.6, x, y - 0.27, z, BLACK, { yaw }); }
  const s = set.at(...(() => { const p = skyPoint(0, 0, 15.2); return [p[0], p[2]]; })(), DESK.yaw + Math.PI);
  s.sign(3, 1, 0, 1, 0.1, { text: 'DROHNEN SCHLAFEN', sub: 'Bitte nicht füttern. Start 22.15 Uhr', bg: '#0c2340', fg: '#fff' }, { glow: 0.5 });
  const v = set.at(...(() => { const p = skyPoint(31, 0, 4); return [p[0], p[2]]; })(), DESK.yaw); v.person(0, 0, 0, { hours: [18, 0.5] }); v.person(1.2, 0.5, 2, { hours: [18, 0.5], pose: 'drink' });
}
function drones(set) {
  const P = launchField(), f = set.at(0, 0, 0, 0), yaw = DESK.yaw;
  for (let i = 0; i < P.length; i += 3) { const [x, y, z] = skyPoint(P[i], P[i + 1], P[i + 2]); f.box(0.16, 0.07, 0.16, x, y - 0.18, z, 0x3a3f45, { yaw }); for (const q of [0.785, 2.356]) f.box(0.42, 0.02, 0.03, x, y - 0.12, z, 0x8b9196, { yaw: yaw + q }); }
}

/** The water plays at 20, 21 and 22 o'clock, this many minutes (seconds of the game) */
export const PLAYS = { at: [20, 21, 22], minutes: [22, 22, 12] };
export const playing = (minute) => { for (let i = 0; i < 3; i++) { const s = minute - PLAYS.at[i] * 60; if (s >= 0 && s < PLAYS.minutes[i]) return Math.min(1, s / 1.5, (PLAYS.minutes[i] - s) / 1.5); } return 0; };

export const august = {
  id: 'august',
  places: [{ x: 712, z: -1440 }, { x: 655, z: -1407 }],
  build() {
    deckCarries(true); // (so that whatever asks for the ground finds it; the world shows and hides it)
    const set = new EventSet('1 August', { seed: 81, ground, atlas: 2048 }), day = new EventSet('1 August by day', { seed: 82, ground, atlas: 512 }), eve = new EventSet('1 August in the evening', { seed: 83, ground, atlas: 512 }), laidOut = new EventSet('1 August drones', { seed: 84, ground });
    deck(set); water(set); stageSide(set); tents(set); lawn(set); promenade(set); field(set); drones(laidOut);
    for (const q of FIRES) fireSite(set, q);
    // (the brass band by day, silent for the speech before noon)
    set.murmur = 'festival-crowd';
    for (const hours of [[10.5, 11.3], [12.1, 18]]) set.at(STAGE.x, STAGE.z, STAGE.yaw).sound('festival-brass', 0, 2, 0, { level: 0.32, ref: 14, range: 190, hours });
    byDay(day); const held = inTheEvening(eve);
    // What moves and what comes and goes hangs on one mesh of nothing, out of reach of the set's own look round (js/event-kit.js)
    const host = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3)), new THREE.MeshBasicNodeMaterial());
    host.name = '1 August moving'; host.frustumCulled = false; host.userData.keepCpu = true;
    host.geometry.computeBoundingSphere = () => {}; host.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(DECK.x, 0, DECK.z), Infinity); // (the fires are seen from everywhere)
    for (const s of [day, eve, laidOut]) { s.build(); host.add(s.group); }
    const papers = new PaperFlags(held, '1 August paper flags'); host.add(papers.group);
    set.colliders.push(...day.colliders);
    const jet = (x, z, h, o = {}) => ({ x, y: WATER, z, h, ...o });
    const quiet = fountains([jet(742, -1413, 6.5, { drops: 44 }), jet(737.5, -1402, 2.8), jet(751, -1417, 3), jet(706.5, -1420, 2.6), jet(735, -1435, 2.4)].map((j) => ({ drops: 24, ...j })));
    const show = fountains(Array.from({ length: 18 }, (_, i) => { const s = i / 17; return jet(705.5 + 45 * s, -1415 + 9 * Math.sin(Math.PI * s), 8 + 5 * Math.sin(Math.PI * s) + (i === 5 ? 2.5 : 0), { hue: 0.02 * i, drops: QUALITY.mobile ? 20 : 44 }); })
      .concat(Array.from({ length: 21 }, (_, i) => { const s = Math.floor(i / 3), x = 709 + s * 6.4, z = -1412.6 + 7 * Math.sin(Math.PI * s / 6); return jet(x, z + 1.4, 3.4, { dx: (i % 3 - 1) * 3.4, hue: 0.35 + s * 0.09, drops: QUALITY.mobile ? 8 : 18 }); })), 'Water show');
    const fires = bonfires(FIRES.map((q) => ({ x: q.x, y: trodHeight(q.x, q.z) + 0.5, z: q.z, h: 5.2 })));
    const air = new DroneSky({ pond: pond() });
    streetSignals(set, [[723.3, -1487.9, 1.5], [777.7, -1454, 0.34], [645.9, -1185.8, 3.03]]); streetSignals(set, [[642.8, -1157, -0.11]], { noEntry: true });
    host.add(quiet.mesh, show.mesh, fires.mesh, air.group);
    set.group.add(host);
    set.updates.push((dt, ctx) => {
      const m = ctx.minute ?? 720, h = m / 60, dark = Math.max(0, Math.min(1, (m - 20.6 * 60) / 45));
      day.group.visible = during([10.5, 18], h); eve.group.visible = during([19.3, 0.5], h);
      if (day.group.visible) day.update(dt, ctx); if (eve.group.visible) eve.update(dt, ctx); papers.update(eve.group.visible);
      const c = ctx.camera, near = !c || Math.hypot(c.x - DECK.x, c.z - DECK.z) < (QUALITY.mobile ? 260 : 600), p = sky.taken ? 0 : playing(m);
      quiet.mesh.visible = near && p < 0.2; quiet.night.value = show.night.value = dark; quiet.power.value = 1 + 0.06 * Math.sin(m * 0.7);
      show.mesh.visible = near && p > 0; show.power.value = Math.max(0.05, p * (0.72 + 0.28 * Math.sin(m * 1.7))); show.colour.value = Math.min(1, dark * 0.75 + 0.35); show.turn.value = m * 0.06;
      fires.power.value = Math.max(0, Math.min(1, (m - 20.75 * 60) / 12)); fires.mesh.visible = fires.power.value > 0;
      const far = !c || Math.hypot(c.x - SKY.x, c.z - SKY.z) < 6000;
      air.group.visible = !sky.taken && far;
      if (!sky.taken && far) air.programme(dt, m, camera(c));
      laidOut.group.visible = near && !sky.taken && air.fleet.standing && !air.fleet.id;
    });
    set.disposals.push(() => {
      for (const s of [day, eve, laidOut]) { s.dispose(); }
      for (const o of [quiet.mesh, show.mesh, fires.mesh]) { o.geometry.dispose(); o.material.dispose(); }
      papers.dispose(); air.dispose(); host.material.dispose(); deckCarries(false);
    });
    return set.part({ release: () => { for (const s of [set, day, eve]) s.live?.release(); }, shown: (on) => deckCarries(on), show: air });
  },
  closures: (phase) => (phase === 'on' ? [{ street: 'Promenade', from: [690, -1459], to: [619, -1348], buses: false }] : []),
  // (round it: the Bahnhofstrasse and the Talstrasse carry cars both ways, as far as the Dischmastrasse)
  contraflow: (phase) => (phase === 'on' ? [{ street: 'Bahnhofstrasse', from: [709.9, -1484.6], to: [772.7, -1468.1] }, { street: 'Talstrasse', from: [772.7, -1468.1], to: [644.3, -1170.9] }] : []),
  clear: () => [[[694, -1462], [684, -1466], [612, -1352], [626, -1342]]]
};
const _cam = { position: null };
const camera = (p) => { _cam.position = p; return p ? _cam : null; };
