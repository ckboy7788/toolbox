'use strict';
/* 棋藝館的電腦對手，在背景執行緒裡想，畫面才不會卡住。四種棋的演算法都是自己寫的：
   象棋、西洋棋＝alpha-beta 搜尋；五子棋＝棋型計分加連續衝四；圍棋＝蒙地卡羅樹搜尋（MCTS＋RAVE）。
   lv 1 到 4：入門、初級、中級、高級。 */
if (typeof importScripts === 'function') importScripts('board-rule.js' + location.search);
const aiNow = () => performance.now(), aiRi = n => Math.random() * n | 0;

/* ---------- 象棋、西洋棋 ---------- */
const TTB = 19, TTN = 1 << TTB, MATE = 30000;
let TT = null;
class AbAi {
  constructor(P) { this.P = P; if (!TT) TT = { k: new Int32Array(TTN), v: new Int16Array(TTN), m: new Int16Array(TTN), d: new Int8Array(TTN), f: new Uint8Array(TTN) }; TT.k.fill(0); TT.d.fill(-9); TT.m.fill(0); this.H = [new Int32Array(1 << 14), new Int32Array(1 << 14)]; this.kl = Array.from({ length: 80 }, () => [0, 0]); this.nd = 0; this.end = Infinity; this.stop = false; }
  ev() {
    const P = this.P, b = P.b; let s, ph = 0, x = 0, N = P.N;
    if (P.x) {
      let m = 0, adv = [0, 0], big = [0, 0]; for (let i = 0; i < 90; i++) { const p = b[i]; if (!p) continue; const a = p > 0 ? p : -p, c = p > 0 ? 0 : 1; if (a > 3 && a < 7) { m++; big[c] += a === 6 ? 2 : 1; } else if (a === 2 || a === 3) adv[c]++; if (a === 6 || a === 4) { /* 車馬的活動力 */ let n = 0; if (a === 6) { const R = CSX.R[i]; for (let d = 0; d < 4; d++) for (let k = 0, L = R[d]; k < L.length && !b[L[k]]; k++) n++; n *= 2; } else for (const h of CSX.H[i]) if (!b[h[1]]) n += 4; x += p > 0 ? n : -n; } }
      ph = m / 12; x += (big[1] * (adv[0] - 4) - big[0] * (adv[1] - 4)) * 6; /* 缺士象怕大子 */
      for (const c of [1, -1]) { const k = P.k[c > 0 ? 0 : 1], R = CSX.R[k][c > 0 ? 0 : 1]; let n = 0, cn = 0; for (let i = 0; i < R.length; i++) { const q = b[R[i]]; if (q === -5 * c) { if (!n) cn = 70; else if (n === 2) cn = 24; break; } if (q) n++; if (n > 2) break; } x -= c * cn * Math.min(1, ph * 1.3); }
      s = P.mg * ph + P.eg * (1 - ph) + x;
    } else {
      const wf = [0, 0, 0, 0, 0, 0, 0, 0], bf = [0, 0, 0, 0, 0, 0, 0, 0], W = [], B = []; let wb = 0, bb = 0, rest = [0, 0];
      for (let i = 0; i < 64; i++) { const p = b[i]; if (!p) continue; const a = p > 0 ? p : -p; if (a === 1) { if (p > 0) { wf[i & 7]++; W.push(i); } else { bf[i & 7]++; B.push(i); } } else if (a < 6) { ph += a === 5 ? 4 : a === 4 ? 2 : 1; rest[p > 0 ? 0 : 1] += a; if (a === 3) p > 0 ? wb++ : bb++; if (a > 2) { let n = 0; if (a !== 4) for (const L of CSC.B[i]) for (let k = 0; k < L.length && !b[L[k]]; k++) n++; if (a !== 3) for (const L of CSC.R[i]) for (let k = 0; k < L.length && !b[L[k]]; k++) n++; n *= a === 5 ? 1 : 3; x += p > 0 ? n : -n; } } }
      x += (wb > 1 ? 35 : 0) - (bb > 1 ? 35 : 0);
      for (let c = 0; c < 8; c++) { x -= (wf[c] > 1 ? 14 : 0) - (bf[c] > 1 ? 14 : 0); if (wf[c] && !(c && wf[c - 1]) && !(c < 7 && wf[c + 1])) x -= 12; if (bf[c] && !(c && bf[c - 1]) && !(c < 7 && bf[c + 1])) x += 12; }
      for (const i of W) if (!B.some(j => Math.abs((i & 7) - (j & 7)) < 2 && j < i - (i & 7))) x += [0, 90, 55, 32, 18, 10, 8, 0][i >> 3]; for (const i of B) if (!W.some(j => Math.abs((i & 7) - (j & 7)) < 2 && j > (i | 7))) x -= [0, 8, 10, 18, 32, 55, 90, 0][i >> 3];
      ph = Math.min(1, ph / 24); if (ph > .3) for (const c of [1, -1]) { const k = P.k[c > 0 ? 0 : 1], r = k >> 3, f = k & 7; if (f < 3 || f > 4) { let n = 0; for (let d = -1; d < 2; d++) { const g = f + d; if (g < 0 || g > 7) continue; const a = k + d - 8 * c, e = a - 8 * c; if (b[a] === c) n++; else if (e >= 0 && e < 64 && b[e] === c) n += .5; } x += c * n * 14 * ph; } else if (r !== (c > 0 ? 7 : 0)) x -= c * 20 * ph; }
      s = P.mg * ph + P.eg * (1 - ph) + x;
      /* 對方只剩王：把它趕到角落、自己的王靠過去 */
      const alone = c => !(c > 0 ? W : B).length && !rest[c > 0 ? 0 : 1]; for (const c of [1, -1]) if (alone(-c) && !alone(c)) { const k = P.k[c > 0 ? 1 : 0], o = P.k[c > 0 ? 0 : 1]; s += c * (20 * (Math.abs((k & 7) - 3.5) + Math.abs((k >> 3) - 3.5)) + 8 * (14 - Math.abs((k & 7) - (o & 7)) - Math.abs((k >> 3) - (o >> 3)))); }
      if (ph < .3 && !W.length && !B.length && Math.abs(rest[0] - rest[1]) < 4) s *= .3;
    }
    return Math.round(s * P.t) + 8;
  }
  ord(L, tm, ply) {
    const P = this.P, b = P.b, V = CSV[P.g], H = this.H[P.t > 0 ? 0 : 1], K = this.kl[ply] || [0, 0];
    const S = L.map(m => { const c = b[m & 127 & (P.x ? 127 : 63)], raw = m & 127; if (m === tm) return 1e9; if (!P.x && raw > 63) { const q = b[P.to(m)]; return raw < 67 ? 9e6 + (q ? V[Math.abs(q)] : 0) : -1e6; } if (c) return 5e6 + V[Math.abs(c)] * 16 - V[Math.abs(b[m >> 7])]; if (m === K[0]) return 4e6; if (m === K[1]) return 39e5; return H[m]; });
    /* 插入排序：清單短，而且大多半只用前幾個 */
    for (let i = 1; i < L.length; i++) { const s = S[i], m = L[i]; let j = i - 1; while (j >= 0 && S[j] < s) { S[j + 1] = S[j]; L[j + 1] = L[j]; j--; } S[j + 1] = s; L[j + 1] = m; } return L;
  }
  q(a, be, ply, n) {
    if ((++this.nd & 1023) === 0 && aiNow() > this.end) this.stop = true; if (this.stop) return 0; const P = this.P, s = this.ev(); if (s >= be) return s; if (s > a) a = s; if (n > 8) return s; let best = s;
    const b = P.b, V = CSV[P.g]; for (const m of this.ord(P.gen(true), 0, 79)) { const c = b[P.to(m)]; if (c && s + V[Math.abs(c)] + 160 < a && (P.x || (m & 127) < 64)) continue; const t = P.t; P.make(m); if (P.chk(t)) { P.undo(); continue; } const v = -this.q(-be, -a, ply + 1, n + 1); P.undo(); if (this.stop) return 0; if (v > best) { best = v; if (v > a) a = v; if (a >= be) break; } } return best;
  }
  s(d, a, be, ply, nul) {
    const P = this.P; if ((++this.nd & 1023) === 0 && aiNow() > this.end) this.stop = true; if (this.stop) return 0;
    const ck = P.chk(); if (P.st.length) P.st[P.st.length - 1].ck = ck ? 1 : 0;
    if (ply) { const r = P.hf > 3 ? P.rep() : 0; if (r.n > 1) { if (P.x && r.op !== r.me) return r.op ? MATE - 500 - ply : ply + 500 - MATE; return 0; } if (P.hf >= (P.x ? 120 : 100)) return 0; }
    if (ck && ply < 40) d++; if (d <= 0) return this.q(a, be, ply, 0);
    const i = P.lo & TTN - 1, hit = TT.k[i] === P.hi; let tm = 0; if (hit) { tm = TT.m[i] & 0xffff; if (ply && TT.d[i] >= d) { let v = TT.v[i]; if (v > MATE - 1000) v -= ply; else if (v < 1000 - MATE) v += ply; const f = TT.f[i]; if (f === 1 || (f === 2 && v >= be) || (f === 3 && v <= a)) return v; } }
    if (nul && !ck && d > 2 && be < MATE - 1000 && this.big()) { const e = P.ep; P.t = -P.t; P.xr(CSZT); if (!P.x && e >= 0) { P.xr(CSZE + (e & 7)); P.ep = -1; } const h = P.hf; P.hf = 0; P.st.push({ lo: 0, hi: 0, ck: 0 }); const v = -this.s(d - 3, -be, 1 - be, ply + 1, false); P.st.pop(); P.hf = h; P.t = -P.t; P.xr(CSZT); if (!P.x && e >= 0) { P.xr(CSZE + (e & 7)); P.ep = e; } if (this.stop) return 0; if (v >= be) return be; }
    const L = this.ord(P.gen(), tm, ply), t = P.t, a0 = a; let best = -MATE * 2, bm = 0, n = 0;
    for (const m of L) {
      const quiet = !P.b[P.to(m)] && (P.x || (m & 127) < 64); P.make(m); if (P.chk(t)) { P.undo(); continue; } n++; let v;
      if (n === 1) v = -this.s(d - 1, -be, -a, ply + 1, true); else { const r = n > 4 && d > 2 && quiet && !ck ? (n > 12 && d > 4 ? 2 : 1) : 0; v = -this.s(d - 1 - r, -a - 1, -a, ply + 1, true); if (v > a && (r || v < be)) v = -this.s(d - 1, -be, -a, ply + 1, true); }
      P.undo(); if (this.stop) return 0; if (v > best) { best = v; bm = m; } if (v > a) a = v;
      if (a >= be) { if (quiet) { const K = this.kl[ply]; if (K && K[0] !== m) { K[1] = K[0]; K[0] = m; } const H = this.H[t > 0 ? 0 : 1]; H[m] += d * d; if (H[m] > 1e6) for (let j = 0; j < H.length; j++) H[j] >>= 1; } break; }
    }
    if (!n) return P.x || ck ? ply - MATE : 0;
    if (TT.k[i] !== P.hi || TT.d[i] <= d || best > a0) { TT.k[i] = P.hi; TT.d[i] = d; TT.m[i] = bm; TT.f[i] = best >= be ? 2 : best > a0 ? 1 : 3; TT.v[i] = best > MATE - 1000 ? best + ply : best < 1000 - MATE ? best - ply : best; }
    return best;
  }
  big() { const P = this.P, b = P.b, t = P.t; for (let i = 0; i < P.N; i++) { const a = b[i] * t; if (P.x ? a > 3 && a < 7 : a > 1 && a < 6) return true; } return false; }
  /* 逐層加深；ns 是根節點的亂數，讓開局有變化、低等級會失誤 */
  go(maxD, ms, ns = 0) {
    const P = this.P, t0 = aiNow(); this.end = t0 + ms; let R = P.legal().map(m => ({ m, v: 0, n: ns ? Math.round((Math.random() + Math.random() - 1) * ns) : 0 })); if (!R.length) return null;
    for (let d = 1; d <= maxD; d++) {
      let a = -MATE * 2, done = [];
      for (const r of R) { P.make(r.m); let v; const lo = -a - 1; if (!done.length || ns) v = -this.s(d - 1, -MATE * 2, ns ? -(a - 2 * ns - 1) : -a, 1, true); else { v = -this.s(d - 1, lo, -a, 1, true); if (v > a) v = -this.s(d - 1, -MATE * 2, -a, 1, true); } P.undo(); if (this.stop) break; r.v = v + (Math.abs(v) > MATE - 1000 ? 0 : r.n); done.push(r); if (r.v > a) a = r.v; }
      if (this.stop) { if (done.length) { const b = done.reduce((x, y) => y.v > x.v ? y : x); R = [b, ...R.filter(r => r !== b)]; } break; }
      R.sort((x, y) => y.v - x.v); this.dep = d; if (R.length === 1 && ms < 1e5) break; if (Math.abs(R[0].v) > MATE - 100 && MATE - Math.abs(R[0].v) <= d) break; if (aiNow() - t0 > ms * .6) break;
    }
    return { m: R[0].m, v: R[0].v, d: this.dep };
  }
}
function aiBoard(G, lv) {
  const P = G.P, A = new AbAi(P), early = G.moves.length < 8;
  if (lv === 1) { const L = P.legal(); if (Math.random() < .2) { /* 隨便走，但有子可吃王會先看一下 */ return { m: L[aiRi(L.length)], v: 0 }; } return A.go(1, 300, 130); }
  if (lv === 2) return A.go(2, 600, early ? 50 : 40); if (lv === 3) return A.go(4, 1200, early ? 24 : 8); return A.go(30, 2600, early ? 10 : 0);
}

/* ---------- 五子棋 ---------- */
/* 一條線上以自己為中心左右各 4 格的棋型。編碼：每格 0 空、1 自己、2 擋住 */
const GT = { FIVE: 7, OF: 6, F: 5, OT: 4, T: 3, O2: 2, S2: 1 }, GSH = (() => {
  const T = new Int8Array(6561).fill(-1), P3 = [1, 3, 9, 27, 81, 243, 729, 2187];
  const f = code => {
    if (T[code] >= 0) return T[code]; const a = []; for (let i = 0, c = code; i < 8; i++, c = c / 3 | 0) a.push(c % 3); a.splice(4, 0, 1); let n = 1; for (let i = 5; i < 9 && a[i] === 1; i++) n++; for (let i = 3; i >= 0 && a[i] === 1; i--) n++; let r = 0;
    if (n >= 5) r = 7; else { let five = 0, b = 0; for (let i = 0; i < 9; i++) { if (i === 4 || a[i]) continue; const v = f(code + P3[i < 4 ? i : i - 1]); if (v === 7) five++; else if (v > b) b = v; } r = five > 1 ? 6 : five ? 5 : b === 6 ? 4 : b === 5 ? 3 : b === 4 ? 2 : b === 3 ? 1 : 0; }
    return T[code] = r;
  };
  for (let i = 0; i < 6561; i++) f(i); return T;
})();
const GW = [0, 3, 12, 14, 60, 70, 900, 9000], GD = [[0, 1], [1, 0], [1, 1], [1, -1]], GP3 = [1, 3, 9, 27, 81, 243, 729, 2187];
class GoAi5 {
  constructor(b, ban) { this.b = b; this.ban = ban; this.sh = [new Int8Array(900), new Int8Array(900)]; this.sc = [new Int32Array(225), new Int32Array(225)]; this.near = new Int8Array(225); this.nd = 0; this.end = Infinity; this.stop = false; for (let p = 0; p < 225; p++) { for (let d = 0; d < 4; d++) this.re(p, d); if (b[p]) this.nr(p, 1); } }
  nr(p, v) { const y = p / 15 | 0, x = p % 15; for (let a = Math.max(0, y - 2); a <= Math.min(14, y + 2); a++) for (let c = Math.max(0, x - 2); c <= Math.min(14, x + 2); c++) this.near[a * 15 + c] += v; }
  re(p, d) { const y = p / 15 | 0, x = p % 15, [a, e] = GD[d]; let u = 0, w = 0; for (let i = 0; i < 8; i++) { const k = i < 4 ? i - 4 : i - 3, yy = y + a * k, xx = x + e * k, q = yy < 0 || yy > 14 || xx < 0 || xx > 14 ? 9 : this.b[yy * 15 + xx]; if (q) { u += GP3[i] * (q === 1 ? 1 : 2); w += GP3[i] * (q === -1 ? 1 : 2); } } this.sh[0][p * 4 + d] = GSH[u]; this.sh[1][p * 4 + d] = GSH[w]; if (d === 3 || this.rdy) { this.sum(p, 0); this.sum(p, 1); } if (p === 224 && d === 3) this.rdy = true; }
  sum(p, c) { const S = this.sh[c]; let s = 0, f = 0, t = 0; for (let d = 0; d < 4; d++) { const v = S[p * 4 + d]; s += GW[v]; if (v === 5) f++; else if (v === 4) t++; } if (f > 1) s += 800; else if (f && t) s += 600; else if (t > 1) s += 260; this.sc[c][p] = s; }
  up(p) { const y = p / 15 | 0, x = p % 15; for (let d = 0; d < 4; d++) { const [a, e] = GD[d]; for (let k = -4; k <= 4; k++) { if (!k) continue; const yy = y + a * k, xx = x + e * k; if (yy >= 0 && yy < 15 && xx >= 0 && xx < 15) this.re(yy * 15 + xx, d); } } }
  put(p, c) { this.b[p] = c; this.nr(p, 1); this.up(p); } del(p) { this.b[p] = 0; this.nr(p, -1); this.up(p); }
  mx(p, c) { const S = this.sh[c], i = p * 4; return Math.max(S[i], S[i + 1], S[i + 2], S[i + 3]); }
  foul(p, t) { return this.ban && t > 0 && this.sc[0][p] >= 120 && !!csFoul(this.b, p); }
  /* 這一方有威脅的點：五、活四、四 */
  cand(t, w, full) {
    const c = t > 0 ? 0 : 1, o = 1 - c, b = this.b, me5 = [], op5 = [], me6 = [], op6 = [], A = [];
    for (let p = 0; p < 225; p++) { if (b[p] || !this.near[p]) continue; const m = this.mx(p, c), q = this.mx(p, o); if (m === 7 && !this.foul(p, t)) me5.push(p); if (q === 7) op5.push(p); if (m === 6) me6.push(p); if (q === 6) op6.push(p); A.push([this.sc[c][p] * 1.15 + this.sc[o][p], p, m]); }
    if (me5.length) return { L: me5.slice(0, 1), win: 1 }; if (op5.length) return { L: op5, forced: 1 }; A.sort((x, y) => y[0] - x[0]);
    if (me6.length && !this.ban) return { L: me6.slice(0, 2) }; let L = A; if (op6.length) { L = A.filter(x => x[2] >= 5 || this.sc[o][x[1]] >= 60); } return { L: L.slice(0, full ? 60 : w).map(x => x[1]) };
  }
  ev(t) { const a = this.sc[t > 0 ? 0 : 1], b = this.sc[t > 0 ? 1 : 0], B = this.b; let s = 0, m = 0, n = 0; for (let p = 0; p < 225; p++) if (!B[p] && this.near[p]) { const x = a[p], y = b[p]; s += Math.min(x, 200) - Math.min(y, 200) * .9; if (x > m) m = x; if (y > n) n = y; } if (m >= 900) s += 4000; else if (n >= 900) s -= 1500; else if (m >= 600) s += 1500; return Math.round(s + m * .5); }
  /* 只用衝四（對方一定要擋）算到底，找必勝 */
  vcf(t, d) {
    if (++this.nd > 6e4 || (this.nd & 255) === 0 && aiNow() > this.end) return 0; const c = t > 0 ? 0 : 1, o = 1 - c, b = this.b; let F = [], op5 = -1;
    for (let p = 0; p < 225; p++) { if (b[p] || !this.near[p]) continue; const m = this.mx(p, c); if (m === 7) { if (!this.foul(p, t)) return p + 1; } else if (m >= 5) F.push(p); if (this.mx(p, o) === 7) op5 = op5 < 0 ? p : -2; }
    if (d <= 0 || op5 === -2) return 0; if (op5 >= 0) F = F.filter(p => p === op5); F.sort((x, y) => this.sc[c][y] - this.sc[c][x]);
    for (const p of F) { if (this.foul(p, t)) continue; this.put(p, t); const D = []; for (let q = 0; q < 225 && D.length < 2; q++) if (!b[q] && this.near[q] && this.mx(q, c) === 7 && !(this.ban && t > 0 && csFoul(b, q))) D.push(q); let ok = false; if (D.length > 1) { let lose = false; for (let q = 0; q < 225; q++) if (!b[q] && this.near[q] && this.mx(q, o) === 7) { lose = true; break; } ok = !lose; } else if (D.length === 1) { if (this.foul(D[0], -t)) ok = true; else { this.put(D[0], -t); ok = this.vcf(t, d - 1) > 0; this.del(D[0]); } } this.del(p); if (ok) return p + 1; } return 0;
  }
  s(t, d, a, be, ply, w) {
    if ((++this.nd & 255) === 0 && aiNow() > this.end) this.stop = true; if (this.stop) return 0; const C = this.cand(t, w); if (C.win) return 20000 - ply; if (!C.L.length) return 0; if (d <= 0 && !(C.forced && ply < 16)) return this.ev(t); let best = -30000;
    for (const p of C.L) { if (this.foul(p, t)) continue; this.put(p, t); const v = -this.s(-t, d - 1, -be, -a, ply + 1, w); this.del(p); if (this.stop) return 0; if (v > best) { best = v; if (v > a) a = v; if (a >= be) break; } } return best === -30000 ? -19000 + ply : best;
  }
  go(t, maxD, ms, w, ns = 0) {
    const t0 = aiNow(); this.end = t0 + ms; const C = this.cand(t, w + 6); let R = C.L.filter(p => !this.foul(p, t)).map(p => ({ m: p, v: 0 })); if (!R.length) R = [...this.b.keys()].filter(p => !this.b[p] && !this.foul(p, t)).map(p => ({ m: p, v: 0 })); if (!R.length) return null; if (C.win || R.length === 1) return { m: R[0].m, v: C.win ? 20000 : 0 };
    if (maxD > 2) { this.nd = 0; const v = this.vcf(t, maxD > 4 ? 14 : 6); if (v) return { m: v - 1, v: 19990 }; } this.nd = 0;
    for (let d = 2; d <= maxD; d += maxD > 4 ? 1 : 2) { let a = -30000, n = 0; for (const r of R) { this.put(r.m, t); const v = -this.s(-t, d - 1, -30000, ns ? 30000 : -a, 1, w); this.del(r.m); if (this.stop) break; r.v = v + (ns ? (Math.random() - .5) * ns : 0); n++; if (v > a) a = v; } if (this.stop) { if (n) { const b = R.slice(0, n).reduce((x, y) => y.v > x.v ? y : x); R = [b, ...R.filter(r => r !== b)]; } break; } R.sort((x, y) => y.v - x.v); if (Math.abs(R[0].v) > 15000 || aiNow() - t0 > ms * .5) break; }
    return R[0];
  }
}
function aiFive(G, lv) {
  const b = G.P.b.slice(), t = G.P.t, n = G.moves.length; if (!n) return { m: 112 };
  if (n === 1 && lv > 1) { const p = G.moves[0], y = p / 15 | 0, x = p % 15, dy = y > 7 ? -1 : 1, dx = x > 7 ? -1 : 1; return { m: (y + (aiRi(2) ? dy : 0)) * 15 + x + dx }; }
  const A = new GoAi5(b, !!G.o.ban), c = t > 0 ? 0 : 1;
  if (lv <= 2) { const C = A.cand(t, 20, true), L = C.L.filter(p => !A.foul(p, t)); if (!L.length) return A.go(t, 2, 300, 8); if (C.win || (C.forced && (lv === 2 || Math.random() < .8))) return { m: L[0] };
    const S = L.map(p => [A.sc[c][p] * (lv === 1 ? .9 : 1.15) + A.sc[1 - c][p] * (lv === 1 ? .6 : 1) + Math.random() * (lv === 1 ? 90 : 20), p]).sort((x, y) => y[0] - x[0]); return { m: S[0][1] }; }
  return lv === 3 ? A.go(t, 4, 1200, 8, 12) : A.go(t, 10, 2600, 11);
}

/* ---------- 圍棋 ---------- */
/* 快速盤面：外圍加一圈邊；每塊棋記「假氣」的數量、總和、平方和，一眼看出是不是只剩一口氣 */
class GoB {
  constructor(n) { this.n = n; const W = this.W = n + 1, S = this.S = W * (n + 2) + 1; this.b = new Int8Array(S).fill(9); this.hd = new Int16Array(S); this.nx = new Int16Array(S); this.lc = new Int32Array(S); this.ls = new Int32Array(S); this.lq = new Float64Array(S); this.sz = new Int16Array(S); this.em = new Int16Array(n * n); this.ei = new Int16Array(S); this.en = 0; this.ko = -1; this.D = [1, -1, W, -W]; this.G = [W + 1, W - 1, -W + 1, -W - 1]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = this.at(y * n + x); this.b[p] = 0; this.ei[p] = this.en; this.em[this.en++] = p; } }
  at(i) { return ((i / this.n | 0) + 1) * this.W + i % this.n + 1; } un(p) { return ((p / this.W | 0) - 1) * this.n + p % this.W - 1; }
  cp(o) { this.b.set(o.b); this.hd.set(o.hd); this.nx.set(o.nx); this.lc.set(o.lc); this.ls.set(o.ls); this.lq.set(o.lq); this.sz.set(o.sz); this.em.set(o.em); this.ei.set(o.ei); this.en = o.en; this.ko = o.ko; return this; }
  atari(h) { return this.lc[h] * this.lq[h] === this.ls[h] * this.ls[h]; } lib(h) { return this.ls[h] / this.lc[h]; }
  /* 合法（劫只管立刻提回；較長的同形由主程式在根節點排除） */
  ok(p, c) { if (p === this.ko) return false; const b = this.b; for (const d of this.D) { const q = p + d, v = b[q]; if (!v) return true; if (v === 9) continue; const h = this.hd[q], a = this.atari(h); if (v === c ? !a : a) return true; } return false; }
  eye(p, c) { const b = this.b; for (const d of this.D) { const v = b[p + d]; if (v !== c && v !== 9) return false; } let bad = 0, edge = 0; for (const d of this.G) { const v = b[p + d]; if (v === 9) edge = 1; else if (v === -c) bad++; } return bad + edge < 2; }
  play(p, c) {
    const { b, hd, nx, lc, ls, lq, sz, em, ei, D } = this; b[p] = c; hd[p] = p; nx[p] = p; lc[p] = ls[p] = lq[p] = 0; sz[p] = 1; this.ko = -1; const last = em[--this.en], i = ei[p]; em[i] = last; ei[last] = i; let only = true, cap = 0, cs = -1;
    for (let k = 0; k < 4; k++) { const q = p + D[k], v = b[q]; if (!v) { lc[p]++; ls[p] += q; lq[p] += q * q; } else if (v !== 9) { const h = hd[q]; lc[h]--; ls[h] -= p; lq[h] -= p * p; if (v === c) only = false; } else continue; if (!v) only = false; }
    for (let k = 0; k < 4; k++) { const q = p + D[k], v = b[q]; if (v === c) { let h = hd[q], a = hd[p]; if (h === a) continue; if (sz[h] > sz[a]) { const x = h; h = a; a = x; } lc[a] += lc[h]; ls[a] += ls[h]; lq[a] += lq[h]; sz[a] += sz[h]; let s = h; do { hd[s] = a; s = nx[s]; } while (s !== h); const x = nx[a]; nx[a] = nx[h]; nx[h] = x; } else if (v === -c) { const h = hd[q]; if (!lc[h]) { let s = h; do { const e = nx[s]; b[s] = 0; ei[s] = this.en; em[this.en++] = s; cap++; cs = s; for (let j = 0; j < 4; j++) { const r = s + D[j], w = b[r]; if (w === c) { const g = hd[r]; lc[g]++; ls[g] += s; lq[g] += s * s; } } s = e; } while (s !== h); } } }
    if (only && cap === 1) this.ko = cs; return cap;
  }
}
class GoAi {
  constructor(G) {
    this.G = G; const n = this.n = G.n, B = this.R = new GoB(n); for (let i = 0; i < n * n; i++) if (G.P.b[i]) B.play(B.at(i), G.P.b[i]); B.ko = -1; this.T = new GoB(n); this.t = G.P.t; this.komi = G.komi; this.own = new Int32Array(B.S); this.po = 0; this.am = [new Int8Array(B.S), new Int8Array(B.S)]; this.sq = new Int16Array(n * n * 4);
    const z = G.last && !G.last.pass ? G.last.to : -1; this.last = z >= 0 ? B.at(z) : 0;
  }
  /* 隨機下到底，偏好：被叫吃先救、能提就提、上一手附近的好形。回傳黑棋是不是贏 */
  roll(B, c, last, L) {
    const { D } = B, E = B.G, n = this.n, lim = n * n * 2, am = this.am; let pass = 0;
    for (let k = 0; k < lim && pass < 2; k++) {
      let mv = 0;
      if (last) {
        /* 上一手的鄰居：對方剩一口氣就提；自己剩一口氣就逃（逃得掉才逃） */
        const h = B.hd[last]; if (B.b[last] === -c && B.atari(h)) { const q = B.lib(h); if (B.ok(q, c)) mv = q; }
        if (!mv) for (let j = 0; j < 4; j++) { const q = last + D[j]; if (B.b[q] === c && B.atari(B.hd[q])) { const e = B.lib(B.hd[q]); let f = 0; for (let i = 0; i < 4; i++) { const r = e + D[i], v = B.b[r]; if (!v) f++; else if (v === c && B.hd[r] !== B.hd[q] && !B.atari(B.hd[r])) f += 2; else if (v === -c && B.atari(B.hd[r])) f += 2; } if (f > 1 && B.ok(e, c)) { mv = e; break; } } }
        if (!mv && Math.random() < .75) { let m = 0; for (let j = 0; j < 8; j++) { const q = last + (j < 4 ? D[j] : E[j - 4]); if (!B.b[q] && this.pat(B, q, c) && B.ok(q, c) && !this.self(B, q, c) && aiRi(++m) === 0) mv = q; } }
      }
      if (!mv && B.en) { const s = aiRi(B.en); for (let i = 0; i < B.en; i++) { const q = B.em[(s + i) % B.en]; if (!B.eye(q, c) && B.ok(q, c) && !(i < 12 && this.self(B, q, c))) { mv = q; break; } } }
      if (mv) { B.play(mv, c); pass = 0; last = mv; if (L && k < 60) { const a = am[c > 0 ? 0 : 1]; if (!a[mv]) { a[mv] = 1; L.push(c > 0 ? mv : -mv); } } } else { pass++; last = 0; } c = -c;
    }
    let s = -this.komi; const b = B.b, O = this.own; for (let y = 1; y <= n; y++) for (let x = 1; x <= n; x++) { const p = y * B.W + x; let v = b[p]; if (!v) { let w = 0, l = 0; for (let j = 0; j < 4; j++) { const q = b[p + D[j]]; if (q === 1) w = 1; else if (q === -1) l = 1; } v = w - l; } s += v; O[p] += v; } this.po++; return s > 0;
  }
  /* 大塊送死 */
  self(B, p, c) { let l = 0, z = 1; for (let j = 0; j < 4; j++) { const q = p + B.D[j], v = B.b[q]; if (!v) l++; else if (v === c) { if (!B.atari(B.hd[q])) return false; z += B.sz[B.hd[q]]; } else if (v === -c && B.atari(B.hd[q])) return false; } return l < 2 && (z > 1 || l === 0) && l + 0 < 2; }
  /* 簡單的好形：靠斷、扳、切斷 */
  pat(B, p, c) { const b = B.b, D = B.D; let m = 0, o = 0, e = 0, w = 0; for (let j = 0; j < 4; j++) { const v = b[p + D[j]]; if (v === c) m++; else if (v === -c) o++; else if (v === 9) w++; else e++; } if (m + o === 0) return false; if (m && o && e) return true; if (m === 4 || o === 4) return false; if (o === 2 && !m) return true; if (w && (m || o) && e) return true; if (o === 1 && !m) { for (const g of B.G) if (b[p + g] === c) return true; } if (m === 2 && !o) { for (const g of B.G) if (b[p + g] === -c) return true; } return false; }
  prior(B, p, c, last) {
    let w = 5, v = 10; const n = this.n, b = B.b, D = B.D, y = p / B.W | 0, x = p % B.W, e = Math.min(y, x, n + 1 - y, n + 1 - x); let near = 0; for (let a = -2; a < 3 && !near; a++) for (let d = -2; d < 3; d++) { const q = p + a * B.W + d; if (q > 0 && q < B.S && x + d > 0 && x + d <= n && (b[q] === 1 || b[q] === -1)) { near = 1; break; } }
    if (e === 1 && !near) { v += 12; } else if (e === 2 && !near) { v += 8; } else if ((e === 3 || e === 4) && !near) { w += n > 9 ? 9 : 5; v += 9; }
    if (this.self(B, p, c)) v += 16; if (this.pat(B, p, c)) { w += 5; v += 6; }
    for (let j = 0; j < 4; j++) { const q = p + D[j], z = b[q]; if (z === 9 || !z) continue; const h = B.hd[q]; if (B.atari(h)) { const k = Math.min(B.sz[h], 5); w += z === -c ? 8 + k * 3 : 5 + k * 2; v += z === -c ? 8 + k * 3 : 6 + k * 2; } else if (z === -c && B.lc[h] < 5) { w += 1; v += 1; } }
    if (last) { const d = Math.abs((last / B.W | 0) - y) + Math.abs(last % B.W - x); if (d < 4) { w += 4 - d; v += 4 - d; } } return [w, v];
  }
  ex(N, B, c, last, bad) { const K = []; for (let i = 0; i < B.en; i++) { const p = B.em[i]; if (B.eye(p, c) || !B.ok(p, c) || (bad && bad.has(p))) continue; const [w, v] = this.prior(B, p, c, last); K.push({ p, w: 0, v: 0, aw: w, av: v, K: null }); } K.sort((x, y) => y.aw / y.av - x.aw / x.av); N.K = K; }
  go(ms, max) {
    const B = this.T, G = this.G, root = { p: 0, w: 0, v: 0, aw: 0, av: 0, K: null }, end = aiNow() + ms, bad = new Set(); G.P.b.forEach((v, i) => { if (!v) { const r = csGoTry(G.P.b, this.n, i, this.t); if (r.no || G.P.keys.has(r.b.join(''))) bad.add(this.R.at(i)); } }); this.ex(root, this.R, this.t, this.last, bad); this.root = root; if (!root.K.length) return root;
    for (let it = 0; it < max; it++) {
      if ((it & 7) === 0 && aiNow() > end) break; B.cp(this.R); let N = root, c = this.t, last = this.last; const path = [root], L = [], am = this.am;
      while (N.K && N.K.length) { let best = null, bs = -1; for (const k of N.K) { const be = k.av / (k.av + k.v + k.av * k.v / 900), q = (k.v ? k.w / k.v : 0), s = (1 - be) * q + be * k.aw / k.av; if (s > bs) { bs = s; best = k; } } N = best; B.play(N.p, c); const a = am[c > 0 ? 0 : 1]; if (!a[N.p]) { a[N.p] = 1; L.push(c > 0 ? N.p : -N.p); } last = N.p; c = -c; path.push(N); if (!N.K) break; }
      if (!N.K && N.v > 2) this.ex(N, B, c, last); const win = this.roll(B, c, last, L);
      let t = this.t; for (const x of path) { x.v++; if (x !== root ? win === (-t > 0) : 0) x.w++; if (x.K) { const a = am[t > 0 ? 0 : 1], g = win === (t > 0); for (const k of x.K) if (a[k.p]) { k.av++; if (g) k.aw++; } } t = -t; }
      for (const p of L) am[p > 0 ? 0 : 1][Math.abs(p)] = 0;
    }
    root.K.sort((x, y) => y.v - x.v); return root;
  }
  /* 只做隨機對局，看每個點最後是誰的，用來判斷死子 */
  est(n) { for (let i = 0; i < n; i++) this.roll(this.T.cp(this.R), i & 1 ? 1 : -1, 0, null); return Array.from({ length: this.n * this.n }, (_, i) => this.own[this.R.at(i)] / this.po); }
}
function aiDead(G) { const A = new GoAi(G), o = A.est(G.n === 19 ? 250 : 500), b = G.P.b, seen = new Set(), dead = []; for (let p = 0; p < b.length; p++) { if (!b[p] || seen.has(p)) continue; const g = csGroup(b, G.n, p).S; g.forEach(q => seen.add(q)); if (g.reduce((s, q) => s + o[q], 0) / g.length * b[p] < -.35) dead.push(...g); } return { dead, own: o }; }
/* 照目前的死活判斷，誰領先幾子（黑減白減貼目） */
const aiLead = G => { const { dead, own } = aiDead(G), a = csArea(G.P.b, G.n, dead); return { s: a.b - a.w - G.komi, dead, own, open: a.own.filter((v, i) => !v && !G.P.b[i]).length }; };
function aiGo(G, lv) {
  const n = G.n, t = G.P.t, N = n * n, pass = { m: N, wr: .5 };
  /* 對方停一手：自己已經贏了就也停 */
  if (G.last && G.last.pass && G.moves.length > n) { const e = aiLead(G); if (e.s * t > 0 || lv === 1) return { ...pass, wr: 1 }; }
  const A = new GoAi(G), it = [0, 120, n === 9 ? 900 : 600, n === 9 ? 6000 : 4000, 2e5][lv], r = A.go(lv === 4 ? (n === 9 ? 3200 : n === 13 ? 4500 : 5500) : 2500, it), K = r.K; if (!K.length) return pass;
  let b = K[0]; if (lv === 1 && Math.random() < .3 && G.moves.length > 4) b = K[aiRi(Math.min(8, K.length))]; const wr = K[0].v ? K[0].w / K[0].v : .5;
  /* 盤面都定了就停：每一點歸誰都很確定 */
  if (G.moves.length > n * 2) { const o = Array.from({ length: N }, (_, i) => A.own[A.R.at(i)] / A.po), un = o.filter(v => Math.abs(v) < .7).length, i = A.R.un(b.p); if ((un < 2 && Math.abs(o[i]) > .8) || wr < .02) { const e = aiLead(G); if (e.s * t > 0 || un < 2) return { ...pass, wr }; } }
  return { m: A.R.un(b.p), wr, it: r.v, res: lv > 1 && wr < .04 && G.moves.length > N * .45 };
}

const aiMove = (G, lv) => G.g === 'gomoku' ? aiFive(G, lv) : G.g === 'go' ? aiGo(G, lv) : aiBoard(G, lv);
if (typeof importScripts === 'function') onmessage = e => {
  const d = e.data, G = csNew(d.g, d.o, csUnpack(d.m)); let r; if (d.k === 'dead') r = { dead: aiDead(G).dead }; else r = aiMove(G, d.lv); postMessage({ id: d.id, ...r });
};
