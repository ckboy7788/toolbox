'use strict';
/* 校園切切魚的圖：全部用程式畫（canvas），沒有外部圖檔。c 是 canvas 的 2d context。 */
const FINK = '#2a2733';
function fp(c, d, fill, w = 3, st = FINK) { const p = typeof d === 'string' ? new Path2D(d) : d; if (fill) { c.fillStyle = fill; c.fill(p); } if (w) { c.strokeStyle = st; c.lineWidth = w; c.stroke(p); } return p; }
function fel(c, x, y, a, b, fill, w = 0, r = 0) { c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (w) { c.strokeStyle = FINK; c.lineWidth = w; c.stroke(); } }
function frr(c, x, y, w, h, r, fill, lw = 3) { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.strokeStyle = FINK; c.lineWidth = lw; c.stroke(); } }
function ftx(c, s, x, y, z, fill, o = 0, oc = FINK, font = '900') { c.font = `${font} ${z}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (o) { c.lineWidth = o; c.strokeStyle = oc; c.lineJoin = 'round'; c.strokeText(s, x, y); } c.fillStyle = fill; c.fillText(s, x, y); }

/* 隨身物品：切中後會飛進沒收箱 */
const FITEM = {
  late(c) { fp(c, 'M-15-10c-7-9 2-15 15-15s22 6 15 15v22h-30z', '#f3c27a'); fp(c, 'M-10-9c-4-6 2-9 10-9s14 3 10 9v16h-20z', '#fff0cf', 0); frr(c, -5, -7, 10, 9, 2, '#ffd94a', 0); },
  phone(c) { frr(c, -11, -19, 22, 38, 5, '#2b2f3d'); frr(c, -8, -14, 16, 27, 2, '#8ff0ff', 0); fel(c, 0, -3, 4, 4, '#ff6b8b'); frr(c, -5, 4, 10, 3, 1, '#fff', 0); },
  sleep(c) { frr(c, -20, -12, 40, 24, 11, '#fff'); fp(c, 'M-12-12v24M12-12v24', null, 2.5, '#a9c4ff'); },
  chat(c) { fp(c, 'M-20-14h40v24h-22l-9 9v-9h-9z', '#fff'); fel(c, -9, -2, 3, 3, FINK); fel(c, 0, -2, 3, 3, FINK); fel(c, 9, -2, 3, 3, FINK); },
  note(c) { fp(c, 'M-17-10l30-5 4 22-30 6z', '#fffbe0'); fp(c, 'M-11-3l20-3M-9 4l15-2', null, 2, '#7d9'); fp(c, 'M10 9c-5-6-10 0 0 7 9-8 4-13 0-7z', '#ff5d7a', 0); },
  hw(c) { frr(c, -16, -19, 32, 38, 3, '#fff'); fp(c, 'M-9-9H9M-9-1H9M-9 7H2', null, 2.5, '#aab'); ftx(c, '?', 7, 9, 18, '#e5533d'); },
  snack(c) { fp(c, 'M-15-19h30l-3 6 3 32h-30l3-32z', '#ff5b4d'); fel(c, 0, 2, 9, 9, '#ffe27a'); ftx(c, '脆', 0, 3, 11, '#b8231c'); },
  dead(c) { frr(c, -19, -11, 38, 25, 4, '#fff'); frr(c, -7, -18, 14, 8, 3, null); fp(c, 'M-3.500-6h7v5h5v7h-5v5h-7v-5h-5v-7h5z', '#e5533d', 0); },
  run(c) { frr(c, -13, -15, 26, 30, 6, '#fff'); fel(c, 0, -15, 13, 6, '#fff', 3); fel(c, 0, -15, 4, 2, '#b98'); fp(c, 'M13 5c10 2 5 10 12 9v-16h-12z', '#fff'); },
  jump(c) { fel(c, 0, 0, 17, 17, '#f39a3c', 3); fp(c, 'M-17 0h34M0-17v34M-12-12c9 8 9 16 0 24M12-12c-9 8-9 16 0 24', null, 2.5); },
  copy(c) { c.save(); c.translate(6, -4); frr(c, -14, -17, 28, 34, 3, '#cfe0a0'); c.restore(); c.translate(-4, 3); frr(c, -14, -17, 28, 34, 3, '#fff'); fp(c, 'M-8-8H8M-8 0H8M-8 8H3', null, 2.5, '#9a4'); },
  boss(c) { frr(c, -19, -24, 38, 48, 3, '#fff'); ftx(c, '100', 0, -9, 15, '#e5533d'); fp(c, 'M-12 4h24M-12 12h17', null, 2.5, '#aab'); },
  good(c) { fel(c, 0, 0, 13, 13, '#ffcf33', 3); ftx(c, '優', 0, 1, 14, '#b8231c'); },
  boss2(c) { frr(c, -15, -19, 30, 38, 3, '#b87c45'); frr(c, -11, -13, 22, 28, 2, '#fff', 0); frr(c, -6, -22, 12, 7, 2, '#ccd', 2.5); fp(c, 'M-6-5l3 3 5-6M-6 5l3 3 5-6', null, 2.5, '#2f9458'); }
};
/* 身體輪廓：頭在右邊 */
const fbody = (a, b) => `M${a} 2C${a} ${-b * .72} ${a * .5} ${-b} ${a * .08} ${-b}C${-a * .4} ${-b} ${-a * .66} ${-b * .45} ${-a * .8} -3C${-a * .66} ${b * .5} ${-a * .4} ${b} ${a * .08} ${b}C${a * .5} ${b} ${a} ${b * .78} ${a} 2Z`;
const FB = FK.map(f => new Path2D(fbody(...f.s)));
/* o：t 時間（擺尾）、mood（ok／look／zzz／wake／dead／hit／scare／happy／sing／stare）、item 要不要拿東西 */
function fishBody(c, i, o = {}) {
  const F = FK[i], [a, b] = F.s, t = o.t || 0, m = o.mood || 'ok', wag = Math.sin(t * 14) * .28 * (m === 'zzz' ? .25 : m === 'dead' ? 0 : 1);
  c.lineJoin = c.lineCap = 'round';
  c.save(); c.translate(-a * .72, -2); c.scale(1 - Math.abs(wag) * .6, 1); c.rotate(wag * .5);
  if (F.k === 'boss') fp(c, 'M4 0C-10-6-14-30-34-34c-2 14 2 24 10 34-8 10-12 20-10 34C-14 30-10 6 4 0z', F.f);
  else fp(c, `M6 0C-6-5-14-24-28-26c-3 9-1 18 5 26-6 8-8 17-5 26C-14 24-6 5 6 0z`, F.f);
  c.restore();
  if (F.k !== 'boss') fp(c, `M${-a * .28} ${-b * .86}C${-a * .2} ${-b * 1.62} ${a * .2} ${-b * 1.66} ${a * .32} ${-b * 1.38}C${a * .2} ${-b * 1.2} ${a * .24} ${-b} ${a * .3} ${-b * .88}Z`, F.f);
  fp(c, `M${-a * .1} ${b * .88}l-9 11 17-3 4-9z`, F.f);
  const g = c.createLinearGradient(0, -b, 0, b); g.addColorStop(0, F.c); g.addColorStop(.52, F.c); g.addColorStop(.8, F.b); g.addColorStop(1, F.b);
  fp(c, FB[i], g, 0);
  c.save(); c.clip(FB[i]);
  fel(c, a * .1, -b * .8, a * .62, b * .3, '#ffffff38');
  c.strokeStyle = F.f; c.globalAlpha = .55; c.lineWidth = 2.2;
  if (F.k === 'boss') for (let y = 0; y < 4; y++) { c.beginPath(); c.moveTo(-a * .1, b * .5 + y * 7); c.quadraticCurveTo(a * .5, b * .42 + y * 7, a, b * .1 + y * 7); c.stroke(); }
  else for (let x = 0; x < 3; x++) for (let y = -1; y < 2; y++) { c.beginPath(); c.arc(-a * .42 + x * a * .24 + (y & 1) * 6, y * 13 - 3, 6.5, -1.2, 1.2); c.stroke(); }
  if (F.k === 'jump') { c.globalAlpha = 1; c.fillStyle = '#fff'; c.fillRect(-a * .12, -b, 6, b * 2); c.fillStyle = F.f; c.fillRect(-a * .12 + 8, -b, 6, b * 2); }
  if (F.k === 'copy') { c.globalAlpha = .5; c.fillStyle = F.f; for (let x = -3; x < 2; x++) c.fillRect(x * 15, -b, 5, b * .9); }
  c.restore(); fp(c, FB[i], null, 3.2);
  c.globalAlpha = 1;
  /* 胸鰭 */
  c.save(); c.translate(a * .1, b * .24); c.rotate(m === 'sing' || m === 'happy' ? -1.9 + Math.sin(t * 12) * .3 : Math.sin(t * 14) * .25); fp(c, 'M0 0C-3 9-14 15-22 12-20 3-10-5 0 0Z', F.f, 2.8); c.restore();
  /* 臉 */
  const ex = a * .54, ey = -b * .2, er = F.k === 'boss' ? 9 : 11;
  const ln = d => fp(c, d, null, 3.4);
  if (m === 'zzz') ln(`M${ex - 9} ${ey}q9 8 18 0`);
  else if (m === 'dead') ln(`M${ex - 8} ${ey - 8}l16 16m0-16l-16 16`);
  else if (m === 'hit') ln(`M${ex - 9} ${ey - 7}l14 7-14 7`);
  else if (m === 'happy' || m === 'sing' || m === 'tease') ln(`M${ex - 9} ${ey + 3}q9-13 18 0`);
  else {
    const big = m === 'scare' || m === 'wake' ? 1.3 : 1; fel(c, ex, ey, er * big, er * 1.12 * big, '#fff', 3);
    const dx = m === 'look' ? 1 : m === 'stare' ? 0 : 3.5, dy = m === 'look' ? 5 : 0, r = m === 'scare' ? 3 : 5.6; fel(c, ex + dx, ey + dy, r, r * 1.1, FINK); if (r > 4) fel(c, ex + dx + 2, ey + dy - 2.4, 2, 2, '#fff');
    if (m === 'stare') ln(`M${ex - 13} ${ey - 15}l24 6`);
    if (F.k === 'dead') ln(`M${ex - 11} ${ey - 15}l14-4`);
  }
  if (F.k !== 'boss') { c.globalAlpha = .55; fel(c, ex - 10, ey + 15, 6.5, 4, '#ff6f7d'); c.globalAlpha = 1; }
  const mx = a * .84, my = b * .26;
  if (m === 'sing') { const k = 4 + 4 * Math.abs(Math.sin(t * 9)); fel(c, mx - 3, my, 5, k, '#9b2c3c', 3); }
  else if (m === 'scare' || m === 'wake') fel(c, mx - 2, my + 1, 5, 7, '#9b2c3c', 3);
  else if (m === 'tease') { ln(`M${mx - 12} ${my - 2}q7 7 14 0`); fp(c, `M${mx - 7} ${my + 2}h9q2 13-4 13t-5-13z`, '#ff8fa0', 2.6); }
  else if (m === 'dead') { ln(`M${mx - 9} ${my + 3}q5-6 10 0`); fp(c, `M${mx - 4} ${my + 1}q7 2 4 10q-7 1-6-8z`, '#ff8fa0', 2.4); }
  else if (m === 'hit') ln(`M${mx - 11} ${my + 2}q3-5 6 0t6 0`);
  else if (m === 'eat' || (F.k === 'snack' && m === 'ok')) { fel(c, mx - 12, my + 2, 9, 8 + Math.sin(t * 22) * 1.6, F.c, 2.6); ln(`M${mx - 4} ${my}q4 3 7 0`); }
  else ln(`M${mx - 9} ${my - 1}q5 7 12 0`);
  if (m === 'hit') return;
  /* 身上的配件 */
  const it = (x, y, r, s) => { if (o.item === false) return; c.save(); c.translate(x, y); c.rotate(r); c.scale(s, s); FITEM[F.k](c); c.restore(); };
  switch (F.k) {
    case 'late': it(a + 4, my + 2, .3, .72); break;
    case 'phone': it(m === 'look' ? a * .8 : a * .1, m === 'look' ? b * .5 : b * .55, m === 'look' ? -.25 : .9, .74); break;
    case 'sleep': fp(c, `M${a * .1} ${-b * .95}C${a * .2} ${-b * 1.5} ${a * .62} ${-b * 1.3} ${a * .8} ${-b * .58}Z`, '#5b67c9'); fp(c, `M${a * .24} ${-b * 1.2}Q${-a * .2} ${-b * 1.7} ${-a * .3} ${-b * 1.1}Q${-a * .05} ${-b * 1.3} ${a * .1} ${-b * .95}`, '#5b67c9'); fel(c, -a * .3, -b * 1.02, 6, 6, '#fff', 2.6); break;
    case 'note': it(a * .02, -b * 1.2, -.3, .72); break;
    case 'snack': it(a * .05, b * .5, -.3, .75); break;
    case 'dead': fel(c, a * .3, -b * .98, 14, 7, '#9fdcff', 2.6, -.15); break;
    case 'run': if (o.item !== false) { fp(c, `M${-a * .1} ${-b}q-24-10-44 ${4 + Math.sin(t * 20) * 5}`, null, 8, FINK); fp(c, `M${-a * .1} ${-b}q-24-10-44 ${4 + Math.sin(t * 20) * 5}`, null, 4, '#fff'); } fp(c, `M${ex - 8} ${ey - 17}l14 5`, null, 3); break;
    case 'jump': fp(c, `M${a * .2} ${-b * .97}Q${a * .66} ${-b * .9} ${a * .9} ${-b * .36}l3-8Q${a * .7} ${-b * 1.1} ${a * .24} ${-b * 1.2}Z`, '#e5533d', 2.8); break;
    case 'hw': fel(c, a * .28, -b * .96, 4, 4, '#fff'); fp(c, `M${a * .98} ${-b * .7}q8 8 0 11-8-3 0-11z`, '#9fdcff', 2.2); break;
    case 'chat': fp(c, `M${a * .2} ${-b * 1.02}l-15-9v16l15-5 15 7v-17z`, '#fff', 2.8); break;
    case 'copy': it(a * .02, b * .5, .4, .62); break;
    case 'boss': fp(c, `M${a * .1} ${-b * .98}l-26-10 30-12 30 12-26 10z`, '#22304f', 2.8); fp(c, `M${a * .1 + 28} ${-b - 11}v14`, null, 3, '#ffd24d'); fp(c, `M${ex - 14} ${ey - 15}l22 7`, null, 4); break;
    case 'good': c.save(); c.translate(a * .16, -b * 1.02); fp(c, 'M-7 6l-7 14 8-3 4 7 4-12zM7 6l7 14-8-3-4 7-4-12z', '#e5533d', 2.4); FITEM.good(c); c.restore(); break;
    case 'boss2': fp(c, `M${a * .46} ${b * .74}l-7-5-5 7 7 4zM${a * .46} ${b * .74}l9 2-4 8-7-4z`, '#c92a2a', 2.4); fp(c, `M${a * .1} ${-b * .96}Q${a * .4} ${-b * 1.35} ${a * .74} ${-b * .66}Q${a * .4} ${-b * .9} ${a * .1} ${-b * .96}`, '#444b5c', 2.6); if (o.item !== false) it(-a * .2, b * .5, .2, .6); fp(c, `M${ex - 12} ${ey - 12}h24v20h-24zM${ex - 12} ${ey - 3}h-14`, null, 2.6); break;
  }
}
/* 切塊：整條魚先畫成一張小圖，每一塊只剪出自己的多邊形，塊數多也不會慢。
   點的 c 表示「這一點到下一點」是切面。 */
const fHull = i => { const [a, b] = FK[i].s, t = -a * .72 - 31; return [[t, -31], [-a * .25, -b * 1.55], [a * .3, -b * 1.55], [a * .86, -b * .85], [a + 3, 0], [a * .86, b * .78], [a * .3, b + 4], [-a * .2, b + 11], [t, 29]].map(([x, y]) => ({ x, y, c: false })); };
const fSpr = {};
function fSprite(i) { if (!fSpr[i]) { const k = document.createElement('canvas'); k.width = 480; k.height = 400; const c = k.getContext('2d'); c.scale(2, 2); c.translate(130, 105); fishBody(c, i, { mood: 'hit', item: false }); fSpr[i] = k; } return fSpr[i]; }
/* 用過 (px,py)、方向 (dx,dy) 的直線把多邊形分成兩塊；沒切到就回傳 null */
function fSplit(P, px, py, dx, dy) {
  const A = [], B = [], sd = p => (p.x - px) * dy - (p.y - py) * dx, n = P.length;
  for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n], s = sd(p), e = sd(q); (s >= 0 ? A : B).push({ ...p }); if (s >= 0 !== e >= 0) { const t = s / (s - e), m = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }; if (s >= 0) { A.push({ ...m, c: true }); B.push({ ...m, c: p.c }); } else { B.push({ ...m, c: true }); A.push({ ...m, c: p.c }); } } }
  return A.length > 2 && B.length > 2 ? [A, B] : null;
}
function fArea(P) { let s = 0, x = 0, y = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], k = p.x * q.y - q.x * p.y; s += k; x += (p.x + q.x) * k; y += (p.y + q.y) * k; } return { a: Math.abs(s / 2), x: s ? x / 3 / s : P[0].x, y: s ? y / 3 / s : P[0].y }; }
function fishPiece(c, q) {
  c.save(); c.translate(q.x, q.y); c.rotate(q.r); c.scale(q.fl * q.z, q.z); c.translate(-q.cx, -q.cy);
  c.beginPath(); q.P.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); c.clip(); c.drawImage(fSprite(q.k), -130, -105, 240, 200);
  c.clip(FB[q.k]); c.lineCap = 'butt'; c.beginPath(); q.P.forEach((p, i) => { if (p.c) { const n = q.P[(i + 1) % q.P.length]; c.moveTo(p.x, p.y); c.lineTo(n.x, n.y); } });
  c.strokeStyle = '#ff9d8a'; c.lineWidth = 15; c.stroke(); c.strokeStyle = '#ffe9df'; c.lineWidth = 8; c.stroke(); c.strokeStyle = FINK; c.lineWidth = 3.6; c.stroke(); c.restore();
}
/* 切具：原點是刀口，往上畫，高約 150 */
function fishTool(c, n, t = 0) {
  c.lineJoin = c.lineCap = 'round';
  const pen = (a, b, tip) => { fp(c, 'M-9-30L0 0 9-30z', tip); frr(c, -11, -118, 22, 90, 4, a); frr(c, -11, -46, 22, 16, 3, b); fp(c, 'M-11-118h22v-22q0-10-11-10t-11 10z', b); fp(c, 'M11-138h8v36', null, 4); fp(c, 'M-5-110v56', null, 4, '#ffffff77'); };
  switch (n) {
    case 0: pen('#e0352b', '#a81d17', '#ffe2b8'); break;
    case 1: frr(c, -17, -152, 34, 152, 3, '#ffdf7a'); for (let y = 0; y < 15; y++) fp(c, `M17 ${-6 - y * 10}h${y % 5 ? -8 : -14}`, null, 2); fel(c, 0, -140, 4, 4, '#3b2111'); break;
    case 2: fp(c, 'M-46-6L0 0 46-6 0-112z', '#7fd6f0cc'); fp(c, 'M-20-22L20-22 0-70z', '#ffffff55', 2.6); frr(c, -8, -150, 16, 46, 7, '#f6a94a'); break;
    case 3: frr(c, -44, -26, 88, 26, 4, '#3d4657'); frr(c, -44, -54, 88, 30, 5, '#d99a55'); frr(c, -12, -150, 24, 98, 8, '#b87c45'); fp(c, 'M-30-12h60', null, 3, '#ffffff66'); break;
    case 4: frr(c, -13, -146, 26, 146, 8, '#fffdf5'); frr(c, -13, -146, 26, 62, 8, '#98d7f6'); fp(c, 'M-6-76v60', null, 4, '#e5e2d6'); break;
    case 5: frr(c, -42, -92, 84, 92, 4, '#2f7d5b'); frr(c, -34, -84, 68, 76, 2, '#f8f5e9', 2.4); ftx(c, '點名', 0, -56, 20, '#2f7d5b'); fp(c, 'M-26-34h52M-26-22h52', null, 2.4, '#8bb'); frr(c, -9, -150, 18, 60, 7, '#8b5529'); break;
    case 6: fp(c, 'M-44 0H34Q46-30 42-70H-44z', '#dfe6ee'); fp(c, 'M-44 0H34q5-8 7-15H-44z', '#ffffff', 2.4); frr(c, -13, -150, 26, 84, 8, '#7a4a25'); fel(c, 0, -130, 3, 3, '#ffd24d'); fel(c, 0, -92, 3, 3, '#ffd24d'); fel(c, -32, -58, 4, 4, '#7d8896', 2); break;
    case 7: fp(c, 'M-4-122L0 0 4-122z', '#fff'); fp(c, 'M-10-122h20q6-30-10-30t-10 30z', '#8b5529'); break;
    case 8: fp(c, 'M-44 0L-26-54h52L44 0z', '#e9c25b'); fp(c, 'M-26-6l6-44M-9-4l3-46M9-4L6-50M26-6l-6-44', null, 2.4, '#a9822a'); frr(c, -28, -62, 56, 12, 4, '#e5533d'); frr(c, -7, -152, 14, 92, 5, '#b87c45'); break;
    case 9: fel(c, 0, -28, 27, 28, '#c5ccd8', 3); fp(c, 'M-25-38h50M-26-20h52M-10-54v52M10-54v52', null, 2, '#7d8896'); frr(c, -20, -66, 40, 13, 4, '#ffd24d'); fp(c, 'M-15-66h30l-5-84h-20z', '#2b2f3d'); fel(c, 0, -104, 4, 6, '#e5533d'); break;
    case 10: pen('#ffcf33', '#d9940f', '#fff0b8'); for (let k = 0; k < 3; k++) { const s = 4 + 4 * Math.sin(t * 5 + k * 2); c.save(); c.translate([-19, 20, -16][k], [-120, -70, -40][k]); fp(c, `M0 ${-s}L${s * .3} 0 0 ${s} ${-s * .3} 0zM${-s} 0L0 ${s * .3} ${s} 0 0 ${-s * .3}z`, '#fff', 0); c.restore(); } break;
    default: c.save(); c.shadowColor = '#ff2d55'; c.shadowBlur = 16; frr(c, -5, -88, 10, 88, 5, '#ff8da3', 0); frr(c, -2, -86, 4, 84, 2, '#fff', 0); c.restore(); frr(c, -12, -152, 24, 66, 6, '#2b2f3d'); fel(c, 0, -116, 5, 5, '#e5533d', 2); frr(c, -12, -94, 24, 9, 2, '#aab3c2');
  }
}
/* 老師：站在桌子後面。hx、hy 是右手握的位置；mood：ok／aim／happy／shock／sad */
function fishTeacher(c, n, mood, hx, hy, t) {
  const P = FP[n], x = 128, y = -232 + Math.sin(t * 2.4) * 2, L = (d, w, s) => fp(c, d, null, w, s);
  c.lineJoin = c.lineCap = 'round';
  if (P.h === 'bob') fp(c, `M${x - 54} ${y - 6}C${x - 58} ${y - 74} ${x + 58} ${y - 74} ${x + 54} ${y - 6}q4 34-4 52h-92q-8-18-8-52z`, P.hc);
  if (P.h === 'bun') { fel(c, x + 14, y - 62, 23, 20, P.hc, 3); L(`M${x - 8} ${y - 76}l44 26`, 4, '#ffd24d'); }
  /* 身體 */
  fp(c, `M${x - 66} 10C${x - 68} -110 ${x - 52} -168 ${x - 14} -172h30C${x + 54} -168 ${x + 70} -110 ${x + 68} 10z`, P.c);
  if (P.h === 'cap') { fp(c, `M${x + 2} -170v176`, null, 3); fp(c, `M${x - 20} -170l21 22 21-22z`, P.c2); L(`M${x - 16} -168q16 74 32 0`, 2.5, '#333'); frr(c, x - 7, -132, 14, 10, 3, '#ffd24d', 2.5); }
  else { fp(c, `M${x - 20} -171L${x + 1} -138l21-33z`, P.c2); if (P.h === 'old') fp(c, `M${x - 4} -146h10l5 50-10 12-10-12z`, '#a8452f', 2.6); if (P.h === 'bob') { L(`M${x - 16} -168q17 92 34 0`, 3, '#e5533d'); frr(c, x - 12, -124, 26, 32, 3, '#fff', 2.6); fel(c, x + 1, -112, 5, 5, '#98d7f6'); } if (P.h === 'bun') { fp(c, `M${x - 40} 10v-96h82v96z`, '#f6ead2'); fel(c, x - 16, -54, 7, 7, '#e5533d'); fel(c, x + 4, -66, 6, 6, '#4aa3df'); fel(c, x + 20, -46, 7, 7, '#6bbf59'); } }
  /* 左手撐在桌上 */
  L(`M${x + 58} -122Q${x + 92} -70 ${x + 74} -12`, 31, FINK); L(`M${x + 58} -122Q${x + 92} -70 ${x + 74} -12`, 25, P.c); fel(c, x + 73, -8, 15, 11, P.s, 3);
  /* 頭 */
  frr(c, x - 13, y + 36, 27, 30, 8, P.s); fel(c, x - 47, y + 6, 9, 12, P.s, 3); fel(c, x + 47, y + 6, 9, 12, P.s, 3);
  fp(c, `M${x - 46} ${y - 8}C${x - 46} ${y - 60} ${x + 46} ${y - 60} ${x + 46} ${y - 8}C${x + 46} ${y + 34} ${x + 22} ${y + 50} ${x} ${y + 50}C${x - 22} ${y + 50} ${x - 46} ${y + 34} ${x - 46} ${y - 8}Z`, P.s);
  if (P.h === 'bob') fp(c, `M${x - 48} ${y - 2}C${x - 52} ${y - 62} ${x + 52} ${y - 62} ${x + 48} ${y - 2}Q${x + 38} ${y - 20} ${x + 30} ${y - 30}Q${x} ${y - 12} ${x - 34} ${y - 28}Q${x - 42} ${y - 18} ${x - 48} ${y - 2}Z`, P.hc);
  if (P.h === 'bun') fp(c, `M${x - 48} ${y + 4}C${x - 54} ${y - 64} ${x + 54} ${y - 64} ${x + 48} ${y + 4}Q${x + 36} ${y - 12} ${x + 20} ${y - 36}Q${x - 14} ${y - 10} ${x - 48} ${y + 4}Z`, P.hc);
  if (P.h === 'cap') { fp(c, `M${x - 47} ${y - 12}C${x - 50} ${y - 66} ${x + 50} ${y - 66} ${x + 47} ${y - 12}Q${x} ${y - 34} ${x - 47} ${y - 12}Z`, '#e5533d'); fp(c, `M${x - 46} ${y - 14}Q${x - 78} ${y - 10} ${x - 80} ${y - 2}Q${x - 40} ${y - 16} ${x + 4} ${y - 24}Z`, '#c23f2b'); ftx(c, '體', x + 4, y - 40, 17, '#fff'); }
  if (P.h === 'old') { fp(c, `M${x - 47} ${y + 4}Q${x - 62} ${y - 22} ${x - 40} ${y - 36}Q${x - 36} ${y - 14} ${x - 47} ${y + 4}ZM${x + 47} ${y + 4}Q${x + 62} ${y - 22} ${x + 40} ${y - 36}Q${x + 36} ${y - 14} ${x + 47} ${y + 4}Z`, P.hc); L(`M${x - 8} ${y - 48}q10-14 22-4`, 3.5, P.hc); }
  const e = (dx, d) => L(`M${x + dx} ${y + 2}${d}`, 3.6, FINK), B = (dx, a, b) => L(`M${x + dx - 9} ${y - 15 + a}l18 ${b}`, 4, P.h === 'old' ? '#8d8d96' : P.h === 'cap' ? FINK : P.hc);
  if (mood === 'happy') { e(-28, 'q8-11 16 0'); e(8, 'q8-11 16 0'); } else if (mood === 'sad') { e(-28, 'q8 7 16 0'); e(8, 'q8 7 16 0'); }
  else { const r = mood === 'shock' ? 9 : 6.5; for (const dx of [-20, 16]) { if (mood === 'shock') fel(c, x + dx, y + 2, r, r * 1.15, '#fff', 3); fel(c, x + dx - (mood === 'aim' ? 2.5 : 0), y + (mood === 'aim' ? 4 : 2), mood === 'shock' ? 3 : 5, mood === 'shock' ? 3 : 6.5, FINK); } }
  if (mood === 'aim') { B(-20, 2, 5); B(18, 7, -5); } else if (mood === 'shock') { B(-20, -5, -3); B(18, -8, 3); } else if (mood === 'sad') { B(-20, 3, -6); B(18, -3, 6); } else { B(-20, 0, -1); B(18, -1, 1); }
  if (P.g) { for (const dx of [-20, 16]) { c.beginPath(); c.roundRect(x + dx - 14, y - 9, 28, 23, P.h === 'old' ? 11 : 7); c.fillStyle = '#ffffff30'; c.fill(); c.strokeStyle = P.h === 'old' ? '#8a5a20' : '#333'; c.lineWidth = 3; c.stroke(); } L(`M${x - 6} ${y - 1}h8`, 3, '#333'); }
  c.globalAlpha = .4; fel(c, x - 32, y + 20, 8, 5, '#ff6f6f'); fel(c, x + 30, y + 20, 8, 5, '#ff6f6f'); c.globalAlpha = 1;
  if (mood === 'happy') fp(c, `M${x - 14} ${y + 22}h26q-3 16-13 16t-13-16z`, '#9b2c3c'); else if (mood === 'shock') fel(c, x - 1, y + 30, 7, 10, '#9b2c3c', 3); else if (mood === 'sad') L(`M${x - 10} ${y + 32}q9-9 18 0`, 3.6, FINK); else L(mood === 'aim' ? `M${x - 9} ${y + 28}h15` : `M${x - 11} ${y + 25}q10 10 20 0`, 3.6, FINK);
  /* 右手：手臂可以伸得很長。先畫手臂，回傳畫手掌的函式（手掌要蓋在切具上） */
  const sx = x - 44, sy = -128, mx = (sx + hx) / 2 + 12, my = (sy + hy) / 2 + 46, d = `M${sx} ${sy}Q${mx} ${my} ${hx} ${hy}`; L(d, 31, FINK); L(d, 25, P.c);
  return () => { fel(c, hx, hy, 17, 15, P.s, 3); L(`M${hx - 12} ${hy - 5}h13M${hx - 13} ${hy + 3}h13`, 2.4, FINK); };
}
/* 背景：教室，天色依關卡改變。v＝看得到的範圍 {x0,x1,y0,y1} */
function fishRoom(c, v, L, title) {
  const W = [['#ffd9a8', '#ffb38a', '#fff0d2'], ['#9fdcff', '#d8f3ff', '#fff3d9'], ['#6fc7ff', '#c8eeff', '#fff5dc'], ['#8fd0f5', '#ffe9b8', '#fff0cf'], ['#ff9a62', '#ffd28a', '#ffe0ba'], ['#1b2350', '#46508f', '#cfc9dd']][L.w], w = v.x1 - v.x0;
  c.fillStyle = W[2]; c.fillRect(v.x0, v.y0, w, v.y1 - v.y0);
  c.fillStyle = '#7fb69a'; c.fillRect(v.x0, -150, w, 160); c.fillStyle = '#5f9a7d'; c.fillRect(v.x0, -156, w, 9);
  c.strokeStyle = '#0000000d'; c.lineWidth = 3; for (let x = Math.ceil(v.x0 / 60) * 60; x < v.x1; x += 60) { c.beginPath(); c.moveTo(x, -146); c.lineTo(x, 0); c.stroke(); }
  /* 窗 */
  const win = (x, y, a, b) => { const g = c.createLinearGradient(0, y, 0, y + b); g.addColorStop(0, W[0]); g.addColorStop(1, W[1]); frr(c, x, y, a, b, 6, g, 0); c.save(); c.beginPath(); c.rect(x, y, a, b); c.clip();
    if (L.w === 5) { for (let i = 0; i < 16; i++) fel(c, x + (i * 47) % a, y + (i * 31) % (b * .7), 1.6, 1.6, '#fff'); fel(c, x + a * .7, y + b * .28, 17, 17, '#ffefb0'); fel(c, x + a * .7 - 8, y + b * .25, 15, 15, '#2b3566'); } else { fel(c, x + a * .74, y + b * [.72, .3, .22, .34, .68][L.w], 20, 20, L.w === 4 ? '#ff6b4a' : '#fff3b0'); for (const [p, q] of [[.28, .3], [.62, .5]]) { fel(c, x + a * p, y + b * q, 24, 10, '#ffffffcc'); fel(c, x + a * p + 12, y + b * q - 8, 14, 10, '#ffffffcc'); } }
    fel(c, x + a * .2, y + b + 4, a * .5, 26, L.w === 5 ? '#1c3a33' : '#6fb56a'); fel(c, x + a * .85, y + b + 6, a * .4, 34, L.w === 5 ? '#17302b' : '#4f9a5b'); c.restore();
    c.strokeStyle = '#8b5529'; c.lineWidth = 9; c.strokeRect(x, y, a, b); c.lineWidth = 6; c.beginPath(); c.moveTo(x + a / 2, y); c.lineTo(x + a / 2, y + b); c.moveTo(x, y + b * .45); c.lineTo(x + a, y + b * .45); c.stroke(); };
  const wide = v.x1 > 560, half = v.x1, bx = wide ? -330 : -half + 8, bw = wide ? 660 : half * 2 - 190, gx = wide ? 350 : half - 170, gw = wide ? 212 : 158;
  if (wide) win(-560, -392, 190, 215); if (v.x1 > 790) { win(590, -392, 190, 215); win(-800, -392, 190, 215); }
  /* 標語 */
  { const y = -398, h = wide ? 128 : 104, z = wide ? 43 : 33; frr(c, gx, y, gw, h, 8, '#fffaf0', 3); frr(c, gx + 6, y + 6, gw - 12, h - 12, 5, null, 0); c.strokeStyle = '#2f7d5b'; c.lineWidth = 2.5; c.stroke(); ftx(c, 'Discover', gx + gw / 2, y + h * .34, z, '#1f5f45', 0, '', 'italic 700'); ftx(c, 'yourself', gx + gw / 2, y + h * .68, z, '#c9571f', 0, '', 'italic 700'); fel(c, gx + 13, y + 13, 3.5, 3.5, '#d79a1e', 1.5); fel(c, gx + gw - 13, y + 13, 3.5, 3.5, '#d79a1e', 1.5); }
  /* 黑板 */
  frr(c, bx, -412, bw, 236, 6, '#8b5529', 3); frr(c, bx + 11, -401, bw - 22, 214, 3, '#23543f', 0); c.fillStyle = '#ffffff0b'; c.beginPath(); c.ellipse(bx + 210, -320, 190, 50, -.2, 0, 7); c.fill();
  c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#f8f5e9'; c.font = '700 44px "LXGW WenKai TC","BiauKai","DFKai-SB",serif'; c.fillText(title, bx + 36, -358); c.font = '400 25px "LXGW WenKai TC","BiauKai",serif'; c.fillStyle = '#ffe27a'; c.fillText(L.t, bx + 38, -316);
  c.strokeStyle = '#98d7f6'; c.lineWidth = 3; if (wide) { c.beginPath(); c.arc(246, -330, 34, 0, 7); c.moveTo(246, -364); c.lineTo(246, -296); c.moveTo(212, -330); c.lineTo(280, -330); c.stroke(); }
  frr(c, bx, -180, bw, 11, 3, '#b87c45', 2.5); frr(c, bx + 44, -190, 34, 10, 2, '#fff', 2); frr(c, bx + 84, -188, 24, 8, 3, '#ffa6b5', 2); if (wide) frr(c, 262, -194, 46, 14, 3, '#3d4657', 2);
  /* 高的畫面：上面掛彩旗和時鐘 */
  if (v.y0 < -560) { const y = Math.max(v.y0 + 190, -690); if (v.y0 < -700) { fel(c, 0, y + 30, 50, 50, '#8b5529', 3); fel(c, 0, y + 30, 41, 41, '#fff', 2); const [h, m] = L.t.split(':').map(Number); c.lineWidth = 6; c.strokeStyle = FINK; for (const [a, l, z] of [[(h % 12 + m / 60) / 12, 20, 6], [m / 60, 31, 4]]) { c.lineWidth = z; c.beginPath(); c.moveTo(0, y + 30); c.lineTo(Math.sin(a * 6.283) * l, y + 30 - Math.cos(a * 6.283) * l); c.stroke(); } }
    c.lineWidth = 3; c.beginPath(); c.moveTo(v.x0, -500); c.quadraticCurveTo(0, -430, v.x1, -500); c.stroke(); for (let i = 0; i < 9; i++) { const p = (i + .5) / 9, x = v.x0 + w * p, yy = -500 + 70 * 2 * p * (1 - p); fp(c, `M${x - 20} ${yy}h40l-20 34z`, ['#ffa6b5', '#ffe27a', '#98d7f6', '#b4e8a6'][i % 4], 2.5); } }
  c.lineWidth = 3;
  /* 桌子 */
  const g = c.createLinearGradient(0, -34, 0, 52); g.addColorStop(0, '#d8a066'); g.addColorStop(1, '#e9b87c'); c.fillStyle = g; c.fillRect(v.x0, -34, w, 86); c.strokeStyle = '#b87c4555'; c.lineWidth = 2; for (let y = -22; y < 50; y += 15) { c.beginPath(); c.moveTo(v.x0, y); c.bezierCurveTo(v.x0 + w * .3, y + 5, v.x0 + w * .6, y - 5, v.x1, y + 2); c.stroke(); }
  c.fillStyle = FINK; c.fillRect(v.x0, -36, w, 3); c.fillStyle = '#a86a35'; c.fillRect(v.x0, 52, w, 20); c.fillStyle = FINK; c.fillRect(v.x0, 51, w, 3);
  c.fillStyle = '#8b5529'; c.fillRect(v.x0, 72, w, Math.max(0, v.y1 - 72)); c.fillStyle = '#00000022'; c.fillRect(v.x0, 72, w, 9);
  if (v.y1 > 190) for (const x of [-275, 15]) { frr(c, x, 104, 260, 96, 8, '#a86a35', 3); frr(c, x + 96, 140, 68, 16, 8, '#e9c25b', 3); if (v.y1 > 330) { frr(c, x, 220, 260, 96, 8, '#a86a35', 3); frr(c, x + 96, 256, 68, 16, 8, '#e9c25b', 3); } }
  /* 切割墊 */
  fp(c, 'M-76-25H76L94 36H-94Z', '#2f8f6b'); c.save(); c.clip(new Path2D('M-76-25H76L94 36H-94Z')); c.strokeStyle = '#ffffff44'; c.lineWidth = 1.6; for (let i = -5; i < 6; i++) { c.beginPath(); c.moveTo(i * 16, -25); c.lineTo(i * 19.800, 36); c.stroke(); } for (const y of [-12, 3, 19]) { c.beginPath(); c.moveTo(-94, y); c.lineTo(94, y); c.stroke(); } c.strokeStyle = '#ffe27a'; c.lineWidth = 3.5; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(0, -25); c.lineTo(0, 36); c.stroke(); c.restore();
  /* 沒收箱 */
  fp(c, 'M226-40h92l-7 62h-78z', '#c98a4e'); fel(c, 272, -40, 46, 9, '#5a3416', 3); frr(c, 240, -20, 64, 27, 4, '#fff', 2.5); ftx(c, '沒收箱', 272, -6, 17, '#c92a2a');
}
