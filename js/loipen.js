import * as THREE from 'three/webgpu';
import { cameraPosition, distance, float, fract, max, mix, mx_noise_float, positionGeometry, positionLocal, positionWorld, smoothstep, uv, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LOIPEN } from './loipe-paths.js';
import { drapeSteps, drapeTrail, groundHeight, inOpening, trailFloor, trodWide } from './terrain.js';
import { ACROSS, closedUp, narrowAt } from './loipe-narrows.js';
import { LOIPE_LIFT } from './snow-surface.js';
import { winter, packedSnow } from './season.js';
import { snowDepth } from './ski-pistes.js';
import { QUALITY, REGION_ALL } from './quality.js';
import { chunkedMeshSteps } from './scene-culling.js';
import { finish } from './steps.js';
import { bumpedNormal, FULL_DAY, groomSample, loipeBase, trackMarks, wearSince } from './groom-map.js';
import { SETTER } from './track-setter.js';
import { worldReady } from './world-ready.js';
import { buildLoipeWalls } from './loipe-walls.js';
import { clearable } from './course-clear.js';
import { atlasCanvas, canvasTexture } from './building-kit.js';
import { DAVOS_DATA } from './davos-geodata.js';
import { stakeObstacles, stakeSpot } from './signpost-sites.js';

// The cross-country ski trails of Davos (OSM piste:type=nordic in js/davos-geodata.js: the Landwasser and Flüela
// trails, the Sertig and Dischma, the Nachtloipe...), groomed into the snow in winter and gone in summer (they fade
// with season.js's `winter`). As groomed: two classic tracks (each two grooves 0.23 m apart), a skating lane in fine
// corduroy, or a skating lane between two classic tracks; laid on the terrain over the roads and paths they share.
// Worn down through the day (js/groom-map.js's snow clock: the grooves blur and break, the skating lane loses its
// cord to the skaters' strokes), freshly groomed again where the player's groomer passes: its tiller combs the old classic
// tracks away, its track setter (js/track-setter.js) presses new ones where it drives.
// Slim larch posts with turquoise tops stand along them every 25-50 m, walls of broken snow along both edges
// (js/loipe-walls.js). The classic trail's measures, its corduroy, the posts and the warning boards: the user's film of the
// Dischma trail (26 December 2026).

// Widths in metres; `skate`: the skating lane [from, to] across the centre line, `tracks`: the classic tracks' centres
export const LAYOUT = { // (also the skiers' lanes, js/cross-country-routes.js)
  classic: { width: 3.4, skate: null, tracks: [-0.75, 0.75] },
  skating: { width: 4.0, skate: [-2.0, 2.0], tracks: [] },
  'classic+skating': { width: 6.5, skate: [-1.9, 1.9], tracks: [-2.6, 2.6] }
};

const PAIR = SETTER.spacing / 2; // a classic track's grooves either side of its middle

const WHOLE = [-1, 1];
/** A trail's line with a point every half metre where it closes up for an underpass (js/loipe-narrows.js) */
function inNarrows(pts) {
  const out = [pts[0], pts[1]];
  for (let i = 2; i < pts.length; i += 2) {
    const [ax, az, bx, bz] = pts.slice(i - 2, i + 2), n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5);
    for (let k = 1; k < n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n; if (narrowAt(x, z)) out.push(x, z); }
    out.push(bx, bz);
  }
  return out;
}

// Strips along each trail: uv.x across (0 left edge, 1 right edge), uv.y along in metres
function* strips(trails, width, region) {
  const geometries = [];
  for (const r of trails) {
    yield;
    const pts = inNarrows(r.pts), positions = [], uvs = [], under = { positions: [], uvs: [] }, n = pts.length / 2;
    let along = 0;
    // (the edges mitred at every corner, so that the grooves run on through the bends)
    const edge = Array.from({ length: n }, (_, i) => {
      const way = (k) => { const dx = pts[k * 2 + 2] - pts[k * 2], dz = pts[k * 2 + 3] - pts[k * 2 + 1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; };
      const a = way(Math.max(0, i - 1)), b = way(Math.min(n - 2, i)), l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1, x = (a[0] + b[0]) / l, z = (a[1] + b[1]) / l;
      const wide = Math.min(1.6, 1 / Math.max(0.1, x * a[0] + z * a[1]));
      return [x * wide, z * wide];
    });
    for (let i = 1; i < n; i++) {
      const ax = pts[i * 2 - 2], az = pts[i * 2 - 1], bx = pts[i * 2], bz = pts[i * 2 + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 0.05) continue;
      if (!region.all && !region.ownsSegment(ax, az, bx, bz)) { along += L; continue; } // (the mobile profile: a cell's own)
      const c = (s) => (s ? [bx, bz] : [ax, az]), p = (s, side) => { const [nx, nz] = edge[s ? i : i - 1], [x, z] = c(s), o = closedUp(side * width / 2, width / 2, x, z); return [x + nx * o, 0, z + nz * o]; };
      const t = (s, side) => [(side + 1) / 2, along + (s ? L : 0)];
      // (through an underpass it lies on its floor; closing up before one in strips, the classic tracks as wide as ever)
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, floor = trailFloor(mx, mz), to = floor === floor ? under : { positions, uvs }, across = narrowAt(ax, az) || narrowAt(bx, bz) ? ACROSS : WHOLE;
      for (let k = 1; k < across.length; k++) {
        const l = across[k - 1], m = across[k];
        // (counter-clockwise seen from above, so that the strips face up)
        to.positions.push(...p(0, l), ...p(1, m), ...p(1, l), ...p(0, l), ...p(0, m), ...p(1, m));
        to.uvs.push(...t(0, l), ...t(1, m), ...t(1, l), ...t(0, l), ...t(0, m), ...t(1, m));
      }
      along += L;
    }
    const made = (from) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(from.positions, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(from.positions.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(from.uvs, 2));
      return g;
    };
    if (positions.length) { const g = made({ positions, uvs }); yield* drapeSteps(geometries, g, { lift: LOIPE_LIFT }, drapeTrail); g.dispose(); }
    if (under.positions.length) {
      const q = under.positions;
      for (let k = 0; k < q.length; k += 3) { const y = trailFloor(q[k], q[k + 2]); q[k + 1] = (y === y ? y : trodWide(q[k], q[k + 2])) + LOIPE_LIFT; }
      const g = made(under);
      g.computeVertexNormals();
      geometries.push(g);
    }
  }
  return geometries.length ? mergeGeometries(geometries, false) : null;
}

export function createLoipeMaterial({ width, skate, tracks }) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, metalness: 0, transparent: true, depthWrite: false });
  const across = uv().x.sub(0.5).mul(width); // metres from the centre line
  const along = uv().y;
  // (the mobile profile, js/quality.js simpleMaterials: the groomed lane with its grooves, no noise, wear or bumps)
  if (QUALITY.simpleMaterials) {
    const groove = (c) => smoothstep(0.07, 0.035, across.sub(c).abs());
    let shade = float(0);
    for (const track of tracks) shade = shade.max(groove(track - PAIR).max(groove(track + PAIR)).mul(0.6));
    // (the corduroy close by, no more)
    shade = shade.max(smoothstep(0.28, 0.5, fract(across.div(0.09)).sub(0.5).abs()).mul(0.16).mul(smoothstep(26, 8, distance(positionWorld, cameraPosition))));
    const g = groomSample(), marks = trackMarks(g.d);
    shade = mix(shade, marks.shade, g.inside.max(marks.plate));
    m.colorNode = mix(vec3(0.7, 0.75, 0.84), vec3(0.3, 0.38, 0.55), shade);
    m.opacityNode = smoothstep(width / 2, width / 2 - 0.1, across.abs()).mul(packedSnow);
    return m;
  }
  const sparkle = mx_noise_float(positionWorld.xz.mul(4)).mul(0.5).add(0.5);
  // Groomed last: by the night shift (loipeBase, groom-map.js) or, where the player's tiller passed since, then. The
  // day's skiers wear it down (a little slower than the pistes): the classic grooves blur and break, the skating lane
  // loses its corduroy to the skaters' strokes and turns uneven.
  const g = groomSample();
  const marks = trackMarks(g.d, wearSince(g.s, FULL_DAY * 1.25));
  const combed = g.inside.max(marks.plate); // (the tiller has been here since, or one of the setter's plates beside it)
  const wear = wearSince(mix(loipeBase, max(loipeBase, g.s), combed), FULL_DAY * 1.25);
  const fresh = smoothstep(0.35, 0.02, wear);
  const dist = distance(positionWorld, cameraPosition);
  const near = smoothstep(70, 15, dist);
  // Groomed snow is compacted and a little greyer and bluer than the fresh powder around it
  let snow = mix(vec3(0.66, 0.71, 0.8), vec3(0.76, 0.8, 0.88), sparkle);
  let shade = float(0);
  let height = float(0);
  if (skate) {
    const lane = smoothstep(skate[0], skate[0] + 0.15, across).mul(smoothstep(skate[1], skate[1] - 0.15, across));
    // The groomer's corduroy: ridges along the lane
    const ridge = smoothstep(0.3, 0.5, fract(across.div(0.09)).sub(0.5).abs());
    shade = shade.max(lane.mul(ridge).mul(0.22).mul(fresh).mul(float(1).sub(marks.plate)));
    // The skaters' strokes: edges pushed off at ~20° to both sides, in broken, overlapping lines
    const side = across.abs();
    const stroke = (k, o) => {
      const s = fract(along.add(side.mul(k)).div(1.7).add(o));
      const line = smoothstep(0.07, 0.0, s.sub(0.5).abs());
      const broken = smoothstep(0.45, 0.65, mx_noise_float(vec2(along.mul(0.45), side.mul(1.3).add(o * 7))).mul(0.5).add(0.5));
      return line.mul(broken);
    };
    const strokes = stroke(2.7, 0).max(stroke(3.2, 0.37)).mul(smoothstep(0.05, 0.5, wear)).mul(near).mul(lane);
    shade = shade.max(strokes.mul(0.3));
    // Uneven: lumps and churned snow
    height = height.add(mx_noise_float(vec2(along.mul(0.5), across.mul(0.9))).mul(0.05).add(mx_noise_float(positionWorld.xz.mul(2.5)).mul(0.012)).mul(smoothstep(0.15, 1.0, wear)).mul(lane));
  }
  {
    // The tiller's corduroy between and beside the tracks (the skating lane has its own), crumbs of snow strewn over it
    const beside = skate ? smoothstep(skate[1] - 0.1, skate[1] + 0.05, across.abs()) : float(1);
    const ridge = smoothstep(0.28, 0.5, fract(across.div(0.075)).sub(0.5).abs());
    shade = shade.max(ridge.mul(0.26).mul(fresh.mul(0.75).add(0.25)).mul(near).mul(beside).mul(float(1).sub(combed)));
    const crumb = smoothstep(0.5, 0.62, mx_noise_float(positionWorld.xz.mul(7))).mul(near);
    shade = shade.mul(float(1).sub(crumb.mul(0.8)));
    snow = mix(snow, vec3(0.86, 0.89, 0.95), crumb.mul(0.7));
  }
  for (const track of tracks) {
    // Two grooves 0.23 m apart (centre to centre), set deep in shadow; with the day they wander, widen, fill with
    // loose snow and break up
    const wobble = mx_noise_float(vec2(along.mul(0.35), track)).mul(0.05).mul(wear);
    const soft = wear.mul(0.06);
    const groove = (c) => smoothstep(soft.add(0.055), float(0.028).sub(soft.mul(0.4)), across.sub(c).sub(wobble).abs());
    const breaks = mix(float(1), smoothstep(0.3, 0.65, mx_noise_float(vec2(along.mul(0.6), track * 3)).mul(0.5).add(0.5)), smoothstep(0.15, 0.9, wear));
    shade = shade.max(groove(track - PAIR).max(groove(track + PAIR)).mul(mix(float(0.7), float(0.3), smoothstep(0.0, 1.0, wear))).mul(breaks).mul(float(1).sub(combed)));
  }
  if (tracks.length) {
    // Trodden: scuffs, herringbone and pole marks across the trail
    const scuff = smoothstep(0.55, 0.8, mx_noise_float(vec2(along.mul(0.5), across.mul(2.5))).mul(0.5).add(0.5));
    shade = shade.max(scuff.mul(smoothstep(0.1, 0.8, wear)).mul(0.24).mul(near.mul(0.6).add(0.4)));
  }
  // The low berms the groomer leaves along both edges cast a soft shadow line (trodden flat with the day)
  const berm = smoothstep(width / 2 - 0.45, width / 2 - 0.15, across.abs()).mul(smoothstep(width / 2, width / 2 - 0.12, across.abs()));
  shade = shade.max(berm.mul(mix(float(0.35), float(0.15), smoothstep(0.2, 1.0, wear))));
  // Where the tiller combed the trail outside its skating lane: its corduroy, across the groomer's own way; then the tracks
  // the setter pressed
  const inLane = skate ? smoothstep(skate[0], skate[0] + 0.15, across).mul(smoothstep(skate[1], skate[1] - 0.15, across)) : float(0);
  const cord = smoothstep(0.3, 0.5, fract(g.u.div(0.12)).sub(0.5).abs()).mul(0.2).mul(fresh).mul(near.mul(0.7).add(0.3));
  shade = shade.max(cord.mul(g.inside).mul(float(1).sub(inLane)).mul(float(1).sub(marks.plate))).max(marks.shade.mul(0.9));
  snow = mix(snow, vec3(0.3, 0.38, 0.55), shade);
  m.colorNode = snow;
  if (skate) m.normalNode = bumpedNormal(height);
  // Soft edges into the snow around; only in winter
  const edge = smoothstep(width / 2, width / 2 - 0.1, across.abs());
  m.opacityNode = edge.mul(packedSnow);
  return m;
}

// Trail marker posts: a slim larch post every 25-50 m along the trails, its top 28 cm painted turquoise, few of them upright; only in winter
// (they come out with the snow: scaled to nothing in summer by `winter`)
function createPostMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
  const top = smoothstep(1.51, 1.53, positionGeometry.y); // the post is 1.8 m tall: the top 0.28 m
  const grain = mx_noise_float(positionGeometry.mul(vec3(30, 2, 30))).mul(0.5).add(0.5);
  const wood = mix(vec3(0.34, 0.24, 0.16), vec3(0.5, 0.39, 0.28), grain);
  m.colorNode = mix(wood, vec3(0.0, 0.42, 0.33), top);
  m.positionNode = positionLocal.mul(winter);
  return m;
}

/** Where the trail marker posts stand: beside the trails, and off the streets they cross */
export function postSites(trails) {
  const sites = [], streets = stakeObstacles(DAVOS_DATA);
  let n = 0;
  let seed = 1;
  const rand = () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 1) >>> 0) / 4294967296;
  for (const r of trails) {
    const width = (LAYOUT[r.grooming] || LAYOUT['classic+skating']).width;
    let next = 10 + rand() * 20, along = 0;
    for (let i = 2; i < r.pts.length; i += 2) {
      const ax = r.pts[i - 2], az = r.pts[i - 1], bx = r.pts[i], bz = r.pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      while (L > 0 && next <= along + L) {
        const t = (next - along) / L, nx = -(bz - az) / L, nz = (bx - ax) / L;
        // Alternating sides, a little off the berm
        const side = n++ % 2 ? 1 : -1, off = width / 2 + 0.85, yaw = rand() * Math.PI;
        const spot = stakeSpot(streets, (d, s) => { const f = t + d / L; return f < 0 || f > 1 ? null : { x: ax + (bx - ax) * f + nx * off * s, z: az + (bz - az) * f + nz * off * s }; }, side);
        if (spot && !inOpening(spot.x, spot.z, 0.7)) sites.push({ ...spot, y: groundHeight(spot.x, spot.z), yaw });
        next += 25 + rand() * 25;
      }
      along += L;
    }
  }
  return sites;
}
function buildPosts(trails) {
  const sites = postSites(trails);
  if (!sites.length) return null;
  const geometry = new THREE.CylinderGeometry(0.026, 0.03, 1.8, 6);
  geometry.translate(0, 0.9, 0);
  const mesh = new THREE.InstancedMesh(geometry, createPostMaterial(), sites.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), lean = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  sites.forEach((p, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, p.y - 0.25, p.z), q.setFromAxisAngle(lean.set(Math.cos(p.yaw * 2), 0, Math.sin(p.yaw * 2)), 0.1 * (p.yaw / Math.PI) ** 2), one))); // 0.25 m in the snow
  mesh.name = 'Loipen posts';
  mesh.castShadow = mesh.receiveShadow = true;
  return clearable(mesh, sites);
}

// Before the blind crest above the houses at 1695 m, for those who come down the valley: two yellow boards on a post
const WARNING = { x: 3837.4, z: 2168.2, yaw: 0.98 };
function buildWarning() {
  const { canvas, g, cell } = atlasCanvas([512, 1200], { board: [0, 0, 512, 1200] });
  cell('board', (w) => {
    for (const [y, lines] of [[0, ['Gegenverkehr']], [605, ['Achtung', 'Attenzione', 'Attention']]]) {
      g.fillStyle = '#f7e21b'; g.fillRect(0, y, w, 595);
      const tri = (r, c) => { g.fillStyle = c; g.beginPath(); for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / 3; g.lineTo(w / 2 + Math.cos(a) * r, y + 215 + Math.sin(a) * r); } g.fill(); };
      tri(175, '#c4161c'); tri(120, '#f5f3ee');
      g.fillStyle = '#1b1b1b'; g.textAlign = 'center';
      if (!y) { for (const [x, d] of [[-24, 1], [24, -1]]) { g.fillRect(w / 2 + x - 5, 175, 10, 80); g.beginPath(); g.moveTo(w / 2 + x - 17, 215 + d * 30); g.lineTo(w / 2 + x + 17, 215 + d * 30); g.lineTo(w / 2 + x, 215 + d * 60); g.fill(); } }
      else { g.fillRect(w / 2 - 50, y + 235, 78, 16); g.fillRect(w / 2 - 42, y + 200, 38, 36); g.fillRect(w / 2 + 34, y + 226, 14, 28); } // (the groomer)
      g.font = `${lines.length > 1 ? 56 : 66}px Helvetica, Arial, sans-serif`;
      lines.forEach((t, i) => g.fillText(t, w / 2, y + (lines.length > 1 ? 405 + i * 66 : 455)));
    }
  });
  const y = groundHeight(WARNING.x, WARNING.z), group = new THREE.Group(), wood = new THREE.MeshStandardNodeMaterial({ roughness: 0.85 }), face = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, map: canvasTexture(canvas) }), back = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0.4 });
  wood.colorNode = vec3(0.42, 0.29, 0.18); back.colorNode = vec3(0.45, 0.46, 0.47);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.9, 0.05), wood), board = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.17), face), rear = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.17, 0.012), back);
  post.position.y = 0.95; board.position.set(0, 1.35, 0.045); rear.position.set(0, 1.35, 0.036);
  group.add(post, rear, board);
  group.position.set(WARNING.x, y - 0.2, WARNING.z);
  group.rotation.set(0, WARNING.yaw, 0.06);
  group.name = 'Loipen warning';
  return group;
}

const materials = new Map(); // (kind -> its material, one for all cells)
/** The trails' surfaces in the region (all at once, or a cell of the phone's: js/world-stream.js winterBuilders) */
export const loipeSurfaces = (region = REGION_ALL) => finish(loipeSteps(LOIPEN, region));
function* loipeSteps(trails, region) {
  const out = [];
  for (const [kind, layout] of Object.entries(LAYOUT)) {
    const list = trails.filter((t) => (LAYOUT[t.grooming] ? t.grooming : 'classic+skating') === kind);
    const geometry = list.length ? yield* strips(list, layout.width, region) : null;
    if (!geometry) continue;
    if (!materials.has(kind)) materials.set(kind, createLoipeMaterial(layout));
    const surfaces = yield* chunkedMeshSteps(geometry, materials.get(kind), { cell: 2500, setup: (mesh) => {
      mesh.name = `Loipen ${kind}`;
      mesh.receiveShadow = true;
      mesh.renderOrder = 2;
    } });
    out.push(...surfaces, ...snowDepth(surfaces, smoothstep(layout.width / 2, layout.width / 2 - 1.2, uv().x.sub(0.5).mul(layout.width).abs()).mul(packedSnow), LOIPE_LIFT));
  }
  return out;
}

/** `streamed`: without the surfaces, which come cell by cell; `sample`: see loipenSteps */
export const buildLoipen = (scene, options) => finish(loipenSteps(scene, options));
/** The same in steps (js/steps.js). `sample`: one trail of each kind, for the shaders (js/winter-scenery.js) */
export function* loipenSteps(scene, { streamed = false, sample = false } = {}) {
  const group = new THREE.Group();
  group.name = 'Loipen';
  group.userData.terrain = 'absolute'; // draped above
  const trails = sample ? Object.keys(LAYOUT).flatMap((kind) => LOIPEN.filter((t) => (LAYOUT[t.grooming] ? t.grooming : 'classic+skating') === kind).slice(0, 1)) : LOIPEN;
  if (!streamed) group.add(...(yield* loipeSteps(trails, REGION_ALL)));
  yield;
  const posts = buildPosts(trails);
  if (posts) group.add(posts);
  yield;
  const walls = buildLoipeWalls(trails.map((t) => ({ pts: t.pts, half: (LAYOUT[t.grooming] || LAYOUT['classic+skating']).width / 2 })));
  group.add(walls.group, buildWarning());
  group.userData.update = walls.update;
  group.userData.stats = { trails: trails.length, posts: posts ? posts.count : 0 };
  // Not drawn at all in summer (the trails and posts are faded out then); drawn while the loading screen compiles the
  // shaders (js/world-ready.js), so that switching to winter doesn't stall on them
  Object.defineProperty(group, 'visible', {
    get: () => winter.value > 0 || !worldReady() || !!group.userData.introduced, // (js/winter-scenery.js)
    set() {}
  });
  scene.add(group);
  return group;
}
