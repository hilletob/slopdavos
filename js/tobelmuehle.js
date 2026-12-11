import * as THREE from 'three/webgpu';
import { abs, attribute, float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, nightGlow, worldNoise } from './building-kit.js';
import { TOBELMUEHLE, cornerInset, framePosts, frameSpans, glazingBays, groundOutlines, lintelAt, lintelProfile, onWall, stairAt, wall, wallFrame } from './tobelmuehle-data.js';

export { TOBELMUEHLE };

// The Turnhalle Tobelmühle rebuilt by hand (js/tobelmuehle-data.js), standing in for its swissBUILDINGS3D volume, which
// the streamed tiles drew as one white block with the town houses' windows: a box of fair-faced concrete sunk into the
// playground, a ribbon of glazing round its foot between tapered piers under the band's zig-zag, the closed band over
// it, the concrete frame of thin posts round the sports field on its roof with the steel fence between them, the head
// at its north end with its milky upper storey, the entrance and the name on the glass, the two galvanised spiral
// stairs up to the roof. The concrete's formwork joints and the glazing's mullions are the materials' (from uv: metres
// along a wall, metres up), fading out with distance. Six meshes: the concrete, the glass (the milky panes flagged by
// aHalf 1), the head's gravel roof, the red field, the trim (one vertex-coloured mesh) and the decals (one canvas
// atlas: the fence, the stairs' guards, the field's lines, the name).

excludeBuildings([TOBELMUEHLE.exclude]);
// (the player's walls on the surveyed volumes, not on OSM's outline, up to 1.1 m off them: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(TOBELMUEHLE.osm, groundOutlines());

const T = TOBELMUEHLE;
const MULLION = 2.3; // the glazing's posts along a wall

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const CONCRETE = [0.27, 0.27, 0.26];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.29, 0.285, 0.275], 0.95);
  M.field = SIMPLE_SKINS.snowRoof([0.4, 0.075, 0.045], 0.85);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, the glass lit faintly at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.concrete = SIMPLE_SKINS.plain([0.25, 0.25, 0.24], 0.9);
    M.glass = SIMPLE_SKINS.glow([0.09, 0.12, 0.12], 0.1, 0.7, [0.88, 0.94, 1.0], 0.3);
    return M;
  }
  const U = uv().x, V = uv().y;
  const fine = fade(8, 28), near = fade(20, 70);
  // Fair-faced concrete: the formwork's panels (2.5 × 1.25 m), each a shade of its own, their joints fine dark lines
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
    const pu = U.div(2.5), pv = V.div(1.25);
    const jU = abs(fract(pu).sub(0.5)).mul(2.5), jV = abs(fract(pv).sub(0.5)).mul(1.25);
    const joint = smoothstep(1.235, 1.245, jU).max(smoothstep(0.61, 0.62, jV)).mul(fine);
    const panel = hash(floor(pu).mul(17.3).add(floor(pv).mul(5.1)));
    const base = mix(vec3(0.235, 0.235, 0.225), vec3(...CONCRETE).mul(1.08), worldNoise(0.25));
    m.colorNode = base.mul(panel.mul(0.08).add(0.96)).mul(float(1).sub(joint.mul(0.28)));
    M.concrete = m;
  }
  // The glazing: dark glass between thin aluminium posts every 2.3 m, the gym lit behind it at night (most panes a faint
  // glow, a few bays bright); the milky panes of the head's upper storey (aHalf 1): pale, fluted, glowing softly
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.75 });
    const milky = step(0.5, attribute('aHalf', 'float'));
    const mu = abs(fract(U.div(MULLION)).sub(0.5)).mul(MULLION);
    const post = smoothstep(MULLION / 2 - 0.045, MULLION / 2 - 0.03, mu).mul(near.mul(0.8).add(0.2));
    const flute = smoothstep(0.42, 0.5, abs(fract(U.div(0.25)).sub(0.5))).mul(fine).mul(0.06);
    const bay = hash(floor(U.div(MULLION)).mul(13.1).add(floor(V.div(4)).mul(3.7)));
    const glassC = mix(vec3(0.05, 0.075, 0.075), vec3(0.12, 0.16, 0.16), worldNoise(0.06));
    const milkC = mix(vec3(0.42, 0.45, 0.48), vec3(0.5, 0.53, 0.56), worldNoise(0.1)).mul(float(1).sub(flute));
    let c = mix(glassC, milkC, milky);
    c = mix(c, vec3(0.13, 0.135, 0.14), post);
    m.colorNode = c;
    m.roughnessNode = mix(mix(float(0.08), float(0.5), milky), float(0.5), post);
    m.metalnessNode = mix(mix(float(0.75), float(0.05), milky), float(0.3), post);
    const lit = mix(float(0.16), float(0.75), step(0.8, bay));
    m.emissiveNode = vec3(0.88, 0.94, 1.0).mul(mix(lit, float(0.3), milky)).mul(float(1).sub(post)).mul(nightGlow());
    M.glass = m;
  }
  return M;
}

// --- The atlas: the fence, the stairs' guards, the field's lines, the name -------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  field: [0, 0, 640, 384],
  fence: [648, 0, 256, 128],
  rail: [912, 0, 112, 128],
  name: [0, 392, 512, 112]
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  // The field's lines: a handball court with its goal areas, a basketball court and a volleyball court over it in
  // yellow (the long axis along the cell)
  cell('field', (w, h) => {
    g.lineWidth = 3; g.strokeStyle = 'rgba(240, 240, 235, 0.95)';
    g.strokeRect(2, 2, w - 4, h - 4);
    g.beginPath(); g.moveTo(w / 2, 2); g.lineTo(w / 2, h - 2); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, h * 0.09, 0, Math.PI * 2); g.stroke();
    for (const side of [0, 1]) {
      const x = side ? w - 2 : 2, dir = side ? -1 : 1;
      // the goal area
      g.beginPath(); g.arc(x, h / 2, h * 0.3, -Math.PI / 2, Math.PI / 2, side === 1); g.stroke();
      // the basketball key and its three-point line
      g.strokeRect(side ? x - w * 0.13 : x, h / 2 - h * 0.1, w * 0.13, h * 0.2);
      g.beginPath(); g.arc(x + dir * w * 0.03, h / 2, h * 0.36, -Math.PI / 2, Math.PI / 2, side === 1); g.stroke();
    }
    g.strokeStyle = 'rgba(235, 200, 40, 0.9)'; g.lineWidth = 2;
    g.strokeRect(w * 0.31, h * 0.25, w * 0.38, h * 0.5);
    g.beginPath(); g.moveTo(w / 2, h * 0.25); g.lineTo(w / 2, h * 0.75); g.stroke();
  });
  // The fence in a bay of the frame: galvanised rods, a rail top and bottom, the wire mesh between (faint; its mipmaps
  // turn it into a haze from afar)
  cell('fence', (w, h) => {
    g.fillStyle = 'rgba(200, 204, 208, 0.22)';
    for (let x = 0; x < w; x += 6) g.fillRect(x, 0, 1, h);
    for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 1);
    g.fillStyle = 'rgba(178, 182, 186, 0.95)';
    for (let k = 0; k <= 7; k++) g.fillRect(Math.round((k * (w - 3)) / 7), 0, 3, h);
    g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4); g.fillRect(0, Math.round(h * 0.55), w, 2);
  });
  // A stair's guard: balusters between the stringer and the handrail
  cell('rail', (w, h) => {
    g.fillStyle = 'rgba(180, 184, 188, 0.95)';
    for (let k = 0; k < 6; k++) g.fillRect(Math.round((k + 0.4) * (w / 6)), 0, 3, h);
    g.fillRect(0, h - 10, w, 10); g.fillRect(0, h * 0.45, w, 2);
  });
  // The name on the entrance's glass, white, in two lines
  cell('name', (w, h) => {
    g.fillStyle = 'rgba(244, 244, 240, 0.95)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 44px Helvetica, Arial, sans-serif';
    g.fillText('SPORTHALLE', w / 2, h * 0.28, w - 16);
    g.fillText('TOBELMÜHLE', w / 2, h * 0.74, w - 16);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  steel: [0.42, 0.43, 0.45], tread: [0.36, 0.37, 0.38], frame: [0.14, 0.145, 0.15], door: [0.5, 0.51, 0.5],
  doorDark: [0.2, 0.21, 0.22], vent: [0.4, 0.4, 0.39]
};

/** A quad turned to face `want` ([x, y, z]): a, b, c, d round it, their uvs */
function quadFacing(B, bucket, a, b, c, d, want, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]], opts = {}) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (nx * want[0] + ny * want[1] + nz * want[2] >= 0) B.quad(bucket, a, b, c, d, uvs, opts);
  else B.quad(bucket, a, d, c, b, [uvs[0], uvs[3], uvs[2], uvs[1]], opts);
}

/** The decal of atlas cell `key` on a quad a, b, c, d (a at the cell's lower left, b lower right, d upper left) */
function decalQuad(B, key, a, b, c, d, want) {
  const [ax, ay, aw, ah] = ATLAS[key], [W, H] = ATLAS_SIZE;
  const u0 = ax / W, u1 = (ax + aw) / W, v0 = 1 - (ay + ah) / H, v1 = 1 - ay / H;
  quadFacing(B, 'decal', a, b, c, d, want, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

/** The highest ground along a stretch of a wall (sampled half a metre before it) */
function groundAlong(F, s0, s1) {
  let hi = -Infinity;
  const n = Math.max(2, Math.ceil((s1 - s0) / 1.0));
  for (let i = 0; i <= n; i++) hi = Math.max(hi, groundHeight(...onWall(F, s0 + ((s1 - s0) * i) / n, 0.5)));
  return hi;
}

/** Where the glazing of a bay starts: over the highest ground along it, never under the gym's floor (and a metre at
 *  least under the band) */
const glazingFoot = (F, s0, s1) => Math.min(T.dip - 1.0, Math.max(T.floor + 0.15, groundAlong(F, s0, s1) + 0.15));

// An outer wall: the plinth under the glazing, the glazing set back under the band, the band with its zig-zag foot, the
// piers before the glazing, and over the band the fence in the frame, the milky storey or closed concrete
function buildWall(B, w) {
  const F = wallFrame(w.a, w.b), len = F.len, R = T.recess, [i0, i1] = cornerInset(w);
  const P = (s, y, o = 0) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  const out = [F.n[0], 0, F.n[1]], down = [0, -1, 0], up = [0, 1, 0];
  const prof = lintelProfile(w);
  const feet = [];
  // the plinth and the glazing, bay by bay (s at the glass inset at the wall's ends: the panes meet round the corners)
  for (const [b0, b1] of glazingBays(w)) {
    const foot = glazingFoot(F, b0, b1);
    feet.push(foot);
    B.quad('concrete', P(b0, T.base), P(b1, T.base), P(b1, foot), P(b0, foot), [[b0, T.base], [b1, T.base], [b1, foot], [b0, foot]]);
    const g0 = b0 === 0 ? i0 : b0, g1 = b1 === len ? len - i1 : b1;
    quadFacing(B, 'concrete', P(b0, foot), P(b1, foot), P(g1, foot, -R), P(g0, foot, -R), up, [[b0, 0], [b1, 0], [g1, R], [g0, R]]);
    // the glass between the profile's knots in this bay
    const ks = prof.filter(([s]) => s > b0 + 1e-6 && s < b1 - 1e-6);
    const pts = [[b0, lintelAt(w, b0)], ...ks, [b1, lintelAt(w, b1)]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [s0, y0] = pts[i], [s1, y1] = pts[i + 1];
      const e0 = s0 === 0 ? i0 : s0, e1 = s1 === len ? len - i1 : s1;
      B.quad('glass', P(e0, foot, -R), P(e1, foot, -R), P(e1, y1, -R), P(e0, y0, -R), [[e0, foot], [e1, foot], [e1, y1], [e0, y0]]);
    }
  }
  // the band: from the profile up, its soffit back to the glass
  const top = w.upper === 'closed' ? T.head.top : T.parapet;
  for (let i = 0; i < prof.length - 1; i++) {
    const [s0, y0] = prof[i], [s1, y1] = prof[i + 1];
    if (s1 - s0 < 1e-6) continue;
    B.quad('concrete', P(s0, y0), P(s1, y1), P(s1, top), P(s0, top), [[s0, y0], [s1, y1], [s1, top], [s0, top]]);
    const e0 = s0 === 0 ? i0 : s0, e1 = s1 === len ? len - i1 : s1;
    quadFacing(B, 'concrete', P(s0, y0), P(s1, y1), P(e1, y1, -R), P(e0, y0, -R), down, [[s0, 0], [s1, 0], [e1, R], [e0, R]]);
  }
  // the piers: tapered, from under the ground up to the band's foot over them
  w.piers.forEach((s, i) => {
    const y1 = T.dip, y0 = Math.min(feet[i], feet[i + 1]) - 1.2;
    const { top: ht, foot: hf, out: o1 } = T.pier, o0 = -R;
    const pv = (a, b, y) => P(a, y, b);
    quadFacing(B, 'concrete', pv(s - hf, o1, y0), pv(s + hf, o1, y0), pv(s + ht, o1, y1), pv(s - ht, o1, y1), out, [[s - hf, y0], [s + hf, y0], [s + ht, y1], [s - ht, y1]]);
    const side = (h0, h1, sgn) => quadFacing(B, 'concrete', pv(s + sgn * h0, o0, y0), pv(s + sgn * h0, o1, y0), pv(s + sgn * h1, o1, y1), pv(s + sgn * h1, o0, y1),
      [F.u[0] * sgn, 0, F.u[1] * sgn], [[0, y0], [o1 - o0, y0], [o1 - o0, y1], [0, y1]]);
    side(hf, ht, -1); side(hf, ht, 1);
  });
  if (w.upper === 'fence') buildFrame(B, w, F);
  else if (w.upper === 'milk') buildMilkStorey(B, w, F);
}

// The frame round the field over a side: the parapet's inner face and cap, the posts, the beam, the fence between
function buildFrame(B, w, F) {
  const len = F.len, p = T.post, th = 0.3;
  const P = (s, y, o = 0) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  const inward = [-F.n[0], 0, -F.n[1]];
  // the parapet over the field: its inner face and its cap (between the posts the fence stands on it)
  quadFacing(B, 'concrete', P(0, T.hall.top, -th), P(len, T.hall.top, -th), P(len, T.parapet, -th), P(0, T.parapet, -th), inward,
    [[0, T.hall.top], [len, T.hall.top], [len, T.parapet], [0, T.parapet]]);
  quadFacing(B, 'concrete', P(0, T.parapet), P(len, T.parapet), P(len, T.parapet, -th), P(0, T.parapet, -th), [0, 1, 0], [[0, 0], [len, 0], [len, th], [0, th]]);
  for (const s of framePosts(w)) B.box('concrete', F, s, s + p, -p, 0, T.parapet, T.beam);
  // the beam (the south and the west side stop short of the corner the next side's beam covers)
  B.box('concrete', F, 0, w.id === 'east' ? len : len - p, -p, 0, T.beam, T.head.top);
  // the fence between the posts, both its faces
  const o = -p / 2;
  for (const [s0, s1] of frameSpans(w)) {
    decalQuad(B, 'fence', P(s0, T.parapet, o + 0.01), P(s1, T.parapet, o + 0.01), P(s1, T.beam, o + 0.01), P(s0, T.beam, o + 0.01), [F.n[0], 0, F.n[1]]);
    decalQuad(B, 'fence', P(s1, T.parapet, o - 0.01), P(s0, T.parapet, o - 0.01), P(s0, T.beam, o - 0.01), P(s1, T.beam, o - 0.01), inward);
  }
}

// The head's upper storey on the north front: milky panes between the frame's posts, the beam over them
function buildMilkStorey(B, w, F) {
  const len = F.len, p = T.post, r = 0.15;
  const P = (s, y, o = 0) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  for (const s of framePosts(w)) B.box('concrete', F, s, s + p, -p, 0, T.parapet, T.beam);
  B.box('concrete', F, 0, len, -p, 0, T.beam, T.head.top);
  for (const [s0, s1] of frameSpans(w)) {
    B.quad('glass', P(s0, T.parapet, -r), P(s1, T.parapet, -r), P(s1, T.beam, -r), P(s0, T.beam, -r), [[s0, T.parapet], [s1, T.parapet], [s1, T.beam], [s0, T.beam]], { half: 1 });
    quadFacing(B, 'concrete', P(s0, T.parapet), P(s1, T.parapet), P(s1, T.parapet, -r), P(s0, T.parapet, -r), [0, 1, 0], [[s0, 0], [s1, 0], [s1, r], [s0, r]]);
  }
}

// The head: its wall over the field with the door onto it, the gravel roof with a vent; the field's red surface and
// its lines
function buildRoofs(B) {
  const W = T.fieldWall, F = wallFrame(W.a, W.b), len = F.len;
  const P = (s, y, o = 0) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  B.quad('concrete', P(0, T.hall.top), P(len, T.hall.top), P(len, T.head.top), P(0, T.head.top), [[0, T.hall.top], [len, T.hall.top], [len, T.head.top], [0, T.head.top]]);
  const m = len / 2 + W.door.s, d = W.door;
  B.box('trim', F, m - d.half - 0.08, m + d.half + 0.08, 0, 0.05, T.hall.top, T.hall.top + d.h + 0.08, C.frame);
  B.box('trim', F, m - d.half, m + d.half, 0.05, 0.08, T.hall.top, T.hall.top + d.h, C.doorDark);
  flatRoof(B, T.head.ring, T.head.top);
  // a vent on the head's roof (the aerial view)
  B.box('trim', F, len / 2 - 0.4, len / 2 + 0.4, -4.6, -3.8, T.head.top, T.head.top + 0.9, C.vent);
  flatRoof(B, T.hall.ring, T.hall.top, { bucket: 'field' });
  // the lines: the court's long axis along the hall
  const [sw, se, , nw] = T.hall.ring; // (south-west, south-east, north-east, north-west)
  const L = Math.hypot(nw[0] - sw[0], nw[1] - sw[1]), A = Math.hypot(se[0] - sw[0], se[1] - sw[1]);
  const at = (l, a) => {
    const fl = l / L, fa = a / A;
    const x = sw[0] + (nw[0] - sw[0]) * fl + (se[0] - sw[0]) * fa, z = sw[1] + (nw[1] - sw[1]) * fl + (se[1] - sw[1]) * fa;
    return [x, T.hall.top + 0.02, z];
  };
  const { inLong: il, inAcross: ia } = T.field;
  decalQuad(B, 'field', at(il, ia), at(L - il, ia), at(L - il, A - ia), at(il, A - ia), [0, 1, 0]);
}

// The entrance in the north front: a double door in a frame in the glazing, the name on the glass beside it
function buildEntrance(B) {
  const w = wall('north'), F = w.F, E = T.entrance, N = T.name, R = T.recess;
  const foot = glazingFoot(F, ...glazingBays(w).find(([b0, b1]) => E.s0 >= b0 && E.s1 <= b1));
  const m = (E.s0 + E.s1) / 2;
  B.box('trim', F, E.s0 - 0.08, E.s1 + 0.08, -R, -R + 0.06, foot, foot + E.h + 0.08, C.frame);
  B.box('trim', F, E.s0, m - 0.02, -R + 0.06, -R + 0.09, foot, foot + E.h, C.door);
  B.box('trim', F, m + 0.02, E.s1, -R + 0.06, -R + 0.09, foot, foot + E.h, C.door);
  B.box('trim', F, E.s0 - 0.3, E.s1 + 0.3, 0, 0.9, foot - 0.4, foot, C.frame.map((c) => c * 2)); // (the step)
  B.decal(F, N.s0, N.s1, -R + 0.02, foot + N.y0, foot + N.y1, 'name');
}

// A spiral stair: the column, the treads round it, the guard (a decal on both sides) and the handrail, the landing at
// the top against the parapet. Returns its collider's measures.
function buildStair(B, st) {
  const S = T.stair, { x: cx, z: cz, F } = stairAt(st);
  const y0 = groundHeight(cx, cz), top = T.parapet;
  const n = Math.max(8, Math.round((top - y0) / S.rise)), rise = (top - y0) / n, da = (Math.PI * 2) / S.perTurn;
  // the last tread points at the wall (towards −n), the first lies n − 1 steps before it, turning anticlockwise up
  const aEnd = Math.atan2(-F.n[1], -F.n[0]);
  const pt = (a, r, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
  // the column (eight sides)
  for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2, am = (a0 + a1) / 2;
    quadFacing(B, 'trim', pt(a0, S.column, y0 - 0.5), pt(a1, S.column, y0 - 0.5), pt(a1, S.column, top + 1.1), pt(a0, S.column, top + 1.1), [Math.cos(am), 0, Math.sin(am)],
      undefined, { colour: C.steel });
  }
  for (let i = 0; i < n; i++) {
    const a0 = aEnd - (n - 1 - i) * da - da / 2, a1 = a0 + da, y = y0 + (i + 1) * rise;
    // the tread (a wedge of grating), its top and underside
    quadFacing(B, 'trim', pt(a0, S.column, y), pt(a0, S.r, y), pt(a1, S.r, y), pt(a1, S.column, y), [0, 1, 0], undefined, { colour: C.tread });
    quadFacing(B, 'trim', pt(a0, S.column, y - 0.05), pt(a0, S.r, y - 0.05), pt(a1, S.r, y - 0.05), pt(a1, S.column, y - 0.05), [0, -1, 0], undefined, { colour: C.tread });
    // the guard from this tread to the next, out at its edge: the decal both ways, the handrail over it
    const yA = y, yB = y + rise, am = (a0 + a1) / 2, o = [Math.cos(am), 0, Math.sin(am)];
    const gA = pt(a0, S.r, yA - 0.1), gB = pt(a1, S.r, yB - 0.1), hA = pt(a0, S.r, yA + S.rail), hB = pt(a1, S.r, yB + S.rail);
    decalQuad(B, 'rail', gA, gB, hB, hA, o);
    decalQuad(B, 'rail', gB, gA, hA, hB, [-o[0], 0, -o[2]]);
    const hA2 = pt(a0, S.r, yA + S.rail + 0.05), hB2 = pt(a1, S.r, yB + S.rail + 0.05);
    quadFacing(B, 'trim', hA, hB, hB2, hA2, o, undefined, { colour: C.steel });
    quadFacing(B, 'trim', hB, hA, hA2, hB2, [-o[0], 0, -o[2]], undefined, { colour: C.steel });
  }
  // the landing from the last tread to the parapet
  B.box('trim', F, st.s - 0.6, st.s + 0.6, 0, st.out, top - 0.06, top, C.tread);
  for (const s of [st.s - 0.6, st.s + 0.6]) B.box('trim', F, s - 0.025, s + 0.025, 0.3, st.out, top, top + S.rail, C.steel);
  return { F, s0: st.s - S.r, s1: st.s + S.r, o0: st.out - S.r, o1: st.out + S.r, y0, y1: top };
}

/** A thin oriented box collider in a wall's frame (s along it, o out of it), at world heights */
function collider({ F, s0, s1, o0, o1, y0, y1 }) {
  const [cx, cz] = onWall(F, (s0 + s1) / 2, (o0 + o1) / 2), hx = (s1 - s0) / 2, hz = (o1 - o0) / 2;
  const cs = F.u[0], sn = -F.u[1]; // (the box's long axis in the world: (cs, −sn), js/buildings.js)
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}

/**
 * Builds the Turnhalle Tobelmühle into `scene`. Returns { group, colliders }: the piers standing out of the walls and
 * the two spiral stairs (the walls are the registered outlines', js/landmarks.js), at world heights (baseY set, so
 * liftColliders leaves them be).
 */
export function buildTobelmuehle(scene) {
  const root = new THREE.Group();
  root.name = 'Turnhalle Tobelmühle';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'glass', name: 'Turnhalle Tobelmühle' }), M = materials();
  for (const w of T.walls) buildWall(B, w);
  buildRoofs(B);
  buildEntrance(B);
  const colliders = [];
  for (const w of T.walls) {
    const F = wallFrame(w.a, w.b);
    for (const s of w.piers) colliders.push(collider({ F, s0: s - T.pier.top, s1: s + T.pier.top, o0: 0, o1: T.pier.out, y0: groundHeight(...onWall(F, s, 0.5)), y1: T.dip }));
  }
  for (const st of T.stairs) colliders.push(collider(buildStair(B, st)));
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return { group: root, colliders };
}
