import * as THREE from 'three/webgpu';
import { FUNICULAR_CONTROLS } from './bergbahnen.js';
import { LapseClock, drawOver } from './time-lapse.js';
import { hudSay } from './hud-kit.js';
import { UP_LINE, UP_DUSK, UP_WORDS, upPace, upShot } from './missions-data-fondue.js';

// js/schatzalp-ride.js
// The Fondue Night's way up (js/missions-fondue.js): the player gets into the real Schatzalpbahn (js/lift-rides.js) and is taken
// up in a time lapse: the car out of the station, over the roofs, past the other one at the loop, up through the forest and in
// at the top, one picture after the other, while the dusk turns into the evening the mission is played in.

const _eye = new THREE.Vector3(), _aim = new THREE.Vector3(), P = {}, Q = {}, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createUpRide(run) {
  const cm = run.hooks.controllerManager, clock = new LapseClock(), R = { t: 0, said: 0, pace: 1, on: false };
  const line = () => cm.lifts?.lines.find((l) => l.id === UP_LINE);
  /** m along the way of the car the player is in; its middle */
  const place = () => {
    const c = FUNICULAR_CONTROLS.get(UP_LINE), r = cm.lifts?.ride;
    if (!c || !r) return null;
    const len = c.paths[r.k].len, u = r.line.share(r.k, 'valley', 'top');
    return { c, k: r.k, len, u, s: c.carLength / 2 + 0.3 + u * (len - c.carLength - 0.6) };
  };
  return {
    get on() { return R.on; },
    /** The evening's hour before the ride (at the Kongress), and back to the mission's own */
    dusk() { clock.reset(); clock.to(-UP_DUSK); },
    night() { clock.to(0); },
    tidy() { clock.reset(); if (R.on) this.leave(); },
    get ready() { const l = line(); return !!l && l.running(); },
    board() {
      cm.lifts.board({ line: line(), end: 'valley' }, { soon: true });
      run.hooks.selectMode('lift');
      Object.assign(R, { t: 0, said: 0, pace: 1, on: true });
      run.hooks.actions?.notify();
    },
    leave() {
      R.on = false;
      cm.lifts?.hurry(false);
      if (cm.activeMode === 'lift') run.hooks.selectMode('person');
      run.hooks.actions?.notify();
    },
    /** A frame on the way: the share of it (0..1), or null once the car stands at the top (or the player has got off) */
    update(dt) {
      const at = place(), r = cm.lifts?.ride;
      if (!at || cm.activeMode !== 'lift' || r.state === 'there' || r.state === 'off' || at.u > 0.985) return null; // (under the station's roof there is nothing more to see)
      if (at.u > 0.001) R.t += dt;
      R.pace += clamp(upPace(at.u, r.line.left(r.k, 'top'), R.t) - R.pace, -14 * dt, 7 * dt);
      cm.lifts.hurry(Math.max(1, Math.round(R.pace)));
      clock.to(-UP_DUSK * (1 - at.u ** 1.5)); // (the light goes slowly first)
      if (R.said < UP_WORDS.length && at.u >= UP_WORDS[R.said][0]) hudSay(UP_WORDS[R.said++][1], '', 4.2);
      return at.u;
    },
    /** The picture, after the game has placed its own */
    look(cam) {
      const at = place();
      if (!at) return;
      const { c, k, len, u, s } = at, shot = upShot(u), car = c.at(k, s, P), l = Math.hypot(car.dx, car.dz) || 1, ux = car.dx / l, uz = car.dz / l;
      const set = (v, p, up, side, y) => v.set(p.x + ux * up + uz * side, p.y + y, p.z + uz * up - ux * side); // (m uphill, to the left, above)
      set(_aim, car, 0, 0, 2);
      if (shot === 'leave') { set(_eye, c.at(k, 34, Q), 0, -6, 3.4); _aim.y += 0.4; }
      else if (shot === 'valley') { const f = (u - 0.585) / 0.265; set(_eye, car, 19 + 7 * f, 4 - 5 * f, 9 + 5 * f); set(_aim, car, -14, 0, 1.5); }
      else if (shot === 'loop') set(_eye, c.at(k, len * 0.5, Q), 24, 9, 12);
      else if (shot === 'behind') { const f = (u - 0.1) / 0.35; set(_eye, car, -20 - 6 * f, 3 - 6 * f, 5 + 5 * f); set(_aim, car, 14, 0, 4.5); }
      else { set(_eye, c.at(k, len - 62, Q), 0, -6.5, 4.4); set(_aim, car, 0, 0, 2.2); }
      drawOver(cam, _eye, _aim, 1);
    }
  };
}
