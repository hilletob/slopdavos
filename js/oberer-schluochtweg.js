import * as D from './oberer-schluochtweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './oberer-schluochtweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './oberer-schluochtweg-data.js';

// The houses, farms and barns of the upper village of Wiesen between the Riedweg and the Oberer Schluochtweg, rebuilt by hand
// (js/oberer-schluochtweg-data.js), grouped by street: the farmhouses and chalets of the Riedweg high above the village with a
// stable and a garage; the farmhouses, stables, barns and houses of flats of the Aussergasse; the farmhouse, the house of today
// and the shed of the Unterer Riedweg; the houses along the Hauptstrasse with the Hotel Bellevue, the old post office and a big
// house of about 1900 below the road; and the chalets, the pair of houses and the houses of today along the Oberer
// Schluochtweg with their garages, standing in for their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's
// generic houses: each building's surveyed volumes and its pitched roofs as the survey has them (dark slabs, a soffit and a
// fascia board along their edges), the flat roofs with their eaves slabs and the terraces' railings, its render's colour, dark
// logs over the Walser houses' whitewashed ground floors, dark or honey logs and larch on the chalets' top storeys and gables,
// larch on the houses of today, dark or weathered grey boards over the barns' rubble feet, windows drawn by the walls' material
// with their house's shutters, the Bellevue's white frames or the dark frames of today, a single row of them on the stables,
// barns, sheds and garages, balconies on the valley side where the wall stands high enough over the slope, doors, garage and
// hay doors, chimneys, and the Bellevue's name over its east front (js/house-group.js). One merged mesh per material; the
// quarter keeps under 18,000 triangles; on the phone every material is one of SIMPLE_SKINS' (the name, a decal, is drawn on
// the desktop only).

const QUARTER = houseGroup(D, {
  name: 'ObererSchluochtweg',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    // (the hotel's name as it stands over its front: dark grey roman capitals, widely spaced)
    paint: ({ g, cell }) => {
      cell('bellevue', (w, h) => {
        g.fillStyle = '#3d3b37'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `600 ${Math.round(h * 0.7)}px 'Times New Roman', Georgia, serif`;
        g.fillText('B E L L E V U E', w / 2, h * 0.54);
      });
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls). `options` is passed on (js/residential-buildings.js' streamer).
 */
export function buildObererSchluochtweg(scene, options) {
  return QUARTER.build(scene, options);
}
