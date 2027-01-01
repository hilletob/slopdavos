import assert from 'node:assert/strict';
import test from 'node:test';
import { detectProfile, pixelRatioNow, QUALITY, QUALITY_PROFILES, setLevel, ULTRA } from '../js/quality.js';

const env = ({ ua = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/141.0', touch = 0, memory, search = '', coarse = false, fine = true, screen = [1512, 982] } = {}) => ({
  navigator: { userAgent: ua, maxTouchPoints: touch, ...(memory !== undefined ? { deviceMemory: memory } : {}) },
  location: { search },
  screen: { width: screen[0], height: screen[1] },
  matchMedia: (q) => ({ matches: q === '(pointer: coarse)' ? coarse : q === '(any-pointer: fine)' ? fine : false })
});

test('the device profile: phones, tablets and small-memory devices get the mobile one', () => {
  assert.equal(detectProfile(env()).name, 'desktop');
  assert.equal(detectProfile(env({ ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1' })).name, 'mobile');
  // iPadOS asks for the desktop site but has a touch screen
  assert.equal(detectProfile(env({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.5 Safari/605.1.15', touch: 5 })).name, 'mobile');
  assert.equal(detectProfile(env({ ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/141.0 Mobile' })).name, 'mobile');
  assert.equal(detectProfile(env({ memory: 4 })).name, 'mobile');
  assert.equal(detectProfile(env({ memory: 8 })).name, 'desktop');
  assert.equal(detectProfile(env({ coarse: true, fine: false, screen: [800, 1280] })).name, 'mobile');
  assert.equal(detectProfile(env({ coarse: true, fine: true, screen: [1366, 768] })).name, 'desktop', 'a touch laptop with a trackpad');
});

test('?quality=mobile|desktop overrides the detection', () => {
  assert.equal(detectProfile(env({ search: '?quality=mobile' })).name, 'mobile');
  const iPhone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
  assert.equal(detectProfile(env({ ua: iPhone, search: '?quality=desktop' })).name, 'desktop');
  assert.equal(detectProfile(env({ ua: iPhone, search: '?quality=best' })).name, 'mobile', 'unknown values are ignored');
  assert.equal(detectProfile(env({ search: '?quality=ultra' })).name, 'desktop', 'Ultra is laid over the desktop profile');
});

test('the mobile profile never loads the high-resolution data and draws less', () => {
  const { desktop, mobile } = QUALITY_PROFILES;
  assert.deepEqual(Object.keys(mobile).sort(), Object.keys(desktop).sort(), 'both profiles set every setting');
  assert.equal(mobile.hires, false);
  assert.equal(mobile.sharpRoofs, false);
  assert.equal(mobile.ssr, false);
  assert.equal(mobile.shadows, false, 'no sun shadow maps (a render object and shader state per caster and cascade)');
  assert.ok(mobile.shadowMapSize > 0 && mobile.shadowMapSize <= 1024, '(small ones when switched back on)');
  for (const k of ['cars', 'bikes', 'pedestrians', 'skiers', 'crossCountrySkiers', 'treeShare', 'treeDistance', 'orthoFullNear', 'atlasScale']) {
    assert.ok(mobile[k] < desktop[k], `${k}: fewer / smaller on mobile`);
  }
});

test('the mobile profile is the lite one: compact vertices, a short precompile, small atlases and light lists', () => {
  const { desktop, mobile } = QUALITY_PROFILES;
  assert.equal(mobile.compactGeometry, true, 'indexed ground layers with 8-bit normals (js/gpu-memory.js)');
  assert.equal(desktop.compactGeometry, false, 'the desktop keeps its geometry as built');
  assert.equal(mobile.precompileAll, false, 'only the start view compiles: frustum culling off uploaded the whole valley');
  assert.equal(desktop.precompileAll, true);
  assert.equal(mobile.surroundingsFull, false);
  assert.ok(mobile.atlasScale <= 0.25);
  assert.ok(mobile.treeAtlas <= 512 && mobile.facadeAtlas <= 512);
  assert.ok(mobile.treeShare <= 0.25);
  const [lights, tile, slices, perCluster] = mobile.clusterLights;
  const [dLights, dTile, dSlices, dPerCluster] = desktop.clusterLights;
  assert.deepEqual(desktop.clusterLights, [256, 32, 28, 48], 'the desktop lighting as before');
  assert.ok(lights < dLights && tile >= dTile && slices < dSlices && perCluster < dPerCluster);
});

test('the WebGL 2 fallback tightens the mobile profile further, never the desktop one', async () => {
  const { QUALITY, setBackend } = await import('../js/quality.js');
  const saved = { ...QUALITY };
  try {
    Object.assign(QUALITY, QUALITY_PROFILES.mobile);
    setBackend(false);
    assert.equal(QUALITY.backend, 'WebGL 2');
    assert.ok(QUALITY.treeShare < QUALITY_PROFILES.mobile.treeShare);
    assert.ok(QUALITY.orthoFullNear < QUALITY_PROFILES.mobile.orthoFullNear);
    Object.assign(QUALITY, QUALITY_PROFILES.desktop);
    setBackend(false);
    for (const k of ['treeShare', 'orthoFullNear', 'shadows', 'bloomScale']) assert.equal(QUALITY[k], QUALITY_PROFILES.desktop[k], k);
  } finally {
    for (const k of Object.keys(QUALITY)) delete QUALITY[k];
    Object.assign(QUALITY, saved);
  }
});

test('every profile streams the house groups: the phone the next streets, the headset a little more, the desktop farthest', () => {
  const { desktop, mobile, quest } = QUALITY_PROFILES;
  assert.equal(mobile.residentialDetailRadius, 150, 'the phone keeps the radius it was tuned with');
  assert.equal(quest.residentialDetailRadius, 300);
  assert.equal(desktop.residentialDetailRadius, 500);
  assert.ok(mobile.residentialDetailRadius < quest.residentialDetailRadius && quest.residentialDetailRadius < desktop.residentialDetailRadius);
});

test('occlusion and the grain of the surfaces are the desktop\'s only', () => {
  const { desktop, mobile } = QUALITY_PROFILES;
  assert.equal(desktop.ao, true); assert.equal(desktop.surfaceTextures, true); assert.equal(desktop.windowDepth, true);
  assert.equal(mobile.ao, false); assert.equal(mobile.surfaceTextures, false); assert.equal(mobile.windowDepth, false);
});

test('the canvas: sharper on a sharp screen, never more than the screen has nor under one pixel, fewer at a low level', () => {
  try {
    setLevel(3);
    assert.equal(pixelRatioNow(false, 1), 1);
    assert.equal(pixelRatioNow(false, 2), QUALITY.pixelRatio);
    const full = pixelRatioNow(false, 2);
    setLevel(0);
    assert.ok(pixelRatioNow(false, 2) <= full && pixelRatioNow(false, 2) >= 1);
  } finally { setLevel(3); }
});

test('Ultra: only settings the desktop profile has, none of them less; never chosen by itself, and kept as chosen', async () => {
  const { desktop } = QUALITY_PROFILES, { createGovernor, readSaved, save } = await import('../js/quality-governor.js');
  for (const [k, v] of Object.entries(ULTRA)) { assert.ok(k in desktop, k); assert.ok(+v >= +desktop[k], k); }
  assert.equal(desktop.fineOrtho, false); assert.equal(QUALITY_PROFILES.mobile.fineOrtho, false);
  assert.equal(createGovernor({ level: 3 }).level, 3);
  const box = new Map(), storage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  save(storage, 'q', { profile: 'desktop', mode: 'ultra', level: 2 });
  assert.deepEqual([readSaved(storage, 'q', 'desktop').mode, readSaved(storage, 'q', 'desktop').level], ['ultra', 3]);
});

test('the finer aerial pictures: outside the ground drawn from its cover only, every file there', async () => {
  const { readFileSync, existsSync } = await import('node:fs'), read = (p) => JSON.parse(readFileSync(new URL(`../data/${p}`, import.meta.url), 'utf8'));
  const fine = read('ortho-fine/index.json').tiles, covered = new Set(read('ground-classes/index.json').tiles.map((t) => `${t.i0}/${t.j0}`));
  assert.ok(fine.length > 800);
  for (const t of fine) { assert.ok(!covered.has(`${t.i0}/${t.j0}`), t.f); assert.ok(existsSync(new URL(`../data/ortho-fine/${t.f}`, import.meta.url)), t.f); }
});
