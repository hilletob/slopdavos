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
import { choiceCards, hudPanel, meter, setText, speech, timingBar } from './hud-kit.js';
import { FOR_STANCE, SWING, createSchwinget, gripAt, schwingetPoints, stepSchwinget } from './missions-data-schwinget.js';

// js/missions-schwinget.js
// The runtime of the Sertig Schwinget (js/missions-data-schwinget.js has the rules, js/schwinger-figures.js the two bodies and
// their swings, js/event-schwinget.js the feast round them): one feature, `schwinget`. The player's own figure in breeches of
// drill in the first ring, the opponents who walk in one after the other, the referee; a camera low beside the two that goes
// round with them. The display: both men's stand and strength in the panel, the four swings laid out as the keys lie, the bar of the
// hold and of the ground, the judges' board with the mark. All of it goes with the run.
// (hud-kit)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const RING = 0, HOME = 0.6; // (the ring, and how the pair stands in it at the start: across the way the camera looks up the valley)
OUTFITS.schwJudge ??= { ...OUTFITS.schwRef, gear: OUTFITS.schwRef.gear && ((h) => OUTFITS.schwRef.gear(h).map((p) => (p.hex < 0 ? { ...p, hex: 0xf2c200, geometry: tinted(p.geometry, 0xf2c200) } : p))) };
function tinted(g, hex) { const c = new THREE.Color(hex), a = g.attributes.color; if (a) for (let i = 0; i < a.count; i++) a.setXYZ(i, c.r, c.g, c.b); return g; }

/** The looks of the opponents: a figure each, two of them worn twice on a phone */
const LOOKS = [{ model: 'm02', outfit: 'schwTurner', tall: 1.05, seed: 0.2 }, { model: 'm04', outfit: 'schwSenn2B', tall: 1.0, seed: 0.5 }, { model: 'm02', outfit: 'schwGreen', tall: 0.98, seed: 0.7 }, { model: 'm04', outfit: 'schwTurner2B', tall: 1.02, seed: 0.35 }, { model: 'm02', outfit: 'schwKing', tall: 1.1, seed: 0.9 }, { model: 'm04', outfit: 'schwKingB', tall: 1.07, seed: 0.1 }];
const LOOK_OF = { flurin: 0, hitsch: 1, luzi: 2, koebi: 3, gieri: 4, res: 5, beni: 2 }, FEWER = { 2: 0, 3: 1 };

// (the two men side by side, the six marks; the four swings as W over A S D; the judges' board)
const CSS = `
.is-compact .swg-men { flex: 1 1 200px; } .swg-men { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 14px; } .swg-men > strong { font-size: var(--t-2); font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .swg-men > strong + strong { text-align: right; }
.swg-men .hud-row { display: block; } .swg-men .hud-row > b, .swg-men .hud-row > small { display: none; } .swg-men .is-his .hud-bar > span { transform-origin: right; } .swg-men .is-thin > .hud-bar { height: 5px; }
.swg-marks { grid-column: 1 / 3; display: flex; gap: 4px; } .swg-marks > span { flex: 1; text-align: center; padding: 2px 0; border-radius: 6px; background: var(--well); font-size: var(--t-1); font-weight: 650; }
.swg-marks > .is-now { box-shadow: inset 0 0 0 1.5px var(--taxi); } .swg-marks > .is-ten { color: var(--taxi-ink); background: var(--taxi); } .swg-marks > .is-won { color: var(--ok); } .swg-marks > .is-lost { color: var(--bad); }
.swg-pad { width: min(380px, 100%); } .swg-pad .hud-choice-row { grid-template-columns: repeat(3, 1fr); } .swg-pad .hud-pick:first-child { grid-column: 2; } .swg-pad .hud-pick:nth-child(2) { grid-column: 1; }
.swg-pad .hud-pick[data-state='right'] { color: #08210f; background: var(--ok); }
.is-compact .swg-pad { padding: 0; border: 0; background: none; box-shadow: none; backdrop-filter: none; -webkit-backdrop-filter: none; } .is-compact .swg-pad::before, .is-compact .swg-pad::after { display: none; } .is-compact .swg-pad .hud-pick:not([data-state='right']) { background: var(--glass-strong); }
.is-short .swg-pad .hud-choice-row { grid-template-columns: repeat(4, 1fr); gap: 5px; } .is-short .swg-pad .hud-pick.hud-pick { grid-column: auto; padding: 4px 2px; font-size: var(--t-1); }
body.mission-own-controls.is-compact.is-short:has(.swg-pad):has(.touch-action:not([hidden])) #hud-dock { bottom: 22px; } /* (between the thumbs) */
.swg-board { text-align: center; } .swg-board > b { display: block; font-size: 38px; line-height: 1; font-weight: 750; } .swg-board > span { font-size: var(--t-3); font-weight: 650; color: var(--text-2); }
`;

const SAY = {
  high: msg('He stands upright: lift him!', 'Er steht aufrecht: heb ihn!'), push: msg('He pushes: over your hip!', 'Er schiebt: über die Hüfte!'), back: msg('He sits back: trip him backwards!', 'Er sitzt nach hinten: leg ihn um!'), step: msg('His right leg is ahead: hook it!', 'Sein rechtes Bein steht vorn: hak ein!'),
  coil: msg('He gathers himself: brace!', 'Er holt aus: gegenhalten!')
};
const ACT = { hand: msg('Shake hands', 'Handschlag'), grip: msg('Take the hold', 'Griff fassen'), stand: msg('Brace', 'Gegenhalten'), press: msg('Press!', 'Drücken!'), bridge: msg('Bridge!', 'Brücke!'), wipe: msg('Wipe off the sawdust', 'Sägemehl abwischen'), thank: msg('Shake hands', 'Handschlag'), walk: msg('Go on', 'Weiter') };
const KIND = { flat: msg('Flat throw!', 'Plattwurf!'), win: msg('Won on the ground', 'Am Boden gewonnen'), draw: msg('Drawn', 'Gestellt'), loss: msg('Lost', 'Verloren') };

const PAD = [['kurz', 'W'], ['brienzer', 'A'], ['huefter', 'S'], ['uebersprung', 'D']];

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
    const key = (id, k, code, kbd, pad) => ({ id: `swg-${k}`, label: SWING[id].name, keys: [code], kbd: [kbd], keyboard: false, touch: () => false, pad, run: () => schwinget.press(run, k) });
    run.actions([
      key('kurz', 'up', 'KeyW', 'W', 'up'), key('brienzer', 'left', 'KeyA', 'A', 'left'), key('huefter', 'down', 'KeyS', 'S', 'down'), key('uebersprung', 'right', 'KeyD', 'D', 'right'),
      { id: 'swg-act', role: 'act', label: () => t(schwinget.actLabel(run)), icon: 'i-hand', keyboard: false, when: () => schwinget.acts(run), run: () => schwinget.press(run, 'act') }
    ], { replace: true });
    run.vehiclePanel({ mode: 'person', label: 'In the sawdust', speed: false, camera: false });
    run.cleanups.push(() => walkerBack(run));
  },
  display(run) {
    const w = run.swg;
    w.hud = rescueHud(run, [], { mult: false });
    const men = el('div', 'hud-own swg-men'), U = { men }, bar = (his, thin, tone) => { const m = meter({ tone }); m.root.classList.toggle('is-his', his); m.root.classList.toggle('is-thin', thin); return m; };
    U.name = el('strong', null, '');
    U.stand = bar(false, false, 'ok'); U.hisStand = bar(true, false, 'warn'); U.power = bar(false, true, 'info'); U.hisPower = bar(true, true, 'info');
    const marks = el('div', 'swg-marks'); U.mark = Array.from({ length: 6 }, (_v, i) => { const s = el('span', null, String(i + 1)); marks.append(s); return s; });
    men.append(el('strong', null, t(msg('You', 'Du'))), U.name, U.stand.root, U.hisStand.root, U.power.root, U.hisPower.root, marks);
    w.hud.root.append(men);
    U.pad = choiceCards(run, { onPick: (k) => schwinget.press(run, k) }); U.pad.root.classList.add('swg-pad');
    U.meter = timingBar(run); U.speech = speech(run);
    U.board = hudPanel(run, 'dock', 'info', 'swg-board'); U.boardMark = el('b'); U.boardText = el('span'); U.board.append(U.boardMark, U.boardText); U.board.hidden = true;
    w.ui = U;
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
    w.ui.board.hidden = true; w.ui.speech.hush();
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
    w.pressed = k; w.pressT = 0.13;
  },
  key(run, e) {
    const k = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'act' }[e.code];
    if (!k || run.phase === 'intro' || !live(run)) return;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
    if (!e.repeat) schwinget.press(run, k);
  },
  /** Whether Space has something to do now */
  acts(run) { const g = G(run); return !!g && live(run) && ['hand', 'grip', 'stand', 'ground', 'wipe'].includes(g.phase) && !(g.wait && g.phase !== 'stand'); },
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
    const sig = `${g.phase}|${g.side}|${g.wait ? 1 : 0}`;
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
    U.speech.hush();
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
    if (w.lineIn > 0 && (w.lineIn -= dt) <= 0) U.speech.say(w.line, { who: g.foe.name, seconds: 2.6 });
    if (w.boardT > 0 && (w.boardT -= dt) <= 0) U.board.hidden = true;
    w.hud.update(dt, { points: schwingetPoints(g) });
    if (!on) { w.hud.root.hidden = true; U.pad.hide(); U.meter.hide(); return; }
    U.stand.set({ f: g.me.stand / 100, low: g.me.stand < 32 }); U.hisStand.set({ f: g.him.stand / g.foe.tough }); U.power.set({ f: g.me.power / 100, low: g.me.power < 25 }); U.hisPower.set({ f: g.him.power / 100 });
    setText(U.name, g.foe.name);
    if (w.marked !== g.marks.length || w.now !== g.bout) { w.marked = g.marks.length; w.now = g.bout; U.mark.forEach((s, i) => { const r = g.marks[i]; s.textContent = r ? r.mark.toFixed(2) : String(i + 1); s.className = r ? (r.kind === 'flat' ? 'is-ten' : r.kind === 'win' ? 'is-won' : r.kind === 'loss' ? 'is-lost' : '') : i === g.bout ? 'is-now' : ''; }); }
    // the four swings: what fits his stance now is green in the first bouts, the key just pressed yellow
    const touch = document.body.classList.contains('touch-enabled');
    if ((w.pressT = (w.pressT || 0) - dt) <= 0) w.pressed = null;
    if (g.phase === 'stand' || g.phase === 'rise' || (g.phase === 'grip' && g.wait)) {
      const cue = g.phase === 'stand' ? w.cue?.key : null, off = g.phase !== 'stand' || g.act?.kind === 'busy';
      U.pad.show({ items: PAD.map(([id, kbd]) => { const k = SWING[id].key; return { id: k, label: SWING[id].name, key: touch ? null : kbd, disabled: off, state: k === cue ? 'right' : k === w.pressed ? 'on' : '' }; }) });
    } else U.pad.hide();
    // the hold: close the hand in the green. The ground: press while he gathers breath (under him: bridge on the beat)
    if (g.phase === 'ground') U.meter.show({ label: g.side > 0 ? msg('Turn him on his back', 'Dreh ihn auf den Rücken') : msg('Your back is close to the sawdust', 'Dein Rücken ist nah am Sägemehl'), band: g.side > 0 ? [0, 0.12] : [0.12, 1], at: g.breath, done: g.u });
    else if (g.phase === 'grip' && !g.wait) U.meter.show({ label: msg('Close the hand in the green', 'Im Grünen zupacken'), band: [0.82, 1], at: gripAt(g.swingT) });
    else U.meter.hide();
  }
};
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const SCHWINGET_FEATURES = { schwinget };
