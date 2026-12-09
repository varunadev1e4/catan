/* Settle & Roll — Board generator, pieces and Catan placement rules */
'use strict';

/* ---------- board generator ---------- */
const TILE = {
  wood: ['Wood', '#2d6a4f'],
  brick: ['Brick', '#c0582c'],
  sheep: ['Sheep', '#8ccf5c'],
  wheat: ['Wheat', '#f2c14e'],
  ore: ['Ore', '#8d99ae'],
  desert: ['Desert', '#e9d8a6'],
  gold: ['Gold', '#e0b000'],
  sea: ['Sea', '#2a7fbf'],
};
const NUMS18 = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
const NUMS28 = [2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12];
const BV = {
  b4: {
    n: 'Base game · 3–4 players',
    rows: [3, 4, 5, 4, 3],
    tiles: { wood: 4, sheep: 4, wheat: 4, brick: 3, ore: 3, desert: 1 },
    nums: NUMS18,
    ports: ['any', 'any', 'any', 'any', 'wood', 'brick', 'sheep', 'wheat', 'ore'],
  },
  b6: {
    n: 'Base + 5–6 player extension',
    rows: [3, 4, 5, 6, 5, 4, 3],
    tiles: { wood: 6, sheep: 6, wheat: 6, brick: 5, ore: 5, desert: 2 },
    nums: NUMS28,
    ports: ['any', 'any', 'any', 'any', 'any', 'wood', 'brick', 'sheep', 'sheep', 'wheat', 'ore'],
  },
  s4: {
    n: 'Seafarers islands · 3–4 players',
    grid: [9, 7],
    land: { wood: 5, sheep: 5, wheat: 5, brick: 4, ore: 4, gold: 2 },
    seeds: 3,
  },
  s6: {
    n: 'Seafarers islands · 5–6 players',
    grid: [10, 8],
    land: { wood: 7, sheep: 7, wheat: 7, brick: 5, ore: 5, gold: 2 },
    seeds: 4,
  },
};
const shuffle = a => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const W = Math.sqrt(3);
function layout(v) {
  const c = BV[v],
    P = [];
  if (c.rows) {
    const mx = Math.max(...c.rows);
    c.rows.forEach((n, r) => {
      for (let k = 0; k < n; k++) P.push({ x: (k + (mx - n) / 2) * W, y: r * 1.5 });
    });
  } else {
    const [cols, rows] = c.grid;
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < cols; k++) P.push({ x: (k + (r % 2 ? 0.5 : 0)) * W, y: r * 1.5 });
  }
  P.forEach(
    (p, i) =>
      (p.nb = P.map((q, j) => j).filter(j => j !== i && Math.hypot(P[j].x - p.x, P[j].y - p.y) < W * 1.1)),
  );
  return P;
}
function genBoard(v, o) {
  const c = BV[v],
    P = layout(v);
  let best = null;
  for (let tries = 0; tries < 4000; tries++) {
    let t;
    if (c.rows) {
      t = shuffle(Object.entries(c.tiles).flatMap(([k, n]) => Array(n).fill(k)));
    } else {
      const total = Object.values(c.land).reduce((a, b) => a + b, 0);
      const isl = P.map(() => -1);
      const edge = i => P[i].nb.length < 6;
      const far = [];
      shuffle(P.map((_, i) => i).filter(i => !edge(i))).forEach(i => {
        if (far.length < c.seeds && far.every(j => Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y) > W * 2.6))
          far.push(i);
      });
      far.forEach((i, k) => (isl[i] = k));
      let size = far.length,
        guard = 0;
      while (size < total && guard++ < 8000) {
        const k = guard % far.length;
        const mine = P.map((_, i) => i).filter(i => isl[i] === k);
        const from = mine[Math.floor(Math.random() * mine.length)];
        const cand = P[from].nb.filter(
          j => isl[j] < 0 && !edge(j) && P[j].nb.every(q => isl[q] < 0 || isl[q] === k),
        );
        if (cand.length) {
          isl[cand[Math.floor(Math.random() * cand.length)]] = k;
          size++;
        }
      }
      const land = new Set(P.map((_, i) => i).filter(i => isl[i] >= 0));
      const bag = shuffle(Object.entries(c.land).flatMap(([k, n]) => Array(n).fill(k)));
      t = P.map((_, i) => (land.has(i) ? bag.pop() || 'sea' : 'sea'));
    }
    const numIdx = t.map((k, i) => (k !== 'desert' && k !== 'sea' ? i : -1)).filter(i => i >= 0);
    let pool = c.nums
      ? shuffle(c.nums.slice())
      : shuffle(Array.from({ length: numIdx.length }, (_, k) => NUMS18[k % 18]));
    const n = t.map(() => 0);
    numIdx.forEach((i, k) => (n[i] = pool[k]));
    let ok = true;
    for (let i = 0; i < P.length && ok; i++) {
      if (!n[i]) continue;
      for (const j of P[i].nb) {
        if (!n[j]) continue;
        if (o.red && (n[i] === 6 || n[i] === 8) && (n[j] === 6 || n[j] === 8)) {
          ok = false;
          break;
        }
        if (o.same && n[i] === n[j]) {
          ok = false;
          break;
        }
      }
    }
    if (ok && o.res) {
      for (let i = 0; i < P.length && ok; i++) {
        const k = t[i];
        if (k === 'sea' || k === 'desert') continue;
        const same = P[i].nb.filter(j => t[j] === k);
        if (same.length >= 2) ok = false;
        else if (same.length === 1 && P[same[0]].nb.some(j => j !== i && t[j] === k)) ok = false;
      }
    }
    best = { v, t, n };
    if (ok) break;
  }
  if (c.ports) {
    const cx = P.reduce((a, p) => a + p.x, 0) / P.length,
      cy = P.reduce((a, p) => a + p.y, 0) / P.length;
    const edges = [];
    P.forEach((p, i) => {
      for (let k = 0; k < 6; k++) {
        const a = (k * 60 * Math.PI) / 180;
        const nx = p.x + W * Math.cos(a),
          ny = p.y + W * Math.sin(a);
        if (!P.some(q => Math.hypot(q.x - nx, q.y - ny) < 0.2))
          edges.push({ i, k, ang: Math.atan2(p.y + Math.sin(a) - cy, p.x + Math.cos(a) - cx) });
      }
    });
    edges.sort((a, b) => a.ang - b.ang);
    const kinds = shuffle(c.ports.slice());
    const step = edges.length / kinds.length,
      off = Math.random() * step;
    best.ports = kinds.map((kd, m) => {
      const e = edges[Math.floor(off + m * step) % edges.length];
      return { i: e.i, k: e.k, t: kd };
    });
  }
  return best;
}
function hexPath(x, y, r) {
  return [0, 1, 2, 3, 4, 5]
    .map(k => {
      const a = ((k * 60 - 30) * Math.PI) / 180;
      return (x + r * Math.cos(a)).toFixed(2) + ',' + (y + r * Math.sin(a)).toFixed(2);
    })
    .join(' ');
}
function drawBoard() {
  const b = G.board,
    svg = $('boardSvg');
  $('bVer').value = b ? b.v : $('bVer').value;
  if (!b) {
    svg.setAttribute('viewBox', '0 0 10 4');
    svg.innerHTML =
      '<text x="5" y="2.2" text-anchor="middle" font-size=".5" fill="#fff" font-family="Fredoka,sans-serif">Tap “Make a new board”</text>';
    $('bLeg').innerHTML = '';
    $('bNote').textContent = '';
    return;
  }
  const P = layout(b.v),
    c = BV[b.v];
  const S1 = 1,
    xs = P.map(p => p.x),
    ys = P.map(p => p.y);
  const pad = c.ports ? 2.2 : 1.2;
  const minX = Math.min(...xs) - pad,
    minY = Math.min(...ys) - pad,
    w = Math.max(...xs) - Math.min(...xs) + pad * 2,
    h = Math.max(...ys) - Math.min(...ys) + pad * 2;
  svg.setAttribute('viewBox', `${minX.toFixed(2)} ${minY.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`);
  let out = '';
  P.forEach((p, i) => {
    const k = b.t[i];
    if (k === 'sea') {
      out += `<polygon points="${hexPath(p.x, p.y, 0.98)}" fill="#3b8fd0" stroke="#2a7fbf" stroke-width=".06"/>`;
      return;
    }
    out += `<polygon points="${hexPath(p.x, p.y + 0.08, 0.96)}" fill="#26243a" opacity=".35"/><polygon points="${hexPath(p.x, p.y, 0.96)}" fill="${TILE[k][1]}" stroke="#26243a" stroke-width=".07"/>`;
    out += `<text x="${p.x.toFixed(2)}" y="${(p.y - 0.52).toFixed(2)}" text-anchor="middle" font-size=".24" font-weight="800" fill="${k === 'wheat' || k === 'sheep' || k === 'desert' || k === 'gold' ? '#26243a' : '#fff'}" font-family="Nunito,sans-serif">${TILE[k][0]}</text>`;
    const n = b.n[i];
    if (n) {
      const hot = n === 6 || n === 8,
        dots = 6 - Math.abs(7 - n);
      out += `<circle cx="${p.x.toFixed(2)}" cy="${(p.y + 0.08).toFixed(2)}" r=".4" fill="#fbf1d8" stroke="#26243a" stroke-width=".06"/><text x="${p.x.toFixed(2)}" y="${(p.y + 0.2).toFixed(2)}" text-anchor="middle" font-size="${hot ? 0.38 : 0.33}" font-family="Fredoka,sans-serif" font-weight="700" fill="${hot ? '#d62828' : '#26243a'}">${n}</text>`;
      for (let d = 0; d < dots; d++)
        out += `<circle cx="${(p.x + (d - (dots - 1) / 2) * 0.09).toFixed(2)}" cy="${(p.y + 0.33).toFixed(2)}" r=".03" fill="${hot ? '#d62828' : '#26243a'}"/>`;
    } else if (k === 'desert')
      out += `<path d="M${p.x - 0.12} ${p.y + 0.3} h.24 l-.03 -.12 a.14 .14 0 1 0 -.18 0z" fill="#3a3a48"/>`;
  });
  let po = '';
  (b.ports || []).forEach(pt => {
    const p = P[pt.i],
      a = (pt.k * 60 * Math.PI) / 180;
    const ex = p.x + 1.58 * Math.cos(a),
      ey = p.y + 1.58 * Math.sin(a);
    const a1 = a - Math.PI / 6,
      a2 = a + Math.PI / 6;
    po += `<line x1="${(p.x + Math.cos(a1)).toFixed(2)}" y1="${(p.y + Math.sin(a1)).toFixed(2)}" x2="${ex.toFixed(2)}" y2="${ey.toFixed(2)}" stroke="#f4e3c1" stroke-width=".12"/><line x1="${(p.x + Math.cos(a2)).toFixed(2)}" y1="${(p.y + Math.sin(a2)).toFixed(2)}" x2="${ex.toFixed(2)}" y2="${ey.toFixed(2)}" stroke="#f4e3c1" stroke-width=".12"/>`;
    const col = pt.t === 'any' ? '#fff' : TILE[pt.t][1];
    po += `<circle cx="${ex.toFixed(2)}" cy="${ey.toFixed(2)}" r=".5" fill="${col}" stroke="#26243a" stroke-width=".08"/><text x="${ex.toFixed(2)}" y="${(ey + 0.07).toFixed(2)}" text-anchor="middle" font-size="${pt.t === 'any' ? 0.34 : 0.26}" font-weight="800" font-family="Nunito,sans-serif" fill="#26243a">${pt.t === 'any' ? '3:1' : '2:1'}</text>${pt.t === 'any' ? '' : `<text x="${ex.toFixed(2)}" y="${(ey + 0.32).toFixed(2)}" text-anchor="middle" font-size=".2" font-weight="800" fill="#26243a" font-family="Nunito,sans-serif">${TILE[pt.t][0]}</text>`}`;
  });
  svg.innerHTML = out + po + drawPieces(P, b);
  const cnt = {};
  b.t.forEach(k => {
    if (k !== 'sea') cnt[k] = (cnt[k] || 0) + 1;
  });
  $('bLeg').innerHTML =
    Object.entries(cnt)
      .map(
        ([k, n]) =>
          `<span style="background:${TILE[k][1]};color:${k === 'wood' || k === 'brick' ? '#fff' : '#26243a'}">${n} ${TILE[k][0]}</span>`,
      )
      .join('') +
    ((b.ports || []).length
      ? `<span style="background:#fff;color:#26243a">${b.ports.length} harbors</span>`
      : '');
  $('bNote').textContent = c.rows
    ? 'Copy this layout onto your table. Red numbers (6 and 8) give the most cards. The robber starts on the desert.'
    : 'A random island map for free play (like the "New World" scenario). Use the tiles in your box; gold tiles give any card you choose. Place harbors where you like. Win at 12 points.';
}
$('genBoard').onclick = () => {
  if (!can('host')) {
    deny('host');
    return;
  }
  G.pieces = { v: {}, e: {} };
  G.robber = -1;
  G.board = genBoard($('bVer').value, {
    red: $('bRed').checked,
    same: $('bSame').checked,
    res: $('bRes').checked,
  });
  beep(660, 0.1, 'triangle');
  render();
};

/* ---------- board pieces ---------- */
const kxy = (x, y) => Math.round(x * 100) + ',' + Math.round(y * 100);
const unk = k => k.split(',').map(n => n / 100);
function corners(p) {
  return [0, 1, 2, 3, 4, 5].map(k => {
    const a = ((k * 60 - 30) * Math.PI) / 180;
    return [p.x + Math.cos(a), p.y + Math.sin(a)];
  });
}
function geom(P) {
  const V = {},
    E = {};
  P.forEach((p, i) => {
    const c = corners(p);
    c.forEach(([x, y], k) => {
      const key = kxy(x, y);
      (V[key] = V[key] || { x, y, h: [] }).h.push(i);
      const [x2, y2] = c[(k + 1) % 6];
      const mk = kxy((x + x2) / 2, (y + y2) / 2);
      (E[mk] = E[mk] || { x: (x + x2) / 2, y: (y + y2) / 2, a: [x, y], b: [x2, y2], h: [] }).h.push(i);
    });
  });
  return { V, E };
}
const pc = i => S.colors[i] || '#999';
function drawPieces(P, b) {
  const pcs = G.pieces || { v: {}, e: {} };
  let o = '';
  const g = geom(P);
  for (const k in pcs.e) {
    const e = g.E[k],
      q = pcs.e[k];
    if (!e) continue;
    const sx = e.a[0] + (e.b[0] - e.a[0]) * 0.16,
      sy = e.a[1] + (e.b[1] - e.a[1]) * 0.16,
      ex = e.b[0] - (e.b[0] - e.a[0]) * 0.16,
      ey = e.b[1] - (e.b[1] - e.a[1]) * 0.16;
    if (q.s) {
      o += `<line x1="${sx.toFixed(2)}" y1="${sy.toFixed(2)}" x2="${ex.toFixed(2)}" y2="${ey.toFixed(2)}" stroke="${pc(q.p)}" stroke-width=".07" stroke-dasharray=".12 .08"/><g transform="translate(${e.x.toFixed(2)} ${e.y.toFixed(2)})"><path d="M-.26 .02 H.26 L.16 .16 H-.16 Z" fill="${pc(q.p)}" stroke="#26243a" stroke-width=".04"/><path d="M0 .02 V-.26 L.18 -.04 Z" fill="#fff" stroke="#26243a" stroke-width=".03"/></g>`;
    } else
      o += `<line x1="${sx.toFixed(2)}" y1="${sy.toFixed(2)}" x2="${ex.toFixed(2)}" y2="${ey.toFixed(2)}" stroke="#26243a" stroke-width=".24" stroke-linecap="round"/><line x1="${sx.toFixed(2)}" y1="${sy.toFixed(2)}" x2="${ex.toFixed(2)}" y2="${ey.toFixed(2)}" stroke="${pc(q.p)}" stroke-width=".15" stroke-linecap="round"/>`;
  }
  for (const k in pcs.v) {
    const v = g.V[k],
      q = pcs.v[k];
    if (!v) continue;
    const x = v.x,
      y = v.y;
    o += q.c
      ? `<path d="M${(x - 0.3).toFixed(2)} ${(y + 0.2).toFixed(2)} V${(y - 0.04).toFixed(2)} H${(x - 0.04).toFixed(2)} V${(y - 0.17).toFixed(2)} L${(x + 0.12).toFixed(2)} ${(y - 0.32).toFixed(2)} L${(x + 0.28).toFixed(2)} ${(y - 0.17).toFixed(2)} V${(y + 0.2).toFixed(2)} Z" fill="${pc(q.p)}" stroke="#26243a" stroke-width=".05" stroke-linejoin="round"/>`
      : `<path d="M${(x - 0.19).toFixed(2)} ${(y + 0.16).toFixed(2)} V${(y - 0.03).toFixed(2)} L${x.toFixed(2)} ${(y - 0.22).toFixed(2)} L${(x + 0.19).toFixed(2)} ${(y - 0.03).toFixed(2)} V${(y + 0.16).toFixed(2)} Z" fill="${pc(q.p)}" stroke="#26243a" stroke-width=".05" stroke-linejoin="round"/>`;
  }
  if (G.robber >= 0 && P[G.robber]) {
    const p = P[G.robber];
    o += `<g transform="translate(${(p.x - 0.55).toFixed(2)} ${(p.y + 0.05).toFixed(2)})"><ellipse cx="0" cy=".28" rx=".2" ry=".07" fill="#000" opacity=".3"/><path d="M-.16 .28 Q-.18 0 -.08 -.06 A.12 .12 0 1 1 .08 -.06 Q.18 0 .16 .28 Z" fill="#3a3a48" stroke="#fff" stroke-width=".04"/></g>`;
  }
  return o;
}
const rules = () => $('rulesOn').checked;
function links(g) {
  if (g._l) return g._l;
  const vE = {};
  for (const k in g.E) {
    const e = g.E[k];
    e.va = kxy(e.a[0], e.a[1]);
    e.vb = kxy(e.b[0], e.b[1]);
    (vE[e.va] = vE[e.va] || []).push(k);
    (vE[e.vb] = vE[e.vb] || []).push(k);
  }
  g._l = vE;
  return vE;
}
const landHex = i => G.board && G.board.t[i] !== 'sea';
function myCount(p) {
  const c = { set: 0, city: 0, road: 0, ship: 0 };
  for (const k in G.pieces.v) {
    const q = G.pieces.v[k];
    if (q.p === p) c[q.c ? 'city' : 'set']++;
  }
  for (const k in G.pieces.e) {
    const q = G.pieces.e[k];
    if (q.p === p) c[q.s ? 'ship' : 'road']++;
  }
  return c;
}
function canSettle(g, k, p) {
  const vE = links(g);
  const v = g.V[k];
  if (G.pieces.v[k]) return 'Someone already built on this corner';
  if (!v.h.some(landHex)) return 'Settlements must be on land';
  const nbrs = (vE[k] || []).map(ek => {
    const e = g.E[ek];
    return e.va === k ? e.vb : e.va;
  });
  if (nbrs.some(n => G.pieces.v[n]))
    return 'Too close: no settlement can be right next to another one (distance rule)';
  const c = myCount(p);
  if (c.set >= 5) return 'You have only 5 settlements. Upgrade one to a city first';
  if (
    c.set + c.city >= 2 &&
    !(vE[k] || []).some(ek => {
      const q = G.pieces.e[ek];
      return q && q.p === p;
    })
  )
    return 'A new settlement must touch one of your roads (only the first 2 are free)';
  return '';
}
function canCity(cur, p) {
  if (!cur) return 'A city must replace one of your settlements';
  if (cur.p !== p) return 'You can only upgrade your own settlement';
  if (myCount(p).city >= 4) return 'You have only 4 cities';
  return '';
}
function canPath(g, k, p, ship) {
  const vE = links(g);
  const e = g.E[k];
  if (G.pieces.e[k]) return 'There is already a road or ship here';
  const land = e.h.some(landHex),
    sea = e.h.length < 2 || e.h.some(i => !landHex(i));
  if (!ship && !land) return 'Roads go on land. Use a ship at sea';
  if (ship && !sea) return 'Ships must touch the sea';
  const c = myCount(p);
  if (!ship && c.road >= 15) return 'You have only 15 roads';
  if (ship && c.ship >= 15) return 'You have only 15 ships';
  const ok = [e.va, e.vb].some(vk => {
    const b = G.pieces.v[vk];
    if (b) return b.p === p;
    return (vE[vk] || []).some(ok2 => {
      if (ok2 === k) return false;
      const q = G.pieces.e[ok2];
      return q && q.p === p && !!q.s === ship;
    });
  });
  if (!ok)
    return ship
      ? 'A ship must connect to your settlement, city or another ship'
      : "A road must connect to your settlement, city or another road (an opponent's building blocks it)";
  return '';
}
let tool = 'set',
  owner = 0;
const TOOLS = [
  [
    'set',
    'Settlement',
    'Tap a corner to place or remove a settlement. Your first 2 are free; after that they must touch your road.',
  ],
  ['city', 'City', 'Tap a corner to place a city (or turn a settlement into a city).'],
  ['road', 'Road', 'Tap the middle of an edge to place or remove a road.'],
  ['ship', 'Ship', 'Tap the middle of an edge to place or remove a ship.'],
  ['robber', 'Robber', 'Tap a tile to move the robber.'],
  ['erase', 'Erase', 'Tap any piece to remove it.'],
  ['tile', 'Change tile', 'Tap a tile to change its type (to match your real board).'],
  ['num', 'Change number', 'Tap a tile to change its number.'],
  [
    'port',
    'Change harbor',
    'Tap a harbor to change it (3:1, Wood, Brick, Sheep, Wheat, Ore, then remove). Tap the sea next to a coast to add a new one.',
  ],
];
function renderEdit() {
  const ed = !!G.board && can('host');
  $('editBar').hidden = !ed;
  $('adminBtns').hidden = !ed;
  $('boardSvg').classList.toggle('editing', ed);
  $('boardWrap').classList.toggle('zoom', ed && $('zoom').checked);
  $('shareBtn').hidden = !G.board && !G.hist.length;
  if (!ed) return;
  if (owner >= S.n) owner = 0;
  $('owners').innerHTML = S.names
    .slice(0, S.n)
    .map(
      (n, i) =>
        `<button data-o="${i}" class="${i === owner ? 'on' : ''}"><span style="background:${S.colors[i]}"></span><b>${esc(n)}</b></button>`,
    )
    .join('');
  $('tools').innerHTML = TOOLS.filter(t => t[0] !== 'ship' || G.board.v[0] === 's' || sea())
    .map(t => `<button data-t="${t[0]}" class="${t[0] === tool ? 'on' : ''}">${t[1]}</button>`)
    .join('');
  $('toolHint').textContent = TOOLS.find(t => t[0] === tool)[2];
}
$('owners').addEventListener('click', e => {
  const b = e.target.closest('button[data-o]');
  if (b) {
    owner = +b.dataset.o;
    renderEdit();
  }
});
$('tools').addEventListener('click', e => {
  const b = e.target.closest('button[data-t]');
  if (b) {
    tool = b.dataset.t;
    renderEdit();
  }
});
$('zoom').onchange = renderEdit;
const TCYC = ['wood', 'brick', 'sheep', 'wheat', 'ore', 'desert', 'gold', 'sea'],
  NCYC = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12];
$('boardSvg').addEventListener('click', e => {
  if (!G.board || !can('host')) return;
  const svg = $('boardSvg');
  const m = svg.getScreenCTM();
  if (!m) return;
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  const P = layout(G.board.v),
    g = geom(P);
  G.pieces = G.pieces || { v: {}, e: {} };
  const near = (obj, lim) => {
    let best = null,
      d = lim;
    for (const k in obj) {
      const q = obj[k];
      const dd = Math.hypot(q.x - pt.x, q.y - pt.y);
      if (dd < d) {
        d = dd;
        best = k;
      }
    }
    return best;
  };
  const hex = () => {
    let bi = -1,
      d = 0.95;
    P.forEach((p, i) => {
      const dd = Math.hypot(p.x - pt.x, p.y - pt.y);
      if (dd < d) {
        d = dd;
        bi = i;
      }
    });
    return bi;
  };
  if (tool === 'set' || tool === 'city') {
    const k = near(g.V, 0.42);
    if (!k) return toast('Tap closer to a corner');
    const cur = G.pieces.v[k];
    if (tool === 'set') {
      if (cur && !cur.c && cur.p === owner) delete G.pieces.v[k];
      else {
        const why = rules() ? canSettle(g, k, owner) : '';
        if (why) return toast(why);
        G.pieces.v[k] = { p: owner, c: false };
      }
    } else {
      if (cur && cur.c && cur.p === owner) G.pieces.v[k] = { p: owner, c: false };
      else {
        const why = rules() ? canCity(cur, owner) : '';
        if (why) return toast(why);
        G.pieces.v[k] = { p: owner, c: true };
      }
    }
  } else if (tool === 'road' || tool === 'ship') {
    const k = near(g.E, 0.45);
    if (!k) return toast('Tap closer to the middle of an edge');
    const cur = G.pieces.e[k];
    const sh = tool === 'ship';
    if (cur && cur.p === owner && !!cur.s === sh) delete G.pieces.e[k];
    else {
      const why = rules() ? canPath(g, k, owner, sh) : '';
      if (why) return toast(why);
      G.pieces.e[k] = sh ? { p: owner, s: 1 } : { p: owner };
    }
  } else if (tool === 'port') {
    const why = editHarbor(P, pt);
    if (why) return toast(why);
  } else if (tool === 'erase') {
    const kv = near(g.V, 0.35),
      ke = near(g.E, 0.35);
    if (kv && G.pieces.v[kv]) delete G.pieces.v[kv];
    else if (ke && G.pieces.e[ke]) delete G.pieces.e[ke];
    else {
      const h = hex();
      if (h === G.robber) G.robber = -1;
      else return toast('Nothing to erase here');
    }
  } else {
    const h = hex();
    if (h < 0) return;
    if (tool === 'robber') {
      if (rules() && G.board.t[h] === 'sea') return toast('The robber stays on land');
      G.robber = h;
    } else if (tool === 'tile') {
      const t = G.board.t;
      t[h] = TCYC[(TCYC.indexOf(t[h]) + 1) % TCYC.length];
      if (t[h] === 'desert' || t[h] === 'sea') G.board.n[h] = 0;
      else if (!G.board.n[h]) G.board.n[h] = 6;
    } else if (tool === 'num') {
      if (!G.board.n[h]) return toast('Deserts and sea have no number');
      G.board.n[h] = NCYC[(NCYC.indexOf(G.board.n[h]) + 1) % NCYC.length];
    }
  }
  beep(700, 0.04, 'triangle');
  render();
});
/* ---------- harbors ----------
 * A harbor sits on one coast edge of a land tile: { i: tile index, k: direction 0–5, t: type }.
 * Tapping a harbor cycles its type; tapping the sea beside a free coast edge adds a 3:1 harbor.
 */
const PORT_TYPES = ['any', 'wood', 'brick', 'sheep', 'wheat', 'ore'];

function harborSpot(p, k, dist) {
  const a = (k * 60 * Math.PI) / 180;
  return { x: p.x + dist * Math.cos(a), y: p.y + dist * Math.sin(a) };
}

function isCoastEdge(P, i, k) {
  const n = harborSpot(P[i], k, W);
  const other = P.findIndex(q => Math.hypot(q.x - n.x, q.y - n.y) < 0.2);
  return other < 0 || G.board.t[other] === 'sea';
}

function editHarbor(P, pt) {
  const ports = (G.board.ports = G.board.ports || []);
  // 1. tap on an existing harbor: change its type, or remove it after Ore
  let hit = -1,
    best = 0.6;
  ports.forEach((h, n) => {
    const s = harborSpot(P[h.i], h.k, 1.58);
    const d = Math.hypot(s.x - pt.x, s.y - pt.y);
    if (d < best) {
      best = d;
      hit = n;
    }
  });
  if (hit >= 0) {
    const next = PORT_TYPES.indexOf(ports[hit].t) + 1;
    if (next >= PORT_TYPES.length) {
      ports.splice(hit, 1);
      toast('Harbor removed');
    } else ports[hit].t = PORT_TYPES[next];
    return '';
  }
  // 2. tap in the sea beside a coast edge: add a new 3:1 harbor
  let spot = null;
  best = 0.75;
  P.forEach((p, i) => {
    if (G.board.t[i] === 'sea') return;
    for (let k = 0; k < 6; k++) {
      if (!isCoastEdge(P, i, k)) continue;
      const s = harborSpot(p, k, 1.3);
      const d = Math.hypot(s.x - pt.x, s.y - pt.y);
      if (d < best) {
        best = d;
        spot = { i, k };
      }
    }
  });
  if (!spot) return 'Tap a harbor, or the sea right next to a coast';
  if (ports.some(h => h.i === spot.i && h.k === spot.k)) return '';
  ports.push({ i: spot.i, k: spot.k, t: 'any' });
  return '';
}

function pieceCount() {
  const c = S.names.map(() => ({ set: 0, city: 0, road: 0, ship: 0 }));
  const pcs = G.pieces || { v: {}, e: {} };
  for (const k in pcs.v) {
    const q = pcs.v[k];
    if (c[q.p]) c[q.p][q.c ? 'city' : 'set']++;
  }
  for (const k in pcs.e) {
    const q = pcs.e[k];
    if (c[q.p]) c[q.p][q.s ? 'ship' : 'road']++;
  }
  return c;
}
$('toScore').onclick = () => {
  if (!can('host')) return deny('host');
  const c = pieceCount();
  for (let i = 0; i < S.n; i++) {
    G.set[i] = Math.min(5, c[i].set);
    G.city[i] = Math.min(4, c[i].city);
  }
  const w = [...Array(S.n).keys()].find(i => pts(i) >= S.target);
  if (w != null) checkWin(w);
  render();
  toast('Scoreboard updated from the board');
};
let clrT = 0;
$('clearPieces').onclick = () => {
  const b = $('clearPieces');
  if (Date.now() - clrT > 3000) {
    clrT = Date.now();
    b.textContent = 'Tap again to clear';
    setTimeout(() => (b.textContent = 'Clear pieces'), 3000);
    return;
  }
  b.textContent = 'Clear pieces';
  G.pieces = { v: {}, e: {} };
  G.robber = -1;
  render();
};
