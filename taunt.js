'use strict';
/* 麻將和吹牛共用：人物的嗆聲語音、背景音樂、贏牌動畫。
   台詞在 taunt-data.js，聲音在 voice/0～7.bin（一位人物一個檔，40 句 mp3 接在一起），都由 class-tools/src/taunt/ 的程式產生。
   音樂是自己寫的，用網頁即時合成，所以吹牛倒數時可以越來越緊。 */
const tauntFresh = () => ({ m: true, v: true });
const TNQ = new URLSearchParams(location.search), TNXJ = TNQ.get('from') === 'xianjing' && TNQ.get('bgm') !== '1';
let tnXj = false; /* 嵌在格物仙境裡時，仙境自己有音樂，所以先不放，按了才放 */
const tnS = () => S.tn;
const tnMOn = () => !S.mute && (TNXJ ? tnXj : tnS().m), tnVOn = () => !S.mute && tnS().v;
const tnHash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 1000003; return h; };

/* ---------- 台詞和語音 ---------- */
const tnAt = (a, k, n) => { let i = 0; for (const x of TNKEY) { if (x === k) break; i += TNL[a][x].length; } return i + n % TNL[a][k].length; };
const tnText = (a, k, n) => TNL[a][k][n % TNL[a][k].length];
const tnMs = (a, k, n) => TNMS[a][tnAt(a, k, n)];
const tnPack = {}, tnBuf = {};
let tnNow = null, tnWait = [], tnEnd = 0, tnBus = null;
const tnVer = () => ((document.querySelector('script[src^="taunt.js"]') || { src: '' }).src.split('?')[1] || '');
/* 只下載這一桌有的人物；失敗就下次要用時再試 */
function tnLoad(a) { return tnPack[a] || (tnPack[a] = fetch(`voice/${a}.bin?${tnVer()}`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(() => { setTimeout(() => { delete tnPack[a]; }, 5000); return null; })); }
async function tnClip(a, i) {
  const k = a + '_' + i; if (tnBuf[k]) return tnBuf[k]; const b = await tnLoad(a); if (!b || !ac) return null; const L = TNB[a]; let s = 0; for (let j = 0; j < i; j++) s += L[j];
  return tnBuf[k] || (tnBuf[k] = await new Promise((ok, no) => { const p = ac.decodeAudioData(b.slice(s, s + L[i]), ok, no); if (p && p.catch) p.catch(no); }).catch(() => null));
}
function tnInit() {
  if (tnBus || !ac) return tnBus; const g = ac.createGain(), v = ac.createGain(), c = ac.createDynamicsCompressor(); g.gain.value = 0; v.gain.value = 1; g.connect(ac.destination); v.connect(c).connect(ac.destination);
  return tnBus = { g, v };
}
function tnHush() { tnWait = []; tnEnd = 0; if (tnFxN) { try { tnFxN.stop(); } catch { /* 已經停了 */ } tnFxN = null; } if (tnNow) { const n = tnNow; tnNow = null; if (n.src) try { n.src.stop(); } catch { /* 已經停了 */ } } }
/* 說一句。force：打斷別人、一定要說；不然有人在說話就不說，回傳 null（泡泡也不出現） */
function tnTalk(a, k, n, force) { return tnTalks([[a, k, n]], force); }
function tnTalks(L, force) {
  const now = Date.now(); if (!force && now < tnEnd) return null; tnHush(); const ms = L.reduce((s, x) => s + tnMs(...x) + 150, 0); tnEnd = now + ms; tnWait = L.slice(); tnNext(); return { ms, t: tnText(...L[0]) };
}
async function tnNext() {
  const x = tnWait.shift(); if (!x || !tnVOn() || !ac || document.hidden) { tnNow = null; return; } const me = tnNow = {}, t0 = Date.now(), b = await tnClip(x[0], tnAt(...x));
  if (tnNow !== me || !tnVOn()) return; if (!b || Date.now() - t0 > 2500 || !tnInit() || ac.state !== 'running') { tnNext(); return; } /* 下載太慢就不補說，免得對不上畫面 */
  const s = me.src = ac.createBufferSource(); s.buffer = b; s.connect(tnBus.v); s.onended = () => { if (tnNow === me) tnNext(); }; s.start(); tnEnd = Math.max(tnEnd, Date.now() + b.duration * 1e3 + tnWait.reduce((m, y) => m + tnMs(...y), 0));
}
/* 先把這一桌的聲音準備好 */
function tnReady(L) { if (tnVOn()) L.forEach(a => tnLoad(a)); }

/* ---------- 樂器 ---------- */
const TNP = {}, tnHz = m => 440 * 2 ** ((m - 69) / 12);
/* 撥弦：把一小段雜音一直繞圈、一直變鈍，就像琴弦 */
function tnPluck(m, soft) {
  const k = m + (soft ? 's' : ''); if (TNP[k]) return TNP[k]; const sr = ac.sampleRate, n = Math.ceil(sr * (soft ? .5 : 1)), b = ac.createBuffer(1, n, sr), d = b.getChannelData(0), N = sr / tnHz(m), L = Math.floor(N), r = new Float32Array(L + 1); let p = 0, z = 0;
  for (let i = 0; i <= L; i++) { z = (Math.random() * 2 - 1) * (soft ? .45 : .75) + z * (soft ? .55 : .25); r[i] = z; }
  for (let i = 0; i < n; i++) { const q = (p + 1) % (L + 1), x = r[p]; d[i] = x; r[p] = (x * .5 + r[q] * .5) * (soft ? .988 : .9965); p = q; if (i > n - 2000) d[i] *= (n - i) / 2000; }
  /* 繞一圈只能是整數格，差的一點點用播放速度補回來，音才準 */
  b.rate = (L + .5) / N; return TNP[k] = b;
}
function tnNoise() { if (TNP.nz) return TNP.nz; const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return TNP.nz = b; }
function tnEnv(t, v, len, at = .004) { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.0001, t + len); return g; }
const TNI = {
  pl(t, m, v, o) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = tnPluck(m); s.playbackRate.value = s.buffer.rate || 1; g.gain.value = v; s.connect(g).connect(o); s.start(t); },
  pz(t, m, v, o) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = tnPluck(m, 1); s.playbackRate.value = s.buffer.rate || 1; g.gain.value = v; s.connect(g).connect(o); s.start(t); },
  bs(t, m, v, o, len = .3) { const s = ac.createOscillator(), g = tnEnv(t, v, len); s.type = 'triangle'; s.frequency.value = tnHz(m); s.connect(g).connect(o); s.start(t); s.stop(t + len + .02); },
  /* 笛子：滑一下再進音 */
  fl(t, m, v, o, len = .3) { const s = ac.createOscillator(), g = tnEnv(t, v, len + .08, .03), l = ac.createOscillator(), lg = ac.createGain(); s.type = 'triangle'; s.frequency.setValueAtTime(tnHz(m - 1), t); s.frequency.exponentialRampToValueAtTime(tnHz(m), t + .05); l.frequency.value = 6; lg.gain.value = tnHz(m) * .008; l.connect(lg).connect(s.frequency); s.connect(g).connect(o); s.start(t); l.start(t); s.stop(t + len + .1); l.stop(t + len + .1); },
  /* 胡琴：從低半音滑上來，慢慢加抖音 */
  eh(t, m, v, o, len = .4) { const s = ac.createOscillator(), q = ac.createBiquadFilter(), g = tnEnv(t, v, len + .06, .035), l = ac.createOscillator(), lg = ac.createGain(), f = tnHz(m); s.type = 'sawtooth'; s.frequency.setValueAtTime(f * .93, t); s.frequency.exponentialRampToValueAtTime(f, t + .06); l.frequency.value = 6.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .014, t + len); q.type = 'bandpass'; q.frequency.value = 1500; q.Q.value = .7; l.connect(lg).connect(s.frequency); s.connect(q).connect(g).connect(o); s.start(t); l.start(t); s.stop(t + len + .1); l.stop(t + len + .1); },
  /* 音樂盒：有一點走音，聽起來毛毛的 */
  mb(t, m, v, o) { for (const [k, a, w] of [[1, 1, 1.3], [4.02, .35, .5], [1.006, .6, 1.1]]) { const s = ac.createOscillator(), g = tnEnv(t, v * a, w, .002); s.frequency.value = tnHz(m) * k; s.connect(g).connect(o); s.start(t); s.stop(t + w + .02); } },
  /* 遠遠的鬼叫聲：慢慢浮上來又滑下去 */
  gh(t, m, v, o, len) { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + len * .5); g.gain.linearRampToValueAtTime(.0001, t + len); g.connect(o); for (const k of [0, .9, 6]) { const s = ac.createOscillator(); s.frequency.setValueAtTime(tnHz(m + k), t); s.frequency.linearRampToValueAtTime(tnHz(m + k + 1.2), t + len * .5); s.frequency.linearRampToValueAtTime(tnHz(m + k - .8), t + len); s.connect(g); s.start(t); s.stop(t + len + .02); } },
  wb(t, f, v, o) { const s = ac.createOscillator(), g = tnEnv(t, v, .07, .001); s.frequency.setValueAtTime(f * 1.3, t); s.frequency.exponentialRampToValueAtTime(f, t + .02); s.connect(g).connect(o); s.start(t); s.stop(t + .09); },
  kk(t, f, v, o, len = .2) { const s = ac.createOscillator(), g = tnEnv(t, v, len, .003); s.frequency.setValueAtTime(f * 2.2, t); s.frequency.exponentialRampToValueAtTime(f, t + .06); s.connect(g).connect(o); s.start(t); s.stop(t + len + .02); },
  ns(t, f, v, o, len = .04, type = 'highpass') { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = tnEnv(t, v, len, .001); s.buffer = tnNoise(); q.type = type; q.frequency.value = f; s.connect(q).connect(g).connect(o); s.start(t, Math.random() * .5, len + .05); },
  /* 弦樂：短短拉一下；也拿來當搞笑的卡祖笛 */
  st(t, m, v, o, len = .2, cut = 1800, at = .015) { const q = ac.createBiquadFilter(), g = tnEnv(t, v, len, at); q.frequency.value = cut; q.connect(g).connect(o); for (const d of [-6, 6]) { const s = ac.createOscillator(); s.type = 'sawtooth'; s.frequency.value = tnHz(m); s.detune.value = d; s.connect(q); s.start(t); s.stop(t + len + .02); } },
  /* 垂頭喪氣的長號：音往下掉 */
  wa(t, m, v, o, len = .3, drop = .5) { const s = ac.createOscillator(), q = ac.createBiquadFilter(), g = tnEnv(t, v, len, .03); s.type = 'sawtooth'; s.frequency.setValueAtTime(tnHz(m), t); s.frequency.linearRampToValueAtTime(tnHz(m - drop), t + len); q.Q.value = 4; q.frequency.setValueAtTime(400, t); q.frequency.linearRampToValueAtTime(1300, t + len * .3); q.frequency.linearRampToValueAtTime(350, t + len); s.connect(q).connect(g).connect(o); s.start(t); s.stop(t + len + .02); }
};

/* ---------- 背景音樂 ----------
   麻將：熱鬧的五聲音階舞曲，一段 16 小節。吹牛：時鐘、心跳、撥弦，加上陰森的音樂盒和胡琴；x 從 0 到 1，越大越快、樂器越多、音越高 */
const TNMEL = (() => { const P = { g: 62, a: 64, G: 67, A: 69, B: 71, D: 74, E: 76, H: 79, J: 81, K: 83 }, A = 'E-EDE-H-D-BDA---G-GAB-D-', B = 'HH-EH-J-H-EDE.--DD-BD-E-DBABA.--', T = [...A, ...'EDBAG-DE', ...A, ...'BAGAG.--', ...B, ...A, ...'BAGAG.-D']; return T.map(c => P[c] || (c === '.' ? -1 : 0)); })();
const TNBAS = [43, 38, 43, 40, 43, 38, 43, 43, 36, 40, 43, 38, 43, 38, 43, 43];
/* 陰森的音樂盒和胡琴，吹牛用 */
const TNBOX = [86, 0, 0, 89, 0, 0, 85, 0, 86, 0, 0, 80, 0, 0, 81, 0], TNHU = [62, 0, 63, 0, 62, 0, 0, 0, 57, 0, 58, 0, 61, 0, 0, 0, 62, 0, 65, 0, 68, 0, 0, 0, 67, 0, 63, 0, 62, 0, 0, 0];
const TNSEQ = {
  /* 熱鬧的牌桌電子舞曲：鼓、跳動的低音、胡琴和笛子輪流唱，古箏在中間撥 */
  mj(i, t, d, o) {
    const s = i % 128, e = s % 8, bar = s >> 3, m = TNMEL[s], b = TNBAS[bar], r = Math.floor(i / 128) % 2, B = bar >= 8 && bar < 12, len = d * (TNMEL[(s + 1) % 128] === -1 ? 2.2 : TNMEL[(s + 1) % 128] === 0 ? 1.7 : .95);
    if (m > 0) { if (B) TNI.fl(t, m, .13, o, len); else if (r) TNI.fl(t, m, .1, o, len); else TNI.eh(t, m, .085, o, len); TNI.pl(t, m, .24, o); if (tnHash(i + 'g') % 6 === 0) TNI.pl(t + d / 2, m, .13, o); }
    if (!m) { TNI.pl(t, b + [24, 31, 36, 31][e >> 1], .15, o); TNI.pl(t + d / 2, b + [28, 33, 38, 33][e >> 1] - (b === 40 ? 1 : 0), .1, o); }
    if (e % 4 === 0) TNI.kk(t, 55, .5, o, .16); if (e % 4 === 2) { TNI.ns(t, 1700, .17, o, .11, 'bandpass'); TNI.ns(t, 5000, .07, o, .09); } TNI.ns(t, 8500, e % 2 ? .05 : .025, o); TNI.ns(t + d / 2, 9500, .018, o);
    if (e === 0 || e === 3 || e === 6) TNI.bs(t, b, .36, o, d * 1.2); if (e === 2 || e === 5) TNI.bs(t, b + 12, .22, o, d * .7); if (e === 7) TNI.bs(t, b + 7, .2, o, d * .8);
    if (e === 1 || e === 5) [b + 24, b + 28 - (b === 40 || b === 45 ? 1 : 0), b + 31].forEach(n => TNI.st(t, n, .022, o, d * .7, 2200, .005));
    if (s % 32 === 31) for (let k = 0; k < 6; k++) TNI.pl(t + k * d / 6, [67, 69, 71, 74, 76, 79][k], .14, o); if (bar % 4 === 3 && e > 5) for (const q of [0, .5]) TNI.wb(t + d * q, e === 6 ? 700 : 950, .16, o); if (s % 64 === 0) TNI.ns(t, 3800, .12, o, .9); return d;
  },
  lv(i, t, d, o, x) {
    const s = i % 16, bar = Math.floor(i / 16), up = x > .55 ? Math.floor((x - .5) * 10) : 0, R = [38, 0, 0, 38, 41, 0, 44, 0, 38, 0, 0, 38, bar % 2 ? 39 : 43, 0, bar % 2 ? 37 : 42, 0][s];
    if (s % 8 === 0) TNI.kk(t, 52, .6, o); if (s % 8 === 2) TNI.kk(t, 46, .38, o); if (R) { TNI.pz(t, R + 12 + up, .46, o); TNI.bs(t, R + up, .3, o, d * 1.7); }
    if (s % 4 === 0) TNI.wb(t, s % 8 ? 1500 : 1900, .08 + .1 * x, o); if (s % 8 === 4) { TNI.ns(t, 1600, .1 + .08 * x, o, .1, 'bandpass'); TNI.ns(t, 6000, .04, o, .08); } if (s % 2 === 0) TNI.ns(t, 9000, .025, o);
    const h = TNHU[i % 64 >> 1]; if (x < .7 && bar % 4 > 1 && i % 2 === 0 && h) TNI.eh(t, h + 12, .07, o, d * 3.6); if (x < .6 && bar % 4 < 2 && TNBOX[s]) TNI.mb(t, TNBOX[s], .06, o);
    if (s === 0 && bar % 2 === 0) TNI.gh(t, x < .5 ? 74 : 79, .012 + .02 * x, o, d * 30);
    if (x > .25 && s % 2 === 0) TNI.pz(t, [62, 65, 68, 65, 62, 65, 69, 68][s >> 1] + up, .26, o);
    if (x > .45) { if (s % 4 === 2) TNI.wb(t, 2300, .12, o); TNI.ns(t, 8000, s % 2 ? .03 : .06, o); }
    if (x > .6) TNI.st(t, [74, 75][(s >> 1) % 2] + up, .035 + .05 * (x - .6), o, d * 1.1, 2400, .008);
    /* 倒數尾聲：不協和的弦樂一刀一刀 */
    if (x > .72 && s % 4 === 0) [76, 77, 83, 84].forEach(n => TNI.st(t, n + up - 5, .03 + .05 * (x - .7), o, d * 2.2, 5200, .004)); if (x > .75) { TNI.ns(t, 1800, .05 + .12 * (x - .75) * 4, o, .05, 'bandpass'); if (s % 4 === 0) TNI.kk(t, 62, .4, o); }
    if (x > .88 && s % 2 === 0) TNI.st(t, 86 + up, .045, o, d, 4000, .005); return d;
  }
};
const TNBPM = { mj: () => 30 / 132, lv: x => 15 / (98 + 90 * x ** 1.25) }, TNVOL = { mj: .7, lv: .6 };
let tnM = null, tnWant = null, tnIv = 0;
/* 遊戲每 0.2 秒叫一次；沒有人叫（離開、切到別的程式）就自己停 */
function tnMusic(k, x = 0) { tnWant = { k, x, at: Date.now() }; if (!tnIv) tnIv = setInterval(tnPump, 100); }
function tnPump() {
  const w = tnWant, on = w && Date.now() - w.at < 900 && !document.hidden && tnMOn() && ac && ac.state === 'running';
  if (!on) { if (tnM) { tnM.o.gain.setTargetAtTime(0, ac.currentTime, .06); const o = tnM.o; setTimeout(() => o.disconnect(), 700); tnM = null; } if (!w || Date.now() - w.at > 900) { clearInterval(tnIv); tnIv = 0; } return; }
  tnInit(); const now = ac.currentTime; tnBus.g.gain.setTargetAtTime(TNVOL[w.k] * (tnNow && tnNow.src ? .42 : 1) * (w.x < 0 ? .5 : 1), now, .08);
  if (!tnM || tnM.k !== w.k) { if (tnM) { const o = tnM.o; o.gain.setTargetAtTime(0, now, .06); setTimeout(() => o.disconnect(), 700); } const o = ac.createGain(); o.connect(tnBus.g); tnM = { k: w.k, o, i: 0, t: now + .08 }; }
  if (tnM.t < now) tnM.t = now + .03; const x = clamp(w.x, 0, 1); while (tnM.t < now + .32) { const d = TNBPM[w.k](x); TNSEQ[w.k](tnM.i++, tnM.t, d, tnM.o, x); tnM.t += d; }
}
/* 驚悚音效，聲音在 voice/fx.bin：0～2 女生呵呵呵、3～5 尖叫。跟著「語音」開關；檔案長度由 fx.py 印出來 */
const TNFX = [25821, 19197, 21213, 13725, 9405, 12285]; let tnFxP = null; const tnFxB = {};
async function tnFx(i, v = .8) {
  if (!tnVOn() || !ac || document.hidden) return; const t0 = Date.now(); tnFxP = tnFxP || fetch('voice/fx.bin?' + tnVer()).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null); const b = await tnFxP; if (!b) { tnFxP = null; return; }
  let s = 0; for (let j = 0; j < i; j++) s += TNFX[j]; tnFxB[i] = tnFxB[i] || await new Promise((ok, no) => { const p = ac.decodeAudioData(b.slice(s, s + TNFX[i]), ok, no); if (p && p.catch) p.catch(no); }).catch(() => null);
  if (!tnFxB[i] || !tnVOn() || ac.state !== 'running' || Date.now() - t0 > 1500 || !tnInit()) return; const n = ac.createBufferSource(), g = ac.createGain(); n.buffer = tnFxB[i]; g.gain.value = v; n.connect(g).connect(tnBus.v); n.start(); tnFxN = n;
}
let tnFxN = null;
/* 短音效：stab 嚇一跳的弦樂、roll 開杯前的滾鼓、win 贏的人在笑（ㄋㄚ ㄋㄚ ㄋㄚ ㄋㄚ ㄋㄚ）、lose 垂頭喪氣 */
function tnSting(k, ms = 0) {
  if (S.mute || !ac || ac.state !== 'running' || ((k === 'roll' || k === 'stab') && !tnMOn()) || (!tnMOn() && !tnVOn())) return; const t = ac.currentTime + .02, o = ac.createGain(); o.gain.value = k === 'roll' ? .85 : k === 'stab' ? .7 : 1.1; o.connect(ac.destination);
  if (k === 'roll') { const n = Math.min(5, ms / 1e3); for (let s = 0; s < n; s += .052) TNI.ns(t + s, 1500, .04 + .2 * s / n, o, .06, 'bandpass'); for (let s = 0; s < n; s += .1) TNI.st(t + s, 62 + Math.floor(s / n * 12), .03 + .05 * s / n, o, .1, 2200, .01); TNI.kk(t + n, 50, .9, o, .5); TNI.ns(t + n, 3500, .22, o, .9); }
  if (k === 'stab') { for (const [s, v] of [[0, .09], [.16, .07], [.32, .11]]) [64, 65, 71, 72, 78].forEach(m => TNI.st(t + s, m + 12, v, o, s > .3 ? .9 : .13, 5200, .003)); TNI.kk(t, 42, .8, o, .9); TNI.ns(t, 2500, .12, o, .5); }
  if (k === 'win') { TNI.ns(t, 4000, .16, o, .8); [[0, 67], [.2, 67], [.4, 64], [.6, 69], [.8, 67], [1.1, 64]].forEach(([s, m]) => { TNI.st(t + s, m + 5, .2, o, .2, 2600); TNI.st(t + s, m - 7, .12, o, .2, 1500); TNI.wb(t + s, 1000, .2, o); }); }
  if (k === 'lose') [[0, 58], [.32, 57], [.64, 56], [.96, 55]].forEach(([s, m], i) => TNI.wa(t + s, m, .3, o, i < 3 ? .28 : .9, i < 3 ? .5 : 2));
  setTimeout(() => o.disconnect(), ms + 3500);
}

/* ---------- 開關 ---------- */
const TNIC = { m: '<path d="M22 47V14l27-6v32"/><ellipse cx="15" cy="48" rx="8" ry="6.500" fill="currentColor"/><ellipse cx="42" cy="41" rx="8" ry="6.500" fill="currentColor"/>', v: '<path d="M8 10h48v32H30L17 54V42H8z"/><path d="M20 21h24M20 31h16"/>' };
const tnBtns = () => `<span class="tnb">${[['m', '音樂', tnMOn()], ['v', '語音', tnVOn()]].map(([k, n, on]) => `<button type="button" data-a="tnset" data-v="${k}" class="${on ? '' : 'off'}" aria-pressed="${on}" aria-label="${n}${on ? '開著' : '關著'}"><svg viewBox="0 0 64 64">${TNIC[k]}${on ? '' : '<path class="x" d="M6 58 58 6"/>'}</svg><i>${n}</i></button>`).join('')}</span>`;
const tauntActs = {
  /* 全部靜音時按其中一個，就只打開那一個 */
  tnset(v) { const s = tnS(), on = v === 'm' ? tnMOn() : tnVOn(); if (S.mute) { S.mute = false; s.m = s.v = false; if (TNXJ) tnXj = false; head(); } if (v === 'm') { if (TNXJ) tnXj = !on; else s.m = !on; } else { s.v = !on; if (on) tnHush(); else if (S.mj) S.mj.talk = true; } toast(`${v === 'm' ? '音樂' : '語音'}${on ? '關' : '開'}`); },
  tnskip() { tnCut = tnKey; }
};

/* ---------- 贏牌動畫 ----------
   o：{ key, at 開始時間, w: [人物, 名字], l: [[人物, 名字]…], h 大字, k/n 哪一句台詞 }。照經過的時間播，重畫不會從頭來；點一下跳過 */
let tnCut = '', tnKey = '', tnPlayed = '';
const tnCalm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const tnLen = o => clamp(tnMs(o.w[0], 'ha', 0) + tnMs(o.w[0], o.k, o.n) + 700, 4200, 6500);
const TNHAND = '<svg class="tnhand" viewBox="0 0 60 90"><path d="M22 44V12c0-9 14-9 14 0v28l12 4c6 2 8 6 7 12l-3 18c-1 7-5 11-12 11H24c-6 0-9-3-11-8L5 58c-3-7 4-12 9-7z" fill="#ffe0bd" stroke="#2a1508" stroke-width="3.500" stroke-linejoin="round"/></svg>';
const TNSHADE = '<svg class="tnshade" viewBox="0 0 86 30"><path d="M2 5h82M6 5h32v8c0 14-30 14-30 0zM48 5h32v8c0 14-30 14-30 0z" fill="#111" stroke="#111" stroke-width="4" stroke-linejoin="round"/><path d="m14 9 8 0-6 9zM56 9h8l-6 9z" fill="#fff9"/></svg>';
const TNRAIN = '<svg class="tnrain" viewBox="0 0 90 60"><path d="M20 34c-14 0-16-18-3-20C20 0 42-2 48 9c13-6 24 2 22 11 14 2 11 15 0 14z" fill="#5d6b7c" stroke="#2c3643" stroke-width="2.500"/><g stroke="#8ed0ff" stroke-width="3" stroke-linecap="round"><path d="m26 40-4 12M44 40l-4 12M62 40l-4 12"/></g></svg>';
function tnScene(o) {
  const t = Date.now() - o.at, D = tnLen(o); if (!o.at || t >= D || tnCut === o.key || tnCalm()) return ''; tnKey = o.key; const v = tnHash(o.key) % 3, [a, n] = o.w, face = mjFace(a, v === 1 ? 'w' : 'l'), cry = ['哈哈哈', '嘖嘖嘖', '略略略'][v];
  return `<button type="button" class="tn tn${v}" data-a="tnskip" style="--t:${-t}ms;--d:${D}ms" aria-label="${esc(n)} ${o.h}，點一下跳過"><i class="tnray"></i>${Array.from({ length: 9 }, (_, i) => `<em class="tnha" style="--i:${i};left:${[6, 84, 18, 74, 2, 90, 2, 92, 10][i]}%;top:${[20, 24, 52, 58, 76, 42, 4, 8, 36][i]}%">${cry[i % 3]}</em>`).join('')}
  <span class="tnw"><span class="tnf">${face}${v === 0 ? TNSHADE : ''}</span>${v === 1 ? TNHAND : ''}</span><b class="tnh">${esc(o.h)}</b><span class="tnq"><b>${esc(n)}</b>${esc(tnText(a, o.k, o.n))}</span>
  <span class="tnl">${o.l.slice(0, 3).map(([b, m]) => `<span>${TNRAIN}${mjFace(b, 'c')}<small>${esc(m)}</small></span>`).join('')}</span><small class="tns">點一下跳過</small></button>`;
}
/* 動畫開始時的聲音：大笑、嗆一句、輸的人嘴硬；同一局只放一次 */
function tnCheer(o) { if (tnPlayed === o.key) return; tnPlayed = o.key; const L = o.l[0], q = [[o.w[0], 'ha', 0], [o.w[0], o.k, o.n]]; if (L) q.push([L[0], 'lose', o.n]); const go = () => { if (tnPlayed === o.key) { tnTalks(q, true); tnSting('win'); } }; if (o.boo) { tnHush(); tnFx(3 + tnHash(o.key) % 3); setTimeout(go, 750); } else go(); if (!tnCalm()) setTimeout(() => { if (tnPlayed === o.key) tnSting('lose'); }, tnLen(o) - 300); }
