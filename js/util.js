/* Settle & Roll — Small helpers: DOM lookup, escaping, local storage, colours */
'use strict';

const $ = id => document.getElementById(id);
const esc = s =>
  String(s).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const load = (k, d) => {
  try {
    const v = JSON.parse(localStorage.getItem(k));
    return v ?? d;
  } catch (e) {
    return d;
  }
};
const save = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch (e) {}
};
const COLORS = ['#e63946', '#3a86ff', '#f5f5f5', '#ff8c1a', '#2a9d8f', '#8d5a2b', '#9b5de5', '#ff5ea8'];
const DEF = ['Player 1', 'Player 2', 'Player 3', 'Player 4', 'Player 5', 'Player 6'];
