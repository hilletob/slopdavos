import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  STORY_KEY, CHAPTERS, ENDING, FIRST_FRANCS, JOBS_GOAL, SALARY_GOAL, HOMES_GOAL, emptyStory, cleanStory, advance, chapterAt, storyOver,
  createStoryStore, progressText, chapterNumberText
} from '../js/story.js';
import { baseOf, BASES } from '../js/homebase.js';
import { payFor, sortOf } from '../js/economy.js';
import { MISSIONS } from '../js/missions-data.js';
import { WORLD_KEYS } from '../js/storage-keys.js';

// (js/story.js is three.js-free: the chapters and their goals run on plain snapshots here)

const memoryStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
};
const nothing = { earned: 0, francs: 0, salary: 0, jobs: 0, homes: 0, owned: 0, top: false, wefRent: 0 };
const top = baseOf('kongress');
// (the snapshots of a player going through the story, one step each)
const STEPS = [
  { ...nothing, earned: FIRST_FRANCS, francs: FIRST_FRANCS },
  { ...nothing, earned: FIRST_FRANCS, homes: 1 },
  { ...nothing, earned: 900, homes: 1, jobs: JOBS_GOAL, salary: 20 },
  { ...nothing, earned: 5000, homes: 1, jobs: 12, salary: SALARY_GOAL },
  { ...nothing, earned: 40000, homes: 2, owned: 1, jobs: 12, salary: SALARY_GOAL },
  { ...nothing, earned: 60000, homes: 2, owned: 1, jobs: 12, salary: SALARY_GOAL, wefRent: 75 },
  { ...nothing, earned: 500000, homes: 4, owned: HOMES_GOAL, jobs: 30, salary: 3000, wefRent: 9000 },
  { ...nothing, earned: 2e6, homes: 5, owned: 4, top: true, jobs: 30, salary: 5000, wefRent: 90000 }
];

test('the chapters: each with a title, a tale, a goal and a hint in both languages, and a goal that nothing reaches by itself', () => {
  assert.equal(CHAPTERS.length, STEPS.length);
  const ids = new Set();
  for (const c of CHAPTERS) {
    assert.ok(/^[a-z]+$/.test(c.id) && !ids.has(c.id), c.id);
    ids.add(c.id);
    for (const part of ['title', 'tale', 'goal', 'hint']) assert.ok(typeof c[part]() === 'string' && c[part]().length > 3, `${c.id}: ${part}`);
    assert.ok(c.tale().length > 80, `${c.id}: a tale, not a line`);
    assert.equal(c.done(nothing), false, `${c.id}: not done with nothing`);
    if (c.place) assert.ok(BASES.includes(c.place), c.id);
    const p = c.progress?.({ ...nothing, earned: 1e9, francs: 1e9, salary: 1e9, jobs: 1e9, owned: 1e9 });
    if (p) assert.equal(p[0], p[1], `${c.id}: the progress stops at its goal`);
  }
  assert.ok(ENDING.title() && ENDING.tale().length > 80);
  assert.equal(CHAPTERS[0].title(), 'New in town');
  assert.equal(CHAPTERS[CHAPTERS.length - 1].place, top, 'the story ends at the penthouse; the Schatzalp is beyond it');
});

test('the goals can be reached: the income asked for is a part of what the missions bring, the homes exist', () => {
  const fair = MISSIONS.filter((m) => sortOf(m) === 'job').reduce((sum, m) => sum + payFor(m, 0.45), 0);
  assert.ok(SALARY_GOAL < fair / 2, `half of the jobs done poorly are enough: ${fair} a day`);
  assert.ok(JOBS_GOAL <= 10 && HOMES_GOAL < BASES.length);
  assert.equal(FIRST_FRANCS, BASES[0].rent.moveIn, 'the first francs are what the room takes to move in');
});

test('the story goes chapter by chapter with the player, and through several at once for what is already done', () => {
  let done = 0;
  assert.equal(advance(0, nothing), 0);
  STEPS.forEach((s, i) => {
    assert.equal(advance(done, s), i + 1, `step ${i + 1}: ${CHAPTERS[i].id}`);
    done = i + 1;
  });
  assert.ok(storyOver(done));
  assert.equal(chapterAt(done), null);
  // (a player who has it all already: straight to the end)
  assert.equal(advance(0, STEPS[STEPS.length - 1]), CHAPTERS.length);
  // (in order: the chapters after one whose goal is open wait, whatever else is done)
  assert.equal(advance(0, { ...STEPS[STEPS.length - 1], jobs: 2 }), 2);
  assert.equal(advance(99, nothing), CHAPTERS.length);
});

test('the store: the furthest chapter is kept; losing the room or spending the money takes nothing back; the ending once', () => {
  const storage = memoryStorage();
  const store = createStoryStore(storage);
  assert.equal(store.chapter.id, 'ankunft');
  assert.deepEqual(store.check(nothing), []);
  assert.deepEqual(store.check(STEPS[1]).map((c) => c.id), ['ankunft', 'zimmer']);
  assert.equal(store.chapter.id, 'arbeit');
  // (evicted and broke: still in the third chapter)
  assert.deepEqual(store.check(nothing), []);
  assert.equal(store.done, 2);
  assert.equal(createStoryStore(storage).done, 2, 'kept');
  assert.equal(store.end(), false, 'no ending before the last chapter');
  assert.equal(store.check(STEPS[STEPS.length - 1]).length, CHAPTERS.length - 2);
  assert.ok(store.over && !store.ended);
  assert.equal(store.end(), true);
  assert.equal(store.end(), false, 'once');
  assert.deepEqual(JSON.parse(storage.map.get(STORY_KEY)), { v: 1, done: CHAPTERS.length, ended: true });
  // (the cloud save put a state into the storage: the further one stays)
  const behind = createStoryStore(memoryStorage({ [STORY_KEY]: JSON.stringify({ v: 1, done: 1 }) }));
  behind.check(STEPS[3]);
  assert.equal(behind.done, 4);
  behind.reload();
  assert.equal(behind.done, 4);
});

test('a kept state is tidied', () => {
  assert.deepEqual(cleanStory(null), emptyStory());
  assert.deepEqual(cleanStory({ v: 2, done: 3 }), emptyStory());
  assert.deepEqual(cleanStory({ v: 1, done: 99, ended: true }), { v: 1, done: CHAPTERS.length, ended: true });
  assert.deepEqual(cleanStory({ v: 1, done: 3, ended: true }), { v: 1, done: 3, ended: false });
  assert.deepEqual(cleanStory({ v: 1, done: -2 }), emptyStory());
  assert.equal(createStoryStore(memoryStorage({ [STORY_KEY]: '{broken' })).done, 0);
});

test('the words of the pane', () => {
  assert.equal(chapterNumberText(2), `Chapter 3 of ${CHAPTERS.length}`);
  assert.equal(progressText(CHAPTERS[0], { ...nothing, earned: 40 }), `Fr. 40 of Fr. ${FIRST_FRANCS}`);
  assert.equal(progressText(CHAPTERS[2], { ...nothing, jobs: 3 }), `3 of ${JOBS_GOAL}`);
  assert.equal(progressText(CHAPTERS[1], nothing), null);
});

test('the story goes with the world in the cloud save, and its modules are preloaded', () => {
  assert.equal(WORLD_KEYS.story, STORY_KEY);
  const html = readFileSync(new URL('../play.html', import.meta.url), 'utf8');
  for (const f of ['story.js', 'story-world.js']) assert.ok(html.includes(`<link rel="modulepreload" href="./js/${f}" />`), f);
});
