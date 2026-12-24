import { RULES, SLEIGH, TAGS, arrive, besides, car, createField, keepOut, linesOf, stepField, tagOf } from '../../js/missions-data-triage.js';

// Players for the tipped sleigh: `skill` 0..1 (how sure of the tags, how well they choose who comes next)
const DT = 1 / 30, WALK = 4.2;
export function triageBot(g, skill = 1, { rnd = Math.random } = {}) {
  let think = 0;
  const dist = (p) => Math.hypot(p.at.x - g.x, p.at.z - g.z);
  const next = () => {
    const c = car(g), free = g.people.filter((p) => !p.aboard), worst = (p) => (skill > 0.5 ? -p.state : dist(p));
    const boy = g.people.find((p) => p.lost), open = free.filter((p) => !p.tag && (p.found || g.asked) && (p !== boy || free.every((q) => q === boy || q.tag)));
    if (c && c.load.length < RULES.seats) { const w = free.filter((p) => p.tag && p.tag !== 'green'); const red = skill > 0.4 ? w.filter((p) => p.tag === 'red') : w; const l = (red.length ? red : w).sort((a, b) => worst(a) - worst(b)); if (l.length) return l[0]; }
    const again = open.find((p) => p.sunk);
    if (again) return again;
    const reds = free.filter((p) => p.tag === 'red' && !p.treated);
    if (open.length && !(skill > 0.85 && reds.some((p) => p.state < 60))) return open.sort((a, b) => dist(a) - dist(b))[0];
    if (boy.tag && !boy.home) return { home: true };
    const todo = free.filter((p) => p.tag && !p.treated).sort((a, b) => (a.tag === b.tag ? dist(a) - dist(b) : TAGS.indexOf(a.tag) - TAGS.indexOf(b.tag)));
    return todo[0] || null;
  };
  return () => {
    const inp = { x: g.x, z: g.z, hold: false, tag: null };
    if ((think -= DT) > 0) return inp;
    const p = next();
    if (!p) return inp;
    let to = p.home ? { x: 2613, z: 441.8 } : p.at;
    // (round the barn)
    if (Math.hypot(to.x - g.x, to.z - g.z) > 14 && Math.min(g.z, to.z) < 404 && Math.max(g.z, to.z) > 398) { const out = to.z > 401, lane = Math.abs(g.x - 2602) < 2.6; to = out ? { x: lane || g.z > 396 ? 2602 : 2600, z: 407 } : { x: 2602, z: lane && g.z < 410 ? 392 : 407 }; }
    // (and round the sleigh)
    { const lx = to.x - g.x, lz = to.z - g.z, L = Math.hypot(lx, lz) || 1, sx = SLEIGH.x - g.x, sz = SLEIGH.z - g.z, k = (sx * lx + sz * lz) / L, off = (sx * lz - sz * lx) / L; if (k > 0 && k < L && Math.abs(off) < 2.6) { const m = off >= 0 ? -1 : 1; to = { x: SLEIGH.x + (lz / L) * 3.6 * m, z: SLEIGH.z - (lx / L) * 3.6 * m }; } }
    const d = Math.hypot(to.x - g.x, to.z - g.z);
    if (d > (p.home ? 0.5 : 1.3)) { const v = Math.min(d, WALK * (0.75 + 0.25 * skill) * DT), q = keepOut(g.x + ((to.x - g.x) / d) * v, g.z + ((to.z - g.z) / d) * v); inp.x = q.x; inp.z = q.z; return inp; }
    const B = besides(g);
    if (!B.p) return inp;
    if (B.does === 'look') {
      inp.hold = true;
      const n = linesOf(B.p), sure = (B.p.walks && n >= 1) || n >= 4 || (n >= 2 && B.p.breath > 30) || (n >= 3 && !B.p.pulse);
      if (sure || (skill < 0.4 && n >= 1)) { inp.tag = rnd() < 0.45 + 0.55 * skill && sure ? tagOf(B.p) : TAGS[Math.floor(rnd() * 3)]; think = 0.25 + (1 - skill) * 1.4; }
    } else if (B.does) { inp.hold = true; if (g.held) think = 0.2; }
    return inp;
  };
}
export function playTriage(skill = 1, { limit = 500, rnd = Math.random } = {}) {
  const g = createField(), log = {};
  arrive(g);
  g.x = 2616; g.z = 424;
  const bot = triageBot(g, skill, { rnd });
  while (!g.done && g.t < limit) { stepField(g, DT, bot()); for (const e of g.events) log[e.kind] = (log[e.kind] || 0) + 1; g.events.length = 0; }
  return { g, log };
}
