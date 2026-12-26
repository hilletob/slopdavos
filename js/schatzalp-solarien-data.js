import { onWall, outwardRing, pointInRing, wallFrame } from './spital-data.js';
import { SCHATZALP } from './schatzalp-data.js';

// The two solaria of the Schatzalp, the low pavilions at the ends of the Berghotel's terrace, as measured (world x, z;
// heights above the game's zero, 1558 m a.s.l.): the outlines after swissBUILDINGS3D's roofs, set right on the measured
// surface (swissSURFACE3D), the heights from that surface. Each is a slightly slanted wing of two floors under a flat
// roof between two square towers with a red tent roof; low annexes join them to the hotel. swissBUILDINGS3D holds them
// as open buildings (roofs without walls), which the streamed tiles drew hanging in the air.
// Pure data and maths, for the tests; js/schatzalp-solarien.js builds them.

const FOOT = 305.95, ROOF = 312.5;
export const SOLARIEN = {
  storey: 3.1,
  // a part: `foot` its ground floor, `floors`, `top` its roof (a tower's: its eaves, `apex` the tip); `door`: the edge of
  // its ring (counted as written) with a door instead of windows
  houses: [
    {
      id: 'west', osm: null, // (not in OpenStreetMap: it brings its own colliders)
      // the roofs' batches in the tile 11/1741/1015 (0 and 14, 7 and 16, 8 and 18)
      exclude: [{ x: -1246.6, z: -573.6, r: 1 }, { x: -1274.5, z: -571.3, r: 1 }, { x: -1257.7, z: -576.1, r: 1 }],
      parts: [
        { id: 'wing', foot: FOOT, floors: 2, top: ROOF,
          // (its east end reaches 10 cm into the hotel's west wall: no gap)
          ring: [[-1273, -569.6], [-1248, -571.9], [-1245.2, -575.5], [-1244.75, -578], [-1242.78, -578], [-1242.64, -582.6], [-1252.5, -582.6], [-1252.5, -576.3], [-1273, -573.4]] },
        { id: 'tower-west', foot: FOOT, floors: 2, top: ROOF, apex: 315.0,
          ring: [[-1276.7, -568.8], [-1272, -569.1], [-1272.2, -573.7], [-1277.1, -573.5]] },
        { id: 'tower-east', foot: FOOT, floors: 2, top: ROOF, apex: 315.1,
          ring: [[-1248.75, -571.02], [-1243.97, -571.5], [-1244.45, -576.28], [-1249.23, -575.8]] },
        { id: 'porch', foot: FOOT, floors: 1, top: 309.2, door: 2,
          ring: [[-1256.2, -575.7], [-1252.4, -576], [-1252.4, -579.1], [-1256, -578.6]] }
      ]
    },
    {
      id: 'east', osm: 'w117012354',
      // the batches 4 and 12, 5 and 13, 6 and 22, 3 and 9, and 10, the piece between it and the hotel's annex. (2 and 15,
      // the low annexe's roof, and the covered way to the funicular beyond it: js/clavadeleralp-data.js BURIED)
      exclude: [{ x: -1141.4, z: -570.7, r: 1 }, { x: -1124, z: -567, r: 1 }, { x: -1134, z: -570.8, r: 1 }, { x: -1133.7, z: -573.4, r: 1 },
        { x: -1141.3, z: -576.8, r: 1 }],
      parts: [
        { id: 'wing', foot: FOOT, floors: 2, top: ROOF,
          ring: [[-1140, -568.7], [-1125.5, -565.85], [-1125, -569.3], [-1125.7, -570.1], [-1132.9, -572], [-1133.2, -576.4], [-1143.7, -576.4], [-1143.7, -572]] },
        { id: 'tower-west', foot: FOOT, floors: 2, top: ROOF, apex: 315.2,
          ring: [[-1143.9, -568.4], [-1139, -568.2], [-1138.8, -573.1], [-1143.8, -573.2]] },
        { id: 'tower-east', foot: FOOT, floors: 2, top: ROOF, apex: 314.8,
          ring: [[-1127, -565.6], [-1122.2, -564.2], [-1121, -568.4], [-1125.8, -569.8]] },
        { id: 'passage', foot: FOOT, floors: 1, top: 309.25, door: 5,
          ring: [[-1136.4, -579.7], [-1136.4, -576], [-1133.6, -576], [-1133.3, -571.9], [-1131.2, -571.5], [-1131.2, -579.7]] },
        { id: 'low', foot: 304.9, floors: 1, top: 308,
          ring: [[-1131.6, -573.9], [-1122, -575.9], [-1122.8, -580.5], [-1131.6, -578.9]] }
      ]
    }
  ]
};

/** How far js/house-settle.js lowers the hotel's roofs onto the measured surface (its data hold the old heights) */
export const HOTEL_DROP = 2.7;

/** Height of the highest other roof over (x, z): the house's own parts and the hotel's as it stands; −Infinity if none */
export function coverAt(house, part, x, z) {
  let top = -Infinity;
  for (const p of house.parts) if (p !== part && pointInRing(p.ring, x, z)) top = Math.max(top, p.top);
  for (const p of SCHATZALP.parts) if (pointInRing(p.ring, x, z)) top = Math.max(top, p.top - HOTEL_DROP);
  return top;
}

/**
 * A part's walls: { F (wallFrame), edge (of the ring as written), pieces: [{ s0, s1, over }] }: a piece is what lies free
 * (`over` −Infinity) or stands on a lower roof beside it (`over` that roof); what another volume hides is left out
 */
export function wallsOf(house, part) {
  const ring = outwardRing(part.ring), n = ring.length, turned = ring[0] !== part.ring[0];
  return ring.map((a, i) => {
    const F = wallFrame(a, ring[(i + 1) % n]), steps = Math.max(1, Math.round(F.len / 0.05)), pieces = [];
    for (let k = 0; k < steps; k++) {
      const s0 = k * F.len / steps, s1 = (k + 1) * F.len / steps, over = coverAt(house, part, ...onWall(F, (s0 + s1) / 2, 0.03));
      const last = pieces[pieces.length - 1];
      if (last && last.over === over) last.s1 = s1;
      else pieces.push({ s0, s1, over });
    }
    return { F, edge: turned ? (2 * n - 2 - i) % n : i, pieces: pieces.filter((p) => p.over < part.top - 0.02) };
  });
}

/** The outlines a house's walls stand on at the ground (js/landmarks.js SURVEYED_FOOTPRINTS) */
export const solariumOutlines = (id) => SOLARIEN.houses.find((h) => h.id === id).parts.map((p) => p.ring);

export { onWall, outwardRing, pointInRing, wallFrame };
