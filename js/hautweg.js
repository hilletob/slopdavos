import { beizColliders, beizHand } from './bergbeizen.js';
import * as D from './hautweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './hautweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './hautweg-data.js';

// The houses of Sapün up the Hautweg and the buildings on the Weissfluh and the Parsenn rebuilt by hand
// (js/hautweg-data.js), grouped by hamlet or alp: the farmhouses, barns and stables of the lower Hautweg (17–23) with the
// new house at 21; the Berggasthaus Heimeli and its neighbours (29–35); the houses, huts, barns and stables of the upper
// Hautweg (77–88) and of the Hautweg 42–68; the alp huts above; on the Weissfluhgipfel the round station with its mast, the
// building on the summit ridge and the restaurant Der Gipfel; on the Parsenn the hut in the Hauptertäli, the building at
// Totalpweg 21 and the stable at Dorftälliweg 10.1; in place of their swissBUILDINGS3D volumes, which the streamed tiles drew
// as generic houses: each building's surveyed volumes and its pitched roofs as the survey has them (grey slabs or dark
// sheet, a soffit and a fascia board along their edges), dark weathered logs over the Walser houses' whitewashed ground
// floors, silver-grey logs over the alp huts' rubble feet, larch boards over the new houses' white render, dark boards over
// the barns' and stables' rubble feet, grey render and concrete on the summit, windows drawn by the walls' material from
// their uv with the shutters of their house (a single row on the barns, the stables, the huts and the summit's buildings),
// carved or timber balconies storey by storey on the valley side where the wall stands high enough over the slope (one
// panel each, no rods), doors, garage and hay doors, chimneys (js/house-group.js). One merged mesh per material for all of
// them. The quarter keeps under 18,000 triangles; on the phone every material is one of SIMPLE_SKINS'. The three lift
// stations among the round's buildings stay streamed (js/bergbahnen.js draws the ropes into them): the Gipfelbahn's top
// station on the Weissfluhgipfel, the Parsennhüttenbahn's at Totalpweg 19 and the Totalp lift's hut at Totalpweg 19.1.

const QUARTER = houseGroup(D, { hand: beizHand('gipfel', 'strelapass'), barriers: () => beizColliders('gipfel', 'strelapass'), name: 'Hautweg' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); every building here OpenStreetMap has, so no outline of its own. `options` pass through to
 * the shared engine (the streamer of js/residential-buildings.js).
 */
export function buildHautweg(scene, options) {
  return QUARTER.build(scene, options);
}
