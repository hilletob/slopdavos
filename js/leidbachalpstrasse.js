import { beizColliders, beizHand } from './bergbeizen.js';
import * as D from './leidbachalpstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './leidbachalpstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './leidbachalpstrasse-data.js';

// The huts, farms and barns above Glaris along the Leidbachalpstrasse, the Rinerhornstrasse and the Rieberalpstrasse rebuilt
// by hand (js/leidbachalpstrasse-data.js), grouped by hamlet: the farmhouses and barns of Kännelen and the Chännjeweg on the
// slope above Glaris; the farms, Maiensässe and alp buildings along the Rinerhornstrasse in the forest's clearings; the alp
// huts, stables and barns of the Leidbachalp and of the Rieberalp; the Bergrestaurant Jatzmeder with its sun terrace, a house,
// a shed and the piste machines' hall by the Rinerhorn's top station, standing in for their swissBUILDINGS3D volumes, which the
// streamed tiles drew as the town's generic houses: each building's surveyed volumes and its pitched roofs as the survey has
// them (dark or grey slabs, a soffit and a fascia board along their edges), its render's colour, dark or weathered grey logs
// over the Walser houses' whitewashed ground floors and the alp huts' rubble feet, larch on the chalets, the restaurant and
// the hall, dark or grey boards over the stables' and barns' rubble feet, windows drawn by the walls' material with their
// house's shutters, a single row of them on the stables, barns and sheds, balconies and the restaurant's terrace on the
// valley side where the wall stands high enough over the slope, doors, garage and hay doors, chimneys (js/house-group.js).
// One merged mesh per material; the quarter keeps under 18,000 triangles; on the phone every material is one of
// SIMPLE_SKINS'.
// (the top station of the Rinerhorn gondola and the valley station of the Nüllisch drag lifts at Rieberalpstrasse 16 are
// left to the streamed tiles: js/bergbahnen.js measured the ropes' exits against those volumes)

const QUARTER = houseGroup(D, { hand: beizHand('jatzmeder', 'wunderbar'), barriers: () => beizColliders('jatzmeder', 'wunderbar'), name: 'Leidbachalpstrasse' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the shed east of the restaurant, which OpenStreetMap does not have, returns its outline's
 * walls.
 */
export function buildLeidbachalpstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
