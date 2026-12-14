import * as D from './chummastrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './chummastrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './chummastrasse-data.js';

// The houses of the Chumma hamlets between Frauenkirch and Glaris and the farms round them rebuilt by hand
// (js/chummastrasse-data.js), grouped by hamlet: the Gasthaus Mühle with its name across its gable, its timber annex and
// its stable, the farmhouses, houses of flats, stables and barns of the Chummastrasse, the Lengmattastrasse and the
// Landwasserstrasse 40–44 with the sawmill zur Mühle and the substation Unterschnitt; the farmhouses, barns and stables of
// Zün on the slope above; the farms of the Höfjistrasse; the barns of the Rinerhornstrasse, the old farmhouses of the
// Waldweg in the forest's clearings and three sheds by the drag lifts' valley stations under the Rinerhorn, standing in
// for their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses: each building's surveyed
// volumes and its pitched roofs as the survey has them, its render's colour, dark logs over the Walser farmhouses'
// whitewashed ground floors, larch on the chalets and the houses of today, dark boards over the stables' and barns' rubble
// feet (grey weathered ones in the forest), windows drawn by the walls' material with their house's shutters, balconies
// where the wall stands high enough over the slope, doors, garage and hay doors, chimneys (js/house-group.js). One merged
// mesh per material; the quarter keeps under 18,000 triangles; on the phone every material is one of SIMPLE_SKINS' and the
// inn's name is left out.
// (the valley stations of the Juonli and Juonlimeder drag lifts at Rinerhornstrasse 12 and 15 are left to the streamed
// tiles: js/bergbahnen.js measured the ropes' exits against those volumes)

const QUARTER = houseGroup(D, {
  name: 'Chummastrasse',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    paint: ({ g, cell }) => {
      // (the inn's name as its photographs show it across the gable: dark letters in a broken script on the white render)
      cell('muehle', (w, h) => {
        g.fillStyle = '#2b2622'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(h * 0.6)}px 'UnifrakturMaguntia', 'Old English Text MT', 'Fraktur', serif`;
        g.fillText('Gasthaus Mühle', w / 2, h * 0.54);
      });
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); every building here OpenStreetMap has, so no outline of its own.
 */
export function buildChummastrasse(scene, options) {
  return QUARTER.build(scene, options);
}
