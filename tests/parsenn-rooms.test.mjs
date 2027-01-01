// The Parsennbahn's stations from the inside (js/parsenn-rooms-data.js, js/rooms.js): every room reached on foot from
// the way in, through openings a figure fits through, and the places one boards at inside them.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/swissimage.js';
import { INSIDE, LOWER, STATIONS, UPPER } from '../js/parsenn-rooms-data.js';
import { edgeFaces, layRooms } from '../js/rooms.js';
import { parsennRoomAt } from '../js/parsenn-rooms.js';

/** The widest way through from every room to its neighbours, m */
function passages(station) {
  const set = layRooms(station.rooms), W = new Map();
  for (const l of set.rooms) for (const e of l.edges) {
    let run = 0, to = null;
    const put = () => { if (to) { const k = `${l.room.id} > ${to}`; W.set(k, Math.max(W.get(k) || 0, run)); } };
    for (const f of edgeFaces(set, l, e)) {
      const open = !f.full && !f.drop && f.next && !f.next.pit && !l.room.pit, n = open ? f.next.id : null;
      if (n !== to) { put(); run = 0; to = n; }
      run += (f.t1 - f.t0) * e.L;
    }
    put();
  }
  return { set, W };
}

for (const station of STATIONS) test(`${station.id}: every room is reached on foot`, () => {
  const { set, W } = passages(station), walk = set.rooms.filter((l) => !l.room.pit).map((l) => l.room.id);
  const seen = new Set([walk[0]]), todo = [walk[0]];
  while (todo.length) {
    const at = todo.pop();
    for (const [k, w] of W) { const [a, b] = k.split(' > '); if (a === at && w > 0.9 && !seen.has(b)) { seen.add(b); todo.push(b); } }
  }
  const shut = walk.filter((id) => !seen.has(id));
  assert.deepEqual(shut, [], 'rooms without a way in');
});

test('one boards inside: the places lie in the rooms, on their floor', () => {
  let n = 0;
  for (const line of Object.values(INSIDE)) for (const end of Object.values(line)) {
    if (!end || !Number.isFinite(end.x)) continue;
    const r = parsennRoomAt(end.x, end.y + 0.1, end.z);
    assert.ok(r, `${end.x}, ${end.z} at ${end.y}`);
    n++;
  }
  assert.ok(n >= 4, `${n} places`);
  assert.ok(INSIDE[LOWER] && INSIDE[UPPER]);
});
