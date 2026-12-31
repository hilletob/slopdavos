// js/changelog-pages.js — how changelog.html is cut into pages (js/changelog-page.js draws them). An entry's address is
// changelog.html#<id>: it stays the same when newer entries push it onto a later page.
import { CHANGELOG } from './changelog-data.js';

export const PAGE_SIZE = 12;
/** Every entry, newest first, with its day */
export const ENTRIES = CHANGELOG.flatMap(({ date, models }) => models.map((model) => ({ date, model })));
export const PAGE_COUNT = Math.ceil(ENTRIES.length / PAGE_SIZE);

const PAGE_OF = new Map(ENTRIES.flatMap(({ model }, i) => [model.id, ...(model.shots || [])].map((id) => [id, { id: model.id, page: Math.floor(i / PAGE_SIZE) + 1 }])));
/** Where the entry (or one of its further pictures) `id` is: { id, page }, null if there is none */
export const findEntry = (id) => PAGE_OF.get(id) || null;

export const pageNumber = (value) => Math.min(PAGE_COUNT, Math.max(1, Math.floor(Number(value)) || 1));
/** The days of a page with their entries: [{ date, models }] */
export function pageDays(page) {
  const days = [];
  for (const { date, model } of ENTRIES.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)) {
    if (days.at(-1)?.date !== date) days.push({ date, models: [] });
    days.at(-1).models.push(model);
  }
  return days;
}
/** The numbers of the pager: the first, the last and those round `page`; 0 stands for the ones left out */
export function pagerNumbers(page, count = PAGE_COUNT) {
  const near = [...new Set([1, page - 1, page, page + 1, count])].filter((n) => n >= 1 && n <= count).sort((a, b) => a - b);
  return near.flatMap((n, i) => { const gap = i ? n - near[i - 1] : 1; return gap === 2 ? [n - 1, n] : gap > 2 ? [0, n] : [n]; });
}
