import { el } from './dom.js';
import { t } from './i18n.js';
import { msg } from './messages.js';
import { groundHeight } from './terrain.js';
import { slopeAt } from './missions-data-splitboard.js';
import { DOWN_ROUTE, KEYS, TOUR, UP_ROUTE } from './missions-data-pischahorn.js';

// js/missions-pischahorn-hud.js
// What the ski tour on the Pischahorn shows on the screen (js/missions-pischahorn.js):
//   createTourHud    at the top: the points and the multiplier, the gauge of the stage (the pulse with its green and red
//                    ranges, the legs, the wind), the slope under the skis; in the middle below: the bar for what wants a moment
//                    (the skins' needle, the heel's flick); a word for what just happened.
//   createPlanPanel  in the cabin: the map of the tour with the terrain's slope classes and the three key slopes, the
//                    bulletin with its rose, the slopes to mark.

const DEG = Math.PI / 180;
const CSS = `
.pih { position: fixed; left: 50%; top: calc(max(12px, env(safe-area-inset-top)) + 66px); transform: translateX(-50%); z-index: 13; width: 322px; box-sizing: border-box; padding: 9px 14px 11px; pointer-events: none; font-variant-numeric: tabular-nums; }
.pih-top { display: flex; align-items: baseline; gap: 10px; }
.pih-points { font: 800 26px/1 system-ui, sans-serif; } .pih-unit { font-size: 11px; font-weight: 600; opacity: 0.65; margin-left: -5px; }
.pih-mult { margin-left: auto; padding: 3px 9px 4px; border-radius: 8px; font: 800 17px/1 system-ui, sans-serif; background: rgba(255,255,255,0.12); color: rgba(255,255,255,0.75); }
.pih-mult[data-m='2'] { background: #2f6fd0; color: #fff; } .pih-mult[data-m='3'] { background: #1f9d6b; color: #fff; } .pih-mult[data-m='4'] { background: #e08a12; color: #fff; } .pih-mult[data-m='5'] { background: #ffc83d; color: #201600; }
.pih-mult.is-up { animation: pih-pop 0.35s ease-out; } @keyframes pih-pop { 40% { transform: scale(1.35); } }
.pih-row { display: flex; align-items: center; gap: 9px; margin-top: 8px; font-size: 11.5px; font-weight: 600; } .pih-row[hidden] { display: none; }
.pih-row > b { width: 42px; font-weight: 600; opacity: 0.75; } .pih-row > em { font-style: normal; min-width: 34px; text-align: right; }
.pih-gauge { position: relative; flex: 1; height: 11px; border-radius: 6px; background: rgba(255,255,255,0.13); overflow: hidden; }
.pih-gauge > i, .pih-gauge > u { position: absolute; top: 0; bottom: 0; } .pih-gauge > i { background: rgba(74,222,128,0.42); } .pih-gauge > u { right: 0; background: rgba(248,113,113,0.5); }
.pih-gauge > span { position: absolute; top: 0; bottom: 0; left: 0; width: 100%; background: #fff; opacity: 0.92; transform-origin: left; }
.pih-gauge[data-zone='good'] > span { background: #4ade80; } .pih-gauge[data-zone='bad'] > span { background: #f87171; } .pih-gauge[data-zone='warn'] > span { background: #ffc83d; }
.pih-slope { display: inline-flex; align-items: center; gap: 6px; flex: 1; } .pih-slope > strong { padding: 2px 7px; border-radius: 6px; background: rgba(255,255,255,0.16); font-weight: 800; }
.pih-slope > strong[data-c='1'] { background: #ffe03c; color: #221b00; } .pih-slope > strong[data-c='2'] { background: #f58c28; color: #221000; } .pih-slope > strong[data-c='3'] { background: #dc325a; color: #fff; }
.pih-slope > span { opacity: 0.85; } .pih-slope[data-core='1'] > span { color: #ff9fd6; opacity: 1; }
.pih-flash { position: absolute; left: 50%; top: calc(100% + 14px); transform: translateX(-50%); pointer-events: none; white-space: nowrap; font: 800 21px/1.1 system-ui, sans-serif; color: #fff; text-shadow: 0 2px 7px rgba(0,0,0,0.8); opacity: 0; transition: opacity 0.2s; }
.pih-flash.is-on { opacity: 1; } .pih-flash.is-good { color: #8df0b4; } .pih-flash.is-gold { color: #ffd45e; } .pih-flash.is-bad { color: #ff9484; }
.pih-moment { position: fixed; left: 50%; bottom: 40vh; transform: translateX(-50%); z-index: 13; width: 264px; padding: 9px 14px 12px; pointer-events: none; text-align: center; font: 700 13px/1.2 system-ui, sans-serif; } .pih-moment[hidden] { display: none; }
.pih-moment.is-low { bottom: 92px; }
.pih-track { position: relative; height: 16px; margin-top: 7px; border-radius: 8px; background: rgba(255,255,255,0.15); } .pih-track > i { position: absolute; top: 0; bottom: 0; border-radius: 6px; background: rgba(255,200,61,0.4); } .pih-track > i + i { background: #4ade80; }
.pih-track > span { position: absolute; top: -4px; bottom: -4px; width: 5px; margin-left: -2.5px; border-radius: 3px; background: #fff; box-shadow: 0 0 0 2px rgba(12,14,20,0.7); }
.pip { position: fixed; right: 20px; top: 88px; z-index: 14; width: 408px; box-sizing: border-box; padding: 13px 15px 14px; font: 500 13px/1.35 system-ui, sans-serif; color: #fff; }
.pip[hidden] { display: none !important; }
.pip h3 { margin: 0 0 2px; font: 800 15px/1.2 system-ui, sans-serif; } .pip canvas { display: block; width: 100%; border-radius: 9px; margin: 9px 0; background: #dfe7ef; }
.pip-head { display: flex; gap: 12px; align-items: center; } .pip-head canvas { width: 66px; height: 66px; margin: 0; background: none; flex: none; } .pip-head p { margin: 0; opacity: 0.92; } .pip-level { display: inline-block; margin-bottom: 3px; padding: 1px 7px; border-radius: 6px; background: #ff9800; color: #221400; font-weight: 800; font-size: 11.5px; }
.pip button { display: flex; align-items: center; gap: 9px; width: 100%; margin-top: 6px; padding: 7px 10px; border: 1px solid rgba(255,255,255,0.16); border-radius: 9px; background: rgba(255,255,255,0.07); color: #fff; font: 600 13px/1.2 system-ui, sans-serif; text-align: left; cursor: pointer; pointer-events: auto; }
.pip button > b { flex: none; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: #fff; color: #14202e; font-weight: 800; } .pip button > small { margin-left: auto; font-weight: 700; opacity: 0.75; white-space: nowrap; }
.pip button > span > i { display: block; font-style: normal; font-weight: 500; font-size: 11.5px; opacity: 0.75; } .pip button[aria-pressed='true'] { background: rgba(220,50,130,0.42); border-color: #ff86c8; } .pip button[aria-pressed='true'] > b { background: #ff4fae; color: #fff; } .pip button[aria-pressed='true'] > small { opacity: 1; }
.pip button.pip-go { justify-content: center; margin-top: 9px; background: #ffc83d; border-color: transparent; color: #221a00; font-weight: 800; } .pip.is-done button:not(.pip-go) { pointer-events: none; } .pip.is-done .pip-go { display: none; }
.pip button[data-right='1']::after { content: '✓'; color: #8df0b4; font-weight: 800; } .pip button[data-right='0']::after { content: '✗'; color: #ff9484; font-weight: 800; }
@media (max-width: 820px), (max-height: 520px) {
  .pih { width: 228px; padding: 6px 10px 8px; } .pih-points { font-size: 19px; } .pih-mult { font-size: 14px; padding: 2px 7px 3px; } .pih-row { margin-top: 5px; font-size: 10.5px; } .pih-row > b { width: 34px; } .pih-gauge { height: 8px; } .pih-flash { top: calc(100% + 8px); font-size: 16px; }
  .pih-moment { bottom: 42vh; width: 220px; }
  .pip { right: max(10px, env(safe-area-inset-right)); top: 74px; width: 470px; padding: 8px 10px 9px; font-size: 11px; display: grid; grid-template-columns: 218px 1fr; column-gap: 10px; } .pip > canvas { grid-column: 1; margin: 5px 0 0; } .pip-head { grid-column: 1; } .pip-head canvas { width: 46px; height: 46px; } .pip h3 { font-size: 12.5px; } .pip-list { grid-column: 2; grid-row: 1 / span 3; } .pip button { padding: 5px 7px; font-size: 11.5px; margin-top: 4px; } .pip button > span > i { font-size: 10px; } .pip-go { min-height: 32px; }
}
@media (max-height: 520px) { .pih-moment { bottom: 29vh; padding: 6px 12px 9px; } .pih-moment.is-low { bottom: 12px; } }
@media (max-height: 480px) { .pih { top: calc(max(20px, env(safe-area-inset-top)) + 56px); } }
@media (max-width: 560px) { .pip { left: 8px; right: 8px; width: auto; top: 220px; display: block; } }
@media (max-width: 820px) and (min-height: 481px) { .pih { top: calc(max(12px, env(safe-area-inset-top)) + 150px); } }
`;
function ensureStyle() {
  if (document.getElementById('pischahorn-css')) return;
  const s = el('style', null, CSS);
  s.id = 'pischahorn-css';
  document.head.append(s);
}
const setText = (n, v) => { if (n.textContent !== v) n.textContent = v; };
const pct = (v) => `${Math.max(0, Math.min(100, 100 * v)).toFixed(1)}%`;

export function createTourHud(run) {
  ensureStyle();
  const root = el('div', 'panel pih'), top = el('div', 'pih-top'), points = el('span', 'pih-points', '0'), mult = el('span', 'pih-mult', '×1');
  top.append(points, el('span', 'pih-unit', t('pts')), mult);
  const row = () => { const r = el('div', 'pih-row'), name = el('b'), g = el('div', 'pih-gauge'), i = el('i'), u = el('u'), fill = el('span'), n = el('em'); g.append(i, u, fill); r.append(name, g, n); return { r, name, g, i, u, fill, n }; };
  const gauge = row(), slope = el('div', 'pih-row'), chip = el('div', 'pih-slope'), deg = el('strong'), core = el('span');
  chip.append(deg, core); slope.append(el('b', null, t('Slope')), chip);
  const flash = el('div', 'pih-flash');
  root.append(top, gauge.r, slope, flash);
  const moment = el('div', 'panel pih-moment'), label = el('div'), track = el('div', 'pih-track'), ok = el('i'), good = el('i'), mark = el('span');
  track.append(ok, good, mark); moment.append(label, track); moment.hidden = true;
  root.hidden = true;
  document.body.append(root, moment);
  run.cleanups.push(() => { root.remove(); moment.remove(); });
  let shown = 0, was = 1, flashT = 0, kind = '';
  const setGauge = (k, title, a = null, b = null) => {
    if (kind === k) return;
    kind = k;
    gauge.name.textContent = t(title);
    gauge.i.style.display = a ? '' : 'none'; gauge.u.style.display = b != null ? '' : 'none';
    if (a) { gauge.i.style.left = pct(a[0]); gauge.i.style.width = pct(a[1] - a[0]); }
    if (b != null) gauge.u.style.left = pct(b);
  };
  const P = TOUR.pulse, share = (v) => (v - P.rest) / (P.max - P.rest);
  return {
    flash(text, tone = '', seconds = 1.5) { flash.textContent = t(text); flash.className = `pih-flash is-on ${tone}`; flashT = seconds; },
    /** { points, mult, stage: 'skin' | 'ski' | 'foot' | 'plain' (the points alone) | null, pulse, red, legs, wind, warn, slope (rad), core, moment: { text, ok, good: [a, b], at } | null } */
    update(dt, s) {
      root.hidden = !s.stage;
      const target = Math.round(s.points);
      shown = Math.abs(target - shown) < 1 ? target : shown + (target - shown) * Math.min(1, dt * 9);
      setText(points, String(Math.round(shown)));
      if (s.mult !== was) { setText(mult, `×${s.mult}`); mult.dataset.m = s.mult; mult.classList.remove('is-up'); if (s.mult > was) { void mult.offsetWidth; mult.classList.add('is-up'); } was = s.mult; }
      let f = 0, zone = '', n = '';
      if (s.stage === 'ski') { setGauge('legs', 'Legs'); f = s.legs; zone = s.legs < 0.12 ? 'bad' : s.legs < 0.35 ? 'warn' : 'good'; n = `${Math.round(100 * s.legs)} %`; } else if (s.stage === 'foot') { setGauge('wind', 'Wind'); f = s.wind; zone = s.wind > 0.7 ? 'bad' : s.warn ? 'warn' : ''; n = `${Math.round(12 + 74 * s.wind)}`; } else { setGauge('pulse', 'Pulse', P.green.map(share), share(P.red)); f = share(s.pulse); zone = s.red ? 'bad' : s.pulse >= P.green[0] && s.pulse <= P.green[1] ? 'good' : ''; n = `${Math.round(s.pulse)}`; }
      gauge.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, f)).toFixed(3)})`;
      if (gauge.g.dataset.zone !== zone) gauge.g.dataset.zone = zone;
      setText(gauge.n, n);
      gauge.r.hidden = s.stage === 'plain'; slope.hidden = s.stage === 'foot' || s.stage === 'plain';
      const d = Math.round((s.slope || 0) / DEG), c = d >= 40 ? '3' : d >= 35 ? '2' : d >= 30 ? '1' : '0';
      setText(deg, `${d}°`);
      if (deg.dataset.c !== c) deg.dataset.c = c;
      if (chip.dataset.core !== (s.core ? '1' : '0')) { chip.dataset.core = s.core ? '1' : '0'; }
      setText(core, s.core ? t('core zone') : d >= 30 ? t('outside the core zone') : '');
      moment.hidden = !s.moment;
      moment.classList.toggle('is-low', s.stage === 'plain');
      if (s.moment) {
        const m = s.moment;
        setText(label, t(m.text));
        ok.style.display = m.ok ? '' : 'none';
        if (m.ok) { ok.style.left = pct(m.ok[0]); ok.style.width = pct(m.ok[1] - m.ok[0]); }
        good.style.left = pct(m.good[0]); good.style.width = pct(m.good[1] - m.good[0]);
        mark.style.left = pct(m.at);
      }
      if (flashT > 0 && (flashT -= dt) <= 0) flash.classList.remove('is-on');
    }
  };
}

// --- The plan in the cabin ------------------------------------------------------------------------------------------------------------
const MAP = { x0: 6700, x1: 9060, z0: -2620, z1: -1660, cell: 10 };
/** The terrain as a map: grey relief, contour lines each 100 m, the slope classes of swisstopo from 30° */
function drawMap(canvas) {
  const w = Math.round((MAP.x1 - MAP.x0) / MAP.cell), h = Math.round((MAP.z1 - MAP.z0) / MAP.cell), base = document.createElement('canvas');
  base.width = w; base.height = h;
  const c = base.getContext('2d'), img = c.createImageData(w, h), s = {}, row = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = MAP.x0 + (i + 0.5) * MAP.cell, z = MAP.z0 + (j + 0.5) * MAP.cell, y = groundHeight(x, z) + 1558, k = (j * w + i) * 4;
    slopeAt(groundHeight, x, z, s, 9);
    const d = s.slope / DEG, light = Math.max(0.55, Math.min(1.06, 0.94 + 0.35 * (s.gx * 0.7 + s.gz * 0.7)));
    const col = d >= 40 ? [220, 60, 98] : d >= 35 ? [246, 156, 62] : d >= 30 ? [255, 226, 84] : [238, 243, 248];
    const line = Math.floor(y / 100) !== Math.floor((row[i] ?? y) / 100) || (i && Math.floor(y / 100) !== Math.floor(row.left / 100)) ? 0.72 : 1;
    row[i] = y; row.left = y;
    for (let q = 0; q < 3; q++) img.data[k + q] = Math.min(255, col[q] * light * line);
    img.data[k + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  canvas.width = w * 4; canvas.height = h * 4;
  const x = canvas.getContext('2d'), X = (v) => ((v - MAP.x0) / (MAP.x1 - MAP.x0)) * canvas.width, Z = (v) => ((v - MAP.z0) / (MAP.z1 - MAP.z0)) * canvas.height;
  x.imageSmoothingEnabled = true;
  x.drawImage(base, 0, 0, canvas.width, canvas.height);
  const line = (pts, colour, width, dash = []) => { x.setLineDash(dash); x.strokeStyle = colour; x.lineWidth = width; x.lineJoin = x.lineCap = 'round'; x.beginPath(); for (let i = 0; i < pts.length; i += 2) x.lineTo(X(pts[i]), Z(pts[i + 1])); x.stroke(); };
  line(UP_ROUTE, '#1f63d8', 5); line(DOWN_ROUTE, '#1f63d8', 5, [3, 11]);
  x.setLineDash([]);
  x.font = '800 27px system-ui, sans-serif'; x.textBaseline = 'middle';
  const name = (text, px, pz, align = 'left') => { x.textAlign = align; x.lineWidth = 7; x.strokeStyle = 'rgba(255,255,255,0.9)'; x.strokeText(text, px, pz); x.fillStyle = '#17202b'; x.fillText(text, px, pz); };
  name('Pischa 2483', X(6830), Z(-1690)); name('Pischahorn 2979', X(9040), Z(-2585), 'right');
  return { X, Z, x, base: x.getImageData(0, 0, canvas.width, canvas.height) };
}
function drawRose(canvas, b) {
  const R = 62, x = canvas.getContext('2d'), a = (deg) => (deg - 90) * DEG;
  canvas.width = canvas.height = 2 * R + 40;
  x.translate(R + 20, R + 20);
  x.fillStyle = 'rgba(255,255,255,0.12)'; x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill();
  x.fillStyle = '#ff4fae'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R, a(b.from), a(b.to < b.from ? b.to + 360 : b.to)); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(255,255,255,0.5)'; x.lineWidth = 1.5;
  for (let d = 0; d < 360; d += 45) { x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a(d + 22.5)) * R, Math.sin(a(d + 22.5)) * R); x.stroke(); }
  x.fillStyle = '#fff'; x.font = '800 19px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const [d, n] of [[0, 'N'], [90, t('E')], [180, 'S'], [270, 'W']]) x.fillText(n, Math.cos(a(d)) * (R + 11), Math.sin(a(d)) * (R + 11));
}
const FACES = [['N', 'N'], ['NE', 'NO'], ['E', 'O'], ['SE', 'SO'], ['S', 'S'], ['SW', 'SW'], ['W', 'W'], ['NW', 'NW']];
const facing = (deg) => msg(...FACES[Math.round((((deg % 360) + 360) % 360) / 45) % 8]);

/** onToggle(k), onDone(): the buttons (the keys are the mission's) */
export function createPlanPanel(run, bulletin, { onToggle, onDone }) {
  ensureStyle();
  const root = el('div', 'panel pip'), head = el('div', 'pip-head'), rose = document.createElement('canvas'), words = el('div'), map = document.createElement('canvas'), list = el('div', 'pip-list');
  words.append(el('span', 'pip-level', t('Danger 3 · considerable')), el('p', null, t(msg('Wind slab above 2400 m, slopes facing {zone|t}. {why|t}', 'Triebschnee oberhalb 2400 m, Expositionen {zone|t}. {why|t}', { zone: msg(...bulletin.zone), why: msg(...bulletin.why) }))));
  head.append(rose, words);
  const title = el('h3', null, t('Which slopes lie in the core zone?'));
  const buttons = KEYS.map((k, i) => {
    const b = el('button'), text = el('span', null, t(msg(...k.name)));
    b.type = 'button';
    text.append(el('i', null, t(msg('faces {f|t} · up to {d}° · {m} m', 'Exposition {f|t} · bis {d}° · {m} m', { f: facing(k.aspect), d: k.steep, m: Math.round((groundHeight(k.at.x, k.at.z) + 1558) / 10) * 10 }))));
    b.append(el('b', null, String(i + 1)), text, el('small', null, ''));
    b.addEventListener('click', () => { onToggle(i); b.blur(); });
    return b;
  });
  const go = el('button', 'pip-go', t('Settle the plan'));
  go.type = 'button';
  go.addEventListener('click', () => { onDone(); go.blur(); });
  list.append(title, ...buttons, go);
  root.append(head, map, list);
  document.body.append(root);
  drawRose(rose, bulletin);
  const M = drawMap(map);
  const paint = (marks, done) => {
    const { x, X, Z } = M;
    x.putImageData(M.base, 0, 0);
    KEYS.forEach((k, i) => {
      const px = X(k.at.x), pz = Z(k.at.z), a = (k.aspect - 90) * DEG;
      x.strokeStyle = marks[i] ? '#e01a86' : '#14202e'; x.lineWidth = 6; x.beginPath(); x.moveTo(px + Math.cos(a) * 24, pz + Math.sin(a) * 24); x.lineTo(px + Math.cos(a) * 50, pz + Math.sin(a) * 50); x.stroke();
      x.fillStyle = x.strokeStyle; x.beginPath(); x.moveTo(px + Math.cos(a) * 64, pz + Math.sin(a) * 64); x.lineTo(px + Math.cos(a + 0.28) * 46, pz + Math.sin(a + 0.28) * 46); x.lineTo(px + Math.cos(a - 0.28) * 46, pz + Math.sin(a - 0.28) * 46); x.fill();
      x.beginPath(); x.arc(px, pz, 23, 0, 7); x.fillStyle = marks[i] ? '#ff4fae' : '#ffffff'; x.fill(); x.lineWidth = 5; x.stroke();
      x.fillStyle = marks[i] ? '#fff' : '#14202e'; x.font = '800 30px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(i + 1), px, pz + 2);
      buttons[i].setAttribute('aria-pressed', marks[i] ? 'true' : 'false');
      setText(buttons[i].lastChild, t(marks[i] ? 'critical' : 'fine'));
      if (done) buttons[i].dataset.right = done[i] ? '1' : '0';
    });
    root.classList.toggle('is-done', !!done);
  };
  paint([false, false, false], null);
  const off = () => root.remove();
  run.cleanups.push(off);
  return { paint, remove: off, show(on) { if (root.hidden === on) root.hidden = !on; } };
}
