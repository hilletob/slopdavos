import { languageSwitch } from './i18n.js';
import { LOGIN_PROVIDERS } from './account-config.js';
import { isConfigured, signIn, enabledProviders } from './account.js';
import { emailSignIn } from './account-email.js';
import { KEYS } from './storage-keys.js';
import { el } from './dom.js';

// js/start-choice.js
// The question on a first visit: sign in, or play as a guest (js/start.js holds the game back until it is answered). Signing
// in here costs no second build of the city. The sign-in's SDK is loaded only on the click.

export const CHOICE_KEY = KEYS.startChoice;

/**
 * Resolves when the player goes on as a guest or is signed in with an email code. Signing in with a provider leaves the page, so
 * then it never does. `guestOver`: the guest's minutes are used up (js/guest-gate.js), and the city is not built for nothing.
 * `guestBefore`: has played as a guest already, and is asked for the code sent before the page was loaded again.
 */
export function askHowToPlay({ guestOver = false, guestBefore = false } = {}) {
  const loader = document.querySelector('#loading-overlay .loader');
  if (!isConfigured() || !loader) return Promise.resolve();
  return new Promise((resolve) => {
    // (`sign-in-aside`: what steps back once a code is waited for, css/style.css)
    const box = el('div', 'start-choice sign-in');
    const title = el('h2', 'sign-in-aside', 'Please sign in');
    title.hidden = !guestOver;
    const text = el('p', 'sign-in-aside', guestOver
      ? 'Your minutes as a guest are over. Sign in and your game goes on where you left it.'
      : 'Sign in to keep your game on all your devices and join the leaderboards.');
    const status = el('p', 'sign-in-status');
    status.hidden = true;
    const say = (message) => { status.textContent = message; status.hidden = !message; };
    const or = el('p', 'sign-in-or sign-in-aside', 'or');
    or.hidden = true;
    const button = (className, label, onClick) => {
      const b = el('button', className, label);
      b.type = 'button';
      b.addEventListener('click', onClick);
      return b;
    };
    const signInButtons = LOGIN_PROVIDERS.map(({ id, label }) => Object.assign(button('sign-in-provider sign-in-aside', label, async () => {
      say('Opening the sign-in…');
      try {
        await signIn(id);
      } catch {
        say(guestOver ? 'The sign-in is not reachable right now. Please try again.' : 'The sign-in is not reachable right now. You can keep playing.');
      }
    }), { name: id, hidden: true }));
    // (a provider not switched on in the backend yet is not offered)
    enabledProviders().then((on) => { for (const b of signInButtons) b.hidden = !on.includes(b.name); or.hidden = !on.length; });
    const goOn = (choice) => {
      try { localStorage.setItem(CHOICE_KEY, choice); } catch { /* (asked again next time) */ }
      loader.classList.remove('is-asking');
      box.remove();
      resolve();
    };
    // (a guest plays five minutes, then js/guest-gate.js asks for the sign-in)
    const guest = button('sign-in-guest sign-in-aside', guestBefore ? 'Keep playing as a guest' : 'Try it for 5 minutes as a guest', () => goOn('guest'));
    guest.hidden = guestOver;
    // (signed in with an email code, the page stays: the game is built now, and js/account-ui.js finds the session)
    const email = emailSignIn({ say, signedIn: () => goOn('account'), onStep: (step) => { box.dataset.step = step; } });
    const privacy = el('a', null, 'Privacy');
    privacy.href = './privacy.html';
    // (the language can be chosen before anything else: it stays for the game, js/i18n.js)
    const foot = el('div', 'gate-foot');
    foot.append(privacy, languageSwitch());
    box.append(title, text, ...signInButtons, or, email, status, guest, foot);
    loader.classList.add('is-asking');
    loader.append(box);
  });
}
