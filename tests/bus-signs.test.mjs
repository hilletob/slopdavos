import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SIGN, SCREEN, SERVICE, drawSign, drawScreen, dotPicture, textWidth, signName, signMaterial, signGeometry, doorGeometry, setDriverScreen, driverScreenMesh } from '../js/bus-signs.js';
import { AXLES, DISPLAY, WHEEL_RADIUS, FLEET_PLATES, buildCitaro, busPlates, frontZ, rearZ } from '../js/citaro.js';
import { stopName } from '../js/side-income.js';
import { VBD_DATA } from '../js/vbd-data.js';
import { GROUPS } from '../js/bus-schedule.js';
import { KINDS, MODELS, POST_PLATES, buildPostAuto, postPlates } from '../js/postauto.js';

const lit = (p, x0, x1, test) => { let n = 0; for (let y = 0; y < p.rows; y++) for (let x = x0; x < x1; x++) if (test(p.at(x, y))) n++; return n; };
const amber = (c) => c[0] === 255 && c[1] > 130 && c[1] < 160 && c[2] < 40, on = (c) => c.some((q) => q > 0);

test('the destinations as the buses in Davos write them', () => {
  const names = { 'Lenzerheide/Lai, Post': 'Lenzerheide', 'Davos Glaris, Bahnhof': 'Glaris', 'Davos Monstein, Dorf': 'Monstein', 'Susch, staziun': 'Susch', 'Filisur, Bahnhof': 'Filisur', 'Tiefencastel, Bahnhof': 'Tiefencastel',
    'Davos Dorf, Pischabahn': 'Pischabahn', 'Davos Wiesen, Kirche': 'Wiesen', 'Davos Glaris, Ortolfi': 'Glaris', 'Davos Laret, Landhaus': 'Laret', 'Davos Wolfgang (Bus)': 'Wolfgang', 'Davos Platz, Bahnhof': 'BahnhofPlatz', 'Davos Dorf, Bahnhof': 'BahnhofDorf',
    'Davos Dorf, Duchli': 'Duchli', 'Davos Dorf, Stilli': 'Stilli', 'Davos Platz, Spital': 'Spital', 'Davos Dischma, Dürrboden': 'Dürrboden', 'Davos Dischma, Teufi': 'Teufi', 'Davos Clavadel, Klinik': 'Clavadel', 'Sertig, Sand': 'Sertig' };
  for (const [to, name] of Object.entries(names)) assert.equal(signName(to), name);
  for (const v of VBD_DATA.variants) assert.ok(names[v.to], `${v.to}: a name of its own above`);
});

test('every destination of the lines in one line of letters 21 dots high, amber only, the number before it', () => {
  for (const v of VBD_DATA.variants) {
    const d = drawSign(v), at = `${v.ref} ${v.to}`;
    assert.equal(d.lines.length, 1, at);
    assert.ok(d.size[0] >= 2 && d.size[1] === 3, `${at}: size ${d.size}`);
    assert.ok(d.right <= SIGN.cols - 4, `${at}: up to column ${d.right}`);
    assert.equal(lit(d.picture, 0, SIGN.cols, (c) => on(c) && !amber(c)), 0, `${at}: amber on black, nothing else`);
    assert.ok(lit(d.picture, 0, d.left - 5, amber) > 100, `${at}: the number`);
    assert.equal(lit(d.picture, d.left - 5, d.left, on), 0, `${at}: a gap after it`);
  }
});

test('the small letters: lower than the capitals, their tails under the line, the umlauts with their dots', () => {
  const rows = (text) => { const p = dotPicture(60, 12), out = []; p.text(text, 1, 1, 1, [255, 0, 0]); for (let y = 0; y < p.rows; y++) { let n = 0; for (let x = 0; x < p.cols; x++) if (p.at(x, y)[0]) n++; if (n) out.push(y - 1); } return out; };
  assert.deepEqual(rows('B'), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(rows('a'), [2, 3, 4, 5, 6]);
  assert.deepEqual(rows('g').at(-1), 8);
  for (const c of 'äöü') assert.equal(rows(c)[0], 0, c);
  for (const c of 'abcdefghijklmnopqrstuvwxyzäöü') assert.ok(rows(c).length >= 5 && textWidth(c) <= 5, c);
  assert.ok(rows('é').length === 5 && rows('Ç').length === 7, 'other accents: the plain letter');
});

test('a name too long for one line stands in two, whole', () => {
  const d = drawSign({ ref: '301', to: 'Schatzalp Bergstation Restaurant' });
  assert.equal(d.lines.join(' '), 'Schatzalp Bergstation Restaurant');
  assert.equal(d.lines.length, 2);
  assert.ok(d.right < SIGN.cols);
});

test('off its line a bus shows Dienstfahrt, whole, in the middle, no number', () => {
  const d = drawSign(SERVICE);
  assert.deepEqual(d.lines, ['Dienstfahrt']);
  assert.equal(lit(d.picture, 0, d.left, on), 0);
  assert.ok(Math.abs(d.left - (SIGN.cols - d.right)) <= 6, `${d.left} dots free on the left, ${SIGN.cols - d.right} on the right`);
});

test('one material a line and destination, shared; its picture small', () => {
  const [a, b] = VBD_DATA.variants.filter((v) => v.ref === '301');
  assert.equal(signMaterial(a), signMaterial({ ...a, id: 'another' }));
  assert.notEqual(signMaterial(a), signMaterial(b));
  assert.equal(new Set(VBD_DATA.variants.map(signMaterial)).size, new Set(VBD_DATA.variants.map((v) => v.ref + signName(v.to))).size);
  assert.ok(SIGN.cols * SIGN.rows * 4 < 40000);
});

test('the signs lie on the skin of the bus: bowed with the windscreen, across the top of the rear pane, dots square', () => {
  const parts = { front: signGeometry({ rear: false }), rear: signGeometry({ front: false }) }, all = signGeometry();
  const points = (g, test) => { const p = g.attributes.position, out = []; for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)]; if (test(v)) out.push(v); } return out; };
  const span = (list, k) => Math.max(...list.map((v) => v[k])) - Math.min(...list.map((v) => v[k]));
  const front = points(parts.front, (v) => v[2] > 5), side = points(parts.front, (v) => v[2] < 5), rear = points(parts.rear, () => true);
  for (const [x, y, z] of front) assert.ok(Math.abs(z - frontZ(x, y) - 0.012) < 1e-6 && z < 6);
  for (const [x, y, z] of rear) assert.ok(Math.abs(z - rearZ(x, y) + 0.012) < 1e-6 && z < -5.8);
  for (const [list, k, w] of [[front, 0, DISPLAY.front.w], [side, 2, DISPLAY.side.w], [rear, 0, DISPLAY.rear.w]]) {
    assert.ok(Math.abs(span(list, k) - w) < 1e-6 && Math.abs(w / span(list, 1) - SIGN.cols / SIGN.rows) < 1e-3);
  }
  assert.ok(DISPLAY.rear.w > 1.45, 'across the rear, but for the number and the reflectors');
  assert.ok(side.every((v) => v[0] < -1.2), 'the side display on the doors\' side');
  assert.ok(front.some((v) => v[0] < -0.9) && front.some((v) => v[0] > 0.9));
  assert.equal(parts.front.attributes.position.count + parts.rear.attributes.position.count, all.attributes.position.count);
  // read from the left to the right by the one standing before it: u grows with +x at the front, with -x at the rear
  for (const [g, sign, test] of [[parts.front, 1, (z) => z > 5], [parts.rear, -1, () => true]]) {
    const p = g.attributes.position, uv = g.attributes.uv, x = {};
    for (let i = 0; i < p.count; i++) if (test(p.getZ(i))) x[uv.getX(i) < 0.01 ? 'l' : uv.getX(i) > 0.99 ? 'r' : 'm'] = p.getX(i);
    assert.ok((x.r - x.l) * sign > 1);
  }
  for (const g of [all, doorGeometry()]) assert.ok(g.attributes.position.array.every(Number.isFinite) && g.attributes.position.count % 3 === 0);
  assert.equal(doorGeometry({ doors: [0, 1] }).attributes.position.count + doorGeometry({ doors: [2] }).attributes.position.count, doorGeometry().attributes.position.count);
});

test('the Citaro: 12 m long on its axles, within its budget, sound; the articulated one\'s cars centred', () => {
  const { geometry, far, frontCar, rearCar } = buildCitaro();
  const tris = (g) => g.attributes.position.count / 3;
  assert.ok(tris(geometry) < 9000 && tris(frontCar.geometry) + tris(rearCar.geometry) < 12000, `${tris(geometry)}`);
  assert.ok(tris(far) < 600 && tris(frontCar.far) < 600 && tris(rearCar.far) < 600);
  for (const g of [geometry, far, frontCar.geometry, frontCar.far, rearCar.geometry, rearCar.far]) {
    for (const name of ['position', 'normal', 'bodyAt']) assert.ok(g.attributes[name].array.every(Number.isFinite), name);
    assert.ok(g.boundingBox.min.y > -0.01 && g.boundingBox.max.y < 3.2);
  }
  assert.ok(Math.abs(geometry.boundingBox.min.z + 6) < 0.01 && Math.abs(frontZ(0, 0.8) - 6) < 0.01);
  assert.ok(Math.abs(AXLES[0] - AXLES[1] - 5.9) < 0.05 && Math.abs(WHEEL_RADIUS - 0.477) < 0.01);
  for (const car of [frontCar, rearCar]) assert.ok(Math.abs(car.front - car.len / 2) < 1e-9);
  assert.ok(Math.abs(frontCar.geometry.boundingBox.min.z + frontCar.len / 2) < 0.05 && Math.abs(rearCar.geometry.boundingBox.max.z - rearCar.len / 2) < 0.05);
  assert.ok(Math.abs(rearCar.arm - (rearCar.len / 2 - (AXLES[1] + rearCar.shift))) < 1e-9, 'the axle where the wheels stand');
});

test('PostAuto\'s Setra and Crossway: twelve metres, their doors clear of the axles, the displays on their skin', () => {
  for (const kind of KINDS) {
    const m = MODELS[kind], { geometry, far } = buildPostAuto(kind);
    geometry.computeBoundingBox();
    assert.ok(Math.abs(geometry.boundingBox.min.z + 6) < 0.01 && Math.abs(m.frontZ(0, 0.8) - 6) < 0.01 && Math.abs(geometry.boundingBox.min.y) < 0.01, kind);
    assert.ok(geometry.attributes.position.count / 3 < 5000 && far.attributes.position.count / 3 < 500 && geometry.attributes.position.array.every(Number.isFinite));
    for (const d of m.doors) for (const axle of m.axles) assert.ok(Math.abs(d.z - axle) > d.half + 0.5, `${kind}: a door on a wheel`);
    const signs = signGeometry({ bus: m }), p = signs.attributes.position;
    for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; assert.ok(Math.min(Math.abs(z - m.frontZ(x, y)), Math.abs(z - m.rearZ(x, y)), Math.abs(Math.abs(x) - m.halfWidth(y))) < 0.02); }
    assert.ok(doorGeometry({ bus: m }).attributes.position.count > 100);
  }
});

test('each bus its own plate from Graubünden', () => {
  const plates = busPlates();
  assert.equal(new Set(plates.map((p) => p.number)).size, FLEET_PLATES);
  assert.ok(plates.every((p) => p.canton === 'GR' && /^\d{5}$/.test(p.number)));
  assert.ok(GROUPS.art.buses + GROUPS.solo.buses <= FLEET_PLATES, 'as many as there are buses');
  const post = postPlates();
  assert.equal(new Set([...post, ...plates].map((p) => p.number)).size, FLEET_PLATES + POST_PLATES);
  assert.equal(KINDS.reduce((n, kind) => n + GROUPS[kind].buses, 0), POST_PLATES);
});

test('the driver\'s screen: every stop\'s name of the lines fits; nothing while no line is driven', () => {
  for (const v of VBD_DATA.variants) for (const st of v.stops) assert.ok(textWidth(stopName(st.name).toUpperCase()) <= SCREEN.cols - 4, st.name);
  const show = (s) => drawScreen(dotPicture(SCREEN.cols, SCREEN.rows), s), line = { ref: '301', colour: '#356296', to: 'Davos Glaris, Ortolfi', state: 'Nächster Halt', stop: 'Postplatz', distance: '320 m', rest: '+9' };
  const bright = (p) => lit(p, 0, p.cols, (c) => Math.max(...c) > 90);
  assert.equal(bright(show(null)), 0);
  assert.ok(bright(show(line)) > 500);
  setDriverScreen(line);
  const a = driverScreenMesh(0.2), b = driverScreenMesh(0.2);
  assert.equal(a.material, b.material, 'the same picture in every bus');
  setDriverScreen(null);
});
