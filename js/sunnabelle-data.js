// The house of flats Sunnabelle at Gadaweg 8 in Davos Dorf (js/sunnabelle.js), built 2025–2026 west of the
// Dischmabach: twelve flats on three storeys under a flat roof. Pure data and frame maths, shared by the browser module
// and the tests.
//
// Sources: OpenStreetMap's footprint (w1527742204; swissBUILDINGS3D does not have it yet, SWISSIMAGE of 2025 shows its
// shell), the building register (EGID 192057992: three storeys, twelve flats, 860 m², 7748 m³) and the user's
// photograph IMG_5218 of December 2026 from the Dischmastrasse east of it: white rendered piers between tall windows
// with grey glass parapets, a grey band at each floor and a grey cornice proud of the roof, loggias with grey glass
// railings at its two east corners, solar panels on the roof. Its other sides are taken in the same style.
import { outwardRing, wallFrame, onWall, pointInRing } from './spital-data.js';

export { outwardRing, wallFrame, onWall, pointInRing };

export const SUNNABELLE = {
  osm: 'w1527742204',
  ring: [[677.7, -1032.3], [674.3, -996.5], [644.6, -999.3], [647.5, -1029.1], [663.0, -1027.7], [663.6, -1033.6]],
  // its walls' foot under the ground, the ground floor's floor (the east side's ground), the storeys, the roof
  base: -9.6, floor: -8.75, storey: 3.0, storeys: 3, parapet: 0.6,
  // the windows: a bay every `bay` m along a wall from its middle, a window `w` wide in each (white piers between)
  bay: 3.7, w: 2.3,
  // the loggias at its two east corners: those corners (the ring's indices), how far along each wall
  loggia: { corners: [0, 1], reach: 3.4 },
  // the solar panels: rows along x, `inset` from the roof's edges
  solar: { inset: 2.0, row: 2.6, depth: 1.7, tilt: 14 }
};
export const top = SUNNABELLE.floor + SUNNABELLE.storeys * SUNNABELLE.storey;

/** The walls, turned outward */
export function walls() {
  const R = outwardRing(SUNNABELLE.ring), out = [];
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    if (F.len > 0.05) out.push(F);
  }
  return out;
}

/** Whether a stretch [s0, s1] of wall F lies in the loggias' reach of an east corner */
export function inLoggia(F, s0, s1) {
  const r = SUNNABELLE.loggia.reach;
  return SUNNABELLE.loggia.corners.some((k) => {
    const c = SUNNABELLE.ring[k];
    const d0 = Math.hypot(...onWall(F, s0).map((v, i) => v - c[i])), d1 = Math.hypot(...onWall(F, s1).map((v, i) => v - c[i]));
    return Math.min(d0, d1) < r + 0.01 && Math.max(d0, d1) < r + 2.5;
  });
}

/** The windows: { F, s, w, storey } on every wall, a bay each from the middle, none in the loggias */
export function windows() {
  const S = SUNNABELLE, out = [];
  for (const F of walls()) {
    const K = Math.floor((F.len / 2 - 0.6 - S.w / 2) / S.bay);
    for (let k = -K; k <= K; k++) {
      const s = F.len / 2 + k * S.bay;
      if (inLoggia(F, s - S.w / 2 - 0.3, s + S.w / 2 + 0.3)) continue;
      for (let st = 0; st < S.storeys; st++) out.push({ F, s, w: S.w, storey: st });
    }
  }
  return out;
}

/** The camera spot of the photograph (from the Dischmastrasse) and one closer */
export const VIEWS = {
  photo: [787, -7.4, -1015, 662, -4, -1016],
  near: [705, -7.0, -985, 666, -4, -1012]
};
