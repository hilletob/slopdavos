import * as D from './laerchenweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './laerchenweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './laerchenweg-data.js';

// The buildings of Frauenkirch's south-west and of Spina rebuilt by hand (js/laerchenweg-data.js), grouped by hamlet: the
// alp huts and stables of the Chummeralp, the farmhouses, barns and houses of the Lärchenweg above Frauenkirch, the Walser
// farmhouses, barns, stables, chalets, houses of flats, garages and the workshop of the Chuchiweg and the Lengmattastrasse
// at Spina, the sewage works at the Höfjistrasse (its halls, its offices, its round tanks of pale concrete), standing in
// for their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses or the dark farmhouses of
// js/rural-houses.js: each building's surveyed volumes and its pitched roofs as the survey has them (dark, brown or grey
// slabs, a soffit and a fascia board along their edges), the walls the survey leaves open where a higher roof stands over a
// lower one, its render's colour, dark logs over the Walser houses' whitewashed ground floors and on the alp huts' stone
// feet, larch on the chalets and the houses of today, dark boards over the stables' and barns' rubble feet, windows drawn
// by the walls' material from their uv (metres along the wall from its middle, the house's storeys up a nominal grid) with
// the shutters of their house or the dark frames of today, a single row of them on the stables, barns and garages, none on
// the works' tanks and the silo, balconies storey by storey where the wall stands high enough over the slope (their
// parapets one panel of upright boards, carved boards or bars drawn by the walls' material, no rods), the flat roofs' eaves
// slabs, doors, garage and hay doors, chimneys. One merged mesh per material for all of them: the walls (their colours as
// vertex colours), the dark, the brown, the tiled and the slate roofs, the trim (vertex colours), the glass. The town has
// many such modules and the phone must cope: the quarter keeps under 18,000 triangles, the bays of a wall whose windows
// start and end on the same storeys drawn as one piece, the plinth one quad where the ground runs straight, the trim's
// boxes only with the faces that are seen; on the phone every material is one of SIMPLE_SKINS'.
// (the buildings the survey has at the ground without walls: their batches out, no walls on their footprints, nothing drawn:
// the sewage works' basins and a cellar by the barn at Lengmattastrasse 23.4)

const QUARTER = houseGroup(D, { name: 'Laerchenweg' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the shed OpenStreetMap does not have returns its outline's walls.
 */
export function buildLaerchenweg(scene, options) {
  return QUARTER.build(scene, options);
}
