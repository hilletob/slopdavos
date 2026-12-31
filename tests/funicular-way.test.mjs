// What stands under the funiculars' rails (js/funicular-way.js): closed bodies whose faces look outwards. They were wound the
// other way round, so that one looked into the arches' piers from outside and saw their far walls.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { BERGBAHNEN } from '../js/bergbahnen-data.js';
import { funicularTrack } from '../js/funicular-track.js';

const context = new Proxy({}, { get: (t, k) => t[k] ?? (() => context), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => context }) };
const { buildFunicularWay } = await import('../js/funicular-way.js');
const { polyline } = await import('../js/lift-track.js');

for (const f of BERGBAHNEN.funiculars) {
  test(`${f.label}: the faces under the track look away from its middle`, () => {
    const steel = /Schatzalp/.test(f.name), path = polyline(funicularTrack(f)[0]), paths = [path, path], group = new THREE.Group();
    buildFunicularWay(group, [{ f, paths, steel }]);
    const raw = group.getObjectByName('Funicular substructure').geometry, geometry = raw.index ? raw.toNonIndexed() : raw;
    const pos = geometry.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const line = path.pts;
    let out = 0, inwards = 0;
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
      const n = b.clone().sub(a).cross(c.clone().sub(a)), area = n.length() / 2; if (area < 0.02) continue;
      n.normalize(); if (Math.abs(n.y) > 0.3) continue; // (the upright flanks: which side of the track they are on decides)
      const m = a.clone().add(b).add(c).divideScalar(3);
      let best = Infinity, across = 0, looks = 0; // (against the stretch of the track nearest to it)
      for (let j = 1; j < line.length; j++) {
        const q = line[j - 1], dx = line[j].x - q.x, dz = line[j].z - q.z, l = Math.hypot(dx, dz); if (l < 1e-6) continue;
        const t = Math.max(0, Math.min(1, ((m.x - q.x) * dx + (m.z - q.z) * dz) / (l * l))), d = Math.hypot(m.x - q.x - dx * t, m.z - q.z - dz * t);
        if (d < best) { best = d; across = ((m.x - q.x) * -dz + (m.z - q.z) * dx) / l; looks = (n.x * -dz + n.z * dx) / l; }
      }
      if (Math.abs(across) < 0.5 || Math.abs(looks) < 0.9) continue; // (the flanks only)
      if (Math.sign(across) === Math.sign(looks)) out += area; else inwards += area;
    }
    assert.ok(out > 100, `${out.toFixed(0)} m² of flanks`);
    assert.ok(inwards < out * 0.02, `${inwards.toFixed(0)} m² of ${out.toFixed(0)} look inwards`);
  });
}
