import * as THREE from 'three/webgpu';
import {
  Cast, Figure, OUTFITS, Poser, BONES as B, turnTowards, waveElbow, waveTarget,
  part, boxOf, rod, rings, shell, neckRing, beanie, skiBoots, pack
} from './mission-people.js';
import { PersonRig, rollHairstyle } from './pedestrians.js';
import { loadPersonModel } from './person-models.js';
import { loadPersonClips } from './person-clips.js';
import { DOORS } from './citaro.js';
import { QUALITY } from './quality.js';

// js/stop-people.js
// The people who wait for the player at the wheel (js/side-income-jobs.js, js/side-income-world.js): at the stops of the
// line bus, and at the roadside for the taxi. A handful, drawn again and again: at every stop others of them, in other
// colours, some with a rucksack, in winter some with their skis.
//   They stand about on the sidewalk, idle, talk in twos, look for the bus and turn to it as it comes. The doors open: they
//   go to the nearest one and get in, one after the other. Driven past, they stay and look after the bus.
// On a computer they are the figures of the missions (js/mission-people.js Cast: a mesh each, one shader), made when the
// player first drives a bus or a taxi. On a phone they are two more of the pedestrians (js/pedestrian-system.js guests: in
// its draws, its geometry, its pose buffer), without the gear.

const MOBILE = QUALITY.mobile;
export const PEOPLE = MOBILE ? 2 : 5;
export const STOPS = {
  show: 230, // m from the bus to its next stop: its people are there
  see: 130, turn: 75, // m: they look for the bus, turn to it
  brisk: 1.9, gap: 0.4, // m/s to the door; s from one setting off to the next
  aboard: 0.75, // m from the middle of the bus: through the door, out of sight
  leave: 95, // m: left behind this far they are let go
  floor: 0.33 // m: the bus's floor over the road
};
const FRONT = 6; // m from the middle of the 12 m bus to its front, where a stop's `s` places it
const hash = (text) => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15; return (h >>> 0) / 4294967296; };
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

// --- Who they are ----------------------------------------------------------------------------------------------------------
// What they hold is tied to the right forearm, which is held still for it: HOLD.at the palm, in their own frame. Its
// geometry is thought of as it stands in the world beside them and brought back into the bind pose.
const HOLD = { skis: { at: [-0.35, 1.06, 0.3], elbow: [-0.6, -0.6, -0.5] }, stick: { at: [-0.31, 0.84, 0.21], elbow: [-0.5, 0, -1] } };
let held = null;
function intoHand(kind, geometry) {
  held ??= {};
  held[kind] ??= (() => {
    const poser = new Poser(), { rig } = poser, h = HOLD[kind], o = B.FOREARM_R * 8;
    rig.reset(0, 0, 0, () => 0);
    poser.reach(1, new THREE.Vector3(...h.at), new THREE.Vector3(...h.elbow));
    const a = rig.pose;
    return new THREE.Matrix4().compose(new THREE.Vector3(a[o + 4], a[o + 5], a[o + 6]), new THREE.Quaternion(a[o], a[o + 1], a[o + 2], a[o + 3]), new THREE.Vector3(1, 1, 1)).invert();
  })();
  return geometry.applyMatrix4(held[kind]);
}
/** The gear's kinds that come and go (js/mission-people.js Figure.wear) */
const KIND = { skis: 2, stick: 3, pack: 5 };
/** A pair of skis stood on their tails on the right, held together with the poles */
const uprightSkis = (hex, tip) => {
  const [x, , z] = HOLD.skis.at, p = [];
  for (const s of [-1, 1]) {
    p.push([boxOf(0.08, 1.5, 0.014, x - 0.03, 0.78, z + 0.03 + s * 0.013), hex], [boxOf(0.07, 0.13, 0.012, x - 0.03, 1.588, z + 0.03 + s * 0.022, s * 0.14), tip]);
    p.push([boxOf(0.05, 0.13, 0.04, x - 0.03, 0.66, z + 0.03 + s * 0.04), 0x1b1d22], [boxOf(0.05, 0.08, 0.05, x - 0.03, 0.9, z + 0.03 + s * 0.045), 0x1b1d22]);
    p.push([rod([x + 0.035, 0.02, z + 0.03 + s * 0.02], [x + 0.03, 1.18, z + 0.02 + s * 0.02], 0.008, 5), 0xb9c0c8]);
  }
  return p.map(([g, c]) => part(intoHand('skis', g), c, B.FOREARM_R, KIND.skis));
};
/** A walking stick with its bent handle */
const walkingStick = () => {
  const [x, y, z] = HOLD.stick.at;
  return [part(intoHand('stick', rod([x + 0.01, 0.0, z + 0.05], [x, y - 0.02, z], 0.011, 7)), 0x5a3a22, B.FOREARM_R, KIND.stick),
    part(intoHand('stick', rod([x, y - 0.02, z - 0.055], [x, y - 0.01, z + 0.05], 0.013, 7)), 0x3d2716, B.FOREARM_R, KIND.stick)];
};
/** A felt beret, a sun hat with its brim */
const beret = (h, hex) => [part(shell({ ...h, rx: h.rx + 0.016, rz: h.rz + 0.012 }, 0.014, (a) => 1.2 - 0.05 * Math.sin(a)), hex, B.HEAD)];
const sunHat = (h, hex, ribbon) => {
  const y = h.y + 0.045, ring = (r, dy) => (a) => [Math.cos(a) * (h.rx + r), y + dy + 0.008 * Math.cos(2 * a), h.z + Math.sin(a) * (h.rz + r)];
  return [part(shell({ ...h, ry: h.ry + 0.02 }, 0.017, () => 1.22), hex, B.HEAD), part(rings([ring(0.01, 0.012), ring(0.045, 0.004), ring(0.085, -0.012), ring(0.086, -0.017), ring(0.01, 0.004)], 24), hex, B.HEAD),
    part(rings([ring(0.013, 0.01), ring(0.0175, 0.012), ring(0.017, 0.034), ring(0.008, 0.036)], 24), ribbon, B.HEAD)];
};
const scarf = (h, hex) => [neckRing(h, hex, { y0: 1.44, y1: 1.545, wide: 0.014, drop: 0.03 }), part(boxOf(0.08, 0.2, 0.016, 0.05, 1.36, 0.118, -0.16), hex, B.CHEST)];

/**
 * The five: a figure (js/person-models.js), its build, and what it wears in summer and in winter (an outfit; `tops`,
 * `legs`: the colours it is dyed in by the stop, null its own clothes; `carries`: how often which of its gear comes along)
 */
export const TRAVELLERS = [
  { model: 'm02', tall: 1.02, girthy: true, // a man in his fifties
    summer: { outfit: { hem: 0.9, puff: 0, top: 0x445566, belly: 0.05, hair: 0x8d8983, gear: () => pack(0x3b4652) }, tops: [null, 0x5b7a94, 0x7b2d2b, 0x4a5d3a], legs: [null, 0x4a4438, 0x2a3442], carries: { pack: 0.3 } },
    winter: { outfit: { hem: 0.66, puff: 0.024, top: 0x23303f, legs: 0x23262c, hands: 0x1b1d22, shoes: 0x1a1816, belly: 0.05, hair: 0x8d8983, gear: (h) => [neckRing(h, 0x1c2632), ...beanie(h, 0x3c4149, 0x2f343b), ...pack(0x3b4652)] }, tops: [0x23303f, 0x3a3733, 0x4b3a2a, 0x2d3b32], legs: [0x23262c, 0x2f3a4a], carries: { pack: 0.25 } } },
  { model: 'm04', tall: 0.98, // a student
    summer: { outfit: { hem: 0.9, puff: 0, top: 0x445566, gear: () => pack(0xb8452a) }, tops: [null, null, 0x8c3b2c, 0x35566f], legs: [null, 0x3a4a62], carries: { pack: 0.8 } },
    winter: { outfit: { hem: 0.84, puff: 0.03, top: 0xc58a1c, legs: 0x35425a, hands: 0x23262c, shoes: 0x6b5236, gear: (h) => [neckRing(h, 0x2a2d33, { wide: 0.01 }), ...beanie(h, 0x2a2f36, 0x3a4048), ...uprightSkis(0x1f6fd0, 0xf2f3f1), ...pack(0xb8452a)] }, tops: [0xc58a1c, 0x5a6b3a, 0x2f6f9a, 0xa83a26], legs: [0x35425a, 0x2a2d33], carries: { skis: 0.4, pack: 0.6 } } },
  { model: 'f01', tall: 0.89, // a girl of thirteen
    summer: { outfit: { hem: 0.92, puff: 0, top: 0x445566, sleeves: false, gear: () => pack(0x7a4fb0) }, tops: [null, 0xe0c23a, 0x4aa3a0, 0xe8e4da], legs: [null], carries: { pack: 0.7 } },
    winter: { outfit: { hem: 0.85, puff: 0.034, top: 0xb23a7a, legs: 0x2a3350, hands: 0xf0ede6, shoes: 0x4a3a52, gear: (h) => [neckRing(h, 0x7a4fb0, { wide: 0.012 }), ...beanie(h, 0xf0ede6, 0xd8508f, 0xd8508f), ...uprightSkis(0xf0ede6, 0xd8508f), ...pack(0x7a4fb0)] }, tops: [0xb23a7a, 0x2f8f9a, 0x7a4fb0, 0xd8622a], legs: [0x2a3350, 0x23262c], carries: { skis: 0.35, pack: 0.5 } } },
  { model: 'f02', tall: 0.95, // an old lady with her stick
    summer: { outfit: { hem: 0.9, puff: 0, top: 0x445566, hair: 0xd6d3cc, gear: (h) => [...sunHat(h, 0xe6dcc3, 0x3b5a7a), ...walkingStick()] }, tops: [null, 0x8a6a8f, 0x6f8fa0, 0xb9a27a], legs: [null, 0x5b5048], carries: { stick: 0.8 } },
    winter: { outfit: { hem: 0.6, puff: 0.022, top: 0x6b2230, legs: 0x2a2528, hands: 0x2a2226, shoes: 0x1d191a, hair: 0xd6d3cc, gear: (h) => [...scarf(h, 0xcfc4ae), ...beret(h, 0x4a1b26), ...walkingStick()] }, tops: [0x6b2230, 0x2f4a4a, 0x5a4a6b, 0x7a5a3a], legs: [0x2a2528], carries: { stick: 0.8 } } },
  { model: 'f04', tall: 1.0, // on holiday: hiking, skiing
    summer: { outfit: { hem: 0.96, puff: 0, top: 0x445566, gear: () => pack(0x2f6f5a) }, tops: [null, null, 0x3a6b8a], legs: [null], carries: { pack: 0.7 } },
    winter: { outfit: { hem: 0.86, puff: 0.024, top: 0x1f8f8a, top2: 0xe9ecee, split: 1.2, legs: 0x23303f, hands: 0x17181b, shoes: 0x202329, gear: (h) => [neckRing(h, 0x1f8f8a), ...beanie(h, 0xe9ecee, 0x1f8f8a, 0xe9ecee), ...skiBoots(0xe6e8ea, 0x1f8f8a), ...uprightSkis(0xc8322a, 0xf2f3f1), ...pack(0x23303f)] }, tops: [0x1f8f8a, 0xc8322a, 0x2f55a0], legs: [0x23303f, 0x17181b], carries: { skis: 0.85, pack: 0.3 } } }
];
const DRIVERS = [0, 1, 4]; // (who can have been at the wheel: not the girl, not the old lady)
for (const [i, t] of TRAVELLERS.entries()) for (const season of ['summer', 'winter']) OUTFITS[`stop${i}${season}`] = t[season].outfit;

// --- Where they stand --------------------------------------------------------------------------------------------------------
/**
 * Where `count` people wait at a stop. `front`: where the bus's front stands there and which way ({ x, z, dx, dz }), `name`:
 * the stop's (the same places every time), `fit(x, z, way)`: 0 no place to stand, or none from which `way` ({ x, z }, beside the
 * bus) is reached, more the better it is (1 beside the road, 2 the sidewalk). No two on one
 * another, none before a door or in the bus's way, not in a line. [{ x, z, along, out }], fewer where there is no room.
 */
export function waitingSpots(front, name, count, fit) {
  const at = (along, out) => ({ x: front.x + front.dx * along - front.dz * out, z: front.z + front.dz * along + front.dx * out, along, out });
  const found = [];
  for (let k = 0; k < 110; k++) {
    const p = at(1.5 - 11.5 * hash(`${name}|${k}|a`), 2.2 + 3.6 * hash(`${name}|o|${k}`));
    // (the ways in to the doors stay free)
    if (p.out < 3.4 && DOORS.slice(0, 2).some((d) => Math.abs(p.along - (d.z - FRONT)) < 0.6)) continue;
    p.fit = fit(p.x, p.z, at(p.along, 1.9));
    if (p.fit) found.push(p);
  }
  found.sort((a, b) => b.fit - a.fit);
  const spots = [];
  for (const slack of [1, 0.55]) {
    for (const p of found) {
      if (spots.length >= count) return spots;
      if (spots.includes(p) || spots.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.0 || (Math.abs(q.out - p.out) < 0.3 * slack && Math.abs(q.along - p.along) < 2.6 * slack))) continue;
      spots.push(p);
    }
  }
  return spots;
}

/** Where the door `k` (js/citaro.js DOORS) of a bus standing at (x, z), heading yaw, is `out` m from its middle line; `half`: from its middle to its front */
export function doorAt(b, k, out, half = FRONT, to = {}) {
  const s = Math.sin(b.yaw), c = Math.cos(b.yaw), along = DOORS[k].z + half - FRONT;
  to.x = b.x + s * along - c * out; to.z = b.z + c * along + s * out;
  return to;
}
/** The doors for people at `list` ([{ x, z }]), who goes first at each: [{ who, door, after (s) }], the nearest first */
export function boardingOrder(list, b, half = FRONT) {
  const doors = [0, 1].map((k) => doorAt(b, k, 1.5, half)), queue = [0, 0];
  return list.map((p, who) => { const d = doors.map((q) => Math.hypot(q.x - p.x, q.z - p.z)), door = d[0] <= d[1] ? 0 : 1; return { who, door, d: d[door] }; })
    .sort((p, q) => p.d - q.d).map(({ who, door }) => ({ who, door, after: 0.1 + STOPS.gap * queue[door]++ + door * 0.15 }));
}

// --- The people ---------------------------------------------------------------------------------------------------------------
/** One of the pedestrians' crowd (phones): a figure without a mesh of its own */
class CrowdFigure extends Figure {
  constructor() { super({ blank: null }, 0, { model: null }); }
  dress() {}
  /** Another person: their seed dresses them */
  become(seed) {
    const female = hash(`${seed}f`) < 0.5;
    this.rig = new PersonRig({ seed: 1 + 90 * hash(`${seed}s`), scale: (female ? 0.91 : 0.97) + 0.1 * hash(`${seed}t`), female, girth: 0.9 + 0.24 * hash(`${seed}g`), ...rollHairstyle(0.1 + 0.9 * hash(`${seed}h`), female) });
    this.moodNow = null;
  }
}

const _t = new THREE.Vector3(), _e = new THREE.Vector3(), _hand = new THREE.Vector3();

/**
 * `group`: where their meshes go; `groundAt(x, z)`; `fit(x, z)`: waitingSpots'; `guests`: the pedestrians' (phones); `winter()`.
 * waitAt(front, name) the people of a stop, board(), pass(), hail(spot), enter(car), leave(car), clear(), update(dt, v).
 */
export function createStopPeople({ group, groundAt, fit, guests = null, winter = () => false }) {
  const all = []; // { f, i, state: 'free' | 'wait' | 'board' | 'stay' | 'hail' | 'car' | 'flee', ... }
  const crowd = MOBILE && !!guests; // (no crowd to be had: nobody, rather than another set of meshes on a phone)
  const first = DRIVERS[Math.floor(Math.random() * DRIVERS.length)] % PEOPLE; // (who is made first: the taxi's guest is not always the same)
  let cast = null, making = 0, stop = null, wanted = 0, waiting = null, rider = null, t = 0, clips = null;
  const v = { x: 0, z: 0, y: 0, yaw: 0, half: FRONT, speed: 0, bus: false, halfW: 1.3 };

  function make() {
    const i = (all.length + first) % PEOPLE, who = TRAVELLERS[i];
    let f;
    if (crowd) {
      f = new CrowdFigure();
      clips ??= loadPersonClips().catch(() => null);
      clips.then((lib) => { f.clips = lib; });
    } else {
      cast ??= Object.assign(new Cast({ group, cleanups: [] }, PEOPLE), { passersBy: true });
      const season = winter() ? 'winter' : 'summer';
      f = cast.add({ model: who.model, outfit: `stop${i}${season}`, seed: 0.13 + 0.17 * i, tall: who.tall, female: who.model[0] === 'f' });
      f.mesh.name = `SideIncome waiting ${i}`;
      f.season = season;
    }
    const p = { f, i, state: 'free', x: 0, z: 0, yaw: 0, home: 0, wait: 0, door: 0, partner: null, dyed: null, look: null, colours: null, holds: null, turn: 1 };
    if (crowd) guests.add(p.guest = { rig: f.rig, x: 0, z: 0, shown: false });
    all.push(p);
    return p;
  }
  /** Dressed for the season (the geometry anew, from the model that is there already) */
  function dress(p) {
    const season = winter() ? 'winter' : 'summer', { f } = p, who = TRAVELLERS[p.i];
    if (crowd || f.season === season) return;
    f.season = season;
    f.wears = `stop${p.i}${season}`; f.outfit = OUTFITS[f.wears];
    if (f.body) { f.dress(); return; }
    if (f.waiting) return; // (they put it on with their body, js/mission-people.js clothe())
    loadPersonModel(who.model).then((m) => { if (f.season === season) f.dress(m.geometry, m.map, false, m.female); }).catch(() => {});
  }
  /** Who is there at `key` (a stop's name, a hail): the colours of their clothes, what they have with them */
  function outfit(p, key) {
    if (crowd) { p.f.become(`${key}${p.i}`); p.guest.rig = p.f.rig; p.f.rig.setClips(null); return; }
    dress(p);
    const w = TRAVELLERS[p.i][p.f.season], h = (s) => hash(`${key}|${p.i}|${s}`), pick = (list, s) => list[Math.floor(h(s) * list.length)];
    p.colours = { top: pick(w.tops, 'top'), legs: pick(w.legs, 'legs') };
    p.dyed = null;
    const has = Object.fromEntries(['skis', 'stick', 'pack'].map((k) => [k, h(k) < (w.carries[k] || 0)]));
    p.f.wear({ skis: has.skis, poles: has.stick, pack: has.pack });
    p.holds = has.skis ? HOLD.skis : has.stick ? HOLD.stick : null;
    p.steady = undefined;
  }
  /** The dye into the material that is worn now (another once the model has come, or with the season) */
  function dye(p) {
    const { dye: d } = p.f.mesh.material.userData, { top, legs } = p.colours, o = p.f.outfit;
    p.dyed = p.f.mesh.material;
    d.use.value.x = top === null ? 0 : 1; d.use.value.y = legs === null ? 0 : 1;
    if (top !== null) { d.top.value.setHex(top); d.top2.value.setHex(o.top2 ?? top); }
    if (legs !== null) d.legs.value.setHex(legs);
  }
  const free = (p) => { p.state = 'free'; p.f.shown = false; p.partner = null; if (p.guest) p.guest.shown = false; };
  function put(p, x, z, yaw, state) {
    p.state = state; p.x = x; p.z = z; p.yaw = p.home = yaw; p.wait = 0; p.partner = null;
    p.f.place(x, z, yaw, ground);
    p.f.shown = true;
    p.f.lookYaw = p.f.lookPitch = p.f.lookW = 0;
    if (p.guest) { p.guest.rig = p.f.rig; p.guest.shown = true; }
  }
  // the ground under them; in the bus's door its floor
  function ground(_, x, z) {
    if (v.bus && v.boarding) {
      const s = Math.sin(v.yaw), c = Math.cos(v.yaw), dx = x - v.x, dz = z - v.z;
      if (Math.abs(dx * c - dz * s) < v.halfW + 0.05 && Math.abs(dx * s + dz * c) < v.half) return v.y + STOPS.floor;
    }
    return groundAt(x, z);
  }

  /** The people of the stop `waiting` onto their places, as many as there are figures for now */
  function gather() {
    const { front, name } = waiting, have = all.filter((p) => p.state === 'wait').length;
    if (have >= wanted) return;
    // (nobody left behind is taken away before one's eyes: only those farther than the new stop is)
    const idle = all.filter((p) => p.state === 'free').sort((a, b) => hash(`${name}${a.i}`) - hash(`${name}${b.i}`));
    if (!waiting.spots) {
      waiting.spots = waitingSpots(front, name, wanted, fit);
      wanted = waiting.spots.length;
      waiting.next = 0;
    }
    const road = Math.atan2(front.dz, -front.dx);
    for (const p of idle) {
      const s = waiting.spots[waiting.next];
      if (!s) return;
      const k = waiting.next++;
      outfit(p, name);
      // (towards the road and where the bus comes from, every one another way)
      put(p, s.x, s.z, road + 1.0 * hash(`${name}y${k}`) * (hash(`${name}w${k}`) < 0.7 ? -1 : 1) - 0.25, 'wait');
      p.turn = 0.5 + hash(`${name}t${k}`); p.key = name;
      // two who know each other
      const other = all.find((q) => q !== p && q.state === 'wait' && !q.partner && q.key === name && Math.hypot(q.x - p.x, q.z - p.z) < 2.3);
      if (other && hash(`${name}pair${k}`) < 0.6) {
        p.partner = other; other.partner = p;
        p.home = Math.atan2(other.x - p.x, other.z - p.z); other.home = p.home + Math.PI;
      }
    }
  }

  const people = {
    all,
    get boarding() { return all.some((p) => p.state === 'board'); },
    get waiting() { return all.filter((p) => p.state === 'wait').length; },
    /** The next stop: `front` where the bus's front will stand ({ x, z, dx, dz }), null: none. Who is still at the last one stays there */
    waitAt(front, name) {
      if (stop === name && front) return;
      people.pass();
      stop = front ? name : null;
      waiting = front ? { front, name } : null;
      wanted = front ? Math.min(PEOPLE, (MOBILE ? 1 : 2) + Math.floor(hash(name) * (MOBILE ? 2 : 4))) : 0;
    },
    /** The bus stands with its doors open: in with them */
    board() {
      const list = all.filter((p) => p.state === 'wait');
      for (const { who, door, after } of boardingOrder(list, v, v.half)) Object.assign(list[who], { state: 'board', door, wait: after, inside: false, partner: null });
    },
    /** The bus is gone, or has left the stop out: who has not got in looks after it */
    pass() { for (const p of all) if (p.state === 'wait') { p.state = 'stay'; p.partner = null; } },
    /** Someone at the roadside waves for the taxi */
    hail(spot) {
      if (!all.length) make();
      const p = all.find((q) => q.state === 'free') || all[0];
      outfit(p, `taxi${Math.round(spot.x)},${Math.round(spot.z)}`);
      if (p.holds === HOLD.skis) { p.holds = null; p.f.wear({ skis: false }); } // (no taxi for skis; the waving arm is free)
      put(p, spot.x, spot.z, spot.yaw, 'hail');
      return p;
    },
    /** ... and gets in (`car`: { x, z, yaw, halfW, halfL }) */
    enter(car) {
      for (const p of all) if (p.state === 'hail') Object.assign(rider = p, { state: 'car', wait: 0, car, side: (p.x - car.x) * Math.cos(car.yaw) - (p.z - car.z) * Math.sin(car.yaw) > 0 ? 1 : -1 });
    },
    /** Set down: the passenger beside the car, off to the kerb */
    leave(car) {
      const p = rider;
      rider = null;
      if (!p || p.state !== 'free') return;
      const s = Math.sin(car.yaw), c = Math.cos(car.yaw), at = (out, along) => ({ x: car.x - c * out + s * along, z: car.z + s * out + c * along });
      const a = at(car.halfW + 0.55, -0.5);
      put(p, a.x, a.z, car.yaw - Math.PI / 2, 'stay');
      let b = null; // (the first free place to the right: the sidewalk rather than the road)
      for (const out of [3, 4, 2.4, 5]) { const q = at(car.halfW + out, 1.2), good = fit(q.x, q.z); if (good && (!b || good > b.good)) b = { ...q, good }; }
      if (b) { p.x = b.x; p.z = b.z; }
      p.home = car.yaw + Math.PI / 2 - 0.4;
    },
    /** The driver whose vehicle is taken, out at (x, z): a moment shouting after it with the fist up, then off along (dx, dz);
     *  false: nobody to play them (js/gta-takeover.js) */
    flee(x, z, dx, dz) {
      if (MOBILE && !crowd) return false;
      const p = all.find((q) => q.state === 'flee') || all.find((q) => q.state === 'free' && (crowd || DRIVERS.includes(q.i))) || (all.length < PEOPLE ? make() : all.find((q) => q.state === 'free'));
      if (!p) return false;
      outfit(p, `driver${Math.round(x)},${Math.round(z)}`);
      if (p.holds || !crowd) { p.holds = null; p.f.wear({ skis: false, poles: false, pack: false }); }
      put(p, x, z, Math.atan2(-dx, -dz), 'flee');
      p.dx = dx; p.dz = dz; p.from = { x: x - dx * 2, y: groundAt(x, z) + 1.2, z: z - dz * 2 }; // (where the vehicle stood)
      return true;
    },
    /** The taxi is cancelled, a mission starts: nobody is there */
    clear() { for (const p of all) free(p); stop = waiting = rider = null; wanted = 0; },
    /** Whoever waves gives up */
    unhail() { for (const p of all) if (p.state === 'hail') { p.state = 'stay'; } },

    /**
     * Every frame. `o`: the player's vehicle { x, z, y, yaw, speed, half (middle to front), halfW, bus }, or null on foot; (x, z)
     * the player
     */
    update(dt, o, x, z) {
      t += dt;
      if (o) Object.assign(v, o);
      v.boarding = people.boarding;
      if (waiting) {
        const near = Math.hypot(waiting.front.x - x, waiting.front.z - z) < STOPS.show;
        // (one figure at a time, a moment apart: each is some milliseconds' work)
        if (near && all.length < Math.max(wanted, 1) && t > making) { making = t + 0.25; make(); }
        if (near) gather();
      }
      let any = false;
      for (const p of all) {
        if (p.state !== 'free') step(p, dt, o, x, z);
        any ||= p.f.shown || p.f.warm > 0;
      }
      if (cast && any) cast.flush();
    }
  };

  function step(p, dt, o, px, pz) {
    const { f } = p, d = Math.hypot(f.x - px, f.z - pz);
    if (p.state === 'stay' && d > STOPS.leave) { free(p); return; }
    if (!crowd) {
      if (p.colours && p.dyed !== f.mesh.material) dye(p);
      f.mesh.castShadow = d < 70;
      // (with skis or a stick in the hand only the quiet stance: the clips' gestures want both hands)
      if (f.clips && p.steady !== !!p.holds) { p.steady = !!p.holds; f.rig.setClips(p.holds ? [f.clips.idle(!!f.rig.female)[3]] : f.clips.idle(!!f.rig.female)); f.moodNow = 'idle'; }
    } else if (f.clips && !f.rig.clips) f.rig.setClips(f.clips.idle(!!f.rig.female));
    const busD = o ? Math.hypot(v.x - f.x, v.z - f.z) : Infinity, toBus = Math.atan2(v.x + Math.sin(v.yaw) * (v.half - 1) - f.x, v.z + Math.cos(v.yaw) * (v.half - 1) - f.z);
    let look = null, yaw = p.home, wave = false;
    if (p.state === 'board' && o && Math.abs(v.speed) > 0.9) p.state = 'stay'; // (off without them)
    if (p.state === 'board') {
      p.wait -= dt;
      if (p.wait > 0) { stand(p, dt, turnTowards(f.yaw, toBus, dt * 2.5)); look = eyes(); } else {
        // to before the door, then straight in
        const s = Math.sin(v.yaw), c = Math.cos(v.yaw), out = -((f.x - v.x) * c - (f.z - v.z) * s);
        doorAt(v, p.door, p.inside ? 0.2 : v.halfW + 0.55, v.half, _t);
        const left = Math.hypot(_t.x - f.x, _t.z - f.z);
        if (!p.inside && left < 0.3) p.inside = true;
        // (no slowing down at the point before the door: on through it)
        const go = Math.min(1, dt * STOPS.brisk / Math.max(left, 0.01)) * Math.min(1, (p.pace = Math.min(1, (p.pace || 0.2) + dt * 3)));
        f.step(dt, f.x + (_t.x - f.x) * go, f.z + (_t.z - f.z) * go, turnTowards(f.yaw, Math.atan2(_t.x - f.x, _t.z - f.z), dt * 7), ground);
        if (out < STOPS.aboard) { p.pace = 0; free(p); return; }
      }
    } else if (p.state === 'car') {
      const { car } = p, s = Math.sin(v.yaw), c = Math.cos(v.yaw);
      p.wait += dt;
      if (!o || p.wait > 4 || Math.abs(v.speed) > 1.8) { free(p); return; }
      // (the rear door on their side)
      const side = p.side * (car.halfW + 0.35), left = f.walk(dt, v.x + c * side - s * 0.75, v.z - s * side - c * 0.75, 2.6, v.yaw - p.side * Math.PI / 2, ground);
      if (left < 0.25) { free(p); return; }
    } else if (p.state === 'flee') {
      p.wait += dt;
      if (p.wait < 1.3) { f.step(dt, f.x, f.z, p.home, ground); look = p.from; wave = true; } else {
        const v0 = Math.min(1, (p.wait - 1.3) * 2) * 2.1 * dt;
        f.step(dt, f.x + p.dx * v0, f.z + p.dz * v0, turnTowards(f.yaw, Math.atan2(p.dx, p.dz), dt * 6), ground);
        if (p.wait % 3 > 2.2) look = p.from; // (a look back now and then)
        if (p.wait > 9) { p.state = 'stay'; p.x = f.x; p.z = f.z; p.home = f.yaw; }
      }
    } else {
      // standing: at ease, in talk, or with an eye on the bus
      const comes = o && p.state === 'wait' && busD < STOPS.turn && Math.abs(v.speed) > 0.3;
      if (p.state === 'wait') {
        if (p.partner && busD < STOPS.turn * 0.7) { p.partner.partner = null; p.partner = null; p.home = Math.atan2(v.x - f.x, v.z - f.z); }
        if (p.partner) { look = head(p.partner); if (!p.holds) f.mood(((t / 5.3 + p.i) | 0) % 2 === (p.i < p.partner.i ? 0 : 1) ? 'talk' : 'listen'); } else {
          if (f.moodNow === 'talk' || f.moodNow === 'listen') f.mood('idle');
          if (o && busD < STOPS.see) look = eyes();
          // (the body half round to it, each in their own time; the feet follow in small steps)
          if (o && busD < STOPS.turn) yaw = p.home + Math.max(-1.0, Math.min(1.0, wrap(toBus - p.home) * 0.75));
        }
        // (the bus comes over the kerb: back from it)
        if (comes || busD < 9) {
          const s = Math.sin(v.yaw), c = Math.cos(v.yaw), dx = p.x - v.x, dz = p.z - v.z, side = dx * c - dz * s, along = dx * s + dz * c, room = v.halfW + 0.55;
          if (Math.abs(side) < room && Math.abs(along) < v.half + 1) { const by = (side > 0 ? room : -room) - side; p.x += c * by; p.z -= s * by; }
        }
      } else if (p.state === 'stay') {
        if (o && v.bus && busD < STOPS.leave) { look = eyes(); yaw = toBus; } else if (o && busD < 25) look = eyes();
      } else if (p.state === 'hail') { yaw = toBus; look = eyes(); wave = d < 200; }
      stand(p, dt, turnTowards(f.yaw, yaw, dt * 1.6 * p.turn));
    }
    f.look(dt, look, 0.85);
    if (p.holds) {
      const s = Math.sin(f.rig.yaw), c = Math.cos(f.rig.yaw), k = f.rig.s, [ax, ay, az] = p.holds.at, [ex, ey, ez] = p.holds.elbow, y = ground(null, f.x, f.z);
      f.reach(1, _hand.set(f.x + (c * ax + s * az) * k, y + ay * k, f.z + (-s * ax + c * az) * k), _e.set(c * ex + s * ez, ey, -s * ex + c * ez));
    }
    if (wave) f.reach(p.holds ? 0 : 1, waveTarget(_hand, f, ground(null, f.x, f.z), t + p.i, p.holds ? 0 : 1), waveElbow(_e, f, p.holds ? 0 : 1), 0.95);
    if (p.guest) { p.guest.x = f.x; p.guest.z = f.z; p.guest.shown = f.shown; }
  }
  const stand = (p, dt, yaw) => {
    if (Math.hypot(p.x - p.f.x, p.z - p.f.z) > 0.06) p.f.walk(dt, p.x, p.z, 1.4, yaw, ground);
    else p.f.step(dt, p.f.x, p.f.z, yaw, ground);
  };
  // the driver behind the windscreen; another's face
  const eyes = () => _t.set(v.x + Math.sin(v.yaw) * (v.half - 1), v.y + (v.bus ? 1.9 : 1.3), v.z + Math.cos(v.yaw) * (v.half - 1));
  const head = (p) => _t.set(p.f.x, ground(null, p.f.x, p.f.z) + 1.6 * p.f.rig.s, p.f.z);
  return people;
}
