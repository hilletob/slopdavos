import * as THREE from 'three/webgpu';
import { abs, attribute, float, floor, fract, hash, mix, normalWorldGeometry, normalize, sign, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { LIFT_COVERS } from './lift-sites.js';
import { isBare } from './oberhoefji-photo.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, rectMask, twoTones, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import { ROOF_KINDS, surveyedRoof } from './village-roofs.js';

// The engine of the quarters rebuilt by hand house by house from swissBUILDINGS3D (js/bedraweg.js and the thirty-five
// like it: each a thin module of its name, its data module js/<quarter>-data.js and a few options). Each house's surveyed
// volumes and its pitched roofs as the survey has them (dark, brown, red or grey slabs, a soffit and a fascia board along
// their edges), the walls the survey leaves open where a higher roof stands over a lower one, its render's colour, dark
// logs or larch on the chalets' upper storeys and gables, dark boards over the stables' rendered feet, windows drawn by the
// walls' material from their uv (metres along the wall from its middle, the house's storeys up a nominal grid) with the
// shutters of their house or the dark frames of today, a single row of them on the stables and garages, balconies storey
// by storey where the wall stands high enough over the slope (their parapets one panel of upright boards, bars or glass
// drawn by the walls' material, no rods), stacks of balconies, paved terraces, eaves slabs round the flat roofs, doors,
// garage, hay and barn doors, chimneys, glazed corners, the yurts' canvas cones (a part's `cone`) and names on the walls
// (a house's `letters`, from the quarter's atlas). One merged mesh per material for all of them: the walls (their colours
// as vertex colours), the dark, the brown, the red and the slate roofs, the trim (vertex colours), the glass, the names.
// The villages outside Davos (js/village-data.js: a data module with `SPLAYED`) bring their walls as the survey has them
// (a house's `faces`: each with the line of its top and its foot), roofs in their own colour (a roof's `colour`,
// js/village-roofs.js), the Albula valley's small windows splayed out to the wall like a funnel (shutters' kind 6) with
// sgraffito round them, between the storeys and on the corners (kind 7), round-arched portals and roofs on posts.
// The town has many such quarters and the phone must cope: a quarter keeps under 18,000 triangles, the bays of a wall
// whose windows start and end on the same storeys drawn as one piece, the plinth one quad where the ground runs straight,
// the trim's boxes only with the faces that are seen; on the phone every material is one of SIMPLE_SKINS' (but the
// trim of the quarters built with `nodeTrim`, a stock material of the same look, and the names' decal).

// (the quarters' materials are the same but for a quarter's own storey, bay and window: one set for all that agree, or
// each quarter in view had its own shaders to build and to refresh every frame)
const sharedMaterials = new Map();
const shared = (key, make) => {
  let M = sharedMaterials.get(key);
  if (!M) {
    sharedMaterials.set(key, (M = make()));
    for (const m of Object.values(M)) m.userData.shared = true; // (js/residential-buildings.js: never disposed with a cell)
  }
  return M;
};

/**
 * A quarter's houses: registers their outlines (the player's walls, js/landmarks.js) and takes their surveyed batches out
 * of the streamed tiles (js/swissbuildings3d.js) at once, as the quarter's module is imported, and returns its builder.
 * `D` the quarter's data module (js/<quarter>-data.js: HOUSES, BURIED, STOREY, BAY, WIN and its geometry helpers);
 * `name` the group's and its meshes' name; `nodeTrim` the trim a stock MeshStandardNodeMaterial instead of
 * SIMPLE_SKINS.plain (the quarters built so before); `atlas` the names' canvas atlas: { cells, size, paint({ g, cell }),
 * onPhone, lazy } (its decal and the houses' `letters` on the desktop only, on the phone too with onPhone; `lazy`: the
 * canvas drawn only for a build that has one of its names on it); `hand` the houses modelled piece by piece after a photograph,
 * by their `hand`: fn(B, house, skin) draws one's walls, windows and doors itself (the engine only its roofs), or with the
 * house's `extra` what the engine's house wants besides; `barriers`: fn() → the colliders of what stands round such a house.
 * Returns { build(scene, { streamer, indices }), doorSill, outlineColliders }.
 */
export function houseGroup(D, { name, nodeTrim = false, atlas = null, hand = null, barriers = null } = {}) {
  const {
    BAY, STOREY, WIN, groundOutlines, onWall, outlineRings, outwardRing, partTop, pointInRing, roofEdges, roofY, solid, storeyOf, wallFrame, wallOut, winOf
  } = D;
  // (the lifts' covers mapped as buildings are the lifts': js/lift-stations.js)
  const HOUSES = D.HOUSES.filter((h) => !LIFT_COVERS.has(h.id)), BURIED = [...(D.BURIED || []), ...D.HOUSES.filter((h) => LIFT_COVERS.has(h.id))];
  for (const h of HOUSES) excludeBuildings(h.exclude);
  // (the player's walls on the surveyed walls at the ground, one union outline per house: js/landmarks.js)
  // (and the neighbours OpenStreetMap draws apart that a house's batch holds: their walls are the house's)
  for (const h of HOUSES) if (h.id) for (const [id, rings] of groundOutlines(h)) SURVEYED_FOOTPRINTS.set(id, rings);
  // (a building the survey has under today's ground: its batches out, no walls on its footprint, nothing drawn)
  for (const b of BURIED) { excludeBuildings(b.exclude); SURVEYED_FOOTPRINTS.set(b.id, []); }

  const S = STOREY;
  // v of a wall: nominal metres up its house's storeys' grid (a house's storey drawn as S; the ground floor's foot at 40
  // storeys); closed walls carry v − CLOSED, boards ± TIMBER (all multiples of a storey: the window grid's place stays)
  const UP = 40 * S, CLOSED = 300 * S, TIMBER = 1000 * S;
  const vOf = (house, y) => ((y - house.floor) * S) / storeyOf(house) + UP;
  // aHalf: the half length the bays are laid out on (in the house's scaled metres), + 1000 × the shutters' kind +
  // 10000 × the house's index (its lit windows of its own)
  // (a village has hundreds of houses: their index folded, or the attribute's floats would round the length away)
  const SPLAYED = !!D.SPLAYED;
  const halfCode = (hi, house, half) => half + 1000 * house.shutters + 10000 * (SPLAYED ? hi % 90 : hi);
  // (a closed slice of a wall with painted corners: the same, negative: no windows, but the corners' place)
  const closedCode = (hi, house, half) => (SPLAYED && house.shutters === 7 && half > 1.6 ? -halfCode(hi, house, half) : 0);

  // --- Materials (linear colours) ----------------------------------------------------------------------------------------
  const ROOF = [0.1, 0.096, 0.092], BROWN = [0.17, 0.085, 0.05], TILES = [0.4, 0.13, 0.065], SLATE = [0.21, 0.21, 0.2], FRAME_C = [0.6, 0.6, 0.57];
  function materials() {
    const M = { ...shared([S, BAY, WIN.lo, WIN.hi, WIN.half, nodeTrim, SPLAYED, QUALITY.simpleMaterials].join(), sharedSet) };
    // (the names on the walls: a decal of the quarter's atlas, on the desktop only unless the atlas says otherwise)
    if (atlas && !atlas.lazy && (atlas.onPhone || !QUALITY.simpleMaterials)) M.decal = decalMaterial(atlasTexture());
    return M;
  }
  function sharedSet() {
    const M = {};
    M.roof = SIMPLE_SKINS.snowRoof(ROOF, 0.85);
    M.brown = SIMPLE_SKINS.snowRoof(BROWN, 0.8);
    M.tiles = SIMPLE_SKINS.snowRoof(TILES, 0.8);
    M.slate = SIMPLE_SKINS.snowRoof(SLATE, 0.85);
    if (SPLAYED) M.surveyed = surveyedRoof();
    // (the older quarters' trim a stock material of its own: the same look as SIMPLE_SKINS.plain's white)
    M.trim = nodeTrim ? new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.02 }) : SIMPLE_SKINS.plain([1, 1, 1], 0.8, 0.02, { vertexColors: true });
    M.glass = SIMPLE_SKINS.glow([0.03, 0.036, 0.042], 0.1, 0.5, [1.0, 0.8, 0.56], 0.3);
    if (QUALITY.simpleMaterials) {
      // (the mobile profile: the houses' colours from the vertices, a window per bay and floor, lit at night)
      M.walls = SIMPLE_SKINS.windowed([1, 1, 1], S, WIN.lo / S, WIN.hi / S, 0.85, 0.3, { bay: BAY, half: WIN.half });
      M.walls.vertexColors = true;
      return M;
    }
    const fine = fade(8, 28), near = fade(40, 160), glow = nightGlow();
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, metalness: 0 });
    const U = uv().x, V = uv().y, coded = attribute('aHalf', 'float'), A = SPLAYED ? abs(coded) : coded;
    const hi = floor(A.add(0.5).div(10000)), rest = A.sub(hi.mul(10000)), kind = floor(rest.add(0.5).div(1000)), half = rest.sub(kind.mul(1000));
    const boards = step(2000, V).add(step(V, -2000));
    const bay = floor(U.div(BAY).add(0.5)), bu = U.sub(bay.mul(BAY));
    const storey = floor(V.div(S)), fv = V.sub(storey.mul(S));
    // (a window and its shutters fit in the wall)
    const fits = step(abs(bay.mul(BAY)).add(WIN.half + 0.45), half), open = SPLAYED ? fits.mul(step(0, coded)) : fits;
    // (the funnel windows: a small pane deep in the wall)
    const deep = SPLAYED ? step(5.5, kind).toVar() : null, size = (a, b) => (SPLAYED ? mix(float(a), float(b), deep) : a);
    const wHalf = size(WIN.half, 0.37), wLo = size(WIN.lo, WIN.lo + 0.2), wHi = size(WIN.hi, WIN.hi - 0.1), by = (v, d) => (SPLAYED ? v.add(d) : v + d);
    const rect = (hw, lo, hiY) => rectMask(bu, fv, hw, lo, hiY);
    // the render with a little weathering; boards: a course every 0.2 m (nominal), each a shade of its own, dark joints
    const base = attribute('color', 'vec3');
    const render = base.mul(mix(float(0.95), float(1.05), worldNoise(0.4)));
    const course = V.div(0.2).floor(), fc = fract(V.div(0.2));
    // (the joints fading out with the distance: sharp near by, a fainter line still at a hundred metres, the boards'
    // courses reading on a timber facade seen across a meadow)
    const joint = smoothstep(0.12, 0.0, fc).max(smoothstep(0.88, 1.0, fc)).mul(mix(fade(30, 130).mul(0.22), float(0.45), fine));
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
    const sunk = windowDepth({ bu, fv, open, half: wHalf, lo: wLo, hi: wHi, depth: size(0.2, 0.3), sill: { half: by(wHalf, 0.07), lo: by(wLo, -0.09), hi: wLo }, shutters });
    const win = sunk.win;
    const rail = SPLAYED ? wLo.add(wHi.sub(wLo).mul(0.62)) : WIN.lo + (WIN.hi - WIN.lo) * 0.62;
    const bars = smoothstep(0.035, 0.02, abs(sunk.u)).max(smoothstep(0.03, 0.018, abs(sunk.v.sub(rail))));
    const pane = sunk.rect(by(wHalf, -0.07), by(wLo, 0.07), by(wHi, -0.07)).mul(float(1).sub(bars.mul(fine))).mul(open);
    const sill = sunk.flat(rect(WIN.half + 0.07, WIN.lo - 0.09, WIN.lo).mul(open).mul(near)).mul(SPLAYED ? float(1).sub(deep) : 1);
    const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(hi.mul(13.1)));
    const drawn = step(0.6, id).mul(mix(float(0.3), float(0.7), step(0.85, id)));
    const span = WIN.hi - WIN.lo - 0.14;
    const curtain = step(float(WIN.hi - 0.07).sub(drawn.mul(span)), sunk.v).mul(pane).mul(near);
    const glassC = mix(vec3(0.02, 0.024, 0.028), vec3(0.06, 0.075, 0.09), worldNoise(0.07));
    const frameC = mix(vec3(...FRAME_C), vec3(0.07, 0.075, 0.08), step(4.5, kind));
    let c = mix(wall, shC, sh);
    c = mix(c, vec3(0.3, 0.29, 0.27), sill);
    const splay = SPLAYED ? splayed({ bu, fv, V, U, kind, deep, open, half, rect, boards, wHalf, wLo, wHi, near, fine }) : null;
    if (splay) c = splay.paint(c);
    c = mix(c, frameC, win);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.55, 0.52, 0.46), curtain);
    if (splay) { sunk.finish(m, c, vec3(0.3, 0.29, 0.27), float(1).sub(deep)); splay.relief(m, sunk); } else sunk.finish(m, c, vec3(0.3, 0.29, 0.27));
    const shiny = pane.mul(float(1).sub(curtain));
    m.roughnessNode = mix(float(0.88), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    // (flats and holiday flats: a window lit here and there in the evening, fewer towards midnight)
    m.emissiveNode = litWindow(bay.add(hi.mul(31)), storey, 73, { share: 0.28, late: 0.08, tone: twoTones([1.0, 0.82, 0.6], [0.9, 0.92, 1.0], 0.75) })
      .mul(pane).mul(mix(float(1), float(0.55), curtain)).mul(glow.mul(1.1));
    sunk.mirror(m, shiny, id);
    M.walls = m;
    return M;
  }

  /**
   * The Albula valley's windows: the wall splayed out from the small pane to an opening as wide as another house's whole
   * window, whitewashed, and on the houses of kind 7 what was scratched into the render round it: a band of triangles round
   * each opening, a running band between two storeys, painted stones on the corners
   */
  function splayed({ bu, fv, V, U, kind, deep, open, half, rect, boards, wHalf, wLo, wHi, near, fine }) {
    const W = WIN.half + 0.07, L = WIN.lo - 0.02, H = WIN.hi + 0.1, stone = float(1).sub(boards);
    const on = rect(W, L, H).mul(open).mul(deep).toVar();
    const dx = abs(bu).sub(wHalf).div(float(W).sub(wHalf)), dt = fv.sub(wHi).div(float(H).sub(wHi)), db = wLo.sub(fv).div(wLo.sub(L));
    const upper = step(dx, dt), lower = step(dx, db), out = dx.max(dt).max(db).clamp(0, 1);
    const n = normalWorldGeometry, along = normalize(vec3(n.z, 0, n.x.negate()));
    const facing = mix(mix(along.mul(sign(bu).negate()), vec3(0, -0.9, 0), upper), vec3(0, 0.8, 0), lower);
    const scratched = step(6.5, kind).mul(stone).toVar();
    const DARK = vec3(0.27, 0.25, 0.22), LIME = vec3(0.57, 0.55, 0.49);
    // (a band of triangles: `s` along it, `t` across it from 0 to 1, a line along both its edges)
    const teeth = (s, t, pitch) => {
      const z = abs(fract(s.div(pitch)).sub(0.5)).mul(2), e = float(0.1);
      const inner = smoothstep(e.negate(), e, z.sub(t.sub(0.16).div(0.68))).mul(smoothstep(0.1, 0.16, t)).mul(smoothstep(0.9, 0.84, t));
      return mix(DARK, LIME, mix(float(0.45), inner, near));
    };
    const B = 0.2, frame = rect(W + B, L - B, H + B).sub(rect(W + 0.015, L - 0.015, H + 0.015)).max(0).mul(open).mul(scratched);
    const fx = abs(bu).sub(W).div(B), fy = fv.sub(H).div(B).max(float(L).sub(fv).div(B)), side = step(fy, fx);
    const frameC = teeth(mix(bu, fv, side), mix(fy, fx, side).clamp(0, 1), 0.17);
    const bandC = teeth(U, fv.sub(S - 0.3).div(0.22), 0.34), band = smoothstep(S - 0.31, S - 0.3, fv).mul(smoothstep(S - 0.07, S - 0.08, fv)).mul(scratched).mul(step(0.5, open.add(step(0, V))));
    const block = V.div(0.46), long = step(0.5, fract(floor(block).mul(0.5))), corner = half.sub(abs(U)), lip = fract(block);
    const quoin = smoothstep(0.012, 0, corner.sub(mix(float(0.36), float(0.62), long))).mul(step(0.01, half)).mul(scratched);
    const edge = smoothstep(0.05, 0.03, lip).max(smoothstep(0.95, 0.97, lip)).max(smoothstep(0.05, 0.03, abs(corner.sub(mix(float(0.33), float(0.59), long))))).mul(fine);
    return {
      paint(c) {
        let k = mix(c, mix(DARK.mul(1.15), LIME, edge), quoin);
        k = mix(k, bandC, band);
        k = mix(k, frameC, frame);
        return mix(k, mix(vec3(0.57, 0.56, 0.52), k, 0.25).mul(mix(float(0.78), float(1), out)), on.mul(stone));
      },
      relief(m, sunk) {
        const R = m.userData.reveal;
        if (!R) return;
        const mask = on.mul(float(1).sub(sunk.win)).mul(float(1).sub(R.mask));
        m.userData.reveal = { mask: R.mask.max(mask.mul(0.55)), normal: mix(R.normal, facing, step(0.001, mask)) };
      }
    };
  }

  // --- The names: the quarter's canvas atlas, its cells painted by the quarter (atlas.paint({ g, cell }))
  function atlasTexture() {
    const { canvas, g, cell } = atlasCanvas(atlas.size, atlas.cells);
    atlas.paint({ g, cell });
    return canvasTexture(canvas);
  }

  // --- Geometry helpers ------------------------------------------------------------------------------------------------------
  const TRIM = {
    plinth: [0.22, 0.215, 0.205], frame: FRAME_C, soffit: [0.09, 0.05, 0.028], fascia: [0.11, 0.058, 0.03],
    concrete: [0.36, 0.35, 0.33], timber: [0.14, 0.072, 0.038], metal: [0.2, 0.21, 0.22], paleMetal: [0.45, 0.46, 0.46],
    glassRail: [0.2, 0.25, 0.27], sill: [0.3, 0.29, 0.27], slab: [0.5, 0.5, 0.48], chimney: [0.42, 0.41, 0.39], cap: [0.12, 0.12, 0.12],
    paving: [0.3, 0.29, 0.27], gneiss: [0.3, 0.3, 0.29], darkFrame: [0.07, 0.075, 0.08]
  };
  const SKIN = { roof: 'roof', brown: 'brown', tiles: 'tiles', slate: 'slate' };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /** A quad facing away from `centre` (its corners turned round if they face it) */
  function quadOut(B, bucket, pts, centre, opt = {}) {
    const [a, b, c, d] = pts;
    const n = cross(sub(b, a), sub(d, a)), m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2];
    B.quad(bucket, ...(dot(n, sub(m, centre)) >= 0 ? [a, b, c, d] : [a, d, c, b]), undefined, opt);
  }
  /** A triangle facing up (or down) whichever way its corners run; none if it has no area */
  function triUp(B, bucket, [a, b, c], up, opt = {}) {
    const n = cross(sub(b, a), sub(c, a));
    if (Math.hypot(...n) < 1e-6) return;
    B.tri(bucket, ...((n[1] >= 0) === up ? [a, b, c] : [a, c, b]), undefined, opt);
  }
  // A flat face over an outline at `y` into the trim, facing up or down
  function flatFace(B, ring, y, up, colour) {
    const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) triUp(B, 'trim', [ring[i], ring[j], ring[k]].map(([x, z]) => [x, y, z]), up, { colour });
  }
  // (a point inside one of the quarter's solid parts, but `self`: the highest of their tops there, or −Infinity)
  function coverAt(self, x, z) {
    let y = -Infinity;
    for (const h of HOUSES) for (const p of h.parts) {
      if (p === self || !solid(p) || !pointInRing(p.ring, x, z)) continue;
      y = Math.max(y, partTop(h, p, x, z));
    }
    return y;
  }
  // The highest ground along a wall from s0 to s1, half a metre out of it
  function groundAlong(F, s0 = 0, s1 = F.len) {
    let hi = -Infinity;
    const n = Math.max(2, Math.ceil((s1 - s0) / 0.5));
    for (let k = 0; k <= n; k++) hi = Math.max(hi, groundHeight(...onWall(F, s0 + ((s1 - s0) * k) / n, 0.5)));
    return hi;
  }
  /** The foot of the lowest storey of a house whose windows stand `y` or higher */
  function storeyFrom(house, y) {
    const st = storeyOf(house), k = Math.ceil((y - winOf(house).lo - house.floor) / st - 1e-9);
    return house.floor + k * st;
  }
  const timberColour = (house, part) => (part?.timber === 'all' ? part.colour : house.timber?.colour) || [0.2, 0.105, 0.055];
  // Where a part's boards start: the house's timber storeys, from its foot for a part all in logs, nowhere for a part of
  // render or concrete only (timber: 'none', the silos); a part all in logs on a rendered foot from its `from`
  const timberFrom = (house, part) => (part.timber === 'all' ? part.from ?? -Infinity : part.timber === 'none' || !house.timber ? Infinity : house.timber.from);
  function bandColour(house, part, y) {
    for (const [top, colour] of house.bands || []) if (y < top) return colour;
    return (part.from === undefined && part.colour) || house.colour; // (the foot under a part's logs is the house's render)
  }

  // --- The walls ---------------------------------------------------------------------------------------------------------------
  // One wall of a part: its top (the part's roof) and its foot (the base, or the top of a part before it) sampled every
  // 0.25 m, cut into runs where both are straight, each run at the bays' edges (each bay's lowest window over its own
  // ground) and into slices at the levels where its look changes (the windows' band, the boards, the render's bands, the
  // door's storey); the gables' windows as trim over the band
  function wall(B, hi, house, pi, F) {
    const part = house.parts[pi];
    const n = Math.max(1, Math.ceil(F.len / 0.25));
    const sK = [], top = [], bot = [];
    for (let k = 0; k <= n; k++) {
      const s = (F.len * k) / n;
      sK.push(s);
      top.push(partTop(house, part, ...onWall(F, s, -0.05)));
      bot.push(Math.max(house.base, coverAt(part, ...onWall(F, s, 0.3))));
    }
    drawWall(B, hi, house, part, F, { sK, top, bot, closed: part.closed || isBare(house, F.a, onWall(F, F.len, 0)) });
  }
  // A wall the survey has (a village's `faces`): its top and foot by its own line, sampled at the line's corners and every 0.25 m
  function face(B, hi, house, { a, b, line, closed, wood }) {
    const F = wallFrame(a, b), sK = [], top = [], bot = [], n = Math.max(1, Math.ceil(F.len / 0.25)), at = line.map((p) => p[0]);
    for (let k = 0; k <= n; k++) { const s = (F.len * k) / n; if (!at.some((q) => Math.abs(q - s) < 0.02)) at.push(s); }
    at.sort((p, q) => p - q);
    let i = 0;
    for (const s of at) {
      while (i + 2 < line.length && line[i + 1][0] <= s + 1e-6) i++;
      const p = line[i], q = line[i + 1], f = Math.max(0, Math.min(1, (s - p[0]) / (q[0] - p[0] || 1)));
      const y = (v, w) => (v === null || w === null ? house.base : Math.max(house.base, v + (w - v) * f));
      sK.push(Math.min(s, F.len));
      top.push(p[1] + (q[1] - p[1]) * f - 0.05);
      // (where a neighbour begins the foot jumps up: a corner of the line takes the side it stands on)
      bot.push(f === 0 ? y(p[2], p[2]) : f === 1 ? y(q[2], q[2]) : y(p[2], q[2]));
    }
    // (a closed balcony or a bay that hangs over the ground is of timber, whatever the house is built of)
    drawWall(B, hi, house, wood ? { timber: 'all', colour: house.timber?.colour } : {}, F, { sK, top, bot, closed });
  }
  function drawWall(B, hi, house, part, F, { sK, top, bot, closed }) {
    const scale = house.bay || 1, st = storeyOf(house), W = winOf(house), n = sK.length - 1;
    const mid = F.len / 2, half = mid / scale;
    const tBand = timberFrom(house, part);
    // the bays its doors stand in, left without windows on the doors' storey (a garage's: up to its door's top only)
    const doorBays = (house.doors || []).map((Dr) => {
      const [x, z] = onWall(wallOut(house, Dr.on[0], Dr.on[1]), Dr.s, 0), dx = x - F.a[0], dz = z - F.a[1];
      const sd = dx * F.u[0] + dz * F.u[1];
      if (Math.abs(dx * F.n[0] + dz * F.n[1]) > 0.3 || sd < 0 || sd > F.len) return null;
      const w = Math.max(BAY * scale, Dr.w + 0.4), k = Math.round((sd - mid) / (BAY * scale));
      const c = Dr.garage ? sd : mid + k * BAY * scale, d0 = Math.max(0, c - w / 2), d1 = Math.min(F.len, c + w / 2);
      return [d0, d1, Dr.garage && !Dr.barn ? groundAlong(F, d0, d1) + 0.02 + (Dr.h || 2.3) + 0.1 : null];
    }).filter(Boolean);
    // the band of windows' top in each bay: the last storey whose windows fit under the bay's lowest top
    const w = BAY * scale, bayOf = (s) => Math.round((s - mid) / w);
    const snapOf = (k) => {
      let lo = Infinity;
      for (let j = 0; j <= n; j++) if (bayOf(sK[j]) === k || Math.abs(sK[j] - (mid + (k + 0.5) * w)) < 1e-6 || Math.abs(sK[j] - (mid + (k - 0.5) * w)) < 1e-6) lo = Math.min(lo, top[j]);
      let y = storeyFrom(house, SPLAYED ? Math.min(-100, house.base) : -100); // (Filisur lies 600 m under the Davosersee)
      while (y + st + W.hi + 0.2 <= lo) y += st;
      return y;
    };
    const snaps = new Map();
    for (const s of sK) if (!snaps.has(bayOf(s))) snaps.set(bayOf(s), snapOf(bayOf(s)));
    const bandAt = (s) => (closed ? -Infinity : snaps.get(bayOf(s)) + W.hi + 0.2);
    const snap = Math.max(...snaps.values());
    const bands = (house.bands || []).map(([y]) => y);
    // runs where top and foot are straight
    const runs = [];
    let k0 = 0;
    const straight = (a, b) => {
      for (let k = a + 1; k < b; k++) {
        const f = (sK[k] - sK[a]) / (sK[b] - sK[a]);
        if (Math.abs(top[a] + (top[b] - top[a]) * f - top[k]) > 0.01 || Math.abs(bot[a] + (bot[b] - bot[a]) * f - bot[k]) > 0.01) return false;
      }
      return true;
    };
    for (let k = 1; k <= n; k++) if (!straight(k0, k)) { runs.push([k0, k - 1]); k0 = k - 1; }
    runs.push([k0, n]);
    // (the bays of a run whose windows start and end on the same storeys drawn as one piece: its top and foot are straight,
    // the material lays the bays out from uv, so the merged piece looks the same with fewer triangles)
    const covered = (ba, bb) => Math.max(ba, bb) > house.base + 0.01;
    const clear = Math.max(0.15, (house.plinth || 0) + 0.1);
    const levelsOf = (sa, sb, ba, bb) => {
      // (a bay the gable's point or a neighbour's end cuts in two keeps one window: both halves by the whole bay's foot)
      if (house.faces) {
        const m = mid + bayOf((sa + sb) / 2) * w;
        sa = Math.max(0, m - w / 2); sb = Math.min(F.len, m + w / 2);
        for (let k = 0; k <= n; k++) if (sK[k] > sa + 1e-3 && sK[k] < sb - 1e-3) ba = Math.max(ba, bot[k]);
      }
      // the windows from: over the highest ground along the piece where it stands free, over the part before it elsewhere
      const from = covered(ba, bb) ? Math.max(ba, bb) + (house.faces ? 0.55 : 0.3) : groundAlong(F, sa, sb) + clear;
      const win0 = closed ? Infinity : storeyFrom(house, from);
      // (a barn's windows: one row, in the lowest storey clear of the ground along the piece)
      const bandTop = house.winUpTo !== undefined ? Math.min(bandAt((sa + sb) / 2), win0 + W.hi + 0.2) : bandAt((sa + sb) / 2);
      return { win0, bandTop };
    };
    const pieces = [];
    for (const [ka, kb] of runs) {
      const sa = sK[ka], sb = sK[kb];
      if (sb - sa < 1e-6) continue;
      const lerp = (y0, y1, s) => y0 + ((y1 - y0) * (s - sa)) / (sb - sa), qs = [sa];
      for (let k = Math.floor((sa - mid) / w - 0.5); ; k++) { const q = mid + (k + 0.5) * w; if (q >= sb - 1e-4) break; if (q > sa + 1e-4) qs.push(q); }
      qs.push(sb);
      let last = null;
      for (let i = 0; i + 1 < qs.length; i++) {
        const p = [qs[i], qs[i + 1], lerp(top[ka], top[kb], qs[i]), lerp(top[ka], top[kb], qs[i + 1]), lerp(bot[ka], bot[kb], qs[i]), lerp(bot[ka], bot[kb], qs[i + 1])];
        const L = levelsOf(p[0], p[1], p[4], p[5]);
        if (last && last.L.win0 === L.win0 && last.L.bandTop === L.bandTop && covered(last.p[4], last.p[5]) === covered(p[4], p[5])) {
          last.p[1] = p[1]; last.p[3] = p[3]; last.p[5] = p[5];
        } else {
          last = { p, L };
          pieces.push(last);
        }
      }
    }
    for (const { p: [sa, sb, ta, tb, ba, bb], L: { win0, bandTop } } of pieces) {
      if (ta - ba < 0.01 && tb - bb < 0.01) continue;
      const doorTop = doorBays.length ? Math.max(win0, house.floor) + st : Infinity;
      const levels = [win0, bandTop, tBand, doorTop, ...bands].filter((y) => Number.isFinite(y)).sort((p, q) => p - q);
      // the piece cut where its top or foot crosses a level
      const T = (s) => ta + ((tb - ta) * (s - sa)) / (sb - sa), Bt = (s) => ba + ((bb - ba) * (s - sa)) / (sb - sa);
      const cuts = [sa, sb];
      for (const L of levels) for (const [ya, yb] of [[ta, tb], [ba, bb]]) {
        if ((ya - L) * (yb - L) < 0) cuts.push(sa + ((L - ya) / (yb - ya)) * (sb - sa));
      }
      for (const [d0, d1] of doorBays) for (const d of [d0, d1]) if (d > sa && d < sb) cuts.push(d);
      // (and where the foot meets the top)
      if ((ta - ba) * (tb - bb) < 0) cuts.push(sa + ((ba - ta) / ((tb - ta) - (bb - ba))) * (sb - sa));
      cuts.sort((p, q) => p - q);
      const edges = [-Infinity, ...levels, Infinity];
      for (let j = 0; j + 1 < cuts.length; j++) {
        const s0 = cuts[j], s1 = cuts[j + 1];
        if (s1 - s0 < 1e-4) continue;
        for (let e = 0; e + 1 < edges.length; e++) {
          const lo = edges[e], up = edges[e + 1];
          const a0 = Math.max(Bt(s0), lo), a1 = Math.min(T(s0), up), b0 = Math.max(Bt(s1), lo), b1 = Math.min(T(s1), up);
          if (a1 - a0 < 0.002 && b1 - b0 < 0.002) continue;
          const ym = (Math.max(a0, b0) + Math.min(a1, b1)) / 2, yc = (a0 + a1 + b0 + b1) / 4;
          const sm = (s0 + s1) / 2, atDoor = doorBays.some(([d0, d1, top]) => sm > d0 && sm < d1 && ym < (top ?? doorTop));
          const open = ym >= win0 - 1e-6 && ym <= bandTop + 1e-6 && !atDoor;
          const wood = yc >= tBand;
          const colour = wood ? timberColour(house, part) : bandColour(house, part, yc);
          const off = (wood ? (open ? TIMBER : -TIMBER) : 0) - (open ? 0 : CLOSED);
          const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
          const V = (y) => vOf(house, y) + off, Uu = (s) => (s - mid) / scale;
          const A0 = Math.min(a0, a1), B0 = Math.min(b0, b1), A1 = Math.max(a0, a1), B1 = Math.max(b0, b1);
          const uvs = [[Uu(s0), V(A0)], [Uu(s1), V(B0)], [Uu(s1), V(B1)], [Uu(s0), V(A1)]];
          const opt = { half: open ? halfCode(hi, house, half) : closedCode(hi, house, half), colour };
          // (a slice coming to a point at one end is a triangle: a quad with two equal corners has no normal)
          if (A1 - A0 < 0.002) {
            B.tri('walls', P(s0, A0), P(s1, B0), P(s1, B1), [uvs[0], uvs[1], uvs[2]], opt);
            B.bucket('walls').half.splice(-3, 3, opt.half, opt.half, opt.half);
          } else if (B1 - B0 < 0.002) {
            B.tri('walls', P(s0, A0), P(s1, B0), P(s0, A1), [uvs[0], uvs[1], uvs[3]], opt);
            B.bucket('walls').half.splice(-3, 3, opt.half, opt.half, opt.half);
          } else {
            B.quad('walls', P(s0, A0), P(s1, B0), P(s1, B1), P(s0, A1), uvs, opt);
          }
        }
      }
    }
    // the gable's windows: a storey or two over the band where the gable is wide enough
    if ((part.roof !== undefined || house.faces) && !closed && house.winUpTo === undefined && part.timber !== 'all') {
      for (let y = snap + st; y + W.hi + 0.3 < Math.max(...top); y += st) {
        const need = y + W.hi + 0.3;
        let g0 = null, g1 = null;
        for (let k = 0; k <= n; k++) if (top[k] >= need && bot[k] < y + W.lo - 0.1) { if (g0 === null) g0 = sK[k]; g1 = sK[k]; }
        if (g0 === null || g1 - g0 < 1.6) continue;
        const m = (g0 + g1) / 2, list = g1 - g0 > 4.6 ? [m - 1.15, m + 1.15] : [m];
        for (const s of list) gableWindow(B, F, s, y + W.lo, y + W.hi);
      }
    }
    plinth(B, house, F, sK, bot);
  }
  /**
   * A box in a wall's frame with only the faces that are seen (B.box draws all six): `faces` a string of f (the front, out of
   * the wall), k (the back), e (the two ends), t (the top), u (the underside); into the trim in `colour`
   */
  function pbox(B, F, s0, s1, o0, o1, y0, y1, colour, faces = 'fetu') {
    const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; }, opt = { colour };
    if (faces.includes('f')) B.quad('trim', P(s0, o1, y0), P(s1, o1, y0), P(s1, o1, y1), P(s0, o1, y1), undefined, opt);
    if (faces.includes('k')) B.quad('trim', P(s1, o0, y0), P(s0, o0, y0), P(s0, o0, y1), P(s1, o0, y1), undefined, opt);
    if (faces.includes('e')) {
      B.quad('trim', P(s0, o0, y0), P(s0, o1, y0), P(s0, o1, y1), P(s0, o0, y1), undefined, opt);
      B.quad('trim', P(s1, o1, y0), P(s1, o0, y0), P(s1, o0, y1), P(s1, o1, y1), undefined, opt);
    }
    if (faces.includes('t')) B.quad('trim', P(s0, o1, y1), P(s1, o1, y1), P(s1, o0, y1), P(s0, o0, y1), undefined, opt);
    if (faces.includes('u')) B.quad('trim', P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0), undefined, opt);
  }
  // A window in a gable: its white frame, a post, its glass (lit at night)
  function gableWindow(B, F, s, lo, up) {
    const h = WIN.half;
    pbox(B, F, s - h - 0.07, s + h + 0.07, 0, 0.05, lo - 0.07, up + 0.07, TRIM.frame, 'f');
    pbox(B, F, s - 0.035, s + 0.035, 0.08, 0.11, lo, up, TRIM.frame, 'fe');
    const P = (q, yy) => { const [x, z] = onWall(F, q, 0.08); return [x, yy, z]; };
    B.quad('glass', P(s - h, lo), P(s + h, lo), P(s + h, up), P(s - h, up));
    pbox(B, F, s - h - 0.1, s + h + 0.1, 0, 0.14, lo - 0.12, lo - 0.05, TRIM.sill, 'ft');
  }
  // A plinth of grey render along a wall's foot, `plinth` m over the ground where the wall stands free
  // (sampled every metre, the samples on a straight line within 5 cm drawn as one quad)
  function plinth(B, house, F, sK, bot) {
    const h = house.plinth || 0.3, n = Math.max(1, Math.ceil(F.len / 1.0));
    const s = [], g = [], free = [];
    for (let k = 0; k <= n; k++) {
      s.push((F.len * k) / n);
      g.push(Math.max(groundHeight(...onWall(F, s[k], 0.3)) + h, house.base + 0.2));
      const i = house.faces ? sK.findIndex((q) => q >= s[k] - 1e-6) : Math.round((k / n) * (sK.length - 1));
      free.push(bot[i < 0 ? sK.length - 1 : i] <= house.base + 0.01);
    }
    const P = (q, y) => { const [x, z] = onWall(F, q, 0.03); return [x, y, z]; };
    const straight = (a, b) => { for (let k = a + 1; k < b; k++) if (Math.abs(g[a] + ((g[b] - g[a]) * (s[k] - s[a])) / (s[b] - s[a]) - g[k]) > 0.05) return false; return true; };
    let a = 0;
    while (a < n) {
      if (!free[a] || !free[a + 1]) { a++; continue; }
      let b = a + 1;
      while (b < n && free[b + 1] && straight(a, b + 1)) b++;
      B.quad('trim', P(s[a], house.base), P(s[b], house.base), P(s[b], g[b]), P(s[a], g[a]), undefined, { colour: house.modern ? TRIM.gneiss : TRIM.plinth });
      a = b;
    }
  }
  // The walls the survey has between a house's roofs (a higher roof's wall over a lower one): closed, in the colour of
  // their height, uv in metres along them
  function stepWall(B, house, t) {
    const p = [t.slice(0, 3), t.slice(3, 6), t.slice(6, 9)];
    const n = cross(sub(p[1], p[0]), sub(p[2], p[0]));
    const L = Math.hypot(n[0], n[2]);
    if (L < 1e-6) return;
    const u = [-n[2] / L, n[0] / L];
    const yc = (p[0][1] + p[1][1] + p[2][1]) / 3;
    const colour = house.timber && yc >= house.timber.from ? timberColour(house) : house.colour;
    const uvs = p.map((q) => [q[0] * u[0] + q[2] * u[1], vOf(house, q[1]) - CLOSED - (house.timber && yc >= house.timber.from ? TIMBER : 0)]);
    B.tri('walls', ...p, uvs, { colour });
    B.bucket('walls').half.splice(-3, 3, 0, 0, 0);
  }

  /**
   * A wall the survey leaves open where a higher roof's edge stands over a lower roof of the house ([ax, az, bx, bz, the
   * edge's heights at a and b, the lower roof's there]): closed up to the first storey whose windows clear the lower roof,
   * windows in the house's bays over it up to the last that fits under the edge, closed again over them
   */
  function cliff(B, hi, house, c) {
    const [ax, az, bx, bz, ta, tb, ba, bb] = c, F = wallFrame([ax, az], [bx, bz]);
    if (F.len < 0.05) return;
    const st = storeyOf(house), W = winOf(house), scale = house.bay || 1, mid = F.len / 2;
    const y0 = storeyFrom(house, Math.max(ba, bb) + 0.3), lowTop = Math.min(ta, tb);
    let y1 = y0;
    while (y1 + st + W.hi + 0.2 <= lowTop) y1 += st;
    y1 += W.hi + 0.2;
    const open = F.len >= 2.2 && y1 <= lowTop;
    const wood = house.timber && Math.max(ta, tb) >= house.timber.from;
    const colour = wood ? timberColour(house) : house.colour;
    const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
    const T = (s) => ta + ((tb - ta) * s) / F.len, Bt = (s) => ba + ((bb - ba) * s) / F.len;
    const bands = open ? [[-Infinity, y0, false], [y0, y1, true], [y1, Infinity, false]] : [[-Infinity, Infinity, false]];
    for (const [lo, up, win] of bands) {
      const a0 = Math.max(Bt(0), lo), a1 = Math.min(T(0), up), b0 = Math.max(Bt(F.len), lo), b1 = Math.min(T(F.len), up);
      if (a1 - a0 < 0.01 || b1 - b0 < 0.01) continue;
      const off = (wood ? (win ? TIMBER : -TIMBER) : 0) - (win ? 0 : CLOSED);
      const V = (y) => vOf(house, y) + off, U = (s) => (s - mid) / scale;
      B.quad('walls', P(0, a0), P(F.len, b0), P(F.len, b1), P(0, a1), [[U(0), V(a0)], [U(F.len), V(b0)], [U(F.len), V(b1)], [U(0), V(a1)]], { half: win ? halfCode(hi, house, mid / scale) : 0, colour });
    }
  }

  // --- Roofs ------------------------------------------------------------------------------------------------------------------
  // A pitched roof as the survey has it: its triangles, the soffit under them, a fascia board along its outline's edges
  function roof(B, R) {
    const own = !!R.colour, bucket = own ? 'surveyed' : SKIN[R.skin] || 'roof';
    let cx = 0, cz = 0, cy = Infinity;
    for (const t of R.tris) {
      const p = [t.slice(0, 3), t.slice(3, 6), t.slice(6, 9)];
      if (own) surveyedTriangle(B, p, R); else triUp(B, bucket, p, true);
      triUp(B, 'trim', p.map((q) => [q[0], q[1] - 0.1, q[2]]), false, { colour: TRIM.soffit });
      for (const q of p) { cx += q[0] / (3 * R.tris.length); cz += q[2] / (3 * R.tris.length); cy = Math.min(cy, q[1]); }
    }
    for (const [a, b] of roofEdges(R)) {
      if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.05) continue;
      quadOut(B, 'trim', [[a[0], a[1] + 0.03, a[2]], [b[0], b[1] + 0.03, b[2]], [b[0], b[1] - 0.26, b[2]], [a[0], a[1] - 0.26, a[2]]], [cx, cy - 1, cz], { colour: own && R.kind === 2 ? R.colour : TRIM.fascia }); // (a flat roof or a garden wall's top has no board of timber)
    }
  }
  // A triangle of a roof in its own colour: uv in metres along the eaves and up the slope, its covering's kind in v
  function surveyedTriangle(B, p, { colour, kind }) {
    const n = cross(sub(p[1], p[0]), sub(p[2], p[0])), l = Math.hypot(...n);
    if (l < 1e-6) return;
    const [a, b, c] = n[1] >= 0 ? p : [p[0], p[2], p[1]], m = n.map((v) => (v / l) * (n[1] >= 0 ? 1 : -1)), h = Math.hypot(m[0], m[2]);
    const u = h < 0.02 ? [1, 0, 0] : [-m[2] / h, 0, m[0] / h], v = h < 0.02 ? [0, 0, 1] : [-m[0] * m[1] / h, h, -m[2] * m[1] / h];
    // (whole kilometres taken off, the same for the three: the attribute's floats keep their millimetres)
    const off = (d) => Math.floor(dot(a, d) / 1000) * 1000, u0 = off(u), v0 = off(v);
    B.tri('surveyed', a, b, c, [a, b, c].map((q) => [dot(q, u) - u0, dot(q, v) - v0 + ROOF_KINDS * (kind + 1)]), { colour });
  }
  // The eaves slab round a flat part's top: a box along every edge whose wall stands free up there
  function slab(B, part, out, thick, colour, y) {
    const R = outwardRing(part.ring);
    for (let i = 0; i < R.length; i++) {
      const F = wallFrame(R[i], R[(i + 1) % R.length]);
      if (F.len < 0.3) continue;
      const [x, z] = onWall(F, F.len / 2, 0.3);
      if (coverAt(part, x, z) >= y - 0.05) continue;
      pbox(B, F, -out, F.len + out, -0.05, out, y - thick, y + 0.03, colour, 'ftu');
    }
  }

  // The rail kinds: a parapet of upright boards (the chalets'), glass in a steel frame, or light bars; `pitch` the boards'
  // or bars' spacing (m), drawn by the walls' material on one panel (no rods: they cost triangles and shimmer)
  const RAILS = {
    timber: { slab: TRIM.timber, panel: TRIM.timber, rail: TRIM.timber, pitch: 0.16 },
    glass: { slab: TRIM.slab, panel: null, rail: TRIM.metal, pitch: 0 },
    metal: { slab: TRIM.slab, panel: TRIM.paleMetal, rail: TRIM.paleMetal, pitch: 0.12 },
    // dark brown boards with an oval cut out between every second pair (the chalets' carved balconies)
    carved: { slab: TRIM.timber, panel: [0.095, 0.048, 0.025], rail: [0.085, 0.043, 0.022], pitch: 0.16, carved: true },
    // brown boards on white slabs
    timberWhite: { slab: TRIM.slab, panel: [0.16, 0.08, 0.04], rail: [0.13, 0.065, 0.033], pitch: 0.16 },
    // rails of fresh larch boards set apart (the new houses')
    timberLight: { slab: [0.36, 0.35, 0.33], panel: [0.4, 0.27, 0.14], rail: [0.4, 0.27, 0.14], pitch: 0.3 },
    // panels of yellow or grey in a dark frame (the flats at Madrisaweg 1): one colour, its courses 6 m apart
    yellow: { slab: TRIM.slab, panel: [0.62, 0.46, 0.06], rail: TRIM.darkFrame, pitch: 6 },
    grey: { slab: TRIM.slab, panel: [0.22, 0.25, 0.27], rail: TRIM.darkFrame, pitch: 6 }
  };
  // a thin bar along a frame's stretch: its front, back and top only (its ends and underside are not seen)
  function bar(B, G, a, b, o0, o1, y0, y1, colour) {
    const P = (s, o, y) => { const [x, z] = onWall(G, s, o); return [x, y, z]; };
    B.quad('trim', P(a, o1, y0), P(b, o1, y0), P(b, o1, y1), P(a, o1, y1), undefined, { colour });
    B.quad('trim', P(b, o0, y0), P(a, o0, y0), P(a, o0, y1), P(b, o0, y1), undefined, { colour });
    B.quad('trim', P(a, o1, y1), P(b, o1, y1), P(b, o0, y1), P(a, o0, y1), undefined, { colour });
  }
  /**
   * A panel of upright boards (or bars) in the walls' material: its two faces `o` before a frame's stretch a → b, from y0
   * to y1, closed (no windows); its boards from v (metres along it over `pitch`, so the material's courses stand upright)
   */
  function panel(B, G, a, b, o, y0, y1, colour, pitch, carved = false) {
    const P = (s, oo, y) => { const [x, z] = onWall(G, s, oo); return [x, y, z]; };
    const v = (s) => (s * 0.2) / pitch - CLOSED - TIMBER, opt = { half: 0, colour }, u0 = carved ? 5000 : 0, u1 = u0 + 1;
    B.quad('walls', P(a, o, y0), P(b, o, y0), P(b, o, y1), P(a, o, y1), [[u0, v(a)], [u0, v(b)], [u1, v(b)], [u1, v(a)]], opt);
    B.quad('walls', P(b, o - 0.03, y0), P(a, o - 0.03, y0), P(a, o - 0.03, y1), P(b, o - 0.03, y1), [[u0, v(b)], [u0, v(a)], [u1, v(a)], [u1, v(b)]], opt);
  }
  // A railing along a frame's stretch a → b, `o` before it, from the floor `y`: a panel (boards, bars or glass) under a
  // handrail, no posts (a balcony's short sides without the handrail: it is not seen at their length)
  function railing(B, G, a, b, o, y, K, handrail = true) {
    const rh = 1.0;
    if (b - a < 0.05) return;
    if (handrail) pbox(B, G, a - 0.03, b + 0.03, o - 0.07, o + 0.02, y + rh - 0.07, y + rh, K.rail, 'f');
    if (K.panel) panel(B, G, a, b, o, y + 0.02, y + rh - 0.07, K.panel, K.pitch, K.carved);
    else B.quad('trim', ...[[a, y + 0.08], [b, y + 0.08], [b, y + rh - 0.1], [a, y + rh - 0.1]].map(([s, yy]) => { const [x, z] = onWall(G, s, o - 0.02); return [x, yy, z]; }), undefined, { colour: TRIM.glassRail });
  }
  // A balcony: its slab out of the wall, a railing along its front; on a single storey a railing on its short sides too, in
  // a stack of storeys over each other a fin of the house's render at each end from the lowest slab to over the top railing
  // (the loggias' side walls: two thin boxes for the stack instead of two railings a storey)
  function balcony(B, house, Bl) {
    const F = wallOut(house, Bl.on[0], Bl.on[1]), K = RAILS[Bl.rail] || RAILS.timber, d = Bl.depth, st = storeyOf(house);
    const floors = [...Bl.floors].sort((p, q) => p - q), runs = [];
    for (const y of floors) {
      const r = runs[runs.length - 1];
      if (r && Math.abs(y - r[r.length - 1] - st) < 0.05) r.push(y); else runs.push([y]);
    }
    for (const run of runs) {
      for (const y of run) {
        pbox(B, F, Bl.s0, Bl.s1, 0, d, y - 0.2, y, K.slab, 'ftu');
        railing(B, F, Bl.s0, Bl.s1, d, y, K);
        if (run.length > 1 && !SPLAYED) continue;
        railing(B, wallFrame(onWall(F, Bl.s0, 0), onWall(F, Bl.s0, d)), 0.05, d - 0.05, 0, y, K, false);
        railing(B, wallFrame(onWall(F, Bl.s1, d), onWall(F, Bl.s1, 0)), 0.05, d - 0.05, 0, y, K, false);
      }
      if (run.length < 2) continue;
      const y0 = run[0] - 0.2, y1 = run[run.length - 1] + 1.1, colour = house.colour;
      // (the villages' balconies hang on posts of timber, not between the rendered cheeks of the town's blocks)
      if (SPLAYED) {
        const n = Math.max(1, Math.round((Bl.s1 - Bl.s0) / 3.6));
        for (let k = 0; k <= n; k++) { const s = Bl.s0 + 0.06 + ((Bl.s1 - Bl.s0 - 0.12) * k) / n; pbox(B, F, s - 0.06, s + 0.06, d - 0.13, d - 0.01, y0, y1, K.slab, 'fket'); }
        continue;
      }
      pbox(B, F, Bl.s0 - 0.16, Bl.s0, 0, d + 0.02, y0, y1, colour, 'fet');
      pbox(B, F, Bl.s1, Bl.s1 + 0.16, 0, d + 0.02, y0, y1, colour, 'fet');
    }
  }
  // A stack of balconies the survey has as a thin volume: along each of its free edges a slab on every storey's foot where
  // it stands 1.2 m or more over the ground, a parapet on its edge, carried by the house (no posts from the ground: they
  // read as scaffolding); its roof a slab over the top balcony on short posts at its ends
  function stack(B, house, part) {
    const R = outwardRing(part.ring), st = storeyOf(house), K = RAILS[part.rail] || RAILS.timber;
    const free = [];
    for (let i = 0; i < R.length; i++) {
      const F = wallFrame(R[i], R[(i + 1) % R.length]);
      if (F.len < 0.3) continue;
      // (an edge along the house's wall is not free: a step out of it is inside a solid part)
      const [x, z] = onWall(F, F.len / 2, 0.25);
      if (coverAt(null, x, z) > part.top - 0.5) continue;
      free.push(F);
    }
    let topFloor = -Infinity;
    for (const F of free) {
      if (F.len < 1) continue;
      // (the strip's depth: how far the outline reaches in from the edge)
      const d = Math.min(2.5, Math.max(0.8, ...part.ring.map(([x, z]) => -((x - F.a[0]) * F.n[0] + (z - F.a[1]) * F.n[1]))));
      for (let y = house.floor + st; y < part.top - 1.5; y += st) {
        let best = null, cur = null;
        for (let s = 0; s <= F.len + 1e-6; s += 0.25) {
          const ok = groundHeight(...onWall(F, s, -0.1)) < y - 1.2 && groundHeight(...onWall(F, s, 0.2 - d)) < y - 1.2;
          if (ok) { cur = cur ? [cur[0], s] : [s, s]; if (!best || cur[1] - cur[0] > best[1] - best[0]) best = cur; } else cur = null;
        }
        if (!best || best[1] - best[0] < 0.9) continue;
        const [s0, s1] = best;
        pbox(B, F, s0, s1, -d, 0, y - 0.18, y, K.slab, 'ftu');
        railing(B, F, s0, s1, -0.02, y, K);
        topFloor = Math.max(topFloor, y);
      }
    }
    flatFace(B, part.ring, part.top, true, TRIM.timber);
    flatFace(B, part.ring, part.top - 0.3, false, TRIM.soffit);
    for (const F of free) bar(B, F, -0.1, F.len + 0.1, -0.1, 0.12, part.top - 0.3, part.top + 0.02, TRIM.fascia);
    // (the roof's posts: from the top balcony's railing up, at the free edges' outer corners)
    if (Number.isFinite(topFloor) && part.top - topFloor < 4) {
      for (const F of free) if (F.len >= 1) for (const s of [0.1, F.len - 0.1]) bar(B, F, s - 0.07, s + 0.07, -0.16, -0.02, topFloor + 0.95, part.top - 0.3, TRIM.timber);
    }
  }
  // A paved terrace at the ground: its slab, a step down where it stands over the ground
  function deck(B, part) {
    flatFace(B, part.ring, part.top + 0.05, true, TRIM.paving);
    const R = outwardRing(part.ring);
    for (let i = 0; i < R.length; i++) {
      const F = wallFrame(R[i], R[(i + 1) % R.length]);
      if (F.len < 0.1) continue;
      const lo = Math.min(part.top - 0.3, ...[0, 0.5, 1].map((f) => groundHeight(...onWall(F, F.len * f, 0.1)) - 0.2));
      pbox(B, F, 0, F.len, -0.2, 0, lo, part.top + 0.05, TRIM.concrete, 'ft');
    }
  }

  /** A door's sill: on the ground before it, or the house's floor where that lies higher */
  function doorSill(house, F, Dr) {
    return Math.max(groundAlong(F, Dr.s - Dr.w / 2, Dr.s + Dr.w / 2) + 0.12, house.floor);
  }
  /** How high a door may be over its sill `g`: `most`, or less under a low eave (a hut's uphill wall), 1.7 m at the least */
  function doorHeight(house, F, Dr, g, most) {
    let top = Infinity;
    for (const s of [Dr.s - Dr.w / 2, Dr.s, Dr.s + Dr.w / 2]) {
      const [x, z] = onWall(F, s, -0.05), over = house.parts.filter((p) => solid(p) && pointInRing(p.ring, ...onWall(F, s, -0.2))).map((p) => partTop(house, p, x, z));
      if (over.length) top = Math.min(top, Math.max(...over));
    }
    for (const f of house.faces || []) if (f.a === Dr.on[0]) for (const [s, y] of f.line) if (Math.abs(s - Dr.s) < Dr.w / 2 + 0.6 || f.line.length === 2) top = Math.min(top, y - 0.1);
    return Math.max(1.7, Math.min(most, top - g - 0.15));
  }
  // A door: a box in its colour in a frame, a step before it, a canopy over it; a garage's: a panelled up-and-over door
  function door(B, house, Dr) {
    const F = wallOut(house, Dr.on[0], Dr.on[1]), h = Dr.w / 2;
    if (Dr.barn) {
      // a barn's double door of dark planks: its frame, two leaves, a ledge across them at a third and two thirds
      const g = groundAlong(F, Dr.s - h, Dr.s + h) + 0.02, top = g + doorHeight(house, F, Dr, g, 2.8);
      pbox(B, F, Dr.s - h - 0.12, Dr.s + h + 0.12, 0, 0.05, g, top + 0.12, TRIM.fascia, 'f');
      pbox(B, F, Dr.s - h, Dr.s - 0.02, 0.05, 0.09, g, top, Dr.colour, 'f');
      pbox(B, F, Dr.s + 0.02, Dr.s + h, 0.05, 0.09, g, top, Dr.colour, 'f');
      for (const f of [0.33, 0.67]) pbox(B, F, Dr.s - h + 0.08, Dr.s + h - 0.08, 0.09, 0.12, g + (top - g) * f - 0.08, g + (top - g) * f + 0.08, TRIM.soffit, 'ft');
      return;
    }
    if (Dr.garage) {
      const g = groundAlong(F, Dr.s - h, Dr.s + h) + 0.02, top = g + doorHeight(house, F, Dr, g, Dr.h || 2.3);
      pbox(B, F, Dr.s - h - 0.08, Dr.s + h + 0.08, 0, 0.04, g, top + 0.08, TRIM.sill, 'f');
      pbox(B, F, Dr.s - h, Dr.s + h, 0.04, 0.07, g, top, Dr.colour, 'f');
      for (let y = g + 0.45; y < top - 0.1; y += 0.45) pbox(B, F, Dr.s - h + 0.05, Dr.s + h - 0.05, 0.07, 0.085, y - 0.03, y, TRIM.metal, 'f');
      return;
    }
    if (Dr.arch) { portal(B, house, F, Dr); return; }
    const g = doorSill(house, F, Dr), dh = doorHeight(house, F, Dr, g, 2.25), roomy = doorHeight(house, F, Dr, g, 2.75) >= 2.75;
    pbox(B, F, Dr.s - h - 0.08, Dr.s + h + 0.08, 0, 0.05, g, g + dh + 0.1, TRIM.sill, 'f');
    pbox(B, F, Dr.s - h, Dr.s + h, 0.05, 0.08, g, g + dh, Dr.colour, 'f');
    pbox(B, F, Dr.s - h - 0.2, Dr.s + h + 0.2, 0, 0.4, house.base, g, TRIM.concrete, 'fet');
    if (roomy) pbox(B, F, Dr.s - h - 0.45, Dr.s + h + 0.45, 0, 1.0, g + dh + 0.35, g + dh + 0.5, TRIM.timber, 'ftu');
  }

  // The round-arched portal of an Albula valley house: a frame of pale stone standing out of the wall, two leaves of dark planks
  // set back in it, a step before them
  function portal(B, house, F, Dr) {
    const r = Dr.w / 2, g = doorSill(house, F, Dr), spring = g + Math.max(1.1, doorHeight(house, F, Dr, g, 2.15 + r) - r - 0.25), N = 8, w = 0.24, o = 0.1;
    const at = (q, k, out) => { const t = Math.PI * (1 - k / N), [x, z] = onWall(F, Dr.s + Math.cos(t) * q, out); return [x, spring + Math.sin(t) * q, z]; };
    const P = (s, y, out) => { const [x, z] = onWall(F, s, out); return [x, y, z]; }, frame = { colour: [0.42, 0.41, 0.38] }, leaf = { colour: Dr.colour };
    for (let k = 0; k < N; k++) {
      B.quad('trim', at(r, k, o), at(r, k + 1, o), at(r + w, k + 1, o), at(r + w, k, o), undefined, frame);
      B.quad('trim', at(r + w, k, o), at(r + w, k + 1, o), at(r + w, k + 1, 0), at(r + w, k, 0), undefined, frame);
      B.quad('trim', at(r, k + 1, o), at(r, k, o), at(r, k, 0.01), at(r, k + 1, 0.01), undefined, frame);
      B.tri('trim', P(Dr.s, spring, 0.02), at(r, k + 1, 0.02), at(r, k, 0.02), undefined, leaf);
    }
    for (const q of [-1, 1]) pbox(B, F, Math.min(Dr.s + q * r, Dr.s + q * (r + w)), Math.max(Dr.s + q * r, Dr.s + q * (r + w)), 0, o, g - 0.1, spring, frame.colour, 'fe');
    pbox(B, F, Dr.s - r, Dr.s + r, 0, 0.02, g, spring, Dr.colour, 'f');
    pbox(B, F, Dr.s - 0.02, Dr.s + 0.02, 0.02, 0.04, g, spring + r * 0.96, TRIM.soffit, 'fe');
    for (const f of [0.3, 0.72]) pbox(B, F, Dr.s - r + 0.05, Dr.s + r - 0.05, 0.02, 0.045, g + (spring - g) * f - 0.06, g + (spring - g) * f + 0.06, TRIM.soffit, 'ftu');
    pbox(B, F, Dr.s - r - w, Dr.s + r + w, 0, 0.45, house.base, g, TRIM.concrete, 'fet');
  }

  // A church's round-headed opening: a stone frame, glass in it with a bar down and two across, or louvres (kind 1: a tower's sound holes)
  function archedWindow(B, { on, s, y, w, h, kind }) {
    const F = wallFrame(on[0], on[1]), r = w / 2, N = 8, spring = y + h - r, e = Math.min(0.14, w * 0.25);
    const at = (q, k, out) => { const t = Math.PI * (1 - k / N), [x, z] = onWall(F, s + Math.cos(t) * q, out); return [x, spring + Math.sin(t) * q, z]; };
    const bucket = kind ? 'trim' : 'glass', dark = { colour: [0.035, 0.028, 0.022] }, frame = { colour: [0.44, 0.43, 0.4] };
    const P = (q, yy, out) => { const [x, z] = onWall(F, s + q, out); return [x, yy, z]; };
    B.quad(bucket, P(-r, y, 0.02), P(r, y, 0.02), P(r, spring, 0.02), P(-r, spring, 0.02), undefined, dark);
    for (let k = 0; k < N; k++) {
      B.tri(bucket, P(0, spring, 0.02), at(r, k + 1, 0.02), at(r, k, 0.02), undefined, dark);
      B.quad('trim', at(r, k, 0.06), at(r, k + 1, 0.06), at(r + e, k + 1, 0.06), at(r + e, k, 0.06), undefined, frame);
    }
    for (const q of [-1, 1]) pbox(B, F, s + Math.min(q * r, q * (r + e)), s + Math.max(q * r, q * (r + e)), 0, 0.06, y, spring, frame.colour, 'fe');
    pbox(B, F, s - r - e, s + r + e, 0, 0.14, y - 0.12, y, TRIM.sill, 'fet');
    if (kind) { if (w > 0.6) for (let yy = y + 0.12; yy < spring; yy += 0.22) pbox(B, F, s - r, s + r, 0.02, 0.07, yy, yy + 0.07, [0.12, 0.075, 0.045], 'ft'); return; }
    pbox(B, F, s - 0.025, s + 0.025, 0.02, 0.045, y, y + h, TRIM.darkFrame, 'f');
    for (const f of [0.35, 0.7]) pbox(B, F, s - r, s + r, 0.02, 0.04, y + h * f - 0.02, y + h * f + 0.02, TRIM.darkFrame, 'f');
  }
  // A tower's clock: a pale disc in a dark ring, twelve strokes, its hands at ten past ten
  function clockFace(B, { on, s, y, r }) {
    const F = wallFrame(on[0], on[1]), N = 20, P = (a, q, out) => { const [x, z] = onWall(F, s + Math.sin(a) * q, out); return [x, y + Math.cos(a) * q, z]; };
    const pale = { colour: [0.62, 0.6, 0.53] }, dark = { colour: [0.05, 0.045, 0.045] }, gold = { colour: [0.45, 0.3, 0.08] };
    for (let k = 0; k < N; k++) {
      const a = (2 * Math.PI * k) / N, b = (2 * Math.PI * (k + 1)) / N;
      B.tri('trim', P(0, 0, 0.05), P(b, r, 0.05), P(a, r, 0.05), undefined, pale);
      B.quad('trim', P(a, r, 0.07), P(b, r, 0.07), P(b, r * 1.09, 0.07), P(a, r * 1.09, 0.07), undefined, dark);
    }
    const stroke = (a, q0, q1, w, c) => { const u = [Math.cos(a) * w, -Math.sin(a) * w], T = (q, t) => { const [x, z] = onWall(F, s + Math.sin(a) * q + u[0] * t, 0.08); return [x, y + Math.cos(a) * q + u[1] * t, z]; }; B.quad('trim', T(q0, -1), T(q0, 1), T(q1, 1), T(q1, -1), undefined, c); };
    for (let k = 0; k < 12; k++) stroke((Math.PI * k) / 6, r * 0.78, r * 0.94, r * (k % 3 ? 0.025 : 0.045), dark);
    stroke((2 * Math.PI * 10.17) / 12, -r * 0.12, r * 0.52, r * 0.05, gold);
    stroke(Math.PI / 3, -r * 0.14, r * 0.76, r * 0.035, gold);
  }
  // A cross of iron on a ball, on a tower's tip
  function towerCross(B, [x, y, z]) {
    const F = wallFrame([x - 0.5, z], [x + 0.5, z]), c = [0.42, 0.28, 0.07];
    pbox(B, F, 0.47, 0.53, -0.03, 0.03, y - 0.2, y + 1.7, TRIM.cap, 'fke');
    pbox(B, F, 0.34, 0.66, -0.16, 0.16, y + 0.1, y + 0.42, c, 'fketu');
    pbox(B, F, 0.12, 0.88, -0.03, 0.03, y + 1.15, y + 1.22, TRIM.cap, 'fketu');
  }

  // A village fountain: a trough of stone, its rim round the water, the column with its spout at one end
  function trough(B, [ax, az, bx, bz, w, y]) {
    const F = wallFrame([ax, az], [bx, bz]), L = F.len, h = w / 2, t = Math.min(0.16, w * 0.16), stone = [0.36, 0.35, 0.32], rim = [0.41, 0.4, 0.37];
    for (const [s0, s1, o0, o1, faces] of [[0, L, h - t, h, 'fkt'], [0, L, -h, t - h, 'fkt'], [0, t, t - h, h - t, 'etf'], [L - t, L, t - h, h - t, 'etf']]) {
      pbox(B, F, s0, s1, o0, o1, y - 0.4, y + 0.6, stone, faces + 'e'); pbox(B, F, s0 - 0.03, s1 + 0.03, o0 - 0.02, o1 + 0.02, y + 0.6, y + 0.66, rim, 'fketu');
    }
    pbox(B, F, t, L - t, t - h, h - t, y + 0.4, y + 0.52, [0.03, 0.06, 0.06], 't');
    const m = Math.min(0.42, w * 0.4) / 2;
    pbox(B, F, 0.02, 0.02 + 2 * m, -m, m, y, y + 1.55, stone, 'fke'); pbox(B, F, -0.03, 0.07 + 2 * m, -m - 0.05, m + 0.05, y + 1.55, y + 1.68, rim, 'fketu');
    pbox(B, F, 2 * m, 2 * m + 0.42, -0.025, 0.025, y + 1.08, y + 1.13, TRIM.cap, 'fketu');
  }

  // A railing round a flat roof (a terrace): a parapet of boards in the railing's colour along its free edges
  function terrace(B, part) {
    const R = outwardRing(part.ring);
    for (let i = 0; i < R.length; i++) {
      const F = wallFrame(R[i], R[(i + 1) % R.length]);
      if (F.len < 0.5) continue;
      const [x, z] = onWall(F, F.len / 2, 0.3);
      if (coverAt(part, x, z) >= part.top - 0.05) continue;
      railing(B, F, 0, F.len, -0.06, part.top, { rail: part.railing, panel: part.railing, pitch: 0.16 });
    }
  }

  // A glazed corner room: a pane before a wall's stretch, dark frames round it and a mullion every 1.3 m
  function glazing(B, house, Gz) {
    const F = wallOut(house, Gz.on[0], Gz.on[1]), P = (s, y) => { const [x, z] = onWall(F, s, 0.06); return [x, y, z]; };
    B.quad('glass', P(Gz.s0, Gz.y0), P(Gz.s1, Gz.y0), P(Gz.s1, Gz.y1), P(Gz.s0, Gz.y1));
    const n = Math.max(1, Math.round((Gz.s1 - Gz.s0) / 1.3)), c = [0.07, 0.075, 0.08];
    for (let k = 0; k <= n; k++) { const s = Gz.s0 + ((Gz.s1 - Gz.s0) * k) / n; bar(B, F, s - 0.05, s + 0.05, 0.02, 0.1, Gz.y0, Gz.y1, c); }
    bar(B, F, Gz.s0, Gz.s1, 0.02, 0.12, Gz.y0 - 0.08, Gz.y0, c);
    bar(B, F, Gz.s0, Gz.s1, 0.02, 0.1, Gz.y1, Gz.y1 + 0.08, c);
  }

  // A yurt's roof (a part's `cone`): a cone of canvas from the walls' top (a little out over them) to its crown `part.cone`
  // over it
  const CANVAS = [0.55, 0.54, 0.5];
  function cone(B, part) {
    const R = part.ring, n = R.length;
    const cx = R.reduce((s, p) => s + p[0], 0) / n, cz = R.reduce((s, p) => s + p[1], 0) / n;
    const out = (p) => { const dx = p[0] - cx, dz = p[1] - cz, l = Math.hypot(dx, dz) || 1; return [p[0] + (dx / l) * 0.25, part.top - 0.08, p[1] + (dz / l) * 0.25]; };
    const apex = [cx, part.top + part.cone, cz];
    for (let i = 0; i < n; i++) triUp(B, 'trim', [out(R[i]), out(R[(i + 1) % n]), apex], true, { colour: CANVAS });
  }

  // A chimney: a rendered stack from under the roof to `top`, its dark cap
  function chimney(B, house, [x, z, top]) {
    const F = wallFrame([x - 0.35, z], [x + 0.35, z]);
    let low = Infinity;
    for (const [dx, dz] of [[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.3], [0.35, 0.3]]) {
      for (const R of house.roofs) { const y = roofY(R, x + dx, z + dz); if (y !== null) low = Math.min(low, y); }
    }
    if (!Number.isFinite(low)) return;
    pbox(B, F, 0, 0.7, -0.3, 0.3, low - 0.2, top, TRIM.chimney, 'fke');
    pbox(B, F, -0.08, 0.78, -0.38, 0.38, top, top + 0.1, TRIM.cap, 'fket');
  }

  // How a house modelled by hand wants the walls' material (all closed): render and logs, `s` the two ends along a wall, `y` the
  // heights of its piece's four corners (its foot from left to right, its top from right to left); whether there are decals
  const skin = {
    render: ([a, b], y) => y.map((h, i) => [i === 0 || i === 3 ? a : b, h - CLOSED]),
    logs: ([a, b], y) => y.map((h, i) => [i === 0 || i === 3 ? a : b, h - CLOSED - TIMBER]),
    ground: groundHeight,
    decals: () => !!atlas && (atlas.onPhone || !QUALITY.simpleMaterials)
  };

  /** A thin oriented box collider at world heights (js/buildings.js): its middle, half sizes, the long axis (cs, −sn) */
  function obb(cx, cz, hx, hz, cs, sn, y0, y1) {
    const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
    return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
  }
  /** The colliders of a house OpenStreetMap does not have: a thin box along every wall of its outline's rings */
  function outlineColliders(house) {
    const out = [], tops = house.roofs.flatMap((R) => R.tris.flatMap((t) => [t[1], t[4], t[7]]));
    const top = Math.max(...house.parts.map((p) => p.top ?? -Infinity), ...tops);
    for (const ring of outlineRings(house)) {
      const R = outwardRing(ring);
      for (let i = 0; i < R.length; i++) {
        const F = wallFrame(R[i], R[(i + 1) % R.length]);
        if (F.len < 0.2) continue;
        const [cx, cz] = onWall(F, F.len / 2, -0.15);
        out.push(obb(cx, cz, F.len / 2, 0.15, F.u[0], -F.u[1], house.base, top));
      }
    }
    return out;
  }

  /**
   * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
   * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
   * within 0.4 m of the walls); a house OpenStreetMap does not have returns its outline's walls. With a `streamer`
   * (js/residential-buildings.js) the houses are handed to it to build near the camera, a selection of them (`indices`) at
   * a time, and only the colliders come back.
   */
  function build(scene, { streamer, indices } = {}) {
    if (streamer) {
      streamer.add(HOUSES, { outwardRing, partTop, build: (target, selection) => build(target, { indices: selection }).group });
      return { colliders: [...HOUSES.flatMap((house) => house.id ? [] : outlineColliders(house)), ...(barriers?.() || [])] };
    }
    const root = new THREE.Group();
    root.name = name;
    root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
    const B = new Builder({ atlas: atlas?.cells, atlasSize: atlas?.size, walls: 'walls', name }), M = materials();
    const colliders = [];
    for (const hi of indices ?? HOUSES.keys()) {
      const house = HOUSES[hi];
      if (house.hand) {
        hand[house.hand](B, house, skin);
        if (!house.extra) { for (const R of house.roofs) roof(B, R); continue; }
      }
      if (house.faces) for (const f of house.faces) face(B, hi, house, f);
      for (const [x, z, y] of house.posts || []) {
        const g = groundHeight(x, z), F = wallFrame([x - 0.09, z], [x + 0.09, z]);
        if (y - g > 1) pbox(B, F, 0, 0.18, -0.09, 0.09, g - 0.3, y - 0.05, TRIM.timber, 'fke');
      }
      house.parts.forEach((part, pi) => {
        if (house.faces) return; // (drawn by its walls)
        if (part.stack) { stack(B, house, part); return; }
        if (part.deck) { deck(B, part); return; }
        const R = outwardRing(part.ring);
        for (let i = 0; i < R.length; i++) {
          const F = wallFrame(R[i], R[(i + 1) % R.length]);
          if (F.len >= 0.05) wall(B, hi, house, pi, F);
        }
        if (part.cone) cone(B, part);
        else if (part.top !== undefined) flatRoof(B, R, part.top);
        if (part.railing) terrace(B, part);
      });
      for (const t of house.steps || []) stepWall(B, house, t);
      for (const c of house.cliffs || []) cliff(B, hi, house, c);
      for (const R of house.roofs) roof(B, R);
      const Cn = house.cornice;
      if (Cn) for (const p of house.parts) if (p.top !== undefined && solid(p)) slab(B, p, Cn.out, Cn.thick, Cn.colour, p.top);
      for (const Bl of house.balconies || []) balcony(B, house, Bl);
      for (const Dr of house.doors || []) door(B, house, Dr);
      for (const Ch of house.chimneys || []) chimney(B, house, Ch);
      for (const Aw of house.arched || []) archedWindow(B, Aw);
      for (const Tr of house.troughs || []) trough(B, Tr);
      for (const Cl of house.clocks || []) clockFace(B, Cl);
      for (const Cr of house.crosses || []) towerCross(B, Cr);
      for (const Gz of house.glazing || []) glazing(B, house, Gz);
      if (M.decal || (atlas?.lazy && (atlas.onPhone || !QUALITY.simpleMaterials))) for (const Lt of house.letters || []) {
        const F = wallOut(house, Lt.on[0], Lt.on[1]);
        B.decal(F, Lt.s - Lt.w / 2, Lt.s + Lt.w / 2, Lt.o ?? 0.04, Lt.y0, Lt.y1, Lt.key);
      }
      if (!indices && !house.id) colliders.push(...outlineColliders(house));
    }
    if (atlas?.lazy && B.buckets.has('decal')) M.decal = decalMaterial(atlasTexture());
    if (!indices && barriers) colliders.push(...barriers());
    root.add(...B.meshes(M));
    scene.add(root);
    return { group: root, colliders };
  }

  return { build, doorSill, outlineColliders };
}
