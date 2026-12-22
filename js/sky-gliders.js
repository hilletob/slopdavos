import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { gameClock } from './game-clock.js';
import { PG, FREE_THERMALS, thermalDay, weatherAir } from './missions-data-paraglide.js';
import { farGliders } from './paraglider-model.js';

// js/sky-gliders.js
// The other paragliders over the valley: four of them by day in fair weather, circling up in the thermals near the
// Rinerhorn, the Jakobshorn, the Schatzalp and the Strela and gliding across to the next one. One instanced draw of the
// far shape (js/paraglider-model.js farGliders, ~270 triangles each); not on phones (js/main.js). In winter fewer fly, and
// none at night, in cloud, rain or a gale. One comes and goes only where nobody looks: far off or outside the picture.

const place = (id) => { const t = FREE_THERMALS.find((th) => th.id === id); return { x: t.x, z: t.z }; };
/** Each one's round: the thermals it works, one after the other, how wide it circles (m), which way */
export const ROUNDS = [
  { at: [place('rinerhorn'), place('clavadel')], r: 52, turn: 1 },
  { at: [place('clavadel'), place('platz-east')], r: 46, turn: -1 },
  { at: [place('schatzalp'), place('strela')], r: 58, turn: 1 },
  { at: [place('strela'), place('schatzalp'), place('dorf')], r: 48, turn: -1 }
];
const SPEED = 10.3, CLIMB = 1.5, SINK = 1.15, TURN = 0.5, LEAVE = 170, FLOOR = 130; // m/s, m/s, m/s, rad/s at most, m under the clouds, m over the ground
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** The glider `i` somewhere on its round */
export function createGlider(i, groundAt = groundHeight) {
  const round = ROUNDS[i % ROUNDS.length], at = round.at[0], g = groundAt(at.x + round.r, at.z), top = PG.cloudBase - LEAVE;
  return { round, next: 0, x: at.x + round.r, z: at.z, y: g + (top - g) * (0.35 + 0.17 * i), heading: round.turn > 0 ? 0 : Math.PI, bank: 0, shown: false };
}
/** One step: circling up round the thermal's middle; at the top on to the next one, straight, sinking */
export function stepGlider(g, dt, groundAt = groundHeight) {
  const h = Math.min(dt, 0.1), { round } = g, to = round.at[g.next], dx = to.x - g.x, dz = to.z - g.z, d = Math.hypot(dx, dz), circling = d < round.r * 1.7;
  // (on the circle: along its tangent, a little in or out; else straight at it)
  const inward = Math.atan2(dx, dz), want = circling ? inward - round.turn * (Math.PI / 2 - clamp((d - round.r) / round.r, -0.7, 0.9)) : inward;
  const rate = clamp(wrap(want - g.heading) * 1.4, -TURN, TURN);
  g.heading = wrap(g.heading + rate * h);
  g.bank += (Math.atan((rate * SPEED) / 9.81) - g.bank) * Math.min(1, h * 1.5);
  g.x += Math.sin(g.heading) * SPEED * h; g.z += Math.cos(g.heading) * SPEED * h;
  // (low over a ridge ahead: the slope's lift carries it over)
  const low = Math.max(groundAt(g.x, g.z), groundAt(g.x + Math.sin(g.heading) * 150, g.z + Math.cos(g.heading) * 150)) + FLOOR - g.y;
  g.y += (low > 0 ? Math.max(circling ? CLIMB : 0, Math.min(5, low * 0.12)) : circling ? CLIMB : -SINK) * h;
  if (circling && g.y > PG.cloudBase - LEAVE) g.next = (g.next + 1) % round.at.length;
  return g;
}
/** How many fly at the minute of the day, in the season and the weather */
export function flyingNow(minute, winter, wx) {
  const air = weatherAir(wx), lift = thermalDay(minute, false);
  return lift < 0.12 || air.storm || air.sun < 0.3 || (wx?.wind ?? 0) > 0.75 ? 0 : winter ? 2 : ROUNDS.length;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _view = new THREE.Vector3();

export function buildSkyGliders(scene, { weather = () => null } = {}) {
  const mesh = farGliders(ROUNDS.length), list = ROUNDS.map((_, i) => createGlider(i));
  mesh.frustumCulled = false; mesh.castShadow = false;
  const NONE = new THREE.Matrix4().makeScale(0, 0, 0);
  list.forEach((_, i) => mesh.setMatrixAt(i, NONE));
  scene.add(mesh); // (in the scene and visible at the start: its pipeline compiles with the others)
  const api = {
    mesh, list,
    update(dt, camera) {
      const n = flyingNow(gameClock.minute, gameClock.isWinter, weather());
      let any = false;
      camera.getWorldDirection(_view);
      list.forEach((g, i) => {
        if (g.shown || i < n) stepGlider(g, dt);
        const dx = g.x - camera.position.x, dy = g.y - camera.position.y, dz = g.z - camera.position.z, far = Math.hypot(dx, dy, dz);
        const unseen = far > 4500 || dx * _view.x + dy * _view.y + dz * _view.z < 0;
        if (g.shown !== i < n && (unseen || !api.started)) g.shown = i < n;
        if (!g.shown) { mesh.setMatrixAt(i, NONE); return; }
        any = true;
        // (a kilometre off a wing is a stroke of a few pixels: a little larger there, so that it still reads as one)
        mesh.setMatrixAt(i, _m.compose(_p.set(g.x, g.y, g.z), _q.setFromEuler(_e.set(0.04, g.heading, -g.bank)), _s.setScalar(1 + 0.6 * clamp((far - 500) / 2500, 0, 1))));
      });
      api.started = true;
      if (any || mesh.visible) mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = any;
    }
  };
  return api;
}
