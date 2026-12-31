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
  Object.assign(v, { edge: null, parked: true, held: false, x: p.x, prevX: p.x, z: p.z, prevZ: p.z, yaw, yawOffset: 0, blink: 0, pitch: 0, roll: 0, tx: Math.sin(yaw), tz: Math.cos(yaw), y: y + 0.02 });
  v.paint?.splice?.(0, 3, ...${JSON.stringify(paint)}); globalThis.KEEP = setInterval(() => { v.kerbLift = 0; }, 50);
  return { x: p.x, y, z: p.z, yaw };`;
// (… with somebody at the wheel: standing still, but not parked where it is drawn)
const driven = (...a) => car(...a).replace('return { x: p.x', `Object.defineProperty(v, 'parked', { get: () => !/renderCar/.test(new Error().stack.split('\\n')[2]), set() {} }); return { x: p.x`);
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
// (the player's helicopter held `up` m over the ground, nobody flying it)
const hover = (x, z, up, yaw) => `const d = __slopdavos, cm = d.controllerManager, h = cm.entities.helicopter; globalThis.OWN = null; cm.setEntityHidden('helicopter', false); cm.placeEntity('helicopter', ${x}, ${z}, ${yaw});
  const y = cm.getGroundHeight(${x}, ${z}, 'car') + ${up}; globalThis.KEEP = setInterval(() => { h.position.set(${x}, y, ${z}); h.heading = ${yaw}; }, 5);
  d.scene.traverse((o) => { if (o.isSprite || /Mission|Marker|Pins/i.test(o.name)) Object.defineProperty(o, 'visible', { get: () => false, set() {} }); });
  await new Promise((r) => setTimeout(r, 1500)); return { x: ${x}, y, z: ${z}, yaw: ${yaw} };`;
// (one of the WEF's helicopters, js/own-heli.js, in the air)
const ownHeli = (look, x, z, up, yaw) => `const d = __slopdavos; globalThis.OWN = null; const { heliModel } = await import('/js/own-heli.js'), g = heliModel('${look}').group, y = d.controllerManager.getGroundHeight(${x}, ${z}, 'car') + ${up};
  g.position.set(${x}, y, ${z}); g.rotation.y = ${yaw}; d.scene.add(g); g.updateMatrixWorld(true); d.scene.traverse((o) => { if (o.isSprite || /Mission|Marker|Pins/i.test(o.name)) Object.defineProperty(o, 'visible', { get: () => false, set() {} }); });
  await new Promise((r) => setTimeout(r, 4000)); return { x: ${x}, y, z: ${z}, yaw: ${yaw} };`;
// (the snow plough standing ready by the Dischmastrasse in winter, js/gta-plough.js)
const plough = `const d = __slopdavos; globalThis.OWN = null; d.trafficSystem.group.visible = false;
  let o = null; for (let i = 0; i < 40 && !o; i++) { o = d.scene.getObjectByName('GtaPloughs')?.children.find((c) => Math.hypot(c.position.x - 782.5, c.position.z + 1062.1) < 5); if (!o) await new Promise((r) => setTimeout(r, 500)); }
  if (!o) return null;
  const r = d.vbd.routes.find((r) => r.ref === '301'), at = {}; let s = 0, best = 1e9; // (out of the garden onto the road, level and clear)
  for (let q = 0; q < r.length; q += 5) { d.vbd.pointAt(r, q, at); const e = Math.abs(Math.hypot(at.x - 782.5, at.z + 1062.1) - 150); if (e < best) { best = e; s = q; } }
  d.vbd.pointAt(r, s, at); for (const b of d.vbd.buses) b.mesh.visible = false;
  const yaw = Math.atan2(at.dx, at.dz), y = d.controllerManager.getGroundHeight(at.x, at.z, 'car'); o.position.set(at.x, y, at.z); o.rotation.set(0, yaw, 0); o.updateMatrixWorld(true);
  return { x: at.x, y, z: at.z, yaw };`;
// (a lift: the frame at its support \`i\`, yaw up the line; \`ahead\`: one of its chairs or cabins held so many metres up the line of it,
// on the way up)
const lift = (name, i, ahead = null) => `const d = __slopdavos; globalThis.OWN = null; const { BERGBAHNEN } = await import('/js/bergbahnen-data.js'), { LIFT_CONTROLS } = await import('/js/bergbahnen.js');
  const r = BERGBAHNEN.ropeways.find((q) => q.name === ${JSON.stringify(name)}), S = r.supports, n = S.length, k = ${i} < 0 ? n + ${i} : ${i}, a = S[k], b = S[k < n - 1 ? k + 1 : k - 1], s = k < n - 1 ? 1 : -1, l = Math.hypot(b.x - a.x, b.z - a.z), ux = (s * (b.x - a.x)) / l, uz = (s * (b.z - a.z)) / l;
  const c = LIFT_CONTROLS.get(r.id), ahead = ${ahead};
  if (c && ahead !== null) {
    const w = c.where || ((t, o) => c.place(t, o)), tx = a.x + ux * ahead - uz * 2.8, tz = a.z + uz * ahead + ux * 2.8; let best = 1e9, at = 0;
    for (let t = 0; t < c.loopLen * 0.55; t += 0.5) { const p = w(t, {}), e = Math.hypot(p.x - tx, p.z - tz); if (e < best) { best = e; at = t; } }
    c.clock.speed = 0; c.clock.t = at;
  }
  return { x: a.x, y: a.ground, z: a.z, yaw: Math.atan2(ux, uz) };`;
// (a level crossing, yaw along its road; `shut`: a train standing on it, the booms down, the traffic out of the picture)
const crossing = (x, z, shut) => `const d = __slopdavos, L = d.levelCrossings, s = L.crossings.find((q) => Math.hypot(q.c.x - (${x}), q.c.z - (${z})) < 6) || null; globalThis.OWN = null; ${EMPTY} d.trafficSystem.group.visible = false;
  const { LEVEL_CROSSINGS } = await import('/js/level-crossings-data.js'), c = LEVEL_CROSSINGS.crossings.find((q) => Math.hypot(q.x - (${x}), q.z - (${z})) < 6), [t, o] = d.rhb.trains;
  d.teleportXZ(c.x - c.dx * 60, c.z - c.dz * 60, 0); await new Promise((r) => setTimeout(r, 6000));
  o.off = 1e6; if (!${shut}) t.off = 1e6; else { d.rhb.takeOver(true, t); Object.assign(t, { off: 0, dir: 'south', s: c.south + 46, speed: 0, y: undefined }); globalThis.KEEP = setInterval(() => { t.idle = 0; if (s && 'phase' in s) s.phase = 0.2; }, 10); }
  await new Promise((r) => setTimeout(r, 17000)); return { x: c.x, y: d.controllerManager.getGroundHeight(c.x, c.z, 'person'), z: c.z, yaw: Math.atan2(c.dx, c.dz) };`;
// (the Jakobshornbahn's cabin held \`z\` m up the line from its first tower: by its shuttle, or where that is not to be had
// by its meshes' matrices)
const tramCabin = (z) => `${lift('Jakobshornbahn Sektion 1', 1).replace(/  return \{ x: a\.x[^]*$/, '')}
  const T = await import('/js/lift-lines.js').then((m) => m.TRAM_CONTROLS, () => null), v = S[0], along = Math.hypot(a.x - v.x, a.z - v.z), total = Math.hypot(a.x - v.x, a.y - v.y, a.z - v.z), yaw = Math.atan2(ux, uz);
  const f = 1 + ${z} / along, py = v.y + (a.y - v.y) * f - 4 * 0.035 * along * f * (1 - f), px = a.x + ux * ${z} - uz * 5, pz = a.z + uz * ${z} + ux * 5;
  if (T) { const run = T.get(r.id); run.held = true; run.s = total * f; run.v = run.a = 0; }
  else {
    const G = d.scene.getObjectByName('Bergbahnen'), M = [Math.cos(yaw), 0, -Math.sin(yaw), 0, 0, 1, 0, 0, Math.sin(yaw), 0, Math.cos(yaw), 0, px, py, pz, 1], c = { x: (v.x + a.x) / 2, z: (v.z + a.z) / 2 };
    G.traverse((o) => { if (!o.isInstancedMesh || o.count > 2 || !o.boundingSphere || Math.hypot(o.boundingSphere.center.x - c.x, o.boundingSphere.center.z - c.z) > 120) return; if (o.count === 1 && !globalThis.FIRST) globalThis.FIRST = o; const own = o.count === 2 || o === globalThis.FIRST; o.setMatrixAt = (i) => { for (let k = 0; k < 16; k++) o.instanceMatrix.array[i * 16 + k] = own && i === 0 ? M[k] : 0; }; });
  }
  return { x: px, y: py, z: pz, yaw };`;
// (a funicular's train held at a share of its run: the frame on the track under its middle)
const funicular = (index, share) => `const d = __slopdavos; globalThis.OWN = null; const { FUNICULAR_CONTROLS } = await import('/js/bergbahnen.js'), c = [...FUNICULAR_CONTROLS.values()][${index}];
  c.hold(true); c.run.s = c.runLen * ${share}; c.place(); const p = c.at(0, c.run.s + 0.3 + c.trainLength / 2, {});
  return { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(p.dx, p.dz) };`;
// (a stretch of the Landwasser: the frame on its water at (x, y, z), y the survey's level there, yaw downstream)
const river = (x, y, z, yaw) => `const d = __slopdavos; globalThis.OWN = null; d.teleportXZ(${x} + Math.cos(${yaw}) * -26, ${z} + Math.sin(${yaw}) * 26, 0);
  await new Promise((r) => setTimeout(r, 9000)); return { x: ${x}, y: ${y}, z: ${z}, yaw: ${yaw} };`;
// (the people waiting at the stop `name` of a line, the player's bus on its way in, `back` m before it; the frame where its front
// comes to stand: on them the light column of the job, left out here)
const busStop = (ref, name, back) => `const d = __slopdavos, V = d.vbd, S = d.sideIncome, r = V.routes.find((q) => q.ref === '${ref}' && q.stops.some((s, i) => i && s.name === '${name}' && i < q.stops.length - 1)), i = r.stops.findIndex((s) => s.name === '${name}'), st = r.stops[i];
  const p = V.pointAt(r, st.s, {}), b = V.buses.find((q) => q.ref === '${ref}'), m = V.pointAt(r, st.s - 6 - ${back}, {}), yaw = Math.atan2(m.dx, m.dz), y = d.controllerManager.getGroundHeight(m.x, m.z, 'car'); globalThis.OWN = b;
  d.teleportXZ(p.x + p.dz * 14 + p.dx * 25, p.z - p.dx * 14 + p.dz * 25, 0); await new Promise((q) => setTimeout(q, 9000)); V.hold(b); ${EMPTY} let on = false;
  S.update = (dt) => {
    V.pose(b, { x: m.x, y: y + 0.05, z: m.z, yaw, speed: 0, dt, solid: false }); d.trafficSystem.group.visible = false;
    if (!on) { on = true; V.setRoute(b, r, st.s - 6 - ${back}, i ? r.stops[i - 1].s : -1); }
    S.bus.update(dt, b, { x: m.x, z: m.z, y, heading: yaw, speed: 0, driving: true }); S.people?.update(dt, { x: m.x, z: m.z, y, yaw, speed: 0.5, half: 6, halfW: 1.3, bus: true }, m.x, m.z);
    d.scene.getObjectByName('SideIncome').traverse((o) => { if (o.name === 'MissionTarget') o.visible = false; });
  };
  await new Promise((q) => setTimeout(q, 9000)); return { x: p.x, y: d.controllerManager.getGroundHeight(p.x, p.z, 'person'), z: p.z, yaw: Math.atan2(p.dx, p.dz) };`;
// (the vehicle driven, right after it ran into a wall at \`speed\` m/s: the same report of the same impact in both versions)
const crashed = (take, speed) => `${ROAD} globalThis.OWN = null; const cm = d.controllerManager, T = d.gta.takeover, C = cm.entities.car, rest = (ms) => new Promise((q) => setTimeout(q, ms));
  const place = (t, x, z, h, wear) => { cm.setEntityHidden(t, false); wear?.(); d.mode(t); cm.placeEntity(t, x, z, h); };
  ${take} C.speed = 0; ${EMPTY} for (const c of new Set(['cars', 'quads', 'bikes'].flatMap((k) => d.trafficSystem[k] || []))) if (!c.held) { c.parked = true; c.edge = null; c.x = c.prevX = 9e3; c.z = c.prevZ = 9e3; }
  await rest(800); const e = C.position, h = C.heading, sn = Math.sin(h), cs = Math.cos(h), L = C.dims?.halfL ?? 2.2;
  cm.reportCollision(C, null, 'building', e.x + sn * L, e.y + 0.6, e.z + cs * L, -sn, 0, -cs, ${speed}); await rest(5000); return { x: e.x, y: e.y, z: e.z, yaw: h };`;
const crashedCar = (kind, paint, speed) => crashed(`const v = d.trafficSystem.cars.find((c) => c.bodyType === '${kind}' && !c.isPolice && !c.isTaxi); v.edge = null; v.paint = ${JSON.stringify(paint)};
  T.take({ source: 'car', ref: Object.assign(v, { x: p.x, z: p.z, yaw, yawOffset: 0, speed: 0, parked: true }) }, { place });`, speed);
const crashedBus = (speed) => crashed(`const b = d.vbd.buses.find((q) => q.ref === '301'); globalThis.OWN = b; d.vbd.hold(b); b.rearYaw = yaw; d.vbd.pose(b, { x: p.x, y: y + 0.05, z: p.z, yaw, solid: true }); d.vbd.park(b);
  T.take({ source: 'bus', ref: b }, { place });`, speed);
// (what one sees from the driver's seat, js/cockpit.js: `wear` puts the player's vehicle there, held at 50 km/h, the indicators off)
const seat = (wear) => `${ROAD} globalThis.OWN = null; const cm = d.controllerManager, T = d.trafficSystem; let e = null;
  const drop = (mode, x = p.x, z = p.z, h = yaw) => { d.mode(mode); cm.placeEntity(mode, x, z, h); e = cm.entities[mode]; };
  const own = (kind, police = false) => { const v = T.cars.find((c) => c.bodyType === kind && !!c.isPolice === police && (kind === 'taxi' || !c.isTaxi)); drop('car'); d.gta.takeover.setPlayerCarBody({ kind: 'traffic', v: v || null, bodyType: kind, paint: v ? [...v.paint] : [0.42, 0.012, 0.01], police }); };
  ${wear}
  await new Promise((r) => setTimeout(r, 5000)); T.group.visible = false; for (const b of d.vbd.buses) if (b !== globalThis.OWN) { b.mesh.visible = false; if (b.rear) b.rear.visible = false; if (b.joint) b.joint.visible = false; }
  d.camera('pov'); await new Promise((r) => setTimeout(r, 1500)); e = cm.getActiveEntity(); cm.update = () => {}; e.speed = (globalThis.KMH || 50) / 3.6; e.steerAngle = 0; return { x: p.x, y, z: p.z, yaw };`;
const COCKPITS = {
  t3: seat(`drop('car');`),
  hatch: seat(`own('hatch');`), estate: seat(`own('sedan');`), suv: seat(`own('suv');`), taxi: seat(`own('taxi');`), police: seat(`own('sedan', true);`), sport: seat(`own('sport');`), gt: seat(`own('gt');`), van: seat(`own('pv5');`), lorry: seat(`own('truck');`),
  bus: seat(`const b = d.vbd.buses.find((b) => b.ref === '301' && !b.art) || d.vbd.buses[0]; globalThis.OWN = b; drop('car'); d.vbd.hold(b); d.gta.takeover.setPlayerCarBody({ kind: 'bus', bus: b });`),
  train: seat(`d.mode('rhb'); const R = d.rhb, t = R.trains.find((q) => q.manual), st = R.line.stations.find((q) => /Frauenkirch/.test(q.name)) || R.line.stations[2]; for (const q of R.trains) if (q !== t) q.off = 1e6;
    Object.assign(t, { off: 0, dir: 'south', s: st.south + 150, speed: 0, y: undefined }); await new Promise((r) => setTimeout(r, 9000));`), heli: seat(`drop('helicopter'); await new Promise((r) => setTimeout(r, 1500)); const up = cm.entities.helicopter; up.position.y += 160; await new Promise((r) => setTimeout(r, 300)); cm.update = () => {}; globalThis.KMH = 120;`),
  groomer: seat(`drop('snowcat', 905, -1080, 2.6); globalThis.KMH = 14;`)
};
const CLOSE = { eye: [3.9, 1.7, 5.8], at: [0, 0.85, 0], fov: 36 }, LORRY = { eye: [5.6, 2.3, 8.6], at: [0, 1.4, 0], fov: 38 };
// (a view of the place at night, `time`: no model; the frame at the camera, square to the map, the traffic and the missions' marks out)
const night = (px, pz, x, y, z, over = false) => `const d = __slopdavos; d.mode('person'); d.teleportXZ(${px}, ${pz}, 0); await new Promise((r) => setTimeout(r, 14000)); d.trafficSystem.group.visible = false;
  for (const n of ['MissionWorld', 'SideIncome', 'PlayerPerson']) { const o = d.scene.getObjectByName(n); if (o) Object.defineProperty(o, 'visible', { get: () => false, set() {} }); }
  return { x: ${x}, y: ${y}${over ? '' : ` + d.controllerManager.getGroundHeight(${x}, ${z}, 'person')`}, z: ${z}, yaw: 0 };`;
const SUBJECTS = {
  'rhb-scheinwerfer': { query: 'winter', time: '21:30', pov: true, stage: `const d = __slopdavos, R = d.rhb; d.controllerManager.setMode('rhb', { train: R.trains.find((t) => t.off <= 0) });
    const t = R.trains.find((t) => t.manual), L = R.line[t.dir]; let b = [1e9, 0]; L.pts.forEach((p, i) => { const q = Math.hypot(p.x + 1036, p.z - 1215); if (q < b[0]) b = [q, L.cum[i]]; });
    Object.assign(t, { s: b[1], y: undefined, speed: 1 }); d.controllerManager.highBeam = true; d.cameraSystem.setCameraPreset('chase'); await new Promise((r) => setTimeout(r, 9000)); return { x: 0, y: 0, z: 0, yaw: 0 };` },
  'islen-bruecken': { stage: `const d = __slopdavos; d.teleportXZ(-955, 1000, 0); await new Promise((r) => setTimeout(r, 10000)); return { x: 0.001, y: 0, z: 0, yaw: 0 };`, eye: [-936, -17, 985], at: [-903, -27, 964], fov: 50 },
  'islen-bruecken-loipe': { stage: `const d = __slopdavos; d.teleportXZ(-945, 1010, 0); await new Promise((r) => setTimeout(r, 10000)); return { x: 0.001, y: 0, z: 0, yaw: 0 };`, eye: [-914, -26, 989], at: [-890, -28, 974], fov: 50 },
  'seehorn-galerie': { stage: `const d = __slopdavos; d.teleportXZ(2345, -2950, 0); await new Promise((r) => setTimeout(r, 10000)); return { x: 0.001, y: 0, z: 0, yaw: 0 };`, eye: [2370, 72, -2938], at: [2387, 33, -2886], fov: 55 },
  'seehorn-galerie-portal': { stage: `const d = __slopdavos; d.teleportXZ(2475, -2985, 0); await new Promise((r) => setTimeout(r, 10000)); return { x: 0.001, y: 0, z: 0, yaw: 0 };`, eye: [2446.4, 45.2, -2964.4], at: [2429.6, 39.7, -2940.2], fov: 50 },
  nacht: { query: 'winter', time: '18:10', stage: night(-150, -300, -700, 330, -650, true), eye: [0, 0, 0], at: [1200, -262, -290], fov: 52 },
  'nacht-strasse': { query: 'winter', time: '21:00', stage: night(575, -1100, 562, 3.2, -1122), eye: [0, 0, 0], at: [-6, -0.3, -40], fov: 55 },
  // (the brewery's gate in its house's west end: js/bolgenstrasse-data.js BREWERY_GATE)
  brauerei: { stage: `const d = __slopdavos; d.mode('person'); d.teleportXZ(-690, 655, 0); await new Promise((r) => setTimeout(r, 6000)); d.scene.getObjectByName('MissionWorld')?.removeFromParent(); return { x: -679.33, y: -19.98, z: 635.63, yaw: -0.69 };`, eye: [-1.3, 2.1, 11.3], at: [0.7, 2.5, 0], fov: 50 },
  estate: { near: 'road', stage: car(['sedan'], [0.1, 0.2, 0.42]), ...CLOSE },
  crash: { near: 'road', stage: crashedCar('sedan', [0.1, 0.2, 0.42], 15.5), ...CLOSE },
  'crash-bus': { near: 'road', stage: crashedBus(16.5), eye: [4.6, 1.9, 13.2], at: [0.2, 1.55, 4], fov: 30 },
  hatch: { near: 'road', stage: car(['hatch'], [0.55, 0.08, 0.06]), ...CLOSE },
  suv: { near: 'road', stage: car(['suv'], [0.5, 0.52, 0.54]), ...CLOSE },
  // (through the rear window: the driver's seat)
  fahrersitz: { near: 'road', stage: driven(['hatch'], [0.55, 0.08, 0.06]), eye: [0.5, 1.62, -4.2], at: [0.2, 1.05, 0], fov: 20 },
  'fahrersitz-seite': { near: 'road', stage: driven(['suv'], [0.5, 0.52, 0.54]), eye: [3.2, 1.6, -2.2], at: [0.3, 1.2, 0.1], fov: 26 },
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
  // (the Rega's helicopter in the air over Davos Platz)
  'spiegelungen-heli': { query: 'winter', spot: [-640, 300], stage: hover(-640, 300, 70, 0.6), eye: [-9.6, 1.5, 8.2], at: [0, 1.5, -1.4], fov: 34 },
  'spiegelungen-wefheli': { query: 'winter', spot: [-640, 300], stage: ownHeli('silver', -640, 300, 70, 0.6), eye: [-10.5, 1.9, 9.5], at: [0, 1.7, -0.6], fov: 36 },
  seilschatten: { query: 'winter', near: 'lift', lift: ['Rinerhornbahn', 4], stage: lift('Rinerhornbahn', 4, 9), eye: [0, 20, -14], at: [0, 0, 32], fov: 60 },
  rega: { mission: 'rega-rettung', stage: mission, eye: [6.5, 2.4, 9.5], at: [0, 1.4, -1], fov: 42 },
  'bus-front': { near: 'road', stage: bus('301'), eye: [5.6, 1.8, 13.5], at: [0.3, 1.6, 2.2], fov: 30 },
  'bus-rear': { near: 'road', stage: bus('303'), eye: [4.8, 2.3, -14.5], at: [0, 1.6, -3.2], fov: 27 },
  t3: { near: 'road', stage: car(['t3'], [0.0252, 0.0395, 0.445]), eye: [3.7, 1.6, 5.9], at: [0, 0.95, 0], fov: 36 },
  't3-rear': { near: 'road', stage: car(['t3'], [0.0252, 0.0395, 0.445]), eye: [3.5, 1.75, -6.0], at: [0, 0.95, -0.1], fov: 36 },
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
  chair: { query: 'winter', near: 'lift', lift: ['Clavadeler Bubble', 5], stage: lift('Clavadeler Bubble', 5, 12), eye: [9, 8.5, 21], at: [-1.2, 8.4, 3], fov: 38 },
  'lift-station': { query: 'winter', near: 'lift', lift: ['Clavadeler Bubble', 0], stage: lift('Clavadeler Bubble', 0, 9), eye: [20, 9, 23], at: [0, 3, 3.5], fov: 38 },
  'lift-top': { query: 'winter', near: 'lift', lift: ['Jatz Quattro', -1], stage: lift('Jatz Quattro', -1, -6), eye: [10, 2.4, 13], at: [0, 3.2, -1], fov: 46 },
  gondola: { query: 'winter', near: 'lift', lift: ['Rinerhornbahn', 4], stage: lift('Rinerhornbahn', 4, 9), eye: [7, 12.6, 22], at: [-1.4, 13, 2], fov: 38 },
  'rinerhorn-station': { query: 'winter', near: 'lift', lift: ['Rinerhornbahn', 0], stage: lift('Rinerhornbahn', 0, 22), eye: [-28, 5, -52], at: [3, 7, -8], fov: 40 },
  'pischa-station': { query: 'winter', near: 'lift', lift: ['Pischabahn', 0], stage: lift('Pischabahn', 0), eye: [-17, 8.5, 27], at: [-1.5, 7.4, 0], fov: 46 },
  tbar: { query: 'winter', near: 'lift', lift: ['Bolgen', 1], stage: lift('Bolgen', 1, 7), eye: [4.5, 6.5, 14], at: [-0.8, 4.6, 0], fov: 46 },
  crossing: { near: 'road', stage: crossing(652.3, -1167.3, true), eye: [-1, 2.1, -12.8], at: [-2, 1.5, 0], fov: 46 },
  'crossing-path': { near: 'road', stage: crossing(-1016.1, 1129.4, false), eye: [-4.6, 1.9, -8.6], at: [-0.6, 1.0, 0], fov: 46 },
  'jakobshorn-cabin': { query: 'winter', near: 'lift', lift: ['Jakobshornbahn Sektion 1', 1], stage: tramCabin(-34), eye: [11, -5.5, 15], at: [0, -4.6, 0], fov: 40 },
  'jakobshorn-station': { query: 'winter', near: 'lift', lift: ['Jakobshornbahn Sektion 1', 0], stage: lift('Jakobshornbahn Sektion 1', 0), eye: [-22, 4.2, 38], at: [-1, 8.2, 0], fov: 42 },
  parsennbahn: { near: 'track', track: [0, 0.62], stage: funicular(0, 0.62), eye: [8.5, -5.6, -24], at: [-0.8, -1.4, -7], fov: 40 },
  'parsennbahn-upper': { query: 'winter', near: 'track', track: [2, 0.575], stage: funicular(2, 0.575), eye: [22, -1.5, -24], at: [-1, 0.2, -1], fov: 40 },
  schatzalpbahn: { near: 'track', track: [1, 0.5], stage: funicular(1, 0.5), eye: [3.6, -6.2, -19], at: [1.5, -1.2, -3], fov: 40 },
  'bus-stop': { query: 'winter', near: 'road', stage: busStop('301', 'Postplatz', 14), eye: [0.5, 1.8, 3.6], at: [-4.1, 1.05, -4.5], fov: 44 },
  ...Object.fromEntries(Object.entries(COCKPITS).map(([k, stage]) => [`cockpit-${k}`, { near: k === 'groomer' ? 'groomer' : 'road', query: k === 'groomer' ? 'winter' : 'summer', stage, pov: true }])),
  river: { near: 'road', stage: river(670.3, -12.6, -870, -0.12), eye: [-8, 5.2, 0], at: [0.5, 0.4, 22], fov: 50 },
  'river-bridge': { near: 'road', stage: river(686, -10.7, -996, -0.13), eye: [-7, 4.2, 0], at: [0, 0.6, 18], fov: 50 },
  groomer: { query: 'winter', near: 'groomer', stage: `const d = __slopdavos, e = d.controllerManager.getActiveEntity(); return { x: e.position.x, y: e.position.y, z: e.position.z, yaw: e.heading };`, eye: [-6.2, 3, -8.6], at: [0, 1.15, -0.6], fov: 40 },
  // (houses that stood open where one roof stands over another: `spot` the player's place)
  'haus-dorf': { spot: [925, -2075], stage: 'return { x: 891, y: 74.7, z: -2039.3, yaw: 0 };', eye: [10, 8, -24], at: [0, 0, 0], fov: 45 },
  'haus-edelweiss': { spot: [285, -915], stage: 'return { x: 323.6, y: 31.2, z: -877, yaw: 0 };', eye: [-17, 12, -18], at: [0, 0, 0], fov: 55 },
  'haus-junkerboden': { spot: [-935, 3120], stage: 'return { x: -895.8, y: 130.3, z: 3145.1, yaw: 0 };', eye: [-24, 12, 4], at: [0, 0, 0], fov: 50 }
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
    await page.goto(`http://127.0.0.1:${port}/play.html?${s.mission ? `mission=${s.mission}` : s.query || 'summer'}&time=${s.time || '13:00'}&weather=fair`);
    await page.waitForFunction(() => globalThis.__slopdavos?.ready, null, { timeout: 400000 });
    // the player close by, so that the place, its ground and its trees are there, but out of the picture
    await page.evaluate(async ({ near, road, lift, track }) => {
      const d = __slopdavos;
      if (near === 'track') { // (beside a funicular's line)
        const { FUNICULAR_CONTROLS } = await import('/js/bergbahnen.js'), c = [...FUNICULAR_CONTROLS.values()][track[0]], p = c.at(0, c.runLen * track[1], {}), h = Math.hypot(p.dx, p.dz);
        d.teleportXZ(p.x - (p.dz / h) * 45, p.z + (p.dx / h) * 45, 0); return;
      }
      if (near === 'lift') { // (beside the line, out of the picture)
        const { BERGBAHNEN } = await import('/js/bergbahnen-data.js'), S = BERGBAHNEN.ropeways.find((r) => r.name === lift[0]).supports, a = S.at(lift[1]), b = S.at(lift[1] < 0 ? lift[1] - 1 : lift[1] + 1), l = Math.hypot(b.x - a.x, b.z - a.z);
        d.teleportXZ(a.x + ((b.z - a.z) / l) * 45, a.z - ((b.x - a.x) / l) * 45, 0); return;
      }
      if (near === 'groomer') { d.mode('snowcat'); d.controllerManager.placeEntity('snowcat', 905, -1080, 2.6); return; } // (the Bünda, in the sun)
      if (near === 'road') { const p = d.vbd.pointAt(d.vbd.routes.find((r) => r.ref === '301'), road, {}); d.teleportXZ(p.x + p.dz * -45, p.z + p.dx * 45, 0); } else if (near === 'platz') d.teleport('platz'); else if (near === 'plough') d.teleportXZ(782, -1090, 0);
    }, { near: s.near, road: 9350, lift: s.lift, track: s.track }).catch((e) => console.log(name, e.message));
    if (s.spot) await page.evaluate(([x, z]) => __slopdavos.teleportXZ(x, z, 0), s.spot);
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
    if (!s.pov) await page.evaluate(([m, eye, look, fov, tight]) => {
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
