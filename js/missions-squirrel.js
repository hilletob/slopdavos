import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaceHeight as survey } from './terrain.js';
import { multiplier } from './missions-data-snowwork.js';
import { SQ, alongPath, ask, bandFor, chosen, createSquirrels, dogAt, dogDist, handOut, reachOf, stepSquirrels, toss, wind } from './missions-data-squirrel.js';
import { createNutcracker, createSquirrel } from './squirrel.js';
import { createDog } from './police-dog.js';
import { Cast, Figure, POSES, Poser, between } from './mission-people.js';
import { onScreen, rescueHud } from './missions-blaulicht.js';
import { Badges, chime, handBar, live, num, tone, vertexMat, wrapPi } from './police-kit.js';
import { painted } from './missions-props.js';
import { treeSitesIn } from './city-grid.js';
import { msg } from './messages.js';

// js/missions-squirrel.js
// The runtime of the six of the Eichhörnliplatz (js/missions-data-squirrel.js has the rules, js/squirrel.js the animals): their
// trees, the arc on the ground that shows how near one dares to come, the nuts in the air, the hand held out with the camera
// down beside it, the people with their dog, the nutcracker.
// (hud-kit)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (k) => k * k * (3 - 2 * k), hash = (n) => { const v = Math.sin(n * 91.7) * 43758.5453; return v - Math.floor(v); };
// (the ground as it is drawn and walked on: a hand's breadth over the survey, js/controllers.js getGroundHeight)
const surfaceHeight = (x, z) => survey(x, z) + 0.09;
const grass = (x, z) => survey(x, z) + 0.01; // (what is a hand high itself stands on the grass, not on that hand's breadth)
const UP = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _a = new THREE.Vector3();
const BIGGER = 1.75; // (than life: they are seen from ten metres off)
const OFFER = { ...between(POSES.kneel, POSES.tend, 0.15), hands: [[0.17, 0.44, 0.27], [-0.1, 0.27, 0.62]] };
const walkGround = (_o, x, z) => surfaceHeight(x, z);

/** Dead larches, bare and broken off at nine metres: where none of the wood's own trees stands (homes()) */
function buildLarches(run) {
  const parts = [], c = new THREE.Color(), H = 9.3, S = 15, R = 14, pos = [], col = [], idx = [];
  for (let i = 0; i <= R; i++) for (let k = 0; k <= S; k++) { const h = i / R, a = (k / S) * Math.PI * 2, r = (0.12 + 0.12 * (1 - h) + 0.09 * Math.exp(-h * 22)) * (1 + 0.07 * (hash((k % S) * 3 + Math.floor(i / 2)) - 0.5) + (k % 2 ? 0.035 : -0.035)); pos.push(Math.cos(a) * r, h * H - 0.3, Math.sin(a) * r); c.setHex(k % 2 ? 0x6b4d3a : 0x46342a).lerp(new THREE.Color(0x8a6a50), 0.4 * hash(k * 7 + i)); col.push(c.r, c.g, c.b); if (i < R && k < S) { const q = i * (S + 1) + k; idx.push(q, q + S + 1, q + 1, q + 1, q + S + 1, q + S + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const trunk = g.toNonIndexed(); trunk.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(trunk.attributes.position.count * 2), 2)); parts.push(trunk);
  for (let i = 0; i < 17; i++) { // (the stubs of its dead boughs)
    const h = 2.4 + 6 * (i / 17) + 0.3 * hash(i), a = i * 2.4 + hash(i + 7), L = 0.22 + 0.75 * hash(i + 3) * (0.4 + i / 17); parts.push(painted(new THREE.CylinderGeometry(0.008, 0.028, L, 5).translate(0, L / 2, 0).rotateX(1.25 + 0.5 * hash(i + 5)).rotateY(a).translate(Math.sin(a) * 0.12, h, Math.cos(a) * 0.12), 0x6a5a4c));
  }
  const mesh = run.storage(new THREE.InstancedMesh(mergeGeometries(parts), vertexMat({ roughness: 0.95, side: THREE.DoubleSide }), 6)); for (const p of parts) p.dispose();
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'Larches'; run.group.add(mesh);
  return mesh;
}
/** Where a claw finds the bark of a dead larch, h m up (buildLarches' trunk, a little lower than drawn there) */
const larchAt = (h) => { const k = Math.min(1, (h + 0.3) / 7.8); return 0.12 + 0.12 * (1 - k) + 0.09 * Math.exp(-k * 22); };
/** The arc on the ground between two distances, in a sector of the look, and the spot where the nut would fall */
function buildArc(run) {
  const N = 22, pos = new Float32Array((N + 1) * 6), idx = []; for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
  const arc = new THREE.Mesh(g, new THREE.MeshBasicNodeMaterial({ color: 0x6fe39a, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })), spot = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.24, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }));
  for (const m of [arc, spot]) { m.frustumCulled = false; m.renderOrder = 5; m.visible = false; run.group.add(m); }
  return { arc, spot, show(me, yaw, r0, r1) { for (let i = 0; i <= N; i++) { const a = yaw - 0.42 + (0.84 * i) / N; [r0, r1].forEach((r, j) => { const x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r; pos.set([x, surfaceHeight(x, z) + 0.07, z], (i * 2 + j) * 3); }); } g.attributes.position.needsUpdate = true; } };
}

/** Each to the tree of the wood nearest to its own place, or to a dead larch there: which of the six need one */
function homes(list) {
  const near = treeSitesIn(SQ.place.x - 20, SQ.place.z - 20, SQ.place.x + 20, SQ.place.z + 20).filter((q) => Math.hypot(q.x - SQ.place.x, q.z - SQ.place.z) < 20 && q.scale > 0.55 && offPath(q) > 2.2), taken = new Set();
  return list.filter((s) => {
    const q = near.filter((o) => !taken.has(o) && Math.hypot(o.x - s.tree.x, o.z - s.tree.z) < 7).sort((a, b) => Math.hypot(a.x - s.tree.x, a.z - s.tree.z) - Math.hypot(b.x - s.tree.x, b.z - s.tree.z))[0];
    if (!q) return true;
    taken.add(q); s.tree = { x: q.x, z: q.z, girth: 0.12 + 0.18 * Math.min(1.2, q.scale) }; s.x = q.x; s.z = q.z; return false;
  });
}
const offPath = (q) => { let d = 1e9; for (let s = 0; s < 125; s += 1) { const p = alongPath(s, _path); d = Math.min(d, Math.hypot(p.x - q.x, p.z - q.z)); } return d; };
const _path = {};

const squirrels = {
  setup(run) {
    const cm = run.hooks.controllerManager, w = run.work = { t: 0, view: 0, fov0: 0, poser: new Poser(), kneel: 0, fling: 0, held: false, eye: new THREE.Vector3(), aim: new THREE.Vector3(), palm: new THREE.Vector3(), list: [], nuts: [], dogAt: { x: 0, z: 0 }, heading: 0 };
    w.larches = buildLarches(run); w.arc = buildArc(run);
    w.bird = createNutcracker(); w.bird.group.scale.setScalar(1.5); w.bird.group.visible = false; run.group.add(w.bird.group);
    const nut = new THREE.SphereGeometry(0.022, 10, 8).scale(1, 1.15, 1), nutMat = new THREE.MeshStandardNodeMaterial({ color: 0x9a6230, roughness: 0.55 });
    w.nuts = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(nut, nutMat); m.castShadow = true; m.visible = false; m.scale.setScalar(1.7); run.group.add(m); return m; }); w.inHand = new THREE.Mesh(nut, nutMat); w.inHand.visible = false; run.group.add(w.inHand);
    w.cast = new Cast(run, 1); w.walker = w.cast.add({ model: 'f04', outfit: 'own', seed: 0.42, female: true }); w.walker.shown = false;
    w.dog = createDog({ harness: false, coat: 0xc79a5a, saddle: 0xb07f3f, pale: 0xe4cfa4 }); w.dog.group.scale.setScalar(0.72); w.dog.group.visible = false; run.group.add(w.dog.group);
    w.leash = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 5).rotateX(Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: 0xb3271f, roughness: 0.7 })); w.leash.visible = false; run.group.add(w.leash);
    w.bar = handBar(run); w.badges = new Badges(run);
    w.hud = rescueHud(run, [{ id: 'trust', label: 'Trust', colour: '#8df0b4' }, { id: 'time', label: 'Time', colour: '#9fd0ff' }]);
    run.button('up', null); run.button('down', null);
    const S = () => run.state?.game, on = () => live(run) && !S()?.done;
    run.actions([
      { id: 'sq-throw', role: 'act', kind: 'hold', label: 'Hold: throw a nut', touchLabel: 'Throw', icon: 'i-hand', keyboard: false, when: () => on() && !S()?.hand, run: (down) => squirrels.throwing(run, down) },
      { id: 'sq-hand', kind: 'toggle', label: 'Hold a nut out', touchLabel: 'Hand', icon: 'i-press', keys: ['KeyQ'], kbd: ['Q'], keyboard: false, pad: 'x', when: on, state: () => !!S()?.hand, run: () => squirrels.hand(run) },
      { id: 'sq-ask', role: 'second', label: 'Ask them to wait', touchLabel: 'Wait!', icon: 'i-user', keyboard: false, when: () => on() && S()?.dog.state === 'walks' && !S().dog.asked, run: () => ask(S()) }
    ], { replace: false });
    run.listen(window, 'keyup', (e) => { if (e.code === 'Space') squirrels.throwing(run, false); }, { capture: true });
    cm.personPoser = (dt, p) => squirrels.pose(run, dt, p, cm);
    run.cleanups.push(() => { squirrels.hold(run, false); cm.personPoser = null; if (w.fov0) { const c = run.hooks.cameraSystem.camera; c.fov = w.fov0; c.updateProjectionMatrix(); } cm.entities.person.rig.placed = false; });
  },
  reset(run) {
    const w = run.work, g = run.state.game = createSquirrels(run.state.game.seed);
    squirrels.hold(run, false);
    for (const o of w.list) { o.model.group.removeFromParent(); o.model.group.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); }
    w.list = g.list.map((s) => { const model = createSquirrel(s.coat); model.group.scale.setScalar(BIGGER); model.group.rotation.order = 'YXZ'; model.group.visible = false; run.group.add(model.group); return { s, model, face: 0, near: 0, tilt: 0 }; });
    const bare = homes(g.list); w.larches.count = bare.length;
    bare.forEach((s, i) => w.larches.setMatrixAt(i, _m.compose(_p.set(s.tree.x, surfaceHeight(s.tree.x, s.tree.z), s.tree.z), _q.setFromAxisAngle(UP, i * 1.3), _a.set(1, 0.82 + 0.06 * i, 1)))); w.larches.instanceMatrix.needsUpdate = true;
    w.view = w.kneel = w.fling = 0; w.badges.hide(); w.bar.hide(); w.hud.clear(); w.hud.root.hidden = false; w.walker.shown = false; w.dog.group.visible = w.leash.visible = false; w.placed = false;
  },
  hold(run, on) {
    const w = run.work, cm = run.hooks.controllerManager;
    if (w.held === on) return;
    w.held = on; cm.personDriver = on ? (dt, c) => { const p = c.entities.person, s = run.state.game?.hand?.who; p.speed = 0; p.verticalVel = 0; if (s && s.state === 'come' && Math.hypot(s.x - p.position.x, s.z - p.position.z) > 1.2) p.heading += wrapPi(Math.atan2(s.x - p.position.x, s.z - p.position.z) - p.heading) * Math.min(1, dt * 4); } : null;
  },
  key(run, e) {
    const g = run.state?.game;
    if (run.phase === 'intro' || !g || !live(run) || !['Space', 'KeyQ', 'KeyE'].includes(e.code)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === 'Space') squirrels.throwing(run, true); else if (e.code === 'KeyQ') squirrels.hand(run); else ask(g);
  },
  throwing(run, down) {
    const g = run.state?.game; if (!g || !live(run)) return;
    if (down) wind(g); else if (g.charge >= 0) { toss(g, squirrels.me(run)); run.work.fling = 1; }
  },
  hand(run) { const g = run.state?.game; if (!g || !live(run)) return; handOut(g, !g.hand); run.hooks.actions?.notify(); },
  me(run) { const p = run.hooks.controllerManager.entities.person; return { x: p.position.x, z: p.position.z, heading: p.heading, speed: p.speed }; },
  pose(run, dt, p, cm) {
    const w = run.work, g = run.state?.game, rig = p.rig, P = w.poser, x = p.position.x, y = p.position.y, z = p.position.z;
    rig.update(dt, x, z, p.heading, walkGround, cm, 0); P.rig = rig;
    if (!g || cm.activeMode !== 'person') return;
    w.kneel = clamp(w.kneel + (g.hand ? dt / 0.5 : -dt / 0.4), 0, 1);
    _q.setFromAxisAngle(UP, p.heading); const s = Math.sin(p.heading), c = Math.cos(p.heading);
    if (w.kneel > 0) {
      const o = g.hand ? clamp(g.hand.x, -1, 1) : 0; w.off = (w.off || 0) + (o - (w.off || 0)) * Math.min(1, dt * 14);
      const eats = g.hand?.who?.state === 'take' ? g.hand.who : null; w.low = (w.low || 0) + ((eats ? clamp(y + 0.27 - grass(eats.x, eats.z) - 0.35, 0, 0.32) : 0) - (w.low || 0)) * Math.min(1, dt * 7); // (down to the one that stretches up for the nut)
      const side = w.off * 0.13, hy = y + 0.27 + 0.02 * Math.abs(w.off) - w.low;
      w.palm.set(x + s * (0.64 - side) - c * 0.06, hy, z + c * (0.64 - side) + s * 0.06); // (to the right on the picture is back towards oneself)
      P.strike(OFFER, x, y, z, _q, { k: ease(w.kneel) }); P.reach(1, w.palm, _a.set(-c * 0.5, -0.5, s * 0.5), ease(w.kneel)); Figure.prototype.palm.call(P, 1, w.palm);
    } else if (g.charge >= 0 || w.fling > 0) {
      const f = g.charge >= 0 ? 0 : 1 - w.fling, k = g.charge >= 0 ? 1 : ease(w.fling), up = g.charge >= 0 ? 1.15 + 0.2 * g.charge : 1.35, ahead = -0.12 + 0.72 * f;
      P.reach(1, _p.set(x - c * 0.3 + s * ahead, y + up, z + s * 0.3 + c * ahead), _a.set(-c, -0.6, s), k);
    }
    w.fling = Math.max(0, w.fling - dt / 0.35);
  },
  update(run, ctx, dt, cm) {
    const w = run.work, g = run.state.game, k = cm.keys;
    w.t += dt;
    if (w.phase !== run.phase) { w.phase = run.phase; run.hooks.actions?.notify(); } // (the key bar: which keys count now)
    if (run.phase === 'running') {
      const steer = g.hand ? num(k.right) - num(k.left) : 0;
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) stepSquirrels(g, squirrels.me(run), Math.min(left, 1 / 60), steer);
      for (const e of g.events) squirrels.event(run, e, cm);
      g.events.length = 0;
    }
    squirrels.hold(run, !!g.hand && live(run));
    const s = g.hand?.who || chosen(g), left = SQ.seconds - g.t;
    // (one of them scolds now and then)
    run.audio?.prepare?.('squirrel-chatter');
    if (live(run) && (w.chat = (w.chat ?? 4) - dt) <= 0) { w.chat = 6 + 9 * Math.random(); const near = w.list.filter((o) => Math.hypot(o.s.x - ctx.x, o.s.z - ctx.z) < 35); if (near.length) squirrels.chatter(run, near[Math.floor(Math.random() * near.length)].s); }
    w.pick = s;
    w.hud.update(dt, { points: g.points, mult: multiplier(g.streak), rows: { trust: { f: s ? s.trust : 0, text: s ? s.name : '', colour: s && s.trust >= SQ.handAt ? '#ffd45e' : '#8df0b4' }, time: { f: left / SQ.seconds, low: left < 25, text: `${Math.floor(Math.max(0, left) / 60)}:${String(Math.floor(Math.max(0, left) % 60)).padStart(2, '0')}` } } });
    if (g.hand) { const q = g.hand.who, lim = q ? (q.look || q.state === 'take' ? SQ.hand.look : SQ.hand.loose) : SQ.hand.loose, half = (0.42 * lim) / SQ.hand.loose; w.bar.show({ label: q ? (q.state === 'take' ? 'It takes the nut: do not move' : q.look ? 'It is looking: keep still!' : 'Here it comes: A / D') : 'Who trusts you comes', band: [0.5 - half, 0.5 + half], at: 0.5 + (0.42 * g.hand.x) / SQ.hand.loose, done: q ? clamp(1 - Math.hypot(q.x - ctx.x, q.z - ctx.z) / 6, 0, 1) : 0 }); } else if (g.charge >= 0) { const band = s ? bandFor(s) : [0.3, 0.4]; w.bar.show({ label: s ? msg('For {who}: let go in the green', 'Für {who}: im Grünen loslassen', { who: s.name }) : 'Let go: the nut flies', band, at: g.charge, done: 0 }); } else w.bar.hide();
  },
  chatter(run, s) {
    const a = run.audio?.audio, x = s.x, z = s.z;
    a?.placed?.('squirrel-chatter', { x, y: surfaceHeight(x, z) + Math.max(0.2, s.h || 0), z }, { level: 0.5, cue: a.effects.take('squirrel-chatter'), ref: 5, range: 50 });
  },
  event(run, e) {
    const w = run.work, H = w.hud, g = run.state.game;
    if (e.kind === 'toss') tone(run, [[320, 0, 0.09, 520]], { type: 'sine', level: 0.05 });
    else if (e.kind === 'fed') { H.flash(e.well ? msg('Just right, {who} trusts you more +{n}', 'Genau richtig, {who} traut dir mehr +{n}', { who: e.s.name, n: e.got }) : msg('Too far out for {who} +{n}', 'Zu weit draussen für {who} +{n}', { who: e.s.name, n: e.got }), e.well ? 'is-good' : '', 1.4); tone(run, [[1300, 0, 0.03], [1500, 0.05, 0.03]], { level: 0.045 }); if (e.trust >= SQ.handAt && !e.s.told) { e.s.told = true; H.flash(msg('{who} trusts you: Q, the nut in your hand', '{who} vertraut dir: Q, die Nuss in die Hand', { who: e.s.name }), 'is-gold', 2.2); chime(run); } } else if (e.kind === 'stolen') { H.flash('The nutcracker has it', 'is-bad', 1.5); tone(run, [[820, 0, 0.1, 640], [820, 0.16, 0.1, 640], [820, 0.32, 0.1, 640]], { type: 'sawtooth', level: 0.03 }); } else if (e.kind === 'fled' && e.why !== 'dog') { H.flash(e.why === 'hand' ? msg('Your hand jerked: {who} is off', 'Deine Hand hat gezuckt: {who} ist weg', { who: e.s.name }) : 'Slowly! You scare them', 'is-bad', 1.7); chime(run, false); } else if (e.kind === 'fled') { if (!(w.dogSaid > w.t - 4)) { w.dogSaid = w.t; H.flash('The dog! Everyone up the trees', 'is-bad', 1.8); chime(run, false); } } else if (e.kind === 'dog') { H.flash('Somebody is coming with a dog: E', 'is-gold', 2.2); tone(run, [[540, 0, 0.08, 420], [560, 0.22, 0.08, 420]], { type: 'square', level: 0.035 }); run.hooks.actions?.notify(); } else if (e.kind === 'asked') { H.flash(msg('«Of course, we wait» +{n}', '«Klar, wir warten» +{n}', { n: e.got }), 'is-good', 1.8); chime(run); run.hooks.actions?.notify(); } else if (e.kind === 'looks') tone(run, [[2100, 0, 0.03]], { level: 0.02 });
    else if (e.kind === 'friend') { squirrels.chatter(run, e.s); w.chat = 8; H.flash(e.first ? msg('{who} eats from your hand! +{n}', '{who} frisst dir aus der Hand! +{n}', { who: e.s.name, n: e.got }) : msg('{who} came back +{n}', '{who} ist wiedergekommen +{n}', { who: e.s.name, n: e.got }), 'is-gold', 2.4); chime(run); if (g.friends < 6 && !g.list.some((s) => s.state === 'about' && s.trust >= SQ.handAt)) w.away = 1.2; } else if (e.kind === 'all') { H.flash(msg('All six! +{n}', 'Alle sechs! +{n}', { n: e.got }), 'is-gold', 3); chime(run); }
  },
  after(run, ctx, dt, cm) {
    const w = run.work, g = run.state?.game, cam = ctx.camera, p = cm.entities.person;
    if (run.disposed || !g || run.phase === 'intro') return;
    dt = Math.min(dt, 0.05);
    const px = p.position.x, py = p.position.y, pz = p.position.z;
    // (nobody else to feed from the hand: up again by oneself)
    if (w.away > 0 && (w.away -= dt) <= 0 && g.hand && !g.hand.who) squirrels.hand(run);
    // the squirrels: down the trunk head first, on the ground, up again
    for (const o of w.list) {
      const s = o.s, G = o.model.group, trunk = s.h > 0.02 && ['down', 'climb', 'tree'].includes(s.state);
      G.visible = s.state !== 'tree';
      if (trunk) { const a = Math.atan2(px - s.tree.x, pz - s.tree.z) + 0.5 * Math.sin(s.i * 2 + s.h * 1.4), r = s.tree.girth ?? larchAt(s.h); G.position.set(s.tree.x + Math.sin(a) * r, grass(s.tree.x, s.tree.z) + s.h, s.tree.z + Math.cos(a) * r); const up = s.state === 'climb'; G.rotation.set(up ? -Math.PI / 2 : Math.PI / 2, up ? a + Math.PI : a, 0); if (G.visible) o.model.pose(dt, { run: 1.6, climb: up ? 1 : -1, far: G.position.distanceTo(cam.position) > 9 }); continue; }
      o.face += wrapPi(s.heading - o.face) * Math.min(1, dt * 12);
      const dx = Math.sin(o.face), dz = Math.cos(o.face), pitch = Math.atan2(surfaceHeight(s.x - dx * 0.2, s.z - dz * 0.2) - surfaceHeight(s.x + dx * 0.2, s.z + dz * 0.2), 0.4), still = s.state === 'come' && s.look, takes = s.state === 'take', sit = s.state === 'eat' || takes ? 1 : still ? 0.7 : s.speed < 0.1 ? (Math.sin(w.t * 0.8 + s.i) > 0.2 ? 0.95 : 0.15) : 0, has = s.state === 'eat' || (takes && s.t < SQ.hand.takeS * 0.45);
      o.tilt += (clamp(pitch, -0.7, 0.7) * (1 - 0.7 * sit) - o.tilt) * Math.min(1, dt * 9); // (hunched up it holds itself straight on a slope)
      o.near += ((takes ? 0.1 : 0) - o.near) * Math.min(1, dt * 9); // (right up to the hand)
      const x = s.x + dx * o.near, z = s.z + dz * o.near; G.position.set(x, grass(x, z), z); G.rotation.set(o.tilt, o.face, 0);
      o.model.pose(dt, { run: takes || s.state === 'eat' ? 0 : s.speed, sit, nut: has, reach: takes && !has, flick: still || (s.state === 'about' && Math.sin(w.t * 1.1 + s.i * 2) > 0.75), still, far: G.position.distanceTo(cam.position) > 9 });
    }
    // the nuts in the air and on the ground
    w.nuts.forEach((m, i) => { const n = g.lying[i]; m.visible = !!n; if (!n) return; const f = clamp(1 - n.fly / SQ.flyS, 0, 1), x = n.fromX + (n.x - n.fromX) * f, z = n.fromZ + (n.z - n.fromZ) * f, y0 = surfaceHeight(n.fromX, n.fromZ) + 1.35, y1 = grass(n.x, n.z) + 0.035; m.position.set(x, y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * (0.5 + n.d * 0.09), z); m.rotation.x = f * 9; });
    w.inHand.visible = w.kneel > 0.4 && !g.list.some((s) => s.state === 'take' && s.t < SQ.hand.takeS * 0.45); w.inHand.position.copy(w.palm).add(_p.set(Math.sin(p.heading) * 0.045, -0.012, Math.cos(p.heading) * 0.045)); // (between the fingertips)
    // the arc and the falling spot
    const s = w.pick, me = { x: px, z: pz }, showing = live(run) && !g.hand && s && s.state === 'about', yaw = s ? Math.atan2(s.x - px, s.z - pz) : p.heading;
    w.arc.arc.visible = !!showing; w.arc.spot.visible = live(run) && g.charge >= 0;
    if (showing) { const d = SQ.dare(s.trust); w.arc.show(me, yaw, d, d + SQ.band); }
    if (g.charge >= 0) { const d = reachOf(g.charge), x = px + Math.sin(yaw) * d, z = pz + Math.cos(yaw) * d; w.arc.spot.position.set(x, surfaceHeight(x, z) + 0.09, z); }
    // the nutcracker: down to the nut and off with it
    const C = g.cracker, B = w.bird.group;
    if (C) { const f = 1 - clamp(C.t / SQ.crackerFly, 0, 1), a = C.n.id * 1.9; w.birdTo = { x: C.n.x, z: C.n.z, a, t: 0 }; B.visible = true; const r = 11 * (1 - f); B.position.set(C.n.x + Math.sin(a) * r, surfaceHeight(C.n.x, C.n.z) + 0.1 + 6 * (1 - f) ** 1.6, C.n.z + Math.cos(a) * r); B.rotation.set(0.35 * (1 - f), a + Math.PI, 0); w.bird.pose(dt); } else if (w.birdTo) { const q = w.birdTo; q.t += dt; const r = 8 * q.t; B.position.set(q.x - Math.sin(q.a) * r, surfaceHeight(q.x, q.z) + 0.1 + 3.2 * q.t, q.z - Math.cos(q.a) * r); B.rotation.set(-0.35, q.a + Math.PI, 0); w.bird.pose(dt); if (q.t > 2.6) { w.birdTo = null; B.visible = false; } }
    squirrels.dogWalk(run, dt, cam, px, py, pz);
    w.cast.flush();
    // the camera down beside the hand
    if (g.hand && !w.fov0) w.fov0 = cam.fov;
    w.view = clamp(w.view + (g.hand ? dt / 0.6 : -dt / 0.45), 0, 1);
    if (w.view > 0) {
      const h = p.heading, S = Math.sin(h), Cc = Math.cos(h), small = innerHeight < 520 ? 1 : 0;
      if (g.hand) { const ex = px + S * 0.35 + Cc * (1.42 + 0.2 * small), ez = pz + Cc * 0.35 - S * (1.42 + 0.2 * small); w.eye.set(ex, Math.max(py + 0.62, surfaceHeight(ex, ez) + 0.35), ez); w.aim.set(px + S * 1.18 - Cc * 0.1, py + 0.3 - 0.12 * small, pz + Cc * 1.18 + S * 0.1); }
      const k = ease(w.view); _m.lookAt(w.eye, w.aim, UP); _q.setFromRotationMatrix(_m); cam.position.lerp(w.eye, k); cam.quaternion.slerp(_q, k); cam.fov = w.fov0 + (48 - w.fov0) * k; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    } else if (w.fov0) { cam.fov = w.fov0; cam.updateProjectionMatrix(); w.fov0 = 0; }
    // who they are
    for (const o of w.list) { const q = o.s, G = o.model.group, seen = live(run) && !g.hand && ['about', 'fetch', 'eat'].includes(q.state) && onScreen(_p.copy(G.position), cam), far = Math.hypot(q.x - px, q.z - pz); w.badges.show(`sq${q.i}`, cam, seen && (q === s || q.trust >= SQ.handAt || far < 7) ? { x: G.position.x, y: G.position.y + 0.62, z: G.position.z } : null, { text: q.friend ? `${q.name} ♥` : q.name, share: q === s || q.trust > 0.4 ? q.trust : null, tone: q.trust >= SQ.handAt ? 'go' : q === s ? 'blue' : '' }); }
  },
  dogWalk(run, dt, cam, px, py, pz) {
    const w = run.work, g = run.state.game, D = g.dog, on = D.state !== 'away', f = w.walker, dog = w.dog;
    f.shown = on; dog.group.visible = w.leash.visible = on;
    if (!on) { w.placed = false; w.badges.show('dog', cam, null, null); return; }
    const q = alongPath(D.s), v = D.state === 'walks' ? SQ.dog.speed * (D.asked ? 1.5 : 1) : 0, sx = Math.cos(q.heading), sz = -Math.sin(q.heading), x = q.x - Math.sin(q.heading) * 1.1 - sx * 0.35, z = q.z - Math.cos(q.heading) * 1.1 - sz * 0.35;
    if (!w.placed) { w.placed = true; f.place(x, z, q.heading, (_o, a, b) => surfaceHeight(a, b)); w.dogYaw = q.heading; }
    f.step(dt, x, z, q.heading, (_o, a, b) => surfaceHeight(a, b));
    if (D.state === 'waits') f.look(dt, _p.set(px, py + 1.5, pz));
    const dx = q.x + sx * 0.3, dz = q.z + sz * 0.3; w.dogYaw += wrapPi(q.heading - w.dogYaw) * Math.min(1, dt * 6);
    dog.pose(dt, { x: dx, y: surfaceHeight(dx, dz), z: dz, yaw: w.dogYaw, v, nose: 0.15 + 0.35 * Math.max(0, Math.sin(w.t * 0.8)), tail: 0.8, pull: D.state === 'walks' ? 0.4 : 0, ears: 0.8, down: D.state === 'waits', look: 0 });
    const hand = f.palm(0, _p), neck = _a.set(dx + Math.sin(w.dogYaw) * 0.2, surfaceHeight(dx, dz) + (D.state === 'waits' ? 0.3 : 0.52), dz + Math.cos(w.dogYaw) * 0.2), L = hand.distanceTo(neck); w.leash.position.lerpVectors(hand, neck, 0.5); w.leash.scale.set(1, 1, L); w.leash.lookAt(neck);
    const near = dogDist(g), can = D.state === 'walks' && !D.asked && D.s < dogAt() && near > SQ.dog.ask[0] && near < SQ.dog.ask[1];
    w.badges.show('dog', cam, live(run) && D.s < dogAt() + 4 && !g.hand ? { x, y: surfaceHeight(x, z) + 2.05, z } : null, D.state === 'waits' ? { text: 'They wait', tone: 'go', share: D.t / SQ.dog.waitS, edge: near } : can ? { text: 'Ask them to wait', key: 'E', tone: 'warn', pulse: true, edge: near } : { text: 'A dog', edge: near }, () => ask(g));
  }
};
export const SQUIRREL_FEATURES = { squirrels };
