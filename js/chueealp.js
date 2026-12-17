import * as D from './chueealp-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './chueealp-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './chueealp-data.js';

// The alp huts, stables, farmhouses and inns of the high side valleys of Davos rebuilt by hand (js/chueealp-data.js), grouped
// by hamlet or alp: the alp huts and the stable of the upper Sertig by the Sutzi; the long alp stable on the Chüealp; the
// Hirtenhütte Rhinertäli; in the Dischma the farmhouses, huts and barns of Gadme and Am Rin, the Alpbeiz Wisenalp with its
// stables, the houses and barns of the Bächwis, the Alpwise and the Jenatschenalp, the hut and stables of the Schürlialp,
// and at Dürrboden the Berggasthaus with its farmhouses, huts and stables; over the pass the Chamanna da Grialetsch CAS;
// in place of their swissBUILDINGS3D volumes, which the streamed tiles drew as generic houses: each building's surveyed
// volumes and its pitched roofs as the survey has them (grey slabs or dark sheet, a soffit and a fascia board along their
// edges), dark weathered logs over the Walser farmhouses' whitewashed ground floors, silver-grey logs over the alp huts'
// rubble feet, larch boards over the holiday houses' render and the new stables' concrete, dark or grey boards over the
// barns' rubble feet, grey rubble stone on the Alpine Club's hut, windows drawn by the walls' material from their uv with
// the shutters of their house (a single row on the barns, the stables and the huts), carved or timber balconies storey by
// storey on the valley side where the wall stands high enough over the slope (one panel each, no rods), doors, stable and
// hay doors, chimneys (js/house-group.js), and the names of the two inns and of the hut in dark letters over their doors.
// One merged mesh per material for all of them. The quarter keeps under 18,000 triangles; on the phone every material is
// one of SIMPLE_SKINS' and the names are left out. (No lift's rope end and no station lies in or by any outline here.)

const QUARTER = houseGroup(D, {
  name: 'Chüealp',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    paint: ({ g, cell }) => {
      // (the names in dark letters on the render: guessed, no photograph shows them)
      const name = (key, text) => cell(key, (w, h) => {
        g.fillStyle = '#2b2420'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(h * 0.62)}px Georgia, 'Times New Roman', serif`;
        g.fillText(text, w / 2, h * 0.55, w * 0.96);
      });
      name('duerrboden', 'Berggasthaus Dürrboden');
      name('wisenalp', 'Alpbeiz Wisenalp');
      name('grialetsch', 'Chamanna da Grialetsch CAS');
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); every building here OpenStreetMap has, so no outline of its own. `options` pass through to
 * the shared engine (the streamer of js/residential-buildings.js).
 */
export function buildChueealp(scene, options) {
  return QUARTER.build(scene, options);
}
