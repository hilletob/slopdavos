import * as THREE from 'three/webgpu';
import { DAVOS_DATA } from './davos-geodata.js';
import { createHelper } from './missions-props.js';
import { formatDistance } from './missions-data.js';
import { gameClock } from './game-clock.js';
import { QUALITY } from './quality.js';
import { setDriverScreen } from './bus-signs.js';
import { t } from './i18n.js';
import {
  SNOW, BUS, createBusJob, nextStopIndex, placeOnLine, lineAt, createSnowJob, snowStreets,
  busToText, busTimeText, BUS_STATES, busRestText, busPaidText, busPassedText, stopName,
  snowOrderText, snowWayText, snowProgressText, snowDoneText, snowDoneSubText, snowSummerText
} from './side-income.js';

// js/side-income-jobs.js
// The open world's two jobs at the wheel (js/side-income.js has the rules; js/side-income-world.js steps them, shows
// their lines in its panel and lends its light column, the map's waypoint and the wallet):
//
// The line bus: in a bus of the VBD (js/vbd.js, taken anywhere on its way: js/gta-takeover.js) the player drives its
// line on from where it stands (js/side-income.js lineAt). The next stop has the light column at its kerb and a few
// people waiting; standing there with the doors open they get on and the wage comes in; a stop driven past is left
// out. The bus's own place on its line is kept up while it drives along it, so a bus left behind and taken back into
// service drives on from there, and at the terminus its display turns to the way back; off its line it shows
// «Dienstfahrt». The driver's screen in the cockpit (js/bus-signs.js) shows what the panel says.
//
// Clearing snow: in the snow plough (js/gta-plough.js, winter) a street at a time lies under a strip of snow: one
// instanced box a cell, draped on the road. The blade takes the cells it passes (lumps fly to the kerb) and every few
// metres are paid; the radar leads to what is left.

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const hash = (text) => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };
const BUS_COLOUR = 0x6fb4ff;
const HALF_BUS = 6; // the bus's middle stands this far behind its front, which is what a stop's `s` places
const START_REACH = 30; // stops this near a route's start are the terminus the bus stands at: not driven to again
const WAITING = QUALITY.mobile ? 2 : 3;

// --- The line bus ------------------------------------------------------------------------------------------------------
export function createBusWork({ group, vbd, groundAt, wallet, flashFrancs, say, mark, setWaypoint }) {
  const job = createBusJob();
  let bus = null, shown = -2, doors = null;
  let at = { s: 0, wait: 0 }, half = HALF_BUS; // where the bus's front is on its route; from its middle to its front (m)
  let last = null; // the stop paid last: { name, x, z }
  let news = null; // what has just come in, in the panel for a moment: { text, state, until }
  const people = Array.from({ length: WAITING }, (_, i) => {
    const p = createHelper();
    p.name = `SideIncome waiting ${i}`;
    p.visible = false;
    group.add(p);
    return p;
  });
  const probe = {};
  /** The line of a route for the job: its stops with where the bus's middle stands at each, and the kerb beside it */
  function lineOf(r) {
    return {
      ref: r.ref, to: r.to,
      stops: r.stops.map((st) => {
        const f = vbd.pointAt(r, st.s, probe), fx = f.x, fz = f.z, dx = f.dx, dz = f.dz;
        const m = vbd.pointAt(r, Math.max(0, st.s - HALF_BUS), probe);
        // (right of the way: (-dz, dx), js/vbd.js pointAt)
        return { name: st.name, s: st.s, x: m.x, z: m.z, kerb: { x: fx - dz * 3.3 - dx * 4, z: fz + dx * 3.3 - dz * 4, name: st.name }, dx, dz };
      })
    };
  }
  function begin(b, r, next, fromS) {
    bus = b;
    // (got back in where a stop was just served: not the same one again, under whichever route's name)
    const st = r.stops[next];
    if (last && st && st.name === last.name) {
      const m = vbd.pointAt(r, Math.max(0, st.s - HALF_BUS), probe);
      if (Math.hypot(m.x - last.x, m.z - last.z) < 40) next++;
    }
    job.start(lineOf(r), next, fromS);
    if (job.ended) { turn(b); return; }
    shown = -2;
    at = { s: fromS, wait: 0 };
  }
  /** The bus at the end of its route: on to the line's next one (the way back), its first stops being where it stands */
  function turn(b) {
    const r = vbd.nextRoute(b.route), first = r.stops.findIndex((st) => st.s > START_REACH);
    vbd.setRoute(b, r, 0, first > 0 ? r.stops[first - 1].s : -1);
    bus = b;
    job.start(lineOf(r), first < 0 ? r.stops.length : first, 0);
    shown = -2;
    at = { s: 0, wait: 0 };
  }
  /** A bus the player has just got into: its line from where it stands */
  function board(b, p) {
    half = (b.art && b.rear ? b.frontLen : 2 * HALF_BUS) / 2;
    const l = lineAt(b, vbd.routes, p.x, p.z, p.heading, half);
    vbd.setRoute(b, l.route, l.s, l.served);
    vbd.setService(b, l.off > BUS.offLine);
    const next = nextStopIndex(l.route.stops, l.s, l.served);
    if (next < 0) turn(b); else begin(b, l.route, next, l.s);
  }
  /** Now and then on the way: how far along the line the bus is, or whether it has left it */
  function follow(dt, p) {
    at.wait -= dt;
    if (at.wait > 0) return;
    at.wait = 0.3;
    const r = bus.route;
    let q = placeOnLine(r, p.x, p.z, p.heading, at.s - half - 80, at.s + 250);
    if (!q || q.d > BUS.backOn) q = placeOnLine(r, p.x, p.z, p.heading);
    vbd.setService(bus, q.d > (bus.service ? BUS.backOn : BUS.offLine));
    if (q.d > BUS.backOn || q.dot < 0.3) return;
    at.s = Math.min(r.len, q.s + half);
    bus.s = at.s;
    // (its place in service: the last stop behind it counts as served)
    const next = job.line.stops[job.line.next];
    if (next && at.s < next.s) bus.served = job.line.next ? job.line.stops[job.line.next - 1].s : -1;
    const out = job.passed(at.s);
    if (out) tell(busPassedText(out), 'next', 3500);
  }
  const tell = (text, state, ms) => { news = { text, state, until: performance.now() + ms }; };
  function showStop() {
    const line = job.line, i = line && line.next < line.stops.length ? line.next : -1;
    if (i === shown) return;
    shown = i;
    const stop = i >= 0 ? line.stops[i] : null;
    if (!stop) mark(null);
    setWaypoint(stop ? { x: stop.x, z: stop.z, name: stop.name } : null, 'bus');
    // a few people waiting along the kerb (how many, and where, by the stop's name: the same every time)
    const count = stop ? Math.min(people.length, 1 + Math.floor(hash(stop.name) * people.length)) : 0;
    people.forEach((p, k) => {
      p.visible = k < count;
      if (!p.visible) return;
      const along = -1.5 - k * 2.2 - hash(`${stop.name}${k}`) * 1.2, out = 3.1 + hash(`${k}${stop.name}`) * 0.7;
      const f = { x: stop.kerb.x + stop.dz * 3.3 + stop.dx * 4, z: stop.kerb.z - stop.dx * 3.3 + stop.dz * 4 }; // (the bus's front)
      const x = f.x + stop.dx * along - stop.dz * out, z = f.z + stop.dz * along + stop.dx * out;
      p.position.set(x, groundAt(x, z), z);
      p.rotation.set(0, Math.atan2(stop.dz, -stop.dx), 0); // (facing the roadway)
      p.updateMatrixWorld(true);
    });
  }
  function end() {
    if (!bus) return;
    bus.open = false;
    bus = doors = news = null;
    job.stop();
    showStop();
    setDriverScreen(null);
  }
  /** What there is to do now, `d` m from the next stop: a key of BUS_STATES */
  function stateOf(d) {
    if (doors) return 'open';
    if (d < BUS.near) return 'stop';
    if (news?.state === 'go') return 'go';
    return bus.service ? 'off' : 'next';
  }
  let screenIn = 0;
  function toScreen(p) {
    const line = job.line, stop = doors || line?.stops[line.next];
    if (!stop) return;
    const d = dist(p, stop), state = stateOf(d), count = line.stops.length - 1 - line.next;
    setDriverScreen({
      ref: line.ref, colour: bus.route.colour, to: line.to, state: t(BUS_STATES[state]()), tone: state === 'open' || state === 'stop' ? state : null,
      stop: stopName(stop.name), distance: doors ? '' : formatDistance(d), rest: count ? `+${count}` : t(busRestText(null, 0))
    });
  }
  return {
    get active() { return !!bus; },
    job,
    /** Every frame: `b` the bus the player drives (js/gta-takeover.js body.bus) or null; p the player */
    update(dt, b, p) {
      if (b !== bus) {
        end();
        if (!b?.route) return;
        board(b, p);
      }
      if (!bus) return;
      const ev = job.step(dt, p);
      if (ev?.type === 'doors') doors = ev.stop;
      else if (ev?.type === 'closed') doors = null;
      else if (ev?.type === 'served') {
        doors = null;
        wallet?.earn(ev.total);
        flashFrancs?.(ev.total);
        tell(busPaidText(ev), 'go', 4500);
        last = { name: ev.stop.name, x: p.x, z: p.z };
        // (the bus's own place on its line: where it drives on from once it is back in service)
        bus.s = at.s = ev.stop.s; bus.served = ev.stop.s;
        if (job.ended) turn(bus);
      } else if (!doors) follow(dt, p);
      bus.open = !!doors;
      showStop();
      // (every frame: the column is lent, js/side-income-world.js; set to the same place again it does nothing)
      const stop = job.line?.stops[job.line.next];
      if (stop) mark(stop.kerb, BUS_COLOUR);
      screenIn -= dt;
      if (screenIn <= 0) { screenIn = 0.25; toScreen(p); }
    },
    /** What the panel shows (js/side-income-world.js): { badge: { text, colour }, top, time, late, head, far, state,
     *  tone, under, target } or null */
    lines(p) {
      const line = job.line, stop = doors || line?.stops[line.next];
      if (!bus || !stop) return null;
      if (news && performance.now() > news.until) news = null;
      const d = dist(p, stop), state = stateOf(d), after = line.stops[line.next + 1];
      return {
        badge: { text: line.ref, colour: bus.route.colour }, top: busToText(line.to), time: busTimeText(job.left ?? 0), late: !(job.left > 0),
        head: stopName(stop.name), far: doors ? '' : formatDistance(d),
        state: BUS_STATES[state](), tone: state,
        under: news ? news.text : after ? busRestText(stopName(after.name), line.stops.length - 1 - line.next) : busRestText(null, 0),
        target: doors ? null : stop
      };
    },
    cancel: end
  };
}

// --- Clearing snow -----------------------------------------------------------------------------------------------------
const MAX_CELLS = Math.ceil((SNOW.maxLen * 1.25) / SNOW.cell);
const LUMPS = QUALITY.mobile ? 12 : 28;

export function createSnowWork({ group, ploughs: ploughsOf, groundAt, wallet, flashFrancs, say, setWaypoint }) {
  let job = null; // (the streets are worked out when the first plough is driven)
  const jobOf = () => (job ||= createSnowJob({ streets: snowStreets(DAVOS_DATA.roads) }));
  const snow = new THREE.MeshStandardNodeMaterial({ color: 0xf2f5fa, roughness: 0.95, metalness: 0 });
  // the strip: a low box a cell, a little longer than the cell so that the pieces close up in a bend
  const strip = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.1, SNOW.cell + 0.5).toNonIndexed(), snow, MAX_CELLS);
  strip.name = 'SideIncome snow';
  strip.count = 0;
  strip.visible = false;
  strip.frustumCulled = false;
  strip.castShadow = false;
  strip.receiveShadow = true;
  // the lumps the blade throws to the kerb
  const lumps = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.34, 0), snow, LUMPS);
  lumps.name = 'SideIncome snow lumps';
  lumps.count = LUMPS;
  lumps.visible = false;
  lumps.frustumCulled = false;
  lumps.castShadow = false;
  group.add(strip, lumps);
  const flying = Array.from({ length: LUMPS }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }));
  let nextLump = 0, alive = 0;
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e3 = new THREE.Euler(0, 0, 0, 'YXZ');
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < LUMPS; i++) lumps.setMatrixAt(i, ZERO);

  let order = null, frame = 0, target = null, summerSaid = false, earned = 0;
  /** A cell onto the road: its height, and the road's slope along it */
  function drape(i) {
    const c = order.cells[i], fx = Math.sin(c.heading), fz = Math.cos(c.heading), half = SNOW.cell / 2;
    const y = groundAt(c.x, c.z), front = groundAt(c.x + fx * half, c.z + fz * half, y), back = groundAt(c.x - fx * half, c.z - fz * half, y);
    c.y = y;
    e3.set(Math.atan2(back - front, 2 * half), c.heading, 0);
    m4.compose(v3.set(c.x, y + 0.03, c.z), q4.setFromEuler(e3), s3.set(order.width, 1, 1));
    strip.setMatrixAt(i, m4);
  }
  function lay(o) {
    order = o;
    order.width = Math.max(2.6, Math.min(4.6, (o.street.width || 5) - 0.9));
    const n = Math.min(MAX_CELLS, o.cells.length);
    for (let i = 0; i < n; i++) drape(i);
    strip.count = n;
    strip.visible = true;
    strip.instanceMatrix.needsUpdate = true;
    earned = 0;
    target = null;
  }
  function lift() {
    order = null;
    strip.count = 0;
    strip.visible = false;
    target = null;
    setWaypoint(null, 'snow');
    ploughsOf()?.setBlade(false);
  }
  function take(cells, p) {
    const rx = -Math.cos(p.heading), rz = Math.sin(p.heading); // (to the lorry's right: the kerb)
    for (const i of cells) {
      if (i < strip.count) strip.setMatrixAt(i, ZERO);
      const c = order.cells[i], l = flying[nextLump];
      nextLump = (nextLump + 1) % LUMPS;
      l.life = 0.8; l.x = c.x; l.y = (c.y ?? p.y) + 0.3; l.z = c.z;
      const push = 4 + Math.random() * 3 + Math.abs(p.speed) * 0.25;
      l.vx = rx * push + Math.sin(p.heading) * p.speed * 0.5; l.vz = rz * push + Math.cos(p.heading) * p.speed * 0.5; l.vy = 2.6 + Math.random() * 1.6;
    }
    strip.instanceMatrix.needsUpdate = true;
  }
  function fly(dt) {
    alive = 0;
    for (let i = 0; i < LUMPS; i++) {
      const l = flying[i];
      if (l.life <= 0) continue;
      l.life -= dt;
      if (l.life <= 0) { lumps.setMatrixAt(i, ZERO); continue; }
      alive++;
      l.vy -= 9.8 * dt;
      l.x += l.vx * dt; l.y += l.vy * dt; l.z += l.vz * dt;
      m4.compose(v3.set(l.x, l.y, l.z), q4.identity(), s3.setScalar(0.5 + l.life));
      lumps.setMatrixAt(i, m4);
    }
    lumps.visible = alive > 0;
    lumps.instanceMatrix.needsUpdate = true;
  }
  /** The radar leads to the nearest snow left on the street */
  function lead(p) {
    let best = null, bestD = Infinity;
    for (let i = 0; i < order.cells.length; i++) {
      if (order.cleared[i]) continue;
      const d = dist(order.cells[i], p);
      if (d < bestD) { bestD = d; best = order.cells[i]; }
    }
    if (!best || bestD < 25) { if (target) { target = null; setWaypoint(null, 'snow'); } return; }
    if (target && dist(target, best) < 30) return;
    target = { x: best.x, z: best.z, name: order.street.name };
    setWaypoint(target, 'snow');
  }
  return {
    get active() { return !!order; },
    get job() { return job; },
    /** Every frame: `inPlough` the player drives the snow plough; p the player */
    update(dt, inPlough, p) {
      frame++;
      if (alive || lumps.visible) fly(dt);
      if (!inPlough && !order) { summerSaid = false; return; }
      const winter = gameClock.season === 'winter';
      if (inPlough && !winter && !summerSaid) { summerSaid = true; say(snowSummerText(), null, 4200); }
      p.ploughing = inPlough && winter;
      const ev = jobOf().step(dt, p);
      if (ev?.type === 'order') { lay(ev.order); ploughsOf()?.setBlade(true); } else if (ev?.type === 'dropped') lift();
      else if (ev?.type === 'cleared' || ev?.type === 'done') {
        take(ev.cells, p);
        if (ev.francs) { wallet?.earn(ev.francs); flashFrancs?.(ev.francs); earned += ev.francs; }
        if (ev.type === 'done') {
          wallet?.earn(ev.bonus);
          flashFrancs?.(ev.bonus);
          say(snowDoneText(ev.order.street.name, earned + ev.bonus), snowDoneSubText(ev.bonus), 4200);
          lift();
        }
      }
      if (!order) return;
      // (the terrain under a far street sharpens as the plough comes near: the cells near it onto the road again)
      if (frame % 90 === 0) {
        for (let i = 0; i < strip.count; i++) if (!order.cleared[i] && dist(order.cells[i], p) < 160) drape(i);
        strip.instanceMatrix.needsUpdate = true;
      }
      if (frame % 45 === 0 || ev?.type === 'order') lead(p);
    },
    /** The panel's lines: { head, under, target } or null */
    lines(p) {
      if (!order) return null;
      const share = job.share;
      return {
        head: snowOrderText(order.street.name),
        under: target && !share ? snowWayText(formatDistance(dist(target, p))) : snowProgressText(share, earned),
        target
      };
    },
    /** The radar: the snow left, as dots along the street */
    draw(ctx, v) {
      if (!order) return;
      ctx.fillStyle = '#e9f4ff';
      for (let i = 0; i < order.cells.length; i += 2) {
        if (order.cleared[i]) continue;
        const x = v.toX(order.cells[i].x), y = v.toY(order.cells[i].z);
        if (Math.abs(x) > v.w * 0.5 - 2 || Math.abs(y) > v.h * 0.5 - 2) continue;
        ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
      }
    },
    cancel() { job?.cancel(); if (order) lift(); }
  };
}
