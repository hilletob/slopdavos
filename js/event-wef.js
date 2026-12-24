import { EventSet, PAINT, barriers, container, fence, flag, heater, pagoda, standing, walk } from './event-kit.js';
import { loft23 } from './event-loft.js';
import { STREET } from './event-spengler.js';
import { HOUSES, googolBoard, houses } from './event-wef-houses.js';
import { kraftwerkHouse, netnodeHouse } from './event-wef-netnode.js';
import { lago } from './event-wef-heliport.js';
import { GATES, WEF_CLOSURES } from './wef-pursuit.js';

// js/event-wef.js
// The World Economic Forum's week (js/event-world.js puts it up): the closed stretch of the Promenade before the
// Kongresszentrum with its gates, the grey hall where the bags are looked through, the blue banner over the street and
// the flags, the boxes on the Belvédère's terrace, the Loft in the Kurpark 33 m longer than at the Spengler Cup, the
// houses of the companies (js/event-wef-houses.js) and the heliport by the lake (js/event-wef-heliport.js). After films
// and pictures of January 2026 and the traffic order of the same year (wef.gr.ch): what is closed, and for whom.
// The day before and the day after it is all bare frames, pallets and lorries, and the streets are open.

const { ALU, WHITE, WOOD, BLACK } = PAINT, SANS = 'Helvetica, Arial, sans-serif', BLUE = '#1f3fcb';

/** The forum's sign in our town: a croissant on top of the world */
function gipfeli(g, x, y, s, colour = '#fff') {
  g.strokeStyle = colour; g.lineWidth = s * 0.045; g.beginPath(); g.arc(x, y, s * 0.44, 0, 7); g.stroke(); g.beginPath(); g.ellipse(x, y, s * 0.18, s * 0.44, 0, 0, 7); g.moveTo(x - s * 0.44, y); g.lineTo(x + s * 0.44, y); g.stroke();
  g.fillStyle = '#e2a64c'; g.beginPath(); g.moveTo(x - s * 0.5, y + s * 0.2); g.quadraticCurveTo(x - s * 0.3, y - s * 0.45, x, y - s * 0.42); g.quadraticCurveTo(x + s * 0.3, y - s * 0.45, x + s * 0.5, y + s * 0.2); g.quadraticCurveTo(x + s * 0.2, y - s * 0.12, x, y - s * 0.1); g.quadraticCurveTo(x - s * 0.2, y - s * 0.12, x - s * 0.5, y + s * 0.2); g.fill();
}
const ridge = (g, W, H, y) => { g.fillStyle = 'rgba(12,24,120,.55)'; g.beginPath(); g.moveTo(0, H); for (const [x, k] of [[0, 0.3], [0.14, 0.05], [0.24, 0.24], [0.42, -0.16], [0.56, 0.14], [0.7, -0.02], [0.86, 0.26], [1, 0.1]]) g.lineTo(W * x, H * (y + k)); g.lineTo(W, H); g.fill(); };
const cloth = { key: 'wef-cloth', ppm: 62, draw(g, W, H) { g.fillStyle = BLUE; g.fillRect(0, 0, W, H); ridge(g, W, H, 0.55); gipfeli(g, W * 0.12, H * 0.5, H * 0.62); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `500 ${H * 0.23}px ${SANS}`; g.fillText('WORLD ECONOMIC', W * 0.2, H * 0.36, W * 0.33); g.fillText('GIPFELI', W * 0.2, H * 0.66); g.fillRect(W * 0.55, H * 0.18, 2, H * 0.64); g.font = `600 ${H * 0.26}px ${SANS}`; g.fillText('Jahrestreffen', W * 0.58, H * 0.36, W * 0.38); g.font = `500 ${H * 0.22}px ${SANS}`; g.fillText('der Weltverbesserer', W * 0.58, H * 0.66, W * 0.38); } };
const pennant = { key: 'wef-pennant', ppm: 46, draw(g, W, H) { g.fillStyle = BLUE; g.fillRect(0, 0, W, H); ridge(g, W, H, 0.72); gipfeli(g, W / 2, H * 0.17, W * 0.6); g.fillStyle = '#fff'; g.font = `600 ${W * 0.15}px ${SANS}`; ['WORLD', 'ECONOMIC', 'GIPFELI'].forEach((t, i) => g.fillText(t, W / 2, H * (0.36 + i * 0.05))); } };
const stripes = (key, a, across = false, cross = null) => ({ key: `nation-${key}`, ppm: 34, draw(g, W, H) { a.forEach((c, i) => { g.fillStyle = c; if (across) g.fillRect(0, H * i / a.length, W, H / a.length + 1); else g.fillRect(W * i / a.length, 0, W / a.length + 1, H); }); if (cross) { g.fillStyle = cross; g.fillRect(W / 2 - H * 0.09, H * 0.2, H * 0.18, H * 0.6); g.fillRect(W / 2 - H * 0.3, H * 0.41, H * 0.6, H * 0.18); } } });
const NATIONS = [stripes('ch', ['#d8232a'], false, '#fff'), stripes('it', ['#0f8a45', '#f4f5f0', '#cd2130']), stripes('fr', ['#1f3f94', '#f4f5f0', '#df2a35']), stripes('de', ['#16171a', '#d32027', '#f4c718'], true), stripes('at', ['#cf2531', '#f4f5f0', '#cf2531'], true), stripes('be', ['#16171a', '#f4d229', '#df2a35']), stripes('nl', ['#ab1e2c', '#f4f5f0', '#22468a'], true), stripes('ie', ['#1a9a5c', '#f4f5f0', '#f08336']), stripes('pl', ['#f4f5f0', '#d8203c'], true), stripes('ua', ['#1f62b6', '#f7d417'], true)];
const board = (text, bg = '#1c56b0', fg = '#fff') => ({ text, bg, fg, weight: 700 });
const noEntry = { key: 'no-entry', ppm: 120, draw(g, W, H) { g.fillStyle = '#d9dcde'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.beginPath(); g.arc(W / 2, H * 0.36, W * 0.4, 0, 7); g.fill(); g.strokeStyle = '#cf1f2b'; g.lineWidth = W * 0.12; g.beginPath(); g.arc(W / 2, H * 0.36, W * 0.36, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.fillRect(W * 0.08, H * 0.7, W * 0.84, H * 0.24); g.fillStyle = '#111'; g.font = `700 ${W * 0.12}px ${SANS}`; g.fillText('Ausgenommen', W / 2, H * 0.77, W * 0.78); g.fillText('sehr Wichtige', W / 2, H * 0.87, W * 0.78); } };

/** Traffic cones: they fall over and nobody minds */
const cone = (f, x, z) => f.box(0.36, 0.03, 0.36, x, 0, z, 0x1d1f22).cyl(0.13, 0.035, 0.7, x, 0.03, z, 0xf0571e, { seg: 9 }).cyl(0.105, 0.085, 0.14, x, 0.27, z, 0xf4f4f2, { seg: 9 });
/** A gate: mesh fences on both pavements with a frame of timber to walk through, cones over the road, a hut, wardens, the board */
function gate(set, q, { tower = false } = {}) {
  const f = set.at(q.x, q.z, q.yaw), h = q.half; // (+z: into the zone)
  for (let i = 0; i < 5; i++) cone(f, -h + 0.5 + i * (2 * h - 1) / 4, (i % 2) * 0.25);
  for (const s of [-1, 1]) {
    const x = s * (h + 1.65);
    for (const k of [-1, 1]) f.box(0.12, 2.7, 0.14, x + k * 1.05, 0, 0, WOOD);
    f.box(2.4, 0.16, 0.16, x, 2.6, 0, WOOD).sign(1.5, 0.42, x, 2.38, 0.1, board(s > 0 ? 'Eingang / Entrance' : 'Ausgang / Exit'), { yaw: Math.PI, glow: 0.8 }).sign(1.5, 0.42, x, 2.38, 0.12, board(s > 0 ? 'Ausgang / Exit' : 'Eingang / Entrance'), { glow: 0.8 });
    const a = f.world(s * (h + 2.85), 0), b = f.world(s * (h + 6.4), 0.4);
    fence(set, [a, b]);
    f.cyl(0.035, 0.035, 2.5, s * (h + 0.35), 0, -0.6, 0x9aa0a4, { seg: 8 }); f.sign(0.66, 0.98, s * (h + 0.35), 2.05, -0.66, noEntry, { yaw: Math.PI, glow: 0.3 });
  }
  const c = f.at(h + 2.1, 2.6, -Math.PI / 2);
  c.box(2.2, 2.35, 2.2, 0, 0, 0, 0xc9a36c).box(2.6, 0.1, 2.6, 0, 2.35, 0, 0x5b5f63).box(1.2, 0.8, 0.05, 0, 1.15, 1.11, 0xffe0ae, { glow: 0.9 }).solid(2.2, 2.4, 2.2, 0, 0);
  f.person(-h - 0.4, 0.7, Math.PI, { kind: 'warden', pose: 'wave', keep: true, hours: [0, 24] }); f.person(h - 0.2, 1, Math.PI + 0.4, { kind: 'warden', keep: true, hours: [0, 24] });
  f.person(-h - 2.2, 2.4, Math.PI, { kind: 'police', keep: true, hours: [0, 24] }); f.person(-h - 2.9, 2.6, Math.PI - 0.5, { kind: 'police', hours: [0, 24] }); f.person(h + 0.6, 4.4, Math.PI, { kind: 'soldier', hours: [0, 24] });
  if (tower) { // the television's scaffold
    const t = f.at(-h - 5, 5, 0);
    for (const x of [-1.2, 1.2]) for (const z of [-1, 1]) t.rod([x, 0, z], [x, 6, z], 0.03, ALU);
    for (const y of [2.4, 4.9]) t.box(2.6, 0.08, 2.2, 0, y, 0, WOOD);
    for (const y of [1.2, 3.6, 6]) for (const z of [-1, 1]) t.rod([-1.2, y, z], [1.2, y, z], 0.025, ALU);
    t.rod([-1.2, 0, 1], [1.2, 2.4, 1], 0.025, ALU); t.solid(2.6, 5, 2.2, 0, 0);
    t.person(-0.3, -0.2, 0.6, { kind: 'delegate', y: 4.98, pose: 'stand' }); t.box(0.3, 0.3, 0.6, 0.5, 6, -0.3, BLACK).rod([0.5, 4.95, -0.3], [0.5, 6, -0.3], 0.04, BLACK);
  }
}

// The Promenade before the Kongresszentrum runs from west to east; its middle there: x → z
const mid = (x) => -632.4 - 0.0406 * x;
function congress(set, on) {
  const along = set.at(91, mid(91), 0.0406); // +z to the Congress Centre, on the valley side
  // the grey hall where the bags go through, on the pavement before the Congress Centre: two halves and a covered way between them
  for (const s of [-1, 1]) {
    const f = along.at(s * 16.6, 6.3, Math.PI);
    if (!on) { for (let i = 0; i < 6; i++) f.box(4, 0.15 + (i % 3) * 0.4, 2.4, -11 + i * 4.4, 0, 0, i % 2 ? 0xb9b6ba : 0xcfcdd0); continue; }
    f.box(29, 3.7, 4.6, 0, -0.2, 0, 0xb9b6ba).box(29.2, 0.16, 4.8, 0, 3.5, 0, 0x3a3d42);
    for (let i = 1; i < 15; i++) f.box(0.03, 3.4, 0.03, -14.5 + i * 1.95, 0, 2.31, 0x9d9a9f);
    for (const x of [-7.5, 7.5]) { f.box(1.9, 2.2, 0.06, x, 0, 2.32, 0x8f8d92).box(0.02, 2.2, 0.03, x, 0, 2.36, 0x55575b); f.box(0.4, 0.26, 0.05, x + 1.5, 1.8, 2.32, 0xf2f3f4).box(0.14, 0.12, 0.3, x - 1.7, 3.1, 2.45, WHITE); f.box(1.2, 0.12, 0.06, x, 2.42, 2.34, 0xfff1d0, { glow: 1 }); }
    f.solid(29, 3.7, 4.6, 0, 0);
  }
  if (on) { const f = along.at(0, 6.3, Math.PI); f.box(4.4, 0.16, 4.8, 0, 3.5, 0, 0x3a3d42).sign(4, 0.9, 0, 3.05, 2.42, board('Badge zeigen. Gipfeli abgeben.', BLUE), { glow: 1 }); for (const s of [-1, 1]) f.person(s * 1.5, 2.5, 0, { kind: s > 0 ? 'police' : 'agent', keep: true, hours: [0, 24] }); }
  // the blue banner over the street between two cables, the nations' flags and the pennants
  if (on) {
    const b = set.at(48, mid(48), Math.PI / 2 + 0.04);
    b.sign(9.6, 1.6, 0, 6.6, 0.04, cloth, { glow: 0.7, both: true }); for (const y of [5.75, 7.45]) b.rod([-8, y, 0], [8, y, 0], 0.015, 0x33373b, { seg: 4 }); for (const s of [-1, 1]) b.cyl(0.11, 0.08, 7.8, s * 8, 0, 0, 0x8b9196).solid(0.3, 7, 0.3, s * 8, 0);
    for (let i = 0; i < 14; i++) flag(along.at(-29 + i * 4.45, 3.75, Math.PI), NATIONS[i % NATIONS.length], { pole: 6.2, w: 1.7, h: 1.15 });
    [[-20, 1], [12, 1], [148, 1], [240, 1], [285, 1]].forEach(([x, s]) => flag(set.at(x, mid(x) - s * 5.2, 0), pennant, { pole: 6.4, w: 1.05, h: 3.4, banner: true }));
    walk([[326, -663], [416, -738]], 24, (x, z, yaw) => flag(set.at(x - Math.cos(yaw) * 5, z + Math.sin(yaw) * 5, yaw + Math.PI), pennant, { pole: 6.4, w: 1.05, h: 3.4, banner: true }));
  }
  // the fence along the Kurpark's side of the street, white tents behind it
  if (!on) return;
  fence(set, [[-12, mid(-12) + 5.4], [36, mid(36) + 5.4]], { gap: (k) => k === 5 });
  for (const [x, z] of [[2, -619], [9, -617.5], [40, -616]]) pagoda(set.at(x, z, Math.PI), { s: 5, wall: WHITE, open: ['front'] });
  const k = set.at(52.5, mid(52.5) + 6.4, Math.PI);
  k.box(7, 3.5, 4.6, 0, -0.1, 0, 0xb9b6ba).box(7.2, 0.14, 4.8, 0, 3.4, 0, 0x3a3d42).box(1.8, 2.2, 0.06, 0, 0, 2.33, 0x8f8d92).sign(2.2, 0.5, 0, 2.7, 2.36, board('Kofferraum auf', BLUE), { glow: 0.9 }).solid(7, 3.5, 4.6, 0, 0);
  standing(set.at(75, mid(75) - 4.6, 0), 16, 46, 2, { kind: 'delegate', poses: ['stand', 'phone', 'drink', 'stand'], turn: 3 });
  standing(set.at(225, -634, 0), 12, 18, 4, { kind: 'delegate', poses: ['stand', 'phone'], turn: 3 });
}

/** The Belvédère: boxes of glass and black on the terrace over its wall, a hoarding, a kiosk with hats on its roof */
function belvedere(set, on) {
  const f = set.at(-287, -505.4, 0.62);
  if (!on) { for (let i = 0; i < 5; i++) f.box(2.4, 0.3 + (i % 3) * 0.4, 1.4, -8 + i * 3.4, 0, -1, i % 2 ? 0xe4e6e6 : 0xb98a58); return; }
  f.box(15, 0.3, 5, 0, 0, -2, 0xe4e6e6).box(15.2, 1.1, 5.2, 0, 3.3, -2, 0xf4f6f7, { glow: 0.25 });
  for (let i = 0; i < 8; i++) f.box(1.78, 3, 0.05, -6.6 + i * 1.885, 0.3, 0.45, i % 3 ? 0x2f6f9f : 0x3f82b3, { glow: 0.5 }).box(0.09, 3, 0.1, -7.5 + i * 1.885, 0.3, 0.47, 0x23282d);
  f.box(0.09, 3, 0.1, 7.5, 0.3, 0.47, 0x23282d).box(14.8, 3, 0.08, 0, 0.3, -4.4, 0xd9dde0); for (const s of [-1, 1]) f.box(0.08, 3, 5, s * 7.45, 0.3, -2, 0x2f6f9f, { glow: 0.4 });
  f.sign(7, 0.85, -2, 3.85, 0.62, { text: 'coinkeller', bg: '#f4f6f7', fg: '#1652f0', weight: 700 }, { glow: 0.9 }); f.solid(15, 4.4, 5, 0, -2);
  const p = f.at(14.5, -1.4, 0);
  p.box(9, 3.6, 5, 0, 0, -1, 0x14161a).sign(8.4, 1, 0, 2.95, 1.53, { text: 'The Wallis Street Journal', bg: '#14161a', fg: '#f2efe6', font: 'Georgia, serif', weight: 700 }, { glow: 1 }); for (let i = 0; i < 4; i++) p.box(1.7, 1.9, 0.05, -3.2 + i * 2.13, 0.45, 1.52, 0xffdca6, { glow: 0.8 }); p.solid(9, 3.6, 5, 0, -1);
  for (const [x, z] of [[-10.5, 0.2], [20.5, 0]]) flag(f.at(x, z), pennant, { pole: 6, w: 1, h: 3.2, banner: true });
  standing(f.at(6, 2.2), 14, 26, 1.6, { kind: 'delegate', poses: ['stand', 'drink', 'phone', 'drink'], turn: 3 });
  heater(f.at(-3, 1.9)); heater(f.at(9.4, 1.6));
}

/** Postplatz: those who have come to say what they think of it, behind barriers, the police looking on */
function protest(set) {
  const f = set.at(-656.5, 266.5, 1.41), at = (x, z) => f.world(x, z), from = set.crowd.length;
  barriers(set, [at(-6.5, 2.4), at(6.5, 2.4)]);
  standing(f.at(0, -0.6), 26, 12, 4.4, { kind: 'winter', poses: ['stand', 'cheer', 'wave', 'clap'], turn: 0.7, jump: 0.06 });
  [['Eat the Rich!\n(mit Fondue)', '#f4f1e6', '#b3202c', -3.4], ['Gipfeli\nfür alle', '#ffe14d', '#1b1d22', 0.4], ['Mein Mietzins\nist auch ein Gipfel', '#f4f1e6', '#1f3f94', 3.8]].forEach(([text, bg, fg, x]) => { for (const s of [-1, 1]) f.rod([x + s * 1.35, 0, 1.4], [x + s * 1.35, 2.7, 1.4], 0.02, WOOD); f.sign(2.8, 0.95, x, 2.2, 1.43, { text, bg, fg, font: '"Marker Felt", "Comic Sans MS", sans-serif' }, { glow: 0.2, both: true }); });
  for (const x of [-5, 0, 5]) f.person(x, 3.6, 0.2, { kind: x ? 'police' : 'warden', keep: true });
  for (const p of set.crowd.slice(from)) p.hours = [10, 18];
}

export const wef = {
  id: 'wef',
  places: [{ x: 91, z: -636 }, { x: 79, z: -649 }, { x: -255, z: -487 }, { x: -103, z: -612 }, { x: -355, z: -397 }, { x: -574, z: -170 }, { x: 1370, z: -2150 }],
  houses: HOUSES,
  build({ phase, winter = true }) {
    const set = new EventSet('WEF', { winter, seed: 53, atlas: 4096, crowdCell: 320 }), on = phase === 'on';
    houses(set, on); netnodeHouse(set, on); kraftwerkHouse(set, on); congress(set, on); belvedere(set, on); lago(set, on, phase);
    loft23(set.at(STREET.x, STREET.z, STREET.yaw), { open: on, longer: 33 });
    if (on) {
      GATES.forEach((q) => gate(set, q, { tower: q.id === 'west' }));
      googolBoard(set.at(495, -832, -1.4)); protest(set);
      container(set.at(445.5, -758, 0.85), { l: 6, hex: 0xf2f3f4, windows: 2 });
    }
    return set.part();
  },
  closures: (phase) => (phase === 'on' ? WEF_CLOSURES : []),
  // three small lines, as in the timetable of the week: to the Symondpark, past the Belvédère, round the back to the Congress Centre
  lines: (phase) => (phase === 'on' ? [
    { ref: 'W1', colour: '#1f6fd0', from: 'Bahnhof Dorf', to: 'Symondpark', buses: 1, via: [[832, -1538], [438, -764], [207, -767]], stops: [{ name: 'Bahnhof Davos Dorf', at: [832, -1538] }, { name: 'Parsennbahn', at: [690, -1458] }, { name: 'Dischmastrasse', at: [558, -1101] }, { name: 'Schiabach', at: [493, -841] }, { name: 'Symondpark', at: [207, -767] }] },
    { ref: 'W2', colour: '#2f9a4a', from: 'Postplatz', to: 'Belvédère', buses: 2, via: [[-649, 271], [-333, -440], [-244, -507], [-166, -535], [-105, -261], [-472, 260], [-649, 271]], stops: [{ name: 'Postplatz', at: [-649, 271] }, { name: 'Schatzalpbahn', at: [-581, -114] }, { name: 'Belvédère', at: [-290, -478] }, { name: 'Eisstadion', at: [-157, -330] }] },
    { ref: 'W3', colour: '#7a3fa0', from: 'Bahnhof Platz', to: 'Kongress Süd', buses: 1, via: [[-628, 414], [-422, 121], [425, -237], [276, -494]], stops: [{ name: 'Davos Platz, Bahnhof', at: [-628, 414] }, { name: 'Mattastrasse', at: [-422, 121] }, { name: 'Kongress Süd', at: [276, -494] }] }
  ] : []),
  /** Black limousines are what drives about (js/traffic.js setFleet): the share of the cars and vans painted so */
  fleet: (phase) => (phase === 'on' ? { black: 0.62 } : null),
  clear: (phase) => [
    [[-216, -540], [-176, -540], [-168, -516], [-200, -508]], [[64, -659], [93, -668], [93, -646], [64, -649]], [[-234, -478], [-246, -499], [-268, -487], [-256, -466]], [[-122, -622], [-84, -622], [-84, -598], [-122, -598]],
    [[-312, -512], [-236, -548], [-226, -528], [-300, -488]], ...(phase === 'on' ? [[[1180, -2290], [1500, -2290], [1500, -2050], [1180, -2050]], [[205, -650], [250, -650], [250, -606], [205, -606]]] : [])
  ]
};
