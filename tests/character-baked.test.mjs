// The new figure in what is baked or drawn many times over (js/character/baked.js): frozen in a pose, as the body of a
// DressedCrowd, and put in place of the simple bodies once the library is there.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// (the library as the page fetches it, its pictures left out)
globalThis.fetch = async (u) => { const p = new URL(u); return String(p).endsWith('.gz') ? new Response(fs.readFileSync(p)) : { ok: true, blob: async () => ({}) }; };
globalThis.createImageBitmap = async () => ({ width: 2048, height: 1024 });
globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return { drawImage() {}, getImageData: (x, y, w, h) => ({ data: new Uint8Array(w * h * 4) }) }; } };

const { OUTFITS, POSES, bakeFigure } = await import('../js/mission-people.js');
await import('../js/event-crowd.js');
const { riderKit } = await import('../js/lift-chairs.js'), { towedKit } = await import('../js/lift-tows.js'), { carKit } = await import('../js/funicular-cars.js');
const { bodies, coarse, crowdBody } = await import('../js/character/baked.js'), { peopleReady } = await import('../js/character/in-game.js');
const { SLOT, buildPerson } = await import('../js/character/body.js'), { person } = await import('../js/character/spec.js');

const before = { bodies: bodies(), figure: bakeFigure('evWinter', POSES.stand), rider: riderKit().geometry(), towed: towedKit(1).geometry(), car: carKit('schatzalp', true).geometry() };
const counts = Object.fromEntries(['rider', 'towed', 'car'].map((k) => [k, before[k].index.count]));
const lib = await peopleReady();
await new Promise((r) => { setTimeout(r, 1500); });

const heights = (f) => { let a = Infinity, b = -Infinity; for (let i = 1; i < f.position.length; i += 3) { a = Math.min(a, f.position[i]); b = Math.max(b, f.position[i]); } return [a, b]; };

test('without the library the simple bodies stay, with it their geometry is filled again in place', () => {
  assert.equal(before.bodies, null);
  assert.equal(bodies(), lib);
  assert.ok(before.figure.count > 0);
  for (const k of ['rider', 'towed', 'car']) {
    const g = before[k];
    assert.notEqual(g.index.count, counts[k], `${k} has the new bodies`);
    assert.ok(g.index.array.every((i) => i < g.attributes.position.count), `${k}: whole`);
    assert.ok(g.attributes.position.array.every(Number.isFinite), `${k}: finite`);
  }
});

test('bakeFigure keeps what it gave: corners with normals, a role and a side each', () => {
  for (const name of ['evWinter', 'evCoat', 'evBadgePack', 'evSummer', 'fan', 'rider']) for (const woman of [false, true]) {
    const f = bakeFigure(name, POSES.stand, { woman }), [low, high] = heights(f);
    assert.equal(f.count % 3, 0);
    for (const [k, size] of [['position', 3], ['normal', 3], ['role', 1], ['side', 1], ['along', 1]]) assert.equal(f[k].length, f.count * size, `${name} ${k}`);
    assert.ok(Array.from(f.role).every((r) => Number.isInteger(r) && r >= 0 && r <= 6), `${name}: roles`);
    assert.ok(low > -0.15 && low < 0.1 && high > 1.5 && high < 2.1, `${name} stands: ${low} ${high}`);
    // (dressed: a top, legs and shoes)
    for (const [role, what] of [[0, 'top'], [1, 'trousers'], [4, 'shoes']]) assert.ok(Array.from(f.role).filter((r) => r === role).length > 60, `${name} wears ${what}`);
    assert.ok(f.count / 3 < 2600, `${name}: ${f.count / 3} triangles`);
  }
});

test('a far figure is drawn with fewer triangles in the same outline', () => {
  const f = bakeFigure('rider', POSES.stand), g = coarse(f, 0.08), a = heights(f), b = heights(g);
  assert.ok(g.count < f.count * 0.6 && g.count > 300);
  assert.ok(Math.abs(a[0] - b[0]) < 0.08 && Math.abs(a[1] - b[1]) < 0.08);
  assert.equal(g.position.length, g.count * 3);
  assert.equal(g.role.length, g.count);
});

test('the body of a DressedCrowd: seven attributes, the legs for skis and for a board, whole and dressed', () => {
  for (const name of ['rider', 'evWinter', 'evSummer', 'fan']) for (const female of [false, true]) {
    const { geometry: g } = crowdBody(lib, name, OUTFITS[name], { female }), n = g.attributes.position.count, on = new Set(), slots = new Set();
    assert.ok(Object.keys(g.attributes).length <= 7, 'an instance attribute has its buffer too: eight at most');
    for (const a of Object.values(g.attributes)) assert.equal(a.count, n);
    for (const i of g.index.array) { assert.ok(i < n); on.add(g.attributes.kit.getW(i) % 8); slots.add(g.attributes.tag.getZ(i)); }
    assert.ok([...slots].some((s) => s >= SLOT.TOP && s < SLOT.BOTTOM) && [...slots].some((s) => s >= SLOT.BOTTOM && s < SLOT.SHOES) && slots.has(SLOT.SHOES), `${name} is dressed`);
    if (name === 'rider') for (const k of [1, 2, 3, 6]) assert.ok(on.has(k), `rider: ${k}`);
    assert.ok(g.index.count / 3 < 12000, `${name}: ${g.index.count / 3} triangles`);
  }
});

test('what goes from the vertex to the fragment is packed: a pipeline hands on sixteen values, fog, shadow and lamps need theirs', () => {
  const text = fs.readFileSync(new URL('../js/character/baked.js', import.meta.url), 'utf8');
  assert.ok((text.match(/\bflat\(/g) || []).length <= 3 && (text.match(/varying\(/g) || []).length === 1);
});

test('the phone draws flat copies (js/gpu-memory.js): not of a face that moves, nor of what is filled once more', async () => {
  const { flattenDraws } = await import('../js/gpu-memory.js');
  const drawn = [], renderer = { renderObject: (object, scene, camera, geometry) => { drawn.push(geometry); } };
  flattenDraws(renderer);
  const draw = (geometry) => { const o = { geometry }; renderer.renderObject(o, null, null, geometry); return o.geometry; };
  for (const level of [0, 1]) { const { geometry } = buildPerson(lib, person({}), level); assert.equal(draw(geometry), geometry, `level ${level}`); }
  const { geometry: far } = buildPerson(lib, person({}), 3);
  assert.notEqual(draw(far), far, 'a face that is only painted is as good flat');
  const g = buildPerson(lib, person({}), 3).geometry; g.userData.unfinished = true;
  assert.equal(draw(g), g); delete g.userData.unfinished;
  assert.notEqual(draw(g), g, 'flat once it is finished');
});
