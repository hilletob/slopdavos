import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SIGN, SCREEN, SERVICE, drawSign, drawScreen, dotPicture, textWidth, signLines, signMaterial, signGeometry, hazardGeometry, doorGeometry, setDriverScreen, driverScreenMesh } from '../js/bus-signs.js';
import { stopName } from '../js/side-income.js';
import { VBD_DATA } from '../js/vbd-data.js';

const lit = (p, x0, x1, test) => { let n = 0; for (let y = 0; y < p.rows; y++) for (let x = x0; x < x1; x++) if (test(p.at(x, y))) n++; return n; };
const amber = (c) => c[0] === 255 && c[1] > 140 && c[1] < 170 && c[2] < 40;

test('every destination of the lines fits its sign whole, in letters 14 dots high or more', () => {
  for (const v of VBD_DATA.variants) {
    const d = drawSign(v);
    assert.ok(d.size >= 2, `${v.ref} ${v.to}: size ${d.size}`);
    assert.ok(d.right <= SIGN.cols - 2, `${v.ref} ${v.to}: up to column ${d.right}`);
    assert.ok(d.lines.length >= 1 && d.lines.length <= 2 && d.lines.every((l) => l && !/Davos|Bus/.test(l)), d.lines.join('|'));
    // the number stands on its field at the left and again in the rear's columns; the destination in amber between
    const field = d.picture.at(2, 2);
    assert.ok(Math.max(...field) > 120, 'the field is lit');
    assert.deepEqual(d.picture.at(SIGN.cols + 4, 2), field, 'the same at the rear');
    assert.ok(lit(d.picture, 0, SIGN.cols, amber) > 300);
    assert.equal(lit(d.picture, SIGN.cols, d.picture.cols, amber), 0, 'no destination at the rear');
    assert.equal(lit(d.picture, SIGN.cols - 1, SIGN.cols + 2, (c) => c.some((q) => q > 0)), 0, 'dark between the two pictures');
  }
  assert.deepEqual(signLines('Davos Glaris, Ortolfi'), ['Glaris', 'Ortolfi']);
  assert.deepEqual(signLines('Davos Wolfgang (Bus)'), ['Wolfgang']);
  assert.deepEqual(signLines('Sertig, Sand'), ['Sertig', 'Sand']);
});

test('the field in the line\'s hue, the number readable on it; white on dark, dark on the white of the 312', () => {
  const hue = (ref) => drawSign(VBD_DATA.variants.find((v) => v.ref === ref)).picture.at(2, 2);
  assert.ok(hue('301')[2] > hue('301')[0] * 2, '301 blue');
  assert.ok(hue('303')[0] > hue('303')[1] * 2, '303 red');
  assert.ok(hue('313')[1] > hue('313')[0] * 2, '313 green');
  assert.ok(hue('312').every((c) => c > 180), '312 white');
  const p = drawSign(VBD_DATA.variants.find((v) => v.ref === '312')).picture;
  assert.ok(lit(p, 2, 60, (c) => c.every((q) => q === 0)) > 200, 'its figures dark');
});

test('off its line a bus shows Dienstfahrt, whole, in the middle, no number front or rear', () => {
  const d = drawSign(SERVICE);
  assert.equal(SERVICE.to, 'Dienstfahrt');
  assert.ok(d.size >= 2 && d.right < SIGN.cols - 2);
  let left = 0;
  while (!lit(d.picture, left, left + 1, amber)) left++;
  assert.ok(Math.abs(left - (SIGN.cols - 1 - d.right)) <= 6, `${left} dots free on the left, ${SIGN.cols - 1 - d.right} on the right`);
  assert.equal(lit(d.picture, SIGN.cols, d.picture.cols, (c) => c.some((q) => q > 0)), 0);
});

test('one material a line and destination, shared; its picture small', () => {
  const [a, b] = VBD_DATA.variants.filter((v) => v.ref === '301');
  assert.equal(signMaterial(a), signMaterial({ ...a, id: 'another' }));
  assert.notEqual(signMaterial(a), signMaterial(b));
  assert.equal(new Set(VBD_DATA.variants.map(signMaterial)).size, new Set(VBD_DATA.variants.map((v) => v.ref + signLines(v.to))).size);
  assert.ok((SIGN.cols + SIGN.rear) * SIGN.rows * 4 < 40000);
});

test('the signs lie on the bus: the front one in the tilt of the windscreen under the roof\'s edge, square dots, flat pieces', () => {
  const box = (g) => { g.computeBoundingBox(); return g.boundingBox; };
  const all = signGeometry(), b = box(all);
  assert.equal(all.index, null);
  assert.ok(b.max.z < 5.82 && b.max.z > 5.79, 'at the windscreen\'s face, not before it');
  assert.ok(b.min.z > -6 && b.min.x > -1.26);
  assert.ok(b.max.y < 2.9, 'under the roof\'s edge');
  // the front's quad comes first: its width to its height as the dots'
  const p = all.attributes.position.array, w = Math.abs(p[3] - p[0]), h = Math.hypot(p[7] - p[4], p[8] - p[5]);
  assert.ok(Math.abs(w / h - SIGN.cols / SIGN.rows) < 0.02, `${w} x ${h}`);
  assert.ok(w > 1.9 && w < 2.1, 'across the front');
  assert.ok(all.attributes.normal.array[1] > 0.15, 'leaning back with the glass');
  const front = signGeometry({ rear: false, shift: -0.6 }), rear = signGeometry({ front: false, shift: 2.5 });
  assert.ok(box(front).max.z < b.max.z - 0.5 && box(rear).max.z < -3);
  assert.equal(front.attributes.position.count + rear.attributes.position.count, all.attributes.position.count);
  for (const g of [all, hazardGeometry(), doorGeometry()]) assert.ok(g.attributes.position.array.every(Number.isFinite) && g.attributes.position.count % 3 === 0);
});

test('the driver\'s screen: every stop\'s name of the lines fits; nothing while no line is driven', () => {
  for (const v of VBD_DATA.variants) for (const st of v.stops) assert.ok(textWidth(stopName(st.name)) <= SCREEN.cols - 4, `${st.name}: ${textWidth(stopName(st.name))} dots`);
  const show = (s) => drawScreen(dotPicture(SCREEN.cols, SCREEN.rows), s), line = { ref: '301', colour: '#356296', to: 'Davos Glaris, Ortolfi', state: 'Nächster Halt', stop: 'Postplatz', distance: '320 m', rest: '+9' };
  const bright = (p) => lit(p, 0, p.cols, (c) => Math.max(...c) > 90);
  assert.equal(bright(show(null)), 0);
  assert.ok(bright(show(line)) > 500);
  setDriverScreen(line);
  const a = driverScreenMesh(0.2), b = driverScreenMesh(0.2);
  assert.equal(a.material, b.material, 'the same picture in every bus');
  setDriverScreen(null);
});

test('the front of the bus is one black pane from pillar to pillar, with the display behind it', () => {
  const source = readFileSync(new URL('../js/vbd.js', import.meta.url), 'utf8');
  assert.match(source, /const screen = is\(2\)\.mul\(smoothstep\(0\.55, 0\.65, normalGeometry\.z\)\)/);
  assert.match(source, /signMaterial\(b\.service \? SERVICE : b\.route\)/);
});
