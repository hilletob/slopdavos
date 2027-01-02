// js/horizon.js
// What lies behind a mountain isn't drawn. From the valley floor most of what the view frustum holds beyond a few
// kilometres (Wiesen's houses from Davos, the Flüela's streams) is hidden by the relief, and still cost its draws.
// The horizon round the camera is kept per direction: how steeply one has to look up, at each distance, to see over the
// ground up to there. A box is hidden when its top stays below that in every direction it spans.
//
// Everything errs towards drawing: the ground counts MARGIN lower and the box MARGIN higher than they are (the coarse
// far terrain, the camera's way since the horizon was taken), nothing nearer than NEAR hides anything, and a direction
// hides only what its neighbours hide too.

const BINS = 512, NEAR = 300, STEP = 64, MARGIN = 10; // directions; m
const MOVE = 25, SLACK = 40; // m the camera goes before the horizon is taken anew; allowed for in the angles
const BINS_PER_FRAME = 64;
const TAU = Math.PI * 2;

/**
 * `grid`: { heights, cols, rows, cell, minX, minZ } (js/terrain.js TERRAIN); `reach`: m looked out to.
 * Returns { update(x, y, z), hides(box), info() }: update() every frame with the camera's place.
 */
export function createHorizon(grid, { reach = 16000 } = {}) {
  const steps = Math.ceil((reach - NEAR) / STEP);
  const make = () => ({ x: Infinity, y: 0, z: 0, slope: new Float32Array(BINS * steps) });
  let now = make(), next = make(), bin = -1;

  const sweep = (h, b) => {
    const { heights, cols, rows, cell, minX, minZ } = grid;
    const a = b / BINS * TAU, dx = Math.cos(a), dz = Math.sin(a);
    let steepest = -Infinity;
    for (let s = 0; s < steps; s++) {
      const d = NEAR + s * STEP;
      const i = Math.round((h.x + dx * d - minX) / cell), j = Math.round((h.z + dz * d - minZ) / cell);
      if (i >= 0 && j >= 0 && i < cols && j < rows) {
        const rise = heights[j * cols + i] - MARGIN - h.y;
        steepest = Math.max(steepest, rise / (rise > 0 ? d + SLACK : d - SLACK));
      }
      h.slope[b * steps + s] = steepest;
    }
  };
  const start = (h, x, y, z) => { h.x = x; h.y = y; h.z = z; };

  return {
    update(x, y, z) {
      const gone = Math.hypot(x - now.x, (y - now.y) * 3, z - now.z);
      if (!(gone <= SLACK)) { // (a teleport, a camera cut, a fast flight: at once)
        start(now, x, y, z);
        for (let b = 0; b < BINS; b++) sweep(now, b);
        bin = -1;
        return true;
      }
      if (bin < 0 && gone > MOVE / 2) { start(next, x, y, z); bin = 0; }
      if (bin < 0) return false;
      for (const end = Math.min(BINS, bin + BINS_PER_FRAME); bin < end; bin++) sweep(next, bin);
      if (bin < BINS) return false;
      [now, next] = [next, now];
      bin = -1;
      return true;
    },
    /** Whether the relief hides the box { min, max } */
    hides({ min, max }) {
      const cx = (min.x + max.x) / 2 - now.x, cz = (min.z + max.z) / 2 - now.z;
      const r = Math.hypot(max.x - min.x, max.z - min.z) / 2, d = Math.hypot(cx, cz), near = d - r;
      const s = Math.floor((near - SLACK - NEAR) / STEP); // (the ground up to the box's near edge)
      if (!(s >= 0) || !Number.isFinite(max.y)) return false; // (near, or a box that isn't one)
      const rise = max.y + MARGIN - now.y, slope = rise > 0 ? rise / (near - SLACK) : rise / (d + r + SLACK);
      const k = Math.min(s, steps - 1), a = Math.atan2(cz, cx), half = Math.asin(Math.min(1, r / d));
      const from = Math.floor((a - half) / TAU * BINS) - 1, to = Math.ceil((a + half) / TAU * BINS) + 1;
      for (let b = from; b <= to; b++) if (now.slope[((b % BINS) + BINS) % BINS * steps + k] <= slope) return false;
      return true;
    }
  };
}

/**
 * Where nothing is recorded (the mobile profile; js/static-draws.js does the same with its cells): the meshes that stand
 * still and that the relief may hide, flagged `behindRelief`, which the renderer's walk skips (leanWalk). A phone drew
 * the terrain, the walls and the skyline of the whole valley through its mountains.
 */
export function hideBehindRelief(horizon) {
  const watched = new Map(); // mesh -> its world box
  return {
    watch(mesh, box) { watched.set(mesh, box); mesh.behindRelief = horizon.hides(box); }, // (later ones: by the horizon as it stands)
    forget(mesh) { watched.delete(mesh); },
    update({ x, y, z }) {
      if (!horizon.update(x, y, z)) return;
      for (const [mesh, box] of watched) mesh.behindRelief = horizon.hides(box);
    },
    info: () => ({ watched: watched.size, behind: [...watched.keys()].filter((m) => m.behindRelief).length })
  };
}
