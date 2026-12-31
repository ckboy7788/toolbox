'use strict';
/* Echo 週記百匯：挑主題、改文字、列印學習單。主題內容在 echo-data.js，主程式在 app.js。 */
const echoFresh = () => ({ who: '', name: 'Echo 週記', motto: '態度比能力重要', paper: 'A4', cat: 'now', kind: '', tray: [], used: {}, edit: {}, mine: [] });
let echoId = '', echoQ = '';
const eS = () => S.echo, eMon = () => new Date().getMonth() + 1;
const eAll = () => [...eS().mine, ...ECHO];
const eGet = id => { const t = eAll().find(x => x.id === id); return t ? { ...t, ...(eS().edit[id] || {}) } : null; };
const eList = () => {
  const s = eS(), q = echoQ.trim().toLowerCase();
  return eAll().map(t => eGet(t.id)).filter(t => (q || s.cat === 'all' || (s.cat === 'now' ? (t.m || []).includes(eMon()) : s.cat === 'mine' ? t.mine : t.c === s.cat && !t.mine)) &&
    (!s.kind || (s.kind === 'pic') === !!t.act) && (!q || [t.t, t.h, t.i, ...(t.q || [])].join(' ').toLowerCase().includes(q)));
};
const eDay = d => { const [, m, x] = d.split('-').map(Number); return `${m}/${x}`; };

/* ---------- 畫面 ---------- */
function echoView() {
  const s = eS(), t = echoId && eGet(echoId);
  if (t) return echoOne(t);
  const L = eList(), chip = (k, n) => `<button data-a="ecat" data-v="${k}" class="${s.cat === k && !echoQ ? 'on' : ''}">${n}</button>`;
  return `<div class="t echo"><div class="ehd"><div><h1>Echo 週記百匯</h1><p class="dim">${ECHO.length} 道題目任你挑。選好直接印，或投影給全班看。</p></div>
    <button class="go" data-a="erand" ${L.length ? '' : 'disabled'}>幫我選一道</button></div>
    <div class="chips">${chip('now', `${eMon()} 月推薦`)}${chip('all', '全部')}${Object.entries(EC).map(([k, n]) => chip(k, n)).join('')}${chip('mine', '我自己的')}</div>
    <div class="row"><input id="eq" data-c="eq" type="search" value="${esc(echoQ)}" placeholder="找題目，例如 手機、段考" aria-label="找題目" style="flex:1 1 200px;width:auto;max-width:340px">
    ${[['', '都要'], ['pic', '畫圖加勾選'], ['txt', '純寫作']].map(([k, n]) => `<button data-a="ekind" data-v="${k}" class="${s.kind === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    ${s.tray.length ? `<div class="etray"><b>餐盤裡有 ${s.tray.length} 張</b><div class="chips">${s.tray.map(id => `<button data-a="etray" data-v="${id}" title="拿掉">${esc(eGet(id).t.split('：')[0])} ✕</button>`).join('')}</div><div class="row"><button class="go" data-a="eprint" data-v="tray">一次印出來</button><button class="lite" data-a="eclear">清空餐盤</button></div></div>` : ''}
    ${L.length ? `<ul class="menu">${L.map(x => `<li style="--c:${ECOL[x.c] || '#ffe27a'}"><button class="dishb" data-a="go" data-v="echo/${x.id}"><b>${esc(x.t)}</b><span>${esc(x.h || '')}</span><small>${x.mine ? '我自己的' : EC[x.c]}・${x.act ? '畫圖加勾選' : '純寫作'}${s.used[x.id] ? `・<em>用過 ${eDay(s.used[x.id])}</em>` : ''}</small></button><button class="plus ${s.tray.includes(x.id) ? 'on' : ''}" data-a="etray" data-v="${x.id}" aria-label="${s.tray.includes(x.id) ? '從餐盤拿掉' : '放進餐盤'}" title="${s.tray.includes(x.id) ? '從餐盤拿掉' : '放進餐盤'}">${s.tray.includes(x.id) ? '✓' : '＋'}</button></li>`).join('')}</ul>` : `<div class="empty">${s.cat === 'mine' && !echoQ ? '還沒有自己的題目。按下面的「自己出一道」加進來。' : '沒有符合的題目，換個條件看看。'}</div>`}
    <div class="row"><button data-a="enew">＋ 自己出一道</button></div></div>`;
}
function echoOne(t) {
  const s = eS(), on = s.tray.includes(t.id);
  return `<div class="t two echo"><div class="eprev"><div class="escale">${sheetHtml(t)}</div></div>
    <div class="side"><section><button class="lite" data-a="go" data-v="echo" style="justify-self:start;padding-left:0">← 回菜單</button><button class="go" data-a="eprint" data-v="${t.id}">列印或存成 PDF</button>
    <div class="row"><button data-a="eshow">投影給全班看</button><button data-a="ecopy">複製題目文字</button></div>
    <div class="row"><button data-a="etray" data-v="${t.id}" class="${on ? 'on' : ''}">${on ? '已在餐盤裡' : '放進餐盤'}</button><button data-a="eedit">改文字</button></div></section>
    ${t.tip ? `<section><h3>給老師的提醒</h3><p>${esc(t.tip)}</p></section>` : ''}
    <section><h3>學習單上的字（全部主題共用）</h3><label>班級暱稱（可以不填）<input id="ew" data-c="ewho" value="${esc(s.who)}" maxlength="8" placeholder="例如 向日葵"></label>
    <label>標題<input id="en1" data-c="ename" value="${esc(s.name)}" maxlength="16"></label><label>左上角的小標語<input id="em" data-c="emotto" value="${esc(s.motto)}" maxlength="24"></label>
    <div class="row">紙張 ${['A4', 'B4'].map(p => `<button data-a="epaper" data-v="${p}" class="${s.paper === p ? 'on' : ''}">${p} 橫式</button>`).join('')}</div>
    <small>列印時選「橫向」和「實際大小」，邊界選「無」。黑白印就很清楚。</small></section>
    <section class="row">${s.used[t.id] ? `<span>用過了（${eDay(s.used[t.id])}）</span><button class="lite" data-a="eused">改成沒用過</button>` : '<button data-a="eused">標成用過</button>'}</section></div></div>`;
}

/* ---------- 學習單 ---------- */
const sq = (c, n) => c.repeat(n);
const EART = {
  battery: '<svg viewBox="0 0 220 44"><rect x="6" y="4" width="196" height="36" rx="6"/><rect x="202" y="14" width="9" height="16" rx="2" fill="#bbb"/>' + Array.from({ length: 10 }, (_, i) => `<rect x="${11 + i * 19}" y="9" width="15.5" height="26" rx="2.5" stroke="#777"/>`).join('') + '</svg>',
  map: '<svg viewBox="0 0 240 56"><path d="M16 36C32 4 48 6 62 16S88 50 106 40 134 8 154 16s24 30 46 22" stroke="#777" stroke-dasharray="5 4"/>' + [[16, 36], [62, 16], [106, 40], [154, 16], [196, 38]].map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="11" fill="#fff"/>`).join('') + '<path d="M214 46V24h5v4h4v-4h5v4h4v-4h5v22z" fill="#ddd"/><path d="M225 24V10l9 4-9 4"/><path d="m34 50 6-9 6 9zM44 50l5-7 5 7z" fill="#ddd" stroke="#999"/></svg>',
  medal: '<svg viewBox="0 0 100 80"><path d="m34 4 10 26M66 4 56 30M34 4h13l6 16M66 4H53" /><circle cx="50" cy="52" r="24" fill="#fff"/><circle cx="50" cy="52" r="19" stroke="#999" stroke-dasharray="3 3"/></svg>',
  stamp: '<svg viewBox="0 0 100 62"><rect x="22" y="5" width="56" height="52" stroke-dasharray="4 3"/><rect x="28" y="11" width="44" height="40" stroke="#999"/></svg>',
  doctor: '<svg viewBox="0 0 100 100"><circle cx="50" cy="52" r="30"/><path d="M21 44c6-30 52-30 58 0-18-8-40-8-58 0z" fill="#ddd"/><circle cx="50" cy="32" r="7" fill="#fff"/><circle cx="50" cy="32" r="2.5" fill="#555"/><path d="M32 78c-4 16 12 18 20 13"/><circle cx="57" cy="89" r="4.5" fill="#999"/></svg>',
  robot: '<svg viewBox="0 0 100 78"><rect x="22" y="18" width="56" height="48" rx="9"/><path d="M50 18V8M22 36h-7v14h7M78 36h7v14h-7"/><circle cx="50" cy="6" r="3.5" fill="#bbb"/><path d="M36 66v7M64 66v7"/></svg>',
  clock: '<svg viewBox="0 0 110 110"><circle cx="55" cy="55" r="41"/>' + Array.from({ length: 24 }, (_, i) => { const a = (i * 15 - 90) * Math.PI / 180, p = r => `${(55 + r * Math.cos(a)).toFixed(1)} ${(55 + r * Math.sin(a)).toFixed(1)}`; return `<path d="M55 55L${p(41)}" stroke="#ccc" stroke-width=".6"/>` + (i % 3 ? '' : `<text x="${p(48).split(' ')[0]}" y="${p(48).split(' ')[1]}" dy=".35em">${i}</text>`); }).join('') + '<circle cx="55" cy="55" r="1.6" fill="#333"/></svg>',
  table: '<svg viewBox="0 0 220 80"><ellipse cx="110" cy="40" rx="58" ry="20"/><ellipse cx="110" cy="40" rx="22" ry="8" stroke="#999" stroke-dasharray="3 3"/>' + [[80, 10], [110, 7], [140, 10], [80, 70], [110, 73], [140, 70], [38, 40], [182, 40]].map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="6.5" fill="#fff"/>`).join('') + '</svg>',
  scale: '<svg viewBox="0 0 220 84"><path d="M110 6v66M88 76h44M34 16h152M34 16 12 48M34 16l22 32M186 16l-22 32M186 16l22 32"/><path d="M8 48h52c-4 14-48 14-52 0zM160 48h52c-4 14-48 14-52 0z" fill="#eee"/><circle cx="110" cy="12" r="4.5" fill="#bbb"/></svg>'
};
function eBlock(x) {
  const head = `<div class="bh"><b>${esc(x.t)}</b>${x.n ? `<span>${esc(x.n)}</span>` : ''}</div>`, cols = `style="grid-template-columns:repeat(${x.c || 1},minmax(0,1fr))"`;
  let y = '';
  if (x.k === 'check') y = `<div class="bg" ${cols}>${x.o.map(o => `<div>□ ${esc(o)}</div>`).join('')}</div>`;
  else if (x.k === 'fill') y = `<div class="bg" ${cols}>${x.o.map((o, i) => `<div${x.wide && !i ? ' style="grid-column:1/-1"' : ''}>${esc(o)}</div>`).join('')}</div>`;
  else if (x.k === 'cell') y = `<div class="bg top" ${cols}>${x.o.map(o => `<div>${esc(o)}</div>`).join('')}</div>`;
  else if (x.k === 'rate') y = `<div class="bg rt">${x.o.map(o => `<div><span>${esc(o)}</span><i>${sq(x.s, 5)}</i></div>`).join('')}</div>`;
  else if (x.k === 'art') y = `<div class="bart">${EART[x.a]}${x.o.length ? `<p>${esc(x.o.join('/'))}</p>` : ''}</div>`;
  else y = `<div class="bf"><small>${esc(x.o.join('/'))}</small>${x.f ? `<p>${esc(x.f)}</p>` : ''}</div>`;
  return `<div class="bk" style="flex:${x.w || 1} 1 0">${head}${y}</div>`;
}
/* 淡灰色的幾何底圖 */
const EBG = `<svg class="ebg" viewBox="0 0 297 210" preserveAspectRatio="none" aria-hidden="true"><defs><pattern id="edot" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1.4" cy="1.4" r=".75" fill="#ddd"/></pattern></defs><g fill="none" stroke="#dedede" stroke-width=".9"><path d="M9 13h130v186H9zM158 13h130v186H158z"/></g><path d="M3 3h26v22H3zM268 3h26v22h-26zM118 190h60v17h-60z" fill="url(#edot)"/><g fill="#fff" stroke="#d6d6d6" stroke-width="1"><path d="m50 18 7-11 6 12zM224 7l12 2-7 10zM5 96l7-5 5 7-7 5zM281 120l8-4 3 8-8 4zM30 195l9 1-5 8zM250 195l9 1-5 8z"/><circle cx="84" cy="13" r="3.6"/><circle cx="206" cy="13" r="3.6"/><circle cx="9" cy="150" r="3.6"/><circle cx="288" cy="70" r="3.6"/><path d="M137 160h7v8h-7zM154 160h7v8h-7z"/></g><g stroke="#d6d6d6" stroke-width="1"><path d="m139 52-8 10M144 52l-8 10M153 52l8 10M158 52l8 10"/></g></svg>`;
const nlb = s => esc(s).replace(/\n/g, '<br>');
function sheetHtml(t) {
  const s = eS(), who = s.who.trim(), wk = t.act ? '' : `<div class="cloud">${esc(who)}同學說</div>`;
  const lines = n => `<div class="ln">${Array.from({ length: n }, () => '<i></i>').join('')}</div>`;
  const left = t.act ? `<div class="box in"><b>先讀這裡：</b>${esc(t.i)}</div><div class="acts">${t.act.map(r => `<div class="ar" style="flex:${r.g} 1 0">${r.b.map(eBlock).join('')}</div>`).join('')}</div>`
    : `<div class="rd">讀完下面這段，寫一篇短文分享自己的想法</div><p class="pi">${nlb(t.i)}</p><div class="box qs">${(t.q || []).map(q => `<div><span>●</span><p>${esc(q)}</p></div>`).join('')}</div>${t.e ? `<p class="pi">${esc(t.e)}</p>` : ''}${wk}${lines(24)}`;
  const right = t.act ? `<div class="wr"><div class="bh"><b>${esc(who)}同學說｜${esc(t.r)}（寫到 ★ 就達標）</b></div><div class="how"><b>寫法：</b>${esc(t.how || '接著開頭句寫，想想「誰、何時、發生什麼、我的感覺」')}<br><b>範例：</b>${esc(t.ex)}</div>
      ${t.o.map(([k, o], i) => `<div class="sec"><div class="sl"><b>${nlb(k)}</b><b>${['約 100 字', '約 200 字', '滿 300 字'][i]}</b></div><div class="sr">${[0, 1, 2, 3, 4].map(j => `<div>${j ? '' : esc(o)}${i === 2 && j === 2 ? '<em>★ 寫到這行約 250 字，過關！</em>' : ''}${i === 2 && j === 4 && t.sign ? `<em>${esc(t.sign)}</em>` : ''}</div>`).join('')}</div></div>`).join('')}
      <div class="bh"><b>家長與老師說</b></div><div class="pt"></div></div>`
    : `${lines(30)}<div class="cloud">家長與老師說</div><div class="ln f5"><i></i><i></i><i></i><i></i><i></i></div>`;
  return `<div class="sh ${t.act ? 'pic' : 'txt'}">${EBG}<div class="mo">～${esc(s.motto)}～</div><div class="ti">${esc(who + (who ? ' ' : '') + s.name)}</div>
    <div class="half l"><div class="nm">座號：<u></u>姓名：<u class="w"></u>日期：<u class="w"></u></div><div class="tt"><span>${esc(who ? who + ' Echo' : 'Echo')}</span>${esc(t.t)}</div>${left}</div><div class="half r">${right}</div><div class="ft">CK師｜課堂百寶箱</div></div>`;
}
/* 預覽縮到剛好的寬度 */
function echoFit() {
  const p = $('.eprev'); if (!p) return; const sh = $('.sh', p), k = p.clientWidth / sh.offsetWidth;
  $('.escale').style.transform = `scale(${k})`; p.style.height = sh.offsetHeight * k + 'px';
}
/* 列印：每張學習單一頁，放在畫面外的列印區 */
async function echoPrint(ids) {
  const L = ids.map(eGet).filter(Boolean); if (!L.length) return; echoPrintOff();
  const b4 = eS().paper === 'B4', w = document.createElement('div'), st = document.createElement('style');
  w.id = 'eprintarea'; w.className = b4 ? 'b4' : ''; w.innerHTML = L.map(sheetHtml).join(''); document.body.append(w);
  st.id = 'epage'; st.textContent = `@media print{@page{size:${b4 ? '364mm 257mm' : 'A4 landscape'};margin:0}}`; document.head.append(st); document.body.classList.add('eprinting');
  try { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 4000))]); } catch { /* 字型沒載到就用系統楷體 */ }
  window.print();
}
function echoPrintOff() { document.body.classList.remove('eprinting'); $('#eprintarea')?.remove(); $('#epage')?.remove(); }
addEventListener('hashchange', echoPrintOff);
const echoText = t => [`【${t.t}】`, '', t.i, '', ...(t.act ? t.o.map(([, o], i) => `${i + 1}. ${o}……`) : (t.q || []).map((q, i) => `${i + 1}. ${q}`)), ...(t.e ? ['', t.e] : [])].join('\n');
function echoForm(t) {
  D = { id: t ? t.id : '' }; const mine = !t || t.mine, pic = t && t.act;
  dlg(`<form data-a="esave"><h2>${t ? '改文字' : '自己出一道'}</h2><label>標題<input id="ft" value="${esc(t ? t.t : '')}" maxlength="40" placeholder="例如 我最想感謝的一堂課"></label><label>引言<textarea id="fi" rows="5" placeholder="用幾句話帶學生進入主題">${esc(t ? t.i : '')}</textarea></label>
  ${pic ? `<label>三段開頭句（一行一句）<textarea id="fo" rows="3">${esc(t.o.map(o => o[1]).join('\n'))}</textarea></label><label>範例<textarea id="fx" rows="3">${esc(t.ex)}</textarea></label><small>左邊畫圖和勾選的格子不能改。</small>` : `<label>思考問題（一行一題）<textarea id="fq" rows="5">${esc(t ? t.q.join('\n') : '')}</textarea></label><label>最後的提醒（可以不填）<input id="fe" value="${esc(t ? t.e || '' : '')}"></label>`}
  <div class="row"><button class="go">儲存</button><button type="button" data-a="dclose">取消</button>${t && mine ? '<button type="button" class="lite" data-a="edel">刪掉這道</button>' : t && eS().edit[t.id] ? '<button type="button" class="lite" data-a="eorig">恢復原文</button>' : ''}</div><small>只存在這台裝置，不會上傳。</small></form>`);
}

/* ---------- 動作（併入 app.js 的 A 和 E） ---------- */
const echoActs = {
  ecat(v) { eS().cat = v; echoQ = ''; }, ekind(v) { eS().kind = v; },
  erand() { const L = eList(), f = L.filter(t => !eS().used[t.id]), P = f.length ? f : L; location.hash = 'echo/' + P[ri(P.length)].id; },
  etray(v) { tog(eS().tray, v); }, eclear() { const u = snap(); eS().tray = []; toast('餐盤清空了', u); },
  epaper(v) { eS().paper = v; }, eused() { const u = eS().used; if (u[echoId]) delete u[echoId]; else u[echoId] = today(); },
  eprint(v) { const ids = v === 'tray' ? [...eS().tray] : [v]; echoPrint(ids).then(() => { if (ids.some(i => !eS().used[i])) { const u = snap(); ids.forEach(i => eS().used[i] = today()); save(); if (cur === 'echo') draw(); toast('標成用過了', u); } }); },
  ecopy() { copy(echoText(eGet(echoId))); },
  eshow() { const t = eGet(echoId); dlg(`<div class="eshow"><h1>${esc(t.t)}</h1><p>${nlb(t.i)}</p><ol>${(t.act ? t.o.map(o => o[1] + '……') : t.q).map(q => `<li>${esc(q)}</li>`).join('')}</ol><div class="row"><button data-a="dclose">關閉</button></div></div>`); },
  eedit() { echoForm(eGet(echoId)); }, enew() { echoForm(null); },
  esave() {
    const s = eS(), v = i => ($(i) ? $(i).value.trim() : ''), li = i => v(i).split('\n').map(x => x.trim()).filter(Boolean), t = D.id && eGet(D.id), x = { t: v('#ft'), i: v('#fi') };
    if (!x.t || !x.i) return toast('標題和引言都要寫');
    if (t && t.act) { const o = li('#fo'); if (o.length !== 3) return toast('開頭句要剛好三行'); x.o = t.o.map((p, i) => [p[0], o[i]]); x.ex = v('#fx'); } else { x.q = li('#fq'); x.e = v('#fe'); if (!x.q.length) return toast('至少要有一個思考問題'); }
    if (!D.id) { const id = 'my' + Date.now().toString(36); s.mine.unshift({ id, mine: 1, m: [], h: '', ...x }); s.cat = 'mine'; $('#dlg').close(); location.hash = 'echo/' + id; return; }
    const m = s.mine.find(y => y.id === D.id); if (m) Object.assign(m, x); else s.edit[D.id] = x; $('#dlg').close(); toast('存好了');
  },
  eorig() { const u = snap(); delete eS().edit[D.id]; $('#dlg').close(); toast('恢復成原來的文字了', u); },
  edel() { const u = snap(), s = eS(); s.mine = s.mine.filter(x => x.id !== D.id); s.tray = s.tray.filter(x => x !== D.id); $('#dlg').close(); location.hash = 'echo'; toast('已刪掉', u); }
};
const echoEdits = { eq: e => echoQ = e.value, ewho: e => eS().who = e.value.trim(), ename: e => eS().name = e.value.trim() || 'Echo 週記', emotto: e => eS().motto = e.value.trim() };
