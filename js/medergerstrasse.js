import * as D from './medergerstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './medergerstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './medergerstrasse-data.js';

// The houses, barns and stables of Litzirüti and of the way up to Medergen rebuilt by hand (js/medergerstrasse-data.js),
// grouped by hamlet: at Litzirüti the Kraftwerk Litzirüti with its switch house; in the meadows below it along the
// Arosastrasse the Casa Mondo, the houses at Arosastrasse 69 and 71 and the hay barns; in the Sunnarüti on the
// Medergerstrasse Im Rütiboda, the Grossviehstall, the farm at number 6, Haus Schulte, the house at number 8 and their barns;
// at the Sonnenrüti the farms at Arosastrasse 63–67; on the Furggaalpweg a hut and the Berghaus; at the Walser hamlet of Tieja
// the houses, huts and barns of the Tiejaweg and its long alp stable; and the hay barns of the Sitawis and the Gassa Hüschi
// on the way up to Medergen; in place of their swissBUILDINGS3D volumes, which the streamed tiles drew as generic houses:
// each building's surveyed volumes and its pitched roofs as the survey has them (grey slabs or dark sheet, a soffit and a
// fascia board along their edges), dark weathered logs over the Walser houses' whitewashed ground floors, silver-grey logs
// over the huts' rubble feet, larch boards over the houses of today, dark or grey boards over the barns' rubble feet, the
// power station's cream render under a pale cornice round its flat roof, windows drawn by the walls' material from their uv
// with the shutters of their house (a single row on the barns, the stables and the huts), carved or timber balconies storey
// by storey on the valley side where the wall stands high enough over the slope (one panel each, no rods), doors, stable and
// hay doors, chimneys (js/house-group.js), and the power station's name in dark letters on its wall to the road. One merged
// mesh per material for all of them. The quarter keeps under 18,000 triangles; on the phone every material is one of
// SIMPLE_SKINS' and the name is left out. (No lift's rope end, no station and no track of the Arosa line lies in or by any
// outline here: the line runs 100 m and more west of the power station.)

const QUARTER = houseGroup(D, {
  name: 'Medergerstrasse',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    paint: ({ g, cell }) => {
      // (the name in dark letters on the render: guessed, no photograph shows it)
      cell('kraftwerk', (w, h) => {
        g.fillStyle = '#2b2420'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(h * 0.62)}px Georgia, 'Times New Roman', serif`;
        g.fillText('Kraftwerk Litzirüti', w / 2, h * 0.55, w * 0.96);
      });
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the power station's switch house, which OpenStreetMap does not have, gets colliders along its
 * outline. `options` pass through to the shared engine (the streamer of js/residential-buildings.js).
 */
export function buildMedergerstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
