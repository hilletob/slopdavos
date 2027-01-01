import * as THREE from 'three/webgpu';
import { abs, attribute, float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { fade, litWindow, nightGlow, rectMask, twoTones, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';

// The walls of the seven quarters built by hand before js/house-group.js (js/edenstrasse.js, js/albertistrasse.js,
// js/bolgenstrasse.js, js/laerchenring.js, js/skistrasse.js, js/mattastrasse.js, js/strelaalpstrasse.js): on the desktop
// one material that draws render or boards, shutters and windows from the walls' uv (metres along the wall from its
// middle, the storeys up a nominal grid) and from aHalf (half the wall's length, + 1000 × the shutters' kind, + 10000 ×
// the house's index). One for all the quarters whose storey, bay and window agree: each had its own, the same shader made
// twelve times over at the start and once more with every cell that streamed in.

const FRAME_C = [0.6, 0.6, 0.57]; // (linear)
const made = new Map();

/** The walls' material for storeys `S` m high, a window `WIN` ({ lo, hi, half }, m) per `BAY` m; nobody's to dispose */
export function quarterWalls({ storey: S, bay: BAY, win: WIN }) {
  const key = [S, BAY, WIN.lo, WIN.hi, WIN.half].join();
  if (made.has(key)) return made.get(key);
  const fine = fade(8, 28), near = fade(40, 160), glow = nightGlow();
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, metalness: 0 });
  const U = uv().x, V = uv().y, A = attribute('aHalf', 'float');
  const hi = floor(A.add(0.5).div(10000)), rest = A.sub(hi.mul(10000)), kind = floor(rest.add(0.5).div(1000)), half = rest.sub(kind.mul(1000));
  const boards = step(2000, V).add(step(V, -2000));
  const bay = floor(U.div(BAY).add(0.5)), bu = U.sub(bay.mul(BAY));
  const storey = floor(V.div(S)), fv = V.sub(storey.mul(S));
  // (a window and its shutters fit in the wall)
  const open = step(abs(bay.mul(BAY)).add(WIN.half + 0.45), half);
  const rect = (hw, lo, hiY) => rectMask(bu, fv, hw, lo, hiY);
  // the render with a little weathering; boards: a course every 0.2 m (nominal), each a shade of its own, dark joints
  const base = attribute('color', 'vec3');
  const render = base.mul(mix(float(0.95), float(1.05), worldNoise(0.4)));
  const course = V.div(0.2).floor(), fc = fract(V.div(0.2));
  const joint = smoothstep(0.12, 0.0, fc).max(smoothstep(0.88, 1.0, fc)).mul(fine).mul(0.45);
  const wood = base.mul(hash(course.mul(17.3)).mul(0.3).add(0.85)).mul(float(1).sub(joint));
  let wall = mix(render, wood, boards);
  // the carved balusters of the chalets' balconies (panels whose u is 5000 + their height's share): an oval cut out
  // between every second pair of boards, the dark of the balcony behind it
  const ca = fract(V.div(0.4)).sub(0.5).div(0.27), cb = U.sub(5000.55).div(0.25);
  const carved = step(4000, U).mul(smoothstep(1.0, 0.7, ca.mul(ca).add(cb.mul(cb))));
  wall = mix(wall, vec3(0.025, 0.02, 0.018), carved.mul(mix(float(0.55), float(1), fine)));
  // the shutters beside each window: green, white, brown or dark red by the house (none for kind 0 and 5)
  const shutters = step(0.5, kind).mul(step(kind, 4.5));
  const sh = rect(WIN.half + 0.5, WIN.lo, WIN.hi).sub(rect(WIN.half + 0.06, WIN.lo - 0.02, WIN.hi + 0.02)).max(0).mul(open).mul(shutters);
  const slats = smoothstep(0.02, 0.0, abs(fract(fv.div(0.09)).sub(0.5)).sub(0.4)).mul(fine).mul(0.25);
  const shC = mix(mix(mix(vec3(0.06, 0.16, 0.08), vec3(0.58, 0.58, 0.55), step(1.5, kind)), vec3(0.17, 0.085, 0.045), step(2.5, kind)),
    vec3(0.3, 0.045, 0.035), step(3.5, kind)).mul(float(1).sub(slats));
  // a window: a frame (white, anthracite on the houses of today), a post and a rail (four panes), a sill, a curtain in some
  // sunk into the wall (js/window-depth.js)
  const sunk = windowDepth({ bu, fv, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi, sill: { half: WIN.half + 0.07, lo: WIN.lo - 0.09, hi: WIN.lo }, shutters });
  const win = sunk.win;
  const rail = WIN.lo + (WIN.hi - WIN.lo) * 0.62;
  const bars = smoothstep(0.035, 0.02, abs(sunk.u)).max(smoothstep(0.03, 0.018, abs(sunk.v.sub(rail))));
  const pane = sunk.rect(WIN.half - 0.07, WIN.lo + 0.07, WIN.hi - 0.07).mul(float(1).sub(bars.mul(fine))).mul(open);
  const sill = sunk.flat(rect(WIN.half + 0.07, WIN.lo - 0.09, WIN.lo).mul(open).mul(near));
  const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(hi.mul(13.1)));
  const drawn = step(0.6, id).mul(mix(float(0.3), float(0.7), step(0.85, id)));
  const span = WIN.hi - WIN.lo - 0.14;
  const curtain = step(float(WIN.hi - 0.07).sub(drawn.mul(span)), sunk.v).mul(pane).mul(near);
  const glassC = mix(vec3(0.02, 0.024, 0.028), vec3(0.06, 0.075, 0.09), worldNoise(0.07));
  const frameC = mix(vec3(...FRAME_C), vec3(0.07, 0.075, 0.08), step(4.5, kind));
  let c = mix(wall, shC, sh);
  c = mix(c, vec3(0.3, 0.29, 0.27), sill);
  c = mix(c, frameC, win);
  c = mix(c, glassC, pane);
  c = mix(c, vec3(0.55, 0.52, 0.46), curtain);
  sunk.finish(m, c, vec3(0.3, 0.29, 0.27));
  const shiny = pane.mul(float(1).sub(curtain));
  m.roughnessNode = mix(float(0.88), float(0.12), shiny);
  m.metalnessNode = shiny.mul(0.5);
  // (flats and holiday flats: a window lit here and there in the evening, fewer towards midnight)
  m.emissiveNode = litWindow(bay.add(hi.mul(31)), storey, 73, { share: 0.28, late: 0.08, tone: twoTones([1.0, 0.82, 0.6], [0.9, 0.92, 1.0], 0.75) })
    .mul(pane).mul(mix(float(1), float(0.55), curtain)).mul(glow.mul(1.1));
  sunk.mirror(m, shiny, id);
  m.userData.shared = true; // (js/residential-buildings.js: not disposed with a cell)
  made.set(key, m);
  return m;
}
