import { eventPhase } from './calendar.js';
import { releaseRenderState } from './gpu-memory.js';
import { layClosures, streetGraph } from './road-closures.js';
import { lotCars, returnLotBay, takeLotBay } from './parking.js';

// js/event-world.js
// What stands in the town only on the days of an event (js/calendar.js): put up when the day comes, behind the
// fast-forward's veil, and taken down and let go of again afterwards. One event at a time.
//
// An event's module (EVENT_SETS in js/event-sets.js) is { id, build(ctx), closures(phase), clear(phase) }:
//   build({ phase, winter }) → { group, colliders, update(dt, ctx), dispose() } (js/event-kit.js EventSet.part()), or null
//   contraflow(phase) → the one-way streets that carry cars both ways meanwhile, as closures are given;
//   closures(phase) → the streets closed (js/road-closures.js); clear(phase) → rings [[x, z] …] no parked car stands in
// While a mission runs that is not the event's own (def.event), the set is out of the world, its streets are open: the
// missions were made for the everyday town, and their ways lead through what stands there now.

// The buses may drive the one-way axes against the traffic, on the lane they have there
const BUS_BOTH_WAYS = /^(Promenade|Talstrasse)$/;
const inRing = (ring, x, z) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
};
/** Does a circle at (x, z) touch the solid c ({ obb } of js/event-kit.js) at the height y? */
export function touches(c, x, z, r, y = null) {
  if (y !== null && (y >= c.maxY || y + 1.8 <= c.minY)) return false;
  const o = c.obb, dx = x - o.cx, dz = z - o.cz, lx = dx * o.cs - dz * o.sn, lz = dx * o.sn + dz * o.cs;
  return Math.hypot(lx - Math.max(-o.hx, Math.min(o.hx, lx)), lz - Math.max(-o.hz, Math.min(o.hz, lz))) < r;
}
/** The nearest place round (x, z) where a circle of r touches none of the solids (and `ok` agrees), or null */
export function placeBeside(solids, x, z, r, ok = () => true) {
  const free = (px, pz) => !solids.some((c) => touches(c, px, pz, r)) && ok(px, pz);
  if (free(x, z)) return { x, z };
  for (let d = 1.5; d < 90; d += 1.5) for (let i = 0, n = Math.max(12, Math.round(d * 2)); i < n; i++) {
    const a = i / n * Math.PI * 2, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
    if (free(px, pz)) return { x: px, z: pz };
  }
  return null;
}

const NONE = [], RADIUS = { person: 0.6, cyclist: 1.1, cargobike: 1.5, car: 2.7, snowcat: 4.4 };

export function createEventWorld({ scene, sets, roads, controllers, traffic = null, vbd = null, signs = null, finish = () => {}, onChange = () => {} }) {
  let graph = null, key = '', part = null, now = null, suspended = false, closures = [], rings = [], out = true, clearIn = 0, look = null, running = 0;
  const taken = new Set(); // the bays whose cars are away
  const keyOf = (p) => (p ? `${p.event.id}|${p.phase}` : '');

  function close(list, lines = [], both = []) {
    closures = list.length ? layClosures(roads, list) : [];
    const ways = both.length ? layClosures(roads, both) : [];
    traffic?.setClosures?.(closures, ways); signs?.cover?.(ways);
    if (closures.length || lines.length) graph ??= streetGraph(roads.map((r) => (r.oneway && BUS_BOTH_WAYS.test(r.name) ? { ...r, oneway: false } : r)));
    vbd?.setDetours?.(closures, graph);
    if (lines.length || running) running = vbd?.setLines?.(lines, graph, closures) || 0;
  }
  function clearBays() {
    if (!rings.length) return;
    for (const car of lotCars.all()) {
      if (taken.has(car.key) || car.taken || !rings.some((r) => inRing(r, car.x, car.z))) continue;
      taken.add(car.key); takeLotBay(car.key, controllers);
    }
  }
  /** The set into the world, or out of it, as it stands */
  function show(on) {
    if (on === !out) return;
    out = !on;
    if (part) {
      part.group.visible = on;
      if (on) { controllers.addColliders(part.colliders); makeRoom(); } else controllers.removeColliders(part.colliders);
    }
    const set = now && sets[now.event.id];
    close(on && set?.closures ? set.closures(now.phase) : [], on && set?.lines ? set.lines(now.phase) : [], on && set?.contraflow ? set.contraflow(now.phase) : []);
    traffic?.setFleet?.((on && set?.fleet?.(now.phase)) || null);
    rings = on && set?.clear ? set.clear(now.phase) : [];
    if (on) clearBays();
    else { for (const k of taken) returnLotBay(k, controllers); taken.clear(); }
    part?.shown?.(on);
  }
  // Whoever stands where something stands now: beside it
  function makeRoom() {
    const solids = part.colliders;
    for (const [mode, e] of Object.entries(controllers.entities)) {
      const r = RADIUS[mode];
      if (!r || !solids.some((c) => touches(c, e.position.x, e.position.z, r, e.position.y))) continue;
      const p = placeBeside(solids, e.position.x, e.position.z, r, (x, z) => controllers.isSpotClear(mode, x, z, e.heading));
      if (!p) continue;
      if (mode === controllers.activeMode) controllers.teleportActiveTo(p.x, p.z, e.heading); else controllers.placeEntity(mode, p.x, p.z, e.heading);
    }
  }
  function takeDown() {
    show(false);
    if (!part) return;
    scene.remove(part.group);
    part.release?.(); // (what is shared with the next event's set: js/event-people.js)
    part.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); releaseRenderState(o); } });
    part.dispose?.();
    part = null;
  }

  const world = {
    /** Is something else to stand at `total` than does? */
    due: (total) => keyOf(eventPhase(total)) !== key,
    /** Puts up what belongs to `total` (takes a moment: behind the veil) */
    apply(total) {
      const next = eventPhase(total);
      if (keyOf(next) === key) return false;
      takeDown();
      key = keyOf(next); now = next;
      const set = next && sets[next.event.id];
      if (set) {
        const t0 = performance.now();
        try { part = set.build({ phase: next.phase, winter: next.event.day >= 8 }) || null; } catch (error) { console.warn(`[events] ${key}`, error); part = null; }
        if (part) {
          part.group.visible = !suspended;
          scene.add(part.group);
          finish([part.group]);
          console.info(`[events] ${key}: ${part.group.children.length} meshes, ${part.colliders.length} solids, ${Math.round(performance.now() - t0)} ms`);
        }
        if (!suspended) show(true);
      }
      onChange(now);
      return true;
    },
    /** Puts the set that stands up anew (tools/dev-hot.mjs: its module was edited while the game runs) */
    rebuild(total) { takeDown(); key = ''; now = null; return world.apply(total); },
    /** The id of the event whose set is built, shown or not */
    get standing() { return now?.event.id ?? null; },
    /** A mission that is not the event's own begins (true) or is over (false) */
    suspend(on) {
      if (on === suspended) return;
      suspended = on;
      if (key) show(!on);
    },
    update(dt, ctx) {
      if (out || !part) return;
      look = ctx;
      part.update?.(dt, ctx);
      if ((clearIn -= dt) <= 0) { clearIn = 1; clearBays(); } // (the phone's cells come with their parked cars)
    },
    /** { event, phase } of what stands in the world now, or null */
    get now() { return out ? null : now; },
    get part() { return out ? null : part; },
    get closures() { return closures; },
    /** The rings no skier rides into (js/winter-sports.js keepOut): a set on a run's foot */
    get slopes() { return !out && now && sets[now.event.id]?.slopes ? rings : NONE; },
    get look() { return look; }
  };
  return world;
}

/** What is on, on the radar and the map (js/town-map.js overlays): the streets closed in red and white, a pennant at the event's places */
export function eventOverlay(world, sets, label) {
  return {
    draw(ctx, v, isMinimap) {
      const now = world.now;
      if (!now) return;
      ctx.save();
      ctx.lineCap = 'butt';
      for (const [colour, dash] of [['#ffffff', []], ['#d3262b', [6, 6]]]) {
        ctx.strokeStyle = colour; ctx.lineWidth = isMinimap ? 3.5 : 4; ctx.setLineDash(dash);
        for (const c of world.closures) { ctx.beginPath(); c.pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](v.toX(p.x), v.toY(p.z))); ctx.stroke(); }
      }
      ctx.setLineDash([]);
      const s = isMinimap ? 6 : 8;
      for (const [i, q] of (sets[now.event.id]?.places || []).entries()) {
        const x = v.toX(q.x), y = v.toY(q.z);
        if (Math.abs(x) > v.w * 0.5 - s || Math.abs(y) > v.h * 0.5 - s) continue;
        ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(8, 12, 20, 0.9)'; ctx.lineWidth = 3.5;
        const pennant = () => { ctx.beginPath(); ctx.moveTo(x, y + s); ctx.lineTo(x, y - s * 1.3); ctx.lineTo(x + s * 1.7, y - s * 0.55); ctx.lineTo(x, y + s * 0.2); };
        pennant(); ctx.stroke(); ctx.fillStyle = now.phase === 'on' ? '#ff5fa2' : '#9aa3ad'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; pennant(); ctx.stroke();
        if (isMinimap || i) continue;
        ctx.font = '700 12px Inter, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8, 12, 20, 0.85)';
        const text = label(now); ctx.strokeText(text, x + s * 2, y - s * 0.5); ctx.fillStyle = '#fff'; ctx.fillText(text, x + s * 2, y - s * 0.5);
      }
      ctx.restore();
    }
  };
}
