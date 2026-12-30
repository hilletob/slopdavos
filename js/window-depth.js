import { abs, cameraPosition, clamp, float, fwidth, hash, length, max, min, mix, normalWorldGeometry, normalize, positionView, positionWorld, pow, reflect, sign, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { QUALITY } from './quality.js';

// js/window-depth.js
// Windows that sit in the wall, not on it. The houses' walls are flat and their windows drawn by the walls' material; here the look into
// an opening `depth` metres deep is worked out from the direction one looks in: where it meets the glass, or the reveal (the opening's
// sides) before it. The sun is followed the same way, so the opening's edge, the sill and the shutters throw their shadows. No triangles;
// the outline of a wall stays straight. The desktop's only (js/quality.js `windowDepth`).

/**
 * `bu`, `fv`: metres along the wall from the window's middle and up its storey (nodes); `open`: 1 where a window stands; `half`, `lo`,
 * `hi`: the opening; `sill`, `shutters`: how far they stand out (m; shutters a node, 0 where the house has none), `leaf` a shutter's width.
 * Returns null where it is off, else u, v (where the look ends), reveal (1 on the opening's sides), shade (its colour's factor there and in
 * the glass's corners); `apply(material)` hands the shadows and the reveal's light to the material (js/surface-textures.js grainyWall).
 */
export function windowDepth({ bu, fv, open, half, lo, hi, depth = 0.2, sill = 0.07, shutters = float(0), leaf = 0.44 }) {
  if (!QUALITY.windowDepth || !QUALITY.surfaceTextures) return null;
  const n = normalWorldGeometry, along = normalize(vec3(n.z, 0, n.x.negate()));
  // (flat again far off, where a reveal is under a pixel)
  const near = float(1).sub(smoothstep(70, 130, positionView.z.negate())), D = near.mul(depth);
  const look = normalize(positionWorld.sub(cameraPosition));
  const into = max(look.dot(n).negate(), 0.06), slant = vec2(look.dot(along), look.y).div(into).toVar();
  const at = vec2(bu, fv).toVar(), mid = (lo + hi) / 2, tall = (hi - lo) / 2;
  // (every edge a pixel wide: the canvas's own smoothing sees only the triangles')
  const px = max(max(fwidth(bu), fwidth(fv)), 1e-4).mul(0.75).min(0.1).toVar(), edge = (d) => smoothstep(px.negate(), px, d);
  const inside = edge(min(float(half).sub(abs(at.x)), float(tall).sub(abs(at.y.sub(mid))))).mul(open).toVar();
  // how deep the look gets before a side stops it
  const sideX = float(half).sub(at.x.mul(sign(slant.x))).div(max(abs(slant.x), 1e-3)).toVar();
  const sideY = float(tall).sub(at.y.sub(mid).mul(sign(slant.y))).div(max(abs(slant.y), 1e-3)).toVar();
  const stop = max(min(sideX, sideY), 0).toVar(), steep = max(length(slant), 0.05);
  const deep = min(stop, D).toVar(), reveal = edge(D.sub(stop).mul(steep)).toVar();
  const hit = at.add(slant.mul(deep)).toVar();
  const upright = step(sideX, sideY);
  const side = mix(vec3(0, sign(slant.y).negate(), 0), along.mul(sign(slant.x).negate()), upright);

  // the sun from there: does it come in through the opening?
  const sun = normalize(cityUniforms.uSkySunDir), out = max(sun.dot(n), 0.04), rise = vec2(sun.dot(along), sun.y).div(out).toVar();
  const from = hit.add(rise.mul(deep)), soft = float(0.012);
  const box = (p, x0, x1, y0, y1) => smoothstep(soft.negate(), soft, min(min(p.x.sub(x0), float(x1).sub(p.x)), min(p.y.sub(y0), float(y1).sub(p.y))));
  const through = box(from, -half, half, lo, hi);
  // on the wall round it: the sill's shadow, the shutters'
  const under = at.add(rise.mul(sill)), beside = at.add(rise.mul(0.045));
  const wing = box(vec2(abs(beside.x), beside.y), half + 0.06, half + 0.06 + leaf, lo, hi).mul(shutters)
    .mul(float(1).sub(box(vec2(abs(at.x), at.y), half + 0.06, half + 0.06 + leaf, lo, hi)));
  const ledge = box(under, -half - 0.07, half + 0.07, lo - 0.09, lo - 0.02).mul(step(at.y, lo - 0.09));
  const cast = max(wing, ledge).mul(open).mul(near);
  const lit = mix(float(1).sub(cast), mix(float(1), through, near), inside);

  // the light of the sky reaches less far into the corners
  const corner = min(float(half).sub(abs(hit.x)), float(tall).sub(abs(hit.y.sub(mid))));
  const shade = mix(float(1), mix(mix(float(0.6), float(1), smoothstep(0, 0.2, corner)), float(0.8).sub(clamp(deep.div(depth), 0, 1).mul(0.42)), reveal), inside.mul(near));
  return { u: hit.x, v: hit.y, inside, reveal, shade, apply(m) {
    m.receivedShadowNode = (shadow) => shadow.mul(lit);
    m.userData.reveal = { mask: reveal.mul(inside), normal: side };
    return m;
  } };
}

/**
 * What a pane mirrors, for its material's emissive: the sky, or the darker ground and houses under it, more of it the flatter one looks.
 * `id`: the pane's own number (each hangs a little askew, so that they do not all mirror the same)
 */
export function skyInGlass(id) {
  const n = normalWorldGeometry, look = normalize(positionWorld.sub(cameraPosition));
  const askew = vec3(hash(id.mul(311.7).add(3)).sub(0.5), hash(id.mul(127.1).add(7)).sub(0.5), hash(id.mul(74.7).add(1)).sub(0.5)).mul(0.07);
  const ray = reflect(look, normalize(n.add(askew))), flat = pow(float(1).sub(clamp(look.dot(n).negate(), 0, 1)), 4);
  const sky = mix(cityUniforms.uSkyHorizonColor, cityUniforms.uSkyTopColor, smoothstep(0.05, 0.6, ray.y));
  return mix(sky.mul(0.22), sky, smoothstep(-0.02, 0.1, ray.y)).mul(flat.mul(0.75).add(0.09))
    .mul(mix(float(1), float(0.12), smoothstep(0.35, 1.1, cityUniforms.uInteriorGlow))); // (from dusk on the rooms and the lamps have the say)
}
