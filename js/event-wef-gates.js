import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAINT, container } from './event-kit.js';
import { LooseProps, looseMovers } from './event-loose-props.js';
import { createBoom, stepBoom } from './event-loose-physics.js';
import { BONES, OUTFITS, boxOf, neckRing, beanie, part, rod, shell } from './mission-people.js';
import { QUALITY } from './quality.js';

// js/event-wef-gates.js
// The control posts round the closed streets of the WEF (GATES in js/wef-pursuit.js), after press pictures of the weeks
// of 2018 to 2026: mesh fences behind white tarpaulin, a frame of squared timber to walk through, tapered blocks of
// concrete along the lane, red and white water barriers, the folding signal of the police, cones and beacons with amber
// lamps, wardens in orange, officers in yellow, soldiers, a patrol car of the Kantonspolizei with its blue light.
// There are two controls with people, cabin and patrol cars, both on the Promenade: in Dorf just after the Bahnhofstrasse,
// where the street stays open and everybody rolls past at a walk (CHECKPOINTS), and at the Scalettastrasse, where the
// closed zone begins (`east`). The other gates are only closures: fences, planks, signs, a warden at most, the bus's
// lane left free on the Obere Strasse. What closes the lane itself is loose (js/event-loose-props.js) or a barrier's arm
// (stepBoom), up for the buses, the police and a motorcade: a car gets through all of them.
//
// In a gate's frame +z leads into the zone and the traffic comes from -z; +x is on the left hand of whoever goes in.
// LANE: half the width no solid stands in; BUS: where the shuttle's two lanes are, nothing at all there.
// (The officers' clothes, kapoWinter, are js/police-kit.js's; that and js/mission-cars.js are not imported here, so that a
// set stays light: the game has both.) The writing on the tarpaulins, the matrix board and the shape of the permit board are invented.

const { WHITE, ALU, STEEL, WOOD, BLACK } = PAINT;
export const LANE = 1.9, BUS = 3.1;
const ORANGE = 0xf26a1b, NAVY = 0x1b2438, SILVER = 0xe3e8ec, RED = 0xc8202b, SNOW = 0xe9eef3, OLIVE = 0x4d5240, BLUE = 0x1b4f9c;
const ALL_DAY = [0, 24];

// --- Who stands there -----------------------------------------------------------------------------------------------------------
const lid = (h, hex, low) => part(shell(h, 0.026, (a) => 1.6 - 0.3 * Math.max(0, Math.sin(a)) + low * Math.max(0, -Math.sin(a) + 0.3)), hex, BONES.HEAD);
const wand = () => [part(rod([-0.25, 0.8, 0.03], [-0.25, 0.72, 0.045], 0.018, 8), 0x17181b, BONES.FOREARM_R), part(rod([-0.25, 0.72, 0.045], [-0.25, 0.4, 0.1], 0.021, 8), 0xff3a26, BONES.FOREARM_R)];
OUTFITS.wefWarden ??= {
  top: ORANGE, hem: 0.82, puff: 0.024, glow: 0.07, legs: 0x1d2230, hands: 0xe9ebec, shoes: 0x121317, band: SILVER, bands: [1.0, 1.05, 1.2, 1.25], braces: true, legBands: true,
  gear: (h) => [neckRing(h, NAVY), ...beanie(h, 0x17181c), ...wand()]
};
OUTFITS.wefSoldier ??= {
  top: 0x59604a, top2: 0x474c38, split: 1.16, hem: 0.86, puff: 0.02, legs: 0x4a4b38, hands: 0x23251f, shoes: 0x17150f,
  gear: (h) => [neckRing(h, 0x3b3f30), lid(h, 0x4a4f3a, 0.3), part(boxOf(0.34, 0.05, 0.26, 0, 1.0, 0), 0x2f3226, BONES.PELVIS),
    ...[[0.09, 1.2], [-0.09, 1.2], [0, 1.1]].map(([x, y]) => part(boxOf(0.12, 0.11, 0.05, x, y, 0.155, -0.08), 0x3a3e2c, BONES.CHEST)),
    // (patches of the camouflage: brown and black on the back and the chest)
    ...[[0.1, 1.36, -0.15, 0x6b4c31], [-0.1, 1.27, -0.165, 0x22251d], [0.06, 1.14, -0.16, 0x6b4c31], [-0.12, 1.37, 0.125, 0x6b4c31]].map(([x, y, z, c]) => part(boxOf(0.1, 0.07, 0.014, x, y, z, 0, 0, x * 3), c, BONES.CHEST))]
};
/** Their places: officers in yellow, wardens in orange, soldiers */
const officer = (f, x, z, yaw = Math.PI, o) => f.person(x, z, yaw, { kind: 'kapoWinter', keep: true, hours: ALL_DAY, ...o });
const warden = (f, x, z, yaw = Math.PI, o) => f.person(x, z, yaw, { kind: 'wefWarden', keep: true, hours: ALL_DAY, ...o });
const soldier = (f, x, z, yaw = Math.PI, o) => f.person(x, z, yaw, { kind: 'wefSoldier', hours: ALL_DAY, ...o });

// --- What is written there --------------------------------------------------------------------------------------------------------
const text = (t, bg, fg, sub, o) => ({ text: t, bg, fg, sub, weight: 800, ...o });
const WALK_IN = text('Eingang / Entrance', '#1c56b0', '#fff'), WALK_OUT = text('Ausgang / Exit', '#1c56b0', '#fff');
const POLICE = text('POLIZEI', '#16305f', '#fff', 'Kontrolle · Checkpoint');
const SHUT = text('Strasse gesperrt', '#16305f', '#fff', 'Road closed'); // (a mere closure: nobody takes it for a checkpoint)
const TOWN = [text('Davos denkt nach.', '#f1f3f4', '#1c56b0', 'Bitte nicht stören'), text('Davos denkt nach.', '#f1f3f4', '#1c56b0', 'Please do not disturb')];
const EXCEPT_PASS = text('ausgenommen', '#f6f7f5', '#15171a', 'mit Bewilligung', { border: '#15171a' }), EXCEPT_BUS = text('ausgenommen', '#f6f7f5', '#15171a', 'Bus / Shuttle', { border: '#15171a' });
const detour = (left) => ({ key: `wef-detour ${left}`, ppm: 90, draw(g, W, H) {
  g.fillStyle = '#f28a1a'; g.fillRect(0, 0, W, H); g.fillStyle = '#15171a'; g.font = `800 ${H * 0.3}px Helvetica, Arial, sans-serif`; g.fillText('Umleitung', W / 2, H * 0.27, W * 0.9);
  g.beginPath(); for (const [x, y] of [[0.14, 0.62], [0.6, 0.62], [0.6, 0.48], [0.88, 0.7], [0.6, 0.92], [0.6, 0.78], [0.14, 0.78]]) g.lineTo((left ? 1 - x : x) * W, y * H); g.fill();
} });
const PERMITS = { key: 'wef-permits', ppm: 110, draw(g, W, H) {
  g.fillStyle = '#f4f6f7'; g.fillRect(0, 0, W, H); g.fillStyle = '#1c56b0'; g.fillRect(0, 0, W, H * 0.2);
  g.fillStyle = '#fff'; g.font = `800 ${H * 0.085}px Helvetica, Arial, sans-serif`; g.fillText('Zufahrt mit', W / 2, H * 0.075, W * 0.9); g.font = `600 ${H * 0.055}px Helvetica, Arial, sans-serif`; g.fillText('Access with', W / 2, H * 0.15, W * 0.9);
  [['A', '#d1232a', 'Limousine'], ['B', '#2c9a4b', 'Lieferung'], ['H', '#f2b51c', 'Hotelgast'], ['K', '#7a3f9d', 'Käse']].forEach(([k, c, t], i) => {
    const y = H * (0.31 + i * 0.18); g.fillStyle = c; g.fillRect(W * 0.08, y - H * 0.065, W * 0.24, H * 0.13); g.fillStyle = '#fff'; g.font = `800 ${H * 0.09}px Helvetica, Arial, sans-serif`; g.fillText(k, W * 0.2, y);
    g.fillStyle = '#15171a'; g.font = `600 ${H * 0.058}px Helvetica, Arial, sans-serif`; g.fillText(t, W * 0.64, y, W * 0.56);
  });
} };
const matrix = (a, b) => ({ key: `matrix ${a}`, ppm: 90, draw(g, W, H) {
  g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffb02e'; g.font = `700 ${H * 0.36}px "Courier New", monospace`;
  g.fillText(a, W / 2, H * 0.3, W * 0.92); g.fillText(b, W / 2, H * 0.72, W * 0.92);
  g.fillStyle = '#0b0c0e'; const s = H / 34; for (let x = 0; x < W; x += s) g.fillRect(x, 0, s * 0.22, H); for (let y = 0; y < H; y += s) g.fillRect(0, y, W, s * 0.22); // (the dots of its lamps)
} });

// --- What it is built of -----------------------------------------------------------------------------------------------------------
/** A block narrower at the top, l along z */
function wedge(w, h, l, k = 0.62) {
  const g = new THREE.BoxGeometry(w, h, l).translate(0, h / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > h * 0.5) p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * (1 - (1 - k) * w / l));
  g.computeVertexNormals();
  return g;
}
/** Barriers filled with water, red and white in turn, from (x, z) along z */
function water(f, x, z, n) {
  for (let i = 0; i < n; i++) {
    const b = f.at(x, z + i * 1.5), hex = i % 2 ? 0xe9ebea : 0xcf2a22;
    b.put(wedge(0.5, 0.46, 1.44, 0.6), hex, 0, 0, 0, { glow: 0.12 }); b.box(0.28, 0.42, 1.38, 0, 0.44, 0, hex, { glow: 0.12 }); b.cyl(0.05, 0.05, 0.05, 0, 0.86, 0.4, BLACK, { seg: 8 });
    b.solid(0.5, 0.9, 1.5, 0, 0);
  }
}
/** Mesh fence panels across from x0 to x1; `cloth`: white tarpaulin over them, `prints` its lettering in turn */
function fences(f, x0, x1, z, { cloth = true, prints = [], h = 2.15 } = {}) {
  const n = Math.max(1, Math.round((x1 - x0) / 3)), w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const p = f.at(x0 + (i + 0.5) * w, z), a = w / 2 - 0.04;
    for (const s of [-1, 1]) { p.rod([s * a, 0.04, 0], [s * a, h, 0], 0.022, ALU); p.box(0.24, 0.14, 0.68, s * (a - 0.1), 0, 0, 0x9a9c98); }
    for (const y of [0.16, h]) p.rod([-a, y, 0], [a, y, 0], 0.016, ALU);
    if (cloth) {
      p.box(w - 0.1, h - 0.3, 0.018, 0, 0.22, 0, 0xe9ecee, { glow: 0.12 });
      const art = prints[i % (prints.length || 1)];
      if (art && w > 1.7) p.sign(Math.min(2.6, w - 0.3), 0.85, 0, 1.4, -0.03, art, { yaw: Math.PI, glow: 0.55 });
    } else for (let k = 1; k < 11; k++) p.rod([-a + k * w / 11, 0.16, 0], [-a + k * w / 11, h, 0], 0.006, ALU, { seg: 3 });
    p.solid(w, h, 0.14, 0, 0);
  }
}
/** Crowd barriers across from x0 to x1 */
function rails(f, x0, x1, z, art = null) {
  const n = Math.max(1, Math.round((x1 - x0) / 2.3)), w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const p = f.at(x0 + (i + 0.5) * w, z), a = w / 2 - 0.05;
    for (const y of [0.18, 1.08]) p.rod([-a, y, 0], [a, y, 0], 0.02, ALU);
    for (const s of [-1, 1]) { p.rod([s * a, 0.02, 0], [s * a, 1.08, 0], 0.02, ALU); p.box(0.05, 0.03, 0.6, s * (a - 0.3), 0, 0, ALU); }
    for (let k = 1; k < 10; k++) p.rod([-a + k * w / 10, 0.18, 0], [-a + k * w / 10, 1.08, 0], 0.008, ALU, { seg: 4 });
    if (art) p.sign(w - 0.2, 0.62, 0, 0.66, -0.03, art, { yaw: Math.PI, glow: 0.5 });
    p.solid(w, 1.1, 0.14, 0, 0);
  }
}
/** The way through for people on foot: a frame of squared timber with struts and a rubber mat */
function portal(f, x, z, w = 1.9) {
  const p = f.at(x, z), a = w / 2 + 0.07;
  for (const s of [-1, 1]) { p.box(0.14, 2.6, 0.14, s * a, 0, 0, WOOD); p.rod([s * a, 1.5, 0.05], [s * a, 0.05, 0.95], 0.05, WOOD, { seg: 4 }); p.solid(0.16, 2.6, 0.2, s * a, 0); }
  p.box(w + 0.3, 0.16, 0.14, 0, 2.6, 0, WOOD).box(w + 0.1, 0.12, 0.1, 0, 2.08, 0, WOOD);
  p.sign(w - 0.1, 0.36, 0, 2.4, -0.09, WALK_IN, { yaw: Math.PI, glow: 0.9 }).sign(w - 0.1, 0.36, 0, 2.4, 0.09, WALK_OUT, { glow: 0.9 });
  p.box(w - 0.2, 0.025, 1.5, 0, 0.01, 0, 0x26282b).cyl(0.07, 0.07, 0.05, 0, 2.02, 0, 0xffe2b0, { glow: 1, seg: 10 });
}
/** A signal on its post: a red disc with the white bar (no entry), or the white one with the red rim (no vehicles); a board under it */
function signal(f, x, z, { bar = false, under = null } = {}) {
  const p = f.at(x, z), disc = (r, d, hex, k) => p.put(new THREE.CylinderGeometry(r, r, 0.012, 28).rotateX(Math.PI / 2), hex, 0, 2.3, -0.045 - d, { glow: k });
  p.cyl(0.032, 0.032, 2.62, 0, 0, 0, STEEL, { seg: 8 });
  disc(0.33, 0, bar ? RED : 0xd0202a, 0.5); if (bar) p.box(0.46, 0.11, 0.01, 0, 2.245, -0.056, WHITE, { glow: 0.5 }); else disc(0.25, 0.008, 0xf2f3f1, 0.45);
  if (under) p.sign(0.72, 0.36, 0, 1.75, -0.045, under, { yaw: Math.PI, glow: 0.45 }).box(0.72, 0.36, 0.015, 0, 1.57, -0.03, STEEL);
  p.solid(0.12, 2.5, 0.12, 0, 0);
}
/** A board on two posts, to be read from outside */
function panel(f, x, z, w, h, art, y = 1.6) {
  const p = f.at(x, z);
  for (const s of [-1, 1]) p.cyl(0.03, 0.03, y + h / 2, s * (w / 2 - 0.12), 0, 0, STEEL, { seg: 6 });
  p.box(w, h, 0.03, 0, y - h / 2, -0.03, 0xc9cdd0).sign(w, h, 0, y, -0.055, art, { yaw: Math.PI, glow: 0.55 }).solid(w, y + h / 2, 0.14, 0, 0);
}
/** A matrix board on its trailer */
function matrixBoard(f, x, z, art) {
  const p = f.at(x, z);
  p.box(1.5, 0.3, 1.2, 0, 0.35, 0, 0xd9a01c).box(0.12, 1.3, 0.12, 0, 0.6, 0, STEEL).box(2.1, 1.15, 0.16, 0, 1.55, 0, BLACK).sign(1.96, 1.02, 0, 2.12, -0.09, art, { yaw: Math.PI, glow: 2 });
  for (const s of [-1, 1]) p.put(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 14).rotateZ(Math.PI / 2), BLACK, s * 0.82, 0.3, 0);
  p.rod([0, 0.42, 0.6], [0, 0.36, 1.7], 0.04, STEEL); p.solid(1.9, 2.6, 1.3, 0, 0);
}
/** Lamps on a tripod: they light the post at night */
function flood(f, x, z, yaw = Math.PI, h = 3.6) {
  const p = f.at(x, z, yaw);
  p.rod([0, 0.6, 0], [0, h, 0], 0.028, ALU);
  for (let i = 0; i < 3; i++) { const a = i * 2.09; p.rod([0, 1.1, 0], [Math.sin(a) * 0.6, 0.02, Math.cos(a) * 0.6], 0.018, ALU); }
  p.box(1, 0.05, 0.05, 0, h, 0, ALU);
  for (const s of [-1, 1]) p.box(0.4, 0.32, 0.1, s * 0.3, h - 0.14, 0.08, BLACK, { pitch: 0.35 }).box(0.35, 0.27, 0.02, s * 0.3, h - 0.13, 0.145, 0xfff3d8, { pitch: 0.35, glow: 1 });
  p.solid(0.3, h, 0.3, 0, 0);
}
/** The control room: a white cabin with a lit window, the police's name on it; its front to +z of `yaw` */
function cabin(f, x, z, yaw, { l = 4, w = 2.3 } = {}) {
  const c = f.at(x, z, yaw);
  container(c, { l, w, h: 2.55, hex: 0xe6e9ea, windows: 1, door: true });
  c.box(l + 0.02, 0.34, w + 0.12, 0, 2.18, 0, BLUE).sign(Math.min(2.2, l - 0.4), 0.3, 0, 2.35, w / 2 + 0.08, text('POLIZEI', '#1b4f9c', '#fff'), { glow: 1 });
  if (f.set.winter) c.put(wedge(w - 0.1, 0.16, l - 0.1, 0.9), SNOW, 0, 2.54, 0, { yaw: Math.PI / 2 });
}
/** A sentry's hut, just big enough for one */
function hut(f, x, z, yaw = Math.PI) {
  const c = f.at(x, z, yaw);
  c.box(1.15, 2.2, 1.15, 0, 0, 0, OLIVE).box(1.35, 0.09, 1.35, 0, 2.2, 0, 0x34382c).box(0.75, 0.75, 0.04, 0, 1.15, 0.58, 0xffe2b0, { glow: 0.9 });
  for (const s of [-1, 1]) c.box(0.04, 0.55, 0.6, s * 0.58, 1.25, 0, 0xffe2b0, { glow: 0.8 });
  if (f.set.winter) c.put(wedge(1.25, 0.14, 1.25, 0.85), SNOW, 0, 2.29, 0);
  c.solid(1.15, 2.3, 1.15, 0, 0);
}
/** The post of a barrier, its lamp; the arm itself moves (booms): from x towards the road, `side` its side of it */
function boom(f, x, z, side, long = 6.3, o = {}) {
  const p = f.at(x, z), [wx, wz] = f.world(x, z);
  p.box(0.34, 1.05, 0.34, 0, 0, 0, 0xd9a01c).box(0.36, 0.06, 0.36, 0, 1.05, 0, BLACK).solid(0.4, 1.1, 0.4, 0, 0);
  (f.set.boomList ||= []).push(createBoom({ x: wx, z: wz, y: f.set.ground(wx, wz) + 0.95, yaw: f.yaw, side, long, ...o }));
}
/** Heaps the plough has left */
function heaps(f, list) { if (f.set.winter) for (const [x, z, r] of list) f.at(x, z, x).put(new THREE.SphereGeometry(r, 12, 7).scale(1.5, 0.55, 1), 0xd7dee5, 0, 0.02, 0); }
function toilet(f, x, z, yaw) { const c = f.at(x, z, yaw); c.box(1.1, 2.1, 1.1, 0, 0, 0, 0x2a66b8).put(wedge(1.15, 0.25, 1.15, 0.75), 0xeef0ef, 0, 2.1, 0).box(0.8, 1.85, 0.03, 0, 0.1, 0.56, 0x3a78cc).solid(1.1, 2.3, 1.1, 0, 0); }

/** A lorry of the army, its canvas over the bed; the bonnet to +z of `yaw` */
function lorry(f, x, z, yaw) {
  const c = f.at(x, z, yaw);
  c.box(2.3, 0.22, 6.6, 0, 0.85, 0, 0x22251d).box(2.35, 0.55, 4.3, 0, 1.07, -1.1, OLIVE).box(2.3, 1.45, 4.2, 0, 1.62, -1.1, 0x3f4534).put(wedge(2.3, 0.3, 4.2, 0.6), 0x3f4534, 0, 3.05, -1.1);
  c.box(2.25, 1.05, 1.9, 0, 0.75, 2.25, OLIVE).put(wedge(2.2, 0.95, 1.75, 0.86), OLIVE, 0, 1.8, 2.2).put(wedge(1.95, 0.62, 1.83, 0.9), 0x171b1e, 0, 1.92, 2.21).box(2.35, 0.3, 0.2, 0, 0.55, 3.25, 0x22251d);
  for (const s of [-1, 1]) { c.cyl(0.13, 0.13, 0.05, s * 0.82, 1.05, 3.22, 0xf4f0dc, { glow: 0.5, seg: 12, pitch: Math.PI / 2 }); for (const w of [2.2, -1.5, -2.75]) c.put(new THREE.CylinderGeometry(0.5, 0.5, 0.32, 16).rotateZ(Math.PI / 2), 0x17181a, s * 1.02, 0.5, w); }
  c.solid(2.4, 3.3, 6.7, 0, 0);
}

// --- The seven -----------------------------------------------------------------------------------------------------------------------
// loose(kind, x, z, yaw): what a car knocks over; car(x, z, yaw): a patrol car standing there, its blue light on
const row = (loose, kind, list) => list.forEach(([x, z, yaw]) => loose(kind, x, z, yaw));
const LAYOUT = {
  // the Promenade's end at Platz: shut, nobody there: fences, planks, the signs, the way through for people on foot
  // (the Scalettastrasse goes off to the left here, to the right at the other end)
  west(f, loose) {
    fences(f, 2.95, 11.6, 0, { prints: [SHUT, null, TOWN[0]] }); fences(f, -3.85, -2.95, 0, { cloth: false }); portal(f, -4.95, 0); fences(f, -11.9, -6.1, 0, { prints: [TOWN[1], null] });
    signal(f, 3.35, -2.4, { bar: true }); signal(f, -3.35, -2.4, { bar: true }); panel(f, -4.4, -15.6, 1.2, 0.8, detour(true), 1.7); heaps(f, [[8.2, 1.6, 1.1], [-9, 1.7, 1]]);
    row(loose, 'plank', [[-0.95, -0.2], [0.95, -0.2]]); row(loose, 'beacon', [[-2.2, -1.2], [2.2, -1.2]]); loose('triopan', 0, -2.4); row(loose, 'cone', [[-2.6, -4], [2.6, -4]]);
  },
  // the control at the Scalettastrasse, where the closed Promenade begins: everything they have. Water barriers lead to the
  // barrier's arm, it goes up for whoever may pass; the cabin with its blue toilet and the lorry on the wide side, a house
  // hard by the pavement on the other
  east(f, loose, car) {
    water(f, 2.75, -5.6, 4); water(f, -2.75, -5.6, 4); boom(f, -2.95, 1.1, -1, 5.6, { buses: false });
    fences(f, 3.1, 4.9, 0, { prints: [POLICE] }); fences(f, -3.8, -3.1, 0); portal(f, -4.85, 0); fences(f, -14.6, -6, 0, { prints: [POLICE, TOWN[0], POLICE] });
    car(-8, -4.9, Math.PI / 2 - 0.25); car(-5.9, 8.4, 0.12); cabin(f, -9.2, 3.2, Math.PI, { l: 5 }); toilet(f, -13, 3, Math.PI); lorry(f, -9.6, 10.6, 0.06); flood(f, -3.6, 2); flood(f, 3.7, 1.5);
    matrixBoard(f, 4.9, -7.6, matrix('POLIZEI', 'GESPERRT')); panel(f, -4.4, -8, 1.2, 0.8, detour(false), 1.7); panel(f, -5.4, -2, 1.2, 2, PERMITS, 1.45); signal(f, 3.5, -6.2, { bar: true }); signal(f, -3.5, -6.6, { under: EXCEPT_PASS });
    row(loose, 'beacon', [[-2.75, -6.9], [2.75, -6.9]]); loose('triopan', -2.9, -8.8); row(loose, 'cone', [[-2.7, -7.8], [2.7, -7.8], [2.8, -9.4], [2.75, 3], [2.75, 5], [-2.9, 4.4]]);
    officer(f, 2.75, 1.3, Math.PI, { pose: 'wave' }); officer(f, -3.5, -0.9, Math.PI + 0.3); warden(f, -6.5, 1.1, 2.2); warden(f, -4.5, -3.4, Math.PI); soldier(f, 4.5, 1.4, Math.PI + 0.4); soldier(f, -7.1, -1.4); soldier(f, -3.4, 3.4, Math.PI - 0.5);
  },
  // the control in Dorf: the street stays open, one after the other at a walk past them; all of it on the two pavements
  // and behind them, the arm up
  dorf(f, loose, car) {
    boom(f, -3.75, 0, -1, 6.3, { open: true }); cabin(f, 6.75, 2.4, -Math.PI / 2); hut(f, -6.4, 2.6, Math.PI / 2); car(-6.7, -4.2, 0.08); flood(f, 5.4, -1.4); flood(f, -5.6, 0.6);
    for (const [s, x, z0, z1, prints] of [[1, 5.7, -9, -2.9, [POLICE, TOWN[0]]], [-1, 5.7, 4.4, 10.4, [TOWN[1], POLICE]]]) fences(f.at(s * x, (z0 + z1) / 2, s * Math.PI / 2), -(z1 - z0) / 2, (z1 - z0) / 2, 0, { prints });
    matrixBoard(f, 6.3, -13.4, matrix('KONTROLLE', '30 km/h')); heaps(f, [[6.6, 8, 1.1], [-7, -10.4, 1.2]]);
    loose('triopan', -3.9, -11.4); for (const s of [-1, 1]) { row(loose, 'cone', [[s * 3.2, -9.6], [s * 3.15, -7.2], [s * 3.1, -4.8], [s * 3.15, 3.4], [s * 3.2, 5.8]]); loose('beacon', s * 3.2, -2.4); }
    officer(f, 3.75, -1.1, Math.PI, { pose: 'wave' }); officer(f, -3.9, 1.3, Math.PI - 0.4); warden(f, 3.9, 2.2, Math.PI + 0.6); soldier(f, 4.3, -3.4, Math.PI + 0.5); soldier(f, -4.9, -0.9, Math.PI - 0.6);
  },
  // the side streets are only shut, a warden at most: a fence, planks, the signs (the Hertistrasse off the Talstrasse) …
  herti(f, loose) {
    fences(f, -3.8, -2.9, 0, { cloth: false }); fences(f, -10.2, -3.8, 0, { cloth: false }); fences(f, 2.9, 3.7, 0, { cloth: false }); portal(f, 4.75, 0); fences(f, 5.85, 11.6, 0, { cloth: false });
    signal(f, -3.35, -2.2, { bar: true }); signal(f, 3.35, -2.2, { bar: true, under: EXCEPT_PASS }); heaps(f, [[7.4, 1.8, 0.9], [-7.4, 1.4, 1.1]]);
    row(loose, 'plank', [[-0.95, -0.2], [0.95, -0.2]]); row(loose, 'beacon', [[-2.2, -1], [2.2, -1]]); row(loose, 'cone', [[-2.5, -3.4], [2.5, -3.4]]);
    warden(f, 3.4, 1.2, Math.PI - 0.3);
  },
  // … the Richtstattweg down from the Scalettastrasse
  richtstatt(f, loose) {
    rails(f, 2.75, 7.3, 0, SHUT); rails(f, -7.1, -4.7, 0, SHUT); signal(f, 3.1, -1.4, { under: EXCEPT_PASS }); heaps(f, [[8.3, 0.2, 1.1], [-8.4, 0.3, 1.2], [-6.2, 2.4, 0.8]]);
    row(loose, 'plank', [[-0.95, 0], [0.95, 0]]); row(loose, 'cone', [[-2.3, -1.4], [2.3, -1.4]]);
  },
  // … the Obere Strasse at its Dorf end: the shuttle's arm, all of it on the strip beside the Promenade
  'obere-dorf'(f, loose) {
    boom(f, 3.6, 0, 1); signal(f, -3.55, -2.2, { bar: true }); signal(f, 3.55, -2.2, { under: EXCEPT_BUS }); row(loose, 'cone', [[3.4, -3.4], [3.4, 6.2], [3.4, 7.8]]);
    warden(f, 3.5, 1.2, Math.PI - 0.5);
  },
  // … and at its Platz end, under the high wall
  'obere-platz'(f, loose) {
    boom(f, -3.6, 0, -1); signal(f, -3.5, -1.5, { under: EXCEPT_BUS }); rails(f, -5.9, -4.1, 0.2, SHUT); row(loose, 'cone', [[-3.4, -3.4], [-3.4, 6.4], [-3.4, 8]]);
    warden(f, -3.5, 1.2, Math.PI + 0.4);
  }
};

/** The gates `list` (GATES) into the set; call before its set.part(). → { loose, cars } */
export function wefGates(set, list) {
  const loose = new LooseProps(set), cars = [];
  for (const q of list) {
    const f = set.at(q.x, q.z, q.yaw), g = loose.group(q.x, q.z, 14);
    g.id = q.id;
    LAYOUT[q.id]?.(f, (kind, x, z, yaw = 0) => loose.put(g, f, kind, x, z, yaw + Math.PI), (x, z, yaw) => {
      const [wx, wz] = f.world(x, z), a = q.yaw + yaw, s = Math.sin(a) * 1.4, c = Math.cos(a) * 1.4, u = set.ground(wx + s, wz + c), v = set.ground(wx - s, wz - c);
      cars.push({ body: 'police', x: wx, y: (u + v) / 2, z: wz, yaw: a, pitch: -Math.atan2(u - v, 2.8), blue: true, solid: false });
      f.at(x, z, yaw).solid(1.9, 1.6, 4.7, 0, 0);
    });
  }
  loose.finish();
  parked(set, cars); booms(set, set.boomList || []); walkingPace(set, list.filter((q) => q.id === 'dorf'));
  return { loose, cars };
}

/** The patrol cars that stand there: the game's own model, one draw for all of them, those near the camera */
function parked(set, cars) {
  set.patrols = cars.map(({ x, z, yaw }) => ({ x, z, yaw })); // (who sees what the player does: js/wef-pursuit-world.js)
  if (!cars.length) return;
  const far = QUALITY.mobile ? 160 : 450, group = new THREE.Group();
  group.name = `${set.name} patrol cars`; group.visible = false;
  set.group.add(group);
  let pool = null, wait = 0, shown = '';
  set.disposals.push(() => { pool = false; });
  set.updates.push((dt, { camera: c }) => {
    if (!c || (wait -= dt) > 0) return;
    wait = 0.5;
    const near = cars.filter((q) => Math.hypot(q.x - c.x, q.z - c.z) < far), key = near.map((q) => cars.indexOf(q)).join();
    if (key === shown) return;
    if (!pool) {
      if (pool === null) {
        pool = undefined; // (asked for)
        import('./mission-cars.js').then(({ CarPool }) => { if (pool === undefined) pool = new CarPool({ storage: (o) => o, group, hooks: {}, trafficBodies: [] }, { kinds: { police: cars.length }, bodies: 0 }); });
      }
      return;
    }
    shown = key; group.visible = near.length > 0; pool.draw(near);
  });
}

/** The barriers' arms, down across the road: up for a bus, struck aside by a car (js/event-loose-physics.js stepBoom) */
function booms(set, list) {
  if (!list.length) return;
  const n = 9, parts = [];
  for (let i = 0; i < n; i++) parts.push(tint(new THREE.BoxGeometry(1 / n, 0.11, 0.07).translate((i + 0.5) / n, 0, 0), i % 2 ? WHITE : RED));
  const geo = mergeGeometries(parts), mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.5 }), mesh = new THREE.InstancedMesh(geo, mat, list.length);
  mesh.name = `${set.name} booms`; mesh.castShadow = true; mesh.frustumCulled = false;
  set.group.add(mesh);
  set.disposals.push(() => { geo.dispose(); mat.dispose(); mesh.dispose(); });
  const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), m = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const place = () => {
    list.forEach((b, i) => { e.set(0, b.yaw + (b.side > 0 ? Math.PI : 0) + b.swing * (b.side > 0 ? 1 : -1), b.lift); mesh.setMatrixAt(i, m.compose(p.set(b.x, b.y, b.z), q.setFromEuler(e), s.set(b.long, 1, 1))); });
    mesh.instanceMatrix.needsUpdate = true;
  };
  place();
  set.updates.push((dt, ctx) => {
    let moved = false;
    const cars = [...(ctx.cars?.() || [])]; for (const f of looseMovers) cars.push(...[f()].flat()); // (a motorcade: js/missions-wef-posts.js)
    for (const b of list) { const hit = stepBoom(b, dt, cars, ctx.buses || []); if (hit) ctx.knocked?.(b.x, b.y, b.z, hit * 0.4); moved ||= b.moved; }
    if (moved) place();
  });
}
/** The traffic goes past the controls `posts` on the open street at a walk (js/traffic.js v.slow; whom something else holds stays held) */
export const WALK = 3.2; // m/s
function walkingPace(set, posts) {
  const slowed = new Set(), free = (v) => { if (v.slow === WALK) v.slow = Infinity; };
  if (!posts.length) return;
  set.disposals.push(() => { slowed.forEach(free); slowed.clear(); });
  set.updates.push((dt, { traffic }) => {
    if (!traffic) return;
    const now = new Set();
    for (const list of [traffic.cars, traffic.buses]) for (const v of list || []) for (const q of posts) {
      const dx = v.x - q.x, dz = v.z - q.z; if (Math.abs(dx) > 20 || Math.abs(dz) > 20) continue;
      const s = Math.sin(q.yaw), c = Math.cos(q.yaw), along = dx * s + dz * c;
      if (Math.abs(dx * c - dz * s) < q.half + 1 && along > -13 && along < 3) { now.add(v); if (v.slow === Infinity) v.slow = WALK; }
    }
    for (const v of slowed) if (!now.has(v)) { free(v); slowed.delete(v); }
    for (const v of now) slowed.add(v);
  });
}
function tint(geo, hex) {
  const g = geo.toNonIndexed(), c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
}
