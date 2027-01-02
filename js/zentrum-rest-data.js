// The last generic houses of Davos Platz's quarters off the Promenade, on five streets (js/zentrum-rest.js): the
// Kurgartenstrasse (kg), the Guggerbachstrasse (gg), the Talstrasse (tl), the Scalettastrasse (sc) and the Mattastrasse
// (ma). The streamed tiles drew them as white boxes with one grid of windows; each now has its own render, windows,
// balconies and roof. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the batches named in each house's `exclude`): the walls' outlines at the ground and the flat
// roofs' outlines and heights below are its volumes (a roof's own outline where its eaves reach past the walls), heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js). The look after Mapillary's street photographs (CC BY-SA,
// 2013–2026), each photograph's bearing checked against the outlines; where none shows a house it is built plausibly in
// the street's style (the house's note says so):
//   kg-a  w116881160   Allod Park, the west block: cream render, dark eaves, small windows, stair towers over the roof
//                      (from the north, 2014: the north-east front behind the Kirchner Museum's wall). Its south side
//                      and balconies guessed.
//   kg-b  w116881159   Allod Park, the east block, kg-a's twin (from the north, 2014–2015, six photographs: the north
//                      and west fronts, the towers, the sign "Restaurant Allod Park Reception"). South side guessed.
//   kg-c  w116881153   the nine-storey block: cream render, brown balcony parapets across the south-west front between
//                      white posts (from the south-west, 2015, three photographs). The other sides guessed.
//   kg-c-garage (no OSM id, batch 1 of 11/1747/1014): the low concrete block north-west of kg-c, guessed (garages).
//   kg-d  w116881144   the white block with dark brown balconies on its south front (from the south, 2026, far off past
//                      the scaffolded house on the corner, which is not this one). North side guessed.
//   gg-a  w124794937   white, pale grey plinth, tall windows in dark frames (from the north-west, 2013: the far end of
//                      the street past the SAMD's main building, which fills the photographs' right half and is not
//                      this one). Mostly guessed.
//   gg-b  w124794956   white-cream block of six storeys (from the east, 2014; wrapped in scaffolding sheets in 2013).
//   gg-c  w124794938   the ochre corner house with grey sgraffito quoins and a shop on the ground floor (from the
//                      north-west, 2013); its low wings to the south and west, and the low part south of it that
//                      OpenStreetMap does not have (batch 16 of 11/1745/1008 holds gg-b, gg-c, gg-e and gg-f: all
//                      rebuilt here).
//   gg-e  w225913304   the light grey house behind gg-c, guessed (no photograph shows it).
//   gg-f  w1529628189  the low annex beside it, guessed.
//   gg-d  w124795042   pale pink block with timber balconies, guessed (the photographs from the west show the chalets
//                      before it, those from the south-east the Haus Notar Engi, w221123485).
//   tl-a  w126895343   beige, deep dark eaves, dark brown timber balconies on the west front (from the south-west, 2021
//                      and 2026); the low wing to the north. East side guessed.
//   tl-b  w117012241   the white three-storey house with the red-brown band under its eaves (from the south-west, 2013),
//                      and Salzgeber's showroom before it (batch 13, and batch 3 that OpenStreetMap does not have): the
//                      glazed ground floor, the red-brown fascia with the firm's name (2013).
//   sc-a  w117012180   the beige apartment complex: four blocks, loggias behind glass parapets, a round stair tower
//                      (from the south-east and east, 2013 and 2015); the low deck before it with the restaurant (batch 8
//                      of 11/1748/1015, no OSM id).
//   sc-b  w117012136   the cream block, plain punched windows (from the north-east, 2014: the left side of the
//                      photographs; the terraced block beyond is not this one). South and west sides guessed.
//   sc-c  w116881170   light grey block with a lower ring round its top floor, guessed (no photograph).
//   ma-a  w117012160   white, timber balconies, guessed (the photographs from the south-east show the house before it,
//                      w126271055, js/mattastrasse-1.js).
//   ma-b  w1159013600  ochre with green shutters, guessed (no photograph).
// Left as they are: the three surveyed houses south-west of gg-d without an OSM id (batches 3, 4, 7 of 11/1745/1009,
// a cross-gabled chalet and its neighbours, which no exclude here touches) and the strip of ma-b's batch north of it that
// lies inside the neighbour's volume (w124795063).
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// The look of a house's windows (the wall material's `style`, js/zentrum-rest.js WINDOW_STYLES)
export const STYLE = { block: 0, modern: 1, chalet: 2, shutters: 3, framed: 4, tall: 5, small: 6 };

// colours (linear)
const CREAM = [0.56, 0.48, 0.26], WHITE = [0.6, 0.6, 0.58], BEIGE = [0.5, 0.43, 0.31], OCHRE = [0.6, 0.43, 0.13];
const PINK = [0.6, 0.45, 0.4], GREY = [0.46, 0.47, 0.47], CONCRETE = [0.27, 0.27, 0.26], PLINTH = [0.27, 0.265, 0.25];
const DARK = [0.06, 0.06, 0.065], BROWN = [0.2, 0.09, 0.04], TIMBER = [0.28, 0.13, 0.05], REDBROWN = [0.24, 0.06, 0.035];

export const ZENTRUM_REST = {
  // the bays and the storeys of every house's wall are laid out on this one grid in uv (m): u and v scaled to it
  grid: { bay: 3.0, storey: 3.0 },
  houses: [
    {
      id: 'kg-a', osm: 'w116881160', name: 'Allod Park, the west block',
      exclude: [{ x: -196.7, z: -456.7, r: 3 }],
      parts: [{ top: -1.06, ring: [[-197.5, -462.4], [-196.6, -464.3], [-203.2, -467.3], [-204.9, -463.7], [-203.7, -463.1], [-204.7, -461.0],
        [-205.9, -461.5], [-208.0, -456.9], [-206.5, -456.2], [-208.0, -453.1], [-192.5, -446.0], [-191.1, -449.2], [-190.1, -448.7], [-188.1, -453.1],
        [-188.9, -453.5], [-187.7, -456.0], [-187.0, -455.7], [-185.4, -459.1], [-193.2, -462.7], [-194.1, -460.8]] }],
      foot: -14.7, floors: 5, style: STYLE.block,
      wall: CREAM, plinth: PLINTH, fascia: DARK,
      // (the stair towers rise over the roof at the plan's two steps, as on the photographs)
      towers: [{ near: [-189.1, -451.0], w: 3.2, d: 3.0, rise: 1.5 }, { near: [-207.2, -456.6], w: 3.2, d: 3.0, rise: 1.5 }],
      balconies: [{ side: 'south', from: 0.12, to: 0.88, out: 1.3, kind: 'rail', colour: [0.5, 0.48, 0.42], rail: [0.15, 0.08, 0.04] }],
      door: { side: 'north', at: 0.62, canopy: DARK }
    },
    {
      id: 'kg-b', osm: 'w116881159', name: 'Allod Park, the east block',
      exclude: [{ x: -165.3, z: -492.5, r: 3 }],
      parts: [{ top: 1.94, ring: [[-173.7, -496.6], [-174.7, -497.1], [-176.8, -492.4], [-175.2, -491.7], [-176.5, -488.7], [-161.5, -481.9],
        [-160.1, -484.9], [-158.6, -484.2], [-156.6, -488.7], [-157.5, -489.3], [-156.5, -491.7], [-155.4, -491.2], [-153.9, -494.7], [-162.1, -498.4],
        [-163.0, -496.5], [-166.2, -497.9], [-165.3, -499.9], [-172.0, -502.9], [-173.6, -499.5], [-172.5, -499.1]] }],
      foot: -11.5, floors: 5, style: STYLE.block,
      wall: [0.57, 0.49, 0.27], plinth: PLINTH, fascia: DARK,
      towers: [{ near: [-157.0, -490.4], w: 3.2, d: 3.0, rise: 1.5 }, { near: [-175.6, -491.6], w: 3.2, d: 3.0, rise: 1.5 }],
      balconies: [{ side: 'south', from: 0.12, to: 0.88, out: 1.3, kind: 'rail', colour: [0.5, 0.48, 0.42], rail: [0.15, 0.08, 0.04] }],
      door: { side: 'west', at: 0.5, canopy: DARK }
    },
    {
      id: 'kg-c', osm: 'w116881153', name: 'the nine-storey block',
      exclude: [{ x: -135.4, z: -542.2, r: 3 }],
      parts: [
        { top: 14.27, ring: [[-122.0, -542.9], [-138.6, -553.9], [-150.3, -536.0], [-133.7, -525.1]] },
        // the south-east wing
        { top: 11.89, ring: [[-129.2, -531.95], [-125.8, -529.0], [-117.8, -541.1], [-122.8, -544.4], [-123.2, -543.8], [-122.0, -542.9]] },
        // the north-west strip and the low corner before it
        { top: 11.89, ring: [[-138.6, -553.9], [-137.4, -553.0], [-136.9, -553.7], [-141.6, -556.7], [-149.3, -545.0], [-145.9, -542.8]] },
        { top: 9.1, ring: [[-148.2, -544.3], [-152.9, -537.1], [-150.6, -535.6], [-145.9, -542.8]] },
        // the stair and the entrance on the north-east side
        { top: 11.45, ring: [[-126.0, -545.6], [-124.9, -547.2], [-133.6, -552.9], [-134.6, -551.3]] },
        { top: 8.8, ring: [[-140.2, -555.8], [-136.9, -553.7], [-137.4, -553.0], [-134.6, -551.3], [-133.6, -552.9], [-131.8, -551.7], [-131.5, -552.2], [-139.2, -557.3]] },
        { top: 8.8, ring: [[-123.2, -543.8], [-122.8, -544.4], [-119.1, -541.9], [-118.0, -543.5], [-124.5, -547.8], [-124.9, -547.2], [-126.0, -545.6]] },
        { top: -10.9, ring: [[-133.1, -553.3], [-130.7, -557.1], [-137.1, -561.3], [-140.5, -556.0], [-140.2, -555.8], [-139.2, -557.3]] }
      ],
      foot: -11.75, floors: 9, style: STYLE.block,
      wall: [0.58, 0.5, 0.28], plinth: PLINTH, fascia: [0.5, 0.48, 0.42],
      // the balconies across the south-west front (the survey's strip before it), brown parapets, white posts
      balconies: [{ side: 'south-west', part: 0, from: 0.02, to: 0.98, out: 1.75, kind: 'solid', colour: [0.17, 0.08, 0.035], slab: [0.55, 0.53, 0.48], posts: 4 }],
      door: { side: 'north-east', part: 7, at: 0.5, canopy: [0.5, 0.48, 0.42] }
    },
    {
      // (no OSM id: its walls are returned as colliders)
      id: 'kg-c-garage', osm: null, name: 'the garages north-west of the nine-storey block',
      exclude: [{ x: -148, z: -566, r: 3 }],
      parts: [{ top: -9.6, ring: [[-150.4, -550.5], [-134.8, -574.3], [-145.7, -581.5], [-161.3, -557.7]] }],
      foot: -14.5, floors: 1, style: STYLE.small,
      wall: CONCRETE, plinth: [0.22, 0.22, 0.21], fascia: [0.3, 0.3, 0.29],
      garages: { side: 'east', n: 8, colour: [0.32, 0.33, 0.33] }
    },
    {
      id: 'kg-d', osm: 'w116881144', name: 'the white block with the brown balconies',
      exclude: [{ x: -108.6, z: -313.9, r: 3 }],
      parts: [{ top: -5.26, ring: [[-93.5, -312.5], [-94.8, -320.7], [-104.2, -319.2], [-104.3, -320.3], [-114.4, -318.8], [-114.2, -317.4], [-123.8, -315.9],
        [-122.6, -308.2], [-116.1, -309.2], [-115.8, -307.3], [-99.4, -309.8], [-99.7, -311.6]],
      roof: [[-93.0, -312.1], [-94.4, -321.3], [-103.8, -319.8], [-103.9, -320.9], [-114.9, -319.2], [-114.7, -317.8], [-124.3, -316.3], [-123.0, -307.6],
        [-116.5, -308.6], [-116.2, -306.7], [-98.8, -309.4], [-99.1, -311.2]] }],
      foot: -20.0, floors: 5, style: STYLE.block,
      wall: WHITE, plinth: [0.3, 0.3, 0.29], fascia: [0.07, 0.04, 0.025],
      balconies: [
        { side: 'south', near: [-108, -307.9], from: 0.05, to: 0.6, out: 1.4, kind: 'timber', colour: [0.5, 0.5, 0.48], rail: BROWN },
        { side: 'south', near: [-96.5, -310.6], from: 0.1, to: 0.9, out: 1.3, kind: 'timber', colour: [0.5, 0.5, 0.48], rail: BROWN }
      ],
      door: { side: 'north', at: 0.5, canopy: [0.07, 0.04, 0.025] }
    },
    {
      id: 'gg-a', osm: 'w124794937', name: 'the white house on the Guggerbachstrasse',
      exclude: [{ x: -499.6, z: 116.9, r: 3 }],
      parts: [{ top: -4.53, ring: [[-493.5, 104.8], [-499.1, 102.8], [-505.4, 120.2], [-507.5, 119.6], [-510.0, 126.6], [-498.2, 130.9], [-492.0, 114.3],
        [-493.9, 113.0], [-490.3, 107.7]] }],
      foot: -13.3, floors: 3, style: STYLE.tall,
      wall: [0.6, 0.6, 0.59], plinth: [0.38, 0.38, 0.37], fascia: [0.5, 0.5, 0.49],
      door: { side: 'east', at: 0.5, canopy: [0.5, 0.5, 0.49] }
    },
    {
      id: 'gg-b', osm: 'w124794956', name: 'the white-cream block',
      exclude: [{ x: -475.6, z: 126.4, r: 3 }],
      parts: [
        { top: 2.8, ring: [[-478.5, 123.7], [-477.8, 122.5], [-471.5, 127.2], [-464.5, 116.9], [-482.4, 101.9], [-485.2, 109.7], [-489.2, 115.6]] },
        // the low link south of it, between gg-c's wing and gg-e (one floor over the yard)
        { top: -10.0, ring: [[-478.2, 134.9], [-475.9, 136.4], [-467.6, 123.8], [-468.7, 123.1], [-471.5, 127.2], [-477.8, 122.5], [-478.5, 123.7], [-480.0, 122.5],
          [-482.6, 126.5], [-475.9, 131.4]] }
      ],
      foot: -14.9, floors: 6, style: STYLE.modern,
      wall: [0.6, 0.59, 0.55], plinth: [0.3, 0.3, 0.3], ground: [0.36, 0.36, 0.35], fascia: [0.12, 0.12, 0.13],
      balconies: [{ side: 'south-west', part: 0, from: 0.15, to: 0.85, out: 1.4, kind: 'glass', colour: [0.5, 0.5, 0.48] }],
      door: { side: 'north-east', at: 0.5, canopy: [0.12, 0.12, 0.13] }
    },
    {
      id: 'gg-c', osm: 'w124794938', name: 'the ochre corner house',
      exclude: [],
      parts: [
        { top: 1.52, ring: [[-464.5, 127.0], [-466.8, 130.4], [-462.8, 133.0], [-464.5, 135.5], [-460.2, 138.3], [-451.7, 125.2], [-459.9, 119.9], [-461.6, 122.5],
          [-461.2, 122.8], [-464.1, 127.2]] },
        // the stair tower and the low pieces west of the main block
        { top: 2.38, ring: [[-466.5, 125.7], [-464.1, 127.2], [-461.2, 122.8], [-463.6, 121.2]] },
        { top: -1.68, ring: [[-462.8, 133.0], [-466.8, 130.4], [-464.5, 127.0], [-465.2, 126.5], [-469.1, 132.5], [-464.5, 135.5]] },
        // the wing round its south and west sides
        { top: -10.41, ring: [[-465.2, 126.5], [-466.5, 125.7], [-464.7, 122.9], [-466.8, 121.4], [-468.2, 123.4], [-467.6, 123.8], [-474.8, 134.7], [-462.1, 143.2],
          [-453.5, 130.4], [-454.6, 129.7], [-460.2, 138.3], [-462.4, 136.8], [-469.1, 132.5]] },
        // the low part south of the wing (no OSM id of its own)
        { top: -13.04, ring: [[-474.8, 134.7], [-475.9, 136.4], [-480.3, 144.2], [-463.2, 150.9], [-459.0, 143.7], [-460.0, 143.2], [-453.4, 131.4], [-454.0, 131.1],
          [-462.1, 143.2]] }
      ],
      foot: -16.5, floors: 6, style: STYLE.framed,
      wall: OCHRE, plinth: [0.3, 0.29, 0.27], ground: [0.55, 0.4, 0.13], fascia: [0.55, 0.55, 0.53],
      quoins: [0.36, 0.36, 0.36],
      shopfront: { side: 'north-east', part: 0, from: 0.3, to: 0.95 },
      door: { side: 'north-east', part: 0, at: 0.13, canopy: [0.55, 0.55, 0.53] }
    },
    {
      id: 'gg-e', osm: 'w225913304', name: 'the light grey house behind the corner house',
      exclude: [],
      parts: [{ top: -4.04, ring: [[-481.0, 142.2], [-478.7, 135.8], [-475.9, 131.4], [-485.6, 124.4], [-489.2, 129.2], [-492.8, 139.3], [-486.9, 141.1], [-486.7, 140.2]] }],
      foot: -16.4, floors: 4, style: STYLE.block,
      wall: GREY, plinth: PLINTH, fascia: [0.2, 0.2, 0.21],
      balconies: [{ side: 'south', from: 0.1, to: 0.9, out: 1.2, kind: 'rail', colour: [0.5, 0.5, 0.49], rail: [0.2, 0.21, 0.22] }],
      door: { side: 'south', at: 0.75, canopy: [0.2, 0.2, 0.21] }
    },
    {
      id: 'gg-f', osm: 'w1529628189', name: 'the low annex',
      exclude: [],
      parts: [{ top: -9.59, ring: [[-496.2, 127.5], [-499.2, 135.8], [-492.4, 138.3], [-489.4, 129.9]] }],
      foot: -16.1, floors: 2, style: STYLE.shutters,
      wall: [0.58, 0.47, 0.25], plinth: PLINTH, fascia: [0.22, 0.1, 0.045],
      door: { side: 'south', at: 0.5, canopy: [0.22, 0.1, 0.045] }
    },
    {
      id: 'gg-d', osm: 'w124795042', name: 'the pale pink block',
      exclude: [{ x: -454.2, z: 84.3, r: 3 }, { x: -445, z: 83.8, r: 3 }],
      parts: [
        { top: -0.38, ring: [[-447.2, 79.4], [-446.8, 78.6], [-456.2, 73.2], [-460.5, 80.7], [-458.2, 82.1], [-462.3, 89.3], [-451.9, 95.4], [-446.8, 86.7]],
          roof: [[-463.0, 89.5], [-451.7, 96.0], [-446.8, 87.6], [-446.5, 82.9], [-446.1, 78.4], [-456.3, 72.5], [-461.2, 80.9], [-458.8, 82.3]] },
        // the low wing on the east
        { top: -9.49, ring: [[-446.8, 86.7], [-443.9, 88.4], [-440.8, 83.1], [-447.2, 79.4]] }
      ],
      foot: -16.0, floors: 5, style: STYLE.block,
      wall: PINK, plinth: PLINTH, fascia: [0.1, 0.06, 0.04],
      balconies: [{ side: 'south-west', part: 0, from: 0.08, to: 0.92, out: 1.3, kind: 'timber', colour: [0.5, 0.48, 0.45], rail: TIMBER }],
      door: { side: 'north-east', part: 0, at: 0.3, canopy: [0.1, 0.06, 0.04] }
    },
    {
      id: 'tl-a', osm: 'w126895343', name: 'the beige house with the timber balconies',
      exclude: [{ x: 633.9, z: -763.1, r: 3 }, { x: 632.3, z: -777.3, r: 3 }],
      parts: [
        { top: 3.63, ring: [[640.7, -768.7], [642.4, -768.3], [643.3, -772.5], [641.8, -772.8], [642.4, -775.7], [641.2, -776.0], [641.8, -779.1], [640.1, -779.5],
          [641.3, -785.3], [634.6, -786.6], [634.1, -784.1], [631.7, -784.6], [631.6, -784.0], [625.6, -785.2], [625.0, -782.1], [623.1, -782.5], [622.2, -777.8],
          [622.7, -777.7], [621.6, -772.5], [623.9, -772.0], [623.6, -770.4], [628.1, -769.5], [629.0, -774.0], [629.1, -773.9], [631.3, -773.5], [631.4, -774.2],
          [638.1, -772.9], [637.4, -769.4]],
        roof: [[642.4, -779.5], [640.7, -779.9], [641.9, -785.7], [634.2, -787.2], [633.7, -784.7], [631.3, -785.2], [631.2, -784.6], [625.2, -785.8], [624.6, -782.7],
          [622.7, -783.1], [621.6, -777.5], [622.1, -777.3], [621.0, -772.1], [623.3, -771.6], [623.0, -770.0], [628.5, -768.9], [629.4, -773.4], [631.6, -772.9],
          [631.8, -773.6], [637.5, -772.5], [636.8, -769.0], [642.8, -767.7], [643.9, -772.9], [642.4, -773.2], [643.0, -776.1], [641.8, -776.4]] },
        // the garage to the north, under a lawn
        { top: -6.98, lawn: true, ring: [[640.7, -768.7], [637.4, -769.4], [638.1, -772.9], [631.4, -774.2], [631.3, -773.5], [629.1, -773.9], [627.7, -767.2], [628.6, -767.0],
          [627.1, -759.5], [628.8, -759.1], [627.7, -754.1], [638.1, -751.9], [640.6, -764.1], [639.8, -764.3]] }
      ],
      foot: -8.0, floors: 4, style: STYLE.block,
      wall: BEIGE, plinth: PLINTH, fascia: [0.09, 0.045, 0.025],
      balconies: [
        { side: 'west', part: 0, near: [622.2, -780], from: 0.0, to: 1.0, out: 1.3, kind: 'timber', colour: [0.3, 0.15, 0.07], rail: [0.11, 0.05, 0.025], flowers: true },
        { side: 'west', part: 0, near: [622.2, -775], from: 0.0, to: 1.0, out: 1.3, kind: 'timber', colour: [0.3, 0.15, 0.07], rail: [0.11, 0.05, 0.025], flowers: true }
      ],
      door: { side: 'west', part: 1, at: 0.5, canopy: [0.09, 0.045, 0.025] }
    },
    {
      id: 'tl-b', osm: 'w117012241', name: 'the white house with the red-brown band',
      exclude: [{ x: 687.7, z: -1237, r: 3 }],
      parts: [{ top: 4.11, ring: [[691.8, -1227.1], [696.8, -1242.7], [683.5, -1246.9], [678.8, -1231.2]],
        roof: [[697.4, -1243.1], [683.2, -1247.5], [678.0, -1230.9], [692.2, -1226.4]] }],
      foot: -6.0, floors: 3, style: STYLE.block, fasciaDepth: 0.7,
      wall: WHITE, plinth: [0.3, 0.3, 0.29], fascia: REDBROWN, band: REDBROWN,
      balconies: [{ side: 'east', from: 0.2, to: 0.8, out: 1.2, kind: 'rail', colour: [0.5, 0.5, 0.49], rail: [0.2, 0.2, 0.21] }],
      door: { side: 'west', at: 0.6, canopy: REDBROWN }
    },
    {
      // (Salzgeber's showroom: batch 13 of OpenStreetMap's tl-b and batch 3, which OpenStreetMap does not have; its walls
      // join tl-b's outline)
      id: 'tl-b-hall', osm: 'w117012241', name: 'Salzgeber\'s showroom',
      exclude: [{ x: 684.4, z: -1226.3, r: 3 }, { x: 684.3, z: -1215.4, r: 3 }],
      parts: [
        { top: 0.15, ring: [[692.5, -1204.5], [697.1, -1219.1], [674.3, -1226.2], [671.3, -1216.6]] },
        { top: 0.38, ring: [[678.8, -1231.2], [691.8, -1227.1], [690.0, -1221.3], [677.0, -1225.4]] }
      ],
      foot: -6.1, floors: 2, style: STYLE.block, fasciaDepth: 1.1,
      wall: [0.56, 0.56, 0.55], plinth: [0.3, 0.3, 0.29], fascia: REDBROWN,
      shopfront: { side: 'south', part: 0, from: 0.04, to: 0.96 },
      shopfront2: { side: 'west', part: 0, from: 0.1, to: 0.9 },
      // the firm's name along the fascia over the showroom
      lettering: { side: 'south', part: 0, key: 'salzgeber', from: 0.18, to: 0.82 },
      sign: { side: 'south', part: 0, key: 'salzgeberSign', at: 0.25, w: 4.0 }
    },
    {
      id: 'sc-a', osm: 'w117012180', name: 'the beige apartment complex',
      exclude: [{ x: 4, z: -680.3, r: 3 }],
      parts: [
        // the middle block, its stair's head
        { top: 15.3, ring: [[0.2, -679.6], [-0.5, -658.4], [17.6, -657.9], [18.2, -679.0]] },
        { top: 17.4, up: true, ring: [[3.8, -674.7], [3.7, -672.3], [4.2, -672.2], [3.9, -668.1], [6.6, -667.9], [8.0, -667.1], [9.7, -667.0], [10.9, -668.3],
          [11.0, -669.8], [10.5, -670.6], [9.8, -671.0], [9.9, -674.4]] },
        // the east block and its round stair
        { top: 12.6, ring: [[18.2, -676.8], [17.6, -657.9], [16.7, -657.9], [16.6, -655.9], [34.4, -655.3], [35.1, -676.2]] },
        { top: 14.8, up: true, ring: [[21.0, -665.5], [23.9, -665.3], [25.1, -664.6], [26.2, -664.5], [27.5, -665.3], [27.9, -666.4], [27.4, -667.7], [26.6, -668.2],
          [26.7, -672.0], [20.7, -672.3], [20.6, -669.6], [21.2, -669.6]] },
        // the wing running north-west, its round stair, the north block and its stair's head
        { top: 12.8, ring: [[-0.4, -660.3], [-0.2, -666.5], [0.1, -675.9], [-3.9, -676.3], [-9.6, -682.3], [-9.5, -686.5], [-13.1, -686.6], [-22.1, -686.9],
          [-25.1, -687.0], [-25.4, -678.7], [-26.7, -677.6], [-10.2, -659.7], [-8.8, -660.9]] },
        { top: 15.2, up: true, ring: [[-14.4, -680.6], [-17.0, -678.0], [-13.8, -674.6], [-13.4, -673.8], [-12.4, -672.8], [-11.4, -672.7], [-10.0, -673.6],
          [-9.7, -674.6], [-9.6, -675.3], [-7.2, -677.5], [-11.7, -682.2], [-13.9, -680.0]] },
        { top: 15.25, ring: [[-27.2, -687.0], [-6.3, -686.4], [-5.7, -704.6], [-26.7, -705.2]] },
        { top: 17.83, up: true, ring: [[-18.2, -695.4], [-17.2, -694.4], [-17.3, -690.7], [-10.7, -690.5], [-10.6, -696.5], [-13.8, -696.6], [-15.1, -698.0],
          [-16.9, -698.0], [-18.1, -696.6]] }
      ],
      foot: -0.4, floors: 5, style: STYLE.block,
      wall: [0.52, 0.45, 0.33], plinth: [0.3, 0.29, 0.27], fascia: [0.42, 0.4, 0.36],
      balconies: [
        { side: 'south', part: 0, from: 0.08, to: 0.92, out: 1.5, kind: 'glass', colour: [0.45, 0.43, 0.4] },
        { side: 'south', part: 2, from: 0.08, to: 0.92, out: 1.5, kind: 'glass', colour: [0.45, 0.43, 0.4] },
        { side: 'south-west', part: 4, from: 0.1, to: 0.9, out: 1.4, kind: 'glass', colour: [0.45, 0.43, 0.4] },
        { side: 'east', part: 2, from: 0.15, to: 0.85, out: 1.4, kind: 'glass', colour: [0.45, 0.43, 0.4] }
      ],
      door: { side: 'north', part: 0, at: 0.5, canopy: [0.42, 0.4, 0.36] }
    },
    {
      // (the deck before sc-a: garages under a terrace, the restaurant in its front; no OSM id, its walls returned as
      // colliders where they stand a metre over the ground)
      id: 'sc-a-deck', osm: null, name: 'the deck before the apartment complex',
      exclude: [{ x: 17.3, z: -648.4, r: 3 }],
      parts: [{ top: -2.28, ring: [[34.4, -655.3], [16.6, -655.9], [16.7, -656.8], [-13.7, -657.9], [-14.4, -637.8], [-1.0, -642.0], [4.0, -641.8], [4.2, -646.6],
        [14.5, -646.3], [14.3, -641.4], [40.0, -640.5], [40.1, -643.0], [49.1, -642.3], [49.3, -646.6], [44.2, -647.7], [42.7, -649.1], [41.0, -651.9], [40.3, -655.2],
        [40.3, -656.1], [34.4, -656.3]] }],
      foot: -5.4, floors: 1, style: STYLE.modern,
      wall: CONCRETE, plinth: [0.22, 0.22, 0.21], fascia: [0.32, 0.32, 0.31],
      shopfront: { side: 'south', near: [27, -641], from: 0.05, to: 0.95 },
      railing: [0.2, 0.21, 0.22]
    },
    {
      id: 'sc-b', osm: 'w117012136', name: 'the cream block on the Scalettastrasse',
      exclude: [{ x: 31, z: -734.9, r: 3 }],
      parts: [{ top: 22.1, ring: [[34.0, -745.7], [28.3, -745.8], [28.3, -744.2], [13.5, -744.4], [13.2, -726.5], [27.8, -726.3], [27.8, -724.7], [48.6, -724.4],
        [48.8, -740.0], [33.9, -740.2]],
      roof: [[12.7, -745.1], [27.6, -744.9], [27.6, -746.5], [34.7, -746.4], [34.6, -741.0], [49.6, -740.7], [49.3, -723.6], [27.0, -724.0], [27.1, -725.6],
        [12.4, -725.8]] }],
      foot: 10.3, floors: 4, style: STYLE.block,
      wall: [0.58, 0.55, 0.47], plinth: PLINTH, fascia: [0.15, 0.15, 0.16],
      balconies: [{ side: 'south', from: 0.1, to: 0.9, out: 1.3, kind: 'solid', colour: [0.56, 0.54, 0.48] }],
      door: { side: 'north', at: 0.5, canopy: [0.15, 0.15, 0.16] }
    },
    {
      id: 'sc-c', osm: 'w116881170', name: 'the light grey block',
      exclude: [{ x: 400.9, z: -808.9, r: 3 }],
      parts: [
        { top: 21.29, ring: [[410.9, -810.0], [410.5, -818.4], [390.4, -817.3], [390.9, -808.6], [392.0, -808.7], [392.4, -802.1], [396.1, -802.3], [396.2, -801.2],
          [406.4, -801.7], [406.3, -803.2], [410.3, -803.4], [409.9, -809.9]] },
        // the lower ring round the top floor on the north
        { top: 19.21, ring: [[406.3, -803.2], [406.4, -801.7], [396.2, -801.2], [396.1, -802.3], [392.4, -802.1], [392.0, -808.7], [390.9, -808.6], [391.3, -799.4],
          [411.4, -800.5], [410.9, -810.0], [409.9, -809.9], [410.3, -803.4]] }
      ],
      foot: 7.6, floors: 5, style: STYLE.block,
      wall: [0.47, 0.48, 0.48], plinth: PLINTH, fascia: [0.58, 0.58, 0.57],
      balconies: [{ side: 'south', part: 0, from: 0.1, to: 0.9, out: 1.4, kind: 'solid', colour: [0.58, 0.58, 0.57] }],
      door: { side: 'south', part: 1, at: 0.5, canopy: [0.58, 0.58, 0.57] }
    },
    {
      id: 'ma-a', osm: 'w117012160', name: 'the white house on the Mattastrasse',
      exclude: [{ x: -337.2, z: 111.8, r: 3 }],
      parts: [{ top: -7.73, ring: [[-332.3, 110.5], [-336.4, 105.4], [-335.5, 104.6], [-339.3, 99.8], [-343.1, 102.9], [-341.9, 104.5], [-348.1, 109.5],
        [-343.9, 114.7], [-344.5, 115.2], [-341.8, 118.6], [-340.9, 117.9], [-336.1, 123.9], [-326.3, 116.0], [-331.1, 110.1]],
      roof: [[-334.8, 104.7], [-339.3, 99.1], [-343.9, 102.8], [-342.6, 104.4], [-348.8, 109.4], [-344.6, 114.7], [-345.2, 115.1], [-341.9, 119.3], [-341.0, 118.6],
        [-336.1, 124.6], [-325.6, 116.1], [-331.1, 109.3], [-332.0, 110.1], [-335.8, 105.5]] }],
      foot: -21.0, floors: 4, style: STYLE.block,
      wall: [0.6, 0.6, 0.57], plinth: PLINTH, fascia: [0.08, 0.05, 0.03],
      balconies: [{ side: 'south-east', from: 0.08, to: 0.92, out: 1.4, kind: 'timber', colour: [0.3, 0.15, 0.07], rail: [0.12, 0.06, 0.03] }],
      door: { side: 'north-west', at: 0.5, canopy: [0.08, 0.05, 0.03] }
    },
    {
      id: 'ma-b', osm: 'w1159013600', name: 'the ochre house with the green shutters',
      exclude: [{ x: 122.6, z: -78.2, r: 3 }],
      parts: [
        { top: -7.95, ring: [[112.2, -75.4], [122.9, -89.5], [134.7, -80.2], [128.3, -72.1], [126.2, -73.8]],
          roof: [[111.3, -75.1], [122.7, -90.6], [135.8, -80.3], [128.5, -71.1], [126.4, -72.7]] },
        // the strip towards the neighbour (its rest inside w124795063's volume)
        { top: -8.0, ring: [[126.2, -73.8], [121.0, -67.1], [119.6, -68.2], [112.2, -75.4]] }
      ],
      foot: -16.6, floors: 3, style: STYLE.shutters,
      wall: [0.56, 0.42, 0.18], plinth: PLINTH, fascia: [0.2, 0.09, 0.04],
      door: { side: 'south-east', part: 0, at: 0.5, canopy: [0.2, 0.09, 0.04] }
    }
  ],
  // the lettering's atlas cells ([x, y, w, h] px)
  atlas: { size: [1024, 256], cells: { salzgeber: [0, 0, 1024, 96], salzgeberSign: [0, 112, 512, 128] } }
};

export const house = (id) => ZENTRUM_REST.houses.find((h) => h.id === id);

const SIDES = {
  north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0],
  'south-west': [-Math.SQRT1_2, Math.SQRT1_2], 'south-east': [Math.SQRT1_2, Math.SQRT1_2],
  'north-west': [-Math.SQRT1_2, -Math.SQRT1_2], 'north-east': [Math.SQRT1_2, -Math.SQRT1_2]
};
export const sideDir = (side) => SIDES[side];

/** The roof's thickness (its fascia's depth) */
export const ROOF_THICK = 0.35;

/** A part's walls: their frames (wallFrame: `a` on the left seen from outside, `n` out), round its outline */
export function partWalls(part) {
  const ring = outwardRing(part.ring);
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    if (F.len >= 0.05) out.push(F);
  }
  return out;
}

/** The wall of a house facing `side` (of its part `part`, else of its first; the longest of those within 50° of it, or
 *  with `near` the one whose middle lies nearest that point) */
export function sideWall(h, side, part = 0, near = null) {
  const d = SIDES[side];
  const list = partWalls(h.parts[part]).filter((F) => F.n[0] * d[0] + F.n[1] * d[1] > 0.64 && F.len > 1.5);
  if (near) {
    const dist = (F) => { const [x, z] = onWall(F, F.len / 2); return Math.hypot(x - near[0], z - near[1]); };
    return list.sort((p, q) => dist(p) - dist(q))[0];
  }
  return list.sort((p, q) => q.len - p.len)[0];
}

/** A stretch of a wall from a spec { from, to } (shares of its length): [s0, s1] in metres along it */
export const stretch = (F, spec) => [spec.from * F.len, spec.to * F.len];

/** A house's storey: its first part's walls from the ground floor's foot to under the roof's fascia, a band left over it */
export const storeyOf = (h) => Math.round(((h.parts[0].top - ROOF_THICK - 0.3 - h.foot) / h.floors) * 1000) / 1000;

/** A house's bays scaled to the grid: u = metres along the wall × bayScale (its `bay`, 3 m unless it says) */
export const bayScale = (h) => ZENTRUM_REST.grid.bay / (h.bay || ZENTRUM_REST.grid.bay);

/** The level of a floor's foot (0: the ground floor; below it the floors on the low side of a slope) */
export const floorAt = (h, k) => h.foot + k * storeyOf(h);

/** The top of a part's windowed floors: the top of the last floor whose windows' lintel stays 0.15 m under its roof's
 *  fascia (the walls' open band ends at the fascia, under it if this lies higher) */
export function partFloorsTop(h, part) {
  const s = storeyOf(h), W = WINDOW_SIZES[h.style], k = s / ZENTRUM_REST.grid.storey;
  const n = Math.floor((part.top - ROOF_THICK - 0.15 - h.foot - W.hi * k) / s + 1e-6) + 1;
  return h.foot + n * s;
}

/** Is a world point inside one of the quarter's houses' volumes? */
export const insideQuarter = (x, z) => ZENTRUM_REST.houses.some((h) => h.parts.some((p) => pointInRing(p.ring, x, z)));

// --- The windows along a wall ----------------------------------------------------------------------------------------------
// The windows' measures per style in the grid's metres (u from a bay's middle, v up from a storey's foot): the half width,
// the sill and the lintel (js/zentrum-rest.js draws them; the tests count them)
export const WINDOW_SIZES = [
  { half: 0.6, lo: 0.85, hi: 2.3 }, // block
  { half: 0.8, lo: 0.3, hi: 2.6 }, // modern
  { half: 0.52, lo: 0.9, hi: 2.2 }, // chalet
  { half: 0.46, lo: 0.9, hi: 2.15, shutters: true }, // shutters
  { half: 0.55, lo: 0.85, hi: 2.3 }, // framed
  { half: 0.5, lo: 0.6, hi: 2.45 }, // tall
  { half: 0.45, lo: 1.75, hi: 2.4 } // small (high garage windows)
];

/**
 * How a part's wall is laid out over the ground `ground(x, z)`: { lo, hi (the ground along it), base (the walls' foot
 * under it), top (the windowed floors' top), pieces, windows, rows, bays }. The wall is cut at its bays' edges into
 * pieces, each with the level its windows start at (`open`: the first floor whose sill lies 0.15 m over the highest
 * ground before that piece, a closed plinth under it), so that on a slope the windows step down with the ground.
 * `closedBelow` keeps the band under that height shut (a shop front's storey).
 */
export function wallLayout(h, part, F, ground, closedBelow = -Infinity) {
  const G = ZENTRUM_REST.grid, ku = bayScale(h), s = storeyOf(h), k = s / G.storey, W = WINDOW_SIZES[h.style];
  const top = Math.min(partFloorsTop(h, part), part.top - ROOF_THICK);
  // (the bays from the wall's middle in the grid's metres, a window wherever it keeps 0.4 m off the wall's ends: as the
  // material draws them)
  const mid = F.len / 2, bayM = G.bay / ku, reach = (j) => Math.abs(j * G.bay) + W.half + (W.shutters ? 0.5 : 0) + 0.4 <= mid * ku;
  const cuts = [0];
  for (let j = -40; j <= 40; j++) { const c = mid + (j + 0.5) * bayM; if (c > 0.05 && c < F.len - 0.05) cuts.push(c); }
  cuts.push(F.len);
  let lo = Infinity, hi = -Infinity, windows = 0, rows = 0, bays = 0;
  const pieces = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const s0 = cuts[i], s1 = cuts[i + 1];
    let phi = -Infinity;
    for (let t = 0; t <= 4; t++) {
      const y = ground(...onWall(F, s0 + ((s1 - s0) * t) / 4, 0.3));
      lo = Math.min(lo, y); hi = Math.max(hi, y); phi = Math.max(phi, y);
    }
    let f = -3;
    while (h.foot + f * s + W.lo * k < phi + 0.15) f++;
    const open = Math.min(Math.max(h.foot + f * s, closedBelow), top);
    let r = 0;
    for (let y = open; y + W.hi * k <= top + 1e-6; y += s) r++;
    // (the bay whose middle lies in this piece)
    const j = Math.round(((s0 + s1) / 2 - mid) / bayM), has = F.len >= 2.4 && reach(j) && Math.abs(mid + j * bayM - (s0 + s1) / 2) < bayM / 2;
    if (has) { windows += r; bays++; rows = Math.max(rows, r); }
    pieces.push({ s0, s1, hi: phi, open });
  }
  return { lo, hi, base: lo - 1.2, top, pieces, windows, rows, bays, open: Math.min(...pieces.map((p) => p.open)) };
}

// --- The player's walls ------------------------------------------------------------------------------------------------------
const EPS = 0.15;
const close = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < EPS;

/**
 * The union of rings that touch along their walls (they may share a wall or a part of one; they must not overlap): the
 * outline round them all, counter-clockwise as outwardRing turns it. Returns the outer loops, the largest first.
 */
export function unionRings(rings) {
  const loops = rings.map((r) => outwardRing(r.map((q) => [...q])));
  const verts = loops.flat();
  // every wall split where a corner of another ring lies on it
  const edges = [];
  for (const r of loops) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    if (l2 < 1e-6) continue;
    const cuts = [];
    for (const v of verts) {
      const t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dz) / l2;
      if (t <= 1e-3 || t >= 1 - 1e-3) continue;
      if (Math.hypot(a[0] + dx * t - v[0], a[1] + dz * t - v[1]) < EPS && !close(v, a) && !close(v, b)) cuts.push(t);
    }
    const ts = [0, ...[...new Set(cuts)].sort((p, q) => p - q), 1];
    const at = (t) => (t === 0 ? a : t === 1 ? b : [a[0] + dx * t, a[1] + dz * t]);
    for (let k = 0; k + 1 < ts.length; k++) if (!close(at(ts[k]), at(ts[k + 1]))) edges.push([at(ts[k]), at(ts[k + 1])]);
  }
  // walls two rings share run opposite ways: both go
  const keep = edges.filter((e) => !edges.some((o) => o !== e && close(o[0], e[1]) && close(o[1], e[0])));
  const out = [], used = new Set();
  for (const e of keep) {
    if (used.has(e)) continue;
    const loop = [];
    let cur = e;
    while (cur && !used.has(cur)) {
      used.add(cur);
      loop.push(cur[0]);
      cur = keep.find((o) => !used.has(o) && close(o[0], cur[1])) || null;
    }
    if (loop.length >= 3) out.push(loop.map(([x, z]) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100]));
  }
  return out.sort((p, q) => Math.abs(ringArea2(q)) - Math.abs(ringArea2(p)));
}

/** The outlines the player's walls stand on, per OpenStreetMap building: Map osm → [ring] (the union of its houses' parts
 *  at the ground; parts standing on another's roof and houses without an id stay out) */
export function footprints() {
  const by = new Map();
  for (const h of ZENTRUM_REST.houses) {
    if (!h.osm) continue;
    if (!by.has(h.osm)) by.set(h.osm, []);
    by.get(h.osm).push(...h.parts.filter((p) => !p.up).map((p) => p.ring));
  }
  return new Map([...by].map(([osm, rings]) => [osm, [unionRings(rings)[0]]]));
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
