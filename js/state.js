/* Settle & Roll — App mode, settings (S) and game state (G), saved on this phone
 *
 * The app has two modes and each keeps its own saved game:
 *   'local'  – one phone shared by everyone (pass and play, works offline)
 *   'online' – everyone uses their own phone inside a room
 */
'use strict';

let APPMODE = load('ccd-appmode', null); // null until the player picks a mode
const modeKey = base => (APPMODE === 'online' ? base + '-online' : base);

/* Options that belong to this phone, not to a game (shared by both modes). */
const DEVICE_KEYS = ['snd', 'vib', 'awake', 'ann'];

const defaultSettings = () => ({
  n: 4,
  secs: 90,
  names: DEF.slice(),
  colors: COLORS.slice(0, 6),
  mode: 'random', // dice: 'random' or 'balanced'
  evt: false,
  sbp: false,
  auto: false,
  target: 10,
  scen: 'base',
  snd: true,
  vib: true,
  awake: true,
  ann: true,
});

let S;
let G;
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

/* Load the settings and game of the current mode. */
function loadState() {
  S = { ...defaultSettings(), ...load(modeKey('ccd-set'), {}) };
  const device = load('ccd-device', {});
  DEVICE_KEYS.forEach(k => {
    if (device[k] != null) S[k] = device[k];
  });
  G = null;
  const saved = load(modeKey('ccd-game'), null);
  G = saved ? { ...fresh(), ...saved } : fresh();
}

function storeS() {
  save(modeKey('ccd-set'), S);
  const device = {};
  DEVICE_KEYS.forEach(k => (device[k] = S[k]));
  save('ccd-device', device);
}

function storeG() {
  save(modeKey('ccd-game'), G);
}

loadState();
let paused = load('ccd-paused', false),
  last = Date.now();
