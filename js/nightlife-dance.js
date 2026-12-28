import * as THREE from 'three/webgpu';
import { Interior, VENUES, buildVenue, makeCrowd, roomLayout } from './missions-fun.js';
import { Cast, Poser, fewer } from './mission-people.js';
import { GROOVE, bodyAt } from './nightlife-moves.js';
import { chosenFigure } from './player-figure.js';
import { CLUBS, createFloor, danceHintText, endlessSong, leaveText, partyText, sectionAt } from './nightlife.js';
import { setLocalizedText } from './i18n.js';
import { el } from './dom.js';

// js/nightlife-dance.js
// A night in the club (js/nightlife.js has the rules; loaded with the first dance, js/nightlife-world.js): the rooms, the
// music and the crowds of the BOX and the Bolgenschanze as js/missions-fun.js builds them, without their contests. The
// player's own figure in the middle of the floor, friends round it, the guests behind; the camera goes round the player
// (drag, wheel). A key or a button is a dance move, it goes on until the next one; on the beat it brings the others
// along, until the party breaks loose. Everything goes again on the way out.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const UP = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _c = new THREE.Color();

/**
 * Into the club: `place` (js/nightlife.js PLACES), `hooks` { controllerManager, cameraSystem, audio }; `onLeave()` when the player wants out.
 * update(dt) every frame, after the game's camera; dispose() on the way out
 */
export function openClub({ scene, place, hooks, actions, touch, say, onLeave }) {
  const club = CLUBS[place.club], venue = VENUES[place.club], few = fewer(), rhythm = endlessSong(club);
  const group = new THREE.Group(); // (what js/missions-fun.js Interior and js/mission-people.js Cast take for a run)
  group.name = 'NightlifeClub';
  scene.add(group);
  const run = { group, scene, hooks, cleanups: [] };
  const fx = {}, { crowd, tint } = makeCrowd(few ? 26 : 46, venue);
  hooks.cameraSystem.resetOrbit?.();
  const room = new Interior(run, place.door, (g) => { buildVenue(g, fx, venue); for (const m of crowd.meshes) g.add(m); });
  document.body.classList.add('nl-dancing');
  const lay = roomLayout(venue.room), { sz, stageH, hw, hd, h } = lay, o = room.origin;
  const floor = createFloor(rhythm.beat);

  // --- The music: the venue's band, its song without an end -------------------------------------------------------------------------
  let band = null;
  const openBand = () => { band?.dispose(); band = venue.band(hooks.audio, rhythm); band.sectionAt = (beat) => sectionAt(rhythm, beat); };
  openBand();
  const t0 = performance.now() + 500;
  const time = () => (performance.now() - t0) / 1000;
  function play(t) {
    const ctx = band.live ? hooks.audio.context : null;
    // (the sound was off, or the page hidden: the band falls in again where the song is by now)
    if (!ctx) { if (band.out) openBand(); return; }
    if (band.ctxStart === null) band.scheduled = Math.floor((t / rhythm.beat) * 4);
    else if (Math.abs(ctx.currentTime - t + 0.05 - band.ctxStart) > 0.12) { openBand(); band.scheduled = Math.floor((t / rhythm.beat) * 4); }
    band.pump(t);
  }

  // --- The people: the player, friends round them, the guests, the act on the stage --------------------------------------------------
  const me = { x: 0, z: sz + 3.7, yaw: 0, y: 0 };
  const cast = new Cast(run, 7);
  const person = (p, look) => { p.f = cast.add({ outfit: 'own', ...look }); p.f.place(o.x + p.x, o.z + p.z, p.yaw, () => o.y + p.y); p.f.mesh.castShadow = false; return p; };
  const mine = chosenFigure();
  person(me, { model: mine, me: true, seed: 0.29 });
  const RING = [[-1.35, -0.55, 'm04', 0.4], [1.45, -0.75, 'f01', 0.7], [-0.2, -1.75, 'm02', 0.55], [1.95, 0.85, 'f02', 0.15], [-2.1, 0.75, 'f04', 0.85]];
  // (nobody dances beside their own double)
  const friends = RING.filter((r) => r[2] !== mine).slice(0, few ? 2 : 5).map(([dx, dz, model, seed], i) => person({ x: me.x + dx, z: me.z + dz, yaw: Math.atan2(-dx, -dz) + (i % 2 ? 0.25 : -0.25), y: 0, need: 0.16 + 0.11 * i, lag: 0.06 + 0.03 * i }, { model, seed, female: model[0] === 'f' }));
  const guests = [], q = (yaw) => _q.setFromAxisAngle(UP, yaw);
  const guest = (rig, x, z, yaw, y, role) => { rig.reset(x, z, yaw, () => y); guests.push({ body: Object.assign(new Poser({}), { rig }), x, z, yaw, y, role, need: 0.2 + Math.random() * 0.7, lag: Math.random() * 0.14, own: club.moves[Math.floor(Math.random() * club.moves.length)].id, offset: Math.floor(Math.random() * 4), on: 0 }); };
  if (venue.performers) venue.performers((rig, x, z, yaw, y, role) => { guest(rig, x, z, yaw, y, role); return rig; }, lay);
  const dj = venue.performers ? null : person({ x: 0, z: sz - 2.0, yaw: 0, y: stageH }, { model: (few || mine === 'm02') && mine !== 'm04' ? 'm04' : 'm02', outfit: 'fan', seed: 0.9 });
  const spots = venue.rows(sz).flatMap(([z, xs]) => xs.map((x) => [x, z])).concat([[-5.6, sz + 7.4], [-3.9, sz + 7.8], [4.4, sz + 7.6], [5.8, sz + 6.9]]);
  for (const [x, z] of spots) {
    const dx = x - me.x, dz = z - me.z;
    // (room round the friends, and a lane for the camera)
    if (Math.hypot(dx, dz) < 2.75 || (Math.abs(dx) < 2.3 && dz > 0) || guests.length >= (few ? 24 : 44) || z > hd - 1.8) continue;
    guest(venue.punter(), x + (Math.random() - 0.5) * 0.3, z + (Math.random() - 0.5) * 0.3, Math.atan2(-dx, -dz) + (Math.random() - 0.5) * 1.6, 0, 'guest');
  }

  // --- The keys, the buttons, the beat ------------------------------------------------------------------------------------------------
  let now = 0, dance = 'idle', since = 0, lastPress = -99, flash = 0, gone = false;
  const hud = el('div', 'nl-beat'), ring = el('i'), dot = el('b'), word = el('span');
  hud.append(ring, dot, word);
  document.body.append(hud);
  function press(id) {
    const t = time() - (band.latency || 0), r = floor.press(t);
    if (id !== dance || id === 'spin') { dance = id; since = Math.round(t / rhythm.beat); }
    lastPress = now;
    hud.classList.toggle('is-on', r.on);
    hud.classList.remove('is-hit'); void hud.offsetWidth; hud.classList.add('is-hit');
    if (r.on) flash = Math.max(flash, 0.5);
    if (r.party) { flash = 1; band.cheer(1.5); say(partyText(), null, 2600); }
  }
  const out = () => { if (!gone) onLeave(); };
  const off = actions.layer('nightlife', [
    ...club.moves.map((m) => ({ id: `nl-${m.id}`, primary: true, label: m.label, touchLabel: m.touch, glyph: m.glyph, keys: [m.key], pad: { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', KeyE: 'l3', Space: 'a' }[m.key], run: () => press(m.id) })),
    { id: 'nl-leave', primary: true, leave: true, className: 'nl-leave', label: leaveText, glyph: '✕', keys: ['KeyF', 'Escape'], kbd: ['F'], pad: 'b', run: out }
  ], { replace: true, rank: 5 });
  const jump = actions.override('up');
  actions.relabel('up', null); // (the touch screens' jump button steps aside)
  touch?.reset?.();
  say(danceHintText(), null, 4200);

  // --- Every frame --------------------------------------------------------------------------------------------------------------------
  const strike = (p, id, b, from, turn = 0) => {
    const a = bodyAt(id, b, b - from), yaw = p.yaw + a.turn + turn, side = a.side;
    p.f.shown = true;
    p.f.strike(a.pose, o.x + p.x + Math.cos(p.yaw) * side, o.y + p.y + a.air, o.z + p.z - Math.sin(p.yaw) * side, q(yaw));
  };
  function people(dt, b, party) {
    const hype = floor.hype;
    strike(me, dance, b, since);
    for (const [i, p] of friends.entries()) strike(p, party ? (i % 2 ? 'hands' : dance) : hype > p.need && dance !== 'idle' ? dance : ['step', 'idle', club.moves[2].id, 'idle', 'step'][i], b - p.lag, since);
    if (dj) { const up = Math.max(0, Math.cos((b % 1) * Math.PI * 2)); q(0); dj.f.shown = true; dj.f.strike({ ...GROOVE, hip: [0, 0.93 - 0.04 * up, 0], spine: [0.12, 0, 0], head: [0.22 * up, 0, 0], hands: [[0.3, 1.12, 0.42], [-0.34, 1.5 + 0.38 * up, 0.22]] }, o.x + dj.x, o.y + dj.y, o.z + dj.z, _q); }
    crowd.begin();
    for (const g of guests) {
      let id = 'idle';
      if (g.role === 'band') id = 'guitar';
      else if (g.role === 'drums') id = 'bang';
      else if (party) id = g.offset % 2 ? 'hands' : 'pogo';
      else if (dance !== 'idle' && hype > g.need) id = dance;
      else if (g.offset < 2) id = g.own === 'spin' ? 'step' : g.own;
      const at = b - g.lag, a = bodyAt(id, at, at - since + (id === dance ? 0 : g.offset));
      g.body.strike(a.pose, g.x + Math.cos(g.yaw) * a.side, g.y + a.air, g.z - Math.sin(g.yaw) * a.side, q(g.yaw + a.turn));
      crowd.add(g.body.rig, 0);
    }
    crowd.end();
  }
  function lights(dt, t, b, party) {
    const phase = ((b % 1) + 1) % 1, pulse = (1 - phase) ** 2, section = sectionAt(rhythm, Math.max(0, b)), quiet = section === 'Breakdown' || section === 'Build-up', hype = floor.hype;
    flash = Math.max(0, flash - dt * 2.6);
    fx.beams.forEach((beam, i) => {
      beam.rotation.z = Math.sin(t * (party ? 2.2 : 1.3) + i * 1.3) * 0.55; beam.rotation.x = 0.35 + Math.sin(t / 0.9 + i) * 0.28;
      beam.userData.level.value = 0.05 + (quiet ? 0.04 : 0.1 + 0.12 * hype) + (0.08 + 0.16 * hype) * pulse + 0.2 * flash + (party ? 0.1 : 0);
    });
    venue.animate?.(fx, { now: t * 1000, playing: true, beatPhase: phase, beatIndex: Math.floor(Math.max(0, b)) });
    // (the mood warms the room; the party runs once round the colours)
    _c.setHSL(party ? (b / 8) % 1 : venue.hue(t * 1000), 0.8, 0.5);
    tint.value.copy(_c).multiplyScalar(0.28 + (0.16 + 0.2 * hype) * pulse + 0.2 * flash).addScalar(quiet ? venue.glow * 0.75 : venue.glow);
    for (const f of cast.people) { const lit = f.mesh.material.userData.lit; if (lit) lit.value = (quiet ? 0.34 : 0.4) + 0.14 * pulse + 0.12 * flash; f.mesh.castShadow = false; }
  }
  function camera(t) {
    // round the player, whom it looks in the face: the stage and the lights behind them; dragged and zoomed like the chase camera
    const cs = hooks.cameraSystem, tall = innerHeight > innerWidth, a = 0.3 + cs.orbitYawOffset + 0.12 * Math.sin(t / 3.1);
    const d = (tall ? 4.6 : 3.7) * clamp(cs.zoomMultiplier, 0.55, 1.5), pitch = clamp(0.12 + cs.orbitPitchOffset, -0.12, 0.75);
    room.camera(cs.camera, { x: clamp(me.x + Math.sin(a) * d * Math.cos(pitch), -hw + 0.5, hw - 0.5), y: clamp(1.2 + Math.sin(pitch) * d, 0.5, h - 0.9), z: clamp(me.z + Math.cos(a) * d * Math.cos(pitch), -hd + 0.6, hd - 1.4) }, { x: me.x, y: tall ? 1.0 : 1.2, z: me.z });
  }
  function update(dt) {
    if (gone) return;
    dt = Math.min(dt, 0.05);
    now += dt;
    const t = time(), b = (t - (band.latency || 0)) / rhythm.beat, party = floor.party(t);
    if (t > 0) play(t);
    floor.step(t, dt);
    people(dt, b, party);
    lights(dt, t, b, party);
    cast.flush();
    camera(t);
    room.group.updateMatrixWorld(true);
    // (the ring closes on the dot: now)
    const phase = ((b % 1) + 1) % 1;
    ring.style.transform = `scale(${(1 + 1.15 * (1 - phase)).toFixed(3)})`;
    ring.style.opacity = (0.15 + 0.85 * phase).toFixed(2);
    dot.style.transform = `scale(${(1 + 0.22 * (1 - phase) ** 3).toFixed(3)})`;
    hud.style.setProperty('--hype', floor.hype.toFixed(3));
    const text = now - lastPress < 1.6 && dance !== 'idle' ? club.moves.find((m) => m.id === dance).label() : '';
    if (hud.word !== text) { hud.word = text; setLocalizedText(word, text); }
  }
  function dispose() {
    if (gone) return;
    gone = true;
    off();
    actions.relabel('up', jump);
    band?.dispose();
    hud.remove();
    for (const f of cast.people) { f.mesh.removeFromParent(); f.mesh.geometry.dispose(); f.mesh.material.dispose(); }
    room.dispose();
    for (const fn of run.cleanups) fn();
    group.removeFromParent();
    document.body.classList.remove('nl-dancing');
  }
  return { update, dispose, press, place, floor, get dance() { return dance; }, guests, friends, get hidden() { return gone; } };
}
