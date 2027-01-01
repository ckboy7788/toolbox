'use strict';
/* 校園切切魚：老師站在講桌後，校園魚跳上切割墊的那一刻切下去。
   遊戲自己有一層全螢幕畫面（#fs），不經過 app.js 的 draw()，離開時整層拿掉。紀錄存在 S.fish。
   fish-data.js 是魚種、關卡和跳法，fish-art.js 是圖。 */
const fishFresh = () => ({ lv: 0, star: [], coin: 0, own: [0], tool: 0, who: 0, seen: [], shows: [], best: 0, rush: 0, cut: 0, told: false });
const FSTEP = 118, FW = { p: .055, g: .1, k: .15 };
let fg = null; /* { el, cv, c, raf, ... }：這一層畫面和正在玩的一局 */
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
  land(i, big) { const n = FNOTE[FTUNE[i % FTUNE.length]]; fTone(fHz(n + 12), 0, .22, .16); fTone(big ? 70 : 130, 0, .09, big ? .5 : .22, 'sine', big ? 40 : 70); },
  slam() { fTone(150, 0, .12, .5, 'sine', 50); fNoise(0, .05, .5, 1900, .7); },
  cut(g) { fNoise(0, .09, .45, 5200, .8, 'highpass'); const c = g === 2 ? [12, 16, 19, 24] : g === 1 ? [12, 16, 19] : [12, 16]; c.forEach((n, i) => fTone(fHz(n), .02 + i * .035, .3, .16)); },
  bad() { fTone(300, 0, .16, .2, 'square', 180); fTone(200, .15, .3, .2, 'square', 90); }, boing() { fTone(180, 0, .28, .2, 'sine', 620); },
  whistle() { fTone(700, 0, .55, .13, 'sine', 1900); }, ding() { fTone(1568, 0, .5, .16, 'sine'); fTone(2093, .09, .6, .12, 'sine'); }, wake() { fTone(988, 0, .1, .2, 'square'); },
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
    fel(c, 0, -415 + 0, 0, 0, '#fff'); cap(b < 8 ? '下班囉！' : '大家明天見！', -420);
  }
  ftx(c, '點一下跳過', 0, 62, 20, '#fff', 5);
}

/* ---------- 進出 ---------- */
function fishRoute() {
  if (cur === 'fish') { if (!fg) fishOpen(); } else if (fg) fishClose();
}
function fishOpen() {
  const el = document.createElement('div'); el.id = 'fs';
  el.innerHTML = '<canvas aria-label="校園切切魚遊戲畫面"></canvas><div id="fhud" hidden><div id="fhp"></div><div id="fbar"><i></i><b></b></div><div id="fcb"></div><button id="fpause" data-f="pause" aria-label="暫停">❚❚</button></div><div id="fpan"></div><div id="fsay" role="status"></div>';
  document.body.append(el); document.body.classList.add('fson');
  const cv = $('canvas', el); fg = { el, cv, c: cv.getContext('2d'), t: 0, clock: 0, L: FL[0], fx: [], pop: [], last: 0, kn: 9, mood: 'ok', shake: 0, mode: 'menu', bgk: '' };
  el.addEventListener('pointerdown', fTap); el.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b && !b.disabled) { fAct(b.dataset.f, b.dataset.v); save(); } });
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
  const r = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight, g = fg; g.cv.width = w * r; g.cv.height = h * r; g.cv.style.width = w + 'px'; g.cv.style.height = h + 'px';
  const s = Math.min(w / 590, h / 545); g.s = s; g.r = r; g.w = w; g.h = h; const gy = h > w ? h * (g.low ? .46 : .64) : h - 104 * s; /* 直拿時首頁選單在下面，老師往上移 */ g.ox = w / 2; g.oy = gy;
  g.v = { x0: -w / 2 / s, x1: w / 2 / s, y0: -gy / s, y1: (h - gy) / s }; g.bgk = '';
}

/* ---------- 一局 ---------- */
function fRun(mode, lv, keep) {
  const g = fg, L = mode === 'end' ? { t: '18:30', n: '加班中', w: 5, B: .44, c: 10, f: { late: 2, phone: 2, chat: 1, note: 1, good: 1 } } : FL[lv];
  Object.assign(g, { mode: 'play', kind: mode, lv, L, q: [], t: 0, i: 0, hp: keep ? keep.hp : 3, combo: keep ? keep.combo : 0, top: keep ? keep.top : 0, got: 0, perf: 0, cuts: 0, lost: 0, done: 0, all: 0, note: 0, knT: -9, grace: 0, mood: 'aim', moodT: 0, fx: [], pop: [], rushT: keep ? keep.rushT : 0, score: keep ? keep.score : 0, wave: 0, freeze: 0, demo: false, ending: 0, last: 0, paused: false });
  const seenBefore = fS().shows.includes(L.show); let plan = L; if (mode === 'rush' || (L.show !== undefined && seenBefore && Math.random() > .25)) plan = { ...L, show: undefined };
  g.q = fishPlan(plan, Math.random, .9); g.all = g.q.filter(f => f.path).length; fLow(false); fPanel(''); fHud(); $('#fhud').hidden = false; fSay(mode === 'end' ? '加班開始' : L.n);
}
function fDemo() { const g = fg; Object.assign(g, { kind: 'demo', demo: true, L: { ...FL[Math.min(fS().lv, 14)], c: 30, f: { late: 2, phone: 1, chat: 1, note: 1, hw: 1, jump: 1, good: 1, snack: 1 }, B: .46, show: undefined, boss: 0 }, t: 0, hp: 3, combo: 0, note: 0, knT: -9, grace: 0, fx: [], pop: [], mood: 'ok', moodT: 0, freeze: 0, paused: false, ending: 0 }); g.q = fishPlan(g.L, Math.random, 1); $('#fhud').hidden = true; }
/* 魚在時間 t 的位置和姿勢 */
function fPos(f, t) {
  let u = t - f.at; if (u < 0) return null;
  for (let i = 0; i < f.path.length; i++) { const [a, b, d, h, s] = f.path[i], D = d * f.B; if (u < D || (i === f.path.length - 1 && u < D)) { if (!h) return { x: a, y: 0, s, u, i, air: false, p: u / D }; const p = Math.min(1, u / D / FAIR), lean = s === 'feint' ? Math.sin(p * Math.PI) * .55 : 0; return { x: a + (b - a) * p + lean, y: -h * 4 * p * (1 - p), s, u, i, air: p < 1, p, back: b < a, v: (1 - 2 * p) * h * (p < 1 ? 1 : 0) }; } u -= D; }
  const D = f.B, n = Math.floor(u / D), p = Math.min(1, (u - n * D) / D / FAIR); return { x: n + p, y: -95 * 4 * p * (1 - p), s: 'out', i: f.path.length + n, air: p < 1, p, v: (1 - 2 * p) * 95 * (p < 1 ? 1 : 0) };
}
const fLive = f => f.path && !f.r;
function fMood(m, d = .8) { fg.mood = m; fg.moodT = d; }
function fSlam() { const g = fg; g.knT = g.clock; g.knHit = true; }
/* 按下去：先找時間最近、還沒處理的魚 */
function fCut() {
  const g = fg; if (g.mode !== 'play' || g.paused || g.show || g.ending || g.clock - g.knT < .17) return; fSlam();
  let f = null; for (const q of g.q) if (fLive(q) && g.t >= q.at && Math.abs(g.t - q.T) <= FW.k && (!f || Math.abs(g.t - q.T) < Math.abs(g.t - f.T))) f = q;
  if (f) return f.ok ? fWrong(f) : fHit(f, g.t - f.T);
  FX.slam(); g.shake = 4; if (g.t < g.grace) return;
  const n = g.q.filter(q => fLive(q) && g.t >= q.at).map(q => [q, fPos(q, g.t)]).filter(([q, p]) => p && Math.abs(p.x) <= 1.6 && g.t < q.T).sort((a, b) => a[0].T - b[0].T)[0];
  if (!n) return; const [q, p] = n; q.r = 'run'; q.rt = g.t; q.from = { x: p.x * q.dir * FSTEP, y: p.y }; g.done++;
  if (q.ok) { fPop('嚇到牠了', -10, -190, '#fff'); FX.boing(); return fHud(); }
  FX.boing(); fPop(p.s === 'feint' ? '被騙了！' : '太早了！', 0, -200, '#98d7f6'); fHurt();
}
function fHit(f, dt) {
  const g = fg, a = Math.abs(dt), G = a <= FW.p ? 2 : a <= FW.g ? 1 : 0, F = FK[f.k], cut = Math.max(-34, Math.min(34, -dt / FW.k * 42));
  f.r = 'cut'; f.rt = g.t; f.cut = cut; g.done++; g.cuts++; if (G === 2) g.perf++; g.combo++; g.top = Math.max(g.top, g.combo);
  const pay = [1, 1, 2][G] + (g.combo % 10 === 0 ? 3 : 0); g.got += pay; g.score += [1, 2, 3][G]; FX.slam(); FX.cut(G); if (navigator.vibrate && !g.demo) navigator.vibrate(G === 2 ? 25 : 12);
  g.shake = G === 2 ? 9 : 6; g.freeze = G === 2 ? .07 : .03; if (!g.demo) { fMood('happy', .7); fS().cut++; }
  fPop(['切到了', '漂亮！', '完美！'][G], 0, -186, ['#fff', '#b4e8a6', '#ffe27a'][G], G === 2 ? 46 : 38);
  if (f.ph && f.ph < 3) fPop(`還有 ${3 - f.ph} 次！`, 0, -140, '#ffa6b5', 30); else fPop(F.say, -6, -140, '#fff', 27);
  if (g.combo > 4 && g.combo % 5 === 0) fPop(`連切 ${g.combo}`, 0, -240, '#ffbd7a', 34);
  const col = [F.c, F.b, F.f, '#fff']; for (let i = 0; i < (G === 2 ? 22 : 12); i++) g.fx.push({ x: (Math.random() - .5) * 60, y: -30 - Math.random() * 20, vx: (Math.random() - .5) * 560, vy: -180 - Math.random() * 360, l: .7, m: .7, c: col[i % 4], r: 3 + Math.random() * 4, st: G === 2 && i % 2 });
  if (!(f.ph && f.ph < 3)) g.fx.push({ item: F.k, x: 0, y: -40, l: .75, m: .75, sx: 0, sy: -40 });
  if (!g.demo) fHud();
}
function fWrong(f) { const g = fg; f.r = 'run'; f.rt = g.t; f.from = { x: 0, y: 0 }; g.done++; FX.slam(); FX.bad(); g.shake = 8; fPop(FK[f.k].say, 0, -196, '#ffa6b5', 34); fHurt(); }
function fHurt() { const g = fg; g.combo = 0; g.grace = g.t + .28; if (g.demo) return; g.hp--; g.lost++; fMood('shock', .9); g.flash = .3; fHud(); if (g.hp <= 0) { g.ending = 1.2; g.fail = true; } }
function fPop(s, x, y, c, z = 36) { fg.pop.push({ s, x, y, c, z, l: .85 }); if (fg.pop.length > 7) fg.pop.shift(); }

function fStep(d) {
  const g = fg; g.clock += d; if (g.moodT > 0 && (g.moodT -= d) <= 0) g.mood = g.demo ? 'ok' : 'aim'; g.shake = Math.max(0, g.shake - d * 42); if (g.flash) g.flash = Math.max(0, g.flash - d);
  for (const p of g.fx) { p.l -= d; if (!p.item) { p.x += p.vx * d; p.y += p.vy * d; p.vy += 1100 * d; } else { const k = 1 - p.l / p.m; p.x = 272 * k; p.y = -40 + (-250) * 4 * k * (1 - k) * .6; if (p.l <= 0 && !g.demo) FX.coin(); } } g.fx = g.fx.filter(p => p.l > 0); for (const p of g.pop) { p.l -= d; p.y -= d * 34; } g.pop = g.pop.filter(p => p.l > 0);
  if (g.freeze > 0) { g.freeze -= d; return; }
  g.t += d; if (!g.demo && !g.ending) g.rushT += d;
  for (const f of g.q) {
    if (f.show !== undefined) { if (!f.r && g.t >= f.at) { f.r = 1; fShow(f.show); return; } continue; }
    if (g.t < f.at || f.gone) continue;
    if (!f.r || f.r === 'miss' || f.r === 'pass') {
      const p = fPos(f, g.t); if (!p) continue; const key = p.i + (p.air ? 'a' : 'b');
      if (f.key !== key) { const was = f.key; f.key = key; if (!p.air && was && was.endsWith('a') && Math.abs(p.x) < 5 && !g.demo) { FX.land(g.note++, f.k === FI.boss); if (f.k === FI.boss) g.shake = Math.max(g.shake, 5); } if (!g.demo) { if (p.s === 'wake') FX.wake(); if (p.s === 'ready') FX.whistle(); } }
      if (p.x > 7) f.gone = true;
      if (!f.r && g.demo && !f.ok && g.t >= f.T) { fSlam(); fHit(f, (Math.random() - .5) * .08); continue; }
      if (!f.r && g.t > f.T + FW.k) { if (f.ok) { f.r = 'pass'; g.done++; if (!g.demo) { g.got++; g.score++; FX.ding(); fPop('好棒，加一章', 0, -170, '#ffe27a', 30); fHud(); } } else { f.r = 'miss'; g.done++; fPop('溜走了！', 30, -170, '#ffa6b5'); FX.bad(); fHurt(); } }
    } else if (g.t - f.rt > 1.4) f.gone = true;
  }
  if (g.ending) { if ((g.ending -= d) <= 0) { g.ending = 0; g.fail ? fOver() : fClear(); } return; }
  if (g.q.every(f => f.r)) {
    if (g.demo) { const c = g.combo; fDemo(); g.combo = c; }
    else if (g.kind === 'end') fWave(); else { g.ending = .9; g.fail = false; }
  }
}
/* 加班：一波比一波快，魚種越來越多 */
function fWave() {
  const g = fg; g.wave++; const ks = ['late', 'phone', 'chat', 'note', 'good', 'sleep', 'hw', 'snack', 'run', 'dead', 'jump', 'boss2', 'copy'].slice(0, 5 + g.wave * 2), L = { ...g.L, B: Math.max(.29, .44 - g.wave * .018), c: 10, boss: g.wave % 4 === 0 ? 1 : 0, f: Object.fromEntries(ks.map(k => [k, 1])) };
  g.L = L; g.t = 0; g.grace = 0; g.q = fishPlan(L, Math.random, .7); g.all = g.q.length; g.done = 0; fSay(`第 ${g.wave + 1} 波，更快了`); fHud();
}
function fClear() {
  const g = fg, s = fS(), lv = g.lv, real = g.q.filter(f => !f.ok && f.path).length, star = g.lost === 0 && g.perf >= real * .55 ? 3 : g.lost <= 1 ? 2 : 1, first = !(s.star[lv] > 0);
  s.coin += g.got + star * 3 + (first ? 8 : 0); s.star[lv] = Math.max(s.star[lv] || 0, star); for (let i = 0; i < lv; i++) s.star[i] = s.star[i] || 0; s.lv = Math.max(s.lv, Math.min(FL.length, lv + 1)); FX.win();
  if (g.kind === 'rush') { if (lv < 4) { const k = { hp: g.hp, combo: g.combo, top: g.top, rushT: g.rushT, score: g.score }; save(); return fRun('rush', lv + 1, k); } const t = Math.round(g.rushT * 10) / 10, rec = !s.rush || t < s.rush; if (rec) s.rush = t; g.mode = 'over'; g.mood = 'happy'; save(); return fPanel(`<h2>早上衝刺完成</h2><p class="fbig">${t.toFixed(1)} 秒</p><p>${rec ? '新紀錄！' : `最佳紀錄 ${s.rush.toFixed(1)} 秒`}　最高連切 ${g.top}</p>${fBtns([['rush', '再衝一次', 1], ['menu', '回首頁']])}`, 1); }
  g.mode = 'over'; g.mood = 'happy'; save(); const end = lv === FL.length - 1;
  fPanel(`<h2>${end ? '段考結束，放學！' : `${fEsc(g.L.n)}　過關`}</h2><p class="fstar">${[1, 2, 3].map(i => `<i class="${i <= star ? 'on' : ''}" style="--i:${i}">優</i>`).join('')}</p><p>切中 ${g.cuts}　完美 ${g.perf}　最高連切 ${g.top}</p><p>得到 <b>${g.got + star * 3 + (first ? 8 : 0)}</b> 個章，共 ${s.coin} 個${star < 3 ? `<br><small>${g.lost ? '不扣愛心' : '完美再多一點'}就有三個「優」</small>` : ''}</p>${fBtns([...(end ? [] : [['play', '下一關', 1, lv + 1]]), ['play', '再玩一次', end, lv], ['menu', '回首頁']])}`, 1);
}
function fOver() {
  const g = fg, s = fS(); FX.lose(); g.mode = 'over'; g.mood = 'sad'; g.moodT = 0; s.coin += g.got;
  if (g.kind === 'end') { const rec = g.score > s.best; if (rec) s.best = g.score; save(); return fPanel(`<h2>下班了，辛苦了</h2><p class="fbig">${g.score} 分</p><p>${rec ? '新紀錄！' : `最佳 ${s.best} 分`}　撐到第 ${g.wave + 1} 波　最高連切 ${g.top}</p><p>得到 ${g.got} 個章，共 ${s.coin} 個</p>${fBtns([['end', '再加班', 1], ['menu', '回首頁']])}`, 1); }
  save(); fPanel(`<h2>老師累了，喝口水</h2><p>${fEsc(g.L.n)}　已經處理 ${g.done} / ${g.all} 條</p><p>得到 ${g.got} 個章，共 ${s.coin} 個</p>${fBtns(g.kind === 'rush' ? [['rush', '從第一關再衝', 1], ['menu', '回首頁']] : [['play', '再試一次', 1, g.lv], ['menu', '回首頁']])}`, 1);
}
function fPause() { const g = fg; if (g.mode !== 'play' || g.show) return; g.paused = true; fPanel(`<h2>暫停</h2>${fBtns([['resume', '繼續', 1], ['again', '重來'], ['snd', S.mute ? '聲音：關' : '聲音：開'], ['menu', '回首頁']])}<p class="pc2"><small>空白鍵切、P 暫停、R 重來、M 靜音</small></p>`, 1); }

/* ---------- 選單 ---------- */
const fBtns = a => `<div class="fbt">${a.map(([f, t, go, v]) => `<button data-f="${f}" ${v !== undefined ? `data-v="${v}"` : ''} class="${go ? 'go' : ''}">${t}</button>`).join('')}</div>`;
function fPanel(h, box) { const p = $('#fpan'); p.className = h ? (box ? 'on box' : 'on') : ''; p.innerHTML = h ? `<div>${h}</div>` : ''; }
let fsT; function fSay(s) { const e = $('#fsay'); e.textContent = s; e.className = ''; void e.offsetWidth; e.className = 'on'; clearTimeout(fsT); fsT = setTimeout(() => { if ($('#fsay')) $('#fsay').className = ''; }, 1500); }
function fHud() { const g = fg; $('#fhp').innerHTML = [0, 1, 2].map(i => `<i class="${i < g.hp ? '' : 'off'}">♥</i>`).join(''); $('#fbar i').style.width = g.done / g.all * 100 + '%'; $('#fbar b').textContent = g.kind === 'end' ? `${g.score} 分` : `${g.L.t}　${g.L.n}`; $('#fcb').innerHTML = `章 ${g.got}`; }
/* 首頁直拿時把教室往上挪，其他時候放回原位 */
function fLow(v) { if (fg.low !== v) { fg.low = v; fSize(); } }
function fMenu() {
  fLow(true);
  const s = fS(), n = Math.min(s.lv, FL.length - 1), all = s.lv >= FL.length, op = s.lv >= 5; fg.mode = 'menu';
  fPanel(`<h1>校園切切魚</h1><p class="fsub">魚跳上切割墊的那一刻，點下去！</p><div class="fbt big"><button class="go" data-f="play" data-v="${all ? 14 : n}">${s.lv ? (all ? '再戰段考週' : `第 ${n + 1} 關　${FL[n].n}`) : '開始上班'}</button></div>
  <div class="fbt six"><button data-f="levels">選關卡</button><button data-f="shop">文具櫃</button><button data-f="who">換老師</button><button data-f="book">魚圖鑑</button><button data-f="rush" ${op ? '' : 'disabled'}>${op ? `早上衝刺${s.rush ? `<small>${s.rush.toFixed(1)} 秒</small>` : ''}` : '早上衝刺<small>過第 5 關開放</small>'}</button><button data-f="end" ${op ? '' : 'disabled'}>${op ? `加班模式${s.best ? `<small>${s.best} 分</small>` : ''}` : '加班模式<small>過第 5 關開放</small>'}</button></div>
  <div class="fbt low"><button data-f="shows">表演</button><button data-f="snd">${S.mute ? '聲音：關' : '聲音：開'}</button><button data-f="home">離開</button></div>`);
}
/* 小圖：畫在 canvas 再放進按鈕 */
function fThumb(w, h, draw) { const r = 2, k = document.createElement('canvas'); k.width = w * r; k.height = h * r; const c = k.getContext('2d'); c.scale(r, r); draw(c); return k.toDataURL(); }
const fImg = (w, h, d) => `<img src="${fThumb(w, h, d)}" width="${w}" height="${h}" alt="">`;
const fPicF = (k, sil) => fImg(104, 72, c => { c.translate(k === FI.late ? 47 : 54, 42); c.scale(k === FI.boss ? .6 : .66, k === FI.boss ? .6 : .66); if (sil) c.filter = 'brightness(0) opacity(.35)'; fishBody(c, k, { t: .1 }); });
const fHead = (t, x = '') => `<div class="fhd"><button data-f="menu">返回</button><h2>${t}</h2><span>${x}</span></div>`;
function fAct(a, v) {
  const s = fS(), g = fg; v = +v || 0;
  if (a === 'pause') return fPause();
  if (a === 'resume') { g.paused = false; g.last = 0; g.grace = g.t + .2; return fPanel(''); }
  if (a === 'again') return g.kind === 'rush' ? fRun('rush', 0) : g.kind === 'end' ? fRun('end', 0) : fRun('lv', g.lv);
  if (a === 'snd') { S.mute = !S.mute; head(); return g.paused ? fPause() : fMenu(); }
  if (a === 'home') { location.hash = 'home'; return; }
  if (a === 'menu') { fDemo(); return fMenu(); }
  if (a === 'rush' || a === 'end') { if (s.lv >= 5) fRun(a, 0); return; }
  if (a === 'play') {
    if (v > s.lv || v >= FL.length) return; g.mode = 'menu'; const L = FL[v], k = FI[Object.keys(L.f)[0]], F = FK[k], nw = !s.seen.includes(k);
    if (!nw) return fRun('lv', v); s.seen.push(k); if (!g.demo) fDemo();
    return fPanel(`<p class="ftag">第 ${v + 1} 關　${L.t}　${L.n}</p><div class="fnew">${fPicF(k)}<div><h2>${F.n}${F.ok ? '　<em>不能切</em>' : ''}</h2><p>${F.d}</p></div></div>${v ? '' : '<p class="fsub">黃圈縮到切割墊時點下去。三顆愛心，太早、太晚、切錯都會扣。</p>'}${fBtns([['go', '上課', 1, v], ['menu', '返回']])}`, 1);
  }
  if (a === 'go') return fRun('lv', v);
  if (a === 'levels') return fPanel(`${fHead('選關卡', `章 ${s.coin}`)}<div class="fgrid lv">${FL.map((L, i) => `<button data-f="play" data-v="${i}" ${i <= s.lv ? '' : 'disabled'} class="${i === s.lv ? 'now' : ''}"><small>${i + 1}　${L.t}</small><b>${L.n}</b><span>${i < s.lv ? '優'.repeat(s.star[i] || 0) + '<i>' + '優'.repeat(3 - (s.star[i] || 0)) + '</i>' : i === s.lv ? '挑戰中' : '未開放'}</span></button>`).join('')}</div>`, 1);
  if (a === 'shop') return fPanel(`${fHead('文具櫃', `章 ${s.coin}`)}<div class="fgrid tl">${FT.map(([n, p], i) => { const o = s.own.includes(i); return `<button data-f="tool" data-v="${i}" class="${s.tool === i ? 'now' : ''}" ${o || s.coin >= p ? '' : 'disabled'}>${fImg(64, 88, c => { c.translate(32, 84); c.scale(.52, .52); fishTool(c, i, 1); })}<b>${n}</b><small>${s.tool === i ? '使用中' : o ? '換上' : `${p} 章`}</small></button>`; }).join('')}</div>`, 1);
  if (a === 'tool') { if (!s.own.includes(v)) { if (!FT[v] || s.coin < FT[v][1]) return; s.coin -= FT[v][1]; s.own.push(v); FX.win(); } s.tool = v; return fAct('shop'); }
  if (a === 'who') return fPanel(`${fHead('換老師')}<div class="fgrid wh">${FP.map((p, i) => `<button data-f="pick" data-v="${i}" class="${s.who === i ? 'now' : ''}">${fImg(108, 120, c => { c.translate(-26, 196); c.scale(.63, .63); fishTeacher(c, i, 'happy', 0, 0, 0); })}<b>${p.n}</b></button>`).join('')}</div>`, 1);
  if (a === 'pick') { s.who = v; return fAct('who'); }
  if (a === 'book') return fPanel(`${fHead('魚圖鑑', `切了 ${s.cut} 條`)}<div class="fbook">${FK.map((F, i) => s.seen.includes(i) ? `<div>${fPicF(i)}<p><b>${F.n}</b>${F.ok ? '<em>不能切</em>' : ''}<br>${F.d}</p></div>` : `<div class="no">${fPicF(i, 1)}<p><b>？？？</b><br>還沒遇到</p></div>`).join('')}</div>`, 1);
  if (a === 'shows') return fPanel(`${fHead('表演')}<div class="fgrid wh">${FS.map(([n, w], i) => { const o = s.shows.includes(i); return `<button data-f="show" data-v="${i}" ${o ? '' : 'disabled'}><b>${o ? n : '？？？'}</b><small>${o ? '再看一次' : `在${w}會遇到`}</small></button>`; }).join('')}</div>`, 1);
  if (a === 'show') { if (!s.shows.includes(v)) return; fPanel(''); return fShow(v, () => fAct('shows')); }
}
function fTap(e) { if (!fg || e.target.closest('button')) return; if (fg.show) { if (fg.show.t > .6) fShowEnd(); return; } if (fg.mode === 'play' && !fg.paused) { e.preventDefault(); fCut(); } }
function fKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || $('#dlg').open) return; const k = e.key.toLowerCase(), g = fg, play = g.mode === 'play' && !g.paused;
  if (e.code === 'Space' && (play || g.show)) { e.preventDefault(); if (e.repeat) return; audio(); g.show ? g.show.t > .6 && fShowEnd() : fCut(); }
  else if ((k === 'p' || k === 'escape') && g.mode === 'play') { e.preventDefault(); g.paused ? fAct('resume') : fPause(); }
  else if (k === 'r' && g.mode !== 'menu' && !g.show) fAct('again');
  else if (k === 'm') { S.mute = !S.mute; head(); save(); if (g.show && S.mute) fStop(); fSay(S.mute ? '聲音關' : '聲音開'); }
}

/* ---------- 畫面 ---------- */
function fLoop(ts) {
  if (!fg) return; const g = fg; g.raf = requestAnimationFrame(fLoop); const d = g.last ? Math.min(.1, (ts - g.last) / 1000) : 0; g.last = ts;
  if (g.show) { g.show.t += d; if (g.show.t > g.show.len) fShowEnd(); } else if (!g.paused && g.mode !== 'over') fStep(d); else if (g.mode === 'over') g.clock += d;
  if (fg === g) fDraw();
}
const fCalm = matchMedia('(prefers-reduced-motion: reduce)');
function fDraw() {
  const g = fg, c = g.c, k = g.s * g.r, set = (x = 0, y = 0) => c.setTransform(k, 0, 0, k, (g.ox + x) * g.r, (g.oy + y) * g.r), title = g.kind === 'demo' ? '今日上課' : g.kind === 'end' ? '加班中' : g.L.n, bk = title + g.L.t;
  if (g.bgk !== bk) { g.bgk = bk; if (!g.bg) g.bg = document.createElement('canvas'); g.bg.width = g.cv.width; g.bg.height = g.cv.height; const b = g.bg.getContext('2d'); b.setTransform(k, 0, 0, k, g.ox * g.r, g.oy * g.r); fishRoom(b, g.v, g.L, title); }
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(g.bg, 0, 0); const sh = fCalm.matches ? 0 : g.shake; set(0, sh ? Math.sin(g.clock * 90) * sh * .5 * g.s : 0);
  /* 切具：平常舉高，砍下只要一瞬間，再慢慢抬回 */
  const u = g.clock - g.knT, up = -196 + Math.sin(g.clock * 2.4) * 3, ky = u < .03 ? 2 : u < .12 ? 2 : u < .34 ? 2 + (up - 2) * (1 - (1 - (u - .12) / .22) ** 2) : up, hx = 2, hy = ky - 128;
  const arm = fishTeacher(c, fS().who, g.mood, hx, hy, g.clock);
  /* 黃圈提示：第一、二關和示範 */
  if (!g.demo && g.kind === 'lv' && g.lv < 2) for (const f of g.q) if (fLive(f) && g.t > f.T - .75 && g.t < f.T + .1) { const q = Math.max(0, (f.T - g.t) / .75); c.strokeStyle = q < .12 ? '#fff' : '#ffe27a'; c.globalAlpha = 1 - q * .7; c.lineWidth = 6; c.beginPath(); c.ellipse(0, 6, 62 + 150 * q, 24 + 60 * q, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
  const tool = () => { c.save(); c.translate(0, ky); if (u < .09) { c.fillStyle = '#ffffff66'; c.fillRect(-26, -210, 52, 150); } fishTool(c, fS().tool, g.clock); c.restore(); arm(); };
  for (const f of g.q) if (f.path && g.t >= f.at && !f.gone && !(g.mode === 'over' && f.r === 'cut')) fFish(c, f);
  tool();
  for (const p of g.fx) { c.save(); c.translate(p.x, p.y); if (p.item) { c.rotate((1 - p.l / p.m) * 7); FITEM[p.item](c); } else { c.globalAlpha = Math.min(1, p.l / p.m * 1.6); if (p.st) { c.rotate(p.l * 9); fp(c, `M0 ${-p.r * 2}L${p.r * .6} ${-p.r * .6} ${p.r * 2} 0 ${p.r * .6} ${p.r * .6} 0 ${p.r * 2} ${-p.r * .6} ${p.r * .6} ${-p.r * 2} 0 ${-p.r * .6} ${-p.r * .6}z`, '#ffe27a', 2); } else fel(c, 0, 0, p.r, p.r, p.c, 2); } c.restore(); }
  set(); for (const p of g.pop) { const a = .85 - p.l, z = a < .1 ? .6 + a * 5 : a < .18 ? 1.1 - (a - .1) * 1.2 : 1; c.save(); c.globalAlpha = Math.min(1, p.l * 4); c.translate(p.x, p.y); c.scale(z, z); ftx(c, p.s, 0, 0, p.z, p.c, 10); c.restore(); }
  if (g.flash) { c.fillStyle = `rgba(220,40,40,${g.flash * .9})`; c.fillRect(g.v.x0, g.v.y0, g.v.x1 - g.v.x0, g.v.y1 - g.v.y0); }
  if (g.show) fShowDraw(c, g.v);
}
function fFish(c, f) {
  const g = fg, F = FK[f.k], b = F.s[1], z = F.k === 'boss' ? 1.42 : 1, base = -b * z + 6;
  const shade = (x, y) => { const q = Math.max(.35, 1 + y / 260); c.fillStyle = '#3b211144'; c.beginPath(); c.ellipse(x, 12, 50 * z * q, 9 * q, 0, 0, 7); c.fill(); };
  if (f.r === 'cut') {
    const u = g.t - f.rt, x = -f.cut * f.dir * z;
    if (f.ph && f.ph < 3) { const X = -f.dir * u * 620, Y = -Math.sin(Math.min(1, u / .7) * Math.PI) * 190; shade(X, Y); c.save(); c.translate(X, base + Y); c.scale(f.dir * z, z); c.rotate(-u * 9); fishBody(c, f.k, { t: g.clock, mood: 'hit', item: false }); c.restore(); return; }
    fishHalves(c, f.k, f.cut, s => { const S0 = s * f.dir; c.translate(x + S0 * (6 + u * 330), base - 260 * u + 620 * u * u - 4); c.rotate(S0 * u * 3.2); c.scale(f.dir * z, z); }); return;
  }
  if (f.r === 'run') { const u = g.t - f.rt, X = f.from.x - f.dir * u * 520, Y = Math.min(0, f.from.y - 520 * u + 900 * u * u); shade(X, Y); c.save(); c.translate(X, base + Y); c.scale(-f.dir * z, z); c.rotate(-.25); fishBody(c, f.k, { t: g.clock * 2, mood: 'scare' }); c.restore(); return; }
  const p = fPos(f, g.t); if (!p) return; const X = p.x * f.dir * FSTEP, dir = p.back ? -f.dir : f.dir; let sy = 1, rot = 0, y = p.y, m = 'ok', flip = 1;
  if (p.air) { rot = Math.max(-.5, Math.min(.5, -(p.v || 0) * .006)); if (p.s === 'feint') rot = Math.sin(p.p * Math.PI * 2) * .3; if (p.s === 'high') rot = -p.v * .0022; sy = 1.04; } else if (p.s === 'hop' || p.s === 'out' || p.s === 'dash') sy = .86;
  if (p.s === 'look') m = F.k === 'phone' ? 'look' : 'ok'; if (p.s === 'stare') m = 'stare'; if (p.s === 'zzz') { m = 'zzz'; sy = 1 + Math.sin(g.clock * 4) * .04; } if (p.s === 'wake') { m = 'wake'; y = -10 * Math.abs(Math.sin(p.p * 9)); } if (p.s === 'dead') { m = 'dead'; flip = -1; } if (p.s === 'eat') m = 'eat'; if (p.s === 'crouch') sy = .68 + .06 * Math.sin(g.clock * 40); if (p.s === 'high' && p.p > .3 && p.p < .7) m = 'happy'; if (p.s === 'out') m = 'happy';
  shade(X, y); c.save(); c.translate(X, 6 + y); c.scale(dir * z, z); c.scale(1 / Math.sqrt(sy), sy); c.translate(0, -b); c.rotate(rot); c.scale(1, flip); if (flip < 0) c.rotate(Math.sin(g.clock * 2) * .05); fishBody(c, f.k, { t: g.clock, mood: m }); c.restore();
  if (p.s === 'zzz') for (let i = 0; i < 3; i++) { const q = (g.clock * .6 + i / 3) % 1; c.globalAlpha = 1 - q; ftx(c, 'Z', X + 34 + q * 26, -70 - q * 54, 16 + q * 14, '#fff', 6); c.globalAlpha = 1; }
  if (p.s === 'wake') ftx(c, '！', X + 6, -104, 48, '#ffe27a', 10);
  if (p.s === 'look' && F.k === 'hw') ftx(c, '…', X + 20, -84, 30, '#fff', 7);
}
