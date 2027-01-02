'use strict';
/* 吹牛（骰子）。規則、電腦對手、傳手機、連線都在這裡；連線用的 Firebase 在 liar-net.js，要連線時才下載。
   連線時骰子不會寫進資料庫：每支手機自己擲，先寫「鎖碼」（加鹽雜湊），開杯後才公開骰子，大家各自核對。 */
const liarFresh = () => ({ kind: 'ai', n: 3, k: 5, elim: false, keep: false, prob: true, help: true, sec: 10, lv: 1, names: ['玩家 1', '玩家 2', '玩家 3', '玩家 4', '玩家 5', '玩家 6', '玩家 7', '玩家 8'], nick: '' });
const lS = () => S.liar;
let lv = null;        /* 正在玩的這一局：{ kind, G, dice, hide, at } */
let lvNet = null;     /* 連線房間：{ code, st, G, c, r, sec, ver, chg, un } */
let lvPick = null, lvJoinSoon = false, lvPeek = true, lvDirty = false, lvBusy = false;
const LVMAX = 10, LVFACE = [2, 3, 4, 5, 6, 1];

/* ---------- 規則 ---------- */
const lvRank = f => f === 1 ? 7 : f;
const lvAlive = G => G.p.filter(x => x.k > 0);
const lvTotal = G => G.p.reduce((a, x) => a + x.k, 0);
const lvOpen = G => G.o.elim ? 1 : lvAlive(G).length;
const lvMin = (G, f) => !G.b ? lvOpen(G) : lvRank(f) > lvRank(G.b.f) ? G.b.q : G.b.q + 1;
const lvLegal = (G, q, f) => LVFACE.includes(f) && Number.isInteger(q) && q >= lvMin(G, f) && q <= lvTotal(G);
/* 1 算不算百搭：喊的是 1，或這一輪有人喊過 1（除非設定成一直算） */
const lvWild = (G, f) => f !== 1 && (G.o.keep || !G.pure);
const lvHit = (G, d, f) => d === f || (d === 1 && lvWild(G, f));
const lvCount = (G, ds, f) => ds.filter(d => lvHit(G, d, f)).length;
const lvNextI = (G, i) => { for (let j = 1; j <= G.p.length; j++) { const k = (i + j) % G.p.length; if (G.p[k].k > 0) return k; } return 0; };
function lvCall(G, q, f) { G.b = { q, f, w: G.t }; if (f === 1) G.pure = true; G.p[G.t].c = [q, f]; G.t = lvNextI(G, G.t); }
/* 除了剛喊的人，還在玩的人都能抓，不用等輪到 */
const lvCan = (G, i) => G.s === 'call' && !!G.b && i !== G.b.w && !!G.p[i] && G.p[i].k > 0;
function lvCatch(G, i = G.t) { G.s = 'open'; G.by = i; }
/* 輪到的人超過時間沒喊也沒抓，算他輸這一輪 */
function lvLate(G) { G.s = 'late'; G.by = G.t; }
const lvOn = G => G.s === 'call' || G.s === 'open' || G.s === 'late';
const lvLoser = (G, dice, bad) => G.s === 'late' ? G.by : lvSettle(G, dice, bad).lose;
const LVSEC = [0, 10, 20, 30], lvSort = d => [...d].sort((a, b) => a - b);
/* dice：{ 玩家 id: [點數…] }；bad：骰子和鎖碼對不上的人 */
function lvSettle(G, dice, bad = []) {
  const n = G.p.reduce((a, x) => a + (x.k > 0 && !bad.includes(x.id) ? lvCount(G, dice[x.id] || [], G.b.f) : 0), 0), cheat = G.p.findIndex(x => x.k > 0 && bad.includes(x.id));
  return { n, ok: n >= G.b.q, cheat, lose: cheat >= 0 ? cheat : n >= G.b.q ? G.by : G.b.w };
}
function lvRound(G, t) { G.rd++; G.y = []; G.s = 'call'; G.b = null; G.by = -1; G.pure = false; G.p.forEach(x => { x.c = null; }); G.t = G.p[t] && G.p[t].k > 0 ? t : lvNextI(G, Math.max(0, t)); }
function lvAfter(G, lose) {
  const x = G.p[lose]; x.l++; if (G.o.elim) x.k--;
  if (!G.o.elim) G.p.forEach(y => { if (y.j) { y.j = 0; y.k = G.o.k; } });
  if (lvAlive(G).length < 2) { G.s = 'end'; return; }
  lvRound(G, lose);
}
function lvStart(G, t = 0) { G.p.forEach(x => { x.k = G.o.k; x.l = 0; x.j = 0; }); lvRound(G, t); }
const lvRollN = k => Array.from({ length: k }, () => ri(6) + 1);

/* 別人還有 m 顆骰子，至少再出現 r 顆的機會 */
function lvTail(m, r, p) {
  if (r <= 0) return 1; if (r > m) return 0;
  let s = 0, c = 1; for (let i = 0; i <= m; i++) { if (i) c = c * (m - i + 1) / i; if (i >= r) s += c * p ** i * (1 - p) ** (m - i); } return Math.min(1, s);
}
const lvP = (G, f) => lvWild(G, f) ? 1 / 3 : 1 / 6;
const lvChance = (G, own, q, f) => lvTail(lvTotal(G) - own.length, q - lvCount(G, own, f), lvP(G, f));

/* 上一句成立的機會。喊的人手上多半有這個點數，所以把他的骰子算得比平均多一點 */
function lvBelieve(G, own, hint) {
  const p = lvP(G, G.b.f), need = G.b.q - lvCount(G, own, G.b.f), kb = G.p[G.b.w].k, kr = lvTotal(G) - own.length - kb; let pb = 0;
  for (let i = 0; i <= kb; i++) pb += (lvTail(kb, i, p + hint) - lvTail(kb, i + 1, p + hint)) * lvTail(kr, need - i, p);
  return pb;
}
/* 還沒輪到的電腦，很有把握才會搶著抓 */
const lvSnipe = (G, dice, level) => shuffle(G.p.map((x, i) => i)).find(i => G.p[i].ai && i !== G.t && lvCan(G, i) && lvBelieve(G, dice[G.p[i].id], .1) < [.04, .08, .12][level]);
/* 電腦只看得到自己的骰子和大家喊過的話。lv 0 簡單、1 普通、2 厲害 */
function lvThink(G, own, level, rnd = Math.random) {
  const noise = [.38, .14, .03][level], hint = [0, .06, .2][level], jig = () => (rnd() - .5) * 2 * noise, tot = lvTotal(G), c = [];
  const pb = G.b ? lvBelieve(G, own, hint) : null;
  for (const f of LVFACE) for (let q = lvMin(G, f), e = Math.min(tot, q + (G.b ? 1 : Math.ceil(tot / 4))); q <= e; q++) {
    const pt = lvChance(G, own, q, f), pub = lvTail(tot, q, lvP(G, f));
    c.push({ q, f, v: pt + (1 - pt) * pub * (level ? .65 : .4) + (G.b ? 0 : q * .012) + jig() });
  }
  c.sort((a, b) => b.v - a.v);
  if (G.b && (!c.length || 1 - pb + jig() > c[0].v)) return null;
  return level && rnd() < .15 && c[2] && c[2].v > .45 ? c[1 + Math.floor(rnd() * 2)] : c[0];
}

/* 小助理：只用自己的骰子、場上總骰數和喊過的話，不碰別人的骰子。回傳 { go: 'catch'|'bid'|'wait', q, f, t } */
function lvAdvise(G, own, mine) {
  const pct = p => p > .995 ? '幾乎一定成立' : p < .005 ? '幾乎不可能成立' : `成立的機會${lvPct(p)}`, b = G.b, raw = b && lvChance(G, own, b.q, b.f), have = b && lvCount(G, own, b.f), rest = lvTotal(G) - own.length;
  const why = b && (have >= b.q ? `你自己就有 ${have} 個，這句一定是真的。` : b.q - have > rest ? '別人的骰子全算進去也不夠，這句不可能是真的。' : `你有 ${have} 個，別人 ${rest} 顆裡要有 ${b.q - have} 個，${pct(raw)}。`);
  if (!mine) {
    const p = lvBelieve(G, own, .2);
    return p < .25 ? { go: 'catch', t: `可以抓。${why}` } : { go: 'wait', t: p < .55 ? `先不要急著抓，看下一位怎麼喊。${why}` : `先不要抓。${why}${raw < .5 ? '不過喊的人手上可能就有。' : ''}` };
  }
  const c = lvThink(G, own, 2, () => .5); if (!c) return { go: 'catch', t: `建議抓。${why}${raw >= .5 ? '再往上喊更危險。' : ''}` };
  const H = { ...G, pure: G.pure || c.f === 1 }, h = lvCount(H, own, c.f), p = lvChance(H, own, c.q, c.f);
  return { go: 'bid', q: c.q, f: c.f, t: `建議喊 ${c.q} 個 ${c.f}。你有 ${h} 個，${pct(p)}。${p < .45 ? '沒有很穩的喊法，這句要靠膽量。' : ''}` };
}

/* ---------- 小人物嗆聲、音樂 ----------
   和麻將同一組八位人物。人物由玩家代號算出來，所以每支手機看到的一樣；八個人以內不重複。
   說什麼只看喊過的話和輪到誰，不看骰子，所以不會洩漏誰在吹牛 */
function lvCast(G) { const k = G.id + G.p.map(x => x.id + (x.a ?? '')).join(); if (lvCast.k === k) return lvCast.v; const u = new Set(), L = []; G.p.forEach((x, i) => { if (MJPPL[x.a] && !u.has(x.a)) { L[i] = x.a; u.add(x.a); } }); G.p.forEach((x, i) => { if (L[i] !== undefined) return; if (u.size >= MJPPL.length) u.clear(); let a = tnHash(x.id) % MJPPL.length; while (u.has(a)) a = (a + 1) % MJPPL.length; L[i] = a; u.add(a); }); lvCast.k = k; return lvCast.v = L; }
let lvTold = '', lvSayd = null, lvIdle = '', lvBoo = '', lvTurnAt = 0, lvWinAt = 0;
const lvG = () => lv ? lv.G : lvNet && lvNet.st === 'ok' ? lvNet.G : null, lvWho = G => i => lv && lv.kind === 'ai' && !i ? '我' : G.p[i].n;
function lvSpeak(G, i, k, n, up) { const r = tnTalk(lvCast(G)[i], k, n, up); if (r) { lvSayd = { i, t: r.t, at: Date.now(), ms: Math.max(2400, r.ms + 300) }; lvPaint(i); } }
/* 泡泡直接加到座位上，不重畫整頁，才不會讓正要按下去的按鈕落空 */
function lvPaint(i) { $$('.lseat .tnsay').forEach(e => { e.outerHTML = ''; }); const li = $$('.lseat li')[i]; if (li && cur === 'liar') li.insertAdjacentHTML('beforeend', lvBub(i)); const q = $('.tncat q'); if (q) q.textContent = lvSayd.t; }
/* 開杯的結果：抓對了是抓的人贏，抓錯了是喊的人贏 */
function lvShow(G, dice, bad) { if (G.s !== 'open' || !dice) return null; const r = lvSettle(G, dice, bad), w = r.lose === G.by ? G.b.w : G.by, c = lvCast(G), nm = lvWho(G), k = ['lv', G.id, G.rd, G.by].join(); return { key: k, at: lvWinAt, w: [c[w], nm(w)], l: [[c[r.lose], nm(r.lose)]], h: r.ok && r.cheat < 0 ? '抓錯了！' : '抓到了！', k: w === G.by ? 'got' : 'safe', n: tnHash(k), boo: 1 }; }
const lvNowShow = () => { const G = lvG(); return G && (lv ? lvShow(G, lv.dice, []) : lvNet.ver.done ? lvShow(G, lvNet.ver.dice, lvNet.ver.bad) : null); };
/* 開杯動畫播完才公布輸贏 */
function lvCheer() { lvWinAt = Date.now(); const s = lvNowShow(); if (s) tnCheer(s); }
function lvMood() {
  const G = lvG(); if (!G || G.s === 'lobby') { lvTold = ''; return; } tnReady(lvCast(G)); const now = Date.now(), wait = lvNet && G.s === 'call' && lvMissing(lvNet).length, key = [G.id, G.rd, G.s, G.b && [G.b.q, G.b.f, G.b.w]].join(), h = tnHash(key);
  if (key !== lvTold) {
    const first = !lvTold; lvTold = key; lvTurnAt = now; if (!first) { if (G.s === 'call' && G.b) { if (h % 10 < 7) lvSpeak(G, G.b.w, 'bid', h >> 4); } else if (G.s === 'call') { tnHush(); lvWinAt = 0; if (G.rd % 2) lvSpeak(G, G.t, 'go', h); else tnFx(h % 2, .4); } else if (G.s === 'open') { lvSpeak(G, G.by, 'cat', h >> 4, true); tnSting('stab'); } else if (G.s === 'late') { const o = lvAlive(G).filter(x => x !== G.p[G.by]); if (o.length) lvSpeak(G, G.p.indexOf(o[h % o.length]), 'ha', 0, true); tnSting('stab'); tnFx(3 + h % 3, .7); } }
  }
  const t0 = lvNet ? (lvNet.tk === lvNet.key ? lvNet.tt : 0) : lv.mt, used = t0 && !wait ? (now - t0) / 1e3 : 0; if (wait || lvIs('roll')) lvTurnAt = now;
  /* 想太久就被別人催，每次輪到最多一句 */
  if (G.s === 'call' && !wait && lvIdle !== key && now - lvTurnAt > (G.o.sec ? G.o.sec * 450 : 12e3)) { lvIdle = key; const o = lvAlive(G).filter(x => x !== G.p[G.t] && !(lv && lv.kind === 'ai' && x === G.p[0])); if (o.length) lvSpeak(G, G.p.indexOf(o[h % o.length]), 'wait', h >> 3); }
  /* 倒數過了六成，遠遠傳來女生的笑聲；不限時就等久一點才笑 */
  if (G.s === 'call' && !wait && lvBoo !== key && (G.o.sec ? used > G.o.sec * .6 : now - lvTurnAt > 18e3)) { lvBoo = key; tnFx(h % 3, .7); }
  /* 音樂：平常是緊張的時鐘聲，倒數越接近結束越緊；開杯時停下來讓滾鼓上場 */
  if (G.s === 'open' && !lvWinAt) return; tnMusic('lv', G.s !== 'call' ? -1 : !G.o.sec || !used ? (G.b ? .3 : .1) : .15 + .85 * clamp(used / G.o.sec, 0, 1) ** 1.15);
}
const lvFace = (G, i) => mjFace(lvCast(G)[i], G.s === 'call' && i === G.t ? 't' : 'n');
const lvBub = i => { const b = lvSayd && lvSayd.i === i ? Date.now() - lvSayd.at : 1e9; return b < (lvSayd ? lvSayd.ms : 0) ? `<q class="tnsay" style="--t:-${b}ms;--d:${lvSayd.ms}ms">${esc(lvSayd.t)}</q>` : ''; };

/* ---------- 骰子和共用畫面 ---------- */
const LVPIP = { 1: [[32, 32]], 2: [[18, 18], [46, 46]], 3: [[17, 17], [32, 32], [47, 47]], 4: [[19, 19], [45, 19], [19, 45], [45, 45]], 5: [[18, 18], [46, 18], [32, 32], [18, 46], [46, 46]], 6: [[19, 15], [45, 15], [19, 32], [45, 32], [19, 49], [45, 49]] };
const lvPips = d => `<rect x="2" y="2" width="60" height="60" rx="13"/>${LVPIP[d].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${d === 1 ? 11 : 6.5}"${d === 1 || d === 4 ? ' class="rd"' : ''}/>`).join('')}`;
const lvDie = (d, cl = '') => `<svg class="die ${cl}" viewBox="0 0 64 64" role="img" aria-label="${d} 點">${lvPips(d)}</svg>`;
const lvName = (G, i) => G.p[i] ? esc(G.p[i].n) : '';
const lvOneText = G => G.o.keep ? '1 一直算百搭' : G.pure ? '有人喊過 1，這一輪 1 不算百搭' : '1 算百搭';
const LVBUD = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 12V5" stroke="#f8f5e9" stroke-width="3"/><circle cx="32" cy="5" r="4" fill="#ffa6b5"/><rect x="8" y="12" width="48" height="46" rx="13" fill="#98d7f6"/><circle cx="23" cy="32" r="5" fill="#17291f"/><circle cx="41" cy="32" r="5" fill="#17291f"/><path d="M23 44q9 7 18 0" fill="none" stroke="#17291f" stroke-width="3" stroke-linecap="round"/></svg>';
/* 建議會透露自己的骰子，所以蓋住骰子時不顯示；旁觀和交手機的畫面本來就沒有這一塊 */
function lvHelp(G, own, mine) {
  if (!lS().help || !lvPeek || !own || !own.length) return ''; const a = lvAdvise(G, own, mine);
  return `<div class="lhelp">${LVBUD}<p><b>小助理</b>${a.t}</p>${a.go === 'bid' && !(lvPick && lvPick.q === a.q && lvPick.f === a.f) ? `<button data-a="lpick" data-v="${a.q}" data-s="${a.f}">選這個</button>` : ''}</div>`;
}
const lvPct = p => p > .995 ? '幾乎一定' : p < .005 ? '幾乎不可能' : `約 ${Math.round(p * 100)}%`;
function lvBid(G) {
  return G.b ? `<div class="lbid">${tnBtns()}<small>${lvName(G, G.b.w)} 喊</small><div><b>${G.b.q}</b> 個 ${lvDie(G.b.f)}</div><span class="${G.pure && !G.o.keep ? 'pure' : ''}">${lvOneText(G)}</span></div>`
    : `<div class="lbid">${tnBtns()}<small>第 ${G.rd} 輪</small><div class="lsay">${lvName(G, G.t)} 先喊</div><span>${lvOneText(G)}，從 ${lvOpen(G)} 個起喊</span></div>`;
}
function lvSeats(G, me, wait = []) {
  return `<ul class="lseat">${G.p.map((x, i) => `<li class="${G.s === 'call' && i === G.t && !wait.length ? 'now' : ''}${x.k ? '' : ' out'}"><b>${lvFace(G, i)}${esc(x.n)}${i === me && x.n !== '我' ? '（我）' : ''}</b><small>${x.j ? (G.o.elim ? '下一場加入' : '下一輪加入') : !x.k ? '出局' : G.o.elim ? `剩 ${x.k} 顆` : `輸 ${x.l} 次`}</small><span>${wait.includes(i) ? '擲骰中' : x.c ? `${x.c[0]} 個 ${lvDie(x.c[1])}` : G.s === 'call' && i === G.t && !wait.length ? '想一想' : '　'}</span>${lvBub(i)}</li>`).join('')}</ul>`;
}
function lvChooser(G, own) {
  if (!lvPick || !LVFACE.includes(lvPick.f) || lvMin(G, lvPick.f) > lvTotal(G)) { const f = LVFACE.find(f => lvMin(G, f) <= lvTotal(G) && lvMin(G, f) === Math.min(...LVFACE.map(x => lvMin(G, x)))); lvPick = f ? { f, q: lvMin(G, f) } : null; }
  if (lvPick) lvPick.q = clamp(lvPick.q, lvMin(G, lvPick.f), lvTotal(G));
  const p = lvPick, pr = lS().prob && lvPeek, H = p && { ...G, pure: G.pure || p.f === 1 };
  return `<div class="lch">${p ? `<div class="lface">${LVFACE.map(f => `<button data-a="lface" data-v="${f}" class="${p.f === f ? 'on' : ''}" aria-label="喊 ${f} 點" ${lvMin(G, f) > lvTotal(G) ? 'disabled' : ''}>${lvDie(f)}</button>`).join('')}</div>
  <div class="lqty"><button data-a="lqty" data-v="-1" aria-label="少一個" ${p.q <= lvMin(G, p.f) ? 'disabled' : ''}>−</button><b>${p.q} 個</b><button data-a="lqty" data-v="1" aria-label="多一個" ${p.q >= lvTotal(G) ? 'disabled' : ''}>＋</button></div>` : '<p class="dim">已經喊到最大了，只能抓。</p>'}
  ${pr ? `<p class="lprob">${G.b ? `上一句成立的機會 <b>${lvPct(lvChance(G, own, G.b.q, G.b.f))}</b>　` : ''}${p ? `我要喊的 <b>${lvPct(lvChance(H, own, p.q, p.f))}</b>` : ''}</p>` : ''}
  ${lvHelp(G, own, true)}<div class="lact">${p ? `<button class="go" data-a="lcall">喊 ${p.q} 個 ${p.f}</button>` : ''}${G.b ? '<button class="go lcat" data-a="lcatch">抓！</button>' : ''}</div></div>`;
}
const lvWaitCatch = (G, own) => `<div class="lch">${lvHelp(G, own, false)}<div class="lact"><button class="go lcat" data-a="lcatch">抓！</button></div>${lS().prob && lvPeek && own && own.length ? `<p class="lprob">上一句成立的機會 <b>${lvPct(lvChance(G, own, G.b.q, G.b.f))}</b></p>` : ''}</div>`;
const lvPassCatch = (G, skip) => { const a = G.p.map((x, i) => i).filter(i => i !== skip && lvCan(G, i)); return a.length ? `<div class="lpc"><small>不用等輪到，也可以抓</small><div class="chips">${a.map(i => `<button class="lcat" data-a="lcatch" data-v="${i}">${lvName(G, i)} 抓！</button>`).join('')}</div></div>` : ''; };
/* ---------- 擲骰、開杯動畫 ----------
   重畫時用「已經過了多久」接著播，不會從頭來；點一下可以跳過；系統設定減少動態效果時不播 */
let lvAnim = null; /* { k: 'roll'|'open', t0, ms, own } */
const LVSHAKE = 1300, lvLand = i => LVSHAKE + 350 + i * 170;
const lvIs = k => !!lvAnim && lvAnim.k === k;
function lvPlay(k, n, own, done) {
  lvStop(); if (matchMedia('(prefers-reduced-motion:reduce)').matches) { lvRattle(); if (done) done(); return; }
  const a = lvAnim = { k, t0: Date.now(), own, done, step: k === 'open' ? Math.min(480, 3200 / n) : 0, snd: 0 }; a.ms = k === 'roll' ? lvLand(n - 1) + 350 : 350 + n * a.step + 250;
  a.iv = setInterval(() => {
    const t = Date.now() - a.t0; if (t >= a.ms) return lvStop(true);
    if (k === 'roll') {
      if (t < LVSHAKE && t - a.snd > 70 + ri(50)) { a.snd = t; clack(.15 + Math.random() * .35); }
      $$('#lroll .die').forEach((e, i) => { const end = t >= lvLand(i), d = end ? a.own[i] : ri(6) + 1; if (end && e.dataset.ok) return; e.innerHTML = lvPips(d); if (end) { e.dataset.ok = 1; if (i >= (a.hit || 0)) { a.hit = i + 1; clack(.9); } } });
    } else { const row = Math.floor((t - 350) / a.step); if (row >= (a.hit || 0) && row < n) { a.hit = row + 1; clack(.9); } }
  }, 60);
}
function lvStop(end) { const a = lvAnim; if (!a) return; clearInterval(a.iv); lvAnim = null; if (end) { if (a.done) a.done(); lvRedraw(); } }
const lvAt = ms => `animation-delay:${Math.round(ms - (Date.now() - lvAnim.t0))}ms`;
const lvStage = () => `<button class="lstage" data-a="lskipan" aria-label="正在擲骰，點一下跳過"><span id="lroll">${lvAnim.own.map((d, i) => `<span style="${lvAt(LVSHAKE)}"><svg class="die" viewBox="0 0 64 64">${lvPips(d)}</svg></span>`).join('')}</span><svg class="lcup" viewBox="0 0 120 120" style="${lvAt(0)},${Math.round(LVSHAKE - (Date.now() - lvAnim.t0))}ms"><path d="M22 10h76l12 92H10z" fill="#8b5529" stroke="#5a3416" stroke-width="5" stroke-linejoin="round"/><path d="M17 42h86M13 78h94" stroke="#c98a4e" stroke-width="6"/><ellipse cx="60" cy="104" rx="52" ry="9" fill="#5a3416"/></svg><small>點一下跳過</small></button>`;
const lvMine = (G, own) => `<div class="lmine">${lvPeek ? lvSort(own).map(d => lvDie(d, G.b && lvHit(G, d, G.b.f) ? 'hit' : '')).join('') : own.map(() => '<span class="die cup">？</span>').join('')}<button class="lite" data-a="lpeek">${lvPeek ? '蓋住' : '看我的骰子'}</button></div>`;
function lvReveal(G, dice, bad, foot) {
  const r = lvSettle(G, dice, bad), f = G.b.f, w = G.p[r.lose];
  const an = lvIs('open'), last = an ? 350 + lvAlive(G).length * lvAnim.step : 0, fade = an ? ` lfade" style="${lvAt(last)}` : ''; let row = 0; const by = lvCast(G)[G.by], show = an ? null : lvNowShow();
  return `${an ? `<div class="tncat">${mjFace(by, 'l')}<q>${esc(lvSayd && lvSayd.i === G.by ? lvSayd.t : '抓！')}</q></div>` : ''}<div class="lres${fade}">${an ? '' : tnBtns()}<h1>${r.cheat >= 0 ? `${lvName(G, r.cheat)} 的骰子和一開始不一樣` : r.ok ? '抓錯了！' : '抓到了！'}</h1><p>${lvName(G, G.b.w)} 喊 ${G.b.q} 個 ${f}，${lvName(G, G.by)} 抓，實際有 <b>${r.n}</b> 個（${lvWild(G, f) ? '1 算百搭' : '1 不算百搭'}）</p><h2>${esc(w.n)} 輸了這一輪${G.o.elim ? (w.k > 1 ? '，少一顆骰子' : '，出局') : ''}</h2></div>
  <ul class="lall" ${an ? 'data-a="lskipan"' : ''}>${G.p.map(x => x.k ? `<li ${an ? `class="lflip" style="${lvAt(350 + row++ * lvAnim.step)}"` : ''}><b>${esc(x.n)}</b><div>${lvSort(dice[x.id] || []).map(d => lvDie(d, lvHit(G, d, f) ? 'hit' : 'dimd')).join('')}</div></li>` : '').join('')}</ul><div class="row lfoot${fade}">${foot}</div>${show ? tnScene(show) : ''}`;
}
const lvLateView = (G, foot) => `<div class="lres">${tnBtns()}<h1>時間到！</h1><p>${lvName(G, G.by)} 在 ${G.o.sec} 秒內沒有喊，也沒有抓</p><h2>${lvName(G, G.by)} 輸了這一輪${G.o.elim ? (G.p[G.by].k > 1 ? '，少一顆骰子' : '，出局') : ''}</h2></div><div class="row lfoot">${foot}</div>`;
/* 倒數：數字由 tick 更新，不必整頁重畫 */
const lvClock = (G, t0) => G.o.sec ? `<div class="lclk" id="lclk">${lvClockIn(G, t0)}</div>` : '';
function lvClockIn(G, t0) { const l = clamp(G.o.sec - (t0 ? (Date.now() - t0) / 1e3 : 0), 0, G.o.sec); return `<i class="${l <= 3 ? 'low' : ''}" style="width:${l / G.o.sec * 100}%"></i><b>${l > 0 ? Math.ceil(l) + ' 秒' : '時間到'}</b>`; }
function lvClockUp(G, t0, mine) { const e = $('#lclk'); if (!e) return; e.innerHTML = lvClockIn(G, t0); const l = Math.ceil(G.o.sec - (Date.now() - t0) / 1e3); if (mine && l <= 3 && l > 0 && l !== lvBeep) beep(740, 0, .07, .2); lvBeep = l; }
let lvBeep = 0;
function lvEnd(G, foot) {
  const a = G.p.filter(x => !x.j).sort((x, y) => G.o.elim ? y.k - x.k || x.l - y.l : x.l - y.l), best = a[0], tie = G.o.elim ? [best] : a.filter(x => x.l === best.l);
  return `<div class="lres"><h1>${tie.length === a.length ? '大家平手' : tie.map(x => esc(x.n)).join('、') + ' 最會吹牛'}</h1></div><table class="lrank"><tbody>${a.map(x => `<tr><td>${esc(x.n)}</td><td class="n">${G.o.elim ? (x.k ? `剩 ${x.k} 顆` : '出局') : `輸 ${x.l} 次`}</td></tr>`).join('')}</tbody></table><div class="row lfoot">${foot}</div>`;
}
const lvRules = () => `<details class="lrule"><summary>怎麼玩</summary><div><p>每人擲自己的骰子，只看自己的。輪流喊「全部人的骰子合起來，至少有幾個幾點」。</p>
<p>下一個人要喊得更大：個數變多，或個數一樣、點數變大。點數由小到大是 2、3、4、5、6、1。</p><p>不相信剛喊的那句，就按「抓」。除了喊的人，誰都可以抓，不用等輪到，先按的人算數。大家開杯一起數，個數夠，抓的人輸；不夠，喊的人輸。輸的人下一輪先喊。</p><p>有限時的話，輪到的人時間到了還沒喊也沒抓，就輸這一輪。</p>
<p>1 是百搭，可以當任何點數。${lS().keep ? '這裡設定成 1 一直算百搭。' : '但有人喊過 1 之後，這一輪的 1 就只算 1，不再是百搭。'}</p><p>固定骰子的玩法，第一句的個數至少要等於人數；輸了少一顆的玩法，從 1 個起喊。</p>
<p>機率：別人的一顆骰子，1 算百搭時有 1/3 的機會算進去，不算百搭時是 1/6。畫面上的百分比就是這樣算的，只看得到自己的骰子。</p><p>小助理也一樣，只看你的骰子、全部有幾顆和大家喊過的話，看不到別人的骰子。它的建議只出現在你的畫面，蓋住骰子時會一起藏起來。它算的是機會，不保證會贏。</p></div></details>`;
const lvSeg = (a, cur, L) => `<div class="chips">${L.map(([v, t]) => `<button data-a="${a}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
const lvOpts = o => `<div class="lopt"><h3>輸了怎麼算</h3>${lvSeg('lelim', +o.elim, [[0, '骰子不變，記輸幾次'], [1, '少一顆，沒骰子就出局']])}</div>
<div class="lopt"><h3>每人幾顆</h3>${lvSeg('ldice', o.k, [3, 4, 5, 6].map(x => [x, x + ' 顆']))}</div><div class="lopt"><h3>有人喊過 1 之後</h3>${lvSeg('lkeep', +o.keep, [[0, '這一輪 1 不算百搭'], [1, '1 還是百搭']])}</div><div class="lopt"><h3>輪到的人限時</h3>${lvSeg('lsec', o.sec, LVSEC.map(x => [x, x ? x + ' 秒' : '不限時']))}</div>`;
const lvProbBox = () => `<label class="c"><input type="checkbox" data-c="lprob" ${lS().prob ? 'checked' : ''}>顯示機率</label><label class="c"><input type="checkbox" data-c="lhelp" ${lS().help ? 'checked' : ''}>小助理</label>`;

/* ---------- 畫面 ---------- */
function liarView() {
  if (lvNet) return `<div class="t lv">${lvNetView()}</div>`;
  if (lv) return `<div class="t lv">${lvGameView()}</div>`;
  const s = lS(), sv = lvStore();
  return `<div class="t lv"><h1>吹牛</h1>${lvSeg('lkind', s.kind, [['ai', '跟電腦玩'], ['pass', '輪流傳一支手機'], ['net', '連線，各用各的手機']])}
  ${s.kind === 'net' ? `${sv.code ? `<button class="go" data-a="lback">回到房間 ${sv.code}</button>` : ''}
    <label class="lnick">你的綽號（不要用真名）<input id="lnick" maxlength="8" value="${esc(s.nick)}" autocomplete="off" placeholder="最多 8 個字"></label>
    <div class="ljoin"><section><h3>我來開房間</h3><button class="go" data-a="lnew" ${lvBusy ? 'disabled' : ''}>開新房間</button></section>
    <form data-a="ljoin"><h3>加入別人的房間</h3><div class="row"><input id="lcode" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="5 位數房號" aria-label="房號"><button class="go">加入</button></div></form></div>
    <small>2 到 ${LVMAX} 人。綽號和喊過的話會經過網路；骰子留在自己的手機，開杯才公開。</small>`
    : `<div class="lopt"><h3>${s.kind === 'ai' ? '對手' : '幾個人玩'}</h3>${s.kind === 'ai' ? lvSeg('ln', clamp(s.n, 2, 6), [2, 3, 4, 5, 6].map(x => [x, `${x - 1} 個電腦`])) : lvSeg('ln', s.n, [2, 3, 4, 5, 6, 7, 8].map(x => [x, x + ' 人']))}</div>
    ${s.kind === 'ai' ? `<div class="lopt"><h3>電腦的程度</h3>${lvSeg('llv', s.lv, [[0, '簡單'], [1, '普通'], [2, '厲害']])}</div>` : `<div class="lnames">${s.names.slice(0, s.n).map((x, i) => `<input data-ln="${i}" id="ln${i}" maxlength="8" value="${esc(x)}" aria-label="第 ${i + 1} 位的綽號">`).join('')}</div>`}
    ${lvOpts(s)}<div class="row"><button class="go" data-a="lgo">開始</button>${lvProbBox()}</div>`}${lvRules()}</div>`;
}
function lvGameView() {
  const G = lv.G, quit = '<button class="lite" data-a="lquit">離開</button>';
  if (G.s === 'end') return lvEnd(G, '<button class="go" data-a="lgo">再玩一次</button><button data-a="lquit">改設定</button>');
  const nx = !lvOn(G) || G.s === 'call' ? '' : `<button class="go" data-a="lnext">${G.o.elim && lvAlive(G).length === 2 && G.p[lvLoser(G, lv.dice)].k === 1 ? '看結果' : '下一輪'}</button>${G.o.elim ? '' : '<button data-a="lstop">到這裡結束</button>'}`;
  if (G.s === 'late') return lvLateView(G, nx); if (G.s === 'open') return lvReveal(G, lv.dice, [], nx);
  const me = lv.kind === 'ai' ? 0 : G.t, own = lv.dice[G.p[me].id], top = lvBid(G) + lvSeats(G, lv.kind === 'ai' ? 0 : -1);
  if (lv.kind === 'pass' && lv.hide) return `${top}<div class="lpass"><p>把手機交給</p><h1>${lvName(G, me)}</h1><p class="dim">其他人先不要看螢幕</p><button class="go" data-a="lshow">我是 ${lvName(G, me)}，看骰子</button>${lvPassCatch(G, -1)}</div><div class="row lfoot">${quit}</div>`;
  if (lvIs('roll')) return `${top}${lvStage()}<div class="row lfoot">${quit}</div>`;
  const mine = G.t === me;
  return `${top}${own.length ? lvMine(G, own) : ''}${mine ? lvClock(G, lv.mt) + lvChooser(G, own) : `<p class="lwait">${lvName(G, G.t)} 正在想……</p>${lvCan(G, me) ? lvWaitCatch(G, own) : ''}`}${lv.kind === 'pass' ? lvPassCatch(G, G.t) : ''}<div class="row lfoot">${quit}${lvProbBox()}</div>`;
}
/* 把畫面上「這一局」的狀態推進一步 */
function lvDeal() { lv.dice = {}; lv.G.p.forEach(x => { lv.dice[x.id] = lvRollN(x.k); }); lvPick = null; lvPeek = true; lv.hide = lv.kind === 'pass'; lv.mt = 0; lv.seen = {}; lv.at = Date.now() + 1500; if (lv.kind === 'ai' && lv.dice.p0.length) lvShowRoll(0); else lvStop(); }
function lvShowRoll(i) { const d = lvSort(lv.dice[lv.G.p[i].id]); lv.seen[i] = 1; lvPlay('roll', d.length, d); }
function lvRattle() { for (let i = 0; i < 7; i++) setTimeout(() => clack(.2 + i * .1), i * 75); }
const lvSfx = ok => ok ? ding() : [330, 262].forEach((f, i) => beep(f, i * .16, .3, .25, 'triangle'));
function lvOpenPlay(G) { lvWinAt = 0; lvMood(); lvPlay('open', lvAlive(G).length, null, lvCheer); if (lvAnim) { const a = lvAnim; tnSting('roll', a.ms - 250); setTimeout(() => { if (lvAnim === a) tnFx(2, .6); }, a.ms * .35); } }
function lvTurnDone() {
  const G = lv.G; lvPick = null; lv.mt = 0; lv.at = Date.now() + 2000 + ri(1000); lv.chk = true;
  if (G.s === 'open') { lvOpenPlay(G); return; }
  beep(520, 0, .08, .15); if (lv.kind === 'pass') { lv.hide = true; lvPeek = true; }
}
function liarTick() {
  if (lvDirty && !lvTyping()) { lvDirty = false; draw(); }
  lvMood(); if (lvNet) return lvNetTick();
  if (!lv || lv.G.s !== 'call') return; if (lvAnim) { lv.at = Math.max(lv.at, Date.now() + 900); return; }
  /* 人的倒數：看得到自己的骰子才開始；畫面在背景時暫停 */
  const now = Date.now(), gap = now - (lv.tk || now); lv.tk = now;
  if (lv.G.o.sec && !lv.G.p[lv.G.t].ai && !lv.hide) {
    if (!lv.mt) lv.mt = now; else if (gap > 1500) lv.mt += gap;
    if (now - lv.mt > lv.G.o.sec * 1e3) { lvLate(lv.G); lvPick = null; lvSfx(false); draw(); return; } lvClockUp(lv.G, lv.mt, true);
  }
  if (lv.kind !== 'ai' || now < lv.at) return;
  const G = lv.G; if (lv.chk) { lv.chk = false; const i = lvSnipe(G, lv.dice, lS().lv); if (i !== undefined) { lvCatch(G, i); lvTurnDone(); draw(); return; } }
  if (!G.p[G.t].ai) return;
  const c = lvThink(G, lv.dice[G.p[G.t].id], lS().lv); c ? lvCall(G, c.q, c.f) : lvCatch(G); lvTurnDone(); draw();
}
const liarBusy = () => cur === 'liar' && (!!lv || !!lvNet);
const lvTyping = () => { const a = document.activeElement; return !!a && a.tagName === 'INPUT' && a.type !== 'checkbox' && $('#m').contains(a); };
function lvRedraw() { if (cur !== 'liar') return; if (lvTyping()) lvDirty = true; else draw(); }

/* ---------- 連線 ---------- */
const LVKEY = 'ck-liar-net';
function lvStore(o) {
  let s = {}; try { s = JSON.parse(localStorage.getItem(LVKEY)) || {}; } catch { /* 沒有就重新給 */ }
  if (!/^[a-z0-9]{10}$/.test(s.pid)) s = { pid: Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[ri(36)]).join('') };
  if (!/^[1-9]\d{4}$/.test(s.code) || Date.now() - s.t > 6 * 36e5) delete s.code;
  if (o) Object.assign(s, o); try { localStorage.setItem(LVKEY, JSON.stringify(s)); } catch { /* 不能存就只在這一頁有效 */ } return s;
}
/* 資料庫的內容誰都可能改過，所以每一欄都重新檢查，不直接拿來用 */
function lvClean(t) {
  let o; try { o = JSON.parse(t); } catch { return null; } if (!o || !Array.isArray(o.p)) return null;
  const I = (v, a, b) => clamp(int(v, a), a, b), seen = new Set(), call = c => Array.isArray(c) ? [I(c[0], 1, 60), I(c[1], 1, 6)] : null;
  const p = o.p.filter(x => x && /^[a-z0-9]{10}$/.test(x.id) && !seen.has(x.id) && seen.add(x.id)).slice(0, LVMAX).map(x => ({ id: String(x.id), n: String(x.n || '？').slice(0, 8), k: I(x.k, 0, 6), l: I(x.l, 0, 999), j: x.j ? 1 : 0, c: call(x.c) }));
  const q = o.o || {}, G = { id: String(o.id).replace(/\W/g, '').slice(0, 12), rd: I(o.rd, 0, 99999), s: ['lobby', 'call', 'open', 'late', 'end'].includes(o.s) ? o.s : 'lobby', o: { k: I(q.k, 3, 6), elim: !!q.elim, keep: !!q.keep, sec: LVSEC.includes(q.sec) ? q.sec : 0 }, p, t: I(o.t, 0, Math.max(0, p.length - 1)), by: I(o.by, -1, Math.max(0, p.length - 1)), pure: !!o.pure, b: null };
  G.y = Array.isArray(o.y) ? o.y.filter(x => p.some(y => y.id === x)).slice(0, LVMAX) : []; if (o.b && o.b.q) G.b = { q: I(o.b.q, 1, 60), f: I(o.b.f, 1, 6), w: I(o.b.w, 0, Math.max(0, p.length - 1)) };
  if (G.s === 'call' && lvAlive(G).length < 2) G.s = 'lobby'; if ((G.s === 'open' && !G.b) || ((G.s === 'open' || G.s === 'late') && G.by < 0)) G.s = 'lobby'; if (G.s === 'call' && !G.p[G.t].k) G.t = lvNextI(G, G.t); return G;
}
const lvMap = m => { const o = {}; for (const k in m || {}) if (/^[a-z0-9]{10}$/.test(k) && typeof m[k] === 'string') o[k] = m[k].slice(0, 120); return o; };
async function lvHash(G, rd, pid, d, s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode([G.id, rd, pid, d.join(''), s].join('|'))); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
const lvMe = () => lvNet && lvNet.G ? lvNet.G.p.findIndex(x => x.id === lvNet.pid) : -1;
const lvHas = (m, G, x) => (m[x.id] || '').startsWith(G.rd + ':');
/* 還在等誰：擲骰（鎖碼）、開杯（公開），或輪到的那個人 */
function lvMissing(N) { const G = N.G, a = lvAlive(G); return G.s === 'call' ? a.filter(x => !lvHas(N.c, G, x)) : G.s === 'open' ? a.filter(x => !lvHas(N.r, G, x)) : []; }
let lvLib = null;
function lvLoad() {
  return lvLib || (lvLib = new Promise((ok, no) => { const s = document.createElement('script'), v = (document.querySelector('script[src^="liar.js"]') || { src: '' }).src.split('?')[1]; s.src = 'liar-net.js' + (v ? '?' + v : ''); s.onload = () => ok(LiarNet); s.onerror = () => { lvLib = null; s.remove(); no(Object.assign(new Error('load'), { code: 'unavailable' })); }; document.head.append(s); }));
}
const lvErr = e => e && e.code === 'permission-denied' ? 'deny' : 'off';
function lvSay(e) { if (e && e.say) toast(e.say); else if (lvErr(e) === 'deny') toast('連線功能還沒開通，先玩另外兩種'); else toast('連不上網路，請再試一次'); }
const lvNo = say => Object.assign(new Error(say), { say });

/* 讀最新的房間 → 改 → 寫回；兩個人同時按也不會互相蓋掉。fn 回傳 false 表示不用改 */
async function lvTx(fn, code = lvNet && lvNet.code) {
  const L = await lvLoad(); return L.tx(code, d => {
    const G = d && lvClean(d.g); if (!G) throw lvNo('這個房間已經關了');
    const x = { G, c: lvMap(d.c), r: lvMap(d.r) }, rd = G.rd; if (fn(x) === false) return null;
    if (G.rd !== rd) { x.c = {}; x.r = {}; } return { g: JSON.stringify(G), c: x.c, r: x.r, v: (int(d.v, 0) + 1) % 1e9 };
  });
}
/* 前一個動作還在送，就排在後面，不把按下去的動作丟掉；每個動作寫入前都會重新檢查合不合規則 */
let lvLine = Promise.resolve();
const lvDo = fn => { const N = lvNet; return lvLine = lvLine.then(() => lvNet === N ? lvDoNow(fn) : null); };
async function lvDoNow(fn) { lvBusy = true; try { await lvTx(fn); lvPoll(); } catch (e) { lvSay(e); } lvBusy = false; lvRedraw(); }
const lvNick = () => { const a = $('#lnick'); if (a) lS().nick = a.value.trim().slice(0, 8); if (!lS().nick) { toast('先取一個綽號'); if (a) a.focus(); return false; } return true; };
async function lvCreate() {
  if (lvBusy || !lvNick()) return; lvBusy = true; const pid = lvStore().pid, n = lS().nick;
  try {
    const L = await lvLoad(); let code = '';
    for (let i = 0; i < 6 && !code; i++) {
      const c = String(10000 + ri(90000)), G = { id: Array.from({ length: 12 }, () => ri(36).toString(36)).join(''), rd: 0, s: 'lobby', o: { k: 5, elim: false, keep: false, sec: 10 }, p: [{ id: pid, n, k: 0, l: 0, j: 0, c: null }], t: 0, by: -1, b: null, pure: false };
      if (await L.tx(c, (d, at) => d && Date.now() - at < 6 * 36e5 && (lvClean(d.g) || { p: [] }).p.length ? null : { g: JSON.stringify(G), c: {}, r: {}, v: 1 })) code = c;
    }
    if (!code) throw new Error('full'); location.hash = 'liar/' + code;
  } catch (e) { lvSay(e); } lvBusy = false; lvRedraw();
}
function lvEnter(code) {
  lvLeave(); const N = lvNet = { code, pid: lvStore().pid, st: 'load', G: null, c: {}, r: {}, ver: {}, chg: Date.now(), t0: Date.now(), un: null, qr: '' }; lvStore({ t: Date.now() }); lvPick = null; lvPeek = true;
  lvLoad().then(L => {
    if (lvNet !== N) return; N.qr = L.qr(location.href.split('#')[0].split('?')[0] + '#liar/' + code);
    N.un = L.watch(code, (d, at) => { if (lvNet === N) lvSnap(N, d, at); }, e => { if (lvNet === N) { N.st = lvErr(e); lvRedraw(); } });
  }).catch(e => { if (lvNet === N) { N.st = lvErr(e); lvRedraw(); } });
}
function lvLeave() { if (lvNet && lvNet.un) lvNet.un(); lvNet = null; }
/* 監聽可能無聲停住（手機切去相機、鎖螢幕、換網路），所以等別人時另外定時讀一次；越久沒動靜讀得越疏 */
const lvSig = d => d ? JSON.stringify([d.g, lvMap(d.c), lvMap(d.r)].map(x => typeof x === 'string' ? x : Object.entries(x).sort())) : '';
async function lvPoll(N = lvNet) {
  if (!N || N.polling || !lvLib) return; N.polling = true;
  try { const n = N.sn, L = await lvLib, [d, at] = await L.read(N.code);
    /* 讀的途中監聽已經送來新的，就以監聽為準；內容一樣時，只補做沒成功的步驟 */
    if (lvNet === N && N.sn === n) { if (lvSig(d) !== N.sig) { N.dead = true; lvSnap(N, d, at); L.kick().catch(() => {}); } else if (N.G) lvStep(N).catch(() => { N.sent = ''; }); } } catch { /* 下次再讀 */ }
  N.polling = false; N.pn = (N.pn || 0) + 1; N.pt = Date.now();
}
['pageshow', 'online', 'focus'].forEach(k => addEventListener(k, () => lvPoll()));
document.addEventListener('visibilitychange', () => { if (!document.hidden) lvPoll(); });
function lvSnap(N, d, at) {
  if (d && /^\{"bd":1,/.test(d.g)) { toast('這是棋藝館的房間'); location.hash = 'chess/' + N.code; return; }
  if (d && /^\{"mj":1,/.test(d.g)) { toast('這是麻將的房間'); location.hash = 'mj/' + N.code; return; }
  const sig = lvSig(d); N.sn = (N.sn || 0) + 1; if (sig !== N.sig) { N.sig = sig; N.pn = 0; N.pt = Date.now(); }
  const o = N.G, om = o ? N.turn : '', G = d && Date.now() - at < 12 * 36e5 ? lvClean(d.g) : null;
  if (!G || !G.p.length) { N.st = 'none'; N.G = null; return lvRedraw(); }
  const key = lvKey(G), c = lvMap(d.c), r = lvMap(d.r);
  const cr = JSON.stringify([c, r, G.y]); if (N.key !== key || cr !== N.cr) N.chg = Date.now(); N.cr = cr;
  if (!o || o.rd !== G.rd || o.s !== G.s) { N.ver = {}; lvPeek = true; } if (N.key !== key) lvPick = null;
  Object.assign(N, { st: 'ok', G, c, r, key }); const me = lvMe(); if (me >= 0) lvStore({ code: N.code, t: Date.now() });
  const my = G.s === 'call' && me === G.t && !lvMissing(N).length; N.turn = my ? key : '';
  if (my && om !== key) { beep(660, 0, .12); beep(880, .13, .16); if (navigator.vibrate) navigator.vibrate(120); } if (o && o.s === 'call' && G.s === 'open') N.live = G.rd; if (G.s !== 'call' && lvIs('roll')) lvStop(); if (G.s !== 'open' && lvIs('open')) lvStop(); if (o && o.s === 'call' && G.s === 'late') lvSfx(false);
  if (lvJoinSoon) { lvJoinSoon = false; if (me < 0) lvSit(); }
  lvStep(N).catch(e => { N.sent = ''; console.warn('liar', e && e.code); }); lvRedraw();
}
/* 自動的步驟：新一輪擲骰並送出鎖碼；開杯時公開；核對大家的骰子 */
async function lvStep(N) {
  const G = N.G, me = G.p[lvMe()], L = await lvLoad();
  if (me && me.k && G.s === 'call' && !lvHas(N.c, G, me) && N.sent !== 'c' + G.rd) {
    N.sent = 'c' + G.rd; let s = lvStore().sec;
    if (!s || s.id !== G.id || s.rd !== G.rd || s.d.length !== me.k) { s = { id: G.id, rd: G.rd, d: lvRollN(me.k), s: [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('') }; lvStore({ sec: s }); const d = lvSort(s.d); lvPlay('roll', d.length, d); lvRedraw(); }
    await L.put(N.code, 'c', N.pid, G.rd + ':' + await lvHash(G, G.rd, N.pid, s.d, s.s));
  }
  if (me && me.k && G.s === 'open' && !lvHas(N.r, G, me) && N.sent !== 'r' + G.rd) {
    const s = lvOwn(N); if (s) { N.sent = 'r' + G.rd; await L.put(N.code, 'r', N.pid, [G.rd, s.join(''), lvStore().sec.s].join(':')); }
  }
  if (G.s === 'open' && !lvMissing(N).length && !N.ver.done) {
    const dice = {}, bad = [];
    for (const x of lvAlive(G)) { const [, a = '', salt = ''] = N.r[x.id].split(':'), d = /^[1-6]+$/.test(a) ? [...a].map(Number).slice(0, 6) : []; dice[x.id] = d; if (d.length !== x.k || G.rd + ':' + await lvHash(G, G.rd, x.id, d, salt) !== N.c[x.id]) bad.push(x.id); }
    if (lvNet === N && N.G === G) { N.ver = { done: true, dice, bad }; if (N.live === G.rd) { N.live = 0; lvOpenPlay(G); } else lvWinAt = 1; lvRedraw(); }
  }
}
function lvOwn(N) { const s = lvStore().sec; return s && N.G && s.id === N.G.id && s.rd === N.G.rd && Array.isArray(s.d) ? s.d : null; }
function lvSlow(N) { const G = N.G; if (!G || lvMe() < 0) return []; const m = lvMissing(N), w = Date.now() - N.chg; if (!m.length && (G.s === 'open' || G.s === 'late')) return w > 40e3 ? lvUnready(G) : []; return m.length ? (w > 40e3 ? m : []) : G.s === 'call' && w > 180e3 ? [G.p[G.t]] : []; }
/* 限時：自己的倒數從這支手機真的顯示「輪到我」才開始；別人的手機多等 10 秒以上才代判，避免網路慢的人被冤枉 */
const LVGRACE = 10e3;
function lvTimer(N) {
  const G = N.G; if (!G || G.s !== 'call' || !G.o.sec || lvMissing(N).length) { N.tk = ''; return; }
  const me = lvMe(), mine = me === G.t, now = Date.now();
  if (N.tk !== N.key) { if (mine && (document.hidden || lvIs('roll'))) return; N.tk = N.key; N.tt = now; N.lt = ''; }
  lvClockUp(G, N.tt, mine);
  if (me < 0 || !G.p[me].k || N.lt === N.key || lvBusy || now - N.tt < G.o.sec * 1e3 + (mine ? 300 : LVGRACE + me * 1500)) return;
  const key = N.lt = N.key; lvDo(x => { if (lvKey(x.G) !== key) return false; lvLate(x.G); }).then(() => { if (N.key === key) setTimeout(() => { N.lt = ''; }, 4000); });
}
const lvKey = G => [G.rd, G.s, G.t, G.b && G.b.q, G.b && G.b.f, G.p.length].join();
function lvNetTick() {
  const N = lvNet; if (N.st === 'load' && Date.now() - N.t0 > 15e3) { N.st = 'off'; lvRedraw(); }
  if (!document.hidden && (N.G || N.st === 'load') && Date.now() - (N.pt || N.t0) > (N.dead ? [2e3, 3e3, 4e3, 6e3, 1e4] : [3e3, 5e3, 8e3, 12e3, 2e4])[Math.min(N.pn || 0, 4)]) lvPoll(N);
  lvTimer(N);
  const k = N.G ? lvSlow(N).map(x => x.id).join() : ''; if (k !== (N.slow || '')) { N.slow = k; lvRedraw(); }
}
/* 拿掉離開或沒反應的人；他有在這一輪裡，就整輪重擲 */
function lvDrop(G, ids) {
  const old = G.p.map(y => y.id), on = lvOn(G), inGame = G.p.some(y => ids.includes(y.id) && y.k), at = id => Math.max(0, G.p.findIndex(y => y.id === id));
  let i = G.t; for (let j = 0; j < old.length && ids.includes(old[i]); j++) i = (i + 1) % old.length;
  G.p = G.p.filter(y => !ids.includes(y.id)); if (!on) { G.t = 0; return; }
  if (lvAlive(G).length < 2) { G.s = G.o.elim && G.p.length ? 'end' : 'lobby'; G.b = null; G.t = 0; G.rd++; } else if (inGame) lvRound(G, at(old[i]));
  else { G.t = at(old[i]); if (G.b) G.b.w = at(old[G.b.w]); if (G.by >= 0) G.by = at(old[G.by]); }
}
const lvDropTx = ids => ({ G }) => { if (!G.p.some(y => ids.includes(y.id))) return false; lvDrop(G, ids); };

function lvNetView() {
  const N = lvNet, back = '<button data-a="lout">回吹牛首頁</button>';
  if (N.st === 'load') return `<div class="lpass"><p class="lwait">正在連到房間 ${N.code}……</p>${back}</div>`;
  if (N.st === 'deny') return `<div class="lpass"><h1>連線功能還沒開通</h1><p>先玩「跟電腦玩」或「輪流傳一支手機」。</p>${back}</div>`;
  if (N.st === 'off') return `<div class="lpass"><h1>連不上房間</h1><p>請檢查網路，再試一次。</p><div class="row"><button class="go" data-a="lretry">再試一次</button>${back}</div></div>`;
  if (N.st === 'none') return `<div class="lpass"><h1>找不到房間 ${N.code}</h1><p>房號可能打錯了，或是房間已經關了。</p>${back}</div>`;
  const G = N.G, me = lvMe(), host = me === 0, hd = `<div class="row lhd"><b>房號 ${N.code}</b><small>${G.p.length} 人</small><button class="lite" data-a="lshare">邀人加入</button><button class="lite" data-a="lsync">更新畫面</button></div>`;
  const join = me >= 0 ? '' : G.p.length >= LVMAX ? '<p class="lwait">房間滿了，可以在這裡看。</p>' : `<form class="ljn" data-a="lsit"><label class="lnick">你的綽號（不要用真名）<input id="lnick" maxlength="8" value="${esc(lS().nick)}" autocomplete="off" placeholder="最多 8 個字"></label><button class="go">加入${lvOn(G) ? (G.o.elim ? '，下一場開始玩' : '，下一輪開始玩') : ''}</button></form>`;
  const out = me >= 0 ? '<button class="lite" data-a="lbye">離開房間</button>' : '<button class="lite" data-a="lout">回吹牛首頁</button>';
  if (G.s === 'lobby') return `<div class="llob"><div class="lqr">${N.qr}<small>掃描加入</small></div><div class="lcode"><small>房號</small><b>${N.code}</b><small>在「吹牛」選「連線」，輸入房號</small></div></div>
  <ul class="lseat">${G.p.map((x, i) => `<li><b>${esc(x.n)}${i === me ? '（我）' : ''}</b><small>${i ? '準備好了' : '房主'}</small>${host && i ? `<button class="lite" data-a="lkick" data-v="${x.id}">請出去</button>` : ''}</li>`).join('')}</ul>${join}
  ${host ? `${lvOpts(G.o)}<div class="row"><button class="go" data-a="lnstart" ${G.p.length < 2 ? 'disabled' : ''}>${G.p.length < 2 ? '等人加入' : `${G.p.length} 個人，開始`}</button>${out}</div>` : `<p class="lwait">${me >= 0 ? `等 ${lvName(G, 0)} 按開始` : ''}</p><p class="dim">${G.o.k} 顆骰子，${G.o.elim ? '輸了少一顆' : '記輸幾次'}，${G.o.keep ? '1 一直算百搭' : '喊過 1 之後，那一輪 1 不算百搭'}，${G.o.sec ? `限時 ${G.o.sec} 秒` : '不限時'}</p><div class="row">${out}</div>`}${lvRules()}`;
  if (G.s === 'end') return hd + lvEnd(G, host ? '<button class="go" data-a="lnlobby">回房間，再玩一次</button>' + out : `<span class="dim">等 ${lvName(G, 0)} 開下一場</span>${out}`) + join;
  const miss = lvMissing(N), slow = lvSlow(N), sk = slow.length ? `<p class="dim lslow">${slow.some(x => x.id === N.pid) ? '' : `<button class="lite" data-a="lskip" data-v="${slow.map(x => x.id).join()}">${slow.map(x => esc(x.n)).join('、')} 離開了嗎？</button>`}</p>` : '';
  const nx = lvReadyBox(N, out);
  if (G.s === 'late') return hd + lvLateView(G, nx) + join;
  if (G.s === 'open') {
    if (!N.ver.done) return `${hd}${lvBid(G)}<p class="lwait">${lvName(G, G.by)} 抓！${miss.length ? `等 ${miss.map(x => esc(x.n)).join('、')} 開杯……` : '正在數骰子……'}</p>${sk}<div class="row lfoot">${out}</div>`;
    return hd + lvReveal(G, N.ver.dice, N.ver.bad, nx) + join;
  }
  const own = me >= 0 && G.p[me].k ? lvOwn(N) : null, wait = miss.map(x => G.p.indexOf(x));
  if (own && lvIs('roll')) return `${hd}${lvBid(G)}${lvSeats(G, me, wait)}${lvStage()}<div class="row lfoot">${out}</div>`;
  return `${hd}${lvBid(G)}${lvSeats(G, me, wait)}${own ? lvMine(G, own) : me >= 0 && G.p[me].k && !wait.includes(me) ? '<p class="lslow">這支手機找不到這一輪的骰子，請離開房間再加入。</p>' : ''}${wait.length ? '' : lvClock(G, N.tk === N.key ? N.tt : 0)}${own && me === G.t && !wait.length ? lvChooser(G, own) : `<p class="lwait">${wait.length ? '大家擲骰中……' : `等 ${lvName(G, G.t)} 喊`}</p>${me >= 0 && !wait.length && lvCan(G, me) ? lvWaitCatch(G, own) : ''}`}${sk}${join}<div class="row lfoot">${out}${own ? lvProbBox() : ''}</div>`;
}

/* 一輪結束後，每個人按確定才開新的一輪（老師 2027-01-02 的規則）。只等這一輪有玩的人 */
const lvUnready = G => G.s === 'open' || G.s === 'late' ? lvAlive(G).filter(x => !(G.y || []).includes(x.id)) : [];
function lvReadyBox(N, out) {
  const G = N.G, me = G.p[lvMe()], w = lvUnready(G), mine = me && w.includes(me), slow = lvMe() >= 0 && !mine && N.slow ? lvSlow(N).filter(x => x !== me) : [];
  return `${mine ? `<button class="go" data-a="lnnext">確定${w.length > 1 ? '' : '，下一輪'}</button>` : ''}${w.length > (mine ? 1 : 0) ? `<p class="lready">${mine ? '還有' : '等'} ${w.filter(x => x !== me).map(x => esc(x.n)).join('、')} ${mine ? '沒按' : '按確定'}</p>` : ''}${slow.length ? `<button class="lite" data-a="lskip" data-v="${slow.map(x => x.id).join()}">${slow.map(x => esc(x.n)).join('、')} 離開了嗎？</button>` : ''}${me && lvMe() === 0 && !G.o.elim ? '<button data-a="lnstop">到這裡結束</button>' : ''}${out}`;
}
/* 換頁或網址改變時 */
function liarRoute(sub) { lvDirty = false; lvStop(); tnHush(); lvTold = ''; lvSayd = null; if (cur !== 'liar') { lvLeave(); return; } const c = /^[1-9]\d{4}$/.test(sub) ? sub : ''; if (c) { lv = null; lS().kind = 'net'; if (!lvNet || lvNet.code !== c) lvEnter(c); } else lvLeave(); }
function lvMyTurn(x) { const G = x.G, N = lvNet; return G.s === 'call' && G.rd === N.G.rd && G.p[G.t] && G.p[G.t].id === N.pid && lvAlive(G).every(y => lvHas(x.c, G, y)); }
const liarActs = {
  lkind(v) { lS().kind = v; }, ln(v) { lS().n = clamp(int(v, 3), 2, 8); }, llv(v) { lS().lv = clamp(int(v, 1), 0, 2); },
  lelim(v) { lvSet('elim', v === '1'); }, ldice(v) { lvSet('k', clamp(int(v, 5), 3, 6)); }, lsec(v) { lvSet('sec', LVSEC.includes(+v) ? +v : 10); }, lkeep(v) { lvSet('keep', v === '1'); },
  lgo() {
    const s = lS(), ai = s.kind === 'ai', n = ai ? clamp(s.n, 2, 6) : s.n, a = shuffle(MJPPL.map((_, k) => k).filter(k => k !== mjMeA())), G = { id: 'solo' + Date.now(), rd: 0, s: 'call', o: { k: s.k, elim: s.elim, keep: s.keep, sec: LVSEC.includes(s.sec) ? s.sec : 10 }, p: Array.from({ length: n }, (_, i) => ({ id: 'p' + i, a: i ? a[i - 1] : mjMeA(), n: ai ? (i ? MJPPL[a[i - 1]].n : '我') : s.names[i], k: s.k, l: 0, j: 0, c: null, ai: ai && i > 0 })), t: 0, by: -1, b: null, pure: false };
    lv = { kind: s.kind === 'ai' ? 'ai' : 'pass', G }; lvStart(G, ri(n)); lvDeal(); $('#m').scrollTop = 0;
  },
  lquit() { lvStop(); tnHush(); lv = null; }, lpeek() { lvPeek = !lvPeek; }, lshow() { lv.hide = false; if (!lv.seen[lv.G.t]) lvShowRoll(lv.G.t); }, lskipan() { lvStop(true); },
  lface(v) { if (lvPick) lvPick.f = +v; }, lpick(v, b) { lvPick = { q: +v, f: +b.dataset.s }; }, lqty(v) { if (lvPick) lvPick.q += +v; },
  lcall() {
    if (!lvPick) return; const { q, f } = lvPick;
    if (lvNet) return void lvDo(x => { if (x.G.s === 'open' && x.G.rd === lvNet.G.rd && x.G.p[x.G.by].id !== lvNet.pid) throw lvNo(`${x.G.p[x.G.by].n} 先抓了`); if (x.G.s === 'late' && x.G.rd === lvNet.G.rd) throw lvNo('時間到了'); if (!lvMyTurn(x) || !lvLegal(x.G, q, f)) return false; lvCall(x.G, q, f); });
    if (lv && lvLegal(lv.G, q, f)) { lvCall(lv.G, q, f); lvTurnDone(); }
  },
  lcatch(v) {
    const N = lvNet; if (N) {
      const b = N.G.b, rd = N.G.rd; if (!b) return;
      return void lvDo(x => {
        const G = x.G, i = G.p.findIndex(y => y.id === N.pid); if (G.rd !== rd) throw lvNo('這一輪已經結束了');
        if (G.s === 'late') throw lvNo('時間到了');
        if (G.s === 'open') { if (G.by === i) return false; throw lvNo(`${G.p[G.by].n} 先抓了`); }
        if (!G.b || G.b.q !== b.q || G.b.f !== b.f) throw lvNo(`慢了一步，${G.b ? G.p[G.b.w].n + ' 已經喊 ' + G.b.q + ' 個 ' + G.b.f : '這一輪重擲了'}`);
        if (!lvCan(G, i)) return false; lvCatch(G, i);
      });
    }
    const i = v === undefined ? (lv.kind === 'ai' ? 0 : lv.G.t) : +v; if (lv && lvCan(lv.G, i)) { lvCatch(lv.G, i); lvTurnDone(); }
  },
  lnext() { lvAfter(lv.G, lvLoser(lv.G, lv.dice)); if (lv.G.s === 'call') lvDeal(); else ding(); $('#m').scrollTop = 0; },
  lstop() { lv.G.p[lvLoser(lv.G, lv.dice)].l++; lv.G.s = 'end'; ding(); },
  lnew() { lvCreate(); }, ljoin() { if (!lvNick()) return; const c = ($('#lcode').value.match(/\d/g) || []).join(''); if (!/^[1-9]\d{4}$/.test(c)) return toast('房號是 5 位數字'); lvJoinSoon = true; document.activeElement.blur(); location.hash = 'liar/' + c; },
  lsync() { lvPoll(); },
  lback() { location.hash = 'liar/' + lvStore().code; }, lout() { location.hash = 'liar'; }, lretry() { lvEnter(lvNet.code); },
  lsit() { if (lvNick()) { document.activeElement.blur(); lvSit(); } },
  lbye() { const N = lvNet; lvTx(lvDropTx([N.pid]), N.code).catch(() => { /* 離線就直接離開 */ }); const s = lvStore(); delete s.code; try { localStorage.setItem(LVKEY, JSON.stringify(s)); } catch { /* 同上 */ } location.hash = 'liar'; },
  lkick(v) { lvDo(lvDropTx([v])); },
  lskip(v) { const n = v.split(',').map(id => lvNet.G.p.find(x => x.id === id)).filter(Boolean).map(x => esc(x.n)).join('、'); if (n) dlg(`<div><h2>讓 ${n} 離開這一局？</h2><p>${lvUnready(lvNet.G).length && !lvMissing(lvNet).length ? '這一輪的輸贏照算，不再等他按確定。之後還可以再加入。' : '這一輪會作廢，其他人重新擲骰。之後還可以再加入。'}</p><div class="row"><button class="go" data-a="dclose">再等一下</button><button data-a="lskipok" data-v="${esc(v)}">讓他離開</button></div></div>`); },
  lskipok(v) { $('#dlg').close(); if (!lvMissing(lvNet).length && lvUnready(lvNet.G).length) return lvNetNext(false, v.split(',')); const rd = lvNet.G.rd, key = lvNet.key; lvDo(x => { const G = x.G; if (G.rd !== rd || lvKey(G) !== key) return false; const miss = v.split(',').filter(id => { const p = G.p.find(y => y.id === id); return p && !(G.s === 'call' ? lvHas(x.c, G, p) && G.p[G.t] !== p : lvHas(x.r, G, p)); }); return miss.length ? lvDropTx(miss)(x) : false; }); },
  lnstart() { lvDo(({ G }) => { if (G.s !== 'lobby' || G.p.length < 2 || G.p[0].id !== lvNet.pid) return false; lvStart(G, ri(G.p.length)); }); },
  lnlobby() { lvDo(({ G }) => { if (G.s !== 'end') return false; G.s = 'lobby'; G.rd++; G.b = null; G.p.forEach(x => { x.k = 0; x.j = 0; }); }); },
  lnnext() { lvNetNext(false); }, lnstop() { lvNetNext(true); },
  lshare() { const N = lvNet; dlg(`<div><h2>房號 ${N.code}</h2><div class="lqr big">${N.qr}</div><div class="row"><button data-a="lcopy">複製連結</button><button data-a="dclose">關閉</button></div></div>`); }, lcopy() { copy(location.href); }
};
function lvSet(k, v) { if (lvNet) lvDo(({ G }) => { if (G.s !== 'lobby' || G.p[0].id !== lvNet.pid) return false; G.o[k] = v; }); else lS()[k] = v; }
/* 按確定：記下來，最後一個人按了就開新的一輪；gone 是確認已經離開的人 */
function lvNetNext(stop, gone = []) { const N = lvNet, st = N.G.s, r = (st === 'late' || N.ver.done) && { lose: lvLoser(N.G, N.ver.dice, N.ver.bad) }, rd = N.G.rd; if (r) lvDo(({ G }) => { if (G.s !== st || G.rd !== rd) return false; if (stop) { if (!G.p[0] || G.p[0].id !== N.pid) return false; G.p[r.lose].l++; G.s = 'end'; return; } gone = gone.filter(id => lvUnready(G).some(x => x.id === id)); if (!gone.length) { if (!lvUnready(G).some(x => x.id === N.pid)) return false; G.y = [...(G.y || []), N.pid]; } if (lvUnready(G).some(x => !gone.includes(x.id))) { /* 還有別人沒按，離開的人先當作按過 */ G.y.push(...gone); return; } lvAfter(G, r.lose); if (gone.length) lvDrop(G, gone); }); }
function lvSit() { const N = lvNet, n = lS().nick; lvDo(({ G }) => { if (G.p.some(x => x.id === N.pid)) return false; if (G.p.length >= LVMAX) throw lvNo('房間滿了'); let m = n, i = 2; while (G.p.some(x => x.n === m)) m = n.slice(0, 7) + i++; G.p.push({ id: N.pid, n: m, k: 0, l: 0, j: lvOn(G) ? 1 : 0, c: null }); }); }
const liarEdits = { lprob: e => { lS().prob = e.checked; }, lhelp: e => { lS().help = e.checked; } };
document.addEventListener('input', e => { const t = e.target; if (t.id === 'lnick') lS().nick = t.value.trim().slice(0, 8); else if (t.dataset.ln) lS().names[+t.dataset.ln] = t.value.trim().slice(0, 8) || `玩家 ${+t.dataset.ln + 1}`; else return; save(); });
