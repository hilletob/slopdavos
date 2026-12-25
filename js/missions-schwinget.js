import * as THREE from 'three/webgpu';
import { Cast, OUTFITS, POSES } from './mission-people.js';
import { MOVES, PairMotion } from './schwinger-figures.js';
import { RINGS, ringTaken, ringTop } from './event-schwinget.js';
import { live, rescueHud, styleOnce, walkerBack } from './missions-blaulicht.js';
import { rinkSound } from './missions-ice.js';
import { particles } from './missions-kit.js';
import { chosenFigure } from './player-figure.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { el } from './dom.js';
import { FOR_STANCE, SWING, createSchwinget, gripAt, schwingetPoints, stepSchwinget } from './missions-data-schwinget.js';

// js/missions-schwinget.js
// The runtime of the Sertig Schwinget (js/missions-data-schwinget.js has the rules, js/schwinger-figures.js the two bodies and
// their swings, js/event-schwinget.js the feast round them): one feature, `schwinget`. The player's own figure in breeches of
// drill in the first ring, the opponents who walk in one after the other, the referee; a camera low beside the two that goes
// round with them. The display: both men's stand and strength, the four swings as a cross of keys (the touch screen's buttons),
// the bar of the hold and of the ground, the judges' board with the mark. All of it goes with the run.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const RING = 0, HOME = 0.6; // (the ring, and how the pair stands in it at the start: across the way the camera looks up the valley)
OUTFITS.schwJudge ??= { ...OUTFITS.schwRef, gear: OUTFITS.schwRef.gear && ((h) => OUTFITS.schwRef.gear(h).map((p) => (p.hex < 0 ? { ...p, hex: 0xf2c200, geometry: tinted(p.geometry, 0xf2c200) } : p))) };
function tinted(g, hex) { const c = new THREE.Color(hex), a = g.attributes.color; if (a) for (let i = 0; i < a.count; i++) a.setXYZ(i, c.r, c.g, c.b); return g; }

/** The looks of the opponents: a figure each, two of them worn twice on a phone */
const LOOKS = [{ model: 'm02', outfit: 'schwTurner', tall: 1.05, seed: 0.2 }, { model: 'm04', outfit: 'schwSenn2B', tall: 1.0, seed: 0.5 }, { model: 'm02', outfit: 'schwGreen', tall: 0.98, seed: 0.7 }, { model: 'm04', outfit: 'schwTurner2B', tall: 1.02, seed: 0.35 }, { model: 'm02', outfit: 'schwKing', tall: 1.1, seed: 0.9 }, { model: 'm04', outfit: 'schwKingB', tall: 1.07, seed: 0.1 }];
const LOOK_OF = { flurin: 0, hitsch: 1, luzi: 2, koebi: 3, gieri: 4, res: 5, beni: 2 }, FEWER = { 2: 0, 3: 1 };

const CSS = `
.swg { position: fixed; z-index: 12; font: 600 12px/1.2 system-ui, sans-serif; color: #fff; } .swg[hidden] { display: none; }
.swg-men { left: 50%; bottom: max(52px, env(safe-area-inset-bottom)); transform: translateX(-50%); width: 460px; padding: 10px 16px 12px; pointer-events: none; display: grid; grid-template-columns: 1fr 1fr; gap: 4px 26px; }
.swg-men > strong { font: 800 14px/1.2 system-ui, sans-serif; } .swg-men > strong + strong { text-align: right; }
.swg-bar { position: relative; height: 13px; border-radius: 7px; overflow: hidden; background: rgba(255, 255, 255, 0.14); } .swg-bar > i { position: absolute; inset: 0; transform-origin: left; background: var(--c); border-radius: 7px; } .swg-bar.is-his > i { transform-origin: right; }
.swg-bar.is-thin { height: 7px; } .swg-bar.is-low > i { animation: swg-low 0.5s infinite alternate; } @keyframes swg-low { to { opacity: 0.45; } }
.swg-men > small { opacity: 0.75; font-weight: 600; } .swg-men > small.is-his { text-align: right; }
.swg-marks { grid-column: 1 / 3; display: flex; gap: 5px; margin-top: 5px; } .swg-marks > span { flex: 1; text-align: center; padding: 3px 0; border-radius: 5px; background: rgba(255, 255, 255, 0.1); font: 700 12px/1.2 ui-monospace, Menlo, monospace; } .swg-marks > .is-now { box-shadow: inset 0 0 0 1.5px #ffd23a; } .swg-marks > .is-ten { background: #c99a1e; } .swg-marks > .is-won { background: #2f7f4f; } .swg-marks > .is-lost { background: #8c2f2a; }
.swg-pad { right: 26px; bottom: max(150px, env(safe-area-inset-bottom)); width: 236px; height: 190px; }
.swg-key { position: absolute; width: 104px; height: 52px; margin: 0; padding: 0; border: 0; border-radius: 13px; background: rgba(18, 24, 34, 0.78); color: #fff; font: 700 14px/1.15 system-ui, sans-serif; cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; transition: background 0.12s, transform 0.08s, opacity 0.2s; }
.swg-key > b { display: block; font: 800 11px/1.2 system-ui, sans-serif; opacity: 0.65; } .swg-key.is-down { transform: scale(0.93); background: #e0b56a; color: #1c1206; } .swg-key.is-cue { background: #2fa866; box-shadow: 0 0 0 3px rgba(120, 255, 180, 0.55); } .swg-key.is-off { opacity: 0.42; }
.swg-key[data-k=up] { left: 66px; top: 0; } .swg-key[data-k=left] { left: 0; top: 60px; } .swg-key[data-k=right] { right: 0; top: 60px; } .swg-key[data-k=down] { left: 66px; top: 120px; }
.swg-act { left: 50%; bottom: max(196px, calc(env(safe-area-inset-bottom) + 196px)); transform: translateX(-50%); } .swg-act .swg-key { position: static; width: auto; min-width: 190px; height: 50px; padding: 0 20px; font-size: 16px; } .swg-act .swg-key.is-cue { background: #d2452f; box-shadow: 0 0 0 3px rgba(255, 170, 140, 0.6); }
.swg-meter { left: 50%; bottom: max(258px, calc(env(safe-area-inset-bottom) + 258px)); transform: translateX(-50%); width: 280px; text-align: center; pointer-events: none; } .swg-meter > span { display: inline-block; padding: 4px 11px; border-radius: 9px; background: rgba(10, 14, 20, 0.72); }
.swg-meter > div { position: relative; height: 20px; margin-top: 5px; border-radius: 10px; background: rgba(10, 14, 20, 0.7); overflow: hidden; } .swg-meter u { position: absolute; top: 0; bottom: 0; right: 0; width: 18%; background: rgba(74, 222, 128, 0.75); } .swg-meter i { position: absolute; top: 0; bottom: 0; left: 0; width: 100%; transform-origin: left; background: linear-gradient(90deg, #b98a4a, #ffe0a3); }
.swg-meter.is-ground u { display: none; } .swg-meter.is-slack > div { box-shadow: 0 0 0 3px rgba(120, 255, 180, 0.8); }
.swg-board { left: 50%; top: 21%; transform: translate(-50%, 0) rotate(-1.5deg); padding: 12px 26px 14px; text-align: center; pointer-events: none; background: #f3e7cb; color: #2a1c10; border: 5px solid #8a5a34; border-radius: 6px; box-shadow: 0 8px 26px rgba(0, 0, 0, 0.4); } .swg-board > b { display: block; font: 900 46px/1 Georgia, serif; } .swg-board > span { font: 700 14px/1.3 system-ui, sans-serif; }
body.touch-enabled .swg-men { bottom: auto; top: 214px; width: min(340px, 88vw); padding: 7px 11px 8px; gap: 3px 16px; box-sizing: border-box; } body.touch-enabled .swg-men > strong { font-size: 12px; }
body.touch-enabled .swg-pad { right: max(14px, env(safe-area-inset-right)); bottom: calc(max(20px, env(safe-area-inset-bottom)) + 14px); width: 208px; height: 192px; } body.touch-enabled .swg-pad .swg-key { width: 94px; height: 58px; font-size: 13px; } body.touch-enabled .swg-key[data-k=up], body.touch-enabled .swg-key[data-k=down] { left: 57px; } body.touch-enabled .swg-key[data-k=left], body.touch-enabled .swg-key[data-k=right] { top: 66px; } body.touch-enabled .swg-key[data-k=down] { top: 132px; } body.touch-enabled .swg-key > b { display: none; }
body.touch-enabled .swg-act { left: max(14px, env(safe-area-inset-left)); transform: none; bottom: calc(max(20px, env(safe-area-inset-bottom)) + 44px); } body.touch-enabled .swg-act .swg-key { min-width: 0; width: 122px; height: 92px; padding: 0 8px; border-radius: 24px; font-size: 15px; }
body.touch-enabled .swg-meter { bottom: calc(max(20px, env(safe-area-inset-bottom)) + 236px); width: 230px; } body.touch-enabled .swg-board { top: 39%; }
@media (max-height: 480px) { body.touch-enabled .swg-men { top: auto; bottom: max(8px, env(safe-area-inset-bottom)); left: 46%; width: 300px; } body.touch-enabled .swg-men > small { display: none; } body.touch-enabled .swg-meter { bottom: 104px; left: 46%; width: 190px; } body.touch-enabled .swg-board { top: 24%; padding: 7px 18px 8px; } body.touch-enabled .swg-board > b { font-size: 32px; } }
`;

const SAY = {
  high: msg('He stands upright: lift him!', 'Er steht aufrecht: heb ihn!'), push: msg('He pushes: over your hip!', 'Er schiebt: über die Hüfte!'), back: msg('He sits back: trip him backwards!', 'Er sitzt nach hinten: leg ihn um!'), step: msg('His right leg is ahead: hook it!', 'Sein rechtes Bein steht vorn: hak ein!'),
  coil: msg('He gathers himself: brace!', 'Er holt aus: gegenhalten!')
};
const ACT = { hand: msg('Shake hands', 'Handschlag'), grip: msg('Take the hold', 'Griff fassen'), stand: msg('Brace', 'Gegenhalten'), press: msg('Press!', 'Drücken!'), bridge: msg('Bridge!', 'Brücke!'), wipe: msg('Wipe off the sawdust', 'Sägemehl abwischen'), thank: msg('Shake hands', 'Handschlag'), walk: msg('Go on', 'Weiter') };
const KIND = { flat: msg('Flat throw!', 'Plattwurf!'), win: msg('Won on the ground', 'Am Boden gewonnen'), draw: msg('Drawn', 'Gestellt'), loss: msg('Lost', 'Verloren') };

const G = (run) => run.state?.game;
const spin = (at, yaw, x, z) => [at.x + x * Math.cos(yaw) + z * Math.sin(yaw), at.z - x * Math.sin(yaw) + z * Math.cos(yaw)];
const _t = new THREE.Vector3(), _q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
// The winner on two pairs of shoulders
const CARRIED = { ...POSES.stand, hip: [0, 1.6, -0.06], hipR: [-0.08, 0, 0], spine: [0.08, 0, 0], head: [-0.05, 0, 0], hands: [[0.42, 2.45, 0.1], [-0.42, 2.45, 0.1]], elbows: [[1, 0, -0.2], [-1, 0, -0.2]], feet: [[0.13, 1.14, 0.34], [-0.13, 1.14, 0.34]], knees: [[0.1, 0.4, 1], [-0.1, 0.4, 1]] };
const CARRIER = (s) => ({ ...POSES.stand, hands: s > 0 ? [[0.3, 0.9, 0.05], [-0.2, 1.36, 0.26]] : [[0.2, 1.36, 0.26], [-0.3, 0.9, 0.05]], elbows: [[0.7, -0.6, -0.2], [-0.7, -0.6, -0.2]] });

const schwinget = {
  ownControls: () => true,
  setup(run) {
    styleOnce('schwinget-css', CSS);
    const r = RINGS[RING], top = ringTop(RING), w = run.swg = { centre: { x: r.x, y: top, z: r.z }, ground: () => top, queue: [], cam: null, t: 0, shake: 0, landed: false };
    const cast = w.cast = new Cast(run, 10), me = chosenFigure();
    w.me = cast.add({ model: me, outfit: me === 'm04' ? 'schwSennB' : 'schwSenn', seed: 0.3, female: /^f/.test(me || '') });
    w.foes = LOOKS.map((o, i) => (QUALITY.mobile && FEWER[i] !== undefined ? null : cast.add(o)));
    w.judge = cast.add({ model: 'm02', outfit: 'schwJudge', seed: 0.6, tall: 0.97 });
    particles(run);
    ringTaken.index = RING;
    run.cleanups.push(() => { ringTaken.index = -1; });
    schwinget.display(run);
    run.button('up', null); run.button('use', null);
    const key = (id, k, code, kbd, pad) => ({ id: `swg-${k}`, primary: true, label: SWING[id].name, keys: [code], kbd: [kbd], keyboard: false, touch: false, pad, run: () => schwinget.press(run, k) });
    run.actions([
      key('kurz', 'up', 'KeyW', 'W', 'up'), key('brienzer', 'left', 'KeyA', 'A', 'left'), key('huefter', 'down', 'KeyS', 'S', 'down'), key('uebersprung', 'right', 'KeyD', 'D', 'right'),
      { id: 'swg-act', primary: true, label: () => t(schwinget.actLabel(run)), keys: ['Space'], kbd: ['Space'], keyboard: false, touch: false, pad: 'a', run: () => schwinget.press(run, 'act') }
    ], { replace: true });
    run.vehiclePanel({ mode: 'person', label: 'In the sawdust', speed: false, camera: false });
    run.cleanups.push(() => walkerBack(run));
  },
  display(run) {
    const w = run.swg;
    w.hud = rescueHud(run, [], { mult: false });
    const men = el('div', 'panel swg swg-men'), U = { men }, bar = (his, thin, colour) => { const b = el('div', `swg-bar${his ? ' is-his' : ''}${thin ? ' is-thin' : ''}`), i = el('i'); b.style.setProperty('--c', colour); b.append(i); return { b, i }; };
    U.you = el('strong', null, t(msg('You', 'Du'))); U.name = el('strong', null, '');
    U.stand = bar(false, false, '#4fc27a'); U.hisStand = bar(true, false, '#e8703a'); U.power = bar(false, true, '#58b7ff'); U.hisPower = bar(true, true, '#58b7ff');
    const small = (his) => el('small', his ? 'is-his' : null, `${t(msg('Stand', 'Stand'))} · ${t(msg('Strength', 'Kraft'))}`);
    U.marks = el('div', 'swg-marks'); U.mark = Array.from({ length: 6 }, (_v, i) => { const s = el('span', null, String(i + 1)); U.marks.append(s); return s; });
    men.append(U.you, U.name, U.stand.b, U.hisStand.b, U.power.b, U.hisPower.b, small(false), small(true), U.marks);
    const pad = U.pad = el('div', 'swg swg-pad'), actBox = U.actBox = el('div', 'swg swg-act');
    U.keys = {};
    const button = (k, label, kbd, box) => {
      const b = el('button', 'swg-key'); b.type = 'button'; b.dataset.k = k; const n = el('b', null, kbd), s = el('span', null, label); b.append(n, s); b.label = s; box.append(b); U.keys[k] = b;
      run.listen(b, 'pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); schwinget.press(run, k); });
      return b;
    };
    for (const [id, kbd] of [['kurz', '▲ W'], ['brienzer', '◀ A'], ['uebersprung', 'D ▶'], ['huefter', '▼ S']]) button(SWING[id].key, t(SWING[id].name), kbd, pad);
    button('act', '', t(msg('Space', 'Leertaste')), actBox);
    const meter = U.meter = el('div', 'swg swg-meter'); U.meterText = el('span', null, ''); const track = el('div'); U.meterFill = el('i'); track.append(el('u'), U.meterFill); meter.append(U.meterText, track);
    const board = U.board = el('div', 'swg swg-board'); U.boardMark = el('b', null, ''); U.boardText = el('span', null, ''); board.append(U.boardMark, U.boardText);
    for (const n of [men, pad, actBox, meter, board]) { n.hidden = true; document.body.append(n); }
    w.ui = U;
    run.cleanups.push(() => { for (const n of [men, pad, actBox, meter, board]) n.remove(); });
  },
  reset(run) {
    const w = run.swg, cm = run.hooks.controllerManager;
    run.state.game = createSchwinget(1 + Math.floor(Math.random() * 1e6));
    Object.assign(w, { queue: [], cam: null, foe: null, leaving: null, carry: 0, cue: null, landed: false, helped: 0, side: 1, slow: 1 });
    w.motion = new PairMotion({ ...w.centre, yaw: HOME });
    for (const f of w.cast.people) { f.shown = false; f.wear({ pack: false, splint: false }); }
    const [x, z] = spin(w.centre, HOME, 1.2, -3.2);
    w.me.place(x, z, HOME, w.ground); w.me.shown = true;
    const j = spin(w.centre, HOME, -2.5, 0.6);
    w.judge.place(j[0], j[1], HOME + Math.PI / 2, w.ground); w.judge.shown = true;
    w.hud.root.hidden = false; w.hud.clear();
    w.ui.men.hidden = false; w.ui.board.hidden = true;
    cm.setEntityHidden?.('person', true);
    cm.personDriver = () => schwinget.hold(run);
    cm.personPoser = (_dt, p) => { p.rig.placed = true; };
    schwinget.hold(run);
    run.lastPos.copy(cm.entities.person.position);
    run.hooks.actions?.notify();
  },
  /** The game's walker waits in the middle of the ring, unseen */
  hold(run) { const p = run.hooks.controllerManager.entities.person, c = run.swg.centre; p.position.set(c.x, c.y, c.z); p.heading = HOME; p.speed = 0; p.verticalVel = 0; },
  press(run, k) {
    const w = run.swg;
    if (run.disposed || !live(run) || !G(run)) return;
    if (run.phase === 'ready') { run.phase = 'running'; run.startedAt = run.gameClock || 0; run.ui.panel.dataset.phase = 'running'; }
    if (w.queue.length < 3) w.queue.push(k);
    const b = w.ui.keys[k];
    b.classList.add('is-down'); clearTimeout(b.up); b.up = setTimeout(() => b.classList.remove('is-down'), 130);
  },
  key(run, e) {
    const k = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'act' }[e.code];
    if (!k || run.phase === 'intro' || !live(run)) return;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
    if (!e.repeat) schwinget.press(run, k);
  },
  actLabel(run) {
    const g = G(run);
    if (!g) return ACT.stand;
    if (g.phase === 'end') return ACT.walk;
    if (g.phase === 'ground') return g.side > 0 ? ACT.press : ACT.bridge;
    if (g.phase === 'wipe') return g.result?.kind === 'flat' || g.result?.kind === 'win' ? ACT.wipe : ACT.thank;
    return ACT[g.phase] || ACT.stand;
  },
  update(run, _ctx, dt) {
    const w = run.swg, g = G(run);
    if (!g || !live(run)) return;
    // (a flat throw is seen a little slower; nobody shakes hands with someone who is still reading)
    const m = w.motion, flying = g.phase === 'fly' && g.fall?.kind !== 'ground' && m.clip.kind === 'move' && m.t > 0.3 && !m.landed;
    w.slow += ((flying ? 0.55 : 1) - w.slow) * Math.min(1, dt * 14);
    if (run.phase === 'ready' && g.phase === 'hand') g.left = Math.max(g.left, 4);
    let left = Math.min(dt, 0.1) * w.slow;
    while (left > 1e-6) {
      const s = Math.min(left, 1 / 60);
      stepSchwinget(g, { key: w.queue.shift() || null }, s);
      for (const e of g.events.splice(0)) schwinget.event(run, g, e);
      m.u = g.u; m.heave = g.phase === 'ground' ? g.breath : 0;
      m.update(s);
      left -= s;
    }
    const sig = `${g.phase}|${g.side}`;
    if (sig !== w.sig) { w.sig = sig; run.hooks.actions?.notify(); }
  },
  foeFigure(w, id) { const i = LOOK_OF[id]; return w.foes[i] || w.foes[FEWER[i]]; },
  event(run, g, e) {
    const w = run.swg, m = w.motion, S = (text, c = '', s = 1.7) => w.hud.flash(text, c, s), early = g.bout < 2;
    const part = (id, swap, until) => m.move(id, { swap, until });
    if (e.type === 'bout') {
      if (w.leaving) w.leaving.shown = false;
      if (w.foe) { w.leaving = w.foe; w.leaveT = 0; }
      const next = schwinget.foeFigure(w, e.foe.id);
      if (next === w.leaving) w.leaving = null;
      w.foe = next; w.foeId = e.foe.id;
      const [x, z] = spin(w.centre, HOME, 1.4, 6.4);
      next.place(x, z, HOME + Math.PI, w.ground); next.shown = true; next.wear({ pack: false, splint: false });
      const spot = m.spot(0), was = g.bout > 0;
      if (was) w.me.place(spot.x, spot.z, spot.yaw, w.ground);
      w.motion = new PairMotion({ ...w.centre, yaw: HOME }); w.motion.clock = m.clock;
      w.helped = 0; w.landed = false; w.cue = null; w.ui.board.hidden = true;
      S(e.final ? msg('Schlussgang! {name}, {club}', 'Schlussgang! {name}, {club}', { name: e.foe.name, club: e.foe.club }) : msg('Bout {n}: {name}, {club}', '{n}. Gang: {name}, {club}', { n: e.n, name: e.foe.name, club: e.foe.club }), e.final ? 'is-gold' : '', 3.2);
      w.line = e.foe.line; w.lineIn = 1.7;
      if (e.final) rinkSound(run, 'cheer');
    } else if (e.type === 'hand') m.pose('stand', { fade: 0.25 });
    else if (e.type === 'shake') { m.pose('shake', { fade: 0.4 }); S(msg('Good luck!', 'Guet Schwung!'), 'is-good', 1.2); } else if (e.type === 'noShake') S(msg('No handshake? The whole stand saw that.', 'Kein Handschlag? Das hat die ganze Tribüne gesehen.'), 'is-bad', 2);
    else if (e.type === 'gripTime') m.pose('reach', { fade: 0.6 });
    else if (e.type === 'grip') { m.pose('grip', { fade: 0.4 }); rinkSound(run, 'glove', 0.6); S(e.grip > 0.85 ? msg('An iron hold', 'Eiserner Griff') : e.grip > 0.5 ? msg('A decent hold', 'Der Griff sitzt') : msg('Only two fingers in the cloth', 'Nur zwei Finger im Zwilch'), e.grip > 0.85 ? 'is-gold' : e.grip > 0.5 ? 'is-good' : 'is-bad', 1.1); } else if (e.type === 'good') { S(msg('«Good!»', '«Gut!»'), 'is-good', 0.9); w.judgeUp = 0.9; } else if (e.type === 'calm') { m.strain = 0.5; if (m.clip.id !== 'grip') m.pose('grip', { fade: 0.4 }); if (Math.random() < 0.6) m.circle((Math.random() - 0.5) * 0.7, 0.7); } else if (e.type === 'stance') { m.strain = 0.7; m.pose(e.stance, { fade: 0.34 }); w.cue = early ? { key: SWING[e.swing].key, text: SAY[e.stance] } : null; if (early) S(SAY[e.stance], '', 1.5); } else if (e.type === 'coil') { m.strain = 1.4; m.pose('coil', { fade: Math.min(0.42, e.tell * 0.5) }); w.cue = g.bout < 3 ? { key: 'act', text: SAY.coil } : null; if (g.bout < 3) S(SAY.coil, 'is-bad', 1); rinkSound(run, 'pass', 0.4); } else if (e.type === 'swing') {
      part(e.by, false, MOVES[e.by].lift * 0.92); w.cue = null; w.shake = 0.35; rinkSound(run, 'save', 0.6);
      S(e.counter ? msg('Counter! He staggers', 'Gegenzug! Er wankt') : e.perfect ? msg('{s}, and how!', '{s}, und wie!', { s: SWING[e.by].name }) : msg('{s}: he still stands', '{s}: Er steht noch', { s: SWING[e.by].name }), e.perfect ? 'is-gold' : 'is-good', 1.3);
      if (e.perfect) rinkSound(run, 'ooh', 0.7);
    } else if (e.type === 'miss') { part(e.by, false, MOVES[e.by].keys[1].t); w.cue = null; S(e.early ? msg('Too early for the counter', 'Zu früh für den Gegenzug') : e.stance ? msg('Not the {s}: that asked for the {r}', 'Nicht der {s}: Da passte der {r}', { s: SWING[e.by].name, r: SWING[FOR_STANCE[e.stance]].name }) : msg('He gave you nothing to work with', 'Er hat dir nichts angeboten'), 'is-bad', 1.7); } else if (e.type === 'hit') { part(e.by, true, MOVES[e.by].lift * 0.86); w.cue = null; w.shake = 0.5; rinkSound(run, 'save', 0.8); S(msg('His {s} shakes you', 'Sein {s} rüttelt dich durch', { s: SWING[e.by].name }), 'is-bad', 1.4); } else if (e.type === 'block') { m.pose('brace', { who: 'a', fade: 0.14 }); m.strain = 1.8; w.cue = null; w.shake = 0.25; rinkSound(run, 'save', 0.5); S(msg('Held! He has spent himself', 'Gehalten! Er hat sich verausgabt'), 'is-good', 1.2); } else if (e.type === 'brace') { if (g.act?.kind === 'calm') m.pose('brace', { who: 'a', fade: 0.18 }); } else if (e.type === 'throw') {
      m.move(e.by, { swap: e.who === 'him', fade: 0.12 }); w.cue = null; w.landed = false; w.thrownBy = e;
      S(e.who === 'me' ? msg('{s}!', '{s}!', { s: SWING[e.by].name }) : msg('He has you: {s}!', 'Er hat dich: {s}!', { s: SWING[e.by].name }), e.who === 'me' ? 'is-gold' : 'is-bad', 1.4);
    } else if (e.type === 'ground') { m.ground({ swap: e.side < 0, fade: 0.55 }); S(e.side > 0 ? msg('He turns out of it: finish him on the ground (Bur)', 'Er dreht ab: am Boden fertig machen (Bur)') : msg('On to your front! Bridge with the beat', 'Auf den Bauch! Brücke im Takt'), e.side > 0 ? 'is-good' : 'is-bad', 2); } else if (e.type === 'press') { rinkSound(run, 'pass', 0.8); w.shake = 0.15; } else if (e.type === 'slip') S(e.side < 0 ? msg('Not now', 'Nicht jetzt') : msg('Against his bridge!', 'Gegen seine Brücke!'), 'is-bad', 0.6);
    else if (e.type === 'loose') { m.pose('grip', { fade: 1.2 }); S(e.side > 0 ? msg('He slips away. Up again!', 'Er entwischt. Wieder auf!') : msg('Out of it! Up again!', 'Entwischt! Wieder auf!'), e.side > 0 ? '' : 'is-good', 1.5); } else if (e.type === 'lastMinute') S(msg('«Last minute!»', '«Letzte Minute!»'), '', 1.4);
    else if (e.type === 'time') { S(msg('«Finished!»', '«Fertig!»'), '', 1.4); m.pose('stand', { fade: 0.9 }); } else if (e.type === 'result') schwinget.result(run, g, e); else if (e.type === 'wipe') { if (e.kind === 'draw') m.pose('shake', { fade: 0.5 }); else m.wipe(); S(e.won ? msg('That is how it is done', 'So gehört sich das') : e.kind === 'draw' ? msg('A handshake, nobody is thrown', 'Handschlag, keiner liegt') : msg('He wipes you clean', 'Er wischt dich sauber'), 'is-good', 1.4); w.wipeT = 0; } else if (e.type === 'end') schwinget.carry(run, g);
  },
  result(run, g, e) {
    const w = run.swg, U = w.ui, won = e.kind === 'flat' || e.kind === 'win';
    U.board.hidden = false; U.boardMark.textContent = e.mark.toFixed(2);
    U.boardText.textContent = `${t(KIND[e.kind])}${e.bonus ? ` · +${e.bonus}` : ''}`;
    w.boardT = 3.6; w.overT = 0; w.helped = e.kind === 'draw' ? 3 : 0; w.judgeUp = 1.6;
    if (won) rinkSound(run, 'cheer', e.kind === 'flat' ? 1 : 0.6); else if (e.kind === 'loss') rinkSound(run, 'ooh');
  },
  /** The feast is won: up on two pairs of shoulders */
  carry(run, g) { const w = run.swg; w.leaving = null; if (g.champion) { w.carry = 1e-3; w.carriers = [w.foes[0], w.foes[1]]; for (const f of w.cast.people) if (f !== w.judge) f.shown = f === w.me || w.carriers.includes(f); rinkSound(run, 'cheer'); rinkSound(run, 'horn', 0.5); w.hud.flash(msg('Festival winner!', 'Festsieger!'), 'is-gold', 4); } else w.motion.pose('stand', { fade: 0.5 }); },
  after(run, ctx, dt) {
    const w = run.swg, g = G(run);
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt;
    if (!live(run) && run.phase !== 'intro') w.motion.update(dt);
    schwinget.people(run, g, dt);
    run.workParticles?.update(dt, ctx.camera);
    if (run.phase !== 'intro') schwinget.camera(run, g, ctx.camera, dt);
    schwinget.draw(run, g, dt);
  },
  people(run, g, dt) {
    const w = run.swg, m = w.motion, y = w.centre.y, sdt = dt * w.slow;
    if (w.carry) schwinget.shoulders(w, dt);
    else if (g.phase === 'walk') {
      // both to their places, the last one off the sawdust
      const a = m.spot(0), b = m.spot(1);
      w.me.walk(dt, a.x, a.z, 1.5, a.yaw, w.ground); if (w.foe) w.foe.walk(dt, b.x, b.z, 2.1, b.yaw, w.ground);
    } else if (w.foe) {
      m.strike(w.me, w.foe);
      // on his back in the sawdust: a cloud of it, a thump, and it sticks to him
      if (m.landed && !w.landed) {
        w.landed = true; w.shake = 1;
        const who = m.clip.swap ? w.me : w.foe, s = m.spot(m.clip.swap ? 0 : 1);
        who.wear({ pack: true, splint: true });
        rinkSound(run, 'save', 1); rinkSound(run, 'boards', 0.5);
        const n = QUALITY.mobile ? 26 : 60;
        for (let i = 0; i < n; i++) { const q = i * 2.4, v = 0.8 + Math.random() * 2.2; run.workParticles?.spawn({ x: s.x + Math.cos(q) * 0.35, y: y + 0.08, z: s.z + Math.sin(q) * 0.35, vx: Math.cos(q) * v, vy: 1 + Math.random() * 2.4, vz: Math.sin(q) * v, gravity: 8, life: 0.55 + Math.random() * 0.5, size0: 0.03 + Math.random() * 0.06, size1: 0.06, alpha: 0.95, r: 0.86, g: 0.68, b: 0.42, kind: 'lump' }); }
      }
      if (g.phase === 'ground') { const who = g.side > 0 ? w.foe : w.me; who.wear({ pack: true, splint: true }); }
      // a swing that did not go through: back into the hold
      if (g.phase === 'stand' && m.done) m.pose('grip', { fade: 0.42 });
      if (g.phase === 'over' && live(run)) { w.overT += sdt; if (w.helped === 0 && w.overT > 0.9) { w.helped = 1; m.help(); } else if (w.helped === 1 && w.overT > 1.95) { w.helped = 2; m.up(); } }
      if (g.phase === 'wipe' && m.clip.id === 'wipe') { w.wipeT = (w.wipeT || 0) + dt; if (w.wipeT > 1.3) (m.clip.swap ? w.me : w.foe).wear({ pack: false, splint: w.wipeT < 1.7 }); }
    }
    if (w.leaving) {
      const f = w.leaving, [x, z] = spin(w.centre, HOME, 3.4, 6.6);
      w.leaveT += dt;
      if (f.walk(dt, x, z, 1.9, HOME, w.ground) < 0.3 || w.leaveT > 6) { f.shown = false; w.leaving = null; }
    }
    // the referee keeps to the far side of the two and looks at them
    const j = w.judge, c = w.motion.at, a = (w.cam?.a ?? 0) + Math.PI, jx = c.x + Math.sin(a + 0.55) * 2.7, jz = c.z + Math.cos(a + 0.55) * 2.7, far = Math.hypot(jx - j.x, jz - j.z);
    if (far > 0.9) w.judgeGo = true; if (far < 0.15) w.judgeGo = false;
    const face = Math.atan2(c.x - j.x, c.z - j.z);
    if (w.judgeGo) j.walk(dt, jx, jz, 1.3, face, w.ground); else j.step(dt, j.x, j.z, face, w.ground);
    w.judgeUp = Math.max(0, (w.judgeUp || 0) - dt);
    w.judgeK = (w.judgeK || 0) + ((w.judgeUp > 0 ? 1 : 0) - (w.judgeK || 0)) * Math.min(1, dt * 8);
    if (w.judgeK > 0.02) j.reach(1, _t.set(j.x + Math.sin(face) * 0.25 - Math.cos(face) * 0.3, y + 1.35 + w.judgeK * 0.65, j.z + Math.cos(face) * 0.25 + Math.sin(face) * 0.3), new THREE.Vector3(-Math.cos(face), -0.2, Math.sin(face)), w.judgeK);
    w.cast.flush();
  },
  shoulders(w, dt) {
    w.carry += dt;
    const c = w.centre, yaw = HOME + Math.PI * 0.5 + Math.sin(w.carry * 0.35) * 0.5, bob = Math.abs(Math.sin(w.carry * 3.2)) * 0.035;
    _q.setFromAxisAngle(UP, yaw);
    const rise = clamp(w.carry / 0.9, 0, 1), up = (1 - rise * rise * (3 - 2 * rise)) * -0.62;
    CARRIED.hands[0][1] = 2.42 + Math.sin(w.carry * 6) * 0.08; CARRIED.hands[1][1] = 2.42 + Math.cos(w.carry * 5.3) * 0.08;
    w.me.strike(CARRIED, c.x, c.y + bob + up, c.z, _q);
    w.carriers.forEach((f, i) => { const s = i ? -1 : 1, [x, z] = spin(c, yaw, s * 0.31, 0); f.strike(CARRIER(s), x, c.y + bob * 0.6 + up * 0.5, z, _q); });
  },
  camera(run, g, cam, dt) {
    const w = run.swg, m = w.motion, a = m.spot(0, w.sa ??= {}), b = m.spot(1, w.sb ??= {});
    let x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, high = 0.84, dist = 2.95, up = 0.68;
    if (g.phase === 'walk' && !w.carry) { x = w.centre.x; z = w.centre.z; dist = 4.7; high = 1.0; up = 1.0; } else if (g.phase === 'hand' || g.phase === 'grip') { dist = 3.2; high = 0.95; } else if (g.phase === 'ground') { dist = 2.6; high = 0.35; up = 0.85; } else if (g.phase === 'fly') { dist = 3.25; high = 0.7; up = 0.45; } else if (g.phase === 'over' && w.helped < 2) { dist = 3.2; high = 0.7; up = 0.75; } else if (g.phase === 'over' || g.phase === 'wipe') { dist = 3.7; high = 1.25; up = 0.6; }
    if (w.carry) { x = w.centre.x; z = w.centre.z; dist = 4.7; high = 1.75; up = 0.2; }
    // beside the two, on whichever side it already is; it goes round with them, slowly
    const axis = Math.atan2(b.x - a.x, b.z - a.z), C = w.cam || (w.cam = { a: axis - Math.PI / 2 - 0.3, x, z, high, dist, up });
    const want = w.carry ? HOME + Math.PI * 0.5 + 0.75 - w.carry * 0.12 : [axis - Math.PI / 2 - 0.3, axis + Math.PI / 2 + 0.3].reduce((p, q) => (Math.abs(turn(q - C.a)) < Math.abs(turn(p - C.a)) ? q : p)), e = (r) => 1 - Math.exp(-r * dt);
    C.a += clamp(turn(want - C.a), -0.8, 0.8) * e(w.carry ? 2.5 : g.phase === 'walk' ? 0.2 : g.phase === 'fly' || g.phase === 'over' ? 2 : 1.2);
    C.x += (x - C.x) * e(5); C.z += (z - C.z) * e(5); C.high += (high - C.high) * e(4); C.dist += (dist - C.dist) * e(3); C.up += (up - C.up) * e(3);
    w.shake = Math.max(0, w.shake - dt * 2.4);
    const tall = globalThis.innerHeight > globalThis.innerWidth ? 1.75 : 1, k = w.shake * w.shake * 0.05, low = globalThis.innerHeight <= 480, D = C.dist * tall * (low ? 1.3 : 1), aside = low ? 0.42 : 0;
    // (a phone held across: the mission's card takes the left, so the two stand a little to the right of the middle)
    cam.position.set(C.x + Math.sin(C.a) * D + Math.sin(w.t * 61) * k, w.centre.y + C.high * 0.55 + C.up * (0.75 + 0.25 * tall) + Math.sin(w.t * 73) * k, C.z + Math.cos(C.a) * D);
    cam.lookAt(C.x - Math.cos(C.a) * aside, w.centre.y + C.high * (tall > 1 ? 1.12 : low ? 0.9 : 0.72), C.z + Math.sin(C.a) * aside);
    cam.updateMatrixWorld();
  },
  draw(run, g, dt) {
    const w = run.swg, U = w.ui, on = live(run);
    if (w.lineIn > 0 && (w.lineIn -= dt) <= 0) w.hud.flash(w.line, '', 2);
    if (w.boardT > 0 && (w.boardT -= dt) <= 0) U.board.hidden = true;
    w.hud.update(dt, { points: schwingetPoints(g) });
    // (a phone held upright: under the points, what is called out below it)
    if ((w.placed = (w.placed || 0) - dt) <= 0) {
      w.placed = 0.4;
      const up = globalThis.innerHeight > globalThis.innerWidth && document.body.classList.contains('touch-enabled'), r = up ? w.hud.root.getBoundingClientRect?.() : null;
      U.men.style.top = r?.height ? `${Math.round(r.bottom + 5)}px` : '';
      const flash = w.hud.root.querySelector?.('.rsc-flash'); if (flash) Object.assign(flash.style, r?.height ? { marginTop: '100px', whiteSpace: 'normal', width: '90vw', textAlign: 'center' } : { marginTop: '', whiteSpace: '', width: '', textAlign: '' });
    }
    const show = (n, v) => { if (n.hidden === v) n.hidden = !v; };
    show(U.men, on || run.phase === 'intro' ? on : false); show(U.pad, on && (g.phase === 'stand' || g.phase === 'grip' || g.phase === 'rise')); show(U.actBox, on && ['hand', 'grip', 'stand', 'ground', 'wipe'].includes(g.phase) && !(g.wait && g.phase !== 'stand')); show(U.meter, on && ((g.phase === 'grip' && !g.wait) || g.phase === 'ground'));
    const set = (o, f, low) => { const s = `scaleX(${clamp(f, 0, 1).toFixed(3)})`; if (o.s !== s) { o.s = s; o.i.style.transform = s; } o.b.classList.toggle('is-low', !!low); };
    set(U.stand, g.me.stand / 100, g.me.stand < 32); set(U.hisStand, g.him.stand / g.foe.tough, false); set(U.power, g.me.power / 100, g.me.power < 25); set(U.hisPower, g.him.power / 100, false);
    if (w.name !== g.foe.name) { w.name = g.foe.name; U.name.textContent = g.foe.name; }
    if (w.marked !== g.marks.length || w.now !== g.bout) { w.marked = g.marks.length; w.now = g.bout; U.mark.forEach((s, i) => { const r = g.marks[i]; s.textContent = r ? r.mark.toFixed(2) : String(i + 1); s.className = r ? (r.kind === 'flat' ? 'is-ten' : r.kind === 'win' ? 'is-won' : r.kind === 'loss' ? 'is-lost' : '') : i === g.bout ? 'is-now' : ''; }); }
    const label = t(schwinget.actLabel(run));
    if (w.label !== label) { w.label = label; U.keys.act.label.textContent = label; }
    const slack = g.phase === 'ground' && (g.breath < 0.12) === (g.side > 0), cue = g.phase === 'stand' ? w.cue?.key : null;
    for (const k in U.keys) { U.keys[k].classList.toggle('is-cue', k === cue || (k === 'act' && slack)); if (k !== 'act') U.keys[k].classList.toggle('is-off', g.phase !== 'stand' || g.act?.kind === 'busy'); }
    if (!U.meter.hidden) {
      const ground = g.phase === 'ground';
      U.meter.classList.toggle('is-ground', ground); U.meter.classList.toggle('is-slack', slack);
      U.meterFill.style.transform = `scaleX(${clamp(ground ? g.u : gripAt(g.swingT), 0, 1).toFixed(3)})`;
      const text = t(ground ? (g.side > 0 ? msg('Turn him on his back', 'Dreh ihn auf den Rücken') : msg('Your back is close to the sawdust', 'Dein Rücken ist nah am Sägemehl')) : msg('Close the hand in the green', 'Im Grünen zupacken'));
      if (w.meterText !== text) { w.meterText = text; U.meterText.textContent = text; }
    }
  }
};
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const SCHWINGET_FEATURES = { schwinget };
