'use strict';
/* 校園切切魚：魚慢慢游進教室，老師瞄準出手，魚會閃躲；切到以後可以一直切成很多塊。
   點一下是一刀，按住劃過去是連續切。遊戲自己有一層全螢幕畫面（#fs），不經過 app.js 的 draw()，離開時整層拿掉。
   紀錄存在 S.fish。fish-data.js 是魚種和關卡，fish-art.js 是圖和切塊。 */
const fishFresh = () => ({ lv: 0, star: [], coin: 0, own: [0], tool: 0, who: 0, seen: [], shows: [], best: 0, rush: 0, cut: 0, told: false, v2: 0, bits: 0, most: 0 });
let fg = null; /* 這一層畫面和正在玩的一局。f 是魚、pc 是碎塊、gr 是每條魚的切塊紀錄 */
const fS = () => S.fish;
const fEsc = s => esc(s);

/* ---------- 聲音：全部用振盪器合成，曲子是自己寫的 ---------- */
const FNOTE = [0, 2, 4, 7, 9, 12, 14, 16], fHz = n => 261.63 * 2 ** (n / 12);
const FTUNE = [0, 2, 3, 4, 3, 2, 3, 1, 0, 2, 4, 5, 4, 3, 2, 1, 2, 3, 4, 6, 5, 4, 3, 2, 1, 2, 3, 1, 2, 1, 0, 0];
let fBus = null;
function fTone(f, t, len, v, type = 'triangle', to = 0) {
  if (S.mute || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + len); g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(v, s + .006); g.gain.exponentialRampToValueAtTime(.0008, s + len); o.connect(g).connect(fBus || ac.destination); o.start(s); o.stop(s + len + .02);
}
let fNz;
function fNoise(t, len, v, f, q = 1, type = 'bandpass') {
  if (S.mute || !ac) return; if (!fNz) { fNz = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate); const d = fNz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), s = ac.currentTime + t; n.buffer = fNz; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.0008, s + len); n.connect(b).connect(g).connect(fBus || ac.destination); n.start(s); n.stop(s + len);
}
const FX = {
  land() { fTone(130, 0, .09, .16, 'sine', 70); },
  /* 每切一刀就是曲子的下一個音，連切會變成旋律 */
  slice(i) { const t = performance.now(); fNoise(0, .06, .34, 4200 + (i % 7) * 500, .8, 'highpass'); fTone(90, 0, .05, .3, 'sine', 50); if (t - (FX.at || 0) > 45) { FX.at = t; fTone(fHz(FNOTE[FTUNE[i % FTUNE.length]] + 12), 0, .24, .17); } },
  swish() { fNoise(0, .11, .1, 1500, .8); },
  slam() { fTone(150, 0, .12, .5, 'sine', 50); fNoise(0, .05, .5, 1900, .7); },
  cut(g) { fNoise(0, .09, .45, 5200, .8, 'highpass'); const c = g === 2 ? [12, 16, 19, 24] : g === 1 ? [12, 16, 19] : [12, 16]; c.forEach((n, i) => fTone(fHz(n), .02 + i * .035, .3, .16)); },
  bad() { fTone(300, 0, .16, .2, 'square', 180); fTone(200, .15, .3, .2, 'square', 90); }, boing() { fTone(180, 0, .28, .2, 'sine', 620); },
  whistle() { fTone(700, 0, .55, .13, 'sine', 1900); }, ding() { fTone(1568, 0, .5, .16, 'sine'); fTone(2093, .09, .6, .12, 'sine'); },
  win() { [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => fTone(fHz(n + 12), i * .11, .32, .2)); }, lose() { [7, 5, 3, 0].forEach((n, i) => fTone(fHz(n), i * .2, .42, .22)); }, coin() { fTone(1319, 0, .08, .14, 'square'); fTone(1760, .07, .22, .12, 'square'); }
};

/* ---------- 表演 ---------- */
const FSONG = [
  /* [旋律（-1 是休止）, 一個音幾秒, 低音] */
  [[0, 0, 4, 4, 7, 7, 4, -1, 5, 5, 4, 4, 2, 2, 0, -1, 0, 0, 4, 4, 7, 7, 9, -1, 7, 5, 4, 2, 0, 7, 12, -1], .22, [0, 0, 5, 7]],
  [[7, -1, 9, 7, 4, -1, 0, -1, 5, -1, 7, 5, 2, -1, -1, -1, 4, -1, 5, 7, 9, -1, 12, -1, 11, 9, 7, 2, 0, -1, -1, -1], .25, [0, 5, 9, 7]],
  [[12, 7, 12, 7, 9, 7, 5, 4, 5, 0, 5, 0, 7, 5, 4, 2, 12, 7, 12, 14, 16, 14, 12, 9, 7, 9, 11, 7, 12, -1, 12, -1], .17, [0, 5, 0, 7]],
  [[0, -1, 3, 0, 5, -1, 3, 7, -1, 7, 5, 3, 5, -1, 3, 0, 0, -1, 3, 0, 7, -1, 10, 12, -1, 12, 10, 7, 5, 3, 0, -1], .19, [0, 8, 5, 7]]
];
function fShow(id, done) {
  fStop(); if (ac) { fBus = ac.createGain(); fBus.connect(ac.destination); }
  const [m, d, b] = FSONG[id]; m.forEach((n, i) => { if (n >= 0) fTone(fHz(n + 12), .15 + i * d, d * 1.6, .17, id === 3 ? 'square' : 'triangle'); if (i % 4 === 0) fTone(fHz(b[i >> 3] - 12), .15 + i * d, d * 2.4, .2, 'sine'); if (i % 4 === 2) fNoise(.15 + i * d, .06, .16, 6000, .6, 'highpass'); if (i % 4 === 0) fTone(120, .15 + i * d, .1, .3, 'sine', 50); });
  if (!fS().shows.includes(id)) { fS().shows.push(id); save(); }
  fg.show = { id, t: 0, len: m.length * d + .7, beat: d * 2, done };
}
function fStop() { if (fBus) { try { fBus.disconnect(); } catch { /* 已經斷開 */ } } fBus = null; }
function fShowEnd() { const s = fg.show; fg.show = null; fStop(); fg.last = 0; if (s && s.done) s.done(); }
function fShowDraw(c, v) {
  const s = fg.show, t = s.t, b = t / s.beat, hop = x => Math.abs(Math.sin(x * Math.PI)) * 26, half = Math.min(360, (v.x1 - v.x0) / 2), z = half / 360, cap = (x, y = -395) => { c.save(); c.translate(0, y); c.scale(z, z); ftx(c, x, 0, 0, 44, '#fff', 11); c.restore(); };
  c.fillStyle = s.id === 3 ? '#150b2ee8' : '#0b1c14c4'; c.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
  const put = (k, x, y, sc, mood, r = 0, f = 1) => { c.save(); c.translate(x * z, y * z - (1 - z) * 110); c.scale(sc * f * z, sc * z); c.rotate(r); fishBody(c, k, { t, mood, item: false }); c.restore(); };
  if (s.id === 0) {
    for (let i = 0; i < 9; i++) { const r = Math.floor(i / 3), x = (i % 3 - 1) * 215 + (r & 1 ? 34 : -34), turn = Math.floor(b / 4) & 1 ? -1 : 1; put([0, 2, 5, 3, 4, 6, 1, 9, 10][i], x, -285 + r * 130 - hop(b), .95, 'happy', Math.sin(b * Math.PI) * .3, turn); }
    cap(['一', '二', '三', '四'][Math.floor(b) % 4] + (Math.floor(b / 4) & 1 ? '，換邊！' : '，跳！'));
  } else if (s.id === 1) {
    for (const y of [0, 1]) { c.fillStyle = y ? '#8b5529' : '#a86a35'; c.fillRect(-340 * z, (-155 + y * 105) * z - (1 - z) * 110, 680 * z, 105 * z); }
    for (let i = 0; i < 8; i++) { const r = i < 4 ? 0 : 1, on = Math.floor(b / 2) % 2 === r || b > 12; put([3, 2, 12, 7, 0, 8, 4, 5][i], (i % 4 - 1.5) * 165 + r * 16, -195 + r * 108 - (on ? hop(b) * .3 : 0), .92, on ? 'sing' : 'ok', on ? Math.sin(b * 2) * .07 : 0, i % 4 < 2 ? 1 : -1); }
    for (let i = 0; i < 5; i++) { const p = (t * .35 + i / 5) % 1; c.globalAlpha = 1 - p; ftx(c, i & 1 ? '♪' : '♫', (Math.sin(i * 9) * 260 + Math.sin(t * 3 + i) * 15) * z, -250 - p * 120, 38, '#ffe27a', 7); c.globalAlpha = 1; }
    cap(['切切切，切得準', '作業今天要交齊', '睡覺請回家再睡', '手機收進書包裡'][Math.min(3, Math.floor(b / 4))]);
  } else if (s.id === 2) {
    c.fillStyle = '#d9694a'; c.fillRect(v.x0, -300, v.x1 - v.x0, 270); c.strokeStyle = '#fff'; c.lineWidth = 4; for (let y = -300; y <= -30; y += 90) { c.beginPath(); c.moveTo(v.x0, y); c.lineTo(v.x1, y); c.stroke(); }
    const q = t / s.len, W = half + 130; [[8, 1.05, 0], [0, .98, .3], [9, 1.02, .6]].forEach(([k, sp, o], r) => { for (let n = 0; n < 2; n++) { const p = (q * 2.2 * sp + o * .5 + n * .5) % 1, x = -W + p * 2 * W, trip = r === 1 && q > .55 && q < .68; c.save(); c.translate(x, -258 + r * 90 - hop(b * 2 + o) * .5); c.scale(.85, .85); c.rotate(trip ? t * 14 : .05); fishBody(c, n ? [1, 6, 4][r] : k, { t: t * 1.6, mood: trip ? 'scare' : 'happy', item: false }); if (!n) { c.translate(64, 10); c.rotate(.5); frr(c, -4, -16, 8, 32, 4, ['#ffe27a', '#98d7f6', '#b4e8a6'][r]); } c.restore(); } });
    cap(q < .5 ? '接棒！快！' : q < .7 ? '啊，跌倒了！' : '加油！快到了！');
  } else {
    for (let i = 0; i < 6; i++) { c.save(); c.translate(0, -470); c.rotate(Math.sin(t * 1.3 + i) * .5 + (i - 2.5) * .3); c.fillStyle = ['#ff5d8f33', '#ffe27a33', '#67c9ff33'][i % 3]; c.beginPath(); c.moveTo(0, 0); c.lineTo(-75, 620); c.lineTo(75, 620); c.fill(); c.restore(); }
    for (let i = 0; i < 28; i++) fel(c, Math.sin(i * 7.3 + t * .7) * half, -430 + (i * 53 + t * 30) % 430, 4, 4, ['#ff9ec0', '#ffe27a', '#9fe0ff'][i % 3]);
    for (let i = 0; i < 6; i++) put([3, 1, 4, 13, 9, 2][i], (i % 3 - 1) * 235 + (i > 2 ? 0 : 0), (i > 2 ? -60 : -300) - hop(b + i * .5) * .8, .8, 'happy', Math.sin(b * Math.PI + i) * .35, Math.floor(b / 2 + i) & 1 ? 1 : -1);
    put(11, Math.sin(b * .8) * 50, -182 - hop(b) * 1.1, 1.35, 'sing', Math.sin(b * Math.PI) * .22, Math.floor(b / 4) & 1 ? -1 : 1);
    fel(c, 0, -415 + 0, 0, 0, '#fff'); cap(b < 8 ? fT('下班囉！', '放學囉！') : '大家明天見！', -420);
  }
  ftx(c, '點一下跳過', 0, 62, 20, '#fff', 5);
}

/* ---------- 格物仙境的入口（網址帶 ?from=xianjing，給學生玩） ----------
   離開鍵改成回仙境，收起紓壓模式和上下班的說法，每局結束把積分送給仙境。格式由仙境統一訂，麻將、棋類共用。 */
const FXJ = new URLSearchParams(location.search).get('from') === 'xianjing', FORG = 'https://ckboy7788.github.io';
const fT = (a, b) => FXJ ? b : a;
if (FXJ) { FN[30] = '切到停不下來！'; FN[42] = '刀神！'; FTAUNT[2] = '太慢了～'; }
function fPost(m) { if (parent !== window) try { parent.postMessage(m, FORG); } catch (e) { } }
function fLeave() { fPost({ type: 'ck-game-exit', v: 1 }); if (parent === window) location.href = FORG + '/shiban-sect/'; }
/* 積分 0～10：過關看每條切幾塊、扣幾顆心、第幾關；挑戰模式看分數。輸了 0 分，不到 15 秒不計 */
function fPoint(win) {
  const g = fg; if (!win) return 0; if (g.kind === 'end') return Math.min(10, Math.round(g.score / 350));
  const avg = g.cuts ? (g.bits + g.cuts * 2) / g.cuts : 0;
  return fClamp(Math.round(fClamp((avg - 4) / 4, 0, 5) + Math.max(0, 2 - g.lost) + Math.min(3, g.lv >> 2)), 1, 10);
}
function fSend(win) {
  const g = fg; if (!FXJ || g.demo || g.kind === 'calm' || g.t < 15) return '';
  const end = g.kind === 'end', m = { type: 'ck-game-score', v: 1, game: 'fish', result: win ? 'win' : 'lose', mode: 'cpu', level: Math.min(4, 1 + (end ? g.wave >> 1 : g.lv >> 2)), points: fPoint(win), raw: g.score, secs: Math.round(g.t), id: 'fish-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10) };
  try { let a = JSON.parse(localStorage.getItem('ck-game-scores')); if (!Array.isArray(a)) a = []; a.push(m); localStorage.setItem('ck-game-scores', JSON.stringify(a.slice(-50))); } catch (e) { }
  fPost(m); return `<p>這局積分 <b>${m.points}</b> 分</p>`;
}

/* ---------- 進出 ---------- */
function fishRoute() {
  if (cur === 'fish') { if (!fg) fishOpen(); } else if (fg) fishClose();
}
function fishOpen() {
  const s = fS(); if (!s.v2) Object.assign(s, { v2: 1, lv: 0, star: [], best: 0, seen: [] }); /* 2027-01-02 改玩法，關卡重新開始，章和切具留著 */
  const el = document.createElement('div'); el.id = 'fs';
  el.innerHTML = '<canvas aria-label="校園切切魚遊戲畫面"></canvas><div id="fhud" hidden><div id="fhp"></div><div id="fbar"><i></i><b></b></div><div id="fcb"></div><button id="fpause" data-f="pause" aria-label="暫停">❚❚</button></div><div id="fpan"></div><div id="fsay" role="status"></div>';
  document.body.append(el); document.body.classList.add('fson');
  const cv = $('canvas', el); fg = { el, cv, c: cv.getContext('2d'), clock: 0, L: FL[0], last: 0, mood: 'ok', shake: 0, mode: 'menu', bgk: '', st: new Map(), tip: { x: 4, y: -190 }, aim: null };
  el.addEventListener('pointerdown', fDown); el.addEventListener('pointermove', fMove); for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, e => { if (fg) fg.st.delete(e.pointerId); });
  el.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b && !b.disabled) { fAct(b.dataset.f, b.dataset.v); save(); } });
  el.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('keydown', fKey, true); document.addEventListener('visibilitychange', fHide); addEventListener('resize', fSize);
  fSize(); fDemo(); fMenu(); fg.raf = requestAnimationFrame(fLoop);
  if (document.fonts) document.fonts.ready.then(() => { if (fg) fg.bgk = ''; });
}
function fishClose() {
  cancelAnimationFrame(fg.raf); document.removeEventListener('keydown', fKey, true); document.removeEventListener('visibilitychange', fHide); removeEventListener('resize', fSize); fStop();
  fg.el.remove(); document.body.classList.remove('fson'); fg = null;
}
function fHide() { if (document.hidden && fg) { if (fg.show) fShowEnd(); if (fg.mode === 'play') fPause(); } }
const fishBusy = () => !!fg && (fg.mode !== 'menu' || !!fg.show);
function fSize() {
  const r = Math.min(fg.lite ? 1.2 : 2, devicePixelRatio || 1), w = innerWidth, h = innerHeight, g = fg; g.cv.width = w * r; g.cv.height = h * r; g.cv.style.width = w + 'px'; g.cv.style.height = h + 'px';
  const s = Math.min(w / 590, h / 545); g.s = s; g.r = r; g.w = w; g.h = h; const gy = h > w ? h * (g.low ? .46 : .78) : h - 92 * s; /* 直拿時首頁選單在下面，老師往上移 */
  g.ox = w / 2; g.oy = gy; g.v = { x0: -w / 2 / s, x1: w / 2 / s, y0: -gy / s, y1: (h - gy) / s }; g.bgk = '';
  /* 魚游動的範圍：避開上面的狀態列，最低到桌面 */
  g.b = { x0: g.v.x0 + 62, x1: g.v.x1 - 62, y0: g.v.y0 + 54 / s + 46, y1: -34 };
}

/* ---------- 一局 ---------- */
const FLIFE = 12, fR = (a, b) => a + (b - a) * Math.random(), fClamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fPlay = (n, ...a) => { if (fg && !fg.demo) FX[n](...a); };
function fReset(o) { Object.assign(fg, { f: [], pc: [], gr: [], fx: [], pop: [], tr: [], q: [], t: 0, next: .5, all: 0, done: 0, hp: 5, got: 0, lost: 0, bits: 0, most: 0, cuts: 0, score: 0, wave: 0, press: 100, freeze: 0, flash: 0, ending: 0, fail: false, last: 0, paused: false, demo: false, showAt: -1, note: 0, mood: 'aim', moodT: 0, aim: null, chops: [], later: [], slowmo: 0 }, o); fg.st.clear(); }
function fRun(mode, lv = 0) {
  const g = fg, L = mode === 'calm' ? { t: `${pad(new Date().getHours())}:${pad(new Date().getMinutes())}`, n: '紓壓時間', w: 4, c: 0, m: 4, e: .7, g: 0, f: {} } : mode === 'end' ? { t: '18:00', n: fT('加班中', '挑戰中'), w: 5, c: 10, m: 4, e: 1.9, g: .7, f: { late: 2, sleep: 1, chat: 1, phone: 1, note: 1, good: 1 } } : FL[lv];
  fReset({ mode: 'play', kind: mode, lv, L }); if (mode !== 'calm') fFill();
  if (L.show !== undefined && (!fS().shows.includes(L.show) || Math.random() < .25)) g.showAt = Math.ceil(g.all / 2);
  fLow(false); fPanel(''); fHud(); $('#fhud').hidden = false; fSay(L.n);
}
function fFill() { const g = fg; g.q = fishList(g.L, Math.random); g.all = g.done + g.q.reduce((a, k) => a + (k === 'chat' || k === 'copy' ? 2 : 1), 0); }
function fDemo() { fReset({ kind: 'demo', demo: true, mood: 'ok', bot: 1.2, L: { ...FL[Math.min(fS().lv, FL.length - 1)], m: 3, e: 1.2, g: 0, show: undefined } }); $('#fhud').hidden = true; }
function fSpawn(k, o = {}) {
  const g = fg, b = g.b, F = FK[FI[k]], sd = o.sd || (Math.random() < .5 ? -1 : 1), z = k === 'boss' ? 1.5 : g.kind === 'calm' ? 1.25 : 1.06;
  const f = { k: FI[k], F, z, sd, x: sd * (g.v.x1 + 80), y: k === 'jump' ? b.y1 : o.y !== undefined ? o.y : fR(b.y0, b.y1 - 40), vx: -sd * F.v, vy: 0, dir: -sd, life: FLIFE - (g.kind === 'lv' ? g.lv * .3 : Math.min(5, g.wave * .6)), t: fR(0, 9), m: 'swim', mt: fR(1, 2.4), tired: 0, inv: 0, ch: fHard(F), dn: 0, seenAt: -9, hp: k === 'boss' ? 3 : 1, trip: 0, ok: !!F.ok };
  fWay(f); if (k === 'run') { f.y = fR(b.y0 + 30, b.y1 - 60); f.wx = -sd * (g.v.x1 + 100); f.wy = f.y; fPlay('whistle'); } if (k === 'sleep') f.mt = fR(.8, 1.6); g.f.push(f); return f;
}
function fWay(f) { const b = fg.b; f.wx = f.F.k === 'note' ? (f.x > 0 ? fR(b.x0, b.x0 * .4) : fR(b.x1 * .4, b.x1)) : fR(b.x0, b.x1); f.wy = fR(b.y0, b.y1); }
function fEnter(k) {
  if (k === 'chat') { const a = fSpawn('chat'), b = fSpawn('chat', { sd: a.sd, y: a.y + 34 }); b.x += a.sd * 104; b.mate = a; a.mate = b; b.fol = true; }
  else if (k === 'copy') { const a = fSpawn('copy', { sd: -1 }), b = fSpawn('copy', { sd: 1, y: a.y }); b.mate = a; a.mate = b; b.fol = true; }
  else fSpawn(k);
}
const fAway = f => !f || f.dead || f.gone;
/* 連躲幾次才喘：後面的關卡多一次 */
const fHard = F => F.h + (fg.kind === 'lv' && fg.lv >= 7 && F.h > 1 || fg.kind === 'end' && fg.wave > 2 ? 1 : 0);
/* 分心時反應慢，多半躲不掉；真的喘的時候一定切得到 */
const fBlind = f => f.m === 'busy' && f.F.k !== 'dead';
/* 閃躲的花招。刀快到了才動，所以看起來都是差一點 */
const FTRICK = ['slip', 'slip', 'hop', 'roll', 'flat', 'round'];
function fDodge(f, x, y, near) {
  const g = fg, b = g.b, k = f.F.k, big = k === 'boss'; let tr = near || big ? FTRICK[ri(big ? 3 : FTRICK.length)] : 'slip';
  /* 往比較寬的那邊閃，不要卡在牆角 */
  let sx = f.x === x ? (Math.random() < .5 ? -1 : 1) : Math.sign(f.x - x), sy = f.y > y ? 1 : -1; const W = f.F.s[0] * f.z, H = f.F.s[1] * f.z; if (Math.abs(f.x + sx * W * 2) > b.x1) sx = -sx; if (f.y + sy * 120 < b.y0 || f.y + sy * 120 > b.y1) sy = -sy;
  f.trk = tr; f.inv = .34; f.dash = .3; f.spin = 0;
  if (tr === 'slip') { f.vx = sx * W * 11; f.vy = sy * fR(40, 190); }
  else if (tr === 'hop') { f.vx = sx * fR(60, 200); f.vy = sy * (H + 62) * 8; }
  else if (tr === 'roll') { f.vx = sx * W * 8.5; f.vy = -sy * 130; f.spin = .42; }
  else if (tr === 'flat') { f.vx = sx * 90; f.vy = 0; f.flat = .42; f.inv = .42; }
  else { /* 從刀子底下繞到另一邊 */ f.vx = (x - f.x) * 4 - sx * W * 9; f.vy = sy * 420; if (Math.abs(f.x + f.vx * .2) > b.x1) f.vx = -f.vx; }
  if (Math.abs(f.vx) > 60) f.dir = f.vx < 0 ? -1 : 1; f.dn++; f.ch--; if (f.dn < 7) f.life += 1.3; f.fake = 0;
  /* 躲完：沒體力就喘，不然挑釁，有時還會假裝喘 */
  if (f.ch <= 0) { f.tired = big ? 1.3 : 2; f.ch = Math.max(1, fHard(f.F) - 1); } else if (Math.random() < (k === 'dead' ? .7 : .16)) f.fake = 1.3; else f.taunt = .95;
  if (f.m === 'busy') { f.m = 'swim'; f.mt = fR(2, 4); }
  const own = k === 'hw' ? ['我有寫！', '只是沒帶！', '放在家裡！', '被狗吃了！'][Math.min(3, f.dn - 1)] : k === 'dead' && f.dn === 1 ? '騙你的！' : k === 'sleep' && f.dn === 1 ? '夢遊中～' : '';
  fPop(own || (near ? FNEAR[ri(FNEAR.length)] : '閃！'), f.x, f.y - 62, '#98d7f6', near ? 32 : 27); fPlay('boing'); fPlay('swish');
  if (near) { g.slowmo = .16; if (g.mood !== 'happy') fMood('shock', .45); for (let i = 0; i < 4; i++) g.fx.push({ x: f.x - sx * W * .7, y: f.y, vx: -sx * fR(30, 160), vy: fR(-200, -60), l: .5, m: .5, c: f.F.c, r: 4, st: false }); }
  if (f.taunt > 0 && !own) g.later.push({ at: g.clock + .42, f, s: FTAUNT[ri(FTAUNT.length)] });
}
/* 出手的瞬間，附近的魚決定躲不躲。同一劃隔一下子才會再判斷一次 */
function fThreat(x, y, id, wait = 0) {
  const g = fg; if (g.demo) return;
  for (const f of g.f) {
    const D = Math.hypot(f.x - x, f.y - y), W = f.F.s[0] * f.z; if (f.dead || f.ok || (f.seen === id && g.clock - f.seenAt < .4) || f.inv > 0 || D > W + 50) continue; f.seen = id; f.seenAt = g.clock;
    const trick = f.F.k === 'dead' && f.m === 'busy' && g.L.g > 0, p = f.tired > 0 || f.dn > 7 ? 0 : f.F.g * g.L.g * (fBlind(f) ? .35 : 1); if (!trick && Math.random() > p) continue;
    const near = D < W + 14, go = () => { if (f.dead || f.gone || f.inv > 0) return; fDodge(f, x, y, near); if (f.F.k === 'copy' && !fAway(f.mate) && !(f.mate.inv > 0) && !(f.mate.tired > 0)) { f.mate.seen = id; f.mate.seenAt = g.clock; fDodge(f.mate, -x, y); } };
    if (wait && near) g.later.push({ at: g.clock + wait, go }); else go();
  }
}
/* 線段到點最近的位置 */
function fNear(x0, y0, x1, y1, x, y) { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy, t = l ? fClamp(((x - x0) * dx + (y - y0) * dy) / l, 0, 1) : 0; return { x: x0 + dx * t, y: y0 + dy * t }; }
/* 一刀：從 (x0,y0) 到 (x1,y1)。st 是這一劃的紀錄 */
function fSlash(x0, y0, x1, y1, st) {
  const g = fg, a = Math.atan2(y1 - y0, x1 - x0); let n = 0;
  for (const q of g.pc.slice()) { if (q.cd > 0 || q.go) continue; const p = fNear(x0, y0, x1, y1, q.x, q.y); if (Math.hypot(p.x - q.x, p.y - q.y) < q.rad + 5) { fChop(q, p, a); n++; } }
  if (n) { st.hit = true; g.freeze = Math.max(g.freeze, .018); g.shake = Math.max(g.shake, 3); fPlay('slice', g.note++); if (navigator.vibrate && !g.demo) navigator.vibrate(8); fHud(); }
  for (const f of g.f.slice()) {
    if (f.dead || f.inv > 0 || (f.ok && st.hit)) continue; const p = fNear(x0, y0, x1, y1, f.x, f.y), ex = (p.x - f.x) / (f.F.s[0] * f.z + 9), ey = (p.y - f.y) / (f.F.s[1] * f.z + 12);
    if (ex * ex + ey * ey < 1) { fStrike(f, p, a); st.hit = true; n++; }
  }
  return n;
}
function fStrike(f, p, a) {
  const g = fg;
  if (f.ok) { f.dead = true; f.scare = g.clock; g.done++; fPlay('bad'); fPop(f.F.say, f.x, f.y - 60, '#ffa6b5', 34); f.vx = -f.dir * 520; f.vy = -260; f.leave = true; return fHurt(); }
  g.freeze = .08; g.shake = 9; fPlay('slam'); fPlay('cut', 2); if (navigator.vibrate && !g.demo) navigator.vibrate(28); fMood('happy', 1.2);
  if (--f.hp > 0) { f.inv = .5; f.tired = 0; f.vx = -f.dir * 560; f.vy = -260; f.dash = .3; f.hitT = .5; fPop(`還有 ${f.hp} 張考卷！`, f.x, f.y - 90, '#ffe27a', 32); g.fx.push({ item: 'boss', x: f.x, y: f.y, sx: f.x, sy: f.y, l: .8, m: .8 }); return fBits(f.x, f.y, f.F, 14); }
  f.dead = f.gone = true; g.done++; g.cuts++; g.got++; if (!g.demo) fS().cut++;
  const gr = { k: f.k, n: 1, t: g.clock, x: f.x, y: f.y, say: {} }; g.gr.push(gr); const H = fHull(f.k), q = { P: H, k: f.k, gr, x: f.x, y: f.y, r: 0, fl: f.dir, z: f.z * (f.F.k === 'boss' ? 1.15 : 1.4), cx: 0, cy: 0, vx: 0, vy: 0, w: 0, rad: f.F.s[0] * f.z * .8, a: 9999 }; g.pc.push(q);
  /* 第一刀一定穿過身體 */
  fChop(q, { x: f.x + fClamp(p.x - f.x, -f.F.s[0] * f.z * .5, f.F.s[0] * f.z * .5), y: f.y + fClamp(p.y - f.y, -12, 12) }, Math.abs(Math.sin(a)) < .25 ? a + .25 : a);
  fPop(f.F.say, f.x, f.y - 112, '#ffe27a', 36); fBits(f.x, f.y, f.F, 16); if (f.F.k === 'chat' && !fAway(f.mate)) { f.mate.m = 'swim'; f.mate.fol = false; f.mate.scare = g.clock; fPop('！', f.mate.x, f.mate.y - 50, '#fff', 34); } if (!fAway(f.mate)) f.mate.fol = false; fHud();
}
const FMIN = 150, FMAX = 110;
/* 細長的塊順著切會變成線，改成斜著切斷 */
function fAcross(P, cx, cy, ux, uy) {
  let xx = 0, yy = 0, xy = 0; for (const p of P) { const x = p.x - cx, y = p.y - cy; xx += x * x; yy += y * y; xy += x * y; } const t = .5 * Math.atan2(2 * xy, xx - yy), m = (xx + yy) / 2, h = Math.hypot((xx - yy) / 2, xy);
  if (m + h < 3.2 * (m - h)) return [ux, uy]; const a = Math.atan2(uy, ux), e = Math.atan(Math.tan(a - t)); if (Math.abs(e) > .9) return [ux, uy]; const b = t + (e < 0 ? -1 : 1) * 1.05; return [Math.cos(b), Math.sin(b)];
}
/* 把一塊切成兩塊；太小的直接碎掉 */
function fChop(q, p, a) {
  const g = fg, gr = q.gr, dx = Math.cos(a), dy = Math.sin(a), i = g.pc.indexOf(q); if (i < 0) return; gr.t = g.clock; gr.n++; if (gr.n > 2) { g.bits++; if (g.kind === 'calm') g.press = Math.max(0, g.press - .08); } g.most = Math.max(g.most, gr.n); g.score++;
  if (q.a < FMIN || g.pc.length >= FMAX) { g.pc.splice(i, 1); fBits(q.x, q.y, FK[q.k], 6); } else {
    /* 世界座標的刀線換成魚身座標；往塊的中心靠一點，切起來比較平均 */
    const wx = (p.x - q.x) * .25, wy = (p.y - q.y) * .25, co = Math.cos(-q.r), si = Math.sin(-q.r), T = (x, y) => [(x * co - y * si) * q.fl / q.z, (x * si + y * co) / q.z], [lx, ly] = T(wx, wy), [ux, uy] = T(dx * q.z, dy * q.z), [vx, vy] = fAcross(q.P, q.cx, q.cy, ux, uy), R = fSplit(q.P, q.cx + lx, q.cy + ly, vx, vy);
    if (!R) { q.cd = .06; return; }
    g.pc.splice(i, 1); const nw = R.map(P => { const A = fArea(P), ox = (A.x - q.cx) * q.fl * q.z, oy = (A.y - q.cy) * q.z, c = Math.cos(q.r), s = Math.sin(q.r), X = ox * c - oy * s, Y = ox * s + oy * c, sd = X * -dy + Y * dx > 0 ? 1 : -1; return { ...q, P, a: A.a * q.z * q.z, cx: A.x, cy: A.y, x: q.x + X, y: q.y + Y, rad: Math.sqrt(A.a) * .62 * q.z, vx: q.vx * .5 - dy * sd * fR(70, 130) + fR(-25, 25), vy: q.vy * .4 + dx * sd * fR(70, 130) - fR(40, 110), w: q.w * .5 + sd * fR(.5, 2.4), cd: .1 }; });
    g.pc.push(...nw); fBits(p.x, p.y, FK[q.k], 3);
  }
  for (const n in FN) if (gr.n >= +n && !gr.say[n]) { gr.say[n] = 1; g.pop = g.pop.filter(p => !p.fn); fPop(FN[n], gr.x, gr.y - 150, +n > 25 ? '#ffbd7a' : '#b4e8a6', +n > 15 ? 46 : 38); g.pop[g.pop.length - 1].fn = 1; if (!g.demo) { g.got++; fPlay('ding'); } }
}
function fBits(x, y, F, n) { const g = fg; if (g.fx.length > 110) return; const col = [F.c, F.b, '#ffe27a', '#fff']; for (let i = 0; i < n; i++) { const a = fR(0, 6.3), v = fR(120, 430); g.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, l: .6, m: .6, c: col[i % 4], r: fR(2.5, 6), st: i % 3 === 0 }); } }
function fHurt() { const g = fg; if (g.demo || g.kind === 'calm') return; g.hp--; g.lost++; g.flash = .3; fMood('shock', .9); fHud(); if (g.hp <= 0) { g.ending = 1; g.fail = true; } }
function fPop(s, x, y, c, z = 36) { const v = fg.v, h = s.length * z * .52; fg.pop.push({ s, x: fClamp(x, v.x0 + h, v.x1 - h), y: Math.max(y, fg.b.y0 - 30), c, z, l: .95 }); if (fg.pop.length > 9) fg.pop.shift(); }
function fMood(m, d = .8) { fg.mood = m; fg.moodT = d; }

/* ---------- 手指和滑鼠 ---------- */
const fXY = e => ({ x: (e.clientX - fg.ox) / fg.s, y: (e.clientY - fg.oy) / fg.s });
let fId = 1;
/* 點一下：刀在 0.06 秒後落下，魚有機會閃 */
function fChopAt(x, y, st) { const g = fg; fThreat(x, y, st.id, .03); g.aim = { x, y, t: g.clock, chop: g.clock }; g.chops.push({ x, y, st, at: g.clock + .065, a: 1.57 + fR(-.45, .45) }); }
function fDown(e) {
  if (!fg || e.target.closest('button')) return; const g = fg; if (g.show) { if (g.show.t > .6) fShowEnd(); return; } if (g.mode !== 'play' || g.paused || g.ending) return; e.preventDefault(); if (e.button) return;
  const p = fXY(e), st = { id: fId++, x: p.x, y: p.y, t: e.timeStamp, hit: false }; g.st.set(e.pointerId, st); fChopAt(p.x, p.y, st);
}
function fMove(e) {
  const g = fg; if (!g || g.mode !== 'play' || g.paused || g.show) return; const st = g.st.get(e.pointerId); if (!st) { if (e.pointerType === 'mouse') { const p = fXY(e); g.hov = p; if (!g.aim || g.clock - g.aim.chop > .2) g.aim = { ...p, t: g.clock, chop: -9 }; } return; } if (g.ending) return;
  for (const q of e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]) { const p = fXY(q), d = Math.hypot(p.x - st.x, p.y - st.y); if (d < 20) continue; const dt = Math.max(1, q.timeStamp - st.t); fStroke(st, p, d / dt * 1000); st.t = q.timeStamp; }
}
/* 劃過去：要有一點速度才算出刀 */
function fStroke(st, p, v) {
  const g = fg; g.tr.push({ x0: st.x, y0: st.y, x1: p.x, y1: p.y, l: .2 }); g.aim = { ...p, t: g.clock, chop: -9 };
  if (v > 260) { const dx = p.x - st.x, dy = p.y - st.y; fThreat(p.x + dx * .6, p.y + dy * .6, st.id); fSlash(st.x, st.y, p.x, p.y, st); if (g.clock - (st.sw || -1) > .16) { st.sw = g.clock; fPlay('swish'); } }
  st.x = p.x; st.y = p.y;
}

/* ---------- 每一格 ---------- */
function fStep(d) {
  const g = fg, b = g.b; g.clock += d; if (g.moodT > 0 && (g.moodT -= d) <= 0) g.mood = g.demo ? 'ok' : 'aim'; g.shake = Math.max(0, g.shake - d * 42); g.flash = Math.max(0, g.flash - d);
  for (const p of g.fx) { p.l -= d; if (!p.item) { p.x += p.vx * d; p.y += p.vy * d; p.vy += 900 * d; } else { const k = fClamp(1 - p.l / p.m, 0, 1); p.x = p.sx + (272 - p.sx) * k; p.y = p.sy + (-46 - p.sy) * k - 130 * 4 * k * (1 - k); if (p.l <= 0) fPlay('coin'); } } g.fx = g.fx.filter(p => p.l > 0);
  for (const p of g.pop) { p.l -= d; p.y -= d * 32; } g.pop = g.pop.filter(p => p.l > 0); for (const p of g.tr) p.l -= d; g.tr = g.tr.filter(p => p.l > 0);
  for (const l of g.later) if (g.clock >= l.at && !l.did) { l.did = true; if (l.go) l.go(); else if (!fAway(l.f) && !(l.f.tired > 0)) fPop(l.s, l.f.x, l.f.y - 66, '#ffe27a', 26); } g.later = g.later.filter(l => !l.did);
  for (const c of g.chops) if (g.clock >= c.at && !c.did) { c.did = true; const L = 82, x = Math.cos(c.a) * L, y = Math.sin(c.a) * L; g.tr.push({ x0: c.x - x, y0: c.y - y, x1: c.x + x, y1: c.y + y, l: .2 }); if (!fSlash(c.x - x, c.y - y, c.x + x, c.y + y, c.st)) fPlay('swish'); } g.chops = g.chops.filter(c => !c.did);
  if (g.freeze > 0) { g.freeze -= d; return; }
  if (g.slowmo > 0) { g.slowmo -= d; d *= .4; } /* 差一點切到的瞬間放慢 */
  g.t += d; fPieces(d); const frenzy = g.pc.some(q => !q.go);
  for (const f of g.f) fSwim(f, d, frenzy); g.f = g.f.filter(f => !f.gone);
  if (g.ending) { if ((g.ending -= d) <= 0) { g.ending = 0; g.mode === 'play' && (g.fail ? fOver() : fClear()); } return; }
  if (g.demo) { if ((g.bot -= d) < 0) { const q = g.pc.filter(q => !q.go), f = g.f.filter(f => !f.ok && !f.dead && Math.abs(f.x) < b.x1), st = { id: fId++ }; if (q.length && q[0].gr.n < 16) { const p = q[Math.floor(Math.random() * q.length)], a = fR(0, 3.1), x = Math.cos(a) * 90, y = Math.sin(a) * 90; g.tr.push({ x0: p.x - x, y0: p.y - y, x1: p.x + x, y1: p.y + y, l: .2 }); g.aim = { x: p.x, y: p.y, t: g.clock, chop: g.clock }; fSlash(p.x - x, p.y - y, p.x + x, p.y + y, st); g.bot = .17; } else if (f.length) { fChopAt(f[0].x, f[0].y, st); g.bot = .5; } else g.bot = .3; } }
  /* 出魚：慢慢出現，同時最多 m 條 */
  const n = g.f.filter(f => !f.dead).length; g.next -= d;
  if (g.demo || g.kind === 'calm') { if (g.next <= 0 && n < g.L.m) { const ks = g.demo ? ['late', 'sleep', 'phone', 'note', 'snack', 'good'] : ['late', 'phone', 'sleep', 'chat', 'note', 'hw', 'snack', 'dead', 'jump', 'copy']; fEnter(g.kind === 'calm' && Math.random() < .1 ? 'boss' : ks[ri(ks.length)]); g.next = g.L.e; } }
  else if (g.q.length) { if (g.next <= 0 && n < g.L.m || (n === 0 && !frenzy && g.next < g.L.e - .7)) { fEnter(g.q.shift()); g.next = g.L.e * fR(.85, 1.2); } }
  if (g.showAt > 0 && g.done >= g.showAt && !frenzy && !g.demo) { g.showAt = -1; return fShow(g.L.show); }
  if (g.kind === 'calm' && g.press <= 0) { g.ending = 1.4; g.fail = false; fPlay('win'); fSay('神清氣爽！'); return; }
  if (!g.demo && g.kind !== 'calm' && !g.q.length && !g.f.length && !g.pc.length) { if (g.kind === 'end') fWave(); else { g.ending = .7; g.fail = false; } }
}
function fPieces(d) {
  const g = fg, b = g.b, wait = g.kind === 'calm' ? 3.6 : 2.6;
  for (const gr of g.gr) { if (!gr.end && g.clock - gr.t > wait) { gr.end = g.clock; fPlay('coin'); } gr.c = 0; gr.sx = gr.sy = 0; }
  for (const q of g.pc) {
    q.cd = Math.max(0, (q.cd || 0) - d); const gr = q.gr; gr.c++; gr.sx += q.x; gr.sy += q.y;
    if (gr.end) { if (!q.go) { q.go = .001; q.ox = q.x; q.oy = q.y; q.dl = Math.random() * .3; } q.dl -= d; if (q.dl > 0) continue; q.go += d / .45; const k = Math.min(1, q.go), e = k * k; q.x = q.ox + (272 - q.ox) * e; q.y = q.oy + (-46 - q.oy) * e - 110 * 4 * k * (1 - k); q.r += d * 9; continue; }
    /* 碎塊輕輕飄著，不會掉出畫面，讓老師慢慢切 */
    q.vy += 190 * d; const k = Math.exp(-2.1 * d); q.vx *= k; q.vy *= k; q.w *= Math.exp(-1.2 * d); q.vx += (gr.x - q.x) * .9 * d; q.vy += (gr.y - q.y) * 1.5 * d; q.x += q.vx * d; q.y += q.vy * d; q.r += q.w * d; if (q.x < b.x0 - 30) { q.x = b.x0 - 30; q.vx = Math.abs(q.vx); } if (q.x > b.x1 + 30) { q.x = b.x1 + 30; q.vx = -Math.abs(q.vx); } if (q.y > 0) { q.y = 0; q.vy = -Math.abs(q.vy) * .6 - 40; } if (q.y < b.y0) { q.y = b.y0; q.vy = Math.abs(q.vy); }
  }
  g.pc = g.pc.filter(q => !(q.go >= 1)); for (const gr of g.gr) if (gr.c && !gr.end) { gr.mx = gr.sx / gr.c; gr.my = gr.sy / gr.c; }
  g.gr = g.gr.filter(gr => { if (gr.c) return true; const pay = Math.floor(gr.n / 5); g.got += pay; g.fx.push({ item: FK[gr.k].k, x: gr.mx || gr.x, y: gr.my || gr.y, sx: gr.mx || gr.x, sy: gr.my || gr.y, l: .5, m: .5 }); if (!g.demo) { const s = fS(); s.bits = (s.bits || 0) + gr.n; if (gr.n > (s.most || 0)) s.most = gr.n; fHud(); } return false; });
}
function fSwim(f, d, frenzy) {
  const g = fg, b = g.b, F = f.F, k = F.k; f.t += d; f.inv = Math.max(0, f.inv - d); f.hitT = Math.max(0, (f.hitT || 0) - d); f.dash = Math.max(0, (f.dash || 0) - d); f.tired = Math.max(0, f.tired - d); for (const k of ['taunt', 'fake', 'flat', 'spin']) f[k] = Math.max(0, (f[k] || 0) - d);
  if (f.dead) { f.x += f.vx * d; f.y += f.vy * d; f.vy += 500 * d; if (Math.abs(f.x) > g.v.x1 + 120 || f.y > g.v.y1 + 90) f.gone = true; return; }
  const on = Math.abs(f.x) < b.x1 + 30; if (on && g.kind !== 'calm' && !g.demo && k !== 'run' && !frenzy) f.life -= d; /* 正在切碎塊時，其他魚不會溜走 */
  if (f.life <= 0 && !f.leave) { f.leave = true; f.m = 'swim'; f.wx = (f.x > 0 ? 1 : -1) * (g.v.x1 + 130); f.wy = f.y; if (!f.ok) fPop('想溜！', f.x, f.y - 52, '#fff', 26); }
  /* 分心和恢復 */
  if (!f.leave && on && f.dash <= 0) { f.mt -= d; if (f.mt <= 0) { const B = { phone: [1.7, 2.6], sleep: [3, 5.5], snack: [1.6, 2.6], dead: [3, 5], boss2: [1, 1.8] }[k]; if (f.m === 'busy') { f.m = 'swim'; f.mt = k === 'sleep' ? fR(1.2, 2.4) : fR(1.6, 3.2); } else if (B && (k !== 'dead' || !f.woke)) { f.m = 'busy'; f.mt = fR(...B); if (k === 'dead') f.woke = true; } else { f.mt = fR(1.2, 2.6); fWay(f); } } }
  if (k === 'jump' && !f.leave && f.dash <= 0) { f.vy += 620 * d; f.y += f.vy * d; f.vx += ((f.wx > f.x ? 1 : -1) * F.v - f.vx) * d * 2; f.x += f.vx * d; if (Math.abs(f.wx - f.x) < 30) fWay(f); if (f.y > b.y1) { f.y = b.y1; f.vy = -Math.min(fR(520, 720), Math.sqrt(2 * 620 * (b.y1 - b.y0))); fPlay('land'); } if (f.y < b.y0) { f.y = b.y0; f.vy = Math.abs(f.vy) * .3; } f.dir = f.vx < 0 ? -1 : 1; return; }
  let tx = f.wx, ty = f.wy, sp = F.v * (f.tired > 0 || f.fake > 0 ? .5 : f.taunt > 0 ? .25 : 1) * (f.leave ? 2.1 : 1) * (g.clock - (f.scare || -9) < 2.5 ? 2 : 1); if (f.m === 'busy') sp = 0;
  if (f.fol && !fAway(f.mate) && !f.leave && f.dash <= 0) { const m = f.mate; if (k === 'chat') { tx = m.x - m.dir * 96; ty = m.y + 26; sp = 150; } else { tx = -m.x; ty = m.y; sp = 260; } }
  let dx = tx - f.x, dy = ty - f.y; const n = Math.hypot(dx, dy) || 1;
  if (k === 'run') { if (Math.abs(dx) < 40) { if (f.trip++) { f.gone = true; return fEscape(f); } f.wx = -f.wx; f.wy = f.y = fR(b.y0 + 30, b.y1 - 60); fPlay('whistle'); } }
  else if (n < 46 && !f.fol && !f.leave) fWay(f);
  /* 不能切的魚會稍微避開老師的刀 */
  if (f.ok && g.aim && g.clock - g.aim.t < .6 && !f.leave) { const ax = f.x - g.aim.x, ay = f.y - g.aim.y, an = Math.hypot(ax, ay); if (an < 190) { dx = ax; dy = ay * .6; sp = F.v * 2.4; } }
  const m = Math.hypot(dx, dy) || 1, e = f.dash > 0 ? .6 : 2.6, gl = f.fol ? Math.min(1, n / 40) : 1; f.vx += (dx / m * sp * gl - f.vx) * Math.min(1, d * e); f.vy += (dy / m * sp * .7 * gl + Math.sin(f.t * 2.2) * 14 - f.vy) * Math.min(1, d * e); f.x += f.vx * d; f.y = fClamp(f.y + f.vy * d, b.y0 - 10, b.y1 + 8);
  if (!f.leave && k !== 'run' && f.in) f.x = fClamp(f.x, b.x0 - 12, b.x1 + 12); if (on) f.in = true;
  if (Math.abs(f.vx) > 14 && f.m !== 'busy') f.dir = f.vx < 0 ? -1 : 1; if (f.fol && k === 'chat' && !fAway(f.mate) && n < 30) f.dir = f.mate.dir;
  if (f.leave && Math.abs(f.x) > g.v.x1 + 84) { f.gone = true; fEscape(f); }
}
function fEscape(f) {
  const g = fg; if (g.demo || g.kind === 'calm') return; g.done++;
  if (f.ok) { g.got += 2; g.score += 3; fPlay('ding'); fPop('好棒，加二章', fClamp(f.x, g.b.x0, g.b.x1), f.y, '#ffe27a', 30); return fHud(); }
  fPlay('bad'); fPop('溜走了！', fClamp(f.x, g.b.x0, g.b.x1), f.y, '#ffa6b5', 34); fHurt();
}
/* 加班：一波比一波多、越來越會躲 */
function fWave() {
  const g = fg; g.wave++; const ks = ['late', 'sleep', 'chat', 'phone', 'note', 'good', 'snack', 'dead', 'hw', 'jump', 'boss2', 'copy', 'run'].slice(0, 6 + g.wave * 2);
  g.L = { ...g.L, c: 9 + g.wave, m: Math.min(8, 4 + g.wave), e: Math.max(.8, 1.9 - g.wave * .16), g: Math.min(1.3, .7 + g.wave * .1), boss: g.wave % 3 === 0 ? 1 : 0, f: Object.fromEntries(ks.map(k => [k, 1])) };
  g.done = 0; fFill(); g.next = .6; if (g.hp < 5) g.hp++; fSay(`第 ${g.wave + 1} 波`); fHud();
}
function fClear() {
  const g = fg, s = fS(), lv = g.lv; g.mode = 'over'; g.mood = 'happy'; g.moodT = 0;
  if (g.kind === 'calm') { s.coin += g.got; save(); return fPanel(`<h2>壓力歸零，神清氣爽</h2><p class="fbig">${g.bits + g.cuts * 2} 塊</p><p>切了 ${g.cuts} 條魚，一條最多 ${g.most} 塊</p><p>得到 ${g.got} 個章，共 ${s.coin} 個</p>${fBtns([['calm', '再切一輪', 1], ['menu', '回首頁']])}`, 1); }
  const avg = g.cuts ? (g.bits + g.cuts * 2) / g.cuts : 0, star = g.lost === 0 && avg >= 8 ? 3 : g.lost <= 2 ? 2 : 1, first = !(s.star[lv] > 0), pay = g.got + star * 3 + (first ? 8 : 0), end = lv === FL.length - 1, pts = fSend(true);
  s.coin += pay; s.star[lv] = Math.max(s.star[lv] || 0, star); s.lv = Math.max(s.lv, Math.min(FL.length, lv + 1)); fPlay('win'); save();
  fPanel(`<h2>${end ? '段考結束，辛苦了！' : `${fEsc(g.L.n)}　過關`}</h2><p class="fstar">${[1, 2, 3].map(i => `<i class="${i <= star ? 'on' : ''}" style="--i:${i}">優</i>`).join('')}</p><p>切了 ${g.cuts} 條，共 ${g.bits + g.cuts * 2} 塊，一條最多 ${g.most} 塊</p><p>得到 <b>${pay}</b> 個章，共 ${s.coin} 個${star < 3 ? `<br><small>${g.lost ? '不扣愛心' : '平均每條切到 8 塊'}就有三個「優」</small>` : ''}</p>${pts}${fBtns([...(end ? [] : [['play', '下一節', 1, lv + 1]]), ['play', '再玩一次', end, lv], ['menu', '回首頁']])}`, 1);
}
function fOver() {
  const g = fg, s = fS(); fPlay('lose'); g.mode = 'over'; g.mood = 'sad'; g.moodT = 0; s.coin += g.got;
  if (g.kind === 'end') { const rec = g.score > s.best; if (rec) s.best = g.score; save(); const pts = fSend(g.wave > 0); return fPanel(`<h2>${fT('下班了，辛苦了', '挑戰結束')}</h2><p class="fbig">${g.score} 分</p><p>${rec ? '新紀錄！' : `最佳 ${s.best} 分`}　撐到第 ${g.wave + 1} 波　一條最多 ${g.most} 塊</p><p>得到 ${g.got} 個章，共 ${s.coin} 個</p>${pts}${fBtns([['end', fT('再加班', '再挑戰'), 1], ['menu', '回首頁']])}`, 1); }
  save(); const pts = fSend(false); fPanel(`<h2>${fT('老師累了，喝口水', '沒力氣了，喝口水')}</h2><p>${fEsc(g.L.n)}　已經處理 ${g.done} / ${g.all} 條</p><p>得到 ${g.got} 個章，共 ${s.coin} 個</p>${pts}${fBtns([['play', '再試一次', 1, g.lv], ...(FXJ ? [] : [['calm', '先去紓壓']]), ['menu', '回首頁']])}`, 1);
}
function fPause() { const g = fg; if (g.mode !== 'play' || g.show) return; g.paused = true; g.st.clear(); fPanel(`<h2>暫停</h2>${fBtns([['resume', '繼續', 1], ['again', '重來'], ['snd', S.mute ? '聲音：關' : '聲音：開'], ['menu', '回首頁']])}<p class="pc2"><small>點一下或按住劃過去切，空白鍵在滑鼠位置切。P 暫停、R 重來、M 靜音</small></p>`, 1); }

/* ---------- 選單 ---------- */
const fBtns = a => `<div class="fbt">${a.map(([f, t, go, v]) => `<button data-f="${f}" ${v !== undefined ? `data-v="${v}"` : ''} class="${go ? 'go' : ''}">${t}</button>`).join('')}</div>`;
function fPanel(h, box) { const p = $('#fpan'); if (h) $('#fsay').className = ''; p.className = h ? (box ? 'on box' : 'on') : ''; p.innerHTML = h ? `<div>${h}</div>` : ''; }
let fsT; function fSay(s) { const e = $('#fsay'); e.textContent = s; e.className = ''; void e.offsetWidth; e.className = 'on'; clearTimeout(fsT); fsT = setTimeout(() => { if ($('#fsay')) $('#fsay').className = ''; }, 1500); }
function fHud() { const g = fg; if (g.demo) return; const calm = g.kind === 'calm'; $('#fhp').innerHTML = calm ? '紓壓' : `<i>♥</i>${Math.max(0, g.hp)}`; $('#fbar').classList.toggle('calm', calm); $('#fbar i').style.width = (calm ? g.press : g.all ? g.done / g.all * 100 : 0) + '%'; $('#fbar b').textContent = calm ? `壓力 ${Math.ceil(g.press)}%` : g.kind === 'end' ? `第 ${g.wave + 1} 波　${g.score} 分` : `${g.L.t}　${g.L.n}`; $('#fcb').textContent = `章 ${g.got}`; }
/* 首頁直拿時把教室往上挪，其他時候放回原位 */
function fLow(v) { if (fg.low !== v) { fg.low = v; fSize(); } }
function fMenu() {
  fLow(true);
  const s = fS(), n = Math.min(s.lv, FL.length - 1), all = s.lv >= FL.length, op = s.lv >= 4; fg.mode = 'menu';
  fPanel(`<h1>校園切切魚</h1><p class="fsub">瞄準出手，切到就一直切！</p><div class="fbt big"><button class="go" data-f="play" data-v="${all ? FL.length - 1 : n}">${s.lv ? (all ? '再戰段考日' : `第 ${n + 1} 關　${FL[n].n}`) : fT('開始上班', '開始')}</button></div>
  <div class="fbt six"><button data-f="levels">選關卡</button><button data-f="shop">文具櫃</button><button data-f="who">換老師</button><button data-f="book">魚圖鑑</button>${FXJ ? '' : '<button data-f="calm" class="calm">紓壓模式<small>不扣心，切到爽</small></button>'}<button data-f="end" ${FXJ ? 'style="grid-column:1/-1"' : ''} ${op ? '' : 'disabled'}>${op ? `${fT('加班', '挑戰')}模式${s.best ? `<small>${s.best} 分</small>` : ''}` : fT('加班', '挑戰') + '模式<small>過第 4 關開放</small>'}</button></div>
  <div class="fbt low"><button data-f="shows">表演</button><button data-f="snd">${S.mute ? '聲音：關' : '聲音：開'}</button><button data-f="home">${fT('離開', '回仙境')}</button></div>`);
}
/* 小圖：畫在 canvas 再放進按鈕 */
function fThumb(w, h, draw) { const r = 2, k = document.createElement('canvas'); k.width = w * r; k.height = h * r; const c = k.getContext('2d'); c.scale(r, r); draw(c); return k.toDataURL(); }
const fImg = (w, h, d) => `<img src="${fThumb(w, h, d)}" width="${w}" height="${h}" alt="">`;
const fPicF = (k, sil) => fImg(104, 72, c => { c.translate(k === FI.late ? 47 : 54, 42); c.scale(k === FI.boss ? .6 : .66, k === FI.boss ? .6 : .66); if (sil) c.filter = 'brightness(0) opacity(.35)'; fishBody(c, k, { t: .1 }); });
const fHead = (t, x = '') => `<div class="fhd"><button data-f="menu">返回</button><h2>${t}</h2><span>${x}</span></div>`;
function fAct(a, v) {
  const s = fS(), g = fg; v = +v || 0;
  if (a === 'pause') return fPause();
  if (a === 'resume') { g.paused = false; g.last = 0; return fPanel(''); }
  if (a === 'again') return fRun(g.kind === 'demo' ? 'lv' : g.kind, g.lv || 0);
  if (a === 'snd') { S.mute = !S.mute; head(); return g.paused ? fPause() : fMenu(); }
  if (a === 'home') { if (FXJ) return fLeave(); location.hash = 'home'; return; }
  if (a === 'menu') { fDemo(); return fMenu(); }
  if (a === 'calm') return FXJ ? undefined : fRun('calm'); if (a === 'end') { if (s.lv >= 4) fRun('end'); return; }
  if (a === 'play') {
    if (v > s.lv || v >= FL.length) return; g.mode = 'menu'; const L = FL[v], k = FI[L.boss ? 'boss' : Object.keys(L.f)[0]], F = FK[k], nw = !s.seen.includes(k);
    if (!nw) return fRun('lv', v); s.seen.push(k); if (!g.demo) fDemo();
    return fPanel(`<p class="ftag">第 ${v + 1} 關　${L.t}　${L.n}</p><div class="fnew">${fPicF(k)}<div><h2>${F.n}${F.ok ? '　<em>不能切</em>' : ''}</h2><p>${F.d}</p></div></div>${v ? '' : '<p class="fsub">點一下是一刀，按住劃過去可以連切。魚會一直閃，閃到流三滴汗就沒力氣了，那時最好切。揮空不扣，魚溜走才扣愛心。</p>'}${fBtns([['go', '上課', 1, v], ['menu', '返回']])}`, 1);
  }
  if (a === 'go') return fRun('lv', v);
  if (a === 'levels') return fPanel(`${fHead('選關卡', `章 ${s.coin}`)}<div class="fgrid lv">${FL.map((L, i) => `<button data-f="play" data-v="${i}" ${i <= s.lv ? '' : 'disabled'} class="${i === s.lv ? 'now' : ''}"><small>${i + 1}　${L.t}</small><b>${L.n}</b><span>${i < s.lv ? '優'.repeat(s.star[i] || 0) + '<i>' + '優'.repeat(3 - (s.star[i] || 0)) + '</i>' : i === s.lv ? '挑戰中' : '未開放'}</span></button>`).join('')}</div>`, 1);
  if (a === 'shop') return fPanel(`${fHead('文具櫃', `章 ${s.coin}`)}<div class="fgrid tl">${FT.map(([n, p], i) => { const o = s.own.includes(i); return `<button data-f="tool" data-v="${i}" class="${s.tool === i ? 'now' : ''}" ${o || s.coin >= p ? '' : 'disabled'}>${fImg(64, 88, c => { c.translate(32, 84); c.scale(.52, .52); fishTool(c, i, 1); })}<b>${n}</b><small>${s.tool === i ? '使用中' : o ? '換上' : `${p} 章`}</small></button>`; }).join('')}</div>`, 1);
  if (a === 'tool') { if (!s.own.includes(v)) { if (!FT[v] || s.coin < FT[v][1]) return; s.coin -= FT[v][1]; s.own.push(v); FX.win(); } s.tool = v; return fAct('shop'); }
  if (a === 'who') return fPanel(`${fHead('換老師')}<div class="fgrid wh">${FP.map((p, i) => `<button data-f="pick" data-v="${i}" class="${s.who === i ? 'now' : ''}">${fImg(108, 120, c => { c.translate(-26, 196); c.scale(.63, .63); fishTeacher(c, i, 'happy', 0, 0, 0); })}<b>${p.n}</b></button>`).join('')}</div>`, 1);
  if (a === 'pick') { s.who = v; return fAct('who'); }
  if (a === 'book') return fPanel(`${fHead('魚圖鑑', `切了 ${s.cut} 條${s.most ? `，最多 ${s.most} 塊` : ''}`)}<div class="fbook">${FK.map((F, i) => s.seen.includes(i) ? `<div>${fPicF(i)}<p><b>${F.n}</b>${F.ok ? '<em>不能切</em>' : ''}<br>${F.d}</p></div>` : `<div class="no">${fPicF(i, 1)}<p><b>？？？</b><br>還沒遇到</p></div>`).join('')}</div>`, 1);
  if (a === 'shows') return fPanel(`${fHead('表演')}<div class="fgrid wh">${FS.map(([n, w], i) => { const o = s.shows.includes(i); return `<button data-f="show" data-v="${i}" ${o ? '' : 'disabled'}><b>${o ? n : '？？？'}</b><small>${o ? '再看一次' : `在${w}會遇到`}</small></button>`; }).join('')}</div>`, 1);
  if (a === 'show') { if (!s.shows.includes(v)) return; fPanel(''); return fShow(v, () => fAct('shows')); }
}
function fKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || $('#dlg').open) return; const k = e.key.toLowerCase(), g = fg, play = g.mode === 'play' && !g.paused;
  if (e.code === 'Space' && (play || g.show)) { e.preventDefault(); if (e.repeat) return; audio(); if (g.show) { if (g.show.t > .6) fShowEnd(); } else if (!g.ending) { const p = g.hov || g.aim || { x: 0, y: -200 }; fChopAt(p.x, p.y, { id: fId++ }); } }
  else if ((k === 'p' || k === 'escape') && g.mode === 'play') { e.preventDefault(); g.paused ? fAct('resume') : fPause(); }
  else if (k === 'r' && g.mode !== 'menu' && !g.show) fAct('again');
  else if (k === 'm') { S.mute = !S.mute; head(); save(); if (g.show && S.mute) fStop(); fSay(S.mute ? '聲音關' : '聲音開'); }
}

/* ---------- 畫面 ---------- */
function fLoop(ts) {
  if (!fg) return; const g = fg; g.raf = requestAnimationFrame(fLoop); const d = g.last ? Math.min(.05, (ts - g.last) / 1000) : 0; g.last = ts;
  if (g.show) { g.show.t += d; if (g.show.t > g.show.len) fShowEnd(); } else if (!g.paused && g.mode !== 'over') fStep(d); else if (g.mode === 'over') g.clock += d;
  if (fg !== g) return; fDraw(d);
  /* 手機跑不動時自動降低解析度 */
  if (!g.lite && d) { g.slow = (g.slow || .016) * .97 + d * .03; if (g.slow > .034) { g.lite = true; fSize(); } }
}
const fCalm = matchMedia('(prefers-reduced-motion: reduce)');
function fDraw(d = .016) {
  const g = fg, c = g.c, k = g.s * g.r, set = y => c.setTransform(k, 0, 0, k, g.ox * g.r, (g.oy + y) * g.r), title = g.demo ? '今日上課' : g.L.n, bk = title + g.L.t;
  if (g.bgk !== bk) { g.bgk = bk; if (!g.bg) g.bg = document.createElement('canvas'); g.bg.width = g.cv.width; g.bg.height = g.cv.height; const b = g.bg.getContext('2d'); b.setTransform(k, 0, 0, k, g.ox * g.r, g.oy * g.r); fishRoom(b, g.v, g.L, title); }
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(g.bg, 0, 0); set(fCalm.matches ? 0 : Math.sin(g.clock * 90) * g.shake * .5 * g.s);
  /* 切具跟著手指，放開一會兒就收回來 */
  const a = g.aim, act = a && g.clock - a.t < .7 && g.mode !== 'over', u = a ? g.clock - a.chop : 9, tx = act ? a.x : 4, ty = act ? a.y - (u < .06 ? 60 * (1 - u / .06) : 0) : -190 + Math.sin(g.clock * 2.4) * 3, e = act ? 1 - Math.exp(-d * 70) : 1 - Math.exp(-d * 9), T = g.tip; T.x += (tx - T.x) * e; T.y += (ty - T.y) * e;
  /* 握把朝向老師的肩膀，看起來像老師伸長手臂去切 */
  const qx = (84 - T.x) * .55, qy = (-150 - T.y) * .55 - 120, rot = Math.atan2(qx, -qy), hx = T.x + Math.sin(rot) * 126, hy = T.y - Math.cos(rot) * 126, hand = fishTeacher(c, fS().who, g.mood, hx, hy, g.clock);
  for (const f of g.f) if (f.ok) fFish(c, f); for (const f of g.f) if (!f.ok) fFish(c, f);
  for (const q of g.pc) fishPiece(c, q);
  for (const gr of g.gr) if (!gr.end && gr.c && gr.n > 2) { const y = Math.max(g.b.y0 - 20, gr.my - 84), p = 1 - (g.clock - gr.t) / (g.kind === 'calm' ? 3.6 : 2.6), b = 1 + Math.max(0, .1 - (g.clock - gr.t)) * 3; c.save(); c.translate(fClamp(gr.mx, g.v.x0 + 60, g.v.x1 - 60), y); c.scale(b, b); ftx(c, `${gr.n} 塊`, 0, 0, 34, '#fff', 9); frr(c, -36, 22, 72, 9, 4, '#2a2733', 0); frr(c, -34, 24, 68 * fClamp(p, 0, 1), 5, 2, p < .3 ? '#ff8a78' : '#ffe27a', 0); c.restore(); }
  c.lineCap = 'round'; for (const p of g.tr) { const q = p.l / .2; c.strokeStyle = '#ffffff'; c.globalAlpha = q * .95; c.lineWidth = 11 * q; c.beginPath(); c.moveTo(p.x0, p.y0); c.lineTo(p.x1, p.y1); c.stroke(); c.strokeStyle = '#9fe0ff'; c.lineWidth = 4 * q; c.stroke(); } c.globalAlpha = 1;
  c.save(); c.translate(T.x, T.y); c.rotate(rot); fishTool(c, fS().tool, g.clock); c.restore(); hand();
  for (const p of g.fx) { c.save(); c.translate(p.x, p.y); if (p.item) { c.rotate((1 - p.l / p.m) * 7); FITEM[p.item](c); } else { c.globalAlpha = Math.min(1, p.l / p.m * 1.6); if (p.st) { c.rotate(p.l * 9); fp(c, `M0 ${-p.r * 2}L${p.r * .6} ${-p.r * .6} ${p.r * 2} 0 ${p.r * .6} ${p.r * .6} 0 ${p.r * 2} ${-p.r * .6} ${p.r * .6} ${-p.r * 2} 0 ${-p.r * .6} ${-p.r * .6}z`, '#ffe27a', 2); } else fel(c, 0, 0, p.r, p.r, p.c, 2); } c.restore(); }
  set(0); for (const p of g.pop) { const t = .95 - p.l, z = t < .1 ? .6 + t * 5 : t < .18 ? 1.1 - (t - .1) * 1.2 : 1; c.save(); c.globalAlpha = Math.min(1, p.l * 4); c.translate(p.x, p.y); c.scale(z, z); ftx(c, p.s, 0, 0, p.z, p.c, 9); c.restore(); }
  if (g.flash) { c.fillStyle = `rgba(220,40,40,${g.flash * .9})`; c.fillRect(g.v.x0, g.v.y0, g.v.x1 - g.v.x0, g.v.y1 - g.v.y0); }
  if (g.show) fShowDraw(c, g.v);
}
function fFish(c, f) {
  const g = fg, F = f.F, k = F.k, busy = f.m === 'busy'; let m = 'ok', rot = fClamp(f.vy * .0016, -.45, .45) * 1, flip = 1, sy = 1;
  if (f.hitT > 0) m = 'hit'; else if (f.dead || f.dash > 0 || g.clock - (f.scare || -9) < 1.5) m = 'scare'; else if (f.leave) m = 'happy'; else if (busy) { m = { phone: 'look', sleep: 'zzz', snack: 'eat', dead: 'dead', boss2: 'stare' }[k] || 'ok'; rot = Math.sin(f.t * 2) * .06; if (k === 'dead') flip = -1; if (k === 'sleep') sy = 1 + Math.sin(f.t * 3) * .04; } else if (f.tired > 0 || f.fake > 0) { m = 'sing'; sy = 1 + Math.sin(f.t * 18) * .045; } else if (f.taunt > 0) { m = 'tease'; rot = Math.sin(f.t * 22) * .2; }
  if (f.flat > 0) sy = 1 - .72 * Math.sin(f.flat / .42 * Math.PI); if (f.spin > 0) rot = (1 - f.spin / .42) * 6.283;
  if (f.dead) rot = g.clock * 5; if (k === 'jump') rot = fClamp(f.vy * .0011, -.6, .6);
  const one = (x, y, al) => { c.save(); c.globalAlpha = al; c.translate(x, y + (busy ? Math.sin(f.t * 1.8) * 5 : 0)); c.scale(f.dir * f.z, f.z); c.rotate(rot); c.scale(1 / Math.sqrt(sy), sy * flip); fishBody(c, f.k, { t: f.t * (f.dash > 0 ? 2.4 : f.tired > 0 ? .5 : .8), mood: m }); c.restore(); };
  if (f.dash > 0 && !f.dead) { c.strokeStyle = '#ffffffcc'; c.lineWidth = 4; c.lineCap = 'round'; for (const y of [-20, 0, 20]) { c.beginPath(); c.moveTo(f.x - f.vx * .11, f.y - f.vy * .11 + y); c.lineTo(f.x - f.vx * .2, f.y - f.vy * .2 + y); c.stroke(); } }
  if (f.dash > 0 && !f.dead && f.trk !== 'flat') { one(f.x - f.vx * .05, f.y - f.vy * .05, .22); one(f.x - f.vx * .025, f.y - f.vy * .025, .4); }
  one(f.x, f.y, 1);
  if (busy && k === 'sleep') for (let i = 0; i < 3; i++) { const q = (f.t * .6 + i / 3) % 1; c.globalAlpha = 1 - q; ftx(c, 'Z', f.x + 30 + q * 26, f.y - 42 - q * 50, 15 + q * 14, '#fff', 6); c.globalAlpha = 1; }
  /* 沒體力會喘，流三滴汗，這時候一定切得到 */
  const sw = f.dead ? 0 : f.tired > 0 ? 3 : f.fake > 0 ? 1 : 0; /* 假裝喘的只流一滴汗 */
  if (sw) { for (let i = 0; i < sw; i++) { const q = (f.t * 1.6 + i / 3) % 1; c.globalAlpha = 1 - q; fp(c, `M${f.x + (i - 1) * 24} ${f.y - 48 * f.z - q * 20}q7 8 0 12-7-4 0-12z`, '#9fdcff', 2.2); } c.globalAlpha = 1; }
}
