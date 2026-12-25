import * as THREE from 'three/webgpu';
import { styleOnce } from './missions-blaulicht.js';
import { num } from './police-kit.js';
import { choiceCards, hudPanel, setText } from './hud-kit.js';
import { t } from './i18n.js';
import { el } from './dom.js';

// js/missions-lens.js
// Looking through glass and choosing from a card, for the missions on foot that are won by a good eye
// (js/missions-ibex.js, js/missions-mushrooms.js, js/missions-squirrel.js):
//   Lens      the game's camera taken for a spotting scope, a rifle's scope or a hand lens: turned by the walking keys, the
//             touch stick, a gamepad and by dragging, the slower the closer it is zoomed; given back on close()
//   pickCard  a card of up to four choices with a picture each: keys, touch, gamepad
// (hud-kit)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const _a = new THREE.Vector3();
const CSS = `
.ml-glass { position: fixed; inset: 0; z-index: 8; pointer-events: none; } .ml-glass[hidden] { display: none; }
.ml-glass.is-scope, .ml-glass.is-rifle { --r: min(43vh, 43vw); background: radial-gradient(circle var(--r) at 50% 50%, rgba(0, 0, 0, 0) 95%, rgba(4, 5, 7, 0.97) 100%); }
.ml-glass.is-rifle::before, .ml-glass.is-rifle::after { content: ''; position: absolute; background: rgba(8, 9, 11, 0.85); } .ml-glass.is-rifle::before { left: calc(50% - min(43vh, 43vw)); width: calc(2 * min(43vh, 43vw)); top: 50%; height: 1.5px; -webkit-mask: linear-gradient(90deg, #000 46%, transparent 46% 54%, #000 54%); mask: linear-gradient(90deg, #000 46%, transparent 46% 54%, #000 54%); } .ml-glass.is-rifle::after { top: calc(50% - min(43vh, 43vw)); height: calc(2 * min(43vh, 43vw)); left: 50%; width: 1.5px; -webkit-mask: linear-gradient(#000 46%, transparent 46% 54%, #000 54%); mask: linear-gradient(#000 46%, transparent 46% 54%, #000 54%); }
.ml-glass > b { position: absolute; left: 50%; top: 50%; width: 5px; height: 5px; margin: -2px 0 0 -2px; border-radius: 50%; background: var(--bad); box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.4); } .ml-glass.is-scope > b { background: rgba(255, 255, 255, 0.8); }
.ml-note { font-weight: 650; white-space: nowrap; color: var(--tone); }
.ml-card { width: auto; max-width: 100%; } .ml-card .hud-choice-row { display: flex; justify-content: center; } .ml-card .hud-pick { flex: 0 1 122px; gap: 5px; padding: 5px; } .ml-card .hud-pick canvas { width: 104px; background: #eef2f6; } .ml-card kbd { position: absolute; margin: 4px; align-self: flex-start; }
.is-compact .ml-card .hud-pick { flex-basis: 92px; font-size: var(--t-1); } .is-compact .ml-card .hud-pick canvas { width: 76px; } .is-compact .ml-card kbd { display: none; } .is-short .ml-card .hud-pick canvas { width: 62px; }
`;

export class Lens {
  /** `kinds`: { id: { fov: [widest, closest] in degrees up and down, glass: 'scope' | 'rifle' | '' } } */
  constructor(run, kinds) {
    styleOnce('mission-lens-css', CSS);
    this.run = run; this.kinds = kinds; this.kind = null; this.zoom = 0; this.want = 0; this.yaw = this.pitch = 0; this.eye = new THREE.Vector3(); this.dir = new THREE.Vector3(0, 0, 1); this.held = 0; this.fov0 = 0;
    this.glass = el('div', 'ml-glass'); this.glass.append(el('b')); this.glass.hidden = true;
    this.note = hudPanel(run, 'dock', 'info', 'ml-note'); this.note.hidden = true;
    document.body.append(this.glass);
    run.cleanups.push(() => { this.close(); this.glass.remove(); });
  }
  get on() { return !!this.kind; }
  open(kind, yaw, pitch) {
    const cs = this.run.hooks.cameraSystem;
    if (!this.kind) { this.fov0 = cs.camera.fov; this.yaw = yaw; this.pitch = pitch; }
    this.kind = kind; this.want = this.zoom = 0; cs.orbitYawOffset = cs.orbitPitchOffset = 0;
    this.glass.className = `ml-glass is-${this.kinds[kind].glass}`; this.glass.hidden = false; this.run.hooks.actions?.notify();
  }
  close() {
    if (!this.kind) return;
    const cs = this.run.hooks.cameraSystem;
    cs.camera.fov = this.fov0; cs.camera.updateProjectionMatrix(); cs.orbitYawOffset = cs.orbitPitchOffset = 0;
    this.kind = null; this.glass.hidden = true; this.note.hidden = true; this.run.hooks.actions?.notify();
  }
  fov() { const [wide, close] = this.kinds[this.kind].fov; return wide * (close / wide) ** this.zoom; }
  /** The look turned by what is held (`k`: the controllers' keys) and dragged; `slow`: 0..1 of the usual rate over a target */
  turn(dt, k, slow = 1) {
    if (!this.kind) return;
    const cs = this.run.hooks.cameraSystem, x = num(k.right) - num(k.left), y = num(k.forward) - num(k.backward), f = this.fov(), rate = (f * Math.PI) / 180 * 0.62;
    this.zoom += clamp(this.want - this.zoom, -2.6 * dt, 2.6 * dt);
    this.held = x || y ? Math.min(1.4, this.held + dt) : 0;
    const r = rate * (0.45 + this.held) * slow * dt, drag = f / 62;
    this.yaw += -x * r + (cs.orbitYawOffset || 0) * drag; this.pitch = clamp(this.pitch + y * r - (cs.orbitPitchOffset || 0) * drag, -0.9, 0.9);
    cs.orbitYawOffset = cs.orbitPitchOffset = 0;
  }
  /** Eased towards a point of the world */
  follow(dt, at, eye, k = 6) {
    const yaw = Math.atan2(at.x - eye.x, at.z - eye.z), pitch = Math.atan2(at.y - eye.y, Math.hypot(at.x - eye.x, at.z - eye.z)), q = 1 - Math.exp(-dt * k), d = yaw - this.yaw;
    this.yaw += (d - Math.round(d / (Math.PI * 2)) * Math.PI * 2) * q; this.pitch += (pitch - this.pitch) * q;
  }
  /** The camera set at `eye`, the hand's `sway` { x, y } (rad) on top; `fov` instead of the zoom's own */
  apply(cam, eye, sway = null, fov = this.fov()) {
    const yaw = this.yaw + (sway?.x || 0), pitch = this.pitch + (sway?.y || 0);
    this.dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); this.eye.copy(eye);
    cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(_a.copy(eye).add(this.dir));
    if (Math.abs(cam.fov - fov) > 1e-4) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }
  say(line, tone = '') { this.note.hidden = !line; if (!line) return; setText(this.note, t(line)); this.note.dataset.tone = tone === 'good' ? 'ok' : tone; }
}

/** update({ key, title, picks: [{ id, label, draw(canvas context, w, h) or picture: canvas }], sel, right, wrong }) or null; `pick(i)`: tapped */
export function pickCard(run, pick) {
  styleOnce('mission-lens-css', CSS);
  const cards = choiceCards(run, { onPick: pick });
  cards.root.classList.add('ml-card');
  let shown = null, pictures = [];
  const drawn = (p) => { if (!p.draw) return p.picture; const v = document.createElement('canvas'); v.width = 208; v.height = 132; p.draw(v.getContext('2d'), 208, 132); return v; };
  return {
    update(c) {
      if (!c) { cards.hide(); shown = null; return; }
      if (shown !== c.key) { shown = c.key; pictures = c.picks.map(drawn); }
      cards.show({ title: c.title, items: c.picks.map((p, i) => ({ id: i, label: p.label, picture: pictures[i], key: String(i + 1), state: c.right != null && i === c.right ? 'right' : c.wrong != null && i === c.wrong ? 'wrong' : i === c.sel && c.right == null ? 'on' : '' })) });
    }
  };
}
