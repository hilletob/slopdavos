import * as THREE from 'three/webgpu';
import { CarPool } from './mission-cars.js';
import { beforeGate, caughtSubText, caughtText, chaseText, createPursuit, fineFor, lostSubText, lostText, startSubText, startText } from './wef-pursuit.js';

// js/wef-pursuit-world.js
// The police behind whoever drives into the closed streets of the WEF (js/wef-pursuit.js has the rules): the two patrol
// cars with their blue light and siren, the word at the top, the bar of the heat, the dots on the radar. Never during a
// mission, in the town's buses, at the wheel of a snow plough or a patrol car, nor with a fare in the taxi.

const CSS = `
.wefp { position: fixed; left: 50%; top: 148px; transform: translateX(-50%); z-index: 30; display: flex; align-items: center; gap: 10px; padding: 7px 14px; border-radius: 999px;
  background: rgba(14, 18, 30, 0.82); color: #fff; font: 600 13px/1.2 Inter, system-ui, sans-serif; pointer-events: none; white-space: nowrap; }
.wefp[hidden] { display: none; }
.wefp i { width: 9px; height: 9px; border-radius: 50%; background: #3c7bff; animation: wefp 0.7s steps(2) infinite; }
.wefp i + i { animation-delay: -0.35s; }
.wefp b { display: block; width: 96px; height: 6px; border-radius: 3px; background: rgba(255, 255, 255, 0.2); overflow: hidden; }
.wefp b::after { content: ''; display: block; height: 100%; width: 100%; background: linear-gradient(90deg, #ffd23c, #ff4a3c); transform-origin: left; transform: scaleX(var(--heat, 0)); }
@keyframes wefp { 50% { background: #13204a; } }
@media (max-width: 900px) { .wefp { top: auto; bottom: 150px; } }
@media (max-height: 480px) { .wefp { top: auto; bottom: 14px; } }`;

export function buildWefPursuit({ scene, controllers, eventWorld, trafficBodies, missions, takeover, taxi, wallet, say, veil, teleport, mapSystem, setText, audio, finish = () => {} }) {
  const p = createPursuit(), group = new THREE.Group(), list = [], sirens = [];
  group.name = 'WefPursuit';
  let pool = null, panel = null, meter = null, text = null, busy = false;
  const me = { x: 0, z: 0, yaw: 0, speed: 0, driving: false, exempt: false, closures: [] };

  // (built with the first chase: two cars and a bar nobody else needs)
  function open() {
    if (!pool) {
      scene.add(group);
      pool = new CarPool({ storage: (o) => o, group, hooks: { trafficBodies }, trafficBodies: [] }, { kinds: { police: 2 }, bodies: 2 });
      finish([group]);
      const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
      panel = document.createElement('div'); panel.className = 'wefp'; panel.setAttribute('role', 'status');
      text = document.createElement('span'); meter = document.createElement('b');
      panel.append(document.createElement('i'), document.createElement('i'), text, meter);
      document.body.append(panel);
      for (let i = 0; i < 2; i++) sirens.push({ edge: null, isPolice: true, bodyType: 'sedan', x: 0, z: 0, yaw: 0, yawOffset: 0, speed: 0, acc: 0, wait: 0, gap: 99, leaderSpeed: 9, conn: null, yielding: false, driver: { a: 1.6 } });
    }
    group.visible = true; panel.hidden = false;
    if (audio && !audio.extra?.includes(sirens[0])) audio.extra = [...(audio.extra || []), ...sirens];
  }
  function shut() {
    if (!pool) return;
    pool.draw([]); group.visible = false; panel.hidden = true;
    for (const s of sirens) s.edge = null;
  }
  const exempt = (body) => !!missions.run || body?.kind === 'bus' || body?.kind === 'plough' || !!body?.police || taxi()?.state === 'fare';

  let shown = '';
  function draw(dt) {
    list.length = 0;
    p.cops.forEach((c, i) => {
      const y = controllers.getGroundHeight(c.x, c.z, 'car'), s = Math.sin(c.yaw) * 2.3, k = Math.cos(c.yaw) * 2.3;
      const a = controllers.getGroundHeight(c.x + s, c.z + k, 'car'), b = controllers.getGroundHeight(c.x - s, c.z - k, 'car');
      list.push({ body: 'police', x: c.x, y: Math.max(y, (a + b) / 2), z: c.z, yaw: c.yaw, pitch: -Math.atan2(a - b, 4.6), speed: c.v, brake: c.brake, blue: true });
      Object.assign(sirens[i], { edge: SOUND_EDGE, x: c.x, z: c.z, yaw: c.yaw, speed: c.v });
    });
    pool.draw(list, dt);
    const m = Math.round(Math.min(p.near, 999) / 5) * 5, key = `${m}|${Math.round(p.heat * 40)}`;
    if (key !== shown && p.cops.length) { shown = key; setText(text, chaseText(m)); meter.style.setProperty('--heat', p.heat.toFixed(3)); }
  }
  const SOUND_EDGE = { to: {}, axisIndex: 0 };

  function caught(gate) {
    const fine = fineFor(wallet.francs), q = beforeGate(gate);
    busy = true;
    Promise.resolve(veil(() => { teleport(q.x, q.z, q.yaw); if (fine) wallet.spend(fine); }, caughtText(fine))).finally(() => { busy = false; say(caughtText(fine), caughtSubText(fine), 5200); });
  }

  if (mapSystem) (mapSystem.overlays ||= []).push({
    draw(ctx, v) {
      if (!p.on) return;
      for (const [i, c] of p.cops.entries()) {
        const on = (performance.now() / 350 + i) % 2 < 1;
        ctx.beginPath(); ctx.arc(v.toX(c.x), v.toY(c.z), 5, 0, 7); ctx.fillStyle = on ? '#3c7bff' : '#e8eefc'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#0b1430'; ctx.stroke();
      }
    }
  });

  return {
    update(dt) {
      const now = eventWorld.now, zone = now?.event.id === 'wef' && now.phase === 'on' && !missions.run;
      if (busy || (!zone && !p.on)) return;
      const e = controllers.getActiveEntity(), body = takeover()?.body;
      Object.assign(me, { x: e.position.x, z: e.position.z, yaw: e.heading, speed: e.speed || 0, driving: controllers.activeMode === 'car', exempt: exempt(body), closures: zone ? eventWorld.closures : [] });
      const event = p.step(dt, me);
      if (event?.type === 'start') { open(); say(startText(), startSubText(), 5200); }
      if (event && event.type !== 'start') { shut(); if (event.type === 'caught') caught(event.gate); else if (!missions.run) say(lostText(), lostSubText(), 3600); }
      if (p.on) draw(dt);
    },
    pursuit: p
  };
}
