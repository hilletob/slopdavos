import assert from 'node:assert/strict';
import test from 'node:test';
import { spengler } from '../js/event-spengler.js';
import { closeEdges, closureAt, detourOf, layClosures, lineOver, nearestNode, runsAlong, streetGraph, stretchOf, wayBetween } from '../js/road-closures.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { VBD_DATA } from '../js/vbd-data.js';

const roads = DAVOS_DATA.roads;
// The Promenade between the Hertistrasse and the Kurgartenstrasse, the Talstrasse between Guggerbach- and Mittelstrasse
const PROMENADE = { street: 'Promenade', from: [206, -641], to: [-166, -535] };
const TAL = { street: 'Talstrasse', from: [-472, 260], to: [-286, -26] };
const routeOf = (v) => {
  const pts = [], cum = [0];
  for (let i = 0; i < v.pts.length; i += 2) pts.push({ x: v.pts[i], z: v.pts[i + 1] });
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  return { ...v, pts, cum, len: cum.at(-1) };
};

test('a stretch follows its street from one junction to the other', () => {
  for (const c of [PROMENADE, TAL]) {
    const pts = stretchOf(roads, c), air = Math.hypot(c.to[0] - c.from[0], c.to[1] - c.from[1]);
    const len = pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i].x, p.z - pts[i].z), 0);
    assert.ok(len >= air - 5 && len < air * 1.3, `${c.street}: ${Math.round(len)} m for ${Math.round(air)} m as the crow flies`);
    assert.ok(Math.hypot(pts[0].x - c.from[0], pts[0].z - c.from[1]) < 5);
  }
  assert.equal(stretchOf(roads, { street: 'Promenade', from: [5000, 5000], to: [0, 0] }), null);
  const warn = console.warn; let said = 0; console.warn = () => { said++; };
  assert.equal(layClosures(roads, [PROMENADE, { street: 'Nowhere', from: [0, 0], to: [1, 1] }]).length, 1);
  console.warn = warn; assert.equal(said, 1);
});

test('what runs along a closure is closed, what crosses it or ends at it is not', () => {
  const closures = [{ pts: [{ x: 0, z: 0 }, { x: 100, z: 0 }] }];
  assert.ok(runsAlong(closures, { x: 10, z: 1 }, { x: 60, z: 1 }));
  assert.ok(runsAlong(closures, { x: 90, z: 0 }, { x: 10, z: 0 }), 'either way');
  assert.ok(!runsAlong(closures, { x: 50, z: -40 }, { x: 50, z: 40 }), 'across it');
  assert.ok(!runsAlong(closures, { x: 100, z: 0 }, { x: 160, z: 0 }), 'on from its end');
  assert.ok(!runsAlong(closures, { x: 10, z: 30 }, { x: 60, z: 30 }), 'the street beside it');
  assert.equal(closureAt(closures, 50, 4), closures[0]);
  assert.equal(closureAt(closures, 50, 20), null);
});

test('the edges: closed along the closure, and those that lead nowhere else; open again without one', () => {
  const edge = (x, z, dx, dz, len) => ({ sx: x, sz: z, dx, dz, len, moves: [] });
  const into = edge(-50, 0, 1, 0, 50), along = edge(0, 0, 1, 0, 100), side = edge(0, 0, 0, 1, 60), feeder = edge(-90, 0, 1, 0, 40), dead = edge(100, 60, 0, -1, 60);
  into.moves = [{ to: along }, { to: side }]; feeder.moves = [{ to: into }]; dead.moves = [{ to: along }];
  const all = [into, along, side, feeder, dead], closures = [{ pts: [{ x: 0, z: 0 }, { x: 100, z: 0 }] }];
  assert.equal(closeEdges(all, closures), 2);
  assert.deepEqual(all.map((e) => e.closed), [false, true, false, false, true]);
  assert.equal(closeEdges(all, []), 0);
  assert.ok(all.every((e) => !e.closed));
});

test('one-way streets lead one way only', () => {
  const road = (over) => ({ pts: [0, 0, 100, 0], nodeIds: [1, 2], kind: 'residential', width: 6, ...over });
  const go = (r, from, to) => { const g = streetGraph([r]); const at = { 1: '0,0', 2: '1000,0' }; return !!wayBetween(g.get(at[from]), g.get(at[to])); };
  assert.deepEqual([go(road({}), 1, 2), go(road({}), 2, 1)], [true, true]);
  assert.deepEqual([go(road({ oneway: true }), 1, 2), go(road({ oneway: true }), 2, 1)], [true, false]);
  assert.deepEqual([go(road({ oneway: true, reverse: true }), 1, 2), go(road({ oneway: true, reverse: true }), 2, 1)], [false, true]);
});

test('every bus line finds a way round, over streets that are open, and keeps its stops in order', () => {
  // (as js/event-world.js has it: the buses may use the Promenade and the Talstrasse against the one-way traffic, on their lane)
  const graph = streetGraph(roads.map((r) => (/^(Promenade|Talstrasse)$/.test(r.name) ? { ...r, oneway: false } : r)));
  let touched = 0;
  for (const set of [[PROMENADE], [TAL]]) {
    const closures = layClosures(roads, set);
    for (const v of VBD_DATA.variants) {
      const r = routeOf(v), way = detourOf(r, closures, graph), name = `${v.ref} ${v.from} → ${v.to}, ${set[0].street}`;
      assert.notEqual(way, false, `${name}: no way round`);
      if (!way) { assert.ok(!r.pts.some((p, i) => i && runsAlong(closures, r.pts[i - 1], p)), name); continue; }
      touched++;
      for (let i = 1; i < way.pts.length; i++) {
        assert.ok(!runsAlong(closures, way.pts[i - 1], way.pts[i]), `${name}: on the closed street at ${i}`);
        assert.ok(Math.hypot(way.pts[i].x - way.pts[i - 1].x, way.pts[i].z - way.pts[i - 1].z) < 400, `${name}: a jump at ${i}`);
      }
      const len = way.pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - way.pts[i].x, p.z - way.pts[i].z), 0);
      assert.ok(len < r.len + 1500, `${name}: ${Math.round(len - r.len)} m longer`);
      assert.deepEqual(way.pts[0], r.pts[0]); assert.deepEqual(way.pts.at(-1), r.pts.at(-1));
      assert.ok(way.stops.length >= r.stops.length - 5 && way.stops.length > 0, `${name}: ${way.stops.length} of ${r.stops.length} stops`);
      assert.ok(way.stops.every((s, i) => s.s <= len + 1 && (!i || s.s > way.stops[i - 1].s)), name);
    }
  }
  assert.ok(touched >= 6, `${touched} routes`);
  assert.ok(nearestNode(graph, 206, -641).d < 5);
});

test('an event\'s own bus line runs over the open streets, there and back, with its stops', () => {
  const graph = streetGraph(DAVOS_DATA.roads), line = spengler.lines('on')[0], legs = lineOver(graph, line);
  assert.ok(legs, 'there is a way'); assert.equal(legs.length, 2);
  for (const l of legs) {
    assert.ok(l.stops.length >= 2, `${l.stops.length} stops`); assert.ok(l.stops.every((s, i) => !i || s.s > l.stops[i - 1].s));
    const len = l.pts.reduce((n, p, i) => n + (i ? Math.hypot(p.x - l.pts[i - 1].x, p.z - l.pts[i - 1].z) : 0), 0);
    assert.ok(len > 1800 && len < 4500, `${Math.round(len)} m`);
  }
  assert.deepEqual(spengler.lines('before'), []);
});
