// tools/hud-lab/check.mjs
// Measures the displays on the page as they stand (tools/hud-lab/stage.mjs calls it, but it runs in the game as well):
// how much of the picture they cover, what lies over what, what is too small to read or to tap, what is cut off or off
// the screen, and which texts name a key where there is no keyboard. The limits are those of docs/hud-styleguide.md.
export const LIMITS = { text: 11, tap: 44, covered: 0.24, centre: 0.06 };
const CELL = 6; // px: the grid the covered area is counted on
/** The part of the picture that is kept free: the road, the figure, what one aims at (shares of width and height) */
export const centreOf = (w, h) => (h > w ? { x0: 0.08, x1: 0.92, y0: 0.3, y1: 0.6 } : h <= 500 ? { x0: 0.42, x1: 0.72, y0: 0.24, y1: 0.7 } : { x0: 0.3, x1: 0.7, y0: 0.24, y1: 0.7 }); // (held across, the left third is the displays')
export const KEY_WORDS = /\b(Space|Leertaste|Shift|Umschalt|Enter|Esc)\b|[[(]([A-Z]|[A-Z]\/[A-Z])[\])]|\b[WASDQEFK]\/[WASDQEFK]\b|\bTaste [A-Z]\b|\b(press|hold|halte?n?) [A-Z]\b/;

const nameOf = (e) => (e.id ? `#${e.id}` : `${e.tagName.toLowerCase()}${e.classList.length ? `.${[...e.classList].filter((c) => !/^(is|has)-/.test(c)).slice(0, 2).join('.')}` : ''}`);
const alphaOf = (colour) => { const m = /rgba?\(([^)]+)\)/.exec(colour); if (!m) return colour === 'transparent' ? 0 : 1; const p = m[1].split(/[,/ ]+/).filter(Boolean); return p.length > 3 ? +p[3] : 1; };
const seen = (e) => e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true;
function opacityOf(e) { let o = 1; for (let n = e; n && n !== document.body; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o; }
function paints(e, cs) {
  if (e.matches('canvas, img, video, input, svg')) return true;
  return alphaOf(cs.backgroundColor) > 0.08 || (cs.backgroundImage !== 'none' && !/gradient\(.*(transparent|rgba\(0, 0, 0, 0\))/.test(cs.backgroundImage)) || (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none' && alphaOf(cs.borderTopColor) > 0.1);
}
const box = (r) => ({ x0: r.left, y0: r.top, x1: r.right, y1: r.bottom });
const area = (a) => Math.max(0, a.x1 - a.x0) * Math.max(0, a.y1 - a.y0);
const cut = (a, b) => ({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) });

export function report({ touch = document.body.classList.contains('touch-enabled'), safe = [0, 0, 0, 0], errors = [], run = null } = {}) {
  const W = innerWidth, H = innerHeight, units = [], texts = [], taps = [], clipped = new Set();
  const screen = { x0: 0, y0: 0, x1: W, y1: H };
  const walk = (e, unit) => {
    // (the map data's credit is the law's, not the HUD's)
    if (e.id === 'canvas-container' || e.matches('script, style, link, template, .icon-sprite, .hud-attribution')) return;
    if (!seen(e) || opacityOf(e) < 0.12) return;
    const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    let mine = unit;
    if (!unit && r.width > 1 && r.height > 1 && paints(e, cs)) { mine = { e, name: nameOf(e), ...box(r), text: '' }; units.push(mine); }
    if (touch && e.matches('button, a[href], [role="button"], input, select') && cs.pointerEvents !== 'none' && r.width > 1 && area(cut(box(r), screen)) > 0) taps.push({ e, w: r.width, h: r.height });
    for (const n of e.childNodes) {
      if (n.nodeType === 1) { walk(n, mine); continue; }
      if (n.nodeType !== 3 || !n.nodeValue.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const t = range.getBoundingClientRect();
      if (t.width < 1) continue;
      const scale = e.offsetWidth ? r.width / e.offsetWidth : 1;
      texts.push({ e, text: n.nodeValue.trim(), px: parseFloat(cs.fontSize) * Math.min(1, scale || 1) });
      if (!mine) { const own = { e, name: nameOf(e), ...box(t), text: n.nodeValue.trim(), bare: true }; units.push(own); }
      if (e.scrollWidth > e.clientWidth + 1 && cs.overflowX !== 'visible' && e.clientWidth > 0) clipped.add(`${nameOf(e)} «${n.nodeValue.trim().slice(0, 40)}»`);
    }
  };
  for (const e of document.body.children) walk(e, null);
  // --- how much of the picture
  const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL), grid = new Uint8Array(cols * rows), C = centreOf(W, H);
  const stick = document.getElementById('touch-stick'), marks = (u) => u.e.closest('[data-anchored], .pk-badge, .cnt-bub, .hud-tag, .mission-points-pop');
  let dialog = false;
  for (const u of units) {
    if (stick?.contains(u.e)) continue;
    if (area(u) > 0.92 * W * H) { dialog ||= u.e.matches('.mission-overlay') || !!u.e.closest('.mission-overlay'); u.whole = true; }
    const p = cut(u, screen);
    for (let j = Math.floor(p.y0 / CELL); j < Math.min(rows, p.y1 / CELL); j++) for (let i = Math.floor(p.x0 / CELL); i < Math.min(cols, p.x1 / CELL); i++) grid[j * cols + i] = 1;
  }
  let all = 0, inC = 0, centre = 0;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const on = grid[j * cols + i], x = ((i + 0.5) * CELL) / W, y = ((j + 0.5) * CELL) / H;
    all += on;
    if (x > C.x0 && x < C.x1 && y > C.y0 && y < C.y1) { inC++; centre += on; }
  }
  // --- what lies over what
  const overlaps = [], solid = units.filter((u) => !u.whole && !stick?.contains(u.e) && !marks(u));
  for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) {
    const a = solid[i], b = solid[j], o = cut(a, b);
    if (o.x1 - o.x0 > 2 && o.y1 - o.y0 > 2 && area(o) > 24) overlaps.push(`${a.name} × ${b.name} (${Math.round(o.x1 - o.x0)}×${Math.round(o.y1 - o.y0)})`);
  }
  const [top, right, bottom, left] = safe;
  const off = solid.filter((u) => u.x0 < left - 1 || u.y0 < top - 1 || u.x1 > W - right + 1 || u.y1 > H - bottom + 1).map((u) => `${u.name} [${[u.x0, u.y0, u.x1, u.y1].map(Math.round)}]`);
  const small = new Set(texts.filter((t) => t.px < LIMITS.text - 0.3).map((t) => `${nameOf(t.e)} ${t.px.toFixed(1)}px «${t.text.slice(0, 24)}»`));
  const tapsSmall = new Set(taps.filter((t) => Math.min(t.w, t.h) < LIMITS.tap - 0.5).map((t) => `${nameOf(t.e)} ${Math.round(t.w)}×${Math.round(t.h)}`));
  const keys = touch ? new Set(texts.filter((t) => t.e.tagName !== 'KBD' && KEY_WORDS.test(t.text)).map((t) => `${nameOf(t.e)} «${t.text.slice(0, 70)}»`)) : new Set();
  // (a round button's label within its circle, at the height it stands)
  for (const l of document.querySelectorAll('.touch-action:not([hidden]) .touch-label')) {
    const b = l.closest('.touch-action').getBoundingClientRect(), range = document.createRange();
    range.selectNodeContents(l);
    const lines = [...range.getClientRects()], widest = lines.reduce((a, r) => (r.width > a.width ? r : a), lines[0]), t = lines.length ? { width: widest.width, top: widest.top, bottom: widest.bottom } : { width: 0, top: b.top + b.height / 2, bottom: b.top + b.height / 2 }, radius = b.width / 2, y = Math.max(Math.abs(t.top - b.top - radius), Math.abs(t.bottom - 1.5 - b.top - radius)), chord = 2 * Math.sqrt(Math.max(0, radius * radius - y * y));
    if (t.width > chord + 1) clipped.add(`button «${l.textContent}» ${Math.round(t.width)} > ${Math.round(chord)}`);
  }
  // (down to where the displays at the top reach, one under the other)
  let topEnd = top;
  for (const u of solid.filter((v) => !v.e.closest('#touch-controls')).sort((a, b) => a.y0 - b.y0)) if (u.y0 < H * 0.42 && u.y0 <= topEnd + 60) topEnd = Math.max(topEnd, u.y1);
  return {
    size: `${W}×${H}`, mission: run?.def?.id ?? null, phase: run?.phase ?? null, step: run?.index ?? null, dialog,
    covered: +(all / (cols * rows)).toFixed(3), centre: +(centre / inC).toFixed(3), topEnd: Math.round(topEnd),
    overlaps, off, clipped: [...clipped], small: [...small], taps: [...tapsSmall], keys: [...keys], errors: [...errors],
    units: units.map((u) => `${u.name} [${[u.x0, u.y0, u.x1, u.y1].map(Math.round)}]`)
  };
}
/** What of a report breaks the rules, a line each */
export function findings(r) {
  const out = [];
  if (!r.dialog && r.covered > LIMITS.covered) out.push(`covers ${Math.round(r.covered * 100)} %`);
  if (!r.dialog && r.centre > LIMITS.centre) out.push(`centre ${Math.round(r.centre * 100)} %`);
  for (const k of ['overlaps', 'off', 'clipped', 'small', 'taps', 'keys', 'errors']) for (const v of r[k]) out.push(`${k}: ${v}`);
  return out;
}
