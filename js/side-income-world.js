import { tally } from './play-stats.js';
import * as THREE from 'three/webgpu';
import { sin, time, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SHOPS_DATA } from './shops-data.js';
import { DAVOS_DATA } from './davos-geodata.js';
import { NAMES } from './names-data.js';
import { nearestDrivingPoint, waterAt } from './city-config.js';
import { createTargetMarker, drapeRing } from './missions-props.js';
import { relativeBearing, formatDistance } from './missions-data.js';
import { gameClock } from './game-clock.js';
import { stationOpen } from './homebase.js';
import { QUALITY } from './quality.js';
import { el } from './dom.js';
import { place } from './hud-kit.js';
import {
  TAXI, FINDS, isTaxi, onDutyText, onDutySubText, createTaxi, createFindsStore, crystalSites, siteGrid,
  hailText, hailSubText, fareToText, fareSubText, dropText, paidText, fareLostText, hailGoneText, crystalText
} from './side-income.js';
import { createBusWork, createSnowWork } from './side-income-jobs.js';
import { createStopPeople } from './stop-people.js';
import { sidewalkRise } from './terrain.js';

// js/side-income-world.js
// The open world's money in the valley (js/side-income.js has the rules): the taxi and the finds. Nothing of it is a
// mission: it is there while the player roams, and steps aside as soon as a mission runs.
//
// The taxi: with the player in a taxi taken from the road (js/side-income.js isTaxi; no other car) someone
// stands waving at the roadside ahead now and then, under a column of taxi-yellow light. Stopped beside them they get
// in; a panel under the toolbar then names the place, with an arrow and the distance, the radar draws the way (the
// map's waypoint, given back afterwards), and the same column stands at the place. Stopped there, the fare and the tip
// go into the wallet (js/economy.js).
//
// The line bus and the snow plough: js/side-income-jobs.js, stepped here; their lines go into the same panel. The bus
// fills it more: the line's number on its colour and where it goes, the time left; the next stop and how far it is; what to
// do now (its next stop, pull in, doors open, drive on) and the stop after.
//
// The finds: rock crystals by the named summits and passes. One instanced mesh, drawn for the few near the player;
// the radar shows those in its view (the full map does not: they are there to be found). On foot, walking over one
// picks it up.

const TAXI_COLOUR = 0xffc21a;
const TAXI_PLACES = new Set(['hotel', 'guest_house', 'hostel', 'restaurant', 'museum', 'cinema', 'supermarket', 'bar', 'pub', 'mall']);
const MAX_CRYSTALS = QUALITY.mobile ? 6 : 12;
const ARROW = 'M12 2 L19 20 L12 16 L5 20 Z';

// A geometry with one colour, written out flat (no index: js/gpu-memory.js flattenDraws would copy an indexed one)
function painted(geometry, hex) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const c = new THREE.Color(hex), n = g.attributes.position.count, colours = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colours.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  g.deleteAttribute('uv');
  return g;
}

// A rock crystal: a few six-sided columns with pointed tips, leaning apart
function crystalGeometry() {
  const column = (r, h, x, z, tiltX, tiltZ, hex) => {
    const g = mergeGeometries([
      painted(new THREE.CylinderGeometry(r, r * 1.08, h, 6).translate(0, h / 2, 0), hex),
      painted(new THREE.ConeGeometry(r, r * 1.5, 6).translate(0, h + r * 0.75, 0), hex)
    ]);
    return g.rotateX(tiltX).rotateZ(tiltZ).translate(x, 0, z);
  };
  return mergeGeometries([
    column(0.17, 0.85, 0, 0, 0.05, -0.04, 0xd9f1ff),
    column(0.12, 0.55, 0.2, 0.06, 0.1, -0.5, 0xbfe6ff),
    column(0.1, 0.48, -0.19, 0.05, -0.08, 0.55, 0xeaf8ff),
    column(0.09, 0.4, 0.03, -0.2, -0.55, 0.05, 0xc9ecff),
    column(0.08, 0.34, -0.02, 0.2, 0.6, -0.05, 0xdff4ff)
  ]);
}

export function buildSideIncome({ scene, controllerManager: cm, missions = null, mapSystem = null, gta = null, vbd = null, wallet = null, flashFrancs = null, guests = null }) {
  const group = new THREE.Group();
  group.name = 'SideIncome';
  scene.add(group);
  const groundAt = (x, z, nearY) => cm.getGroundHeight(x, z, 'person', nearY);
  const roadAt = (x, z) => {
    const q = nearestDrivingPoint(x, z);
    return q && !q.road.tunnel && !q.road.bridge ? q : null;
  };

  // --- The finds ---------------------------------------------------------------------------------------------------------
  const finds = createFindsStore(globalThis.localStorage);
  const KIND = Object.fromEntries(NAMES.kinds.map((k, i) => [k, i]));
  // (the summits the maps name, and the passes)
  const tops = NAMES.names.filter(([, , , , kind, rank]) => (kind === KIND.peak && rank <= 1) || kind === KIND.pass)
    .map(([name, x, z, h]) => ({ name, x, z, h }));
  const crystals = siteGrid(crystalSites(tops), 512);
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.25, metalness: 0 });
  // (a slow glow of their own colour: seen at dusk and in a shadow too)
  material.emissiveNode = vertexColor().rgb.mul(sin(time.mul(2.6)).mul(0.18).add(0.42));
  const instanced = (geometry, count, name) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = name;
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false; // (a handful, spread about the player)
    mesh.castShadow = false;
    group.add(mesh);
    return mesh;
  };
  const layers = [
    { kind: 'crystal', grid: crystals, mesh: instanced(crystalGeometry(), MAX_CRYSTALS, 'SideIncome crystals'), max: MAX_CRYSTALS, scale: 1.25, shown: [] }
  ];
  const near = [], m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  /** The sites near (x, z) that lie there today into their meshes (the nearest first, as many as a mesh holds) */
  function showFinds(x, z, y) {
    const day = gameClock.day;
    for (const layer of layers) {
      layer.grid.near(x, z, FINDS[layer.kind].show, near);
      const list = layer.shown;
      list.length = 0;
      for (const site of near) if (finds.there(site, day)) list.push(site);
      list.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
      if (list.length > layer.max) list.length = layer.max;
      for (let i = 0; i < list.length; i++) {
        const site = list[i];
        site.y = groundAt(site.x, site.z, Math.hypot(site.x - x, site.z - z) < 40 ? y : undefined);
        q4.setFromAxisAngle(up, ((site.x * 7 + site.z * 13) % 6.283));
        m4.compose(v3.set(site.x, site.y, site.z), q4, s3.setScalar(layer.scale));
        layer.mesh.setMatrixAt(i, m4);
      }
      layer.mesh.count = list.length;
      layer.mesh.visible = list.length > 0;
      layer.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  function hideFinds() {
    for (const layer of layers) { layer.shown.length = 0; layer.mesh.count = 0; layer.mesh.visible = false; }
  }
  /** On foot: the find the player stands on is picked up */
  function pickUp(p) {
    for (const layer of layers) {
      const reach = FINDS[layer.kind].reach;
      for (const site of layer.shown) {
        if (Math.hypot(site.x - p.x, site.z - p.z) > reach || Math.abs((site.y ?? p.y) - p.y) > 2.5) continue;
        finds.take(site, gameClock.day);
        wallet?.earn(site.francs);
        tally('crystal');
        flashFrancs?.(site.francs);
        say(crystalText(site.name, site.francs), null, 2600);
        return true;
      }
    }
    return false;
  }

  // --- The taxi ----------------------------------------------------------------------------------------------------------
  const places = [
    ...SHOPS_DATA.filter((s) => TAXI_PLACES.has(s.kind) && s.name).map((s) => ({ name: s.name, x: s.x, z: s.z })),
    ...(DAVOS_DATA.stations || []).filter((s) => s.name).map((s) => ({ name: `Bahnhof ${s.name}`, x: s.x, z: s.z, station: s.name }))
  ];
  /** Where someone can stand waving: at the kerb on the driver's side of a road ahead of the car, or null */
  function hailSpot(p) {
    const fx = Math.sin(p.heading), fz = Math.cos(p.heading);
    for (let i = 0; i < 3; i++) {
      const ahead = TAXI.hailMin + Math.random() * (TAXI.hailMax - TAXI.hailMin), aside = (Math.random() - 0.5) * 50;
      const q = roadAt(p.x + fx * ahead + fz * aside, p.z + fz * ahead - fx * aside);
      if (!q) continue;
      // (the road's direction as the car drives it, and the kerb to its right)
      let hx = Math.sin(q.heading), hz = Math.cos(q.heading);
      if (hx * fx + hz * fz < 0) { hx = -hx; hz = -hz; }
      const out = (q.road.w || 5) / 2 + 1.2;
      const x = q.x - hz * out, z = q.z + hx * out;
      if (Math.hypot(x - p.x, z - p.z) < 45 || waterAt(x, z) || cm.insideBuilding(x, z, groundAt(x, z))) continue;
      return { x, z, yaw: Math.atan2(hz, -hx) }; // (facing the roadway)
    }
    return null;
  }
  const taxi = createTaxi({
    places, hailSpot,
    open: (place) => !place.station || stationOpen(place.station, gameClock.total),
    snap: (place) => { const q = roadAt(place.x, place.z); return q && Math.hypot(q.x - place.x, q.z - place.z) < 70 ? q : null; }
  });

  // Who waits at the bus stops and waves for the taxi (js/stop-people.js). Room to stand: beside the road (1), on the
  // sidewalk (2), clear of the walls, the posts and the benches
  const people = createStopPeople({
    group, groundAt, guests, winter: () => gameClock.season === 'winter',
    fit(x, z, way = null) {
      if (waterAt(x, z) || !cm.isSpotClear('person', x, z)) return 0;
      // (no wall, no bank between them and the bus)
      if (way && [0.25, 0.5, 0.75].some((k) => !cm.isSpotClear('person', x + (way.x - x) * k, z + (way.z - z) * k))) return 0;
      if (way && Math.abs(groundAt(way.x, way.z) - groundAt(x, z)) > 0.55) return 0;
      const q = nearestDrivingPoint(x, z);
      if (q && Math.hypot(q.x - x, q.z - z) < (q.road.w || 5) / 2 + 0.25) return 0;
      // (under a tree only where there is no other place: its boughs hang low)
      if (cm.dynamicColliders({ type: 'snowcat' }, x, z, 2.6).some((c) => c.tree)) return 0.5;
      return sidewalkRise(x, z) > 0 ? 2 : 1;
    }
  });
  if (gta?.takeover) gta.takeover.driverOut = (x, z, dx, dz) => !missions?.run && people.flee(x, z, dx, dz);
  const marker = createTargetMarker();
  marker.userData.colour.value.setHex(TAXI_COLOUR);
  group.add(marker);
  let markerAt = null;
  function mark(spot, colour = TAXI_COLOUR) {
    if (!spot) { marker.visible = false; markerAt = null; return; }
    if (markerAt === spot && marker.visible) return;
    marker.userData.colour.value.setHex(colour);
    const y = groundAt(spot.x, spot.z);
    marker.position.set(spot.x, y, spot.z);
    drapeRing(marker.userData.ring, spot.x, y, spot.z, 1, 0.35);
    marker.updateMatrixWorld(true); // (the scene does not update world matrices by itself, js/main.js)
    marker.visible = true;
    markerAt = spot;
  }

  // The map's waypoint while a passenger rides: the radar draws the way to it; the player's own comes back afterwards
  // (one at a time: the taxi's place, the bus's next stop or the snow left; `tag` says whose it is)
  const JOB_TAGS = new Set(['taxi', 'bus', 'snow']);
  let ownWaypoint = null, jobWaypoint = null;
  function setWaypoint(to, tag = 'taxi') {
    if (!mapSystem) return;
    if (to) {
      if (!jobWaypoint) ownWaypoint = JOB_TAGS.has(mapSystem.waypoint?.mission) ? null : mapSystem.waypoint;
      jobWaypoint = { x: to.x, z: to.z, name: to.name, mission: tag };
      mapSystem.waypoint = jobWaypoint;
    } else if (jobWaypoint && jobWaypoint.mission === tag) {
      if (mapSystem.waypoint === jobWaypoint) mapSystem.waypoint = ownWaypoint;
      ownWaypoint = jobWaypoint = null;
    }
  }

  // --- The panel under the toolbar: the hail, the ride, what came in ---------------------------------------------------------
  const panel = place('top', el('div', 'panel side-job'), 'job'); // (js/hud-kit.js)
  panel.hidden = true;
  const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  arrow.setAttribute('viewBox', '0 0 24 24');
  arrow.setAttribute('class', 'side-job-arrow');
  const arrowPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  arrowPath.setAttribute('d', ARROW);
  arrow.append(arrowPath);
  const words = el('div', 'side-job-words');
  const title = el('strong', 'side-job-title'), sub = el('span', 'side-job-sub');
  // (the line bus: the number and the way over the title, the distance beside it, what to do before the line under it)
  const lineRow = el('div', 'side-job-line'), badge = el('span', 'side-job-badge'), way = el('span', 'side-job-way'), clock = el('span', 'side-job-time');
  const far = el('span', 'side-job-far'), state = el('span', 'side-job-state');
  const headRow = el('div', 'side-job-row'), underRow = el('div', 'side-job-row');
  lineRow.append(badge, way, clock);
  headRow.append(title, far);
  underRow.append(state, sub);
  words.append(lineRow, headRow, underRow);
  panel.append(arrow, words);
  // (written only when it changes: the page's observers, js/i18n.js among them, hear every write)
  const write = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  const hide = (node, h) => { if (node.hidden !== h) node.hidden = h; };
  let note = null, noteUntil = 0;
  /** A line for a moment (a find, a fare paid); the ride's own lines come back after it */
  function say(text, under = null, ms = 3200) { note = { text, under }; noteUntil = performance.now() + ms; }
  function render(p) {
    const now = performance.now();
    if (note && now > noteUntil) note = null;
    let head = null, under = null, target = null;
    const work = note ? null : busWork.lines(p) || snowWork.lines(p);
    if (note) { head = note.text; under = note.under; } else if (work) { head = work.head; under = work.under; target = work.target; } else if (taxi.state === 'hail' && p.driving) {
      head = hailText();
      under = hailSubText(Math.hypot(taxi.hail.x - p.x, taxi.hail.z - p.z));
      target = taxi.hail;
    } else if (taxi.state === 'fare') {
      const to = taxi.fare.to, d = Math.hypot(to.x - p.x, to.z - p.z);
      head = fareToText(to.name);
      under = d < TAXI.dropRadius ? dropText() : fareSubText(formatDistance(d), taxi.fare.francs);
      target = to;
    }
    hide(panel, !head || !!mapSystem?.isFullMapOpen);
    if (!head) return;
    write(title, head);
    write(sub, under || '');
    hide(sub, !under);
    const line = work?.badge ? work : null;
    if (panel.classList.contains('is-line') !== !!line) panel.classList.toggle('is-line', !!line);
    hide(lineRow, !line);
    hide(far, !line?.far);
    hide(state, !line);
    if (line) {
      write(badge, line.badge.text);
      if (badge.dataset.colour !== line.badge.colour) {
        badge.dataset.colour = line.badge.colour;
        badge.style.background = line.badge.colour;
        badge.style.color = line.badge.colour.toUpperCase() === '#FFFFFF' ? '#14161a' : '#fff';
      }
      write(way, line.top);
      write(clock, line.time);
      write(far, line.far);
      write(state, line.state);
      if (state.dataset.tone !== line.tone) state.dataset.tone = line.tone;
      if (clock.dataset.late !== String(line.late)) clock.dataset.late = String(line.late);
    }
    const showArrow = !!target, display = showArrow || line ? '' : 'none', seen = showArrow ? '' : 'hidden';
    if (arrow.style.display !== display) arrow.style.display = display;
    if (arrow.style.visibility !== seen) arrow.style.visibility = seen; // (at a stop of the line its place is kept)
    if (showArrow) arrow.style.transform = `rotate(${(-relativeBearing(p.x, p.z, p.heading, target.x, target.z) * 180) / Math.PI}deg)`;
  }

  // --- The line bus and the snow plough (js/side-income-jobs.js) -------------------------------------------------------------
  const busWork = createBusWork({ vbd, people, wallet, flashFrancs, say, mark, setWaypoint });
  const snowWork = createSnowWork({ group, ploughs: () => gta?.takeover?.ploughs, groundAt, wallet, flashFrancs, say, setWaypoint });

  // --- The radar: the finds in its view, the passenger waving ---------------------------------------------------------------
  const overlay = {
    draw(ctx, v, isMinimap) {
      if (!isMinimap || missions?.run) return;
      ctx.save();
      const inView = (x, y, r) => Math.abs(x) < v.w * 0.5 - r && Math.abs(y) < v.h * 0.5 - r;
      for (const layer of layers) {
        const crystal = layer.kind === 'crystal', r = crystal ? 4 : 2.2;
        for (const site of layer.shown) {
          const x = v.toX(site.x), y = v.toY(site.z);
          if (!inView(x, y, r)) continue;
          ctx.fillStyle = 'rgba(8, 12, 20, 0.85)';
          ctx.beginPath();
          if (crystal) { ctx.moveTo(x, y - r - 1.5); ctx.lineTo(x + r + 1, y); ctx.lineTo(x, y + r + 1.5); ctx.lineTo(x - r - 1, y); } else ctx.arc(x, y, r + 1.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = crystal ? '#bfe9ff' : '#e9ecf1';
          ctx.beginPath();
          if (crystal) { ctx.moveTo(x, y - r); ctx.lineTo(x + r - 0.5, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r + 0.5, y); } else ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      snowWork.draw(ctx, v);
      if (taxi.state === 'hail') {
        const x = v.toX(taxi.hail.x), y = v.toY(taxi.hail.z);
        if (inView(x, y, 6)) {
          ctx.fillStyle = 'rgba(8, 12, 20, 0.85)';
          ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffc21a';
          ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#151515';
          ctx.font = '800 7px Inter, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('T', x, y + 0.5);
        }
      }
      ctx.restore();
    }
  };
  if (mapSystem) (mapSystem.overlays ||= []).push(overlay);

  // --- Every frame -------------------------------------------------------------------------------------------------------
  let frame = 0, paused = false;
  const wheels = {}; // (the bus or the taxi, for js/stop-people.js)
  const player = { x: 0, z: 0, y: 0, speed: 0, heading: 0, driving: false, ploughing: false };
  function update(dt) {
    frame++;
    // (a mission is on: nothing of this beside it; a ride under way ends without a word)
    if (missions?.run) {
      if (!paused) {
        paused = true;
        taxi.cancel();
        busWork.cancel();
        snowWork.cancel();
        setWaypoint(null);
        people.clear();
        mark(null);
        hideFinds();
        note = null;
        hide(panel, true);
      }
      return;
    }
    paused = false;
    const ent = cm.getActiveEntity();
    if (!ent) return;
    const body = gta?.takeover?.body;
    player.x = ent.position.x; player.z = ent.position.z; player.y = ent.position.y;
    player.heading = ent.heading || 0;
    player.speed = ent.speed || 0;
    const inCar = cm.activeMode === 'car';
    const wasTaxi = player.driving;
    player.driving = inCar && isTaxi(body);
    if (player.driving && !wasTaxi && taxi.state === 'idle') say(onDutyText(), onDutySubText(), 4200);
    // (out of the taxi and into another car: whoever was waving is not waiting for that one)
    if (inCar && !player.driving && taxi.state === 'hail') { taxi.cancel(); people.unhail(); mark(null); }

    if (frame % 20 === 1) showFinds(player.x, player.z, player.y);
    if (cm.activeMode === 'person' && pickUp(player)) showFinds(player.x, player.z, player.y);

    const atWork = inCar && (body?.kind === 'bus' || body?.kind === 'plough');
    // (at the wheel of the bus or the plough nobody hails a taxi: whoever was waving is gone)
    if (atWork && taxi.state !== 'idle') { taxi.cancel(); people.unhail(); mark(null); setWaypoint(null); }
    busWork.update(dt, inCar && body?.kind === 'bus' && vbd?.pointAt ? body.bus : null, player);
    snowWork.update(dt, inCar && body?.kind === 'plough', player);

    const event = atWork ? null : taxi.step(dt, player);
    if (event) {
      const size = gta?.takeover?.footprint?.(), taxiCar = { x: player.x, z: player.z, yaw: player.heading, halfW: size?.halfW ?? 0.95, halfL: size?.halfL ?? 2.3 };
      if (event.type === 'hail') { people.hail(event.hail); mark(event.hail); } else if (event.type === 'pickup') {
        people.enter(taxiCar);
        mark(event.fare.to);
        setWaypoint(event.fare.to);
      } else {
        people.unhail();
        mark(null);
        setWaypoint(null);
        if (event.type === 'paid' || event.type === 'left') people.leave(taxiCar);
        if (event.type === 'paid') {
          wallet?.earn(event.total);
          tally('taxi');
          flashFrancs?.(event.total);
          say(paidText(event.total, event.tip));
        } else if (event.type === 'left') say(fareLostText());
        else if (player.driving) say(hailGoneText(), null, 2200);
      }
    }
    const work = inCar && body?.kind === 'bus', size = player.driving ? gta.takeover.footprint?.() : null;
    if (work || player.driving) Object.assign(wheels, { x: player.x, z: player.z, y: player.y, yaw: player.heading, speed: player.speed, bus: work, half: work ? busWork.half : size?.halfL ?? 2.3, halfW: work ? 1.3 : size?.halfW ?? 0.95 });
    people.update(dt, work || player.driving ? wheels : null, player.x, player.z);
    render(player);
  }

  return {
    update, taxi, finds, bus: busWork, snow: snowWork, people,
    /** A line in the panel for a moment (js/homebase-world.js: the WEF's rent) */
    say,
    /** (test hooks) the sites: every crystal */
    sites: { crystals, layers },
    get player() { return player; }
  };
}
