import * as THREE from 'three/webgpu';
import { MISSIONS, getMission, SPITAL_PAD, LAUNCHER, formatTime, formatDistance, relativeBearing, bestTimeKey, readBestTimes, recordBestTime, simulateShot, inZone, scoreText } from './missions-data.js';
import { createTargetMarker, createZoneRing, drapeRing, createAimMarker, createLauncher, createShell, createScriptedRega, createPoliceCar, PROP_BUILDERS, slopeQuaternion } from './missions-props.js';
import { setLightbar } from './actor-models.js';
import { ParticleBatch, MissionAudio, CameraShake, FX_SHARE } from './missions-fx.js';
import { surfaceHeight, groundHeight, groundNormal } from './terrain.js';
import { groomMap } from './groom-map.js';
import { HELIPAD, buildHelipad } from './helipad.js';
import { TELEPORT_LOCATIONS, isTypingInField } from './city-config.js';
import { setWorldCenter, QUALITY } from './quality.js';
import { releaseRenderState } from './gpu-memory.js';
import { MissionManager, worldCellsReady, ownsControls, OWN_CONTROLS_CLASS } from './missions-manager.js';
import { bestScoreOf, createProgressStore, missionPin, missionMedals, MEDAL_LABELS, entryPoints, medalText, upToPointsText, pointsText, modeSwitchText, medalLimitText, pointsOfText, stepsText, timeText, bestText, firstBestText, newBestText, awardNotesText } from './missions-progress.js';
import { buildMissionWorld, drawMissionIcon } from './missions-world.js';
import { createWalletStore, francsText, payKindText, upToPayText, paidTodayText, payNoteText, payOf, salaryFor, salaryPerHour, salaryLineText, salaryNoteText, incomeRateText } from './economy.js';
import { gameClock, formatClock, dayText } from './game-clock.js';
import { missionOpen, closedText, nextOpening, listGroups, searchMatches } from './mission-windows.js';
import { t as translateUI, setLocalizedText } from './i18n.js';
import { SNOW_FEATURES } from './missions-snow.js';
import { ICE_FEATURES } from './missions-ice.js';
import { FUN_FEATURES } from './missions-fun.js';
import { GOLF_FEATURES } from './missions-golf.js';
import { SLEDGE_FEATURES } from './missions-sledge.js';
import { MINE_FEATURES } from './missions-mine.js';
import { LOCAL_FEATURES } from './missions-local.js';
import { WORK_FEATURES } from './missions-work.js';
import { SPORT_FEATURES } from './missions-sport.js';
import { RESORT_FEATURES } from './missions-resort.js';
import { GASTRO_FEATURES } from './missions-gastro.js';
import { OUTDOOR_FEATURES } from './missions-outdoor.js';
import { HIKE_FEATURES } from './missions-hike.js';
import { BARS_FEATURES } from './missions-bars.js';
import { QUIZ_FEATURES } from './missions-quiz.js';
import { EXPERT_FEATURES } from './missions-expert.js';
import { WEF_FEATURES } from './missions-wef.js';
import { RURAL_FEATURES } from './missions-rural.js';
import { CARE_FEATURES } from './missions-care.js';
import { PARAGLIDE_FEATURES } from './missions-paraglide.js';
import { RINK_FEATURES } from './missions-rink.js';
import { SPLITBOARD_FEATURES } from './missions-splitboard.js';
import { PFADI_FEATURES } from './missions-pfadi.js';
import { RADAR_FEATURES } from './missions-radar.js';
import { WINTERROAD_FEATURES } from './missions-winterroad.js';
import { PLOUGH_FEATURES } from './missions-plough.js';
import { SNOWFARM_FEATURES } from './missions-snowfarm.js';
import { PHARMACY_FEATURES } from './missions-pharmacy.js';
import { POST_FEATURES } from './missions-post.js';
import { JETPACK_FEATURES } from './missions-jetpack.js';
import { VICTORIA_FEATURES } from './missions-victoria.js';
import { HELIBLAST_FEATURES } from './missions-heliblast.js';
import { ZAMBONI_FEATURES } from './missions-zamboni.js';
import { SAMD_FEATURES } from './missions-samd.js';
import { PARSENN_FEATURES } from './missions-parsenn.js';
import { SOS_FEATURES } from './missions-sos.js';
import { AMBULANCE_FEATURES } from './missions-ambulance.js';
import { FONDUE_FEATURES } from './missions-fondue.js';
import { el } from './dom.js';
import { KEYS } from './storage-keys.js';

// js/missions.js
// Missions: timed tasks in the city (js/missions-data.js has their definitions and the pure progress logic). In the
// open world every mission has its pin (js/missions-world.js: Enter in the start circle starts it); the list, a link
// (?mission=<id>, ?mission=list, &night=1 the night variant where there is one) or the HUD's score start them too.
// A completed run earns a medal by its time and points (js/missions-progress.js, the best medal a mission counts). The module builds its HUD panel (top centre, the city's glass
// panels), the target marker and the mission's props into the world, runs the stopwatch (it starts with the first
// input after "Start", stops at the finish; a split a step; the best time a mission in localStorage) and ends with the
// finish panel. A teleport or a change of mode during a mission aborts it (unless the step allows the mode); R restarts.
// js/main.js: buildMissions(scene, hooks) once the city stands, missions.update(dt, controllers, cameras) every frame.
// The missions switch without a reload (js/missions-manager.js): the list and the dialogs' buttons start the next one,
// the run before is torn down (MissionRun.dispose: its meshes, HUD, keys, features, traffic bodies and sounds) and the
// URL follows along (history.replaceState), so that a link or a reload comes back to the same mission.

/** A step's title as it is shown: a title made as its module loads (with the number of rounds, laps, holes …) says itself in
 *  both languages through its titleText(), made with js/messages.js msg() when it is drawn (msg() remembers only its last
 *  texts); the others are pairs in js/i18n.js */
export const stepTitle = (objective) => objective.titleText?.() ?? objective.title;

const WORLD_WAIT_RADIUS = 600; // m: the streamed town's cells round the start built before the stopwatch is armed
const PERSONAL_WAIT = 10000; // ms: how long a dialog waits for the text written for the player before it shows the mission's own
const WORLD_WAIT_MAX_MS = 25000; // (a cell that never comes, e.g. a builder failed: the mission starts anyway)

/** The head every dialog shares (css/style.css: .mission-dialog-head): the kicker and the title, the × at the top right
 *  (js/race-ui.js builds its lobby with it) */
export function dialogHead(kicker, title, onClose = null) {
  const head = el('div', 'mission-dialog-head');
  const titles = el('div');
  titles.append(el('div', 'mission-kicker', kicker), el('h2', 'mission-dialog-title', title));
  head.append(titles);
  if (onClose) {
    const close = el('button', 'dialog-close');
    close.type = 'button';
    close.title = 'Close';
    close.setAttribute('aria-label', 'Close');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#i-close');
    svg.append(use);
    close.append(svg);
    close.addEventListener('click', onClose);
    head.append(close);
  }
  return head;
}
// (js/account.js; a static import here would load it for every guest)
const signedIn = () => { try { return !!globalThis.localStorage?.getItem('slopdavos-session'); } catch { return false; } };
const ARROW = 'M12 2.5 19 20l-7-4-7 4z';

export function buildMissions(scene, hooks) {
  // (the pad the helipad module built: the Rega missions start and end on it)
  if (HELIPAD) Object.assign(SPITAL_PAD, { x: HELIPAD.x, z: HELIPAD.z, r: Math.max(5, (HELIPAD.radius || 7) - 0.5) });
  let listOverlay = null, world = null;
  const progress = createProgressStore(globalThis.localStorage, MISSIONS);
  const wallet = createWalletStore(globalThis.localStorage); // (the player's francs, js/economy.js)
  const manager = new MissionManager({
    getMission,
    createRun: (def, opts) => {
      const run = new MissionRun(scene, def, { ...hooks, missions: manager, progress, wallet, flashPoints: (n, anchor) => world?.flashPoints(n, anchor), flashFrancs: (n, anchor) => world?.flashFrancs(n, anchor) }, opts);
      globalThis.__slopdavosMission = run; // (test hooks: tools/probe scripts drive the mission through it)
      return run;
    },
    showList: (note, opts) => { listOverlay = showList(manager, progress, note, hooks.fastForward, opts, { mapSystem: hooks.mapSystem, controllerManager: hooks.controllerManager }, wallet); },
    hideList: () => { listOverlay?.remove(); listOverlay = null; },
    setSearch: (search) => {
      // (the URL's other switches stay: a reload keeps ?quality=, ?memhud=, ...)
      const params = new URLSearchParams(location.search);
      params.delete('mission'); params.delete('night');
      for (const [key, value] of new URLSearchParams(search)) params.set(key, value);
      const merged = params.toString();
      try { history.replaceState(history.state, '', `${location.pathname}${merged ? `?${merged}` : ''}${location.hash}`); } catch { /* (sandboxed) */ }
    },
    onError: (error, id) => console.warn('[missions] could not', id === 'dispose' ? 'tear down the run' : `start ${id}`, error),
    onFrame: (active, dt, cm) => world?.update(active, dt, cm)
  });
  try {
    world = buildMissionWorld(scene, { manager, progress, wallet, mapSystem: hooks.mapSystem, controllerManager: hooks.controllerManager, fastForward: hooks.fastForward });
  } catch (error) { console.warn('[missions] the pins in the world could not be built', error); }
  // A race with other players (js/race-ui.js, js/race-session.js): the lobby for the mission `def`, or the room `code` of
  // a link (?race=<CODE>); loaded on demand, nothing of it in a lone player's game
  manager.openRace = (def, code = null) => {
    manager.stop();
    return import('./race-ui.js')
      .then((ui) => ui.openRaceLobby({ manager, def: def || getMission('quad-heldstab'), code, getMission, signedIn: signedIn() }))
      .catch((error) => console.warn('[missions] the race lobby could not be opened', error));
  };
  // Gigi's table with other players (js/quiz-ui.js, js/quiz-session.js): the lobby for the mission `def`, or the table
  // `code` of a link (?quiz=<CODE>); loaded on demand, like the race
  manager.openQuiz = (def, code = null) => {
    manager.stop();
    return import('./quiz-ui.js')
      .then((ui) => ui.openQuizLobby({ manager, def: def || getMission('gigi-schaetzt'), code, getMission, signedIn: signedIn() }))
      .catch((error) => console.warn('[missions] the table\'s lobby could not be opened', error));
  };
  globalThis.__slopdavosMissions = manager; // (test hooks)
  globalThis.__slopdavosProgress = progress;
  globalThis.__slopdavosWallet = wallet;
  manager.wallet = wallet;
  // (the standing income of the missions completed, francs a game hour, js/economy.js; summed again when one is completed)
  let salary = null;
  progress.subscribe(() => { salary = null; });
  manager.salaryPerHour = () => (salary ??= salaryPerHour(MISSIONS, (id) => progress.entry(id)));
  // (and how many of the missions that pay are completed: the story's count of jobs, js/story.js)
  let paidDone = null;
  progress.subscribe(() => { paidDone = null; });
  manager.paidDone = () => (paidDone ??= MISSIONS.reduce((n, m) => n + (payOf(m) && progress.entry(m.id) ? 1 : 0), 0));
  manager.flashFrancs = (n, anchor = null) => world?.flashFrancs(n, anchor); // (money from outside the missions, js/side-income-world.js)
  globalThis.__slopdavosMissionWorld = world;
  manager.fromSearch(location.search);
  const raceCode = new URLSearchParams(location.search).get('race');
  if (raceCode) manager.openRace(null, raceCode);
  const quizCode = new URLSearchParams(location.search).get('quiz');
  if (quizCode && !raceCode) manager.openQuiz(null, quizCode);
  return manager;
}

/** ?mission=list: the missions to click on (the links keep their URLs: a new tab, a copied link work as ever), and in a
 *  second tab all the leaderboards (js/leaderboard-overview.js). `opts.tab`: 'boards' opens that tab, `opts.board` the
 *  list to show there. The ×, Esc and a click beside the dialog go back to the game */
function showList(manager, progress, note = null, fastForward = null, { tab = 'missions', board = null } = {}, nav = null, wallet = null) {
  const overlay = el('div', 'mission-overlay');
  overlay.id = 'mission-overlay'; overlay.dataset.list = '1';
  const go = (a, id, night) => a.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // (a new tab: the browser's)
    e.preventDefault();
    manager.start(id, { night });
  });
  const panel = el('div', 'panel mission-dialog');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.append(dialogHead('Missions', 'Choose a mission', () => manager.stop()));
  const onKey = (e) => {
    if (!overlay.isConnected) { document.removeEventListener('keydown', onKey, true); return; }
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    // (in the search with a text in it Esc empties the search first)
    if (e.target?.classList?.contains('mission-search') && e.target.value) { e.target.value = ''; e.target.dispatchEvent(new Event('input')); return; }
    manager.stop();
  };
  document.addEventListener('keydown', onKey, true);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) manager.stop(); });

  // The tabs: the missions, the story (js/story-world.js, when the game has one), the leaderboards (rendered on the first look)
  const tabs = el('div', 'dialog-tabs');
  tabs.setAttribute('role', 'tablist');
  const missionsPane = el('div', 'dialog-pane');
  const boardsPane = el('div', 'dialog-pane');
  const storyPane = manager.storyPane ? el('div', 'dialog-pane') : null;
  const panes = storyPane ? { missions: missionsPane, story: storyPane, boards: boardsPane } : { missions: missionsPane, boards: boardsPane };
  let boardsShown = null;
  const tabButtons = {};
  const select = (which) => {
    for (const [key, pane] of Object.entries(panes)) {
      pane.hidden = key !== which;
      tabButtons[key].setAttribute('aria-selected', String(key === which));
    }
    if (which === 'story') {
      storyPane.replaceChildren(manager.storyPane()); // (as it stands now)
      // (a small screen: the chapter that is on, not the first one)
      globalThis.requestAnimationFrame?.(() => storyPane.querySelector('[data-state="now"]')?.scrollIntoView({ block: 'nearest' }));
    }
    if (which === 'boards' && !boardsShown) {
      boardsShown = import('./leaderboard-overview.js')
        .then((o) => o.renderLeaderboards(boardsPane, {
          signedIn: signedIn(), start: board, translate: translateUI,
          icon: (def) => missionIcon(def, progress.medal(def.id), !!progress.entry(def.id)),
          onStart: (def) => manager.start(def.id, { night: false })
        }))
        .catch(() => boardsPane.replaceChildren(el('p', 'mission-dialog-note', 'The leaderboard is not reachable right now.')));
    }
  };
  for (const [key, label] of [['missions', 'Missions'], ['story', 'Story'], ['boards', 'Leaderboards']]) {
    if (!panes[key]) continue;
    const b = el('button', 'dialog-tab', label);
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.addEventListener('click', () => select(key));
    tabButtons[key] = b;
    tabs.append(b);
  }
  panel.append(tabs, missionsPane, ...(storyPane ? [storyPane] : []), boardsPane);
  boardsPane.append(el('p', 'mission-dialog-note', 'Loading the leaderboard…'));

  const total = el('p', 'mission-list-total');
  total.append(el('span', 'mission-score-star', '★'), el('strong', null, progress.points.toLocaleString('en-US')), el('span', null, ' ' + pointsOfText(progress.maxPoints.toLocaleString('en-US'))));
  // (the wallet beside the points: what the missions have paid, js/economy.js)
  if (wallet) total.append(el('span', 'mission-list-francs', francsText(wallet.francs)));
  const income = manager.salaryPerHour?.() || 0; // (the standing income of the missions completed)
  if (wallet && income) total.append(el('span', 'mission-list-income', incomeRateText(income)));
  missionsPane.append(total);
  // The game's time, and for what is closed now when it opens: "Wait until then" fast-forwards, and the list comes back
  // with the mission open (a link in a new tab, or ?mission=<id>, always starts it directly, moving the clock)
  const now = gameClock.total;
  missionsPane.append(el('p', 'mission-list-time', dayText(gameClock.day, gameClock.isWinter, formatClock(now))));
  const waitFor = (m) => {
    const query = missionsPane.querySelector('.mission-search')?.value || '';
    const reopened = fastForward?.go(nextOpening(m, gameClock.total), () => {
      carriedQuery = query; // (the list comes back in a new order: the search stays, the mission is brought into view)
      manager.showList(note);
      const fresh = document.querySelector(`#mission-overlay .mission-list li[data-mission="${m.id}"]`);
      fresh?.classList.add('is-just-opened');
      fresh?.scrollIntoView({ block: 'center' });
    });
    return reopened;
  };
  if (note) missionsPane.append(el('p', 'mission-dialog-note', note));
  // The search: over the titles (in both languages), the ids and the vehicles; Enter starts the first hit, Esc empties it (onKey above)
  const search = el('input', 'mission-search');
  search.type = 'search'; search.placeholder = 'Search missions'; search.setAttribute('aria-label', 'Search missions');
  search.autocomplete = 'off'; search.spellcheck = false; search.enterKeyHint = 'search';
  search.value = carriedQuery; carriedQuery = '';
  missionsPane.append(search);
  const list = el('ul', 'mission-list');
  const best = readBestTimes(globalThis.localStorage);
  // The order (js/mission-windows.js listGroups): to do and open now, to do after a jump of the clock, done; the nearest
  // first. Without the fast-forward nothing is closed: one group of what is to do
  let here = null;
  try { here = nav?.controllerManager?.getActiveEntity?.()?.position || null; } catch { here = null; }
  const distanceTo = (m) => { if (!here) return null; const pin = missionPin(m, TELEPORT_LOCATIONS); return Math.hypot(pin.x - here.x, pin.z - here.z); };
  const groups = listGroups(MISSIONS, now, (m) => !!progress.entry(m.id), here ? distanceTo : null);
  if (!fastForward) { groups.now = [...groups.now, ...groups.later].sort((x, y) => (x.distance ?? 0) - (y.distance ?? 0)); groups.later = []; }
  const sections = [];
  const row = (m) => {
    const li = el('li', 'mission-row');
    li.dataset.mission = m.id;
    const a = el('a', 'mission-link', m.title);
    a.href = `?mission=${m.id}`;
    const closed = !missionOpen(m, now) && !!fastForward;
    const onPlain = (node, fn) => node.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // (a new tab: the browser's)
      e.preventDefault();
      fn();
    });
    if (closed) { li.classList.add('is-closed'); onPlain(a, () => waitFor(m)); } else go(a, m.id, false);
    const entry = progress.entry(m.id);
    // The line under the title: how far it is, the medal and the points, the best, the licence
    const meta = el('div', 'mission-row-meta');
    const d = distanceTo(m);
    if (d !== null) meta.append(el('span', 'mission-row-distance', formatDistance(d)));
    if (entry) meta.append(el('span', null, entry.medal ? MEDAL_LABELS[entry.medal] : 'Completed, no medal'));
    const score = el('span', 'mission-list-points', entry ? pointsText(entryPoints(entry)) : upToPointsText());
    meta.append(score);
    const payLine = upToPayText(m); // (what it pays: "Wage up to Fr. 240")
    if (payLine) meta.append(el('span', 'mission-list-pay', payLine));
    const b = best[bestTimeKey(m.id)];
    if (m.scoreMode) { const best = bestScoreOf(entry, m); if (best !== null) meta.append(el('span', 'mission-list-best', scoreText(m, best))); }
    else if (Number.isFinite(b)) meta.append(el('span', 'mission-list-best', formatTime(b)));
    if (m.licence && progress.hasLicence(m.licence.id)) { const tag = el('span', 'mission-list-licence', m.licence.badge || m.licence.name); tag.title = m.licence.held; meta.append(tag); } // (its exam passed)
    if (closed) meta.append(el('span', 'mission-row-when', closedText(m, now)));
    const body = el('div', 'mission-row-body');
    body.append(a, meta);
    // What to do with it: go there by the waypoint's arrow, or be set down at its start (closed: wait for it first)
    const actions = el('div', 'mission-row-actions');
    if (nav?.mapSystem) {
      const route = el('button', 'mission-row-btn', 'Start navigation');
      route.type = 'button';
      route.addEventListener('click', () => {
        const pin = missionPin(m, TELEPORT_LOCATIONS);
        nav.mapSystem.waypoint = { x: pin.x, z: pin.z, name: m.title, mission: m.id };
        manager.stop();
      });
      actions.append(route);
    }
    if (m.nightTime && !closed) { const n = el('a', 'mission-row-btn mission-link-night', 'Night'); n.href = `?mission=${m.id}&night=1`; go(n, m.id, true); actions.append(n); }
    if (closed) {
      const wait = el('button', 'mission-row-btn mission-wait', 'Wait until then');
      wait.type = 'button';
      wait.addEventListener('click', () => waitFor(m));
      actions.append(wait);
    } else {
      const tp = el('a', 'mission-row-btn mission-row-go', 'Teleport');
      tp.href = a.href;
      go(tp, m.id, false);
      actions.append(tp);
    }
    li.append(missionIcon(m, entry?.medal, !!entry), body, actions);
    return { li, def: m, texts: [m.title, translateUI(m.title), m.id, m.vehicle || m.mode] };
  };
  for (const [key, label] of [['now', 'Open now'], ['later', 'After a time jump'], ['done', 'Completed']]) {
    if (!groups[key].length) continue;
    const head = el('li', `mission-list-head mission-list-head-${key}`);
    const count = el('span', 'mission-list-count');
    head.append(el('span', null, label), count);
    list.append(head);
    const rows = groups[key].map((r) => row(r.def));
    for (const r of rows) list.append(r.li);
    sections.push({ head, count, rows });
  }
  const none = el('p', 'mission-dialog-note', 'No mission found');
  const filter = () => {
    let shown = 0;
    for (const s of sections) {
      let n = 0;
      for (const r of s.rows) { const hit = searchMatches(search.value, r.texts); r.li.hidden = !hit; if (hit) n++; }
      s.head.hidden = !n;
      s.count.textContent = String(n);
      shown += n;
    }
    none.hidden = shown > 0;
  };
  search.addEventListener('input', filter);
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); list.querySelector('li[data-mission]:not([hidden]) .mission-link')?.click(); }
  });
  filter();
  missionsPane.append(none);
  missionsPane.append(list);
  const back = el('a', 'mission-btn mission-btn-secondary', 'Back to the game');
  back.href = location.pathname;
  back.addEventListener('click', (e) => { if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); manager.stop(); });
  panel.append(back);
  select(tab === 'boards' || (tab === 'story' && storyPane) ? tab : 'missions');
  overlay.append(panel);
  document.body.append(overlay);
  // (a keyboard at hand: type straight away; on a touch screen the field would only raise the keyboard over the list)
  if (tab !== 'boards' && tab !== 'story' && globalThis.matchMedia?.('(hover: hover) and (pointer: fine)').matches) missionsPane.querySelector('.mission-search')?.focus({ preventScroll: true });
  return overlay;
}

let carriedQuery = ''; // the search's text over a "Wait until then" (the list is built anew)

/** A mission's icon for the list: its pin's (js/missions-world.js: the glyph on the mission's colour, the medal's ring) */
function missionIcon(def, medal, completed) {
  const SIZE = 40, dpr = Math.min(3, globalThis.devicePixelRatio || 1);
  const c = el('canvas', `mission-list-icon${completed ? '' : ' is-open'}`);
  c.width = c.height = Math.round(SIZE * dpr);
  c.title = medal ? medalText(medal) : completed ? 'Completed, no medal' : 'Not completed yet';
  c.setAttribute('role', 'img');
  const g = c.getContext('2d');
  if (g) { g.scale(dpr, dpr); drawMissionIcon(g, def, medal, SIZE / 2, SIZE / 2, SIZE / 2 - 1); }
  return c;
}

/** A medal as a small round badge (grey: none yet; dashed: not completed) */
function medalBadge(medal, completed = true) {
  const b = el('span', `mission-medal mission-medal-${medal || 'none'}${completed ? '' : ' is-open'}`);
  b.title = medal ? medalText(medal) : completed ? 'Completed, no medal' : 'Not completed yet';
  return b;
}

/** The medals' time limits as a line: Gold 3:00 · Silver 4:00 · Bronze 6:00 */
function medalLimits(def, current = null) {
  const limits = missionMedals(def);
  const line = el('p', 'mission-dialog-meta mission-medal-limits');
  if (!limits) return line;
  for (const m of ['gold', 'silver', 'bronze']) {
    const span = el('span', `mission-limit${current === m ? ' is-held' : ''}`);
    span.append(medalBadge(m), document.createTextNode(' ' + medalLimitText(m, def.scoreMode ? scoreText(def, limits[m]) : formatTime(limits[m]).replace(/\.\d$/, ''))));
    line.append(span);
  }
  return line;
}

/** Disposes what a run built: the geometries, its own materials and their textures (not the shared ones, marked by
 *  js/missions-props.js, nor the city's), the instanced meshes' buffers */
function disposeTree(root) {
  const materials = new Set(), geometries = new Set();
  root.traverse((o) => {
    if (o.geometry) geometries.add(o.geometry);
    for (const m of [].concat(o.material || [])) if (!m.userData?.shared) materials.add(m);
    // (on a shared material only the object can let go of what three.js keeps for it: js/gpu-memory.js)
    if (o.geometry && [].concat(o.material || []).some((m) => m.userData?.shared)) releaseRenderState(o);
    else if (o.isInstancedMesh) o.dispose();
  });
  for (const g of geometries) g.dispose();
  for (const m of materials) {
    for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
    m.dispose();
  }
}

class MissionRun {
  constructor(scene, def, hooks, { night, race = null }) {
    this.active = true;
    this.scene = scene;
    this.def = def;
    // (a race with other players, js/race-session.js: the countdown arms the stopwatch, the others ride as ghosts)
    this.hooks = race ? { ...hooks, race } : hooks;
    this.night = !!night && !!def.nightTime;
    this.bestKey = bestTimeKey(def.id, this.night ? 'night' : null);
    this.phase = 'intro'; // intro | ready | running | done | failed | aborted
    this.startedAt = 0;
    this.elapsed = 0;
    this.splits = [];
    this.index = 0;
    this.state = null;
    this.result = null;
    this.lastMode = null;
    this.lastPos = new THREE.Vector3();
    this.group = new THREE.Group();
    this.group.name = 'Missions';
    scene.add(this.group);
    this.marker = createTargetMarker();
    this.rings = { plain: createZoneRing('plain'), hazard: createZoneRing('hazard'), pad: createZoneRing('pad') };
    this.group.add(this.marker, ...Object.values(this.rings));
    this.props = [];
    this.features = {};
    this.cleanups = []; // (what dispose() undoes: listeners, bodies, DOM)
    this.trafficBodies = [];
    this.disposed = false;
    this.audio = new MissionAudio(hooks.audio);
    this.ui = {};
    try {
      this.buildHud();
      this.bindKeys();
      this.buildProps();
      for (const f of def.features || []) if (FEATURES[f]) { FEATURES[f].setup(this); this.features[f] = FEATURES[f]; }
      this.setup();
      this.showIntro();
    } catch (error) {
      this.dispose(); // (half built: nothing of it stays)
      throw error;
    }
  }

  // --- Setup: the season, the time, the player at the start --------------------------------------------------------
  resolveStart() {
    const s = this.def.start;
    const t = s.teleport ? TELEPORT_LOCATIONS[s.teleport] : null;
    return t ? { ...s, x: t.x, z: t.z, heading: t.heading ?? s.heading } : s;
  }

  setup() {
    const { def, hooks } = this;
    const cm = hooks.controllerManager;
    const start = this.resolveStart();
    // (the mobile profile, js/world-stream.js: the detailed town moves to the start, before the season builds the
    // winter scenery round it; the streets follow in cells, see worldReady)
    if (hooks.world) setWorldCenter(start.x, start.z);
    if (def.mode === 'helicopter' && hooks.world) buildHelipad(this.scene, { force: true }); // (the pad, wherever the game began)
    hooks.selectMode(def.mode);
    // (the clock stands still at the mission's time, in its season, until dispose() lets it go on from there; a restart
    // finds it there already)
    hooks.holdClock?.(def, this.night);
    hooks.teleportXZ(start.x, start.z, start.heading);
    const ent = cm.getActiveEntity();
    if (def.mode === 'helicopter') {
      // set down on the pad (the pad's platform is the surface there), or hovering 40 m up
      ent.position.set(start.x, surfaceHeight(start.x, start.z) + (start.onGround ? 0.25 : 40), start.z);
      ent.heading = start.heading;
      ent.speed = ent.verticalSpeed = 0;
      ent.mesh.position.copy(ent.position);
      ent.mesh.rotation.y = ent.heading;
      hooks.cameraSystem.resetForTeleport();
    }
    if (def.mode === 'snowcat' && cm.entities.snowcat) cm.entities.snowcat.tillerRaised = cm.entities.snowcat.setterDown = false;
    this.startXZ = { x: start.x, z: start.z };
    this.state = def.createState();
    this.index = 0;
    this.splits = [];
    this.startedAt = 0;
    this.elapsed = 0;
    this.result = null;
    this.lastMode = cm.activeMode;
    this.lastPos.copy(ent.position);
    this.resetProps();
    for (const f of Object.values(this.features)) f.reset?.(this);
    this.renderSplits();
  }

  // --- Props -------------------------------------------------------------------------------------------------------
  buildProps() {
    const webgpu = !!globalThis.__slopdavosBuild?.renderer?.backend?.isWebGPUBackend;
    // (on WebGPU the city's instanced meshes keep their matrices in storage buffers, js/main.js; the shared materials
    // are compiled for those, so the missions' instanced props must match)
    this.storage = (root) => { if (webgpu) root.traverse((o) => { if (o.isInstancedMesh && !o.instanceMatrix.isStorageInstancedBufferAttribute) o.instanceMatrix = new THREE.StorageInstancedBufferAttribute(o.instanceMatrix.array, 16); }); return root; };
    const cm = this.hooks.controllerManager;
    const n = { x: 0, y: 1, z: 0 };
    for (const p of this.def.props || []) {
      const build = PROP_BUILDERS[p.type];
      if (!build) continue;
      const obj = this.storage(build());
      const y = p.type === 'patient' || p.type === 'helper' ? surfaceHeight(p.x, p.z) : cm.getGroundHeight(p.x, p.z, 'car');
      obj.position.set(p.x, y, p.z);
      const heading = p.face ? Math.atan2(p.face.x - p.x, p.face.z - p.z) : (p.heading ?? 0);
      if (p.type === 'patient' || p.type === 'motorbike') {
        groundNormal(p.x, p.z, n);
        obj.quaternion.copy(slopeQuaternion(n)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading));
      } else obj.rotation.y = heading;
      obj.updateMatrixWorld(true);
      if (p.type === 'policeCar') {
        setLightbar(obj.userData.lightbar, p.blueLight);
        if (p.block && this.hooks.trafficBodies) {
          // the traffic sees it as a parked, solid body (js/traffic.js tramBodies, like the parked snow groomer)
          const body = { x: p.x, z: p.z, prevX: p.x, prevZ: p.z, y, sin: Math.sin(heading), cos: Math.cos(heading), halfW: 0.95, halfL: 2.35, mass: 1800, vx: 0, vz: 0, angularVel: 0, parked: 'police' };
          this.hooks.trafficBodies.push(body);
          this.trafficBodies.push(body); // (dispose() takes it out again)
        }
      }
      this.group.add(obj);
      this.props.push({ def: p, obj });
    }
  }

  resetProps() {
    for (const { def, obj } of this.props) obj.visible = !def.showAfter;
    this.marker.visible = false;
    for (const r of Object.values(this.rings)) r.visible = false;
  }

  onObjectiveDone(objId) {
    for (const { def, obj } of this.props) {
      if (def.hideAfter === objId) obj.visible = false;
      if (def.showAfter === objId) obj.visible = true;
    }
  }

  // --- HUD -----------------------------------------------------------------------------------------------------------
  buildHud() {
    const hud = el('div', 'hud hud-top-center mission-hud');
    hud.id = 'mission-hud';
    const panel = el('section', 'panel mission');
    panel.setAttribute('aria-label', 'Mission');
    const head = el('div', 'mission-head');
    this.ui = {
      hud, panel,
      kicker: el('span', 'mission-kicker', 'Mission'),
      title: el('h2', 'mission-title', this.def.title),
      best: el('span', 'mission-best'),
      clock: el('div', 'mission-clock', '00:00.0'),
      stepN: el('span', 'mission-step-n'),
      stepTitle: el('span', 'mission-step-title'),
      text: el('div', 'mission-text'),
      bar: el('div', 'mission-bar'),
      fill: el('span', 'mission-bar-fill'),
      nav: el('div', 'mission-nav'),
      dist: el('span', 'mission-dist'),
      hint: el('div', 'mission-hint'),
      splits: el('ol', 'mission-splits'),
      overlay: null, crosshair: null, fire: null
    };
    const menu = el('button', 'mission-menu', 'Missions');
    menu.type = 'button';
    menu.title = 'All missions';
    menu.addEventListener('click', () => this.hooks.missions?.showList());
    head.append(this.ui.kicker, this.ui.title, this.ui.best);
    const step = el('div', 'mission-step');
    step.append(this.ui.stepN, this.ui.stepTitle);
    this.ui.bar.append(this.ui.fill);
    const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    arrow.setAttribute('viewBox', '0 0 24 24');
    arrow.setAttribute('class', 'mission-arrow');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', ARROW);
    arrow.append(path);
    this.ui.arrow = arrow;
    this.ui.nav.append(arrow, this.ui.dist);
    panel.append(head, this.ui.clock, step, this.ui.text, this.ui.bar, this.ui.nav, this.ui.hint, this.ui.splits, menu);
    hud.append(panel);
    document.body.append(hud);
    this.renderBest();
    this.ui.overlay = el('div', 'mission-overlay');
    this.ui.overlay.id = 'mission-overlay';
    this.ui.overlay.hidden = true;
    document.body.append(this.ui.overlay);
  }

  renderBest() {
    this.ui.best.textContent = this.bestText();
  }

  /** "Best time 03:12.4" (a scoreMode mission: its best score) */
  bestText() {
    if (this.def.scoreMode) {
      const s = bestScoreOf(this.hooks.progress?.entry(this.def.id), this.def);
      return Number.isFinite(s) ? bestText('score', Math.round(s)) : 'No best score yet';
    }
    const best = readBestTimes(globalThis.localStorage)[this.bestKey];
    return Number.isFinite(best) ? bestText('time', formatTime(best)) : 'No best time yet';
  }

  /** The time penalties the mission has handed out so far (state.penaltyMs: a missed gate, a crash), in ms */
  penaltyMs() { return this.state?.penaltyMs || 0; }

  /** The leaderboard of this run (js/leaderboard.js), or null: the day's run of a mission with `board` is ranked */
  get board() { return (!this.night && this.def.board) || null; }

  /** A signed-in player's ranked run gets its start from the server, before the stopwatch can start */
  beginRanking() {
    this.rankedRun = this.board && signedIn() ? import('./leaderboard.js').then((l) => l.startRun(this.board, this.def.scoreMode ? 'score' : 'time')).catch(() => null) : null;
    this.submission = null;
  }

  /** A time, or for a mission judged by points its score (the time breaks a tie) */
  submitRanking(total, score = null) {
    if (!this.rankedRun) return;
    const penalty = this.penaltyMs();
    const send = (l, run) => (this.def.scoreMode ? l.submitScore(run, score, total) : l.submitRun(run, total, penalty));
    this.submission = this.rankedRun.then((run) => (run ? import('./leaderboard.js').then((l) => send(l, run)) : null)).catch(() => null);
  }

  /** The list in a dialog: at once for a signed-in player, on a click for a guest (who otherwise never reaches the backend) */
  boardNode(ended) {
    const board = this.board;
    if (!board) return [];
    const node = el('div', 'mission-board');
    const load = () => import('./leaderboard-ui.js')
      .then((ui) => ui.showBoard(node, board, { format: formatTime, score: this.def.scoreMode ? (v) => scoreText(this.def, v) : null, submission: this.submission, ended, signedIn: signedIn() }))
      .catch(() => node.replaceChildren(el('p', 'mission-dialog-note', 'The leaderboard is not reachable right now.')));
    if (signedIn()) load();
    else {
      if (ended) node.append(el('p', 'mission-board-note', 'Sign in from the account menu to join the leaderboard.'));
      const open = el('button', 'mission-btn mission-btn-secondary mission-board-open', 'Show leaderboard');
      open.type = 'button';
      open.addEventListener('click', load);
      node.append(open);
    }
    return [node];
  }

  /** The best time and the splits so far show for a few seconds (css/style.css: .mission.is-fresh), then step aside */
  freshen(ms = 6000) {
    const panel = this.ui.panel;
    if (!panel) return;
    panel.classList.add('is-fresh');
    clearTimeout(this.freshTimer);
    this.freshTimer = setTimeout(() => panel.classList.remove('is-fresh'), ms);
  }

  renderSplits() {
    if (this.splits.length > (this.shownSplits || 0)) this.freshen();
    this.shownSplits = this.splits.length;
    this.ui.splits.replaceChildren(...this.splits.map((s) => {
      const li = el('li', 'mission-split');
      // (a scoreMode mission: the score after the step, not its time)
      li.append(el('span', 'mission-split-title', stepTitle(s.step)), el('span', 'mission-split-time', Number.isFinite(s.score) ? scoreText(this.def, s.score) : formatTime(s.t)));
      return li;
    }));
    this.ui.splits.hidden = !this.splits.length;
  }

  dialog(kicker, title, nodes, buttons) {
    const o = this.ui.overlay;
    o.replaceChildren();
    const panel = el('div', 'panel mission-dialog');
    panel.append(dialogHead(kicker, title, () => this.hooks.missions?.stop()), ...nodes);
    const row = el('div', 'mission-dialog-buttons');
    for (const [label, key, onClick, secondary] of buttons) {
      const b = el('button', `mission-btn${secondary ? ' mission-btn-secondary' : ''}`);
      b.type = 'button';
      b.append(document.createTextNode(label));
      if (key) { const k = el('kbd', null, key); b.append(k); }
      b.addEventListener('click', onClick);
      row.append(b);
    }
    panel.append(row);
    o.append(panel);
    o.hidden = false;
  }

  /** The mission's text for this dialog. A signed-in player with the personal texts on (js/personal-text.js) sees a
   *  spinner in its place until the text written for them arrives; the mission's own text `node` shows instead when
   *  none comes (out of reach, over the allowance, or later than PERSONAL_WAIT). `source`: the text in English,
   *  `summary`: the result's extra lines. */
  personalise(node, moment, source, summary = []) {
    let wanted = false;
    try { wanted = signedIn() && !this.hooks.race && !!source && globalThis.localStorage?.getItem(KEYS.aiText) !== 'off'; } catch { /* (no storage) */ }
    if (!wanted) return node;
    const waiting = el('p', 'mission-dialog-text mission-dialog-writing');
    waiting.setAttribute('role', 'status');
    waiting.append(el('span', 'mission-dialog-spinner'), el('span', null, moment === 'intro' ? 'Writing your briefing…' : 'Writing a few words on your run…'));
    let shown = waiting;
    const show = (next) => { if (shown !== next && shown.isConnected) shown.replaceWith(next); shown = next; };
    const giveUp = setTimeout(() => show(node), PERSONAL_WAIT);
    import('./personal-text.js')
      .then((p) => p.personalText({
        def: this.def, moment, title: translateUI(this.def.title), briefing: translateUI(source), summary: summary.map((line) => translateUI(line)),
        entry: this.hooks.progress?.entry(this.def.id), result: this.result,
        figure: globalThis.document?.getElementById('figure-state')?.textContent || '', // (the chosen figure's label, js/main.js)
        clock: { minute: gameClock.minute, season: gameClock.season, day: gameClock.day + 1 }
      }))
      .then((text) => {
        clearTimeout(giveUp);
        if (!text || shown !== waiting) { show(node); return; } // (no text, or the wait was given up: no swap under a reader's eyes)
        const own = el('p', 'mission-dialog-text mission-dialog-personal ai-text', text);
        show(own);
        // (written in one language: the mission's own text is back when the player switches)
        globalThis.addEventListener?.('languagechange', () => { if (shown === own) show(node); }, { once: true });
      })
      .catch(() => { clearTimeout(giveUp); show(node); });
    return waiting;
  }

  /** This visit's missions, for the texts' writer (only a signed-in player has one) */
  noteEnd(outcome, medal = null) {
    if (signedIn()) import('./personal-text.js').then((p) => p.noteMission(this.def.id, outcome, this.elapsed, medal)).catch(() => {});
  }

  showIntro() {
    const nodes = [this.personalise(el('p', 'mission-dialog-text', this.def.intro), 'intro', this.def.intro)];
    // (a mission in someone's name shows their logo over the briefing: def.logo, e.g. the Pfadi Davos)
    if (this.def.logo) {
      const logo = el('img', 'mission-dialog-logo');
      logo.src = this.def.logo;
      logo.alt = '';
      // (the dialog lays its children out in a column and stretches them: the logo keeps its own shape, at the left)
      Object.assign(logo.style, { display: 'block', height: '64px', width: 'auto', maxWidth: '100%', alignSelf: 'flex-start', objectFit: 'contain', objectPosition: 'left center', margin: '0 0 10px' });
      nodes.unshift(logo);
    }
    const meta = el('p', 'mission-dialog-meta');
    meta.append(el('span', null, stepsText(this.def.objectives.length)), el('span', null, this.night ? 'Night' : 'Day'),
      el('span', 'mission-dialog-best', this.bestText()));
    nodes.push(meta, medalLimits(this.def, this.hooks.progress?.medal(this.def.id)));
    const payNode = this.payNode();
    if (payNode) nodes.push(payNode);
    const licence = this.licenceNode(false);
    if (licence) nodes.push(licence);
    nodes.push(el('p', 'mission-dialog-note', 'The stopwatch starts with your first input after Start.'), ...this.boardNode(false));
    // (a mission with a race: the lobby, js/race-ui.js through the manager)
    const race = this.def.race && !this.hooks.race && this.hooks.missions?.openRace ? [['Race together', null, () => this.hooks.missions.openRace(this.def), true]] : [];
    // (Gigi's table: the lobby for a round with other players, js/quiz-ui.js through the manager)
    const quiz = this.def.quiz && this.hooks.missions?.openQuiz ? [['Play together', null, () => this.hooks.missions.openQuiz(this.def), true]] : [];
    this.dialog('Mission', this.def.title, nodes, [['Start', 'Enter', () => this.start()], ...race, ...quiz, ['All missions', null, () => this.hooks.missions?.showList(), true], ['Back to the game', null, () => this.hooks.missions?.stop(), true]]);
  }

  showEnd() {
    const r = this.result;
    const nodes = [];
    const scored = Number.isFinite(r.score);
    const time = el('div', 'mission-final-time', scored ? scoreText(this.def, r.score) : formatTime(r.total));
    if (r.improved) time.classList.add('is-best');
    nodes.push(time);
    const line = el('p', 'mission-dialog-meta');
    const fmt = (v) => (scored ? scoreText(this.def, v) : formatTime(v));
    const word = scored ? 'score' : 'time';
    if (r.improved) line.append(el('span', 'mission-new-best', r.previous === null ? firstBestText(word) : newBestText(word, fmt(r.best), fmt(r.previous))));
    else line.append(el('span', null, bestText(word, fmt(r.best))));
    if (scored) line.append(el('span', null, timeText(formatTime(r.total))));
    nodes.push(line);
    let medalNode = null;
    const award = r.award;
    if (award) {
      medalNode = el('div', `mission-award mission-award-${award.medal || 'none'}`);
      const big = el('span', `mission-medal mission-medal-big mission-medal-${award.medal || 'none'}`);
      const words = el('div', 'mission-award-words');
      words.append(el('strong', null, award.medal ? medalText(award.medal) : 'No medal this time'));
      words.append(el('span', null, awardNotesText(award)));
      medalNode.append(big, words, el('span', `mission-award-points${award.points ? '' : ' is-zero'}`, `+${award.points}`));
      nodes.push(medalNode, medalLimits(this.def, award.bestMedal));
    }
    // (what the run paid, js/economy.js: its kind, why this much, the francs)
    let payBox = null;
    if (r.pay) {
      payBox = el('div', `mission-award mission-pay${r.pay.francs ? '' : ' is-zero'}`);
      const words = el('div', 'mission-award-words');
      words.append(el('strong', null, payKindText(r.pay.kind)), el('span', null, payNoteText(r.pay)));
      payBox.append(el('span', 'mission-pay-coin', 'Fr.'), words, el('span', `mission-award-points mission-pay-francs${r.pay.francs ? '' : ' is-zero'}`, `+${francsText(r.pay.francs)}`));
      nodes.push(payBox);
      // (and what it brings in from now on, every game hour: the standing income, new or raised)
      const salaryNote = r.salary ? salaryNoteText(r.salary.now, r.salary.before) : null;
      if (salaryNote) nodes.push(el('p', 'mission-dialog-note mission-salary-note', salaryNote));
    }
    const licence = this.licenceNode(true);
    if (licence) nodes.push(licence);
    const splits = el('ol', 'mission-dialog-splits');
    let prev = 0;
    for (const s of this.splits) {
      const li = el('li');
      li.append(el('span', null, stepTitle(s.step)), el('span', 'mission-split-lap', `+${formatTime(s.t - prev)}`), el('span', 'mission-split-time', formatTime(s.t)));
      prev = s.t;
      splits.append(li);
    }
    nodes.push(splits);
    const extras = this.def.summary?.(this.state) || [];
    for (const extra of extras) nodes.push(el('p', 'mission-dialog-note', extra));
    nodes.push(this.personalise(el('p', 'mission-dialog-text', this.def.finish), 'finish', this.def.finish, extras), ...this.boardNode(true));
    this.dialog('Mission complete', this.def.title, nodes, [['Restart', 'R', () => this.restart()], ['All missions', null, () => this.hooks.missions?.showList(), true], ['Back to the game', null, () => this.hooks.missions?.stop(), true]]);
    if (award?.points) requestAnimationFrame(() => this.hooks.flashPoints?.(award.points, medalNode.querySelector('.mission-award-points')));
    if (r.pay?.francs) requestAnimationFrame(() => this.hooks.flashFrancs?.(r.pay.francs, payBox.querySelector('.mission-pay-francs')));
  }

  /** The briefing's line on what the mission pays (js/economy.js), and what it has paid today already; null: nothing */
  payNode() {
    const line = upToPayText(this.def);
    if (!line) return null;
    const box = el('p', 'mission-dialog-meta mission-pay-line');
    box.append(el('strong', null, line));
    const paid = this.hooks.wallet?.paidToday(this.def, gameClock.day) || 0;
    if (paid) box.append(el('span', null, paidTodayText(paid)));
    const salaryLine = salaryLineText(this.def, this.hooks.progress?.entry(this.def.id) || null);
    if (salaryLine) box.append(el('span', 'mission-salary-line', salaryLine));
    return box;
  }

  /** A mission that is a licence's exam (def.licence, js/missions-progress.js): the exam, the licence earned now, held, or not yet */
  licenceNode(end) {
    const lic = this.def.licence;
    if (!lic) return null;
    const earned = end && this.result?.licence?.first;
    const held = !!this.hooks.progress?.hasLicence?.(lic.id);
    const box = el('p', `mission-dialog-meta mission-licence${earned ? ' is-new' : held ? ' is-held' : ''}`);
    box.append(el('strong', earned ? 'mission-new-best' : null, earned ? lic.earned : held ? lic.held : end ? lic.failed : lic.exam));
    if (held) box.append(el('span', null, globalThis.document?.body?.classList.contains('touch-enabled') ? lic.useTouch : lic.use));
    return box;
  }

  showStopped(kicker, reason) {
    this.dialog(kicker, this.def.title, [el('p', 'mission-dialog-text', reason), el('p', 'mission-dialog-meta', timeText(formatTime(this.elapsed)))],
      [['Restart', 'R', () => this.restart()], ['All missions', null, () => this.hooks.missions?.showList(), true], ['Back to the game', null, () => this.hooks.missions?.stop(), true]]);
  }

  bindKeys() {
    const onKey = (e) => {
      if (isTypingInField(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Enter' && this.phase === 'intro' && !e.repeat) { e.preventDefault(); this.start(); return; }
      if (e.code === 'KeyR' && !e.repeat && this.phase !== 'intro') { e.preventDefault(); this.restart(); return; }
      for (const f of Object.values(this.features)) f.key?.(this, e);
    };
    this.listen(window, 'keydown', onKey, { capture: true });
  }

  /** An event listener that dispose() removes again */
  listen(target, type, fn, options) {
    if (!target) return;
    target.addEventListener(type, fn, options);
    this.cleanups.push(() => target.removeEventListener(type, fn, options));
  }

  /** A layer of the run's actions in the register (js/actions.js: the key bar, the touch buttons, the gamepad), gone
   *  with the run; while the mission's own controls are in charge it replaces the game's layers. The keys themselves
   *  stay with the features' key(run, e) (keyboard: false): they swallow what the controllers must not see. Returns
   *  what removes the layer early */
  actions(list, { replace = () => this.ownControls } = {}) {
    const off = this.hooks.actions?.layer(`mission:${this.def.id}`, list, { replace, rank: 10 }); // (above the game's layers, whenever the run began)
    if (!off) return () => {};
    this.cleanups.push(off);
    return off;
  }
  /** The key bar's hints for keys that are no action of the register: [[['W'], 'walk'], ...]. A mission that says
   *  what its keys do says it all: the game's own hints step aside */
  hints(list) { return this.actions(list.map(([kbd, label]) => ({ kind: 'hint', kbd, label })), { replace: true }); }
  /** The touch screens' jump (`up`) or descend (`down`) button relabelled for the mission (null: hidden; a label
   *  shows it in a mode that has none), given back at the end; returns what gives it back early */
  button(id, label) {
    const A = this.hooks.actions;
    if (!A) return () => {};
    A.relabel(id, label);
    const restore = () => A.relabel(id);
    this.cleanups.push(restore);
    return restore;
  }

  /** The mission's own vehicle in the cluster at the bottom right (js/main.js setVehiclePanel), instead of the mode's
   *  walker or car: { label (English, translated), speed: () => m/s | false (none shown), topSpeedKmh: km/h | () => km/h,
   *  at: () => where it is (the altitude, the street), camera: false (the mission holds the camera: no switch) }. Again
   *  to change it, null to give the mode's back early; the end of the run gives it back */
  vehiclePanel(spec) {
    if (!this.hooks.setVehiclePanel) return;
    this.panelHeld = !!spec;
    this.hooks.setVehiclePanel(spec ? { mode: this.def.mode, ...spec } : null); // (in the mission's mode only)
  }

  start() {
    this.setup();
    this.beginRanking();
    this.ui.overlay.hidden = true;
    // (the mobile profile: the streets round the start come in cells after the teleport; the stopwatch is armed once
    // they stand, the player held at the start meanwhile)
    if (!this.worldReady()) {
      this.phase = 'loading';
      this.ui.panel.dataset.phase = 'loading';
      this.loadingSince = performance.now();
      return;
    }
    this.phase = 'ready';
    this.ui.panel.dataset.phase = 'ready';
    this.freshen();
  }

  worldReady() {
    const s = this.startXZ;
    return !s || worldCellsReady(this.hooks.world, s.x, s.z, WORLD_WAIT_RADIUS);
  }

  /** Tears the run down: nothing of it stays in the scene, the page or the traffic (js/missions-manager.js) */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.active = false;
    this.phase = 'disposed';
    this.syncOwnControls(false);
    clearTimeout(this.freshTimer);
    for (const f of Object.values(this.features)) {
      try { f.teardown?.(this); } catch (error) { console.warn('[missions] teardown', error); }
    }
    for (const fn of this.cleanups.splice(0).reverse()) fn();
    if (this.panelHeld) this.vehiclePanel(null); // (after the cleanups: the walker has its own label back)
    const bodies = this.hooks.trafficBodies;
    if (bodies) for (const b of this.trafficBodies) { const i = bodies.indexOf(b); if (i >= 0) bodies.splice(i, 1); }
    this.trafficBodies.length = 0;
    this.audio.dispose();
    this.group.removeFromParent();
    disposeTree(this.group);
    this.props.length = 0;
    for (const node of [this.ui.hud, this.ui.overlay, this.ui.crosshair]) node?.remove();
    if (globalThis.__slopdavosMission === this) globalThis.__slopdavosMission = null;
    this.hooks.releaseClock?.();
    this.hooks.race?.detach(this);
  }

  // (in a race the host starts the next one for everyone: no restart of one's own; a feature says the same of its run
  // by `noRestart(run)`: Gigi's table with other players)
  restart() { if (this.hooks.race || Object.values(this.features).some((f) => f.noRestart?.(this))) return; this.start(); }

  // --- The frame -----------------------------------------------------------------------------------------------------
  frame(cm, cs, dt, now) {
    const ent = cm.getActiveEntity();
    const p = ent.position;
    const ground = surfaceHeight(p.x, p.z);
    const cat = cm.entities.snowcat;
    return {
      mode: cm.activeMode, x: p.x, y: p.y, z: p.z, heading: ent.heading, speed: ent.speed || 0, verticalSpeed: ent.verticalSpeed || ent.verticalVel || 0,
      agl: p.y - ground, tillerRaised: !!cat?.tillerRaised, tillerLift: cat?.model?.tillerLift?.value ?? 0, setterRaised: !!cat && !cat.setterDown,
      segs: { array: groomMap.segs, count: groomMap.count }, highBeam: !!cm.highBeam, blueLight: !!this.features.policeCar && !!this.blueLight,
      night: this.night, dt, t: this.phase === 'running' ? now - this.startedAt : 0,
      shooter: this.shooter ? { shots: this.shooter.shots, hits: this.shooter.hits, misses: this.shooter.misses, ammo: this.shooter.ammo, inFlight: !!this.shooter.shell } : null,
      rega: this.rega ? { phase: this.rega.phase } : null, camera: cs.camera
    };
  }

  inputDetected(cm, cs, ent) {
    return Object.values(cm.keys).some(Boolean) || Math.abs(ent.speed || 0) > 0.3 || cs.isDragging || this.shooter?.firedOnce;
  }

  update(dt, cm, cs) {
    if (this.disposed) return;
    // The stopwatch runs on game time (the sum of the frames' dt, which main.js caps at 50 ms): at a low frame rate the
    // simulation slows down, and a wall clock would then hand out slower times (and worse medals) on slower machines
    this.gameClock = (this.gameClock || 0) + dt * 1000;
    const now = this.gameClock;
    if (this.phase === 'loading') {
      if (this.worldReady() || performance.now() - this.loadingSince > WORLD_WAIT_MAX_MS) { this.start(); if (this.phase === 'loading') { this.phase = 'ready'; this.ui.panel.dataset.phase = 'ready'; } }
    }
    const ent = cm.getActiveEntity();
    const ctx = this.frame(cm, cs, dt, now);
    // (a race: the countdown arms the stopwatch for everyone at once, js/race-session.js released())
    const race = this.hooks.race;
    if (this.phase === 'ready' && (race ? race.released() : this.inputDetected(cm, cs, ent))) {
      this.phase = 'running';
      this.startedAt = now;
      this.ui.panel.dataset.phase = 'running';
    }
    if (this.phase === 'running') this.elapsed = now - this.startedAt + this.penaltyMs();
    const live = this.phase === 'ready' || this.phase === 'running';
    let view = null;
    if (live) {
      this.watchPlayer(cm, ent);
      if (this.phase === 'aborted') return this.render(ctx, null);
      for (const f of Object.values(this.features)) f.update?.(this, ctx, dt, cm, cs);
      this.def.update?.(ctx, this.state);
      const objective = this.def.objectives[this.index];
      view = objective.check(ctx, this.state);
      const wreck = !view.fail && !view.done && (ctx.mode === 'car' || ctx.mode === 'helicopter') && this.hooks.missions?.damage?.wrecked(this, ctx.mode); // (js/gta-damage.js)
      if (wreck) view = { ...view, fail: wreck };
      if (view.fail) {
        this.phase = 'failed';
        this.ui.panel.dataset.phase = 'failed';
        this.noteEnd('failed');
        this.showStopped('Mission failed', view.fail);
        race?.reportAbort(this, view.fail);
      } else if (view.done) {
        const t = this.phase === 'running' ? now - this.startedAt + this.penaltyMs() : 0;
        if (this.phase === 'ready') { this.phase = 'running'; this.startedAt = now; }
        this.splits.push({ title: objective.title, step: objective, t, score: this.def.scoreMode ? this.def.score(this.state) : null });
        this.onObjectiveDone(objective.id);
        this.renderSplits();
        this.index++;
        this.hooks.actions?.notify(); // (a step's own buttons: the loader's chute, then the climb across)
        view = { ...view, target: null };
        if (this.index >= this.def.objectives.length) this.finish(now);
      }
    }
    this.render(ctx, view);
    for (const f of Object.values(this.features)) f.after?.(this, ctx, dt, cm, cs);
    race?.frame(this, ctx, dt, cm); // (the own vehicle to the others, their ghosts, the standings)
    this.syncOwnControls();
    this.animateProps(dt);
    this.group.updateMatrixWorld(true);
  }

  // A change of mode or a jump (teleport) stops the mission, unless the step allows the mode
  watchPlayer(cm, ent) {
    const mode = cm.activeMode;
    if (mode !== this.lastMode) {
      const allowed = this.def.objectives[this.index].allowModes || this.def.allowModes || [this.def.mode];
      if (!allowed.includes(mode)) return this.abort(modeSwitchText(mode));
      // on foot beside the car: the pedestrian steps out of the driver's door
      if (mode === 'person' && this.lastMode === 'car') {
        const car = cm.entities.car;
        const x = car.position.x + Math.cos(car.heading) * 2.4, z = car.position.z - Math.sin(car.heading) * 2.4;
        cm.teleportActiveTo(x, z, car.heading);
      }
      this.lastMode = mode;
      this.lastPos.copy(cm.getActiveEntity().position);
      return;
    }
    const jump = this.lastPos.distanceTo(ent.position);
    if (jump > 60) return this.abort('Teleport: the mission was aborted.');
    this.lastPos.copy(ent.position);
  }

  // A feature's own controls (a bar, a dartboard, a cockpit: ownControls(run), js/missions-manager.js): the game's key
  // hints and the touch joystick go away meanwhile (css/style.css, body.mission-own-controls); set on a change only
  syncOwnControls(on = !this.disposed && ownsControls(this.phase, this.features, this)) {
    if (on === !!this.ownControls) return;
    this.ownControls = on;
    globalThis.document?.body?.classList.toggle(OWN_CONTROLS_CLASS, on);
    // the key bar: the mission's own keys alone (run.hints, run.actions), or nothing of the game's walking and driving
    this._ownLayer?.();
    this._ownLayer = on ? this.hooks.actions?.layer(`mission:${this.def.id}:own`, [], { replace: true, rank: 9 }) : null;
    this.hooks.actions?.notify();
  }

  abort(reason) {
    this.phase = 'aborted';
    this.ui.panel.dataset.phase = 'aborted';
    this.syncOwnControls(false);
    this.noteEnd('aborted');
    this.showStopped('Mission aborted', reason);
    this.hooks.race?.reportAbort(this, reason);
  }

  finish(now) {
    this.phase = 'done';
    this.ui.panel.dataset.phase = 'done';
    const total = now - this.startedAt + this.penaltyMs();
    this.elapsed = total;
    let rec;
    const score = this.def.scoreMode ? this.def.score(this.state) : null;
    if (this.def.scoreMode) {
      // (judged by points: the best score is kept with the progress, not with the best times)
      const prev = bestScoreOf(this.hooks.progress?.entry(this.def.id), this.def);
      const previous = Number.isFinite(prev) ? prev : null;
      rec = { best: previous === null ? score : Math.max(previous, score), previous, improved: previous === null || score > previous };
    } else rec = recordBestTime(globalThis.localStorage, this.bestKey, total);
    const { best, previous, improved } = rec;
    // (a licence's exam passed: kept with the progress before the run's record syncs it)
    const lic = this.def.licence;
    const licence = lic && this.hooks.progress?.grantLicence && lic.passed(this.state) ? this.hooks.progress.grantLicence(lic.id) : null;
    const award = this.hooks.progress ? this.hooks.progress.record(this.def, total, Date.now(), score) : null;
    // (the run's pay into the wallet: by this run's medal, once per game day, js/economy.js)
    const pay = award && this.hooks.wallet ? this.hooks.wallet.credit(this.def, award.medal, gameClock.day) : null;
    // (the standing income it brings from now on, and what it brought before this run)
    const salary = award && payOf(this.def) ? { now: salaryFor(this.def, award.bestMedal), before: award.firstClear ? 0 : salaryFor(this.def, award.previousMedal) } : null;
    this.result = { total, score, best, previous, improved, award, licence, pay, salary };
    this.noteEnd('finished', award?.medal ?? null);
    this.submitRanking(total, score);
    this.renderBest();
    this.marker.visible = false;
    for (const r of Object.values(this.rings)) r.visible = false;
    this.showEnd();
    this.hooks.race?.reportFinish(this); // (the standings and the race's buttons into the dialog)
  }

  render(ctx, view) {
    const u = this.ui;
    u.clock.textContent = formatTime(this.elapsed);
    u.clock.classList.toggle('is-running', this.phase === 'running');
    const n = Math.min(this.index + 1, this.def.objectives.length);
    u.stepN.textContent = `${n}/${this.def.objectives.length}`;
    const objective = this.def.objectives[Math.min(this.index, this.def.objectives.length - 1)];
    u.stepTitle.textContent = this.phase === 'done' ? 'Mission complete' : stepTitle(objective);
    if (view) {
      if (u.text.textContent !== translateUI(view.text || '')) setLocalizedText(u.text, view.text || '');
      u.bar.hidden = view.progress == null;
      if (view.progress != null) u.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, view.progress))})`;
      const hint = view.hint || (this.phase === 'ready' ? (this.hooks.race ? 'Ready: the countdown starts the clock' : 'Ready: the clock starts with your first input') : '');
      if (u.hint.textContent !== translateUI(hint || '')) setLocalizedText(u.hint, hint || '');
      u.hint.hidden = !hint;
      this.placeTarget(view.target, ctx);
    } else if (this.phase === 'loading') {
      u.text.textContent = 'Loading the surroundings …';
      u.bar.hidden = true;
      u.nav.hidden = true;
      u.hint.textContent = 'The stopwatch will be ready in a moment';
      u.hint.hidden = false;
    } else if (this.phase === 'intro') {
      u.text.textContent = 'Press Enter or the button to start';
      u.bar.hidden = true;
      u.hint.hidden = true;
      u.nav.hidden = true;
      const first = this.def.objectives[0].check(ctx, this.def.createState());
      this.placeTarget(first.target, ctx, true);
    } else {
      u.nav.hidden = true;
      u.bar.hidden = true;
      u.hint.hidden = true;
    }
  }

  // The marker in the world and the arrow in the HUD
  placeTarget(target, ctx, quiet = false) {
    const u = this.ui;
    if (!target) {
      this.marker.visible = false;
      for (const r of Object.values(this.rings)) r.visible = false;
      u.nav.hidden = true;
      return;
    }
    const y = surfaceHeight(target.x, target.z);
    this.marker.visible = true;
    this.marker.position.set(target.x, y, target.z);
    // (the rings follow the ground: re-laid only when the target moves or changes size)
    const at = `${target.x}|${target.z}|${target.r}|${y}`;
    const relay = this._targetAt !== at;
    this._targetAt = at;
    if (relay) drapeRing(this.marker.userData.ring, target.x, y, target.z);
    this.marker.userData.colour.value.set(target.style === 'hazard' ? 0xffc21a : target.style === 'pad' ? 0xffffff : 0x3fd6ff);
    for (const [style, ring] of Object.entries(this.rings)) {
      const on = !!target.r && (target.style || 'plain') === style;
      ring.visible = on;
      if (on) { ring.position.set(target.x, y, target.z); ring.scale.set(target.r, 1, target.r); if (relay || ring.userData.at !== at) { drapeRing(ring, target.x, y, target.z, target.r, 0.25); ring.userData.at = at; } }
    }
    const d = Math.hypot(target.x - ctx.x, target.z - ctx.z);
    const rel = relativeBearing(ctx.x, ctx.z, ctx.heading, target.x, target.z);
    u.nav.hidden = quiet;
    u.arrow.style.transform = `rotate(${(-rel * 180) / Math.PI}deg)`;
    const dy = y - ctx.y;
    u.dist.textContent = formatDistance(d) + (this.def.mode === 'helicopter' && Math.abs(dy) > 15 ? ` · ${dy > 0 ? '↑' : '↓'} ${Math.round(Math.abs(dy))} m` : '');
  }

  animateProps(dt) {
    this.waveT = (this.waveT || 0) + dt;
    for (const { obj } of this.props) {
      const arm = obj.userData?.wave;
      if (arm && obj.visible) arm.rotation.z = -2.6 + Math.sin(this.waveT * 5.5) * 0.45;
    }
  }
}

// =====================================================================================================================
// Features: the runtime extras a mission can ask for (def.features)
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion();

const FEATURES = {
  // The avalanche launcher (lawinen-sprengen): aim with the camera, fire with Space / Enter / F, a click or the touch
  // button; the shell flies ballistically with a smoke trail and comes down on the slope
  shooter: {
  // (js/missions.js hides the game's own controls while this is true: the whole run: the launcher is aimed by dragging and fired with Space, nobody walks)
  ownControls: (run) => true,
    setup(run) {
      run.shooter = { shots: 0, hits: 0, misses: 0, ammo: run.def.ammo, shell: null, lastShot: -1e9, firedOnce: false, zoneIndex: 0 };
      run.launcher = createLauncher();
      run.shellMesh = createShell();
      run.aimMarker = createAimMarker();
      run.group.add(run.launcher, run.shellMesh, run.aimMarker);
      // (room for the blast, the fracture line and the avalanche's core and powder cloud: ~600 at once on a desktop)
      run.particles = new ParticleBatch(run.scene, { max: QUALITY.mobile ? 450 : 1000 });
      run.storage(run.particles.mesh);
      run.shake = new CameraShake();
      // HUD: the crosshair with the elevation, the fire button on touch screens
      const cross = el('div', 'mission-crosshair');
      cross.append(el('span', 'mission-crosshair-ring'), el('span', 'mission-crosshair-dot'));
      const info = el('div', 'mission-aim-info');
      cross.append(info);
      run.ui.crosshair = cross;
      run.ui.aimInfo = info;
      document.body.append(cross);
      // the fire button on touch screens and the gamepad, the key bar (js/actions.js); Space would make the pedestrian
      // jump: the jump button goes
      run.button('up', null);
      run.actions([
        { id: 'fire', primary: true, label: 'Fire', icon: 'i-fire', keys: ['Space'], keyboard: false, pad: 'a', run: () => FEATURES.shooter.fire(run) },
        { kind: 'hint', kbd: ['Drag'], label: 'Aim' }
      ]);
      // a click (not a drag) on the view fires too
      let down = null;
      const canvas = run.hooks.cameraSystem.camera && document.getElementById('canvas-container');
      run.listen(canvas, 'pointerdown', (e) => { if (e.pointerType !== 'touch' && e.button === 0) down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
      run.listen(canvas, 'pointerup', (e) => {
        if (!down) return;
        const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
        if (moved < 6 && performance.now() - down.t < 300) FEATURES.shooter.fire(run);
        down = null;
      });
    },
    // (the tube, the shell and the aim ring go with the run's group; the particles live in the scene itself)
    teardown(run) {
      run.particles.dispose();
      const cs = run.hooks.cameraSystem;
      cs.orbitYawOffset = 0;
      cs.orbitPitchOffset = 0.09; // (js/cameras.js: the chase camera's own)
      run.lastAim = null;
    },
    reset(run) {
      const cs = run.hooks.cameraSystem;
      cs.orbitYawOffset = 0;
      cs.orbitPitchOffset = 0.68 - (26 - 5) / 45; // 26° up the slope to start with
      Object.assign(run.shooter, { shots: 0, hits: 0, misses: 0, ammo: run.def.ammo, shell: null, lastShot: -1e9, firedOnce: false });
      run.shellMesh.visible = false;
      run.particles.clear();
      run.shake.clear();
    },
    key(run, e) {
      if (e.code === 'Space' || e.code === 'KeyF' || (e.code === 'Enter' && run.phase !== 'intro')) {
        // (Space would make the pedestrian jump: the controllers never see it during this mission)
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) FEATURES.shooter.fire(run);
      }
    },
    // The aim: the direction of the drag-orbit (yaw) and its pitch as the elevation (drag up: aim higher), 5-50°
    aim(run, ctx) {
      const cs = run.hooks.cameraSystem;
      const yaw = ctx.heading + (cs.orbitYawOffset || 0);
      const elev = (5 + (0.68 - (cs.orbitPitchOffset ?? 0.09)) * 45) * Math.PI / 180;
      const muzzle = { x: ctx.x + Math.cos(yaw) * 0.3 + Math.sin(yaw) * 0.35, y: ctx.y + 1.45, z: ctx.z - Math.sin(yaw) * 0.3 + Math.cos(yaw) * 0.35 };
      const c = Math.cos(elev);
      return { muzzle, dir: { x: Math.sin(yaw) * c, y: Math.sin(elev), z: Math.cos(yaw) * c }, yaw, elev };
    },
    // Over the shoulder, along the line of the tube: the crosshair in the middle of the screen is the launch line; the
    // blasts' pressure waves shake it when they arrive
    after(run, ctx, dt) {
      // (the particles run on after the finish: the last avalanche rolls out under the dialog)
      run.particles.update(dt, ctx.camera);
      const aim = run.lastAim;
      if (!aim || ctx.mode !== 'person' || run.phase === 'intro') return;
      const cam = ctx.camera, d = aim.dir, h = Math.hypot(d.x, d.z) || 1;
      cam.position.set(aim.muzzle.x - (d.x / h) * 4.2 - (d.z / h) * 0.9, aim.muzzle.y + 0.55 - d.y * 1.5, aim.muzzle.z - (d.z / h) * 4.2 + (d.x / h) * 0.9);
      cam.lookAt(aim.muzzle.x + d.x * 300, aim.muzzle.y + d.y * 300, aim.muzzle.z + d.z * 300);
      cam.updateMatrixWorld();
      run.shake.apply(cam, dt);
    },
    fire(run) {
      if (run.phase === 'intro' || run.phase === 'done' || run.phase === 'failed' || run.phase === 'aborted') return;
      const s = run.shooter, now = performance.now();
      if (s.shell || s.ammo <= 0 || now - s.lastShot < LAUNCHER.reloadS * 1000 || !run.lastAim) return;
      const { muzzle, dir } = run.lastAim;
      s.shell = { x: muzzle.x, y: muzzle.y, z: muzzle.z, vx: dir.x * LAUNCHER.speed, vy: dir.y * LAUNCHER.speed, vz: dir.z * LAUNCHER.speed, t: 0 };
      s.ammo--; s.shots++; s.lastShot = now; s.firedOnce = true;
      run.shellMesh.visible = true;
      run.audio.thump();
      run.ui.fire?.classList.add('is-reloading');
    },
    update(run, ctx, dt) {
      const s = run.shooter;
      const aim = run.lastAim = FEATURES.shooter.aim(run, ctx);
      // the launcher on the shoulder, pointing along the aim
      run.launcher.position.set(aim.muzzle.x, aim.muzzle.y - 0.08, aim.muzzle.z);
      run.launcher.lookAt(aim.muzzle.x + aim.dir.x, aim.muzzle.y - 0.08 + aim.dir.y, aim.muzzle.z + aim.dir.z);
      run.launcher.visible = ctx.mode === 'person';
      // the predicted impact
      const predicted = simulateShot(aim.muzzle, { x: aim.dir.x * LAUNCHER.speed, y: aim.dir.y * LAUNCHER.speed, z: aim.dir.z * LAUNCHER.speed }, groundHeight, { dt: 0.08 });
      run.lastPredicted = predicted;
      run.aimMarker.visible = !!predicted && run.phase !== 'intro';
      if (predicted) { run.aimMarker.position.set(predicted.x, predicted.y + 0.3, predicted.z); const sc = Math.max(1, Math.hypot(predicted.x - ctx.x, predicted.z - ctx.z) / 120); run.aimMarker.scale.set(sc, 1, sc); }
      const zone = run.def.zones[Math.min(s.hits, run.def.zones.length - 1)];
      const elev = Math.asin(Math.max(-1, Math.min(1, aim.dir.y))) * 180 / Math.PI;
      const off = predicted ? Math.hypot(predicted.x - zone.x, predicted.z - zone.z) : null;
      const reload = Math.max(0, LAUNCHER.reloadS - (performance.now() - s.lastShot) / 1000);
      const info = `Elevation ${elev.toFixed(1)}°${predicted ? ` · impact ${formatDistance(Math.hypot(predicted.x - ctx.x, predicted.z - ctx.z))}` : ''}${off != null ? (off <= zone.r ? ' · in the zone' : ` · ${Math.round(off)} m off the zone`) : ''}${s.shell ? ' · in flight' : reload > 0 ? ` · reloading ${reload.toFixed(1)} s` : ''} · ${s.ammo} ${s.ammo === 1 ? 'round' : 'rounds'}`;
      if (run.ui.aimInfo.textContent !== translateUI(info)) setLocalizedText(run.ui.aimInfo, info);
      run.ui.aimInfo.classList.toggle('is-on-target', off != null && off <= zone.r);
      if (reload <= 0) run.ui.fire?.classList.remove('is-reloading');
      // the shell in flight
      const sh = s.shell;
      if (sh) {
        const steps = 4, h = dt / steps;
        for (let k = 0; k < steps && s.shell; k++) {
          const nx = sh.x + sh.vx * h, ny = sh.y + sh.vy * h - 4.905 * h * h, nz = sh.z + sh.vz * h;
          sh.vy -= 9.81 * h;
          sh.t += h;
          if (k % 2 === 0) run.particles.trail(nx, ny, nz);
          const ground = groundHeight(nx, nz);
          if (ny <= ground || sh.t > 40) {
            FEATURES.shooter.impact(run, nx, ground, nz, ctx);
            s.shell = null;
            run.shellMesh.visible = false;
          } else { sh.x = nx; sh.y = ny; sh.z = nz; }
        }
        if (s.shell) run.shellMesh.position.set(sh.x, sh.y, sh.z);
      }
    },
    // The shell goes off: the flash at once, the bang and the jolt of its pressure wave as late as the sound takes to
    // come across; in the zone the slab breaks at its crown and runs down the fall line for several seconds, with
    // the roar of the snow and a long, low tremor
    impact(run, x, y, z, ctx) {
      const s = run.shooter, d = Math.hypot(x - ctx.x, y - ctx.y, z - ctx.z);
      run.particles.blast(x, y, z, { scale: 1.15 });
      run.audio.boom(d, 1);
      run.shake.kick(CameraShake.strengthAt(d), { delay: d / 340, seconds: 0.9 });
      const zone = run.def.zones[s.hits];
      if (zone && inZone(zone, x, z)) {
        s.hits++;
        run.particles.avalanche(x, z, { count: Math.round(440 * FX_SHARE), seconds: 6.5, spread: zone.r + 6, run: 340, width: zone.r * 2 + 18, crack: true });
        run.audio.rumble(d, { seconds: 8, delay: 0.5 });
        run.shake.kick(CameraShake.strengthAt(d, 0.3), { delay: d / 340 + 0.8, seconds: 5 });
      } else s.misses++;
    }
  },

  // The player's car wears the Kantonspolizei estate (toeff-unfall-polizei): the VW T3 hidden, the patrol car on the
  // same physics; K toggles the blue light and the siren
  policeCar: {
    setup(run) {
      run.police = run.storage(createPoliceCar());
      setLightbar(run.police.userData.lightbar, false);
      run.group.add(run.police);
      run.blueLight = false;
      run.hooks.controllerManager.entities.car.mesh.visible = false;
      // K as an action of the register (js/actions.js): the touch button, the gamepad, the key bar; the key itself
      // stays with key() below
      run.actions([
        { id: 'blue', kind: 'toggle', label: 'Blue light', icon: 'i-beacon', keys: ['KeyK'], keyboard: false, pad: 'right', state: () => !!run.blueLight, run: () => FEATURES.policeCar.key(run, { code: 'KeyK', repeat: false }) }
      ]);
    },
    reset(run) { run.blueLight = false; setLightbar(run.police.userData.lightbar, false); run.audio.siren(false); },
    // the VW T3 back (the patrol car goes with the run's group)
    teardown(run) { run.audio.siren(false); run.hooks.controllerManager.entities.car.mesh.visible = true; },
    key(run, e) {
      if (e.code === 'KeyK' && !e.repeat && run.phase !== 'intro') {
        run.blueLight = !run.blueLight;
        setLightbar(run.police.userData.lightbar, run.blueLight);
        run.audio.siren(run.blueLight);
      }
    },
    update(run, ctx, dt, cm) {
      const car = cm.entities.car;
      run.police.position.copy(car.tip?.a ? car.mesh.position : car.position);
      if (car.chassisPivot) run.police.position.y += car.chassisPivot.position.y;
      run.police.rotation.set(car.chassisPivot?.rotation.x || 0, car.heading, (car.chassisPivot?.rotation.z || 0) + (car.tip?.a || 0), 'YXZ');
      const spin = (car.speed || 0) * dt / 0.35;
      for (const w of run.police.userData.wheels) w.rotation.x += spin;
      if (ctx.mode !== 'car') run.audio.siren(false);
      else if (run.blueLight) run.audio.siren(true);
    }
  },

  // A Rega H145 flown by script (toeff-unfall-polizei): once the cones stand it comes up the valley, lands beside the
  // road, takes the patient and leaves
  regaScript: {
    setup(run) {
      run.regaMesh = createScriptedRega();
      run.group.add(run.regaMesh);
      run.rega = { phase: 'none', t: 0 };
    },
    reset(run) { run.rega.phase = 'none'; run.rega.t = 0; run.regaMesh.visible = false; },
    teardown(run) { run.regaMesh.visible = false; run.rega.phase = 'gone'; }, // (its meshes go with the run's group)
    update(run, ctx, dt) {
      const r = run.rega, m = run.regaMesh, lz = run.def.landing;
      const objective = run.def.objectives[run.index];
      if (r.phase === 'none' && objective?.id === 'rega') {
        r.phase = 'inbound';
        const dx = SPITAL_PAD.x - lz.x, dz = SPITAL_PAD.z - lz.z, L = Math.hypot(dx, dz);
        m.position.set(lz.x + (dx / L) * 1400, groundHeight(lz.x, lz.z) + 160, lz.z + (dz / L) * 1400);
        m.visible = true;
        r.speed = 0;
      }
      if (r.phase === 'none' || r.phase === 'gone') return;
      r.t += dt;
      const groundY = groundHeight(lz.x, lz.z);
      m.userData.rotor.rotation.y += dt * 28;
      m.userData.tail.rotation.x += dt * 60;
      if (r.phase === 'inbound') {
        const dx = lz.x - m.position.x, dz = lz.z - m.position.z, d = Math.hypot(dx, dz);
        const targetY = groundY + (d > 1.5 ? Math.min(60, 1.2 + d * 0.3) : 1.2);
        const v = Math.min(40, 4 + d * 0.12);
        if (d > 1.5) { m.position.x += (dx / d) * v * dt; m.position.z += (dz / d) * v * dt; m.rotation.y = Math.atan2(dx, dz); }
        m.position.y += (targetY - m.position.y) * Math.min(1, dt * 1.2);
        m.rotation.x = Math.min(0.2, v / 200);
        if (d <= 1.5 && m.position.y - groundY < 1.5) { m.position.y = groundY + 1.2; r.phase = 'landed'; r.t = 0; m.rotation.x = 0; }
      } else if (r.phase === 'landed') {
        if (r.t > 12) { r.phase = 'departing'; r.t = 0; run.onObjectiveDone('rega'); }
      } else if (r.phase === 'departing') {
        const dx = SPITAL_PAD.x - lz.x, dz = SPITAL_PAD.z - lz.z, L = Math.hypot(dx, dz);
        const climb = Math.min(1, r.t / 4);
        m.position.y += (6 + 10 * climb) * dt;
        if (r.t > 2.5) { m.position.x += (dx / L) * 30 * climb * dt; m.position.z += (dz / L) * 30 * climb * dt; m.rotation.y = Math.atan2(dx, dz); m.rotation.x = 0.15 * climb; }
        if (r.t > 10) r.phase = 'gone';
      }
      m.updateMatrixWorld(true);
    }
  },

  // (the parked patrol car's traffic body is registered by buildProps: nothing per frame)
  trafficBlock: { setup() {} }
};
// skis, board, mtb (js/missions-snow.js)
Object.assign(FEATURES, SNOW_FEATURES);
// skates, speedTrack, hockey, curling (js/missions-ice.js)
Object.assign(FEATURES, ICE_FEATURES);
// the BOX's headbang contest, the Carjöl lift, the RhB driver (js/missions-fun.js)
Object.assign(FEATURES, FUN_FEATURES);
// golf at the Golf Club Davos (js/missions-golf.js)
Object.assign(FEATURES, GOLF_FEATURES);
// the horn sledge (js/missions-sledge.js)
Object.assign(FEATURES, SLEDGE_FEATURES);
// the Silberberg mine (js/missions-mine.js)
Object.assign(FEATURES, MINE_FEATURES);
// the eight missions at real places: beer run, Gipfeli, raclette, ibex, squirrels, tennis, slide, Kirchner (js/missions-local.js)
Object.assign(FEATURES, LOCAL_FEATURES);
// the snow shovel, the work vehicles, the lawn, the refuse round, the Alpenrosen, the mushrooms (js/missions-work.js)
Object.assign(FEATURES, WORK_FEATURES);
// Davos Nordic's skis and race, minigolf, darts, the skate bowl (js/missions-sport.js)
Object.assign(FEATURES, SPORT_FEATURES);
// the T-bar at the Hauptertäli, the waxing bench at Hofmänner, the marshal on the Jakobshorn car park (js/missions-resort.js)
Object.assign(FEATURES, RESORT_FEATURES);
// (js/missions-gastro.js: Flämmli in the Rot Liechtli, Pizza Heaven)
Object.assign(FEATURES, GASTRO_FEATURES);
// the rope park in the Färich, pond hockey on the Seehof Seeli (js/missions-outdoor.js)
Object.assign(FEATURES, OUTDOOR_FEATURES);
Object.assign(FEATURES, HIKE_FEATURES); // the waymarks of the hikes, the Schwarzhorn's moving dawn (js/missions-hike.js)
Object.assign(FEATURES, BARS_FEATURES);
Object.assign(FEATURES, QUIZ_FEATURES); // Gigi's guessing round at the umbrella bar (js/missions-quiz.js)
// (js/missions-expert.js: the eye test at Meerkämper Optik, the snow profile for the SLF)
Object.assign(FEATURES, EXPERT_FEATURES);
// (js/missions-wef.js: the motorcade and the march of the WEF week)
Object.assign(FEATURES, WEF_FEATURES);
// (js/missions-rural.js: the quad course from Heldstab, the green-waste round's extras on js/missions-work.js garbageRound)
Object.assign(FEATURES, RURAL_FEATURES);
// (js/missions-care.js: snowshoes on the Junkerboden, the plaster room of the Spital)
Object.assign(FEATURES, CARE_FEATURES);
Object.assign(FEATURES, RINK_FEATURES); // fresh ice on the Seehofseeli (js/missions-rink.js)
Object.assign(FEATURES, SPLITBOARD_FEATURES); // the splitboard tour on the Chörbschhorn (js/missions-splitboard.js)
Object.assign(FEATURES, PFADI_FEATURES); // Pfadi Davos: a Spatz and a campfire in the Mattawald (js/missions-pfadi.js)
Object.assign(FEATURES, RADAR_FEATURES); // the police speed check with the radar (js/missions-radar.js)
Object.assign(FEATURES, WINTERROAD_FEATURES); // winter driving: summer tyres from Tschuggen to the Flüelapass, chains from Islen via Clavadel to Frauenkirch (js/missions-winterroad.js)
Object.assign(FEATURES, PLOUGH_FEATURES); // the snow plough clears the road over the Wolfgang (js/missions-plough.js)
Object.assign(FEATURES, SNOWFARM_FEATURES); // Snowfarming: the old snow spread on the Loipe with a lorry, then groomed with the snowcat (js/missions-snowfarm.js)
Object.assign(FEATURES, PARAGLIDE_FEATURES); // the paraglider flight from the Rinerhorn (js/missions-paraglide.js)
Object.assign(FEATURES, PHARMACY_FEATURES); // the medicine round by cargo bike from the Amavita Apotheke Flüela (js/missions-pharmacy.js)
Object.assign(FEATURES, POST_FEATURES); // the postman empties the post boxes from Davos Dorf to Platz in the yellow van (js/missions-post.js)
Object.assign(FEATURES, JETPACK_FEATURES); // the jetpack demo from the Kongress to the Schatzalp (js/missions-jetpack.js)
Object.assign(FEATURES, VICTORIA_FEATURES); // a shift at the Turmhotel Victoria (js/missions-victoria.js)
Object.assign(FEATURES, HELIBLAST_FEATURES); // hand charges thrown from the helicopter onto the avalanche slopes (js/missions-heliblast.js)
Object.assign(FEATURES, ZAMBONI_FEATURES); // the ice resurfacer in the Eisstadion's second intermission (js/missions-zamboni.js)
Object.assign(FEATURES, SAMD_FEATURES); // the long break on the SAMD's roof: the gobs, the yard, the parapet (js/missions-samd.js)
Object.assign(FEATURES, PARSENN_FEATURES); // the machinist's cab on the Parsennbahn (js/missions-parsenn.js)
Object.assign(FEATURES, SOS_FEATURES); // the piste rescue on the Jakobshorn: the rescue sledge behind the skier (js/missions-sos.js)
Object.assign(FEATURES, AMBULANCE_FEATURES); // the Spital's ambulance: the blue light, the patient, the stretcher (js/missions-ambulance.js)
Object.assign(FEATURES, FONDUE_FEATURES); // the Drupal Mountain Camp's Fondue Night (js/missions-fondue.js)
