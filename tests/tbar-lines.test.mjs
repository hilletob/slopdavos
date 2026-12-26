import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// The T-bars' ropes and towers (js/lift-lines.js) over the snow, the towers where the aerial picture has them (js/lift-towers-data.js)
const context = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : /Gradient/.test(String(k)) ? () => ({ addColorStop() {} }) : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {}), set: () => true });

test('no bar drags in the snow, and every tower stands where it does in Davos, on the ground', async (t) => {
  globalThis.document = { createElement: () => ({ getContext: () => context, style: {} }), addEventListener() {} };
  t.after(() => { delete globalThis.document; });
  const [{ buildBergbahnen }, { LIFT_CONTROLS }, { BERGBAHNEN }, { LIFT_TOWERS }, { TBAR_REST }, { groundHeight }, { snowLift }] = await Promise.all(['bergbahnen', 'lift-lines', 'bergbahnen-data', 'lift-towers-data', 'lift-chairs', 'terrain', 'snow-surface'].map((m) => import(`../js/${m}.js`)));
  buildBergbahnen(new THREE.Scene());
  const o = {};
  let lines = 0;
  for (const r of BERGBAHNEN.ropeways.filter((q) => q.kind === 't-bar')) {
    const c = LIFT_CONTROLS.get(r.id), name = r.name || r.id;
    lines++;
    for (let s = 0; s < c.loopLen; s += 1.5) { c.where(s, o); const h = o.y - groundHeight(o.x, o.z) - snowLift(o.x, o.z); assert.ok(h > TBAR_REST + 0.2, `${name}: the rope ${h.toFixed(2)} m over the snow at ${Math.round(s)} m`); }
    const towers = c.nodes.filter((n) => n.kind === 'pylon'), known = LIFT_TOWERS[r.id];
    if (known) assert.equal(towers.length, known.length, name);
    for (const n of towers) { const h = n.y - groundHeight(n.x, n.z); assert.ok(h > 5 && h < 12, `${name}: a tower of ${h.toFixed(1)} m`); }
  }
  assert.ok(lines >= 12);
});
