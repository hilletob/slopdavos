import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { painted } from './missions-props.js';
import { VEHICLES } from './missions-kit.js';
import { BONES as B, Cast, OUTFITS, POSES, bedding, between, ease, fewer, neckRing, part, waveElbow, waveTarget } from './mission-people.js';
import { BlueDrive, closeRoad, coneRows, getOut, live, onScreen, rescueHud, styleOnce, walkerBack } from './missions-blaulicht.js';
import { chosenFigure } from './player-figure.js';
import { routeOf, routeAhead, trailLength } from './missions-data-wef.js';
import { BAYS, CLOSED, HORSES, PATIENTS, POINTS, ROUTE_PTS, RULES, SLEIGH, arrive, car as carHere, fieldPoints, keepOut, linesOf, multOf, stepField, waiting } from './missions-data-triage.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { el } from './dom.js';

// js/missions-triage.js
// The runtime of the tipped sleigh in the Dischma (js/missions-data-triage.js has the rules): the drive with blue light, then
// on foot with the game's own walking over the meadow: the eight people as they sit, lie and stand, the card that fills
// line by line, the tags, foil blankets and slings, the tracks to the missing boy, the ambulances that come up the road and
// the two who carry to them. Everything is built for the run and goes with it.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const vertexMat = (o = {}) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, ...o });
const flat = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
const mesh = (list, mat) => { const m = new THREE.Mesh(flat(list), mat); for (const g of list) g.dispose(); m.castShadow = m.receiveShadow = true; return m; };
const box = (w, h, l, hex, x, y, z, rx = 0, ry = 0, rz = 0) => painted(new THREE.BoxGeometry(w, h, l), hex).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const cap = (r, l, hex, x, y, z, rx = 0, sx = 1) => painted(new THREE.CapsuleGeometry(r, l, 5, 12), hex).scale(sx, 1, 1).rotateX(rx).translate(x, y, z);
const ground = (_o, x, z) => groundHeight(x, z) + 0.02;

const winter = (top, legs, o = {}) => ({ top, hem: 0.87, puff: 0.022, legs, hands: 0x23262c, shoes: 0x2a2622, ...o });
OUTFITS.sleighCoachman = winter(0x3a2c20, 0x2a2a2c, { gear: (h) => [neckRing(h, 0x7a2f28, { y1: 1.55, wide: 0.016 }), part(new THREE.CylinderGeometry(0.115, 0.12, 0.11, 18).translate(0, h.y + 0.1, h.z), 0x2a1f17, B.HEAD), part(new THREE.CylinderGeometry(0.19, 0.19, 0.014, 22).translate(0, h.y + 0.05, h.z), 0x2a1f17, B.HEAD)] });
OUTFITS.sleighBlue = winter(0x2b5fa3, 0x2b2f38, { gear: (h) => [neckRing(h, 0x234d85)] });
OUTFITS.sleighPlum = winter(0x7a3358, 0x33363c, { gear: (h) => [neckRing(h, 0xe9e2d2, { y1: 1.55, wide: 0.018 })] });
OUTFITS.sleighGreen = winter(0x3f6b4c, 0x2b2f38, { gear: (h) => [neckRing(h, 0x32573d)] });
OUTFITS.sleighOchre = winter(0xc78a2c, 0x34373f, { gear: (h) => [neckRing(h, 0xa8721f)] });
OUTFITS.sleighGrey = winter(0x5a626c, 0x2a2c31, { hair: 0xc4c7ca, gear: (h) => [neckRing(h, 0x9a2f35, { y1: 1.55, wide: 0.018 })] });
OUTFITS.sleighBoy = winter(0xe2562d, 0x2c4a7a, { gear: (h) => [neckRing(h, 0xb9431f), part(new THREE.SphereGeometry(0.118, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, h.y + 0.03, h.z), 0x2f6fc0, B.HEAD), part(new THREE.IcosahedronGeometry(0.036, 1).translate(0, h.y + 0.17, h.z), 0xf4f4f0, B.HEAD)] });

const WHO = {
  leg: { model: 'm04', outfit: 'sleighBlue', seed: 0.31 }, coachman: { model: 'm02', outfit: 'sleighCoachman', seed: 0.8, tall: 1.03 }, quiet: { model: 'f01', outfit: 'sleighPlum', seed: 0.55, female: true },
  arm: { model: 'f02', outfit: 'sleighOchre', seed: 0.13, female: true }, pale: { model: 'm02', outfit: 'sleighGreen', seed: 0.67 }, hip: { model: 'f04', outfit: 'sleighGrey', seed: 0.92, female: true },
  film: { model: 'm04', outfit: 'sleighGreen', seed: 0.45, tall: 0.95 }, boy: { model: 'f02', outfit: 'sleighBoy', seed: 0.24, tall: 0.7 }
};
// (what one hears of them from afar)
const SAYS = { leg: ['Ow! My leg! My leg!', 'Help! Over here! My leg!'], coachman: ['… I can\'t … get any air …'], arm: ['My arm … what about the others?'], pale: ['I\'m fine. Look after the others …'], hip: ['I can\'t get up, my hip!'], film: ['I\'m all right. Just bumped my head.'], boy: ['I only wanted to fetch the horses back …'] };
const LEAN = { ...POSES.sit, hipR: [-0.35, 0, 0], spine: [0.18, 0, 0], head: [-0.1, 0, 0], hands: [[0.09, 0.42, 0.13], [-0.3, 0.1, -0.12]], feet: [[0.16, 0.08, 0.72], [-0.14, 0.1, 0.8]], feetR: [[-0.9, 0.2, 0], [-1.05, -0.2, 0]] };
const HOLDARM = { ...POSES.stand, hands: [[0.02, 1.1, 0.2], [0.12, 1.02, 0.22]], spine: [0.12, 0, 0], head: [0.1, 0, 0] };
const SITS = { ...POSES.sit, hands: [[0.16, 0.2, 0.3], [-0.16, 0.2, 0.3]], spine: [0.36, 0, 0] };
const SIDE = { ...POSES.lie, hipR: [-Math.PI / 2, 0, 0.0], feet: [[0.05, 0.12, 0.52], [-0.12, 0.085, 0.86]] };
const poseOf = (p) => (p.pose === 'stand' ? null : p.pose === 'lie' ? (p.treated ? SIDE : POSES.lie) : p.pose === 'lean' ? (p.treated ? SITS : LEAN) : p.id === 'leg' ? POSES.sit : SITS);

// --- The things ------------------------------------------------------------------------------------------------------------------
/** A guests' sleigh: two iron-shod runners, the box with three benches in red cloth, the coachman's seat; as it stands, z ahead */
function buildSleigh() {
  const wood = 0x6b4426, dark = 0x3b2516, red = 0x9c2a28, list = [];
  for (const s of [-1, 1]) {
    list.push(box(0.07, 0.12, 3.5, dark, s * 0.62, 0.1, -0.15), box(0.075, 0.025, 3.5, 0x8d949b, s * 0.62, 0.03, -0.15));
    for (let i = 0; i < 5; i++) { const a = 0.2 + i * 0.26; list.push(box(0.07, 0.11, 0.3, dark, s * 0.62, 0.1 + 0.62 * (1 - Math.cos(a)), 1.62 + 0.66 * Math.sin(a), -a)); }
    for (const z of [-1.5, -0.4, 0.8]) list.push(box(0.06, 0.38, 0.07, wood, s * 0.62, 0.33, z));
    list.push(box(0.05, 0.42, 3.1, wood, s * 0.72, 0.8, -0.3), box(0.07, 0.06, 3.16, dark, s * 0.73, 1.03, -0.3));
  }
  list.push(box(1.42, 0.05, 3.1, wood, 0, 0.56, -0.3), box(1.4, 0.44, 0.05, wood, 0, 0.8, -1.85), box(1.4, 0.4, 0.05, wood, 0, 0.78, 1.25));
  for (const z of [-1.45, -0.55, 0.35]) list.push(box(1.3, 0.12, 0.4, red, 0, 0.86, z), box(1.3, 0.42, 0.08, red, 0, 1.1, z - 0.2, -0.15), box(1.32, 0.05, 0.1, dark, 0, 1.32, z - 0.23));
  list.push(box(1.0, 0.1, 0.36, dark, 0, 1.16, 1.12), box(0.05, 0.05, 2.6, wood, 0, 0.42, 2.6));
  const m = mesh(list, vertexMat());
  m.name = 'Sleigh';
  return m;
}
function buildHorse(fur, mane) {
  const g = new THREE.Group(), leather = 0x2a1a12, hoof = 0x3a2c22;
  g.add(mesh([
    cap(0.33, 0.95, fur, 0, 1.32, -0.05, Math.PI / 2, 0.86), painted(new THREE.SphereGeometry(0.36, 16, 12), fur).scale(0.9, 1, 1).translate(0, 1.36, -0.55), painted(new THREE.SphereGeometry(0.34, 16, 12), fur).scale(0.86, 1.05, 0.9).translate(0, 1.32, 0.5),
    cap(0.18, 0.55, fur, 0, 1.72, 0.82, 0.72, 0.72), cap(0.13, 0.3, fur, 0, 2.02, 1.18, 1.95, 0.85), painted(new THREE.SphereGeometry(0.105, 12, 10), 0xcdbba8).scale(0.95, 0.9, 1).translate(0, 1.9, 1.42),
    ...[0, 1, 2, 3, 4].map((i) => box(0.05, 0.3, 0.17, mane, 0, 1.7 + i * 0.115, 0.53 + i * 0.105, 0.72)), box(0.07, 0.2, 0.06, mane, 0, 2.12, 1.14, 0.5),
    ...[-1, 1].flatMap((s) => [painted(new THREE.ConeGeometry(0.045, 0.16, 7), fur).translate(s * 0.075, 2.27, 1.02), painted(new THREE.SphereGeometry(0.022, 8, 6), 0x0d0b0a).translate(s * 0.108, 2.06, 1.17), box(0.02, 0.045, 0.62, leather, s * 0.135, 1.98, 1.25, 0.42)]),
    cap(0.055, 0.62, mane, 0, 1.12, -0.95, 0.16), painted(new THREE.TorusGeometry(0.33, 0.055, 8, 24), leather).scale(0.86, 1.15, 1).rotateX(0.35).translate(0, 1.42, 0.6), painted(new THREE.TorusGeometry(0.35, 0.024, 6, 24), leather).scale(0.88, 1, 1).translate(0, 1.33, 0.05), box(0.6, 0.02, 0.62, 0x7a1f22, 0, 1.68, -0.1)
  ], vertexMat({ roughness: 0.75 })));
  g.legs = [[-1, 0.52], [1, 0.52], [-1, -0.62], [1, -0.62]].map(([s, z]) => { const l = new THREE.Group(); l.position.set(s * 0.17, 1.2, z); l.add(mesh([cap(0.1, 0.42, fur, 0, -0.24, 0), cap(0.06, 0.42, fur, 0, -0.74, 0), painted(new THREE.CylinderGeometry(0.075, 0.11, 0.2, 12), 0xd9cfc0).translate(0, -1.02, 0), painted(new THREE.CylinderGeometry(0.085, 0.1, 0.09, 12), hoof).translate(0, -1.155, 0.01)], vertexMat({ roughness: 0.75 }))); g.add(l); return l; });
  g.name = 'Horse';
  return g;
}
/** The foil blanket: round someone sitting, over someone lying */
const foilMat = () => new THREE.MeshStandardMaterial({ color: 0xe3b23c, metalness: 0.75, roughness: 0.32, side: THREE.DoubleSide });
function foilSitting() {
  const g = new THREE.LatheGeometry([[0.46, 0.0], [0.41, 0.16], [0.33, 0.4], [0.27, 0.56], [0.17, 0.66], [0.11, 0.7]].map(([x, y]) => new THREE.Vector2(x, y)), 26, 0.62, Math.PI * 2 - 1.24), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = 1 + 0.07 * Math.sin(a * 9 + y * 6) * (1 - y); p.setXYZ(i, x * k, y, z * k); }
  g.computeVertexNormals();
  return g;
}

const CSS = `
.tri-card { position: fixed; right: max(26px, env(safe-area-inset-right)); top: 34%; z-index: 13; width: 262px; padding: 12px 15px 13px; pointer-events: none; font-variant-numeric: tabular-nums; }
.tri-card[hidden] { display: none; } .tri-card > h4 { margin: 0 0 7px; font: 800 14px/1.15 system-ui, sans-serif; }
.tri-line { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 24px; font-size: 13px; font-weight: 600; opacity: 0.32; transition: opacity 0.2s; } .tri-line.is-on { opacity: 1; } .tri-line > b { font-weight: 800; } .tri-line.is-bad > b { color: #ff8f80; } .tri-line.is-ok > b { color: #8df0b4; }
.tri-lung { display: inline-block; width: 12px; height: 12px; margin-right: 7px; border-radius: 50%; background: #9fd4ff; vertical-align: -1px; }
.tri-look { height: 5px; margin-top: 8px; border-radius: 3px; background: rgba(255, 255, 255, 0.14); overflow: hidden; } .tri-look > span { display: block; height: 100%; background: #ffc83d; transform-origin: left; }
.tri-tags { display: flex; gap: 7px; margin-top: 10px; } .tri-tags > i { flex: 1; padding: 6px 0; border-radius: 8px; text-align: center; font: 800 12px/1 system-ui, sans-serif; font-style: normal; color: #fff; background: #e5322d; } .tri-tags > i:nth-child(2) { background: #f5c518; color: #221a00; } .tri-tags > i:nth-child(3) { background: #2fae5a; }
.tri-chip { position: fixed; left: 0; top: 0; z-index: 12; display: flex; flex-direction: column; align-items: center; gap: 3px; pointer-events: none; white-space: nowrap; font: 700 12.5px/1.15 system-ui, sans-serif; color: #fff; text-shadow: 0 1px 4px rgba(0, 0, 0, 0.95); }
.tri-chip[hidden] { display: none; } .tri-chip > em { font-style: normal; max-width: 210px; white-space: normal; text-align: center; } .tri-chip > em:empty { display: none; }
.tri-chip > b { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 7px; background: rgba(14, 17, 22, 0.75); font: 800 15px/1 system-ui, sans-serif; box-shadow: 0 0 0 1.5px rgba(255, 255, 255, 0.6); } .tri-chip[data-tag='red'] > b { background: #e5322d; } .tri-chip[data-tag='yellow'] > b { background: #f5c518; color: #221a00; } .tri-chip[data-tag='green'] > b { background: #2fae5a; }
.tri-chip > i { width: 42px; height: 5px; border-radius: 3px; background: rgba(0, 0, 0, 0.55); overflow: hidden; } .tri-chip > i > span { display: block; height: 100%; background: #8df0b4; transform-origin: left; } .tri-chip.is-low > i > span { background: #ff6a55; }
@media (max-width: 820px), (max-height: 520px) { .tri-card { right: calc(max(12px, env(safe-area-inset-right)) + 4px); top: 15%; width: 196px; padding: 8px 11px 9px; } .tri-card > h4 { font-size: 12px; margin-bottom: 3px; } .tri-line { min-height: 18px; font-size: 11px; } .tri-tags { margin-top: 6px; } .tri-tags > i { padding: 4px 0; font-size: 10px; } .tri-chip { font-size: 10.5px; } .tri-chip > b { width: 19px; height: 19px; font-size: 12px; } .tri-chip > em { max-width: 140px; } }
`;
const LABEL = { bandage: 'Bandage', upright: 'Sit up', airway: 'Turn', sling: 'Sling', blanket: 'Blanket' };

const triage = {
  setup(run) {
    const w = run.tri = { on: false, t: 0, key: {}, btn: {}, kneel: 0, trip: null, queue: [], says: 0 };
    w.blue = new BlueDrive(run, { crash: POINTS.crash, driving: () => !w.on && run.index === 0 });
    w.cones = coneRows(run, CLOSED.cones);
    // the sleigh on its side, what fell out of it, the horses
    w.sleigh = buildSleigh();
    const sy = groundHeight(SLEIGH.x, SLEIGH.z);
    w.sleigh.position.set(SLEIGH.x, sy + 0.66, SLEIGH.z); w.sleigh.rotation.set(0.02, SLEIGH.yaw, 1.62, 'YXZ'); w.sleigh.translateX(-0.05); w.sleigh.translateY(-0.62);
    const c = Math.cos(SLEIGH.yaw), s = Math.sin(SLEIGH.yaw), rug = (x, z, hex, a) => { const g = new THREE.PlaneGeometry(1.5, 1.1, 14, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.05 + 0.05 * Math.sin(p.getX(i) * 7 + a) + 0.04 * Math.cos(p.getY(i) * 8 + p.getX(i) * 3)); g.rotateX(-Math.PI / 2).rotateY(a); g.computeVertexNormals(); const X = SLEIGH.x + c * x + s * z, Z = SLEIGH.z - s * x + c * z; return painted(g, hex).translate(X, groundHeight(X, Z) + 0.02, Z); };
    w.rugs = mesh([rug(2.1, -0.8, 0x8a4a3a, 0.4), rug(-2.0, 1.2, 0x4a5f3f, 1.7), rug(1.7, 2.4, 0xb8a888, 2.6)], vertexMat({ side: THREE.DoubleSide, roughness: 0.95 }));
    w.horses = [buildHorse(0x7a4a28, 0x1d1511), buildHorse(0x8c5a30, 0xd8c49a)];
    w.horses.forEach((h, i) => { const x = HORSES.x + Math.cos(HORSES.yaw) * (i * 1.35), z = HORSES.z - Math.sin(HORSES.yaw) * (i * 1.35); h.position.set(x, groundHeight(x, z), z); h.rotation.y = HORSES.yaw + (i ? 0.08 : -0.06); });
    // the tracks to the barn and behind it
    const way = [[2606.8, 434], [2603.4, 420], [2601.6, 407], [2601.2, 396], [2602.6, 389.6], [2604.6, 387.9]], steps = [];
    for (let i = 1; i < way.length; i++) { const [ax, az] = way[i - 1], [bx, bz] = way[i], L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 0.62); for (let k = 0; k < n; k++) { const q = k / n, side = (steps.length % 2 ? 1 : -1) * 0.13, wob = Math.sin(steps.length * 0.35) * 0.35; steps.push({ x: ax + (bx - ax) * q + ((bz - az) / L) * (side + wob), z: az + (bz - az) * q - ((bx - ax) / L) * (side + wob), a: Math.atan2(bx - ax, bz - az) }); } }
    w.tracks = run.storage(new THREE.InstancedMesh(new THREE.CircleGeometry(0.1, 12).scale(0.8, 1.5, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6f86a8, roughness: 1, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -3 }), steps.length));
    w.tracks.frustumCulled = false; w.tracks.receiveShadow = true;
    steps.forEach((o, i) => w.tracks.setMatrixAt(i, _m.compose(_p.set(o.x, groundHeight(o.x, o.z) + 0.045, o.z), _q.setFromAxisAngle(UP, o.a), _s.set(1, 1, 1))));
    // foil for whoever has been looked after, one a head
    w.foil = foilMat(); const sit = foilSitting(), cover = bedding({ half: 0.32, hang: 0.05, colour: 0xe3b23c, turned: 0xe3b23c, straps: [0.3] }), lie = cover.blanket;
    cover.straps.dispose();
    w.foils = PATIENTS.map((p) => { const o = { sit: new THREE.Mesh(sit, w.foil), lie: new THREE.Mesh(lie, w.foil) }; for (const k of ['sit', 'lie']) { o[k].castShadow = true; o[k].visible = false; run.group.add(o[k]); } o.id = p.id; return o; });
    // the stretcher the two carry, the ambulance that comes up the road
    w.litter = mesh([box(0.56, 0.05, 1.9, 0xf0641a, 0, 0, 0), ...[-1, 1].map((x) => box(0.04, 0.04, 2.5, 0x23272c, x * 0.27, 0, 0))], vertexMat());
    w.other = VEHICLES.ambulance(); w.other.group.visible = false;
    // (along the far edge of the road, past the player's own that stands on it)
    const road = [...ROUTE_PTS.slice(-10, -2), 2650.9, 459.7, 2664.5, 475.1, 2683.5, 490.7, 2705.8, 502.7, 2760.8, 531.7, 2780.2, 547.6];
    w.lane = routeOf(road.map((v, i) => { const k = i - (i % 2), a = Math.max(0, k - 2), b = Math.min(road.length - 2, k + 2), dx = road[b] - road[a], dz = road[b + 1] - road[a + 1], L = Math.hypot(dx, dz); return v + (i % 2 ? (-dx / L) * 2.9 : (dz / L) * 2.9); }));
    w.laneLength = trailLength(w.lane);
    run.group.add(w.sleigh, w.rugs, ...w.horses, w.tracks, w.litter, w.other.group);
    const cast = w.cast = new Cast(run, PATIENTS.length + 4), few = fewer(), model = (o) => ({ ...o, model: few && o.model === 'f02' ? 'f04' : few && o.model === 'f01' ? 'f04' : few && o.model === 'm04' ? 'm02' : o.model });
    w.me = cast.add({ model: chosenFigure(), outfit: 'medic', seed: 0.3 });
    w.crew = [cast.add({ model: 'm02', outfit: 'medic', seed: 0.21, tall: 1.02 }), cast.add({ model: 'f04', outfit: 'medic', seed: 0.67, female: true })];
    w.holder = cast.add({ model: few ? 'f04' : 'f01', outfit: 'sleighBlue', seed: 0.5, female: true });
    w.folk = PATIENTS.map((p) => cast.add(model(WHO[p.id])));
    w.hud = rescueHud(run, [{ id: 'car', label: 'Ambulance', colour: '#5fb4ff' }, { id: 'worst', label: 'Worst off', colour: '#ff7a6b' }]);
    styleOnce('triage-css', CSS);
    const K = w.card = { root: el('div', 'panel tri-card'), title: el('h4'), lines: [], look: el('div', 'tri-look'), bar: el('span'), tags: el('div', 'tri-tags') };
    K.root.append(K.title);
    for (const label of ['Walks', 'Breath', 'Pulse at the wrist', 'Answers']) { const r = el('div', 'tri-line'), v = el('b'); r.append(el('span', null, t(label)), v); K.root.append(r); K.lines.push({ r, v }); }
    K.look.append(K.bar);
    for (const [i, c] of ['Red', 'Yellow', 'Green'].entries()) K.tags.append(el('i', null, `${i + 1} ${t(c)}`));
    K.root.append(K.look, K.tags); K.root.hidden = true;
    w.chips = PATIENTS.map(() => { const n = el('div', 'tri-chip'), say = el('em'), b = el('b'), bar = el('i'), fill = el('span'); bar.append(fill); n.append(say, b, bar); n.hidden = true; document.body.append(n); return { n, say, b, bar, fill }; });
    document.body.append(K.root);
    run.cleanups.push(() => { K.root.remove(); for (const c of w.chips) c.n.remove(); sit.dispose(); lie.dispose(); walkerBack(run); });
    run.listen(window, 'keyup', (e) => { w.key[e.code] = false; }, { capture: true });
    run.listen(window, 'blur', () => { w.key = {}; w.btn = {}; });
  },
  reset(run) {
    const w = run.tri, cm = run.hooks.controllerManager;
    closeRoad(run, CLOSED, false);
    Object.assign(w, { on: false, swapped: false, key: {}, btn: {}, kneel: 0, trip: null, queue: [], tag: null, says: 0, car: null, sig: '' });
    w.cones.visible = false; w.card.root.hidden = true; w.hud.root.hidden = true; w.hud.clear();
    for (const c of w.chips) c.n.hidden = true;
    for (const off of w.offs || []) off?.();
    w.offs = null;
    cm.setEntityHidden?.('person', cm.activeMode !== 'person');
    w.other.group.visible = w.litter.visible = false;
    w.blue.reset();
    const g = run.state.game;
    g.people.forEach((p, i) => { w.folk[i].place(p.at.x, p.at.z, p.yaw, ground); w.folk[i].stood = p.pose === 'stand' ? 1 : 0; });
    const h = { x: HORSES.x + Math.sin(HORSES.yaw) * 1.95 + Math.cos(HORSES.yaw) * 0.68, z: HORSES.z + Math.cos(HORSES.yaw) * 1.95 - Math.sin(HORSES.yaw) * 0.68 };
    w.holder.place(h.x, h.z, HORSES.yaw + Math.PI, ground);
    run.hooks.actions?.notify();
  },
  teardown(run) { closeRoad(run, CLOSED, false); run.tri.blue.teardown(); },
  key(run, e) {
    const w = run.tri;
    if (run.phase === 'intro' || w.blue.key(e) || !w.on) return;
    const colour = { Digit1: 'red', Digit2: 'yellow', Digit3: 'green', Numpad1: 'red', Numpad2: 'yellow', Numpad3: 'green' }[e.code];
    if (colour) { if (!e.repeat) w.tag = colour; } else if (e.code !== 'KeyE' && e.code !== 'KeyF') return;
    w.key[e.code] = true;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
  },
  update(run, ctx, dt, cm) {
    const w = run.tri, g = run.state.game;
    w.blue.update(ctx, dt, cm);
    if (run.index > 0 && !w.on && live(run) && getOut(run, w)) triage.step(run, cm);
    if (!w.on) return;
    closeRoad(run, CLOSED, live(run) || run.phase === 'done');
    if (cm.activeMode === 'person') cm.setEntityHidden?.('person', true);
    if (run.phase !== 'running' || cm.activeMode !== 'person') return;
    const p = cm.entities.person, q = keepOut(p.position.x, p.position.z);
    p.position.x = q.x; p.position.z = q.z;
    const inp = { x: q.x, z: q.z, hold: !!(w.key.KeyE || w.btn.hold) && Math.abs(p.speed || 0) < 1.2, tag: w.tag };
    w.tag = null;
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) { stepField(g, Math.min(left, 1 / 60), inp); inp.tag = null; }
    for (const e of g.events) triage.event(run, e);
    g.events.length = 0;
    const N = g.beside, sig = `${N?.p?.id}${N?.does}${N?.p ? linesOf(N.p) > 0 : ''}`;
    if (sig !== w.sig) { w.sig = sig; run.hooks.actions?.notify(); }
  },
  /** On foot: the game's own walking, the figure in the rescue service's clothes */
  step(run, cm) {
    const w = run.tri, g = run.state.game, near = () => g.beside || {};
    w.on = true; w.cones.visible = true;
    run.button('use', null); run.button('up', null);
    const tag = (id, colour, label, n, pad) => ({ id, primary: true, label, glyph: { red: '🔴', yellow: '🟡', green: '🟢' }[colour], keys: [`Digit${n}`], kbd: [String(n)], keyboard: false, pad, when: () => near().does === 'look' && linesOf(near().p) > 0, run: () => { w.tag = colour; } });
    w.offs = [run.hints([[['W', 'A', 'S', 'D'], 'walk']]), run.actions([
      { id: 't-hold', kind: 'hold', primary: true, label: () => (near().does === 'load' ? 'Goes first' : near().does === 'treat' ? LABEL[near().p.need] : 'Look'), icon: 'i-hand', keys: ['KeyE'], kbd: ['E'], keyboard: false, pad: 'a', when: () => !!near().does, run: (on) => { w.btn.hold = on; } },
      tag('t-red', 'red', 'Red', 1, 'x'), tag('t-yellow', 'yellow', 'Yellow', 2, 'left'), tag('t-green', 'green', 'Green', 3, 'b')
    ], { replace: false })];
    run.vehiclePanel({ mode: 'person', label: 'On foot', camera: false });
    // (a few steps out on the meadow: the camera behind him clear of the ambulance)
    const car = cm.entities.car, p = cm.entities.person, dx = SLEIGH.x - car.position.x, dz = SLEIGH.z - car.position.z, d = Math.hypot(dx, dz) || 1, go = Math.min(9, d * 0.45), at = keepOut(car.position.x + (dx / d) * go, car.position.z + (dz / d) * go);
    p.position.set(at.x, groundHeight(at.x, at.z), at.z); p.heading = Math.atan2(SLEIGH.x - at.x, SLEIGH.z - at.z);
    run.lastPos.copy(p.position);
    w.me.place(at.x, at.z, p.heading, ground);
    arrive(g);
    w.hud.root.hidden = false;
    w.hud.flash('Eight people, and you are the first here', '', 2.4);
    run.hooks.cameraSystem.resetForTeleport?.();
    run.hooks.cameraSystem.orbitYawOffset = 0;
    run.hooks.actions?.notify();
  },
  event(run, e) {
    const w = run.tri, H = w.hud, name = (id) => PATIENTS.findIndex((p) => p.id === id);
    if (e.kind === 'line') run.audio?.thump?.(0.06);
    else if (e.kind === 'tag') { H.flash(msg('Right! +{n}', 'Richtig! +{n}', { n: e.n }), 'is-gold', 1.1); run.audio?.thump?.(0.2); }
    else if (e.kind === 'wrong') { H.flash(e.why, 'is-bad', 2.4); run.audio?.thump?.(0.45); }
    else if (e.kind === 'treated') { H.flash(msg('Looked after +{n}', 'Versorgt +{n}', { n: POINTS.treat }), 'is-good', 1.1); w.folk[name(e.id)].wrap = 0; }
    else if (e.kind === 'sinks') { H.flash('One who walked about has sunk down!', 'is-bad', 2.6); run.audio?.thump?.(0.4); }
    else if (e.kind === 'low') H.flash('One of them is getting very weak!', 'is-bad', 2);
    else if (e.kind === 'asked') H.flash('“We were eight! Where is the boy with the blue cap?”', 'is-bad', 3.4);
    else if (e.kind === 'found') H.flash(msg('There he is, behind the barn! +{n}', 'Da ist er, hinter dem Stall! +{n}', { n: POINTS.found }), 'is-gold', 2.4);
    else if (e.kind === 'home') H.flash('The boy is back with the others', 'is-good', 1.8);
    else if (e.kind === 'car') { H.flash('An ambulance is here: room for two', 'is-good', 2.2); w.car = { s: 0, to: null, bay: e.bay, off: false }; const B0 = BAYS[e.bay]; w.car.to = w.laneLength; let m = 1e9; for (let q = 0; q < w.laneLength; q += 1) { const a = routeAhead(w.lane, q, 0), d = Math.hypot(a.x - B0.x, a.z - B0.z); if (d < m) { m = d; w.car.to = q; } } w.car.s = Math.max(0, w.car.to - 46); }
    else if (e.kind === 'loaded') { w.queue.push(e.id); H.flash(e.worst ? 'A red one still waits!' : msg('On the way +{n}', 'Unterwegs +{n}', { n: e.n }), e.worst ? 'is-bad' : 'is-gold', 1.6); }
    else if (e.kind === 'off') w.leave = true;
    else if (e.kind === 'done') H.flash('All eight are looked after!', 'is-gold', 3);
  },

  after(run, ctx, dt, cm) {
    const w = run.tri, g = run.state?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt;
    const cam = ctx.camera, near = Math.hypot(cam.position.x - SLEIGH.x, cam.position.z - SLEIGH.z) < 260;
    for (const o of [w.sleigh, w.rugs, w.tracks, ...w.horses]) o.visible = near;
    if (near || w.on) { triage.road(run, dt); triage.people(run, dt, cam, cm); }
    if (w.on) { triage.camera(run, cam, dt, cm); triage.signs(run, cam, dt); }
    w.cast.flush();
  },
  /** Beside somebody the picture comes round to the side: the one on the ground, the hands and the card all in view; a
   *  step away and it is the game's own camera again */
  camera(run, cam, dt, cm) {
    const w = run.tri, g = run.state.game, p = cm.entities.person, N = g.beside, k = cm.keys, moving = k.forward || k.backward || k.left || k.right || Math.abs(p.speed || 0) > 0.8;
    const cs = run.hooks.cameraSystem, on = live(run) && N?.does && !moving && !cs.isDragging && !(cs.userOrbitTimer > 0);
    if (on && w.side?.id !== N.p.id) {
      // (on the side where nothing stands between, the nearer one to where the camera is now)
      const dx = N.p.at.x - p.position.x, dz = N.p.at.z - p.position.z, d = Math.hypot(dx, dz) || 1, mx = p.position.x + dx * 0.55, mz = p.position.z + dz * 0.55;
      const rate = (q) => { const x = mx + (dz / d) * q * 3.6, z = mz - (dx / d) * q * 3.6; return Math.hypot(x - SLEIGH.x, z - SLEIGH.z) < 3.4 ? -99 : -Math.hypot(x - cam.position.x, z - cam.position.z); }, q = rate(1) > rate(-1) ? 1 : -1;
      w.side = { id: N.p.id, x: mx, z: mz, a: Math.atan2((dz / d) * q - (dx / d) * 0.35, -(dx / d) * q - (dz / d) * 0.35) };
    }
    w.near = clamp((w.near || 0) + (on ? dt * 1.9 : -dt * 3.2), 0, 1);
    if (!on && w.near <= 0) w.side = null;
    if (!w.side || w.near <= 0) return;
    const S = w.side, e = ease(w.near), y = groundHeight(S.x, S.z), up = N?.p?.pose === 'stand' ? 0.45 : 0;
    _a.set(S.x + Math.sin(S.a) * 3.7, 0, S.z + Math.cos(S.a) * 3.7); _a.y = Math.max(y + 1.75 + up, groundHeight(_a.x, _a.z) + 1.2);
    cam.position.lerp(_a, e);
    _q.copy(cam.quaternion); cam.lookAt(S.x, y + 0.62 + up, S.z);
    cam.quaternion.copy(_q.slerp(cam.quaternion.clone(), e));
    cam.updateMatrixWorld();
  },
  /** The ambulances: up the road to their bay, on again once they are full; the two who carry */
  road(run, dt) {
    const w = run.tri, C = w.car, v = w.other;
    w.horses.forEach((h, i) => { h.children[0].rotation.x = 0.02 * Math.sin(w.t * 0.9 + i * 2); h.legs[i].rotation.x = 0.14 * Math.max(0, Math.sin(w.t * 1.1 + i * 3)) ** 4 * 3; });
    if (!C) { v.group.visible = false; return; }
    const busy = w.trip || w.queue.length;
    if (w.leave && !busy) { C.off = true; w.leave = false; }
    const goal = C.off ? w.laneLength - 2 : C.to, left = goal - C.s, want = C.off ? 11 : Math.min(11, left * 0.9 + 0.2);
    C.v = (C.v || (C.off ? 0 : 9)) + clamp(want - (C.v || 0), -6 * dt, 3.2 * dt);
    if (left > 0.05) C.s = Math.min(goal, C.s + Math.max(0, C.v) * dt); else C.v = 0;
    if (C.off && left < 1) { w.car = null; v.group.visible = false; return; }
    const a = routeAhead(w.lane, C.s, 0), b = routeAhead(w.lane, C.s, 1.5), c = routeAhead(w.lane, Math.max(0, C.s - 1.5), 0), yaw = Math.atan2(b.x - c.x, b.z - c.z);
    v.group.visible = true; v.group.position.set(a.x, groundHeight(a.x, a.z) + 0.05, a.z); v.group.rotation.y = yaw;
    for (const q of v.wheels) q.mesh.rotation.x += (C.v * dt) / q.r;
    v.blue = true; C.at = { x: a.x, z: a.z, yaw }; C.stands = !C.off && left < 0.3;
    v.doors = (v.doors || 0) + ((C.stands ? 1 : 0) - (v.doors || 0)) * Math.min(1, dt * 4);
    v.pose(v.group, null, dt);
    v.group.updateMatrixWorld(true);
  },
  people(run, dt, cam, cm) {
    const w = run.tri, g = run.state.game, on = w.on, person = cm.entities.person, y = (p) => ground(null, p.x, p.z);
    // --- the one with the horses
    w.holder.shown = true;
    w.holder.step(dt, w.holder.x, w.holder.z, HORSES.yaw + Math.PI, ground);
    { const f = w.holder, s = Math.sin(f.yaw), c = Math.cos(f.yaw), hy = y(f); f.reach(0, _a.set(f.x + s * 0.42 + c * 0.42, hy + 1.52 + 0.02 * Math.sin(w.t), f.z + c * 0.42 - s * 0.42), _b.set(c, -0.6, -s), 1); f.reach(1, _a.set(f.x + s * 0.42 - c * 0.42, hy + 1.52, f.z + c * 0.42 + s * 0.42), _b.set(-c, -0.6, s), 1); f.look(dt, on ? person.position : null, 0.6); }
    // --- the player: walking by the game's rules; on one knee where he looks or helps
    const N = on ? g.beside : null, low = N?.p && !['stand'].includes(N.p.pose) && !(N.p.lost && N.p.tag), work = N?.does && (w.key.KeyE || w.btn.hold) && Math.abs(person.speed || 0) < 1.2 ? 1 : 0;
    w.me.shown = on;
    if (on) {
      w.kneel += ((work && low ? 1 : 0) - w.kneel) * (1 - Math.exp(-dt * 8));
      const face = N?.p && work ? Math.atan2(N.p.at.x - person.position.x, N.p.at.z - person.position.z) : person.heading;
      w.face = w.face === undefined ? face : w.face + (((face - w.face + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 10);
      w.me.step(dt, person.position.x, person.position.z, w.face, (_o, x, z) => Math.max(ground(null, x, z), 0) + Math.max(0, person.position.y - groundHeight(person.position.x, person.position.z)));
      const my = y(person.position), P = N?.p;
      if (P && work) {
        const py = y(P.at), h = low ? 0.42 : 1.05, dx = P.at.x - person.position.x, dz = P.at.z - person.position.z, d = Math.hypot(dx, dz) || 1, r = Math.min(0.62, d * 0.75), sx = dz / d, sz = -dx / d, m = 0.03 * Math.sin(w.t * 3);
        _a.set(person.position.x + (dx / d) * r + sx * 0.13, py + h + m, person.position.z + (dz / d) * r + sz * 0.13); _b.set(person.position.x + (dx / d) * r - sx * 0.13, py + h - 0.08 - m, person.position.z + (dz / d) * r - sz * 0.13);
        if (w.kneel > 0.02) w.me.strike(POSES.kneel, person.position.x, my, person.position.z, _q.setFromAxisAngle(UP, w.face), { k: ease(w.kneel), hold: [_a, _b] });
        else { w.me.reach(0, _a, _c.set(0, -1, 0), 0.9); w.me.reach(1, _b, _c, 0.9); }
      } else if (w.kneel > 0.02) w.me.strike(POSES.kneel, person.position.x, my, person.position.z, _q.setFromAxisAngle(UP, w.face), { k: ease(w.kneel) });
      w.me.wear({ pack: w.kneel < 0.5 });
      w.me.look(dt, P ? _a.set(P.at.x, y(P.at) + (low ? 0.6 : 1.5), P.at.z) : null, 0.7);
    }
    // --- the two who carry: with the litter to whoever goes first, and into the box
    const C = w.car, T = w.trip;
    if (!T && w.queue.length && C?.stands) { const id = w.queue.shift(), p = g.people.find((q) => q.id === id), back = { x: C.at.x - Math.sin(C.at.yaw) * 4.4, z: C.at.z - Math.cos(C.at.yaw) * 4.4 }; w.trip = { id, p, k: 0, stage: 'go', back, x: back.x, z: back.z, yaw: Math.atan2(p.at.x - back.x, p.at.z - back.z) }; }
    const out = w.trip;
    w.crew[0].shown = w.crew[1].shown = w.litter.visible = !!out;
    if (out) {
      const goal = out.stage === 'back' ? out.back : { x: out.p.at.x + 0.9, z: out.p.at.z }, dx = goal.x - out.x, dz = goal.z - out.z, d = Math.hypot(dx, dz), v = Math.min(out.stage === 'back' ? 2.5 : 3.4, d * 2 + 0.3);
      if (out.stage === 'lift') { if ((out.k += dt / 1.3) >= 1) out.stage = 'back'; } else if (d > 0.12) { out.x += (dx / d) * Math.min(d, v * dt); out.z += (dz / d) * Math.min(d, v * dt); out.t = (out.t || 0) + dt; if (d > 2.2 && out.t < 16) { const q = keepOut(out.x, out.z, 1.5); out.x = q.x; out.z = q.z; } if (d > 1) { let a = Math.atan2(dx, dz) - out.yaw; a -= Math.round(a / (Math.PI * 2)) * Math.PI * 2; out.yaw += a * Math.min(1, dt * 3); } } else if (out.stage === 'go') out.stage = 'lift'; else { out.p.away = true; w.trip = null; }
      const s = Math.sin(out.yaw), c = Math.cos(out.yaw), low2 = out.stage === 'lift' ? Math.sin(Math.min(1, out.k * 1.02) * Math.PI) : 0, hy = y(out) + 0.86 - 0.62 * low2;
      w.litter.position.set(out.x, hy, out.z); w.litter.rotation.y = out.yaw;
      w.crew.forEach((f, i) => {
        const k = i ? -1.45 : 1.45, x = out.x + s * k, z = out.z + c * k;
        if (!out.set) f.place(x, z, out.yaw, ground);
        f.step(dt, x, z, out.yaw, ground);
        if (low2 > 0.05) f.strike(between(POSES.carry, POSES.stoop, low2), x, y({ x, z }), z, _q.setFromAxisAngle(UP, out.yaw), { k: Math.min(1, low2 * 3) });
        for (const h of [0, 1]) { const e = h ? -0.27 : 0.27, g2 = i ? -1.12 : 1.12; f.reach(h, _a.set(out.x + s * g2 + c * e, hy, out.z + c * g2 - s * e), _b.set(-s, -0.6, -c), 1); }
        f.wear({ pack: false });
      });
      out.set = true;
    }
    // --- the eight
    g.people.forEach((p, i) => {
      const f = w.folk[i], F = w.foils[i], carried = out?.p === p && (out.stage === 'back' || (out.stage === 'lift' && out.k > 0.5));
      f.shown = !p.away; F.sit.visible = F.lie.visible = false;
      if (p.away) return;
      f.wrap = clamp((f.wrap ?? 0) + (p.treated ? dt * 1.6 : 0), 0, 1);
      if (carried) {
        _q.setFromAxisAngle(UP, out.yaw + Math.PI);
        _a.set(out.x, w.litter.position.y + 0.03, out.z);
        f.strike(POSES.bed, _a.x, _a.y, _a.z, _q);
        F.lie.visible = true; F.lie.position.copy(_a); F.lie.quaternion.copy(_q); F.lie.scale.setScalar(1);
        return;
      }
      const at = p.at, py = y(at), wants = p.pose === 'stand' || (p.lost && p.tag), cold = 0.012 * Math.sin(w.t * 23 + i) * (p.treated ? 0.2 : 1);
      f.stood += ((wants ? 1 : 0) - f.stood) * (1 - Math.exp(-dt * 2.6));
      const near = on && Math.hypot(person.position.x - at.x, person.position.z - at.z) < 7;
      const yaw = p.lost && p.v > 0.2 ? Math.atan2(person.position.x - at.x, person.position.z - at.z) : p.pose === 'stand' && near ? Math.atan2(person.position.x - at.x, person.position.z - at.z) : p.yaw;
      f.turn = f.turn === undefined ? yaw : f.turn + (((yaw - f.turn + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 5);
      f.step(dt, at.x, at.z, f.turn, ground);
      const s = Math.sin(f.turn), c = Math.cos(f.turn), k = f.rig.s;
      if (f.stood > 0.98) {
        if (p.id === 'arm') f.strike(HOLDARM, at.x, py, at.z, _q.setFromAxisAngle(UP, f.turn), { k: 0.9 });
        if (p.id === 'film') f.reach(1, _a.set(at.x + s * 0.2 - c * 0.14, py + 1.66 * k, at.z + c * 0.2 + s * 0.14), _b.set(-c, -0.4, s), 0.95); // (a hand at his head)
        if (p.lost && !p.v) { f.reach(0, _a.set(at.x + s * 0.24 - c * 0.08, py + 1.1 * k, at.z + c * 0.24 + s * 0.08), _b.set(c, -0.8, -s), 0.9); f.reach(1, _a.set(at.x + s * 0.24 + c * 0.08, py + 1.05 * k, at.z + c * 0.24 - s * 0.08), _b.set(-c, -0.8, s), 0.9); }
      } else {
        const pose = poseOf(p) || (p.lost ? SITS : POSES.lie), breath = Math.sin(w.t * (p.breath / 60) * Math.PI * 2);
        f.strike({ ...pose, spine: [pose.spine[0] + breath * 0.022 + cold, pose.spine[1], pose.spine[2]] }, at.x, py, at.z, _q.setFromAxisAngle(UP, f.turn), { k: ease(1 - f.stood) });
        if (p.loud && !p.treated && !near) f.reach(0, waveTarget(_a, { rig: f.rig, x: at.x, z: at.z }, py - 0.75 * k, w.t, 0), waveElbow(_b, f, 0), 1);
      }
      // (someone lying without an answer looks at nobody)
      f.look(dt, p.answers && p.pose !== 'lie' ? (near ? _a.set(person.position.x, py + 1.4, person.position.z) : C?.at ? _a.set(C.at.x, py + 1.4, C.at.z) : null) : null, 0.8);
      if (f.wrap > 0.02 && p.id !== 'arm') {
        const lying = p.pose === 'lie', m = lying ? F.lie : F.sit, up = f.stood > 0.5;
        m.visible = true;
        m.scale.set(k * (up ? 0.8 : 1), Math.max(0.05, ease(f.wrap)) * k * (up ? 1.25 : 1), k * (up ? 0.8 : 1)); m.position.set(at.x, py + (up ? 0.72 * k : 0.02), at.z); m.quaternion.setFromAxisAngle(UP, f.turn);
      }
    });
  },
  /** The card of the one looked at, what stands over each head, the panel */
  signs(run, cam, dt) {
    const w = run.tri, g = run.state.game, K = w.card, N = g.beside, on = live(run), p = N?.p, look = on && N?.does === 'look' && p.seen > 0;
    K.root.hidden = !look;
    if (look) {
      const n = linesOf(p), title = t(p.sunk ? 'He was walking a moment ago' : 'How is he?');
      if (K.title.textContent !== title) K.title.textContent = title;
      const says = [p.walks ? 'yes' : 'no', `${p.breath}/min`, p.pulse === 2 ? 'strong' : p.pulse ? 'weak' : 'none', p.answers ? 'yes' : 'no'], bad = [!p.walks, p.breath > 30 || p.breath < 1, !p.pulse, !p.answers];
      K.lines.forEach((l, i) => {
        const shown = i < n || (p.walks && i === 0 && n > 0);
        l.r.className = `tri-line${shown ? ` is-on ${bad[i] ? (i ? 'is-bad' : '') : 'is-ok'}` : ''}`;
        const text = shown ? (i === 1 ? says[i] : t(says[i])) : '…', sig = `${text}${shown}`;
        if (l.sig !== sig) { l.sig = sig; l.v.textContent = text; if (shown && i === 1) { l.lung = el('span', 'tri-lung'); l.v.prepend(l.lung); } }
        if (i === 1 && shown && l.lung) l.lung.style.transform = `scale(${(1 + 0.5 * Math.sin(w.t * (p.breath / 60) * Math.PI * 2)).toFixed(2)})`;
      });
      K.bar.style.transform = `scaleX(${clamp(p.seen / RULES.rows[p.walks ? 0 : 3], 0, 1).toFixed(3)})`;
      K.tags.style.opacity = n ? 1 : 0.35;
    }
    w.says -= dt;
    if (w.says <= 0) { w.says = 3.4; const loud = g.people.map((q, i) => i).filter((i) => { const q = g.people[i]; return !q.away && !q.aboard && !(q.sunk && !q.answers) && SAYS[q.id] && (q.found || q.lost) && Math.hypot(q.at.x - g.x, q.at.z - g.z) < (q.loud ? 40 : 6); }); const i = loud[Math.floor(hash(Math.floor(w.t * 3)) * loud.length)]; w.sayer = i ?? -1; w.line = i === undefined ? '' : t(SAYS[g.people[i].id][Math.floor(w.t) % SAYS[g.people[i].id].length]); }
    // (from the nearest to the farthest: what would lie over a nearer one moves up, or fades and says nothing)
    const taken = [], order = g.people.map((q, i) => ({ q, i, far: Math.hypot(q.at.x - g.x, q.at.z - g.z) })).sort((a, b) => a.far - b.far);
    order.forEach(({ q, i, far }) => {
      const C = w.chips[i], h = q.pose === 'stand' || (q.lost && q.tag) ? 2.05 : q.pose === 'lie' ? 0.75 : 1.3;
      _a.set(q.at.x, groundHeight(q.at.x, q.at.z) + h, q.at.z);
      const vis = on && !q.aboard && (q.found || far < 12) && far < 60 && onScreen(_a, cam, 0.98);
      C.n.hidden = !vis;
      if (!vis) return;
      const X = ((_a.x + 1) / 2) * innerWidth; let Y = ((1 - _a.y) / 2) * innerHeight, wide = w.sayer === i && w.says < 3 ? 95 : 24, hid = false;
      const hits = (o) => Math.abs(o.x - X) < (o.w + wide) && Y - 40 < o.y && o.y - o.h < Y;
      for (let n = 0; n < 3; n++) { const o = taken.find(hits); if (!o) break; if (wide > 24) { wide = 24; continue; } Y = o.y - o.h - 4; }
      if (taken.some(hits) || ((1 - _a.y) / 2) * innerHeight - Y > 70) hid = true;
      const quiet = (w.sayer === i && wide <= 24) || (w.near > 0.3 && w.side?.id !== q.id);
      taken.push({ x: X, y: Y, w: wide, h: wide > 24 ? 66 : 38 });
      C.n.style.transform = `translate(${X.toFixed(1)}px, ${Y.toFixed(1)}px) translate(-50%, -100%)`;
      C.n.style.opacity = hid ? 0 : w.near > 0.3 && w.side?.id !== q.id ? 0.35 : far > 26 ? 0.7 : 1;
      const say = w.sayer === i && w.says < 3 && !quiet && !hid ? w.line : '';
      if (C.said !== say) { C.said = say; C.say.textContent = say; }
      const mark = q.tag ? (q.treated ? '✓' : '') : q.sunk ? '!' : '?', sig = `${q.tag}${mark}`;
      if (C.sig !== sig) { C.sig = sig; C.n.dataset.tag = q.tag || ''; C.b.textContent = mark; }
      const hold = N?.p === q && (N.does === 'treat' || N.does === 'load') && g.hold > 0;
      C.fill.style.transform = `scaleX(${(hold ? g.hold : q.state / 100).toFixed(3)})`; C.fill.style.background = hold ? '#ffc83d' : '';
      C.bar.style.display = q.tag ? '' : 'none';
      C.n.classList.toggle('is-low', !hold && q.state < 40);
    });
    const next = g.cars.find((c) => !c.left), here = carHere(g), wait = next ? next.at - g.t : 0, before = next ? next.at - (RULES.cars[g.cars.indexOf(next) - 1] || 0) : 1, worst = waiting(g).sort((a, b) => a.state - b.state)[0];
    w.hud.update(dt, { points: Math.max(0, fieldPoints(g)), mult: multOf(g), rows: {
      car: { hidden: !next, f: here ? here.load.length / RULES.seats : 1 - wait / before, text: here ? `${here.load.length}/${RULES.seats}` : `${Math.max(0, Math.ceil(wait))} s`, colour: here ? '#4ade80' : '#5fb4ff' },
      worst: { hidden: !worst, f: (worst?.state || 0) / 100, text: worst ? `${Math.round(worst.state)} %` : '', low: (worst?.state || 100) < 35 }
    } });
  }
};
export const TRIAGE_FEATURES = { triage };
