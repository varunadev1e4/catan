/* Settle & Roll — Final picture and award cards to share */
'use strict';

/* ---------- final picture ---------- */
let realImg = null,
  picURL = null,
  picBlob = null;
function svgImage() {
  return new Promise(res => {
    if (!G.board) return res(null);
    const svg = $('boardSvg').cloneNode(true);
    const vb = svg.getAttribute('viewBox').split(' ').map(Number);
    const w = 1600,
      h = Math.round((w * vb[3]) / vb[2]);
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.setAttribute('width', w);
    svg.setAttribute('height', h);
    svg.removeAttribute('class');
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('x', vb[0]);
    bg.setAttribute('y', vb[1]);
    bg.setAttribute('width', vb[2]);
    bg.setAttribute('height', vb[3]);
    bg.setAttribute('fill', '#2a7fbf');
    svg.insertBefore(bg, svg.firstChild);
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }),
    );
    const im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(url);
      res(im);
    };
    im.onerror = () => res(null);
    im.src = url;
  });
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
async function buildPicture() {
  const board = await svgImage();
  const W2 = 1080,
    pad = 40,
    inner = W2 - pad * 2;
  const F = 'Fredoka, Nunito, system-ui, sans-serif';
  const ids = [...Array(S.n).keys()].sort((a, b) => pts(b) - pts(a));
  const win = G.winner != null ? G.winner : ids[0];
  const aw = awardList(win)
    .filter(a => !a.g && a.t !== 'Game length')
    .slice(0, 6);
  const cnt = pieceCount();
  const bh = board ? Math.round((inner * board.height) / board.width) : 0;
  const ph = realImg ? Math.round(Math.min((inner * realImg.height) / realImg.width, 760)) : 0;
  const H =
    pad +
    150 +
    (bh ? bh + 30 : 0) +
    (ph ? ph + 30 : 0) +
    70 +
    S.n * 74 +
    30 +
    (aw.length ? 60 + Math.ceil(aw.length / 2) * 92 : 0) +
    70;
  const cv = document.createElement('canvas');
  cv.width = W2;
  cv.height = H;
  const c = cv.getContext('2d');
  const gr = c.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#8fd8ff');
  gr.addColorStop(1, '#c9efff');
  c.fillStyle = gr;
  c.fillRect(0, 0, W2, H);
  let y = pad;
  c.fillStyle = '#26243a';
  c.font = `700 52px ${F}`;
  c.fillText('Game night', pad, y + 50);
  c.font = `600 26px ${F}`;
  c.fillStyle = '#4a4766';
  c.fillText(
    `${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })} · ${(SCEN[S.scen] || SCEN.base).n} · ${mmss(G.game)} · ${G.round} round${G.round === 1 ? '' : 's'}`,
    pad,
    y + 92,
  );
  rr(c, pad, y + 108, inner, 0, 0);
  c.fillStyle = pc(win);
  rr(c, pad, y + 106, inner, 44, 14);
  c.fill();
  c.lineWidth = 4;
  c.strokeStyle = '#26243a';
  c.stroke();
  c.fillStyle = textOn(pc(win));
  c.font = `700 30px ${F}`;
  c.fillText(
    `${G.won || G.saved ? 'Winner' : 'Leading'}: ${S.names[win]} · ${pts(win)} point${pts(win) === 1 ? '' : 's'}`,
    pad + 16,
    y + 139,
  );
  y += 150;
  if (board) {
    rr(c, pad, y, inner, bh, 24);
    c.save();
    c.clip();
    c.drawImage(board, pad, y, inner, bh);
    c.restore();
    rr(c, pad, y, inner, bh, 24);
    c.lineWidth = 5;
    c.stroke();
    y += bh + 30;
  }
  if (realImg) {
    c.save();
    rr(c, pad, y, inner, ph, 24);
    c.clip();
    const r = Math.max(inner / realImg.width, ph / realImg.height);
    const dw = realImg.width * r,
      dh = realImg.height * r;
    c.drawImage(realImg, pad + (inner - dw) / 2, y + (ph - dh) / 2, dw, dh);
    c.restore();
    rr(c, pad, y, inner, ph, 24);
    c.lineWidth = 5;
    c.stroke();
    y += ph + 30;
  }
  c.font = `700 34px ${F}`;
  c.fillStyle = '#26243a';
  c.fillText('Final scores', pad, y + 36);
  y += 60;
  const road = sea() ? 'Trade Route' : 'Longest Road';
  ids.forEach((i, r) => {
    c.fillStyle = '#fffdf6';
    rr(c, pad, y, inner, 62, 16);
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = '#26243a';
    c.stroke();
    c.fillStyle = pc(i);
    c.beginPath();
    c.arc(pad + 36, y + 31, 16, 0, 7);
    c.fill();
    c.stroke();
    c.fillStyle = '#26243a';
    c.font = `700 28px ${F}`;
    c.fillText(`${r + 1}. ${S.names[i]}`.slice(0, 18), pad + 64, y + 41);
    c.font = `600 20px ${F}`;
    c.fillStyle = '#4a4766';
    const pl = (n, a, b) => n + ' ' + (n === 1 ? a : b);
    const det = [
      pl(G.set[i] || 0, 'settlement', 'settlements'),
      pl(G.city[i] || 0, 'city', 'cities'),
      cnt[i].road ? pl(cnt[i].road, 'road', 'roads') : '',
      cnt[i].ship ? pl(cnt[i].ship, 'ship', 'ships') : '',
      G.vpc[i] ? pl(G.vpc[i], 'point card', 'point cards') : '',
      G.road === i ? road : '',
      G.army === i ? 'Largest Army' : '',
    ]
      .filter(Boolean)
      .join(' · ');
    c.fillText(det, pad + 380, y + 39, inner - 380 - 80);
    c.font = `700 36px ${F}`;
    c.fillStyle = '#26243a';
    c.textAlign = 'right';
    c.fillText(pts(i), pad + inner - 20, y + 44);
    c.textAlign = 'left';
    y += 74;
  });
  y += 30;
  if (aw.length) {
    c.font = `700 34px ${F}`;
    c.fillStyle = '#26243a';
    c.fillText('Awards', pad, y + 30);
    y += 60;
    const cw = (inner - 20) / 2;
    aw.forEach((a, k) => {
      const x = pad + (k % 2) * (cw + 20),
        yy = y + Math.floor(k / 2) * 92;
      c.fillStyle = '#ffd23f';
      rr(c, x, yy, cw, 78, 16);
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = '#26243a';
      c.stroke();
      c.fillStyle = '#26243a';
      c.font = `600 19px ${F}`;
      c.fillText(a.t, x + 16, yy + 28, cw - 30);
      c.font = `700 25px ${F}`;
      c.fillText(a.n, x + 16, yy + 60, cw - 30);
    });
    y += Math.ceil(aw.length / 2) * 92;
  }
  c.font = `600 18px ${F}`;
  c.fillStyle = '#4a4766';
  c.fillText('Made with Settle & Roll · unofficial fan tool for CATAN', pad, H - 30);
  return new Promise(res => cv.toBlob(res, 'image/png'));
}
let picName = 'game-final.png';
async function showPicture() {
  picName = 'game-final.png';
  $('picSave').setAttribute('download', picName);
  $('photoRow').hidden = false;
  $('picT').textContent = 'Final picture';
  $('picModal').hidden = false;
  $('picImg').removeAttribute('src');
  toast('Making the picture…');
  picBlob = await buildPicture();
  if (picURL) URL.revokeObjectURL(picURL);
  picURL = URL.createObjectURL(picBlob);
  $('picImg').src = picURL;
  $('picSave').href = picURL;
  $('noPhoto').hidden = !realImg;
}
$('shareBtn').onclick = showPicture;
$('picClose').onclick = () => {
  $('picModal').hidden = true;
};
$('picShare').onclick = async () => {
  if (!picBlob) return;
  const f = new File([picBlob], picName, { type: 'image/png' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      await navigator.share({ files: [f], title: 'Our game night', text: 'Final board and scores' });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  toast('Sharing is not supported here. Tap Save image instead.');
};
$('realPhoto').onchange = e => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  const u = URL.createObjectURL(f);
  const im = new Image();
  im.onload = () => {
    realImg = im;
    showPicture();
  };
  im.src = u;
  e.target.value = '';
};
$('noPhoto').onclick = () => {
  realImg = null;
  showPicture();
};

/* ---------- award cards ---------- */
function awardIcon(c, t, x, y, r, col) {
  c.save();
  c.translate(x, y);
  c.lineWidth = r * 0.07;
  c.strokeStyle = '#26243a';
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const ink = '#26243a',
    fill = col;
  const dice = (dx, dy, s, n, bg) => {
    c.save();
    c.translate(dx, dy);
    c.rotate(-0.15);
    rr(c, -s / 2, -s / 2, s, s, s * 0.2);
    c.fillStyle = bg;
    c.fill();
    c.stroke();
    c.fillStyle = bg === '#ffd23f' ? ink : '#fff';
    const P = {
      1: [[0, 0]],
      2: [
        [-1, -1],
        [1, 1],
      ],
      3: [
        [-1, -1],
        [0, 0],
        [1, 1],
      ],
      4: [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ],
      5: [
        [-1, -1],
        [1, -1],
        [0, 0],
        [-1, 1],
        [1, 1],
      ],
      6: [
        [-1, -1],
        [1, -1],
        [-1, 0],
        [1, 0],
        [-1, 1],
        [1, 1],
      ],
    }[n];
    P.forEach(([a, b]) => {
      c.beginPath();
      c.arc(a * s * 0.25, b * s * 0.25, s * 0.08, 0, 7);
      c.fill();
    });
    c.restore();
  };
  if (t === 'Winner') {
    c.fillStyle = '#ffd23f';
    c.beginPath();
    c.moveTo(-r * 0.5, -r * 0.55);
    c.lineTo(r * 0.5, -r * 0.55);
    c.lineTo(r * 0.42, -r * 0.05);
    c.quadraticCurveTo(r * 0.3, r * 0.25, 0, r * 0.28);
    c.quadraticCurveTo(-r * 0.3, r * 0.25, -r * 0.42, -r * 0.05);
    c.closePath();
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(-r * 0.5, -r * 0.3, r * 0.18, Math.PI * 0.5, Math.PI * 1.5);
    c.stroke();
    c.beginPath();
    c.arc(r * 0.5, -r * 0.3, r * 0.18, -Math.PI * 0.5, Math.PI * 0.5);
    c.stroke();
    c.fillRect(-r * 0.08, r * 0.28, r * 0.16, r * 0.2);
    c.strokeRect(-r * 0.08, r * 0.28, r * 0.16, r * 0.2);
    rr(c, -r * 0.32, r * 0.48, r * 0.64, r * 0.14, r * 0.04);
    c.fillStyle = fill;
    c.fill();
    c.stroke();
  } else if (t === 'Red-number roller') {
    dice(-r * 0.25, 0, r * 0.6, 6, '#ff595e');
    dice(r * 0.3, r * 0.1, r * 0.6, 2, '#ffd23f');
  } else if (t === 'Rare roller') {
    dice(-r * 0.25, 0, r * 0.6, 1, '#ff595e');
    dice(r * 0.3, r * 0.1, r * 0.6, 1, '#ffd23f');
  } else if (t === "Robber's best friend") {
    c.fillStyle = '#3a3a48';
    c.beginPath();
    c.moveTo(-r * 0.38, r * 0.55);
    c.quadraticCurveTo(-r * 0.42, -r * 0.05, -r * 0.18, -r * 0.15);
    c.arc(0, -r * 0.32, r * 0.24, Math.PI * 0.75, Math.PI * 0.25, false);
    c.quadraticCurveTo(r * 0.42, -r * 0.05, r * 0.38, r * 0.55);
    c.closePath();
    c.fill();
    c.strokeStyle = '#fff';
    c.stroke();
    c.fillStyle = '#fff';
    c.font = `700 ${r * 0.4}px Fredoka, sans-serif`;
    c.textAlign = 'center';
    c.fillText('7', 0, r * 0.38);
  } else if (t === 'Deep thinker' || t === 'Speedy') {
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(0, 0, r * 0.55, 0, 7);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -r * 0.38);
    c.moveTo(0, 0);
    c.lineTo(r * 0.28, r * (t === 'Speedy' ? -0.1 : 0.16));
    c.stroke();
    if (t === 'Speedy') {
      c.strokeStyle = fill;
      [-0.2, 0, 0.2].forEach(k => {
        c.beginPath();
        c.moveTo(-r * 0.95, r * k);
        c.lineTo(-r * 0.68, r * k);
        c.stroke();
      });
    } else {
      c.fillStyle = ink;
      c.font = `700 ${r * 0.3}px Fredoka, sans-serif`;
      c.fillText('z', r * 0.5, -r * 0.45);
      c.fillText('z', r * 0.68, -r * 0.7);
    }
  } else if (t === 'Road builder') {
    c.strokeStyle = ink;
    c.lineWidth = r * 0.32;
    c.beginPath();
    c.moveTo(-r * 0.6, r * 0.4);
    c.lineTo(0, -r * 0.1);
    c.lineTo(r * 0.6, r * 0.2);
    c.stroke();
    c.strokeStyle = fill;
    c.lineWidth = r * 0.2;
    c.stroke();
  } else if (t === 'Sea captain') {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(-r * 0.6, r * 0.1);
    c.lineTo(r * 0.6, r * 0.1);
    c.lineTo(r * 0.38, r * 0.42);
    c.lineTo(-r * 0.38, r * 0.42);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#fff';
    c.beginPath();
    c.moveTo(0, r * 0.1);
    c.lineTo(0, -r * 0.6);
    c.lineTo(r * 0.42, -r * 0.05);
    c.closePath();
    c.fill();
    c.stroke();
  } else if (t === 'General') {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(0, -r * 0.6);
    c.lineTo(r * 0.5, -r * 0.4);
    c.lineTo(r * 0.45, r * 0.1);
    c.quadraticCurveTo(r * 0.3, r * 0.45, 0, r * 0.6);
    c.quadraticCurveTo(-r * 0.3, r * 0.45, -r * 0.45, r * 0.1);
    c.lineTo(-r * 0.5, -r * 0.4);
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = '#fff';
    c.beginPath();
    c.moveTo(-r * 0.2, -r * 0.25);
    c.lineTo(r * 0.2, r * 0.2);
    c.moveTo(r * 0.2, -r * 0.25);
    c.lineTo(-r * 0.2, r * 0.2);
    c.stroke();
  } else if (t === 'So close!') {
    c.fillStyle = '#ff5ea8';
    c.beginPath();
    c.moveTo(0, r * 0.5);
    c.bezierCurveTo(-r * 0.8, 0, -r * 0.4, -r * 0.6, 0, -r * 0.22);
    c.bezierCurveTo(r * 0.4, -r * 0.6, r * 0.8, 0, 0, r * 0.5);
    c.fill();
    c.stroke();
  } else {
    c.fillStyle = '#ffd23f';
    c.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5,
        rad = k % 2 ? r * 0.25 : r * 0.58;
      c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    c.closePath();
    c.fill();
    c.stroke();
  }
  c.restore();
}
function awardColor(a) {
  const first = String(a.n).split(' & ')[0];
  const i = S.names.findIndex(n => n === first);
  const c = i >= 0 ? S.colors[i] : '#ffd23f';
  return c === '#f5f5f5' ? '#b9b3dc' : c;
}
function awardCard(a) {
  const W3 = 1080,
    H3 = 1350,
    F = 'Fredoka, Nunito, system-ui, sans-serif';
  const cv = document.createElement('canvas');
  cv.width = W3;
  cv.height = H3;
  const c = cv.getContext('2d');
  const col = awardColor(a);
  let g = c.createLinearGradient(0, 0, 0, H3);
  g.addColorStop(0, '#8fd8ff');
  g.addColorStop(0.75, '#c9efff');
  c.fillStyle = g;
  c.fillRect(0, 0, W3, H3);
  c.fillStyle = '#7ccf4a';
  c.beginPath();
  c.moveTo(0, H3 - 230);
  c.quadraticCurveTo(270, H3 - 320, 540, H3 - 250);
  c.quadraticCurveTo(810, H3 - 180, W3, H3 - 270);
  c.lineTo(W3, H3);
  c.lineTo(0, H3);
  c.fill();
  c.fillStyle = '#ffd23f';
  c.strokeStyle = '#26243a';
  c.lineWidth = 8;
  c.beginPath();
  c.arc(930, 150, 70, 0, 7);
  c.fill();
  c.stroke();
  [
    [150, 170],
    [330, 110],
  ].forEach(([x, y]) => {
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(x, y, 40, 0, 7);
    c.arc(x + 45, y - 15, 50, 0, 7);
    c.arc(x + 95, y, 40, 0, 7);
    c.fill();
  });
  const px = 90,
    py = 250,
    pw = W3 - 180,
    ph = 820;
  c.fillStyle = '#26243a';
  rr(c, px, py + 14, pw, ph, 48);
  c.fill();
  c.fillStyle = '#fffdf6';
  rr(c, px, py, pw, ph, 48);
  c.fill();
  c.lineWidth = 8;
  c.stroke();
  c.save();
  c.translate(W3 / 2, py);
  c.rotate(-0.03);
  c.fillStyle = '#26243a';
  rr(c, -330, -48, 660, 104, 28);
  c.fill();
  c.fillStyle = '#ff595e';
  rr(c, -330, -58, 660, 104, 28);
  c.fill();
  c.lineWidth = 7;
  c.stroke();
  c.fillStyle = '#fff';
  c.font = `700 52px ${F}`;
  c.textAlign = 'center';
  c.fillText(a.t, 0, 12, 600);
  c.restore();
  const mx = W3 / 2,
    my = py + 300;
  c.fillStyle = '#26243a';
  c.beginPath();
  c.arc(mx, my + 12, 190, 0, 7);
  c.fill();
  c.fillStyle = col;
  c.beginPath();
  c.arc(mx, my, 190, 0, 7);
  c.fill();
  c.lineWidth = 9;
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,.85)';
  c.beginPath();
  c.arc(mx, my, 145, 0, 7);
  c.fill();
  c.stroke();
  awardIcon(c, a.t, mx, my, 150, col);
  c.textAlign = 'center';
  c.fillStyle = '#26243a';
  let fs = 96;
  c.font = `700 ${fs}px ${F}`;
  while (c.measureText(a.n).width > pw - 80 && fs > 44) {
    fs -= 4;
    c.font = `700 ${fs}px ${F}`;
  }
  c.fillText(a.n, W3 / 2, py + 620);
  c.font = `600 42px ${F}`;
  c.fillStyle = '#4a4766';
  c.fillText(a.d, W3 / 2, py + 700, pw - 80);
  c.font = `700 40px ${F}`;
  c.fillStyle = '#26243a';
  c.fillText('Game night · Settle & Roll', W3 / 2, H3 - 120);
  c.font = `600 30px ${F}`;
  c.fillStyle = '#26243a';
  c.fillText(
    `${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })} · ${(SCEN[S.scen] || SCEN.base).n}`,
    W3 / 2,
    H3 - 70,
    W3 - 120,
  );
  return new Promise(res => cv.toBlob(res, 'image/png'));
}
const slug = t =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
async function showCard(a) {
  picName = 'award-' + slug(a.t) + '.png';
  $('photoRow').hidden = true;
  $('picT').textContent = a.t;
  $('picModal').hidden = false;
  $('picImg').removeAttribute('src');
  picBlob = await awardCard(a);
  if (picURL) URL.revokeObjectURL(picURL);
  picURL = URL.createObjectURL(picBlob);
  $('picImg').src = picURL;
  $('picSave').href = picURL;
  $('picSave').setAttribute('download', picName);
}
$('awards').addEventListener('click', e => {
  const b = e.target.closest('button[data-card]');
  if (!b) return;
  const a = curAwards[+b.dataset.card];
  if (a) showCard(a);
});
$('awAll').onclick = async () => {
  const list = curAwards.filter(a => a.t !== 'Game length');
  if (!list.length) return;
  toast('Making ' + list.length + ' cards…');
  const files = [];
  for (const a of list) {
    const bl = await awardCard(a);
    files.push(new File([bl], 'award-' + slug(a.t) + '.png', { type: 'image/png' }));
  }
  try {
    if (navigator.canShare && navigator.canShare({ files })) {
      await navigator.share({ files, title: 'Game night awards' });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    if (e && e.name === 'NotAllowedError') {
      toast('Tap "Share all award cards" again');
      return;
    }
  }
  toast('Sharing many pictures is not supported here. Tap "Share card" on each award.');
};
