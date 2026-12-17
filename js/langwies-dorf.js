import * as D from './langwies-dorf-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './langwies-dorf-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './langwies-dorf-data.js';

// The houses, inns, farms and barns of Langwies in the Schanfigg rebuilt by hand (js/langwies-dorf-data.js), grouped by
// quarter: Haus Bären, the Gasthof Edelweiss, the bakery and the farmhouses on the Arosastrasse west of the church; the Alte
// Post, Haus Jäger and the houses of the Eggaweg; the Pfarrhaus and the houses and stables of the Eggastrasse; the Reformed
// church with its eight-sided tower and its churchyard wall, and the houses at Arosastrasse 45 and 48; the school and the
// farms, chalets and barns of the Oberwis; up the slope the chalet Niggs Egg and the stables of the Schluocht; and a garage
// block and a woodshed OpenStreetMap lacks, which stood as blank boxes; in place of their swissBUILDINGS3D volumes, which the
// streamed tiles drew as generic houses: each building's surveyed volumes and its pitched roofs as the survey has them (grey
// slate or dark sheet, a soffit and a fascia board along their edges), dark weathered logs over the Walser houses'
// whitewashed ground floors, larch boards over the chalets' render, dark boards over the barns' and stables' rubble or
// concrete feet, the church white with its tower closed, windows drawn by the walls' material from their uv with the
// shutters of their house (a single row on the barns and the stables), carved or timber balconies storey by storey on the
// valley side where the wall stands high enough over the slope (one panel each, no rods), doors, garage, stable and hay
// doors, chimneys (js/house-group.js), and the names of the two inns and of the bakery in dark letters on their walls. One
// merged mesh per material for all of them. The quarter keeps under 18,000 triangles; on the phone every material is one of
// SIMPLE_SKINS' and the names are left out. (No lift's rope end, no station and no railway lies in or by any outline here.)

const QUARTER = houseGroup(D, {
  name: 'Langwies',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    paint: ({ g, cell }) => {
      // (the names in dark letters on the render: guessed, no photograph shows them)
      const name = (key, text) => cell(key, (w, h) => {
        g.fillStyle = '#2b2420'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(h * 0.62)}px Georgia, 'Times New Roman', serif`;
        g.fillText(text, w / 2, h * 0.55, w * 0.96);
      });
      name('edelweiss', 'Gasthof Edelweiss');
      name('altePost', 'Alte Post');
      name('baeckerei', 'Bäckerei');
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the buildings OpenStreetMap does not have (the churchyard wall, the woodshed, the garage
 * block) return their outlines' walls. `options` pass through to the shared engine (the streamer of
 * js/residential-buildings.js).
 */
export function buildLangwiesDorf(scene, options) {
  return QUARTER.build(scene, options);
}
