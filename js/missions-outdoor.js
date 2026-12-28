import { PlayerCrowd } from './character/in-game.js';
import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { PersonRig, rollHairstyle } from './pedestrians.js';
import { peopleCrowd } from './character/street.js';
import { FISTS } from './character/hands.js';
import { Poser } from './mission-people.js';
import { edge, jumpHints, poseSkater, touchLabel } from './missions-ice.js';
import { hudHush, hudSay, timingBar } from './hud-kit.js';
import { cheerArms } from './missions-sport.js';
import {
  ROPE, ROPE_KINDS, ROPE_LADDER, ROPE_LEGS, ROPE_STATIONS, ropeAloft, ropePose, stepRope,
  POND, POND_POSTS, POND_RING, inPond, pondBankPoints, carabinersText
} from './missions-data-outdoor.js';
import { HOCKEY_FEATURES, HOCKEY_SITES } from './missions-hockey.js';

// js/missions-outdoor.js
// (hud-kit)
// The runtime of js/missions-data-outdoor.js, as features of js/missions.js (OUTDOOR_FEATURES, merged into its FEATURES):
//   ropePark   — the rope course in the Färich: posts on the real tree sites, decks, a ladder, the crossings (each one mesh
//                that swings with the walker's sway), the safety cables, the zipline with its mattress, the guide. On the
//                ground the player walks as ever (the controllers' own updatePerson); aloft personDriver and personPoser are
//                the course's (the skater's pose of js/missions-ice.js, without the blades).
//   the pond   — the Seehof Seeli frozen over, a site of the hockey match (js/missions-hockey.js, whose feature comes along
//                here): the pond's real outline as ice, snow banks, lanterns, boots and jackets for goal posts, the
//                spectators (js/pedestrians.js, mixed hair by rollHairstyle).
// Each is merged geometry on one shared-per-run vertex-colour material, built on entry; everything goes with the run's
// group and its cleanups (MissionRun.dispose).

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const live = (run) => run.phase === 'ready' || run.phase === 'running';
const standGround = (_o, x, z) => groundHeight(x, z);
const walkGround = (c, x, z, nearY) => c.getGroundHeight(x, z, 'person', nearY);

// --- Merged geometry: boxes, tubes, quads in one vertex-coloured buffer ------------------------------------------------
const _c = new THREE.Color();
class Mesher {
  constructor() { this.pos = []; this.col = []; }
  tri(a, b, c, colour) {
    _c.set(colour);
    this.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.col.push(_c.r, _c.g, _c.b);
  }
  quad(a, b, c, d, colour) { this.tri(a, b, c, colour); this.tri(a, c, d, colour); }
  /** A box centred on (x, y, z), `yaw` round y */
  box(x, y, z, sx, sy, sz, yaw, colour) {
    const s = Math.sin(yaw), co = Math.cos(yaw);
    const P = (a, b, c) => [x + a * sx * 0.5 * co + c * sz * 0.5 * s, y + b * sy * 0.5, z - a * sx * 0.5 * s + c * sz * 0.5 * co];
    const f = (p, q, r, u) => this.quad(p, q, r, u, colour);
    f(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1));
    f(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1));
    f(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1));
    f(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1));
    f(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1));
    f(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1));
  }
  /** A round bar from a to b (arrays [x, y, z]) */
  tube(a, b, r, colour, n = 5, r2 = r) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize();
    const v = new THREE.Vector3().crossVectors(d, u);
    const ring = (p, rad, i) => { const k = (i / n) * Math.PI * 2, c = Math.cos(k) * rad, s = Math.sin(k) * rad; return [p[0] + u.x * c + v.x * s, p[1] + u.y * c + v.y * s, p[2] + u.z * c + v.z * s]; };
    for (let i = 0; i < n; i++) this.quad(ring(a, r, i), ring(a, r, i + 1), ring(b, r2, i + 1), ring(b, r2, i), colour);
  }
  mesh(material, origin = null) {
    const g = new THREE.BufferGeometry();
    const a = new Float32Array(this.pos);
    if (origin) for (let i = 0; i < a.length; i += 3) { a[i] -= origin[0]; a[i + 1] -= origin[1]; a[i + 2] -= origin[2]; }
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    if (origin) m.position.set(origin[0], origin[1], origin[2]);
    m.frustumCulled = false;
    return m;
  }
}
const vertexMaterial = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide, ...o });

/** The point where a person's bone sits in the world (rig.pose: 8 floats a bone: quaternion, translation) */
const _boneQ = new THREE.Quaternion();
function bonePoint(rig, bone, out, up = 0) {
  const a = rig.pose, o = bone * 8;
  _boneQ.set(a[o], a[o + 1], a[o + 2], a[o + 3]);
  out.copy(rig.bind[bone]).multiplyScalar(rig.s);
  out.y += up;
  return out.applyQuaternion(_boneQ).add({ x: a[o + 4], y: a[o + 5], z: a[o + 6] });
}
const HEAD_BONE = 2, CHEST_BONE = 1;
const LADDER_OFF = 0.4, _turn = new THREE.Quaternion(); // (m: the climber in front of the ladder)
const _up = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3();

/** A unit bar (0..1 along +z), stretched between two points every frame */
function stretch(mesh, a, b) {
  mesh.position.copy(a);
  mesh.lookAt(b);
  mesh.scale.set(1, 1, a.distanceTo(b));
}

// =====================================================================================================================
// The rope park
// =====================================================================================================================
const WOOD = 0x8a6236, WOOD2 = 0x6e4c29, BARK = 0x4d3a28, CABLE = 0x34383d, ROPE_C = 0xcdbb8a, TYRE = 0x17181a, MAT = 0x2d6fd0;
const CABLE_OVER = 2.0, RAIL_OVER = 1.1;

function buildDeck(m, s, y, ground) {
  m.tube([s.x, ground - 0.3, s.z], [s.x, y + 3.6, s.z], 0.2, BARK, 7, 0.13); // (a post on the tree site: the mobile profile plants only a share of the forest's trees)
  for (let k = -2; k <= 2; k++) {
    const yaw = 0.3;
    const ox = Math.cos(yaw) * k * 0.56, oz = -Math.sin(yaw) * k * 0.56;
    const L = 2 * Math.sqrt(Math.max(0.2, ROPE.deckR ** 2 - (k * 0.56) ** 2));
    m.box(s.x + ox, y - 0.06, s.z + oz, 0.5, 0.1, L, yaw, k % 2 ? WOOD : WOOD2);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    m.tube([s.x + Math.cos(a) * 1.25, y - 0.1, s.z + Math.sin(a) * 1.25], [s.x, y - 1.3, s.z], 0.04, WOOD2, 4); // (the struts under the deck)
  }
}

const RUNG = 0.32, RUNG0 = 0.3; // (m: from one rung to the next, the first over the ground)
/**
 * Climbing the ladder, `h` m up it: hands round the rungs, feet on them, a hand and the other foot going up together, two
 * rungs at a time. A pose for js/mission-people.js Poser.strike(), the ladder `reach` m in front; `s`: the figure's scale
 */
export function climbPose(h, s = 1, reach = 0.4) {
  const at = (phase, first) => { // (where a hand or a foot is: over the feet's height h, and how far off the rung on its way)
    const t = (h / RUNG + phase) / 2, n = Math.floor(t), f = Math.min(1, (t - n) * 2), k = f * f * (3 - 2 * f);
    return [(RUNG0 + RUNG * (2 * (n + k - t) + first)) / s, Math.sin(k * Math.PI) * 0.07 / s];
  };
  const [hl, dl] = at(0, 3), [hr, dr] = at(1, 3), [fl, el] = at(1, -1), [fr, er] = at(0, -1), r = reach / s, sway = Math.sin(h / RUNG * Math.PI) * 0.025;
  return { hip: [sway, 0.98, r - 0.36], hipR: [0.12, 0, sway], spine: [0.04, sway * 3, 0], head: [-0.28, 0, 0],
    hands: [[0.17, hl, r - 0.03 - dl], [-0.17, hr, r - 0.03 - dr]], elbows: [[0.7, -0.8, -0.3], [-0.7, -0.8, -0.3]],
    feet: [[0.1, fl + 0.1, r - 0.1 - el], [-0.1, fr + 0.1, r - 0.1 - er]], feetR: [[0.1, 0.1, 0], [0.1, -0.1, 0]], knees: [[0.45, 0, 1], [-0.45, 0, 1]] };
}
function buildLadder(m, ground, top) {
  const L = ROPE_LADDER, sx = Math.cos(L.heading) * 0.24, sz = -Math.sin(L.heading) * 0.24;
  for (const k of [-1, 1]) m.tube([L.x + sx * k, ground - 0.2, L.z + sz * k], [L.x + sx * k, top + 1, L.z + sz * k], 0.035, WOOD2, 4);
  for (let y = ground + RUNG0; y < top + 0.8; y += RUNG) m.tube([L.x - sx, y, L.z - sz], [L.x + sx, y, L.z + sz], 0.024, WOOD, 4);
}

/** One crossing as its own mesh, with its origin on the cable: the bridge and the tyres swing from there */
function buildCrossing(leg, y0, y1, material) {
  const m = new Mesher();
  const d = leg.dir, sx = -d.z, sz = d.x; // (d: along, s: across)
  const heading = Math.atan2(d.x, d.z);
  const P = (s, off = 0, up = 0) => { const f = s / leg.len; return [leg.out.x + d.x * s + sx * off, y0 + (y1 - y0) * f + up, leg.out.z + d.z * s + sz * off]; };
  const L = leg.len;
  if (leg.kind === 'bridge' || leg.kind === 'wild') {
    const gap = leg.kind === 'wild' ? 0.62 : 0.34, plank = 0.2;
    for (let s = 0.1; s < L; s += plank + gap) { const c = P(s + plank / 2); m.box(c[0], c[1] - 0.04, c[2], 0.66, 0.05, plank, heading, s % 0.7 > 0.35 ? WOOD : WOOD2); }
    for (const k of [-1, 1]) {
      m.tube(P(0, k * 0.3, -0.08), P(L, k * 0.3, -0.08), 0.02, ROPE_C, 4);
      m.tube(P(0, k * 0.52, RAIL_OVER), P(L, k * 0.52, RAIL_OVER), 0.018, ROPE_C, 4);
      for (let s = 0; s <= L; s += 1.6) m.tube(P(s, k * 0.3, -0.08), P(s, k * 0.52, RAIL_OVER), 0.009, ROPE_C, 3);
    }
  } else if (leg.kind === 'beam') {
    m.tube(P(0, 0, -0.1), P(L, 0, -0.1), 0.095, WOOD, 7); // (a single round log: the ropes only stop it rolling away)
    for (let s = 2.5; s < L; s += 3.5) m.tube(P(s, 0, -0.04), P(s, 0, CABLE_OVER), 0.01, ROPE_C, 3);
  } else if (leg.kind === 'tyres') {
    const step = ROPE_KINDS.tyres.step;
    for (let s = step * 0.5; s < L; s += step) {
      const c = P(s);
      const R = 0.36, n = 10;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
        m.tube([c[0] + Math.cos(a0) * R, c[1] - 0.05, c[2] + Math.sin(a0) * R], [c[0] + Math.cos(a1) * R, c[1] - 0.05, c[2] + Math.sin(a1) * R], 0.1, TYRE, 5);
      }
      for (const k of [-1, 1]) m.tube([c[0] + sx * k * 0.36, c[1], c[2] + sz * k * 0.36], [c[0], c[1] + CABLE_OVER, c[2]], 0.012, ROPE_C, 3);
    }
  }
  const mid = P(L / 2, 0, CABLE_OVER);
  const mesh = m.mesh(material, mid);
  mesh.castShadow = false;
  return mesh;
}

/** The course's static parts: posts, decks, the cables that stay put, the ladder, the zipline and its mattress */
function buildCourse(run, rp, material) {
  const m = new Mesher();
  ROPE_LEGS.forEach((leg, i) => {
    const y = rp.decks[i];
    buildDeck(m, ROPE_STATIONS[i], y, groundHeight(leg.x, leg.z));
    if (leg.kind === 'zip') return;
    const y1 = rp.decks[i + 1], b = ROPE_LEGS[i + 1];
    m.tube([leg.x, y + CABLE_OVER, leg.z], [b.x, y1 + CABLE_OVER, b.z], 0.018, CABLE, 4); // the safety cable, post to post
  });
  buildLadder(m, rp.groundY, rp.decks[0]);
  // the zipline: from high on the last post to the pole by the mattress
  const last = ROPE_LEGS[ROPE_LEGS.length - 1], Z = ROPE.zip, land = ROPE.landing;
  const topY = rp.decks[ROPE_LEGS.length - 1] + Z.cableOverDeck;
  const endY = rp.landY + Z.hang + 0.2;
  m.tube([last.out.x, topY, last.out.z], [land.x, endY, land.z], 0.022, CABLE, 4);
  m.tube([last.x, topY, last.z], [last.out.x, topY, last.out.z], 0.022, CABLE, 4);
  m.tube([land.x + last.dir.x * 1.6, rp.landY - 0.3, land.z + last.dir.z * 1.6], [land.x + last.dir.x * 1.6, endY + 0.8, land.z + last.dir.z * 1.6], 0.14, BARK, 7, 0.11);
  m.tube([land.x, endY, land.z], [land.x + last.dir.x * 1.6, endY + 0.3, land.z + last.dir.z * 1.6], 0.022, CABLE, 4);
  m.box(land.x + last.dir.x * 0.3, rp.landY + 0.22, land.z + last.dir.z * 0.3, 2.2, 0.5, 2.6, Math.atan2(last.dir.x, last.dir.z), MAT);
  const mesh = m.mesh(material);
  mesh.castShadow = true;
  run.group.add(mesh);
}

/**
 * The park's trees trimmed as a rope park's are (js/trees.js setPruning): the decks stand on the real tree sites, and the
 * spruces' and larches' lower branches filled the decks, the crossings and the camera behind the walker with needles.
 * Every tree whose crown reaches within CLEAR_SIDE of the course keeps its trunk and its crown from CLEAR_UP over the
 * course's walkway there; the rest of the forest is untouched. For the run only.
 */
const CLEAR_UP = 4.6, CLEAR_SIDE = 3.5, CLEAR_MAX = 13;
function pruneCourseTrees(run, rp) {
  const field = run.scene?.getObjectByName('Trees')?.userData.field;
  if (!field?.setPruning) return;
  // the walkway: deck to deck, and down the zipline to the mattress
  const pts = ROPE_STATIONS.map((s, i) => [s.x, rp.decks[i], s.z]);
  pts.push([ROPE.landing.x, rp.landY, ROPE.landing.z]);
  rp.pruned = field.setPruning((x, z, reach) => {
    let best = Infinity, y = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay, az] = pts[i], [bx, by, bz] = pts[i + 1];
      const dx = bx - ax, dz = bz - az;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (d < best) { best = d; y = ay + (by - ay) * t; }
    }
    return best < Math.min(reach + CLEAR_SIDE, CLEAR_MAX) ? y + CLEAR_UP : null;
  });
  run.cleanups.push(() => field.setPruning(null));
}

function ropeGuide(run, rp) {
  // the guide under the first bridge and two who came to watch (a small crowd of the city's figures)
  const spots = [
    { x: ROPE_LEGS[0].x - 3.5, z: ROPE_LEGS[0].z + 6, face: ROPE_LEGS[0] },
    { x: ROPE_LEGS[2].x - 3, z: ROPE_LEGS[2].z - 5, face: ROPE_LEGS[2] },
    { x: ROPE_LEGS[3].x + 2.5, z: ROPE_LEGS[3].z - 5, face: ROPE_LEGS[3] }
  ];
  const crowd = peopleCrowd(spots.length, { farDistance: 60, castShadow: false });
  for (const mesh of crowd.meshes) run.group.add(mesh);
  rp.crowd = crowd;
  rp.watchers = spots.map((s, i) => {
    const roll = ((i + 2) * 0.6180339) % 1, female = i === 1;
    return { rig: new PersonRig({ seed: (i * 0.37 + 0.2) % 1, female, girth: 1, scale: 0.98, ...rollHairstyle(roll, female) }), x: s.x, z: s.z, yaw: Math.atan2(s.face.x - s.x, s.face.z - s.z), ph: i };
  });
}

const ropePark = {
  setup(run) {
    const cm = run.hooks.controllerManager;
    const material = vertexMaterial();
    const rp = run.rope = {
      climber: new Poser(), // (its rig: the player's)
      decks: ROPE_STATIONS.map((s) => groundHeight(s.x, s.z) + s.h),
      groundY: groundHeight(ROPE_LADDER.x, ROPE_LADDER.z),
      landY: groundHeight(ROPE.landing.x, ROPE.landing.z),
      crossings: [], camera: null, phase: 0, aloftWas: false, wave: 0
    };
    buildCourse(run, rp, material);
    ROPE_LEGS.forEach((leg, i) => {
      if (leg.kind === 'zip') { rp.crossings.push(null); return; }
      const mesh = buildCrossing(leg, rp.decks[i], rp.decks[i + 1], material);
      run.group.add(mesh);
      rp.crossings.push(mesh);
    });
    ropeGuide(run, rp);
    pruneCourseTrees(run, rp);
    // the lanyards and the helmet
    const line = new THREE.BoxGeometry(0.02, 0.02, 1).translate(0, 0, 0.5);
    const lanyardMat = new THREE.MeshStandardMaterial({ color: 0xe8862a, roughness: 0.7 });
    rp.lanyards = [new THREE.Mesh(line, lanyardMat), new THREE.Mesh(line, lanyardMat)];
    for (const l of rp.lanyards) { l.frustumCulled = false; l.visible = false; run.group.add(l); }
    // (the new figure puts on one of its own, js/character/in-game.js)
    rp.helmet = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: 0xd8302a, roughness: 0.5 }));
    rp.helmet.visible = false;
    run.group.add(rp.helmet);
    // at the foot: the two carabiners on a deck, the balance on a crossing
    rp.bar = timingBar(run);
    run.cleanups.push(hudHush);
    jumpHints(run, [[['W'], 'walk'], [['A', 'D'], 'balance'], [['Space'], 'clip'], [['S'], 'brake']]);
    cm.personDriver = (dt) => ropePark.drive(run, dt, cm);
    cm.personPoser = (dt, p) => ropePark.pose(run, dt, p, cm);
    PlayerCrowd.dress(run, cm.entities.person, 'bikeHelmet');
    run.cleanups.push(() => {
      ropePark.clearNear(run);
      cm.personDriver = null;
      cm.personPoser = null;
      const p = cm.entities.person;
      p.rig.placed = false;
      p.position.y = cm.getGroundHeight(p.position.x, p.position.z, 'person');
      p.speed = 0;
    });
  },
  reset(run) {
    const rp = run.rope;
    rp.camera = null;
    ropePark.clearNear(run);
    rp.pose = null;
    rp.aloftWas = false;
    run.hooks.controllerManager.entities.person.rig.placed = false;
    touchLabel(run, 'Clip');
    run._edge_up = true;
    hudHush();
    for (const c of rp.crossings) if (c) c.rotation.set(0, 0, 0);
    for (const l of rp.lanyards) l.visible = false;
    rp.helmet.visible = false;
  },
  /** On the ground the ordinary walk; aloft the course places the walker */
  drive(run, dt, cm) {
    const g = run.state;
    const p = cm.entities.person;
    if (!g || !ropeAloft(g) || !live(run)) {
      if (run.phase === 'intro' || run.phase === 'loading') { p.speed = 0; return; }
      cm.updatePerson(dt);
      run.rope.steer = 0;
      return;
    }
    const rp = run.rope;
    // the lean against the sway: the controllers' eased turn (a tap a small correction, as a stick's first travel), read
    // once a frame by the driver in charge (js/controllers.js turnInput)
    rp.steer = cm.turnInput(dt);
    const q = rp.pose = ropePose(g, rp.decks, rp.landY, rp.groundY);
    let x = q.x, y = q.y, z = q.z;
    if (g.stage === 'dangle') {
      // below the crossing, on the lanyards
      const k = Math.min(1, g.dangle * 5);
      y -= 1.75 * k;
    }
    p.position.set(x, y, z);
    p.heading = q.heading;
    p.speed = g.stage === 'zip' ? g.zipV : g.stage === 'cross' ? +cm.keys.forward * ROPE_KINDS[ROPE_LEGS[g.st].kind].speed : g.stage === 'deck' ? +cm.keys.forward * ROPE.walk : 0;
    p.verticalVel = 0;
  },
  pose(run, dt, p, cm) {
    const g = run.state, rp = run.rope;
    if (!g || !ropeAloft(g) || !live(run)) {
      const air = p.position.y - cm.getGroundHeight(p.position.x, p.position.z, 'person', p.position.y);
      p.rig.update(dt, p.position.x, p.position.z, p.heading, walkGround, cm, air > 0.02 ? air : 0);
      for (const l of rp.lanyards) l.visible = false;
      rp.helmet.visible = false;
      return;
    }
    const v = Math.abs(p.speed);
    rp.phase += v * dt * 4.2;
    const opts = { crouch: 0.32, phase: rp.phase, push: clamp(v / 2.2, 0, 0.75), lean: g.stage === 'cross' ? clamp(g.sway, -1, 1) * 0.55 : 0, arms: 'stick' };
    let yaw = p.heading;
    if (g.stage === 'dangle') {
      // comic: slowly turning on the lanyards, legs and arms going
      yaw += g.dangle * 2.1;
      opts.lean = Math.sin(g.dangle * 3.4) * 0.5;
      opts.crouch = 0.75;
      opts.push = 1;
      opts.phase = g.dangle * 11;
      opts.arms = 'swing';
    } else if (g.stage === 'zip') { opts.crouch = 0.9; opts.push = 0; opts.lean = 0; opts.lunge = 0.25; }
    if (g.stage === 'climb') { // (on the ladder's near side)
      const { rig } = p, x = p.position.x - Math.sin(yaw) * LADDER_OFF, z = p.position.z - Math.cos(yaw) * LADDER_OFF;
      rp.climber.rig = rig;
      Object.assign(rig, { x, z, yaw, placed: true, gait: 0, run: 0, speed: 0 });
      rp.climber.strike(climbPose(g.h, rig.s, LADDER_OFF), x, p.position.y, z, _turn.setFromAxisAngle(_up, yaw));
    } else poseSkater(p.rig, p.position.x, p.position.y - 0.09, p.position.z, yaw, opts);
    p.rig.extra = g.stage === 'climb' ? FISTS : null;
    // the helmet on the head, the lanyards from the chest to the cable
    bonePoint(p.rig, HEAD_BONE, _a, 0);
    rp.helmet.visible = !p.crowd?.model; // (made for the lofted head: a Rocketbox figure goes without, js/player-figure.js)
    rp.helmet.position.copy(_a).addScaledVector(_up, 0.075);
    rp.helmet.rotation.y = yaw;
    const q = rp.pose;
    if (q) {
      bonePoint(p.rig, CHEST_BONE, _a, 0.14);
      const cableY = g.stage === 'dangle' ? q.cable : g.stage === 'zip' ? q.cable : q.cable;
      rp.lanyards.forEach((l, i) => {
        const clipped = g.stage === 'zip' || g.stage === 'cross' || g.stage === 'dangle' || (g.stage === 'deck' && g.clips > i);
        l.visible = clipped;
        if (clipped) { _b.set(q.x + (i ? 0.1 : -0.1) * Math.cos(yaw), cableY, q.z - (i ? 0.1 : -0.1) * Math.sin(yaw)); stretch(l, _a, _b); }
      });
    }
  },
  update(run, ctx, dt, cm) {
    const g = run.state, rp = run.rope, k = cm.keys;
    if (!g) return;
    const pressed = edge(run, cm, 'up');
    stepRope(g, dt, { forward: +k.forward || 0, back: +k.backward || 0, steer: rp.steer || 0, clip: pressed, x: ctx.x, z: ctx.z });
    for (const e of g.events) ropePark.event(run, e);
    g.events.length = 0;
    // the crossing under the walker swings with the lean (the others at rest, but for a little breath)
    rp.crossings.forEach((mesh, i) => {
      if (!mesh) return;
      const active = g.st === i && (g.stage === 'cross' || g.stage === 'dangle');
      const leg = ROPE_LEGS[i];
      const amp = leg.kind === 'beam' ? 0.02 : leg.kind === 'tyres' ? 0.16 : 0.09;
      const target = active ? clamp(g.sway, -1, 1) * amp : Math.sin(performance.now() * 0.0012 + i) * 0.012;
      mesh.quaternion.setFromAxisAngle(_b.set(leg.dir.x, 0, leg.dir.z), target);
    });
    // HUD
    if (g.stage === 'cross' && live(run)) rp.bar.show({ label: 'Balance', band: [0.3, 0.7], at: (1 - g.sway) / 2 });
    else if (g.stage === 'deck' && live(run)) rp.bar.beats(carabinersText(g.clips), g.clips, 2);
    else rp.bar.hide();
  },
  say(run, text, tone) { hudSay(text, tone, 2.6); },
  event(run, e) {
    if (e.kind === 'clip') { run.audio?.thump?.(); ropePark.say(run, e.n === 1 ? 'Click: one carabiner' : 'Click: both clipped', 'ok'); }
    else if (e.kind === 'scold') { run.audio?.thump?.(); ropePark.say(run, e.line, 'bad'); run.rope.wave = 2.5; }
    else if (e.kind === 'fall') { run.audio?.boom?.(60, 0.2); ropePark.say(run, 'Whoops: hanging in your harness  +5 s', 'bad'); run.rope.wave = 3; }
    else if (e.kind === 'winch') ropePark.say(run, 'The guide winches you back', 'ok');
    else if (e.kind === 'arrive') ropePark.say(run, 'New deck: clip in again', 'ok');
    else if (e.kind === 'zip') { ropePark.say(run, 'Off you go!', 'gold'); run.rope.wave = 2; }
    else if (e.kind === 'soft') ropePark.say(run, 'A soft landing', 'gold');
    else if (e.kind === 'crash') { run.audio?.boom?.(40, 0.25); ropePark.say(run, 'Into the mattress at full speed  +3 s', 'bad'); }
  },
  after(run, ctx, dt, cm) {
    const rp = run.rope, g = run.state;
    if (!g) return;
    // the guide and the watchers: arms up when something happens
    rp.wave = Math.max(0, rp.wave - dt);
    rp.crowd.begin();
    for (const w of rp.watchers) {
      w.rig.update(dt, w.x, w.z, w.yaw, standGround);
      if (rp.wave > 0) cheerArms(w.rig, w.ph += dt * 6, 1);
      rp.crowd.add(w.rig, 0);
    }
    rp.crowd.end();
    if (live(run) && ropeAloft(g) && g.stage !== 'climb') ropePark.camera(run, ctx, dt, cm);
    else { rp.camera = null; ropePark.clearNear(run); }
  },
  /** The camera's near plane back as it was */
  clearNear(run) {
    const rp = run.rope, cam = run.hooks.cameraSystem.camera;
    if (rp.nearWas === undefined || !cam) return;
    cam.near = rp.nearWas;
    cam.updateProjectionMatrix();
    rp.nearWas = undefined;
  },
  /** Aloft: behind and a little above the walker, along the crossing. The forest's crowns stand all round up here: the near
   *  plane sits just short of the walker, so that the leaves between the camera and him are cut away */
  camera(run, ctx, dt, cm) {
    const p = cm.entities.person, cam = ctx.camera, rp = run.rope, g = run.state;
    const yaw = p.heading + clamp(run.hooks.cameraSystem.orbitYawOffset || 0, -1.2, 1.2);
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const y = p.position.y; // (down with him when he dangles: that is the show)
    const back = g.stage === 'zip' ? 4.4 : g.stage === 'dangle' ? 4.8 : 3.6;
    if (rp.nearWas === undefined) rp.nearWas = cam.near;
    const near = back - 1.1;
    if (cam.near !== near) { cam.near = near; cam.updateProjectionMatrix(); }
    const want = { x: p.position.x - fx * back + fz * 0.7, y: y + 2.3, z: p.position.z - fz * back - fx * 0.7, lx: p.position.x + fx * 5, ly: y + 0.7, lz: p.position.z + fz * 5 };
    const c = rp.camera || (rp.camera = { ...want });
    const k = Math.min(1, dt * 6);
    for (const key of Object.keys(want)) c[key] += (want[key] - c[key]) * k;
    cam.position.set(c.x, c.y, c.z);
    cam.lookAt(c.lx, c.ly, c.lz);
    cam.updateMatrixWorld();
  }
};

// =====================================================================================================================
// Pond hockey
// =====================================================================================================================
const JACKET = [0xb8402f, 0xc9962a, 0x3f8a55, 0xb8402f]; // (lit by themselves a little: they are the goals, and it is dusk)

function iceTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#cfe3ee';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    x.strokeStyle = `rgba(${i % 3 ? '255,255,255' : '140,170,190'},${0.18 + (i % 5) * 0.05})`;
    x.lineWidth = 0.6 + (i % 3) * 0.5;
    x.beginPath();
    const a = i * 12.9898, px = (Math.sin(a) * 0.5 + 0.5) * 256, py = (Math.cos(a * 1.7) * 0.5 + 0.5) * 256, l = 20 + (i % 7) * 12, d = a * 0.7;
    x.moveTo(px, py);
    x.quadraticCurveTo(px + Math.cos(d) * l * 0.5 + 6, py + Math.sin(d) * l * 0.5 - 6, px + Math.cos(d) * l, py + Math.sin(d) * l);
    x.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** The ice's height: just over the highest ground under the pond (and whatever water the city draws in it) */
export function pondIceY() {
  let m = -Infinity;
  for (let i = 0; i < POND_RING.length; i += 2) {
    const x = POND.centre.x + (POND_RING[i] - POND.centre.x) * 0.92, z = POND.centre.z + (POND_RING[i + 1] - POND.centre.z) * 0.92;
    m = Math.max(m, groundHeight(x, z));
  }
  for (let x = 700; x < 756; x += 6) for (let z = -1448; z < -1390; z += 6) if (inPond(x, z)) m = Math.max(m, groundHeight(x, z));
  return m + 0.14;
}

function buildPond(run, iceY, material) {
  const O = POND.centre;
  // the ice in the pond's real shape
  const shape = new THREE.Shape();
  for (let i = 0; i < POND_RING.length; i += 2) {
    const sx = POND_RING[i] - O.x, sz = POND_RING[i + 1] - O.z;
    if (i) shape.lineTo(sx, sz); else shape.moveTo(sx, sz);
  }
  shape.closePath();
  const iceGeo = new THREE.ShapeGeometry(shape);
  const uv = iceGeo.attributes.uv, pa = iceGeo.attributes.position;
  for (let i = 0; i < pa.count; i++) uv.setXY(i, pa.getX(i) / 14, pa.getY(i) / 14);
  iceGeo.rotateX(Math.PI / 2);
  const tex = iceTexture();
  const ice = new THREE.Mesh(iceGeo, new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0x9fb8cc, emissiveIntensity: 0.42, roughness: 0.22, side: THREE.DoubleSide }));
  ice.position.set(O.x, iceY, O.z);
  ice.receiveShadow = true;
  ice.frustumCulled = false;
  run.group.add(ice);
  // the snow bank, shovelled up all round
  const m = new Mesher();
  const n = POND_RING.length / 2;
  const SECTION = [[-0.5, 0.02], [0.3, 0.28], [1.1, 0.72], [2.2, 0.45], [3.6, -0.6]];
  const ringAt = (i) => {
    const k = (i + n) % n, x = POND_RING[k * 2], z = POND_RING[k * 2 + 1];
    const ax = POND_RING[((k + 1) % n) * 2] - POND_RING[((k - 1 + n) % n) * 2], az = POND_RING[((k + 1) % n) * 2 + 1] - POND_RING[((k - 1 + n) % n) * 2 + 1];
    const L = Math.hypot(ax, az) || 1;
    let ox = az / L, oz = -ax / L;
    if ((x - O.x) * ox + (z - O.z) * oz < 0) { ox = -ox; oz = -oz; }
    return { x, z, ox, oz, n: 1 + 0.22 * Math.sin(k * 2.4) + 0.14 * Math.cos(k * 5.1) };
  };
  const V = (r, s) => {
    const [off, h] = SECTION[s];
    const x = r.x + r.ox * off, z = r.z + r.oz * off;
    return [x, Math.max(iceY + h * r.n, groundHeight(x, z) + h * 0.55 * r.n), z];
  };
  for (let i = 0; i < n; i++) {
    const a = ringAt(i), b = ringAt(i + 1);
    for (let s = 0; s < SECTION.length - 1; s++) m.quad(V(a, s), V(b, s), V(b, s + 1), V(a, s + 1), s < 3 ? 0xf1f4f8 : 0xdde3ea);
  }
  // the goal posts: a pair of boots and a jacket on each side of the mouths, a line scratched between them
  const lamp = new Mesher();
  POND_POSTS.forEach((p, i) => {
    const y = iceY, c = JACKET[i % JACKET.length];
    m.box(p.x - 0.05, y + 0.12, p.z - 0.09, 0.13, 0.24, 0.3, 0.2, 0x4a3a2c);
    m.box(p.x + 0.05, y + 0.12, p.z + 0.09, 0.13, 0.24, 0.3, -0.3, 0x4a3a2c);
    lamp.box(p.x, y + 0.29, p.z, 0.44, 0.13, 0.4, 0.5 * i, c);
    lamp.box(p.x + 0.04, y + 0.4, p.z - 0.02, 0.34, 0.1, 0.3, 0.5 * i + 0.4, c);
    m.box(p.x + 0.02, y + 0.33, p.z + 0.2, 0.12, 0.08, 0.3, 0.5 * i, c);
  });
  for (const gx of [POND.goalW, POND.goalE]) lamp.box(gx, iceY + 0.006, POND.goalZ, 0.07, 0.008, 2 * POND.postHalf, 0, 0xb04a45);
  // a puck-coloured face-off spot, and the lanterns on the bank (warm, self-lit: no extra lights to pay for)
  for (const q of pondBankPoints(3, 6)) {
    const g0 = Math.max(groundHeight(q.x, q.z), iceY);
    m.tube([q.x, g0 - 0.3, q.z], [q.x, g0 + 2.5, q.z], 0.04, 0x3a3f46, 4);
    lamp.box(q.x, g0 + 2.62, q.z, 0.26, 0.28, 0.26, 0, 0xffc77a);
  }
  const bank = m.mesh(material);
  bank.receiveShadow = true;
  run.group.add(bank);
  const glow = lamp.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }));
  run.group.add(glow);
  const spot = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8aa3bb, transparent: true, opacity: 0.6, depthWrite: false }));
  spot.position.set(POND.spot.x, iceY + 0.012, POND.spot.z);
  run.group.add(spot);
}

/** The pond as a site of the hockey match (js/missions-hockey.js): the ice and its bank, eight watchers on it */
function pondSite(run) {
  const y = pondIceY();
  buildPond(run, y, vertexMaterial());
  const crowd = peopleCrowd(8, { role: 'winter', farDistance: 70, castShadow: false });
  for (const mesh of crowd.meshes) run.group.add(mesh);
  const watchers = pondBankPoints(2.8, 4).slice(0, 8).map((w, i) => {
    const roll = ((i + 6) * 0.6180339) % 1, female = i % 3 === 1;
    return { ...w, ph: i * 1.1, rig: new PersonRig({ seed: (i * 0.391 + 0.45) % 1, female, girth: 0.95 + (i % 4) * 0.05, scale: 0.94 + (i % 3) * 0.05, ...rollHairstyle(roll, female) }) };
  });
  const bank = (_o, x, z) => Math.max(groundHeight(x, z), y);
  return {
    y, ox: POND.centre.x, oz: POND.centre.z, ux: 1, uz: 0, lit: 0.12, view: { back: 33, side: 17, top: 15 }, kits: ['pondHome', 'pondAway'], arena: false,
    /** The watchers, their arms up for `party` (somebody scored) */
    tick(dt, party) {
      crowd.begin();
      for (const w of watchers) {
        w.rig.update(dt, w.x, w.z, w.yaw, bank);
        if (party) cheerArms(w.rig, w.ph += dt * 6, 1);
        crowd.add(w.rig, 0);
      }
      crowd.end();
    }
  };
}
HOCKEY_SITES.pond = pondSite;

export const OUTDOOR_FEATURES = { ropePark, ...HOCKEY_FEATURES };
