// js/site-menu.js — the menu of the pages round the game on the phone and the tablet (css/site.css): the button in the
// bar opens the same links the wide screen shows beside the name. A plain script, loaded with `defer`.
(() => {
  const root = document.documentElement, button = document.querySelector('.menu-button'), menu = document.getElementById('menu');
  const show = (on) => { root.classList.toggle('menu-open', on); button.setAttribute('aria-expanded', String(on)); };
  button.addEventListener('click', () => show(button.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) show(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { show(false); button.focus(); } });
  matchMedia('(min-width: 1120px)').addEventListener('change', () => show(false));
})();
