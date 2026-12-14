import * as D from './jenatschstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES } from './jenatschstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './jenatschstrasse-data.js';

// The houses along the Jörg-Jenatsch-Strasse, the Börtjistrasse, the Alte Flüelastrasse and the Dorfstrasse in Davos Dorf
// rebuilt by hand (js/jenatschstrasse-data.js), standing in for their swissBUILDINGS3D volumes, which the streamed tiles
// drew as the town's generic houses: each house's surveyed volumes (most of them flat-roofed, a tower's stair head over
// them) and its pitched roofs as the survey has them (dark, brown or grey slabs, a soffit and a fascia board along their
// edges), its render's colour (bands of another on the tall block's lower storeys), dark logs on the chalets' top storeys,
// larch boards on the new houses, windows drawn by the walls' material from their uv (metres along the wall from its
// middle, the house's storeys up a nominal grid) with the shutters of their house or the dark frames of today, balconies
// storey by storey where the wall stands high enough over the slope (their parapets one panel of upright boards, bars or
// glass drawn by the walls' material, no rods; a stack of them between two fins of render), doors, garage doors, the
// railings round the garage deck and the terraces, chimneys, eaves slabs, the names of the Parsennresidenz, the Club Hotel
// and the post office. One merged mesh per material for all of them: the walls (their colours as vertex colours), the dark,
// the brown and the slate roofs, the trim (vertex colours), the glass, the names.
// The town has many such modules and the phone must cope: the bays of a wall whose windows start and end on the same
// storeys drawn as one piece, the plinth one quad where the ground runs straight, the trim's boxes only with the faces that
// are seen.

const ATLAS_SIZE = [1024, 128];
export const ATLAS = { parsenn: [0, 0, 640, 64], club: [0, 64, 384, 64], post: [640, 0, 384, 96] };

const QUARTER = houseGroup(D, {
  name: 'Jenatschstrasse', nodeTrim: true,
  atlas: {
    cells: ATLAS, size: ATLAS_SIZE, onPhone: true,
    paint: ({ g, cell }) => {
      const text = (t, colour, font, w, h) => {
        g.fillStyle = colour; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(t, w / 2, h / 2 + 2);
      };
      // (the Parsennresidenz's name in grey capitals on a pale board by its door; the Club Hotel's in white on its dark fascia;
      // the post's in black on yellow over its door)
      cell('parsenn', (w, h) => {
        g.fillStyle = '#e4ddcc'; g.fillRect(0, 0, w, h);
        text('PARSENNRESIDENZ', '#5b5a57', `600 ${Math.round(h * 0.6)}px sans-serif`, w, h);
      });
      cell('club', (w, h) => { g.fillStyle = '#1d1f22'; g.fillRect(0, 0, w, h); text('clubhotel', '#f2f2ee', `600 ${Math.round(h * 0.7)}px sans-serif`, w, h); });
      cell('post', (w, h) => { g.fillStyle = '#f5c400'; g.fillRect(0, 0, w, h); text('DIE POST', '#111111', `700 ${Math.round(h * 0.5)}px sans-serif`, w, h); });
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); a house OpenStreetMap does not have would return its outline's walls.
 */
export function buildJenatschstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
