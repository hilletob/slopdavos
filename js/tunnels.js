import * as THREE from 'three/webgpu';
import { Fn, attribute, cameraPosition, clamp, exp, float, fract, fwidth, max, mix, mx_noise_float, normalWorld, normalize, positionWorld, smoothstep, vec3 } from 'three/tsl';
import { getRoadTunnels, getRhBTunnels, getFunicularTunnels, funicularTunnelParts, tunnelOpenRuns, groundHeight, TUNNEL_ROOF, ROAD_TOP, TERRAIN, PATH_BENCHES, clearFineGround, galleryValley } from './terrain.js';
import { isGallery, GALLERY_FOOT, SEEHORN_GALLERY } from './tunnel-profile.js';
import { addSeehornGallery, layLid, lowerSeehornFoot } from './seehorn-gallery.js';
import { boreBeamLight, cityUniforms } from './tsl-materials.js';
import { drapeLikeTerrain } from './swissimage.js';
import { snowyGround } from './season.js';
import { rubbleStone } from './rubble-stone.js';
import { QUALITY } from './quality.js';

// The mountain is the roof above a tunnel; terrain.js cuts its surface open at the mouths. Drawn here, at the height of
// the road or the track: the open cut (floor and retaining walls up to the ground) and, from the mouth on, the bore
// (floor, arched lining). One mesh per material over all the tunnels: a few draw calls and some 22 000 triangles.
//
// The bore is lit by its lamps, not by the sun that the terrain (which casts no shadow) would let in, and there is not
// one real light in it: lamps, their pools of light and the road's markings are all worked out per fragment from where
// it lies in the bore, the vertex attribute `tunnelCoord` (metres along the tunnel, metres right of the centreline,
// metres above the floor, metres to the nearer mouth). No texture; every pattern is filtered by its own footprint on
// screen (`pulse`, `stripes`, the pools' `far`), so far down the tunnel the lamps melt into a steady line of light
// instead of flickering.
export const ROAD_BORE = {
  roof: TUNNEL_ROOF.road, half: 5,
  period: 8, row: 2.5, lampLength: 0.85, lampWidth: 0.17, lamp: 15, lampTint: [1.0, 0.72, 0.38], // two rows, over the lanes
  tint: [1.0, 0.6, 0.24], ambient: 0.3, pool: 5, sharpen: 2, // (ambient: what comes round from all the other lamps)
  threshold: 1.1, spill: 1.3, // by day, more lamps in the first metres (the adaptation zone) and daylight falling in
  wallPaint: 3.1, wallAlbedo: 0.22, paintAlbedo: 0.42, crownAlbedo: 0.11, floorAlbedo: 0.09, sos: 150
};
export const RAIL_BORE = {
  roof: TUNNEL_ROOF.rail, half: 3,
  period: 26, row: 0, lampLength: 0.45, lampWidth: 0.07, lamp: 5, lampTint: [1.0, 0.9, 0.72], // sparse working lights
  tint: [1.0, 0.88, 0.68], ambient: 0.2, pool: 2.6, sharpen: 0.8,
  threshold: 0, spill: 1,
  wallPaint: 0, wallAlbedo: 0.26, paintAlbedo: 0.26, crownAlbedo: 0.12, floorAlbedo: 0.09, sos: 0
};
const DASH = { first: 4, period: 12, length: 3 };
// A gallery (the Seegalerie along the Davosersee): a road along a slope under a roof covered with earth and meadow, the
// hillside wall closed, on the valley side a white wall with a band of windows (dark glass between posts, a mullion in
// each) under a high lintel and a coping. The survey runs the slope over the roof, too little cover for a bore, so its
// whole length is an open cut (terrain.js): here the cut gets its roof, the uphill wall up to it, the valley wall, and
// over the roof the meadow, draped with the terrain's own photograph (js/swissimage.js drapeLikeTerrain) from the
// coping up the slope to where the terrain takes over.
// A cut-and-cover stretch of a road tunnel: where the survey's meadow lies only a few metres over the road (the
// Landwasserstrasse's short tunnels at Glaris and the Hauptstrasse's by Monstein: too little for a bore, so terrain.js
// cuts them open), the cut gets a box: walls and a flat roof BOX.clear over the road, lit like the bore, a slab of
// BOX.slab, and over it the meadow again, draped with the terrain's photograph, up to the ground beside it. Only where
// the ground over the road stands BOX.minCover m or more across the whole cut, for BOX.minLength m or more: the
// approaches by the mouths stay open cuts.
const BOX = { clear: 4.7, slab: 0.4, minCover: 3.6, minLength: 12, merge: 6, margin: 0.5 };
const GALLERY = {
  roof: 5.2, wall: 0.45, top: 6.6, coping: 0.22, copingDepth: 0.35,
  bay: 4.2, post: 0.7, sill: 2.6, head: 4.6, mullion: 0.12, uphill: 3.5, cover: 0.15, chunk: 64
};
/**
 * Lays the terrain's 8 m nodes along a gallery's valley wall at the foot of the wall: the survey's ground runs up its
 * white face there (the slope it was built into, smoothed over the wall), up to 4 m over the road, and would bury the
 * windows. Nodes from just inside the wall to GALLERY_FOOT m outside it go down to the road less 0.6 m, or to the path
 * along the foot where it is benched (the cycleway under the Seegalerie, js/path-bench.js). Returns the nodes lowered.
 */
export function lowerGalleryFeet() {
  const T = TERRAIN;
  let lowered = 0;
  for (const t of getRoadTunnels()) {
    if (!isGallery(t.name)) continue;
    const half = t.width / 2, reach = half + GALLERY_FOOT, valley = galleryValley(t);
    const i0 = Math.max(0, Math.floor((t.minX - reach - T.minX) / T.cell)), i1 = Math.min(T.cols - 1, Math.ceil((t.maxX + reach - T.minX) / T.cell));
    const j0 = Math.max(0, Math.floor((t.minZ - reach - T.minZ) / T.cell)), j1 = Math.min(T.rows - 1, Math.ceil((t.maxZ + reach - T.minZ) / T.cell));
    const lower = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = T.minX + i * T.cell, z = T.minZ + j * T.cell, q = t.project(x, z, reach, true);
      if (!q) continue;
      const p = t.at(q.s), side = -(x - p.x) * p.dz + (z - p.z) * p.dx;
      const out = side * valley;
      if (out < half - 1 || out > reach) continue;
      const bench = PATH_BENCHES.heightAt(x, z, 2);
      lower.push([j * T.cols + i, Math.max(p.y - 0.6, bench === bench ? bench - 0.05 : -Infinity)]);
    }
    for (const [k, y] of lower) if (T.heights[k] > y) { T.heights[k] = y; lowered++; }
    clearFineGround(t.minX - reach - 8, t.maxX + reach + 8, t.minZ - reach - 8, t.maxZ + reach + 8);
  }
  return lowered;
}

const SOS_FIRST = 75; // (a niche every ROAD_BORE.sos metres from here on)

const coord = attribute('tunnelCoord', 'vec4');
const tone = (rgb) => vec3(rgb[0], rgb[1], rgb[2]);
// The share of a pixel `footprint` wide covered by a stripe of half width `half`, at `x` from its centre
const edge = (x, footprint) => clamp(x.div(footprint).add(0.5), 0, 1);
const pulse = (x, half, footprint) => edge(x.add(half), footprint).sub(edge(x.sub(half), footprint));
// Distance to the nearest of a row of planes `period` apart
const toRow = (s, period, first = 0) => fract(s.sub(first).div(period).add(0.5)).sub(0.5).abs().mul(period);
// The same for a row of stripes: too far off to tell apart, their mean
const stripes = (s, footprint, period, first, half) => mix(pulse(toRow(s, period, first), half, footprint), float(2 * half / period), smoothstep(period * 0.5, period, footprint));

// The light falling on a point of the bore: the two nearest lamps of the nearest row, inverse square. (`vertical`
// shortens the drop to the floor a little, for the rows beyond and the light off the walls.)
function boreLight(b, vertical = 1) {
  const s = coord.x, side = coord.y, up = coord.z, mouth = coord.w;
  const footprint = max(fwidth(s), 0.0001);
  // Far off, a point stands for the whole period: its mean, not whichever lamp the pixel happens to fall on.
  const far = smoothstep(b.period * 0.2, b.period * 0.7, footprint);
  const along = mix(toRow(s, b.period), float(b.period * 0.27), far).mul(b.sharpen);
  const beyond = float(b.period * b.sharpen).sub(along);
  const across = side.abs().sub(b.row);
  const drop = float(b.roof).sub(up).mul(vertical);
  const h2 = across.mul(across).add(drop.mul(drop)).add(1);
  const pools = float(1).div(h2.add(along.mul(along))).add(float(1).div(h2.add(beyond.mul(beyond))));
  const day = smoothstep(1.35, 0.45, cityUniforms.uInteriorGlow);
  const zone = float(1).add(day.mul(b.threshold).mul(exp(mouth.div(70).negate())));
  const lamps = tone(b.tint).mul(pools.mul(b.pool).add(b.ambient)).mul(zone);
  return lamps.add(vec3(0.92, 0.98, 1.08).mul(day.mul(b.spill).mul(exp(mouth.div(10).negate()))));
}

function boreLiningMaterial(b) {
  const material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  material.colorNode = Fn(() => {
    const s = coord.x, side = coord.y, up = coord.z;
    const footprint = max(fwidth(s), 0.0001), sideFootprint = max(fwidth(side), 0.0001);
    // The lining: soot on the crown, concrete, and the painted band along the road tunnels' walls
    const crown = smoothstep(b.roof - 2.4, b.roof - 0.6, up);
    const painted = smoothstep(b.wallPaint + 0.02, b.wallPaint - 0.02, up);
    const albedo = mix(mix(float(b.wallAlbedo), float(b.paintAlbedo), painted), float(b.crownAlbedo), crown);
    const jointed = albedo.mul(float(1).sub(stripes(s, footprint, 10, 5, 0.03).mul(0.3))); // (the joints of the formwork)
    const across = side.abs().sub(b.row);
    const inCrown = smoothstep(b.roof - 0.03, b.roof - 0.01, up);
    const rim = stripes(s, footprint, b.period, 0, b.lampLength + 0.1).mul(pulse(across, float(b.lampWidth + 0.08), sideFootprint)).mul(inCrown);
    let light = boreLight(b, 0.7);
    if (b.sos) { // (the niches, on the right-hand wall, have a light of their own)
      const toNiche = toRow(s, b.sos, SOS_FIRST).div(3.2);
      const wall = smoothstep(b.half - 0.2, b.half - 0.05, side).mul(smoothstep(3.7, 2.7, up));
      light = light.add(tone([1, 0.86, 0.66]).mul(exp(toNiche.mul(toNiche).negate()).mul(wall).mul(0.55)));
    }
    if (!b.sos) light = light.add(boreBeamLight()); // (the train's headlamps)
    const surface = light.mul(jointed).mul(float(1).sub(rim.mul(0.75)));
    // The lamp: its glass, seen from any distance (a far lamp shrinks below a pixel, so it is made up in brightness)
    const glass = stripes(s, footprint, b.period, 0, b.lampLength).mul(pulse(across, float(b.lampWidth), sideFootprint)).mul(inCrown);
    const boost = float(1).add(smoothstep(b.period * 0.1, b.period, footprint).mul(1.6));
    return surface.add(tone(b.lampTint).mul(glass.mul(b.lamp).mul(boost)));
  })();
  return material;
}

function boreFloorMaterial(b, road) {
  const material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  material.colorNode = Fn(() => {
    const s = coord.x, side = coord.y;
    const footprint = max(fwidth(s), 0.0001), sideFootprint = max(fwidth(side), 0.0001);
    let albedo = float(b.floorAlbedo);
    if (road) {
      // The walkways along the walls, the edge lines and the dashed centre line
      const walkway = smoothstep(b.half - 1.02, b.half - 0.98, side.abs());
      const edgeLine = pulse(side.abs().sub(b.half - 1.15), float(0.075), sideFootprint);
      const dashes = stripes(s, footprint, DASH.period, DASH.first + DASH.length / 2, DASH.length / 2).mul(pulse(side, float(0.07), sideFootprint));
      albedo = mix(mix(albedo, float(0.17), walkway), float(0.68), edgeLine.add(dashes));
    } else {
      // The sleepers and the rails, painted: in the bore they catch the lamps, where the rails' own steel would catch the sun
      const sleepers = stripes(s, footprint, 0.65, 0, 0.13).mul(pulse(side, float(1.15), sideFootprint));
      const rails = pulse(side.abs().sub(0.5), float(0.055), sideFootprint);
      albedo = mix(mix(albedo, float(0.2), sleepers), float(0.6), rails);
    }
    // Asphalt turns glossy at a grazing angle: the road ahead shines with the lamps
    const grazing = float(1).sub(normalize(positionWorld.sub(cameraPosition)).y.abs());
    const g2 = grazing.mul(grazing);
    const light = road ? boreLight(b, 0.62) : boreLight(b, 0.62).add(boreBeamLight());
    return light.mul(albedo.add(g2.mul(g2).mul(0.07)));
  })();
  return material;
}

const MATERIALS = {
  asphaltOut: new THREE.MeshStandardNodeMaterial({ color: 0x3a3d40, roughness: 0.96, side: THREE.DoubleSide }),
  ballastOut: new THREE.MeshStandardNodeMaterial({ color: 0x55575a, roughness: 1, side: THREE.DoubleSide }),
  concrete: new THREE.MeshStandardNodeMaterial({ color: 0x8c8b84, roughness: 0.96, side: THREE.DoubleSide }),
  stone: new THREE.MeshStandardNodeMaterial({ roughness: 0.96, side: THREE.DoubleSide }), // (the frame of a mouth in a cliff)
  masonry: new THREE.MeshStandardNodeMaterial({ color: 0x8d877c, roughness: 0.95, side: THREE.DoubleSide }), // (the railway's portals and the walls of its cuts)
  dressed: new THREE.MeshStandardNodeMaterial({ roughness: 0.9, side: THREE.DoubleSide }), // (the portals' cut stones: the ring, the jambs, the coping)
  steel: new THREE.MeshStandardNodeMaterial({ color: 0x85898a, metalness: 0.65, roughness: 0.45, side: THREE.DoubleSide }),
  marking: new THREE.MeshStandardNodeMaterial({ color: 0xd7d3bb, roughness: 0.8, side: THREE.DoubleSide }), // (the open cuts'; the bore paints its own)
  roadFloor: boreFloorMaterial(ROAD_BORE, true),
  roadLining: boreLiningMaterial(ROAD_BORE),
  railFloor: boreFloorMaterial(RAIL_BORE, false),
  railLining: boreLiningMaterial(RAIL_BORE),
  signs: new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), // (the SOS niches, by their vertex `tone`)
  galleryWall: new THREE.MeshStandardNodeMaterial({ color: 0xc9c7bf, roughness: 0.9, side: THREE.DoubleSide }), // (the Seegalerie's white concrete)
  seehorn: new THREE.MeshStandardNodeMaterial({ roughness: 0.92, side: THREE.DoubleSide }), // (the Seehorn gallery's bare concrete)
  galleryGlass: new THREE.MeshStandardNodeMaterial({ color: 0x1b2226, roughness: 0.12, metalness: 0.35, side: THREE.DoubleSide }),
  galleryFoot: new THREE.MeshStandardNodeMaterial({ roughness: 1, side: THREE.DoubleSide }) // (the grass at the Seegalerie's foot)
};
// (mown grass and darker clumps of shrub in the meadow's green; snowed over in winter, as the terrain)
MATERIALS.galleryFoot.colorNode = snowyGround(mix(vec3(0.075, 0.12, 0.04), vec3(0.15, 0.21, 0.075),
  smoothstep(-0.4, 0.5, mx_noise_float(positionWorld.xz.mul(0.35))).mul(0.7).add(mx_noise_float(positionWorld.xz.mul(3.1)).mul(0.15).add(0.15))));
// (weathered a little: cloudy patches, and streaks down the faces)
MATERIALS.seehorn.colorNode = vec3(0.47, 0.465, 0.44).mul(mx_noise_float(positionWorld.mul(0.6)).mul(0.1).add(mx_noise_float(positionWorld.mul(vec3(2.6, 0.25, 2.6))).mul(0.09)).add(0.97))
  .mul(mix(vec3(1), vec3(0.42, 0.5, 0.6), smoothstep(0.6, 0.95, normalWorld.y.negate()))); // (the slab's underside: no light comes up to it from a bright meadow)
MATERIALS.stone.colorNode = vec3(0.15, 0.145, 0.134).mul(mx_noise_float(positionWorld.mul(1.9)).mul(0.22).add(mx_noise_float(positionWorld.mul(7)).mul(0.14)).add(0.95));
// (the wall's own metres from its face: along it by the normal, up it by the height)
if (!QUALITY.simpleMaterials) MATERIALS.masonry.colorNode = rubbleStone(positionWorld.x.mul(normalWorld.z).sub(positionWorld.z.mul(normalWorld.x)), positionWorld.y);
MATERIALS.dressed.colorNode = vec3(0.36, 0.35, 0.325).mul(mx_noise_float(positionWorld.mul(1.3)).mul(0.2).add(mx_noise_float(positionWorld.mul(9)).mul(0.1)).add(0.95));
MATERIALS.signs.colorNode = attribute('tone', 'vec3');
// (seen from outside a bore lies in the haze like its portal; within there is none)
for (const name of ['roadFloor', 'roadLining', 'railFloor', 'railLining', 'signs']) MATERIALS[name].hazeNode = cityUniforms.uOpenAir;
// (at night the Seegalerie's windows glow with the sodium light inside)
MATERIALS.galleryGlass.emissiveNode = vec3(1.0, 0.62, 0.3).mul(smoothstep(0.7, 1.45, cityUniforms.uInteriorGlow).mul(0.55));
const BORE_MESHES = new Set(['roadFloor', 'roadLining', 'railFloor', 'railLining']);

const quad = (out, a, b, c, d) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
// A point `side` metres to the right of the centreline at p and `up` above its floor
const at = (p, side, up) => [p.x - p.dz * side, p.y + up, p.z + p.dx * side];
const groundAt = (p, side) => groundHeight(p.x - p.dz * side, p.z + p.dx * side);

function box(out, p, side, up, halfW, h, along, depth) {
  const c = (s, u, d) => [p.x - p.dz * s + p.dx * d, p.y + u, p.z + p.dx * s + p.dz * d];
  const s0 = side - halfW, s1 = side + halfW, u0 = up, u1 = up + h, d0 = along - depth / 2, d1 = along + depth / 2;
  quad(out, c(s0, u0, d0), c(s1, u0, d0), c(s1, u1, d0), c(s0, u1, d0));
  quad(out, c(s0, u0, d1), c(s1, u0, d1), c(s1, u1, d1), c(s0, u1, d1));
  quad(out, c(s0, u0, d0), c(s0, u0, d1), c(s0, u1, d1), c(s0, u1, d0));
  quad(out, c(s1, u0, d0), c(s1, u0, d1), c(s1, u1, d1), c(s1, u1, d0));
  quad(out, c(s0, u1, d0), c(s1, u1, d0), c(s1, u1, d1), c(s0, u1, d1));
}

// A strip of the bore between cross-sections a and b, across from (side0, up0) to (side1, up1); ma, mb: metres to the mouth
function boreStrip(part, a, b, side0, up0, side1, up1, ma, mb) {
  quad(part.position, at(a, side0, up0), at(a, side1, up1), at(b, side1, up1), at(b, side0, up0));
  const c0 = [a.s, side0, up0, ma], c1 = [a.s, side1, up1, ma], c2 = [b.s, side1, up1, mb], c3 = [b.s, side0, up0, mb];
  part.tunnelCoord.push(...c0, ...c1, ...c2, ...c0, ...c2, ...c3);
}

// The lining's half section, wall foot to crown: [side, up], the side measured out from the centreline
const ARCH_CHORDS = 3;
function archSection(half, roof) {
  const spring = roof - 2, crown = half * 0.56;
  const points = [[half, 0]];
  for (let i = 0; i <= ARCH_CHORDS; i++) {
    const t = i / ARCH_CHORDS * Math.PI / 2;
    points.push([crown + (half - crown) * Math.cos(t), spring + (roof - spring) * Math.sin(t)]);
  }
  return points;
}

// One SOS niche on the right-hand wall: the lit door, the lamp over it, and the blue sign standing out from the wall
function addNiche(part, p, half) {
  const paint = (rgb, ...args) => {
    const before = part.position.length;
    box(part.position, p, ...args);
    for (let i = before; i < part.position.length; i += 3) part.tone.push(...rgb);
  };
  paint([0.95, 0.36, 0.05], half - 0.03, 0.2, 0.03, 2.1, 0, 1.3);
  paint([6, 4.6, 2.6], half - 0.06, 2.42, 0.06, 0.08, 0, 1.3);
  paint([0.03, 0.16, 1.5], half - 0.5, 2.62, 0.48, 0.62, 0, 0.05);
}

// A mouth in a cliff (tools/cliff-mouths.mjs): the cut's walls are the rock itself, in the terrain's own material (in `cover`, as a
// gallery's meadow), which draws front faces only: both ways round
const CLIFF_REACH = 30; // m in from the tunnel's end
function rock(cover, a, b, c, d) {
  const span = GALLERY.chunk * TERRAIN.cell, key = `${Math.floor((a[0] - TERRAIN.minX) / span)}/${Math.floor((a[2] - TERRAIN.minZ) / span)}`;
  quad(cover[key] ||= [], a, b, c, d);
  quad(cover[key], d, c, b, a);
}
const ahead = (p, d) => ({ ...p, x: p.x + p.dx * d, z: p.z + p.dz * d });
// The rock below the track across the cut's outer edge, where the cliff falls away under it
function cliffFoot(parts, p, half) {
  half += 0.12;
  for (let i = 0; i < 6; i++) {
    const s0 = -half + half * i / 3, s1 = s0 + half / 3, y0 = Math.min(0, groundAt(p, s0) - p.y - 0.5), y1 = Math.min(0, groundAt(p, s1) - p.y - 0.5);
    if (y0 < 0 || y1 < 0) rock(parts.cover, at(p, s0, y0), at(p, s1, y1), at(p, s1, 0), at(p, s0, 0));
  }
}

// A mouth: the concrete frame and, above it, the head wall up to the ground. `dir`: which way the bore runs (+1 onward).
function addMouth(parts, p, half, height, dir, arch, cliff = false) {
  const frame = cliff ? parts.stone : parts.concrete, wall = (...q) => (cliff ? rock(parts.cover, ...q) : quad(parts.concrete, ...q));
  // (closing the corners between the rectangular frame and the arch of the lining behind it)
  for (const sign of [-1, 1]) for (let i = 1; i + 1 < arch.length; i++) {
    frame.push(...at(p, sign * arch[i][0], arch[i][1]), ...at(p, sign * arch[i + 1][0], arch[i + 1][1]), ...at(p, sign * half, height));
  }
  const post = 0.45, depth = 1.2;
  box(frame, p, -half + post / 2, 0, post / 2, height, -dir * depth / 2, depth);
  box(frame, p, half - post / 2, 0, post / 2, height, -dir * depth / 2, depth);
  box(frame, p, 0, height - 0.9, half, 1.1, -dir * depth / 2, depth);
  const steps = 6, wide = half + (cliff ? 0.13 : 0);
  for (let i = 0; i < steps; i++) {
    const s0 = -wide + 2 * wide * i / steps, s1 = -wide + 2 * wide * (i + 1) / steps;
    const top0 = groundAt(p, s0) - p.y + 0.3, top1 = groundAt(p, s1) - p.y + 0.3;
    if (top0 <= height && top1 <= height) continue;
    if (cliff) { // (leaning back to where the ground is whole again: the cut reaches a hand further in, and the rock is steep)
      const q = ahead(p, dir * 0.35), up = (s) => Math.max(groundAt(q, s) - p.y + 0.1, height);
      wall(at(p, s0, height), at(p, s1, height), at(q, s1, up(s1)), at(q, s0, up(s0)));
      continue;
    }
    wall(at(p, s0, height), at(p, s1, height), at(p, s1, Math.max(top1, height)), at(p, s0, Math.max(top0, height)));
  }
}

// A mouth of the railway's: the portal of quarry stone, as the line's builders left them (1909): the face with its arch, the ring of cut
// stones a hand proud of it, jambs of long and short ones, a coping over it; above, where the slope is higher, the wall on up to it.
const PORTAL = { wing: 1.05, face: 0.5, proud: 0.09, inset: 0.1, ring: 0.62, over: 1.35, stones: 13 };
function addPortal(parts, p, half, height, dir, arch) {
  const G = PORTAL, spring = height - 2, w = half - G.inset, wide = half + G.wing, top0 = Math.max(...[-half, -half / 2, 0, half / 2, half].map((o) => groundAt(p, o) - p.y)) + 0.35;
  const H = Math.min(Math.max(height + G.over, top0), height + 3.4), c = (s, u, d) => [p.x - p.dz * s - p.dx * dir * d, p.y + u, p.z + p.dx * s - p.dz * dir * d]; // (d: out of the mountain)
  // (the arch as the lining has it, in more chords and a hand further in, so that its edge never shows)
  const curve = (t, out = 0) => { const a = Math.PI * t, crown = (half * 0.56 + out * 0.3); return [-(Math.cos(a) * (w - crown + out) + Math.sign(Math.round(Math.cos(a) * 1e6)) * crown * Math.min(1, Math.abs(Math.cos(a)) * 1.6)), spring + Math.sin(a) * (2 - G.inset + out)]; };
  const n = 20, edge = Array.from({ length: n + 1 }, (_, i) => curve(i / n));
  const M = parts.masonry, D = parts.dressed;
  for (const sign of [-1, 1]) {
    quad(M, c(sign * w, -1, G.face), c(sign * wide, -1, G.face), c(sign * wide, H, G.face), c(sign * w, H, G.face));
    quad(M, c(sign * wide, -1, G.face), c(sign * wide, -1, -1.2), c(sign * wide, H, -1.2), c(sign * wide, H, G.face));
    quad(D, c(sign * w, -0.2, G.face), c(sign * w, -0.2, -0.05), c(sign * w, spring, -0.05), c(sign * w, spring, G.face));
  }
  for (let i = 0; i < n; i++) {
    const [s0, u0] = edge[i], [s1, u1] = edge[i + 1];
    quad(M, c(s0, u0, G.face), c(s1, u1, G.face), c(s1, H, G.face), c(s0, H, G.face));
    quad(D, c(s0, u0, G.face), c(s1, u1, G.face), c(s1, u1, -0.05), c(s0, u0, -0.05));
  }
  // (closing what lies between this edge and the lining's)
  for (const sign of [-1, 1]) {
    quad(D, c(sign * w, -0.2, -0.05), c(sign * half, -0.2, -0.05), c(sign * half, height, -0.05), c(sign * w, height, -0.05));
  }
  for (let i = 0; i < n; i++) { const [s0, u0] = edge[i], [s1, u1] = edge[i + 1]; quad(D, c(s0, u0, -0.05), c(s1, u1, -0.05), c(s1, height + 0.05, -0.05), c(s0, height + 0.05, -0.05)); }
  // the ring's stones: proud of the face, a joint between them, the keystone a little longer
  const front = G.face + G.proud, stone = (q) => {
    quad(D, ...q.map(([s, u]) => c(s, u, front)));
    for (let k = 0; k < 4; k++) { const [a, b] = [q[k], q[(k + 1) % 4]]; quad(D, c(a[0], a[1], front), c(b[0], b[1], front), c(b[0], b[1], G.face - 0.02), c(a[0], a[1], G.face - 0.02)); }
  };
  for (let k = 0; k < G.stones; k++) {
    const t0 = k / G.stones + 0.0025, t1 = (k + 1) / G.stones - 0.0025, out = G.ring + (k === (G.stones - 1) / 2 ? 0.16 : 0);
    stone([curve(t0), curve(t1), curve(t1, out), curve(t0, out)]);
  }
  for (const sign of [-1, 1]) for (let u = -0.1, k = 0; u < spring - 0.05; k++) {
    const u1 = Math.min(spring, u + 0.56), long = k % 2 ? G.ring + 0.2 : G.ring - 0.1;
    stone([[sign * w, u + 0.012], [sign * (w + long), u + 0.012], [sign * (w + long), u1 - 0.012], [sign * w, u1 - 0.012]]); u = u1;
  }
  box(D, p, 0, H, wide + 0.14, 0.28, -dir * (G.face - 0.35), 1.0);
  for (let i = 0; i < 6; i++) {
    const s0 = -half + half * i / 3, s1 = s0 + half / 3, a = groundAt(p, s0) - p.y + 0.3, b = groundAt(p, s1) - p.y + 0.3;
    if (a > H || b > H) quad(M, at(p, s0, H), at(p, s1, H), at(p, s1, Math.max(b, H)), at(p, s0, Math.max(a, H)));
  }
}

// The meadow over a gallery's roof between cross-sections a and b: from the coping's inner edge on the valley side,
// rising gently across the roof and on up the slope GALLERY.uphill metres past the hillside wall, lying on the ground
// wherever that is higher (a little over it: the terrain's own triangles end at the cut). Its quads go to the piece of
// `cover` they start in, one per terrain chunk (GALLERY.chunk nodes square, as data/swissimage/index.json's), so that
// each takes that chunk's image.
function coverHeight(p, side, half, valley) {
  const out = valley * side; // (metres towards the valley: half + wall at the coping, negative uphill)
  const roofTop = GALLERY.top - 0.12 + (half + GALLERY.wall - out) * 0.06;
  return Math.max(roofTop, groundAt(p, side) - p.y + GALLERY.cover);
}
function galleryCover(cover, a, b, half, valley) {
  const sides = [half + GALLERY.wall, -half, -half - GALLERY.uphill].map((o) => o * valley);
  const span = GALLERY.chunk * TERRAIN.cell, key = `${Math.floor((a.x - TERRAIN.minX) / span)}/${Math.floor((a.z - TERRAIN.minZ) / span)}`;
  if (!cover[key]) cover[key] = [];
  for (let i = 0; i + 1 < sides.length; i++) {
    // (wound to face up, whichever side the valley lies: the terrain's material draws front faces only)
    const [s0, s1] = valley > 0 ? [sides[i], sides[i + 1]] : [sides[i + 1], sides[i]];
    quad(cover[key], at(a, s0, coverHeight(a, s0, half, valley)), at(b, s0, coverHeight(b, s0, half, valley)),
      at(b, s1, coverHeight(b, s1, half, valley)), at(a, s1, coverHeight(a, s1, half, valley)));
  }
}

// A gallery's valley wall over one open run: bays of GALLERY.bay metres, each a post and a window (sill, dark glass,
// a mullion) under the lintel, the wall's outer face down to the ground below the road, the coping along its top, and
// at the run's two ends the wall's and the roof's end faces up to the meadow.
function addGalleryWall(parts, profile, half, run) {
  const G = GALLERY, out = parts.galleryWall, glass = parts.galleryGlass;
  const valley = galleryValley(profile), valleyAt = () => valley;
  // The foot's level over the road (footY): the path along the wall where it is benched (js/path-bench.js), else the
  // terrain at the cut's outer edge, never over the road; smoothed along the wall over ±8 m (the 8 m grid's bumps)
  const edge = half + 0.1 + GALLERY_FOOT, raw = [];
  for (let s = run.from; s <= run.to + 2; s += 2) {
    const p = profile.at(Math.min(s, run.to)), x = p.x - p.dz * valley * (half + 3.5), z = p.z + p.dx * valley * (half + 3.5);
    const bench = PATH_BENCHES.heightAt(x, z, 2);
    raw.push(Math.min(0, (bench === bench ? bench - 0.05 : groundAt(p, valley * edge)) - p.y));
  }
  const footY = (p) => {
    const k = (p.s - run.from) / 2;
    let sum = 0, n = 0;
    for (let i = Math.max(0, Math.round(k) - 4); i <= Math.min(raw.length - 1, Math.round(k) + 4); i++) { sum += raw[i]; n++; }
    return sum / n + 0.03;
  };
  const length = run.to - run.from, n = Math.max(1, Math.round(length / G.bay)), bay = length / n;
  // A strip of the wall between s0 and s1 from up0 to up1, on the inner face, the outer face, or both
  const face = (s0, s1, up0, up1, inner = true, outer = true) => {
    const a = profile.at(s0), b = profile.at(s1), v = valleyAt(a);
    const lo = (p, up) => (up === 'ground' ? Math.min(0, footY(p) - 0.4) : up);
    if (inner) quad(out, at(a, v * half, Math.max(0, lo(a, up0))), at(b, v * half, Math.max(0, lo(b, up0))), at(b, v * half, up1), at(a, v * half, up1));
    if (outer) quad(out, at(a, v * (half + G.wall), lo(a, up0)), at(b, v * (half + G.wall), lo(b, up0)), at(b, v * (half + G.wall), up1), at(a, v * (half + G.wall), up1));
  };
  // A level face across the wall's thickness (a sill's top or a lintel's underside) and an upright one (a jamb)
  const across = (s0, s1, up) => {
    const a = profile.at(s0), b = profile.at(s1), v = valleyAt(a);
    quad(out, at(a, v * half, up), at(b, v * half, up), at(b, v * (half + G.wall), up), at(a, v * (half + G.wall), up));
  };
  const jamb = (s, up0, up1) => {
    const p = profile.at(s), v = valleyAt(p);
    quad(out, at(p, v * half, up0), at(p, v * (half + G.wall), up0), at(p, v * (half + G.wall), up1), at(p, v * half, up1));
  };
  for (let k = 0; k < n; k++) {
    const s0 = run.from + k * bay, s1 = s0 + bay, w0 = s0 + G.post / 2, w1 = s1 - G.post / 2, mid = (s0 + s1) / 2;
    face(s0, s1, 'ground', G.sill); // (below the windows: the inner face from the road up)
    face(s0, s1, G.head, G.roof, true, false);
    face(s0, s1, G.head, G.top - G.coping, false, true);
    face(s0, w0, G.sill, G.head); face(w1, s1, G.sill, G.head); // (the posts' halves)
    across(w0, w1, G.sill); across(w0, w1, G.head);
    jamb(w0, G.sill, G.head); jamb(w1, G.sill, G.head);
    // the mullion, and the glass a little in from the outer face (seen from inside, the mullion's shadow is all one misses)
    const m0 = profile.at(mid - G.mullion / 2), m1 = profile.at(mid + G.mullion / 2), v = valleyAt(m0), f = v * (half + G.wall * 0.8);
    quad(out, at(m0, f, G.sill), at(m1, f, G.sill), at(m1, f, G.head), at(m0, f, G.head)); // (one face, outside the glass)
    const a = profile.at(w0), b = profile.at(w1), g = v * (half + G.wall * 0.62);
    quad(glass, at(a, g, G.sill), at(b, g, G.sill), at(b, g, G.head), at(a, g, G.head));
  }
  // the coping: standing out from the outer face, its top over the wall and its underside; and the meadow over the roof
  const steps = Math.max(1, Math.ceil(length / 4));
  for (let i = 0; i < steps; i++) {
    const a = profile.at(run.from + length * i / steps), b = profile.at(run.from + length * (i + 1) / steps), v = valleyAt(a);
    const o = v * (half + G.wall + G.copingDepth - 0.15), inner = v * (half - 0.05);
    quad(out, at(a, inner, G.top), at(b, inner, G.top), at(b, o, G.top), at(a, o, G.top));
    quad(out, at(a, o, G.top - G.coping), at(b, o, G.top - G.coping), at(b, o, G.top), at(a, o, G.top));
    quad(out, at(a, v * (half + G.wall), G.top - G.coping), at(b, v * (half + G.wall), G.top - G.coping), at(b, o, G.top - G.coping), at(a, o, G.top - G.coping));
    quad(out, at(a, inner, G.top), at(b, inner, G.top), at(b, inner, G.top - 0.35), at(a, inner, G.top - 0.35));
    galleryCover(parts.cover, a, b, half, v);
    // the foot: grass from the wall level out to under the path along it, then down (or up) to the terrain's cut edge
    const outs = [half + G.wall - 0.05, half + 4.6, edge];
    const y = (p, o) => (o < edge ? footY(p) : groundAt(p, v * edge) - p.y + 0.02);
    for (let k = 0; k + 1 < outs.length; k++) {
      quad(parts.galleryFoot, at(a, v * outs[k], y(a, outs[k])), at(b, v * outs[k], y(b, outs[k])), at(b, v * outs[k + 1], y(b, outs[k + 1])), at(a, v * outs[k + 1], y(a, outs[k + 1])));
    }
  }
  // the two ends: the roof's section from its underside up to the meadow, and the wall's end
  for (const s of [run.from, run.to]) {
    const p = profile.at(s), v = valleyAt(p);
    const sides = [half + G.wall, -half].map((o) => o * v);
    for (let i = 0; i + 1 < sides.length; i++) {
      quad(out, at(p, sides[i], G.roof), at(p, sides[i + 1], G.roof), at(p, sides[i + 1], coverHeight(p, sides[i + 1], half, v)), at(p, sides[i], coverHeight(p, sides[i], half, v)));
    }
    quad(out, at(p, v * half, Math.min(0, footY(p) - 0.4)), at(p, v * (half + G.wall), Math.min(0, footY(p) - 0.4)),
      at(p, v * (half + G.wall), G.roof), at(p, v * half, G.roof));
  }
}

// The stretches of a road tunnel's open runs that take a box (see BOX), as [{ from, to }]
function boxRuns(profile, runs) {
  const half = profile.width / 2, out = [];
  for (const r of runs) {
    let from = null;
    const n = Math.max(1, Math.ceil((r.to - r.from) / 2));
    for (let i = 0; i <= n; i++) {
      const s = r.from + (r.to - r.from) * i / n, p = profile.at(s);
      const deep = [-half - BOX.margin, 0, half + BOX.margin].every((side) => groundAt(p, side) - p.y >= BOX.minCover);
      if (deep && from === null) from = s;
      if ((!deep || i === n) && from !== null) {
        const to = deep ? s : r.from + (r.to - r.from) * (i - 1) / n;
        if (out.length && from - out.at(-1).to < BOX.merge) out.at(-1).to = to;
        else out.push({ from, to });
        from = null;
      }
    }
  }
  return out.filter((b) => b.to - b.from >= BOX.minLength);
}
// The meadow over a box between cross-sections a and b, across the cut from wall to wall and a little over its edges,
// at the slab's top or on the ground where that is higher (faced up: the terrain's material draws front faces only)
function boxCover(cover, a, b, half) {
  const sides = [half + BOX.margin, 0, -half - BOX.margin];
  const span = GALLERY.chunk * TERRAIN.cell, key = `${Math.floor((a.x - TERRAIN.minX) / span)}/${Math.floor((a.z - TERRAIN.minZ) / span)}`;
  if (!cover[key]) cover[key] = [];
  const y = (p, side) => Math.max(BOX.clear + BOX.slab, groundAt(p, side) - p.y + 0.12);
  for (let i = 0; i + 1 < sides.length; i++) {
    const s0 = sides[i], s1 = sides[i + 1];
    quad(cover[key], at(a, s0, y(a, s0)), at(b, s0, y(b, s0)), at(b, s1, y(b, s1)), at(a, s1, y(a, s1)));
  }
}

function addTunnel(parts, profile, railway) {
  const bore = railway ? RAIL_BORE : ROAD_BORE, gallery = !railway && isGallery(profile.name);
  const half = profile.width / 2, height = bore.roof;
  const floorUp = railway ? ROAD_TOP / 2 : ROAD_TOP - 0.02;
  const runs = tunnelOpenRuns(profile);
  const boxes = railway || gallery ? [] : boxRuns(profile, runs);
  const inBox = (s) => boxes.some((r) => s >= r.from && s <= r.to);
  const isOpen = (s) => runs.some((r) => s >= r.from && s <= r.to) && !inBox(s);
  const inCliff = (s) => !!profile.cliff && ((profile.cliff[0] && s < CLIFF_REACH) || (profile.cliff[1] && s > profile.length - CLIFF_REACH));
  const arch = archSection(half, height), boxArch = [[half, 0], [half, BOX.clear]];
  // The mouths: where a bore begins or ends, at the tunnel's own end or at the end of an open cut
  const mouths = [];
  if (!isOpen(0.01)) mouths.push([0, 1]);
  if (!isOpen(profile.length - 0.01)) mouths.push([profile.length, -1]);
  for (const r of runs) {
    if (r.to < profile.length && !inBox(r.to - 0.01)) mouths.push([r.to, 1]);
    if (r.from > 0 && !inBox(r.from + 0.01)) mouths.push([r.from, -1]);
  }
  // (a box's ends, where it meets the open cut: mouths of its own height)
  const boxMouths = [];
  for (const b of boxes) {
    if (isOpen(b.from - 0.5)) boxMouths.push([b.from, 1]);
    if (isOpen(b.to + 0.5)) boxMouths.push([b.to, -1]);
  }
  mouths.push(...boxMouths);
  const toMouth = (s) => mouths.reduce((best, [m]) => Math.min(best, Math.abs(s - m)), Infinity);
  // (on to a station underground, whose hall js/parsenn-rooms.js builds: its first FUNICULAR_HALL m)
  const lined = (s) => (profile.stationStart ? s > FUNICULAR_HALL.start : profile.stationEnd && s < profile.length - FUNICULAR_HALL.end);
  // The cross-sections: every 2 m along an open cut (its walls follow the ground), every 8 m in the bore
  const stops = new Set([0, profile.length, ...profile.cumulative]);
  for (const r of [...runs, ...boxes]) { stops.add(r.from); stops.add(r.to); }
  for (let s = 0; s < profile.length; s += isOpen(s) ? 2 : 8) stops.add(s);
  const list = [...stops].sort((a, b) => a - b).filter((s, i, all) => i === 0 || s - all[i - 1] > 0.05);
  const floor = railway ? parts.railFloor : parts.roadFloor, lining = railway ? parts.railLining : parts.roadLining;
  for (let i = 0; i + 1 < list.length; i++) {
    const s0 = list[i], s1 = list[i + 1], open = isOpen((s0 + s1) / 2);
    const a = profile.at(s0), b = profile.at(s1);
    if (open) {
      quad(railway ? parts.ballastOut : parts.asphaltOut, at(a, -half, floorUp), at(a, half, floorUp), at(b, half, floorUp), at(b, -half, floorUp));
      // (a gallery: which side is the valley's, the lower ground a few metres out)
      const valley = gallery ? galleryValley(profile) : 0;
      for (const side of [-half, half]) {
        let topA = groundAt(a, side) - a.y + 0.15, topB = groundAt(b, side) - b.y + 0.15;
        if (gallery) {
          if (Math.sign(side) === valley) continue; // (the valley wall: addGalleryWall)
          topA = Math.max(topA, GALLERY.roof); topB = Math.max(topB, GALLERY.roof);
        }
        if (inCliff(s0)) {
          const low = (top) => (top < 0 ? top - 0.65 : 0);
          const o = side * (1 + 0.12 / half), A = s0 === 0 ? ahead(a, -0.32) : a, B = s1 === profile.length ? ahead(b, 0.32) : b;
          rock(parts.cover, at(A, o, low(topA)), at(B, o, low(topB)), at(B, o, Math.max(topB, 0)), at(A, o, Math.max(topA, 0)));
          continue;
        }
        if (topA <= 0 && topB <= 0) continue;
        quad(railway ? parts.masonry : parts.concrete, at(a, side, 0), at(b, side, 0), at(b, side, Math.max(topB, 0)), at(a, side, Math.max(topA, 0)));
      }
    } else {
      const ma = toMouth(s0), mb = toMouth(s1), boxed = inBox((s0 + s1) / 2), section = boxed ? boxArch : arch;
      boreStrip(floor, a, b, -half, floorUp, half, floorUp, ma, mb);
      for (const sign of [-1, 1]) for (let k = 0; k + 1 < section.length; k++) {
        boreStrip(lining, a, b, sign * section[k][0], section[k][1], sign * section[k + 1][0], section[k + 1][1], ma, mb);
      }
      const crown = section.at(-1);
      boreStrip(lining, a, b, -crown[0], crown[1], crown[0], crown[1], ma, mb);
      if (boxed) boxCover(parts.cover, a, b, half);
    }
    if (gallery && open) {
      quad(parts.concrete, at(a, -half, GALLERY.roof), at(a, half, GALLERY.roof), at(b, half, GALLERY.roof), at(b, -half, GALLERY.roof));
    }
    if (railway && open) {
      for (const offset of [-0.5, 0.5]) quad(parts.steel,
        at(a, offset - 0.055, 0.14), at(a, offset + 0.055, 0.14), at(b, offset + 0.055, 0.14), at(b, offset - 0.055, 0.14));
    }
  }
  if (gallery) for (const r of runs) addGalleryWall(parts, profile, half, r);
  if (!railway) {
    for (let s = DASH.first; s < profile.length - DASH.first; s += DASH.period) {
      if (!isOpen(s) || !isOpen(s + DASH.length)) continue;
      const a = profile.at(s), b = profile.at(s + DASH.length);
      quad(parts.marking, at(a, -0.06, floorUp + 0.02), at(a, 0.06, floorUp + 0.02), at(b, 0.06, floorUp + 0.02), at(b, -0.06, floorUp + 0.02));
    }
    for (let s = SOS_FIRST; s < profile.length; s += bore.sos) {
      if (!isOpen(s) && toMouth(s) > 5) addNiche(parts.signs, profile.at(s), half);
    }
  }
  for (const [s, dir] of mouths) {
    const boxed = boxMouths.some(([m]) => m === s);
    if (railway && !inCliff(s)) addPortal(parts, profile.at(s), half, height, dir, arch);
    else addMouth(parts, profile.at(s), half, boxed ? BOX.clear : height, dir, boxed ? boxArch : arch, inCliff(s));
  }
  if (profile.cliff?.[0]) cliffFoot(parts, ahead(profile.at(0), -0.32), half);
  if (profile.cliff?.[1]) cliffFoot(parts, ahead(profile.at(profile.length), 0.32), half);
}

// A funicular's tunnel (js/funicular-track.js, js/terrain.js funicularTunnelParts): enclosed from portal to portal, the
// track itself js/bergbahnen.js' outside. At each portal (not at a station underground) the mouth with its head wall up
// to the slope, the retaining walls of the cut before it, and the lit bore FUNICULAR_REACH metres in (beyond that nobody looks in; the
// machinist's camera rides in js/missions-parsenn.js' own tube). Where the mountain is too thin for a bore, a cut-and-cover
// gallery: the terrain is cut (js/terrain.js), the concrete box's walls rise to the ground or the roof, its lid follows
// the slope.
const FUNICULAR_REACH = 40, FUNICULAR_HALL = { start: 27.6, end: 21.2 };
function addFunicularTunnel(parts, profile) {
  const t = funicularTunnelParts(profile);
  if (!t) return;
  const half = profile.width / 2, height = RAIL_BORE.roof, floorUp = 0, arch = archSection(half, height);
  const mouths = [];
  if (!profile.stationStart) mouths.push([t.from, 1]);
  if (!profile.stationEnd) mouths.push([t.to, -1]);
  const toMouth = (s) => mouths.reduce((best, [m]) => Math.min(best, Math.abs(s - m)), Infinity);
  // (on to a station underground, whose hall js/parsenn-rooms.js builds: its first FUNICULAR_HALL m)
  const lined = (s) => (profile.stationStart ? s > FUNICULAR_HALL.start : profile.stationEnd && s < profile.length - FUNICULAR_HALL.end);
  const inGallery = (s) => t.galleries.some((r) => s >= r.from && s <= r.to);
  const stops = new Set([t.from, t.to]);
  if (profile.stationStart) stops.add(FUNICULAR_HALL.start);
  if (profile.stationEnd) stops.add(profile.length - FUNICULAR_HALL.end);
  for (const r of t.galleries) { stops.add(r.from); stops.add(r.to); }
  for (let s = t.from; s < t.to; s += 2) stops.add(s);
  const list = [...stops].filter((s) => s >= t.from && s <= t.to).sort((a, b) => a - b).filter((s, i, all) => i === 0 || s - all[i - 1] > 0.05);
  const shell = half + 0.15, lid = half + 0.35;
  for (let i = 0; i + 1 < list.length; i++) {
    const s0 = list[i], s1 = list[i + 1], mid = (s0 + s1) / 2;
    const a = profile.at(s0), b = profile.at(s1);
    if (toMouth(mid) <= FUNICULAR_REACH || lined(mid)) {
      const ma = Math.min(FUNICULAR_REACH, toMouth(s0)), mb = Math.min(FUNICULAR_REACH, toMouth(s1));
      boreStrip(parts.railFloor, a, b, -half, floorUp, half, floorUp, ma, mb);
      for (const sign of [-1, 1]) for (let k = 0; k + 1 < arch.length; k++) boreStrip(parts.railLining, a, b, sign * arch[k][0], arch[k][1], sign * arch[k + 1][0], arch[k + 1][1], ma, mb);
      const crown = arch.at(-1);
      boreStrip(parts.railLining, a, b, -crown[0], crown[1], crown[0], crown[1], ma, mb);
    }
    if (inGallery(mid)) {
      // the box: its outer walls up to the ground (or the roof and its slab), the lid across following the slope
      const top = (p, side) => Math.max(height + 0.6, groundAt(p, side) - p.y + 0.05);
      for (const side of [-shell, shell]) quad(parts.concrete, at(a, side, -0.3), at(b, side, -0.3), at(b, side, top(b, side)), at(a, side, top(a, side)));
      quad(parts.concrete, at(a, -lid, top(a, -shell)), at(a, lid, top(a, shell)), at(b, lid, top(b, shell)), at(b, -lid, top(b, -shell)));
    }
  }
  for (const [s, dir] of mouths) {
    const p = profile.at(s);
    addMouth(parts, p, half, height, dir, arch);
    // the portal's face round it, wider and higher than the gallery's box behind (its walls and lid end inside it)
    const wing = lid + 0.5, face = Math.max(height + 1.2, ...[-shell, 0, shell].map((o) => (inGallery(s + dir) ? groundAt(p, o) - p.y + 0.35 : 0)));
    const w2 = (wing - half) / 2;
    box(parts.concrete, p, -(half + w2), -0.6, w2, face + 0.6, -dir * 0.45, 0.9);
    box(parts.concrete, p, half + w2, -0.6, w2, face + 0.6, -dir * 0.45, 0.9);
    box(parts.concrete, p, 0, height + 0.2, half, face - height - 0.2, -dir * 0.45, 0.9);
    box(parts.concrete, p, 0, face, wing + 0.15, 0.25, -dir * 0.45, 1.2); // (the coping)
  }
  // the cuts before the portals: the floor between retaining walls up to the slope (the track is js/bergbahnen.js')
  for (const r of t.approaches) {
    for (let s0 = r.from; s0 < r.to - 0.01; s0 += 2) {
      const s1 = Math.min(r.to, s0 + 2), a = profile.at(s0), b = profile.at(s1);
      quad(parts.ballastOut, at(a, -half, -0.02), at(a, half, -0.02), at(b, half, -0.02), at(b, -half, -0.02));
      for (const side of [-half, half]) {
        const topA = groundAt(a, side) - a.y + 0.15, topB = groundAt(b, side) - b.y + 0.15;
        if (topA <= 0 && topB <= 0) continue;
        quad(parts.concrete, at(a, side, -0.3), at(b, side, -0.3), at(b, side, Math.max(topB, 0)), at(a, side, Math.max(topA, 0)));
      }
    }
  }
}

export function buildTunnels(scene) {
  const group = new THREE.Group();
  group.name = 'Landwasser and RhB tunnels';
  group.userData.terrain = 'absolute';
  const parts = {};
  for (const name of Object.keys(MATERIALS)) {
    parts[name] = BORE_MESHES.has(name) ? { position: [], tunnelCoord: [] } : name === 'signs' ? { position: [], tone: [] } : [];
  }
  parts.cover = {}; // (the galleries' and the boxes' meadow, by piece: drawn as the terrain, below)
  for (const profile of getRoadTunnels()) addTunnel(parts, profile, false);
  for (const profile of getRhBTunnels()) { if (profile.id === SEEHORN_GALLERY) addSeehornGallery(parts); else addTunnel(parts, profile, true); }
  for (const profile of getFunicularTunnels()) addFunicularTunnel(parts, profile);
  for (const [key, vertices] of Object.entries(parts.cover)) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry);
    mesh.name = `tunnels gallery meadow ${key}`;
    mesh.receiveShadow = true;
    drapeLikeTerrain(mesh);
    group.add(mesh);
  }
  delete parts.cover;
  for (const [name, part] of Object.entries(parts)) {
    const vertices = part.position || part;
    if (!vertices.length) continue;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    if (part.tunnelCoord) geometry.setAttribute('tunnelCoord', new THREE.Float32BufferAttribute(part.tunnelCoord, 4));
    if (part.tone) geometry.setAttribute('tone', new THREE.Float32BufferAttribute(part.tone, 3));
    if (!part.position) geometry.computeVertexNormals(); // (the bore's unlit materials read no normals)
    const mesh = new THREE.Mesh(geometry, MATERIALS[name]);
    mesh.name = `tunnels ${name}`;
    mesh.castShadow = name === 'seehorn'; // (its columns' shadows on the track)
    mesh.receiveShadow = MATERIALS[name].isMeshStandardNodeMaterial === true;
    group.add(mesh);
  }
  scene.add(group);
  return group;
}

// (on import, before the terrain's meshes are built, as js/post-coop.js does: the ground at the galleries' feet)
lowerGalleryFeet();
lowerSeehornFoot();
layLid();
