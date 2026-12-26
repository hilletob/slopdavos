import { updateCheckpoints } from './missions-data-snow.js';
import { aheadOf, archesOn, createLine, nearLine, placeOn } from './flow-line.js';
import { msg } from './messages.js';

// js/missions-data-bike.js
// The bike race down the Chüggelibahn and the Bolgen Trail (mtb-race): the trail as a machine has built it and the race
// down it, three.js-free (js/missions-bike.js draws and runs it, tests/missions-bike.test.mjs rides it with bots).
//
// How it is built and ridden: js/flow-line.js; here its shape, what stands on it, and the race.

// The Chüggelibahn (OSM w1424744532, w1427914213, w424165931) from the Ischalp middle station's meadow and the Bolgen
// Trail (w973018088) down to Bolgen Plaza, 2.75 km, ~390 m of drop, simplified to 1.2 m
export const MTB_TRAIL = [
  270.2,924.2,278.3,917.2,278.8,912.9,268.6,909.4,256.4,910.8,251.7,908.5,252.9,903.4,261.7,899.7,262.9,896.6,253.7,
  894.4,250.1,895.9,245.5,901.4,242.8,901.8,240,899.5,243,887,249.4,882,258.1,881,259.5,879.2,258.3,876.3,247.7,874,
  236.1,880.8,228.2,882.5,227.3,880.4,229.6,876.6,235.4,871.5,241.4,869.7,243,866,239.2,865,223.1,869.3,219.9,867.3,
  219.7,862.4,231.1,855.6,237.2,855.3,237.5,852.9,232.4,849.9,208.4,845.8,220.7,836.9,230.5,834,229.7,831.5,225.5,
  830.2,211.3,832,208.1,829.9,207.8,821.6,212.8,816.7,207.2,812.1,207.6,809.7,215.8,806.8,229.7,809.6,233,808.3,228.8,
  803.6,216.5,798,215.2,793.5,219.6,792.8,234.3,800.7,240.2,799.9,239.4,796.8,232,790.6,224.7,780.2,198,772.2,182.3,
  775.4,172.7,781.5,142.1,792,139.9,797,142.9,809.2,140.3,815.4,135.3,820.3,128.9,823,123.9,822.7,123.1,819.7,126.9,
  812.8,126,810.8,122.8,810.8,112.4,824.1,101.8,829.2,94.2,835.7,85.6,836.7,78.7,840.2,73.9,839.2,44,851.1,46.4,838.3,
  53,826.5,76.1,808.8,71.9,805.5,57.7,810.6,41.2,812.7,4.7,833.1,2.7,844.7,-6.7,868.3,-25.6,888,-38.3,907.8,-52.2,923,
  -68.7,949.9,-75.3,964.9,-78,992.7,-77.5,1003.7,-68,1027.5,-68.9,1033.7,-71.4,1034,-80.9,1026.3,-95.3,999.9,-101.1,
  971.9,-95.1,942.8,-95.9,939.7,-99.6,939.3,-102.7,944.6,-109.6,963.4,-113.2,987.2,-121.8,993.2,-128.9,982.8,-133.4,
  966.8,-131.4,919.7,-127,908.2,-125.9,893.6,-119.1,879.9,-118.7,874.2,-121.8,867.5,-122.4,859.6,-111,835.4,-113.2,
  824.2,-109.9,811.1,-104.1,805.6,-100.5,797.7,-100.2,787.3,-92.3,762.9,-87.4,752.6,-73.1,739.8,-63.7,725.9,-51.8,
  714.3,-48.8,677.5,-43.3,659.5,-31.2,640.8,-20.6,617.9,-18.4,609.1,-11.1,598.9,-12.6,596.8,-15.6,597.6,-46.2,628.3,
  -61.5,637.4,-77.3,656.1,-96,686.1,-108.3,694,-117.8,705.7,-130.4,715.2,-153.8,746,-156.7,747.4,-159,746.5,-159.1,
  743.1,-139.7,700.6,-133.1,675.9,-124.1,652.6,-123.8,625.7,-116.6,598.4,-119.2,597.4,-143.5,622.1,-149.1,632.5,-150.4,
  648.5,-181,695.1,-190.2,704.2,-193.6,703.6,-194.2,701.6,-192.6,696.4,-194.2,690.8,-202.6,690.4,-208.7,686.1,-211.5,
  674.7,-207.5,662.5,-209.6,658.7,-215.1,660.5,-223.3,670.5,-227.9,671.1,-230.1,667.6,-227.2,653.8,-230.6,650.7,-237.3,
  657.2,-248.1,660.7,-254.4,669.2,-257.5,668.4,-251.9,650.7,-246,642.6,-247.1,640,-258.7,644.3,-264.9,644.5,-282.9,
  659.4,-287.6,670.9,-289.4,668.7,-284.5,656.3,-287.6,655.3,-296.4,666.3,-329.1,689.3,-342.1,701.8,-344.1,697.3,-341,
  685,-342.8,681.6,-361.3,691.8,-363.7,691.6,-364.8,689.3,-360.3,677.5,-361.4,674.6,-370.6,677.6,-378.4,682.5,-382.8,
  682.8,-382.5,676.1,-374.6,664.1,-376.3,659.7,-379.8,659.5,-401.7,672.4,-403.4,668.9,-395.9,657.7,-397.2,655.3,-413.6,
  659.7,-423.1,660.4,-458.7,642.2,-476.3,644,-489.4,640.9,-498.5,629.4
];

export const TRAIL = {
  step: 0.5, // m between two rows of the grid
  round: { step: 1, reach: 3, passes: 400, radius: 3.3 }, // (the corners)
  half: 1.5, // m of level trail either side of the middle
  wall: 1.5, // m more on the outside of a bend, all of it wall
  high: 1.6, // m: the wall's rim over the trail
  bend: [1 / 30, 1 / 10] // curvature at which the wall begins, and has its full height
};

/** Rollers: waves of `long` m; a table: up its lip, over its top, down its landing */
export const ROLLER = { long: 6.6, high: 0.42 };
export const TABLES = [
  { lip: 5, top: 4.5, down: 10, high: 0.8 },
  { lip: 5.5, top: 6, down: 12, high: 1.05 },
  { lip: 6, top: 7.5, down: 13, high: 1.3 }
];

let plan = null;
export const flowCourse = () => (plan ??= createLine(MTB_TRAIL, { shape: TRAIL, roller: ROLLER, tables: TABLES }));
/** Whether (x, z) lies on the trail or close beside it (js/city-grid.js: no trees on it) */
export function nearFlowTrail(x, z, reach = 4.2, not = NaN) { return x > -560 && x < 330 && z > 560 && z < 1090 && nearLine(flowCourse(), x, z, reach, not); }
export const MTB_CRASH_MS = 5000;

// --- The race ----------------------------------------------------------------------------------------------------------------
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);
/** m along the trail where the Chüggelibahn ends and the Bolgen Trail begins */
export const BOLGEN_TRAIL_S = () => flowCourse().length - 545;
let gates = null;
/** The arches: every ~150 m, each on level, straight trail nearby, the last at the finish: [{ i, x, z, tx, tz, s }] */
export const mtbCheckpoints = () => (gates ??= archesOn(flowCourse(), 150)).map((g) => ({ ...g }));

/** What to do now, for whoever rides it for the first time */
export function rideHint(r) {
  if (!r) return null;
  if (r.crashT > 0) return msg('Crash! +{s} s', 'Sturz! +{s} s', { s: MTB_CRASH_MS / 1000 });
  if (r.off) return 'In the grass: steer back onto the trail';
  if (r.over > 1.8) return 'Too fast for the bend: brake (S)';
  const next = aheadOf(flowCourse(), r);
  if (r.air) return 'In the air: hold Space for a style, let go before the landing';
  if (next === 'table') return 'A jump: hold Space, let go on the lip';
  if (next === 'roller') return 'Waves: press Space down each back';
  return null;
}
const mtbSection = (id, title, toS) => ({
  id, title,
  check(ctx, state) {
    const end = toS(), last = state.cps.reduce((q, cp, i) => (cp.s <= end + 1 ? i : q), 0), n = state.cps.length, cp = state.cps[state.next], c = state.crashes, s = (c * MTB_CRASH_MS) / 1000;
    const text = msg('Arch {n}/{of} · {d}{pen}', (p) => `Bogen ${p.n}/${p.of} · ${p.d}${p.c ? ` · ${p.c} ${p.c === 1 ? 'Sturz' : 'Stürze'} (+${p.s} s)` : ''}`,
      { n: Math.min(n, state.next + 1), of: n, d: cp ? fmtDist(Math.hypot(cp.x - ctx.x, cp.z - ctx.z)) : '', pen: c ? ` · ${c} ${c === 1 ? 'crash' : 'crashes'} (+${s} s)` : '', c, s });
    const hint = ctx.mode !== 'cyclist' ? 'Back onto the bike' : state.ride && state.ride.s < 700 || state.ride?.crashT > 0 || state.ride?.off || state.ride?.over > 1.8 ? rideHint(state.ride) : null;
    return { done: state.next > last, progress: state.next / n, text, target: cp ? { x: cp.x, z: cp.z, r: 6, style: 'plain' } : null, hint };
  }
});

export const MTB_MISSION = {
  id: 'mtb-race',
  board: 'mtb-race-2',
  title: 'Downhill race: Ischalp to Bolgen',
  intro: 'The bike race of the summer: from the Ischalp down the Chüggelibahn flow trail and the Bolgen Trail to Bolgen Plaza, 2.6 km and almost 400 m of drop. The banked walls carry you through the bends: the faster, the higher up. Hold Space down the back of each wave for speed, and let go of it on the lip of a jump to fly further. Too fast over a rim: a fall, 5 s.',
  mode: 'cyclist',
  season: 'summer',
  time: 'midday',
  features: ['mtb'],
  // (tests/missions-bike.test.mjs's riders on the real slope: W held and nothing else 218 s; the pumps found, no styles 210 s; everything 205 s)
  bonusMs: 214000,
  medals: { gold: 214000, silver: 232000, bronze: 320000 },
  colour: '#2fb344',
  icon: 'bike',
  finish: 'Bolgen Plaza: dusty, muddy, done. The bike gets a wash.',
  pin: { x: -486, z: 618 },
  get start() { const p = placeOn(flowCourse(), 0, 0); return { x: p.x, z: p.z, heading: p.h }; },
  props: [],
  createState() { return { cps: mtbCheckpoints(), next: 0, skipped: null, crashes: 0, penaltyMs: 0, ride: null }; },
  update(ctx, state) {
    if (ctx.mode === 'cyclist') updateCheckpoints(state, ctx.x, ctx.z, 8);
  },
  summary(state) {
    const r = state.ride || {};
    return [
      msg('{n} {crashes}{pen} · top speed {v} km/h', (q) => `${q.n} ${q.n === 1 ? 'Sturz' : 'Stürze'}${q.pen} · Höchsttempo ${q.v} km/h`,
        { n: state.crashes, crashes: state.crashes === 1 ? 'crash' : 'crashes', pen: state.crashes ? ` (+${(state.crashes * MTB_CRASH_MS) / 1000} s)` : '', v: Math.round((r.top || 0) * 3.6) }),
      msg('{p} waves pumped · {j} jumps, longest {t} s · {b} bends without the brakes', '{p} Wellen gepumpt · {j} Sprünge, längster {t} s · {b} Kurven ohne Bremse', { p: r.pumps || 0, j: r.jumps || 0, t: (r.best || 0).toFixed(1), b: r.clean || 0 })
    ];
  },
  objectives: [
    mtbSection('chueggelibahn', 'Down the Chüggelibahn', BOLGEN_TRAIL_S),
    mtbSection('bolgen', 'Bolgen Trail to the finish', () => Infinity)
  ]
};
export const BIKE_MISSIONS = [MTB_MISSION];
