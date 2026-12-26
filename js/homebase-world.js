import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted } from './missions-props.js';
import { dialogHead } from './missions.js';
import { gameClock, fastForwardTarget } from './game-clock.js';
import { setLocalizedText, t } from './i18n.js';
import { msg } from './messages.js';
import { QUALITY } from './quality.js';
import { el } from './dom.js';
import {
  BASES, DOOR_REACH, baseOf, createHomeStore, garageCars, heliLine, ownHelis, wefAt, baseName, modelLine, doorText, doorSubText, wefWhenText, priceText,
  rentText, missingText, boughtText, rentPaidText, rentPaidSubText, wefBeginsText, wefBeginsSubText, wefOverText,
  wefOverSubText, letNoteText, sleepText, letOnText, letOffText, buyText, homeTeleportText, roomRentText, moveInText,
  noticeText, movedInText, movedOutText, roomNoteText, rentOwedText, rentOwedSubText, evictedText, evictedSubText,
  incomeText, mapLabelText, paydayText, paydaySubText, isBusiness, takingsText, businessPitchText, businessNoteText
} from './homebase.js';
import { buildPad, regOf } from './own-heli.js';

// js/homebase-world.js
// The player's homes in the valley (js/homebase.js has the rules): a sign at each door (red: for sale or to let,
// green: the player's, amber: let for the WEF), the homes on the radar and the map, the door's prompt (js/gta.js
// offers: F, the touch button) and the dialog behind it (move in or buy; sleep until morning; give notice, or let it
// for the WEF), the cars in the bays (js/gta-garage.js, told here which there are), "Home" in the teleport menu, and
// the household's book settled by the game hour played: the tenants' rent coming in, the room's rent going out; and the wages of the player's
// jobs (`income`, js/economy.js dailyIncome) and the businesses' takings on payday, as a new game day begins. None of it is a mission, and it steps
// aside while one runs.

const SIGN_RADIUS = QUALITY.mobile ? 160 : 380;
const COLOURS = { sale: 0xd8262c, own: 0x2fa84f, let: 0xe8a21a };
const MAP_COLOURS = { sale: '#f1f3f5', own: '#4ade80', let: '#fbbf24' };

// The sign: a post with a house-shaped board (a gable over it), the band across it in the state's colour
function signGeometry() {
  const box = (w, h, d, hex, x, y, z) => painted(new THREE.BoxGeometry(w, h, d), hex).translate(x, y, z);
  const gable = painted(new THREE.CylinderGeometry(0.0, 0.62, 0.34, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.08), 0xf4f5f2).translate(0, 2.27, 0);
  return mergeGeometries([box(0.09, 1.6, 0.09, 0x4b4f55, 0, 0.8, 0), box(0.86, 0.5, 0.06, 0xf4f5f2, 0, 1.85, 0), gable]);
}
const bandGeometry = (hex) => painted(new THREE.BoxGeometry(0.88, 0.17, 0.085), hex).translate(0, 1.76, 0);

export function buildHomebase({ scene, controllerManager: cm, missions = null, mapSystem = null, gta = null, wallet = null, flashFrancs = null, say = null, fastForward = null, teleport = null, income = () => ({ francs: 0, jobs: 0 }) }) {
  const store = createHomeStore(globalThis.localStorage, wallet);
  const garage = gta?.takeover?.garage || null;
  const stateOf = (base) => (!store.has(base.id) ? 'sale' : store.isLet(base.id) ? 'let' : 'own');
  const groundAt = (x, z, y) => cm.getGroundHeight(x, z, 'person', y);

  // --- The cars in the bays ---------------------------------------------------------------------------------------------
  const pads = new Map(); // (the helicopters' pads, there as long as the home is the player's)
  const syncCars = () => {
    garage?.setCars(garageCars(store, gameClock.total));
    gta?.setOwnHelis?.(ownHelis(store, gameClock.total));
    for (const b of BASES) {
      const want = !!b.heli && store.has(b.id);
      if (want && !pads.has(b.id)) { const p = buildPad(b.heli); pads.set(b.id, p); scene.add(p); p.updateMatrixWorld(true); }
      else if (!want && pads.has(b.id)) { scene.remove(pads.get(b.id)); pads.delete(b.id); }
    }
  };
  syncCars();
  gta?.takeover?.wearOwn?.(); // (saved at the wheel of one of them: worn again now that the garage has its cars)

  // --- The signs at the doors -------------------------------------------------------------------------------------------
  const group = new THREE.Group();
  group.name = 'Homebase';
  scene.add(group);
  let signGeo = null, signMat = null; // (one material for all of it: the colours are the vertices')
  const bandGeos = {};
  const signs = BASES.map((base) => ({ base, mesh: null, band: null, state: null }));
  function showSigns(p) {
    for (const s of signs) {
      const d = s.base.door, near = Math.hypot(d.x - p.x, d.z - p.z) < SIGN_RADIUS;
      if (near && !s.mesh) {
        signGeo ||= signGeometry();
        signMat ||= new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 });
        s.mesh = new THREE.Mesh(signGeo, signMat);
        s.mesh.name = `HomeSign_${s.base.id}`;
        s.mesh.castShadow = true;
        s.band = new THREE.Mesh(bandGeos.sale ||= bandGeometry(COLOURS.sale), signMat);
        s.mesh.add(s.band);
        // a step beside the door, the board towards whoever comes to it
        const sx = d.x + Math.cos(d.yaw) * 1.3, sz = d.z - Math.sin(d.yaw) * 1.3;
        s.mesh.position.set(sx, groundAt(sx, sz), sz);
        s.mesh.rotation.y = d.yaw + Math.PI;
        group.add(s.mesh);
        s.state = null;
      }
      if (!s.mesh) continue;
      if (near && !s.mesh.visible) s.mesh.position.y = groundAt(s.mesh.position.x, s.mesh.position.z); // (the terrain may have sharpened)
      const state = stateOf(s.base);
      if (state !== s.state) {
        s.state = state;
        s.band.geometry = bandGeos[state] ||= bandGeometry(COLOURS[state]);
      }
      s.mesh.visible = near;
      if (near) s.mesh.updateMatrixWorld(true); // (the scene does not update world matrices by itself, js/main.js)
    }
  }

  // --- The dialog behind the door ---------------------------------------------------------------------------------------
  const dialog = el('dialog', 'panel mission-dialog home-dialog');
  const status = el('p', 'home-status');
  const facts = el('ul', 'home-facts');
  const note = el('p', 'figure-note home-note');
  const actions = el('div', 'home-actions');
  const head = el('div');
  dialog.append(head, status, facts, note, actions);
  document.body.append(dialog);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); }); // (a click beside the panel)
  let shown = null, lastNote = null;
  const button = (text, run, secondary = false) => {
    const b = el('button', `mission-btn${secondary ? ' mission-btn-secondary' : ''}`);
    b.type = 'button';
    setLocalizedText(b, text);
    b.addEventListener('click', run);
    return b;
  };
  const fact = (text, cls = '') => { const li = el('li', cls); setLocalizedText(li, text); return li; };
  function render() {
    const base = shown;
    if (!base) return;
    const total = gameClock.total, mine = store.has(base.id), occupied = store.occupied(base.id, total);
    head.replaceChildren(dialogHead(base.place, baseName(base), () => dialog.close()));
    setLocalizedText(status, doorText(base, store, total));
    status.dataset.state = stateOf(base);
    facts.replaceChildren(
      ...(mine ? [] : [fact(base.rent ? roomRentText(base) : priceText(base), 'home-price')]),
      ...base.cars.map((c) => fact(modelLine(c.model), 'home-car')), ...(base.heli ? [fact(heliLine(regOf(base.heli.look)), 'home-car')] : []),
      ...(base.rent ? (mine ? [fact(roomRentText(base))] : []) : isBusiness(base) ? [fact(takingsText(base))] : [fact(rentText(base)), fact(wefWhenText(total))]),
      fact(incomeText(income().francs))
    );
    actions.replaceChildren();
    const sleep = () => {
      if (!occupied && fastForward && !gameClock.held && !gameClock.frozen) actions.append(button(sleepText(), () => { dialog.close(); fastForward.go(fastForwardTarget('morning', gameClock.total)); }));
    };
    if (!mine) {
      // (to let: the first rent and in; for sale: the price)
      const cost = base.rent ? base.rent.moveIn : base.price, short = cost - (wallet?.francs ?? 0);
      const pitch = base.rent ? roomNoteText(base, store) : isBusiness(base) ? businessPitchText() : msg('Yours for good: the cars in its bays come with it.', 'Für immer deins: Die Autos auf den Parkplätzen gehören dazu.');
      setLocalizedText(note, lastNote || (short > 0 ? missingText(short) : pitch));
      const take = button(base.rent ? moveInText(base) : buyText(base), () => {
        const r = base.rent ? store.moveIn(base.id) : store.buy(base.id);
        lastNote = r.ok ? null : missingText(cost - (wallet?.francs ?? 0));
        if (r.ok) say?.(base.rent ? movedInText(base) : boughtText(base), null, 3200);
        render();
      });
      take.disabled = short > 0;
      actions.append(take);
    } else if (base.rent) {
      setLocalizedText(note, lastNote || roomNoteText(base, store));
      sleep();
      actions.append(button(noticeText(), () => { if (store.giveNotice(base.id).ok) say?.(movedOutText(base), null, 3200); render(); }, true));
    } else if (isBusiness(base)) {
      setLocalizedText(note, lastNote || businessNoteText());
      sleep();
    } else {
      setLocalizedText(note, lastNote || letNoteText(base, store, total));
      sleep();
      const letting = store.isLet(base.id);
      const toggle = button(letting ? letOffText() : letOnText(), () => { store.setLet(base.id, !letting, gameClock.total); render(); }, true);
      toggle.disabled = occupied;
      actions.append(toggle);
    }
  }
  function open(base) {
    shown = base;
    lastNote = null;
    render();
    if (!dialog.open) dialog.showModal();
  }
  dialog.addEventListener('close', () => { shown = null; });

  // --- The door's prompt (js/gta.js offers) ---------------------------------------------------------------------------------
  gta?.offers?.push((p) => {
    for (const base of BASES) {
      const d = Math.hypot(base.door.x - p.x, base.door.z - p.z);
      if (d > DOOR_REACH) continue;
      return { distance: d, label: doorText(base, store, gameClock.total), sub: doorSubText(base, store, gameClock.total), tap: 'Open', run: () => open(base) };
    }
    return null;
  });

  // --- "Home" in the teleport menu --------------------------------------------------------------------------------------------
  const popover = document.getElementById('teleport-popover');
  let homeItem = null;
  if (popover && teleport) {
    homeItem = el('button', 'pop-item tp-btn tp-home');
    homeItem.type = 'button';
    const name = el('span', 'pop-name'), sub = el('span', 'pop-sub');
    homeItem.append(name, sub);
    homeItem.hidden = true;
    const first = popover.querySelector('.pop-item');
    if (first) first.before(homeItem); else popover.append(homeItem);
    homeItem.addEventListener('click', () => {
      const base = store.home(gameClock.total);
      if (base) teleport(base.door.x, base.door.z, base.door.yaw);
      popover.hidePopover?.();
    });
    popover.addEventListener('beforetoggle', (e) => {
      if (e.newState !== 'open') return;
      const base = store.home(gameClock.total);
      homeItem.hidden = !base;
      if (!base) return;
      setLocalizedText(name, homeTeleportText());
      setLocalizedText(sub, baseName(base));
    });
  }

  // --- The radar and the map: a little house at each door -------------------------------------------------------------------
  const overlay = {
    draw(ctx, v, isMinimap) {
      if (missions?.run) return;
      ctx.save();
      const s = isMinimap ? 5 : 7;
      for (const base of BASES) {
        const x = v.toX(base.door.x), y = v.toY(base.door.z);
        if (Math.abs(x) > v.w * 0.5 - s || Math.abs(y) > v.h * 0.5 - s) continue;
        const state = stateOf(base);
        const house = (r) => { ctx.beginPath(); ctx.moveTo(x, y - r * 1.25); ctx.lineTo(x + r * 1.2, y - r * 0.15); ctx.lineTo(x + r * 0.85, y - r * 0.15); ctx.lineTo(x + r * 0.85, y + r); ctx.lineTo(x - r * 0.85, y + r); ctx.lineTo(x - r * 0.85, y - r * 0.15); ctx.lineTo(x - r * 1.2, y - r * 0.15); ctx.closePath(); };
        ctx.fillStyle = 'rgba(8, 12, 20, 0.9)';
        house(s + 1.6); ctx.fill();
        ctx.fillStyle = MAP_COLOURS[state];
        house(s); ctx.fill();
        if (!isMinimap) {
          const label = state === 'sale' ? mapLabelText(base) : baseName(base);
          ctx.font = '600 11px Inter, system-ui, sans-serif';
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8, 12, 20, 0.85)';
          const text = t(label);
          ctx.strokeText(text, x + s + 7, y); ctx.fillStyle = '#fff'; ctx.fillText(text, x + s + 7, y);
        }
      }
      ctx.restore();
    }
  };
  if (mapSystem) (mapSystem.overlays ||= []).push(overlay);

  // --- The homes change: the cars, the signs, the open dialog -----------------------------------------------------------------
  store.subscribe(() => { syncCars(); if (shown) render(); for (const s of signs) s.state = null; });
  wallet?.subscribe?.(() => { if (shown && !store.has(shown.id)) render(); });

  // --- Every frame: the book's hour (the rents), payday, the WEF's beginning and end -----------------------------------
  let frame = 0, before = gameClock.total, wef = wefAt(before);
  /** `asleep`: the clock runs ahead of a sleeping player (js/camper-sleep-world.js), which counts as little as a jump */
  function update(asleep = false) {
    frame++;
    const total = gameClock.total;
    if (asleep) before = total;
    const hour = store.tick(before, total);
    before = total;
    const quiet = !!missions?.run;
    // (while a mission runs the clock may stand elsewhere: payday waits until it is over)
    const wages = quiet ? null : income(), pay = wages && store.payday(total, wages.francs);
    if (pay) { flashFrancs?.(pay.francs); say?.(paydayText(pay.francs), paydaySubText(pay, wages.jobs, store.businesses().length), 4200); }
    if (hour) {
      // (the hour's gain flashes at the wallet; a word only for what is not everyday: the tenants' rent, a debt, a notice)
      if (hour.net > 0) flashFrancs?.(hour.net);
      if (quiet) { /* (a mission has the word) */ }
      else if (hour.evicted.length) say?.(evictedText(baseOf(hour.evicted[0])), evictedSubText(), 5200);
      else if (hour.owed && !hour.owedBefore) say?.(rentOwedText(hour.owed), rentOwedSubText(), 4200);
      else if (hour.wef) say?.(rentPaidText(hour.wef), rentPaidSubText(), 2600);
    }
    const on = wefAt(total);
    if (on !== wef) {
      wef = on;
      syncCars(); // (the tenants take the cars of the let homes, and give them back)
      for (const s of signs) s.state = null;
      const rate = store.perHour();
      if (!quiet) say?.(on ? wefBeginsText() : wefOverText(), on ? wefBeginsSubText(rate) : wefOverSubText(rate > 0), 5200);
      if (shown) render();
    }
    if (frame % 30 === 11) {
      const p = cm.getActiveEntity()?.position;
      if (p) showSigns(p);
    }
  }

  return {
    update, store, open,
    /** The door's dialog is open (js/main.js keeps the game's keys quiet meanwhile) */
    get dialogOpen() { return dialog.open; },
    get signs() { return signs; }
  };
}
