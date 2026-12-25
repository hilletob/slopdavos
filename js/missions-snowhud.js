import { missionPanel } from './hud-kit.js';
import { t } from './i18n.js';

// js/missions-snowhud.js
// (hud-kit)
// What the three snow clearing missions show at the top of the picture (js/missions-snowwork.js, js/missions-plough.js): the
// points and the multiplier with the time it has left, a gauge with its green range (the scoop's load, the auger's), and
// the roadbook: what comes next along the way, how far off and on which side. A short word below it for what just happened.

// What the roadbook says about a thing ahead: its sign, how grave it is, the words (a side is the driver's)
const ROAD = {
  drift: ['≋', 'info', () => 'Snow drift'],
  house: ['⌂', 'bad', (s) => (s > 0 ? 'Windows on the left: throw right' : 'Windows on the right: throw left')],
  people: ['☻', 'bad', (s) => (s > 0 ? 'People on the left: throw right' : 'People on the right: throw left')],
  car: ['▣', 'bad', (s) => (s > 0 ? 'Parked car on the left: throw right' : 'Parked car on the right: throw left')],
  block: ['!', 'bad', () => 'Car on the road: steer round it'],
  houses: ['30', '', () => 'Houses: below 30 km/h'],
  joint: ['▲', 'bad', () => 'Bridge joints: blade up (F)'],
  mouth: ['↥', '', () => 'Side road: blade up (F)']
};
/** `drift`: what a drift wants here (the blower slows down, the plough takes a run); `gauge`: { label, green: [from, to], max } */
export function snowHud(run, { gauge = null, road = false, drift = 'Snow drift', mult = true } = {}) {
  const share = gauge ? gauge.green.map((v) => Math.min(1, v / gauge.max)) : null;
  const panel = missionPanel(run, { mult, left: mult, road: road ? 2 : 0, rows: gauge ? [{ id: 'load', label: gauge.label, band: share, over: share[1] < 1 ? share[1] : null }] : [] });
  return {
    root: panel.root, flash: panel.flash, clear: panel.clear,
    /** Every frame: { points, mult, left (0..1 of the multiplier's time, or the way to its next step), load (the gauge), ahead (the roadbook) } */
    update(dt, { points, mult: m, left = 0, load = 0, ahead = null }) {
      panel.update(dt, {
        points, mult: m, left,
        rows: gauge ? { load: { f: load / gauge.max, tone: load > gauge.green[1] ? 'bad' : load >= gauge.green[0] ? 'ok' : '' } } : undefined,
        road: road ? (ahead || []).map((a) => { const [sign, tone, words] = ROAD[a.kind]; return { sign, tone, text: a.kind === 'drift' ? drift : words(a.side), far: a.d < 1 ? t('now') : `${Math.ceil(a.d / 5) * 5} m` }; }) : undefined
      });
    }
  };
}
/** What the roadbook can say, for the tests of the translations */
export const ROAD_TEXTS = Object.values(ROAD).flatMap(([, , words]) => [words(1), words(-1)]);
