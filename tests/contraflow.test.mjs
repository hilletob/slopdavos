import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRoadNetwork } from '../js/road-network.js';
import { closeEdges, edgeAlong, layClosures } from '../js/road-closures.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { WEF_CLOSURES } from '../js/wef-pursuit.js';
import { august } from '../js/event-august.js';
import { wef } from '../js/event-wef.js';

const quiet = (fn) => { const info = console.info; console.info = () => {}; try { return fn(); } finally { console.info = info; } };
const net = quiet(() => buildRoadNetwork([], []));
const { edges, nodes, setContraflow } = net, spares = edges.filter((e) => e.spare);
const lay = (list) => layClosures(DAVOS_DATA.roads, list);
const open = (stretches, closures = []) => { const n = setContraflow((e) => stretches.length > 0 && edgeAlong(e, stretches)); closeEdges(edges, closures); return n; };
const near = (x, z, way) => edges.filter((e) => !e.closed && Math.hypot(e.x0 + e.dx * e.span / 2 - x, e.z0 + e.dz * e.span / 2 - z) < 60 && e.dx * way[0] + e.dz * way[1] > 0.7);
/** Can one drive from edge a to edge b? */
const reaches = (a, b) => { const seen = new Set([a]), todo = [a]; while (todo.length) { const e = todo.pop(); if (e === b) return true; for (const m of e.moves) if (!m.to.closed && !seen.has(m.to)) { seen.add(m.to); todo.push(m.to); } } return false; };
/** What the network looks like to a driver */
const picture = () => JSON.stringify([nodes.map((n) => [n.in.length, n.out.length]), edges.filter((e) => !e.spare).map((e) => [e.moves.map((m) => [m.to.id, m.turn, m.out]), e.opposite?.id ?? null, !!e.closed])]);

test('outside the events nobody can get onto the bus lane', () => {
  assert.ok(spares.length > 10, `${spares.length} spare edges`);
  open([]);
  assert.ok(spares.every((e) => e.closed && !e.moves.length));
  assert.ok(edges.every((e) => e.spare || e.moves.every((m) => !m.to.spare)));
  assert.ok(nodes.every((n) => [...n.in, ...n.out].every((e) => !e.spare)));
});

test('WEF: the Talstrasse both ways from the station Platz to Dorf, every lane of it with a way in and a way on', () => {
  const before = picture(), both = lay(wef.contraflow('on')), closures = lay(WEF_CLOSURES);
  open(both, closures);
  const on = spares.filter((e) => e.open), len = on.reduce((s, e) => s + e.span, 0);
  assert.ok(len > 2100, `${Math.round(len)} m`);
  for (const e of on) {
    const at = `${Math.round(e.x0)}, ${Math.round(e.z0)}`;
    assert.ok(e.moves.some((m) => !m.to.closed), `a way on from ${at}`);
    assert.ok(e.moves.every((m) => m.out.some((j) => j >= 0)), `a lane for every move from ${at}`);
    assert.ok(e.from.in.some((f) => !f.closed && f.moves.some((m) => m.to === e)), `a way in at ${at}`);
    assert.ok(e.lanes.every((o) => o >= 1.5), 'right of the centreline, clear of the other way');
  }
  // from Dorf to Platz and back without leaving the network
  const dorf = on.find((e) => Math.hypot(e.x0 - 772.7, e.z0 + 1468.1) < 25), platz = on.find((e) => Math.hypot(e.x0 + e.dx * e.span + 627.9, e.z0 + e.dz * e.span - 413.5) < 25);
  assert.ok(dorf && platz && reaches(dorf, platz) && reaches(platz, dorf));
  open([]);
  assert.equal(picture(), before, 'and afterwards all is as it was');
});

test('1 August: both ways round the closed Promenade as far as the Dischmastrasse, not beyond', () => {
  const both = lay(august.contraflow('on')), closures = lay(august.closures('on'));
  open(both, closures);
  const on = spares.filter((e) => e.open);
  assert.ok(near(757, -1400, [-0.27, 0.96]).some((e) => e.spare), 'towards Platz by the Talstrasse in Dorf');
  assert.ok(on.every((e) => e.z0 < -1160 && e.z0 + e.dz * e.span < -1160), 'nothing of it south of the Dischmastrasse');
  assert.ok(!near(615, -950, [-0.1, 0.99]).some((e) => e.spare));
  const last = on.find((e) => Math.hypot(e.x0 + e.dx * e.span - 644.3, e.z0 + e.dz * e.span + 1170.9) < 25);
  assert.ok(last?.moves.some((m) => !m.to.closed && !m.to.spare), 'out into the Dischmastrasse');
  assert.deepEqual(august.contraflow('before'), []);
  open([]);
});
