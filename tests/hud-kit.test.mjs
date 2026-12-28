import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { ActionRegistry, ROLES, keyText } from '../js/actions.js';

// The missions' displays: one kit (js/hud-kit.js, css/hud.css), one set of colours, sizes and keys (docs/hud-styleguide.md)

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const kit = read('js/hud-kit.js'), css = read('css/hud.css'), base = read('css/style.css'), html = read('play.html');

test('the kit builds without the 3D engine, and the page has its styles', () => {
  assert.deepEqual([...kit.matchAll(/^import .* from '(.*)';/gm)].map((m) => m[1]), ['./character/life.js', './dom.js', './i18n.js']);
  assert.match(html, /href="\.\/css\/hud\.css/);
});

test('the kit\'s colours and sizes are the tokens; nothing is smaller than 11px', () => {
  for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(base.includes(`${name}:`) || css.includes(`${name}:`) || ['--columns', '--tone'].includes(name), `${name} is a token`);
  assert.doesNotMatch(css, /system-ui|Inter/);
  assert.match(base, /--t-1: 11px/);
  for (const [, px] of `${css}${base}`.matchAll(/font-size: ([\d.]+)px/g)) assert.ok(+px >= 11, `font-size ${px}px`);
});

test('a role gives an action its key, its gamepad button and its size; what the action says itself goes first', () => {
  const A = new ActionRegistry();
  A.layer('m', [{ id: 'throw', role: 'act', kind: 'hold', label: 'Throw' }, { id: 'lens', role: 'look', label: 'Camera', keys: ['KeyV'] }]);
  const [a, b] = A.list();
  assert.deepEqual([a.keys, a.pad, a.primary], [['Space'], 'a', true]);
  assert.deepEqual([b.keys, b.pad, b.primary], [['KeyV'], 'y', undefined]);
  const pads = Object.values(ROLES).map((r) => r.pad), keys = Object.values(ROLES).flatMap((r) => r.keys);
  assert.equal(new Set(pads).size, pads.length); assert.equal(new Set(keys).size, keys.length);
});

test('on a touch screen a text names the button that does it, not the key', () => {
  const registry = new ActionRegistry(), de = { registry, german: true, translate: (v) => ({ Throw: 'Werfen', Tool: 'Spurgerät' })[v] || v };
  registry.layer('m', [{ id: 'throw', role: 'act', kind: 'hold', label: 'Throw' }, { id: 'setter', keys: ['KeyT'], label: 'Lower the tool', touchLabel: 'Tool' }]);
  assert.equal(keyText('Hold Space: sweep', { registry }), 'Hold “Throw”: sweep');
  assert.equal(keyText('Mit der Leertaste werfen', de), 'Mit «Werfen» werfen');
  assert.equal(keyText('Fräse und Spurgerät runter (T)', de), 'Fräse und Spurgerät runter («Spurgerät»)');
  assert.equal(keyText('Bring them out (E)', { registry }), 'Bring them out', 'a key no button stands for goes');
  assert.equal(keyText('Lehne dich mit A/D in die Kurve', de), 'Lehne dich mit dem Stick in die Kurve');
  assert.equal(keyText('Bergwärts drehen und mit W wieder hochsteigen', de), 'Bergwärts drehen und mit dem Stick wieder hochsteigen');
  assert.equal(keyText('F: aussteigen', de), 'aussteigen');
  assert.equal(keyText('Bremse (S)', { ...de, pedals: true }), 'Bremse («Bremse»)');
  assert.equal(keyText('Barrel 2 of 6 · 120 m', { registry }), 'Barrel 2 of 6 · 120 m');
});

/** The missions already built from the kit: no colours or type of their own, no distances from the screen's edge */
export const MIGRATED = readdirSync(new URL('../js/', import.meta.url)).filter((f) => /^missions?-|^police-kit|^wef-pursuit-world/.test(f) && !/data/.test(f) && read(`js/${f}`).includes('// (hud-kit)'));
test('a mission built from the kit brings no fonts and no safe-area sums of its own', () => {
  for (const f of MIGRATED) {
    const src = read(`js/${f}`);
    assert.doesNotMatch(src, /font(-family)?: ?[^;\n]*system-ui/, `${f}: the page's font`); // (a sign painted into the world has its own)
    assert.doesNotMatch(src, /safe-area-inset/, `${f}: a place of the kit (top, dock)`);
  }
});

test('every mission has a German briefing of its own', async () => {
  const { loadI18n } = await import('./helpers/dom-stub.mjs');
  const { t } = await loadI18n(), { MISSIONS } = await import('../js/missions-data.js'), seen = new Map();
  for (const m of MISSIONS) {
    const german = t(m.intro);
    assert.notEqual(german, m.intro, `${m.id}: German`);
    assert.ok(!seen.has(german), `${m.id} reads like ${seen.get(german)}`);
    seen.set(german, m.id);
  }
});
