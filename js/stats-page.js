import { SUPABASE_KEY, SUPABASE_URL } from './account-config.js';
import { MISSION_NAMES } from './mission-names.js';
import { KEYS } from './storage-keys.js';
import { HOMES, TRAVEL, byTravel, dayLine, deeds, fold, reach, resultText } from './stats-data.js';

// js/stats-page.js — statistik.html: the numbers of all the players together (supabase/migrations/*_stats_page.sql; before
// that is applied the fewer of *_global_stats.sql, the parts that lack theirs stay away) and the leaderboards. What a
// signed-in player's own line is, the lists' calls know themselves (js/leaderboard.js, loaded only with a session here).

const KEY = KEYS.language; // (the game's and the other pages')
const LOCALE = { de: 'de-CH', en: 'en-GB' };
const FIRST = 12; // records shown before the button
const $ = (s, root = document) => root.querySelector(s), $$ = (s, root = document) => [...root.querySelectorAll(s)];
const el = (tag, className, ...children) => { const e = document.createElement(tag); if (className) e.className = className; e.append(...children); return e; };
const byBoard = new Map(MISSION_NAMES.map((m) => [m.board, m])), byId = new Map(MISSION_NAMES.map((m) => [m.id, m]));

let lang = /^de(?:-|$)/i.test(navigator.language || '') ? 'de' : 'en';
try { const saved = localStorage.getItem(KEY); if (saved === 'de' || saved === 'en') lang = saved; } catch { /* (storage off) */ }
const say = (de, en) => (lang === 'de' ? de : en);
const fmt = (n, digits = 0) => Number(n || 0).toLocaleString(LOCALE[lang], { maximumFractionDigits: digits });
const francs = (n) => `Fr. ${fmt(n)}`;

let stats = null, by = 'km', every = false, earned = null, board = null, asked = 0;

async function rpc(name, args = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST', headers: { apikey: SUPABASE_KEY, 'content-type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(9000)
  });
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  return response.json();
}
/** The lists: with a session through js/leaderboard.js, which sends it along, so the player's own line is marked */
async function lists() {
  try { if ((await import('./account.js')).hasStoredSession()) return await import('./leaderboard.js'); } catch { /* (then without) */ }
  return { fetchEarned: () => rpc('earned_view', { how_many: 10, around: 0 }), fetchBoard: (id) => rpc('board_view', { board: id, how_many: 10, around: 0 }) };
}
const calls = lists();

// --- The tooltip: over a bar or a column, with the pointer and with the keyboard -----------------------------------------
const tip = el('div', 'tip');
tip.hidden = true;
document.body.append(tip);
function tipOn(node, lines) {
  const show = () => {
    tip.replaceChildren(el('b', '', lines()[0]), ...lines().slice(1).flatMap((l, i) => (i ? [el('br'), l] : [l])));
    tip.hidden = false;
    const r = node.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
    tip.style.top = `${r.top - h - 8 < 66 ? r.bottom + 8 : r.top - h - 8}px`;
  };
  const hide = () => { tip.hidden = true; };
  node.addEventListener('pointerenter', show); node.addEventListener('focus', show);
  node.addEventListener('pointerleave', hide); node.addEventListener('blur', hide);
}
addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });

// --- The parts --------------------------------------------------------------------------------------------------------
const PARTS = {
  way(part, s) {
    if (!(s.km > 0)) return false;
    const r = reach(s.km, innerWidth < 640 ? 0.27 : 1 / 7), pct = (km) => `${Math.min(100, (km / r.end) * 100)}%`;
    $('h2', part).textContent = r.last ? say(`So weit wie nach ${r.last.de}`, `As far as ${r.last.en}`) : say('Noch im Tal', 'Still in the valley');
    const road = el('div', 'road', el('i')), now = el('span', 'now', `${fmt(s.km)} km`);
    road.firstChild.style.width = pct(s.km); now.style.left = `max(4.5em, ${pct(s.km)})`;
    const mark = (p, className, named = true) => { const m = el('div', className, ...(named ? [el('span', '', el('b', '', p[lang]), `${fmt(p.km)} km`)] : [])); m.style.left = `calc(${pct(p.km)} - 2px)`; return m; };
    const way = $('.way', part);
    way.replaceChildren(road, now, ...r.marks.map((p) => mark(p, 'mark')), ...(r.next ? [mark(r.next, 'mark next', !r.tight)] : []));
    way.setAttribute('aria-label', [say(`${fmt(s.km)} Kilometer`, `${fmt(s.km)} kilometres`), r.next && say(`als Nächstes ${r.next.de} mit ${fmt(r.next.km)} Kilometern`, `next is ${r.next.en} at ${fmt(r.next.km)} kilometres`)].filter(Boolean).join(', '));
    return true;
  },
  travel(part, s) {
    const all = s.travel || [], rows = byTravel(all, by);
    if (!all.length) return false;
    const unit = { km: (v) => `${fmt(v, v < 10 ? 1 : 0)} km`, hours: (v) => (v < 1 ? `${fmt(v * 60)} min` : `${fmt(v, 1)} h`), speed: (v) => `${fmt(v)} km/h` }[by];
    for (const b of $$('[data-by]', part)) b.setAttribute('aria-pressed', String(b.dataset.by === by));
    const name = (kind) => TRAVEL[lang][kind] || kind;
    bars($('#travel-bars'), rows.map((r) => ({ name: name(r.kind), value: r.value, text: unit(r.value) })));
    $('#travel-table tbody').replaceChildren(...all.map((t) => el('tr', '', el('th', '', name(t.kind)), el('td', 'num', fmt(t.km, 1)), el('td', 'num', fmt(t.hours, 1)), el('td', 'num', t.hours >= 0.05 ? fmt(t.km / t.hours) : '–'))));
    return true;
  },
  deeds(part, s) {
    const rows = deeds(s, lang);
    $('.deeds', part).replaceChildren(...rows.map((r) => el('li', '', el('b', '', fmt(r.value)), el('span', '', r.text))));
    return rows.length > 0;
  },
  records(part, s) {
    const rows = (s.records || []).map((r) => ({ ...r, m: byBoard.get(r.board) })).filter((r) => r.m);
    if (!rows.length) return false;
    const want = fold($('#find').value), found = rows.filter((r) => !want || fold(`${r.m.de} ${r.m.en} ${r.name}`).includes(want)), shown = every || want ? found : found.slice(0, FIRST);
    $('#records tbody').replaceChildren(...shown.map((r) => {
      const n = el('td', 'num wide', fmt(r.players));
      return el('tr', '', el('th', '', r.m[lang], el('span', 'phone-only', r.name)), el('td', 'num', resultText(r.m, r, lang, fmt)), el('td', 'wide', r.name), n);
    }));
    if (!shown.length) $('#records tbody').append(el('tr', '', Object.assign(el('td', '', say('Dazu gibt es noch keinen Rekord. Sei die oder der Erste.', 'No record for that yet. Be the first.')), { colSpan: 4 })));
    const more = $('#all-records');
    more.hidden = shown.length >= found.length;
    more.textContent = say(`Alle ${found.length} zeigen`, `Show all ${found.length}`);
    return true;
  },
  missions(part, s) {
    const rows = (s.missions || []).filter((m) => byId.has(m.id)).slice(0, 12);
    if (!rows.length) return false;
    bars($('#mission-bars'), rows.map((r) => ({ name: byId.get(r.id)[lang], value: r.players, text: fmt(r.players) })));
    return true;
  },
  homes(part, s) {
    const rows = (s.homes || []).filter((h) => HOMES[h.id]);
    if (!rows.length) return false;
    const n = rows.reduce((a, h) => a + h.owners, 0);
    $('h2 + p', part).textContent = say(`${fmt(n)} ${n === 1 ? 'Schlüssel ist' : 'Schlüssel sind'} bis jetzt in festen Händen.`, `${fmt(n)} ${n === 1 ? 'key has' : 'keys have'} found an owner so far.`);
    $('.homes', part).replaceChildren(...rows.map((h) => {
      const image = Object.assign(new Image(800, 450), { loading: 'lazy', decoding: 'async', alt: '', src: `./assets/welcome/h-${h.id}-800.webp` });
      return el('li', '', image, el('b', '', say(`${fmt(h.owners)} Mal`, h.owners === 1 ? 'Once' : `${fmt(h.owners)} times`)), el('span', '', HOMES[h.id][lang]));
    }));
    return true;
  },
  days(part, s) {
    if (!s.days?.length) return false;
    const today = new Date(s.at || Date.now()).toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' }), line = dayLine(s.days, today), most = Math.max(...line.map((d) => d.n));
    if (!most) return false;
    const date = (day, style) => new Date(`${day}T12:00:00Z`).toLocaleDateString(LOCALE[lang], style), long = { day: 'numeric', month: 'long' }, top = line.findIndex((d) => d.n === most);
    $('.days', part).replaceChildren(...line.map((d, i) => {
      const b = el('button', '', ...(d.n ? [el('i')] : [])), text = () => [date(d.day, long), `${fmt(d.n)} ${d.n === 1 ? say('Ergebnis', 'result') : say('Ergebnisse', 'results')}`];
      b.type = 'button'; b.setAttribute('aria-label', text().join(': '));
      if (d.n) b.firstChild.style.height = `${(d.n / most) * 100}%`;
      if (i === top) { const m = el('em', '', fmt(most)); m.style.top = '0'; b.append(m); }
      tipOn(b, text);
      return b;
    }));
    const [a, z] = $$('.ends span', part);
    a.textContent = date(line[0].day, { day: 'numeric', month: 'short' }); z.textContent = say('Heute', 'Today');
    return true;
  }
};

function bars(list, rows) {
  const most = Math.max(...rows.map((r) => r.value), 1e-9);
  list.replaceChildren(...rows.map((r) => {
    const i = el('i');
    i.style.width = `${(r.value / most) * 100}%`;
    return el('li', '', el('span', '', r.name), el('span', 'bar', i), el('span', 'val', r.text));
  }));
}

function render() {
  if (!stats) return;
  for (const dd of $$('[data-stat]')) { const v = stats[dd.dataset.stat]; dd.textContent = fmt(v, dd.dataset.stat === 'km' && v < 100 ? 1 : 0); }
  const n = Number(stats.players || 0), when = new Date(stats.at || Date.now()).toLocaleString(LOCALE[lang], { dateStyle: 'medium', timeStyle: 'short' });
  $('.asof').textContent = say(`${fmt(n)} ${n === 1 ? 'Konto' : 'Konten'}, Stand ${when}`, `${fmt(n)} ${n === 1 ? 'account' : 'accounts'}, as of ${when}`);
  for (const part of $$('[data-part]')) part.hidden = !PARTS[part.dataset.part](part, stats);
  if (stats.exploredKm2 >= 0.1) {
    $('[data-seen]').textContent = say(`${fmt(stats.exploredKm2, 1)} km² entdeckt`, `${fmt(stats.exploredKm2, 1)} km² explored`);
    $('[data-seen-text]').textContent = say('So viel vom Tal hat schon jemand betreten, befahren oder überflogen. Die Heatmap zeigt jede Spur und wer gerade spielt.', 'That much of the valley somebody has walked, driven or flown over. The heat map shows every trail and who is playing right now.');
  }
}

function places(list, rows, show) {
  list.replaceChildren(...rows.map((r) => {
    const who = el('span', 'who', r.name), li = el('li', r.is_me ? 'me' : '', el('span', 'rank', String(r.place)), who, el('span', 'got', show(r)));
    who.dataset.you = say('Du', 'You');
    return li;
  }));
}
function renderLists() {
  if (earned) {
    places($('#earned'), earned, (r) => francs(r.earned));
    $('#earned-hint').textContent = earned.length ? stats?.earned ? say(`Alle zusammen: ${francs(stats.earned)}`, `Everybody together: ${francs(stats.earned)}`) : say('Alles, was je verdient wurde, auch wenn es schon ausgegeben ist.', 'All that was ever earned, spent or not.') : say('Noch hat niemand etwas verdient.', 'Nobody has earned anything yet.');
  }
  if (board) {
    const m = byBoard.get(board.id);
    places($('#board'), board.rows, (r) => resultText(m, { score: r.score, ms: r.total_ms }, lang, fmt));
    const n = board.rows[0]?.players;
    $('#board-hint').textContent = board.failed ? say('Diese Liste ist gerade nicht erreichbar.', 'This list cannot be reached right now.') : n ? say(`${fmt(n)} ${n === 1 ? 'Eintrag' : 'Einträge'}`, `${fmt(n)} ${n === 1 ? 'entry' : 'entries'}`) : say('Noch niemand auf der Liste. Sei die oder der Erste.', 'Nobody on the list yet. Be the first.');
  }
}
function choices() {
  const select = $('#mission'), kept = select.value;
  select.replaceChildren(...MISSION_NAMES.slice().sort((a, b) => a[lang].localeCompare(b[lang], lang)).map((m) => new Option(m[lang], m.board)));
  if (kept) select.value = kept;
}
async function open(id) {
  const mine = ++asked;
  $('#mission').value = id;
  let next;
  try { next = { id, rows: await (await calls).fetchBoard(id) }; } catch { next = { id, rows: [], failed: true }; }
  if (mine === asked) { board = next; renderLists(); }
}

function applyLanguage(next, keep = false) {
  lang = next;
  document.documentElement.lang = lang;
  document.title = say('Statistik, Rekorde und Ranglisten – GTA Davos', 'Stats, records and leaderboards – GTA Davos');
  for (const img of $$('[data-alt-de]')) img.alt = img.dataset[say('altDe', 'altEn')];
  for (const e of $$('[data-label-de]')) e.setAttribute('aria-label', e.dataset[say('labelDe', 'labelEn')]);
  for (const b of $$('[data-set-lang]')) b.setAttribute('aria-pressed', String(b.dataset.setLang === lang));
  $('#find').placeholder = say('Mission oder Name suchen', 'Find a mission or a name');
  if (keep) { try { localStorage.setItem(KEY, lang); } catch { /* */ } }
  choices(); render(); renderLists();
}

for (const b of $$('[data-set-lang]')) b.addEventListener('click', () => applyLanguage(b.dataset.setLang, true));
for (const b of $$('[data-by]')) b.addEventListener('click', () => { by = b.dataset.by; render(); });
$('#find').addEventListener('input', render);
$('#all-records').addEventListener('click', () => { every = true; render(); });
$('#mission').addEventListener('change', (e) => open(e.target.value));
applyLanguage(lang);

calls.then((c) => c.fetchEarned()).then((rows) => { earned = rows; renderLists(); }).catch(() => { $('#earned').closest('div').hidden = true; });
rpc('stats_page').catch(() => rpc('global_stats')).then((s) => {
  stats = s;
  render(); renderLists();
  document.body.dataset.state = 'ready';
}).catch(() => { document.body.dataset.state = 'failed'; $('.fail').hidden = false; }).finally(() => {
  // (the list most have a result on, else a good one to begin with)
  open((stats?.records || []).find((r) => byBoard.has(r.board))?.board || byId.get('headbang-box').board);
});
