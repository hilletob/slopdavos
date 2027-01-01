import { KIND, Kit, STEEL, paint } from './lift-parts.js';
import { GONDOLA_DROP, cabinDropOf, cabinId } from './lift-cabins.js';
import { bullwheel, stationHut } from './lift-stations.js';
import { liftHouse, ownFar } from './lift-houses.js';
import { groundHeight } from './terrain.js';
import { QUALITY } from './quality.js';

// js/lift-terminals.js
// The ends of the T-bars, drag lifts, gondolas and aerial tramways (js/bergbahnen.js LIFT_TERMINALS plans them):
//  - 'frame': a T-bar in the open: the bullwheel at the rope's height under an arm on a column, the drive on it at the
//    valley end with the bars' rack and the attendant's hut, the counterweight behind it at the top;
//  - 'housed': the end lies in a mapped building: for a T-bar the wheel on its arm outside the wall, for a gondola or
//    tramway the steelwork of the mouth the ropes leave through, on the measured facade;
//  - 'station': a hall where no building is mapped.
// terminalKit(t): { x, y, z, yaw, kit(near) } for js/lift-lines.js, or null.

const FINE = !QUALITY.mobile;
const drive = paint(0x4c6a58, 0.5, 0.2), motor = paint(0x2f3438, 0.5, 0.3), dark = paint(0x24272a, 0.8, 0.1);

// A point `d` along the rope from the node: its position, the rope's height (chord less the sag) and the ground
function alongRope(t, d) {
  const { node, next, sag } = t, span = Math.hypot(next.x - node.x, next.z - node.z) || 1, f = d / span;
  const x = node.x + ((next.x - node.x) * d) / span, z = node.z + ((next.z - node.z) * d) / span;
  const g = groundHeight(x, z), base = d && Number.isFinite(g) && Math.abs(g - node.ground) < 12 ? g : node.ground;
  return { x, z, base, ropeY: node.y + (next.y - node.y) * f - 4 * sag * span * f * (1 - f), yaw: Math.atan2(next.x - node.x, next.z - node.z) };
}

export function terminalKit(t) {
  const house = liftHouse(t);
  if (t.mode === 'shared' || (t.mode === 'custom' && !house)) return null;
  const p = alongRope(t, house || t.mode === 'station' || t.mode === 'frame' || (t.lift === 'Bünda' && t.valley) ? 0 : t.type === 'tbar' ? t.exit + 1.8 : t.exit + 0.3);
  const cos = Math.cos(p.yaw), sin = Math.sin(p.yaw), H = p.ropeY - p.base;
  const ground = (x, z) => { const g = groundHeight(p.x + x * cos + z * sin, p.z - x * sin + z * cos) - p.base; return Number.isFinite(g) && Math.abs(g) < 12 ? g : 0; }; // (beyond the terrain grid the relief is coarser)
  const build = house || (t.lift === 'Bünda' && t.valley && t.mode === 'housed' ? buenda : t.type === 'tbar' ? tbar : t.mode === 'housed' ? mouth : hall);
  return { x: p.x, y: p.base, z: p.z, yaw: p.yaw, own: ownFar(t), kit: (near) => build(t, { H, R: t.gauge / 2, ground, base: p.base, near }) };
}
const lowest = (ground, pts) => pts.reduce((m, [x, z]) => Math.min(m, ground(x, z)), 0);

function tbar(t, { H, R, ground, near }) {
  const k = new Kit(), z = -R - 0.95, f = lowest(ground, [[-0.8, z - 0.8], [0.8, z - 0.8], [-0.8, z + 0.8], [0.8, z + 0.8]]) - 0.7, y = H + 0.72, c = near ? 0 : 0.04;
  // The column on its footing, the arm over the wheel
  k.box(1.7 - c, 0.35 - f, 1.7 - c, 0, (0.35 + f) / 2, z, STEEL.concrete, { skip: 'b' });
  if (!near) {
    k.box(0.4, H, 0.4, 0, H / 2 + 0.3, z, STEEL.mast, { skip: 'tb' }); k.box(0.3, 0.3, R + 1.2, 0, y, z / 2 + 0.2, STEEL.mast);
    k.drum([0, H, 0], [[-0.08, R - 0.06], [0.08, R - 0.06]], STEEL.galv, { axis: 'y', seg: 10 });
    if (t.valley) k.box(0.9, 0.6, 1.3, 0, H + 1.25, -0.3, drive); else k.box(0.9, 1.2, 0.8, 0, H - 1.1, z - 1.5, STEEL.concrete);
    if (t.hut) stationHut(k, 'timber', -1, 2 * R + 0.6, ground, false);
    return k;
  }
  for (const e of [-1, 1]) { k.bar([e * 0.6, 0.3, z], [e * 0.2, y + 0.1, z], 0.16, 0.2, STEEL.mast); k.bar([e * 0.2, y, z - 0.4], [e * 0.2, y, 0.9], 0.14, 0.26, STEEL.mast, { caps: true }); }
  for (let i = 0; i < 3; i++) { const v = 0.9 + i * (H - 1) / 3, x = 0.6 - 0.4 * (v / y); k.bar([-x, v, z], [x, v, z], 0.08, 0.1, STEEL.mast); }
  bullwheel(k, R, H, STEEL.galv);
  k.drum([0, H + 0.45, 0], [[-0.45, 0.1], [0.45, 0.1]], motor, { axis: 'y', seg: 8 });
  k.box(2 * R + 0.3, 0.12, 0.14, 0, y - 0.1, 0.85, STEEL.mast);
  for (const e of [-1, 1]) { k.bar([e * (R - 0.12), y - 0.1, 0.85], [e * (R - 0.12), H - 0.16, 0.85], 0.07, 0.07, STEEL.mast); for (let i = 0; i < 2; i++) k.wheel([e * R, H - 0.17, 0.65 + i * 0.4], 0.04, 0.14, STEEL.rubber, { seg: FINE ? 10 : 6, side: STEEL.rim }); }
  if (t.valley) {
    // The drive: gearbox and motor on the arm under a tin roof, the switch box on the column
    k.box(0.85, 0.5, 0.95, 0, H + 1.15, 0, drive); k.tube([[0, H + 1.18, -0.45], [0, H + 1.18, -1.35]], 0.26, motor, { sides: FINE ? 10 : 7, caps: true });
    k.box(1.7, 0.06, 2.6, 0, H + 1.75, -0.45, paint(0x8d9296, 0.6, 0.3, KIND.SNOWED), { rx: 0.05 });
    for (const a of [-0.75, 0.75]) for (const b of [-1.6, 0.7]) k.bar([a, y, b], [a, H + 1.75, b], 0.05, 0.05, STEEL.mast);
    k.box(0.4, 0.6, 0.25, 0, 1.5, z + 0.2, STEEL.yellow);
  } else {
    // The tensioning: a lever behind the column, the counterweight on its two cables
    k.box(0.4, 0.22, 2.0, 0, y, z - 0.95, STEEL.mast); k.wheel([0, y + 0.05, z - 1.5], 0.06, 0.3, STEEL.galv, { seg: 12 });
    k.box(1.0, 1.3, 0.85, 0, H - 1.2, z - 1.5, STEEL.concrete);
    for (const e of [-0.3, 0.3]) k.bar([e, y, z - 1.5], [e, H - 0.55, z - 1.5], 0.03, 0.03, dark);
  }
  if (t.rack) {
    // The rack the bars are stored on (beside the down rope)
    const x = R + 1.9, top = 2.8;
    for (const a of [-1.2, 3.2]) k.bar([x, ground(x, a) - 0.4, a], [x, top, a], 0.1, 0.1, STEEL.galv);
    k.bar([x, top, -1.3], [x, top, 3.3], 0.09, 0.09, STEEL.galv);
    for (let i = 0; i < 7; i++) { const a = -0.8 + i * 0.62; k.wheel([x, top - 0.25, a], 0.06, 0.15, STEEL.white, { seg: 9 }); k.bar([x, top - 0.4, a], [x, top - 1.8, a], 0.035, 0.035, STEEL.red); k.bar([x - 0.5, top - 1.85, a], [x + 0.5, top - 1.85, a], 0.06, 0.06, STEEL.black); }
  }
  if (t.hut) {
    stationHut(k, 'timber', -1, 2 * R + 0.6, ground, true);
    // the lane's ropes on their stakes, the notice
    for (const x of [-R - 1.6, -0.1]) { for (let i = 0; i < 4; i++) { const a = -2 - i * 2.4, g = ground(x, a); k.bar([x, g - 0.3, a], [x, g + 1, a], 0.05, 0.05, i % 2 ? STEEL.black : STEEL.yellow); if (i) k.bar([x, g + 0.9, a], [x, ground(x, a + 2.4) + 0.9, a + 2.4], 0.025, 0.025, STEEL.yellow); } }
    const g = ground(R + 1.2, -3);
    k.bar([R + 1.2, g - 0.3, -3], [R + 1.2, g + 2.1, -3], 0.07, 0.07, STEEL.galv);
    k.sign([[R + 1.55, g + 1.2, -3.05], [R + 0.85, g + 1.2, -3.05], [R + 0.85, g + 2.2, -3.05], [R + 1.55, g + 2.2, -3.05]], 'rules', STEEL.yellow);
  }
  return k;
}

// The Bünda T-bar's drive in the open bay of its valley station (js/bedraweg.js builds the bay, its lintel and ceiling,
// BUENDA_BAY): the horizontal bullwheel at the rope's height, its shaft up into the gearbox, the motor beside it, all
// hung from a steel frame of two beams under the bay's ceiling (4.25 m over the ground) with cross beams and hangers; a
// floodlight on the frame's front, a battery of small rollers on each rope where it leaves the bay.
function buenda(t, { H, R, near }) {
  const k = new Kit(), beam = 4.13, box = H + 0.75;
  if (!near) { k.drum([0, H, 0], [[-0.08, R - 0.06], [0.08, R - 0.06]], STEEL.galv, { axis: 'y', seg: 10 }); k.box(0.85, 0.5, 0.75, 0, box, 0, drive); return k; }
  for (const e of [-1, 1]) k.box(0.16, 0.24, 3.0, e * 0.9, beam, 0.1, STEEL.mast);
  for (const z of [-1.2, 0, 1.3]) k.box(2.0, 0.18, 0.16, 0, beam - 0.2, z, STEEL.mast);
  for (const x of [-0.6, 0.6]) for (const z of [-0.5, 0.5]) k.bar([x, beam - 0.1, z], [x, box + 0.3, z], 0.1, 0.1, STEEL.mast);
  k.box(1.5, 0.12, 1.3, 0, box + 0.3, 0, STEEL.grate);
  k.box(0.9, 0.55, 0.8, 0, box, 0, drive); k.tube([[0.75, box + 0.02, -0.7], [0.75, box + 0.02, 0.3]], 0.24, motor, { sides: 9, caps: true });
  k.drum([0, (box + H) / 2, 0], [[-(box - H) / 2, 0.11], [(box - H) / 2, 0.11]], motor, { axis: 'y', seg: 8 });
  k.box(0.35, 0.3, 0.15, 0.3, beam + 0.05, 1.65, dark); k.box(0.28, 0.22, 0.03, 0.3, beam + 0.05, 1.735, paint(0xfff0d2, 0.4, 0, KIND.NIGHT));
  bullwheel(k, R, H, STEEL.galv);
  for (const x of [-R, R]) { k.box(0.1, 0.12, 1.5, x, H + 0.32, 1.5, STEEL.mast); for (let i = 0; i < 3; i++) k.wheel([x, H + 0.17, 0.95 + i * 0.5], 0.04, 0.15, STEEL.rubber, { seg: 10, side: STEEL.rim }); }
  return k;
}

/** How far below the rope a cabin's floor hangs */
const drop = (t) => (t.kind === 'cable_car' ? cabinDropOf(cabinId(t.r)) : GONDOLA_DROP);

// The mouth of a housed gondola or tramway end: the ropes' saddles or rollers on a cross beam between two posts just
// outside the facade the ropes leave (t.facade, measured against swissBUILDINGS3D: LIFT_PORTALS), a dark reveal behind
// where the building's volume is closed; a gallery with a rail at the cabins' floor
function mouth(t, { H, R, ground, base, near }) {
  const k = new Kit(), cable = t.kind === 'cable_car', fa = t.facade, lift = t.node.ground - base, c = near ? 0 : 0.05;
  const halfW = R + (cable ? 2.4 : 1.9), clear = R + (cable ? 1.9 : 1.4); // (the cabins pass within ±clear)
  let top = H + (cable ? 1.5 : 1.2);
  if (fa) top = Math.max(H + 0.7, Math.min(top, fa.top + lift - 0.7)); // (under the roof's edge)
  const floor = H - drop(t) - 0.2, [left, right] = [fa ? Math.min(halfW, fa.left - 0.2) : halfW, fa ? Math.min(halfW, fa.right - 0.2) : halfW];
  // (the ropes and cabins come out of a dark opening, as wide as the wall runs)
  const x0 = -Math.max(clear, right), x1 = Math.max(clear, left);
  // (but on the Jakobshorn, whose hall stands open: js/jakobshorn-berg.js, and the Schiferbahn's on the Weissfluhjoch, which one walks through: js/parsenn-rooms.js)
  const open = /Jakobshorn/.test(t.lift) || (t.lift === 'Schiferbahn 2' && !t.valley);
  if (!open) k.face([[x0, floor, -0.22], [x1, floor, -0.22], [x1, top, -0.22], [x0, top, -0.22]], { ...dark, rgb: [0.012, 0.013, 0.015] });
  if (open && !near) return k.box(2 * R, 0.4, 0.4, 0, top + 0.1, 0, STEEL.mast);
  k.box(x1 - x0 + 0.5 - c, 0.42 - c, 0.42 - c, (x0 + x1) / 2, top + 0.1, 0, STEEL.mast);
  if (!open) k.box(x1 - x0 + 0.5 - c, 0.3 - c, 0.5 - c, (x0 + x1) / 2, floor - 0.1, 0, STEEL.concrete);
  if (!open) for (const x of [x0 - 0.05, x1 + 0.05]) k.box(0.36 - c, top - floor, 0.36 - c, x, (top + floor) / 2, 0, STEEL.mast);
  if (!near) return k;
  for (const x of [-R, R]) {
    // the saddles (tramways) or the rollers (gondolas), hung from the beam
    k.box(0.2, top - H + 0.2, 0.3, x + (cable ? 0 : Math.sign(x) * -0.3), (top + H) / 2 + 0.1, 0.3, STEEL.galv);
    if (cable) for (const o of [-0.35, 0.35]) k.bar([x + o, H - 0.1, -0.3], [x + o, H - 0.1 + (t.valley ? 0.25 : -0.25), 2.2], 0.12, 0.2, STEEL.galv, { caps: true });
    else for (let i = 0; i < 5; i++) k.wheel([x, H - 0.23, 0.2 + i * 0.47], 0.05, 0.2, STEEL.rubber, { seg: FINE ? 12 : 7, side: STEEL.rim });
    k.box(0.12, 0.2, 2.3, x - Math.sign(x) * 0.25, H - 0.35, 1.1, STEEL.galv);
  }
  k.box(1.1, 0.06, 2.2, 0, H - 0.6, 1.1, STEEL.grate);
  for (const x of [-0.55, 0.55]) for (const y of [0.5, 1]) k.bar([x, H - 0.6 + y, 0.1], [x, H - 0.6 + y, 2.2], 0.035, 0.035, STEEL.galv);
  if (!open) for (const x of [x0 + 0.4, 0, x1 - 0.4]) k.bar([x, floor, 0.2], [x, floor + 1.05, 0.2], 0.05, 0.05, STEEL.galv);
  k.box(0.9, 0.08, 0.2, 0, top - 0.16, 0.2, paint(0xfff0d2, 0.4, 0, KIND.NIGHT));
  if (!fa && floor > ground(0, 0) + 0.5) for (const x of [x0, x1]) k.box(0.36, floor - ground(x, 0) + 0.4, 0.36, x, (floor + ground(x, 0) - 0.4) / 2, 0, STEEL.mast);
  return k;
}

// A station hall where no building is mapped: the Schifer's white gabled house, its machinery in the open half, the name
// over it (photographs of 2019); the Parsennhütte's red-brown steel hall; the Güggel's platform
function hall(t, { H, R, ground, near }) {
  const k = new Kit(), cable = t.kind === 'cable_car', small = cable && t.occupancy < 50, c = near ? 0 : 0.12;
  const W = R + (cable ? 3.2 : 3.4), back = cable ? (small ? -4 : -9) : -14, front = cable ? 4 : 5.5, len = front - back, mid = (front + back) / 2;
  const plat = H - drop(t) - 0.12, eave = H + (cable ? (small ? 1.6 : 4.2) : 1.7), foot = lowest(ground, [[-W, back], [W, back], [-W, front], [W, front]]) - 0.8;
  const skin = cable ? paint(0x8b3a26, 0.6, 0.1, near ? KIND.SHEET : 0) : paint(0xe9e5da, 0.9), roof = paint(cable ? 0x7a3524 : 0x6a5a4c, 0.8, 0, near ? KIND.SNOWED : 0), timber = paint(0x6b4327, 0.85);
  k.box(2 * W - c, plat - foot, len - c, 0, (plat + foot) / 2, mid, STEEL.concrete, { skip: 'b' });
  k.box(2 * W - c, eave - plat, 0.35, 0, (eave + plat) / 2, back + 0.2, skin);
  for (const e of [-1, 1]) k.box(0.35, eave - plat, len - c, e * (W - 0.2), (eave + plat) / 2, mid, skin);
  if (cable) k.box(2 * W + 0.7 - c, 0.4, len + 0.8 - c, 0, eave + 0.1, mid, roof);
  else {
    // the gabled roof along the line, deep eaves, the gable's name
    const rise = W * 0.42, o = 1.1;
    for (const e of [-1, 1]) {
      const a = [e * (W + o), eave - o * 0.42, front + 1.2], b = [0, eave + rise, front + 1.2], z = back - 1;
      k.face([a, [a[0], a[1], z], [0, b[1], z], b].map((p, i, q) => (e > 0 ? q[i] : q[3 - i])), roof);
      k.face([a, [a[0], a[1], z], [0, b[1], z], b].map((p, i, q) => (e > 0 ? q[3 - i] : q[i])).map(([x, y, w]) => [x, y - 0.22, w]), timber);
      k.bar(a, b, 0.12, 0.3, timber);
    }
    k.face([[-W, eave, front - 0.02], [W, eave, front - 0.02], [0, eave + rise, front - 0.02]], skin);
    k.face([[W, eave, back], [-W, eave, back], [0, eave + rise, back]], skin);
    if (near) k.sign([[-2.4, eave + 0.1, front - 0.02], [2.4, eave + 0.1, front - 0.02], [2.4, eave + 0.85, front - 0.02], [-2.4, eave + 0.85, front - 0.02]], 'schifer', skin);
  }
  if (cable && !small) {
    // the Parsennhütte's restaurant beside it: a cream foot, a band of windows between red-brown boards, the flight of steps
    const x0 = W, x1 = W + 17, z0 = back + 1, z1 = -0.5, f = lowest(ground, [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) - 0.6, cream = paint(0xe3dcc6, 0.9), wood = paint(0x6b3f28, 0.8, 0, near ? KIND.SHEET : 0), y = plat + 0.6;
    k.box(x1 - x0 - c, y - f, z1 - z0 - c, (x0 + x1) / 2, (y + f) / 2, (z0 + z1) / 2, cream, { skip: 'b' }); k.box(x1 - x0 - c, 3.1 - c, z1 - z0 - c, (x0 + x1) / 2, y + 1.55, (z0 + z1) / 2, wood, { skip: 'b' });
    k.box(x1 - x0 + 1.2 - c, 0.35, z1 - z0 + 1.8 - c, (x0 + x1) / 2, y + 3.3, (z0 + z1) / 2, near ? roof : paint(0xb0aeaa, 0.8));
    if (near) {
      for (let i = 0; i < 7; i++) k.box(1.9, 1.35, 0.06, x0 + 1.8 + i * 2.25, y + 1.75, z1 + 0.02, paint(0x1a242c, 0.1, 0.2, KIND.PANES));
      for (let i = 0; i < 4; i++) k.box(1.1, 0.9, 0.06, x0 + 2.4 + i * 3.6, y - 1.7, z1 + 0.02, paint(0x1a242c, 0.1, 0.2, KIND.PANES));
      for (let i = 0; i < 9; i++) k.box(2.2, 0.08, 0.34, x0 + 9, y - 0.1 - i * 0.24, z1 + 0.5 + i * 0.34, STEEL.grate);
      for (const x of [x0 + 7.9, x0 + 10.1]) k.bar([x, y + 0.9, z1 + 0.4], [x, y - 1.2, z1 + 3.4], 0.06, 0.06, timber);
    }
  } else if (!cable) {
    // the Schifer's older house behind it to one side, higher, its upper storey in dark boards
    const x0 = -W - 6.5, x1 = W - 4.5, z0 = back - 9, z1 = back + 3, f = lowest(ground, [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) - 0.6, y = eave - 0.6, top1 = eave + 2.2, wood = paint(0x5e3420, 0.85, 0, near ? KIND.SHEET : 0), m = (x0 + x1) / 2, r = top1 + (x1 - x0) * 0.2;
    k.box(x1 - x0 - c, y - f, z1 - z0 - c, m, (y + f) / 2, (z0 + z1) / 2, skin, { skip: 'b' }); k.box(x1 - x0 - c, top1 - y, z1 - z0 - c, m, (top1 + y) / 2, (z0 + z1) / 2, wood, { skip: 'b' });
    for (const [z, e] of [[z1 - c / 2, 1], [z0 + c / 2, -1]]) k.face([[x0, top1, z], [x1, top1, z], [m, r, z]].map((p, i, q) => (e > 0 ? p : q[2 - i])), wood);
    for (const e of [-1, 1]) { const a = m + e * ((x1 - x0) / 2 + 1.2), ya = top1 - 0.48; k.face([[a, ya, z1 + 1.2], [a, ya, z0 - 1.2], [m, r + 0.05, z0 - 1.2], [m, r + 0.05, z1 + 1.2]].map((p, i, q) => (e > 0 ? p : q[3 - i])), roof); k.face([[a, ya - 0.2, z1 + 1.2], [a, ya - 0.2, z0 - 1.2], [m, r - 0.15, z0 - 1.2], [m, r - 0.15, z1 + 1.2]].map((p, i, q) => (e > 0 ? q[3 - i] : p)), timber); }
    if (near) for (let i = 0; i < 3; i++) for (const v of [y - 2.2, y + 0.8]) k.box(0.9, 1.1, 0.06, x0 + 1.4 + i * 1.7, v, z1 + 0.02, paint(0x1a242c, 0.1, 0.2, KIND.PANES));
  }
  k.face([[-W + 0.4, plat, back + 0.45], [W - 0.4, plat, back + 0.45], [W - 0.4, eave, back + 0.45], [-W + 0.4, eave, back + 0.45]], dark);
  if (!near) return k;
  const blue = cable ? STEEL.galv : paint(0x2c5c9c, 0.5, 0.2);
  for (const e of [-1, 1]) for (let z = back + 1.5; z < front - 1; z += 3) k.box(0.04, 1.2, 1.6, e * (W + 0.0), plat + (eave - plat) * 0.55, z + 0.6, paint(0x1a242c, 0.1, 0.2, KIND.PANES));
  k.box(2 * W - 0.6, 0.35, 0.3, 0, eave - 0.3, front - 0.3, blue);
  if (cable) {
    for (const x of [-R, R]) {
      k.box(0.35, eave - plat, 0.35, x * 0.45, (eave + plat) / 2, front - 1, STEEL.galv);
      k.wheel([x, H - 1.55, small ? -1.5 : -3.4], 0.2, 1.5, STEEL.galv, { seg: FINE ? 24 : 14 });
      for (const o of [-0.35, 0.35]) k.bar([x + o, H - 0.1, -1.4], [x + o, H - 0.12, front], 0.12, 0.2, STEEL.galv, { caps: true });
    }
    k.box(2 * W - 0.8, 0.5, 0.5, 0, H + 0.9, -1.4, STEEL.galv);
  } else {
    bullwheel(k, R, H + 0.02, blue, -4);
    for (const x of [-R, R]) {
      k.box(0.25, 0.3, len - 4, x * 0.8, H + 0.55, mid + 1.5, blue);
      for (let i = 0; i < (FINE ? 9 : 5); i++) k.wheel([x, H + 0.42, -2.5 + i * (FINE ? 0.8 : 1.6)], 0.09, 0.27, STEEL.rubber, { seg: 9, side: STEEL.rim });
      k.box(0.3, H + 0.5 - plat, 0.3, x * 0.8, (H + 0.5 + plat) / 2, 1.5, blue);
    }
    for (const z of [-4, 0, 3.5]) k.box(2 * R, 0.3, 0.25, 0, H + 0.85, z, blue);
  }
  for (const y of [0.5, 1.0]) k.bar([-W + 0.4, plat + y, front - 0.15], [W - 0.4, plat + y, front - 0.15], 0.05, 0.05, STEEL.galv);
  for (const x of [-R, 0, R]) k.box(1.2, 0.08, 0.25, x, eave - 0.55, mid + 1, paint(0xfff0d2, 0.4, 0, KIND.NIGHT));
  return k;
}
