// The way between two towns on a phone (moving.html, js/moving.js, sw.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { gameAddress, oldPageGone } from '../js/moving.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

/** A clock that only the waits and clear-ups move on; `times`: how long each clear-up takes */
const play = async (times) => {
  let now = 0, n = 0;
  const gone = await oldPageGone({ clock: () => now, pause: async (ms) => { now += ms; }, tidy: async () => { now += times[Math.min(n++, times.length - 1)]; return true; } });
  return { gone, now, n };
};

test('the page waits until clearing up gets short, and for the memory to come back', async () => {
  const { gone, now, n } = await play([120, 130, 125, 50, 45, 45]);
  assert.equal(gone, true);
  assert.equal(n, 5, 'two short ones in a row');
  assert.ok(now >= 2000 + 470, `${now} ms`);
});

test('it goes on in the end when the old town is never seen to go', async () => {
  const { gone, now } = await play([130]);
  assert.equal(gone, false);
  assert.ok(now >= 4000 && now < 4500, `${now} ms`);
  assert.equal(await oldPageGone({ tidy: async () => false, pause: async () => {} }), false, 'no clearing up to be had: on at once');
});

test('the game starts again at the address it was left at', () => {
  assert.equal(gameAddress({ search: '?quality=mobile&winter', hash: '#x' }), './play.html?quality=mobile&winter#x');
  const main = read('js/main.js');
  assert.match(main, /location\.replace\(`\.\/moving\.html\$\{window\.location\.search\}\$\{window\.location\.hash\}`\);\s*else window\.location\.reload\(\)/);
  assert.equal(main.match(/setTimeout\(loadAgain, 50\)/g).length, 2, 'a move over the map and a reload after the GPU is gone');
  assert.match(read('.github/workflows/pages.yml'), /cp -R [^\n]*moving\.html/, 'published');
});

test('the service worker puts that page, and no other, into a process of its own', async () => {
  const on = {};
  const self = { addEventListener: (n, f) => { on[n] = f; }, location: { origin: 'https://x.ch' }, registration: { scope: 'https://x.ch/' } };
  const caches = { open: async () => ({ put: async () => {} }), match: async () => null };
  vm.runInNewContext(read('sw.js'), { self, caches, URL, Headers, Response, fetch: async () => new Response('page', { headers: { 'content-type': 'text/html' } }) });
  const get = async (path, mode = 'navigate') => {
    let answer;
    on.fetch({ request: { method: 'GET', url: `https://x.ch${path}`, mode, headers: new Headers() }, respondWith: (r) => { answer = r; } });
    return answer;
  };
  const moving = await get('/moving.html?winter');
  assert.equal(moving.headers.get('cross-origin-opener-policy'), 'same-origin');
  assert.equal(moving.headers.get('content-type'), 'text/html');
  assert.equal(await moving.text(), 'page');
  assert.equal((await get('/play.html')).headers.get('cross-origin-opener-policy'), null);
});
