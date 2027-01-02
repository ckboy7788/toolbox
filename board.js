'use strict';
/* 棋藝館的畫面與連線。規則在 board-rule.js，電腦對手在 board-ai.js（背景執行緒）。
   連線和吹牛、麻將共用 liar/{房號} 這種文件與 liar-net.js，不必改資料庫規則。棋步是公開的，所以兩邊都能寫；
   每次寫入都用交易檢查「手數還是不是這一手」，再用 csPlay 驗一次規則。
   下完一盤會用 postMessage 和 localStorage 的 ck-game-scores 把積分交給格物仙境（格式見 csScore）。 */
const chessFresh = () => ({ g: 'gomoku', kind: 'ai', lv: 1, sz: 9, komi: 7.5, ban: false, side: 1, sec: 0, nsec: 60, tip: true, talk: true, cf: matchMedia('(pointer:coarse)').matches, me: -1, foe: -1, nick: '', rec: {} });
const cS = () => S.chess, CXLV = ['', '入門', '初級', '中級', '高級'], CXSEC = [0, 30, 60, 120], CXFROM = new URLSearchParams(location.search).get('from') === 'xianjing', CXGAME = 'ck-bd-game', CXKEY = 'ck-bd-net';
const CXV = new URL(document.currentScript.src).search;
let cx = null, cxNet = null, cxDirty = false, cxWait = false, cxAuto = false, cxSay = null, cxFx = null;

/* 下棋時的台詞，順序和 MJPPL 的人物相同 */
const CXSAY = [
  { go: ['來下棋囉！', '手下留情喔'], take: ['這個我收下啦', '剛剛好，謝謝'], ck: ['將軍囉！'], ow: ['唉唷，被你看到了'], win: ['今天手氣真好！'], lose: ['你好厲害，再來！'], chat: ['慢慢想，不要急', '這步有意思', '我再看一下'] },
  { go: ['年輕人，請多指教', '觀棋不語真君子'], take: ['老人家不客氣了', '起手無回喔'], ck: ['將軍！小心囉'], ow: ['嗯，老花眼沒看到'], win: ['薑還是老的辣'], lose: ['後生可畏啊'], chat: ['下棋像種田，要等', '這步我想很久了', '好棋，好棋'] },
  { go: ['歡迎光臨～', '今天想怎麼下？'], take: ['這份幫你收走～', '加一份！'], ck: ['將軍，請取餐！'], ow: ['啊，做錯杯了'], win: ['完美比例！'], lose: ['嗚，重做一杯'], chat: ['搖一搖再下', '半糖少冰剛剛好', '嗯，選這個'] },
  { go: ['出發！', '熱身完畢！'], take: ['超車囉！', '衝啊！'], ck: ['將軍！衝刺！'], ow: ['哎呀，摔車了'], win: ['抵達終點！'], lose: ['下一圈追回來！'], chat: ['保持節奏', '風好舒服', '往前衝就對了'] },
  { go: ['請多多指教', '先算一下'], take: ['符合預期', '計算完畢'], ck: ['將軍，請驗算'], ow: ['這是誤差……'], win: ['證明完畢'], lose: ['需要重新驗算'], chat: ['再多算一步', '這步合理', '有趣的問題'] },
  { go: ['吼！開始囉！', '我準備好了！'], take: ['吼！抓到了！', '這個我要定了！'], ck: ['吼！將軍！'], ow: ['嗚，好痛'], win: ['虎虎生風！'], lose: ['變小貓了……'], chat: ['肚子有點餓', '我有在認真喔', '看我的！'] },
  { go: ['開張囉，喵！', '隨便坐，喵'], take: ['這個香，喵！', '我收下了，喵'], ck: ['將軍，喵！'], ow: ['喵嗚……'], win: ['今日完售，喵！'], lose: ['烤焦了，喵……'], chat: ['打個呵欠，喵', '就下這裡，喵', '嗯喵……'] },
  { go: ['三、二、一，發射！', '月球報到！'], take: ['對接成功！', '訊號收到'], ck: ['將軍，倒數計時！'], ow: ['偏離軌道了'], win: ['這是一大步！'], lose: ['返航重來'], chat: ['地球好漂亮', '軌道修正中', '氧氣充足'] }
];

/* ---------- 棋子、棋盤的圖（全部自己畫） ---------- */
const CXART = ['',
  '<circle cx="20" cy="12.500" r="5.500"/><path d="M13 32c0-7 4-8 5-14h4c1 6 5 7 5 14z"/><path d="M14.500 18.500h11" stroke-linecap="round"/>',
  '<path d="M12 32c-1-8 7-10 7-15-3 2-6 5-9 3l-1-3 7-8 .500-4 4 3c9 0 12 9 10 24z"/><path d="M26 14c2 4 2 9 1.500 14" fill="none"/><circle cx="17.500" cy="12.500" r="1.100" stroke-width="2"/>',
  '<circle cx="20" cy="6.500" r="2.300"/><path d="M20 9c7 5 8 10 5 14l-2 2 3 7H14l3-7-2-2c-3-4-2-9 5-14z"/><path d="M20 13v7M16.800 16.300h6.400M16 25h8" fill="none" stroke-linecap="round"/>',
  '<path d="M10 7h4.500v3h3V7h5v3h3V7H30v8l-3.500 3v9l3 5h-19l3-5v-9L10 15z"/><path d="M13.500 18h13M13.500 27h13" fill="none"/>',
  '<path d="m8 12 5.500 9L15 9l5 11 5-11 1.500 12L32 12l-3.500 16 2 4h-21l2-4z"/><circle cx="8" cy="11" r="2"/><circle cx="15" cy="7.500" r="2"/><circle cx="25" cy="7.500" r="2"/><circle cx="32" cy="11" r="2"/><path d="M12 27.500h16" fill="none"/>',
  '<path d="M20 3v8M16.500 6h7" fill="none" stroke-width="2.600" stroke-linecap="round"/><path d="M20 13c3-4 12-3 11 4-1 4-4.500 6-4.500 10l2 5h-17l2-5c0-4-3.500-6-4.500-10-1-7 8-8 11-4z"/><path d="M20 13v10M13.500 27h13" fill="none"/>'];
const cxMan = (g, p) => { const a = Math.abs(p), w = p > 0;
  if (g === 'chess') return `<g transform="translate(-5 -5) scale(.25)" fill="${w ? '#fffaf0' : '#2b2622'}" stroke="${w ? '#2b2622' : '#e9dcc6'}" stroke-width="${w ? 1.6 : 1.2}" stroke-linejoin="round">${CXART[a]}<rect x="9" y="32" width="22" height="4.500" rx="2"/></g>`;
  if (g === 'xiangqi') return `<circle r="4.650" cy=".35" fill="#6b3d14"/><circle r="4.600" fill="url(#cxw)" stroke="#8a5420" stroke-width=".25"/><circle r="3.850" fill="none" stroke="${w ? '#b8231c' : '#1d2420'}" stroke-width=".28"/><text y="2.050" text-anchor="middle" font-size="5.700" font-weight="700" fill="${w ? '#b8231c' : '#1d2420'}">${csXN(p)}</text>`;
  return `<ellipse cx=".3" cy=".55" rx="4.600" ry="4.500" fill="#0004"/><circle r="4.550" fill="url(#${w ? 'cxb' : 'cxl'})"/>`; };
const CXDEF = '<defs><radialGradient id="cxb" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#7a7a80"/><stop offset=".45" stop-color="#26262b"/><stop offset="1" stop-color="#08080a"/></radialGradient><radialGradient id="cxl" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#f1efe8"/><stop offset="1" stop-color="#b9b4a6"/></radialGradient><radialGradient id="cxw" cx=".4" cy=".3" r=".85"><stop offset="0" stop-color="#fff3d2"/><stop offset=".7" stop-color="#f0cf94"/><stop offset="1" stop-color="#cf9a55"/></radialGradient><linearGradient id="cxt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eac182"/><stop offset="1" stop-color="#d9a45c"/></linearGradient></defs>';
/* o：flip 反轉、sel 選到的、to 可以走的點、gh 預覽、hint [起, 終]、tap 能不能點、dead 死子、own 數地 */
function cxBoard(G, o = {}) {
  const g = G.g, P = G.P, sq = g === 'chess', w = sq ? 8 : g === 'xiangqi' ? 9 : G.n, h = sq ? 8 : g === 'xiangqi' ? 10 : G.n, F = o.flip, X = p => (F ? w - 1 - p % w : p % w) * 10, Y = p => { const r = p / w | 0; return (F ? h - 1 - r : r) * 10; }, at = (p, s, c = '', st = '') => `<g transform="translate(${X(p)} ${Y(p)})"><g class="${c}"${st ? ` style="${st}"` : ''}>${s}</g></g>`, W = w * 10 - 10, H = h * 10 - 10, m = sq ? 5 : g === 'xiangqi' ? 6.5 : 7.5, L = []; let pad = sq ? 3.4 : 0;
  L.push(`<rect x="${-m - pad}" y="${-m - pad}" width="${W + 2 * m + 2 * pad}" height="${H + 2 * m + 2 * pad}" rx="2" fill="${sq ? '#5a3416' : 'url(#cxt)'}"/>`);
  if (sq) { for (let p = 0; p < 64; p++) L.push(`<rect x="${X(p) - 5}" y="${Y(p) - 5}" width="10" height="10" fill="${(p + (p >> 3)) & 1 ? '#7d9a6a' : '#f2e8cf'}"/>`); for (let i = 0; i < 8; i++) L.push(`<text x="${i * 10}" y="77.600" class="cn">${'abcdefgh'[F ? 7 - i : i]}</text><text x="-6.700" y="${i * 10 + .9}" class="cn">${F ? i + 1 : 8 - i}</text>`); }
  else {
    let d = ''; for (let r = 0; r < h; r++) d += `M0 ${r * 10}h${W}`; for (let c = 0; c < w; c++) d += g === 'xiangqi' && c && c < 8 ? `M${c * 10} 0v40M${c * 10} 50v40` : `M${c * 10} 0v${H}`; if (g === 'xiangqi') d += 'M30 0l20 20M50 0 30 20M30 70l20 20M50 70 30 90';
    L.push(`<path d="${d}" fill="none" stroke="#5b3a17" stroke-width=".35"/><rect x="-.6" y="-.6" width="${W + 1.2}" height="${H + 1.2}" fill="none" stroke="#5b3a17" stroke-width=".7"/>`);
    if (g === 'xiangqi') { L.push(`<text x="20" y="47.100" class="rv">${F ? '漢界' : '楚河'}</text><text x="60" y="47.100" class="rv">${F ? '楚河' : '漢界'}</text>`); let t = ''; for (const [x, y] of [[1, 2], [7, 2], [1, 7], [7, 7], ...[0, 2, 4, 6, 8].flatMap(x => [[x, 3], [x, 6]])]) for (const a of [-1, 1]) for (const b of [-1, 1]) if (!(x === 0 && a < 0) && !(x === 8 && a > 0)) t += `M${x * 10 + a} ${y * 10 + b * 2.6}v${-b * 1.6}h${a * 1.6}`; L.push(`<path d="${t}" fill="none" stroke="#5b3a17" stroke-width=".3"/>`); }
    else { csStarPts(w).forEach(p => L.push(`<circle cx="${X(p)}" cy="${Y(p)}" r=".95" fill="#5b3a17"/>`)); if (o.co !== false) for (let i = 0; i < w; i++) L.push(`<text x="${i * 10}" y="-5" class="cn k">${csCoord(w, i, g === 'go')[0]}</text><text x="-6" y="${i * 10 + .9}" class="cn k">${h - i}</text>`); }
  }
  const l = G.last, dt = Date.now() - (o.at || 0), mv = dt < 600, two = g === 'chess' || g === 'xiangqi';
  if (l && two) for (const p of [l.f, l.to]) L.push(sq ? `<rect x="${X(p) - 5}" y="${Y(p) - 5}" width="10" height="10" fill="#ffd84a80"/>` : `<rect x="${X(p) - 4.9}" y="${Y(p) - 4.900}" width="9.800" height="9.800" rx="1.500" fill="none" stroke="#1769c2" stroke-width=".5" stroke-dasharray="2.500 1.700"/>`);
  if (o.sel >= 0) L.push(sq ? `<rect x="${X(o.sel) - 5}" y="${Y(o.sel) - 5}" width="10" height="10" fill="#5cc2ff99"/>` : `<circle cx="${X(o.sel)}" cy="${Y(o.sel)}" r="5.300" fill="#2b9bf0"/>`);
  if (o.ck) { const k = P.k[P.t > 0 ? 0 : 1]; L.push(`<circle cx="${X(k)}" cy="${Y(k)}" r="5.400" fill="#e0261b" class="ckk"/>`); }
  for (let p = 0; p < P.b.length; p++) { const v = P.b[p]; if (!v) continue; const nw = l && l.to === p && mv; let c = '', st = ''; if (nw && two) { c = 'mv'; st = `--dx:${X(l.f) - X(p)}px;--dy:${Y(l.f) - Y(p)}px;animation-delay:-${dt}ms`; } else if (nw) { c = 'dp'; st = `animation-delay:-${dt}ms`; } if (o.dead && o.dead.includes(p)) c += ' dd'; L.push(at(p, cxMan(g, v), c, st)); }
  if (l && mv && l.cap.length) { const c = two ? l.c : P.t; l.cap.forEach(p => { if (p !== l.to) L.push(at(p, cxMan(g, c), 'ot', `animation-delay:-${dt}ms`)); }); }
  if (l && !two && l.to >= 0 && !(G.over && G.over.line)) L.push(at(l.to, `<circle r="1.500" fill="none" stroke="${P.b[l.to] > 0 ? '#fff' : '#c2201a'}" stroke-width=".8"/>`));
  if (G.over && G.over.line) G.over.line.forEach(p => L.push(at(p, '<circle r="4.800" fill="none" stroke="#e0261b" stroke-width=".9"/>')));
  if (o.dead) o.dead.forEach(p => L.push(at(p, '<path d="m-2.500-2.500 5 5m0-5-5 5" stroke="#e0261b" stroke-width="1"/>')));
  if (o.own) o.own.forEach((v, p) => { if (v && !P.b[p]) L.push(at(p, `<rect x="-1.500" y="-1.500" width="3" height="3" fill="${v > 0 ? '#111' : '#fff'}" stroke="#7a5a30" stroke-width=".3"/>`)); });
  if (o.to) o.to.forEach(p => L.push(P.b[p] ? at(p, `<circle r="4.800" fill="none" stroke="#e0261b" stroke-width=".8"/>`) : at(p, '<circle r="1.700" fill="#1f8a5b" stroke="#fff" stroke-width=".4"/>')));
  if (o.gh >= 0) L.push(`<path d="M${X(o.gh)} ${-m}v${H + 2 * m}M${-m} ${Y(o.gh)}h${W + 2 * m}" stroke="#1769c2" stroke-width=".5"/>` + at(o.gh, `<g opacity=".8">${cxMan(g, P.t)}</g><circle r="5.100" fill="none" stroke="#1769c2" stroke-width=".7"/>`));
  if (o.cu >= 0) L.push(at(o.cu, '<rect x="-5" y="-5" width="10" height="10" fill="none" stroke="#c0188c" stroke-width=".8"/>'));
  if (o.hint) { const [a, b] = o.hint; if (a >= 0) { const x1 = X(a), y1 = Y(a), x2 = X(b), y2 = Y(b), n = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / n, uy = (y2 - y1) / n; L.push(`<g class="hn"><path d="M${x1 + ux * 4} ${y1 + uy * 4}L${x2 - ux * 4} ${y2 - uy * 4}" stroke="#7a2bd0" stroke-width="1.500"/><path d="M${x2 - ux * 1.500} ${y2 - uy * 1.500}l${-ux * 3.500 - uy * 2} ${-uy * 3.500 + ux * 2} ${uy * 4} ${-ux * 4}z" fill="#7a2bd0"/></g>`); } else L.push(at(b, '<circle r="4.300" fill="#7a2bd033" stroke="#7a2bd0" stroke-width="1"/>', 'hn')); }
  if (o.tap) for (let p = 0; p < P.b.length; p++) L.push(`<rect x="${X(p) - 5}" y="${Y(p) - 5}" width="10" height="10" fill="#0000" data-a="cxtap" data-v="${p}"/>`);
  return `<svg class="cxsvg" viewBox="${-m - pad} ${-m - pad} ${W + 2 * m + 2 * pad} ${H + 2 * m + 2 * pad}" role="img" aria-label="${CSG[g].n}棋盤">${CXDEF}${L.join('')}</svg>`;
}
const cxDot = (g, c) => `<svg class="cxd" viewBox="-5.200 -5.200 10.400 10.800" aria-hidden="true">${CXDEF}${cxMan(g, g === 'xiangqi' ? 7 * c : g === 'chess' ? 6 * c : c)}</svg>`;
/* 選棋頁上的小圖 */
const cxMini = g => { const G = csNew(g, { sz: 9 }, g === 'gomoku' ? [112, 97, 113, 111, 98, 126, 128, 83] : g === 'go' ? [20, 24, 56, 60, 30, 38, 29, 42, 50] : []); if (g === 'gomoku') return cxBoard(G, { co: false }).replace(/viewBox="[^"]+"/, 'viewBox="35 35 70 70"'); return cxBoard(G, { co: false }); };

/* ---------- 電腦對手（背景執行緒） ---------- */
let cxW = null, cxJob = null;
function cxStop() { if (cxJob && cxW) { cxW.terminate(); cxW = null; } cxJob = null; }
function cxAsk(G, k, lv, cb) {
  cxStop(); try { if (!cxW) { cxW = new Worker('board-ai.js' + CXV); } } catch { return toast('這個瀏覽器不能跑電腦對手，可以改玩兩人對下'); }
  const J = cxJob = { id: Date.now() + '' + ri(1e6), cb }; cxW.onmessage = e => { if (cxJob === J && e.data.id === J.id) { cxJob = null; cb(e.data); } }; cxW.onerror = e => { console.warn('cx', e.message); if (cxJob === J) { cxW = null; cxJob = null; if (cx) cx.err = true; toast('電腦對手沒有回應，請按「再想一次」'); cxRedraw(); } };
  cxW.postMessage({ id: J.id, k, g: G.g, o: G.o, m: csPack(G.moves), lv });
}

/* ---------- 現在的棋局 ---------- */
/* 統一成 { G, my（1、-1；0＝兩人同一支手機；2＝旁觀）, res, seat: {1:…, -1:…} } */
function cxV() {
  if (cx) return { G: cx.G, my: cx.my, res: cx.res, C: cx, sec: cx.G.o.sec || 0, seat: { [cx.my || 1]: { n: cx.my ? '我' : CSG[cx.G.g].side[0] + '方', a: cx.my ? cxMeA() : -1 }, [-(cx.my || 1)]: cx.my ? { n: MJPPL[cx.foe].n, a: cx.foe, ai: 1 } : { n: CSG[cx.G.g].side[1] + '方', a: -1 } } };
  const N = cxNet; if (!N || !N.P || !N.G) return null; const P = N.P, i = cxSeat(N), sd = j => j === P.fs ? 1 : -1, seat = {}; P.p.forEach((p, j) => { seat[sd(j)] = p ? { n: j === i ? p.n + '（我）' : p.n, a: p.a } : { n: '離開了', a: -1 }; }); return { G: N.G, my: i < 0 ? 2 : sd(i), res: P.s === 'over' ? P.res : null, C: N, sec: P.o.sec, seat, net: N };
}
const cxOn = () => !!cx || !!(cxNet && cxNet.st === 'ok' && cxNet.P && cxNet.P.s !== 'lobby' && cxNet.G);
const cxMine = V => !V.res && !V.G.over && !V.G.cnt && (V.my === 0 || V.G.P.t === V.my) && !(V.net && V.net.pend);
const cxMeA = () => { if (!MJPPL[cS().me]) cS().me = ri(MJPPL.length); return cS().me; };
const cxTalk = (a, k, side, r = 1) => { if (!cS().talk || !CXSAY[a] || Math.random() > r) return; const L = CXSAY[a][k]; cxSay = { side, t: L[ri(L.length)], at: Date.now() }; };

/* 有人走了一步之後：聲音、動畫、台詞 */
function cxAfter(C, G, mover) {
  C.at = Date.now(); C.tAt = Date.now(); C.sel = -1; C.gh = -1; C.cu = -1; C.hint = null; C.pro = null; const l = G.last; if (!l) return; const V = cxV(), foe = V.my && V.my < 2 ? V.seat[-V.my] : null;
  if (l.pass) { cxFx = { t: '停一手', at: C.at }; beep(440, 0, .2, .2, 'triangle'); } else { clack(.9); if (l.cap.length) setTimeout(() => clack(.5), 110); }
  if (l.ck && !G.over) { cxFx = { t: '將軍！', at: C.at }; beep(660, .08, .14); beep(880, .22, .18); } else if (l.cap.length && G.g === 'go') cxFx = { t: `提 ${l.cap.length} 子`, at: C.at };
  if (G.warn) toast(`${CSG.xiangqi.side[G.warn > 0 ? 0 : 1]}方注意：再這樣一直將軍，就算長將犯規`);
  if (foe && foe.ai && !G.over) { const m = mover !== V.my; if (l.ck && m) cxTalk(foe.a, 'ck', -V.my); else if (l.cap.length) cxTalk(foe.a, m ? 'take' : 'ow', -V.my, .6); else if (m) cxTalk(foe.a, 'chat', -V.my, .12); }
}
function cxFin(V, w) { const my = V.my; if (my === 0 || my === 2 || w === 0) ding(); else if (w === my) { ding(); setTimeout(ding, 260); } else [330, 262].forEach((f, i) => beep(f, i * .16, .3, .25, 'triangle')); }

/* ---------- 積分 ---------- */
/* 格式由【格物仙境】訂定：每盤 0～10 分，少於 10 手不計；用過悔棋或小助理減半 */
function csScore(o) {
  const n = { type: 'ck-game-score', v: 1, ...o }; try { const k = 'ck-game-scores', L = JSON.parse(localStorage.getItem(k) || '[]'), A = Array.isArray(L) ? L : []; if (!A.some(x => x && x.id === n.id)) { A.push(n); localStorage.setItem(k, JSON.stringify(A.slice(-50))); } } catch { /* 不能存就只送訊息 */ }
  if (parent !== window) parent.postMessage(n, location.origin); return n.points;
}
const cxPts = (r, mode, lv, help, n) => { if (n < 10 || r === 'lose') return 0; const b = mode === 'online' ? 3 : [0, 1, 3, 6, 10][lv]; return mode === 'online' ? (r === 'win' ? 3 : 1) : Math.ceil((r === 'win' ? b : b / 2) / (help ? 2 : 1)); };

/* ---------- 跟電腦、兩人同機 ---------- */
function cxSaved() { try { const o = JSON.parse(localStorage.getItem(CXGAME)); if (!o || !CSG[o.g] || o.res) return null; const G = csNew(o.g, o.o, csUnpack(o.m)); return G.bad || G.over || (o.my && !MJPPL[o.foe]) ? null : { ...o, G }; } catch { return null; } }
function cxKeep() { if (!cx) return; try { localStorage.setItem(CXGAME, JSON.stringify({ g: cx.G.g, o: cx.G.o, m: csPack(cx.G.moves), my: cx.my, lv: cx.lv, foe: cx.foe, help: cx.help, id: cx.id, t0: cx.t0, res: cx.res ? 1 : 0 })); } catch { /* 不能存就算了 */ } }
function cxStart(two, same) {
  const s = cS(), o = { sec: s.sec }; if (s.g === 'go') { o.sz = s.sz; o.komi = s.komi; } if (s.g === 'gomoku') o.ban = s.ban; const my = two ? 0 : same && cx ? -cx.my : s.side || (ri(2) ? 1 : -1); let foe = same && cx ? cx.foe : s.foe; if (!two && (!MJPPL[foe] || foe === cxMeA())) { const L = MJPPL.map((x, i) => i).filter(i => i !== cxMeA()); foe = L[ri(L.length)]; }
  cxStop(); cx = { G: csNew(s.g, o), my, lv: s.lv, foe: two ? -1 : foe, help: 0, id: 'bd' + Date.now().toString(36) + ri(1e6).toString(36), t0: Date.now(), res: null, sel: -1, gh: -1, cu: -1, hint: null, at: 0, tAt: Date.now(), rv: null }; cxSay = cxFx = null; if (!two) cxTalk(foe, 'go', -my); cxKeep();
}
function cxCont() { const o = cxSaved(); if (!o) return; cxStop(); cS().g = o.g; cx = { G: o.G, my: o.my, lv: clamp(int(o.lv, 1), 1, 4), foe: o.foe, help: o.help, id: o.id, t0: o.t0, res: null, sel: -1, gh: -1, cu: -1, hint: null, at: 0, tAt: Date.now(), rv: null }; if (cx.G.cnt) cxCount(); }
/* 一盤結束：res＝{ w, why, d }（d＝圍棋的死子） */
function cxEnd(res) {
  const C = cx; if (!C || C.res) return; C.res = res; cxStop(); C.sel = C.gh = -1; C.hint = null; const V = cxV(); cxFin(V, res.w); cxFx = { t: res.w === 0 ? '和局' : C.my ? (res.w === C.my ? '你贏了！' : '輸了') : CSG[C.G.g].side[res.w > 0 ? 0 : 1] + '方勝', at: Date.now() };
  if (C.my) { const r = res.w === 0 ? 'draw' : res.w === C.my ? 'win' : 'lose', k = C.G.g, R = cS().rec, n = C.G.moves.length; R[k] = R[k] || {}; const a = R[k][C.lv] = Array.isArray(R[k][C.lv]) ? R[k][C.lv] : [0, 0, 0]; a[r === 'win' ? 0 : r === 'draw' ? 1 : 2]++; C.pts = csScore({ game: k, result: r, mode: 'cpu', level: C.lv, points: cxPts(r, 'cpu', C.lv, C.help, n), moves: n, secs: Math.round((Date.now() - C.t0) / 1000), id: C.id }); cxSay = null; cxTalk(C.foe, r === 'win' ? 'lose' : 'win', -C.my); } cxKeep(); save();
}
function cxDo(m) {
  const V = cxV(); if (!V) return false; const C = V.C, t = V.G.P.t; if (V.net) return cxSend(m);
  if (!csPlay(C.G, m)) { toast(C.G.why || '不能這樣走'); C.gh = -1; return false; } cxAfter(C, C.G, t); cxKeep(); if (C.G.over) cxEnd(C.G.over); else if (C.G.cnt) cxCount(); return true;
}
/* 圍棋停兩手：請電腦判斷死子 */
function cxCount() { const C = cx; C.dead = null; cxAsk(C.G, 'dead', 0, r => { if (cx !== C || !C.G.cnt) return; C.dead = r.dead; cxRedraw(); }); }
function cxThink() {
  const C = cx; C.wait = Date.now(); C.err = false; cxAsk(C.G, 'move', C.lv, r => {
    if (cx !== C || C.res) return; const go = () => { if (cx !== C || C.res || C.G.P.t === C.my || C.G.cnt) return; C.wait = 0; C.v = r.v; if (r.res) { cxEnd({ w: C.my, why: '電腦認輸' }); return cxRedraw(); } if (!Number.isInteger(r.m) || !cxDo(r.m)) { C.err = true; } cxRedraw(); };
    setTimeout(go, Math.max(0, 650 - (Date.now() - C.wait)));
  });
}
function cxBack() { const C = cx; if (!C || C.res || !C.G.moves.length) return; let n = C.G.moves.length; if (!C.my) n--; else { while (n > 0) { n--; if ((csNew(C.G.g, C.G.o, C.G.moves.slice(0, n)).P.t === C.my)) break; } } if (C.my && csNew(C.G.g, C.G.o, C.G.moves.slice(0, n)).P.t !== C.my) return toast('還沒有你的棋可以收回'); cxStop(); C.wait = 0; C.G = csNew(C.G.g, C.G.o, C.G.moves.slice(0, n)); if (C.my) C.help++; C.at = 0; C.tAt = Date.now(); C.sel = C.gh = -1; C.hint = null; C.pro = null; C.dead = null; cxKeep(); }

/* ---------- 小助理 ---------- */
function cxWhy(G, m) {
  const g = G.g, P = G.P, t = P.t, R = csNew(g, G.o, G.moves); if (g === 'go' && m === G.n * G.n) return '地盤都定了，可以停一手'; if (!csPlay(R, m)) return '';
  if (R.over && R.over.w === t) return '這一步就贏了';
  if (g === 'gomoku') { const mx = c => Math.max(...[0, 1, 2, 3].map(d => csRun(P.b, m, d, c).length)), a = mx(t), o = mx(-t); return o > 4 ? '對方下這裡就連五了，要先擋' : a === 4 ? '連成四顆，對方一定要擋' : o === 4 ? '擋住對方的連三' : a === 3 ? '連成三顆，繼續進攻' : '能往好幾個方向發展'; }
  if (g === 'go') { const c = R.last.cap.length; if (c) return `可以提掉對方 ${c} 子`; for (const q of csNbs(G.n)[m]) if (P.b[q] === t && csGroup(P.b, G.n, q).lib.length === 1) return '自己的棋只剩一口氣，先救'; for (const q of csNbs(G.n)[m]) if (P.b[q] === -t && csGroup(R.P.b, G.n, q).lib.length === 1) return '叫吃：對方那塊只剩一口氣'; return G.moves.length < G.n ? '開局先佔好位置' : '這裡對地盤影響比較大'; }
  const l = R.last, nm = p => g === 'chess' ? CSCN[Math.abs(p)] : csXN(p); if (l.cap.length) return `吃掉對方的${nm(l.c)}${l.ck ? '，還將軍' : ''}`; if (P.chk()) return '先解除對方的將軍'; if (l.ck) return '將軍，讓對方先應付'; if (P.hit(m >> 7, -t)) return `${nm(l.p)}正被對方盯上，先移開`; if (g === 'chess' && Math.abs(l.p) === 6 && Math.abs(l.to - l.f) === 2) return '入堡，讓國王躲到安全的地方'; return G.moves.length < 16 ? '開局先把棋子派出去' : '讓棋子走到更有用的位置';
}
function cxHint() {
  const V = cxV(); if (!V || !cxMine(V) || cxJob) return; if (V.net && !V.net.P.o.tip) return toast('這個房間沒有開小助理'); const C = V.C, n = V.G.moves.length; C.hw = true; if (cx) cx.help++; else V.net.help = 1;
  cxAsk(V.G, 'move', Math.max(3, cx ? cx.lv : 3), r => { C.hw = false; const W = cxV(); if (!W || W.C !== C || W.G.moves.length !== n || !Number.isInteger(r.m)) return; const G = W.G, two = G.g === 'xiangqi' || G.g === 'chess'; C.hint = { m: r.m, p: two ? [r.m >> 7, G.P.to(r.m)] : [-1, r.m], s: `${csNote(G, r.m)}：${cxWhy(G, r.m)}` }; if (!two && r.m >= G.P.b.length) C.hint.p = null; cxKeep(); cxRedraw(); });
}

/* ---------- 畫面 ---------- */
const cxSeg = (k, cur, L) => `<div class="chips">${L.map(([v, t]) => `<button data-a="cxset" data-s="${k}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}" aria-pressed="${String(cur) === String(v)}">${t}</button>`).join('')}</div>`, cxOpt = (h, b) => `<div class="lopt"><h3>${h}</h3>${b}</div>`;
const cxPick = (act, on, any) => `<div class="mpick">${any ? `<button type="button" data-a="${act}" data-v="-1" class="${on < 0 ? 'on' : ''}"><span class="cxq">？</span><span>隨機</span></button>` : ''}${MJPPL.map((x, a) => `<button type="button" data-a="${act}" data-v="${a}" class="${on === a ? 'on' : ''}" aria-pressed="${on === a}">${mjFace(a, on === a ? 'h' : 'n')}<span>${x.n}</span></button>`).join('')}</div>`;
const cxGameOpt = (g, o, net) => `${g === 'go' ? cxOpt('棋盤大小', cxSeg('sz', o.sz, [[9, '9 路（入門）'], [13, '13 路'], [19, '19 路']])) + cxOpt('白棋貼目', cxSeg('komi', o.komi, [[7.5, '7.5 目'], [0.5, '0.5 目（讓先）']])) : ''}${g === 'gomoku' ? cxOpt('黑棋禁手', cxSeg('ban', o.ban ? 1 : 0, [[0, '沒有'], [1, '有（三三、四四、長連）']])) : ''}${cxOpt('每一步限時', cxSeg(net ? 'nsec' : 'sec', o.sec, CXSEC.map(x => [x, x ? x + ' 秒' : '不限時'])))}`;
const cxGames = cur => `<div class="cxg">${Object.keys(CSG).map(k => `<button data-a="cxset" data-s="g" data-v="${k}" class="${cur === k ? 'on' : ''}" aria-pressed="${cur === k}">${cxMini(k)}<span><b>${CSG[k].n}</b><small>${CSG[k].d}</small></span></button>`).join('')}</div>`;
function chessView() {
  const on = cxOn(); document.body.classList.toggle('cxon', on); document.body.classList.toggle('cxin', CXFROM); if (on) return cxTable(cxV()); if (cxNet) return `<div class="t mj cxm">${cxNetView()}</div>`;
  const s = cS(), sv = cxSaved(), st = cxStore(), R = (s.rec || {})[s.g] || {}, rec = [1, 2, 3, 4].filter(l => Array.isArray(R[l])).map(l => `${CXLV[l]} ${R[l][0]} 勝 ${R[l][1]} 和 ${R[l][2]} 敗`).join('，'), sd = CSG[s.g].side;
  return `<div class="t mj cxm"><div class="row"><h1>棋藝館</h1>${CXFROM ? '<span class="sp"></span><button data-a="cxexit">回仙境</button>' : ''}</div>${cxGames(s.g)}${cxOpt('怎麼玩', cxSeg('kind', s.kind, [['ai', '跟電腦下'], ['net', '連線，和朋友下'], ['two', '兩人用同一台']]))}
  ${s.kind === 'net' ? `${st.code ? `<button class="go" data-a="cxback">回到房間 ${st.code}</button>` : ''}<label class="lnick">你的綽號（不要用真名）<input id="cxnick" maxlength="8" value="${esc(s.nick || S.liar.nick)}" autocomplete="off" placeholder="最多 8 個字"></label>${cxOpt('你的人物', cxPick('cxme', cxMeA()))}<div class="ljoin"><section><h3>我來開房間</h3><button class="go" data-a="cxnew" ${cxWait ? 'disabled' : ''}>開新房間</button></section><form data-a="cxjoin"><h3>加入別人的房間</h3><div class="row"><input id="cxcode" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="5 位數房號" aria-label="房號"><button class="go">加入</button></div></form></div>`
    : `${s.kind === 'ai' ? cxOpt('電腦的程度', cxSeg('lv', s.lv, [1, 2, 3, 4].map(l => [l, CXLV[l]])) + (s.g === 'go' && s.sz > 9 ? '<small>電腦在 9 路最會下，13 路、19 路會弱一些。</small>' : '')) + cxOpt('你拿哪一邊', cxSeg('side', s.side, [[1, `${sd[0]}（先下）`], [-1, `${sd[1]}（後下）`], [0, '隨機']])) : ''}<div class="row"><button class="go" data-a="cxgo">開始</button>${sv ? `<button data-a="cxcont">繼續上次的${CSG[sv.g].n}</button>` : ''}</div>${rec && s.kind === 'ai' ? `<small>你的${CSG[s.g].n}成績：${rec}</small>` : ''}<details class="lrule"><summary>更多設定</summary><div>${cxGameOpt(s.g, s)}${s.kind === 'ai' ? cxOpt('對手', cxPick('cxfoe', s.foe, 1)) + cxOpt('你的人物', cxPick('cxme', cxMeA())) : ''}</div></details>`}<details class="lrule"><summary>${CSG[s.g].n}的規則</summary><div>${cxRule(s.g)}</div></details></div>`;
}
/* 被吃掉的棋子 */
function cxLost(G, c) { const P = G.P; if (G.g === 'go') return P.cap[c > 0 ? 0 : 1] ? `<small>提 ${P.cap[c > 0 ? 0 : 1]} 子</small>` : ''; if (G.g === 'gomoku') return ''; const n = G.g === 'chess' ? [0, 8, 2, 2, 2, 1] : [0, 5, 2, 2, 2, 2, 2], L = []; for (const p of P.b) if (p * -c > 0 && n[p * -c]) n[p * -c]--; for (let k = n.length - 1; k > 0; k--) for (let i = 0; i < n[k]; i++) L.push(`<svg viewBox="-5 -5 10 10">${cxMan(G.g, -c * k)}</svg>`); return L.length ? `<span class="cxl" aria-label="吃了 ${L.length} 個">${L.join('')}</span>` : ''; }
function cxWho(V, c) {
  const p = V.seat[c], G = V.G, now = !V.res && !G.cnt && G.P.t === c, b = cxSay && cxSay.side === c ? Date.now() - cxSay.at : 1e9, mood = V.res ? (V.res.w === c ? 'h' : V.res.w ? 's' : 'n') : now ? 't' : 'n';
  return `<div class="cxp ${now ? 'now' : ''}">${p.a >= 0 ? mjFace(p.a, mood) : ''}${cxDot(G.g, c)}<div><b>${esc(p.n)}</b>${p.ai ? `<small>${CXLV[V.C.lv]}</small>` : ''}${cxLost(G, c)}</div>${now && V.sec ? `<i class="cxk" data-k="1">${cxClk(V)}</i>` : ''}${now && p.ai ? '<em class="cxth">想一想<i></i></em>' : ''}${b < 3000 ? `<q class="cxs" style="animation-delay:-${b}ms">${esc(cxSay.t)}</q>` : ''}</div>`;
}
const cxLeft = V => V.sec - (Date.now() - V.C.tAt) / 1000, cxClk = V => Math.max(0, Math.ceil(cxLeft(V)));
function cxTable(V) {
  const { C, my, res } = V, g = V.G.g, rv = res && C.rv !== null && C.rv !== undefined, G = rv ? csNew(g, V.G.o, V.G.moves.slice(0, C.rv)) : V.G, two = g === 'xiangqi' || g === 'chess', me = my === -1 ? -1 : 1, mine = cxMine(V), N = V.net, cnt = G.cnt && !res, dead = res && res.d && !rv ? res.d : cnt ? (N ? N.P.dd && N.P.dd.d : C.dead) : null, own = dead ? csArea(G.P.b, G.n, dead).own : null;
  const o = { flip: me < 0 && two, sel: C.sel, gh: C.gh, cu: C.cu, hint: C.hint && C.hint.p, at: rv ? 0 : C.at, tap: mine || (cnt && dead && my !== 2 && !(cx && my)), ck: two && !(G.over && G.over.w === 0) && G.P.chk(), dead, own }; if (C.sel >= 0) o.to = [...new Set(G.P.legal().filter(m => m >> 7 === C.sel).map(m => G.P.to(m)))];
  const sd = CSG[g].side, fx = cxFx ? Date.now() - cxFx.at : 1e9, B = [], b = (a, t, c = '', x = '') => B.push(`<button data-a="${a}" class="${c}" ${x}>${t}</button>`); let say = '';
  const nm = c => my === 0 || my === 2 ? esc(V.seat[c].n) : c === my ? '你' : esc(V.seat[c].n);
  if (res) {
    say = `<b class="big">${res.w === 0 ? '和局' : my === 0 || my === 2 ? `${nm(res.w)}贏了` : res.w === my ? '你贏了！' : '這盤輸了'}</b><span>${esc(res.why)}${C.pts ? `，得 ${C.pts} 分` : ''}</span>`;
    if (rv) say = `<b>第 ${C.rv} 手</b><span>${C.rv ? esc(csNote(csNew(g, G.o, V.G.moves.slice(0, C.rv - 1)), V.G.moves[C.rv - 1])) : '開局'}</span>`;
    const k = rv ? C.rv : V.G.moves.length; b('cxrv', '‹', 'sq', `data-v="${k - 1}" aria-label="上一手" ${k ? '' : 'disabled'}`); b('cxrv', '›', 'sq', `data-v="${k + 1}" aria-label="下一手" ${rv ? '' : 'disabled'}`);
    if (!N) b('cxagain', my ? '再下一盤（換邊）' : '再下一盤', 'go'); else if (my !== 2) { const r = N.P.rd, i = cxSeat(N); if (N.P.p.every(x => x)) b('cxready', r[i] ? '等對方……' : r[1 - i] ? '對方想再來，好！' : '再下一盤（換邊）', 'go', r[i] ? 'disabled' : ''); if (i === 0 || !N.P.p[0]) b('cxlobby', '換別種棋'); }
  } else if (C.pro) { say = '<b>兵升變成什麼？</b>'; C.pro.forEach(m => { const k = [5, 4, 3, 2][((m & 127) - 64) / 3 | 0]; B.push(`<button data-a="cxpro" data-v="${m}" class="cxpr" aria-label="${CSCN[k]}"><svg viewBox="-5 -5 10 10">${cxMan('chess', k * G.P.t)}</svg>${CSCN[k]}</button>`); }); }
  else if (cnt) {
    if (!dead) say = '<b>正在數地……</b>'; else { const a = csArea(G.P.b, G.n, dead), s = a.b - a.w - G.komi; say = `<b>黑 ${a.b}，白 ${a.w}＋貼 ${G.komi}：${s > 0 ? '黑' : '白'}勝 ${Math.abs(s)} 目</b><span>${cx && my ? '畫叉的是電腦判斷的死子' : '畫叉的是死子，點一下棋子可以更正'}</span>`; if (my !== 2) { const i = N ? cxSeat(N) : 0, ok = N && N.P.dd && N.P.dd.ok[i]; b('cxok', ok ? '等對方同意……' : N && N.P.dd && N.P.dd.ok[1 - i] ? '對方同意了，我也同意' : '同意，結束', 'go', ok ? 'disabled' : ''); b('cxres', '有疑問，繼續下'); } }
  } else {
    const of = N && N.P.of, i = N ? cxSeat(N) : -1;
    if (of && i >= 0 && of.i !== i) { say = `<b>${nm(-my)}${of.t === 'undo' ? '想收回剛才那一步' : '提議和局'}</b>`; b('cxyes', '好', 'go'); b('cxno', '不要'); }
    else {
      if (of && i >= 0) say = `<b>等對方回答${of.t === 'undo' ? '悔棋' : '和局'}……</b>`; else if (C.hint) say = `<b>小助理：</b><span>${esc(C.hint.s)}</span>`; else if (C.hw) say = '<span>小助理正在想……</span>';
      else if (C.err) { say = '<b>電腦沒有回應</b>'; b('cxerr', '再想一次', 'go'); } else if (mine) { const ck = two && G.P.chk(); say = C.gh >= 0 ? `<b>${csCoord(G.n, C.gh, g === 'go')}</b><span>再點一次，或按「下這裡」</span>` : `<b>${ck ? '被將軍了！' : ''}輪到${my ? '你' : nm(G.P.t)}（${sd[G.P.t > 0 ? 0 : 1]}）</b><span>${C.sel >= 0 ? '點綠點走過去' : two ? '點一顆自己的棋子' : '點棋盤上的交叉點'}</span>`; } else say = N && N.pend ? '<span>送出中……</span>' : `<span>輪到${nm(G.P.t)}</span>`;
      if (C.gh >= 0) b('cxput', '下這裡', 'go'); if (my !== 2) {
        if (g === 'go' && mine && C.gh < 0) b('cxpass', '停一手'); if (cx || (N && G.moves.length)) b('cxundo', N ? '請求悔棋' : '悔棋', '', G.moves.length ? '' : 'disabled'); if (my && cS().tip && (!N || N.P.o.tip)) b('cxhint', '小助理', '', mine && !C.hw ? '' : 'disabled');
        if (N && N.stuck) b('cxgone', '對方離開了，結束這盤');
      }
    }
  }
  const net = N && N.fail && Date.now() - N.fail < 8000 ? '<small>網路不穩，正在重送……</small>' : '';
  return `<div class="cxs0 g-${g}"><div class="cxh"><button data-a="cxmenu">選單</button><b>${CSG[g].n}</b><small>${N ? `房號 ${N.code}　` : ''}第 ${G.moves.length} 手</small></div>${cxWho(V, -me)}<div class="cxb">${cxBoard(G, o)}${fx < 1400 ? `<em class="cxfx" style="animation-delay:-${fx}ms">${cxFx.t}</em>` : ''}</div>${cxWho(V, me)}<div class="cxi" role="status"><p>${say}</p>${net}</div><div class="cxa">${B.join('')}</div></div>`;
}
const CXRULE = {
  gomoku: '<p>黑棋先下，兩人輪流把棋子下在交叉點上。橫、直、斜任何一個方向，先有五顆以上連在一起就贏。下滿 225 個點都沒有人連成五顆，就是和局。</p><p>禁手（可以在設定打開）：先下的黑棋比較有利，所以黑棋不能下出「三三」（同時做出兩個活三）、「四四」（同時做出兩個四）和「長連」（六顆以上）。如果那一步剛好連成五顆，就不算禁手。白棋沒有限制，長連也算贏。</p><p>小訣竅：兩頭都沒被擋的三顆叫「活三」，不擋就會變成擋不住的「活四」。</p>',
  go: '<p>黑棋先下，兩人輪流下在交叉點上，下了就不能移動。棋子旁邊相連的空點叫「氣」，同一塊棋的氣全部被對方堵住，就會被提掉。</p><p>不能下在沒有氣的地方，除非這一手能提掉對方。打劫：不能馬上把對方剛提的那一子提回來，要先在別處下一手。同樣的道理，任何一手都不能讓整個盤面和之前出現過的一模一樣。</p><p>覺得沒有地方好下，就按「停一手」。兩邊接連停一手就開始數地：活著的棋子加上圍住的空點，一個算一目。因為黑棋先下，白棋可以多加 7.5 目。沒有兩個真眼、逃不掉的棋是死子，數地時要拿掉。</p><p>對死子的判斷有疑問，可以按「繼續下」，把它下到清楚為止。</p>',
  xiangqi: '<p>紅棋先走。把對方的將（帥）將死就贏；對方沒有棋可以走（困斃），也算贏。</p><ul><li>俥、車：直走橫走，不限距離。</li><li>傌、馬：走「日」字。直的那一格有棋子擋住就不能走，叫「蹩馬腿」。</li><li>炮、包：走法和車一樣，但吃子時中間要剛好隔一顆棋子。</li><li>兵、卒：只能往前一格；過河後可以左右走，不能後退。</li><li>相、象：走「田」字，不能過河；田的中心有棋子就不能走，叫「塞象眼」。</li><li>仕、士：在九宮裡斜走一格。</li><li>帥、將：在九宮裡直走橫走一格。兩邊的將帥不能在同一直線上面對面，中間要有棋子隔開。</li></ul><p>同樣的盤面出現三次：如果只有一方每一步都在將軍，那一方犯規判輸（長將）；其他情況算和局。連續 60 回合沒有吃子，也是和局。比賽規則裡的「長捉」這裡沒有另外判，一樣算和局。</p>',
  chess: '<p>白棋先走。將死對方的國王就贏。</p><ul><li>國王：任何方向走一格。</li><li>皇后：直、橫、斜都可以，不限距離。</li><li>城堡：直走橫走；主教：斜走。都不限距離。</li><li>騎士：走 L 形，可以跳過別的棋子。</li><li>兵：往前一格，第一步可以走兩格；吃子要斜前方一格。</li></ul><p>入堡：國王和城堡都沒動過、中間沒有棋子時，把國王往城堡的方向移兩格，城堡會自己跳到另一邊。國王正被將軍，或要經過、走到會被攻擊的格子，就不能入堡。</p><p>吃過路兵：對方的兵一次走兩格、停在你的兵旁邊時，你可以在下一步馬上斜走到它後面那格，把它吃掉。</p><p>升變：兵走到最後一排，要換成皇后、城堡、主教或騎士。</p><p>沒有被將軍但沒有棋可以走，是和局（逼和）。同樣的盤面出現三次、連續 50 回合沒有吃子也沒有動兵、雙方剩下的棋子無法將死，也都是和局。</p>'
};
const cxRule = g => CXRULE[g] + '<p>積分：贏電腦依程度得 1、3、6、10 分，和局得一半；用過悔棋或小助理，分數減半。和朋友連線，贏得 3 分、和局 1 分。不到 10 手的棋不計分。</p>';

/* ---------- 操作 ---------- */
function cxTap(p) {
  const V = cxV(); if (!V) return; const { G, C } = V;
  if (G.cnt && !V.res) { const b = G.P.b; if (!b[p]) return; const L = new Set(V.net ? V.net.P.dd.d : C.dead), S0 = csGroup(b, G.n, p).S, k = L.has(p); S0.forEach(q => k ? L.delete(q) : L.add(q)); if (V.net) cxTx(P => { if (!P.dd) return false; P.dd = { d: [...L], ok: [0, 0] }; }); else C.dead = [...L]; return; }
  if (!cxMine(V)) return; C.cu = -1;
  if (G.g === 'gomoku' || G.g === 'go') { if (G.P.b[p]) return; if (cS().cf && C.gh !== p) { C.gh = p; clack(.15); return; } cxDo(p); return; }
  const t = G.P.t; if (G.P.b[p] * t > 0) { C.hint = null; C.sel = C.sel === p ? -1 : p; if (C.sel >= 0) { clack(.15); if (!G.P.legal().some(m => m >> 7 === p)) { toast(G.P.chk() ? '要先解除將軍，這顆棋子幫不上忙' : '這顆棋子現在不能走'); C.sel = -1; } } return; } if (C.sel < 0) return;
  const L = G.P.legal().filter(m => m >> 7 === C.sel && G.P.to(m) === p); if (!L.length) { C.sel = -1; return; } if (L.length > 1) { C.pro = L; return; } cxDo(L[0]);
}
const cxQuit = () => { cxStop(); cx = null; cxSay = cxFx = null; };
const chessActs = {
  cxset(v, b) {
    const k = b.dataset.s, s = cS(), N = cxNet, ok = { g: CSG[v] && v, kind: ['ai', 'net', 'two'].includes(v) && v, lv: clamp(int(v, 1), 1, 4), sz: [9, 13, 19].includes(+v) && +v, komi: +v === .5 ? .5 : 7.5, ban: +v === 1, side: clamp(int(v, 1), -1, 1), sec: CXSEC.includes(+v) ? +v : 0, nsec: CXSEC.includes(+v) ? +v : 60, fs: clamp(int(v, 0), 0, 2), ntip: +v === 1 }; if (!(k in ok) || ok[k] === false && k !== 'ban' && k !== 'ntip') return;
    if (N && N.P) return cxTx(P => { if (P.s !== 'lobby' || !P.p[0] || P.p[0].id !== N.pid) return false; if (k === 'g') P.g = ok.g; else if (k === 'fs') P.o.fs = ok.fs; else if (k === 'nsec') P.o.sec = ok.nsec; else if (k === 'ntip') P.o.tip = ok.ntip ? 1 : 0; else P.o[k] = k === 'ban' ? (ok.ban ? 1 : 0) : ok[k]; if (k in s && k !== 'sec') s[k] = ok[k]; }); if (k in s) s[k] = ok[k];
  },
  cxme(v) { v = +v; if (!MJPPL[v]) return; cS().me = v; const N = cxNet; if (N && cxSeat(N) >= 0) cxTx(P => { const p = P.p.find(x => x && x.id === N.pid); if (!p) return false; p.a = v; }); }, cxfoe(v) { cS().foe = MJPPL[+v] ? +v : -1; },
  cxgo() { cxStart(cS().kind === 'two'); }, cxcont() { cxCont(); }, cxagain() { if (cx) { cS().g = cx.G.g; cxStart(!cx.my, true); } }, cxtap(v) { cxTap(+v); }, cxput() { const V = cxV(); if (V && V.C.gh >= 0) cxDo(V.C.gh); }, cxpro(v) { cxDo(+v); }, cxpass() { const V = cxV(); if (V && V.G.n) cxDo(V.G.n * V.G.n); },
  cxundo() { const N = cxNet; if (cx) return cxBack(); if (N) cxTx(P => { const i = P.p.findIndex(x => x && x.id === N.pid); if (i < 0 || P.s !== 'play' || P.of) return false; P.of = { t: 'undo', i }; }); }, cxhint() { cxHint(); }, cxerr() { if (cx) cx.err = false; },
  cxok() { const N = cxNet; if (cx) { const a = csArea(cx.G.P.b, cx.G.n, cx.dead), s = a.b - a.w - cx.G.komi; cxEnd({ w: Math.sign(s), why: `數地：贏 ${Math.abs(s)} 目`, d: cx.dead }); } else if (N && N.P.dd) { const d = [...N.P.dd.d].join(); cxTx(P => { const i = P.p.findIndex(x => x && x.id === N.pid); if (i < 0 || !P.dd || P.dd.d.join() !== d) return false; P.dd.ok[i] = 1; if (P.dd.ok[0] && P.dd.ok[1]) { const G = csNew(P.g, P.o, csUnpack(P.m)), a = csArea(G.P.b, G.n, P.dd.d), s = a.b - a.w - G.komi; P.s = 'over'; P.res = { w: Math.sign(s), why: `數地：贏 ${Math.abs(s)} 目`, d: P.dd.d }; } }); } },
  cxres() { const V = cxV(); if (!V || !V.G.cnt) return; cxStop(); if (V.net) return cxSend(V.G.n ** 2 + 1); csPlay(cx.G, cx.G.n ** 2 + 1); cx.dead = null; cx.tAt = Date.now(); cxKeep(); }, cxrv(v) { const V = cxV(); if (V) V.C.rv = +v >= V.G.moves.length ? null : Math.max(0, +v); },
  cxmenu() { const V = cxV(), N = cxNet, pl = V && !V.res && V.my !== 2; dlg(`<div><h2>選單</h2><div class="mmenu"><button data-a="cxmute">聲音：${S.mute ? '關' : '開'}</button><button data-a="cxtog" data-v="talk">人物說話：${cS().talk ? '開' : '關'}</button><button data-a="cxtog" data-v="tip">小助理按鈕：${cS().tip ? '開' : '關'}</button><button data-a="cxtog" data-v="cf">下子前先預覽：${cS().cf ? '開' : '關'}</button><button data-a="cxhelp">${CSG[V.G.g].n}的規則</button>${N ? '<button data-a="cxshare">邀人來看棋</button>' : ''}${pl && V.my && (V.G.g === 'chess' || V.G.g === 'xiangqi') ? '<button data-a="cxdraw">提議和局</button>' : ''}${pl && V.my ? '<button data-a="cxgive">認輸</button>' : ''}<button data-a="cxleave">${CXFROM && !N ? '回選棋頁' : '離開棋盤'}</button>${CXFROM ? '<button data-a="cxexit">回仙境</button>' : ''}<button class="go" data-a="dclose">繼續</button></div></div>`); },
  cxmute() { S.mute = !S.mute; head(); chessActs.cxmenu(); }, cxtog(v) { if (['talk', 'tip', 'cf'].includes(v)) cS()[v] = !cS()[v]; chessActs.cxmenu(); }, cxhelp() { const V = cxV(); dlg(`<div><h2>${CSG[V.G.g].n}的規則</h2><div class="lrule mdl">${cxRule(V.G.g)}</div><div class="row mstk"><button class="go" data-a="dclose">關閉</button></div></div>`); },
  cxdraw() { $('#dlg').close(); const N = cxNet; if (cx) { if (cx.G.moves.length < 40) toast('電腦說：還早呢，再下一會兒'); else if (!Number.isInteger(cx.v) || cx.v > 30) toast('電腦說：我還想再下'); else cxEnd({ w: 0, why: '雙方同意和局' }); } else if (N) cxTx(P => { const i = P.p.findIndex(x => x && x.id === N.pid); if (i < 0 || P.s !== 'play' || P.of) return false; P.of = { t: 'draw', i }; }); },
  cxgive() { dlg('<div><h2>確定認輸嗎？</h2><div class="row"><button class="go" data-a="cxgive2">認輸</button><button data-a="dclose">繼續下</button></div></div>'); }, cxgive2() { $('#dlg').close(); const V = cxV(); if (!V || V.res) return; if (cx) cxEnd({ w: -cx.my, why: '認輸' }); else { const my = V.my; cxTx(P => { if (P.s !== 'play') return false; P.s = 'over'; P.res = { w: -my, why: '認輸' }; }); } },
  cxleave() { const V = cxV(), N = cxNet; if (!N) { $('#dlg').close(); return cxQuit(); } if (V && !V.res && V.my !== 2) dlg('<div><h2>離開這盤棋？</h2><p>還沒下完就離開，算認輸。</p><div class="row"><button class="go" data-a="cxbye">離開</button><button data-a="dclose">繼續下</button></div></div>'); else cxBye(); },
  cxexit() { if ($('#dlg').open) $('#dlg').close(); if (cxNet && cxSeat(cxNet) >= 0) cxBye(); cxQuit(); if (parent !== window) parent.postMessage({ type: 'ck-game-exit', v: 1 }, location.origin); else location.href = 'https://ckboy7788.github.io/shiban-sect/'; },
  /* 連線 */
  cxnew() { cxCreate(); }, cxjoin() { const c = $('#cxcode').value.trim(); if (!/^[1-9]\d{4}$/.test(c)) return void toast('房號是 5 個數字'); if (!cxNick()) return; cxAuto = true; location.hash = 'chess/' + c; }, cxback() { location.hash = 'chess/' + cxStore().code; }, cxout() { location.hash = 'chess'; }, cxretry() { cxEnter(cxNet.code); }, cxsit() { cxSit(); }, cxbye() { cxBye(); },
  cxbegin() { const N = cxNet; cxTx(P => { if (P.s !== 'lobby' || !P.p[0] || !P.p[1] || P.p[0].id !== N.pid) return false; cxBegin(P, P.o.fs === 2 ? ri(2) : P.o.fs); }); },
  cxready() { const N = cxNet; cxTx(P => { const i = P.p.findIndex(x => x && x.id === N.pid); if (i < 0 || P.s !== 'over') return false; P.rd[i] = 1; if (P.rd[0] && P.rd[1]) cxBegin(P, 1 - P.fs); }); }, cxlobby() { const N = cxNet; cxTx(P => { const i = P.p.findIndex(x => x && x.id === N.pid); if (i < 0 || P.s !== 'over') return false; if (i && !P.p[0]) { P.p[0] = P.p[1]; P.p[1] = null; } P.s = 'lobby'; }); },
  cxyes() { const N = cxNet; cxTx(P => { const i = P.p.findIndex(x => x && x.id === N.pid), o = P.of; if (i < 0 || !o || o.i === i || P.s !== 'play') return false; P.of = null; if (o.t === 'draw') { P.s = 'over'; P.res = { w: 0, why: '雙方同意和局' }; } else { const c = o.i === P.fs ? 1 : -1, M = csUnpack(P.m); let n = M.length; while (n > 0) { n--; if (csNew(P.g, P.o, M.slice(0, n)).P.t === c) break; } P.m = csPack(M.slice(0, n)); P.dd = null; } }); }, cxno() { cxTx(P => { if (!P.of) return false; P.of = null; }); },
  cxgone() { const V = cxV(), my = V.my, n = V.G.moves.length; cxTx(P => { if (P.s !== 'play' || P.m.length !== n) return false; P.s = 'over'; P.res = { w: my, why: '對方離開了', cut: 1 }; }); },
  cxshare() { const N = cxNet; dlg(`<div><h2>房號 ${N.code}</h2><div class="lqr big">${N.qr}</div><div class="row"><button data-a="cxcopy">複製連結</button><button data-a="dclose">關閉</button></div></div>`); }, cxcopy() { copy(location.href.split('#')[0].split('?')[0] + '#chess/' + cxNet.code); }
};
/* 教室電腦用鍵盤：方向鍵移動、Enter 下 */
document.addEventListener('keydown', e => {
  const D = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]; if (cur !== 'chess' || !cxOn() || $('#dlg').open || (!D && e.key !== 'Enter')) return; const V = cxV(), { G, C } = V, f = V.my === -1 && (G.g === 'xiangqi' || G.g === 'chess') ? -1 : 1;
  if (V.res) { if (D && D[1]) { e.preventDefault(); const k = C.rv === null || C.rv === undefined ? G.moves.length : C.rv; chessActs.cxrv(k + D[1]); draw(); } return; } if (!cxMine(V)) return; const w = G.n || (G.g === 'chess' ? 8 : 9), h = G.P.b.length / w;
  if (D) { e.preventDefault(); const c = C.cu >= 0 ? C.cu : (h >> 1) * w + (w >> 1); C.cu = clamp((c / w | 0) + D[0] * f, 0, h - 1) * w + clamp(c % w + D[1] * f, 0, w - 1); draw(); } else if (C.cu >= 0 && !(document.activeElement.closest('button') && document.activeElement !== document.body)) { e.preventDefault(); const c = C.cu; if (C.gh < 0 && (G.g === 'go' || G.g === 'gomoku')) C.gh = c; cxTap(c); if (cxV()) cxV().C.cu = c; save(); draw(); }
});

/* ---------- 時間 ---------- */
function chessTick() {
  if (cxDirty && !cxTyping()) { cxDirty = false; draw(); } const now = Date.now(); if (cxNet) cxNetTick(); const V = cxOn() && cxV(); if (!V || V.res) return; const C = V.C, G = V.G;
  if (cx) {
    if (now - (C.tk || now) > 2500 || $('#dlg').open) C.tAt += now - (C.tk || now); C.tk = now; if (C.my && !G.over && !G.cnt && G.P.t !== C.my && !cxJob && !C.wait && !C.err && now - C.at > 350) cxThink();
    if (V.sec && !G.cnt && (!C.my || G.P.t === C.my) && cxLeft(V) <= 0) { cxEnd({ w: (G.g === 'chess' || G.g === 'xiangqi') && csThin(G.P, -G.P.t) ? 0 : -G.P.t, why: '超過時間' }); return cxRedraw(); }
  }
  const k = $('.cxk'); if (k) { const l = cxClk(V); if (k.textContent !== String(l)) { k.textContent = l; k.classList.toggle('low', l <= 5); if (l <= 5 && l > 0 && cxMine(V)) beep(880, 0, .05, .12); } }
}
const chessBusy = () => cur === 'chess' && (!!cx || !!cxNet), cxTyping = () => { const a = document.activeElement; return !!a && a.tagName === 'INPUT' && a.type !== 'checkbox' && $('#m').contains(a); };
function cxRedraw() { if (cur !== 'chess') return; if (cxTyping()) cxDirty = true; else draw(); }

/* ---------- 連線 ---------- */
function cxStore(o) { let s = {}; try { s = JSON.parse(localStorage.getItem(CXKEY)) || {}; } catch { /* 沒有就重新給 */ } if (!/^[a-z0-9]{10}$/.test(s.pid)) s = { pid: Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[ri(36)]).join('') }; if (!/^[1-9]\d{4}$/.test(s.code) || Date.now() - s.t > 12 * 36e5) delete s.code; if (o) Object.assign(s, o); try { localStorage.setItem(CXKEY, JSON.stringify(s)); } catch { /* 只在這一頁有效 */ } return s; }
const cxNick = () => { const a = $('#cxnick'); if (a) cS().nick = a.value.trim().slice(0, 8); if (!cS().nick) { toast('先取一個綽號'); if (a) a.focus(); return false; } return true; }, cxSeat = N => N.P ? N.P.p.findIndex(p => p && p.id === N.pid) : -1;
/* 資料庫的內容誰都可能改過，每一欄都重新檢查 */
function cxClean(t) {
  let o; try { o = JSON.parse(t); } catch { return null; } if (!o || o.bd !== 1 || !CSG[o.g] || !Array.isArray(o.p)) return null; const q = o.o || {}, I = (v, a, b) => clamp(int(v, a), a, b), pair = a => [0, 1].map(i => Array.isArray(a) && a[i] ? 1 : 0);
  const P = { bd: 1, id: String(o.id).replace(/\W/g, '').slice(0, 16), g: o.g, o: { sz: csSz('go', q), komi: q.komi === .5 ? .5 : 7.5, ban: q.ban ? 1 : 0, sec: CXSEC.includes(q.sec) ? q.sec : 0, tip: q.tip ? 1 : 0, fs: I(q.fs, 0, 2) }, k: I(o.k, 0, 9999), fs: o.fs ? 1 : 0, s: ['lobby', 'play', 'over', 'closed'].includes(o.s) ? o.s : 'closed', m: typeof o.m === 'string' && /^[\u4e00-\u7b00]*$/.test(o.m) ? o.m.slice(0, 2500) : '', rd: pair(o.rd) };
  P.p = [0, 1].map(i => { const x = o.p[i]; return x && /^[a-z0-9]{10}$/.test(x.id) ? { id: x.id, n: String(x.n || '？').slice(0, 8), a: I(x.a, 0, MJPPL.length - 1) } : null; }); P.of = o.of && ['undo', 'draw'].includes(o.of.t) ? { t: o.of.t, i: o.of.i ? 1 : 0 } : null; const dl = d => (Array.isArray(d) ? d : []).filter(x => Number.isInteger(x) && x >= 0 && x < 361).slice(0, 361); P.dd = o.dd && P.g === 'go' ? { d: dl(o.dd.d), ok: pair(o.dd.ok) } : null;
  P.res = P.s === 'over' && o.res ? { w: Math.sign(int(o.res.w, 0)), why: String(o.res.why || '').slice(0, 30), ...(o.res.d ? { d: dl(o.res.d) } : {}), ...(o.res.cut ? { cut: 1 } : {}) } : null; if (P.s === 'over' && !P.res) return null; return P;
}
const cxBegin = (P, fs) => Object.assign(P, { s: 'play', fs, m: '', k: P.k + 1, res: null, of: null, dd: null, rd: [0, 0] });
/* 改房間內容：fn 直接改 P；回傳 false＝不用寫 */
async function cxTx(fn) {
  const N = cxNet; if (!N || !N.L) return false; try { const ok = await N.L.tx(N.code, d => { const P = d && cxClean(d.g); if (!P || fn(P) === false) return null; const g = JSON.stringify(P); return g.length > 3900 ? null : { g, c: {}, r: {}, v: (int(d.v, 0) + 1) % 1e9 }; }); N.fail = 0; if (!ok && cxNet === N) cxPoll(N); return ok; } catch (e) { N.fail = Date.now(); console.warn('cx', e && e.code); cxRedraw(); return false; }
}
function cxSend(m) {
  const N = cxNet, P = N.P, G = csNew(P.g, P.o, csUnpack(P.m)); if (N.pend || !csPlay(G, m)) { if (G.why) toast(G.why); N.gh = -1; return false; } N.pend = { k: P.k, i: P.m.length, m, t: 0 }; const mv = N.G.P.t; csPlay(N.G, m); cxAfter(N, N.G, mv); cxPush(N); return true;
}
function cxPush(N) { const q = N.pend; if (!q) return; q.t = Date.now(); cxTx(P => { if (P.s !== 'play' || P.k !== q.k || P.m.length !== q.i) return false; const G = csNew(P.g, P.o, csUnpack(P.m)); if (!csPlay(G, q.m)) return false; P.m += csPack([q.m]); P.of = null; P.dd = null; if (G.over) { P.s = 'over'; P.res = { w: G.over.w, why: G.over.why }; } }).then(ok => { if (!ok && !N.fail && N.pend === q) q.no = (q.no || 0) + 1; }); }
async function cxCreate() {
  if (cxWait || !cxNick()) return; cxWait = true; const s = cS(), pid = cxStore().pid;
  try { const L = await lvLoad(), P = { bd: 1, id: Date.now().toString(36) + ri(1e5).toString(36), g: s.g, o: { sz: s.sz, komi: s.komi, ban: s.ban ? 1 : 0, sec: s.nsec, tip: 0, fs: 2 }, k: 0, fs: 0, s: 'lobby', m: '', rd: [0, 0], p: [{ id: pid, n: s.nick, a: cxMeA() }, null], of: null, dd: null, res: null }; let code = '';
    for (let i = 0; i < 6 && !code; i++) { const c = String(10000 + ri(90000)); if (await L.tx(c, (d, at) => d && Date.now() - at < 6 * 36e5 && !/"s":"closed"/.test(d.g) ? null : { g: JSON.stringify(P), c: {}, r: {}, v: 1 })) code = c; } if (!code) throw new Error('full'); cxStore({ code, t: Date.now() }); location.hash = 'chess/' + code;
  } catch (e) { lvSay(e); } cxWait = false; cxRedraw();
}
function cxEnter(code) {
  cxLeave(); const N = cxNet = { code, pid: cxStore().pid, st: 'load', P: null, G: null, t0: Date.now(), tAt: Date.now(), at: 0, sel: -1, gh: -1, cu: -1, hint: null, pend: null, qr: '', rv: null }; cxSay = cxFx = null;
  lvLoad().then(L => { if (cxNet !== N) return; N.L = L; N.qr = L.qr(location.href.split('#')[0].split('?')[0] + '#chess/' + code); N.un = L.watch(code, (d, at) => { if (cxNet === N) cxSnap(N, d, at); }, e => { if (cxNet === N && !N.P) { N.st = lvErr(e); cxRedraw(); } }); }).catch(e => { if (cxNet === N) { N.st = lvErr(e); cxRedraw(); } });
}
function cxLeave() { if (cxNet) { if (cxNet.un) cxNet.un(); awake(false); cxStop(); } cxNet = null; }
/* 監聽可能無聲停住，所以另外定時讀一次；越久沒動靜讀得越疏 */
async function cxPoll(N = cxNet) { if (!N || N.polling || !N.L) return; N.polling = true; try { const n = N.sn, [d, at] = await N.L.read(N.code); if (cxNet === N && N.sn === n && d.g !== N.sig) { N.dead = true; cxSnap(N, d, at); N.L.kick().catch(() => {}); } } catch { /* 下次再讀 */ } N.polling = false; N.pn = (N.pn || 0) + 1; N.pt = Date.now(); }
['pageshow', 'online', 'focus'].forEach(k => addEventListener(k, () => cxPoll())); document.addEventListener('visibilitychange', () => { if (!document.hidden && cxNet) { cxPoll(); if (cxNet.st === 'ok') awake(true); } });
function cxSnap(N, d, at) {
  const sig = d ? d.g : ''; N.sn = (N.sn || 0) + 1; if (sig === N.sig) return; N.sig = sig; N.pn = 0; N.pt = Date.now(); if (d && /^\{"mj":1,/.test(d.g)) { toast('這是麻將的房間'); location.hash = 'mj/' + N.code; return; } const P = d && Date.now() - at < 12 * 36e5 ? cxClean(d.g) : null;
  if (!P && d) { const g = lvClean(d.g); if (g && g.p.length) { toast('這是吹牛的房間'); location.hash = 'liar/' + N.code; return; } } if (!P || P.s === 'closed') { N.st = 'none'; N.P = null; N.G = null; return cxRedraw(); }
  const old = N.P, G0 = N.G, was = cxSeat(N), M = csUnpack(P.m), nw = !old || old.k !== P.k || old.g !== P.g || P.s === 'lobby', G = P.s === 'lobby' ? null : csNew(P.g, P.o, M); if (G && G.bad) { N.st = 'none'; N.P = null; N.G = null; return cxRedraw(); } if (N.st !== 'ok') awake(true); N.st = 'ok'; N.P = P; const i = cxSeat(N); if (i >= 0) { cxStore({ code: N.code, t: Date.now() }); N.join = 0; } else if (was >= 0) toast('你已經不在這個房間');
  if (P.p[1] && old && !old.p[1] && i === 0) { toast(`${P.p[1].n} 加入了`); ding(); }
  if (nw) { N.pend = null; N.rv = null; N.G = G; N.sel = N.gh = -1; N.hint = null; N.pro = null; N.help = 0; N.pts = 0; N.at = 0; N.tAt = Date.now(); N.gt = Date.now(); N.hw = false; if (G && old && P.s === 'play') { cxFx = { t: '開始！', at: Date.now() }; ding(); } }
  else if (G) { const q = N.pend, same = G0 && csPack(G0.moves) === P.m; if (q && M.length > q.i) N.pend = null; if (q && N.pend && M.length === q.i && P.s === 'play') { /* 自己那一步還在路上，畫面不動 */ } else { N.pend = null; if (!same) { const more = !G0 || M.length > G0.moves.length; N.G = G; if (more) { cxStop(); N.hw = false; cxAfter(N, G, 0); } else { N.sel = N.gh = -1; N.hint = null; N.at = 0; N.tAt = Date.now(); } } } }
  if (P.s === 'over' && (!old || old.s !== 'over' || old.k !== P.k)) { N.sel = N.gh = -1; N.hint = null; const V = cxV(), w = P.res.w, id = 'bd' + P.id + '-' + P.k; if (old) { cxFin(V, w); cxFx = { t: w === 0 ? '和局' : V.my === 2 ? '結束' : w === V.my ? '你贏了！' : '輸了', at: Date.now() }; } const s = cxStore(); if (V.my !== 2 && old && s.sc !== id) { cxStore({ sc: id }); const r = w === 0 ? 'draw' : w === V.my ? 'win' : 'lose', n = N.G.moves.length; N.pts = csScore({ game: P.g, result: r, mode: 'online', level: 1, points: P.res.cut ? 0 : cxPts(r, 'online', 1, 0, n), moves: n, secs: Math.round((Date.now() - (N.gt || Date.now())) / 1000), id: id + (V.my > 0 ? 'a' : 'b') }); } }
  if (cxAuto) { cxAuto = false; if (i < 0 && (!P.p[0] || !P.p[1])) cxSit(); } cxRedraw();
}
function cxSit() { const N = cxNet; if (!N || !cxNick()) return; N.join = Date.now(); const me = { id: N.pid, n: cS().nick, a: cxMeA() }; cxTx(P => { if (P.s === 'closed' || P.p.some(p => p && p.id === me.id)) return false; const i = P.p.findIndex(p => !p); if (i < 0) return false; P.p[i] = me; if (P.s === 'over') { P.s = 'lobby'; P.rd = [0, 0]; } }).then(ok => { N.join = 0; if (!ok && cxNet === N && cxSeat(N) < 0) toast(N.fail ? '網路不穩，請再按一次' : '沒有位子了，可以在這裡看'); cxRedraw(); }); cxRedraw(); }
function cxNetTick() {
  const N = cxNet, now = Date.now(); if (N.st === 'load' && now - N.t0 > 15e3) { N.st = 'off'; cxRedraw(); } const V = cxOn() && cxV(), live = V && !V.res && V.my !== 2;
  if (!document.hidden && N.L && now - (N.pt || N.t0) > (N.dead ? [2e3, 3e3, 4e3, 6e3, 1e4] : [3e3, 5e3, 8e3, 12e3, 2e4])[Math.min(N.pn || 0, 4)]) cxPoll(N);
  if (N.pend && now - N.pend.t > 4000) { if (N.pend.no > 2) { N.pend = null; N.G = csNew(N.P.g, N.P.o, csUnpack(N.P.m)); cxRedraw(); } else cxPush(N); }
  if (now - (N.tk || now) > 2500) N.woke = now; N.tk = now; if (!live) return; const G = V.G, mine = G.P.t === V.my, n = N.P.m.length, k = N.P.k;
  if (G.cnt) { if (!N.P.dd && !cxJob && !N.pend && now - (N.dq || 0) > (V.my > 0 ? 500 : 6000) && now - N.at > (V.my > 0 ? 0 : 5000)) { N.dq = now; cxAsk(G, 'dead', 0, r => cxTx(P => { if (P.dd || P.k !== k || P.m.length !== n || P.s !== 'play') return false; P.dd = { d: r.dead, ok: [0, 0] }; })); } return; }
  /* 超時：自己的手機先判；對方的手機沒反應時多等 12 秒才代判（剛從背景回來先讀一次最新狀態） */
  if (V.sec && !N.pend && now - (N.ov || 0) > 5000 && now - (N.woke || 0) > 6000 && cxLeft(V) < (mine ? 0 : -12)) { N.ov = now; const t = G.P.t, w = (G.g === 'chess' || G.g === 'xiangqi') && csThin(G.P, -t) ? 0 : -t; cxTx(P => { if (P.s !== 'play' || P.k !== k || P.m.length !== n) return false; P.s = 'over'; P.res = { w, why: '超過時間' }; }); }
  const st = !V.sec && !mine && now - N.tAt > 18e4; if (st !== !!N.stuck) { N.stuck = st; cxRedraw(); }
}
function cxNetView() {
  const N = cxNet, back = '<button data-a="cxout">回棋藝館</button>'; if (N.st === 'off') return `<div class="lpass"><h1>連不上房間</h1><p>請檢查網路，再試一次。</p><div class="row"><button class="go" data-a="cxretry">再試一次</button>${back}</div></div>`; if (N.st === 'deny') return `<div class="lpass"><h1>連線功能沒有開</h1><p>先玩「跟電腦下」。</p>${back}</div>`; if (N.st === 'none') return `<div class="lpass"><h1>找不到房間 ${N.code}</h1><p>房號可能打錯了，或是房間已經關了。</p>${back}</div>`; if (!N.P) return `<div class="lpass"><p class="lwait">正在連到房間 ${N.code}……</p>${back}</div>`;
  const P = N.P, i = cxSeat(N), host = i === 0, full = P.p.every(x => x), o = P.o, sd = CSG[P.g].side;
  return `<div class="llob"><div class="lqr">${N.qr}<small>掃描加入</small></div><div class="lcode"><small>房號</small><b>${N.code}</b><small>在「棋藝館」選「連線」，輸入房號</small></div></div><ul class="lseat">${P.p.map((p, j) => p ? `<li>${mjFace(p.a, 'h')}<b>${esc(p.n)}${j === i ? '（我）' : ''}</b><small>${j ? '準備好了' : '房主'}</small></li>` : '<li><b class="dim">等朋友加入……</b></li>').join('')}</ul>
  ${i < 0 ? (full ? '<p class="lwait">兩個位子都有人了，開始後可以在這裡看。</p>' : N.join ? '<p class="lwait">正在入座……</p>' : `<form class="ljn" data-a="cxsit"><label class="lnick">你的綽號（不要用真名）<input id="cxnick" maxlength="8" value="${esc(cS().nick || S.liar.nick)}" autocomplete="off" placeholder="最多 8 個字"></label><button class="go">加入</button></form>`) : cxOpt('你的人物', cxPick('cxme', P.p[i].a))}
  ${host ? `${cxGames(P.g)}<div class="row"><button class="go" data-a="cxbegin" ${full ? '' : 'disabled'}>開始</button><button class="lite" data-a="cxbye">離開房間</button></div>${cxOpt('誰先下', cxSeg('fs', o.fs, [[2, '隨機'], [0, `我（${sd[0]}）`], [1, '對方']]))}${cxGameOpt(P.g, { ...o }, true)}${cxOpt('小助理', cxSeg('ntip', o.tip ? 1 : 0, [[0, '不開'], [1, '兩邊都可以用']]))}` : `<p class="lwait">${CSG[P.g].n}${P.g === 'go' ? `，${o.sz} 路` : P.g === 'gomoku' && o.ban ? '，有禁手' : ''}，${o.sec ? `每一步 ${o.sec} 秒` : '不限時'}。${i >= 0 ? '等房主按開始。' : ''}</p><div class="row">${i >= 0 ? '<button class="lite" data-a="cxbye">離開房間</button>' : back}</div>`}<details class="lrule"><summary>${CSG[P.g].n}的規則</summary><div>${cxRule(P.g)}</div></details>`;
}
function cxBye() {
  const N = cxNet; if ($('#dlg').open) $('#dlg').close(); if (!N) return; const s = cxStore(); delete s.code; try { localStorage.setItem(CXKEY, JSON.stringify(s)); } catch { /* 同上 */ }
  cxTx(P => { const i = P.p.findIndex(p => p && p.id === N.pid); if (i < 0) return false; P.p[i] = null; if (P.s === 'play') { const c = i === P.fs ? 1 : -1; P.s = 'over'; P.res = { w: -c, why: '對方離開了' }; } if (!P.p[0] && !P.p[1]) P.s = 'closed'; else if (P.s === 'lobby' && !P.p[0]) { P.p[0] = P.p[1]; P.p[1] = null; } }); if (location.hash !== '#chess') location.hash = 'chess';
}
/* 換頁或網址改變時 */
function chessRoute(sub) {
  cxDirty = false; if (cur !== 'chess') { document.body.classList.remove('cxon', 'cxin'); cxQuit(); cxLeave(); return; }
  if (/^[1-9]\d{4}$/.test(sub)) { cxQuit(); cS().kind = 'net'; if (!cxNet || cxNet.code !== sub) cxEnter(sub); } else { cxLeave(); if (CSG[sub]) { if (cx && cx.G.g !== sub) cxQuit(); cS().g = sub; } }
}
