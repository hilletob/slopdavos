import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { smoothstep, texture, uniform, uv, vec4 } from 'three/tsl';
import { addLevelArea, groundHeight } from './terrain.js';
import { FULL, inLake, lakeLevel } from './davos-lake.js';
import { isWinter } from './season.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';
import { t as tr } from './i18n.js';
import { el } from './dom.js';
import { KEYS, readJson, writeJson } from './storage-keys.js';
import { painted } from './missions-props.js';
import { canvasTexture } from './building-kit.js';
import { Poser } from './mission-people.js';
import { EffectLoop } from './audio-effects.js';
import { FISTS, onBar, onPoles } from './character/hands.js';
import { PlayerCrowd } from './character/in-game.js';
import { FX_SHARE, MissionAudio, SlideSound } from './missions-fx.js';
import { particles } from './missions-kit.js';
import { styleOnce } from './missions-blaulicht.js';
import { hudSay, missionPanel } from './hud-kit.js';
import { BUOYS, DECK_Y, DINGHY_RACK, JETTIES, LAUNCH, MOORED, RACK, RAFT, WATER_Y, WIND, beaufort, gustPatch, keepAfloat, lakeWind, nearestShore, rounding, stormWarning, windHere } from './lake-sport-data.js';
import { bumpSailor, createSailor, helmTo, pointOfSail, stepSailor, trueAngle } from './sail-physics.js';
import { BLOCK, FoamTrail, TILLER, buildCraft, craftMaterials, crewBodies, foamLight, lyingHull, sailorPose, standingSail, surferPose, swimmerPose } from './sail-craft.js';

// js/lake-sport.js
// Windsurfing and sailing on the Davosersee, in the open world and in summer only: the Strandbad's jetties, the boats at the wall, the
// raft, the surf centre's rack on the concrete and the sailing school's dinghies beside it (js/lake-sport-data.js: where they are and
// how the wind blows). At either, F takes one out (js/gta.js offers); by a jetty or the shore, slow enough, F gets off again and the
// board or boat waits there. js/sail-physics.js sails her, js/sail-craft.js draws her; in the panel a dial shows the wind as it is felt.
// A few others are out as well while there is wind; nobody is in winter, at night or while a thunderstorm warns.
// (hud-kit)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), num = (v) => (v === true ? 1 : Number(v) || 0), wrapPi = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const SHOW = QUALITY.mobile ? 900 : 1800, OPEN = [8 * 60, 20 * 60], REACH = 4.5, OFF_REACH = 6.5, OFF_SPEED = 1.8, JUMP = 30, SUBSTEP = 1 / 90;
const DARK_STRAP = 0x23272c, PLANK = [0x9b9184, 0x8f867a, 0xa59b8c], POST = 0x6d5c49, ALU = 0xb9bec2;
const NAMES = { windsurf: () => msg('Windsurf board', 'Windsurfbrett'), dinghy: () => msg('Dinghy', 'Jolle') };
const COURSES = {
  nogo: () => msg('Into the wind: no drive', 'Im Wind: kein Vortrieb'), close: () => msg('Close-hauled', 'Hart am Wind'), fetch: () => msg('Close reach', 'Am Wind'),
  beam: () => msg('Beam reach', 'Halbwind'), broad: () => msg('Broad reach', 'Raumwind'), run: () => msg('Running before the wind', 'Vor dem Wind')
};
// (the dial: the boat points up, the red sector is where no sail draws, the arrow comes from where the wind is felt)
const CSS = `
.lake-panel { position: relative; padding-right: 98px; min-height: 66px; } .is-compact .lake-panel { padding-right: 80px; } .lake-panel .hud-stat > strong { font-size: var(--t-3); }
.lake-wind { position: absolute; box-sizing: border-box; right: 8px; top: 50%; width: 82px; height: 82px; margin-top: -41px; border-radius: 50%; background: var(--well); } .is-compact .lake-wind { width: 66px; height: 66px; margin-top: -33px; }
.lake-wind i, .lake-wind b, .lake-wind u { position: absolute; inset: 5px; border-radius: 50%; display: block; }
.lake-wind i { background: conic-gradient(from -40deg, var(--bad) 80deg, transparent 0); opacity: 0.42; -webkit-mask: radial-gradient(circle, transparent 52%, #000 54%); mask: radial-gradient(circle, transparent 52%, #000 54%); }
.lake-wind b::before { content: ''; position: absolute; left: 50%; top: -1px; margin-left: -7px; border: 7px solid transparent; border-top: 15px solid var(--info); border-bottom: 0; }
.lake-wind u::before { content: ''; position: absolute; left: 50%; top: 50%; width: 3px; height: 36%; margin-left: -1.5px; border-radius: 2px; background: currentColor; transform-origin: 50% 0; }
.lake-wind em { position: absolute; left: 50%; top: 50%; width: 12px; height: 30px; margin: -17px -6px; border-radius: 50% 50% 30% 30% / 70% 70% 20% 20%; background: currentColor; opacity: 0.35; }`;

const flatStrip = (a, b, half) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L * half, nz = (b[0] - a[0]) / L * half; return [a[0] + nx, a[1] + nz, b[0] + nx, b[1] + nz, b[0] - nx, b[1] - nz, a[0] - nx, a[1] - nz]; };

// (in the lee of the long jetty, where one steps off onto it)
const OFF_AT = { x: 1656.1, z: -2282.5 };

/** The jetties' planks and posts and the raft: { year: stands all the year, summer: taken in for the winter } */
function shoreGeometry() {
  const year = [], summer = [], put = (list, g, hex) => { const q = painted(g, hex); q.deleteAttribute('uv'); list.push(q); };
  JETTIES.forEach((j, n) => {
    const dx = j.b[0] - j.a[0], dz = j.b[1] - j.a[1], L = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), at = (s, u, y) => [j.a[0] + dx / L * s + dz / L * u, y, j.a[1] + dz / L * s - dx / L * u];
    const step = QUALITY.mobile ? 0.9 : 0.3;
    for (let s = step / 2, i = 0; s < L; s += step, i++) put(year, new THREE.BoxGeometry(j.half * 2, 0.05, step - 0.025).rotateY(yaw).translate(...at(s, 0, DECK_Y - 0.025 + n * 0.002)), PLANK[(i * 7 + n) % 3]);
    for (const u of [-1, 1]) put(year, new THREE.BoxGeometry(0.1, 0.18, L).rotateY(yaw).translate(...at(L / 2, u * (j.half - 0.15), DECK_Y - 0.14)), POST);
    for (let s = 1; s < L + 1; s += 4.4) for (const u of [-1, 1]) {
      const p = at(Math.min(s, L - 0.2), u * (j.half - 0.08), 0), y0 = Math.min(groundHeight(p[0], p[2]) - 0.5, -0.6), y1 = DECK_Y + (j.half > 1 ? 0.35 : 0);
      put(year, new THREE.CylinderGeometry(0.09, 0.1, y1 - y0, 7).translate(p[0], (y0 + y1) / 2, p[2]), POST);
    }
  });
  // the ladder into the water at the long jetty's end
  { const j = JETTIES[0], yaw = Math.atan2(j.b[0] - j.a[0], j.b[1] - j.a[1]), f = new THREE.Matrix4().makeRotationY(yaw).setPosition(j.b[0], 0, j.b[1]);
    for (const x of [-0.25, 0.25]) put(summer, new THREE.CylinderGeometry(0.022, 0.022, 2.4, 6).translate(x, DECK_Y - 0.4, 0.08).applyMatrix4(f), ALU);
    for (let y = -0.4; y < DECK_Y; y += 0.28) put(summer, new THREE.CylinderGeometry(0.018, 0.018, 0.5, 6).rotateZ(Math.PI / 2).translate(0, y, 0.08).applyMatrix4(f), ALU); }
  // the raft on its floats
  for (let i = -3; i <= 3; i++) put(summer, new THREE.BoxGeometry(0.66, 0.06, RAFT.half * 2).translate(i * 0.69, WATER_Y + 0.42, 0).rotateY(RAFT.yaw).translate(RAFT.x, 0, RAFT.z), PLANK[(i + 6) % 3]);
  for (const x of [-1.6, 1.6]) put(summer, new THREE.CylinderGeometry(0.3, 0.3, RAFT.half * 1.9, 10).rotateX(Math.PI / 2).translate(x, WATER_Y + 0.1, 0).rotateY(RAFT.yaw).translate(RAFT.x, 0, RAFT.z), 0x2f6fb0);
  // the line that keeps the boats off the bathers
  for (let i = 0; i <= 12; i++) put(summer, new THREE.SphereGeometry(0.16, 8, 6).translate(1626 + (1656 - 1626) * i / 12, WATER_Y + 0.03, -2274 + 20 * i / 12), i % 2 ? 0xf2f2ee : 0xe8641e);
  // the boats at the wall
  const place = (g, x, y, z, yaw, roll = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, yaw, roll, 'YXZ')).setPosition(x, y, z));
  const colours = [0x2f77b8, 0xc8432f, 0x3f7f6a, 0xe0b23a, 0x5a6470, 0x2b4f86];
  MOORED.forEach((b, i) => summer.push(place(lyingHull(b.kind, colours[i % 6], true), b.x, WATER_Y, b.z, b.yaw, 0.03 * (i % 3 - 1))));
  // the surf centre's rack: boards on their edge, the sails leaning beside them; two more boards lie on the concrete, ready
  const R = new THREE.Matrix4().makeRotationY(RACK.yaw).setPosition(RACK.x, 0, RACK.z), gy = groundHeight(RACK.x, RACK.z);
  const rack = (g) => g.applyMatrix4(R);
  for (const z of [-0.8, 0.8]) for (const [w, h, x, y] of [[3.4, 0.07, 0, 0.12], [3.4, 0.07, 0, 0.95], [0.07, 1.1, -1.65, 0.55], [0.07, 1.1, 1.65, 0.55]]) put(summer, new THREE.BoxGeometry(w, h, 0.07).translate(x, gy + y, z).applyMatrix4(R), 0xb5894f);
  [0x2f77b8, 0xe0672a, 0x46a08c, 0xd9b52c, 0x7a5fa6, 0x2f77b8].forEach((c, i) => summer.push(rack(lyingHull('windsurf', c).rotateZ(Math.PI / 2 - 0.12).translate(-1.35 + i * 0.52, gy + 0.55, 0))));
  ['yellow', 'blue', 'orange'].forEach((look, i) => summer.push(rack(standingSail(look).rotateX(-1.36).translate(2.7 + i * 0.9, gy + 0.12, -1.9))));
  summer.push(place(lyingHull('windsurf', 0x2f77b8), 1669, groundHeight(1669, -2256) + 0.06, -2256, 0.7));
  // the boards' posts, the windsock's pole, the life vests on their rail, the buoys one races round
  for (const b of BOARDS) { const y = groundHeight(b.x, b.z), c = Math.cos(b.yaw), s = Math.sin(b.yaw); put(summer, new THREE.BoxGeometry(2.2, 1.675, 0.05).rotateY(b.yaw).translate(b.x, y + 1.75, b.z), 0x39424a); for (const e of [-0.95, 0.95]) put(summer, new THREE.CylinderGeometry(0.045, 0.045, 2.9, 8).translate(b.x + e * c, y + 1.1, b.z - e * s), ALU); }
  { const y = groundHeight(SOCK.x, SOCK.z); put(summer, new THREE.CylinderGeometry(0.04, 0.06, SOCK.h + 0.3, 8).translate(SOCK.x, y + SOCK.h / 2, SOCK.z), 0xe8eaea); }
  { const x0 = 1680.4, z0 = -2255.4, yaw = 0.66, f = new THREE.Matrix4().makeRotationY(yaw).setPosition(x0, groundHeight(x0, z0), z0), add = (g, hex) => put(summer, g.applyMatrix4(f), hex);
    for (const e of [-1.3, 1.3]) add(new THREE.CylinderGeometry(0.035, 0.035, 1.6, 6).translate(e, 0.8, 0), 0xb5894f);
    add(new THREE.CylinderGeometry(0.03, 0.03, 2.7, 6).rotateZ(Math.PI / 2).translate(0, 1.55, 0), 0xb5894f);
    [0xd8342c, 0xe2c02c, 0x1f5f9a, 0xd8342c, 0xe2c02c, 0x1f5f9a].forEach((hex, i) => { const x = -1.05 + i * 0.42; add(new THREE.BoxGeometry(0.34, 0.5, 0.13).translate(x, 1.17, 0), hex); add(new THREE.BoxGeometry(0.35, 0.035, 0.14).translate(x, 1.08, 0), DARK_STRAP); for (const e of [-0.1, 0.1]) add(new THREE.BoxGeometry(0.07, 0.14, 0.12).translate(x + e, 1.48, 0), hex); }); }
  BUOYS.at.forEach(([x, z], i) => {
    put(summer, new THREE.CylinderGeometry(0.34, 0.62, 1.5, 12).translate(x, WATER_Y + 0.62, z), i ? 0xf0c419 : 0xe8641e); put(summer, new THREE.CylinderGeometry(0.47, 0.51, 0.24, 12).translate(x, WATER_Y + 0.68, z), 0xf4f4ef);
    put(summer, new THREE.CylinderGeometry(0.02, 0.02, 1.1, 5).translate(x, WATER_Y + 1.85, z), ALU); put(summer, new THREE.BoxGeometry(0.5, 0.32, 0.015).translate(x + 0.26, WATER_Y + 2.2, z), i ? 0xf0c419 : 0xe8641e);
  });
  // the sailing school's dinghies on their trolleys
  for (const [i, c] of [[0, 0xc8432f], [1, 0x2f77b8]]) {
    const x = DINGHY_RACK.x + i * 2.1, z = DINGHY_RACK.z - i * 0.6, y = groundHeight(x, z);
    summer.push(place(lyingHull('dinghy', c, true), x, y + 0.5, z, DINGHY_RACK.yaw));
    for (const e of [-0.5, 0.5]) put(summer, new THREE.CylinderGeometry(0.2, 0.2, 0.09, 12).rotateZ(Math.PI / 2).rotateY(DINGHY_RACK.yaw).translate(x + e * Math.cos(DINGHY_RACK.yaw), y + 0.2, z - e * Math.sin(DINGHY_RACK.yaw)), 0x202226);
  }
  const join = (list) => { const g = mergeGeometries(list.map((q) => (q.index ? q.toNonIndexed() : q))); list.forEach((q) => q.dispose()); return g; };
  return { year: join(year), summer: join(summer) };
}

// --- What shows from afar where one goes: the two boards, the windsock ---------------------------------------------------------------
const BOARDS = [{ x: 1680.6, z: -2249.6, yaw: 0.6 }, { x: 1688.6, z: -2257.6, yaw: 0.35 }], SOCK = { x: 1671.4, z: -2249, h: 6.2 };
function boards() {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 384;
  const g = canvas.getContext('2d'), F = 'Helvetica, Arial, sans-serif';
  [['Surfcenter', 'Windsurfen', 'Brett und Segel bereit', '#0f6fa8'], ['Segelschule', 'Jollen segeln', 'Boote auf den Wagen', '#b8322a']].forEach(([title, what, line, hue], i) => {
    const x = i * 512;
    g.fillStyle = '#f4f5f1'; g.fillRect(x, 0, 512, 384); g.fillStyle = hue; g.fillRect(x, 0, 512, 128); g.fillRect(x, 366, 512, 18);
    g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.font = `bold 70px ${F}`; g.fillText(title, x + 30, 68, 452);
    g.fillStyle = '#1b2228'; g.font = `bold 48px ${F}`; g.fillText(what, x + 30, 186, 452); g.font = `34px ${F}`; g.fillText(line, x + 30, 250, 452); g.fillText('Täglich 8 bis 20 Uhr', x + 30, 304, 452);
  });
  const map = canvasTexture(canvas), m = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, metalness: 0 }); m.colorNode = texture(map, uv());
  const faces = BOARDS.flatMap((b, i) => [1, -1].map((side) => {
    const q = new THREE.PlaneGeometry(2.1, 1.575), a = q.attributes.uv; for (let v = 0; v < a.count; v++) a.setX(v, (a.getX(v) + i) / 2);
    return q.rotateY(side > 0 ? 0 : Math.PI).translate(0, 1.75, side * 0.035).rotateY(b.yaw).translate(b.x, groundHeight(b.x, b.z), b.z);
  }));
  const mesh = new THREE.Mesh(mergeGeometries(faces), m); mesh.name = 'Strandbad boards'; mesh.receiveShadow = true;
  return mesh;
}
/** The sock: its mouth at the pole, five bands, red and white; turned and filled by the wind (set) */
function windsock(paint) {
  const group = new THREE.Group(), y = groundHeight(SOCK.x, SOCK.z), parts = [], N = 5, joints = [];
  group.name = 'Windsock'; group.position.set(SOCK.x, y + SOCK.h, SOCK.z); group.rotation.order = 'YXZ';
  let at = group;
  for (let i = 0; i < N; i++) {
    const g = new THREE.CylinderGeometry(0.26 - i * 0.03, 0.26 - (i + 1) * 0.03, 0.44, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 0.22), m = new THREE.Mesh(painted(g, i % 2 ? 0xf2f2ee : 0xe0392b), paint);
    const j = new THREE.Group(); j.position.z = i ? 0.44 : 0.08; j.add(m); at.add(j); at = j; joints.push(j); parts.push(m); m.castShadow = true;
  }
  return { group, set(wind, t) { const k = clamp(wind.speed / 7, 0, 1), hang = (1.35 * (1 - k)) / N; group.rotation.y = Math.atan2(wind.x, wind.z) + 0.12 * Math.sin(t * 1.1); joints.forEach((j, i) => { j.rotation.x = (i ? hang : hang * 1.6) + 0.05 * k * Math.sin(t * 7 - i * 1.3); }); } };
}

/** Where the others sail to: out on the lake, clear of the shore and the cable */
const MARKS = [[1640, -2420], [1760, -2560], [1900, -2760], [1980, -2960], [1820, -2900], [1640, -2700], [1520, -2540], [1440, -2400], [1560, -2380], [1720, -2700], [1880, -3000], [1500, -2300]].filter(([x, z]) => inLake(x, z) && nearestShore(x, z, {}).d > 45);
const OTHERS = [
  ['windsurf', 0xe0672a, 'yellow', { suit: 0x16181c, vest: 0x1f5f9a }], ['dinghy', 0xd8dadb, 'white', { suit: 0x25303c, vest: 0xd8342c }], ['windsurf', 0x2f77b8, 'blue', { suit: 0x16181c, vest: 0xe2c02c, skin: 0xc68b66 }],
  ['dinghy', 0x2f77b8, 'white', { suit: 0x30343a, vest: 0xe2b02c }], ['dinghy', 0xc8432f, 'white', { suit: 0x1b2836, vest: 0xd8342c, skin: 0xe5bd9f }], ['windsurf', 0x46a08c, 'orange', { suit: 0x1b1d21, vest: 0x8c2f2a }]
];

export function buildLakeSport({ scene, controllerManager: cm, actions = null, missions = null, gta = null, audio = null, setVehiclePanel = null, weather = () => null, clock }) {
  const group = new THREE.Group(); group.name = 'Lake sport'; scene.add(group);
  const M = craftMaterials(), sound = new MissionAudio(audio), wind = {}, here = {}, G = {}, wx = () => weather() || {};
  for (const j of JETTIES) addLevelArea(flatStrip(j.a, j.b, j.half), DECK_Y);
  let sock = null, shore = null, others = null, ride = null, left = null, t = 0, near = false;
  const minute = () => clock.minute, summer = () => !isWinter() && lakeLevel() > FULL - 0.15;
  const open = () => summer() && minute() > OPEN[0] && minute() < OPEN[1];
  const person = () => cm.entities.person, onFoot = () => cm.activeMode === 'person' && !cm.rhbPassenger && !cm.paragliding && !cm.snowGear && !cm.personDriver;
  const hulls = [];
  // The race round the buoys, whenever one likes: the first one starts the clock
  const course = { next: 0, from: null, last: null, best: null };
  const records = readJson(KEYS.lakeRound, {}); // (the best time by craft)

  // --- The dark patches where a gust runs over the water ---------------------------------------------------------------------------
  const gustK = uniform(0), gm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  gm.colorNode = vec4(0.02, 0.06, 0.09, smoothstep(0.5, 0.12, uv().sub(0.5).length()).mul(gustK)); gm.polygonOffset = true; gm.polygonOffsetFactor = -1; gm.polygonOffsetUnits = -1;
  const gusts = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), gm, WIND.gusts); gusts.frustumCulled = false; gusts.renderOrder = 2; gusts.name = 'Gusts'; group.add(gusts);
  const _m = new THREE.Matrix4();
  function placeGusts() {
    gustK.value = 0.3 * clamp((wind.speed - 1.5) / 4, 0, 1) * foamLight.value;
    for (let i = 0; i < WIND.gusts; i++) { const p = gustPatch(i, t, wind, G), dry = nearestShore(p.x, p.z), r = inLake(p.x, p.z) ? Math.min(p.r, dry.d) : 0.01; gusts.setMatrixAt(i, _m.makeScale(r * p.k, 1, r * p.k).setPosition(p.x, WATER_Y + 0.02, p.z)); }
    gusts.instanceMatrix.needsUpdate = true;
  }

  // --- The others -------------------------------------------------------------------------------------------------------------------------
  function launchOthers() {
    others = OTHERS.slice(0, QUALITY.mobile ? 3 : 6).map(([kind, colour, sail, body], i) => {
      const craft = buildCraft(kind, { colour, look: sail, bodies: crewBodies(kind, body) }), at = MARKS[(i * 5 + 1) % MARKS.length];
      group.add(craft.root);
      return { kind, craft, s: createSailor(kind, at[0], at[1], i), m: { tack: 0 }, mark: (i * 5 + 2) % MARKS.length, foam: new FoamTrail(group, { points: 30, step: 1.4 }), r: kind === 'windsurf' ? 1.2 : 1.9 };
    });
  }
  const aim = { steer: 0, trim: 0, act: false };
  function sailOthers(dt) {
    const calm = wind.speed < 1.6;
    for (const o of others) {
      const { s } = o, [mx, mz] = MARKS[o.mark];
      if (Math.hypot(mx - s.x, mz - s.z) < 28) { o.mark = (o.mark + 3 + (Math.floor(s.t) % 5)) % MARKS.length; o.m.tack = 0; }
      windHere(s.x, s.z, t, wind, here);
      helmTo(s, mx, mz, here, o.m, aim);
      // (by the shore: over onto the other tack; before somebody else: bear away)
      const edge = nearestShore(s.x, s.z);
      if (edge.d < 22) { o.m.tack = 0; aim.steer = clamp(wrapPi(Math.atan2(1690 - s.x, -2640 - s.z) - s.heading) * 2, -1, 1); }
      for (const q of hulls) { if (q.s === s) continue; const dx = q.x - s.x, dz = q.z - s.z, d = Math.hypot(dx, dz); if (d < 16 && (dx * Math.sin(s.heading) + dz * Math.cos(s.heading)) / d > 0.4) aim.steer = dx * Math.cos(s.heading) - dz * Math.sin(s.heading) > 0 ? -1 : 1; }
      stepSailor(s, aim, dt, here); s.events.length = 0;
      const k = keepAfloat(s.x, s.z, o.r); if (k.hit) { bumpSailor(s, k.x - s.x, k.z - s.z); s.x = k.x; s.z = k.z; }
      o.craft.root.visible = !calm || !!(o.craft.root.visible);
      o.craft.place(s, WATER_Y, t + o.r);
      if (s.v > 1) o.foam.add(s.x - Math.sin(s.heading), s.z - Math.cos(s.heading), o.kind === 'dinghy' ? 0.4 : 0.22, clamp(s.v / 7, 0.12, 0.8));
      o.foam.update(dt);
    }
  }

  // --- Taking one out ---------------------------------------------------------------------------------------------------------------------
  gta?.offers?.push((p) => {
    if (ride || !near || !summer() || !onFoot() || missions?.active) return null;
    if (left) { const distance = Math.hypot(left.s.x - p.x, left.s.z - p.z); if (distance < OFF_REACH) return { distance, label: tr(msg('Back on: {n}', 'Wieder aufs Wasser: {n}', { n: tr(NAMES[left.s.kind]()) })), tap: msg('Set off', 'Ablegen'), run: () => { const l = left; left = null; start(l.s.kind, l); } }; }
    for (const [kind, at] of [['windsurf', RACK], ['dinghy', DINGHY_RACK]]) {
      const distance = Math.hypot(at.x - p.x, at.z - p.z);
      if (distance > REACH) continue;
      const label = kind === 'windsurf' ? msg('Take out a windsurf board', 'Windsurfbrett nehmen') : msg('Take out a dinghy', 'Jolle nehmen');
      if (!open()) return { distance, label, sub: msg('Closed: open from 8 to 20', 'Geschlossen: offen von 8 bis 20 Uhr'), run() { hudSay(msg('Closed: open from 8 to 20', 'Geschlossen: offen von 8 bis 20 Uhr'), 'bad', 2); } };
      if (stormWarning(wx())) return { distance, label, sub: msg('Storm warning: nobody goes out', 'Sturmwarnung: Niemand geht raus'), run() { hudSay(msg('Storm warning: nobody goes out', 'Sturmwarnung: Niemand geht raus'), 'bad', 2.4); } };
      return { distance, label, sub: msg('Wind {b} Bft, {v} km/h', 'Wind {b} Bft, {v} km/h', { b: beaufort(wind.speed), v: Math.round(wind.speed * 3.6) }), tap: msg('Go sailing', 'Lossegeln'), run: () => start(kind) };
    }
    return null;
  });

  function start(kind, from = null) {
    const e = person(), p = e.position, cleanups = [];
    drop();
    const s = from?.s || createSailor(kind, kind === 'windsurf' ? LAUNCH.x : LAUNCH.x + 3, kind === 'windsurf' ? LAUNCH.z : LAUNCH.z - 7, LAUNCH.heading), craft = from?.craft || buildCraft(kind, { colour: kind === 'windsurf' ? 0x2f77b8 : 0xc8432f, look: kind === 'windsurf' ? 'yellow' : 'white' });
    group.add(craft.root);
    Object.assign(course, { next: 0, from: null, last: null, best: records[kind] ?? null });
    // (the bow where the sail draws at once: across the wind, away from the shore)
    if (from) { const n = nearestShore(s.x, s.z), out = Math.atan2(s.x - n.x, s.z - n.z); s.heading = out; }
    { const a = trueAngle(s, wind); if (Math.abs(a) < 1) s.heading = wrapPi(s.heading - (Math.sign(a) || 1) * (1.1 - Math.abs(a))); }
    Object.assign(s, { v: 0.6, side: 0, omega: 0, heel: 0, heelV: 0, over: false, right: 0, trim: 0.4, best: 0, dist: 0, crew: 0 }); s.events.length = 0;
    const r = ride = {
      kind, s, craft, cleanups, scene, group: scene, storage: (m) => m, audio: sound, foam: new FoamTrail(group, { points: QUALITY.mobile ? 50 : 90, step: 0.6, life: 6 }),
      saved: { chaseDistance: e.chaseDistance, chaseHeight: e.chaseHeight }, poser: { rig: null }, x: s.x, z: s.z, tapT: 9, held: false, course: '', out: 0, spray: 0, water: new SlideSound(audio, 'edge', { name: 'wake-water', level: 0.32 }), flap: new EffectLoop(audio, 'sail-flap'), told: {}, shoreD: 0
    };
    cleanups.push(() => r.foam.dispose(), () => { r.water.set(0); r.flap.stop(); });
    p.set(s.x, WATER_Y, s.z); e.heading = s.heading; e.speed = 0; e.verticalVel = 0;
    e.chaseDistance = kind === 'windsurf' ? 8.6 : 11; e.chaseHeight = kind === 'windsurf' ? 3 : 3.8;
    r.driver = (dt) => drive(r, dt); r.pose = (dt, who) => pose(r, dt, who);
    PlayerCrowd.dress(r, e, null, 'wetsuit');
    cm.personDriver = r.driver; cm.personPoser = r.pose;
    const ok = () => s.v < OFF_SPEED && !s.over && r.shoreD < OFF_REACH;
    cm.snowGear = { kind, calm: false, get ashore() { const q = landing(s.x, s.z); return { x: q.x, y: DECK_Y, z: q.z }; }, action: () => ({ kind: 'exit', ok: ok(), reason: s.v >= OFF_SPEED ? msg('Let the sail fly to slow down first (S)', 'Zuerst das Segel fieren und langsamer werden (S)') : msg('Sail to the shore or a jetty first', 'Zuerst ans Ufer oder an einen Steg segeln'), label: msg('Get off', 'Absteigen'), tap: msg('Get off', 'Absteigen'), run: () => stop() }) };
    setVehiclePanel?.({ mode: 'person', label: NAMES[kind](), topSpeedKmh: kind === 'windsurf' ? 50 : 30 });
    const riding = () => ride === r, hint = (kbd, label) => ({ kind: 'hint', kbd, label, when: riding });
    const act = () => (s.over ? msg('hold: right her', 'halten: aufrichten') : kind === 'windsurf' ? msg('tap: pump · hold: hang in the harness', 'tippen: pumpen · halten: ins Trapez hängen') : msg('hold: hang right out', 'halten: weit ausreiten'));
    const layer = actions?.layer('lake sport', [
      hint(['A', 'D'], msg('steer', 'steuern')), hint(['W'], msg('haul in', 'dichtholen')), hint(['S'], msg('let the sail fly', 'Segel fieren')), { kind: 'hint', kbd: ['Space'], label: act, when: riding },
      { id: 'up', kind: 'hold', input: 'up', label: () => (s.over ? msg('Right her', 'Aufrichten') : kind === 'windsurf' ? msg('Pump', 'Pumpen') : msg('Hang out', 'Ausreiten')), keys: ['Space'], keyboard: false, hint: false, when: riding },
      { id: 'lake-off', keys: ['KeyF', 'KeyG'], kbd: ['F'], pad: 'x', primary: true, leave: true, glyph: '↙', touchLabel: msg('Get off', 'Absteigen'), label: msg('Get off', 'Absteigen'), when: riding, run: () => gta?.use() }
    ], { replace: riding, rank: 5 });
    if (typeof layer === 'function') cleanups.push(layer);
    styleOnce('lake-css', CSS);
    // (top left, off the picture's middle; how fast one is stands in the vehicle's panel)
    r.hud = missionPanel(r, { points: false, stats: [{ id: 'course', label: msg('Course', 'Kurs') }, { id: 'wind', label: 'Wind', unit: 'Bft' }], rows: [{ id: 'trim', label: msg('Sail', 'Segel'), tone: 'info' }, { id: 'heel', label: msg('Heel', 'Krängung'), over: 0.72 }] });
    r.hud.root.classList.add('lake-panel');
    r.dial = el('div', 'lake-wind'); r.hud.root.append(r.dial); r.dialParts = ['i', 'em', 'b', 'u'].map((k) => { const n = el(k); r.dial.append(n); return n; });
    hudSay(wind.speed < 2 ? msg('Hardly any wind. The thermal wind gets up towards noon', 'Kaum Wind. Der thermische Wind kommt gegen Mittag auf') : msg('Keep the bow out of the red sector', 'Bug aus dem roten Sektor halten'), 'ok', 3.4);
    actions?.notify();
  }
  /** The zones and signs of the lake (js/spot-markers.js): the two racks, what was left at the shore; afloat, the next buoy and the jetty */
  const ashore = (kind, at, name) => ({ id: `lake-${kind}`, icon: kind === 'windsurf' ? 'surf' : 'sail', x: at.x, z: at.z, r: REACH, name, state: () => (ride || !summer() ? null : open() && !stormWarning(wx()) ? 'open' : 'closed'), active: (d) => d < REACH && onFoot() });
  const spots = [
    ashore('windsurf', RACK, () => msg('Surf centre: windsurf boards', 'Surfcenter: Windsurfbretter')), ashore('dinghy', DINGHY_RACK, () => msg('Sailing school: dinghies', 'Segelschule: Jollen')),
    { id: 'lake-left', get icon() { return left?.s.kind === 'dinghy' ? 'sail' : 'surf'; }, get x() { return left?.s.x ?? 0; }, get z() { return left?.s.z ?? 0; }, r: 3, y: WATER_Y + 0.06, name: () => NAMES[left.s.kind](), state: () => (left && !ride && summer() ? 'open' : null), active: (d) => d < OFF_REACH && onFoot() },
    { id: 'lake-buoy', icon: 'buoy', get x() { return BUOYS.at[course.next][0]; }, get z() { return BUOYS.at[course.next][1]; }, r: BUOYS.r, y: WATER_Y + 0.06, far: 420, name: () => msg('Next buoy', 'Nächste Boje'), state: () => (ride ? 'open' : null) },
    { id: 'lake-off', icon: 'off', ...OFF_AT, r: 3.2, y: WATER_Y + 0.06, name: () => msg('Get off here', 'Hier absteigen'), state: () => (ride ? 'open' : null), active: () => !!ride && ride.shoreD < OFF_REACH && ride.s.v < OFF_SPEED && !ride.s.over }
  ];
  const clockText = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s * 10) % 10)}`;
  function race(r) {
    const what = rounding(course, r.s.x, r.s.z, t);
    if (!what) return;
    if (what === 'start') hudSay(msg('Round the buoys: the clock runs', 'Bojenrunde: Die Zeit läuft'), 'ok', 2.4);
    else if (what === 'mark') { if (course.from !== null) hudSay(msg('Buoy {n} of {m}', 'Boje {n} von {m}', { n: course.next || BUOYS.at.length, m: BUOYS.at.length }), 'ok', 1.4); }
    else {
      hudSay(course.record ? msg('Lap {t}: your best', 'Runde {t}: deine Bestzeit', { t: clockText(course.last) }) : msg('Lap {t}, best {b}', 'Runde {t}, Bestzeit {b}', { t: clockText(course.last), b: clockText(course.best) }), course.record ? 'gold' : 'ok', 3.4);
      if (course.record) { records[r.kind] = +course.best.toFixed(2); writeJson(KEYS.lakeRound, records); }
    }
  }

  function drop() { if (left) { left.craft.dispose(); left = null; } }
  /** A dry place beside (x, z): on a jetty or the shore: { x, z, d } */
  function landing(x, z) {
    let best = null;
    for (const j of JETTIES) {
      const dx = j.b[0] - j.a[0], dz = j.b[1] - j.a[1], k = clamp(((x - j.a[0]) * dx + (z - j.a[1]) * dz) / (dx * dx + dz * dz), 0.02, 0.98), px = j.a[0] + dx * k, pz = j.a[1] + dz * k, d = Math.hypot(px - x, pz - z);
      if (!best || d < best.d) best = { x: px, z: pz, d, deck: true };
    }
    const n = nearestShore(x, z);
    if (n.d < best.d) { const d = n.d || 1; best = { x: n.x + (n.x - x) / d * 1.4, z: n.z + (n.z - z) / d * 1.4, d: n.d }; }
    return best;
  }
  function stop(keep = true) {
    const r = ride;
    if (!r) return;
    ride = null;
    const e = person(), p = e.position, mine = cm.personDriver === r.driver, moved = Math.hypot(p.x - r.x, p.z - r.z) > JUMP;
    for (const fn of r.cleanups.splice(0).reverse()) fn();
    if (mine) cm.personDriver = null;
    if (cm.personPoser === r.pose) cm.personPoser = null;
    cm.snowGear = null;
    Object.assign(e, r.saved, { slopePitch: 0, speed: 0, verticalVel: 0 }); e.rig.placed = false;
    setVehiclePanel?.(null);
    if (!moved) {
      const at = keep ? landing(r.s.x, r.s.z) : { x: 1668, z: -2250 };
      let { x, z } = at;
      // (never into a bush or a wall: along the shore until there is room)
      if (!at.deck) for (let i = 0; i < 12 && (inLake(x, z) || cm.isSpotClear?.('person', x, z, e.heading) === false); i++) { const n = landing(r.s.x + Math.cos(i * 2.4) * i * 0.8, r.s.z + Math.sin(i * 2.4) * i * 0.8); x = n.x; z = n.z; if (n.deck) break; }
      p.set(x, 0, z); p.y = cm.getGroundHeight(x, z, 'person', DECK_Y + 0.4);
    }
    if (keep && !moved) {
      Object.assign(r.s, { v: 0, side: 0, omega: 0, trim: 0, heel: 0, crew: 0 });
      left = { s: r.s, craft: r.craft };
      hudSay(msg('Top speed {v} km/h, {d} m sailed', 'Höchstgeschwindigkeit {v} km/h, {d} m gesegelt', { v: Math.round(r.s.best * 3.6), d: Math.round(r.s.dist) }), 'gold', 3.2);
    } else r.craft.dispose();
    actions?.notify();
  }
  missions?.beforeStart?.add(() => { stop(false); drop(); });

  // --- Sailing her --------------------------------------------------------------------------------------------------------------------------
  const input = { steer: 0, trim: 0, act: false, pump: false };
  function drive(r, dt) {
    const e = person(), p = e.position, { s } = r, k = cm.keys;
    if (Math.hypot(p.x - r.x, p.z - r.z) > JUMP) { r.jumped = true; return; }
    const up = num(k.up) > 0.5;
    r.tapT += dt; input.pump = up && !r.held; r.held = up; if (up) r.holdT = (r.holdT || 0) + dt; else r.holdT = 0;
    input.steer = clamp(cm.turnInput ? cm.turnInput(dt) : num(k.left) - num(k.right), -1, 1); input.trim = num(k.forward) - num(k.backward); input.act = up && (s.over || r.kind === 'dinghy' || r.holdT > 0.2);
    let left_ = Math.min(dt, 0.1);
    while (left_ > 1e-6) {
      const h = Math.min(SUBSTEP, left_); left_ -= h;
      stepSailor(s, input, h, windHere(s.x, s.z, t, wind, here)); input.pump = false;
      const a = keepAfloat(s.x, s.z, s.P.radius, hulls);
      if (a.hit > 1e-4) { const what = a.what, v = bumpSailor(s, a.x - s.x, a.z - s.z); s.x = a.x; s.z = a.z; if (v > 1.2) { sound.thump?.(clamp(v / 9, 0.15, 0.9)); if (v > 5.5 && r.kind === 'windsurf' && !s.over) { s.over = true; s.capsizes++; s.heel = s.beta > 0 ? -1 : 1; } } if (what === 'floats') say(r, 'floats', msg('Keep out: the wakeboard cable runs there', 'Abstand halten: Dort läuft das Wakeboard-Seil'), 'bad', 2.4); }
    }
    for (const ev of s.events.splice(0)) happened(r, ev);
    if (s.irons > 1.6) say(r, 'irons', msg('Stuck in the wind: steer to one side and let her fall off', 'Steckst im Wind: nach einer Seite steuern und abfallen'), 'bad', 3);
    const on = s.plane > 0.7; if (on && !r.planing) say(r, 'plane', msg('Planing!', 'Im Gleiten!'), 'gold', 1.4, 12); if (on || s.plane < 0.3) r.planing = on;
    p.set(s.x, WATER_Y, s.z); r.x = s.x; r.z = s.z;
    e.heading += wrapPi(s.heading - e.heading) * Math.min(1, dt * 3.2); e.speed = Math.max(0, s.v); e.verticalVel = 0; e.slopePitch = 0;
    r.shoreD = landing(s.x, s.z).d;
    race(r);
    sound.prepare?.('water-splash');
    r.flap.set(s.over ? 0 : 0.45 * clamp((s.luff - 0.45) / 0.5, 0, 1) * clamp(s.aw / 7, 0.15, 1), 0.85 + 0.03 * Math.min(10, s.aw));
    r.water.set(clamp((s.v - 0.8) / 10, 0, 0.8) + (s.over ? 0.15 : 0), 0.42 + s.v * 0.03);
  }
  function say(r, id, text, tone, seconds, rest = 6) { if (t - (r.told[id] ?? -99) < rest) return; r.told[id] = t; hudSay(text, tone, seconds); }
  function happened(r, ev) {
    if (ev.kind === 'capsize') { splash(r, 34, 1); if (!sound.take?.('water-splash', 0.5, { among: [2] })) sound.thump?.(0.4); hudSay(r.kind === 'windsurf' ? msg('In the water! Hold Space and pull the sail up', 'Im Wasser! Leertaste halten und das Segel aufholen') : msg('Capsized! Hold Space to right her', 'Gekentert! Leertaste halten zum Aufrichten'), 'bad', 3); actions?.notify(); }
    else if (ev.kind === 'righted') { splash(r, 10, 0.5); hudSay(msg('Up again', 'Wieder oben'), 'ok', 1.2); actions?.notify(); }
    else if (ev.kind === 'tack') say(r, 'tack', msg('Tacked', 'Gewendet'), 'ok', 1, 2);
    else if (ev.kind === 'gybe') { sound.thump?.(clamp(ev.slam * 0.4, 0.08, 0.6)); say(r, 'gybe', ev.slam > 0.8 ? msg('Gybed, and hard: haul in first next time', 'Gehalst, und wie: nächstes Mal zuerst dichtholen') : msg('Gybed', 'Gehalst'), ev.slam > 0.8 ? 'bad' : 'ok', 1.6, 2); }
    else if (ev.kind === 'pump') splash(r, 3, 0.3);
  }
  function splash(r, n, big) { const { s } = r; for (let i = 0; i < n * FX_SHARE; i++) { const a = Math.random() * 6.283, v = (0.6 + Math.random() * 2.6) * big; particles(r).spawn({ x: s.x + Math.cos(a) * 0.6, y: WATER_Y + 0.05, z: s.z + Math.sin(a) * 0.6, vx: Math.cos(a) * v, vy: (1.4 + Math.random() * 3) * big, vz: Math.sin(a) * v, gravity: 9, life: 0.5 + Math.random() * 0.5, size0: 0.1, size1: 0.34, r: 0.85 * foamLight.value, g: 0.93 * foamLight.value, b: foamLight.value, alpha: 0.75 }); } }

  // --- The player's figure on her --------------------------------------------------------------------------------------------------------------
  const _d1 = new THREE.Vector3(), _d2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _y = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _p = new THREE.Vector3(), _f = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), hold = [_a, _b];
  function pose(r, dt, who) {
    const { s, craft } = r, rig = who.rig, lee = s.beta > 0 ? -1 : 1, board = r.kind === 'windsurf';
    craft.place(s, WATER_Y, t);
    if (r.poser.rig !== rig) r.poser = Object.assign(Object.create(Poser.prototype), { rig, saved: new Float32Array(rig.pose.length) });
    r.lee = r.lee === undefined ? lee : r.lee + (lee - r.lee) * Math.min(1, dt * 5); // (across under the sail, not at once)
    r.out += (clamp(s.crew * 0.75 + s.hike * 0.35, 0, 1) - r.out) * Math.min(1, dt * 5);
    Object.assign(rig, { x: s.x, z: s.z, speed: 0, gait: 0, run: 0, placed: true });
    rig.extra = s.over ? null : FISTS;
    if (s.over) {
      // in the water beside the hull, hands on it; pulling, she comes up and so does the sailor
      const side = -Math.sign(s.heel || 1), up = clamp((s.right - 0.55) / 0.45, 0, 1), yaw = s.heading - side * Math.PI / 2;
      craft.local(side * (board ? 0.75 : 1.1) * (1 - up * 0.5), 0, -0.3, _p); _q.setFromAxisAngle(UP, yaw);
      craft.local(side * (board ? 0.3 : 0.5), board ? 0.12 : 0.3, 0.05, _a); craft.local(side * (board ? 0.3 : 0.5), board ? 0.12 : 0.3, -0.6, _b);
      if (side > 0) hold.reverse();
      r.poser.strike(swimmerPose(), _p.x, WATER_Y - 1.22 + up * 0.7 + Math.sin(t * 2.2) * 0.04, _p.z, _q, { hold });
      if (side > 0) hold.reverse();
      rig.yaw = yaw; return;
    }
    if (board) {
      // facing the boom, the arms' length behind it, both feet on the deck
      const turn = r.lee * (Math.PI / 2 - Math.min(1.1, Math.abs(s.boom)) * 0.85), yaw = s.heading + turn, w = -lee;
      craft.boomAt(0.55, w, _a); craft.boomAt(1.1, w, _b); // (the fore hand, the after hand)
      _p.copy(_a).add(_b).multiplyScalar(0.5); craft.hull.worldToLocal(_p); _f.set(Math.sin(turn), 0, Math.cos(turn));
      const x = clamp(_p.x - _f.x * 0.42, -0.16, 0.16), z = clamp(_p.z - _f.z * 0.42, -0.95, -0.12);
      craft.local(x, 0.03, z, _p); _q.copy(craft.hull.quaternion).multiply(_y.setFromAxisAngle(UP, turn));
      if (lee > 0) { hold[0] = _b; hold[1] = _a; } else { hold[0] = _a; hold[1] = _b; }
      rig.extra = onBar(r.fists ??= {}, hold[0], hold[1]);
      r.poser.strike(surferPose(r.out, clamp(0.4 - s.v * 0.05, 0, 0.35)), _p.x, _p.y, _p.z, _q, { hold }); rig.yaw = yaw; return;
    }
    const turn = r.lee * Math.PI / 2;
    craft.local(-r.lee * 0.12, 0.02, -0.75, _p); _q.copy(craft.hull.quaternion).multiply(_y.setFromAxisAngle(UP, turn));
    // (the tiller's extension in the after hand, the sheet in the other, before the chest however far they hang out)
    const x = -lee * (0.3 + 0.3 * r.out), y = 0.72 - 0.04 * r.out;
    craft.grip(x, y, -1.0, 0); craft.grip(x, y + 0.04, -0.52, 1); craft.root.updateMatrixWorld(true);
    craft.local(x, y, -1.0, _a); craft.local(x, y + 0.04, -0.52, _b); craft.local(TILLER.x, TILLER.y, TILLER.z, _d1).sub(_a).normalize(); craft.local(BLOCK.x, BLOCK.y, BLOCK.z, _d2).sub(_b).normalize();
    rig.extra = onPoles(r.fists ??= {}, lee > 0 ? [_d1, _d2] : [_d2, _d1]);
    if (lee > 0) { hold[0] = _a; hold[1] = _b; } else { hold[0] = _b; hold[1] = _a; }
    r.poser.strike(sailorPose(r.out), _p.x, _p.y, _p.z, _q, { hold }); rig.yaw = s.heading + turn;
  }

  function show(r, dt, camera) {
    const { s } = r;
    // spray off the bow and the rail, the trail behind
    if (!s.over && s.v > 1) r.foam.add(s.x - Math.sin(s.heading) * 1.2, s.z - Math.cos(s.heading) * 1.2, r.kind === 'dinghy' ? 0.42 : 0.2 + Math.abs(s.omega) * 0.15, clamp(s.v / 7, 0.15, 0.95));
    r.foam.update(dt);
    r.spray += dt * FX_SHARE * Math.max(0, s.v - 2.6) * 7;
    while (r.spray > 1) {
      r.spray--; const e = Math.random() < 0.5 ? -1 : 1, z = 0.4 + Math.random() * 0.6; craftSpot(r, e * 0.3, z);
      particles(r).spawn({ x: _p.x, y: WATER_Y + 0.05, z: _p.z, vx: Math.sin(s.heading) * s.v * 0.45 + Math.cos(s.heading) * e * (0.5 + Math.random()), vy: 0.7 + Math.random() * s.v * 0.2, vz: Math.cos(s.heading) * s.v * 0.45 - Math.sin(s.heading) * e * (0.5 + Math.random()), gravity: 9, life: 0.35 + Math.random() * 0.35, size0: 0.06, size1: 0.22, r: 0.86 * foamLight.value, g: 0.94 * foamLight.value, b: foamLight.value, alpha: 0.6 });
    }
    r.workParticles?.update(dt, camera);
    const a = trueAngle(s, here), deg = (v) => `rotate(${(-v * 57.2958).toFixed(1)}deg)`; // (+ comes from the left: counter-clockwise)
    r.dialParts[0].style.transform = deg(a); r.dialParts[2].style.transform = deg(s.beta); r.dialParts[3].style.transform = `rotate(${(s.boom * 57.2958).toFixed(1)}deg)`;
    const heel = Math.abs(s.heel) / s.P.over;
    r.hud.update(0, { stats: { course: tr(s.over ? msg('In the water', 'Im Wasser') : COURSES[pointOfSail(a)]()), wind: { text: String(beaufort(here.speed)), tone: here.gust > 0.35 ? 'gold' : '' } },
      rows: { trim: { f: s.trim, hidden: s.over }, heel: s.over ? { f: s.right, label: msg('Righting', 'Aufrichten'), tone: 'ok', over: null } : { f: heel, label: msg('Heel', 'Krängung'), tone: heel > 0.72 ? 'bad' : heel > 0.45 ? 'gold' : 'ok', over: 0.72 } } });
    if (here.gust > 0.4 && heel > 0.5) say(r, 'gust', msg('Gust! Let the sail out (S) or hang out (Space)', 'Böe! Segel auf (S) oder ausreiten (Leertaste)'), 'bad', 2, 14);
  }
  const craftSpot = (r, x, z) => r.craft.local(x, 0, z, _p);

  function update(dt, camera) {
    t += dt;
    const c = camera.position, away = Math.hypot(c.x - 1660, c.z + 2600) - 700, was = near;
    near = away < SHOW;
    if (!near && !ride) { if (was) group.visible = false; return; }
    const warm = summer();
    group.visible = true;
    if (!shore) {
      const g = shoreGeometry();
      shore = ['year', 'summer'].map((k) => { const m = new THREE.Mesh(g[k], M.paint); m.name = `Strandbad ${k}`; m.castShadow = m.receiveShadow = true; group.add(m); return m; });
      sock = windsock(M.paint); shore.push(boards()); group.add(shore[2], sock.group);
      group.updateMatrixWorld(true);
    }
    shore[1].visible = shore[2].visible = sock.group.visible = warm;
    lakeWind(clock.total, wx(), wind);
    if (warm) { sock.set(wind, t); sock.group.updateMatrixWorld(true); }
    foamLight.value = 1 - 0.8 * Math.min(1, cm.beamScale || 0);
    gusts.visible = warm && foamLight.value > 0.4;
    if (gusts.visible) placeGusts();
    // (the others: by day, with something to sail by; not into a mission)
    const out = open() && !stormWarning(wx()) && wind.speed > 1.7 && !(missions?.active && missions.run?.def?.event !== 'wakeweeks');
    if (out && !others) launchOthers();
    hulls.length = 0;
    if (others) for (const o of others) { o.craft.root.visible = o.foam.mesh.visible = out; if (out) hulls.push({ x: o.s.x, z: o.s.z, r: o.r, s: o.s }); }
    if (ride) hulls.push({ x: ride.s.x, z: ride.s.z, r: 2, s: ride.s });
    if (out) sailOthers(Math.min(dt, 0.05));
    if (ride) hulls.pop();
    if (left) { left.craft.root.visible = warm; if (!warm) drop(); else { windHere(left.s.x, left.s.z, t, wind, here); Object.assign(left.s, { luff: 1, aw: here.speed, heel: 0.03 * Math.sin(t) }); left.s.boom = clamp(-trueAngle(left.s, here) * 0.8, -1.3, 1.3); left.craft.place(left.s, WATER_Y, t, 0, false); } }
    if (!ride) return;
    const r = ride;
    if (cm.personDriver !== r.driver || cm.activeMode !== 'person' || missions?.active || r.jumped || !warm) { stop(false); return; }
    show(r, dt, camera);
    if (stormWarning(wx())) say(r, 'storm', msg('Storm warning: head for the shore', 'Sturmwarnung: ans Ufer'), 'bad', 3, 20);
  }
  const api = { update, start, stop, spots, course, group, wind, get riding() { return ride?.s || null; }, get kind() { return ride?.kind || null; }, get others() { return others; } };
  if (typeof window !== 'undefined') window.__lakeSport = api; // (probe hook)
  return api;
}
