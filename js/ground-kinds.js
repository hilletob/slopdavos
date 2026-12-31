import { Fn, abs, dot, float, floor, fract, max, mix, mx_noise_float, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { GROUND_KIND_INDEX as I } from './ground-kind-names.js';
import { asphaltGrain } from './surface-textures.js';

// js/ground-kinds.js — the kinds of ground the vector ground (js/vector-ground.js) lays where the orthophoto's pixels
// are too coarse: each a procedural TSL colour of the world position (grain, blotches, mowing), its albedo the mean of
// the SWISSIMAGE pixels it replaces (tools/trace-ground.mjs measured, linear), so that it sits in the photo around it.
// The town's open ground (whole terrain chunks without a photograph, js/swissimage.js) is groundCover() below, in the
// same asphalt and paving. `index` is the kind's number in the geometry (attribute groundKind) and its
// drawing order: later kinds lie over earlier ones.

const grain = (p, scale) => mx_noise_float(p.mul(scale)).mul(0.5).add(0.5);
// a soft square wave across `coord` with bands `width` metres wide
const stripes = (coord, width, soft = 0.2) => smoothstep(0.5 - soft, 0.5 + soft, abs(fract(coord.div(width * 2)).sub(0.5)).mul(2));

// (linear: the paving a little lighter than the raised sidewalks beside it, js/tsl-materials.js createSidewalkMaterial)
const PAVING_DARK = vec3(0.128, 0.127, 0.122), PAVING_LIGHT = vec3(0.182, 0.18, 0.172);
// (the streets' asphalt, js/tsl-materials.js createRoadSurfaceMaterial 0x2b2e33–0x464a51)
const ASPHALT_DARK = vec3(0.026, 0.0265, 0.028), ASPHALT_LIGHT = vec3(0.053, 0.0535, 0.055);
const pavement = (p) => mix(vec3(0.102, 0.102, 0.095), vec3(0.156, 0.153, 0.141), grain(p, 0.5).mul(0.5).add(grain(p, 5).mul(0.5))).mul(asphaltGrain(p));

export const GROUND_KINDS = {
  // Polyurethane tartan: an even, finely granular red, a little patchy where worn
  'tartan-red': { index: I['tartan-red'], roughness: 0.85, colour: ({ p }) => mix(vec3(0.43, 0.095, 0.06), vec3(0.52, 0.125, 0.08), grain(p, 6).mul(0.5).add(grain(p, 0.08).mul(0.5))) },
  'tartan-blue': { index: I['tartan-blue'], roughness: 0.85, colour: ({ p }) => mix(vec3(0.1, 0.17, 0.48), vec3(0.13, 0.21, 0.56), grain(p, 6).mul(0.5).add(grain(p, 0.08).mul(0.5))) },
  'tartan-green': { index: I['tartan-green'], roughness: 0.85, colour: ({ p }) => mix(vec3(0.085, 0.145, 0.065), vec3(0.105, 0.175, 0.08), grain(p, 6).mul(0.5).add(grain(p, 0.08).mul(0.5))) },
  // Clay (tennis courts): a brushed orange-brown, smoothed in long sweeps along the court, darker where watered
  'clay': {
    index: I.clay, roughness: 0.95,
    colour: ({ p, dir }) => {
      const along = dot(p, dir), across = dot(p, vec2(dir.y.negate(), dir.x));
      const brushed = mx_noise_float(vec2(along.mul(0.15), across.mul(3))).mul(0.5).add(0.5);
      return mix(vec3(0.34, 0.135, 0.06), vec3(0.44, 0.18, 0.08), brushed.mul(0.6).add(grain(p, 0.1).mul(0.4)));
    }
  },
  // Artificial turf: even and saturated, laid in 5 m strips across the pitch that catch the light alternately
  'turf': {
    index: I.turf, roughness: 0.9,
    colour: ({ p, dir }) => {
      const across = dot(p, vec2(dir.y.negate(), dir.x));
      return mix(vec3(0.048, 0.13, 0.038), vec3(0.062, 0.158, 0.048), stripes(across, 5, 0.08)).mul(grain(p, 3).mul(0.06).add(0.97));
    }
  },
  'sand': { index: I['sand'], roughness: 1, colour: ({ p }) => mix(vec3(0.36, 0.28, 0.17), vec3(0.45, 0.36, 0.23), grain(p, 2).mul(0.6).add(grain(p, 0.15).mul(0.4))) },
  // (asphalt in the streets' tone, js/tsl-materials.js createRoadSurfaceMaterial 0x2b2e33–0x464a51: the photo's sunlit
  // mean read far too pale beside the streets' dark asphalt)
  'asphalt': { index: I['asphalt'], roughness: 0.9, colour: ({ p }) => mix(ASPHALT_DARK, ASPHALT_LIGHT, grain(p, 4).mul(0.6).add(grain(p, 0.1).mul(0.4))).mul(asphaltGrain(p)) },
  // Grass: the photo's own (a natural pitch carries only its lines); listed so that its records are valid
  'grass': { index: I.grass, roughness: 1, colour: () => vec3(0.06, 0.13, 0.04), lines: true },
  // Paving: concrete and slabs, a calm mid grey
  'paving': { index: I.paving, roughness: 0.88, colour: ({ p }) => mix(PAVING_DARK, PAVING_LIGHT, grain(p, 0.3).mul(0.5).add(grain(p, 5).mul(0.5))) },
  'gravel': { index: I.gravel, roughness: 1, colour: ({ p }) => mix(vec3(0.3, 0.24, 0.17), vec3(0.39, 0.31, 0.23), grain(p, 8).mul(0.6).add(grain(p, 0.2).mul(0.4))) },
  // Yards, forecourts and car parks: asphalt a little weathered, in the streets' dark tone (the photo's sunlit mean, a
  // light grey, set the town's paved ground apart from its streets), patched and stained
  'yard': { index: I.yard, roughness: 0.9, colour: ({ p }) => mix(ASPHALT_DARK, ASPHALT_LIGHT, grain(p, 6).mul(0.45).add(grain(p, 0.25).mul(0.55))).mul(asphaltGrain(p)) },
  // Pavements flush with the street, the islands on it: the raised sidewalks' light asphalt (js/tsl-materials.js createSidewalkMaterial)
  'pavement': { index: I.pavement, roughness: 0.88, colour: ({ p }) => pavement(p) },
  'island': { index: I.island, roughness: 0.88, colour: ({ p }) => pavement(p).mul(1.25) }
};

export const GROUND_KIND_NAMES = Object.keys(GROUND_KINDS).sort((a, b) => GROUND_KINDS[a].index - GROUND_KINDS[b].index);

/** The colour and roughness nodes of the kinds `names` (all by default), chosen by the float node `kind` (their index) */
export function groundKindNodes(kind, ctx, names = GROUND_KIND_NAMES) {
  let colour = null, roughness = null;
  for (const name of names) {
    const k = GROUND_KINDS[name], is = step(abs(kind.sub(k.index)), float(0.5)); // (1 on the kind's own vertices)
    const c = k.colour(ctx), r = float(k.roughness);
    colour = colour ? mix(colour, c, is) : c;
    roughness = roughness ? mix(roughness, r, is) : r;
  }
  return { colour, roughness };
}

// --- The town's open ground ----------------------------------------------------------------------------------------------
// A noise of a few lines (0..1), one function in the shader however often it is called (setLayout): the terrain's
// material is one of the heaviest, and mx_noise's text is long for the phone
const cheapNoise = Fn(([at]) => {
  const p = vec2(at).toVar(), i = floor(p).toVar(), f = fract(p).toVar(), u = f.mul(f).mul(float(3).sub(f.mul(2))).toVar();
  const hash = (q) => { const a = fract(vec3(q.x, q.y, q.x).mul(0.1031)).toVar(), b = a.add(dot(a, a.yzx.add(33.33))).toVar(); return fract(b.x.add(b.y).mul(b.z)); };
  return mix(mix(hash(i), hash(i.add(vec2(1, 0))), u.x), mix(hash(i.add(vec2(0, 1))), hash(i.add(vec2(1, 1))), u.x), u.y);
}).setLayout({ name: 'groundNoise', type: 'float', inputs: [{ name: 'at', type: 'vec2' }] });

const GRAVEL = vec3(0.21, 0.192, 0.16);

/**
 * The colour of the town's open ground (data/ground-classes/, tools/classes-layer.mjs) at the world position `p` (vec2):
 * `hard` 0..1, the border between natural and hard ground half way (soft over ~1.2 m in the map, so that it can be drawn
 * sharp at any distance); `detail`: natural ground 0 shrub – 0.5 lawn – 1 earth, hard ground 0 asphalt – 0.5 paving;
 * `natural`: the natural ground's own colour, 2 m a pixel; `px`: metres a screen pixel covers (what is finer fades out);
 * `simple`: the phone's shorter version. Returns { colour, under }: `under` what the snow is laid on (js/season.js
 * snowyGround takes dark ground for the woods' floor and grey ground for trodden snow, by its brightness).
 */
export function groundCover({ hard, detail, natural, p, px, simple = false }) {
  // (the coarse ones over a turned grid, two sizes together: one alone showed its squares in the lawns from above)
  const turned = vec2(p.x.mul(0.8).sub(p.y.mul(0.6)), p.x.mul(0.6).add(p.y.mul(0.8))).toVar();
  const mid = (simple ? cheapNoise(turned.mul(1.1)) : cheapNoise(turned.mul(0.7)).add(cheapNoise(p.mul(1.9))).mul(0.5)).toVar(), fine = cheapNoise(p.mul(6.3)).toVar(), low = cheapNoise(turned.mul(0.17)).toVar();
  const near = smoothstep(0.12, 0.03, px).toVar(), nearer = smoothstep(0.035, 0.01, px).toVar(); // (the fine grain; the blades and joints)
  const blade = simple ? float(0.5) : cheapNoise(p.mul(vec2(31, 23)));
  // grass and what grows: the photo's colour, patchy, with a grain of blades; clumps where it is shrub, stones where earth
  const shrub = smoothstep(0.42, 0.1, detail), earth = smoothstep(0.7, 0.8, detail.add(mid.sub(0.5).mul(0.06)));
  const patchy = low.sub(0.5).mul(0.2).add(mid.sub(0.5).mul(shrub.mul(0.3).add(0.16)));
  const grainy = fine.sub(0.5).mul(near).mul(0.42).add(blade.sub(0.5).mul(nearer).mul(0.8));
  // (gravel and bare earth in their own colour, with a sharp edge: the map's colour is 2 m a pixel)
  const bare = mix(natural, GRAVEL, earth.mul(0.85));
  const green = bare.mul(patchy.add(grainy).add(1)).mul(mix(vec3(1, 1, 1), vec3(1.1, 1.0, 0.82), mid.mul(low).mul(float(1).sub(earth))));
  // asphalt in the streets' tone, stained and patched; paving in its slabs, their joints only close by
  const asphalt = mix(ASPHALT_DARK, ASPHALT_LIGHT, low.mul(0.45).add(mix(float(0.5), fine, near).mul(0.35)).add(mid.mul(0.2)).add(blade.sub(0.5).mul(nearer).mul(0.7))).mul(simple ? float(1) : asphaltGrain(p));
  let paving = mix(PAVING_DARK, PAVING_LIGHT, low.mul(0.4).add(mid.mul(0.25)).add(mix(float(0.5), fine, near).mul(0.35)));
  if (!simple) {
    const cell = p.div(vec2(1.5, 1)), slab = cheapNoise(floor(cell).mul(7.7)).sub(0.5).mul(0.12), joint = abs(fract(cell).sub(0.5)).mul(-1).add(0.5).mul(vec2(1.5, 1));
    const line = max(smoothstep(0.022, 0.006, joint.x), smoothstep(0.022, 0.006, joint.y));
    paving = paving.mul(slab.mul(near).add(1)).mul(float(1).sub(line.mul(nearer).mul(0.4)));
  }
  // (over 0.25, what the map reads half way between a lawn and asphalt: no pale rim there)
  const ground = mix(asphalt, paving, smoothstep(0.3, 0.44, detail.add(mid.sub(0.5).mul(0.05))));
  // the border: sharp, the grass creeping over it by a few centimetres, a little earth along it
  const at = hard.add(fine.sub(0.5).mul(0.07)).add(mid.sub(0.5).mul(0.06)).toVar(), half = px.mul(0.6).clamp(0.035, 0.45);
  const edge = smoothstep(float(0.5).sub(half), float(0.5).add(half), at).toVar();
  const soil = smoothstep(0.16, 0, abs(at.sub(0.46))).mul(near).mul(0.28);
  const colour = mix(green, ground, edge).mul(float(1).sub(soil));
  return { colour, under: mix(bare.mul(1.2), vec3(0.17, 0.17, 0.17), edge) };
}
