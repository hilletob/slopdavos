import * as THREE from 'three/webgpu';
import { float, vec2, vec3, color, attribute, texture, time, userData, abs, atan, cos, sin, floor, fract, min, max, clamp, mix, step, smoothstep, length } from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { QUALITY } from './quality.js';
import { paintPlate, onPlateArms } from './plates.js';
import { CAB_GLASS, ROW, behindGlass, driverSeen } from './driver-glass.js';
import { mirrorsSurround, vehicleMaterial } from './surround-reflections.js';
import { ARCH, HALF, PART, WHEEL_RADIUS, skin, toGeometry } from './citaro.js';
import { cov, line, path, convex, curve } from './vehicle-kit.js';

// js/postauto.js
// PostAuto's buses round Davos (js/vbd.js), after photographs of them there: the Setra S 415 UL of the lines to the Sertig and over the
// Flüela (a high floor, its windows' sill at 1.9 m, dropping at the driver's window; one narrow door ahead, one between the
// axles) and the Iveco Crossway LE of the lines to Wiesen, Lenzerheide, Monstein and Tiefencastel (a low floor ahead, deep windows, two wide
// doors). Yellow under a red line, the black band of the windows, a white roof, a white slanting field behind the front axle with
// PostAuto's name before it (the name only, not its mark). The body is js/citaro.js's skin laid over their own outlines, along +z, the
// front at +6, the doors at -x. One material paints both models (userData `bus`.w: 0 the Setra, 1 the Crossway).

const clampTo = (v) => Math.max(0, Math.min(1, v));
const ends = ({ bow, blunt, leans, rearLeans }) => {
  const halfWidth = (y) => HALF - 0.045 * clampTo((y - 1.2) / 1.8);
  const lean = (y) => -leans * Math.max(0, y - 1.1) ** 1.6 - 1.3 * Math.max(0, 0.5 - y) ** 2;
  const rearLean = (y) => rearLeans * Math.max(0, y - 1.2) + 0.5 * Math.max(0, y - 2.75) ** 2 + 0.8 * Math.max(0, 0.5 - y) ** 2;
  return {
    halfWidth,
    frontZ: (x, y) => 6 - bow + bow * Math.max(0, 1 - Math.min(1, Math.abs(x) / halfWidth(y)) ** blunt) ** 0.5 + lean(y),
    rearZ: (x, y) => -5.76 - 0.24 * Math.max(0, 1 - Math.min(1, Math.abs(x) / halfWidth(y)) ** 7) ** 0.4 + rearLean(y)
  };
};
const columns = ([fa, ra]) => (far) => (far ? [4.4, -3.9] : [5.1, 4.7, 4.3, fa + ARCH, fa, fa - ARCH, 1.2, -0.6, ra + ARCH, ra, ra - ARCH, -4.5, -5.2]);
const model = (o) => ({ ...o, ...ends(o.ends), along: columns(o.axles) });
/** Each model: its outline for js/citaro.js skin(), `doors` (z, upper edge, half the width, leaves) and `display` as DOORS and DISPLAY there */
export const MODELS = {
  setra: model({
    axles: [3.2, -2.85], ends: { bow: 0.42, blunt: 3, leans: 0.055, rearLeans: 0.03 },
    top: () => 3.05, rows: [0.29, 0.36, 0.5, 0.8, 1.15, 1.6, 2.0, 2.4, 2.84], podFoot: 3.06, pods: () => [[-1.7, 1.4, 0.84, 3.3]],
    doors: [{ z: 4.78, top: 2.66, half: 0.5, leaves: 1 }, { z: -1.0, top: 2.72, half: 0.56, leaves: 2 }],
    display: { front: { w: 1.72, y: 2.76 }, rear: { x: 0, w: 1.1, y: 2.74 }, side: { z: 3.42, w: 1.12, y: 2.66 } },
    mirrors: [
      { at: [-1.4, 2.18, 6.28], size: [0.25, 0.62, 0.15], turn: 0.15, arm: [[-1.14, 2.78, 5.5], [-1.34, 2.86, 5.86], [-1.42, 2.78, 6.2], [-1.4, 2.5, 6.28]], thick: 0.085 },
      { at: [1.5, 2.3, 5.62], size: [0.26, 0.56, 0.14], turn: -0.12, arm: [[1.2, 2.5, 5.42], [1.38, 2.5, 5.55], [1.5, 2.44, 5.62]], thick: 0.06 }
    ]
  }),
  crossway: model({
    axles: [3.25, -2.95], ends: { bow: 0.5, blunt: 2.7, leans: 0.075, rearLeans: 0.025 },
    top: () => 2.98, rows: [0.29, 0.36, 0.5, 0.8, 1.15, 1.6, 2.0, 2.4, 2.78], podFoot: 3.0, pods: () => [[0.2, 3.2, 0.84, 3.24]],
    doors: [{ z: 4.78, top: 2.5, half: 0.69, leaves: 2 }, { z: -0.82, top: 2.5, half: 0.69, leaves: 2, frame: true }],
    display: { front: { w: 1.8, y: 2.68 }, rear: { x: 0, w: 1.1, y: 2.66 }, side: { z: 3.3, w: 1.2, y: 2.66 } },
    mirrors: [
      { at: [-1.36, 2.3, 6.06], size: [0.26, 0.66, 0.16], turn: 0.14, arm: [[-1.14, 2.68, 5.4], [-1.3, 2.74, 5.72], [-1.36, 2.64, 6.04]], thick: 0.12 },
      { at: [1.48, 2.24, 5.6], size: [0.25, 0.6, 0.15], turn: -0.12, arm: [[1.18, 2.6, 5.36], [1.38, 2.62, 5.5], [1.48, 2.52, 5.6]], thick: 0.1 }
    ]
  })
};
export const KINDS = Object.keys(MODELS);

/** A model's bodies: { geometry, far } */
export const buildPostAuto = (kind) => ({ geometry: toGeometry(skin('solo', false, MODELS[kind])), far: toGeometry(skin('solo', true, MODELS[kind])) });
/** As js/citaro.js busData(): `bus` (plate, -, the wheels' roll, the model), `lamps` */
export const postData = (plate, kind) => ({ bus: new THREE.Vector4(plate, 0, 0, KINDS.indexOf(kind)), lamps: new THREE.Vector4(0, 0, 0, 1) });

// ---- The decals --------------------------------------------------------------------------------------------------------
export const POST_PLATES = 8;
const ATLAS = { w: 1024, h: 256, post: [0, 0, 320, 64], setra: [328, 0, 300, 64], iveco: [636, 0, 300, 64], rear: { y: 68, w: 256, h: 52, cols: 4, used: 236 }, front: { y: 176, w: 146, h: 39, cols: 7 } };
/** Their plates: numbers of their own from Graubünden */
export const postPlates = () => Array.from({ length: POST_PLATES }, (_, i) => ({ kind: 'ch', canton: 'GR', number: String(103217 + ((i * 6007) % 41999)) }));
let decals = null;
function decalTexture() {
  if (decals || typeof document === 'undefined') return decals;
  const scale = Math.max(0.5, QUALITY.atlasScale), c = document.createElement('canvas');
  c.width = ATLAS.w * scale; c.height = ATLAS.h * scale;
  const ctx = c.getContext('2d'), sans = '"Helvetica Neue", Helvetica, Inter, Arial, sans-serif';
  const word = (text, font, [x, y, w], pad, colour) => {
    ctx.font = font; ctx.fillStyle = colour;
    ctx.save(); ctx.translate(x + pad, y + 51); ctx.scale((w - 2 * pad) / ctx.measureText(text).width, 1); ctx.fillText(text, 0, 0); ctx.restore();
  };
  const draw = () => {
    ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.clearRect(0, 0, ATLAS.w, ATLAS.h);
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.fillStyle = '#f4f4f0'; ctx.fillRect(...ATLAS.post);
    word('PostAuto', `700 54px ${sans}`, ATLAS.post, 16, '#15171a');
    word('SETRA', `800 52px ${sans}`, ATLAS.setra, 8, '#ffffff');
    word('IVECO', `800 52px ${sans}`, ATLAS.iveco, 8, '#ffffff');
    postPlates().forEach((p, i) => {
      const R = ATLAS.rear, F = ATLAS.front;
      paintPlate(ctx, p, (i % R.cols) * R.w, R.y + Math.floor(i / R.cols) * R.h, R.used, R.h, true);
      paintPlate(ctx, p, (i % F.cols) * F.w, F.y + Math.floor(i / F.cols) * F.h, F.w, F.h, false);
    });
  };
  draw();
  decals = new THREE.CanvasTexture(c);
  decals.colorSpace = THREE.SRGBColorSpace; decals.anisotropy = 8;
  onPlateArms(() => { draw(); decals.needsUpdate = true; });
  return decals;
}

// ---- Material ----------------------------------------------------------------------------------------------------------
// (as js/vehicle-kit.js rect(), its half sizes may differ from model to model)
const rect = (u, v, hw, hh, r = 0.01) => {
  const qx = abs(u).sub(float(hw).sub(r)), qy = abs(v).sub(float(hh).sub(r));
  return length(max(vec2(qx, qy), 0.0)).add(min(max(qx, qy), 0.0)).sub(r);
};
let material = null;
export function createPostAutoMaterial() {
  if (material) return material;
  const one = float(1), p = attribute('position', 'vec3'), at = attribute('bodyAt', 'vec2'), partId = at.x, z = at.y, x = p.x, y = p.y, ax = abs(x);
  const data = userData('bus', 'vec4'), lampState = userData('lamps', 'vec4'), low = step(0.5, data.w), high = one.sub(low), pick = (a, b) => mix(float(a), float(b), low);
  const isPart = (id) => step(abs(partId.sub(id)), 0.25);
  const isSide = isPart(PART.SIDE), isFront = isPart(PART.FRONT), isRear = isPart(PART.REAR), isRoof = isPart(PART.ROOF), isPod = isPart(PART.POD);
  const isDark = isPart(PART.DARK), isTyre = isPart(PART.TYRE), isRim = isPart(PART.RIM), isMirror = isPart(PART.MIRROR), isGlass = isPart(PART.GLASS), skinned = isSide.add(isFront).add(isRear);
  const left = step(0, x), right = one.sub(left), below = (edge) => cov(y.sub(edge)), over = (edge) => cov(float(edge).sub(y));

  // ---- The yellow's upper edge, all the way round, the red line on it, the black band over it, the white roof ----------------
  const setraSill = curve(z, [[-5.8, 1.88], [3.5, 1.85], [4.25, 1.77], [4.75, 1.6], [5.2, 1.34], [5.62, 1.18]]), crossSill = curve(z, [[3.9, 1.47], [4.8, 1.38], [5.5, 1.22]]);
  const frontSill = pick(1.155, curve(ax, [[0, 1.07], [0.5, 1.09], [0.9, 1.155], [1.2, 1.215]]));
  const sill = mix(mix(setraSill, crossSill, low), frontSill, isFront), bandTop = pick(2.945, 2.885), LINE = 0.072;
  const red = over(sill).mul(below(sill.add(LINE))).mul(skinned), black = over(sill.add(LINE)).mul(below(bandTop)).mul(skinned), roofEdge = over(bandTop).mul(skinned), yellowPart = below(sill).mul(skinned);

  // ---- The sides -------------------------------------------------------------------------------------------------------
  const nearest = (list) => list.reduce((d, v) => { const e = abs(z.sub(v)); return d ? min(d, e) : e; }, null);
  const joints = mix(nearest([4.77, 4.48, 2.65, 0.37, -1.75, -3.4, -5.25]), nearest([4.03, 2.28, 0.68, -1.58, -3.3, -4.9]), low);
  const jointLine = line(joints, 0.006).mul(black).mul(isSide), hinge = line(y.sub(pick(2.52, 2.46)), 0.004).mul(step(z, 4.0)).mul(black).mul(isSide).mul(low);
  // (the driver's sliding window)
  const slide = line(y.sub(pick(1.98, 1.86)), 0.007).mul(step(4.77, z)).mul(step(z, 5.45)).mul(left).mul(black).mul(isSide);
  let door = float(0), leaf = float(0), pane = float(0), frame = float(0), knobs = float(0), blue = float(0), strip = float(0), rails = float(0);
  KINDS.forEach((kind, m) => MODELS[kind].doors.forEach(({ z: c, top, half, leaves, frame: framed }, i) => {
    const on = isSide.mul(right).mul(m ? low : high), u = z.sub(c), v = leaves === 2 ? abs(u).sub(half / 2) : u, w = (leaves === 2 ? half / 2 : half) - 0.02, mid = (top + 0.33) / 2, h = (top - 0.33) / 2;
    door = max(door, cov(rect(u, y.sub(mid), half, h, 0.02)).mul(on));
    leaf = max(leaf, cov(rect(v, y.sub(mid), w, h - 0.03, 0.02)).mul(on));
    pane = max(pane, cov(rect(v, y.sub(mid), w - 0.055, h - 0.1, 0.03)).mul(on));
    strip = max(strip, cov(rect(u, y.sub(0.318), half, 0.018, 0.004)).mul(on));
    if (framed) frame = max(frame, cov(rect(u, y.sub(mid), half, h, 0.02)).mul(one.sub(cov(rect(u, y.sub(mid - 0.06), half - 0.1, h - 0.03, 0.02)))).mul(on));
    if (i) { knobs = max(knobs, line(length(vec2(abs(u).sub(0.13), y.sub(1.06))).sub(0.034), 0.009).mul(on)); blue = max(blue, line(length(vec2(u.add(0.13), y.sub(0.83))).sub(0.034), 0.009).mul(on)); }
    else rails = max(rails, line(path(v, y, [[-0.2, 1.45], [-0.06, 1.28], [0.06, 1.05], [0.12, 0.78]]), 0.013).mul(on));
  }));
  const plain = isSide.mul(one.sub(door)), lower = plain.mul(yellowPart);
  // the white field behind the front axle: its edge ahead slants, towards the back it fades into the yellow
  const fieldFoot = pick(0.74, 0.34), ahead = pick(2.62, 2.2).sub(sill.sub(y).mul(0.55));
  const field = cov(z.sub(ahead)).mul(over(fieldFoot)).mul(smoothstep(-1.45, -0.55, z.sub(ahead))).mul(lower);
  // the panels' joints, the flaps, the louvres before the tail, the small lamps
  const seams = max(line(mix(nearest([4.3, 2.55, 1.1, -0.35, -1.75, -3.55, -4.7]), nearest([2.35, 0.55, -1.6, -3.65, -4.45]), low), 0.0035).mul(below(pick(1.2, 1.4))), line(y.sub(1.2), 0.0035).mul(high)).mul(lower);
  const flap = line(rect(z.sub(pick(3.95, 4.5)), y.sub(pick(1.0, 0.95)), 0.16, 0.13, 0.01), 0.0035).mul(lower).mul(left);
  const grille = cov(rect(z.add(pick(5.35, 5.33)), y.sub(pick(1.55, 0.86)), pick(0.22, 0.38), pick(0.22, 0.42), 0.015)).mul(lower), louvres = grille.mul(smoothstep(0.3, 0.6, abs(fract(y.div(0.07)).sub(0.5)).mul(2)));
  const beside = cov(rect(z.sub(pick(4.2, 4.02)), y.sub(0.78), 0.06, 0.028, 0.012)).mul(plain), reflector = cov(max(nearest([1.3, -1.9, -4.9]).sub(0.05), abs(y.sub(0.56)).sub(0.02))).mul(lower);
  // the Setra's silver leaf behind the driver's window and behind the door
  const lz = z.add(right.mul(0.72)), badge = cov(convex(lz, y, [[4.62, 1.7], [4.2, 1.975], [3.5, 1.93], [3.36, 1.885], [3.9, 1.78], [4.3, 1.71]])).mul(plain).mul(high);
  const sideDisplay = cov(rect(z.sub(pick(MODELS.setra.display.side.z, MODELS.crossway.display.side.z)), y.sub(2.66), 0.63, 0.115, 0.01)).mul(right).mul(isSide);

  // ---- The front -------------------------------------------------------------------------------------------------------
  const paneTop = pick(2.52, 2.5), screen = cov(rect(x, y.sub(pick(1.95, 1.93)), pick(1.07, 1.1), pick(0.57, 0.57), 0.07)).mul(isFront), box = cov(rect(x, y.sub(pick(2.76, 2.68)), pick(0.98, 1.06), 0.16, 0.03)).mul(isFront);
  const wipers = max(line(min(path(x, y, [[-0.86, 1.3], [-0.2, 1.43], [0.1, 1.36]]), path(x, y, [[0.1, 1.3], [0.7, 1.45], [0.98, 1.38]])), 0.011), line(min(path(x, y, [[-0.75, 1.44], [0.1, 1.5]]), path(x, y, [[0.15, 1.46], [0.98, 1.53]])), 0.006)).mul(isFront);
  // (the Setra's: an orange one over the clear glass; the Crossway's: round ones in a panel)
  const setraLamp = convex(ax, y, [[1.22, 0.62], [1.22, 1.0], [0.6, 1.0], [0.52, 0.93], [0.66, 0.63]]), both = isFront.add(isSide.mul(step(5.3, z)));
  const lampGlass = cov(setraLamp).mul(both).mul(high), lampRim = line(setraLamp, 0.006).mul(both).mul(high), orange = over(0.875).mul(lampGlass);
  const ring = (cx, cy) => length(vec2(ax.sub(cx), y.sub(cy))), rounds = min(ring(0.86, 0.63), min(ring(1.0, 0.63), ring(0.84, 0.44).add(0.008))), roundGlass = cov(rounds.sub(0.056)).mul(isFront).mul(low), roundRim = line(rounds.sub(0.06), 0.011).mul(isFront).mul(low);
  const smallTurn = cov(ring(0.9, 0.8).sub(0.033)).mul(isFront).mul(low), panelLine = line(rect(ax.sub(0.95), y.sub(0.63), 0.2, 0.095, 0.03), 0.004).mul(isFront).mul(low);
  const eye = mix(cov(ring(0.96, 0.76).sub(0.07)).mul(cov(y.sub(0.875))), cov(rounds.sub(0.036)), low).mul(max(lampGlass, roundGlass)), eye2 = cov(ring(0.8, 0.75).sub(0.05)).mul(lampGlass);
  const fog = cov(rect(ax.sub(0.86), y.sub(0.41), 0.065, 0.03, 0.02)).mul(isFront).mul(high);
  const smile = max(line(path(ax, y, [[0, 0.655], [0.34, 0.662], [0.46, 0.7]]), 0.005).mul(high), line(ax.sub(0.64), 0.0035).mul(below(0.6))).mul(isFront).mul(one.sub(max(lampGlass, roundGlass)));
  const markers = cov(rect(ax.sub(0.9), y.sub(2.99), 0.05, 0.013, 0.006)).mul(isFront);

  // ---- The rear --------------------------------------------------------------------------------------------------------
  const rearPane = cov(rect(x, y.sub(2.42), 1.04, 0.42, 0.06)).mul(isRear), hatch = line(rect(x, y.sub(pick(1.18, 1.0)), 0.92, pick(0.52, 0.36), 0.05), 0.005).mul(isRear), rearGrille = cov(rect(x, y.sub(0.98), 0.62, 0.15, 0.015)).mul(isRear), rearLouvres = rearGrille.mul(smoothstep(0.3, 0.6, abs(fract(y.div(0.06)).sub(0.5)).mul(2)));
  const tailD = rect(ax.sub(1.13), y.sub(pick(1.3, 1.08)), 0.1, pick(0.34, 0.3), 0.04), tails = isRear.add(isSide.mul(step(z, -5.62))), tailLamp = cov(tailD).mul(tails), tailRim = line(tailD, 0.007).mul(tails);
  const inTail = (lo, hi) => { const v = y.sub(pick(1.3, 1.08)); return step(lo, v).mul(step(v, hi)).mul(tailLamp); }, turnBlock = inTail(0.06, 0.16), reverseBlock = inTail(-0.16, -0.07);

  // ---- Decals and plates -----------------------------------------------------------------------------------------------
  const own = ([cx, cy, cw, ch], u, v, hw, hh) => {
    const s = clamp(u.div(hw * 2).add(0.5), 0.004, 0.996), t = clamp(v.div(hh * 2).add(0.5), 0.02, 0.98);
    return { uv: vec2(float(cx).add(s.mul(cw)).div(ATLAS.w), one.sub(float(cy).add(one.sub(t).mul(ch)).div(ATLAS.h))), hit: cov(max(abs(u).sub(hw), abs(v).sub(hh))), near: step(abs(u), hw + 0.02).mul(step(abs(v), hh + 0.02)) };
  };
  const grid = (i, g, w) => { const row = floor(i.div(g.cols).add(0.001)); return [i.sub(row.mul(g.cols)).mul(g.w), row.mul(g.h).add(g.y), w || g.w, g.h]; };
  const reads = mix(z, z.negate(), left), put = (c) => reads.sub(mix(float(c), float(c).negate(), left)); // (to the right, for who stands before that side)
  const list = [
    [own(ATLAS.post, put(pick(2.98, 2.63)), y.sub(pick(1.62, 1.28)), 0.33, 0.066), isSide, 1],
    [own(ATLAS.setra, reads.sub(mix(float(3.98 - 0.72), float(-3.98), left)), y.sub(1.862), 0.24, 0.04), isSide.mul(high), 2],
    [own(ATLAS.post, x, y.sub(pick(1.055, 0.95)), 0.22, 0.044), isFront, 1],
    [own(ATLAS.setra, x, y.sub(0.83), 0.4, 0.05), isFront.mul(high), 2],
    [own(ATLAS.iveco, x, y.sub(0.75), 0.27, 0.056), isFront.mul(low), 3],
    [own(ATLAS.post, x.negate().sub(0.5), y.sub(pick(1.6, 1.3)), 0.3, 0.06), isRear, 1],
    [own(grid(data.x, ATLAS.front), x, y.sub(0.43), 0.15, 0.04), isFront, 1],
    [own(grid(data.x, ATLAS.rear, ATLAS.rear.used), x.negate(), y.sub(0.56), 0.25, 0.055), isRear, 1]
  ];
  let spot = vec2(0.999, 0.999), show = float(0), ink = float(0);
  for (const [d, face, kind] of list) { const on = d.near.mul(face); spot = mix(spot, d.uv, on); show = max(show, d.hit.mul(face)); ink = mix(ink, float(kind), on); }
  const decal = texture(decalTexture() || new THREE.Texture(), spot), shown = decal.a.mul(show), inkIs = (k) => step(abs(ink.sub(k)), 0.25);
  const decalColour = mix(mix(decal.rgb, color(0x17191c), inkIs(2)), color(0x5d6a78), inkIs(3));

  // ---- Colour ----------------------------------------------------------------------------------------------------------
  const yellow = color(0xf4b200), white = color(0xeef0ef), glass = color(0x11171b), dark = color(0x050607);
  let col = mix(yellow, color(0xf3f2ec), field);
  col = mix(col, color(0xd2121a), red);
  col = mix(col, white, roofEdge);
  col = mix(col, color(0x8a6a00), max(max(seams, flap), max(smile, max(panelLine, hatch))).mul(0.7));
  col = mix(col, color(0x3a3000), max(louvres, rearLouvres));
  col = mix(col, dark, black);
  // (the driver behind the windscreen and their window)
  const driver = driverSeen({ at: vec3(x, y, z), eye: [0.72, 2.06, 4.5], row: ROW.chauffeur, board: 0.42 }), lit = step(0.5, lampState.w);
  const panes = black.mul(isSide).mul(below(bandTop.sub(0.09))).mul(one.sub(max(jointLine, max(hinge, slide))));
  col = mix(col, glass, panes.mul(0.8));
  col = behindGlass(col, driver, panes.mul(left).mul(step(3.6, z)).mul(lit), CAB_GLASS);
  col = mix(col, behindGlass(mix(color(0x10171b), color(0x1c262c), smoothstep(1.3, 2.5, y)), driver, lit, CAB_GLASS), screen.mul(below(paneTop)));
  col = mix(col, color(0x11171b), rearPane);
  col = mix(col, color(0x2d3236), max(jointLine, max(hinge, slide)));
  col = mix(col, color(0x0b0d0f), max(max(sideDisplay, box), wipers));
  col = mix(col, color(0xc2c8cb), badge);
  // the doors
  col = mix(col, color(0x16181a), door);
  col = mix(col, color(0x0a0b0d), leaf);
  col = mix(col, color(0x10161a), pane);
  col = mix(col, color(0xc79a10), rails.mul(pane).mul(0.75));
  col = mix(col, yellow, frame);
  col = mix(col, color(0x1f9a7a), knobs);
  col = mix(col, color(0x1f6fc4), blue);
  col = mix(col, color(0xb6babc), strip);
  col = mix(col, color(0xe0701a), max(beside, reflector));
  // the lamps
  const clear = mix(color(0x98a1a7), color(0xdfe5e8), smoothstep(0.2, 0.8, fract(ax.mul(9).add(y.mul(14)))));
  col = mix(col, clear.mul(0.85), max(lampGlass, roundGlass));
  col = mix(col, color(0xe9780f), max(orange, smallTurn));
  col = mix(col, color(0x2b3034), max(lampRim, roundRim));
  col = mix(col, color(0xf0f4f6), max(eye, eye2));
  col = mix(col, color(0x24272a), fog);
  col = mix(col, color(0xe8ecee), markers);
  col = mix(col, color(0xa50d14), tailLamp);
  col = mix(col, color(0xd9771a), turnBlock);
  col = mix(col, color(0xd5d3d1), reverseBlock);
  col = mix(col, color(0x1b0a0b), tailRim);
  col = mix(col, decalColour, shown);
  // the roof, its unit, the wheels, the rest
  col = mix(col, color(0xe6e9e8), isRoof.add(isPod));
  col = mix(col, color(0x0a0b0c), isDark);
  const rearAxle = pick(MODELS.setra.axles[1], MODELS.crossway.axles[1]), frontAxle = pick(MODELS.setra.axles[0], MODELS.crossway.axles[0]);
  const axle = z.sub(mix(rearAxle, frontAxle, step(0.3, z))), wy = y.sub(WHEEL_RADIUS), wr = length(vec2(axle, wy));
  const turnBy = fract(atan(wy, axle).add(data.z).div(2 * Math.PI)), hole = fract(turnBy.mul(10)).sub(0.5).mul(2 * Math.PI / 10), nut = fract(turnBy.mul(10).add(0.5)).sub(0.5).mul(2 * Math.PI / 10);
  const holes = cov(rect(wr.mul(cos(hole)).sub(0.232), wr.mul(sin(hole)), 0.027, 0.036, 0.02)), nuts = cov(length(vec2(wr.mul(cos(nut)).sub(0.142), wr.mul(sin(nut)))).sub(0.013));
  col = mix(col, mix(mix(color(0xaab0b3), color(0x15171a), holes), color(0x6f7578), max(nuts, max(line(wr.sub(0.29), 0.006), line(wr.sub(0.1), 0.005)))), isRim);
  col = mix(col, color(0x141517).mul(smoothstep(0.31, 0.36, wr).mul(0.3).add(0.8)), isTyre);
  col = mix(col, color(0x1a1c1f), isMirror);
  col = mix(col, color(0x7c8a94), isGlass);

  // ---- Roughness, metalness, the lamps lit -----------------------------------------------------------------------------
  const shiny = max(max(black, rearPane), door).mul(one.sub(max(shown, max(frame, badge)))), lampFaces = max(max(lampGlass, roundGlass), max(tailLamp, markers));
  let rough = mix(float(0.3), float(0.07), max(max(shiny, lampFaces), isGlass));
  rough = mix(rough, float(0.4), max(isRim, max(isMirror, max(isRoof, isPod))));
  rough = mix(rough, float(0.85), max(max(isTyre, isDark), max(wipers, fog)));
  const night = smoothstep(0.6, 1.15, cityUniforms.uInteriorGlow), reversing = step(1.5, lampState.w), on = lampState.w.sub(reversing.mul(2));
  const beat = step(0.5, fract(time.mul(1.4))), turning = mix(lampState.z, lampState.y, left), blink = min(turning, 1).mul(mix(beat, one, step(1.5, turning)));
  const redLit = color(0xff0a10).mul(tailLamp.mul(one.sub(max(turnBlock, reverseBlock)))).mul(lampState.x.mul(1.3).add(night.mul(on).mul(0.45)));
  const amber = color(0xff8a0c).mul(max(max(turnBlock, beside), max(orange, smallTurn))).mul(blink).mul(3.2);
  const head = color(0xf4f7ff).mul(max(eye, eye2)).mul(on).mul(night.mul(3.4).add(0.7));
  const small = color(0xf0f6ff).mul(reverseBlock.mul(reversing).mul(2).add(markers.mul(night).mul(on).mul(0.8))).add(decal.rgb.mul(show).mul(inkIs(1)).mul(isRear).mul(below(0.63)).mul(night).mul(on).mul(0.35));

  const m = vehicleMaterial();
  m.colorNode = col;
  m.roughnessNode = rough;
  m.metalnessNode = mix(mix(float(0.1), float(0.2), shiny), float(0.55), max(isRim.mul(one.sub(holes)), max(strip, max(isGlass, badge)))).mul(one.sub(max(isTyre, isDark)));
  mirrorsSurround(m);
  m.aoNode = one.sub(mix(black, pane, door).mul(0.5)).sub(isDark.mul(0.6));
  m.emissiveNode = redLit.add(amber).add(head).add(small);
  m.name = 'PostAuto';
  material = m;
  return m;
}
