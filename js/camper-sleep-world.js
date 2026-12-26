import { tally } from './play-stats.js';
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted } from './missions-props.js';
import { dialogHead } from './missions.js';
import { setLocalizedText, t } from './i18n.js';
import { fastForwardTarget, formatClock } from './game-clock.js';
import { QUALITY } from './quality.js';
import { el } from './dom.js';
import { buildCamperRoof } from './camper-roof.js';
import {
  CAMPSITES, SLEEP, bedText, camperHintSubText, camperHintText, campingFine, campsiteAt, createSleep, driveOnText, fineText, foundKicker, foundText, foundTitle, goodNightText,
  isCamper, isNight, middleOf, morningSubText, morningText, placeText, ruleText, sleepLabel, sleepOnText, sleepTargets, untilText, wakeLabel
} from './camper-sleep.js';

// js/camper-sleep-world.js
// Sleeping in the van with the pop-up roof (js/camper-sleep.js has the rules): the action (T while it stands), the dialog,
// the roof going up (js/camper-roof.js), the night as a time-lapse in the open world, the patrol car that stops with its blue
// light on, the campsites on the map and their signs. Nothing of it during a mission. Driving off wakes you.

const OPEN_S = 1.3, KNOCK_S = 1.6, LIGHT_EVERY = 0.12; // s: the roof up; from the blue light to the dialog; between two steps of the light
const SIGN_RADIUS = QUALITY.mobile ? 160 : 380;

// The blue board with the white tent, on its post
function signGeometry() {
  const box = (w, h, d, hex, x, y, z) => painted(new THREE.BoxGeometry(w, h, d), hex).translate(x, y, z);
  const tri = (pts, hex, z) => painted(new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p)))), hex).translate(0, 2.15, z);
  return mergeGeometries([
    box(0.07, 2.5, 0.07, 0x8b9196, 0, 1.25, -0.05), box(0.76, 0.76, 0.03, 0xf4f5f2, 0, 2.15, 0), box(0.7, 0.7, 0.03, 0x0b4da2, 0, 2.15, 0.006),
    tri([[-0.27, -0.2], [0.27, -0.2], [0, 0.23]], 0xf4f5f2, 0.023), tri([[-0.09, -0.2], [0.09, -0.2], [0, 0.03]], 0x0b4da2, 0.026)
  ]);
}

export function buildCamperSleep({ scene, controllerManager: cm, missions, mapSystem, gta, actions, clock, applyClock, fastForward, pursuit, clear, wallet, say, chase }) {
  const car = cm.entities.car, body = () => gta?.takeover?.body;
  const inCamper = () => cm.activeMode === 'car' && body()?.kind === 'traffic' && isCamper(body());
  const speed = () => Math.hypot(car.speed || 0, car.vx || 0, car.vz || 0);
  let sleep = null; // the sleep under way (createSleep)
  let found = null; // { t, car, fine, time }: they stand there, the knock comes
  let paidUntil = 0; // (the clock's total: they have been here tonight, until the morning they do not come again)
  const paid = () => clock.total < paidUntil;
  let up = 0, want = 0, lightIn = 0, starting = null, ready = false;
  const roofs = {};
  let roof = null;

  const canSleep = () => !sleep && !found && !starting && inCamper() && !missions?.run && !clock.held && !clock.frozen && !pursuit.pursuit.on && !fastForward.running && speed() < SLEEP.still && !car.tip?.down && !car.airborne;

  // --- The dialogs --------------------------------------------------------------------------------------------------------
  const dialog = el('dialog', 'panel mission-dialog home-dialog');
  const head = el('div'), status = el('p', 'home-status'), note = el('p', 'figure-note home-note'), buttons = el('div', 'home-actions');
  dialog.append(head, status, note, buttons);
  document.body.append(dialog);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  const button = (text, run, secondary = false) => {
    const b = el('button', `mission-btn${secondary ? ' mission-btn-secondary' : ''}`);
    b.type = 'button';
    setLocalizedText(b, text);
    b.addEventListener('click', run);
    return b;
  };
  function show(kicker, title, state, statusText, noteText, list) {
    head.replaceChildren(dialogHead(kicker, title, () => dialog.close()));
    setLocalizedText(status, statusText);
    status.dataset.state = state;
    setLocalizedText(note, noteText);
    buttons.replaceChildren(...list);
    if (!dialog.open) dialog.showModal();
  }
  function dismiss() { // (they are done here)
    if (!found) return;
    found.car.blue = false;
    found = null;
    want = 0;
    actions.notify();
  }
  dialog.addEventListener('close', dismiss);
  function ask() {
    if (!canSleep()) return false;
    const { x, z } = car.position, site = campsiteAt(x, z);
    show(car.label, bedText(), site ? 'own' : 'let', placeText(site), ruleText(site, paid()),
      sleepTargets(clock.total).map((q, i) => button(untilText(q), () => { dialog.close(); lieDown(q.total); }, i > 0)));
    return true;
  }

  // --- To bed and up again ---------------------------------------------------------------------------------------------------
  function lieDown(to) {
    if (!canSleep()) return;
    car.speed = 0;
    chase?.();
    want = 1;
    starting = { to };
    cm.lightsOut = true;
    say(goodNightText(), placeText(campsiteAt(car.position.x, car.position.z)), 2600);
  }
  function wake(type) {
    const s = sleep;
    sleep = starting = null;
    cm.lightsOut = false;
    if (s) applyClock(true);
    want = 0;
    if (type === 'morning') tally('camping');
    if (type === 'morning') say(morningText(), morningSubText(s.site, s.paid), 3600);
    actions.notify();
  }
  function caught(by) {
    const fine = campingFine(wallet.francs), time = formatClock(clock.total);
    paidUntil = fastForwardTarget('morning', clock.total);
    wake('found');
    tally('camping-fined');
    want = 1; // (the roof stays up until they have had their say)
    if (fine) wallet.spend(fine);
    found = { t: 0, car: pursuit.visit(by), fine, time };
    actions.notify();
  }

  actions.layer('camper', [
    { id: 'sleep', label: () => (sleep || starting ? wakeLabel() : sleepLabel()), glyph: '☾', keys: ['KeyT'], pad: 'down', when: () => !!sleep || !!starting || canSleep(), run: () => { if (sleep || starting) { wake('early'); return true; } return ask(); } }
  ]);

  // --- The roof ------------------------------------------------------------------------------------------------------------------
  function stepRoof(dt) {
    const b = body(), kind = inCamper() ? b.bodyType : null;
    if (!kind) want = up = 0; // (got out of it, or into a mission)
    if (roof && roof !== roofs[kind]) { roof.open(0); roof.root.removeFromParent(); roof = null; }
    if (!kind || (!want && !up)) { roof?.open(0); return; }
    if (!roof) { roof = roofs[kind] ||= buildCamperRoof(kind); car.chassisPivot.add(roof.root); }
    up = Math.max(0, Math.min(1, up + (want ? dt : -dt * 1.6) / OPEN_S));
    roof.open(up * up * (3 - 2 * up));
    // (a lamp inside until they sleep, and again when it knocks; between, a night light: one still finds the van in the dark)
    roof.glow(isNight(clock.total) ? (sleep ? 0.12 : 0.9) * up : 0);
    if (roof.root.visible) roof.root.visible = kind === 't3' ? gta.takeover.t3Mesh.visible : b.model.root.visible; // (not over one's head in the first person)
  }

  // --- The campsites: signs and map ---------------------------------------------------------------------------------------------
  const signs = CAMPSITES.map((site) => ({ site, mesh: null }));
  let signGeo = null, signMat = null, frame = 0;
  function showSigns(p) {
    for (const s of signs) {
      const { x, z, yaw } = s.site.sign, near = Math.hypot(x - p.x, z - p.z) < SIGN_RADIUS;
      if (near && !s.mesh) {
        signGeo ||= signGeometry();
        signMat ||= new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 });
        s.mesh = new THREE.Mesh(signGeo, signMat);
        s.mesh.name = `CampSign_${s.site.id}`;
        s.mesh.castShadow = true;
        s.mesh.rotation.y = yaw;
        scene.add(s.mesh);
      }
      if (!s.mesh) continue;
      s.mesh.visible = near;
      if (near) { s.mesh.position.set(x, cm.getGroundHeight(x, z, 'person'), z); s.mesh.updateMatrixWorld(true); } // (the terrain may have sharpened)
    }
  }
  const middles = CAMPSITES.map(middleOf);
  (mapSystem.overlays ||= []).push({
    draw(ctx, v, isMinimap) {
      if (missions?.run) return;
      ctx.save();
      const r = isMinimap ? 5.5 : 8;
      CAMPSITES.forEach((site, i) => {
        const x = v.toX(middles[i].x), y = v.toY(middles[i].z);
        if (Math.abs(x) > v.w * 0.5 - r || Math.abs(y) > v.h * 0.5 - r) return;
        const tent = (w, h, foot) => { ctx.beginPath(); ctx.moveTo(x - w, y + foot); ctx.lineTo(x, y + foot - h); ctx.lineTo(x + w, y + foot); ctx.closePath(); ctx.fill(); };
        ctx.fillStyle = '#f4f5f2'; ctx.fillRect(x - r - 1, y - r - 1, 2 * r + 2, 2 * r + 2);
        ctx.fillStyle = '#0b4da2'; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
        ctx.fillStyle = '#f4f5f2'; tent(r * 0.75, r * 1.25, r * 0.6);
        ctx.fillStyle = '#0b4da2'; tent(r * 0.25, r * 0.6, r * 0.6);
        if (isMinimap) return;
        ctx.font = '600 11px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8, 12, 20, 0.85)';
        const text = t(site.name);
        ctx.strokeText(text, x + r + 6, y); ctx.fillStyle = '#fff'; ctx.fillText(text, x + r + 6, y);
      });
      ctx.restore();
    }
  });

  // --- Every frame ------------------------------------------------------------------------------------------------------------------
  let hinted = false, wasIn = false;
  function update(dt) {
    if (++frame % 30 === 17) { const p = cm.getActiveEntity()?.position; if (p) showSigns(p); }
    const inside = inCamper();
    if (inside && !wasIn && !hinted && !missions?.run) { hinted = true; say(camperHintText(), camperHintSubText(), 4600); }
    wasIn = inside;
    // (a mission, out of the van, or driven off: that is the end of the night)
    if ((sleep || starting) && (!inside || missions?.run || clock.held || speed() > SLEEP.away)) wake('early');
    if (starting && up >= 1) {
      const { x, z } = car.position;
      sleep = createSleep({ from: clock.total, to: starting.to, x, z, paid: paid() });
      starting = null;
    }
    if (sleep && !fastForward.running) { // (a midnight that changes the season or an event's set passes behind the veil)
      const event = sleep.step(dt, () => pursuit.patrols().filter((q) => q.car), clear);
      clock.lapse(sleep.total);
      lightIn -= dt;
      if (event?.type === 'found') caught(event.by);
      else if (event) wake('morning');
      else if (lightIn <= 0) { lightIn = LIGHT_EVERY; applyClock(); }
    }
    if (found && !dialog.open) {
      found.t += dt;
      if (found.t > KNOCK_S) show(foundKicker(), foundTitle(), 'sale', fineText(found.fine), foundText(found.time), [
        // (dismissed at once: the dialog's own close event comes only after lieDown() has asked whether one can)
        button(sleepOnText({ total: paidUntil }), () => { dialog.close(); dismiss(); lieDown(paidUntil); }),
        button(driveOnText(), () => dialog.close(), true)
      ]);
    }
    stepRoof(dt);
    const now = canSleep();
    if (now !== ready) { ready = now; actions.notify(); }
  }

  return {
    update, ask, lieDown,
    /** The clock is run ahead by the sleep: nothing is earned or owed meanwhile (js/homebase-world.js) */
    get asleep() { return !!sleep; },
    get found() { return found; },
    get roofUp() { return up; },
    get dialogOpen() { return dialog.open; }
  };
}
