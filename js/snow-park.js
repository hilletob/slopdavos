import { finishedPicture } from './gpu-memory.js';
import * as THREE from 'three/webgpu';
import { abs, attribute, cameraPosition, distance, fract, mix, positionWorld, smoothstep, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { isWinter } from './season.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';
import { SlideSound } from './missions-fx.js';
import { createRiderFigure, placeRiderFigure } from './winter-sports.js';
import { BOARD_PARAMS, createRider, riderSpeed } from './missions-data-snow.js';
import { BOLGEN_AIR, SNOW_PARKS, kickerEnd, parkAt, parkFrame, parkSnow, placeOf, railLine } from './snow-park-data.js';
import { parkBot, stepParkRider } from './snow-park-ride.js';
import { boardPlace, sponsorBoards } from './sponsor-boards.js';

// js/snow-park.js
// The Jakobshorn's two snow parks in the open world, all winter (js/snow-park-data.js has their lines): the big air above the
// Bolgen and the slopestyle line of the JatzPark. The kickers and landings of groomed snow with their painted edges, the rails and
// boxes on their legs, the starts, the judges' stand, the advertising, and a few snowboarders who know what they are doing: their
// runs are ridden once by js/snow-park-ride.js's bot and then played back. Built when one comes near, gone in summer. One walks and
// drives over the snow (controllerManager.trailGround), rides it on any board or skis (js/ski-theft.js) and in the missions
// (js/missions-snow.js).

const LIFT = 0.22; // m: how far the groomed snow lies over the terrain (js/ski-pistes.js)
/** The groomed snow of a park, without what is built on it */
export const parkGround = (x, z) => groundHeight(x, z) + LIFT;
const BUILD = 750, SHOW = 1100;
const STEEL = 0x8f979d, WOOD = 0xa9793f, DARK = 0x24272c, WHITE = 0xe9edf1, RED = 0xd0342c, TEAL = 0x159a9c, YELLOW = 0xf0b429;

// --- For whoever rides a rail: the balance in the display, the scrape -------------------------------------------------------------
export const BALANCE = { id: 'balance', label: msg('Balance', 'Balance'), needle: true, band: [0.3, 0.7] };
/** (the needle goes to the side one tips to) */
export const balanceRow = (r) => (r.rail ? { f: 0.5 - Math.max(-1, Math.min(1, r.rail.bal)) / 2, tone: Math.abs(r.rail.bal) > 0.6 ? 'bad' : 'ok', hidden: false } : { hidden: true });
export function railSound(run, r) { (run.railVoice ??= new SlideSound(run.audio?.audio, 'metal')).set(r.rail ? Math.min(1, 0.25 + r.rail.v / 16) * (r.rail.def.kind === 'box' ? 0.45 : 0.9) : 0, (r.rail?.def.kind === 'box' ? 0.6 : 1) + (r.rail?.across || 0) * 0.25); }

// --- The snow -----------------------------------------------------------------------------------------------------------------------
function snowMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.78, metalness: 0 });
  // (as white as the pistes, js/ski-pistes.js: the shaper's rake across it from near, the edges sprayed blue)
  const at = attribute('parkAt', 'vec3'), rake = abs(fract(at.x.div(0.14)).sub(0.5)).mul(2).mul(smoothstep(35, 6, distance(positionWorld, cameraPosition)));
  const snow = mix(vec3(0.62, 0.64, 0.67), vec3(0.5, 0.55, 0.62), rake.mul(0.28));
  m.colorNode = mix(snow, vec3(0.05, 0.2, 0.62), at.z.mul(0.85));
  return m;
}
function snowGeometry(park) {
  const parts = [];
  const grid = (us, vs, u0, v0) => {
    const nu = us.length, nv = vs.length, pos = new Float32Array(nu * nv * 3), at = new Float32Array(nu * nv * 3), idx = [];
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const p = placeOf(park, u0 + us[i], v0 + vs[j]), e = parkSnow(p.x, p.z, park), o = (i * nv + j) * 3;
      pos[o] = p.x; pos[o + 1] = parkGround(p.x, p.z) + (e > 0.03 ? e : -0.3); pos[o + 2] = p.z;
      at[o] = vs[j]; at[o + 1] = us[i];
      if (i && j) { const a = (i - 1) * nv + j - 1; idx.push(a, a + 1, a + nv, a + 1, a + nv + 1, a + nv); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('parkAt', new THREE.BufferAttribute(at, 3)); g.setIndex(idx);
    g.computeVertexNormals();
    if (g.attributes.normal.array[1] < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    parts.push(g);
    return { at, us, vs };
  };
  const range = (a, b, d) => { const n = Math.max(1, Math.round((b - a) / d)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };
  for (const k of park.kickers) {
    const L = k.kickerLength, half = Math.max(k.landingWidth, k.kickerWidth) / 2 + 4.6, w = k.kickerWidth / 2;
    const vs = [...new Set([...range(-half, -w - 1.5, 1), ...range(-w - 1.5, -w, 0.5), ...range(-w, w, 1), ...range(w, w + 1.5, 0.5), ...range(w + 1.5, half, 1)])];
    const us = [...new Set([-0.5, ...range(0.01, L - 0.3, 0.6), L - 0.29, L, ...range(L + 0.4, L + 1.6, 0.4), ...range(L + 2.2, L + k.table, 1.2), L + k.table + 0.4, ...range(L + k.table + 1.6, kickerEnd(k) + 0.5, 1.2)])];
    const g = grid(us, vs, k.u, k.v);
    // (the lip and the knuckle sprayed blue, two lines up the ramp's sides)
    g.us.forEach((u, i) => g.vs.forEach((v, j) => {
      const lip = u >= L - 0.295 && u <= L && Math.abs(v) <= w, knuckle = Math.abs(u - L - k.table - 0.2) < 0.25 && Math.abs(v) < k.landingWidth / 2;
      if (lip || knuckle) g.at[(i * g.vs.length + j) * 3 + 2] = 1;
    }));
  }
  for (const r of park.rails) grid([...range(-r.ramp - 0.2, 0, 0.45)], range(-2, 2, 0.4), r.u, r.v);
  return mergeGeometries(parts);
}

// --- What stands on it: boxes and bars painted by vertex colours --------------------------------------------------------------------
function builder() {
  const parts = [], c = new THREE.Color(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const add = (g, colour) => {
    c.set(colour); g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(g);
  };
  return {
    /** A box w × h × l, turned by `yaw`, its foot's middle at (x, y, z) */
    box(w, h, l, x, y, z, yaw, colour) { add(new THREE.BoxGeometry(w, h, l).translate(0, h / 2, 0).rotateY(yaw).translate(x, y, z), colour); },
    /** A box about a point p: `o` (x to its left, y up, z ahead) */
    on(p, yaw, w, h, l, x, y, z, colour) { add(new THREE.BoxGeometry(w, h, l).translate(x, y + h / 2, z).rotateY(yaw).translate(p.x, p.y, p.z), colour); },
    raw: add,
    bar(p, s, r, colour, seg = 8) {
      a.set(p.x, p.y, p.z); b.set(s.x, s.y, s.z); const L = a.distanceTo(b);
      if (L < 0.01) return;
      add(new THREE.CylinderGeometry(r, r, L, seg).applyQuaternion(q.setFromUnitVectors(up, b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), colour);
    },
    mesh() { const m = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 })); for (const g of parts) g.dispose(); m.castShadow = m.receiveShadow = true; return m; }
  };
}
/** Letters on a banner: one canvas per park */
function banner(text, w, h, back, fore = '#fff') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round((1024 * h) / w);
  const g = c.getContext('2d'); g.fillStyle = back; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fore; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${c.height * 0.66}px "Avenir Next", Outfit, Helvetica, Arial, sans-serif`; g.fillText(text, 512, c.height * 0.54, 960);
  const map = finishedPicture(new THREE.CanvasTexture(c)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  // (to be read from both sides)
  const rear = new THREE.PlaneGeometry(w, h).rotateY(Math.PI).translate(0, 0, -0.03);
  return new THREE.Mesh(mergeGeometries([new THREE.PlaneGeometry(w, h), rear]), new THREE.MeshStandardNodeMaterial({ map, roughness: 0.6 }));
}

function furnish(park) {
  const group = new THREE.Group(), B = builder(), { heading: yaw } = park, snow = (x, z) => parkGround(x, z) + parkSnow(x, z, park);
  const P = (u, v, up = 0) => { const p = placeOf(park, u, v); return { x: p.x, y: snow(p.x, p.z) + up, z: p.z }; };
  // the rails and boxes on their legs
  for (const r of park.rails) {
    const line = railLine(park, r, parkGround), at = (s, up = 0, v = 0) => { const p = placeOf(park, r.u + s, r.v + v); return { x: p.x, y: line.y(s) + up, z: p.z }; };
    const cuts = [...new Set([...r.line.map(([t]) => t * r.length), ...Array.from({ length: 5 }, (_, i) => (i / 4) * r.length)])].sort((a, b) => a - b);
    if (r.kind === 'rail') {
      for (let i = 1; i < cuts.length; i++) B.bar(at(cuts[i - 1], -0.055), at(cuts[i], -0.055), 0.055, i % 2 ? RED : 0xc22d26, 10);
      for (const s of cuts) { const p = at(Math.min(r.length - 0.15, Math.max(0.15, s)), -0.08); B.bar(p, { x: p.x, y: parkGround(p.x, p.z) - 0.2, z: p.z }, 0.035, STEEL, 6); B.on({ x: p.x, y: parkGround(p.x, p.z), z: p.z }, yaw, 0.7, 0.06, 0.12, 0, 0, 0, DARK); }
    } else {
      for (let i = 1; i < cuts.length; i++) {
        const p = at(cuts[i - 1]), q = at(cuts[i]), L = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z), pitch = Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z));
        const piece = (w, h, x, y, colour) => { const g = new THREE.BoxGeometry(w, h, L + 0.02).translate(x, y, 0).rotateX(-pitch).rotateY(yaw).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); B.raw(g, colour); };
        piece(0.6, 0.05, 0, -0.03, TEAL); for (const x of [0.32, -0.32]) piece(0.05, 0.07, x, -0.03, STEEL); piece(0.5, 0.22, 0, -0.17, WHITE);
      }
      for (const s of cuts) for (const v of [0.22, -0.22]) { const p = at(Math.min(r.length - 0.1, Math.max(0.1, s)), -0.2, v); B.bar(p, { x: p.x, y: parkGround(p.x, p.z) - 0.2, z: p.z }, 0.03, STEEL, 6); }
    }
  }
  // how big a kicker is: a small sign beside its foot (S, M, L as the parks mark them)
  const size = (k) => (k.kickerHeight < 1.8 ? 'S' : k.kickerHeight < 2.4 ? 'M' : k.kickerHeight < 3 ? 'L' : 'XL');
  const sign = (text, u, v, colour) => { const p = P(u, v); B.on(p, yaw, 0.07, 1.6, 0.07, 0, -0.2, 0, DARK); const m = banner(text, 0.75, 0.75, colour); m.position.set(p.x, p.y + 1.6, p.z); m.rotation.y = yaw + Math.PI; group.add(m); };
  for (const k of park.kickers) sign(size(k), k.u - 3, k.v + k.kickerWidth / 2 + 2.6, { S: '#1f63d6', M: '#d0342c', L: '#17181b', XL: '#17181b' }[size(k)]);
  for (const r of park.rails) if (r.v > 0) sign(r.id === 'down-rail' ? 'M' : 'L', r.u - r.ramp - 3, r.v + 3.4, r.id === 'down-rail' ? '#d0342c' : '#17181b');
  // the edges marked with bamboo poles, the ramps' lips with little fans of spruce
  const marks = [];
  for (let u = 4; u < park.length; u += 14) for (const s of [1, -1]) marks.push(P(u, s * (park.half - 0.6)));
  for (const p of marks) { B.bar({ ...p, y: p.y - 0.2 }, { ...p, y: p.y + 1.35 }, 0.02, 0xd6a24a, 5); B.bar({ ...p, y: p.y + 1.15 }, { ...p, y: p.y + 1.35 }, 0.03, 0xff6a1a, 5); }
  // the start: a platform's rail either side and the gate over it with the park's name
  const top = P(1.5, 0), arch = 3.6;
  for (const s of [1, -1]) {
    const foot = P(1.5, s * arch);
    B.bar({ ...foot, y: foot.y - 0.3 }, { x: foot.x, y: top.y + 3.5, z: foot.z }, 0.09, DARK, 10);
    for (const u of [-5, -2, 1]) { const a = P(u, s * 2.6), b = P(u + 3, s * 2.6); B.bar({ ...a, y: a.y - 0.2 }, { ...a, y: a.y + 0.95 }, 0.035, WOOD, 6); B.bar({ ...a, y: a.y + 0.9 }, { ...b, y: b.y + 0.9 }, 0.03, WOOD, 6); }
  }
  B.on({ ...top, y: top.y + 3.5 }, yaw, arch * 2 + 0.3, 0.1, 0.1, 0, -0.05, 0, DARK);
  const name = banner(park === BOLGEN_AIR ? 'BIG AIR BOLGEN' : 'JATZPARK DAVOS', arch * 2, 0.95, park === BOLGEN_AIR ? '#221c2b' : '#0f7f83'); name.position.set(top.x, top.y + 3.0, top.z); name.rotation.y = yaw + Math.PI; group.add(name);
  // the shapers' hut beside the start, their rakes against the wall
  const hut = P(-4, -8.4);
  B.on({ ...hut, y: hut.y - 0.6 }, yaw, 3.2, 3.0, 2.6, 0, 0, 0, WOOD); B.on({ ...hut, y: hut.y + 2.4 }, yaw, 3.8, 0.14, 3.2, 0, 0, 0, 0x5b4026); B.on({ ...hut, y: hut.y + 2.54 }, yaw, 3.7, 0.22, 3.1, 0, 0, 0, WHITE); B.on(hut, yaw, 0.04, 1.9, 0.85, 1.62, 0, 0, 0x6d2a22);
  for (const x of [-0.7, -0.3]) B.on(hut, yaw, 0.04, 2.0, 0.04, 1.68, 0, x - 0.3, YELLOW);
  if (park === BOLGEN_AIR) {
    // the judges' stand beside the table: a scaffold with a roof, looking at the jump from the side
    const k = park.kickers[0], j = P(k.u + 24, 17.5), deck = 2.6;
    for (const x of [-1.9, 1.9]) for (const z of [-2.6, 0, 2.6]) B.on({ ...j, y: j.y - 1.6 }, yaw, 0.09, deck + 1.6 + 2.4, 0.09, x, 0, z, STEEL);
    B.on(j, yaw, 4.1, 0.14, 5.5, 0, deck, 0, WOOD); B.on(j, yaw, 4.4, 0.12, 5.9, 0, deck + 2.4, 0, DARK); B.on(j, yaw, 0.08, 1.0, 5.4, -1.95, deck + 0.14, 0, DARK); B.on(j, yaw, 0.5, 0.06, 4.6, -1.45, deck + 0.95, 0, WOOD);
    const board = banner('JURY', 5.2, 0.9, '#d0342c'), q = placeOf(park, k.u + 24, 17.5 - 2.02); board.position.set(q.x, j.y + deck + 0.62, q.z); board.rotation.y = yaw - Math.PI / 2; group.add(board);
    // the finish's fence before the Bolgen Plaza
    const end = park.length - 2;
    for (let v = -12; v < 12; v += 2.4) { const a = P(end, v), b = P(end, v + 2.4); B.bar({ ...a, y: a.y - 0.2 }, { ...a, y: a.y + 1.1 }, 0.03, STEEL, 6); B.bar({ ...a, y: a.y + 1.05 }, { ...b, y: b.y + 1.05 }, 0.025, STEEL, 6); }
  } else {
    // the finish gate over the run-out
    const f = P(park.finish, 0);
    for (const s of [1, -1]) { const foot = P(park.finish, s * 6); B.bar({ ...foot, y: foot.y - 0.3 }, { x: foot.x, y: f.y + 3.9, z: foot.z }, 0.1, DARK, 10); }
    const zi = banner('ZIEL · FINISH', 12, 1, '#d0342c'); zi.position.set(f.x, f.y + 3.4, f.z); zi.rotation.y = yaw + Math.PI; group.add(zi);
    // a bench of pallets for those who watch, by the big kicker
    const w = P(184, -10.4); for (const z of [-1.6, 1.6]) { B.on(w, yaw, 0.9, 0.42, 1.5, 0, 0, z, WOOD); B.on(w, yaw, 0.12, 0.95, 1.5, -0.4, 0, z, WOOD); }
  }
  group.add(B.mesh());
  // the advertising: beside every kicker's foot and its landing, facing the riders
  const boards = [];
  park.kickers.forEach((k, i) => { for (const s of [1, -1]) { const p = placeOf(park, k.u + k.kickerLength - 1, k.v + s * (k.kickerWidth / 2 + 4.4)); boards.push(boardPlace(snow, p.x, p.z, yaw + Math.PI, { w: 3, h: 0.8, who: (i + (s > 0 ? 1 : 0)) % 2 })); } });
  for (const s of [1, -1]) { const u = park === BOLGEN_AIR ? park.length - 3 : park.finish + 2; for (const v of [5, 9.4]) { const p = placeOf(park, u, s * (v + (park === BOLGEN_AIR ? -2.6 : 3))); boards.push(boardPlace(snow, p.x, p.z, yaw + Math.PI, { w: 4, h: 1, who: (v > 6 ? 1 : 0) ^ (s > 0 ? 1 : 0), both: true })); } }
  group.add(sponsorBoards(boards));
  return group;
}

// --- The boarders of the park --------------------------------------------------------------------------------------------------------
const RIDERS = {
  jatz: [{ box: false, spins: [1, 2, 2], jacket: 0x2f7d4f, pants: 0x20242b, accent: 0xf2c230 }, { box: true, spins: [0, 1, 2], jacket: 0xd86a1e, pants: 0x3a3f49, accent: 0x18191c }, { box: true, spins: [2, 3, 1], jacket: 0x7a3fa0, pants: 0x9a8f7a, accent: 0xf2f2f0 }],
  bolgen: [{ spins: [3], jacket: 0xcf2f4a, pants: 0x1b1d22, accent: 0xf2f2f0 }, { spins: [2], jacket: 0x2b63b8, pants: 0xb9b2a2, accent: 0xf0b429 }]
};
const RATE = 20; // samples a second of a ridden run
/** A run ridden once: { n, x, y, z, yaw, lean, flip, crouch, grade } per sample */
export function rideRun(park, o) {
  const height = (x, z) => parkGround(x, z) + parkSnow(x, z, park), s = placeOf(park, 0), r = createRider(s.x, height(s.x, s.z), s.z, park.heading), bot = parkBot(park, o), out = [];
  for (let i = 0; i < 120 * 60; i++) {
    stepParkRider(r, bot(r), 1 / 120, height, BOARD_PARAMS, parkGround);
    if (i % (120 / RATE)) continue;
    const sn = Math.sin(r.heading), cs = Math.cos(r.heading);
    out.push([r.x, r.y, r.z, r.heading, r.crashT > 0 ? 1.2 : r.airborne ? 0 : r.lean * 0.75, r.air?.flip || 0, r.airborne ? (r.air.grab > 0 ? 0.74 : 0.9) : 0.93 - r.tuck * 0.14, r.airborne || r.rail ? 0 : (height(r.x + sn * 0.8, r.z + cs * 0.8) - height(r.x, r.z)) / 0.8]);
    const { u } = parkFrame(park, r.x, r.z);
    if (u > park.length - 4 || (u > 40 && riderSpeed(r) < 0.4 && !r.crashT)) break;
  }
  return out;
}

export function buildSnowPark({ scene, controllerManager: cm, missions = null }) {
  const parts = SNOW_PARKS.map((park) => {
    const group = new THREE.Group(); group.name = `Snow park ${park.name}`; group.visible = false;
    const mid = placeOf(park, park.length / 2);
    return { park, group, mid, built: false, riders: null, todo: null };
  });
  // (stepping up onto the kickers: their snow under whoever walks or drives there)
  const before = cm.trailGround;
  cm.trailGround = (x, z) => {
    const y = before ? before(x, z) : NaN;
    if (Number.isFinite(y) || !isWinter()) return y;
    const p = parkAt(x, z, 4), e = p ? parkSnow(x, z, p) : 0;
    return e > 0.03 ? parkGround(x, z) + e : NaN;
  };
  function build(T) {
    T.built = true;
    const snow = new THREE.Mesh(snowGeometry(T.park), snowMaterial()); snow.name = 'Park snow'; snow.receiveShadow = snow.castShadow = true;
    T.group.add(snow, furnish(T.park));
    scene.add(T.group);
    T.group.updateMatrixWorld(true);
    T.riders = [];
    // (a phone has one of them)
    T.todo = (QUALITY.mobile ? RIDERS[T.park.id].slice(0, 1) : RIDERS[T.park.id]).slice();
  }
  const S = new Float32Array(8);
  function play(T, dt) {
    if (T.todo?.length) { // (a run ridden a frame)
      const o = T.todo.shift(), fig = createRiderFigure({ board: true, ...o }), n = T.riders.length; fig.name = 'Park boarder'; fig.visible = false; T.group.add(fig);
      T.riders.push({ fig, run: rideRun(T.park, o), t: -n * 14, dodge: 0 });
    }
    // (in a mission the line belongs to the player)
    const busy = !!missions?.active && (missions.run?.snow?.park === T.park), me = cm.getActiveEntity().position;
    for (const q of T.riders) {
      q.t += dt;
      const len = (q.run.length - 1) / RATE;
      if (q.t > len + 24) q.t = 0; // (up again with the T-bar)
      const on = !busy && q.t >= 0 && q.t < len;
      q.fig.visible = on;
      if (!on) continue;
      const f = q.t * RATE, i = Math.floor(f), a = q.run[i], b = q.run[Math.min(q.run.length - 1, i + 1)];
      for (let k = 0; k < 8; k++) S[k] = a[k] + (b[k] - a[k]) * (f - i);
      // round the player on the way down
      const near = Math.hypot(S[0] - me.x, S[2] - me.z) < 13;
      q.dodge += ((near ? 2.4 : 0) - q.dodge) * Math.min(1, dt * 1.8);
      const x = S[0] + T.park.az * q.dodge, z = S[2] - T.park.ax * q.dodge;
      const y = q.dodge < 0.05 ? S[1] : Math.max(S[1] + parkGround(x, z) - parkGround(S[0], S[2]), parkGround(x, z) + parkSnow(x, z, T.park));
      placeRiderFigure(q.fig, { x, y: y + 0.03, z, yaw: S[3], lean: S[4], flip: S[5], crouch: S[6], grade: S[7] });
    }
  }
  return {
    parts, groups: parts.map((T) => T.group),
    update(dt, camera) {
      const winterNow = isWinter();
      for (const T of parts) {
        const d = Math.hypot(camera.position.x - T.mid.x, camera.position.z - T.mid.z);
        if (!T.built && winterNow && d < BUILD) build(T);
        T.group.visible = T.built && winterNow && d < SHOW;
        if (T.group.visible) play(T, dt);
      }
    }
  };
}
