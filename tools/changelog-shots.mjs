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
const car = (kinds, paint, police = false) => `${ROAD} globalThis.OWN = null; ${EMPTY}
  const cars = d.trafficSystem.cars, v = ${JSON.stringify(kinds)}.map((k) => cars.find((c) => c.bodyType === k && !!c.isPolice === ${police} && (k === 'taxi' || !c.isTaxi))).find(Boolean);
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
// (a mission's vehicle where the mission starts; the mission holds its own camera: the picture's is put in after it)
const mission = `const d = __slopdavos, m = globalThis.__slopdavosMission; if (!m) return null;
  const up = m.update.bind(m); m.update = (...a) => { const x = up(...a); globalThis.HOLD?.(); return x; };
  for (const n of ['MissionWorld', 'SideIncome']) { const o = d.scene.getObjectByName(n); if (o) Object.defineProperty(o, 'visible', { get: () => false, set() {} }); }
  const e = d.controllerManager.getActiveEntity(); return { x: e.position.x, y: e.position.y, z: e.position.z, yaw: e.heading };`;
// (the pharmacy's cargo bike, from its mission's start among the houses out onto the open road)
const cargoBike = `${ROAD} globalThis.OWN = null; ${EMPTY} d.trafficSystem.group.visible = false; const cm = d.controllerManager;
  for (const n of ['MissionWorld', 'SideIncome']) { const o = d.scene.getObjectByName(n); if (o) Object.defineProperty(o, 'visible', { get: () => false, set() {} }); }
  cm.placeEntity('cargobike', p.x, p.z, yaw); await new Promise((r) => setTimeout(r, 9000)); cm.placeEntity('cargobike', p.x, p.z, yaw); await new Promise((r) => setTimeout(r, 2500));
  const m = globalThis.__slopdavosMission, up = m.update.bind(m); m.update = (...a) => { const x = up(...a); globalThis.HOLD?.(); return x; };
  const e = cm.getActiveEntity(); return { x: e.position.x, y: e.position.y, z: e.position.z, yaw };`;
// (one of the traffic's cyclists, held to the spot while it pedals on, the others gone)
const cyclist = `${ROAD} globalThis.OWN = null; ${EMPTY} const t = d.trafficSystem; let v = null;
  for (let i = 0; i < 40 && !v; i++) { v = t.bikes.find((b) => b.edge && b.slot % 5 === 0) || null; if (!v) await new Promise((r) => setTimeout(r, 500)); }
  if (!v) return null;
  for (const c of new Set(['cars', 'quads', 'bikes'].flatMap((k) => t[k] || []))) if (c !== v) { c.parked = true; c.edge = null; c.x = c.prevX = 9e3; c.z = c.prevZ = 9e3; }
  const sn = Math.sin(yaw), cs = Math.cos(yaw), fix = (k, get) => Object.defineProperty(v, k, { get, set() {}, configurable: true });
  let edge = v.edge; Object.defineProperty(v, 'edge', { get: () => edge, set(e) { edge = e || edge; } });
  for (const [k, q] of Object.entries({ x: p.x, z: p.z, prevX: p.x - sn * 0.08, prevZ: p.z - cs * 0.08, tx: sn, tz: cs, yaw, yawOffset: 0, yawRate: 0, steer: 0, roll: 0, pitch: 0, acc: 0, speed: 5, footDown: 0 })) fix(k, () => q);
  return { x: p.x, y, z: p.z, yaw };`;
// (the paraglider in the air over Glaris, held still: the valley up to Davos behind it)
const flying = `const m = globalThis.__slopdavosMission, d = __slopdavos, cm = d.controllerManager, f = m.state.flight, p = cm.entities.person;
  const x = -2700, z = 6250, y = 520, h = -0.7; Object.assign(f, { phase: 'air', x, y, z, heading: h, v: 10, gs: 10, bank: 0, agl: 300, steer: 0, brake: 0, accel: 0, inflate: 1 });
  cm.personDriver = () => { p.position.set(x, y, z); p.heading = h; p.speed = 0; }; m.update = () => { m.group.updateMatrixWorld(true); globalThis.HOLD?.(); };
  for (const n of ['MissionWorld', 'SideIncome']) { const o = d.scene.getObjectByName(n); if (o) Object.defineProperty(o, 'visible', { get: () => false, set() {} }); }
  await new Promise((r) => setTimeout(r, 6000)); return { x, y, z, yaw: h };`;
// (the snow plough standing ready by the Dischmastrasse in winter, js/gta-plough.js)
const plough = `const d = __slopdavos; globalThis.OWN = null; d.trafficSystem.group.visible = false;
  let o = null; for (let i = 0; i < 40 && !o; i++) { o = d.scene.getObjectByName('GtaPloughs')?.children.find((c) => Math.hypot(c.position.x - 782.5, c.position.z + 1062.1) < 5); if (!o) await new Promise((r) => setTimeout(r, 500)); }
  if (!o) return null;
  const r = d.vbd.routes.find((r) => r.ref === '301'), at = {}; let s = 0, best = 1e9; // (out of the garden onto the road, level and clear)
  for (let q = 0; q < r.length; q += 5) { d.vbd.pointAt(r, q, at); const e = Math.abs(Math.hypot(at.x - 782.5, at.z + 1062.1) - 150); if (e < best) { best = e; s = q; } }
  d.vbd.pointAt(r, s, at); for (const b of d.vbd.buses) b.mesh.visible = false;
  const yaw = Math.atan2(at.dx, at.dz), y = d.controllerManager.getGroundHeight(at.x, at.z, 'car'); o.position.set(at.x, y, at.z); o.rotation.set(0, yaw, 0); o.updateMatrixWorld(true);
  return { x: at.x, y, z: at.z, yaw };`;
const CLOSE = { eye: [3.9, 1.7, 5.8], at: [0, 0.85, 0], fov: 36 }, LORRY = { eye: [5.6, 2.3, 8.6], at: [0, 1.4, 0], fov: 38 };
const SUBJECTS = {
  estate: { near: 'road', stage: car(['sedan'], [0.1, 0.2, 0.42]), ...CLOSE },
  hatch: { near: 'road', stage: car(['hatch'], [0.55, 0.08, 0.06]), ...CLOSE },
  suv: { near: 'road', stage: car(['suv'], [0.5, 0.52, 0.54]), ...CLOSE },
  taxi: { near: 'road', stage: car(['taxi'], [0.02, 0.02, 0.025]), ...CLOSE },
  police: { near: 'road', stage: car(['sedan'], [0.85, 0.86, 0.87], true), ...CLOSE },
  lorry: { near: 'road', stage: car(['truck'], [0.12, 0.2, 0.42]), ...LORRY },
  plough: { query: 'winter', near: 'plough', stage: plough, eye: [6.4, 2.5, 9.6], at: [0, 1.35, 0.9], fov: 36 },
  garbage: { mission: 'garbage-run', stage: mission, ...LORRY },
  'bio-truck': { mission: 'bio-round', stage: `__slopdavos.trafficSystem.group.visible = false; ${mission}`, eye: [4.6, 2, 7.6], at: [0, 1.2, 0], fov: 38 },
  ambulance: { mission: 'ambulanz-spital', stage: mission, eye: [4.3, 1.9, 7.6], at: [0, 1.3, 0.3], fov: 36, tight: true },
  'ambulance-rear': { mission: 'ambulanz-spital', stage: mission, eye: [3.2, 2, -8.2], at: [0, 1.35, -0.4], fov: 36, tight: true },
  tipper: { mission: 'snow-haul', stage: mission, ...LORRY },
  blower: { mission: 'snow-blower', stage: mission, ...LORRY },
  mower: { mission: 'lawn-mowing', stage: mission, ...CLOSE },
  quad: { mission: 'quad-heldstab', stage: mission, ...CLOSE },
  rega: { mission: 'rega-rettung', stage: mission, eye: [6.5, 2.4, 9.5], at: [0, 1.4, -1], fov: 42 },
  'bus-front': { near: 'road', stage: bus('301'), eye: [5.6, 1.8, 13.5], at: [0.3, 1.6, 2.2], fov: 30 },
  'bus-rear': { near: 'road', stage: bus('303'), eye: [4.8, 2.3, -14.5], at: [0, 1.6, -3.2], fov: 27 },
  van: { near: 'road', stage: car(['pv5', 'van'], [0.5, 0.62, 0.66]), eye: [3.7, 1.6, 5.6], at: [0, 0.9, 0], fov: 36 },
  bike: { mode: 'cyclist', stage: `const d = __slopdavos, e = d.controllerManager.getActiveEntity(); d.trafficSystem.group.visible = false; return { x: e.position.x, y: e.position.y, z: e.position.z, yaw: e.heading };`, eye: [3.4, 1.35, 1.1], at: [0, 0.85, 0], fov: 34 },
  mtb: { mission: 'mtb-race', stage: mission, eye: [3.4, 1.35, 1.1], at: [0, 0.85, 0], fov: 34 },
  'cargo-bike': { mission: 'pharmacy-cargo-bike', stage: cargoBike, eye: [4.2, 1.5, 1.6], at: [0, 0.8, 0.1], fov: 34, tight: true },
  cyclist: { near: 'road', stage: cyclist, eye: [3.6, 1.45, 1.9], at: [0, 0.88, 0], fov: 34 },
  paraglider: { mission: 'paraglider-rinerhorn', stage: mission, eye: [7, 0.5, 12], at: [0, 3.2, 0], fov: 50 },
  'paraglider-air': { mission: 'paraglider-rinerhorn', stage: flying, eye: [6.5, 0.2, 13.5], at: [-0.6, 4.1, 0], fov: 46 },
  'gt-rear': { home: 'kongress-0', stage: garage('kongress-0'), eye: [-3.1, 1.5, -5.4], at: [0, 0.6, 0], fov: 36 },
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
    await page.goto(`http://127.0.0.1:${port}/play.html?${s.mission ? `mission=${s.mission}` : s.query || 'summer'}&time=13:00&weather=fair`);
    await page.waitForFunction(() => globalThis.__slopdavos?.ready, null, { timeout: 400000 });
    // the player close by, so that the place, its ground and its trees are there, but out of the picture
    await page.evaluate(({ near, road }) => {
      const d = __slopdavos;
      if (near === 'groomer') { d.mode('snowcat'); d.controllerManager.placeEntity('snowcat', 905, -1080, 2.6); return; } // (the Bünda, in the sun)
      if (near === 'road') { const p = d.vbd.pointAt(d.vbd.routes.find((r) => r.ref === '301'), road, {}); d.teleportXZ(p.x + p.dz * -45, p.z + p.dx * 45, 0); } else if (near === 'platz') d.teleport('platz'); else if (near === 'plough') d.teleportXZ(782, -1090, 0);
    }, { near: s.near, road: 9350 }).catch((e) => console.log(name, e.message));
    if (s.mode) await page.evaluate((m) => __slopdavos.mode(m), s.mode);
    if (s.mission) { await page.waitForTimeout(3000); await page.keyboard.press('Enter'); }
    if (s.home) {
      const { BASES } = await import('../js/homebase.js'), [base, slot] = s.home.split('-'), c = BASES.find((b) => b.id === base).cars[+slot];
      await page.evaluate(([x, z]) => __slopdavos.teleportXZ(x, z + 30, 0), [c.x, c.z]);
    }
    await page.addStyleTag({ content: 'body > *:not(canvas):not(#canvas-container):not(:has(canvas)), [id*=minimap], [id*=mini-map], [class*=minimap], .street-sign, .location-place { visibility: hidden !important; }' });
    await page.waitForTimeout(9000);
    const at = await page.evaluate(`(async () => { ${s.stage} })()`);
    if (!at) { console.log(name, 'not found'); continue; }
    await page.evaluate(([m, eye, look, fov, tight]) => {
      const sn = Math.sin(m.yaw), c = Math.cos(m.yaw), w = ([x, y, z]) => [m.x + c * x + sn * z, m.y + y, m.z - sn * x + c * z];
      const camera = __slopdavos.cameraSystem.camera; const hold = () => __slopdavos.setCamera(...w(eye), ...w(look)); hold();
      globalThis.HOLD = () => { hold(); camera.position.set(...w(eye)); camera.lookAt(...w(look)); camera.updateMatrixWorld(true); if (tight) { camera.fov = fov; camera.updateProjectionMatrix(); } }; // (`tight`: against the ride's own zoom)
      setInterval(() => { if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } }, 30);
    }, [at, s.eye, s.at, s.fov, s.tight]);
    await page.waitForTimeout(3500);
    await page.screenshot({ path: `${out}/${name}-${version}.png` });
    console.log(name, version, 'ok');
    await context.close();
  }
} finally { await browser.close(); }
