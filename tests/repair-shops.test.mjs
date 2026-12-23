// The garages that put a damaged vehicle right (js/repair-shops.js)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { repairPrice, repairShops, shopAt, payRepair, PRICE_MIN, PRICE_MAX, REPAIR_REACH } from '../js/repair-shops.js';
import { createWalletStore } from '../js/economy.js';

const storage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

test('the price: by the damage and the kind of vehicle, between 50 and 1500 francs', () => {
  assert.equal(repairPrice(0, 'sedan'), 0);
  for (const kind of ['t3', 'hatch', 'sedan', 'suv', 'gt', 'truck', 'bus', 'quad', 'what']) {
    let last = 0;
    for (const t of [0.01, 0.2, 0.5, 1]) {
      const p = repairPrice(t, kind);
      assert.ok(p >= PRICE_MIN && p <= PRICE_MAX && p >= last && p % 10 === 0, `${kind} ${t}: ${p}`);
      last = p;
    }
  }
  assert.ok(repairPrice(0.5, 'gt') > repairPrice(0.5, 'sedan') && repairPrice(0.5, 'sedan') > repairPrice(0.5, 'hatch'));
});
test('the garages are the real ones, each with its place on the road', () => {
  const shops = repairShops((x, z) => ({ x: x + 5, z }));
  assert.ok(shops.length >= 6);
  for (const name of ['Talgarage Davos', 'City Garage', 'Garage Procar', 'Controll Garage']) assert.ok(shops.some((s) => s.name === name), name);
  const s = shops[0];
  assert.equal(shopAt(shops, s.stop.x + 1, s.stop.z), s);
  assert.equal(shopAt(shops, s.stop.x, s.stop.z + REPAIR_REACH + 400), null);
});
test('paid out of the wallet, or not at all', () => {
  const wallet = createWalletStore(storage());
  wallet.earn(400);
  assert.equal(payRepair(wallet, 500), 'poor');
  assert.equal(wallet.francs, 400);
  assert.equal(payRepair(wallet, 150), 'paid');
  assert.equal(wallet.francs, 250);
  assert.equal(payRepair(wallet, 0), 'free');
});
test('the new modules are preloaded', () => {
  const html = readFileSync(new URL('../play.html', import.meta.url), 'utf8');
  for (const f of ['vehicle-dynamics.js', 'vehicle-damage.js', 'vehicle-damage-view.js', 'gta-damage.js', 'repair-shops.js']) assert.ok(html.includes(`<link rel="modulepreload" href="./js/${f}" />`), f);
});
