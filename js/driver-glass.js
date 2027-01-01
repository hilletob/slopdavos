// js/driver-glass.js
// Who sits behind the wheel, seen from outside. The cars' panes are painted on closed bodies (js/car-material.js, js/kia-pv5.js,
// js/lorry.js, js/citaro.js, js/ambulance-body.js), so there is no room behind them for a figure: instead everybody who may drive
// is taken once, sitting at a wheel, from COLUMNS sides round, a row each, into one picture (js/drivers.js), and a pane looks up
// where the line of sight through it meets the driver (driverSeen()). A car more costs nothing.
//   the rows   0: the player as they are dressed at the moment; 1 … the trades (TRADES); then PASSERS, one by the car's paint
//   mesh.userData.driver   n + 1: row n drives this one; not set: whoever the material takes by itself
import * as THREE from 'three/webgpu';
import { abs, atan, cameraProjectionMatrix, clamp, cross, dFdx, dFdy, dot, float, floor, fract, length, log2, materialColor, max, mix, normalize, positionLocal, positionView, screenSize, smoothstep, step, texture, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';
import { QUALITY } from './quality.js';

const SMALL = !!QUALITY.mobile;
export const COLUMNS = 12, CELL = SMALL ? 88 : 176;
/** What a picture shows (m): as wide as high, the eyes `UP` under its upper edge */
export const SIZE = 1.2, UP = 0.27;
export const TRADES = ['polizei', 'chauffeur', 'arbeit', 'rettung', 'feuerwehr'], PASSERS = SMALL ? 4 : 7, ROWS = 1 + TRADES.length + PASSERS;
/** The row of a trade */
export const ROW = Object.fromEntries(TRADES.map((t, i) => [t, i + 1]));
/** mesh.userData.driver of what the player drives */
export const PLAYER = 1;
let atlas = null;
/** The picture itself, a render target */
export const sheet = () => { // (its first row lies at v = 0: three.js turns what WebGL draws the other way up)
  if (atlas) return atlas;
  atlas = new THREE.RenderTarget(COLUMNS * CELL, ROWS * CELL, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.SRGBColorSpace });
  atlas.texture.name = 'Drivers';
  return atlas;
};
/** 1: the pictures are there */
export const taken = uniform(0);
const given = uniform(0).onObjectUpdate(({ object }) => object?.userData.driver || 0);
/** One of the passers-by, for good the same for a paint */
export const byPaint = (paint) => float(1 + TRADES.length).add(floor(fract(paint.r.mul(11.3).add(paint.g.mul(5.7)).add(paint.b.mul(23.9)).add(0.13)).mul(PASSERS)));
/** The row of who drives a vehicle of the traffic (js/traffic.js: { bodyType, isPolice, paint }) or a `bus`, as its material takes it */
export function rowOf({ bodyType, isPolice = false, paint = [0, 0, 0] }, bus = false) {
  if (bus) return ROW.chauffeur;
  if (bodyType === 'truck') return ROW.arbeit;
  if (isPolice) return ROW.polizei;
  const [r, g, b] = bodyType === 't3' ? paint.map((c) => c + 0.11) : paint, x = r * 11.3 + g * 5.7 + b * 23.9 + 0.13;
  return 1 + TRADES.length + Math.min(PASSERS - 1, Math.floor((x - Math.floor(x)) * PASSERS));
}

// (m from the driver's eyes to the dashboard's rear edge)
const DASH = 0.42;
/**
 * The driver behind the glass at a fragment: vec4, colour already times its share, that share. `at`: the fragment in the
 * vehicle's frame (x to the driver's left, y up, z ahead; without what an instance or the mesh does to it), `eye`: where the
 * driver's eyes are in it, `row`: who it is, unless the mesh says so by itself. What of them is seen ends where it does in a real
 * cab: through the windscreen at the dashboard, whose top lies `board` m under the eyes and reaches to DASH m before them (one who
 * looks up at a lorry sees less over it than one who looks down on it: head and shoulders, the rim of the wheel), through a side
 * window at the door, `sill` m under them. Towards their lap they sink into the cab's dark.
 * The vehicle's own turn is in nobody's hands here (an instance, a matrix, a flat copy): it is read off how the fragment's
 * place changes from one pixel to the next, in the vehicle's frame and before the camera.
 */
export function driverSeen({ at, eye, row, board = 0.45, sill = 0.62 }) {
  const a1 = dFdx(at), a2 = dFdy(at), v1 = dFdx(positionView), v2 = dFdy(positionView), an = cross(a1, a2), vn = cross(v1, v2);
  const view = normalize(positionView), g11 = dot(v1, v1), g12 = dot(v1, v2), g22 = dot(v2, v2), det = max(g11.mul(g22).sub(g12.mul(g12)), 1e-20), r1 = dot(view, v1), r2 = dot(view, v2);
  const ray = a1.mul(r1.mul(g22).sub(r2.mul(g12))).add(a2.mul(r2.mul(g11).sub(r1.mul(g12)))).add(an.mul(dot(view, vn))).div(det).toVar();
  const away = length(positionView), E = vec3(...eye), camera = at.sub(ray.mul(away)), to = camera.sub(E).xz, h = to.div(max(length(to), 0.001)).toVar();
  // (where the line of sight meets the upright picture through the driver that looks at the camera)
  const down = dot(ray.xz, h), t = dot(E.sub(at).xz, h).div(down.sub(step(abs(down), 0.02).mul(0.02))), hit = at.add(ray.mul(t)).sub(E).toVar();
  const u = hit.x.mul(h.y).sub(hit.z.mul(h.x)).div(SIZE).add(0.5), v = float(UP).sub(hit.y).div(SIZE);
  const inside = step(abs(u.sub(0.5)), 0.49).mul(step(abs(v.sub(0.5)), 0.49)).mul(step(0, t)).mul(step(down, -0.02));
  // (the line of sight where it passes the dashboard's rear edge, for what is before that and looked into from ahead)
  const before = at.z.sub(E.z).sub(DASH), ahead = step(0, before).mul(step(ray.z, -0.05)), over = at.y.sub(E.y).add(ray.y.mul(before).div(max(ray.z.negate(), 0.05)));
  const clear = mix(smoothstep(-sill, 0.05 - sill, hit.y), smoothstep(-board, 0.03 - board, over), ahead), dim = mix(float(0.35), float(1), smoothstep(-0.5, -0.1, hit.y));
  const side = fract(atan(h.x, h.y).div(Math.PI * 2).add(1)).mul(COLUMNS), first = floor(side), between = smoothstep(0.3, 0.7, side.sub(first));
  const who = mix(row, given.sub(1), step(0.5, given)), level = clamp(log2(away.add(max(t, 0)).mul((2 * CELL) / SIZE).div(screenSize.y.mul(abs(cameraProjectionMatrix.element(1).y)))), 0, 4);
  const cell = (c) => texture(sheet().texture, vec2(c.sub(floor(c.div(COLUMNS)).mul(COLUMNS)).add(clamp(u, 0.01, 0.99)).div(COLUMNS), who.add(clamp(v, 0.01, 0.99)).div(ROWS))).level(level);
  return vec4(mix(cell(first), cell(first.add(1)), between)).mul(vec4(dim, dim, dim, 1)).mul(inside).mul(clear).mul(taken);
}
/** How much of the day gets in to the driver and out again, in a car and in the deep cab of a lorry or a bus, whose panes are tinted and
 *  stand upright (a pane is lit as if it stood outside: less than half comes back out of any car) */
export const CAR_GLASS = 0.36, CAB_GLASS = 0.24;
/** `glass`, the pane's dark, with the driver behind it; share: 0 … 1 where there is a pane and somebody in the vehicle; `through`: CAR_GLASS or CAB_GLASS */
export const behindGlass = (glass, driver, share = 1, through = CAR_GLASS) => glass.mul(float(1).sub(driver.a.mul(0.92).mul(share))).add(driver.rgb.mul(through).mul(share));
/** All of `root` is driven by row `n` - 1 (PLAYER), or by whoever its material takes (0) */
export const drivenBy = (root, n) => { root.userData.driver = n; root.traverse((o) => { if (o.isMesh) o.userData.driver = n; }); };

/** The panes `mesh` of a loaded model, somewhere under `vehicle`: a material of their own with the driver behind them */
export function glaze(mesh, vehicle, { eye, row, board, sill, through }) {
  const seat = new THREE.Matrix4(), place = uniform(seat).onObjectUpdate(({ object }) => seat.copy(vehicle.matrixWorld).invert().multiply(object.matrixWorld)), old = mesh.material;
  const m = new THREE.MeshStandardNodeMaterial({ color: 0x0d1318, roughness: 0.08, metalness: 0.1, side: old.side });
  m.colorNode = behindGlass(materialColor, driverSeen({ at: varying(place.mul(vec4(positionLocal, 1)).xyz), eye, row: float(row), board, sill }), 1, through);
  mesh.material = m;
  mesh.userData.driver = vehicle.userData.driver || 0;
}
