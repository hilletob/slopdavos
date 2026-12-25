import { el } from './dom.js';
import { setLocalizedText } from './i18n.js';
import { dialogHead } from './missions.js';
import {
  CHAPTERS, ENDING, STORY_NAME, createStoryStore, chapterNumberText, storyNowText, chapterDoneText, nextChapterText,
  storyOverText, progressText, goThereText, storyIntroText, openStoryText
} from './story.js';

// js/story-world.js
// «Hochsaison» in the game (js/story.js has the chapters and their goals): the story's pane in the missions' list
// (the chapters told so far, the one that is on with its goal and how far it is, the ones to come by their titles), a
// note as a session begins and one when a chapter is done, and the ending in a dialog of its own. It reads the money,
// the missions and the homes a few times a second and starts nothing itself: no mode, no lock.

const CHECK_FRAMES = 45; // frames between two looks at the snapshot
const HELLO_AFTER = 7; // s into the session before the story says where it stands

export function buildStory({ missions, wallet, homebase, say = null, teleport = null }) {
  const store = createStoryStore(globalThis.localStorage);
  const homes = homebase.store, top = CHAPTERS[CHAPTERS.length - 1].place;
  const snapshot = () => ({
    earned: wallet.earned, francs: wallet.francs, salary: missions.dailyIncome?.().francs || 0, jobs: missions.paidDone?.() || 0,
    homes: homes.homes().length, owned: homes.owned().length, top: homes.owns(top.id), wefRent: homes.rent
  });
  const busy = () => !!missions.run || !!missions.listOpen || !!document.querySelector('dialog[open]');

  // --- The pane in the missions' list ------------------------------------------------------------------------------------
  const text = (tag, cls, value) => { const n = el(tag, cls); setLocalizedText(n, value); return n; };
  function pane() {
    const s = snapshot(), box = el('div', 'story-pane');
    const head = el('div', 'story-head');
    head.append(el('strong', 'story-name', STORY_NAME), text('span', 'story-count', store.over ? ENDING.title() : chapterNumberText(store.done)));
    box.append(head, text('p', 'mission-dialog-note', storyIntroText()));
    const list = el('ol', 'story-chapters');
    CHAPTERS.forEach((chapter, i) => {
      const state = i < store.done ? 'done' : i === store.done ? 'now' : 'ahead';
      const li = el('li', 'story-chapter');
      li.dataset.state = state;
      const title = el('div', 'story-title');
      title.append(el('span', 'story-mark', state === 'done' ? '✓' : String(i + 1)), text('strong', null, chapter.title()));
      li.append(title);
      if (state !== 'ahead') li.append(text('p', 'story-tale', chapter.tale()));
      if (state === 'now') {
        li.append(text('p', 'story-goal', chapter.goal()));
        const p = chapter.progress?.(s);
        if (p) {
          const bar = el('div', 'story-bar'), fill = el('span');
          fill.style.width = `${Math.round((100 * p[0]) / p[1])}%`;
          bar.append(fill);
          li.append(bar, text('p', 'story-progress', progressText(chapter, s)));
        }
        li.append(text('p', 'story-hint', chapter.hint()));
        if (chapter.place && teleport) {
          const go = text('button', 'mission-btn mission-btn-secondary', goThereText());
          go.type = 'button';
          go.addEventListener('click', () => { const d = chapter.place.door; missions.stop?.(); teleport(d.x, d.z, d.yaw); });
          li.append(go);
        }
      }
      list.append(li);
    });
    box.append(list);
    if (store.over) {
      const end = el('div', 'story-chapter story-ending');
      end.dataset.state = 'done';
      end.append(text('strong', null, ENDING.title()), text('p', 'story-tale', ENDING.tale()));
      box.append(end);
    }
    return box;
  }
  missions.storyPane = pane;

  // --- The ending: a dialog of its own, once ---------------------------------------------------------------------------
  let endDialog = null;
  function showEnding() {
    if (!store.end()) return;
    endDialog = el('dialog', 'panel mission-dialog story-dialog');
    const close = () => endDialog.close();
    const read = text('button', 'mission-btn', openStoryText());
    read.type = 'button';
    read.addEventListener('click', () => { close(); missions.showList?.(null, { tab: 'story' }); });
    const actions = el('div', 'home-actions');
    actions.append(read);
    endDialog.append(dialogHead(STORY_NAME, ENDING.title(), close), text('p', 'mission-dialog-text', ENDING.tale()), actions);
    endDialog.addEventListener('click', (e) => { if (e.target === endDialog) close(); });
    endDialog.addEventListener('close', () => { endDialog.remove(); endDialog = null; });
    document.body.append(endDialog);
    endDialog.showModal();
  }

  // --- Every frame: a look now and then, the notes when the game has room for them ----------------------------------------
  let frame = 0, time = 0, hello = false, pending = null; // pending: the last chapter done, still to be said
  function update(dt) {
    time += dt;
    if (++frame % CHECK_FRAMES === 0) {
      const completed = store.check(snapshot());
      if (completed.length) { pending = completed[completed.length - 1]; hello = true; }
    }
    if (busy()) return;
    if (pending) {
      const next = store.chapter;
      say?.(chapterDoneText(pending), next ? nextChapterText(next) : storyOverText(), 7000);
      pending = null;
    } else if (!hello && time > HELLO_AFTER) {
      // (where the story stands, once a session: the goal to pick up again)
      hello = true;
      const now = store.chapter;
      if (now) say?.(storyNowText(now), now.goal(), 8000);
    }
    if (store.over && !store.ended && !pending) showEnding();
  }

  return {
    update, store, pane, snapshot,
    /** The ending's dialog is open (js/main.js keeps the game's keys quiet meanwhile) */
    get dialogOpen() { return !!endDialog?.open; }
  };
}
