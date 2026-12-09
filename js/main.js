/* Settle & Roll — Clock tick, tab navigation and app start */
'use strict';

/* ---------- tick ---------- */
const tick = setInterval(() => {
  const now = Date.now(),
    dt = Math.min(1000, now - last);
  last = now;
  if (paused || document.hidden || !G.started || G.won || G.saved) return;
  G.game += dt;
  G.tot[G.cur] += dt;
  if (S.secs) {
    const before = G.left;
    G.left -= dt;
    const s = Math.ceil(G.left / 1000);
    if (G.left > 0 && s <= 10 && s !== lastSec) {
      lastSec = s;
      beep(s <= 3 ? 990 : 740, 0.05);
    }
    if (before > 0 && G.left <= 0) {
      beep(200, 0.5, 'sawtooth');
      buzz([300, 100, 300]);
      $('turnBox').classList.add('shake');
    }
  } else {
    G.turnUp = (G.turnUp || 0) + dt;
  }
  renderClock();
  if (Math.random() < 0.1) save('ccd-game', G);
}, 250);

/* ---------- navigation ----------
 * Each tab has its own address (#play, #scores, …) so the Back button,
 * bookmarks and shared links open the right screen.
 */
const TABS = ['play', 'scores', 'board', 'phones', 'history', 'setup'];

function showTab(tab, fromHistory) {
  if (!TABS.includes(tab)) tab = 'play';
  document.querySelectorAll('[data-tab-of]').forEach(el => {
    el.hidden = !el.dataset.tabOf.split(' ').includes(tab);
  });
  document.querySelectorAll('#tabs a').forEach(a => {
    const on = a.dataset.tab === tab;
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  save('ccd-tab', tab);
  if (!fromHistory && location.hash !== '#' + tab) {
    try {
      history.pushState(null, '', '#' + tab);
    } catch (e) {
      /* file:// or sandbox */
    }
  }
  window.scrollTo(0, 0);
  if (tab === 'board') drawBoard();
}

$('tabs').addEventListener('click', e => {
  const link = e.target.closest('a[data-tab]');
  if (!link) return;
  e.preventDefault();
  showTab(link.dataset.tab);
});
window.addEventListener('popstate', () => {
  const tab = location.hash.slice(1);
  if (TABS.includes(tab)) showTab(tab, true);
});

/* ---------- start card & welcome ---------- */
$('startBtn').onclick = startGame;
$('editPlayers').onclick = () => showTab('setup');
$('aboutBtn').onclick = () => {
  $('welcome').hidden = false;
};
$('welcome').addEventListener('click', async e => {
  const b = e.target.closest('button[data-go]');
  if (!b) return;
  save('ccd-welcomed', true);
  $('welcome').hidden = true;
  const g = b.dataset.go;
  if (g === 'play') showTab('play');
  else {
    showTab('phones');
    await renderOnline();
    if (g === 'create') {
      const c = document.querySelector('[data-a=create]');
      if (c) c.click();
      else toast('First connect Supabase (see the guide)');
    } else {
      const j = $('jCode');
      if (j) j.focus();
      else toast('First connect Supabase (see the guide)');
    }
  }
});

/* ---------- app start ---------- */
(function init() {
  const fromLink = location.hash.slice(1);
  const first = TABS.includes(fromLink) ? fromLink : load('ccd-tab', 'play');
  showTab(first, true);
  if (!TABS.includes(fromLink) && !location.hash.startsWith('#join=')) {
    try {
      history.replaceState(null, '', '#' + first);
    } catch (e) {
      /* ignore */
    }
  }
  if (!load('ccd-welcomed', false) && !location.hash.startsWith('#join=')) $('welcome').hidden = false;
  renderSetup();
  render();
  renderHistory();
  startOnline();
})();
