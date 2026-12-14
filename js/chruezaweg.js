import * as D from './chruezaweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './chruezaweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './chruezaweg-data.js';

// The houses of Wiesen's outer village west rebuilt by hand (js/chruezaweg-data.js), grouped by street: the Walser
// farmhouses, the village houses of about 1900–1950, the chalets and the Kinderhotel Muchetta along the Chrüzaweg and the
// lower Aussergasse; the chalets of the 1960s to today along the Riedweg and the Oberer Riedweg above them; the houses of
// flats and village houses along the Hauptstrasse at the village's west end; the barns along the Hauptstrasse west of the
// village and on the Rütiweg; the sheds, small houses and garages in no list beside them, standing in for their
// swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses: each building's surveyed volumes and
// its pitched roofs as the survey has them (dark slabs, a soffit and a fascia board along their edges), its render's colour,
// dark logs over the Walser houses' whitewashed ground floors, larch on the chalets, dark or grey boards over the barns'
// rubble feet, windows drawn by the walls' material with their house's shutters, a single row of them on the barns, sheds
// and garages, balconies on the valley side where the wall stands high enough over the slope, doors, garage and hay doors,
// chimneys (js/house-group.js). One merged mesh per material; the quarter keeps under 18,000 triangles; on the phone every
// material is one of SIMPLE_SKINS'.

const QUARTER = houseGroup(D, { name: 'Chruezaweg' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the garage above Hauptstrasse 38 and the shed between Riedweg 5 and Aussergasse 20, which
 * OpenStreetMap does not have, return their outlines' walls. `options` (the streamer of js/residential-buildings.js) passes
 * through to the shared engine.
 */
export function buildChruezaweg(scene, options) {
  return QUARTER.build(scene, options);
}
