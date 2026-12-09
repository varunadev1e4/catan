/* Settle & Roll — Scenarios, turn order, setup placement, next/back */
'use strict';

/* ---------- turns ---------- */
/* ---------- scenarios ---------- */
const SCEN = {
  base: { n: 'Base game', vp: 10, note: '' },
  s1: {
    n: 'Seafarers 1: Heading for New Shores',
    vp: 14,
    note: '+2 points the first time you settle each small island.',
  },
  s2: {
    n: 'Seafarers 2: The Four Islands',
    vp: 13,
    note: '+2 points for your first settlement on each island that is not your home island.',
  },
  s3: {
    n: 'Seafarers 3: The Fog Islands',
    vp: 12,
    note: 'No bonus points. When you find a new land tile in the fog, take 1 card of that type.',
  },
  s4: {
    n: 'Seafarers 4: Through the Desert',
    vp: 14,
    note: '+2 points for your first settlement in each new area past the desert or across the sea.',
  },
  s5: {
    n: 'Seafarers 5: The Forgotten Tribe',
    vp: 13,
    note: 'Point chits from the tribe are 1 point each. The game can also end when 3 or fewer villages still have a chit.',
  },
  s6: {
    n: 'Seafarers 6: Cloth for Catan',
    vp: 14,
    note: 'Every 2 cloth = 1 point. No Longest Trade Route. Ties go to the player with more cloth.',
  },
  s7: {
    n: 'Seafarers 7: The Pirate Islands',
    vp: 10,
    note: 'You need 10 points AND to capture your pirate fortress. No Longest Road or Largest Army cards.',
  },
  s8: {
    n: 'Seafarers 8: The Wonders of Catan',
    vp: 10,
    note: 'Win by finishing your wonder, or with 10 points and the highest wonder level.',
  },
  s9: {
    n: 'Seafarers 9: New World',
    vp: 12,
    note: 'Random map. +1 point for your first settlement on a new island (once).',
  },
};
const sea = () => S.scen !== 'base';
const setupPlayer = k => (k < S.n ? (G.first + k) % S.n : (G.first + 2 * S.n - 1 - k) % S.n);
const setupText = () =>
  G.setup < S.n
    ? 'Place your 1st settlement + road'
    : 'Place your 2nd settlement + road, then take 1 card from each tile next to it';
function newTurnUI() {
  G.msg = '';
  G.turnUp = 0;
  lastSec = null;
  G.left = S.secs * 1000;
  G.rolled = false;
  G.phase = 'roll';
  $('banner').classList.remove('show');
  $('turnBox').classList.remove('shake');
  $('seven').hidden = true;
}
let skipT = 0;
function next() {
  if (!can('turn')) {
    deny('turn');
    return;
  }
  if (!G.started) return toast('Tap Start game first');
  if (G.setup == null && !G.sbp && !G.rolled && Date.now() - skipT > 3000) {
    skipT = Date.now();
    return toast('You have not rolled yet. Tap Next turn again to skip.');
  }
  if (G.setup != null) {
    G.setup++;
    newTurnUI();
    if (G.setup >= 2 * S.n) {
      G.setup = null;
      G.cur = G.first;
      G.round = 1;
      render();
      announce('Game on!', S.names[G.cur] + ' rolls first', S.colors[G.cur], true);
      return;
    }
    G.cur = setupPlayer(G.setup);
    render();
    announce(S.names[G.cur], setupText(), S.colors[G.cur]);
    return;
  }
  if (S.sbp && S.n >= 5 && !G.sbp) {
    G.sbp = true;
    G.left = Math.max(30, Math.round(S.secs / 3)) * 1000;
    render();
    announce('Special build phase', 'Others may build now (no trading)', '#ffd23f');
    return;
  }
  G.sbp = false;
  G.cur = (G.cur + 1) % S.n;
  if (G.cur === 0) G.round++;
  G.turns[G.cur]++;
  newTurnUI();
  beep(520, 0.08);
  setTimeout(() => beep(780, 0.1), 90);
  render();
  announce(S.names[G.cur], 'Your turn!', S.colors[G.cur]);
}
function prev() {
  if (!can('turn')) {
    deny('turn');
    return;
  }
  G.sbp = false;
  newTurnUI();
  if (G.setup != null) {
    G.setup = Math.max(0, G.setup - 1);
    G.cur = setupPlayer(G.setup);
    render();
    return;
  }
  if (G.cur === 0) {
    if (G.round > 1) {
      G.round--;
      G.cur = S.n - 1;
    }
  } else G.cur--;
  render();
}
