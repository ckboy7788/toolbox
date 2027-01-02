'use strict';
/* 棋藝館的規則：五子棋、圍棋、象棋、西洋棋。不碰畫面，主畫面、電腦對手（board-ai.js 的背景執行緒）和 node 測試共用。
   顏色：先手是 1（黑子、紅棋、白西洋棋），後手是 -1。每一步是一個整數：
   五子棋、圍棋＝交叉點編號，圍棋的 n² 是「停一手」、n²+1 是「數地時決定繼續下」；
   象棋、西洋棋＝起點×128＋終點，西洋棋升變的終點寫 64＋種類×3＋方向（種類 0 后 1 車 2 象 3 馬；方向 0 左前 1 正前 2 右前）。 */
const CSG = {
  gomoku: { n: '五子棋', w: 15, h: 15, side: ['黑', '白'], d: '先連成五顆就贏' },
  go: { n: '圍棋', w: 9, h: 9, side: ['黑', '白'], d: '圍地、提子，比誰佔得多' },
  xiangqi: { n: '象棋', w: 9, h: 10, side: ['紅', '黑'], d: '楚河漢界，捉住對方的將帥' },
  chess: { n: '西洋棋', w: 8, h: 8, side: ['白', '黑'], d: '六種棋子，將死國王' }
};
const csSz = (g, o) => g === 'go' ? ([9, 13, 19].includes(o && o.sz) ? o.sz : 9) : 15;
const csPack = L => L.map(m => String.fromCharCode(0x4e00 + m)).join(''), csUnpack = s => [...s].map(c => c.charCodeAt(0) - 0x4e00);

/* ---------- 亂數表（認出同樣的盤面） ---------- */
const csRnd = (() => { let s = 20270102; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s | 0; }; })();
const CSZ = Array.from({ length: 2 }, () => Int32Array.from({ length: 16 * 91 + 64 }, csRnd));
const CSZT = 16 * 91, CSZC = CSZT + 1, CSZE = CSZC + 16;

/* ---------- 西洋棋、象棋共用的盤面：走一步、退一步 ---------- */
/* 子的分數表：[開局, 殘局]，以先手的角度存；ai 也用 */
const CSV = {
  chess: [0, 100, 320, 335, 500, 950, 0], xiangqi: [0, 80, 180, 190, 420, 450, 940, 0]
};
const CSPST = (() => {
  const mk = (N, sq, f) => { const T = [new Int16Array(16 * sq), new Int16Array(16 * sq)]; for (let p = 1; p <= N; p++) for (let s = 0; s < sq; s++) for (const c of [1, -1]) { const v = f(p, c > 0 ? s : -1, c > 0 ? 0 : 1, s); T[0][(p * c + 8) * sq + s] = c * v[0]; T[1][(p * c + 8) * sq + s] = c * v[1]; } return T; };
  const chess = mk(6, 64, (p, a, b, s) => {
    const r = b ? s >> 3 : 7 - (s >> 3), c = s & 7, cd = Math.abs(c - 3.5), ce = 7 - cd - Math.abs(r - 3.5), v = CSV.chess[p];
    /* r＝往前走了幾列，ce＝離中心多近 */
    if (p === 1) return [v + (cd < 1 ? [0, -14, 6, 24, 30, 36, 50, 0][r] : cd < 2 ? [0, 0, 4, 10, 14, 24, 45, 0][r] : [0, 4, 2, 2, 6, 18, 42, 0][r]), v + [0, 0, 4, 12, 28, 55, 90, 0][r]];
    if (p === 2) return [v + ce * 9 - 38 - (r === 0 ? 8 : 0), v + ce * 7 - 30];
    if (p === 3) return [v + ce * 5 - 20 - (r === 0 ? 10 : 0) + (r === 1 && (c === 1 || c === 6) ? 12 : 0), v + ce * 4 - 15];
    if (p === 4) return [v + (r === 6 ? 18 : 0) + (r === 0 && cd < 1 ? 8 : 0), v + (r === 6 ? 14 : 0)];
    if (p === 5) return [v + ce * 2 - 8, v + ce * 6 - 20];
    return [(r === 0 ? (c === 6 || c === 2 ? 34 : c === 1 || c === 7 ? 24 : c === 4 ? 4 : -4) : -18 * r - 6), ce * 11 - 40];
  });
  const xq = mk(7, 90, (p, a, b, s) => {
    const r = b ? (s / 9 | 0) : 9 - (s / 9 | 0), c = s % 9, cd = Math.abs(c - 4), v = CSV.xiangqi[p]; let x = v;
    if (p === 1) x += r < 5 ? (r === 4 ? 8 : 0) + (cd === 0 ? 8 : 0) : r === 9 ? 15 : 50 + (4 - cd) * 12 + (r >= 7 && cd < 2 ? 30 : 0) + (r - 5) * 6;
    if (p === 2) x += r === 1 ? 6 : 0;
    if (p === 3) x += cd === 0 ? 8 : 0;
    if (p === 4) x += (r >= 4 ? 22 : 0) + (4 - cd) * 4 + (r >= 6 && r < 9 ? 20 : 0) - (r === 0 ? 24 : 0) - (c === 0 || c === 8 ? 14 : 0) - (r === 1 && cd === 0 ? 40 : 0);
    if (p === 5) x += (cd === 0 ? 24 : 0) + (r === 9 ? 14 : 0) + (r === 2 && cd > 0 ? 4 : 0);
    if (p === 6) x += (r === 0 ? -10 : 0) + (cd <= 1 ? 12 : 0) + (r >= 5 ? 14 : 0) + (r === 8 ? 10 : 0);
    if (p === 7) x += r === 0 ? (cd === 0 ? 12 : 2) : -18 * r;
    return [x, p === 1 && r >= 5 ? x + 25 : p === 5 ? x - 40 : p === 4 ? x + 30 : x];
  });
  return { chess, xiangqi: xq };
})();
/* 走法表 */
const csRay = (w, h, s, D) => { const r = s / w | 0, c = s % w; return D.map(([a, b]) => { const L = []; for (let y = r + a, x = c + b; y >= 0 && y < h && x >= 0 && x < w; y += a, x += b) L.push(y * w + x); return L; }); };
const csJmp = (w, h, s, D) => { const r = s / w | 0, c = s % w, L = []; for (const [a, b] of D) { const y = r + a, x = c + b; if (y >= 0 && y < h && x >= 0 && x < w) L.push(y * w + x); } return L; };
const CSOR = [[-1, 0], [1, 0], [0, -1], [0, 1]], CSDI = [[-1, -1], [-1, 1], [1, -1], [1, 1]], CSKN = [[-2, -1], [-2, 1], [2, -1], [2, 1], [-1, -2], [1, -2], [-1, 2], [1, 2]];
const CSC = { R: [], B: [], N: [], K: [] }, CSX = { R: [], H: [], HR: [], A: [], E: [], K: [] };
for (let s = 0; s < 64; s++) { CSC.R.push(csRay(8, 8, s, CSOR)); CSC.B.push(csRay(8, 8, s, CSDI)); CSC.N.push(csJmp(8, 8, s, CSKN)); CSC.K.push(csJmp(8, 8, s, [...CSOR, ...CSDI])); }
for (let s = 0; s < 90; s++) {
  const r = s / 9 | 0, pal = q => { const y = q / 9 | 0, x = q % 9; return x > 2 && x < 6 && (y < 3 || y > 6); }, half = q => (q / 9 | 0) < 5 === r < 5;
  CSX.R.push(csRay(9, 10, s, CSOR)); CSX.HR.push([]);
  CSX.H.push(csJmp(9, 10, s, CSKN).map(t => { const dr = (t / 9 | 0) - r, dc = t % 9 - s % 9; return [t, Math.abs(dr) === 2 ? s + dr / 2 * 9 : s + dc / 2]; }));
  CSX.A.push(csJmp(9, 10, s, CSDI).filter(pal)); CSX.K.push(csJmp(9, 10, s, CSOR).filter(pal));
  CSX.E.push(csJmp(9, 10, s, CSDI.map(([a, b]) => [a * 2, b * 2])).filter(half).map(t => [t, (t + s) / 2]));
}
for (let s = 0; s < 90; s++) for (const [t, leg] of CSX.H[s]) CSX.HR[t].push([s, leg]);

class CsPos {
  constructor(g) {
    this.g = g; this.x = g === 'xiangqi'; this.N = this.x ? 90 : 64; this.K = this.x ? 7 : 6; this.b = new Int8Array(this.N); this.t = 1; this.cz = 0; this.ep = -1; this.hf = 0; this.k = [0, 0]; this.lo = this.hi = 0; this.mg = this.eg = 0; this.st = []; this.T = CSPST[g];
  }
  put(s, p) { const i = (p + 8) * this.N + s, z = (p + 8) * 91 + s; this.b[s] = p; this.mg += this.T[0][i]; this.eg += this.T[1][i]; this.lo ^= CSZ[0][z]; this.hi ^= CSZ[1][z]; if (p === this.K) this.k[0] = s; else if (p === -this.K) this.k[1] = s; }
  del(s) { const p = this.b[s], i = (p + 8) * this.N + s, z = (p + 8) * 91 + s; this.b[s] = 0; this.mg -= this.T[0][i]; this.eg -= this.T[1][i]; this.lo ^= CSZ[0][z]; this.hi ^= CSZ[1][z]; return p; }
  xr(i) { this.lo ^= CSZ[0][i]; this.hi ^= CSZ[1][i]; }
  static start(g) {
    const P = new CsPos(g); if (P.x) { [6, 4, 3, 2, 7, 2, 3, 4, 6].forEach((p, c) => { P.put(c, -p); P.put(81 + c, p); }); for (const c of [1, 7]) { P.put(18 + c, -5); P.put(63 + c, 5); } for (const c of [0, 2, 4, 6, 8]) { P.put(27 + c, -1); P.put(54 + c, 1); } }
    else { [4, 2, 3, 5, 6, 3, 2, 4].forEach((p, c) => { P.put(c, -p); P.put(8 + c, -1); P.put(48 + c, 1); P.put(56 + c, p); }); P.cz = 15; P.xr(CSZC + 15); } return P;
  }
  /* 測試和出題用：FEN */
  static fen(g, f) {
    const P = new CsPos(g), [a, t, c = '-', e = '-', h = '0'] = f.split(' '), L = P.x ? { p: 1, a: 2, b: 3, e: 3, n: 4, h: 4, c: 5, r: 6, k: 7 } : { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 }, w = P.x ? 9 : 8;
    a.split('/').forEach((row, r) => { let x = 0; for (const ch of row) { if (/\d/.test(ch)) { x += +ch; continue; } const l = ch.toLowerCase(); P.put(r * w + x++, l === ch ? -L[l] : L[l]); } });
    if (t === 'b') { P.t = -1; P.xr(CSZT); } if (!P.x) { P.cz = [...'KQkq'].reduce((v, q, i) => v | (c.includes(q) ? 1 << i : 0), 0); P.xr(CSZC + P.cz); if (e !== '-') { P.ep = (8 - e[1]) * 8 + e.charCodeAt(0) - 97; P.xr(CSZE + (P.ep & 7)); } } P.hf = +h || 0; return P;
  }
  to(m) { const f = m >> 7, t = m & 127; return !this.x && t > 63 ? f - 8 * Math.sign(this.b[f] || this.t) + (t - 64) % 3 - 1 : t; }
  make(m) {
    const b = this.b, f = m >> 7, raw = m & 127, t = this.t, pro = !this.x && raw > 63, to = pro ? f - 8 * t + (raw - 64) % 3 - 1 : raw, u = { m, c: 0, cz: this.cz, ep: this.ep, hf: this.hf, lo: this.lo, hi: this.hi, ck: 0 }; this.st.push(u);
    const p = b[f]; this.hf++; if (b[to]) { u.c = this.del(to); this.hf = 0; }
    this.del(f); this.put(to, pro ? t * [5, 4, 3, 2][(raw - 64) / 3 | 0] : p);
    if (!this.x) {
      if (this.ep >= 0) { this.xr(CSZE + (this.ep & 7)); if (p === t && to === this.ep && !u.c) u.c = this.del(to + 8 * t) + 20; this.ep = -1; }
      if (p === t) { this.hf = 0; if (to - f === -16 * t) { const e = f - 8 * t, c = to & 7; if ((c && b[to - 1] === -t) || (c < 7 && b[to + 1] === -t)) { this.ep = e; this.xr(CSZE + (e & 7)); } } }
      if (p === 6 * t && Math.abs(to - f) === 2) { const s = to > f; this.put(s ? to - 1 : to + 1, this.del(s ? to + 1 : to - 2)); }
      if (this.cz) { const z = this.cz & ~(CsPos.cr[f] | CsPos.cr[to]); if (z !== this.cz) { this.xr(CSZC + this.cz); this.xr(CSZC + z); this.cz = z; } }
    }
    this.t = -t; this.xr(CSZT);
  }
  undo() {
    const u = this.st.pop(), t = this.t = -this.t, m = u.m, f = m >> 7, raw = m & 127, pro = !this.x && raw > 63, to = pro ? f - 8 * t + (raw - 64) % 3 - 1 : raw, p = this.del(to); this.put(f, pro ? t : p);
    if (u.c > 10) this.put(to + 8 * t, u.c - 20); else if (u.c) this.put(to, u.c);
    if (!this.x && p === 6 * t && Math.abs(to - f) === 2) { const s = to > f; this.put(s ? to + 1 : to - 2, this.del(s ? to - 1 : to + 1)); }
    this.cz = u.cz; this.ep = u.ep; this.hf = u.hf; this.lo = u.lo; this.hi = u.hi;
  }
  /* by 這一方打不打得到 s */
  hit(s, by) {
    const b = this.b;
    if (this.x) {
      for (const [h, leg] of CSX.HR[s]) if (b[h] === 4 * by && !b[leg]) return true;
      const R = CSX.R[s]; for (let d = 0; d < 4; d++) { let n = 0; const L = R[d]; for (let i = 0; i < L.length; i++) { const q = b[L[i]]; if (!q) continue; if (!n) { if (q === 6 * by || (q === 7 * by && d < 2)) return true; if (i === 0 && q === by && (d > 1 ? (s / 9 | 0) < 5 === by > 0 : d === (by > 0 ? 1 : 0))) return true; n = 1; } else { if (q === 5 * by) return true; break; } } } return false;
    }
    for (const q of CSC.N[s]) if (b[q] === 2 * by) return true; for (const q of CSC.K[s]) if (b[q] === 6 * by) return true;
    const c = s & 7, r = s + 8 * by; if (r >= 0 && r < 64 && ((c && b[r - 1] === by) || (c < 7 && b[r + 1] === by))) return true;
    for (let d = 0; d < 4; d++) { let L = CSC.R[s][d]; for (let i = 0; i < L.length; i++) { const q = b[L[i]]; if (q) { if (q === 4 * by || q === 5 * by) return true; break; } } L = CSC.B[s][d]; for (let i = 0; i < L.length; i++) { const q = b[L[i]]; if (q) { if (q === 3 * by || q === 5 * by) return true; break; } } }
    return false;
  }
  chk(c = this.t) { return this.hit(this.k[c > 0 ? 0 : 1], -c); }
  /* 走得動的步（還沒排除自己被將軍的）；cap＝只要吃子和升后 */
  gen(cap) {
    const b = this.b, t = this.t, O = [], N = this.N, x = this.x;
    for (let s = 0; s < N; s++) {
      const p = b[s] * t; if (p <= 0) continue; const f = s << 7, go = q => { const c = b[q] * t; if (c < 0 || (!c && !cap)) O.push(f | q); };
      if (x) {
        if (p === 6) { for (const L of CSX.R[s]) for (let i = 0; i < L.length; i++) { const q = L[i], c = b[q] * t; if (!c) { if (!cap) O.push(f | q); continue; } if (c < 0) O.push(f | q); break; } }
        else if (p === 5) { for (const L of CSX.R[s]) { let n = 0; for (let i = 0; i < L.length; i++) { const q = L[i], c = b[q] * t; if (!n) { if (!c) { if (!cap) O.push(f | q); } else n = 1; } else if (c) { if (c < 0) O.push(f | q); break; } } } }
        else if (p === 4) { for (const [q, leg] of CSX.H[s]) if (!b[leg]) go(q); } else if (p === 3) { for (const [q, e] of CSX.E[s]) if (!b[e]) go(q); } else if (p === 2) { for (const q of CSX.A[s]) go(q); } else if (p === 7) { for (const q of CSX.K[s]) go(q); }
        else { const r = s / 9 | 0, c = s % 9; if (t > 0 ? r > 0 : r < 9) go(s - 9 * t); if (t > 0 ? r < 5 : r > 4) { if (c) go(s - 1); if (c < 8) go(s + 1); } }
      } else if (p === 1) {
        const a = s - 8 * t, c = s & 7, last = a < 8 || a > 55; for (const d of [0, -1, 1]) { const q = a + d; if (!d ? b[a] : (c + d < 0 || c + d > 7 || (b[q] * t >= 0 && !(q === this.ep && this.ep >= 0)))) continue; if (last) { for (let k = 0; k < (cap ? 1 : 4); k++) O.push(f | 64 + k * 3 + d + 1); } else if (d || !cap) O.push(f | q); }
        if (!cap && !last && !b[a] && (t > 0 ? s > 47 : s < 16) && !b[a - 8 * t]) O.push(f | a - 8 * t);
      } else if (p === 2) { for (const q of CSC.N[s]) go(q); } else if (p === 6) {
        for (const q of CSC.K[s]) go(q); const z = t > 0 ? this.cz & 3 : this.cz >> 2;
        if (!cap && z && !this.hit(s, -t)) { if (z & 1 && !b[s + 1] && !b[s + 2] && !this.hit(s + 1, -t)) O.push(f | s + 2); if (z & 2 && !b[s - 1] && !b[s - 2] && !b[s - 3] && !this.hit(s - 1, -t)) O.push(f | s - 2); }
      } else {
        for (let k = p === 3 ? 1 : 0; k < (p === 4 ? 1 : 2); k++) for (const L of (k ? CSC.B : CSC.R)[s]) for (let i = 0; i < L.length; i++) { const q = L[i], c = b[q] * t; if (!c) { if (!cap) O.push(f | q); continue; } if (c < 0) O.push(f | q); break; }
      }
    }
    return O;
  }
  legal() { const t = this.t; return this.gen().filter(m => { this.make(m); const ok = !this.chk(t); this.undo(); return ok; }); }
  /* 走一步並記下有沒有將軍（判長將用） */
  push(m) { this.make(m); this.st[this.st.length - 1].ck = this.chk() ? 1 : 0; }
  /* 目前盤面在最近這段（沒吃子）裡出現過幾次；還有從上次出現到現在，兩邊是不是步步將軍 */
  rep() { const S = this.st; let n = 1, a = 1, b = 1, me = 0, op = 0; for (let i = S.length - 1, k = 0; i >= 0 && k < this.hf; i--, k++) { if (n === 1) { if (k & 1) b &= S[i].ck; else a &= S[i].ck; } if (k & 1 && S[i].lo === this.lo && S[i].hi === this.hi) { if (n === 1) { op = a; me = b; } n++; } } return { n, op, me }; } /* op＝剛走的那一方，me＝輪到走的這一方 */
}
CsPos.cr = (() => { const a = new Uint8Array(64); a[60] = 3; a[63] = 1; a[56] = 2; a[4] = 12; a[7] = 4; a[0] = 8; return a; })();

/* ---------- 五子棋 ---------- */
const CSL4 = [[0, 1], [1, 0], [1, 1], [1, -1]];
const csAt = (b, y, x) => y < 0 || y > 14 || x < 0 || x > 14 ? 9 : b[y * 15 + x];
const csRun = (b, p, d, c) => { const y = p / 15 | 0, x = p % 15, [a, e] = CSL4[d], L = [p]; for (const s of [1, -1]) for (let k = 1; csAt(b, y + a * k * s, x + e * k * s) === c; k++) L.push((y + a * k * s) * 15 + x + e * k * s); return L; };
/* 禁手（只管黑棋）：回傳 '' 或原因。剛好連五優先，不算禁手。b 的 p 還是空的 */
function csFoul(b, p, deep = 0) {
  b[p] = 1; let r = ''; const R = [0, 1, 2, 3].map(d => csRun(b, p, d, 1).length);
  if (!R.includes(5)) {
    if (R.some(n => n > 5)) r = '長連'; else {
      let four = 0, three = 0; const y = p / 15 | 0, x = p % 15;
      for (let d = 0; d < 4; d++) {
        /* 這條線上，再下一顆就剛好連五的點。「四」的棋子組合不同才分開算：活四的兩個點算同一個四 */
        const [a, e] = CSL4[d], F = new Set(), cell = k => csAt(b, y + a * k, x + e * k), at = k => (y + a * k) * 15 + x + e * k;
        for (let k = -4; k <= 4; k++) { if (cell(k)) continue; b[at(k)] = 1; const L = csRun(b, at(k), d, 1); b[at(k)] = 0; if (L.length === 5 && L.includes(p)) F.add(L.filter(q => q !== at(k)).sort((m, n) => m - n).join()); }
        if (F.size) { four += F.size; continue; }
        /* 活三：再下一顆能變成活四（兩頭都能連五），而且那一顆自己不是禁手 */
        let open = false; for (let k = -3; k <= 3 && !open; k++) {
          if (cell(k)) continue; const q = at(k); b[q] = 1; const L = csRun(b, q, d, 1); let ok = false;
          if (L.length === 4 && L.includes(p)) { const s = L.map(v => (v / 15 | 0) * (a ? 1 : 0) + (a ? 0 : v % 15)).sort((m, n) => m - n), base = a ? y : x, lo = s[0] - base, hi = s[3] - base; ok = [lo - 1, hi + 1].every(j => { if (cell(j)) return false; b[at(j)] = 1; const n = csRun(b, at(j), d, 1).length; b[at(j)] = 0; return n === 5; }); }
          b[q] = 0; if (ok && (deep > 3 || !csFoul(b, q, deep + 1))) open = true;
        }
        if (open) three++;
      }
      if (four > 1) r = '四四'; else if (three > 1) r = '三三';
    }
  }
  b[p] = 0; return r;
}

/* ---------- 圍棋 ---------- */
const csNb = {}; const csNbs = n => csNb[n] || (csNb[n] = Array.from({ length: n * n }, (_, p) => { const y = p / n | 0, x = p % n, L = []; if (y) L.push(p - n); if (y < n - 1) L.push(p + n); if (x) L.push(p - 1); if (x < n - 1) L.push(p + 1); return L; }));
function csGroup(b, n, p) { const c = b[p], N = csNbs(n), S = [p], in_ = new Uint8Array(n * n), lib = []; in_[p] = 1; for (let i = 0; i < S.length; i++) for (const q of N[S[i]]) if (!in_[q]) { if (b[q] === c) { in_[q] = 1; S.push(q); } else if (!b[q]) { in_[q] = 1; lib.push(q); } } return { S, lib }; }
/* 試著下一手：回傳新盤面與提掉的子，不合法回傳原因 */
function csGoTry(b, n, p, c) {
  if (b[p]) return { no: '這裡已經有棋子了' }; const a = b.slice(); a[p] = c; const cap = [];
  for (const q of csNbs(n)[p]) if (a[q] === -c) { const g = csGroup(a, n, q); if (!g.lib.length) { for (const s of g.S) a[s] = 0; cap.push(...g.S); } }
  if (!cap.length && !csGroup(a, n, p).lib.length) return { no: '這裡沒有氣，不能下' }; return { b: a, cap };
}
/* 數子：活子＋圍住的空點。dead 是要拿掉的死子 */
function csArea(b, n, dead = []) {
  const a = b.slice(); dead.forEach(p => { a[p] = 0; }); const own = Array.from(a), N = csNbs(n), seen = new Uint8Array(n * n);
  for (let p = 0; p < n * n; p++) { if (a[p] || seen[p]) continue; const S = [p]; let e = 0; seen[p] = 1; for (let i = 0; i < S.length; i++) for (const q of N[S[i]]) { if (a[q]) e |= a[q] > 0 ? 1 : 2; else if (!seen[q]) { seen[q] = 1; S.push(q); } } S.forEach(q => { own[q] = e === 1 ? 1 : e === 2 ? -1 : 0; }); }
  return { own, b: own.filter(v => v > 0).length, w: own.filter(v => v < 0).length };
}
const csStarPts = n => { const a = n === 9 ? [2, 4, 6] : n === 13 ? [3, 6, 9] : n === 15 ? [3, 7, 11] : [3, 9, 15]; return a.flatMap((y, i) => a.map((x, j) => (n === 19 || (i === 1) === (j === 1)) ? y * n + x : -1)).filter(p => p >= 0); };

/* ---------- 一盤棋：開局、走一步、輸贏 ---------- */
function csNew(g, o = {}, moves = []) {
  const G = { g, o: { ...o }, moves: [], over: null, last: null, cnt: false, why: '' };
  if (g === 'xiangqi' || g === 'chess') G.P = CsPos.start(g);
  else { const n = csSz(g, o); G.n = n; G.P = { b: new Int8Array(n * n), t: 1, cap: [0, 0], pas: 0, keys: new Set() }; if (g === 'go') { G.komi = +o.komi >= 0 && o.komi !== undefined ? +o.komi : 7.5; G.P.keys.add(G.P.b.join('')); } }
  for (const m of moves) if (!csPlay(G, m)) { G.bad = true; break; } return G;
}
const csTurn = G => G.P.t;
/* 走得通就做並回傳 true；走不通時原因放在 G.why */
function csPlay(G, m) {
  G.why = ''; if (G.over || !Number.isInteger(m) || m < 0) return false; const P = G.P, t = P.t;
  if (G.g === 'gomoku') {
    if (m >= 225) return false; if (P.b[m]) { G.why = '這裡已經有棋子了'; return false; } if (G.o.ban && t > 0) { const f = csFoul(P.b, m); if (f) { G.why = `${f}禁手，黑棋不能下這裡`; return false; } }
    P.b[m] = t; G.last = { m, to: m, cap: [] }; G.moves.push(m); const L = [0, 1, 2, 3].map(d => csRun(P.b, m, d, t)).filter(l => l.length >= 5); if (L.length) G.over = { w: t, why: '連成五子', line: [...new Set(L.flat())] }; else if (G.moves.length === 225) G.over = { w: 0, why: '棋盤下滿了' }; P.t = -t; return true;
  }
  if (G.g === 'go') {
    const n = G.n; if (m === n * n + 1) { if (!G.cnt) return false; G.cnt = false; P.pas = 0; G.moves.push(m); G.last = null; return true; } if (G.cnt) return false;
    if (m === n * n) { P.pas++; P.t = -t; G.moves.push(m); G.last = { m, to: -1, cap: [], pass: true }; if (P.pas >= 2) G.cnt = true; return true; } if (m > n * n) return false;
    const r = csGoTry(P.b, n, m, t); if (r.no) { G.why = r.no; return false; } const k = r.b.join(''); if (P.keys.has(k)) { G.why = r.cap.length === 1 ? '打劫：要先在別的地方下一手，才能提回來' : '這一手會讓盤面和之前一模一樣，不能下'; return false; }
    P.b = r.b; P.keys.add(k); P.pas = 0; P.cap[t > 0 ? 0 : 1] += r.cap.length; P.t = -t; G.moves.push(m); G.last = { m, to: m, cap: r.cap }; return true;
  }
  if (!P.legal().includes(m)) return false; const f = m >> 7, to = P.to(m), pc = P.b[f]; P.push(m); const u = P.st[P.st.length - 1]; G.moves.push(m); G.last = { m, f, to, p: pc, cap: u.c ? [u.c > 10 ? to + 8 * t : to] : [], c: u.c > 10 ? u.c - 20 : u.c, ck: !!u.ck };
  const no = !P.legal().length, r = P.rep();
  if (no) G.over = u.ck ? { w: t, why: G.g === 'chess' ? '將死（Checkmate）' : '將死' } : G.g === 'chess' ? { w: 0, why: '逼和：沒有被將軍，但沒有棋可以走' } : { w: t, why: '困斃：對方沒有棋可以走' };
  else if (G.g === 'chess') { if (csThin(P)) G.over = { w: 0, why: '雙方剩下的棋子都無法將死對方' }; else if (r.n >= 3) G.over = { w: 0, why: '同樣的盤面出現三次' }; else if (P.hf >= 100) G.over = { w: 0, why: '連續 50 回合沒有吃子也沒有動兵' }; }
  else if (csThin(P)) G.over = { w: 0, why: '雙方都沒有能過河進攻的棋子' }; else if (r.n >= 3) G.over = r.op && !r.me ? { w: -t, why: '長將犯規：同一盤面三次、步步將軍' } : r.me && !r.op ? { w: t, why: '長將犯規：同一盤面三次、步步將軍' } : { w: 0, why: '同樣的盤面出現三次' }; else if (P.hf >= 120) G.over = { w: 0, why: '連續 60 回合沒有吃子' };
  else if (r.n === 2 && r.op && !r.me && G.g === 'xiangqi') G.warn = t; else G.warn = 0;
  return true;
}
/* 雙方（或 only 這一方）的子力都不夠贏 */
function csThin(P, only) {
  const L = [[], []]; for (let s = 0; s < P.N; s++) if (P.b[s]) L[P.b[s] > 0 ? 0 : 1].push([Math.abs(P.b[s]), s]);
  if (P.x) { const no = l => !l.some(([p]) => p === 1 || (p > 3 && p < 7)); return only ? no(L[only > 0 ? 0 : 1]) : no(L[0]) && no(L[1]); }
  if (only) return L[only > 0 ? 0 : 1].length === 1;
  const a = [...L[0], ...L[1]].filter(([p]) => p !== 6); if (!a.length) return true; if (a.length === 1) return a[0][0] === 2 || a[0][0] === 3;
  const col = s => ((s >> 3) + s) & 1; return a.every(([p, s]) => p === 3 && col(s) === col(a[0][1]));
}
const csLegal = G => G.g === 'go' ? [...G.P.b.keys()].filter(p => { if (G.P.b[p]) return false; const r = csGoTry(G.P.b, G.n, p, G.P.t); return !r.no && !G.P.keys.has(r.b.join('')); }) : G.g === 'gomoku' ? [...G.P.b.keys()].filter(p => !G.P.b[p] && !(G.o.ban && G.P.t > 0 && csFoul(G.P.b, p))) : G.P.legal();

/* ---------- 棋譜 ---------- */
const csCoord = (n, p, skip) => ((skip ? 'ABCDEFGHJKLMNOPQRST' : 'ABCDEFGHIJKLMNO')[p % n]) + (n - (p / n | 0));
const CSXN = [null, ['兵', '仕', '相', '傌', '炮', '俥', '帥'], ['卒', '士', '象', '馬', '包', '車', '將']], csXN = p => CSXN[p > 0 ? 1 : 2][Math.abs(p) - 1];
const CSCN = ['', '兵', '騎士', '主教', '城堡', '皇后', '國王'];
/* P 是走之前的盤面 */
function csNote(G0, m) {
  const P = G0.P; if (G0.g === 'gomoku') return csCoord(15, m); if (G0.g === 'go') return m === G0.n * G0.n ? '停一手' : m > G0.n * G0.n ? '繼續下' : csCoord(G0.n, m, true);
  const f = m >> 7, to = P.to(m), p = P.b[f], a = Math.abs(p), t = Math.sign(p);
  if (P.x) {
    const D = t > 0 ? '一二三四五六七八九' : '１２３４５６７８９', col = s => t > 0 ? 8 - s % 9 : s % 9, fr = f / 9 | 0, tr = to / 9 | 0, same = []; for (let r = 0; r < 10; r++) if (P.b[r * 9 + f % 9] === p) same.push(r); if (t < 0) same.reverse();
    const head = same.length > 1 && a !== 2 && a !== 3 ? (same.length === 2 ? '前後' : same.length === 3 ? '前中後' : '一二三四五')[same.indexOf(fr)] + csXN(p) : csXN(p) + D[col(f)], dr = (fr - tr) * t;
    return head + (dr > 0 ? '進' : dr < 0 ? '退' : '平') + D[dr === 0 || a === 4 || a === 2 || a === 3 ? col(to) : Math.abs(dr) - 1];
  }
  const sq = s => 'abcdefgh'[s & 7] + (8 - (s >> 3)), cap = P.b[to] || (a === 1 && (f & 7) !== (to & 7)) ? 'x' : ''; let s;
  if (a === 6 && Math.abs(to - f) === 2) s = to > f ? 'O-O' : 'O-O-O'; else if (a === 1) s = (cap ? 'abcdefgh'[f & 7] + 'x' : '') + sq(to) + ((m & 127) > 63 ? '=' + 'QRBN'[((m & 127) - 64) / 3 | 0] : '');
  else { const o = P.legal().filter(x => x >> 7 !== f && P.b[x >> 7] === p && P.to(x) === to).map(x => x >> 7); s = ' PNBRQK'[a] + (!o.length ? '' : o.every(x => (x & 7) !== (f & 7)) ? 'abcdefgh'[f & 7] : o.every(x => x >> 3 !== f >> 3) ? 8 - (f >> 3) : sq(f)) + cap + sq(to); }
  P.make(m); const ck = P.chk(), no = ck && !P.legal().length; P.undo(); return s + (no ? '#' : ck ? '+' : '');
}
