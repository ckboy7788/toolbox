'use strict';
/* 台灣 16 張麻將：規則、台數、電腦對手。這個檔案不碰畫面也不碰網路，可以單獨測試。
   牌用數字：0-8 萬、9-17 筒、18-26 條、27-30 東南西北、31-33 中發白、34-37 春夏秋冬、38-41 梅蘭菊竹（春梅東、夏蘭南、秋菊西、冬竹北）。
   存檔和傳輸時一張牌一個字元（mjC／mjT）。 */
const MJW = '東南西北', MJKEEP = 16, MJBASE = 3;
const mjC = t => String.fromCharCode(48 + t), mjT = c => c.charCodeAt(0) - 48;
const mjStr = a => a.map(mjC).join(''), mjArr = s => [...s].map(mjT);
const MJNAME = [...'一二三四五六七八九'].map(x => x + '萬').concat([...'一二三四五六七八九'].map(x => x + '筒'), [...'一二三四五六七八九'].map(x => x + '條'), ['東風', '南風', '西風', '北風', '紅中', '青發', '白板', '春', '夏', '秋', '冬', '梅', '蘭', '菊', '竹']);
const mjRi = n => { const lim = Math.floor(4294967296 / n) * n, a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
const mjShuf = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = mjRi(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mjDeck = () => Array.from({ length: 144 }, (_, i) => i < 136 ? i >> 2 : i - 102);
const mjCnt = a => { const c = new Array(34).fill(0); for (const t of a) c[t]++; return c; };
const mjDel = (a, t, n = 1) => { for (; n > 0; n--) { const i = a.indexOf(t); if (i < 0) return false; a.splice(i, 1); } return true; };

/* ---------- 胡牌判斷 ----------
   門前的牌拆成「n 組面子＋一對」的所有拆法。面子：[種類, 第一張]，p＝刻子、c＝順子 */
function mjSplit(c) {
  const out = [], sets = []; let eye = -1;
  const go = i => {
    while (i < 34 && !c[i]) i++;
    if (i === 34) { if (eye >= 0) out.push({ eye, sets: sets.slice() }); return; }
    if (c[i] >= 3) { c[i] -= 3; sets.push(['p', i]); go(i); sets.pop(); c[i] += 3; }
    if (eye < 0 && c[i] >= 2) { c[i] -= 2; eye = i; go(i); eye = -1; c[i] += 2; }
    if (i < 27 && i % 9 < 7 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; sets.push(['c', i]); go(i); sets.pop(); c[i]++; c[i + 1]++; c[i + 2]++; }
  };
  go(0); return out;
}
/* 每一門（萬、筒、條）或字牌裡，取 m 組面子（要不要含將眼 e）時最多還有幾個搭子 */
const mjMemo = new Map();
function mjSuit(c, a) {
  let k = 0; for (let i = a; i < a + 9; i++) k = k * 5 + c[i];
  let r = mjMemo.get(k); if (r) return r;
  const v = c.slice(a, a + 9); r = new Int8Array(12).fill(-1); let m = 0, t = 0, e = 0;
  const go = i => {
    while (i < 9 && !v[i]) i++;
    if (i === 9) { const x = e * 6 + m; if (t > r[x]) r[x] = t; return; }
    if (v[i] >= 3) { v[i] -= 3; m++; go(i); m--; v[i] += 3; }
    if (i < 7 && v[i + 1] && v[i + 2]) { v[i]--; v[i + 1]--; v[i + 2]--; m++; go(i); m--; v[i]++; v[i + 1]++; v[i + 2]++; }
    if (v[i] >= 2) { v[i] -= 2; if (!e) { e = 1; go(i); e = 0; } t++; go(i); t--; v[i] += 2; }
    if (i < 8 && v[i + 1]) { v[i]--; v[i + 1]--; t++; go(i); t--; v[i]++; v[i + 1]++; }
    if (i < 7 && v[i + 2]) { v[i]--; v[i + 2]--; t++; go(i); t--; v[i]++; v[i + 2]++; }
    const s = v[i]; v[i] = 0; go(i + 1); v[i] = s;
  };
  go(0); if (mjMemo.size > 60000) mjMemo.clear(); mjMemo.set(k, r); return r;
}
/* 還差幾張聽牌：-1 胡了、0 聽牌、1 差一張…… open＝已經吃碰槓的組數 */
function mjShan(c, open) {
  const need = 5 - open; let hm = 0, ht = 0;
  for (let i = 27; i < 34; i++) { if (c[i] >= 3) hm++; else if (c[i] === 2) ht++; }
  let st = [[hm, ht, 0]]; if (ht) st.push([hm, ht - 1, 1]);
  for (const a of [0, 9, 18]) {
    const r = mjSuit(c, a), nx = new Map();
    for (const [m, t, e] of st) for (let x = 0; x < 12; x++) { if (r[x] < 0) continue; const e2 = e + (x >= 6), m2 = m + x % 6; if (e2 > 1) continue; const k = e2 * 20 + m2, v = t + r[x]; if (!nx.has(k) || nx.get(k) < v) nx.set(k, v); }
    st = [...nx].map(([k, t]) => [k % 20, t, k >= 20 ? 1 : 0]);
  }
  let b = 99; for (const [m0, t, e] of st) { const m = Math.min(m0, need); b = Math.min(b, 2 * need - 2 * m - Math.min(t, need - m) - e); }
  return b;
}
const mjWin = (h, x, open) => { const c = mjCnt(h); if (x >= 0) c[x]++; return mjShan(c, open) === -1; };
/* 聽哪些牌（自己已經用掉四張的不算） */
function mjWaits(h, melds) {
  const c = mjCnt(h), o = melds.length; if (mjShan(c, o) !== 0) return [];
  const own = c.slice(); for (const m of melds) for (const t of mjMt(m)) own[t]++;
  const w = []; for (let t = 0; t < 34; t++) if (own[t] < 4) { c[t]++; if (mjShan(c, o) === -1) w.push(t); c[t]--; } return w;
}

/* ---------- 台數 ----------
   面子的寫法：第一個字 c 吃、p 碰、g 明槓、j 加槓、a 暗槓，第二個字＝向誰拿的（0 自己、1 下家、2 對家、3 上家），後面是牌，第一張是拿來的那張 */
const mjMt = m => mjArr(m.slice(2)), mjOpen = ms => ms.filter(m => m[0] !== 'a');
/* x：{ h 門前牌（不含胡的那張）, m, f, t 胡的牌, self, seat 門風, rnd 圈風, kong, rob, last, first:'' 天|地|人 } */
function mjTai(x) {
  const all = [...x.h, x.t], open = mjOpen(x.m), wait = mjWaits(x.h, x.m), L0 = [];
  const mt = x.m.flatMap(mjMt), every = [...all, ...mt], suits = new Set(every.filter(t => t < 27).map(t => t / 9 | 0)), honor = every.some(t => t >= 27), menq = !open.length;
  const add = (L, n, t) => L.push([n, t]);
  if (x.first) add(L0, x.first + '胡', { 天: 24, 地: 16, 人: 8 }[x.first]);
  else if (menq && x.self) add(L0, '門清自摸', 3); else if (menq) add(L0, '門清', 1); else if (x.self) add(L0, '自摸', 1);
  if (x.rob) add(L0, '搶槓', 1);
  if (x.kong && !x.first) add(L0, '槓上開花', 1);
  if (x.last) add(L0, x.self ? '海底撈月' : '河底撈魚', 1);
  const solo = open.length === 5; if (solo) add(L0, x.self ? '半求人' : '全求人', x.self ? 1 : 2); else if (wait.length === 1 && x.first !== '天') add(L0, '獨聽', 1);
  const four = k => [0, 1, 2, 3].every(i => x.f.includes(34 + k * 4 + i));
  for (const k of [0, 1]) if (four(k)) add(L0, '花槓（' + (k ? '梅蘭竹菊' : '春夏秋冬') + '）', 2); else if (x.f.includes(34 + k * 4 + x.seat)) add(L0, '正花（' + MJNAME[34 + k * 4 + x.seat] + '）', 1);
  if (!suits.size) add(L0, '字一色', 16); else if (suits.size === 1) add(L0, honor ? '混一色' : '清一色', honor ? 4 : 8);
  let best = null;
  for (const s of mjSplit(mjCnt(all))) {
    const L = L0.slice(), pg = [...s.sets.filter(y => y[0] === 'p').map(y => y[1]), ...x.m.filter(m => m[0] !== 'c').map(m => mjMt(m)[0])], has = t => pg.includes(t);
    const chows = s.sets.filter(y => y[0] === 'c').map(y => y[1]), usedElse = s.eye === x.t || chows.some(c => x.t >= c && x.t <= c + 2);
    let dark = s.sets.filter(y => y[0] === 'p').length + x.m.filter(m => m[0] === 'a').length; if (!x.self && !usedElse) dark--;
    const dr = [31, 32, 33].filter(has).length, wd = [27, 28, 29, 30].filter(has).length;
    if (dr === 3) add(L, '大三元', 8); else if (dr === 2 && s.eye >= 31) add(L, '小三元', 4); else for (const t of [31, 32, 33]) if (has(t)) add(L, MJNAME[t], 1);
    if (wd === 4) add(L, '大四喜', 16); else { if (wd === 3 && s.eye >= 27 && s.eye <= 30) add(L, '小四喜', 8); if (has(27 + x.rnd)) add(L, '圈風（' + MJW[x.rnd] + '）', 1); if (has(27 + x.seat)) add(L, '門風（' + MJW[x.seat] + '）', 1); }
    if (pg.length === 5) add(L, '碰碰胡', 4);
    if (dark >= 3) add(L, ['三暗刻', '四暗刻', '五暗刻'][dark - 3], [2, 5, 8][dark - 3]);
    const two = chows.some(c => (x.t === c && c % 9 !== 6) || (x.t === c + 2 && c % 9 !== 0));
    if (!pg.length && !honor && !x.f.length && !x.self && two && wait.length > 1) add(L, '平胡', 2);
    const n = L.reduce((a, y) => a + y[1], 0); if (!best || n > best.n) best = { n, L };
  }
  return best;
}

/* ---------- 牌局 ----------
   G 是完整的牌局，只有發牌的那支手機有；別人拿到的是 mjPub（大家都看得到的）和 mjPriv（自己的牌） */
const mjNew = (names, o) => ({ id: '', e: 1, h: '', q: 0, s: 'lobby', o, p: names.map(n => ({ id: '', n, k: '', a: -1, ai: 1, au: 0, h: [], f: [], m: [], d: [], s: 0, skip: 0 })), dl: 0, rw: 0, ln: 0, hn: 0, t: 0, w: [], dr: -1, kong: 0, last: null, ev: null, ans: {}, op: {}, res: null });
const mjSeat = (G, i) => (i - G.dl + 4) % 4;
const mjLeft = G => G.w.length;
function mjDeal(G, deck = mjShuf(mjDeck())) {
  G.w = deck.slice(); G.hn++; G.res = null; G.last = null; G.ev = null; G.dr = -1; G.kong = 0; G.calls = 0; G.t = G.dl;
  for (const p of G.p) Object.assign(p, { h: [], f: [], m: [], d: [], skip: 0 });
  for (let r = 0; r < 4; r++) for (let j = 0; j < 4; j++) G.p[(G.dl + j) % 4].h.push(...G.w.splice(0, 4));
  G.p[G.dl].h.push(G.w.shift());
  /* 從莊家開始補花，補到又摸到花就再補 */
  for (let j = 0; j < 4; j++) { const p = G.p[(G.dl + j) % 4]; for (let k; (k = p.h.findIndex(t => t >= 34)) >= 0;) { p.f.push(...p.h.splice(k, 1)); p.h.push(G.w.pop()); } p.h.sort((a, b) => a - b); }
  if (mjFlower(G)) return;
  const p = G.p[G.dl]; G.dr = p.h.pop(); mjTurn(G);
}
/* 八張花：一個人收齊＝八仙過海；有人七張、別人拿到最後一張＝七搶一 */
function mjFlower(G) {
  const n = G.p.map(p => p.f.length), a = n.indexOf(8), b = n.indexOf(7), c = n.indexOf(1);
  if (a >= 0) return mjOver(G, [{ i: a, L: [['八仙過海', 8]] }], -1, -1), true;
  if (b >= 0 && c >= 0) return mjOver(G, [{ i: b, L: [['七搶一', 8]] }], c, G.p[c].f[0]), true;
  return false;
}
function mjDraw(G, i, tail) {
  const p = G.p[i]; G.t = i; G.kong = tail ? 1 : 0; G.last = null;
  if (!tail && G.w.length <= MJKEEP) return mjOver(G, [], -1, -1);
  let t = tail ? G.w.pop() : G.w.shift();
  while (t >= 34) { p.f.push(t); G.ev = ['花', i]; if (mjFlower(G)) return; G.kong = 1; t = G.w.pop(); }
  G.dr = t; mjTurn(G);
}
/* 輪到 G.t 出牌；剛摸牌時才能自摸、暗槓、加槓 */
function mjTurn(G) {
  const p = G.p[G.t], o = {}; G.s = 'turn'; G.q++; G.ans = {}; G.op = { [G.t]: o };
  if (G.dr < 0) return;
  if (mjWin(p.h, G.dr, p.m.length)) o.hu = 1;
  if (G.w.length > MJKEEP) {
    const c = mjCnt([...p.h, G.dr]), g = []; for (let t = 0; t < 34; t++) if (c[t] === 4) g.push(t);
    for (const m of p.m) if (m[0] === 'p' && c[mjT(m[2])]) g.push(mjT(m[2])); if (g.length) o.gang = g;
  }
}
/* 有人打出（或加槓）一張牌，看誰可以胡、碰、槓、吃 */
function mjAsk(G, t, w, rob) {
  G.last = [t, w, rob ? 1 : 0]; G.q++; G.ans = {}; G.op = {}; const more = G.w.length > MJKEEP;
  for (let j = 1; j < 4; j++) {
    const i = (w + j) % 4, p = G.p[i], o = {}, c = mjCnt(p.h);
    if (!p.skip && mjWin(p.h, t, p.m.length)) o.hu = 1;
    if (!rob && more) {
      if (c[t] >= 2) o.pon = 1; if (c[t] >= 3) o.gang = [t];
      if (j === 1 && t < 27) { const r = t % 9, l = [t - 2, t - 1, t].filter((a, k) => a >= 0 && r - 2 + k >= 0 && r - 2 + k <= 6 && [a, a + 1, a + 2].every(x => x === t || c[x])); if (l.length) o.chi = l; }
    }
    if (Object.keys(o).length) G.op[i] = o;
  }
  if (Object.keys(G.op).length) G.s = 'claim'; else mjPass(G);
}
function mjPass(G) {
  const [t, w, rob] = G.last; if (rob) { mjDraw(G, w, true); return; } mjDraw(G, (w + 1) % 4);
}
const MJPRI = { hu: 3, gang: 2, pon: 2, chi: 1, pass: 0 }, mjBestOf = o => o.hu ? 3 : o.pon || o.gang ? 2 : o.chi ? 1 : 0;
/* 動作：出牌 {a:'out',x:牌}、自摸／胡 {a:'hu'}、槓 {a:'gang',x}、碰 {a:'pon'}、吃 {a:'chi',x:順子第一張}、不要 {a:'pass'}。不合規則回傳 false */
function mjAct(G, i, v) {
  const o = G.op[i], p = G.p[i]; if (!o || !v || G.ans[i]) return false;
  if (G.s === 'turn') {
    if (i !== G.t) return false;
    if (v.a === 'hu' && o.hu) { const d = G.p.reduce((a, y) => a + y.d.length, 0), first = G.calls ? '' : i === G.dl && !d ? '天' : i !== G.dl && !p.d.length ? '地' : ''; mjOver(G, [mjCalc(G, i, G.dr, { self: 1, kong: G.kong, last: G.w.length <= MJKEEP, first })], -1, G.dr); return true; }
    if (v.a === 'gang' && o.gang && o.gang.includes(v.x)) {
      const k = p.m.findIndex(m => m[0] === 'p' && mjT(m[2]) === v.x); p.h.push(G.dr); G.dr = -1; G.calls++; G.ev = ['槓', i];
      if (k >= 0) { mjDel(p.h, v.x); p.h.sort((a, b) => a - b); p.m[k] = 'j' + p.m[k].slice(1) + mjC(v.x); mjAsk(G, v.x, i, true); }
      else { mjDel(p.h, v.x, 4); p.h.sort((a, b) => a - b); p.m.push('a0' + mjC(v.x).repeat(4)); mjDraw(G, i, true); }
      return true;
    }
    if (v.a === 'out' && (v.x === G.dr || p.h.includes(v.x))) {
      if (G.dr >= 0) p.h.push(G.dr); G.dr = -1; mjDel(p.h, v.x); p.h.sort((a, b) => a - b); p.d.push(v.x); p.skip = 0; G.kong = 0; G.ev = null; mjAsk(G, v.x, i, false); return true;
    }
    return false;
  }
  if (G.s !== 'claim') return false;
  if (!(v.a === 'pass' || (v.a === 'hu' && o.hu) || (v.a === 'pon' && o.pon) || (v.a === 'gang' && o.gang) || (v.a === 'chi' && o.chi && o.chi.includes(v.x)))) return false;
  G.ans[i] = { a: v.a, x: v.x }; mjSettle(G); return true;
}
/* 大家都回答了，或還沒回答的人不可能更優先，就照「胡＞碰、槓＞吃」處理 */
function mjSettle(G) {
  const A = Object.entries(G.ans), top = Math.max(0, ...A.map(([, v]) => MJPRI[v.a]));
  if (Object.entries(G.op).some(([i, o]) => !G.ans[i] && (mjBestOf(o) > top || (top === 3 && o.hu) || !top))) return;
  const [t, w, rob] = G.last;
  for (const [i, o] of Object.entries(G.op)) if (o.hu && !(G.ans[i] && G.ans[i].a === 'hu')) G.p[i].skip = 1;
  if (top === 3) {
    const L = [1, 2, 3].map(j => (w + j) % 4).filter(i => G.ans[i] && G.ans[i].a === 'hu');
    return mjOver(G, L.map(i => mjCalc(G, i, t, { rob, last: !rob && G.w.length <= MJKEEP, first: !G.calls && !G.p[i].d.length && i !== G.dl ? '人' : '' })), w, t);
  }
  const e = A.find(([, v]) => MJPRI[v.a] === top); if (!top) return mjPass(G);
  const i = +e[0], v = e[1], p = G.p[i], from = (w - i + 4) % 4; G.p[w].d.pop(); G.calls++; G.t = i; G.last = null; G.dr = -1;
  if (v.a === 'chi') { const s = [v.x, v.x + 1, v.x + 2].filter(y => y !== t); s.forEach(y => mjDel(p.h, y)); p.m.push('c' + from + mjStr([t, ...s])); G.ev = ['吃', i]; }
  if (v.a === 'pon') { mjDel(p.h, t, 2); p.m.push('p' + from + mjC(t).repeat(3)); G.ev = ['碰', i]; }
  if (v.a === 'gang') { mjDel(p.h, t, 3); p.m.push('g' + from + mjC(t).repeat(4)); G.ev = ['槓', i]; return mjDraw(G, i, true); }
  mjTurn(G);
}
function mjCalc(G, i, t, x) { const p = G.p[i]; return { i, L: mjTai({ h: p.h, m: p.m, f: p.f, t, seat: mjSeat(G, i), rnd: G.rw, ...x }).L }; }
/* 一局結束。by＝放槍的人（-1 是自摸或流局）。每家付：底 3 分＋台數，和莊家有關的再加莊家台 */
function mjOver(G, wins, by, t) {
  const dt = 1 + 2 * G.ln, gain = [0, 0, 0, 0];
  for (const w of wins) {
    w.n = w.L.reduce((a, y) => a + y[1], 0); w.pay = [];
    for (let j = 0; j < 4; j++) if (j !== w.i && (by < 0 || j === by)) { const v = MJBASE + w.n + (w.i === G.dl || j === G.dl ? dt : 0); gain[j] -= v; gain[w.i] += v; w.pay.push([j, v]); }
  }
  G.p.forEach((p, j) => { p.s += gain[j]; });
  G.s = 'end'; G.q++; G.op = {}; G.ans = {}; G.ev = [wins.length ? '胡' : '流局', wins.length ? wins[0].i : -1];
  G.res = { w: wins, by, t, gain, dt: G.ln, h: G.p.map(p => mjStr(p.h)), dr: by < 0 && wins.length ? G.dr : -1, a: G.p.map(p => p.m) };
  if (G.res.dr < 0 && G.dr >= 0) G.res.h[G.t] = mjStr([...G.p[G.t].h, G.dr]);
  G.res.keep = !wins.length || wins.some(w => w.i === G.dl) ? 1 : 0;
}
/* 下一局：莊家胡或流局就連莊，不然下一位當莊；四個人都當過莊換下一圈 */
function mjNext(G, deck) {
  if (G.s !== 'end') return false; G.ok = [];
  if (G.res.keep) G.ln++; else { G.ln = 0; G.dl = (G.dl + 1) % 4; if (G.dl === G.st) { G.rw++; if (G.rw >= G.o.rd) { G.rw--; G.s = 'over'; G.q++; G.ev = null; return true; } } }
  mjDeal(G, deck); return true;
}
function mjStart(G, dl, deck) { G.dl = G.st = dl; G.rw = 0; G.ln = 0; G.hn = 0; G.p.forEach(p => { p.s = 0; }); mjDeal(G, deck); }

/* ---------- 誰看得到什麼 ---------- */
function mjPub(G) {
  const live = G.s === 'turn' || G.s === 'claim';
  return { mj: 1, id: G.id, e: G.e, h: G.h, q: G.q, s: G.s, o: G.o, dl: G.dl, st: G.st, rw: G.rw, ln: G.ln, hn: G.hn, t: G.t, rm: G.w.length, last: G.last, ev: G.ev, ok: G.s === 'end' ? G.ok || [] : [], res: live ? null : G.res,
    p: G.p.map((p, i) => ({ id: p.id, n: p.n, k: p.k, a: p.a, ai: p.ai, au: p.au, f: mjStr(p.f), m: p.m.map(m => live && m[0] === 'a' ? 'a0' : m), d: mjStr(p.d), c: p.h.length + (live && i === G.t && G.dr >= 0 ? 1 : 0), s: p.s })) };
}
/* 自己的手牌、摸到的牌、可以做的動作 */
const mjPriv = (G, i) => ({ q: G.q, h: mjStr(G.p[i].h), dr: G.t === i && G.s === 'turn' ? G.dr : -1, m: G.p[i].m, op: G.ans[i] ? null : G.op[i] || null, sk: G.p[i].skip });

/* ---------- 電腦對手 ----------
   只拿得到 mjPub 和自己的 mjPriv，看不到別人的牌和牌牆 */
function mjSeen(P, me, i) {
  const c = new Array(34).fill(0), a = [...mjArr(me.h), ...(me.dr >= 0 ? [me.dr] : []), ...me.m.flatMap(mjMt)];
  P.p.forEach((p, j) => { a.push(...mjArr(p.d)); if (j !== i) a.push(...p.m.flatMap(mjMt)); }); for (const t of a) if (t < 34) c[t]++; return c;
}
/* 能讓手牌更接近聽牌的牌還剩幾張 */
function mjUke(c, o, s, seen) { let n = 0; for (let t = 0; t < 34; t++) { if (seen[t] > 3) continue; c[t]++; if (mjShan(c, o) < s) n += 4 - seen[t]; c[t]--; } return n; }
/* 每一張可以打的牌：{ t, s 打完差幾張聽、u 有效牌張數 } */
function mjOuts(P, me, i) {
  const c = mjCnt([...mjArr(me.h), ...(me.dr >= 0 ? [me.dr] : [])]), o = me.m.length, seen = mjSeen(P, me, i), L = [];
  for (let t = 0; t < 34; t++) if (c[t]) { c[t]--; L.push({ t, s: mjShan(c, o), u: 0 }); c[t]++; }
  const b = Math.min(...L.map(x => x.s)); for (const x of L) if (x.s === b) { c[x.t]--; x.u = mjUke(c, o, b, seen); c[x.t]++; }
  return L;
}
/* 這張打出去多危險（0 安全～1）。剛被打過沒人胡的最安全 */
function mjRisk(P, seen, i, t) {
  let r = 0; for (let j = 1; j < 4; j++) { const p = P.p[(i + j) % 4], th = p.m.length >= 4 ? 1 : p.m.length === 3 ? .7 : P.rm < 40 ? .5 : P.rm < 60 ? .25 : .05; if (p.d.includes(mjC(t))) continue; const k = t % 9; r += th * (t >= 27 ? [1, .8, .35, .05][Math.min(3, seen[t])] : (k === 0 || k === 8 ? .55 : k === 1 || k === 7 ? .75 : 1) * (1 - .15 * seen[t])); } return r / 3;
}
function mjBot(P, me, i, lv) {
  const o = me.op; if (!o) return null; const seat = (i - P.dl + 4) % 4, good = t => t >= 31 || t === 27 + seat || t === 27 + P.rw;
  if (o.hu) return { a: 'hu' };
  /* 每個小人物的個性，見 mahjong-people.js */
  const y = { call: 1, def: 1, pair: 0, wild: 0, ...((typeof MJPPL === 'undefined' ? {} : MJPPL[P.p[i].a] || {}).st) };
  const h = mjArr(me.h), ml = me.m.length, seen = mjSeen(P, me, i);
  if (P.s === 'turn') {
    const L = mjOuts(P, me, i), b = Math.min(...L.map(x => x.s));
    if (o.gang) for (const t of o.gang) { const c = mjCnt([...h, me.dr]), pon = me.m.some(m => m[0] === 'p' && mjT(m[2]) === t); if (pon) c[t]--; else c[t] -= 4; if (mjShan(c, ml + (pon ? 0 : 1)) <= b) return { a: 'gang', x: t }; }
    const fold = (lv === 2 ? y.def > 0 : lv === 1 && y.def > 2) && b >= 2 && P.p.some((p, j) => j !== i && p.m.length >= 4) || (lv === 2 && y.def > 0 && b >= 2 && P.rm < 36), noise = [14, 3, 0][lv] + y.wild * (lv < 2 ? 1 : .5);
    let best = null; for (const x of L) {
      if (!fold && x.s > b) continue; const c = mjCnt([...h, ...(me.dr >= 0 ? [me.dr] : [])]);
      const risk = lv ? mjRisk(P, seen, i, x.t) : 0, v = (fold ? -x.s * 4 - risk * 60 : x.u - risk * y.def * [0, 3, b ? 9 : 5][lv]) - (y.pair && c[x.t] > 1 ? 6 : 0) - (good(x.t) && c[x.t] > 1 ? 2.5 : 0) - (x.t < 27 ? 1 - Math.abs(x.t % 9 - 4) / 5 : good(x.t) ? .3 : 0) * .8 + mjRi(1000) / 1000 * noise;
      if (!best || v > best.v) best = { v, t: x.t };
    }
    return { a: 'out', x: best.t };
  }
  const t = P.last[0], c = mjCnt(h), s0 = mjShan(c, ml), after = (use, n) => { const d = c.slice(); use.forEach(y => d[y]--); let b = 99; for (let k = 0; k < 34; k++) if (d[k]) { d[k]--; b = Math.min(b, mjShan(d, n)); d[k]++; } return b; };
  if (lv === 0 && mjRi(4) === 0) return { a: 'pass' };
  if (o.gang) { const d = c.slice(); d[t] = 0; if (mjShan(d, ml + 1) <= s0 && (ml || s0 <= 1)) return { a: 'gang', x: t }; }
  /* 不愛吃碰的，門前清的時候要快聽牌才肯動手；愛碰的，沒有退步就碰 */
  const shy = !y.call && !ml && s0 > 2;
  if (o.pon) { const s = after([t, t], ml + 1); if ((s < s0 && !shy) || (s === s0 && s0 > 0 && (good(t) || (s0 > 1 && (y.pair || (y.call > 1 && !y.chi)))))) return { a: 'pon' }; }
  if (o.chi && !shy && !(y.pair && s0 > 1) && (ml || s0 <= 3 || lv < 2 || y.chi)) { let b = null; for (const x of o.chi) { const s = after([x, x + 1, x + 2].filter(y => y !== t), ml + 1); if (s < s0 && (!b || s < b.s)) b = { s, x }; } if (b) return { a: 'chi', x: b.x }; }
  return { a: 'pass' };
}
