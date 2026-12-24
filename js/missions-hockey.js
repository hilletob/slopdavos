import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { EISSTADION } from './landmark-buildings-data.js';
import { HOCKEY, RINK } from './missions-data-ice.js';
import { CHARGE, aimOf, passTo, situation, startMatch, stepMatch } from './missions-data-hockey.js';
import { buildIceHud, buildStands, poseSkater, rinkIceY, rinkShape, rinkSound, rinkTexture } from './missions-ice.js';
import { buildCeiling, buildCrowd, buildCube } from './missions-zamboni.js';
import { cheerArms } from './missions-sport.js';
import { particles } from './missions-kit.js';
import { BONES as B, Cast, DressedCrowd, OUTFITS, Poser, boxOf, neckRing, part, beanie, rings, shell } from './mission-people.js';
import { loadPersonModel } from './person-models.js';
import { chosenFigure } from './player-figure.js';
import { QUALITY } from './quality.js';
import { t } from './i18n.js';
import { el } from './dom.js';

// js/missions-hockey.js
// The runtime of both hockey missions (js/missions-data-hockey.js has the game): one feature, `hockeyMatch`, on one of two
// sites (def.hockey.site): the arena, built here (the rink in the Eisstadion with its goals, stands, crowd and cube), or
// the pond (HOCKEY_SITES.pond, js/missions-outdoor.js). The input is read by the camera (the stick pushed up skates away
// from it), the players are the game's converted figures in their teams' kit (js/mission-people.js, an instanced draw a
// team), on skates and with both hands on their sticks; the goalies the same figures in pads. The camera stays behind the
// player and always looks the way his team attacks: when the puck is behind him it backs off until it has both.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const live = (run) => run.phase === 'ready' || run.phase === 'running';
const num = (v) => (v === true ? 1 : +v || 0);
const smooth = (f) => f * f * (3 - 2 * f);
const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _x = new THREE.Vector3(), _z = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
const _w = { x: 0, z: 0 };

// =====================================================================================================================
// The kit: figures' outfits (js/mission-people.js OUTFITS), a skater's gear tied to his bones
const SIDES = [1, -1], SHIN = [B.SHIN_L, B.SHIN_R], THIGH = [B.THIGH_L, B.THIGH_R], FOOT = [B.FOOT_L, B.FOOT_R], FORE = [B.FOREARM_L, B.FOREARM_R], UPPER = [B.UPPER_ARM_L, B.UPPER_ARM_R];
const STEEL = 0xc4ccd4, BOOT = 0x15171b;
const oval = (x, y, z, rx, rz) => (a) => [x + Math.cos(a) * rx, y, z + Math.sin(a) * rz];
const skatesOn = (low, laces = 0xe8eaec) => SIDES.flatMap((s, i) => {
  const x = 0.09 * s, seg = low ? 6 : 10;
  return [
    part(rings([oval(x, 0.0, 0.035, 0.048, 0.145), oval(x, 0.05, 0.035, 0.054, 0.148), oval(x, 0.1, 0.0, 0.052, 0.1), oval(x, 0.135, -0.015, 0.05, 0.07)], seg, true), BOOT, FOOT[i]),
    part(rings([oval(x, 0.12, -0.012, 0.055, 0.075), oval(x, 0.24, -0.015, 0.062, 0.078)], seg), BOOT, SHIN[i]),
    part(boxOf(0.022, 0.03, 0.27, x, -0.016, 0.03), 0xf2f3f4, FOOT[i]), part(boxOf(0.007, 0.055, 0.31, x, -0.058, 0.035), STEEL, FOOT[i]),
    part(boxOf(0.05, 0.012, 0.09, x, 0.105, 0.085, 0.5), laces, FOOT[i])
  ];
});
const gloves = (hex, cuff) => SIDES.flatMap((s, i) => [part(boxOf(0.105, 0.15, 0.125, 0.262 * s, 0.8, 0.02, 0, 0, 0.1 * s), hex, FORE[i]), part(boxOf(0.12, 0.05, 0.14, 0.252 * s, 0.895, 0.01, 0, 0, 0.1 * s), cuff, FORE[i])]);
/** The breezers: wide shorts from the hips to over the knees */
const breezers = (hex, stripe, low) => SIDES.flatMap((s, i) => [
  part(rings([oval(0.095 * s, 0.86, 0, 0.09, 0.11), oval(0.105 * s, 0.77, 0.005, 0.118, 0.132), oval(0.105 * s, 0.57, 0.012, 0.108, 0.118), oval(0.1 * s, 0.565, 0.01, 0.07, 0.08)], low ? 7 : 12), hex, THIGH[i]),
  part(boxOf(0.012, 0.28, 0.07, 0.222 * s, 0.71, 0.005), stripe, THIGH[i])
]).concat(part(rings([oval(0, 0.9, 0, 0.15, 0.115), oval(0, 0.82, 0, 0.195, 0.145), oval(0, 0.76, 0, 0.19, 0.14)], low ? 8 : 14), hex, B.PELVIS));
const shoulders = (hex, low) => [part(new THREE.CapsuleGeometry(0.1, 0.25, 3, low ? 6 : 10).rotateZ(Math.PI / 2).scale(1, 0.78, 1.12).translate(0, 1.415, -0.012), hex, B.CHEST)]
  .concat(SIDES.map((s, i) => part(new THREE.SphereGeometry(0.088, low ? 6 : 10, low ? 5 : 7).translate(0.2 * s, 1.405, -0.01), hex, UPPER[i])));
/** The player's helmet with its visor (a band of clear plastic before the eyes, the sky-blue of its reflections) */
const helmetRim = (a) => 1.66 - 0.4 * Math.max(0, Math.sin(a)) ** 1.5 + 0.42 * Math.max(0, -Math.sin(a) + 0.3) ** 0.8;
function visor(h, off, phi0, phi1, half, seg) {
  const pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const a = Math.PI / 2 - half + (2 * half * i) / seg;
    for (const phi of [phi0, phi1]) { const s = Math.sin(phi); pos.push(h.x + Math.cos(a) * s * (h.rx + off), h.y + Math.cos(phi) * (h.ry + off), h.z + Math.sin(a) * s * (h.rz + off)); }
    if (i) { const p = (i - 1) * 2; idx.push(p, p + 1, p + 2, p + 2, p + 1, p + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const helmet = (h, hex) => [part(shell(h, 0.031, helmetRim), hex, B.HEAD), part(visor(h, 0.042, h.eyes - 0.34, h.eyes + 0.12, 1.0, h.low ? 5 : 12), 0x8fa6ba, B.HEAD), part(visor(h, 0.036, 1.75, 2.0, Math.PI, h.low ? 8 : 16), hex, B.HEAD)];
/** A team's outfit: jersey and stripes, helmet, breezers, socks, gloves */
const teamKit = ({ top, band, shell: head, pants, socks, glove = pants }) => ({
  top, hem: 0.8, puff: 0.03, legs: socks, hands: glove, shoes: BOOT, band, bands: [0.9, 0.945, 0.835, 0.865], neck: 1.52,
  gear: (h) => [neckRing(h, band, { y0: 1.45, y1: 1.52, wide: 0.012 }), ...helmet(h, head), ...shoulders(top, h.low), ...breezers(pants, band, h.low), ...gloves(glove, band), ...skatesOn(h.low)]
});
/** A goalie: the mask with its cage, the big pads on the shins, the catcher (left) and the blocker (right) */
const goalieKit = ({ top, band, mask, pads, pants }) => ({
  top, hem: 0.78, puff: 0.055, legs: pants, hands: 0x1b1d22, shoes: BOOT, band, bands: [0.9, 0.95, 9, 9],
  gear: (h) => [
    neckRing(h, band, { y0: 1.45, y1: 1.53, wide: 0.02 }), ...shoulders(top, h.low), ...breezers(pants, band, h.low), ...skatesOn(h.low),
    part(new THREE.SphereGeometry(0.128, h.low ? 9 : 16, h.low ? 7 : 12).scale(0.92, 1.12, 1.08).translate(0, h.y - 0.02, h.z), mask, B.HEAD),
    part(visor({ ...h, rx: 0.1, ry: 0.128, rz: 0.12, y: h.y - 0.02 }, 0.022, 1.12, 1.95, 0.72, h.low ? 5 : 10), 0x1a1e24, B.HEAD),
    ...[1.26, 1.46, 1.66, 1.84].map((phi) => part(visor({ ...h, rx: 0.1, ry: 0.128, rz: 0.12, y: h.y - 0.02 }, 0.027, phi - 0.025, phi + 0.025, 0.74, h.low ? 5 : 10), 0xc9d0d8, B.HEAD)),
    ...SIDES.flatMap((s, i) => [
      part(boxOf(0.27, 0.6, 0.13, 0.095 * s, 0.4, 0.105, -0.04), pads, SHIN[i]), part(boxOf(0.25, 0.2, 0.12, 0.095 * s, 0.77, 0.12, 0.16), pads, SHIN[i]), part(boxOf(0.24, 0.13, 0.2, 0.095 * s, 0.09, 0.12, 0.35), pads, SHIN[i]),
      part(boxOf(0.275, 0.05, 0.136, 0.095 * s, 0.53, 0.106, -0.04), band, SHIN[i]), part(boxOf(0.275, 0.05, 0.136, 0.095 * s, 0.28, 0.096, -0.04), band, SHIN[i])
    ]),
    part(new THREE.CylinderGeometry(0.15, 0.12, 0.08, h.low ? 8 : 14).rotateX(Math.PI / 2).scale(0.9, 1.15, 1).translate(0.27, 0.75, 0.06), pads, FORE[0]), part(boxOf(0.13, 0.13, 0.13, 0.26, 0.88, 0.02), band, FORE[0]),
    part(boxOf(0.2, 0.36, 0.05, -0.26, 0.84, 0.08), pads, FORE[1]), part(boxOf(0.12, 0.14, 0.12, -0.26, 0.82, 0.01), 0x1b1d22, FORE[1])
  ]
});
/** The pond: jackets and hats, skates and gloves, no armour */
const pondKit = ({ top, top2, hat, legs }) => ({
  top, top2, split: 1.24, hem: 0.87, puff: 0.02, legs, hands: 0x23262c, shoes: BOOT, gear: (h) => [neckRing(h, top2), ...beanie(h, hat, top), ...skatesOn(h.low, 0x3a2f26)]
});
const HCD = { top: 0x1b3f92, band: 0xf4c300, shell: 0x16347c, pants: 0x14213f, socks: 0xf4c300, glove: 0x16347c };
const ZSC = { top: 0xe9edf2, band: 0xc8202a, shell: 0xf1f3f5, pants: 0x1d2a55, socks: 0xe9edf2, glove: 0x1d2a55 };
Object.assign(OUTFITS, {
  hockeyHome: teamKit(HCD), hockeyAway: teamKit(ZSC),
  goalieHome: goalieKit({ top: HCD.top, band: HCD.band, mask: HCD.band, pads: 0xf3f4f6, pants: HCD.pants }),
  goalieAway: goalieKit({ top: ZSC.top, band: ZSC.band, mask: 0xf1f3f5, pads: 0xe6e9ee, pants: ZSC.pants }),
  pondHome: pondKit({ top: 0x2a6be0, top2: 0x1c4aa3, hat: 0xf1f3f5, legs: 0x2b3038 }),
  pondAway: pondKit({ top: 0xe0702a, top2: 0xa94d17, hat: 0x2f3a33, legs: 0x3a3f4a })
});

// =====================================================================================================================
// The arena
/** The meshes of `group` merged, one a material (the goals: some twenty tubes and nets) */
function bake(group) {
  group.updateMatrixWorld(true);
  const by = new Map();
  group.traverse((o) => { if (o.isMesh) { const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g); o.geometry.dispose(); } });
  const out = new THREE.Group();
  for (const [mat, list] of by) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = !mat.transparent; out.add(m); for (const g of list) g.dispose(); }
  return out;
}
// The netting: white cords on clear (diagonal: the diamonds of a hockey net), tiled at `NET_CELL` m
const NET_CELL = 0.11;
function netTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(255, 255, 255, 0.95)'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const scaleUV = (geo, su, sv) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; };
const BACK_H = 0.95;
/** A goal (local: x back into the net, z across; the goal line at x = 0): the red frame, the white base, the net's top and
 *  sides; its back (backNet) is a mesh of its own, it bulges where the puck hits it */
function buildGoal(mat, netMat, baseMat) {
  const H = HOCKEY, g = new THREE.Group(), D = H.netDepth;
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  for (const y of SIDES) {
    add(new THREE.CylinderGeometry(0.03, 0.03, H.barZ, 8), mat, 0, H.barZ / 2, y * H.postY);
    add(new THREE.CylinderGeometry(0.025, 0.025, D, 6).rotateZ(Math.PI / 2), baseMat, D / 2, 0.025, y * H.postY);
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(D, 0); sh.lineTo(D, BACK_H); sh.lineTo(0, H.barZ); sh.closePath();
    add(scaleUV(new THREE.ShapeGeometry(sh), 1 / NET_CELL, 1 / NET_CELL), netMat, 0, 0, y * H.postY);
  }
  add(new THREE.CylinderGeometry(0.03, 0.03, 2 * H.postY + 0.06, 8).rotateX(Math.PI / 2), mat, 0, H.barZ, 0);
  add(new THREE.CylinderGeometry(0.025, 0.025, 2 * H.postY, 6).rotateX(Math.PI / 2), baseMat, D, 0.025, 0);
  const topL = Math.hypot(D, H.barZ - BACK_H);
  add(scaleUV(new THREE.PlaneGeometry(topL, 2 * H.postY), topL / NET_CELL, (2 * H.postY) / NET_CELL).rotateX(-Math.PI / 2), netMat, D / 2, (H.barZ + BACK_H) / 2, 0).rotation.z = -Math.atan2(H.barZ - BACK_H, D);
  return g;
}
function backNet(netMat, s) {
  const geo = scaleUV(new THREE.PlaneGeometry(2 * HOCKEY.postY, BACK_H, 10, 6), (2 * HOCKEY.postY) / NET_CELL, BACK_H / NET_CELL).rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, netMat);
  mesh.position.set(s * (HOCKEY.goalX + HOCKEY.netDepth), BACK_H / 2, 0);
  return { mesh, rest: Float32Array.from(geo.attributes.position.array), s, t: -1, y: 0, z: 0.4, amp: 0 };
}

function buildArena(run) {
  const y = rinkIceY(), root = new THREE.Group();
  root.name = 'IceRink';
  // the ice (lit like under the arena's floodlights: its colour also as emission)
  const tex = rinkTexture();
  const iceGeo = new THREE.ShapeGeometry(rinkShape(RINK.halfL, RINK.halfW, RINK.corner), 12), uv = iceGeo.attributes.uv, pa = iceGeo.attributes.position;
  for (let i = 0; i < pa.count; i++) uv.setXY(i, (pa.getX(i) + RINK.halfL) / (2 * RINK.halfL), 1 - (pa.getY(i) + RINK.halfW) / (2 * RINK.halfW));
  iceGeo.rotateX(Math.PI / 2); // (shape x → local x, shape y → local z = the rink's y)
  const ice = new THREE.Mesh(iceGeo, new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.32, roughness: 0.15, side: THREE.DoubleSide }));
  ice.receiveShadow = true;
  root.add(ice);
  // the boards (white, a yellow kick strip, the blue dasher on top) and the glass over them
  const ring = rinkShape(RINK.halfL, RINK.halfW, RINK.corner).getSpacedPoints(160);
  const wall = (h0, h1, colour, opts = {}) => {
    const pos = [];
    for (let i = 0; i < ring.length - 1; i++) { const a = ring[i], b = ring[i + 1]; pos.push(a.x, h0, a.y, b.x, h0, b.y, b.x, h1, b.y, a.x, h0, a.y, b.x, h1, b.y, a.x, h1, a.y); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.6, side: THREE.DoubleSide, emissive: colour, emissiveIntensity: 0.28, ...opts }));
  };
  root.add(wall(0, 0.2, 0xf2c400), wall(0.2, 1.04, 0xf4f6f8), wall(1.04, 1.12, 0x1d3f8f), wall(1.12, 2.9, 0xcfe6ff, { transparent: true, opacity: 0.1, depthWrite: false, emissiveIntensity: 0 }));
  // the goals
  const red = new THREE.MeshStandardMaterial({ color: 0xd8202a, roughness: 0.4, emissive: 0xd8202a, emissiveIntensity: 0.2 }), base = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5 });
  const netTex = netTexture();
  const net = new THREE.MeshStandardMaterial({ color: 0xffffff, map: netTex, emissive: 0xffffff, emissiveMap: netTex, emissiveIntensity: 0.25, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.9 });
  const goals = new THREE.Group(), lamps = [];
  const lampBase = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.6 });
  run.hky.nets = SIDES.map((s) => {
    const goal = buildGoal(red, net, base);
    goal.position.x = s * HOCKEY.goalX; if (s < 0) goal.rotation.y = Math.PI;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.4), lampBase); b.position.set(s * (RINK.halfL + 0.3), 2.9, 0);
    goals.add(goal, b);
    const back = backNet(net, s);
    root.add(back.mesh);
    // the goal judge's red lamp over the glass, its glow (on for a goal)
    const mat = new THREE.MeshBasicMaterial({ color: 0x5a1010 }), lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.3, 12), mat);
    lamp.position.set(s * (RINK.halfL + 0.3), 3.1, 0);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), new THREE.MeshBasicMaterial({ color: 0xff1a08, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.copy(lamp.position); glow.visible = false;
    root.add(lamp, glow);
    lamps.push({ mat, glow, on: 0 });
    return back;
  });
  run.hky.lamps = lamps;
  root.add(bake(goals));
  root.position.set(RINK.x, y, RINK.z);
  root.rotation.y = Math.atan2(RINK.ux, RINK.uz) - Math.PI / 2;
  run.group.add(root);
  // the stands, the crowd on them, the roof from within, the cube over centre ice
  const floor = Math.min(...EISSTADION.outline.map((p) => groundHeight(p.x, p.z)));
  const stands = buildStands(y + 1.15, floor + EISSTADION.eaves - 0.6);
  run.group.add(stands, buildCeiling(floor));
  run.hky.fans = buildCrowd(run, stands, QUALITY.mobile ? 0.07 : 0.62);
  run.group.add(run.hky.fans);
  const cube = run.hky.cube = buildCube();
  cube.group.position.set(0, 14.5, 0);
  root.add(cube.group);
  return { y, ox: RINK.x, oz: RINK.z, ux: RINK.ux, uz: RINK.uz, lit: 0.36, reach: { x: RINK.halfL + 0.8, y: RINK.halfW + 0.4 }, kits: ['hockeyHome', 'hockeyAway'], arena: true };
}

/** The sites a match is played on: def.hockey.site → (run) => { y: the ice's height, ox, oz: the centre spot, ux, uz: the way
 *  the player's team attacks, lit: the lamps' share on the figures, reach: how far the camera goes, kits } */
export const HOCKEY_SITES = { arena: buildArena };

// =====================================================================================================================
// The HUD: the scoreboard, a line for what just happened, the first match's three hints
const STYLE = `
.hky-board { position: fixed; left: 50%; top: calc(max(12px, env(safe-area-inset-top)) + 66px); transform: translateX(-50%); z-index: 12; pointer-events: none; display: grid;
  grid-template-columns: auto auto auto; align-items: center; column-gap: 12px; padding: 7px 14px; font-weight: 750; color: #fff; white-space: nowrap; }
.hky-team { display: flex; align-items: center; gap: 7px; font-size: 15px; letter-spacing: 0.03em; }
.hky-team i { width: 10px; height: 18px; border-radius: 2px; display: inline-block; }
.hky-score { font-size: 25px; font-weight: 850; line-height: 1; font-variant-numeric: tabular-nums; }
.hky-time { grid-column: 1 / 4; text-align: center; font-size: 12.5px; font-weight: 650; opacity: 0.85; margin-top: 3px; font-variant-numeric: tabular-nums; }
.hky-flash { position: fixed; left: 50%; top: calc(max(12px, env(safe-area-inset-top)) + 142px); transform: translateX(-50%); z-index: 12; pointer-events: none; font-size: 17px; font-weight: 800;
  color: #fff; text-shadow: 0 2px 8px rgba(0,0,0,0.75); text-align: center; opacity: 0; transition: opacity 0.2s; white-space: nowrap; }
.hky-flash.is-on { opacity: 1; } .hky-flash.is-good { color: #6ee79a; } .hky-flash.is-bad { color: #ff9484; } .hky-flash.is-gold { color: #ffd04a; }
.hky-hint { position: fixed; left: 50%; bottom: 96px; transform: translateX(-50%); z-index: 12; pointer-events: none; margin: 0; padding: 10px 16px; list-style: none; font-size: 13.5px; font-weight: 600; line-height: 1.5;
  max-width: min(92vw, 520px); transition: opacity 0.5s; }
.hky-hint.is-off { opacity: 0; }
.hky-big { font-size: 60px; top: 33%; }
@media (max-width: 820px), (max-height: 480px) {
  .hky-board { padding: 4px 10px; column-gap: 8px; } .hky-score { font-size: 19px; } .hky-team { font-size: 12.5px; } .hky-time { font-size: 11px; margin-top: 1px; }
  .hky-flash { font-size: 14px; } .hky-big { font-size: 38px; }
}
@media (max-height: 480px) { .hky-board { top: calc(max(20px, env(safe-area-inset-top)) + 54px); } .hky-flash { top: calc(max(20px, env(safe-area-inset-top)) + 102px); } .hky-hint { bottom: max(10px, env(safe-area-inset-bottom)); font-size: 11.5px; line-height: 1.4; padding: 6px 12px; max-width: 420px; } }
@media (max-width: 820px) and (min-height: 481px) { .hky-board { top: calc(max(12px, env(safe-area-inset-top)) + 150px); } .hky-flash { top: calc(max(12px, env(safe-area-inset-top)) + 206px); } .hky-hint { bottom: calc(var(--touch-clear, 200px) + 20px); } }
`;
function ensureStyle() {
  if (document.getElementById('hky-style')) return;
  const s = document.createElement('style');
  s.id = 'hky-style';
  s.textContent = STYLE;
  document.head.append(s);
}
const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };

function buildHud(run) {
  ensureStyle();
  const { hud, big } = buildIceHud(run); // (the big word's style is the other ice missions')
  hud.remove();
  big.classList.add('hky-big');
  const arena = run.hky.site.arena, names = arena ? ['HCD', 'ZSC'] : [t('You'), t('Locals')], colours = arena ? ['#f4c300', '#c8202a'] : ['#2a6be0', '#e0702a'];
  const board = el('div', 'panel hky-board'), score = el('div', 'hky-score', '0 : 0'), time = el('div', 'hky-time');
  const team = (i) => { const n = el('div', 'hky-team'), chip = el('i'); chip.style.background = colours[i]; n.append(...(i ? [document.createTextNode(names[i]), chip] : [chip, document.createTextNode(names[i])])); return n; };
  board.append(team(0), score, team(1), time);
  const flash = el('div', 'hky-flash'), hint = el('ul', 'panel hky-hint is-off');
  for (const line of ['Tap to shoot, hold for a slapshot: the stick picks the corner', 'Hold it while a pass is on its way: a one-timer', 'Without the puck the same button pokes; the other takes the nearest man']) hint.append(el('li', null, line));
  document.body.append(board, flash, hint);
  run.cleanups.push(() => { board.remove(); flash.remove(); hint.remove(); });
  return { big, board, score, time, flash, hint, flashT: 0, bigT: 0, hintT: 0 };
}

// =====================================================================================================================
// The figures
/** A skater's pose: the ice skater's body and legs (js/missions-ice.js poseSkater), both hands on the stick */
function poseHockey(run, f, p, dt) {
  const H = run.hky, S = H.site, { rig } = f, yaw = H.yaw0 - p.h, v = Math.hypot(p.vx, p.vy);
  world(S, p.x, p.y, _w);
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx; // (ahead, to the right)
  const windup = p.i === H.g.me ? clamp((H.g.charge - 0.05) / CHARGE.full, 0, 1) * (H.g.puck.holder === p.i || H.g.puck.to === p.i ? 1 : 0.5) : p.wind >= 0 ? clamp(p.wind / 0.3, 0, 1) : 0;
  f.wind += (windup - f.wind) * Math.min(1, dt * 14);
  const fall = smooth(clamp(p.fall / 0.45, 0, 1)), party = H.party === p.team && H.g.phase === 'goal';
  // the hard stop: hips and skates across
  f.turn += ((p.stop > 0.25 ? p.stopSide * -1.15 * Math.min(1, p.stop) : 0) - f.turn) * Math.min(1, dt * 12);
  const crouch = party ? 0.2 : 0.5 + 0.14 * clamp(v / 7, 0, 1) + 0.18 * f.wind + 0.35 * fall;
  const r = poseSkater(rig, _w.x, S.y, _w.z, yaw + f.turn, {
    crouch, phase: p.gait * 1.55, push: party ? 0.1 : p.push * (1 - Math.abs(f.turn) * 0.8), lean: -p.lean * 0.9 + f.turn * -0.22 + fall * 0.5 * Math.sin(p.fall * 15), lunge: 0, arms: 'stick'
  });
  // the stick: its blade on the puck, back and up in the wind-up, through and up after the shot, out in the poke
  const has = H.g.puck.holder === p.i, y = S.y + 0.03, side = has ? p.side : 0.34, hand = side >= -0.12 ? 1 : -1;
  if (party) {
    // (up over the head with both arms)
    cheerArms(rig, (f.party += dt * 6), 1);
    _a.set(_w.x + rx * 0.35, S.y + 2.0, _w.z + rz * 0.35); _b.set(_w.x - rx * 0.75, S.y + 2.35 + 0.08 * Math.sin(f.party * 2), _w.z - rz * 0.75);
    stick(H, p.i, _a, _b, fx, fz, 1);
    return r;
  }
  let ahead = 1.08, lat = 0.34, up = 0;
  if (f.wind > 0.02) { const e = f.wind; ahead = 0.95 - 1.5 * e; lat = 0.34 + 0.5 * Math.sin(e * Math.PI) + 0.12; up = 1.0 * e * e; }
  if (p.swing > 0 && f.wind < 0.1) { const e = 1 - p.swing, k = p.swingK; ahead = 0.7 + 0.7 * Math.sin(Math.min(1, e * 1.6) * Math.PI * 0.5); lat = 0.4 - 0.85 * e * (0.4 + k); up = (0.2 + 0.9 * k) * Math.sin(Math.min(1, e * 1.2) * Math.PI); }
  if (p.poke >= 0) { const e = Math.sin(clamp(p.poke / (p.pokeWind + 0.16), 0, 1) * Math.PI); ahead = 0.85 + 1.0 * e; lat = 0.34 - 0.1 * e; }
  if (has && f.wind < 0.05) _b.set(H.vis.x, y, H.vis.z); else _b.set(_w.x + fx * ahead + rx * lat * hand, y + up, _w.z + fz * ahead + rz * lat * hand);
  f.blade.lerp(_b, f.blade.distanceToSquared(_b) > 9 ? 1 : Math.min(1, dt * 26));
  // the top hand before the far hip, the lower one a good way down the shaft
  const chest = rig.pelvisY + 0.07 * rig.s;
  _a.set(_w.x + fx * (0.34 - 0.2 * f.wind) - rx * 0.2 * hand, chest + 0.12 * f.wind + 0.1 * up, _w.z + fz * (0.34 - 0.2 * f.wind) - rz * 0.2 * hand);
  _c.subVectors(_a, f.blade);
  const L = Math.min(1.36, _c.length()); _c.normalize();
  _a.copy(f.blade).addScaledVector(_c, L);
  _d.copy(f.blade).addScaledVector(_c, L * 0.56);
  const top = hand > 0 ? 0 : 1; // (0: the left hand)
  _x.set(fx * -0.5 + rx * (top ? 0.8 : -0.8), -0.5, fz * -0.5 + rz * (top ? 0.8 : -0.8));
  _z.set(fx * -0.5 - rx * (top ? 0.8 : -0.8), -0.4, fz * -0.5 - rz * (top ? 0.8 : -0.8));
  f.reach(top, _a, _x, 1);
  f.reach(1 - top, _d, _z, p.poke >= 0 ? 0.25 : 1);
  stick(H, p.i, f.blade, _a, fx, fz, 1);
  return r;
}
/** Puts stick `i` with its blade at `at`, the shaft towards `to` (world), the blade's toe the way (fx, fz) */
function stick(H, i, at, to, fx, fz, thick, long = 1) {
  _z.subVectors(to, at).normalize();
  _x.crossVectors(UP, _z);
  if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0);
  _x.normalize();
  if (_x.x * fx + _x.z * fz < 0) _x.negate();
  _d.crossVectors(_z, _x);
  _m.makeBasis(_x, _d, _z);
  _m.scale(_s.set(thick, thick, long)); _m.setPosition(at);
  H.sticks.setMatrixAt(i, _m);
  H.sticks.instanceMatrix.needsUpdate = true;
}
const world = (S, x, y, out) => { out.x = S.ox + S.ux * x - S.uz * y; out.z = S.oz + S.uz * x + S.ux * y; return out; };

// The goalie's pose, its numbers moved between the stance and the butterfly (one object, written every frame)
const KEEP = { hip: [0, 0.74, -0.08], hipR: [0.42, 0, 0], spine: [0.3, 0, 0], head: [-0.42, 0, 0], hands: [[0.42, 0.72, 0.34], [-0.42, 0.66, 0.34]], elbows: [[0.7, -0.3, -0.7], [-0.7, -0.3, -0.7]], feet: [[0.27, 0.17, 0], [-0.27, 0.17, 0]], feetR: [[0, 0.3, 0], [0, -0.3, 0]], knees: [[0.1, 0, 1], [-0.1, 0, 1]] };
const mix = (a, b, f) => a + (b - a) * f;
function poseKeeper(run, f, k, dt) {
  const H = run.hky, S = H.site, s = k.team ? 1 : -1;
  world(S, k.x, k.y, _w);
  // (his left: the glove; the rink's y seen by him)
  const yaw = H.yaw0 + (s > 0 ? Math.PI : 0), rel = k.reachY * s;
  const D = f.down += (Math.max(k.down, k.caught ? 0.4 : 0) - f.down) * Math.min(1, dt * 16);
  const R = f.reachK += ((k.saveT < 0.5 ? 1 : k.reach / 0.55) - f.reachK) * Math.min(1, dt * 18);
  f.lat += (clamp(rel, -0.9, 0.9) - f.lat) * Math.min(1, dt * 20);
  const pk = k.poke >= 0 ? Math.sin(clamp(k.poke / 0.46, 0, 1) * Math.PI) : 0, sag = k.sag, lat = f.lat * R, P = KEEP, bob = Math.sin((f.clock += dt) * 2.2) * 0.012 * (1 - D);
  P.hip[0] = lat * 0.22; P.hip[1] = mix(0.74, 0.5, D) - 0.05 * sag + bob; P.hip[2] = mix(-0.1, -0.12, D);
  P.hipR[0] = mix(0.46, 0.2, D) + 0.25 * sag + 0.25 * pk; P.hipR[2] = -lat * 0.35;
  P.spine[0] = mix(0.3, 0.16, D) + 0.35 * sag; P.head[0] = mix(-0.5, -0.2, D) + 0.7 * sag;
  for (let i = 0; i < 2; i++) {
    const side = SIDES[i], mine = lat * side > 0 ? Math.min(1, Math.abs(lat) * 1.6) : 0;
    P.feet[i][0] = side * (mix(0.25, 0.66, D) + 0.2 * mine * D); P.feet[i][1] = mix(0.17, 0.14, D); P.feet[i][2] = mix(0.02, -0.14, D);
    P.feetR[i][0] = 0; P.feetR[i][1] = side * mix(0.3, 0.9, D); P.feetR[i][2] = -side * 0.9 * D;
    P.knees[i][0] = side * mix(0.12, -0.55, D); P.knees[i][1] = mix(0, -0.75, D); P.knees[i][2] = 1;
    P.hands[i][0] = side * mix(0.4, 0.5, D) + (mine ? (f.lat - side * 0.4) * mine * 0.9 : 0);
    P.hands[i][1] = mix(i ? 0.62 : 0.74, 0.5, D) + (mine ? (clamp(k.reachZ, 0.15, 1.2) - 0.55) * mine : 0) - 0.15 * sag;
    P.hands[i][2] = 0.4 - 0.12 * mine;
  }
  if (k.caught) { P.hands[0][0] = 0.3; P.hands[0][1] = k.reachZ > 0.4 ? 0.95 : 0.3; P.hands[0][2] = 0.45; }
  if (pk) { P.hands[1][0] = mix(P.hands[1][0], -0.12, pk); P.hands[1][1] = mix(P.hands[1][1], 0.45, pk); P.hands[1][2] = mix(P.hands[1][2], 0.8, pk); }
  _q.setFromAxisAngle(UP, yaw + clamp(Math.atan2(k.ty - k.y, Math.max(0.5, (k.x - k.tx) * s)), -0.6, 0.6) * (1 - 0.6 * D));
  f.strike(P, _w.x, S.y, _w.z, _q);
  // his stick: from the blocker down to the ice before his skates, out at the puck in the poke
  palmOf(f.rig, 1, _a);
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx, out = 0.62 + 1.35 * pk;
  const pa = pk ? k.pokeA : 0, py = pk ? Math.sin(wrapTo(pa - (s > 0 ? Math.PI : 0))) * out : 0.12;
  _b.set(_w.x + fx * out + rx * py, S.y + 0.03, _w.z + fz * out + rz * py);
  stick(H, 6 + k.team, _b, _a, -rx, -rz, 1.5, 0.82);
}
const wrapTo = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

/** A posed figure of the match (js/mission-people.js Poser) with what its poses remember */
class Body extends Poser {
  constructor(o) { super(o); Object.assign(this, { wind: 0, turn: 0, party: 0, down: 0, reachK: 0, lat: 0, clock: o.seed * 9, blade: new THREE.Vector3(1e6, 0, 0) }); }
}
const ARM_BIND = 0.14, _pv = new THREE.Vector3();
function palmOf(rig, i, out) {
  const a = rig.pose, o = FORE[i] * 8, j = rig.bind[FORE[i]], L = 0.325;
  return out.set(j.x + SIDES[i] * Math.sin(ARM_BIND) * L, j.y - Math.cos(ARM_BIND) * L, j.z).applyQuaternion(_q.set(a[o], a[o + 1], a[o + 2], a[o + 3])).multiplyScalar(rig.s).add(_pv.set(a[o + 4], a[o + 5], a[o + 6]));
}

function stickGeometry() {
  const list = [
    boxOf(0.026, 0.032, 1.42, 0, 0, 0.71), boxOf(0.03, 0.036, 0.2, 0, 0, 1.33), // the shaft, the taped grip
    boxOf(0.27, 0.012, 0.075, 0.115, 0.012, 0.02, 0, 0.12)
  ];
  const cols = [0xd9c08a, 0x17191d, 0x17191d], c = new THREE.Color();
  list.forEach((g, i) => { c.setHex(cols[i]); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let k = 0; k < n; k++) a.set([c.r, c.g, c.b], k * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); });
  const out = mergeGeometries(list);
  for (const g of list) g.dispose();
  return out;
}

// =====================================================================================================================
const ringMesh = (r0, r1, colour, opacity) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48, 1, Math.PI / 2, Math.PI * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 3; return m; };
/** Shows the share `f` of a ring (its triangles in order round it) */
const arc = (m, f) => { m.geometry.setDrawRange(0, Math.round(clamp(f, 0, 1) * 48) * 6); };

const hockeyMatch = {
  setup(run) {
    const cm = run.hooks.controllerManager;
    const H = run.hky = { g: null, btn: { shoot: false, pass: false, sprint: false }, mouse: { shoot: false, pass: false }, inp: { x: 0, y: 0, shoot: false, pass: false, sprint: false }, vis: { x: 0, z: 0, lx: 0, ly: 0 }, cam: null, camA: 0, party: -1, fanT: 0, role: '', nets: [], lamps: [], shake: 0, stepT: 0, spray: 0, bodies: [], crowds: null, cast: null };
    const S = H.site = HOCKEY_SITES[run.def.hockey.site](run);
    H.yaw0 = Math.atan2(S.ux, S.uz);
    H.ui = buildHud(run);
    // the people: a crowd a team in its kit, the player himself in his own figure
    const tall = [1, 1.02, 0.98, 1, 1.03, 0.99];
    H.bodies = tall.map((s, i) => new Body({ seed: (i * 0.37 + 0.2) % 1, scale: s }));
    H.keepers = S.arena ? [new Body({ seed: 0.4, scale: 1.02 }), new Body({ seed: 0.8, scale: 1.02 })] : [];
    H.cast = new Cast(run, 1);
    H.self = H.cast.add({ model: chosenFigure(), outfit: S.kits[0], seed: 0.3 });
    H.self.shown = false;
    H.self.mesh.material.userData.lit.value = S.lit;
    Object.assign(H.self, { wind: 0, turn: 0, party: 0, blade: new THREE.Vector3(1e6, 0, 0) });
    cm.setEntityHidden?.('person', true);
    const dress = (model) => {
      if (run.disposed) return;
      const crowd = (n, outfit) => { const c = new DressedCrowd(run.group, n, { model, outfit }); const o = OUTFITS[outfit]; c.mesh.material.userData.lit.value = S.lit; c.wears = { jacket: o.top, second: o.top2 ?? o.top, split: o.split || 0, pants: o.legs, accent: o.top, bare: true }; return c; };
      H.crowds = [crowd(3, S.kits[0]), crowd(3, S.kits[1]), ...(S.arena ? [crowd(1, 'goalieHome'), crowd(1, 'goalieAway')] : [])];
      if (model) for (const b of [...H.bodies, ...H.keepers]) b.rig.setBuild({ scale: model.scale * b.rig.s, female: model.female });
    };
    loadPersonModel('m02').then(dress, () => dress(null));
    // the sticks (one instanced draw), the puck with its halo and its streak, the rings under the player, the mark in the goal
    H.sticks = new THREE.InstancedMesh(stickGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x3a3226, emissiveIntensity: 0.5 }), S.arena ? 8 : 6);
    H.sticks.frustumCulled = false; H.sticks.castShadow = true;
    run.group.add(run.storage(H.sticks));
    H.puck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.034, 16), new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.5 }));
    H.puck.frustumCulled = false; H.puck.castShadow = true;
    H.halo = ringMesh(0.16, 0.22, 0xff8a1e, 0.75);
    H.trail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.012, 1).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: 0x23272e, transparent: true, opacity: 0.3, depthWrite: false }));
    H.trail.frustumCulled = false;
    H.ring = ringMesh(0.62, 0.7, 0xffffff, 0.75); H.charge = ringMesh(0.74, 0.86, 0xffc21e, 0.95); H.mate = ringMesh(0.5, 0.62, 0x3f8cff, 0.8);
    H.mark = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 6, 20).rotateY(H.yaw0), new THREE.MeshBasicMaterial({ color: 0xff2030, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false }));
    H.mark.renderOrder = 6; H.mark.frustumCulled = false;
    run.group.add(H.puck, H.halo, H.trail, H.ring, H.charge, H.mate, H.mark);
    hockeyMatch.controls(run);
    run.vehiclePanel({ label: 'Skates', topSpeedKmh: 36, speed: () => { const g = H.g, p = g?.players[g.me]; return p ? Math.hypot(p.vx, p.vy) : 0; }, camera: false });
    // the controllers' person stands where the player's skater is (the map, the sounds); nothing else moves him
    cm.personDriver = () => hockeyMatch.place(run);
    cm.personPoser = (_dt, p) => { p.rig.placed = true; p.rig.x = p.position.x; p.rig.z = p.position.z; p.rig.yaw = p.heading; };
    run.cleanups.push(() => {
      cm.personDriver = null; cm.personPoser = null;
      cm.setEntityHidden?.('person', cm.activeMode !== 'person');
      const p = cm.entities.person;
      p.rig.placed = false; p.speed = 0;
      p.position.y = cm.getGroundHeight(p.position.x, p.position.z, 'person');
    });
  },

  // --- The controls --------------------------------------------------------------------------------------------------------
  /** Three held buttons through the register (js/actions.js: the keys, the touch screen, the gamepad), their names by what
   *  they do right now; the mouse's two buttons beside them */
  controls(run) {
    const H = run.hky, hold = (k) => (on) => { H.btn[k] = on; };
    const shoot = { puck: 'Shoot', penalty: 'Shoot', mate: 'One-timer', faceoff: 'Draw', chase: 'Poke check' }, pass = { puck: 'Pass', mate: 'Call', faceoff: 'Draw', chase: 'Switch' };
    run.hints([[['W', 'A', 'S', 'D'], 'skate']]);
    run.actions([
      { id: 'hky-sprint', kind: 'hold', label: 'Sprint', icon: 'i-bolt', glyph: '»', keys: ['ShiftLeft', 'ShiftRight', 'KeyL'], kbd: ['Shift'], pad: 'x', run: hold('sprint') },
      // (the last primary button is the one on the left: the shot lies under the thumb)
      { id: 'hky-shoot', kind: 'hold', primary: true, label: () => shoot[H.role] || 'Shoot', touchLabel: () => (H.role === 'mate' ? 'First time' : H.role === 'chase' ? 'Poke' : shoot[H.role] || 'Shoot'), glyph: '●', keys: ['Space', 'KeyJ'], kbd: ['Space'], pad: 'a', run: hold('shoot') },
      { id: 'hky-pass', kind: 'hold', primary: true, label: () => pass[H.role] || 'Pass', glyph: '⇢', keys: ['KeyE', 'KeyK'], kbd: ['E'], pad: 'b', run: hold('pass') }
    ], { replace: false });
    const canvas = document.getElementById('canvas-container');
    run.listen(canvas, 'pointerdown', (e) => { if (e.pointerType !== 'mouse') return; if (e.button === 0) H.mouse.shoot = true; else if (e.button === 2) H.mouse.pass = true; });
    const up = (e) => { if (e.pointerType && e.pointerType !== 'mouse') return; if (e.button === 2) H.mouse.pass = false; else H.mouse.shoot = false; };
    run.listen(window, 'pointerup', up); run.listen(window, 'blur', () => { H.mouse.shoot = H.mouse.pass = false; });
    run.listen(canvas, 'contextmenu', (e) => e.preventDefault());
  },
  read(run, cm) {
    const H = run.hky, k = cm.keys, i = H.inp, f = num(k.forward) - num(k.backward), r = num(k.right) - num(k.left), L = Math.max(1, Math.hypot(f, r));
    const c = Math.cos(H.camA) / L, s = Math.sin(H.camA) / L;
    i.x = f * c - r * s; i.y = f * s + r * c;
    i.shoot = H.btn.shoot || H.mouse.shoot; i.pass = H.btn.pass || H.mouse.pass; i.sprint = H.btn.sprint;
    return i;
  },

  reset(run) {
    const H = run.hky;
    H.g = run.state.game;
    H.cam = null; H.party = -1; H.role = ''; H.fanT = 0; H.shake = 0; H.saidEnd = false;
    H.btn.shoot = H.btn.pass = H.btn.sprint = H.mouse.shoot = H.mouse.pass = false;
    run.hooks.cameraSystem.orbitYawOffset = 0;
    for (const l of H.lamps) l.on = 0;
    H.ui.big.classList.remove('is-on'); H.ui.flash.classList.remove('is-on');
    hockeyMatch.place(run);
    run.lastPos.copy(run.hooks.controllerManager.entities.person.position);
    run.hooks.cameraSystem.resetForTeleport?.();
    // the three hints, until the first match is played to its end
    H.ui.hintT = run.hooks.progress?.entry?.(run.def.id) ? 0 : 9;
    hockeyMatch.draw(run, 1 / 60);
  },
  teardown(run) { run.hooks.cameraSystem.orbitYawOffset = 0; },
  place(run) {
    const H = run.hky, g = H.g, p = run.hooks.controllerManager.entities.person;
    if (!g) return;
    const me = g.players[g.me];
    world(H.site, me.x, me.y, _w);
    p.position.set(_w.x, H.site.y, _w.z);
    p.heading = H.yaw0 - me.h;
    p.speed = run.phase === 'ready' && (H.btn.shoot || H.btn.pass || H.mouse.shoot) ? 1 : Math.hypot(me.vx, me.vy); // (a button alone starts the clock too)
    p.verticalVel = 0;
  },

  update(run, ctx, dt, cm) {
    const H = run.hky, g = H.g;
    if (run.phase === 'running') {
      startMatch(g);
      stepMatch(g, dt, hockeyMatch.read(run, cm));
      for (const e of g.events) hockeyMatch.event(run, e);
      g.events.length = 0;
      hockeyMatch.place(run);
      run.lastPos.copy(cm.entities.person.position); // (the other man after a switch is no teleport)
    }
    const role = situation(g);
    if (role !== H.role) { H.role = role; run.hooks.actions?.notify(); }
    hockeyMatch.hud(run, dt);
  },

  // --- What happened ----------------------------------------------------------------------------------------------------------
  flash(run, text, kind = '') { const u = run.hky.ui; u.flash.textContent = t(text); u.flash.className = `hky-flash is-on ${kind}`; u.flashT = 1.6; },
  shout(run, text, colour = '#ffffff', s = 1.7) { const u = run.hky.ui; u.big.textContent = t(text); u.big.style.color = colour; u.big.classList.add('is-on'); u.bigT = s; },
  event(run, e) {
    const H = run.hky, g = H.g, me = g.me, arena = H.site.arena, us = (i) => i >= 0 && i < 3, near = arena ? 1 : 0.8;
    switch (e.kind) {
      case 'faceoff': H.party = -1; for (const l of H.lamps) l.on = 0; if (g.phase === 'faceoff') hockeyMatch.shout(run, 'FACE-OFF', '#ffffff', 1.2); break;
      case 'drop': rinkSound(run, 'pass', 1); H.ui.big.classList.remove('is-on'); break;
      case 'draw': hockeyMatch.flash(run, e.team ? (e.early ? 'Too early' : 'Face-off lost') : 'Face-off won', e.team ? 'is-bad' : 'is-good'); rinkSound(run, 'pass', 0.8); break;
      case 'shot': rinkSound(run, 'shot', e.power * near); if (e.by === me && e.power > 0.7) H.shake = 0.12; if (e.one && us(e.by)) hockeyMatch.flash(run, 'One-timer!', 'is-good'); break;
      case 'pass': rinkSound(run, 'pass', 0.7); break;
      case 'received': rinkSound(run, 'pass', 0.4); break;
      case 'call': rinkSound(run, 'pass', 0.25); break;
      case 'boards': rinkSound(run, 'boards', (e.body ? 0.7 : 0.6) * e.k * (arena ? 1 : 0.3)); break;
      case 'post': rinkSound(run, arena ? 'post' : 'save'); hockeyMatch.flash(run, arena ? 'Off the post!' : 'Off the boots!', ''); if (arena) rinkSound(run, 'ooh'); H.fanT = Math.max(H.fanT, 0.8); break;
      case 'net': rinkSound(run, 'net'); break;
      case 'bulge': { rinkSound(run, 'net'); const n = H.nets[e.s > 0 ? 0 : 1]; if (n && (n.t < 0 || n.t > 0.3)) { n.t = 0; n.y = e.y; n.z = Math.max(0.12, e.z); n.amp = e.k; } break; }
      case 'save':
        rinkSound(run, e.glove ? 'glove' : 'save');
        if (e.k > 0.55) { rinkSound(run, 'ooh'); H.fanT = Math.max(H.fanT, 0.8); }
        hockeyMatch.flash(run, e.team ? (e.glove ? 'Glove save' : 'Saved! The rebound …') : 'Saved by your goalie', e.team ? '' : 'is-good');
        break;
      case 'goaliePoke': rinkSound(run, 'pass', 1); if (us(e.on)) hockeyMatch.flash(run, 'The goalie pokes it away', 'is-bad'); break;
      case 'block': rinkSound(run, 'save'); if (us(e.by)) hockeyMatch.flash(run, 'Blocked by your team', 'is-good'); break;
      case 'poke': rinkSound(run, 'pass', 0.9); if (e.on === me) hockeyMatch.flash(run, 'Poked off your stick', 'is-bad'); else if (e.by === me && e.hit) hockeyMatch.flash(run, 'Puck stolen!', 'is-good'); break;
      case 'turnover': if (e.by === me && e.pass) hockeyMatch.flash(run, 'Intercepted!', 'is-good'); else if (e.from === me && e.pass) hockeyMatch.flash(run, 'Intercepted', 'is-bad'); break;
      case 'check': rinkSound(run, 'boards', 0.9); if (e.by === me || e.on === me) H.shake = 0.3; hockeyMatch.flash(run, e.on === me ? 'Checked!' : us(e.by) ? 'Body check!' : 'Your mate goes down', us(e.by) ? 'is-good' : 'is-bad'); if (arena && us(e.by)) rinkSound(run, 'ooh'); break;
      case 'whistle': rinkSound(run, 'whistle'); hockeyMatch.flash(run, e.why === 'stuck' ? 'Whistle: the puck is stuck' : 'Whistle: the goalie has it', ''); break;
      case 'periodEnd': rinkSound(run, 'buzzer'); if (arena) hockeyMatch.shout(run, e.period < 3 ? ['End of the 1st period', 'End of the 2nd period'][e.period - 1] : 'Final horn', '#ffffff', 2.2); break;
      case 'sudden': hockeyMatch.shout(run, 'Next goal wins', '#ffc83d', 2); break;
      case 'shootout': hockeyMatch.shout(run, 'PENALTIES', '#ffc83d', 2); break;
      case 'next': H.party = -1; for (const l of H.lamps) l.on = 0; hockeyMatch.flash(run, e.side ? 'Their penalty' : 'Your penalty', ''); break;
      case 'penalty': if (!e.side) hockeyMatch.flash(run, { save: 'Saved!', poke: 'The goalie pokes it away', post: 'Off the post!', wide: 'Wide of the goal', back: 'The puck went backwards: no goal', time: 'Too slow: time is up' }[e.result] || 'Saved!', 'is-bad'); else hockeyMatch.flash(run, 'Your goalie holds!', 'is-good'); break;
      case 'goal': {
        const ours = !e.team;
        H.party = e.team; H.goalT = 0;
        if (arena) { const l = H.lamps[ours ? 0 : 1]; if (l) l.on = 2.6; if (ours) { rinkSound(run, 'horn'); rinkSound(run, 'cheer'); H.fanT = 3.2; } else rinkSound(run, 'ooh'); } else { rinkSound(run, 'cheer', 0.4); }
        H.shake = ours ? 0.2 : 0;
        hockeyMatch.shout(run, ours ? 'GOAL!' : arena ? 'Goal for the ZSC' : 'Locals score', ours ? '#ffc83d' : '#ff9484', 2.1);
        if (ours) hockeyMatch.flash(run, e.scorer === me ? (e.assist >= 0 ? 'Your goal, off the pass!' : 'Your goal!') : e.assist === me ? 'Your assist!' : 'Your mate scores', 'is-gold');
        break;
      }
      default:
    }
  },

  hud(run, dt) {
    const H = run.hky, g = H.g, u = H.ui;
    if (H.shown !== g.us * 100 + g.them) { H.shown = g.us * 100 + g.them; u.score.textContent = `${g.us} : ${g.them}`; }
    // (the clock's text only when its second changes: no string a frame)
    const sec = Math.ceil(Math.max(0, g.rules.periodS - g.clock)), key = `${g.phase === 'so' ? `s${g.so.us.length}-${g.so.them.length}` : g.sudden ? 'x' : sec}`;
    if (H.clockKey !== g.period * 1000 + sec || H.soKey !== key || H.langKey !== document.documentElement.lang) {
      H.clockKey = g.period * 1000 + sec; H.soKey = key; H.langKey = document.documentElement.lang;
      const clock = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, marks = (l) => l.map((r) => (r === 'goal' ? '●' : '○')).join('') || '–';
      setText(u.time, g.so ? `${t('Penalties')}  ${marks(g.so.us)} : ${marks(g.so.them)}` : g.sudden ? t('next goal wins') : g.rules.periods > 1 ? `${t(['1st period', '2nd period', '3rd period'][g.period - 1])} · ${clock}` : clock);
      if (H.cube) paintBoard(H.cube, g, clock);
    }
    if (u.flashT > 0 && (u.flashT -= dt) <= 0) u.flash.classList.remove('is-on');
    if (u.bigT > 0 && (u.bigT -= dt) <= 0) u.big.classList.remove('is-on');
    const hint = live(run) && u.hintT > 0;
    if (hint && run.phase === 'running') u.hintT -= dt;
    if (hint !== u.hintOn) { u.hintOn = hint; u.hint.classList.toggle('is-off', !hint); }
  },

  // --- The picture --------------------------------------------------------------------------------------------------------------
  draw(run, dt) {
    const H = run.hky, g = H.g, S = H.site, pk = g.puck, v = H.vis;
    dt = Math.min(dt, 0.05);
    // the puck: on a blade it follows the hands (a caught pass slides on to the stick), else where it is
    world(S, pk.x, pk.y, _w);
    const held = pk.holder >= 0, k = held ? Math.min(1, dt * 26) : 1;
    v.x += (_w.x - v.x) * k; v.z += (_w.z - v.z) * k;
    H.puck.position.set(v.x, S.y + 0.02 + pk.z, v.z);
    H.puck.rotation.y += Math.hypot(pk.vx, pk.vy) * dt;
    const loose = !held && g.phase === 'play', sp = Math.hypot(pk.vx, pk.vy);
    H.halo.visible = loose;
    if (loose) { H.halo.position.set(v.x, S.y + 0.012, v.z); H.halo.scale.setScalar(1 + 0.16 * Math.sin(performance.now() * 0.01)); }
    H.trail.visible = !held && sp > 9;
    if (H.trail.visible) {
      H.trail.position.copy(H.puck.position);
      H.trail.rotation.y = H.yaw0 - Math.atan2(-pk.vy, -pk.vx);
      H.trail.scale.set(1, 1, Math.min(2.4, sp * 0.075));
    }
    // the players
    const C = H.crowds;
    if (C) for (const c of C) c.begin();
    for (const p of g.players) {
      const f = p.i === 0 ? H.self : H.bodies[p.i];
      const shown = !p.off && !!C;
      if (p.i === 0) f.shown = shown;
      if (!shown) { hideStick(H, p.i); continue; }
      poseHockey(run, f, p, dt);
      if (p.i) C[p.team].add(f.rig, C[p.team].wears);
    }
    H.keepers.forEach((f, i) => { const gk = g.goalies[i]; if (!C) return; poseKeeper(run, f, gk, dt); C[2 + i].add(f.rig, C[2 + i].wears); });
    if (C) for (const c of C) c.end();
    H.self.mesh.material.userData.lit.value = S.lit;
    H.cast.flush();
    hockeyMatch.marks(run);
    hockeyMatch.extras(run, dt);
  },
  /** On the ice: the player's ring (what is left of it: his breath), the wind-up round it, the mate a pass would find; the
   *  corner a shot would go for */
  marks(run) {
    const H = run.hky, g = H.g, S = H.site, me = g.players[g.me], y = S.y + 0.014, on = live(run) && (g.phase === 'play' || g.phase === 'faceoff' || g.phase === 'ready' || (g.phase === 'so' && !g.so.side)) && !me.off;
    H.ring.visible = on;
    H.charge.visible = on && g.charge > CHARGE.tap * 0.6;
    world(S, me.x, me.y, _w);
    if (on) {
      H.ring.position.set(_w.x, y, _w.z); H.ring.rotation.y = H.yaw0 - H.camA + Math.PI;
      arc(H.ring, Math.max(0.04, me.stamina));
      H.ring.material.color.setHex(me.puffed ? 0xff6a4a : 0xffffff);
    }
    if (H.charge.visible) {
      const f = clamp(g.charge / CHARGE.full, 0, 1);
      H.charge.position.set(_w.x, y, _w.z); H.charge.rotation.y = H.ring.rotation.y;
      arc(H.charge, f);
      H.charge.material.color.setHex(f >= 1 ? 0xff4a1e : 0xffc21e);
    }
    const has = on && g.puck.holder === g.me;
    const m = has && g.phase === 'play' ? passTo(g, me, H.inp.x, H.inp.y) : null;
    H.mate.visible = !!m;
    if (m) { world(S, m.x, m.y, _w); H.mate.position.set(_w.x, y, _w.z); }
    const ready = has || (on && g.charge >= 0 && H.role === 'mate'), aim = ready ? aimOf(g, me, H.inp.x, H.inp.y) : null;
    H.mark.visible = !!aim && aim.goal && Math.hypot(g.rink.goalX - me.x, me.y) < 19;
    if (H.mark.visible) { world(S, g.rink.goalX, aim.y, _w); H.mark.position.set(_w.x, S.y + 0.22 + (S.arena ? 0.75 : 0.2) * clamp((g.charge - CHARGE.tap) / (CHARGE.full - CHARGE.tap), 0, 1), _w.z); }
  },
  /** The nets, the lamps, the fans on their feet, the snow off the skates */
  extras(run, dt) {
    const H = run.hky, g = H.g, S = H.site;
    for (const n of H.nets) {
      if (n.t < 0) continue;
      n.t += dt;
      const pos = n.mesh.geometry.attributes.position, done = n.t > 1.4, wave = done ? 0 : n.s * n.amp * 0.24 * Math.exp(-n.t * 3.2) * Math.cos(n.t * 13) * Math.min(1, n.t * 30);
      for (let i = 0; i < pos.count; i++) { const z = n.rest[i * 3 + 2], yy = n.rest[i * 3 + 1] + BACK_H / 2; pos.setX(i, n.rest[i * 3] + wave * Math.exp(-((z - n.y) ** 2 + (yy - n.z) ** 2) / 0.12)); }
      pos.needsUpdate = true;
      if (done) n.t = -1;
    }
    for (const l of H.lamps) {
      const on = l.on > 0;
      if (on) l.on -= dt;
      if (on === l.lit && !on) continue;
      l.lit = on;
      const pulse = on ? 0.55 + 0.45 * Math.abs(Math.sin(l.on * 7)) : 0;
      if (on) l.mat.color.setRGB(1, 0.12 * pulse, 0.08 * pulse); else l.mat.color.setHex(0x5a1010);
      l.glow.visible = on; l.glow.material.opacity = 0.45 * pulse; l.glow.scale.setScalar(0.8 + 0.5 * pulse);
    }
    S.tick?.(dt, H.party >= 0 && g.phase === 'goal');
    if (H.fans) {
      // (bodies and heads of the two kinds of fans: up out of their seats, out of step)
      H.fanT = Math.max(0, H.fanT - dt);
      const up = clamp(H.fanT, 0, 1), now = performance.now() / 1000;
      H.fans.children.forEach((c, i) => { c.position.y = up * (0.2 + 0.16 * Math.abs(Math.sin(now * 6.4 + (i >> 1) * 1.3))); });
    }
    // the snow: a hard stop throws it, a hard carve a little
    const me = g.players[g.me];
    for (const p of g.players) {
      if (p.off || (p.stop < 0.3 && !(Math.abs(p.lean) > 0.42 && p.i === g.me))) continue;
      const sp = Math.hypot(p.vx, p.vy);
      if (sp < 1.2) continue;
      if (p.i === g.me && p.stop > 0.3 && !H.stopping) { H.stopping = true; rinkSound(run, 'stop', clamp(sp / 8, 0.3, 1)); }
      const pb = particles(run), n = QUALITY.mobile ? 1 : p.stop > 0.3 ? 3 : 1;
      world(S, p.x, p.y, _w);
      const a = H.yaw0 - Math.atan2(p.vy, p.vx), ax = Math.sin(a), az = Math.cos(a);
      for (let i = 0; i < n; i++) pb.spawn({ x: _w.x + ax * 0.25, y: S.y + 0.05, z: _w.z + az * 0.25, vx: ax * sp * (0.5 + 0.4 * Math.random()) + (Math.random() - 0.5) * 1.6, vy: 0.8 + Math.random() * 1.5 * p.stop, vz: az * sp * (0.5 + 0.4 * Math.random()) + (Math.random() - 0.5) * 1.6, gravity: 7, drag: 1.4, life: 0.4 + 0.25 * Math.random(), size0: 0.1, size1: 0.42, alpha: 0.5, r: 0.95, g: 0.97, b: 1, kind: 'lump' });
    }
    if (me.stop < 0.1) H.stopping = false;
    // his strokes on the ice
    const beat = Math.floor((me.gait * 1.55) / Math.PI);
    if (beat !== H.beat) { H.beat = beat; if (me.push > 0.45 && run.phase === 'running') rinkSound(run, 'skate', clamp(Math.hypot(me.vx, me.vy) / 9, 0.2, 1)); }
    run.workParticles?.update(dt, run.hooks.cameraSystem.camera);
  },

  /**
   * Behind the player, looking the way his team attacks and turned a little towards the goal; it backs off and up when the
   * puck is behind or beside him, so that both are in the picture. In the others' penalty: from the player at the centre
   * spot, towards his own goal. Every part moves by easing: a switch or a face-off glides
   */
  camera(run, ctx, dt) {
    if (run.phase === 'intro') return;
    const H = run.hky, g = H.g, S = H.site, me = g.players[g.me], cam = ctx.camera, R = g.rink, watch = g.phase === 'so' && !!g.so.side, sgn = watch ? -1 : 1;
    const tx = watch ? me.x + 1.5 : me.x, ty = me.y, first = !H.cam;
    const C = H.cam || (H.cam = { x: tx, y: ty, px: g.puck.x, py: g.puck.y, a: watch ? Math.PI : 0, d: 7.2, l: 0, up: 3.7 });
    const e = (r) => (first ? 1 : 1 - Math.exp(-r * dt));
    const far = Math.hypot(tx - C.x, ty - C.y), kp = e(far > 5 ? 4.5 : 9);
    C.x += (tx - C.x) * kp; C.y += (ty - C.y) * kp;
    C.px += (g.puck.x - C.px) * e(4); C.py += (g.puck.y - C.py) * e(4);
    const toGoal = Math.atan2(-C.y * 0.6, Math.max(9, R.goalX + 3 - C.x * sgn)) * sgn, want = watch ? Math.PI : clamp(toGoal, -0.42, 0.42);
    let da = want - C.a; da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
    C.a += da * e(g.phase === 'so' ? 3 : 1.6);
    const c = Math.cos(C.a), s = Math.sin(C.a), dx = C.px - C.x, dy = C.py - C.y, ahead = dx * c + dy * s, right = -dx * s + dy * c;
    // how far back: the puck behind him comes into the picture, the puck beside him inside its edges
    const half = Math.tan((cam.fov * Math.PI) / 360) * cam.aspect * 0.8, base = g.phase === 'goal' && !g.scoredBy ? 5.4 : 7.2;
    const back = clamp(Math.max(base, 3.4 - ahead, Math.abs(right) / half - ahead), base, 24);
    C.d += (back - C.d) * e(back > C.d ? 3 : 1.5);
    C.l += (clamp(right, -9, 9) * 0.3 - C.l) * e(2.5);
    let x = C.x - c * C.d + -s * (C.l * 0.4), y = C.y - s * C.d + c * (C.l * 0.4);
    // (over the boards it goes up instead of into the stands)
    const X = clamp(x, -S.reach.x, S.reach.x), Y = clamp(y, -S.reach.y, S.reach.y), cut = Math.hypot(x - X, y - Y);
    x = X; y = Y;
    C.up += (3.7 + (C.d - 7.2) * 0.3 + Math.min(4, cut * 0.42) - C.up) * e(3);
    H.camA = C.a;
    world(S, x, y, _w);
    H.shake = Math.max(0, H.shake - dt);
    const j = H.shake * 0.3;
    cam.position.set(_w.x + (Math.random() - 0.5) * j, S.y + C.up + (Math.random() - 0.5) * j, _w.z + (Math.random() - 0.5) * j);
    const la = 5.8 - Math.min(5, (C.d - 7.2) * 0.45);
    world(S, C.x + c * la - s * C.l, C.y + s * la + c * C.l, _w);
    cam.lookAt(_w.x, S.y + 0.7, _w.z);
    cam.updateMatrixWorld();
  },
  after(run, ctx, dt) {
    if (run.disposed || !run.hky.g) return;
    hockeyMatch.camera(run, ctx, dt);
    hockeyMatch.draw(run, dt);
  }
};
function hideStick(H, i) { _m.makeScale(0, 0, 0); H.sticks.setMatrixAt(i, _m); H.sticks.instanceMatrix.needsUpdate = true; }

/** The cube over centre ice: the match's score, period and clock */
function paintBoard(cube, g, clock) {
  const x = cube.canvas.getContext('2d'), W = cube.canvas.width, H = cube.canvas.height;
  x.fillStyle = '#05070a'; x.fillRect(0, 0, W, H);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '800 60px system-ui, sans-serif';
  x.fillStyle = '#ffd200'; x.fillText('HCD', W * 0.2, 58);
  x.fillStyle = '#ffffff'; x.fillText('ZSC', W * 0.8, 58);
  x.font = '800 92px system-ui, sans-serif';
  x.fillStyle = '#ff5a2a'; x.fillText(`${g.us} : ${g.them}`, W / 2, 140);
  x.font = '800 84px ui-monospace, Menlo, monospace';
  x.fillStyle = '#ffd200'; x.fillText(g.so ? 'PENALTY' : clock, W / 2, 238);
  x.font = '700 30px system-ui, sans-serif';
  x.fillStyle = '#9fb4d8'; if (!g.so) x.fillText(`${g.period}`, W * 0.92, 238);
  x.strokeStyle = '#1d3f8f'; x.lineWidth = 8; x.strokeRect(4, 4, W - 8, H - 8);
  cube.tex.needsUpdate = true;
}

export const HOCKEY_FEATURES = { hockeyMatch };
