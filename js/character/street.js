// js/character/street.js
// Many people of js/character/ where the game had a js/pedestrians.js PersonCrowd: passers-by, cyclists, skiers on the
// Loipen, walkers, a mission's onlookers. peopleCrowd(count, options) is used like one (begin, add, end, meshes). A few
// prepared bodies for each role (js/character/crowd.js) share out the rigs, everybody in colours of their own. The crowd
// before is drawn until the people are there (and if they never come, or with ?qset=newFigures:false).
import * as THREE from 'three/webgpu';
import { QUALITY } from '../quality.js';
import { gameClock } from '../game-clock.js';
import { PersonCrowd, PersonRig, poseBuffer } from '../pedestrians.js';
import { CharacterCrowd } from './crowd.js';
import { GRIP, PlayerCrowd, madeFigure, newFigures, people, peopleReady, tanned } from './in-game.js';
import { randomPerson } from './spec.js';
import { OUTFITS } from './wardrobe.js';
import { DYES, asClimate, clothesFor, gearAlong, gearOf, hasUmbrella, umbrellaUp } from './climate.js';
import { life } from './life.js';
import { Umbrellas } from '../umbrella.js';
import { SkiGear } from '../ski-gear.js';

const PHONE = !!QUALITY.mobile, FAR = PHONE ? 14 : 26;
const CHILD = 0.06; // one in so many of the passers-by
const part = (x) => x - Math.floor(x);
const from = (list, rig, salt) => list[Math.floor(part(rig.seed * salt) * list.length)];

// --- Who there is ------------------------------------------------------------------------------------------------------------
// The i-th woman, man, girl or boy of the valley: the same in every role, so that two crowds in the same clothes have the
// same bodies in memory. (every one is a draw of its own: few on a phone)
const ORDER = { woman: 0, man: 8, girl: 16, boy: 17 };
const native = (body, i, season = 'winter') => { const p = randomPerson((ORDER[body] + i) * 1.37 + 2.2, { season: 'winter', body }), climate = asClimate(season); return { ...p, skin: tanned(p.skin), outfit: clothesFor(body, i, climate, p.skin), umbrella: hasUmbrella(body, i), gear: gearOf(clothesFor(body, i, climate, p.skin)) }; };
const dressed = (body, i, outfit, more = {}) => ({ ...native(body, i), ...more, outfit: { ...(OUTFITS[outfit] || {}), ...(typeof outfit === 'object' ? outfit : {}), ...more.outfit } });
const both = (n, f) => ['woman', 'man'].flatMap((body) => Array.from({ length: n }, (_, i) => f(body, i)));
const passersBy = (n, season) => both(n, (body, i) => native(body, i, season));

const COATS = DYES.winter[0], TROUSERS = DYES.winter[1];
const BRIGHT = [0xc4262e, 0x1e2f55, 0x4a5a3a, 0x6e1f33, 0x0f6f78, 0xd09a1e, 0xd8d5cd, 0xd8591c, 0x7d5a9a, 0x2b6cb0, 0x3a3c40], DARK = [0x16171b, 0x24272e, 0x2c3442, 0x3b3a36, 0x1c2433];
const RACING = [0xd3202a, 0x1d5bc4, 0xe2b414, 0x13a07a, 0xea5b0c, 0x7a2fc0, 0x23262c, 0xe2407a, 0x0aa0cc, 0xe4e4dd, 0x8fc41f], HELMETS = [0xe4e5e4, 0x1b1d20, 0x54646f, 0x9aa3a6, 0xb5342a, 0x7d8f86, 0xc9ccc9];
const HATS = [0xc4262e, 0x16171b, 0xe0ded8, 0x2b6cb0, 0xd09a1e, 0x8a8f99, 0x6e1f33, 0x0f6f78];
const PARTY = [0xe02a2a, 0x1f6fe0, 0xf0a800, 0x13a06a, 0xf0551d, 0x24468e, 0xe4e4e8, 0x8a2be2, 0xe83c86, 0x24b7c8];

const CYCLING = {
  town: { top: 'softshell', topColours: [0x3a5a78, 0x20262b, 0xffffff], bottom: 'jeans', bottomColours: [0x2f3c4e], shoes: 'sneakers', shoeColours: [0x3a3a3c, 0xd9d6cf], hat: 'bikeHelmet', hatColours: [0xe4e5e4, 0x3a3d42] },
  trail: { top: 'longsleeve', topColours: [0x2f5d6a, 0x1d2226], bottom: 'sportPants', bottomColours: [0x2b2d30], shoes: 'sneakers', shoeColours: [0x2a2c2e, 0xc9c5bb], hat: 'mtbHelmet', hatColours: [0x54646f, 0x1b1f22], gloves: 0x1a1b1e },
  race: { top: 'jersey', topColours: [0xc4232a, 0x17191c, 0xffffff], bottom: 'tights', bottomColours: [0x17181b], shoes: 'sneakers', shoeColours: [0xf0f0ee, 0xf0f0ee], hat: 'bikeHelmet', hatColours: [0xf1f1ee, 0x17181b], gloves: 0x1a1b1e }
};
const ROCK = { top: 'tee', topColours: [0x1a1a1d], bottom: 'jeans', bottomColours: [0x1e2126], shoes: 'boots', shoeColours: [0x1c1a19, 0x151515] };
const mixed = (r, climate) => { const [tops, legs, hats] = DYES[asClimate(climate)]; return [from(tops, r, 5.13), from(legs, r, 11.7), from(hats, r, 23.9), -1]; };

/**
 * people(season): the bodies; `hold` their hands (crowd.js HOLD), `kit` those of a rig's kit. tint(rig): the colours
 * [top, legs, hat, the top's second] of whoever it is. seasons: dressed by the season and the weather (js/character/climate.js),
 * people() and tint() get the climate; umbrellas: some of them have one up in the rain, some their skis with them in winter. Children only where there
 * is a child's body, for rigs that are one (rig.child) or, among passers-by, may be one (rig.passerBy)
 */
export const ROLES = {
  street: {
    seasons: true, umbrellas: true, tint: mixed,
    people: (season) => [...passersBy(PHONE ? 4 : 8, season), ...(PHONE ? [] : [native('girl', 0, season), native('boy', 0, season)])]
  },
  // (who stands about at a race or marches: the passers-by's own bodies)
  onlookers: { seasons: true, tint: mixed, people: (season) => passersBy(PHONE ? 2 : 4, season) },
  winter: { tint: mixed, people: () => passersBy(PHONE ? 2 : 4, 'winter') },
  riders: {
    hold: 'bars', tint: (r) => [from(r.kit === 2 ? RACING : BRIGHT, r, 5.13), r.kit === 2 ? -1 : from(DARK, r, 11.7), from(HELMETS, r, 23.9), -1],
    people: () => ['town', 'trail', 'race'].flatMap((name, kit) => both(1, (body) => ({ ...dressed(body, kit, CYCLING[name]), hair: body === 'woman' ? ['bob', 'ponytail', 'ponytail'][kit] : 'short', kit })))
  },
  nordic: {
    hold: 'poles', tint: (r) => [from(RACING, r, 5.13), from(DARK, r, 11.7), from(HATS, r, 23.9), from(RACING, r, 31.3)],
    people: () => both(PHONE ? 1 : 2, (body, i) => dressed(body, i + 2, (i + (body === 'man')) % 2 ? { top: 'softshell', topColours: [0x1d5bc4, 0x15171c, 0xffffff], bottom: 'tights', bottomColours: [0x16181d], shoes: 'nordicBoots', shoeColours: [0x1b1d22, 0xd8d8d4], hat: 'beanie', hatColours: [0xd3202a, 0xffffff], gloves: 0x17191d } : 'langlauf'))
  },
  hikers: {
    tint: (r) => [from(BRIGHT, r, 5.13), from(DARK, r, 11.7), from(HATS, r, 23.9), -1],
    people: () => ['open', 'poles'].flatMap((hold, k) => both(PHONE ? 1 : 2, (body, i) => ({ ...dressed(body, i + 3 + k * 2, { ...OUTFITS.winter, bottom: 'sportPants', hat: (i + k) % 2 ? 'beanie' : 'pompom' }), hold })))
  },
  metal: {
    tint: (r) => [from([0x17171a, 0x1f1f23, 0x131316, 0x2a2a2e, 0x3a171c], r, 5.13), from([0x1b1b1f, 0x262930, 0x333843], r, 11.7), -1, -1],
    people: () => [['woman', 0, 'long'], ['man', 0, 'long'], ['man', 1, 'mohawk'], ['woman', 3, 'long'], ['man', 3, 'short'], ['man', 6, 'long']].slice(0, PHONE ? 3 : 6).map(([body, i, hair], k) => dressed(body, i, k % 3 === 2 ? { ...ROCK, top: 'longsleeve' } : ROCK, { hair, beard: k % 2 ? 0.8 : 0.3, hairColour: [0x17130f, 0x31231b, 0x17130f, 0x5a3425, 0x31231b, 0x4f382a][k] }))
  },
  sledge: {
    hold: 'fists', tint: (r) => [from(BRIGHT, r, 5.13), from(DARK, r, 11.7), from(HELMETS, r, 23.9), -1],
    people: () => ['woman', 'man', 'boy'].map((body) => dressed(body, 0, { ...OUTFITS.ski, shoes: 'boots', shoeColours: [0x3a2d25, 0x1f1c1a] }))
  },
  // (a race on bicycles, a race on foot: whose shirt, js/missions-tourdesuisse.js and js/event-xtrails.js say)
  racers: { hold: 'bars', people: () => [1, 3].map((i) => ({ ...dressed('man', i, { ...CYCLING.race, bottom: 'shorts', bottomColours: [0x17181b, 0x17181b] }), hair: 'short' })) },
  runners: { people: () => both(2, (body, i) => ({ ...dressed(body, i + 1, { top: 'tee', topColours: [0xe4362f], bottom: i ? 'tights' : 'shorts', bottomColours: [0x1b1d22, 0x1b1d22], shoes: 'sneakers', shoeColours: [0xe8632a, 0xf0f0ee], hat: i ? 'cap' : 'none', hatColours: [0xe4e4e0, 0x2a2a2a] }), hair: body === 'woman' ? 'ponytail' : 'short' })) },
  guests: { tint: (r) => [from(COATS, r, 5.13), from(TROUSERS, r, 11.7), -1, -1], people: () => both(PHONE ? 2 : 3, (body, i) => dressed(body, i, [{ ...OUTFITS.pullover, shoes: 'sneakers' }, body === 'man' ? 'hemd' : 'hoodie', 'alltag'][i])) },
  crew: {
    tint: (r) => [from([0xe8641c, 0xe8641c, 0xc9cf2a], r, 5.13), from([0x2b3242, 0x3a3a36, 0xc9591c], r, 11.7), from([0xe2b414, 0x23262c, 0xc4262e], r, 23.9), -1],
    people: () => both(2, (body, i) => dressed(body, i + 1, { top: i ? 'softshell' : 'fieldJacket', topColours: [0xe8641c, 0x3a3d42, 0xd9dcd8], bottom: 'sportPants', bottomColours: [0x2b3242], shoes: 'boots', shoeColours: [0x4a3524, 0x1f1c1a], hat: i ? 'cap' : 'beanie', hatColours: [0xe2b414, 0x23262c], gloves: 0x3a332a }))
  },
  // (a school's yard, js/missions-samd.js: a cyclist, and the small ones who come by)
  yard: { seasons: true, tint: mixed, people: (season) => [...passersBy(PHONE ? 2 : 4, season), native('girl', 0, season), native('boy', 0, season), ...both(1, (body) => ({ ...dressed(body, 0, CYCLING.town), hold: 'bars' }))] },
  tennis: { hold: 'racket', people: () => [dressed('man', 6, { top: 'tee', topColours: [0xe4e6e2], bottom: 'shorts', bottomColours: [0xdedfdb, 0xdedfdb], shoes: 'sneakers', shoeColours: [0xe8e8e4, 0xe8e8e4], hat: 'cap', hatColours: [0xe4e6e2, 0x1d3f6e] })] },
  // (off the slope into the bar or the cabin, the helmet left outside)
  apres: {
    tint: (r) => [from(PARTY, r, 5.13), from([0x16181d, 0x1b2c52, 0x323640, 0xb8bcc4, 0x2a2f55], r, 11.7), from(PARTY, r, 23.9), -1],
    people: () => [...both(PHONE ? 2 : 3, (body, i) => dressed(body, i, 'ski', { outfit: { gloves: null, hat: ['none', 'headband', 'beanie'][(i + (body === 'man') * 2) % 3] } })), dressed('girl', 0, 'ski'), dressed('boy', 0, 'ski')]
  }
};

/**
 * A crowd of bodies in clothes of their own (js/winter-hikers.js, js/cross-country.js), used like a PersonCrowd: `lod(detail,
 * stride)` makes { pose, mesh, count } for near (1) and far (0)
 */
export function ownCrowd(max, near, lod) {
  const stride = new PersonRig({}).pose.length / 4, lods = [1, 0].map((detail) => lod(detail, stride));
  return {
    meshes: lods.map((l) => l.mesh),
    begin() { for (const l of lods) l.count = 0; },
    add(rig, distance) { const l = lods[distance > near ? 1 : 0]; if (l.count < max) l.pose.value.array.set(rig.pose, l.count++ * stride * 4); },
    end() {
      for (const l of lods) {
        l.mesh.count = l.count;
        if (!l.count) continue;
        const a = l.pose.value;
        a.clearUpdateRanges(); a.addUpdateRange(0, l.count * stride * 4); a.needsUpdate = true;
      }
    }
  };
}

// --- The crowd ---------------------------------------------------------------------------------------------------------------
const climateNow = () => life.climate || asClimate(gameClock.season);
const seconds = () => performance.now() / 1000;
const UNSEEN = 8; // s out of sight before somebody may come back in other clothes
const NEAR = 80; // m: farther off somebody is a few pixels tall and counts as out of sight
const LEAP = 45; // game minutes from one look to the next
class PeopleCrowd {
  constructor(count, { role = 'onlookers', cast = null, me = null, tint = null, farDistance, castShadow = true, receiveShadow = true, dress, shape = null, close = false, glow = null, before = null } = {}) {
    Object.assign(this, { role: tint ? { ...ROLES[role], tint } : ROLES[role], cast, me, count, lib: null, crowd: null, player: null, season: null, look: 0, drawn: 0 });
    this.how = { castShadow, receiveShadow, close, glow, far: Math.min(farDistance ?? FAR, FAR), levels: close ? (PHONE ? [2] : [1]) : [2, 3] };
    this.box = new THREE.Group(); this.box.name = 'People';
    if (newFigures() && people()) { this.lib = people(); this.before = null; this.meshes = [this.box]; this.dress(climateNow()); return; }
    this.before = before ? before() : new PersonCrowd(count, { farDistance, castShadow, dress, shape });
    if (!before) for (const m of this.before.meshes) { m.receiveShadow = receiveShadow; if (glow) m.material.emissiveNode = glow(m.material.colorNode); }
    this.meshes = [...this.before.meshes, this.box];
    if (newFigures() && typeof document !== 'undefined') peopleReady().then((l) => { this.lib = l; }).catch((e) => console.warn('[people] the figures before instead:', e));
  }

  // (in the season's clothes; the same people in both)
  dress(season) {
    const { cast, me, how, role } = this;
    this.season = season; this.crowd?.dispose(); this.next = null; this.early = !life.climate; // (before the weather is known)
    const specs = cast ? cast.map((c) => c.spec) : role.people(season).map((p) => ({ hold: role.hold, ...p, ...(role.umbrellas && (p.umbrella || p.gear) ? { hold: p.gear === 'skis' ? 'fists' : 'racket' } : {}) }));
    const n = specs.length, twice = !!(role?.seasons && !cast);
    if (twice) specs.push(...specs);
    this.crowd = new CharacterCrowd(this.lib, specs, { count: this.count, poseBuffer, ...how });
    this.box.add(...this.crowd.meshes);
    if (me && !this.player) {
      const p = this.player = new PlayerCrowd(me.id, { occasion: me.occasion }), m = p.meshes[0], w = p.figure.spec;
      if (me.wear) p.figure.dress({ ...w, outfit: { ...w.outfit, ...me.wear } });
      m.castShadow = how.castShadow; m.receiveShadow = how.receiveShadow;
      if (how.glow) m.material.emissiveNode = m.material.emissiveNode.add(how.glow(m.material.colorNode));
      this.box.add(m);
    }
    this.kinds = this.crowd.people.map((p, i) => ({ i, female: +p.female, child: /girl|boy/.test(p.spec.body), hold: role?.umbrellas ? role.hold : p.hold, kit: specs[i].kit, climate: season, umbrella: !!(role?.umbrellas && specs[i].umbrella), gear: (role?.umbrellas && specs[i].gear) || null, seen: -Infinity, live: i < n, twin: twice ? (i + n) % (2 * n) : i }));
    this.since = -Infinity;
    if (role?.umbrellas && !this.umbrellas) this.box.add((this.umbrellas = new Umbrellas(this.count)).mesh, (this.skis = new SkiGear(Math.min(this.count, 48))).group);
    if (this.before) { for (const m of this.before.meshes) { m.removeFromParent(); m.material.dispose(); } this.before = null; }
  }

  // Other weather, other clothes, and nobody is ever seen to change. Every one of the people is there twice (nothing is drawn
  // that nobody has on): the twin gets dressed for the weather, and whoever was out of sight for a while, or comes along from
  // farther off, has the twin's clothes on. Who is in sight stays as they are. Only where the clock leaps (a mission, a time
  // chosen) all of them change at once.
  changeClothes() {
    const now = seconds();
    if (--this.look < 0) {
      this.look = 60;
      const climate = climateNow(), leap = (this.early && life.climate) || Math.abs(gameClock.total - (this.clock ?? gameClock.total)) > LEAP;
      this.clock = gameClock.total; if (life.climate) this.early = false;
      if (climate !== this.season) { this.season = climate; this.next = this.role.people(climate); this.since = now; }
      if (leap && this.next) { for (const k of this.kinds) if (k.climate !== climate) this.wear(k); this.since = -Infinity; }
    }
    if (this.look % 4 || !this.next) return;
    const k = this.kinds.find((q) => q.live && q.climate !== this.season && now - this.kinds[q.twin].seen > UNSEEN);
    if (!k) return;
    const twin = this.kinds[k.twin];
    if (twin.climate !== this.season) this.wear(twin);
    twin.live = true; k.live = false; twin.used = k.used;
  }
  wear(k) {
    const p = this.next[k.i % this.next.length];
    k.climate = this.season;
    k.gear = (this.role.umbrellas && p.gear) || null;
    this.crowd.wear(k.i, p, k.gear === 'skis' ? 'fists' : k.umbrella || k.gear ? 'racket' : p.hold || this.role.hold);
  }

  // Their umbrella: up one after the other as the rain sets in, at once for whoever comes round the corner
  umbrella(rig, k, fresh, now) {
    // (or their skis, their board: with them or not for as long as they are in sight)
    if (k.gear) {
      if (fresh || rig.gearOf !== k.i) { rig.gearOf = k.i; rig.brolly = gearAlong(gameClock.minute, part(rig.seed * 13.37)) ? k.gear : false; }
      if (rig.brolly === k.gear) { this.skis.add(rig); return; }
    } else if (typeof rig.brolly === 'string') rig.brolly = false;
    if (!k.umbrella) { rig.brolly = false; return; }
    const up = umbrellaUp(this.season, part(rig.seed * 5.31));
    if (up !== rig.brolly && (fresh || now - this.since > part(rig.seed * 9.7) * 25)) rig.brolly = up;
    if (rig.held === 'umbrella' && rig.handAt) this.umbrellas.add(rig);
  }

  /** Which of the people a rig is, for good: of their sex, with their kit and hands */
  who(rig) {
    const { crowd, cast, me, role } = this, a = part(rig.seed * 7.317);
    if (rig.grip) rig.grip = GRIP;
    if (me?.rig === rig) { rig.setBuild({ scale: this.player.figure.scale, female: this.player.figure.female }); return (rig.who = -1); }
    rig.kit ??= Math.floor(rig.pose[rig.pose.length - 2] / 10 + 0.01); // (it goes with the girth: js/pedestrians.js)
    if (cast) { const i = Math.max(0, cast.findIndex((c) => c.rig === rig)), p = crowd.people[i]; rig.setBuild({ scale: p.scale * (cast[i].tall || 1), female: p.female }); return (rig.who = i); }
    const small = !!(rig.child || (rig.passerBy && part(rig.seed * 3.71) < CHILD)), hold = rig.holds || role.hold || 'open';
    const fits = [(k) => k.child === small, (k) => k.female === +!!rig.female, (k) => (k.hold || 'open') === hold, (k) => k.kit === undefined || k.kit === (rig.kit || 0)];
    let list = this.kinds.filter((k) => k.live);
    for (const f of fits) { const l = list.filter(f); if (l.length) list = l; } // (none like that: somebody else rather than nobody)
    // (few people in one place: nobody twice while there are others)
    if (this.count <= 12) { const least = Math.min(...list.map((k) => k.used || 0)); list = list.filter((k) => (k.used || 0) === least); }
    const k = list[Math.floor(a * list.length)], p = crowd.people[k.i];
    k.used = (k.used || 0) + 1;
    if (k.child) rig.setBuild({ scale: rig.child ? Math.min(rig.s, p.scale) : p.scale * (0.94 + 0.12 * a), female: p.female });
    else if (+!!rig.female !== k.female) rig.setBuild({ female: p.female });
    rig.tint ??= role.tint?.(rig, k.climate) ?? null;
    return (rig.who = k.i);
  }

  /** Who a rig of the crowd is, in the colours they have on (js/character/spec.js person()); null: nobody yet */
  specOf(rig) {
    const p = this.crowd?.people[rig.who ?? -1];
    if (!p) return null;
    const o = p.spec.outfit, [top, legs, hat, second] = rig.tint || [-1, -1, -1, -1], or = (c, was) => (c >= 0 ? c : was);
    return { ...p.spec, outfit: { ...o, topColours: [or(top, o.topColours[0]), or(second, o.topColours[1]), o.topColours[2]], bottomColours: [or(legs, o.bottomColours[0]), ...o.bottomColours.slice(1)], hatColours: [or(hat, o.hatColours[0]), o.hatColours[1]] } };
  }

  begin() {
    this.drawn = 0;
    if (!this.lib) { this.before.begin(); return; }
    if (!this.crowd) this.dress(climateNow());
    else if (this.role.seasons && !this.cast) this.changeClothes();
    this.crowd.begin(); this.player?.begin(); this.umbrellas?.begin(); this.skis?.begin();
  }
  add(rig, distance = 0) {
    this.drawn++;
    if (!this.crowd) { this.before.add(rig, distance); return; }
    const now = seconds(), away = now - (rig.seen ?? -Infinity); // (s since they were last in sight)
    if (rig.who >= 0 && away > UNSEEN && !this.kinds[rig.who].live) rig.who = this.kinds[rig.who].twin;
    const who = rig.who ?? this.who(rig);
    if (who < 0) { this.player.add(rig); return; }
    const k = this.kinds[who];
    if (this.role?.seasons && !this.cast) {
      const near = distance < NEAR;
      if (near) k.seen = now;
      if (rig.climate !== k.climate) { rig.climate = k.climate; rig.tint = this.role.tint?.(rig, k.climate) ?? null; }
      if (this.umbrellas) this.umbrella(rig, k, away > 3, now);
      if (near) rig.seen = now;
    }
    this.crowd.add(rig, who, distance);
  }
  end() { (this.crowd || this.before).end(); this.player?.end(); this.umbrellas?.end(); this.skis?.end(); }
  dispose() { this.crowd?.dispose(); this.umbrellas?.dispose(); this.skis?.dispose(); this.player?.dispose(); this.before?.meshes.forEach((m) => m.material.dispose()); this.box.removeFromParent(); }
}

/**
 * A crowd of at most `count`, used like a PersonCrowd.
 *  role: who they are and how dressed (ROLES)
 *  cast: instead, [{ rig, spec, tall? }], everybody somebody of their own (castOf)
 *  me: { rig, id: chosenFigure(), occasion, wear }: that rig is the player, as put together in the menu; wear: what they put
 *    on over it here (an outfit's parts)
 *  tint: (rig) => instead of the role's
 *  farDistance, castShadow, dress, shape: the PersonCrowd's before; before: () → another crowd to be drawn before
 *  receiveShadow; close: seen from near by in a room; glow: (the colour here) → what they shine by themselves
 */
export const peopleCrowd = (count, options) => new PeopleCrowd(count, options);

/** Somebody like the ready-made figure `id` (js/player-figure.js FIGURES): their body and clothes, a face and hair of their own by the seed;
 *  again: the clothes in other colours (somebody else in the room has them on) */
export function likeness(id, seed, again = false) {
  const m = madeFigure(id), r = randomPerson(seed * 9.7 + 1.3, { body: m.body });
  return { ...r, skin: tanned(r.skin), height: m.height, outfit: again ? { ...m.outfit, topColours: [COATS[seed % COATS.length], ...m.outfit.topColours.slice(1)], bottomColours: [TROUSERS[seed % TROUSERS.length], ...m.outfit.bottomColours.slice(1)] } : m.outfit };
}
