import * as THREE from 'three/webgpu';
import { groundHeight, surfaceHeight } from './terrain.js';
import { Cast, OUTFITS } from './mission-people.js';
import { buildPad, regOf, wearHeli } from './own-heli.js';
import { PAINTS, heliSize } from './heli-shapes.js';
import { dockPanel, hudSay } from './hud-kit.js';
import { blip } from './missions-gastro.js';
import { getLanguage } from './i18n.js';
import { Radio } from './radio.js';
import { radioText } from './voice-lines.js';
import { HOLD, LEGS, SHUTTLE, SHUTTLE_PADS, ZONE } from './missions-data-shuttle.js';

// js/missions-shuttle.js
// (hud-kit)
// The runtime of the VIP shuttle (js/missions-data-shuttle.js has the rules, js/event-wef-heliport.js the heliport): the player's own
// helicopter if there is one (js/own-heli.js), two pads, the guests who walk to it and away from it, the closed airspace as a red wall
// one sees from afar and on the map, the ring over the lake; the tower on the radio, its words on the page too.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, k) => a + (b - a) * k;
const LENT = 'black', WALL = 700, GUESTS = 2;
const floor = (_o, x, z) => surfaceHeight(x, z);
/** What the tower says to an event of the rules */
const TOWER = {
  cleared: (e) => (e.leg.id === 'schatzalp' ? 'tower-takeoff' : null), early: () => 'tower-early', zone: () => 'tower-zone', 'zone-last': () => 'tower-zone-last',
  hold: () => 'tower-hold', land: () => 'tower-land', uncleared: () => 'tower-uncleared', next: (e) => `tower-next-${e.leg.id}`, end: () => 'tower-end'
};
const URGENT = new Set(['early', 'zone', 'zone-last', 'uncleared']);

/** The wall of the closed airspace: stripes going up, both sides */
function wall() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,60,50,.16)'; g.fillRect(0, 0, 64, 128); g.fillStyle = 'rgba(255,70,55,.5)';
  for (let i = -2; i < 4; i++) { g.beginPath(); g.moveTo(0, i * 64 + 64); g.lineTo(64, i * 64); g.lineTo(64, i * 64 + 14); g.lineTo(0, i * 64 + 78); g.fill(); }
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(96, 22); map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(ZONE.r, ZONE.r, WALL, 96, 1, true), new THREE.MeshBasicNodeMaterial({ map, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.position.set(ZONE.x, groundHeight(ZONE.x, ZONE.z) + WALL / 2 - 60, ZONE.z); m.renderOrder = 5; m.name = 'ClosedAirspace';
  return m;
}

const shuttle = {
  setup(run) {
    const cm = run.hooks.controllerManager, ent = cm.entities.helicopter, mine = cm.ownHelis?.[0] || null, look = mine?.look || LENT;
    wearHeli(ent, { id: 'shuttle', look });
    run.cleanups.push(() => { if (ent.own?.id === 'shuttle') wearHeli(ent, null); });
    run.vehiclePanel({ mode: 'helicopter', label: regOf(look), topSpeedKmh: 250 });
    const pads = ['schatzalp', 'lydia'].map((id) => buildPad(SHUTTLE_PADS[id]));
    for (const p of pads) { run.group.add(p); p.updateMatrixWorld(true); }
    const w = run.shuttle = {
      wall: wall(), ring: new THREE.Mesh(new THREE.TorusGeometry(HOLD.r, 1.1, 8, 72).rotateX(Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: 0xffc83d, transparent: true, opacity: 0.85 })),
      cast: new Cast(run, GUESTS), radio: new Radio(run.hooks.audio, getLanguage), size: heliSize(PAINTS[look][0]), guests: [], stage: '', doorAt: null,
      hud: dockPanel(run, { rows: [{ id: 'comfort', label: 'Comfort of the guests' }, { id: 'hold', label: 'Waiting over the lake' }], hidden: true })
    };
    w.ring.position.set(HOLD.x, groundHeight(HOLD.x, HOLD.z) + 55, HOLD.z);
    w.ring.visible = false;
    run.group.add(w.wall, w.ring);
    w.guests = Array.from({ length: GUESTS }, (_, i) => w.cast.add({ model: ['m02', 'f01'][i], outfit: OUTFITS.evCoat ? 'evCoat' : 'own', seed: 0.3 + i * 0.37, female: i === 1 }));
    w.radio.load('tower-');
    run.cleanups.push(() => w.radio.clear());
    const map = run.hooks.mapSystem;
    if (map) {
      const layer = { draw(ctx, v) {
        const r = Math.abs(v.toX(ZONE.x + ZONE.r) - v.toX(ZONE.x));
        ctx.beginPath(); ctx.arc(v.toX(ZONE.x), v.toY(ZONE.z), r, 0, 7); ctx.fillStyle = 'rgba(255,60,50,.18)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ff4a3c'; ctx.stroke();
      } };
      (map.overlays ||= []).push(layer);
      run.cleanups.push(() => { map.overlays = map.overlays.filter((o) => o !== layer); });
    }
  },
  reset(run) {
    const w = run.shuttle;
    w.radio.clear(); w.stage = ''; w.greeted = false; w.ring.visible = false;
    for (const f of w.guests) f.shown = false;
  },
  /** Beside the helicopter: `out` m to its left from the middle, `ahead` m to the nose */
  beside(ent, out, ahead) { const s = Math.sin(ent.heading), c = Math.cos(ent.heading); return { x: ent.position.x + c * out + s * ahead, z: ent.position.z - s * out + c * ahead }; },
  update(run) {
    const w = run.shuttle, g = run.state?.game;
    if (!w.greeted && w.radio.voices.has('tower-hello')) { w.greeted = true; w.radio.call('tower-hello', { after: 0.8 }); hudSay(radioText('tower-hello'), 'info', 6); }
    if (!g) return;
    for (const e of g.events.splice(0)) shuttle.event(run, g, e);
  },
  event(run, g, e) {
    const w = run.shuttle, id = TOWER[e.kind]?.(e), bad = URGENT.has(e.kind);
    if (id) { w.radio.call(id, { now: bad }); hudSay(radioText(id), bad ? 'bad' : 'info', 4.5); }
    if (e.kind === 'cleared' && !id) hudSay('Cleared for take-off', 'ok', 2);
    else if (e.kind === 'without') hudSay('The guests are still outside!', 'bad', 2.5);
    else if (e.kind === 'aboard') blip(run, 'good');
    else if (e.kind === 'rough') hudSay('"Oh! My glass!"', 'warn', 1.8);
    else if (e.kind === 'down') { blip(run, 'good'); hudSay(e.r.soft > 0.8 && e.r.spot > 0.6 ? 'Like on a cushion' : e.r.soft < 0.35 ? 'That was a bump' : 'Safely down', e.r.soft < 0.35 ? 'warn' : 'gold', 1.8); }
  },
  after(run, ctx, dt) {
    const w = run.shuttle, g = run.state?.game, ent = run.hooks.controllerManager.entities.helicopter, on = run.phase === 'ready' || run.phase === 'running';
    w.radio.update(dt);
    if (!g) return;
    const leg = LEGS[g.leg], d = Math.hypot(ctx.x - ZONE.x, ctx.z - ZONE.z);
    w.wall.material.opacity = clamp(1.05 - Math.abs(d - ZONE.r) / 2600, 0.25, 0.9);
    w.ring.visible = on && !!leg.hold && g.stage === 'fly' && g.asked && !g.held;
    w.hud.show(on && g.stage === 'fly');
    w.hud.update({ rows: {
      comfort: { f: g.comfort / 100, tone: g.comfort > 75 ? 'ok' : g.comfort > 45 ? 'warn' : 'bad' },
      hold: { hidden: !w.ring.visible, f: g.holdT / HOLD.s, tone: 'info' }
    } });
    // the guests: from beside the nose to the door, and away again
    const boarding = g.stage === 'board', k = boarding ? clamp(g.boardT / (SHUTTLE.boardS - 0.4), 0, 1) : g.stage === 'off' ? clamp(g.offT / SHUTTLE.offS, 0, 1) : 1;
    w.guests.forEach((f, i) => {
      const late = i * 0.16, q = clamp((k - late) / (1 - 0.16 * (GUESTS - 1)), 0, 1), door = w.size.w / 2 + 0.55;
      const show = on && ((boarding && q < 1) || (g.stage === 'off' && q > 0));
      if (!show) { f.shown = false; return; }
      const t = boarding ? 1 - q : q, p = shuttle.beside(ent, mix(door, door + 5.5 + i * 0.7, t), mix(0.6, 9 + i * 1.3, t));
      const to = boarding ? shuttle.beside(ent, door, 0.6) : shuttle.beside(ent, door + 9, 15), yaw = Math.atan2(to.x - p.x, to.z - p.z);
      if (!f.shown) { f.place(p.x, p.z, yaw, floor); f.shown = true; } else f.step(dt, p.x, p.z, yaw, floor);
    });
    w.cast.flush();
  }
};
export const SHUTTLE_FEATURES = { shuttle };
