import { inPairRing } from './ring.js';

// js/cleared-sites.js — plots built over since the national map and the aerial photo were made: no tree of swissTLM3D
// grows there (js/city-grid.js), no surface or paint traced from SWISSIMAGE lies there (js/vector-ground.js: a building
// site's spoil and scattered timber read as yards and paint). Rings of [x, z] in world metres.
export const CLEARED_SITES = [
  // Felina, Dischmastrasse 26: rebuilt in 2025 (js/felina.js), SWISSIMAGE 2025 shows the whole plot a building site
  // (its pit, stacked formwork, site huts); the user's photographs of 2026-12 the plot bare but for a few shrubs. From
  // the meadow's edge to the street, down to the Brigitta's garden
  [[778.4, -999.7], [788.3, -999.7], [798.8, -970.1], [806.8, -943.5], [802.5, -941.7], [783.9, -948.4], [773.4, -946.6],
    [769.7, -957.7], [771.0, -972.5], [775.3, -984.9]],
  // its site depot across the street (gravel, stacked material, a crane's foot), snow-covered meadow on the photographs
  [[800.6, -994.8], [814.8, -996.0], [819.8, -981.2], [829.6, -968.8], [829.6, -958.9], [819.8, -958.9], [812.4, -957.1],
    [808.6, -958.9], [802.5, -978.7]],
  // Sunnabelle, Gadaweg 8: built 2025–2026 (js/sunnabelle.js), SWISSIMAGE 2025 shows its shell in a building site from
  // the railway to the Dischmabach (spoil, stacked material, a crane, site huts north of it)
  [[641, -1066], [690, -1066], [690, -992], [641, -992]],
  // the Solariapark: twelve houses of 2025 (js/solariapark.js) and the next ones east of them, SWISSIMAGE 2025 the whole
  // estate a building site (bare earth, stacked material, the garage's ramp, cranes) and its depot by the meadow; from
  // the Solariapark's lane to the meadow, round the older house at its south-west corner
  [[1015, -735], [1180, -735], [1180, -638], [1122, -638], [1122, -662], [1060, -660], [1050, -668], [1042, -690],
    [1015, -700]],
  // number 2 at the start of the Dischmastrasse (js/dischma-crossing.js): its garden and the strip to the drive, drawn there;
  // the map's shrubs grew over its landing and its windows
  [[609.5, -1184.5], [618.8, -1180.2], [623.9, -1177], [622.6, -1167.5], [619.5, -1167.8], [622.0, -1176.6], [611, -1178.7], [609.9, -1178.7]]
];
const BOXES = CLEARED_SITES.map((r) => ({ r, minX: Math.min(...r.map((p) => p[0])), maxX: Math.max(...r.map((p) => p[0])), minZ: Math.min(...r.map((p) => p[1])), maxZ: Math.max(...r.map((p) => p[1])) }));

/** Whether (x, z) lies on a cleared plot */
export function inCleared(x, z) {
  for (const b of BOXES) if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && inPairRing(b.r, x, z)) return true;
  return false;
}
