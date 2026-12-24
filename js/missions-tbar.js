import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { LIFT_CONTROLS } from './bergbahnen.js';
import { TBAR_BOX, TBAR_REST } from './lift-chairs.js';
import { APART, SEAT_Y, SEAT_Z, TILT, atRest } from './lift-tows.js';
import { FX_SHARE } from './missions-fx.js';
import { particles } from './missions-kit.js';
import { live, rescueHud, styleOnce } from './missions-blaulicht.js';
import { DressedCrowd, Poser, between } from './mission-people.js';
import { loadPersonModel } from './person-models.js';
import { SUITS, addStyle, blip, box, buildWorker, guestMat, holdPlayer, litMat, meshOf, placeWorker, skierGeometries, textPlane } from './missions-resort.js';
import { QUALITY } from './quality.js';
import { chosenFigure } from './player-figure.js';
import { t } from './i18n.js';
import { el } from './dom.js';
import { LAENDLER, LAENDLER_TEMPO, PARTY_TEXT, ROPE_TEXT, TBAR, TBAR_LIFT_ID, TBAR_TEXT, callSingle, createLift, danger, frontReady, hangerAt, laendlerLevel, lanePlace, letGo, midiHz, pointOut, setRope, stepLift, takeBar, thirdBelow } from './missions-data-tbar.js';

// js/missions-tbar.js
// The runtime of the T-bar's attendant (js/missions-data-tbar.js has the rules and how such a lift is worked): one feature,
// `tbarAttendant`. The hangers are the real lift's of js/lift-lines.js (LIFT_CONTROLS: the game drives the lift's clock, and sets
// where each hanger's bar is, entry.bar of js/lift-tows.js: in the hand, behind two riders, reeling in). The people are the
// pistes' (js/mission-people.js, posed: ready on the spot, towed, fallen; plain frozen figures far off and until the models are
// there). The hut with its radio plays the Ländler. The camera stands beside the loading point, and looks up the track when
// somebody lies on it.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;

// =====================================================================================================================
// The Ländler: synthesised on the audio system's context, a bar at a time, the level following the distance to the hut
// =====================================================================================================================
class Laendler {
  constructor(run) { this.run = run; this.bus = null; this.next = 0; this.bar = 0; this.level = 0; this.notes = 0; }

  get ctx() { const a = this.run.hooks.audio; return a && a.enabled && a.context && a.context.state === 'running' && a.mix ? a.context : null; }

  ensure(ctx) {
    if (this.bus) return;
    const a = this.run.hooks.audio;
    const out = ctx.createGain(); out.gain.value = 0;
    // the hut's little radio: the top and the bottom cut, a slap back off its wall
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 70;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3800;
    const slap = ctx.createDelay(0.3); slap.delayTime.value = 0.085;
    const slapGain = ctx.createGain(); slapGain.gain.value = 0.16;
    const bus = ctx.createGain();
    bus.connect(hp).connect(lp).connect(out);
    lp.connect(slap).connect(slapGain).connect(out);
    out.connect(a.mix);
    // the accordion's bellows: its reeds beat, its level breathes a little
    const box = ctx.createGain(); box.gain.value = 0.9;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 5.4;
    const depth = ctx.createGain(); depth.gain.value = 0.09;
    lfo.connect(depth).connect(box.gain);
    const boxLp = ctx.createBiquadFilter(); boxLp.type = 'lowpass'; boxLp.frequency.value = 2600;
    box.connect(boxLp).connect(bus);
    // the clarinet: hollow, odd harmonics
    const clar = ctx.createBiquadFilter(); clar.type = 'lowpass'; clar.frequency.value = 1500; clar.Q.value = 0.8;
    const clarGain = ctx.createGain(); clarGain.gain.value = 0.8;
    clar.connect(clarGain).connect(bus);
    lfo.start();
    this.bus = bus; this.out = out; this.box = box; this.clar = clar; this.lfo = lfo;
    this.next = ctx.currentTime + 0.1;
    this.bar = 0;
  }

  voice(ctx, dest, type, hz, at, dur, level, detune = 0) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz; o.detune.value = detune;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + 0.012);
    g.gain.setValueAtTime(level, at + Math.max(0.02, dur * 0.7));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(dest);
    o.start(at); o.stop(at + dur + 0.02);
    this.notes++;
  }

  scheduleBar(ctx, bar, at) {
    const beat = 60 / LAENDLER_TEMPO;
    // oom-pah-pah
    this.voice(ctx, this.bus, 'triangle', midiHz(bar.bass), at, beat * 0.85, 0.26);
    this.voice(ctx, this.bus, 'sine', midiHz(bar.bass), at, beat * 0.85, 0.16);
    for (const b of [1, 2]) {
      for (const pc of bar.tones.slice(0, 3)) {
        // the chord in the octave over middle C's lower neighbour: G3-F#4
        const m = 55 + ((pc - 55 % 12 + 12) % 12);
        this.voice(ctx, this.box, 'sawtooth', midiHz(m), at + b * beat, beat * 0.42, 0.06);
      }
    }
    // the tune: two reeds a few cents apart, the Örgeli's beating; the clarinet a third below on the repeats
    let t = at;
    for (const n of bar.notes) {
      const dur = n.beats * beat;
      if (n.midi != null) {
        this.voice(ctx, this.box, 'sawtooth', midiHz(n.midi), t, dur * 0.92, 0.1, -7);
        this.voice(ctx, this.box, 'sawtooth', midiHz(n.midi), t, dur * 0.92, 0.1, 7);
        if (bar.clarinet) this.voice(ctx, this.clar, 'square', midiHz(thirdBelow(n.midi)), t, dur * 0.95, 0.1);
      }
      t += dur;
    }
  }

  /** Each frame: keeps the next bar scheduled, the level at `level` (0-1) */
  update(level) {
    const ctx = this.ctx;
    if (!ctx) return;
    this.ensure(ctx);
    this.out.gain.setTargetAtTime(0.4 * level, ctx.currentTime, 0.25);
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.05; // (the page was away)
    while (this.next < ctx.currentTime + 0.35) {
      this.scheduleBar(ctx, LAENDLER[this.bar % LAENDLER.length], this.next);
      this.next += (3 * 60) / LAENDLER_TEMPO;
      this.bar++;
    }
  }

  stop() {
    if (!this.bus) return;
    const a = this.run.hooks.audio, ctx = a?.context, out = this.out, lfo = this.lfo;
    this.bus = null;
    try { out.gain.setTargetAtTime(0, ctx.currentTime, 0.2); } catch { /* gone */ }
    setTimeout(() => { try { lfo.stop(); out.disconnect(); } catch { /* gone */ } }, 1500);
  }
}

function buildHut() {
  const mat = litMat();
  const hut = meshOf([
    box(3.6, 2.5, 3, 0, 1.25, 0, '#7a4f2a'), box(3.9, 0.12, 3.5, -0.0, 2.72, 0.55, '#3a2615', 0.42), box(3.9, 0.12, 3.5, -0.0, 2.72, -0.55, '#3a2615', -0.42),
    box(1.6, 0.8, 0.06, 0.4, 1.28, 1.52, '#a9d2e8'), box(0.9, 2, 0.06, -1.1, 1, 1.52, '#3e2a18'),
    box(0.5, 0.34, 0.22, 0.9, 0.9, 1.62, '#222'), // the radio on the sill
    box(0.1, 3.4, 0.1, 2.1, 1.7, 1.2, '#b5b5b5'), box(0.5, 0.4, 0.3, 2.1, 3.4, 1.2, '#d0d0d0')
  ], mat);
  const sign = textPlane('Hauptertäli', 2.6, 0.5, '#fff', '#1c5d99');
  sign.position.set(0, 2.02, 1.56);
  sign.scale.setScalar(0.8);
  hut.add(sign);
  return hut;
}

// --- The people -----------------------------------------------------------------------------------------------------------------------
const MAX_POSED = QUALITY.mobile ? 13 : 26, POSED_WITHIN = QUALITY.mobile ? 28 : 75, MAX_PLAIN = 60; // (a model; m)
const KID = 0.68, KIDS = '#ffd21f'; // (the ski school's bibs)
const PANTS = [0x14161b, 0x23314e, 0x3a3f46, 0x5a2430, 0x1d3f3a], HELMETS = [0xe9e6df, 0x1b1c20, 0xd6322a, 0x2b4a86, 0xf0a020];
const _col = new THREE.Color(), _q = new THREE.Quaternion(), _lean = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _hand = new THREE.Vector3(), _pole = new THREE.Vector3();
const FEET_R = [[0, 0, 0], [0, 0, 0]];
/** On the spot or on the way up, `e`: 1 on the left of the stem, -1 on the right. `tow`: 0 standing, looking back over the inner shoulder for the bar by `look`, 1 pulled: leaning back a little against it, the knees soft */
function skierPose(e, tow, look, sway) {
  const inner = [-e * mix(0.32, 0.33, tow), mix(1.0, 1.22, tow), mix(-0.14, 0.14, tow)], outer = [e * 0.36, 1.0, 0.22], a = [e * 0.5, -0.5, -0.7], b = [-e * 0.25, -0.7, -0.6];
  return {
    hip: [0.015 * sway, mix(0.91, 0.865, tow), mix(-0.03, -0.12, tow)], hipR: [mix(0.06, -0.07, tow), 0, 0.02 * sway], spine: [mix(0.06, 0.1, tow), -e * 0.45 * look, 0], head: [mix(-0.02, -0.04, tow), -e * 0.95 * look, 0],
    hands: e > 0 ? [outer, inner] : [inner, outer], elbows: e > 0 ? [a, b] : [b, a], feet: [[0.12, 0.13, 0.05 * tow], [-0.12, 0.13, 0.05 * tow + 0.04 * sway]], feetR: FEET_R, knees: [[0.05, 0, 1], [-0.05, 0, 1]]
  };
}
/** Sat down in the snow between the skis, propped up on a hand */
const DOWN = { hip: [0, 0.17, -0.22], hipR: [-0.35, 0, 0.12], spine: [0.42, 0.1, 0], head: [0.05, 0.1, 0], hands: [[0.44, 0.1, -0.5], [-0.32, 0.42, 0.16]], elbows: [[0.6, 0.3, -0.5], [-0.8, -0.2, -0.3]], feet: [[0.24, 0.13, 0.42], [-0.18, 0.13, 0.34]], feetR: [[0, 0.3, 0], [0, -0.12, 0]], knees: [[0.35, 1, 0.3], [-0.3, 1, 0.3]] };
const PLAIN = { ...skierPose(1, 0.6, 0, 0), hands: [[0.34, 1.0, 0.22], [-0.33, 1.15, 0.12]] };

class People {
  constructor(run) {
    const { suit, gear } = skierGeometries(PLAIN);
    this.suit = new THREE.InstancedMesh(suit, guestMat(), MAX_PLAIN); this.gear = new THREE.InstancedMesh(gear, guestMat(), MAX_PLAIN);
    for (let i = 0; i < MAX_PLAIN; i++) this.suit.setColorAt(i, _col.set(SUITS[i % SUITS.length]));
    for (const m of [this.suit, this.gear]) { m.count = 0; m.frustumCulled = false; m.castShadow = true; run.group.add(run.storage(m)); }
    this.crowds = null; this.n = 0;
    Promise.all(['m02', 'f04'].map(loadPersonModel)).then((models) => {
      if (run.disposed) return;
      this.posers = models.map((m) => new Poser({ scale: m.scale, female: m.female }));
      this.crowds = models.map((model) => new DressedCrowd(run.group, MAX_POSED, { model, outfit: 'rider' }));
    }).catch((e) => console.warn('[missions-tbar] figures', e));
  }

  begin(eye) { this.eye = eye; this.n = 0; this.plain = !this.crowds; if (this.crowds) for (const c of this.crowds) c.begin(); }

  /** Somebody at (x, z), on their skis along `yaw`: { id, e, kids, tow, look, down: 0 to 1, hold: the inner hand's place, pitch: the slope's } */
  add(x, z, yaw, { id, e, kids = false, tow = 0, look = 0, down = 0, hold = null, pitch = 0, t: at = 0, up = 0 }) {
    const n = id * 2 + (e > 0 ? 1 : 0), y = groundHeight(x, z) + 0.03 + up, scale = kids ? KID : 0.97 + ((n * 0.37) % 1) * 0.07, jacket = kids ? KIDS : SUITS[(n * 7) % SUITS.length], far = Math.hypot(x - this.eye.x, y - this.eye.y, z - this.eye.z);
    const w = (n * 5) % 3 === 0 ? 1 : 0, crowd = this.crowds?.[this.crowds[w].count < MAX_POSED ? w : 1 - w];
    if (crowd && far < POSED_WITHIN && crowd.count < MAX_POSED) {
      const poser = this.posers[this.crowds.indexOf(crowd)], s = skierPose(e, tow, look, Math.sin(at * 1.7 + n) * (0.5 + tow * 0.5));
      poser.rig.s = crowd.scale * scale;
      _q.setFromEuler(_e.set(pitch, yaw, 0)); _lean.setFromEuler(_e.set(pitch * 0.45, yaw, 0));
      poser.strike(down > 0 ? between(s, DOWN, smooth(down)) : s, x, y, z, _q, { lean: _lean, hold: hold && !down ? (e > 0 ? [null, hold] : [hold, null]) : null });
      const j = _col.set(jacket).getHex(THREE.SRGBColorSpace), dark = ((j >> 17) << 16) | (((j >> 9) & 127) << 8) | ((j >> 1) & 127);
      crowd.add(poser.rig, { jacket: j, second: kids || n % 3 ? j : dark, split: n % 3 ? 0 : 1.2, pants: PANTS[(n * 3) % PANTS.length], accent: HELMETS[(n * 11) % HELMETS.length], poles: e > 0 ? 0 : 1 });
      return;
    }
    if (this.n >= MAX_PLAIN) return;
    _m.compose(_p.set(x, y + 0.1 * down, z), _q.setFromEuler(_e.set(pitch - 1.35 * smooth(down), yaw, 0)), _s.setScalar(scale));
    this.suit.setMatrixAt(this.n, _m); this.gear.setMatrixAt(this.n, _m); this.suit.setColorAt(this.n++, _col.set(jacket));
  }

  end() {
    if (this.crowds) for (const c of this.crowds) c.end();
    for (const m of [this.suit, this.gear]) { m.count = this.n; m.instanceMatrix.needsUpdate = true; }
    if (this.suit.instanceColor) this.suit.instanceColor.needsUpdate = true;
  }
}

/** The rails the queue waits behind, the sign and the mark on the snow where the two of them stand */
function buildRails(run) {
  const D = TBAR.dir, R = TBAR.right, at = (on, side) => { const x = TBAR.load.x + D.x * on + R.x * side, z = TBAR.load.z + D.z * on + R.z * side; return { x, y: groundHeight(x, z), z }; }, parts = [];
  const first = -TBAR.gate + 0.2, last = -TBAR.gate - TBAR.gap * (TBAR.queue - 1), rail = (a, b, y, r, c) => {
    const A = new THREE.Vector3(a.x, a.y + y, a.z), B = new THREE.Vector3(b.x, b.y + y, b.z), g = box(r, r, A.distanceTo(B), 0, 0, 0, c);
    parts.push(g.applyMatrix4(new THREE.Matrix4().compose(A.clone().lerp(B, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), B.clone().sub(A).normalize()), new THREE.Vector3(1, 1, 1))));
  };
  for (const side of [(TBAR.single + TBAR.lane) / 2 - 0.02, TBAR.single - 0.55, TBAR.lane + 0.85]) {
    let was = null;
    for (let i = 0; i <= 5; i++) {
      const p = at(mix(first, last, i / 5), side);
      parts.push(box(0.07, 1.15, 0.07, p.x, p.y + 0.45, p.z, '#1c5d99'), box(0.09, 0.1, 0.09, p.x, p.y + 1.03, p.z, '#f2c230'));
      if (was) { rail(was, p, 0.92, 0.045, '#f2c230'); rail(was, p, 0.5, 0.03, '#f2c230'); }
      was = p;
    }
  }
  const mesh = meshOf(parts, litMat()), g = new THREE.Group(), spot = at(0.32, 0), yaw = TBAR.heading;
  const line = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.03, 0.12), new THREE.MeshStandardMaterial({ color: 0xd42a20, roughness: 0.8 }));
  line.position.set(spot.x, spot.y + 0.03, spot.z); line.rotation.y = yaw;
  const post = at(first + 0.25, (TBAR.single + TBAR.lane) / 2), sign = textPlane('Einstieg', 1.1, 0.3, '#fff', '#1c5d99');
  sign.material.side = THREE.DoubleSide; sign.position.set(post.x, post.y + 1.42, post.z); sign.rotation.y = Math.atan2(R.x, R.z);
  g.add(mesh, line, sign);
  run.group.add(g);
  return g;
}

const CSS = `
.tbr { position: fixed; left: 50%; bottom: max(var(--keybar-clear, 54px), env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 40; width: min(620px, calc(100vw - 24px)); display: flex; flex-direction: column; gap: 8px; pointer-events: none; font: 600 12px/1.2 system-ui, sans-serif; color: #fff; }
.tbr[hidden] { display: none; }
.tbr-strip { position: relative; height: 40px; border-radius: 11px; background: rgba(10, 14, 22, 0.8); border: 1px solid rgba(255, 255, 255, 0.18); overflow: hidden; } .tbr-strip i { position: absolute; top: 0; bottom: 0; display: flex; align-items: center; justify-content: center; font-style: normal; font-size: 11px; white-space: nowrap; }
.tbr-strip .take { background: rgba(70, 150, 255, 0.42); } .tbr-strip .sit { background: rgba(120, 230, 120, 0.28); } .tbr-strip .best { background: rgba(120, 240, 120, 0.72); color: #06270c; font-weight: 800; } .tbr-strip .tight { right: 0; background: rgba(230, 60, 45, 0.42); }
.tbr-strip.is-held .take { opacity: 0.4; } .tbr-strip .bar { width: 6px; margin-left: -3px; top: 4px; bottom: 4px; border-radius: 3px; background: #fff; box-shadow: 0 0 8px #fff; } .tbr-strip .bar.is-held { width: 14px; margin-left: -7px; background: #ffd54a; box-shadow: 0 0 12px #ffd54a; } .tbr-strip .bar.is-gone { opacity: 0.35; }
.tbr-row { display: flex; align-items: stretch; gap: 8px; } .tbr-row > div { border-radius: 11px; background: rgba(10, 14, 22, 0.8); border: 1px solid rgba(255, 255, 255, 0.14); }
.tbr-next { flex: 1; display: flex; gap: 6px; padding: 6px; } .tbr-next span { flex: 1; padding: 6px 8px; border-radius: 8px; background: rgba(255, 255, 255, 0.1); opacity: 0.6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tbr-next span:first-child { flex: 1.7; opacity: 1; font-weight: 800; } .tbr-next span[data-k='kids'] { background: #b98900; } .tbr-next span[data-k='single'] { background: #2360b8; } .tbr-next span[data-k='strap'] { background: #b3402f; } .tbr-next span[data-k='ok'] { background: #1f8f5f; }
.tbr-rope { display: flex; gap: 4px; padding: 6px; } .tbr-rope span { padding: 6px 9px; border-radius: 7px; background: rgba(255, 255, 255, 0.1); opacity: 0.65; } .tbr-rope span.is-on { background: #fff; color: #10141c; opacity: 1; font-weight: 800; } .tbr-rope span:first-child.is-on { background: #ef4b3c; color: #fff; }
.tbr-alarm { position: fixed; left: 50%; top: 27%; transform: translateX(-50%); z-index: 41; padding: 10px 18px; border-radius: 12px; font: 800 20px/1.2 system-ui, sans-serif; color: #fff; background: rgba(214, 46, 32, 0.92); pointer-events: none; white-space: nowrap; } .tbr-alarm[hidden] { display: none; } .tbr-alarm.is-safe { background: rgba(31, 143, 95, 0.92); }
.tbr-alarm > i { position: absolute; left: 0; bottom: 0; height: 4px; width: 100%; background: #fff; border-radius: 0 0 12px 12px; transform-origin: left; }
@media (max-width: 820px), (max-height: 520px) { .tbr { width: min(440px, calc(100vw - 230px)); gap: 5px; font-size: 10.5px; } .tbr-strip { height: 26px; } .tbr-next span { padding: 4px 6px; } .tbr-next span:nth-child(3) { display: none; } .tbr-rope span { padding: 4px 6px; } .tbr-alarm { font-size: 15px; top: 34%; padding: 7px 13px; } }
@media (max-height: 480px) { .tbr { bottom: max(14px, env(safe-area-inset-bottom)); } body.touch-enabled .tbr { left: max(14px, env(safe-area-inset-left)); transform: none; width: min(560px, calc(100vw - 270px)); } }
@media (max-width: 520px) { .tbr { width: calc(100vw - 20px); bottom: calc(max(12px, env(safe-area-inset-bottom)) + var(--touch-clear, 200px)); } .tbr-alarm { white-space: normal; width: 80vw; text-align: center; } }
`;
const SPAN = [-9.5, 4.2], X = (h) => ((h - SPAN[0]) / (SPAN[1] - SPAN[0])) * 100; // (the strip: the hanger's way past the loading point, m, in %)

const tbarAttendant = {
  // (js/missions.js hides the game's own controls while this is true: at the loading point; the walk there keeps them)
  ownControls: (run) => !!run.tb?.open,
  setup(run) {
    addStyle(run); styleOnce('tbar-css', CSS);
    const hut = buildHut();
    hut.rotation.y = Math.atan2(TBAR.right.x, TBAR.right.z); // (its front to the track)
    run.group.add(hut);
    const worker = buildWorker(run, 'liftman', chosenFigure());
    const tb = run.tb = { people: new People(run), hut, worker, rails: null, open: false, down: false, music: new Laendler(run), control: null, base: null, t0: 0, up: 0, man: null, probe: {}, last: new Map(), out: new Set() };
    // the strap that hangs loose: a red ribbon beside the one it belongs to
    tb.strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.02).translate(0, -0.31, 0), new THREE.MeshStandardMaterial({ color: 0xff3b1f, roughness: 0.8, emissive: 0x7a1206 }));
    tb.strap.visible = false; run.group.add(tb.strap);
    run.button('up', null);
    const at = () => !!run.tb?.open && live(run);
    run.actions([
      { id: 'tbar-hand', kind: 'hold', primary: true, label: 'hold: take the bar, let go: set it', touchLabel: 'Bar', icon: 'i-hand', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', when: at, run: (on) => tbarAttendant.press(run, on) },
      { id: 'tbar-single', primary: true, label: 'Call a single', touchLabel: 'Single', icon: 'i-user', keys: ['KeyE'], kbd: ['E'], keyboard: false, pad: 'x', when: at, run: () => tbarAttendant.act(run, callSingle) },
      { id: 'tbar-strap', primary: true, label: 'Point out the strap', touchLabel: 'Strap', icon: 'i-eye', keys: ['KeyQ'], kbd: ['Q'], keyboard: false, pad: 'y', when: at, run: () => tbarAttendant.act(run, pointOut) },
      { id: 'tbar-quick', primary: true, label: 'Rope quicker', touchLabel: 'Quicker', glyph: '▲', keys: ['KeyW'], kbd: ['W'], keyboard: false, pad: 'up', when: at, run: () => tbarAttendant.rope(run, 1) },
      { id: 'tbar-slow', primary: true, label: 'Rope slower, stop', touchLabel: 'Slower', glyph: '▼', keys: ['KeyS'], kbd: ['S'], keyboard: false, pad: 'down', when: at, run: () => tbarAttendant.rope(run, -1) }
    ]);
    run.listen(window, 'keyup', (e) => { if (e.code === 'Space' && run.tb?.open) tbarAttendant.press(run, false); }, { capture: true });
    run.listen(window, 'blur', () => { if (run.tb?.open) tbarAttendant.press(run, false); });
    tbarAttendant.display(run);
  },
  display(run) {
    const tb = run.tb, hud = el('div', 'tbr'), strip = el('div', 'tbr-strip'), bars = [el('i', 'bar'), el('i', 'bar'), el('i', 'bar')];
    const zone = (c, a, b, text) => { const n = el('i', c, text ? t(text) : ''); n.style.left = `${X(a)}%`; if (b !== null) n.style.width = `${X(b) - X(a)}%`; strip.append(n); };
    zone('take', TBAR.take[0], TBAR.take[1], 'Take it'); zone('sit', TBAR.sit[0], TBAR.sit[1]); zone('best', TBAR.best[0], TBAR.best[1], 'Let it go'); zone('tight', TBAR.sit[1], null, 'Too late');
    strip.append(...bars);
    const row = el('div', 'tbr-row'), next = el('div', 'tbr-next'), rope = el('div', 'tbr-rope'), cards = [0, 1, 2].map(() => el('span')), notches = ROPE_TEXT.map((x) => el('span', null, t(x)));
    next.append(...cards); rope.append(...notches); row.append(next, rope);
    hud.append(strip, row); hud.hidden = true;
    const alarm = el('div', 'tbr-alarm'), word = el('b', null, ''), left = el('i');
    alarm.append(word, left); alarm.hidden = true;
    document.body.append(hud, alarm);
    run.cleanups.push(() => { hud.remove(); alarm.remove(); });
    tb.ui = { hud, strip, bars, cards, notches, alarm, word, left };
    tb.hud = rescueHud(run, []);
  },
  reset(run) {
    const tb = run.tb;
    tbarAttendant.release(run);
    tb.open = tb.down = false; tb.ui.hud.hidden = tb.ui.alarm.hidden = tb.hud.root.hidden = true; tb.up = 0; tb.strap.visible = false; tb.hud.clear();
    placeWorker(tb.worker, false); if (run.panelHeld) run.vehiclePanel(null);
    tb.man = null; tb.last.clear();
    run.state.game = null; run.workParticles?.clear();
    holdPlayer(run, false);
    tb.hut.position.set(TBAR.hut.x, groundHeight(TBAR.hut.x, TBAR.hut.z) - 0.1, TBAR.hut.z);
    tb.rails ||= buildRails(run);
    // the game takes over the real lift: the clock so that hanger `count - 1` is firstGap short of the loading point (those
    // after it come round spacing by spacing). The rope stands until the attendant is there, the queue waits
    tb.wait = createLift(1 + Math.floor(Math.random() * 1e6));
    const c = LIFT_CONTROLS.get(TBAR_LIFT_ID);
    if (c) { tb.control = c; tb.base = c.clock.speed; c.clock.speed = 0; c.clock.worked = true; tb.t0 = (((TBAR.loadS - TBAR.firstGap - (c.count - 1) * c.spacing) % c.loopLen) + c.loopLen) % c.loopLen; for (let i = 0; i < c.count; i++) c.entry(i).bar = null; }
  },
  /** The lift back to its own clock and its own riders */
  release(run) {
    const tb = run.tb, c = tb.control;
    if (c) { c.clock.speed = tb.base; c.clock.worked = false; for (let i = 0; i < c.count; i++) c.entry(i).bar = null; }
    tb.control = null;
  },
  teardown(run) { run.vehiclePanel(null); tbarAttendant.release(run); run.tb.music.stop(); holdPlayer(run, false); },
  open(run) {
    const tb = run.tb;
    tb.open = true;
    run.state.game = tb.wait;
    holdPlayer(run, true, { touch: true });
    tb.man = { on: -2.2, side: -1.1, look: null };
    placeWorker(tb.worker, true, TBAR.spot.x, TBAR.spot.z, TBAR.heading + Math.PI);
    tb.ui.hud.hidden = tb.hud.root.hidden = false;
    run.vehiclePanel({ mode: 'person', label: 'Rope', speed: () => run.state?.game?.v || 0, topSpeedKmh: 16, camera: false });
    run.hooks.actions?.notify();
  },
  /** Space, the button: down takes the bar, up lets it go */
  press(run, on) {
    const g = run.state.game, tb = run.tb;
    if (tb.down === on) return false;
    tb.down = on;
    if (!g || run.phase !== 'running' || g.done) return false;
    if (on) takeBar(g); else letGo(g);
    return true;
  },
  act(run, fn) { const g = run.state.game; if (!g || run.phase !== 'running' || g.done) return false; fn(g); run.tb.worker.gest = fn === callSingle ? 'call' : 'point'; run.tb.worker.gestT = 0.9; return true; },
  rope(run, by) { const g = run.state.game; if (g && run.phase === 'running') setRope(g, by); },
  key(run, e) {
    if (!run.tb.open || run.phase === 'intro') return;
    const fn = { Space: () => tbarAttendant.press(run, true), KeyE: () => tbarAttendant.act(run, callSingle), KeyQ: () => tbarAttendant.act(run, pointOut), KeyW: () => tbarAttendant.rope(run, 1), ArrowUp: () => tbarAttendant.rope(run, 1), KeyS: () => tbarAttendant.rope(run, -1), ArrowDown: () => tbarAttendant.rope(run, -1), KeyF: () => {} }[e.code];
    if (!fn) return;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
    if (!e.repeat) fn();
  },
  events(run, g) {
    const tb = run.tb, S = (x, c = '', s = 1.5) => tb.hud.flash(x, c, s);
    for (const e of g.events.splice(0)) {
      if (e.kind === 'perfect' || e.kind === 'good') { S(TBAR_TEXT.up(e), e.kind === 'perfect' ? 'is-gold' : 'is-good', 1.2); blip(run, e.kind === 'perfect' ? 'good' : 'pock'); }
      else if (e.kind === 'take') blip(run, 'pock');
      else if (e.kind === 'off') blip(run, 'scrape');
      else if (e.kind === 'knock') { S(e.why === 'late' ? 'Too late: the cord was tight!' : 'Too quick for children!', 'is-bad', 2); blip(run, 'thud'); tbarAttendant.snow(run, TBAR.load); }
      else if (e.kind === 'caught') { S(TBAR_TEXT.minus(e), 'is-bad', 2.4); blip(run, 'honk'); tbarAttendant.snow(run, TBAR.load); }
      else if (e.kind === 'pile') { S(TBAR_TEXT.minus(e), 'is-bad', 2.4); blip(run, 'honk'); }
      else if (e.kind === 'slip') { S('Too early: the bar slips up and away', 'is-bad', 1.8); blip(run, 'bad'); }
      else if (e.kind === 'empty') { S('Empty bar!', 'is-bad', 1.4); blip(run, 'bad'); }
      else if (e.kind === 'nobody') { S('Nobody in place yet', 'is-bad', 1.2); blip(run, 'bad'); }
      else if (e.kind === 'air') S('Not here yet', '', 0.8);
      else if (e.kind === 'single') blip(run, 'pock');
      else if (e.kind === 'noPlace') S('Nobody alone in front', '', 1); else if (e.kind === 'noSingle') S('No single waiting', '', 1.2);
      else if (e.kind === 'strap') { S('Strap tucked in', 'is-good', 1.1); blip(run, 'scrape'); } else if (e.kind === 'fine') S('Nothing hangs loose there', '', 1);
      else if (e.kind === 'fallen') { blip(run, 'honk'); }
      else if (e.kind === 'clear') { S(TBAR_TEXT.clear(e), 'is-gold', 2.4); blip(run, 'good'); }
      else if (e.kind === 'rope') blip(run, 'pock');
    }
  },
  snow(run, at) {
    const pb = particles(run), y = groundHeight(at.x, at.z);
    for (let i = 0; i < 16 * FX_SHARE; i++) { const a = Math.random() * 6.28; pb.spawn({ x: at.x, y: y + 0.3, z: at.z, vx: Math.cos(a) * 1.8, vy: 1.5 + Math.random() * 2.5, vz: Math.sin(a) * 1.8, gravity: 6, life: 0.9, size0: 0.25, size1: 0.8, alpha: 0.9, r: 1, g: 1, b: 1, kind: 'smoke' }); }
  },
  update(run, ctx, dt) {
    const tb = run.tb;
    // the radio plays from the moment the player is near
    if (run.phase !== 'done') tb.music.update(laendlerLevel(Math.hypot(ctx.x - TBAR.hut.x, ctx.z - TBAR.hut.z)));
    if (!tb.open && run.def.objectives[run.index]?.id === 'operate' && live(run)) tbarAttendant.open(run);
    const g = run.state.game;
    if (!g || run.phase !== 'running') return;
    let left = Math.min(dt, 0.1);
    while (left > 1e-6) { const s = Math.min(left, 1 / 60); stepLift(g, s); left -= s; }
    tbarAttendant.events(run, g);
  },
  after(run, ctx, dt) {
    const tb = run.tb, g = run.state?.game || tb.wait;
    if (run.disposed) return;
    if (run.phase === 'done') { tb.music.stop(); tb.ui.hud.hidden = tb.ui.alarm.hidden = true; }
    run.workParticles?.update(dt, ctx.camera);
    if (!g) return;
    const c = tb.control, moving = tb.open && run.phase === 'running', ahead = moving ? g.v * dt : 0; // (the lift is drawn before the missions move, js/main.js: a frame ahead)
    if (c) c.clock.t = (tb.t0 + g.s + ahead) % c.loopLen;
    if (tb.open) tbarAttendant.camera(run, g, ctx.camera, dt);
    tbarAttendant.bars(run, g, c, ahead);
    tbarAttendant.crowd(run, g, c, ctx.camera.position);
    if (!tb.open) return;
    tbarAttendant.attend(run, g, dt);
    tbarAttendant.draw(run, g, dt);
  },
  /** The place `on` metres up the track, under the rope: { x, z, h: the way it goes, y: the rope, pitch: of the snow } */
  track(c, on, probe = {}) {
    const D = TBAR.dir, q = c ? c.place(TBAR.loadS + on, probe) : null, o = q ? { x: q.x, z: q.z, h: Math.atan2(q.dx, q.dz), y: q.y } : { x: TBAR.load.x + D.x * on, z: TBAR.load.z + D.z * on, h: TBAR.heading, y: groundHeight(TBAR.load.x + D.x * on, TBAR.load.z + D.z * on) + 6.5 };
    const sx = Math.sin(o.h) * 0.8, sz = Math.cos(o.h) * 0.8;
    o.pitch = -Math.atan2(groundHeight(o.x + sx, o.z + sz) - groundHeight(o.x - sx, o.z - sz), 1.6);
    return o;
  },
  /** Where the T sits behind those who stand `on` metres up the track */
  seat(k, kids, n, side = 1) {
    const s = kids ? KID : 1, back = SEAT_Z * (kids ? 0.8 : 1), x = k.x + Math.sin(k.h) * back, z = k.z + Math.cos(k.h) * back;
    return { x, y: groundHeight(k.x, k.z) + SEAT_Y * s, z, yaw: k.h, twist: n === 1 ? 0.35 * side : 0, tilt: TILT };
  },
  /** Every bar that is not wound up: in the hand, behind them, on the track, reeling in */
  bars(run, g, c, ahead) {
    const tb = run.tb, load = tb.load ||= tbarAttendant.track(c, 0), now = new Set(), entry = (i) => (c && i < c.count ? c.entry(c.count - 1 - i) : null);
    const set = (i, b) => { const e = entry(i); tb.last.set(i, b); now.add(i); if (e) { e.bar = b; tb.out.add(i); } return b; };
    // in the hand: from where it hangs wound up down behind the two
    tb.held = null;
    if (g.hold) {
      const h = hangerAt(g, g.hold.bar), q = tbarAttendant.track(c, h), k = smooth(g.hold.t / TBAR.pull), p = g.lane[0], b = tbarAttendant.seat(load, p?.kind === 'kids', 2), r = atRest({}, q.x, q.y, q.z, q.h);
      tb.held = set(g.hold.bar, { ...b, x: mix(r.x, b.x, k), y: mix(r.y, b.y, k), z: mix(r.z, b.z, k), tilt: TILT * smooth((h + 1) / 4) });
    }
    for (const u of g.up) {
      const h = hangerAt(g, u.bar), k = u.off ? tbarAttendant.track(c, u.p + (u.p > 0 ? ahead * (u.v / Math.max(0.1, g.v)) : 0)) : load, b = tbarAttendant.seat(k, u.kind === 'kids', u.n);
      b.tilt = TILT * smooth((h + 1) / 4);
      set(u.bar, b);
    }
    // let go: the spring winds it in, it swings after the hanger
    for (const l of g.loose) {
      const q = tbarAttendant.track(c, hangerAt(g, l.bar)), by = q.y - TBAR_BOX;
      if (!l.at) { const w = tb.last.get(l.bar) || { ...atRest({}, q.x, q.y, q.z, q.h), yaw: q.h }, dx = w.x - q.x, dz = w.z - q.z, d = dx * Math.sin(q.h) + dz * Math.cos(q.h); l.at = { L: Math.hypot(d, by - w.y), a: Math.atan2(d, by - w.y), side: dx * Math.cos(q.h) - dz * Math.sin(q.h) }; }
      const { L, a, side } = l.at, len = mix(L, TBAR_REST - TBAR_BOX, smooth(l.t / 0.9)), swing = a * Math.exp(-l.t * 0.9) * Math.cos(l.t * 4.4) + 0.22 * Math.exp(-l.t * 0.8) * Math.sin(l.t * 7), d = Math.sin(swing) * len, w = side * Math.exp(-l.t * 2) * Math.cos(l.t * 5);
      set(l.bar, { x: q.x + Math.sin(q.h) * d + Math.cos(q.h) * w, y: by - Math.cos(swing) * len, z: q.z + Math.cos(q.h) * d - Math.sin(q.h) * w, yaw: q.h + 0.8 * Math.sin(l.t * 5) * Math.exp(-l.t), twist: 0.6 * Math.sin(l.t * 6) * Math.exp(-l.t), tilt: -swing * 0.35 });
    }
    for (const i of tb.out) if (!now.has(i)) { const e = entry(i); if (e) e.bar = null; tb.out.delete(i); tb.last.delete(i); }
  },
  crowd(run, g, c, eye) {
    const tb = run.tb, P = tb.people, D = TBAR.dir, R = TBAR.right, yaw = TBAR.heading, T = g.t;
    const spot = (on, side) => ({ x: TBAR.load.x + D.x * on + R.x * side, z: TBAR.load.z + D.z * on + R.z * side });
    // one of a party round its middle, `e` 1 on the left, -1 on the right
    const one = (p, h, e, o, wide = APART) => P.add(p.x + Math.cos(h) * wide * e, p.z - Math.sin(h) * wide * e, h, { e, t: T, ...o });
    const stem = (b, k, kids) => { const up = 0.45 * (kids ? 0.75 : 1), s = Math.sin(k.h), z = Math.cos(k.h); return new THREE.Vector3(b.x + s * up * 0.72, b.y + up, b.z + z * up * 0.72); };
    P.begin(eye);
    // the queue behind its rails; the front ones glide to the mark and look back for their bar
    tb.strap.visible = false;
    const h = hangerAt(g, g.hold?.bar ?? g.next), coming = smooth((h + 13) / 5);
    g.lane.forEach((o, i) => {
      const q = lanePlace(o.pos), p = spot(q.on, q.side), dir = yaw - q.turn, kids = o.kind === 'kids', look = i === 0 && o.pos < 1 ? coming : 0, w = kids ? 0.27 : APART;
      one(p, dir, 1, { id: o.id, kids, look }, w);
      if (o.n === 2) one(p, dir, -1, { id: o.id, kids, look }, w);
      if (o.kind === 'strap' && !o.ready && i < 2) {
        const s = spot(q.on - 0.2, q.side + 0.62); tb.strap.visible = true;
        tb.strap.position.set(s.x, groundHeight(s.x, s.z) + 1.24, s.z); tb.strap.rotation.set(0.25 * Math.sin(T * 4), yaw, 0.12 * Math.sin(T * 5.3), 'YXZ');
      }
    });
    // the singles' line beside it; the one who is called glides over
    for (let i = 0; i < g.singles; i++) { const p = spot(-TBAR.gate + 0.5 - i * 1.9, TBAR.single); P.add(p.x, p.z, yaw, { id: 40 + i * 3, e: 1, t: T }); }
    const front = g.lane[0];
    if (front?.joining) {
      const k = smooth(1 - g.busy / TBAR.joinS), q = lanePlace(front.pos), a = -TBAR.gate + 0.5, on = mix(a, q.on, k), side = mix(TBAR.single, q.side + APART, k), p = spot(on, side);
      P.add(p.x, p.z, yaw - Math.atan((TBAR.single - APART) * 6 * k * (1 - k) / 4), { id: front.id, e: -1, t: T });
    }
    // on the way up: a cord's length behind their hanger, the inner hand on the stem
    for (const u of g.up) {
      const k = u.off ? tbarAttendant.track(c, u.p) : { ...tb.load }, kids = u.kind === 'kids', b = tbarAttendant.seat(k, kids, u.n), tow = u.off ? smooth(u.t / 0.35) : 0.35, jerk = u.off ? Math.exp(-u.t * 3) * Math.sin(Math.min(u.t * 9, 3.1)) : 0;
      const o = { id: u.id, kids, tow: tow + jerk * 0.7, hold: stem(b, k, kids), pitch: k.pitch, look: u.off ? 0 : 0.3 };
      one(k, k.h, 1, o, kids ? 0.27 : APART); if (u.n === 2) one(k, k.h, -1, o, kids ? 0.27 : APART);
    }
    // fallen off: sat in the snow across the track, then up and off to the side
    for (const f of g.fallen) {
      const k = tbarAttendant.track(c, f.on), t0 = f.off > 0 ? Math.max(f.off + 1.2, f.clear || 0) : f.clear || 0, down = 1 - smooth((t0 - 0.9) / 0.7), out = Math.max(0, t0 - 1.4) * 1.9;
      for (let i = 0; i < f.n; i++) {
        const e = i ? -1 : 1, back = i * 1.3, turn = mix(e * 0.9, -1.3, 1 - down);
        P.add(k.x - Math.sin(k.h) * back - Math.cos(k.h) * (out + 0.25 * -e), k.z - Math.cos(k.h) * back + Math.sin(k.h) * (out + 0.25 * -e), k.h + turn, { id: f.id, e, kids: f.kind === 'kids', down, t: T });
      }
    }
    // knocked over on the spot: down they sit, up again and off to the side
    for (const f of g.tumbled) {
      const down = smooth(f.t / 0.3) * (1 - smooth((f.t - 1.5) / 0.6)), out = 0.5 * smooth(f.t / 0.4) + Math.max(0, f.t - 1.8) * 2.2;
      for (let i = 0; i < f.n; i++) { const e = i ? -1 : 1, p = spot(0.5 - i * 0.5, out - e * APART); P.add(p.x, p.z, yaw - e * 0.6 * down - 0.9 * smooth((f.t - 1.6) / 0.5), { id: f.id, e, kids: f.kind === 'kids', down, t: T }); }
    }
    P.end();
  },
  /** The attendant: goes to meet the bar, pulls it down and along with it, back to the next one */
  attend(run, g, dt) {
    const tb = run.tb, w = tb.worker, m = tb.man, b = tb.held, D = TBAR.dir, R = TBAR.right, h = hangerAt(g, g.hold?.bar ?? g.next), last = g.up[g.up.length - 1], placed = last && last.p < 1 ? last : null;
    w.gestT = Math.max(0, w.gestT - dt);
    const rel = (p) => ({ on: (p.x - TBAR.load.x) * D.x + (p.z - TBAR.load.z) * D.z, side: (p.x - TBAR.load.x) * R.x + (p.z - TBAR.load.z) * R.z });
    const soon = !b && h > -8 && h < TBAR.take[1] && frontReady(g), to = b ? { on: clamp(rel(b).on - 0.1, -3, -0.35), side: -0.86 } : placed ? { on: -0.6, side: -1.05 } : { on: -2.4, side: soon ? -0.9 : -1.1 };
    const go = Math.min(1, (3.6 * dt) / Math.max(1e-4, Math.hypot(to.on - m.on, to.side - m.side)));
    m.on += (to.on - m.on) * go; m.side += (to.side - m.side) * go;
    const x = TBAR.load.x + D.x * m.on + R.x * m.side, z = TBAR.load.z + D.z * m.on + R.z * m.side, y = groundHeight(x, z);
    // (he faces the bar that comes, turns with it; else those on the spot)
    const q = tbarAttendant.track(tb.control, clamp(h, -9, 3)), see = b || (soon ? { x: q.x, y: q.y - TBAR_REST, z: q.z } : { x: TBAR.load.x, y: groundHeight(TBAR.load.x, TBAR.load.z) + 1.2, z: TBAR.load.z }), face = Math.atan2(see.x - x, see.z - z);
    m.yaw ??= face; const d = Math.atan2(Math.sin(face - m.yaw), Math.cos(face - m.yaw)); m.yaw += clamp(d, -7 * dt, 7 * dt);
    const f = w.figure;
    f.step(dt, x, z, m.yaw, (_o, px, pz) => groundHeight(px, pz));
    // the hands: both on the T, a hand up for the one that comes, the arm out for a call
    const rx = Math.cos(TBAR.heading), rz = -Math.sin(TBAR.heading), wants = [null, null]; // (the track's left)
    if (b) for (const i of [0, 1]) wants[i] = _hand.clone().set(b.x + rx * (i ? 0.12 : 0.48), b.y + 0.06, b.z + rz * (i ? 0.12 : 0.48));
    else if (soon && h > -5.5) wants[1] = new THREE.Vector3(mix(x, q.x, 0.45) + Math.sin(m.yaw) * 0.25, y + 2.02, mix(z, q.z, 0.45) + Math.cos(m.yaw) * 0.25);
    else if (w.gestT > 0) { const s = Math.sin(w.gestT * 14) * 0.1, a = w.gest === 'call' ? { x: x - rx * 0.25, z: z - rz * 0.25, y: y + 1.75 + s } : { x: mix(x, TBAR.load.x, 0.4), z: mix(z, TBAR.load.z, 0.4), y: y + 1.3 }; wants[w.gest === 'call' ? 1 : 0] = new THREE.Vector3(a.x, a.y, a.z); }
    w.arms.forEach((a, i) => {
      const k = 1 - Math.exp(-dt * (b ? 26 : 11));
      if (wants[i]) { if (a.w < 0.03) a.hand.copy(wants[i]); else a.hand.lerp(wants[i], b ? 1 : k); }
      a.w += ((wants[i] ? 1 : 0) - a.w) * k;
      if (a.w > 0.02) f.reach(i, a.hand, _pole.set((i ? -1 : 1) * Math.cos(m.yaw) * 0.5, -1, -(i ? -1 : 1) * Math.sin(m.yaw) * 0.5), a.w);
    });
    f.look(dt, see);
    w.cast.flush();
  },
  /** Beside the loading point, the rope's way from left to right; up the track when somebody lies on it */
  camera(run, g, cam, dt) {
    const tb = run.tb, L = TBAR.load, D = TBAR.dir, R = TBAR.right, gy = groundHeight(L.x, L.z), f = g.fallen.find((q) => q.off < 0.9), d = !!f && live(run);
    tb.up += ((d ? 1 : 0) - tb.up) * (1 - Math.exp(-dt * 3.4));
    const k = smooth(tb.up), at = (on, side, y) => [L.x + D.x * on + R.x * side, gy + y, L.z + D.z * on + R.z * side];
    if (f) tb.fell = tbarAttendant.track(tb.control, f.on);
    // (a phone: the queue and the spot between the mission's card above and the strip below, on its side and upright)
    const W = globalThis.innerWidth || 1600, H = globalThis.innerHeight || 900, shape = H > W ? 2 : H <= 480 ? 1 : 0;
    const a = [at(3.6, 8.2, 2.7), at(2.6, 9.6, 3.0), at(4.2, 15.5, 4.4)][shape], b = tb.fell ? [tb.fell.x - Math.sin(tb.fell.h) * 13 - Math.cos(tb.fell.h) * 4, groundHeight(tb.fell.x, tb.fell.z) + 2.2, tb.fell.z - Math.cos(tb.fell.h) * 13 + Math.sin(tb.fell.h) * 4] : at(4.5, 2.6, 3.6), la = [at(-0.7, -0.4, 1.75), at(-3.1, -0.4, 2.35), at(-2.4, -0.4, 1.5)][shape], F = tb.fell, lb = F ? [F.x, groundHeight(F.x, F.z) + 0.6, F.z] : la;
    cam.position.set(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k));
    cam.up.set(0, 1, 0);
    cam.lookAt(mix(la[0], lb[0], k), mix(la[1], lb[1], k), mix(la[2], lb[2], k));
    cam.updateMatrixWorld();
  },
  draw(run, g, dt) {
    const tb = run.tb, U = tb.ui, held = g.hold?.bar ?? -1;
    tb.hud.update(dt, { points: g.points, mult: g.mult });
    U.strip.classList.toggle('is-held', held >= 0);
    U.bars.forEach((n, j) => { const i = g.next - 1 + j, x = X(hangerAt(g, i)); n.hidden = i < 0 || x > 101 || x < -1; n.style.left = `${x.toFixed(2)}%`; n.classList.toggle('is-held', i === held); n.classList.toggle('is-gone', i < g.next); });
    U.cards.forEach((n, i) => {
      const o = g.lane[i], done = o && ((o.kind === 'single' && o.n === 2) || (o.kind === 'strap' && o.ready) || (o.kind === 'kids' && g.v <= TBAR.kidSpeed)), k = !o ? '' : done ? 'ok' : o.kind, text = !o ? '' : t(done && o.kind !== 'pair' ? 'Ready to go' : PARTY_TEXT[o.kind]);
      if (n.dataset.k !== k) n.dataset.k = k;
      if (n.textContent !== text) n.textContent = text;
    });
    U.notches.forEach((n, i) => { const on = (g.held > 0 ? 0 : g.notch) === i; if (n.classList.contains('is-on') !== on) n.classList.toggle('is-on', on); });
    const d = live(run) ? danger(g) : null;
    if (U.alarm.hidden === !!d) U.alarm.hidden = !d;
    if (d) {
      const text = t(d.stopped ? 'The rope stands: they are getting off the track' : 'Fallen on the track: stop the rope! (S)');
      if (U.word.textContent !== text) U.word.textContent = text;
      U.alarm.classList.toggle('is-safe', d.stopped);
      U.left.style.transform = `scaleX(${clamp(d.stopped ? d.clear : d.left / TBAR.fall.dangerS, 0, 1).toFixed(3)})`;
    }
  }
};
export const TBAR_FEATURES = { tbarAttendant };
