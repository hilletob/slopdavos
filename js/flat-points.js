// The map's outlines and lines come as flat rows of numbers, [x, z, …]; most of the builders go by points, { x, z }. The points of a
// row that several of them read are made once: a copy for each was 15 MB on a phone. Never change them.
const made = new WeakMap();

export const pointsOf = (flat) => { const out = []; for (let i = 0; i < flat.length; i += 2) out.push({ x: flat[i], z: flat[i + 1] }); return out; };
const same = (points, flat) => points.length * 2 === flat.length && points.every((p, i) => p.x === flat[i * 2] && p.z === flat[i * 2 + 1]);
/** The points of `flat`, the same ones for everybody who asks (new ones where the row was changed since: js/bridge-ends.js) */
export function sharedPoints(flat) {
  let out = made.get(flat);
  if (!out || !same(out, flat)) made.set(flat, (out = pointsOf(flat)));
  return out;
}
