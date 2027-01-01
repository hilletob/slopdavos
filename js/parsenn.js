import * as D from './parsenn-data.js';
import { houseGroup } from './house-group.js';
import { beizColliders, beizHand } from './bergbeizen.js';

export { BURIED, HOUSES, VIEWS } from './parsenn-data.js';

// js/parsenn.js
// The houses of the Parsenn rebuilt by hand in place of their swissBUILDINGS3D volumes, which the streamed tiles drew as the
// town's blocks of flats (js/parsenn-data.js; the engine: js/house-group.js): the Berggasthaus Parsennhütte with its arched
// foot of rubble, its glazed front room and its terrace, the chair hall by the Totalp's station, the Mungga Hütta (what stands
// on their walls and terraces: js/bergbeizen.js), the huts by the tops of the T-bars, the hall by the Furka Zipper. The lifts'
// stations themselves are js/lift-houses.js' and js/lift-stations.js'.

const QUARTER = houseGroup(D, { hand: beizHand('parsennhuette', 'mungga'), barriers: () => beizColliders('parsennhuette', 'mungga'), name: 'Parsenn' });
export const { doorSill, outlineColliders } = QUARTER;

/** Builds the houses into `scene`; returns { group, colliders } (`options`: the streamer of js/residential-buildings.js) */
export function buildParsenn(scene, options) {
  return QUARTER.build(scene, options);
}
