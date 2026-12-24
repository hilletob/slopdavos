import * as THREE from 'three/webgpu';
import { Interior, VENUES, buildVenue, makeCrowd, nod, raiseArm, roomLayout } from './missions-fun.js';
import { APRES_BEAT, APRES_RHYTHM, apresAdvance, apresDown, apresGame, apresMult, apresPart, apresPoints, apresTap, apresUp } from './missions-data-apres.js';
import { Cast, POSES, Poser, between, ease, fewer } from './mission-people.js';
import { chosenFigure } from './player-figure.js';
import { rescueHud, styleOnce } from './missions-blaulicht.js';
import { live } from './police-kit.js';
import { msg } from './messages.js';
import { t as tr } from './i18n.js';
import { el } from './dom.js';

// js/missions-apres.js
// The runtime of the party at the Bolgenschanze (js/missions-data-apres.js has the rules): the hut and its DJ from
// js/missions-fun.js, the player in front of the stage and the two dancers on it as real figures (js/mission-people.js)
// who do the moves with their whole body, the crowd that does what the player does, more of it the better it goes; the
// notes come down three lanes. The clock is the music's.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k;
const UP = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _c = new THREE.Color();
const LANES = ['L', 'J', 'R'], AHEAD = 1.9; // s of notes one sees
const KEY = { KeyA: 'L', ArrowLeft: 'L', KeyD: 'R', ArrowRight: 'R', Space: 'J', ArrowUp: 'J', KeyW: 'J', KeyJ: 'J' };

// --- The moves (a figure's own frame, js/mission-people.js POSES: x to its left, z ahead) -------------------------------------
const FEET = { feet: [[0.17, 0.08, 0.02], [-0.17, 0.08, 0.02]], feetR: [[0, 0.25, 0], [0, -0.25, 0]], knees: [[0.25, 0, 1], [-0.25, 0, 1]] };
const GROOVE = { ...POSES.stand, ...FEET, hip: [0, 0.9, 0], spine: [0.06, 0, 0], hands: [[0.27, 1.2, 0.3], [-0.27, 1.2, 0.3]], elbows: [[0.7, -0.9, -0.2], [-0.7, -0.9, -0.2]] };
const SIDE = (s) => ({ ...GROOVE, hip: [0.13 * s, 0.87, 0], hipR: [0, 0, -0.1 * s], spine: [0.02, 0, -0.2 * s], head: [0, 0.35 * s, -0.12 * s], hands: s > 0 ? [[0.62, 1.72, 0.12], [0.06, 1.66, 0.3]] : [[-0.06, 1.66, 0.3], [-0.62, 1.72, 0.12]], elbows: [[0.6, -0.8, 0.1], [-0.6, -0.8, 0.1]], feet: s > 0 ? [[0.36, 0.08, 0.02], [-0.12, 0.1, -0.02]] : [[0.12, 0.1, -0.02], [-0.36, 0.08, 0.02]] });
const HIGH = { ...GROOVE, hip: [0, 0.97, 0], spine: [-0.05, 0, 0], head: [-0.12, 0, 0], hands: [[0.27, 1.98, 0.1], [-0.27, 1.98, 0.1]], elbows: [[1, 0, -0.1], [-1, 0, -0.1]], feet: [[0.14, 0.1, -0.03], [-0.14, 0.1, -0.03]], feetR: [[0.5, 0.2, 0], [0.5, -0.2, 0]] };
const LOW = { ...GROOVE, hip: [0, 0.44, -0.16], hipR: [0.5, 0, 0], spine: [0.42, 0, 0], head: [-0.5, 0, 0], hands: [[0.24, 0.5, 0.34], [-0.24, 0.5, 0.34]], elbows: DOWN(), feet: [[0.2, 0.09, 0], [-0.2, 0.09, 0]], feetR: [[0.25, 0.3, 0], [0.25, -0.3, 0]], knees: [[0.55, 0.1, 1], [-0.55, 0.1, 1]] };
function DOWN() { return [[0.8, -0.6, -0.2], [-0.8, -0.6, -0.2]]; }
const MOVE = { L: SIDE(1), R: SIDE(-1), J: HIGH };
/** The body `age` s after the move, `low` 0..1 down in the squat, `bounce` 0..1 of the beat: { pose, air } */
function bodyOf(move, age, low, bounce) {
  const k = move && age < 0.5 ? (age < 0.07 ? age / 0.07 : 1 - ease((age - 0.16) / 0.34)) : 0;
  const base = { ...GROOVE, hip: [0, GROOVE.hip[1] - 0.05 * bounce, 0] };
  let pose = k > 0 ? between(base, MOVE[move], clamp(k, 0, 1)) : base;
  if (low > 0.01) pose = between(pose, LOW, low);
  return { pose, air: move === 'J' && age < 0.36 ? 0.27 * Math.sin((age / 0.36) * Math.PI) * (1 - low) : 0 };
}

const CSS = `
.apr { position: fixed; left: 62%; bottom: calc(66px + env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 13; width: 330px; height: 46vh; pointer-events: none; } .apr[hidden] { display: none; }
.apr-lane { position: absolute; top: 0; bottom: 0; width: 33.33%; background: linear-gradient(180deg, rgba(10, 10, 18, 0), rgba(10, 10, 18, 0.55) 45%); border-left: 1px solid rgba(255, 255, 255, 0.1); box-sizing: border-box; }
.apr-hit { position: absolute; left: 50%; bottom: 8px; width: 76px; height: 54px; margin-left: -38px; border-radius: 14px; box-sizing: border-box; border: 3px solid rgba(255, 255, 255, 0.5); background: rgba(10, 10, 18, 0.55); display: grid; place-items: center; font: 900 26px/1 system-ui, sans-serif; color: rgba(255, 255, 255, 0.6); transition: background 0.1s, border-color 0.1s; } .apr-hit small { font: 700 10px/1 system-ui, sans-serif; opacity: 0.8; }
.apr-hit.is-perfect { background: #ffc83d; border-color: #fff2c4; color: #201600; } .apr-hit.is-good { background: #1f9d6b; border-color: #b9f5d8; color: #fff; } .apr-hit.is-bad { background: #a8322a; border-color: #ffb0a6; color: #fff; }
.apr-n { position: absolute; bottom: 8px; width: 72px; height: 50px; margin-left: -36px; border-radius: 13px; display: grid; place-items: center; font: 900 27px/1 system-ui, sans-serif; color: #fff; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.5), inset 0 0 0 2px rgba(255, 255, 255, 0.55); will-change: transform; } .apr-n[hidden] { display: none; }
.apr-n[data-m=L] { background: #2f7fe0; } .apr-n[data-m=J] { background: #e8751a; } .apr-n[data-m=R] { background: #c83aa0; } .apr-n[data-m=Q] { background: #3a3d4a; width: 96%; left: 2%; margin: 0; font-size: 24px; letter-spacing: 6px; } .apr-n.is-show { opacity: 0.4; box-shadow: none; }
.apr-say { position: absolute; left: 50%; top: -6px; transform: translate(-50%, -100%); white-space: nowrap; padding: 7px 16px; border-radius: 12px; background: rgba(10, 10, 18, 0.8); font: 800 19px/1.1 system-ui, sans-serif; color: #fff; } .apr-say.is-show { background: #2f7fe0; } .apr-say.is-answer { background: #ffc83d; color: #201600; } .apr-say.is-squat { background: #e0442e; } .apr-say[hidden] { display: none; }
.apr-down { position: absolute; left: 0; right: 0; bottom: 8px; height: 54px; border-radius: 14px; background: rgba(10, 10, 18, 0.85); box-shadow: inset 0 0 0 3px #e0442e; overflow: hidden; display: grid; place-items: center; font: 900 19px/1 system-ui, sans-serif; color: #fff; } .apr-down[hidden] { display: none; } .apr-down > i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; background: rgba(224, 68, 46, 0.65); transform-origin: left; } .apr-down > span { position: relative; } .apr-down.is-now { box-shadow: inset 0 0 0 4px #ffe14f; }
@media (max-width: 900px), (max-height: 520px) { .apr { left: 61%; width: 240px; height: 56vh; bottom: calc(10px + env(safe-area-inset-bottom)); } .apr-hit { width: 62px; height: 44px; margin-left: -31px; font-size: 20px; } .apr-n { width: 58px; height: 40px; margin-left: -29px; font-size: 21px; } .apr-say { font-size: 14px; padding: 5px 11px; } .apr-hit small { display: none; } .apr-down { height: 44px; font-size: 15px; } }
@media (max-width: 560px) { .apr { left: 50%; bottom: 34%; height: 34vh; } }
`;
const SIGN = { L: '◀', J: '▲', R: '▶', Q: '???' };

const apres = {
  setup(run) {
    styleOnce('apres-css', CSS);
    const w = run.apr = { room: null, band: null, fx: {}, T: 0, down: false };
    w.hud = rescueHud(run, [{ id: 'party', label: 'The hut dances', colour: '#ff9a3c' }]);
    const H = w.H = { root: el('div', 'apr'), hits: {}, notes: [], say: el('div', 'apr-say'), down: el('div', 'apr-down'), bar: el('i'), word: el('span') };
    LANES.forEach((m, i) => { const lane = el('div', 'apr-lane'), hit = el('div', 'apr-hit'), k = el('small', null, { L: 'A', J: 'Space', R: 'D' }[m]); lane.style.left = `${i * 33.33}%`; hit.append(el('span', null, SIGN[m]), k); lane.append(hit); H.root.append(lane); H.hits[m] = hit; });
    for (let i = 0; i < 16; i++) { const n = el('div', 'apr-n'); n.hidden = true; H.root.append(n); H.notes.push(n); }
    H.down.append(H.bar, H.word); H.down.hidden = true; H.root.append(H.down, H.say); H.root.hidden = true;
    document.body.append(H.root);
    run.cleanups.push(() => H.root.remove());
    run.listen(window, 'keyup', (e) => { if (e.code === 'KeyS' || e.code === 'ArrowDown') apres.up(run, e.timeStamp); }, { capture: true });
    run.listen(window, 'blur', () => { if (w.down) apres.up(run); });
    // (a tap on the picture: its left, its middle, its right)
    run.listen(document.getElementById('canvas-container'), 'pointerdown', (e) => { if (!w.room || e.button) return; const x = e.clientX / innerWidth; if (run.state.game && apresPart(run.state.game, apres.time(run)) === 'squat') { w.touchDown = true; apres.down(run, e.timeStamp); } else apres.tap(run, x < 0.36 ? 'L' : x > 0.64 ? 'R' : 'J', e.timeStamp); });
    run.listen(window, 'pointerup', (e) => { if (w.touchDown) { w.touchDown = false; apres.up(run, e.timeStamp); } });
  },
  reset(run) {
    const w = run.apr;
    w.room?.dispose(); w.room = null; w.band?.dispose(); w.band = null; w.down = false; w.touchDown = false; w.H.root.hidden = true; w.hud.root.hidden = true; w.hud.clear();
    for (const o of w.off || []) o?.(); w.off = null;
    if (w.cast) { for (const f of w.cast.people) { f.shown = false; f.warm = 0; f.mesh.removeFromParent(); f.mesh.geometry.dispose(); f.mesh.material.dispose(); } w.cast.gone = true; w.cast = null; }
    if (run.state) run.state.game = null;
  },
  teardown(run) { run.apr.band?.dispose(); run.apr.room?.dispose(); run.apr.room = null; },
  ownControls: (run) => !!run.apr?.room,
  key(run, e) {
    const w = run.apr;
    if (!w.room || run.phase === 'intro') return;
    const m = KEY[e.code], down = e.code === 'KeyS' || e.code === 'ArrowDown';
    if (!m && !down && e.code !== 'Enter') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    if (down) apres.down(run, e.timeStamp); else if (m) apres.tap(run, m, e.timeStamp);
  },
  time: (run, stamp = performance.now()) => (stamp - run.apr.t0) / 1000 - (run.apr.band?.latency || 0),
  tap(run, move, stamp) {
    const w = run.apr, g = run.state?.game;
    if (!g || g.done || !live(run)) return;
    const t = apres.time(run, stamp);
    if (t < -APRES_BEAT) return;
    if (!g.down) { w.move = move; w.moveAt = w.T; w.trail.unshift({ move, at: w.T }); w.trail.length = Math.min(w.trail.length, 4); }
    const how = apresTap(g, move, t), hit = w.H.hits[move];
    if (how && how !== 'free') { hit.className = `apr-hit is-${how === 'wrong' ? 'bad' : how}`; clearTimeout(hit.off); hit.off = setTimeout(() => { hit.className = 'apr-hit'; }, 150); }
  },
  down(run, stamp) { const w = run.apr, g = run.state?.game; if (!g || !live(run) || w.down) return; w.down = true; apresDown(g, apres.time(run, stamp)); },
  up(run, stamp) { const w = run.apr, g = run.state?.game; if (!w.down) return; w.down = false; if (g && live(run)) { const how = apresUp(g, apres.time(run, stamp)); if (how === 'perfect' || how === 'good') { w.move = 'J'; w.moveAt = w.T; w.trail.unshift({ move: 'J', at: w.T }); } } },
  enter(run) {
    const w = run.apr, venue = VENUES.bolgen, few = fewer();
    w.fx = {}; w.trail = []; w.move = null; w.moveAt = -9; w.cheer = -9;
    const { crowd, tint } = makeCrowd(44, venue.dress);
    w.crowd = crowd; w.tint = tint;
    w.room = new Interior(run, run.def.interior.door, (g) => { buildVenue(g, w.fx, venue); for (const m of crowd.meshes) g.add(m); });
    w.band = venue.band(run.hooks.audio, APRES_RHYTHM);
    const room = roomLayout(venue.room), { sz, stageH } = room, o = w.o = w.room.origin;
    // the crowd to both sides and behind the player, a free lane for the camera
    w.rigs = [];
    const order = [];
    for (const [z, xs] of venue.rows(sz)) for (const x of xs) { if (Math.abs(x) < 1.75 && z < sz + 5 || x > 0.2 && x < 2.6 && z > sz + 2.4 || w.rigs.length > 42) continue; const rig = venue.punter(), px = x + (Math.random() - 0.5) * 0.3, pz = z + (Math.random() - 0.5) * 0.4; w.rigs.push({ rig, x: px, z: pz, yaw: Math.PI + (Math.random() - 0.5) * 0.4, phase: Math.random(), lag: 0.03 + Math.random() * 0.11, on: 0 }); order.push(Math.hypot(px, pz - sz - 2)); }
    // (who stands nearest to the player joins first)
    w.rigs.sort((a, b) => Math.hypot(a.x, a.z - sz - 2) - Math.hypot(b.x, b.z - sz - 2)).forEach((r, i, all) => { r.need = 0.06 + 0.86 * (i / all.length); r.rig.reset(r.x, r.z, r.yaw, () => 0); });
    // the DJ, the two dancers, the player
    w.cast = new Cast(run, 4);
    const add = (o2) => w.cast.add(few && o2.model === 'f01' ? { ...o2, model: 'f04' } : o2);
    w.me = { f: add({ model: chosenFigure(), outfit: 'skier2', seed: 0.29 }), x: 0, z: sz + 1.75, yaw: Math.PI, y: 0 };
    w.stage = [{ f: add({ model: 'f01', outfit: 'patrol', seed: 0.7, female: true }), x: -2.9, z: sz - 0.85, yaw: 0, y: stageH }, { f: add({ model: 'm04', outfit: 'liftman', seed: 0.4 }), x: 2.9, z: sz - 0.85, yaw: 0, y: stageH }];
    w.dj = { f: add({ model: 'm02', outfit: 'fan', seed: 0.55 }), x: 0, z: sz - 2.0, yaw: 0, y: stageH };
    for (const p of [w.me, ...w.stage, w.dj]) { p.f.wear({ skis: false, poles: false, pack: false }); p.f.place(o.x + p.x, o.z + p.z, p.yaw, () => o.y + p.y); p.f.mesh.castShadow = false; }
    w.sz = sz;
    w.t0 = performance.now() + 1400; // (the fade, a breath, then the DJ counts in)
    run.state.game = apresGame();
    const g = run.state.game, part = () => apresPart(g, apres.time(run));
    w.off = [run.button('up', null), run.button('use', null), run.actions([
      { id: 'a-right', primary: true, label: 'Right', glyph: '▶', keys: ['KeyD'], kbd: ['D'], keyboard: false, pad: 'right', when: () => part() !== 'squat', run: () => apres.tap(run, 'R') },
      { id: 'a-jump', primary: true, label: 'Jump', glyph: '▲', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', when: () => part() !== 'squat', run: () => apres.tap(run, 'J') },
      { id: 'a-left', primary: true, label: 'Left', glyph: '◀', keys: ['KeyA'], kbd: ['A'], keyboard: false, pad: 'left', when: () => part() !== 'squat', run: () => apres.tap(run, 'L') },
      { id: 'a-down', kind: 'hold', primary: true, label: 'Down', glyph: '▼', keys: ['KeyS'], kbd: ['S'], keyboard: false, pad: 'b', when: () => part() === 'squat' || w.down, run: (on) => (on ? apres.down(run) : apres.up(run)) }
    ], { replace: true })];
    run.vehiclePanel({ mode: 'person', label: 'On the dance floor', speed: false, camera: false });
    w.H.root.hidden = false; w.hud.root.hidden = false;
    run.hooks.actions?.notify();
  },
  update(run, ctx, dt) {
    const w = run.apr;
    if (!w.room && run.index >= 1 && live(run)) apres.enter(run);
    const g = run.state?.game;
    if (!w.room || !g) return;
    w.T += dt;
    if (!live(run)) return;
    const t = apres.time(run);
    apresAdvance(g, t);
    if (w.down && !g.down) w.down = false;
    if (t > -0.3 && !g.done) w.band.pump(t + w.band.latency);
    for (const e of g.events) apres.event(run, e);
    g.events.length = 0;
    const part = apresPart(g, t);
    if (part !== w.part) { w.part = part; run.hooks.actions?.notify(); }
  },
  event(run, e) {
    const w = run.apr, H = w.hud;
    const cheer = (k) => { w.band.cheer(k); w.cheer = w.T; };
    if (e.kind === 'hit') { w.word = { k: e.grade, t: 0.4 }; if (e.grade === 'perfect') w.flash = 1; }
    else if (e.kind === 'mult') { H.flash(msg('They come along: ×{m}', 'Sie machen mit: ×{m}', { m: e.m }), 'is-gold', 1.1); cheer(0.5 + e.m * 0.15); }
    else if (e.kind === 'echo') { H.flash(msg('From memory, without a fault! +{n}', 'Fehlerfrei aus dem Gedächtnis! +{n}', { n: e.got }), 'is-gold', 1.6); cheer(1); }
    else if (e.kind === 'drop') { H.flash(e.grade === 'perfect' ? msg('Right on the drop! +{n}', 'Genau auf den Drop! +{n}', { n: e.got }) : msg('Up! +{n}', 'Hoch! +{n}', { n: e.got }), 'is-gold', 1.6); cheer(1.5); w.flash = 2; }
    else if (e.kind === 'wrong') H.flash('Another move!', 'is-bad', 0.8);
    else if (e.kind === 'lost') H.flash('Out of step', 'is-bad', 0.9);
    else if (e.kind === 'downLate') H.flash('Down too late', 'is-bad', 1.2);
    else if (e.kind === 'upEarly') H.flash('Up too early', 'is-bad', 1.2);
    else if (e.kind === 'upLate') H.flash('They are all up already', 'is-bad', 1.2);
    else if (e.kind === 'done') { H.flash(msg('What a party! +{n}', 'Was für eine Party! +{n}', { n: e.n }), 'is-gold', 3); cheer(1.6); }
  },
  after(run, ctx, dt) {
    const w = run.apr, g = run.state?.game;
    if (!live(run)) { w.hud.root.hidden = true; w.H.root.hidden = true; }
    if (!w.room || !g || run.phase === 'aborted') return;
    dt = Math.min(dt, 0.05);
    const t = apres.time(run), T = w.T, playing = t > 0 && !g.done, beat = t / APRES_BEAT, phase = ((beat % 1) + 1) % 1, bounce = playing ? Math.max(0, Math.cos(phase * Math.PI * 2)) ** 2 : 0.2 + 0.1 * Math.sin(T * 2);
    apres.people(run, dt, t, phase, bounce, playing);
    // the light: the beams on the beat, a flash on a perfect one; low and red in the build-up
    w.flash = Math.max(0, (w.flash || 0) - dt * 7);
    const squat = w.part === 'squat', fl = Math.min(1, w.flash) * 0.28;
    w.fx.beams.forEach((b, i) => { b.rotation.z = Math.sin(T / 0.7 + i * 1.3) * 0.5; b.rotation.x = 0.35 + Math.sin(T / 0.9 + i) * 0.25; b.userData.level.value = (playing ? (squat ? 0.05 : 0.13) + 0.2 * (1 - phase) ** 3 : 0.08) + fl; });
    VENUES.bolgen.animate(w.fx, { now: T * 1000, playing: playing && !squat, beatPhase: phase, beatIndex: Math.floor(Math.max(0, beat)) });
    _c.setHSL(squat ? 0.02 : 0.07 + 0.03 * Math.sin(T * 0.7), 0.8, 0.5);
    w.tint.value.copy(_c).multiplyScalar(0.3 + (playing ? 0.32 * (1 - phase) ** 2 : 0.1) + fl).addScalar(squat ? 0.18 : 0.3);
    // the camera: behind the player, low while everybody is down; one sees the stage and the heads around
    w.low = lerp(w.low || 0, g.down ? 1 : 0, 1 - Math.exp(-dt * 5));
    const m = w.me, tall = innerHeight > innerWidth, back = tall ? 4.4 : 3.5, sway = Math.sin(T / 1.9) * 0.18;
    w.room.camera(ctx.camera, { x: m.x + (tall ? 0.7 : 1.15) + sway, y: 2.2 - 0.55 * w.low, z: m.z + back }, { x: m.x + (tall ? 0 : 0.62), y: 1.42 - 0.3 * w.low, z: m.z - 3.2 });
    apres.lanes(run, t);
    w.hud.update(dt, { points: apresPoints(g), mult: apresMult(g), rows: { party: { f: g.party, text: `${Math.round(g.party * 100)} %` } } });
  },
  /** Everybody's bodies */
  people(run, dt, t, phase, bounce, playing) {
    const w = run.apr, g = run.state.game, T = w.T, o = w.o, C = g.chart, cheering = T - w.cheer < 1.4 || run.phase === 'done';
    const strike = (p, b, sway = 0) => { _q.setFromAxisAngle(UP, p.yaw + sway); p.f.strike(b.pose, o.x + p.x, o.y + p.y + b.air, o.z + p.z, _q); };
    w.lowK = lerp(w.lowK || 0, g.down ? 1 : 0, 1 - Math.exp(-dt * 14));
    w.me.f.shown = true;
    strike(w.me, bodyOf(w.move, T - w.moveAt, w.lowK, bounce));
    // the dancers on the stage: what they show in the bar of the call; in the player's bar they clap; else the note that is due
    const part = w.part, list = part === 'show' ? C.shows : C.notes;
    let last = null; for (const n of list) { if (n.t > t + 0.03) break; last = n; }
    const answer = part === 'answer', squat = C.squats.some((s) => t > s.from - 0.1 && t < s.to - 0.02), age = last ? t + 0.03 - last.t : 9;
    w.stageLow = lerp(w.stageLow || 0, squat ? 1 : 0, 1 - Math.exp(-dt * 10));
    for (const [i, p] of w.stage.entries()) {
      p.f.shown = true;
      // (they face the crowd: their left is its right, so they show it mirrored)
      const move = last && !answer ? { L: 'R', R: 'L', J: 'J' }[last.move] : null, b = bodyOf(cheering && !playing ? 'J' : move, cheering && !playing ? (T * 2 + i * 0.3) % 0.6 : age, w.stageLow, bounce);
      if (answer && !w.stageLow) { const k = bounce, d = 0.05 + 0.16 * (1 - k); b.pose = { ...b.pose, hands: [[d, 1.42, 0.36], [-d, 1.42, 0.36]] }; }
      strike(p, b);
    }
    // the DJ: a hand on the deck, the other in the air on the beat
    w.dj.f.shown = true;
    strike(w.dj, { pose: { ...GROOVE, hip: [0, 0.93 - 0.04 * bounce, 0], spine: [0.12, 0, 0], head: [0.25 * bounce, 0, 0], hands: [[0.3, 1.12, 0.42], squat ? [-0.3, 1.12, 0.42] : [-0.34, 1.5 + 0.38 * bounce, 0.22]] }, air: 0 });
    for (const f of w.cast.people) { const lit = f.mesh.material.userData.lit; if (lit) lit.value = 0.42 + 0.14 * bounce; f.mesh.castShadow = false; }
    w.cast.flush();
    // the crowd: those who are along do the player's move a little later, the others nod their heads
    w.crowd.begin();
    for (const r of w.rigs) {
      r.on = lerp(r.on, g.party > r.need ? 1 : 0, 1 - Math.exp(-dt * 2.5));
      const mine = w.trail.find((m) => T - m.at >= r.lag), a = mine ? T - mine.at - r.lag : 9, up = a < 0.42 ? Math.sin((a / 0.42) * Math.PI) : 0, on = r.on, side = mine?.move === 'L' ? -1 : mine?.move === 'R' ? 1 : 0, jump = mine?.move === 'J' ? up : 0;
      const hop = cheering ? Math.max(0, Math.sin(T * 8 + r.phase * 6)) * 0.28 * (0.3 + 0.7 * on) : 0;
      r.side = lerp(r.side || 0, side * up * 0.2 * on, 1 - Math.exp(-dt * 18));
      r.rig.update(dt, r.x + r.side, r.z, r.yaw + r.side * 0.8, () => 0, null, Math.max(hop, jump * 0.24 * on));
      r.low = lerp(r.low || 0, g.down ? on : 0, 1 - Math.exp(-dt * (14 - r.lag * 60)));
      if (r.low > 0.08) {
        // (down with them: the whole body, js/mission-people.js solves the limbs)
        r.body ||= Object.assign(new Poser({}), { rig: r.rig });
        _q.setFromAxisAngle(UP, r.yaw);
        r.body.strike(between(GROOVE, LOW, clamp(r.low, 0, 1)), r.x, 0, r.z, _q);
      } else {
        const lift = on * Math.max(up, cheering ? 0.9 : 0.35 + 0.25 * bounce);
        if (on > 0.15) for (const i of [0, 1]) raiseArm(r.rig, i, 0.4 + 2.2 * lift, 1.5 - 1.1 * lift, 0.2 + 0.25 * Math.abs(r.side) * 5);
        nod(r.rig, 0.24 * bounce * (0.4 + 0.6 * on) - 0.06, r.side * 1.2);
      }
      w.crowd.add(r.rig, 0);
    }
    w.crowd.end();
  },
  /** The notes coming down their lanes, what to do now, the bar of the squat */
  lanes(run, t) {
    const w = run.apr, g = run.state.game, H = w.H, C = g.chart;
    if (!live(run)) return;
    const high = H.high ||= H.root.clientHeight || 400;
    if (w.highT !== innerHeight) { w.highT = innerHeight; H.high = 0; }
    let k = 0;
    const put = (at, move, cls) => {
      const n = H.notes[k++]; if (!n) return;
      const m = cls === 'echo' ? 'Q' : move, key = `${m}${cls}`;
      n.hidden = false;
      if (n.key !== key) { n.key = key; n.dataset.m = m; n.textContent = m === 'Q' ? '?' : SIGN[m]; n.className = `apr-n${cls === 'show' ? ' is-show' : ''}`; if (m !== 'Q') n.style.left = `${(LANES.indexOf(m) + 0.5) * 33.33}%`; else n.style.left = ''; }
      n.style.transform = `translateY(${(-((at - t) / AHEAD) * (high - 60)).toFixed(1)}px)`;
    };
    for (const n of C.shows) if (n.t > t - 0.05 && n.t < t + AHEAD) put(n.t, n.move, 'show');
    for (let i = Math.max(0, g.next - 1); i < C.notes.length && C.notes[i].t < t + AHEAD; i++) if (!g.judged[i] && C.notes[i].t > t - 0.14) put(C.notes[i].t, C.notes[i].move, C.notes[i].echo >= 0 ? 'echo' : 'note');
    for (; k < H.notes.length; k++) if (!H.notes[k].hidden) H.notes[k].hidden = true;
    const s = C.squats.find((q, i) => !g.squats[i] && t > q.from - 0.9 && t < q.to + 0.16);
    H.down.hidden = !s;
    if (s) {
      const f = clamp((t - s.from) / (s.to - s.from), 0, 1), word = tr(!g.down ? 'Hold: down!' : s.to - t < 0.25 ? 'NOW!' : 'Stay down …');
      H.bar.style.transform = `scaleX(${f.toFixed(3)})`; if (H.word.textContent !== word) H.word.textContent = word; H.down.classList.toggle('is-now', g.down && s.to - t < 0.25);
    }
    const part = w.part, say = t < 0 ? 'The DJ counts in' : part === 'show' ? 'Watch the stage!' : part === 'answer' ? 'Your turn, from memory!' : part === 'squat' ? 'Everybody down!' : '';
    H.say.hidden = !say;
    if (H.said !== say + part) { H.said = say + part; H.say.textContent = say ? tr(say) : ''; H.say.className = `apr-say is-${part}`; }
  }
};
export const APRES_FEATURES = { apres };
