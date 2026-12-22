// tools/changelog-shots.mjs — the before/after pictures of changelog.html: one model, the same place, light and camera,
// in two versions of the game, each served on a port of its own. The old one from its commit:
//   git archive <commit> | tar -x -C <folder> && (cd <folder> && python3 tools/serve.py 8768)
//   PLAYWRIGHT=<path of playwright/index.mjs> node tools/changelog-shots.mjs <out folder> <before|after> <port> <subject,subject…|all>
// writes <subject>-<before|after>.png, 1600 x 900, without the HUD. For the page as WebP: assets/changelog/, listed in
// js/changelog-data.js. A new model wants a subject here: `query` (the page's), `stage` (runs in the page: puts the model
// in place, gives back { x, y, z, yaw }), `eye` and `at` ([left, up, ahead] in the model's own frame, m), `fov`.
/* global __slopdavos */
const [out, version, port, which = 'all'] = process.argv.slice(2);
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');

// (a stretch of road with the mountains behind it: line 301 before Frauenkirch)
const ROAD = `const d = __slopdavos, r = d.vbd.routes.find((r) => r.ref === '301'), p = d.vbd.pointAt(r, 9350, {}), yaw = Math.atan2(p.dx, p.dz), y = d.controllerManager.getGroundHeight(p.x, p.z, 'car');`;
const EMPTY = `for (const b of d.vbd.buses) if (b !== globalThis.OWN) { b.mesh.visible = false; if (b.rear) b.rear.visible = false; if (b.joint) b.joint.visible = false; }`;
const bus = (ref) => `${ROAD}
  const b = d.vbd.buses.find((b) => b.ref === '${ref}'); globalThis.OWN = b; d.vbd.hold(b); b.rearYaw = yaw;
  d.vbd.pose(b, { x: p.x, y: y + 0.05, z: p.z, yaw, solid: true }); d.vbd.park(b); ${EMPTY} d.trafficSystem.group.visible = false;
  return { x: p.x, y, z: p.z, yaw };`;
// (a car of the traffic of the first of these kinds there is, in \`paint\`)
const car = (kinds, paint) => `${ROAD} globalThis.OWN = null; ${EMPTY}
  const cars = d.trafficSystem.cars, v = ${JSON.stringify(kinds)}.map((k) => cars.find((c) => c.bodyType === k && !c.isPolice && !c.isTaxi)).find(Boolean);
  for (const c of new Set(['cars', 'quads', 'bikes'].flatMap((k) => d.trafficSystem[k] || []))) if (c !== v) { c.parked = true; c.edge = null; c.x = c.prevX = 9e3; c.z = c.prevZ = 9e3; }
  Object.assign(v, { edge: null, parked: true, held: false, x: p.x, prevX: p.x, z: p.z, prevZ: p.z, yaw, yawOffset: 0, pitch: 0, roll: 0, tx: Math.sin(yaw), tz: Math.cos(yaw), y: y + 0.02 });
  v.paint?.splice?.(0, 3, ...${JSON.stringify(paint)}); globalThis.KEEP = setInterval(() => { v.kerbLift = 0; }, 50);
  return { x: p.x, y, z: p.z, yaw };`;
const HOMES = { v: 1, owned: { talstrasse: {}, dorf: {}, matta: {}, kongress: {} }, rented: { frauenkirch: true }, owed: 0, minutes: 0, rent: 0, salary: 0 };
const garage = (id) => `const d = __slopdavos; globalThis.OWN = null; d.trafficSystem.group.visible = false; const o = d.scene.getObjectByName('GarageCar_${id}');
  if (!o) return null; for (const c of o.parent.children) if (c !== o) Object.defineProperty(c, 'visible', { get: () => false, set() {} }); const y = o.rotation.y; return { x: o.position.x, y: o.position.y, z: o.position.z, yaw: y };`;
const train = `const d = __slopdavos, R = d.rhb, t = R.trains[0], st = R.line.stations.find((x) => x.name === 'Davos Platz');
  R.trains.forEach((o, i) => { o.manual = true; o.dwell = 1e9; o.speed = 0; if (i) o.off = 1e6; });
  Object.assign(t, { off: 0, dir: 'south', s: st.south, y: undefined, served: st.south });
  await new Promise((r) => setTimeout(r, 600)); const b = R.bodies[0]; return { x: b.x, y: b.y + 0.17, z: b.z, yaw: Math.atan2(b.sin, b.cos) };`;
const SUBJECTS = {
  'bus-front': { near: 'road', stage: bus('301'), eye: [5.6, 1.8, 13.5], at: [0.3, 1.6, 2.2], fov: 30 },
  'bus-rear': { near: 'road', stage: bus('303'), eye: [4.8, 2.3, -14.5], at: [0, 1.6, -3.2], fov: 27 },
  van: { near: 'road', stage: car(['pv5', 'van'], [0.5, 0.62, 0.66]), eye: [3.7, 1.6, 5.6], at: [0, 0.9, 0], fov: 36 },
  gt: { home: 'kongress-0', stage: garage('kongress-0'), eye: [-3.1, 1.35, 5.4], at: [0, 0.6, 0], fov: 36 },
  train: { near: 'platz', stage: train, eye: [3.1, 2.3, 19], at: [0.2, 1.95, 7], fov: 30 },
  groomer: { query: 'winter', near: 'groomer', stage: `const d = __slopdavos, e = d.controllerManager.getActiveEntity(); return { x: e.position.x, y: e.position.y, z: e.position.z, yaw: e.heading };`, eye: [-6.2, 3, -8.6], at: [0, 1.15, -0.6], fov: 40 }
};
const names = which === 'all' ? Object.keys(SUBJECTS) : which.split(',');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=metal'] });
try {
  for (const name of names) {
    const s = SUBJECTS[name], context = await browser.newContext({ viewport: { width: 1600, height: 900 } }), page = await context.newPage();
    page.on('pageerror', (e) => console.log(name, 'page error:', e.message));
    await page.addInitScript((homes) => {
      const set = { 'start-choice': 'guest', 'guest-ms': '0', language: 'de', home: JSON.stringify(homes) };
      for (const [k, v] of Object.entries(set)) localStorage.setItem(`slopdavos-${k}`, v);
    }, HOMES);
    await page.goto(`http://127.0.0.1:${port}/play.html?${s.query || 'summer'}&time=13:00&weather=fair`);
    await page.waitForFunction(() => globalThis.__slopdavos?.ready, null, { timeout: 400000 });
    // the player close by, so that the place, its ground and its trees are there, but out of the picture
    await page.evaluate(({ near, road }) => {
      const d = __slopdavos;
      if (near === 'groomer') { d.mode('snowcat'); return; }
      if (near === 'road') { const p = d.vbd.pointAt(d.vbd.routes.find((r) => r.ref === '301'), road, {}); d.teleportXZ(p.x + p.dz * -45, p.z + p.dx * 45, 0); } else if (near === 'platz') d.teleport('platz');
    }, { near: s.near, road: 9350 }).catch((e) => console.log(name, e.message));
    if (s.home) {
      const { BASES } = await import('../js/homebase.js'), [base, slot] = s.home.split('-'), c = BASES.find((b) => b.id === base).cars[+slot];
      await page.evaluate(([x, z]) => __slopdavos.teleportXZ(x, z + 30, 0), [c.x, c.z]);
    }
    await page.addStyleTag({ content: 'body > *:not(canvas):not(#canvas-container):not(:has(canvas)), [id*=minimap], [id*=mini-map], [class*=minimap], .street-sign, .location-place { visibility: hidden !important; }' });
    await page.waitForTimeout(9000);
    const at = await page.evaluate(`(async () => { ${s.stage} })()`);
    if (!at) { console.log(name, 'not found'); continue; }
    await page.evaluate(([m, eye, look, fov]) => {
      const sn = Math.sin(m.yaw), c = Math.cos(m.yaw), w = ([x, y, z]) => [m.x + c * x + sn * z, m.y + y, m.z - sn * x + c * z];
      const camera = __slopdavos.cameraSystem.camera; __slopdavos.setCamera(...w(eye), ...w(look));
      setInterval(() => { if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } }, 30);
    }, [at, s.eye, s.at, s.fov]);
    await page.waitForTimeout(3500);
    await page.screenshot({ path: `${out}/${name}-${version}.png` });
    console.log(name, version, 'ok');
    await context.close();
  }
} finally { await browser.close(); }
