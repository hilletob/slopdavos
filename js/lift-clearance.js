// js/lift-clearance.js
// The aisles of the ropeways through the woods: no tree where a cabin, a chair or a T-bar and its riders pass. A wood deep
// under the ropes stays, only what reaches up to the floors goes. The map's woods and single trees (js/city-grid.js) know
// nothing of the lifts. Pure, tests/lift-clearance.test.mjs.

// (by js/trees.js SPECIES_INDEX: maple, rowan, ash, spruce, larch, stone pine, birch, shrub; m at scale 1, as wide and as high as
// the models of assets/trees are drawn, the chance in their size included; the conifers a cone)
const SPECIES = [[15.5, 7], [10, 4.5], [18, 7], [24, 6.3, 1], [21.5, 6, 1], [15.5, 5.5, 1], [16.5, 5.6], [3, 1.6]].map(([h, r, cone]) => ({ h, r, cone: !!cone }));

export const CLEAR = { side: 1.5, under: 2.5, pylon: 4.5, cell: 24 }; // m beside a vehicle, under its floor, round a pylon's middle
/** How high a tree stands and how far its crown reaches */
export const treeSize = (t) => { const s = SPECIES[t.species] || SPECIES[3]; return { h: s.h * t.scale, r: s.r * t.scale, cone: s.cone }; };

/**
 * `lanes`: [{ id, ropes: [[{ x, y, z }, …], …], half (m, a vehicle's), drop (its floor under the rope; Infinity: down to the
 * ground), feet: [{ x, z }] the pylons }]. Gives back (tree) -> the id of the lane it stands in, or null
 */
export function lanesIndex(lanes, ground) {
  const cells = new Map(), key = (i, j) => i * 100000 + j, C = CLEAR.cell, REACH = 14;
  const put = (x0, z0, x1, z1, item) => {
    for (let i = Math.floor((Math.min(x0, x1) - REACH) / C); i <= Math.floor((Math.max(x0, x1) + REACH) / C); i++) for (let j = Math.floor((Math.min(z0, z1) - REACH) / C); j <= Math.floor((Math.max(z0, z1) + REACH) / C); j++) {
      const k = key(i, j);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(item);
    }
  };
  for (const lane of lanes) {
    for (const rope of lane.ropes) for (let i = 1; i < rope.length; i++) put(rope[i - 1].x, rope[i - 1].z, rope[i].x, rope[i].z, { lane, a: rope[i - 1], b: rope[i] });
    for (const p of lane.feet || []) put(p.x, p.z, p.x, p.z, { lane, foot: p });
  }
  return (t) => {
    const list = cells.get(key(Math.floor(t.x / C), Math.floor(t.z / C)));
    if (!list) return null;
    const { h, r, cone } = treeSize(t);
    let top = null;
    for (const { lane, a, b, foot } of list) {
      if (foot) { if (Math.hypot(t.x - foot.x, t.z - foot.z) < CLEAR.pylon) return lane.id; continue; }
      const ux = b.x - a.x, uz = b.z - a.z, k = Math.max(0, Math.min(1, ((t.x - a.x) * ux + (t.z - a.z) * uz) / (ux * ux + uz * uz || 1)));
      const off = Math.hypot(t.x - a.x - ux * k, t.z - a.z - uz * k) - lane.half - CLEAR.side;
      if (off > r) continue;
      if (lane.drop === Infinity) { if (off < 5.5) return lane.id; continue; } // (the boughs over a drag lift's track do no harm)
      top ??= ground(t.x, t.z) + h;
      const over = top - (a.y + (b.y - a.y) * k - lane.drop - CLEAR.under); // (how much of it stands higher than the floors)
      if (over > 0 && off < (cone ? r * Math.min(1, over / h) : r)) return lane.id;
    }
    return null;
  };
}
/** Takes the trees in the lanes out of `sites` (in place); how many by lane */
export function clearLanes(sites, lanes, ground) {
  const inLane = lanesIndex(lanes, ground), count = {};
  let kept = 0;
  for (const t of sites) { const id = inLane(t); if (id === null) sites[kept++] = t; else count[id] = (count[id] || 0) + 1; }
  sites.length = kept;
  return count;
}
