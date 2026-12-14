import * as D from './wiesner-alpweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './wiesner-alpweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './wiesner-alpweg-data.js';

// The huts on the Wiesner Alp and the houses, farms and barns along the Riedweg, the Oberer and the Unterer Riedweg, the
// Eggaltiweg and the Hauptstrasse's west end in Wiesen rebuilt by hand (js/wiesner-alpweg-data.js), by hamlet: the log huts
// and stables of the Wiesner Alp; a stable on the Rüggmadweg and a barn in the Chäscherliwald; the farmhouse, the chalet and
// the barns of the Oberer Riedweg and the Eggaltiweg; the chalets and barns of Riedweg 35 to 45; the chalets and the cattle
// stable of the Unterer Riedweg; the houses at Hauptstrasse 8 and 10, standing in for their swissBUILDINGS3D volumes, which
// the streamed tiles drew as the town's generic houses: each building's surveyed volumes and its pitched roofs as the survey
// has them (dark or grey slabs, a soffit and a fascia board along their edges), weathered silver-grey or honey-coloured logs
// on the alp's huts from their low rubble feet up, dark logs over the Walser houses' whitewashed ground floors, dark logs,
// honey logs or larch on the chalets' top storeys, larch on the house of today, dark or grey boards over the barns' rubble
// feet and larch over the sheds' and the cattle stable's concrete, windows drawn by the walls' material with their house's
// shutters or the dark frames of today, a single row of them on the stables, barns, sheds and garages, balconies on the
// valley side where the wall stands high enough over the slope, doors, garage and hay doors, and chimneys
// (js/house-group.js). One merged mesh per material; the quarter keeps under 18,000 triangles; on the phone every material is
// one of SIMPLE_SKINS'.
// (a terrace slab the survey has at the ground east of Chalet Bär: its batches out, nothing drawn)

const QUARTER = houseGroup(D, { name: 'Wiesner Alpweg' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the huts OpenStreetMap does not have get colliders on their outlines.
 */
export function buildWiesnerAlpweg(scene, options) {
  return QUARTER.build(scene, options);
}
