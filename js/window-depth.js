import { abs, cameraPosition, clamp, float, fwidth, hash, length, max, min, mix, normalWorldGeometry, normalize, positionView, positionWorld, pow, reflect, sign, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { QUALITY } from './quality.js';

// js/window-depth.js
// Windows that sit in the wall, not on it. The houses' walls are flat and their windows drawn by the walls' material; here the look into
// an opening `depth` metres deep is worked out from the direction one looks in: where it meets the glass, or the reveal (the opening's
// sides) before it, or the sill that stands out under it. The sun is followed the same way, so the opening's edge, the sill and the
// shutters throw their shadows. No triangles: the outline of a wall stays straight. The desktop's only (js/quality.js `windowDepth`);
// where it is off, all of this is the flat window it was.

const N = (v) => (typeof v === 'number' ? float(v) : v);
// js/building-kit.js' rectMask for bounds that may be nodes
const softRect = (x, y, hw, lo, hi, e = 0.012) => smoothstep(N(hw).add(e), N(hw).sub(e), abs(x))
  .mul(smoothstep(N(lo).sub(e), N(lo).add(e), y)).mul(smoothstep(N(hi).add(e), N(hi).sub(e), y));

/**
 * `bu`, `fv`: metres along the wall from the window's middle and up its storey (nodes); `open`: 1 where a window stands; `half`, `lo`,
 * `hi`: the opening (numbers or nodes); `sill`: { half, lo, hi } of it, `out` m before the wall; `shutters`: 1 where the house has them.
 * Returns u, v (where the look ends), win (the frame and glass), rect(hw, lo, hi) a rectangle on their plane, flat(x): x where the
 * windows are flat, else nothing (the sill drawn on the wall); finish(material, colour, sill's colour, sill's mask) sets the colour, the
 * reveal's light and the shadows; mirror(material, shiny, id) adds the sky in the glass, after the material's own emissive.
 */
export function windowDepth({ bu, fv, open, half, lo, hi, depth = 0.2, sill = null, out: stand = 0.08, shutters = null, leaf = 0.44 }) {
  half = N(half); lo = N(lo); hi = N(hi);
  if (!QUALITY.windowDepth || !QUALITY.surfaceTextures) {
    const rect = (hw, a, b, e) => softRect(bu, fv, hw, a, b, e);
    return { on: false, u: bu, v: fv, rect, win: rect(half, lo, hi).mul(open), flat: (x) => x, finish(m, c) { m.colorNode = c; }, mirror() {} };
  }
  const n = normalWorldGeometry, along = normalize(vec3(n.z, 0, n.x.negate()));
  // (flat again far off, where a reveal is under a pixel)
  const near = float(1).sub(smoothstep(70, 130, positionView.z.negate())).toVar(), D = near.mul(depth);
  const look = normalize(positionWorld.sub(cameraPosition));
  const into = max(look.dot(n).negate(), 0.06), slant = vec2(look.dot(along), look.y).div(into).toVar(), steep = max(length(slant), 0.05);
  const at = vec2(bu, fv).toVar(), mid = lo.add(hi).mul(0.5), tall = hi.sub(lo).mul(0.5);
  // (every edge a pixel wide: the canvas's own smoothing sees only the triangles')
  const px = max(max(fwidth(bu), fwidth(fv)), 1e-4).mul(0.75).min(0.1).toVar(), edge = (d) => smoothstep(px.negate(), px, d);
  const inside = edge(min(half.sub(abs(at.x)), tall.sub(abs(at.y.sub(mid))))).mul(open).toVar();
  // how deep the look gets before a side stops it
  const sideX = half.sub(at.x.mul(sign(slant.x))).div(max(abs(slant.x), 1e-3)).toVar();
  const sideY = tall.sub(at.y.sub(mid).mul(sign(slant.y))).div(max(abs(slant.y), 1e-3)).toVar();
  const stop = max(min(sideX, sideY), 0).toVar(), deep = min(stop, D).toVar(), reveal = edge(D.sub(stop).mul(steep)).toVar();
  const hit = at.add(slant.mul(deep)).toVar();
  const side = mix(vec3(0, sign(slant.y).negate(), 0), along.mul(sign(slant.x).negate()), step(sideX, sideY));

  // the sun from there: does it come in through the opening?
  const sun = normalize(cityUniforms.uSkySunDir), out = max(sun.dot(n), 0.04), rise = vec2(sun.dot(along), sun.y).div(out).toVar();
  const from = hit.add(rise.mul(deep)), soft = 0.012;
  const box = (p, x0, x1, y0, y1) => smoothstep(-soft, soft, min(min(p.x.sub(x0), N(x1).sub(p.x)), min(p.y.sub(y0), N(y1).sub(p.y))));
  const through = box(from, half.negate(), half, lo, hi);
  let cast = float(0);
  if (shutters) {
    const beside = at.add(rise.mul(0.045)), x0 = half.add(0.06), x1 = x0.add(leaf);
    cast = box(vec2(abs(beside.x), beside.y), x0, x1, lo, hi).mul(shutters).mul(float(1).sub(box(vec2(abs(at.x), at.y), x0, x1, lo, hi)));
  }

  // the sill, a bar standing out `stand` m: the stretch of the look (in metres before the wall) that lies in it, and the face it enters by
  let ledge = null, ledgeN = null, ledgeShade = null;
  if (sill) {
    const sh = N(sill.half), sl = N(sill.lo), su = N(sill.hi), under = at.add(rise.mul(stand));
    cast = max(cast, box(under, sh.negate(), sh, sl, su).mul(step(at.y, sl)));
    const dx = abs(slant.x).max(1e-3).mul(sign(slant.x).add(0.5).sign()), dy = abs(slant.y).max(1e-3).mul(sign(slant.y).add(0.5).sign());
    const xa = at.x.sub(sh).div(dx), xb = at.x.add(sh).div(dx), ya = at.y.sub(sl).div(dy), yb = at.y.sub(su).div(dy);
    const xOut = max(xa, xb), yOut = max(ya, yb), enter = min(float(stand), min(xOut, yOut)).toVar();
    const leave = max(float(0), max(min(xa, xb), min(ya, yb)));
    const solid = edge(enter.sub(leave).mul(steep).sub(px)), drawn = softRect(bu, fv, sh, sl, su);
    ledge = mix(drawn, solid, near).mul(open).toVar();
    const front = step(stand - 1e-4, enter), flat = step(yOut, xOut).mul(float(1).sub(front)), over = step(dy, 0);
    ledgeN = mix(mix(along.mul(sign(slant.x).negate()), vec3(0, over.mul(2).sub(1), 0), flat), n, front);
    ledgeShade = mix(float(1), mix(mix(float(0.8), mix(float(0.5), float(1.1), over), flat), float(1), front), near);
  }
  let lit = mix(float(1).sub(cast.mul(open).mul(near)), mix(float(1), through, near), inside);
  if (ledge) lit = mix(lit, float(1), ledge);

  // the light of the sky reaches less far into the corners
  const corner = min(half.sub(abs(hit.x)), tall.sub(abs(hit.y.sub(mid))));
  const shade = mix(float(1), mix(mix(float(0.6), float(1), smoothstep(0, 0.2, corner)), float(0.8).sub(clamp(deep.div(depth), 0, 1).mul(0.42)), reveal), inside.mul(near));
  const win = inside.mul(float(1).sub(reveal)).toVar();
  return {
    on: true, u: hit.x, v: hit.y, win,
    rect: (hw, a, b, e) => softRect(hit.x, hit.y, hw, a, b, e).mul(win),
    flat: () => float(0),
    finish(m, c, sillColour = null, sillMask = float(1)) {
      let colour = vec3(c).mul(shade), mask = reveal.mul(inside), normal = side;
      if (ledge && sillColour) {
        const L = ledge.mul(sillMask);
        colour = mix(colour, vec3(sillColour).mul(ledgeShade), L);
        normal = mix(side, ledgeN, step(0.5, L)); mask = max(mask, L);
      }
      m.colorNode = colour;
      m.receivedShadowNode = (shadow) => shadow.mul(lit);
      m.userData.reveal = { mask, normal };
      this.behind = ledge && sillColour ? float(1).sub(ledge.mul(sillMask)) : float(1);
    },
    mirror(m, shiny, id = float(0)) {
      const seen = this.behind || float(1), sky = skyInGlass(id).mul(shiny);
      m.emissiveNode = (m.emissiveNode ? vec3(m.emissiveNode).add(sky) : sky).mul(seen);
    }
  };
}

/**
 * What a pane mirrors: the sky, or the darker ground and houses under it, more of it the flatter one looks. `id`: the pane's own number
 * (each hangs a little askew, so that they do not all mirror the same)
 */
function skyInGlass(id) {
  const n = normalWorldGeometry, look = normalize(positionWorld.sub(cameraPosition));
  const askew = vec3(hash(id.mul(311.7).add(3)).sub(0.5), hash(id.mul(127.1).add(7)).sub(0.5), hash(id.mul(74.7).add(1)).sub(0.5)).mul(0.07);
  const ray = reflect(look, normalize(n.add(askew))), flat = pow(float(1).sub(clamp(look.dot(n).negate(), 0, 1)), 4);
  const sky = mix(cityUniforms.uSkyHorizonColor, cityUniforms.uSkyTopColor, smoothstep(0.05, 0.6, ray.y));
  return mix(sky.mul(0.22), sky, smoothstep(-0.02, 0.1, ray.y)).mul(flat.mul(0.75).add(0.09))
    .mul(mix(float(1), float(0.12), smoothstep(0.35, 1.1, cityUniforms.uInteriorGlow))); // (from dusk on the rooms and the lamps have the say)
}
