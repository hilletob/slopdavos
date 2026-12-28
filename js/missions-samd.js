import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PersonRig } from './pedestrians.js';
import { newFigures } from './character/in-game.js';
import { peopleCrowd } from './character/street.js';
import { RIDER_GRIP } from './bike-riders.js';
import { groundHeight } from './terrain.js';
import { QUALITY } from './quality.js';
import { t as tr } from './i18n.js';
import { cheerArms } from './missions-sport.js';
import {
  ROOF, ROLES, SPIT, yardToWorld, eyeAt, clampAim, startHock, releaseHock, setDuck, hockLevel, stepBreak, comboMult
} from './missions-data-samd.js';
import { el } from './dom.js';
import { hudSay, hudTag, missionPanel, setText, speech } from './hud-kit.js';
import { styleOnce } from './missions-blaulicht.js';
import { TRAFFIC_FRAMES, plainBikeGeometry } from './bicycles.js';

// js/missions-samd.js
// (hud-kit)
// The runtime of the long break on the SAMD's roof (js/missions-data-samd.js; SAMD_FEATURES merged into js/missions.js
// FEATURES):
//   samdRoof — once the walk has reached the side door, the boys are up: the walker frozen and out of sight, the camera
//              at the parapet looking down over the yard (the building's own parapet in front), the reticle on the ground
//              (mouse: where it points; touch: a drag moves it; W/A/S/D, the arrows or the d-pad: moved), Space / the
//              mouse button / the Hock button held to hock, let go to drop; Q / Shift / the Duck button held to duck
//              behind the parapet. The yard's people are the city's figures (js/pedestrians.js, one small crowd of
//              their own), the dog and the cyclist simple meshes; the gobs, the splats on the ground and on the heads
//              are pooled meshes. A hit: the walker stops, turns to the school, shakes both fists (cheerArms) and
//              shouts (a speech bubble), the points pop. The panel: the points and the combo, the wind's arrow (in the
//              view's frame), the hock and the suspicion; Mätti's word in the dock. The Rektor, the teacher and the hands-off ones wear a tag.
// Everything goes with the run's group and its cleanups; the walker, the camera's field of view and the key bar are
// given back when the break ends or the run is torn down.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const live = (run) => run.phase === 'ready' || run.phase === 'running';
const isTouch = () => document.body.classList.contains('touch-enabled') || matchMedia('(pointer: coarse)').matches;
const MAX_PEOPLE = QUALITY.mobile ? 12 : 16;
const AIM_SPEED = 9; // m/s: the keys move the reticle
const rigGround = (_owner, x, z) => groundHeight(x, z); // (js/pedestrians.js PersonRig asks ground(owner, x, z))

const STYLE = `
.samd-wind { display: flex; align-items: center; gap: 6px; font-size: var(--t-2); font-weight: 600; color: var(--text-2); }
.samd-wind > i { font-style: normal; font-size: var(--t-4); line-height: 1; color: var(--info); } .samd-wind > b { color: var(--text); }
/* (a phone held across: Mätti between the thumbs, not in the yard) */
.hud-tag.samd-bubble { width: max-content; max-width: 200px; white-space: normal; text-align: center; color: #111; background: #fff; }
`;

// --- Meshes ---------------------------------------------------------------------------------------------------------------
function paint(g, col) {
  g = g.index ? g.toNonIndexed() : g;
  const count = g.attributes.position.count, c = new THREE.Color(col), out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}
const box = (w, h, d, x, y, z, col, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); return paint(g, col); };
const cyl = (r, h, x, y, z, col, axis = 'y') => { const g = new THREE.CylinderGeometry(r, r, h, 10); if (axis === 'x') g.rotateZ(Math.PI / 2); g.translate(x, y, z); return paint(g, col); };

/** Bläss, the caretaker's Appenzeller: black and tan with the white blaze, along +z */
function dogGeometry() {
  return mergeGeometries([
    box(0.26, 0.24, 0.62, 0, 0.42, 0, '#1f1a16'), box(0.22, 0.08, 0.5, 0, 0.31, 0, '#c48a3e'), // body, the tan belly
    box(0.2, 0.2, 0.24, 0, 0.6, 0.38, '#1f1a16'), box(0.1, 0.1, 0.14, 0, 0.55, 0.53, '#e9e2d6'), // head, the white muzzle
    box(0.06, 0.1, 0.05, -0.08, 0.73, 0.36, '#1f1a16'), box(0.06, 0.1, 0.05, 0.08, 0.73, 0.36, '#1f1a16'), // ears
    ...[[-0.09, 0.22], [0.09, 0.22], [-0.09, -0.22], [0.09, -0.22]].map(([x, z]) => box(0.07, 0.32, 0.07, x, 0.16, z, '#c48a3e')),
    box(0.06, 0.06, 0.22, 0, 0.6, -0.36, '#1f1a16', -0.9) // the curled tail
  ]);
}
/** The cyclist's e-bike (js/bicycles.js) and helmet, along +z; the rider is one of the yard's crowd, sitting on it */
function cyclistGeometry() {
  if (newFigures()) return plainBikeGeometry('ebike', 0xc22d2d); // (these wear their own)
  const helmet = new THREE.SphereGeometry(0.125, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
  helmet.scale(0.9, 1, 1.12).translate(0, 1.675, -0.05);
  return mergeGeometries([plainBikeGeometry('ebike', 0xc22d2d), paint(helmet, '#f2f2f2')]);
}

const _ndc = new THREE.Vector2(), _ray = new THREE.Raycaster(), _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), _hit = new THREE.Vector3(), _p = new THREE.Vector3();

/** A small sound on the city's mix (silent when off): the spit, the splat, the bell */
function blip(run, kind) {
  const a = run.hooks.audio;
  if (!a || !a.enabled || !a.context || a.context.state !== 'running' || !a.mix) return;
  const ctx = a.context, t = ctx.currentTime, g = ctx.createGain();
  g.connect(a.mix);
  if (kind === 'bell') {
    for (let i = 0; i < 6; i++) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = i % 2 ? 1180 : 1320;
      og.gain.setValueAtTime(0.0001, t + i * 0.22); og.gain.exponentialRampToValueAtTime(0.22, t + i * 0.22 + 0.01); og.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.22 + 0.5);
      o.connect(og).connect(g); o.start(t + i * 0.22); o.stop(t + i * 0.22 + 0.55);
    }
    return;
  }
  const len = kind === 'spit' ? 0.12 : 0.22;
  const n = Math.floor(ctx.sampleRate * len), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, kind === 'spit' ? 2 : 3);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = kind === 'spit' ? 'bandpass' : 'lowpass'; f.frequency.value = kind === 'spit' ? 2600 : 700;
  g.gain.value = kind === 'spit' ? 0.35 : 0.6;
  src.connect(f).connect(g); src.start(t);
}

// --- The feature ------------------------------------------------------------------------------------------------------------
const samdRoof = {
  // (the game's own controls step aside while the boys are on the roof)
  ownControls: (run) => !!run.samd?.up,
  setup(run) {
    styleOnce('samd-css', STYLE);
    const S = run.samd = { up: false, aim: yardToWorld(0, 20), keys: { up: 0, down: 0, left: 0, right: 0 }, rigs: new Map(), tags: new Map(), bubbles: [], pops: [], free: [], duckK: 0, fov: null, held: null, t: 0 };
    // the yard's people
    S.crowd = peopleCrowd(MAX_PEOPLE, { role: 'yard', farDistance: 40, castShadow: !QUALITY.mobile });
    for (const m of S.crowd.meshes) run.group.add(m);
    // the dog and the cyclist, the gobs, the splats, the reticle (shared geometries and materials)
    const vmat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8 });
    S.dogGeo = dogGeometry(); S.bikeGeo = cyclistGeometry();
    S.dogs = []; S.bikes = [];
    for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(S.dogGeo, vmat); d.visible = false; S.dogs.push(d); const b = new THREE.Mesh(S.bikeGeo, vmat); b.visible = false; S.bikes.push(b); run.group.add(d, b); }
    const gobMat = new THREE.MeshStandardNodeMaterial({ color: 0xdfe8c8, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.88 });
    const gobGeo = new THREE.SphereGeometry(1, 10, 8);
    S.gobs = [];
    for (let i = 0; i < SPIT.maxGobs; i++) { const g = new THREE.Mesh(gobGeo, gobMat); g.visible = false; S.gobs.push(g); run.group.add(g); }
    const splatGeo = new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2);
    const splatMat = new THREE.MeshBasicNodeMaterial({ color: 0xe6efd0, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    S.splats = [];
    for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(splatGeo, splatMat); m.visible = false; m.renderOrder = 5; S.splats.push({ mesh: m, t: 0 }); run.group.add(m); }
    S.blobs = [];
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(gobGeo, gobMat); m.visible = false; m.scale.set(0.14, 0.06, 0.14); S.blobs.push({ mesh: m, t: 0, id: 0 }); run.group.add(m); }
    S.splatI = 0; S.blobI = 0;
    const ringMat = new THREE.MeshBasicNodeMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    const fillMat = new THREE.MeshBasicNodeMaterial({ color: 0x9be15d, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    const reticle = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 28).rotateX(-Math.PI / 2), ringMat);
    const cross = new THREE.Mesh(mergeGeometries([new THREE.PlaneGeometry(0.06, 0.5).rotateX(-Math.PI / 2), new THREE.PlaneGeometry(0.5, 0.06).rotateX(-Math.PI / 2)]), ringMat);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24).rotateX(-Math.PI / 2), fillMat);
    for (const m of [ring, cross, fill]) m.renderOrder = 996;
    reticle.add(ring, cross, fill);
    reticle.visible = false;
    S.reticle = reticle; S.fill = fill;
    run.group.add(reticle);
    // the panel: the points, the wind, the hock, the suspicion; Mätti's line (the tags, bubbles and points over the yard: tag())
    S.panel = missionPanel(run, { hidden: true, rows: [{ id: 'hock', label: 'Hock', tone: 'ok' }, { id: 'sus', label: 'Suspicion', tone: 'gold' }] });
    const wind = el('div', 'hud-own samd-wind');
    S.windArrow = el('i', null, '↑'); S.windSpeed = el('b');
    wind.append(el('span', null, 'Wind'), S.windArrow, S.windSpeed);
    S.panel.root.append(wind);
    S.side = speech(run, 'Mätti');
    // the controls: the register's (key bar, touch buttons, gamepad); the keys themselves go through key() below
    const roof = () => S.up && live(run);
    const st = () => run.state?.brk;
    const aimKey = (dir) => (on) => { S.keys[dir] = on ? 1 : 0; };
    run.actions([
      { kind: 'hint', kbd: isTouch() ? ['Drag'] : ['Mouse', 'W', 'A', 'S', 'D'], label: 'aim', when: roof },
      { id: 'samd-hock', role: 'act', kind: 'hold', label: 'Hock, let go to drop', touchLabel: 'Hock', glyph: '💧', kbd: ['Space', 'Click'], keyboard: false, when: roof,
        run: (on) => { const b = st(); if (!b) return; if (on) startHock(b); else samdRoof.drop(run); } },
      // (big and on B: the d-pad aims, and ducking is half the game)
      { id: 'samd-duck', role: 'low', kind: 'hold', primary: true, label: 'Duck', glyph: '⬇', keyboard: false, pad: 'b', when: roof,
        run: (on) => { const b = st(); if (b) setDuck(b, on); } },
      ...['up', 'down', 'left', 'right'].map((dir) => ({ id: `samd-${dir}`, kind: 'hold', label: 'aim', pad: dir, touch: false, hint: false, when: roof, run: aimKey(dir) }))
    ]);
    // the pointer: the mouse points at the yard (its button hocks); a finger drags the reticle along
    const canvas = document.getElementById('canvas-container');
    let touch = null;
    run.listen(canvas, 'pointermove', (e) => {
      if (!roof()) return;
      if (e.pointerType === 'touch') {
        if (!touch || touch.id !== e.pointerId) return;
        const a = samdRoof.groundAt(run, touch.x, touch.y), b = samdRoof.groundAt(run, e.clientX, e.clientY);
        touch.x = e.clientX; touch.y = e.clientY;
        if (a && b) S.aim = clampAim(S.aim.x + (b.x - a.x) * 1.2, S.aim.z + (b.z - a.z) * 1.2);
        return;
      }
      const p = samdRoof.groundAt(run, e.clientX, e.clientY);
      if (p) S.aim = clampAim(p.x, p.z);
    });
    run.listen(canvas, 'pointerdown', (e) => {
      if (!roof()) return;
      if (e.pointerType === 'touch') { touch = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
      if (e.button === 0) { const b = st(); if (b) { startHock(b); S.mouseHock = true; } }
    });
    run.listen(window, 'pointerup', (e) => {
      if (touch && e.pointerId === touch.id) { touch = null; return; }
      if (S.mouseHock) { S.mouseHock = false; samdRoof.drop(run); }
    });
    run.listen(window, 'keyup', (e) => {
      const dir = AIM_KEYS[e.code];
      if (dir) S.keys[dir] = 0;
      if (e.code === 'Space' && S.keyHock) { S.keyHock = false; samdRoof.drop(run); }
      if (DUCK_KEYS.has(e.code) && run.state?.brk) setDuck(run.state.brk, false);
    }, { capture: true });
    run.listen(window, 'blur', () => { S.keys = { up: 0, down: 0, left: 0, right: 0 }; });
  },
  reset(run) {
    const S = run.samd;
    samdRoof.down(run);
    for (const r of S.rigs.keys()) S.rigs.delete(r);
    for (const tag of [...S.tags.values(), ...S.bubbles.map((b) => b.tag), ...S.pops.map((p) => p.tag)]) samdRoof.untag(run, tag);
    S.tags.clear();
    S.bubbles.length = 0; S.pops.length = 0;
    for (const s of S.splats) s.mesh.visible = false;
    for (const b of S.blobs) b.mesh.visible = false;
    S.aim = yardToWorld(0, 20);
    S.panel.clear(); S.side.hush();
  },
  teardown(run) { samdRoof.down(run); },
  key(run, e) {
    const S = run.samd;
    if (!S.up || !live(run)) return;
    const swallow = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    const dir = AIM_KEYS[e.code];
    if (dir) { swallow(); S.keys[dir] = 1; return; }
    const b = run.state?.brk;
    if (e.code === 'Space') { swallow(); if (!e.repeat && b && startHock(b)) S.keyHock = true; return; }
    if (DUCK_KEYS.has(e.code)) { swallow(); if (b) setDuck(b, true); }
  },
  /** The yard's ground under a screen point */
  groundAt(run, sx, sy) {
    const cam = run.hooks.cameraSystem?.camera;
    if (!cam) return null;
    _ndc.set((sx / window.innerWidth) * 2 - 1, -(sy / window.innerHeight) * 2 + 1);
    _ray.setFromCamera(_ndc, cam);
    // (the yard slopes a couple of metres: the plane is moved to the ground where the ray met it, twice)
    let y = groundHeight(ROOF.x, ROOF.z);
    for (let i = 0; i < 3; i++) {
      _plane.constant = -y;
      if (!_ray.ray.intersectPlane(_plane, _hit)) return null;
      y = groundHeight(_hit.x, _hit.z);
    }
    return { x: _hit.x, z: _hit.z };
  },
  drop(run) {
    const b = run.state?.brk;
    if (!b || b.mouth !== 'hocking') return;
    releaseHock(b, run.samd.aim, groundHeight);
  },
  /** Up through the hatch: the walker waits below, out of sight; the camera is the boys' */
  up(run) {
    const S = run.samd, cm = run.hooks.controllerManager, cam = run.hooks.cameraSystem?.camera;
    if (S.up) return;
    S.up = true;
    S.held = { had: 'personDriver' in cm, prev: cm.personDriver };
    cm.personDriver = (dt, m) => { m.entities.person.speed = 0; };
    cm.setEntityHidden?.('person', true);
    if (cam) S.fov = cam.fov;

    run.state.brk.onRoof = true;
    run.hooks.actions?.notify();
  },
  /** Back down (the bell, the Hausmeister, a restart, the end of the run) */
  down(run) {
    const S = run.samd;
    if (!S?.up) return;
    S.up = false;
    const cm = run.hooks.controllerManager, cam = run.hooks.cameraSystem?.camera;
    const h = S.held; S.held = null;
    if (h) { if (h.had) cm.personDriver = h.prev ?? null; else delete cm.personDriver; }
    cm.setEntityHidden?.('person', false);
    if (cam && S.fov) { cam.fov = S.fov; cam.updateProjectionMatrix(); S.fov = null; }
    S.reticle.visible = false; S.panel.root.hidden = true; S.side.hush();
    for (const tag of S.tags.values()) tag.hide();
    S.keys = { up: 0, down: 0, left: 0, right: 0 };
    run.hooks.cameraSystem?.resetForTeleport?.();
    run.hooks.actions?.notify();
  },
  update(run, ctx, dt) {
    const S = run.samd, b = run.state?.brk;
    if (!b) return;
    if (!S.up && run.index >= 1 && live(run) && !b.over) samdRoof.up(run);
    S.t += dt;
    // the keys move the reticle in the view's frame: W away over the yard, A / D along it
    const mx = S.keys.right - S.keys.left, my = S.keys.up - S.keys.down;
    if (S.up && (mx || my)) S.aim = clampAim(S.aim.x + (ROOF.U.x * mx + ROOF.V.x * my) * AIM_SPEED * dt, S.aim.z + (ROOF.U.z * mx + ROOF.V.z * my) * AIM_SPEED * dt);
    stepBreak(b, dt, groundHeight);
    for (const e of b.events.splice(0)) samdRoof.event(run, e);
  },
  event(run, e) {
    const S = run.samd, b = run.state.brk;
    if (e.kind === 'spit') blip(run, 'spit');
    else if (e.kind === 'hit') {
      blip(run, 'splat');
      const blob = S.blobs[S.blobI++ % S.blobs.length];
      blob.id = e.id; blob.t = 5; blob.mesh.visible = true;
      const w = b.walkers.find((x) => x.id === e.id);
      if (w) S.bubbles.push({ tag: samdRoof.tag(run, { text: e.line }, true), id: e.id, t: 2.8 });
      const pop = `${e.points > 0 ? '+' : ''}${e.points}${e.combo >= 2 && e.points > 0 ? ` ×${comboMult(e.combo).toFixed(2).replace(/0$/, '')}` : ''}`;
      S.pops.push({ tag: samdRoof.tag(run, { big: pop, tone: e.points < 0 ? 'bad' : 'ok' }), x: e.x, y: e.y + 2.2, z: e.z, t: 1.3 });
    } else if (e.kind === 'splat') {
      blip(run, 'splat');
      const s = S.splats[S.splatI++ % S.splats.length];
      s.t = 6; s.mesh.visible = true; s.mesh.position.set(e.x, e.y + 0.03, e.z);
    } else if (e.kind === 'warn') blip(run, 'spit');
    else if (e.kind === 'caught') hudSay(`${tr('The Hausmeister!')} ${tr('Caught at the parapet: detention')}`, 'bad', 4);
    else if (e.kind === 'bell') { blip(run, 'bell'); hudSay(`${tr('Ring!')} ${tr('The long break is over')}`, 'gold', 3); }
    else if (e.kind === 'rektor') hudSay(`${tr('The Rektor!')} ${tr('Crossing the yard to the Aula')}`, 'gold', 1.8);
  },
  /** A sign over somebody in the yard (js/hud-kit.js hudTag): one that is free again, or a new one */
  tag(run, what, bubble = false) {
    const S = run.samd, tag = S.free.pop() || hudTag(run);
    tag.node.classList.toggle('samd-bubble', bubble);
    tag.node.style.opacity = '';
    tag.set(what);
    return tag;
  },
  untag(run, tag) { tag.hide(); run.samd.free.push(tag); },
  after(run, ctx, dt) {
    const S = run.samd, b = run.state?.brk;
    if (!b) return;
    if (S.up && !live(run)) samdRoof.down(run);
    // the people of the yard
    S.crowd.begin();
    const seen = new Set();
    let di = 0, bi = 0;
    for (const w of b.walkers) {
      seen.add(w.id);
      const R = ROLES[w.role];
      if (w.role === 'dog' || w.role === 'cyclist') {
        const m = w.role === 'dog' ? S.dogs[di++] : S.bikes[bi++];
        if (!m) continue;
        const trot = w.role === 'dog' && w.state === 'walk' ? Math.abs(Math.sin(S.t * 12 + w.seed * 9)) * 0.05 : 0;
        m.visible = true; m.position.set(w.x, groundHeight(w.x, w.z) + trot, w.z); m.rotation.set(0, w.heading, w.state === 'react' && w.role === 'cyclist' ? 0.15 * Math.sin(S.t * 20) : 0);
        if (w.role === 'cyclist') {
          let rider = S.rigs.get(w.id);
          if (!rider) S.rigs.set(w.id, rider = new PersonRig({ seed: w.seed, female: w.seed < 0.45, hair: 0.1, grip: newFigures() ? RIDER_GRIP : null }));
          rider.holds = 'bars';
          rider.ride(m, S.t * 4, { ...TRAFFIC_FRAMES[0], footDown: 0, look: 0 });
          S.crowd.add(rider, Math.hypot(w.x - ctx.camera.position.x, w.z - ctx.camera.position.z));
        }
        continue;
      }
      let rig = S.rigs.get(w.id);
      if (!rig) {
        const female = w.role === 'hausmutter' || (w.role !== 'rektor' && w.seed < 0.45);
        rig = new PersonRig({ seed: w.seed, female, hair: w.role === 'rektor' ? 0 : w.seed, girth: w.role === 'rektor' || w.role === 'hausmutter' ? 1.14 : 0.92 + w.seed * 0.15, scale: w.role === 'toddler' ? 0.55 : w.role === 'pupil' ? 0.94 + w.seed * 0.06 : 0.98 + w.seed * 0.05 });
        rig.child = w.role === 'toddler';
        S.rigs.set(w.id, rig);
      }
      rig.update(dt, w.x, w.z, w.heading, rigGround);
      if (w.state === 'react') cheerArms(rig, S.t * 9 + w.seed * 5, 0.85); // (both fists shaken up at the roof)
      S.crowd.add(rig, Math.hypot(w.x - ctx.camera.position.x, w.z - ctx.camera.position.z));
      void R;
    }
    S.crowd.end();
    for (let i = di; i < S.dogs.length; i++) S.dogs[i].visible = false;
    for (let i = bi; i < S.bikes.length; i++) S.bikes[i].visible = false;
    for (const id of [...S.rigs.keys()]) if (!seen.has(id)) S.rigs.delete(id);
    // the gobs in flight (bigger with the hock), the splats fading, the blobs on the heads
    S.gobs.forEach((m, i) => {
      const g = b.gobs[i];
      m.visible = !!g;
      if (g) { m.position.set(g.x, g.y, g.z); const r = 0.05 * g.size; m.scale.set(r, r * (1 + Math.min(1.5, -g.vy * 0.08)), r); }
    });
    for (const s of S.splats) { if (!s.mesh.visible) continue; s.t -= dt; const k = clamp(s.t / 6, 0, 1); s.mesh.scale.setScalar(0.18 + 0.12 * k); if (s.t <= 0) s.mesh.visible = false; }
    for (const bl of S.blobs) {
      if (!bl.mesh.visible) continue;
      bl.t -= dt;
      const w = b.walkers.find((x) => x.id === bl.id);
      if (!w || bl.t <= 0) { bl.mesh.visible = false; continue; }
      bl.mesh.position.set(w.x, groundHeight(w.x, w.z) + ROLES[w.role].height + 0.02, w.z);
    }
    if (!S.up) { for (const p of [...S.pops, ...S.bubbles]) p.tag.hide(); return; }
    // the camera: at the parapet, down over the yard (ducked: down behind it, looking up at the sky)
    const cam = ctx.camera;
    S.duckK += ((b.ducked ? 1 : 0) - S.duckK) * Math.min(1, dt * 8);
    const eye = eyeAt(groundHeight);
    const gy = groundHeight(ROOF.x, ROOF.z);
    const look = yardToWorld(0, 17.5);
    const portrait = window.innerHeight > window.innerWidth;
    cam.position.set(eye.x, eye.y - S.duckK * 0.2, eye.z); // (ducked the view goes up to the sky: the head stays clear of the parapet's own geometry)
    cam.up.set(0, 1, 0);
    cam.lookAt(look.x, gy + S.duckK * 30, look.z);
    const fov = portrait ? 68 : 50;
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    // the reticle (and its fill with the hock)
    S.reticle.visible = !b.ducked && !b.over;
    if (S.reticle.visible) {
      S.reticle.position.set(S.aim.x, groundHeight(S.aim.x, S.aim.z) + 0.05, S.aim.z);
      const h = hockLevel(b);
      S.fill.scale.setScalar(Math.max(0.01, h));
      S.reticle.scale.setScalar(1 + 0.4 * h);
    }
    // the tags over the Rektor, the teachers and the hands-off ones
    const W = window.innerWidth, H = window.innerHeight;
    const place = (tag, x, y, z) => {
      _p.set(x, y, z).project(cam);
      const on = _p.z < 1 && Math.abs(_p.x) < 1.1 && Math.abs(_p.y) < 1.1;
      if (on) tag.at(((_p.x + 1) / 2) * W, ((1 - _p.y) / 2) * H); else tag.hide();
    };
    for (const w of b.walkers) {
      const R = ROLES[w.role];
      if (!(R.forbidden || w.role === 'rektor' || w.role === 'teacher') || S.bubbles.some((bb) => bb.id === w.id)) { S.tags.get(w.id)?.hide(); continue; }
      let tag = S.tags.get(w.id);
      if (!tag) S.tags.set(w.id, tag = samdRoof.tag(run, { text: R.label, big: R.forbidden ? '✕' : `+${R.points}`, tone: R.forbidden ? 'bad' : w.role === 'rektor' ? 'gold' : '' }));
      place(tag, w.x, groundHeight(w.x, w.z) + R.height + 0.45, w.z);
    }
    for (const [id, tag] of S.tags) if (!seen.has(id)) { samdRoof.untag(run, tag); S.tags.delete(id); }
    // the shouts and the points
    for (let i = S.bubbles.length - 1; i >= 0; i--) {
      const bb = S.bubbles[i];
      bb.t -= dt;
      const w = b.walkers.find((x) => x.id === bb.id);
      if (bb.t <= 0 || !w) { samdRoof.untag(run, bb.tag); S.bubbles.splice(i, 1); continue; }
      place(bb.tag, w.x, groundHeight(w.x, w.z) + ROLES[w.role].height + 1.1, w.z);
    }
    for (let i = S.pops.length - 1; i >= 0; i--) {
      const p = S.pops[i];
      p.t -= dt; p.y += dt * 1.2;
      if (p.t <= 0) { samdRoof.untag(run, p.tag); S.pops.splice(i, 1); continue; }
      place(p.tag, p.x, p.y, p.z);
      p.tag.node.style.opacity = String(clamp(p.t / 0.4, 0, 1));
    }
    // the panel: the wind's arrow turned into the view (up: away over the yard), the hock, the suspicion; Mätti
    S.panel.root.hidden = !live(run);
    const wv = b.windNow, vx = wv.x * ROOF.U.x + wv.z * ROOF.U.z, vy = wv.x * ROOF.V.x + wv.z * ROOF.V.z, reload = b.mouth === 'reload';
    S.windArrow.style.transform = `rotate(${Math.atan2(vx, vy).toFixed(2)}rad)`;
    setText(S.windSpeed, `${wv.speed.toFixed(1)} m/s`);
    S.panel.update(dt, { points: b.points, mult: b.combo >= 2 ? +comboMult(b.combo).toFixed(2) : 1, rows: {
      hock: { f: reload ? 0 : hockLevel(b), label: reload ? 'Collecting' : 'Hock', tone: b.hockT > SPIT.hockS * 2 ? 'bad' : 'ok' },
      sus: { f: b.suspicion, tone: b.suspicion >= SPIT.sus.warn ? 'bad' : 'gold', low: b.suspicion >= SPIT.sus.warn }
    } });
    if (S.note !== b.note) { S.note = b.note; if (b.note) S.side.say(b.note, { seconds: 0 }); else S.side.hush(); }
  }
};
const DUCK_KEYS = new Set(['KeyQ', 'KeyC', 'ShiftLeft', 'ShiftRight']);
const AIM_KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };

export const SAMD_FEATURES = { samdRoof };
