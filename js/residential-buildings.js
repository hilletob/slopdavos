import * as THREE from 'three/webgpu';
import { attribute } from 'three/tsl';
import { Builder, disposeBuildingMaterial, flatRoof } from './building-kit.js';
import { snowyRoof } from './season.js';
import { cellKey } from './world-cells.js';
import { WorldStreamer } from './world-stream.js';

// A 500 m street cell can hold several whole districts. Keep the much heavier
// balconies, windows and trim local to the next few streets.
const DETAIL_CELL = 250;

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
    const colour = roofColours[roof.skin] || roofColours.roof;
    for (const t of roof.tris) builder.tri('roof', t.slice(0, 3), t.slice(3, 6), t.slice(6, 9), undefined, { colour });
  }
}

function disposeMaterials(root) {
  const materials = new Set();
  root.traverse((object) => {
    if (object.isMesh) materials.add(object.material);
  });
  for (const material of materials) disposeBuildingMaterial(material);
}

export function createResidentialBuildings(scene, compact) {
  const cells = new Map();
  const covered = new Set();
  const shells = new THREE.Group();
  shells.name = 'ResidentialShells';
  shells.userData.terrain = 'absolute';
  scene.add(shells);
  const streamer = new WorldStreamer({
    scene, cell: DETAIL_CELL, radius: 150, hysteresis: 100, name: 'ResidentialDetails',
    centerWorld: false, includeCell: (key) => cells.has(key),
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
        for (const [district, indices] of selections) {
          if (!cell.live) break;
          compact([district.build(group, indices)]);
          // Let the browser draw and reclaim a district's scratch geometry before starting the next one.
          await new Promise((resolve) => setTimeout(resolve, 24));
        }
      } catch (error) {
        group.traverse((object) => object.geometry?.dispose());
        disposeMaterials(group);
        throw error;
      }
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
          cells.set(key, { builder: new Builder({ name: `Residential shell ${key}` }), selections: new Map() });
        }
        const cell = cells.get(key);
        if (!cell.selections.has(district)) cell.selections.set(district, []);
        cell.selections.get(district).push(index);
        buildResidentialShell(cell.builder, house, district);
        if (house.id) covered.add(house.id);
        for (const id of house.also || []) covered.add(id);
      });
    },
    finishShells() {
      const walls = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.85 });
      const roof = new THREE.MeshStandardNodeMaterial({ roughness: 0.85 });
      roof.colorNode = snowyRoof(attribute('color', 'vec3'), 1);
      for (const cell of cells.values()) {
        cell.shell = new THREE.Group();
        for (const mesh of cell.builder.meshes({ walls, roof })) {
          mesh.geometry.deleteAttribute('uv'); // both shell materials use only vertex colours
          cell.shell.add(mesh);
        }
        delete cell.builder;
        shells.add(cell.shell);
      }
      compact([shells]);
    },
    update(x, z) { streamer.update(x, z); },
    get pending() { return !!streamer.busy || streamer.queue.length > 0; },
    info() { return { ...streamer.info(), shells: cells.size }; }
  };
}
