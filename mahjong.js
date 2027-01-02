'use strict';
/* 台灣麻將的畫面與連線。規則、台數、電腦對手在 mahjong-rule.js。
   連線時由一支手機（房主）發牌：牌牆和全部手牌只在那支手機裡；寫進資料庫的是大家都看得到的部分，
   加上各自的手牌（用只有兩支手機知道的金鑰加密）。別人按的動作也加密後寫進去，由房主照規則處理。
   房間和吹牛共用 liar/{房號} 這種文件與 liar-net.js（tx、put、read、watch、kick、qr），所以不必改資料庫規則。 */
const mjFresh = () => ({ kind: 'ai', lv: 1, rd: 1, sp: 1, sec: 30, tip: true, nick: '', up: false, me: -1, foe: [], talk: true });
const MJREL = ['我', '下家', '對家', '上家'], MJSEC = [0, 20, 30, 60], MJSP = [1900, 1150, 450];
const mS = () => S.mj;
let mj = null;       /* 跟電腦玩的這一局：{ G, at } */
let mjNet = null;    /* 連線房間 */
let mjSel = null, mjOldQ = '', mjDirty = false, mjWait = false, mjFreshTile = false, mjAt = 0, mjQt = 0, mjSay = null, mjSaid = '', mjIdle = '';

/* ---------- 從格物仙境打開（?from=xianjing）---------- */
/* 仙境用 iframe 嵌入：藏起百寶箱外框，離開時通知仙境；每局（一次胡牌或流局）算一筆積分。
   積分格式由仙境那邊訂，改之前要先和仙境說。mode:'cpu' 的 level 是電腦程度 1～3；'online' 是同桌真人數 2～4。 */
const MJXJ = new URLSearchParams(location.search).get('from') === 'xianjing', MJXJO = 'https://ckboy7788.github.io', MJXJU = MJXJO + '/shiban-sect/', MJPTS = [1, 3, 6, 10], MJSC = 'ck-game-scores', MJRUN = 'ck-mj-run';
let mjScored = null; if (MJXJ) document.body.classList.add('xj');
const mjTell = o => { if (MJXJ && parent !== window) parent.postMessage(o, MJXJO); };
function mjHome() { if (parent !== window) mjTell({ type: 'ck-game-exit', v: 1 }); else location.href = MJXJU; }
const mjGet = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, mjPutL = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 不能存就算了 */ } };
/* 這一局從什麼時候開始、自己動了幾手；存起來，重新整理也接得上 */
function mjRun(P) { const k = P.id + '-' + P.hn; let u = mjGet(MJRUN); if (!u || u.k !== k) u = { k, t: Date.now(), m: 0, lv: 2 }; if (mj) u.lv = Math.min(u.lv, mS().lv); return u; }
function mjMoved() { const V = mjV(); if (V && V.i >= 0) { const u = mjRun(V.P); u.m++; mjPutL(MJRUN, u); } }
function mjScore(V) {
  const { P, i } = V; if (i < 0) return; if (P.s === 'turn' || P.s === 'claim') { mjScored = null; mjPutL(MJRUN, mjRun(P)); return; } if (P.s !== 'end' || !P.res) return;
  const id = `mj-${P.id}-${P.hn}-${i}`, L = (Array.isArray(mjGet(MJSC)) ? mjGet(MJSC) : []), old = L.find(x => x && x.id === id); if (old) { mjScored = old; return; }
  const u = mjRun(P), secs = clamp(Math.round((Date.now() - u.t) / 1000), 0, 86400), men = P.p.filter(p => !p.ai).length; if (P.p[i].au || u.m < 3 || secs < 20) { mjScored = { id, no: 1 }; return; }
  const mode = mjNet && men > 1 ? 'online' : 'cpu', level = mode === 'online' ? men : clamp(mj ? u.lv : P.o.lv, 0, 2) + 1, result = P.res.w.some(w => w.i === i) ? 'win' : P.res.w.length ? 'lose' : 'draw', p = MJPTS[level - 1];
  mjScored = { type: 'ck-game-score', v: 1, game: 'mahjong', result, mode, level, points: result === 'win' ? p : result === 'draw' ? Math.floor(p / 2) : 0, moves: u.m, secs, id };
  mjPutL(MJSC, [...L, mjScored].slice(-50)); mjTell(mjScored);
}
const mjXjBtn = () => MJXJ ? '<button data-a="mjhome">回仙境</button>' : '';

/* ---------- 牌面 ---------- */
function mjFaces() {
  const ci = (x, y, r, a, b) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${a}"/><circle cx="${x}" cy="${y}" r="${r * .62}" fill="#fffdf2"/><circle cx="${x}" cy="${y}" r="${r * .36}" fill="${b || a}"/>`;
  const B = '#16468c', R = '#b8231c', G = '#14743a', bar = (x, y, c, h = 20, t = '') => `<g ${t}><rect x="${x - 4}" y="${y - h / 2}" width="8" height="${h}" rx="3.5" fill="${c}"/><path d="M${x - 4} ${y}h8" stroke="#fffdf2" stroke-width="1.6"/></g>`;
  const pin = [
    `<circle cx="30" cy="38" r="21" fill="${G}"/><circle cx="30" cy="38" r="16" fill="#fffdf2"/><circle cx="30" cy="38" r="12" fill="${R}"/><circle cx="30" cy="38" r="5" fill="#fffdf2"/>`,
    ci(30, 21, 13, B) + ci(30, 55, 13, G), ci(15, 17, 10, B) + ci(30, 38, 10, R) + ci(45, 59, 10, G), ci(17, 20, 11, B) + ci(43, 20, 11, G) + ci(17, 56, 11, G) + ci(43, 56, 11, B),
    ci(15, 17, 9.5, B) + ci(45, 17, 9.5, G) + ci(30, 38, 9.5, R) + ci(15, 59, 9.5, G) + ci(45, 59, 9.5, B), ci(18, 15, 9.5, G) + ci(42, 15, 9.5, G) + ci(18, 39, 9.5, R) + ci(42, 39, 9.5, R) + ci(18, 61, 9.5, R) + ci(42, 61, 9.5, R),
    ci(13, 12, 7.5, G) + ci(30, 20, 7.5, G) + ci(47, 28, 7.5, G) + ci(19, 46, 8.5, R) + ci(41, 46, 8.5, R) + ci(19, 65, 8.5, R) + ci(41, 65, 8.5, R),
    [12, 29, 46, 63].map(y => ci(19, y, 8, B) + ci(41, y, 8, B)).join(''), [[15, G], [38, R], [61, B]].map(([y, c]) => [12, 30, 48].map(x => ci(x, y, 8.3, c)).join('')).join('')];
  const sou = [
    `<path d="M30 66V44" stroke="${G}" stroke-width="5"/><path d="M14 68h32" stroke="${G}" stroke-width="4" stroke-linecap="round"/><path d="M19 30c-8 16 2 24 14 22 12-1 17-12 13-24-6 6-12 2-27 2z" fill="${G}"/><path d="M46 28c5-4 8-10 7-16-5 4-10 8-12 15M50 36c4-1 6-4 7-9" fill="none" stroke="${B}" stroke-width="3.5" stroke-linecap="round"/><circle cx="20" cy="21" r="9" fill="${R}"/><circle cx="18" cy="19" r="2.2" fill="#fff"/><path d="m11 20-8 3 8 3z" fill="#d79a1e"/><path d="M27 38c5 4 11 3 14-3" stroke="#fffdf2" stroke-width="2.5" fill="none"/>`,
    bar(30, 22, G, 26) + bar(30, 54, B, 26), bar(30, 22, G, 26) + bar(18, 54, B, 26) + bar(42, 54, B, 26), [18, 42].map((x, i) => bar(x, 22, i ? B : G, 26) + bar(x, 54, i ? G : B, 26)).join(''),
    bar(15, 21, G, 24) + bar(45, 21, B, 24) + bar(30, 38, R, 26) + bar(15, 55, B, 24) + bar(45, 55, G, 24), [14, 30, 46].map(x => bar(x, 22, G, 26) + bar(x, 54, B, 26)).join(''),
    bar(30, 13, R, 18) + [14, 30, 46].map(x => bar(x, 37, x === 30 ? B : G, 20) + bar(x, 61, x === 30 ? B : G, 20)).join(''),
    [[12, 0], [48, 0]].map(([x]) => bar(x, 22, G, 26) + bar(x, 55, B, 26)).join('') + bar(24, 22, G, 24, 'transform="rotate(-28 24 22)"') + bar(36, 22, G, 24, 'transform="rotate(28 36 22)"') + bar(24, 55, B, 24, 'transform="rotate(28 24 55)"') + bar(36, 55, B, 24, 'transform="rotate(-28 36 55)"'),
    [14, 38, 62].map(y => bar(14, y, G, 20) + bar(30, y, R, 20) + bar(46, y, B, 20)).join('')];
  const tx = (s, y, z, c) => `<text x="30" y="${y}" text-anchor="middle" font-size="${z}" font-weight="700" fill="${c}">${s}</text>`;
  const f = [...[...'一二三四五六七八九'].map(s => tx(s, 34, 34, '#17264f') + tx('萬', 69, 34, R)), ...pin, ...sou, ...[...'東南西北'].map(s => tx(s, 54, 48, '#17264f')), tx('中', 54, 48, R), tx('發', 54, 48, G), `<rect x="11" y="12" width="38" height="52" rx="3" fill="none" stroke="${B}" stroke-width="4"/><rect x="18" y="19" width="24" height="38" rx="2" fill="none" stroke="${B}" stroke-width="2"/>`,
    ...[...'春夏秋冬梅蘭菊竹'].map((s, i) => { const c = i < 4 ? R : B, k = i < 4 ? '#e08a2c' : '#7a4fb0'; return `<g fill="${k}">${[0, 72, 144, 216, 288].map(a => `<circle cx="44" cy="10" r="4.4" transform="rotate(${a} 44 16)"/>`).join('')}</g><circle cx="44" cy="16" r="3.4" fill="#fff3b0"/><text x="14" y="23" text-anchor="middle" font-size="20" font-weight="700" fill="${c}">${i % 4 + 1}</text>` + tx(s, 66, 40, c); })];
  const d = document.createElement('div'); d.id = 'mjfaces'; d.innerHTML = `<svg width="0" height="0" aria-hidden="true"><defs><linearGradient id="mtg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffffb"/><stop offset=".7" stop-color="#fdf8e6"/><stop offset="1" stop-color="#efe5c8"/></linearGradient></defs>${f.map((s, i) => `<symbol id="mt${i}" viewBox="0 0 60 88"><rect x=".5" y="6" width="59" height="81.5" rx="8" fill="#b9781f"/><rect x=".5" y="4" width="59" height="78" rx="8" fill="#cfc3a2"/><rect x=".5" y=".5" width="59" height="75.500" rx="8" fill="url(#mtg)" stroke="#8d8468" stroke-width="1"/>${s}</symbol>`).join('')}<symbol id="mtb" viewBox="0 0 60 88"><rect x=".5" y="6" width="59" height="81.5" rx="8" fill="#a99f82"/><rect x=".5" y="4" width="59" height="78" rx="8" fill="#f2ead0"/><rect x=".5" y=".5" width="59" height="75.500" rx="8" fill="#dd9c38" stroke="#8a5713" stroke-width="1"/><path d="M15 1v74M30 1v74M45 1v74" stroke="#c07f20" stroke-width="2"/><path d="M6 8h48" stroke="#f6cb7d" stroke-width="3" stroke-linecap="round"/></symbol></svg>`; document.body.append(d);
}
const mjTile = (t, c = '') => `<svg class="mt ${c}" viewBox="0 0 60 88" role="img" aria-label="${t < 0 ? '蓋著的牌' : MJNAME[t]}"><use href="#mt${t < 0 ? 'b' : t}"/></svg>`;
const mjTiles = (a, c) => a.map(t => mjTile(t, c)).join('');
/* 吃碰槓：拿來的那張放中間；暗槓別人看是蓋著的 */
const mjMeld = m => { const t = mjMt(m); if (m[0] === 'a') return `<span class="mm">${mjTile(-1)}${t.length ? mjTile(t[0]) + mjTile(t[0]) : mjTile(-1) + mjTile(-1)}${mjTile(-1)}</span>`; if (m[0] === 'c') return `<span class="mm">${mjTiles([t[1], t[0], t[2]])}</span>`; return `<span class="mm">${mjTiles(t)}</span>`; };

/* ---------- 現在看得到的牌局 ---------- */
function mjV() {
  if (mj) return { P: mjPub(mj.G), me: mjPriv(mj.G, 0), i: 0 };
  const N = mjNet; if (!N || !N.P) return null; const i = N.P.p.findIndex(p => p.id === N.pid);
  return { P: N.P, i, me: i < 0 ? null : N.host ? mjPriv(N.G, i) : N.me && N.me.q === N.P.q ? N.me : null };
}
const mjName = (P, j, i) => j === i ? '我' : P.p[j].n;
const mjCan = V => { const N = mjNet; return V.me && V.me.op && !(N && N.pend && N.pend.q === V.P.q) ? V.me.op : null; };
/* 這一步要不要嗆聲；胡牌就播動畫的聲音。有人正在說話就不插嘴，吃碰槓例外 */
const mjNm = V => j => j === V.i ? '我' : V.P.p[j].n;
function mjSay1(j, a, k, n, up) { const r = tnTalk(a, k, n, up); if (r) mjSay = { j, t: r.t, at: Date.now(), ms: Math.max(2600, r.ms + 300) }; }
function mjSpeak(V, first) {
  const P = V.P; tnReady(P.p.map(p => p.a)); if (!mS().talk) return; const s = !first && mjShow(P, mjAt, mjNm(V)); if (s) { mjSay = null; tnCheer(s); return; }
  const l = mjLine(P); if (!l || l.id === mjSaid || (first && l.k !== 'go')) return; mjSaid = l.id; mjSay1(l.j, l.a, l.k, l.n, l.up);
}
/* 牌局有變化時出聲 */
function mjSound(V) {
  const P = V.P, q = [P.id, P.e, P.hn, P.q].join(), o = mjCan(V); if (q === mjOldQ) return; const first = !mjOldQ; mjOldQ = q; mjScore(V); mjIdle = ''; mjAt = first ? 0 : Date.now(); mjQt = Date.now(); mjSpeak(V, first); mjSel = null; mjFreshTile = P.s === 'turn' && P.t === V.i; if (first) return;
  if (P.s === 'end') { if (P.ev && P.ev[0] === '胡') { if (!mS().talk) tnSting(P.res.w.some(w => w.i === V.i) ? 'win' : 'lose'); } else beep(300, 0, .4, .2, 'triangle'); return; }
  if (P.ev && P.s === 'turn') { clack(.3); setTimeout(() => clack(.7), 90); } else if (P.last || P.s === 'turn') clack(.8);
  if (o && (P.s === 'claim' || (mjNet && P.t === V.i))) { beep(P.s === 'claim' ? 880 : 660, .06, .14); if (navigator.vibrate) navigator.vibrate(P.s === 'claim' ? 90 : 40); }
}

/* ---------- 畫面 ---------- */
const mjNum = v => String(v).replace('-', '−');
const mjSeg = (a, cur, L) => `<div class="chips">${L.map(([v, t]) => `<button data-a="${a}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
const mjTipBox = () => `<label class="c"><input type="checkbox" data-c="mjtip" ${mS().tip ? 'checked' : ''}>提示聽牌</label>`;
const mjRdSeg = v => `<div class="lopt"><h3>打多久</h3>${mjSeg('mjrd', v, [[1, '一圈'], [2, '兩圈'], [4, '一將（四圈）']])}</div>`, mjLvSeg = v => `<div class="lopt"><h3>電腦的程度</h3>${mjSeg('mjlv', v, [[0, '簡單'], [1, '普通'], [2, '厲害']])}</div>`, mjSpSeg = v => `<div class="lopt"><h3>電腦出牌的速度</h3>${mjSeg('mjsp', v, [[0, '慢'], [1, '普通'], [2, '快']])}</div>`, mjSecSeg = v => `<div class="lopt"><h3>每一手限時</h3>${mjSeg('mjsec', v, MJSEC.map(x => [x, x ? x + ' 秒' : '不限時']))}</div>`;
function mjView() {
  const on = !!mj || !!(mjNet && mjNet.P && mjNet.st === 'ok' && mjNet.P.s !== 'lobby'), tall = innerHeight > innerWidth, rot = on && tall && innerWidth < 600 && !mS().up; document.body.classList.toggle('mjon', on); document.body.classList.toggle('mjrot', rot); if (rot && !mS().told) { mS().told = true; setTimeout(() => toast('手機轉橫來玩；選單可改直放'), 300); }
  if (mjNet && !on) return `<div class="t mj">${mjNetView()}</div>`; if (on) return `<div class="mjs ${rot ? 'rot' : tall ? 'up' : ''}"><div class="mg">${mjTable(mjV())}</div></div>`;
  const s = mS(), sv = mjSaved(), st = mjStore();
  return `<div class="t mj">${MJXJ ? `<div class="row xjb">${mjXjBtn()}</div>` : ''}<h1>台灣麻將</h1><p>16 張，有花牌和字牌，一共 144 張。</p>${mjSeg('mjkind', s.kind, [['ai', '跟電腦玩'], ['net', '連線，各用各的手機']])}
  ${s.kind === 'net' ? `${st.code ? `<button class="go" data-a="mjback">回到房間 ${st.code}</button>` : ''}<label class="lnick">你的綽號（不要用真名）<input id="mjnick" maxlength="8" value="${esc(s.nick || S.liar.nick)}" autocomplete="off" placeholder="最多 8 個字"></label><div class="lopt"><h3>你的人物</h3>${mjPick('mjchar', [mjMeA()])}</div>
    <div class="ljoin"><section><h3>我來開房間</h3><button class="go" data-a="mjnew" ${mjWait ? 'disabled' : ''}>開新房間</button></section><form data-a="mjjoin"><h3>加入別人的房間</h3><div class="row"><input id="mjcode" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="5 位數房號" aria-label="房號"><button class="go">加入</button></div></form></div><small>1 到 4 人，缺的人由電腦補。</small>`
    : `${sv ? '<button class="go" data-a="mjcont">繼續上次那一局</button>' : ''}<div class="lopt"><h3>你的人物</h3>${mjPick('mjchar', [mjMeA()])}</div><div class="lopt"><h3>對手（選三位，沒選滿的隨機）</h3>${mjPick('mjfoe', mjFoe(), [s.me])}<small>${mjFoe().length ? mjFoe().map(a => `${MJPPL[a].n}：${MJPPL[a].d}`).join('<br>') : '每位的打法不一樣，點一下看個性'}</small></div>${mjLvSeg(s.lv)}${mjRdSeg(s.rd)}${mjSpSeg(s.sp)}<div class="row"><button class="${sv ? '' : 'go'}" data-a="mjgo">${sv ? '重新開始' : '開始'}</button>${mjTipBox()}</div>`}${mjRules()}</div>`;
}
/* 人物、名字、分數；說話時泡泡蓋在自己的名字上，不會擋到手牌和牌河 */
const mjWho = (V, j) => { const { P } = V, p = P.p[j], w = (j - P.dl + 4) % 4, b = mjSay && mjSay.j === j ? Date.now() - mjSay.at : 1e9; return `<div class="mi ${P.s === 'turn' && P.t === j ? 'now' : ''}">${mjFace(p.a, mjMood(P, j, !!mjIdle), b < 500 ? 'hop' : '')}<div><b class="mn">${esc(p.n)}</b><span><i class="mw ${w ? '' : 'dl'}">${w ? MJW[w] : '莊'}</i>${!w && P.ln ? `連${P.ln} ` : ''}${mjNum(p.s)} 分</span>${p.au ? '<small class="au">代打中</small>' : ''}</div>${b < (mjSay ? mjSay.ms : 0) ? `<q class="say" style="animation-duration:${mjSay.ms}ms;animation-delay:-${b}ms">${esc(mjSay.t)}</q>` : ''}</div>`; };
/* 等太久時，旁邊的人說句話（每一步最多一次） */
function mjIdleTick() {
  if (!mjOldQ || mjIdle === mjOldQ || !mjQt || Date.now() - mjQt < 12e3) return; const V = mjV(); if (!V || (V.P.s !== 'turn' && V.P.s !== 'claim')) return;
  mjIdle = mjOldQ; const o = [1, 2, 3].map(k => (V.P.t + k) % 4).filter(j => j !== V.i), j = o[V.P.q % o.length], n = V.P.q; if (mS().talk) mjSay1(j, V.P.p[j].a, 'wait', n); mjRedraw();
}
/* 挑人物：taken 是已經有人用的 */
const mjPick = (act, on, taken = []) => `<div class="mpick">${MJPPL.map((x, a) => `<button type="button" data-a="${act}" data-v="${a}" class="${on.includes(a) ? 'on' : ''}" ${taken.includes(a) ? 'disabled' : ''} aria-pressed="${on.includes(a)}">${mjFace(a, on.includes(a) ? 'h' : 'n')}<span>${x.n}</span></button>`).join('')}</div>`;
const mjMeA = () => { const s = mS(); if (!MJPPL[s.me]) s.me = ri(MJPPL.length); return s.me; };
const mjHumans = (P, but) => P.p.filter(p => !p.ai && p.id !== but).map(p => p.a);
/* 還沒入座時，喜歡的人物如果被用了，就先選一個沒人用的 */
function mjFreeA(P) { const t = mjHumans(P); if (t.includes(mjMeA())) mS().me = MJPPL.findIndex((x, a) => !t.includes(a)); return mS().me; }
/* 換人物：電腦在用的就和它對調，真人在用的不能選 */
function mjSwap(G, i, a) { const p = G.p[i], q = G.p.find(x => x.a === a); if (!MJPPL[a] || q === p || (q && !q.ai)) return false; if (q) q.a = p.a; p.a = a; mjCast(G, i); return true; }
/* 吃碰槓胡的大字：照「已經過了多久」接著播，重畫也不會從頭來 */
const mjFx = (V, j) => { const e = V.P.ev, t = Date.now() - mjAt; return e && e[1] === j && t < 1300 ? `<em class="fx" style="animation-delay:-${t}ms">${esc(e[0] === '花' ? '補花' : e[0])}</em>` : ''; };
function mjZone(V, j, r) {
  const p = V.P.p[j], n = p.c; return `<section class="mz z${r}">${mjWho(V, j)}${p.f ? `<div class="mm fl">${mjTiles(mjArr(p.f))}</div>` : ''}<div class="mo">${p.m.map(mjMeld).join('')}<span class="bk" aria-label="手牌 ${n} 張">${'<i></i>'.repeat(n)}</span></div>${mjFx(V, j)}</section>`;
}
function mjRiver(V, j, r) {
  const d = mjArr(V.P.p[j].d), L = V.P.last, last = L && L[1] === j && !L[2]; return `<div class="md v${r}">${d.map((t, k) => mjTile(t, last && k === d.length - 1 ? 'new' + (Date.now() - mjAt < 300 ? ' fall' : '') : '')).join('')}</div>`;
}
function mjTable(V) {
  const { P, i } = V; mjSound(V);
  const top = `<div class="mtop"><button data-a="mjmenu">選單<small>${MJW[P.rw]}風第 ${P.hn} 局</small></button>${tnBtns()}</div>`;
  if (P.s === 'end') { const s = mjShow(P, mjAt, mjNm(V)); return top + mjEndView(V) + (s ? tnScene(s) : ''); } if (P.s === 'over') return top + mjOverView(V);
  const b = Math.max(0, i), at = k => (b + k) % 4, lit = k => P.s === 'turn' && P.t === at(k) ? 'on' : '';
  const core = `<div class="mcore">${[0, 1, 2, 3].map(k => `<i class="w${k} ${lit(k)}">${MJW[(at(k) - P.dl + 4) % 4]}</i>`).join('')}<div>剩<b>${Math.max(0, P.rm - MJKEEP)}</b></div></div>`;
  return `<div class="mfelt"></div>${top}${[2, 3, 1].map(k => mjZone(V, at(k), k)).join('')}${[0, 1, 2, 3].map(k => mjRiver(V, at(k), k)).join('')}${core}${mjMine(V, b)}${mjFx(V, b).replace('class="fx"', 'class="fx f0"')}${mjJoinBar(V)}`;
}
const mjHand = me => { const a = mjArr(me.h); return me.dr >= 0 ? [...a, me.dr] : a; };
function mjMine(V, b) {
  const { P, me, i } = V, p = P.p[b], who = `${mjWho(V, b)}${p.f ? `<div class="mm fl">${mjTiles(mjArr(p.f))}</div>` : ''}`; if (i < 0 || !me) return `<div class="mbot">${who}<p class="msay">${i < 0 ? '' : '正在收自己的牌……'}</p></div>`;
  const N = mjNet, o = mjCan(V), a = mjHand(me), mine = P.s === 'turn' && P.t === i && !!o, sent = N && N.pend && N.pend.q === P.q ? N.pend.v : null;
  if (sent && sent.a === 'out') { const k = a.lastIndexOf(sent.x); a.splice(k, 1); a.sort((x, y) => x - y); } if (mjSel !== null && (!mine || mjSel >= a.length)) mjSel = null;
  const tip = mS().tip, seen = mjSeen(P, me, i), W = k => { const h = a.slice(); h.splice(k, 1); return mjWaits(h, me.m); }, cache = {}, ready = k => tip && mine ? cache[a[k]] || (cache[a[k]] = W(k)) : [];
  const show = (w, t) => w.length ? `<p class="mwait">${t}${w.map(x => `<span>${mjTile(x)}<small>${4 - seen[x]}</small></span>`).join('')}</p>` : '';
  let info = ''; if (tip) { if (mine && mjSel !== null) info = show(ready(mjSel), '打這張，聽'); else if (!mine && !sent) info = show(mjWaits(a, me.m), me.sk ? '過水，聽' : '聽'); }
  const B = [], coin = (v, t, c = '', x, tl = '') => B.push(`<button class="coin ${c}" data-a="mjdo" data-v="${v}" ${x === undefined ? '' : `data-s="${x}"`} ${tl ? `aria-label="${t} ${[].concat(tl).map(y => MJNAME[y]).join('')}"` : ''}>${tl ? `<span class="mm">${[].concat(tl).map(y => mjTile(y, P.last && y === P.last[0] && tl.length ? 'got' : '')).join('')}</span>` : ''}<b>${t}</b></button>`); let say = '';
  if (p.au && N) { say = '電腦正在幫你打'; B.push('<button class="go" data-a="mjhere">我回來了</button>'); }
  else if (mine) {
    if (!info) say = mjSel !== null ? '再點一次就打出' : '輪到你，選一張牌';
    for (const t of o.gang || []) coin('gang', '槓', '', t, t); if (o.hu) coin('hu', '自摸', 'hu'); if (mjSel !== null) B.push('<button class="coin" data-a="mjout"><b>打</b></button>');
  } else if (o && P.last) {
    for (const x of o.chi || []) coin('chi', '吃', '', x, [x, x + 1, x + 2]); if (o.pon) coin('pon', '碰'); if (o.gang) coin('gang', '槓', '', P.last[0]); if (o.hu) coin('hu', '胡', 'hu'); coin('pass', '過', 'no');
  } else if (!info) say = P.s === 'claim' ? '等大家決定……' : P.t === i ? '送出中……' : '';
  const ask = o && P.s === 'claim' && P.last ? `<div class="mask"><small>${esc(mjName(P, P.last[1], i))}${P.last[2] ? '加槓' : '打'}</small>${mjTile(P.last[0])}</div>` : '';
  const dr = me.dr >= 0 && !sent, fresh = mjFreshTile; mjFreshTile = false;
  return `<div class="mbot">${who}<div class="msay">${mjClock(V)}${say ? `<p>${say}</p>` : ''}${info}</div>${B.length ? `<div class="mbtn">${ask}${B.join('')}</div>` : ''}</div>
  <div class="mrow"><div class="mym">${me.m.map(mjMeld).join('')}</div><div class="mh ${mine ? 'mine' : ''}">${a.map((t, k) => `<button data-a="mjtap" data-v="${k}" class="${mjSel === k ? 'sel' : ''} ${dr && k === a.length - 1 ? 'dr' + (fresh ? ' in' : '') : ''}" ${mine ? '' : 'tabindex="-1"'} aria-label="${MJNAME[t]}">${mjTile(t)}${ready(k).length ? '<i>聽</i>' : ''}</button>`).join('')}</div></div>`;
}
function mjResult(V) {
  const { P, i } = V, r = P.res, me = j => esc(mjName(P, j, i));
  if (!r.w.length) return `<div class="lres"><h1>流局</h1><p>牌摸到只剩 ${MJKEEP} 張，沒有人胡。莊家連莊。</p></div>`;
  return r.w.map(w => {
    const p = P.p[w.i], h = mjArr(r.h[w.i]), sp = w.L.some(x => /八仙|七搶/.test(x[0])), deal = w.pay.some(([j]) => j === P.dl) || w.i === P.dl;
    return `<div class="lres mwho">${mjFace(p.a, 'h')}<div><h1>${me(w.i)} ${sp ? w.L[0][0] : r.by < 0 ? '自摸' : '胡了'}</h1>${r.by >= 0 ? `<p>${me(r.by)} ${sp ? '拿到最後一張花' : '放槍'}</p>` : ''}${mS().talk ? `<q>${esc(tnText(p.a, 'win', tnHash([P.id, P.hn].join())))}</q>` : ''}</div>${r.by >= 0 ? mjFace(P.p[r.by].a, 's', 'sm') : ''}</div><div class="mwin">${p.m.map(mjMeld).join('')}<span class="mm">${mjTiles(h)}</span>${!sp ? `<span class="mm wt">${mjTile(r.t)}</span>` : ''}${p.f ? `<span class="mm fl">${mjTiles(mjArr(p.f))}</span>` : ''}</div>
    <ul class="mtai">${w.L.map(([n, t]) => `<li>${esc(n)}<b>${t} 台</b></li>`).join('')}${w.L.length ? '' : '<li>沒有台數<b>0 台</b></li>'}${deal ? `<li>莊家${r.dt ? `連 ${r.dt} 拉 ${r.dt}` : ''}${w.i === P.dl ? '' : '（只和莊家算）'}<b>${1 + 2 * r.dt} 台</b></li>` : ''}</ul>`;
  }).join('');
}
function mjEndView(V) {
  const { P, i } = V, r = P.res, N = mjNet, un = N ? mjUnready(P) : [], sent = N && ((N.pend && N.pend.q === P.q) || (i >= 0 && !un.includes(P.p[i]))), ot = un.filter(p => p !== P.p[i]);
  return `<div class="mend"><div class="mres">${mjResult(V)}</div><div class="msc"><table class="lrank"><tbody>${P.p.map((p, j) => `<tr><td>${MJW[(j - P.dl + 4) % 4]}　${esc(mjName(P, j, i))}</td><td class="n ${r.gain[j] > 0 ? 'up' : ''}">${r.gain[j] > 0 ? '＋' : r.gain[j] < 0 ? '−' : ''}${Math.abs(r.gain[j])}</td><td class="n">${mjNum(p.s)} 分</td></tr>`).join('')}</tbody></table>
  <div class="row lfoot">${i < 0 ? '' : `<button class="go" data-a="mjnext" ${sent ? 'disabled' : ''}>${!N ? '下一局' : sent ? '我按好了' : ot.length ? '確定' : '確定，下一局'}</button>`}${N && ot.length ? `<p class="lready">${sent || i < 0 ? '等' : '還有'} ${ot.map(p => esc(p.n)).join('、')} ${sent || i < 0 ? '按確定' : '沒按'}</p>${i >= 0 && sent && N.late ? ot.map(p => `<button class="lite" data-a="mjgone" data-v="${p.id}">${esc(p.n)} 離開了嗎？</button>`).join('') : ''}` : ''}</div>${MJXJ && i >= 0 && mjScored ? `<p class="xjs">${mjScored.no ? '這一局太短或由電腦代打，不算仙境積分' : `仙境積分 ${mjScored.points} 點`}</p>` : ''}</div><details><summary>看大家的牌</summary><div>${P.p.map((p, j) => `<p><b>${esc(mjName(P, j, i))}</b></p><div class="mwin">${p.m.map(mjMeld).join('')}<span class="mm">${mjTiles(mjArr(r.h[j]))}</span></div>`).join('')}</div></details>${mjJoinBar(V)}</div>`;
}
function mjOverView(V) {
  const { P, i } = V, a = P.p.map((p, j) => [p.s, j]).sort((x, y) => y[0] - x[0]), N = mjNet;
  return `<div class="mend"><div class="lres">${mjFace(P.p[a[0][1]].a, 'h')}<h1>${a.filter(x => x[0] === a[0][0]).map(x => esc(mjName(P, x[1], i))).join('、')} 第一名</h1></div><table class="lrank"><tbody>${a.map(([s, j], k) => `<tr><td>${k + 1}　${esc(mjName(P, j, i))}</td><td class="n">${mjNum(s)} 分</td></tr>`).join('')}</tbody></table><div class="row lfoot">${!N ? '<button class="go" data-a="mjgo">再玩一場</button><button data-a="mjquit0">改設定</button>' + mjXjBtn() : N.host ? '<button class="go" data-a="mjlobby">回房間，再玩一場</button>' : `<span class="dim">等房主開下一場</span>`}</div></div>`;
}
const mjRules = () => `<details class="lrule"><summary>怎麼玩、怎麼算台</summary><div>${mjRuleText()}</div></details>`;
const mjRuleText = () => `<p>萬、筒、條各 1 到 9，東南西北中發白，每種 4 張；加上春夏秋冬、梅蘭竹菊 8 張花，共 144 張。每人 16 張，莊家先多拿一張。摸到花會自動放到旁邊並補一張。</p>
<p>湊成五組面子加一對就胡。三張一樣，或同花色連續三張，叫一組面子。</p><p>別人打出的牌：上家打的可以吃，任何人打的都可以碰、槓、胡。胡最優先，其次碰和槓，最後是吃。同一張牌有兩個人以上能胡，就一起胡。</p>
<p>過水：能胡別人的牌但沒有胡，要等自己打出下一張牌之後，才能再胡別人的牌；自摸不受影響。</p><p>牌牆留 ${MJKEEP} 張不摸，摸完還沒人胡就流局。莊家胡或流局就連莊，不然換下一位當莊。四個人都當過莊是一圈。東風位就是莊家，照順序南、西、北。</p>
<p>計分：胡牌底分 ${MJBASE} 分，每台加 1 分。自摸由三家各付，放槍由放槍的人付。</p>
<table class="mrt"><tbody>${[['1 台', '莊家、門清、自摸、獨聽（只聽一種牌）、圈風、門風、紅中、青發、白板（各一組）、正花（自己門風的花：東春梅、南夏蘭、西秋菊、北冬竹）、搶槓、槓上開花（槓或補花後補到的牌胡）、海底撈月、河底撈魚、半求人'], ['2 台', '平胡、全求人、三暗刻、花槓（同一組四張花，正花不再另外算）'], ['3 台', '門清自摸（已經含門清和自摸）'], ['4 台', '碰碰胡、混一色、小三元'], ['5 台', '四暗刻'], ['8 台', '清一色、大三元、小四喜、五暗刻、人胡、八仙過海、七搶一'], ['16 台', '字一色、大四喜、地胡'], ['24 台', '天胡']].map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</tbody></table>
<p>連莊拉莊：連 1 拉 1 共 3 台，連 2 拉 2 共 5 台，每多連一次加 2 台，只和莊家算。平胡要五組都是連續的、沒有字牌和花牌、聽兩頭，而且是別人打的。大小三元不再另算中發白；大四喜不再另算圈風、門風，小四喜可以另算。</p>
<p>台數各地算法不同，這裡用的是常見的一種。沒有採用報聽、天聽、地聽。</p>`;

addEventListener('resize', () => { if (cur === 'mj' && (mj || mjNet)) mjRedraw(); });

/* ---------- 跟電腦玩 ---------- */
const MJGAME = 'ck-mj-game';
function mjSaved() { try { const o = JSON.parse(localStorage.getItem(MJGAME)); return o && o.G && o.G.p.length === 4 && o.G.s !== 'over' ? o.G : null; } catch { return null; } }
function mjKeep() { try { if (mj) localStorage.setItem(MJGAME, JSON.stringify({ G: mj.G })); } catch { /* 不能存就算了 */ } }
const mjFoe = () => (Array.isArray(mS().foe) ? mS().foe : []).filter(a => MJPPL[a] && a !== mS().me).slice(0, 3);
function mjNew1() { const me = mjMeA(), f = mjFoe(), L = shuffle([...f, ...shuffle(MJPPL.map((x, a) => a).filter(a => a !== me && !f.includes(a))).slice(0, 3 - f.length)]), G = mjNew(['我', '', '', ''], { rd: mS().rd }); G.id = 'solo' + Date.now(); G.p[0].ai = 0; G.p.forEach((p, j) => { p.a = j ? L[j - 1] : me; }); mjStart(G, ri(4)); return G; }
function mjSolo(G) { mjCast(G, 0); mjSay = null; mj = { G, at: Date.now() + 1500 }; mjOldQ = ''; mjSel = null; mjKeep(); }
/* 輪到電腦（或代打）時走一步；沒有人要動就回傳 false */
function mjBotStep(G, isBot, lv) {
  const i = Object.keys(G.op).map(Number).find(i => !G.ans[i] && isBot(G.p[i])); if (i === undefined) return false;
  const v = mjBot(mjPub(G), mjPriv(G, i), i, lv); if (!mjAct(G, i, v)) mjAct(G, i, G.s === 'claim' ? { a: 'pass' } : { a: 'out', x: G.dr >= 0 ? G.dr : G.p[i].h[0] }); return true;
}
function mjDo(v) {
  const V = mjV(); if (!V || !mjCan(V)) return; mjSel = null;
  if (mj) { if (mjAct(mj.G, 0, v)) { mjMoved(); mj.at = Date.now() + (v.a === 'pass' ? 250 : MJSP[mS().sp]); mjKeep(); } return; }
  mjMoved(); mjSend({ t: 'act', q: V.P.q, v });
}
function mjTick() {
  if (mjDirty && !mjTyping()) { mjDirty = false; draw(); } { const V = mjV(); if (V && V.P.s !== 'lobby') tnMusic('mj', V.P.s === 'turn' || V.P.s === 'claim' ? 0 : -1); } if (!$('#dlg').open) mjIdleTick();
  if (mjNet) return mjNetTick(); if (!mj || Date.now() < mj.at || $('#dlg').open) return; const G = mj.G; if (G.s !== 'turn' && G.s !== 'claim') return;
  const s = G.s, q = G.q; if (!mjBotStep(G, p => p.ai, mS().lv)) return;
  mj.at = Date.now() + (G.q === q ? 30 : G.s === 'claim' ? 350 : s === 'claim' ? MJSP[mS().sp] * .6 : MJSP[mS().sp]); if (G.q !== q) { mjKeep(); draw(); }
}
const mjBusy = () => cur === 'mj' && (!!mj || !!mjNet);
const mjTyping = () => { const a = document.activeElement; return !!a && a.tagName === 'INPUT' && a.type !== 'checkbox' && $('#m').contains(a); };
function mjRedraw() { if (cur !== 'mj') return; if (mjTyping()) mjDirty = true; else draw(); }

/* ---------- 連線：身分、加密 ---------- */
const MJKEY = 'ck-mj-net';
function mjStore(o) {
  let s = {}; try { s = JSON.parse(localStorage.getItem(MJKEY)) || {}; } catch { /* 沒有就重新給 */ }
  if (!/^[a-z0-9]{10}$/.test(s.pid)) s = { pid: Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[ri(36)]).join('') };
  if (!/^[1-9]\d{4}$/.test(s.code) || Date.now() - s.t > 12 * 36e5) { delete s.code; delete s.G; }
  if (o) Object.assign(s, o); try { localStorage.setItem(MJKEY, JSON.stringify(s)); } catch { /* 不能存就只在這一頁有效 */ } return s;
}
const mjB64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), mjUn = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), MJEC = { name: 'ECDH', namedCurve: 'P-256' };
let mjIdP = null; const mjShared = new Map();
function mjId() {
  return mjIdP || (mjIdP = (async () => {
    const s = mjStore(), c = crypto.subtle; if (s.jwk && s.pub) return { pub: s.pub, key: await c.importKey('jwk', s.jwk, MJEC, false, ['deriveKey']) };
    const k = await c.generateKey(MJEC, true, ['deriveKey']), pub = mjB64(await c.exportKey('raw', k.publicKey)); mjStore({ jwk: await c.exportKey('jwk', k.privateKey), pub }); return { pub, key: k.privateKey };
  })().catch(e => { mjIdP = null; throw e; }));
}
function mjWith(pub) {
  if (!mjShared.has(pub)) mjShared.set(pub, (async () => crypto.subtle.deriveKey({ name: 'ECDH', public: await crypto.subtle.importKey('raw', mjUn(pub), MJEC, false, []) }, (await mjId()).key, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']))());
  return mjShared.get(pub);
}
async function mjEnc(pub, o) { const iv = crypto.getRandomValues(new Uint8Array(12)), b = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await mjWith(pub), new TextEncoder().encode(JSON.stringify(o))), a = new Uint8Array(12 + b.byteLength); a.set(iv); a.set(new Uint8Array(b), 12); return mjB64(a); }
async function mjDec(pub, s) { try { const a = mjUn(s); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12) }, await mjWith(pub), a.slice(12)))); } catch { return null; } }

/* 資料庫的內容誰都可能改過，每一欄都重新檢查 */
function mjClean(s) {
  let o; try { o = JSON.parse(s); } catch { return null; } if (!o || o.mj !== 1 || !Array.isArray(o.p) || o.p.length !== 4) return null;
  const I = (v, a, b) => clamp(int(v, a), a, b), T = (v, n) => String(v || '').replace(/[^0-Y]/g, '').slice(0, n), M = l => (Array.isArray(l) ? l : []).slice(0, 5).map(String).filter(m => /^[cpgja][0-3][0-Q]{0,4}$/.test(m) && (m.length > 4 || m === 'a0')), seat = v => I(v, -1, 3);
  const P = { mj: 1, id: String(o.id).replace(/\W/g, '').slice(0, 20), e: I(o.e, 0, 1e6), h: /^[a-z0-9]{10}$/.test(o.h) ? o.h : '', q: I(o.q, 0, 1e9), s: ['lobby', 'turn', 'claim', 'end', 'over', 'closed'].includes(o.s) ? o.s : 'closed', dl: I(o.dl, 0, 3), st: I(o.st, 0, 3), rw: I(o.rw, 0, 3), ln: I(o.ln, 0, 999), hn: I(o.hn, 0, 9999), t: I(o.t, 0, 3), rm: I(o.rm, 0, 144) };
  const q = o.o || {}; P.o = { rd: [1, 2, 4].includes(q.rd) ? q.rd : 1, lv: I(q.lv, 0, 2), sp: I(q.sp, 0, 2), sec: MJSEC.includes(q.sec) ? q.sec : 0 };
  P.last = Array.isArray(o.last) ? [I(o.last[0], 0, 33), I(o.last[1], 0, 3), o.last[2] ? 1 : 0] : null; P.ev = Array.isArray(o.ev) ? [String(o.ev[0]).slice(0, 2), seat(o.ev[1])] : null;
  P.p = o.p.map(x => { x = x || {}; const id = /^[a-z0-9]{10}$/.test(x.id) ? x.id : ''; return { id, n: String(x.n || '？').slice(0, 8), k: /^[\w+/=]{60,120}$/.test(x.k) ? x.k : '', a: I(x.a, -1, MJPPL.length - 1), ai: id ? 0 : 1, au: x.au ? 1 : 0, f: T(x.f, 8), m: M(x.m), d: T(x.d, 40), c: I(x.c, 0, 17), s: I(x.s, -1e6, 1e6) }; });
  P.ok = Array.isArray(o.ok) ? o.ok.filter(x => P.p.some(p => p.id && p.id === x)) : []; const r = o.res; P.res = null; if (P.s === 'end') { if (!r || !Array.isArray(r.w) || !Array.isArray(r.h)) return null; P.res = { w: r.w.slice(0, 3).map(w => ({ i: I(w.i, 0, 3), n: I(w.n, 0, 999), L: (Array.isArray(w.L) ? w.L : []).slice(0, 20).map(x => [String(x[0]).slice(0, 12), I(x[1], 0, 99)]), pay: (Array.isArray(w.pay) ? w.pay : []).slice(0, 3).map(x => [I(x[0], 0, 3), I(x[1], 0, 9999)]) })), by: seat(r.by), t: I(r.t, -1, 41), gain: [0, 1, 2, 3].map(j => I(r.gain && r.gain[j], -99999, 99999)), dt: I(r.dt, 0, 999), h: [0, 1, 2, 3].map(j => T(r.h[j], 17)), dr: -1, keep: r.keep ? 1 : 0 }; }
  return mjCast(P); /* 舊版房主不會寫人物，這裡補上 */
}
const mjMap = m => { const o = {}; for (const k in m || {}) if (/^[a-z0-9]{10}$/.test(k) && typeof m[k] === 'string') o[k] = m[k].slice(0, 700); return o; };
const mjNick = () => { const a = $('#mjnick'); if (a) mS().nick = a.value.trim().slice(0, 8); if (!mS().nick) { toast('先取一個綽號'); if (a) a.focus(); return false; } return true; };

/* ---------- 連線：進出房間 ---------- */
async function mjCreate() {
  if (mjWait || !mjNick()) return; mjWait = true; const pid = mjStore().pid, s = mS();
  try {
    const L = await lvLoad(), { pub } = await mjId(), G = mjNew([s.nick, '', '', ''], { rd: s.rd, lv: s.lv, sp: s.sp, sec: s.sec }); Object.assign(G.p[0], { id: pid, k: pub, ai: 0, a: mjMeA() }); Object.assign(G, { id: Array.from({ length: 12 }, () => ri(36).toString(36)).join(''), h: pid, st: 0 }); mjCast(G, 0); let code = '';
    for (let i = 0; i < 6 && !code; i++) { const c = String(10000 + ri(90000)); if (await L.tx(c, (d, at) => d && Date.now() - at < 6 * 36e5 && ((mjClean(d.g) || { s: '' }).s === 'closed' ? 0 : ((lvClean(d.g) || { p: [] }).p.length)) ? null : { g: JSON.stringify(mjPub(G)), c: {}, r: {}, v: 1 })) code = c; }
    if (!code) throw new Error('full'); mjStore({ code, t: Date.now(), G }); location.hash = 'mj/' + code;
  } catch (e) { lvSay(e); } mjWait = false; mjRedraw();
}
function mjEnter(code) {
  mjLeave(); const s = mjStore(), N = mjNet = { code, pid: s.pid, st: 'load', P: null, me: null, c: {}, done: {}, chg: Date.now(), t0: Date.now(), pend: null, join: null, qr: '', un: null, host: false }; mjOldQ = ''; mjSel = null;
  if (s.code === code && s.G && s.G.h === s.pid) { N.host = true; N.G = mjCast(s.G); N.P = mjPub(N.G); N.at = Date.now() + 1500; N.qt = Date.now(); }
  lvLoad().then(L => { if (mjNet !== N) return; N.L = L; N.qr = L.qr(location.href.split('#')[0].split('?')[0] + '#mj/' + code); N.un = L.watch(code, (d, at) => { if (mjNet === N) mjSnap(N, d, at); }, e => { if (mjNet === N && !N.P) { N.st = lvErr(e); mjRedraw(); } }); }).catch(e => { if (mjNet === N) { N.st = lvErr(e); mjRedraw(); } });
}
function mjLeave() { if (mjNet && mjNet.un) mjNet.un(); if (mjNet) awake(false); mjNet = null; }
/* 監聽可能無聲停住，所以另外定時用一般網路要求讀一次；越久沒動靜讀得越疏 */
const mjSig = d => d ? JSON.stringify([d.g, ...[mjMap(d.c), mjMap(d.r)].map(x => Object.entries(x).sort())]) : '';
async function mjPoll(N = mjNet) {
  if (!N || N.polling || !N.L) return; N.polling = true;
  try { const n = N.sn, [d, at] = await N.L.read(N.code); if (mjNet === N && N.sn === n && mjSig(d) !== N.sig) { N.dead = true; mjSnap(N, d, at); N.L.kick().catch(() => {}); } } catch { /* 下次再讀 */ }
  N.polling = false; N.pn = (N.pn || 0) + 1; N.pt = Date.now();
}
['pageshow', 'online', 'focus'].forEach(k => addEventListener(k, () => mjPoll()));
document.addEventListener('visibilitychange', () => { if (!document.hidden && mjNet) { mjPoll(); if (mjNet.st === 'ok') awake(true); } });
function mjSnap(N, d, at) {
  if (!N.host) { if (d && /^\{"bd":1,/.test(d.g)) { toast('這是棋藝館的房間'); location.hash = 'chess/' + N.code; return; } }
  const sig = mjSig(d); N.sn = (N.sn || 0) + 1; if (sig === N.sig) return; N.sig = sig; N.pn = 0; N.pt = Date.now();
  if (d && /"rd":\d+,"s":/.test(d.g) && !mjClean(d.g)) { const g = lvClean(d.g); if (g && g.p.length && !N.host) { toast('這是吹牛的房間'); location.hash = 'liar/' + N.code; return; } }
  const P = d && Date.now() - at < 12 * 36e5 ? mjClean(d.g) : null, c = mjMap(d && d.c);
  if (N.host) {
    /* 有人接手當房主了 */
    if (P && P.id === N.G.id && P.h !== N.pid && P.e > N.G.e) mjDemote(N);
    else { if (!P || P.h !== N.pid || P.id !== N.G.id || P.q !== N.G.q) { if (!N.busy) { N.bad = (N.bad || 0) + 1; if (N.bad > 1) mjPush(); } } else N.bad = 0; if (N.st !== 'ok') { N.st = 'ok'; awake(true); } N.c = c; mjInbox(N); return mjRedraw(); }
  }
  if (!P || P.s === 'closed') { N.st = 'none'; N.P = null; return mjRedraw(); }
  if (N.st !== 'ok') awake(true); const old = N.P, k = [P.e, P.q, P.s].join(); if (N.key !== k) { N.key = k; N.chg = Date.now(); N.stay = false; } N.st = 'ok'; N.P = P;
  const i = P.p.findIndex(p => p.id === N.pid); if (i >= 0) { if (N.join) N.join = null; mjStore({ code: N.code, t: Date.now() }); } else if (old && old.p.some(p => p.id === N.pid)) { N.me = null; toast('你已經不在這一桌'); }
  if (N.pend && (N.pend.q !== P.q || N.pend.e !== P.e || (P.ok || []).includes(N.pid))) N.pend = null; if (JSON.stringify(P.ok) !== N.okk) { N.okk = JSON.stringify(P.ok); N.chg = Date.now(); } if (N.back && i >= 0 && !P.p[i].au) N.back = 0;
  const host = P.p.find(p => p.id === P.h), mine = mjMap(d.r)[N.pid];
  if (i >= 0 && host && host.k && mine) mjDec(host.k, mine).then(o => { if (mjNet !== N || N.P !== P || !o) return; N.me = { q: int(o.q, 0), h: String(o.h), dr: int(o.dr, -1), m: Array.isArray(o.m) ? o.m : [], op: o.op || null, sk: o.sk ? 1 : 0 }; mjRedraw(); });
  if (mjAuto) { mjAuto = false; if (i < 0 && P.p.some(p => p.ai)) mjJoin(); }
  /* 房主離開房間：第一個真人接手 */
  if (!P.h && i >= 0 && P.p.find(p => p.id).id === N.pid) mjTake(N); mjRedraw();
}

/* ---------- 連線：不是房主 ---------- */
function mjSend(o) {
  const N = mjNet; if (!N || !N.P) return; if (N.host) return mjGot(N, N.pid, o);
  if (o.q !== undefined) N.pend = { ...o, e: N.P.e, t: Date.now(), n: 0 }; mjPut(N, o); mjRedraw();
}
async function mjPut(N, o) { const h = N.P && N.P.p.find(p => p.id === N.P.h); if (!h || !h.k || !N.L) return; try { await N.L.put(N.code, 'c', N.pid, await mjEnc(h.k, o)); } catch (e) { if (lvErr(e) === 'off') N.fail = Date.now(); } }
async function mjJoin() { const N = mjNet; if (!N || !N.L || !mjNick()) return; if (N.P) mjFreeA(N.P); N.join = N.join || { t: Date.now() }; N.join.l = Date.now(); mjRedraw(); try { const { pub } = await mjId(); await N.L.put(N.code, 'c', N.pid, 'J.' + pub + '.' + mjB64(new TextEncoder().encode(mS().nick)) + '.' + ri(9999) + '.' + mjMeA()); } catch { /* tick 會再送 */ } }
/* 房主的手機沒反應：接手發牌。別人的手牌拿不到，所以這一局重發，分數和莊家不變 */
async function mjTake(N) {
  if (N.taking) return; N.taking = true; const P = N.P;
  try {
    const G = mjNew(['', '', '', ''], P.o); Object.assign(G, { id: P.id, e: P.e + 1, h: N.pid, q: P.q + 1, s: P.s, dl: P.dl, st: P.st, rw: P.rw, ln: P.ln, hn: P.hn, t: P.t, res: P.res });
    G.p.forEach((p, j) => { const x = P.p[j]; Object.assign(p, { id: x.id, n: x.n, k: x.k, a: x.a, ai: x.ai, au: x.id && x.id === P.h ? 1 : x.au, s: x.s }); });
    if (P.s === 'turn' || P.s === 'claim') { G.hn--; mjDeal(G); } else if (P.s === 'end') mjNext(G);
    const L = N.L, ok = await L.tx(N.code, d => { const c = d && mjClean(d.g); return c && c.id === P.id && c.e === P.e && c.h === P.h ? { g: JSON.stringify(mjPub(G)), c: {}, r: {}, v: 1 } : null; });
    if (ok && mjNet === N) { Object.assign(N, { host: true, G, P: mjPub(G), me: null, pend: null, done: {}, at: Date.now() + 2000, qt: Date.now(), st: 'ok' }); mjStore({ code: N.code, t: Date.now(), G }); mjPush(); toast('改由你的手機發牌，這一局重新開始'); } else mjPoll(N);
  } catch (e) { lvSay(e); } N.taking = false; mjRedraw();
}

/* ---------- 連線：房主 ---------- */
function mjDemote(N) { N.host = false; N.G = null; N.me = null; N.P = null; N.key = ''; const s = mjStore(); delete s.G; try { localStorage.setItem(MJKEY, JSON.stringify(s)); } catch { /* 同上 */ } toast('已經換人發牌，你可以繼續玩'); }
/* 把最新的牌局寫出去；寫的途中又有變化就再寫一次 */
async function mjPush(N = mjNet) {
  if (!N || !N.host) return; const G = N.G; N.P = mjPub(G); mjStore({ code: N.code, t: Date.now(), G }); N.need = true; if (N.busy || !N.L) return; N.busy = true;
  while (N.need && N.host && mjNet === N) {
    N.need = false;
    try {
      const g = JSON.stringify(mjPub(G)), r = {}, live = G.s === 'turn' || G.s === 'claim';
      for (const [i, p] of G.p.entries()) if (live && p.id && p.id !== N.pid && p.k) r[p.id] = await mjEnc(p.k, mjPriv(G, i));
      let lost = false; await N.L.tx(N.code, d => { if (!N.host) return null; /* 已經離開，不要蓋掉離開後寫的內容 */
        const o = d && mjClean(d.g); lost = !!o && o.id === G.id && o.h !== N.pid && o.e > G.e; if (lost) return null;
        const c = {}, all = mjMap(d && d.c); for (const k in all) if (G.p.some(p => p.id === k) || N.done[k] !== all[k]) c[k] = all[k]; return { g, c: Object.keys(c).length > 11 ? {} : c, r, v: (int(d && d.v, 0) + 1) % 1e9 };
      });
      if (lost && mjNet === N) { mjDemote(N); N.sig = ''; mjPoll(N); } N.fail = 0;
    } catch (e) { N.fail = Date.now(); N.need = true; console.warn('mj', e && e.code); await new Promise(f => setTimeout(f, 2000)); }
  }
  N.busy = false;
}
function mjInbox(N) {
  N.line = (N.line || Promise.resolve()).then(async () => {
    for (const [id, v] of Object.entries(N.c)) {
      if (mjNet !== N || !N.host) return; if (id === N.pid || N.done[id] === v) continue; N.done[id] = v; const p = N.G.p.find(x => x.id === id);
      if (p) { const o = await mjDec(p.k, v); if (o) mjGot(N, id, o); }
      else if (v.startsWith('J.')) { const [, pub, n, , a] = v.split('.'); let nm = ''; try { nm = new TextDecoder().decode(mjUn(n)).trim().slice(0, 8); await mjWith(pub); } catch { continue; } mjSit(N, id, pub, nm || '？', int(a, -1)); }
    }
  });
}
function mjSit(N, id, pub, n, a) {
  /* 想用的人物如果是電腦在用，就直接接那個位子 */
  const G = N.G, p = G.p.find(x => x.ai && x.a === a) || G.p.find(x => x.ai); if (!p || G.p.some(x => x.id === id)) return; Object.assign(p, { id, k: pub, n, ai: 0, au: 0 }); mjSwap(G, G.p.indexOf(p), a); mjCast(G); N.qt = Date.now(); toast(`${n} 加入了`); ding(); mjPush(N); mjRedraw();
}
function mjStand(G, id) { const j = G.p.findIndex(x => x.id === id); if (j < 0) return false; Object.assign(G.p[j], { id: '', k: '', ai: 1, au: 0 }); mjCast(G); return true; }
/* 一局結束後，每個真人按確定才開下一局（老師 2027-01-02 的規則）；電腦和代打中的不用等 */
const mjUnready = P => P.s === 'end' ? P.p.filter(p => p.id && !p.ai && !p.au && !(P.ok || []).includes(p.id)) : [];
/* 收到一個動作（自己的也走這裡） */
function mjGot(N, id, o) {
  const G = N.G, i = G.p.findIndex(p => p.id === id), p = G.p[i]; if (!p || !o) return; let ch = false; const q = G.q;
  if (o.t === 'leave') ch = mjStand(G, id); else if (o.t === 'char') ch = mjSwap(G, i, int(o.a, -1)); if (o.t !== 'leave' && p.au) { p.au = 0; N.qt = Date.now(); ch = true; }
  if (o.t === 'act' && o.q === q && o.v && typeof o.v === 'object') mjAct(G, i, { a: String(o.v.a), x: o.v.x === undefined ? undefined : int(o.v.x, -1) });
  if (o.t === 'next' && o.q === q && G.s === 'end' && !(G.ok || []).includes(id)) { G.ok = [...(G.ok || []), id]; ch = true; }
  /* 有人確認過某位離開了：不等他，先由電腦代打，他回來按一下就接回去 */
  if (o.t === 'gone' && o.q === q && G.s === 'end' && N.qt && Date.now() - N.qt > 30e3) for (const x of mjUnready(G)) if (x.id !== id && x.id === o.id) { x.au = 1; ch = true; }
  if (G.s === 'end' && ch && !mjUnready(G).length && G.p.some(p => p.id)) mjNext(G);
  mjAfter(N, q, ch);
}
/* q 有變才是牌局往前走；只有部分人回答時不必寫出去 */
function mjAfter(N, q, ch) { const G = N.G; if (G.q !== q) { N.qt = Date.now(); N.at = Date.now() + (G.s === 'claim' ? 400 : MJSP[G.o.sp]); } if (G.q !== q || ch) mjPush(N); else { N.P = mjPub(G); mjStore({ G }); } mjRedraw(); }
const mjLim = (P, i) => !P.o.sec ? 0 : P.s === 'claim' ? Math.min(15, P.o.sec) : P.o.sec;
function mjHostTick(N) {
  const G = N.G, now = Date.now(); if (G.s !== 'turn' && G.s !== 'claim') return;
  /* 手機從背景回來：把停掉的時間還給大家，不要一醒來就判超時 */
  if (now - (N.tk || now) > 2500) N.qt = now; N.tk = now;
  const sec = mjLim(G, 0) || (G.s === 'claim' ? 90 : 180), q = G.q;
  for (const k of Object.keys(G.op)) { const i = +k, p = G.p[i]; if (p.ai || p.au || G.ans[i] || now - N.qt < (sec + (p.id === N.pid ? .5 : 5)) * 1e3) continue; if (G.s === 'claim') mjAct(G, i, { a: 'pass' }); else p.au = 1; mjAfter(N, q, true); return; }
  if (now < N.at) return; N.at = now + 60; if (mjBotStep(G, p => p.ai || p.au, G.o.lv)) mjAfter(N, q);
}

function mjNetTick() {
  const N = mjNet, now = Date.now(); if (N.st === 'load' && now - N.t0 > 15e3 && !N.host) { N.st = 'off'; mjRedraw(); }
  if (!document.hidden && N.L && now - (N.pt || N.t0) > (N.dead ? [2e3, 3e3, 4e3, 6e3, 1e4] : [3e3, 5e3, 8e3, 12e3, 2e4])[Math.min(N.pn || 0, 4)]) mjPoll(N);
  if (N.host) mjHostTick(N);
  else if (N.P) {
    if (N.pend && now - N.pend.t > 4000 * (N.pend.n + 1) && N.pend.n < 3) { N.pend.n++; const { e, t, n, ...o } = N.pend; mjPut(N, o); }
    if (N.join && now - N.join.l > 5000) mjJoin();
    const st = mjStuck(N); if (st !== !!N.stuck) { N.stuck = st; mjRedraw(); }
  }
  { const late = !!N.P && N.P.s === 'end' && now - (N.host ? N.qt : N.chg) > 40e3; if (late !== !!N.late) { N.late = late; mjRedraw(); } }
  const e = $('#mclk'); if (e) e.innerHTML = mjClockIn(N);
}
/* 房主的手機是不是沒反應了 */
function mjStuck(N) { const P = N.P, now = Date.now(); if (N.host || !P || P.s === 'lobby' || P.s === 'over' || !P.p.some(p => p.id === N.pid)) return false; if (N.pend && P.s !== 'claim' && now - N.pend.t > 12e3) return true; if (P.s === 'end') return false; return now - N.chg > ((mjLim(P) || 60) + 15) * 1e3; }
const mjClock = V => mjNet && mjLim(V.P) && V.me && V.me.op ? `<div class="mclk" id="mclk">${mjClockIn(mjNet)}</div>` : '';
function mjClockIn(N) { const s = mjLim(N.P); if (!s) return ''; const l = clamp(s - (Date.now() - (N.host ? N.qt : N.chg)) / 1e3, 0, s); return `<i class="${l <= 5 ? 'low' : ''}" style="width:${l / s * 100}%"></i>`; }

function mjJoinBar(V) {
  const N = mjNet; if (!N) return ''; const P = V.P;
  if (V.i < 0) return `<div class="mbar">${P.p.some(p => p.ai) ? (N.join ? '<p>正在等房主讓你入座……</p>' : `<form class="ljn" data-a="mjsit"><label class="lnick">你的綽號（不要用真名）<input id="mjnick" maxlength="8" value="${esc(mS().nick || S.liar.nick)}" autocomplete="off"></label>${mjPick('mjchar', [mjFreeA(P)], mjHumans(P))}<button class="go">接手一個電腦的位子</button></form>`) : '<p class="dim">這一桌滿了，可以在這裡看。</p>'}</div>`;
  if (N.stuck) return `<div class="mbar"><p>房主的手機好像沒反應，請房主把畫面打開。</p><button data-a="mjtake">房主離開了，改由我發牌（這一局重發）</button></div>`; if (N.fail && Date.now() - N.fail < 8000) return '<div class="mbar"><p>網路不穩，正在重送……</p></div>'; return '';
}
function mjNetView() {
  const N = mjNet, back = '<button data-a="mjout0">回麻將首頁</button>';
  if (N.st === 'off') return `<div class="lpass"><h1>連不上房間</h1><p>請檢查網路，再試一次。</p><div class="row"><button class="go" data-a="mjretry">再試一次</button>${back}</div></div>`;
  if (N.st === 'deny') return `<div class="lpass"><h1>連線功能沒有開</h1><p>先玩「跟電腦玩」。</p>${back}</div>`;
  if (N.st === 'none') return `<div class="lpass"><h1>找不到房間 ${N.code}</h1><p>房號可能打錯了，或是房間已經關了。</p>${back}</div>`;
  if (!N.P) return `<div class="lpass"><p class="lwait">正在連到房間 ${N.code}……</p>${back}</div>`;
  const P = N.P, i = P.p.findIndex(p => p.id === N.pid), full = !P.p.some(p => p.ai), o = P.o;
  return `<div class="llob"><div class="lqr">${N.qr}<small>掃描加入</small></div><div class="lcode"><small>房號</small><b>${N.code}</b><small>在「台灣麻將」選「連線」，輸入房號</small></div></div>
  <ul class="lseat">${P.p.map((p, j) => `<li>${mjFace(p.a, p.ai ? 'n' : 'h')}<b>${p.ai ? MJPPL[p.a].n : esc(p.n)}${j === i ? '（我）' : ''}</b><small>${p.ai ? '電腦補位' : p.id === P.h ? '房主' : '準備好了'}</small>${N.host && !p.ai && j !== i ? `<button class="lite" data-a="mjkick" data-v="${p.id}">請出去</button>` : ''}</li>`).join('')}</ul>
  ${i < 0 ? (full ? '<p class="lwait">房間滿了。</p>' : N.join ? `<p class="lwait">${Date.now() - N.join.t > 1e4 ? '房主沒有回應，請房主把這個畫面打開' : '正在入座……'}</p>` : `<form class="ljn" data-a="mjsit"><label class="lnick">你的綽號（不要用真名）<input id="mjnick" maxlength="8" value="${esc(mS().nick || S.liar.nick)}" autocomplete="off" placeholder="最多 8 個字"></label><button class="go">加入</button></form>`) : ''}
  ${i >= 0 || (!full && !N.join) ? `<div class="lopt"><h3>你的人物</h3>${mjPick('mjchar', [i >= 0 ? P.p[i].a : mjFreeA(P)], mjHumans(P, N.pid))}</div>` : ''}
  ${N.host ? `${mjRdSeg(o.rd)}${mjSecSeg(o.sec)}${mjLvSeg(o.lv)}${mjSpSeg(o.sp)}<p class="dim">牌由你的手機發，打牌時請不要鎖螢幕或切到別的程式。</p><div class="row"><button class="go" data-a="mjstart">開始</button><button class="lite" data-a="mjbye">關掉房間</button></div>` : `${i >= 0 ? `<p class="lwait">等房主按開始</p>` : ''}<p class="dim">${{ 1: '一圈', 2: '兩圈', 4: '一將（四圈）' }[o.rd]}，${o.sec ? `每一手限時 ${o.sec} 秒` : '不限時'}</p><div class="row">${i >= 0 ? '<button class="lite" data-a="mjbye">離開房間</button>' : back}</div>`}${mjRules()}`;
}
function mjAskLeave() { const N = mjNet, i = N.P ? N.P.p.findIndex(p => p.id === N.pid) : -1; if (i < 0) { if (MJXJ) mjHome(); else location.hash = 'mj'; return; } const other = N.host && N.P.p.some(p => p.id && p.id !== N.pid); dlg(`<div><h2>離開這一桌？</h2><p>你的位子會由電腦接著打。${other ? '牌是你的手機發的，所以這一局會換人重發，分數不變。' : ''}</p><div class="row"><button class="go" data-a="${MJXJ ? 'mjbyex' : 'mjbye'}">${MJXJ ? '回仙境' : '離開'}</button><button data-a="dclose">繼續打</button></div></div>`); }
async function mjBye() {
  const N = mjNet; let w = null; if ($('#dlg').open) $('#dlg').close(); if (!N) return; const s = mjStore(); delete s.code; delete s.G; try { localStorage.setItem(MJKEY, JSON.stringify(s)); } catch { /* 同上 */ }
  if (N.host && N.L) { const G = N.G; mjStand(G, N.pid); G.h = ''; if (!G.p.some(p => p.id)) G.s = 'closed'; N.host = false; const g = JSON.stringify(mjPub(G)); w = N.L.tx(N.code, d => ({ g, c: {}, r: {}, v: (int(d && d.v, 0) + 1) % 1e9 })).catch(() => { /* 離線就直接離開，別人可以接手 */ }); } else if (N.P) w = mjPut(N, { t: 'leave' });
  location.hash = 'mj'; return w;
}
const mjNetActs = {
  mjnew() { mjCreate(); }, mjjoin() { const c = $('#mjcode').value.trim(); if (!/^[1-9]\d{4}$/.test(c)) return void toast('房號是 5 個數字'); if (!mjNick()) return; mjAuto = true; location.hash = 'mj/' + c; }, mjback() { location.hash = 'mj/' + mjStore().code; }, mjout0() { location.hash = 'mj'; }, mjretry() { mjEnter(mjNet.code); }, mjsit() { mjJoin(); },
  mjstart() { const N = mjNet; if (!N || !N.host || N.G.s !== 'lobby') return; const q = N.G.q; mjStart(N.G, ri(4)); mjAfter(N, q); $('#m').scrollTop = 0; },
  mjlobby() { const N = mjNet; if (N && N.host) { N.G.s = 'lobby'; N.G.q++; N.G.p.forEach(p => { p.s = 0; }); mjPush(N); } },
  mjkick(v) { const N = mjNet; if (N && N.host && mjStand(N.G, v)) mjPush(N); }, mjbye() { mjBye(); }, async mjbyex() { await Promise.race([mjBye(), new Promise(r => setTimeout(r, 2500))]).catch(() => 0); mjHome(); }, mjtake() { const N = mjNet; if (N && N.stuck) mjTake(N); },
  mjgone(v) { const p = mjNet.P.p.find(p => p.id === v); if (p) dlg(`<div><h2>不等 ${esc(p.n)} 了？</h2><p>先由電腦幫他打，他回來按一下就能接著玩。</p><div class="row"><button class="go" data-a="dclose">再等一下</button><button data-a="mjgoneok" data-v="${v}">不等了，開下一局</button></div></div>`); },
  mjgoneok(v) { $('#dlg').close(); const N = mjNet; if (N && N.P) { const o = { t: 'gone', q: N.P.q, id: v }; if (N.host) mjGot(N, N.pid, o); else mjPut(N, { ...o, r: ri(1e6) }); } },
  mjhere() { const N = mjNet; N.back = Date.now(); mjSend({ t: 'back', r: ri(1e6) }); },
  mjshare() { const N = mjNet; dlg(`<div><h2>房號 ${N.code}</h2><div class="lqr big">${N.qr}</div><div class="row"><button data-a="mjcopy">複製連結</button><button data-a="dclose">關閉</button></div></div>`); }, mjcopy() { copy(location.href.split('#')[0].split('?')[0] + '#mj/' + mjNet.code); }
};
let mjAuto = false; /* 打房號進來的人，連上就直接入座 */
/* 換頁或網址改變時 */
function mjRoute(sub) {
  mjDirty = false; if (cur !== 'mj') { document.body.classList.remove('mjon', 'mjrot'); mj = null; tnHush(); mjLeave(); return; }
  if (!$('#mjfaces')) mjFaces(); const c = /^[1-9]\d{4}$/.test(sub) ? sub : '';
  if (c) { mj = null; mS().kind = 'net'; if (!mjNet || mjNet.code !== c) mjEnter(c); } else mjLeave();
}
const mjActs = {
  mjkind(v) { mS().kind = v === 'net' ? 'net' : 'ai'; }, mjlv(v) { mjSet('lv', clamp(int(v, 1), 0, 2)); }, mjrd(v) { mjSet('rd', [1, 2, 4].includes(+v) ? +v : 1); }, mjsp(v) { mjSet('sp', clamp(int(v, 1), 0, 2)); }, mjsec(v) { mjSet('sec', MJSEC.includes(+v) ? +v : 30); },
  mjgo() { mjSolo(mjNew1()); $('#m').scrollTop = 0; }, mjcont() { const G = mjSaved(); if (G) mjSolo(G); },
  mjtap(v) { const V = mjV(), o = V && mjCan(V); if (!o || V.P.s !== 'turn' || V.P.t !== V.i || V.P.p[V.i].au) return; if (mjSel === +v) return mjActs.mjout(); mjSel = +v; clack(.1); },
  mjout() { const V = mjV(); if (V && V.me && mjSel !== null) { const t = mjHand(V.me)[mjSel]; if (t !== undefined) mjDo({ a: 'out', x: t }); } },
  mjdo(v, b) { mjDo({ a: v, ...(b.dataset.s !== undefined ? { x: +b.dataset.s } : {}) }); },
  mjnext() { if (mj) { mjNext(mj.G); mj.at = Date.now() + 1500; mjKeep(); } else if (mjNet && mjNet.P) mjSend({ t: 'next', q: mjNet.P.q }); $('#m').scrollTop = 0; },
  mjhelp() { dlg(`<div><h2>規則和台數</h2><div class="lrule mdl">${mjRuleText()}</div><div class="row mstk"><button class="go" data-a="dclose">關閉</button></div></div>`); },
  mjtalk() { mS().talk = !mS().talk; mjSay = null; if (!mS().talk) tnHush(); mjActs.mjmenu(); },
  mjchars() { const V = mjV(); if (!V || V.i < 0) return void toast('入座之後才能換人物'); dlg(`<div><h2>換我的人物</h2>${mjPick('mjchar', [V.P.p[V.i].a], mjHumans(V.P, V.P.p[V.i].id).filter(a => a !== V.P.p[V.i].a))}<div class="row"><button class="go" data-a="dclose">關閉</button></div></div>`); },
  mjchar(v) {
    v = +v; if (!MJPPL[v]) return; mS().me = v; if ($('#dlg').open) $('#dlg').close();
    if (mj) { if (mjSwap(mj.G, 0, v)) mjKeep(); } else if (mjNet && mjNet.P && mjNet.P.p.some(p => p.id === mjNet.pid)) mjSend({ t: 'char', a: v, r: ri(1e6) });
  },
  mjfoe(v) { const f = mjFoe(); v = +v; mS().foe = f.includes(v) ? f.filter(x => x !== v) : [...f, v].slice(-3); },
  mjturn() { mS().up = !mS().up; $('#dlg').close(); }, mjquiet() { S.mute = !S.mute; if (S.mute) tnHush(); head(); mjActs.mjmenu(); }, mjtip2() { mS().tip = !mS().tip; mjActs.mjmenu(); },
  mjmenu() { const N = mjNet, tall = innerHeight > innerWidth && innerWidth < 600; dlg(`<div><h2>選單</h2><div class="mmenu">${tall ? `<button data-a="mjturn">牌桌改成${mS().up ? '橫放' : '直放'}</button>` : ''}<button data-a="mjquiet">聲音：${S.mute ? '關' : '開'}</button><button data-a="mjtip2">提示聽牌：${mS().tip ? '開' : '關'}</button><button data-a="mjtalk">人物說話：${mS().talk ? '開' : '關'}</button><button data-a="mjchars">換我的人物</button><button data-a="mjhelp">規則和台數</button>${N ? `<button data-a="mjshare">房號 ${N.code}，邀人加入</button>` : ''}<button data-a="mjquit">${MJXJ ? '回仙境' : '離開牌桌'}</button><button class="go" data-a="dclose">繼續打</button></div></div>`); },
  mjquit() { if ($('#dlg').open) $('#dlg').close(); if (mj) { mjActs.mjquit0(); if (MJXJ) mjHome(); } else mjAskLeave(); }, mjquit0() { mj = null; tnHush(); mjOldQ = ''; }, mjhome() { mjHome(); },
  ...mjNetActs
};
const mjEdits = { mjtip(e) { mS().tip = e.checked; } };
function mjSet(k, v) { const N = mjNet; if (N && N.host && N.G.s === 'lobby') { N.G.o[k] = v; mjPush(); } mS()[k] = v; }
