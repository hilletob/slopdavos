import * as THREE from 'three/webgpu';
import {
  float, vec2, vec4, color, attribute, positionLocal, normalView, positionViewDirection, varying, abs, fract, floor, min, max, clamp, mix, step, smoothstep, length, atan, cos, sin, texture, Discard, Fn
} from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { plateAtlasTexture, PLATE_ATLAS, PLATE_COUNT, POLICE_PLATE } from './plates.js';
import { QUALITY } from './quality.js';
import { winter } from './season.js';
import { cov, line, rect, path } from './vehicle-kit.js';
import { T3, T3_LOOKS, PART, GROOVE, t3Body, t3Far, t3Wheel, t3Panes } from './vw-t3-body.js';
import { T3_COCKPIT } from './cockpit-specs.js';
import { behindGlass, byPaint, driverSeen } from './driver-glass.js';
import { mirrorsSurround, vehicleMaterial } from './surround-reflections.js';

// js/vw-t3.js
// The VW T3 (Transporter / Caravelle bus, 1979-92), the shape of js/vw-t3-body.js: a few of them drive in the street
// traffic (js/traffic.js, instanced: createVwT3Traffic), and the player's car (js/controllers.js, createVwT3Van) is one,
// worn when a T3 is taken from the traffic (js/gta-takeover.js) and in the missions that bring their own van.
// All share their vertices and one material, so one shader: colour and lamps come with the instance (paintColor, carState),
// the player's van being a draw of one instance. The colour says which van it is (T3_LOOKS: two-tone or one colour, round
// or rectangular lamps, chrome bumpers, a camper with its pop-up roof): what a look has not is folded away in the vertex
// stage. The material paints by the position what is not a shape: windows and their seals, seams, grille, the plates.
// Near by, the windows are real openings: the paint leaves them out, one sees the seats, the dash and whoever drives, and the
// panes are one more draw in front of it. On the phones and far away they are painted on, with nothing behind them.

/** The body colours, one a look: royal blue (the player's in the missions) first */
const T3_PAINTS = T3_LOOKS.map((l) => l.paint);
const LOD = () => (QUALITY.mobile ? 1 : 0);

// ---- The door mirrors of the Kia PV5 (js/kia-pv5.js) ---------------------------------------------------------------------
function part(geometry, id) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'partId') g.deleteAttribute(name);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.partId) g.setAttribute('partId', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(id), 1));
  g.clearGroups();
  return g;
}

/** Tall mirrors out from the door windows' front lower corners, each on its arm: `spec` as js/vehicle-specs.js T3_MIRROR,
 *  `ids` the parts of housing and glass */
export function buildDoorMirrors(spec, ids) {
  const list = [], { at, size: [w, h, d], turn, arm: [from, to] } = spec;
  const c = 0.03, bevel = 0.012, u = w / 2 - bevel, v = h / 2 - bevel;
  const shape = new THREE.Shape().moveTo(-u + c, -v).lineTo(u - c, -v).quadraticCurveTo(u, -v, u, -v + c).lineTo(u, v - c)
    .quadraticCurveTo(u, v, u - c, v).lineTo(-u + c, v).quadraticCurveTo(-u, v, -u, v - c).lineTo(-u, -v + c).quadraticCurveTo(-u, -v, -u + c, -v);
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]), slope = Math.atan2(to[1] - from[1], to[0] - from[0]);
  for (const side of [-1, 1]) {
    // (rotateY(+turn) looks the back face to -x, inwards on the left (+x), so the right one turns the other way)
    const put = (g) => g.rotateY(side * turn).translate(side * at[0], at[1], at[2]);
    list.push(part(put(new THREE.ExtrudeGeometry(shape, { depth: d - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 2 })
      .translate(0, 0, bevel - d / 2)), ids.housing));
    list.push(part(put(new THREE.PlaneGeometry(w - 0.03, h - 0.03).rotateY(Math.PI).translate(0, 0, -d / 2 - 0.002)), ids.glass));
    list.push(part(new THREE.BoxGeometry(length, 0.028, 0.032).rotateZ(side * slope)
      .translate(side * (from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2), ids.housing));
  }
  return list;
}

// ---- The draws ------------------------------------------------------------------------------------------------------------
// `shared`'s vertex buffers with the instances' colour and lamps beside them
function withInstances(shared, paint, state) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(shared.attributes)) g.setAttribute(name, a);
  g.setIndex(shared.index);
  if (paint) g.setAttribute('paintColor', paint);
  if (state) g.setAttribute('carState', state);
  g.boundingBox = shared.boundingBox;
  g.boundingSphere = shared.boundingSphere.clone();
  g.dispose = () => {}; // (what goes must not take the vertices the others draw)
  return g;
}
const instanceColours = (n) => new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
const instanceStates = (n) => new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
const draw = (shared, count, paint, state) => {
  const mesh = new THREE.InstancedMesh(withInstances(shared, paint, state), createVwT3Material(), count);
  mesh.userData.keepCpu = true; // (js/gpu-memory.js: the vertices are shared)
  return mesh;
};
// The bodies near by, their panes on them: drawn wherever the bodies are, as often as they are, hidden with them
function bodyMesh(count, paint, state) {
  const mesh = draw(t3Body(LOD()), count, paint, state);
  if (LOD() > 0) return mesh;
  const glass = new THREE.InstancedMesh(withInstances(t3Panes()), createGlassMaterial(), count);
  glass.name = 'VW T3 panes';
  glass.instanceMatrix = mesh.instanceMatrix;
  Object.defineProperty(glass, 'count', { get: () => mesh.count, set() {} });
  glass.frustumCulled = false;
  glass.userData.keepCpu = true;
  mesh.add(glass);
  return mesh;
}

/**
 * The player's van: { body, wheel(side), paint(rgb), colour (what paint() was given last), carState, lampState, sync() }. `body` and the wheels are draws of one
 * instance. `carState.value`: x brake, y left (+x) & z right (-x) indicators, w reverse; `lampState.value`: x headlamps on,
 * y high beam; sync() hands them to the GPU when they changed.
 */
function createVwT3Van() {
  const colour = instanceColours(1), state = instanceStates(1), identity = new THREE.Matrix4();
  const one = (mesh) => { mesh.setMatrixAt(0, identity); return mesh; };
  const carState = { value: new THREE.Vector4(0, 0, 0, 0) }, lampState = { value: new THREE.Vector2(0, 0) };
  const given = [0, 0, 0];
  const paint = (rgb) => { for (let i = 0; i < 3; i++) colour.array[i] = given[i] = rgb[i]; colour.needsUpdate = true; };
  paint(new THREE.Color(T3_PAINTS[0]).toArray());
  return {
    body: one(bodyMesh(1, colour, state)),
    wheel: (side) => one(draw(t3Wheel(side, LOD()), 1, colour, state)),
    paint, carState, lampState, colour: given,
    sync() {
      const s = carState.value, l = lampState.value, a = state.array, w = lampCode(l.x > 0.5, l.y > 0.5, s.w > 0.5);
      if (a[0] === s.x && a[1] === s.y && a[2] === s.z && a[3] === w) return;
      state.set([s.x, s.y, s.z, w]);
      state.needsUpdate = true;
    }
  };
}

/** `count` vans of the traffic (js/traffic.js): { near, far, wheelLeft, wheelRight }, instanced draws; the colour and the
 *  lamps of each in the `paintColor` and `carState` attributes of near and far (carState.w: lampCode); paintWheels(i, rgb):
 *  the colour of the van whose wheels are the i-th two pairs, for its rims */
function createVwT3Traffic(count) {
  const colour = instanceColours(count * 2), state = instanceStates(count * 2);
  const wheels = (side) => draw(t3Wheel(side, LOD()), count * 2, colour, state);
  const paintWheels = (i, [r, g, b]) => {
    const a = colour.array, o = i * 6;
    if (a[o] === r && a[o + 1] === g && a[o + 2] === b) return;
    a.set([r, g, b, r, g, b], o);
    colour.needsUpdate = true;
  };
  const near = bodyMesh(count, instanceColours(count), instanceStates(count)), far = draw(t3Far(), count, instanceColours(count), instanceStates(count));
  return { near, far, wheelLeft: wheels(-1), wheelRight: wheels(1), paintWheels };
}

/** carState.w of a van: its headlamps and tail lamps on, the high beam, the reverse lamps (0: dark, nobody in it) */
const lampCode = (on, high = false, reverse = false) => (on ? (high ? 2 : 1) : 0) + (reverse ? 4 : 0);

// ---- The paint ---------------------------------------------------------------------------------------------------------------
const smax = (a, b, k) => { const h = max(float(k).sub(abs(a.sub(b))), 0.0).div(k); return max(a, b).add(h.mul(h).mul(k * 0.25)); };
/** Signed distance to a convex outline (anticlockwise), its corners rounded by about k */
const pane = (u, v, pts, k) => pts.reduce((d, [ax, ay], i) => {
  const [bx, by] = pts[(i + 1) % pts.length], l = Math.hypot(bx - ax, by - ay), s = u.sub(ax).mul((by - ay) / l).sub(v.sub(ay).mul((bx - ax) / l));
  return d ? smax(d, s, k) : s;
}, null);

let _material = null, _glass = null;
/**
 * The vans' one TSL material (body, fittings & wheels). The instance brings its body colour (`paintColor`, linear rgb) and
 * its lamps (`carState`: x brake, y left (+x) & z right (-x) indicators, w lampCode()).
 */
function createVwT3Material() {
  if (_material) return _material;
  const one = float(1), off = (v) => one.sub(v), state = attribute('carState', 'vec4'), paint = attribute('paintColor', 'vec3');
  const p = attribute('position', 'vec3'), n = attribute('normal', 'vec3'), tint = attribute('tint', 'vec4'), raw = tint.xyz, own = raw.mul(raw), partId = tint.w.mul(255);
  const isPart = (id) => step(abs(partId.sub(id)), 0.4), is = Object.fromEntries(Object.entries(PART).map(([k, id]) => [k, isPart(id)]));

  // ---- Which van it is, by its colour (worked out a vertex, handed on) ----------------------------------------------------------
  const mine = T3_LOOKS.map((l) => step(length(paint.sub(color(l.paint))), 0.012)), known = mine.reduce((a, b) => a.add(b)).min(1);
  const has = (f, other = 0) => T3_LOOKS.reduce((sum, l, i) => (f(l) ? sum.add(mine[i].mul(f(l))) : sum), known.oneMinus().mul(other));
  const second = T3_LOOKS.reduce((sum, l, i) => sum.add((l.upper ? color(l.upper) : paint).mul(mine[i])), color(T3_LOOKS[0].upper).mul(known.oneMinus()));
  const two = varying(vec4(second, has((l) => l.split === 'waist'))), fit = varying(vec4(has((l) => l.bumper === 'chrome'), has((l) => l.square), has((l) => l.plastic), has((l) => l.louvre)));
  const more = varying(vec2(has((l) => l.rims), has((l) => l.camper)));
  const upper = two.xyz, atWaist = two.w, chrome = fit.x, square = fit.y, plastic = fit.z, louvred = fit.w, painted = more.x, camper = more.y;
  // (the lamps' number: the reverse lamps, the high beam, somebody driving)
  const reversing = step(3.5, state.w), lit = state.w.sub(reversing.mul(4)), lampsOn = step(0.5, lit), highBeam = step(1.5, lit);
  // what this van has not is folded into a point
  const skis = has((l) => l.rack).mul(step(0.5, winter));
  const gone = max(max(max(is.ROUND.mul(has((l) => l.square)), is.SQUARE.mul(has((l) => l.square).oneMinus())), max(max(is.POPTOP, is.CURTAIN).mul(has((l) => l.camper).oneMinus()), is.SOCKET.mul(has((l) => l.camper || l.sockets).oneMinus()))),
    max(is.GUY.mul(lampsOn.oneMinus()), max(is.RACK, is.SKIS).mul(skis.oneMinus())));

  const x = p.x, y = p.y, z = p.z, ax = abs(x), left = step(0, x);
  const over = (at) => smoothstep(-0.0015, 0.0015, y.sub(at));
  const skinSide = max(is.SIDE, is.LINING), glazed = max(max(is.FRONT, is.BACK), skinSide);

  // ---- The windows: their outlines (the rubber's outer edge), the bars across them -------------------------------------------------
  const RUBBER = 0.026, door = pane(z, y, [[0.784, 1.303], [1.884, 1.318], [1.594, 1.762], [0.784, 1.757]], 0.05);
  const mid = rect(z.add(0.01), y.sub(1.5125), 0.555, 0.2175, 0.045), last = pane(z, y, [[-1.725, 1.29], [-0.695, 1.29], [-0.695, 1.742], [-1.66, 1.742]], 0.085);
  const sideD = min(min(door, mid), last), atSide = skinSide.mul(smoothstep(0.7, 0.73, ax));
  const screenD = pane(ax, y, [[-2, 1.312], [0.79, 1.312], [0.7, 1.792], [-2, 1.792]], 0.11), backD = pane(ax, y, [[-2, 1.247], [0.768, 1.247], [0.69, 1.768], [-2, 1.768]], 0.13);
  const lining = is.LINING, inFront = max(is.FRONT, lining.mul(step(1.4, z)).mul(step(ax, 0.735))), inBack = max(is.BACK, lining.mul(step(z, -1.9)).mul(step(ax, 0.735)));
  const post = abs(z.sub(1.556).add(y.sub(1.53).mul(0.09))).sub(0.013), slide = abs(z.add(0.035)).sub(0.009);
  const bars = max(cov(post).mul(step(door, 0.0)).mul(step(1.3, z)), max(cov(slide), cov(abs(mid.add(0.031)).sub(0.007))).mul(step(mid, 0.0))).mul(atSide).mul(off(lining));
  // (the louvred window of the player's van, on the left: glass blades in an aluminium frame)
  const blade = abs(fract(y.sub(1.3).div(0.085)).sub(0.5)).mul(0.085), louvre = cov(float(0.0365).sub(blade)).mul(step(mid, -0.03)).mul(left).mul(louvred).mul(is.SIDE);
  const D = min(min(mix(one, sideD, atSide), mix(one, screenD, inFront)), mix(one, backD, inBack)).add(lining.mul(0.012));
  const glass = cov(D.add(RUBBER)).mul(glazed).mul(off(max(bars, louvre))), seal = cov(D).mul(glazed).mul(off(lining));
  const trim = cov(abs(min(door, mid).add(0.0085)).sub(0.0048)).mul(is.SIDE).mul(smoothstep(0.7, 0.73, ax)).mul(off(square));

  // ---- The flanks: seams, the slide's rail, lines ---------------------------------------------------------------------------------------
  const shut = (pts, half = 0.0045) => cov(path(z, y, pts).sub(abs(n.x).mul(half))); // (as wide round the corner)
  const doorAhead = [[1.6, 1.79], [1.925, 1.34], [2.0, 1.21], [2.006, 1.0], [1.972, 0.64], [1.905, 0.41]];
  const doorSeams = max(shut([...doorAhead, [1.55, 0.4]]), shut([[1.6, 1.788], [0.705, 1.788], [0.705, 0.83], [0.79, 0.765], [0.9, 0.745]]));
  const slider = shut([[0.62, 1.788], [0.62, 0.35], [-0.635, 0.35], [-0.635, 1.788], [0.62, 1.788]], 0.0042).mul(off(left));
  const joints = max(max(line(z.sub(0.62), 0.0022), line(z.add(0.635), 0.0022)).mul(left), max(line(z.add(1.862), 0.0022).mul(step(y, 1.3)), line(y.sub(0.732), 0.002).mul(step(z, -1.7)).mul(step(-1.862, z)))).mul(step(y, 1.79));
  const rail = cov(rect(z.add(1.24), y.sub(1.058), 0.605, 0.0125, 0.003)).mul(off(left));
  const seams = max(doorSeams, slider).mul(is.SIDE), faint = joints.mul(is.SIDE).mul(off(seal));
  const vent = cov(pane(z.add(1.782).add(float(1.7).sub(y).mul(0.32)), y, [[-0.15, 1.29], [0, 1.29], [0, 1.708], [-0.15, 1.708]], 0.02)).mul(max(is.SIDE, is.BACK)).mul(step(0.6, ax));
  const slats = smoothstep(0.35, 0.6, abs(fract(y.sub(1.7).div(0.4 / 14)).sub(0.5)).mul(2));
  const groove = smoothstep(GROOVE[0] - 0.002, GROOVE[1], y).mul(smoothstep(GROOVE[3] + 0.001, GROOVE[2] + 0.004, y)).mul(max(is.SIDE, is.BACK));

  // ---- The nose: the band with the lamps, the lower grille, seams -------------------------------------------------------------------------
  const bandD = rect(x, y.sub(0.9665), 0.886, 0.131, 0.02), band = cov(bandD).mul(is.FRONT), bandRim = cov(abs(bandD.add(0.007)).sub(0.0045)).mul(is.FRONT);
  const lampPlate = step(0.612, ax), bars8 = smoothstep(0.3, 0.6, abs(fract(y.sub(0.862).div(0.026)).sub(0.42)).mul(2));
  const lampPost = line(ax.sub(0.615), 0.006).mul(band);
  const low = cov(rect(x, y.sub(0.674), 0.64, 0.079, 0.01)).mul(is.FRONT), bars5 = smoothstep(0.3, 0.6, abs(fract(y.sub(0.61).div(0.0256)).sub(0.42)).mul(2));
  const slit = cov(rect(x, y.sub(0.578), 0.38, 0.009, 0.006)).mul(is.FRONT), nozzle = cov(length(vec2(ax.sub(0.24), y.sub(1.262))).sub(0.011)).mul(is.FRONT);
  const footLine = line(y.sub(0.576), 0.004).mul(max(is.SIDE, max(is.FRONT, is.BACK)));

  // ---- The tail: the gate's shut line, its two pressed lines, the recess of the plate ----------------------------------------------------------
  const gate = line(pane(ax, y, [[-2, 0.742], [0.838, 0.742], [0.862, 1.05], [0.735, 1.79], [-2, 1.79]], 0.05), 0.0045).mul(is.BACK);
  const pressed = max(line(y.sub(0.845), 0.0035), line(y.sub(0.775), 0.0035)).mul(cov(ax.sub(0.8))).mul(is.BACK);
  const recess = cov(rect(x, y.sub(0.654), 0.5, 0.075, 0.02)).mul(is.BACK);

  // ---- Lamps on their parts ------------------------------------------------------------------------------------------------------------------------
  const lampR = length(vec2(ax.sub(T3.headlight[0]), y.sub(T3.headlight[1]))), lensRound = is.ROUND.mul(step(0.99, raw.x)), lensSquare = is.SQUARE.mul(step(0.3, n.z)).mul(cov(rect(abs(y.sub(T3.headlight[1])), float(0), 0.066, 1, 0.005)));
  const outerSquare = lensSquare.mul(step(0.9985, raw.x)), flutes = smoothstep(0.2, 0.8, abs(fract(x.div(0.011)).sub(0.5)).mul(2));
  // (painted on the skin as well, for the van far away, which has no lamps of its own)
  const onSkin = is.FRONT.mul(step(raw.x, 0.5)), farLens = mix(cov(lampR.sub(0.093)), cov(rect(ax.sub(0.71), y.sub(T3.headlight[1]), 0.165, 0.07, 0.01)), square).mul(onSkin);
  const lens = max(max(lensRound, lensSquare), farLens), beam = max(max(lensRound, farLens), outerSquare.add(lensSquare.sub(outerSquare).mul(highBeam)));
  const turnLamp = max(is.TURN, max(is.FRONT, is.SIDE).mul(step(raw.x, 0.5)).mul(step(0.815, ax)).mul(step(2.06, z)).mul(cov(rect(y.sub(0.684), float(0), 0.062, 1, 0.005))));
  const u = ax.sub(T3.taillight[0]).div(0.31).add(0.5), v = y.sub(T3.taillight[1]).div(0.112).add(0.5); // (0 inside .. 1 outside, 0 foot .. 1 head)
  const inLamp = step(abs(u.sub(0.5)), 0.5).mul(step(abs(v.sub(0.5)), 0.5)), topRow = step(0.5, v), third = floor(u.mul(3).clamp(0, 2.99));
  const lampGap = max(line(v.sub(0.5), 0.022), max(line(u.sub(1 / 3), 0.009), line(u.sub(2 / 3), 0.009)).mul(topRow)), cell = max(is.TAIL, is.BACK.mul(step(raw.x, 0.5))).mul(inLamp).mul(off(lampGap)).mul(step(0.3, n.z.negate()));
  const amberTail = cell.mul(topRow).mul(step(1.5, third)), whiteTail = cell.mul(topRow).mul(step(abs(third.sub(1)), 0.4)), redTail = cell.mul(off(max(amberTail, whiteTail)));

  // ---- Swiss plates (js/plates.js; the royal blue van's is plate 0, GR 107922, the others' go by their colour, as the traffic cars' do) ------------
  const hashed = floor(fract(paint.r.mul(7).add(paint.g.mul(13)).add(paint.b.mul(17))).mul(PLATE_COUNT));
  const number = mix(hashed.add(step(abs(hashed.sub(POLICE_PLATE)), 0.5)), float(0), mine[0]).toVar();
  const row = floor(number.div(PLATE_ATLAS.cols)), column = number.sub(row.mul(PLATE_ATLAS.cols)), plates = max(is.PLATE_F, is.PLATE_R);
  const field = (top, h) => vec2(column.add(clamp(raw.x, 0.004, 0.996)).div(PLATE_ATLAS.cols), one.sub(row.add(one.sub(clamp(raw.y, 0.01, 0.99))).mul(h).add(top).div(PLATE_ATLAS.size)));
  const plateColour = texture(plateAtlasTexture(), mix(field(PLATE_ATLAS.frontY, PLATE_ATLAS.frontH), field(0, PLATE_ATLAS.rearH), is.PLATE_R)).rgb;

  // ---- Colour ----------------------------------------------------------------------------------------------------------------------------------------
  // (two-tone: from the groove up, but the nose and the pillars beside the windscreen stay in the first colour)
  const aheadOfDoor = step(y.sub(1.34).mul(-0.722).add(1.925), z).mul(step(1.21, y)).max(step(2.003, z)).mul(max(is.SIDE, is.FRONT)).max(is.FRONT);
  const split = over(mix(float(1.8), float(1.086), atWaist.mul(off(aheadOfDoor)))).mul(glazed).max(is.UPPER);
  const ribs = max(line(abs(fract(z.sub(0.34).div(0.64)).sub(0.5)).mul(0.64).sub(0.075), 0.006), line(ax.sub(0.56), 0.004).mul(0.6)).mul(step(1.89, y)).mul(cov(ax.sub(0.57))).mul(step(z, 1.0)).mul(step(-1.75, z)).mul(is.UPPER);
  const shade = smoothstep(0.3, 0.75, y).mul(0.16).add(0.84), lowDirt = smoothstep(0.62, 0.34, y).mul(0.16);
  let c = own;
  const coat = mix(mix(paint, upper, split).mul(shade), color(0x57534b), lowDirt.mul(glazed)).mul(ribs.mul(-0.16).add(1)).mul(groove.mul(-0.22).add(1));
  const bodywork = max(max(is.FRONT, is.SIDE), max(is.BACK, max(is.PAINT, is.UPPER)));
  c = mix(c, mix(coat, paint.mul(shade), is.PAINT), bodywork);
  c = mix(c, color(0x1d1f22), plastic.mul(step(y, 0.573)).mul(max(max(is.SIDE, is.FRONT), is.BACK)));
  c = mix(c, c.mul(0.12), max(seams, gate).mul(0.95));
  c = mix(c, c.mul(0.5), max(max(faint, pressed), footLine.mul(0.55)));
  c = mix(c, c.mul(0.8), recess);
  c = mix(c, color(0x0a0b0c), max(max(rail, slit), nozzle).mul(max(is.SIDE, is.FRONT)));
  c = mix(c, color(0x0f1113).mul(slats.mul(1.6).add(0.4)), vent);
  c = mix(c, mix(color(0x0c0d0f).mul(bars8.mul(2.2).add(0.7)), color(0x16181a), lampPlate), band);
  c = mix(c, mix(color(0x34373a), color(0xaab0b4), chrome), max(bandRim, lampPost.mul(0.4)));
  c = mix(c, color(0x0c0d0f).mul(bars5.mul(2.2).add(0.7)), low);
  // the windows: rubber, the bright frames, painted panes with the seats' outlines where there is nothing behind them
  const seat = (at, foot) => cov(rect(z.sub(at), y.sub(foot), 0.055, 0.1, 0.03)), silhouettes = max(max(seat(0.8, 1.45), max(seat(-0.66, 1.43), seat(-1.43, 1.43))).mul(is.SIDE), cov(rect(ax.sub(0.42), y.sub(1.46), 0.13, 0.12, 0.05)).mul(is.FRONT));
  // (who drives: behind painted panes and, in the vans near by, on a box round the seat, which is cut out along them)
  const driver = driverSeen({ at: p, eye: T3_COCKPIT.seat, row: byPaint(paint.add(0.11)) }).toVar();
  const drapes = max(cov(rect(abs(z.add(0.01)).sub(0.44), y.sub(1.52), 0.09, 0.3, 0.01)), cov(rect(abs(z.add(1.2)).sub(0.38), y.sub(1.52), 0.1, 0.3, 0.01))).mul(is.SIDE).max(cov(ax.sub(0.56).negate()).mul(is.BACK)).mul(camper);
  let painting = mix(color(0x0b1015), color(0x263440), smoothstep(1.25, 1.8, y));
  painting = mix(painting, color(0x050607), silhouettes.mul(0.8));
  painting = behindGlass(painting, driver, lampsOn);
  painting = mix(painting, color(0x8c805f), drapes.mul(0.7));
  c = mix(c, color(0x101214), seal);
  c = mix(c, painting, glass);
  c = mix(c, color(0xb9bfc3), max(trim, bars.mul(step(mid, 0.0)).mul(is.SIDE)));
  c = mix(c, color(0xb9bfc3), louvre);
  c = mix(c, color(0x131517), bars.mul(step(1.3, z)));
  // bumpers: chrome with black ends and a black strip, or black; what the plastic van has is one with the cladding
  const ends = max(cov(float(0.8).sub(ax)), cov(abs(y.sub(0.474)).sub(0.019)).mul(step(abs(y.sub(0.474)), 0.06))), shiny = is.BUMPER.mul(chrome).mul(off(ends));
  c = mix(c, mix(color(0x1c1e21), color(0xb7bdc2), chrome.mul(off(ends))), is.BUMPER);
  c = mix(c, mix(color(0x9fabb2), color(0x6d787f), max(flutes.mul(0.7), line(lampR.sub(0.05), 0.002).mul(is.ROUND))), lens);
  c = mix(c, color(0x17191b), is.SQUARE.mul(off(lensSquare)));
  c = mix(c, color(0xe07a18).mul(flutes.mul(0.25).add(0.8)), turnLamp);
  c = mix(c, color(0x121315), is.TAIL);
  c = mix(c, color(0x8e0f16), redTail);
  c = mix(c, color(0xc8691a), amberTail);
  c = mix(c, color(0xb9c0c3), whiteTail);
  c = mix(c, plateColour, plates);
  c = mix(c, driver.rgb.div(max(driver.a, 0.01)).mul(0.8), is.GUY);
  // (what is inside, under its roof: the street lamps would light it as if there were none)
  c = mix(c, c.mul(mix(float(1), float(0.22), smoothstep(0.6, 1.15, cityUniforms.uInteriorGlow))), max(max(is.INSIDE, is.LINING), max(is.GUY, is.CURTAIN)));
  c = mix(c, mix(upper, color(0xe9e7dc), 0.5).mul(off(cov(y.sub(1.849)).mul(0.85))), is.POPTOP);
  // the wheels: the ring of round holes in the rim, the black of the far ones about their axles
  const wr = length(vec2(z, y)), turn = fract(atan(y, z).div(Math.PI / 7)).sub(0.5).mul(Math.PI / 7), holes = cov(length(vec2(wr.mul(cos(turn)).sub(0.165), wr.mul(sin(turn)))).sub(0.0125));
  const steel = mix(color(0xb4b9bb), paint, painted);
  c = mix(c, mix(steel.mul(smoothstep(0.215, 0.19, wr).mul(-0.25).add(1)), color(0x0b0c0d), holes), is.RIM);
  c = mix(c, own.mul(off(line(wr.sub(0.29), 0.0035).mul(0.45))).mul(smoothstep(0.3, 0.325, wr).mul(-0.2).add(1)), is.TYRE);
  const fr = length(vec2(z.sub(mix(float(T3.axles[1]), float(T3.axles[0]), step(0, z))), y.sub(T3.wheelRadius))), hub = cov(fr.sub(0.19)).mul(step(0.5, abs(n.x)));
  c = mix(c, mix(color(0x17191b), color(0x8f9599), hub), is.FARWHEEL);

  // ---- Roughness & metalness -----------------------------------------------------------------------------------------------------------------------
  const isGlass = max(max(glass, lens), max(max(is.MIRROR, louvre), cell)), bright = max(max(shiny, max(is.CAP, is.METAL)), max(trim, is.ROUND.mul(off(lensRound))));
  const rubber = max(max(seal, max(band, low)).mul(off(max(glass, trim))), max(max(is.MATTE, is.TYRE), max(vent, max(is.BUMPER.mul(off(shiny)), max(is.RACK, is.SOCKET)))));
  const cloth = max(max(is.INSIDE, is.LINING), max(is.GUY, is.CURTAIN)), blackFoot = plastic.mul(step(y, 0.573)).mul(bodywork);
  let rough = mix(float(0.26), float(0.62), max(rubber, blackFoot));
  const gaps = max(max(seams, gate), max(max(faint, pressed), footLine)).mul(bodywork);
  rough = mix(rough, float(0.85), max(max(cloth, is.TYRE), gaps));
  rough = mix(rough, float(0.42), max(max(is.RIM, plates), max(is.SKIS, is.POPTOP)));
  rough = mix(mix(rough, float(0.2), bright), float(0.08), isGlass);
  const metal = mix(mix(float(0.18), float(0.02), max(max(max(rubber, cloth), max(plates, blackFoot)), is.POPTOP)), float(0.72), max(bright, is.RIM.mul(0.5))).mul(off(isGlass.mul(0.7)));

  // ---- Lamps lit --------------------------------------------------------------------------------------------------------------------------------------
  const night = smoothstep(0.6, 1.15, cityUniforms.uInteriorGlow), blink = max(state.y.mul(left), state.z.mul(off(left)));
  const head = color(0xfff2dc).mul(beam.mul(night).mul(lampsOn).mul(highBeam.mul(2.6).add(2.2)).mul(flutes.mul(-0.25).add(1)));
  const red = color(0xff0a12).mul(redTail.mul(state.x.mul(off(topRow).mul(0.6).add(1.5)).add(night.mul(lampsOn).mul(0.5))));
  const amber = color(0xff9014).mul(max(turnLamp, amberTail).mul(blink).mul(2.4)), back = color(0xf0f6ff).mul(whiteTail.mul(reversing).mul(1.9));
  const plateLight = plateColour.mul(is.PLATE_R.mul(night).mul(lampsOn).mul(0.3));

  const mat = vehicleMaterial();
  mat.name = 'VW T3';
  mat.positionNode = positionLocal.mul(gone.min(1).oneMinus());
  const open = max(lining, max(is.FRONT, max(is.SIDE, is.BACK)).mul(step(0.5, raw.x)));
  mat.colorNode = QUALITY.mobile ? c : Fn(() => { Discard(max(glass.mul(open), is.GUY.mul(step(driver.a, 0.4))).greaterThan(0.5)); return c; })();
  mat.roughnessNode = rough;
  mat.metalnessNode = metal;
  mirrorsSurround(mat);
  // (it is dim in there, and in the seams)
  mat.aoNode = one.sub(max(cloth.sub(is.CURTAIN.mul(0.6)).mul(0.45), gaps.mul(0.75)));
  mat.emissiveNode = head.add(red).add(amber).add(back).add(plateLight);
  mat.userData.shared = true; // (the traffic's, the player's and the missions': nobody's to dispose)
  return (_material = mat);
}

/** The panes before the openings: a little of the sky in them, more of it at a glancing look */
function createGlassMaterial() {
  if (_glass) return _glass;
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.06, metalness: 0 });
  m.name = 'VW T3 panes';
  const grazing = float(1).sub(abs(normalView.dot(positionViewDirection))).pow(3);
  m.colorNode = color(0x1b262b);
  m.opacityNode = mix(float(0.42), float(0.85), grazing);
  m.userData.shared = true;
  return (_glass = m);
}

export { T3, T3_PAINTS, createVwT3Van, createVwT3Traffic, lampCode };
