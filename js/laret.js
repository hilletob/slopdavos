import * as D from './laret-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './laret-data.js';

// The houses of Davos Laret with those north of the Wolfgang pass and the huts and barns of the Parsenn: Walser houses of dark logs over a
// whitewashed ground floor, chalets of brown boards, barns and hay sheds, standing in for their swissBUILDINGS3D volumes, which the
// streamed tiles drew as the town's generic houses. Surveyed and drawn as js/filisur.js says. (The station is a module of its own.)

const VILLAGE = houseGroup(D, { name: 'Laret' });
export const { doorSill, outlineColliders } = VILLAGE;

/** Builds the village's houses into `scene`; returns { group, colliders } (js/house-group.js) */
export const buildLaret = (scene, options) => VILLAGE.build(scene, options);
