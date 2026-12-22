// js/track-setter.js
// The snow groomer's classic track setter (js/snowcat.js draws it, js/controllers.js steps it, js/groom-map.js keeps what it
// leaves): two plates on hydraulic arms over the tiller's finisher, each pressing one classic track, two grooves, into the
// combed snow. Folded up they stand behind the cab; lowered they lie on the snow behind the finisher and slide sideways
// on their beam: on a Loipe (js/loipen.js LAYOUT) each looks for the trail's own classic track, so that what is pressed lies
// where the skiers run, whichever way along and however far off the middle the groomer drives; elsewhere they lie at `rest`.
// A plate whose track is out of its reach stays up until it comes back into reach.
// Pure functions (no three.js, no DOM). Offsets `u` in metres across the groomer, positive to the right of the way it goes.

export const SETTER = {
  groove: 0.07, // m: a groove's width
  spacing: 0.23, // m: a track's two grooves, centre to centre
  depth: 0.035, // m
  half: 0.39, // m: half a plate's width (it smooths the corduroy so far)
  rest: 1.25, // m: the plates off the middle, folded up and where there is no Loipe
  reach: 3.0, // m: the farthest a plate slides out
  hold: 0.06, // m: ... and stays down beyond it before it lifts
  swing: 1.5, // s from folded up to down on the snow
  slide: 1.4, // m/s along the beam
  far: 0.45, // m: a plate that has to slide farther lifts for it, so that no track runs askew
  lift: 0.55, // of the swing: ... so far
  down: 0.97 // of the swing: from here the plate presses its track
};

/** Both plates folded up at rest: { left, right: { u (m, + right), s (0 folded up … 1 down), shifts (sliding lifted), y (the snow
 *  under the plate, m over the groomer's own ground: the arm follows it) } } */
export const createSetter = () => ({ left: { u: -SETTER.rest, s: 0, shifts: false, y: 0 }, right: { u: SETTER.rest, s: 0, shifts: false, y: 0 } });

const CELL = 32; // m
const SIDE = 4.4; // m: a Loipe's middle this near the plates counts
const ALONG = Math.cos(0.45); // the groomer goes along the Loipe, not across it

/** The Loipen's lines in a grid of cells: `trails` DAVOS_DATA.loipen, `layoutOf(trail)` its { tracks: [offsets, + right] } */
export function createLoipeGuide(trails, layoutOf) {
  const cells = new Map();
  for (const t of trails) {
    const tracks = layoutOf(t)?.tracks || [], p = t.pts;
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], az = p[i - 1], bx = p[i], bz = p[i + 1], L = Math.hypot(bx - ax, bz - az);
      if (L < 0.05) continue;
      const seg = { ax, az, dx: (bx - ax) / L, dz: (bz - az) / L, L, tracks };
      for (let cx = Math.floor((Math.min(ax, bx) - SIDE) / CELL); cx <= Math.floor((Math.max(ax, bx) + SIDE) / CELL); cx++) {
        for (let cz = Math.floor((Math.min(az, bz) - SIDE) / CELL); cz <= Math.floor((Math.max(az, bz) + SIDE) / CELL); cz++) {
          const key = `${cx},${cz}`;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(seg);
        }
      }
    }
  }
  return cells;
}

/**
 * Where the plates belong at (x, z), the groomer heading `heading`: { left, right }, their offsets (null: this plate has no
 * track in reach), or null off the Loipen (and on a trail without classic tracks): the plates lie at rest then.
 */
export function guidedOffsets(guide, x, z, heading) {
  const list = guide?.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`);
  if (!list) return null;
  const fx = Math.sin(heading), fz = Math.cos(heading);
  let best = null, bestD = SIDE, side = 0, cos = 1;
  for (const s of list) {
    const rx = x - s.ax, rz = z - s.az, along = Math.max(0, Math.min(s.L, rx * s.dx + rz * s.dz));
    const d = Math.hypot(rx - along * s.dx, rz - along * s.dz), c = fx * s.dx + fz * s.dz;
    if (d < bestD && Math.abs(c) > ALONG) { bestD = d; best = s; side = s.dx * rz - s.dz * rx; cos = c; }
  }
  if (!best?.tracks.length) return null;
  // (against the drawn direction the trail's right is the groomer's left; a little askew, the tracks lie a little farther out)
  const us = best.tracks.map((c) => (c - side) / cos).sort((a, b) => a - b), out = { left: null, right: null };
  const far = SETTER.reach + SETTER.hold;
  if (us.length === 1) out[us[0] < 0 ? 'left' : 'right'] = us[0];
  else { out.left = us[0]; out.right = us[us.length - 1]; }
  if (out.left !== null && Math.abs(out.left) > far) out.left = null;
  if (out.right !== null && Math.abs(out.right) > far) out.right = null;
  return out;
}

const towards = (v, to, most) => v + Math.max(-most, Math.min(most, to - v));

/** The plates a step of `dt` s on: `down` lowered by the driver, `ready` the tiller on the snow, `at` guidedOffsets()'s answer */
export function stepSetter(setter, { down, ready = true, at = null, dt }) {
  for (const key of ['left', 'right']) {
    const p = setter[key], rest = key === 'left' ? -SETTER.rest : SETTER.rest;
    const u = at ? at[key] : rest;
    // (out of reach: up; it comes down again once its track is well within reach)
    const within = u !== null && Math.abs(u) <= SETTER.reach + (p.s > 0.5 ? SETTER.hold : 0);
    const lower = down && ready && within;
    const to = down && u !== null ? Math.max(-SETTER.reach, Math.min(SETTER.reach, u)) : rest, off = Math.abs(to - p.u);
    p.shifts = off > (p.shifts ? 0.04 : SETTER.far);
    p.s = towards(p.s, !lower ? 0 : p.shifts ? SETTER.lift : 1, dt / SETTER.swing);
    if (!p.shifts || p.s <= SETTER.lift || !lower) p.u = towards(p.u, to, SETTER.slide * dt);
  }
  return setter;
}

/** The offset (m) at which a plate presses its track now, or null */
export const pressed = (plate) => (plate && plate.s >= SETTER.down ? plate.u : null);
