// The Berufsfachschule Davos (Bahnhofstrasse 5, beside the Hotel Grischa; js/berufsfachschule.js): its volumes, their
// storeys, which walls are glazed between concrete piers and which are closed, the serrated concrete tower on the street.
// Pure data, shared by the browser module and the tests.
//
// Sources: the outlines from swissBUILDINGS3D (tile 11/1744/1005, batches 1, 2, 4 and 13), the roofs' heights from
// swissSURFACE3D 2020; heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js). The Bahnhofstrasse passes the
// block's west side at −7.5, the Hotel Grischa's car park lies at −17: three storeys to the street, six to the valley.
// The look after Mapillary's street views from the Bahnhofstrasse (416100702810159 of 2015, 363948775023067 and
// 766637250878687 of 2014) and from the Bahnhofplatz over the Hotel Grischa's roof (169339548409417 of 2019): pale
// concrete piers, between them wide fields of dark green glass over dark timber boards; on the street a closed wall of
// grey stone slabs, beside it the narrow tower of upright concrete folds with a slanting head, its foot drawn in. The
// lower wings towards the valley are drawn in the same manner, their fronts and the south end are guessed.
import { outwardRing, wallFrame, onWall, pointInRing } from './spital-data.js';

export const BERUFSFACHSCHULE = {
  exclude: [{ x: -717.8, z: 471.5, r: 3 }, { x: -714.3, z: 458, r: 3 }, { x: -724.5, z: 453.7, r: 3 }, { x: -708.7, z: 458.5, r: 3 }],
  osm: 'w99094513',
  storey: 3.2,
  base: -19, // how far down the walls reach
  // The volumes under flat roofs (world x, z); `from`: standing on the wing's roof; `plain`: walls without windows
  parts: [
    { id: 'block', top: 2.1, ring: [[-717.8, 451.63], [-718.45, 451.22], [-714.17, 444.54], [-720.66, 440.38], [-734.86, 462.56], [-727.72, 467.13]] },
    { id: 'wing', top: -4.87, ring: [[-704.25, 458.19], [-702.32, 455.17], [-715.55, 446.7], [-718.45, 451.22], [-717.8, 451.63], [-726.16, 464.7], [-721.5, 467.68],
      [-720.66, 466.37], [-716.99, 468.72], [-715.98, 467.15], [-712.96, 469.09], [-712.09, 467.73], [-709.79, 469.2], [-709.47, 468.69], [-710.54, 468.01], [-707.25, 462.88]] },
    { id: 'south', top: -7.89, ring: [[-715.98, 467.15], [-716.99, 468.72], [-720.66, 466.37], [-721.5, 467.68], [-723.22, 466.58], [-725.64, 470.2], [-715.95, 476.69],
      [-713.62, 473.2], [-713.19, 473.49], [-710.16, 468.96], [-712.09, 467.73], [-712.96, 469.09]] },
    { id: 'lantern', top: -3.42, from: -4.9, plain: true, ring: [[-716.81, 450.69], [-722.24, 458.81], [-715.3, 463.45], [-713.18, 460.28], [-716.85, 457.82], [-713.55, 452.88]] },
    { id: 'plant', top: -2.63, from: -4.9, plain: true, ring: [[-713.37, 452.62], [-716.85, 457.82], [-712.9, 460.47], [-709.42, 455.27]] },
    { id: 'porch', top: -15, plain: true, ring: [[-705.62, 463.97], [-702.53, 459.34], [-711.75, 453.17], [-714.85, 457.8]] }
  ],
  bay: 3.2, pier: 0.42, out: 0.28, // a bay's width as wished, a pier's width and how far it stands out
  field: [0.95, 2.95], // the glass in its storey, the timber boards under it
  // The street front (m along it from its north end): the slabs, the folded tower, then glazed bays again
  street: { a: [-720.66, 440.38], b: [-734.86, 462.56], slabs: [0, 9.6], slab: [1.2, 0.8], tower: { from: 9.9, to: 14.7, folds: 4, out: 1.5, foot: -4.6, head: [3.6, 1.5] } }
};

/** The storeys' feet of a volume, from the top one down to its base */
export const feetOf = (p) => { const out = []; for (let y = p.top - 0.3 - BERUFSFACHSCHULE.storey; y > BERUFSFACHSCHULE.base; y -= BERUFSFACHSCHULE.storey) out.push(y); return out; };
/** The outline the player's walls stand on */
export const outline = [[-715.55, 446.7], [-714.17, 444.54], [-720.66, 440.38], [-734.86, 462.56], [-727.72, 467.13], [-726.16, 464.7], [-723.22, 466.58], [-725.64, 470.2],
  [-715.95, 476.69], [-713.62, 473.2], [-713.19, 473.49], [-710.16, 468.96], [-709.79, 469.2], [-709.47, 468.69], [-710.54, 468.01], [-707.25, 462.88], [-705.62, 463.97],
  [-702.53, 459.34], [-704.25, 458.19], [-702.32, 455.17]];
export { outwardRing, wallFrame, onWall, pointInRing };
