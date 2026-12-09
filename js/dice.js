/* Settle & Roll — Dice faces, balanced dice deck and rolling */
'use strict';

/* ---------- dice ---------- */
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const face = (cls, n) =>
  `<div class="die ${cls}" role="img" aria-label="${n}">${[...Array(9)].map((_, i) => `<i class="${PIPS[n].includes(i) ? 'on' : ''}"></i>`).join('')}</div>`;
const EV = ['ship', 'ship', 'ship', 'blue', 'green', 'yellow'];
const GATE = { blue: '#3a86ff', green: '#2fbf71', yellow: '#ffd23f' };
const evFace = e =>
  `<div class="die ev" role="img" aria-label="${e}">${e === 'ship' ? '<svg viewBox="0 0 40 40"><path d="M6 24h28l-5 8H11z" fill="#26243a"/><path d="M20 6v18M20 7l11 13H20" stroke="#26243a" stroke-width="3" fill="#ff595e" stroke-linejoin="round"/></svg>' : `<svg viewBox="0 0 40 40"><path d="M8 34V18a12 12 0 0 1 24 0v16z" fill="${GATE[e]}" stroke="#26243a" stroke-width="3"/><path d="M15 34v-9a5 5 0 0 1 10 0v9" fill="#26243a"/></svg>`}</div>`;
function drawDice(d1, d2, e) {
  $('dice').innerHTML = d1
    ? face('red', d1) + face('yel', d2) + (S.evt ? evFace(e || 'ship') : '')
    : face('red', 5) + face('yel', 2) + (S.evt ? evFace('ship') : '');
}
function rollPair() {
  if (S.mode === 'balanced') {
    if (G.deck.length < 6) {
      G.deck = [];
      for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) G.deck.push([a, b]);
      for (let i = G.deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [G.deck[i], G.deck[j]] = [G.deck[j], G.deck[i]];
      }
    }
    return G.deck.pop();
  }
  return [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
}
let rolling = false,
  lastSec = null;
function roll() {
  if (rolling) return;
  if (!can('turn')) {
    deny('turn');
    return;
  }
  if (!G.started) return toast('Tap Start game first');
  if (G.setup != null) {
    announce('Setup first', 'Place a settlement and a road, then tap Next turn', S.colors[G.cur], true);
    return;
  }
  if (G.rolled) return toast('Already rolled this turn. Tap Next turn.');
  rolling = true;
  const [a, b] = rollPair(),
    e = EV[Math.floor(Math.random() * 6)];
  $('tray').classList.remove('roll');
  void $('tray').offsetWidth;
  $('tray').classList.add('roll');
  let k = 0;
  const spin = setInterval(() => {
    drawDice(1 + (k % 6), 1 + ((k * 5) % 6), EV[k % 6]);
    beep(300 + k * 40, 0.04, 'triangle');
    k++;
  }, 70);
  setTimeout(() => {
    clearInterval(spin);
    drawDice(a, b, e);
    const s = a + b;
    G.hist.unshift({ p: G.cur, s, a, b, e: S.evt ? e : null });
    G.hist = G.hist.slice(0, 800);
    G.rid = (G.rid || 0) + 1;
    G.rolls[G.cur]++;
    G.rolled = true;
    G.phase = 'trade';
    if (s === 7) G.sevens[G.cur]++;
    $('seven').hidden = s !== 7;
    let msg = '';
    if (s === 7) {
      msg = 'Robber time!';
      beep(180, 0.35, 'sawtooth');
      buzz([120, 60, 120]);
    } else beep(660, 0.12, 'triangle');
    if (S.evt) {
      if (e === 'ship') {
        G.barb++;
        if (G.barb >= 7) {
          msg = 'Barbarians attack!';
          G.barb = 0;
          beep(120, 0.6, 'sawtooth');
        }
      } else if (!msg) msg = `${e[0].toUpperCase() + e.slice(1)} gate: red die ${a}`;
    }
    G.msg = msg;
    const bn = $('banner');
    bn.textContent = msg;
    bn.classList.toggle('show', !!msg);
    if (S.auto && S.secs) {
      G.left = S.secs * 1000;
    }
    rolling = false;
    render();
  }, 640);
}
