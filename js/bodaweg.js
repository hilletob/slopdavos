import * as D from './bodaweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './bodaweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './bodaweg-data.js';

// The houses, farms and barns along the upper Obergasse, the Büelweg and the Bodaweg in Wiesen, towards the Büel, rebuilt by hand
// (js/bodaweg-data.js), from south to north: the farmhouses, stables and houses of Obergasse 36 to 51 at the top of the lane; the
// farmhouses, barns and stables of Obergasse 25 to 35 and Bodaweg 22; the houses of today and the chalets along the Büelweg; the
// chalets of the Bodaweg; two stables by the Brüggatobel and a barn on the Steigmederweg, standing in for their
// swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses: each building's surveyed volumes and
// its pitched roofs as the survey has them (dark or brown slabs, a soffit and a fascia board along their edges), its render's
// colour (the Sunnahus's pale pink ground floor), dark logs over the Walser houses' whitewashed ground floors, dark logs, honey
// logs or larch on the chalets' top storeys, larch on the houses of today, dark boards over the barns' rubble feet, grey
// weathered boards on the woodshed and the barn on the meadows, larch over the sheds' concrete, windows drawn by the walls'
// material with their house's shutters or the dark frames of today, a single row of them on the stables, barns, sheds and the
// garage, balconies on the valley side where the wall stands high enough over the slope, doors, garage and hay doors, and
// chimneys (js/house-group.js). One merged mesh per material; the quarter keeps under 18,000 triangles; on the phone every
// material is one of SIMPLE_SKINS'.
// (three terraces and two slabs the survey has at the ground beside the houses: their batches out, nothing drawn)

const QUARTER = houseGroup(D, { name: 'Bodaweg' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls).
 */
export function buildBodaweg(scene, options) {
  return QUARTER.build(scene, options);
}
