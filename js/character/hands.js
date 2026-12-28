// js/character/hands.js
// What the player's fingers do in a pose that is not a gait: a movement's poser (js/controllers.js personPoser) that has
// something in its hands says so with holding(). FullPose.expand()'s extra (js/character/skeleton.js).
export const FISTS = { curl: [0.9, 0.9], thumb: [0.8, 0.8] };
/** Fists round ski poles that go from the hands along `dirs` (two THREE.Vector3, the world's); `own`: the object to fill, one a figure */
export function onPoles(own, dirs) {
  own.hand ??= [{ along: [0, -1, 0] }, { along: [0, -1, 0] }]; own.curl = FISTS.curl; own.thumb = FISTS.thumb;
  dirs.forEach((d, i) => { const h = own.hand[i].along; h[0] = d.x; h[1] = d.y; h[2] = d.z; });
  return own;
}
/** Both hands round one bar (a wakeboard's handle, a sail's boom), at `left` and `right` in the world, the palms over it */
const _L = { x: 0, y: 0, z: 0 }, _R = { x: 0, y: 0, z: 0 }, BAR = [_L, _R];
export function onBar(own, left, right) {
  const x = left.x - right.x, y = left.y - right.y, z = left.z - right.z, d = Math.hypot(x, y, z) || 1;
  Object.assign(_L, { x: x / d, y: y / d, z: z / d }); Object.assign(_R, { x: -x / d, y: -y / d, z: -z / d });
  return onPoles(own, BAR);
}
export const holding = (poser, hands = FISTS) => Object.assign(poser, { hands });
