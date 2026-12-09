/* Settle & Roll — Settings (S) and game state (G), saved on this phone */
'use strict';

let S = load('ccd-set', {
  n: 4,
  secs: 90,
  names: DEF.slice(),
  colors: COLORS.slice(0, 6),
  mode: 'random',
  evt: false,
  sbp: false,
  snd: true,
  auto: false,
});
if (S.awake == null) S.awake = true;
if (!S.target) S.target = 10;
if (S.scen == null) S.scen = 'base';
if (S.ann == null) S.ann = true;
if (S.vib == null) S.vib = true;
let G = load('ccd-game', null);
const fresh = () => ({
  ver: (G && G.ver) || 0,
  started: false,
  cur: 0,
  left: S.secs * 1000,
  game: 0,
  tot: [0, 0, 0, 0, 0, 0],
  rolls: [0, 0, 0, 0, 0, 0],
  hist: [],
  barb: 0,
  round: 1,
  rolled: false,
  sbp: false,
  deck: [],
  set: [2, 2, 2, 2, 2, 2],
  city: [0, 0, 0, 0, 0, 0],
  vpc: [0, 0, 0, 0, 0, 0],
  bonus: [0, 0, 0, 0, 0, 0],
  road: -1,
  army: -1,
  phase: 'roll',
  sevens: [0, 0, 0, 0, 0, 0],
  board: null,
  pieces: { v: {}, e: {} },
  robber: -1,
  turns: [1, 0, 0, 0, 0, 0],
  saved: false,
  start: Date.now(),
  setup: null,
  first: 0,
  won: false,
});
if (!G) G = fresh();
else G = { ...fresh(), ...G };
let paused = load('ccd-paused', false),
  last = Date.now();
