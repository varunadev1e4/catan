/* Settle & Roll — End-of-game awards and saved game history */
'use strict';

/* ---------- awards ---------- */
const who = list => list.map(i => S.names[i]).join(' & ');
const times = n => (n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times');
function topBy(f, dir) {
  const ids = [...Array(S.n).keys()];
  const v = ids.map(f);
  const ok = ids.filter(i => v[i] != null && !isNaN(v[i]));
  if (!ok.length) return null;
  const best = dir < 0 ? Math.min(...ok.map(i => v[i])) : Math.max(...ok.map(i => v[i]));
  const ids2 = ok.filter(i => v[i] === best);
  if (S.n > 2 && ids2.length >= S.n) return null;
  return { ids: ids2, v: best };
}
function awardList(w) {
  const A = [];
  const H = G.hist;
  const cnt = (i, t) => H.filter(r => r.p === i && t(r.s)).length;
  A.push({ t: 'Winner', n: S.names[w], d: `${pts(w)} points`, g: 1 });
  const hot = topBy(i => cnt(i, s => s === 6 || s === 8));
  if (hot && hot.v > 0)
    A.push({ t: 'Red-number roller', n: who(hot.ids), d: `rolled 6 or 8 ${times(hot.v)}` });
  const rob = topBy(i => G.sevens[i]);
  if (rob && rob.v > 0) A.push({ t: "Robber's best friend", n: who(rob.ids), d: `rolled 7 ${times(rob.v)}` });
  const rare = topBy(i => cnt(i, s => s === 2 || s === 12));
  if (rare && rare.v > 0)
    A.push({ t: 'Rare roller', n: who(rare.ids), d: `rolled 2 or 12 ${times(rare.v)}` });
  const avg = i => (G.turns[i] ? G.tot[i] / G.turns[i] : null);
  if (G.game > 60000) {
    const slow = topBy(avg, 1),
      fast = topBy(avg, -1);
    if (slow) A.push({ t: 'Deep thinker', n: who(slow.ids), d: `about ${mmss(slow.v)} per turn` });
    if (fast && fast.ids.join() !== slow.ids.join())
      A.push({ t: 'Speedy', n: who(fast.ids), d: `about ${mmss(fast.v)} per turn` });
  }
  if (G.road >= 0)
    A.push({
      t: sea() ? 'Sea captain' : 'Road builder',
      n: S.names[G.road],
      d: sea() ? 'Longest Trade Route' : 'Longest Road',
    });
  if (G.army >= 0) A.push({ t: 'General', n: S.names[G.army], d: 'Largest Army' });
  const ids = [...Array(S.n).keys()].filter(i => i !== w).sort((a, b) => pts(b) - pts(a));
  if (ids.length && H.length && pts(w) - pts(ids[0]) === 1)
    A.push({ t: 'So close!', n: S.names[ids[0]], d: `${pts(ids[0])} points, just 1 behind` });
  A.push({ t: 'Game length', n: mmss(G.game), d: `${G.round} rounds · ${H.length} rolls` });
  return A;
}
function leader() {
  let b = 0;
  for (let i = 1; i < S.n; i++) if (pts(i) > pts(b)) b = i;
  return b;
}
function openAwards() {
  $('wSel').innerHTML = S.names
    .slice(0, S.n)
    .map((n, i) => `<option value="${i}">${esc(n)} (${pts(i)} pts)</option>`)
    .join('');
  $('wSel').value = G.winner != null ? G.winner : leader();
  drawAwards();
  $('modal').hidden = false;
  $('mClose').focus();
}
let curAwards = [];
function drawAwards() {
  const w = +$('wSel').value;
  curAwards = awardList(w);
  $('awards').innerHTML = curAwards
    .map(
      (a, k) =>
        `<div class="aw${a.g ? ' gold' : ''}"><div class="at">${a.t}</div><div class="an">${esc(a.n)}</div><div class="ad">${esc(a.d)}</div><button class="sh" data-card="${k}">Share card</button></div>`,
    )
    .join('');
  $('savedMsg').textContent = G.saved
    ? 'This game is already saved in history.'
    : can('host')
      ? ''
      : "The admin saves the game. It then shows in every phone's history.";
  $('saveGame').disabled = G.saved || !can('host');
  $('saveNew').disabled = !can('host');
}
function recordHistory(w) {
  const hs = loadH();
  if (hs.some(h => h.id === G.start)) return;
  hs.unshift({
    id: G.start,
    d: Date.now(),
    w: S.names[w],
    sc: S.names.slice(0, S.n).map((n, i) => ({ n, c: S.colors[i], p: pts(i) })),
    t: G.game,
    r: G.round,
    rolls: G.hist.length,
    scen: S.scen,
    aw: awardList(w)
      .filter(a => !a.g && a.t !== 'Game length')
      .map(a => a.t + ': ' + a.n),
  });
  save('ccd-history', hs.slice(0, 200));
  renderHistory();
}
function saveGame() {
  if (G.saved) return;
  if (!can('host')) {
    deny('host');
    return;
  }
  const w = +$('wSel').value;
  G.winner = w;
  recordHistory(w);
  G.saved = true;
  save('ccd-game', G);
  drawAwards();
  $('savedMsg').textContent = 'Saved!';
  sync();
}
const loadH = () => {
  const h = load('ccd-history', []);
  return Array.isArray(h) ? h : [];
};
function renderHistory() {
  const hs = loadH();
  if (!hs.length) {
    $('board').innerHTML = '<p class="mute">No games saved yet. Finish a game to start the leaderboard.</p>';
    $('past').innerHTML = '<p class="mute">Your finished games will show here.</p>';
    return;
  }
  const st = {};
  hs.forEach(g => {
    g.sc.forEach(p => {
      const k = p.n.trim().toLowerCase();
      st[k] = st[k] || { n: p.n, c: p.c, g: 0, w: 0, pt: 0 };
      st[k].g++;
      st[k].pt += p.p;
      st[k].c = p.c;
    });
    const k = g.w.trim().toLowerCase();
    if (st[k]) st[k].w++;
  });
  const rows = Object.values(st).sort(
    (a, b) => b.w - a.w || b.w / b.g - a.w / a.g || b.pt / b.g - a.pt / a.g,
  );
  $('board').innerHTML = rows
    .map(
      (r, i) =>
        `<div class="lb"><span class="rk">${i + 1}</span><b><span class="dot" style="display:inline-block;width:14px;height:14px;border-radius:50%;border:2px solid var(--ink);background:${r.c};margin-right:6px;vertical-align:-1px"></span>${esc(r.n)}</b><span class="w"><b style="font-size:16px">${r.w}</b> win${r.w === 1 ? '' : 's'} / ${r.g} · avg ${(r.pt / r.g).toFixed(1)} pts</span><span class="bar"><i style="width:${Math.round((r.w / r.g) * 100)}%"></i></span></div>`,
    )
    .join('');
  $('past').innerHTML = hs
    .slice(0, 30)
    .map((g, i) => {
      const dt = new Date(g.d);
      return `<div class="pg"><span class="t">${esc(g.w)} won · ${dt.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span><span class="s">${esc((SCEN[g.scen] || SCEN.base).n)} · ${mmss(g.t)} · ${g.sc.map(p => esc(p.n) + ' ' + p.p).join(', ')}${g.aw && g.aw.length ? '<br>' + esc(g.aw.slice(0, 3).join(' · ')) : ''}</span><button data-del="${i}" aria-label="Delete this game">×</button></div>`;
    })
    .join('');
}
$('finish').onclick = openAwards;
$('wSel').onchange = drawAwards;
$('mClose').onclick = () => {
  $('modal').hidden = true;
};
$('modal').addEventListener('click', e => {
  if (e.target.id === 'modal') $('modal').hidden = true;
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('modal').hidden) $('modal').hidden = true;
});
$('saveGame').onclick = saveGame;
$('awShare').onclick = () => {
  $('modal').hidden = true;
  showPicture();
};
$('saveNew').onclick = () => {
  if (!can('host')) {
    deny('host');
    return;
  }
  saveGame();
  G = fresh();
  paused = false;
  showTab('play');
  $('dice').innerHTML = '';
  $('banner').classList.remove('show');
  $('modal').hidden = true;
  render();
};
$('past').addEventListener('click', e => {
  const b = e.target.closest('button[data-del]');
  if (!b) return;
  const hs = loadH();
  hs.splice(+b.dataset.del, 1);
  save('ccd-history', hs);
  renderHistory();
});
let confirmClr = 0;
$('clearHist').onclick = () => {
  const b = $('clearHist');
  if (Date.now() - confirmClr > 3000) {
    confirmClr = Date.now();
    b.textContent = 'Tap again to clear';
    setTimeout(() => (b.textContent = 'Clear history'), 3000);
    return;
  }
  b.textContent = 'Clear history';
  save('ccd-history', []);
  renderHistory();
};
