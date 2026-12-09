/* Settle & Roll — Scoreboard counters and building costs */
'use strict';

/* ---------- score ---------- */
const pts = i =>
  (G.set[i] || 0) +
  2 * (G.city[i] || 0) +
  (G.vpc[i] || 0) +
  (G.bonus[i] || 0) +
  (G.road === i ? 2 : 0) +
  (G.army === i ? 2 : 0);
const CNT = [
  ['set', 'Settlements', 5],
  ['city', 'Cities', 4],
  ['vpc', 'Point cards', 5],
  ['bonus', 'Bonus points', 20],
];
function renderScore() {
  const sc = SCEN[S.scen] || SCEN.base;
  $('scenNote').hidden = !sc.note;
  $('scenNote').innerHTML = sc.note ? `<b>${sc.n}</b> — ${sc.note}` : '';
  const best = Math.max(...S.names.slice(0, S.n).map((_, i) => pts(i)));
  const ed = can('score');
  $('scoreHelp').innerHTML =
    `Points add up by themselves: settlement 1, city 2, point card 1, ${sea() ? 'Longest Trade Route' : 'Longest Road'} / Largest Army 2. First to <b id="tgtTxt">${S.target}</b> wins.` +
    (ed ? '' : ' <b>Only the admin can change scores.</b>');
  $('score').innerHTML = S.names
    .slice(0, S.n)
    .map(
      (
        n,
        i,
      ) => `<div class="sr${pts(i) === best && best > 2 ? ' lead' : ''}"><span class="dot" style="background:${S.colors[i]}"></span><span class="nm">${esc(n)}</span><span class="pts" aria-label="${esc(n)} points">${pts(i)}</span><span></span>
 <div class="cnts">${CNT.filter(c => c[0] !== 'bonus' || sea())
   .map(
     ([k, l]) =>
       `<div class="cnt${ed ? '' : ' ro'}"><span>${l}</span>${ed ? `<button data-k="${k}" data-i="${i}" data-d="-1" aria-label="${l} minus for ${esc(n)}">−</button>` : ''}<b>${G[k][i] || 0}</b>${ed ? `<button data-k="${k}" data-i="${i}" data-d="1" aria-label="${l} plus for ${esc(n)}">+</button>` : ''}</div>`,
   )
   .join('')}</div>
 ${S.scen === 's7' ? '' : `<span class="bd">${S.scen === 's6' ? '' : `<button class="bdg${G.road === i ? ' on' : ''}" data-b="road" data-i="${i}">${sea() ? 'Longest Trade Route' : 'Longest Road'} +2</button>`}<button class="bdg${G.army === i ? ' on' : ''}" data-b="army" data-i="${i}">Largest Army +2</button></span>`}</div>`,
    )
    .join('');
}
function checkWin(i) {
  if (!G.won && pts(i) >= S.target) {
    G.won = true;
    G.winner = i;
    winner(i);
  } else if (G.won && Math.max(...S.names.slice(0, S.n).map((_, k) => pts(k))) < S.target) G.won = false;
}
$('score').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (!can('score')) {
    deny('score');
    return;
  }
  const i = +b.dataset.i;
  if (b.dataset.k) {
    const k = b.dataset.k,
      d = +b.dataset.d,
      mx = CNT.find(c => c[0] === k)[2];
    if (k === 'city' && d > 0) {
      if ((G.city[i] || 0) >= mx) return toast('Only ' + mx + ' cities');
      if ((G.set[i] || 0) > 0) G.set[i]--;
    }
    G[k][i] = Math.max(0, Math.min(mx, (G[k][i] || 0) + d));
    beep(d > 0 ? 880 : 440, 0.06, 'triangle');
    checkWin(i);
  } else if (b.dataset.b) {
    const k = b.dataset.b;
    G[k] = G[k] === i ? -1 : i;
    beep(700, 0.08, 'triangle');
    checkWin(i);
  }
  render();
});

/* ---------- costs ---------- */
const RC = { Wood: '#2d6a4f', Brick: '#c0582c', Sheep: '#8ccf5c', Wheat: '#f2c14e', Ore: '#8d99ae' };
const COSTS = [
  ['Road', 'Wood Brick'],
  ['Settlement (1 point)', 'Wood Brick Sheep Wheat'],
  ['City (2 points)', 'Wheat Wheat Ore Ore Ore'],
  ['Development card', 'Sheep Wheat Ore'],
  ['Ship (Seafarers)', 'Wood Sheep'],
];
$('costs').innerHTML = COSTS.map(
  ([n, c]) =>
    `<div class="cr"><b>${n}</b><span class="cc">${c
      .split(' ')
      .map(
        r =>
          `<span class="rc" style="background:${RC[r]};color:${r === 'Wheat' || r === 'Sheep' ? '#26243a' : '#fff'}">${r}</span>`,
      )
      .join('')}</span></div>`,
).join('');
