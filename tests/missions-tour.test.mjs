import assert from 'node:assert/strict';
import test from 'node:test';
import { BREATH, createBreath, stepBreath } from '../js/missions-data-tour.js';
import {
  HIKE, SCHWARZHORN_MISSION, JOERISEEN_MISSION, SCHWARZHORN_CUTS, STONES, DAWN, createHike, stepHike, stepPace, pointAt, lineLengths, cutNear, createStones, stepStones, createWildlife, stepWildlife, undisturbed
} from '../js/missions-data-hike.js';
import {
  SPLIT, SPLITBOARD_MISSION, ASCENT_ROUTE, DESCENT_ROUTE, TALK, says, createSkinner, stepSkinner, skinBot, poleRadius, createTrail, addToTrail, trailEnd, createPartner, stepPartner, createTurns, changeTurns, stepTurns, joinTrail, inHisTrack, stepGust, slopeAt, createRisk, stepRisk, lineOffset, lineAlong
} from '../js/missions-data-splitboard.js';
import { updateCheckpoints, lineLength } from '../js/missions-data-snow.js';
import { medalFor } from '../js/missions-progress.js';
import { groundHeight } from '../js/terrain.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { loadI18n } from './helpers/dom-stub.mjs';

// The tours on foot (js/missions-data-tour.js: the breath; the hikes, the splitboard tour), walked by bots on the real terrain
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

test('the breath: a push spends it, a steady pace brings it back, standing quicker; out of it you go slowly', () => {
  const b = createBreath(), run = (s, at) => { for (let t = 0; t < s; t += 1 / 60) stepBreath(b, at, 1 / 60); return b; };
  assert.ok(run(3, { push: true }).pace > 1.35 && b.left < 0.75 && b.pushing);
  const back = (at) => { b.left = 0.1; run(2.5, at); return b.left - 0.1; };
  const walking = back({}), climbing = back({ grade: 0.5 }), standing = back({ moving: false });
  assert.ok(walking > 0.1 && Math.abs(b.pace - 1) < 0.01);
  assert.ok(climbing < walking && standing > 2 * walking, `${climbing} ${walking} ${standing}`);
  run(30, { push: true, grade: 0.4 });
  assert.ok(b.spent > 5, 'held for ever it runs out');
  const c = createBreath(); c.left = 0.01;
  for (let i = 0; i < 40; i++) stepBreath(c, { push: true }, 1 / 60);
  assert.ok(c.winded && c.pace < 1);
  for (let i = 0; i < 60 * 8; i++) stepBreath(c, {}, 1 / 60);
  assert.ok(!c.winded && c.left >= BREATH.again);
});

/** A walker as js/controllers.js moves one (8.2 m/s, slower uphill, 2.6 rad/s), at the hike's pace */
function hikeBot(m, { push = () => false, cuts = false } = {}) {
  const st = m.createState(), h = st.hike, dt = 1 / 30, end = h.route.at(-1);
  let { x, z, heading } = m.start, v = 0, climb = 1;
  while (h.time < 1500 && Math.hypot(x - end[0], z - end[1]) > 4) {
    let to = pointAt(h.route, h.lengths, h.furthest + 5);
    if (cuts) for (const c of h.cuts) if (h.furthest >= c.from - 1 && h.furthest < c.to - 1) to = c.b;
    const d = wrap(Math.atan2(to.x - x, to.z - z) - heading);
    heading += Math.max(-2.6 * dt, Math.min(2.6 * dt, d));
    const s = Math.sin(heading), c = Math.cos(heading), e = 1.2;
    const gx = (groundHeight(x + e, z) - groundHeight(x - e, z)) / (2 * e), gz = (groundHeight(x, z + e) - groundHeight(x, z - e)) / (2 * e), grade = gx * s + gz * c;
    const pace = stepPace(h, { push: push(h), moving: true, grade, slope: Math.atan(Math.hypot(gx, gz)) }, dt);
    climb += ((grade > 0 ? Math.max(0.4, 1 - 0.9 * grade) : 1) - climb) * (1 - Math.exp(-dt / 0.3));
    v = pace === 0 ? 0 : v + Math.max(-12 * dt, Math.min(5.5 * dt, 8.2 * pace * climb * (Math.abs(d) > 1.2 ? 0.35 : 1) - v));
    x += s * v * dt; z += c * v * dt;
    stepHike(h, x, z, dt);
  }
  h.arrivedAt = h.time;
  return st;
}
/** Quicker until the breath is nearly gone, then steady until it is back; never on loose ground */
const wellPaced = () => { let on = false; return (h) => { if (h.breath.left > 0.85) on = true; if (h.breath.left < 0.12) on = false; return on && !h.loose; }; };

test('the Schwarzhorn: steady on the path is silver, the breath well used is on top before the sun, the shortcuts save time', () => {
  const m = SCHWARZHORN_MISSION, steady = hikeBot(m), paced = hikeBot(m, { push: wellPaced() }), short = hikeBot(m, { push: wellPaced(), cuts: true }), held = hikeBot(m, { push: () => true });
  const medal = (st) => medalFor(m.score(st), m.medals, 'high') ?? null, t = (st) => Math.round(st.hike.arrivedAt);
  assert.ok(t(steady) > DAWN.climb && m.score(steady) >= m.medals.silver, `steady ${t(steady)} s`);
  assert.ok(t(paced) < DAWN.climb - 15 && m.score(paced) >= m.medals.gold, `well paced ${t(paced)} s, the sun at ${DAWN.climb} s (${medal(paced)})`);
  assert.ok(t(short) < t(paced) - 8 && short.hike.cuts.every((c) => c.taken), `with the shortcuts ${t(short)} s`);
  assert.ok(steady.hike.cuts.every((c) => !c.taken), 'on the path none is taken');
  assert.ok(t(held) > t(steady), 'Space held all the way is slower than not at all');
  assert.equal(steady.hike.offTime, 0);
});
test('the Jöriseen as before: silver at the steady pace, gold with the breath used', () => {
  const m = JOERISEEN_MISSION, steady = hikeBot(m), paced = hikeBot(m, { push: wellPaced() });
  assert.ok(m.score(steady) >= m.medals.silver && m.score(steady) < m.medals.gold, `${steady.hike.arrivedAt.toFixed(0)} s`);
  assert.ok(m.score(paced) >= m.medals.gold, `${paced.hike.arrivedAt.toFixed(0)} s`);
  const short = hikeBot(m, { push: wellPaced(), cuts: true });
  assert.ok(short.hike.cuts.every((c) => c.taken) && short.hike.arrivedAt < paced.hike.arrivedAt - 15, `with the shortcuts ${short.hike.arrivedAt.toFixed(0)} s instead of ${paced.hike.arrivedAt.toFixed(0)} s`);
  for (const c of m.createState().hike.cuts) assert.ok(Math.hypot(c.a.x - c.b.x, c.a.z - c.b.z) < 0.6 * (c.to - c.from));
});

test('the hikes keep to the mapped paths the game draws', () => {
  const near = (x, z) => { let best = Infinity; for (const r of DAVOS_DATA.roads) { if (!/^(path|footway|track|steps)$/.test(r.kind)) continue; const p = r.pts; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], t = Math.max(0, Math.min(1, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(p[i] + dx * t - x, p[i + 1] + dz * t - z)); } } return best; };
  for (const m of [SCHWARZHORN_MISSION, JOERISEEN_MISSION]) {
    const h = m.createState().hike;
    let off = 0, n = 0;
    for (let s = 40; s < h.total - 12; s += 35, n++) { const p = pointAt(h.route, h.lengths, s); if (near(p.x, p.z) > 0.6) off++; }
    assert.ok(off <= n * 0.03, `${m.id}: ${off} of ${n} points beside a path`);
  }
});

test('beside the path on steep ground it is loose: slower, and pushed there it slides away', () => {
  const h = createHike([[0, 0], [400, 0]]), at = { moving: true, grade: 0.3, slope: 0.6 };
  h.off = 6;
  assert.ok(stepPace(h, at, 0.1) < 1 && h.loose);
  let slid = 0;
  for (let t = 0; t < 4 && !slid; t += 0.05) if (stepPace(h, { ...at, push: true }, 0.05) === 0) slid = t;
  assert.ok(slid >= HIKE.loose.hold - 0.11 && h.slips === 1 && h.breath.left < 0.85);
  h.off = 1; h.slipT = 0;
  stepPace(h, { ...at, push: true }, 0.1);
  assert.equal(h.loose, false, 'on the path it holds');
});
test('the shortcuts: shorter by half, announced, and out at the top the zigzags count as done', () => {
  const m = SCHWARZHORN_MISSION, h = m.createState().hike;
  assert.equal(h.cuts.length, SCHWARZHORN_CUTS.length);
  for (const c of h.cuts) {
    const straight = Math.hypot(c.a.x - c.b.x, c.a.z - c.b.z);
    assert.ok(straight < 0.6 * (c.to - c.from), `${straight.toFixed(0)} m instead of ${c.to - c.from} m`);
    h.furthest = c.from - 10;
    assert.equal(cutNear(h), c);
    h.furthest = c.from; h.x = undefined;
    for (let k = 0; k <= 20; k++) stepHike(h, c.a.x + ((c.b.x - c.a.x) * k) / 20, c.a.z + ((c.b.z - c.a.z) * k) / 20, 0.1);
    assert.ok(h.furthest >= c.to && c.taken);
  }
  assert.equal(h.offTime, 0);
});

test('the stones: they come down across the path, hit who stands in their way, and are through in time', () => {
  const m = SCHWARZHORN_MISSION, h = m.createState().hike, at = pointAt(h.route, lineLengths(h.route), h.total * m.stonesAt);
  const over = (px, pz) => { const s = createStones(at, groundHeight); s.loose = true; let t = 0, hits = 0; while (!s.through && t < 30) { if (stepStones(s, px, pz, groundHeight, 1 / 60)) hits++; t += 1 / 60; } return { t, hits, s }; };
  const away = over(at.x + 500, at.z);
  assert.ok(away.t > 5 && away.t < 14, `through after ${away.t.toFixed(1)} s`);
  assert.equal(away.hits, 0);
  // (somewhere across their front one of them hits)
  let hit = 0;
  for (let w = -6; w <= 6; w += 1.5) hit += over(at.x - away.s.uz * w, at.z + away.s.ux * w).hits ? 1 : 0;
  assert.ok(hit >= 3, `${hit} of 9 places are hit`);
  // whoever waits STONES.ahead m before them is out of their way
  const wait = pointAt(h.route, h.lengths, h.total * m.stonesAt - STONES.ahead * 0.6);
  assert.equal(over(wait.x, wait.z).hits, 0);
});

test('past the animals at a steady pace they stay, in a hurry they are off', () => {
  const route = [[0, 0], [600, 0]], bands = [{ kind: 'chamois', at: 0.5, side: 50, count: 4 }, { kind: 'ibex', at: 0.7, side: 26, count: 4 }];
  const pass = (haste) => { const w = createWildlife(route, bands); for (let x = 0; x < 600; x += 0.6) stepWildlife(w, 0.1, x, 0, undefined, haste); return undisturbed(w); };
  assert.equal(pass(1), 2);
  assert.ok(pass(1.7) < 2);
});

// --- With Reto ----------------------------------------------------------------------------------------------------------
/** The way up with him: `turns(w, tired)` true: change over; the breath as js/missions-splitboard.js breathe() takes it */
function tourUp({ push = () => false, turns = () => false } = {}) {
  const st = SPLITBOARD_MISSION.createState(), dt = 1 / 60, s0 = SPLITBOARD_MISSION.start, B = SPLIT.breath, G = SPLIT.gusts, cps = st.up.cps;
  const sk = createSkinner(s0.x, s0.z, s0.heading, groundHeight), trail = createTrail(s0.x, s0.z, s0.heading), P = createPartner(), w = createTurns(s0.x + Math.sin(s0.heading) * 3, s0.z + Math.cos(s0.heading) * 3, s0.heading, groundHeight), risk = createRisk();
  const out = { t: 0, inTrack: 0, led: 0, gap: 0, changes: 0, load: 0, lost: 0 };
  let tired = 0;
  while (st.up.next < cps.length && out.t < 1500) {
    const input = skinBot(sk, cps[st.up.next], groundHeight), d = Math.hypot(P.x - sk.x, P.z - sk.z), ahead = w.mode === 'lead' && P.behind < 0, led = ahead && d < B.lee && inHisTrack(w, sk.x, sk.z), lee = ahead && d < G.lee;
    const wind = stepGust(st.gust, cps[Math.max(0, st.up.next - 1)].s, dt);
    input.pace = stepBreath(st.breath, { push: push(st.breath), moving: !sk.gliding, grade: Math.tan(sk.theta), toll: (led || sk.gliding ? 0 : B.trail) + wind * (lee ? 0.1 : 1) * G.toll, ease: led ? B.ease : 1 }, dt) * (led ? B.packed : 1) * (1 - wind * (1 - (lee ? G.leePace : G.pace)));
    stepSkinner(sk, input, dt, groundHeight);
    updateCheckpoints(st.up, sk.x, sk.z, poleRadius(st.up));
    addToTrail(trail, sk.x, sk.z);
    if (w.mode === 'follow') stepPartner(P, trail, trailEnd(trail, sk.x, sk.z), dt, groundHeight, 'up');
    else if (stepTurns(w, P, sk, cps, st.up.next, dt, groundHeight) === 'by') joinTrail(w, P, trail);
    tired = w.mode === 'lead' ? tired + dt : Math.max(0, tired - (dt * SPLIT.partner.tired) / SPLIT.partner.fresh);
    if (w.mode === 'lead') w.t = tired;
    if (turns(w, tired)) { changeTurns(w, P, groundHeight); out.changes++; }
    stepRisk(risk, { slope: slopeAt(groundHeight, P.x, P.z).slope, off: lineOffset(ASCENT_ROUTE, P.x, P.z), down: false, travel: 0, up: 0 }, dt);
    out.load = Math.max(out.load, risk.load); out.inTrack += led ? dt : 0; out.led += w.mode === 'lead' ? 0 : dt; out.gap = Math.max(out.gap, out.t > 10 ? d : 0);
    out.t += dt;
  }
  out.kicks = sk.kicks;
  return out;
}
const spend = () => { let on = false; return (b) => { if (b.left > 0.8) on = true; if (b.left < 0.1) on = false; return on; }; };

test('up with Reto: his track is quicker than breaking your own, quickest with the breath used; he keeps ahead and off the steep', () => {
  const alone = tourUp({ turns: (w) => w.mode === 'lead' }), behind = tourUp(), quick = tourUp({ push: spend() });
  assert.ok(behind.t < alone.t - 30, `in his track ${behind.t.toFixed(0)} s, breaking it ${alone.t.toFixed(0)} s`);
  assert.ok(quick.t < behind.t - 50, `with the breath ${quick.t.toFixed(0)} s`);
  assert.ok(behind.inTrack > 0.8 * behind.t && behind.gap < 30, `in his track ${behind.inTrack.toFixed(0)} s, ${behind.gap.toFixed(0)} m off at most`);
  assert.equal(Math.max(alone.load, behind.load, quick.load), 0, 'his own line builds no load on the snowpack');
  // the medals (the check 3 s, the transition 6 s, a wait of 4 s, the descent 170 s at the bot's 15 m/s)
  const M = SPLITBOARD_MISSION.medals, total = (r) => (r.t + 13 + 170) * 1000;
  assert.ok(total(quick) < M.gold && total(quick) > M.gold * 0.85);
  assert.ok(total(behind) > M.gold && total(alone) < M.silver);
});
test('E changes over: he steps aside, comes on in your track, and goes ahead again', () => {
  let asked = 0;
  const r = tourUp({ turns: (w, tired) => (w.mode === 'lead' && tired > SPLIT.partner.tired) || (w.mode === 'follow' && tired <= 0 ? ++asked > 0 : false) });
  assert.ok(r.changes >= 6 && r.led > 60 && r.led < 0.6 * r.t, `${r.changes} changes, ${r.led.toFixed(0)} s ahead`);
  assert.ok(r.gap < SPLIT.partner.waitAt, `never more than ${r.gap.toFixed(0)} m apart`);
});
test('the gusts: on the ridge, in and out softly, one after the other', () => {
  const g = { i: 0, t: 0 };
  assert.equal(stepGust(g, SPLIT.gusts.at[0] - 5, 0.1), 0);
  let most = 0, t = 0;
  for (; t < 20; t += 0.1) most = Math.max(most, stepGust(g, SPLIT.gusts.at[0] + 1, 0.1));
  assert.ok(most > 0.95 && g.i === 1 && g.t === 0);
  assert.ok(SPLIT.gusts.at.every((s) => s > 2064 && s < lineLength(ASCENT_ROUTE)));
});
test('what Reto says: short, in both languages, in the order of the way', async () => {
  const { setLanguage, t } = await loadI18n();
  setLanguage('de');
  const lines = [...TALK.up.map(([, en, de]) => [en, de]), ...TALK.down.map(([, en, de]) => [en, de]), ...Object.values(TALK).filter((v) => typeof v[0] === 'string')];
  assert.ok(lines.length > 18);
  for (const [en, de] of lines) { assert.equal(t(says([en, de])), de); assert.ok(de.length < 85 && en.length < 85, de); assert.ok(!de.includes('ß')); }
  for (const [list, line] of [[TALK.up, ASCENT_ROUTE], [TALK.down, DESCENT_ROUTE]]) list.forEach(([s], i) => assert.ok(s < lineLength(line) && (i === 0 || s > list[i - 1][0] + 60)));
  setLanguage('en');
  assert.ok(Math.abs(lineAlong([0, 0, 100, 0, 100, 100], 97, 40) - 140) < 1e-9);
});
