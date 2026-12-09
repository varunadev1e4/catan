/* Settle & Roll — Big "Your turn" and winner messages */
'use strict';

/* ---------- overlay ---------- */
let ovT = null;
function announce(t, sub, col, force) {
  if (!S.ann && !force) return;
  const o = $('ov');
  delete o.dataset.win;
  o.classList.remove('win');
  o.style.background = col;
  $('ovT').textContent = t;
  $('ovS').textContent = sub;
  o.hidden = false;
  clearTimeout(ovT);
  ovT = setTimeout(() => (o.hidden = true), 1500);
}
function winner(i) {
  const o = $('ov');
  clearTimeout(ovT);
  o.classList.add('win');
  $('ovT').textContent = S.names[i] + ' wins!';
  $('ovS').textContent = pts(i) + ' points in ' + mmss(G.game) + ' · tap for awards';
  o.hidden = false;
  o.dataset.win = '1';
  beep(523, 0.15, 'triangle');
  setTimeout(() => beep(659, 0.15, 'triangle'), 160);
  setTimeout(() => beep(784, 0.3, 'triangle'), 320);
  buzz([100, 50, 100, 50, 300]);
}
$('ov').onclick = () => {
  $('ov').hidden = true;
  if ($('ov').dataset.win) {
    delete $('ov').dataset.win;
    openAwards();
  }
};
