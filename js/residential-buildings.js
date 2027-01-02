import { buildTurn } from './build-turns.js';
import * as THREE from 'three/webgpu';
import { abs, attribute, floor, fract, normalWorld, positionWorld, step } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, disposeBuildingMaterial, flatRoof, litWindow, nightGlow, twoTones } from './building-kit.js';
import { snowyRoof } from './season.js';
import { releaseRenderState } from './gpu-memory.js';
import { cellDistance, cellKey } from './world-cells.js';
import { WorldStreamer } from './world-stream.js';

// A 500 m street cell can hold several whole districts. Keep the much heavier
// balconies, windows and trim local to the next few streets.
const DETAIL_CELL = 250;
const DISTRICT = 3 * DETAIL_CELL;

const roofColours = {
  roof: [0.10, 0.096, 0.092],
  brown: [0.17, 0.085, 0.05],
  tiles: [0.4, 0.13, 0.065],
  slate: [0.21, 0.21, 0.2]
};

// Where a sloping roof changes plane along a wall (most visibly at a gable's ridge).
function wallBreaks(a, b, roof) {
  const breaks = [0, 1];
  if (!roof) return breaks;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  for (const triangle of roof.tris) {
    for (let i = 0; i < 9; i += 3) {
      const j = (i + 3) % 9;
      const x = triangle[i] - a[0], z = triangle[i + 2] - a[1];
      const ex = triangle[j] - triangle[i], ez = triangle[j + 2] - triangle[i + 2];
      const cross = dx * ez - dz * ex;
      if (Math.abs(cross) < 1e-6) continue;
      const t = (x * ez - z * ex) / cross, u = (x * dz - z * dx) / cross;
      if (t > 0.0001 && t < 0.9999 && u >= 0 && u <= 1) breaks.push(t);
    }
  }
  return breaks.sort((a, b) => a - b);
}

export function buildResidentialShell(builder, house, { outwardRing, partTop }) {
  for (const part of house.parts) {
    if (part.deck || part.stack) continue;
    const ring = outwardRing(part.ring);
    const colour = part.colour || house.colour;
    const roof = house.roofs[part.roof];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const breaks = wallBreaks(a, b, roof);
      const point = (t) => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
      for (let j = 1; j < breaks.length; j++) {
        if (breaks[j] - breaks[j - 1] < 0.0001) continue;
        const [x0, z0] = point(breaks[j - 1]), [x1, z1] = point(breaks[j]);
        const top = (x, z) => part.top ?? partTop(house, part, x, z) + 0.06;
        const y0 = top(x0, z0), y1 = top(x1, z1);
        builder.quad('walls', [x0, Math.min(house.base, y0), z0], [x1, Math.min(house.base, y1), z1],
          [x1, y1, z1], [x0, y0, z0], undefined, { colour });
      }
    }
    if (part.top !== undefined) flatRoof(builder, ring, part.top, { colour: roofColours.roof });
  }
  for (const roof of house.roofs) {
    const colour = roof.colour || roofColours[roof.skin] || roofColours.roof;
    for (const t of roof.tris) builder.tri('roof', t.slice(0, 3), t.slice(3, 6), t.slice(6, 9), undefined, { colour });
  }
}

// At a distance, one extrusion per footprint is enough. Keep the house's
// surveyed colour and a dark roof that still picks up the winter snow.
function distantHouse(builder, house, district) {
  let top = house.floor;
  // (a roof on posts: nothing but the roof)
  if (!house.parts.length) { for (const roof of house.roofs) for (const t of roof.tris) builder.tri('walls', t.slice(0, 3), t.slice(3, 6), t.slice(6, 9), undefined, { colour: roof.colour || roofColours.roof }); return; }
  for (const part of house.parts) {
    if (part.deck || part.stack) continue;
    const [x, z] = part.ring[0];
    top = Math.max(top, part.top ?? district.partTop(house, part, x, z));
  }
  for (const outline of [house.outline, ...(house.more || []).map((m) => m.ring)]) {
    const ring = district.outwardRing(outline);
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i], [u, v] = ring[(i + 1) % ring.length];
      builder.quad('walls', [x, house.base, z], [u, house.base, v], [u, top, v], [x, top, z], undefined, { colour: house.colour });
    }
    flatRoof(builder, ring, top, { bucket: 'walls', colour: house.roofs[0]?.colour || roofColours.roof });
  }
}

// The shells' windows at night: a pane in every 2.8 m bay of every 2.9 m storey, on the world's grid, a share of them
// lit. Plain walls by day; from the air at night a district beyond the detail cells no longer goes dark.
function shellWindows() {
  const u = positionWorld.x.mul(normalWorld.z.negate()).add(positionWorld.z.mul(normalWorld.x)).div(2.8);
  const v = positionWorld.y.div(2.9);
  const pane = step(0.3, fract(u)).mul(step(fract(u), 0.7)).mul(step(0.35, fract(v))).mul(step(fract(v), 0.8));
  const wall = step(abs(normalWorld.y), 0.3);
  return litWindow(floor(u), floor(v), 61, { share: 0.3, late: 0.08, tone: twoTones([1.0, 0.8, 0.56], [0.9, 0.92, 1.0], 0.75) })
    .mul(pane).mul(wall).mul(nightGlow());
}

// The districts' houses in a cell, each district's a mesh per material: those of the shared materials (js/house-group.js)
// in one mesh each, a few draws a cell instead of a few a district
export function mergeShared(group) {
  const sets = new Map();
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    if (!o.isMesh || !o.material.userData.shared) return;
    const { attributes, index } = o.geometry;
    const key = [o.material.uuid, o.castShadow, o.receiveShadow, !!index, ...Object.keys(attributes).sort().map((k) => `${k}${attributes[k].itemSize}${attributes[k].array.constructor.name}`)].join();
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(o);
  });
  for (const meshes of sets.values()) {
    if (meshes.length < 2) continue;
    const merged = mergeGeometries(meshes.map((m) => m.geometry), false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, meshes[0].material);
    mesh.name = meshes[0].name;
    mesh.castShadow = meshes[0].castShadow; mesh.receiveShadow = meshes[0].receiveShadow;
    for (const m of meshes) { m.removeFromParent(); m.geometry.dispose(); }
    group.add(mesh);
  }
}

function disposeMaterials(root) {
  const materials = new Set();
  root.traverse((object) => {
    if (object.isMesh && !object.material.userData.shared) materials.add(object.material);
  });
  for (const material of materials) disposeBuildingMaterial(material);
}

// `radius`: the detail cells within this of the look-ahead point (QUALITY.residentialDetailRadius). A district's
// roofed shells come in 350 m before its first detail cell can, and its skyline returns 200 m beyond that.
// `windows`: the shells and the skyline light windows at night (see shellWindows).
export function createResidentialBuildings(scene, compact, { radius = 150, windows = false } = {}) {
  const splitAt = radius + 350, mergeAt = radius + 550;
  const cells = new Map(), districts = new Map();
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.85 });
  material.colorNode = snowyRoof(attribute('color', 'vec3'), 1);
  if (windows) material.emissiveNode = shellWindows();
  let repick = false, share = 1;

  function shell(builder) {
    const group = new THREE.Group();
    group.name = builder.name;
    for (const mesh of builder.meshes({ walls: material, roof: material })) {
      mesh.geometry.deleteAttribute('uv');
      group.add(mesh);
    }
    compact([group]);
    group.updateMatrixWorld(true);
    return group;
  }

  // The far mesh stays available while 250 m cells take over at street level.
  function split(area) {
    for (const cell of area.cells) {
      const builder = new Builder({ name: 'Residential shell' });
      for (const { house, district } of cell.houses) buildResidentialShell(builder, house, district);
      cell.shell = shell(builder);
      shells.add(cell.shell);
    }
    area.far.visible = false;
  }

  function merge(area) {
    area.far.visible = true;
    for (const cell of area.cells) {
      cell.shell.removeFromParent();
      cell.shell.traverse((mesh) => {
        if (!mesh.isMesh) return;
        releaseRenderState(mesh);
        mesh.geometry.dispose();
      });
      cell.shell = null;
    }
  }

  const covered = new Set();
  const shells = new THREE.Group();
  shells.name = 'ResidentialShells';
  shells.userData.terrain = 'absolute';
  scene.add(shells);
  const streamer = new WorldStreamer({
    scene, cell: DETAIL_CELL, radius, hysteresis: Math.max(100, radius / 4), name: 'ResidentialDetails',
    // The usual 40 m step for streets would swallow most of the 45 m look-ahead.
    pickDistance: 15, pickInterval: 200,
    centerWorld: false, includeCell: (key) => !!cells.get(key)?.shell,
    onAdded: (_objects, _colliders, cell) => {
      cells.get(cell.key).shell.visible = false;
    }
  });
  streamer.addBuilder({
    name: 'houses',
    async build(_region, cell) {
      const { shell, selections } = cells.get(cell.key);
      const group = new THREE.Group();
      try {
        let first = true;
        for (const [district, indices] of selections) {
          // Yield between districts, but publish the finished cell right away.
          if (!first) await buildTurn(24);
          if (!cell.live) break;
          compact([district.build(group, indices)]);
          first = false;
        }
      } catch (error) {
        group.traverse((object) => object.geometry?.dispose());
        disposeMaterials(group);
        throw error;
      }
      mergeShared(group);
      return {
        objects: [group],
        dispose() {
          disposeMaterials(group);
          shell.visible = true;
        }
      };
    }
  });
  return {
    covered,
    add(houses, district) {
      houses.forEach((house, index) => {
        const [x, z] = house.outline[0];
        const key = cellKey(Math.floor(x / DETAIL_CELL), Math.floor(z / DETAIL_CELL));
        if (!cells.has(key)) {
          const i = Math.floor(x / DISTRICT), j = Math.floor(z / DISTRICT), id = cellKey(i, j);
          if (!districts.has(id)) districts.set(id, { i, j, cells: [] });
          const cell = { key, houses: [], selections: new Map() };
          districts.get(id).cells.push(cell);
          cells.set(key, cell);
        }
        const cell = cells.get(key);
        if (!cell.selections.has(district)) cell.selections.set(district, []);
        cell.selections.get(district).push(index);
        cell.houses.push({ house, district });
        if (house.id) covered.add(house.id);
        for (const id of house.also || []) covered.add(id);
      });
    },
    finishShells() {
      for (const area of districts.values()) {
        const builder = new Builder({ name: 'Residential skyline' });
        for (const cell of area.cells) for (const { house, district } of cell.houses) distantHouse(builder, house, district);
        area.far = shell(builder);
        shells.add(area.far);
      }
    },
    update(x, z) {
      let closest = null, distance = splitAt;
      for (const area of districts.values()) {
        const d = cellDistance(area.i, area.j, x, z, DISTRICT);
        if (area.far.visible && d < distance) { closest = area; distance = d; }
      }
      if (closest) split(closest);
      // A newly split area may contain a detail cell even if the player stood still.
      streamer.update(x, z, null, !!closest || repick);
      repick = false;
      for (const area of districts.values()) {
        if (area.far.visible || cellDistance(area.i, area.j, x, z, DISTRICT) <= mergeAt) continue;
        if (!area.cells.some((cell) => streamer.cells.has(cell.key))) merge(area);
      }
      return !!closest || this.pending;
    },
    /**
     * Builds the detail cells within `near` of (x, z) before the first frame, so that the start's street needs no
     * pop-in; the rest of the radius follows while playing.
     */
    async prime(x, z, near = radius) {
      streamer.radius = Math.min(near, radius);
      try {
        while (this.update(x, z)) await (streamer.busy || new Promise((resolve) => setTimeout(resolve, 0)));
      } finally {
        streamer.radius = radius * share;
        repick = true;
      }
    },
    get pending() { return !!streamer.busy || streamer.queue.length > 0; },
    /** Fewer houses in detail: this share of the radius (js/quality.js LEVELS) */
    reach(part) { share = part; streamer.radius = radius * share; repick = true; },
    info() { return { ...streamer.info(), shells: cells.size }; }
  };
}
