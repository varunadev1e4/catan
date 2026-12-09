/* Settle & Roll — Online rooms (Supabase): create, join, admin approval, sync */
'use strict';

/* ---------- online play ---------- */
let devSecret = load('ccd-secret', null);
if (!devSecret) {
  const a = new Uint8Array(24);
  crypto.getRandomValues(a);
  devSecret = [...a].map(x => x.toString(16).padStart(2, '0')).join('');
  save('ccd-secret', devSecret);
}
let devId = '';
const idReady = (async () => {
  try {
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(devSecret));
    devId = [...new Uint8Array(h)]
      .map(x => x.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 16);
  } catch (e) {
    devId = '';
  }
})();
let ON = load('ccd-online', { url: '', key: '', code: '' });
const CFG = window.CATAN_CONFIG || {};
const BUILT = !!(CFG.supabaseUrl && CFG.supabaseKey && !/PASTE/i.test(CFG.supabaseUrl + CFG.supabaseKey));
if (BUILT) {
  ON.url = CFG.supabaseUrl.trim();
  ON.key = CFG.supabaseKey.trim();
}
let sb = null,
  ch = null,
  room = null,
  applying = false,
  upT = null,
  peers = [],
  netState = 'off';
const SHARED = ['n', 'secs', 'names', 'colors', 'mode', 'evt', 'sbp', 'auto', 'target', 'scen'];
const pickS = () => {
  const o = {};
  SHARED.forEach(k => (o[k] = S[k]));
  return o;
};
const isHost = () => !room || room.host === devId;
const EMPTY6 = () => [null, null, null, null, null, null];
const myIdx = () => (room && room.seats ? room.seats.indexOf(devId) : -1);
const meOk = () => {
  const i = myIdx();
  return i >= 0 && i < S.n;
};
const meName = () => (meOk() ? S.names[myIdx()] : isHost() ? 'Banker' : '');
/* Who may do what in an online room.
 *  'turn'  – roll, next, back, undo: only the phone of the player whose turn it is.
 *            The admin may step in only when that player's phone is offline or has left,
 *            so a game never gets stuck.
 *  others  – setup, scores, board, start/new game: only the admin.
 */
function can(kind) {
  if (!room) return true;
  if (kind === 'turn') {
    if (meOk() && myIdx() === G.cur) return true;
    if (!isHost()) return false;
    const phone = room.seats[G.cur];
    return !phone || !peers.some(p => p.dev === phone);
  }
  return isHost();
}
function deny(kind) {
  toast(
    kind === 'turn'
      ? meOk() || isHost()
        ? `It is ${S.names[G.cur]}'s turn — only their phone can roll and pass the turn`
        : 'First join the room as a player (Room tab)'
      : kind === 'score'
        ? 'Only the admin can change scores'
        : 'Only the admin can do this',
  );
}
let toastT = null;
function toast(m) {
  const t = $('toast');
  t.textContent = m;
  t.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => (t.hidden = true), 2400);
}
function loadScript(srcs) {
  return new Promise((res, rej) => {
    const one = i => {
      if (i >= srcs.length) return rej(new Error('load'));
      const sc = document.createElement('script');
      sc.src = srcs[i];
      sc.onload = res;
      sc.onerror = () => {
        sc.remove();
        one(i + 1);
      };
      document.head.appendChild(sc);
    };
    one(0);
  });
}
async function client() {
  if (sb) return sb;
  if (!window.supabase)
    await loadScript([
      'vendor/supabase.js',
      'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js',
    ]);
  sb = window.supabase.createClient(ON.url.trim(), ON.key.trim(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return sb;
}
const newCode = () => {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let c = '';
  for (let i = 0; i < 6; i++) c += A[Math.floor(Math.random() * A.length)];
  return c;
};
function packed() {
  G.paused = paused;
  G.at = Date.now();
  return { S: pickS(), G, host: room.host, seats: room.seats };
}
const fnMissing = e =>
  /PGRST202|42883|42P01|could not find the function|schema cache|does not exist/i.test(
    (e.code || '') + ' ' + (e.message || ''),
  );
function errMsg(e) {
  return fnMissing(e)
    ? 'Run the new SQL step in Supabase (see the guide below)'
    : /fetch|network/i.test(e.message || '')
      ? 'Cannot reach Supabase — check the URL and internet'
      : /api key|jwt|401/i.test(e.message || '')
        ? 'Wrong key — use the anon / publishable key'
        : 'Error: ' + (e.message || 'unknown');
}
let rfT = null;
function sync() {
  if (!room || applying || !(isHost() || meOk())) return;
  G.ver = (G.ver || 0) + 1;
  clearTimeout(upT);
  upT = setTimeout(saveNow, 120);
}
async function saveNow() {
  if (!room || !sb) return;
  try {
    const { data, error } = await sb.rpc('room_save', {
      p_code: room.code,
      p_state: packed(),
      p_secret: devSecret,
    });
    if (error) {
      setNet('bad', errMsg(error));
      return;
    }
    if (data === false) {
      refetch();
      return;
    }
    if (netState !== 'ok') setNet('ok', 'Online · ' + room.code);
    try {
      if (ch) ch.send({ type: 'broadcast', event: 's', payload: { v: G.ver } });
    } catch (e) {}
  } catch (e) {
    setNet('wait', 'Reconnecting…');
  }
}
function apply(data, from, force) {
  if (!data || !data.G || !room) return;
  const inc = data.G,
    iv = inc.ver || 0,
    lv = G.ver || 0;
  if (!force && iv <= lv) return;
  const o = {
    cur: G.cur,
    setup: G.setup,
    sbp: G.sbp,
    round: G.round,
    rid: G.rid || 0,
    won: G.won,
    saved: G.saved,
    start: G.start,
    hl: G.hist.length,
  };
  SHARED.forEach(k => {
    if (data.S && data.S[k] != null) S[k] = data.S[k];
  });
  storeS();
  const oldMe = myIdx(),
    oldHost = isHost();
  if (data.host) room.host = data.host;
  if (Array.isArray(data.seats)) room.seats = data.seats;
  G = { ...fresh(), ...inc };
  paused = !!inc.paused;
  const el = Math.max(0, Math.min(6 * 3600e3, Date.now() - (inc.at || Date.now())));
  if (!paused && el > 1500) {
    G.game += el;
    G.tot[G.cur] += el;
    if (S.secs) G.left -= el;
    else G.turnUp = (G.turnUp || 0) + el;
  }
  const newGame = G.start !== o.start;
  if (newGame || ((G.rid || 0) === o.rid && G.hist.length < o.hl)) {
    $('dice').innerHTML = '';
    $('banner').classList.remove('show');
    $('seven').hidden = true;
  }
  applying = true;
  renderSetup();
  render();
  renderOnline();
  applying = false;
  setNet(netState, $('onState').textContent);
  if (myIdx() !== oldMe) {
    $('waitModal').hidden = true;
    if (meOk()) {
      toast('Admin allowed it. You are ' + S.names[myIdx()]);
      buzz(80);
    } else if (oldMe >= 0) {
      toast('The admin removed you from the game');
    }
  }
  if (isHost() && !oldHost) toast('This phone is now the admin');
  if (force) return;
  if (!newGame && (G.rid || 0) > o.rid && G.hist[0]) remoteRoll();
  const tk = `${G.cur}|${G.setup}|${G.sbp}|${G.round}`,
    ok = `${o.cur}|${o.setup}|${o.sbp}|${o.round}`;
  if (tk !== ok) {
    $('banner').classList.remove('show');
    $('seven').hidden = true;
    $('turnBox').classList.remove('shake');
    lastSec = null;
    const mine = meOk() && myIdx() === G.cur;
    if (o.setup != null && G.setup == null)
      announce('Game on!', S.names[G.cur] + ' rolls first', S.colors[G.cur], true);
    else if (G.setup != null)
      announce(
        mine ? 'Your turn, ' + S.names[G.cur] + '!' : S.names[G.cur],
        setupText(),
        S.colors[G.cur],
        mine,
      );
    else if (G.sbp) announce('Special build phase', 'Others may build now (no trading)', '#ffd23f');
    else
      announce(
        mine ? 'Your turn!' : S.names[G.cur],
        mine ? S.names[G.cur] + ', roll the dice' : 'is playing now',
        S.colors[G.cur],
        mine,
      );
    if (mine) {
      buzz([200, 80, 200]);
      beep(520, 0.08);
      setTimeout(() => beep(780, 0.1), 90);
    }
  }
  if (G.won && !o.won && G.winner != null) winner(G.winner);
  if (G.saved && !o.saved && G.winner != null) recordHistory(G.winner);
}
function remoteRoll() {
  const r = G.hist[0];
  rolling = true;
  $('sum').textContent = '…';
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
    drawDice(r.a, r.b, r.e);
    rolling = false;
    $('sum').textContent = r.s;
    $('sum').classList.toggle('hot', r.s === 7);
    if (r.s === 7) {
      beep(180, 0.35, 'sawtooth');
      buzz([120, 60, 120]);
    } else beep(660, 0.12, 'triangle');
    $('seven').hidden = r.s !== 7;
    const bn = $('banner');
    bn.textContent = G.msg || '';
    bn.classList.toggle('show', !!G.msg);
  }, 640);
}
function setNet(k, txt) {
  netState = k;
  const st = $('onState');
  st.textContent = txt;
  st.className = 'stat ' + (k === 'ok' ? 'ok' : k === 'wait' ? 'wait' : k === 'bad' ? 'bad' : '');
  const c = $('netChip');
  c.hidden = !room;
  $('liveDot').hidden = !(room && k === 'ok');
  if (room)
    c.textContent =
      (k === 'ok' ? 'Online' : 'Offline') + ' · ' + room.code + (meName() ? ' · ' + meName() : '');
}
async function joinRoom(code, create) {
  code = (code || '').trim().toUpperCase();
  if (!code) return toast('Type the room code');
  await idReady;
  if (!devId) {
    setNet('bad', 'Open the app from its website (https) to play online');
    return;
  }
  setNet('wait', 'Connecting…');
  try {
    await client();
  } catch (e) {
    setNet('bad', 'Could not load the online part. Check internet.');
    return;
  }
  try {
    if (create) {
      room = { code, host: devId, seats: EMPTY6() };
      S.n = 0;
      S.names = DEF.slice();
      S.colors = COLORS.slice(0, 6);
      storeS();
      G = fresh();
      paused = false;
      G.ver = (G.ver || 0) + 1;
      const { data, error } = await sb.rpc('room_create', {
        p_code: code,
        p_state: packed(),
        p_secret: devSecret,
      });
      if (error) {
        room = null;
        setNet('bad', errMsg(error));
        return;
      }
      if (data === false) {
        room = null;
        return joinRoom(newCode(), true);
      }
    } else {
      const { data, error } = await sb.rpc('room_get', { p_code: code });
      if (error) {
        setNet('bad', errMsg(error));
        return;
      }
      if (!data) {
        setNet('bad', 'Room ' + code + ' not found');
        return;
      }
      room = { code, host: data.host, seats: Array.isArray(data.seats) ? data.seats : EMPTY6() };
      apply(data, 'db', true);
    }
  } catch (e) {
    room = null;
    setNet('bad', 'Could not connect. Check the keys and internet.');
    return;
  }
  ON.code = code;
  updateTabs();
  save('ccd-online', ON);
  if (ch) {
    try {
      sb.removeChannel(ch);
    } catch (e) {}
  }
  ch = sb.channel('catan-' + code, { config: { broadcast: { self: false }, presence: { key: devId } } });
  ch.on('broadcast', { event: 's' }, () => {
    clearTimeout(rfT);
    rfT = setTimeout(refetch, 60);
  });
  ch.on('broadcast', { event: 'req' }, ({ payload }) => {
    if (payload && isHost()) seatRequest(payload);
  });
  ch.on('broadcast', { event: 'deny' }, ({ payload }) => {
    if (payload && payload.dev === devId) {
      $('waitModal').hidden = true;
      lastReq = null;
      toast(payload.why || 'The admin said no');
    }
  });
  ch.on('presence', { event: 'sync' }, () => {
    const st = ch.presenceState();
    peers = Object.values(st)
      .map(a => a[0])
      .filter(Boolean);
    renderOnline();
  });
  ch.subscribe(async status => {
    if (status === 'SUBSCRIBED') {
      setNet('ok', 'Online · ' + code);
      track();
      refetch();
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
      if (room) setNet('wait', 'Reconnecting…');
    }
  });
  applying = true;
  renderSetup();
  render();
  applying = false;
  renderOnline();
  if (create || (!meOk() && !isHost())) askId();
}
function track() {
  try {
    if (ch) ch.track({ host: isHost(), dev: devId });
  } catch (e) {}
}
async function refetch() {
  if (!room || !sb) return;
  try {
    const { data, error } = await sb.rpc('room_get', { p_code: room.code });
    if (!error && data) apply(data, 'db');
  } catch (e) {}
}
function leave() {
  if (ch) {
    try {
      sb.removeChannel(ch);
    } catch (e) {}
  }
  ch = null;
  room = null;
  peers = [];
  updateTabs();
  ON.code = '';
  save('ccd-online', ON);
  setNet('off', 'Not connected');
  renderSetup();
  renderClock();
  renderOnline();
}
const usedColors = () => S.colors.slice(0, S.n);
const freeColor = () => COLORS.find(c => !usedColors().includes(c)) || COLORS[0];
let idColor = null,
  lastReq = null;
function askId() {
  const host = isHost();
  const mine = myIdx();
  $('idT').textContent = host ? 'You are the admin' : 'Join the game';
  $('idSub').textContent = host
    ? 'Type your name and pick your colour. If you only run the bank, tick the box below.'
    : 'Type your name. The admin will let you in and give you a colour.';
  $('idName').value = mine >= 0 ? S.names[mine] : load('ccd-myname', '');
  $('idName').disabled = false;
  $('idBanker').checked = host && mine < 0 && S.n > 0;
  $('idBankerRow').hidden = !host;
  $('idColWrap').hidden = !host;
  $('idWatch').hidden = host;
  idColor = mine >= 0 ? S.colors[mine] : idColor && !usedColors().includes(idColor) ? idColor : freeColor();
  drawIdColors();
  $('idModal').hidden = false;
  setTimeout(() => {
    try {
      $('idName').focus();
    } catch (e) {}
  }, 60);
}
function drawIdColors() {
  const mine = myIdx();
  $('idColors').innerHTML = COLORS.map(c => {
    const taken = usedColors().includes(c) && S.colors[mine] !== c;
    return `<button type="button" data-c="${c}" class="${c === idColor ? 'on' : ''}" style="background:${c}"${taken ? ' disabled' : ''} aria-label="Colour"></button>`;
  }).join('');
}
$('idColors').addEventListener('click', e => {
  const b = e.target.closest('button[data-c]');
  if (b && !b.disabled) {
    idColor = b.dataset.c;
    drawIdColors();
  }
});
$('idBanker').onchange = e => {
  $('idColWrap').hidden = e.target.checked;
  $('idName').disabled = e.target.checked;
};
function addPlayer(name, color, dev) {
  const i = S.n;
  S.names[i] = name;
  S.colors[i] = color;
  room.seats[i] = dev;
  S.n = i + 1;
  return i;
}
function removePlayer(i) {
  S.names.splice(i, 1);
  S.names.push('Player ' + (S.names.length + 1));
  S.colors.splice(i, 1);
  S.colors.push(freeColor());
  room.seats.splice(i, 1);
  room.seats.push(null);
  S.n = Math.max(0, S.n - 1);
  if (G.cur >= S.n) G.cur = 0;
}
function sameName(a, b) {
  return (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();
}
function afterSeats() {
  storeS();
  track();
  renderSetup();
  render();
  renderOnline();
  setNet(netState, $('onState').textContent);
}
$('idGo').onclick = () => {
  if (!room) return;
  const host = isHost();
  const banker = host && $('idBanker').checked;
  const name = $('idName').value.trim().slice(0, 16);
  const mine = myIdx();
  if (!banker && !name) return toast('Type your name');
  if (!banker && [...Array(S.n).keys()].some(i => i !== mine && sameName(S.names[i], name) && room.seats[i]))
    return toast('Someone in this room already uses that name');
  if (name) save('ccd-myname', name);
  $('idModal').hidden = true;
  if (host) {
    if (banker) {
      if (mine >= 0) {
        if (G.started) return toast('The game has started. You stay a player.');
        removePlayer(mine);
      }
      afterSeats();
      toast('You are the banker and admin');
      return;
    }
    if (mine >= 0) {
      S.names[mine] = name;
      S.colors[mine] = idColor;
    } else {
      if (G.started) return toast('The game has already started');
      if (S.n >= 6) return toast('The room is full (6 players)');
      addPlayer(name, idColor, devId);
    }
    afterSeats();
    toast('You are ' + name + ' and the admin');
    return;
  }
  lastReq = { dev: devId, name };
  try {
    ch.send({ type: 'broadcast', event: 'req', payload: lastReq });
  } catch (err) {}
  $('waitName').textContent = name;
  $('waitModal').hidden = false;
};
$('idWatch').onclick = () => {
  $('idModal').hidden = true;
  toast('Watching only. Tap "Join as a player" in the Phones tab any time.');
};
let reqQ = [],
  reqColor = null;
function seatRequest(r) {
  if (!r || !r.dev || !r.name) return;
  if (room.seats.includes(r.dev)) return;
  r.name = String(r.name).trim().slice(0, 16);
  if (!r.name) return;
  reqQ = reqQ.filter(q => q.dev !== r.dev);
  reqQ.push(r);
  showReq();
}
function reqPlan(r) {
  const back = [...Array(S.n).keys()].find(i => !room.seats[i] && sameName(S.names[i], r.name));
  if (back != null) return { back, ok: true, msg: `<b>${esc(r.name)}</b> wants to come back to the game.` };
  if ([...Array(S.n).keys()].some(i => sameName(S.names[i], r.name)))
    return {
      ok: false,
      msg: `<b>${esc(r.name)}</b> wants to join, but another phone already uses this name. Reject, and ask them to use a different name.`,
    };
  if (G.started)
    return {
      ok: false,
      msg: `<b>${esc(r.name)}</b> wants to join, but the game has already started. Start a new game to add players.`,
    };
  if (S.n >= 6)
    return { ok: false, msg: `<b>${esc(r.name)}</b> wants to join, but the room is full (6 players).` };
  return { ok: true, msg: `<b>${esc(r.name)}</b> wants to join the game.<br>Only allow people you know.` };
}
function showReq() {
  const r = reqQ[0];
  if (!r) {
    $('reqModal').hidden = true;
    return;
  }
  const plan = reqPlan(r);
  $('reqText').innerHTML = plan.msg;
  $('reqAllow').disabled = !plan.ok;
  const pick = plan.back == null && plan.ok;
  $('reqColWrap').hidden = !pick;
  reqColor = pick ? freeColor() : null;
  const draw = () => {
    $('reqColors').innerHTML = COLORS.map(
      c =>
        `<button type="button" data-c="${c}" class="${c === reqColor ? 'on' : ''}" style="background:${c}"${usedColors().includes(c) ? ' disabled' : ''} aria-label="Colour"></button>`,
    ).join('');
    $('reqDot').style.background = plan.back != null ? S.colors[plan.back] : reqColor || '#ccc';
  };
  draw();
  $('reqColors').onclick = e => {
    const b = e.target.closest('button[data-c]');
    if (b && !b.disabled) {
      reqColor = b.dataset.c;
      draw();
    }
  };
  $('reqModal').hidden = false;
  beep(880, 0.12, 'triangle');
  buzz([80, 40, 80]);
}
$('waitAgain').onclick = () => {
  if (lastReq) {
    try {
      ch.send({ type: 'broadcast', event: 'req', payload: lastReq });
    } catch (err) {}
    toast('Asked again');
  }
};
$('waitCancel').onclick = () => {
  $('waitModal').hidden = true;
  lastReq = null;
  askId();
};
$('reqAllow').onclick = () => {
  const r = reqQ.shift();
  if (r) {
    const plan = reqPlan(r);
    if (plan.ok) {
      if (plan.back != null) room.seats[plan.back] = r.dev;
      else addPlayer(r.name, reqColor || freeColor(), r.dev);
      afterSeats();
      toast(r.name + ' joined');
    }
  }
  showReq();
};
$('reqDeny').onclick = () => {
  const r = reqQ.shift();
  if (r) {
    try {
      ch.send({ type: 'broadcast', event: 'deny', payload: { dev: r.dev } });
    } catch (err) {}
  }
  showReq();
};
const invite = () =>
  location.href.split('#')[0] +
  '#join=' +
  room.code +
  (BUILT ? '' : '&u=' + encodeURIComponent(ON.url.trim()) + '&k=' + encodeURIComponent(ON.key.trim()));
const SQL = `-- Settle & Roll: secure rooms (safe to run again)
create table if not exists public.catan_games (
  code text primary key,
  state jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.catan_games enable row level security;
drop policy if exists "anyone can read games" on public.catan_games;
drop policy if exists "anyone can create games" on public.catan_games;
drop policy if exists "anyone can update games" on public.catan_games;
revoke all on table public.catan_games from anon, authenticated;
create extension if not exists pgcrypto with schema extensions;

create or replace function public.room_dev_id(p_secret text) returns text
language sql immutable set search_path = '' as $f$
  select left(encode(extensions.digest(p_secret, 'sha256'), 'hex'), 16)
$f$;

create or replace function public.room_get(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $f$
  select state from public.catan_games where code = upper(p_code)
$f$;

create or replace function public.room_create(p_code text, p_state jsonb, p_secret text) returns boolean
language plpgsql security definer set search_path = '' as $f$
begin
  if length(p_secret) < 20 or length(p_code) < 6 or octet_length(p_state::text) > 300000 then return false; end if;
  insert into public.catan_games(code, state)
  values (upper(p_code), p_state || jsonb_build_object('host', public.room_dev_id(p_secret)));
  return true;
exception when unique_violation then return false;
end $f$;

create or replace function public.room_save(p_code text, p_state jsonb, p_secret text) returns boolean
language plpgsql security definer set search_path = '' as $f$
declare cur jsonb; me text := public.room_dev_id(p_secret); new_state jsonb;
begin
  if octet_length(p_state::text) > 300000 then return false; end if;
  select state into cur from public.catan_games where code = upper(p_code) for update;
  if cur is null then return false; end if;
  if coalesce((p_state->'G'->>'ver')::bigint, 0) <= coalesce((cur->'G'->>'ver')::bigint, 0) then return false; end if;
  if (cur->>'host') = me then
    new_state := p_state;
    if coalesce(new_state->>'host', '') <> me
       and not coalesce((new_state->'seats') ? (new_state->>'host'), false) then
      new_state := new_state || jsonb_build_object('host', me);
    end if;
  elsif coalesce((cur->'seats') ? me, false) then
    new_state := p_state || jsonb_build_object('host', cur->'host', 'seats', cur->'seats', 'S', cur->'S');
  else
    return false;
  end if;
  update public.catan_games set state = new_state, updated_at = now() where code = upper(p_code);
  return true;
end $f$;

revoke all on function public.room_dev_id(text) from public, anon, authenticated;
grant execute on function public.room_get(text) to anon, authenticated;
grant execute on function public.room_create(text, jsonb, text) to anon, authenticated;
grant execute on function public.room_save(text, jsonb, text) to anon, authenticated;
notify pgrst, 'reload schema';`;
const GUIDE = `<details class="guide"${ON.url ? '' : ' open'}><summary>How to set up Supabase (one time, about 5 minutes)</summary><ol>
<li>Go to <a href="https://supabase.com" target="_blank" rel="noopener">supabase.com</a>, sign in and make a <b>New project</b> (the free plan is enough).</li>
<li>Open <b>SQL Editor</b> → <b>New query</b>. Paste the code below and press <b>Run</b>.</li>
<li>Open <b>Project Settings</b> → <b>API Keys</b>. Copy the <b>Project URL</b> and the <b>anon / publishable key</b> (never the secret key).</li>
<li>Paste both here and tap <b>Save</b>. Then tap <b>Create room</b>.</li></ol>
<pre class="sql">${esc(SQL)}</pre><button class="btn" data-a="copySql">Copy SQL</button>
<p class="mute" style="font-size:14px">Your friends do not need to do this. They just open your invite link or scan the QR code.</p></details>`;
async function renderOnline() {
  const b = $('onBody');
  if (!ON.url || !ON.key) {
    b.innerHTML = `<p style="margin-top:0">Everyone sees the same dice, timer, board and scores on their own phone. Each player rolls on their own turn. The person who creates the room is the admin: they set up the game, enter the points and allow each phone to join.</p>${GUIDE}
  <div class="ongrid"><label class="fld"><b>Project URL</b><input id="sUrl" placeholder="https://abcd.supabase.co" autocomplete="off"></label><label class="fld"><b>anon / publishable key</b><input id="sKey" placeholder="eyJ… or sb_publishable_…" autocomplete="off"></label></div>
  <div class="opt"><button class="btn y" data-a="saveKeys">Save</button></div>`;
    return;
  }
  if (!room) {
    b.innerHTML = `<div class="ongrid"><div><h3>Start a shared game</h3><p class="mute" style="margin-top:0">This phone becomes the <b>admin</b>. You play as one of the players, or only as the banker in a bigger group. Type the names in Setup first, then create the room.</p><button class="btn y big" data-a="create">Create room</button></div>
  <div><h3>Join a friend's game</h3><label class="fld"><b>Room code</b><input id="jCode" maxlength="6" placeholder="ABCDE" autocapitalize="characters" autocomplete="off" style="text-transform:uppercase;letter-spacing:.1em"></label><button class="btn g" data-a="join">Join</button></div></div>
  ${BUILT ? '' : GUIDE + '<div class="opt" style="margin-top:8px"><button class="btn" data-a="keys">Change Supabase keys</button></div>'}`;
    return;
  }
  const host = isHost();
  const fileWarn =
    location.protocol === 'file:'
      ? '<p class="hostnote">Invite links work only when the app is online (for example on Netlify). Friends can still type the room code and keys.</p>'
      : '';
  const online = new Set(peers.map(p => p.dev));
  const adminOn = online.has(room.host);
  const plist =
    (S.n ? '' : '<p class="mute">No players yet. Share the code or QR so friends can join.</p>') +
    S.names
      .slice(0, S.n)
      .map((n, i) => {
        const d = room.seats[i];
        const st = !d
          ? '<span class="mute">left the room</span>'
          : d === devId
            ? '<span class="mute">this phone</span>'
            : online.has(d)
              ? '<span class="ok2">connected</span>'
              : '<span class="mute">offline</span>';
        return `<div class="peer">${host ? `<button class="dotb" data-col="${i}" style="background:${S.colors[i]}" aria-label="Change colour of ${esc(n)}"></button>` : `<span class="dot" style="background:${S.colors[i]}"></span>`}<b>${esc(n)}</b>${d && d === room.host ? ' <span class="mute">(admin)</span>' : ''} · ${st}${host && d !== devId ? `${d ? `<button class="mini" data-admin="${i}">Make admin</button>` : ''}<button class="mini" data-free="${i}">Remove</button>` : ''}</div>`;
      })
      .join('') +
    (room.seats.includes(room.host)
      ? ''
      : `<div class="peer"><span class="dot" style="background:#ffd23f"></span><b>Banker</b> <span class="mute">(admin, not playing)</span> · ${adminOn ? '<span class="ok2">connected</span>' : '<span class="mute">offline</span>'}</div>`) +
    `<p class="mute" style="font-size:14px;margin:8px 0 0">${peers.length} phone${peers.length === 1 ? '' : 's'} connected${peers.length > room.seats.filter(Boolean).length + (room.seats.includes(room.host) ? 0 : 1) ? ' (some are watching)' : ''}.</p>`;
  b.innerHTML = `${fileWarn}<div class="ongrid"><div><div class="mute">Room code</div><div class="code">${esc(room.code)}</div><div class="qr" id="qr"><span class="mute">QR code…</span></div><div class="link" id="lnk"></div><div class="opt" style="margin-top:8px"><button class="btn y" data-a="copy">Copy invite link</button></div></div>
  <div><h3>This phone is</h3><div class="opt"><button class="btn" data-a="who">${meOk() ? esc(S.names[myIdx()]) : host ? 'Banker (not playing)' : 'Join as a player'}</button>${host ? '<span class="mute">You are the admin</span>' : ''}</div>
  <h3 style="margin-top:16px">Players and phones</h3>${plist}
  <div class="opt" style="margin-top:14px"><button class="btn p" data-a="leave">Leave room</button></div></div></div>`;
  const link = invite();
  $('lnk').textContent = link;
  try {
    if (!window.qrcode)
      await loadScript(['vendor/qrcode.js', 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js']);
    const q = window.qrcode(0, 'L');
    q.addData(link);
    q.make();
    if ($('qr')) $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  } catch (e) {
    if ($('qr')) $('qr').innerHTML = '<span class="mute">Use the link or code</span>';
  }
}
let takeT = 0;
$('onBody').addEventListener('click', async e => {
  const b = e.target.closest('button[data-a]');
  if (!b) return;
  const a = b.dataset.a;
  if (a === 'saveKeys') {
    const u = $('sUrl').value.trim(),
      k = $('sKey').value.trim();
    if (!/^https:\/\/.+/.test(u) || k.length < 20) return toast('Check the URL and key');
    ON.url = u;
    ON.key = k;
    sb = null;
    save('ccd-online', ON);
    renderOnline();
    toast('Saved');
  } else if (a === 'keys') {
    ON.url = '';
    ON.key = '';
    sb = null;
    save('ccd-online', ON);
    renderOnline();
  } else if (a === 'copySql') {
    try {
      await navigator.clipboard.writeText(SQL);
      toast('SQL copied');
    } catch (err) {
      toast('Select the code and copy it');
    }
  } else if (a === 'create') {
    b.disabled = true;
    await joinRoom(newCode(), true);
    b.disabled = false;
  } else if (a === 'join') {
    await joinRoom($('jCode').value, false);
  } else if (a === 'copy') {
    try {
      await navigator.clipboard.writeText(invite());
      toast('Invite link copied — send it on WhatsApp');
    } catch (err) {
      toast('Press and hold the link to copy it');
    }
  } else if (a === 'who') {
    if (meOk() && !isHost()) return toast('Ask the admin if you want to change your name or colour');
    askId();
  } else if (a === 'leave') leave();
});
$('onBody').addEventListener('click', e => {
  const ba = e.target.closest('button[data-admin]');
  if (ba && isHost()) {
    const i = +ba.dataset.admin;
    const d = room.seats[i];
    if (!d) return;
    if (ba.dataset.ok !== '1') {
      ba.dataset.ok = '1';
      ba.textContent = 'Tap again';
      setTimeout(() => {
        ba.dataset.ok = '';
        ba.textContent = 'Make admin';
      }, 3000);
      return;
    }
    G.ver = (G.ver || 0) + 1;
    room.host = d;
    saveNow();
    track();
    renderSetup();
    renderOnline();
    renderClock();
    toast(S.names[i] + ' is the admin now');
    return;
  }
  const bc = e.target.closest('button[data-col]');
  if (bc && isHost()) {
    const i = +bc.dataset.col;
    const free = COLORS.filter(c => !usedColors().includes(c));
    if (!free.length) return toast('No free colours');
    const k = COLORS.indexOf(S.colors[i]);
    const nx = COLORS.slice(k + 1)
      .concat(COLORS.slice(0, k))
      .find(c => free.includes(c));
    S.colors[i] = nx;
    afterSeats();
    sync();
    return;
  }
  const b = e.target.closest('button[data-free]');
  if (!b || !isHost()) return;
  const i = +b.dataset.free;
  const nm = S.names[i];
  if (b.dataset.ok !== '1') {
    b.dataset.ok = '1';
    b.textContent = 'Tap again';
    setTimeout(() => {
      b.dataset.ok = '';
      b.textContent = 'Remove';
    }, 3000);
    return;
  }
  if (G.started) {
    room.seats[i] = null;
    toast(nm + ' was removed. They can come back with the same name.');
  } else {
    removePlayer(i);
    toast(nm + ' was removed');
  }
  afterSeats();
  sync();
});
$('onBody').addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'jCode') {
    e.preventDefault();
    joinRoom(e.target.value, false);
  }
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refetch();
});
setInterval(() => {
  if (room && !document.hidden) refetch();
}, 15000);
function startOnline() {
  const h = location.hash;
  if (h.startsWith('#join=')) {
    const q = new URLSearchParams(h.slice(1));
    const code = q.get('join'),
      u = q.get('u'),
      k = q.get('k');
    if (u && k && !BUILT) {
      ON.url = u;
      ON.key = k;
      sb = null;
      save('ccd-online', ON);
    }
    try {
      history.replaceState(null, '', location.href.split('#')[0] + '#room');
    } catch (e) {}
    if (code) {
      showTab('room');
      joinRoom(code, false);
      return;
    }
  }
  if (ON.code && ON.url && ON.key) joinRoom(ON.code, false);
  else {
    setNet('off', 'Not connected');
    renderOnline();
  }
}
