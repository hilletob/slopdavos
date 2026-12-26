import * as D from './oberhoefji-data.js';
import { houseGroup } from './house-group.js';
import { buildPhoto } from './oberhoefji-photo.js';
import { buildOberhoefjiGarden } from './oberhoefji-garden.js';
import { buildStore, paintStoreBoards, snowWallColliders } from './flueela-stores.js';

export { HOUSES, BURIED } from './oberhoefji-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './oberhoefji-data.js';

// The buildings round Davos Dorf's east and north-east rebuilt by hand (js/oberhoefji-data.js), grouped by hamlet: the
// old houses of flats, the Walser house and its stable, the new chalet and its garage of Oberhöfji above Dorf, the family
// houses and the shed of the Baslerstrasse, the houses and the Restaurant Chalet Velo's log huts by the Flüelastrasse at
// the mouth of the Flüela valley, the six big barns in the meadows along the Flüelapassstrasse, Chalet Macun and the house
// Mady north of the lake, the chalets, the Walser houses, Haus Surlej, Haus Colonia and the stables along the
// Höhwaldstrasse above the lake, standing in for their swissBUILDINGS3D volumes, which the streamed tiles drew as the
// town's generic houses or the dark farmhouses of js/rural-houses.js: each building's surveyed volumes and its pitched
// roofs as the survey has them (dark, brown or grey slabs, a soffit and a fascia board along their edges; the barns'
// blocks under a low saddle roof along their length), its render's colour, the Walser houses' rendered stone ground floor
// under storeys of dark logs, larch on the newer chalets' upper storeys and gables, the stables' and barns' dark boards over
// their rubble feet with a single row of small windows and their hay doors, the Chalet Velo's logs from the ground, windows
// drawn by the walls' material from their uv (metres along the wall from its middle, the house's storeys up a nominal grid)
// with the shutters of their house or the dark frames of today, balconies storey by storey where the wall stands high
// enough over the slope (their parapets one panel of upright boards, carved boards, bars or glass drawn by the walls'
// material, no rods), eaves slabs round the flat roofs, doors, garage and barn doors, chimneys. One merged mesh per
// material for all of them: the walls (their colours as vertex colours), the dark, the brown and the slate roofs, the trim
// (vertex colours), the glass. The town has many such modules and the phone must cope: the quarter keeps under 18,000
// triangles, the bays of a wall whose windows start and end on the same storeys drawn as one piece, the plinth one quad
// where the ground runs straight, the trim's boxes only with the faces that are seen; on the phone every material is one
// of SIMPLE_SKINS'.

const QUARTER = houseGroup(D, {
  name: 'Oberhoefji',
  hand: { store: (B, house, skin) => { B.decals = skin.decals(); buildStore(B, house, D.wallOut); }, photo: (B, house, skin) => buildPhoto(B, house, skin, D.wallOut) },
  atlas: { cells: D.ATLAS, size: D.ATLAS_SIZE, paint: paintStoreBoards, lazy: true },
  barriers: snowWallColliders
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the house OpenStreetMap does not have returns its outline's walls.
 */
export function buildOberhoefji(scene, options) {
  const quarter = QUARTER.build(scene, options);
  return options?.streamer ? { ...quarter, colliders: [...quarter.colliders, ...buildOberhoefjiGarden(scene).colliders] } : quarter; // (the chalet's terrace: once, never streamed)
}
