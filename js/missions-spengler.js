import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { painted } from './missions-props.js';
import { particles } from './missions-kit.js';
import { FX_SHARE } from './missions-fx.js';
import { Cast, Poser, waveElbow, waveTarget } from './mission-people.js';
import { live, rescueHud, styleOnce } from './missions-blaulicht.js';
import { chime, tone } from './police-kit.js';
import { rinkSound } from './missions-ice.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { el } from './dom.js';
import { COUNTER, PICTURES, drawPicture } from './event-spengler.js';
import { HALL, HALL_BARS, HALL_TABLES, SHIFT, STATIONS, guide, route, shares, shout, tableNo, taken, toHall, toWorld, walkPace, wanted } from './missions-data-spengler.js';

// js/missions-spengler.js
// The runtime of the shift in the Spengler Cup's tent (js/missions-data-spengler.js has the rules, js/event-spengler.js the
// tent): one feature, `festzelt`. The walking is the game's own, only slower and softer with a tray; on top come the tray with
// its glasses in the player's hands, the guests on their way through the aisles, those who stand up and wave with what they
// want over their heads, the display (the tray's lean, the orders in the head) and what is spilt.
// What there is to see at a glance: one errand at a time (guide()) with arrows on the floor all the way there; every order in the
// head in its own colour, the same on the table's top, on its sign over the table, in the list and on the plan of the tent, which
// stands where the town's map is otherwise; signs of tables out of sight wait at the picture's edge. The camera follows from
// higher up, over the heads, and stays under the roof and inside the walls.

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4();
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const floor = (_o, x, z) => groundHeight(x, z);
const NAME = { beer: ['Beer', 'Bier'], punch: ['Punch', 'Punsch'], food: ['Food', 'Essen'] }, nameOf = (id) => t(msg(...NAME[id]));
// the colours of the three orders in the head, of a table that waves
const HEAD = ['#2f95ff', '#ff5ac8', '#19d3c5'], WAVE = '#ffffff';
const colourOf = (s) => (s.kind === 'load' ? COUNTER[s.id].bg : s.kind === 'serve' ? HEAD[s.o.slot % 3] : WAVE);
const PINS = 8, ARROWS = 44, GAP = 0.95;

const CSS = `
.fzt { margin-top: 8px; display: flex; flex-direction: column; gap: 5px; }
.fzt-o { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 9px 3px 0; border-radius: 9px; background: rgba(255, 255, 255, 0.1); font-size: 12px; position: relative; overflow: hidden; } .fzt-o[hidden] { display: none; }
.fzt-n { align-self: stretch; min-width: 34px; margin-bottom: -3px; display: grid; place-items: center; background: var(--c); color: #06121f; font: 900 18px/1 system-ui, sans-serif; }
.fzt-o > i { position: absolute; left: 34px; right: 0; bottom: 0; height: 4px; transform-origin: left; background: var(--c); } .fzt-o.is-low > i { background: #ff5a48; animation: rsc-blink 0.5s ease-in-out infinite alternate; } .fzt-o.is-now { box-shadow: inset 0 0 0 2px var(--c); }
.fzt-things { display: inline-flex; align-items: center; gap: 3px; } .fzt-things svg { width: 22px; height: 22px; display: block; } .fzt-things svg.is-open { opacity: 0.3; filter: grayscale(0.75); }
.fzt-o small { margin-left: auto; font-size: 11px; font-weight: 700; opacity: 0.8; white-space: nowrap; } .fzt-o.is-ready small { color: #8df0b4; opacity: 1; }
.fzt-pins { position: fixed; inset: 0; z-index: 11; pointer-events: none; overflow: hidden; font-family: system-ui, sans-serif; }
.fzp { position: absolute; left: 0; top: 0; display: flex; align-items: center; height: 30px; border-radius: 9px; background: rgba(9, 20, 34, 0.9); color: #fff; box-shadow: 0 0 0 2px var(--c), 0 3px 10px rgba(0, 0, 0, 0.5); will-change: transform; white-space: nowrap; } .fzp[hidden] { display: none; }
.fzp-n { align-self: stretch; min-width: 28px; padding: 0 5px; display: grid; place-items: center; border-radius: 7px 0 0 7px; background: var(--c); color: #06121f; font: 900 17px/1 system-ui, sans-serif; } .fzp-n svg { width: 24px; height: 24px; }
.fzp-w { display: inline-flex; align-items: center; gap: 2px; padding: 0 8px 2px 7px; font: 800 14px/1 system-ui, sans-serif; } .fzp-w svg { width: 19px; height: 19px; } .fzp-w svg.is-open { opacity: 0.35; }
.fzp > i { position: absolute; left: 31px; right: 5px; bottom: 3px; height: 3px; border-radius: 2px; transform-origin: left; background: var(--c); } .fzp.is-low > i { background: #ff5a48; }
.fzp-t { position: absolute; left: 50%; top: 100%; margin: 2px 0 0 -8px; border: 8px solid transparent; border-top-color: var(--c); border-bottom: 0; }
.fzp.is-left .fzp-t { left: -11px; top: 50%; margin: -8px 0 0; border: 8px solid transparent; border-right-color: var(--c); border-left: 0; } .fzp.is-right .fzp-t { left: auto; right: -11px; top: 50%; margin: -8px 0 0; border: 8px solid transparent; border-left-color: var(--c); border-right: 0; }
.fzp.is-now { height: 40px; z-index: 2; box-shadow: 0 0 0 3px var(--c), 0 0 22px var(--c); } .fzp.is-now .fzp-n { min-width: 38px; font-size: 24px; } .fzp.is-now .fzp-n svg { width: 32px; height: 32px; } .fzp.is-now .fzp-w { font-size: 16px; gap: 3px; } .fzp.is-now .fzp-w svg { width: 25px; height: 25px; } .fzp.is-now > i { left: 43px; }
.fzp.is-now .fzp-t { border-width: 12px; margin-left: -12px; } .fzp.is-now.is-left .fzp-t { left: -16px; margin: -12px 0 0; } .fzp.is-now.is-right .fzp-t { right: -16px; margin: -12px 0 0; }
.fzt-plan { position: fixed; z-index: 11; left: max(var(--edge), env(safe-area-inset-left)); bottom: max(var(--edge), env(safe-area-inset-bottom)); width: 206px; height: 280px; padding: 0; overflow: hidden; pointer-events: none; } .fzt-plan[hidden] { display: none; } .fzt-plan canvas { width: 100%; height: 100%; display: block; }
body.fzt-on .hud-bottom-left, body.fzt-on:not(.touch-enabled) .hud-bottom-right { display: none; }
body.fzt-on .mission > .mission-nav { display: none; } body.fzt-on .rsc-flash { padding: 5px 12px 6px; border-radius: 10px; background: rgba(9, 20, 34, 0.85); }
@media (max-height: 520px) and (min-width: 821px) { /* (a phone on its side: the clock and what to do now, nothing over the tables) */
  body.fzt-on .mission { width: 250px; padding: 6px 10px 8px; row-gap: 4px; } body.fzt-on .mission :is(.mission-head, .mission-text, .mission-splits, .mission-step, .mission-bar) { display: none; }
  body.touch-enabled.fzt-on .hud-bottom-right { display: none; } body.touch-enabled.fzt-on .fzt-plan { top: calc(max(var(--edge), env(safe-area-inset-top)) + 58px); width: 126px; height: 170px; }
  body.fzt-on .mission > .mission-clock { grid-row: 1; font-size: 18px; line-height: 1; } body.fzt-on .mission > .mission-hint { font-size: 12px; }
}
@media (max-height: 760px) { .fzt-plan { width: 162px; height: 220px; } }
body.touch-enabled .fzt-plan { left: auto; right: max(var(--edge), env(safe-area-inset-right)); bottom: auto; top: calc(max(var(--edge), env(safe-area-inset-top)) + 118px); width: 104px; height: 140px; }
@media (max-width: 520px) { /* (a phone held upright: the panels in a column on the left, the plan beside them, the picture below free) */
  body.touch-enabled .fzt-plan { top: calc(max(var(--edge), env(safe-area-inset-top)) + 60px); width: 108px; height: 146px; } body.touch-enabled.fzt-on .hud-bottom-right { display: none; }
  body.fzt-on .mission-hud.hud-top-center { top: calc(max(var(--edge), env(safe-area-inset-top)) + 60px); left: max(var(--edge), env(safe-area-inset-left)); transform: none; } body.fzt-on .mission-hud .mission, body.fzt-on .rsc { width: calc(100vw - 2 * var(--edge) - 116px); box-sizing: border-box; }
  body.fzt-on .rsc { left: max(var(--edge), env(safe-area-inset-left)); transform: none; } body.fzt-on .mission-hint { white-space: normal; } body.fzt-on .rsc-flash { left: 0; width: calc(100vw - 2 * var(--edge)); transform: none; white-space: normal; text-align: center; }
}
@media (max-width: 820px), (max-height: 520px) {
  .fzt { margin-top: 5px; gap: 3px; } .fzt-o { height: 26px; font-size: 11px; gap: 6px; } .fzt-n { min-width: 28px; font-size: 15px; } .fzt-o > i { left: 28px; height: 3px; } .fzt-things svg { width: 18px; height: 18px; }
  .fzp { height: 26px; } .fzp-n { min-width: 24px; font-size: 15px; } .fzp-w svg { width: 16px; height: 16px; } .fzp.is-now { height: 34px; } .fzp.is-now .fzp-n { min-width: 32px; font-size: 20px; } .fzp.is-now .fzp-n svg { width: 26px; height: 26px; } .fzp.is-now .fzp-w { font-size: 14px; } .fzp.is-now .fzp-w svg { width: 21px; height: 21px; } .fzp.is-now > i { left: 37px; }
}
`;
/** The picture of a glass, a mug or a plate for the page; `open`: not on the tray yet */
function picture(id, open = false) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', open ? 'is-open' : ''); s.setAttribute('role', 'img'); s.setAttribute('aria-label', nameOf(id));
  for (const { d, fill, line, w } of PICTURES[id]) { const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', d); p.setAttribute('fill', fill || 'none'); if (line) { p.setAttribute('stroke', line); p.setAttribute('stroke-width', w); p.setAttribute('stroke-linecap', 'round'); } s.append(p); }
  return s;
}

// --- What is on the tray -----------------------------------------------------------------------------------------------------------------
const cyl = (r0, r1, h, hex, x, y, z, n = 12) => painted(new THREE.CylinderGeometry(r0, r1, h, n), hex).translate(x, y + h / 2, z);
const ITEM = {
  beer: () => mergeGeometries([cyl(0.036, 0.031, 0.13, 0xe9a41f, 0, 0, 0), cyl(0.0375, 0.0365, 0.028, 0xfff8ea, 0, 0.13, 0)]),
  punch: () => mergeGeometries([cyl(0.038, 0.032, 0.09, 0xf1f1ee, 0, 0, 0), cyl(0.034, 0.034, 0.004, 0x9a1f36, 0, 0.089, 0), painted(new THREE.TorusGeometry(0.024, 0.006, 6, 12), 0xf1f1ee).translate(0.045, 0.048, 0)]),
  food: () => mergeGeometries([cyl(0.075, 0.06, 0.012, 0xf4f2ec, 0, 0, 0, 16), painted(new THREE.CapsuleGeometry(0.016, 0.09, 4, 8).rotateZ(Math.PI / 2), 0x9c4a22).translate(0, 0.03, 0.02), painted(new THREE.SphereGeometry(0.03, 10, 8).scale(1.2, 0.7, 1), 0xc98d4b).translate(0, 0.028, -0.032)])
};
const PLACES = [[0, 0], [0.13, 0.07], [-0.13, 0.07], [0.13, -0.08], [-0.13, -0.08], [0, 0.16], [0, -0.16], [0.21, 0]];

// --- The signs over the tables, on the page: always upright, always readable, never two over each other --------------------------------
/**
 * show(dt, cam, list): `list` [{ id, x, y, z (what it stands over), now (the errand), colour, key, fill(number, words) (writes it when
 * `key` changes), left (0..1: patience, or null) }], the most important first. What lies outside the picture waits at its edge.
 */
function signs(run) {
  const layer = el('div', 'fzt-pins'), v = new THREE.Vector3(), boxes = [];
  document.body.append(layer); run.cleanups.push(() => layer.remove());
  const pool = Array.from({ length: PINS }, () => { const root = el('div', 'fzp'), n = el('b', 'fzp-n'), what = el('span', 'fzp-w'), bar = el('i'), tip = el('span', 'fzp-t'); root.append(n, what, bar, tip); root.hidden = true; layer.append(root); return { root, n, what, bar, tip, id: null, key: '', w: 0, h: 0, x: 0, y: 0, cls: '' }; });
  let blocked = [], looked = 0;
  const hit = (a, x, y, w, h, m) => x < a.x + a.w + m && x + w > a.x - m && y < a.y + a.h + m && y + h > a.y - m;
  return { layer, show(dt, cam, list) {
    const W = globalThis.innerWidth, H = globalThis.innerHeight;
    if ((looked -= dt) <= 0) { // (the panels they keep off)
      looked = 0.5;
      blocked = [...document.querySelectorAll('.rsc, .mission, .fzt-plan, .hud-top-left .brand, .toolbar, .hud-bottom-right, .touch-action, #touch-stick')].map((q) => q.getBoundingClientRect()).filter((q) => q.width && q.height).map((q) => ({ x: q.left, y: q.top, w: q.width, h: q.height }));
    }
    boxes.length = 0;
    for (const p of pool) if (p.id !== null && !list.some((q) => q.id === p.id)) { p.id = null; p.root.hidden = true; }
    for (const q of list) {
      let p = pool.find((o) => o.id === q.id), fresh = false;
      if (!p) { p = pool.find((o) => o.id === null); if (!p) break; p.id = q.id; p.key = ''; p.cls = ''; p.root.hidden = false; fresh = true; }
      if (p.key !== q.key) { p.key = q.key; p.root.style.setProperty('--c', q.colour); p.n.replaceChildren(); p.n.style.background = ''; p.what.replaceChildren(); q.fill(p.n, p.what); p.what.hidden = !p.what.childNodes.length; p.bar.hidden = q.left === null; p.w = 0; }
      if (q.left !== null) p.bar.style.transform = `scaleX(${clamp(q.left, 0, 1).toFixed(3)})`;
      // where: over the thing, or at the edge on its side, the further behind the lower
      v.set(q.x, q.y, q.z).applyMatrix4(cam.matrixWorldInverse);
      const side = Math.atan2(v.x, -v.z), half = Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect), out = Math.abs(side) > half * 0.96, edge = out ? (side < 0 ? ' is-left' : ' is-right') : '', cls = `fzp${q.now ? ' is-now' : ''}${q.left !== null && q.left < 0.3 ? ' is-low' : ''}${edge}`;
      if (p.cls !== cls) { p.cls = cls; p.root.className = cls; p.w = 0; }
      if (!p.w) { p.w = p.root.offsetWidth; p.h = p.root.offsetHeight; }
      const w = p.w, h = p.h, tip = q.now ? 16 : 11;
      let x, y;
      if (out) { x = side < 0 ? 16 + tip : W - 16 - tip - w; y = H * (0.44 + 0.26 * clamp((Math.abs(side) - half) / (Math.PI - half), 0, 1)) - h / 2; } else { v.applyMatrix4(cam.projectionMatrix); x = (v.x * 0.5 + 0.5) * W - w / 2; y = (0.5 - v.y * 0.5) * H - h - tip; }
      x = clamp(x, 8, W - w - 8); y = clamp(y, 8, H - h - 8 - tip);
      // (off the panels, the stick and the signs that are there: to the nearest free place beside, above or below one of them)
      const tall = out ? h : h + tip, all = [...blocked, ...boxes], free = (u, z) => u >= 4 && z >= 4 && u + w <= W - 4 && z + tall <= H - 4 && (!out || (side < 0 ? u + w / 2 < W / 2 : u + w / 2 > W / 2)) && !all.some((b) => hit(b, u, z, w, tall, 5));
      let off = 0;
      if (!free(x, y)) {
        const m = 6, beside = out ? tip + m : m, spots = (u, z) => all.flatMap((b) => [[u, b.y + b.h + m], [u, b.y - tall - m], [b.x + b.w + beside, z], [b.x - w - beside, z]]), near = (list) => list.filter(([u, z]) => free(u, z)).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0];
        const one = spots(x, y), to = near(one) || near(one.flatMap(([u, z]) => spots(u, z)));
        off = to ? Math.hypot(to[0] - x, to[1] - y) : Infinity;
        if (to) [x, y] = to;
      }
      // (far from its table it would point at another: without its tip then, and only the errand's; the list and the plan have the others)
      const gone = off > 90 && !q.now;
      p.root.style.visibility = gone ? 'hidden' : ''; p.tip.hidden = !out && off > 36;
      if (!gone) boxes.push({ x, y, w, h: tall });
      const k = fresh || Math.hypot(x - p.x, y - p.y) > W * 0.6 ? 1 : 1 - Math.exp(-dt * 16);
      p.x += (x - p.x) * k; p.y += (y - p.y) * k;
      p.root.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    }
  } };
}

// --- The plan of the tent: the stage above, the bar below, as one sees it on coming in ------------------------------------------------
const VIEW = { x: 14.6, z0: -16.4, z1: 22.4 };
function drawPlan(run, g, me, yaw) {
  const w = run.fzt, c = w.plan.canvas, dpr = Math.min(2, globalThis.devicePixelRatio || 1), W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr);
  if (!W || !H) return;
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const q = c.getContext('2d'), k = Math.min(W / (2 * VIEW.x), H / (VIEW.z1 - VIEW.z0)), X = (x) => W / 2 + x * k, Y = (z) => H / 2 + (z - (VIEW.z0 + VIEW.z1) / 2) * k, box = (x, z, a, b, r = 0) => { q.beginPath(); q.roundRect(X(x - a / 2), Y(z - b / 2), a * k, b * k, r * k); };
  q.clearRect(0, 0, W, H); q.textAlign = 'center'; q.textBaseline = 'middle';
  q.fillStyle = '#5b4028'; q.fillRect(X(-14), Y(-16), 28 * k, 38 * k); q.strokeStyle = 'rgba(255,255,255,0.75)'; q.lineWidth = 1.5 * dpr; q.strokeRect(X(-14), Y(-16), 28 * k, 38 * k);
  q.fillStyle = '#1c2733'; box(0.5, -14.6, 11, 2.8, 0.3); q.fill(); q.fillStyle = 'rgba(255,255,255,0.8)'; q.font = `700 ${1.5 * k}px system-ui, sans-serif`; q.fillText(t(msg('Stage', 'Bühne')), X(0.5), Y(-14.55));
  // the counters in the colours of their signs
  for (const [id, x, z, a, b, px, pz] of [['beer', -5.8, 20.6, 7.4, 2.8, -5.5, 20.6], ['punch', 1.3, 20.6, 6.4, 2.8, 1.5, 20.6], ['food', -12.3, STATIONS[2].z, 3.2, 4.6, -12.3, STATIONS[2].z], ['food', -12.3, STATIONS[3].z, 3.2, 4.6, -12.3, STATIONS[3].z]]) { q.fillStyle = COUNTER[id].bg; box(x, z, a, b, 0.4); q.fill(); q.fillStyle = COUNTER[id].plate; q.beginPath(); q.arc(X(px), Y(pz), 1.35 * k, 0, 7); q.fill(); drawPicture(q, id, X(px), Y(pz), 2.1 * k); }
  q.fillStyle = '#8a6a48'; for (const [x, z] of HALL_BARS) { q.beginPath(); q.arc(X(x), Y(z), 0.5 * k, 0, 7); q.fill(); }
  const s = g.step, by = new Map(g.orders.map((o) => [o.table, o]));
  if (s && s.kind !== 'wait' && w.way.length > 1) { q.strokeStyle = colourOf(s); q.lineWidth = 0.55 * k; q.lineJoin = q.lineCap = 'round'; q.setLineDash([0.1 * k, 1.1 * k]); q.beginPath(); w.way.forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](X(p.x), Y(p.z))); q.stroke(); q.setLineDash([]); }
  HALL_TABLES.forEach((T, i) => {
    const o = by.get(i), now = o && s?.o === o, big = now ? 1.18 + 0.1 * Math.sin(w.t * 6) : 1;
    q.fillStyle = !o ? '#c08a4b' : o.state === 'wave' ? WAVE : HEAD[o.slot % 3]; box(T.x, T.z, (o ? 2.7 : 1.7) * big, (o ? 2.9 : 2.3) * big, 0.35); q.fill();
    if (now) { q.strokeStyle = '#ffd45e'; q.lineWidth = 0.4 * k; q.stroke(); }
    q.fillStyle = o ? '#06121f' : 'rgba(30,16,4,0.75)'; q.font = `800 ${(o ? 2.1 : 1.35) * k}px system-ui, sans-serif`; q.fillText(o?.state === 'wave' ? '!' : String(tableNo(i)), X(T.x), Y(T.z + 0.1));
  });
  q.save(); q.translate(X(clamp(me.x, -13.6, 13.6)), Y(clamp(me.z, -15.6, 21.6))); q.rotate(Math.PI - yaw); q.beginPath(); q.moveTo(0, -1.7 * k); q.lineTo(1.15 * k, 1.2 * k); q.lineTo(0, 0.55 * k); q.lineTo(-1.15 * k, 1.2 * k); q.closePath(); q.fillStyle = '#ffd45e'; q.strokeStyle = '#1a1206'; q.lineWidth = 0.35 * k; q.stroke(); q.fill(); q.restore();
}

const festzelt = {
  setup(run) {
    styleOnce('festzelt-css', CSS);
    const cm = run.hooks.controllerManager, w = run.fzt = { t: 0, shown: [], splash: [], last: 0, say: 0, cheer: 0, beat: 0, tray: new THREE.Group(), flying: [] }, rig = cm.entities.person.rig;
    const mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.35, emissive: 0x201c18 });
    w.geo = { beer: ITEM.beer(), punch: ITEM.punch(), food: ITEM.food() };
    const plate = new THREE.Mesh(mergeGeometries([cyl(0.29, 0.27, 0.014, 0x2a2d31, 0, 0, 0, 28), painted(new THREE.TorusGeometry(0.285, 0.011, 6, 28).rotateX(Math.PI / 2), 0xb9bec2).translate(0, 0.016, 0)]), mat);
    plate.castShadow = true; w.tray.add(plate);
    w.slots = PLACES.map(([x, z]) => { const m = new THREE.Mesh(w.geo.beer, mat); m.position.set(x, 0.015, z); m.visible = false; m.castShadow = true; w.tray.add(m); return m; });
    w.flying = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(w.geo.beer, mat); m.visible = false; run.group.add(m); return { m, t: 0, v: new THREE.Vector3() }; });
    run.group.add(w.tray);
    run.cleanups.push(() => { for (const g of Object.values(w.geo)) g.dispose(); });
    // the player's own arms: the walk as ever, then the hands under the tray
    w.arms = Object.assign(Object.create(Poser.prototype), { rig, saved: new Float32Array(rig.pose.length) });
    w.pose = (dt, p) => festzelt.pose(run, dt, p, cm);
    cm.personPoser = w.pose;
    run.cleanups.push(() => { if (cm.personPoser === w.pose) cm.personPoser = null; });
    // the guests in the aisles, those who wave from their tables
    const cast = w.cast = new Cast(run, SHIFT.guests.rush + 6), models = ['m02', 'f01', 'm04', 'f02', 'm02', 'f04', 'm04', 'f01'], dress = ['fan', 'own', 'greenJacket', 'fanScarf', 'own', 'fan'];
    w.guests = Array.from({ length: SHIFT.guests.rush }, (_, i) => cast.add({ model: models[i % 8], outfit: dress[i % 6], seed: 0.13 + i * 0.05, female: i % 2 === 1, tall: 0.96 + (i % 5) * 0.02 }));
    w.wavers = Array.from({ length: 6 }, (_, i) => ({ f: cast.add({ model: models[(i * 3 + 2) % 8], outfit: dress[(i * 2 + 1) % 6], seed: 0.5 + i * 0.07, female: (i * 3 + 2) % 2 === 1 }), o: null, k: 0 }));
    w.signs = signs(run); w.way = []; w.wayIn = 0; w.planIn = 0;
    // on the tables: the top in the colour of the order; a frame on the floor round the one to go to
    const flat = (o = {}) => new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, ...o });
    const top = new THREE.PlaneGeometry(0.56, 2.22).rotateX(-Math.PI / 2);
    w.tops = Array.from({ length: PINS }, () => { const m = new THREE.Mesh(top, flat({ opacity: 0.8 })); m.rotation.y = HALL.yaw; m.visible = false; run.group.add(m); return m; });
    { const s = new THREE.Shape(), a = 1.12, b = 1.5, c = 0.14; s.moveTo(-a, -b).lineTo(a, -b).lineTo(a, b).lineTo(-a, b); const h = new THREE.Path(); h.moveTo(-a + c, -b + c).lineTo(-a + c, b - c).lineTo(a - c, b - c).lineTo(a - c, -b + c); s.holes.push(h); w.frame = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), flat()); w.frame.rotation.y = HALL.yaw; run.group.add(w.frame); }
    // the arrows on the floor, all the way to the errand
    { const s = new THREE.Shape(); s.moveTo(-0.3, -0.24).lineTo(0, 0.06).lineTo(0.3, -0.24).lineTo(0.3, 0.02).lineTo(0, 0.32).lineTo(-0.3, 0.02); w.arrows = run.storage(new THREE.InstancedMesh(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2), flat({ side: THREE.DoubleSide, opacity: 0.95 }), ARROWS)); w.arrows.frustumCulled = false; w.arrows.count = 0; run.group.add(w.arrows); }
    // the counter to go to: a ring on the floor where the tray is filled
    w.rings = STATIONS.map((s) => {
      const q = toWorld(s.x, s.z), m = new THREE.Mesh(new THREE.RingGeometry(SHIFT.reach - 0.42, SHIFT.reach - 0.22, 40).rotateX(-Math.PI / 2), flat({ color: COUNTER[s.id].bg }));
      m.position.set(q.x, groundHeight(q.x, q.z) + 0.19, q.z); run.group.add(m); return m;
    });
    // the plan of the tent in place of the town's map; the walker's camera higher and further back, given back at the end
    const plan = w.plan = { root: el('div', 'panel fzt-plan'), canvas: document.createElement('canvas') }; plan.root.append(plan.canvas); plan.root.hidden = true; document.body.append(plan.root);
    const p = cm.entities.person, was = { d: p.chaseDistance, h: p.chaseHeight }; w.was = was;
    run.cleanups.push(() => { plan.root.remove(); document.body.classList.remove('fzt-on'); p.chaseDistance = was.d; p.chaseHeight = was.h; });
    // the display
    const hud = w.hud = rescueHud(run, [{ id: 'tray', label: 'Tray', colour: '#4ade80' }]), box = el('div', 'fzt');
    w.rows = Array.from({ length: SHIFT.head }, () => { const r = el('div', 'fzt-o'), n = el('b', 'fzt-n'), what = el('span', 'fzt-things'), far = el('small'), bar = el('i'); r.append(n, what, far, bar); r.hidden = true; box.append(r); return { r, n, what, far, bar, key: '' }; });
    hud.root.append(box);
    run.hints([[['W', 'A', 'S', 'D'], 'walk: gently with a full tray'], [['Space'], 'shout: "Mind your backs!"']]);
    run.button('up', null);
    run.actions([{ id: 'fzt-shout', primary: true, label: 'Mind your backs!', icon: 'i-horn', keys: ['Space'], kbd: ['Space'], keyboard: false, hint: false, pad: 'a', run: () => festzelt.shout(run) }], { replace: false });
  },
  reset(run) {
    const w = run.fzt, g = run.state.game;
    w.hud.root.hidden = false; w.hud.clear(); run.workParticles?.clear();
    w.last = 0; w.cheer = 0; w.say = 0;
    g.guests.forEach((q, i) => { const p = toWorld(q.x, q.z); w.guests[i].place(p.x, p.z, HALL.yaw + q.yaw, floor); });
    for (const v of w.wavers) { v.o = null; v.f.shown = false; }
    for (const f of w.flying) f.m.visible = false;
    w.way = []; w.wayIn = 0; document.body.classList.add('fzt-on'); w.plan.root.hidden = false;
  },
  key(run, e) {
    if (e.code !== 'Space' || run.phase === 'intro') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) festzelt.shout(run);
  },
  shout(run) {
    const g = run.state?.game;
    if (!g || !live(run)) return;
    if (!shout(g)) { run.fzt.hud.flash('Your voice needs a moment', '', 0.8); return; }
  },
  update(run, _ctx, dt, cm) {
    // slower with the tray, and it takes a step or two to stop: whoever lets go of W early keeps it level
    const w = run.fzt, g = run.state?.game, p = cm.entities.person;
    if (cm.activeMode !== 'person') return;
    festzelt.camera(run, p, dt);
    if (!g) return;
    const most = walkPace(g), soft = g.tray.length ? 6 : 12;
    p.speed = clamp(p.speed, -most * 0.6, most);
    if (Math.abs(p.speed) < Math.abs(w.last)) p.speed = Math.sign(w.last) * Math.max(Math.abs(p.speed) * (Math.sign(p.speed) === Math.sign(w.last) ? 1 : 0), Math.abs(w.last) - soft * dt);
    w.last = p.speed;
  },
  /** The camera: over the heads, as far back as the tent's wall behind lets it, always under the roof */
  camera(run, p, dt) {
    const w = run.fzt, cs = run.hooks.cameraSystem, h = toHall(p.position.x, p.position.z), a = p.heading + (cs.orbitYawOffset || 0) - HALL.yaw, dx = -Math.sin(a), dz = -Math.cos(a);
    let far = w.was.d, high = w.was.h;
    if (Math.abs(h.x) < 13.8 && Math.abs(h.z) < 21.8) {
      const full = globalThis.innerHeight > globalThis.innerWidth ? 8.4 : 7.4, room = Math.min(dx ? (Math.sign(dx) * 13.3 - h.x) / dx : 99, dz ? (Math.sign(dz) * 21.3 - h.z) / dz : 99), back = clamp(room, 2.2, full), roof = 3.5 + 4.4 * (1 - Math.min(14, Math.abs(h.x + dx * back)) / 14);
      far = Math.max(2, back - Math.min(0.6, Math.abs(p.speed || 0) * 0.12)); high = Math.min(roof - 0.7, 4.4) - 0.075 * far;
    }
    const k = 1 - Math.exp(-dt * 6);
    p.chaseDistance += (far - p.chaseDistance) * k; p.chaseHeight += (high - p.chaseHeight) * k;
  },
  /** The controllers' personPoser: walking as ever, the tray on the left hand */
  pose(run, dt, p, cm) {
    const w = run.fzt, g = run.state?.game, air = p.position.y - cm.getGroundHeight(p.position.x, p.position.z, 'person', p.position.y);
    p.rig.update(dt, p.position.x, p.position.z, p.heading, (c, x, z, near) => c.getGroundHeight(x, z, 'person', near), cm, air > 0.02 ? air : 0);
    const sn = Math.sin(p.heading), cs = Math.cos(p.heading), bob = (p.rig.pose[5] - p.position.y - 0.95) * 0.5;
    w.tray.visible = !!g && run.phase !== 'intro';
    if (!w.tray.visible) return;
    // (on the left hand beside the shoulder, as waiters carry it: seen from behind, too)
    w.tray.position.set(p.position.x + cs * 0.4 + sn * 0.2, p.position.y + 1.4 + bob, p.position.z - sn * 0.4 + cs * 0.2);
    // (the lean is in the tent's frame: turned into the world's)
    const T = g.tilt, c = Math.cos(HALL.yaw), s = Math.sin(HALL.yaw), tx = T.x * c + T.z * s, tz = -T.x * s + T.z * c;
    _a.set(tz, 0, -tx); const lean = _a.length();
    w.tray.quaternion.setFromAxisAngle(lean > 1e-4 ? _a.divideScalar(lean) : _a.set(1, 0, 0), Math.min(0.5, lean)).multiply(_q.setFromEuler(_e.set(0, p.heading, 0)));
    _a.set(0, -0.035, 0).applyQuaternion(w.tray.quaternion).add(w.tray.position);
    w.arms.reach(0, _a, _b.set(cs * 0.5 - sn * 0.35, -1, -sn * 0.5 - cs * 0.35), 1);
    // (the other hand goes to the rim when it leans)
    const help = g.tray.length ? clamp((g.lean - 0.35) * 2.5, 0, 1) : 0;
    if (help > 0) { _a.set(-0.25, 0, 0.1).applyQuaternion(w.tray.quaternion).add(w.tray.position); w.arms.reach(1, _a, _b.set(-cs * 0.5, -1, sn * 0.5), help); }
  },
  after(run, ctx, dt, cm) {
    const w = run.fzt, g = run.state?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt; w.cheer = Math.max(0, w.cheer - dt);
    for (const e of g.events.splice(0)) festzelt.event(run, g, e, cm);
    // the guests on their way
    g.guests.forEach((q, i) => {
      const f = w.guests[i], p = toWorld(q.x, q.z);
      f.shown = q.on;
      if (!q.on) return;
      if (Math.hypot(p.x - f.x, p.z - f.z) > 2) f.place(p.x, p.z, HALL.yaw + q.yaw, floor);
      f.step(dt, p.x, p.z, HALL.yaw + q.yaw, floor);
      if (w.cheer > 0) for (const s of [0, 1]) f.reach(s, _a.set(p.x + (s ? -0.25 : 0.25), groundHeight(p.x, p.z) + 1.95 + 0.12 * Math.sin(w.t * 9 + i), p.z), waveElbow(_b, f, s), Math.min(1, w.cheer));
      else if (Math.hypot(ctx.x - p.x, ctx.z - p.z) < 4) f.look(dt, { x: ctx.x, y: ctx.y + 1.6, z: ctx.z });
    });
    // who waves: one stands up at the end of each table
    for (const v of w.wavers) if (v.o && !g.orders.includes(v.o)) v.o = null;
    for (const o of g.orders) {
      if (w.wavers.some((v) => v.o === o)) continue;
      const v = w.wavers.find((q) => !q.o);
      if (!v) break;
      const T = HALL_TABLES[o.table], p = toWorld(T.x + 0.45, T.z + 1.45);
      v.o = o; v.f.place(p.x, p.z, HALL.yaw + 0.3, floor); v.f.shown = true;
    }
    for (const v of w.wavers) {
      v.f.shown = !!v.o;
      if (!v.o) continue;
      const want = Math.atan2(ctx.x - v.f.x, ctx.z - v.f.z), d = want - v.f.yaw, y = groundHeight(v.f.x, v.f.z);
      v.f.step(dt, v.f.x, v.f.z, v.f.yaw + (d - Math.round(d / (Math.PI * 2)) * Math.PI * 2) * Math.min(1, dt * 4), floor);
      if (v.o.state === 'wave') v.f.reach(1, waveTarget(_a, v.f, y, w.t * (v.o.patience < 0.3 ? 1.7 : 1)), waveElbow(_b, v.f), 1);
      v.f.look(dt, { x: ctx.x, y: ctx.y + 1.6, z: ctx.z });
    }
    for (const f of w.cast.people) { const u = f.mesh.material.userData.lit; if (u) u.value = 0.4; } // (under the tent's lamps)
    w.cast.flush();
    if (run.marker) run.marker.visible = !!run.hooks.cameraSystem.xr?.presenting && run.marker.visible; // (the arrows on the floor and the signs show the way; in a headset, where the page's signs are missing, it stays)
    festzelt.way(run, g, ctx, dt);
    // the tray, and what falls off it
    w.slots.forEach((m, i) => { const k = g.tray[i]; m.visible = !!k; if (k && m.geometry !== w.geo[k]) m.geometry = w.geo[k]; });
    for (const f of w.flying) {
      if (!f.m.visible) continue;
      f.v.y -= 9.8 * dt; f.m.position.addScaledVector(f.v, dt); f.m.rotation.x += dt * 7; f.m.rotation.z += dt * 4;
      const y = groundHeight(f.m.position.x, f.m.position.z) + 0.15;
      if (f.m.position.y > y) continue;
      f.m.visible = false;
      for (let i = 0; i < 14 * FX_SHARE; i++) particles(run).spawn({ x: f.m.position.x, y, z: f.m.position.z, vx: (Math.random() - 0.5) * 2.4, vy: 0.8 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 2.4, gravity: 9.8, life: 0.45, size0: 0.05, size1: 0.03, r: 0.95, g: 0.75, b: 0.35, alpha: 0.9 });
      tone(run, [[2700, 0, 0.05], [3900, 0.02, 0.09], [3300, 0.06, 0.12]], { type: 'triangle', level: 0.05 });
    }
    run.workParticles?.update(dt, ctx.camera);
    if (run.phase !== 'intro') festzelt.draw(run, g, dt, ctx);
  },
  event(run, g, e) {
    const w = run.fzt, S = (x, c = '', s = 1.5) => w.hud.flash(x, c, s);
    if (e.kind === 'taken') { chime(run); S(e.o.round ? 'A round for everybody!' : 'Order taken', 'is-good', 1.1); }
    else if (e.kind === 'full') S('Three orders are all your head holds', 'is-bad', 1.4);
    else if (e.kind === 'load') tone(run, [[900 + g.tray.length * 70, 0, 0.05]], { level: 0.05 });
    else if (e.kind === 'put') tone(run, [[1250, 0, 0.04], [1700, 0.03, 0.06]], { level: 0.05 });
    else if (e.kind === 'served') { chime(run); S(e.tip > 30 ? msg('Cheers! Tip +{n}', 'Zum Wohl! Trinkgeld +{n}', { n: e.tip }) : 'Cheers!', e.tip > 120 ? 'is-gold' : 'is-good'); }
    else if (e.kind === 'spill') {
      S(msg('Spilt!  {p}', 'Verschüttet!  {p}', { p: e.points }), 'is-bad', 1.4);
      const f = w.flying.find((q) => !q.m.visible) || w.flying[0]; f.m.geometry = w.geo[e.item]; f.m.position.copy(w.tray.position).y += 0.08; f.m.visible = true;
      const T = toWorld(g.tilt.x, g.tilt.z), O = toWorld(0, 0); f.v.set((T.x - O.x) * 4, 1.1, (T.z - O.z) * 4);
    } else if (e.kind === 'bump') { S(e.hard ? 'Hey! Watch it!' : 'Oops, sorry', 'is-bad', 0.9); run.audio?.thump?.(e.hard ? 0.3 : 0.14); }
    else if (e.kind === 'shout') { S('Mind your backs!', e.n ? 'is-good' : '', 1); tone(run, [[330, 0, 0.12, 390], [390, 0.14, 0.26, 300]], { type: 'sawtooth', level: 0.05 }); }
    else if (e.kind === 'left') S(msg('A table has given up  {p}', 'Ein Tisch hat aufgegeben  {p}', { p: e.points }), 'is-bad', 1.5);
    else if (e.kind === 'rush') { S('Intermission: here they come!', 'is-gold', 3); rinkSound(run, 'horn'); }
    else if (e.kind === 'third') S('The third period begins', 'is-good', 2.4);
    else if (e.kind === 'goal') { S('GOAL for the HCD! One table wants a round', 'is-gold', 3.6); w.cheer = SHIFT.cheerS; rinkSound(run, 'horn'); rinkSound(run, 'cheer'); festzelt.confetti(run); }
    else if (e.kind === 'done') { S('Last orders!', 'is-gold', 3); rinkSound(run, 'cheer', 0.5); }
  },
  confetti(run) {
    const c = [[0.1, 0.25, 0.6], [0.95, 0.76, 0], [1, 1, 1]];
    for (let i = 0; i < 160 * FX_SHARE; i++) { const p = toWorld((Math.random() - 0.5) * 18, -14 + Math.random() * 26), [r, g, b] = c[i % 3]; particles(run).spawn({ x: p.x, y: groundHeight(p.x, p.z) + 3.4 + Math.random() * 1.8, z: p.z, vx: (Math.random() - 0.5) * 1.6, vy: 0.4, vz: (Math.random() - 0.5) * 1.6, gravity: 0.9, life: 2.6 + Math.random(), size0: 0.05, size1: 0.05, r, g, b, alpha: 1 }); }
  },
  draw(run, g, dt, ctx) {
    const w = run.fzt, lean = clamp(g.lean, 0, 1), n = g.tray.length;
    w.hud.update(dt, { points: g.points, mult: g.mult, rows: { tray: { f: n ? lean : 0, colour: lean > 0.75 ? '#ff7a6b' : lean > 0.5 ? '#ffc83d' : '#4ade80', low: n > 0 && lean > 0.75, text: `${n}/${SHIFT.tray}` } } });
    const S = shares(g);
    w.rows.forEach((r, i) => {
      const q = S[i];
      if (r.r.hidden !== !q) r.r.hidden = !q;
      if (!q) { r.key = ''; return; }
      const { o, have } = q, all = have.every(Boolean), key = `${o.id}/${o.items}/${have}`;
      if (r.key !== key) { r.key = key; r.n.textContent = String(tableNo(o.table)); r.r.style.setProperty('--c', HEAD[o.slot % 3]); r.what.replaceChildren(...o.items.map((k, n) => picture(k, !have[n]))); }
      r.r.classList.toggle('is-ready', all); r.r.classList.toggle('is-low', o.patience < 0.3); r.r.classList.toggle('is-now', g.step?.o === o);
      r.bar.style.transform = `scaleX(${clamp(o.patience, 0, 1).toFixed(3)})`;
      const miss = have.filter((h) => !h).length, far = miss ? msg('{n} missing', '{n} fehlt', { n: miss }) : g.step?.kind === 'serve' && g.step.o === o ? msg('serve it', 'bringen') : msg('complete', 'komplett'); // (what is not on the tray yet is pale)
      if (r.said !== far) { r.said = far; r.far.textContent = t(far); }
    });
  },
  /** The one errand: the arrows to it, its sign; the other tables' signs; the plan */
  way(run, g, ctx, dt) {
    const w = run.fzt, s = guide(g), on = run.phase !== 'intro', me = toHall(ctx.x, ctx.z), go = on && s.kind !== 'wait' && live(run);
    if ((w.wayIn -= dt) <= 0 || w.wayFor !== s) { w.wayIn = 0.15; w.wayFor = s; w.way = go ? route(me, s) : []; }
    if (w.way.length) w.way[0] = me;
    // the arrows run ahead along the way, small at both ends
    let n = 0, at = 1.2 + ((w.t * 1.7) % GAP), gone = 0, whole = 0;
    for (let i = 1; i < w.way.length; i++) whole += Math.hypot(w.way[i].x - w.way[i - 1].x, w.way[i].z - w.way[i - 1].z);
    for (let i = 1; i < w.way.length && n < ARROWS; i++) {
      const a = w.way[i - 1], b = w.way[i], l = Math.hypot(b.x - a.x, b.z - a.z), yaw = HALL.yaw + Math.atan2(b.x - a.x, b.z - a.z);
      for (; at < gone + l && n < ARROWS; at += GAP) { const k = (at - gone) / l, p = toWorld(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k), size = clamp(Math.min((at - 1) * 1.6, (whole - at) * 1.6 + 0.3), 0.15, 1.15); w.arrows.setMatrixAt(n++, _m.compose(_a.set(p.x, groundHeight(p.x, p.z) + 0.18, p.z), _q.setFromEuler(_e.set(0, yaw, 0)), _b.setScalar(size))); }
      gone += l;
    }
    w.arrows.count = n; w.arrows.visible = n > 0; w.arrows.instanceMatrix.needsUpdate = true;
    if (go) { w.arrows.material.color.set(colourOf(s)); w.frame.material.color.set(colourOf(s)); }
    const beat = 0.65 + 0.35 * Math.sin(w.t * 5), want = wanted(g);
    STATIONS.forEach((q, i) => { const here = go && s.kind === 'load' && s.x === q.x && s.z === q.z; w.rings[i].visible = here || (on && want[q.id] > 0); w.rings[i].material.opacity = here ? beat : 0.28; });
    // the tables: tops and signs, the errand's first, then the orders in the head, then who waves
    w.frame.visible = go && !!s.o;
    if (w.frame.visible) { const T = HALL_TABLES[s.o.table], p = toWorld(T.x, T.z); w.frame.position.set(p.x, groundHeight(p.x, p.z) + 0.18, p.z); w.frame.material.opacity = beat; }
    const list = [], rank = (o) => (o === s.o ? 0 : o.state === 'taken' ? 1 : 2), have = new Map(shares(g).map((q) => [q.o, q.have])), learning = g.served < 2, mine = taken(g).length; // (with three in the head nobody else can be served: their tables shine, but no signs)
    if (on) {
      if (s.kind === 'load') { const p = toWorld(s.id === 'food' ? -10.8 : s.x, s.id === 'food' ? s.z : 19.6); list.push({ id: 'counter', x: p.x, y: groundHeight(p.x, p.z) + 2.1, z: p.z, now: true, colour: colourOf(s), left: null, key: `${s.id}${want[s.id]}`, fill: (a, b) => { a.append(picture(s.id)); a.style.background = COUNTER[s.id].plate; b.append(`${want[s.id]} × ${nameOf(s.id)}`); } }); }
      for (const o of g.orders.filter((q) => q.state === 'taken' || mine < SHIFT.head).sort((a, b) => rank(a) - rank(b) || a.patience - b.patience)) {
        const T = HALL_TABLES[o.table], p = toWorld(T.x, T.z), now = s.o === o, wave = o.state === 'wave', got = have.get(o) || [];
        list.push({ id: o.id, x: p.x, y: groundHeight(p.x, p.z) + 2.05, z: p.z, now, colour: wave ? WAVE : HEAD[o.slot % 3], left: o.patience, key: `${o.state}/${o.items}/${got}/${now && learning}`, fill: (a, b) => {
          a.textContent = String(tableNo(o.table));
          if (wave) b.append(o.round ? '!!' : '!', ...(now && learning ? [` ${t(msg('Take the order', 'Bestellung holen'))}`] : [])); else b.append(...o.items.map((k, i) => picture(k, !got[i])));
        } });
      }
    }
    if (ctx.camera) w.signs.show(dt, ctx.camera, list);
    w.tops.forEach((m, i) => { const o = on ? g.orders[i] : null; m.visible = !!o; if (!o) return; const T = HALL_TABLES[o.table], p = toWorld(T.x, T.z); m.position.set(p.x, groundHeight(p.x, p.z) + 0.8, p.z); m.material.color.set(o.state === 'wave' ? WAVE : HEAD[o.slot % 3]); m.material.opacity = o.state === 'wave' ? 0.45 + 0.3 * Math.sin(w.t * 5) : 0.85; });
    if ((w.planIn -= dt) <= 0) { w.planIn = 0.1; drawPlan(run, g, me, ctx.heading - HALL.yaw); }
  }
};

export const SPENGLER_FEATURES = { festzelt };
