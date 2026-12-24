// The biogas plant at the Duchli Ranch (Duchliweg 17 and 17.1, Davos Dorf), rebuilt by hand in js/davos-biogas.js. Pure data
// and frame maths, shared by the browser module, the mission that ends here (js/missions-data-rural.js) and the tests.
//
// Sources: the user's photograph of winter 2026 from the meadow south-east of it (the digester in brown ribbed sheet under
// its black gas dome with a blue agitator at the rim, the open concrete tank before it with the plant's banner, the hall's
// low flat roof over posts and boards, the thin steel chimney); SWISSIMAGE for the outlines (the hall is 8 m longer to the
// north-west than swissBUILDINGS3D has it); swissSURFACE3D 2020 for the heights (hall 6.3 falling to 5.7, dome 10.6, tank 6.2).
// The hall's south-west front (doors to the yard) and its back are guessed: the photograph shows them at a glancing angle.
import { onWall, outwardRing, pointInRing, wallFrame } from './spital-data.js';

export { onWall, outwardRing, pointInRing, wallFrame };

// The hall's frame: S its old south corner, A along its front to the south-east, B from the front to the slope behind
const S = [1497, -415.55], A = [0.79, 0.6131], B = [0.6131, -0.79];
export const at = (a, b) => [S[0] + A[0] * a + B[0] * b, S[1] + A[1] * a + B[1] * b];
const rect = (a0, a1, b0, b1) => [at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1)];

export const BIOGAS = {
  osm: 'w314879662', // (the hall; OpenStreetMap has neither tank)
  // the streamed batches it stands in for: the hall, the digester (drawn as a tower with windows) and what is left
  // over it, the tank
  exclude: [{ x: 1497.8, z: -422.9, r: 3 }, { x: 1508, z: -420.5, r: 8 }, { x: 1516, z: -408.9, r: 4 }],
  base: 0.8,
  hall: { ring: rect(-20.8, 0, 0, 13.1), a: [-20.8, 0], b: [0, 13.1] },
  // the bay before the digester: posts, boards and the pipes, open to the yard
  bay: { ring: rect(0, 5.8, 0, 6.6), a: [0, 5.8], b: [0, 6.6] },
  roof: { front: 6.35, back: 5.7, depth: 13.1, over: 0.55, thick: 0.32 }, // m over 1558, at b = 0 and b = depth
  // the timber hut behind the digester, a blue tarpaulin over its corner
  hut: { ring: rect(3.4, 9.6, 8.2, 11.2), a: [3.4, 9.6], b: [8.2, 11.2], top: 8 },
  digester: { x: 1506.35, z: -416.6, r: 5.7, base: 1.6, top: 7.05, dome: 10.65 },
  tank: { x: 1516, z: -408.9, r: 6.7, base: 1.6, top: 6.2, wall: 0.3 },
  chimney: { p: at(4.4, -0.75), top: 8.8 },
  agitator: { angle: Math.atan2(0.36, 0.93) }, // (from the digester's middle, as atan2(dx, dz))
  banner: { angle: Math.atan2(-0.595, 0.804), w: 3.3, y0: 3.35, y1: 5.5 }
};
/** The roof's height `b` metres behind the front */
export const roofAt = (b) => BIOGAS.roof.front + ((BIOGAS.roof.back - BIOGAS.roof.front) * b) / BIOGAS.roof.depth;
/** A point `r` from a round thing's middle in direction `t` (atan2(dx, dz)) */
export const around = (o, t, r = o.r) => [o.x + Math.sin(t) * r, o.z + Math.cos(t) * r];
/** The hall and its bay at the ground: the player's walls (js/landmarks.js) */
export const groundOutlines = () => [rect(-20.8, 5.8, 0, 6.6), rect(-20.8, 0, 6.6, 13.1)];
/** The camera's spots: the photograph's, the yard, from above */
export const VIEWS = { foto: [1580, 9, -325, 1503, 5, -416], hof: [1486, 5.2, -396, 1503, 5, -415], oben: [1530, 34, -375, 1503, 4, -417] };
