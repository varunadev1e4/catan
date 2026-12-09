/* Settle & Roll — Buttons and settings on the Play and Setup tabs */
'use strict';

/* ---------- events ---------- */
$('roll').onclick = roll;
$('next').onclick = next;
$('prev').onclick = prev;
$('pause').onclick = () => {
  if (!can('turn') && !can('host')) {
    deny('turn');
    return;
  }
  paused = !paused;
  save('ccd-paused', paused);
  renderClock();
  sync();
};

document.addEventListener('keydown', e => {
  if (e.target.matches('input,select,textarea')) return;
  if (e.code === 'Space') {
    e.preventDefault();
    roll();
  } else if (e.key === 'Enter' && !e.target.matches('button')) {
    e.preventDefault();
    next();
  } else if (e.key === 'p' || e.key === 'P') $('pause').click();
});
$('nP').onchange = e => {
  S.n = +e.target.value;
  if (G.cur >= S.n) G.cur = 0;
  saveS();
  renderSetup();
  render();
};
$('tSec').onchange = e => {
  S.secs = +e.target.value;
  G.left = S.secs * 1000;
  saveS();
  render();
};
$('mode').onchange = e => {
  S.mode = e.target.value;
  G.deck = [];
  saveS();
};
$('evt').onchange = e => {
  S.evt = e.target.checked;
  saveS();
  $('dice').innerHTML = '';
  render();
};
$('sbp').onchange = e => {
  S.sbp = e.target.checked;
  saveS();
};
$('snd').onchange = e => {
  S.snd = e.target.checked;
  storeS();
};

$('awake').onchange = e => {
  S.awake = e.target.checked;
  storeS();
  if (S.awake) wake();
  else if (lock) {
    lock.release();
    lock = null;
  }
};
$('vib').onchange = e => {
  S.vib = e.target.checked;
  storeS();
  buzz(80);
};
$('tgt').onchange = e => {
  S.target = +e.target.value;
  saveS();
  render();
};
$('scen').innerHTML = Object.entries(SCEN)
  .map(([k, v]) => `<option value="${k}">${v.n} (${v.vp} points)</option>`)
  .join('');
$('scen').onchange = e => {
  S.scen = e.target.value;
  S.target = SCEN[S.scen].vp;
  $('tgt').value = S.target;
  saveS();
  render();
};
$('ann').onchange = e => {
  S.ann = e.target.checked;
  storeS();
};
$('steps').addEventListener('click', e => {
  const b = e.target.closest('button[data-ph]');
  if (!b) return;
  if (!can('turn')) {
    deny('turn');
    return;
  }
  G.phase = b.dataset.ph;
  renderClock();
  sync();
});

$('undo').onclick = () => {
  if (!can('turn')) {
    deny('turn');
    return;
  }
  const r = G.hist.shift();
  if (!r) return;
  G.rolls[r.p] = Math.max(0, G.rolls[r.p] - 1);
  if (r.s === 7) G.sevens[r.p] = Math.max(0, G.sevens[r.p] - 1);
  if (r.e === 'ship') G.barb = Math.max(0, G.barb - 1);
  $('banner').classList.remove('show');
  $('seven').hidden = true;
  $('dice').innerHTML = '';
  if (r.p === G.cur) {
    G.phase = 'roll';
    G.rolled = false;
  }
  render();
};
let deferred = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferred = e;
  $('installBox').hidden = false;
});
$('install').onclick = async () => {
  if (!deferred) return;
  deferred.prompt();
  try {
    await deferred.userChoice;
  } catch (e) {}
  deferred = null;
  $('installBox').hidden = true;
};
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol))
  navigator.serviceWorker.register('sw.js').catch(() => {});
$('prows').addEventListener('input', e => {
  if (e.target.dataset.i != null && e.target.type === 'text') {
    S.names[+e.target.dataset.i] = e.target.value || 'Player ' + (+e.target.dataset.i + 1);
    saveS();
    render();
  }
});
$('prows').addEventListener('click', e => {
  const b = e.target.closest('button[data-c]');
  if (!b) return;
  S.colors[+b.dataset.i] = b.dataset.c;
  saveS();
  renderSetup();
  render();
});
let confirmNew = 0;
$('newGame').onclick = () => {
  const b = $('newGame');
  if (Date.now() - confirmNew > 3000) {
    confirmNew = Date.now();
    b.textContent = 'Tap again to reset';
    setTimeout(() => (b.textContent = 'New game'), 3000);
    return;
  }
  b.textContent = 'New game';
  const keep = { board: G.board };
  G = fresh();
  Object.assign(G, keep);
  paused = false;
  $('dice').innerHTML = '';
  $('banner').classList.remove('show');
  render();
  showTab('play');
};
