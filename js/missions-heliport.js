import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { painted } from './missions-props.js';
import { particles } from './missions-kit.js';
import { FX_SHARE } from './missions-fx.js';
import { Cast, OUTFITS, Poser } from './mission-people.js';
import { live, rescueHud } from './missions-blaulicht.js';
import { chime, num, tone, whistle, wrapPi } from './police-kit.js';
import { CarPool } from './mission-cars.js';
import { PAINTS, heliGlass, heliParts, heliSize, letterColour } from './heli-shapes.js';
import { msg } from './messages.js';
import { DUTY, FACING, NOSE, holding, lagoAt, offer, press, spotOf } from './missions-data-heliport.js';

// js/missions-heliport.js
// (hud-kit)
// The runtime of the marshaller by the lake (js/missions-data-heliport.js has the rules, js/event-wef-heliport.js the
// field): one feature, `lago`. The helicopters circle, come in, hover and sink with the snow flying under them; the
// player's arms give the signals; the guests walk behind; a black car waits on the mats before every pad.

const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, k) => a + (b - a) * k, smooth = (k) => k * k * (3 - 2 * k);
const floor = (_o, x, z) => groundHeight(x, z);
const LAKE = lagoAt(120, -230), MODELS = ['m02', 'f01', 'm04', 'f02'];

/** A list of coloured pieces as one geometry with vertex colours */
const merged = (list) => mergeGeometries(list.map(({ geometry, hex }) => { const g = painted(geometry.index ? geometry.toNonIndexed() : geometry, hex); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; }));

/** The registration on either side of the boom, as one mesh */
function letters({ text, spots }, hull) {
  const c = document.createElement('canvas'); c.width = 336; c.height = 80;
  const x = c.getContext('2d'); x.fillStyle = letterColour(hull); x.font = '700 72px Helvetica, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 168, 43, 330);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const geometry = mergeGeometries(spots.map((q) => new THREE.PlaneGeometry(q.w, q.h).rotateY(q.yaw).translate(q.x, q.y, q.z)));
  return { geometry, material: new THREE.MeshStandardNodeMaterial({ map, transparent: true, alphaTest: 0.3, roughness: 0.6 }) };
}

const lago = {
  setup(run) {
    const cm = run.hooks.controllerManager, w = run.lago = { t: 0, looks: {}, helis: [], down: false, arms: [0, 0, 0], blow: 0 }, rig = cm.entities.person.rig;
    const body = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15, side: THREE.DoubleSide }), rotor = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
    for (const who of new Set(DUTY.flights.map((f) => f[1]))) { const [kind, look] = PAINTS[who], P = heliParts(kind, look); w.looks[who] = { hull: merged(P.body), blades: merged(P.blades), tail: merged(P.tail), glass: P.glass.length ? mergeGeometries(P.glass.map((g) => (g.index ? g.toNonIndexed() : g))) : null, letters: P.reg ? letters(P.reg, look.hull) : null, hub: P.hub, tailHub: P.tailHub, size: heliSize(kind) }; }
    w.helis = DUTY.flights.map(([, who], i) => {
      const L = w.looks[who], g = new THREE.Group(), hull = new THREE.Mesh(L.hull, body), blades = new THREE.Mesh(L.blades, rotor), tail = new THREE.Mesh(L.tail, rotor);
      blades.position.set(...L.hub); tail.position.set(...L.tailHub); g.rotation.order = 'YXZ'; g.add(hull, blades, tail);
      if (L.glass) g.add(new THREE.Mesh(L.glass, heliGlass()));
      if (L.letters) g.add(new THREE.Mesh(L.letters.geometry, L.letters.material));
      for (const m of [hull, blades]) { m.castShadow = true; m.receiveShadow = m === hull; }
      run.group.add(g);
      const solid = { x: 0, z: -1e6, prevX: 0, prevZ: -1e6, y: 0, sin: Math.sin(NOSE), cos: Math.cos(NOSE), halfW: 1.2, halfL: (L.size.front - L.size.back) / 2 - 0.6, mass: 6000, vx: 0, vz: 0, angularVel: 0, parked: 'mission' };
      run.hooks.trafficBodies?.push(solid); run.trafficBodies.push(solid);
      return { g, blades, tail, L, solid, spin: 1, x: 0, y: 0, z: 0, yaw: NOSE, pitch: 0, roll: 0, sound: { on: false, x: 0, y: 0, z: 0, speed: 0, load: 0.5, heading: 0 }, i };
    });
    run.cleanups.push(() => { for (const L of Object.values(w.looks)) { L.hull.dispose(); L.blades.dispose(); L.tail.dispose(); L.glass?.dispose(); L.letters?.geometry.dispose(); L.letters?.material.map.dispose(); L.letters?.material.dispose(); } });
    const sources = run.hooks.audio?.sources;
    if (sources) { sources.helicopters = w.helis.map((h) => h.sound); run.cleanups.push(() => { sources.helicopters = null; }); }
    // where it would touch down: a disc on the snow, green on the ring's middle
    w.disc = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.95, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: '#4ade80', transparent: true, opacity: 0.95, depthWrite: false }));
    w.cross = new THREE.Mesh(new THREE.RingGeometry(DUTY.perfect - 0.08, DUTY.perfect + 0.08, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false }));
    w.disc.visible = w.cross.visible = false; w.disc.renderOrder = 3; run.group.add(w.disc, w.cross);
    w.cars = new CarPool(run, { kinds: { suv: DUTY.flights.length }, bodies: 6 });
    // the marshaller's arms
    w.poser = Object.assign(Object.create(Poser.prototype), { rig, saved: new Float32Array(rig.pose.length) });
    w.pose = (dt, p) => lago.pose(run, dt, p, cm); cm.personPoser = w.pose;
    run.cleanups.push(() => { cm.entities.person.slopePitch = 0; });
    w.hold = () => {}; // (the feet stand while the arms speak)
    run.cleanups.push(() => { if (cm.personPoser === w.pose) cm.personPoser = null; if (cm.personDriver === w.hold) cm.personDriver = null; });
    const cast = w.cast = new Cast(run, 12), dress = OUTFITS.evCoat ? 'evCoat' : 'own';
    w.guests = Array.from({ length: 12 }, (_, i) => ({ f: cast.add({ model: MODELS[i % 4], outfit: i % 5 === 4 ? 'own' : dress, seed: 0.2 + i * 0.061, female: i % 2 === 1, tall: 0.96 + (i % 4) * 0.025 }), q: null }));
    w.hud = rescueHud(run, [{ id: 'fuel', label: 'Fuel of the next', tone: 'ok' }, { id: 'ring', label: 'Off the middle', tone: 'ok' }, { id: 'height', label: 'Height', tone: 'info' }]);
    run.hints([[['W', 'A', 'S', 'D'], 'walk · at the cube: away, left, towards you, right'], [['Space'], 'call in · hold: down · clear for take-off']]);
    run.listen(window, 'keyup', (e) => { if (e.code === 'Space') w.down = false; });
    run.button('up', null);
    const label = () => ({ call: 'Call it in', off: 'Clear for take-off', down: 'hold: down' })[offer(run.state?.game || EMPTY)?.kind] || 'Signal';
    run.actions([{ id: 'lago-act', role: 'act', kind: 'hold', label, touchLabel: () => ({ call: 'Call in', off: 'Take-off', down: 'Down' })[offer(run.state?.game || EMPTY)?.kind] || 'Signal', icon: 'i-hand', keyboard: false, hint: false, run: (on) => lago.act(run, on) }], { replace: false });
  },
  reset(run) {
    const w = run.lago;
    w.hud.root.hidden = false; w.hud.clear(); run.workParticles?.clear(); w.down = false; w.offered = '';
    for (const h of w.helis) { h.spin = 1; const p = lago.orbit(h.i, 0); Object.assign(h, p); }
    for (const v of w.guests) { v.q = null; v.f.shown = false; }
    w.carsAt = w.helis.map(() => null);
  },
  key(run, e) {
    if (e.code !== 'Space' || run.phase === 'intro') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) lago.act(run, true);
  },
  act(run, on) {
    const w = run.lago, g = run.state?.game;
    w.down = on;
    if (!on || !g || run.phase !== 'running') return;
    if (!g.guiding && !press(g)) w.hud.flash(holding(g).length ? 'Go to the yellow cube of a free pad' : 'Nothing to signal here', '', 1.2);
  },
  /** Where flight i circles over the lake at time t */
  orbit(i, t) {
    const a = t * 0.24 + i * 2.1, r = 88 + (i % 3) * 16, x = LAKE.x + Math.sin(a) * r, z = LAKE.z + Math.cos(a) * r;
    return { x, z, y: groundHeight(LAKE.x, LAKE.z) + 46 + (i % 4) * 9, yaw: a + Math.PI / 2, pitch: 0.05, roll: -0.24 };
  },
  update(run, _ctx, _dt, cm) {
    const w = run.lago, g = run.state?.game, p = cm.entities.person, k = cm.keys, on = !!g?.guiding && live(run);
    if (!g) return;
    const sig = run.state.sig;
    sig.x = on ? clamp(num(k.right) - num(k.left), -1, 1) : 0; sig.y = on ? clamp(num(k.forward) - num(k.backward), -1, 1) : 0; sig.down = on && w.down ? 1 : 0;
    const drive = on ? w.hold : null;
    if (cm.personDriver !== drive) { cm.personDriver = drive; run.hooks.actions?.notify(); }
    if (on) {
      const s = spotOf(g.guiding.pad), q = lagoAt(s.t, s.s), e = 1 - Math.exp(-_dt * 6);
      p.speed = 0; p.position.x += (q.x - p.position.x) * e; p.position.z += (q.z - p.position.z) * e; p.position.y = cm.getGroundHeight(p.position.x, p.position.z, 'person', p.position.y);
      p.heading += wrapPi(FACING - p.heading) * e;
    }
    // (the eyes follow it up while it hangs high)
    p.slopePitch = (p.slopePitch || 0) + ((on ? -0.05 - 0.13 * clamp(g.guiding.h / DUTY.top, 0, 1) : 0) - (p.slopePitch || 0)) * (1 - Math.exp(-_dt * 3));
    const o = offer(g)?.kind || '';
    if (o !== w.offered) { w.offered = o; run.hooks.actions?.notify(); }
  },
  /** The controllers' personPoser: walking as ever; at the cube the arms */
  pose(run, dt, p, cm) {
    const w = run.lago, g = run.state?.game, air = p.position.y - cm.getGroundHeight(p.position.x, p.position.z, 'person', p.position.y);
    p.rig.update(dt, p.position.x, p.position.z, p.heading, (c, x, z, near) => c.getGroundHeight(x, z, 'person', near), cm, air > 0.02 ? air : 0);
    if (!g || !run.state.sig) return;
    const on = g.guiding ? 1 : 0, S = run.state.sig, A = w.arms, e = Math.min(1, dt * 7);
    w.k = mix(w.k || 0, on, Math.min(1, dt * 5)); A[0] += (S.x - A[0]) * e; A[1] += (S.y - A[1]) * e; A[2] += (S.down - A[2]) * e;
    if (w.k < 0.02) return;
    const H = p.heading, fx = Math.sin(H), fz = Math.cos(H), rx = -fz, rz = fx, wave = Math.sin(w.t * 6.5), y = p.position.y;
    for (const i of [0, 1]) {
      // (0: the left arm) out to the sides; to the side it shall go: that arm lies still, the other one beckons over the head
      const side = i ? 1 : -1, off = clamp(-A[0] * side, 0, 1), fwd = Math.max(0, A[1]), back = Math.max(0, -A[1]), dn = A[2];
      const out = 0.72 - 0.4 * off * (0.5 + 0.5 * wave) - 0.42 * Math.max(fwd, back), up = 1.42 + off * (0.35 + 0.28 * wave) + back * (0.28 + 0.24 * wave) - fwd * (0.02 - 0.2 * wave) - dn * (0.3 + 0.24 * wave), front = 0.08 + fwd * (0.45 + 0.12 * wave) + back * 0.3;
      _a.set(p.position.x + rx * side * out + fx * front, y + up, p.position.z + rz * side * out + fz * front);
      w.poser.reach(i, _a, _b.set(rx * side * 0.6 - fx * 0.2, -0.8, rz * side * 0.6 - fz * 0.2), w.k);
    }
  },
  after(run, ctx, dt) {
    const w = run.lago, g = run.state?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt;
    for (const e of g.events.splice(0)) lago.event(run, g, e);
    for (const h of w.helis) lago.fly(run, g, g.flights[h.i], h, dt);
    // the guests
    const all = g.flights.flatMap((f) => (f.state === 'guests' ? f.people.filter((q) => !q.in) : []));
    for (const v of w.guests) if (v.q && !all.includes(v.q)) { v.q = null; v.f.shown = false; }
    for (const q of all) {
      let v = w.guests.find((o) => o.q === q);
      if (!v) { v = w.guests.find((o) => !o.q); if (!v) break; v.q = q; const p = lagoAt(q.t, q.s); v.f.place(p.x, p.z, NOSE, floor); v.f.shown = true; }
      const p = lagoAt(q.t, q.s), dx = p.x - v.f.x, dz = p.z - v.f.z, toward = q.v > 0.2 && Math.hypot(dx, dz) > 0.002 ? Math.atan2(dx, dz) : Math.atan2(ctx.x - p.x, ctx.z - p.z);
      v.f.step(dt, p.x, p.z, v.f.yaw + wrapPi(toward - v.f.yaw) * Math.min(1, dt * 6), floor);
      if (q.photo) { const s = Math.sin(v.f.yaw), c = Math.cos(v.f.yaw), y = groundHeight(p.x, p.z) + 1.62; for (const i of [0, 1]) v.f.reach(i, _a.set(p.x + s * 0.42 + c * (i ? -0.09 : 0.09), y, p.z + c * 0.42 - s * (i ? -0.09 : 0.09)), _b.set(c * (i ? -1 : 1), -0.8, -s * (i ? -1 : 1)), 1); }
    }
    w.cast.flush();
    lago.cars(run, g, dt);
    // the disc under the one that is coming down
    const f = g.guiding, d = f ? Math.hypot(f.u, f.v) : 0;
    w.disc.visible = w.cross.visible = !!f && run.phase !== 'intro';
    if (f) {
      const p = lagoAt(f.pad.t + f.u, f.pad.s + f.v), q = lagoAt(f.pad.t, f.pad.s);
      w.disc.position.set(p.x, groundHeight(p.x, p.z) + 0.13, p.z); w.cross.position.set(q.x, groundHeight(q.x, q.z) + 0.11, q.z);
      w.disc.material.color.set(d < DUTY.perfect ? '#4ade80' : d < DUTY.good ? '#ffc83d' : '#ff6a5a');
    }
    run.workParticles?.update(dt, ctx.camera);
    if (run.phase === 'intro') return;
    const next = f || holding(g)[0], fuel = next ? clamp(next.fuel, 0, 1) : 1, left = next ? Math.ceil(next.fuel * DUTY.fuelS) : 0;
    w.hud.update(dt, { points: g.points, mult: g.mult, rows: {
      fuel: { hidden: !next, f: fuel, colour: fuel > 0.5 ? '#4ade80' : fuel > 0.25 ? '#ffc83d' : '#ff6a5a', low: fuel < 0.25, text: `${Math.max(0, left)} s` },
      ring: { hidden: !f, f: f ? 1 - clamp(d / DUTY.ring, 0, 1) : 0, colour: d < DUTY.perfect ? '#4ade80' : d < DUTY.good ? '#ffc83d' : '#ff6a5a', text: f ? `${d.toFixed(1)} m` : '–' },
      height: { hidden: !f, f: f ? f.h / DUTY.top : 0, text: f ? `${f.h.toFixed(f.h < 3 ? 1 : 0)} m` : '–' }
    } });
  },
  fly(run, g, f, h, dt) {
    const w = run.lago, was = h.y, px = h.x, pz = h.z, seen = f.state !== 'away' && f.state !== 'gone';
    h.g.visible = seen; h.sound.on = seen && run.phase !== 'intro';
    let grounded = false;
    if (f.state === 'hold' || f.state === 'away') Object.assign(h, lago.orbit(h.i, w.t));
    else if (f.pad) {
      const at = lagoAt(f.pad.t + f.u, f.pad.s + f.v), y0 = groundHeight(at.x, at.z) + 0.05;
      if (f.state === 'in') {
        // (from wherever it circled round the field's far side, down to the hover, the nose coming round to the way)
        h.from ??= { x: h.x, y: h.y, z: h.z, yaw: h.yaw };
        const k = smooth(clamp(f.k / DUTY.inS, 0, 1)), back = lagoAt(f.pad.t + 16, f.pad.s + 78), q = 1 - k;
        h.x = q * q * h.from.x + 2 * q * k * back.x + k * k * at.x; h.z = q * q * h.from.z + 2 * q * k * back.z + k * k * at.z; h.y = mix(h.from.y, y0 + DUTY.top, k);
        const v = Math.hypot(h.x - px, h.z - pz) / dt, to = k < 0.7 && v > 2 ? Math.atan2(h.x - px, h.z - pz) : NOSE;
        h.yaw += wrapPi(to - h.yaw) * Math.min(1, dt * 2.2); h.pitch = mix(h.pitch, k > 0.55 ? -0.16 * Math.sin((k - 0.55) / 0.45 * Math.PI) : 0.08, Math.min(1, dt * 3)); h.roll *= 1 - Math.min(1, dt * 2);
      } else {
        h.from = null;
        const off = f.state === 'off' ? clamp(f.k / DUTY.offS, 0, 1) : 0, out = lagoAt(f.pad.t + f.u - 30 * off * off, f.pad.s + f.v - 190 * off * off * off);
        h.x = out.x; h.z = out.z; h.y = y0 + (f.state === 'off' ? 46 * smooth(off) : f.h);
        grounded = f.state !== 'off' && f.h < 0.05;
        h.yaw += wrapPi(NOSE - h.yaw) * Math.min(1, dt * 3);
        const e = Math.min(1, dt * 4);
        h.pitch += ((grounded ? 0 : f.state === 'off' ? 0.2 * off : clamp(-(f.asked?.y || 0) * 0.1 - f.vv * 0.03, -0.16, 0.16)) - h.pitch) * e;
        h.roll += ((grounded ? 0 : clamp(-(f.asked?.x || 0) * 0.1 + f.vu * 0.03, -0.16, 0.16)) - h.roll) * e;
      }
    }
    h.spin = mix(h.spin, grounded ? (f.state === 'ready' ? 0.75 : 0.35) : 1, Math.min(1, dt * 0.7));
    h.g.position.set(h.x, h.y, h.z); h.g.rotation.set(h.pitch, h.yaw, h.roll);
    h.blades.rotation.y -= dt * 27 * h.spin; h.tail.rotation.x += dt * 60 * h.spin;
    Object.assign(h.sound, { x: h.x, y: h.y + 2, z: h.z, speed: Math.min(60, Math.hypot(h.x - px, h.z - pz) / Math.max(dt, 1e-3)), load: grounded ? 0.12 : 0.55 + clamp((h.y - was) / Math.max(dt, 1e-3) * 0.08, -0.2, 0.35), heading: h.yaw });
    const B = h.solid, solid = grounded || (f.state === 'guide' && f.h < 2);
    const mid = (h.L.size.front + h.L.size.back) / 2, bx = solid ? h.x + Math.sin(NOSE) * mid : 0, bz = solid ? h.z + Math.cos(NOSE) * mid : -1e6;
    Object.assign(B, { x: bx, z: bz, prevX: bx, prevZ: bz, y: h.y });
    // the snow under it
    const height = h.y - groundHeight(h.x, h.z);
    if (!seen || grounded || height > 13 || !f.pad) return;
    h.blow = (h.blow || 0) + dt * 70 * FX_SHARE * (1 - height / 14);
    while (h.blow > 1) {
      h.blow--;
      const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 4, x = h.x + Math.sin(a) * r, z = h.z + Math.cos(a) * r, v = 6 + Math.random() * 6;
      particles(run).spawn({ x, y: groundHeight(x, z) + 0.15, z, vx: Math.sin(a) * v, vy: 0.5 + Math.random() * 1.8, vz: Math.cos(a) * v, gravity: 1.2, life: 0.9 + Math.random() * 0.7, size0: 0.35, size1: 1.5, r: 0.93, g: 0.95, b: 0.98, alpha: 0.32 * (1 - height / 16) });
    }
  },
  /** The black cars: up the mats when a helicopter is called in, away with the last guest */
  cars(run, g, dt) {
    const w = run.lago, list = [];
    for (const f of g.flights) {
      let c = w.carsAt[f.i];
      if (!c && f.pad && f.state !== 'gone') c = w.carsAt[f.i] = { t: -4, s: -1.3, v: 0, yaw: 0 };
      if (!c || c.off) continue;
      const stay = ['in', 'guide', 'down', 'guests'].includes(f.state), to = stay ? f.pad.t : 200, room = to - c.t;
      const want = stay ? Math.min(12, Math.sqrt(Math.max(0, 2 * 3.5 * room))) : 11;
      c.v += clamp(want - c.v, -6 * dt, 4 * dt); c.t += c.v * dt; if (stay && c.t > to) { c.t = to; c.v = 0; }
      const s0 = c.s; c.s = mix(c.s, stay && room < 14 ? 1.3 : -1.3, Math.min(1, dt * (c.v > 0.5 ? 1.4 : 0)));
      if (c.t > 188) { c.off = true; continue; }
      const p = lagoAt(c.t, c.s), way = Math.atan2(lagoAt(1).x - lagoAt(0).x, lagoAt(1).z - lagoAt(0).z), yaw = way - (c.v > 0.5 ? Math.atan2((c.s - s0) / dt, c.v) : 0) * 1;
      c.yaw += (wrapPi(yaw - way) - c.yaw) * Math.min(1, dt * 5);
      list.push({ body: 'suv', paint: 0x0c0d10, x: p.x, y: groundHeight(p.x, p.z) + 0.07, z: p.z, yaw: way + c.yaw, speed: c.v, brake: stay && room < 12 });
    }
    w.cars.draw(list, dt);
  },
  event(run, g, e) {
    const w = run.lago, S = (x, c = '', s = 1.6) => w.hud.flash(x, c, s), near = (k) => k === 0 ? 'is-gold' : k === 1 ? 'is-good' : '';
    if (e.kind === 'hold') S('One more over the lake', '', 1.4);
    else if (e.kind === 'called') { whistle(run); S(msg('Pad {n}: on the approach', 'Platz {n}: im Anflug', { n: e.f.pad.n }), 'is-good'); }
    else if (e.kind === 'over') S('It hovers: to the cube!', '', 1.4);
    else if (e.kind === 'guide') S('It is watching your arms', 'is-good', 1.4);
    else if (e.kind === 'landed') { chime(run, e.grade < 2); S([msg('On the spot!  +{p}', 'Auf den Punkt!  +{p}', { p: e.points }), msg('Well down  +{p}', 'Sauber gelandet  +{p}', { p: e.points }), msg('Down, {m} m off  +{p}', 'Unten, {m} m daneben  +{p}', { m: e.metres.toFixed(1), p: e.points })][e.grade], near(e.grade), 2); run.audio?.thump?.(0.25); }
    else if (e.kind === 'around') { chime(run, false); S(msg('Beside the ring: once more  {p}', 'Neben dem Ring: noch einmal  {p}', { p: e.points }), 'is-bad', 1.9); }
    else if (e.kind === 'door') S('The door opens: fetch the guests', '', 1.4);
    else if (e.kind === 'lead') S('"After you!"', 'is-good', 1.1);
    else if (e.kind === 'photo') S('Somebody stops for a photograph', 'is-bad', 1.5);
    else if (e.kind === 'in') tone(run, [[700, 0, 0.05], [520, 0.05, 0.08]], { level: 0.06 });
    else if (e.kind === 'ready') { chime(run); S('All in the car', 'is-good', 1.3); }
    else if (e.kind === 'off') { whistle(run); S(msg('Cleared for take-off  +{p}', 'Start frei  +{p}', { p: e.points }), 'is-good'); }
    else if (e.kind === 'miss') { chime(run, false); S(msg('Traffic on the approach! That was close  {p}', 'Verkehr im Anflug! Das war knapp  {p}', { p: e.points }), 'is-bad', 2); }
    else if (e.kind === 'tail') { chime(run, false); S(msg('Never behind it: the tail rotor!  {p}', 'Nie dahinter durch: der Heckrotor!  {p}', { p: e.points }), 'is-bad', 2.2); }
    else if (e.kind === 'under') S(msg('Out from under it!  {p}', 'Weg da unten!  {p}', { p: e.points }), 'is-bad', 1.8);
    else if (e.kind === 'low') { tone(run, [[880, 0, 0.1], [880, 0.18, 0.1]], { type: 'square', level: 0.04 }); S(msg('Fuel for {s} s only', 'Treibstoff nur noch für {s} s', { s: DUTY.warnS }), 'is-bad', 1.8); }
    else if (e.kind === 'away') { chime(run, false); S(msg('It has flown on to St. Moritz  {p}', 'Er ist nach St. Moritz ausgewichen  {p}', { p: e.points }), 'is-bad', 2); }
    else if (e.kind === 'done') S('The field is empty', 'is-gold', 3);
  }
};
const EMPTY = { flights: [], me: { t: 0, s: 0 }, guiding: null };

export const HELIPORT_FEATURES = { lago };
