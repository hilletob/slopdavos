import * as D from './arosastrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './arosastrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './arosastrasse-data.js';

// The houses of Langwies in the Schanfigg rebuilt by hand (js/arosastrasse-data.js), grouped by street: the station of the
// Rhaetian Railway on the Arosa line, the Gleichrichtergebäude and the houses of the Bahnhofplatz, the Chalet Sunnaschyn
// across the tracks; the farmhouses, chalets and flats of the Alte Gasse; the chalets, the old post house, the Alte Säge and
// a big barn along the Bahnhofstrasse east of the village; along the Arosastrasse below the village the house at number 29
// and its workshop, the farmhouse at Wiseltistrasse 21, the double farmhouse at 30–32 with its barn, the big stable at 34
// and the farm at 40; the houses of the Schluochtweg and the transformer house at the Alte Gasse's foot; in place of their
// swissBUILDINGS3D volumes, which the streamed tiles drew as generic houses: each building's surveyed volumes and its
// pitched roofs as the survey has them (grey slabs or dark sheet, a soffit and a fascia board along their edges), dark
// weathered logs over the Walser farmhouses' whitewashed ground floors, larch boards over the chalets' render, dark boards
// over the barns' rubble feet, windows drawn by the walls' material from their uv with the shutters of their house (a
// single row on the barns, the stable and the workshops), carved or timber balconies storey by storey on the valley side
// where the wall stands high enough over the slope (one panel each, no rods), doors, stable, hay and garage doors,
// chimneys, eaves slabs round the two flat roofs (js/house-group.js), the station's name in white on a blue board on its
// wall to the tracks and the word Post over the post house's door. One merged mesh per material for all of them. The
// quarter keeps under 18,000 triangles; on the phone every material is one of SIMPLE_SKINS' and the names are left out.
// (The station's platform and tracks stay clear: its walls stand 5 m and more off the tracks' middles. No lift's rope end
// lies in or by any outline here.)

const QUARTER = houseGroup(D, {
  name: 'Arosastrasse',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    paint: ({ g, cell }) => {
      // (the station's name board: white letters on the railway's blue, a white rim; guessed, no photograph shows it)
      cell('langwies', (w, h) => {
        g.fillStyle = '#1d3f8a'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#f2f2ee'; g.lineWidth = Math.max(2, h * 0.05); g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h * 0.88);
        g.fillStyle = '#f2f2ee'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(h * 0.6)}px 'Helvetica Neue', Arial, sans-serif`;
        g.fillText('Langwies', w / 2, h * 0.54, w * 0.9);
      });
      // (the post house's word in dark letters on the render: guessed)
      cell('post', (w, h) => {
        g.fillStyle = '#2b2420'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(h * 0.72)}px Georgia, 'Times New Roman', serif`;
        g.fillText('Post', w / 2, h * 0.55, w * 0.96);
      });
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the workshop by Arosastrasse 29 and the transformer house, which OpenStreetMap lacks, get one
 * along each of their walls. `options` pass through to the shared engine (the streamer of js/residential-buildings.js).
 */
export function buildArosastrasse(scene, options) {
  return QUARTER.build(scene, options);
}
