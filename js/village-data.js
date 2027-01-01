import { upright } from './upright.js';
import { outwardRing, pointInRing, ringArea2, wallFrame, onWall } from './spital-data.js';

// What the villages written by tools/build-village-houses.mjs share (js/filisur-data.js, js/schmitten-data.js, js/laret-data.js):
// their houses unpacked from whole centimetres into what the engine of the quarters reads (js/house-group.js), and its frame
// maths. Other than in the quarters made by hand a house's walls are not guessed from its outline and the roof over it: they are
// the survey's own (`faces`), each with the line of its top and of its foot, so that a gable, a step between two roofs or a
// neighbour's roof against it stands where swissBUILDINGS3D has it. Pure data and maths, no three.js.

// the nominal storey, its window and the bays' spacing the walls' material draws (js/house-group.js)
export const STOREY = 2.9;
export const WIN = { lo: 0.9, hi: 2.2, half: 0.58 };
export const BAY = 2.7;
/** The walls' material with the Albula valley's funnel windows and sgraffito, the roofs in their own colours */
export const SPLAYED = true;

const cm = (v) => v / 100;
/** [x, z, …] in whole centimetres from (ox, oz) → [[x, z], …] */
const ringOf = (flat, ox, oz) => { const out = []; for (let i = 0; i < flat.length; i += 2) out.push([ox + cm(flat[i]), oz + cm(flat[i + 1])]); return out; };

/**
 * The houses of a packed village: `palette` its colours (linear), `rows` one array a house:
 * [id, [x, z] its corner (m), exclude [x, z, …], floor, storey, base (cm), colour, shutters, bay (%), timber [from, colour] or 0, winUpTo
 * or 0, outline, more [[id, outline], …], roofs [[colour, kind, points [x, y, z, …], triangles], …], faces [[ax, az, bx, bz,
 * closed, s, top, foot, s, top, foot, …], …], doors [[face, s, w, colour, kind], …], balconies [[face, s0, s1, depth, rail, floors], …],
 * chimneys [x, z, y, …], posts [x, z, y, …], extras {}]; a foot of null reaches down to the base
 */
export function unpackVillage({ palette, rows }) {
  // (a level within 3 cm of a storey's foot is that foot: the centimetres' rounding would leave slivers of wall)
  const level = (y, floor, storey) => { const at = floor + Math.round((y - floor) / storey) * storey; return Math.abs(at - y) < 0.03 ? at : y; };
  return rows.map(([id, [ox, oz], ex, floor, storey, base, colour, shutters, bay, timber, winUpTo, outline, more, roofs, faces, doors, balconies, chimneys, posts, extras]) => {
    const walls = faces.map(([ax, az, bx, bz, closed, ...line]) => {
      const pts = [];
      for (let i = 0; i < line.length; i += 3) pts.push([cm(line[i]), cm(line[i + 1]), line[i + 2] === null ? null : cm(line[i + 2])]);
      return { a: [ox + cm(ax), oz + cm(az)], b: [ox + cm(bx), oz + cm(bz)], closed: !!(closed & 1), wood: !!(closed & 2), line: pts };
    });
    const on = (i) => [walls[i].a, walls[i].b], ring = ringOf(outline, ox, oz), exclude = [];
    for (let i = 0; i < ex.length; i += 2) exclude.push({ x: ox + cm(ex[i]), z: oz + cm(ex[i + 1]), r: 0.3 });
    const points = (flat) => { const out = []; for (let i = 0; i < flat.length; i += 3) out.push([ox + cm(flat[i]), cm(flat[i + 1]), oz + cm(flat[i + 2])]); return out; };
    return {
      id: id || undefined, exclude, floor: cm(floor), storey: cm(storey), base: cm(base), colour: palette[colour], shutters, bay: bay / 100, plinth: 0.35,
      timber: timber ? { from: level(cm(timber[0]), cm(floor), cm(storey)), colour: palette[timber[1]] } : undefined, winUpTo: winUpTo ? level(cm(winUpTo), cm(floor), cm(storey)) : undefined,
      outline: ring, more: more.map(([m, r]) => ({ id: m, ring: ringOf(r, ox, oz) })), also: [...new Set(more.map(([m]) => m).filter((m) => m !== id))],
      parts: walls.length ? [{ ring, roof: 0 }] : [], // (a roof on posts has no body: one walks under it)
      roofs: roofs.map(([c, kind, flat, tris]) => {
        const p = points(flat), list = [];
        for (let i = 0; i < tris.length; i += 3) list.push([...p[tris[i]], ...p[tris[i + 1]], ...p[tris[i + 2]]]);
        return { colour: palette[c], kind, tris: list };
      }),
      faces: walls,
      doors: doors.map(([f, s, w, c, kind]) => ({ on: on(f), s: cm(s), w: cm(w), colour: palette[c], garage: kind === 1 || kind === 2, barn: kind === 2, arch: kind === 3 })),
      balconies: balconies.map(([f, s0, s1, depth, rail, floors]) => ({ on: on(f), s0: cm(s0), s1: cm(s1), depth: cm(depth), rail, floors: floors.map(cm) })),
      chimneys: points(chimneys).map(([x, y, z]) => [x, z, y]), posts: points(posts).map(([x, y, z]) => [x, z, y]), ...extras
    };
  });
}

export const storeyOf = (house) => house.storey || STOREY;
/** A house's windows in metres: { lo, hi } over a storey's foot */
export const winOf = (house) => { const k = storeyOf(house) / STOREY; return { lo: WIN.lo * k, hi: WIN.hi * k }; };
const open = (house) => !house.parts.length;

// (a triangle's height over a plan point by its plane, and how far inside it the point lies)
function triAt([ax, ay, az, bx, by, bz, cx, cy, cz], x, z) {
  const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(d) < 1e-9) return null;
  const p = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, q = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, r = 1 - p - q;
  return { y: p * ay + q * by + r * cy, worst: Math.min(p, q, r) };
}
/** A roof's height over a world point (its highest triangle there), or null outside it */
export function roofY(R, x, z) {
  let y = null;
  for (const t of R.tris) { const r = triAt(t, x, z); if (r && r.worst > -1e-6 && (y === null || r.y > y)) y = r.y; }
  return y;
}
/** A roof's triangles' outline edges (the edges no other of its triangles shares), [[x, y, z], [x, y, z]] each */
export function roofEdges(R) {
  const key = (x, z) => `${Math.round(x * 20)} ${Math.round(z * 20)}`, count = new Map(), list = [];
  for (const t of R.tris) for (let i = 0; i < 3; i++) {
    const a = t.slice(i * 3, i * 3 + 3), j = ((i + 1) % 3) * 3, b = t.slice(j, j + 3), ka = key(a[0], a[2]), kb = key(b[0], b[2]), k = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    count.set(k, (count.get(k) || 0) + 1);
    list.push([k, a, b]);
  }
  return list.filter(([k]) => count.get(k) === 1).map(([, a, b]) => [a, b]);
}
/** How high a house stands at a world point: its highest roof there, or the plane nearest to it just off the roofs' edge */
export function partTop(house, part, x, z) {
  let y = null, near = null;
  for (const R of house.roofs) for (const t of R.tris) {
    const r = triAt(t, x, z);
    if (!r) continue;
    if (r.worst > -1e-6) y = Math.max(y ?? -Infinity, r.y);
    else if (!near || r.worst > near.worst) near = r;
  }
  return (y ?? near?.y ?? house.floor) - 0.06;
}
export const solid = (part) => !part.stack && !part.deck;
/** The outlines the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS), by OpenStreetMap id */
export function groundOutlines(house) {
  if (!house.id) return new Map();
  const out = new Map([[house.id, open(house) ? [] : [house.outline]]]);
  for (const m of house.more) { if (!out.has(m.id)) out.set(m.id, []); out.get(m.id).push(m.ring); }
  return out;
}
export const outlineRings = (house) => open(house) ? [] : [house.outline, ...house.more.map((m) => m.ring)];
/** A wall's frame: the packed faces run with the house on their left already, seen from outside from left to right */
export const wallOut = (house, a, b) => wallFrame(a, b);

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };

/** The colliders of the villages' fountains (a house's `troughs`: the axis' ends [ax, az, bx, bz], the width, the ground's height) */
export const troughColliders = (houses) => houses.flatMap((h) => (h.troughs || []).map(([ax, az, bx, bz, w, y]) => upright([ax, az], [bx, bz], w, y - 0.4, y + 0.66)));
