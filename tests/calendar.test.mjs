import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EVENTS, applyEventSwitch, dayLine, daysToEvent, eventAt, eventInText, eventOf, eventOn, eventPhase, nextEvent, nextEventDay } from '../js/calendar.js';
import { MINUTES_PER_DAY, YEAR_DAYS, applyClockSwitches, createGameClock, dayOfYear, formatClock, seasonAt, winterBlendAt } from '../js/game-clock.js';
import { WEF, wefAt } from '../js/homebase.js';
import { germanOf } from '../js/messages.js';

const at = (day, h = 12, m = 0) => day * MINUTES_PER_DAY + h * 60 + m;

test('the year in Davos: its events in the real order, each in its season, none two at once', () => {
  assert.deepEqual(EVENTS.map((e) => e.id), ['tour', 'xtrails', 'schwinget', 'august', 'wakeweeks', 'spengler', 'wef', 'closing']);
  let end = -1;
  for (const e of EVENTS) {
    assert.ok(e.day > end && e.day + e.days <= YEAR_DAYS, e.id);
    end = e.day + e.days - 1;
    const winter = ['spengler', 'wef', 'closing'].includes(e.id);
    for (let d = e.day; d <= end; d++) {
      assert.equal(seasonAt(at(d)), winter ? 'winter' : 'summer', e.id);
      assert.equal(eventAt(at(d, 0)), e);
      assert.equal(eventAt(at(d, 23, 59)), e);
      assert.equal(eventAt(at(d + YEAR_DAYS)), e, 'every year');
    }
  }
  assert.equal(eventAt(at(0)), null, 'a new game starts on an ordinary day');
  assert.equal(eventAt(at(7, 21)), null, 'the first snow falls on an ordinary evening');
  assert.ok(winterBlendAt(at(eventOf('closing').day, 12)) < 1, 'the season ends in the thaw');
  assert.equal(wefAt(at(WEF.day)), true);
  assert.equal(eventOf('nothing'), null);
});

test('what stands in the town: put up the day before, taken down the day after, never instead of an event that is on', () => {
  assert.deepEqual(Array.from({ length: YEAR_DAYS }, (_, d) => { const p = eventPhase(at(d)); return p ? `${p.event.id} ${p.phase}` : ''; }),
    ['', 'tour on', '', 'xtrails on', 'schwinget on', 'august on', 'wakeweeks on', '', 'spengler before', 'spengler on', 'spengler on', 'wef before', 'wef on', 'wef on', 'wef after', 'closing on']);
  assert.equal(eventPhase(at(12)), eventPhase(at(12, 20)), 'one object: to be compared every frame');
});

test('how long until an event, and which comes next', () => {
  assert.equal(daysToEvent('wef', at(9)), 3);
  assert.equal(daysToEvent('wef', at(13)), 0);
  assert.equal(daysToEvent('wef', at(14)), 14);
  assert.equal(nextEventDay('wef', at(12, 23)), at(13, 0), 'its second day');
  assert.equal(nextEventDay('wef', at(13, 23)), at(YEAR_DAYS + 12, 0));
  assert.throws(() => nextEventDay('nothing', 0));
  let total = at(0, 9);
  const seen = [];
  for (let i = 0; i <= EVENTS.length; i++) { const n = nextEvent(total); seen.push(n.event.id); assert.ok(n.total > total && eventOn(n.event.id, n.total) && dayOfYear(n.total) === n.event.day); total = n.total; }
  assert.deepEqual(seen, [...EVENTS.map((e) => e.id), 'tour'], 'round the year, an event of two days once');
});

// (js/i18n.js needs a page; the texts here bring their German along)
const t8 = (v) => germanOf(v, t8) ?? v;

test('the texts, in both languages', () => {
  assert.equal(dayLine(at(12)), 'Day 13 · WEF');
  assert.equal(dayLine(at(9, 9, 20), true), 'Day 10 · Spengler Cup · 09:20');
  assert.equal(germanOf(dayLine(at(5, 9, 20), true), t8), 'Tag 6 · 1. August · 09:20');
  assert.equal(dayLine(at(2)), 'Day 3 · Summer');
  assert.equal(eventInText(eventOf('tour'), 1), 'At the Tour de Suisse: in 1 day');
  assert.equal(germanOf(eventInText(eventOf('closing'), 4), t8), 'Zum Saisonschluss: in 4 Tagen');
});

test('?event=: the clock on its first day, with ?time= the hour of it', () => {
  for (const e of EVENTS) {
    const c = createGameClock();
    applyEventSwitch(c, `?event=${e.id}&time=14:30`);
    applyClockSwitches(c, `?event=${e.id}&time=14:30`);
    assert.equal(eventAt(c.total), e);
    assert.equal(formatClock(c.total), '14:30');
    const was = c.total;
    applyEventSwitch(c, `?event=${e.id}`);
    assert.equal(c.total, was, 'already there');
  }
  const c = createGameClock();
  applyEventSwitch(c, '?event=nonsense');
  assert.equal(c.total, 9 * 60);
});

test('the fast-forward menu has the next event', () => {
  const page = readFileSync(new URL('../play.html', import.meta.url), 'utf8');
  assert.match(page, /data-ff="event"[^>]*>.*data-ff-event>.*data-ff-event-sub/);
  assert.match(page, /modulepreload" href="\.\/js\/calendar\.js"/);
});
