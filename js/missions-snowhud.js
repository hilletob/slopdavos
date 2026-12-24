import { el } from './dom.js';
import { t } from './i18n.js';

// js/missions-snowhud.js
// What the three snow clearing missions show at the top of the picture (js/missions-snowwork.js, js/missions-plough.js): the
// points and the multiplier with the time it has left, a gauge with its green range (the scoop's load, the auger's), and
// the roadbook: what comes next along the way, how far off and on which side. A short word below it for what just happened.

const CSS = `
.snw { position: fixed; left: 50%; top: calc(max(12px, env(safe-area-inset-top)) + 66px); transform: translateX(-50%); z-index: 13; width: 330px; padding: 9px 14px 11px; pointer-events: none; font-variant-numeric: tabular-nums; }
.snw-top { display: flex; align-items: baseline; gap: 10px; }
.snw-points { font: 800 26px/1 system-ui, sans-serif; }
.snw-unit { font-size: 11px; font-weight: 600; opacity: 0.65; margin-left: -5px; }
.snw-mult { margin-left: auto; padding: 3px 9px 4px; border-radius: 8px; font: 800 17px/1 system-ui, sans-serif; background: rgba(255, 255, 255, 0.12); color: rgba(255, 255, 255, 0.75); transition: background 0.2s, color 0.2s; }
.snw-mult[data-m='2'] { background: #2f6fd0; color: #fff; } .snw-mult[data-m='3'] { background: #1f9d6b; color: #fff; }
.snw-mult[data-m='4'] { background: #e08a12; color: #fff; } .snw-mult[data-m='5'] { background: #ffc83d; color: #201600; }
.snw-mult.is-up { animation: snw-pop 0.35s ease-out; }
@keyframes snw-pop { 40% { transform: scale(1.35); } }
.snw-left { height: 3px; margin-top: 7px; border-radius: 3px; background: rgba(255, 255, 255, 0.12); overflow: hidden; }
.snw-left > span { display: block; height: 100%; background: #ffc83d; transform-origin: left; }
.snw-row { display: flex; align-items: center; gap: 9px; margin-top: 8px; font-size: 11px; font-weight: 600; }
.snw-row > b { width: 62px; font-weight: 600; opacity: 0.75; }
.snw-gauge { position: relative; flex: 1; height: 11px; border-radius: 6px; background: rgba(255, 255, 255, 0.13); overflow: hidden; }
.snw-gauge > i { position: absolute; top: 0; bottom: 0; background: rgba(74, 222, 128, 0.42); } .snw-gauge > u { position: absolute; top: 0; bottom: 0; background: rgba(248, 113, 113, 0.42); }
.snw-gauge > span { position: absolute; top: 0; bottom: 0; left: 0; width: 100%; background: #fff; opacity: 0.9; transform-origin: left; border-radius: 0 3px 3px 0; }
.snw-gauge[data-zone='good'] > span { background: #4ade80; } .snw-gauge[data-zone='over'] > span { background: #f87171; }
.snw-road { display: flex; flex-direction: column; gap: 3px; margin-top: 8px; }
.snw-road > div { display: flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 600; }
.snw-road > div + div { opacity: 0.6; font-size: 11.5px; } .snw-road > div[hidden] { display: none; }
.snw-road em { flex: none; display: inline-grid; place-items: center; width: 20px; height: 20px; border-radius: 6px; font: 800 12px/1 system-ui, sans-serif; font-style: normal; background: #ffc83d; color: #201600; }
.snw-road [data-tone='bad'] em { background: #ef5b4c; color: #fff; } .snw-road [data-tone='go'] em { background: #3f8cff; color: #fff; }
.snw-road small { margin-left: auto; white-space: nowrap; font-size: 11.5px; opacity: 0.8; }
.snw-flash { position: absolute; left: 50%; top: calc(100% + 14px); transform: translateX(-50%); z-index: 13; pointer-events: none; white-space: nowrap; font: 800 21px/1.1 system-ui, sans-serif; color: #fff; text-shadow: 0 2px 7px rgba(0, 0, 0, 0.8); opacity: 0; transition: opacity 0.2s; }
.snw-flash.is-on { opacity: 1; } .snw-flash.is-good { color: #8df0b4; } .snw-flash.is-gold { color: #ffd45e; } .snw-flash.is-bad { color: #ff9484; }
@media (max-width: 820px), (max-height: 520px) {
  .snw { width: 232px; padding: 6px 10px 8px; } .snw-points { font-size: 19px; } .snw-mult { font-size: 14px; padding: 2px 7px 3px; }
  .snw-row, .snw-road { margin-top: 5px; } .snw-row > b { width: 50px; font-size: 10px; } .snw-gauge { height: 8px; } .snw-road > div { font-size: 11px; } .snw-road > div + div { display: none; }
  .snw-road em { width: 16px; height: 16px; font-size: 10px; } .snw-flash { top: calc(100% + 8px); font-size: 16px; }
}
@media (max-height: 480px) { .snw { top: calc(max(20px, env(safe-area-inset-top)) + 56px); } }
@media (max-width: 820px) and (min-height: 481px) { .snw { top: calc(max(12px, env(safe-area-inset-top)) + 150px); } }
`;
function ensureStyle() {
  if (document.getElementById('snow-work-css')) return;
  const s = el('style', null, CSS);
  s.id = 'snow-work-css';
  document.head.append(s);
}
const setText = (n, v) => { if (n.textContent !== v) n.textContent = v; };

// What the roadbook says about a thing ahead: its sign, how grave it is, the words (a side is the driver's)
const ROAD = {
  drift: ['≋', 'go', () => 'Snow drift'],
  house: ['⌂', 'bad', (s) => (s > 0 ? 'Windows on the left: throw right' : 'Windows on the right: throw left')],
  people: ['☻', 'bad', (s) => (s > 0 ? 'People on the left: throw right' : 'People on the right: throw left')],
  car: ['▣', 'bad', (s) => (s > 0 ? 'Parked car on the left: throw right' : 'Parked car on the right: throw left')],
  block: ['!', 'bad', () => 'Car on the road: steer round it'],
  houses: ['30', '', () => 'Houses: below 30 km/h'],
  joint: ['▲', 'bad', () => 'Bridge joints: blade up (F)'],
  mouth: ['↥', '', () => 'Side road: blade up (F)']
};
/** `drift`: what a drift wants here (the blower slows down, the plough takes a run); `gauge`: { label, green: [from, to], max } */
export function snowHud(run, { gauge = null, road = false, drift = 'Snow drift' } = {}) {
  ensureStyle();
  const root = el('div', 'panel snw'), top = el('div', 'snw-top'), points = el('span', 'snw-points', '0'), unit = el('span', 'snw-unit', t('pts')), mult = el('span', 'snw-mult', '×1');
  top.append(points, unit, mult);
  const left = el('div', 'snw-left'), bar = el('span');
  left.append(bar);
  root.append(top, left);
  let G = null, rows = [];
  if (gauge) {
    const row = el('div', 'snw-row'), g = el('div', 'snw-gauge'), green = el('i'), over = el('u'), fill = el('span');
    const [a, b] = gauge.green, share = (v) => `${(100 * v) / gauge.max}%`;
    green.style.left = share(a); green.style.width = share(b - a);
    over.style.left = share(b); over.style.right = '0';
    g.append(green, over, fill); row.append(el('b', null, t(gauge.label)), g); root.append(row);
    G = { g, fill, ...gauge };
  }
  if (road) {
    const list = el('div', 'snw-road');
    rows = [0, 1].map(() => { const r = el('div'), sign = el('em'), text = el('span'), far = el('small'); r.append(sign, text, far); r.hidden = true; list.append(r); return { r, sign, text, far, key: '' }; });
    root.append(list);
  }
  const flash = el('div', 'snw-flash');
  root.append(flash);
  document.body.append(root);
  run.cleanups.push(() => { root.remove(); });
  let shown = 0, was = 1, flashT = 0;
  return {
    flash(text, kind = '', seconds = 1.5) { flash.textContent = t(text); flash.className = `snw-flash is-on ${kind}`; flashT = seconds; },
    /** Every frame: { points, mult, left (0..1 of the multiplier's time, or the way to its next step), load (the gauge), ahead (the roadbook) } */
    update(dt, { points: p, mult: m, left: l = 0, load = 0, ahead = null }) {
      const target = Math.round(p);
      shown = Math.abs(target - shown) < 1 ? target : shown + (target - shown) * Math.min(1, dt * 9);
      setText(points, String(Math.round(shown)));
      if (m !== was) { setText(mult, `×${m}`); mult.dataset.m = m; mult.classList.remove('is-up'); if (m > was) { void mult.offsetWidth; mult.classList.add('is-up'); } was = m; }
      bar.style.transform = `scaleX(${Math.max(0, Math.min(1, l)).toFixed(3)})`;
      if (G) {
        G.fill.style.transform = `scaleX(${Math.min(1, load / G.max).toFixed(3)})`;
        const z = load > G.green[1] ? 'over' : load >= G.green[0] ? 'good' : '';
        if (G.g.dataset.zone !== z) G.g.dataset.zone = z;
      }
      rows.forEach((row, i) => {
        const a = ahead?.[i], key = a ? `${a.kind}${a.side}` : '';
        if (row.key !== key || row.lang !== document.documentElement.lang) {
          row.key = key; row.lang = document.documentElement.lang; row.r.hidden = !a;
          if (a) { const [sign, tone, words] = ROAD[a.kind]; row.sign.textContent = sign; row.r.dataset.tone = tone; row.text.textContent = t(a.kind === 'drift' ? drift : words(a.side)); }
        }
        if (a) setText(row.far, a.d < 1 ? t('now') : `${Math.ceil(a.d / 5) * 5} m`);
      });
      if (flashT > 0 && (flashT -= dt) <= 0) flash.classList.remove('is-on');
    }
  };
}
/** What the roadbook can say, for the tests of the translations */
export const ROAD_TEXTS = Object.values(ROAD).flatMap(([, , words]) => [words(1), words(-1)]);
