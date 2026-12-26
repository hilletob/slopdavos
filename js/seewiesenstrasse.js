import * as D from './seewiesenstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES } from './seewiesenstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './seewiesenstrasse-data.js';

// The houses of Davos Dorf's north-east rebuilt by hand (js/seewiesenstrasse-data.js), standing in for their
// swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses: the Nino Unold garage at the level
// crossing, the blocks of the Parsennstrasse, the Museumstrasse and the Seehornstrasse, the row of five on the Pischastrasse,
// the block In den Seewiesen and the Seewiesenstrasse's holiday houses, the Flüelastrasse's houses up to number 19, and
// the old houses and the stable on the Stillistrasse.
// Each house's surveyed volumes (most of them flat-roofed blocks of flats) and its pitched roofs as the survey has them
// (dark or brown slabs, a soffit and a fascia board along their edges), the walls the survey leaves open where a higher
// roof stands over a lower one, its render's colour (an oxblood band along a foot), dark logs on a chalet's top storey,
// larch on the new houses, windows drawn by the walls' material from their uv (metres along the wall from its middle, the
// house's storeys up a nominal grid) with the shutters of their house or the dark frames of today, balconies storey by
// storey where the wall stands high enough over the ground (their parapets one panel of upright boards, bars or glass
// drawn by the walls' material, no rods; a stack of them between two fins of render), doors, garage doors, chimneys and
// eaves slabs. One merged mesh per material for all of them: the walls (their colours as vertex colours), the dark and the
// brown roofs, the trim (vertex colours), the glass.
// The town has many such modules and the phone must cope: the bays of a wall whose windows start and end on the same
// storeys drawn as one piece, the plinth one quad where the ground runs straight, the trim's boxes only with the faces
// that are seen.

const QUARTER = houseGroup(D, { name: 'Seewiesenstrasse', nodeTrim: true, hand: { elsewhere() {} } });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the four small buildings OpenStreetMap does not have return their outlines' walls.
 */
export function buildSeewiesenstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
