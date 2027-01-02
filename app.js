'use strict';
/* CK師｜課堂百寶箱。所有資料只存在這台裝置的瀏覽器（localStorage），不會上傳。 */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const pad = n => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const int = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; };
const nums = s => [...new Set((String(s).match(/\d+/g) || []).map(Number))];
const COL = ['#ffe27a', '#ffa6b5', '#98d7f6', '#b4e8a6', '#ffbd7a', '#d5bdf5', '#f8f5e9', '#8fdcc8'];
const WK = '日一二三四五六';

/* 用密碼學亂數，避免取餘數造成的偏差 */
function ri(n) {
  const lim = Math.floor(4294967296 / n) * n, a = new Uint32Array(1);
  do crypto.getRandomValues(a); while (a[0] >= lim);
  return a[0] % n;
}
function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* 日期一律用當地日期 */
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const today = () => ymd(new Date());
const until = s => Math.round((day(s) - day(today())) / 864e5);

/* ---------- 資料 ---------- */
const KEY = 'ck-class-tools';
const newClass = (name, n = 36) => ({
  id: Date.now().toString(36) + ri(999), name, students: Array.from({ length: n }, (_, i) => ({ n: i + 1, name: '' })), front: [], apart: [],
  wheel: { drawn: [], norepeat: true, count: 1 }, groups: { by: 'g', v: 6, res: null, lead: [] },
  seats: { c: 6, r: 6, a: null, lock: [] }, sheets: [], duty: { per: 2, start: today(), first: 1, off: [], sat: false },
  clean: { areas: '教室 6\n黑板 2\n走廊 4\n廁所 6\n外掃區 10\n垃圾回收 4', order: null, step: 6 }
});
const fresh = () => ({
  v: 1, classes: [newClass('示範班')], cur: 0, absent: { d: today(), m: {} }, mute: false,
  wheelMode: 'class', lists: [{ name: '是或否', items: ['是', '否'] }, { name: '第幾組', items: ['第 1 組', '第 2 組', '第 3 組', '第 4 組', '第 5 組', '第 6 組'] }, { name: '小獎勵', items: ['加 1 分', '加 2 分', '先下課 1 分鐘', '指定下一位', '再抽一次', '全班鼓掌'] }], li: 0,
  timer: { mode: 'down', total: 300, left: 300, at: 0, run: false },
  teams: ['第 1 組', '第 2 組', '第 3 組', '第 4 組'].map(name => ({ name, s: 0 })), step: 1,
  exam: { sub: '物理', a: '', b: '', note: '手機關機放書包' }, board: { t: '安靜自習' }, ev: { name: '學測', d: '2027-01-22' }, echo: echoFresh(), typing: typingFresh(), liar: liarFresh(), mj: mjFresh(), fish: fishFresh(), chess: chessFresh(), tn: tauntFresh()
});
/* 讀取存檔或備份：缺的欄位補上預設值，格式不對就回傳 null */
function load(o) {
  if (!o || !Array.isArray(o.classes) || !o.classes.length) return null;
  const f = fresh(), out = {};
  for (const k in f) out[k] = o[k] === undefined || typeof o[k] !== typeof f[k] ? f[k] : o[k];
  out.classes = o.classes.map(c => {
    const d = newClass(String(c.name || '班級')), r = { ...d, ...c };
    for (const k of ['wheel', 'groups', 'seats', 'duty', 'clean']) r[k] = { ...d[k], ...(c[k] || {}) };
    r.students = (Array.isArray(c.students) ? c.students : d.students).map(s => ({ n: int(s.n, 0), name: String(s.name || '') }));
    return r;
  });
  out.echo = { ...f.echo, ...out.echo }; out.typing = { ...f.typing, ...out.typing }; out.liar = { ...f.liar, ...out.liar }; out.mj = { ...f.mj, ...out.mj }; out.fish = { ...f.fish, ...out.fish }; out.chess = { ...f.chess, ...out.chess }; out.tn = { ...f.tn, ...out.tn };
  out.cur = clamp(int(out.cur, 0), 0, out.classes.length - 1);
  return out;
}
let S;
try { S = load(JSON.parse(localStorage.getItem(KEY))); } catch { /* 沒有存檔或無法讀取 */ }
S = S || fresh();
let saveFail = false;
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { if (!saveFail) { saveFail = true; toast('這個瀏覽器不能存檔，關掉後資料會消失'); } } }

const C = () => S.classes[S.cur];
const stu = n => C().students.find(s => s.n === n);
const lab = n => { const s = stu(n); return s && s.name ? `${n} ${s.name}` : `${n} 號`; };
/* 一串人：只有座號時寫成「1、2、3 號」 */
const labs = l => l.length && l.every(n => !(stu(n) && stu(n).name)) ? `${l.join('、')} 號` : l.map(lab).join('、');
const has = n => !!stu(n);
function abs() { if (S.absent.d !== today()) S.absent = { d: today(), m: {} }; return S.absent.m[C().id] || (S.absent.m[C().id] = []); }
const here = () => { const a = abs(); return C().students.map(s => s.n).filter(n => !a.includes(n)); };
const tog = (a, v) => { const i = a.indexOf(v); i < 0 ? a.push(v) : a.splice(i, 1); };

/* ---------- 提示、復原、複製 ---------- */
let tt, undoS;
function toast(msg, undo) {
  clearTimeout(tt); undoS = undo;
  $('#toast').innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-a="undo">復原</button>' : ''}`;
  $('#toast').classList.add('on'); tt = setTimeout(() => $('#toast').classList.remove('on'), undo ? 8000 : 3000);
}
const snap = () => JSON.stringify(S);
async function copy(t) {
  let ok = false;
  try { await navigator.clipboard.writeText(t); ok = true; } catch {
    const a = document.createElement('textarea'); a.value = t; ($('#dlg').open ? $('#dlg') : document.body).append(a); a.select();
    try { ok = document.execCommand('copy'); } catch { /* 下面會提示 */ } a.remove();
  }
  toast(ok ? '已複製，可以直接貼上' : '這個瀏覽器不讓網頁複製');
}

/* ---------- 聲音 ---------- */
let ac;
function audio() {
  if (!ac) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* iPhone 靜音鍵開著也能響；不支援就算了 */ }
    const A = window.AudioContext || window.webkitAudioContext; if (A) ac = new A();
  }
  if (ac && ac.state !== 'running') ac.resume().catch(() => {});
}
function beep(f, t = 0, len = .12, v = .25, type = 'sine') {
  if (S.mute || !ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t;
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.001, s + len);
  o.connect(g).connect(ac.destination); o.start(s); o.stop(s + len);
}
/* 轉盤撥片打到木釘的「答」：一小段雜音加上木頭聲，越慢越沉、越清楚 */
let nz;
function clack(slow) {
  if (S.mute || !ac) return;
  const t = ac.currentTime, v = .22 + .33 * slow;
  if (!nz) { nz = ac.createBuffer(1, Math.ceil(ac.sampleRate * .03), ac.sampleRate); const d = nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; }
  const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = nz; f.type = 'bandpass'; f.frequency.value = 2600 - 900 * slow; f.Q.value = .9; g.gain.value = v * 1.6;
  n.connect(f).connect(g).connect(ac.destination); n.start(t);
  beep(1050 - 350 * slow, 0, .035 + .03 * slow, v, 'triangle');
}
const ding = () => [660, 880, 1100].forEach((f, i) => beep(f, i * .11, .4));
const bell = () => { for (let r = 0; r < 3; r++) [784, 659, 698, 523].forEach((f, i) => beep(f, r * 2 + i * .42, .8, .4, 'triangle')); };

/* ---------- 圖示（粉筆線條） ---------- */
const I = {
  wheel: '<circle cx="30" cy="32" r="23"/><path d="M30 9v46M7 32h46M14 16l32 32M46 16 14 48"/><path d="m53 32 9-6v12z" fill="currentColor"/>',
  groups: '<circle cx="18" cy="18" r="7"/><circle cx="46" cy="18" r="7"/><circle cx="32" cy="36" r="7"/><path d="M6 40c1-14 20-14 23-7M58 40c-1-14-20-14-23-7M19 58c0-17 26-17 26 0"/>',
  seats: '<path d="M18 7h28"/><path d="M7 17h13v10H7zM26 17h13v10H26zM45 17h13v10H45zM7 33h13v10H7zM45 33h13v10H45zM7 49h13v10H7zM26 49h13v10H26zM45 49h13v10H45z"/><path d="M26 33h13v10H26z" fill="currentColor"/>',
  timer: '<circle cx="32" cy="37" r="22"/><path d="M32 37V23M32 37l9 6M26 6h12M32 6v9M50 16l4 4"/>',
  score: '<path d="M6 12h23v40H6zM35 12h23v40H35zM6 32h23M35 32h23M14 6v11M21 6v11M43 6v11M50 6v11"/>',
  check: '<path d="M12 10h40v48H12zM24 5h16v10H24z"/><path d="m19 28 4 4 7-8M36 29h10M19 44l4 4 7-8M36 45h10"/>',
  duty: '<path d="M46 6 28 34M20 30l18 11-8 18L8 46zM18 50l5-9M25 54l5-9"/><path d="M50 48c5 0 8 3 8 9H42c0-6 3-9 8-9z"/>',
  exam: '<path d="M13 6h30v24M13 6v52h20M20 17h16M20 26h16M20 35h9"/><circle cx="46" cy="46" r="13"/><path d="M46 39v8l5 3"/>',
  board: '<path d="M5 9h54v36H5zM10 53h44"/><path d="M15 21h24M15 32h33"/><path d="M42 50h9v5h-9z" fill="currentColor"/>',
  typing: '<rect x="5" y="17" width="54" height="32" rx="4"/><path d="M13 26h2M22 26h2M31 26h2M40 26h2M49 26h2M13 34h2M22 34h2M31 34h2M40 34h2M49 34h2M20 42h24M32 17c0-7 8-3 8-10"/>',
  liar: '<rect x="6" y="24" width="32" height="32" rx="6"/><path d="m30 20 6-12c1-2 3-3 5-2l17 8c2 1 3 3 2 5l-8 17c-1 2-3 3-5 2l-5-2"/><g fill="currentColor" stroke="none"><circle cx="22" cy="40" r="5"/><circle cx="42" cy="15" r="2.7"/><circle cx="47" cy="22" r="2.7"/><circle cx="52" cy="29" r="2.7"/></g>',
  mj: '<rect x="8" y="12" width="27" height="37" rx="5"/><path d="M17 23h9v9h-9zM21.500 18v23"/><path d="M41 17l13 3c2 1 3 2 3 4l-6 29c-1 2-2 3-4 3l-19-4"/><path d="m45 29-3 15"/>',
  fish: '<path d="M14 40c8-12 26-14 36 0-10 14-28 12-36 0zM15 40 5 31v18z"/><path d="M31 31v18M5 58h54"/><circle cx="42" cy="37" r="1.6" fill="currentColor"/><path d="M24 5h14v13l-7 8-7-8zM24 13h14"/>',
  chess: '<path d="M6 14h52M6 32h52M6 50h52M14 6v52M32 6v52M50 6v52"/><circle cx="32" cy="32" r="8.500" fill="currentColor"/><circle cx="50" cy="14" r="8.500" fill="#17402f"/><circle cx="14" cy="50" r="8.500" fill="#17402f"/>',
  echo: '<path d="M8 12c10-5 18-4 24 2 6-6 14-7 24-2v38c-10-5-18-4-24 2-6-6-14-7-24-2zM32 14v38"/><path d="M14 22c5-2 9-2 12 0M14 31c5-2 9-2 12 0M38 22c3-2 7-2 12 0"/><path d="m40 40 12-12 4 4-12 12-6 2z" fill="currentColor"/>'
};
const T = {
  wheel: ['抽籤轉盤', '抽座號，或抽自己寫的項目'], groups: ['分組', '幾組或幾人一組，順便抽組長'], seats: ['排座位', '抽座位、固定、對調、列印'],
  timer: ['計時器', '倒數和碼錶，切換工具也會繼續'], score: ['計分板', '小組搶答加減分'], check: ['點名收件', '點座號，馬上看到誰還沒交'],
  duty: ['值日打掃', '自動輪值日生和打掃工作'], exam: ['考試看板', '現在時間、剩餘時間、缺席座號'], board: ['大字板', '一句話放到最大給全班看'],
  typing: ['英打訓練', '指法、單字、短文、測速和擂台'],
  liar: ['吹牛', '骰子猜謊，對電腦或連線玩'],
  mj: ['台灣麻將', '16 張含花含字，對電腦或連線玩'],
  fish: ['校園切切魚', '瞄準會閃躲的魚，切成很多塊紓壓'],
  chess: ['棋藝館', '五子棋、圍棋、象棋、西洋棋'],
  echo: ['Echo 週記百匯', '挑週記主題，直接印學習單']
};
/* 首頁分區：列在 FUN 的放休閒區，其他新工具自動進課堂區 */
const FUN = ['liar', 'mj', 'fish', 'chess'], ZONE = [['課堂區', Object.keys(T).filter(k => !FUN.includes(k))], ['休閒區', FUN.filter(k => T[k])]];
const cols = n => n < 5 ? n : Math.min(6, Math.ceil(n / 2));
let cur = 'home', shown = [], pick = null, spinning = false, R = 0, seatMode = 'swap', flip = false, sheet = -1, undoBtn = null;

/* ---------- 各工具畫面 ---------- */
const V = {
  home() {
    const d = new Date(), i = n => `<i>${n}</i>`, du = dutyOn(today()), left = S.ev.d ? until(S.ev.d) : -1;
    return `<div class="home"><div class="hareas">${ZONE.map(([z, ks], n) => `<section class="harea ha${n}"><h2>${z}</h2><div class="tools">${ks.map((k, j) => `<button data-a="go" data-v="${k}"><svg viewBox="0 0 64 64" aria-hidden="true" style="color:${COL[j % 6]}">${I[k]}</svg><span><b>${T[k][0]}</b><span>${T[k][1]}</span></span></button>`).join('')}</div></section>`).join('')}</div>
    <div class="date"><p>${i(d.getMonth() + 1)} 月 ${i(d.getDate())} 日　星期${WK[d.getDay()]}</p>
    ${left >= 0 ? `<p><button class="ev" data-a="evdlg">離${esc(S.ev.name)}還有 ${i(left)} 天</button></p>` : '<p><button class="ev" data-a="evdlg">設定倒數日</button></p>'}
    <p><button data-a="go" data-v="duty">值日生　${du ? du.map(n => i(n)).join('、') : '今天沒有'}</button></p></div></div>`;
  },

  wheel() {
    const w = C().wheel, cl = S.wheelMode === 'class', pool = wheelPool();
    const big = shown.length ? `<div class="res"><div class="${shown.length > 1 ? 'many' : ''}">${shown.map(x => `<b class="${x.length > 5 ? 'long' : ''}">${esc(x)}</b>`).join('')}</div><button class="go" data-a="wclose">好</button></div>` : '';
    return `<div class="t two"><div style="position:relative">${pool.length || shown.length ? `<div class="wheel"><div id="disc" data-a="spin" style="transform:rotate(${R}deg)">${disc(wheelSegs())}</div><span class="ptr"></span>${big}</div>` : `<div class="empty">${cl ? '全班都抽過了。按「全部放回」重新開始。' : '這個轉盤還沒有項目。按「編輯項目」加上去。'}</div>`}</div>
    <div class="side"><section><button class="go" data-a="spin" ${pool.length ? '' : 'disabled'}>轉<span class="pc">（空白鍵）</span></button>
    <div class="chips"><button data-a="wmode" data-v="class" class="${cl ? 'on' : ''}">${esc(C().name)}</button>${S.lists.map((l, i) => `<button data-a="wmode" data-v="${i}" class="${!cl && S.li === i ? 'on' : ''}">${esc(l.name)}</button>`).join('')}<button data-a="listdlg" data-v="new">＋ 新轉盤</button></div></section>
    ${cl ? `<section><label class="c"><input type="checkbox" data-c="norepeat" ${w.norepeat ? 'checked' : ''}>抽過的不再抽</label>
    <div class="row">一次抽 <input type="number" id="wn" data-c="wcount" min="1" max="20" value="${w.count}" aria-label="一次抽幾位"> 位</div>
    <small>盤上 ${pool.length} 人${abs().length ? `，今天缺席 ${abs().length} 人不列入` : ''}</small></section>
    <section><div class="row"><h3>抽過的 ${w.drawn.length} 人</h3><button class="lite" data-a="wreset" ${w.drawn.length ? '' : 'disabled'}>全部放回</button></div><div class="chips">${w.drawn.map(n => `<button data-a="wback" data-v="${n}" title="放回">${esc(lab(n))}</button>`).join('')}</div>${w.drawn.length ? '<small>點一下可以單獨放回</small>' : ''}</section>`
      : `<section class="row"><button data-a="listdlg" data-v="${S.li}">編輯項目</button></section>`}</div></div>`;
  },

  groups() {
    const g = C().groups, r = g.res;
    return `<div class="t"><div class="row"><button class="go" data-a="gmake">${r ? '重新分組' : '開始分組'}</button>
    <button data-a="gby" data-v="g" class="${g.by === 'g' ? 'on' : ''}">分成幾組</button><button data-a="gby" data-v="p" class="${g.by === 'p' ? 'on' : ''}">每組幾人</button>
    <input type="number" id="gv" data-c="gv" min="1" max="60" value="${g.v}" aria-label="數字"> ${g.by === 'g' ? '組' : '人'}
    <button data-a="glead" ${r ? '' : 'disabled'}>抽組長</button><button data-a="gcopy" ${r ? '' : 'disabled'}>複製名單</button><button data-a="gscore" ${r ? '' : 'disabled'}>用這些組計分</button></div>
    ${r ? `<div class="groups" style="--cols:${cols(r.length)}">${r.map((x, i) => `<div class="gp" style="--c:${COL[i % COL.length]}"><h3>第 ${i + 1} 組（${x.length} 人）</h3><div class="chips">${x.map(n => `<button data-a="gpick" data-v="${n}" class="${pick === n ? 'sel ' : ''}${g.lead.includes(n) ? 'lead' : ''}">${esc(lab(n))}${g.lead.includes(n) ? ' 組長' : ''}</button>`).join('')}</div></div>`).join('')}</div><small>點兩個人可以對調。今天缺席的人不會排進去，「不要排在一起」的設定在班級設定裡。</small>`
      : `<div class="empty">${esc(C().name)}今天有 ${here().length} 人，會盡量平均分配。</div>`}</div>`;
  },

  seats() {
    const s = C().seats; if (!s.a) seatFill(false);
    let idx = s.a.map((_, i) => i); if (flip) idx.reverse();
    const pod = '<div class="podium">講台</div>', bad = seatBad(s.a);
    return `<div class="t two"><div style="display:grid;gap:14px">${flip ? '' : pod}<div class="seatw"><div class="seats" style="--n:${s.c};grid-template-columns:repeat(${s.c},minmax(0,1fr))">${idx.map(i => { const n = s.a[i], st = n > 0 && stu(n); return `<button class="seat ${n === -1 ? 'x' : !st ? 'e' : ''} ${s.lock.includes(i) ? 'lk' : ''} ${pick === i ? 'sel' : ''}" data-a="seat" data-v="${i}">${st ? `<b>${n}</b>${st.name ? `<span>${esc(st.name)}</span>` : ''}` : n === -1 ? '<span>走道</span>' : '<span>空位</span>'}</button>`; }).join('')}</div></div>${flip ? pod : ''}
    ${bad.length ? `<p style="color:var(--p)">還沒符合：${bad.map(esc).join('、')}</p>` : ''}</div>
    <div class="side"><section><button class="go" data-a="srand">隨機排座位</button><div class="row"><button data-a="sorder">依座號排</button><button data-a="srot">每排往右移一排</button></div></section>
    <section><h3>點座位時</h3><div class="chips">${[['swap', '對調'], ['lock', '固定'], ['hole', '設成走道']].map(([k, t]) => `<button data-a="smode" data-v="${k}" class="${seatMode === k ? 'on' : ''}">${t}</button>`).join('')}</div><small>${{ swap: '先點一個，再點另一個，兩人對調。', lock: '黃色的位子重排時不會動。', hole: '走道不會排人，再點一次變回座位。' }[seatMode]}</small></section>
    <section><div class="row"><input type="number" id="sc" data-c="sc" min="1" max="12" value="${s.c}" aria-label="幾排"> 排，每排 <input type="number" id="sr" data-c="sr" min="1" max="12" value="${s.r}" aria-label="每排幾個"> 個</div>
    <button data-a="classdlg">設定誰坐前面、誰要分開</button></section>
    <section class="row"><button data-a="sflip">${flip ? '改成學生看的方向' : '改成從講台看'}</button><button data-a="scopy">複製文字</button>${window.claude ? '' : '<button data-a="print">列印</button>'}</section></div></div>`;
  },

  timer() {
    const t = S.timer, dn = t.mode === 'down';
    return `<div class="t big"><div class="chips"><button data-a="tmode" data-v="down" class="${dn ? 'on' : ''}">倒數</button><button data-a="tmode" data-v="up" class="${dn ? '' : 'on'}">碼錶</button></div>
    <div class="digits" id="dig"></div>${dn ? '<div class="bar"><i id="tb"></i></div>' : ''}
    <div class="row" style="justify-content:center"><button class="go" data-a="trun">${t.run ? '暫停' : '開始'}</button><button data-a="treset">歸零重來</button>${dn ? '<button data-a="tadd" data-v="-60">減 1 分</button><button data-a="tadd" data-v="60">加 1 分</button>' : ''}</div>
    ${dn ? `<div class="chips" style="justify-content:center">${[1, 3, 5, 10, 15, 20, 30, 50].map(m => `<button data-a="tset" data-v="${m * 60}">${m} 分</button>`).join('')}</div><div class="row"><input type="number" id="tm" min="0" max="599" value="${Math.floor(t.total / 60)}" aria-label="分"> 分 <input type="number" id="ts" min="0" max="59" value="${t.total % 60}" aria-label="秒"> 秒 <button data-a="tcustom">設定</button></div>` : ''}</div>`;
  },

  score() {
    const mx = Math.max(...S.teams.map(t => t.s));
    return `<div class="t"><div class="row">一次加減 ${[1, 2, 5, 10].map(n => `<button data-a="step" data-v="${n}" class="${S.step === n ? 'on' : ''}">${n} 分</button>`).join('')}<span style="flex:1"></span><button data-a="tadd1" ${S.teams.length > 11 ? 'disabled' : ''}>加一隊</button><button data-a="tdel1" ${S.teams.length < 2 ? 'disabled' : ''}>減一隊</button><button data-a="szero">分數歸零</button></div>
    <div class="sb" style="--cols:${cols(S.teams.length)}">${S.teams.map((t, i) => `<div class="tm" style="--c:${COL[i % COL.length]}"><input id="tn${i}" data-c="tname" data-v="${i}" value="${esc(t.name)}" aria-label="隊名"><output>${t.s}</output><small style="color:inherit;visibility:${mx > 0 && t.s === mx ? 'visible' : 'hidden'}">目前領先</small><div class="row"><button data-a="pt" data-v="${i}" data-s="-1" aria-label="扣分">−${S.step}</button><button data-a="pt" data-v="${i}" data-s="1" aria-label="加分">＋${S.step}</button></div></div>`).join('')}</div></div>`;
  },

  check() {
    const c = C(), a = abs(), at = sheet < 0 || !c.sheets[sheet], sh = at ? null : c.sheets[sheet];
    const miss = at ? a : c.students.map(s => s.n).filter(n => !sh.done.includes(n)), list = [...miss].sort((x, y) => x - y);
    return `<div class="t"><div class="chips"><button data-a="sheet" data-v="-1" class="${at ? 'on' : ''}">今天點名</button>${c.sheets.map((s, i) => `<button data-a="sheet" data-v="${i}" class="${!at && i === sheet ? 'on' : ''}">${esc(s.name)}</button>`).join('')}<button data-a="newsheet">＋ 收新的東西</button></div>
    <p class="sum" style="color:${list.length ? 'var(--p)' : 'var(--g)'}">${at ? (list.length ? `缺席 ${list.length} 人：${esc(labs(list))}` : `全班 ${c.students.length} 人都到了`) : list.length ? `還沒交 ${list.length} 人：${esc(labs(list))}` : '全班都交了'}</p>
    <div class="grid">${c.students.map(s => `<button data-a="mark" data-v="${s.n}" class="${at ? (a.includes(s.n) ? 'ab' : '') : sh.done.includes(s.n) ? 'ok' : ''}" aria-pressed="${at ? a.includes(s.n) : sh.done.includes(s.n)}"><b>${s.n}</b><span>${esc(s.name)}</span></button>`).join('')}</div>
    <div class="row"><small style="flex:1 1 260px">${at ? '沒來的點一下。抽籤和分組會自動跳過，隔天自動清空。' : '交了就點一下變綠色，剩下的就是還沒交的。'}</small><button data-a="ccopy">複製${at ? '缺席' : '未交'}名單</button>${at ? '<button data-a="cclear">清空</button>' : `<button data-a="call">全部標成已交</button><button data-a="cclear">全部清空</button><button data-a="cren">改名稱</button><button data-a="cdel">刪掉這張</button>`}</div></div>`;
  },

  duty() {
    const c = C(), d = c.duty, k = c.clean, t0 = day(today()), days = [];
    for (let i = 0; days.length < 10 && i < 30; i++) { const x = add(t0, i); if (workday(d, x) || d.off.includes(ymd(x))) days.push(ymd(x)); }
    const as = cleaning();
    return `<div class="t cols"><section><h2>值日生</h2><div class="row">每天 <input type="number" id="dp" data-c="dper" min="1" max="10" value="${d.per}" aria-label="每天幾人"> 人，今天從座號 <input type="number" id="df" data-c="dfirst" value="${(dutyOn(today()) || dutyNext())[0] ?? ''}" aria-label="從幾號開始"> 開始</div>
    <label class="c"><input type="checkbox" data-c="dsat" ${d.sat ? 'checked' : ''}>星期六也要輪</label>
    <table><tbody>${days.map(x => { const p = dutyOn(x), z = day(x); return `<tr class="${p ? '' : 'off'} ${x === today() ? 'now' : ''}"><td>${z.getMonth() + 1}/${z.getDate()}（${WK[z.getDay()]}）</td><td class="n">${p ? esc(labs(p)) : '不用上課'}</td><td><button data-a="off" data-v="${x}">${p ? '放假' : '取消'}</button></td></tr>`; }).join('')}</tbody></table><small>遇到放假按一下，後面的人自動順延。</small></section>
    <section><h2>打掃工作</h2><table><tbody>${as.list.map(x => `<tr><td>${esc(x.name)}</td><td class="n">${esc(labs(x.who))}</td></tr>`).join('')}${as.rest.length ? `<tr><td>還沒分到</td><td>${esc(labs(as.rest))}</td></tr>` : ''}</tbody></table>
    ${as.short ? `<p style="color:var(--p)">人數不夠，少 ${as.short} 人。</p>` : ''}
    <div class="row"><button data-a="kstep" data-v="1">換下一輪</button><button data-a="kstep" data-v="-1">回上一輪</button><button data-a="krand">重新抽</button><button data-a="korder">依座號</button><button data-a="kcopy">複製</button></div>
    <div class="row">每一輪往後移 <input type="number" id="ks" data-c="kstep" min="1" max="60" value="${k.step}" aria-label="每輪移幾人"> 人</div>
    <label>工作和人數（一行一項）<textarea id="ka" data-c="kareas" rows="6">${esc(k.areas)}</textarea></label></section></div>`;
  },

  exam() {
    const e = S.exam, n = C().students.length, a = [...abs()].sort((x, y) => x - y);
    return `<div class="t"><div class="big"><div class="digits h" id="clk"></div>
    <div class="exam"><div><span>科目</span><b>${esc(e.sub) || '　'}</b></div><div><span>考試時間</span><b>${e.a && e.b ? `${esc(e.a)} 到 ${esc(e.b)}` : '還沒設定'}</b></div><div><span id="exl">剩餘</span><b id="exr" style="color:var(--y)"></b></div>
    <div><span>應到</span><b>${n} 人</b></div><div><span>實到</span><b>${n - a.length} 人</b></div><div><span>缺席座號</span><b>${a.length ? a.join('、') : '無'}</b></div>${e.note ? `<div class="w"><b>${esc(e.note)}</b></div>` : ''}</div></div>
    <details class="noprint" ${e.a && e.b ? '' : 'open'}><summary>設定考試內容</summary><div><div class="edit"><label>科目<input id="es" data-c="esub" value="${esc(e.sub)}"></label><label>開始<input id="ea" type="time" data-c="ea" value="${esc(e.a)}"></label><label>結束<input id="eb" type="time" data-c="eb" value="${esc(e.b)}"></label><label class="w">提醒文字<input id="en" data-c="enote" value="${esc(e.note)}"></label></div>
    <div class="row">現在開始考 ${[45, 50, 60, 80, 100].map(m => `<button data-a="enow" data-v="${m}">${m} 分</button>`).join('')}<button data-a="go" data-v="check">點缺席座號</button></div></div></details></div>`;
  },

  board() {
    return `<div class="t"><div class="bb"><p id="bt">${esc(S.board.t)}</p></div>
    <div class="chips">${['安靜自習', '小組討論', '兩人討論', '抄筆記', '看黑板', '收書包準備考試', '準時回座位', '桌椅排整齊'].map(x => `<button data-a="bset" data-v="${x}" class="${S.board.t === x ? 'on' : ''}">${x}</button>`).join('')}</div>
    <textarea id="bx" rows="2" aria-label="自己打字">${esc(S.board.t)}</textarea></div>`;
  },

  typing: () => typingView(),
  liar: () => liarView(),
  mj: () => mjView(),
  fish: () => '',
  chess: () => chessView(),
  echo: () => echoView()
};

/* ---------- 轉盤 ---------- */
function wheelPool() {
  if (S.wheelMode !== 'class') return S.lists[S.li] ? S.lists[S.li].items.map((x, i) => i) : [];
  const w = C().wheel; return here().filter(n => !w.norepeat || !w.drawn.includes(n));
}
let frozen = null; /* 結果還開著時，轉盤保持原樣 */
/* 每格邊界一根木釘；項目少的時候每格多加幾根，才會一直有聲音 */
const pegs = n => Math.max(1, Math.ceil(360 / n / 15));
const wheelSegs = () => frozen || wheelPool();
const segText = x => S.wheelMode === 'class' ? (stu(x) && stu(x).name ? `${x} ${stu(x).name}` : String(x)) : S.lists[S.li].items[x];
function disc(seg) {
  const n = seg.length, a = 360 / n, pt = d => { const r = d * Math.PI / 180; return `${(100 * Math.cos(r)).toFixed(2)} ${(100 * Math.sin(r)).toFixed(2)}`; };
  const col = i => COL[i === n - 1 && n % 5 === 1 && n > 1 ? 5 : i % 5];
  return `<svg viewBox="-104 -104 208 208" role="img" aria-label="轉盤，共 ${n} 項"><circle r="103" fill="#8b5529"/>${seg.map((x, i) => {
    let t = segText(x); if (t.length > 9) t = t.slice(0, 8) + '…';
    const w = [...t].reduce((s, c) => s + (c.charCodeAt(0) > 255 ? 1 : .6), 0), fs = Math.min(17, 72 / Math.max(w, 1), n > 2 ? 150 * Math.sin(Math.PI / n) : 17);
    return (n === 1 ? `<circle r="100" fill="${col(0)}"/>` : `<path d="M0 0L${pt(i * a)}A100 100 0 ${a > 180 ? 1 : 0} 1 ${pt((i + 1) * a)}Z" fill="${col(i)}" stroke="#17291f" stroke-width=".5"/>`) +
      `<text x="95" y="0" dy=".36em" text-anchor="end" font-size="${fs.toFixed(1)}" transform="rotate(${((i + .5) * a).toFixed(2)})">${esc(t)}</text>`;
  }).join('')}${Array.from({ length: n * pegs(n) }, (_, i) => { const [x, y] = pt(i * a / pegs(n)).split(' '); return `<circle cx="${x}" cy="${y}" r="1.7" fill="#fff4e0" stroke="#5a3416" stroke-width=".5"/>`; }).join('')}<circle r="9" fill="#8b5529"/><circle r="4" fill="#f8f5e9"/></svg>`;
}
function spin() {
  if (spinning) return;
  if (shown.length) { shown = []; frozen = null; draw(); }
  const seg = wheelPool(); if (!seg.length) return;
  const cl = S.wheelMode === 'class', w = C().wheel, i = ri(seg.length), a = 360 / seg.length;
  const from = R, stop = -(i + .15 + ri(700) / 1000) * a, to = from + 360 * 4 + (((stop - from) % 360) + 360) % 360;
  /* 轉盤是老師自己按的，手機開了「減少動態效果」也照樣慢慢轉 */
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, ms = 11000 + ri(2000), t0 = performance.now(), tool = cur;
  const peg = a / pegs(seg.length); let last = Math.floor(from / peg), heard = 0; spinning = true; frozen = seg;
  const done = () => {
    spinning = false; R = to % 360; if (cur !== tool) { frozen = null; return; }
    let win = [seg[i]]; const k = cl ? clamp(w.count, 1, seg.length) : 1;
    if (k > 1) win = win.concat(shuffle(seg.filter(x => x !== seg[i])).slice(0, k - 1));
    frozen = seg; shown = win.map(x => cl ? (stu(x) && stu(x).name ? `${x} ${stu(x).name}` : `${x} 號`) : segText(x));
    if (cl) win.forEach(n => { if (!w.drawn.includes(n)) w.drawn.push(n); });
    ding(); save(); draw();
  };
  const f = t => {
    const p = clamp((t - t0) / ms, 0, 1), r = from + (to - from) * (1 - (1 - p) ** 3), el = $('#disc');
    R = r % 360; if (el) el.style.transform = `rotate(${r}deg)`;
    /* 指針每過一根木釘響一聲；開頭太快時最多每 55 毫秒一聲，才不會糊在一起 */
    const s = Math.floor(r / peg);
    if (s !== last && el) {
      last = s;
      if (t - heard > 55) { heard = t; clack(p); const q = $('.ptr'); if (q.animate && !calm) q.animate([{ rotate: '-16deg' }, { rotate: '0deg' }], { duration: 60 + 120 * p, easing: 'ease-out' }); }
    }
    p < 1 && el ? requestAnimationFrame(f) : done();
  };
  requestAnimationFrame(f);
}
function wheelOff() { shown = []; frozen = null; }

/* ---------- 分組 ---------- */
const apart = () => C().apart.filter(p => p.every(has));
function groupMake() {
  const g = C().groups, p = here(); if (!p.length) return;
  const k = clamp(g.by === 'g' ? g.v : Math.ceil(p.length / g.v), 1, p.length), pairs = apart(); let best, bs = 1e9;
  for (let t = 0; t < 400 && bs; t++) {
    const r = Array.from({ length: k }, () => []); shuffle(p).forEach((n, i) => r[i % k].push(n));
    const bad = pairs.filter(q => r.some(x => q.every(n => x.includes(n)))).length;
    if (bad < bs) { bs = bad; best = r; }
  }
  g.res = best.map(x => x.sort((a, b) => a - b)); g.lead = []; pick = null;
  if (bs) toast(`有 ${bs} 對沒辦法分開，組數太少`);
}

/* ---------- 座位 ---------- */
function seatFill(random) {
  const c = C(), s = c.seats, N = s.c * s.r, old = s.a || [], a = Array.from({ length: N }, (_, i) => old[i] === -1 ? -1 : null);
  s.lock = s.lock.filter(i => i < N && old[i] > 0 && has(old[i]));
  if (random) s.lock.forEach(i => a[i] = old[i]); else s.lock = [];
  let ps = c.students.map(x => x.n).filter(n => !a.includes(n));
  let free = a.map((v, i) => v === null ? i : -1).filter(i => i >= 0);
  if (!random) { /* 依座號：一排一排往後排 */
    free.sort((x, y) => x % s.c - y % s.c || x - y);
  } else {
    /* 空位留在最後面 */
    free = free.slice(0, ps.length); ps = shuffle(ps);
    const f = c.front.filter(n => ps.includes(n)); ps = [...shuffle(f), ...ps.filter(n => !f.includes(n))];
    const near = shuffle(free.filter(i => i < s.c * 2)).slice(0, f.length); free = [...near, ...free.filter(i => !near.includes(i))];
  }
  free.forEach((i, j) => { if (ps[j] !== undefined) a[i] = ps[j]; });
  if (random) { /* 不合規定的人，隨機換到別的位子，直到沒有衝突 */
    let bad = seatBad(a).length;
    for (let t = 0; t < 4000 && bad; t++) {
      const x = free[ri(free.length)], y = free[ri(free.length)]; [a[x], a[y]] = [a[y], a[x]];
      const b = seatBad(a).length; if (b <= bad) bad = b; else [a[x], a[y]] = [a[y], a[x]];
    }
  }
  s.a = a; pick = null;
  const out = c.students.length - a.filter(n => n > 0).length; if (out > 0) toast(`座位不夠，還有 ${out} 人沒位子`);
}
function seatBad(a) {
  const c = C(), w = c.seats.c, o = [];
  apart().forEach(([x, y]) => { const i = a.indexOf(x), j = a.indexOf(y); if (i < 0 || j < 0) return; const dx = Math.abs(i % w - j % w), dy = Math.abs(Math.floor(i / w) - Math.floor(j / w)); if (dx + dy === 1) o.push(`${x} 和 ${y} 坐在隔壁`); });
  c.front.filter(has).forEach(n => { if (a.indexOf(n) >= w * 2) o.push(`${n} 號要坐前兩個`); });
  return o;
}

/* ---------- 值日與打掃 ---------- */
const workday = (d, x) => !d.off.includes(ymd(x)) && x.getDay() !== 0 && (x.getDay() !== 6 || d.sat);
function dutyAt(k) {
  const c = C(), L = c.students.map(s => s.n), per = Math.min(c.duty.per, L.length); if (!L.length) return [];
  const at = Math.max(0, L.findIndex(n => n >= c.duty.first));
  return Array.from({ length: per }, (_, i) => L[(((at + k * per + i) % L.length) + L.length) % L.length]);
}
function dutyIdx(x) { /* 從起始日算起，第幾個上課日 */
  const d = C().duty; let k = 0;
  for (let y = day(d.start); y < x; y = add(y, 1)) if (workday(d, y)) k++;
  return k;
}
const dutyOn = s => { const x = day(s); return workday(C().duty, x) ? dutyAt(dutyIdx(x)) : null; };
const dutyNext = () => dutyAt(dutyIdx(day(today())));
/* 改設定前先把「今天輪到誰」定成新的起點，之前的進度才不會跑掉 */
function dutyRebase() { const d = C().duty, f = dutyNext()[0]; d.start = today(); if (f !== undefined) d.first = f; d.off = d.off.filter(x => x >= today()); }
function cleaning() {
  const c = C(), k = c.clean, all = c.students.map(s => s.n), o = (k.order || []).filter(has);
  const L = [...o, ...all.filter(n => !o.includes(n))]; let i = 0, short = 0;
  const list = k.areas.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const m = l.match(/^(.*?)[\s:：,，]*(\d+)\s*人?$/), name = m && m[1] ? m[1] : l, q = m && m[1] ? +m[2] : 1, who = L.slice(i, i + q);
    i += q; short += q - who.length; return { name, who };
  });
  return { list, rest: L.slice(i), L, short };
}

/* ---------- 時間 ---------- */
const tleft = () => { const t = S.timer; return t.run ? (t.mode === 'down' ? Math.max(0, (t.at - Date.now()) / 1000) : (Date.now() - t.at) / 1000) : t.left; };
const fmt = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return `${h ? h + ':' + pad(m) : m}:${pad(s % 60)}`; };
let wl;
const awake = async on => { try { if (on) wl = await navigator.wakeLock.request('screen'); else if (wl) { await wl.release(); wl = null; } } catch { /* 不支援就算了 */ } };
/* 版本檢查：網頁載入 app.js 時帶的版本號，和網站上的 version.txt 比對 */
const VER = new URL(document.currentScript.src).searchParams.get('v') || '0';
let newV = '', seen = 0;
async function checkVer() {
  if (window.claude || VER === '0' || document.hidden || Date.now() - seen < 3e4) return;
  seen = Date.now();
  try {
    const r = await fetch('version.txt?t=' + seen, { cache: 'no-store' }), v = r.ok ? (await r.text()).trim() : '';
    newV = /^[\w-]{1,30}$/.test(v) && v !== VER ? v : '';
  } catch { /* 沒有網路就下次再看 */ }
}
/* 轉盤在轉、計時中、看考試看板或正在填資料時不打斷 */
const busy = () => spinning || typingBusy() || liarBusy() || mjBusy() || fishBusy() || chessBusy() || S.timer.run || cur === 'exam' || $('#dlg').open || /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) || shown.length > 0;
function tick() {
  $('#upd').hidden = !newV || busy();
  if (cur === 'typing') typingTick(); if (cur === 'liar') liarTick(); if (cur === 'mj') mjTick(); if (cur === 'chess') chessTick();
  const t = S.timer, l = tleft(), sec = t.mode === 'down' ? Math.ceil(l) : Math.floor(l), chip = $('#chip');
  if (t.run && t.mode === 'down' && l <= 0) {
    t.run = false; t.left = 0; t.end = true; save(); awake(false); bell();
    const m = $('#m'); m.classList.remove('flash'); void m.offsetWidth; m.classList.add('flash'); setTimeout(() => m.classList.remove('flash'), 4200);
    if (cur === 'timer') draw();
  }
  chip.hidden = cur === 'timer' || !(t.run || t.end); chip.classList.toggle('end', !!t.end); chip.textContent = t.end ? '時間到' : fmt(sec);
  if (cur === 'timer') {
    const d = $('#dig'); d.textContent = fmt(sec); d.style.fontSize = sec >= 3600 ? 'clamp(64px,18vw,280px)' : ''; d.classList.toggle('low', t.mode === 'down' && sec <= 10);
    if ($('#tb')) $('#tb').style.width = (t.total ? l / t.total * 100 : 0) + '%';
  }
  if (cur === 'exam') {
    const n = new Date(), e = S.exam, at = v => { const [h, m] = v.split(':'); return new Date(n.getFullYear(), n.getMonth(), n.getDate(), h, m); };
    $('#clk').textContent = `${pad(n.getHours())}:${pad(n.getMinutes())}:${pad(n.getSeconds())}`;
    let a = '剩餘', b = '　';
    if (e.a && e.b) { const x = at(e.a), y = at(e.b); if (n < x) { a = '距離開始'; b = fmt(Math.ceil((x - n) / 1000)); } else if (n < y) b = fmt(Math.ceil((y - n) / 1000)); else b = '時間到'; }
    $('#exl').textContent = a; $('#exr').textContent = b;
  }
}
function fit() { /* 大字板：找出放得下的最大字級 */
  const p = $('#bt'); if (!p) return; const b = p.parentElement; let lo = 20, hi = 600;
  while (hi - lo > 2) { const m = (lo + hi) / 2; p.style.fontSize = m + 'px'; const long = Math.max(...p.textContent.split('\n').map(x => x.length)) <= 8 && p.offsetHeight > m * 1.25 * p.textContent.split('\n').length + 4; p.offsetHeight <= b.clientHeight && p.scrollWidth <= b.clientWidth && !long ? lo = m : hi = m; }
  p.style.fontSize = lo + 'px';
}

/* ---------- 對話框 ---------- */
let D = {};
function dlg(html) { const d = $('#dlg'); d.innerHTML = html; if (!d.open) d.showModal(); }
function classDlg(i = S.cur) {
  D = { i }; const c = S.classes[i], named = c.students.some(s => s.name), max = Math.max(1, ...c.students.map(s => s.n)), ns = c.students.map(s => s.n);
  const miss = Array.from({ length: max }, (_, k) => k + 1).filter(n => !ns.includes(n));
  dlg(`<div><h2>班級設定</h2><div class="chips">${S.classes.map((x, k) => `<button data-a="cpick" data-v="${k}" class="${k === i ? 'on' : ''}">${esc(x.name)}</button>`).join('')}<button data-a="cnew">＋ 新班級</button></div>
  <label>班級名稱<input id="cn" value="${esc(c.name)}" maxlength="20"></label>
  <div class="row">座號 1 到 <input type="number" id="cm" min="1" max="99" value="${max}" aria-label="最後一個座號"> 號</div>
  <label>沒有的座號（轉走的，例如 7、19）<input id="cx" value="${miss.join('、')}" inputmode="text"></label>
  <details ${named ? 'open' : ''}><summary>要顯示姓名（可以不填）</summary><div><textarea id="cl" aria-label="名單" placeholder="一行一位，可以從 Excel 直接貼上&#10;1 王小明&#10;2 李小華">${named ? esc(c.students.map(s => `${s.n} ${s.name}`).join('\n')) : ''}</textarea><small>有填名單時，以名單為準。名字只存在這台裝置，不會上傳。教室的公用電腦建議只用座號。</small></div></details>
  <label>要坐前面的座號<input id="cf" value="${c.front.join('、')}" placeholder="例如 4、17"></label>
  <label>不要排在一起（座位和分組都適用，一行一組）<textarea id="ca" rows="2" style="min-height:76px" placeholder="3 8&#10;5 12 20">${esc(D.apartText = pairsText(c.apart))}</textarea></label>
  <div class="row"><button class="go" data-a="csave">儲存</button><button data-a="dclose">取消</button><span style="flex:1"></span>${S.classes.length > 1 ? '<button class="lite" data-a="cdelc">刪掉這個班</button>' : ''}</div>
  <details><summary>搬到另一台裝置，或清掉全部資料</summary><div><small>電腦和手機的資料是分開的。在這台按「複製備份」，到另一台貼進下面再按「還原」。</small><button data-a="bk">複製備份</button><textarea id="bi" style="min-height:76px" aria-label="貼上備份" placeholder="把備份貼在這裡"></textarea><div class="row"><button data-a="br">還原</button><button data-a="bclear">清掉這台裝置的全部資料</button></div></div></details></div>`);
}
const pairsText = a => a.map(p => p.join(' ')).join('\n');
function parseRoster(t) {
  const used = new Set(), out = []; let nx = 1;
  t.split('\n').map(l => l.trim()).filter(Boolean).forEach(l => {
    const m = l.match(/^(\d{1,3})(?:[\s.,，、:：號]+(.*))?$/); let n = m ? +m[1] : nx; const name = (m ? m[2] || '' : l).replace(/\s+/g, ' ').trim().slice(0, 20);
    if (n < 1) n = nx; while (used.has(n)) n++; used.add(n); nx = n + 1; out.push({ n, name });
  });
  return out.sort((a, b) => a.n - b.n);
}
function askName(title, val, act, v = '') { D = { v }; dlg(`<form data-a="${act}"><h2>${title}</h2><input id="an" value="${esc(val)}" maxlength="20" aria-label="${title}" autofocus><div class="row"><button class="go">確定</button><button type="button" data-a="dclose">取消</button></div></form>`); $('#an').select(); }

/* ---------- 動作 ---------- */
const A = {
  update() { save(); const u = new URL(location.href); u.searchParams.set('v', newV); location.replace(u); },
  go: v => { location.hash = v; }, mute() { S.mute = !S.mute; if (S.mute) tnHush(); head(); },
  full() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => toast('這裡不能全螢幕，請按鍵盤 F11')); },
  undo() { if (spinning) return; if (undoS) { S = load(JSON.parse(undoS)) || S; undoS = null; pick = null; wheelOff(); $('#toast').classList.remove('on'); } },
  dclose() { $('#dlg').close(); }, classdlg() { spinning ? toast('等轉盤停了再設定') : classDlg(); },
  evdlg() { dlg(`<form data-a="evsave"><h2>倒數日</h2><label>名稱<input id="evn" value="${esc(S.ev.name)}" maxlength="10"></label><label>日期<input id="evd" type="date" value="${esc(S.ev.d)}"></label><div class="row"><button class="go">儲存</button><button type="button" data-a="dclose">取消</button></div></form>`); },
  evsave() { S.ev = { name: $('#evn').value.trim() || '目標日', d: $('#evd').value }; $('#dlg').close(); },

  spin, wclose() { wheelOff(); },
  wmode(v) { if (spinning) return; wheelOff(); R = 0; if (v === 'class') S.wheelMode = 'class'; else { S.wheelMode = 'list'; S.li = +v; } },
  wback(v) { if (!spinning) { wheelOff(); tog(C().wheel.drawn, +v); } }, wreset() { if (spinning) return; const u = snap(); wheelOff(); C().wheel.drawn = []; toast('已全部放回', u); },
  listdlg(v) { if (spinning) return; const l = v === 'new' ? { name: '', items: [] } : S.lists[+v]; D = { v }; dlg(`<form data-a="listsave"><h2>${v === 'new' ? '新轉盤' : '編輯轉盤'}</h2><label>名稱<input id="ln" value="${esc(l.name)}" maxlength="12" placeholder="例如 報告題目"></label><label>項目（一行一個，寫兩次機會就加倍）<textarea id="lx">${esc(l.items.join('\n'))}</textarea></label><div class="row"><button class="go">儲存</button><button type="button" data-a="dclose">取消</button>${v === 'new' ? '' : '<button type="button" class="lite" data-a="listdel">刪掉這個轉盤</button>'}</div></form>`); },
  listsave() { const items = $('#lx').value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 100); if (!items.length) return toast('至少要有一個項目'); const l = { name: $('#ln').value.trim() || '我的轉盤', items }; if (D.v === 'new') S.li = S.lists.push(l) - 1; else S.lists[+D.v] = l; S.wheelMode = 'list'; wheelOff(); $('#dlg').close(); },
  listdel() { const u = snap(); S.lists.splice(+D.v, 1); S.wheelMode = 'class'; S.li = 0; wheelOff(); $('#dlg').close(); toast('已刪掉', u); },

  gmake() { const u = C().groups.res && snap(); groupMake(); if (u && !$('#toast').classList.contains('on')) toast('已重新分組', u); ding(); },
  gby(v) { C().groups.by = v; }, glead() { const g = C().groups; g.lead = g.res.filter(x => x.length).map(x => x[ri(x.length)]); ding(); },
  gpick(v) { v = +v; const r = C().groups.res; if (pick === null) return void (pick = v); if (pick !== v) { const f = n => r.find(x => x.includes(n)), a = f(pick), b = f(v); if (a && b && a !== b) { a[a.indexOf(pick)] = v; b[b.indexOf(v)] = pick; a.sort((x, y) => x - y); b.sort((x, y) => x - y); C().groups.lead = C().groups.lead.filter(n => n !== v && n !== pick); } } pick = null; },
  gcopy() { const g = C().groups; copy(g.res.map((x, i) => `第 ${i + 1} 組：${x.map(n => lab(n) + (g.lead.includes(n) ? '（組長）' : '')).join('、')}`).join('\n')); },
  gscore() { const u = snap(), g = C().groups.res; S.teams = g.slice(0, 12).map((x, i) => ({ name: `第 ${i + 1} 組`, s: 0 })); location.hash = 'score'; toast(g.length > 12 ? '計分板最多 12 隊，只放前 12 組' : '計分板換成這些組了', u); },

  srand() { const u = snap(); undoS = null; $('#toast').classList.remove('on'); seatFill(true); if (!$('#toast').classList.contains('on')) toast('已重新排座位', u); ding(); }, sorder() { const u = snap(); $('#toast').classList.remove('on'); seatFill(false); if (!$('#toast').classList.contains('on')) toast('已依座號排好', u); },
  srot() { const u = snap(), s = C().seats, m = i => Math.floor(i / s.c) * s.c + (i % s.c + 1) % s.c, b = []; s.a.forEach((v, i) => b[m(i)] = v); s.a = b; s.lock = s.lock.map(m); pick = null; toast('每排往右移一排了', u); },
  smode(v) { seatMode = v; pick = null; }, sflip() { flip = !flip; },
  seat(v) {
    const i = +v, s = C().seats;
    if (seatMode === 'lock') { if (s.a[i] > 0) tog(s.lock, i); return; }
    if (seatMode === 'hole') { if (s.a[i] === -1) s.a[i] = null; else { const n = s.a[i]; if (n > 0) { const e = s.a.lastIndexOf(null); if (e < 0) return toast('沒有空位可以挪，請先增加座位'); s.a[e] = n; } s.a[i] = -1; s.lock = s.lock.filter(x => x !== i); } return; }
    if (s.a[i] === -1) return; if (pick === null) return void (pick = i);
    [s.a[i], s.a[pick]] = [s.a[pick], s.a[i]]; s.lock = s.lock.filter(x => x !== i && x !== pick); pick = null;
  },
  scopy() { const s = C().seats, o = ['（講台）']; for (let r = 0; r < s.r; r++) o.push(s.a.slice(r * s.c, r * s.c + s.c).map(n => n > 0 && has(n) ? (stu(n).name ? `${n} ${stu(n).name}` : n) : '').join('\t')); copy(o.join('\n')); }, print() { window.print(); },

  tmode(v) { const t = S.timer; if (t.mode === v) return; Object.assign(t, { mode: v, run: false, end: false, left: v === 'down' ? t.total : 0 }); awake(false); },
  trun() { const t = S.timer; if (t.run) { t.left = tleft(); t.run = false; awake(false); } else { if (t.mode === 'down' && t.left <= 0) t.left = t.total; if (t.mode === 'down' && !t.left) return; t.at = t.mode === 'down' ? Date.now() + t.left * 1000 : Date.now() - t.left * 1000; t.run = true; t.end = false; awake(true); } },
  treset() { const t = S.timer; Object.assign(t, { run: false, end: false, left: t.mode === 'down' ? t.total : 0 }); awake(false); },
  tset(v) { Object.assign(S.timer, { total: +v, left: +v, run: false, end: false }); awake(false); },
  tcustom() { const v = clamp(int($('#tm').value, 0), 0, 599) * 60 + clamp(int($('#ts').value, 0), 0, 59); v ? A.tset(v) : toast('時間要大於 0'); },
  tadd(v) { const t = S.timer, l = Math.max(0, tleft() + +v); if (!l) return toast('剩不到 1 分鐘'); t.total = Math.max(Math.round(l), t.total + +v); t.left = l; t.end = false; if (t.run) t.at = Date.now() + l * 1000; },

  step(v) { S.step = +v; }, pt(v, e) { S.teams[+v].s += S.step * +e.dataset.s; if (+e.dataset.s > 0) beep(880, 0, .15); else beep(330, 0, .15); },
  tadd1() { S.teams.push({ name: `第 ${S.teams.length + 1} 組`, s: 0 }); }, tdel1() { const u = snap(), t = S.teams.pop(); toast(`拿掉「${t.name}」了`, u); }, szero() { const u = snap(); S.teams.forEach(t => t.s = 0); toast('分數歸零了', u); },

  sheet(v) { sheet = +v; }, newsheet() { askName('要收什麼？', '', 'sheetsave', 'new'); }, cren() { askName('改名稱', C().sheets[sheet].name, 'sheetsave', 'ren'); },
  sheetsave() { const n = $('#an').value.trim(); if (!n) return toast('請先寫名稱，例如 物理習作'); if (D.v === 'new') sheet = C().sheets.push({ name: n, done: [] }) - 1; else C().sheets[sheet].name = n; $('#dlg').close(); },
  mark(v) { tog(sheet < 0 || !C().sheets[sheet] ? abs() : C().sheets[sheet].done, +v); if (cur === 'check' && !C().sheets[sheet]) wheelOff(); },
  call() { const u = snap(); C().sheets[sheet].done = C().students.map(s => s.n); toast('全部標成已交', u); },
  cclear() { const u = snap(); if (sheet < 0 || !C().sheets[sheet]) S.absent.m[C().id] = []; else C().sheets[sheet].done = []; toast('已清空', u); },
  cdel() { const u = snap(); C().sheets.splice(sheet, 1); sheet = -1; toast('已刪掉', u); },
  ccopy() { const c = C(), s = c.sheets[sheet], l = s ? c.students.map(x => x.n).filter(n => !s.done.includes(n)) : [...abs()].sort((a, b) => a - b); copy(`${s ? s.name + ' 未交' : `${new Date().getMonth() + 1}/${new Date().getDate()} 缺席`}：${l.length ? labs(l) : '無'}`); },

  off(v) { tog(C().duty.off, v); },
  kstep(v) { const k = C().clean, L = cleaning().L; if (!L.length) return; const s = ((k.step * -v) % L.length + L.length) % L.length; k.order = [...L.slice(L.length - s), ...L.slice(0, L.length - s)]; },
  krand() { const u = snap(); C().clean.order = shuffle(cleaning().L); toast('重新抽好了', u); }, korder() { const u = snap(); C().clean.order = null; toast('依座號排好了', u); },
  kcopy() { copy(cleaning().list.map(x => `${x.name}：${labs(x.who)}`).join('\n')); },
  enow(v) { const a = new Date(), b = new Date(a.getTime() + v * 6e4), f = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`; S.exam.a = f(a); S.exam.b = b.getDate() === a.getDate() ? f(b) : '23:59'; },
  bset(v) { S.board.t = v; },

  cpick(v) { classDlg(+v); }, cnew() { S.cur = S.classes.push(newClass(`新班級 ${S.classes.length + 1}`)) - 1; sheet = -1; pick = null; wheelOff(); classDlg(); $('#cn').select(); },
  csave() {
    const c = S.classes[D.i], t = $('#cl').value.trim(), miss = nums($('#cx').value), mx = clamp(int($('#cm').value, 36), 1, 99);
    const st = t ? parseRoster(t) : Array.from({ length: mx }, (_, i) => ({ n: i + 1, name: '' })).filter(s => !miss.includes(s.n));
    if (!st.length) return toast('至少要有一位學生');
    if (D.i === S.cur) dutyRebase();
    const ids = st.map(s => s.n), ok = n => ids.includes(n), same = ids.join() === c.students.map(s => s.n).join();
    c.name = $('#cn').value.trim() || '我的班'; c.students = st; c.front = nums($('#cf').value).filter(ok);
    c.apart = $('#ca').value.split('\n').flatMap(l => { const p = nums(l).filter(ok), o = []; p.forEach((x, i) => p.slice(i + 1).forEach(y => o.push([x, y]))); return o; });
    if (!same) { /* 人變了：拿掉不在的人，座位補上新的人 */
      c.wheel.drawn = c.wheel.drawn.filter(ok); c.groups.res = null; c.sheets.forEach(s => s.done = s.done.filter(ok));
      if (S.absent.m[c.id]) S.absent.m[c.id] = S.absent.m[c.id].filter(ok);
      const s = c.seats; if (s.a) { s.a = s.a.map(n => n > 0 && !ok(n) ? null : n); while (s.a.filter(n => n !== -1).length < ids.length && s.r < 12) { s.r++; s.a.push(...Array(s.c).fill(null)); } ids.filter(n => !s.a.includes(n)).forEach(n => { const i = s.a.indexOf(null); if (i >= 0) s.a[i] = n; }); s.lock = s.lock.filter(i => s.a[i] > 0); }
      else while (s.c * s.r < ids.length && s.r < 12) s.r++;
    }
    if (S.cur !== D.i) sheet = -1; S.cur = D.i; pick = null; wheelOff(); R = 0; $('#dlg').close(); toast(`${c.name}，${st.length} 人，存好了`);
  },
  cdelc() { const u = snap(), [c] = S.classes.splice(D.i, 1); delete S.absent.m[c.id]; S.cur = 0; sheet = -1; pick = null; wheelOff(); $('#dlg').close(); toast(`刪掉「${c.name}」了`, u); },
  bk() { copy(JSON.stringify(S)); },
  br() { let o; try { o = load(JSON.parse($('#bi').value)); } catch { /* 下面會提示 */ } if (!o) return toast('這不是完整的備份，請重新複製一次'); const u = snap(); S = o; sheet = -1; pick = null; wheelOff(); $('#dlg').close(); toast('還原好了', u); },
  bclear() { const u = snap(); S = fresh(); sheet = -1; pick = null; wheelOff(); $('#dlg').close(); toast('全部清掉了', u); }
};
Object.assign(A, echoActs, typingActs, liarActs, mjActs, chessActs, tauntActs);
/* 輸入欄位改變時 */
const E = {
  ...echoEdits, ...typingEdits, ...liarEdits, ...mjEdits,
  norepeat: e => { if (spinning) return; wheelOff(); C().wheel.norepeat = e.checked; }, wcount: e => C().wheel.count = clamp(int(e.value, 1), 1, 20), gv: e => C().groups.v = clamp(int(e.value, 6), 1, 60),
  sc: e => reseat(clamp(int(e.value, 6), 1, 12), C().seats.r), sr: e => reseat(C().seats.c, clamp(int(e.value, 6), 1, 12)),
  tname: e => S.teams[+e.dataset.v].name = e.value.trim().slice(0, 12) || `第 ${+e.dataset.v + 1} 組`,
  dper: e => { dutyRebase(); C().duty.per = clamp(int(e.value, 2), 1, 10); }, dfirst: e => { const n = int(e.value, 0); if (!has(n)) return toast('沒有這個座號'); dutyRebase(); C().duty.first = n; }, dsat: e => { dutyRebase(); C().duty.sat = e.checked; },
  kstep: e => C().clean.step = clamp(int(e.value, 6), 1, 60), kareas: e => C().clean.areas = e.value,
  esub: e => S.exam.sub = e.value.trim(), ea: e => S.exam.a = e.value, eb: e => S.exam.b = e.value, enote: e => S.exam.note = e.value.trim()
};
/* 改排數時，人留在原本的排和位子，放不下的補到空位 */
function reseat(c, r) {
  const s = C().seats, n = Array(c * r).fill(null), left = [], lk = [];
  s.a.forEach((v, i) => { const x = i % s.c, y = Math.floor(i / s.c); if (x < c && y < r) { n[y * c + x] = v; if (s.lock.includes(i)) lk.push(y * c + x); } else if (v > 0) left.push(v); });
  C().students.forEach(x => { if (!s.a.includes(x.n)) left.push(x.n); });
  let out = 0; left.forEach(v => { const i = n.indexOf(null); if (i < 0) out++; else n[i] = v; });
  Object.assign(s, { c, r, a: n, lock: lk }); pick = null; if (out) toast(`座位不夠，還有 ${out} 人沒位子`);
}

/* ---------- 畫面更新 ---------- */
function head() {
  $('#cls').textContent = C().name; $('#snd').textContent = S.mute ? '聲音關' : '聲音開'; $('#full').hidden = !document.fullscreenEnabled;
  $('#tray').hidden = cur === 'home'; $('#tray').innerHTML = `<button data-a="go" data-v="home">回黑板</button>` + ZONE.flatMap(z => z[1]).map(k => `<button data-a="go" data-v="${k}" class="${k === cur ? 'on' : ''}">${T[k][0]}</button>`).join('');
}
function draw() {
  const m = $('#m'), top = m.scrollTop, f = document.activeElement, id = f && f.id, key = f && f.dataset && f.dataset.a && [f.dataset.a, f.dataset.v, f.dataset.s].join(), op = $('details', m) && $('details', m).open;
  m.innerHTML = V[cur](); m.scrollTop = top; if (op && $('details', m)) $('details', m).open = true;
  /* 重畫後把鍵盤焦點放回原來的按鈕 */
  if (id && m.contains(document.getElementById(id))) document.getElementById(id).focus({ preventScroll: true }); else if (key) { const b = $$('[data-a]', m).find(x => [x.dataset.a, x.dataset.v, x.dataset.s].join() === key); if (b && b.tagName === 'BUTTON') b.focus({ preventScroll: true }); }
  $('#cls').textContent = C().name; tick(); if (cur === 'board') fit(); if (cur === 'echo') echoFit(); if (cur === 'typing') typingMount();
}
function route() {
  const [h, sub = ''] = location.hash.slice(1).split('/'); echoId = sub; cur = T[h] ? h : 'home'; ty = null; pick = null; if (!spinning) wheelOff(); liarRoute(sub); mjRoute(sub); fishRoute(); chessRoute(sub);
  head(); draw(); $('#m').scrollTop = 0; const b = $('#tray .on'); if (b) $('#tray').scrollLeft = b.offsetLeft - innerWidth / 2 + b.offsetWidth / 2;
}
/* iPhone 要等手指放開才准網頁出聲，所以幾種事件都要接，而且要搶在按鈕動作之前 */
['pointerdown', 'touchend', 'click', 'keydown'].forEach(k => document.addEventListener(k, audio, { capture: true, passive: true }));
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.tagName === 'FORM' || b.disabled) return;
  if (S.timer.end && b.id === 'chip') { S.timer.end = false; $('#m').classList.remove('flash'); }
  const a = b.dataset.a; A[a](b.dataset.v, b); save();
  if (!['go', 'update', 'full', 'print', 'spin', 'eprint', 'erand'].includes(a)) draw();
});
document.addEventListener('submit', e => { e.preventDefault(); A[e.target.dataset.a](); save(); draw(); });
document.addEventListener('change', e => { const f = E[e.target.dataset.c]; if (f) { f(e.target); save(); /* 等點擊完成再重畫，按鈕才不會按空 */ setTimeout(draw, 160); } });
document.addEventListener('input', e => { if (e.target.id === 'bx') { S.board.t = e.target.value; $('#bt').textContent = S.board.t; fit(); save(); $$('#m .chips .on').forEach(x => x.classList.remove('on')); } });
document.addEventListener('keydown', e => {
  if (e.target.closest('input,textarea,select,dialog') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Space' && (cur === 'wheel' || cur === 'timer')) { e.preventDefault(); audio(); cur === 'wheel' ? spin() : A.trun(); save(); if (cur === 'timer') draw(); }
  if (e.key === 'Escape' && shown.length) { wheelOff(); draw(); }
});
document.addEventListener('keyup', e => { if (e.code === 'Space' && (cur === 'wheel' || cur === 'timer') && !e.target.closest('input,textarea,select,dialog')) e.preventDefault(); });
addEventListener('hashchange', route); addEventListener('resize', () => { fit(); echoFit(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkVer(); if (S.timer.run) awake(true); if (cur === 'home') draw(); } });
if (document.fonts) document.fonts.ready.then(fit);
route(); setInterval(tick, 200); checkVer(); setInterval(checkVer, 3e5);
