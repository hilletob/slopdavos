import { MissionAudio } from './missions-fx.js';
import { particles } from './missions-kit.js';
import { live } from './missions-blaulicht.js';
import { chime, whistle } from './police-kit.js';
import { msg } from './messages.js';
import { t as tr } from './i18n.js';
import { el } from './dom.js';
import { hudSay, missionPanel } from './hud-kit.js';
import { styleOnce } from './missions-blaulicht.js';
import { DOCK } from './lake-sport-data.js';
import { chainWorth } from './wake-ride.js';
import { WAKE_ROWS, createWakeView, dressPlayer, followWake, wakeEvent, wakeInput, wakeRows, wakeSound } from './wake-world.js';
import { standings, wakeDoing } from './missions-data-wake.js';

// js/missions-wake.js
// The runtime of the contest at the Wake Weeks (js/missions-data-wake.js has the rules, js/wake-ride.js the riding, js/wake-world.js
// the cable and how a rider looks): one feature, `cable`. The player's own figure on the rope, the panel with the chain and its
// multiplier, the start list with what the others have. A and D cut out and spin, W and S speed and roll, Space jumps and grabs.
// (hud-kit)

const CSS = '.wake-list { display: flex; flex-wrap: wrap; gap: 4px; } .wake-list > span { padding: 2px 6px; border-radius: 6px; background: var(--well); font-size: var(--t-1); font-weight: 600; } .wake-list .me { box-shadow: inset 0 0 0 1px var(--gold); } .is-short .wake-list { display: none; }';

const cable = {
  setup(run) {
    const cm = run.hooks.controllerManager, person = cm.entities.person, w = run.cable = { t: 0, saved: { chaseDistance: person.chaseDistance, chaseHeight: person.chaseHeight }, poser: null, listed: '', was: '' };
    w.sound = new MissionAudio(run.hooks.audio);
    w.view = createWakeView(run.group); w.dress = dressPlayer(run.group, person);
    run.cleanups.push(() => w.view.dispose(), () => w.dress.dispose(), () => { run.wakeWater?.set(0); run.wakeRail?.set(0); });
    styleOnce('wake-css', CSS);
    w.hud = missionPanel(run, { rows: WAKE_ROWS }); w.list = el('div', 'hud-own wake-list'); w.hud.root.append(w.list);
    const mode = () => wakeDoing(run.state?.game || { phase: 'ride', rider: { mode: 'dock' } }), hint = (kbd, air, label) => ({ kind: 'hint', kbd, label, when: () => mode() !== 'dock' && (mode() === 'air') === air });
    w.mode = mode;
    run.actions([{ kind: 'hint', kbd: ['Space'], label: msg('start the cable', 'Seil starten'), when: () => mode() === 'dock' }, hint(['A', 'D'], false, msg('cut out · balance', 'kanten · Balance')), hint(['W', 'S'], false, msg('faster, slower', 'schneller, langsamer')), hint(['Space'], false, msg('hold and let go: jump', 'halten und loslassen: springen')),
      hint(['A', 'D'], true, msg('spin', 'drehen')), hint(['W', 'S'], true, msg('roll', 'Rolle')), hint(['Space'], true, 'Grab')], { replace: true });
    run.vehiclePanel({ mode: 'person', label: msg('Wakeboard', 'Wakeboard'), topSpeedKmh: 40 });
    run.button('up', msg('Jump', 'Springen'));
    w.drive = (dt) => cable.drive(run, dt, cm);
    w.pose = (dt) => { const g = run.state?.game; if (!g) return; w.view.place(g.rider, w.t, dt); w.dress.pose(w.view, g.rider, w.t, dt); };
    cm.personDriver = w.drive; cm.personPoser = w.pose;
    run.cleanups.push(() => { if (cm.personDriver === w.drive) cm.personDriver = null; if (cm.personPoser === w.pose) cm.personPoser = null; });
  },
  reset(run) {
    const w = run.cable, cm = run.hooks.controllerManager, p = cm.entities.person;
    w.hud.root.hidden = false; w.hud.clear(); w.view.foam.clear(); w.view.spray.clear(); w.view.carS = null; w.listed = ''; run.workParticles?.clear();
    cm.personDriver = w.drive; cm.personPoser = w.pose; p.chaseDistance = 6.6; p.chaseHeight = 2.5; w.dress.show(true); p.heading = DOCK.yaw;
  },
  teardown(run) {
    const w = run.cable, cm = run.hooks.controllerManager, p = cm.entities.person;
    if (cm.personDriver === w.drive) cm.personDriver = null;
    if (cm.personPoser === w.pose) cm.personPoser = null;
    Object.assign(p, w.saved, { slopePitch: 0, speed: 0, verticalVel: 0 }); p.rig.placed = false; w.hud.root.hidden = true; w.dress.show(false);
    // (out of the water onto the dock)
    const x = DOCK.x - Math.sin(DOCK.yaw) * 0.6, z = DOCK.z - Math.cos(DOCK.yaw) * 0.6;
    p.position.set(x, cm.getGroundHeight(x, z, 'person', DOCK.y + 0.3), z);
  },
  /** The controllers' personDriver: the keys into the rules' input, the figure where the rules have the rider */
  drive(run, dt, cm) {
    const g = run.state?.game, p = cm.entities.person;
    if (!g) return;
    wakeInput(cm, dt, run.state.input);
    if (!live(run)) { run.state.input.act = false; run.state.input.y = 0; }
    followWake(p, g.rider, dt); run.lastPos?.copy(p.position); // (back to the start: no teleport)
  },
  after(run, ctx, dt) {
    const w = run.cable, g = run.state?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt;
    const r = g.rider;
    if (w.rider !== r) { w.rider = r; w.view.foam.clear(); w.view.spray.clear(); }
    for (const e of g.events.splice(0)) cable.event(run, g, e);
    w.view.wash(run, r, dt); particles(run).update(dt, ctx.camera); wakeSound(run, r);
    const m = w.mode(); if (m !== w.was) { w.was = m; run.button('up', m === 'air' ? 'Grab' : m === 'dock' ? msg('Go', 'Los') : msg('Jump', 'Springen')); run.hooks.actions?.notify(); }
    w.hud.update(dt, { points: (g.phase === 'ride' ? r.total : g.results.at(-1) || 0) + chainWorth(r), mult: r.chain?.mult || 1, rows: wakeRows(r) });
    const list = standings(g), key = list.map((q) => `${q.name || ''}${q.points}`).join('|');
    if (key !== w.listed) { w.listed = key; w.list.replaceChildren(...list.map((q, i) => el('span', q.me ? 'me' : '', `${i + 1}. ${q.me ? tr('You') : q.name} ${q.points}`))); }
  },
  event(run, g, e) {
    const w = run.cable;
    wakeEvent(run, w.view, w.sound, e);
    if (e.kind === 'go') whistle(run);
    else if (e.kind === 'bank' && e.points) chime(run);
    else if (e.kind === 'result') { chime(run, e.better); hudSay(msg('Run {r}: {p} points, place {n}', 'Lauf {r}: {p} Punkte, Rang {n}', { r: e.run, p: e.points, n: e.place }), 'gold', 3.4, { big: true }); }
    else if (e.kind === 'next') hudSay(msg('Second run: all or nothing', 'Zweiter Lauf: alles oder nichts'), 'ok', 2.6);
  }
};
export const WAKE_FEATURES = { cable };
