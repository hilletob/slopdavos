import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { ADITS } from './missions-data-mine.js';
import { MineAudio } from './mine-audio.js';
import { OreView } from './missions-mine-ore.js';
import { TourView } from './missions-mine-tour.js';
import { Cast } from './mission-people.js';
import { styleOnce } from './missions-blaulicht.js';
import { live } from './police-kit.js';
import { getLanguage } from './i18n.js';
import { el } from './dom.js';

// js/missions-mine.js
// The Silberberg's feature (js/missions.js takes MINE_FEATURES into its FEATURES; js/missions-data-mine.js has the two
// missions, def.mine.kind 'ore' | 'tour'): the adit's portal in the world (built for the run only), Jöri waiting at it on the
// tour, and what is played behind it, js/missions-mine-ore.js or js/missions-mine-tour.js, made when the player steps in and
// gone when they are out again. Here too are Jöri's words and his questions at the bottom of the picture.

const CSS = `
.mine-say, .mine-quiz { position: fixed; left: 50%; bottom: calc(100px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); z-index: 14; width: min(540px, calc(100vw - 32px)); box-sizing: border-box; background: rgba(14, 10, 6, 0.88); border: 1px solid rgba(255, 200, 120, 0.35); border-radius: 14px; padding: 11px 16px; color: #f6ead2; font: 500 16px/1.4 Inter, system-ui, sans-serif; }
.mine-say { pointer-events: none; opacity: 0; transition: opacity 0.25s; } .mine-say.is-on { opacity: 1; } .mine-quiz { z-index: 15; } .mine-quiz[hidden] { display: none; } .mine-say b, .mine-quiz b { color: #ffc46a; margin-right: 7px; }
.mine-quiz div { display: flex; gap: 8px; margin-top: 9px; } .mine-quiz button { flex: 1; min-height: 44px; border: 1px solid rgba(255, 200, 120, 0.55); background: rgba(255, 196, 106, 0.14); color: #ffe6ba; border-radius: 10px; padding: 8px 10px; font: 700 15px Inter, system-ui, sans-serif; cursor: pointer; } .mine-quiz button:hover { background: rgba(255, 196, 106, 0.3); }
@media (max-height: 520px) { .mine-say, .mine-quiz { width: min(420px, 50vw); bottom: calc(18px + env(safe-area-inset-bottom, 0px)); font-size: 13.5px; padding: 8px 12px; } .mine-quiz button { font-size: 13px; padding: 6px; } }
@media (max-width: 560px) and (min-height: 521px) { .mine-say, .mine-quiz { bottom: calc(210px + env(safe-area-inset-bottom, 0px)); } }
`;

// --- The portal in the world ---------------------------------------------------------------------------------------------------
function buildPortal(group, a, name) {
  const g = new THREE.Group();
  g.name = 'MinePortal';
  g.position.set(a.x, groundHeight(a.x, a.z), a.z);
  g.rotation.y = a.heading; // (local +z: into the mountain)
  const wood = new THREE.MeshStandardNodeMaterial({ color: 0x5a3b22, roughness: 0.9 }), rock = new THREE.MeshStandardNodeMaterial({ color: 0x7d746a, roughness: 1 });
  const add = (geometry, material, x, y, z) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  // the opening: a black box into the slope, the frame round its mouth, the rock face round it, the spoil heap
  add(new THREE.BoxGeometry(5.0, 3.4, 1.2), rock, 0, 1.1, 1.0);
  add(new THREE.BoxGeometry(1.5, 2.0, 4), new THREE.MeshBasicNodeMaterial({ color: 0x050403 }), 0, 0.9, 2.15);
  for (const x of [-0.86, 0.86]) add(new THREE.BoxGeometry(0.22, 2.3, 0.22), wood, x, 1.0, 0);
  add(new THREE.BoxGeometry(2.2, 0.28, 0.28), wood, 0, 2.2, 0);
  add(new THREE.SphereGeometry(2.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.4, 0.5, 1), rock, 3.0, -0.2, -2.4);
  const c = el('canvas'); c.width = 512; c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = '#3b2716'; x.fillRect(0, 0, 512, 96);
  x.fillStyle = '#f1e2c4'; x.font = '700 38px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(`Glück auf · ${name}`, 256, 50);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.BoxGeometry(2.3, 0.43, 0.06), new THREE.MeshStandardNodeMaterial({ map: tex, roughness: 0.8 }), 0, 2.68, -0.1).rotation.y = Math.PI; // (it faces out of the mountain)
  group.add(g);
}

// --- What Jöri says -----------------------------------------------------------------------------------------------------------------
// (the lines are pairs [English, German] of js/missions-data-mine-tour.js)
const own = (pair) => pair[getLanguage() === 'de' ? 1 : 0];
class Talk {
  constructor(run) {
    this.say = el('div', 'mine-say'); this.quiz = el('div', 'mine-quiz'); this.quiz.hidden = true; document.body.append(this.say, this.quiz);
    run.cleanups.push(() => { this.say.remove(); this.quiz.remove(); });
  }
  show(line) {
    if (line === this.line) return;
    this.line = line; this.say.classList.toggle('is-on', !!line);
    if (line) this.say.replaceChildren(el('b', null, 'Jöri:'), document.createTextNode(own(line)));
  }
  ask(q, pick) {
    this.quiz.hidden = !q;
    if (!q) return;
    this.show(null);
    const row = el('div');
    q.answers.forEach((a, i) => { const b = el('button', null, `${i + 1} · ${own(a)}`); b.type = 'button'; b.addEventListener('click', () => pick(i)); row.append(b); });
    this.quiz.replaceChildren(el('b', null, 'Jöri:'), document.createTextNode(own(q.ask)), row);
  }
}
const ground = (_, x, z) => groundHeight(x, z); // (as PersonRig asks for it)
const GREET = ['Glück auf! I am Jöri. Come, I will show you our mountain.', 'Glück auf! Ich bin Jöri. Komm, ich zeige dir unseren Berg.'];

// --- The feature --------------------------------------------------------------------------------------------------------------------
const wanted = (run) => live(run) && !!run.def.objectives[run.index]?.inside;

const mineFeature = {
  setup(run) {
    styleOnce('mine-css', CSS);
    const kind = run.def.mine?.kind || 'ore', adit = ADITS[run.def.mine?.adit || 'hilfsstollen'], M = run.mine = { kind, adit, view: null, audio: null, key: false, greetT: 0, off: null, talk: new Talk(run) };
    buildPortal(run.group, adit, kind === 'tour' ? 'Dalvazzer' : 'Hilfsstollen');
    run.listen(window, 'keyup', (e) => { if (e.code === 'Space') M.key = false; }, { capture: true });
    run.listen(window, 'blur', () => { M.key = false; if (M.view) M.view.hold.act = M.view.hold.brake = false; });
    if (kind === 'tour') {
      M.cast = new Cast(run, 1); M.jo = M.cast.add({ model: 'm02', outfit: 'mineGuide', seed: 0.7, tall: 1.02 });
      const A = adit, x = A.door.x - A.out[1] * 1.9 - A.out[0] * 0.6, z = A.door.z + A.out[0] * 1.9 - A.out[1] * 0.6;
      M.at = { x, z }; M.jo.place(x, z, Math.atan2(A.out[0], A.out[1]), ground);
    }
  },
  reset(run) { mineFeature.leave(run); const M = run.mine; M.audio?.dispose(); M.audio = new MineAudio(run.hooks.audio); M.key = false; M.greetT = 0; M.talk.show(null); M.talk.ask(null); if (run.state) run.state.game = null; },
  teardown(run) { mineFeature.leave(run); run.mine.audio?.dispose(); },
  key(run, e) {
    const M = run.mine, v = M?.view;
    if (!v || run.phase === 'intro') return;
    const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
    if (e.code !== 'Space' && !(n !== undefined && v.game.quiz)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (n !== undefined) v.answer(n); else M.key = true;
  },
  enter(run) {
    const M = run.mine;
    M.view = M.kind === 'tour' ? new TourView(run, M.adit.door, M.audio, M.talk) : new OreView(run, M.adit.door, M.audio);
    M.off = [run.button('up', null), run.button('use', null), run.actions(M.view.actions(), { replace: true })];
    run.vehiclePanel({ mode: 'person', label: 'In the Silberberg', speed: false, camera: false });
    run.hooks.actions?.notify();
  },
  leave(run) {
    const M = run.mine;
    if (!M?.view) return;
    M.view.leave(); M.view = null;
    for (const f of M.off || []) f?.();
    M.off = null; run.vehiclePanel(null); run.hooks.actions?.notify();
    // (out of the dark into the light: white for a moment)
    if (run.phase === 'done') { const w = el('div'); w.style.cssText = 'position:fixed;inset:0;background:#fff;z-index:11;pointer-events:none;transition:opacity 1.1s'; document.body.append(w); requestAnimationFrame(() => requestAnimationFrame(() => { w.style.opacity = '0'; })); setTimeout(() => w.remove(), 1300); }
  },
  update(run, ctx, dt, cm) {
    const M = run.mine;
    if (!M.view && wanted(run) && !run.state.game) mineFeature.enter(run);
    if (M.view && live(run)) M.view.update(run, dt, cm, M.key);
  },
  after(run, ctx, dt) {
    const M = run.mine;
    if (M.view && !live(run)) mineFeature.leave(run); // (done, or broken off: back at the door)
    if (M.view) M.view.after(ctx.camera, dt);
    if (!M.jo) return;
    // Jöri before the portal: he looks at whoever comes, and greets them
    const j = M.jo, near = Math.hypot(ctx.x - M.at.x, ctx.z - M.at.z), out = live(run) && !M.view && run.index === 0;
    j.shown = out;
    if (out) {
      j.step(Math.min(dt, 0.05), M.at.x, M.at.z, near < 20 ? Math.atan2(ctx.x - M.at.x, ctx.z - M.at.z) : j.yaw, ground); j.mood(M.greetT > 0 && M.greetT < 4.5 ? 'talk' : 'idle');
      if (near < 14 && !M.greetT) M.greetT = 0.01;
      if (M.greetT) { M.greetT += dt; M.talk.show(M.greetT < 5 ? GREET : null); }
    }
    if (out || j.warm > 0) M.cast.flush();
  }
};

export const MINE_FEATURES = { mine: mineFeature };
