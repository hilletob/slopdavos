import { craftBeerStand } from './event-craft-beer.js';
import { EventSet, barTable, beerTable, flag, pagoda, stall, standing } from './event-kit.js';
import { DOCK, LOUNGE, WATER_Y, cableAt } from './lake-sport-data.js';
import { inLake } from './davos-lake.js';
import { KRAFTWERK_BOARD, KRAFTWERK_FLAG, KRAFTWERK_LONG, NETNODE_BOARD, NETNODE_FLAG, NETNODE_LONG } from './sponsor-boards.js';

// js/event-wakeweeks.js
// The Wake Weeks' contest day in the Salezerbucht (js/event-world.js puts it up). In reality the Wake Weeks last the whole summer (17 June to
// 14 September 2026, wakeweeks.ch), and so does the cable with its obstacles and the container lounge (js/wake-world.js, always there in
// summer). What this set adds for one day is the crowd on the bank and the terrace, the judges' tent, the music, a stall, the beer, the
// flags and the advertising. The contest itself is the game's own idea.

const TEAL = 0x1595b8, YELLOW = 0xf2c81e, DARK = 0x1b1f23;
const TITLE = { key: 'wake-contest', ppm: 70, draw(g, W, H) {
  const c = g.createLinearGradient(0, 0, W, 0); c.addColorStop(0, '#0d3f57'); c.addColorStop(1, '#1595b8'); g.fillStyle = c; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = H * 0.05; g.beginPath(); for (let x = 0; x <= W; x += 6) g.lineTo(x, H * 0.88 + Math.sin(x / W * 24) * H * 0.04); g.stroke();
  g.fillStyle = '#f2c81e'; g.font = `900 ${H * 0.44}px Helvetica, Arial, sans-serif`; g.fillText('WAKE WEEKS CONTEST', W / 2, H * 0.36, W * 0.94); g.fillStyle = '#fff'; g.font = `700 ${H * 0.2}px Helvetica, Arial, sans-serif`; g.fillText('Salezerbucht · Davosersee', W / 2, H * 0.67);
} };

/** A place beside the cable's line, on the shore: s along it, u metres to the east */
const by = (s, u) => cableAt(s, u);
const HEAD = { x: LOUNGE.x, z: LOUNGE.z };

export function build({ phase = 'on' } = {}) {
  if (phase !== 'on') return null;
  const set = new EventSet('Wake Weeks', { winter: false, seed: 61 }), dry = (x, z) => !inLake(x, z) && set.ground(x, z) > 0.6;
  set.hours = [10, 21];
  // the terrace and the ground before the containers
  const C = set.at(LOUNGE.x, LOUNGE.z, LOUNGE.yaw), deck = LOUNGE.h + 0.16;
  for (const [x, z, pose, jump] of [[-5.2, 1.9, 'cheer', 0.12], [-3.6, 1.9, 'clap', 0], [-1.6, 1.95, 'phone', 0], [-0.7, 1.9, 'drink', 0], [1.5, 1.95, 'clap', 0], [3.6, 1.9, 'wave', 0.05], [5, 1.9, 'cheer', 0.1], [-2.6, -1.4, 'drink', 0], [-1.7, -1.6, 'drink', 0], [2.2, -1.3, 'stand', 0]]) C.person(x, z, 0, { y: deck, pose, jump });
  for (const x of [-4, 0.4, 4]) { const q = C.world(x, 7.6); if (dry(...q)) barTable(C.at(x, 7.6), { n: 3 }); }
  // the bank: whoever watches stands along the water, to both sides of the dock
  const D = set.at(DOCK.x, DOCK.z, DOCK.yaw), face = DOCK.yaw;
  for (let i = 0; i < 46; i++) {
    const e = i % 2 ? 1 : -1, x = e * (5 + (i >> 1) * 0.95 + set.rand() * 0.5);
    // (the first dry row from the water, a second behind it)
    for (let z = 2; z > -16; z -= 0.5) { const [wx, wz] = D.world(x, z); if (!dry(wx, wz)) continue; const back = i % 3 === 0 ? 1.1 : 0.4, [px, pz] = D.world(x, z - back); if (dry(px, pz)) set.at(px, pz, face).person(0, 0, (set.rand() - 0.5) * 0.7, { pose: ['cheer', 'clap', 'stand', 'phone', 'clap', 'wave'][i % 6], jump: i % 6 === 0 ? 0.13 : 0 }); break; }
  }
  // the judges' tent and the music on the bank west of the dock
  const spot = (x, z) => { for (let k = 0; k < 14; k += 0.5) { const [wx, wz] = D.world(x, z - k), [ax, az] = D.world(x, z - k + 2.6); if (dry(wx, wz) && dry(ax, az)) return set.at(wx, wz, face); } return null; };
  const J = spot(-9, 1);
  if (J) {
    pagoda(J, { s: 4, open: ['front', 'left', 'right'], hex: 0xf4f6f6 });
    J.box(3, 0.05, 0.7, 0, 0.76, 0.7, DARK).box(2.9, 0.7, 0.04, 0, 0.05, 1.02, TEAL).solid(3, 0.8, 0.7, 0, 0.7);
    for (const x of [-1, 0, 1]) { J.box(0.42, 0.05, 0.4, x, 0.44, 0, DARK); J.person(x, -0.02, 0, { pose: 'bench', y: 0 }); }
    J.sign(3.6, 0.7, 0, 2.62, 2.06, TITLE, { glow: 0.4 });
  }
  const M = spot(9.5, 1);
  if (M) {
    M.box(1.9, 0.95, 0.7, 0, 0, 0, DARK).box(1.7, 0.06, 0.6, 0, 0.95, 0, 0x2d3338).solid(1.9, 1.1, 0.7, 0, 0).person(0, -0.75, 0, { pose: 'cheer', jump: 0.06, beat: 5.2, y: 0 });
    for (const x of [-1.7, 1.7]) M.box(0.6, 1.5, 0.55, x, 0, 0.1, 0x121416).cyl(0.2, 0.2, 0.03, x, 0.95, 0.37, 0x33383d, { pitch: Math.PI / 2 }).solid(0.6, 1.5, 0.55, x, 0.1);
    M.sign(1.86, 0.66, 0, 0.5, 0.37, NETNODE_BOARD, { glow: 0.3 });
  }
  // the title over the way in, the stall and the beer behind the containers, tables
  const G = (x, z, turn = 0) => { const [wx, wz] = C.world(x, z); return dry(wx, wz) ? set.at(wx, wz, LOUNGE.yaw + turn) : null; };
  const gate = G(-12.5, 3); if (gate) { for (const e of [-3.2, 3.2]) gate.rod([e, 0, 0], [e, 3.7, 0], 0.06, 0x9aa0a4).solid(0.3, 3, 0.3, e, 0); gate.sign(6.4, 1.2, 0, 3.05, 0.05, TITLE, { glow: 0.5, both: true }); }
  const s = G(-11, -5.5); if (s) stall(s, { w: 3.2, hex: 0xb07a45, roof: TEAL, sign: { text: 'GLACÉ', bg: '#f2c81e', fg: '#14181c' } });
  const b = G(-15.5, -4.5); if (b) craftBeerStand(b);
  for (const [x, z] of [[-14.5, 7], [-17.5, 5]]) { const f = G(x, z, 0.3); if (f) beerTable(f, { n: 4 }); }
  { const f = G(-13, 0.4); if (f) standing(f, 9, 4.5, 2.6, { poses: ['drink', 'stand', 'drink'], turn: 3 }); }
  // the advertising: boards along the bank facing the riders and the lake, long ones on the terrace's rail, flags at both ends
  [-17, -13.6, 5.6, 14.6, 18, 21.4].forEach((x, i) => { for (let z = 3; z > -14; z -= 0.4) { const [wx, wz] = D.world(x, z); if (dry(wx, wz)) { set.at(wx, wz, face).sign(2.6, 0.92, 0, 0.62, 0.02, i % 2 ? KRAFTWERK_BOARD : NETNODE_BOARD, { glow: 0.2, both: true }).rod([-1.1, 0, 0], [-1.1, 0.6, 0], 0.025, DARK).rod([1.1, 0, 0], [1.1, 0.6, 0], 0.025, DARK); break; } } });
  C.sign(3, 0.45, -4.4, deck + 0.42, 2.46, NETNODE_LONG, { glow: 0.3 }).sign(3, 0.45, 4.4, deck + 0.42, 2.46, KRAFTWERK_LONG, { glow: 0.3 });
  for (const [x, art] of [[-20, NETNODE_FLAG], [-6.2, KRAFTWERK_FLAG], [6.6, NETNODE_FLAG], [24, KRAFTWERK_FLAG]]) { const f = spot(x, 2); if (f) flag(f, art, { pole: 5.4, w: 1.05, h: 3.6, banner: true }); }
  // on the obstacles' sides, and yellow buoys for the day at the turns
  for (const [o, u, art] of [[124, -8.1, NETNODE_BOARD], [124, -5.1, KRAFTWERK_BOARD]]) { const p = by(o, u), f = set.at(p.x, p.z, face + (u < -6.6 ? -1 : 1) * Math.PI / 2, WATER_Y); f.sign(2.6, 0.86, 0, 0.7, 0.02, art, { glow: 0.15 }); }
  for (const [s2, u] of [[4, 5], [4, -5]]) { const p = by(s2, u); set.at(p.x, p.z, 0, WATER_Y).ball(0.5, 0, 0.2, 0, YELLOW, { seg: 12, rings: 8 }); }
  return set.part();
}
export const wakeweeks = { id: 'wakeweeks', places: [HEAD], build };
