import { emailFits, codeFits, sendEmailCode, verifyEmailCode, ownerConflict, takeOverDevice, signOut } from './account.js';
import { el } from './dom.js';
import { KEYS, readJson, writeJson } from './storage-keys.js';

// js/account-email.js
// Signing in with an email address and a one-time code (js/account.js), for the first-visit question (js/start-choice.js)
// and the account menu (js/account-ui.js). Three steps in one small form: the address, the code, and, when this device
// holds another account's save, the same question as auth/callback.html.
// The code is fetched in another app, and a phone may have let the page go by then: the step is kept (PENDING_FOR), so that
// the page loaded again asks for the code and not for the address once more.

export const PENDING_FOR = 30 * 60000; // ms: how long a code asked for is waited for over a reload
const AGAIN_AFTER = 60; // s until another code can be asked for (the backend sends one a minute)

/** The sign-in under way on this device, { email, at }, or null */
export function pendingSignIn(now = Date.now(), storage = null) {
  const p = readJson(KEYS.loginPending, null, storage);
  return p && emailFits(p.email) && now - p.at >= 0 && now - p.at < PENDING_FOR ? p : null;
}
const keepPending = (email) => writeJson(KEYS.loginPending, { email, at: Date.now() });
const dropPending = () => { try { localStorage.removeItem(KEYS.loginPending); } catch { /* storage off */ } };

let roomKept = false;
/**
 * The phone's keyboard covers the page's lower half without making the page smaller: what is left to see goes to the page's
 * style (--seen, --seen-top) and `keyboard-open` to its root, and css/style.css puts the form there.
 */
export function makeRoomForKeyboard(view = globalThis.visualViewport) {
  if (!view || roomKept) return;
  roomKept = true;
  const root = document.documentElement;
  const look = () => {
    // (by the keyboard alone once it is there: a tap on the button takes the field's focus first, and had the form moved away
    // then, the tap would have missed it)
    const keyboard = innerHeight - view.height * view.scale > 120, was = root.classList.contains('keyboard-open');
    root.classList.toggle('keyboard-open', keyboard && (was || !!document.activeElement?.closest?.('.account-email')));
    root.classList.toggle('keyboard-low', view.height < 220); // (a phone on its side: the field and its button, no more)
    root.style.setProperty('--seen', `${Math.round(view.height)}px`);
    root.style.setProperty('--seen-top', `${Math.round(view.offsetTop)}px`);
  };
  view.addEventListener('resize', look);
  view.addEventListener('scroll', look);
  addEventListener('focusin', look);
}

/** @param {object} o
 *  @param {(text: string) => void} o.say shows a status line ('' hides it)
 *  @param {() => void} o.signedIn called once the session is stored and this device's save is settled
 *  @param {() => boolean} [o.allowed] false holds the sign-in back (a running mission), `o.say` tells why
 *  @param {string} [o.buttonClass] the class of the form's buttons
 *  @param {(step: 'email' | 'code' | 'owner') => void} [o.onStep] which step is shown: what stands round the form steps back after the first */
export function emailSignIn({ say, signedIn: done, allowed = () => true, buttonClass = '', onStep = () => {} }) {
  const form = el('form', 'account-email');
  form.noValidate = true;
  let email = '';
  let busy = false;
  let timer = 0;
  const signedIn = () => { dropPending(); done(); };
  /** One step of the form; `working` holds its button while the backend is asked */
  const show = (step, ...parts) => { clearInterval(timer); form.dataset.step = step; form.replaceChildren(...parts); onStep(step); };
  const working = (on) => { busy = on; for (const b of form.querySelectorAll('[type="submit"]')) { b.disabled = on; b.setAttribute('aria-busy', String(on)); } };
  const row = (...parts) => { const r = el('div', 'account-email-row'); r.append(...parts); return r; };
  const wrong = (input, text) => { input.setAttribute('aria-invalid', 'true'); say(text); input.focus({ preventScroll: true }); };

  const button = (label, type = 'submit') => {
    const b = el('button', `account-email-btn ${buttonClass}`.trim(), label);
    b.type = type;
    return b;
  };
  const field = (label, attrs) => {
    const wrap = el('label', 'account-email-field');
    const input = el('input', 'player-name');
    Object.assign(input, { spellcheck: false, required: true, ...attrs });
    input.setAttribute('autocapitalize', 'off');
    wrap.htmlFor = input.id = `account-email-${attrs.name}`;
    wrap.textContent = label;
    input.addEventListener('input', () => input.removeAttribute('aria-invalid'));
    return { wrap, input };
  };

  const askEmail = () => {
    const { wrap, input } = field('Sign in with email', { name: 'email', type: 'email', autocomplete: 'email', inputMode: 'email', enterKeyHint: 'send', placeholder: 'name@example.ch', maxLength: 254, value: email });
    show('email', wrap, row(input, button('Send code')));
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (busy) return;
      if (!allowed()) return;
      if (!emailFits(input.value)) { wrong(input, 'Please enter a valid email address.'); return; }
      working(true);
      email = input.value.trim();
      say('Sending the code…');
      try {
        await sendEmailCode(email);
        const at = Date.now();
        keepPending(email);
        say('');
        askCode(at);
      } catch (error) {
        say(notSent(error));
      } finally { working(false); }
    };
  };

  const notSent = (error) => (error?.status === 429 ? 'Too many codes asked for. Please wait a few minutes and try again.' : 'The code could not be sent. Please try again.');

  /** `at`: when the code was sent; `typing`: the field takes the keyboard at once (not on a page just loaded again) */
  const askCode = (at, typing = true) => {
    const sent = el('p', 'account-email-sent');
    sent.append(el('span', null, 'We sent a code to '), el('span', 'player-name', email), el('span', null, '. It can take a minute.'));
    const { wrap, input } = field('Code from the email', { name: 'code', type: 'text', autocomplete: 'one-time-code', inputMode: 'numeric', enterKeyHint: 'go', maxLength: 12 });
    input.classList.add('is-code');
    const again = button('Send again', 'button'), left = el('span');
    again.classList.add('is-quiet');
    again.append(left);
    const count = () => { const s = Math.ceil(AGAIN_AFTER - (Date.now() - at) / 1000); again.disabled = s > 0; left.textContent = s > 0 ? ` (${s})` : ''; };
    again.addEventListener('click', async () => {
      if (busy || again.disabled) return;
      working(true);
      say('Sending the code…');
      try {
        await sendEmailCode(email);
        at = Date.now();
        keepPending(email);
        say('A new code is on its way. Only the newest one works.');
      } catch (error) { say(notSent(error)); } finally { working(false); count(); }
    });
    const other = button('Use another email', 'button');
    other.classList.add('is-quiet');
    other.addEventListener('click', () => { say(''); dropPending(); askEmail(); });
    const links = row(again, other);
    links.classList.add('is-links');
    show('code', sent, wrap, row(input, button('Sign in')), links);
    count();
    timer = setInterval(() => { if (form.isConnected || Date.now() - at < 5000) count(); else clearInterval(timer); }, 1000);
    if (typing) input.focus({ preventScroll: true });
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (busy) return;
      if (!allowed()) return;
      if (!codeFits(input.value)) { wrong(input, 'The code has 6 digits or more.'); return; }
      working(true);
      say('Signing in…');
      try {
        await verifyEmailCode(email, input.value);
      } catch {
        working(false);
        wrong(input, 'That code is wrong or has expired.');
        return;
      }
      try {
        if (await ownerConflict()) { working(false); say(''); askOwner(); return; }
      } catch { /* (no answer: the device's save stays, the sync merges nothing it does not own) */ }
      signedIn();
    };
  };

  // (the save on this device is another account's: the two are not mixed, and nothing goes without asking)
  const askOwner = () => {
    const takeOver = button('Continue with this account (the other save leaves this device)', 'button');
    const cancel = button('Cancel and sign out', 'button');
    takeOver.addEventListener('click', async () => { await takeOverDevice(); signedIn(); });
    cancel.addEventListener('click', async () => {
      try { await signOut(); } catch { /* */ }
      email = '';
      dropPending();
      askEmail();
    });
    form.onsubmit = (e) => e.preventDefault();
    show('owner', el('p', 'account-email-sent', 'This device holds the save of another account.'), takeOver, cancel);
  };

  makeRoomForKeyboard();
  const pending = pendingSignIn();
  if (pending) { email = pending.email; askCode(pending.at, false); } else askEmail();
  return form;
}
