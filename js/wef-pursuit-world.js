import { tally } from './play-stats.js';
import { createPatrolVoice } from './radio.js';
import { getLanguage } from './i18n.js';
import * as THREE from 'three/webgpu';
import { CarPool } from './mission-cars.js';
import { CHASE, CITY, awayText, beforeGate, calmText, caughtSubText, caughtText, chaseText, createPursuit, fineFor, fineSubText, footText, holdText, lostSubText, lostText, runText, seenSubText, seenText, startSubText, startText } from './wef-pursuit.js';
import { createWatch } from './police-watch.js';
import { releaseVehicle, inService } from './hijack.js';
import { hudPanel, meter as bar } from './hud-kit.js';
import { styleOnce } from './missions-blaulicht.js';
import { playerContact, playerMass } from './vehicle-specs.js';

// js/wef-pursuit-world.js
// (hud-kit)
// The police behind whoever puts others in danger with a car while a patrol car of the traffic looks on (js/police-watch.js),
// and behind whoever drives into the closed streets of the WEF (js/wef-pursuit.js has the rules): the two patrol
// cars with their blue light and siren, what their pushes do to the player's car, the word at the top with the bar (red: how
// nearly they have you; green: how nearly you are rid of them), the dots on the radar. Never during a
// mission nor at the wheel of a patrol car; the gates are open to buses, snow ploughs and a taxi with its fare.

const CSS = `
.wefp { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 5px 10px; font-weight: 650; } .wefp.is-held { background: rgba(125, 26, 20, 0.92); }
/* (a phone: beside the toolbar, as the missions' strip) */
.is-compact:not(.is-short) .wefp { margin-right: calc(var(--bar-w) + 6px); min-height: var(--bar-h); }
.wefp-lights { display: flex; gap: 4px; } .wefp-lights > i { width: 9px; height: 9px; border-radius: 50%; background: var(--info); animation: wefp 0.7s steps(2) infinite; } .wefp-lights > i + i { animation-delay: -0.35s; }
.wefp > .hud-row { grid-column: 1 / -1; display: block; } @keyframes wefp { 50% { background: var(--sign-blue); } }
`;

export function buildWefPursuit({ scene, controllers, eventWorld, traffic, camera, solid, trafficBodies, missions, takeover, taxi, wallet, say, veil, teleport, mapSystem, setText, audio, voiceAudio = null, finish = () => {} }) {
  // (a wall where a patrol car wants to go: as for the player's own car)
  const p = createPursuit(CHASE, { free: (x, z, yaw) => controllers.isSpotClear('car', x, z, yaw) }), group = new THREE.Group(), list = [], sirens = [];
  group.name = 'WefPursuit';
  const watch = createWatch(), resting = []; // (resting: patrol cars after a chase, standing there until nobody looks)
  let pool = null, panel = null, meter = null, text = null, busy = false;
  const me = { x: 0, z: 0, yaw: 0, speed: 0, driving: false, exempt: false, permit: false, closures: [], body: { angularVel: 0 } };

  // (built with the first chase: two cars and a bar nobody else needs)
  function open(shown = true) {
    if (!pool) {
      scene.add(group);
      pool = new CarPool({ storage: (o) => o, group, hooks: { trafficBodies }, trafficBodies: [] }, { kinds: { police: 2 }, bodies: 2 });
      finish([group]);
      styleOnce('wefp-css', CSS);
      panel = hudPanel(null, 'top', 'panel', 'wefp'); panel.setAttribute('role', 'status');
      const lights = document.createElement('div'); lights.className = 'wefp-lights'; lights.append(document.createElement('i'), document.createElement('i'));
      text = document.createElement('span'); meter = bar({ tone: 'bad' });
      panel.append(lights, text, meter.root);
      for (let i = 0; i < 2; i++) sirens.push({ edge: null, isPolice: true, blue: true, bodyType: 'sedan', x: 0, z: 0, yaw: 0, yawOffset: 0, speed: 0, acc: 0, wait: 0, gap: 99, leaderSpeed: 9, conn: null, yielding: false, driver: { a: 1.6 } });
    }
    group.visible = true; panel.hidden = !shown;
    if (audio && !audio.extra?.includes(sirens[0])) audio.extra = [...(audio.extra || []), ...sirens];
  }
  function shut() {
    if (!pool) return;
    pool.draw([]); group.visible = resting.length > 0; panel.hidden = true;
    for (const s of sirens) s.edge = null;
  }
  // (their loudspeaker: js/radio.js)
  const shout = createPatrolVoice({ audio: voiceAudio, lang: getLanguage });
  const permit = (body) => body?.kind === 'bus' || body?.kind === 'plough' || taxi()?.state === 'fare';
  // Whoever could see it: the traffic's patrol cars, and those that stand at an event (their set's `patrols`)
  const seers = [];
  function patrols() {
    seers.length = 0;
    for (const v of traffic?.cars || []) if (v.isPolice && inService(v) && v.edge) seers.push({ x: v.x, z: v.z, yaw: v.yaw + (v.yawOffset || 0), v: v.speed, car: v });
    for (const q of eventWorld.part?.patrols || []) seers.push({ x: q.x, z: q.z, yaw: q.yaw, v: 0, car: null });
    return seers;
  }
  function clear(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 2.2);
    for (let i = 1; i < n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (solid?.(x, z, controllers.getGroundHeight(x, z, 'car') + 1.9)) return false; }
    return true;
  }
  /** Something the player's car did (js/gta-damage.js, js/pedestrian-system.js, js/event-people.js) */
  let ownSpeed = 0;
  function note(cause, x, z, blow) {
    if (controllers.activeMode !== 'car' || missions.run || busy) return;
    if (p.on) { if (cause !== 'car') p.more(); return; }
    watch.note(cause, x, z, { blow, own: ownSpeed });
  }
  controllers.onStrike = (e, speed, other) => { if (e?.type === 'car' && other && !other.parked && !other.held && (other.bike || other.edge || other.bus)) note(other.bike ? 'bike' : 'car', other.x, other.z, speed); };
  traffic?.setLeapListener?.((q) => note('people', q.x, q.z));

  let shown = '';
  function place(c, blue) {
    const y = controllers.getGroundHeight(c.x, c.z, 'car'), s = Math.sin(c.yaw) * 2.3, k = Math.cos(c.yaw) * 2.3;
    const a = controllers.getGroundHeight(c.x + s, c.z + k, 'car'), b = controllers.getGroundHeight(c.x - s, c.z - k, 'car');
    list.push({ body: 'police', x: c.x, y: Math.max(y, (a + b) / 2), z: c.z, yaw: c.yaw, pitch: -Math.atan2(a - b, 4.6), speed: c.v, brake: c.brake, blue, solid: true });
  }
  // (after a chase they do not vanish before your eyes)
  const _d = new THREE.Vector3();
  function stepResting(dt) {
    const at = camera().position; camera().getWorldDirection(_d);
    for (let i = resting.length - 1; i >= 0; i--) {
      const c = resting[i], dx = c.x - at.x, dz = c.z - at.z, d = Math.hypot(dx, dz);
      if (d > 140 || (d > 22 && dx * _d.x + dz * _d.z < -0.1 * d)) { resting.splice(i, 1); continue; }
      c.v = Math.max(0, c.v - 7 * dt); c.x += Math.sin(c.yaw) * c.v * dt; c.z += Math.cos(c.yaw) * c.v * dt; c.brake = true;
    }
    list.length = 0;
    for (const c of resting) place(c, !!c.blue);
    pool.draw(list, dt); group.visible = list.length > 0;
  }
  function draw(dt) {
    list.length = 0;
    p.cops.forEach((c, i) => {
      place(c, true);
      Object.assign(sirens[i], { edge: SOUND_EDGE, x: c.x, z: c.z, yaw: c.yaw, speed: c.v });
    });
    pool.draw(list, dt);
    const m = Math.round(Math.min(p.near, 999) / 5) * 5, state = p.hold > 0.04 ? 'held' : p.away > 0.04 ? 'away' : 'on', k = state === 'held' ? p.hold : state === 'away' ? p.away : 0, key = `${state}|${m}|${Math.round(k * 40)}|${me.driving}`;
    if (key === shown || !p.cops.length) return;
    shown = key;
    setText(text, state === 'held' ? holdText() : !me.driving ? (p.rules.footFar ? runText() : footText()) : state === 'away' ? awayText() : chaseText(m));
    panel.classList.toggle('is-held', state === 'held'); meter.set({ f: k, tone: state === 'away' ? 'ok' : 'bad' });
  }
  const SOUND_EDGE = { to: {}, axisIndex: 0 };

  // The player's car as a body of the contacts (as js/traffic.js collideWithPlayer), and what they did to it
  function readBody(e) {
    const b = me.body, box = playerContact('car', e.dims), sin = Math.sin(e.heading), cos = Math.cos(e.heading), v = e.speed || 0;
    return Object.assign(b, { x: e.position.x, z: e.position.z, sin, cos, halfW: box?.halfW ?? 0.95, halfL: box?.halfL ?? 2.3, mass: playerMass(e.type, e.dims), vx: sin * v + (e.vx || 0), vz: cos * v + (e.vz || 0), angularVel: e.angularVel || 0 });
  }
  let quiet = 0, lastCause = null;
  function writeBody(e, dt) {
    const b = me.body;
    quiet = Math.max(0, quiet - dt);
    if (!p.hits.length && Math.hypot(b.x - e.position.x, b.z - e.position.z) < 1e-6) return;
    e.position.x = b.x; e.position.z = b.z;
    if (e.mesh) e.mesh.position.copy(e.position);
    e.speed = b.vx * b.sin + b.vz * b.cos; e.vx = b.vx - b.sin * e.speed; e.vz = b.vz - b.cos * e.speed; e.angularVel = b.angularVel;
    for (const h of p.hits) {
      const kick = Math.min(12, h.impulse / b.mass);
      e.pitchVel = (e.pitchVel || 0) + (h.nx * b.sin + h.nz * b.cos) * kick * 0.16; e.rollVel = (e.rollVel || 0) - (h.nx * b.cos - h.nz * b.sin) * Math.min(kick, 1.5) * 0.12; e.heaveVel = (e.heaveVel || 0) + Math.min(0.7, kick * 0.06);
      if (h.speed < 1.2 || quiet > 0) continue;
      quiet = 0.35; // (one thud and one dent a push; their bumpers are soft: no wreck out of a chase)
      controllers.reportCollision(e, h.cop, 'traffic', h.x, e.position.y + 0.56, h.z, h.nx, 0, h.nz, h.speed * 0.6, h.cop.mass);
      if (h.speed > 2.5) e.lastCollisionSpark = { x: h.x, y: e.position.y + 0.56, z: h.z, nx: h.nx, nz: h.nz, speed: h.speed };
    }
  }

  function caught({ gate, fine: most }) {
    tally('arrest');
    const fine = fineFor(wallet.francs, { fine: most }), q = gate && beforeGate(gate), e = controllers.getActiveEntity();
    if (!gate) { e.speed = 0; e.vx = e.vz = 0; }
    busy = true;
    Promise.resolve(veil(() => { if (q) teleport(q.x, q.z, q.yaw); if (fine) wallet.spend(fine); }, caughtText(fine))).finally(() => { busy = false; say(caughtText(fine), gate ? caughtSubText(fine) : fineSubText(fine), 5200); });
  }

  if (mapSystem) (mapSystem.overlays ||= []).push({
    draw(ctx, v) {
      if (!p.on) return;
      for (const [i, c] of p.cops.entries()) {
        const on = (performance.now() / 350 + i) % 2 < 1;
        ctx.beginPath(); ctx.arc(v.toX(c.x), v.toY(c.z), 5, 0, 7); ctx.fillStyle = on ? '#3c7bff' : '#e8eefc'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#0b1430'; ctx.stroke();
      }
    }
  });

  return {
    update(dt) {
      const now = eventWorld.now, zone = now?.event.id === 'wef' && now.phase === 'on' && !missions.run;
      if (busy) return;
      const at = controllers.getActiveEntity().position;
      shout.update(dt, { on: p.on, cause: p.cause, driving: me.driving, held: p.hold > 0.3 }, p.cops, at.x, at.z);
      const e = controllers.getActiveEntity(), body = takeover()?.body, driving = controllers.activeMode === 'car';
      const seen = driving && !p.on ? watch.step(dt, patrols, clear) : null;
      ownSpeed = driving ? Math.hypot(e.speed || 0, e.vx || 0, e.vz || 0) : 0;
      if (!zone && !p.on && !seen) { p.rest(dt); if (resting.length) stepResting(dt); return; }
      Object.assign(me, { x: e.position.x, z: e.position.z, yaw: e.heading, speed: e.speed || 0, driving, exempt: !!missions.run || !!body?.police, permit: permit(body), closures: zone ? eventWorld.closures : [] });
      if (me.driving) readBody(e);
      let event = null;
      if (seen) {
        event = p.begin(seen.cause, me, seen.by.car ? seen.by : null, zone ? CHASE : CITY);
        if (event && seen.by.car) releaseVehicle(seen.by.car); // (it is that one that comes)
      }
      event ||= p.step(dt, me);
      if (me.driving && p.on) writeBody(e, dt);
      if (event?.type === 'start') { resting.length = 0; watch.clear(); open(); if (event.cause === 'gate') say(startText(), startSubText(), 5200); else say(seenText(), seenSubText(event.cause), 5200); }
      if (event && event.type !== 'start') {
        const gate = lastCause === 'gate';
        shut();
        if (event.type === 'caught') caught(event); else { resting.push(...(event.left || [])); if (!missions.run) say(lostText(), gate ? lostSubText() : calmText(), 3600); }
      }
      lastCause = p.cause;
      if (!p.on && resting.length) stepResting(dt);
      if (p.on) draw(dt);
    },
    pursuit: p, note, resting, patrols, clear,
    /** A patrol car of the traffic (one of patrols()) stops where it is, its blue light on (js/camper-sleep-world.js): what stands there, `blue` */
    visit(by) {
      open(false);
      const c = { x: by.x, z: by.z, yaw: by.yaw, v: by.v || 0, brake: true, blue: true };
      releaseVehicle(by.car);
      resting.push(c);
      return c;
    }
  };
}
