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
  if (Math.random() < 0.1) storeG();
}, 250);

/* ---------- navigation ----------
 * Each tab has its own address (#play, #scores, …) so the Back button,
 * bookmarks and shared links open the right screen.
 * Which tabs exist depends on the mode:
 *   one phone            → Play, Scores, Board, History, Setup
 *   online, not in room  → Room, History, Setup
 *   online, in a room    → Play, Scores, Board, Room, History, Setup
 */
const TABS = ['play', 'scores', 'board', 'room', 'history', 'setup'];

function allowedTabs() {
  if (APPMODE === 'online') return room ? TABS.slice() : ['room', 'history', 'setup'];
  return ['play', 'scores', 'board', 'history', 'setup'];
}

function currentTab() {
  return load('ccd-tab', 'play');
}

function showTab(tab, fromHistory) {
  const ok = allowedTabs();
  if (!ok.includes(tab)) tab = ok[0];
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
  if (location.hash !== '#' + tab && !location.hash.startsWith('#join=')) {
    try {
      if (fromHistory) history.replaceState(null, '', '#' + tab);
      else history.pushState(null, '', '#' + tab);
    } catch (e) {
      /* file:// or sandbox */
    }
  }
  window.scrollTo(0, 0);
  if (tab === 'board') drawBoard();
}

/* Show only the tabs that make sense right now, and move away from a hidden one. */
function updateTabs() {
  const ok = allowedTabs();
  document.querySelectorAll('#tabs a').forEach(a => (a.hidden = !ok.includes(a.dataset.tab)));
  $('tabs').style.gridTemplateColumns = `repeat(${ok.length}, minmax(0, 1fr))`;
  const chip = $('modeChip');
  chip.hidden = APPMODE === 'online' && !!room;
  chip.textContent = APPMODE === 'online' ? 'Online · not in a room' : 'One phone';
  if (!ok.includes(currentTab())) showTab(ok[0], true);
  else showTab(currentTab(), true);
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

/* ---------- modes & main menu ---------- */
function setMode(mode) {
  if (mode === APPMODE) return;
  if (APPMODE === 'online' && room) leave();
  storeS();
  storeG();
  APPMODE = mode;
  save('ccd-appmode', mode);
  loadState();
  paused = false;
  $('dice').innerHTML = '';
  $('banner').classList.remove('show');
  $('seven').hidden = true;
  renderSetup();
  render();
  renderOnline();
  updateTabs();
}

function openMenu() {
  document.querySelectorAll('.modeCard').forEach(c => c.classList.toggle('on', c.dataset.mode === APPMODE));
  $('menuClose').hidden = !APPMODE;
  $('welcome').hidden = false;
}

$('welcome').addEventListener('click', e => {
  const card = e.target.closest('.modeCard');
  if (!card) return;
  const mode = card.dataset.mode;
  if (APPMODE === 'online' && room && mode === 'local' && card.dataset.ok !== '1') {
    card.dataset.ok = '1';
    toast('This will leave your online room. Tap "One phone" again to switch.');
    setTimeout(() => (card.dataset.ok = ''), 3000);
    return;
  }
  save('ccd-welcomed', true);
  setMode(mode);
  $('welcome').hidden = true;
  showTab(mode === 'online' ? (room ? 'play' : 'room') : 'play');
});
$('menuClose').onclick = () => ($('welcome').hidden = true);
$('menuBtn').onclick = openMenu;
$('aboutBtn').onclick = openMenu;
$('modeChip').onclick = openMenu;

/* ---------- start card ---------- */
$('startBtn').onclick = startGame;
$('editPlayers').onclick = () => showTab('setup');

/* ---------- app start ---------- */
(function init() {
  const joining = location.hash.startsWith('#join=');
  if (joining && APPMODE !== 'online') {
    APPMODE = 'online';
    save('ccd-appmode', 'online');
    save('ccd-welcomed', true);
    loadState();
  }
  const fromLink = location.hash.slice(1);
  updateTabs();
  if (TABS.includes(fromLink)) showTab(fromLink, true);
  if (!joining) {
    try {
      history.replaceState(null, '', '#' + currentTab());
    } catch (e) {
      /* ignore */
    }
  }
  if (!APPMODE) openMenu();
  renderSetup();
  render();
  renderHistory();
  if (APPMODE === 'online') startOnline();
})();
