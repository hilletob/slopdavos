import * as D from './dischmaweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './dischmaweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './dischmaweg-data.js';

// The buildings at the entrance to the Dischma valley rebuilt by hand (js/dischmaweg-data.js), grouped by street: the
// house of flats at Dischmastrasse 59d, the guest house Shima, the yurts of its Jurtenbistro and the buildings east of
// them by Davos Dorf, the farm at Dischmastrasse 64–66, the chalets, Walser houses and houses of flats of the street In
// den Büelen, the farmhouses and barns of the Dischmaweg and of the Dischmastrasse 67–79 farther in, standing in for
// their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses or the dark farmhouses of
// js/rural-houses.js: each building's surveyed volumes and its pitched roofs as the survey has them (dark, brown,
// red-tiled or grey slabs, a soffit and a fascia board along their edges), the walls the survey leaves open where a
// higher roof stands over a lower one, its render's colour, dark logs over the Walser houses' whitewashed ground floors,
// larch on the chalets and the houses of today, the Shima's honey-coloured logs, dark boards over the stables' and barns'
// rubble feet, the yurts' canvas walls and cones, windows drawn by the walls' material from their uv (metres along the
// wall from its middle, the house's storeys up a nominal grid) with the shutters of their house or the dark frames of
// today, a single row of them on the stables, barns and garages, balconies storey by storey where the wall stands high
// enough over the slope (their parapets one panel of upright boards, carved boards, bars or glass drawn by the walls'
// material, no rods), the flat roofs' eaves slabs, doors, garage and hay doors, chimneys. One merged mesh per material
// for all of them: the walls (their colours as vertex colours), the dark, the brown, the tiled and the slate roofs, the
// trim (vertex colours), the glass. The town has many such modules and the phone must cope: the quarter keeps under
// 18,000 triangles, the bays of a wall whose windows start and end on the same storeys drawn as one piece, the plinth
// one quad where the ground runs straight, the trim's boxes only with the faces that are seen; on the phone every
// material is one of SIMPLE_SKINS'.
// (the buildings the survey has under today's ground: their batches out, no walls on their footprints, nothing drawn: two
// underground garages by the Dischmastrasse and a hut dug into the Jakobshorn's slope)

const QUARTER = houseGroup(D, { name: 'Dischmaweg' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the garage and the shed OpenStreetMap does not have return their outlines' walls.
 */
export function buildDischmaweg(scene, options) {
  return QUARTER.build(scene, options);
}
