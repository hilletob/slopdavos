// js/changelog-page.js — changelog.html: one page of entries at a time (js/changelog-pages.js), the contents beside it, the
// pager, a link to copy at every entry. Of an entry only its first picture is loaded, and only when it comes near; the
// further ones when they are asked for. Phones get the small pictures (assets/changelog/small, tools/small-changelog.sh).
import { CHANGELOG } from './changelog-data.js';
import { PAGE_COUNT, findEntry, pageDays, pageNumber, pagerNumbers } from './changelog-pages.js';
import { KEYS } from './storage-keys.js';

const TEXT = {
  de: {
    title: 'Changelog: Was in GTA Davos neu ist, vorher und nachher', intro: 'Neue Missionen kommen dazu, und Fahrzeuge, Häuser und Figuren werden laufend nach dem Vorbild überarbeitet. Zieh den Regler, um vorher und nachher zu vergleichen.',
    before: 'Vorher', after: 'Nachher', fresh: 'Neue Mission', news: 'Neu', slider: 'Vorher und nachher vergleichen',
    contents: 'Inhalt', pages: 'Seiten', newer: 'Neuere', older: 'Ältere', page: 'Seite', copy: 'Link kopieren', copied: 'Link kopiert', failed: 'Der Link steht jetzt in der Adresszeile',
    more: (n) => (n === 1 ? 'Noch eine Ansicht zeigen' : `${n} weitere Ansichten zeigen`)
  },
  en: {
    title: 'Changelog: what is new in GTA Davos, before and after', intro: 'New missions are added, and vehicles, houses and figures are reworked all the time after the real ones. Drag the slider to compare before and after.',
    before: 'Before', after: 'After', fresh: 'New mission', news: 'New', slider: 'Compare before and after',
    contents: 'Contents', pages: 'Pages', newer: 'Newer', older: 'Older', page: 'Page', copy: 'Copy link', copied: 'Link copied', failed: 'The link is in the address bar now',
    more: (n) => (n === 1 ? 'Show one more view' : `Show ${n} more views`)
  }
};
const $ = (id) => document.getElementById(id);
const make = (tag, className, ...children) => { const e = document.createElement(tag); if (className) e.className = className; e.append(...children); return e; };
const log = $('log'), contents = $('contents'), pager = $('pager'), toast = $('toast');
let lang = /^de(?:-|$)/i.test(navigator.language || '') ? 'de' : 'en', page = 1, spy = null;

const day = (date) => new Intl.DateTimeFormat(lang === 'de' ? 'de-CH' : 'en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));
const address = (n) => (n > 1 ? `?page=${n}` : location.pathname);

function picture(name, alt, className = '') {
  const image = Object.assign(new Image(1600, 900), { alt, className, loading: 'lazy', decoding: 'async', draggable: false });
  const box = make('picture', '', Object.assign(make('source'), { media: '(max-width: 700px)', srcset: `./assets/changelog/small/${name}.webp` }), image);
  image.src = `./assets/changelog/${name}.webp`;
  return box;
}
function pair(id, title, t) {
  const input = Object.assign(make('input'), { type: 'range', min: 0, max: 100, step: 0.5, value: 50 });
  input.setAttribute('aria-label', `${title}: ${t.slider}`);
  const was = make('span', 'tag was', t.before), now = make('span', 'tag now', t.after);
  const figure = make('figure', 'pair', picture(`${id}-after`, `${title}, ${t.after.toLowerCase()}`), picture(`${id}-before`, `${title}, ${t.before.toLowerCase()}`, 'before'), input, make('span', 'bar', make('i')), was, now);
  input.addEventListener('input', () => {
    figure.style.setProperty('--at', `${input.value}%`);
    was.classList.toggle('off', input.value < 14);
    now.classList.toggle('off', input.value > 86);
  });
  return figure;
}
/** An entry's pictures: the first, and a button for the others */
function pictures(m, t) {
  if (m.fresh === 'text') return [];
  const title = m.title[lang], shots = m.shots || [];
  const first = m.fresh ? make('figure', 'view', picture(m.id, title), make('span', 'tag', m.fresh === 'news' ? t.news : t.fresh)) : pair(m.id, title, t);
  if (!shots.length) return [first];
  const more = Object.assign(make('button', 'more', t.more(shots.length)), { type: 'button' });
  more.addEventListener('click', () => {
    const box = make('div', m.fresh ? 'views' : 'pairs', ...shots.map((id) => (m.fresh ? make('figure', 'view', picture(id, title)) : pair(id, title, t))));
    more.replaceWith(box);
    const next = box.querySelector('input') || Object.assign(box, { tabIndex: -1 });
    next.focus({ preventScroll: true });
  });
  return [first, more];
}
/** An entry's sounds, each with its player; nothing of them is loaded before it is played */
function sounds(m) {
  if (!m.sounds) return [];
  return [make('ul', 'sounds', ...m.sounds.map(({ file, name }) => {
    const player = Object.assign(new Audio(), { controls: true, preload: 'none', src: `./assets/sounds/${file}.mp3` });
    player.setAttribute('aria-label', name[lang]);
    player.addEventListener('play', () => { for (const a of log.querySelectorAll('audio')) if (a !== player) a.pause(); });
    return make('li', '', make('span', '', name[lang]), player);
  }))];
}
function say(text) {
  toast.textContent = text; toast.classList.add('on');
  clearTimeout(say.timer); say.timer = setTimeout(() => toast.classList.remove('on'), 2200);
}
async function copyLink(id, t) {
  history.replaceState(null, '', `${address(page)}#${id}`);
  try { await navigator.clipboard.writeText(`${location.origin}${location.pathname}#${id}`); say(t.copied); } catch { say(t.failed); }
}
function entry(m, t) {
  const link = Object.assign(make('a', 'link'), { href: `#${m.id}`, title: t.copy });
  link.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4L12 18.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  link.setAttribute('aria-label', `${t.copy}: ${m.title[lang]}`);
  link.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); copyLink(m.id, t); });
  const article = make('article', '', make('header', '', make('h3', '', m.title[lang], ' ', link), make('p', '', m.text[lang])), ...pictures(m, t), ...sounds(m));
  article.id = m.id;
  return article;
}

function drawContents(t) {
  const open = new Set(pageDays(page).map((d) => d.date));
  $('contents-title').textContent = t.contents;
  contents.replaceChildren(...CHANGELOG.map(({ date, models }) => {
    const box = make('details', '', make('summary', '', make('span', '', day(date)), make('b', '', String(models.length))), make('ul', '', ...models.map((m) => make('li', '', Object.assign(make('a', '', m.title[lang]), { href: `#${m.id}` })))));
    box.open = open.has(date);
    return box;
  }));
}
function drawPager(t) {
  const step = (n, label, className = '', name = '') => {
    const off = n < 1 || n > PAGE_COUNT, a = make(off ? 'span' : 'a', className, label);
    if (!off) { a.href = address(n); a.dataset.page = n; if (n === page && !className) a.setAttribute('aria-current', 'page'); if (name) a.setAttribute('aria-label', name); }
    return a;
  };
  pager.setAttribute('aria-label', t.pages);
  pager.replaceChildren(step(page - 1, t.newer, 'step'), ...pagerNumbers(page).map((n) => (n ? step(n, String(n), '', `${t.page} ${n}`) : make('span', 'gap', '…'))), step(page + 1, t.older, 'step'));
}
/** The entry being read is marked in the contents */
function mark(id) {
  for (const a of contents.querySelectorAll('[aria-current]')) a.removeAttribute('aria-current');
  const a = id && contents.querySelector(`a[href="#${CSS.escape(id)}"]`);
  if (!a) return;
  a.setAttribute('aria-current', 'true');
  const y = a.getBoundingClientRect(), box = contents.getBoundingClientRect(); // (only the list scrolls, never the page)
  if (y.top < box.top || y.bottom > box.bottom) contents.scrollTop += y.top - box.top - box.height / 3;
}
function draw() {
  const t = TEXT[lang];
  document.documentElement.lang = lang;
  document.title = t.title;
  $('intro').textContent = t.intro;
  for (const e of document.querySelectorAll('[data-label-de]')) e.setAttribute('aria-label', e.dataset[lang === 'de' ? 'labelDe' : 'labelEn']);
  for (const b of document.querySelectorAll('[data-set-lang]')) b.setAttribute('aria-pressed', String(b.dataset.setLang === lang));
  log.replaceChildren(...pageDays(page).map(({ date, models }) => make('section', '', make('h2', 'day', day(date)), ...models.map((m) => entry(m, t)))));
  drawContents(t); drawPager(t);
  spy?.disconnect();
  spy = new IntersectionObserver((seen) => { for (const s of seen) if (s.isIntersecting) mark(s.target.id); }, { rootMargin: '-25% 0px -70% 0px' });
  for (const a of log.querySelectorAll('article')) spy.observe(a);
}
/** What the address asks for: an entry (#id), else a page (?page=n) */
function follow(first = false) {
  let id = location.hash.slice(1);
  try { id = decodeURIComponent(id); } catch { /* (not an address of ours) */ }
  const found = findEntry(id), next = found ? found.page : pageNumber(new URLSearchParams(location.search).get('page'));
  if (first || next !== page) { page = next; draw(); }
  if (found) { history.replaceState(null, '', `${address(page)}#${id}`); $(found.id).scrollIntoView(); mark(found.id); }
}

try { const saved = localStorage.getItem(KEYS.language); if (saved === 'de' || saved === 'en') lang = saved; } catch { /* (storage blocked) */ }
for (const b of document.querySelectorAll('[data-set-lang]')) b.addEventListener('click', () => {
  const at = [...log.querySelectorAll('article')].find((a) => a.getBoundingClientRect().bottom > 120), top = at?.getBoundingClientRect().top;
  lang = b.dataset.setLang; draw();
  if (at && top < 120) scrollTo(0, scrollY + $(at.id).getBoundingClientRect().top - top);
  try { localStorage.setItem(KEYS.language, lang); } catch { /* */ }
});
pager.addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  history.pushState(null, '', a.href);
  page = pageNumber(a.dataset.page); draw();
  log.scrollIntoView(); log.focus({ preventScroll: true });
});
const toc = $('toc'), wide = matchMedia('(min-width: 1120px)');
const fit = () => { toc.open = wide.matches; };
wide.addEventListener('change', fit); fit();
contents.addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  if (!wide.matches) toc.open = false;
  history.pushState(null, '', a.getAttribute('href')); follow();
});
toc.querySelector('summary').addEventListener('click', (e) => { if (wide.matches) e.preventDefault(); });
addEventListener('popstate', () => follow());
follow(true);
