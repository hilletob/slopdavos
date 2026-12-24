import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { painted } from './missions-props.js';
import { VEHICLES } from './missions-kit.js';
import { CameraShake } from './missions-fx.js';
import { createPv5Mesh, createPv5Wheels, lampCode } from './kia-pv5.js';
import { PV5_KINDS, pv5Drive } from './kia-pv5-shape.js';
import { routePoint } from './missions-data-work.js';
import { multiplier } from './missions-data-snowwork.js';
import { POST_GAME, ROUND_WAY, TRAYS, createPost, letterS, nextBox, roundClock, sortInto, stepRound, trayName, useKey } from './missions-data-post.js';
import { BONES as B, Cast, OUTFITS, boxOf, neckRing, part, shell, waveElbow, waveTarget } from './mission-people.js';
import { rescueHud, styleOnce } from './missions-blaulicht.js';
import { Badges, chime, handBar, live, tone } from './police-kit.js';
import { createDog } from './police-dog.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { el } from './dom.js';

// js/missions-post.js
// The runtime of the postman's round (js/missions-data-post.js has the rules; js/missions.js takes POST_FEATURES into its
// FEATURES). The player's car is driven through js/missions-work.js workVehicle, which wears the vehicle registered here:
//   postVan     the Post's yellow delivery van: the traffic's Kia PV5 Cargo (js/kia-pv5.js) painted yellow with a black
//               POST band on its sides, the player's brake and indicator lights on it
//   postRound   the eight post boxes with their collection times; the postman who walks over from the sliding door and
//               opens them; the sorting desk on the page, a letter and three trays; the dog at the Richtstattweg and its biscuits;
//               the people with a last letter; the marks on the road where the door should stand

const vertexMat = (o = {}) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, ...o });
const boxAt = (w, h, l, hex, x, y, z) => painted(new THREE.BoxGeometry(w, h, l), hex).translate(x, y, z);
const POST_YELLOW = 0xffcc00;

// =====================================================================================================================
// The van
function bandTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = '#16181b'; x.fillRect(0, 18, 512, 60);
  x.fillStyle = '#ffcc00'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '900 52px system-ui, sans-serif'; x.fillText('POST', 256, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function buildPostVan() {
  const g = new THREE.Group();
  g.name = 'PostVan';
  const spec = PV5_KINDS.pv5cargo, one = (mesh) => { mesh.setMatrixAt(0, new THREE.Matrix4()); mesh.castShadow = true; mesh.frustumCulled = false; return mesh; };
  const body = one(createPv5Mesh('pv5cargo', 'near', 1)), { paintColor, carState } = body.geometry.attributes;
  new THREE.Color(POST_YELLOW).toArray(paintColor.array);
  g.add(body);
  // the black band with the lettering along both closed sides (flat panels just off the body, leaning in with it)
  const bandMat = new THREE.MeshStandardNodeMaterial({ map: bandTexture(), transparent: true, alphaTest: 0.05, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const side of [-1, 1]) g.add(new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.3).rotateY(side * Math.PI / 2).rotateZ(side * 0.1).translate(side * 0.893, 1.36, -1.06), bandMat));
  // the wheels (YXZ: the spin about the axle, then the steer)
  const R = spec.wheelRadius, wheels = [];
  for (const side of [-1, 1]) for (const z of spec.axles) {
    const w = one(createPv5Wheels(side, 1));
    w.rotation.order = 'YXZ';
    w.position.set(side * spec.wheelX, R, z);
    g.add(w);
    wheels.push({ mesh: w, r: R, front: z > 0 });
  }
  return {
    group: g, wheels,
    // (the PV5's own drive with a little less punch: a loaded delivery van)
    drive: { ...pv5Drive('pv5cargo'), speed: 30, acceleration: 4.8 },
    dims: { halfW: spec.halfWidth, halfL: spec.zFront, top: 1.95, mass: 2600 }, chase: [7.8, 2.1], label: 'Post van', lightSpec: spec,
    // (the player car's lamps on the body)
    pose(group, car) {
      const s = car.carState?.value, l = car.lampState?.value, a = carState.array;
      if (!s) return;
      const next = [s.x, s.y, s.z, lampCode((l?.x ?? 1) > 0.5, l?.y > 0.5, s.w > 0.5)];
      if (next.some((v, i) => v !== a[i])) { a.set(next); carState.needsUpdate = true; }
    }
  };
}
VEHICLES.postVan = buildPostVan;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (k) => k * k * (3 - 2 * k);
const UP = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const flat = (list) => { const g = mergeGeometries(list.map((q) => (q.index ? q.toNonIndexed() : q))); for (const q of list) q.dispose(); return g; };

// The postman: a yellow and grey jacket, the cap
OUTFITS.postie = { top: 0xf2c200, top2: 0x3b4046, split: 1.18, hem: 0.88, puff: 0.014, legs: 0x2b3036, shoes: 0x17181b, band: 0xe3e8ec, bands: [1.165, 1.195, 9, 9], gear: (h) => [neckRing(h, 0x3b4046), part(shell({ ...h, ry: h.ry + 0.012 }, 0.014, (a) => 1.5 - 0.1 * Math.max(0, Math.sin(a))), 0x2b3036, B.HEAD), part(boxOf(0.16, 0.012, 0.1, 0, h.y + 0.045, h.z + h.rz + 0.03, 0.16), 0x2b3036, B.HEAD)] };

// =====================================================================================================================
// The post boxes
/** The plate on the door: "Leerung" and the box's collection times (the boxes' own language: German) */
function plateTexture(times) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#f7f7f2'; x.fillRect(0, 0, 256, 128);
  x.strokeStyle = '#16181b'; x.lineWidth = 6; x.strokeRect(3, 3, 250, 122);
  x.fillStyle = '#16181b'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '800 30px system-ui, sans-serif'; x.fillText('Leerung', 128, 32);
  const lines = times.split(' · ');
  lines.forEach((l, i) => { x.font = `700 ${lines.length > 1 ? 28 : 34}px system-ui, sans-serif`; x.fillText(l, 128, lines.length > 1 ? 70 + i * 32 : 84); });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A post horn (a simplified one: the coiled tube, the bell, the mouthpiece) in the x-y plane, facing +z */
function hornGeometry(hex) {
  return mergeGeometries([
    painted(new THREE.TorusGeometry(0.06, 0.011, 6, 24, Math.PI * 1.6), hex).rotateZ(0.5),
    painted(new THREE.ConeGeometry(0.035, 0.07, 12, 1, true), hex).rotateZ(Math.PI / 2).translate(-0.085, 0.03, 0),
    painted(new THREE.CylinderGeometry(0.007, 0.007, 0.05, 6), hex).rotateZ(Math.PI / 2).translate(0.07, -0.045, 0)
  ].map((p) => (p.index ? p.toNonIndexed() : p)));
}

// The box's measures: the pillar to 0.88 m, the body 0.5 wide, 0.66 high, 0.34 deep under a rounded, slightly raked roof
const BOX = { w: 0.5, h: 0.66, d: 0.34, foot: 0.88 };
function buildBoxStatic() {
  const { w, h, d, foot } = BOX, top = foot + h, yellow = POST_YELLOW, edge = 0xd9a800, grey = 0x5d6369, dark = 0x17191c, parts = [];
  // the body's outline from the side, drawn out over its width: straight up, over the round front edge, down to the back
  const s = new THREE.Shape(); s.moveTo(-d / 2, 0.02); s.lineTo(d / 2 - 0.02, 0.02); s.quadraticCurveTo(d / 2, 0.02, d / 2, 0.05); s.lineTo(d / 2, h - 0.1); s.quadraticCurveTo(d / 2, h, d / 2 - 0.12, h + 0.035); s.lineTo(-d / 2 + 0.03, h + 0.055); s.quadraticCurveTo(-d / 2, h + 0.055, -d / 2, h + 0.02); s.closePath();
  const body = new THREE.ExtrudeGeometry(s, { depth: w - 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 2, curveSegments: 8 }).rotateY(-Math.PI / 2).translate(w / 2 - 0.015, foot, 0);
  parts.push(painted(body, yellow));
  parts.push(boxAt(0.1, foot + 0.05, 0.06, grey, 0, foot / 2, -0.08), boxAt(0.3, 0.02, 0.24, grey, 0, 0.012, -0.08), boxAt(w * 0.7, 0.03, d * 0.7, grey, 0, foot + 0.012, 0));
  // the slot under its hood, the door's seams, the lock
  parts.push(boxAt(0.36, 0.014, 0.05, edge, 0, top - 0.105, d / 2 + 0.018), boxAt(0.34, 0.034, 0.008, dark, 0, top - 0.135, d / 2 + 0.003), boxAt(0.36, 0.006, 0.02, edge, 0, top - 0.158, d / 2 + 0.008));
  parts.push(boxAt(w - 0.03, 0.007, 0.006, dark, 0, foot + 0.42, d / 2 + 0.001));
  for (const sd of [-1, 1]) parts.push(hornGeometry(dark).scale(1.25, 1.25, 1.25).rotateY(sd * Math.PI / 2).translate(sd * (w / 2 + 0.014), foot + 0.36, 0));
  return flat(parts);
}
/** The word on the front, over the slot */
function frontTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#17191c'; x.font = '900 40px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('POST', 128, 34);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}

// =====================================================================================================================
// The sorting desk: a letter, three trays
const CSS = `
.pb-desk { position: fixed; left: 50%; bottom: calc(40px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); z-index: 41; width: 560px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; touch-action: none; user-select: none; -webkit-user-select: none; } .pb-desk[hidden] { display: none; }
.pb-stage { grid-column: 1 / -1; position: relative; height: 172px; } .pb-card { position: absolute; left: 50%; top: 0; width: 292px; height: 156px; margin-left: -146px; box-sizing: border-box; padding: 58px 16px 0 104px; border-radius: 4px; color: #1d2430; box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45); font: 500 14px/1.28 system-ui, sans-serif; will-change: transform; }
.pb-card b { display: block; margin-top: 3px; font-size: 20px; font-weight: 800; white-space: nowrap; } .pb-card.is-hand { font-family: 'Bradley Hand', 'Segoe Print', 'Noteworthy', 'Comic Sans MS', cursive; font-size: 16px; line-height: 1.15; } .pb-card.is-hand b { font-size: 21px; font-weight: 700; }
.pb-card i { position: absolute; right: 10px; top: 9px; width: 34px; height: 42px; background: #d6402f; outline: 2px dashed rgba(255, 255, 255, 0.9); outline-offset: -3px; } .pb-card u { position: absolute; right: 26px; top: 14px; width: 54px; height: 34px; border: 2px solid rgba(40, 50, 70, 0.45); border-radius: 50%; }
.pb-time { position: absolute; left: 50%; bottom: 0; width: 292px; height: 6px; margin-left: -146px; border-radius: 4px; background: rgba(0, 0, 0, 0.35); overflow: hidden; } .pb-time > span { display: block; height: 100%; background: #ffc83d; transform-origin: left; }
.pb-tray { padding: 11px 8px 12px; border-radius: 12px; border: 2px solid rgba(255, 255, 255, 0.22); background: rgba(14, 19, 27, 0.85); color: #fff; text-align: center; font: 800 18px/1.1 system-ui, sans-serif; cursor: pointer; } .pb-tray kbd { display: inline-block; margin-right: 8px; padding: 3px 7px; border-radius: 5px; background: rgba(255, 255, 255, 0.18); font: 700 13px/1 ui-monospace, monospace; } .touch-enabled .pb-tray kbd { display: none; }
.pb-tray small { display: block; margin-top: 4px; font: 600 11.5px/1.2 system-ui, sans-serif; opacity: 0.72; } .pb-tray.is-right { border-color: #4ade80; background: #15643c; } .pb-tray.is-wrong { border-color: #f87171; background: #7d2119; } .pb-tray.is-want { border-color: #ffc83d; }
@media (max-width: 820px), (max-height: 520px) { .pb-desk { width: 400px; gap: 7px; bottom: calc(8px + env(safe-area-inset-bottom, 0px)); } .pb-stage { height: 116px; } .pb-card { width: 224px; height: 106px; margin-left: -112px; padding: 34px 8px 0 66px; font-size: 11.5px; } .pb-card b { font-size: 16px; } .pb-card.is-hand { font-size: 13px; } .pb-card.is-hand b { font-size: 17px; } .pb-card i { width: 24px; height: 30px; } .pb-card u { width: 40px; height: 24px; right: 18px; } .pb-time { width: 224px; margin-left: -112px; height: 5px; } .pb-tray { padding: 9px 4px; font-size: 14px; } .pb-tray small { display: none; } }
@media (max-width: 420px) { .pb-desk { width: calc(100vw - 16px); } }
`;
const PAPER = ['#fbfaf4', '#f3efe2', '#e6eef6', '#f7f3e0', '#fbe3e6'];
const KEYS = { KeyA: 0, ArrowLeft: 0, KeyW: 1, ArrowUp: 1, KeyD: 2, ArrowRight: 2 };
function buildDesk(run, choose) {
  styleOnce('post-desk-css', CSS);
  const root = el('div', 'pb-desk'), stage = el('div', 'pb-stage'), card = el('div', 'pb-card'), who = el('span'), street = el('span'), place = el('b'), stamp = el('i'), mark = el('u'), time = el('div', 'pb-time'), bar = el('span');
  who.style.display = street.style.display = 'block'; card.append(stamp, mark, who, street, place); time.append(bar); stage.append(card, time); root.append(stage);
  const hints = ['7260 – 7278, 7494', '1000 – 9658', 'DE, AT, IT, FR …'], trays = TRAYS.map((id, k) => { const b = el('div', 'pb-tray'), name = el('span', null, t(trayName(id))); b.append(el('kbd', null, 'AWD'[k]), name, el('small', null, hints[k])); b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); choose(k); }); root.append(b); return b; });
  root.hidden = true; document.body.append(root); run.cleanups.push(() => root.remove());
  let shown = null; const lit = [0, 0, 0], kind = ['', '', ''];
  return {
    light(k, how, s = 0.5) { lit[k] = s; kind[k] = how; },
    update(g, dt) {
      const s = g.sort; if (root.hidden !== !s) root.hidden = !s;
      trays.forEach((b, k) => { if (lit[k] > 0) lit[k] -= dt; const c = `pb-tray${lit[k] > 0 ? ` ${kind[k]}` : ''}`; if (b.className !== c) b.className = c; });
      if (!s) { shown = null; return; }
      const l = s.box.hand[s.i]; card.hidden = !l; if (!l) return;
      if (l !== shown) { shown = l; who.textContent = l.who; street.textContent = l.street; place.textContent = l.place; card.style.background = PAPER[l.tint]; stamp.style.background = l.stamp ? '#d6402f' : '#2f62ae'; card.classList.toggle('is-hand', l.hand); }
      const k = s.fly > 0 ? 1 - s.fly / POST_GAME.flyS : 0, inn = s.t === 0 && s.hold > 0 && !k ? clamp(s.hold / 0.2, 0, 1) : 0, dx = s.fly > 0 ? (s.tray - 1) * 190 * ease(k) : 0, dy = ease(k) * 120 - inn * 60;
      card.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${((s.fly > 0 ? (s.tray - 1) * 12 * k : 0) + (l.tint - 2) * 0.7).toFixed(2)}deg) scale(${(1 - 0.55 * k).toFixed(3)})`; card.style.opacity = String((1 - inn) * (1 - 0.5 * k));
      bar.style.transform = `scaleX(${clamp(1 - s.t / letterS(s.box.i), 0, 1).toFixed(3)})`;
    }
  };
}

// =====================================================================================================================
const walkGround = (_o, x, z) => groundHeight(x, z) + 0.02;
const postRound = {
  setup(run) {
    const cm = run.hooks.controllerManager, first = createPost(1), phone = QUALITY.mobile;
    const staticGeo = buildBoxStatic(), staticMat = vertexMat({ roughness: 0.42 }), W = BOX.w - 0.035;
    const doorGeo = flat([boxAt(W, 0.38, 0.018, POST_YELLOW, W / 2, 0, 0.009), boxAt(0.022, 0.05, 0.02, 0x17191c, W - 0.05, 0.02, 0.022), boxAt(W, 0.006, 0.02, 0xd9a800, W / 2, 0.187, 0.01)]), plateGeo = new THREE.PlaneGeometry(0.33, 0.165).translate(W / 2 - 0.02, -0.03, 0.0195), frontMat = new THREE.MeshStandardNodeMaterial({ map: frontTexture(), transparent: true, alphaTest: 0.3, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
    const inside = boxAt(W - 0.03, 0.35, 0.01, 0x24272b, 0, BOX.foot + 0.225, BOX.d / 2 + 0.002);
    const w = run.work = { t: 0, shake: new CameraShake(), view: 0, k: 0, eye: new THREE.Vector3(), aim: new THREE.Vector3(), bark: 0, flying: [], down: false };
    w.boxes = first.boxes.map((b) => {
      const y = cm.getGroundHeight(b.x, b.z, 'person'), root = new THREE.Group(); root.name = `PostBox ${b.where}`; root.position.set(b.x, y, b.z); root.rotation.y = b.yaw;
      const body = new THREE.Mesh(staticGeo, staticMat), back = new THREE.Mesh(inside, staticMat), front = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.075).translate(0, BOX.foot + BOX.h - 0.215, BOX.d / 2 + 0.004), frontMat); body.castShadow = body.receiveShadow = true; root.add(body, back, front);
      const door = new THREE.Group(); door.position.set(-W / 2, BOX.foot + 0.225, BOX.d / 2 + 0.004); const panel = new THREE.Mesh(doorGeo, staticMat), plate = new THREE.Mesh(plateGeo, new THREE.MeshStandardNodeMaterial({ map: plateTexture(b.times), roughness: 0.5 })); panel.castShadow = true; door.add(panel, plate); root.add(door);
      run.group.add(root);
      // (where beside the way the van's door should stand)
      let best = 1e9, s0 = 0; for (let s = 0; s < ROUND_WAY.length; s += 1) { const p = routePoint(ROUND_WAY, s, 0), d = Math.hypot(p.x - b.x, p.z - b.z); if (d < best) { best = d; s0 = s; } }
      const p = routePoint(ROUND_WAY, s0, 0), side = Math.sign((b.x - p.x) * p.tz - (b.z - p.z) * p.tx) || 1, q = routePoint(ROUND_WAY, s0, side * 1.35);
      return { root, door, y, open: 0, mark: { x: q.x, z: q.z, yaw: p.heading } };
    });
    const strip = (len, wide, hex, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, len).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.renderOrder = 3; return m; };
    w.mark = new THREE.Group(); w.markIn = strip(POST_GAME.perfect * 2, 0.7, 0x4ade80, 0.6); w.markOut = strip(POST_GAME.good * 2, 0.7, 0xffc83d, 0.35); w.mark.add(w.markOut, w.markIn); run.group.add(w.mark);
    w.door = strip(0.16, 0.9, 0x9fc7ff, 0.95); run.group.add(w.door);
    // the people, the dog, its biscuit; the letters in the air
    w.cast = new Cast(run, 1 + first.people.length);
    w.postman = w.cast.add({ model: 'm02', outfit: 'postie', seed: 0.42 });
    w.late = first.people.map((q, i) => w.cast.add({ model: phone ? null : ['f01', 'm04', 'f04'][i], outfit: 'own', seed: 0.2 + i * 0.27, female: !phone && i !== 1 }));
    w.dog = createDog({ harness: false, coat: 0x6b3f1e, saddle: 0x15120f, pale: 0xe9e2d6 }); w.dog.group.scale.setScalar(0.86); run.group.add(w.dog.group);
    w.biscuit = new THREE.Mesh(flat([painted(new THREE.CapsuleGeometry(0.022, 0.09, 4, 8).rotateZ(Math.PI / 2), 0xc98d45), ...[1, -1].flatMap((s) => [1, -1].map((u) => painted(new THREE.SphereGeometry(0.03, 8, 6).translate(s * 0.065, u * 0.022, 0), 0xc98d45)))]), vertexMat({ roughness: 0.8 })); w.biscuit.visible = false; run.group.add(w.biscuit);
    const paper = new THREE.MeshStandardNodeMaterial({ color: 0xfaf8f0, roughness: 0.7, side: THREE.DoubleSide }), letterGeo = new THREE.BoxGeometry(0.23, 0.003, 0.15);
    w.sheets = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(letterGeo, paper); m.visible = false; m.castShadow = true; run.group.add(m); return m; });
    w.inHand = first.people.map(() => { const m = new THREE.Mesh(letterGeo, paper); m.visible = false; run.group.add(m); return m; });
    w.desk = buildDesk(run, (k) => postRound.tray(run, k)); w.bar = handBar(run); w.badges = new Badges(run);
    w.hud = rescueHud(run, [{ id: 'clock', label: 'Noon dispatch', colour: '#ffc83d' }, { id: 'boxes', label: 'Post boxes', colour: '#ffd84a' }]);
    const S = () => run.state?.game, sorting = () => live(run) && !!S()?.sort, atBox = () => live(run) && !!S()?.at && !S().sort;
    run.actions([
      { id: 'post-open', kind: 'hold', primary: true, label: 'Open the box', touchLabel: 'Open', icon: 'i-hand', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', when: atBox, run: (on) => postRound.use(run, on) },
      ...['left', 'up', 'right'].map((pad, k) => ({ id: `post-tray${k}`, label: TRAYS[k] === 'davos' ? 'Davos' : TRAYS[k] === 'swiss' ? 'Switzerland' : 'Abroad', icon: 'i-hand', keys: [['KeyA', 'KeyW', 'KeyD'][k]], kbd: ['AWD'[k]], keyboard: false, hint: false, touch: false, pad, when: sorting, run: () => postRound.tray(run, k) }))
    ], { replace: false });
    run.listen(window, 'keyup', (e) => { if (e.code === 'Space') postRound.use(run, false); }, { capture: true });
    run.listen(window, 'blur', () => postRound.use(run, false));
  },
  /** (the trays have the driving keys: the game's own are away while one sorts) */
  ownControls(run) { return !!run.state?.game?.sort; },
  reset(run) {
    const w = run.work;
    for (const b of w.boxes) { b.open = 0; b.door.rotation.y = 0; }
    w.view = 0; w.walk = null; w.postman.shown = false; w.flying.length = 0; w.down = false; w.sheets.forEach((m) => { m.visible = false; }); w.dogAt = null; w.spot = null;
    w.hud.clear(); w.hud.root.hidden = false; w.badges.hide(); w.bar.hide(); w.seen = [];
    run.hooks.cameraSystem.orbitYawOffset = 0;
  },
  teardown(run) { run.hooks.cameraSystem.orbitYawOffset = 0; },
  key(run, e) {
    const g = run.state?.game; if (run.phase === 'intro' || !g || !live(run)) return;
    const take = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (g.sort && e.code in KEYS) { take(); if (!e.repeat) postRound.tray(run, KEYS[e.code]); } else if (g.sort && (e.code === 'KeyS' || e.code === 'Space' || e.code === 'ArrowDown')) take();
    else if (e.code === 'Space' && g.at) { take(); if (!e.repeat) postRound.use(run, true); } // (Space stays the handbrake elsewhere)
  },
  use(run, on) { const w = run.work, g = run.state?.game; if (!g || (on && !live(run)) || (!on && !w.down)) return; w.down = on; useKey(g, on); },
  tray(run, k) { const g = run.state?.game; if (g?.sort && live(run)) sortInto(g, k); },
  update(run, ctx, dt, cm) {
    const w = run.work, g = run.state.game, car = cm.entities.car, h = car.heading, v = car.speed || 0;
    w.t += dt;
    if (run.phase === 'running' && ctx.mode === 'car') {
      if (g.sort) { car.speed = 0; car.vx = car.vz = 0; for (const k of ['forward', 'backward', 'left', 'right']) cm.keys[k] = 0; }
      const van = w.van ||= {}; Object.assign(van, { x: car.position.x, z: car.position.z, heading: h, speed: g.sort ? 0 : v, vx: Math.sin(h) * v + (car.vx || 0), vz: Math.cos(h) * v + (car.vz || 0) });
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) stepRound(g, van, Math.min(left, 1 / 60));
      for (const e of g.events) postRound.event(run, e, car);
      g.events.length = 0;
    }
    if (g.at && !g.at.done && (!w.walk || (w.walk.box !== g.at.i))) w.walk = { box: g.at.i, back: false, set: false }; else if (g.at && w.walk?.back && !g.at.done) w.walk.back = false;
    const mode = g.sort ? 2 : g.at ? 1 : 0; if (mode !== w.mode) { w.mode = mode; run.hooks.actions?.notify(); }
    w.desk.update(g, dt);
    const D = POST_GAME.dog, d = g.dog, P = (m) => (m - 1.5) / (D.longest - 1.5);
    if (d.charge >= 0) w.bar.show({ label: 'Let go: how far the biscuit flies', band: [P(D.near[0]), P(D.near[1])], at: d.charge / D.chargeS, done: d.biscuits / D.biscuits }); else w.bar.hide();
    const share = clamp(g.t / POST_GAME.limitS, 0, 1);
    w.hud.update(dt, { points: g.points, mult: multiplier(g.streak), rows: { clock: { f: 1 - share, text: roundClock(g.t), low: share > 0.88, colour: share > 0.88 ? '#f87171' : '#ffc83d' }, boxes: { f: g.emptied / g.boxes.length, text: `${g.emptied}/${g.boxes.length}` } } });
  },
  event(run, e, car) {
    const w = run.work, H = w.hud, g = run.state.game;
    if (e.kind === 'stop') { H.flash(e.grade === 2 ? msg('Door to door! +{n}', 'Tür an Tür! +{n}', { n: e.got }) : e.grade ? msg('Good stop +{n}', 'Guter Halt +{n}', { n: e.got }) : msg('A few steps to walk +{n}', 'Ein paar Schritte zu gehen +{n}', { n: e.got }), e.grade === 2 ? 'is-gold' : e.grade ? 'is-good' : '', 1.4); if (e.grade === 2) chime(run); } else if (e.kind === 'open') { run.audio?.thump?.(0.16); } else if (e.kind === 'right') { w.desk.light(e.k, 'is-right', 0.3); tone(run, [[700 + 60 * Math.min(8, g.streak.level * 2), 0, 0.05]], { level: 0.05 }); postRound.toss(run, car); } else if (e.kind === 'wrong') { w.desk.light(e.k, 'is-wrong', 0.75); if (e.want >= 0) w.desk.light(e.want, 'is-want', 0.75); chime(run, false); } else if (e.kind === 'wish') { H.flash(msg('To the Christkind: it gets an answer +{n}', 'Ans Christkind: Das bekommt Antwort +{n}', { n: e.got }), 'is-gold', 2.2); chime(run); postRound.toss(run, car); } else if (e.kind === 'slow') { H.flash('Too slow: the letter goes unsorted', 'is-bad', 1.1); tone(run, [[300, 0, 0.1]], { level: 0.05 }); } else if (e.kind === 'shut') { H.flash(msg('Emptied: {n} of 8', 'Geleert: {n} von 8', { n: e.n }), 'is-good', 1.5); run.audio?.thump?.(0.22); if (w.walk) w.walk.back = true; } else if (e.kind === 'away') H.flash('Driven off in the middle of it', 'is-bad', 1.6);
    else if (e.kind === 'leftOut') H.flash('A post box left out', 'is-bad', 1.8);
    else if (e.kind === 'crash') { H.flash(msg('Collision! −{n}', 'Kollision! −{n}', { n: e.cost }), 'is-bad', 1.8); run.audio?.thump?.(0.8); w.shake.kick(0.025, { seconds: 0.5 }); } else if (e.kind === 'biscuit') tone(run, [[500, 0, 0.12, 900]], { level: 0.04 });
    else if (e.kind === 'dogOff') { H.flash(msg('Fetch! The box is free +{n}', 'Hol\'s! Der Kasten ist frei +{n}', { n: e.got }), 'is-gold', 2); chime(run); } else if (e.kind === 'dogBack') H.flash(e.short ? 'Too short: gone in a bite, and back it is' : 'Too far: it lost sight of it', 'is-bad', 1.8);
    else if (e.kind === 'dogFriend') H.flash('It has made up its mind: you are a friend', 'is-good', 2.2);
    else if (e.kind === 'late') { H.flash(g.people[e.i].kind === 'runs' ? 'Behind you: "Wait, one more letter!"' : 'Somebody waves with a letter', 'is-gold', 2.2); tone(run, [[880, 0, 0.09], [1180, 0.1, 0.12]], { level: 0.06 }); } else if (e.kind === 'lateIn') { H.flash(msg('"You are an angel!" +{n}', '«Du bist ein Schatz!» +{n}', { n: e.got }), 'is-gold', 2); chime(run); } else if (e.kind === 'missedLate') H.flash('The letter waits until tomorrow', '', 1.4);
    else if (e.kind === 'done') { H.flash(msg('In time for the noon dispatch +{n}', 'Rechtzeitig zum Mittagsversand +{n}', { n: e.got }), 'is-gold', 2.4); chime(run); }
  },
  /** A letter out of the postman's hand into the van */
  toss(run, car) { const w = run.work, m = w.sheets.find((q) => !q.visible); if (!m || !w.postman.shown) return; const a = w.postman.palm(1, new THREE.Vector3()), side = Math.sign((a.x - car.position.x) * Math.cos(car.heading) - (a.z - car.position.z) * Math.sin(car.heading)) || 1, b = new THREE.Vector3(side * 0.7, 1.15, 0.3).applyAxisAngle(UP, car.heading).add(car.position); m.visible = true; w.flying.push({ m, a, b, t: 0, spin: 4 + 6 * Math.random() }); },
  people(run, dt, car) {
    const w = run.work, g = run.state.game, P = w.postman, W = w.walk, vx = car.position.x, vz = car.position.z;
    // the postman: from the sliding door to the box, at it, and back
    if (W) {
      const b = g.boxes[W.box], r = w.boxes[W.box], fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), side = Math.sign((b.x - vx) * Math.cos(car.heading) - (b.z - vz) * Math.sin(car.heading)) || 1, door = _c.set(side * 1.15, 0, POST_GAME.door).applyAxisAngle(UP, car.heading), dx = vx + door.x, dz = vz + door.z;
      if (!W.set) { W.set = true; P.place(dx, dz, Math.atan2(b.x - dx, b.z - dz), walkGround); P.shown = true; }
      const guard = W.box === POST_GAME.dog.box && g.dog.state === 'guards', out = guard ? 3.1 : 0.66, tx = W.back ? dx : b.x + fx * out - fz * (guard ? 0.8 : 0.06), tz = W.back ? dz : b.z + fz * out + fx * (guard ? 0.8 : 0.06), left = P.walk(dt, tx, tz, 3.4, W.back ? Math.atan2(vx - dx, vz - dz) : b.yaw + Math.PI, walkGround), y = groundHeight(P.x, P.z);
      const there = left < 0.25 && !W.back, busy = there && g.sort && g.sort.box === b;
      r.open = clamp(r.open + ((there && !guard && (busy || r.open > 0.5) ? 1 : 0) - r.open) * Math.min(1, dt * 7), 0, 1);
      if (busy) {
        const s = g.sort, k = s.fly > 0 ? Math.sin(Math.PI * (1 - s.fly / POST_GAME.flyS)) : 0, sn = Math.sin(P.rig.yaw), cs = Math.cos(P.rig.yaw);
        // (one hand holds the bundle, the other takes the next from the box and flicks it away)
        P.reach(0, _a.set(P.x + sn * 0.3 + cs * 0.14, y + 1.08, P.z + cs * 0.3 - sn * 0.14), _b.set(cs, -0.8, -sn), 1);
        P.reach(1, _a.set(P.x + sn * (0.42 - 0.2 * k) - cs * (0.08 + 0.42 * k), y + 1.1 + 0.16 * k, P.z + cs * (0.42 - 0.2 * k) + sn * (0.08 + 0.42 * k)), _b.set(-cs, -0.8, sn), 1);
      } else if (guard && there) { const c = g.dog.charge, th = g.dog.throwT > 0 ? 1 - g.dog.throwT / 0.7 : -1, sn = Math.sin(P.rig.yaw), cs = Math.cos(P.rig.yaw), back = c >= 0 ? Math.min(1, c / 0.4) : 0, up = th >= 0 && th < 0.5 ? Math.sin(th * 2 * Math.PI) : 0; if (c >= 0 || up > 0) P.reach(1, _a.set(P.x - sn * 0.25 * back + sn * 0.5 * up - cs * 0.32, y + 1.0 + 0.35 * back + 0.75 * up, P.z - cs * 0.25 * back + cs * 0.5 * up + sn * 0.32), _b.set(-cs, -0.3, sn), 1); }
      P.look(dt, guard ? { x: w.dog.group.position.x, y: y + 0.6, z: w.dog.group.position.z } : null, 0.9);
      if (W.back && (left < 0.35 || Math.abs(car.speed || 0) > 1.5)) { w.walk = null; P.shown = false; }
      if (!W.back && !g.at && Math.abs(car.speed || 0) > 1) { W.back = true; }
    } else P.shown = false;
    w.boxes.forEach((r, i) => { if (!W || W.box !== i) r.open = Math.max(0, r.open - dt * 3); r.door.rotation.y = -1.95 * ease(r.open); });
    // those with a last letter
    g.people.forEach((q, i) => {
      const f = w.late[i], m = w.inHand[i]; f.shown = q.state !== 'home' && (q.far ?? 999) < 140; m.visible = false;
      if (!f.shown) { w.seen[i] = false; return; }
      if (!w.seen[i]) { w.seen[i] = true; f.place(q.x, q.z, q.yaw, walkGround); }
      q.t2 = (q.t2 || 0) + dt; const away = q.state === 'glad' && q.t2 > 6;
      if (away) { const d = Math.hypot(q.hx - q.x, q.hz - q.z), go = Math.min(d, 1.3 * dt); if (d > 0.3) { q.x += ((q.hx - q.x) / d) * go; q.z += ((q.hz - q.z) / d) * go; q.yaw = Math.atan2(q.hx - q.x, q.hz - q.z); } } else if (q.state !== 'runs') q.yaw = Math.atan2(vx - q.x, vz - q.z);
      f.step(dt, q.x, q.z, q.yaw, walkGround);
      const y = groundHeight(q.x, q.z), sn = Math.sin(f.rig.yaw), cs = Math.cos(f.rig.yaw), has = q.state === 'waves' || q.state === 'runs' || q.state === 'hands';
      if (q.state === 'waves' || q.state === 'runs' || (q.state === 'glad' && q.t2 < 3)) f.reach(1, waveTarget(_a, f, y, w.t, 1), waveElbow(_b, f, 1), 1);
      if (q.state === 'hands') { const k = ease(clamp(q.t / 0.5, 0, 1)); f.reach(1, _a.set(q.x + sn * (0.3 + 0.32 * k) - cs * 0.12, y + 1.1 + 0.28 * k, q.z + cs * (0.3 + 0.32 * k) + sn * 0.12), _b.set(-cs, -0.8, sn), 1); q.t2 = 0; }
      if (has) { f.palm(1, _a); m.visible = true; m.position.copy(_a); m.position.y += 0.06; m.rotation.set(1.2, f.rig.yaw, 0.2); }
      f.look(dt, { x: vx, y: y + 1.6, z: vz }, 0.9);
    });
    w.cast.flush();
  },
  dogAndBiscuit(run, dt, cam) {
    const w = run.work, g = run.state.game, d = g.dog, D = POST_GAME.dog, b = g.boxes[D.box], fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), tx = fz, tz = -fx, home = _a.set(b.x + fx * 1.15, 0, b.z + fz * 1.15), near = Math.hypot(cam.position.x - b.x, cam.position.z - b.z) < 110;
    w.dog.group.visible = near; if (!near) { w.biscuit.visible = false; return; }
    const A = w.dogAt ||= { x: home.x, z: home.z, yaw: b.yaw, v: 0 };
    let want = home, face = b.yaw, tail = 0.35, down = false;
    if (d.throwT > 0 || d.state === 'eats' || (w.spot && d.state === 'guards')) { if (d.throwT > 0 && !w.thrown) { w.thrown = true; w.spot = { x: b.x + fx * 2.2 + tx * d.far, z: b.z + fz * 2.2 + tz * d.far, good: d.good, eaten: 0 }; const h = w.postman.palm(1, new THREE.Vector3()); w.from = h; } }
    if (d.throwT <= 0) w.thrown = false;
    const S = w.spot;
    if (S) {
      const k = d.throwT > 0 ? 1 - d.throwT / 0.7 : 1, y = groundHeight(S.x, S.z) + 0.03;
      w.biscuit.visible = S.eaten < 0.8; w.biscuit.position.set(w.from.x + (S.x - w.from.x) * k, w.from.y + (y - w.from.y) * k + Math.sin(Math.PI * k) * 1.5, w.from.z + (S.z - w.from.z) * k); w.biscuit.rotation.set(k * 9, k * 5, 0);
      if (k > 0.35) { want = _b.set(S.x, 0, S.z); tail = 1; }
      if (Math.hypot(A.x - S.x, A.z - S.z) < 0.55) { S.eaten += dt; down = d.state === 'eats' && S.eaten > 0.8; }
      if (S.eaten > (S.good ? 1e9 : 0.8) || d.state === 'friends') w.spot = null;
    }
    if (d.state === 'friends') { want = _b.set(b.x + fx * 0.75 + tx * 1.5, 0, b.z + fz * 0.75 + tz * 1.5); face = b.yaw - 0.7; tail = 0.95; down = Math.hypot(A.x - want.x, A.z - want.z) < 0.3; } else if (d.state === 'guards' && !S) { const P = w.postman; if (P.shown) face = Math.atan2(P.x - A.x, P.z - A.z); }
    const dx = want.x - A.x, dz = want.z - A.z, far = Math.hypot(dx, dz), v = Math.min(far * 4, S ? 6.5 : 3); A.v += (v - A.v) * Math.min(1, dt * 8); if (far > 0.08) { const go = Math.min(far, A.v * dt); A.x += (dx / far) * go; A.z += (dz / far) * go; }
    const yaw = far > 0.3 ? Math.atan2(dx, dz) : S ? A.yaw : face; A.yaw += (yaw - A.yaw - Math.round((yaw - A.yaw) / 6.28318) * 6.28318) * Math.min(1, dt * 9);
    const guard = d.state === 'guards' && !S && g.at === b; w.bark -= dt;
    if (guard && w.bark <= 0) { w.bark = 0.45 + 0.9 * Math.random(); w.barked = 0.16; tone(run, [[430, 0, 0.07, 270], [360, 0.09, 0.08, 210]], { type: 'sawtooth', level: 0.06 }); }
    w.barked = Math.max(0, (w.barked || 0) - dt);
    w.dog.pose(dt, { x: A.x, y: groundHeight(A.x, A.z) + 0.02 + (w.barked > 0 ? 0.035 : 0), z: A.z, yaw: A.yaw, v: far > 0.1 ? A.v : 0, nose: S && far < 0.7 ? 1 : 0, tail, pull: 0, ears: guard ? 1 : 0.5, down, look: 0 });
  },
  after(run, ctx, dt, cm) {
    const w = run.work, g = run.state?.game, cam = ctx.camera, car = cm.entities.car; if (run.disposed || !g || run.phase === 'intro') return;
    dt = Math.min(dt, 0.05);
    postRound.people(run, dt, car); postRound.dogAndBiscuit(run, dt, cam);
    for (const f of w.flying) { f.t += dt / 0.55; const k = Math.min(1, f.t); f.m.position.lerpVectors(f.a, f.b, k); f.m.position.y += Math.sin(Math.PI * k) * 0.45; f.m.rotation.set(f.spin * k, f.spin * 0.6 * k, 0.4); if (k >= 1) f.m.visible = false; }
    w.flying = w.flying.filter((f) => f.t < 1);
    // where the door should stand, and where it is
    const n = nextBox(g), show = live(run) && n && !n.rated && (n.far ?? 99) < 70, M = show && w.boxes[n.i].mark; w.mark.visible = !!show; w.door.visible = !!show && n.far < 22;
    if (show) { const y = cm.getGroundHeight(M.x, M.z, 'car'); w.mark.position.set(M.x, y + 0.06, M.z); w.mark.rotation.y = M.yaw; w.markIn.position.y = 0.012; const side = Math.sign((M.x - car.position.x) * Math.cos(car.heading) - (M.z - car.position.z) * Math.sin(car.heading)) || 1; _a.set(side * 1.35, 0, POST_GAME.door).applyAxisAngle(UP, car.heading).add(car.position); w.door.position.set(_a.x, cm.getGroundHeight(_a.x, _a.z, 'car') + 0.09, _a.z); w.door.rotation.y = car.heading; const off = Math.abs(n.along ?? 9); w.door.material.color.setHex(off < POST_GAME.perfect ? 0x4ade80 : off < POST_GAME.good ? 0xffc83d : 0x9fc7ff); }
    // at the box: from the street's side onto the postman, the box and the van
    const B0 = g.sort?.box || (g.at && g.at.i === POST_GAME.dog.box && g.dog.state !== 'friends' && w.walk ? g.at : null);
    w.view = clamp(w.view + (B0 && live(run) && !car.cockpitShown ? dt / 0.7 : -dt / 0.5), 0, 1);
    if (B0) {
      const r = w.boxes[B0.i], fx = Math.sin(B0.yaw), fz = Math.cos(B0.yaw), side = Math.sign((car.position.x - B0.x) * fz - (car.position.z - B0.z) * fx) > 0 ? -1 : 1, guard = !g.sort, out = guard ? 6.4 : 2.7, across = guard ? -4.2 : 2.5 * side, low = innerHeight < 520;
      w.eye.set(B0.x + fx * out + fz * across, r.y + (guard ? 2.6 : 1.95), B0.z + fz * out - fx * across); w.eye.y = Math.max(w.eye.y, groundHeight(w.eye.x, w.eye.z) + 1.3); w.aim.set(B0.x + fx * (guard ? 1.4 : 0.35) + fz * (guard ? 1.8 : 0), r.y + (guard ? 0.7 : low ? 0.25 : 0.62), B0.z + fz * (guard ? 1.4 : 0.35) - fx * (guard ? 1.8 : 0));
    }
    if (w.view > 0) { const k = ease(w.view); _m.lookAt(w.eye, w.aim, UP); _q.setFromRotationMatrix(_m); cam.position.lerp(w.eye, k); cam.quaternion.slerp(_q, k); cam.updateMatrixWorld(); }
    const q = live(run) && !g.sort ? g.people.find((o) => o.state === 'waves' || o.state === 'runs') : null;
    w.badges.show('late', cam, q ? { x: q.x, y: groundHeight(q.x, q.z) + 2.15, z: q.z } : null, { text: q?.kind === 'runs' ? 'Wait!' : 'One more letter', tone: 'warn', edge: q?.far ?? 0, pulse: true });
    w.shake.apply(cam, dt); void _d;
  }
};

export const POST_FEATURES = { postRound };
