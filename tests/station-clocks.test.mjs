import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';

test('the station clocks: the hands clockwise for whoever stands before either dial, the red one waiting at the top', async () => {
  const doc = globalThis.document, g = new Proxy({}, { get: (t, k) => (typeof k === 'string' ? (t[k] ??= () => {}) : undefined), set: () => true });
  globalThis.document = { createElement: () => ({ getContext: () => g, width: 0, height: 0 }) };
  try {
    const { buildStationClocks, clockAngles } = await import('../js/station-clocks.js');
    const [h, m, s] = clockAngles(15 * 60 + 30.9, 29.25), near = (a, b) => Math.abs(a - b) < 1e-6;
    assert.ok(near(m, Math.PI) && near(s, Math.PI) && Math.abs(h - (3.5 / 12) * Math.PI * 2) < 0.02);
    assert.ok(near(clockAngles(0, 59)[2], Math.PI * 2) && near(clockAngles(0, 60)[2], 0), 'it waits at the top from 58.5 s on');
    const root = new THREE.Group();
    buildStationClocks(root, [{ at: [10, 5, 20], along: [0.6, 0.8], top: 5.8 }]).setTime(180, 0);
    const G = root.children.find((o) => o.name.endsWith('hands')).geometry.attributes;
    for (let i = 0; i < G.position.count; i++) {
      const n = new THREE.Vector3().fromBufferAttribute(G.normal, i), r = new THREE.Vector3().fromBufferAttribute(G.aRight, i);
      // looking against the normal with the head up, the right hand is up × normal
      assert.ok(new THREE.Vector3(0, 1, 0).cross(n).distanceTo(r) < 1e-6);
    }
    for (const o of root.children) for (const v of o.geometry.attributes.position.array) assert.ok(Number.isFinite(v));
    // the cases' and the dials' faces look the way their normals say
    for (const o of root.children.filter((c) => !c.name.endsWith('hands'))) {
      const { position: P, normal: N } = o.geometry.attributes, v = (A, i) => new THREE.Vector3().fromBufferAttribute(A, i);
      for (let i = 0; i < P.count; i += 3) { const a = v(P, i), c = v(P, i + 1).sub(a).cross(v(P, i + 2).sub(a)); assert.ok(c.dot(v(N, i)) > 0, `${o.name} ${i / 3}`); }
    }
  } finally { globalThis.document = doc; }
});
