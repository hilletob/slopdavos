// Scenery that stands in one place, far from most others (a viaduct, an underpass, a station's rooms), on the phone: built
// when the camera comes near and gone again behind it, as the golf course is. All of it at once is memory for what nobody
// sees, and iOS ends a page at its limit. Where it stands and how far it shows is known from the start.
import { releaseRenderState } from './gpu-memory.js';

const KEEP = 1.3; // (gone again that many times the reach away)
const EVERY = 200; // ms between two looks

/**
 * add({ name, box: { minX, maxX, minZ, maxZ }, reach (m), into (the group it goes to), build() → { objects, colliders },
 * gone(built)? }); prime(x, z) builds what stands round the start, update(position) one more at a time, the nearest first.
 * `onAdded(objects, colliders)`, `onRemoved(objects, colliders)`: as js/world-stream.js has them.
 */
export function createNearParts({ onAdded = () => {}, onRemoved = () => {}, now = () => performance.now() } = {}) {
  const parts = [];
  let last = -Infinity;
  const far = ({ box: b }, x, z) => Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
  const build = (p) => {
    p.built = p.build();
    for (const o of p.built.objects) p.into.add(o);
    onAdded(p.built.objects, p.built.colliders);
  };
  const drop = (p) => {
    const { objects, colliders } = p.built;
    for (const o of objects) { o.removeFromParent(); o.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); releaseRenderState(m); } }); }
    onRemoved(objects, colliders);
    p.gone?.(p.built);
    p.built = null;
  };
  return {
    add(part) { parts.push({ ...part, built: null }); },
    prime(x, z) { for (const p of parts) if (!p.built && far(p, x, z) < p.reach) build(p); },
    update({ x, z }) {
      const t = now();
      if (t - last < EVERY) return;
      last = t;
      let next = null, best = Infinity;
      for (const p of parts) {
        const d = far(p, x, z);
        if (p.built) { if (d > p.reach * KEEP) drop(p); } else if (d < p.reach && d < best) { best = d; next = p; }
      }
      if (next) build(next);
    },
    colliders: () => parts.flatMap((p) => p.built?.colliders || []),
    standing: () => parts.filter((p) => p.built).map((p) => p.name)
  };
}
