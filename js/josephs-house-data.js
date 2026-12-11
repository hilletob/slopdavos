// The Hotel Joseph's House (the old St. Josephs-Haus, a sanatorium above the Promenade by the Marienkirche, 7270 Davos
// Platz; js/josephs-house.js): its volumes, the floors' grid, the loggias on the south front, the gable with its lantern,
// the dormers, the name. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1743/1008, batches 6, 9, 11, 18, 19, 21, 22, 23, 26 and 31, one building of 24 m
// from the terrace before it to the ridge): the flat roofs' outlines and heights below are its flat roofs, each a prism
// down to the ground; the pitched roofs are its roof triangles as surveyed, the walls under them standing on the roofs'
// outer edges. Heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js). The terrace before the south front
// lies at y 27.4–27.8; the slope rises to 31–33 at the west end and falls to 24–25 at the east wing. OpenStreetMap's
// footprint is w127671918. The look after photographs of the renovated house (the hotel's and the press's): the long
// south front in sand-yellow render on a grey plinth with round arches, the loggias of the sun cure between tan
// pilasters, iron railings on every floor, the centre's top floor arched under the name "JOSEPH'S-HAUS"; the west
// wing's gable with the oculus, three arched windows and the lantern on its ridge; the hipped slate roofs with dormers,
// the east wing's gable; a black-and-white photograph of the old sanatorium shows the same front.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const JOSEPHS_HOUSE = {
  osm: 'w127671918',
  // swissBUILDINGS3D's batches (their centres): left out of the streamed tiles
  exclude: [
    { x: -828.9, z: 129.3, r: 3 }, { x: -875.6, z: 143.8, r: 3 }, { x: -853.6, z: 112.4, r: 3 }, { x: -868.8, z: 139.9, r: 3 },
    { x: -837.5, z: 133.7, r: 3 }, { x: -865.4, z: 143.2, r: 3 }, { x: -833.5, z: 125.7, r: 3 }, { x: -865.1, z: 132.3, r: 3 },
    { x: -851.7, z: 128.6, r: 3 }, { x: -873.7, z: 132.3, r: 3 }
  ],
  // The floors: the plinth (the arcade on the front) up to `plinthTop`, the storeys over it, `storey` m each (the
  // centre's four to 46.2 m, the band with the name over them to its roof)
  plinthTop: 31.4,
  storey: 3.7,
  base: 22, // how far down the walls reach (under the east wing's slope)
  // the windows in their storey (m over its foot), half their width; a bay along the walls
  win: { lo: 0.9, hi: 2.75, half: 0.55 },
  bay: 2.8,
  // The flat-roofed volumes, each a prism to `top` over its outline (world x, z)
  flat: [
    // the centre between the wings, its south face the loggias' and the name's (batch 9)
    { id: 'core', top: 47.73,
      ring: [[-861.6, 119.8], [-862.3, 119.9], [-862.9, 119.9], [-864.0, 120.5], [-864.6, 121.3], [-864.9, 122.5], [-858.1, 133.3], [-862.3, 130.0],
        [-858.2, 134.7], [-859.7, 136.1], [-859.3, 136.6], [-857.1, 134.5], [-856.9, 134.3], [-855.2, 135.9], [-841.7, 133.2], [-841.1, 130.9],
        [-839.8, 131.4], [-839.1, 131.6], [-839.0, 131.3], [-839.7, 131.0], [-835.4, 118.2], [-838.3, 117.3], [-839.3, 115.8], [-840.9, 115.3],
        [-842.0, 115.5], [-843.2, 116.5], [-843.9, 118.0], [-859.2, 121.3], [-859.6, 120.9], [-859.9, 120.7], [-860.6, 120.2]] },
    // the strip along the west gable's north-east flank (batch 9)
    { id: 'core-strip', top: 47.45, ring: [[-867.5, 126.0], [-867.7, 126.2], [-868.3, 125.4], [-864.9, 122.5], [-858.1, 133.3], [-862.3, 130.0], [-866.6, 125.2]] },
    // the bay under the west gable, its front the loggias' (batch 9)
    { id: 'gable-bay', top: 44.0, ring: [[-856.9, 134.3], [-859.3, 136.6], [-859.6, 136.3], [-863.5, 139.8], [-861.5, 141.9], [-854.8, 135.8], [-855.2, 135.9]] },
    // the back wing up the slope (batch 23)
    { id: 'back', top: 41.61, ring: [[-846.0, 118.4], [-853.1, 120.0], [-854.4, 118.6], [-858.0, 119.4], [-858.3, 118.0], [-860.8, 106.2], [-848.6, 103.6], [-845.5, 118.3]] },
    { id: 'back-low', top: 38.19,
      ring: [[-860.6, 120.2], [-861.0, 120.1], [-861.4, 118.0], [-857.9, 117.4], [-857.8, 117.9], [-858.3, 118.0], [-858.0, 119.4], [-854.4, 118.6], [-853.1, 120.0],
        [-859.2, 121.3], [-859.6, 120.9], [-859.9, 120.7]] },
    // the east wing's lower block on the falling slope, its south face with two floors of loggias (batch 31)
    { id: 'east-block', top: 41.18,
      ring: [[-835.7, 134.8], [-827.6, 137.5], [-826.7, 134.7], [-826.1, 134.9], [-822.1, 122.8], [-827.6, 121.0], [-831.8, 133.6], [-833.2, 133.1], [-833.9, 135.2]] },
    // the bay before the east gable, its front the loggias' (batch 21)
    { id: 'east-bay', top: 46.56, ring: [[-833.3, 136.5], [-842.8, 133.4], [-841.7, 133.2], [-839.1, 131.6], [-833.6, 134.2]] },
    // the west wing's flat-roofed block on its north-west side (batch 6)
    { id: 'west-back', top: 49.41, ring: [[-870.6, 127.5], [-872.5, 129.2], [-877.8, 134.0], [-875.0, 137.1], [-869.7, 132.3], [-871.8, 129.9], [-869.9, 128.2]] },
    // the loggias' bay before the west wing's front (batch 19)
    { id: 'west-bay', top: 43.8, ring: [[-863.5, 139.8], [-868.9, 144.7], [-867.4, 146.5], [-861.9, 141.5]] }
  ],
  // The pitched roofs: their triangles as surveyed ([x, y, z] × 3), the outline they stand on at the ground (for the
  // player's walls), `closed`: the outward direction ([x, z]) of walls without windows (the west gable's face), `skip`:
  // the middles of outer edges that are no walls (the west wing's eave strip lying in the west gable's face)
  pitched: [
    // the west wing's hipped roof over five storeys (batch 22)
    { id: 'west-wing', skip: [[-861.05, 138.6], [-861.6, 137.8]],
      ring: [[-869.7, 132.3], [-875.0, 137.1], [-876.1, 135.9], [-879.3, 138.8], [-877.0, 141.3], [-873.4, 145.3], [-871.2, 147.7], [-863.6, 140.9], [-863.7, 139.3],
        [-863.8, 136.7], [-863.6, 132.9], [-867.4, 132.7]],
      tris: [
        [-872.8, 49.6, 144.8, -873.3, 52.3, 141.6, -873.4, 50.4, 144.3], [-873.4, 50.4, 144.3, -873.3, 52.3, 141.6, -875.9, 50.4, 141.4],
        [-875.9, 50.4, 141.4, -873.3, 52.3, 141.6, -876.5, 49.6, 140.8], [-869.7, 48.3, 132.3, -875, 48.3, 137.1, -867.4, 49.6, 132.7],
        [-875, 48.3, 137.1, -876.5, 49.6, 140.8, -867.4, 49.6, 132.7], [-876.5, 49.6, 140.8, -873.3, 52.3, 141.6, -867.4, 49.6, 132.7],
        [-867.4, 49.6, 132.7, -873.3, 52.3, 141.6, -866.5, 50.3, 132.8], [-873.3, 52.3, 141.6, -863.6, 52.2, 132.9, -866.5, 50.3, 132.8],
        [-866.5, 50.3, 132.8, -863.6, 52.2, 132.9, -863.6, 52.2, 132.9], [-863.6, 52.2, 132.9, -863.6, 52.2, 132.9, -863.6, 52.2, 132.9],
        [-863.6, 52.2, 132.9, -863.6, 52.2, 132.9, -863.8, 50.3, 135.8], [-863.6, 52.2, 132.9, -873.3, 52.3, 141.6, -863.8, 50.3, 135.8],
        [-863.8, 50.3, 135.8, -873.3, 52.3, 141.6, -863.8, 50.2, 135.9], [-863.8, 50.2, 135.9, -873.3, 52.3, 141.6, -863.8, 49.6, 136.7],
        [-873.3, 52.3, 141.6, -872.8, 49.6, 144.8, -863.8, 49.6, 136.7], [-863.8, 49.6, 136.7, -872.8, 49.6, 144.8, -863.7, 48.1, 139.3],
        [-859.7, 47.9, 136.1, -863.5, 47.9, 139.5, -859.6, 47.7, 136.3], [-859.6, 47.7, 136.3, -863.5, 47.9, 139.5, -859.3, 47.4, 136.6],
        [-858.7, 47.5, 136, -859.3, 47.4, 136.6, -858.5, 47.2, 136.3], [-858.5, 47.2, 136.3, -859.3, 47.4, 136.6, -863.6, 47.2, 140.9],
        [-859.3, 47.4, 136.6, -863.5, 47.9, 139.5, -863.6, 47.2, 140.9], [-863.5, 47.9, 139.5, -863.7, 48.1, 139.3, -863.6, 47.2, 140.9],
        [-863.7, 48.1, 139.3, -872.8, 49.6, 144.8, -863.6, 47.2, 140.9], [-863.6, 47.2, 140.9, -872.8, 49.6, 144.8, -871.2, 47.2, 147.7],
        [-871.2, 47.2, 147.7, -872.8, 49.6, 144.8, -873.4, 49.6, 145.3], [-872.8, 49.6, 144.8, -873.4, 50.4, 144.3, -873.4, 49.6, 145.3],
        [-873.4, 50.4, 144.3, -875.9, 50.4, 141.4, -873.4, 49.6, 145.3], [-873.4, 49.6, 145.3, -875.9, 50.4, 141.4, -877, 49.6, 141.3],
        [-875.9, 50.4, 141.4, -876.5, 49.6, 140.8, -877, 49.6, 141.3], [-877, 49.6, 141.3, -876.5, 49.6, 140.8, -879.3, 47.2, 138.8],
        [-876.5, 49.6, 140.8, -875, 48.3, 137.1, -879.3, 47.2, 138.8], [-875, 48.3, 137.1, -875.6, 47.7, 136.4, -879.3, 47.2, 138.8],
        [-875.6, 47.7, 136.4, -876.1, 47.2, 135.9, -879.3, 47.2, 138.8]
      ] },
    // the cross wing whose gable faces the front, the lantern on its ridge (batch 11)
    { id: 'west-gable', closed: [0.668, 0.745],
      ring: [[-863.6, 140.9], [-859.6, 137.3], [-856.8, 134.8], [-858.1, 133.3], [-859.9, 131.3], [-866.6, 123.8], [-869.4, 126.4], [-872.5, 129.2], [-871.8, 129.9],
        [-869.7, 132.3], [-867.4, 132.7], [-863.6, 132.9], [-863.8, 136.7], [-863.7, 139.3], [-864.1, 140.3]],
      tris: [
        [-864.1, 47, 140.3, -863.6, 47, 140.9, -863.7, 47.6, 139.9], [-863.6, 47, 140.9, -859.6, 52.1, 137.3, -863.7, 47.6, 139.9],
        [-863.7, 47.6, 139.9, -859.6, 52.1, 137.3, -863.7, 47.9, 139.3], [-863.7, 47.9, 139.3, -859.6, 52.1, 137.3, -863.8, 49.5, 136.7],
        [-859.6, 52.1, 137.3, -860.3, 52.1, 136.6, -863.8, 49.5, 136.7], [-863.8, 49.5, 136.7, -860.3, 52.1, 136.6, -863.8, 50, 135.9],
        [-863.8, 50, 135.9, -860.3, 52.1, 136.6, -863.8, 50.1, 135.8], [-863.8, 50.1, 135.8, -860.3, 52.1, 136.6, -863.6, 52, 132.9],
        [-863.6, 52, 132.9, -860.3, 52.1, 136.6, -863.6, 52, 132.9], [-860.3, 52.1, 136.6, -868.8, 52.1, 127.1, -863.6, 52, 132.9],
        [-863.6, 52, 132.9, -868.8, 52.1, 127.1, -866.5, 50.1, 132.8], [-866.5, 50.1, 132.8, -868.8, 52.1, 127.1, -867.4, 49.5, 132.7],
        [-867.4, 49.5, 132.7, -868.8, 52.1, 127.1, -869.7, 48.1, 132.3], [-869.7, 48.1, 132.3, -868.8, 52.1, 127.1, -871.8, 48.1, 129.9],
        [-871.8, 48.1, 129.9, -868.8, 52.1, 127.1, -872.5, 48.1, 129.2], [-873.4, 47, 130, -872.5, 48.1, 129.2, -873.4, 47, 130],
        [-873.4, 47, 130, -872.5, 48.1, 129.2, -869.4, 52.1, 126.4], [-872.5, 48.1, 129.2, -868.8, 52.1, 127.1, -869.4, 52.1, 126.4],
        [-869.4, 52.1, 126.4, -868.8, 52.1, 127.1, -866.6, 48.1, 123.8], [-866.6, 48.1, 123.8, -868.8, 52.1, 127.1, -859.9, 48.1, 131.3],
        [-868.8, 52.1, 127.1, -860.3, 52.1, 136.6, -859.9, 48.1, 131.3], [-859.9, 48.1, 131.3, -860.3, 52.1, 136.6, -858.1, 48.1, 133.3],
        [-858.1, 48.1, 133.3, -860.3, 52.1, 136.6, -857.1, 48.2, 134.5], [-860.3, 52.1, 136.6, -859.6, 52.1, 137.3, -857.1, 48.2, 134.5],
        [-859.6, 52.1, 137.3, -856.8, 48.1, 134.8, -857.1, 48.2, 134.5], [-857.1, 48.2, 134.5, -856.8, 48.1, 134.8, -857, 48.1, 134.4]
      ] },
    // the west wing's south-west end (batch 26)
    { id: 'west-end', ring: [[-871.7, 146.1], [-873.7, 143.9], [-875.4, 142.0], [-877.3, 139.8], [-879.5, 141.7], [-873.8, 147.9]],
      tris: [
        [-871.7, 47.4, 146.1, -873.8, 47.5, 147.6, -873.8, 47.4, 147.9], [-873.8, 47.5, 147.6, -879.2, 47.5, 141.7, -873.8, 47.4, 147.9],
        [-873.8, 47.4, 147.9, -879.2, 47.5, 141.7, -879.5, 47.4, 141.7], [-879.5, 47.4, 141.7, -879.2, 47.5, 141.7, -877.4, 47.4, 139.8],
        [-877.4, 47.4, 139.8, -879.2, 47.5, 141.7, -877.3, 47.5, 139.8], [-877.3, 47.5, 139.8, -879.2, 47.5, 141.7, -877.2, 47.5, 139.9],
        [-877.2, 47.5, 139.9, -879.2, 47.5, 141.7, -875.4, 48.4, 142], [-879.2, 47.5, 141.7, -873.8, 47.5, 147.6, -875.4, 48.4, 142],
        [-875.4, 48.4, 142, -873.8, 47.5, 147.6, -873.7, 48.4, 143.9], [-873.7, 48.4, 143.9, -873.8, 47.5, 147.6, -871.9, 47.5, 145.9],
        [-871.9, 47.5, 145.9, -873.8, 47.5, 147.6, -871.8, 47.5, 146], [-873.8, 47.5, 147.6, -871.7, 47.4, 146.1, -871.8, 47.5, 146]
      ] },
    // the east wing under its hipped roof, the hip towards the front (batch 18)
    { id: 'east-wing',
      ring: [[-835.4, 118.2], [-839.7, 131.0], [-840.3, 131.3], [-838.9, 131.8], [-835.2, 133.0], [-831.4, 134.3], [-826.8, 120.3], [-830.5, 119.0], [-832.4, 118.4],
        [-834.3, 117.8], [-836.3, 117.2], [-836.5, 117.9]],
      tris: [
        [-830.7, 46.2, 119.5, -836.6, 48.3, 131.1, -835, 46.2, 132.6], [-835, 46.2, 132.6, -836.6, 48.3, 131.1, -835.7, 47, 132.3],
        [-835.7, 47, 132.3, -836.6, 48.3, 131.1, -838, 47, 131.5], [-838, 47, 131.5, -836.6, 48.3, 131.1, -838.8, 46.2, 131.3],
        [-836.6, 48.3, 131.1, -834.5, 46.2, 118.3, -838.8, 46.2, 131.3], [-839.8, 44.5, 131.4, -838.8, 46.2, 131.3, -839.7, 44.5, 131],
        [-839.7, 44.5, 131, -838.8, 46.2, 131.3, -835.4, 44.5, 118.2], [-838.8, 46.2, 131.3, -834.5, 46.2, 118.3, -835.4, 44.5, 118.2],
        [-836.5, 42.5, 117.9, -836, 43.4, 118, -836.3, 42.5, 117.2], [-836, 43.4, 118, -835.4, 44.5, 118.2, -836.3, 42.5, 117.2],
        [-836.3, 42.5, 117.2, -835.4, 44.5, 118.2, -834.3, 46.2, 117.8], [-835.4, 44.5, 118.2, -834.5, 46.2, 118.3, -834.3, 46.2, 117.8],
        [-834.5, 46.2, 118.3, -836.6, 48.3, 131.1, -834.3, 46.2, 117.8], [-836.6, 48.3, 131.1, -832.6, 48.4, 118.9, -834.3, 46.2, 117.8],
        [-834.3, 46.2, 117.8, -832.6, 48.4, 118.9, -832.4, 48.4, 118.4], [-832.4, 48.4, 118.4, -832.6, 48.4, 118.9, -830.5, 46.2, 119],
        [-832.6, 48.4, 118.9, -836.6, 48.3, 131.1, -830.5, 46.2, 119], [-836.6, 48.3, 131.1, -830.7, 46.2, 119.5, -830.5, 46.2, 119],
        [-830.5, 46.2, 119, -830.7, 46.2, 119.5, -826.8, 42.5, 120.3], [-826.8, 42.5, 120.3, -830.7, 46.2, 119.5, -831.4, 42.5, 134.3],
        [-830.7, 46.2, 119.5, -835, 46.2, 132.6, -831.4, 42.5, 134.3], [-831.4, 42.5, 134.3, -835, 46.2, 132.6, -835.2, 46.2, 133],
        [-835, 46.2, 132.6, -835.7, 47, 132.3, -835.2, 46.2, 133], [-835.7, 47, 132.3, -838, 47, 131.5, -835.2, 46.2, 133],
        [-835.2, 46.2, 133, -838, 47, 131.5, -838.9, 46.2, 131.8], [-838, 47, 131.5, -838.8, 46.2, 131.3, -838.9, 46.2, 131.8],
        [-838.8, 46.2, 131.3, -839.8, 44.5, 131.4, -838.9, 46.2, 131.8], [-838.9, 46.2, 131.8, -839.8, 44.5, 131.4, -840.3, 43.6, 131.3],
        [-840.3, 43.6, 131.3, -839.8, 44.5, 131.4, -840.2, 43.6, 131.2]
      ] }
  ],
  // The loggias of the sun cure on the south front: on the wall from `a` to `b` of the volume `part` (a on the left for
  // someone standing before it), `floors` storeys of them from the plinth up, recessed `depth` m behind the wall's
  // face between pilasters; `arched`: the storey over them a row of round arches (the centre's top floor)
  depth: 1.2,
  loggias: [
    { part: 'core', a: [-855.2, 135.9], b: [-841.7, 133.2], floors: 3, arched: true },
    { part: 'gable-bay', a: [-861.5, 141.9], b: [-854.8, 135.8], floors: 3 },
    { part: 'west-bay', a: [-867.4, 146.5], b: [-861.9, 141.5], floors: 3 },
    { part: 'east-bay', a: [-842.8, 133.4], b: [-833.3, 136.5], floors: 4 },
    { part: 'east-block', a: [-835.7, 134.8], b: [-827.6, 137.5], floors: 2 }
  ],
  // The name on the band over the centre's arches (its south face), `w` m wide, from y0 to y1
  name: { a: [-855.2, 135.9], b: [-841.7, 133.2], w: 8.6, y0: 46.38, y1: 47.3 },
  // The west gable's face (a on the left seen from the front): the peak `s` m along it, the oculus in the gable and the
  // three arched windows under it, over the bay's roof
  gable: { a: [-863.6, 140.9], b: [-856.8, 134.8], s: 5.39, oculus: { r: 1.1, y: 49.9 }, triple: { w: 4.2, y0: 44.45, y1: 47.55 } },
  // The lantern on the gable's ridge: its middle (world x, z), its side, its body from y0 to y1, the cap and the finial
  lantern: { x: -860.7, z: 136.1, side: 1.3, y0: 51.0, y1: 53.5, cap: 1.1, finial: 1.3 },
  // The outline the player's walls stand on (js/landmarks.js): the union of the volumes' outlines, the slivers and
  // notches under 1.6 m between them closed (the survey's volumes meet with gaps of a few decimetres; a player could
  // squeeze into them, or meet a wall in the open), traced on a 0.2 m grid and simplified to 0.2 m
  footprint: [
    [-849, 103.6], [-848.5, 103.7], [-846.1, 115.9], [-845.2, 118], [-844, 118], [-843.3, 116.5], [-842, 115.4], [-840.4, 115.4],
    [-839.4, 115.8], [-837.6, 117.6], [-837, 117.8], [-836, 117.2], [-827.4, 120], [-826.9, 120.3], [-826.4, 121.4], [-822.1, 122.9],
    [-825.9, 134.5], [-826.9, 135.3], [-827.6, 137.4], [-832.6, 135.8], [-833.3, 136.5], [-842.6, 133.4], [-854, 135.6], [-856, 136.8],
    [-861.4, 141.8], [-861.8, 141.6], [-863, 142.4], [-867.2, 146.4], [-868.6, 145.6], [-871, 147.6], [-872.4, 146.8], [-873.8, 147.8],
    [-879.5, 141.7], [-878.1, 140.3], [-879.3, 138.9], [-876.3, 135.9], [-877.7, 133.9], [-868, 125], [-865.4, 123], [-864, 120.4],
    [-862, 119.8], [-861.3, 118.9], [-861.2, 118], [-859.8, 117.8], [-858.7, 117.1], [-858.5, 116.7], [-860.7, 106.3]
  ],
  // The dormers on the west wing's front slope: along its eave from `a` to `b`, `s` m along, the front `back` m behind it
  dormers: { a: [-871.2, 147.7], b: [-863.6, 140.9], s: [3.0, 7.3], back: 1.0, depth: 3.0, half: 0.75, h: 1.5 }
};

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
export const flatPart = (id) => JOSEPHS_HOUSE.flat.find((p) => p.id === id);
export const pitchedPart = (id) => JOSEPHS_HOUSE.pitched.find((p) => p.id === id);

/** The storeys over the plinth whose windows fit under a wall's top `y` (0 to 5) */
export function floorsUnder(y) {
  const { plinthTop, storey, win } = JOSEPHS_HOUSE;
  return Math.max(0, Math.floor((y - 0.15 - win.hi - plinthTop) / storey) + 1);
}

/** The loggia on the wall a → b (either way round), or null */
export function loggiaAt(a, b) {
  return JOSEPHS_HOUSE.loggias.find((l) => (near(l.a, a) && near(l.b, b)) || (near(l.a, b) && near(l.b, a))) || null;
}

/** The loggia's bays: their number and width (the pilasters stand at every multiple of it along the wall) */
export function loggiaBays(len) {
  const n = Math.max(1, Math.round(len / 3.0));
  return { n, w: len / n };
}

const triArea = (t) => Math.abs((t[3] - t[0]) * (t[8] - t[2]) - (t[6] - t[0]) * (t[5] - t[2])) / 2;
/** A pitched roof's triangles that cover some ground (the survey's slivers left out) */
export const roofTriangles = (part) => part.tris.filter((t) => triArea(t) > 0.01);

/**
 * The walls under a pitched roof: its triangles' outer edges (used by one triangle only), each turned so that its
 * outside lies on wallFrame's n: [{ a: [x, z], b: [x, z], ya, yb }] (the roof's height at a and b)
 */
export function roofWalls(part) {
  const key = (x, z) => `${x.toFixed(1)},${z.toFixed(1)}`;
  const edges = new Map();
  for (const t of roofTriangles(part)) {
    for (let i = 0; i < 3; i++) {
      const p = [t[i * 3], t[i * 3 + 1], t[i * 3 + 2]], q = [t[((i + 1) % 3) * 3], t[((i + 1) % 3) * 3 + 1], t[((i + 1) % 3) * 3 + 2]];
      const r = [t[((i + 2) % 3) * 3], t[((i + 2) % 3) * 3 + 2]];
      const kp = key(p[0], p[2]), kq = key(q[0], q[2]);
      if (kp === kq) continue;
      const k = kp < kq ? `${kp}|${kq}` : `${kq}|${kp}`;
      if (!edges.has(k)) edges.set(k, []);
      edges.get(k).push({ p, q, r });
    }
  }
  const out = [];
  for (const list of edges.values()) {
    if (list.length !== 1) continue;
    let { p, q, r } = list[0];
    // (the third corner lies inside: the outside on the other side)
    const nx = -(q[2] - p[2]), nz = q[0] - p[0];
    if (nx * (r[0] - p[0]) + nz * (r[1] - p[2]) > 0) [p, q] = [q, p];
    if (Math.hypot(q[0] - p[0], q[2] - p[2]) < 0.3) continue;
    if ((part.skip || []).some(([x, z]) => Math.hypot((p[0] + q[0]) / 2 - x, (p[2] + q[2]) / 2 - z) < 0.3)) continue;
    out.push({ a: [p[0], p[2]], b: [q[0], q[2]], ya: p[1], yb: q[1] });
  }
  return out;
}

/** A pitched roof's height over (x, z) (the highest of its triangles there), or null */
export function roofAt(part, x, z) {
  let best = null;
  for (const t of roofTriangles(part)) {
    const [x0, y0, z0, x1, y1, z1, x2, y2, z2] = t;
    const d = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2);
    const l0 = ((z1 - z2) * (x - x2) + (x2 - x1) * (z - z2)) / d, l1 = ((z2 - z0) * (x - x2) + (x0 - x2) * (z - z2)) / d, l2 = 1 - l0 - l1;
    if (l0 < -1e-6 || l1 < -1e-6 || l2 < -1e-6) continue;
    const y = l0 * y0 + l1 * y1 + l2 * y2;
    if (best === null || y > best) best = y;
  }
  return best;
}

/** The volumes' outlines at the ground (every volume reaches it) */
export const partOutlines = () => [...JOSEPHS_HOUSE.flat.map((p) => p.ring), ...JOSEPHS_HOUSE.pitched.map((p) => p.ring)];
/** The outline the walls stand on at the ground: for the player's walls, js/landmarks.js */
export const groundOutlines = () => [JOSEPHS_HOUSE.footprint];

/** Whether a point lies in the house (any of its volumes' outlines) */
export const inHouse = (x, z) => partOutlines().some((r) => pointInRing(r, x, z));

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
