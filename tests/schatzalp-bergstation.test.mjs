import test from 'node:test';
import assert from 'node:assert/strict';
import { BERGSTATION as K, WAY, face, mainRoof, onWall, solidWalls, toStation, toWorld, wayFrame, wayPosts } from '../js/schatzalp-bergstation-data.js';
import { BERGBAHNEN } from '../js/bergbahnen-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { LIFT_STOPS } from '../js/lift-stops-data.js';
import { funicularTrack } from '../js/funicular-track.js';
import { groundHeight } from '../js/terrain.js';

const line = BERGBAHNEN.funiculars.find((f) => /Schatzalp/.test(f.name)), track = funicularTrack(line)[0];
const local = (c, x, z) => { const dx = x - c.obb.cx, dz = z - c.obb.cz; return [dx * c.obb.cs - dz * c.obb.sn, dx * c.obb.sn + dz * c.obb.cs]; };
/** Distance of a point from a collider's box, 0 inside */
const off = (c, x, z) => { const [a, b] = local(c, x, z); return Math.hypot(Math.max(0, Math.abs(a) - c.obb.hx), Math.max(0, Math.abs(b) - c.obb.hz)); };

let built = null;
async function build() {
  if (built) return built;
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { buildSchatzalpBergstation } = await import('../js/schatzalp-bergstation.js');
  return (built = buildSchatzalpBergstation(new THREE.Scene()));
}

test('the station frame runs both ways, its walls face out', () => {
  const [s, t] = toStation(...toWorld(12, 7));
  assert.ok(Math.abs(s - 12) < 0.01 && Math.abs(t - 7) < 0.01);
  for (const [kind, ds, dt] of [['front', 0, -1], ['back', 0, 1], ['sw', 1, 0], ['ne', -1, 0]]) {
    const { F, at } = face(kind, 5), [s1, t1] = toStation(...onWall(F, at(8), 1));
    const [s0, t0] = kind === 'front' || kind === 'back' ? [8, 5] : [5, 8];
    assert.ok(Math.abs(s1 - s0 - ds) < 0.01 && Math.abs(t1 - t0 - dt) < 0.01, `${kind}: ${s1}, ${t1}`);
  }
});

test('no house of the tiles is left standing in the station', async () => {
  const fs = await import('node:fs'), { parseB3dm } = await import('../js/swissbuildings3d.js'), { lonLatToWorld } = await import('../js/davos-frame.js');
  const { BURIED } = await import('../js/clavadeleralp-data.js');
  const out = [...K.exclude, ...BURIED.flatMap((b) => b.exclude)];
  const b = fs.readFileSync(new URL('../data/swissbuildings3d/tiles/11/1742/1015.b3dm', import.meta.url));
  const t = parseB3dm(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)).batchTable;
  const left = t.Latitude.map((lat, i) => ({ i, ...lonLatToWorld(t.Longitude[i], lat) })).filter((w) => { const [s, d] = toStation(w.x, w.z); return s > -7 && s < 36 && d > -3 && d < 46; })
    .filter((w) => !out.some((e) => Math.hypot(w.x - e.x, w.z - e.z) <= e.r));
  assert.deepEqual(left.map((w) => w.i), []);
});

test('the cars run through the arch and under the roof', () => {
  const A = K.arch, r = (A.to - A.from) / 2, mid = (A.from + A.to) / 2;
  let seen = 0;
  for (const q of track) {
    const [s, t] = toStation(q.x, q.z);
    if (t < -6) continue;
    assert.ok(Math.abs(s - K.track) < 0.4, `the track on s = ${s.toFixed(2)}`);
    if (Math.abs(t) < 1) {
      seen++;
      // (a car: 2.4 m wide, 3.4 m over the rails)
      for (const d of [-1.2, 1.2]) assert.ok(A.spring + Math.sqrt(r * r - (s + d - mid) ** 2) > q.y + 3.4, 'the arch clears the car');
    }
    if (t > 0) assert.ok(mainRoof(t) > q.y + 8.4 + 0.3, 'the hall lies under the roof');
  }
  assert.ok(seen, 'the track passes the front');
});

test('nothing solid on the track, the footpaths and where the riders step off', async () => {
  const { colliders } = await build(), clear = (x, z, m, what) => { for (const c of colliders) assert.ok(off(c, x, z) > m, `${what}: ${off(c, x, z).toFixed(2)} m at ${x.toFixed(1)}, ${z.toFixed(1)}`); };
  for (const q of track.slice(-24)) clear(q.x, q.z, 1.2, 'the track');
  const stop = LIFT_STOPS['Schatzalp-Bahn|750'].top;
  clear(stop.x, stop.z, 2, 'the stop');
  let paths = 0;
  for (const w of DAVOS_DATA.roads) {
    const p = w.points || w.pts || w.p;
    if (!['w533861601', 'w122078493', 'w856257880', 'w122078495'].includes(w.id)) continue;
    paths++;
    const f = p.flat ? p.flat() : p;
    for (let i = 0; i + 3 < f.length; i += 2) for (let k = 0; k <= 20; k++) clear(f[i] + (f[i + 2] - f[i]) * k / 20, f[i + 1] + (f[i + 3] - f[i + 1]) * k / 20, 0.55, w.id);
  }
  assert.equal(paths, 4);
  // … from the stop to the entrance and to the restaurant's door, and all the way along the covered way
  const go = (a, b, what) => { for (let k = 0; k <= 30; k++) clear(a[0] + (b[0] - a[0]) * k / 30, a[1] + (b[1] - a[1]) * k / 30, 0.4, what); };
  go([stop.x, stop.z], toWorld(K.kiosk.s + 0.8, 27.8), 'to the entrance');
  go([stop.x, stop.z], toWorld(25, K.wing.t1 + 0.8), 'to the restaurant');
  const F = wayFrame();
  go([stop.x, stop.z], onWall(F, F.len, 0), 'to the covered way');
  go(onWall(F, F.len, 0), onWall(F, 0.2, 0), 'the covered way');
  go(onWall(F, 1.8, 0), onWall(F, 1.8, -3), 'out to the forecourt');
});

test('the entrances lie on the ground, the way has headroom', () => {
  const g = groundHeight(...toWorld(K.kiosk.s + 0.6, 27.8));
  assert.ok(Math.abs(g - K.kiosk.floor) < 0.35, `the entrance on ${g.toFixed(2)}`);
  const F = wayFrame();
  for (const { s, side } of wayPosts()) {
    const y = groundHeight(...onWall(F, s, side * WAY.half));
    assert.ok(WAY.roof.low - WAY.roof.thick - y > 2.4 && WAY.roof.low - y < 4.6, `the way's height ${(WAY.roof.low - y).toFixed(2)}`);
  }
  for (const w of solidWalls()) assert.ok(w.to > w.from);
});

test('the building in Node: finite, few meshes, under its measured height', async () => {
  const { group, colliders } = await build();
  assert.deepEqual(group.children.map((m) => m.name.replace('Bergstation Schatzalp ', '')).sort(), ['decal', 'felt', 'glass', 'log', 'moss', 'roof', 'trim', 'wall']);
  let high = -Infinity, tris = 0;
  for (const m of group.children) {
    const p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
    tris += p.count / 3;
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]) && Number.isFinite(n.array[i]));
    if (/ (roof|felt|moss)$/.test(m.name)) for (let i = 0; i < p.count; i++) { high = Math.max(high, p.getY(i)); assert.ok(n.getY(i) > 0.9, 'a roof faces up'); }
  }
  assert.ok(tris < 9000, `${tris} triangles`);
  assert.ok(Math.abs(high - 312.1) < 0.05, `the block's roof at ${high}`);
  for (const c of colliders) assert.ok(c.maxY > c.minY && Object.values(c.obb).every(Number.isFinite));
});
