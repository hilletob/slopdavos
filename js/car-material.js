import * as THREE from 'three/webgpu';
import {
  float, vec2, vec4, color, attribute, abs, sign, fract, floor, min, max, clamp, mix, step, smoothstep, length, fwidth, uniform, texture
} from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { plateAtlasTexture, liveryAtlasTexture, PLATE_COUNT, PLATE_ATLAS, POLICE_PLATE, LIVERY_ATLAS, POLICE_ORANGE } from './plates.js';
import { CAR_PART, carShape, signPlace } from './car-bodies.js';
import { carCockpit } from './cockpit-specs.js';
import { ROW, behindGlass, byPaint, driverSeen } from './driver-glass.js';
import { mirrorsSurround, vehicleMaterial } from './surround-reflections.js';

// js/car-material.js
// The paint of the passenger cars (js/car-bodies.js): one TSL material draws everything a body does not have as a shape,
// from the position on it: panes and pillars, lamps, grille and air intakes, shut lines, handles, cladding, Swiss plates, the
// livery of the Kantonspolizei Graubünden, the taxi's sign, the wheels. All that differs from car to car (polygons, lines,
// places) is a uniform, so that all of them share one shader: Safari's GPU process compiles and holds one pipeline for the
// cars instead of one a body. The colour comes with the instance (`paintColor`, linear rgb), the lamps and the plate too:
//   carState  x  -1: parked, everything out; 0: under way; 1: braking; 2: reversing
//             y, z  the left (+x) and the right (-x) indicator
//             w  1: police; OWN_PLATE + n: plate n of js/plates.js (otherwise one by the paint)

/** carState.w from here on: the car carries plate w - OWN_PLATE of js/plates.js plateList(), whatever its paint */
export const OWN_PLATE = 10;
/** carState.x of a car that stands empty, its lamps out */
export const LAMPS_OUT = -1;

const cov = (d) => { const w = max(fwidth(d), 0.0008); return smoothstep(w, w.negate(), d); };
const line = (d, half) => cov(abs(d).sub(half));
const rect = (u, v, hw, hh, r = 0.01) => {
  const qx = abs(u).sub(float(hw).sub(r)), qy = abs(v).sub(float(hh).sub(r));
  return length(max(vec2(qx, qy), 0.0)).add(min(max(qx, qy), 0.0)).sub(r);
};
const smax = (a, b, k) => { const h = max(float(k).sub(abs(a.sub(b))), 0.0).div(k); return max(a, b).add(h.mul(h).mul(k * 0.25)); };

// Outward half-planes [nx, ny, c] of a convex polygon, whichever way round it is given, `count` of them (the rest far away).
// An edge on the car's middle line is none: the shape goes on in its mirror image.
function planesOf(points, count, grow = 0) {
  const area = points.reduce((s, [x, y], i) => { const [u, v] = points[(i + 1) % points.length]; return s + x * v - u * y; }, 0);
  const ring = area > 0 ? points : [...points].reverse(), planes = [];
  ring.forEach(([ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length], l = Math.hypot(bx - ax, by - ay);
    if (l < 1e-6 || (ax === 0 && bx === 0)) return;
    const nx = (by - ay) / l, ny = -(bx - ax) / l;
    planes.push([nx, ny, ax * nx + ay * ny + grow]);
  });
  while (planes.length < count) planes.push([0, 0, 99]);
  return planes.slice(0, count).map((p) => uniform(new THREE.Vector3(...p)));
}
const inside = (u, v, planes, k = 0.02) => planes.reduce((d, p) => { const e = u.mul(p.x).add(v.mul(p.y)).sub(p.z); return d ? smax(d, e, k) : e; }, null);

// The word TAXI as strokes, [x0, y0, x1, y1] each: the letters 1 high about y = 0, the word centred on x = 0
const TAXI_STROKES = [[-1.64, 0.5, -0.92, 0.5], [-1.28, 0.5, -1.28, -0.5], [-0.72, -0.5, -0.3, 0.5], [-0.3, 0.5, 0.12, -0.5], [-0.58, -0.18, -0.02, -0.18],
  [0.38, -0.5, 1.12, 0.5], [0.38, 0.5, 1.12, -0.5], [1.52, -0.5, 1.52, 0.5]];
/** How much of a roof sign's face at (u, v) (m from its middle, u to the reader's right) is lettering: TAXI, `height` m high */
export function taxiLettering(u, v, height) {
  let d = null;
  for (const [x0, y0, x1, y1] of TAXI_STROKES) {
    const dx = x1 - x0, dy = y1 - y0, pu = u.div(height).sub(x0), pv = v.div(height).sub(y0), h = clamp(pu.mul(dx).add(pv.mul(dy)).div(dx * dx + dy * dy), 0.0, 1.0);
    const s = length(vec2(pu.sub(h.mul(dx)), pv.sub(h.mul(dy))));
    d = d ? min(d, s) : s;
  }
  return cov(d.sub(0.1).mul(height));
}

// A wheel, `v` = the place on it in tyre radii about the hub: { colour, rough, metal } of its parts
function wheelPaint(part, v, n) {
  const r = length(v), isTyre = part(CAR_PART.TYRE), isAlloy = part(CAR_PART.ALLOY), isDish = part(CAR_PART.DISH), isHub = part(CAR_PART.DARKRIM);
  const face = smoothstep(0.6, 0.8, abs(n.x));
  // (the far cars' wheels are plain cylinders: their rim is painted on the cap)
  const cap = cov(r.sub(0.67)).mul(face).mul(isTyre);
  const wall = color(0x1b1c1e).mul(one().sub(line(r.sub(0.86), 0.006).mul(0.35))).mul(one().sub(line(r.sub(0.735), 0.008).mul(0.5)));
  const tyre = mix(mix(color(0x141517), wall, face), color(0x7d8286), cap);
  const disc = mix(color(0x0b0c0d), mix(color(0x4b4e51), color(0x202224), cov(r.sub(0.2))), cov(r.sub(0.43)).mul(0.85));
  const colour = mix(mix(mix(tyre, color(0x74787c), isAlloy), disc, isDish), color(0x54585c), isHub);
  const metal = max(isAlloy.mul(0.75), max(isHub.mul(0.6), cap.mul(0.6)));
  const rough = mix(mix(float(0.85), float(0.32), max(isAlloy, isHub)), float(0.5), max(isDish, cap));
  return { colour, metal, rough, is: max(max(isTyre, isAlloy), max(isDish, isHub)) };
}
const one = () => float(1);

const wheelMaterials = new Map();
/** The material of the wheels drawn by themselves (js/car-bodies.js buildCarWheel, `radius` m, about their own hub) */
export function createCarWheelMaterial(radius) {
  if (wheelMaterials.has(radius)) return wheelMaterials.get(radius);
  const p = attribute('position', 'vec3'), n = attribute('normal', 'vec3'), partId = attribute('partId', 'float');
  const w = wheelPaint((id) => step(abs(partId.sub(id)), 0.25), vec2(p.z, p.y).div(uniform(radius)), n), liner = step(abs(partId.sub(CAR_PART.LINER)), 0.25);
  const mat = vehicleMaterial();
  mat.name = 'Car wheels';
  mat.colorNode = mix(w.colour, color(0x0b0c0d), liner);
  mat.roughnessNode = w.rough;
  mat.metalnessNode = w.metal;
  mirrorsSurround(mat);
  mat.userData.shared = true; // (the traffic's, the garage's and the missions': nobody's to dispose)
  wheelMaterials.set(radius, mat);
  return mat;
}

const materials = new Map();
/** The material of the bodies of `spec` (js/car-bodies.js CAR_SPECS), made once */
export function createCarMaterial(spec) {
  if (materials.has(spec.name)) return materials.get(spec.name);
  const S = carShape(spec), c = spec.cabin, U = (v) => uniform(v), on = (flag) => uniform(flag ? 1 : 0);
  const p = attribute('position', 'vec3'), n = attribute('normal', 'vec3'), partId = attribute('partId', 'float');
  const state = attribute('carState', 'vec4'), paint = attribute('paintColor', 'vec3');
  const isPart = (id) => step(abs(partId.sub(id)), 0.25);
  const isBody = isPart(CAR_PART.BODY), isGlass = isPart(CAR_PART.GLASS), isTrim = isPart(CAR_PART.TRIM), isMirror = isPart(CAR_PART.MIRROR);
  const isSign = isPart(CAR_PART.SIGN), isLiner = isPart(CAR_PART.LINER), isMetal = isPart(CAR_PART.METAL), isLip = isPart(CAR_PART.LIP);
  const x = p.x, y = p.y, z = p.z, ax = abs(x), off = (v) => one().sub(v);
  const axle = U(spec.wheelZ), wheelR = U(spec.wheelRadius), archR = U(S.archR);
  const ahead = step(axle, z).mul(isBody), behind = step(z, axle.negate()).mul(isBody);
  const flank = smoothstep(0.45, 0.65, abs(n.x)).mul(isBody);
  const hub = vec2(abs(z).sub(axle), y.sub(wheelR)), hubDist = length(hub);
  // (the belt line, a straight line for what hangs on it)
  const [b0, b1] = [S.edge(0.6), S.edge(-1.2)], beltSlope = U((b0 - b1) / 1.8), belt = U(b0 - 0.6 * (b0 - b1) / 1.8).add(z.mul(beltSlope));

  // ---- The nose: lamps, grille, the intake below, the plate -------------------------------------------------------------------
  const lampPlanes = planesOf(spec.headlamp, 6), lampFrom = U(spec.zFront - (spec.lampBack ?? 0.42));
  const lampD = max(inside(ax, y, lampPlanes, 0.012), lampFrom.sub(z).sub(y.sub(U(spec.headlight[1])).mul(0.7)));
  const lamp = cov(lampD).mul(ahead);
  // (its middle line, inside to outside, and how far along it a point lies)
  const [hin, hout] = [Math.min(...spec.headlamp.map((q) => q[0])), Math.max(...spec.headlamp.map((q) => q[0]))];
  const mid = (at) => { const near = spec.headlamp.filter((q) => Math.abs(q[0] - at) < 0.03).map((q) => q[1]); return (Math.min(...near) + Math.max(...near)) / 2; };
  const lampU = ax.sub(U(hin)).div(U(hout - hin)), lampMid = mix(U(mid(hin)), U(mid(hout)), lampU);
  const over = U(spec.signature === 'under' ? -1 : 1), inLamp = y.sub(lampMid);
  const band = cov(abs(lampD.add(0.012)).sub(0.0036)).mul(max(smoothstep(-0.004, 0.004, inLamp.mul(over)), smoothstep(0.84, 0.88, lampU)));
  const signature = band.mul(lamp);
  const eye = min(rect(lampU.sub(0.4).mul(U(hout - hin)), inLamp, 0.034, 0.015, 0.013), rect(lampU.sub(0.66).mul(U(hout - hin)), inLamp, 0.03, 0.014, 0.013));
  const lens = cov(eye).mul(lamp).mul(off(signature));

  const grilleD = inside(ax, y, planesOf(spec.grille, 5), 0.03), grille = cov(grilleD).mul(ahead);
  const [barKind, period] = spec.grilleBars, wave = (v, per) => abs(fract(v.div(per)).sub(0.5)).mul(2);
  const bars = max(
    max(smoothstep(0.35, 0.75, wave(ax, U(barKind === 'down' ? period : 9))).mul(on(barKind === 'down')), line(y.sub(U((spec.grille[1][1] + spec.grille[2][1]) / 2)), 0.004).mul(on(barKind === 'across')).mul(1.6)),
    max(smoothstep(0.86, 0.92, wave(y, U(period))).mul(on(barKind === 'louvre')).mul(1.8), max(smoothstep(0.7, 0.9, wave(ax.add(y), 0.05)), smoothstep(0.7, 0.9, wave(ax.sub(y), 0.05))).mul(on(barKind === 'mesh' || barKind === 'louvre')).mul(0.5))
  );
  const frame = cov(abs(grilleD.sub(0.006)).sub(0.0125)).mul(ahead).mul(on(spec.grilleFrame !== 'paint'));
  const frameCol = mix(color(0x101214), color(0xc9ced2), on(spec.grilleFrame === 'chrome'));
  const intakeD = inside(ax, y, planesOf(spec.intake, 6), 0.03), vents = cov(inside(ax, y, planesOf(spec.vent || [[8, 8], [9, 8], [9, 9]], 5), 0.02)).mul(ahead).mul(step(U(spec.zFront - 0.42), z));
  const intake = max(cov(intakeD).mul(ahead), vents).mul(off(grille)), [fogX, fogY, fogW, fogH] = (spec.fog || [9, 9, 0.01, 0.01]).map(U);
  const fog = cov(rect(ax.sub(fogX), y.sub(fogY).sub(ax.sub(fogX).mul(0.3)), fogW, fogH, 0.01)).mul(ahead);
  const mesh = smoothstep(0.45, 0.8, wave(y, 0.036)).mul(0.9);
  const intakeLine = line(y.sub(U(spec.intakeLine || -9)), 0.006).mul(cov(intakeD.add(0.03))).mul(ahead);

  // ---- The tail ------------------------------------------------------------------------------------------------------------------
  const [plateF, plateR] = spec.plates.map(U);
  const tailFrom = U(spec.zRear + (spec.lampBack ?? 0.4)), roundTail = on(spec.roundTail);
  const [rx, ry] = [Math.min(...spec.taillamp.map((q) => q[0])), spec.taillight[1]];
  const discs = length(vec2(abs(ax.sub(U(0.64))).sub(0.11), y.sub(U(ry)))).sub(0.068); // (the GT's round ones, two a side)
  const tailD = max(mix(inside(ax, y, planesOf(spec.taillamp, 5), 0.014), discs, roundTail), z.sub(tailFrom).sub(y.sub(U(ry)).mul(0.6)));
  const tail = cov(tailD).mul(behind);
  const tailU = ax.sub(U(rx));
  const tailRing = cov(abs(tailD.add(mix(0.015, 0.018, roundTail))).sub(mix(0.0065, 0.012, roundTail))).mul(tail);
  const reverse = cov(rect(tailU.sub(0.12), y.sub(U(ry)), 0.04, 0.007, 0.005)).mul(tail).mul(off(tailRing));
  const amber = cov(rect(tailU.sub(0.27), y.sub(U(ry)), 0.09, 0.007, 0.005)).mul(tail).mul(off(tailRing));
  const barAt = U(spec.tailBar || -9);
  const tailBand = cov(rect(x, y.sub(barAt), U(rx).add(0.06), 0.021, 0.004)).mul(behind).mul(off(tail)).mul(step(0.3, n.z.negate()));
  const tailLine = cov(rect(x, y.sub(barAt), U(rx).add(0.06), 0.0065, 0.003)).mul(tailBand);
  const [gateX, gateY] = spec.tailgate.map(U), backwards = step(0.3, n.z.negate()).mul(behind);
  const gate = line(rect(x, y.sub(gateY.add(0.5)), gateX, 0.5, 0.05), 0.0035).mul(backwards);
  const valance = cov(y.sub(U(spec.valance)).add(smoothstep(0.55, 0.8, ax).mul(0.05))).mul(backwards);
  const [refX, refY, refW, refH] = spec.reflector.map(U);
  const reflector = cov(rect(ax.sub(refX), y.sub(refY), refW, refH, 0.008)).mul(backwards);
  const recess = cov(rect(x, y.sub(plateR.add(0.012)), 0.315, 0.088, 0.03)).mul(backwards), grip = cov(rect(x, y.sub(plateR.add(0.083)), 0.22, 0.011, 0.008)).mul(backwards);

  // ---- The flanks -----------------------------------------------------------------------------------------------------------------
  const arch = max(step(hubDist, archR.add(0.004)).mul(isBody), 0);
  const [cladY, cladArch] = spec.cladding || [-9, -9];
  const cladding = max(cov(y.sub(U(cladY))), cov(hubDist.sub(archR.add(U(cladArch))))).mul(isBody).mul(smoothstep(0.75, 0.6, n.y));
  const sideSeam = (at, from) => line(z.sub(at), 0.0045).mul(smoothstep(-0.005, 0.005, y.sub(from)));
  const [doorA, doorB] = spec.doors.map(U), lowSeam = U(S.sill(0) + 0.085), hasRear = on(spec.doors.length > 2);
  // (the rear door's back edge follows the arch, then climbs to the side window's last pillar)
  const kneeY = 0.4 + spec.wheelRadius, ring = S.archR + 0.085, kneeZ = -spec.wheelZ + Math.sqrt(ring * ring - 0.16);
  const climb = z.sub(U(kneeZ)).add(y.sub(U(kneeY)).mul(U(spec.doors.length > 2 ? 0.28 : 0)));
  const rearEdge = max(line(hubDist.sub(U(ring)), 0.0045).mul(step(y, U(kneeY))).mul(step(U(-spec.wheelZ), z)).mul(step(z, 0)), line(climb, 0.0045).mul(step(U(kneeY), y))).mul(hasRear);
  const sill = line(y.sub(lowSeam), 0.0035).mul(step(z, doorA)).mul(step(mix(doorB, U(kneeZ + 0.28), hasRear), z));
  const flap = line(rect(z.sub(U(-spec.wheelZ - 0.12)), y.sub(belt.sub(0.13)), 0.08, 0.07, 0.03), 0.0025).mul(step(x, 0));
  const seams = max(max(sideSeam(doorA, lowSeam), sideSeam(doorB, lowSeam)), max(max(rearEdge.mul(step(lowSeam, y)), sill), flap)).mul(flank);
  // (the bonnet's long edges, and its line over the lamps)
  const lid = line(ax.sub(mix(U(S.edgeX(1.0) - 0.035), U(hout - 0.13), smoothstep(U(1.0), U(spec.zFront - 0.25), z))), 0.0035).mul(step(U(c.cowl + 0.02), z)).mul(step(0.55, n.y)).mul(isBody);
  const [h1, h2, hDown] = spec.handles.map(U), hz = min(abs(z.sub(h1)), abs(z.sub(h2))), hy = y.sub(belt.sub(hDown));
  const handle = cov(rect(hz, hy, 0.098, 0.0155, 0.014)).mul(flank), cup = cov(rect(hz, hy.add(0.014), 0.072, 0.03, 0.026)).mul(flank).mul(off(handle));

  // ---- The glasshouse ----------------------------------------------------------------------------------------------------------------
  const footY = S.top(c.cowl + spec.bow.foot, 0), headY = S.roof(c.roofFront + spec.bow.head, 0);
  const screen = [[0, footY + 0.028], [S.edgeX(c.cowl) * 0.925, S.edge(c.cowl) + 0.045], [c.rail[0] * 0.93, headY - 0.045], [0, headY - 0.035]];
  const backY = S.top(c.deck - spec.bow.rearFoot, 0), backTop = S.roof(c.roofRear - spec.bow.rearHead, 0);
  const rearPane = [[0, backY + 0.045], [S.edgeX(c.deck) * 0.8, backY + 0.06], [c.rail[1] * 0.86, backTop - 0.03], [0, backTop - 0.02]];
  const cut = U((c.roofFront + c.cowl) / 2 - 0.35), rearCut = U((c.roofRear + c.deck) / 2 + 0.5);
  const isFront = smoothstep(0.18, 0.3, n.z).mul(step(cut, z)), isBack = smoothstep(0.1, 0.2, n.z.negate()).mul(step(z, rearCut));
  const screenD = inside(ax, y, planesOf(screen, 3), 0.07), backD = inside(ax, y, planesOf(rearPane, 3), 0.08);
  const sideD = inside(z, y, planesOf(spec.windows, 7), 0.05), beside = smoothstep(0.42, 0.55, abs(n.x));
  const [pillarB, pillarC] = c.pillars.map(U);
  const posts = max(cov(abs(z.sub(pillarB)).sub(0.05)), cov(abs(z.sub(pillarC).add(y.sub(1.1).mul(0.12))).sub(0.026)));
  const sidePane = cov(sideD).mul(beside), sideRim = cov(sideD.sub(0.017)).mul(beside);
  const chrome = cov(abs(sideD.sub(0.011)).sub(0.0065)).mul(beside).mul(on(spec.windowTrim === 'chrome')).mul(isGlass);
  const frontPane = cov(screenD).mul(isFront), backPane = cov(backD).mul(isBack);
  const pane = max(max(frontPane, backPane), sidePane.mul(off(posts))).mul(isGlass);
  const underLip = isBack.add(step(n.z, 0.0)).mul(step(z, U(c.roofRear - spec.bow.rearHead + 0.03))).mul(cov(ax.sub(U(spec.lip ? spec.lip.half : -1)))).mul(step(U(backTop - 0.1), y));
  const dark = max(max(max(cov(screenD.sub(0.022)).mul(isFront), cov(backD.sub(0.035)).mul(isBack)), sideRim), underLip).mul(isGlass).clamp(0, 1);
  // (what one makes out inside: the seats' head restraints against the light, the dark dashboard)
  const seat = (at) => cov(rect(z.sub(at), y.sub(belt.add(0.055)), 0.05, 0.085, 0.035));
  const seats = max(max(seat(pillarB.add(0.11)), seat(pillarB.sub(0.72))).mul(sidePane), cov(rect(ax.sub(0.36), y.sub(U(footY + 0.15)), 0.115, 0.11, 0.05)).mul(frontPane));
  const wipers = max(line(y.sub(U(footY + 0.045)).sub(abs(x.add(0.3)).mul(0.02)), 0.006).mul(cov(ax.sub(0.6))).mul(frontPane), line(y.sub(U(backY + 0.085)).sub(x.mul(0.1)), 0.006).mul(cov(abs(x.add(0.12)).sub(0.2))).mul(backPane).mul(on(!spec.spoiler)));
  const foot = U(c.cowl).add(U(spec.bow.foot).mul(max(one().sub(ax.div(U(S.edgeX(c.cowl))).pow(2)), 0.0).sqrt()));
  const cowl = cov(z.sub(foot.add(0.04))).mul(step(foot.sub(0.1), z)).mul(cov(ax.sub(U(S.edgeX(c.cowl) - 0.06)))).mul(step(0.5, n.y)).mul(isBody);
  const highBrake = max(cov(rect(x, y.sub(U(backTop - 0.02)), 0.15, 0.007, 0.004)).mul(backPane).mul(on(!spec.lip)), isLip.mul(step(0.4, n.z.negate())).mul(cov(ax.sub(0.17))));

  // ---- Swiss plates (js/plates.js), one of the atlas by the paint; the patrol car's and the player's own by carState.w ----------------------
  const police = step(0.5, state.w).mul(step(state.w, 1.5)), own = step(OWN_PLATE - 0.5, state.w);
  const hashed = floor(fract(paint.r.mul(7).add(paint.g.mul(13)).add(paint.b.mul(17))).mul(PLATE_COUNT));
  const plate = mix(mix(hashed.add(step(abs(hashed.sub(POLICE_PLATE)), 0.5)), float(POLICE_PLATE), police), floor(state.w.sub(OWN_PLATE).add(0.5)), own).toVar();
  const row = floor(plate.div(PLATE_ATLAS.cols)), column = plate.sub(row.mul(PLATE_ATLAS.cols)), atlas = plateAtlasTexture();
  const cell = (u, v, from, h) => vec2(column.add(clamp(u, 0.004, 0.996)).div(PLATE_ATLAS.cols), one().sub(row.add(one().sub(clamp(v, 0.01, 0.99))).mul(h).add(from).div(PLATE_ATLAS.size)));
  const onFront = cov(rect(x, y.sub(plateF), 0.15, 0.04, 0.006)).mul(ahead), holder = cov(rect(x, y.sub(plateF), 0.163, 0.052, 0.008)).mul(ahead);
  const onRear = cov(rect(x, y.sub(plateR), 0.25, 0.055, 0.006)).mul(backwards);
  const frontPlate = texture(atlas, cell(x.div(0.3).add(0.5), y.sub(plateF).div(0.08).add(0.5), PLATE_ATLAS.frontY, PLATE_ATLAS.frontH)).rgb;
  const rearPlate = texture(atlas, cell(x.div(-0.5).add(0.5), y.sub(plateR).div(0.11).add(0.5), 0, PLATE_ATLAS.rearH)).rgb;

  // ---- The patrol car: white, a broad luminous field along the flanks from the lamps to the tail with a line of silver
  // dashes over and under it, two more over the bonnet's sides, patches on the bumpers; the lettering from the atlas ---------------------------
  const L = LIVERY_ATLAS, livery = liveryAtlasTexture();
  const upper = float(0.868).sub(z.mul(0.034)), lower = float(0.632).sub(z.mul(0.026)), dash = smoothstep(0.1, 0.14, wave(z, 0.085));
  const besides = smoothstep(0.1, 0.2, abs(n.x)).mul(isBody).mul(cov(z.sub(1.93))).mul(cov(float(-2.21).sub(z)));
  const field = cov(y.sub(upper)).mul(cov(lower.sub(y))).mul(besides);
  const dashes = max(line(y.sub(upper.add(0.02)), 0.0095), line(y.sub(lower.sub(0.02)), 0.0095)).mul(dash).mul(besides);
  const onBonnet = step(0.5, n.y).mul(ahead.add(isBody.mul(step(0.4, z)).mul(off(ahead)))), inner = mix(float(0.6), float(0.4), smoothstep(0.9, 2.05, z));
  const stripes = cov(inner.sub(ax)).mul(cov(ax.sub(0.755))).mul(onBonnet);
  const patches = max(cov(rect(ax.sub(0.66), y.sub(0.562), 0.17, 0.034, 0.004)).mul(ahead), cov(rect(ax.sub(0.56), y.sub(0.555), 0.26, 0.04, 0.004)).mul(backwards));
  const foil = max(max(field, stripes), patches).mul(police), silver = dashes.mul(police).mul(off(foil));
  // (each flank reads from left to right: its own row of the atlas)
  const LS = L.side, right = step(x, 0), sideU = mix(float(LS.zFront).sub(z), z.sub(LS.zRear), right).div(LS.zFront - LS.zRear), sideV = float(LS.top).sub(y).div(LS.top - LS.bottom);
  const inCell = (u, v) => step(abs(u.sub(0.5)), 0.5).mul(step(abs(v.sub(0.5)), 0.5));
  const at = (u, v, C, dy) => vec2(u.mul(C.w).add(C.x).div(L.w), one().sub(v.mul(C.h).add(C.y).add(dy).div(L.h)));
  const LH = L.hood, hoodU = x.div(2 * LH.halfWidth).add(0.5), hoodV = z.sub(LH.zCowl).div(LH.zNose - LH.zCowl);
  const sideText = livery ? texture(livery, at(sideU, sideV, LS, right.mul(LS.h))) : vec4(0), hoodText = livery ? texture(livery, at(hoodU, hoodV, LH, 0)) : vec4(0);
  const onSide = inCell(sideU, sideV).mul(flank), onHood = inCell(hoodU, hoodV).mul(onBonnet).mul(off(onSide));
  const text = mix(sideText, hoodText, onHood), textA = text.a.mul(max(onSide, onHood)).mul(police);
  const coat = mix(mix(mix(paint, color(POLICE_ORANGE), foil), color(0xa4a9ad), silver), text.rgb, textA);

  // ---- Colour ---------------------------------------------------------------------------------------------------------------------------------
  const shade = smoothstep(0.12, 0.6, y).mul(0.2).add(0.8).mul(off(smoothstep(archR.add(0.035), archR.sub(0.005), hubDist).mul(0.5).mul(isBody)));
  // (the crease along the flank: a shadow under it, light over it; and the door's lower edge turning out again)
  const [c0, c1] = [S.crease(0.7), S.crease(-1.5)], under = y.sub(U(c0 - 0.7 * (c0 - c1) / 2.2).add(z.mul(U((c0 - c1) / 2.2))));
  const fold = ax.sub(mix(U(hin + 0.16), U(Math.max(hin - 0.06, 0.3)), smoothstep(U(c.cowl), U(spec.zFront - 0.1), z)));
  const relief = smoothstep(-0.16, -0.012, under).mul(step(under, 0)).mul(-0.26).add(smoothstep(0.05, 0.006, under).mul(step(0, under)).mul(0.12))
    .add(smoothstep(0.1, 0.17, y.sub(lowSeam)).mul(smoothstep(0.3, 0.18, y.sub(lowSeam))).mul(-0.16)).mul(flank)
    // (and the two folds along the bonnet)
    .add(smoothstep(-0.05, -0.004, fold).mul(step(fold, 0)).mul(-0.07).add(smoothstep(0.05, 0.004, fold).mul(step(0, fold)).mul(0.07)).mul(isBody).mul(step(0.6, n.y)).mul(step(U(c.cowl + 0.1), z)));
  let col = coat.mul(shade).mul(relief.add(1));
  col = mix(col, color(0x26282a), cladding);
  col = mix(col, col.mul(0.22), max(max(seams, gate), lid).mul(0.9));
  col = mix(col, col.mul(0.32), cup);
  col = mix(col, paint.mul(smoothstep(-0.014, 0.01, hy).mul(0.4).add(0.72)), handle);
  col = mix(col, color(0x111315), max(cowl, valance));
  col = mix(col, color(0x17181a).mul(mesh.mul(1.1).add(0.35)), intake);
  col = mix(col, color(0x9da2a6), smoothstep(0.72, 0.8, wave(y.sub(0.02), 0.062)).mul(intake).mul(cov(intakeD.add(0.035))).mul(on(spec.intakeBars)));
  col = mix(col, color(0xb9bec2), max(intakeLine, line(fog.sub(0.5), 0.3).mul(fog)));
  col = mix(col, color(0xaab4ba), fog);
  col = mix(col, color(0x34373a).mul(bars.mul(0.95).add(0.1)), grille);
  col = mix(col, frameCol, frame);
  col = mix(col, color(0x0c0e10), max(holder, lamp));
  const glint = smoothstep(-0.045, 0.045, inLamp).mul(0.35).add(0.2);
  col = mix(col, color(0x59616a).mul(glint), lamp);
  col = mix(col, color(0x76818a), lens);
  col = mix(col, color(0xc2cad0), signature);
  col = mix(col, col.mul(0.72), recess);
  col = mix(col, color(0x202326), grip);
  col = mix(col, color(0x0d0e10), tailBand);
  col = mix(col, color(0x4b060b), tail);
  col = mix(col, color(0xb01620), max(tailRing, tailLine));
  col = mix(col, color(0x74260f), amber);
  col = mix(col, color(0x9a9496), reverse);
  col = mix(col, color(0x7a0d13), reflector);
  col = mix(col, color(0x0a0b0c), arch);
  // the glasshouse: roof and front pillars in the paint, everything round the panes black
  const roofCol = mix(paint, color(0x0c0d0f), max(dark, 0));
  const tint = mix(color(0x0a0e12), color(0x263541), smoothstep(U(footY - 0.05), U(headY), y));
  // (and who drives it, unless it is parked)
  const driver = driverSeen({ at: p, eye: carCockpit(spec.name, spec).seat.map((v) => U(v)), row: mix(byPaint(paint), float(ROW.polizei), police) });
  const cabinCol = behindGlass(mix(tint, color(0x050607), seats.mul(0.75)), driver, step(-0.5, state.x));
  let glassCol = mix(roofCol, mix(cabinCol, color(0x050607), wipers), pane);
  glassCol = mix(glassCol, color(0xc3c8cc), chrome);
  col = mix(col, glassCol, isGlass);
  col = mix(col, mix(paint, color(0x0c0d0f), max(step(0.35, n.z.negate()), step(n.y, 0.1))), isLip);
  col = mix(col, color(0x5a060a), highBrake);
  const housing = mix(color(0x141618), paint, smoothstep(-0.02, 0.0, y.sub(belt.add(0.055))));
  col = mix(col, mix(housing, color(0x76838c), step(0.75, n.z.negate())), isMirror);
  const signAt = signPlace(spec), signFace = step(0.6, abs(n.z)).mul(isSign), glyph = taxiLettering(x.mul(sign(n.z)), y.sub(U(signAt.y + 0.095)), 0.088);
  col = mix(col, mix(color(0xf2c53a), color(0x0c0d0f), glyph.mul(signFace)), isSign);
  col = mix(col, color(0x17191b), isTrim);
  col = mix(col, color(0x0a0b0c), isLiner);
  col = mix(col, color(0xb4b9bd), isMetal);
  col = mix(col, frontPlate, onFront);
  col = mix(col, rearPlate, onRear);
  const wheel = wheelPaint(isPart, hub.div(wheelR), n);
  col = mix(col, wheel.colour, wheel.is);

  // ---- Roughness & metalness ---------------------------------------------------------------------------------------------------------------------
  const plates = max(onFront, onRear), bright = max(max(frame.mul(on(spec.grilleFrame === 'chrome')), intakeLine), max(chrome, isMetal)).mul(off(plates));
  const lampFaces = max(max(lamp, tail), max(tailBand, reflector)), matte = max(max(max(cladding, max(cowl, valance)), max(intake, grille)), max(max(isTrim, isLiner), arch)).mul(off(max(plates, max(lampFaces, bright))));
  const glossy = max(max(dark, lampFaces), max(isMirror.mul(step(0.75, n.z.negate())), holder.mul(off(plates))));
  let rough = mix(float(0.13), float(0.05), glossy);
  rough = mix(rough, float(0.74), matte);
  rough = mix(rough, float(0.45), max(plates, max(isSign, foil.mul(0.6))));
  rough = mix(mix(rough, float(0.25), bright), wheel.rough, wheel.is);
  let metal = mix(float(0.3), float(0.12), glossy);
  metal = mix(metal, float(0.02), max(max(matte, plates), max(isSign, foil)));
  metal = mix(mix(metal, float(0.85), bright), wheel.metal, wheel.is);

  // ---- Lamps lit -------------------------------------------------------------------------------------------------------------------------------------
  const night = smoothstep(0.6, 1.15, cityUniforms.uInteriorGlow), lit = step(-0.5, state.x), stop = step(0.5, state.x).mul(step(state.x, 1.5)), backing = step(1.5, state.x);
  const blink = max(state.y.mul(step(0.0, x)), state.z.mul(step(x, 0.0)));
  const day = color(0xf2f6ff).mul(signature.mul(lit).mul(night.mul(0.8).add(0.75)).mul(off(blink)));
  const beam = color(0xf8f9ff).mul(lens.mul(lit).mul(night).mul(3.2));
  const red = color(0xff0a12).mul(max(max(tailRing, tailLine).mul(lit).mul(night.mul(0.42).add(stop.mul(2.6))), tail.mul(stop).mul(0.9)).add(highBrake.mul(stop).mul(2.2)));
  const turn = color(0xff9a14).mul(max(signature, amber).mul(blink).mul(2.4).add(isMirror.mul(blink).mul(step(0.5, n.z)).mul(line(y.sub(belt.add(0.075)), 0.007)).mul(2.0)));
  const white = color(0xf0f6ff).mul(reverse.mul(backing).mul(2.0));
  const signLight = color(0xffcf45).mul(signFace.mul(off(glyph)).mul(night.mul(0.8).add(0.15)).mul(lit));
  // (the foil is luminous by day and throws the street's light back at night, the plates' lamp is on with the others)
  const glow = color(POLICE_ORANGE).mul(foil.mul(off(textA)).mul(off(max(max(lamp, tail), max(max(grille, frame), arch)))).mul(night.mul(0.12).add(0.16))).add(rearPlate.mul(onRear).mul(night).mul(lit).mul(0.1));

  const mat = vehicleMaterial();
  mat.name = `Car ${spec.name}`;
  mat.colorNode = col;
  mat.roughnessNode = rough;
  mat.metalnessNode = metal;
  mirrorsSurround(mat);
  mat.emissiveNode = day.add(beam).add(red).add(turn).add(white).add(signLight).add(glow);
  materials.set(spec.name, mat);
  return mat;
}
