import assert from 'node:assert/strict';
import test from 'node:test';
import { stubPage } from './helpers/dom-stub.mjs';

stubPage();

// (a page just real enough for the display's parts: js/hud-kit.js)
class El {
  constructor() { Object.assign(this, { nodeType: 1, childNodes: [], children: [], dataset: {}, style: { setProperty() {} }, hidden: false, isConnected: true, textContent: '', className: '', classList: { add() {}, remove() {}, toggle() {} } }); }
  getContext() { const any = new Proxy(() => any, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any), set: () => true }); return any; }
  append(...n) { this.children.push(...n); } insertBefore(n) { this.children.push(n); } replaceChildren(...n) { this.children = n; } remove() { this.gone = true; } setAttribute() {} addEventListener() {} matches() { return false; } closest() { return null; } hasAttribute() { return false; }
}
Object.assign(globalThis.document, { createElement: () => new El(), createElementNS: () => new El(), getElementById: () => null, body: new El(), head: new El(), documentElement: Object.assign(new El(), { lang: 'de' }) });

// tests/lake-world.test.mjs — the lake's sports in the open world, driven without a page's picture (js/lake-sport.js, js/wake-world.js)
const THREE = await import('three/webgpu');
const { EventSet } = await import('../js/event-kit.js');
EventSet.prototype._atlasMaterial = function () { return null; };
const { Poser } = await import('../js/mission-people.js');
const { setSeason } = await import('../js/season.js');
const { inLake } = await import('../js/davos-lake.js');
const { DECK_Y, DOCK, LAUNCH, RACK, DINGHY_RACK } = await import('../js/lake-sport-data.js');
const { buildLakeSport } = await import('../js/lake-sport.js');
const { buildInstallation, buildWakeWorld } = await import('../js/wake-world.js');
const { buildCraft } = await import('../js/sail-craft.js');
const { surfaceHeight } = await import('../js/terrain.js');

const DT = 1 / 30;
function world(minute = 15 * 60) {
  setSeason(false);
  const rig = new Poser({ seed: 0.3 }).rig, person = { position: new THREE.Vector3(RACK.x, 1, RACK.z), heading: 0, speed: 0, chaseDistance: 4, chaseHeight: 2, rig };
  const cm = { activeMode: 'person', entities: { person }, keys: {}, beamScale: 0, getActiveEntity: () => person, isSpotClear: () => true, getGroundHeight: (x, z, m, y) => surfaceHeight(x, z, y), addColliders(l) { this.solids = l; }, removeColliders() { this.solids = null; } };
  const layers = [], gta = { offers: [], use() {} }, missions = { active: false, beforeStart: new Set() }, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), clock = { total: 1440 * 2 + minute, minute };
  const opts = { scene, controllerManager: cm, actions: { layer(n, a) { layers.push(a); return () => layers.pop(); }, notify() {} }, missions, gta, weather: () => ({ wind: 0.2, overcast: 0, storm: 0 }), clock };
  const offer = () => gta.offers.map((f) => f(person.position)).filter(Boolean).sort((a, b) => a.distance - b.distance)[0] || null;
  const frame = (api, n = 1) => { for (let i = 0; i < n; i++) { cm.personDriver?.(DT, cm); cm.personPoser?.(DT, person, cm); camera.position.set(person.position.x, 6, person.position.z + 8); api.update(DT, camera); } };
  return { cm, person, layers, missions, scene, camera, opts, offer, frame, clock };
}
const sound = (o) => o.traverse((m) => { const p = m.geometry?.attributes?.position; if (p) for (let i = 0; i < p.array.length; i += 7) assert.ok(Number.isFinite(p.array[i]), m.name); });
const rigSound = (rig) => { for (const v of rig.pose) assert.ok(Number.isFinite(v)); };

for (const [kind, rack] of [['windsurf', RACK], ['dinghy', DINGHY_RACK]]) test(`${kind}: taken at the rack, sailed, left at the shore`, () => {
  const w = world(), api = buildLakeSport(w.opts); w.person.position.set(rack.x, 1, rack.z); w.frame(api, 2);
  const o = w.offer(); assert.ok(o, 'an offer'); o.run();
  assert.equal(api.kind, kind); assert.equal(w.layers.length, 1); assert.ok(Math.hypot(w.person.position.x - LAUNCH.x, w.person.position.z - LAUNCH.z) < 12);
  w.cm.keys = { forward: true }; w.frame(api, 30 * 12);
  assert.ok(api.riding, 'still out'); assert.ok(api.riding.dist > 8, `${api.riding.dist}`); assert.ok(inLake(w.person.position.x, w.person.position.z)); rigSound(w.person.rig); sound(w.scene);
  // over she goes, and up again
  api.riding.over = true; api.riding.heel = 1.2; w.cm.keys = {}; w.frame(api, 20); rigSound(w.person.rig); w.cm.keys = { up: true }; w.frame(api, 120); assert.equal(api.riding.over, false);
  const at = w.cm.snowGear.ashore; assert.ok(Number.isFinite(at.x + at.y + at.z));
  api.stop(); assert.equal(api.kind, null); assert.equal(w.layers.length, 0); assert.equal(w.cm.personDriver, null); assert.equal(w.cm.snowGear, null); assert.equal(w.person.chaseDistance, 4);
  assert.ok(!inLake(w.person.position.x, w.person.position.z) || Math.abs(w.person.position.y - DECK_Y) < 0.1, 'on dry ground or a jetty');
  assert.ok(api.others.length >= 3); assert.ok(api.others.every((q) => inLake(q.s.x, q.s.z)));
});
test('nobody goes out at night, in a storm or in winter; a mission ends it', () => {
  const n = world(22 * 60), night = buildLakeSport(n.opts); n.frame(night, 2); n.offer().run(); assert.equal(night.kind, null);
  const s = world(); s.opts.weather = () => ({ wind: 0.9, storm: 1 }); const storm = buildLakeSport(s.opts); s.frame(storm, 2); s.offer().run(); assert.equal(storm.kind, null);
  const m = world(), api = buildLakeSport(m.opts); m.frame(api, 2); m.offer().run(); assert.ok(api.kind); for (const f of m.missions.beforeStart) f(); assert.equal(api.kind, null); assert.ok(!inLake(m.person.position.x, m.person.position.z));
  setSeason(true); const c = world(); setSeason(true); const cold = buildLakeSport(c.opts); c.frame(cold, 2); assert.equal(c.offer(), null); setSeason(false);
});
test('the cable: ridden from the dock, let go of again; somebody from the club otherwise', () => {
  const w = world(), api = buildWakeWorld(w.opts); w.person.position.set(DOCK.x, 1, DOCK.z); w.frame(api, 3); assert.ok(w.cm.solids?.length > 5); sound(api.part.group);
  assert.ok(Math.abs(surfaceHeight(DOCK.x, DOCK.z, 1.2) - DOCK.y) < 0.01, 'the dock carries');
  w.offer().run(); assert.equal(api.kind, 'wakeboard'); w.cm.keys = { up: true }; w.frame(api, 10); w.cm.keys = {}; w.frame(api, 30 * 6); assert.ok(api.riding.s > 25); rigSound(w.person.rig);
  Object.assign(api.riding, { mode: 'swim', T: 0 }); w.frame(api, 20); rigSound(w.person.rig);
  api.stop(); assert.equal(api.kind, null); assert.ok(Math.hypot(w.person.position.x - DOCK.x, w.person.position.z - DOCK.z) < 2); assert.equal(w.layers.length, 0);
  w.frame(api, 30 * 20); assert.ok(api.bot, 'one of the club'); sound(api.bot.view.group);
});
test('what it costs to draw', () => {
  const part = buildInstallation(); let n = 0; for (const m of part.group.children) n += m.geometry?.attributes.position.count || 0;
  assert.ok(part.group.children.length < 40, `${part.group.children.length} meshes`); assert.ok(n < 120000, `${n} corners`);
  for (const k of ['windsurf', 'dinghy']) { const c = buildCraft(k); let q = 0; c.root.traverse((m) => { q += m.geometry?.attributes.position.count || 0; }); assert.ok(q < 6000, `${k} ${q}`); }
});
