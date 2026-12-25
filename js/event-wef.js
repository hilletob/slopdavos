import { craftBeerStand } from './event-craft-beer.js';
import { EventSet, PAINT, barriers, container, fence, flag, heater, pagoda, standing, streetSignals, walk } from './event-kit.js';
import { loft23 } from './event-loft.js';
import { STREET } from './event-spengler.js';
import { HOUSES, googolBoard, houses } from './event-wef-houses.js';
import { kraftwerkHouse, netnodeHouse } from './event-wef-netnode.js';
import { wefGates } from './event-wef-gates.js';
import { lago } from './event-wef-heliport.js';
import { CHECKPOINTS, GATES, WEF_CLOSURES } from './wef-pursuit.js';

// js/event-wef.js
// The World Economic Forum's week (js/event-world.js puts it up): the closed stretch of the Promenade before the
// Kongresszentrum with its gates, the grey hall where the bags are looked through, the blue banner over the street and
// the flags, the boxes on the Belvédère's terrace, the Loft in the Kurpark 33 m longer than at the Spengler Cup, the
// houses of the companies (js/event-wef-houses.js) and the heliport by the lake (js/event-wef-heliport.js). After films
// and pictures of January 2026 and the traffic order of the same year (wef.gr.ch): what is closed, and for whom.
// The day before and the day after it is all bare frames, pallets and lorries, and the streets are open.

const { WHITE, WOOD } = PAINT, SANS = 'Helvetica, Arial, sans-serif', BLUE = '#1f3fcb';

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
  standing(set.at(75, mid(75) - 4.6, 0), 16, 46, 2, { kind: 'delegate', poses: ['stand', 'phone', 'drink', 'stand'], turn: 3, clear: (x) => Math.abs(x - 5) < 8 }); // (but where the motorcade sets down: js/missions-data-wef.js DROPOFF)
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
    // (Gegenverkehr on the Talstrasse: at both its ends, and where one turns into it)
    streetSignals(set, [[777.7, -1454, 0.34], [645.9, -1185.8, 3.03], [642.8, -1157, -0.11], [289.1, -500.2, 2.01], [262.3, -486.6, -1.07], [-95.4, -272, 2.44], [-115.6, -249.9, -0.78], [-414.6, 108.1, 2.6], [-429.9, 133.9, -0.41], [-615.2, 403.8, 2.22]]);
    if (on) {
      // (on the square before the Loft 23; into the draws of the block beside it, as the signals: the set is full)
      set.oneCell = '-3|-7'; craftBeerStand(set.at(STREET.x, STREET.z, STREET.yaw).at(13.5, 26, -Math.PI / 2), { kind: 'delegate', keeper: 'winter' }); set.oneCell = null;
      wefGates(set, [...GATES, ...CHECKPOINTS]);
      googolBoard(set.at(495, -832, -1.4)); protest(set);
      container(set.at(445.5, -758, 0.85), { l: 6, hex: 0xf2f3f4, windows: 2 });
    }
    return set.part();
  },
  closures: (phase) => (phase === 'on' ? WEF_CLOSURES : []),
  // (from the station Platz to the Bahnhofstrasse in Dorf, already while the town is being built up and until it is taken down)
  contraflow: () => [{ street: 'Talstrasse', from: [-771, 606.8], to: [772.7, -1468.1] }],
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
