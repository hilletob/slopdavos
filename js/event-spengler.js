import * as THREE from 'three/webgpu';
import { loft23 } from './event-loft.js';
import { EventSet, barTable, barriers, beerTable, container, flag, heater, lampString, stage, stall, standing, tent, truss } from './event-kit.js';

// js/event-spengler.js
// The Spengler Cup round the ice stadium (js/event-world.js puts it up), after the pictures of the tournament's own films
// of December 2025: the big white frame tent on the car park between the arena and the training hall, its long side to
// the arena, the village of stalls in the lane between them; along the Kurgartenstrasse the flags of the six teams and
// the media's containers; across the street, before the Loft 23, a square of plywood with the cup as tall as a house and a
// goalkeeper's mask. The teams but the HCD, the papers and the beer are made up.

const NAVY = '#0c2340', TEAL = '#18b8c4';
/** The six teams: name, letters, colours of the crest */
export const TEAMS = [
  { id: 'hcd', name: 'HC Davos', short: 'HCD', a: '#16357f', b: '#f2c200' }, { id: 'ahorn', name: 'Team Ahorn', short: 'AHO', a: '#c8202b', b: '#ffffff' },
  { id: 'sparta', name: 'Sparta Knödel', short: 'SPK', a: '#7c1630', b: '#f0b51e' }, { id: 'sauna', name: 'Sauna Tampere', short: 'SAU', a: '#1f7a4d', b: '#f4f0e0' },
  { id: 'elch', name: 'Elch Göteborg', short: 'ELC', a: '#0f6fb3', b: '#ffd23a' }, { id: 'college', name: 'US Collegians', short: 'USC', a: '#20304f', b: '#e23b3b' }
];
function cup(g, x, y, s, colour) {
  g.strokeStyle = colour; g.lineWidth = s * 0.09; g.lineJoin = 'round'; g.lineCap = 'butt';
  for (const k of [-1, -0.36, 0.36, 1]) { g.beginPath(); g.moveTo(x + k * s * 0.16, y + s * 0.5); g.lineTo(x + k * s * 0.42, y - s * 0.28); g.lineTo(x + k * s * 0.24, y - s * 0.5); g.stroke(); }
}
const chevrons = (g, W, H) => { g.fillStyle = NAVY; g.fillRect(0, 0, W, H); g.fillStyle = TEAL; for (let i = 0; i < 2; i++) { const y = H * (0.02 + i * 0.17); g.beginPath(); g.moveTo(0, y + H * 0.11); g.lineTo(W * 0.62, y); g.lineTo(W, y + H * 0.07); g.lineTo(W, y + H * 0.13); g.lineTo(W * 0.62, y + H * 0.06); g.lineTo(0, y + H * 0.17); g.fill(); g.globalAlpha = 0.55; } g.globalAlpha = 1; };
const teamFlag = (t) => ({ key: `flag-${t.id}`, ppm: 60, draw(g, W, H) {
  chevrons(g, W, H);
  g.fillStyle = t.a; g.beginPath(); g.arc(W / 2, H * 0.56, W * 0.36, 0, 7); g.fill(); g.strokeStyle = t.b; g.lineWidth = W * 0.06; g.stroke();
  g.fillStyle = t.b; g.font = `900 ${W * 0.27}px Helvetica, Arial`; g.fillText(t.short, W / 2, H * 0.565);
  g.fillStyle = '#fff'; g.font = `700 ${W * 0.13}px Helvetica, Arial`; g.fillText(t.name, W / 2, H * 0.75); cup(g, W / 2, H * 0.89, W * 0.28, '#fff');
} });
const peak = { key: 'peak', ppm: 40, draw(g, W, H) { g.fillStyle = '#14618c'; g.fillRect(0, 0, W, H); g.fillStyle = TEAL; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(W * (0.02 + i * 0.36), H); g.lineTo(W * (0.13 + i * 0.36), 0); g.lineTo(W * (0.2 + i * 0.36), 0); g.lineTo(W * (0.09 + i * 0.36), H); g.fill(); } g.fillStyle = '#fff'; g.font = `800 ${H * 0.42}px Helvetica, Arial`; g.fillText('THE PEAK OF HOCKEY', W / 2, H * 0.54, W * 0.8); } };
const menu = (key, title, lines) => ({ key: `menu-${key}`, ppm: 90, draw(g, W, H) { g.fillStyle = '#0d5f9e'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `800 ${H * 0.16}px Helvetica, Arial`; g.fillText(title, W * 0.07, H * 0.15); g.font = `600 ${H * 0.095}px Helvetica, Arial`; lines.forEach(([a, b], i) => { g.fillText(a, W * 0.07, H * (0.35 + i * 0.14)); g.textAlign = 'right'; g.fillText(b, W * 0.93, H * (0.35 + i * 0.14)); g.textAlign = 'left'; }); } });
const MENUS = [
  menu('beer', 'GETRÄNKE', [['Stange 3 dl', '5.–'], ['Kübel 5 dl', '8.–'], ['Weisser Glühwein', '7.–'], ['Punsch', '5.–']]), menu('food', 'WARMES', [['Älplermagronen', '16.–'], ['Capuns', '19.–'], ['Gerstensuppe', '11.–']]),
  menu('grill', 'VOM GRILL', [['Bratwurst, Bürli', '9.–'], ['Cervelat', '7.–'], ['Pommes', '8.–']]), menu('sweet', 'SÜSSES', [['Nusstorte', '6.–'], ['Schoggibanane', '7.–'], ['Kafi Luz', '7.–']])
];
const match = { key: 'match', ppm: 70, draw(g, W, H) {
  g.fillStyle = '#e9f2f6'; g.fillRect(0, 0, W, H); g.strokeStyle = '#c8202b'; g.lineWidth = W * 0.012; g.beginPath(); g.moveTo(W * 0.5, 0); g.lineTo(W * 0.5, H); g.stroke();
  g.strokeStyle = '#2256a8'; for (const x of [0.22, 0.78]) { g.beginPath(); g.moveTo(W * x, 0); g.lineTo(W * x, H); g.stroke(); } g.beginPath(); g.arc(W / 2, H / 2, H * 0.2, 0, 7); g.stroke();
  for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#c8202b' : '#16357f'; g.beginPath(); g.ellipse(W * (0.12 + ((i * 37) % 77) / 100), H * (0.3 + ((i * 53) % 55) / 100), W * 0.017, H * 0.055, 0, 0, 7); g.fill(); }
  g.fillStyle = NAVY; g.fillRect(W * 0.03, H * 0.05, W * 0.42, H * 0.15); g.fillStyle = '#fff'; g.font = `800 ${H * 0.1}px Helvetica, Arial`; g.fillText('HCD  3 : 2  AHO', W * 0.24, H * 0.13);
} };

/** The tent: its middle and which way its front looks (to the Kurgartenstrasse); +x is the arena's side (js/missions-data-spengler.js works in it) */
export const TENT = { x: -168.5, z: -288, yaw: 2.42, w: 20, l: 42, eave: 3.4, ridge: 6.4 };
/** The tables in the tent (its own frame): x, z of each middle, their length along z */
export const TABLES = [-2.6, 0.5, 3.6].flatMap((x) => [-7.5, -3.6, 0.3, 4.2, 8.1, 12].map((z) => ({ x, z })));
export const BAR = { x: -7.1, z0: -9, z1: 15 };

// The Kurgartenstrasse past the arena: from its bend by the pond to the Talstrasse
export const STREET = { x: -196, z: -380, yaw: Math.atan2(0.545, 0.838) };

function festTent(set, on) {
  const f = set.at(TENT.x, TENT.z, TENT.yaw), { w, l, eave, ridge } = TENT, a = w / 2, b = l / 2;
  tent(f, { w, l, eave, ridge, glow: 0.3, floor: (i, k) => [0x8a5a38, 0x7f5233, 0x96643f][(i * 2 + k) % 3], floorGlow: 0.2, doors: [{ side: 'front', at: 5.5, w: 3, h: 2.5 }, { side: 'left', at: 9, w: 3, h: 2.5 }, { side: 'left', at: -11, w: 3, h: 2.5 }] });
  // the little porch at the corner to the street, and the tent's name over the doors
  for (const s of [-1, 1]) f.face([[5.5 + s * 1.9, 0, b], [5.5 + s * 1.9, 0, b + 3], [5.5 + s * 1.9, 2.6, b + 3], [5.5 + s * 1.9, 2.6, b]], 0xeef0ef, { glow: 0.4 });
  for (const s of [-1, 1]) f.face([[5.5 + s * 2.1, 2.5, b], [5.5 + s * 2.1, 2.5, b + 3.1], [5.5, 3.5, b + 3.1], [5.5, 3.5, b]], 0xeef0ef, { glow: 0.4 });
  f.sign(7.5, 1.1, -3, 2.6, b + 0.04, { key: 'festzelt', ppm: 70, draw(g, W, H) { g.fillStyle = NAVY; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = `900 ${H * 0.56}px Helvetica, Arial`; g.fillText('FESTZELT', W * 0.56, H * 0.54); cup(g, W * 0.12, H * 0.5, H * 0.7, TEAL); } }, { glow: 1 });
  f.sign(4.2, 0.6, a + 0.04, 2.8, 9, { text: 'EINGANG · FESTZELT', bg: NAVY, fg: '#fff' }, { yaw: Math.PI / 2, glow: 1 });
  // the bar down the side of the training hall: white panels with a yellow band, a wall of logs behind it, the menus on a truss
  const L = BAR.z1 - BAR.z0, m = (BAR.z0 + BAR.z1) / 2;
  for (let i = 0; i < 11; i++) f.put(new THREE.CylinderGeometry(0.14, 0.14, L + 2, 7).rotateX(Math.PI / 2), [0x7a3b26, 0x6d3421, 0x83432b][i % 3], -a + 0.35, 0.16 + i * 0.27, m, { glow: 0.3 });
  f.box(0.7, 1.02, L, BAR.x, 0, m, 0xf1f1ee, { glow: 0.25 }); f.box(0.9, 0.06, L + 0.1, BAR.x, 1.02, m, 0xb9bec2, { glow: 0.25 }); f.box(0.02, 0.4, L - 0.2, BAR.x + 0.36, 0.42, m, 0xf3d21f, { glow: 0.2 });
  for (let i = 0; i < 6; i++) f.sign(1.8, 0.36, BAR.x + 0.38, 0.62, BAR.z0 + 2 + i * 4, { text: 'Steinbock Bräu', bg: '#f3d21f', fg: '#1d3f86', weight: 900 }, { yaw: Math.PI / 2, glow: 0.3 });
  f.solid(0.9, 1.1, L, BAR.x, m);
  truss(f, [BAR.x + 0.2, 3.1, BAR.z0], [BAR.x + 0.2, 3.1, BAR.z1]);
  for (let i = 0; i < 8; i++) f.sign(1.75, 1, BAR.x + 0.42, 2.55, BAR.z0 + 1.7 + i * 2.95, MENUS[i % 4], { yaw: Math.PI / 2, pitch: 0, glow: 2 });
  for (let i = 0; i < 7; i++) { const z = BAR.z0 + 1.4 + i * 3.5; f.box(0.3, 0.42, 0.34, BAR.x - 0.1, 1.08, z, 0xb9bec2); f.rod([BAR.x + 0.02, 1.5, z], [BAR.x + 0.16, 1.44, z], 0.03, 0x222222); f.box(0.55, 0.9, 0.9, -a + 0.9, 0, z + 1.4, 0xc4c9cc); for (let k = 0; k < 3; k++) f.cyl(0.045, 0.05, 0.14, BAR.x + 0.05, 1.08, z + 0.5 + k * 0.13, 0xe3a62c, { seg: 7 }); }
  // the warm air's hose under the roof, the lamps along the frames
  f.put(new THREE.CylinderGeometry(0.28, 0.28, l - 4, 10).rotateX(Math.PI / 2), 0x2a2d31, 4.5, 4.3, 0);
  const party = [0x7a4bff, 0xff4b9a, 0x3f8cff, 0xffb14a];
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) f.cyl(0.13, 0.16, 0.3, s * 5, 4.35, -b + 3 + i * 4.5, party[(i + (s > 0 ? 2 : 0)) % 4], { seg: 8, glow: 1.8 });
  for (let i = 0; i < 5; i++) f.box(0.12, 0.05, 3, 0, 5.75, -b + 5 + i * 8, 0xfff1d8, { glow: 1.6 });
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const t = TEAMS[(i + (s > 0 ? 3 : 0)) % 6]; f.sign(0.72, 2.0, s * 6.6, 3.2, -b + 6 + i * 5, teamFlag(t), { glow: 0.3, both: true }); }
  // the stage at the far end, the match on the screen above it
  const st = f.at(1.4, -b + 3, 0);
  stage(st, { w: 9, d: 4.4, deck: 0.9, h: 4.3, screen: match, wide: 0.6 });
  for (const [x, z] of TABLES.map((t) => [t.x, t.z])) {
    const t = f.at(x, z, Math.PI / 2), n = on ? 2 + Math.floor(set.rand() * 5) : 0, from = set.crowd.length;
    beerTable(t, { n: Math.min(6, n), glow: 0.25 });
    for (const p of set.crowd.slice(from)) { p.lit = true; p.hours = [10, 1]; }
  }
  if (!on) return;
  const inside = set.crowd.length;
  for (const [x, z, pose, o] of [[-1.6, 0.2, 'wave', { jacket: 0xc8202b }], [0.2, 0.6, 'cheer', { jacket: 0xe9ebec }], [2, 0.1, 'clap', { jacket: 0x16357f }], [3.2, -0.8, 'stand', {}]]) st.person(x, z, 0, { pose, y: 0.9, jump: 0.05, beat: 9.2, keep: true, ...o });
  standing(f.at(1.2, -b + 8.6, Math.PI), 26, 10, 3.6, { kind: 'fan', poses: ['cheer', 'clap', 'drink', 'wave'], jump: 0.12, beat: 9.2 });
  for (let i = 0; i < 6; i++) f.person(BAR.x - 1, BAR.z0 + 2 + i * 4, Math.PI / 2, { kind: 'summer', jacket: 0x1b1d22, pose: 'drink', y: 0, keep: true });
  for (let i = 0; i < 9; i++) f.person(BAR.x + 1.05 + set.rand() * 0.5, BAR.z0 + 1 + i * 2.6, -Math.PI / 2, { kind: set.rand() < 0.5 ? 'fan' : 'winter', pose: 'stand', y: 0 });
  for (const p of set.crowd.slice(inside)) { p.lit = true; p.hours = [10, 1]; }
}

function theCup(f) {
  // four ribs that open upwards and bend in at the top, on a black drum
  f.cyl(0.95, 0.85, 0.8, 0, 0, 0, 0x15171a, { seg: 24 }); f.sign(1.4, 0.32, 0, 0.42, 0.96, { text: 'SPENGLER CUP', bg: '#15171a', fg: '#fff' }, { glow: 0.5 });
  const gold = 0xd9a441, o = { seg: 8, glow: 0.35 };
  for (let i = 0; i < 6; i++) { const c = Math.cos(i * Math.PI / 3), s = Math.sin(i * Math.PI / 3), p = (r, y) => [c * r, y, s * r]; f.rod(p(0.4, 0.75), p(0.55, 1.7), 0.09, gold, o); f.rod(p(0.55, 1.7), p(1.55, 4.3), 0.09, gold, o); f.rod(p(1.55, 4.3), p(0.95, 5.2), 0.09, gold, o); }
  f.solid(2, 5, 2, 0, 0);
}
function mask(f) {
  const G = 0x1d6b48, W = 0xe9ecec;
  f.put(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(0.95, 1.15, 1.1), G, 0, 1.75, -0.1);
  f.put(new THREE.CylinderGeometry(0.98, 0.62, 1.5, 20, 1, true, Math.PI * 0.42, Math.PI * 1.16).scale(0.95, 1, 1.05), G, 0, 0.95, -0.12);
  f.put(new THREE.CylinderGeometry(0.7, 0.5, 0.6, 16, 1, false).scale(1, 1, 0.9), G, 0, 0.42, 0.22);
  for (let i = -3; i <= 3; i++) f.rod([i * 0.22, 0.72, 0.9 - Math.abs(i) * 0.09], [i * 0.24, 1.9, 0.98 - Math.abs(i) * 0.1], 0.022, W);
  for (let k = 0; k < 4; k++) f.rod([-0.72, 0.85 + k * 0.3, 0.68], [0.72, 0.85 + k * 0.3, 0.68], 0.022, W).rod([-0.4, 0.85 + k * 0.3, 0.92], [0.4, 0.85 + k * 0.3, 0.92], 0.022, W);
  for (const s of [-1, 1]) { f.rod([s * 1.15, 0.15, -0.5], [-s * 0.95, 3.6, -0.85], 0.06, W); f.box(0.8, 0.22, 0.07, s * 1.35, 0.05, -0.5, 0x17191c, { roll: s * 0.12 }); }
  f.solid(2.2, 2.8, 2.2, 0, 0);
}

function streetSide(set, on) {
  const s = set.at(STREET.x, STREET.z, STREET.yaw); // +z down the street to the Talstrasse, −x the arena's side
  // the teams' flags, the media's boxes, a container of the technicians
  TEAMS.forEach((t, i) => flag(s.at(-7.4, 4 + i * 8.4, 0), teamFlag(t), { pole: 7.5, w: 1.25, h: 3.9, banner: true }));
  const box = (z, art, hex) => { const f = s.at(-10.6, z, -Math.PI / 2); container(f, { l: 6, h: 2.7, w: 2.6, hex, glow: 1, windows: on ? 3 : 0 }); f.sign(6, 0.8, 0, 3.05, 1.32, art, { glow: 1, both: true }); };
  box(14, { text: 'Blickfang', sub: 'Live-Ticker, Videos und viel Meinung', bg: '#e01e26', fg: '#fff' }, 0xeceeef);
  box(22, { text: 'SPORTZIPP', sub: 'Tippen ohne Ahnung', bg: '#23272c', fg: '#ffd23a' }, 0x2a2e33);
  container(s.at(-10.6, 30, -Math.PI / 2), { hex: 0x1f6fa8 });
  // across the street: the plywood square, the cup, the mask, the banner behind them
  loft23(s, { open: on });
  const p = s.at(14.5, 11, -Math.PI / 2);
  p.carpet(34, 12.5, (i, k) => ((i >> 1) + (k >> 1)) % 3 ? 0xb98a58 : 0xa97b4c, { step: 1.75 });
  theCup(p.at(-12, 4, 0)); mask(p.at(4, 3.4, 0));
  barriers(set, [p.world(-16, 7.2), p.world(16, 7.2)], { gap: (k) => k % 4 === 2 });
  barriers(set, [p.world(17.5, 5), p.world(17.5, -9)], { banner: peak, both: true });
  if (!on) return;
  standing(p.at(0, 0, 0), 14, 22, 8, { kind: 'fan', poses: ['stand', 'drink', 'wave'], clear: (x, z) => Math.abs(x - 4) < 1.8 && z > 1.4 });
  p.person(3, 5.2, Math.PI, { kind: 'fan', pose: 'cheer', keep: true }); p.person(5, 5.4, Math.PI, { kind: 'fan', pose: 'wave' }); p.person(4.2, 6.6, Math.PI, { kind: 'winter', pose: 'wave' });
  // the stream before the matches of 15.10 and 20.15, and out again
  for (const hours of [[13.6, 15.3], [18.7, 20.4], [17.3, 18.2], [22.4, 23.4]]) {
    const from = set.crowd.length;
    standing(s.at(-14.5, 16, 0), 34, 8, 40, { kind: 'fan', poses: ['run', 'stand', 'stand', 'cheer'], yaw: hours[0] === 17.3 || hours[0] === 22.4 ? 0.4 : -1.6, turn: 0.6, jump: 0.02, clear: (x, z) => x > 1 && Math.abs(z) < 19 });
    for (const q of set.crowd.slice(from)) { q.hours = hours; if (q.pose === 'run') q.pose = 'stand'; }
  }
}

function village(set) {
  // the stalls along the arena, their counters to the tent, lamps between them
  const signs = [['Glühwein & Punsch', '#7a1f2b'], ['Raclette', '#c9862a'], ['Hot Dog Hattrick', '#b3271f'], ['Fanshop', '#16357f'], ['Marroni', '#5a3a22'], ['Capuns', '#3f6b3a']];
  const a = [-193.2, -292], b = [-182.4, -330.5], yaw = 1.31;
  signs.forEach(([text, bg], i) => { const t = i / (signs.length - 1), f = set.at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, yaw); stall(f, { w: 3.6, sign: { text, bg, fg: '#fff' } }); if (i % 2) heater(f.at(2.9, 2.6, 0)); f.person(-0.6, 2, Math.PI, { kind: 'fan', pose: 'stand' }); f.person(0.7, 2.3, Math.PI + 0.3, { pose: 'drink' }); });
  const t = set.at(TENT.x, TENT.z, TENT.yaw);
  for (const [x, z] of [[13, 1], [14.5, 6], [13, 15], [13.5, -5], [17.5, 18]]) barTable(t.at(x, z), { n: 3, kind: set.rand() < 0.5 ? 'fan' : undefined });
  for (let i = 0; i < 6; i++) { const q = i / 5, [x0, z0] = [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q], [x1, z1] = t.world(10.2, -10 + i * 6.2); lampString(set, [x0, set.ground(x0, z0) + 3.1, z0], [x1, t.y + 3.4, z1], { sag: 0.55, step: 0.9 }); }
  standing(t.at(13.5, 3, 0), 22, 5, 30, { kind: 'fan', poses: ['drink', 'stand', 'stand', 'cheer'], turn: 3 });
}

export const spengler = {
  id: 'spengler',
  places: [{ x: -182, z: -300 }, { x: -172, z: -388 }],
  build({ phase, winter = true }) {
    const set = new EventSet('Spengler Cup', { winter, seed: 26, atlas: 2048 }), on = phase === 'on';
    festTent(set, on);
    streetSide(set, on);
    if (on) village(set);
    else {
      // being put up: pallets, a few hands
      const f = set.at(TENT.x, TENT.z, TENT.yaw);
      for (let i = 0; i < 6; i++) { f.at(13 + (i % 2) * 2, -8 + i * 4).box(1.2, 0.14 + (i % 3) * 0.3, 0.8, 0, 0, 0, 0xb28a5a); f.at(14, -6 + i * 4).person(0, 0, i, { hours: [7, 18] }); }
    }
    return set.part();
  },
  closures: () => [],
  clear: () => [[[-200, -272], [-186, -256], [-140, -290], [-152, -330], [-178, -346], [-196, -330]]]
};
