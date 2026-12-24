import { mappedRoadAt, nearestMappedRoad } from './mapped-geometry.js';
import { isCarriageway } from './street-corners.js';
import { PARKING_DATA } from './parking-data.js';
import { inFlatRing } from './ring.js';
import { surfaceHeight } from './terrain.js';
import { onLakeIce } from './davos-lake.js';

// js/ground-grip.js
// What a wheel stands on at a place of the map, for the open world's physics (js/vehicle-dynamics.js groundOf):
// 'road' (asphalt: the streets, the car parks, the forecourts along them, a tunnel's floor), 'gravel' (tracks), 'ice' (the frozen lake) or 'grass'.

const FORECOURT = 7; // (m beyond the carriageway's edge: pavements, yards, house fronts)
let lots = null;
function onLot(x, z) {
  lots ??= PARKING_DATA.filter((l) => l.ring?.length > 5).map(({ ring }) => {
    const xs = ring.filter((_, i) => i % 2 === 0), zs = ring.filter((_, i) => i % 2 === 1);
    return { ring, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  });
  return lots.some((l) => x >= l.minX && x <= l.maxX && z >= l.minZ && z <= l.maxZ && inFlatRing(l.ring, x, z));
}
const paved = (road) => isCarriageway(road) || road.kind === 'living_street' || road.kind === 'service' || /^p/.test(road.sf || '');

/** The surface at (x, z); `y`: the wheel's height, to tell a tunnel under the hill */
export function surfaceAt(x, z, y = NaN) {
  if (onLakeIce(x, z)) return 'ice';
  if (Number.isFinite(y) && surfaceHeight(x, z) - y > 3) return 'road';
  if (mappedRoadAt(x, z, paved)) return 'road';
  if (mappedRoadAt(x, z)) return 'gravel';
  const near = nearestMappedRoad(x, z, FORECOURT + 5);
  if (near && paved(near.road) && near.distance < near.width / 2 + FORECOURT) return 'road';
  return onLot(x, z) ? 'road' : 'grass';
}
