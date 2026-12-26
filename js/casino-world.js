import { CASINO, DOOR_REACH, brokeText, closedText, createBank, createEvening, doorText, enterText, farewellText, isOpen, nightOf, nightText, openText } from './casino.js';

// js/casino-world.js
// The Casino Davos in the open world: the prompt at the glass door in the arcade on the Arkadenplatz (js/gta.js offers: F, the
// touch button), open by the game's clock, the sign on the radar and the map, tonight's account and the way in and out.
// The room with its tables is js/casino-room.js, loaded with the first visit; the rules are js/casino.js, the front
// js/landmark-buildings.js. No mission, and nothing of it while one runs.

// (the missions at the same square start with Enter: not while one sits at a table, where Enter lays a chip. Listening from
// the import on, so that it comes before js/missions-world.js, which listens on the window too)
let inside = null;
addEventListener('keydown', (e) => {
  if ((e.code !== 'Enter' && e.code !== 'NumpadEnter') || !inside || document.querySelector('dialog[open]') || e.repeat) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  inside.press();
}, true);

/** `wallet`: js/economy.js createWalletStore; `say(title, sub, ms)`: the line on the screen; `rand`: for the tests */
export function buildCasino({ scene, controllerManager: cm, cameraSystem, missions, mapSystem, gta, actions, clock, wallet, say, audio, touch, rand }) {
  const onFoot = () => cm.activeMode === 'person' && !cm.rhbPassenger && !cm.paragliding && !cm.snowGear;
  const bank = createBank(wallet), evening = createEvening();
  let room = null, opening = false;

  gta?.offers?.push((p) => {
    if (room || opening || !onFoot() || missions?.run) return null;
    const distance = Math.hypot(CASINO.door.x - p.x, CASINO.door.z - p.z);
    if (distance > DOOR_REACH) return null;
    const isIt = isOpen(clock.total);
    return { distance, label: doorText(), sub: isIt ? openText(clock.total) : closedText(), tap: enterText(), run: () => { if (isIt) enter(); else say(CASINO.name, closedText(), 2600); } };
  });

  async function enter() {
    if (room || opening || missions?.run || !isOpen(clock.total)) return;
    opening = true;
    try {
      const { openCasino } = await import('./casino-room.js');
      if (missions?.run || !onFoot()) return;
      evening.open(nightOf(clock.total));
      inside = room = openCasino({ scene, hooks: { controllerManager: cm, cameraSystem, audio }, actions, touch, clock, bank, evening, rand, onLeave: leave });
      if (bank.francs < 5) room.panel.say(brokeText(), { seconds: 6 });
    } catch (error) { console.warn('[casino]', error); } finally { opening = false; actions.notify(); }
  }
  function leave(quietly = false) {
    if (!room) return;
    const p = cm.entities.person;
    room.dispose();
    inside = room = null;
    // (out of the door: the square ahead)
    const dx = p.position.x - CASINO.door.x, dz = p.position.z - CASINO.door.z;
    if (Math.hypot(dx, dz) > 0.4) p.heading = Math.atan2(dx, dz);
    if (!quietly) say(nightText(), farewellText(evening, bank.francs), 4200);
    actions.notify();
  }

  // --- The radar and the map: a chip
  function sign(ctx, x, y, r) {
    ctx.fillStyle = 'rgba(8, 12, 20, 0.9)'; ctx.beginPath(); ctx.arc(x, y, r + 1.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#c8202a'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = r * 0.3;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x, y, r * 0.84, i * Math.PI / 3 - 0.24, i * Math.PI / 3 + 0.24); ctx.stroke(); }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r * 0.46, 0, 7); ctx.fill();
  }
  if (mapSystem) (mapSystem.overlays ||= []).push({
    draw(ctx, v, isMinimap) {
      if (missions?.run) return;
      const r = isMinimap ? 5.5 : 8, x = v.toX(CASINO.door.x), y = v.toY(CASINO.door.z);
      if (Math.abs(x) > v.w * 0.5 - r || Math.abs(y) > v.h * 0.5 - r) return;
      ctx.save();
      ctx.globalAlpha = isOpen(clock.total) ? 1 : 0.55;
      sign(ctx, x, y, r);
      if (!isMinimap && (Math.abs(v.toX(1) - v.toX(0)) || 1) >= 0.45) { // (the name once there is room for it)
        ctx.font = '600 11px Inter, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8, 12, 20, 0.85)'; ctx.strokeText(CASINO.name, x + r + 6, y); ctx.fillStyle = '#fff'; ctx.fillText(CASINO.name, x + r + 6, y);
      }
      ctx.restore();
    }
  });

  return {
    enter, leave, bank, evening,
    /** Every frame, after the missions and the nightlife (js/main.js): the room places the camera */
    update(dt) { if (!room) return; if (missions?.run || cm.activeMode !== 'person') leave(true); else room.update(dt); },
    get room() { return room; }
  };
}
