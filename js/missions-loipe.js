import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { painted } from './missions-props.js';
import { linePoint } from './missions-data-sport.js';
import { particles } from './missions-kit.js';
import { FX_SHARE } from './missions-fx.js';
import { Cast, waveElbow, waveTarget } from './mission-people.js';
import { live } from './missions-blaulicht.js';
import { missionPanel } from './hud-kit.js';
import { groomerTools } from './game-actions.js';
import { QUALITY } from './quality.js';
import { t } from './i18n.js';
import { AHEAD_TEXT, BEND, CROSSINGS, LOIPE, LOIPE_TEXT, SKIERS, SNOW, TRAIL, ahead, snowAt, tillerOf } from './missions-data-loipe.js';

// js/missions-loipe.js
// (hud-kit)
// The runtime of the night shift on the Dischma trail (js/missions-data-loipe.js has the rules): one feature, `loipeShift`. The
// snowcat, its tiller, its track setter, its lamps and the corduroy are the game's own (js/controllers.js, js/groom-map.js);
// what comes on top is the display (the pace with its green range, the line, what comes next), the ice and the soft snow on the
// trail, the farm tracks' gravel between their snow stakes, the boards round the hairpin, the late skiers with their headlamps.

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _e = new THREE.Euler(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };

const SIGN = { cross: ['▲', 'bad'], bend: ['↶'], bendEnd: ['▼'], ice: ['❄', 'info'], soft: ['≈'], skier: ['☻', 'info'] };
const K = 30; // km/h: the pace's scale
const at = (s, off) => { const p = linePoint(TRAIL, s); return { x: p.x + p.dz * off, z: p.z - p.dx * off, h: Math.atan2(p.dx, p.dz) }; };

/** A strip laid on the trail from s0 to s1; colour(i, j, out) paints it */
function strip(s0, s1, half, lift, step, across, colour, mat) {
  const pos = [], col = [], idx = [], n = Math.ceil((s1 - s0) / step), c = new THREE.Color();
  for (let i = 0; i <= n; i++) for (let j = 0; j <= across; j++) {
    const k = i / n, taper = Math.min(1, Math.min(i, n - i) / 3 + 0.35), u = ((j / across) * 2 - 1) * half * taper + (hash(i, j) - 0.5) * 0.3, q = at(s0 + (s1 - s0) * k, u);
    pos.push(q.x, groundHeight(q.x, q.z) + lift, q.z); colour(i, j, c); col.push(c.r, c.g, c.b);
    if (i < n && j < across) { const a = i * (across + 1) + j; idx.push(a, a + across + 1, a + 1, a + 1, a + across + 1, a + across + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}

const loipeShift = {
  setup(run) {
    const w = run.lpe = { lumps: [], t: 0, dust: 0 }, D = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide };
    const ice = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.62, ...D }), dirt = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 1, ...D });
    for (const z of SNOW) if (z.kind === 'ice') run.group.add(strip(z.from, z.to, 2.7, 0.05, 2.5, 4, (i, j, c) => { const k = 0.62 + 0.2 * hash(i, j); c.setRGB(k * 0.72, k * 0.9, k); }, ice));
    CROSSINGS.forEach((x) => { const half = LOIPE.crossHalf + x.w; run.group.add(strip(x.s - half + 1.2, x.s + half - 1.2, 3.6, 0.055, 0.8, 7, (i, j, c) => { const k = hash(i, j + 3); if (k > 0.55) c.setRGB(0.62, 0.66, 0.72); else c.setRGB(0.2 + k * 0.16, 0.165 + k * 0.13, 0.12 + k * 0.1); }, dirt)); });
    // the snow stakes beside the farm tracks, with their reflecting bands; the boards round the hairpin
    const stake = mergeGeometries([painted(new THREE.CylinderGeometry(0.028, 0.032, 1.9, 8), 0xf0641a).translate(0, 0.9, 0), painted(new THREE.CylinderGeometry(0.034, 0.034, 0.16, 8), 0xffffff).translate(0, 1.55, 0), painted(new THREE.CylinderGeometry(0.034, 0.034, 0.16, 8), 0xffffff).translate(0, 1.2, 0)]);
    const stakes = CROSSINGS.flatMap((x) => [-1, 1].flatMap((e) => [-3.4, 3.4].map((o) => at(x.s + e * (LOIPE.crossHalf + x.w), o))));
    const board = mergeGeometries([painted(new THREE.BoxGeometry(0.05, 1.2, 0.05), 0x5b4632).translate(0, 0.6, 0), painted(new THREE.BoxGeometry(0.72, 0.34, 0.03), 0xc9201b).translate(0, 1.25, 0), painted(new THREE.BoxGeometry(0.2, 0.34, 0.034), 0xf4f5f6).translate(-0.12, 1.25, 0), painted(new THREE.BoxGeometry(0.12, 0.34, 0.034), 0xf4f5f6).translate(0.24, 1.25, 0)]);
    const boards = Array.from({ length: 7 }, (_, i) => { const s = BEND[0] + 14 + i * ((BEND[1] - BEND[0] - 20) / 6); return { ...at(s, -4.2), turn: true }; });
    const lit = () => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.4, emissive: 0x333333 });
    for (const [geo, list] of [[stake, stakes], [board, boards]]) {
      const m = run.storage(new THREE.InstancedMesh(geo, lit(), list.length));
      list.forEach((q, i) => m.setMatrixAt(i, _m.compose(_p.set(q.x, groundHeight(q.x, q.z) - 0.05, q.z), _q.setFromEuler(_e.set(0, q.turn ? q.h + 0.5 : 0, 0)), _s)));
      m.frustumCulled = false; m.castShadow = true; run.group.add(m);
    }
    // the soft snow: lumps on the trail until the tiller has been over them
    for (const z of SNOW) if (z.kind === 'soft') for (let s = z.from; s < z.to; s += QUALITY.mobile ? 0.9 : 0.32) { const o = (hash(s, 1) - 0.5) * 4.6, q = at(s, o); w.lumps.push({ s, x: q.x, z: q.z, size: 0.05 + 0.13 * hash(s, 2) ** 3, r: hash(s, 3) * 6, gone: false }); }
    w.lumpMesh = run.storage(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardNodeMaterial({ color: 0xe9eff6, roughness: 0.95 }), w.lumps.length));
    w.lumpMesh.frustumCulled = false; w.lumpMesh.receiveShadow = true; run.group.add(w.lumpMesh);
    // the late skiers with their headlamps
    const cast = w.cast = new Cast(run, SKIERS.length);
    w.people = SKIERS.map((_o, i) => cast.add({ model: ['m02', 'f04', 'm04', 'f01'][i], outfit: i % 2 ? 'nightSkierF' : 'nightSkier', seed: 0.2 + i * 0.2, female: i % 2 === 1 }).wear({ skis: 1, poles: 1 }));
    w.lamps = SKIERS.map(() => { const g = new THREE.Group(), core = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })), halo = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending })); core.material.color.multiplyScalar(3); g.add(core, halo); run.group.add(g); return g; });
    w.ground = (_o, x, z) => groundHeight(x, z);
    loipeShift.display(run);
    run.actions(groomerTools(run.hooks.controllerManager), { replace: false });
  },
  display(run) {
    const half = LOIPE.line.good / 6; // (the line's scale: 3 m to either side)
    run.lpe.hud = missionPanel(run, { hidden: true, road: 2, rows: [{ id: 'pace', label: 'Pace', needle: true }, { id: 'line', label: 'Line', needle: true, band: [0.5 - half, 0.5 + half] }] });
  },
  reset(run) {
    const w = run.lpe, cat = run.hooks.controllerManager.entities.snowcat;
    w.hud.root.hidden = false; w.hud.clear(); run.workParticles?.clear();
    if (cat) { cat.tillerRaised = true; cat.setterDown = false; } // (the driver's first move: T, both down)
    w.lumps.forEach((o, i) => { o.gone = false; w.lumpMesh.setMatrixAt(i, _m.compose(_p.set(o.x, groundHeight(o.x, o.z) + o.size * 0.2, o.z), _q.setFromEuler(_e.set(0, o.r, 0)), _s.set(o.size * 1.3, o.size * 0.7, o.size))); });
    _s.set(1, 1, 1); w.lumpMesh.instanceMatrix.needsUpdate = true;
    w.people.forEach((f, i) => { const o = SKIERS[i], q = at(o.s, o.side * 1.55); f.place(q.x, q.z, q.h + Math.PI, w.ground); f.shown = true; f.jump = 0; });
  },
  after(run, ctx, dt) {
    const w = run.lpe, st = run.state, g = st?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt;
    for (const e of g.events.splice(0)) loipeShift.event(run, g, e, ctx);
    loipeShift.skiers(run, g, dt, ctx);
    // the lumps under the tiller are gone, its snow dust behind it
    const cat = st.cat;
    if (cat?.tiller && live(run)) {
      let changed = false;
      w.lumps.forEach((o, i) => { if (!o.gone && Math.abs(o.s - g.s) < 1.6 && Math.abs(g.off) < 3) { o.gone = changed = true; w.lumpMesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); } });
      if (changed) w.lumpMesh.instanceMatrix.needsUpdate = true;
      w.dust += Math.abs(cat.speed) * 4 * FX_SHARE * dt * (snowAt(g.s) === 'soft' ? 2 : 1);
      const T = tillerOf(cat);
      while (w.dust >= 1) { w.dust--; const u = (Math.random() - 0.5) * 4, x = T.x + Math.cos(cat.heading) * u, z = T.z - Math.sin(cat.heading) * u; particles(run).spawn({ x, y: groundHeight(x, z) + 0.2, z, vx: (Math.random() - 0.5) * 0.8, vy: 0.5 + Math.random() * 0.8, vz: (Math.random() - 0.5) * 0.8, gravity: 1.6, life: 0.9, size0: 0.2, size1: 0.9, alpha: 0.4, r: 0.93, g: 0.96, b: 1, kind: 'smoke' }); }
    }
    run.workParticles?.update(dt, ctx.camera);
    if (run.phase !== 'intro') loipeShift.draw(run, g, dt);
  },
  event(run, g, e, ctx) {
    const w = run.lpe, S = (x, c = '', s = 1.8) => w.hud.flash(x, c, s);
    if (e.kind === 'gravel') {
      S(LOIPE_TEXT.gravel(e), 'is-bad', 2.4); run.audio?.thump?.(0.9);
      const T = tillerOf(run.state.cat || ctx), y = groundHeight(T.x, T.z);
      for (let i = 0; i < 26 * FX_SHARE; i++) particles(run).spawn({ x: T.x, y: y + 0.2, z: T.z, vx: (Math.random() - 0.5) * 6, vy: 2 + Math.random() * 3.5, vz: (Math.random() - 0.5) * 6, gravity: 9.8, life: 0.7, size0: 0.08, size1: 0.12, alpha: 1, r: i % 3 ? 0.25 : 2.4, g: i % 3 ? 0.2 : 1.5, b: i % 3 ? 0.15 : 0.5, kind: 'lump' });
    } else if (e.kind === 'scare') { S(LOIPE_TEXT.scare(e), 'is-bad', 2.4); const i = g.skiers.findIndex((o) => o.scared && !w.people[g.skiers.indexOf(o)].jump); if (i >= 0) w.people[i].jump = 0.01; }
    else if (e.kind === 'cross') S(LOIPE_TEXT.cross(e), 'is-good', 1.8);
    else if (e.kind === 'pass') S(LOIPE_TEXT.pass(e), 'is-gold', 2);
    else if (e.kind === 'broken') S('Rough snow: the row is broken', 'is-bad', 1.5);
    else if (e.kind === 'done') S('End of the trail', 'is-gold', 3);
  },
  skiers(run, g, dt, ctx) {
    const w = run.lpe;
    g.skiers.forEach((o, i) => {
      const f = w.people[i], away = 1.55 + (o.aside * o.aside * (3 - 2 * o.aside)) * 2.5 + (f.jump ? 1.2 : 0), q = at(o.s, o.side * away), d = Math.hypot(ctx.x - q.x, ctx.z - q.z), seen = d < 260;
      f.shown = seen; w.lamps[i].visible = seen;
      if (!seen) return;
      if (f.jump) f.jump = Math.min(1, f.jump + dt * 1.6);
      const face = Math.atan2(ctx.x - q.x, ctx.z - q.z), hop = f.jump ? Math.sin(Math.PI * f.jump) * 0.55 : 0;
      f.step(dt, q.x, q.z, face, (_o, x, z) => groundHeight(x, z) + hop);
      // (he waves: a warning while the machine comes on quickly, thanks once it has slowed down)
      if (o.seen && d < 45) f.reach(1, waveTarget(_a, f, groundHeight(q.x, q.z) + hop, w.t), waveElbow(_b, f), Math.min(1, (45 - d) / 8));
      f.look(dt, { x: ctx.x, y: ctx.y + 1.6, z: ctx.z });
      w.lamps[i].position.set(q.x + Math.sin(face) * 0.13, groundHeight(q.x, q.z) + hop + 1.73, q.z + Math.cos(face) * 0.13);
    });
    w.cast.flush();
  },
  draw(run, g, dt) {
    const [lo, hi] = LOIPE.pace[snowAt(g.s + 3)];
    run.lpe.hud.update(dt, {
      points: g.points, mult: g.mult,
      rows: { pace: { f: g.kmh / K, band: [lo / K, hi / K], text: `${Math.round(g.kmh)} km/h` }, line: { f: 0.5 - g.off / 6, text: `${Math.abs(g.off).toFixed(1)} m` } },
      road: ahead(g).map((a) => ({ sign: SIGN[a.kind][0], tone: SIGN[a.kind][1], text: AHEAD_TEXT[a.kind], far: a.d < 2 ? t('now') : `${Math.ceil(a.d / 5) * 5} m` }))
    });
  }
};

export const LOIPE_FEATURES = { loipeShift };
