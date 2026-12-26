import { tally } from './play-stats.js';
import * as THREE from 'three/webgpu';
import { attribute } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted } from './missions-props.js';
import { dialogHead } from './missions.js';
import { Poser } from './mission-people.js';
import { PERSON_BONES } from './pedestrians.js';
import { setLocalizedText, t as translated } from './i18n.js';
import { el } from './dom.js';
import {
  PLACES, TIPSY, brokeText, cafeText, cardOf, closedText, createTipsy, danceText, doorText, enoughText, feelSubText, feelText, hicText, insideText, isOpen, openText, order, orderText,
  outText, outsideText, placeAt, priceText, servedText, soberText, sway, wheelSubText, wheelText
} from './nightlife.js';

// js/nightlife-world.js
// Going out in the open world (js/nightlife.js has the houses, the cards and what a few drinks do): the prompt at the
// doors (js/gta.js offers: F, the touch button), the card in a small dialog, the figure that turns to the street, raises
// its glass and drinks, the swaying afterwards, the word at the wheel and the patrol car that notices, the glasses and
// notes on the map, and the way into the clubs (js/nightlife-dance.js, loaded with the first dance). No mission, and
// nothing of it while one runs.

const ROCKS = new Set(['chase', 'action']); // (the cameras that rock with the player's head)
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), smooth = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); }, ramp = (t, a, b) => smooth((t - a) / (b - a));
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

// --- What is served: small models held in the right hand, their middle at the origin ------------------------------------------------------
const tube = (r0, r1, h, hex, y = 0, seg = 14) => painted(new THREE.CylinderGeometry(r1, r0, h, seg), hex).translate(0, y, 0);
const handle = (r, hex, x, y) => painted(new THREE.TorusGeometry(r, 0.006, 6, 12), hex).translate(x, y, 0);
const wineGlass = (hex) => [tube(0.032, 0.032, 0.006, 0xdfe7ea, -0.09), tube(0.004, 0.004, 0.08, 0xdfe7ea, -0.05, 6), tube(0.018, 0.038, 0.05, hex, 0.015), tube(0.038, 0.034, 0.03, 0xe6eef0, 0.055)];
const SERVED = {
  beer: () => [tube(0.03, 0.037, 0.13, 0xe0951c, -0.01), tube(0.037, 0.039, 0.03, 0xfff6e2, 0.07)],
  stout: () => [tube(0.031, 0.041, 0.14, 0x1c0f0a, -0.01), tube(0.041, 0.042, 0.022, 0xf1dfc0, 0.07)],
  cider: () => [tube(0.032, 0.035, 0.12, 0xe8c25a, -0.01), tube(0.035, 0.035, 0.02, 0xeaf2f4, 0.06)],
  water: () => [tube(0.032, 0.035, 0.12, 0xbfe0ec, -0.01), tube(0.035, 0.035, 0.02, 0xf2f8fa, 0.06)],
  tonic: () => [tube(0.034, 0.036, 0.13, 0xd3ecec, -0.01), tube(0.036, 0.036, 0.02, 0xf4fafa, 0.065), painted(new THREE.CylinderGeometry(0.024, 0.024, 0.006, 12), 0x8fcf3a).rotateZ(1.3).translate(0.034, 0.075, 0)],
  lime: () => [tube(0.034, 0.037, 0.12, 0xa9d65a, -0.01), tube(0.037, 0.037, 0.018, 0xf4fafa, 0.058), painted(new THREE.CylinderGeometry(0.024, 0.024, 0.006, 12), 0x4f9a2a).rotateZ(1.3).translate(0.034, 0.07, 0), tube(0.003, 0.003, 0.12, 0xf6f6f6, 0.07, 6)],
  red: () => wineGlass(0x6e1020),
  orange: () => [...wineGlass(0xf0601a), tube(0.003, 0.003, 0.11, 0x2a2a2a, 0.06, 6)],
  shot: () => [tube(0.018, 0.024, 0.05, 0xe2a02c), tube(0.024, 0.025, 0.012, 0xeaf2f4, 0.03)],
  redshot: () => [tube(0.018, 0.024, 0.05, 0x8e1420), tube(0.024, 0.025, 0.012, 0xeaf2f4, 0.03)],
  cup: () => [tube(0.028, 0.04, 0.06, 0xf4f1ea), tube(0.036, 0.036, 0.003, 0x4a2a16, 0.03), handle(0.018, 0xf4f1ea, 0.046, 0)],
  redcup: () => [tube(0.032, 0.04, 0.085, 0xb3261e), tube(0.036, 0.036, 0.003, 0x4e0f16, 0.043), handle(0.022, 0xb3261e, 0.048, 0)],
  soup: () => [tube(0.04, 0.075, 0.055, 0xf4f1ea), tube(0.069, 0.069, 0.003, 0xcf9a4e, 0.027)],
  gipfeli: () => [painted(new THREE.TorusGeometry(0.04, 0.019, 8, 12, Math.PI * 1.15), 0xc9812f).scale(1, 1, 0.85)]
};
// the drink's own time (s): up, out to toast, to the lips, down again
const SIP = { turn: 0.7, raise: 0.6, toast: 1.1, toastEnd: 2.1, lips: 2.7, drunk: 4.1, down: 4.9, end: 5.6 };
const HELD = [-0.2, 1.16, 0.34], TOAST = [-0.24, 1.47, 0.56], LIPS = [-0.035, 1.555, 0.235], ELBOW = [-0.75, -0.65, 0];

// The contests of js/missions-fun.js start with Enter at the same doors: not from the dance floor, where their prompt is
// hidden. (Listening from the import on, so that it comes before js/missions-world.js, which listens on the window too)
let dancing = () => false;
addEventListener('keydown', (e) => {
  if ((e.code !== 'Enter' && e.code !== 'NumpadEnter') || !dancing() || document.querySelector('dialog[open]') || e.target?.closest?.('button, a, input')) return;
  e.preventDefault();
  e.stopImmediatePropagation();
}, true);

export function buildNightlife({ scene, controllerManager: cm, cameraSystem, missions, mapSystem, gta, actions, clock, wallet, say, pursuit, audio, touch }) {
  const person = () => cm.entities.person;
  const onFoot = () => cm.activeMode === 'person' && !cm.rhbPassenger && !cm.paragliding && !cm.snowGear;
  const tipsy = createTipsy();
  let club = null, opening = false; // the club one is in (js/nightlife-dance.js)
  let shown = null, frames = 0, time = 0;
  dancing = () => !!club;

  // --- The card behind the door ------------------------------------------------------------------------------------------------------------
  const dialog = el('dialog', 'panel mission-dialog home-dialog nl-dialog');
  const head = el('div'), status = el('p', 'home-status'), list = el('div', 'nl-card'), note = el('p', 'figure-note home-note'), go = el('div', 'home-actions');
  dialog.append(head, status, go, list, note);
  document.body.append(dialog);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { shown = null; });
  const button = (cls, run) => { const b = el('button', cls); b.type = 'button'; b.addEventListener('click', run); return b; };
  function open(place) {
    if (!isOpen(place, clock.minute) || missions?.run) return;
    shown = place;
    head.replaceChildren(dialogHead(place.cafe ? cafeText() : outText(), place.name, () => dialog.close()));
    setLocalizedText(status, openText(place));
    status.dataset.state = 'own';
    go.hidden = !place.club;
    if (place.club) {
      const dance = button('mission-btn', () => { dialog.close(); enter(place); });
      setLocalizedText(dance, danceText());
      go.replaceChildren(dance);
    }
    list.setAttribute('aria-label', translated(orderText()));
    list.replaceChildren(...cardOf(place).map((item) => {
      const b = button('nl-item', () => { dialog.close(); serve(place, item); }), name = el('span'), price = el('b');
      setLocalizedText(name, item.name());
      setLocalizedText(price, priceText(item));
      b.append(name, price);
      return b;
    }));
    const broke = wallet.francs < Math.min(...cardOf(place).map((d) => d.price));
    note.hidden = !broke;
    if (broke) setLocalizedText(note, brokeText());
    if (!dialog.open) dialog.showModal();
  }
  gta?.offers?.push((p) => {
    if (club || opening || sip || !onFoot() || missions?.run) return null;
    const place = placeAt(p.x, p.z);
    if (!place) return null;
    const isIt = isOpen(place, clock.minute);
    return { distance: Math.hypot(place.door.x - p.x, place.door.z - p.z), label: doorText(place), sub: isIt ? openText(place) : closedText(place), tap: insideText(), run: () => { if (isIt) open(place); else say(place.name, closedText(place), 2600); } };
  });

  // --- A drink: to the street, cheers, down with it ------------------------------------------------------------------------------------------
  let sip = null, glasses = null, said = 0;
  function serve(place, item) {
    const was = tipsy.strength, o = order(item, wallet, tipsy), p = person();
    if (!o.water) tally('drink');
    said++;
    say(o.water ? enoughText() : place.lines[said % place.lines.length](), o.water ? null : servedText(o), 5200);
    const dx = p.position.x - place.door.x, dz = p.position.z - place.door.z;
    // (the way out of the door: where one stands, or straight back the way one came)
    const away = Math.hypot(dx, dz) > 0.4 ? Math.atan2(dx, dz) : p.heading + Math.PI;
    if (!glasses) {
      glasses = { made: {}, material: new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.28, metalness: 0 }) };
      glasses.material.emissiveNode = attribute('color', 'vec3').mul(0.12); // (still to be seen in a dark lane)
    }
    const mesh = glasses.made[o.item.glass] ||= new THREE.Mesh(mergeGeometries(SERVED[o.item.glass]().map((g) => (g.index ? g.toNonIndexed() : g))), glasses.material);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    const c = cameraSystem;
    sip = { t: 0, mesh, away, from: p.heading, body: Object.assign(new Poser({}), { rig: p.rig }), feels: was === 0 && tipsy.strength > 0, turns: c.activePresetId === 'chase' && !c.xr?.presenting, orbit: wrap(c.orbitYawOffset), zoom: c.zoomMultiplier, side: Math.random() < 0.5 ? -1 : 1 };
    p.speed = 0;
    cm.personPoser = poseSip;
    document.body.classList.add('nl-sipping'); // (the mission prompt would lie over the face)
  }
  const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _tilt = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
  const stand = (dt, p) => p.rig.update(dt, p.position.x, p.position.z, p.heading, (_, x, z) => cm.getGroundHeight(x, z, 'person', p.position.y), null, 0);
  function poseSip(dt, p) {
    stand(dt, p);
    if (!sip) return;
    const { t, body, mesh } = sip, s = p.rig.s, up = ramp(t, 0.15, SIP.raise) * (1 - ramp(t, SIP.down, SIP.end - 0.1)), out = ramp(t, SIP.toast - 0.3, SIP.toast + 0.15) * (1 - ramp(t, SIP.toastEnd, SIP.lips - 0.1)), lips = ramp(t, SIP.toastEnd + 0.1, SIP.lips) * (1 - ramp(t, SIP.drunk, SIP.down));
    _q.setFromAxisAngle(UP, p.heading);
    _v.fromArray(HELD).lerp(_w.fromArray(TOAST), out).lerp(_w.fromArray(LIPS), lips);
    const hand = _v.multiplyScalar(s).applyQuaternion(_q).add(p.position);
    if (lips > 0.01) tipHead(p.rig, 0.32 * lips * ramp(t, SIP.lips - 0.1, SIP.lips + 0.6));
    body.reach(1, hand, _w.fromArray(ELBOW).applyQuaternion(_q), up);
    palm(p.rig, mesh.position);
    _tilt.setFromAxisAngle(X, -(0.12 * out + 1.0 * lips * ramp(t, SIP.lips - 0.2, SIP.drunk - 0.3)));
    mesh.quaternion.copy(_q).multiply(_tilt);
    mesh.position.add(_w.set(0, 0.012, 0.035).multiplyScalar(s).applyQuaternion(mesh.quaternion));
    mesh.visible = t > 0.2 && !(p.cameraInside || cameraSystem.activePresetId === 'pov');
    mesh.updateMatrixWorld(true);
  }
  function endSip() {
    if (!sip) return;
    const { mesh, feels, zoom, turns } = sip;
    mesh.removeFromParent();
    sip = null;
    document.body.classList.remove('nl-sipping');
    if (cm.personPoser === poseSip) cm.personPoser = null;
    if (turns) { cameraSystem.zoomMultiplier = zoom; homing = 1.4; }
    if (feels) say(feelText(), feelSubText(), 4600);
  }
  let homing = 0; // s: the camera goes back behind the figure
  let eyes = 0; // 0..1: how far the camera looks at the figure's face instead of the street ahead of it
  function lookAtDrinker(dt) {
    eyes += ((sip?.turns ? 1 : 0) - eyes) * (1 - Math.exp(-dt * 4.5));
    if (eyes < 0.01) { eyes = 0; return; }
    const { camera } = cameraSystem, p = person();
    _q.copy(camera.quaternion);
    camera.lookAt(_v.set(p.position.x, p.position.y + 1.32 * p.rig.s, p.position.z));
    camera.quaternion.copy(_q.slerp(camera.quaternion, eyes));
    camera.updateMatrixWorld();
  }
  function stepSip(dt) {
    const p = person(), k = cm.keys, c = cameraSystem;
    if (sip) {
      sip.t += dt;
      const moving = k.forward || k.backward || k.left || k.right || k.up;
      if (sip.t > SIP.end || !onFoot() || missions?.run || (moving && sip.t > 0.4)) { endSip(); return; }
      p.heading = sip.from + wrap(sip.away - sip.from) * ramp(sip.t, 0, SIP.turn);
      // (the camera comes round to the front, unless the player drags it elsewhere)
      if (c.isDragging) sip.turns = false;
      if (sip.turns) {
        const f = ramp(sip.t, 0, 1.0);
        c.orbitYawOffset = sip.orbit + wrap(Math.PI + sip.side * 0.62 - sip.orbit) * f;
        c.zoomMultiplier = sip.zoom + (0.62 - sip.zoom) * f;
        c.orbitHold = 0.5;
      }
    } else if (homing > 0) {
      homing -= dt;
      if (c.isDragging || missions?.run) homing = 0; else c.orbitYawOffset = wrap(c.orbitYawOffset) * Math.exp(-dt * 3.4);
    }
  }

  // --- The head: the walk drifts, the picture rocks, the edges go soft; at the wheel a word, and whoever is watching -------------------------
  const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let soft = null, wasFelt = false, hicIn = 20, wheelIn = 0, wasDriving = false, noteIn = 0;
  function stepTipsy(dt) {
    tipsy.step(clock.total, dt);
    const quiet = !!missions?.run || !!cameraSystem.xr?.presenting, k = quiet ? 0 : tipsy.strength, driving = ['car', 'cyclist', 'cargobike', 'snowcat', 'helicopter'].includes(cm.activeMode);
    if (k > 0) wasFelt = true; else if (wasFelt && !quiet && tipsy.units < TIPSY.feels * 0.6) { wasFelt = false; say(soberText(), null, 3200); }
    // the edges (not on a phone: a filter over the whole picture costs it too much)
    const blur = club || document.body.classList.contains('touch-enabled') ? 0 : Math.max(0, k - 0.25) / 0.75;
    if (blur > 0 && !soft) { soft = el('div', 'nl-soft'); document.body.append(soft); }
    if (soft) { const o = blur.toFixed(2); if (soft.o !== o) { soft.o = o; soft.style.opacity = o; soft.hidden = !blur; } }
    if (k > 0) {
      const s = sway(time, k), p = person(), walking = onFoot() && !club && !sip;
      if (walking && Math.abs(p.speed) > 0.6 && !cm.personDriver) p.heading += s.turn * dt * Math.min(1, Math.abs(p.speed) / 3);
      if (onFoot() && !club && !still?.matches && ROCKS.has(cameraSystem.activePresetId)) { cameraSystem.camera.rotateZ(s.roll); cameraSystem.camera.updateMatrixWorld(); }
      if (walking && k > 0.45 && (hicIn -= dt) < 0) { hicIn = 22 + Math.random() * 20; say(hicText(), null, 1300); }
    }
    if (quiet) { wasDriving = driving; return; }
    if (driving && !wasDriving && tipsy.units >= TIPSY.wheel) wheelIn = 0.6;
    wasDriving = driving;
    if (wheelIn > 0 && (wheelIn -= dt) <= 0 && driving) say(wheelText(), wheelSubText(), 5200);
    // (a patrol car of the traffic that has it in sight comes after them as after anybody who endangers others: js/police-watch.js)
    if (cm.activeMode === 'car' && tipsy.units >= TIPSY.seen && !pursuit?.pursuit.on && (noteIn -= dt) < 0) { noteIn = 1.5; const at = cm.entities.car.position; pursuit?.note('people', at.x, at.z); }
  }

  // --- The clubs ----------------------------------------------------------------------------------------------------------------------------
  async function enter(place) {
    if (club || opening || missions?.run) return;
    opening = true;
    try {
      const { openClub } = await import('./nightlife-dance.js');
      if (missions?.run || !onFoot()) return;
      club = openClub({ scene, place, hooks: { controllerManager: cm, cameraSystem, audio }, actions, touch, say, onLeave: leave });
    } catch (error) { console.warn('[nightlife]', error); } finally { opening = false; actions.notify(); }
  }
  function leave(quietly = false) {
    if (!club) return;
    const { place } = club, p = person();
    club.dispose();
    club = null;
    // (out of the door: the street ahead)
    const dx = p.position.x - place.door.x, dz = p.position.z - place.door.z;
    if (Math.hypot(dx, dz) > 0.4) p.heading = Math.atan2(dx, dz);
    if (!quietly) say(outsideText(), null, 2600);
    actions.notify();
  }

  // --- The radar and the map: a glass, a cup, a note ------------------------------------------------------------------------------------------
  const COLOURS = { bar: '#f2a516', cafe: '#b07a4a', club: '#c23bd0' };
  function sign(ctx, kind, x, y, r) {
    ctx.fillStyle = 'rgba(8, 12, 20, 0.9)'; ctx.beginPath(); ctx.arc(x, y, r + 1.6, 0, 7); ctx.fill();
    ctx.fillStyle = COLOURS[kind]; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, r * 0.17);
    const u = r / 8;
    if (kind === 'club') {
      ctx.beginPath(); ctx.ellipse(x - 2 * u, y + 3 * u, 2.1 * u, 1.6 * u, -0.3, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 0.2 * u, y + 2.8 * u); ctx.lineTo(x - 0.2 * u, y - 4.6 * u); ctx.lineTo(x + 3.2 * u, y - 2.2 * u); ctx.stroke();
    } else if (kind === 'cafe') {
      ctx.fillRect(x - 3.8 * u, y - 1.8 * u, 6 * u, 4.8 * u);
      ctx.beginPath(); ctx.arc(x + 2.4 * u, y + 0.3 * u, 1.7 * u, -1.4, 1.4); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(x - 3.4 * u, y - 3.6 * u); ctx.lineTo(x + 3.4 * u, y - 3.6 * u); ctx.lineTo(x + 2.4 * u, y + 4.2 * u); ctx.lineTo(x - 2.4 * u, y + 4.2 * u); ctx.closePath(); ctx.fill();
    }
  }
  if (mapSystem) (mapSystem.overlays ||= []).push({
    draw(ctx, v, isMinimap) {
      if (missions?.run) return;
      const r = isMinimap ? 5.5 : 8, scale = Math.abs(v.toX(1) - v.toX(0)) || 1;
      ctx.save();
      for (const place of PLACES) {
        const x = v.toX(place.door.x), y = v.toY(place.door.z);
        if (Math.abs(x) > v.w * 0.5 - r || Math.abs(y) > v.h * 0.5 - r) continue;
        ctx.globalAlpha = isOpen(place, clock.minute) ? 1 : 0.55;
        sign(ctx, place.club ? 'club' : place.cafe ? 'cafe' : 'bar', x, y, r);
        if (isMinimap || scale < 0.45) continue; // (the names once there is room for them)
        ctx.font = '600 11px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8, 12, 20, 0.85)';
        ctx.strokeText(place.name, x + r + 6, y); ctx.fillStyle = '#fff'; ctx.fillText(place.name, x + r + 6, y);
      }
      ctx.restore();
    }
  });

  // --- Every frame: right after the missions (js/main.js), which place their cameras there too ---------------------------------------------------
  let minuteShown = -1;
  function update(dt) {
    frames++;
    time += dt;
    if (club) { if (missions?.run || cm.activeMode !== 'person') leave(true); else club.update(dt); }
    if (sip || homing > 0) stepSip(dt);
    if (eyes > 0 || sip?.turns) { if (club || missions?.run || !onFoot()) eyes = 0; else lookAtDrinker(dt); }
    stepTipsy(dt);
    // (the house closes over the open card)
    if (shown && frames % 30 === 0 && Math.floor(clock.minute) !== minuteShown) { minuteShown = Math.floor(clock.minute); if (!isOpen(shown, clock.minute) || missions?.run) dialog.close(); }
  }

  return {
    update, open, enter, leave, serve, tipsy,
    get club() { return club; },
    get sip() { return sip; },
    get dialogOpen() { return dialog.open; }
  };
}

/** The head of rig tipped back by `angle` (rad), its pose solved */
const _h = new THREE.Quaternion(), _back = new THREE.Quaternion(), _p = new THREE.Vector3(), _axis = new THREE.Vector3(1, 0, 0);
const { HEAD, FOREARM_R } = PERSON_BONES;
function tipHead(rig, angle) {
  const a = rig.pose, i = HEAD * 8;
  _h.set(a[i], a[i + 1], a[i + 2], a[i + 3]);
  _p.copy(rig.bind[HEAD]).applyQuaternion(_h).multiplyScalar(rig.s); _p.x += a[i + 4]; _p.y += a[i + 5]; _p.z += a[i + 6];
  rig.writeBone(HEAD, _h.multiply(_back.setFromAxisAngle(_axis, -angle)), _p);
}
/** Where the right palm is (world): js/mission-people.js Figure.palm for the player's own rig */
function palm(rig, out) {
  const a = rig.pose, o = FOREARM_R * 8, f = rig.bind[FOREARM_R], L = 0.325;
  _h.set(a[o], a[o + 1], a[o + 2], a[o + 3]);
  return out.set(f.x - Math.sin(0.14) * L, f.y - Math.cos(0.14) * L, f.z).applyQuaternion(_h).multiplyScalar(rig.s).add(_p.set(a[o + 4], a[o + 5], a[o + 6]));
}
