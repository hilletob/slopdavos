import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { LAP_LENGTH, TRACK_LANES, trackPoint } from './missions-data-ice.js';
import { createBlades, placeBlades, poseSkater, rinkSound, trackIceY } from './missions-ice.js';
import { cheerArms } from './missions-sport.js';
import { PersonCrowd, PersonRig } from './pedestrians.js';
import { particles } from './missions-kit.js';
import { FX_SHARE } from './missions-fx.js';
import { Cast, OUTFITS, BONES as B, beanie, neckRing, part, rod } from './mission-people.js';
import { live, num, styleOnce, walkerBack } from './missions-blaulicht.js';
import { chosenFigure } from './player-figure.js';
import { QUALITY } from './quality.js';
import { t } from './i18n.js';
import { el } from './dom.js';
import { boardPlace, sponsorBoards } from './sponsor-boards.js';
import { CHANGES, CORNER, HALF_STRAIGHT, OUTER, SK, SK_TEXT, createDuel, changeText, inBend, leadOf, needle, nextChange, raceTime, rollOut, skaterPose, startOf, stepDuel } from './missions-data-skating.js';

// js/missions-skating.js
// The runtime of the 1000 m in a pair (js/missions-data-skating.js has the race): one feature, `speedDuel`. Both skaters are the
// game's converted figures in racing suits (js/mission-people.js), posed by js/missions-ice.js poseSkater; the lanes' cones (they
// fly when somebody runs into them), the lines, the way across at the changes painted on the ice, spectators along the home
// straight. The camera follows the track behind the player and opens up with the speed. The display: the stroke's bar with its
// mark, the legs, the lead over the other. All of it goes with the run.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _e = new THREE.Euler();

const suit = (top, top2, band) => ({
  top, top2, split: 1.16, hem: 0.88, puff: 0, legs: top2, hands: top, shoes: 0x15171b,
  gear: (h) => [...beanie(h, top, top), neckRing(h, top2, { y0: 1.45, y1: 1.51 }), part(rod([-0.196, 1.25, -0.012], [-0.203, 1.185, -0.012], 0.056, 12), band, B.UPPER_ARM_R)]
});
OUTFITS.skateInner = suit(0x1f6fd6, 0x12213f, 0xffffff);
OUTFITS.skateOuter = suit(0xf07a1a, 0x23262d, 0xd21f1b);

const CSS = `
.skt { position: fixed; left: 50%; bottom: max(56px, env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 12; width: 360px; padding: 9px 14px 11px; pointer-events: none; font: 600 12px/1.2 system-ui, sans-serif; font-variant-numeric: tabular-nums; }
.skt[hidden] { display: none; } .skt-row { display: flex; align-items: center; gap: 10px; } .skt-row + .skt-row { margin-top: 7px; } .skt-row > b { width: 46px; font-weight: 600; opacity: 0.75; } .skt-row > small { width: 58px; text-align: right; font-size: 12px; }
.skt-bar { position: relative; flex: 1; height: 16px; border-radius: 8px; background: rgba(255, 255, 255, 0.13); overflow: hidden; }
.skt-bar > i { position: absolute; top: 0; bottom: 0; background: rgba(74, 222, 128, 0.35); } .skt-bar > u { position: absolute; top: 0; bottom: 0; background: #4ade80; } .skt-bar > span { position: absolute; top: 0; bottom: 0; width: 4px; margin-left: -2px; border-radius: 2px; background: #fff; box-shadow: 0 0 6px #000; }
.skt-legs { height: 9px; } .skt-legs > span { left: 0; width: 100%; margin: 0; box-shadow: none; transform-origin: left; background: #4ade80; }
.skt-legs.is-low > span { background: #ff7a6b; } .skt-legs.is-out > span { background: #ffc83d; }
.skt-lead { position: fixed; left: 50%; top: calc(max(12px, env(safe-area-inset-top)) + 72px); transform: translateX(-50%); z-index: 12; pointer-events: none; text-align: center; color: #fff; text-shadow: 0 2px 8px rgba(0, 0, 0, 0.8); }
.skt-lead strong { display: block; font: 800 25px/1.1 system-ui, sans-serif; font-variant-numeric: tabular-nums; } .skt-lead em { display: block; margin-top: 5px; font: 800 20px/1.15 system-ui, sans-serif; font-style: normal; opacity: 0; transition: opacity 0.2s; }
.skt-lead em.is-on { opacity: 1; } .skt-lead .is-good { color: #8df0b4; } .skt-lead .is-bad { color: #ff9484; } .skt-lead .is-gold { color: #ffd45e; }
body.touch-enabled .skt { bottom: auto; top: calc(max(12px, env(safe-area-inset-top)) + 132px); width: 260px; padding: 6px 10px 8px; }
@media (max-height: 480px) { body.touch-enabled .skt { top: calc(max(20px, env(safe-area-inset-top)) + 92px); left: 52%; width: 240px; } .skt-lead { top: calc(max(20px, env(safe-area-inset-top)) + 56px); left: 52%; } .skt-lead strong { font-size: 18px; } .skt-lead em { font-size: 15px; margin-top: 2px; } }
@media (max-width: 820px) and (min-height: 481px) { .skt-lead { top: calc(max(12px, env(safe-area-inset-top)) + 150px); } body.touch-enabled .skt { top: calc(max(12px, env(safe-area-inset-top)) + 226px); } }
`;

const matIce = (hex, opacity = 0.85) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
/** A ribbon on the ice from s0 to s1, its middle at off(k) */
function ribbon(s0, s1, off, width, y, hex, opacity, dash = 0) {
  const pos = [], idx = [], n = Math.ceil((s1 - s0) / 1.6);
  for (let i = 0; i <= n; i++) {
    const k = i / n, s = s0 + (s1 - s0) * k, a = trackPoint(s, off(k) - width / 2), b = trackPoint(s, off(k) + width / 2);
    pos.push(a.x, y, a.z, b.x, y, b.z);
    if (i < n && (!dash || Math.floor((s - s0) / dash) % 2 === 0)) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, matIce(hex, opacity));
  m.renderOrder = 1;
  return m;
}

const G = (run) => run.state?.game;

const speedDuel = {
  // (js/missions.js hides the game's own controls while this is true; a touch screen keeps its stick: it leans and changes lanes)
  ownControls: () => !document.body.classList.contains('touch-enabled'),
  setup(run) {
    styleOnce('skating-css', CSS);
    const y = trackIceY(), w = run.skt = { y, push: false, held: false, cam: null, flash: 0, t: 0, phase: [0, 0], effort: [0, 0], cones: [], loose: [], glow: 0 };
    // the cones: along the inner kerb, between the lanes in the bends
    const spots = [];
    for (let s = 0; s < LAP_LENGTH; s += 6) spots.push({ s, off: TRACK_LANES.inner - TRACK_LANES.line, hex: 0xff5a1f });
    for (const c0 of [HALF_STRAIGHT, 2 * HALF_STRAIGHT + CORNER]) for (let s = 3; s < CORNER; s += 6) spots.push({ s: c0 + s, off: TRACK_LANES.divider - TRACK_LANES.line, hex: 0x2f6bff });
    const geo = new THREE.ConeGeometry(0.11, 0.3, 10).translate(0, 0.15, 0), mesh = w.coneMesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), spots.length), c = new THREE.Color();
    w.cones = spots.map((o, i) => { const p = trackPoint(o.s, o.off); mesh.setColorAt(i, c.set(o.hex)); return { s: o.s, x: p.x, z: p.z, inner: o.hex === 0xff5a1f }; });
    mesh.frustumCulled = false; mesh.castShadow = true;
    run.group.add(run.storage(mesh));
    // the lines on the ice: the finish, the two starts, the edge between the lanes, the ways across
    const across = (s, o0, o1, hex, wide) => { const a = trackPoint(s, o0), b = trackPoint(s, o1), L = Math.hypot(b.x - a.x, b.z - a.z), m = new THREE.Mesh(new THREE.PlaneGeometry(wide, L).rotateX(-Math.PI / 2), matIce(hex, 0.95)); m.position.set((a.x + b.x) / 2, y + 0.016, (a.z + b.z) / 2); m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); m.renderOrder = 1; run.group.add(m); };
    const i0 = TRACK_LANES.inner - TRACK_LANES.line, d0 = TRACK_LANES.divider - TRACK_LANES.line, o0 = TRACK_LANES.outer - TRACK_LANES.line;
    across(0, i0, o0, 0xd8202a, 0.28);
    across(startOf(true) + 0.7, i0, d0, 0x1c56c8, 0.12); across(startOf(false) + 0.7, d0, o0, 0x1c56c8, 0.12);
    run.group.add(ribbon(0, HALF_STRAIGHT, () => d0, 0.08, y + 0.013, 0x2f6bff, 0.7));
    w.ways = CHANGES.map((_q, i) => { const from = i ? OUTER : 0, to = i ? 0 : OUTER, m = ribbon(CHANGES[0].from + 6, CHANGES[0].to - 8, (k) => { const e = clamp((k - 0.12) / 0.7, 0, 1); return from + (to - from) * e * e * (3 - 2 * e); }, 0.5, y + 0.014, 0x37d67a, 0.6, 3.2); m.visible = false; run.group.add(m); return m; });
    // the advertising along the home straight and in the bends, at the ice's outer edge
    w.boards = sponsorBoards(Array.from({ length: QUALITY.mobile ? 14 : 24 }, (_, i, n = QUALITY.mobile ? 14 : 24) => { const p = trackPoint((i + 0.5) * LAP_LENGTH / n, TRACK_LANES.ice - TRACK_LANES.line + 0.7); return boardPlace(groundHeight, p.x, p.z, p.heading + Math.PI / 2, { h: 0.75 }); }));
    run.group.add(w.boards);
    // the skaters
    const cast = w.cast = new Cast(run, 2);
    w.people = [cast.add({ model: chosenFigure(), outfit: 'skateInner', seed: 0.3 }), cast.add({ model: 'm02', outfit: 'skateOuter', seed: 0.8, tall: 1.03 })];
    w.blades = w.people.map(() => { const b = createBlades(); run.group.add(b); return b; });
    // the spectators along the home straight, behind the ice's edge
    const people = [], n = QUALITY.mobile ? 10 : 26, crowd = w.crowd = new PersonCrowd(n, { farDistance: 60, castShadow: false });
    for (let i = 0; i < n; i++) {
      const s = LAP_LENGTH - 16 + i * (QUALITY.mobile ? 3.4 : 1.6) + Math.sin(i * 7.1) * 0.5, p = trackPoint(s, TRACK_LANES.ice - TRACK_LANES.line + 1.5 + (i % 3) * 0.8), rig = new PersonRig({ seed: (i * 0.618034) % 1, female: i % 2 === 1, hair: (i * 0.37) % 1, scale: 0.94 + ((i * 0.23) % 0.12) });
      people.push({ rig, x: p.x, z: p.z, yaw: p.heading + Math.PI / 2, ph: i * 1.7 });
    }
    w.ground = (_o, x, z) => groundHeight(x, z);
    w.watchers = people.filter((q) => { q.rig.reset(q.x, q.z, q.yaw, w.ground); return true; });
    for (const m of crowd.meshes) run.group.add(m);
    speedDuel.display(run);
    run.button('up', null);
    run.actions([
      { id: 'skt-push', kind: 'hold', primary: true, label: 'Push off on the mark', touchLabel: 'Push', icon: 'i-press', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', run: (on) => { w.push ||= !!on; } },
      { id: 'skt-out', kind: 'hold', primary: true, label: 'All out', touchLabel: 'All out', icon: 'i-bolt', glyph: '»', keys: ['KeyW'], kbd: ['W'], keyboard: false, pad: 'b', run: (on) => { w.out = !!on; } },
      { kind: 'hint', kbd: ['A', 'D'], label: 'lean in, change lanes' }, { kind: 'hint', kbd: ['S'], label: 'brake' }
    ], { replace: true });
    run.vehiclePanel({ mode: 'person', label: 'Skates', speed: () => G(run)?.me.v || 0, topSpeedKmh: 60, camera: false });
    run.cleanups.push(() => walkerBack(run));
  },
  display(run) {
    const w = run.skt, hud = el('div', 'panel skt'), row = (name, bar, small) => { const r = el('div', 'skt-row'); r.append(el('b', null, t(name)), bar); if (small) r.append(small); hud.append(r); };
    const bar = el('div', 'skt-bar'), good = el('i'), mark = el('u'), pin = el('span'), kmh = el('small', null, ''), legs = el('div', 'skt-bar skt-legs'), fill = el('span');
    const X = w.X = (n) => clamp((n / SK.late) * 100, 0, 100);
    good.style.left = `${X(1 - SK.good)}%`; good.style.width = `${X(1 + SK.good) - X(1 - SK.good)}%`; mark.style.left = `${X(1 - SK.perfect)}%`; mark.style.width = `${X(1 + SK.perfect) - X(1 - SK.perfect)}%`;
    bar.append(good, mark, pin); legs.append(fill);
    row('Stroke', bar, kmh); row('Legs', legs, el('small', null, ''));
    const lead = el('div', 'skt-lead'), big = el('strong', null, ''), word = el('em', null, '');
    lead.append(big, word);
    document.body.append(hud, lead);
    hud.hidden = true;
    w.ui = { hud, pin, kmh, legs, fill, lead, big, word };
    run.cleanups.push(() => { hud.remove(); lead.remove(); });
  },
  say(run, text, kind = '', s = 1.6) { const w = run.skt; w.ui.word.textContent = t(text); w.ui.word.className = `is-on ${kind}`; w.flash = s; },
  reset(run) {
    const w = run.skt, cm = run.hooks.controllerManager;
    run.state.game = createDuel(1 + Math.floor(Math.random() * 1e6));
    Object.assign(w, { push: false, out: false, cam: null, flash: 0, loose: [], phase: [0, 0], effort: [0, 0], cheer: 0 });
    w.ui.word.className = ''; w.ui.big.textContent = ''; w.ui.hud.hidden = false;
    w.cones.forEach((c, i) => w.coneMesh.setMatrixAt(i, _m.makeTranslation(c.x, w.y, c.z)));
    w.coneMesh.instanceMatrix.needsUpdate = true;
    run.workParticles?.clear();
    cm.setEntityHidden?.('person', true);
    cm.personDriver = () => speedDuel.hold(run);
    cm.personPoser = (_dt, p) => { p.rig.placed = true; };
    speedDuel.hold(run);
    run.lastPos.copy(cm.entities.person.position);
  },
  /** The game's walker goes along unseen */
  hold(run) {
    const g = G(run), p = run.hooks.controllerManager.entities.person;
    if (!g) return;
    const at = skaterPose(g.me);
    p.position.set(at.x, run.skt.y, at.z); p.heading = at.heading; p.speed = g.me.v; p.verticalVel = 0;
  },
  key(run, e) {
    if (run.phase === 'intro' || e.code !== 'Space') return;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
    if (!e.repeat) run.skt.push = true;
  },
  update(run, _ctx, dt, cm) {
    const w = run.skt, g = G(run), k = cm.keys;
    if (!g || !live(run)) return;
    // (Space is kept from the game, so it starts the run itself)
    if (run.phase === 'ready' && w.push) { run.phase = 'running'; run.startedAt = run.gameClock || 0; run.ui.panel.dataset.phase = 'running'; }
    if (run.phase !== 'running') return;
    const first = g.phase === 'wait', input = { push: w.push && !first, allOut: num(k.forward) > 0.75 || !!w.out, brake: num(k.backward), steer: clamp(num(k.left) - num(k.right), -1, 1), any: true };
    w.push = false;
    let left = Math.min(dt, 0.1);
    while (left > 1e-6) { const s = Math.min(left, 1 / 60); stepDuel(g, input, s); input.push = false; left -= s; }
    if (g.phase !== 'race') run.startedAt = run.gameClock || 0; // (the clock runs from the gun on)
    else if (g.over && g.me.done !== null) run.startedAt = (run.gameClock || 0) - g.me.done * 1000; // (to the line, not to the frame)
    for (const e of g.events.splice(0)) speedDuel.event(run, g, e);
    speedDuel.hold(run);
    run.lastPos.copy(cm.entities.person.position);
  },
  event(run, g, e) {
    const w = run.skt, S = (x, c, s) => speedDuel.say(run, x, c, s);
    if (e.kind === 'call') S('Go to the start', '', 1.2);
    else if (e.kind === 'ready') S('Ready!', 'is-gold', 2.6);
    else if (e.kind === 'gun') { S('Go!', 'is-good', 0.8); rinkSound(run, 'shot', 1); run.audio?.thump?.(0.8); }
    else if (e.kind === 'false') { S('False start! One more and you are out', 'is-bad', 2.2); rinkSound(run, 'whistle'); }
    else if (e.kind === 'disqualified') S('Disqualified', 'is-bad', 3);
    else if (e.kind === 'reaction') { if (e.s < 0.35) S(SK_TEXT.reaction(e.s), 'is-good', 1.1); rinkSound(run, 'skate', 1.6); }
    else if (e.kind === 'stroke') {
      rinkSound(run, 'skate', e.hit === 'perfect' ? 1.7 : 1);
      w.hit = e.hit; w.glow = 0.3;
      if (e.hit === 'perfect' && g.series > 0 && g.series % 10 === 0) S(`${g.series} ×`, 'is-gold', 0.8); else if (e.hit === 'late') S('Too late', 'is-bad', 0.6);
    } else if (e.kind === 'stumble') { S('Too early', 'is-bad', 0.8); rinkSound(run, 'stop', 0.5); }
    else if (e.kind === 'cone') { S('A cone!', 'is-bad', 1); rinkSound(run, 'pass', 1); speedDuel.kick(run, g); }
    else if (e.kind === 'change') S(changeText({ priority: e.priority }), e.priority ? 'is-good' : 'is-gold', 2.6);
    else if (e.kind === 'hindered' || e.kind === 'wrongLane') { S(SK_TEXT.penalty(e.kind, e.ms), 'is-bad', 2.6); rinkSound(run, 'whistle'); }
    else if (e.kind === 'split' && e.n < 3) { const r = g.rivalSplits[e.n - 1]; S(SK_TEXT.split(g, e.n), r === undefined || r > e.t ? 'is-good' : '', 2.6); w.cheer = 2.5; rinkSound(run, 'cheer'); if (e.n === 2) rinkSound(run, 'post'); }
    else if (e.kind === 'finish') { S(raceTime(e.t), e.won ? 'is-gold' : '', 6); w.cheer = 7; rinkSound(run, 'cheer'); rinkSound(run, 'horn'); }
  },
  /** The cone he ran into flies */
  kick(run, g) {
    const w = run.skt, k = g.me, m = ((k.s % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
    let best = -1, bd = 1e9;
    w.cones.forEach((c, i) => { const p = skaterPose(k), d = Math.hypot(c.x - p.x, c.z - p.z) + (Math.abs(c.s - m) > 12 ? 20 : 0); if (d < bd && !w.loose.some((l) => l.i === i)) { bd = d; best = i; } });
    if (best < 0 || bd > 5) return;
    const p = skaterPose(k), c = w.cones[best];
    w.loose.push({ i: best, x: c.x, y: 0, z: c.z, vx: Math.sin(p.heading) * k.v * 0.7, vy: 2.2, vz: Math.cos(p.heading) * k.v * 0.7, r: 0 });
  },
  after(run, ctx, dt) {
    const w = run.skt, g = G(run);
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt;
    if (!live(run) && run.phase !== 'intro' && g.phase === 'race') rollOut(g, dt);
    [g.me, g.rival].forEach((k, i) => speedDuel.skater(run, g, k, i, dt));
    w.cast.flush();
    // the cones on their way
    for (const c of w.loose) {
      if (Math.hypot(c.vx, c.vz) < 0.05 && c.y <= 0) continue;
      c.vy -= 9.81 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt; c.r += dt * Math.hypot(c.vx, c.vz) * 1.4;
      if (c.y < 0) { c.y = 0; c.vy = Math.abs(c.vy) > 1 ? -c.vy * 0.3 : 0; const f = Math.exp(-dt * 1.1); c.vx *= f; c.vz *= f; }
      w.coneMesh.setMatrixAt(c.i, _m.compose(_p.set(c.x, w.y + c.y + 0.08, c.z), _q.setFromEuler(_e.set(Math.PI / 2, c.r * 0.3, c.r)), _s)); w.coneMesh.instanceMatrix.needsUpdate = true;
    }
    const next = live(run) && g.phase === 'race' ? nextChange(g) : null;
    w.ways.forEach((m, i) => { m.visible = !!next && next.i === i && !next.done; if (m.visible) m.material.opacity = 0.5 + 0.25 * Math.sin(w.t * 7); });
    // the spectators: turning after the race, arms up when it passes
    w.cheer = Math.max(0, (w.cheer || 0) - dt);
    w.crowd.begin();
    for (const q of w.watchers) { q.rig.update(dt, q.x, q.z, q.yaw, w.ground); if (w.cheer > 0) cheerArms(q.rig, (q.ph += dt * 6), 1); w.crowd.add(q.rig, 0); }
    w.crowd.end();
    if (run.phase !== 'intro') speedDuel.camera(run, g, ctx.camera, dt);
    run.workParticles?.update(dt, ctx.camera);
    speedDuel.draw(run, g, dt);
  },
  skater(run, g, k, i, dt) {
    const w = run.skt, f = w.people[i], at = skaterPose(k), waiting = g.phase !== 'race', T = (inBend(k.s) ? SK.period.bend : SK.period.straight) * (0.55 + 0.45 * clamp(k.v / SK.period.full, 0, 1));
    f.shown = true;
    const want = (k.side > 0 ? 0 : Math.PI) + Math.PI * clamp(k.t / T, 0, 1);
    w.phase[i] = want;
    const done = k.done !== null, effort = waiting ? 0 : done ? 0.12 : k.v < 0.4 ? 0.3 : k.t < T * 1.5 ? 1 : 0.3;
    w.effort[i] += (effort - w.effort[i]) * Math.min(1, dt * 6);
    // (at the start: low over the front leg; at speed the back flat, on the straight one arm swings, after the finish upright)
    const ready = g.phase === 'ready', crouch = waiting ? (ready ? 0.72 : 0.2) : done ? 0.3 : 0.55 + 0.45 * clamp(k.v / 8, 0, 1);
    k.crouch = (k.crouch ?? 0.2) + (crouch - (k.crouch ?? 0.2)) * Math.min(1, dt * 6);
    const r = poseSkater(f.rig, at.x, w.y, at.z, at.heading, { crouch: k.crouch, phase: want, push: w.effort[i], lean: k.lean, arms: done ? 'back' : 'swing' });
    placeBlades(w.blades[i], r.feet);
    // the ice off the pushing blade
    if (k.v > 3 && k.t < 0.09 && !waiting && Math.random() < 0.7) {
      const foot = r.feet[k.side > 0 ? 1 : 0], pb = particles(run);
      for (let j = 0; j < 3 * FX_SHARE; j++) pb.spawn({ x: foot.x, y: w.y + 0.04, z: foot.z, vx: Math.sin(at.heading) * k.v * 0.5 + (Math.random() - 0.5) * 2, vy: 0.3 + Math.random() * 0.6, vz: Math.cos(at.heading) * k.v * 0.5 + (Math.random() - 0.5) * 2, gravity: 6, life: 0.3, size0: 0.025, size1: 0.11, alpha: 0.55, r: 0.93, g: 0.97, b: 1, kind: 'smoke' });
    }
  },
  camera(run, g, cam, dt) {
    const w = run.skt, k = g.me, C = w.cam || (w.cam = { back: 5.2, off: k.off, fov: cam.fov, fov0: cam.fov, x: null }), e = (r) => 1 - Math.exp(-r * dt);
    if (!w.fovBack) { w.fovBack = cam.fov; run.cleanups.push(() => { cam.fov = w.fovBack; cam.updateProjectionMatrix(); }); }
    const fast = clamp(k.v / 14, 0, 1), wait = g.phase !== 'race';
    C.back += ((wait ? 3.9 : 4.5 + fast * 0.5) - C.back) * e(2); C.off += (k.off - C.off) * e(3.5);
    // (behind him along the lane, a little to the outside in the bend, so that the way ahead stays open)
    const p = trackPoint(k.s - C.back, C.off + 0.55), l = trackPoint(k.s + 5.5, C.off * 0.6 + k.off * 0.4 - 0.2), y = w.y + 2.05 - fast * 0.25;
    if (C.x === null) Object.assign(C, { x: p.x, z: p.z, lx: l.x, lz: l.z });
    C.x += (p.x - C.x) * e(14); C.z += (p.z - C.z) * e(14); C.lx += (l.x - C.lx) * e(10); C.lz += (l.z - C.lz) * e(10);
    cam.position.set(C.x, y, C.z);
    cam.lookAt(C.lx, w.y + 0.85, C.lz);
    cam.rotateZ(-k.lean * 0.12);
    const fov = w.fovBack + fast * 9;
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * e(3); cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  },
  draw(run, g, dt) {
    const w = run.skt, U = w.ui, k = g.me, race = g.phase === 'race';
    if (w.flash > 0 && (w.flash -= dt) <= 0) U.word.className = '';
    w.glow = Math.max(0, w.glow - dt);
    U.hud.hidden = run.phase === 'intro' || run.phase === 'done';
    U.pin.style.left = `${w.X(race && g.reaction !== null ? needle(k) : 0).toFixed(1)}%`;
    U.pin.style.background = w.glow > 0 ? (w.hit === 'perfect' ? '#4ade80' : w.hit === 'good' ? '#fff' : '#ff9484') : '#fff';
    const kmh = `${Math.round(k.v * 3.6)} km/h`;
    if (U.kmh.textContent !== kmh) U.kmh.textContent = kmh;
    U.fill.style.transform = `scaleX(${k.legs.toFixed(3)})`;
    U.legs.classList.toggle('is-low', k.legs < SK.legs.tired); U.legs.classList.toggle('is-out', k.legs >= SK.legs.tired && !!w.out);
    let text = '', cls = '';
    if (race && live(run) && g.t > 3) { const d = leadOf(g); text = `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(0)} m${g.draft ? ` · ${t('out of the wind')}` : ''}`; cls = d >= 0 ? 'is-good' : 'is-bad'; }
    if (U.big.textContent !== text) { U.big.textContent = text; U.big.className = cls; }
  }
};

export const SKATING_FEATURES = { speedDuel };
