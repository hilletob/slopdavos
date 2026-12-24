import { msg } from './messages.js';
import { KEYS } from './storage-keys.js';
import { francsText } from './economy.js';
import { BASES, baseName } from './homebase.js';

// js/story.js
// «Hochsaison»: the story that runs through the open world's money. New in town with a rucksack and a friend's old
// VW T3 somewhere in the traffic, then a rented room, work, a home of one's own, the WEF let out for the first time, and at the end the
// penthouse by the Kongresszentrum. No three.js and no DOM in here (tests/story.test.mjs drives it);
// js/story-world.js shows it.
//
// The story is a thread, not a mode: it asks nothing to be started and locks nothing. Each chapter has a goal that is
// reached by playing the valley as ever (CHAPTERS[i].done reads a snapshot of the money, the missions and the homes),
// in whatever order and after however long a detour. The chapters are told in their order: the furthest one reached
// is kept (STORY_KEY, with the world in the cloud save), so a room lost or money spent never takes the story back,
// and what a returning player has already done counts the moment its chapter comes up.
//
// The snapshot: { earned (all francs that ever came in), francs, salary (the standing income a game hour), jobs (paid
// missions completed), homes (the player's, rented ones too), owned (bought ones), top (the dearest is bought),
// wefRent (the tenants' rent ever) }
//
// Kept: { v: 1, done (chapters completed, 0..CHAPTERS.length), ended (the ending was shown) }

export const STORY_KEY = KEYS.story;
export const STORY_VERSION = 1;
export const STORY_NAME = 'Hochsaison';

const ROOM = BASES[0], FIRST = BASES[1], TOP = BASES[BASES.length - 1];
export const FIRST_FRANCS = ROOM.rent.moveIn;
export const JOBS_GOAL = 5, SALARY_GOAL = 60, HOMES_GOAL = 3;

const upTo = (have, need) => [Math.max(0, Math.min(have, need)), need];

/**
 * The chapters in their order: { id, title, tale (what happens as it begins), goal (what to reach), hint (how),
 * done(s), progress(s) → [have, need] | null, place (a home of js/homebase.js whose door the chapter leads to) | null };
 * the texts are functions giving them in English with their German (js/messages.js).
 */
export const CHAPTERS = [
  {
    id: 'ankunft',
    title: () => msg('New in town', 'Neu in der Stadt'),
    tale: () => msg(
      'The train from Landquart goes no further, and you stand at Bahnhof Davos Platz with a rucksack. A message from Gian: «In Canada until spring. I lent my old VW bus to half the valley, it is about somewhere. If you see it, take it, but warm it up first.»',
      'Der Zug aus Landquart fährt nicht weiter, und du stehst mit einem Rucksack am Bahnhof Davos Platz. Eine Nachricht von Gian: «Bin bis im Frühling in Kanada. Mein alter VW-Bus ist im halben Tal ausgeliehen und kurvt irgendwo herum. Wenn du ihn siehst, nimm ihn, aber fahr ihn warm.»'
    ),
    goal: () => msg('Earn your first {fr}', 'Verdiene deine ersten {fr}', { fr: francsText(FIRST_FRANCS) }),
    hint: () => msg(
      'No car? Step into the road: the next one stops, and F puts you at the wheel. At the wheel of a taxi you earn at once: whoever waves at the roadside wants a lift. The line bus, the snow plough and every mission that pays bring money too.',
      'Kein Auto? Stell dich auf die Strasse: Das nächste hält, und mit F sitzt du am Steuer. Am Steuer eines Taxis verdienst du sofort: Wer am Strassenrand winkt, will mit. Auch der Linienbus, der Schneepflug und jede bezahlte Mission bringen Geld.'
    ),
    done: (s) => s.earned >= FIRST_FRANCS || s.homes > 0,
    progress: (s) => upTo(s.earned, FIRST_FRANCS),
    place: null
  },
  {
    id: 'zimmer',
    title: () => msg('A roof over your head', 'Ein Dach über dem Kopf'),
    tale: () => msg(
      'Nobody lasts a season out of a rucksack. In Frauenkirch Frau Buol lets a room, with a parking bay and a runabout that starts most of the time.',
      'Eine Saison aus dem Rucksack hält niemand durch. In Frauenkirch vermietet Frau Buol ein Zimmer, mit Parkplatz und einem Kleinwagen, der meistens anspringt.'
    ),
    goal: () => msg('Move into the {name|t}', 'Zieh ein: {name|t}', { name: baseName(ROOM) }),
    hint: () => msg(
      'Moving in costs {fr}, then {rent} for every game hour you are about. The door is on the Landwasserstrasse.',
      'Der Einzug kostet {fr}, danach {rent} für jede Spielstunde, die du unterwegs bist. Die Tür ist an der Landwasserstrasse.',
      { fr: francsText(ROOM.rent.moveIn), rent: francsText(ROOM.rent.perHour) }
    ),
    done: (s) => s.homes > 0,
    progress: null,
    place: ROOM
  },
  {
    id: 'arbeit',
    title: () => msg('Finding your feet', 'Fuss fassen'),
    tale: () => msg(
      'Nobody in Davos has just one job. The works yard, the pistes, a kitchen, the Spital: do a job properly once and they call you again, and from then on its pay comes in hour by hour.',
      'In Davos hat niemand nur eine Stelle. Werkhof, Piste, Küche, Spital: Wer eine Arbeit einmal sauber erledigt, wird wieder gerufen, und von da an kommt der Lohn Stunde für Stunde.'
    ),
    goal: () => msg('Complete {n} paid missions', 'Schliesse {n} bezahlte Missionen ab', { n: JOBS_GOAL }),
    hint: () => msg(
      'The missions\' list says for each what it pays and what it brings in for good.',
      'Die Missionsliste zeigt bei jeder Mission, was sie zahlt und was sie dauerhaft einbringt.'
    ),
    done: (s) => s.jobs >= JOBS_GOAL,
    progress: (s) => upTo(s.jobs, JOBS_GOAL),
    place: null
  },
  {
    id: 'saison',
    title: () => msg('The season is running', 'Die Saison läuft'),
    tale: () => msg(
      'Frau Buol is on first-name terms by now, and at the end of the week something is left in the account. Time to get better at it: a gold medal pays more than twice a bronze one.',
      'Frau Buol grüsst inzwischen mit dem Vornamen, und Ende Woche bleibt auf dem Konto etwas übrig. Zeit, besser zu werden: Eine Goldmedaille zahlt mehr als das Doppelte einer bronzenen.'
    ),
    goal: () => msg('Bring your regular income to {fr} a game hour', 'Bring dein regelmässiges Einkommen auf {fr} pro Spielstunde', { fr: francsText(SALARY_GOAL) }),
    hint: () => msg(
      'More missions completed, or better medals in those you have: both raise it.',
      'Mehr abgeschlossene Missionen oder bessere Medaillen in den bisherigen: Beides erhöht es.'
    ),
    done: (s) => s.salary >= SALARY_GOAL,
    progress: (s) => upTo(s.salary, SALARY_GOAL),
    place: null
  },
  {
    id: 'schluessel',
    title: () => msg('Four walls of your own', 'Eigene vier Wände'),
    tale: () => msg(
      'Rent is money that runs down the Landwasser. On the Talstrasse a studio is for sale: small, loud, but with your name on the bell.',
      'Miete ist Geld, das das Landwasser hinunterfliesst. An der Talstrasse steht ein Studio zum Verkauf: klein, laut, aber mit deinem Namen an der Klingel.'
    ),
    goal: () => msg('Buy your first home', 'Kaufe dein erstes Objekt'),
    hint: () => msg('{name|t}: {fr}.', '{name|t}: {fr}.', { name: baseName(FIRST), fr: francsText(FIRST.price) }),
    done: (s) => s.owned >= 1,
    progress: (s) => upTo(s.francs, FIRST.price),
    place: FIRST
  },
  {
    id: 'hochsaison',
    title: () => msg('High season', 'Hochsaison'),
    tale: () => msg(
      'For two days in winter half the world comes up the valley and pays any price for a bed. For people like you that used to mean moving out. This time you are the one with the key.',
      'Im Winter kommt für zwei Tage die halbe Welt ins Tal und zahlt für ein Bett jeden Preis. Für Leute wie dich hiess das früher: ausziehen. Diesmal hast du den Schlüssel.'
    ),
    goal: () => msg('Let a home of your own for the WEF and take in the first rent', 'Vermiete ein eigenes Objekt fürs WEF und nimm die erste Miete ein'),
    hint: () => msg(
      'Choose «Let it for the WEF» at its door. The rent comes in during the WEF by the game hour played; meanwhile you live elsewhere.',
      'Wähle an der Tür «Fürs WEF vermieten». Die Miete kommt während des WEF pro gespielter Spielstunde; solange wohnst du woanders.'
    ),
    done: (s) => s.wefRent > 0,
    progress: null,
    place: null
  },
  {
    id: 'aufstieg',
    title: () => msg('More keys on the ring', 'Mehr Schlüssel am Bund'),
    tale: () => msg(
      'Dorf, Platz, the Jakobshornbahn: with every key a better car stands at the door, and the next WEF pays more than the last.',
      'Dorf, Platz, Jakobshornbahn: Mit jedem Schlüssel steht ein besseres Auto vor der Tür, und das nächste WEF zahlt mehr als das letzte.'
    ),
    goal: () => msg('Own {n} homes', 'Besitze {n} Objekte', { n: HOMES_GOAL }),
    hint: () => msg('The homes for sale are the little white houses on the map.', 'Die Objekte zum Verkauf sind die weissen Häuschen auf der Karte.'),
    done: (s) => s.owned >= HOMES_GOAL,
    progress: (s) => upTo(s.owned, HOMES_GOAL),
    place: null
  },
  {
    id: 'oben',
    title: () => msg('At the top', 'Ganz oben'),
    tale: () => msg(
      'By the Kongresszentrum a penthouse comes up for sale. From up there the valley looks as it did on the day you got off the train with a rucksack, only that a piece of it is yours now.',
      'Beim Kongresszentrum wird ein Penthouse frei. Von dort oben sieht das Tal aus wie an dem Tag, als du mit einem Rucksack aus dem Zug gestiegen bist, nur gehört dir jetzt ein Stück davon.'
    ),
    goal: () => msg('Buy the {name|t}', 'Kaufe: {name|t}', { name: baseName(TOP) }),
    hint: () => msg('It costs {fr}.', 'Es kostet {fr}.', { fr: francsText(TOP.price) }),
    done: (s) => !!s.top,
    progress: (s) => upTo(s.francs, TOP.price),
    place: TOP
  }
];

/** The ending, once every chapter is done */
export const ENDING = {
  title: () => msg('Arrived', 'Angekommen'),
  tale: () => msg(
    'Gian is back from Canada. «Keep the bus, if you ever find it,» he says, «the valley has driven it longer than I have.» The valley is not yours, but you belong to it now: the roads stay open, the work never runs out, and in January half the world comes up again.',
    'Gian ist zurück aus Kanada. «Behalt den Bus, falls du ihn findest», sagt er, «das Tal hat ihn länger gefahren als ich.» Das Tal gehört dir nicht, aber du gehörst jetzt dazu: Die Strassen bleiben offen, die Arbeit geht nicht aus, und im Januar kommt wieder die halbe Welt.'
  )
};

// --- The state ----------------------------------------------------------------------------------------------------------
export const emptyStory = () => ({ v: STORY_VERSION, done: 0, ended: false });

/** A kept state tidied (another version, garbage: the beginning) */
export function cleanStory(raw) {
  const story = emptyStory();
  if (!raw || typeof raw !== 'object' || raw.v !== STORY_VERSION) return story;
  if (Number.isInteger(raw.done) && raw.done > 0) story.done = Math.min(CHAPTERS.length, raw.done);
  story.ended = raw.ended === true && story.done === CHAPTERS.length;
  return story;
}

export function readStory(storage) {
  let raw = null;
  try { raw = JSON.parse(storage?.getItem(STORY_KEY) || 'null'); } catch { raw = null; }
  return cleanStory(raw);
}

/** How many chapters are done with the snapshot `s`, coming from `done`: on through every chapter whose goal is reached */
export function advance(done, s) {
  let n = Math.max(0, Math.min(CHAPTERS.length, done));
  while (n < CHAPTERS.length && CHAPTERS[n].done(s)) n++;
  return n;
}

/** The chapter the story stands at (null: all told) and whether it is over */
export const chapterAt = (done) => CHAPTERS[done] || null;
export const storyOver = (done) => done >= CHAPTERS.length;

/**
 * The story kept in `storage`. `check(s)` takes a snapshot and gives back the chapters completed by it, the oldest
 * first ([] mostly); `end()` marks the ending as shown.
 */
export function createStoryStore(storage) {
  let story = readStory(storage);
  const save = () => { try { storage?.setItem(STORY_KEY, JSON.stringify(story)); } catch { /* (storage full or off) */ } };
  return {
    get state() { return story; },
    get done() { return story.done; },
    get chapter() { return chapterAt(story.done); },
    get over() { return storyOver(story.done); },
    get ended() { return story.ended; },
    check(s) {
      const n = advance(story.done, s);
      if (n === story.done) return [];
      const completed = CHAPTERS.slice(story.done, n);
      story = { ...story, done: n };
      save();
      return completed;
    },
    end() { if (story.ended || !storyOver(story.done)) return false; story = { ...story, ended: true }; save(); return true; },
    /** The cloud save put another state into the storage: read again (the further one stays) */
    reload() { const kept = readStory(storage); if (kept.done > story.done || (kept.ended && !story.ended)) story = kept; }
  };
}

// --- The words -------------------------------------------------------------------------------------------------------------
/** "Chapter 3 of 8" */
export const chapterNumberText = (index) => msg('Chapter {n} of {of}', 'Kapitel {n} von {of}', { n: index + 1, of: CHAPTERS.length });
/** The note as a session begins: "Story · Finding your feet" */
export const storyNowText = (chapter) => msg('Story · {title|t}', 'Story · {title|t}', { title: chapter.title() });
/** The note when a chapter is done, and under it what comes next */
export const chapterDoneText = (chapter) => msg('Chapter done: {title|t}', 'Kapitel geschafft: {title|t}', { title: chapter.title() });
export const nextChapterText = (chapter) => msg('Next: {title|t} · see Missions › Story', 'Weiter: {title|t} · siehe Missionen › Story', { title: chapter.title() });
export const storyOverText = () => msg('The story is told: {title|t}', 'Die Story ist erzählt: {title|t}', { title: ENDING.title() });
/** "3 of 5", "Fr. 1’200 of Fr. 45’000" */
export function progressText(chapter, s) {
  const p = chapter.progress?.(s);
  if (!p) return null;
  const money = chapter.id === 'ankunft' || chapter.id === 'saison' || chapter.id === 'schluessel' || chapter.id === 'oben';
  return money ? msg('{have} of {need}', '{have} von {need}', { have: francsText(p[0]), need: francsText(p[1]) }) : msg('{have} of {need}', '{have} von {need}', { have: p[0], need: p[1] });
}
export const goThereText = () => msg('Take me there', 'Dorthin bringen');
export const storyIntroText = () => msg(
  'A thread through the valley, not a mode: play as you like, the story goes on whenever its next goal is reached.',
  'Ein roter Faden durchs Tal, kein Modus: Spiel, wie du willst, die Story geht weiter, sobald ihr nächstes Ziel erreicht ist.'
);
export const openStoryText = () => msg('Read the story', 'Story lesen');
