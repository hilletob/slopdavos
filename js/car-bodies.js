import * as THREE from 'three/webgpu';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { QUALITY } from './quality.js';

// js/car-bodies.js
// The passenger cars of Davos (js/traffic.js, js/parking.js, the player's garage, the missions): their measures
// (CAR_SPECS, part of js/actor-models.js BODY_SPECS) and their shapes, after photographs of the cars that stand in Swiss
// streets today; painted by js/car-material.js. No maker's badge is on any of them.
//
// A body is two shells, each a grid laid round the car: the columns run from the middle of the nose round the corner,
// along the flank and round to the middle of the tail, the rows from the sill to the belt line (the bonnet and the boot lid
// close the top from side to side). So the nose, its corners and the flanks are one smooth skin that lamps and grille lie
// on, and the wheel arches are cut by lifting the lowest row onto a circle. The glasshouse stands on it, built the same
// way: windscreen, pillars, flanks and tailgate round the car, the roof across. Half a car is worked out, the other half
// is its mirror image. Space: origin on the ground between the axles, z ahead, y up, x to the left, metres.

/** What each vertex belongs to (attribute `partId`), read by js/car-material.js; 2 to 6 as in js/actor-models.js */
export const CAR_PART = { BODY: 0, GLASS: 1, TYRE: 2, ALLOY: 3, TRIM: 4, MIRROR: 5, SIGN: 6, LINER: 7, METAL: 8, LIP: 9, DISH: 10, DARKRIM: 11 };

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// ---- The measures -----------------------------------------------------------------------------------------------------------
// Curves are [z, value] points, z falling. For everyone who asks (js/traffic.js, js/cockpit-specs.js, js/vehicle-lights.js):
//   zFront, zRear, wheelZ (the axles, as far ahead as behind), wheelX, wheelRadius, halfWidth, sill, edge (the belt line, the
//   bonnet's edge), crown (how much higher the bonnet is in the middle), cabin { cowl, roofFront, roofRear, deck: windscreen's foot
//   and head, rear window's head and foot, at the sides; roofY; rail: the roof's half width in front and behind; pillars }
//   headlight, taillight [|x|, y]
// and for the shape:
//   noseCorner, tailCorner   how the plan rounds off: [length, exponent]; noseLine, tailLine: [y, how far behind the tip]
//   crease       the line along the flank; tuck, hollow, tumble: the sill drawn in, the door's hollow, the shoulder drawn in
//   bow          how much farther ahead the windscreen's foot and head, how much farther back the tailgate's are in the middle
//   roofDrop     how much lower the roof is at its edge; lean: how the glass rounds into the roof
// and for the paint (js/car-material.js): polygons in |x|, y on nose and tail, z, y on the flanks.
const estate = {
  name: 'estate', wheels: 'multi', mirror: [0.2, 0.135, 0.17],
  zFront: 2.24, zRear: -2.45, wheelRadius: 0.33, wheelZ: 1.343, wheelX: 0.8, archGap: 0.05, archFlare: 0.018, top: 1.5,
  halfWidth: [[2.24, 0.9], [1.34, 0.912], [0, 0.915], [-1.34, 0.914], [-2.45, 0.885]],
  sill: [[2.24, 0.215], [1.75, 0.19], [0.9, 0.2], [-0.9, 0.2], [-1.75, 0.24], [-2.45, 0.3]],
  crease: [[2.24, 0.66], [1.8, 0.735], [1.34, 0.79], [0.6, 0.815], [-1.0, 0.85], [-2.45, 0.885]],
  edge: [[2.13, 0.745], [1.95, 0.8], [1.6, 0.868], [1.0, 0.945], [0.7, 0.97], [-0.6, 1.0], [-1.6, 1.03], [-2.45, 1.05]],
  crown: [[2.24, 0.03], [1.9, 0.055], [1.2, 0.062], [0.9, 0.05], [0.5, 0.01], [-2.45, 0.01]],
  tuck: 0.075, hollow: 0.034, tumble: 0.06,
  noseLine: [[0.18, 0.12], [0.24, 0.045], [0.34, 0.005], [0.42, 0], [0.52, 0.012], [0.64, 0.035], [0.71, 0.062], [0.755, 0.13]],
  tailLine: [[0.24, 0.14], [0.32, 0.045], [0.42, 0.005], [0.58, 0], [0.66, 0.03], [0.72, 0.05], [0.9, 0.07], [1.0, 0.11], [1.06, 0.17]],
  noseCorner: [0.52, 2.5], tailCorner: [0.34, 3.2],
  cabin: {
    cowl: 0.86, roofFront: 0.08, roofRear: -1.98, deck: -2.2, pillars: [-0.3, -1.2],
    roofY: [[0.42, 1.36], [0.2, 1.412], [-0.1, 1.448], [-0.6, 1.468], [-1.3, 1.46], [-2.1, 1.415]], rail: [0.6, 0.575]
  },
  bow: { foot: 0.32, head: 0.24, rearHead: 0.09, rearFoot: 0.12 }, roofDrop: 0.05, bulge: 0.022,
  rails: 'silver', lip: { reach: 0.15, half: 0.52, drop: 0.028 }, fin: true,
  // the side windows' outline, the pillars across it, the doors' shut lines, the handles
  windows: [[0.8, 0.985], [0.1, 1.372], [-0.35, 1.402], [-1.35, 1.392], [-1.8, 1.33], [-2.02, 1.2], [-1.96, 1.075]],
  doors: [0.79, -0.3, -1.03], handles: [-0.13, -0.93, 0.09], windowTrim: 'chrome',
  headlamp: [[0.47, 0.66], [0.7, 0.632], [0.88, 0.67], [0.9, 0.76], [0.8, 0.8], [0.47, 0.728]], signature: 'under',
  grille: [[0, 0.44], [0.36, 0.44], [0.52, 0.61], [0.46, 0.715], [0, 0.73]], grilleBars: ['down', 0.046], grilleFrame: 'chrome',
  intake: [[0, 0.235], [0.64, 0.235], [0.76, 0.35], [0, 0.35]], intakeLine: 0.29, vent: [[0.6, 0.29], [0.76, 0.29], [0.88, 0.42], [0.86, 0.455], [0.64, 0.38]], fog: [0.75, 0.37, 0.075, 0.016],
  taillamp: [[0.48, 0.865], [0.88, 0.845], [0.92, 0.985], [0.74, 0.985], [0.55, 0.925]], tailBar: 0,
  tailgate: [0.62, 0.64], valance: 0.42, reflector: [0.68, 0.47, 0.1, 0.013],
  plates: [0.4, 0.8]
};
const hatch = {
  name: 'hatch', wheels: 'blade', mirror: [0.19, 0.13, 0.16],
  zFront: 2.17, zRear: -2.11, wheelRadius: 0.323, wheelZ: 1.31, wheelX: 0.785, archGap: 0.05, archFlare: 0.02, top: 1.46,
  halfWidth: [[2.17, 0.88], [1.31, 0.893], [0, 0.897], [-1.31, 0.896], [-2.11, 0.87]],
  sill: [[2.17, 0.215], [1.7, 0.19], [0.9, 0.2], [-0.9, 0.2], [-1.7, 0.25], [-2.11, 0.32]],
  crease: [[2.17, 0.62], [1.75, 0.71], [1.3, 0.775], [0.6, 0.8], [-1.0, 0.84], [-2.11, 0.86]],
  edge: [[2.08, 0.735], [1.9, 0.8], [1.55, 0.868], [1.0, 0.945], [0.7, 0.968], [-0.5, 0.995], [-1.4, 1.03], [-2.11, 1.05]],
  crown: [[2.17, 0.03], [1.85, 0.055], [1.2, 0.06], [0.9, 0.05], [0.5, 0.01], [-2.11, 0.01]],
  tuck: 0.07, hollow: 0.03, tumble: 0.055,
  noseLine: [[0.18, 0.11], [0.24, 0.04], [0.34, 0.004], [0.45, 0], [0.55, 0.018], [0.64, 0.05], [0.7, 0.085], [0.75, 0.15]],
  tailLine: [[0.24, 0.12], [0.33, 0.035], [0.44, 0], [0.56, 0], [0.63, 0.025], [0.8, 0.045], [0.94, 0.08], [1.06, 0.16]],
  noseCorner: [0.5, 2.3], tailCorner: [0.32, 2.9],
  cabin: {
    cowl: 0.88, roofFront: 0.16, roofRear: -1.4, deck: -1.82, pillars: [-0.26, -9],
    roofY: [[0.48, 1.355], [0.2, 1.425], [-0.1, 1.455], [-0.45, 1.462], [-1.0, 1.44], [-1.55, 1.39]], rail: [0.59, 0.55]
  },
  bow: { foot: 0.31, head: 0.23, rearHead: 0.1, rearFoot: 0.13 }, roofDrop: 0.05, bulge: 0.022,
  rails: null, lip: { reach: 0.17, half: 0.52, drop: 0.04 }, fin: true,
  windows: [[0.82, 0.985], [0.18, 1.372], [-0.26, 1.398], [-0.8, 1.38], [-1.06, 1.325], [-1.27, 1.12], [-1.2, 1.045]],
  doors: [0.8, -0.26, -0.98], handles: [-0.1, -0.86, 0.085], windowTrim: 'black',
  headlamp: [[0.4, 0.628], [0.66, 0.605], [0.86, 0.655], [0.88, 0.75], [0.74, 0.748], [0.4, 0.682]], signature: 'under',
  grille: [[0, 0.638], [0.44, 0.638], [0.44, 0.676], [0, 0.682]], grilleBars: ['across', 0.4], grilleFrame: 'paint',
  intake: [[0, 0.25], [0.6, 0.25], [0.74, 0.34], [0.72, 0.475], [0, 0.505]], intakeLine: 0,
  taillamp: [[0.46, 0.93], [0.52, 0.845], [0.86, 0.79], [0.92, 0.96], [0.72, 0.975]], tailBar: 0,
  tailgate: [0.64, 0.62], valance: 0.42, reflector: [0.68, 0.5, 0.11, 0.013],
  plates: [0.4, 0.5]
};
const suv = {
  name: 'suv', wheels: 'blade', mirror: [0.2, 0.145, 0.17],
  zFront: 2.25, zRear: -2.35, wheelRadius: 0.365, wheelZ: 1.34, wheelX: 0.815, archGap: 0.06, archFlare: 0.026, top: 1.68,
  halfWidth: [[2.25, 0.91], [1.34, 0.922], [0, 0.925], [-1.34, 0.925], [-2.35, 0.905]],
  sill: [[2.25, 0.3], [1.8, 0.25], [0.9, 0.27], [-0.9, 0.27], [-1.8, 0.32], [-2.35, 0.4]],
  crease: [[2.25, 0.8], [1.8, 0.87], [1.34, 0.93], [0.6, 0.955], [-1.0, 0.985], [-2.35, 1.0]],
  edge: [[2.16, 0.915], [1.95, 0.965], [1.55, 1.015], [1.0, 1.08], [0.7, 1.105], [-0.6, 1.13], [-1.6, 1.17], [-2.35, 1.19]],
  crown: [[2.25, 0.03], [1.9, 0.06], [1.2, 0.065], [0.9, 0.05], [0.5, 0.01], [-2.35, 0.01]],
  tuck: 0.06, hollow: 0.036, tumble: 0.055,
  noseLine: [[0.24, 0.16], [0.33, 0.06], [0.44, 0.006], [0.56, 0], [0.7, 0.012], [0.8, 0.035], [0.88, 0.065], [0.925, 0.12]],
  tailLine: [[0.3, 0.16], [0.42, 0.04], [0.52, 0], [0.68, 0], [0.75, 0.03], [0.95, 0.05], [1.1, 0.09], [1.2, 0.15]],
  noseCorner: [0.47, 2.7], tailCorner: [0.32, 3.2],
  cabin: {
    cowl: 0.84, roofFront: 0.14, roofRear: -1.86, deck: -2.12, pillars: [-0.28, -1.13],
    roofY: [[0.44, 1.53], [0.2, 1.585], [-0.1, 1.622], [-0.6, 1.642], [-1.2, 1.635], [-2.0, 1.585]], rail: [0.625, 0.605]
  },
  bow: { foot: 0.3, head: 0.22, rearHead: 0.09, rearFoot: 0.1 }, roofDrop: 0.05, bulge: 0.022,
  rails: 'black', lip: { reach: 0.16, half: 0.55, drop: 0.035 }, fin: true, cladding: [0.44, 0.07],
  windows: [[0.77, 1.125], [0.16, 1.538], [-0.3, 1.572], [-1.15, 1.562], [-1.52, 1.49], [-1.76, 1.33], [-1.63, 1.2]],
  doors: [0.77, -0.28, -0.98], handles: [-0.12, -0.9, 0.1], windowTrim: 'black',
  headlamp: [[0.42, 0.775], [0.7, 0.745], [0.88, 0.785], [0.9, 0.885], [0.78, 0.9], [0.42, 0.862]], signature: 'over',
  grille: [[0, 0.782], [0.46, 0.782], [0.46, 0.852], [0, 0.858]], grilleBars: ['across', 0.4], grilleFrame: 'paint',
  intake: [[0, 0.42], [0.56, 0.42], [0.7, 0.52], [0.68, 0.655], [0, 0.69]], intakeLine: 0, intakeBars: true,
  taillamp: [[0.44, 0.975], [0.56, 0.935], [0.9, 0.93], [0.94, 1.06], [0.62, 1.065]], tailBar: 1.02,
  tailgate: [0.66, 0.74], valance: 0.56, reflector: [0.7, 0.6, 0.1, 0.014],
  plates: [0.545, 0.83]
};
// The taxi: a longer, lower, dark elegant estate, with the sign on its roof
const taxi = {
  ...estate, name: 'taxi', wheels: 'multi', mirror: [0.2, 0.13, 0.17],
  zFront: 2.33, zRear: -2.57, wheelRadius: 0.343, wheelZ: 1.47, wheelX: 0.815, archGap: 0.045, top: 1.49,
  halfWidth: [[2.33, 0.915], [1.47, 0.928], [0, 0.932], [-1.47, 0.93], [-2.57, 0.89]],
  sill: [[2.33, 0.2], [1.9, 0.18], [0.9, 0.195], [-0.9, 0.195], [-1.9, 0.23], [-2.57, 0.29]],
  crease: [[2.33, 0.62], [1.9, 0.71], [1.47, 0.775], [0.6, 0.8], [-1.0, 0.83], [-2.57, 0.85]],
  edge: [[2.24, 0.73], [2.0, 0.795], [1.6, 0.862], [1.0, 0.93], [0.7, 0.955], [-0.6, 0.985], [-1.6, 1.01], [-2.57, 1.01]],
  crown: [[2.33, 0.035], [1.95, 0.075], [1.2, 0.08], [0.9, 0.06], [0.5, 0.01], [-2.57, 0.01]],
  hollow: 0.022,
  noseLine: [[0.17, 0.1], [0.23, 0.03], [0.32, 0], [0.42, 0.012], [0.55, 0.018], [0.66, 0.04], [0.715, 0.075], [0.76, 0.15]],
  tailLine: [[0.23, 0.14], [0.31, 0.045], [0.4, 0.005], [0.56, 0], [0.64, 0.03], [0.85, 0.06], [0.95, 0.09], [1.02, 0.18]],
  noseCorner: [0.56, 2.3], tailCorner: [0.42, 2.7],
  cabin: {
    cowl: 0.8, roofFront: 0.0, roofRear: -1.98, deck: -2.3, pillars: [-0.42, -1.3],
    roofY: [[0.36, 1.35], [0.1, 1.41], [-0.2, 1.443], [-0.7, 1.46], [-1.4, 1.445], [-2.1, 1.375]], rail: [0.595, 0.555]
  },
  bow: { foot: 0.33, head: 0.25, rearHead: 0.09, rearFoot: 0.13 }, rails: 'silver', sign: true, lip: { reach: 0.13, half: 0.5, drop: 0.025 },
  windows: [[0.74, 0.97], [0.03, 1.362], [-0.45, 1.394], [-1.35, 1.375], [-1.8, 1.29], [-2.08, 1.13], [-2.02, 1.045]],
  doors: [0.72, -0.42, -1.18], handles: [-0.24, -1.07, 0.1],
  headlamp: [[0.46, 0.63], [0.66, 0.595], [0.88, 0.65], [0.89, 0.73], [0.74, 0.765], [0.5, 0.72]], signature: 'brow',
  grille: [[0, 0.4], [0.33, 0.4], [0.44, 0.53], [0.4, 0.69], [0, 0.705]], grilleBars: ['louvre', 0.1], grilleFrame: 'chrome',
  intake: [[0, 0.205], [0.5, 0.205], [0.58, 0.3], [0, 0.3]], intakeLine: 0.222, vent: [[0.62, 0.25], [0.78, 0.25], [0.86, 0.36], [0.84, 0.43], [0.7, 0.38]], fog: null,
  taillamp: [[0.42, 0.83], [0.84, 0.79], [0.9, 0.9], [0.8, 0.925], [0.42, 0.9]], tailBar: 0,
  tailgate: [0.64, 0.6], valance: 0.4, reflector: [0.66, 0.43, 0.09, 0.012],
  plates: [0.36, 0.72]
};
// The dear cars of the player's homes (js/homebase.js GARAGE_MODELS), on no other car of the town: a low four-door notchback,
// and a two-door fastback with its long bonnet, the cab far back and broad haunches over larger wheels
const sport = {
  name: 'sport', wheels: 'fan', mirror: [0.19, 0.12, 0.15],
  zFront: 2.34, zRear: -2.36, wheelRadius: 0.35, wheelZ: 1.41, wheelX: 0.82, archGap: 0.045, archFlare: 0.03, top: 1.4,
  halfWidth: [[2.34, 0.9], [1.4, 0.918], [0, 0.91], [-1.4, 0.925], [-2.36, 0.88]],
  sill: [[2.34, 0.18], [1.9, 0.165], [0.9, 0.175], [-0.9, 0.175], [-1.9, 0.21], [-2.36, 0.27]],
  crease: [[2.34, 0.58], [1.9, 0.69], [1.4, 0.77], [0.6, 0.785], [-1.0, 0.82], [-2.36, 0.85]],
  edge: [[2.23, 0.675], [2.0, 0.755], [1.6, 0.825], [1.0, 0.89], [0.7, 0.912], [-0.5, 0.945], [-1.5, 0.98], [-2.1, 0.985], [-2.36, 0.965]],
  crown: [[2.34, 0.03], [1.95, 0.06], [1.2, 0.07], [0.8, 0.05], [0.4, 0.01], [-1.6, 0.01], [-1.9, 0.03], [-2.36, 0.02]],
  tuck: 0.075, hollow: 0.02, tumble: 0.075,
  noseLine: [[0.16, 0.1], [0.21, 0.03], [0.3, 0], [0.42, 0.012], [0.52, 0.04], [0.6, 0.085], [0.65, 0.14], [0.69, 0.22]],
  tailLine: [[0.22, 0.14], [0.3, 0.04], [0.42, 0], [0.55, 0], [0.62, 0.03], [0.8, 0.05], [0.92, 0.06], [0.98, 0.11]],
  noseCorner: [0.6, 2.25], tailCorner: [0.42, 2.7],
  cabin: {
    cowl: 0.68, roofFront: -0.1, roofRear: -1.02, deck: -1.68, pillars: [-0.42, -9],
    roofY: [[0.24, 1.265], [0, 1.325], [-0.3, 1.362], [-0.7, 1.368], [-1.2, 1.32]], rail: [0.575, 0.535]
  },
  bow: { foot: 0.34, head: 0.25, rearHead: 0.14, rearFoot: 0.16 }, roofDrop: 0.05, bulge: 0.02,
  rails: null, lip: null, fin: true, spoiler: { z: -2.27, depth: 0.2, half: 0.62, height: 0.028 }, pipes: [0.6, 0.29, 0.042],
  windows: [[0.62, 0.93], [-0.1, 1.275], [-0.45, 1.302], [-0.9, 1.28], [-1.24, 1.13], [-1.38, 1.0]],
  doors: [0.62, -0.42, -1.1], handles: [-0.25, -0.99, 0.085], windowTrim: 'black',
  headlamp: [[0.46, 0.575], [0.7, 0.55], [0.88, 0.6], [0.89, 0.685], [0.76, 0.69], [0.46, 0.625]], signature: 'under',
  grille: [[0, 0.42], [0.36, 0.42], [0.46, 0.5], [0.42, 0.595], [0, 0.61]], grilleBars: ['mesh', 0.05], grilleFrame: 'black',
  intake: [[0, 0.19], [0.58, 0.19], [0.66, 0.31], [0, 0.31]], intakeLine: 0, vent: [[0.66, 0.21], [0.8, 0.21], [0.88, 0.4], [0.84, 0.45], [0.72, 0.36]], fog: null,
  taillamp: [[0.4, 0.855], [0.86, 0.8], [0.9, 0.9], [0.72, 0.925], [0.4, 0.9]], tailBar: 0.878,
  tailgate: [0.6, 0.7], valance: 0.38, reflector: [0.72, 0.43, 0.07, 0.012],
  plates: [0.37, 0.66]
};
const gt = {
  name: 'gt', wheels: 'fan', mirror: [0.18, 0.11, 0.14],
  zFront: 2.3, zRear: -2.22, wheelRadius: 0.362, wheelZ: 1.36, wheelX: 0.85, archGap: 0.042, archFlare: 0.05, top: 1.29,
  halfWidth: [[2.3, 0.905], [1.36, 0.93], [0.2, 0.91], [-1.36, 0.95], [-2.22, 0.89]],
  sill: [[2.3, 0.15], [1.85, 0.14], [0.9, 0.15], [-0.9, 0.15], [-1.85, 0.19], [-2.22, 0.24]],
  crease: [[2.3, 0.5], [1.9, 0.65], [1.36, 0.775], [0.5, 0.72], [-0.6, 0.76], [-1.36, 0.83], [-2.22, 0.8]],
  edge: [[2.16, 0.61], [1.95, 0.705], [1.6, 0.795], [1.3, 0.83], [0.6, 0.85], [-0.3, 0.865], [-1.3, 0.925], [-1.85, 0.93], [-2.22, 0.89]],
  crown: [[2.3, 0.02], [1.9, 0.03], [1.2, 0.045], [0.6, 0.045], [0.2, 0.01], [-1.7, 0.01], [-1.95, 0.02], [-2.22, 0.015]],
  tuck: 0.09, hollow: 0.028, tumble: 0.1,
  noseLine: [[0.14, 0.1], [0.19, 0.02], [0.28, 0], [0.38, 0.015], [0.47, 0.055], [0.54, 0.12], [0.59, 0.2], [0.625, 0.3]],
  tailLine: [[0.19, 0.18], [0.27, 0.06], [0.38, 0.01], [0.5, 0], [0.6, 0.02], [0.78, 0.03], [0.87, 0.035], [0.91, 0.08]],
  noseCorner: [0.68, 2.1], tailCorner: [0.44, 2.6],
  cabin: {
    cowl: 0.42, roofFront: -0.32, roofRear: -0.86, deck: -1.86, pillars: [-0.78, -9],
    roofY: [[0.02, 1.165], [-0.2, 1.218], [-0.5, 1.25], [-0.8, 1.245], [-1.1, 1.19]], rail: [0.53, 0.47]
  },
  bow: { foot: 0.32, head: 0.24, rearHead: 0.14, rearFoot: 0.12 }, roofDrop: 0.05, bulge: 0.02,
  rails: null, lip: null, fin: false, spoiler: { z: -2.14, depth: 0.3, half: 0.68, height: 0.05 }, pipes: [0.5, 0.27, 0.05],
  windows: [[0.36, 0.885], [-0.3, 1.17], [-0.6, 1.187], [-0.92, 1.15], [-1.28, 0.985]],
  doors: [0.42, -0.78], handles: [-0.62, 9, 0.08], windowTrim: 'black',
  headlamp: [[0.5, 0.515], [0.72, 0.5], [0.88, 0.57], [0.88, 0.655], [0.76, 0.645], [0.5, 0.56]], signature: 'under',
  grille: [[0, -9], [0.1, -9], [0.1, -8.9], [0, -8.9]], grilleBars: ['mesh', 0.05], grilleFrame: 'black', // (none: the air comes in below)
  intake: [[0, 0.165], [0.6, 0.165], [0.74, 0.24], [0.66, 0.33], [0, 0.345]], intakeLine: 0,
  taillamp: [[0.4, 0.76], [0.44, 0.7], [0.84, 0.7], [0.88, 0.8], [0.4, 0.8]], roundTail: true, tailBar: 0,
  tailgate: [0.5, 0.64], valance: 0.36, reflector: [0.72, 0.4, 0.06, 0.012],
  plates: [0.42, 0.5]
};
export const CAR_SPECS = { sedan: estate, hatch, suv, sport, gt, taxi };
const middle = (points) => [points.reduce((s, p) => s + p[0], 0) / points.length, points.reduce((s, p) => s + p[1], 0) / points.length].map((v) => +v.toFixed(3));
for (const spec of Object.values(CAR_SPECS)) {
  spec.car = true;
  // (how the bonnet ends, for js/cockpit-specs.js bonnetOf: [length, value at the tip, exponent])
  const [length, power] = spec.noseCorner, tip = spec.edge[0][1];
  spec.nose = { halfWidth: [length, 0.55, power], edge: [0.14, tip - 0.06, 2.4] };
  // (the places the lamps' light and flares come from)
  spec.headlight = middle(spec.headlamp);
  spec.taillight = middle(spec.taillamp);
  spec.lamps = [spec.headlight[1], spec.taillight[1]];
  spec.lampX = [spec.headlight[0], spec.taillight[0]];
}

/** Monotone cubic (Fritsch-Carlson) through [x, y] points: smooth, never overshoots */
export function smoothCurve(points) {
  const pts = points.slice().sort((a, b) => a[0] - b[0]), n = pts.length;
  if (n === 1) return () => pts[0][1];
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), h = [], d = [];
  for (let i = 0; i < n - 1; i++) { h.push(xs[i + 1] - xs[i]); d.push((ys[i + 1] - ys[i]) / h[i]); }
  const m = [d[0]];
  for (let i = 1; i < n - 1; i++) {
    const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
    m.push(d[i - 1] * d[i] <= 0 ? 0 : (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]));
  }
  m.push(d[n - 2]);
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}

// ---- The skin ------------------------------------------------------------------------------------------------------------------
/**
 * The surfaces of a car as functions (made once a spec):
 *   side(z, y)          the flank's half width at height y
 *   low(z), edge(z)     its lower edge (the sill, over the wheels the arch) and its upper one
 *   top(z, x)           bonnet, boot lid
 *   roof(z, x)          the roof
 *   archR               the wheel arches' radius
 */
export function carShape(spec) {
  if (spec._shape) return spec._shape;
  const W = smoothCurve(spec.halfWidth), sill = smoothCurve(spec.sill), crease = smoothCurve(spec.crease), edge = smoothCurve(spec.edge), crown = smoothCurve(spec.crown);
  const roofY = smoothCurve(spec.cabin.roofY), archR = spec.wheelRadius + spec.archGap;
  const wheel = (z) => Math.min(Math.abs(z - spec.wheelZ), Math.abs(z + spec.wheelZ));
  const low = (z) => { const d = wheel(z); return d < archR ? Math.max(sill(z), spec.wheelRadius + Math.sqrt(archR * archR - d * d)) : sill(z); };
  const side = (z, y) => {
    const s = sill(z), c = crease(z), e = edge(z);
    let inset;
    if (y < c) {
      const t = clamp((y - s) / (c - s), 0, 1);
      inset = spec.tuck * Math.max(0, 1 - t / 0.2) ** 2 + spec.hollow * Math.sin(Math.PI / 2 * clamp((t - 0.15) / 0.6, 0, 1)) * Math.min(1, (1 - t) / 0.3 + 0.45);
    } else {
      const t = clamp((y - c) / Math.max(e - c, 0.02), 0, 1);
      inset = spec.tumble * t ** 1.4;
    }
    // (the wheel arches stand out a little round their edge)
    const d = Math.hypot(wheel(z), y - spec.wheelRadius) - archR;
    return W(z) - inset + spec.archFlare * Math.max(0, 1 - Math.max(d, 0) / 0.16) ** 2;
  };
  const roll = (z) => lerp(0.008, 0.026, clamp((z - spec.cabin.deck) / 0.7, 0, 1)); // (the belt line's edge, flush with the tailgate behind)
  const edgeX = (z) => side(z, edge(z)) - roll(z);
  const top = (z, x) => { const t = Math.min(1, Math.abs(x) / edgeX(z)); return edge(z) + crown(z) * (1 - t * t); };
  const railX = (z) => { const c = spec.cabin, t = clamp((z - c.roofRear) / (c.roofFront - c.roofRear), 0, 1); return lerp(c.rail[1], c.rail[0], t); };
  const roof = (z, x) => { const t = Math.min(1, Math.abs(x) / railX(z)); return roofY(z) - spec.roofDrop * (0.55 * t * t + 0.45 * t ** 7); };
  return (spec._shape = { spec, W, sill, crease, edge, crown, low, side, edgeX, roll, top, railX, roof, archR });
}
/** The flank's half width at height y (decals and tests) */
export const carHalfWidthAt = (spec, z, y) => carShape(spec).side(z, y);

// A shell from its right half (columns of points from the middle of the front round to the middle of the back, each from the
// bottom up): mirrored, welded, its normals smooth, `across`: the points that close a column's top over to the middle.
function shell(columns, across, part, { weld = 1e-4 } = {}) {
  const position = [], index = [];
  const add = ([x, y, z]) => { position.push(x, y, z); return position.length / 3 - 1; };
  const rows = columns[0].length;
  for (const mirror of [1, -1]) {
    const at = columns.map((c) => c.map(([x, y, z]) => add([mirror * x, y, z])));
    const tops = columns.map((c, i) => across[i]?.map(([x, y, z]) => add([mirror * x, y, z])));
    const quad = (a, b, c, d) => { if (mirror > 0) index.push(a, b, c, a, c, d); else index.push(a, c, b, a, d, c); };
    for (let i = 0; i + 1 < columns.length; i++) {
      for (let j = 0; j + 1 < rows; j++) quad(at[i][j], at[i + 1][j], at[i + 1][j + 1], at[i][j + 1]);
      if (!tops[i] || !tops[i + 1]) continue;
      const a = [at[i][rows - 1], ...tops[i]], b = [at[i + 1][rows - 1], ...tops[i + 1]];
      for (let j = 0; j + 1 < a.length; j++) quad(a[j], b[j], b[j + 1], a[j + 1]);
    }
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g = mergeVertices(g, weld);
  // (the triangles a weld has closed up: the first and the last column, on the middle line)
  const p = g.attributes.position, idx = g.index.array, keep = [];
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]];
    if (a === b || b === c || a === c) continue;
    const u = [p.getX(b) - p.getX(a), p.getY(b) - p.getY(a), p.getZ(b) - p.getZ(a)], v = [p.getX(c) - p.getX(a), p.getY(c) - p.getY(a), p.getZ(c) - p.getZ(a)];
    if (Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) > 1e-9) keep.push(a, b, c);
  }
  g.setIndex(keep);
  g.computeVertexNormals();
  return marked(g, part);
}
function marked(g, part) {
  if (!g.index) g = mergeVertices(g);
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  g.setAttribute('partId', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(part), 1));
  g.clearGroups();
  return g;
}

// How finely a body is laid out: 0 near, 1 near on the phones, 2 far away
const CORNER = [[0, 0.26, 0.5, 0.7, 0.85, 0.94, 0.985], [0, 0.4, 0.7, 0.88, 0.97], [0, 0.72]];
const ARCH = [[-1.02, -0.97, -0.82, -0.6, -0.32, 0, 0.32, 0.6, 0.82, 0.97, 1.02], [-1.02, -0.95, -0.72, -0.38, 0, 0.38, 0.72, 0.95, 1.02], [-1, -0.7, 0.7, 1]];
const FLANK = [[0.66, 0.33], [0.5], []];

// The lower shell. A column is { a: how far out from the middle (0 .. 1), b: how far into the corner (1 at the tip), z }
function bodyShell(spec, lod) {
  const S = carShape(spec), far = lod === 2, columns = [], R = S.archR;
  const noseBack = smoothCurve(spec.noseLine), tailBack = smoothCurve(spec.tailLine);
  const overhang = (tip) => Math.abs(tip) - spec.wheelZ - 1.02 * R - 0.012; // (the corner ends at the arch at the latest)
  const corner = (a, [long, power], tip) => { const length = Math.min(long, overhang(tip)), b = (1 - a ** power) ** (1 / power); return { a, b, z: tip - Math.sign(tip) * length * (1 - b), end: Math.sign(tip) }; };
  for (const a of CORNER[lod]) columns.push(corner(a, spec.noseCorner, spec.zFront));
  const flank = (z) => columns.push({ a: 1, b: 0, z, end: 0 });
  for (const k of [...ARCH[lod]].reverse()) flank(spec.wheelZ + k * R);
  // (between the arches: one where the bonnet ends under the windscreen, the others evenly behind it)
  const { cowl, deck } = spec.cabin, front = cowl - 0.1, rear = Math.min(deck + 0.12, -spec.wheelZ + R);
  flank(front);
  for (const t of FLANK[lod]) flank(lerp(-spec.wheelZ + R, front, t));
  for (const k of [...ARCH[lod]].reverse()) flank(-spec.wheelZ + k * R);
  for (const a of [...CORNER[Math.max(lod, 1)]].reverse()) columns.push(corner(a, spec.tailCorner, spec.zRear));
  const heights = (z) => {
    const s = S.sill(z), l = S.low(z), c = S.crease(z), e = S.edge(z);
    const ys = far ? [l, c, e] : [l, s + 0.045, lerp(s, c, 0.2), lerp(s, c, 0.55), c - 0.013, c + 0.013, lerp(c, e, 0.55), e - 0.016];
    for (let j = 1; j < ys.length; j++) ys[j] = Math.max(ys[j], ys[j - 1] + 0.007);
    return ys;
  };
  const grid = columns.map((col) => {
    const back = col.end >= 0 ? noseBack : tailBack;
    const at = (y, inset = 0) => {
      const shift = col.end * back(y) * Math.min(1, col.b * 1.15);
      return [Math.max(0, col.a * (S.side(col.z, y) - inset)), y, col.z - shift - col.end * inset * col.b];
    };
    const ys = heights(col.z), points = ys.map((y) => at(y));
    if (!far) points.push(at(S.edge(col.z), S.roll(col.z)));
    return points;
  });
  // The bonnet and the boot lid (or the ledge under the tailgate), from edge to edge; none under the cabin
  // (its middle rises from the lip over the grille, and over the tail, not all at once)
  const lips = [spec.zFront - noseBack(S.edge(spec.zFront)), spec.zRear + tailBack(S.edge(spec.zRear))];
  const across = grid.map((points, i) => {
    const [x, , z] = points.at(-1);
    if (z < front - 1e-6 && z > rear && columns[i].end === 0) return null;
    const rise = 1 - (1 - clamp(Math.min(lips[0] - z, z - lips[1]) / 0.4, 0, 1)) ** 2;
    return (far ? [0] : [0.86, 0.5, 0]).map((f) => [x * f, S.edge(columns[i].z) + S.crown(z) * (1 - f * f) * rise, z]);
  });
  const skin = shell(grid, across, CAR_PART.BODY);
  if (far) return [skin];
  // Under it, dark: the lower edge folded in, over the wheels the inside of their arches, and the floor from side to side
  const wall = spec.wheelX - 0.2;
  const lip = shell(grid.map((points, i) => {
    const { b, end, z: at } = columns[i], [x, y, z] = points[0], inner = Math.min(wall, x * 0.8), floor = S.sill(at) + 0.03, back = z - end * 0.12 * b;
    return [[0, floor, back], [inner, floor, back], [inner, y + 0.004, back], [x, y, z]];
  }), [], CAR_PART.LINER);
  return [skin, lip];
}

// The glasshouse: the foot on the belt line, the head at the roof's edge, the same share `a` of the way out on both
const PANE = [[0, 0.34, 0.66, 0.88, 1], [0, 0.45, 0.8, 1], [0, 1]];
const BESIDE = [[0.83, 0.62, 0.4, 0.18], [0.75, 0.5, 0.25], [0.5]];
const UP = [[0, 0.3, 0.62, 0.9, 1], [0, 0.45, 0.9, 1], [0, 1]];
function cabinShell(spec, lod) {
  const S = carShape(spec), c = spec.cabin, b = spec.bow, far = lod === 2, columns = [];
  const bowed = (a, power) => (1 - a ** power) ** (1 / power);
  for (const a of PANE[lod]) columns.push({ a, foot: c.cowl + b.foot * bowed(a, 2.1), head: c.roofFront + b.head * bowed(a, 2.2) });
  for (const t of BESIDE[lod]) columns.push({ a: 1, foot: lerp(c.deck, c.cowl, t), head: lerp(c.roofRear, c.roofFront, t) });
  for (const a of [...PANE[lod]].reverse()) columns.push({ a, foot: c.deck - b.rearFoot * bowed(a, 2.6), head: c.roofRear - b.rearHead * bowed(a, 2.6) });
  const grid = columns.map(({ a, foot, head }) => {
    const footX = a * (S.edgeX(foot) + 0.004), foot3 = [footX, S.top(foot, footX) - 0.012, foot];
    const headX = a * S.railX(head), out = a ** 4;
    // (the head: a hand under the roof's edge, then rounded into it)
    const head3 = [headX + 0.022 * out, S.roof(head, headX) - lerp(0.012, 0.04, out), head + (foot > head ? 1 : -1) * 0.02 * (1 - out)];
    return UP[lod].map((t) => {
      if (t === 1) return [headX * (1 - 0.025 * out), S.roof(head, headX) + 0.004 * out, head];
      const k = t / (far ? 1 : 0.9), bulge = spec.bulge * 4 * k * (1 - k);
      return [lerp(foot3[0], head3[0], k) + bulge * out, lerp(foot3[1], head3[1], k) + bulge * 0.4 * (1 - out), lerp(foot3[2], head3[2], k) + Math.sign(foot + 0.6) * bulge * (1 - out)];
    });
  });
  const across = grid.map((points) => {
    const [x, , z] = points.at(-1);
    return (far ? [0] : [0.8, 0.45, 0]).map((f) => [x * f, S.roof(z, x * f), z]);
  });
  return shell(grid, across, CAR_PART.GLASS);
}

// ---- What is built on ------------------------------------------------------------------------------------------------------------
// Sections (rings of points, all as long) joined to a closed skin
function loft(sections, part, { caps = true } = {}) {
  const position = [], index = [], n = sections[0].length;
  for (const s of sections) for (const p of s) position.push(...p);
  for (let i = 0; i + 1 < sections.length; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + (j + 1) % n;
    index.push(a, b, a + n, b, b + n, a + n);
  }
  if (caps) for (let j = 1; j + 1 < n; j++) { index.push(0, j + 1, j); const e = (sections.length - 1) * n; index.push(e, e + j, e + j + 1); }
  // (whichever way round the rings run: outwards)
  const P = (i) => position.slice(i * 3, i * 3 + 3), o = P(0);
  let volume = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [P(index[i]), P(index[i + 1]), P(index[i + 2])].map((v) => v.map((x, k) => x - o[k]));
    volume += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  if (volume < 0) index.reverse();
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  if (caps) g = g.toNonIndexed(); // (edges)
  g.computeVertexNormals();
  return marked(g, part);
}
const turned = (g) => { const i = g.index.array; for (let k = 0; k < i.length; k += 3) [i[k + 1], i[k + 2]] = [i[k + 2], i[k + 1]]; const n = g.attributes.normal; for (let k = 0; k < n.array.length; k++) n.array[k] *= -1; return g; };

// The door mirrors: a wedge-shaped housing on a foot at the door, its back cut flat for the glass
function mirrors(spec, lod) {
  const S = carShape(spec), [w, h, l] = spec.mirror, z = spec.windows[0][0] - 0.1, x = S.edgeX(z), y = S.edge(z), list = [];
  for (const side of [1, -1]) {
    const g = new THREE.SphereGeometry(1, lod ? 7 : 8, 5), p = g.attributes.position, box = (v) => Math.sign(v) * Math.abs(v) ** 0.62;
    for (let i = 0; i < p.count; i++) {
      const u = box(p.getX(i) * side), v = box(p.getY(i)), t = p.getZ(i); // (u: outwards)
      p.setXYZ(i, side * (x + 0.026 + w / 2 + u * w / 2), y + 0.07 + v * h / 2 * (0.86 - 0.16 * u) + 0.012 * u, z + (t < 0 ? Math.max(t, -0.25) * 0.05 : t * l * 0.6 * (1 - 0.3 * u)) - 0.035 * u);
    }
    g.computeVertexNormals();
    list.push(marked(g, CAR_PART.MIRROR));
    list.push(marked(new THREE.BoxGeometry(0.13, 0.045, 0.09).rotateZ(side * 0.3).translate(side * (x + 0.035), y + 0.02, z + 0.02), CAR_PART.TRIM));
  }
  return list;
}
// Rails along the roof, low at both ends
function rails(spec) {
  const S = carShape(spec), c = spec.cabin, list = [];
  for (const side of [1, -1]) {
    const sections = [[0.03, 0.002], [0.1, 0.036], [0.5, 0.046], [0.88, 0.036], [0.97, 0.002]].map(([t, up]) => {
      const z = lerp(c.roofFront, c.roofRear, t), x = S.railX(z) * 0.93, y = S.roof(z, x) + up;
      return [[x - 0.016, y - 0.018], [x + 0.016, y - 0.018], [x + 0.012, y + 0.012], [x - 0.012, y + 0.012]].map(([px, py]) => [side * px, py, z]);
    });
    list.push(loft(sections, spec.rails === 'silver' ? CAR_PART.METAL : CAR_PART.TRIM));
  }
  return list;
}
// The roof drawn out over the rear window, the high brake lamp in its edge
function roofLip(spec) {
  const S = carShape(spec), { reach, half, drop } = spec.lip, root = spec.cabin.roofRear - spec.bow.rearHead + 0.03;
  const sections = [-1, -0.92, -0.5, 0, 0.5, 0.92, 1].map((u) => {
    const x = u * half, tip = root - reach * (1 - 0.3 * u ** 4), y = S.roof(root, x);
    return [[x, y + 0.003, root], [x, y - drop, tip], [x, y - drop - 0.024, tip + 0.012], [x, y - 0.05, root - 0.02]];
  });
  return loft(sections, CAR_PART.LIP);
}
// The lip on the tail of the dear cars, a low wedge rising to its trailing edge and running out towards its ends
function tailLip(spec) {
  const S = carShape(spec), { z, depth, half, height } = spec.spoiler;
  const sections = [-1, -0.9, -0.55, 0, 0.55, 0.9, 1].map((u) => {
    const x = u * half, up = height * Math.min(1, (1 - Math.abs(u)) * 5 + 0.1), y = S.top(z, x);
    return [[x, S.top(z + depth, x) - 0.004, z + depth], [x, y + up, z], [x, y + up - 0.02, z - 0.004], [x, y - 0.05, z + 0.02]];
  });
  return loft(sections, CAR_PART.BODY);
}
function pipes(spec) {
  const [x, y, r] = spec.pipes, z = spec.zRear + 0.03, list = [];
  for (const side of [-1, 1]) for (const k of [-1.12, 1.12]) {
    const at = side * x + k * r;
    list.push(marked(new THREE.CylinderGeometry(r, r, 0.2, 8, 1, true).rotateX(Math.PI / 2).translate(at, y, z + 0.1), CAR_PART.METAL));
    list.push(marked(new THREE.CircleGeometry(r * 0.98, 8).rotateY(Math.PI).translate(at, y, z + 0.012), CAR_PART.LINER));
  }
  return list;
}
const finOf = (spec) => {
  const S = carShape(spec), z = spec.cabin.roofRear + 0.12, y = S.roof(z, 0) - 0.004;
  return loft([[[-0.02, y, z + 0.09], [0.02, y, z + 0.09], [0, y + 0.004, z + 0.09]], [[-0.02, y, z - 0.03], [0.02, y, z - 0.03], [0, y + 0.055, z - 0.035]], [[-0.014, y, z - 0.07], [0.014, y, z - 0.07], [0, y + 0.05, z - 0.075]]], CAR_PART.TRIM);
};

/** Where the taxi's sign stands on the roof: { z, y } */
export function signPlace(spec) {
  const z = lerp(spec.cabin.roofFront, spec.cabin.roofRear, 0.24);
  return { z, y: carShape(spec).roof(z, 0) };
}
function taxiSign(spec, far) {
  const { z, y } = signPlace(spec), hw = [0.29, 0.255], h = 0.145;
  const box = [[y + 0.03, 0.075, 0], [y + 0.03 + h - 0.02, 0.05, 1], [y + 0.03 + h, 0.034, 1]].map(([py, d, k]) => [[-hw[k], py, z + d], [hw[k], py, z + d], [hw[k], py, z - d], [-hw[k], py, z - d]]);
  const sign = loft(far ? [box[0], box[2]] : box, CAR_PART.SIGN);
  return far ? [sign] : [sign, marked(new THREE.BoxGeometry(0.44, 0.05, 0.1).translate(0, y + 0.01, z), CAR_PART.TRIM)];
}

// ---- The wheels --------------------------------------------------------------------------------------------------------------------
// Modelled at the radius asked for: the tyre with its side wall, the rim's lip and barrel, a dark dish with the brake disc behind
// spokes that stand free of it. `multi`: ten slim spokes in pairs; `blade`: five broad ones with a dark flank; `fan`: nine
// straight ones out to the edge.
const SPOKES = {
  multi: { count: 10, pairs: 0.115, hub: 0.05, rim: 0.046, part: CAR_PART.ALLOY },
  blade: { count: 5, pairs: 0, hub: 0.075, rim: 0.135, twist: 0.13, part: CAR_PART.ALLOY },
  fan: { count: 9, pairs: 0, hub: 0.034, rim: 0.05, part: CAR_PART.ALLOY }
};
const RIM = 0.685; // (the rim's edge, of the tyre's radius)
export function buildCarWheel(spec, side, { lod = QUALITY.mobile ? 1 : 0 } = {}) {
  const R = spec.wheelRadius, half = Math.min(0.31 * R, 0.112) / R, n = lod ? 16 : 22, list = [];
  const lathe = (points, part) => marked(new THREE.LatheGeometry(points.map(([r, x]) => new THREE.Vector2(r, x)), n).rotateZ(-Math.PI / 2), part);
  // (from the inside of the wheel to its outside, +x)
  list.push(lathe([[RIM, -half * 0.8], [0.92, -half], [1, -half * 0.62], [1, half * 0.62], [0.95, half * 0.95], [0.82, half], [RIM, half * 0.82]], CAR_PART.TYRE));
  list.push(lathe([[RIM, half * 0.82], [RIM - 0.035, half * 0.74], [RIM - 0.06, half * 0.1]], CAR_PART.ALLOY));
  const disc = (x, part, dir) => marked(new THREE.CircleGeometry(RIM - 0.04, n).rotateY(dir * Math.PI / 2).translate(x, 0, 0), part);
  list.push(disc(half * 0.12, CAR_PART.DISH, 1), disc(-half * 0.7, CAR_PART.LINER, -1));
  const s = SPOKES[spec.wheels] || SPOKES.multi, face = half * 0.62, end = half * 0.74, r0 = 0.1, r1 = RIM - 0.045, position = [];
  for (let k = 0; k < s.count; k++) {
    const pair = s.pairs ? (k % 2 ? 1 : -1) * s.pairs : 0, turn = (Math.PI * 2 / s.count) * (s.pairs ? Math.floor(k / 2) * 2 + 0.5 : k) + Math.PI / 2;
    // a spoke as a bar: hub end and rim end, its face, its two flanks
    const at = (r, t, x) => { const u = t, c = Math.cos(turn), q = Math.sin(turn); return [x * R, (r * q + u * c) * R, (r * c - u * q) * R]; };
    const tw = s.twist || 0, base = half * 0.2;
    const [a, b, c, d] = [at(r0, pair * 0.35 - s.hub, face), at(r0, pair * 0.35 + s.hub, face), at(r1, pair * 1.25 + s.rim + tw, end), at(r1, pair * 1.25 - s.rim + tw, end)];
    const [e, f, g, h] = [at(r0, pair * 0.35 - s.hub, base), at(r0, pair * 0.35 + s.hub, base), at(r1, pair * 1.25 + s.rim + tw, base), at(r1, pair * 1.25 - s.rim + tw, base)];
    for (const [p, q, r, t] of [[a, b, c, d], [e, a, d, h], [b, f, g, c]]) position.push(...p, ...q, ...r, ...p, ...r, ...t);
  }
  const spokes = new THREE.BufferGeometry();
  spokes.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  spokes.computeVertexNormals();
  const hub = new THREE.CylinderGeometry(0.1 * R, 0.145 * R, 0.1 * R, 8, 1).rotateZ(-Math.PI / 2).translate((face + 0.0) * R - 0.03 * R, 0, 0);
  for (const g of list) g.scale(R, R, R);
  for (const g of list) if (g.attributes.partId.getX(0) === CAR_PART.TYRE || g.attributes.partId.getX(0) === CAR_PART.ALLOY) if (g.attributes.normal.getX(0) !== undefined) outward(g);
  list.push(facing(marked(spokes, s.part)), marked(hub, CAR_PART.DARKRIM));
  const out = mergeGeometries(list);
  return side > 0 ? out : out.rotateY(Math.PI);
}
// Triangles and normals turned to look outwards: away from the axle, or for what faces along it towards +x
function outward(g) {
  const p = g.attributes.position, n = g.attributes.normal, i = g.index.array;
  // (one test for the whole skin: the tyre's tread looks away from the axle, the rim's barrel towards it)
  let sum = 0;
  for (let k = 0; k < p.count; k++) sum += n.getY(k) * p.getY(k) + n.getZ(k) * p.getZ(k);
  const want = g.attributes.partId.getX(0) === CAR_PART.TYRE ? 1 : -1;
  if (sum * want < 0) { for (let k = 0; k < n.array.length; k++) n.array[k] *= -1; }
  const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i[k])), m = new THREE.Vector3().fromBufferAttribute(n, i[0]);
  if (b.sub(a).cross(c.sub(a)).dot(m) < 0) for (let k = 0; k < i.length; k += 3) [i[k + 1], i[k + 2]] = [i[k + 2], i[k + 1]];
}
function facing(g) {
  const n = g.attributes.normal;
  if (n.getX(0) < 0) turned(g);
  return g;
}

// ---- The whole car ----------------------------------------------------------------------------------------------------------------------
/** A car near by: with its wheels on (parked ones) or without (they are drawn apart, buildCarWheel) */
export function buildCarBody(spec, withWheels = true, { lod = QUALITY.mobile ? 1 : 0 } = {}) {
  const list = [...bodyShell(spec, lod), cabinShell(spec, lod), ...mirrors(spec, lod)];
  if (spec.rails) list.push(...rails(spec));
  if (spec.lip) list.push(roofLip(spec));
  if (spec.fin && !lod) list.push(finOf(spec));
  if (spec.spoiler) list.push(tailLip(spec));
  if (spec.pipes) list.push(...pipes(spec));
  if (spec.sign) list.push(...taxiSign(spec));
  if (withWheels) for (const side of [1, -1]) for (const z of [spec.wheelZ, -spec.wheelZ]) list.push(buildCarWheel(spec, side, { lod }).translate(side * spec.wheelX, spec.wheelRadius, z));
  return mergeGeometries(list);
}
/** The same car from far away: a handful of columns, its wheels blocks with a rim painted on */
export function buildCarFar(spec) {
  const list = [...bodyShell(spec, 2), cabinShell(spec, 2)], R = spec.wheelRadius;
  for (const side of [1, -1]) for (const z of [spec.wheelZ, -spec.wheelZ]) {
    const g = new THREE.CylinderGeometry(R, R, 0.2, 6, 1).rotateZ(Math.PI / 2).rotateX(Math.PI / 6);
    list.push(marked(g.translate(side * (spec.wheelX + 0.02), R, z), CAR_PART.TYRE));
  }
  if (spec.sign) list.push(...taxiSign(spec, true));
  return mergeGeometries(list);
}

/** The patrol car's light bar on its roof (js/actor-models.js createLightbarMaterial lights it): blue lenses either side of a
 *  narrow middle, on two feet */
export function buildCarLightbar(spec = CAR_SPECS.sedan) {
  const S = carShape(spec), z = lerp(spec.cabin.roofFront, spec.cabin.roofRear, 0.24), y = S.roof(z, 0) + 0.05, list = [];
  const ring = (x, d, h) => [[x, y, z + d], [x, y + h * 0.55, z + d * 0.92], [x, y + h, z + d * 0.55], [x, y + h, z - d * 0.55], [x, y + h * 0.55, z - d * 0.92], [x, y, z - d]];
  const bar = loft([ring(0.56, 0.07, 0.06), ring(0.5, 0.125, 0.095), ring(-0.5, 0.125, 0.095), ring(-0.56, 0.07, 0.06)], CAR_PART.SIGN);
  list.push(bar);
  list.push(marked(new THREE.BoxGeometry(1.0, 0.018, 0.2).translate(0, y - 0.006, z), CAR_PART.TRIM));
  for (const side of [-1, 1]) list.push(marked(new THREE.BoxGeometry(0.05, 0.07, 0.12).translate(side * 0.44, y - 0.035, z), CAR_PART.TRIM));
  return mergeGeometries(list);
}
