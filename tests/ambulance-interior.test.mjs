import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import { INTERIOR, SEATED, ambulanceCab, buildInterior, cutHole, doorLining, stripLight } from '../js/ambulance-interior.js';
import { LAMP, Sculpt, faceFrame } from '../js/cockpit.js';
import { AMBULANCE_COCKPIT } from '../js/cockpit-specs.js';
import { painted } from '../js/missions-props.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const inside = buildInterior(Sculpt), [upper, lower, panes, windows] = inside.group.children;
/** The triangles of a mesh, each [min x, max x, min y, max y, min z, max z] */
function boxes(mesh) {
  const p = mesh.geometry.attributes.position.array, out = [];
  for (let i = 0; i < p.length; i += 9) { const r = []; for (let c = 0; c < 3; c++) { const v = [p[i + c], p[i + 3 + c], p[i + 6 + c]]; r.push(Math.min(...v), Math.max(...v)); } out.push(r); }
  return out;
}
const all = [...boxes(upper), ...boxes(lower)];
const hits = ([x0, x1, y0, y1, z0, z1]) => all.filter((t) => t[1] > x0 && t[0] < x1 && t[3] > y0 && t[2] < y1 && t[5] > z0 && t[4] < z1);

test('the compartment: two meshes on one material and the panes, under 6000 triangles, all of it inside the box', () => {
  const { triangles } = inside;
  assert.ok(triangles.upper + triangles.lower + triangles.glass < 6000, JSON.stringify(triangles));
  assert.equal(upper.material, lower.material);
  assert.equal(panes.material, windows.material);
  assert.equal(inside.group.children.length, 4);
  for (const m of [upper, lower]) {
    const n = m.geometry.attributes.position.count;
    assert.equal(n % 3, 0);
    for (const name of ['color', 'lamp']) { assert.equal(m.geometry.attributes[name].count, n); assert.ok(m.geometry.attributes[name].array.every(Number.isFinite)); }
    assert.ok(m.castShadow === false);
  }
  // (the body: 1.07 m to either side, 2.72 m high, its tail at -3.1; the cab's rear wall at 0.9)
  for (const t of all) assert.ok(t[0] > -1.071 && t[1] < 1.071 && t[2] >= 0.59 && t[3] < 2.7 && t[4] > -3.1 && t[5] < 0.905, String(t));
  // what a side window shows stands in the upper mesh
  for (const t of boxes(lower)) assert.ok(t[3] < 1.95, 'the lower one: nothing over the seats\' backs');
});

test('nothing stands in the stretcher\'s way, the crew\'s heads are under the ceiling, the seat is beside the patient', () => {
  const I = INTERIOR, K = I.deck;
  // the stretcher with the patient, on its way from its rails out through the doors
  assert.deepEqual(hits([K.x - 0.33, K.x + 0.33, K.top + 0.03, 2.1, -3.09, K.z1]), []);
  assert.deepEqual(hits([K.x - 0.33, K.x + 0.33, K.top + 0.07, 2.1, K.z1, -0.7]), [], 'over the stop at the rails\' end');
  // someone walking at its head end, and past it to the seat
  assert.deepEqual(hits([K.x - 0.25, K.x + 0.25, K.top + 0.07, 2.5, -3.09, 0.1]), []);
  assert.deepEqual(hits([I.aisle - 0.16, I.aisle + 0.16, 1.2, 2.5, -2.95, -0.1]), []);
  assert.ok(I.ceiling - K.top > 1.86 && I.door.y1 - I.floor > 1.8, 'a head\'s room');
  assert.ok(K.x + 0.33 < I.door.half && K.x - 0.33 > -I.door.half, 'through the doorway');
  assert.ok(K.x - 0.33 - I.aisle > 0.2, 'room to walk past');
  // the seat: the cushion under the pelvis, the seated one's knees clear of the stretcher, beside the patient's chest
  assert.ok(Math.abs(I.floor + SEATED.hip[1] - I.seat.y) < 0.14);
  assert.ok(I.seat.x + 0.45 < K.x - 0.3);
  assert.ok(I.seat.z > I.bed && I.seat.z < I.bed + 1.1);
  // the mission moves the people and the stretcher by these measures
  const rt = read('js/missions-ambulance.js');
  assert.match(rt, /RISE = INTERIOR\.deck\.top/);
  assert.match(rt, /at\(INTERIOR\.bed, X\)/);
});

test('its light: a table under the strips bright, the floor less, no corner black', () => {
  const at = (p, n) => stripLight(...p, ...n);
  assert.ok(at([0, 1.1, -1.2], [0, 1, 0]) > at([0, 0.7, -1.2], [0, 1, 0]));
  assert.ok(at([0, 0.7, -1.2], [0, 1, 0]) > at([0, 0.7, -3], [0, 1, 0]));
  assert.ok(at([0, 0.7, -3], [0, -1, 0]) > 0.2);
});

test('only what the camera can see is drawn', () => {
  const vehicle = new THREE.Group(), camera = new THREE.PerspectiveCamera();
  const see = (from, to, o) => { camera.position.set(...from); camera.lookAt(...to); camera.updateMatrixWorld(true); vehicle.updateMatrixWorld(true); const s = { ...inside.view(vehicle, camera, o) }; return { ...s, upper: upper.visible, lower: lower.visible }; };
  for (let i = 0; i < 4; i++) see([0, 3, -10], [0, 1, 0]); // (the first frames, for the shaders)
  const shut = see([0, 3, -10], [0, 1, 0]);
  assert.deepEqual(shut, { all: false, people: false, upper: false, lower: false }, 'the chase camera behind the closed doors');
  assert.deepEqual(see([0, 3, -10], [0, 1, 0], { doors: 0.5 }), { all: true, people: true, upper: true, lower: true }, 'the doors open');
  assert.equal(see([0, 2, 9], [0, 1, 0], { doors: 1 }).all, false, 'from ahead not through them');
  assert.deepEqual(see([9, 2, 0], [0, 1, 0]), { all: false, people: true, upper: true, lower: false }, 'a side window');
  assert.equal(see([40, 2, 0], [0, 1, 0]).upper, false, 'from far off the pane is solid');
  assert.equal(see([0.5, 1.8, 1.2], [0.5, 1.7, 9], { cab: true }).all, false, 'the driver looking ahead');
  assert.equal(see([0.5, 1.8, 1.2], [-0.2, 1.7, -3], { cab: true }).all, true, 'and over the shoulder');
});

test('a hole cut in sheet metal: its area gone, nothing left inside it, the attributes kept', () => {
  const g = new THREE.PlaneGeometry(4, 2, 3, 2), rect = [-0.7, 0.5, -0.4, 0.6];
  g.setAttribute('partId', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(2), 1));
  const cut = cutHole(g, 0, 1, rect, () => true), p = cut.attributes.position, idx = cut.index.array;
  let area = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, idx[t + k]));
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    assert.ok(n.z > -1e-9, 'the winding');
    area += n.z / 2;
    const x = (a.x + b.x + c.x) / 3, y = (a.y + b.y + c.y) / 3;
    assert.ok(!(x > rect[0] && x < rect[1] && y > rect[2] && y < rect[3]), 'nothing in the hole');
  }
  assert.ok(Math.abs(area - (8 - 1.2 * 1)) < 1e-5, `area ${area}`);
  assert.ok(cut.attributes.partId.array.every((v) => v === 2));
  assert.equal(cut.attributes.uv.count, p.count);
  assert.equal(cutHole(g, 0, 1, rect, () => false).index.count, g.index.count, 'only where it may');
});

test('the doors\' inner side: on the leaf, the strip over the gap on the left one alone', () => {
  const box = (w, h, l, hex, x, y, z) => painted(new THREE.BoxGeometry(w, h, l), hex).translate(x, y, z);
  const tube = (a, b, r, hex) => painted(new THREE.BoxGeometry(r, r, r), hex).translate(...a);
  const [left, right] = [1, -1].map((s) => doorLining(s, 0.78, 1.8, { box, tube }));
  assert.equal(left.length, right.length + 1);
  for (const [s, list] of [[1, left], [-1, right]]) for (const g of list) {
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    assert.ok(max.z < 0.13 && min.z > 0.015, 'on its inner face');
    assert.ok(s > 0 ? max.x < 0.02 && min.x > -0.85 : min.x > -0.02 && max.x < 0.8);
  }
});

test('the cab: the panel\'s lamps light with the blue light, the call\'s screen; the window to the back at the wall\'s own place', () => {
  globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : t[k] ?? (() => {})), set: (t, k, v) => { t[k] = v; return true; } }) }) };
  const S = new Sculpt(), parts = [], c = AMBULANCE_COCKPIT;
  assert.ok(c.extras.includes('ambulance') && c.extras.includes('blue'));
  ambulanceCab(S, c, { LAMP, faceFrame }, parts);
  assert.ok(S.lamp.filter((l) => l === LAMP.BEACON).length > 60);
  assert.ok(S.count / 3 < 1800, `${S.count / 3} triangles`);
  assert.equal(parts.length, 2);
  assert.equal(parts[1].mesh.name, 'CallScreen');
  assert.ok(parts[0].place(1.6).scale === 1 && parts[0].place(0.5).scale < 1, 'on a phone held upright in the pod');
  // (js/cockpit.js buildCabin: the wall's opening)
  const H = INTERIOR.hatch, y0 = c.belt + 0.22, y1 = c.roof - 0.16;
  assert.ok(Math.abs(H.y0 - y0) < 0.03 && Math.abs(H.y1 - y1) < 0.03, `${y0} ${y1}`);
  assert.ok(H.half <= 0.46);
});
