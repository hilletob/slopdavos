// tools/character/shapes.mjs
// MakeHuman's body in the game's measures: every base vertex and the 57 joints (js/character/skeleton.js) of each body
// (woman, man, girl, boy, old, broad, slim), its limbs brought to the lengths PersonRig walks with, the head as big as it
// is against the legs (a child's is a third bigger). What is bound to the base mesh (clothes, hair, eyes) follows it.
import { baseMesh, centre, rig, shaped } from './mh.mjs';
import { ANKLE, B, BONES, BONE_NAMES, FOREARM, HIP_X, HIP_Y, HEAD_JOINT, SHIN, SHOULDER, THIGH, TOE, UPPER_ARM } from '../../js/character/skeleton.js';

const M = 'macrodetails/';
const race = (sex, age, w = 1) => ({ [`${M}caucasian-${sex}-${age}`]: w });
const old = (sex) => ({ ...race(sex, 'young', 0.42), ...race(sex, 'old', 0.58) });
export const SHAPES = {
  man: { female: 0, w: { ...race('male', 'young'), [`${M}universal-male-young-minmuscle-averageweight`]: 0.25 } },
  woman: { female: 1, w: race('female', 'young') },
  boy: { female: 0, w: race('male', 'child') },
  girl: { female: 1, w: race('female', 'child') },
  oldMan: { female: 0, w: old('male') },
  oldWoman: { female: 1, w: old('female') },
  broadMan: { female: 0, w: { ...race('male', 'young'), [`${M}universal-male-young-averagemuscle-maxweight`]: 0.62 } },
  broadWoman: { female: 1, w: { ...race('female', 'young'), [`${M}universal-female-young-averagemuscle-maxweight`]: 0.55 } },
  slimMan: { female: 0, w: { ...race('male', 'young'), [`${M}universal-male-young-averagemuscle-minweight`]: 0.5 } },
  slimWoman: { female: 1, w: { ...race('female', 'young'), [`${M}universal-female-young-averagemuscle-minweight`]: 0.5 } }
};

// MakeHuman's 163 bones on the 57
const GROUPS = (() => {
  const map = new Map(), put = (to, ...names) => names.forEach((n) => map.set(n, B[to]));
  put('pelvis', 'root', 'pelvis.L', 'pelvis.R', 'spine05');
  put('spine', 'spine04', 'spine03');
  put('chest', 'spine02', 'spine01', 'breast.L', 'breast.R');
  put('neck', 'neck01', 'neck02', 'neck03');
  for (const s of 'LR') {
    put(`eye${s}`, `eye.${s}`);
    put(`clavicle${s}`, `clavicle.${s}`, `shoulder01.${s}`);
    put(`upperArm${s}`, `upperarm01.${s}`); put(`upperArmTwist${s}`, `upperarm02.${s}`);
    put(`forearm${s}`, `lowerarm01.${s}`); put(`forearmTwist${s}`, `lowerarm02.${s}`);
    put(`hand${s}`, `wrist.${s}`, ...[1, 2, 3, 4].map((k) => `metacarpal${k}.${s}`));
    for (let f = 1; f <= 5; f++) for (let j = 1; j <= 3; j++) put(`finger${f}${j}${s}`, `finger${f}-${j}.${s}`);
    put(`thigh${s}`, `upperleg01.${s}`, `upperleg02.${s}`); put(`shin${s}`, `lowerleg01.${s}`, `lowerleg02.${s}`);
    put(`foot${s}`, `foot.${s}`);
    for (let f = 1; f <= 5; f++) for (let j = 1; j <= 3; j++) put(`toe${s}`, `toe${f}-${j}.${s}`);
  }
  return map;
})();
const R = rig();
/** Per base vertex: [[bone, weight] …] of the 59, the four strongest, summing to 1 */
export const WEIGHTS = (() => {
  const n = baseMesh().pos.length / 3, all = Array.from({ length: n }, () => new Map());
  for (const [name, list] of R.weights) { const b = GROUPS.get(name) ?? B.head; for (const [v, w] of list) all[v].set(b, (all[v].get(b) || 0) + w); }
  return all.map((m) => { const l = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((t, x) => t + x[1], 0) || 1; return l.length ? l.map(([b, w]) => [b, w / s]) : [[B.chest, 1]]; });
})();
// Where each of the 59 joints is on the MakeHuman body
const JOINT_OF = (n) => {
  const s = n.at(-1), k = n.slice(0, -1), f = /^finger(\d)(\d)$/.exec(k);
  if (f) return `finger${f[1]}-${f[2]}.${s}`;
  return { pelvis: 'spine05', spine: 'spine03', chest: 'spine02', neck: 'neck01', head: 'head', eyeL: 'eye.L', eyeR: 'eye.R' }[n]
    || `${{ clavicle: 'clavicle', upperArm: 'upperarm01', upperArmTwist: 'upperarm02', forearm: 'lowerarm01', forearmTwist: 'lowerarm02', hand: 'wrist', thigh: 'upperleg01', lap: 'upperleg01', shin: 'lowerleg01', foot: 'foot', toe: 'toe2-1' }[k]}.${s}`;
};

const sub = (a, b) => a.map((x, k) => x - b[k]), add = (a, b) => a.map((x, k) => x + b[k]), mul = (a, s) => a.map((x) => x * s), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), unit = (a) => mul(a, 1 / len(a));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Along `from` … onto `to`: the smallest turn, `k` times as long along it, `g` times as thick */
function limb(from, dir, to, dirTo, k, g) {
  const v = cross(dir, dirTo), c = dot(dir, dirTo), turn = (x) => add(add(mul(x, c), cross(v, x)), mul(v, dot(v, x) / (1 + c)));
  return (p) => { const d = sub(p, from), a = dot(d, dir); return add(to, turn(add(mul(sub(d, mul(dir, a)), g), mul(dir, a * k)))); };
}

/** { pos: every base vertex (m), joints: flat, g: m a MakeHuman unit on the head, female } */
export function fitted(shape, more = {}) {
  const { w, female } = SHAPES[shape], P = shaped({ ...w, ...more }), J = (n) => centre(P, R.bones.get(JOINT_OF(n)).head);
  const hip = J('thighL'), ankle = J('footL'), sh = J('upperArmL'), neck = J('neck'), g = (THIGH + SHIN) / (len(sub(J('shinL'), hip)) + len(sub(ankle, J('shinL'))));
  const S = SHOULDER[female];
  let floor = Infinity;
  for (let v = 0; v < 13380; v++) floor = Math.min(floor, P[v * 3 + 1]);
  const torso = (p) => {
    const t = (p[1] - hip[1]) / (sh[1] - hip[1]);
    return [p[0] * g, t > 0 ? HIP_Y + t * (S[1] - HIP_Y) : HIP_Y + (p[1] - hip[1]) * g, (p[2] - hip[2] - (sh[2] - hip[2]) * t) * g + S[2] * t];
  };
  const map = Array(BONES).fill(torso);
  const head = (p) => [p[0] * g, HEAD_JOINT[1] + (p[1] - neck[1]) * g, HEAD_JOINT[2] + (p[2] - neck[2]) * g];
  for (const n of ['neck', 'head', 'eyeL', 'eyeR']) map[B[n]] = head;
  for (const s of 'LR') {
    const side = s === 'L' ? 1 : -1, j = (n) => J(n + s), st = [side * S[0], S[1], S[2]];
    const u = sub(j('forearm'), j('upperArm')), f = sub(j('hand'), j('forearm')), ud = unit(u), fd = unit(f);
    const E = add(st, mul(ud, UPPER_ARM)), W = add(E, mul(fd, FOREARM));
    const upper = limb(j('upperArm'), ud, st, ud, UPPER_ARM / len(u), g), fore = limb(j('forearm'), fd, E, fd, FOREARM / len(f), g);
    map[B[`upperArm${s}`]] = map[B[`upperArmTwist${s}`]] = upper;
    map[B[`forearm${s}`]] = map[B[`forearmTwist${s}`]] = fore;
    const wrist = j('hand'), hand = (p) => add(W, mul(sub(p, wrist), g));
    map[B[`hand${s}`]] = hand;
    for (const n of BONE_NAMES) if (n.startsWith('finger') && n.endsWith(s)) map[B[n]] = hand;
    const off = sub(st, torso(j('upperArm')));
    map[B[`clavicle${s}`]] = (p) => add(torso(p), mul(off, Math.max(0, Math.min(1, (p[0] * side) / (sh[0])))));
    const hp = j('thigh'), kn = j('shin'), an = j('foot'), down = [0, -1, 0], t = sub(kn, hp), c = sub(an, kn);
    map[B[`thigh${s}`]] = limb(hp, unit(t), [side * HIP_X, HIP_Y, 0], down, THIGH / len(t), g * 0.95);
    map[B[`shin${s}`]] = limb(kn, unit(c), [side * HIP_X, ANKLE + SHIN, 0], down, SHIN / len(c), g);
    map[B[`lap${s}`]] = map[B[`thigh${s}`]];
    const toe = j('toe'), td = [toe[0] - an[0], 0, toe[2] - an[2]], a = Math.atan2(td[0], td[2]), kz = TOE[1] / len(td), ky = ANKLE / (an[1] - floor), ca = Math.cos(a), sa = Math.sin(a);
    const foot = (p) => { const d = sub(p, an); return [side * HIP_X + (d[0] * ca - d[2] * sa) * g, ANKLE + d[1] * ky, (d[0] * sa + d[2] * ca) * kz]; };
    map[B[`foot${s}`]] = map[B[`toe${s}`]] = foot;
  }
  const n = P.length / 3, pos = new Float64Array(n * 3);
  for (let v = 0; v < n; v++) {
    const p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
    for (const [b, k] of WEIGHTS[v]) { const q = map[b](p); for (let i = 0; i < 3; i++) pos[v * 3 + i] += q[i] * k; }
  }
  const joints = new Float64Array(BONES * 3);
  BONE_NAMES.forEach((name, b) => {
    let q = map[b](J(name));
    if (name.startsWith('toe')) q = [Math.sign(q[0]) * HIP_X, TOE[0], TOE[1]];
    if (name === 'neck') q = HEAD_JOINT;
    joints.set(q, b * 3);
  });
  return { shape, female, pos, joints, g, raw: P };
}
