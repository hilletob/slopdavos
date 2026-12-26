import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { hudHush, hudSay } from './hud-kit.js';
import { MissionAudio } from './missions-fx.js';
import { fineFor } from './wef-pursuit.js';
import { francsText } from './economy.js';
import { tone } from './police-kit.js';
import { heliModel } from './own-heli.js';
import { wallOpacity, zoneLayer, zoneWall } from './wef-airspace-view.js';
import { AIRSPACE, AIR_TEXT, LIFT, SETDOWN, createAirspace, liftPath, lowerPath, patience, restAirspace, stepAirspace, wayOut } from './wef-airspace.js';

// js/wef-airspace-world.js
// (hud-kit)
// The closed airspace of the WEF in the open world (js/wef-airspace.js has the rules and the scene's times): the words on the radio, the
// wall while one flies, the ring on the map; on the last warning a helicopter of the air force comes up beside the player. Under the
// paraglider it then hangs over them, lets its hook down, folds the wing in and carries the pilot out (js/paraglide-free.js hold(), tow()),
// and behind the veil lowers them onto the field at the Bünda. A helicopter is escorted there. Nothing of this is built before
// somebody flies about during the WEF, and nothing runs outside it; a mission has the air to itself.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const UP = new THREE.Vector3(0, 1, 0), WINCH = new THREE.Vector3(-1.75, 2.75, 0.95), HANG = 1.36; // (the winch over the right door; the carabiners over the feet)
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');

/** The rotor as one hears it from below: noise, chopped by the blades */
class Rotor {
  constructor(audio) { this.fx = new MissionAudio(audio); this.nodes = null; }
  set(level) {
    if (level < 0.01 || !this.fx.live) { this.stop(); return; }
    const c = this.fx.audio.context;
    if (!this.nodes) {
      const src = this.fx._noiseSource(), low = c.createBiquadFilter(), chop = c.createGain(), out = c.createGain(), lfo = c.createOscillator(), depth = c.createGain();
      low.type = 'lowpass'; low.frequency.value = 420; chop.gain.value = 0.5; depth.gain.value = 0.45; lfo.type = 'sawtooth'; lfo.frequency.value = 17; out.gain.value = 0;
      lfo.connect(depth).connect(chop.gain); src.connect(low).connect(chop).connect(out).connect(this.fx.audio.mix); src.start(); lfo.start();
      this.nodes = { src, lfo, out, all: [src, low, chop, out, lfo, depth] };
    }
    this.nodes.out.gain.setTargetAtTime(level, c.currentTime, 0.12);
  }
  stop() {
    const n = this.nodes;
    if (!n) return;
    this.nodes = null;
    try { n.src.stop(); n.lfo.stop(); } catch { /* (its context is gone) */ }
    for (const o of n.all) o.disconnect();
  }
}

export function buildWefAirspace({ scene, controllers: cm, cameraSystem, eventWorld, missions, freeFlight, wallet, veil, teleport, mapSystem, audio, chase = () => {} }) {
  const watch = createAirspace(), sound = { audio: new MissionAudio(audio) }, rotor = new Rotor(audio);
  let wall = null, heli = null, act = null, said = -1, back = 0, prev = null;
  const on = () => { const now = eventWorld.now; return now?.event.id === 'wef' && now.phase === 'on' && !missions.run; };
  const beep = (bad) => tone(sound, bad ? [[880, 0, 0.12], [660, 0.16, 0.12], [880, 0.32, 0.12]] : [[740, 0, 0.09], [740, 0.14, 0.09]], { type: 'square', level: 0.035 });
  if (mapSystem) (mapSystem.overlays ||= []).push(zoneLayer(on));

  // --- The helicopter: flown towards a place, with the pilot's own speed on top ------------------------------------------------------
  function call(x, y, z) {
    if (!heli) {
      const m = heliModel('army'), group = new THREE.Group();
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6).translate(0, 0.5, 0), new THREE.MeshStandardNodeMaterial({ color: 0x22252a, roughness: 0.6 }));
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.12), new THREE.MeshStandardNodeMaterial({ color: 0xe0b01c, roughness: 0.5 }));
      const bundle = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 2).scale(0.85, 1.25, 0.6), new THREE.MeshStandardNodeMaterial({ color: 0xd2452a, roughness: 0.85 }));
      group.name = 'AirForce'; group.add(m.group, rope, hook, bundle); group.visible = false;
      rope.frustumCulled = false; bundle.castShadow = true;
      scene.add(group);
      heli = { ...m, root: group, rope, hook, bundle, p: new THREE.Vector3(), v: new THREE.Vector3(), yaw: 0, pitch: 0, roll: 0, on: false };
    }
    if (!heli.on) { heli.p.set(x, y, z); heli.v.set(0, 0, 0); heli.on = true; heli.root.visible = true; }
    heli.rope.visible = heli.hook.visible = heli.bundle.visible = false;
  }
  /** Towards (x, y, z), `k` how eagerly; facing `yaw` */
  function fly(dt, x, y, z, yaw, k) {
    const h = heli, e = 1 - Math.exp(-dt * k);
    _a.copy(h.p); h.p.lerp(_b.set(x, y, z), e);
    face(dt, _a, yaw);
  }
  function face(dt, was, yaw) {
    const h = heli;
    _a.copy(h.p).sub(was).divideScalar(Math.max(dt, 1e-3));
    const d = yaw - h.yaw, turn = d - Math.round(d / (Math.PI * 2)) * Math.PI * 2, s = Math.sin(h.yaw), c = Math.cos(h.yaw), e = Math.min(1, dt * 2);
    h.yaw += turn * Math.min(1, dt * 1.8);
    const ahead = _a.x * s + _a.z * c, side = _a.x * c - _a.z * s;
    h.v.lerp(_a, e);
    h.pitch += (clamp(ahead / 260, -0.12, 0.2) - h.pitch) * e; h.roll += (clamp(-side / 200 - turn * 0.12, -0.25, 0.25) - h.roll) * e;
  }
  const winch = (out) => out.copy(WINCH).applyQuaternion(_q.setFromEuler(_e.set(heli.pitch, heli.yaw, heli.roll, 'YXZ'))).add(heli.p);
  /** So that its winch hangs over (x, y, z) */
  function over(x, y, z) { winch(_b); heli.p.x += x - _b.x; heli.p.y += y - _b.y; heli.p.z += z - _b.z; }
  /** The rope from the winch down to `to` */
  function lay(to) {
    winch(_a); const L = _a.distanceTo(to), h = heli;
    h.rope.visible = h.hook.visible = true;
    h.rope.position.copy(to); h.rope.scale.set(1, Math.max(0.05, L), 1); h.rope.quaternion.setFromUnitVectors(UP, _b.copy(_a).sub(to).normalize());
    h.hook.position.copy(to);
  }
  function draw(dt, x, z) {
    const h = heli;
    if (!h?.on) return;
    h.group.position.copy(h.p); h.group.rotation.set(h.pitch, h.yaw, h.roll, 'YXZ');
    h.blades.rotation.y += dt * 24; h.tail.rotation.x += dt * 32;
    h.root.updateMatrixWorld(true);
    const at = cameraSystem.camera.position;
    rotor.set(0.34 * clamp(1 - (Math.hypot(h.p.x - at.x, h.p.y - at.y, h.p.z - at.z) - 14) / 420, 0, 1) ** 2);
  }
  /** It flies off, over whoever watches */
  function leave(dt) {
    const h = heli;
    if (!h?.on) return;
    back += dt;
    const u = wayOut(h.p.x, h.p.z), v = 6 + back * 9;
    _a.copy(h.p); h.p.x += u.x * v * dt; h.p.z += u.z * v * dt; h.p.y += (3 + back) * dt;
    h.p.y = Math.max(h.p.y, groundHeight(h.p.x, h.p.z) + 14);
    face(dt, _a.clone(), Math.atan2(u.x, u.z));
    h.rope.visible = h.hook.visible = h.bundle.visible = false;
    if (back > LIFT.leave) stow();
  }
  function stow() { if (heli) { heli.on = false; heli.root.visible = false; } rotor.stop(); }

  // --- The scene ------------------------------------------------------------------------------------------------------------------------
  const cam = { p: new THREE.Vector3(), look: new THREE.Vector3(), on: false, out: 0, q: new THREE.Quaternion() };
  function shoot(dt, x, y, z, lx, ly, lz, k) {
    const c = cameraSystem.camera;
    if (!cam.on) { cam.on = true; cam.p.copy(c.position); c.getWorldDirection(_a); cam.look.copy(c.position).addScaledVector(_a, 14); }
    const e = k >= 99 ? 1 : 1 - Math.exp(-dt * k);
    cam.p.lerp(_a.set(x, Math.max(y, groundHeight(x, z) + 1.7), z), e); cam.look.lerp(_a.set(lx, ly, lz), k >= 99 ? 1 : 1 - Math.exp(-dt * k * 2));
    c.position.copy(cam.p); c.lookAt(cam.look); c.updateMatrixWorld();
  }
  /** Back into the game's own camera within a moment */
  function release(dt) {
    if (!cam.out) return;
    cam.out = Math.max(0, cam.out - dt);
    const c = cameraSystem.camera, k = cam.out / 0.9, e = k * k * (3 - 2 * k);
    c.position.lerp(cam.p, e); c.quaternion.slerp(cam.q, e); c.updateMatrixWorld();
  }
  function begin() {
    const p = cm.entities.person.position, f = freeFlight.flight, u = wayOut(p.x, p.z);
    freeFlight.hold();
    chase();
    act = { phase: 'come', t: 0, u, side: Math.random() < 0.5 ? 1 : -1, yaw: cm.entities.person.heading, vx: Math.sin(f.heading) * f.gs, vz: Math.cos(f.heading) * f.gs, last: { x: p.x, z: p.z }, veiled: false };
    call(p.x - u.x * 120, p.y + 60, p.z - u.z * 120);
    hudSay(AIR_TEXT.seize, 'bad', 3.4); beep(true);
  }
  function step(dt) {
    const s = act, p = cm.entities.person.position, u = s.u;
    if (!freeFlight.active) { end(true); return; } // (a teleport, a mission, another vehicle: the wing was packed up, js/paraglide-free.js)
    s.t += dt;
    if (s.phase === 'come') {
      const k = clamp(s.t / LIFT.come, 0, 1), yaw = Math.atan2(s.vx, s.vz);
      if (dt > 0) { const e = Math.min(1, dt * 3); s.vx += ((p.x - s.last.x) / dt - s.vx) * e; s.vz += ((p.z - s.last.z) / dt - s.vz) * e; }
      s.last.x = p.x; s.last.z = p.z;
      heli.p.x += s.vx * dt; heli.p.z += s.vz * dt; // (with the wing)
      fly(dt, p.x - Math.cos(yaw) * WINCH.x, p.y + LIFT.high, p.z + Math.sin(yaw) * WINCH.x, yaw, 0.6 + 2.6 * k);
      const drop = clamp((k - 0.45) / 0.55, 0, 1), top = winch(_a).y;
      if (drop > 0) lay(new THREE.Vector3(p.x + (_a.x - p.x) * (1 - drop), top + (p.y + HANG - top) * drop, p.z + (_a.z - p.z) * (1 - drop)));
      shoot(dt, p.x + Math.cos(yaw) * 17 * s.side - Math.sin(yaw) * 8, p.y + 5, p.z - Math.sin(yaw) * 17 * s.side - Math.cos(yaw) * 8, p.x, p.y + 7.5, p.z, 1.8);
      if (s.t >= LIFT.come) { s.phase = 'air'; s.t = 0; s.from = { x: p.x, y: p.y, z: p.z, vx: s.vx, vz: s.vz }; s.eye = null; beep(false); }
      return;
    }
    if (s.phase === 'air') {
      const q = liftPath(s.from, u, s.t, groundHeight), to = Math.atan2(u.x, u.z), d = to - s.yaw;
      s.yaw += (d - Math.round(d / (Math.PI * 2)) * Math.PI * 2) * Math.min(1, dt * 1.2);
      freeFlight.tow({ ...q, heading: s.yaw, sway: 0.12 * Math.sin(s.t * 1.9) * (1 - 0.5 * q.away) });
      // (the helicopter over whoever hangs there, a little ahead while it gathers speed)
      const lean = 3.2 * Math.sin(Math.PI * Math.min(1, q.away * 1.15)); _a.copy(heli.p);
      const was = _a.clone(); over(p.x + u.x * lean, p.y + HANG + LIFT.rope, p.z + u.z * lean); face(dt, was, to);
      lay(_b.set(p.x, p.y + HANG, p.z).clone());
      heli.bundle.visible = q.fold > 0.9; heli.bundle.position.set(p.x - Math.sin(s.yaw) * 0.5, p.y + 0.95, p.z - Math.cos(s.yaw) * 0.5); heli.bundle.rotation.y = s.yaw;
      // (the camera goes along at first, then stays and watches them go)
      if (q.away < 0.22 || !s.eye) s.eye = { x: p.x + u.z * 19 * s.side + u.x * 12, y: p.y + 3, z: p.z - u.x * 19 * s.side + u.z * 12 };
      shoot(dt, s.eye.x, s.eye.y, s.eye.z, p.x, p.y + 6, p.z, 1.6);
      if (s.t >= LIFT.hook + LIFT.away - 0.6 && !s.veiled) { s.veiled = true; toField(s); }
      return;
    }
    // lowered onto the field
    const y = groundHeight(SETDOWN.x, SETDOWN.z), high = lowerPath(s.t);
    freeFlight.tow({ x: SETDOWN.x, y: y + high, z: SETDOWN.z, heading: SETDOWN.yaw, sway: 0.05 * Math.sin(s.t * 2), fold: 1 }, s.fresh); s.fresh = false;
    _a.copy(heli.p); const was = _a.clone(); over(SETDOWN.x, y + LIFT.from + 9, SETDOWN.z); face(dt, was, SETDOWN.yaw + 0.5);
    lay(new THREE.Vector3(p.x, p.y + HANG, p.z));
    heli.bundle.visible = true; heli.bundle.position.set(p.x - Math.sin(SETDOWN.yaw) * 0.5, p.y + 0.95, p.z - Math.cos(SETDOWN.yaw) * 0.5); heli.bundle.rotation.y = SETDOWN.yaw;
    const a = SETDOWN.yaw + 0.7;
    shoot(dt, SETDOWN.x + Math.sin(a) * 15, y + 2, SETDOWN.z + Math.cos(a) * 15, p.x, p.y + 1.2 + high * 0.25, p.z, s.cut ? 99 : 4); s.cut = false;
    if (s.t >= LIFT.down + 0.35) end(false);
  }
  /** The fine, and behind the veil to the field */
  function toField(s) {
    const fine = fineFor(wallet.francs, AIRSPACE);
    s.fine = fine;
    Promise.resolve(veil(() => {
      if (act !== s) return;
      pay(s);
      teleport(SETDOWN.x, SETDOWN.z, SETDOWN.yaw);
      s.phase = 'down'; s.t = 0; s.fresh = s.cut = true;
      freeFlight.tow({ x: SETDOWN.x, y: groundHeight(SETDOWN.x, SETDOWN.z) + LIFT.from, z: SETDOWN.z, heading: SETDOWN.yaw, sway: 0, fold: 1 }, true);
      heli.yaw = SETDOWN.yaw + 0.5; heli.pitch = heli.roll = 0; heli.p.set(SETDOWN.x, 0, SETDOWN.z);
    }, AIR_TEXT.veil)).then((ok) => { if (ok === false && act === s && s.phase === 'air') s.veiled = false; }); // (another veil was up: again in a moment)
  }
  function pay(s) { if (s.paid) return; s.paid = true; if (s.fine) wallet.spend(s.fine); }
  function end(broken) {
    const s = act;
    act = null; back = 0; prev = null;
    restAirspace(watch);
    if (cam.on) { cam.on = false; cam.q.copy(cameraSystem.camera.quaternion); cam.out = broken ? 0 : 0.9; }
    if (broken) { stow(); hudHush(); return; }
    freeFlight.pack();
    hudSay(AIR_TEXT.done(s.fine ? francsText(s.fine) : null), s.fine ? 'bad' : '', 5.5);
  }
  missions.beforeStart?.add(() => { if (act) end(true); else stow(); restAirspace(watch); if (wall) wall.visible = false; });

  // A helicopter: brought down behind the veil
  let escort = false;
  function bringDown() {
    const fine = fineFor(wallet.francs, AIRSPACE);
    escort = true;
    hudSay(AIR_TEXT.escort, 'bad', 3); beep(true);
    Promise.resolve(veil(() => {
      if (missions.run || cm.activeMode !== 'helicopter') return;
      if (fine) wallet.spend(fine);
      teleport(SETDOWN.x, SETDOWN.z, SETDOWN.yaw);
      cm.placeEntity('helicopter', SETDOWN.x, SETDOWN.z, SETDOWN.yaw);
      stow();
      hudSay(AIR_TEXT.done(fine ? francsText(fine) : null), fine ? 'bad' : '', 5.5);
    }, AIR_TEXT.veil)).finally(() => { escort = false; restAirspace(watch); });
  }

  // --- Every frame ------------------------------------------------------------------------------------------------------------------------
  function hear(e, who) {
    if (e.kind === 'near') { hudSay(AIR_TEXT.near(e.m), 'warn', 4); beep(false); }
    else if (e.kind === 'in') { hudSay(AIR_TEXT.in, 'bad', 2.4); beep(true); said = Infinity; }
    else if (e.kind === 'last') {
      hudSay(AIR_TEXT.last, 'bad', 2.2); beep(true); said = Infinity;
      const u = wayOut(who.x, who.z); back = 0; call(who.x + u.x * 330, who.y + 70, who.z + u.z * 330);
    } else if (e.kind === 'clear') { hudSay(AIR_TEXT.clear, 'ok', 3); back = 0; }
    else if (e.kind === 'seize') { if (cm.activeMode === 'helicopter') bringDown(); else begin(); }
  }
  function update(dt) {
    release(dt);
    if (act) { step(dt); draw(dt); return; }
    const free = on(), glider = free && freeFlight.gliding && freeFlight.flight?.phase === 'air', p = free ? cm.getActiveEntity().position : null;
    const flying = glider || (free && cm.activeMode === 'helicopter' && p.y - groundHeight(p.x, p.z) > AIRSPACE.low);
    if (!flying) {
      if (!escort) restAirspace(watch);
      prev = null;
      if (wall?.visible) wall.visible = false;
      if (heli?.on) { leave(dt); draw(dt); }
      return;
    }
    // (a jump on the map is no flight into the zone)
    if (prev && Math.hypot(p.x - prev.x, p.z - prev.z) > 60) restAirspace(watch);
    const vx = prev && dt > 0 ? (p.x - prev.x) / dt : 0, vz = prev && dt > 0 ? (p.z - prev.z) / dt : 0;
    prev = { x: p.x, z: p.z };
    stepAirspace(watch, p.x, p.z, dt);
    for (const e of watch.events.splice(0)) hear(e, p);
    if (act) { draw(dt); return; }
    const near = watch.gap < AIRSPACE.see;
    if (near && !wall) { wall = zoneWall(); scene.add(wall); wall.updateMatrixWorld(true); }
    if (wall) { wall.visible = near; wall.material.opacity = wallOpacity(watch.gap); }
    if (watch.inside && !escort) {
      const left = Math.ceil(patience(watch));
      if (said === Infinity) { if (watch.t > (watch.last ? AIRSPACE.last : 0) + 1.8) said = left + 1; } else if (left !== said) { said = left; hudSay(AIR_TEXT.left(left), 'bad', 1.2); }
    }
    if (heli?.on) {
      if (watch.last && watch.inside) {
        const yaw = cm.getActiveEntity().heading, s = Math.sin(yaw), c = Math.cos(yaw), out = glider ? 15 : 24, ahead = glider ? 6 : 12;
        if (Math.hypot(vx, vz) < 110) { heli.p.x += vx * dt; heli.p.z += vz * dt; }
        fly(dt, p.x + c * out + s * ahead, p.y + (glider ? 9 : 4), p.z - s * out + c * ahead, yaw, 0.95);
      } else leave(dt);
      draw(dt);
    }
  }
  const api = { update, watch, get scene() { return act?.phase ?? null; }, get wall() { return wall; }, get heli() { return heli; } };
  globalThis.__slopdavosAirspace = api; // (test hooks)
  return api;
}
