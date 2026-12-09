/* Settle & Roll — Drawing the Play tab, Setup tab and Start card */
'use strict';

/* ---------- render ---------- */
const mmss = ms => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
};
const textOn = c => (['#f5f5f5', '#ffd23f', '#ff8c1a'].includes(c) ? '#26243a' : '#fff');
function renderClock() {
  const col = S.colors[G.cur];
  $('who').textContent = G.sbp ? 'Special build phase' : S.names[G.cur];
  $('who').style.background = G.sbp ? '#ffd23f' : col;
  $('who').style.color = G.sbp ? '#26243a' : textOn(col);
  if (S.secs) {
    const f = Math.max(0, G.left) / (G.sbp ? Math.max(30, Math.round(S.secs / 3)) * 1000 : S.secs * 1000);
    $('arc').style.strokeDashoffset = (326.7 * (1 - f)).toFixed(1);
    $('arc').style.stroke = G.left <= 0 ? '#ff595e' : f < 0.25 ? '#ff8c1a' : '#7ee08a';
    $('tLeft').textContent = G.left <= 0 ? 'Time!' : mmss(G.left);
    $('tLabel').textContent = paused ? 'paused' : G.sbp ? 'others may build' : 'turn time';
  } else {
    $('arc').style.strokeDashoffset = 0;
    $('arc').style.stroke = '#7ee08a';
    $('tLeft').textContent = mmss(G.turnUp || 0);
    $('tLabel').textContent = paused ? 'paused' : 'this turn';
  }
  $('gameTime').textContent = 'Game ' + mmss(G.game);
  $('roundNo').textContent = 'Round ' + G.round;
  $('pause').textContent = paused ? 'Resume' : 'Pause';
  const my = can('turn');
  ['roll', 'next', 'prev', 'undo'].forEach(id => $(id).classList.toggle('off', !my));
  $('pause').classList.toggle('off', !my && !can('host'));
  if (G.setup != null) {
    $('steps').innerHTML = `<span class="note">Setup ${G.setup + 1}/${2 * S.n}: ${setupText()}</span>`;
    $('steps').dataset.k = '';
  } else if (G.sbp) {
    $('steps').innerHTML = '<span class="note">Other players may build now</span>';
    $('steps').dataset.k = '';
  } else {
    const ph = G.phase || 'roll';
    if ($('steps').dataset.k !== ph) {
      $('steps').innerHTML = ['roll', 'trade', 'build']
        .map(
          k =>
            `<button data-ph="${k}" class="${k === ph ? 'on' : ''}">${k[0].toUpperCase() + k.slice(1)}</button>`,
        )
        .join('');
      $('steps').dataset.k = ph;
    }
  }
  document.querySelectorAll('.pl').forEach((el, i) => {
    el.classList.toggle('on', i === G.cur);
    const sm = el.querySelector('small');
    if (sm)
      sm.textContent = `${pts(i)} pts · ${mmss(G.tot[i])} · ${G.rolls[i]} roll${G.rolls[i] === 1 ? '' : 's'}`;
  });
}
function render() {
  $('plist').innerHTML = S.names
    .slice(0, S.n)
    .map(
      (n, i) =>
        `<div class="pl"><span class="dot" style="background:${S.colors[i]}"></span><span><b>${esc(n)}</b></span><small></small></div>`,
    )
    .join('');
  const h = G.hist;
  if (!$('dice').children.length) {
    h.length && h[0].a ? drawDice(h[0].a, h[0].b, h[0].e) : drawDice();
  }
  $('sum').textContent = h.length ? h[0].s : '?';
  $('sum').classList.toggle('hot', h.length && h[0].s === 7);
  $('hist').innerHTML = h.length
    ? h
        .slice(0, 14)
        .map(
          r =>
            `<span class="hc" style="background:${S.colors[r.p] || '#fff'};color:${textOn(S.colors[r.p])}" title="${esc(S.names[r.p] || '')}">${r.s}</span>`,
        )
        .join('')
    : '<span class="mute">No rolls yet. Tap “Roll dice”.</span>';
  const cnt = Array(13).fill(0);
  h.forEach(r => cnt[r.s]++);
  const N = h.length;
  const exp = n => (N * (6 - Math.abs(7 - n))) / 36;
  const mx = Math.max(1, ...cnt, ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(exp));
  $('chart').innerHTML = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
    .map(
      n =>
        `<div class="col"><div class="b${n === 7 ? ' hot' : ''}" style="height:${(cnt[n] / mx) * 92}%"></div>${N ? `<div class="e" style="bottom:${(exp(n) / mx) * 92}%"></div>` : ''}<span class="c">${cnt[n] || ''}</span></div>`,
    )
    .join('');
  document.querySelector('.lbl').innerHTML = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
    .map(n => `<span style="${n === 6 || n === 8 || n === 7 ? 'color:#e63946' : ''}">${n}</span>`)
    .join('');
  $('rollCount').textContent = N ? `${N} roll${N === 1 ? '' : 's'} so far.` : '';
  $('barbBox').hidden = !S.evt;
  if (S.evt) {
    $('track').innerHTML = [...Array(8)]
      .map((_, i) => `<span class="${i < G.barb ? 'on' : ''}"></span>`)
      .join('');
    $('barbTxt').textContent = `${7 - G.barb} ship roll${7 - G.barb === 1 ? '' : 's'} until attack`;
  }
  renderStart();
  renderScore();
  drawBoard();
  renderEdit();
  renderClock();
  storeG();
  sync();
}
function renderStart() {
  const st = !!G.started;
  $('startCard').hidden = st;
  $('stage').hidden = !st;
  if (st) return;
  $('startPlayers').innerHTML = S.names
    .slice(0, S.n)
    .map((n, i) => `<span><i style="background:${S.colors[i]}"></i>${esc(n)}</span>`)
    .join('');
  $('startInfo').textContent =
    `${(SCEN[S.scen] || SCEN.base).n} · ${S.target} points to win · ${S.secs ? 'turn time ' + mmss(S.secs * 1000) : 'no turn timer'}`;
  const fs = $('firstSel'),
    cur = fs.value;
  fs.innerHTML =
    '<option value="r">Random</option>' +
    S.names
      .slice(0, S.n)
      .map((n, i) => `<option value="${i}">${esc(n)}</option>`)
      .join('');
  fs.value = cur && (cur === 'r' || +cur < S.n) ? cur : 'r';
  const host = can('host');
  $('startCtl').hidden = !host;
  $('startWait').hidden = host;
  $('editPlayers').textContent = room ? 'Change rules' : 'Change players or rules';
  $('startRoom').hidden = !room;
  if (room)
    $('startRoom').innerHTML =
      S.n < 2
        ? `Room code <b>${esc(room.code)}</b> — friends join from the <b>Phones</b> tab. You need at least 2 players.`
        : `Room code <b>${esc(room.code)}</b> · ${S.n} players joined.`;
  $('startBtn').disabled = S.n < 2;
  if (!S.n)
    $('startPlayers').innerHTML = '<span class="mute" style="border:0;background:none">No players yet</span>';
}
function startGame() {
  if (!can('host')) return deny('host');
  if (S.n < 2) return toast('You need at least 2 players');
  const v = $('firstSel').value;
  const first = v === 'r' ? Math.floor(Math.random() * S.n) : +v;
  const keep = { board: G.board, pieces: G.pieces || { v: {}, e: {} }, robber: G.robber };
  G = fresh();
  Object.assign(G, keep, { started: true, first, cur: first });
  G.turns = [0, 0, 0, 0, 0, 0];
  G.turns[first] = 1;
  paused = false;
  if ($('guideSel').checked) {
    G.setup = 0;
    G.cur = setupPlayer(0);
  }
  newTurnUI();
  $('dice').innerHTML = '';
  render();
  if (G.setup != null) announce(S.names[G.cur], setupText(), S.colors[G.cur], true);
  else announce(S.names[G.cur], 'goes first — roll the dice!', S.colors[G.cur], true);
}
function renderSetup() {
  $('nP').value = S.n;
  $('tSec').value = S.secs;
  $('mode').value = S.mode;
  $('evt').checked = S.evt;
  $('sbp').checked = S.sbp;
  $('snd').checked = S.snd;
  $('awake').checked = S.awake;
  $('tgt').value = S.target;
  $('scen').value = S.scen;
  $('ann').checked = S.ann;
  $('vib').checked = S.vib;
  $('prows').innerHTML = S.names
    .slice(0, S.n)
    .map(
      (n, i) =>
        `<div class="prow"><b>${i + 1}</b><input type="text" maxlength="16" value="${esc(n)}" data-i="${i}" aria-label="Name of player ${i + 1}"><div class="sw">${COLORS.map(c => `<button data-i="${i}" data-c="${c}" class="${S.colors[i] === c ? 'on' : ''}" style="background:${c}" aria-label="Colour ${c} for player ${i + 1}"></button>`).join('')}</div></div>`,
    )
    .join('');
  $('playersSec').hidden = APPMODE === 'online';
  $('playersOnline').hidden = APPMODE !== 'online';
  $('rulesSec').hidden = APPMODE === 'online' && !room;
  $('newGame').hidden = APPMODE === 'online' && !room;
  const lockS = !can('host');
  document.querySelectorAll('.setup input,.setup select,.setup button').forEach(el => {
    if (!['snd', 'awake', 'vib', 'ann', 'install'].includes(el.id)) el.disabled = lockS;
  });
  $('hostNote').hidden = !lockS;
}
const saveS = () => {
  storeS();
  sync();
};
