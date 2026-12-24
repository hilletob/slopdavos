import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  POST_GAME, POST_OFFICE, POST_BOXES, POST_ROUTE, POST_MISSION, POST_MISSIONS, HANDFULS, ROUND_WAY, TRAYS, biscuitThrow, createPost, letterS, makeHandful, nextBox, roundClock, sortInto, stepRound, useKey
} from '../js/missions-data-post.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { lonLatToWorld } from '../js/davos-frame.js';
import { loadI18n } from './helpers/dom-stub.mjs';
import { frameWith } from './helpers/frames.mjs';
import { mulberry32, routePoint } from '../js/missions-data-work.js';
import { playPost } from './helpers/outdoor-bots.mjs';

// (js/missions-data-post.js is three.js-free: the boxes, the desk, the dog and a bot over the round)

const DT = 1 / 20;
const frame = frameWith({ mode: 'car', dt: DT });
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const segDist = (px, pz, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L)) : 0;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
};
const routeDist = (x, z) => { let d = Infinity; for (let i = 2; i < POST_ROUTE.length; i += 2) d = Math.min(d, segDist(x, z, POST_ROUTE[i - 2], POST_ROUTE[i - 1], POST_ROUTE[i], POST_ROUTE[i + 1])); return d; };
const DRIVE = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'living_street']);

test('the postman: one mission, all year at midday, in the yellow van, its features and its pin', () => {
  assert.deepEqual(POST_MISSIONS.map((m) => m.id), ['post-boxes']);
  assert.ok(MISSIONS.includes(POST_MISSION));
  assert.equal(getMission('post-boxes'), POST_MISSION);
  assert.equal(POST_MISSION.season, null);
  assert.equal(POST_MISSION.time, 'midday');
  assert.equal(POST_MISSION.mode, 'car');
  assert.deepEqual(POST_MISSION.features, ['workVehicle', 'postRound']);
  assert.equal(POST_MISSION.vehicle, 'postVan');
  const rt = readFileSync(new URL('../js/missions-post.js', import.meta.url), 'utf8');
  assert.match(rt, /VEHICLES\.postVan = buildPostVan/);
  assert.match(rt, /POST_FEATURES = \{ postRound \}/);
  assert.match(readFileSync(new URL('../js/missions-world.js', import.meta.url), 'utf8'), /case 'postbox'/);
  assert.match(readFileSync(new URL('../js/missions.js', import.meta.url), 'utf8'), /Object\.assign\(FEATURES, POST_FEATURES\)/);
  assert.equal(POST_MISSION.rules, 2); assert.equal(POST_MISSION.board, 'post-boxes-2'); assert.ok(POST_MISSION.scoreMode);
  const s = POST_MISSION.start;
  assert.ok(Number.isFinite(s.x) && Number.isFinite(s.z) && Number.isFinite(s.heading));
  const state = POST_MISSION.createState();
  for (const o of POST_MISSION.objectives) {
    const v = o.check(frame({ x: s.x, z: s.z, heading: s.heading }), state);
    assert.equal(typeof v.done, 'boolean');
    assert.equal(typeof v.text, 'string');
    assert.equal(v.done, false);
  }
  assert.equal(POST_MISSION.summary(state).length, 2);
});

test('eight real post boxes (OSM), on the pavement by their streets, none in a house, each in reach of the round', () => {
  assert.equal(POST_BOXES.length, 8);
  assert.equal(new Set(POST_BOXES.map((b) => b.id)).size, 8);
  for (const b of POST_BOXES) {
    assert.match(b.id, /^n\d+$/);
    assert.ok(b.letters >= 30 && b.letters <= 200, b.where);
    assert.match(b.times, /^Mo–Fr \d\d:\d\d/);
    assert.ok(Number.isFinite(b.yaw));
    // in no building of the map (the wall-mounted ones stand on a pillar in front of their wall)
    assert.ok(!DAVOS_DATA.buildings.some((h) => Math.abs(h.ring[0] - b.x) < 200 && Math.abs(h.ring[1] - b.z) < 200 && inRing(h.ring, b.x, b.z)), b.where);
    // off the carriageway of every road, yet within the postman's reach of the van on the round
    for (const r of DAVOS_DATA.roads) {
      if (!DRIVE.has(r.kind) || r.tunnel || r.bridge) continue;
      for (let i = 2; i < r.pts.length; i += 2) assert.ok(segDist(b.x, b.z, r.pts[i - 2], r.pts[i - 1], r.pts[i], r.pts[i + 1]) >= r.width / 2 + 0.3, `${b.where} on ${r.name || r.id}`);
    }
    assert.ok(routeDist(b.x, b.z) <= POST_GAME.reach - 1.5, `${b.where} ${routeDist(b.x, b.z).toFixed(1)}`);
    // the front towards the round: the route lies ahead of the box, not behind it
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    assert.ok(routeDist(b.x + fx * 3, b.z + fz * 3) < routeDist(b.x - fx * 3, b.z - fz * 3), `${b.where} faces away`);
  }
  // the post office: OSM's node at the Talstrasse 5, the yard by it on the round's end
  const po = lonLatToWorld(9.8205711, 46.7920821); // (OSM n13893141571)
  assert.ok(Math.hypot(POST_OFFICE.x - po.x, POST_OFFICE.z - po.z) < 15);
  // two boxes by their OSM nodes (n13528933580 on the Dischmastrasse, n2134212916 at the post office)
  for (const [i, lon, lat] of [[0, 9.8418425, 46.8022459], [7, 9.8205988, 46.7920496]]) {
    const p = lonLatToWorld(lon, lat);
    assert.ok(Math.hypot(POST_BOXES[i].x - p.x, POST_BOXES[i].z - p.z) < 1, POST_BOXES[i].where);
  }
  assert.ok(Math.hypot(POST_ROUTE.at(-2) - POST_OFFICE.x, POST_ROUTE.at(-1) - POST_OFFICE.z) < POST_OFFICE.r);
  // the start on the Dischmastrasse, facing down it towards the first box
  const s = POST_MISSION.start;
  assert.ok(Math.hypot(s.x - POST_ROUTE[0], s.z - POST_ROUTE[1]) < 0.01);
  const dischma = DAVOS_DATA.roads.filter((r) => r.name === 'Dischmastrasse');
  assert.ok(dischma.some((r) => { for (let i = 2; i < r.pts.length; i += 2) if (segDist(s.x, s.z, r.pts[i - 2], r.pts[i - 1], r.pts[i], r.pts[i + 1]) < r.width / 2) return true; return false; }));
  const b0 = POST_BOXES[0];
  assert.ok(Math.abs(Math.atan2(b0.x - s.x, b0.z - s.z) - s.heading) < 0.1);
});

const at = (g, i, off = 0) => { const b = g.boxes[i], h = b.yaw + Math.PI / 2; return { x: b.x + Math.sin(b.yaw) * 4 - Math.sin(h) * (POST_GAME.door + off), z: b.z + Math.cos(b.yaw) * 4 - Math.cos(h) * (POST_GAME.door + off), heading: h, speed: 0, vx: 0, vz: 0 }; };
const run = (g, van, s) => { for (let t = 0; t < s; t += 1 / 30) stepRound(g, van, 1 / 30); };

test('the letters: every place in the tray of its postcode, more by hand and more neighbours later on', () => {
  const DAVOS = /^(7260|7265|7270|7272|7276|7277|7278|7494) Davos /, PLZ = /^\d{4} /;
  let hand = [0, 0], n = 0;
  for (let seed = 1; seed < 40; seed++) {
    const rnd = mulberry32(seed);
    HANDFULS.forEach((count, i) => {
      const list = makeHandful(rnd, i); assert.equal(list.length, count);
      for (const l of list) {
        n++; if (l.hand) hand[i < 3 ? 0 : 1]++;
        if (l.tray === 'davos') assert.ok(DAVOS.test(l.place) || (i > 3 && /GR$|^Davos/.test(l.place)), l.place);
        else if (l.tray === 'swiss') assert.ok(PLZ.test(l.place) && !DAVOS.test(l.place), l.place);
        else if (l.tray === 'abroad') assert.ok(!PLZ.test(l.place), l.place); else assert.equal(l.kind, 'wish');
      }
    });
  }
  assert.ok(hand[0] === 0 && hand[1] > n * 0.2); assert.ok(letterS(0) > letterS(7) && letterS(7) > 1.2);
});

test('the stop: rated once by how far the door is from the box; the desk opens only while the van stands', () => {
  for (const [off, grade] of [[0, 2], [1.5, 1], [3.5, 0]]) { const g = createPost(1); run(g, at(g, 2, off), 0.5); useKey(g, true); assert.equal(g.boxes[2].rated.grade, grade, `${off} m`); assert.equal(g.events.filter((e) => e.kind === 'stop').length, 1); }
  const g = createPost(1), van = { ...at(g, 2), speed: 6 }; run(g, van, 0.2); useKey(g, true); assert.equal(g.sort, null);
  van.speed = 0; run(g, van, 0.2); useKey(g, true); assert.ok(g.sort); van.speed = 3; run(g, van, 0.1); assert.equal(g.sort, null, 'driven off'); assert.ok(!g.boxes[2].done);
});

test('sorting: right ones pay and climb, a wrong one drops the multiplier, one waited for too long goes unsorted, the last shuts the box', () => {
  const g = createPost(5), van = at(g, 2), b = g.boxes[2]; run(g, van, 0.2); useKey(g, true); run(g, van, 0.6);
  const right = () => TRAYS.indexOf(b.hand[g.sort.i].tray), start = g.points;
  sortInto(g, right()); assert.ok(g.points > start && g.sorted === 1); run(g, van, 0.5);
  g.streak.level = 3; sortInto(g, (right() + 1) % 3); assert.equal(g.wrong, 1); assert.equal(g.streak.level, 1); run(g, van, 1.2);
  run(g, van, letterS(2) + 0.1); assert.equal(g.missed, 1);
  for (let i = 0; i < 40 && g.sort; i++) { if (g.sort.fly <= 0 && g.sort.hold <= 0) sortInto(g, right()); run(g, van, 0.2); }
  assert.ok(b.done && g.emptied === 1); assert.equal(g.sorted + g.wrong + g.missed, HANDFULS[2]);
});

test('the dog: a biscuit far enough off frees the box, a short one does not, patience does as well', () => {
  const D = POST_GAME.dog, near = (hold) => { const g = createPost(2), van = at(g, D.box); run(g, van, 0.1); useKey(g, true); assert.equal(g.sort, null, 'it is guarded'); run(g, van, hold); useKey(g, false); run(g, van, 1); return g; };
  const power = ((D.near[0] + D.near[1]) / 2 - 1.5) / (D.longest - 1.5); assert.ok(biscuitThrow(power) > D.near[0]);
  const good = near(power * D.chargeS); assert.equal(good.dog.state, 'eats'); useKey(good, true); assert.ok(good.sort);
  assert.equal(near(0.1).dog.state, 'guards');
  const wait = createPost(2); run(wait, at(wait, D.box), D.waitS + 1); assert.equal(wait.dog.state, 'friends');
});

test('the late letters: whoever stops for them gets one more; the clock runs to the noon dispatch', () => {
  const g = createPost(3), q = g.people[0], p = routePoint(ROUND_WAY, q.at - 3, 0), van = { x: p.x, z: p.z, heading: p.heading, speed: 0, vx: 0, vz: 0 };
  g.s = q.at - 10; run(g, van, 7); assert.equal(q.state, 'glad'); assert.equal(g.late, 1); assert.ok(g.points >= POST_GAME.late);
  assert.equal(roundClock(0), '11:22'); assert.equal(roundClock(POST_GAME.limitS), '12:00');
  g.t = POST_GAME.limitS + 1; assert.ok(POST_MISSION.objectives[0].check(frame(), { game: g }).fail); assert.equal(nextBox(g).i, 0);
});

test('a bot over the whole round: gold with a sure hand, less for an unsure one, all eight emptied', () => {
  const mean = (skill) => { let s = 0; for (let i = 1; i <= 6; i++) { const r = playPost(i * 17, skill); if (skill > 0.4) assert.equal(r.g.emptied, 8); s += r.score; } return s / 6; };
  const best = mean(1), mid = mean(0.5), m = POST_MISSION.medals;
  assert.equal(medalFor(best, m, true), 'gold', `${best}`); assert.ok(['silver', 'bronze'].includes(medalFor(mid, m, true)), `${mid}`); assert.ok(best < 12500 * 0.85, 'under the board\'s limit');
});

test('the postman\'s texts in German', async () => {
  const { setLanguage, t } = await loadI18n(); setLanguage('de');
  const M = POST_MISSION, g = createPost(1);
  for (const s of [M.title, M.intro, M.finish, ...M.objectives.map((o) => o.title), 'Back into the van', 'Stand still while the trays go in', 'Open the box: Space', 'Post van', 'Wait!']) assert.notEqual(t(s), s, s);
  const b = POST_BOXES[0]; assert.equal(t(M.objectives[0].check(frame({ x: b.x - 340, z: b.z }), { game: g }).text), '0 von 8 Kästen · nächster 340 m');
  setLanguage('en');
});
