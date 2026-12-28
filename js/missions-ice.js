import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { EISSTADION, trackOutline, pointInRing } from './landmark-buildings-data.js';
import { TRACK, RINK, HOCKEY, rinkWorld } from './missions-data-ice.js';

// js/missions-ice.js
// (hud-kit)
// What the missions on the ice share (js/missions-skating.js, js/missions-hockey.js, js/missions-zamboni.js): the skater's
// pose and his blades, the height of the ice, the rink's shape and markings, the stands, the rink's sounds.

/** run.hints(list) that keep the jump's entry in the register beside them (and `down`'s): the hints hide the game's own, but
 *  the button is the mission's here, and on a touch screen the texts call Space by its name (js/actions.js keyText) */
export function jumpHints(run, list, down = false) {
  const entry = (id, label, key) => ({ id, kind: 'hold', input: id, label, keys: [key], keyboard: false, hint: false });
  return run.actions([...list.map(([kbd, label]) => ({ kind: 'hint', kbd, label })), entry('up', 'Jump', 'Space'), ...(down ? [entry('down', 'Descend', 'KeyQ')] : [])], { replace: true });
}

/** The touch screens' action button ("Jump") relabelled for the mission; given back at the end */
export function touchLabel(run, text) { run.button('up', text); }

/** The rising edge of a held key action (keys.up: Space, E, the touch button) */
export function edge(run, cm, action = 'up') {
  const on = !!cm.keys[action];
  const key = `_edge_${action}`;
  const was = !!run[key];
  run[key] = on;
  return on && !was;
}

// =====================================================================================================================
// The skater's pose: the skinned person's bones written straight into its PersonRig (js/pedestrians.js) — the same
// joints and helpers its walk uses (bind joints, writeBone, two-bone leg IK), posed for the ice
const BONE = { PELVIS: 0, CHEST: 1, HEAD: 2 };
const LIMB = { upperArm: [3, 5], forearm: [4, 6], thigh: [7, 11], foot: [9, 13], toe: [10, 14] };
const SIDES = [1, -1];
const ARM_BIND_ABDUCTION = 0.14, ANKLE_H = 0.08, FOREARM = 0.255;
export const BLADE_H = 0.09; // m: the boot's sole over the ice
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const _q = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _qP = new THREE.Quaternion(), _qC = new THREE.Quaternion(), _qU = new THREE.Quaternion(), _qF = new THREE.Quaternion();
const _pel = new THREE.Vector3(), _ch = new THREE.Vector3(), _v = new THREE.Vector3(), _sh = new THREE.Vector3(), _hip = new THREE.Vector3(), _t = new THREE.Vector3(), _an = new THREE.Vector3();
const qX = (o, a) => o.setFromAxisAngle(AX, a), qY = (o, a) => o.setFromAxisAngle(AY, a), qZ = (o, a) => o.setFromAxisAngle(AZ, a);

/**
 * Poses `rig` as a skater standing on the ice at (x, y, z) facing `yaw`. o: crouch 0-1 (how low and flat), phase (the
 * stroke's, rad: the legs push out in turn), push 0-1 (how hard), lean (rad, into the turn: positive to the left),
 * arms 'swing' | 'back' | 'stick' | 'broom', lunge 0-1 (the curling delivery: the front knee deep, the back leg out
 * behind). Returns the feet { x, y, z, yaw } (the blades) and the hands (the stick, the broom): the rig's own objects,
 * written afresh by its next pose.
 */
export function poseSkater(rig, x, y, z, yaw, o = {}) {
  const s = rig.s, j = rig.bind, own = (rig.skating ??= { feet: [{}, {}], hands: [new THREE.Vector3(), new THREE.Vector3()] });
  const crouch = o.crouch ?? 0.6, phase = o.phase ?? 0, push = o.push ?? 0, lean = o.lean ?? 0, lunge = o.lunge ?? 0;
  rig.x = x; rig.z = z; rig.yaw = yaw; rig.placed = true; rig.gait = 0; rig.run = 0; rig.speed = 0;
  const lx = Math.cos(yaw), lz = -Math.sin(yaw); // the skater's left
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  // the pelvis: low and tipped forward, swaying over the gliding leg, leaning into the turn
  // (the weight over the foot that glides, away from the one that pushes; the shoulders a little after the hips: js/character/moves.js skating())
  const w = Math.sin(phase) * push * (1 - lunge), late = Math.sin(phase - 0.35) * push * (1 - lunge), held = o.arms === 'stick' || o.arms === 'broom' ? 0.3 : o.arms === 'back' ? 0.4 : 1;
  const sway = -0.12 * w, bob = 0.03 * Math.cos(2 * phase) * push * (1 - lunge);
  const tilt = 0.06 + 0.62 * crouch + 0.25 * lunge;
  const h = (0.955 - 0.25 * crouch - 0.28 * lunge + bob) * s + BLADE_H;
  qY(_qP, yaw).multiply(qZ(_q, -lean)).multiply(qX(_q, tilt)).multiply(qY(_q, 0.14 * w)).multiply(qZ(_q, 0.1 * w));
  _pel.set(x + lx * (sway + Math.sin(lean) * h * 0.85) - fx * 0.05 * crouch, y + h * Math.cos(lean), z + lz * (sway + Math.sin(lean) * h * 0.85) - fz * 0.05 * crouch);
  rig.pelvisY = _pel.y;
  rig.writeBone(BONE.PELVIS, _qP, _pel);
  // the chest flat over the knees, the head up looking ahead
  _qC.copy(_qP).multiply(qX(_q, 0.12 + 0.42 * crouch + 0.2 * lunge)).multiply(qY(_q, -0.5 * late * held)).multiply(qZ(_q, -0.18 * late * held));
  _ch.copy(j[BONE.CHEST]).sub(j[BONE.PELVIS]).multiplyScalar(s).applyQuaternion(_qP).add(_pel);
  rig.writeBone(BONE.CHEST, _qC, _ch);
  qY(_qa, yaw).multiply(qZ(_q, -lean * 0.5)).multiply(qX(_q, 0.1 - 0.15 * crouch));
  _v.copy(j[BONE.HEAD]).sub(j[BONE.CHEST]).multiplyScalar(s).applyQuaternion(_qC).add(_ch);
  rig.writeBone(BONE.HEAD, _qa, _v);
  // arms
  for (let i = 0; i < 2; i++) {
    const side = SIDES[i];
    let flex, elbow, abd;
    if (o.arms === 'back') { flex = -0.35; elbow = 1.1; abd = 0.02; }
    else if (o.arms === 'stick' || o.arms === 'broom') { flex = (o.arms === 'broom' ? 0.45 + 0.6 * crouch : 1.05) + (i ? 0.2 : 0); elbow = 0.65; abd = side * 0.05 + 0.08; }
    else { const sw = side * late, on = Math.max(0, sw), off = Math.max(0, -sw); flex = 0.3 + 0.4 * crouch + on * 0.75 - off * 1.35; elbow = 0.5 + on * 0.75 - off * 0.15; abd = 0.14 - on * 0.3 + off * 0.3; } // (ahead across the chest, behind out to the side)
    _sh.copy(j[LIMB.upperArm[i]]).sub(j[BONE.CHEST]).multiplyScalar(s).applyQuaternion(_qC).add(_ch);
    _qU.copy(_qC).multiply(qZ(_q, side * (abd - ARM_BIND_ABDUCTION))).multiply(qX(_q, -flex));
    rig.writeBone(LIMB.upperArm[i], _qU, _sh);
    _v.copy(j[LIMB.forearm[i]]).sub(j[LIMB.upperArm[i]]).multiplyScalar(s).applyQuaternion(_qU).add(_sh);
    _qF.copy(_qU).multiply(qX(_q, -elbow));
    rig.writeBone(LIMB.forearm[i], _qF, _v);
    own.hands[i].set(0, -FOREARM * s, 0).applyQuaternion(_qF).add(_v);
  }
  // legs: the stroke pushes one foot out to the side and back, the other glides under the body; the delivery's lunge
  for (let i = 0; i < 2; i++) {
    const side = SIDES[i];
    const p = phase + (i ? Math.PI : 0);
    // (pushed out over its inner edge, off the ice only on its way back in; the other stands under the body meanwhile)
    const sn = Math.sin(p), out = Math.max(0, sn) ** 1.3 * push, glides = Math.max(0, -sn) * push, lift = sn > 0 && Math.cos(p) < 0 ? Math.max(0, -Math.sin(2 * p)) * push : 0;
    let lat = side * (0.12 + 0.42 * out - 0.05 * glides), back = -0.3 * out + 0.08 * glides + 0.08 * crouch, up = 0.08 * lift, roll = side * 0.34 * out;
    if (lunge) { roll = 0; // (the left foot slides in front under the body, the right trails behind)
      if (i === 0) { lat = 0.05; back = 0.35 * lunge; up = 0; } else { lat = -0.18; back = -1.05 * lunge; up = 0; }
    }
    const footYaw = yaw + side * (0.08 + 0.42 * out);
    _t.set(x + lx * (lat + Math.sin(lean) * 0.25) + fx * back, y + BLADE_H + ANKLE_H * s + up, z + lz * (lat + Math.sin(lean) * 0.25) + fz * back);
    _hip.copy(j[LIMB.thigh[i]]).sub(j[BONE.PELVIS]).multiplyScalar(s).applyQuaternion(_qP).add(_pel);
    rig.feet[i].contact = 1;
    _an.copy(rig.solveLeg(i, _hip, _t, footYaw));
    const pitch = lunge && i === 1 ? 0.9 * lunge : 2.2 * up;
    qY(_qa, footYaw).multiply(qX(_q, pitch)).multiply(qZ(_q, roll));
    rig.writeBone(LIMB.foot[i], _qa, _an);
    _v.copy(j[LIMB.toe[i]]).sub(j[LIMB.foot[i]]).multiplyScalar(s).applyQuaternion(_qa).add(_an);
    rig.writeBone(LIMB.toe[i], _qa, _v);
    const f = own.feet[i];
    f.x = _an.x; f.y = _an.y; f.z = _an.z; f.yaw = footYaw; f.pitch = pitch; f.roll = roll;
  }
  return own;
}

// The skates under the feet: a low black boot, the long runner under its bar on two posts
export function createBlades() {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9d2dc, metalness: 0.9, roughness: 0.25 }), shell = new THREE.MeshStandardMaterial({ color: 0x17191f, roughness: 0.45 });
  const boot = new THREE.CapsuleGeometry(0.046, 0.18, 5, 12).rotateX(Math.PI / 2).scale(1, 0.8, 1), bar = new THREE.CylinderGeometry(0.008, 0.008, 0.36, 8).rotateX(Math.PI / 2), runner = new THREE.BoxGeometry(0.004, 0.022, 0.43), post = new THREE.CylinderGeometry(0.009, 0.012, 0.04, 8);
  for (let i = 0; i < 2; i++) {
    const b = new THREE.Group(), add = (geo, mat, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(0, -ANKLE_H + y, z); m.castShadow = true; b.add(m); };
    add(boot, shell, 0.012, 0.035); add(post, steel, -0.034, 0.11); add(post, steel, -0.034, -0.05); add(bar, steel, -0.056, 0.04); add(runner, steel, -0.072, 0.045);
    g.add(b);
  }
  return g;
}

export function placeBlades(blades, feet) {
  feet.forEach((f, i) => {
    const b = blades.children[i];
    b.position.set(f.x, f.y, f.z);
    b.rotation.set(f.pitch || 0, f.yaw, f.roll || 0, 'YXZ');
  });
}

// --- The ice surfaces: their height, flat ---------------------------------------------------------------------------
let _trackY = null;
export function trackIceY() {
  // (as js/landmark-buildings.js lays the Natureisbahn's ice: just over the highest ground under its outline)
  if (_trackY === null) _trackY = Math.max(...trackOutline().map(([x, z]) => groundHeight(x, z)), groundHeight(TRACK.x, TRACK.z)) + 0.14;
  return _trackY;
}
function maxGroundOver(toWorld, halfA, halfB, n = 8) {
  let m = -Infinity;
  for (let i = 0; i <= n; i++) for (let k = 0; k <= n; k++) {
    const p = toWorld(-halfA + (2 * halfA * i) / n, -halfB + (2 * halfB * k) / n);
    m = Math.max(m, groundHeight(p.x, p.z));
  }
  return m;
}
let _rinkY = null;
export const rinkIceY = () => (_rinkY ??= maxGroundOver((a, b) => rinkWorld(a, b), RINK.halfL + 3, RINK.halfW + 3) + 0.12);

// =====================================================================================================================
// The rink in the Eisstadion: its shape and its markings
export function rinkShape(halfL, halfW, r) {
  const sh = new THREE.Shape();
  sh.moveTo(-halfL + r, -halfW);
  sh.lineTo(halfL - r, -halfW); sh.absarc(halfL - r, -halfW + r, r, -Math.PI / 2, 0, false);
  sh.lineTo(halfL, halfW - r); sh.absarc(halfL - r, halfW - r, r, 0, Math.PI / 2, false);
  sh.lineTo(-halfL + r, halfW); sh.absarc(-halfL + r, halfW - r, r, Math.PI / 2, Math.PI, false);
  sh.lineTo(-halfL, -halfW + r); sh.absarc(-halfL + r, -halfW + r, r, Math.PI, Math.PI * 1.5, false);
  return sh;
}

export function rinkTexture() {
  const W = 1024, H = 512, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const X = (x) => ((x + RINK.halfL) / (2 * RINK.halfL)) * W, Y = (y) => ((y + RINK.halfW) / (2 * RINK.halfW)) * H, M = W / (2 * RINK.halfL);
  g.fillStyle = '#eef4f8'; g.fillRect(0, 0, W, H);
  const line = (x, col, w) => { g.fillStyle = col; g.fillRect(X(x) - (w * M) / 2, 0, w * M, H); };
  line(0, '#c8202a', 0.3); line(-7.14, '#1f4fb5', 0.3); line(7.14, '#1f4fb5', 0.3); line(-HOCKEY.goalX, '#c8202a', 0.08); line(HOCKEY.goalX, '#c8202a', 0.08);
  const circle = (x, y, r, col, w = 0.06) => { g.strokeStyle = col; g.lineWidth = w * M; g.beginPath(); g.arc(X(x), Y(y), r * M, 0, Math.PI * 2); g.stroke(); };
  circle(0, 0, 4.5, '#1f4fb5');
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { circle(sx * 20, sy * 7, 4.5, '#c8202a'); g.fillStyle = '#c8202a'; g.beginPath(); g.arc(X(sx * 20), Y(sy * 7), 0.3 * M, 0, Math.PI * 2); g.fill(); }
  for (const sx of [-1, 1]) {
    // the goal crease, light blue
    g.fillStyle = 'rgba(80, 160, 230, 0.55)';
    g.beginPath(); g.arc(X(sx * HOCKEY.goalX), Y(0), 1.83 * M, sx > 0 ? Math.PI / 2 : -Math.PI / 2, sx > 0 ? Math.PI * 1.5 : Math.PI / 2, false); g.fill();
  }
  // the centre: an HCD-ish yellow-blue spot
  g.fillStyle = '#1f4fb5'; g.beginPath(); g.arc(X(0), Y(0), 1.2 * M, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffd200'; g.font = `bold ${Math.round(0.9 * M)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HCD', X(0), Y(0));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// --- The sounds: built on the city's audio context (silent while the sound is off) -----------------------------------
const noiseCache = new WeakMap();
function noiseBuf(ctx) {
  let b = noiseCache.get(ctx);
  if (!b) {
    const n = Math.floor(ctx.sampleRate * 3);
    b = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, b);
  }
  return b;
}
/** One of the rink's sounds: 'shot' (k: the power), 'pass' (the puck on a blade), 'save', 'glove', 'post', 'boards', 'net',
 *  'skate' (a stroke), 'stop' (the blades across), 'whistle', 'buzzer', 'horn', 'cheer', 'applause', 'clap', 'ooh'. `to`: the node it goes to
 *  (the hockey hall's, with its echo: js/rink-atmosphere.js), else straight to the mix */
export function rinkSound(run, kind, k = 1, to = null) {
  const A = run.audio;
  if (!A?.live) return;
  const ctx = A.audio.context, out = to || A.audio.mix, now = ctx.currentTime;
  if (kind === 'horn' && A.audio.effects.play('goal-horn', 0.32 * Math.min(1, k), out)) return;
  if (kind === 'whistle' && A.take('referee-whistle', 0.22 * Math.min(1, k), { out })) return;
  if (kind === 'cheer' && A.take('crowd-cheer', 0.36 * k, { out })) return;
  if (kind === 'ooh' && A.take('stadium-ooh', 0.32 * k, { out })) return;
  if (kind === 'clap') { if (A.take('applause-small', 0.6 * k, { out })) return; kind = 'cheer'; } // (a handful of people)
  const noise = (dur, type, freq, q, gain, attack = 0.002, at = now, rate = 1) => {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf(ctx); src.playbackRate.value = rate;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const e = ctx.createGain(); e.gain.setValueAtTime(0.0001, at); e.gain.exponentialRampToValueAtTime(gain, at + attack); e.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f).connect(e).connect(out);
    src.start(at, Math.max(0, Math.random() * (2.9 - dur * rate))); src.stop(at + dur + 0.05);
    return { f, e };
  };
  const tone = (freq, dur, gain, type = 'sine', at = now, attack = 0.003) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const e = ctx.createGain(); e.gain.setValueAtTime(0.0001, at); e.gain.exponentialRampToValueAtTime(gain, at + attack); e.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(e).connect(out); o.start(at); o.stop(at + dur + 0.05);
    return { o, e };
  };
  if (kind === 'shot') { noise(0.06, 'bandpass', 2400, 0.8, 0.5 + 0.4 * k); noise(0.12, 'lowpass', 500, 0.7, 0.35 + 0.3 * k); }
  else if (kind === 'pass') { noise(0.035, 'bandpass', 1900, 1.1, 0.42 * k); noise(0.07, 'lowpass', 700, 0.8, 0.2 * k); }
  else if (kind === 'skate') { noise(0.2, 'bandpass', 3600 + 900 * Math.random(), 1.3, 0.045 * k, 0.05); }
  else if (kind === 'stop') { const a = noise(0.42, 'bandpass', 2600, 0.6, 0.26 * k, 0.03); a.f.frequency.linearRampToValueAtTime(5200, now + 0.35); }
  else if (kind === 'whistle') { for (const [at, dur] of [[0, 0.16], [0.2, 0.42]]) { tone(2350, dur, 0.09, 'square', now + at, 0.01); tone(2410, dur, 0.09, 'sine', now + at, 0.01); } }
  else if (kind === 'buzzer') { for (const f of [233, 311.1, 370]) tone(f, 1.5, 0.05, 'sawtooth', now, 0.02); }
  else if (kind === 'save') { noise(0.16, 'lowpass', 380, 0.9, 0.55); tone(90, 0.12, 0.25); }
  else if (kind === 'glove') { noise(0.09, 'lowpass', 900, 1.2, 0.45); }
  else if (kind === 'post') { tone(1870, 0.7, 0.18); tone(2960, 0.45, 0.1); tone(4310, 0.25, 0.05); noise(0.03, 'highpass', 3000, 0.7, 0.2); }
  else if (kind === 'boards') { noise(0.22, 'lowpass', 420, 1.1, 0.35 * k); tone(70, 0.18, 0.2 * k); }
  else if (kind === 'net') { noise(0.25, 'bandpass', 900, 0.6, 0.12); }
  else if (kind === 'horn') {
    // the goal horn: a low, brassy chord, twice
    for (const [at, dur] of [[0, 1.0], [1.15, 1.4]]) for (const f of [174.6, 220, 261.6]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
      const e = ctx.createGain(); e.gain.setValueAtTime(0.0001, now + at); e.gain.exponentialRampToValueAtTime(0.07, now + at + 0.05); e.gain.setValueAtTime(0.07, now + at + dur - 0.15); e.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
      o.connect(lp).connect(e).connect(out); o.start(now + at); o.stop(now + at + dur + 0.05);
    }
  } else if (kind === 'cheer' || kind === 'applause') {
    if (kind === 'applause') {
      if (A.applause && !A.applause.over) return;
      A.applause = A.audio.effects.play('applause-big', 0.8 * k, out) || A.audio.effects.play('applause', 1.35 * k, out);
      if (A.applause) return;
    }
    const a = noise(3.2, 'bandpass', 1100, 0.45, 0.32, 0.35);
    a.f.frequency.setValueAtTime(800, now); a.f.frequency.linearRampToValueAtTime(1300, now + 0.6);
    noise(2.6, 'bandpass', 2600, 0.7, 0.1, 0.3, now + 0.1, 1.3);
  } else if (kind === 'ooh') {
    const a = noise(1.3, 'bandpass', 420, 1.6, 0.16, 0.25);
    a.f.frequency.setValueAtTime(380, now); a.f.frequency.linearRampToValueAtTime(560, now + 0.5);
  }
}

/** The stands: a bowl from behind the boards up to the arena's outer wall under the eaves (rows in HCD blue and
 *  yellow), sampled round the rink by rays from its centre */
export function buildStands(y0, top) {
  const outline = EISSTADION.outline.map((p) => [p.x, p.z]);
  const N = 120, ROWS = 14;
  const inner = [], outer = [];
  const inRect = (lx, ly, hx, hy, r) => { const ax = Math.abs(lx), ay = Math.abs(ly); if (ax > hx || ay > hy) return false; if (ax > hx - r && ay > hy - r) return Math.hypot(ax - (hx - r), ay - (hy - r)) <= r; return true; };
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a);
    let lo = 0, hi = 60;
    for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (inRect(cx * m, cy * m, RINK.halfL + 1.6, RINK.halfW + 1.6, RINK.corner + 1.6)) lo = m; else hi = m; }
    inner.push(rinkWorld(cx * lo, cy * lo));
    lo = 0; hi = 90;
    for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; const w = rinkWorld(cx * m, cy * m); if (pointInRing(outline, w.x, w.z)) lo = m; else hi = m; }
    outer.push(rinkWorld(cx * (lo - 1.8), cy * (lo - 1.8)));
  }
  const pos = [], col = [];
  const blue = new THREE.Color(0x1d3f8f), yellow = new THREE.Color(0xf2c400), grey = new THREE.Color(0x5b6068);
  for (let r = 0; r < ROWS; r++) {
    const f0 = r / ROWS, f1 = (r + 1) / ROWS;
    const c = r === 0 ? grey : r % 5 === 4 ? yellow : blue;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      const P = (k, f) => [inner[k].x + (outer[k].x - inner[k].x) * f, y0 + (top - y0) * f, inner[k].z + (outer[k].z - inner[k].z) * f];
      const a = P(i, f0), b = P(j, f0), cc = P(j, f1), d = P(i, f1);
      pos.push(...a, ...b, ...cc, ...a, ...cc, ...d);
      for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x222631, emissiveIntensity: 0.6 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.bowl = { inner, outer, y0, top }; // (js/missions-zamboni.js seats its crowd on it)
  return mesh;
}
