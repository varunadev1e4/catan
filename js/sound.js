/* Settle & Roll — Sounds, vibration and keeping the screen awake */
'use strict';

/* ---------- sound ---------- */
let ac = null;
function beep(f, d, type) {
  if (!S.snd) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(),
      g = ac.createGain();
    o.type = type || 'square';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.08, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + d);
    o.connect(g).connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + d);
  } catch (e) {}
}

const buzz = p => {
  if (S.vib && navigator.vibrate)
    try {
      navigator.vibrate(p);
    } catch (e) {}
};
let lock = null;
async function wake() {
  if (!S.awake || !('wakeLock' in navigator) || lock) return;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => (lock = null));
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) wake();
});
document.addEventListener('click', wake);
