// The Hochgebirgsklinik's campus at Davos Wolfgang along the Herman-Burchard-Strasse, north of the Davosersee
// (js/hochgebirgsklinik.js): the clinic's main building with its podium, the Y of its ward block and the blocks behind it,
// the glazed link, the campus building and the research building II, the children's clinic, Haus G, the four staff houses
// on the slope, the flats on the Prättigauerstrasse, and three outliers along the road towards Wolfgang: the house at Ob
// dem Seeweg 17, the canton's road depot and the old house at Drusatschastrasse 3. Each its surveyed volumes and its
// look, in one module. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the rings below are its flat roofs' outlines (the
// walls under them, down to the ground), the pitched roofs its own triangles, heights in the world frame (y = m a.s.l. −
// 1558, js/davos-frame.js; x east, z south). The outlines are the parts' union at the ground. Names, years and storeys
// from the Swiss building register. The look after the clinic's own photographs on the web (aerial views from the south,
// the south-east and the south-west, the entrance, the ward block from the lawn), the campus' and the staff houses' (the
// architects' and the builders' pictures); Mapillary has almost nothing up here. Each house's note says what is sure and
// what is guessed.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// the nominal storey the walls' material draws its window grid on (a part's own storey scales it)
export const STOREY = 3.2;
// a window (nominal m over its storey's foot), its half width; the bays' spacing along a wall (m)
export const WIN = { lo: 0.9, hi: 2.3, half: 0.62 };
export const BAY = 3.0;

// --- Colours (linear) ----------------------------------------------------------------------------------------------------
export const COLOURS = {
  white: [0.6, 0.6, 0.58], offWhite: [0.53, 0.53, 0.51], cream: [0.55, 0.49, 0.37], ochre: [0.5, 0.27, 0.12],
  paleGrey: [0.45, 0.45, 0.43], larch: [0.34, 0.19, 0.08], lamella: [0.5, 0.5, 0.49], darkStone: [0.075, 0.075, 0.08]
};
// The walls' looks (the walls' material draws them from uv): punched windows in white frames, the same with green or
// brown shutters, French windows behind balconies, ribbon windows, a screen of white slats over a ribbon, the campus'
// white lamellas over dark glass, storey-high glazing, the depot's upright larch boards under a high band of windows
export const STYLES = { punched: 0, shutters: 1, balcony: 2, ribbon: 3, screen: 4, lamella: 5, glass: 6, depot: 7, brownShutters: 8 };

/**
 * Each house: `key` (its brief), `id` (OpenStreetMap), `name`, `exclude` (swissBUILDINGS3D's batches' centres, r 3),
 * `floor` (the lowest ground under it), `base` (how far down its walls reach), `parts` ({ ring, top } flat-roofed, or
 * { ring, roof: i } under its pitched roof `roofs[i]`; each with its own storeys' grid: `floor`, `storey`; `colour`,
 * `style` (STYLES), `levels` ([yBelow, style, colour?]: another look under yBelow), `closed` (no windows), `balconies`
 * ({ rail: 'white' | 'timber', posts: m between them, dir: only on walls whose outward z is over it }), `eaves` (a slab
 * round the roof: { out, thick }), `coping` (a capping along the roof's edges), `roofSkin`; `stack`: a stack of
 * balconies the survey has as a thin volume, up to `top`), `roofs` ({ skin, tris: [x, y, z] × 3 each }), `outline` (the
 * solid parts' union at the ground: the player's walls, js/landmarks.js), `doors` ({ on: a stretch of a part's wall, s,
 * w, kind: 'entrance' | 'door' | 'garage' | 'hall' }).
 */
const C = COLOURS;

export const HOUSES = [
  {
    // The Hochgebirgsklinik Davos (Herman-Burchard-Strasse 1): the podium of three storeys under its green roof (39.14) round
    // the foot of the ward block, the ward block of six storeys (50.67) as a Y, its stem rising out of the podium and its two
    // arms meeting the long slab behind, a lift tower over the crossing (54.28); behind it to the north the older blocks: the
    // white west block (58.12), the ochre north blocks (52.8 to 56.0), a white north-east block, an old house under a hipped
    // roof and two white blocks against the slab's east end (batch 1 of 11/1760/1043, batches 13, 12, 9, 8, 7 and 1 of
    // 11/1760/1044; #12 and #9 hold the parts OpenStreetMap has no id for, built here as the building's). After the clinic's
    // photographs (sure: the white podium with its ribbon windows and the screen of white slats on its top storey, the
    // balconies on every floor of the Y with white rails, the projecting roof slab, the ochre block behind, the entrance on
    // the forecourt): the north blocks' windows, the old house's look and the backs are guessed. The courtyard's deck (#0, #2
    // of 11/1760/1044, a flat plate at the ground) stays streamed.
    key: 'kl-h', id: 'w117138550', name: 'the Hochgebirgsklinik\'s main building',
    exclude: [{ x: 1903, z: -3751.7, r: 3 }, { x: 1855.2, z: -3800.6, r: 3 }, { x: 1933.2, z: -3805, r: 3 }, { x: 1942.4, z: -3806.2, r: 3 }, { x: 1885.7, z: -3821.8, r: 3 }, { x: 1881.8, z: -3798, r: 3 }, { x: 1934.6, z: -3792.7, r: 3 }],
    floor: 28.13, base: 26.63,
    parts: [
      { label: 'podium', ring: [[1863.7, -3742.7], [1892.7, -3743.8], [1893.4, -3726.1], [1913.1, -3726.8], [1912.5, -3744.4], [1954.3, -3745.9], [1955.3, -3717.2], [1864.7, -3713.9]], top: 39.14, floor: 28, storey: 3.55, colour: C.white, style: STYLES.screen, levels: [[35.1, STYLES.ribbon]], coping: true, roofSkin: 'green' },
      { label: 'main', ring: [[1922.3, -3780.6], [1924.3, -3782.7], [1927.1, -3782.8], [1926.9, -3786.5], [1950, -3787.3], [1950.6, -3771.2], [1929.8, -3770.4], [1912.2, -3751.3], [1913.1, -3726.8], [1893.4, -3726.1], [1892.5, -3750.8], [1871.9, -3769.8], [1837, -3768.5], [1836.5, -3784.7], [1872.6, -3786], [1872.8, -3781.9], [1876.8, -3782], [1880, -3779.1], [1882.5, -3781.8], [1896.9, -3768.6], [1897.9, -3769.8], [1897.9, -3770.8], [1901.2, -3774.4], [1904.9, -3771], [1904.9, -3770], [1906.3, -3768.8], [1919.6, -3783.2]], top: 50.67, floor: 31.4, storey: 3.1, colour: C.white, style: STYLES.balcony, balconies: { rail: 'white', posts: 6 }, eaves: { out: 0.7, thick: 0.32 } },
      { label: 'lift tower', ring: [[1894.9, -3762.2], [1898, -3765.5], [1900.4, -3763.2], [1902.5, -3763.3], [1904.7, -3765.7], [1907.8, -3762.9], [1901.6, -3756.2]], top: 54.28, floor: 31.4, storey: 3.1, colour: C.white, closed: true, coping: true },
      { label: 'west block', ring: [[1870.2, -3803.7], [1869.7, -3803.7], [1869.8, -3800.9], [1868.8, -3800.8], [1869.1, -3794.9], [1860.8, -3794.5], [1860.8, -3793.8], [1860.9, -3793.1], [1838.1, -3792.1], [1837.5, -3807.6], [1870, -3808.9]], top: 58.12, floor: 33.53, storey: 3.02, colour: C.white, style: STYLES.punched, coping: true },
      { label: 'west link', ring: [[1839.7, -3789], [1858.2, -3789.8], [1858.3, -3785.4], [1861.2, -3785.6], [1860.8, -3793.8], [1839.5, -3792.9]], top: 48.26, floor: 32.6, storey: 3.04, colour: C.white, style: STYLES.punched, coping: true },
      { label: 'west stair', ring: [[1872.7, -3783.8], [1872.8, -3783.9], [1872.4, -3795], [1860.8, -3794.5], [1861.2, -3785.6], [1872.6, -3786]], top: 53.42, floor: 32.43, storey: 2.93, colour: C.white, style: STYLES.punched, coping: true },
      { label: 'courtyard wing', ring: [[1880, -3779.1], [1882.5, -3781.8], [1888.5, -3776.4], [1889.8, -3777.8], [1879.2, -3787.5], [1872.7, -3787.4], [1872.8, -3783.9], [1872.7, -3783.8], [1872.8, -3781.9], [1876.8, -3782]], top: 45.96, floor: 32.31, storey: 3.3, colour: C.white, style: STYLES.ribbon, coping: true },
      { label: 'north block', ring: [[1869.7, -3803.7], [1870.2, -3803.7], [1870.2, -3802.8], [1870.5, -3796.3], [1873.7, -3796.4], [1873.4, -3802.9], [1879.7, -3803.2], [1879.7, -3804.7], [1910.5, -3806], [1910.9, -3795.6], [1872.4, -3794.1], [1872.4, -3795], [1869.1, -3794.9], [1868.8, -3800.8], [1869.8, -3800.9]], top: 52.8, floor: 32.04, storey: 3.39, colour: C.ochre, style: STYLES.ribbon, coping: true },
      { label: 'north block, back', ring: [[1909.9, -3820.3], [1910.5, -3806], [1879.7, -3804.7], [1879.7, -3803.2], [1873.4, -3802.9], [1873.4, -3803.3], [1870.2, -3803.1], [1869.6, -3818.6]], top: 54.94, floor: 32.19, storey: 3.19, colour: C.ochre, style: STYLES.ribbon, coping: true },
      { label: 'north stair head', ring: [[1870.2, -3803.1], [1873.4, -3803.3], [1873.7, -3796.4], [1870.5, -3796.3]], top: 56.01, floor: 33.58, storey: 3.14, colour: C.ochre, closed: true, coping: true },
      { label: 'north-east block', ring: [[1910.5, -3807.1], [1923.8, -3807.6], [1923.3, -3821], [1907, -3820.3], [1907, -3820.1], [1909.9, -3820.3]], top: 50, floor: 32.24, storey: 3.46, colour: C.paleGrey, style: STYLES.punched, coping: true },
      { label: 'north strip', ring: [[1897.6, -3824.7], [1897.8, -3819.8], [1897, -3819.7], [1874.5, -3818.8], [1873.7, -3818.8], [1873.5, -3823.7]], top: 54.99, floor: 37.4, storey: 3.43, colour: C.ochre, style: STYLES.ribbon, coping: true },
      { label: 'old house', ring: [[1928.1, -3812.8], [1938.7, -3813.3], [1939.3, -3797.7], [1928.8, -3797.3]], roof: 0, floor: 32.47, storey: 3.57, colour: C.cream, style: STYLES.shutters },
      { label: 'east block', ring: [[1941.1, -3796.9], [1946, -3797.1], [1945.3, -3815.4], [1940.5, -3815.2], [1940.6, -3813.3], [1938.7, -3813.3], [1939.3, -3797.7], [1941, -3797.8], [1941, -3797.4]], top: 47.52, floor: 32.56, storey: 2.9, colour: C.white, style: STYLES.punched, coping: true },
      { label: 'east wing', ring: [[1926.8, -3798.2], [1942, -3798.8], [1942.5, -3787], [1927.3, -3786.5]], top: 49.38, floor: 32.44, storey: 3.3, colour: C.white, style: STYLES.balcony, coping: true }
    ],
    roofs: [{
      skin: 'dark',
      tris: [
        [1927.5, 47.2, -3813.4, 1928.2, 47.2, -3796.8, 1934.5, 50.6, -3798.9],
        [1927.5, 47.2, -3813.4, 1934.5, 50.6, -3798.9, 1934, 50.6, -3811.1],
        [1938.7, 47.2, -3813.8, 1934, 50.6, -3811.1, 1934.5, 50.6, -3798.9],
        [1938.7, 47.2, -3813.8, 1934.5, 50.6, -3798.9, 1939.3, 47.2, -3797.2],
        [1927.5, 47.2, -3813.4, 1934, 50.6, -3811.1, 1938.7, 47.2, -3813.8],
        [1928.2, 47.2, -3796.8, 1939.3, 47.2, -3797.2, 1934.5, 50.6, -3798.9]
      ]
    }],
    outline: [[1863.7, -3742.7], [1892.7, -3743.8], [1892.5, -3750.8], [1871.9, -3769.8], [1837, -3768.5], [1836.5, -3784.7], [1858.3, -3785.4], [1858.2, -3789.8], [1839.7, -3789], [1839.54, -3792.16], [1838.1, -3792.1], [1837.5, -3807.6], [1870, -3808.9], [1869.6, -3818.6], [1873.7, -3818.8], [1873.5, -3823.7], [1897.6, -3824.7], [1897.8, -3819.8], [1907, -3820.1], [1907, -3820.3], [1923.3, -3821], [1923.8, -3807.6], [1910.5, -3807.1], [1910.5, -3806], [1910.9, -3795.6], [1872.4, -3794.1], [1872.7, -3787.4], [1879.2, -3787.5], [1889.8, -3777.8], [1888.5, -3776.4], [1896.9, -3768.6], [1897.9, -3769.8], [1897.9, -3770.8], [1901.2, -3774.4], [1904.9, -3771], [1904.9, -3770], [1906.3, -3768.8], [1919.6, -3783.2], [1922.3, -3780.6], [1924.3, -3782.7], [1927.1, -3782.8], [1926.9, -3786.5], [1927.3, -3786.51], [1926.8, -3798.2], [1928.76, -3798.28], [1928.1, -3812.8], [1938.7, -3813.3], [1940.6, -3813.3], [1940.5, -3815.2], [1945.3, -3815.4], [1946, -3797.1], [1942.08, -3796.94], [1942.5, -3787.04], [1950, -3787.3], [1950.6, -3771.2], [1929.8, -3770.4], [1912.2, -3751.3], [1912.5, -3744.4], [1954.3, -3745.9], [1955.3, -3717.2], [1864.7, -3713.9]],
    doors: [{ on: [[1864.7, -3713.9], [1955.3, -3717.2]], s: 27, w: 4.2, kind: 'entrance' }]
  },
  {
    // The glazed link between the ward block's east end and the campus building (one high storey, 38.02; in batch 1 of
    // 11/1760/1043, which the main building excludes): glass between white bands, as the photograph from the lawn shows it.
    key: 'kl-link', id: 'w1392373815', name: 'the glazed link to the campus building',
    exclude: [],
    floor: 32.27, base: 30.77,
    parts: [
      { ring: [[1958.6, -3790], [1967.19, -3790.3], [1967.4, -3784.7], [1959, -3780], [1950.28, -3779.7], [1950.14, -3783.6]], top: 38.02, floor: 32.27, storey: 4.6, colour: C.white, style: STYLES.glass, coping: true }
    ],
    roofs: [],
    outline: [[1958.6, -3790], [1967.19, -3790.3], [1967.4, -3784.7], [1959, -3780], [1950.28, -3779.7], [1950.14, -3783.6]],
    doors: []
  },
  {
    // The campus building (2021–23; batch 4 of 11/1760/1044, 51.94): a ground floor of dark stone and glass under four
    // storeys wrapped in white horizontal lamellas over dark windows (sure, the builders' and the clinic's photographs).
    key: 'kl-k', id: 'w1392373813', name: 'the campus building',
    exclude: [{ x: 1982.4, z: -3788, r: 3 }],
    floor: 32.28, base: 30.78,
    parts: [
      { ring: [[1966.7, -3802.8], [1996.9, -3804], [1998.1, -3773.1], [1967.9, -3771.9]], top: 51.94, floor: 32.3, storey: 3.75, colour: C.lamella, style: STYLES.lamella, levels: [[36.05, STYLES.glass, C.darkStone]], eaves: { out: 0.25, thick: 0.35 } }
    ],
    roofs: [],
    outline: [[1966.7, -3802.8], [1996.9, -3804], [1998.1, -3773.1], [1967.9, -3771.9]],
    doors: []
  },
  {
    // The research building II north of the campus building: built after the survey, whose old chalets here (batches 11
    // and 6 of 11/1760/1044, 4 and 0 of 11/1760/1045, 0 of 11/1761/1044) it replaced, so it stands on OpenStreetMap's footprint;
    // its height (53.6: a dark ground floor and four storeys of lamellas) is guessed from the aerial photographs, where it
    // rises about as high as the campus building, its twin in look.
    key: 'kl-l', id: 'w1392373814', name: 'the research building II',
    exclude: [{ x: 1975.9, z: -3866.3, r: 3 }, { x: 1978.7, z: -3860.1, r: 3 }, { x: 1981.2, z: -3883.4, r: 3 }, { x: 1972, z: -3882.6, r: 3 }, { x: 1995.7, z: -3875.2, r: 3 }],
    floor: 33.26, base: 31.76,
    parts: [
      { ring: [[1992, -3883.6], [1994.6, -3823], [1977.4, -3822.2], [1974.8, -3882.8]], top: 53.6, floor: 34.2, storey: 3.75, colour: C.lamella, style: STYLES.lamella, levels: [[37.95, STYLES.glass, C.darkStone]], eaves: { out: 0.25, thick: 0.35 } }
    ],
    roofs: [],
    outline: [[1992, -3883.6], [1994.6, -3823], [1977.4, -3822.2], [1974.8, -3882.8]],
    doors: []
  },
  {
    // The Hochgebirgsklinik's children's clinic (batches 1 and 0 of 11/1759/1044): a white low block of two storeys (45.53)
    // on the south, the cream front wing (55.16), the ward block (60.99) with its tower (64.26) and the east wing (52.19), all
    // flat-roofed. Its cream render and the balcony bands on its southern walls after the aerial photographs, where it shows
    // small and far; the windows, the low block's look and the north sides are guessed.
    key: 'kl-c', id: 'w75583808', name: 'the children\'s clinic',
    exclude: [{ x: 1778.3, z: -3820.7, r: 3 }, { x: 1812.6, z: -3831, r: 3 }],
    floor: 37.88, base: 36.38,
    parts: [
      { label: 'south block', ring: [[1760.3, -3817.9], [1769, -3818.2], [1769, -3815.4], [1785.6, -3815.8], [1785.8, -3818.8], [1786, -3818.8], [1786.6, -3802.9], [1782.2, -3798.3], [1761.1, -3797.5]], top: 45.53, floor: 37.88, storey: 3.6, colour: C.white, style: STYLES.ribbon, coping: true },
      { label: 'front wing', ring: [[1753.9, -3828.1], [1756.1, -3830.3], [1765.4, -3821.8], [1788.9, -3822.4], [1790.6, -3820.9], [1799.5, -3830.7], [1802.1, -3828.4], [1793.4, -3818.5], [1791.4, -3820.1], [1785.8, -3819.7], [1785.6, -3815.8], [1769, -3815.4], [1769, -3819.7], [1764.7, -3819.9], [1763.5, -3818.6]], top: 55.16, floor: 38.4, storey: 3.26, colour: C.cream, style: STYLES.balcony, balconies: { rail: 'white', dir: 0.35 }, coping: true },
      { label: 'ward block', ring: [[1770.4, -3834.3], [1786.2, -3835.3], [1784.3, -3833.3], [1784.7, -3824.7], [1790.3, -3825], [1797.1, -3832.3], [1794.1, -3835.1], [1794.7, -3835.8], [1799.7, -3831], [1790.6, -3820.9], [1788.9, -3822.4], [1765.4, -3821.8], [1756.1, -3830.3], [1760.9, -3835.6], [1758.3, -3838], [1762, -3842.1]], top: 60.99, floor: 38.4, storey: 3.16, colour: C.cream, style: STYLES.balcony, balconies: { rail: 'white', dir: 0.35 }, coping: true },
      { label: 'tower', ring: [[1788.8, -3839.7], [1789.5, -3838.9], [1784.3, -3833.3], [1784.7, -3824.7], [1790.3, -3825], [1797.1, -3832.3], [1794.1, -3835.1], [1797.6, -3838.9], [1792.5, -3843.7]], top: 64.26, floor: 38.51, storey: 3.16, colour: C.cream, style: STYLES.punched, coping: true },
      { label: 'east wing', ring: [[1823.2, -3831.4], [1830.7, -3831.7], [1831.3, -3817.8], [1817, -3817.2], [1812.7, -3821.3], [1813.2, -3821.7], [1801.8, -3832.5], [1799.8, -3830.4], [1799.5, -3830.7], [1799.7, -3831], [1796.3, -3834.2], [1794.7, -3835.8], [1797.6, -3838.9], [1794.1, -3842.2], [1793.9, -3842.3], [1795.8, -3844.3], [1800, -3840.7], [1808, -3841], [1811.8, -3837.6], [1816.3, -3838]], top: 52.19, floor: 38.3, storey: 3.36, colour: C.cream, style: STYLES.balcony, balconies: { rail: 'white', dir: 0.35 }, coping: true }
    ],
    roofs: [],
    outline: [[1760.3, -3817.9], [1769, -3818.2], [1769, -3819.7], [1764.7, -3819.9], [1763.5, -3818.6], [1753.9, -3828.1], [1756.1, -3830.3], [1760.9, -3835.6], [1758.3, -3838], [1762, -3842.1], [1770.4, -3834.3], [1786.15, -3835.3], [1789.5, -3838.9], [1788.8, -3839.7], [1792.5, -3843.7], [1793.94, -3842.34], [1795.8, -3844.3], [1800, -3840.7], [1808, -3841], [1811.8, -3837.6], [1816.3, -3838], [1823.2, -3831.4], [1830.7, -3831.7], [1831.3, -3817.8], [1817, -3817.2], [1812.7, -3821.3], [1813.2, -3821.7], [1801.8, -3832.5], [1799.8, -3830.4], [1802.1, -3828.4], [1793.4, -3818.5], [1791.4, -3820.1], [1785.8, -3819.7], [1785.8, -3818.8], [1786, -3818.8], [1786.6, -3802.9], [1782.2, -3798.3], [1761.1, -3797.5]],
    doors: []
  },
  {
    // Haus G, the nurses' house (Herman-Burchard-Strasse 3; batch 2 of 11/1759/1043, 45.14): no photograph shows it; a
    // pale grey block of four storeys with balconies on its south front and the door on the north, in the campus' style.
    key: 'kl-d', id: 'w37743811', name: 'Haus G, the nurses\' house',
    exclude: [{ x: 1787.9, z: -3717.6, r: 3 }],
    floor: 33.71, base: 32.21,
    parts: [
      { ring: [[1772.9, -3719.9], [1775.2, -3707.7], [1802.9, -3712.7], [1801.8, -3718.6], [1801.3, -3718.4], [1800.1, -3724.6], [1796.5, -3723.9], [1795.9, -3727.4], [1776.7, -3723.9], [1777.3, -3720.7]], top: 45.14, floor: 33.71, storey: 2.75, colour: C.paleGrey, style: STYLES.balcony, balconies: { rail: 'white', dir: 0.6 }, coping: true }
    ],
    roofs: [],
    outline: [[1775.2, -3707.7], [1772.9, -3719.9], [1777.3, -3720.7], [1776.7, -3723.9], [1795.9, -3727.4], [1796.5, -3723.9], [1800.1, -3724.6], [1801.3, -3718.4], [1801.8, -3718.6], [1802.9, -3712.7]],
    doors: [{ on: [[1795.9, -3727.4], [1776.7, -3723.9]], s: 9.8, w: 1.6, kind: 'door' }]
  },
  {
    // The flats on the Prättigauerstrasse south of the clinic (batch 14 of 11/1759/1042): a block of five storeys (44.12)
    // with a stair head (45.74) and a stack of balconies on its south (40.81), a low link (34.52) and a block of four (39.99).
    // No photograph: cream render with brown shutters, timber balconies, as the street's 1960s–70s blocks.
    key: 'kl-e', id: 'w110580090', name: 'the flats on the Prättigauerstrasse',
    exclude: [{ x: 1796.8, z: -3656.9, r: 3 }],
    floor: 28.31, base: 26.8,
    parts: [
      { label: 'west block', ring: [[1766.3, -3649.9], [1781.7, -3650.9], [1781.7, -3650], [1790.4, -3650.6], [1789.6, -3662.8], [1780, -3662.1], [1774.9, -3663.4], [1765.4, -3662.8]], top: 44.12, floor: 28.47, storey: 3.04, colour: C.cream, style: STYLES.brownShutters, coping: true },
      { label: 'stair', ring: [[1774.8, -3664.5], [1779.8, -3664.8], [1780.2, -3658.9], [1775.2, -3658.5]], top: 45.74, floor: 29.64, storey: 3.13, colour: C.cream, style: STYLES.punched, coping: true },
      { label: 'balconies', ring: [[1767.2, -3649.9], [1781.7, -3650.9], [1781.7, -3650], [1790.4, -3650.6], [1790.6, -3648.4], [1782.4, -3647.9], [1782.3, -3649.8], [1767.3, -3648.7]], top: 40.81, stack: true, rail: 'timber' },
      { label: 'link', ring: [[1805.1, -3653.3], [1808.1, -3653.6], [1808.2, -3651.5], [1790.5, -3650.3], [1790.3, -3653.3], [1789.9, -3657.9], [1804.7, -3658.9]], top: 34.52, floor: 28.63, storey: 2.72, colour: C.white, style: STYLES.ribbon, coping: true },
      { label: 'east block', ring: [[1808.4, -3649], [1828.1, -3650.3], [1827.2, -3664.3], [1822.2, -3664], [1822.3, -3663.1], [1808.5, -3662.1], [1808.4, -3663], [1804.5, -3662.8], [1805.1, -3653.3], [1808.1, -3653.6]], top: 39.99, floor: 28.31, storey: 2.81, colour: C.cream, style: STYLES.brownShutters, balconies: { rail: 'timber', dir: 0.6 }, coping: true }
    ],
    roofs: [],
    outline: [[1781.7, -3650.9], [1766.3, -3649.9], [1765.4, -3662.8], [1774.9, -3663.4], [1774.8, -3664.5], [1779.8, -3664.8], [1780, -3662.1], [1789.6, -3662.8], [1789.9, -3657.9], [1804.7, -3658.9], [1804.5, -3662.8], [1808.4, -3663], [1808.5, -3662.1], [1822.3, -3663.1], [1822.2, -3664], [1827.2, -3664.3], [1828.1, -3650.3], [1808.4, -3649], [1808.2, -3651.5], [1790.5, -3650.3], [1790.4, -3650.6], [1781.7, -3650]],
    doors: [{ on: [[1789.9, -3657.9], [1804.7, -3658.9]], s: 7.5, w: 1.4, kind: 'door' }]
  },
  {
    // The tallest staff house (no address in the register; in batch 5 of 11/1760/1044 with its three neighbours, which
    // staff house 1 excludes): seven storeys (63.32). After the architects' and builders' photographs of the renewed staff
    // houses (fairly sure: the road curving below them matches): light render behind a frame of larch balconies on the south.
    key: 'kl-f', id: 'w1528087610', name: 'the tall staff house',
    exclude: [],
    floor: 41.62, base: 40.12,
    parts: [
      { ring: [[1843.8, -3862.8], [1853.9, -3865.2], [1854.6, -3862.2], [1862.1, -3863.9], [1861.9, -3864.9], [1870.9, -3867], [1874.2, -3852.9], [1862.4, -3850.2], [1861.9, -3852.1], [1846.8, -3848.6]], top: 63.32, floor: 41.62, storey: 3.04, colour: C.offWhite, style: STYLES.balcony, balconies: { rail: 'timber', posts: 3, dir: 0.5 }, coping: true }
    ],
    roofs: [],
    outline: [[1843.8, -3862.8], [1853.9, -3865.2], [1854.6, -3862.2], [1862.1, -3863.9], [1861.9, -3864.9], [1870.9, -3867], [1874.2, -3852.9], [1862.4, -3850.2], [1861.9, -3852.1], [1846.8, -3848.6]],
    doors: []
  },
  {
    // The low staff house between the tallest and staff house 1 (Herman-Burchard-Strasse 5 in the register, which counts
    // six storeys; the survey has three, 49.99): as its neighbours, larch balconies on the south.
    key: 'kl-g', id: 'w1528087609', name: 'the low staff house',
    exclude: [],
    floor: 39.99, base: 38.49,
    parts: [
      { ring: [[1872.2, -3861.4], [1887, -3864.9], [1888.5, -3858.7], [1889.4, -3858.9], [1890.8, -3852.5], [1874, -3848.6], [1873.1, -3852.7], [1874.2, -3852.9]], top: 49.99, floor: 39.99, storey: 3.18, colour: C.offWhite, style: STYLES.balcony, balconies: { rail: 'timber', posts: 3, dir: 0.5 }, coping: true }
    ],
    roofs: [],
    outline: [[1872.2, -3861.4], [1887, -3864.9], [1888.5, -3858.7], [1889.4, -3858.9], [1890.8, -3852.5], [1874, -3848.6], [1873.1, -3852.7], [1874.2, -3852.9]],
    doors: []
  },
  {
    // Staff house 1 (Herman-Burchard-Strasse 6, five storeys in the register; six here, 57.74): as its neighbours. Its
    // batch (5 of 11/1760/1044) holds the four staff houses, all rebuilt here.
    key: 'kl-i', id: 'w110590707', name: 'staff house 1 (Herman-Burchard-Strasse 6)',
    exclude: [{ x: 1897.2, z: -3871.1, r: 3 }],
    floor: 38.22, base: 36.72,
    parts: [
      { ring: [[1892, -3871.9], [1892.3, -3870.6], [1886, -3869.2], [1888.5, -3858.7], [1916.1, -3865.1], [1913.7, -3875.5], [1896.1, -3871.4], [1895.8, -3872.8]], top: 57.74, floor: 38.22, storey: 3.18, colour: C.offWhite, style: STYLES.balcony, balconies: { rail: 'timber', posts: 3, dir: 0.5 }, coping: true }
    ],
    roofs: [],
    outline: [[1892.3, -3870.6], [1892, -3871.9], [1895.8, -3872.8], [1896.1, -3871.4], [1913.7, -3875.5], [1916.1, -3865.1], [1888.5, -3858.7], [1886, -3869.2]],
    doors: []
  },
  {
    // The staff house at Herman-Burchard-Strasse 7 (six storeys in the register): the main block (58.93), its west wing
    // (56.21), the link to staff house 1 (54.78), a stair head (61.74) and a stack of balconies along its south-east (56.10),
    // as the survey has them; larch balconies as its neighbours'.
    key: 'kl-j', id: 'w1528087608', name: 'the staff house at Herman-Burchard-Strasse 7',
    exclude: [],
    floor: 36.61, base: 34.9,
    parts: [
      { label: 'main', ring: [[1927, -3889.2], [1932.2, -3890.4], [1933.9, -3886.4], [1938.3, -3888.3], [1938.2, -3888.7], [1940, -3889], [1939.8, -3889.7], [1945.7, -3891.2], [1948.7, -3883.8], [1945.2, -3882.3], [1944.9, -3882.7], [1936, -3878.6], [1927.5, -3876.1], [1927.1, -3877.7], [1926.4, -3877.7], [1925.8, -3880.5], [1922.9, -3879.9], [1922.8, -3881], [1919.4, -3880.1], [1918, -3887.3], [1916.8, -3887.1], [1916, -3891.5], [1916, -3891.7], [1925.3, -3893.8]], top: 58.93, floor: 36.64, storey: 3.12, colour: C.offWhite, style: STYLES.balcony, coping: true },
      { label: 'west wing', ring: [[1914.3, -3891.2], [1925.3, -3893.8], [1926.4, -3877.7], [1927.1, -3877.7], [1927.5, -3876.1], [1927.9, -3875.9], [1923.7, -3875], [1923.4, -3876.3], [1920.7, -3875.7], [1920.5, -3876.5], [1919.2, -3876.2], [1916.8, -3887.1], [1915.3, -3886.9]], top: 56.21, floor: 36.61, storey: 3.19, colour: C.offWhite, style: STYLES.balcony, balconies: { rail: 'timber', posts: 3, dir: 0.5 }, coping: true },
      { label: 'link', ring: [[1919.2, -3876.2], [1920.1, -3876.4], [1921.1, -3872.4], [1919.1, -3871.9], [1920.4, -3866.3], [1916.1, -3865.3], [1913.7, -3875.5], [1911.9, -3875], [1910.7, -3880.1], [1918, -3881.7]], top: 54.78, floor: 37.01, storey: 2.89, colour: C.offWhite, style: STYLES.balcony, coping: true },
      { label: 'stair head', ring: [[1936.6, -3892.3], [1938.3, -3888.3], [1933.9, -3886.4], [1932.2, -3890.4]], top: 61.74, floor: 37.58, storey: 2.96, colour: C.offWhite, closed: true, coping: true },
      { label: 'balconies', ring: [[1945.7, -3891], [1948.7, -3883.8], [1945.2, -3882.3], [1944.9, -3882.7], [1936, -3878.6], [1932.2, -3877.5], [1932.7, -3876.1], [1942.5, -3880.7], [1942.9, -3879.9], [1945.6, -3881], [1946.2, -3879.6], [1950.4, -3881.6], [1946.4, -3891.3]], top: 56.1, stack: true, rail: 'timber' }
    ],
    roofs: [],
    outline: [[1927, -3889.2], [1932.2, -3890.4], [1936.6, -3892.3], [1938.2, -3888.7], [1940, -3889], [1939.8, -3889.7], [1945.7, -3891.2], [1948.7, -3883.8], [1945.2, -3882.3], [1944.9, -3882.7], [1936, -3878.6], [1927.5, -3876.1], [1927.9, -3875.9], [1923.7, -3875], [1923.4, -3876.3], [1920.7, -3875.7], [1920.5, -3876.5], [1920.1, -3876.4], [1921.1, -3872.4], [1919.1, -3871.9], [1920.4, -3866.3], [1916.1, -3865.3], [1913.7, -3875.5], [1911.9, -3875], [1910.7, -3880.1], [1918, -3881.7], [1916.8, -3887.1], [1915.3, -3886.9], [1914.3, -3891.2], [1916, -3891.5], [1916, -3891.6], [1925.3, -3893.8]],
    doors: []
  },
  {
    // The house at Ob dem Seeweg 17 (1960, two storeys; batches 1 and 0 of 11/1759/1043): the house under its saddle roof
    // (ridge 45.9, north–south) and the lower wing with the garage under its own (ridge 40.9). No photograph shows it (the web
    // search found the lake's restaurants): white render, green shutters, a dark roof, guessed.
    key: 'kl-a', id: 'w117138679', name: 'the house at Ob dem Seeweg 17',
    exclude: [{ x: 1670.4, z: -3671.6, r: 3 }, { x: 1681.6, z: -3674.7, r: 3 }],
    floor: 33.19, base: 31.69,
    parts: [
      { label: 'house', ring: [[1666.9, -3666.6], [1675.5, -3668.5], [1675.2, -3670.2], [1673.8, -3676.4], [1665.1, -3674.5]], roof: 0, floor: 36.25, storey: 3.6, colour: C.white, style: STYLES.shutters },
      { label: 'wing', ring: [[1675.2, -3670.2], [1688.8, -3673.3], [1687.5, -3679], [1673.9, -3675.9]], roof: 1, floor: 33.19, storey: 2.88, colour: C.white, style: STYLES.shutters }
    ],
    roofs: [{
      skin: 'dark',
      tris: [
        [1666.5, 43.9, -3666, 1671, 45.9, -3667.5, 1664.5, 43.9, -3674.9],
        [1671, 45.9, -3667.5, 1669.2, 45.9, -3675.4, 1664.5, 43.9, -3674.9],
        [1664.5, 43.9, -3674.9, 1669.2, 45.9, -3675.4, 1669.1, 45.9, -3675.9],
        [1669.1, 45.9, -3675.9, 1669.2, 45.9, -3675.4, 1674.2, 43.9, -3677],
        [1675, 43.9, -3673.3, 1674.2, 43.9, -3677, 1674.9, 44, -3673.1],
        [1674.2, 43.9, -3677, 1669.2, 45.9, -3675.4, 1674.9, 44, -3673.1],
        [1669.2, 45.9, -3675.4, 1671, 45.9, -3667.5, 1674.9, 44, -3673.1],
        [1674.9, 44, -3673.1, 1671, 45.9, -3667.5, 1675.1, 43.9, -3672.9],
        [1675.1, 43.9, -3672.9, 1671, 45.9, -3667.5, 1676.2, 43.9, -3668.2],
        [1676.2, 43.9, -3668.2, 1671, 45.9, -3667.5, 1671.1, 45.9, -3667],
        [1671, 45.9, -3667.5, 1666.5, 43.9, -3666, 1671.1, 45.9, -3667]
      ]
    }, {
      skin: 'dark',
      tris: [
        [1688.1, 40.9, -3676.2, 1674.9, 40.9, -3673.1, 1688.1, 40.9, -3676.1],
        [1688.1, 40.9, -3676.1, 1674.9, 40.9, -3673.1, 1688.1, 40.9, -3676],
        [1688.1, 40.9, -3676, 1674.9, 40.9, -3673.1, 1675.1, 40, -3670.6],
        [1675.1, 40, -3670.6, 1674.9, 40.9, -3673.1, 1674.5, 40.9, -3673],
        [1674.5, 40.9, -3673, 1674.9, 40.9, -3673.1, 1674, 40, -3675.6],
        [1674.9, 40.9, -3673.1, 1688.1, 40.9, -3676.2, 1674, 40, -3675.6],
        [1673.8, 39.6, -3676.4, 1673.9, 39.8, -3675.9, 1687.8, 39.4, -3679.6],
        [1673.9, 39.8, -3675.9, 1674, 40, -3675.6, 1687.8, 39.4, -3679.6],
        [1674, 40, -3675.6, 1688.1, 40.9, -3676.2, 1687.8, 39.4, -3679.6],
        [1687.8, 39.4, -3679.6, 1688.1, 40.9, -3676.2, 1688.6, 40.9, -3676.2],
        [1688.1, 40.9, -3676.2, 1688.1, 40.9, -3676.1, 1688.6, 40.9, -3676.2],
        [1688.1, 40.9, -3676.1, 1688.1, 40.9, -3676, 1688.6, 40.9, -3676.2],
        [1688.6, 40.9, -3676.2, 1688.1, 40.9, -3676, 1689.3, 39.4, -3672.9],
        [1688.1, 40.9, -3676, 1675.1, 40, -3670.6, 1689.3, 39.4, -3672.9],
        [1675.1, 40, -3670.6, 1675.2, 39.8, -3670.2, 1689.3, 39.4, -3672.9],
        [1675.2, 39.8, -3670.2, 1675.3, 39.6, -3669.7, 1689.3, 39.4, -3672.9]
      ]
    }],
    outline: [[1675.5, -3668.5], [1666.9, -3666.6], [1665.1, -3674.5], [1673.8, -3676.4], [1673.9, -3675.9], [1687.5, -3679], [1688.8, -3673.3], [1675.2, -3670.2]],
    doors: [{ on: [[1666.9, -3666.6], [1675.5, -3668.5]], s: 4.4, w: 1.1, kind: 'door' }, { on: [[1675.2, -3670.2], [1688.8, -3673.3]], s: 9.5, w: 2.6, kind: 'garage' }]
  },
  {
    // The canton's road maintenance depot (Prättigauerstrasse 25, built 2016; batch 5 of 11/1759/1049, 83.59): a flat-roofed
    // box of three storeys. No photograph of this one: clad in upright larch boards with two hall doors to the yard and a band
    // of windows, as the canton's depots of these years are; guessed.
    key: 'kl-b', id: 'w125360713', name: 'the canton\'s road depot (Prättigauerstrasse 25)',
    exclude: [{ x: 1720.4, z: -4304.7, r: 3 }],
    floor: 72.3, base: 70.8,
    parts: [
      { ring: [[1711.3, -4301.6], [1716.5, -4313.4], [1729.4, -4307.8], [1724.2, -4295.9]], top: 83.59, floor: 72.3, storey: 3.61, colour: C.larch, style: STYLES.depot, coping: true }
    ],
    roofs: [],
    outline: [[1711.3, -4301.6], [1716.5, -4313.4], [1729.4, -4307.8], [1724.2, -4295.9]],
    doors: [{ on: [[1729.4, -4307.8], [1724.2, -4295.9]], s: 3.6, w: 4.2, kind: 'hall' }, { on: [[1729.4, -4307.8], [1724.2, -4295.9]], s: 9, w: 4.2, kind: 'hall' }]
  },
  {
    // The old house at Drusatschastrasse 3 (1900, two storeys; batch 3 of 11/1762/1047): walls of two storeys over a low
    // plinth under a broad saddle roof (ridge 115.8, eaves 112.9). No photograph of it (the web search showed chalets
    // elsewhere): white render, green shutters and a dark roof, guessed.
    key: 'kl-m', id: 'w130264886', name: 'the old house at Drusatschastrasse 3',
    exclude: [{ x: 2264.5, z: -4183.2, r: 3 }],
    floor: 105.81, base: 104.31,
    parts: [
      { ring: [[2256.1, -4177], [2261.4, -4175.9], [2270.6, -4175.9], [2273, -4187.6], [2262.5, -4189.7], [2258.2, -4187.8]], roof: 0, floor: 105.81, storey: 3.32, colour: C.white, style: STYLES.shutters }
    ],
    roofs: [{
      skin: 'dark',
      tris: [
        [2265.7, 115.8, -4190.1, 2265.5, 115.8, -4189.1, 2274.2, 112.9, -4188.4],
        [2265.5, 115.8, -4189.1, 2263.1, 115.8, -4177.4, 2274.2, 112.9, -4188.4],
        [2274.2, 112.9, -4188.4, 2263.1, 115.8, -4177.4, 2271.4, 112.9, -4174.7],
        [2271.4, 112.9, -4174.7, 2263.1, 115.8, -4177.4, 2262.9, 115.8, -4176.4],
        [2262.9, 115.8, -4176.4, 2263.1, 115.8, -4177.4, 2262.5, 115.7, -4176.5],
        [2262.2, 115.7, -4174.8, 2262.5, 115.7, -4176.5, 2254.9, 112.9, -4176.3],
        [2262.5, 115.7, -4176.5, 2263.1, 115.8, -4177.4, 2254.9, 112.9, -4176.3],
        [2254.9, 112.9, -4176.3, 2263.1, 115.8, -4177.4, 2257.8, 112.9, -4190.6],
        [2263.1, 115.8, -4177.4, 2265.5, 115.8, -4189.1, 2257.8, 112.9, -4190.6],
        [2257.8, 112.9, -4190.6, 2265.5, 115.8, -4189.1, 2258, 112.9, -4190.8],
        [2265.5, 115.8, -4189.1, 2265.7, 115.8, -4190.1, 2258, 112.9, -4190.8],
        [2257.9, 112.9, -4191, 2258, 112.9, -4190.8, 2258, 112.9, -4191.7],
        [2258, 112.9, -4190.8, 2265.7, 115.8, -4190.1, 2258, 112.9, -4191.7]
      ]
    }],
    outline: [[2261.4, -4175.9], [2256.1, -4177], [2258.2, -4187.8], [2262.5, -4189.7], [2273, -4187.6], [2270.6, -4175.9]],
    doors: [{ on: [[2261.4, -4175.9], [2270.6, -4175.9]], s: 4.6, w: 1.1, kind: 'door' }]
  }
];

// --- Roofs ------------------------------------------------------------------------------------------------------------------
// (a triangle's height over a plan point by its plane, and whether the point lies in it)
function triAt(t, x, z) {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = t;
  const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(d) < 1e-9) return null;
  const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2;
  return { y: l1 * ay + l2 * by + l3 * cy, inside: Math.min(l1, l2, l3) > -1e-6, worst: Math.min(l1, l2, l3) };
}
/** A pitched roof's height over a world point (its highest triangle there), or null outside it */
export function roofY(R, x, z) {
  let y = null;
  for (const t of R.tris) { const r = triAt(t, x, z); if (r && r.inside && (y === null || r.y > y)) y = r.y; }
  return y;
}
/** A pitched roof's height over a point by the nearest of its triangles' planes (inside it or just off its edge) */
export function roofNear(R, x, z) {
  let best = null;
  for (const t of R.tris) { const r = triAt(t, x, z); if (r && (!best || r.worst > best.worst + 1e-6 || (Math.abs(r.worst - best.worst) < 1e-6 && r.y > best.y))) best = r; }
  return best ? best.y : null;
}
/** A roof's triangles' outline edges (the edges no other of its triangles shares), [[x, y, z], [x, y, z]] each */
export function roofEdges(R) {
  const key = (x, z) => `${Math.round(x * 20)} ${Math.round(z * 20)}`;
  const count = new Map(), list = [];
  for (const t of R.tris) for (let i = 0; i < 3; i++) {
    const a = t.slice(i * 3, i * 3 + 3), b = t.slice(((i + 1) % 3) * 3, ((i + 1) % 3) * 3 + 3);
    const ka = key(a[0], a[2]), kb = key(b[0], b[2]), k = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    count.set(k, (count.get(k) || 0) + 1);
    list.push([k, a, b]);
  }
  return list.filter(([k]) => count.get(k) === 1).map(([, a, b]) => [a, b]);
}

/** How high a part stands at a world point (the walls' top there): its flat roof, or its roof a step under it */
export function partTop(house, part, x, z) {
  if (part.top !== undefined && part.roof === undefined) return part.top;
  const R = house.roofs[part.roof];
  const y = roofY(R, x, z) ?? roofNear(R, x, z);
  return y - 0.06;
}
/** Parts that stand as volumes (walls and a roof): not the balcony stacks */
export const solid = (part) => !part.stack;
/** A part's windows in metres: { lo, hi } over a storey's foot (the nominal window scaled to its storey) */
export const winOf = (part) => { const k = part.storey / STOREY; return { lo: WIN.lo * k, hi: WIN.hi * k }; };
/** The outlines the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS), by OpenStreetMap id */
export const groundOutlines = (house) => new Map([[house.id, [house.outline, ...(house.more || [])]]]);
/** All the rings of a house's outline */
export const outlineRings = (house) => [house.outline, ...(house.more || [])];
/** Is a point inside one of the campus' houses? */
export const insideQuarter = (x, z) => HOUSES.some((h) => outlineRings(h).some((r) => pointInRing(r, x, z)) || h.parts.some((p) => solid(p) && pointInRing(p.ring, x, z)));

/** A wall's frame from a segment (a, b) on a part's outline, turned so that it faces out of the house's solid parts */
export function wallOut(house, a, b) {
  const F = wallFrame(a, b), o = onWall(F, F.len / 2, 0.4);
  return house.parts.some((p) => solid(p) && pointInRing(p.ring, ...o)) ? wallFrame(b, a) : F;
}

/** The camera spots for a look at the houses (world [px, py, pz, tx, ty, tz]) */
export const VIEWS = {
  // over the forecourt with the flags south of the podium, looking north at the entrance, the ward block's stem and the
  // Y behind it (the clinic's own aerial views were taken from about here, higher)
  forecourt: [1906, 34, -3682, 1904, 42, -3760],
  // the lawn south-west of the ward block, looking north-east along its south front to the campus building (the
  // clinic's photo from the lawn)
  lawn: [1828, 36, -3742, 1890, 44, -3790],
  // the Herman-Burchard-Strasse below the staff houses, looking north-east at their timber balconies
  staff: [1868, 44, -3838, 1905, 52, -3870],
  // south-east of the campus building, looking north-west at it, the research building II and the link
  campus: [2014, 37, -3762, 1975, 44, -3810],
  // high over the Prättigauerstrasse south-east of the clinic, looking at the whole campus (as the clinic's aerial view)
  aerial: [2040, 95, -3655, 1890, 40, -3790],
  // the outliers: the house at Ob dem Seeweg 17 from the south-east, the depot from the road, the old house from the south
  seeweg: [1700, 32, -3657, 1676, 40, -3673],
  depot: [1746, 75, -4296, 1720, 78, -4305],
  drusatscha: [2268, 105, -4160, 2264, 110, -4183]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
