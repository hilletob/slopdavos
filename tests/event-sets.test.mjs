import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/dom-stub.mjs';
import { EVENTS } from '../js/calendar.js';

const { EVENT_SETS } = await import('../js/event-sets.js');
const { DAVOS_DATA } = await import('../js/davos-geodata.js');
const { MISSIONS } = await import('../js/missions-data.js');
const { touches } = await import('../js/event-world.js');
const { layClosures } = await import('../js/road-closures.js');
const { EventSet } = await import('../js/event-kit.js');
// (what is drawn on the signs is the browser's; here only that something is)
EventSet.prototype._atlasMaterial = function () { this.drawn = this.atlas.draws.length; return null; };
const parts = new Map();
const PHASES = (id) => { const e = EVENTS.find((x) => x.id === id); return ['on', ...(e.before ? ['before'] : []), ...(e.after ? ['after'] : [])]; };
for (const [id, set] of Object.entries(EVENT_SETS)) for (const phase of PHASES(id)) parts.set(`${id} ${phase}`, set.build({ phase, winter: EVENTS.find((e) => e.id === id).day >= 8 }));

test('every set belongs to an event of the calendar and has its places on the map', () => {
  for (const [id, set] of Object.entries(EVENT_SETS)) {
    assert.ok(EVENTS.some((e) => e.id === id), id);
    assert.equal(set.id, id);
    assert.ok(set.places.length && set.places.every((p) => Number.isFinite(p.x + p.z)), `${id}: places`);
  }
});

test('the sets: sound geometry, solids of a sensible size, not too many draws and corners', () => {
  for (const [key, part] of parts) {
    assert.ok(part.group.children.length > 0 && part.group.children.length < 168, // (the WEF's helicopters: their panes are meshes of their own)
      `${key}: ${part.group.children.length} meshes`);
    let corners = 0;
    for (const m of part.group.children) {
      if (!m.geometry) continue; // (a group of something that moves)
      const p = m.geometry.attributes.position;
      corners += p.count * (m.isInstancedMesh ? m.count : 1);
      for (let i = 0; i < p.array.length; i += 97) assert.ok(Number.isFinite(p.array[i]), `${key}: ${m.name}`);
    }
    assert.ok(corners < 3.2e6, `${key}: ${Math.round(corners / 1000)}k corners`);
    for (const c of part.colliders) assert.ok(c.obb.hx > 0.05 && c.obb.hz > 0.05 && c.maxY > c.minY && Number.isFinite(c.minX + c.maxZ), `${key}: a solid`);
  }
});

test('the streets closed exist, and only while the event is on', () => {
  for (const [id, set] of Object.entries(EVENT_SETS)) for (const phase of PHASES(id)) {
    const list = set.closures?.(phase) || [];
    if (phase !== 'on') assert.equal(list.length, 0, `${id} ${phase}`);
    assert.equal(layClosures(DAVOS_DATA.roads, list).length, list.length, `${id}: every stretch is found`);
  }
});

test('the missions of an event start on free ground in its set', () => {
  for (const def of MISSIONS) {
    const part = def.event && parts.get(`${def.event} on`);
    if (!part || !def.start || !Number.isFinite(def.start.x)) continue;
    const r = def.mode === 'car' ? 2.4 : 0.7;
    const hit = part.colliders.find((c) => touches(c, def.start.x, def.start.z, r, c.minY + 0.6));
    assert.ok(!hit, `${def.id} starts in something of ${def.event}`);
  }
});
